import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { review, summary } from '../scripts/review.mjs';

const source = 'https://github.com/owner/tool/issues/8';
const row = (id, url) => '## ' + id + '. Example\n- Source: [Report](' + url + ')\n';
const content = {
  assays: {
    1: { issuer: 'chalkbadger', id: 'ASSAY-2026-0001', badge: { status: 'Current', message: 'stops denied calls' } },
    2: { issuer: 'chalkbadger', id: 'ASSAY-2026-0002' },
    3: { issuer: 'Partner', id: 'PARTNER-1' }
  },
  tools: { client: { repo: 'owner/tool' } },
  questions: [{ also: [{ tool: 'client', n: 8 }] }],
  warnings: [{ source: 'https://example.org/warning', refs: [['I1', 'https://github.com/chalkbadger/stay-safe/blob/main/incidents.md#i1-title']] }]
};
const commit = 'a'.repeat(40), folders = 'b'.repeat(40), files = 'c'.repeat(40);
const entry = (path, sha = 'd'.repeat(40)) => ({ path, sha });
const records = {
  main: JSON.stringify({ object: { sha: commit } }),
  [commit]: JSON.stringify({ tree: [entry('assays', folders), entry('badges', files)] }),
  [folders]: JSON.stringify({ tree: [entry('ASSAY-2026-0001'), entry('ASSAY-2026-0003')] }),
  [files]: JSON.stringify({ tree: [entry('ASSAY-2026-0001.json')] }),
  'CHALKBOARD.md': '| [ASSAY-2026-0001](a) | Tool | Claim | Withdrawn | Accepted |\n' +
    '| [ASSAY-2026-0003](b) | Tool | Claim | Current | None |',
  'ASSAY-2026-0001.json': JSON.stringify({ message: 'revised' }),
  incidents: JSON.stringify(['README.md', 'plan-60395f.md'].map(name => ({ name, type: 'file' }))),
  'plan-60395f.md': row('plan-60395f', 'https://example.org/new'),
  'incidents.md': row('I1', 'https://example.org/a') + row('I2', source + '#issuecomment-33') +
    row('I3', 'https://example.org/new/') + row('I4', 'https://example.org/other')
};
const mock = (files = records) => async url => {
  const { hostname, pathname } = new URL(url);
  assert(['raw.githubusercontent.com', 'api.github.com'].includes(hostname));
  const body = files[pathname.split('/').at(-1)];
  return new Response(body, { status: body ? 200 : 404 });
};

test('flags drift and new or missing records while keeping outside issuers separate', async () => {
  const { changes, leads } = await review(content, mock());
  assert.deepEqual(changes, [
    'ASSAY-2026-0001 status changed from Current to Withdrawn',
    'ASSAY-2026-0001 badge wording differs',
    'ASSAY-2026-0003 is new on the Chalkboard (Current)',
    'ASSAY-2026-0002 missing from the Chalkboard'
  ]);
  assert.deepEqual(leads.map(x => x.id), ['plan-60395f', 'I4']);
});

test('stops on unavailable or unrecognized inputs', async () => {
  await assert.rejects(review(content, mock({})), /HTTP 404/);
  await assert.rejects(review(content, mock({ ...records, 'incidents.md': 'unknown format' })), /incident headings/);
});

test('reports a withdrawal even if the issuer removed the badge', async () => {
  const { changes } = await review(content, mock({ ...records, 'ASSAY-2026-0001.json': null }));
  assert(changes.includes('ASSAY-2026-0001 status changed from Current to Withdrawn'));
  assert(changes.includes('ASSAY-2026-0001 badge file is missing'));
});

const hash = section => createHash('sha256').update(section.trim()).digest('hex');
const expectedHashes = {
  'plan-60395f': hash(records['plan-60395f.md']),
  I1: hash(row('I1', 'https://example.org/a')),
  I2: hash(row('I2', source + '#issuecomment-33')),
  I3: hash(row('I3', 'https://example.org/new/')),
  I4: hash(row('I4', 'https://example.org/other'))
};

test('the local hash inventory covers exactly the published incident IDs', () => {
  const read = file => JSON.parse(readFileSync(new URL('../content/' + file, import.meta.url), 'utf8'));
  const hashes = read('incident-hashes.json');
  assert.deepEqual(Object.keys(hashes).sort(), Object.keys(read('incidents.json').records).sort());
  for (const value of Object.values(hashes)) assert.match(value, /^[0-9a-f]{64}$/);
});

test('the inventory ignores CRLF, outer whitespace, preambles and section order', async () => {
  const files = {
    ...records,
    'plan-60395f.md': '# File heading\r\n' + records['plan-60395f.md'].replaceAll('\n', '\r\n') + '\r\n ',
    'incidents.md': '# Index\r\n' + records['incidents.md'].trim().split(/(?=^## )/m).reverse()
      .map(section => section.trim().replaceAll('\n', '\r\n')).join('\r\n \r\n')
  };
  const result = await review({ ...content, incidentHashes: expectedHashes }, mock(files));
  assert.deepEqual(result.incidentChanges, []);
  assert.deepEqual(result.leads, []);
  assert.deepEqual(result.changes, (await review(content, mock())).changes);
});

test('new IDs remain distinct when reports, issues or warnings share their sources', async () => {
  const files = {
    ...records,
    'incidents.md': records['incidents.md'] + row('I5', source) + row('I6', source) +
      row('I7', 'https://example.org/warning') + row('I8', 'https://example.org/new')
  };
  const { leads, incidentChanges } = await review({ ...content, incidentHashes: expectedHashes }, mock(files));
  assert.deepEqual(leads.map(r => r.id), ['I8', 'I7', 'I6', 'I5']);
  assert.deepEqual(incidentChanges, []);
});

test('detects removed sections, edits to headings, source URLs and body text by ID', async () => {
  const files = {
    ...records,
    'plan-60395f.md': records['plan-60395f.md'] + '- Correction: new evidence\n',
    'incidents.md': row('I1', 'https://example.org/a').replace('Example', 'New title') +
      row('I2', source + '#issuecomment-34') + row('I4', 'https://example.org/other')
  };
  const { leads, incidentChanges } = await review({ ...content, incidentHashes: expectedHashes }, mock(files));
  assert.deepEqual(leads, []);
  assert.deepEqual(incidentChanges, [
    'plan-60395f source section changed', 'I1 source section changed',
    'I2 source section changed', 'I3 missing from Stay Safe'
  ]);
});

test('stops on malformed hashes or duplicate upstream incident IDs', async () => {
  for (const incidentHashes of [null, [], { I1: 'ABC' }, { I1: 'A'.repeat(64) }, { bad: expectedHashes.I1 }]) {
    await assert.rejects(review({ ...content, incidentHashes }, mock()), /Invalid incident hash/);
  }
  const files = { ...records, 'incidents.md': records['incidents.md'] + row('I1', source) };
  await assert.rejects(review({ ...content, incidentHashes: expectedHashes }, mock(files)), /Duplicate incident ID I1/);
});

test('the review inventory covers every first-party assay and its published badge', () => {
  const read = file => JSON.parse(readFileSync(new URL('../content/' + file, import.meta.url), 'utf8'));
  const hashes = read('assay-hashes.json');
  const local = Object.values(read('assays.json')).filter(a => a.issuer === 'chalkbadger');
  assert.deepEqual(Object.keys(hashes).sort(), local.map(a => a.id).sort());
  for (const a of local) {
    const row = hashes[a.id];
    assert.match(row.report, /^[a-f0-9]{40}$/);
    assert.match(row.listing, /^[a-f0-9]{64}$/);
    if (a.badge?.status === 'Current') assert.match(row.badgeFile, /^[a-f0-9]{40}$/);
  }
});

test('pin reads and detect changed evidence, challenges and badges with unchanged wording', async () => {
  const initial = await review({ ...content, incidentHashes: expectedHashes }, mock());
  const changed = {
    ...records,
    [folders]: JSON.stringify({ tree: [entry('ASSAY-2026-0001', commit), entry('ASSAY-2026-0003'), entry('ASSAY-2026-0004')] }),
    [files]: JSON.stringify({ tree: [entry('ASSAY-2026-0001.json', folders)] }),
    'CHALKBOARD.md': records['CHALKBOARD.md'].replace('Accepted', 'Pending')
  };
  const request = mock(changed);
  const current = await review({ ...content, incidentHashes: expectedHashes, assayHashes: initial.assayHashes }, async url => {
    if (url.startsWith('https://raw.')) assert(url.includes('/' + commit + '/'));
    if (url.includes('/contents/')) assert(url.endsWith('?ref=' + commit));
    return request(url);
  });
  for (const suffix of ['report, history or evidence changed', 'badge file changed', 'Chalkboard entry changed']) {
    assert(current.changes.includes('ASSAY-2026-0001 ' + suffix));
  }
  assert(current.changes.includes('ASSAY-2026-0004 report not listed on the Chalkboard'));
  assert.match(summary(current), /Editorial review needed/);
});

test('never copy incident text or third-party links to the Actions summary', async () => {
  const incident = row('I42', 'https://other.example/report').replace('Example', 'ping @example');
  const out = await review({ ...content, incidentHashes: expectedHashes }, mock({
    ...records, 'incidents.md': records['incidents.md'] + incident
  }));
  assert.match(summary(out), /I42/);
  assert.doesNotMatch(summary(out), /@example|other\.example/);
  assert.match(summary({ ...out, leads: [], changes: [] }), /All published records match/);
});

test('reject duplicate assay rows and truncated source trees', async () => {
  await assert.rejects(review(content, mock({ ...records, [folders]: '{"tree":[],"truncated":true}' })), /Incomplete/);
  await assert.rejects(review(content, mock({ ...records, 'CHALKBOARD.md': records['CHALKBOARD.md'] + '\n' + records['CHALKBOARD.md'] })), /Duplicate assay/);
});

test('flags an assay page whose badge markdown differs from the homepage snippet', async () => {
  const url = 'https://assay.chalkbadger.com/assays/ASSAY-2026-0001/';
  const current = { assays: { 1: { issuer: 'chalkbadger', id: 'ASSAY-2026-0001', url, badge: { status: 'Current', message: 'stops denied calls · tool v1.0' } } },
    tools: content.tools, questions: [], warnings: [] };
  const snippet = '[![Assay · stops denied calls · tool v1.0](https://img.shields.io/endpoint?url=https://assay.chalkbadger.com/badges/ASSAY-2026-0001.json)](' + url + ')';
  const files = { ...records, 'CHALKBOARD.md': '| [ASSAY-2026-0001](a) | Tool | Claim | Current | None |',
    'ASSAY-2026-0001.json': JSON.stringify({ message: 'stops denied calls · tool v1.0' }) };
  const drift = 'ASSAY-2026-0001 assay page badge markdown differs from the homepage';
  const page = markdown => review(current, mock({ ...files, 'index.md': '## Are you the maker?\n\n```markdown\n' + markdown + '\n```\n' }));
  assert(!(await page(snippet)).changes.includes(drift));
  assert((await page(snippet.replace('tool v1.0](', 'tool v0.9]('))).changes.includes(drift));
  assert((await page(snippet.replace('Assay · ', 'Assay: '))).changes.includes(drift));
  assert((await review(current, mock(files))).changes.includes('ASSAY-2026-0001 assay page is missing'));
  // A badge already placed in a README has no maker box, so its page isn't checked.
  current.assays[1].placement = { host: 'Tool', url: 'https://example.org/readme', scope: 'scope' };
  assert(!(await review(current, mock(files))).changes.some(change => change.includes('assay page')));
});
