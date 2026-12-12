// One More Spin: the entry point. Boots the view, sends the player's commands to the sim, and plays the sim's
// events back one at a time: the reels spin and stop, then the wins, the curses, the letters and the hauntings follow
// in order. The HUD shows each event's snapshot as it plays (D, the display state), so nothing jumps ahead of the
// reels. Memories, the final choice and the endings are screens the playback waits on.
//
// ?debug=1 exposes window.__oms for the dev/ harnesses (see dev/README.md).

import { SAVE_KEY, VERSION, BETS, MAX_FRAME } from './config.js';
import { makeCloud, snapshot, restore, snapValue } from '../../lib/core/cloud.js';
import { makeCloudUI } from '../../lib/core/cloud-ui.js';
import { View } from './view/view.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import * as Save from './save.js';
import { newGame, act, lettersNeeded } from './sim/game.js';
import { makeBot, botCommand } from './sim/bot.js';
import { BARKS, MEMORIES, FINAL, ENDINGS } from './sim/data/story.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(20, +(params.get('fast') || 1))) : 1;
const $ = (id) => document.getElementById(id);
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const settings = Save.loadSettings();
let profile = Save.loadProfile();
const audio = new Audio();
audio.setVolumes(settings.sfx, settings.music, settings.voice);
const input = new Input();
const view = new View($('view'));
const applyView = () => { view.calm = settings.calm || reducedMotion; view.speed = settings.speed * FAST; };
applyView();
const ui = new UI({
    audio, settings,
    onSettings: (s) => { Save.saveSettings(s); audio.setVolumes(s.sfx, s.music, s.voice); applyView(); },
    onErase: () => { Save.clearSave(); refreshTitle(); },
});

let G = null;
let D = null;                 // the display state: the counters as of the event playing now
let mode = 'title';           // title | play | over
const queue = [];             // sim events waiting to be played back
let waitUntil = 0;
let blocking = null;          // memory | final | ending: the playback waits for the player
let replaying = false;        // the memory screen is showing a page from the logbook
let hurry = false;            // the player pressed spin during playback: play the rest quickly
let instant = false;          // debug: play events back with no waiting
let time = 0, last = performance.now();
let bot = null, botT = 0;
let lastBark = -99;
let dirty = false;            // events were drained since the display last caught up with the sim
const timers = [];
const seen = {};              // a count of every sim event drained, for the tests

function displayFrom(g) {
    return {
        coins: g.coins, unrest: g.unrest, letters: g.letters, memory: g.memory, need: lettersNeeded(g), bet: g.bet,
        haunt: g.haunt?.kind || null, phase: g.phase, pending: g.pending, holdOffered: g.holdOffered, holds: g.holds.slice(),
    };
}
const busy = () => queue.length > 0 || time < waitUntil || view.reelsBusy() || !!blocking;
const later = (sec, fn) => { if (instant) fn(); else timers.push({ at: time + sec, fn }); };

// ------------------------------------------------------------------ menus
function refreshTitle() {
    $('btn-continue').hidden = !Save.hasSave();
    $('btn-new').textContent = Save.hasSave() ? 'Start Again' : 'Drop a Coin';
    $('btn-new').classList.toggle('primary', !Save.hasSave());
}
refreshTitle();
ui.openScreen('title');

// cloud saves (lib/core/cloud.js + cloud-ui.js): one sign-in for every game on the site; this game's rows are 'game-171'.
const cloud = makeCloud({ game: 'game-171' });
const cloudUI = makeCloudUI(cloud, {
    getSave: () => { if (mode === 'play' && G) Save.saveGame(G); return snapshot(SAVE_KEY); },
    applySave: (snap) => { restore(snap); cloudUI.reload(); },
    summary: (snap) => {
        const s = snapValue(snap, SAVE_KEY)?.data;
        const p = snapValue(snap, SAVE_KEY + '.profile');
        const bits = [];
        if (s) bits.push(`${s.coins} coins · memory ${s.memory} of 8`);
        if (p?.endings?.length) bits.push(`${p.endings.length} of 2 endings`);
        return bits.join(' · ') || 'One More Spin';
    },
    hasGame: () => mode === 'play' || !!snapshot(SAVE_KEY),
    version: VERSION,
});
cloudUI.boot();
audio.play('title');
audio.loop('waves', true, 0.6);

const unlock = () => audio.init();
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true });

function menuAct(act) {
    audio.ui('click');
    if (act === 'new') { Save.clearSave(); startGame(newGame((Date.now() ^ (Math.random() * 1e9)) >>> 0), true); }
    else if (act === 'continue') {
        const g = Save.loadGame();
        if (g) startGame(g, false); else { ui.toast('That save could not be read.'); Save.clearSave(); refreshTitle(); }
    } else if (act === 'resume') ui.closeScreen('pause');
    else if (act === 'quit') { if (G && !G.over) Save.saveGame(G); cloudUI.autosave({ force: true }); toTitle(); }
    else if (act === 'cloud') cloudUI.open();
    else if (act === 'logbook') { ui.fillLogbook(profile, openLogbookPage); ui.openScreen('logbook'); }
    else ui.openScreen(act);
}
for (const id of ['title-menu', 'pause-menu']) {
    $(id).addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) menuAct(b.dataset.act); });
}
function openLogbookPage(n) {
    replaying = true;
    ui.showMemory(n, { replay: true });
    audio.say(MEMORIES[n - 1].vo, { force: true });
}

// ------------------------------------------------------------------ the game
function startGame(g, fresh) {
    G = g;
    D = displayFrom(G);
    queue.length = 0; timers.length = 0; waitUntil = 0; blocking = null; hurry = false;
    view.sync(G, D);
    mode = 'play';
    for (const s of [...ui.stack]) ui.closeScreen(s);
    ui.showPlay(true);
    view.resize();
    ui.hud(D, false);
    audio.play(D.haunt ? 'haunt' : 'play');
    if (G.phase === 'memory') { blocking = 'memory'; ui.showMemory(G.memory); audio.play('memory'); }
    else if (G.phase === 'final') { blocking = 'final'; ui.showFinal(G.bound); audio.play('memory'); }
    else if (fresh) later(0.6, () => bark('greet', 1, true));
    if (fresh) Save.saveGame(G);
}
function toTitle() {
    mode = 'title';
    bot = null;
    for (const s of [...ui.stack]) ui.closeScreen(s);
    ui.showPlay(false);
    ui.hushWhisper();
    audio.hush();
    audio.loop('reels', false);
    refreshTitle();
    ui.openScreen('title');
    audio.play('title');
}

/** A command from the player. Ignored while the machine is still playing something back (a press of spin hurries it). */
function send(cmd) {
    if (mode !== 'play' || !G) return false;
    if (busy()) { if (cmd.t === 'spin' || cmd.t === 'collect') hurry = true; return false; }
    if (ui.anyScreen()) return false;
    const ok = act(G, cmd);
    // play back what takes no time (a stake change, a hold) at once: left queued until the next frame, it made the
    // machine look busy, and a second press in the same frame (a quick double tap of +) was dropped
    if (ok) { drain(); pump(); }
    else if (cmd.t === 'spin' && G.phase === 'pending') return send({ t: 'collect' });
    return ok;
}
/** A command from a story page (memory, final): the page closes and the playback carries on. */
function storyAct(cmd) {
    if (!G || !act(G, cmd)) return false;
    const was = blocking;
    blocking = null;
    if (was) ui.closeScreen(was);
    audio.hush();
    drain();
    return true;
}
function drain() {
    dirty = true;
    for (const e of G.events) { queue.push(e); seen[e.type] = (seen[e.type] || 0) + 1; }
    G.events.length = 0;
}

function bark(key, chance = 1, force = false) {
    const b = BARKS[key];
    if (!b || (!force && Math.random() > chance) || (!force && time - lastBark < 7)) return;
    lastBark = time;
    ui.whisper(b.line, 4.5);
    audio.say(b.vo, { force: true });
}

const HAUNT_NAMES = { possess: 'Possession', storm: 'The Storm', tithe: 'The Tithe', whisper: 'The Song' };
const ARMED_WHISPER = {
    possess: 'The glass frosts over. He wants a reel of his own.',
    storm: 'Thunder, far out at sea. The next spin pays double.',
    tithe: 'Water seeps between the planks. The sea wants its share.',
    whisper: 'Faint singing, from across the bay.',
};

/** Play one event back. Returns how long to wait before the next. */
function play(e) {
    if (e.s) Object.assign(D, { coins: e.s.coins, unrest: e.s.unrest, letters: e.s.letters, memory: e.s.memory, need: e.s.need, bet: e.s.bet });
    switch (e.type) {
        case 'spin':
            D.haunt = null; D.holdOffered = false; D.holds = [false, false, false]; D.phase = 'spin';
            ui.hushWhisper();
            audio.cue('lever');
            if (instant) { view.sync({ stops: e.stops, holds: [false, false, false], last: { possessReel: e.possessReel, grid: e.grid } }, D); return 0; }
            audio.loop('reels', true, 0.7);
            return view.spin(e);
        case 'haunted':
            ui.banner(HAUNT_NAMES[e.kind] + (e.took ? `  −${e.took}` : ''), 'ghost');
            audio.cue(e.kind === 'whisper' ? 'whisper' : e.kind === 'possess' ? 'haunt' : e.kind);
            if (e.kind !== 'possess') bark(e.kind, 1, true);
            return view.haunted(e);
        case 'curse':
            ui.banner(`Hask's Curse  −${e.took}`, 'blood');
            audio.cue('curse');
            bark('curse', 0.7);
            ui.bump('hud-coins');
            return view.showCurse(e);
        case 'letters':
            audio.cue('letter');
            later(0.9, () => ui.bump('hud-letters'));
            if ((seen.letters || 0) <= 1) bark('letter', 1); else bark('letter', 0.25);
            return view.showLetters(e);
        case 'win':
            D.phase = 'pending'; D.pending = e.total;
            audio.cue(e.big ? 'jackpot' : 'coins');
            ui.banner(`+${e.total}${e.storm ? ' ×2' : ''}`);
            if (e.big) bark('bigwin', 1, true); else bark('win', 0.35);
            later(1.6, () => { if (D.phase === 'pending') bark('offer', 0.3); });
            return view.showWins(e);
        case 'holds':
            D.holdOffered = true;
            audio.cue('hold', { rate: 1.3 });
            if (!seen.holdTip) { seen.holdTip = 1; ui.toast('The reels hum: hold one or two for the next spin.'); }
            return 0.2;
        case 'haunt':
            D.haunt = e.kind; D.holdOffered = false; D.holds = [false, false, false];
            audio.cue('haunt');
            ui.whisper(ARMED_WHISPER[e.kind], 4);
            if (e.kind === 'possess') later(1.2, () => bark('possess', 1, true));
            return view.armed(e);
        case 'memory': {
            D.phase = 'memory';
            audio.cue('bell');
            blocking = 'memory';
            if (!profile.memories.includes(e.n)) { profile.memories.push(e.n); Save.saveProfile(profile); }
            later(instant ? 0 : 1.1, () => {
                if (blocking !== 'memory') return;
                ui.showMemory(e.n);
                audio.play('memory');
                audio.say(MEMORIES[e.n - 1].vo, { force: true });
            });
            return 0;
        }
        case 'read':
            D.phase = 'idle';
            return 0.3;
        case 'final':
            D.phase = 'final';
            blocking = 'final';
            later(instant ? 0 : 0.6, () => {
                if (blocking !== 'final') return;
                ui.showFinal(e.bound);
                audio.play('memory');
                audio.say(FINAL.vo, { force: true });
            });
            return 0;
        case 'oneMore':
            D.phase = 'idle';
            ui.banner('One more…', 'ghost');
            audio.cue('haunt');
            return 1.2;
        case 'ending': {
            mode = 'over';
            blocking = 'ending';
            Save.clearSave();
            if (!profile.endings.includes(e.ending)) { profile.endings.push(e.ending); Save.saveProfile(profile); }
            cloudUI.autosave({ force: true });
            const end = ENDINGS[e.ending];
            later(instant ? 0 : 0.8, () => {
                ui.showEnding(e.ending, G);
                audio.play(e.ending === 'free' ? 'end' : 'haunt');
                audio.say(end.vo, { force: true });
            });
            return 0;
        }
        case 'rescue':
            audio.cue('rescue');
            bark('rescue', 1, true);
            ui.bump('hud-coins');
            return view.rescue(Math.min(12, e.coins));
        case 'bet':
            if (e.forced) ui.toast(`Your stake drops to ${BETS[e.n].cost} ${BETS[e.n].cost === 1 ? 'coin' : 'coins'}.`);
            return 0;
        case 'hold':
            D.holds[e.reel] = e.on;
            view.setHolds(D.holds);
            audio.cue('hold');
            return 0;
        case 'collect':
            D.phase = 'idle'; D.pending = 0;
            audio.cue('coins');
            ui.bump('hud-coins');
            if (e.amount >= 20) bark('collect', 0.3);
            return view.collect(e.amount);
        case 'gamble':
            D.phase = e.win ? 'pending' : 'idle';
            D.pending = e.win ? e.pending : 0;
            audio.cue('flip');
            later(1.0, () => {
                ui.banner(e.win ? `×2  ${e.pending}` : 'Lost', e.win ? '' : 'blood');
                if (e.win) { audio.cue('coins'); bark('gambleWin', 0.6); } else { audio.cue('sink'); bark('gambleLose', 0.6); }
            });
            return view.gamble(e);
        default:
            return 0;
    }
}

function pump() {
    while (!blocking && queue.length && time >= waitUntil && !view.reelsBusy()) {
        const e = queue.shift();
        const d = play(e);
        waitUntil = time + (instant ? 0 : d / (hurry ? 3 : 1));
    }
    if (dirty && mode === 'play' && !queue.length && !blocking && time >= waitUntil && !view.reelsBusy()) {
        // everything has played: the display catches up with the sim exactly, and the game is saved
        dirty = false;
        hurry = false;
        Object.assign(D, displayFrom(G));
        view.setHolds(D.holds);
        Save.saveGame(G);
        audio.play(D.haunt ? 'haunt' : 'play');
    }
}

view.hooks.reelStop = (r, lastOne, possessed) => {
    audio.cue('stop', { rate: 0.95 + r * 0.05 });
    if (possessed) audio.cue('possess');
    if (lastOne) audio.loop('reels', false);
};

// ------------------------------------------------------------------ controls
const dockBtn = (id, fn) => $(id).addEventListener('click', (e) => { audio.init(); fn(); if (e.detail) e.currentTarget.blur(); });
dockBtn('btn-spin', () => send({ t: 'spin' }));
dockBtn('btn-collect', () => send({ t: 'collect' }));
dockBtn('btn-heads', () => send({ t: 'gamble', call: 'heads' }));
dockBtn('btn-tails', () => send({ t: 'gamble', call: 'tails' }));
dockBtn('bet-down', () => { if (G) send({ t: 'bet', n: G.bet - 1 }); });
dockBtn('bet-up', () => { if (G) send({ t: 'bet', n: G.bet + 1 }); });
document.querySelectorAll('.hold').forEach((b) => b.addEventListener('click', (e) => { send({ t: 'hold', reel: +b.dataset.reel }); if (e.detail) b.blur(); }));
$('btn-pause').addEventListener('click', () => pause());
$('view').addEventListener('pointerdown', (e) => {
    if (mode === 'play' && !ui.anyScreen() && view.onLever(e.clientX, e.clientY)) { audio.init(); send({ t: 'spin' }); }
});
$('memory-next').addEventListener('click', () => {
    audio.ui('click');
    if (replaying) { replaying = false; audio.hush(); ui.closeScreen('memory'); return; }
    storyAct({ t: 'read' });
});
$('memory-replay').addEventListener('click', () => {
    const n = +$('memory-kicker').textContent.match(/\d+/)?.[0];
    if (n) audio.say(MEMORIES[n - 1].vo, { force: true });
});
$('final-walk').addEventListener('click', () => { audio.ui('click'); storyAct({ t: 'choose', c: 'walk' }); });
$('final-spin').addEventListener('click', () => { audio.ui('click'); storyAct({ t: 'choose', c: 'spin' }); });
$('ending-done').addEventListener('click', () => { audio.ui('click'); blocking = null; toTitle(); });

function pause() {
    if (mode !== 'play' || ui.anyScreen()) return;
    audio.ui('open');
    ui.openScreen('pause');
}

function handleInput() {
    for (const a of input.take()) {
        if (ui.anyScreen()) {
            if (a === 'up') ui.moveFocus(-1);
            else if (a === 'down') ui.moveFocus(1);
            else if (a === 'pause') {
                const top = ui.top();
                if (top === 'pause') ui.closeScreen('pause');
                else if (top === 'memory' && replaying) { replaying = false; audio.hush(); ui.closeScreen('memory'); }
                else if (!['title', 'memory', 'final', 'ending'].includes(top)) ui.closeTop();
            }
            continue;
        }
        if (mode !== 'play' || !G) continue;
        switch (a) {
            case 'spin': send({ t: G.phase === 'pending' ? 'collect' : 'spin' }); break;
            case 'heads': send({ t: 'gamble', call: 'heads' }); break;
            case 'tails': send({ t: 'gamble', call: 'tails' }); break;
            case 'hold0': case 'hold1': case 'hold2': send({ t: 'hold', reel: +a.slice(4) }); break;
            case 'betDown': send({ t: 'bet', n: G.bet - 1 }); break;
            case 'betUp': send({ t: 'bet', n: G.bet + 1 }); break;
            case 'pause': pause(); break;
            default: break;
        }
    }
}

// ------------------------------------------------------------------ the loop
function frame(now) {
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    time += dt;
    handleInput();
    for (let i = timers.length - 1; i >= 0; i--) if (time >= timers[i].at) { const t = timers.splice(i, 1)[0]; t.fn(); }
    if (bot && mode === 'play' && !ui.isOpen('pause')) {
        botT -= dt;
        if (botT <= 0 && !queue.length && time >= waitUntil && !view.reelsBusy()) {
            botT = 0.35 / FAST;
            const cmd = botCommand(G, bot);
            if (G.phase === 'memory' || G.phase === 'final') { if (ui.isOpen('memory') || ui.isOpen('final')) storyAct(cmd); }
            else if (!blocking) send(cmd);
        }
    }
    pump();
    if (mode === 'play' || mode === 'over') {
        view.frame(dt, time, D);
        ui.hud(D, busy());
        ui.placeHolds(view);
        ui.placeWhisper(view);
    } else view.frame(dt, time, { unrest: 30, haunt: null, bet: 1 });
    requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (G && mode === 'play') Save.saveGame(G); cloudUI.autosave({ keepalive: true }); }
});
window.addEventListener('pagehide', () => { if (G && mode === 'play') Save.saveGame(G); });

requestAnimationFrame((t) => { last = t; frame(t); });

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    window.__oms = {
        get G() { return G; },
        get D() { return D; },
        get mode() { return mode; },
        get blocking() { return blocking; },
        get queue() { return queue.map((e) => e.type); },
        seen, view, ui, audio, input,
        start(seed = 1) { Save.clearSave(); startGame(newGame(seed), true); return G; },
        act: (cmd) => send(cmd),
        story: (cmd) => storyAct(cmd),
        busy,
        instant(on = true) { instant = on; },
        autoplay(on = true, opts = {}) { bot = on ? makeBot({ skill: 1, greed: 0.3, ending: 'walk', seed: 7, ...opts }) : null; },
        /** Play n bot commands at once, events played back instantly; story pages are answered by the bot. Stops early
         *  when stop(G) is true. */
        ff(n = 50, opts = {}, stop = null) {
            const b = makeBot({ skill: 1, greed: 0.3, ending: 'walk', seed: 11, ...opts });
            const was = instant;
            instant = true;
            for (let i = 0; i < n && G && !G.over; i++) {
                if (stop && stop(G)) break;
                const cmd = botCommand(G, b);
                if (G.phase === 'memory' || G.phase === 'final') storyAct(cmd);
                else { waitUntil = 0; if (!act(G, cmd)) break; drain(); }
                pump();
            }
            pump();
            instant = was;
            return G;
        },
        save: () => Save.saveGame(G),
        hasSave: () => Save.hasSave(),
        profile: () => profile,
    };
}
