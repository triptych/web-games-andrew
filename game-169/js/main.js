// SUPERNOVA SQUADRON — entry point. Boots the view, runs the fixed-step simulation, routes input and events,
// plays the story (scenes pause the game; radio calls don't) and moves between title, play, game over and victory.
//
// ?debug=1 exposes window.__ss for the dev/ harnesses; &fast=N runs N× simulation per frame; &noscenes=1 skips
// the story scenes (the radio calls still play).

import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { SAVE_KEY, VERSION, STEP, MAX_FRAME } from './config.js';
import { View } from './view/view.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { SCENES, COMMS, CALLS } from './story.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave, loadBest, saveBest } from './save.js';
import { newGame, step, continueGame, jumpTo } from './sim/game.js';
import { makeBot, botInput } from './sim/bot.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(40, +(params.get('fast') || 1))) : 1;
let SCENES_ON = !(DEBUG && params.get('noscenes') === '1');
const DRAG_GAIN = 1.25;          // the ship moves a little further than the finger, so a thumb can cross the field

const settings = loadSettings();
const audio = new Audio();
audio.setVolumes(settings);
const input = new Input();
const view = new View(document.getElementById('view'));
const ui = new UI({
    audio, settings,
    onSettings: (s) => { saveSettings(s); audio.setVolumes(s); view.reduced = !s.shake || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches; updateTouch(); },
    onDeleteSave: () => { clearSave(); refreshTitle(); },
});
view.reduced = !settings.shake || view.reduced;

let G = newGame(1);
let mode = 'title';              // title | play | over | victory
let acc = 0, time = 0, vtime = 0, stime = 0, last = performance.now(), saveT = 0;
let bot = null;
let wasRunning = false;
let seen = new Set();            // story scenes already shown this game
const pending = [];              // scenes waiting their turn: { key, at, art, then }, at on the story clock
// The story clock runs at the simulation's speed (×FAST under test), so a scene's delay keeps its place among
// the game's own beats: the boss's last words always come before the victory fanfare.
const cool = {};                 // radio call cooldowns, by key
let pendingGo = false;
let quietUntil = 0;              // real time until which bomb and Nova presses are swallowed (a scene just closed)
const counts = {};               // every sim event drained, for the tests

// ------------------------------------------------------------------ menus
function refreshTitle() {
    document.getElementById('btn-continue').hidden = !hasSave();
    const b = loadBest();
    document.getElementById('best').textContent = b.score ? `Best: ${b.score.toLocaleString()}  ·  reached sector ${b.sector}${b.won ? '  ·  ☀ the sun is saved' : ''}` : '';
}
refreshTitle();
ui.openScreen('title');
audio.playMusic('title');

const unlock = () => audio.init();
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true });

document.getElementById('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const act = b.dataset.act;
    if (act === 'cloud') { cloudUI.open(); return; }
    if (act === 'new') startGame(newGame((Date.now() % 1e9) | 0), [], true);
    else if (act === 'continue') {
        const s = loadGame();
        if (s) startGame(s.G, s.seen, false); else ui.toast('That save could not be read.');
    } else ui.openScreen(act);
});
document.getElementById('pause-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const act = b.dataset.act;
    if (act === 'resume') ui.closeScreen('pause');
    else if (act === 'cloud') cloudUI.open();
    else if (act === 'quit') { saveGame(G, [...seen]); cloudUI.autosave({ force: true }); toTitle(); }
    else ui.openScreen(act);
});
document.getElementById('btn-pause').addEventListener('click', () => pause());
document.getElementById('over-continue').addEventListener('click', () => {
    audio.ui('click');
    continueGame(G);
    ui.closeScreen('over');
    mode = 'play';
    ui.showHud(true);
    updateTouch();
    audio.playMusic(musicFor(G));
    document.activeElement?.blur?.();
    input.flush();
});
document.getElementById('over-quit').addEventListener('click', () => { audio.ui('click'); clearSave(); toTitle(); });
document.getElementById('victory-again').addEventListener('click', () => { audio.ui('click'); startGame(newGame((Date.now() % 1e9) | 0), [], true); });
document.getElementById('victory-home').addEventListener('click', () => { audio.ui('click'); toTitle(); });

function musicFor(g) {
    if (g.phase === 'boss' || (g.phase === 'warning' && g.enemies.some((e) => e.kind === 'boss' && e.armed))) return 'boss';
    if (g.phase === 'sectorclear' || g.phase === 'ending') return 'victory';
    return g.sector >= 3 ? 'stage2' : 'stage1';
}

function startGame(g, seenList, fresh) {
    G = g;
    seen = new Set(seenList);
    pending.length = 0;
    for (const k of Object.keys(cool)) delete cool[k];
    for (const id of [...ui.stack]) ui.closeScreen(id);
    document.activeElement?.blur?.();
    mode = 'play';
    acc = 0;
    input.flush();
    input.enabled = true;
    view.reset(G);
    ui.showHud(true);
    updateTouch();
    audio.playMusic(musicFor(G));
    if (fresh) {
        seen.add('intro'); seen.add('sector0');
        if (SCENES_ON) ui.playScene([...SCENES.intro, ...SCENES.sector0], { art: 'intro', onEnd: () => { pendingGo = true; input.flush(); quietUntil = time + 0.25; } });
        else pendingGo = true;
    }
    saveGame(G, [...seen]);
}

function toTitle() {
    for (const id of [...ui.stack]) ui.closeScreen(id);
    if (ui.inScene()) ui.endScene();
    mode = 'title';
    input.enabled = false;
    ui.showHud(false);
    G = newGame(1);
    view.reset(G);
    refreshTitle();
    ui.openScreen('title');
    audio.playMusic('title');
}

function pause() {
    if (mode !== 'play' || ui.anyScreen() || ui.inScene()) return;
    audio.ui('open');
    saveGame(G, [...seen]);
    ui.openScreen('pause');
}

function updateTouch() {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    ui.setTouch(settings.touch === 'on' || (settings.touch === 'auto' && (coarse || input.lastDevice === 'touch')));
}
input.onTouch = updateTouch;
input.bindDrag(document.getElementById('view'));
input.bindButton(document.getElementById('btn-bomb'), () => input.pressBomb());
input.bindButton(document.getElementById('btn-nova'), () => input.pressNova());

// ------------------------------------------------------------------ input routing
function handlePresses() {
    const press = input.next();
    if (!press) return;
    const key = press.key;
    if (ui.inScene()) {
        if (key === 'Enter' || key === 'Space' || key === 'KeyZ' || key === 'KeyX') ui.advance();
        else if (key === 'Escape') ui.endScene();
        return;
    }
    if (ui.anyScreen()) {
        if (key === 'ArrowDown') ui.moveFocus(1);
        else if (key === 'ArrowUp') ui.moveFocus(-1);
        else if ((key === 'Escape' || key === 'KeyP') && !['title', 'over', 'victory'].includes(ui.top())) { audio.ui('close'); ui.closeTop(); }
        else if (key === 'Enter' && press.pad) document.activeElement?.click?.();
        return;
    }
    if (mode === 'play' && (key === 'Escape' || key === 'KeyP')) pause();
}

// ------------------------------------------------------------------ the story
function scene(key, { art = null, delay = 0, then = null } = {}) {
    if (seen.has(key) || !SCENES[key]) { then?.(); return; }
    seen.add(key);
    if (!SCENES_ON) { then?.(); return; }
    pending.push({ key, at: stime + delay, art, then });
}
function runPending() {
    if (!pending.length || ui.inScene() || ui.anyScreen()) return;
    const p = pending[0];
    if (stime < p.at) return;
    pending.shift();
    ui.playScene(SCENES[p.key], { art: p.art, onEnd: () => { input.flush(); quietUntil = time + 0.25; p.then?.(); } });
}

/** A radio call: picks a line, respects its cooldown; prio 1 cuts in over chatter. */
function comm(key, { cd = 8, prio = 0 } = {}) {
    const list = COMMS[key];
    if (!list || (cool[key] || 0) > time) return;
    if (prio === 0 && audio.talking()) return;
    cool[key] = time + cd;
    const line = list[(Math.random() * list.length) | 0];
    ui.comm(line);
    audio.voice(line.vo, prio).then((d) => { if (d) ui.comm(line, d); });
}
/** A radio call a beat after the event that set it off, dropped if the game has moved on to a menu or a scene. */
function later(ms, fn) { const g = G; setTimeout(() => { if (G === g && mode === 'play' && !ui.inScene()) fn(); }, ms); }
function call(key) { const c = CALLS[key]; if (c) audio.announce(c.vo); }

function story(ev) {
    for (const e of ev) {
        switch (e.type) {
            case 'sector': if (e.n > 0) scene('sector' + e.n, { delay: 0.2, then: () => { pendingGo = true; } }); audio.playMusic(musicFor(G)); break;
            case 'wave': if (e.set === 'swarm') comm('swarm', { cd: 20, prio: 1 }); else if (e.set) comm('elites', { cd: 20, prio: 1 }); break;
            case 'warning': call('warning'); later(900, () => comm('boss', { cd: 5, prio: 1 })); break;
            case 'bossready': scene('boss' + G.sector, { delay: 0.1 }); break;
            case 'bossphase': if (e.bk === 'vorgoth') comm(e.phase === 1 ? 'phase' : 'vhurt', { cd: 3, prio: 1 }); break;
            case 'sectorclear': call('stage'); scene('bossdown' + e.sector, { delay: 2.4 }); break;
            case 'waveclear': call(e.perfect ? 'perfect' : 'wave'); later(700, () => comm(e.perfect ? 'perfect' : 'waveclear', { cd: 25 })); break;
            case 'pickup':
                if (e.kind === 'P' && G.player.power < 5) comm('powerup', { cd: 14 });
                else if (e.kind === 'S') comm('shield', { cd: 12 });
                else if (e.kind === 'W') comm('wingman', { cd: 12, prio: 1 });
                else if (e.kind === 'G') comm('magnet', { cd: 15 });
                else if (e.kind === 'R') comm('rapid', { cd: 15 });
                break;
            case 'maxpower': call('maxpower'); comm('maxpower', { cd: 30, prio: 1 }); break;
            case 'hurt': if (e.shield === 0) comm('lowhp', { cd: 10, prio: 1 }); else comm('hurt', { cd: 7 }); break;
            case 'pdie': if (!G.over) comm('lifelost', { cd: 4, prio: 1 }); break;
            case 'combo': if (e.chain % 30 === 0) call('combo'); comm('combo', { cd: 14 }); break;
            case 'novaready': comm('novaready', { cd: 10, prio: 1 }); break;
            case 'nova': call('nova'); later(600, () => comm('nova', { cd: 0 })); break;
            case 'bomb': comm('bomb', { cd: 10 }); break;
            case '1up': call('1up'); comm('1up', { cd: 5, prio: 1 }); break;
            case 'continue': comm('continue', { cd: 0, prio: 1 }); break;
            case 'over':
                if (!G.won) {
                    call('gameover');
                    mode = 'over';
                    saveBest(G);
                    scene('gameover', { delay: 1.2, then: showOver });
                    seen.delete('gameover');        // it may play after every game over
                }
                break;
            case 'victory':
                call('victory');
                mode = 'victory';
                saveBest(G);
                clearSave();
                audio.playMusic('victory');
                scene('ending', { art: 'ending', delay: 2.5, then: showVictory });
                break;
            default: break;
        }
    }
}

function showOver() {
    ui.showHud(false);
    document.getElementById('over-text').innerHTML = `Score <b>${G.score.toLocaleString()}</b>  ·  sector ${G.sector + 1}${G.continues ? `  ·  continues ${G.continues}` : ''}`;
    ui.openScreen('over');
}
function showVictory() {
    ui.showHud(false);
    input.enabled = false;
    const s = G.stats;
    document.getElementById('victory-stats').innerHTML =
        `Final score <b>${G.score.toLocaleString()}</b><br>Ships blasted <b>${s.kills.toLocaleString()}</b> · best chain <b>${G.bestChain}</b><br>` +
        `Star medals <b>${s.stars}</b> · grazes <b>${s.grazes}</b> · Supernovas <b>${s.novas}</b><br>Ships lost <b>${s.deaths}</b>${G.continues ? ` · continues <b>${G.continues}</b>` : ''}`;
    ui.openScreen('victory');
    refreshTitle();
}

// ------------------------------------------------------------------ events
function flushEvents() {
    if (!G.events.length) return;
    const ev = G.events.splice(0);
    for (const e of ev) counts[e.type] = (counts[e.type] || 0) + 1;
    view.onEvents(G, ev);
    audio.onEvents(G, ev);
    if (mode !== 'title') story(ev);
}

// ------------------------------------------------------------------ frame loop
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    time += dt;
    stime += dt * FAST;
    handlePresses();
    ui.tick(dt);
    runPending();

    const running = (mode === 'play' || mode === 'victory' || mode === 'over') && !ui.anyScreen() && !ui.inScene() && !(mode === 'over' && G.over);
    if (running && !wasRunning) input.flush();
    wasRunning = running;
    if (running) {
        if (pendingGo && !pending.length) { pendingGo = false; call('go'); }
        acc += dt * FAST;
        let n = 0;
        const sc = view.scale || 1;
        while (acc >= STEP && n < 12 * FAST) {
            if (time < quietUntil) input.consumeEdges();
            const raw = bot ? botInput(G, bot) : input.state();
            const inp = bot ? raw : { ...raw, dx: (raw.dx / sc) * DRAG_GAIN, dy: (raw.dy / sc) * DRAG_GAIN };
            step(G, inp, STEP);
            input.consumeEdges();
            acc -= STEP;
            n++;
        }
        saveT += dt;
        if (saveT > 20 && mode === 'play') { saveT = 0; saveGame(G, [...seen]); cloudUI.autosave(); }
    } else acc = 0;
    flushEvents();
    // the field keeps drifting under a scene or the game over sheet; only Pause freezes it
    const vdt = ['pause', 'howto', 'settings'].includes(ui.top()) && mode !== 'title' ? 0 : dt;
    vtime += vdt;
    view.frame(G, vdt, vtime, { hud: mode !== 'title' });
    if (mode === 'play') ui.hud(G);
}

document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('pagehide', () => { if (mode === 'play') saveGame(G, [...seen]); });

const cloudUI = setupCloudSave({
    game: 'game-169', keys: SAVE_KEY, version: VERSION,
    summary: (s) => `Score ${s.data.score}`,
    flush: () => { if (mode === 'play' && G) saveGame(G, [...seen]); },
});

requestAnimationFrame((t) => { last = t; frame(t); });

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    window.__ss = {
        get G() { return G; },
        get mode() { return mode; },
        get seen() { return counts; },
        get story() { return [...seen]; },
        view, ui, audio, input,
        start(seed = 1) { startGame(newGame(seed), [], true); return G; },
        autoplay(on = true, skill = 1) { bot = on ? makeBot({ skill }) : null; },
        /** Run the sim ahead synchronously with the bot playing; events reach the view as usual. */
        ff(sec, skill = 1) { const b = makeBot({ skill }); for (let t = 0; t < sec && !G.over; t += STEP) { step(G, botInput(G, b), STEP); if (G.events.length > 400) flushEvents(); } flushEvents(); },
        /** Cut to a wave or a boss. Events still waiting (a start's "sector 0") are drained first, or they would
         *  cross-fade the backdrop straight back. */
        jump(s, w = 0) { flushEvents(); jumpTo(G, s, w); view.setSector(s, true); view.banners.length = 0; view.bg.warp = 0; audio.playMusic(musicFor(G)); },
        scenes(on) { SCENES_ON = on; if (!on && ui.inScene()) ui.endScene(); pending.length = 0; },
        skipScene() { if (ui.inScene()) ui.endScene(); },
        save: () => saveGame(G, [...seen]),
        hasSave,
    };
}
