// Read-only: compares the Stay Safe version the site names with the latest on PyPI, and the pinned
// scan prompt with that version's tag. Exits 0 when both match, 2 when one doesn't, 1 when it couldn't check.
import { readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const pypi = 'https://pypi.org/pypi/stay-safe/json';
const raw = 'https://raw.githubusercontent.com/chalkbadger/stay-safe/';
const release = /^\d+(?:\.\d+)+$/;

export function siteVersion(app) {
  const version = app.match(/^const staySafeVersion='([^']+)';$/m)?.[1];
  const commit = app.match(/^const scanPromptCommit='([0-9a-f]{40})';$/m)?.[1];
  if (!release.test(version ?? '') || !commit) throw new Error('No staySafeVersion or scanPromptCommit in site/app.js');
  return { version, commit };
}

export async function check({ version, commit }, request = fetch, wait = sleep) {
  async function read(url) {
    for (let attempt = 1; ; attempt++) {
      try {
        const response = await request(url, { signal: AbortSignal.timeout(10000) });
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return await response.text();
      } catch (error) {
        if (attempt === 3) throw new Error(new URL(url).hostname + ': ' + error.message, { cause: error });
        await wait(3000);
      }
    }
  }
  const problems = [], unchecked = [];
  await Promise.all([
    (async () => {
      const latest = JSON.parse(await read(pypi))?.info?.version;
      if (!release.test(latest ?? '')) throw new Error('pypi.org: no release version in the answer');
      if (latest !== version) problems.push('The site names stay-safe ' + version + ', but the latest on PyPI is ' + latest + '.');
    })().catch(error => unchecked.push(error.message)),
    (async () => {
      const [pinned, tagged] = await Promise.all([commit, 'v' + version].map(ref => read(raw + ref + '/docs/local-scan-prompt.txt')));
      if (pinned !== tagged) problems.push('The scan prompt pinned at ' + commit.slice(0, 7) + ' differs from the v' + version + ' file.');
    })().catch(error => unchecked.push(error.message))
  ]);
  return { problems, unchecked };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const site = siteVersion(readFileSync(new URL('../site/app.js', import.meta.url), 'utf8'));
  const { problems, unchecked } = await check(site);
  const say = text => console.log((process.env.GITHUB_ACTIONS ? '::error::' : '') + text);
  for (const problem of problems) say(problem + ' See "When Stay Safe releases a version" in OPERATIONS.md.');
  for (const reason of unchecked) say('Couldn\'t check. This doesn\'t mean the version is wrong. ' + reason);
  if (!problems.length && !unchecked.length) console.log('The site names stay-safe ' + site.version + ', the latest on PyPI, and its scan prompt matches that tag.');
  process.exitCode = problems.length ? 2 : unchecked.length ? 1 : 0;
}
