// Every picture the game names (stickers, tale scenes, places, maps, covers) exists in art/. Run: node game-164/dev/artcheck.mjs
import fs from 'node:fs';
import { ELEMENTS } from '../js/sim/data/elements.js';
import { TALES } from '../js/sim/data/tales.js';
import { BOOKS } from '../js/sim/data/books.js';
const M = {}; for (const g of ['kingdom','monsters','multiverse','pirates','stars']) M[g] = (await import('../js/sim/data/tales-' + g + '.js')).VILLAGES;
const has = (f) => fs.existsSync(new URL(`../art/${f}.webp`, import.meta.url));
const miss = [];
for (const e of ELEMENTS) if (!has('el-' + e.id)) miss.push('el-' + e.id);
for (const t of TALES) if (!has('tale-' + t.id)) miss.push('tale-' + t.id);
for (const b of BOOKS) { if (!has('cover-' + b.id)) miss.push('cover-' + b.id); if (b.map && !has(b.map)) miss.push(b.map); }
const vs = Object.values(M).flat().filter((v) => v && v.id);
for (const v of vs) if (!has('village-' + v.id)) miss.push('village-' + v.id);
console.log(ELEMENTS.length, 'elements', TALES.length, 'tales', BOOKS.length, 'books', vs.length, 'villages; missing', miss.length, miss.join(' '));
process.exit(miss.length ? 1 : 0);
