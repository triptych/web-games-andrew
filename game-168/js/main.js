// Broadside Bay — entry point. Boots the view, runs the fixed-step battle, routes taps, keys and buttons into act(),
// hands sim events to the view, the audio and the UI, and keeps the voyage saved.
//
// ?debug=1 exposes window.__bb for the dev/ harnesses; &fast=N runs N× simulation per frame.

import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { SAVE_KEY, VERSION, STEP, MAX_FRAME } from './config.js';
import { View } from './view/view.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { Coach } from './coach.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave, loadBest, saveBest } from './save.js';
import { newGame, act as simAct, step } from './sim/game.js';
import { makeBot, botAct } from './sim/bot.js';
import { score } from './sim/run.js';
import { COLS, ROWS } from './config.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(40, +(params.get('fast') || 1))) : 1;
const $ = (id) => document.getElementById(id);

const settings = loadSettings();
const audio = new Audio();
audio.setVolumes(settings.sfx, settings.music);
const input = new Input();
const view = new View($('view'));
const applyFx = () => { view.shakeOn = settings.shake; view.burstsOn = settings.words === 'all'; };
applyFx();
const ui = new UI({
    audio, settings,
    onSettings: (s) => { saveSettings(s); audio.setVolumes(s.sfx, s.music); applyFx(); },
    onDeleteSave: () => { clearSave(); refreshTitle(); },
    onAct: (c) => act(c),
    onSelect: (uid) => select(uid),
    getG: () => G,
});
ui.best = loadBest();
const coach = new Coach({ ui, view, audio, key: SAVE_KEY + '.tips' });
if (params.get('tips') === '0') coach.on = false;
$('set-tips').addEventListener('click', () => { audio.ui('click'); coach.reset(); ui.toast('The tutorial will show again.'); });
ui.onNew = () => startGame(newGame(freshSeed()));
ui.onTitle = () => toTitle();

let G = null;                // the voyage; null on the title screen
let mode = 'title';          // title | play
let acc = 0;
let time = 0;
let last = performance.now();
let saveT = 0;
let hold = 0;                // seconds the end of a battle plays out before its sheet appears
let sel = null;              // { uid }: the crew member being placed or moved
let bot = null, botT = 0;
let sideTip = false;         // the turn-your-phone tip, once a session
let lastScr = null;          // the screen last frame, so the coach hears about a new one
const seen = {};             // a count of every sim event drained, for the tests

const freshSeed = () => (Date.now() % 1e9) | 0;
document.fonts?.load('40px Bangers').catch(() => {});

// ------------------------------------------------------------------ commands
function act(c) {
    if (!G) return 'no voyage';
    const before = G.screen;
    const err = simAct(G, c);
    if (!err && G.screen !== before) sel = null;
    flushEvents();
    if (!err && G.screen !== before && !G.over) saveGame(G);
    return err;
}

function select(uid) {
    if (!G || !G.battle) return;
    sel = uid ? { uid } : null;
    if (sel) audio.ui('select');
    // start the keyboard cursor where the sailor stands, or mid-field
    const u = sel && G.battle.units.find((v) => v.uid === uid);
    view.hover = u ? { x: u.tx, y: u.ty } : view.hover;
}

/** A tap (or Enter) on a tile of the field. */
function tapTile(t, wx = t.x + 0.5, wy = t.y + 0.5) {
    const B = G.battle;
    if (!B || B.done) return;
    let hit = null, bd = 0.6;
    for (const u of B.units) {
        const d = Math.hypot(u.x - wx, u.y - wy);
        if (d < bd || (u.tx === t.x && u.ty === t.y && !hit)) { bd = Math.min(bd, d); hit = u; }
    }
    if (sel) {
        if (hit && hit.uid !== sel.uid) { select(hit.uid); return; }
        if (hit && hit.uid === sel.uid && hit.tx === t.x && hit.ty === t.y) return;   // their own tile: nothing to do
        const placed = B.units.some((u) => u.uid === sel.uid);
        const err = act(placed ? { type: 'move', uid: sel.uid, x: t.x, y: t.y } : { type: 'place', uid: sel.uid, x: t.x, y: t.y });
        if (err) { ui.toast(err); audio.ui('no'); return; }
        select(null);                            // one tap, one sailor: the next is the captain's pick
        return;
    }
    if (hit) select(hit.uid);
}

$('view').addEventListener('pointerdown', (e) => {
    if (mode !== 'play' || !G) return;
    if (hold > 0) { hold = 0; return; }        // a tap skips the victory pose
    if (G.screen !== 'battle' || ui.overlayOpen()) return;
    const t = view.toTile(e.clientX, e.clientY);
    if (!t) { select(null); return; }
    const r = view.canvas.getBoundingClientRect();
    tapTile(t, (e.clientX - r.left - view.ox) / view.ts, (e.clientY - r.top - view.oy) / view.ts);
});
$('view').addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') view.hover = view.toTile(e.clientX, e.clientY);
});

// ------------------------------------------------------------------ HUD and dock
// the HUD sits under every sheet; a click that still reaches it (a script, a stale focus) must do nothing
const hudFree = () => mode === 'play' && G && !ui.overlayOpen();
$('btn-wave').addEventListener('click', () => { if (!hudFree()) return; const err = act({ type: 'wave' }); if (err) ui.toast(err); });
$('btn-speed').addEventListener('click', () => { if (!hudFree()) return; audio.ui('click'); act({ type: 'speed', n: G.speed % 3 + 1 }); });
$('btn-pause').addEventListener('click', () => pause());
$('btn-hire').addEventListener('click', () => { if (!hudFree()) return; audio.ui('open'); ui.openScreen('hire'); });
$('dock-crew').addEventListener('click', (e) => {
    const b = e.target.closest('.mate');
    if (!b) return;
    const uid = +b.dataset.uid;
    const c = G.roster.find((m) => m.id === uid);
    if (c && c.offer && sel && sel.uid === uid) { ui.openPerk(uid); return; }
    if (!sel || sel.uid !== uid) select(uid);       // a second tap keeps the pick (✕ or a tap off the field drops it)
});
$('sel-perk').addEventListener('click', () => { if (sel) { audio.ui('open'); ui.openPerk(sel.uid); } });
$('sel-cancel').addEventListener('click', () => select(null));

// ------------------------------------------------------------------ menus
function refreshTitle() {
    $('btn-continue').hidden = !hasSave();
    const b = loadBest();
    $('best').textContent = b ? `Best voyage: ${b} ·` : '';
}
refreshTitle();
ui.openScreen('title');

const unlock = () => { audio.init(); audio.play(musicFor()); };
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true });

$('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'cloud') { cloudUI.open(); return; }
    if (a === 'new') startGame(newGame(freshSeed()));
    else if (a === 'continue') {
        const g = loadGame();
        if (g) startGame(g); else ui.toast('That save could not be read.');
    } else ui.openScreen(a);
});
$('pause-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'resume') ui.closeScreen('pause');
    else if (a === 'cloud') cloudUI.open();
    else if (a === 'quit') { toTitle(); cloudUI.autosave({ force: true }); }
    else if (a === 'crew') ui.uiCmd('crew');
    else ui.openScreen(a);
});

function startGame(g) {
    G = g;
    ui.closeAll();
    document.activeElement?.blur?.();         // a focused button would swallow Space and Enter
    mode = 'play';
    acc = 0; hold = 0; sel = null; saveT = 0;
    input.flush();
    if (!G.over) saveGame(G);
}

function toTitle() {
    if (G && !G.over) saveGame(G);
    ui.closeAll();
    mode = 'title';
    G = null; sel = null; hold = 0; bot = null;
    ui.sync(null, 'title');
    refreshTitle();
    ui.openScreen('title');
}

function pause() {
    if (mode !== 'play' || ui.overlayOpen()) return;
    audio.ui('open');
    if (G && !G.over) saveGame(G);
    ui.openScreen('pause');
}

// ------------------------------------------------------------------ keys and pad
function handlePresses() {
    const press = input.next();               // one per frame: presses never merge
    if (!press) return;
    const k = press.key;
    const sheet = mode === 'play' ? ui.activeSheet() : ui.top();
    if (sheet) {
        if (k === 'ArrowDown' || k === 'ArrowRight') ui.moveFocus(1);
        else if (k === 'ArrowUp' || k === 'ArrowLeft') ui.moveFocus(-1);
        else if ((k === 'Escape' || k === 'KeyP') && ui.top() && ui.top() !== 'title') { audio.ui('close'); ui.closeTop(); }
        else if (k === 'Enter' && press.pad) document.activeElement?.click?.();
        return;
    }
    if (mode !== 'play' || !G || G.screen !== 'battle') return;
    if (hold > 0) { if (k === 'Enter' || k === 'Space') hold = 0; return; }
    const B = G.battle;
    const digit = /^Digit([1-9])$/.exec(k);
    if (digit) { const c = G.roster[+digit[1] - 1]; if (c) select(c.id); return; }
    if (k === 'BracketLeft' || k === 'BracketRight') {
        const i = sel ? G.roster.findIndex((c) => c.id === sel.uid) : -1;
        const n = G.roster.length;
        select(G.roster[(i + (k === 'BracketRight' ? 1 : n - 1) + n) % n].id);
        return;
    }
    if (sel && k.startsWith('Arrow')) {
        const h = view.hover || { x: Math.floor(COLS / 2), y: Math.floor(ROWS / 2) };
        const dx = k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0, dy = k === 'ArrowUp' ? -1 : k === 'ArrowDown' ? 1 : 0;
        view.hover = { x: Math.max(0, Math.min(COLS - 1, h.x + dx)), y: Math.max(0, Math.min(ROWS - 1, h.y + dy)) };
        return;
    }
    if ((k === 'Enter' || k === 'Space') && sel && view.hover) { tapTile(view.hover); return; }
    if (k === 'Space' || k === 'Enter') { const err = act({ type: 'wave' }); if (err && B.wave > 0) ui.toast(err); return; }
    if (k === 'KeyF') { act({ type: 'speed', n: G.speed % 3 + 1 }); return; }
    if (k === 'KeyH') { ui.openScreen('hire'); return; }
    if (k === 'Escape') { if (sel) select(null); else pause(); return; }
    if (k === 'KeyP') pause();
}

// ------------------------------------------------------------------ events
function flushEvents() {
    if (!G || !G.events.length) return;
    const ev = G.events.splice(0);
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    view.onEvents(G, ev);
    audio.onEvents(G, ev);
    ui.onEvents(G, ev);
    coach.onEvents(G, ev);
    for (const e of ev) {
        if (e.type === 'battleWon' || e.type === 'battleLost') { hold = e.type === 'battleWon' ? 2.4 : 2.8; sel = null; }
        if (e.type === 'battleStart') {
            if (!sideTip && coach.has('intro') && view.h > view.w * 1.2 && matchMedia('(pointer: coarse)').matches) { sideTip = true; ui.toast('Tip: turn your phone sideways for a bigger battlefield.'); }
        }
        if (e.type === 'over' || e.type === 'won') {
            clearSave();
            const sc = score(G), prev = loadBest();
            ui.newBest = sc > prev;
            ui.best = Math.max(prev, sc);
            saveBest(ui.best);
        }
    }
}

function screenNow() {
    if (mode !== 'play' || !G) return 'title';
    if (hold > 0 && G.battle) return 'end';
    return G.screen;
}
function musicFor() {
    const s = screenNow();
    if (s === 'title' || s === 'won') return 'title';
    if (s === 'battle' || s === 'end') return G.battle && G.battle.kind === 'boss' ? 'boss' : 'battle';
    if (s === 'over') return null;
    return 'chart';
}

// ------------------------------------------------------------------ frame loop
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    time += dt;
    ui.pointerish = input.lastDevice === 'pointer';
    handlePresses();
    if (hold > 0) hold = Math.max(0, hold - dt);

    const running = mode === 'play' && G && G.screen === 'battle' && hold <= 0 && !ui.overlayOpen();
    if (running) {
        if (bot) {
            botT -= dt * G.speed * FAST;
            if (botT <= 0) { botT = 0.5; let c, n = 0; while ((c = botAct(G, bot)) && n++ < 12) if (act(c)) break; }
        }
        acc += dt * G.speed * FAST;
        let n = 0;
        while (acc >= STEP && n < 12 * 3 * FAST && G.screen === 'battle') {
            step(G, STEP);
            acc -= STEP;
            n++;
        }
        if (acc > STEP * 4) acc = 0;
        saveT += dt;
        if (saveT > 15) { saveT = 0; saveGame(G); cloudUI.autosave(); }
    } else {
        acc = 0;
        if (bot && mode === 'play' && G && !G.over && G.screen !== 'battle' && hold <= 0 && !ui.overlayOpen()) {
            botT -= dt * FAST;
            if (botT <= 0) {
                botT = 0.4;
                const c = botAct(G, bot);
                const fall = { port: { type: 'leave' }, reward: { type: 'take', i: 0 }, event: G.ev && G.ev.done ? { type: 'ok' } : { type: 'choose', i: 1 }, treasure: { type: 'ok' } }[G.screen];
                if (!c || act(c)) if (fall) act(fall);
            }
        }
    }
    flushEvents();
    const scr = screenNow();
    if (mode === 'play') ui.sync(G, scr);
    if (scr !== lastScr) { lastScr = scr; if (mode === 'play') coach.onScreen(scr); }
    // a NEW! card waits for a quiet moment: never over a battle's last seconds or the end of the voyage
    coach.pump(mode === 'play' && G && !G.over && hold <= 0 && scr !== 'end');
    if (sel && G && !G.roster.some((c) => c.id === sel.uid)) sel = null;
    audio.play(musicFor());
    audio.ambient(scr === 'battle' || scr === 'end');

    // the field fits between the HUD and the dock. On a phone on its side both are columns (the HUD on the
    // left, the dock on the right), so the field gets the whole height: a strip across the top would take
    // a fifth of it, and a field that is short on height barely grows when the phone is turned.
    if (scr === 'battle' || scr === 'end') {
        const hud = $('hud'), dock = $('dock');
        const h = hud.hidden ? null : hud.getBoundingClientRect();
        const hudSide = h && h.height > h.width;
        const d = dock.hidden ? null : dock.getBoundingClientRect();
        const side = d && d.height > d.width;
        view.setInsets(
            !h ? 50 : hudSide ? 0 : Math.round(h.bottom + 2),
            d && !side ? Math.round(view.h - d.top) : 0,
            side ? Math.round(view.w - d.left) : 0,
            hudSide ? Math.round(h.right) : 0,
        );
    } else view.setInsets(50, 0);
    view.sel = scr === 'battle' ? sel : null;
    view.frame(G, dt, time, scr);
    if ((scr === 'battle' || scr === 'end') && G) ui.hud(G, scr === 'battle' ? sel : null);
    coach.frame(mode === 'play' ? G : null, scr, sel, running ? dt * G.speed : 0);
}

document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    if (mode === 'play' && G && G.screen === 'battle') pause();
    else if (G && !G.over) saveGame(G);
});
window.addEventListener('pagehide', () => { if (mode === 'play' && G && !G.over) saveGame(G); });

const cloudUI = setupCloudSave({
    game: 'game-168', keys: SAVE_KEY, version: VERSION,
    summary: (s) => `${s.data.roster.length} crew · ${s.data.gold} gold`,
    flush: () => { if (mode === 'play' && G) saveGame(G); },
});

requestAnimationFrame((t) => { last = t; frame(t); });

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    window.__bb = {
        get G() { return G; },
        get mode() { return mode; },
        get screen() { return screenNow(); },
        get sel() { return sel; },
        seen, view, ui, audio, input, coach,
        /** Tutorial panel and NEW! cards on or off (the bot voyage turns them off). */
        tips(on = true) { coach.on = on; if (!on) { coach.queue = []; if (ui.top() === 'tip') ui.closeScreen('tip'); } },
        start(seed = 1) { startGame(newGame(seed)); return G; },
        act: (c) => act(c),
        select: (uid) => select(uid),
        tap: (x, y) => tapTile({ x, y }),
        skip() { hold = 0; },
        autoplay(on = true) { bot = on ? makeBot({ skill: 1, seed: 11 }) : null; botT = 0; },
        /** Run the battle ahead synchronously with the bot captaining; events reach the view as usual. */
        ff(sec) {
            const b = makeBot({ skill: 1, seed: 5 });
            let think = 0;
            for (let t = 0; t < sec && G && G.screen === 'battle'; t += STEP) {
                think -= STEP;
                if (think <= 0) { think = 0.5; let c, n = 0; while ((c = botAct(G, b)) && n++ < 12) if (simAct(G, c)) break; }
                step(G, STEP);
                if (G.events.length > 400) flushEvents();
            }
            flushEvents();
        },
        save: () => G && saveGame(G),
        hasSave,
    };
}
