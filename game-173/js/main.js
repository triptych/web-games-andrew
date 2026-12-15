// Moss & Marigold: entry point. The game is turn-based, so there is no fixed-step loop: every player action is one
// command for the sim's act(), after which main.js drains G.events to the garden view, the sound and the UI, saves,
// and redraws. A requestAnimationFrame loop only animates (typing, the garden canvas, particles).
//
// ?debug=1 exposes window.__mm for the dev/ harnesses.

import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { SAVE_KEY, VERSION, COLS, FESTIVAL_DAY } from './config.js';
import { Audio } from './audio.js';
import { UI, parseLine } from './ui.js';
import { Stage } from './view/stage.js';
import { Garden } from './view/garden.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave } from './save.js';
import { newGame, act as simAct, choices, ready, canGrow, count, FLOWERS, FERTS, CAST } from './sim/game.js';
import { makeBot, botStep } from './sim/bot.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';

const settings = loadSettings();
const audio = new Audio();
audio.setVolumes(settings);
audio.blips = settings.blips;
const stage = new Stage();
const garden = new Garden($('garden'));
const ui = new UI({
    audio, settings,
    onSettings: (s) => { saveSettings(s); audio.setVolumes(s); audio.blips = s.blips; },
    onDeleteSave: () => { clearSave(); refreshTitle(); },
    act: (cmd) => act(cmd),
});

let G = null;
let mode = 'title';                 // title | play
let sel = 0;                        // the selected garden bed
let clearArmed = -1;                // Clear asks twice before pulling up a growing bed
let choiceSig = '';
let bot = null, botTimer = null;
const seen = {};                    // a count of every sim event drained, for the tests

// ------------------------------------------------------------------ commands

/** Run one sim command, then hand its events to everyone, save and redraw. */
function act(cmd) {
    if (!G) return false;
    const wasFestival = G.scene?.id === 'festival';
    const ok = simAct(G, cmd);
    afterAct(wasFestival);
    return ok;
}

function afterAct(wasFestival = false) {
    const ev = G.events.splice(0);
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    garden.onEvents(G, ev);
    audio.onEvents(ev);
    ui.onEvents(G, ev);
    if (ev.some((e) => e.type === 'plant')) advanceSel();
    saveGame(G);
    cloudUI.autosave();
    render();
    // the festival scene has ended (a friend may drop by straight after: the card goes over their scene)
    if (wasFestival && G.scene?.id !== 'festival' && G.festival) {
        audio.sfx('cheer');
        ui.showEnd(G);
    }
}

/** After sowing, hop to the next empty bed, so a row can be planted with a few taps. */
function advanceSel() {
    const n = G.beds.length;
    for (let k = 1; k <= n; k++) {
        const i = (sel + k) % n;
        if (!G.beds[i].f) { sel = i; return; }
    }
    ui.picker = null;
}

// ------------------------------------------------------------------ drawing

function sceneBg(S) {
    if (S.id === 'intro') return 'shop';
    if (S.id === 'festival') return 'festival';
    return S.bg || 'evening';      // an evening out can be down by the river ('lane')
}
const MUSIC_FOR = { garden: 'morning', shop: 'shop', evening: 'evening' };

/** Who stands on stage in a scene: whoever the scene is with, and the people who have spoken so far. */
function sceneActors(S) {
    const mood = {};
    const order = [];
    for (let k = 0; k <= Math.min(S.i, S.lines.length - 1); k++) {
        const P = parseLine(S.lines[k], G.name);
        if (!P || !P.who || !CAST[P.who]) continue;
        mood[P.who] = P.happy;
        const at = order.indexOf(P.who);
        if (at >= 0) order.splice(at, 1);
        order.push(P.who);
    }
    let ids = order.slice(-2);
    if (S.with && !ids.includes(S.with)) ids = [S.with, ...ids].slice(0, 3);
    // the scene's guest stands in the middle; any others to the sides
    const pos = ids.length === 1 ? ['c'] : ids.length === 2 ? ['l', 'r'] : ['l', 'c', 'r'];
    return ids.map((id, k) => ({ id, happy: !!mood[id], pos: pos[k] }));
}

function render() {
    if (mode !== 'play' || !G) return;
    ui.G = G;
    ui.hud(G);
    const M = G.mode;
    garden.show(M === 'garden');
    if (M !== 'garden') ui.hideGarden();
    if (M !== 'evening') ui.hideEvening();
    $('vn-close').hidden = M !== 'shop';

    if (M === 'scene') {
        const S = G.scene;
        audio.play(S.id === 'intro' ? 'shop' : S.id === 'festival' ? 'festival' : 'evening');
        const cur = S.lines[S.i];
        // a choice keeps the question on screen above the answers
        const k = typeof cur === 'string' ? S.i : Math.max(0, S.i - 1);
        const P = parseLine(S.lines[k], G.name);
        stage.show({ bg: sceneBg(S), actors: sceneActors(S), speaker: P?.who });
        ui.say(`s:${S.id}:${G.day}:${k}`, P, P?.who && CAST[P.who] ? CAST[P.who].voice : null);
        const list = typeof cur === 'string' ? [] : cur.choice.map((c) => ({ label: c.text }));
        showChoices(list, (i) => act({ t: 'choose', i }));
    } else if (M === 'shop') {
        audio.play('shop');
        const V = G.visit;
        if (!V) return;
        const P = parseLine(V.lines[V.i], G.name);
        stage.show({ bg: 'shop', actors: [{ id: V.who, happy: P?.who === V.who && P.happy, pos: 'c' }], speaker: V.who });
        ui.say(`v:${G.day}:${G.queue.length}:${V.who}:${V.done ? 1 : 0}:${V.i}`, P, CAST[V.who].voice);
        const list = choices(G).map((c) => ({ label: c.label, off: c.off, opt: c.opt }));
        showChoices(list, (i) => act({ t: 'serve', opt: list[i].opt }));
    } else if (M === 'garden') {
        audio.play('morning');
        stage.show({ bg: 'garden', actors: [] });
        ui.hideVn();
        choiceSig = '';
        if (sel >= G.beds.length) sel = 0;
        garden.sel = sel;
        ui.garden(G, sel);
        layoutGarden();
    } else if (M === 'evening') {
        audio.play(G.festival && G.day === FESTIVAL_DAY ? 'festival' : 'evening');
        stage.show({ bg: G.festival && G.day === FESTIVAL_DAY ? 'festival' : 'evening', actors: [] });
        ui.hideVn();
        choiceSig = '';
        ui.evening(G);
    }
}

/** Answers appear once the line has finished typing; rebuilt only when they change, so focus survives. */
function showChoices(list, pick) {
    if (ui.isTyping) { ui.setChoices([], pick); ui.showNext(false); choiceSig = ''; return; }
    const sig = ui.lineKey + '|' + list.map((c) => c.label + (c.off ? '-' : '')).join('|');
    if (sig === choiceSig) return;
    choiceSig = sig;
    ui.setChoices(list, pick);
    ui.showNext(!list.length);
}
ui.onTyped = () => render();

function layoutGarden() {
    const bar = $('gbar');
    const vv = window.visualViewport;
    const h = vv ? vv.height : innerHeight;
    if (bar.hidden) garden.bottomPad = 160;
    else {
        // lay the beds out against the bar's tallest state, so opening the seed row or a two-line
        // info never moves them (style.css #gbar: --picker-h, and #gbar-info is at most two lines)
        const info = $('gbar-info');
        const extra = ($('picker').hidden ? parseFloat(getComputedStyle(bar).getPropertyValue('--picker-h')) || 0 : 0)
            + Math.max(0, 40 - info.offsetHeight);
        garden.bottomPad = h - bar.getBoundingClientRect().top + extra + 8;
    }
    // the requests card sits under the HUD (which wraps to two rows on a phone); the beds stay below it, except on a
    // short landscape screen, where it has the left column beside them (style.css)
    const hudB = $('hud').getBoundingClientRect().bottom;
    const reqs = $('reqs');
    reqs.style.top = hudB + 6 + 'px';
    const side = h < 500 && (vv ? vv.width : innerWidth) > h * 1.3;
    garden.topPad = (reqs.hidden || side ? hudB : reqs.getBoundingClientRect().bottom) + 8;
    // ...and in that left column the beds keep clear of it
    garden.leftPad = side && !reqs.hidden ? reqs.getBoundingClientRect().right + 8 : 0;
}

/** Tap the dialogue (or anywhere on the stage): finish the typing, else the next line. */
function advance() {
    if (!G || mode !== 'play' || ui.anyScreen()) return;
    if (G.mode !== 'scene' && G.mode !== 'shop') return;
    if (ui.isTyping) { ui.finishTyping(); return; }
    if (G.mode === 'scene') {
        const cur = G.scene.lines[G.scene.i];
        if (typeof cur === 'string') act({ t: 'line' });
        return;
    }
    const V = G.visit;
    if (!V) return;
    if (V.i < V.lines.length - 1) act({ t: 'line' });
    else {
        const c = choices(G);
        if (c.length === 1 && c[0].opt === 'next') act({ t: 'serve', opt: 'next' });
    }
}
$('vn').addEventListener('click', (e) => { if (!e.target.closest('button')) advance(); });
document.addEventListener('click', (e) => { if (e.target === document.body || e.target === document.documentElement) advance(); });
$('vn-close').addEventListener('click', (e) => { e.stopPropagation(); act({ t: 'close' }); });

// ------------------------------------------------------------------ the garden

/** Tap a bed: select it and do the obvious thing (harvest, water, or open the seed picker). */
function tapBed(i) {
    if (G?.mode !== 'garden' || ui.anyScreen()) return;
    const was = sel;
    sel = i;
    obvious(was === i);
    render();
}
garden.onTap = tapBed;

function obvious(again = true) {
    const b = G.beds[sel];
    if (!b) return;
    if (ready(b)) act({ t: 'harvest', bed: sel });
    else if (!b.f) ui.picker = 'sow';
    else if (!canGrow(b)) ui.picker = count(G, FLOWERS[b.f].needs) ? 'fert' : null;
    else if (!b.wet) act({ t: 'water', bed: sel });
    else if (again) ui.picker = null;
}

function tool(g) {
    const b = G.beds[sel];
    if (g === 'open') {
        act({ t: 'open' });
        return;
    }
    if (g === 'sow') ui.picker = ui.picker === 'sow' ? null : 'sow';
    else if (g === 'fert') ui.picker = ui.picker === 'fert' ? null : 'fert';
    else if (g === 'water') act({ t: 'water', bed: sel });
    else if (g === 'harvest') act({ t: 'harvest', bed: sel });
    else if (g === 'clear') {
        if (b?.f && clearArmed !== sel) {
            clearArmed = sel;
            ui.toast(`Press Clear again to pull up the ${FLOWERS[b.f].name.toLowerCase()}.`);
            setTimeout(() => { clearArmed = -1; }, 2500);
            return;
        }
        clearArmed = -1;
        act({ t: 'clear', bed: sel });
    }
    render();
}
$('gbar-tools').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-g]');
    if (b && !b.disabled) tool(b.dataset.g);
});
$('picker').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.sow) act({ t: 'plant', bed: sel, flower: d.sow });
    else if (d.fert) { act({ t: 'fert', bed: sel, item: d.fert }); ui.picker = null; render(); }
    else if (d.kit) { act({ t: 'build', bed: sel, kit: d.kit }); ui.picker = null; render(); }
    else if (d.buy) ui.openLedger('order');
});

// ------------------------------------------------------------------ evening, HUD buttons, menus

$('eve').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-e]');
    if (!b) return;
    const k = b.dataset.e;
    if (k === 'sleep') sleep();
    else if (k === 'ledger') ui.openLedger();
    else if (k === 'bouquet') ui.openLedger('bouquet');
    else if (k === 'out') { audio.sfx('page', 0.5); ui.openOuting(); }
});
function sleep() {
    if (G?.mode !== 'evening') return;
    audio.sfx('night', 0.7);
    sel = 0;
    act({ t: 'sleep' });
}
$('btn-ledger').addEventListener('click', () => { if (G && G.mode !== 'scene') { audio.sfx('page', 0.5); ui.openLedger(); } });
$('reqs').addEventListener('click', () => { if (G && !ui.anyScreen()) { audio.sfx('page', 0.5); ui.openFriends('quests'); } });
$('btn-friends').addEventListener('click', () => { if (G) { audio.sfx('page', 0.5); ui.openFriends(); } });
$('btn-menu').addEventListener('click', () => openMenu());
for (const id of ['ledger', 'friends', 'end', 'outing']) {
    // closing a sheet redraws: an order or a bouquet can change what the garden bar offers
    new MutationObserver(() => render()).observe($(id), { attributes: true, attributeFilter: ['hidden'] });
}

function openMenu() {
    if (mode !== 'play' || ui.anyScreen()) return;
    audio.sfx('page', 0.5);
    if (G) saveGame(G);
    ui.openScreen('pause');
}

function refreshTitle() { $('btn-continue').hidden = !hasSave(); }

function toTitle() {
    for (const id of [...ui.stack]) ui.closeScreen(id);
    mode = 'title';
    G = null;
    ui.showPlay(false);
    ui.hideVn(); ui.hideGarden(); ui.hideEvening();
    garden.show(false);
    $('vn-close').hidden = true;
    stage.show({ bg: 'title', actors: [] });
    audio.play('morning');
    refreshTitle();
    ui.openScreen('title');
}

function startGame(g) {
    G = g;
    ui.G = G;
    for (const id of [...ui.stack]) ui.closeScreen(id);
    document.activeElement?.blur?.();
    mode = 'play';
    sel = 0;
    choiceSig = '';
    ui.lineKey = null;
    ui.showPlay(true);
    stage.warm(Object.keys(CAST));
    saveGame(G);
    render();
}

$('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.sfx('page', 0.5);
    const a = b.dataset.act;
    if (a === 'cloud') { cloudUI.open(); return; }
    if (a === 'new') { ui.openScreen('name'); $('name-input').select(); }
    else if (a === 'continue') {
        const g = loadGame();
        if (g) startGame(g); else ui.toast('That save could not be read.');
    } else ui.openScreen(a);
});
function begin() {
    const name = $('name-input').value.trim().replace(/[<>{}]/g, '').slice(0, 14) || 'Fern';
    startGame(newGame((Date.now() % 1e9) | 0, name));
}
$('name-form').addEventListener('submit', (e) => { e.preventDefault(); begin(); });
$('name-go').addEventListener('click', () => begin());
$('pause-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.sfx('page', 0.5);
    const a = b.dataset.act;
    if (a === 'resume') ui.closeScreen('pause');
    else if (a === 'cloud') cloudUI.open();
    else if (a === 'quit') { if (G) saveGame(G); cloudUI.autosave({ force: true }); toTitle(); }
    else ui.openScreen(a);
});

const unlock = () => audio.init();
for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, unlock, { capture: true });

// ------------------------------------------------------------------ keyboard

const NO_SCROLL = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
window.addEventListener('keydown', (e) => {
    const tag = e.target?.tagName;
    if ((tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') && e.code !== 'Escape') return;
    const onButton = tag === 'BUTTON';
    if (NO_SCROLL.includes(e.code) && !(e.code === 'Space' && onButton)) e.preventDefault();
    if (e.repeat && !e.code.startsWith('Arrow')) return;
    const k = e.code;

    if (ui.anyScreen()) {
        const top = ui.top();
        if (k === 'ArrowDown' || k === 'ArrowRight') ui.moveFocus(1);
        else if (k === 'ArrowUp' || k === 'ArrowLeft') ui.moveFocus(-1);
        else if (k === 'Escape' && top !== 'title') { audio.sfx('page', 0.5); ui.closeTop(); }
        else if (k === 'KeyL' && top === 'ledger') ui.closeTop();
        return;
    }
    if (mode !== 'play' || !G) return;
    if (k === 'Escape') { openMenu(); return; }
    if (k === 'KeyL' && G.mode !== 'scene') { ui.openLedger(); return; }

    if (G.mode === 'scene' || G.mode === 'shop') {
        const btns = [...$('vn-choices').querySelectorAll('button')];
        const num = /^Digit([1-9])$/.exec(k);
        if (num && btns[+num[1] - 1]) { btns[+num[1] - 1].click(); return; }
        if ((k === 'ArrowDown' || k === 'ArrowUp') && btns.length) {
            const live = btns.filter((b) => !b.disabled);
            const i = live.indexOf(document.activeElement);
            live[(i + (k === 'ArrowDown' ? 1 : -1) + live.length + (i < 0 && k === 'ArrowDown' ? 1 : 0)) % live.length]?.focus();
            return;
        }
        if ((k === 'Space' || k === 'Enter') && !onButton) advance();
        return;
    }
    if (G.mode === 'garden') {
        const n = G.beds.length;
        const picker = [...$('picker').querySelectorAll('button')];
        const num = /^Digit([1-9])$/.exec(k);
        if (num && ui.picker && picker[+num[1] - 1]) { picker[+num[1] - 1].click(); return; }
        if (k === 'ArrowLeft') sel = (sel - 1 + n) % n;
        else if (k === 'ArrowRight') sel = (sel + 1) % n;
        else if (k === 'ArrowUp') sel = (sel - (garden.perLine || COLS) + n) % n;
        else if (k === 'ArrowDown') sel = (sel + (garden.perLine || COLS)) % n;
        else if ((k === 'Space' || k === 'Enter') && !onButton) { obvious(); }
        else if (k === 'KeyS') tool('sow');
        else if (k === 'KeyW') tool('water');
        else if (k === 'KeyF') tool('fert');
        else if (k === 'KeyH') tool('harvest');
        else if (k === 'KeyO') tool('open');
        else return;
        render();
        return;
    }
    if (G.mode === 'evening') {
        if (k === 'KeyB') ui.openLedger('bouquet');
        else if (k === 'KeyE' && !G.today.outing) ui.openOuting();
        else if ((k === 'Enter' || k === 'Space') && !onButton) sleep();
    }
});

// ------------------------------------------------------------------ frame loop, resize, background

let last = performance.now(), time = 0;
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    ui.tick(dt);
    if (G && G.mode === 'garden' && mode === 'play') {
        layoutGarden();
        garden.sel = sel;
        garden.frame(G, dt, time);
    }
}
requestAnimationFrame((t) => { last = t; frame(t); });

let resizeT = 0;
const onResize = () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => { if (mode === 'play') render(); else stage.show({ bg: 'title', actors: [] }); }, 120);
};
window.addEventListener('resize', onResize);
window.visualViewport?.addEventListener('resize', onResize);
document.addEventListener('visibilitychange', () => { if (document.hidden && G && mode === 'play') saveGame(G); });
window.addEventListener('pagehide', () => { if (G && mode === 'play') saveGame(G); });

const cloudUI = setupCloudSave({
    game: 'game-173', keys: SAVE_KEY, version: VERSION,
    summary: (s) => `Day ${s.data.day}`,
    flush: () => { if (mode === 'play' && G) saveGame(G); },
});

toTitle();

// ------------------------------------------------------------------ debug hooks (?debug=1)

if (DEBUG) {
    window.__mm = {
        get G() { return G; },
        get mode() { return mode; },
        get sel() { return sel; },
        seen, ui, audio, stage, garden,
        start(seed = 1, name = 'Fern') { startGame(newGame(seed, name)); return G; },
        act: (cmd) => act(cmd),
        /** The bot plays a move every `ms` milliseconds (null to stop). */
        autoplay(on = true, ms = 120) {
            clearInterval(botTimer);
            bot = on ? makeBot({ skill: 1, seed: 3 }) : null;
            if (on) botTimer = setInterval(() => { if (G && !ui.anyScreen()) { ui.finishTyping(); botStep(G, bot); afterAct(); } }, ms);
        },
        /** Let the bot play `days` days synchronously; events reach the view as usual. */
        ff(days = 1) {
            const b = makeBot({ skill: 1, seed: 3 });
            const until = G.day + days;
            let guard = 0, ended = false;
            while (G.day < until && guard++ < 20000) {
                const wf = G.scene?.id === 'festival';
                if (!botStep(G, b)) break;
                if (wf && G.scene?.id !== 'festival') { ended = true; break; }      // stop to show the festival card
            }
            afterAct(ended);
            return G.day;
        },
        /** The bot makes moves until pred(G) holds (or n moves); for reaching a particular moment in tests. */
        stepUntil(pred, n = 5000) {
            const b = makeBot({ skill: 1, seed: 3 });
            for (let i = 0; i < n && !pred(G); i++) if (!botStep(G, b)) break;
            afterAct();
            return pred(G);
        },
        save: () => saveGame(G),
        hasSave,
        FERTS,
    };
}
