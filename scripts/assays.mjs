// Copy each badge's wording, tested version and state from the issuer, chalkbadger/assay.
// The issuer owns these fields; content/assays.json keeps a copy so the build stays offline.
// npm run assays            update content/assays.json from assay's main branch
// npm run assays -- --check exit 1 when the copy differs (the site check runs this)
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const raw = 'https://raw.githubusercontent.com/chalkbadger/assay/';
const versionPattern = /\bv?(\d+(?:\.\d+)+)\b/;

// Replace a version as a whole token, so 1.1.8 never matches inside 11.1.80.
export function swapVersion(text, from, to) {
  const escaped = from.replaceAll('.', '\\.');
  return text.replace(new RegExp('(?<![\\d.])' + escaped + '(?!\\w|\\.\\d)', 'g'), to);
}

// Git, not the GitHub API: a CI runner shares the API's unauthenticated rate limit with other jobs.
const assayMain = () => execFileSync('git', ['ls-remote', 'https://github.com/chalkbadger/assay', 'refs/heads/main'],
  { encoding: 'utf8', timeout: 15000 }).split('\t')[0];

// Returns the differences found, and applies the issuer's values to `assays` in place.
// `questions` holds the findings; an assay's own finding repeats the version in its scope.
export async function syncAssays(assays, questions = [], request = fetch, main = assayMain) {
  async function read(url, optional = false) {
    const response = await request(url, { signal: AbortSignal.timeout(15000), redirect: 'error' });
    if (response.status === 404 && optional) return null;
    if (!response.ok) throw new Error('HTTP ' + response.status + ' reading ' + url);
    return response.text();
  }
  const commit = main();
  if (!/^[a-f0-9]{40}$/.test(commit ?? '')) throw new Error('Invalid assay main revision');
  const board = await read(raw + commit + '/CHALKBOARD.md');
  const states = new Map(board.split('\n').filter(line => /^\|\s*\[ASSAY-/.test(line)).map(line => [
    line.match(/\[(ASSAY-\d{4}-\d{4})\]/)?.[1], line.trim().replace(/\|$/, '').split('|').at(-2).trim()
  ]));
  const changes = [];
  for (const [key, a] of Object.entries(assays)) {
    if (a.issuer !== 'chalkbadger' || !a.badge) continue;
    const status = states.get(a.id);
    if (status && status !== a.badge.status) {
      changes.push(a.id + ' state: ' + a.badge.status + ' → ' + status);
      a.badge.status = status;
    }
    const file = await read(raw + commit + '/badges/' + a.id + '.json', true);
    if (file === null) continue;
    const { message } = JSON.parse(file);
    if (typeof message !== 'string' || !message || message === a.badge.message) continue;
    changes.push(a.id + ' badge: ' + a.badge.message + ' → ' + message);
    a.badge.message = message;
    const version = message.match(versionPattern)?.[1];
    if (!version || !a.testedVersion || version === a.testedVersion) continue;
    // The tested version also appears in the setup line, the caption makers copy, the results table and the finding's scope.
    const findings = questions.filter(q => String(q.tested) === key);
    for (const holder of [a, a.badge, a.placement, a.readOnly, a.measurements, ...findings].filter(Boolean)) {
      for (const key of ['setup', 'caption', 'scope']) {
        if (typeof holder[key] === 'string') holder[key] = swapVersion(holder[key], a.testedVersion, version);
      }
    }
    changes.push(a.id + ' tested version: ' + a.testedVersion + ' → ' + version);
    a.testedVersion = version;
  }
  return { commit, changes };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const path = new URL('../content/assays.json', import.meta.url);
  const questionsPath = new URL('../content/questions.json', import.meta.url);
  const check = process.argv.includes('--check');
  try {
    const assays = JSON.parse(readFileSync(path, 'utf8'));
    const questions = JSON.parse(readFileSync(questionsPath, 'utf8'));
    const { commit, changes } = await syncAssays(assays, questions);
    for (const change of changes) console.log('  ' + change);
    if (!changes.length) console.log('Badges match chalkbadger/assay at ' + commit.slice(0, 7));
    else if (check) {
      console.error(changes.length + ' differences from chalkbadger/assay at ' + commit.slice(0, 7) +
        '. Run npm run assays, then npm run snapshot, and commit the result.');
      process.exitCode = 1;
    } else {
      writeFileSync(path, JSON.stringify(assays, null, 2) + '\n');
      writeFileSync(questionsPath, JSON.stringify(questions, null, 2) + '\n');
      console.log('Updated content/assays.json and questions.json from chalkbadger/assay at ' + commit.slice(0, 7) + '. Check the captions, then run npm run snapshot.');
    }
  } catch (error) {
    console.error('Could not compare with chalkbadger/assay. ' + error.message);
    process.exitCode = 1;
  }
}
