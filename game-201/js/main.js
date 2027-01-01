// Twilight Midway: boot, the fixed-step loop, input routing, saving, and the debug hooks (?debug=1).

import { STEP, MAX_FRAME, SAVE_KEY, VERSION } from './config.js';
import { View } from './view/view.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { Director } from './director.js';
import { Trailer } from './trailer.js';
import { loadSettings, saveSettings, saveGame, loadGame, clearSave } from './save.js';
import { newGame, act as simAct, step } from './sim/game.js';
import { makeBot, botAct } from './sim/bot.js';
import { areaOf, GIRL_IDS } from './sim/data.js';
import { onArt } from './view/assets.js';
import { setupCloudSave } from '../../lib/core/cloud-ui.js';

const params = new URLSearchParams(location.search), DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(40, +(params.get('fast') || 1))) : 1;
const $ = (id) => document.getElementById(id);

const settings = loadSettings(), audio = new Audio(), canvas = $('view'), view = new View(canvas), input = new Input(canvas);
view.night.ping = (k) => audio.ctx && audio.chime([72 + [0, 4, 7, 12, 16][k - 1], 84 + [0, 4, 7, 12, 16][k - 1]], .04, .16, .7);      // one lantern lights, one bell
let G = null, mode = 'title', acc = 0, time = 0, last = performance.now(), saveT = 0, warmed = null, bot = null, botN = 0;
const seen = {};
$('enter').addEventListener('click', () => act({ t: 'hurry' }));

onArt(() => { if (ui.stack.length) ui.paint(); });
audio.setVolumes(settings.sfx, settings.music, settings.voice); view.fx.calm = settings.calm;
const act = (c) => { const ok = simAct(G, c); return ok; };
const ui = new UI({ act, audio, settings, view, go, skipFilm: () => closeFilm(), onSettings: (s) => { saveSettings(s); audio.setVolumes(s.sfx, s.music, s.voice); view.fx.calm = s.calm; } });
const cloud = setupCloudSave({ game: 'game-201', keys: SAVE_KEY, version: VERSION, flush: save, summary: (s) => { const d = s?.data || s; return d?.day ? `Day ${d.day} · stage ${d.stage} · ${Object.keys(d.girls || {}).length} girls` : 'A carnival'; } });
const director = new Director({ ui, act: (c) => act(c), go: (w) => go(w) });
function storyMode(on) { if (!G) return; act({ t: 'story', on }); director.paused = false; director.hands = 0; director.wait = 1.5; director.pill(); if (on) G.auto = false; ui.refresh(true); save(); }
$('set-story').addEventListener('change', (e) => { storyMode(e.target.checked); ui.toast(e.target.checked ? 'Story Mode: sit back, the show runs itself.' : 'Story Mode is off. The show is yours.', true); });
function save() { if (mode === 'play') return saveGame(G); return false; }

// ------------------------------------------------------------------ title
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => audio.init(), { capture: true });
function toTitle() {
    ui.closeAll(); ui.show(false); mode = 'title'; audio.play('title'); document.body.classList.remove('fight', 'open', 'night', 'bossy', 'linked', 'quiet'); $('order').textContent = ''; for (const id of ['boss', 'enter', 'combo', 'act', 'camp']) $(id).hidden = true;
    const g = loadGame();
    $('title-save').textContent = g ? `Day ${g.day} · Stage ${g.stage} · ${Object.keys(g.girls).length} of ${GIRL_IDS.length} girls${g.best > 20 ? ` · best on the endless road: ${g.best}` : ''}${g.story ? ' · Story Mode' : ''}` : '';
    view.met = g ? ['mei', 'anaya'].filter((q) => g.girls[q]) : []; ui.open('title'); director.pill(G); names(g);
}
/** What the two ways in are called depends on what the save is. */
function names(g) {
    if ($('btn-gates').disabled) return;
    $('btn-gates').textContent = g?.story ? 'Continue the Story' : 'Open the Gates';
    $('btn-story').innerHTML = g?.story ? '<img class="i" src="art/ic/hand.webp" alt=""> Play it myself<small>the same carnival, with you in charge</small>' : '<img class="i" src="art/ic/book.webp" alt=""> Story Mode<small>sit back: the show runs itself</small>';
}
function start(g) {
    G = ui.G = g; ui.closeAll(); mode = 'play'; acc = 0; input.clear(); ui.show(true); view.last = ''; view.fade = 1; view.battle.reset(); view.fx.clear();
    ui.news = ''; ui.sel = G.squad.find(Boolean) || 'bella'; ui.refresh(true); save();
    ui.talkKey = null; ui.galaOn = false;
    if (G.phase === 'result') ui.open('result');
    if (G.draft) ui.open('recruit');
}
// The opening film plays once, for somebody new, on the way in; the menu has it for later.
let after = null;
const film = new Trailer({ onEnd: () => closeFilm(), onFail: () => { const n = after; closeFilm(); if (!n) ui.toast('The film could not be played here.'); } });
function playFilm(then) { after = then; audio.setVolumes(0, 0); ui.open('trailer'); film.play(Math.max(settings.sfx, settings.music)); }
function closeFilm() {
    if (!film.on) return;
    film.stop(); audio.setVolumes(settings.sfx, settings.music, settings.voice); ui.close('trailer');
    const n = after; after = null; if (n) n();
}
$('btn-film').hidden = !film.can;
for (const [id, story] of [['btn-gates', false], ['btn-story', true]]) $(id).addEventListener('click', () => {
    audio.init();
    const g = loadGame(), enter = () => { start(g || newGame((Date.now() % 1e9) | 0)); if (story) storyMode(!g?.story); };                 // the big button goes on the way the save was left
    if (g || settings.film || !film.can || (DEBUG && params.get('film') !== '1')) return enter();
    settings.film = true; saveSettings(settings); playFilm(enter);
});
$('reset-yes').addEventListener('click', () => { clearSave(); start(newGame((Date.now() % 1e9) | 0)); });
for (const b of document.querySelectorAll('[data-act]')) b.addEventListener('click', () => {
    audio.ui('click');
    if (b.dataset.act === 'gala') { ui.closeAll(); ui.gala(G, true); } else if (b.dataset.act === 'retreat') { ui.closeAll(); act({ t: 'retreat' }); } else if (b.dataset.act === 'cloud') cloud.open(); else if (b.dataset.act === 'film') playFilm(null); else { save(); cloud.autosave({ force: true }); toTitle(); }
});

/** The buttons on the deck, and their keys. */
function go(what, arg) {
    if (['roster', 'prizes', 'guide', 'recruit', 'booths'].includes(what)) {
        audio.ui('open'); ui.open(what);
        if (what === 'booths' && arg) $('bh-' + arg)?.scrollIntoView({ block: 'start' });
        return;
    }
    if (what === 'auto') { act({ t: 'auto-encore', on: !G.auto }); audio.ui('click'); ui.toast(G.auto ? 'Auto: they use their skills by themselves, without the Encore bonus.' : 'Encores are yours again.'); ui.refresh(true); return; }
    if (what === 'speed') { settings.speed = settings.speed >= (G.best >= 5 ? 3 : 2) ? 1 : settings.speed + 1; saveSettings(settings); audio.ui('click'); ui.refresh(true); return; }
    if (what === 'dusk') { if (act({ t: 'dusk' })) { const gala = G.result?.gala; ui.close('result'); if (gala) ui.gala(G); view.night.look(1190); view.night.x = 1190; } }
    else if (!act({ t: what })) { audio.ui('no'); if (what === 'open') { ui.toast('Put at least one girl in a booth first.'); ui.open('booths'); } return; }
    ui.refresh(true); save();
}

// ------------------------------------------------------------------ input
input.onPan = (dx) => { if (mode === 'play' && !ui.top()) view.night.pan(-dx / (view.night.layout(view.box).s || 1)); };
input.onTap = (x, y) => {
    if (mode === 'play' && !ui.top() && G.battle?.mode === 'enter') { act({ t: 'hurry' }); return; }
    if (mode !== 'play' || ui.top() || (G.phase !== 'night' && G.phase !== 'open')) return;
    const h = view.hit(x, y, G);
    if (h?.tip) act({ t: 'tip', id: h.tip });
    else if (h?.wish) act({ t: 'wish', id: h.wish });
    else if (h?.star && G.phase === 'night' && !G.opened) { audio.ui('open'); ui.open('star'); }
    else if (h && !h.star && G.phase === 'night') go(h.recruit ? 'recruit' : 'booths', h.booth);
};
input.onUp = (k) => { if (mode === 'play' && G.night?.act?.on && ['Space', 'Enter'].includes(k)) act({ t: 'act', up: true }); };
function press(p) {
    const k = p.key;
    if (document.querySelector('dialog[open]')) return;                 // the cloud screen looks after itself
    if (ui.top() === 'scene' && (k === 'Space' || k === 'Enter') && !p.button) { ui.nextLine(); return; }
    if (ui.top()) {
        if (k === 'ArrowDown' || k === 'ArrowUp') ui.move(k === 'ArrowDown' ? 1 : -1);
        else if (k === 'Escape' || k === 'KeyP') ui.closeTop();
        else if (k === 'Enter' && p.pad) document.activeElement?.click?.();
        return;
    }
    if (mode !== 'play') return;
    if (k === 'Escape' || k === 'KeyP') { audio.ui('open'); ui.open('menu'); }
    else if (k === 'KeyX') { if (G.phase === 'battle' || G.phase === 'open') go('speed'); }
    else if ((k === 'Space' || k === 'Enter') && G.phase === 'open') act({ t: 'act' });
    else if (/^(Digit|Numpad)[1-3]$/.test(k) && G.phase === 'open') act({ t: 'act', i: +k.slice(-1) - 1 });
    else if (k === 'KeyZ') { if (G.phase === 'battle') go('auto'); }
    else if ((k === 'Enter' || k === 'Space') && G.battle?.mode === 'enter') act({ t: 'hurry' });
    else if (/^(Digit|Numpad)[1-4]$/.test(k)) { if (G.phase === 'battle') ui.encore($('party').children[+k.slice(-1) - 1]?.dataset.face); }
    else if (k === 'Enter' && !p.button) $('bar').querySelector('.primary')?.click();
}

// ------------------------------------------------------------------ the loop
function flush() {
    if (!G?.events.length) return;
    const ev = G.events.splice(0);
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    view.onEvents(G, ev); audio.onEvents(ev); ui.onEvents(G, ev);
    if (ev.some((e) => ['result', 'closed', 'dusk', 'dawn', 'joined', 'starup', 'copy', 'upgrade', 'draft', 'talent', 'equip', 'bought', 'relic', 'treat', 'gown', 'mastered', 'job'].includes(e.type))) { save(); cloud.autosave(); }
}
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, Math.max(0, (now - last) / 1000)); last = now; time += dt;
    input.poll();
    const p = input.next(); if (p) press(p);
    if (film.on) { acc = 0; return; }             // nothing behind the film is worth a phone's battery
    // sheets pause a battle or an open carnival; the picture behind them keeps breathing
    if (mode === 'play' && !ui.top() && !document.querySelector('dialog[open]')) {
        if (input.walk) view.night.pan(input.walk * dt * 900);
        if (view.fx.stop > 0 && FAST === 1) view.fx.stop -= dt;
        else {
            view.fx.slow = Math.max(0, view.fx.slow - dt); acc += dt * FAST * (view.fx.slow > 0 && FAST === 1 ? .28 : 1) * (G.night?.act ? 1 : G.phase === 'battle' || G.phase === 'open' ? settings.speed : 1);           // an act is always played at walking pace
            let n = 0;
            while (acc >= STEP && n++ < 12 * FAST) { if (bot && botN++ % 6 === 0) botAct(G, bot); director.play(G); step(G, STEP); acc -= STEP; if (ui.top()) break; }
        }
        saveT += dt; if (saveT > 12) { saveT = 0; save(); cloud.autosave(); }
    } else acc = 0;
    flush();
    if (mode === 'play' && !document.querySelector('dialog[open]')) director.frame(G, dt * (DEBUG ? FAST : 1));
    if (mode === 'play') {
        const B = G.battle, N = G.phase === 'open' && !ui.top() ? G.night.guests : [];
        if (!ui.galaOn) audio.play(B ? (B.units.some((u) => u.boss && u.hp > 0) ? 'boss' : 'battle') + (areaOf(B.stage) > 1 ? '2' : '') : G.phase === 'open' ? 'carnival' : G.phase === 'night' ? 'title' : 'day');
        audio.hum(N.length, N.reduce((a, g) => a + g.mood, 0) / (N.length || 1)); if (B && B !== warmed) { warmed = B; audio.warm(G.squad); }
        ui.refresh(); if (!ui.top() && !document.querySelector('dialog[open]')) ui.maybeTalk(G);
    }
    view.frame(G, mode, dt, time);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
window.addEventListener('pagehide', () => save());

toTitle();
requestAnimationFrame((t) => { last = t; frame(t); });
const gates = $('btn-gates');
view.load((k) => { if (k < 1) gates.textContent = `Lighting the lamps ${Math.round(k * 100)}%`; }).then(() => { gates.disabled = $('btn-story').disabled = false;  names(loadGame()); if (ui.top() === 'title') gates.focus({ preventScroll: true }); });

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    ui.stories = params.get('story') === '1';
    window.__tm = {
        get G() { return G; }, get mode() { return mode; }, seen, view, ui, director, audio, input, film, settings, act: (c) => { const r = act(c); flush(); ui.refresh(true); return r; }, save,
        start(seed = 1) { start(newGame(seed)); return G; },
        autoplay(on = true) { bot = on ? makeBot() : null; },
        /** Let the bot play until fn(G) is true (or n steps), without drawing. */
        until(fn, n = 2e6) { const b = makeBot(); for (let i = 0; i < n && !fn(G); i++) { if (i % 6 === 0) botAct(G, b); step(G, STEP); G.events.length = 0; } view.battle.reset(); view.fx.clear(); ui.closeAll(); ui.refresh(true); if (G.phase === 'result') ui.open('result'); return G.day; },
        /** Run the sim (no bot) for some seconds; events reach the screens and the effects as usual. */
        ff(sec) { for (let t = 0; t < sec && !ui.top(); t += STEP) { step(G, STEP); if (G.events.length) flush(); view.fx.step(STEP); } ui.refresh(true); },
        everyone(star = 1, lv = 5) { for (const g of ['bella', 'sylvie', 'mimi', 'pip', 'luna', 'roxy', 'choco', ...(G.best >= 10 ? ['mei'] : []), ...(G.best >= 15 ? ['anaya'] : [])]) G.girls[g] = { lv, xp: 0, star, dup: 0 }; ui.refresh(true); },
    };
}
