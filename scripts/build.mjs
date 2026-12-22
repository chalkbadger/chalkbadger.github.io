// Only this explicit allowlist leaves the working tree. No network or credentials.
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync } from 'node:fs';
import { compileContent, readContent } from './content.mjs';
import { dataFile, staySafeData } from './stay-safe-data.mjs';
import { writePages } from './pages.mjs';

const content = readContent();
const guide = compileContent('content', content);
const index = readFileSync('site/index.html', 'utf8');
const css = readFileSync('site/style.css', 'utf8');
const app = readFileSync('site/app.js', 'utf8');
const logo = readFileSync('site/chalkbadger.png');
// Self-hosted, open-license fonts (site/fonts, SIL OFL), embedded so the page makes no third-party requests.
const faces = { 'bricolage-grotesque': 'Bricolage Grotesque', 'atkinson-hyperlegible': 'Atkinson Hyperlegible' };
const fonts = readdirSync('site/fonts').filter(f => f.endsWith('.woff2')).sort().map(f => {
  const [, face, weight] = f.match(/^(.+)-(\d{3})\.woff2$/);
  return "@font-face{font-family:'" + faces[face] + "';font-style:normal;font-weight:" + weight + ";font-display:swap;src:url(data:font/woff2;base64," +
    readFileSync('site/fonts/' + f).toString('base64') + ") format('woff2')}";
}).join('\n') + '\n';
const assets = { 'index.html': index, 'fonts.css': fonts, 'style.css': css, 'guide.js': guide, 'app.js': app, 'chalkbadger.png': logo };

// An offline review copy (offline.html) behaves like the site with #routes and needs no server.
const offline = index
  .replaceAll('./chalkbadger.png', 'data:image/png;base64,' + logo.toString('base64'))
  .replace('<link rel="stylesheet" href="./fonts.css">', () => '<style>' + fonts + '</style>')
  .replace('<link rel="stylesheet" href="./style.css">', () => '<style>' + css + '</style>')
  .replace('<script src="./guide.js"></script>', () => '<script>' + guide + '</script>')
  .replace('<script src="./app.js"></script>', () => '<script>' + app + '</script>');

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
for (const [file, data] of Object.entries(assets)) writeFileSync('dist/' + file, data);
mkdirSync('dist/data');
writeFileSync('dist/' + dataFile, staySafeData(content));
writeFileSync('offline.html', offline);
// The published site: one page per view in public/. npm run snapshot copies it to the repository root.
const { pages } = writePages({ index, guide, app, assets: { 'fonts.css': fonts, 'style.css': css, 'guide.js': guide, 'app.js': app, 'chalkbadger.png': logo } });
// The site check compares this with the committed root index.html.
writeFileSync('preview.html', readFileSync('public/index.html'));
console.log('Built dist/, public/ (' + pages + ' pages), offline.html and preview.html');
