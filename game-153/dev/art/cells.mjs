// Writes cells.json for export.py: every sprite id → [sheet, index, kind], from the game's data tables.
import fs from 'node:fs';
import { PLANETS, MISC_ART } from '../../js/sim/data/planets.js';
const out = {};
for (const P of PLANETS) {
    for (const e of P.enemies) out[e.id] = [...e.cell, 'enemy'];
    for (const b of [...P.bosses, P.warden]) out[b.id] = [...b.cell, 'boss'];
}
for (const [k, m] of Object.entries(MISC_ART)) out[k] = [...m.cell, 'misc'];
fs.writeFileSync(new URL('./cells.json', import.meta.url), JSON.stringify(out, null, 1));
console.log(Object.keys(out).length, 'cells');
