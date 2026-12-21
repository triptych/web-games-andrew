// A Witch on the Line: entry point. Boots the machine, feeds typed and tapped commands to the sim, prints what the sim
// says, and moves between the title, the story and the end.
//
// ?debug=1 exposes window.__wl for the dev/ harnesses; &fast=1 skips the boot screen and prints at once.
import { VERSION, SAVE_KEY, MAX_SCORE } from './config.js';
import { View } from './view/view.js';
import { Audio } from './audio.js';
import { UI } from './ui.js';
import * as store from './save.js';
import { newGame, act, suggest, nextStep } from './sim/game.js';
import { playthrough } from './sim/bot.js';
import { W } from './sim/core.js';
import { setupCloudSave } from '../../lib/core/cloud-ui.js';

const params = new URLSearchParams(location.search), DEBUG = params.get('debug') === '1', FAST = DEBUG && params.get('fast') === '1';
const $ = (id) => document.getElementById(id);
const settings = store.loadSettings();
const calm = !!window.A11Y?.reducedMotion;
if (FAST || calm) settings.speed = 'instant';
const audio = new Audio(), view = new View($('view'));
view.calm = calm;
const coarse = () => matchMedia('(pointer: coarse)').matches;
const ui = new UI({ settings, onCommand: (c, label) => submit(c, { label, tapped: true }), onKey: () => audio.play('click') });

let G = null, mode = 'boot';             // boot | title | play | over
const seen = {}, history = []; let hist = 0;

const scene = () => (mode === 'title' || mode === 'boot' || !G ? 'title' : G.mode?.type === 'dead' ? 'dead' : undefined);

// ------------------------------------------------------------------ the page is as tall as what can be seen
function layout() { const vv = window.visualViewport; document.documentElement.style.setProperty('--vh', Math.round(vv ? vv.height : innerHeight) + 'px'); ui.fit(); }
layout();
new ResizeObserver(() => { view.fit(); view.frame(G, 0, scene()); ui.fit(); }).observe($('stage'));
addEventListener('resize', layout); window.visualViewport?.addEventListener('resize', layout);

function apply() {
    document.body.dataset.phosphor = settings.phosphor; document.body.classList.toggle('scan', !!settings.scan); document.body.classList.toggle('notaps', !settings.taps);
    view.setPhosphor(settings.phosphor); audio.setVolumes(+settings.sfx, +settings.music);
}
apply();

// ------------------------------------------------------------------ what the sim said
function drain() {
    const heard = [];
    for (const e of G.events.splice(0)) {
        seen[e.type] = (seen[e.type] ?? 0) + 1;
        if (e.type === 'say') { ui.print(e.text, e.kind); heard.push(e.text); }
        else if (e.type === 'chapter') { ui.card(e.n, e.title); audio.tune('chapter'); }
        else if (e.type === 'snd') audio.play(e.id);
        else if (e.type === 'fx') view.fx(e.id);
        else if (e.type === 'score') ui.toast(`+${e.n} points`);
        else if (e.type === 'shell') shell(e.verb);
        else if (e.type === 'end') { audio.tune('end'); }
    }
    refresh();
    window.A11Y?.announce?.(heard.join(' '));
}
function refresh() {
    if (!G) return;
    ui.status(G);
    ui.chips(G.over ? { opts: [['THE END', '', ending]] } : suggest(G));
    ui.fit();
}

function submit(line, { label, tapped = false } = {}) {
    if (mode !== 'play') return;
    line = String(line ?? '').trim();
    const dead = G.mode?.type === 'dead', asked = G.mode?.type === 'talk' || G.mode?.type === 'intent';
    $('cmd').value = '';
    if (G.over) { ending(); return; }
    if (!line && (!dead || !ui.idle() || ui.hasMore())) { if (!ui.idle()) ui.flush(); else ui.pageDown(); return; }
    ui.page();
    if (line && !asked) { ui.print('> ' + line, 'echo', { quick: true }); if (history[history.length - 1] !== line) history.push(line); }
    else if (asked && (G.mode.type === 'intent' || !/^\d+$/.test(line))) ui.print('> ' + (label ?? line), 'echo', { quick: true });
    hist = history.length;
    const was = G;
    act(G, line);
    drain();
    if (G === was && mode === 'play') keep();
    if (!tapped || !coarse()) focusLine();
}
const keep = () => { if (mode === 'play' && G) { if (G.over) store.clearAuto(); else store.autosave(G, ui.lines); } };
function focusLine() { if (!coarse() && mode === 'play' && !ui.top()) $('cmd').focus({ preventScroll: true }); }

function shell(verb) {
    if (verb === 'save') { const ok = store.saveSlot(G, ui.lines); ui.print(ok ? 'Saved. RESTORE brings you back to this moment.' : 'The disk is write-protected: this browser is not letting the game save.', 'sys'); if (ok) cloud.autosave(); }
    else if (verb === 'restore') { const s = store.loadSlot(); if (s) queueMicrotask(() => start(s.G, s.log)); else ui.print('There is no game saved with SAVE. UNDO goes back to the last checkpoint.', 'sys'); }
    else if (verb === 'restart') queueMicrotask(() => sure('restart', 'Start again from Chapter 1?', () => start(newGame())));
    else if (verb === 'quit') queueMicrotask(toTitle);
}

// ------------------------------------------------------------------ moving between the title, the story and the end
function show(m) { mode = m; document.body.dataset.mode = m; $('menu').hidden = m !== 'title'; $('boot').hidden = m !== 'boot'; }
function start(g, log) {
    G = g; ui.closeAll(); ui.clear(); show('play'); ui.pick = ui.use = null; view.key = '';
    if (log) { audio.hush(); for (const [t, k] of log) ui.print(t, k, { quick: true }); ui.page(); if (!G.mode) act(G, 'look'); else ui.anchor = null; }
    drain(); keep(); focusLine();
}
function toTitle() {
    if (mode === 'play') { keep(); cloud.autosave({ force: true }); }
    ui.closeAll(); ui.flush(); show('title'); audio.hush();
    $('btn-continue').hidden = !store.hasSave(); $('btn-new').classList.toggle('primary', $('btn-continue').hidden);
    (store.hasSave() ? $('btn-continue') : $('btn-new')).focus({ preventScroll: true });
}
function ending() {
    if (!G?.over) return; mode = 'over'; document.body.dataset.mode = 'over';
    $('over-line').textContent = `${G.score} of ${MAX_SCORE} points, in ${G.turns} turns.`;
    $('over-more').textContent = G.deaths ? `The Order caught you ${G.deaths} time${G.deaths > 1 ? 's' : ''}. Nobody else remembers.` : 'They never laid a hand on you.';
    ui.open('over');
}
function sure(id, text, yes) { $('sure-text').textContent = text; sure.yes = yes; ui.open('sure'); }
function pause() { if (mode === 'play' && !ui.top()) { ui.flush(); ui.open('pause'); } }

const MENU = {
    continue: () => { const s = store.loadAuto(); if (s) start(s.G, s.log); else { ui.toast('That save could not be read.'); toTitle(); } },
    new: () => (store.hasSave() ? sure('new', 'Start a new story? The one in progress will be lost.', () => start(newGame())) : start(newGame())),
    howto: () => ui.open('howto'), settings: () => { sync(); ui.open('settings'); },
    resume: () => { ui.close(); focusLine(); }, save: () => { ui.close(); submit('save', { tapped: true }); }, restore: () => { ui.close(); submit('restore', { tapped: true }); }, quit: toTitle,
    again: () => start(newGame()), title: () => { ui.closeAll(); toTitle(); },
    yes: () => { ui.close(); const f = sure.yes; sure.yes = null; f?.(); }, no: () => ui.close(), menu: pause,
};
document.addEventListener('click', (e) => { const b = e.target.closest?.('button[data-act]'); if (b && MENU[b.dataset.act]) { audio.play('ok'); MENU[b.dataset.act](); } });

// ------------------------------------------------------------------ settings
function sync() { for (const i of document.querySelectorAll('[data-set]')) { if (i.type === 'checkbox') i.checked = !!settings[i.dataset.set]; else i.value = settings[i.dataset.set]; } $('btn-wipe').textContent = 'Erase saved games'; wiping = false; }
let wiping = false;
for (const i of document.querySelectorAll('[data-set]')) i.addEventListener('input', () => { settings[i.dataset.set] = i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value; apply(); store.saveSettings(settings); if (i.type === 'range') audio.play('ok'); });
$('btn-wipe').addEventListener('click', () => { if (!wiping) { wiping = true; $('btn-wipe').textContent = 'Really erase? Tap again'; return; } store.clearAll(); wiping = false; $('btn-wipe').textContent = 'Erased'; if (mode === 'title') $('btn-continue').hidden = true; });

// ------------------------------------------------------------------ keys and taps
$('form').addEventListener('submit', (e) => { e.preventDefault(); submit($('cmd').value); });
$('cmd').addEventListener('keydown', (e) => {
    const empty = !$('cmd').value;
    if (e.key === 'ArrowUp' && history.length) { e.preventDefault(); hist = Math.max(0, hist - 1); $('cmd').value = history[hist] ?? ''; }
    else if (e.key === 'ArrowDown') { e.preventDefault(); hist = Math.min(history.length, hist + 1); $('cmd').value = history[hist] ?? ''; }
    else if (e.key === ' ' && empty) { e.preventDefault(); if (!ui.idle()) ui.flush(); else ui.pageDown(); }
    else if (empty && /^[1-9]$/.test(e.key) && !e.repeat && (G?.mode?.type === 'talk' || G?.mode?.type === 'intent') && ui.S?.opts?.[+e.key - 1]) { e.preventDefault(); const o = ui.S.opts[+e.key - 1]; submit(o[1], { label: o[0] }); }
    else if (e.key.length === 1) audio.play('key');
});
$('cmd').addEventListener('focus', () => { if (coarse()) document.body.classList.add('typing'); });
$('cmd').addEventListener('blur', () => { document.body.classList.remove('typing'); setTimeout(() => ui.fit(), 60); });
addEventListener('keydown', (e) => {
    if (mode === 'boot') { e.preventDefault(); booted(); return; }
    if (e.key === 'Escape') { if (document.querySelector('.wg-cloud')) return; if (ui.top() && ui.top() !== 'over') ui.close(); else if (!ui.top()) pause(); return; }
    if (e.key === 'F1' && !ui.top()) { e.preventDefault(); ui.open('howto'); return; }
    if (mode !== 'play' || ui.top() || e.ctrlKey || e.metaKey || e.altKey) return;
    const a = document.activeElement;
    if (e.key.length === 1 && e.key !== ' ' && (a === document.body || a === $('log'))) $('cmd').focus({ preventScroll: true });
    else if (e.key === ' ' && a !== $('cmd') && a?.tagName !== 'BUTTON') { e.preventDefault(); if (!ui.idle()) ui.flush(); else ui.pageDown(); }
});
$('log').addEventListener('click', () => { if (getSelection()?.toString()) return; if (!ui.idle()) ui.flush(); else ui.pageDown(); });
$('more').addEventListener('click', () => { ui.pageDown(); focusLine(); });
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => audio.init(), { capture: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); });
addEventListener('pagehide', keep);

// ☁️ Cloud Save (lib/core/cloud-ui.js): one sign-in for every game on the site; this game's rows are 'game-186'.
const cloud = setupCloudSave({ game: 'game-186', keys: SAVE_KEY, version: VERSION, flush: keep, poll: true, summary: (s) => { const g = (s.auto ?? s.slot)?.g; return g ? `Chapter ${g.ch} · ${g.score} points` : ''; } });
document.addEventListener('click', (e) => { if (!e.target.closest?.('[data-act="cloud"]')) return; e.stopPropagation(); cloud.open(); }, true);

// ------------------------------------------------------------------ switching the machine on
const POST = ['AWX 286 BIOS  Rev 3.10', '80286 CPU at 12 MHz ... OK', '640K base memory ....... OK', 'Mono graphics 720 x 348  OK', 'Fixed disk 0: 20 MB .... OK', '', 'C:\\>CD GAMES', 'C:\\GAMES>WITCH.EXE', '', 'One new message.'];
let bootT = 0, bootN = 0;
function boot(dt) { bootT += dt; while (bootN < POST.length && bootT > bootN * 0.26 + 0.15) { $('boot-text').textContent += POST[bootN++] + '\n'; if (bootN === 1) audio.play('ok'); } if (bootT > POST.length * 0.26 + 0.9) booted(); }
function booted() { if (mode !== 'boot') return; audio.want = 'title'; if (audio.ctx) audio.tune('title'); const w = audio.want; toTitle(); audio.want = w; if (audio.ctx) audio.tune('title'); }
$('boot').addEventListener('click', booted);
$('version').textContent = `v${VERSION}`;

show('boot'); if (FAST || calm) booted();
let last = performance.now();
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
    if (mode === 'boot') { boot(dt); return; }
    ui.update(dt); view.talking = ui.speaking;
    view.frame(G, dt, scene());
    if (mode === 'play' && !ui.top()) audio.pulse(dt, G.timer && !G.mode ? G.timer.n : null);
}
requestAnimationFrame(frame);
document.fonts?.load?.('20px VT323').then(() => { view.acc = 1; ui.fit(); }).catch(() => {});

if (DEBUG) {
    window.__wl = {
        get G() { return G; }, get mode() { return mode; }, seen, ui, view, audio, settings, W, version: VERSION,
        start() { start(newGame()); return G; }, run(c) { submit(c); return G; }, next: () => nextStep(G), suggest: () => suggest(G), booted,
        /** Plays the straight road until test(G) is true, then shows that moment through the real page. */
        until(test, look = true) { const r = playthrough({ until: test }); const log = r.G.events.filter((e) => e.type === 'say').slice(-5).map((e) => [e.text, e.kind]); r.G.events.length = 0; start(r.G, r.G.mode ? log : undefined); if (look && !r.G.mode) submit('look'); return r.G; },
    };
}
