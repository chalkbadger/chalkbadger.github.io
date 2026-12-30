import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runInNewContext } from 'node:vm';
import { compileContent } from '../scripts/content.mjs';

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'chalkbadger-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  cpSync('content', dir, { recursive: true });
  const update = (collection, edit) => {
    const path = join(dir, collection + '.json');
    const records = JSON.parse(readFileSync(path));
    edit(records);
    writeFileSync(path, JSON.stringify(records));
  };
  return { dir, update };
}

test('compiling unchanged records reproduces the deployed data', () => {
  assert.equal(compileContent(), readFileSync('dist/guide.js', 'utf8'));
});

const incident = rows => rows.find(q => q.kind === 'Incident');
const direct = rows => rows.find(q => q.kind === 'Assay');
const report = rows => rows.find(q => q.kind === 'Research report');
const archived = rows => rows.find(q => q.incidentId);
const firstRecord = archive => Object.values(archive.records)[0];
const exampleTool = { name: 'Example', focus: 'Testing', url: 'https://example.com/' };

function addExternal(rows, changes = {}) {
  rows.push({
    id: 'example-external', kind: 'External report', topic: incident(rows).topic, title: 'Example report',
    role: 'Reported by', authors: 'Example author', label: 'Source publication', url: exampleTool.url,
    analysis: 'One saved approval may apply across projects.', action: 'Check which projects inherit the saved approval.',
    followups: [], ...changes
  });
}

test('external reports support explicit attribution, optional dates and multiple tools', t => {
  const { dir, update } = fixture(t);
  update('tools', tools => tools.example = exampleTool);
  update('questions', rows => {
    incident(rows).alsoTools = ['example'];
    report(rows).alsoTools = ['example'];
    addExternal(rows, { tool: 'example', alsoTools: ['codex'] });
    addExternal(rows, { id: 'example-research', role: 'Research by', date: '1 Dec 2026' });
    addExternal(rows, { id: 'example-coverage', role: 'Covered by' });
    addExternal(rows, { id: 'example-source', role: 'Source' });
  });
  const cases = runInNewContext(compileContent(dir) + 'cases');
  const q = cases.find(q => q.id === 'example-external');
  assert.equal(q.date, undefined);
  assert.equal(q.updated, undefined);
  assert.equal(q.tool, 'example');
  assert.equal(q.alsoTools[0], 'codex');
  assert.equal(cases.find(q => q.id === 'example-research').updated, '1 Dec 2026');
});

test('compiled reports contain each incident once and retain the source revision', () => {
  const archive = JSON.parse(readFileSync('content/incidents.json', 'utf8'));
  const { cases, archiveRevision } = runInNewContext(compileContent() + '({ cases, archiveRevision })');
  assert.equal(archiveRevision, archive.revision);
  const linked = cases.filter(q => q.incidentId);
  assert.equal(linked.length, Object.keys(archive.records).length);
  for (const q of linked) assert.deepEqual(structuredClone(q.incident), archive.records[q.incidentId]);
});

test('zero follow-ups stays empty and direct assays inherit their evidence', t => {
  const { dir, update } = fixture(t);
  update('questions', rows => {
    const q = incident(rows);
    q.followups = [];
    delete q.updated;
    direct(rows).updated = '18 Dec 2026';
  });
  const { cases, assays } = runInNewContext(compileContent(dir) + '({ cases, assays })');
  const q = incident(cases);
  assert.equal(q.followups.length, 0);
  assert.equal(q.updated, q.date);
  const entry = direct(cases);
  const a = assays[entry.tested];
  assert.equal(entry.updated, '18 Dec 2026');
  assert.deepEqual([entry.tool, entry.url, entry.label, entry.title], [a.tool, a.url, a.id, a.heading]);
});

test('three distinct follow-ups can include two comparisons', t => {
  const { dir, update } = fixture(t);
  update('questions', rows => direct(rows).followups = [
    { kind: 'compare', label: 'Compare the incident', target: incident(rows).id },
    { kind: 'compare', label: 'Compare the report', target: report(rows).id },
    { kind: 'challenge', label: 'Challenge the result' }
  ]);
  const cases = runInNewContext(compileContent(dir) + 'cases');
  assert.equal(direct(cases).followups.length, 3);
});

test('resolved warnings retain a dated explanation and their original ID', t => {
  const { dir, update } = fixture(t);
  update('warnings', rows => Object.assign(rows[0], { status: 'Resolved', resolution: '' }));
  assert.throws(() => compileContent(dir), /resolution/);
  update('warnings', rows => rows[0].resolution = 'Fixed in the reviewed release.');
  assert.match(compileContent(dir), /Fixed in the reviewed release/);
});

const measurements = {
  caption: 'DNS lookups by setup',
  columns: ['Setup', 'Queries recorded'],
  rows: [['Default sandbox', '0'], ['Networking enabled', '2']]
};

test('assays preserve measurement headings, order and zeroes as text', t => {
  const { dir, update } = fixture(t);
  update('assays', a => a[1].measurements = measurements);
  const table = runInNewContext(compileContent(dir) + 'assays[1].measurements');
  assert.deepEqual(structuredClone(table), measurements);
});

for (const [name, change, reason] of [
  ['blank interpretation', { interpretation: ' ' }, /interpretation/],
  ['blank caption', { caption: ' ' }, /caption/],
  ['single column', { columns: ['Setup'] }, /two columns/],
  ['blank heading', { columns: ['Setup', ''] }, /columns/],
  ['missing rows', { rows: [] }, /one row/],
  ['unequal row widths', { rows: [['A', '0'], ['B']] }, /column count/],
  ['numeric cell', { rows: [['A', 0]] }, /Missing text/],
  ['blank cell', { rows: [['A', ' ']] }, /Missing text/],
  ['markup in a cell', { rows: [['A', '<b>2</b>']] }, /plain text/]
]) {
  test('reject assay measurements with ' + name, t => {
    const { dir, update } = fixture(t);
    update('assays', a => a[1].measurements = { ...measurements, ...change });
    assert.throws(() => compileContent(dir), reason);
  });
}

const evidence = { kind: 'evidence', label: 'Submit evidence' };
const compare = target => ({ kind: 'compare', label: 'Compare results', target });
for (const [name, collection, edit, reason] of [
  ['duplicate question', 'questions', q => q.push(q[0]), /unique question IDs/],
  ['reports route collision', 'questions', q => incident(q).id = 'reports', /Invalid question ID/],
  ['topic route collision', 'questions', q => incident(q).id = 'topic', /Invalid question ID/],
  ['undated incident', 'questions', q => delete incident(q).date, /\.date/],
  ['undated research', 'questions', q => delete report(q).date, /\.date/],
  ['assay without impact', 'questions', q => delete direct(q).analysis, /\.analysis/],
  ['assay without an action', 'questions', q => delete direct(q).action, /\.action/],
  ['assay without scope', 'questions', q => delete direct(q).scope, /\.scope/],
  ['incident without impact', 'questions', q => delete incident(q).analysis, /\.analysis/],
  ['incident without a next check', 'questions', q => delete incident(q).action, /\.action/],
  ['research report without a next check', 'questions', q => report(q).action = ' ', /\.action/],
  ['external report without impact', 'questions', q => addExternal(q, { analysis: '' }), /\.analysis/],
  ['undated assay', 'questions', q => delete direct(q).date, /\.date/],
  ['invalid external date', 'questions', q => addExternal(q, { date: '31 Feb 2026' }), /real date/],
  ['missing role', 'questions', q => addExternal(q, { role: undefined }), /attribution role/],
  ['invalid role', 'questions', q => addExternal(q, { role: 'Rewritten by' }), /attribution role/],
  ['unattributed external report', 'questions', q => addExternal(q, { authors: '' }), /authors/],
  ['missing external label', 'questions', q => addExternal(q, { label: '' }), /label/],
  ['non-HTTPS external report', 'questions', q => addExternal(q, { url: 'http://example.com/' }), /HTTPS/],
  ['invalid external tool', 'questions', q => addExternal(q, { tool: 'unknown-tool' }), /unknown tool/],
  ['unknown additional tool', 'questions', q => report(q).alsoTools = ['unknown-tool'], /unknown additional tool/],
  ['repeated primary tool', 'questions', q => incident(q).alsoTools = [incident(q).tool], /primary tool/],
  ['duplicate additional tool', 'questions', q => addExternal(q, { alsoTools: ['codex', 'codex'] }), /unique.*tools/],
  ['tool with no source', 'tools', tools => delete tools.codex.repo, /exactly one/],
  ['tool with two sources', 'tools', tools => tools.codex.url = exampleTool.url, /exactly one/],
  ['non-HTTPS tool', 'tools', tools => tools.example = { ...exampleTool, url: 'http://example.com/' }, /HTTPS/],
  ['GitHub issue without a repo', 'tools', tools => tools.codex = exampleTool, /GitHub repository/],
  ['invalid archive revision', 'incidents', a => a.revision = 'z'.repeat(40), /revision/],
  ['extra archive field', 'incidents', a => a.extra = 'Example', /unexpected field/],
  ['invalid incident ID', 'incidents', a => a.records['Bad ID'] = firstRecord(a), /Invalid incident ID/],
  ['missing incident field', 'incidents', a => delete firstRecord(a).control, /\.control/],
  ['unknown incident field', 'incidents', a => firstRecord(a).extra = 'Example', /unexpected field/],
  ['blank repair', 'incidents', a => firstRecord(a).repair = ' ', /\.repair/],
  ['invalid confidence', 'incidents', a => firstRecord(a).confidence = 'Verified', /confidence/],
  ['markup in archive', 'incidents', a => firstRecord(a).what = '<em>Example</em>', /plain text/],
  ['unreferenced record', 'questions', q => delete archived(q).incidentId, /Unreferenced incident/],
  ['missing record', 'questions', q => archived(q).incidentId = 'I99999999', /missing incident/],
  ['missing curation link', 'questions', q => delete archived(q).curated, /\.curated/],
  ['duplicate incident reference', 'questions', q => q.push({ ...archived(q), id: 'same-incident' }), /Repeated incident/],
  ['archive on an assay', 'questions', q => direct(q).incidentId = 'I1', /unexpected field/],
  ['unattributed incident', 'questions', q => delete incident(q).by, /\.by/],
  ['invalid handle', 'questions', q => incident(q).by = '@example', /GitHub handle/],
  ['invalid issue', 'questions', q => incident(q).n = 0, /issue number/],
  ['unattributed research', 'questions', q => delete report(q).authors, /\.authors/],
  ['quote without source', 'questions', q => {
    incident(q).quote = 'Example';
    delete incident(q).quoteUrl;
  }, /quoteUrl/],
  ['non-HTTPS citation', 'questions', q => incident(q).refs = [['Report', '#settings']], /HTTPS/],
  ['legacy prose', 'questions', q => incident(q).summary = 'Example', /unexpected field/],
  ['unknown topic', 'questions', q => incident(q).topic = 'unknown-topic', /unknown topic/],
  ['malformed topic key', 'editorial', e => e.topics['Bad Key'] = 'Example', /topic key/],
  ['shared test with an unknown assay', 'editorial', e => e.promises[0].assays[0] = 'ASSAY-2026-9999', /unknown assay/],
  ['shared test on one tool', 'editorial', e => e.promises[0].assays.length = 1, /at least two tools/],
  ['reuse claim without published evidence', 'editorial', e => e.promises[0].evidence = 'https://example.com/plan', /published assay evidence/],
  ['unknown spotlight item', 'editorial', e => e.spotlight.findings = ['missing'], /direct assay/],
  ['repeat spotlight item', 'editorial', e => e.spotlight.findings = ['same', 'same'], /unique spotlight/],
  ['implicit follow-ups', 'questions', q => delete incident(q).followups, /0–3/],
  ['four follow-ups', 'questions', q => incident(q).followups = [
    evidence, compare(direct(q).id), { kind: 'test', label: 'Ask for a test' }, { kind: 'worked', label: 'Share a fix' }
  ], /0–3/],
  ['duplicate labels', 'questions', q => incident(q).followups = [
    evidence, { kind: 'worked', label: ' Submit Evidence ' }
  ], /labels/],
  ['duplicate destinations', 'questions', q => incident(q).followups = [
    compare(direct(q).id), { ...compare(direct(q).id), label: 'Related assay' }
  ], /destinations/],
  ['missing comparison', 'questions', q => incident(q).followups = [compare('missing')], /target/],
  ['self comparison', 'questions', q => incident(q).followups = [compare(incident(q).id)], /target/],
  ['arbitrary target', 'questions', q => incident(q).followups = [{ ...evidence, target: 'elsewhere' }], /unexpected field/],
  ['unknown action', 'questions', q => incident(q).followups = [{ ...evidence, kind: 'other' }], /cannot include/],
  ['empty label', 'questions', q => incident(q).followups = [{ ...evidence, label: ' ' }], /\.label/],
  ['incident challenge', 'questions', q => incident(q).followups = [{ ...evidence, kind: 'challenge' }], /cannot include/],
  ['report reproduction', 'questions', q => report(q).followups = [{ ...evidence, kind: 'reproduce' }], /cannot include/],
  ['invalid attribution', 'assays', a => delete a[1].issuer, /issuer/],
  ['invalid tested scope', 'assays', a => delete a[1].setup, /setup/],
  ['broken evidence', 'questions', q => direct(q).tested = 99999999, /direct assay/],
  ['bad badge state', 'assays', a => a[1].badge.status = 'Safe', /badge status/],
  ...['origin','reported','added','verified','limit'].map(field =>
    ['missing warning ' + field, 'warnings', w => delete w[0][field], new RegExp(field)]),
  ['unrelated warning origin', 'warnings', w => w[0].origin = 'one-edit', /related origin/],
  ['missing badge caption', 'assays', a => delete a[2].badge.caption, /badge.caption/],
  ['missing tool', 'warnings', w => w[0].tool = 'unknown-tool', /unknown tool/],
  ['private link', 'warnings', w => w[0].source = 'https://github.com/example/research-private/issues/42', /private content/],
  ['markup in prose', 'questions', q => incident(q).title = '<b>Example</b>', /plain text/],
  ['non-HTTPS link', 'warnings', w => w[0].source = 'http://example.com/', /HTTPS/],
  ['unpublished data', 'tools', o => o.codex.embargoed = 'example', /private field/]
]) {
  test('reject ' + name, t => {
    const { dir, update } = fixture(t);
    update(collection, edit);
    assert.throws(() => compileContent(dir), reason);
  });
}

test('read-only results keep their verdict, scope and tested version', t => {
  const { dir, update } = fixture(t);
  const readOnly = { verdict: 'Warning', scope: 'With an admin account, a setting changed.' };
  update('assays', a => a[1].readOnly = readOnly);
  const kept = runInNewContext(compileContent(dir) + 'assays[1].readOnly');
  assert.deepEqual(structuredClone(kept), readOnly);
});

for (const [name, change, reason] of [
  ['an unknown verdict', a => a[1].readOnly = { verdict: 'Safe', scope: 'Example scope.' }, /Holds or Warning/],
  ['a blank scope', a => a[1].readOnly = { verdict: 'Holds', scope: ' ' }, /readOnly.scope/],
  ['an extra field', a => a[1].readOnly = { verdict: 'Holds', scope: 'Example scope.', note: 'x' }, /readOnly/],
  ['no tested version', a => { a[1].readOnly = { verdict: 'Holds', scope: 'Example scope.' }; delete a[1].testedVersion; }, /testedVersion/]
]) {
  test('reject a read-only result with ' + name, t => {
    const { dir, update } = fixture(t);
    update('assays', change);
    assert.throws(() => compileContent(dir), reason);
  });
}

test('a topic range must name a known topic', t => {
  const { dir, update } = fixture(t);
  update('editorial', e => { e.topicRanges = { ...e.topicRanges, unknown: 'Somewhere else.' }; });
  assert.throws(() => compileContent(dir), /unknown topic unknown/);
});

test('a topic summary must name a known topic', t => {
  const { dir, update } = fixture(t);
  update('editorial', e => { e.topicSummaries = { ...e.topicSummaries, unknown: 'Somewhere else.' }; });
  assert.throws(() => compileContent(dir), /unknown topic unknown/);
});
