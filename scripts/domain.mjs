// Check the configured Pages host over HTTPS without changing any DNS records.
import { resolveCname, resolveNs } from 'node:dns/promises';
import { existsSync, readFileSync } from 'node:fs';

const domain = 'chalkbadger.com';
const host = 'www.' + domain;
const target = 'chalkbadger.github.io';
const file = new URL('../CNAME', import.meta.url);
const configured = existsSync(file) && readFileSync(file, 'utf8').trim();
if (configured && ![domain, host].includes(configured)) throw new Error('Unexpected Pages hostname');

async function records(name, lookup) {
  try {
    const values = await lookup(name);
    console.log(name, values.join(', '));
    return values.map(value => value.toLowerCase().replace(/\.$/, ''));
  } catch (err) {
    console.log(name, err.code);
    return [];
  }
}
const [, aliases] = await Promise.all([
  records(domain, resolveNs), records(host, resolveCname), records('assay.' + domain, resolveCname)
]);
if (configured === host && !aliases.includes(target)) {
  console.log('No direct www CNAME to ' + target + ' was observed. Check DNS or proxy settings.');
}
if (configured) {
  const response = await fetch('https://' + configured + '/', {redirect:'error', signal:AbortSignal.timeout(15000)});
  const html = await response.text();
  if (!response.ok || !html.includes('data-tab="questions"')) {
    throw new Error('The custom hostname did not serve the chalkbadger directory');
  }
  console.log(configured + ' serves chalkbadger over HTTPS.');
  // This check can start before Pages has finished deploying the current change.
  const snapshot = new URL('../index.html', import.meta.url);
  if (existsSync(snapshot)) {
    console.log(html === readFileSync(snapshot, 'utf8') ? 'Live HTML matches the tested snapshot.' :
      'Live HTML differs from this snapshot. Recheck after the Pages deployment completes.');
  }
}
