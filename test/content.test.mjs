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

test('a second source can update a question without replacing its recommendations', t => {
  const { dir, update } = fixture(t);
  update('questions', rows => {
    const q = rows.find(row => row.id === 'folder');
    (q.also ??= []).push({ tool: 'opencode', n: 999999, by: 'example', date: '18 Dec 2026',
      summary: 'Another setup', detail: 'An observation on another machine.' });
  });
  update('editorial', e => e.revisions.folder = ['18 Dec 2026', 'Added another setup.']);
  const data = compileContent(dir);
  const item = runInNewContext(data + 'cases.find(q=>q.id==="folder")');
  assert.equal(item.updated, '18 Dec 2026');
  assert.equal(item.also.at(-1).by, 'example');
  assert(item.experience && item.answers.length);
});

test('resolved warnings retain a dated explanation and their original ID', t => {
  const { dir, update } = fixture(t);
  update('warnings', rows => Object.assign(rows[0], { status: 'Resolved', resolution: '' }));
  assert.throws(() => compileContent(dir), /resolution/);
  update('warnings', rows => rows[0].resolution = 'Fixed in the reviewed release.');
  assert.match(compileContent(dir), /Fixed in the reviewed release/);
});

for (const [name, collection, edit] of [
  ['duplicate question', 'questions', q => q.push(q[0])],
  ['invalid attribution', 'assays', a => delete a[1].issuer],
  ['invalid tested scope', 'assays', a => delete a[1].setup],
  ['broken evidence', 'questions', q => q[0].tests.push(99999999)],
  ['bad badge state', 'assays', a => a[1].badge.status = 'Safe'],
  ['missing tool', 'warnings', w => w[0].tool = 'unknown-tool'],
  ['private link', 'warnings', w => w[0].source = 'https://github.com/example/research-private/issues/42'],
  ['markup in prose', 'questions', q => q[0].title = '<b>Example</b>'],
  ['non-HTTPS link', 'warnings', w => w[0].source = 'http://example.com/'],
  ['unpublished data', 'tools', o => o.codex.embargoed = 'example']
]) {
  test('reject ' + name, t => {
    const { dir, update } = fixture(t);
    update(collection, edit);
    assert.throws(() => compileContent(dir));
  });
}
