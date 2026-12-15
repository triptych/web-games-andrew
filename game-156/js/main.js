// HOTSLICE HIGHWAY: entry point. Boots the view, runs the fixed-step simulation, routes input and
// events, and moves between the title, the story cards, play, the result card and game over.
//
// ?debug=1 exposes window.__hh for the dev/ harnesses; &fast=N runs N× simulation per frame.

import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { SAVE_KEY, VERSION, STEP, MAX_FRAME, THROW, KINDS } from './config.js';
import { DISTRICTS } from './sim/data/districts.js';
import { INTRO, DISTRICT_INTRO, BOSS_TAUNT, CLEAR_LINE, ENDING } from './sim/data/story.js';
import { Models } from './view/models.js';
import { View } from './view/view.js';
import { GameAudio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { loadSettings, saveSettings, loadMeta, saveMeta, hasSave, saveGame, loadGame, clearSave } from './save.js';
import { newGame, step, startDistrict, retryDistrict, nextDistrict } from './sim/game.js';
import { makeBot, botInput } from './sim/bot.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
let FAST = DEBUG ? Math.max(1, Math.min(40, +(params.get('fast') || 1))) : 1;

const settings = loadSettings();
let meta = loadMeta();
const audio = new GameAudio();
audio.setVolumes(settings.sfx, settings.music);
const input = new Input();
const models = new Models();
const view = new View(document.getElementById('view'), models);
const ui = new UI({
    audio, settings,
    onSettings: (s) => { saveSettings(s); audio.setVolumes(s.sfx, s.music); ui.applyLook(s); view.calm = ui.calm; updateTouch(); },
    onDeleteSave: () => { clearSave(); refreshTitle(); },
});
view.calm = ui.calm;
view.popup = (t, x, y, c) => { if (mode !== 'title') ui.popup(t, x, y, c); };
models.load().then(() => view.refreshModels());

let G = newGame(7, 0);       // the title screen shows the bot playing in the background
let mode = 'title';          // title | story | play | result | over
let acc = 0;
let time = 0;
let last = performance.now();
let saveT = 0;
let bot = makeBot({ skill: 0.9, seed: 7 });   // the title's attract demo; null when a person plays
let attractN = 0;
let wasRunning = false;
let cdT = 0;                 // get-ready countdown left (s); the sim waits for it
const COUNT_SECS = 2.1;
let afterT = 0;              // seconds since the district was cleared or lost, for the result / over cards
let shown = false;
const seen = {};             // a count of every sim event drained, for the tests

// ------------------------------------------------------------------ menus
function refreshTitle() {
    document.getElementById('btn-continue').hidden = !hasSave();
    ui.setTitleInfo(meta);
}
refreshTitle();
ui.openScreen('title');
audio.setMusic('title');

const unlock = () => { audio.init(); };
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true });

function newSeed() { return (Date.now() % 1e9) | 0; }

document.getElementById('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const act = b.dataset.act;
    if (act === 'cloud') { cloudUI.open(); return; }
    if (act === 'new') beginRun(newGame(newSeed(), 0), { intro: true });
    else if (act === 'continue') {
        const g = loadGame();
        if (g) beginRun(g, { resume: true }); else ui.toast('That save could not be read.');
    } else ui.openScreen(act);
});
document.getElementById('pause-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const act = b.dataset.act;
    if (act === 'resume') ui.closeScreen('pause');
    else if (act === 'cloud') cloudUI.open();
    else if (act === 'quit') { saveGame(G); cloudUI.autosave({ force: true }); toTitle(); }
    else ui.openScreen(act);
});
document.getElementById('btn-pause').addEventListener('click', () => pause());
document.getElementById('story-next').addEventListener('click', () => { audio.ui('click'); ui.storyNext(); });
document.getElementById('story-skip').addEventListener('click', () => { audio.ui('click'); ui.storySkip(); });
document.getElementById('res-next').addEventListener('click', () => { audio.ui('click'); afterResult(); });
document.getElementById('over-again').addEventListener('click', () => {
    audio.ui('click');
    ui.closeScreen('over');
    retryDistrict(G);
    resume();
});
document.getElementById('over-quit').addEventListener('click', () => { audio.ui('click'); toTitle(); });

/** Start playing G. `intro` plays the opening story first; a fresh district plays its own card. */
function beginRun(g, { intro = false, resume: resumed = false } = {}) {
    G = g;
    bot = null;
    for (const id of [...ui.stack]) ui.closeScreen(id);
    document.activeElement?.blur?.();
    input.flush();
    acc = 0; afterT = 0; shown = false;
    ui.showHud(false);
    ui.heartsShown = -1;
    view.setLook(DISTRICTS[G.district].look);
    if (resumed) { mode = 'play'; startCount(); ui.showHud(true); audio.setMusic(G.mode === 'boss' ? 'boss' : 'stage'); updateTouch(); return; }
    mode = 'story';
    audio.setMusic('stage');
    const lines = [...(intro ? INTRO : []), DISTRICT_INTRO[G.district]];
    ui.story(lines, () => { resume(); });
    saveGame(G);
}

function resume() {
    mode = 'play';
    startCount();
    afterT = 0; shown = false;       // a retry or the next district must be able to show its own result or game over
    input.flush();
    ui.showHud(true);
    ui.heartsShown = -1;
    updateTouch();
    audio.setMusic('stage');
    const D = DISTRICTS[G.district];
    if (cdT <= 0) ui.banner(D.name.toUpperCase(), `DELIVER ${D.quota} ORDERS`);
    saveGame(G);
}

/** 3, 2, 1, GO before the road moves. The debug harnesses skip it unless ?count=1 asks for it. */
function startCount() {
    cdT = DEBUG && params.get('count') !== '1' ? 0 : COUNT_SECS;
    if (cdT <= 0) ui.count(null);
}

function toTitle() {
    cdT = 0; ui.count(null);
    for (const id of [...ui.stack]) ui.closeScreen(id);
    mode = 'title';
    ui.showHud(false);
    ui.storyState = null;
    attractReset();
    refreshTitle();
    ui.openScreen('title');
    audio.setMusic('title');
}

function attractReset() {
    attractN++;
    G = newGame(attractN * 977 + 5, attractN % DISTRICTS.length);
    bot = makeBot({ skill: 0.85, seed: attractN });
    view.setLook(DISTRICTS[G.district].look);
    document.body.classList.remove('heat');
}

function pause() {
    if (mode !== 'play' || ui.anyScreen()) return;
    audio.ui('open');
    saveGame(G);
    ui.openScreen('pause');
}

function afterResult() {
    ui.closeScreen('result');
    if (G.mode === 'won') {
        ui.story(ENDING, () => { clearSave(); toTitle(); });
        return;
    }
    nextDistrict(G);
    view.setLook(DISTRICTS[G.district].look);
    meta.reached = Math.max(meta.reached, G.district);
    saveMeta(meta);
    mode = 'story';
    ui.showHud(false);
    ui.story([DISTRICT_INTRO[G.district]], () => resume());
}

function updateTouch() {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    ui.setTouch(settings.touch === 'on' || (settings.touch === 'auto' && (coarse || input.lastDevice === 'touch')));
}
input.onTouch = updateTouch;
input.bindStick(document.getElementById('stick-zone'), document.getElementById('stick'), document.querySelector('#stick .knob'));
input.bindButton(document.getElementById('btn-a'), () => input.pressA());
input.bindButton(document.getElementById('btn-b'), () => input.pressB());

// ------------------------------------------------------------------ input routing
function handlePresses() {
    const press = input.next();               // one per frame: presses never merge
    if (!press) return;
    const key = press.key;
    if (ui.anyScreen()) {
        if (ui.top() === 'story') {
            if (key === 'Escape') ui.storySkip();
            return;
        }
        if (key === 'ArrowDown') ui.moveFocus(1);
        else if (key === 'ArrowUp') ui.moveFocus(-1);
        else if ((key === 'Escape' || key === 'KeyP') && !['title', 'over', 'result'].includes(ui.top())) { audio.ui('close'); ui.closeTop(); }
        else if (key === 'Enter' && press.pad) document.activeElement?.click?.();
        return;
    }
    if (mode === 'play' && (key === 'Escape' || key === 'KeyP')) pause();
}

// ------------------------------------------------------------------ events
function flushEvents() {
    if (!G.events.length) return;
    const ev = G.events.splice(0);
    const real = mode !== 'title';
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    view.onEvents(G, ev);
    if (!real) return;
    audio.onEvents(G, ev);
    for (const e of ev) {
        switch (e.type) {
            case 'crash': ui.flash(); ui.hearts(G.hearts); break;
            case 'heat': ui.banner('ON FIRE!', 'SMASH EVERYTHING'); break;
            case 'comboLost': if (e.combo >= 4) ui.toast(`Streak lost: x${e.combo}`); break;
            case 'bossstart':
                audio.setMusic('boss');
                ui.banner(`${e.name.toUpperCase()}!`, BOSS_TAUNT[e.index]);
                break;
            case 'bossdown': ui.flash(); ui.banner('K.O.!', ''); break;
            case 'over': afterT = 0; shown = false; audio.setMusic(null); break;
            case 'clear': case 'win': audio.setMusic(null); break;
            default: break;
        }
    }
}

// ------------------------------------------------------------------ results
function checkAfter(dt) {
    if (shown) return;
    if (G.mode === 'clear' || G.mode === 'won') {
        afterT += dt;
        if (afterT < 0.9) return;
        shown = true;
        mode = 'result';
        const D = DISTRICTS[G.district];
        const final = G.mode === 'won';
        if (G.stars > (meta.stars[G.district] || 0)) meta.stars[G.district] = G.stars;
        const prevBest = meta.best;
        meta.best = Math.max(meta.best, G.score);
        meta.reached = Math.max(meta.reached, G.district);
        if (final) meta.won = true;
        saveMeta(meta);
        ui.showHud(false);
        ui.result(G, D, CLEAR_LINE[G.district], { final, best: prevBest });
        saveGame(G);
    } else if (G.mode === 'dead') {
        afterT += dt;
        if (afterT < 1.3) return;
        shown = true;
        mode = 'over';
        meta.best = Math.max(meta.best, G.score);
        saveMeta(meta);
        ui.showHud(false);
        ui.over(G);
    }
}

// ------------------------------------------------------------------ first-run hints
// The first time an ordered doorstep comes into range, and the first time a cone does, say what to press.
// Read-only: it looks at G and the saved meta, never changes G.
function hints() {
    if (G.district !== 0 || G.mode !== 'run') return;
    meta.tips = meta.tips || {};
    if (!meta.tips.throw && G.ammo > 0) {
        const h = G.houses.find((q) => q.want && !q.done && !q.claimed && q.z - G.dist >= THROW.sweetLo && q.z - G.dist <= THROW.sweetHi + 2);
        if (h) { meta.tips.throw = 1; saveMeta(meta); ui.banner('TAP THROW!', 'Ring turns green: a PERFECT'); }
    }
    if (!meta.tips.ollie) {
        const c = G.hazards.find((q) => KINDS[q.kind].low && !KINDS[q.kind].flat && !q.dead && q.z - G.dist > 6 && q.z - G.dist < 15 && Math.abs(q.x - G.p.x) < 1.6);
        if (c) { meta.tips.ollie = 1; saveMeta(meta); ui.banner('OLLIE!', 'Hop the cones and bins'); }
    }
}

// ------------------------------------------------------------------ frame loop
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    time += dt;
    handlePresses();

    const attract = mode === 'title';
    if (mode === 'play' && cdT > 0 && !ui.anyScreen()) {
        cdT -= dt * (DEBUG ? FAST : 1);
        if (cdT > 0) ui.count(Math.ceil(cdT / (COUNT_SECS / 3)));       // 3, 2, 1
        else { cdT = 0; input.flush(); ui.count(0); ui.banner(DISTRICTS[G.district].name.toUpperCase(), `DELIVER ${DISTRICTS[G.district].quota} ORDERS`); setTimeout(() => { if (cdT <= 0) ui.count(null); }, 700); }   // GO! while the road moves
    } else if (mode !== 'play' && ui.countShown != null) ui.count(null);
    const running = (mode === 'play' && !ui.anyScreen() && cdT <= 0) || attract;
    // back from a menu: the key or tap that closed it must not also act in the game
    if (running && !wasRunning) input.flush();
    wasRunning = running;
    if (running) {
        acc += dt * FAST;
        let n = 0;
        while (acc >= STEP && n < 12 * FAST) {
            const inp = bot ? botInput(G, bot) : input.state();
            step(G, inp, STEP);
            input.consumeEdges();             // only once a step has seen them
            acc -= STEP;
            n++;
            if (G.events.length) flushEvents();
        }
        if (mode === 'play') {
            saveT += dt;
            if (saveT > 20) { saveT = 0; saveGame(G); cloudUI.autosave(); }
        }
    } else acc = 0;
    if (mode === 'play') { checkAfter(dt); if (!ui.anyScreen() && cdT <= 0) hints(); }
    if (attract && (G.mode === 'clear' || G.mode === 'dead' || G.mode === 'won')) {
        afterT += dt;
        if (afterT > 1.2) { afterT = 0; attractReset(); }
    }
    if (mode !== 'result' && mode !== 'over') flushEvents();
    view.frame(G, dt, time);
    if (mode === 'play' || mode === 'story') ui.hud(G);
}

document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('pagehide', () => { if (mode === 'play') saveGame(G); });

const cloudUI = setupCloudSave({
    game: 'game-156', keys: SAVE_KEY, version: VERSION,
    summary: (s) => `Score ${s.data.score}`,
    flush: () => { if (mode === 'play' && G) saveGame(G); },
});

requestAnimationFrame((t) => { last = t; frame(t); });

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    window.__hh = {
        get G() { return G; },
        get mode() { return mode; },
        get meta() { return meta; },
        get countdown() { return cdT; },
        seen, view, ui, audio, input, models,
        /** Skip the title and the story and start a district. */
        start(seed = 1, district = 0) {
            const g = newGame(seed, district);
            beginRun(g);
            ui.storySkip();
            return G;
        },
        autoplay(on = true, skill = 1) { bot = on ? makeBot({ skill, seed: 3 }) : null; },
        /** Run the sim ahead synchronously with the bot playing; events reach the view as usual. */
        ff(sec, skill = 1) {
            const b = makeBot({ skill, seed: 5 });
            for (let t = 0; t < sec && G.mode !== 'dead' && G.mode !== 'won' && G.mode !== 'clear'; t += STEP) step(G, botInput(G, b), STEP);
            flushEvents();
        },
        /** Jump the road: handy for screenshots of a boss. */
        warp(dist) { G.dist = dist; G.nextRow = Math.max(G.nextRow, dist + 30); G.nextHouse = [Math.max(G.nextHouse[0], dist + 10), Math.max(G.nextHouse[1], dist + 18)]; },
        setFast(n) { if (DEBUG) FAST = Math.max(1, Math.min(40, n)); },
        save: () => saveGame(G),
        hasSave,
        startDistrict: (i) => { startDistrict(G, i, true); view.setLook(DISTRICTS[i].look); },
    };
}
