/**
 * check-versions.mjs — every game's own version must match its entry in js/gamedata.js.
 *
 * The launcher, the Pocket Garden's Recently Updated and its update news read the version in js/gamedata.js; the
 * game shows its own `VERSION` on its title screen and often stores it in saves. Sweeps across many games have bumped
 * one and not the other (game-055, 062, 071, 079 and 089 drifted apart this way), so this compares them.
 *
 * It looks for the first `VERSION = '1.2.3'` (or `VERSION: '1.2.3'`) in the game's usual files. Games with no such
 * constant are listed with --list and otherwise skipped.
 *
 *   node dev/check-versions.mjs           # exits 1 on any mismatch
 *   node dev/check-versions.mjs --list    # also prints every game's two versions
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const FILES = ['js/config.js', 'js/sim/config.js', 'js/main.js', 'dev/src/main.js', 'dev/src/app.js', 'index.html'];
const list = process.argv.includes('--list');
const { default: games } = await import(pathToFileURL(path.join(ROOT, 'js', 'gamedata.js')).href);

let bad = 0, found = 0;
for (const g of games) {
    let code = null, where = null;
    for (const f of FILES) {
        const p = path.join(ROOT, g.folder, f);
        if (!fs.existsSync(p)) continue;
        const m = fs.readFileSync(p, 'utf8').slice(0, 4e6).match(/\bVERSION\s*[:=]\s*['"]v?(\d+\.\d+\.\d+)['"]/);
        if (m) { code = m[1]; where = f; break; }
    }
    if (code) found++;
    if (code && code !== g.version) {
        bad++;
        console.log(`✗ ${g.id}: js/gamedata.js says ${g.version}, ${g.folder}/${where} says ${code}`);
    } else if (list) {
        console.log(`  ${g.id}: ${g.version}${code ? '' : ' (no VERSION constant)'}`);
    }
}
console.log(`${games.length} games, ${found} with a VERSION constant: ${bad ? `${bad} mismatched` : 'all match js/gamedata.js'}`);
process.exit(bad ? 1 : 0);
