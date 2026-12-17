import assert from 'node:assert/strict';
import test from 'node:test';
import { review } from '../scripts/review.mjs';

const source = 'https://github.com/owner/tool/issues/8';
const row = (id, url) => '## ' + id + '. Example\n- Source: [Report](' + url + ')\n';
const content = {
  assays: {
    1: { issuer: 'Chalkbadger', id: 'ASSAY-2026-0001', badge: { status: 'Current', message: 'stops denied calls' } },
    2: { issuer: 'Chalkbadger', id: 'ASSAY-2026-0002' },
    3: { issuer: 'Partner', id: 'PARTNER-1' }
  },
  tools: { client: { repo: 'owner/tool' } },
  questions: [{ also: [{ tool: 'client', n: 8 }] }],
  warnings: [{ source: 'https://example.org/warning', refs: [['I1', 'https://github.com/chalkbadger/stay-safe/blob/main/incidents.md#i1-title']] }]
};
const records = {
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
