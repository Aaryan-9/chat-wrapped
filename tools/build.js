// Copies only the public site into dist/ (no tests, dev tools or node_modules).
// SITE=your.domain npm run build  -> rewrites the site address on cards, share text and link previews.
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const DEFAULT = 'groupchatwrapped.pages.dev';
const SITE = (process.env.SITE || DEFAULT).replace(/^https?:\/\//, '').replace(/\/$/, '');
const out = 'dist';
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const p of ['index.html', '_headers', 'robots.txt', 'sitemap.xml', 'css', 'js', 'fonts', 'assets']) cpSync(p, `${out}/${p}`, { recursive: true });
if (SITE !== DEFAULT) {
  for (const f of ['index.html', 'js/cards.js', 'robots.txt', 'sitemap.xml']) {
    const path = `${out}/${f}`;
    writeFileSync(path, readFileSync(path, 'utf8').replaceAll(DEFAULT, SITE));
  }
}
console.log(`built -> ${out} (site: ${SITE})`);
