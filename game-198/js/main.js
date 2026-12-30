// Night School for Magic: entry point. Boots the view, sends commands to the simulation and its events to the UI, the
// stage and the audio, and moves between the title and the game. The simulation is turn-based apart from the
// mini-games, which run on a fixed step.
//
// ?debug=1 exposes window.__ns for the dev/ harnesses; &fast=N runs typing and the mini-games N times faster.

import { STEP, MAX_FRAME, SAVE_KEY, VERSION, SKILL } from './config.js';
import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { VN } from './view/vn.js';
import { Mini } from './view/mini.js';
import { Audio } from './audio.js';
import { UI } from './ui.js';
import { ART, icon, img, preload } from './assets.js';
import { CAST, GIFTS } from './sim/data/cast.js';
import { ENDING_LIST } from './sim/data/endings.js';
import { newGame, act, step, albumIds } from './sim/game.js';
import { makeBot, botCommand, botPlay } from './sim/bot.js';
import { loadSettings, saveSettings, listSlots, saveSlot, loadSlot, latestSlot, clearSlot, clearAll, loadAlbum, saveAlbum } from './save.js';

const params = new URLSearchParams(location.search), DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(40, +(params.get('fast') || 1))) : 1;
const $ = (id) => document.getElementById(id);

const settings = loadSettings();
const audio = new Audio(); audio.setVolumes(settings);
const vn = new VN({ audio, settings, fast: FAST });
const mini = new Mini($('board'), (c) => { catchUp(); return send(c); });
let album = loadAlbum();
let G = null, mode = 'title', last = performance.now(), acc = 0, saveT = 0, swallow = 0, trickle = 0;
const seen = {};                       // a count of every sim event drained, for the tests

const ui = new UI({
    audio, settings, send: (c) => send(c), onClose: () => { swallow = 0.25; },
    onSettings: (s) => { saveSettings(s); audio.setVolumes(s); calm(); if (G) { act(G, { t: 'assist', v: s.assist }); ui.html = ''; ui.refresh(G); } },
});
const calm = () => document.body.classList.toggle('calm', settings.calm || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
calm();

// ------------------------------------------------------------------ layout: sized in px, never 100vh
function layout() { const vv = window.visualViewport, r = document.documentElement.style; r.setProperty('--app-h', Math.round(vv ? vv.height : innerHeight) + 'px'); r.setProperty('--app-w', Math.round(vv ? vv.width : innerWidth) + 'px'); }
window.addEventListener('resize', layout); window.visualViewport?.addEventListener('resize', layout); layout();

// ------------------------------------------------------------------ title and menus
const cloud = setupCloudSave({ game: 'game-198', keys: SAVE_KEY, version: VERSION, flush: () => autosave(), summary: () => 'A term at night school' });
function toTitle() {
    ui.closeAll(); mode = 'title'; G = null;
    for (const id of ['hud', 'panel', 'dlg', 'task']) $(id).hidden = true;
    audio.stopVoice(); audio.endPour(); vn.clear(); vn.setBg('title'); document.body.dataset.phase = 'title';
    $('btn-continue').hidden = latestSlot() < 0;
    ui.openScreen('title'); audio.setDuck(1); audio.play('title');
}
toTitle();
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => audio.init(), { capture: true });

function menuAct(a) {
    audio.sfx('click');
    switch (a) {
        case 'new': $('ng-name').value = album.name; ui.openScreen('newgame'); $('ng-name').focus(); break;
        case 'continue': { const g = loadSlot(latestSlot()); if (g) startGame(g); else ui.toast('That save could not be read.'); break; }
        case 'load': case 'save': ui.openSlots(a, listSlots(), pickSlot); break;
        case 'album': ui.openAlbum(album); break;
        case 'cloud': cloud.open(); break;
        case 'resume': ui.closeScreen('menu'); break;
        case 'quit': autosave(); cloud.autosave({ force: true }); toTitle(); break;
        default: ui.openScreen(a);
    }
}
for (const id of ['title-menu', 'menu-menu']) $(id).addEventListener('click', (e) => { const b = e.target.closest('button[data-act]'); if (b) menuAct(b.dataset.act); });
function enrol() { audio.sfx('click'); album.name = $('ng-name').value.trim().slice(0, 16); saveAlbum(album); startGame(newGame((Date.now() % 1e9) | 0, album.name || 'Robin')); }
$('ng-go').addEventListener('click', enrol);
$('ng-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') enrol(); });
$('set-delete').addEventListener('click', () => { if (!confirm('Delete every saved game and the endings you have found?')) return; clearAll(); album = loadAlbum(); $('btn-continue').hidden = true; ui.toast('All saves deleted.'); });
$('btn-menu').addEventListener('click', openMenu);
$('btn-notes').addEventListener('click', () => { if (G) { audio.sfx('page'); ui.openNotes(G); } });
$('task-skip').addEventListener('click', () => { audio.sfx('click'); send({ t: 'story' }); });
$('panel').addEventListener('click', (e) => { if (e.target.closest('[data-act="again"]')) { audio.sfx('click'); toTitle(); } if (e.target.closest('[data-open="album"]')) ui.openAlbum(album); });
$('dlg').querySelector('.vn-ctrl').addEventListener('click', (e) => { const b = e.target.closest('[data-vn]'); if (b) vnControl(b.dataset.vn); });
function openMenu() { if (mode === 'game' && !ui.anyScreen()) { audio.sfx('open'); autosave(); ui.openScreen('menu'); } }

function pickSlot(m, i) {
    if (m === 'save') { ui.toast(G && saveSlot(i, G) ? `Saved in slot ${i}.` : 'Could not save.'); ui.closeScreen('slots'); return; }
    const g = loadSlot(i);
    if (g) startGame(g); else ui.toast('That save could not be read.');
}
const autosave = () => !!G && mode === 'game' && saveSlot(0, G);

function startGame(g) {
    G = g; G.assist = settings.assist;
    ui.closeAll(); document.activeElement?.blur?.(); ui.html = '';
    mode = 'game'; acc = 0; swallow = 0.2;
    audio.stopVoice(); vn.clear(); vn.name = G.name; vn.log.length = 0; vn.auto = vn.skipping = false; vnButtons();
    VN.warm(); preload(['class', 'bedsit', 'gate', 'market'].map((b) => ART.bg(b)));
    if (G.mg) { mini.begin(G); ui.taskText(G); }
    refresh(); autosave();
}

// ------------------------------------------------------------------ commands and events
function send(c) {
    if (!G || mode !== 'game') return false;
    const ok = act(G, c);
    if (ok) refresh();
    return ok;
}
function refresh() {
    drain();
    if (!G) return;
    vn.render(G); ui.refresh(G);
    if (!G.scene) hub();
}
/** Between scenes: the place and the tune that go with what you are deciding. */
function hub() {
    const p = G.phase, where = { seat: 'class', evening: 'bedsit', date: 'gate', sunday: 'bedsit', theory: 'exam', marks: 'exam', choose: 'dawn', job: 'dawn' }[p];
    if (p === 'task') { const t = G.task; if (t.kind === 'study') vn.setBg('library'); else if (t.kind === 'paper') vn.setBg('exam'); else if (t.kind === 'class') vn.setBg('class'); vn.setCg(null); }
    else if (where) { vn.setBg(where); vn.setCg(null); }
    if (p === 'end') { vn.setBg('class'); vn.setCg(ENDING_LIST.find((x) => x.id === G.partner).cg); }
    vn.setActors(p === 'task' && G.task.who && (!G.mg || G.result) ? [{ id: G.task.who, expr: G.result ? (G.result.score > 0.6 ? 'happy' : 'neutral') : 'neutral', pos: 'c' }] : [], null);
    const tune = { seat: 'class', evening: 'night', date: 'night', sunday: 'day', theory: 'tense', marks: 'tense', choose: 'tender', job: 'bright' }[p] || (p === 'task' ? { class: 'class', study: 'night', date: 'tender', paper: 'tense' }[G.task.kind] : null);
    if (tune) audio.play(tune);
    audio.setDuck(p === 'task' && G.task.skill === 'charm' && G.mg && !G.mg.done ? 0 : 1);
}

const PASS = { slip: 1, pluck: 'lane', beat: 'n' };
function drain() {
    if (!G.events.length) return;
    const ev = G.events.splice(0);
    mini.onEvents(ev);
    for (const e of ev) {
        seen[e.type] = (seen[e.type] || 0) + 1;
        switch (e.type) {
            case 'music': audio.play(e.id); break;
            case 'sfx': audio.sfx(e.id); break;
            case 'sceneStart': if (e.title) banner(e.title); break;
            case 'sceneEnd': vn.skipping = false; vnButtons(); swallow = 0.25; break;
            case 'phase': if (!['task', 'end'].includes(e.phase)) autosave(); break;
            case 'week': cloud.autosave(); break;
            case 'fx': ui.float(e.fx); break;
            case 'heart': audio.sfx('heart'); ui.toast(`${CAST[e.who].short} ${['', 'is warming to you.', 'is a real friend now.', 'looks for you when she comes in.', 'saves things up to tell you.', 'is head over heels.'][e.hearts]}`); break;
            case 'gift': audio.sfx('gift'); ui.toast({ loved: `${CAST[e.who].short} *loves* it.`, liked: `${CAST[e.who].short} is very pleased.`, kind: `${CAST[e.who].short} says it is just what she wanted. She is being kind.` }[e.taste]); break;
            case 'bought': audio.sfx('coin'); ui.toast(`${GIFTS[e.gift].name}, wrapped.`); break;
            case 'worked': audio.sfx('coin'); ui.toast('Four hundred parcels. One of them bit you.'); break;
            case 'rested': audio.sfx('ok'); ui.toast('You are asleep before the kettle boils.'); break;
            case 'sunday': audio.sfx(e.short ? 'knock' : 'coin'); break;
            case 'answer': audio.sfx(e.good ? 'ok' : 'slip'); break;
            case 'graded': audio.sfx(e.grade === 'fail' ? 'fail' : 'win'); break;
            case 'mgstart': mini.begin(G); ui.taskText(G); acc = 0; break;
            case 'taskdone': audio.sfx(e.score >= 0.65 ? 'win' : e.score >= 0.35 ? 'ok' : 'fail'); break;
            case 'dot': audio.sfx('dot', e.n - 1); break;
            case 'note': audio.sfx('note', e); break;
            case 'poured': audio.endPour(); audio.sfx('poured', e.mark); break;
            case 'pour': audio.sfx('pour'); break;
            case 'turn': audio.sfx('turn', e.lit); break;
            case 'over': finish(e.ending); break;
            default: if (e.type in PASS) audio.sfx(e.type, e[PASS[e.type]]); break;
        }
    }
}
function banner(text) { const t = $('scene-title'); t.hidden = true; void t.offsetWidth; t.textContent = text; t.hidden = false; }
function finish(ending) {
    const fresh = albumIds(ending).filter((id) => !album.endings.includes(id));
    if (fresh.length) { album.endings.push(...fresh); saveAlbum(album); ui.toast('A new ending for the album.'); }
    clearSlot(0); audio.play('bright'); cloud.autosave({ force: true });
}

// ------------------------------------------------------------------ story controls and keys
function vnButtons() { for (const b of document.querySelectorAll('[data-vn]')) b.classList.toggle('on', (b.dataset.vn === 'auto' && vn.auto) || (b.dataset.vn === 'skip' && vn.skipping)); }
function vnControl(w) {
    audio.sfx('click');
    if (w === 'log') ui.openLog(vn.log);
    else if (w === 'auto') { vn.auto = !vn.auto; vn.skipping = false; } else { vn.skipping = !vn.skipping; vn.auto = false; }
    vnButtons();
}
vn.onAdvance = () => { if (swallow <= 0 && !ui.anyScreen()) { audio.sfx('page'); send({ t: 'next' }); } };
vn.onChoose = (i) => { if (swallow <= 0) { audio.sfx('click'); send({ t: 'choose', i }); } };

const playing = () => mode === 'game' && G?.phase === 'task' && G.mg && !G.mg.done && !ui.anyScreen();
window.addEventListener('keydown', (e) => {
    const tag = e.target?.tagName;
    if ((tag === 'INPUT' || tag === 'SELECT') && e.code !== 'Escape') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape') {
        if (document.querySelector('dialog[open]')) return;                  // the cloud screen closes itself
        e.preventDefault();
        if (ui.top() && ui.top() !== 'title') { audio.sfx('close'); ui.closeTop(); } else if (!ui.top()) openMenu();
        return;
    }
    if (playing()) { if (mini.key(e.code, true, e.repeat)) { e.preventDefault(); document.activeElement?.blur?.(); } return; }
    if (e.code === 'ArrowDown' || e.code === 'ArrowUp' || ((e.code === 'ArrowLeft' || e.code === 'ArrowRight') && !G?.scene)) {
        if (ui.anyScreen() || (G && !G.scene)) { e.preventDefault(); ui.moveFocus(e.code === 'ArrowDown' || e.code === 'ArrowRight' ? 1 : -1); }
        return;
    }
    if (ui.anyScreen() || !G || e.repeat) return;
    if (e.code === 'KeyN') { ui.openNotes(G); return; }
    if (/^Digit[1-9]$/.test(e.code)) { const n = +e.code.slice(5) - 1; if (G.scene) vn.choose(n); else if (G.phase === 'theory' && n < 3) send({ t: 'answer', i: n }); return; }
    if (!G.scene) { if ((e.code === 'Enter' || e.code === 'Space') && tag !== 'BUTTON') { e.preventDefault(); if (swallow <= 0) $('panel').querySelector('.foot .primary')?.click(); } return; }
    if (e.code === 'Tab') { e.preventDefault(); vnControl('skip'); }
    else if (e.code === 'KeyA') vnControl('auto');
    else if (e.code === 'KeyL') vnControl('log');
    else if ((e.code === 'Enter' || e.code === 'Space') && tag !== 'BUTTON') { e.preventDefault(); vn.tap(); }
});
window.addEventListener('keyup', (e) => { if (playing() && mini.key(e.code, false, false)) e.preventDefault(); });

// ------------------------------------------------------------------ frame loop
/** Run the mini-game's clock up to this moment, so that a press is judged when it was made and not a frame later. */
function catchUp(now = performance.now()) {
    const dt = Math.max(0, Math.min(MAX_FRAME, (now - last) / 1000));
    last = Math.max(last, now);
    if (!playing()) { acc = 0; return dt; }
    acc += dt * FAST;
    for (let n = 0; acc >= STEP && n < 12 * FAST; n++) { step(G, STEP); acc -= STEP; }
    return dt;
}
let bot = null;
function frame(now) {
    requestAnimationFrame(frame);
    const dt = catchUp(Math.max(now, last));
    swallow = Math.max(0, swallow - dt);
    if (mode !== 'game' || !G) return;
    if (G.events.length || (G.mg?.done && !$('task').hidden)) refresh();
    if (G.phase === 'task' && G.mg && !G.result) {
        mini.draw(dt);
        if (G.mg.held && (trickle -= dt) < 0) { trickle = 0.07; audio.sfx('trickle', G.mg.fill); }
    }
    if (!playing() || !G.mg.held) audio.endPour();
    if (ui.anyScreen()) return;
    if (G.scene) { vn.tick(dt); if (vn.skipping && !G.scene.cur?.choice) { vn.finish(); send({ t: 'next' }); } }
    saveT += dt; if (saveT > 30) { saveT = 0; autosave(); cloud.autosave(); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { autosave(); audio.stopVoice(); if (playing()) openMenu(); } });
window.addEventListener('pagehide', autosave);
requestAnimationFrame((t) => { last = t; frame(t); });
img('art/ic/icons.webp');

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) window.__ns = {
    get G() { return G; }, get mode() { return mode; }, seen, ui, vn, audio, mini, send, icon, SKILL, album: () => album,
    start(seed = 1, name = 'Robin') { startGame(newGame(seed, name)); return G; },
    /** Let the bot play, instantly, until stop(G) is true (a function, or a phase name) or the game ends. */
    until(stop, o = {}) {
        bot = makeBot({ route: 'all', hand: 0.9, seed: G.seed, ...o });
        const done = typeof stop === 'function' ? stop : (g) => !g.scene && g.phase === stop;
        for (let n = 0; n < 2e6 && !G.over && !done(G); n++) {
            const c = botCommand(G, bot);
            if (c) act(G, c); else { const m = botPlay(G, bot, 1 / 60); if (m) act(G, m); step(G, 1 / 60); }
            if (G.events.length > 500) G.events.splice(0, G.events.length - 100);
        }
        G.events = G.events.filter((e) => e.type === 'over');
        if (G.mg) { mini.begin(G); ui.taskText(G); }
        refresh(); return G.phase;
    },
    save: () => autosave(), hasSave: () => latestSlot() >= 0,
};
