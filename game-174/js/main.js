// Lowlight Courier — entry point. Boots the view, runs the fixed-step simulation on the road, routes input and
// events, and moves between the title, the stop between legs, the drive, pause and the end.
//
// ?debug=1 exposes window.__lc for the dev/ harnesses; &fast=N runs N× simulation per frame.

import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { SAVE_KEY, VERSION, STEP, MAX_FRAME } from './config.js';
import { View } from './view/view.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { Tuner } from './tuner.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave } from './save.js';
import * as Gm from './sim/game.js';
import { makeBot, botInput, botPlan } from './sim/bot.js';
import { darkness } from './sim/car.js';

const { newGame, step, act, node, isHaven } = Gm;
const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(40, +(params.get('fast') || 1))) : 1;
const $ = (id) => document.getElementById(id);

const settings = loadSettings();
const audio = new Audio();
const input = new Input();
const view = new View($('view'));
const applySettings = (s) => {
    audio.setVolumes({ sfx: s.sfx, music: s.music, voice: s.voice });
    view.setQuality(s.quality);
};
applySettings(settings);

const ui = new UI({
    audio, settings,
    onSettings: (s) => { saveSettings(s); applySettings(s); updateTouch(); },
    onDeleteSave: () => { clearSave(); refreshTitle(); },
    onAct: (cmd) => doAct(cmd),
    onTravel: (to) => travel(to),
});
const tuner = ui.tuner = new Tuner({ audio, ui });

let G = null;                 // the run being played
let attractG = null;          // a bot's run behind the title, once the title has sat idle
let attractBot = null;
let mode = 'title';           // title | stop | drive | over
let acc = 0;
let time = 0;
let last = performance.now();
let saveT = 0;
let bot = null;
let wasRunning = false;
let idle = 0;
let mapT = 0;
let overT = -1;
const seen = {};              // a count of every sim event drained, for the tests

// ------------------------------------------------------------------ menus
function refreshTitle() { $('btn-continue').hidden = !hasSave(); }
refreshTitle();
ui.openScreen('title');
audio.play('title');
audio.bed('wind', 0.3);

const unlock = () => { audio.init(); idle = 0; setAttract(false); };
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true });

$('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'cloud') { cloudUI.open(); return; }
    if (a === 'new') startGame(newGame((Date.now() % 1e9) | 0));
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
    else if (a === 'quit') { saveGame(G); cloudUI.autosave({ force: true }); toTitle(); }
    else ui.openScreen(a);
});
$('btn-pause').addEventListener('click', () => pause());
$('btn-cam').addEventListener('click', (e) => { e.currentTarget.blur(); if (mode === 'drive') toggleCamera(); });
$('stop-menu').addEventListener('click', () => pause());
$('over-again').addEventListener('click', () => { audio.ui('click'); startGame(newGame((Date.now() % 1e9) | 0)); });
$('over-title-btn').addEventListener('click', () => { audio.ui('click'); toTitle(); });

function setAttract(on) {
    $('title').classList.toggle('attract', on && mode === 'title');
    if (!on) return;
    if (!attractG) {
        attractG = newGame(1000 + Math.floor(Math.random() * 9000));
        attractBot = makeBot({ skill: 1 });
    }
}

function startGame(g) {
    G = g;
    attractG = null;
    ui.closeAll();
    ui.clearRadio();
    ui.log.length = 0;
    document.activeElement?.blur?.();
    bot = null;
    overT = -1;
    input.flush();
    $('title').classList.remove('attract');
    tuner.reset();
    // a brand new run opens with Ivy's first call
    G.events.length = 0;
    if (G.chapter === 0 && G.legs === 0 && !G.talksDone.length) for (const id of Gm.chapterDef(G).brief) ui.radio(id);
    if (G.mode === 'drive') toDrive(); else toStop();
    saveGame(G);
}

function toStop() {
    mode = 'stop';
    ui.showHud(false);
    ui.openStop(G);
    audio.engine(false);
    music();
}

function toDrive() {
    mode = 'drive';
    ui.closeScreen('stop');
    document.activeElement?.blur?.();
    acc = 0;
    input.flush();
    ui.hudCache = {};
    ui.showHud(true);
    updateTouch();
    music();
}

function travel(to) {
    if (mode !== 'stop' || !act(G, { t: 'travel', to })) { audio.ui('no'); return false; }
    toDrive();
    flushEvents();
    saveGame(G);
    return true;
}

function doAct(cmd) {
    if (!G || mode !== 'stop') return false;
    if (cmd.t === 'travel') return travel(cmd.to);
    const ok = act(G, cmd);
    flushEvents();
    if (ok) saveGame(G);
    return ok;
}

function toTitle() {
    ui.closeAll();
    ui.clearRadio();
    mode = 'title';
    G = null;
    bot = null;
    ui.showHud(false);
    audio.engine(false);
    refreshTitle();
    ui.openScreen('title');
    audio.play('title');
    audio.bed('wind', 0.3);
    idle = 0;
}

function pause() {
    if ((mode !== 'drive' && mode !== 'stop') || ui.top() === 'pause' || (mode === 'drive' && ui.anyScreen())) return;
    audio.ui('open');
    saveGame(G);
    ui.openScreen('pause');
}

function updateTouch() {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    ui.setTouch(settings.touch === 'on' || (settings.touch === 'auto' && (coarse || input.lastDevice === 'touch')));
}
input.onTouch = updateTouch;
updateTouch();
input.bindStick($('stick-zone'), $('stick'), document.querySelector('#stick .knob'));
input.bindHold($('btn-gas'), 'gas');
input.bindHold($('btn-brake'), 'brake');
input.bindButton($('btn-gun'), () => { if (mode === 'drive') input.pressA(); });
$('btn-gun-desk').addEventListener('click', (e) => { e.currentTarget.blur(); if (mode === 'drive') input.pressA(); });

/** The music and the weather bed for where we are. */
function music() {
    if (mode === 'title') { audio.play('title'); audio.bed('wind', 0.3); return; }
    if (mode === 'over') { audio.play('dawn'); audio.bed(null); return; }
    if (!G) return;
    if (mode === 'stop') {
        audio.play(node(G).kind === 'haven' ? 'haven' : 'road');
        audio.bed('wind', isHaven(G) ? 0.15 : 0.35);
        return;
    }
    const D = G.drive;
    if (!D) return;
    const dread = D.danger > 0.62 || (darkness(G.hour) > 0.7 && ['forest', 'coast', 'ruins'].includes(D.biome));
    audio.play(D.final ? 'cantor' : dread ? 'dread' : 'road');
    if (D.weather === 'rain') audio.bed('rain', 0.9);
    else audio.bed('wind', D.weather === 'clear' ? 0.3 : 0.65);
}

// ------------------------------------------------------------------ input routing
const TABS = ['roads', 'supply', 'garage', 'jobs', 'radio'];
function handlePresses() {
    const press = input.next();               // one per frame: presses never merge
    if (!press) return;
    const key = press.key;
    if (ui.anyScreen()) {
        const top = ui.top();
        if (key === 'ArrowDown') ui.moveFocus(1);
        else if (key === 'ArrowUp') ui.moveFocus(-1);
        else if (top === 'stop' && (key === 'ArrowLeft' || key === 'ArrowRight') && document.activeElement?.tagName !== 'INPUT') {
            const i = TABS.indexOf(ui.tab);
            ui.tab = TABS[(i + (key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
            audio.ui('click');
            ui.renderStop(G);
        } else if (key === 'Escape' || key === 'KeyP') {
            if (top === 'stop') pause();
            else if (top !== 'title' && top !== 'over') { audio.ui('close'); ui.closeTop(); }
        } else if (key === 'Enter' && press.pad) document.activeElement?.click?.();
        return;
    }
    if (mode === 'drive' && (key === 'Escape' || key === 'KeyP')) pause();
    else if (mode === 'drive' && key === 'KeyC') toggleCamera();
    else if (mode === 'drive' && key === 'KeyR') tuner.next();
}

/** Chase camera or the driver's seat. Saved with the settings, so the next run starts where you left it. */
function toggleCamera() {
    settings.camera = settings.camera === 'cockpit' ? 'chase' : 'cockpit';
    saveSettings(settings);
    $('set-camera').value = settings.camera;
    audio.ui('click');
    ui.toast(settings.camera === 'cockpit' ? 'Camera: inside the car' : 'Camera: chase');
}

// ------------------------------------------------------------------ events
function flushEvents() {
    if (!G || !G.events.length) return;
    const ev = G.events.splice(0);
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    view.onEvents(G, ev);
    audio.onEvents(G, ev);
    ui.onEvents(G, ev);
    if (ev.some((e) => e.type === 'leg')) music();
    if (ev.some((e) => e.type === 'over')) {
        mode = 'over';
        clearSave();
        refreshTitle();
        ui.showHud(false);
        audio.engine(false);
        audio.play('dawn');
        audio.bed(null);
        overT = 9;                              // let the last words on the radio land before the card
    }
}

/** Bot plays at the stop: one command per frame, so a watching test sees each. */
function botAtStop() {
    if (!bot || mode !== 'stop' || ui.top() !== 'stop') return;
    const cmd = botPlan(G, bot);
    if (!cmd) return;
    if (cmd.t === 'travel') travel(cmd.to);
    else { act(G, cmd); flushEvents(); }
}

// ------------------------------------------------------------------ frame loop
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    time += dt;
    handlePresses();

    const running = mode === 'drive' && !ui.anyScreen();
    if (running && !wasRunning) input.flush();
    wasRunning = running;
    if (running) {
        acc += dt * FAST;
        let n = 0;
        while (acc >= STEP && n < 12 * FAST && mode === 'drive') {
            const inp = bot ? botInput(G, bot) : input.state();
            step(G, inp, STEP);
            input.consumeEdges();
            acc -= STEP;
            n++;
            if (G.mode !== 'drive') break;
        }
        flushEvents();
        if (mode === 'drive' && G.mode === 'node') { toStop(); saveGame(G); }
        saveT += dt;
        if (saveT > 20 && mode === 'drive') { saveT = 0; saveGame(G); cloudUI.autosave(); }
    } else acc = 0;
    if (mode === 'stop') for (let i = 0; i < FAST; i++) botAtStop();
    flushEvents();
    // the dial only matters on the road: at a stop or the end, whatever Ivy was holding gets said
    tuner.setActive(mode === 'drive' && !!G);
    tuner.update(running);

    if (mode === 'over' && overT > 0) {
        overT -= dt * FAST;
        if (overT <= 0) ui.showOver(G);
    }

    const opts = { grain: settings.grain === 'on' ? 12 : 3, dim: 0 };
    if (mode === 'title') {
        idle += dt;
        if (idle > 20 && ui.top() === 'title' && !$('title').classList.contains('attract')) setAttract(true);
        if (attractG && $('title').classList.contains('attract')) {
            runAttract(dt);
            view.frame(attractG, dt, time, { ...opts, dim: 0.15 });
            view.odd.cues.length = 0;
        }
    } else if (G) {
        view.frame(G, dt, time, { ...opts, cam: settings.camera, call: tuner.calling });
        // the view's thunder and crows
        for (const c of view.odd.cues.splice(0)) {
            if (mode !== 'drive') continue;
            const go = () => audio.sfx(c.k, { vol: c.vol, rate: c.rate, gap: 0.3, jitter: 0.03 });
            if (c.delay > 0) setTimeout(go, c.delay * 1000); else go();
        }
        if (mode === 'drive') {
            ui.hud(G);
            const car = G.drive?.car;
            audio.engine(running && !!car, car?.v || 0, car?.thr || 0);
        } else audio.engine(false);
        if (mode === 'stop' && (mapT += dt) > 0.08) { mapT = 0; if (!$('stop').hidden) ui.drawMap(G, time); }
    }
}

function runAttract(dt) {
    const A = attractG;
    if (A.over) { attractG = null; setAttract(true); return; }
    if (A.mode === 'node') {
        for (let i = 0; i < 40 && A.mode === 'node'; i++) {
            const cmd = botPlan(A, attractBot);
            if (!cmd) break;
            act(A, cmd);
        }
    } else {
        let t = dt;
        while (t >= STEP && A.mode === 'drive') { step(A, botInput(A, attractBot), STEP); t -= STEP; }
    }
    if (A.events.length) view.onEvents(A, A.events.splice(0));
}

document.addEventListener('visibilitychange', () => { if (document.hidden) { if (mode === 'drive') pause(); else if (G && mode === 'stop') saveGame(G); } });
window.addEventListener('pagehide', () => { if (G && (mode === 'drive' || mode === 'stop')) saveGame(G); });

const cloudUI = setupCloudSave({
    game: 'game-174', keys: SAVE_KEY, version: VERSION,
    summary: (s) => `${s.data.legs} legs completed`,
    flush: () => { if (G && (mode === 'drive' || mode === 'stop')) saveGame(G); },
});

requestAnimationFrame((t) => { last = t; frame(t); });

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    window.__lc = {
        get G() { return G; },
        get mode() { return mode; },
        get attract() { return attractG; },
        seen, view, ui, audio, input, Gm, tuner,
        start(seed = 1) { startGame(newGame(seed)); return G; },
        autoplay(on = true, skill = 1) { bot = on ? makeBot({ skill }) : null; return !!bot; },
        act: (cmd) => doAct(cmd),
        save: () => (G ? saveGame(G) : false),
        travel: (to) => travel(to),
        attractNow() { idle = 999; },
        /** Run the sim for `seconds` of road time right now (bot, or full gas with no bot); with a bot it plays the stops too, unless untilStop. */
        ff(seconds = 10, { untilStop = false } = {}) {
            if (!G) return null;
            let t = 0, guard = 0;
            while (t < seconds && mode !== 'over' && guard++ < 1e6) {
                if (mode === 'stop') {
                    if (!bot || untilStop) break;
                    const cmd = botPlan(G, bot);
                    if (!cmd) break;
                    if (cmd.t === 'travel') travel(cmd.to); else { act(G, cmd); flushEvents(); }
                    continue;
                }
                if (mode !== 'drive') break;
                step(G, bot ? botInput(G, bot) : { x: 0, y: -1, a: false }, STEP);
                t += STEP;
                if (G.mode !== 'drive') { flushEvents(); if (mode === 'drive' && G.mode === 'node') toStop(); }
                else if (guard % 120 === 0) flushEvents();
            }
            flushEvents();
            return { t, mode, legs: G.legs, chapter: G.chapter };
        },
    };
}
