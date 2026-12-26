// DEAD STILL: boots the view, routes input and events, and walks from title to talk to night to dawn.
// ?debug=1 exposes window.__ds for the dev/ harnesses.

import { VERSION, SAVE_KEY, MAX_FRAME } from './config.js';
import { $, toast } from '../../lib/core/dom.js';
import { Input } from '../../lib/core/input.js';
import { coarsePointer } from '../../lib/core/viewport.js';
import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { settings as store, slot } from './save.js';
import { newGame, act, legal, apply } from './sim/game.js';
import { forecast } from './sim/turn.js';
import { clone, visible } from './sim/core.js';
import { think, botNight, botDay } from './sim/bot.js';
import { placeOf } from './sim/menu.js';
import { ROOMS, ROOM_IDS, LINKS } from './sim/data/ship.js';
import { SYS, KINDS } from './sim/data/rules.js';
import { INTRO, BEFORE, AFTER, ENDING, CARE, DEATH, BARKS } from './sim/data/story.js';
import { View } from './view/view.js';
import { Audio } from './audio.js';
import { Hud } from './ui/hud.js';
import { Sheets } from './ui/sheets.js';

const params = new URLSearchParams(location.search), DEBUG = params.get('debug') === '1', FAST = DEBUG ? Math.max(1, +(params.get('fast') || 1)) : 1;
const settings = store.load(), audio = new Audio(); audio.setVolumes(settings.sfx, settings.music);
if (!localStorageHas() && window.A11Y?.reducedMotion) settings.calm = true;
const quality = params.get('q') || (settings.quality === 'auto' ? (coarsePointer() && (navigator.hardwareConcurrency || 4) <= 4 ? 'low' : 'high') : settings.quality);
const view = new View($('view'), $('over'), { quality });
const input = new Input({ actions: {}, padKeys: { 0: 'Enter', 1: 'Escape', 2: 'KeyH', 3: 'KeyE', 4: 'KeyZ', 5: 'KeyC', 9: 'KeyP', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' } });
let G = null, mode = 'title', time = 0, last = performance.now(), after = null, wasOn = false, planKey = '', preview = null, stuck = 0;
const seen = {};
function localStorageHas() { try { return !!localStorage.getItem(SAVE_KEY + '.settings'); } catch { return false; } }

const hud = new Hud({ audio, onAct: (c) => doAct(c), onPreview: (c) => { preview = c; planKey = ''; } });
const sheets = new Sheets({ onUi: doUi, audio });
const cloud = setupCloudSave({ game: 'game-192', keys: [SAVE_KEY, SAVE_KEY + '.settings'], version: VERSION, flush: save, summary: (s) => (s?.data ? `${s.data.mode === 'long' ? 'The Long Dark' : 'Story'}, night ${s.data.night}` : 'A game'), poll: true });

function save() { if (G && mode === 'play' && G.phase !== 'won') slot.save(G); }
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// ------------------------------------------------------------------ commands
function doAct(c) {
    if (mode !== 'play' || sheets.on || G.phase !== 'night') return false;
    if (view.busy && c.t !== 'undo') { view.skip(); if (c.t === 'end' || view.queue.length > 6) return false; }
    const r = act(G, c); if (!r.ok) { audio.ui('no'); hud.say(null, r.why, 2); return false; }
    if (hud.tip) hud.tip = null; preview = null; pump();
    if (c.t === 'end') { save(); hud.say(null, ''); }
    return true;
}
/** Hand the game's events to the view; sounds and barks follow as the view shows them. */
function pump() { if (!G.events.length) return; const ev = G.events.splice(0); for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1; view.onEvents(G, ev); planKey = ''; }
view.onEvent = (e) => {
    const A = e.id && view.beasts.get(e.id); if (!(A && !A.shown && e.type === 'move')) audio.event(e);
    if (e.type === 'attack') { hud.say('WARD', pick(BARKS.hurt)); window.A11Y?.announce(`You are hurt. ${e.vit} vitals left.`); }
    else if (e.type === 'eject') hud.say('WARD', pick(BARKS.eject)); else if (e.type === 'die' && e.kind === 'stow') hud.say('WARD', pick(BARKS.drive)); else if (e.type === 'catlost') hud.say('WARD', e.stray ? 'He bolted back into the vents. He will come in his own time.' : pick(BARKS.catlost)); else if (e.type === 'catfound') hud.say('WARD', pick(BARKS.catfound));
    else if (e.type === 'cathides') hud.say('WARD', 'The cat is hiding. The way to me is shut, or something is standing on it.'); else if (e.type === 'blocked') hud.say('Finch', 'I’m alongside. Clear that airlock and I’ll open the door.');
    else if (e.type === 'turn') { audio.tension(G); audio.blips(G.th.length); if (audio.near === 1 && Math.random() < 0.5) hud.say('WARD', pick(BARKS.near)); if (Math.random() < 0.3) audio.creak(); teach(); }
};

// ------------------------------------------------------------------ teaching, one line at a time, in the first three nights
const LESSON = {
    '1.1': 'It is in the Port Airlock. The dotted line is its next move. Pick a room next to it and shut a door in its way.', '1.2': 'Steam (♨) needs it to be standing in the room. It is driven back the way it came.', '1.3': 'Undo is free until you end the turn. Try things.', '1.4': 'You can keep up to 2 power for the next turn.',
    '2.1': 'Turrets (⌖) reach the room next door if the way is open. Call from a room (♪) to turn it round.', '2.4': 'A skitter is coming by the port airlock. It cannot open a shut door.', '3.1': 'The cat is in Crew Quarters behind shut doors. Pick that room, open the way to the Mess Hall, and keep them off his path.', '4.1': 'Soak a room (☂), then run the Arc (ϟ) through it.', '5.1': 'An airlock opens after they have moved. Work out where they will be standing.', '6.1': 'Six can mend doors and systems. Pick the broken room and send it.', '7.1': 'A lift car plugs its shaft at the deck it is on.',
};
function teach() { const t = G.mode === 'story' && LESSON[`${G.night}.${G.turn}`]; if (t) hud.say('WARD', t, 14); }
function advise() {
    if (view.busy || G.phase !== 'night' || sheets.on) return; const b = think(G); audio.ui('click');
    if (b.c.t === 'end') { hud.say('WARD', 'I would end the turn here and keep the power.', 5); hud.tip = null; return; }
    const place = placeOf(G, b.c)[0]; select(place); hud.tip = JSON.stringify(b.c); hud.say('WARD', `I would start in ${ROOMS[place].name}. I have marked it.`, 6);
}

// ------------------------------------------------------------------ picking rooms
function select(id, quiet) { if (!id || view.sel === id) return; view.sel = id; if (!quiet) audio.ui('sel'); if (view.stage.tz > 1.05) view.look(id); window.A11Y?.announce(ROOMS[id].name + '. ' + G.th.filter((t) => t.room === id && visible(G, t)).map((t) => KINDS[t.kind].name).join(', ')); }
function step(dx, dy) {
    const R = view.box[view.sel]; let best = null, bd = 1e9;
    for (const id of ROOM_IDS) { if (id === view.sel) continue; const q = view.box[id], x = q.cx - R.cx, y = -(q.cy - R.cy), al = x * dx + y * dy, side = Math.abs(x * dy) + Math.abs(y * dx); if (al < 1 || side > al * 1.3) continue; const d = al + side * 1.5; if (d < bd) { bd = d; best = id; } } select(best);
}
function cycle() { const L = G.th.filter((t) => visible(G, t)); if (!L.length) return; const i = L.findIndex((t) => t.room === view.sel); select(L[(i + 1) % L.length].room); }

// ------------------------------------------------------------------ from screen to screen
function talk(title, L, then, next) { if (!L?.length) { then(); return; } after = then; sheets.open('talk', { title, L, next }); }
function start(g) {
    G = g; mode = 'play'; $('title').hidden = true; view.over.setPlan(null); view.stage.dawnT = 0; view.stage.hurt = 0; view.reset(G); view.look(null); document.activeElement?.blur?.(); input.flush();
    if (G.phase === 'night') { sheets.close(); enterNight(true); } else if (G.phase === 'dead') dead(); else if (G.phase === 'won') won(); else day(); save();
}
function day() {
    audio.setMood('day'); hud.show(false); view.stage.dawnT = 0.25;
    if (G.mode === 'story' && G.night === 1) { talk('The Corrigan', INTRO, () => talk('Night 1', BEFORE[1], begin, 'Begin')); return; }
    if (G.mode === 'story') talk(`Day ${G.night}`, BEFORE[G.night], () => sheets.open('day', { G })); else sheets.open('day', { G });
}
function begin() { act(G, { t: 'begin' }); view.reset(G); G.events = G.events.filter((e) => e.type === 'night'); enterNight(); save(); }
function enterNight(resumed) {
    after = null; sheets.close(); view.stage.dawnT = 0; hud.show(true); audio.setMood('night'); audio.tension(G); const s = G.th.find((t) => visible(G, t)); view.sel = s ? s.room : 'ward'; pump(); layout(); document.activeElement?.blur?.(); input.flush(); planKey = '';
    hud.tip = null; if (!resumed) { const R = G.th.length; audio.blips(R); } teach();
}
/** The night is over, and the view has finished showing it. */
function settle() {
    if (G.phase === 'dead') dead(); else if (G.phase === 'won') won();
    else if (G.phase === 'day') { hud.show(false); audio.setMood('day'); save(); if (G.mode === 'long') { settings.best = Math.max(settings.best, G.night - 1); store.save(settings); } after = day; sheets.open('dawn', { G, L: G.mode === 'story' ? AFTER[G.night - 1] : [] }); }
}
function dead() { hud.show(false); audio.setMood('title'); save(); if (G.mode === 'long') { settings.best = Math.max(settings.best, G.night - 1); store.save(settings); slot.clear(); } sheets.open('dead', { G, text: DEATH[(G.stats.retries + G.night) % DEATH.length] }); }
function won() { hud.show(false); audio.setMood('day'); settings.won = true; store.save(settings); slot.clear(); talk('Six in the morning', ENDING, () => sheets.open('won', { G }), 'Go'); }
function toTitle() {
    save(); mode = 'title'; after = null; sheets.close(); hud.show(false); audio.setMood('title'); demo(); $('title').hidden = false; $('btn-continue').hidden = !slot.has(); view.stage.dawnT = 0; view.look(null);
    ($('btn-continue').hidden ? document.querySelector('[data-act=new]') : $('btn-continue')).focus({ preventScroll: true });
}
/** Something to look at behind the title: a night in the Long Dark, a few turns in. */
function demo() { G = newGame(7, { mode: 'long' }); G.night = 4; act(G, { t: 'begin' }); act(G, { t: 'sys', room: 'lab', s: 'water' }); act(G, { t: 'end' }); act(G, { t: 'end' }); G.events.length = 0; view.reset(G); }

function doUi(k, a) {
    if (k !== 'set') audio.ui(k === 'close' || k === 'back' ? 'close' : 'click');
    if (k === 'next') { const f = after; after = null; sheets.close(); f?.(); }
    else if (k === 'new' || k === 'long') { if (slot.has() && !doUi.sure) sheets.open('confirm', { title: 'Start over?', text: 'There is a game saved here. Starting another one replaces it.', yes: 'Start another', ui: k + '!' }); else sheets.open('levels', { mode: k === 'long' ? 'long' : 'story' }); }
    else if (k === 'new!' || k === 'long!') sheets.open('levels', { mode: k === 'long!' ? 'long' : 'story' });
    else if (k === 'level') start(newGame((Date.now() % 1e9) | 0, { mode: sheets.arg.mode, level: a }));
    else if (k === 'again') start(newGame((Date.now() % 1e9) | 0, { mode: 'long', level: G.level }));
    else if (k === 'continue') { const g = slot.load(); if (g) start(g); else toast($('toasts'), 'That save could not be read.'); }
    else if (k === 'howto' || k === 'settings') { sheets.back = sheets.id ? [sheets.id, sheets.arg] : null; $('title').hidden = true; sheets.open(k, { s: settings }); }
    else if (k === 'back') { if (sheets.back) { const [i, r] = sheets.back; sheets.back = null; sheets.open(i, r); } else if (mode === 'title') toTitle(); else sheets.close(); }
    else if (k === 'cloud') cloud.open(); else if (k === 'close') sheets.close(); else if (k === 'title') toTitle();
    else if (k === 'menu') { sheets.open('pause'); sheets.fromDay = true; }
    else if (k === 'care') { const r = act(G, { t: 'care', k: a }); if (r.ok) { G.events.splice(0).forEach((e) => audio.event(e)); sheets.arg.said = pick(CARE[a].said); sheets.render(); save(); } }
    else if (k === 'buy') { const r = act(G, { t: 'buy', id: a }); if (r.ok) { G.events.splice(0).forEach((e) => audio.event(e)); sheets.render(); save(); } else audio.ui('no'); }
    else if (k === 'begin') begin();
    else if (k === 'retry') { act(G, { t: 'retry' }); view.stage.hurt = 0; view.reset(G); enterNight(); save(); }
    else if (k === 'restart') { if (G.phase === 'night' && G.check) { const m = G.mercy; G.phase = 'dead'; act(G, { t: 'retry' }); G.mercy = m; G.stats.retries--; view.reset(G); enterNight(); save(); } else sheets.close(); }
    else if (k === 'erase') sheets.open('confirm', { title: 'Delete the saved game?', text: 'The story so far goes with it. Settings stay.', yes: 'Delete', ui: 'erase!' });
    else if (k === 'erase!') { slot.clear(); mode = 'title'; toTitle(); toast($('toasts'), 'Saved game deleted.'); }
    else if (k === 'set') { settings[a.k] = a.v; store.save(settings); applySettings(); }
    if (k === 'close' && sheets.fromDay) { sheets.fromDay = false; if (G.phase === 'day') sheets.open('day', { G }); }
}
function applySettings() { audio.setVolumes(settings.sfx, settings.music); view.stage.calm = settings.calm; view.nums = settings.numbers; view.rate = settings.speed * FAST; }
applySettings();
function pause() { if (mode !== 'play' || sheets.on) return; audio.ui('open'); save(); sheets.open('pause'); }

$('title-menu').addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) doUi(b.dataset.act === 'long' ? 'long' : b.dataset.act); });
$('btn-end').addEventListener('click', () => doAct({ t: 'end' })); $('btn-undo').addEventListener('click', () => doAct({ t: 'undo' })); $('btn-ward').addEventListener('click', advise); $('btn-pause').addEventListener('click', pause);
$('btn-fit').addEventListener('click', () => { if (view.stage.tz > 1.05) view.look(null); else view.look(view.sel, innerWidth < innerHeight ? 2.1 : 1.7); });
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => audio.init(), { capture: true });

// ------------------------------------------------------------------ pointer: tap picks, drag looks round, pinch and wheel zoom
const ptr = new Map(); let drag = 0, pinch = 0; const cv = $('view');
cv.addEventListener('pointerdown', (e) => { ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY }); if (ptr.size === 1) drag = 0; try { cv.setPointerCapture(e.pointerId); } catch { /* synthetic */ } });
cv.addEventListener('pointermove', (e) => {
    const st = view.stage; st.px = (e.clientX / st.w - 0.5) * 2; st.py = (e.clientY / st.h - 0.5) * -2; if (e.pointerType === 'mouse' && !ptr.size) view.hover = view.pickRoom(e.clientX, e.clientY); const p = ptr.get(e.pointerId); if (!p) return;
    const wpp = st.fit() / st.zoom, dx = e.clientX - p.x, dy = e.clientY - p.y; if (ptr.size === 2) { const o = [...ptr.values()].find((q) => q !== p), d0 = Math.hypot(p.x - o.x, p.y - o.y), d1 = Math.hypot(e.clientX - o.x, e.clientY - o.y); if (d0 > 0) st.tz = Math.max(1, Math.min(4, st.tz * d1 / d0)); pinch = 1; }
    p.x = e.clientX; p.y = e.clientY; drag = Math.max(drag, Math.hypot(p.x - p.x0, p.y - p.y0)); if (drag > 10) { st.tx -= dx * wpp / Math.max(1, ptr.size); st.ty += dy * wpp / Math.max(1, ptr.size); }
});
cv.addEventListener('pointerup', (e) => { const p = ptr.get(e.pointerId); ptr.delete(e.pointerId); if (p && drag <= 10 && !pinch && mode === 'play' && !sheets.on) { const id = view.pickRoom(e.clientX, e.clientY); if (view.busy) view.skip(); if (id) { if (id === view.sel) audio.ui('sel'); select(id); } } if (!ptr.size) pinch = 0; });
cv.addEventListener('pointercancel', (e) => { ptr.delete(e.pointerId); if (!ptr.size) pinch = 0; }); cv.addEventListener('pointerleave', () => { view.hover = null; });
cv.addEventListener('wheel', (e) => { e.preventDefault(); if (mode !== 'play') return; const st = view.stage, w = st.toWorld(e.clientX, e.clientY), z = Math.max(1, Math.min(4, st.tz * Math.exp(-e.deltaY * 0.0014))), k = 1 - st.tz / z; if (w) { st.tx += (w.x - st.tx) * k; st.ty += (w.y - st.ty) * k; } st.tz = z; }, { passive: false });
$('panel').addEventListener('pointerdown', () => { hud.down = true; }, { capture: true }); for (const ev of ['pointerup', 'pointercancel']) window.addEventListener(ev, () => setTimeout(() => { hud.down = false; }, 0));

/** How much of the window the strip and the panel cover, so the ship fits what is left. */
function layout() {
    const st = view.stage, s = st.safe; if (mode !== 'play' || $('panel').hidden) { const wide = st.w > st.h; Object.assign(s, mode === 'title' ? { l: wide ? Math.min(330, st.w * 0.3) : 0, t: 40, r: 0, b: wide ? 0 : st.h * 0.55 } : { l: 0, t: 40, r: 0, b: 0 }); return; }
    const p = $('panel').getBoundingClientRect(), h = $('hud').getBoundingClientRect(), side = p.height > st.h * 0.9; Object.assign(s, { l: 4, t: Math.round(h.bottom) + 4, r: side ? p.width : 4, b: side ? 40 : p.height + (st.w < 700 ? 62 : 42) });
}

function keys() {
    const p = input.next(); if (!p) return; const k = p.key;
    if (sheets.on || mode === 'title') {
        const box = sheets.on ? $('sheet') : $('title'), L = [...box.querySelectorAll('button:not(:disabled), select, input')].filter((b) => b.offsetWidth), i = L.indexOf(document.activeElement);
        if (k === 'ArrowDown' || k === 'ArrowRight') L[(i + 1) % L.length]?.focus(); else if (k === 'ArrowUp' || k === 'ArrowLeft') L[(i - 1 + L.length) % L.length]?.focus();
        else if (k === 'Enter' && p.pad) document.activeElement?.click?.(); else if (k === 'Escape' || (k === 'KeyP' && sheets.id === 'pause')) { if (sheets.id === 'pause') doUi('close'); else if (['howto', 'settings'].includes(sheets.id)) doUi('back'); else if (['levels', 'confirm'].includes(sheets.id)) doUi('title'); }
        return;
    }
    const fb = document.activeElement?.closest?.('.act, .btn');
    if (k === 'ArrowLeft') step(-1, 0); else if (k === 'ArrowRight') step(1, 0); else if (k === 'ArrowUp') step(0, -1); else if (k === 'ArrowDown') step(0, 1);
    else if (/^(Digit|Numpad)[1-9]$/.test(k)) hud.press(+k.slice(-1) - 1); else if (k === 'KeyE') doAct({ t: 'end' }); else if (k === 'KeyZ') doAct({ t: 'undo' }); else if (k === 'KeyH') advise(); else if (k === 'KeyC') cycle(); else if (k === 'Enter' && p.pad) (fb || $('p-acts').firstElementChild)?.click(); else if (k === 'Escape' || k === 'KeyP') pause();
}

// ------------------------------------------------------------------ frame
function frame(now) {
    requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = Math.min(MAX_FRAME, raw); last = now; time += dt; input.state(); keys(); layout();
    const night = mode === 'play' && !$('panel').hidden, on = night && !sheets.on;
    if (night) {
        if (on) { const key = [G.turn, G.power, G.hist.length, view.busy, preview && JSON.stringify(preview), G.phase].join(); if (key !== planKey && G.phase === 'night' && !G.over) { planKey = key; if (view.busy) view.over.setPlan(null); else { let H = G; if (preview && legal(G).some((l) => JSON.stringify(l) === JSON.stringify(preview))) { H = clone(G); apply(H, preview); if (H.over) H = G; } view.over.setPlan(G, forecast(H).events); } } hud.draw(G, view.sel, view.busy || G.phase !== 'night'); hud.tick(dt); }
        if (!view.busy && G.phase !== 'night' && !sheets.on) settle();
        stuck = view.busy ? stuck + dt : 0; if (stuck > 25) { view.queue.length = 0; view.wait = 0; view.sync(G); }
    }
    if (mode === 'title') view.stage.px = Math.sin(time * 0.13) * 0.7;
    view.frame(G, dt * (sheets.on && mode === 'play' && sheets.id === 'pause' ? 0 : 1), time, night); if (on !== wasOn) wasOn = on; view.stage.tune(raw);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); if (mode === 'play' && G.phase === 'night') pause(); } }); window.addEventListener('pagehide', save);
$('version').textContent = `v${VERSION}` + (settings.best ? ` · Long Dark best: ${settings.best} night${settings.best > 1 ? 's' : ''}` : '');
toTitle(); requestAnimationFrame((t) => { last = t; frame(t); });

if (DEBUG) window.__ds = {
    get G() { return G; }, set G(g) { G = g; }, get mode() { return mode; }, get busy() { return view.busy || G.events.length > 0; }, view, hud, sheets, audio, input, seen, settings, slot, act: doAct, select, advise, legal: () => legal(G),
    /** Straight into night n, skipping the talk. The bot plays the nights before it. */
    night(n = 1, o = {}) { const g = newGame(o.seed || 1, o); if (g.mode === 'story') while (g.night < n) { botDay(g); botNight(g, { seed: g.night }); if (g.phase === 'dead') act(g, { t: 'retry' }); } else g.night = n; g.events.length = 0; start(g); after = null; sheets.close(); begin(); return g.night; },
    day(n = 2) { const g = newGame(1); while (g.night < n) { botDay(g); botNight(g, { seed: g.night }); } g.events.length = 0; g.scrap += 6; start(g); after = null; sheets.open('day', { G }); },
    /** Let the bot play turns now, without waiting for the pictures. */
    bot(turns = 1, skill = 1) { botNight(G, { skill, maxTurns: turns }); pump(); view.queue.length = Math.min(view.queue.length, 60); },
    place: placeOf, LINKS, SYS,
};
