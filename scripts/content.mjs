// Public editorial records only. Compilation reads data, never contributor code.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isIP } from 'node:net';
import assert from 'node:assert/strict';

const ass = 'https://assay.chalkbadger.com/';
const gh = 'https://github.com/';
const rules = gh + 'chalkbadger/assay/blob/main/RULES.md';
const catalog = gh + 'chalkbadger/stay-safe/blob/main/';
const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const states = ['Current', 'Out of date', 'Under review', 'Withdrawn'];

function read(dir, collection) {
  const path = join(dir, collection + '.json');
  const raw = readFileSync(path, 'utf8');
  try {
    // Text is rendered as plain copy. No markup, inline scripts or private notes.
    return JSON.parse(raw, (key, value) => {
      assert(!/^(?:__proto__|prototype|constructor|private|internal|embargoed|secret|token)$/i.test(key),
        'Unexpected or private field');
      if (typeof value === 'string') {
        assert(!/[<>\x00-\x1f]/.test(value), 'Only plain text is allowed in ' + key);
        assert(!/(?:\/[\w.-]+-private(?:[/?#]|$)|\/(?:Users|home)\/|github_pat_|\bgh[pousr]_[\w]{30,}|-----BEGIN .*PRIVATE KEY-----)/i.test(value),
          'Check for private content in ' + key);
      }
      return value;
    });
  } catch (error) {
    throw new Error(path + ' — ' + error.message);
  }
}

function text(value, field) {
  assert(typeof value === 'string' && value.trim(), 'Missing text for ' + field);
}

function requireText(record, fields, label) {
  for (const field of fields.split(' ')) text(record[field], label + '.' + field);
}

function date(value, label) {
  text(value, label);
  const parsed = new Date(value + ' 00:00:00 UTC');
  assert(Number.isFinite(parsed.getTime()) && parsed.toLocaleDateString('en-GB', {
    timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric'
  }).replace(' Sept ', ' Sep ') === value,
    label + ' must be a real date like 7 Dec 2026');
}

function link(value, label) {
  text(value, label);
  assert(/^https:\/\//.test(value) && !/[\s"\\]/.test(value), 'Expected a public HTTPS link for ' + label);
  const url = new URL(value);
  assert(!url.username && !url.password && url.hostname.includes('.') &&
    !isIP(url.hostname) && !/\.(?:internal|local|localhost|lan|home|invalid)$/.test(url.hostname) &&
    !/(?:^|\/)(?:private|[\w.-]+-private)(?:\/|$)/i.test(decodeURIComponent(url.pathname)) &&
    !/[?&](?:token|access_token|api_key|signature|x-amz-signature)=/i.test(url.search),
    'Private or credentialed link in ' + label);
}

function reference(pair, label) {
  assert(Array.isArray(pair) && pair.length === 2, 'Expected a label and URL for ' + label);
  text(pair[0], label);
  if (pair[1] !== '#settings') link(pair[1], label);
}

function unique(values, label) {
  assert(Array.isArray(values) && new Set(values).size === values.length, 'Expected unique ' + label);
}

function checkSource(source, tools, label) {
  requireText(source, 'summary detail', label);
  date(source.date, label + '.date');
  if (source.tool) assert(typeof source.tool === 'string' && Object.hasOwn(tools, source.tool), label + ' has an unknown source tool');
  if (source.url) link(source.url, label);
  if (!source.tool || !Number.isSafeInteger(source.n) || source.n <= 0) {
    requireText(source, 'label url', label);
  }
  if (source.kind === 'Test review') text(source.author, label + '.author');
  else if (source.kind === 'Research report') text(source.label, label + '.label');
  else text(source.by, label + '.by');
  if (source.curated) link(source.curated, label + '.curated');
  if (source.follow) reference(source.follow, label + '.follow');
  for (const pair of source.extra ?? []) reference(pair, label + '.extra');
}

function checkAssay(a, tools, groups) {
  requireText(a, 'id tool issuer tester setup heading result', 'assay');
  assert(/^[A-Za-z0-9_-]+$/.test(a.id), 'Invalid assay ID');
  assert(Object.hasOwn(tools, a.tool), a.id + ' has an unknown tool');
  for (const key of ['url', 'history', 'evidence', 'challenge']) link(a[key], a.id + '.' + key);
  if (a.issuer === 'Chalkbadger') {
    assert(/^ASSAY-\d{4}-\d{4}$/.test(a.id), 'Invalid Chalkbadger assay ID');
    assert(a.url === ass + 'assays/' + a.id + '/', a.id + ' has the wrong canonical URL');
    assert(a.challenge.includes(a.id) && a.history.includes(a.id), a.id + ' history or challenge ID mismatch');
  }
  if (a.badge) {
    text(a.badge.message, a.id + '.badge.message');
    assert(Number.isInteger(a.badge.group) && groups[a.badge.group], a.id + ' has an unknown badge group');
    assert(states.includes(a.badge.status), a.id + ' has an invalid badge status');
  }
  if (a.placement) {
    requireText(a.placement, 'host scope', a.id + '.placement');
    link(a.placement.url, a.id + '.placement.url');
  }
  if (a.makerTest) {
    requireText(a.makerTest, 'author description', a.id + '.makerTest');
    link(a.makerTest.url, a.id + '.makerTest.url');
    if (a.makerTest.review) link(a.makerTest.review, a.id + '.makerTest.review');
  }
}

function checkQuestion(q, tools, assays, ids) {
  requireText(q, 'id title summary next', 'question');
  assert(slug.test(q.id) && !['tested', 'unanswered', 'most-reported'].includes(q.id), 'Invalid question ID ' + q.id);
  date(q.date, q.id);
  if (q.from) assert(ids.has(q.from) && q.from !== q.id, q.id + ' has an invalid related question');
  unique(q.tests, q.id + ' tests');
  for (const n of q.tests) assert(Number.isInteger(n) && Object.hasOwn(assays, n), q.id + ' cites an unknown assay');
  if (q.tested !== undefined) {
    assert(q.tests.includes(q.tested) && assays[q.tested].tool === q.tool, q.id + ' needs a matching direct assay');
  }
  if (q.tests.some(n => n !== q.tested)) text(q.boundary, q.id + '.boundary');
  if (q.plan) reference([q.plan[1], q.plan[0]], q.id + '.plan');
  if (q.kind !== 'Assay') {
    text(q.cause, q.id + '.cause');
    const sources = [q, ...(q.also ?? [])];
    for (const source of sources) checkSource(source, tools, q.id);
    unique(sources.map(o => o.url || gh + tools[o.tool].repo + '/issues/' + o.n), q.id + ' sources');
  }
  const replies = [...q.answers];
  if (q.experience) {
    requireText(q.experience, 'credit scope', q.id + '.experience');
    link(q.experience.source, q.id + '.experience.source');
    replies.push(q.experience);
  }
  unique(['test', 'sources', ...replies.map(a => a.key)], q.id + ' answer keys');
  for (const reply of replies) {
    requireText(reply, 'key title text', q.id + '.answer');
    assert(slug.test(reply.key), q.id + ' has an invalid answer key');
    for (const tool of reply.tools ?? []) assert(Object.hasOwn(tools, tool), q.id + ' cites an unknown tool');
  }
}

export function compileContent(dir = 'content') {
  const toolsIndex = read(dir, 'tools');
  const assays = read(dir, 'assays');
  const warnings = read(dir, 'warnings');
  const cases = read(dir, 'questions');
  const { badgeDate, badgeGroups, revisions, featured, pairings } = read(dir, 'editorial');
  date(badgeDate, 'badgeDate');
  unique(badgeGroups, 'badge groups');
  for (const title of badgeGroups) text(title, 'badge group');

  for (const [id, tool] of Object.entries(toolsIndex)) {
    assert(slug.test(id) && !['tools', 'questions'].includes(id), 'Invalid tool ID ' + id);
    requireText(tool, 'name repo focus next', id);
    assert(/^[\w-]+\/[\w.-]+$/.test(tool.repo) && !/\/\.{1,2}$/.test(tool.repo), id + ' needs a GitHub owner/repository');
    link(gh + tool.repo, id + '.repo');
  }
  unique(Object.values(assays).map(a => a.id), 'assay IDs');
  for (const [key, assay] of Object.entries(assays)) {
    assert(/^[1-9]\d*$/.test(key) && Number.isSafeInteger(Number(key)), 'Use a positive numeric assay key');
    checkAssay(assay, toolsIndex, badgeGroups);
  }

  unique(cases.map(q => q.id), 'question IDs');
  const ids = new Set(cases.map(q => q.id));
  const shortAnswers = {};
  for (const q of cases) {
    if (q.kind === 'Assay') {
      const test = assays[q.tested];
      assert(test, q.id + ' needs a direct assay');
      Object.assign(q, { tool: test.tool, url: test.url, label: test.id, next: q.next || toolsIndex[test.tool].next });
    }
    checkQuestion(q, toolsIndex, assays, ids);
    const advice = q.answers.find(a => a.key === 'advice');
    if (advice && q.kind !== 'Assay') q.advice = advice.text;
    if (q.shortAnswer) {
      text(q.shortAnswer, q.id + '.shortAnswer');
      shortAnswers[q.id] = q.shortAnswer;
      delete q.shortAnswer;
    }
    q.updated = revisions[q.id]?.[0] ?? q.date;
  }

  for (const [id, [updated, message]] of Object.entries(revisions)) {
    assert(ids.has(id), 'Unknown revision subject ' + id);
    date(updated, id + ' revision');
    text(message, id + ' revision');
  }
  for (const [id, related] of Object.entries(pairings)) {
    unique(related, id + ' related questions');
    assert(ids.has(id) && related.every(key => ids.has(key) && key !== id), 'Invalid pairings for ' + id);
  }
  unique(featured.map(row => row[0]), 'featured questions');
  for (const [id, title, summary, name] of featured) {
    const question = cases.find(q => q.id === id);
    assert(question?.tested && name.toLowerCase() === question.tool, 'Expected a direct test and matching tool for ' + id);
    text(title, id + ' featured title');
    text(summary, id + ' featured summary');
  }

  unique(warnings.map(w => w.id), 'warning IDs');
  for (const w of warnings) {
    requireText(w, 'id scope title affected impact by evidence limit', 'warning');
    assert(/^CBW-\d{4}-\d{4}$/.test(w.id), 'Invalid warning ID');
    assert(['Open', 'Resolved'].includes(w.status), w.id + ' has an invalid status');
    text(w.status === 'Open' ? w.action : w.resolution, w.id + ' action or resolution');
    date(w.checked, w.id + '.checked');
    if (w.tool) assert(Object.hasOwn(toolsIndex, w.tool), w.id + ' has an unknown tool');
    for (const id of w.related ?? []) assert(ids.has(id), w.id + ' has an unknown related question');
    link(w.source, w.id + '.source');
    for (const pair of w.refs ?? []) reference(pair, w.id + '.refs');
  }

  const records = { ass, gh, rules, catalog, toolsIndex, assays, warnings, cases, shortAnswers,
    badgeDate, badgeGroups, revisions, featured, pairings };
  return Object.entries(records).map(([name, value]) => 'const ' + name + ' = ' + JSON.stringify(value) + ';\n').join('') +
    "const issue = (repo, number) => gh + repo + '/issues/' + number;\n";
}
