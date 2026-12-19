// Convert a batch of independently edited findings and pinned source records into site content.
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { compileContent } from './content.mjs';
import { review } from './review.mjs';

const read = (dir, name) => JSON.parse(readFileSync(join(dir, name + '.json'), 'utf8'));
const write = (dir, name, records) => writeFileSync(join(dir, name + '.json'), JSON.stringify(records, null, 2) + '\n');
const root = 'https://github.com/chalkbadger/stay-safe/blob/';

// Editors assess the evidence. Catch repeated copy and extra requests before staging.
function checkDecision(finding, record) {
  const { id, analysis, action, followups } = finding;
  assert(Array.isArray(followups) && followups.length <= 1, id + ' needs zero or one follow-up');
  const seen = new Map();
  for (const [field, text] of Object.entries({ what: record?.what, analysis, action })) {
    assert(typeof text === 'string' && text.trim(), id + ' needs ' + field);
    const key = text.trim().replace(/\s+/g, ' ').replace(/[.!?]+$/, '').toLowerCase();
    assert(!seen.has(key), id + ' ' + field + ' repeats ' + seen.get(key));
    seen.set(key, field);
  }
}

export function prepareBatch(batch, delta, dir = 'content') {
  const { entries, revision } = batch;
  assert(/^[0-9a-f]{40}$/.test(revision) && revision === delta.revisions.staySafe,
    'Stay Safe revision changed. Recheck the batch at the new revision.');
  assert(Array.isArray(entries) && entries.length, 'No new findings');
  assert(!delta.incidentChanges.length, 'Resolve changed or missing incident sources separately first.');
  const pending = new Map(delta.leads.map(row => [row.id, row]));
  const questions = read(dir, 'questions');
  const tools = read(dir, 'tools');
  const archive = read(dir, 'incidents');
  const hashes = read(dir, 'incident-hashes');
  const additions = entries.map(({ finding, record }) => {
    const { id } = finding;
    const lead = pending.get(id);
    assert(lead && /^[a-z0-9-]+-[a-f0-9]{6}$/.test(id) &&
      !Object.hasOwn(archive.records, id) && !Object.hasOwn(hashes, id), 'Expected a new incident exactly once');
    assert(['Incident', 'External report', 'Research report'].includes(finding.kind), 'Expected a report');
    checkDecision(finding, record);
    assert(finding.curated === undefined && finding.incidentId === undefined, 'Source links are assigned automatically');
    const url = finding.kind === 'Incident'
      ? 'https://github.com/' + tools[finding.tool]?.repo + '/issues/' + finding.n : finding.url;
    assert(lead.sources.some(link => link.split('#')[0] === url?.split('#')[0]),
      'Check the original source for ' + id);
    assert(/^[a-f0-9]{64}$/.test(delta.incidentHashes[id]), 'Missing source fingerprint');
    pending.delete(id);
    hashes[id] = delta.incidentHashes[id];
    archive.records[id] = record;
    return { ...finding, incidentId: id, curated: root + revision + '/incidents/' + id + '.md' };
  });
  // A held item remains visible to the next comparison. Never mark it reviewed by implication.
  if (!pending.size) archive.revision = revision;
  questions.unshift(...additions);
  const data = { questions, incidents: archive, 'incident-hashes': hashes };
  const temp = mkdtempSync(join(tmpdir(), 'chalkbadger-batch-'));
  try {
    cpSync(dir, temp, { recursive: true });
    for (const [name, rows] of Object.entries(data)) write(temp, name, rows);
    compileContent(temp);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
  return { data, pending: [...pending.keys()] };
}

export async function applyBatch(batch, dir = 'content', request = fetch, { checkOnly = false } = {}) {
  const delta = await review({ assays: read(dir, 'assays'), assayHashes: read(dir, 'assay-hashes'),
    incidentHashes: read(dir, 'incident-hashes') }, request);
  const { data, pending } = prepareBatch(batch, delta, dir);
  if (!checkOnly) for (const [name, rows] of Object.entries(data)) write(dir, name, rows);
  return { pending, assays: delta.changes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const checkOnly = args.includes('--check');
  const paths = args.filter(arg => !arg.startsWith('-'));
  assert(paths.length === 1 && args.length === (checkOnly ? 2 : 1), 'Usage: npm run incidents -- [--check] batch.json');
  const batch = JSON.parse(readFileSync(paths[0], 'utf8'));
  const { pending, assays } = await applyBatch(batch, 'content', fetch, { checkOnly });
  console.log((checkOnly ? 'Checked ' : 'Prepared ') + batch.entries.length + ' homepage findings.');
  if (checkOnly) console.log('No site files changed. Review evidence, consequences and reader checks before approval.');
  if (pending.length) console.log('Still pending: ' + pending.join(', '));
  if (assays.length) console.log('Separate assay changes: ' + assays.length);
}
