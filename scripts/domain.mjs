// Public, read-only deployment check. Keep the working Pages URL until www is ready.
import { resolveCname, resolveNs } from 'node:dns/promises';
import { existsSync, readFileSync } from 'node:fs';

const domain = 'chalkbadger.com';
const host = 'www.' + domain;
const target = 'chalkbadger.github.io';
const file = new URL('../CNAME', import.meta.url);
const configured = existsSync(file) && readFileSync(file, 'utf8').trim();
if (configured && configured !== host) throw new Error('Unexpected Pages hostname');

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
if (!aliases.includes(target)) {
  console.log('No direct www CNAME to ' + target + ' was observed. Check DNS or proxy settings.');
}
if (configured) {
  const response = await fetch('https://' + host + '/', {redirect:'error', signal:AbortSignal.timeout(15000)});
  if (!response.ok || !(await response.text()).includes('data-tab="questions"')) {
    throw new Error('The custom hostname did not serve the Chalkbadger directory');
  }
  console.log('The custom domain serves Chalkbadger over HTTPS.');
}
