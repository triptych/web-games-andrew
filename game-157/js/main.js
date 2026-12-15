// EBBTIDE — entry point. Boots the stage, the road and the battle diorama, routes input to the DOM layer, sends
// the player's commands to the simulation (act), drains its events to the views, the sound and the UI, and keeps
// the presentation honest: no command is taken while a walk, a transition or a battle animation is still playing.
//
// ?debug=1 exposes window.__eb for the dev/ harnesses; &q=low starts with graphics on low; &fast=N speeds animation.

import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { SAVE_KEY, VERSION } from './config.js';
import { Stage } from './view/stage.js';
import { Models } from './view/models.js';
import { World } from './view/world.js';
import { BattleView } from './view/battle.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui/ui.js';
import { Dialogue } from './ui/dialogue.js';
import { BattleUI } from './ui/battleui.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave } from './save.js';
import { newGame, act, sceneView, NODE } from './sim/game.js';
import { makeBot, botCommand } from './sim/bot.js';
import { CHAPTERS } from './sim/data/world.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(20, +(params.get('fast') || 1))) : 1;
const $ = (id) => document.getElementById(id);

const settings = loadSettings();
if (params.get('q') === 'low') settings.gfx = 'low';
const audio = new Audio();
audio.setVolumes({ music: settings.music, sfx: settings.sfx, voice: settings.voice });
const input = new Input();
const stage = new Stage($('view'), { quality: settings.gfx });
const models = new Models();
const world = new World(models);
const popups = [];
const battleView = new BattleView(models, {
    onPopup: (text, pos, cls) => popups.push({ text, pos, cls, at: performance.now() }),
    onSound: (what, e) => audio.battle(what, e),
});
battleView.pulse = (a, c) => stage.pulse(a, c);
stage.cameras = [world.camera, battleView.camera];
stage.onResize = (w, h) => { battleView.viewH = h; };
battleView.viewH = stage.h;

let G = null;
let mode = 'title';            // title | play
let gate = 0;                  // seconds of presentation still to play before commands are taken
let walking = false;
let showing = 'world';         // which scene the stage is drawing
let switching = false;
let bot = null;
let lastSceneKey = null;
let campContext = false;
let fadeTimer = 0;
let botWait = 0;
const seen = {};

const ui = new UI({
    audio, settings, send,
    onSettings: (s) => { saveSettings(s); audio.setVolumes(s); stage.setQuality(s.gfx); },
    onDeleteSave: () => { clearSave(); refreshTitle(); },
});
ui.onCreditsDone = () => { clearSave(); toTitle(); };
const dialogue = new Dialogue({ audio, settings, send });
const battleUI = new BattleUI({ audio, send, view: battleView });
battleView.banner = (name, side) => {
    const b = $('action-banner');
    b.textContent = name;
    b.classList.toggle('foe', side === 'foe');
    b.classList.add('on');
    clearTimeout(b._t);
    b._t = setTimeout(() => b.classList.remove('on'), 900 / FAST);
};

// ------------------------------------------------------------------ boot
stage.show(world.scene, world.camera);
world.sync({ ch: 0, node: 'p_throne', mode: 'title', cleared: {}, visited: {}, villages: {}, joined: [], level: 99, party: {} }, true);
const loading = $('loading');
loading.textContent = 'Painting the figurines…';
models.load('assets/models/').then((st) => {
    loading.textContent = st.failed ? `${st.loaded} of ${st.total} figurines (the rest are carved stand-ins)` : '';
    if (G) { world.party = []; world.sync(G, true); if (G.battle) battleView.build(G); }
});
function refreshTitle() { $('btn-continue').hidden = !hasSave(); }
refreshTitle();
ui.openScreen('title');
audio.music('title');

const unlock = () => { audio.init(); audio.music(desiredMusic()); };
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true });

$('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui();
    const a = b.dataset.act;
    if (a === 'cloud') { cloudUI.open(); return; }
    if (a === 'new') startGame(newGame((Date.now() % 1e9) | 0));
    else if (a === 'continue') { const g = loadGame(); if (g) startGame(g); else ui.toast('That journey could not be read.'); }
    else ui.openScreen(a);
});
$('pause-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui();
    const a = b.dataset.act;
    if (a === 'resume') ui.closeScreen('pause');
    else if (a === 'cloud') cloudUI.open();
    else if (a === 'quit') { if (G) saveGame(G); cloudUI.autosave({ force: true }); toTitle(); }
    else ui.openScreen(a);
});
$('btn-pause').addEventListener('click', () => pause());
$('btn-journal').addEventListener('click', () => { audio.ui(); ui.G = G; ui.openScreen('journal'); });

function startGame(g) {
    G = g;
    ui.G = G;
    for (const id of [...ui.stack]) ui.closeScreen(id);
    document.activeElement?.blur?.();
    mode = 'play';
    gate = 0.4;
    input.flush();
    world.party = [];
    world.sync(G, true);
    world.place(G.node);
    showing = '';
    present(true);
    saveGame(G);
}

function toTitle() {
    for (const id of [...ui.stack]) ui.closeScreen(id);
    mode = 'title';
    G = null;
    ui.G = null;
    dialogue.hide();
    battleUI.hide();
    $('hud').hidden = true;
    $('backdrop').classList.remove('on');
    $('cg').classList.remove('on');
    stage.show(world.scene, world.camera);
    showing = 'world';
    refreshTitle();
    ui.openScreen('title');
    audio.music('title');
    audio.ambience(null);
}

function pause() {
    if (mode !== 'play' || ui.top() === 'pause' || ui.top() === 'credits') return;
    audio.ui('open');
    if (G) saveGame(G);
    ui.openScreen('pause');
}

// ------------------------------------------------------------------ commands
function busy() {
    return gate > 0 || walking || switching || (G?.battle && (battleView.busy || G.events.length > 0)) || ui.memories.length > 0;
}

function send(cmd) {
    if (!G || mode !== 'play') return 'not playing';
    if (cmd.t !== 'next' && cmd.t !== 'choose' && busy()) return 'busy';
    if ((cmd.t === 'next' || cmd.t === 'choose') && (gate > 0 || walking || switching || ui.memories.length)) return 'busy';
    const from = G.node;
    const err = act(G, cmd);
    if (err) { if (DEBUG) console.warn('[act]', err, cmd); return err; }
    if (cmd.t === 'travel') beginWalk(from, cmd.to);
    if (cmd.t === 'retreat') world.place(G.node);
    if (cmd.t === 'retry') battleView.build(G);
    if (G.mode !== 'battle' || cmd.t !== 'battle') { saveGame(G); cloudUI.autosave(); }
    return null;
}

function beginWalk(from, to) {
    walking = true;
    world.walk(from, to).then(() => { walking = false; });
}

// ------------------------------------------------------------------ input
function routeKey(press) {
    const k = press.key;
    const top = ui.top();
    const active = document.activeElement;
    const onButton = active && (active.tagName === 'BUTTON') && !press.pad;
    if (k === 'Escape' || k === 'KeyX' || k === 'Backspace') {
        if (top && !['title', 'victory', 'defeat', 'ebb', 'memory', 'camp', 'village', 'credits'].includes(top)) { audio.ui('back'); ui.closeTop(); return; }
        if (mode === 'play' && battleUI.back()) return;
        if (mode === 'play' && k !== 'KeyX') pause();
        return;
    }
    if (k === 'KeyJ' && mode === 'play' && !top) { ui.G = G; ui.openScreen('journal'); return; }
    if ((k === 'KeyQ' || k === 'KeyE') && G?.mode === 'battle') { battleUI.setBoost(battleUI.boost + (k === 'KeyE' ? 1 : -1)); return; }
    const dirs = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
    if (dirs[k]) {
        const [dx, dy] = dirs[k];
        const layer = top ? $(top) : !dialogue.el.hidden ? dialogue.el : !$('command').hidden ? $('command') : !$('hud').hidden ? $('travel') : null;
        if (layer) ui.moveFocus(layer, dx, dy);
        return;
    }
    if (k === 'Enter' || k === 'Space' || k === 'KeyZ' || k === 'NumpadEnter') {
        if (press.pad && active && active.tagName === 'BUTTON' && active.offsetWidth) { active.click(); return; }
        if (onButton && k !== 'KeyZ') return;               // the browser clicks it
        if (onButton && k === 'KeyZ') { active.click(); return; }
        if (!dialogue.el.hidden && !top) { dialogue.advance(); return; }
        if (top === 'victory') { $('victory-next').click(); return; }
        if (top === 'memory') { $('memory-next').click(); return; }
    }
}

$('view').addEventListener('pointerdown', (e) => {
    if (mode !== 'play' || !G || ui.anyScreen()) return;
    const r = $('view').getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    if (showing === 'world' && G.mode === 'map' && !busy()) {
        const id = world.nodeAt(x, y, r.width, r.height);
        if (id && id !== G.node && NODE[G.node].links.includes(id)) { audio.ui(); send({ t: 'travel', to: id }); }
    } else if (showing === 'battle') {
        const id = battleView.unitAt(x, y, r.width, r.height);
        if (id) battleUI.pickTarget(id);
    }
});

// ------------------------------------------------------------------ presentation
function desiredMusic() {
    if (mode === 'title' || !G) return 'title';
    if (G.mode === 'end') return 'ending';
    if (G.battle && (G.mode === 'battle' || G.mode === 'defeat' || (G.mode === 'victory' && battleView.busy))) return G.battle.final || G.battle.boss ? 'boss' : 'battle';
    if (ui.memories.length || G.mode === 'ebb') return 'ebb';
    if (G.mode === 'camp' || campContext) return 'camp';
    return G.music || CHAPTERS[G.ch].music;
}

/** Pick which 3D scene to draw, with a short fade when it changes. */
function present(instant = false) {
    const want = G && G.battle && ['battle', 'victory', 'defeat'].includes(G.mode) ? 'battle' : 'world';
    if (want === showing || switching) return;
    if (walking && !instant) return;            // finish the walk first: the world must keep animating until it ends
    const go = () => {
        if (want === 'battle') { if (battleView.battleRef !== G.battle) battleView.build(G); stage.show(battleView.scene, battleView.camera); stage.focus = 0.5; stage.band = 0.16; stage.blur = 2.6; }
        else { stage.show(world.scene, world.camera); stage.focus = 0.42; stage.band = 0.1; stage.blur = 3.4; world.sync(G, true); }
        showing = want;
    };
    if (instant) { go(); return; }
    switching = true;
    $('fade').classList.add('on');
    setTimeout(() => { go(); setTimeout(() => { $('fade').classList.remove('on'); switching = false; gate = Math.max(gate, 0.25); }, 120); }, 420 / FAST);
}

function setBackdrop(key) {
    const el = $('backdrop');
    if (!key) { el.classList.remove('on'); el.dataset.key = ''; return; }
    if (el.dataset.key !== key) { el.dataset.key = key; el.querySelector('.img').style.backgroundImage = `url(assets/art/bg-${key}.webp)`; }
    el.classList.add('on');
}
function setCg(key) {
    const el = $('cg');
    if (!key) { if (ui.top() !== 'credits') el.classList.remove('on'); return; }
    el.querySelector('.img').style.backgroundImage = `url(assets/art/cg-${key.replace('end_', '')}.webp)`;
    el.classList.add('on');
}

const MODE_SCREENS = ['victory', 'defeat', 'ebb', 'memory', 'camp', 'village', 'credits'];
function syncScreens(wanted) {
    for (const s of MODE_SCREENS) if (s !== wanted && !$(s).hidden) ui.closeScreen(s);
}

function drawPopups() {
    const root = $('anchors');
    const r = $('view').getBoundingClientRect();
    while (popups.length) {
        const p = popups.shift();
        const pt = showing === 'battle' ? battleView.project(p.pos, r.width, r.height) : null;
        if (!pt) continue;
        const el = document.createElement('div');
        el.className = 'anchor dmg ' + (p.cls || '');
        el.textContent = p.text;
        el.style.left = pt.x + 'px';
        el.style.top = pt.y + 'px';
        el.style.animationDuration = 1.1 / FAST + 's';
        root.appendChild(el);
        setTimeout(() => el.remove(), 1200 / FAST);
    }
}

let nodeLabels = {};
function drawNodeLabels(show) {
    const root = $('anchors');
    if (!show) { for (const el of Object.values(nodeLabels)) el.style.display = 'none'; return; }
    const r = $('view').getBoundingClientRect();
    const near = new Set(NODE[G.node].links);
    for (const id of near) {
        let el = nodeLabels[id];
        if (!el) { el = nodeLabels[id] = document.createElement('div'); el.className = 'anchor node-label'; el.textContent = NODE[id].name; root.appendChild(el); }
        const n = NODE[id];
        const p = world.project(n.x, 5.2, n.z + 1.5, r.width, r.height);
        if (!p) { el.style.display = 'none'; continue; }
        el.style.display = '';
        el.classList.toggle('here', id === G.node);
        el.style.left = p.x + 'px'; el.style.top = p.y + 'px';
    }
    for (const [id, el] of Object.entries(nodeLabels)) if (!near.has(id)) el.style.display = 'none';
}

function present2D(dt) {
    if (mode !== 'play' || !G) return;
    const blocked = gate > 0 || walking || switching;
    // memories come before everything
    if (ui.memories.length && !blocked && !(G.battle && battleView.busy && G.mode === 'battle')) {
        syncScreens('memory');
        dialogue.hide();
        ui.showMemory();
        stage.hollow = Math.min(0.7, stage.hollow + dt);
        return;
    }
    stage.hollow = Math.max(G.mode === 'ebb' ? 0.55 : 0, stage.hollow - dt * 0.8);
    if (ui.top() === 'memory') ui.closeScreen('memory');

    const m = G.mode;
    // painted layers
    let bg = null, cg = null;
    if (m === 'scene') {
        const f = G.scene.frames[0];
        const v = sceneView(G);
        if (f.src === 'scene' || f.src === 'bond' || f.src === 'ending') bg = v?.bg || null;
        if (f.src === 'bond' || (f.src === 'lines' && f.key.startsWith('camp'))) bg = 'camp';
        cg = v?.cg || null;
    }
    if (m === 'camp') bg = 'camp';
    campContext = m === 'camp' || (m === 'scene' && (G.scene.frames[0].src === 'bond' || G.scene.frames[0].key?.startsWith('camp')));
    if (blocked) bg = $('backdrop').dataset.key || null;
    setBackdrop(showing === 'battle' && m !== 'scene' ? null : bg);
    setCg(cg || (m === 'end' ? 'end_' + G.ending?.partner : null));

    // the mode's panel
    if (blocked) { dialogue.hide(); battleUI.render(G, false, stage.w, stage.h); ui.renderHud(G, false); drawNodeLabels(false); return; }
    ui.renderHud(G, m === 'map');
    drawNodeLabels(m === 'map' && showing === 'world');
    if (m === 'scene') {
        syncScreens(null);
        const v = sceneView(G);
        const f = G.scene.frames[G.scene.frames.length - 1];
        const key = G.scene.frames.map((x) => x.key + ':' + x.path.join('.') + ':' + x.i).join('/');
        if (v) dialogue.show(v, key);
    } else dialogue.hide();
    if (showing === 'battle') battleUI.render(G, m === 'battle' && !battleView.busy && !G.events.length, stage.w, stage.h);
    else battleUI.hide();
    if (m === 'victory' && !battleView.busy) { syncScreens('victory'); ui.showVictory(G); }
    else if (m === 'defeat' && !battleView.busy) { syncScreens('defeat'); ui.showDefeat(G); }
    else if (m === 'ebb') { syncScreens('ebb'); ui.showEbb(G); }
    else if (m === 'camp') { syncScreens('camp'); ui.showCamp(G); }
    else if (m === 'village') { syncScreens('village'); ui.showVillage(G); }
    else if (m === 'end') { syncScreens('credits'); ui.showCredits(G); }
    else if (m !== 'victory' && m !== 'defeat') syncScreens(null);
    if (ui.pendingChapter !== undefined && m !== 'battle' && showing === 'world') { ui.chapterCard(ui.pendingChapter); ui.pendingChapter = undefined; }
}

// ------------------------------------------------------------------ events
function drain() {
    if (!G || !G.events.length) return;
    // battle events are played by the battle view; hold them until the stage shows the battle
    if (G.battle && showing !== 'battle' && G.mode === 'battle') return;
    const ev = G.events.splice(0);
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    if (G.battle && battleView.battleRef === G.battle) battleView.enqueue(ev.filter((e) => e.type !== 'battleStart'));
    else if (G.battle && ev.some((e) => e.type === 'battleStart')) { /* built on present() */ }
    ui.onEvents(G, ev);
    if (ev.some((e) => ['arrive', 'done', 'restore', 'chapterEnd', 'drain', 'join', 'map'].includes(e.type))) world.sync(G);
}

// ------------------------------------------------------------------ frame loop
let last = performance.now();
let time = 0;
function frame(now) {
    requestAnimationFrame(frame);
    const rdt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const dt = rdt * FAST;
    time += dt;
    gate = Math.max(0, gate - dt);

    let press;
    let n = 0;
    while ((press = input.next()) && n++ < 4) routeKey(press);
    input.state();      // polls the gamepad into the queue

    if (mode === 'play' && G) {
        if (bot && ui.top() === 'memory' && !switching && !walking) { botWait = (botWait || 0) + dt; if (botWait > 0.6) { botWait = 0; $('memory-next').click(); } }
        if (bot && !ui.anyScreen() || (bot && ['victory', 'defeat', 'ebb', 'camp', 'village'].includes(ui.top()))) {
            if (!busy() && G.mode !== 'end') {
                if (dialogue.open && dialogue.typing) dialogue.advance();
                else send(botCommand(G, bot));
            }
        }
        present();
        drain();
        present2D(dt);
        audio.music(desiredMusic());
        audio.ambience(G.mode === 'camp' ? 'fire' : (showing === 'world' && G.ch >= 6) ? 'sea' : null);
    }
    dialogue.frame(dt);
    if (showing === 'battle') battleView.tick(dt, G);
    else world.frame(dt, G);
    stage.render(rdt);
    drawPopups();
}
requestAnimationFrame((t) => { last = t; frame(t); });

document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); if (G) saveGame(G); } });
window.addEventListener('pagehide', () => { if (G && mode === 'play') saveGame(G); });

const cloudUI = setupCloudSave({
    game: 'game-157', keys: SAVE_KEY, version: VERSION,
    summary: (s) => `Level ${s.level}`,
    flush: () => { if (mode === 'play' && G) saveGame(G); },
});

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    window.__eb = {
        get G() { return G; },
        get mode() { return mode; },
        get busy() { return busy(); },
        get showing() { return showing; },
        seen, ui, audio, world, battleView, stage, models, dialogue, battleUI,
        start(seed = 1) { startGame(newGame(seed)); return true; },
        send,
        /** Let the bot play the real game through the UI's send(), as fast as the presentation allows. */
        autoplay(on = true, opts = {}) { bot = on ? makeBot({ seed: 3, ...opts }) : null; },
        /** Run the sim ahead synchronously with the bot (skipping animation), n commands or until pred. */
        ff(n = 50, pred = null) {
            const b = makeBot({ seed: 5 });
            for (let i = 0; i < n && G.mode !== 'end'; i++) {
                if (pred && pred(G)) break;
                const cmd = botCommand(G, b);
                const from = G.node;
                if (act(G, cmd)) break;
                if (cmd.t === 'travel') world.place(cmd.to);
                if (from !== G.node) world.place(G.node);
            }
            G.events.length = 0;
            ui.memories.length = 0;
            battleView.queue.length = 0;
            if (G.battle && battleView.battleRef !== G.battle) battleView.build(G);
            world.sync(G, true);
            world.place(G.node);
            return G.mode;
        },
        botCommand: () => botCommand(G, makeBot({ seed: 3 })),
        save: () => saveGame(G),
        hasSave,
    };
}
