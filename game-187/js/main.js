// Aetherial Genesis — entry point. Lays out the canvas, HUD and panel; runs the fixed-step simulation; routes taps,
// drags, keys and the gamepad; drains sim events to the view, the audio and the UI; saves.
//
// ?debug=1 exposes window.__ag for the dev/ harnesses; &fast=N runs N x the simulation and the animations per frame.

import { STEP, MAX_FRAME, VERSION, SHRINE, SAVE_KEY } from './config.js';
import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { TOOLS } from './sim/data.js';
import { View } from './view/view.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { preload, ART } from './assets.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave, saveDawn, loadDawn, hasDawn, clearDawn } from './save.js';
import { newGame, step, act, population } from './sim/game.js';
import { makeBot, botStep } from './sim/bot.js';
import { LINES } from './script.js';
import { startBattle, newHero } from './sim/battle.js';
import { CLASS_ORDER } from './sim/data.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(40, +(params.get('fast') || 1))) : 1;
const $ = (id) => document.getElementById(id);

const settings = loadSettings();
const audio = new Audio();
audio.setVolumes(settings);
const input = new Input();
const canvas = $('view');
const view = new View(canvas, {
    sfx: (name, o) => audio.fx(name, o),
    say: (key, o) => { const n = audio.say(key, { gap: 0, ...o }); if (n && key.startsWith('lord')) ui.banner(`“${lineOf(key)}”`, 'say'); return n; },
    banner: (text, kind) => ui.banner(text, kind),
    shake: () => {},
});
const ui = new UI({
    audio, view, settings,
    send: (cmd) => send(cmd),
    onSettings: (s) => { saveSettings(s); audio.setVolumes(s); view.speed = s.anim * FAST; },
    onDeleteSave: () => { clearSave(); clearDawn(); refreshTitle(); },
});
view.speed = settings.anim * FAST;
const lineOf = (key) => LINES[key]?.[1] || '';

let G = null;
let mode = 'title';             // title | play
const seen = {};                // a count of every sim event drained, for the tests
let acc = 0;
let last = performance.now();
let autoplay = false;
let bot = null;
let ended = false;

preload([ART.bg('title'), 'art/map/terrain.webp', ART.god('wisp-s'), ART.map('shrine')]);

// ------------------------------------------------------------------ layout: the stage, the HUD, the panel
function layout() {
    const vv = window.visualViewport;
    const vw = Math.round(vv ? vv.width : innerWidth), vh = Math.round(vv ? vv.height : innerHeight);
    const hudH = $('hud').hidden ? 0 : $('hud').offsetHeight;
    const land = vw > vh * 1.05 && vw >= 560;
    const battle = view.scene === 'battle' || G?.phase === 'battle';
    let stage, panel;
    if (land) {
        const pw = Math.round(Math.max(280, Math.min(400, vw * 0.34)));
        stage = { x: 0, y: hudH, w: vw - pw, h: vh - hudH };
        panel = { x: vw - pw + 4, y: hudH + 4, w: pw - 8, h: vh - hudH - 8 };
    } else {
        const sh = Math.round(Math.min(vw * (battle ? 0.82 : 0.75), (vh - hudH) * (battle ? 0.5 : 0.52)));
        stage = { x: 0, y: hudH, w: vw, h: sh };
        panel = { x: 4, y: hudH + sh + 4, w: vw - 8, h: vh - hudH - sh - 8 };
    }
    view.setRect(stage.x, stage.y, stage.w, stage.h);
    const p = $('panel').style;
    p.left = panel.x + 'px'; p.top = panel.y + 'px'; p.width = panel.w + 'px'; p.height = Math.max(60, panel.h) + 'px';
    const d = $('dialog').style;
    d.left = (stage.x + 8) + 'px'; d.width = (stage.w - 16) + 'px';
    d.top = ''; d.bottom = (vh - (stage.y + stage.h) + 8) + 'px';
    $('toasts').style.top = (stage.y + 8) + 'px';
    const b = $('banner').style;
    // announcements sit at the top of the stage under the toasts' row; spoken lines at its foot, clear of both
    b.left = (stage.x + stage.w / 2) + 'px';
    b.setProperty('--bt', (stage.y + 10) + 'px');
    b.setProperty('--bb', (vh - (stage.y + stage.h) + 12) + 'px');
}
window.addEventListener('resize', layout);
window.visualViewport?.addEventListener('resize', layout);

// ------------------------------------------------------------------ title
function refreshTitle() { $('btn-continue').hidden = !hasSave(); }
refreshTitle();
ui.openScreen('title');

const unlock = () => { audio.init(); if (mode === 'title') audio.play('title'); };
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true });
input.onTouch = () => { ui.lastDevice = 'touch'; };

$('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'new') {
        if (hasSave() && !confirm('Begin a new world? Your saved world will be replaced.')) return;
        startGame(newGame((Date.now() % 1e9) | 0), true);
    } else if (a === 'continue') {
        const g = loadGame();
        if (g) startGame(g, false); else ui.toast('That world could not be read.');
    } else ui.openScreen(a);
});
$('pause-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'resume') ui.closeScreen('pause');
    else if (a === 'quit') { save(); cloudUI.autosave({ force: true }); toTitle(); }
    else ui.openScreen(a);
});
$('btn-menu').addEventListener('click', () => { audio.ui('click'); ui.openScreen('pause'); });
$('btn-mute').addEventListener('click', () => {
    settings.muted = !settings.muted;
    saveSettings(settings);
    audio.setVolumes(settings);
    updateMute();
});
function updateMute() { $('btn-mute').textContent = settings.muted ? '🔇' : '🔊'; $('btn-mute').setAttribute('aria-label', settings.muted ? 'Unmute' : 'Mute'); }
updateMute();
$('over-retry').addEventListener('click', () => { const g = loadDawn(); if (g) startGame(g, false); });
$('over-new').addEventListener('click', () => startGame(newGame((Date.now() % 1e9) | 0), true));
$('over-title').addEventListener('click', () => toTitle());
$('won-new').addEventListener('click', () => startGame(newGame((Date.now() % 1e9) | 0), true));
$('won-title').addEventListener('click', () => toTitle());

const MUSIC = { genesis: 'genesis', night: 'night', morning: 'morning', march: 'morning', victory: 'victory' };
function musicFor(g) {
    if (g.phase === 'battle') return g.battle?.kind === 'lord' ? 'boss' : 'battle';
    return MUSIC[g.phase] ?? null;
}

function startGame(g, fresh) {
    G = g;
    for (const id of [...ui.stack]) ui.closeScreen(id);
    document.activeElement?.blur?.();
    input.flush();
    mode = 'play';
    acc = 0;
    ended = false;
    ui.skipDialogs();
    ui.result = null;
    ui.key = '';
    ui.G = G;
    ui.showPlay(true);
    view.map.trails.clear();
    view.snap(G);
    layout();
    audio.play(musicFor(G));
    bot = makeBot({ skill: 1, seed: G.seed });
    if (fresh) { clearDawn(); ui.say('narrator-intro'); }
    save();
}

function toTitle() {
    for (const id of [...ui.stack]) ui.closeScreen(id);
    ui.skipDialogs();
    mode = 'title';
    ui.showPlay(false);
    refreshTitle();
    ui.openScreen('title');
    audio.marching(false);
    audio.play('title');
}

// ------------------------------------------------------------------ commands and events
function send(cmd, { quiet = false } = {}) {
    if (!G || mode !== 'play') return false;
    const ok = act(G, cmd);
    if (!ok) { if (!quiet) audio.ui('no'); return false; }
    flush();
    if (G.phase === 'morning' || G.phase === 'genesis') save();
    return true;
}

function flush() {
    if (!G || !G.events.length) return;
    const ev = G.events.splice(0);
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    view.onEvents(G, ev);
    audio.onEvents(G, ev);
    ui.onEvents(G, ev);
    for (const e of ev) {
        if (e.type === 'dawn') { saveDawn(G); save(); }
        if (e.type === 'battle' || e.type === 'return') setTimeout(layout, 450);
        if (e.type === 'victory' || e.type === 'gameover') clearSave();
        if (e.type === 'genesisDone') ui.toast('The first night falls.');
    }
}

// ------------------------------------------------------------------ the canvas: paint, catch motes, place, pick targets
let down = null;                 // { id, last: 'x,y' } while a pointer is down on the canvas
canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'play' || !G) return;
    e.preventDefault();
    if (ui.dialogOpen()) { ui.advanceDialog(); return; }
    down = { id: e.pointerId, last: '' };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
    pointer(e, true);
});
canvas.addEventListener('pointermove', (e) => {
    if (mode !== 'play' || !G) return;
    if (G.phase === 'genesis' || G.placing) {
        const p = view.map.toTile(canvas, e.clientX, e.clientY);
        view.map.hover = { x: Math.floor(p.x), y: Math.floor(p.y) };
    }
    if (view.scene === 'battle' && ui.bm.menu === 'target') {
        const h = view.fight.hitTest(canvas, e.clientX, e.clientY);
        ui.bm.hover = h && ui.bm.list.includes(h.i) && (h.side === 'e') === (ui.bm.side === 'e') ? h.i : null;
    }
    if (down && down.id === e.pointerId) pointer(e, false);
});
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(ev, (e) => { if (down && down.id === e.pointerId) down = null; });
canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !down) view.map.hover = null; });

function pointer(e, first) {
    if (view.scene === 'battle') {
        if (first && !view.busy) ui.pickAt(view.fight.hitTest(canvas, e.clientX, e.clientY));
        return;
    }
    const p = view.map.toTile(canvas, e.clientX, e.clientY);
    const tx = Math.floor(p.x), ty = Math.floor(p.y);
    if (G.phase === 'genesis') {
        view.map.hover = { x: tx, y: ty };
        const T = TOOLS[ui.tool];
        const k = `${tx},${ty}`;
        if (k === down?.last) return;
        if (down) down.last = k;
        // biomes paint along a drag; features and villages toggle on a tap
        if (T.step === 1) send({ type: 'paint', tool: ui.tool, x: tx, y: ty }, { quiet: !first });
        else if (first) send({ type: 'paint', tool: ui.tool, x: tx, y: ty });
        return;
    }
    if (G.phase === 'night') {
        // a generous catch: at least 22 css px around the finger
        const r = Math.max(0.6, 22 / (view.map.s * 32));
        for (const m of G.motes.slice()) if (Math.hypot(m.x - p.x, m.y - p.y) < r) send({ type: 'collect', id: m.id }, { quiet: true });
        return;
    }
    if (G.placing && first) send({ type: 'place', x: tx, y: ty });
}

// ------------------------------------------------------------------ keys and the gamepad
function handlePresses() {
    const p = input.next();
    if (!p) return;
    const k = p.key;
    if (input.lastDevice !== 'touch') ui.lastDevice = input.lastDevice;
    if (mode === 'play' && ui.dialogOpen() && !ui.anyScreen()) {
        if (['Enter', 'Space', 'KeyZ', 'Escape', 'KeyN'].includes(k)) ui.advanceDialog(k === 'Escape');
        return;
    }
    const top = ui.top();
    if (top) {
        if (k === 'ArrowDown' || k === 'ArrowRight') ui.moveFocus(1);
        else if (k === 'ArrowUp' || k === 'ArrowLeft') ui.moveFocus(-1);
        else if (k === 'Escape' && top !== 'title' && top !== 'over' && top !== 'won') { audio.ui('back'); ui.closeTop(); }
        else if (p.pad && k === 'Enter') document.activeElement?.click?.();
        return;
    }
    if (mode !== 'play') return;
    if (k === 'Escape' || k === 'KeyP') { if (!ui.back()) ui.openScreen('pause'); return; }
    if (/^Digit[1-9]$/.test(k) && G.phase === 'battle') { ui.battleKey(+k.slice(5)); return; }
    if (/^Digit[1-9]$/.test(k) && G.phase === 'genesis') {
        const tools = Object.keys(TOOLS).filter((t) => TOOLS[t].step === G.gstep);
        const t = tools[+k.slice(5) - 1];
        if (t) { ui.tool = t; view.map.tool = t; ui.key = ''; audio.ui('move'); }
        return;
    }
    if (k === 'KeyN') { ui.primary(); return; }
    if (k === 'ArrowDown' || k === 'ArrowRight') ui.moveFocus(1, $('panel'));
    else if (k === 'ArrowUp' || k === 'ArrowLeft') ui.moveFocus(-1, $('panel'));
    else if (p.pad && k === 'Enter') document.activeElement?.click?.();
}

// ------------------------------------------------------------------ frame loop
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    handlePresses();
    if (mode === 'play' && G) {
        const hold = ui.dialogOpen() || ui.anyScreen();
        if (!hold) {
            acc += dt * FAST;
            let n = 0;
            while (acc >= STEP && n < 12 * FAST) {
                if (autoplay && !view.busy && !ui.dialogOpen()) { botStep(G, bot, STEP); flush(); }
                step(G, STEP);
                flush();
                acc -= STEP;
                n++;
            }
        } else acc = 0;
        flush();
        ui.update(G, dt);
        if (G.result && !ended && !view.busy && !ui.dialogOpen()) showEnd();
        if (view.scene !== layout.scene) { layout.scene = view.scene; layout(); }
    }
    view.frame(mode === 'play' ? G : null, dt);
}

function showEnd() {
    ended = true;
    audio.marching(false);
    $('toasts').replaceChildren();                                  // stale toasts and banners would sit over the end sheet
    $('banner').hidden = true;
    if (G.result === 'victory') {
        $('won-text').textContent = `On day ${G.day}, your light drove back the dark. The world you made will remember you.`;
        const S = G.stats;
        $('won-stats').innerHTML = [
            ['Days', G.day], ['Divine Stature', G.level], ['Population', population(G)], ['Villages', G.villages.length],
            ['Quests', `${G.quests.done.length}/4`], ['Faith gathered', S.faith], ['Motes caught', S.clicked], ['Divine Interventions', S.divine],
        ].map(([a, b]) => `<div><b>${a}</b><br>${b}</div>`).join('');
        ui.openScreen('won');
    } else {
        $('over-text').textContent = `The Chaos Lord took your shrine on day ${G.day}.`;
        $('over-retry').hidden = !hasDawn();
        ui.openScreen('over');
    }
}

function save() { if (G && mode === 'play' && !G.result) saveGame(G); }
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
window.addEventListener('pagehide', save);

// ☁️ Cloud Save (lib/core/cloud-ui.js): one sign-in for every game on the site; this game's rows are 'game-187'.
// The save and the dawn checkpoint go up together. The menus' ☁️ buttons are caught here, before their own handlers.
const cloudUI = setupCloudSave({ game: 'game-187', keys: [SAVE_KEY, SAVE_KEY + '.dawn'], version: VERSION, flush: save });
document.addEventListener('click', (e) => {
    if (!e.target.closest?.('[data-act="cloud"]')) return;
    e.stopPropagation();
    cloudUI.open();
}, true);
setInterval(() => { save(); if (G && mode === 'play') cloudUI.autosave(); }, 20000);

layout();
requestAnimationFrame((t) => { last = t; frame(t); });

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    window.__ag = {
        get G() { return G; },
        get mode() { return mode; },
        get busy() { return view.busy || ui.dialogOpen() || (G?.events.length ?? 0) > 0; },
        seen, view, ui, audio, input, VERSION, SHRINE,
        /** A new world, straight into genesis, no intro. */
        start(seed = 1) { startGame(newGame(seed), false); return G; },
        /** Let the bot play (dialogs are dismissed as they open). */
        autoplay(on = true) { autoplay = on; ui.autoDismiss = on; if (on) ui.skipDialogs(); return autoplay; },
        /** Run the game ahead by `seconds` of sim time at once (the bot plays if autoplay is on). */
        ff(seconds = 10) {
            const n = Math.round(seconds / STEP);
            for (let i = 0; i < n && G && !G.result; i++) {
                if (autoplay) { view.fight.finish(); ui.skipDialogs(); botStep(G, bot, STEP); flush(); }
                step(G, STEP);
                flush();
            }
            view.fight.finish();
            return G?.phase;
        },
        act: (cmd) => send(cmd),
        /** A finished world on this seed, a full party at level lv, and faith, in the morning (screenshots, tests). */
        ready(seed = 3, lv = 4, faith = 200) {
            startGame(newGame(seed), false);
            for (let s = 0; s < 3; s++) { act(G, { type: 'inspire' }); act(G, { type: 'next' }); }
            act(G, { type: 'dawn' });
            G.party = CLASS_ORDER.map((c) => newHero(c, lv));
            G.faith = faith;
            G.events.length = 0;
            ui.skipDialogs();
            view.snap(G);
            return G.phase;
        },
        /** Start a fight now: kind quest | raid | lord, the foe keys and the backdrop. */
        fight(keys = ['shade_wolf', 'chaos_imp'], bg = 'plains', kind = 'raid', ref = null) {
            if (!G.party.length) G.party = CLASS_ORDER.map((c) => newHero(c, 4));
            startBattle(G, kind, keys, bg, ref ?? (kind === 'raid' ? G.villages[0]?.id : kind === 'lord' ? 'assault' : 'staff'));
            flush();
            return G.battle.foes.map((f) => f.name);
        },
        save: () => saveGame(G), hasSave, layout,
    };
}
