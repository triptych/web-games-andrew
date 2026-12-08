// Reads every earlier game's Messages character (avatar/avatar.json) and the game titles, and writes
// dev/art/roster-src.json: the raw material for the roster table and the art prompts.
//   node game-167/dev/art/roster-src.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '../../..');
const games = (await import(path.join(ROOT, 'js/gamedata.js'))).default;
const out = [];
for (const g of games) {
    const n = +g.id.slice(5);
    if (n >= 167) continue;
    const f = path.join(ROOT, g.folder, 'avatar/avatar.json');
    if (!fs.existsSync(f)) { console.warn('no avatar for', g.id); continue; }
    const a = JSON.parse(fs.readFileSync(f, 'utf8'));
    out.push({ n, game: g.id, title: g.title, name: a.name, role: a.role, color: a.color, emoji: a.emoji,
        subject: a.portrait?.subject || '', hello: a.hello, bio: a.bio });
}
fs.writeFileSync(path.join(HERE, 'roster-src.json'), JSON.stringify(out, null, 1));
console.log(out.length, 'characters');
