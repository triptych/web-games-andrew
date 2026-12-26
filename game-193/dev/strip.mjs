// A strip of frames of one stroke, to judge the puppetry. node game-193/dev/strip.mjs out.png "skill:foe:who" ... (each a row)
import { chromium } from 'playwright'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), [out, ...rows] = process.argv.slice(2), W = 900, H = 520, N = 6;
const b = await chromium.launch({ args: ['--no-sandbox'] }), p = await (await b.newContext({ viewport: { width: W, height: H } })).newPage(); p.on('pageerror', (e) => console.log(e.stack));
await p.goto('http://127.0.0.1:8193/game-193/index.html?debug=1'); await p.waitForFunction(() => window.__iv);
const pics = await p.evaluate(async ([rows, N]) => {
    const iv = window.__iv, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), B = await import('/game-193/js/sim/battle.js'), sheet = document.createElement('canvas'), w = 420, h = 236; sheet.width = w * N; sheet.height = h * rows.length; const x = sheet.getContext('2d'); let y = 0;
    for (const r of rows) {
        const [s, foe = 'yeti', who = 'hero', lv = '12'] = r.split(':'), G = iv.start(3); G.hero.level = +lv; for (const c in G.comp) { G.comp[c].joined = true; G.comp[c].bond = 40; } G.party = who === 'hero' ? ['mei', 'oye'] : [who, 'mei'].filter((v, i, a) => a.indexOf(v) === i); if (!['foe', 'enter'].includes(s)) { G.hero.skills[s] = { rank: 1, tech: null }; G.hero.loadout = [s, 'ember', 'crescent']; }
        B.startBattle(G, { kind: 'fight', list: foe.split('+'), lvl: 30, bg: String(1 + (y % 6)) }); iv.flush(); await sleep(60); const st = iv.stage; for (const o of Object.values(st.vm)) await o.pup.art.promise; await sleep(300); st.skip(); for (const id of st.order) Object.assign(st.vm[id].pup, { dx: 0, dy: 0, rot: 0, alpha: 1, sx: 1 }); st.curtain = 1; st.flats = 1; st.tweens = []; G.B.qi = 9; G.B.units.forEach((u) => { u.used = {}; });
        const u = G.B.units.find((q) => q.ref === who), real = st.update.bind(st); st.update = () => {}; G.events.length = 0;
        if (s === 'foe' || s === 'enter') { if (s === 'enter') { st.begin(G, []); st.show({ type: 'battle', kind: 'boss' }); for (const v of Object.values(st.vm)) v.pup.art.ready = true; } else st.show({ type: 'foeact', uid: 'e0', k: 'hit', name: 'Strike', to: 'p0' }); st.queue = []; st.wait = 9e9; } else { iv.bui.sel = null; B.battleAct(G, { t: 'act', u: u.uid, s, to: s === 'rain' || s === 'mei1' || s === 'kindle' ? 'p0' : 'e0' }); st.queue = G.events.splice(0); st.wait = 0; }
        const T = s === 'enter' ? 2.6 : 1.3; for (let i = 0; i < N; i++) { for (let k = 0; k < Math.round(T / N * 60); k++) real(1 / 60); st.draw(); await sleep(30); st.draw(); x.drawImage(st.canvas, 0, 0, st.canvas.width, st.canvas.height, i * w, y * h, w - 4, h - 4); } x.fillStyle = '#c00'; x.font = '18px sans-serif'; x.fillText(r, 6, y * h + 20); st.update = real; st.end(); G.B = null; y++;
    } return sheet.toDataURL('image/jpeg', 0.85);
}, [rows, N]);
fs.writeFileSync(out, Buffer.from(pics.split(',')[1], 'base64')); await b.close();
