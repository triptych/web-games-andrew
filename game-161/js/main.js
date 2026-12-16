// Little Caldera — entry point. Boots the view, runs the sim at a fixed step, routes input and
// events, and moves between the title, play, pause and the end.
//
// ?debug=1 exposes window.__lc for the dev/ harnesses; &fast=N runs N× simulation per frame.

import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { SAVE_KEY, META_KEY, VERSION, STEP, MAX_FRAME, SIZES } from './config.js';
import { View } from './view/view.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave, loadMeta, saveMeta, clearMeta } from './save.js';
import { newGame, step, act, check, updateMeta, sandboxStock, suggest } from './sim/game.js';
import { makeBot, botAct } from './sim/bot.js';
import { TOOLS, GODS, RIVAL_INFO } from './sim/data.js';
import { CHAPTERS, currentQuest } from './sim/quests.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(40, +(params.get('fast') || 1))) : 1;
const $ = (id) => document.getElementById(id);

const settings = loadSettings();
let meta = loadMeta();
const audio = new Audio();
audio.setVolumes(settings.sfx, settings.music, settings.voice);
const input = new Input();
const view = new View($('view'));
view.calm = !!settings.calm || !!window.A11Y?.reducedMotion;
const ui = new UI({
    audio, settings,
    onSettings: (s) => { saveSettings(s); audio.setVolumes(s.sfx, s.music, s.voice); view.calm = !!s.calm || !!window.A11Y?.reducedMotion; updateTouch(); },
    onDeleteSave: () => { clearSave(); refreshTitle(); },
    onResetMeta: () => { clearMeta(); meta = null; refreshTitle(); },
});

/** The title screen shows a small living island: a bot plays ten days of a seeded game. */
function demoIsland() {
    const g = newGame(11, { size: SIZES.small });
    const bot = makeBot({ seed: 11 });
    for (let t = 0; t < 24 * 9; t++) { if (t % 2 === 0) botAct(g, bot); step(g, {}, 1); }
    g.q = null;                       // the title island has no story, so it earns no achievements
    g.events.length = 0; g.pending.length = 0;
    g.bombs.length = 0;
    return g;
}

let G = demoIsland();
let mode = 'title';          // title | play | over
let tool = 'look';
let speed = 1;
let acc = 0, time = 0, last = performance.now(), saveT = 0, bot = null, lastBotTick = -1, wasRunning = false;
const seen = {};             // a count of every sim event drained, for the tests
view.attract = true;
view.reset(G);

// ------------------------------------------------------------------ menus
function refreshTitle() { $('btn-continue').hidden = !hasSave(); }
refreshTitle();
ui.openScreen('title');
audio.setTheme('island');

const unlock = () => audio.init();
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true });

const seedNow = () => (Date.now() % 1e9) | 0;
$('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const act_ = b.dataset.act;
    if (act_ === 'cloud') { cloudUI.open(); return; }
    if (act_ === 'new') startGame(newGame(seedNow(), { size: SIZES.medium }), true);
    else if (act_ === 'continue') {
        const g = loadGame();
        if (g) startGame(g, false); else ui.toast('That save could not be read.');
    } else if (act_ === 'sandbox') ui.openSandbox(meta, sandboxStock(meta));
    else ui.openScreen(act_);
});
$('pause-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'resume') ui.closeScreen('pause');
    else if (a === 'cloud') cloudUI.open();
    else if (a === 'quit') { saveGame(G); cloudUI.autosave({ force: true }); toTitle(); }
    else ui.openScreen(a);
});
$('sb-start').addEventListener('click', () => {
    audio.ui('click');
    const c = ui.sandboxChoice();
    startGame(newGame(c.seed, { sandbox: true, rival: c.rival, size: SIZES[c.size], tools: meta?.tools, known: meta?.known, stock: sandboxStock(meta) }), true);
});
$('btn-pause').addEventListener('click', () => pause());
$('btn-gods').addEventListener('click', () => openGods());
$('btn-speed').addEventListener('click', () => cycleSpeed());
$('btn-quests').addEventListener('click', () => openJournal());
$('quest').addEventListener('click', () => openJournal());
$('over-again').addEventListener('click', () => { audio.ui('click'); startGame(newGame(seedNow(), { size: SIZES.medium }), true); });
$('over-home').addEventListener('click', () => { audio.ui('click'); toTitle(); });
$('over-sandbox').addEventListener('click', () => { audio.ui('click'); ui.closeScreen('over'); toTitle(); ui.openSandbox(meta, sandboxStock(meta)); });
$('talk-next').addEventListener('click', () => ui.talkNext?.());
$('cam-left').addEventListener('click', () => { view.cam.yaw -= 0.4; });
$('cam-right').addEventListener('click', () => { view.cam.yaw += 0.4; });
$('cam-in').addEventListener('click', () => view.zoom(0.8));
$('cam-out').addEventListener('click', () => view.zoom(1.25));

function startGame(g, isNew) {
    G = g;
    ui.closeAll();
    document.activeElement?.blur?.();
    view.attract = false;
    view.reset(G);
    mode = 'play';
    acc = 0; speed = 1; bot = bot ? makeBot({ seed: G.seed }) : null;
    $('btn-speed').textContent = '1×';
    input.flush();
    ui.showHud(true);
    updateTouch();
    if (isNew) { tool = 'raise'; if (G.sandbox) ui.toast('Sandbox island: take your time.'); }
    syncTools();
    ui.hud(G);
    audio.setTheme('island');
    saveGame(G);
}

function toTitle() {
    ui.closeAll();
    mode = 'title';
    ui.showHud(false);
    G = demoIsland();
    view.attract = true;
    view.reset(G);
    tool = 'look';
    refreshTitle();
    ui.openScreen('title');
    audio.setTheme('island');
}

function pause() {
    if (mode !== 'play' || ui.anyScreen()) return;
    audio.ui('open');
    saveGame(G);
    ui.openScreen('pause');
}

function openGods() {
    if (mode !== 'play' || ui.anyScreen()) return;
    audio.ui('open');
    ui.renderGods(G);
    ui.openScreen('gods');
}
function openJournal() {
    if (mode !== 'play' || ui.anyScreen()) return;
    audio.ui('open');
    ui.openJournal(G, meta);
}
ui.godsHandler = (cmd) => {
    const r = act(G, cmd);
    if (!r.ok) ui.toast(r.why, 'bad');
    flushEvents();
    ui.renderGods(G);
    ui.hud(G);
};

function cycleSpeed() {
    speed = speed === 1 ? 2 : speed === 2 ? 4 : 1;
    $('btn-speed').textContent = speed + '×';
}

function updateTouch() {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    ui.setTouch(settings.touch === 'on' || (settings.touch === 'auto' && (coarse || input.lastDevice === 'touch')));
}
input.onTouch = updateTouch;

// ------------------------------------------------------------------ tools and the world
function toolList() { return ui.buildToolbar(G, tool, selectTool); }
function syncTools() { ui.toolSig = ''; toolList(); describeTool(); }
function selectTool(k) {
    if (!G.tools.includes(k)) return;
    tool = k;
    audio.ui('click');
    syncTools();
    view.setHover(null);
}
function describeTool() {
    const t = TOOLS[tool];
    const cost = Object.entries(t.cost).map(([r, v]) => `${r} ${v}`).join(', ');
    ui.tip(tool === 'strike' ? 'Strike: hurl lava at Ashmaw (tap anywhere)' : `${t.icon} ${t.label}${cost ? ' (' + cost + ')' : ''}: ${t.tip}`);
}
const cmdFor = (k, tile) => {
    const t = TOOLS[k];
    if (t.kind === 'terra') return { t: 'terra', k, x: tile.x, y: tile.y };
    if (t.kind === 'build') return { t: 'build', k, x: tile.x, y: tile.y };
    if (k === 'clear') return { t: 'clear', x: tile.x, y: tile.y };
    if (k === 'strike') return { t: 'strike' };
    return null;
};
const NAMES = ['Sea', 'Beach', 'Meadow', 'Grove', 'Rock', 'Lava crater', 'Ash', 'River'];

function useTool(tile) {
    if (tool === 'look') {
        const i = tile.y * G.n + tile.x, b = G.b.find((q) => q.id === G.bt[i]);
        const near = G.rivalAt && Math.hypot(tile.x - G.rivalAt.x, tile.y - G.rivalAt.y) <= 3.6;
        ui.toast(near ? "Ashmaw's rock" : `${NAMES[G.t[i]]}${G.t[i] !== 0 ? ' · height ' + G.h[i] : ''}${b ? ' · ' + TOOLS[b.k].label : ''}`);
        return { ok: true };
    }
    const cmd = cmdFor(tool, tile);
    const r = act(G, cmd);
    if (!r.ok) { ui.tip(r.why, true); setTimeout(describeTool, 2200); audio.sfx('close'); }
    return r;
}
function tap(cx, cy) {
    if (mode !== 'play' || ui.anyScreen()) return;
    const tile = view.pick(cx, cy);
    if (!tile) return;
    useTool(tile);
    flushEvents();
    ui.hud(G);
}
function hover(cx, cy) {
    if (mode !== 'play' || ui.anyScreen() || cx < 0) { view.setHover(null); return; }
    const tile = view.pick(cx, cy);
    if (!tile || tool === 'look' || tool === 'strike') { view.setHover(tile && tool === 'look' ? tile : null, true); return; }
    const why = check(G, cmdFor(tool, tile));
    view.setHover(tile, !why);
    if (why) ui.tip(why, true); else describeTool();
}
input.bindWorld($('view'), {
    tap, hover,
    pan: (dx, dy) => { if (mode === 'play' && !ui.anyScreen()) view.pan(dx, dy); },
    zoom: (f) => { if (mode !== 'title') view.zoom(f); },
});

// ------------------------------------------------------------------ input routing
function handlePresses() {
    const press = input.next();               // one per frame: presses never merge
    if (!press) return;
    const key = press.key;
    if (ui.anyScreen()) {
        if (key === 'ArrowDown') ui.moveFocus(1);
        else if (key === 'ArrowUp') ui.moveFocus(-1);
        else if ((key === 'Escape' || key === 'KeyP') && ui.top() !== 'title' && ui.top() !== 'over' && ui.top() !== 'talk') { audio.ui('close'); ui.closeTop(); }
        else if (key === 'Enter' && press.pad) document.activeElement?.click?.();
        return;
    }
    if (mode !== 'play') return;
    if (key === 'Escape' || key === 'KeyP') pause();
    else if (key === 'KeyG') openGods();
    else if (key === 'Space') cycleSpeed();
    else if (/^Digit[1-9]$/.test(key)) { const k = toolList()[+key.slice(5) - 1]; if (k) selectTool(k); }
}

// ------------------------------------------------------------------ events
const metaKeep = () => { meta = updateMeta(meta, G); saveMeta(meta); };
function flushEvents() {
    if (!G.events.length) return;
    const ev = G.events.splice(0);
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    view.onEvents(G, ev);
    audio.onEvents(G, ev);
    if (mode === 'play') ui.onEvents(G, ev);
    if (ev.some((e) => e.type === 'unlock' || e.type === 'meet')) { metaKeep(); syncTools(); }
    else if (ev.some((e) => e.type === 'quest' || e.type === 'chapter') && mode === 'play') metaKeep();   // achievements are kept the moment they are earned
    if (ev.some((e) => e.type === 'rumble') && mode === 'play') pendingRival.push({ pages: [RIVAL_INFO.lines.warn[0], RIVAL_INFO.lines.warn[1]], key: 'warn' });
    if (ev.some((e) => e.type === 'warn' && e.big) && mode === 'play') pendingRival.push({ pages: [RIVAL_INFO.lines.big], key: 'big' });
    const over = ev.find((e) => e.type === 'over');
    if (over && mode === 'play') endGame();
}
const pendingRival = [];

function endGame() {
    mode = 'over';
    const before = new Set(meta?.tools || []);
    metaKeep();
    clearSave();
    const fresh = G.tools.filter((k) => !before.has(k) && !['look', 'raise', 'lift', 'sow', 'hut', 'farm', 'lodge', 'clear'].includes(k));
    ui.showHud(false);
    const line = G.over.kind === 'rival' ? RIVAL_INFO.lines.defeat : G.over.kind === 'peace' ? RIVAL_INFO.lines.peace : null;
    const show = () => { ui.showOver(G, fresh); audio.setTheme('island'); };
    if (line) ui.openTalk({ who: 'rival', pages: [line], voiceKey: G.over.kind === 'rival' ? 'defeat' : 'peace', done: show });
    else show();
}

/** Dialogue waiting in the sim (a god arrived, a wish came true), shown when nothing else is open. */
function talkNext() {
    if (mode !== 'play' || ui.anyScreen()) return;
    if (pendingRival.length) {
        const r = pendingRival.shift();
        ui.openTalk({ who: 'rival', pages: r.pages, voiceKey: r.key });
        return;
    }
    const p = G.pending[0];
    if (!p) return;
    act(G, { t: 'ack' });
    const g = GODS[p.god];       // undefined for story
    if (p.kind === 'story') {
        const s = CHAPTERS[p.ch][p.part];
        if (s) ui.openTalk({ who: s.who, pages: s.pages, voiceKey: null });
    } else if (p.kind === 'meet') ui.openTalk({ who: p.god, pages: g.lines.meet, voiceKey: 'meet', done: () => { ui.toast(`${g.emoji} ${g.name} can be found under the 🌤️ button`); } });
    else if (p.kind === 'wish') ui.openTalk({ who: p.god, pages: [g.lines.wish], voiceKey: 'wish' });
    else if (p.kind === 'deal') ui.openTalk({ who: p.god, pages: [g.lines.deal], voiceKey: 'deal' });
    else if (p.kind === 'lapse') ui.openTalk({ who: p.god, pages: [g.lines.lapse] });
}

/** The tutorial marker: where the current quest's tool would work, found once per game second. */
let hintKey = '', hintTile = null;
function updateHint() {
    const q = G.q && !G.over ? currentQuest(G) : null;
    const want = q?.hint?.tool && tool === q.hint.tool && !ui.anyScreen() ? q.hint.tool : null;
    const key = want ? `${want}|${G.ticks}|${G.ver}|${G.q.n}` : '';
    if (key === hintKey) return;
    hintKey = key;
    hintTile = want ? suggest(G, want) : null;
    view.setHint(hintTile);
}

// ------------------------------------------------------------------ frame loop
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    time += dt;
    handlePresses();

    const running = mode === 'play' && !ui.anyScreen();
    if (running && !wasRunning) input.flush();
    wasRunning = running;
    if (mode === 'play') {
        const cam = input.camera();
        if (!ui.anyScreen()) { view.move(cam.x, cam.y, dt); view.turn(cam.turn, dt); if (cam.zoom) view.zoom(1 + cam.zoom * dt * 1.2); }
    }
    if (running) {
        acc += dt * FAST * speed;
        let n = 0;
        while (acc >= STEP && n < 40 * FAST && !G.over) {
            if (bot && G.ticks !== lastBotTick) { lastBotTick = G.ticks; if (G.ticks % 2 === 0) botAct(G, bot); }
            step(G, {}, STEP);
            acc -= STEP;
            n++;
        }
        saveT += dt;
        if (saveT > 20) { saveT = 0; saveGame(G); cloudUI.autosave(); }
    } else acc = 0;
    flushEvents();
    if (mode === 'play') {
        talkNext();
        ui.hud(G);
        updateHint();
        audio.setTheme(G.bombs.length > 0 ? 'rival' : 'island');
    } else if (mode === 'title') G.events.length = 0;
    view.frame(G, dt, time);
}

document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('pagehide', () => { if (mode === 'play') saveGame(G); });

const cloudUI = setupCloudSave({
    game: 'game-161', keys: [SAVE_KEY, META_KEY], version: VERSION,
    summary: (s) => `Day ${Math.max(1, s.data.day)}`,
    flush: () => { if (mode === 'play' && G) saveGame(G); },
});

requestAnimationFrame((t) => { last = t; frame(t); });

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    window.__lc = {
        get G() { return G; },
        get mode() { return mode; },
        get tool() { return tool; },
        get meta() { return meta; },
        seen, view, ui, audio, input,
        start(seed = 1, opts = {}) { startGame(newGame(seed, { size: SIZES.medium, ...opts }), true); return G; },
        autoplay(on = true) { bot = on ? makeBot({ seed: G.seed }) : null; },
        /** Run the sim ahead synchronously with the bot playing; the interesting events reach the UI as usual. */
        ff(sec) {
            const b = makeBot({ seed: G.seed });
            for (let t = 0; t < sec && !G.over; t++) { if (t % 2 === 0) botAct(G, b); step(G, {}, 1); }
            G.events = G.events.filter((e) => ['over', 'unlock', 'meet', 'wish'].includes(e.type));
            flushEvents();
        },
        /** A command as the UI sends it. */
        act(cmd) { const r = act(G, cmd); flushEvents(); ui.hud(G); return r; },
        select: selectTool,
        /** A click on a tile, by real pointer events at its screen position. */
        tileXY(x, y) { return view.tileToClient(x, y); },
        tap, save: () => saveGame(G), hasSave,
        get hint() { return hintTile; },
        openJournal,
    };
}
