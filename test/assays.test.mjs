import assert from 'node:assert/strict';
import test from 'node:test';
import { swapVersion, syncAssays } from '../scripts/assays.mjs';

const commit = 'a'.repeat(40);
const files = {
  'CHALKBOARD.md': '| [ASSAY-2026-0001](a) | 2026-12-20 | Boundary | Tool v1.2.0 | Claim | Current | None |\n' +
    '| [ASSAY-2026-0002](b) | 2026-12-20 | Pattern | Other | Claim | Out of date | None |',
  'ASSAY-2026-0001.json': JSON.stringify({ message: 'stops denied calls · tool v1.2.0' }),
  'ASSAY-2026-0002.json': JSON.stringify({ message: 'masks secrets · other 2.0' })
};
const mock = async url => {
  const { hostname, pathname } = new URL(url);
  assert.equal(hostname, 'raw.githubusercontent.com');
  assert(pathname.startsWith('/chalkbadger/assay/' + commit + '/'));
  const body = files[pathname.split('/').at(-1)];
  return new Response(body, { status: body ? 200 : 404 });
};
const records = () => ({
  1: { issuer: 'chalkbadger', id: 'ASSAY-2026-0001', testedVersion: '1.1.0', setup: 'Tool 1.1.0 · Linux · Python 1.1.0x',
    badge: { status: 'Current', message: 'stops denied calls · tool v1.1.0', caption: 'Tested by Assay: Tool v1.1.0 on Linux.' },
    measurements: { caption: 'Tool 1.1.0 results' }, placement: { host: 'Tool', scope: 'the wrapper' } },
  2: { issuer: 'chalkbadger', id: 'ASSAY-2026-0002', testedVersion: '2.0', setup: 'Other 2.0',
    badge: { status: 'Current', message: 'masks secrets · other 2.0', caption: 'Other 2.0' } },
  3: { issuer: 'Partner', id: 'PARTNER-1', badge: { status: 'Current', message: 'kept' } }
});

test('copies the issuer’s badge wording, version and state', async () => {
  const assays = records();
  const questions = [{ tested: 1, scope: 'We tested Tool 1.1.0.' }, { tested: 2, scope: 'Other 2.0' }];
  const { commit: read, changes } = await syncAssays(assays, questions, mock, () => commit);
  assert.equal(read, commit);
  assert.equal(assays[1].badge.message, 'stops denied calls · tool v1.2.0');
  assert.equal(assays[1].testedVersion, '1.2.0');
  assert.equal(assays[1].setup, 'Tool 1.2.0 · Linux · Python 1.1.0x');
  assert.equal(assays[1].badge.caption, 'Tested by Assay: Tool v1.2.0 on Linux.');
  assert.equal(assays[1].measurements.caption, 'Tool 1.2.0 results');
  assert.equal(questions[0].scope, 'We tested Tool 1.2.0.');
  assert.equal(assays[2].badge.status, 'Out of date');
  assert.equal(assays[2].testedVersion, '2.0');
  assert.equal(assays[3].badge.message, 'kept');
  assert.deepEqual(changes, [
    'ASSAY-2026-0001 badge: stops denied calls · tool v1.1.0 → stops denied calls · tool v1.2.0',
    'ASSAY-2026-0001 tested version: 1.1.0 → 1.2.0',
    'ASSAY-2026-0002 state: Current → Out of date'
  ]);
  assert.deepEqual((await syncAssays(assays, questions, mock, () => commit)).changes, []);
});

test('swaps only whole versions', () => {
  assert.equal(swapVersion('1.1.8 and 11.1.80 and 1.1.8.1 and v1.1.8.', '1.1.8', '1.1.9'), '1.1.9 and 11.1.80 and 1.1.8.1 and v1.1.9.');
});
