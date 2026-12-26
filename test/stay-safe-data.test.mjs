import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('the static build publishes rule links separately from package matches', () => {
  const data = JSON.parse(readFileSync('dist/data/stay-safe-v1.json', 'utf8'));
  const ids = ['CBW-2026-0006', 'CBW-2026-0002'];
  assert.deepEqual(data.finding_warnings.filter(w => ids.includes(w.id)), [
    { id: 'CBW-2026-0006', rule_ids: ['saved_approval'], incidents: ['I58'] },
    { id: 'CBW-2026-0002', rule_ids: ['known_worm_hook'], incidents: ['I19', 'I69'] },
  ]);
  assert.ok(data.warnings.every(w => !ids.includes(w.id)));
  for (const { incidents } of data.finding_warnings) {
    for (const incident of incidents) assert.ok(Object.hasOwn(data.incidents, incident));
  }
});

test('the static build publishes a versioned MCP matching file', () => {
  const data = JSON.parse(readFileSync('dist/data/stay-safe-v1.json', 'utf8'));
  assert.equal(data.format_version, 1);
  assert.match(data.revision, /^sha256:[a-f0-9]{64}$/);
  assert.match(data.published, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(data.tools['zotero-mcp'].packages, ['pypi:zotero-mcp-server']);
  const zotero = data.warnings.find(w => w.id === 'CBW-2026-0003');
  assert.deepEqual(zotero.versions, ['0.18.1']);
  assert.equal(zotero.fixed, null);
  assert.deepEqual(zotero.incidents, ['I72']);
  assert.equal(data.incidents.I72.url, 'https://chalkbadger.com/#questions/i72');
  const mysql = data.warnings.find(w => w.id === 'CBW-2026-0009');
  assert.deepEqual(mysql.versions, ['1.1.7']);
  assert.equal(mysql.fixed, '1.1.8');
  const badge = data.assays.find(a => a.id === 'ASSAY-2026-0012');
  assert.equal(badge.tested, '1.1.8');
  assert.equal(badge.kind, 'pattern');
  assert.equal(badge.url, 'https://assay.chalkbadger.com/assays/ASSAY-2026-0012/');
  assert.equal(data.assays.find(a => a.id === 'ASSAY-2026-0007').kind, 'boundary');
});

test('only warnings with a documented range publish an affected expression', () => {
  const { warnings } = JSON.parse(readFileSync('dist/data/stay-safe-v1.json', 'utf8'));
  const ranges = [
    ['CBW-2026-0007', '<1.20.0'],
    ['CBW-2026-0008', '<0.2.5'],
    ['CBW-2026-0009', '<1.1.8'],
  ];
  for (const [id, affected] of ranges) {
    assert.equal(warnings.find(w => w.id === id)?.affected, affected);
  }
  for (const [id, version] of [['CBW-2026-0003', '0.18.1'], ['CBW-2026-0010', '2.0.9']]) {
    const warning = warnings.find(w => w.id === id);
    assert.deepEqual(warning.versions, [version]);
    assert.equal(Object.hasOwn(warning, 'affected'), false);
  }
});
