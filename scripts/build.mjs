// Only this explicit allowlist leaves the working tree. No network or credentials.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { compileContent, readContent } from './content.mjs';
import { dataFile, staySafeData } from './stay-safe-data.mjs';

const content = readContent();
const guide = compileContent('content', content);
const index = readFileSync('site/index.html', 'utf8');
const css = readFileSync('site/style.css', 'utf8');
const app = readFileSync('site/app.js', 'utf8');
const logo = readFileSync('site/chalkbadger.png');
const assets = { 'index.html': index, 'style.css': css, 'guide.js': guide, 'app.js': app, 'chalkbadger.png': logo };

// An offline review copy behaves like the hosted site and needs no server.
const preview = index
  .replaceAll('./chalkbadger.png', 'data:image/png;base64,' + logo.toString('base64'))
  .replace('<link rel="stylesheet" href="./style.css">', () => '<style>' + css + '</style>')
  .replace('<script src="./guide.js"></script>', () => '<script>' + guide + '</script>')
  .replace('<script src="./app.js"></script>', () => '<script>' + app + '</script>');

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
for (const [file, data] of Object.entries(assets)) writeFileSync('dist/' + file, data);
mkdirSync('dist/data');
writeFileSync('dist/' + dataFile, staySafeData(content, process.argv.includes('--refresh-data')));
writeFileSync('preview.html', preview);
console.log('Built dist/ and preview.html');
