import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check, siteVersion } from '../scripts/stay-safe-version.mjs';

const app = readFileSync('site/app.js', 'utf8');
const commit = 'a'.repeat(40);
const noWait = async () => {};
// PyPI's latest is 1.2.3. The prompt at the pinned commit matches the v1.2.3 tag only.
const online = async url => new Response(
  url.startsWith('https://pypi.org/') ? '{"info":{"version":"1.2.3"}}' : /\/(?:v1\.2\.3|a{40})\//.test(url) ? 'new prompt' : 'old prompt');
const pypiDown = answer => async url => url.startsWith('https://pypi.org/') ? answer() : online(url);

test('the site version is typed once and nowhere else', () => {
  assert.match(siteVersion(app).version, /^\d+\.\d+\.\d+$/);
  for (const file of ['site/app.js', 'site/index.html']) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), /stay-safe(?:@|==| )\d|\/blob\/v\d|--ref v\d/, file + ' types a version by hand');
  }
});

test('the current version passes', async () => {
  assert.deepEqual(await check({ version: '1.2.3', commit }, online, noWait), { problems: [], unchecked: [] });
});

test('an old version is caught, and so is a prompt left behind', async () => {
  const { problems, unchecked } = await check({ version: '1.2.2', commit }, online, noWait);
  assert.deepEqual(unchecked, []);
  assert(problems.includes('The site names stay-safe 1.2.2, but the latest on PyPI is 1.2.3.'));
  assert(problems.includes('The scan prompt pinned at aaaaaaa differs from the v1.2.2 file.'));
});

test('an outage reads as unchecked, not as a wrong version', async () => {
  for (const answer of [() => { throw new TypeError('fetch failed'); }, () => new Response('', { status: 503 }), () => new Response('{}')]) {
    const { problems, unchecked } = await check({ version: '1.2.3', commit }, pypiDown(answer), noWait);
    assert.deepEqual(problems, []);
    assert.equal(unchecked.length, 1);
    assert.match(unchecked[0], /^pypi\.org: /);
  }
});

test('a brief failure is retried', async () => {
  let calls = 0;
  const flaky = pypiDown(() => ++calls < 3 ? new Response('', { status: 502 }) : new Response('{"info":{"version":"1.2.3"}}'));
  assert.deepEqual(await check({ version: '1.2.3', commit }, flaky, noWait), { problems: [], unchecked: [] });
});
