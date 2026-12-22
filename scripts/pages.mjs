// Writes the published site: one static page per view, rendered by the same app.js, so every page works without
// JavaScript and has its own title, description, link-preview card and canonical address. Output: public/.
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';

export const site = 'https://chalkbadger.com';
// Top-level folders the build owns at the repository root. npm run snapshot replaces them.
export const generated = ['assets', 'research', 'incidents', 'tests', 'findings', 'warnings', 'tools', 'limits', 'builders', 'about',
  'settings', 'report', 'advice', 'participate', 'suggest', 'incident', 'evidence', 'propose', 'contribute', 'worked', 'reproduce', 'challenge'];
// Form pages are reachable but kept out of the sitemap and search results.
const forms = ['ask', 'participate', 'suggest', 'incident', 'evidence', 'propose', 'contribute', 'worked', 'reproduce', 'challenge'];

const escape = s => String(s).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const plain = html => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, '’').replace(/\s+/g, ' ').replace(/ ([.,;:])/g, '$1').trim();
// One line for a link preview: the first sentence or two, at most about 200 characters.
function summary(text) {
  text = plain(text);
  if (text.length <= 200) return text;
  let out = '';
  for (const sentence of text.match(/[^.!?]+[.!?]+(\s|$)/g) || [text]) {
    if ((out + sentence).length > 200) break;
    out += sentence;
  }
  return (out || text.slice(0, 197) + '…').trim();
}

// A small stand-in for the browser, enough to run app.js and read what it renders.
export function browser(index, scripts, place = {}) {
  const element = () => ({ attrs: {}, handlers: {}, dataset: {}, hidden: false, addEventListener() {}, focus() {}, scrollIntoView() {},
    setAttribute(n, v) { this.attrs[n] = v; }, removeAttribute(n) { delete this.attrs[n]; } });
  const main = { ...element(), innerHTML: '', querySelector(tag) {
    const found = this.innerHTML.match(new RegExp('<' + tag + '(?: [^>]*)?>([\\s\\S]*?)</' + tag + '>'));
    return found ? { textContent: found[1].replace(/<[^>]*>/g, '') } : null;
  }, querySelectorAll() { return []; } };
  const search = element(), participate = element();
  const tabs = Array.from(index.matchAll(/<a[^>]*data-tab="([^"]+)"[^>]*>/g), m => ({ ...element(), dataset: { tab: m[1] } }));
  const report = index.match(/<a id="security-report" href="([^"]+)"/)[1];
  const document = {
    title: '',
    querySelector: q => q === '#search' ? search : element(),
    querySelectorAll: q => q === '[data-tab]' ? tabs : [],
    getElementById(id) {
      if (id === 'main') return main;
      if (id === 'participate-link') return participate;
      if (id === 'security-report') return { getAttribute: () => report };
      return main.innerHTML.includes('id="' + id + '"') ? element() : null;
    },
  };
  const location = { protocol: 'https:', hostname: 'chalkbadger.com', pathname: '/', search: '', hash: '', ...place };
  const context = vm.createContext({ URL, URLSearchParams, document, window: { ...element(), scrollTo() {} }, location,
    history: { replaceState() {} }, navigator: {}, console, setTimeout });
  for (const code of scripts) vm.runInContext(code, context);
  return {
    run: code => vm.runInContext(code, context),
    location,
    main,
    render(route) {
      location.hash = route ? '#' + route : '';
      vm.runInContext('render(false)', context);
      return { html: main.innerHTML, title: document.title, listing: !search.hidden, placeholder: search.placeholder,
        label: search.attrs['aria-label'], tabs: tabs.map(t => ({ tab: t.dataset.tab, current: t.attrs['aria-current'] === 'page', href: t.attrs.href })),
        participate: participate.attrs.href };
    },
  };
}

export function writePages({ index, guide, app, assets, out = 'public' }) {
  const b = browser(index, [guide, app]);
  const run = b.run;
  const routes = ['', 'questions', 'questions/reports', 'questions/tested', 'questions/unanswered'];
  for (const topic of run('Object.keys(topics)')) for (const view of ['', '/reports', '/tested', '/unanswered']) routes.push('questions/topic/' + topic + view);
  for (const id of run('cases.map(q=>q.id)')) routes.push('questions/' + id);
  routes.push('warnings', ...run('warnings.map(w=>"warnings/"+w.id)'), 'tools', ...run('Object.keys(toolsIndex)').map(id => 'tools/' + id));
  routes.push('limits', 'builders', 'about', 'settings', 'report', ...forms);

  // The card and one-line description for a page, from the data where it has one.
  const card = (kind, id) => existsSync('cards/' + kind + '/' + id + '.png') ? site + '/cards/' + kind + '/' + id + '.png' : '';
  function preview(route, html) {
    const [tab, id] = route.split('/');
    if (tab === 'questions' && id && !['reports', 'tested', 'unanswered', 'topic'].includes(id)) {
      const text = run(`(q=>{const a=assays[q.tested];return a?(activeResult(a)?a.result:decision(a)):(q.incident?.what||q.context||q.analysis||'')})(findQuestion(${JSON.stringify(id)}))`);
      return { description: summary(text), image: run(`!!findQuestion(${JSON.stringify(id)}).tested`) ? card('findings', id) : '' };
    }
    if (tab === 'warnings' && id) return { description: summary(run(`warnings.find(w=>w.id===${JSON.stringify(id)}).impact`)), image: card('warnings', id.toLowerCase()) };
    if (tab === 'tools' && id) {
      const status = run(`toolStatus(${JSON.stringify(id)}).map(s=>s.replace(/<[^>]+>/g,'')).join(', ')`);
      return { description: summary(run(`toolsIndex[${JSON.stringify(id)}].focus`) + ' ' + status + '.'), image: card('tools', id) };
    }
    // List pages: what they hold, with live counts.
    const n = expr => run(expr);
    const lists = {
      'questions': `${n('cases.filter(q=>!q.tested).length')} reported incidents with AI agents and ${n('Object.keys(assays).length')} tests of the tools that limit them, each with its original source.`,
      'questions/reports': `${n('cases.filter(q=>!q.tested).length')} reported incidents with AI agents, each with its original source and what to check.`,
      'questions/tested': `${n('Object.keys(assays).length')} published tests of agent safety tools: one claim, one release, one setup, with evidence anyone can rerun.`,
      'questions/unanswered': 'Findings that still need a test, and how to propose one.',
      'warnings': `${n('warnings.filter(w=>w.status==="Open").length')} open warnings about AI agents and the tools they use, with what to do.`,
      'tools': 'The agents and tools in our findings, with their open warnings and tested limits.',
      'limits': 'The limits we tested, grouped by what they protect, with each test’s evidence.',
      'builders': 'Warnings, safeguards, tested limits, tools and recent incidents for people building with agents.',
    };
    if (lists[route]) return { description: lists[route], image: '' };
    if (tab === 'questions' && id === 'topic') {
      const [, , topic, view] = route.split('/');
      const count = n(`ordered(${JSON.stringify(view || '')},'',${JSON.stringify(topic)}).length`);
      return { description: `${n('topics[' + JSON.stringify(topic) + ']')}: ${count} findings about AI agents, each with its original source.`, image: '' };
    }
    const lead = html.match(/<p class="lead">([\s\S]*?)<\/p>/) || html.match(/<p>([\s\S]*?)<\/p>/);
    return { description: summary(lead ? lead[1] : ''), image: '' };
  }

  rmSync(out, { recursive: true, force: true });
  mkdirSync(out + '/assets', { recursive: true });
  for (const [file, data] of Object.entries(assets)) writeFileSync(out + '/assets/' + file, data);
  const home = 'Know what your agent can do without asking';
  const homeDescription = 'stay-safe inspects your coding agent’s settings, flags risky permissions and known problems with the tools you use, and runs entirely on your machine.';
  const sitemap = [];
  const seen = new Set();
  for (const route of routes) {
    const path = run(`hrefFor(${JSON.stringify(route)})`).replace(/[?#].*$/, '');
    if (seen.has(path)) continue;
    seen.add(path);
    const page = b.render(route);
    const h1 = plain((page.html.match(/<h1>([\s\S]*?)<\/h1>/) || [])[1] || 'chalkbadger');
    const isHome = path === '/';
    const meta = isHome ? { description: homeDescription, image: '' } : preview(route, page.html);
    const title = isHome ? home : h1;
    const description = meta.description || homeDescription;
    const image = meta.image || site + '/share-card.png';
    const url = site + path;
    const form = forms.includes(route.split('/')[0]);
    if (!form) sitemap.push(url);
    const head = [
      '<title>' + escape(isHome ? home + ' · chalkbadger' : page.title) + '</title>',
      '<meta name="description" content="' + escape(description) + '">',
      form ? '<meta name="robots" content="noindex">' : '',
      '<link rel="canonical" href="' + url + '">',
      '<meta property="og:type" content="website">',
      '<meta property="og:site_name" content="chalkbadger">',
      '<meta property="og:title" content="' + escape(title) + '">',
      '<meta property="og:description" content="' + escape(description) + '">',
      '<meta property="og:url" content="' + url + '">',
      '<meta property="og:image" content="' + image + '">',
      '<meta property="og:image:width" content="1200">',
      '<meta property="og:image:height" content="630">',
      '<meta property="og:image:alt" content="' + escape(title) + '">',
      '<meta name="twitter:card" content="summary_large_image">',
      '<meta name="twitter:title" content="' + escape(title) + '">',
      '<meta name="twitter:description" content="' + escape(description) + '">',
      '<meta name="twitter:image" content="' + image + '">',
    ].filter(Boolean).join('\n');
    let html = index
      // Drop the source's head tags for link previews; each page writes its own.
      .replace(/<title>[\s\S]*?<\/title>\n/, '')
      .replace(/^(?:<meta (?:name="description"|property="og:[^"]+"|name="twitter:[^"]+")[^>]*>|<link rel="canonical"[^>]*>|<!-- Link previews[^\n]*-->)\n/gm, '')
      .replace('<meta name="viewport" content="width=device-width, initial-scale=1">', m => m + '\n' + head)
      .replaceAll('./chalkbadger.png', '/assets/chalkbadger.png')
      .replace('href="./fonts.css"', 'href="/assets/fonts.css"').replace('href="./style.css"', 'href="/assets/style.css"')
      .replace('src="./guide.js"', 'src="/assets/guide.js"').replace('src="./app.js"', 'src="/assets/app.js"')
      .replace(/(<main id="main" class="wrap" tabindex="-1">)[\s\S]*?(<\/main>)/, (m, open, close) => open + page.html + close);
    // The menu and the search box as the app sets them for this page.
    for (const t of page.tabs) {
      html = html.replace(new RegExp('<a ([^>]*)data-tab="' + t.tab + '"([^>]*)>'), (m, before, after) => {
        let tag = '<a ' + before + 'data-tab="' + t.tab + '"' + after + (t.current ? ' aria-current="page"' : '') + '>';
        if (t.href) tag = tag.replace(/href="[^"]*"/, 'href="' + t.href + '"');
        return tag;
      });
    }
    if (page.participate) html = html.replace('id="participate-link" href="#participate"', 'id="participate-link" href="' + page.participate + '"');
    html = html.replace(/<input type="search" id="search" hidden ([^>]*)>/, (m, rest) =>
      '<input type="search" id="search"' + (page.listing ? '' : ' hidden') + ' ' + rest.replace(/aria-label="[^"]*"/, 'aria-label="' + escape(page.label || 'Search findings') + '"')
        .replace(/placeholder="[^"]*"/, 'placeholder="' + escape(page.placeholder || 'Tool, setting, reporter or ID') + '"') + '>');
    // The template's own #route links (header, footer) become page paths.
    html = html.replace(/href="#([^"]+)"/g, (m, r) => r === 'main' || /^(reply-|builders-)/.test(r) ? m : 'href="' + run(`hrefFor(${JSON.stringify(r)})`) + '"');
    const dir = out + path;
    mkdirSync(dir, { recursive: true });
    writeFileSync(dir + 'index.html', html);
  }
  writeFileSync(out + '/sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    sitemap.map(u => '  <url><loc>' + u + '</loc></url>').join('\n') + '\n</urlset>\n');
  return { pages: seen.size, sitemap };
}
