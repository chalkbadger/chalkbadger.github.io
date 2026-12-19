import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepareBatch } from '../scripts/incident-batch.mjs';

const read = name => JSON.parse(readFileSync('content/' + name + '.json', 'utf8'));
const revision = 'b'.repeat(40);
const id = 'sample-abcdef';
const url = 'https://example.com/reports/1';
const finding = {
  id, kind: 'External report', title: 'A viewer could edit the draft', authors: 'Reporter',
  label: 'Test report', role: 'Reported by', topic: 'access', url: url + '#observation',
  date: '18 Dec 2026', analysis: 'The project role still allowed edits.',
  action: 'Check the role attached to the project.', followups: []
};
const record = { harness: 'Test setup', what: 'A save succeeded.', condition: 'Project editor',
  control: 'Project role', confidence: 'Reported' };
const batch = { revision, entries: [{ finding, record }] };
const delta = { revisions: { staySafe: revision }, incidentChanges: [],
  incidentHashes: { [id]: '1'.repeat(64) }, leads: [{ id, sources: [url] }] };

test('new reports keep the observation, consequence and reader check distinct', () => {
  const edit = props => prepareBatch({ revision, entries: [{ finding: { ...finding, ...props }, record }] }, delta);
  assert.throws(() => edit({ analysis: ' A   save succeeded! ' }), /analysis repeats what/);
  assert.throws(() => edit({ action: finding.analysis.toUpperCase() }), /action repeats analysis/);
  const question = { kind: 'evidence', label: 'Which role was active when the draft changed?' };
  assert.equal(edit({ followups: [question] }).data.questions[0].followups.length, 1);
  assert.throws(() => edit({ followups: [question, { kind: 'test', label: 'Would a viewer see the same button?' }] }),
    /zero or one follow-up/);
});

test('prepare a finding, attribution, archive and source fingerprint together', () => {
  const { data, pending } = prepareBatch(batch, delta);
  assert.deepEqual(pending, []);
  assert.equal(data.questions[0].incidentId, id);
  assert.equal(data.questions[0].url, url + '#observation');
  assert.equal(data.questions[0].curated, 'https://github.com/chalkbadger/stay-safe/blob/' + revision + '/incidents/' + id + '.md');
  assert.deepEqual(data.questions.slice(1), read('questions'));
  assert.deepEqual(data.incidents.records[id], record);
  assert.equal(data.incidents.revision, revision);
  assert.equal(data['incident-hashes'][id], delta.incidentHashes[id]);
  assert.equal(read('incidents').records[id], undefined);
});

test('holding a report keeps it in the queue and preserves the last complete archive revision', () => {
  const other = 'other-abc123';
  const { data, pending } = prepareBatch(batch, { ...delta, leads: [...delta.leads, { id: other }] });
  assert.deepEqual(pending, [other]);
  assert.equal(data.incidents.revision, read('incidents').revision);
  assert.equal(data['incident-hashes'][other], undefined);
});

test('reject a stale batch, untracked sources, duplicates, wrong citations and incomplete copy', () => {
  assert.throws(() => prepareBatch({ ...batch, revision: 'c'.repeat(40) }, delta), /revision changed/);
  assert.throws(() => prepareBatch(batch, { ...delta, incidentChanges: ['I1 missing'] }), /Resolve changed/);
  assert.throws(() => prepareBatch(batch, { ...delta, leads: [] }), /exactly once/);
  assert.throws(() => prepareBatch({ revision, entries: [...batch.entries, ...batch.entries] }, delta), /exactly once/);
  assert.throws(() => prepareBatch(batch, { ...delta, incidentHashes: {} }), /fingerprint/);
  const edit = props => prepareBatch({ revision, entries: [{ finding: { ...finding, ...props }, record }] }, delta);
  assert.throws(() => edit({ url: 'https://example.com/reports/2' }), /original source/);
  assert.throws(() => edit({ curated: url }), /automatically/);
  assert.throws(() => edit({ action: '' }), /action/);
  assert.throws(() => edit({ analysis: '' }), /analysis/);
  assert.throws(() => edit({ authors: '' }), /authors/);
});
