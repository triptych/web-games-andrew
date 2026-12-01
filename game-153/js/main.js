// SPIKEFALL — entry point. Boots the view, runs the fixed-step simulation, routes taps, keys and panel buttons
// into sim commands, hands sim events to the view, the sound and the UI, saves, and pays for time away.
//
// ?debug=1 exposes window.__sf for the dev/ harnesses; &fast=N runs N× simulation per frame.

import { STEP, MAX_FRAME, CATCHUP, OFFLINE } from './config.js';
import { View } from './view/view.js';
import { Audio, LINES } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui/ui.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave, exportSave, importSave } from './save.js';
import { makeCloud, snapshot, restore, snapValue } from '../../lib/core/cloud.js';
import { makeCloudUI } from '../../lib/core/cloud-ui.js';
import { VERSION, SAVE_KEY } from './config.js';
import { PLANETS } from './sim/data/planets.js';
import { newGame, step, act, offline, launchCores, bossFor } from './sim/game.js';
import { planetOf, S } from './sim/stats.js';
import { makeBot, botCommands } from './sim/bot.js';
import { ABILITIES, SKILL_BY_ID, BRANCHES } from './sim/data/skills.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(200, +(params.get('fast') || 1))) : 1;

const settings = loadSettings();
const audio = new Audio();
const view = new View(document.getElementById('view'));
const input = new Input(document.getElementById('view'));
const ui = new UI({
    audio, sprites: view.sprites, settings,
    onSettings: (s) => { saveSettings(s); applySettings(); },
    onDeleteSave: () => { clearSave(); if (mode === 'play') { G = null; toTitle(true); } refreshTitle(); },
    onCmd: (c) => command(c),
    onExport: async () => {
        const text = exportSave();
        try { await navigator.clipboard.writeText(text); ui.toast('Save copied to the clipboard.'); } catch { window.prompt('Copy your save:', text); }
    },
    onImport: () => {
        const text = window.prompt('Paste a save:');
        if (!text) return;
        if (importSave(text)) { ui.toast('Save loaded.'); continueGame(); } else ui.toast('That save could not be read.');
    },
});
ui.onArea = (a) => view.setArea(a);
audio.onSay = (name) => { if (LINES[name]) ui.caption(LINES[name]); };

let G = null;
let mode = 'title';          // title | play
let acc = 0, time = 0, last = performance.now();
let saveT = 0, hiddenAt = 0;
let bot = null;
let wasRunning = false;
const seen = {};             // a count of every sim event drained, for the tests

function applySettings() {
    audio.setVolumes(settings.sfx, settings.music, settings.voice);
    view.numbers = settings.numbers;
    view.shakeOn = settings.shake;
    view.calm = settings.calm;
}
applySettings();

const save = () => (G && mode === 'play' ? saveGame(G, Date.now()) : false);

// ------------------------------------------------------------------ menus
function refreshTitle() {
    const has = hasSave();
    document.getElementById('btn-continue').hidden = !has;
    document.getElementById('btn-new').classList.toggle('primary', !has);
}
refreshTitle();
ui.openScreen('title');
ui.layout(true);

// cloud saves (lib/core/cloud.js + cloud-ui.js): one sign-in for every game on the site; this game's rows are 'game-153'.
// The save is everything under SAVE_KEY (settings stay on the device); loading writes it back and reloads, and the
// Continue that follows pays for the time since that save was made, wherever it was made.
let cloudOpen = false;
const cloud = makeCloud({ game: 'game-153' });
const cloudUI = makeCloudUI(cloud, {
    getSave: () => { save(); return snapshot(SAVE_KEY); },
    applySave: (snap) => { restore(snap); cloudUI.reload(); },
    summary: (snap) => {
        const g = snapValue(snap, SAVE_KEY)?.data;
        if (!g) return 'A SPIKEFALL probe';
        const P = PLANETS[g.planet % PLANETS.length];
        return `${P.name} · wave ${g.wave} · ${g.life?.takeovers || 0} takeover${g.life?.takeovers === 1 ? '' : 's'} · ${Object.keys(g.defenders || {}).length} defenders`;
    },
    hasGame: () => mode === 'play' || !!snapshot(SAVE_KEY),
    version: VERSION,
    onOpen: () => { cloudOpen = true; },
    onClose: () => { cloudOpen = false; },
});
cloudUI.boot();

const unlock = () => { audio.init(); if (mode === 'title') audio.play('title'); };
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true });

document.getElementById('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'new') {
        if (hasSave()) ui.confirm('Start a new probe?', 'Your saved game will be replaced: every planet, defender and core.', () => startGame(newGame((Date.now() % 1e9) | 0), true));
        else startGame(newGame((Date.now() % 1e9) | 0), true);
    } else if (a === 'continue') continueGame();
    else if (a === 'cloud') cloudUI.open();
    else ui.openScreen(a);
});
document.getElementById('pause-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'resume') ui.closeScreen('pause');
    else if (a === 'quit') { save(); cloudUI.autosave({ force: true }); toTitle(); }
    else if (a === 'cloud') cloudUI.open();
    else ui.openScreen(a);
});
document.getElementById('btn-pause').addEventListener('click', () => pause());

function continueGame() {
    const got = loadGame();
    if (!got) { ui.toast('That save could not be read.'); return; }
    startGame(got.G, false);
    const away = (Date.now() - got.savedAt) / 1000;
    if (got.savedAt && away >= OFFLINE.minS) payAway(away);
    else audio.say('landed', { once: true });
}

function payAway(seconds) {
    const sum = offline(G, seconds);
    if (!sum) return;
    flushEvents();
    ui.showAway(sum);
    audio.say('welcome', { force: true });
    save();
}

function startGame(g, fresh) {
    G = g;
    ui.closeAll();
    document.activeElement?.blur?.();
    mode = 'play';
    acc = 0;
    input.flush();
    ui.showPlay(true);
    themeFor(true);
    save();
    if (fresh) setTimeout(() => audio.say('landed', { force: true }), 600);
}

function toTitle() {
    ui.closeAll();
    mode = 'title';
    ui.showPlay(false);
    G = null;
    refreshTitle();
    ui.openScreen('title');
    audio.play('title');
}

function pause() {
    if (mode !== 'play' || ui.anyScreen()) return;
    audio.ui('open');
    save();
    ui.openScreen('pause');
}

let theme = '';
function themeFor(force = false) {
    if (!G) return;
    const boss = G.enemies.some((e) => e.boss);
    const want = boss ? 'boss' : planetOf(G).id;
    if (want !== theme || force) { theme = want; audio.play(want); }
}

// ------------------------------------------------------------------ commands
const WHY = {
    nanites: 'Not enough nanites.', points: 'No skill points: level up the probe.', locked: 'Locked.', data: 'Not enough data.',
    cores: 'Not enough cores.', cap: 'Drone cap reached. Raise it with Swarm Doctrine (Skills › Command) or Swarm Templates (Legacy).', slots: 'All deploy slots are in use.',
    labs: 'Every lab is busy.', level: 'Needs a higher level.', 'not yet': 'Take the planet first.', max: 'Already at the maximum.',
};
function lockedAbility(id) {
    const a = ABILITIES.find((x) => x.id === id), k = SKILL_BY_ID[a.skill];
    return `${a.name} is locked: learn it in Skills › ${BRANCHES.find((b) => b.id === k.branch).name}.`;
}
function command(c) {
    if (!G || mode !== 'play') return;
    if (c.ask && c.t === 'respec') { ui.confirm('Respec the skill tree?', 'Every skill point comes back to spend again. It is free.', () => command({ t: 'respec' })); return; }
    if (c.ask && c.t === 'launch') { if (G.taken) ui.showLaunch(G, launchCores(G), () => { command({ t: 'launch' }); }); return; }
    const r = act(G, c);
    if (!r.ok) {
        if (c.t !== 'tap') {
            audio.ui('no');
            const why = c.t === 'cast' && r.why === 'locked' ? lockedAbility(c.id) : WHY[r.why];
            if (why) ui.toast(why);
        }
        return r;
    }
    if (c.t === 'launch') { themeFor(true); save(); }
    if (c.t === 'deploy' || c.t === 'toggle' || c.t === 'respec') audio.ui('click');
    flushEvents();
    return r;
}

// ------------------------------------------------------------------ input routing
function handleKeys() {
    const press = input.nextKey();          // one per frame: presses never merge
    if (!press) return;
    const key = press.key;
    if (ui.anyScreen()) {
        if (key === 'ArrowDown') ui.moveFocus(1);
        else if (key === 'ArrowUp') ui.moveFocus(-1);
        else if ((key === 'Escape' || key === 'KeyP') && ui.top() !== 'title') { audio.ui('close'); ui.closeTop(); }
        return;
    }
    if (mode !== 'play') return;
    if (key === 'Escape' || key === 'KeyP') pause();
    else if (/^Digit[1-4]$/.test(key)) command({ t: 'cast', id: ['orbital', 'overdrive', 'emp', 'surge'][+key.slice(5) - 1] });
    else if (ui.tabKey(key)) audio.ui('click');
}

function handleTaps() {
    const taps = input.takeTaps();
    if (!G || mode !== 'play' || ui.anyScreen()) return;
    for (const t of taps) {
        const w = view.toWorld(t.x, t.y);
        command({ t: 'tap', x: w.x, y: w.y });
    }
}

// ------------------------------------------------------------------ events
function flushEvents() {
    if (!G || !G.events.length) return;
    const ev = G.events.splice(0);
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    view.onEvents(G, ev);
    audio.onEvents(G, ev);
    ui.onEvents(G, ev);
    if (ev.some((e) => e.type === 'boss' || e.type === 'bossdown' || e.type === 'launch' || e.type === 'down')) setTimeout(() => themeFor(), 50);
    if (ev.some((e) => e.type === 'takeover' || e.type === 'assimilate' || e.type === 'launch')) save();
}

// ------------------------------------------------------------------ frame loop
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    time += dt;
    handleKeys();
    const running = mode === 'play' && G && !ui.anyScreen() && !cloudOpen;
    if (running && !wasRunning) input.flush();     // the key or tap that closed a menu must not also act (game-078)
    wasRunning = running;
    if (running) {
        handleTaps();
        acc += dt * FAST;
        let n = 0;
        while (acc >= STEP && n < 12 * FAST) {
            if (bot) for (const c of botCommands(G, bot, STEP)) act(G, c);
            step(G, STEP);
            acc -= STEP;
            n++;
        }
        saveT += dt;
        if (saveT > 15) { saveT = 0; save(); cloudUI.autosave(); }
    } else { acc = 0; input.takeTaps(); }
    flushEvents();
    view.frame(mode === 'play' ? G : null, dt, time);
    if (mode === 'play' && G) audio.heartbeat(G.probe.hp / Math.max(1, S(G).maxHp), G.broken > 0);
    if (mode === 'play' && G) ui.frame(G);
}

document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); save(); cloudUI.autosave({ keepalive: true }); return; }
    // back from a hidden tab: the frames that did not run are paid as time away
    if (hiddenAt && mode === 'play' && G) {
        const gap = (Date.now() - hiddenAt) / 1000;
        if (gap >= OFFLINE.minS) payAway(gap);
        else if (gap > CATCHUP) { for (let t = 0; t < gap; t += 0.1) step(G, 0.1); flushEvents(); }
    }
    hiddenAt = 0;
    last = performance.now();
});
window.addEventListener('pagehide', () => { save(); cloudUI.autosave({ keepalive: true }); });

requestAnimationFrame((t) => { last = t; frame(t); });

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    window.__sf = {
        get G() { return G; },
        get mode() { return mode; },
        seen, view, ui, audio, input,
        start(seed = 1) { startGame(newGame(seed), true); return G; },
        autoplay(on = true, skill = 1) { bot = on ? makeBot({ skill }) : null; },
        /** Run the sim ahead synchronously with the bot shopping; events reach the view as usual. */
        ff(sec, skill = 1, dt = 0.1) {
            const b = makeBot({ skill });
            for (let t = 0; t < sec; t += dt) { for (const c of botCommands(G, b, dt)) act(G, c); step(G, dt); if (G.events.length > 400) G.events.splice(0, G.events.length - 50); }
            flushEvents();
        },
        cmd: (c) => command(c),
        away: (sec) => payAway(sec),
        save, hasSave,
        bossFor: (w) => bossFor(G, w),
    };
}
