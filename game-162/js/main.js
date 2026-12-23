// SAGEBOUND — entry point. Boots the view, the audio and the UI, sizes the stage, runs the frame loop, routes every
// command through the sim's act() and hands the events it emits to the view, the audio and the UI.
//
// The game is turn-based: nothing advances on its own except the view's animations, so there is no fixed step here.
// ?debug=1 exposes window.__sb for the dev/ harnesses (see dev/README.md).

import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { SAVE_KEY, VERSION } from './config.js';
import { View, W, BASE_H } from './view/view.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui/ui.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave } from './save.js';
import { newGame, act as simAct, mode, serialize } from './sim/game.js';
import { makeBot, botCommand } from './sim/bot.js';
import { DUNGEONS, TOWNS } from './sim/data/regions.js';
import { sagesFreed } from './sim/core.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';

const settings = loadSettings();
const audio = new Audio();
audio.setVolumes(settings.sfx, settings.music, settings.voice);
const input = new Input();
const canvas = document.getElementById('view');
const view = new View(canvas);
view.speed = +settings.speed || 1;
view.onBeat = (e) => audio.onBattleBeat(e);

let G = null;                // null on the title screen
let bot = null;              // the autoplayer (debug only)
const seen = {};             // a count of every sim event drained, for the tests
let victoryT = 0;            // let the victory sting finish before the next track

// ------------------------------------------------------------------ commands
/** Every change to the game goes through here: the sim acts, then everyone hears what happened. */
function act(cmd) {
    if (!G) return 'none';
    const r = simAct(G, cmd);
    drain();
    return r;
}
function drain() {
    if (!G || !G.events.length) return;
    const ev = G.events;
    G.events = [];
    let save = false;
    for (const e of ev) {
        seen[e.type] = (seen[e.type] || 0) + 1;
        if (e.type === 'save') save = true;
        if (e.type === 'bend' && (e.how === 'win' || e.how === 'escaped')) victoryT = 3.2;
    }
    view.onEvents(G, ev);
    audio.onEvents(G, ev);
    ui.onEvents(ev);
    if (save) { saveGame(G); cloudUI.autosave(); }
}

const ui = new UI({
    view, audio, input, act, settings,
    getG: () => G,
    onSettings: (s, what) => {
        if (what === 'delete') { clearSave(); refreshTitle(); ui.toast('Saved game deleted.'); return; }
        saveSettings(s);
        audio.setVolumes(s.sfx, s.music, s.voice);
        view.speed = +s.speed || 1;
        updateTouch();
        layout();
    },
    onQuit: () => { if (G) saveGame(G); cloudUI.autosave({ force: true }); toTitle(); },
});

// ------------------------------------------------------------------ title
const titleEl = document.getElementById('title');
const hud = document.getElementById('hud');
function refreshTitle() {
    document.getElementById('btn-continue').hidden = !hasSave();
    document.getElementById('version').textContent = `v${VERSION}`;
}
function toTitle() {
    G = null;
    bot = null;
    ui.sheets.close();
    ui.show(null);
    ui.clearLog();
    hud.hidden = true;
    titleEl.hidden = false;
    ui.stack = ['title'];
    refreshTitle();
    ui.focusFirst(titleEl);
    audio.hush();
    audio.play('title');
}
function begin(g) {
    G = g;
    view.skip();
    view.initBattle(G);
    input.flush();
    document.activeElement?.blur?.();
    titleEl.hidden = true;
    ui.stack = ui.stack.filter((s) => s !== 'title');
    hud.hidden = false;
    ui.sig = '';
    drain();
    if (G.battle) view.initBattle(G);
}
function newRun(seed) { begin(newGame(seed ?? ((Date.now() ^ (performance.now() * 1000)) >>> 0))); }
titleEl.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    audio.init();
    audio.blip('ok');
    switch (b.dataset.act) {
        case 'continue': {
            const g = loadGame();
            if (g) begin(g); else { ui.toast('That save could not be read.'); refreshTitle(); }
            break;
        }
        case 'new':
            if (hasSave() && !window.confirm('Start a new journey? Your saved game will be replaced when the new one first saves.')) return;
            newRun();
            break;
        case 'howto': ui.openScreen('howto'); break;
        case 'cloud': cloudUI.open(); break;
        case 'settings': ui.openScreen('settings'); break;
        default: break;
    }
});

// ------------------------------------------------------------------ touch deck
const touchEl = document.getElementById('touch');
function updateTouch() {
    const on = settings.touch === 'on' || (settings.touch === 'auto' && (input.lastDevice === 'touch' || matchMedia('(pointer: coarse)').matches));
    touchEl.hidden = !on;
    document.body.classList.toggle('touch', on);
    layout();
}
input.onTouch = updateTouch;
const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const DIR_KEY = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
for (const b of document.querySelectorAll('.dbtn')) {
    const d = b.dataset.dir;
    b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        audio.init();
        ui.padDir = DIRS[d];
        input.queue.push({ key: DIR_KEY[d], pad: true });
        try { b.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
    });
    const up = () => { if (ui.padDir === DIRS[d]) ui.padDir = null; };
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, up);
}
input.bindButton(document.getElementById('btn-a'), () => { audio.init(); if (G) ui.pressA(); });
input.bindButton(document.getElementById('btn-b'), () => { audio.init(); if (G) ui.pressB(); });
// the first gesture unlocks sound
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => audio.init(), { capture: true });

// ------------------------------------------------------------------ layout
const stage = document.getElementById('stage');
/**
 * A phone on its side (a short landscape screen) has no room to lay a window over the picture: it would hide the
 * battle and the touch deck would sit on top of it. While a window is up there (a battle, the map, an outpost, words),
 * the picture moves left and the window takes a column of its own on the right; every choice in it can be tapped,
 * so the touch deck steps aside. Walking about in Hearthmere or a dungeon keeps the whole picture and the d-pad.
 */
// 1.0.7: the map (Hearthmere, a dungeon, the world map) is drawn closer on a phone, so its people and paths are
// big enough to see; the camera follows the hero. Automatic is 1.5× on a picture under 700 px wide, else 1×.
const ZOOMS = [1, 1.5, 2];
function zoomFor(w) {
    const z = +settings.zoom;
    if (ZOOMS.includes(z)) return z;
    return w < 700 ? 1.5 : 1;
}
const zoomBtn = document.getElementById('btn-zoom');
zoomBtn.addEventListener('click', () => {
    audio.init();
    const next = ZOOMS[(ZOOMS.indexOf(view.zoom) + 1) % ZOOMS.length];
    settings.zoom = String(next);
    saveSettings(settings);
    view.zoom = next;
    zoomBtn.blur();
});
const mapBtn = document.getElementById('btn-map');
mapBtn.addEventListener('click', () => { audio.init(); ui.toggleMap(); mapBtn.blur(); });
/** The zoom button shows where there is a map to zoom: Hearthmere's streets, a dungeon, the world map. */
function updateZoomBtn() {
    const m = G ? mode(G) : 'title';
    const on = !!G && !G.battle && (m === 'dungeon' || m === 'world' || (m === 'town' && G.loc.town === 'hearthmere'));
    if (zoomBtn.hidden === on) zoomBtn.hidden = !on;
    hud.classList.toggle('zoomable', on);
    const dun = on && m === 'dungeon';
    if (mapBtn.hidden === dun) mapBtn.hidden = !dun;
    hud.classList.toggle('mappable', dun);
    if (!dun && view.bigMap && m !== 'battle') view.bigMap = false;
    // 1.0.8: on a tall screen, a window of choices (a battle, the world map, an outpost, a question) is all taps:
    // the d-pad and A/B step aside so the window has the whole height under the picture. The title has no deck either.
    const nodeck = !G || m === 'battle' || m === 'world' || m === 'prompt' || (m === 'town' && G.loc.town !== 'hearthmere');
    if (document.body.classList.contains('nodeck') !== nodeck) document.body.classList.toggle('nodeck', nodeck);
    if (document.body.classList.contains('attitle') === !!G) document.body.classList.toggle('attitle', !G);
    mapBtn.classList.toggle('on', view.bigMap);
    mapBtn.setAttribute('aria-pressed', String(view.bigMap));
    const label = `${view.zoom}×`;
    if (zoomBtn.textContent !== label) { zoomBtn.textContent = label; zoomBtn.setAttribute('aria-label', `Map zoom ${label}. Tap for ${ZOOMS[(ZOOMS.indexOf(view.zoom) + 1) % ZOOMS.length]}×.`); }
}

let side = false, room = 0;
/** Scenes told over a wide painting: they keep the 16:9 picture. */
const WIDE_SCENES = ['prologue', 'ending', 'starwell_clear'];
/**
 * 1.1.0: on a phone held upright the picture grows downward (a taller field, not a bigger one) into the space the window
 * under it does not need. Returns how many px that window wants here, the d-pad included; 0: keep the picture 16:9.
 */
function dockRoom() {
    if (!G || !document.body.classList.contains('portrait')) return 0;
    const m = mode(G);
    if (m === 'scene' && WIDE_SCENES.includes(G.sceneQ[0])) return 0;
    if (G.battle) return 400;
    if (G.loc.at === 'world' && !G.dun) return 440;
    if (!G.dun && G.loc.town !== 'hearthmere') return 505;
    return 375 - (4 - G.party.length) * 47 + (touchEl.hidden ? 0 : 154);
}
function wantSide() {
    if (!G || !document.body.classList.contains('landscape')) return false;
    const m = mode(G);
    // 1.1.0: on a computer or tablet a battle, the world map and an outpost get the column too: the window over the
    // picture hid the front row of the fight and half the map. Words and questions still lie over the picture.
    if (!document.body.classList.contains('short')) return !!G.battle || (!G.dun && m !== 'scene' && (G.loc.at === 'world' || (G.loc.at === 'town' && G.loc.town !== 'hearthmere')));
    // a villager's words come and go while walking: they keep the walking layout (the window sits between the d-pad and A/B)
    return !(m === 'dungeon' || (m === 'town' && G.loc.town === 'hearthmere') || m === 'talk' || m === 'shop' || m === 'create');
}
function layout() {
    const vv = window.visualViewport;
    const vw = Math.round(vv ? vv.width : window.innerWidth);
    const vh = Math.round(vv ? vv.height : window.innerHeight);
    const land = vw / vh > 1.25;
    document.body.classList.toggle('landscape', land);
    document.body.classList.toggle('portrait', !land);
    document.body.classList.toggle('short', land && vh < 560);
    side = wantSide();
    room = dockRoom();
    document.body.classList.toggle('side', side);
    const col = side ? Math.round(Math.min(380, Math.max(260, vw * 0.4))) : 0;
    let w, h;
    if (land) {
        const k = Math.min((vw - col) / W, vh / BASE_H);
        w = Math.floor(W * k); h = Math.floor(BASE_H * k);
        // beside a column the picture may use the whole height
        if (side && w >= vw - col - 1) h = Math.round(Math.min(vh, w * 0.9));
        view.setTall(W * h / w);
    } else {
        w = vw; h = Math.round(vw * BASE_H / W);
        // leave the dock room for a few rows of choices
        const maxH = Math.max(140, vh - 230);
        if (h > maxH) { h = maxH; w = Math.round(h * W / BASE_H); }
        const spare = room ? vh - h - room : 0;
        if (spare > 8 && w === vw) h += Math.round(Math.min(spare, vw * (G?.battle ? 0.4 : 0.7)));
        view.setTall(W * h / w);
    }
    stage.style.width = `${w}px`;
    stage.style.height = `${h}px`;
    view.resize(w, h);
    view.zoom = zoomFor(w);
    // a narrow picture (a phone, or one beside a window) puts the place name under ← Games, clear of the gold
    document.body.classList.toggle('narrowstage', w < 600);
    document.getElementById('dock').style.width = side ? `${col}px` : land ? `${Math.min(w, vw)}px` : '';
    document.documentElement.style.setProperty('--stage-h', `${h}px`);
    document.documentElement.style.setProperty('--stage-w', `${w}px`);
}
window.addEventListener('resize', layout);
window.visualViewport?.addEventListener('resize', layout);
layout();

// ------------------------------------------------------------------ music
function musicFor() {
    if (!G) return 'title';
    if (G.battle) return G.battle.music || 'battle';
    if (victoryT > 0) return 'victory';
    if (G.flags?.ending && mode(G) === 'scene' && G.sceneQ[0] === 'ending') return 'sage';
    if (G.prompt?.kind === 'sanctum' || G.prompt?.kind === 'sage') return 'sage';
    if (G.dun) return DUNGEONS[G.dun.d]?.music || 'forest';
    if (G.loc.at === 'world') return 'world';
    if (G.loc.at === 'town') return TOWNS[G.loc.town]?.music || 'town';
    return 'world';
}

// ------------------------------------------------------------------ the loop
let last = performance.now();
function frame(now) {
    // ask for the next frame first: one bad frame must never stop the game for good
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (victoryT > 0 && !(G?.battle)) victoryT -= dt;
    if (G && bot) runBot();
    if (G) ui.frame(dt);
    else ui.keys();
    if (wantSide() !== side || dockRoom() !== room) layout();
    updateZoomBtn();
    updateWhere();
    view.update(dt);
    view.draw(G, { title: !G, bell: G ? sagesFreed(G) > 0 : false });
    audio.play(musicFor());
}

/** The place name hides in a battle (its caption takes the top line) and over the big map. */
const whereEl = document.getElementById('hud-where');
function updateWhere() {
    whereEl.hidden = !!G?.battle || (view.bigMap && !!G?.dun);    // the battle's caption takes the top line; the big map has the whole picture
}

function runBot() {
    if (view.busy() || ui.sheets.open) { if (view.busy()) view.skip(); return; }
    for (let i = 0; i < bot.per; i++) {
        const cmd = botCommand(G, bot.state, act);
        if (!cmd) break;
        act(cmd);
        if (G.battle || view.busy()) break;
    }
}

// ------------------------------------------------------------------ background
document.addEventListener('visibilitychange', () => { if (document.hidden && G) saveGame(G); });
window.addEventListener('pagehide', () => { if (G) saveGame(G); });

const cloudUI = setupCloudSave({
    game: 'game-162', keys: SAVE_KEY, version: VERSION,
    summary: (s) => `Day ${s.data.day} · ${s.data.gold} G`,
    flush: () => { if (G) saveGame(G); },
});
if (cloudUI.available) ui.onCloud = cloudUI.open;

// ------------------------------------------------------------------ debug hooks
if (DEBUG) {
    window.__sb = {
        get G() { return G; },
        get mode() { return G ? mode(G) : 'title'; },
        seen,
        view, ui, audio,
        start(seed = 1) { newRun(seed); return true; },
        load() { const g = loadGame(); if (g) begin(g); return !!g; },
        act(cmd) { return act(cmd); },
        autoplay(on = true, per = 4) { bot = on && G ? { state: makeBot(), per } : null; return !!bot; },
        skip() { view.skip(); },
        serialize() { return G ? serialize(G) : null; },
        title() { toTitle(); },
    };
}

refreshTitle();
ui.stack = ['title'];
ui.focusFirst(titleEl);
updateTouch();
audio.play('title');
requestAnimationFrame(frame);
