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
const affectedRange = /^(?:==|<=|<)[0-9]+(?:\.[0-9]+)*$/;
const reserved = ['tested', 'unanswered', 'most-reported', 'reports', 'topic'];
const states = ['Current', 'Out of date', 'Under review', 'Withdrawn'];
// The README markdown for a badge. The homepage shows it, and the editorial review checks
// that the assay page publishes the same text.
export const badgeMarkdown = a =>
  '[![Assay · ' + a.badge.message + '](https://img.shields.io/endpoint?url=' + ass + 'badges/' + a.id + '.json)](' + a.url + ')';

function read(dir, collection) {
  const path = join(dir, collection + '.json');
  const raw = readFileSync(path, 'utf8');
  try {
    // Text is rendered as plain copy. No markup, inline scripts or private notes.
    return JSON.parse(raw, (key, value) => {
      assert(!/[<>\x00-\x1f]/.test(key), 'Invalid field name');
      assert(!/^(?:__proto__|prototype|constructor|private|internal|embargoed|secret|token)$/i.test(key),
        'Unexpected or private field');
      if (typeof value === 'string') {
        const isAffectedRange = collection === 'warnings' && key === 'affected' && affectedRange.test(value);
        assert(isAffectedRange || !/[<>\x00-\x1f]/.test(value), 'Only plain text is allowed in ' + key);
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

function reference(pair, label, allowSettings = false) {
  assert(Array.isArray(pair) && pair.length === 2, 'Expected a label and URL for ' + label);
  text(pair[0], label);
  if (!allowSettings || pair[1] !== '#settings') link(pair[1], label);
}

function unique(values, label) {
  assert(Array.isArray(values) && new Set(values).size === values.length, 'Expected unique ' + label);
}

function onlyFields(record, fields, label) {
  assert(record && typeof record === 'object' && !Array.isArray(record), label + ' must be an object');
  const allowed = fields.split(' ');
  for (const key of Object.keys(record)) assert(allowed.includes(key), label + ' has an unexpected field: ' + key);
}

function checkMeasurements(table, label) {
  onlyFields(table, 'caption columns rows interpretation', label);
  if (table.interpretation !== undefined) text(table.interpretation, label + '.interpretation');
  const { caption, columns, rows } = table;
  text(caption, label + '.caption');
  assert(Array.isArray(columns) && columns.length >= 2, label + ' needs at least two columns');
  for (const heading of columns) text(heading, label + '.columns');
  assert(Array.isArray(rows) && rows.length, label + ' needs at least one row');
  for (const [index, row] of rows.entries()) {
    const name = label + '.rows[' + index + ']';
    assert(Array.isArray(row) && row.length === columns.length, name + ' must match the column count');
    for (const cell of row) text(cell, name);
  }
}

function version(value, label) {
  assert(typeof value === 'string' && /^v?\d+(?:\.\d+)+(?:[-+][a-zA-Z0-9.-]+)?$/.test(value),
    label + ' needs an exact version');
}

function checkAssay(a, tools, groups) {
  requireText(a, 'id tool issuer tester setup heading result', 'assay');
  assert(/^[A-Za-z0-9_-]+$/.test(a.id), 'Invalid assay ID');
  assert(Object.hasOwn(tools, a.tool), a.id + ' has an unknown tool');
  for (const key of ['url', 'history', 'evidence', 'challenge']) link(a[key], a.id + '.' + key);
  if (a.issuer === 'chalkbadger') {
    assert(/^ASSAY-\d{4}-\d{4}$/.test(a.id), 'Invalid chalkbadger assay ID');
    assert(a.url === ass + 'assays/' + a.id + '/', a.id + ' has the wrong canonical URL');
    assert(a.challenge.includes(a.id) && a.history.includes(a.id), a.id + ' history or challenge ID mismatch');
  }
  if (a.measurements !== undefined) checkMeasurements(a.measurements, a.id + '.measurements');
  if (a.badge) {
    text(a.badge.message, a.id + '.badge.message');
    text(a.badge.caption, a.id + '.badge.caption');
    if (a.testedVersion !== undefined) {
      version(a.testedVersion, a.id + '.testedVersion');
      // npm run assays updates these together; a partial edit would show two versions.
      const named = s => new RegExp('(?<![\\d.])' + a.testedVersion.replaceAll('.', '\\.') + '(?!\\w|\\.\\d)').test(s);
      assert(named(a.badge.message) && named(a.setup), a.id + ' badge message and setup must name version ' + a.testedVersion);
      assert(named(a.badge.caption) || !/\d+\.\d+\.\d+/.test(a.badge.caption), a.id + ' caption names a version other than ' + a.testedVersion);
    }
    assert(Number.isInteger(a.badge.group) && groups[a.badge.group], a.id + ' has an unknown badge group');
    assert(states.includes(a.badge.status), a.id + ' has an invalid badge status');
    assert(a.badge.kind === undefined || a.badge.kind === 'Pattern', a.id + ' badge kind must be Pattern or absent (Boundary)');
  }
  if (a.readOnly !== undefined) {
    onlyFields(a.readOnly, 'verdict scope', a.id + '.readOnly');
    assert(['Holds', 'Warning'].includes(a.readOnly.verdict), a.id + ' read-only verdict must be Holds or Warning');
    text(a.readOnly.scope, a.id + '.readOnly.scope');
    version(a.testedVersion, a.id + '.testedVersion');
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

function checkFollowups(q, ids) {
  const label = q.id + ' follow-ups';
  assert(Array.isArray(q.followups) && q.followups.length <= 3, label + ' must be an array of 0–3 actions');
  for (const action of q.followups) {
    requireText(action, 'kind label', label);
    if (action.kind === 'compare') {
      onlyFields(action, 'kind label target', label);
      assert(ids.has(action.target) && action.target !== q.id, label + ' need a different, existing comparison target');
    } else {
      onlyFields(action, 'kind label', label);
      assert(['test', 'worked', 'evidence'].includes(action.kind) ||
        (q.kind === 'Assay' && ['reproduce', 'challenge'].includes(action.kind)),
        label + ' cannot include ' + action.kind);
    }
  }
  unique(q.followups.map(a => a.label.trim().replace(/\s+/g, ' ').toLowerCase()), label + ' labels');
  unique(q.followups.map(a => a.kind === 'compare' ? 'compare/' + a.target : a.kind), label + ' destinations');
}

function checkReport(q, tools, common) {
  const fields = common + ' title quote quoteUrl curated incidentId alsoTools';
  text(q.title, q.id + '.title');
  if (q.kind === 'Incident') {
    onlyFields(q, fields + ' by tool n', q.id);
    requireText(q, 'by tool', q.id);
    assert(/^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){0,38}$/i.test(q.by), q.id + ' needs a GitHub handle without @');
    assert(Number.isSafeInteger(q.n) && q.n > 0, q.id + ' needs a positive issue number');
  } else {
    const external = q.kind === 'External report';
    assert(external || q.kind === 'Research report', q.id + ' has an unknown kind');
    onlyFields(q, fields + ' label url authors' + (external ? ' role tool' : ''), q.id);
    requireText(q, 'label authors', q.id);
    link(q.url, q.id + '.url');
    if (external) {
      assert(['Reported by', 'Research by', 'Covered by', 'Source'].includes(q.role), q.id + ' needs an attribution role');
    }
  }
  if (q.tool !== undefined) {
    assert(typeof q.tool === 'string' && Object.hasOwn(tools, q.tool), q.id + ' has an unknown tool');
    if (q.kind === 'Incident') assert(tools[q.tool].repo, q.id + ' needs a tool with a GitHub repository');
  }
  if (q.alsoTools !== undefined) {
    unique(q.alsoTools, q.id + ' additional tools');
    for (const tool of q.alsoTools) {
      assert(typeof tool === 'string' && Object.hasOwn(tools, tool), q.id + ' has an unknown additional tool');
      assert(tool !== q.tool, q.id + ' repeats its primary tool');
    }
  }
  if (q.quote !== undefined || q.quoteUrl !== undefined) {
    text(q.quote, q.id + '.quote');
    link(q.quoteUrl, q.id + '.quoteUrl');
  }
  if (q.curated !== undefined || q.incidentId !== undefined) link(q.curated, q.id + '.curated');
}

function attachIncidents(cases, archive) {
  onlyFields(archive, 'revision records', 'incidents');
  const { revision, records } = archive;
  assert(typeof revision === 'string' && /^[0-9a-f]{40}$/i.test(revision), 'Invalid incident archive revision');
  assert(records && typeof records === 'object' && !Array.isArray(records), 'Expected an incident dictionary');
  const used = new Set();
  for (const q of cases) {
    const id = q.incidentId;
    if (id === undefined) continue;
    text(id, q.id + '.incidentId');
    assert(Object.hasOwn(records, id), q.id + ' refers to a missing incident ' + id);
    assert(!used.has(id), 'Repeated incident reference ' + id);
    used.add(id);
    q.incident = records[id];
  }
  for (const [id, record] of Object.entries(records)) {
    assert(/^(?:I[1-9]\d*|[a-z][a-z0-9]*(?:-[a-z0-9]+)*-[a-f0-9]{6})$/.test(id), 'Invalid incident ID ' + id);
    onlyFields(record, 'harness what control condition confidence repair', id);
    requireText(record, 'harness what control condition', id);
    assert(['Reported', 'Partial', 'Unknown', 'Inferred'].includes(record.confidence), id + ' has invalid confidence');
    if (record.repair !== undefined) text(record.repair, id + '.repair');
    assert(used.has(id), 'Unreferenced incident ' + id);
  }
  return revision;
}

function checkQuestion(q, tools, assays, topics, ids) {
  requireText(q, 'kind topic analysis action', q.id);
  assert(Object.hasOwn(topics, q.topic), q.id + ' has an unknown topic');
  if (q.kind !== 'External report' || q.date !== undefined) date(q.date, q.id + '.date');
  if (q.updated !== undefined) date(q.updated, q.id + '.updated');
  else q.updated = q.date;
  // homeQuestion and homeResult: a short question and its result for the home page's Latest research cards.
  assert((q.homeQuestion === undefined) === (q.homeResult === undefined), q.id + ' needs both homeQuestion and homeResult');
  for (const field of ['scope', 'context', 'keywords', 'homeQuestion', 'homeResult']) {
    if (q[field] !== undefined) text(q[field], q.id + '.' + field);
  }
  if (q.legacy !== undefined) {
    unique(q.legacy, q.id + ' legacy anchors');
    for (const key of q.legacy) assert(typeof key === 'string' && slug.test(key), q.id + ' has an invalid legacy anchor');
  }
  if (q.refs !== undefined) {
    assert(Array.isArray(q.refs), q.id + ' refs must be an array');
    for (const pair of q.refs) reference(pair, q.id + '.refs');
    unique(q.refs.map(pair => pair[1]), q.id + ' references');
  }

  const common = 'id kind topic date updated analysis action scope context keywords refs legacy followups homeQuestion homeResult';
  if (q.kind === 'Assay') {
    onlyFields(q, common + ' tested', q.id);
    requireText(q, 'scope', q.id);
    assert(Number.isSafeInteger(q.tested) && Object.hasOwn(assays, q.tested), q.id + ' needs a direct assay');
    const { tool, url, id, heading } = assays[q.tested];
    Object.assign(q, { tool, url, label: id, title: heading });
  } else {
    checkReport(q, tools, common);
  }
  checkFollowups(q, ids);
}

export function readContent(dir = 'content') {
  const toolsIndex = read(dir, 'tools');
  const assays = read(dir, 'assays');
  const warnings = read(dir, 'warnings');
  const cases = read(dir, 'questions');
  const editorial = read(dir, 'editorial');
  onlyFields(editorial, 'badgeDate badgeGroups topics topicRanges topicSummaries spotlight categories problem featuredTests promises', 'editorial');
  const { badgeDate, badgeGroups, topics, topicRanges = {}, topicSummaries = {}, spotlight, categories, problem, featuredTests, promises } = editorial;
  // The home page's three incidents: a big headline, a subhead and one line each, linking to the finding and its source.
  assert(Array.isArray(problem) && problem.length === 3, 'editorial.problem lists three incidents');
  unique(problem.map(item => item.finding), 'problem findings');
  for (const item of problem) {
    onlyFields(item, 'finding headline subhead line', 'editorial.problem');
    requireText(item, 'finding headline subhead line', 'editorial.problem');
  }
  assert(Array.isArray(featuredTests) && featuredTests.length === 3, 'editorial.featuredTests lists three assays');
  unique(featuredTests, 'featured tests');
  // Each category groups tools on the home page's coverage list: key → [singular, plural].
  for (const [key, names] of Object.entries(categories)) {
    assert(slug.test(key) && Array.isArray(names) && names.length === 2, 'Invalid category ' + key);
    for (const name of names) text(name, 'category ' + key);
  }
  date(badgeDate, 'badgeDate');
  unique(badgeGroups, 'badge groups');
  for (const title of badgeGroups) text(title, 'badge group');

  for (const [id, tool] of Object.entries(toolsIndex)) {
    assert(slug.test(id) && !['tools', 'questions'].includes(id), 'Invalid tool ID ' + id);
    onlyFields(tool, 'name repo url focus packages category', id);
    assert(tool.category === undefined || Object.hasOwn(categories, tool.category), id + ' has an unknown category');
    if (tool.packages !== undefined) {
      unique(tool.packages, id + '.packages');
      for (const key of tool.packages) {
        assert(/^(?:pypi:[a-z0-9][a-z0-9._-]*|npm:(?:@[a-z0-9._-]+\/)?[a-z0-9][a-z0-9._-]*|docker:[a-z0-9][a-z0-9._/:-]*)$/.test(key),
          id + ' has an invalid package identifier');
      }
    }
    requireText(tool, 'name focus', id);
    assert((tool.repo === undefined) !== (tool.url === undefined), id + ' needs exactly one of repo or url');
    if (tool.repo === undefined) {
      link(tool.url, id + '.url');
    } else {
      text(tool.repo, id + '.repo');
      assert(/^[\w-]+\/[\w.-]+$/.test(tool.repo) && !/\/\.{1,2}$/.test(tool.repo), id + ' needs a GitHub owner/repository');
      link(gh + tool.repo, id + '.repo');
    }
  }
  unique(Object.values(toolsIndex).flatMap(tool => tool.packages ?? []), 'tool packages');
  unique(Object.values(assays).map(a => a.id), 'assay IDs');
  for (const [key, assay] of Object.entries(assays)) {
    assert(/^[1-9]\d*$/.test(key) && Number.isSafeInteger(Number(key)), 'Use a positive numeric assay key');
    checkAssay(assay, toolsIndex, badgeGroups);
  }

  assert(topics && typeof topics === 'object' && !Array.isArray(topics), 'Expected a topic dictionary');
  for (const [key, title] of Object.entries(topics)) {
    assert(slug.test(key), 'Invalid topic key ' + key);
    text(title, 'topic ' + key);
  }
  assert(topicRanges && typeof topicRanges === 'object' && !Array.isArray(topicRanges), 'Expected a topic range dictionary');
  for (const [key, range] of Object.entries(topicRanges)) {
    assert(Object.hasOwn(topics, key), 'Topic range for unknown topic ' + key);
    text(range, 'topic range ' + key);
  }
  assert(topicSummaries && typeof topicSummaries === 'object' && !Array.isArray(topicSummaries), 'Expected a topic summary dictionary');
  for (const [key, summary] of Object.entries(topicSummaries)) {
    assert(Object.hasOwn(topics, key), 'Topic summary for unknown topic ' + key);
    text(summary, 'topic summary ' + key);
  }
  assert(Array.isArray(cases), 'Expected an array of questions');
  const ids = new Set();
  for (const { id } of cases) {
    assert(typeof id === 'string' && slug.test(id) && !reserved.includes(id), 'Invalid question ID ' + id);
    assert(!ids.has(id), 'Expected unique question IDs, repeated ' + id);
    ids.add(id);
  }
  for (const q of cases) checkQuestion(q, toolsIndex, assays, topics, ids);
  const archiveRevision = attachIncidents(cases, read(dir, 'incidents'));

  onlyFields(spotlight, 'title text findings', 'spotlight');
  requireText(spotlight, 'title text', 'spotlight');
  unique(spotlight.findings, 'spotlight findings');
  for (const id of spotlight.findings) {
    assert(cases.some(q => q.id === id && q.kind === 'Assay'), 'Expected a direct assay in the spotlight for ' + id);
  }

  unique(warnings.map(w => w.id), 'warning IDs');
  for (const { finding } of problem) assert(ids.has(finding), 'editorial.problem has an unknown finding ' + finding);
  for (const id of featuredTests) assert(Object.values(assays).some(a => a.id === id && a.badge), 'editorial.featuredTests has an unknown badge ' + id);
  // Tests that ran on several tools, grouped by the promise they check. Every claim about reuse links to published evidence.
  assert(Array.isArray(promises), 'editorial.promises lists the shared tests');
  unique(promises.map(p => p.title), 'promises');
  unique(promises.flatMap(p => p.assays), 'promise assays');
  for (const p of promises) {
    onlyFields(p, 'title assays started reused added evidence evidenceLabel', 'editorial.promises');
    requireText(p, 'title started reused evidenceLabel', 'editorial.promises');
    if (p.added !== undefined) text(p.added, 'editorial.promises.added');
    link(p.evidence, 'editorial.promises.evidence');
    assert(p.evidence.startsWith(gh + 'chalkbadger/assay/blob/main/assays/'), 'Reuse needs published assay evidence for ' + p.title);
    const tools = p.assays.map(id => {
      const a = Object.values(assays).find(a => a.id === id);
      assert(a, 'editorial.promises has an unknown assay ' + id);
      assert(a.badge || a.readOnly, id + ' needs a badge or a read-only verdict to appear in a promise');
      return a.tool;
    });
    assert(tools.length > 1, p.title + ' needs at least two tools');
    unique(tools, p.title + ' tools');
  }
  for (const w of warnings) {
    requireText(w, 'id scope title affected impact by origin reported added verified limit', 'warning');
    assert(ids.has(w.origin) && Array.isArray(w.related) && w.related.includes(w.origin),
      w.id + ' needs a related origin finding');
    assert(/^CBW-\d{4}-\d{4}$/.test(w.id), 'Invalid warning ID');
    assert(['Open', 'Resolved'].includes(w.status), w.id + ' has an invalid status');
    text(w.status === 'Open' ? w.action : w.resolution, w.id + ' action or resolution');
    if (w.risk !== undefined) text(w.risk, w.id + '.risk');
    // Open warnings are grouped on the home page by the kind of risk.
    if (w.status === 'Open') {
      text(w.riskCategory, w.id + '.riskCategory');
      // The home page's Safeguards map: one imperative step from the action, under six words.
      text(w.safeguard, w.id + '.safeguard');
      assert(w.safeguard.trim().split(/\s+/).length < 6, w.id + ' safeguard needs fewer than six words');
    }
    else if (w.riskCategory !== undefined) text(w.riskCategory, w.id + '.riskCategory');
    date(w.checked, w.id + '.checked');
    if (w.tool) assert(Object.hasOwn(toolsIndex, w.tool), w.id + ' has an unknown tool');
    if (w.rule_ids !== undefined) {
      unique(w.rule_ids, w.id + ' rule IDs');
      assert(w.rule_ids.length && w.rule_ids.every(id => typeof id === 'string' && /^[a-z][a-z0-9_]*$/.test(id)),
        w.id + ' needs a nonempty list of Stay Safe rule IDs');
    }
    if (w.packageVersions !== undefined) {
      assert(Array.isArray(w.packageVersions) && w.packageVersions.length, w.id + ' needs package versions');
      unique(w.packageVersions.map(item => item.package), w.id + ' package versions');
      for (const item of w.packageVersions) {
        onlyFields(item, 'package versions fixed complete affected', w.id);
        assert(toolsIndex[w.tool]?.packages?.includes(item.package), w.id + ' names an unlisted package');
        unique(item.versions, w.id + ' affected versions');
        assert(item.versions.length && typeof item.complete === 'boolean', w.id + ' needs a version list and its scope');
        for (const affected of item.versions) version(affected, w.id);
        if (item.affected !== undefined) {
          assert(typeof item.affected === 'string' && affectedRange.test(item.affected),
            w.id + ' needs a supported affected version range');
        }
        if (item.fixed !== null) {
          version(item.fixed, w.id + ' first fixed version');
          assert(!item.versions.includes(item.fixed), w.id + ' lists its fixed version as affected');
        }
      }
    }
    for (const id of w.related ?? []) assert(ids.has(id), w.id + ' has an unknown related question');
    link(w.source, w.id + '.source');
    for (const pair of w.refs ?? []) reference(pair, w.id + '.refs', true);
  }

  return { ass, gh, rules, catalog, archiveRevision, toolsIndex, assays, warnings, cases, topics, topicRanges, topicSummaries, spotlight,
    badgeDate, badgeGroups, categories, problem, featuredTests, promises };
}

export function compileContent(dir = 'content', records = readContent(dir)) {
  return Object.entries(records).map(([name, value]) => 'const ' + name + ' = ' + JSON.stringify(value) + ';\n').join('') +
    "const issue = (repo, number) => gh + repo + '/issues/' + number;\n" +
    'const badgeMarkdown = ' + badgeMarkdown + ';\n';
}
