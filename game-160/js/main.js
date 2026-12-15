// Hazelmoor — entry point: boot, the mode machine, the fixed-step loop, input routing and the debug hooks.
import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { SAVE_KEY, VERSION, STEP, MAX_FRAME } from './config.js';
import { View } from './view/view.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui/core.js';
import { Talk } from './ui/talk.js';
import { Stir } from './ui/stir.js';
import { Panels } from './ui/panels.js';
import { Flows } from './ui/flows.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave } from './save.js';
import { newGame, step, act, world, isNight } from './sim/game.js';
import { biomeAt, BIOME } from './sim/world.js';
import { makeBot, botStep } from './sim/bot.js';
import { nextGoal, pickAt, pickables } from './sim/guide.js';
import { ITEMS } from './sim/data/items.js';
import { icon, esc } from './ui/icons.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(40, +(params.get('fast') || 1))) : 1;
const settings = loadSettings();
const coarse = window.matchMedia?.('(pointer: coarse)').matches;
const quality = params.get('q') || (settings.quality === 'auto' ? (coarse || DEBUG ? 'low' : 'high') : settings.quality);
const $ = (id) => document.getElementById(id);

const audio = new Audio();
audio.setVolumes(settings.sfx, settings.music, settings.voice);
const input = new Input();
input.camSpeed = settings.cam;
const view = new View($('view'), { quality });
const ui = new UI({
    audio, settings,
    onSettings: (s) => { saveSettings(s); audio.setVolumes(s.sfx, s.music, s.voice); input.camSpeed = s.cam; updateTouch(); },
    onDeleteSave: () => { clearSave(); refreshTitle(); },
});
const talk = new Talk(ui, audio);
const stir = new Stir(ui, audio);
const ctx = { G: () => G, act: doAct, ui, audio, talk, stir, view };
const panels = new Panels(ctx);
ctx.panels = panels;
const flows = new Flows(ctx);

// the title screen plays an attract game: the bot wandering a valley under an orbiting camera
let G = attractGame();
let mode = 'title';
let acc = 0, time = 0, last = performance.now(), saveT = 0, musicT = 0;
let bot = makeBot();
let autoplay = false;
let wasRunning = false;
let goal = null, goalT = 0;   // the guide's next goal, refreshed a few times a second
const seen = {};

function attractGame() { const g = newGame(20160); g.clock = 9 * 60; return g; }
function refreshTitle() { $('btn-continue').hidden = !hasSave(); }
refreshTitle();
ui.openScreen('title');
showTitleArt();
audio.setMusic('title');

const unlock = () => audio.init();
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true });

$('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'cloud') { cloudUI.open(); return; }
    if (a === 'new') startGame(newGame((Date.now() % 1e9) | 0));
    else if (a === 'continue') { const g = loadGame(); if (g) startGame(g); else ui.toast('That save could not be read.'); }
    else ui.openScreen(a);
});
$('pause-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'resume') ui.closeScreen('pause');
    else if (a === 'cloud') cloudUI.open();
    else if (a === 'quit') { saveGame(G); cloudUI.autosave({ force: true }); toTitle(); }
    else if (a === 'home') { ui.closeScreen('pause'); const r = doAct({ t: 'home' }); if (r.msg) ui.toast(esc(r.msg)); }
    else ui.openScreen(a);
});
$('btn-pause').addEventListener('click', () => pause());
for (const b of document.querySelectorAll('#hud-btns [data-panel]')) b.addEventListener('click', () => openPanel(b.dataset.panel));
$('hud-track').addEventListener('click', () => openPanel('book', 'me'));
$('hud-track').addEventListener('keydown', (e) => { if (e.key === 'Enter') openPanel('book', 'me'); });
$('hud-goal').addEventListener('click', () => walkToGoal());
$('hud-goal').addEventListener('keydown', (e) => { if (e.key === 'Enter') walkToGoal(); });

// ------------------------------------------------------------------ click (or tap) to walk, and the guide
function guideOn() { return settings.guide !== 'off'; }
function refreshGoal() { goal = mode === 'play' && guideOn() ? nextGoal(G) : null; goalT = 0.4; }
function walkTo(x, z, target) {
    const r = doAct({ t: 'goto', x, z, target: target || null });
    if (!r.ok && r.msg) ui.toast(esc(r.msg));
    return r.ok;
}
function walkToGoal() {
    if (mode !== 'play' || ui.anyScreen()) return;
    refreshGoal();
    if (!goal) { ui.toast('Nothing on the board needs you right now. Wander where you like!'); return; }
    if (walkTo(goal.x, goal.z, goal)) audio.ui('click');
}
input.onTap = (cx, cy) => {
    if (mode !== 'play' || ui.anyScreen()) return;
    const r = $('view').getBoundingClientRect(), sx = cx - r.left, sy = cy - r.top;
    // something you can use, drawn near the tap; else the ground there (and whatever stands on it)
    let thing = view.pickThing(G, pickables(G), sx, sy);
    if (!thing) { const spot = view.pickGround(G, sx, sy); if (!spot) return; thing = pickAt(G, spot.x, spot.z) || { x: spot.x, z: spot.z }; }
    walkTo(thing.x, thing.z, thing.kind ? thing : null);
};

function startGame(g) {
    G = g;
    autoplay = false;
    for (const id of [...ui.stack]) ui.closeScreen(id);
    document.activeElement?.blur?.();
    mode = 'play';
    acc = 0;
    input.flush();
    ui.showHud(true);
    updateTouch();
    view.setWorld(G);
    view.snapCamera(G);
    saveGame(G);
    // the first morning: Master Orrin is waiting by the door
    if (!G.flags.prologue) setTimeout(() => { if (mode === 'play' && !ui.anyScreen()) flows.master(); }, 900);
}
function toTitle() {
    for (const id of [...ui.stack]) ui.closeScreen(id);
    mode = 'title';
    ui.showHud(false);
    G = attractGame();
    bot = makeBot();
    refreshTitle();
    ui.openScreen('title');
    showTitleArt();
    audio.setMusic('title');
}
// the fal painting of the valley, then a slow dissolve into the live 3D attract scene
var titleArtTimer = 0;   // var: showTitleArt runs at boot, above this line
function showTitleArt() {
    const el = document.getElementById('title-art');
    if (!el) return;
    el.classList.remove('gone');
    clearTimeout(titleArtTimer);
    titleArtTimer = setTimeout(() => el.classList.add('gone'), DEBUG ? 600 : 4500);
}
function pause() {
    if (mode !== 'play' || ui.anyScreen()) return;
    audio.ui('open');
    saveGame(G);
    ui.openScreen('pause');
}
function openPanel(kind, tab) {
    if (mode !== 'play') return;
    if (ui.top() === 'panel' && panels.kind === kind) { ui.closeScreen('panel'); return; }
    if (ui.anyScreen() && ui.top() !== 'panel') return;
    panels.open(kind, tab ? { tab } : {});
}

function updateTouch() {
    ui.setTouch(settings.touch === 'on' || (settings.touch === 'auto' && (coarse || input.lastDevice === 'touch')));
}
input.onTouch = updateTouch;
input.bindStick($('stick-zone'), $('stick'), document.querySelector('#stick .knob'));
input.bindCamera($('view'), $('cam-zone'));
input.bindButton($('btn-a'), () => { if (ui.top() === 'talk') talk.advance(); else input.pressA(); });
input.bindButton($('btn-run'), () => { input.runToggle = !input.runToggle; $('btn-run').setAttribute('aria-pressed', input.runToggle); });

/** Every command from the UI goes through here: the sim acts, then its events are handed out. */
function doAct(cmd) {
    const r = act(G, cmd);
    flushEvents();
    if (cmd.t !== 'flag') saveT = Math.max(saveT, 18);
    return r;
}

const HOTKEYS = { KeyI: 'satchel', KeyB: 'book', KeyJ: 'journal', KeyM: 'map', Tab: 'satchel' };
function handlePresses() {
    const press = input.next();
    if (!press) return;
    const key = press.key;
    const top = ui.top();
    if (top === 'talk') {
        if (['Space', 'Enter', 'KeyZ', 'NumpadEnter'].includes(key) && !press.pad || key === 'Enter' && press.pad) talk.advance();
        else if (key === 'ArrowDown') ui.moveFocus(1);
        else if (key === 'ArrowUp') ui.moveFocus(-1);
        else if (key === 'Escape') { audio.ui('close'); ui.closeTop(); }
        return;
    }
    if (top === 'stir') { if (['Space', 'Enter', 'KeyZ'].includes(key)) stir.press(); else if (key === 'Escape') ui.closeTop(); return; }
    if (top) {
        if (top === 'panel' && HOTKEYS[key] === panels.kind) { audio.ui('close'); ui.closeTop(); return; }
        if (key === 'ArrowDown') ui.moveFocus(1);
        else if (key === 'ArrowUp') ui.moveFocus(-1);
        else if ((key === 'Escape' || key === 'KeyP') && top !== 'title') { audio.ui('close'); ui.closeTop(); }
        else if (key === 'Enter' && press.pad) document.activeElement?.click?.();
        return;
    }
    if (mode !== 'play') return;
    if (key === 'Escape' || key === 'KeyP') pause();
    else if (key === 'KeyG') walkToGoal();
    else if (HOTKEYS[key]) openPanel(HOTKEYS[key]);
}

function flushEvents() {
    if (!G.events.length) return;
    const ev = G.events.splice(0);
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    view.onEvents(G, ev);
    if (mode === 'title') return;
    if (ev.some((e) => e.type !== 'navend')) goalT = 0;
    audio.onEvents(G, ev);
    ui.onEvents(G, ev);
    panels.refresh();
    if (autoplay) return;
    for (const e of ev) {
        if (e.type === 'open') {
            if (e.what === 'npc') flows.npc(e.id);
            else if (e.what === 'master') flows.master();
            else if (e.what === 'door') flows.door(sleep);
            else if (e.what === 'board') panels.open('board');
            else if (e.what === 'chest') panels.open('chest');
            else panels.open('workshop', { device: e.what });
        } else if (e.type === 'newday') {
            saveGame(G);
            showMorning(e);
        } else if (e.type === 'met') {
            // a first meeting is played by the talk flow
        }
    }
}
async function sleep() {
    ui.fade(true);
    await new Promise((r) => setTimeout(r, 650));
    doAct({ t: 'sleep' });
    setTimeout(() => ui.fade(false), 200);
}
function showMorning(e) {
    const s = e.summary;
    const W = { clear: 'clear and bright ☀', cloudy: 'cloudy ⛅', mist: 'misty 🌫', rain: 'rainy 🌧' }[e.weather];
    const posts = G.board.map((p) => `${icon(p.item, 'xs')} ${p.n}× ${esc(ITEMS[p.item].name)}`).join(' · ');
    $('letter-title').textContent = `Day ${e.day}`;
    $('letter-body').innerHTML = `<p>${e.late ? 'You wake in your own bed, with no memory of the walk home. Puck looks very tired.' : 'You wake to birdsong.'} The day is ${W}.${e.day % 8 === 4 ? ' Tonight the moon will be full.' : ''}</p>
        <p class="small"><b>Yesterday:</b> picked ${s.picked}, crafted ${s.crafted}, ${s.quests} errand${s.quests === 1 ? '' : 's'} done, +${s.xp} XP.</p>
        <p class="small"><b>On the board:</b> ${posts}</p>`;
    ui.openScreen('letter');
}

function musicFor() {
    if (mode === 'title') return 'title';
    if (G.zone === 'cave1') return 'cave';
    if (G.zone === 'cave2') return 'grotto';
    if (isNight(G)) return 'night';
    const b = biomeAt(world(G), G.player.x, G.player.z);
    if (b === BIOME.BEACH || b === BIOME.SEA) return 'shore';
    if (b === BIOME.FOREST || b === BIOME.DEEP) return 'forest';
    return 'meadow';
}

function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    time += dt;
    handlePresses();
    stir.frame(dt);
    const running = (mode === 'play' && !ui.anyScreen()) || mode === 'title';
    if (running && !wasRunning) input.flush();
    wasRunning = running;
    const cam = input.takeCamera();
    if (running) {
        const raw = input.state();
        if (mode === 'play') { view.rotate(raw.cam * dt + cam.d); view.zoom(cam.z + raw.zoom * dt); }
        acc += dt * (mode === 'title' ? 1 : FAST);
        let n = 0;
        while (acc >= STEP && n < 12 * FAST) {
            let inp;
            if (mode === 'title' || autoplay) inp = botStep(G, bot, STEP);
            else {
                const s = input.state(), y = view.camYaw;
                inp = { mx: s.x * Math.cos(y) + s.y * Math.sin(y), mz: -s.x * Math.sin(y) + s.y * Math.cos(y), run: s.run, a: s.a };
            }
            step(G, inp, STEP);
            input.consumeEdges();
            acc -= STEP;
            n++;
            if (G.events.length && mode === 'play' && G.events.some((e) => e.type === 'open')) { acc = 0; break; }
        }
        if (mode === 'title' && G.clock > 17 * 60) G.clock = 9 * 60;   // the attract day never ends
        saveT += dt;
        if (mode === 'play' && saveT > 20) { saveT = 0; saveGame(G); cloudUI.autosave(); }
    } else acc = 0;
    flushEvents();
    musicT -= dt;
    if (musicT <= 0) { musicT = 1.5; audio.setMusic(musicFor()); }
    goalT -= dt;
    if (goalT <= 0) refreshGoal();
    view.frame(G, dt, time, { attract: mode === 'title', guide: goal });
    if (mode === 'play') ui.hud(G, dt, guideOn() ? goal : null);
}

document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); if (mode === 'play') saveGame(G); } });
window.addEventListener('pagehide', () => { if (mode === 'play') saveGame(G); });

const cloudUI = setupCloudSave({
    game: 'game-160', keys: SAVE_KEY, version: VERSION,
    summary: (s) => `Day ${s.data.day} · Level ${s.data.level}`,
    flush: () => { if (mode === 'play' && G) saveGame(G); },
});
requestAnimationFrame((t) => { last = t; frame(t); });

if (DEBUG) {
    window.__hz = {
        get G() { return G; },
        get mode() { return mode; },
        get goal() { return goal; },
        walkToGoal, tap: (x, y) => input.onTap(x, y),
        seen, view, ui, audio, input, panels, flows, talk,
        start(seed = 1) { startGame(newGame(seed)); return G; },
        autoplay(on = true) { autoplay = on; bot = makeBot(); },
        ff(sec) { const b = makeBot(); for (let t = 0; t < sec; t += 1 / 30) { step(G, botStep(G, b, 1 / 30), 1 / 30); G.events = G.events.filter((e) => e.type !== 'open'); } flushEvents(); },
        act: doAct,
        save: () => saveGame(G),
        hasSave,
        quality,
    };
}
