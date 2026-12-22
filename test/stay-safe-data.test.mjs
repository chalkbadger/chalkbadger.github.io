import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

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
