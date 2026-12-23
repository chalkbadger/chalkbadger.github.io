// The published site: one page per view, each with its own title, description, card and canonical address,
// every old #route mapped to its page, and the committed root copy matching this build.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { browser, generated, site } from '../scripts/pages.mjs';

const index = readFileSync('site/index.html', 'utf8');
const scripts = [readFileSync('dist/guide.js', 'utf8'), readFileSync('dist/app.js', 'utf8')];
const app = browser(index, scripts);
const run = app.run;
const page = path => readFileSync(join('public', path, 'index.html'), 'utf8');
const meta = (html, attr, name) => (html.match(new RegExp('<meta ' + attr + '="' + name + '" content="([^"]*)"')) || [])[1];

test('every view has its own page with rendered content and link-preview tags', () => {
  const paths = ['/', '/research/', '/incidents/', '/tests/', '/research/open-tests/', '/warnings/', '/tools/', '/limits/', '/builders/',
    '/about/', '/settings/', '/report/', '/advice/',
    ...run('cases.map(q=>"/findings/"+q.id.toLowerCase()+"/")'),
    ...run('warnings.map(w=>"/warnings/"+w.id.toLowerCase()+"/")'),
    ...run('Object.keys(toolsIndex).map(id=>"/tools/"+id+"/")'),
    ...run('Object.keys(topics)').map(t => '/research/topic/' + t + '/')];
  for (const path of paths) {
    const html = page(path);
    const h1 = (html.match(/<main id="main"[^>]*>[\s\S]*?<h1>([\s\S]*?)<\/h1>/) || [])[1];
    assert(h1, path + ' has its content in the HTML');
    assert(html.includes('<link rel="canonical" href="' + site + path + '">'), path + ' canonical');
    assert.equal(meta(html, 'property', 'og:url'), site + path, path + ' og:url');
    assert.equal(meta(html, 'property', 'og:site_name'), 'chalkbadger');
    assert.equal(meta(html, 'name', 'twitter:card'), 'summary_large_image');
    assert.match(meta(html, 'property', 'og:image'), /^https:\/\/chalkbadger\.com\/.+\.png$/, path + ' og:image');
    for (const [attr, name] of [['property', 'og:title'], ['property', 'og:description'], ['name', 'description']])
      assert(meta(html, attr, name), path + ' ' + name);
    assert(!/href="#(?!main"|reply-|builders-)/.test(html), path + ' links use page paths');
    assert(html.includes('src="/assets/app.js"') && html.includes('href="/assets/style.css"'), path + ' shared assets');
  }
});

test('warnings, tools and tests have their own cards; other pages use the default card', () => {
  const card = path => meta(page(path), 'property', 'og:image');
  for (const id of run('warnings.map(w=>w.id.toLowerCase())')) {
    assert(existsSync('cards/warnings/' + id + '.png'), 'run npm run cards: missing card for ' + id);
    assert.equal(card('/warnings/' + id + '/'), site + '/cards/warnings/' + id + '.png');
  }
  for (const id of run('Object.keys(toolsIndex)')) {
    assert(existsSync('cards/tools/' + id + '.png'), 'run npm run cards: missing card for tool ' + id);
    assert.equal(card('/tools/' + id + '/'), site + '/cards/tools/' + id + '.png');
  }
  for (const id of run('cases.filter(q=>q.tested).map(q=>q.id)')) {
    assert(existsSync('cards/findings/' + id + '.png'), 'run npm run cards: missing card for test ' + id);
    assert.equal(card('/findings/' + id + '/'), site + '/cards/findings/' + id + '.png');
  }
  assert.equal(card('/about/'), site + '/share-card.png');
  assert.equal(card('/'), site + '/share-card.png');
  const zotero = page('/warnings/cbw-2026-0003/');
  assert.equal(meta(zotero, 'property', 'og:title'), 'Your installed Zotero MCP server may still be compromised');
  assert(meta(zotero, 'property', 'og:description').startsWith('Removing a release from a registry leaves installed copies in place.'));
});

test('every old #route maps to its page, which renders the same view', () => {
  const expected = {
    '': '/', 'home': '/', 'questions': '/research/', 'research': '/research/', 'findings': '/research/',
    'questions/reports': '/incidents/', 'questions/most-reported': '/incidents/', 'questions/tested': '/tests/',
    'questions/unanswered': '/research/open-tests/', 'questions/topic/access': '/research/topic/access/',
    'questions/topic/limits/unanswered': '/research/topic/limits/open-tests/', 'questions/topic/limits/reports': '/research/topic/limits/incidents/',
    'questions/i52': '/findings/turns/', 'questions/turns': '/findings/turns/', 'questions/cost/key': '/findings/paid-key/#reply-key', 'questions/folder/windows': '/findings/folder/#reply-windows',
    'questions?page=2&q=Claude': '/research/?page=2&q=Claude',
    'warnings': '/warnings/', 'warnings/CBW-2026-0003': '/warnings/cbw-2026-0003/', 'warnings/CBW-2026-0003/do': '/warnings/cbw-2026-0003/#reply-do',
    'warnings?q=codex': '/warnings/?q=codex', 'tools': '/tools/', 'tools/codex': '/tools/codex/', 'tools?q=OpenCode': '/tools/?q=OpenCode',
    'badges': '/#builders-tested', 'badges?q=codex': '/limits/?q=codex', 'limits': '/limits/', 'builders': '/builders/',
    'toolmakers': '/builders/#builders-toolmakers', 'incidents': '/builders/#builders-incidents', 'risks': '/builders/#builders-checks',
    'about': '/about/', 'settings': '/settings/', 'report': '/report/', 'sample-report': '/report/', 'install': '/#install',
    'ask': '/advice/', 'ask/i52': '/advice/?for=i52', 'ask/tools/codex': '/advice/?for=tools%2Fcodex', 'participate': '/participate/',
    'participate/i52': '/participate/?for=i52', 'suggest': '/suggest/', 'incident': '/incident/', 'propose': '/propose/', 'propose/codex': '/propose/?for=codex',
    'contribute/questions/i52': '/contribute/?for=questions%2Fi52', 'evidence/warnings/CBW-2026-0003': '/evidence/?for=warnings%2FCBW-2026-0003',
    'reproduce/ASSAY-2026-0001': '/reproduce/?for=ASSAY-2026-0001', 'challenge/ASSAY-2026-0001': '/challenge/?for=ASSAY-2026-0001',
  };
  const h1 = html => (html.match(/<h1>([\s\S]*?)<\/h1>/) || [])[1];
  for (const [route, path] of Object.entries(expected)) {
    assert.equal(run('hrefFor(' + JSON.stringify(route) + ')'), path, '#' + route);
    // The page at that path renders the same view as the old route.
    const [pathname, rest = ''] = path.split('#')[0].split('?');
    const fromPath = run('pathToRoute(' + JSON.stringify(pathname) + ',' + JSON.stringify(rest ? '?' + rest : '') + ')');
    const viaHash = h1(app.render(route).html), viaPath = h1(app.render(fromPath).html);
    assert.equal(viaPath, viaHash, '#' + route + ' and ' + path + ' show the same page');
    if (!path.includes('?') && !path.includes('#') && !['participate', 'ask', 'suggest', 'incident', 'propose'].includes(route.split('/')[0]))
      assert(existsSync(join('public', pathname, 'index.html')), path + ' is published');
  }
});

test('an old #route link opens its page', () => {
  let moved;
  browser(index, scripts, { pathname: '/', hash: '#warnings/CBW-2026-0003', replace: url => { moved = url; } });
  assert.equal(moved, '/warnings/cbw-2026-0003/');
  moved = undefined;
  browser(index, scripts, { pathname: '/findings/folder/', hash: '#reply-windows', replace: url => { moved = url; } });
  assert.equal(moved, undefined, 'in-page anchors stay');
});

test('sitemap lists the public pages, not the forms', () => {
  const sitemap = readFileSync('public/sitemap.xml', 'utf8');
  for (const path of ['/', '/research/', '/findings/turns/', '/warnings/cbw-2026-0003/', '/tools/codex/', '/report/'])
    assert(sitemap.includes('<loc>' + site + path + '</loc>'), path);
  assert(!sitemap.includes('/advice/') && !sitemap.includes('/participate/'));
  assert(readFileSync('robots.txt', 'utf8').includes('Sitemap: ' + site + '/sitemap.xml'));
});

test('the committed site matches this build (run npm run snapshot)', () => {
  const walk = dir => readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
  const built = walk('public').map(f => f.slice('public/'.length));
  for (const file of built) {
    assert(existsSync(file), file + ' is not committed');
    assert(readFileSync(file).equals(readFileSync(join('public', file))), file + ' differs from the build');
  }
  const owned = generated.filter(existsSync).flatMap(walk);
  const extra = owned.filter(f => !built.includes(f));
  assert.deepEqual(extra, [], 'stale published files');
});

test('the incidents page shows what each topic covers; other listings keep the plain topic list', () => {
  const incidents = page('/incidents/');
  const ranges = run('topicRanges');
  for (const [key, range] of Object.entries(ranges)) {
    assert(incidents.includes('<p class="topic-range">' + range + '</p>'), '/incidents/ shows the range for ' + key);
  }
  assert.equal(incidents.match(/class="topic-range"/g).length, 2 * Object.keys(ranges).length, 'desktop and mobile topic lists');
  for (const path of ['/research/', '/tests/', '/research/topic/actions/'])
    assert(!page(path).includes('class="topic-range"'), path + ' keeps the plain topic list');
});

test('each topic page opens with its summary', () => {
  const summaries = run('topicSummaries');
  for (const [key, summary] of Object.entries(summaries))
    for (const path of ['/research/topic/' + key + '/', '/research/topic/' + key + '/incidents/'])
      assert(page(path).includes('<p class="topic-summary">' + summary + '</p>'), path + ' shows its summary');
  for (const path of ['/research/', '/incidents/', '/tests/'])
    assert(!page(path).includes('class="topic-summary"'), path + ' has no topic summary');
});

test('GitHub Pages publishes every generated page folder', () => {
  // Jekyll drops any file whose path starts with an excluded name, even when the folder is listed under include.
  const config = readFileSync('_config.yml', 'utf8');
  const list = key => ((config.match(new RegExp('^' + key + ':\\n((?:  - .*\\n)+)', 'm')) || [])[1] || '')
    .split('\n').map(line => line.replace(/^  - /, '').trim()).filter(Boolean);
  const exclude = list('exclude');
  for (const folder of generated.filter(name => existsSync(name)))
    for (const path of [folder, folder + '/index.html'])
      assert(!exclude.some(name => path.startsWith(name)), path + ' is excluded from Pages');
  assert(exclude.includes('test/'), 'the test suite stays off Pages');
});
