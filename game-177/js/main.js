// WYRM ROM — entry point. Boots the views, runs the desktop's real-time clock (the dungeons are turn-based), routes
// input and events, measures time away, and moves between the title, the desktop and the folders.
//
// ?debug=1 exposes window.__wr for the dev/ harnesses; &fast=N runs the desktop clock N× as fast.

import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { SAVE_KEY, PAINT_KEY, VERSION, STEP, MAX_FRAME } from './config.js';
import { Desk } from './view/desk.js';
import { Crawl, W as DW, H as DH, viewHeightFor } from './view/crawl.js';
import { loadSprites, spriteStats } from './view/sprites.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave } from './save.js';
import { newGame, step, act, dragon, elName, stageName, summary, REGIONS, ELEMENTS, EL_IDS } from './sim/game.js';
import { makeBot, desktopCommand, pickRegion, dungeonCommand, botPlay } from './sim/bot.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(200, +(params.get('fast') || 1))) : 1;
const $ = (id) => document.getElementById(id);

// the page's height from visualViewport, never 100vh (game-058, game-067)
function setVh() {
    const vv = window.visualViewport;
    document.documentElement.style.setProperty('--vh', `${Math.round(vv ? vv.height : innerHeight)}px`);
}
setVh();
window.addEventListener('resize', setVh);
window.visualViewport?.addEventListener('resize', setVh);

const settings = loadSettings();
const audio = new Audio();
audio.setVolumes(settings);
const input = new Input();
const desk = new Desk($('desk-cv'));
const crawl = new Crawl($('dun-cv'), $('minimap'));
crawl.shakeOn = settings.shake && !window.A11Y?.reducedMotion;
crawl.fast = FAST;

let G = null;
let mode = 'title';          // title | play
let layer = null;            // desk | dun, what is on screen
let acc = 0, time = 0, last = performance.now(), saveT = 0, slowT = 0, areaT = 0;
let bot = null, botT = 0;
let pendingEnding = false;
let hiddenAt = 0;
const seen = {};             // a count of every sim event drained, for the tests

const ui = new UI({
    audio, settings,
    onSettings: (s) => { saveSettings(s); audio.setVolumes(s); crawl.shakeOn = s.shake && !window.A11Y?.reducedMotion; },
    onDeleteSave: () => { clearSave(); refreshTitle(); },
    handlers: { G: () => G, cmd, enter, speak: (vo) => audio.voice(vo) },
});
loadSprites(() => { ui.winHtml = ''; });

// ------------------------------------------------------------------ title and menus
function refreshTitle() { $('btn-continue').hidden = !hasSave(); }
refreshTitle();
ui.openScreen('title');
audio.music.want = 'desktop';
const unlock = () => { audio.init(); };
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true });

$('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'cloud') cloudUI.open();
    else if (a === 'new') { if (hasSave()) ui.openScreen('newgame'); else boot(newGame((Date.now() % 1e9) | 0), 0); }
    else if (a === 'continue') {
        const s = loadGame();
        if (s) boot(s.G, (Date.now() - s.savedAt) / 1000); else ui.toast('That save could not be read.');
    } else ui.openScreen(a);
});
$('newgame-yes').addEventListener('click', () => { audio.ui('click'); boot(newGame((Date.now() % 1e9) | 0), 0); });
$('pause-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'resume') ui.closeScreen('pause');
    else if (a === 'cloud') cloudUI.open();
    else if (a === 'quit') { save(); cloudUI.autosave({ force: true }); toTitle(); }
    else ui.openScreen(a);
});
$('btn-pause').addEventListener('click', () => pause());
$('btn-pause2').addEventListener('click', () => pause());
$('end-done').addEventListener('click', () => { audio.ui('click'); ui.closeScreen('ending'); audio.playMusic('desktop'); });

// ------------------------------------------------------------------ starting
const BOOT_LINES = ['WYRM BIOS v1.87  (C) 1987 Lumen Softworks', '', 'Memory test: 640K OK', 'Fixed disk: 10 MB', '', 'C:\\> WIN', ''];

/** Show the boot screen, then the desktop. away = seconds since the save was written. */
function boot(g, away, quick = false) {
    ui.closeAll();
    G = g;
    mode = 'play';
    layer = null;
    acc = 0;
    pendingEnding = false;
    input.flush();
    const first = !G.stats.runs && !G.t;
    const done = () => {
        if (!$('boot').hidden) ui.closeScreen('boot');
        document.activeElement?.blur?.();
        syncLayer();
        if (first) ui.msg({ title: 'WYRM.EXE', icon: '🥚', text: `A file called EGG.DAT hatched in your LAIR folder.\n\nIts name is ${dragon(G).name}. It is very small and very hungry, and it has already eaten part of your homework.\n\nOpen LAIR.EXE to look after it. When you are ready, open C:\\DOCS: something is chewing the files in there.` });
        if (away >= 60) welcomeBack(away);
        save();
    };
    if (quick) { done(); return; }
    $('boot-text').textContent = '';
    ui.openScreen('boot');
    audio.play('boot', { vol: 0.7 });
    let i = 0;
    const tick = () => {
        if ($('boot').hidden) return;
        if (i >= BOOT_LINES.length) { done(); return; }
        $('boot-text').textContent += BOOT_LINES[i++] + '\n';
        setTimeout(tick, i === 3 ? 380 : 150);
    };
    $('boot').onclick = () => { if (!$('boot').hidden) { i = BOOT_LINES.length; done(); } };
    tick();
}

function welcomeBack(sec) {
    if (!G || G.mode !== 'desktop') return;
    act(G, { t: 'away', sec: Math.floor(sec) });
    flushEvents();
}

function toTitle() {
    ui.closeAll();
    audio.stopVoice();
    mode = 'title';
    G = null;
    layer = null;
    ui.showMode('none');
    document.body.classList.remove('in-dun');
    $('desk-cv').hidden = false;
    refreshTitle();
    audio.playMusic('desktop');
    ui.openScreen('title');
}

const PAUSING = new Set(['pause', 'settings', 'howto', 'title', 'boot', 'ending', 'newgame']);
function pause() {
    if (mode !== 'play' || ui.stack.some((s) => PAUSING.has(s))) return;
    audio.ui('open');
    save();
    ui.openScreen('pause');
}
const paused = () => mode !== 'play' || ui.stack.some((s) => PAUSING.has(s));

function save() { if (G && mode === 'play') saveGame(G); }

// ------------------------------------------------------------------ commands
/** Do one command through the sim. Returns true if it did something. */
function cmd(c) {
    if (!G || mode !== 'play') return false;
    const did = act(G, c);
    if (did) desk.poke();
    flushEvents();
    return did;
}
function enter(ri) {
    ui.closeScreen('win');
    if (cmd({ t: 'enter', ri })) save();
}

/** Put the desktop or the dungeon on screen, whichever the game is in. */
function syncLayer() {
    if (!G) return;
    const want = G.mode === 'dungeon' ? 'dun' : 'desk';
    if (want === layer) return;
    layer = want;
    ui.showMode(want);
    document.body.classList.toggle('in-dun', want === 'dun');
    if (want === 'dun') { ui.closeScreen('win'); crawl.bigMap = false; $('minimap').classList.remove('big'); }
    else { ui.iconsHtml = ''; audio.playMusic(G.ended && pendingEnding ? 'ending' : 'desktop'); }
    if (want === 'dun') audio.playMusic(G.D?.last ? 'boss' : (G.D?.ri ?? 0) >= 3 ? 'deep' : 'dungeon');
    input.flush();
    areaT = 0;
}

// ------------------------------------------------------------------ events
function fragText(frags) {
    const list = EL_IDS.filter((e) => frags[e]).map((e) => `${frags[e]} ${ELEMENTS[e].file}`);
    return list.length ? ` and ${list.join(', ')}` : '';
}
function flushEvents() {
    if (!G || !G.events.length) return;
    const ev = G.events.splice(0);
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    desk.onEvents(G, ev);
    crawl.onEvents(G, ev);
    audio.onEvents(G, ev);
    if (G.mode === 'dungeon' || ev.some((e) => e.type === 'crash' || e.type === 'leave')) ui.dunEvents(G, ev);
    const d = dragon(G);
    for (const e of ev) {
        switch (e.type) {
            case 'say': ui.msg({ title: 'Old Dot, elder of the Bitlings', icon: 'dot', text: e.text, vo: e.vo }); break;
            case 'crash': {
                const R = REGIONS[e.ri];
                ui.msg({ title: 'Application Error', icon: '⚠️', gpf: true, text: `WYRM.EXE has caused a General Protection Fault in module ${R.path} at floor ${e.floor + 1}.\n\nThe computer rebooted. You kept ${e.bytes} KB${fragText(e.frags)}, and lost ${e.lost} KB.`, onClose: maybeEnding });
                save();
                break;
            }
            case 'leave': {
                const R = REGIONS[e.ri];
                const how = e.how === 'undo' ? 'UNDO.SPL lifts you out of' : e.how === 'boss' ? 'The exit carries you out of' : 'You climb out of';
                ui.msg({ title: R.path, icon: '📂', text: `${how} ${R.path} with ${e.bytes} KB${fragText(e.frags)}.${e.kills ? ` ${e.kills} monster${e.kills > 1 ? 's' : ''} deleted.` : ''}`, onClose: maybeEnding });
                save();
                break;
            }
            case 'change': ui.msg({ title: 'LAIR.EXE', icon: '✨', text: `${d.name} has eaten so much that it changed: it is a ${e.name} dragon now!\n\n${e.el2 ? 'A rare hybrid: its breath carries both elements.' : `${ELEMENTS[e.el].breath}: ${ELEMENTS[e.el].note}.`}` }); break;
            case 'levelup': if (e.grew && G.mode === 'desktop') ui.msg({ title: 'LAIR.EXE', icon: '🐉', text: `${G.dragons.find((x) => x.id === e.id)?.name} grew into a ${e.stage}!` }); else if (G.mode === 'desktop') ui.toast(`⬆ Level ${e.level}`); break;
            case 'hatch': ui.msg({ title: 'INCUB.EXE', icon: '🐣', text: `An egg hatched! Meet ${e.name}, ${e.el2 ? 'a rare ' : 'a '}${elName(G.dragons.find((x) => x.id === e.id))} dragon. Pick who comes along in LAIR.EXE.` }); save(); break;
            case 'egg': if (e.merged) ui.toast('🥚 A new egg is in the incubator'); break;
            case 'upgrade': ui.toast(`🔧 Installed: ${e.name}`); save(); break;
            case 'unlock': ui.toast(`📂 ${e.path} can be opened now`); break;
            case 'build': ui.toast(`🏠 The Bitlings built a ${e.building === 'mill' ? 'Data Mill' : e.building}`); save(); break;
            case 'ateFile': ui.toast(e.fed ? `🍪 ${d.name} ate ${e.name}` : `😱 ${d.name} got hungry and ate ${e.name}!`); break;
            case 'sneeze': if (!e.dungeon && e.burnt) ui.toast(`🔥 A sneeze toasted ${e.burnt} (+3 KB)`); break;
            case 'trash': ui.toast(`🗑 ${e.name} deleted (+2 KB)`); break;
            case 'away': {
                const h = e.sec >= 7200 ? `${Math.round(e.sec / 3600)} hours` : `${Math.round(e.sec / 60)} minutes`;
                const bits = [];
                if (e.files) bits.push(`${e.files} new junk file${e.files > 1 ? 's' : ''} turned up`);
                if (e.income) bits.push(`the Data Mill made ${e.income} KB`);
                ui.msg({
                    title: 'Welcome back', icon: '🖥️', text: `You were away ${h}. ${d.name} missed you${d.hunger < 40 ? ' and is hungry' : ''}.${bits.length ? `\n\nWhile you were gone ${bits.join(' and ')}.` : ''}${e.drawing ? `\n\n${d.name} has been busy in PAINT.EXE. It drew you something.` : ''}`,
                    buttons: e.drawing ? [{ label: 'Later' }, { label: 'Look', fn: () => { ui.paintTab = 'drawings'; ui.openWin('paint'); } }] : null,
                });
                break;
            }
            case 'ending': pendingEnding = true; save(); break;
            default: break;
        }
    }
    if (ui.win) ui.renderWin(G);
}
function maybeEnding() {
    if (!pendingEnding || !G) return;
    pendingEnding = false;
    setTimeout(() => ui.showEnding(G), 50);
}

// ------------------------------------------------------------------ input
const DUN_KEYS = {
    KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', KeyD: 'right',
    KeyQ: 'turnL', ArrowLeft: 'turnL', KeyE: 'turnR', ArrowRight: 'turnR',
    Space: 'attack', KeyF: 'attack', KeyB: 'breath', KeyX: 'wait', Period: 'wait', KeyL: 'leave',
};
const SPELL_KEYS = { Digit1: 'heal', Digit2: 'bolt', Digit3: 'map', Digit4: 'ward', Digit5: 'undo' };
const CLOSABLE = new Set(['win', 'howto', 'settings', 'pause', 'newgame']);

function handlePresses() {
    const p = input.peek();
    if (!p) return;
    if (ui.anyScreen()) {
        input.next();
        const top = ui.top();
        if (p.cmd) return;                                   // a deck tap behind a window: dropped
        if (p.key === 'ArrowDown' || p.key === 'ArrowRight') ui.moveFocus(1);
        else if (p.key === 'ArrowUp' || p.key === 'ArrowLeft') ui.moveFocus(-1);
        else if (p.key === 'Escape' || p.key === 'KeyP') {
            if (top === 'msg') ui.msgDefault();
            else if (top === 'boot') $('boot').click();
            else if (CLOSABLE.has(top)) { audio.ui('close'); ui.closeTop(); }
        } else if ((p.key === 'Enter' || p.key === 'Space') && p.pad) document.activeElement?.click?.();
        else if (top === 'msg' && p.key === 'Enter' && !p.onButton) ui.msgDefault();
        else if (top === 'boot' && (p.key === 'Enter' || p.key === 'Space')) $('boot').click();
        return;
    }
    if (mode !== 'play' || !G) { input.next(); return; }
    if (G.mode === 'dungeon') {
        // a turn waits for the last one to be seen: undrained events or a gliding camera (game-097)
        if (crawl.busy || G.events.length) return;
        input.next();
        if (p.key === 'Escape' || p.key === 'KeyP') { pause(); return; }
        if (p.key === 'KeyM') { toggleMap(); return; }
        if (p.key === 'Enter') { const it = G.D.items.find((x) => x.x === G.D.x && x.y === G.D.y); if (it?.kind === 'up') dunCmd({ t: 'leave' }); return; }
        const c = p.cmd || (DUN_KEYS[p.key] ? { t: DUN_KEYS[p.key] } : SPELL_KEYS[p.key] ? { t: 'cast', spell: SPELL_KEYS[p.key] } : null);
        if (c) dunCmd(c);
        return;
    }
    input.next();
    if (p.key === 'Escape' || p.key === 'KeyP') pause();
    else if (p.key.startsWith('Arrow') && !p.onButton) $('icons').querySelector('button')?.focus();
    else if (p.key.startsWith('Arrow')) {
        const list = [...$('icons').querySelectorAll('button')];
        const i = list.indexOf(document.activeElement);
        const step = p.key === 'ArrowRight' || p.key === 'ArrowDown' ? 1 : -1;
        list[(i + step + list.length) % list.length]?.focus();
    }
}
function dunCmd(c) {
    if (!cmd(c)) {
        if (c.t === 'breath') ui.log(dragon(G).hunger < 5 ? `${dragon(G).name} is too hungry.` : `${dragon(G).name} is too tired to breathe.`);
        else if (c.t === 'cast') ui.log('Not enough MP.');
        else if (c.t === 'leave') ui.log('The ladder out is where you came in.');
    }
}
function toggleMap() { crawl.bigMap = !crawl.bigMap; $('minimap').classList.toggle('big', crawl.bigMap); }

// the deck: acts on finger-down (a click waits for the lift); keyboard activation (detail 0) counts too
function deckPress(b) {
    const c = { t: b.dataset.dc };
    if (b.dataset.spell) c.spell = b.dataset.spell;
    input.queue.push({ cmd: c });
    b.classList.add('down');
    setTimeout(() => b.classList.remove('down'), 120);
}
for (const host of [$('dun-acts'), $('dun-pad')]) {
    host.addEventListener('pointerdown', (e) => {
        const b = e.target.closest('button[data-dc]');
        if (!b || b.disabled) return;
        e.preventDefault();
        deckPress(b);
    });
    host.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-dc]');
        if (b && !b.disabled && e.detail === 0) deckPress(b);
    });
}
// tapping the view: left third turns left, right third turns right, the middle steps forward
$('dun-cv').addEventListener('pointerdown', (e) => {
    e.preventDefault();
    const r = $('dun-cv').getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    input.queue.push({ cmd: { t: x < 0.3 ? 'turnL' : x > 0.7 ? 'turnR' : 'fwd' } });
});
$('minimap').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); toggleMap(); });
// tapping the dragon on the desktop pets it
$('desk-cv').addEventListener('pointerdown', (e) => {
    if (!G || mode !== 'play' || G.mode !== 'desktop' || ui.anyScreen()) return;
    desk.poke();
    if (desk.hitDragon(e.clientX, e.clientY)) { if (!cmd({ t: 'pet' })) audio.play('chirp', { vol: 0.5, rate: 1.2, gap: 0.3 }); }
});

// ------------------------------------------------------------------ the frame loop
function fitDungeon() {
    const box = $('dun-view').getBoundingClientRect();
    crawl.setHeight(viewHeightFor(box.width - 4, box.height - 4));
    const k = Math.max(0.5, Math.min((box.width - 4) / DW, (box.height - 4) / DH));
    const w = Math.floor(DW * k), h = Math.floor(DH * k);
    const cv = $('dun-cv');
    if (cv.style.width !== w + 'px') { cv.style.width = w + 'px'; cv.style.height = h + 'px'; }
}

function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    time += dt;
    input.pollPad();
    handlePresses();

    if (mode === 'play' && G) {
        if (G.mode === 'desktop' && !paused()) {
            acc += dt * FAST;
            let n = 0;
            while (acc >= STEP && n < 60 * FAST) { step(G, STEP); acc -= STEP; n++; }
            if (n >= 60 * FAST) acc = 0;
        } else acc = 0;
        if (bot && !paused()) botTick(dt);
        flushEvents();
        syncLayer();
        saveT += dt;
        if (saveT > 15) { saveT = 0; save(); cloudUI.autosave(); }
    }

    slowT -= dt;
    areaT -= dt;
    if (mode === 'play' && G && layer === 'desk') {
        if (slowT <= 0 || ui.renderIcons(G)) { slowT = 0.25; ui.renderIcons(G); if (ui.win && ui.win.kind !== 'paint') ui.renderWin(G); }
        if (areaT <= 0) { areaT = 0.5; desk.area = ui.freeArea(); }
        ui.deskHud(G);
        desk.frame(G, dt, time);
        if (ui.win?.kind === 'lair') ui.drawPortrait(G);
    } else if (mode === 'play' && G && layer === 'dun' && G.D) {
        fitDungeon();
        crawl.frame(G, dt, time);
        ui.dunHud(G);
    } else desk.frame(null, dt, time);
}

/** The bot plays through the same commands and closes message boxes as a person would (tests, attract mode). */
function botTick(dt) {
    botT -= dt * FAST;
    if (botT > 0) return;
    botT = 0.12;
    const top = ui.top();
    if (top === 'msg') { ui.msgDefault(); return; }
    if (top === 'win') { ui.closeScreen('win'); return; }
    if (top === 'ending') { ui.closeScreen('ending'); return; }
    if (ui.anyScreen()) return;
    if (G.mode === 'desktop') {
        const c = desktopCommand(G, bot);
        if (c && cmd(c)) return;
        const ri = pickRegion(G, bot);
        if (ri >= 0) enter(ri);
    } else if (!crawl.busy) {
        const c = dungeonCommand(G, bot);
        if (!cmd(c) && !cmd({ t: 'attack' })) cmd({ t: 'wait' });
    }
}

document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); if (mode === 'play') { save(); pause(); } }
    else if (hiddenAt && mode === 'play' && G && G.mode === 'desktop') {
        const sec = (Date.now() - hiddenAt) / 1000;
        hiddenAt = 0;
        if (sec >= 60) welcomeBack(sec);
    }
});
window.addEventListener('pagehide', () => save());

const cloudUI = setupCloudSave({
    game: 'game-177', keys: [SAVE_KEY, PAINT_KEY], version: VERSION,
    summary: (s) => (s?.data ? summary(s.data) : 'A dragon'),
    flush: () => save(),
});

requestAnimationFrame((t) => { last = t; frame(t); });

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    window.__wr = {
        get G() { return G; },
        get mode() { return mode; },
        get layer() { return layer; },
        seen, desk, crawl, ui, audio, input,
        /** Start a new game, straight to the desktop. */
        start(seed = 1) { boot(newGame(seed), 0, true); ui.closeAll(); return G; },
        /** Play n whole dungeon trips with the bot, synchronously (the desktop between them too). */
        ff(runs = 1, skill = 1) {
            const b = makeBot({ skill, seed: 5 });
            for (let i = 0; i < 5000 && G.mode === 'dungeon'; i++) if (!act(G, dungeonCommand(G, b)) && !act(G, { t: 'attack' })) act(G, { t: 'wait' });
            botPlay(G, b, { maxRuns: runs }); G.events.length = 0; ui.iconsHtml = ''; syncLayer(); return G; },
        autoplay(on = true) { bot = on ? makeBot({ seed: 3 }) : null; },
        cmd, enter,
        busy: () => !!G && (G.events.length > 0 || crawl.busy),
        away: (sec) => welcomeBack(sec),
        save, hasSave, sprites: spriteStats,
        stage: () => G && { mode: G.mode, top: ui.top(), stack: [...ui.stack] },
    };
}
