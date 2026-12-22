// Copies the built site (public/) to the repository root, which GitHub Pages serves.
// Replaces the folders the build owns, so a page removed from the data is removed from the site.
import { cpSync, existsSync, rmSync } from 'node:fs';
import { generated } from './pages.mjs';

if (!existsSync('public/index.html')) throw new Error('Run npm run build first');
for (const dir of generated) rmSync(dir, { recursive: true, force: true });
cpSync('public', '.', { recursive: true });
console.log('Published public/ to the repository root');
