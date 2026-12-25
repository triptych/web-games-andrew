// Is Dolly ever under a button on a phone? Samples each boss fight and one ordinary deck, held upright and on its side.
//   node game-191/dev/thumbs.mjs
import { launch, openPage, OUT } from './harness.mjs'; import path from 'node:path';
const b = await launch(); let bad = 0;
await Promise.all([[390, 844], [844, 390], [360, 640]].map(async ([w, h]) => {
    const p = await openPage(b, { width: w, height: h }, { touch: true, query: '?debug=1&q=low' });
    for (const d of (process.env.DECKS || "3,6,9,12,8").split(",").map(Number)) {
        const r = await p.evaluate(async (deck) => {
            __bh.start(5); __bh.G.god = true; __bh.goto(deck); const G = __bh.G, wait = (s) => new Promise((q) => setTimeout(q, s * 1000)), B = G.foes.find((f) => f.id === G.bossFoe); if (B) { const r = G.L.rooms[B.room]; G.m.x = r.x + r.w / 2; G.m.y = r.y + r.h - 3; } __bh.autoplay(true); await wait(1.5);
            let under = 0; const where = [];
            for (let i = 0; i < 40; i++) {
                if (B && i % 8 === 0) { const r = G.L.rooms[B.room]; G.m.x = r.x + (i % 16 ? 1.5 : r.w - 1.5); G.m.y = r.y + r.h - 1.5; }      // the worst corners
                await wait(0.16); const s = __bh.view.stage.toScreen(G.m.x, G.m.y, 0.8);
                const hit = [...document.querySelectorAll('.tbtn, .stick .ring, #h-mech, #h-map, .slot, .gunslot')].filter((e) => e.offsetParent && !e.hidden).find((e) => { const q = e.getBoundingClientRect(); return s.x > q.left - 16 && s.x < q.right + 16 && s.y > q.top - 16 && s.y < q.bottom + 16; }); if (hit) { under++; where.push(`${hit.id || hit.className} at ${s.x | 0},${s.y | 0}`); }
            }
            return { under, where: [...new Set(where)].slice(0, 3) };
        }, d);
        bad += r.under; console.log(`${w}x${h} deck ${d}: under a control in ${r.under}/40 ${r.where.join('; ')}`); if (d === 6 || d === 9) await p.screenshot({ path: path.join(OUT, `th-${w}-${d}.png`) });
    }
    if (p.errors.length) { bad++; console.log(p.errors.slice(0, 3)); }
}));
await b.close(); process.exit(bad ? 1 : 0);
