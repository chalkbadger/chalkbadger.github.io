// Read-only editorial comparison. Fetch public records, never the links inside them.
import { createHash } from 'node:crypto';
import { appendFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { badgeMarkdown } from './content.mjs';

const base = 'https://raw.githubusercontent.com/chalkbadger/';
const api = 'https://api.github.com/repos/chalkbadger/';
const sha = /^[a-f0-9]{40}$/;
const assayId = /^ASSAY-\d{4}-\d{4}$/;

function incidents(markdown, file, digests) {
  const rows = markdown.replaceAll('\r\n', '\n').split(/^## /m).slice(1).map(section => {
    const heading = /^(I\d+|[a-z0-9-]+-[a-f0-9]{6})\. (.+)/.exec(section);
    const links = section.match(/^- Sources?: (.+)/m)?.[1] ?? '';
    const sources = [...links.matchAll(/\]\((https?:\/\/[^)]+)\)/g)].map(m => m[1]);
    if (!heading || !sources.length) throw new Error('Unrecognized incident in ' + file);
    const id = heading[1];
    if (digests) {
      if (digests.has(id)) throw new Error('Duplicate incident ID ' + id);
      // Include the Markdown heading. Ignore file preambles and outer whitespace only.
      digests.set(id, createHash('sha256').update(('## ' + section).trim(), 'utf8').digest('hex'));
    }
    return { id, title: heading[2], sources };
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

function checkHashes(hashes) {
  if (!hashes || typeof hashes !== 'object' || Array.isArray(hashes)) throw new Error('Invalid incident hashes');
  for (const [id, digest] of Object.entries(hashes)) {
    if (!/^(I[1-9]\d*|[a-z0-9-]+-[a-f0-9]{6})$/.test(id) ||
        typeof digest !== 'string' || !/^[a-f0-9]{64}$/.test(digest)) {
      throw new Error('Invalid incident hash for ' + id);
    }
  }
}

export async function review(content, request = fetch) {
  const { incidentHashes } = content;
  if (incidentHashes !== undefined) checkHashes(incidentHashes);
  const digests = incidentHashes ? new Map() : null;

  async function read(url, optional = false) {
    const response = await request(url, { signal: AbortSignal.timeout(15000), redirect: 'error' });
    if (response.status === 404 && optional) return null;
    if (!response.ok) throw new Error('HTTP ' + response.status + ' reading ' + url);
    return response.text();
  }

  async function revision(repo) {
    const ref = JSON.parse(await read(api + repo + '/git/ref/heads/main'));
    if (!sha.test(ref?.object?.sha)) throw new Error('Invalid main revision for ' + repo);
    return ref.object.sha;
  }
  async function tree(id) {
    if (!sha.test(id)) throw new Error('Missing assay tree');
    const data = JSON.parse(await read(api + 'assay/git/trees/' + id));
    if (data.truncated || !Array.isArray(data.tree)) throw new Error('Incomplete assay tree');
    return new Map(data.tree.map(item => {
      if (!sha.test(item.sha)) throw new Error('Invalid tree entry');
      return [item.path, item.sha];
    }));
  }
  // Read each repository at one commit even when a merge lands during the review.
  const [assay, staySafe] = await Promise.all([revision('assay'), revision('stay-safe')]);
  const root = await tree(assay);
  const [reportsById, badges, board] = await Promise.all([
    tree(root.get('assays')), tree(root.get('badges')), read(base + 'assay/' + assay + '/CHALKBOARD.md')
  ]);
  const assayHashes = {};
  const changes = [];
  const local = new Map(Object.values(content.assays).filter(a => a.issuer === 'chalkbadger').map(a => [a.id, a]));
  const rows = board.split('\n').filter(line => /^\|\s*\[ASSAY-/.test(line));
  if (!rows.length) throw new Error('No assay rows in CHALKBOARD.md');
  for (const line of rows) {
    const id = line.match(/\[(ASSAY-\d{4}-\d{4})\]/)?.[1];
    const status = line.trim().replace(/\|$/, '').split('|').at(-2).trim();
    if (!id || !status || status.length > 64 || !/^[a-zA-Z -]+$/.test(status)) throw new Error('Unrecognized assay row in CHALKBOARD.md');
    if (Object.hasOwn(assayHashes, id)) throw new Error('Duplicate assay ' + id);
    const report = reportsById.get(id) ?? null;
    const badgeFile = badges.get(id + '.json') ?? null;
    const listing = createHash('sha256').update(line.trim()).digest('hex');
    assayHashes[id] = { report, badgeFile, listing };
    const prior = content.assayHashes?.[id];
    if (prior) {
      if (prior.report !== report) changes.push(id + ' report, history or evidence changed');
      if (prior.badgeFile !== badgeFile) changes.push(id + ' badge file changed');
      if (prior.listing !== listing) changes.push(id + ' Chalkboard entry changed');
    }
    if (!report) changes.push(id + ' report folder missing');
    const record = local.get(id);
    if (!record) changes.push(id + ' is new on the Chalkboard (' + status + ')');
    else if (record.badge) {
      if (record.badge.status !== status) changes.push(id + ' status changed from ' + record.badge.status + ' to ' + status);
      const badge = await read(base + 'assay/' + assay + '/badges/' + id + '.json', true);
      if (badge === null) changes.push(id + ' badge file is missing');
      else if (JSON.parse(badge).message !== record.badge.message) changes.push(id + ' badge wording differs');
      else if ((JSON.parse(badge).color === '007ec6') !== (record.badge.kind === 'Pattern')) changes.push(id + ' badge kind differs from the issuer\'s colour');
      // The homepage's maker box offers this snippet when no README shows the tool's badge yet.
      // The assay page must publish the same one.
      const placed = Object.values(content.assays).some(a => a.tool === record.tool && a.placement && a.badge?.status === 'Current');
      if (status === 'Current' && record.badge.status === 'Current' && record.url && !placed) {
        const page = await read(base + 'assay/' + assay + '/assays/' + id + '/index.md', true);
        if (page === null) changes.push(id + ' assay page is missing');
        else if (!page.includes(badgeMarkdown(record))) changes.push(id + ' assay page badge markdown differs from the homepage');
      }
    } else if (badgeFile) changes.push(id + ' has a badge to review');
    if (record && content.assayHashes && !prior) changes.push(id + ' has no reviewed fingerprint');
    local.delete(id);
  }
  for (const id of reportsById.keys()) {
    if (assayId.test(id) && !assayHashes[id] && !local.has(id)) changes.push(id + ' report not listed on the Chalkboard');
  }
  for (const id of local.keys()) changes.push(id + ' missing from the Chalkboard');

  const files = JSON.parse(await read(api + 'stay-safe/contents/incidents?ref=' + staySafe));
  if (!Array.isArray(files) || files.length >= 1000) throw new Error('Incomplete incidents listing');
  const reports = [];
  for (const { type, name } of files) {
    if (type !== 'file' || !name.endsWith('.md') || /^README\.md$/i.test(name)) continue;
    if (!/^[a-z0-9-]+\.md$/.test(name)) throw new Error('Unexpected incident filename');
    reports.push(...incidents(await read(base + 'stay-safe/' + staySafe + '/incidents/' + name), name, digests));
  }
  reports.push(...incidents(await read(base + 'stay-safe/' + staySafe + '/incidents.md'), 'incidents.md', digests).reverse());
  if (!digests) return { changes, leads: unlinked(reports, content) };

  const leads = reports.filter(row => !Object.hasOwn(incidentHashes, row.id));
  const incidentChanges = [];
  for (const [id, hash] of Object.entries(incidentHashes)) {
    if (!digests.has(id)) incidentChanges.push(id + ' missing from Stay Safe');
    else if (digests.get(id) !== hash) incidentChanges.push(id + ' source section changed');
  }
  return { changes, leads, incidentChanges, revisions: { assay, staySafe }, assayHashes,
    incidentHashes: Object.fromEntries(digests) };
}

export function summary({ changes, leads, incidentChanges, revisions }) {
  const items = [...changes, ...incidentChanges, ...leads.map(row => row.id + ' new incident')];
  const title = items.length ? 'Editorial review needed' : 'All published records match';
  const lines = ['## ' + title, '', '[Assay](https://github.com/chalkbadger/assay/tree/' + revisions.assay +
    ') · [Stay Safe](https://github.com/chalkbadger/stay-safe/tree/' + revisions.staySafe +
    ') · [Editorial steps](https://github.com/chalkbadger/chalkbadger.github.io/blob/main/OPERATIONS.md)', ''];
  // Keep upstream prose, URLs and account mentions out of the workflow summary.
  for (const item of items) {
    const id = item.split(' ')[0];
    const url = assayId.test(id) ? 'assay/tree/' + revisions.assay + '/assays/' + id :
      'stay-safe/blob/' + revisions.staySafe + (/^I\d+$/.test(id) ? '/incidents.md' : '/incidents/' + id + '.md');
    lines.push('- [' + id + '](https://github.com/chalkbadger/' + url + ') ' + item.slice(id.length + 1));
  }
  return lines.join('\n') + '\n';
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const content = {};
    for (const collection of ['assays', 'questions', 'tools', 'warnings']) {
      content[collection] = JSON.parse(readFileSync(new URL('../content/' + collection + '.json', import.meta.url), 'utf8'));
    }
    for (const kind of ['incident', 'assay']) {
      content[kind + 'Hashes'] = JSON.parse(readFileSync(new URL('../content/' + kind + '-hashes.json', import.meta.url), 'utf8'));
    }
    const result = await review(content);
    const { changes, leads, incidentChanges } = result;
    if (changes.length || incidentChanges.length || leads.length) process.exitCode = 2;
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary(result));
    if (process.argv.includes('--summary')) {
      console.log(summary(result));
    } else if (process.argv.includes('--json')) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      console.log(changes.length + ' assay differences to review');
      for (const change of changes) console.log('  ' + change);
      if (incidentChanges) {
        console.log(incidentChanges.length + ' changed or missing incidents');
        for (const change of incidentChanges) console.log('  ' + change);
      }
      const show = process.argv.includes('--all') ? leads : leads.slice(0, 10);
      console.log(leads.length + ' unlinked incidents' + (show.length < leads.length ? ' (first 10, use --all for the rest)' : ''));
      for (const row of show) console.log(('  ' + row.id + ' · ' + row.title + ' · ' + row.sources[0]).replace(/\p{Cc}/gu, ''));
    }
  } catch (error) {
    console.error('Review incomplete. ' + error.message + (error.cause?.code ? ' (' + error.cause.code + ')' : ''));
    process.exitCode = 1;
  }
}
