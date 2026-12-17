// Read-only editorial comparison. Fetch public records, never the links inside them.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const base = 'https://raw.githubusercontent.com/chalkbadger/';
const directory = 'https://api.github.com/repos/chalkbadger/stay-safe/contents/incidents?ref=main';

function incidents(markdown, file) {
  const rows = markdown.split(/^## /m).slice(1).map(section => {
    const heading = /^(I\d+|[a-z0-9-]+-[a-f0-9]{6})\. (.+)/.exec(section);
    const links = section.match(/^- Sources?: (.+)/m)?.[1] ?? '';
    const sources = [...links.matchAll(/\]\((https?:\/\/[^)]+)\)/g)].map(m => m[1]);
    if (!heading || !sources.length) throw new Error('Unrecognized incident in ' + file);
    return { id: heading[1], title: heading[2], sources };
  });
  if (!rows.length || (file !== 'incidents.md' && (rows.length !== 1 || rows[0].id + '.md' !== file))) {
    throw new Error('Check incident headings in ' + file);
  }
  return rows;
}

function sourceKey(url) {
  const legacy = url.match(/\/incidents\.md#i(\d+)\b/i);
  if (legacy) return 'I' + legacy[1];
  const file = url.match(/\/incidents\/([a-z0-9-]+)\.md\b/);
  if (file) return file[1];
  const issue = url.match(/^https:\/\/github\.com\/[^/]+\/[^/]+\/issues\/\d+\b/i);
  return issue ? issue[0].toLowerCase() : url.replace(/\/$/, '');
}

function unlinked(rows, { questions, warnings, tools }) {
  const known = new Set();
  for (const q of questions.flatMap(q => [q, ...(q.also ?? [])])) {
    if (q.curated) known.add(sourceKey(q.curated));
    if (q.url) known.add(sourceKey(q.url));
    if (q.n) known.add(sourceKey('https://github.com/' + tools[q.tool].repo + '/issues/' + q.n));
  }
  for (const w of warnings) {
    for (const url of [w.source, ...(w.refs ?? []).map(pair => pair[1])]) known.add(sourceKey(url));
  }
  return rows.filter(row => {
    const keys = [row.id, ...row.sources.map(sourceKey)];
    const unseen = !keys.some(key => known.has(key));
    keys.forEach(key => known.add(key));
    return unseen;
  });
}

export async function review(content, request = fetch) {
  async function read(url, optional = false) {
    const response = await request(url, { signal: AbortSignal.timeout(15000) });
    if (response.status === 404 && optional) return null;
    if (!response.ok) throw new Error('HTTP ' + response.status + ' reading ' + url);
    return response.text();
  }

  const board = await read(base + 'assay/main/CHALKBOARD.md');
  const changes = [];
  const local = new Map(Object.values(content.assays).filter(a => a.issuer === 'Chalkbadger').map(a => [a.id, a]));
  const rows = board.split('\n').filter(line => /^\|\s*\[ASSAY-/.test(line));
  if (!rows.length) throw new Error('No assay rows in CHALKBOARD.md');
  for (const line of rows) {
    const id = line.match(/\[(ASSAY-\d{4}-\d{4})\]/)?.[1];
    const status = line.trim().replace(/\|$/, '').split('|').at(-2).trim();
    if (!id || !status) throw new Error('Unrecognized assay row in CHALKBOARD.md');
    const record = local.get(id);
    if (!record) changes.push(id + ' is new on the Chalkboard (' + status + ')');
    else if (record.badge) {
      if (record.badge.status !== status) changes.push(id + ' status changed from ' + record.badge.status + ' to ' + status);
      const badge = await read(base + 'assay/main/badges/' + id + '.json', true);
      if (badge === null) changes.push(id + ' badge file is missing');
      else if (JSON.parse(badge).message !== record.badge.message) changes.push(id + ' badge wording differs');
    }
    local.delete(id);
  }
  for (const id of local.keys()) changes.push(id + ' missing from the Chalkboard');

  const files = JSON.parse(await read(directory));
  if (!Array.isArray(files) || files.length >= 1000) throw new Error('Incomplete incidents listing');
  const reports = [];
  for (const { type, name } of files) {
    if (type !== 'file' || !name.endsWith('.md') || /^README\.md$/i.test(name)) continue;
    if (!/^[a-z0-9-]+\.md$/.test(name)) throw new Error('Unexpected incident filename');
    reports.push(...incidents(await read(base + 'stay-safe/main/incidents/' + name), name));
  }
  reports.push(...incidents(await read(base + 'stay-safe/main/incidents.md'), 'incidents.md').reverse());
  return { changes, leads: unlinked(reports, content) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const content = {};
    for (const collection of ['assays', 'questions', 'tools', 'warnings']) {
      content[collection] = JSON.parse(readFileSync(new URL('../content/' + collection + '.json', import.meta.url), 'utf8'));
    }
    const { changes, leads } = await review(content);
    console.log(changes.length + ' assay differences to review');
    for (const change of changes) console.log('  ' + change);
    const show = process.argv.includes('--all') ? leads : leads.slice(0, 10);
    console.log(leads.length + ' unlinked incidents' + (show.length < leads.length ? ' (first 10, use --all for the rest)' : ''));
    for (const row of show) console.log(('  ' + row.id + ' · ' + row.title + ' · ' + row.sources[0]).replace(/\p{Cc}/gu, ''));
    if (changes.length) process.exitCode = 2;
  } catch (error) {
    console.error('Review incomplete. ' + error.message + (error.cause?.code ? ' (' + error.cause.code + ')' : ''));
    process.exitCode = 1;
  }
}
