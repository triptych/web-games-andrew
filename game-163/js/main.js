// PAGEFORGE — boot, mode machine, fixed-pacing loop, input routing and debug hooks.
import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { SAVE_KEY, VERSION, MAX_FRAME } from './config.js';
import { newGame, act, step, unlockedParts, pageAvailable, runToEnd } from './sim/game.js';
import { PAGES, PARTS, STORY, DIRECTIONAL } from './sim/data.js';
import { solvePage, buildSolution, playAll } from './sim/bot.js';
import { View } from './view/view.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave } from './save.js';
import * as ui from './ui.js';
import { $ } from './ui.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = Math.min(20, Math.max(1, +params.get('fast') || 1));

const settings = loadSettings();
const audio = new Audio();
const input = new Input();
const view = new View($('view'));
let G = loadGame() || newGame(1);
let mode = 'title';
let tool = { kind: 'part', part: 'belt' };
let dir = 0;
let overlay = null;          // a sheet over the current mode: 'howto' | 'settings' | 'pause'
let dirty = false, lastSave = 0, eraseArmed = false;
let resultTimer = 0, resultPending = null, storyCb = null, storyIdx = 0, storyList = [];
const counts = {};

// ---- helpers -------------------------------------------------------------------------

const saveNow = () => { if (dirty) { saveGame(G); dirty = false; lastSave = performance.now(); } };

function setMode(m) {
    mode = m;
    ui.hideScreens(); overlay = null;
    document.body.classList.toggle('playing', m === 'play');
    ui.show('hud', m === 'play');
    if (m !== 'play') document.body.classList.remove('mira-open');
    if (m === 'title') { ui.show('title'); $('btn-continue').hidden = !hasSave(); $('version').textContent = 'v' + VERSION; audio.playMusic('title'); }
    if (m === 'contents') { ui.buildContents(G, openPage); ui.show('contents'); audio.playMusic('title'); }
    if (m === 'play') {
        const i = PAGES.findIndex(p => p.id === G.pageId);
        audio.playMusic(i % 2 ? 'b' : 'a');
    }
    input.flush();
    layout();
}

function openSheet(id) {
    overlay = id; ui.show(id);
    input.flush();
}
function closeSheet() { if (overlay) { ui.show(overlay, false); overlay = null; input.flush(); } }

function story(list, arts, done) {
    mode = 'story'; storyList = list; storyIdx = 0; storyCb = done;
    $('story-art').dataset.arts = arts.join(',');
    ui.hideScreens(); ui.show('story'); ui.show('hud', false); document.body.classList.remove('playing');
    renderStory();
}
function renderStory() {
    const arts = $('story-art').dataset.arts.split(',');
    const a = arts[Math.min(storyIdx, arts.length - 1)];
    $('story-art').src = `art/${a}.webp`;
    $('story-text').textContent = storyList[storyIdx];
    $('story-next').textContent = storyIdx === storyList.length - 1 ? 'Begin' : 'Next';
    if (storyCb && storyList === STORY.ending) $('story-next').textContent = storyIdx === storyList.length - 1 ? 'The End' : 'Next';
}

function startNew() {
    clearSave(); G = newGame(1 + (Date.now() % 9973)); dirty = true; saveNow();
    settings.seenIntro = true; saveSettings(settings);
    story(STORY.intro, ['yardsale', 'tome-open', 'mira-trapped', 'mira-trapped'], () => setMode('contents'));
    audio.playMusic('title');
}

function openPage(id) {
    if (!act(G, { cmd: 'open', id })) return;
    const p = G.page;
    setMode('play');
    view.setPage(G);
    const first = !G.progress[p.id];
    const i = PAGES.indexOf(p);
    $('page-no').textContent = `Page ${i + 1} of ${PAGES.length}`;
    $('page-name').textContent = p.name;
    tool = { kind: 'part', part: unlockedParts(G).includes(tool.part) ? tool.part : 'belt' };
    ui.buildParts(G, tool, pickPart);
    miraSay(first ? p.intro : '', 'hopeful');
    ui.setStatus('');
    refresh();
}

function miraSay(text, mood) {
    $('mira').hidden = !text;
    document.body.classList.toggle('mira-open', !!text);
    if (text) { $('mira-text').textContent = text; $('mira-img').src = ui.miraSrc(mood); }
    layout();
}

function pickPart(t) { tool = { kind: 'part', part: t }; refresh(); }
function refresh() { if (G.page) ui.syncTools(G, tool, dir); }

function layout() {
    view.resize();
    if (mode !== 'play') { view.setFree({ left: 0, top: 0, right: 0, bottom: 0 }); return; }
    const H = view.h;
    const bar = $('topbar').getBoundingClientRect();
    let top = bar.bottom + 6;
    if (!$('mira').hidden) top = Math.max(top, $('mira').getBoundingClientRect().bottom + 6);
    const pal = $('palette').getBoundingClientRect();
    view.setFree({ left: 8, right: 8, top, bottom: Math.max(60, H - pal.top + 26) });
}

// ---- running / result ---------------------------------------------------------------

function toggleRun() {
    if (!G.page) return;
    if (G.run) { act(G, { cmd: 'stop' }); ui.setStatus(''); refresh(); return; }
    miraSay('', 'hopeful');
    act(G, { cmd: 'run' });
    ui.setStatus('Running…');
    refresh();
}

function showResult() {
    const r = G.run, p = G.page, i = PAGES.indexOf(p);
    ui.show('result');
    $('result-mira').src = ui.miraSrc('joy');
    $('result-title').textContent = r.first ? `${p.name} complete!` : `${p.name} again!`;
    ui.stars(r.stars, $('result-stars'));
    $('result-text').textContent = p.outro || 'The page glows and turns by itself.';
    $('result-stats').textContent = `${r.tick} ticks (par ${p.par.ticks}) · ${r.ink} ink (par ${p.par.ink})`;
    const un = r.first && p.unlocks ? PARTS[p.unlocks] : null;
    $('result-unlock').hidden = !un;
    if (un) $('result-unlock').textContent = `New part: ${un.name}. ${un.blurb}`;
    const b = $('result-btns'); b.innerHTML = '';
    const add = (label, cls, fn) => { const x = document.createElement('button'); x.className = 'btn ' + cls; x.textContent = label; x.addEventListener('click', fn); b.appendChild(x); return x; };
    if (p.final) {
        add('Free Mira!', 'primary', () => { ui.show('result', false); finalStory(); });
    } else {
        if (pageAvailable(G, i + 1)) add('Next page', 'primary', () => { ui.show('result', false); act(G, { cmd: 'close' }); openPage(PAGES[i + 1].id); });
        add('Improve', '', () => { ui.show('result', false); act(G, { cmd: 'stop' }); refresh(); });
        add('The Book', '', () => { ui.show('result', false); act(G, { cmd: 'close' }); setMode('contents'); });
    }
    b.querySelector('button')?.focus();
    saveNow();
}

function finalStory() {
    audio.playMusic('freed');
    story(STORY.ending, ['freed', 'freed', 'freed'], () => setMode('contents'));
    // the story helper wipes music choice only through setMode; keep the finale tune
}

// ---- sim events ---------------------------------------------------------------------

function drainEvents() {
    const evs = G.events.splice(0);
    for (const e of evs) {
        counts[e.type] = (counts[e.type] || 0) + 1;
        view.onEvent(e); audio.event(e);
        if (e.type === 'place' || e.type === 'rotate' || e.type === 'erase') { dirty = true; refresh(); }
        else if (e.type === 'pagewin') { dirty = true; ui.setStatus('Page complete!', 'good'); resultPending = performance.now() + 900 / Math.min(2, FAST); miraSay('', 'joy'); }
        else if (e.type === 'jam') {
            ui.setStatus(`${G.run.reason} Press Edit to fix the machine.`, 'bad');
            miraSay('Hmm, it has stopped. Press Edit and check the arrows and what each crucible still needs!', 'worried');
            refresh();
        } else if (e.type === 'unlock') ui.toast('New part unlocked!');
        else if (e.type === 'tick' && G.run) refresh();
    }
}

// ---- pointer on the board -----------------------------------------------------------

let drag = null;
const canvas = $('view');

function cellDirTo(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    if (Math.abs(dx) + Math.abs(dy) !== 1) return -1;
    return dx === 1 ? 0 : dy === 1 ? 1 : dx === -1 ? 2 : 3;
}
function applyTool(cell, first) {
    if (!G.page || G.run) return;
    const board = G.board, p = G.page, cur = board[cell.y * p.w + cell.x];
    if (tool.kind === 'erase') { act(G, { cmd: 'erase', x: cell.x, y: cell.y }); return; }
    const part = tool.part;
    if (first && cur && cur.t === part) {
        if (part !== 'bridge') { act(G, { cmd: 'rotate', x: cell.x, y: cell.y }); dir = G.board[cell.y * p.w + cell.x].d; refresh(); }
        return;
    }
    act(G, { cmd: 'place', x: cell.x, y: cell.y, part, d: dir, f: null });
}
canvas.addEventListener('pointerdown', (e) => {
    audio.init();
    if (mode !== 'play' || overlay) return;
    const cell = view.pick(e.clientX, e.clientY);
    if (!cell) return;
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
    drag = { id: e.pointerId, last: cell };
    applyTool(cell, true);
});
canvas.addEventListener('pointermove', (e) => {
    const cell = view.pick(e.clientX, e.clientY);
    view.setHover(e.pointerType === 'mouse' || drag ? cell : null);
    if (!drag || e.pointerId !== drag.id || !cell || (cell.x === drag.last.x && cell.y === drag.last.y)) return;
    if (tool.kind === 'part' && tool.part === 'belt' && !G.run) {
        const d = cellDirTo(drag.last, cell);
        if (d >= 0) {
            // turn the belt we are leaving toward the one we are entering, then lay the new one
            const prev = G.board[drag.last.y * G.page.w + drag.last.x];
            if (prev && prev.t === 'belt') act(G, { cmd: 'place', x: drag.last.x, y: drag.last.y, part: 'belt', d, f: null });
            dir = d; act(G, { cmd: 'place', x: cell.x, y: cell.y, part: 'belt', d, f: null });
        }
    } else if (tool.kind === 'erase') applyTool(cell, false);
    drag.last = cell; refresh();
});
for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, () => { drag = null; });
canvas.addEventListener('pointerleave', () => { if (!drag) view.setHover(null); });

// ---- buttons and keys ---------------------------------------------------------------

$('btn-run').addEventListener('click', toggleRun);
$('tool-erase').addEventListener('click', () => { tool = tool.kind === 'erase' ? { kind: 'part', part: 'belt' } : { kind: 'erase' }; refresh(); });
$('tool-rot').addEventListener('click', () => { dir = (dir + 1) % 4; refresh(); });
$('tool-clear').addEventListener('click', () => { act(G, { cmd: 'clear' }); refresh(); });
$('btn-menu').addEventListener('click', () => openSheet('pause'));
$('mira-ok').addEventListener('click', () => miraSay('', 'hopeful'));
for (const b of document.querySelectorAll('.sp')) b.addEventListener('click', () => { act(G, { cmd: 'speed', value: +b.dataset.speed }); settings.speed = G.speed; saveSettings(settings); refresh(); });
$('story-next').addEventListener('click', () => {
    audio.init();
    if (storyIdx < storyList.length - 1) { storyIdx++; renderStory(); } else { const cb = storyCb; storyCb = null; cb?.(); }
});
$('toc-title').addEventListener('click', () => setMode('title'));
for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', closeSheet);
for (const b of document.querySelectorAll('[data-act]')) b.addEventListener('click', () => {
    audio.init();
    const a = b.dataset.act;
    if (a === 'continue') { G = loadGame() || G; setMode('contents'); }
    else if (a === 'new') {
        if (hasSave() && !eraseArmed) { eraseArmed = true; b.textContent = 'Tap again to erase your book'; setTimeout(() => { eraseArmed = false; b.textContent = 'New Book'; }, 3500); }
        else { eraseArmed = false; b.textContent = 'New Book'; startNew(); }
    }
    else if (a === 'howto') { if (overlay) ui.show(overlay, false); openSheet('howto'); }
    else if (a === 'cloud') cloudUI.open();
    else if (a === 'settings') { if (overlay) ui.show(overlay, false); openSheet('settings'); }
    else if (a === 'resume') closeSheet();
    else if (a === 'contents') { act(G, { cmd: 'close' }); setMode('contents'); }
});
const sfx = $('set-sfx'), mus = $('set-music');
sfx.value = settings.sfx; mus.value = settings.music;
audio.setVolumes(+sfx.value, +mus.value);
const volChange = () => { settings.sfx = +sfx.value; settings.music = +mus.value; audio.setVolumes(settings.sfx, settings.music); saveSettings(settings); };
sfx.addEventListener('input', volChange); mus.addEventListener('input', volChange);
$('set-delete').addEventListener('click', (e) => {
    const b = e.currentTarget;
    if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Tap again to delete'; setTimeout(() => { delete b.dataset.armed; b.textContent = 'Delete saved book'; }, 3000); return; }
    clearSave(); G = newGame(1); delete b.dataset.armed; b.textContent = 'Delete saved book'; closeSheet(); setMode('title'); ui.toast('Saved book deleted');
});

function handleKey(k) {
    const code = k.key;
    if (code === 'Escape') { if (overlay) closeSheet(); else if (mode === 'play') openSheet('pause'); return; }
    if (mode !== 'play' || overlay || !G.page) return;
    if (!$('result').hidden) return;
    if (code === 'Space') { toggleRun(); return; }
    if (G.run) return;
    const parts = unlockedParts(G);
    if (/^Digit[1-7]$/.test(code)) { const t = parts[+code.slice(5) - 1]; if (t) pickPart(t); }
    else if (code === 'KeyR') {
        const c = view.hover;
        if (c && G.board[c.y * G.page.w + c.x]) { act(G, { cmd: 'rotate', x: c.x, y: c.y }); } else dir = (dir + 1) % 4;
        refresh();
    } else if (code === 'KeyX') { tool = tool.kind === 'erase' ? { kind: 'part', part: 'belt' } : { kind: 'erase' }; refresh(); }
    else if (code === 'Delete' || code === 'Backspace') { const c = view.hover; if (c) act(G, { cmd: 'erase', x: c.x, y: c.y }); }
}

window.addEventListener('pointerdown', () => audio.init(), { capture: true });
window.addEventListener('keydown', () => audio.init(), { capture: true });
window.addEventListener('resize', layout);
window.visualViewport?.addEventListener('resize', layout);
// Don't turn the title's blank book into a save on this device or in the cloud.
function saveOnHide() { if (mode !== 'title') { dirty = true; saveNow(); } }
document.addEventListener('visibilitychange', () => { if (document.hidden) saveOnHide(); });
window.addEventListener('pagehide', saveOnHide);

const cloudUI = setupCloudSave({
    game: 'game-163', keys: SAVE_KEY, version: VERSION,
    summary: (s) => `${s.data.pages} pages · ${s.data.stars} stars`,
    flush: saveNow,
});

// ---- loop ---------------------------------------------------------------------------

let last = performance.now();
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000); last = now;
    const k = input.next(); if (k) handleKey(k);
    if (mode === 'play' && G.run) step(G, {}, dt * FAST);
    drainEvents();
    if (resultPending && now >= resultPending) { resultPending = null; if (mode === 'play' && G.run?.status === 'won') showResult(); }
    if (dirty && now - lastSave > 1500) { saveNow(); cloudUI.autosave(); }
    try { view.frame(G, dt); } catch (err) { console.error(err); }
}

// ---- boot ---------------------------------------------------------------------------

G.speed = settings.speed === 2 || settings.speed === 4 ? settings.speed : G.speed;
input.onTouch = () => document.body.classList.add('touch');
setMode('title');
view.loadModels().then(() => { if (G.page) view.setPage(G); }).catch(() => { /* plain shapes */ });
requestAnimationFrame(frame);

if (DEBUG) {
    window.__pf = {
        get G() { return G; }, get dir() { return dir; }, get mode() { return mode; }, get tool() { return tool; }, counts, view, audio,
        start(seed = 1) { G = newGame(seed); setMode('contents'); return G; },
        open(id) { openPage(id); },
        solutionOf(id) { return PAGES.find(p => p.id === id).solution; },
        solve(id) { buildSolution(G, id); view.setPage(G); refresh(); },
        autoplay(on = true) {
            if (!on) return;
            for (const p of PAGES) { if (!pageAvailable(G, PAGES.indexOf(p))) break; solvePage(G, p.id); }
            G.run = null; G.events.length = 0;
        },
        ff(seconds) { const n = Math.round(seconds / 0.1); for (let i = 0; i < n; i++) step(G, {}, 0.1); drainEvents(); },
        runToEnd() { return runToEnd(G); },
        playAll() { return playAll(G); },
        story, finalStory, showResult, setMode, toggleRun,
    };
}
