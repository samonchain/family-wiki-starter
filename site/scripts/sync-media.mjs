// Copies ../media/files into public/media so the site can serve the scrapbook images, and makes a small copy in
// public/small of the picture each scrapbook item is shown by, for the places that show many at once (the home
// page's wall of portraits, cards, lists, a family's page). The originals are untouched; a small copy is remade
// only when its original is newer.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { leadFile } from '../src/lib/media.mjs';

const dir = (rel) => fileURLToPath(new URL(rel, import.meta.url));
const from = dir('../../media/files'), to = dir('../public/media'), pages = dir('../../media'), small = dir('../public/small');
rmSync(to, { recursive: true, force: true });
mkdirSync(to, { recursive: true });
if (existsSync(from)) cpSync(from, to, { recursive: true });

// The file each media page is shown by, chosen as the pages choose it. Frontmatter is JSON, one key to a line.
const wanted = new Set();
for (const name of existsSync(pages) ? readdirSync(pages) : []) {
  if (!name.endsWith('.md')) continue;
  const files = /^files:\s*(\[.*\])/m.exec(readFileSync(`${pages}/${name}`, 'utf8').split('\n---')[0])?.[1];
  const pick = files && leadFile(JSON.parse(files));
  if (pick) wanted.add(pick);
}
mkdirSync(small, { recursive: true });
let made = 0, failed = 0;
const one = async (f) => {
  const src = `${from}/${f}`, out = `${small}/${f}.webp`;
  if (!existsSync(src) || (existsSync(out) && statSync(out).mtimeMs >= statSync(src).mtimeMs)) return;
  try {
    await sharp(src, { limitInputPixels: false }).rotate().resize({ width: 480, height: 640, fit: 'inside', withoutEnlargement: true }).webp({ quality: 74 }).toFile(out);
    made++;
  } catch (e) { failed++; console.warn(`media: no small copy of ${f}: ${e.message}`); }
};
// A few at a time: some scans are whole newspaper pages, and all of them at once would not fit in memory.
const queue = [...wanted];
await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await one(queue.pop()); }));
// A small copy whose original has gone is removed, so the folder never serves a picture the archive no longer holds.
for (const f of readdirSync(small)) if (!wanted.has(f.replace(/\.webp$/, ''))) rmSync(`${small}/${f}`);
console.log(`media: ${readdirSync(to).length} files copied, ${wanted.size - failed} small copies (${made} new${failed ? `, ${failed} could not be made` : ''})`);
