// BUTTERBOG — entry point. Runs the fixed-step simulation, routes taps, keys and events, and moves between the title
// and the game. The village keeps working while a raid is on, and while the page is closed.
//
// ?debug=1 exposes window.__bb for the dev/ harnesses; &fast=N runs N times the simulation per frame.

import { STEP, MAX_FRAME, VERSION, SAVE_KEY, PER_SEASON } from './config.js';
import { View } from './view/view.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI, foeTags } from './ui.js';
import { loadSettings, saveSettings, hasSave, saveGame, loadGame, clearSave } from './save.js';
import { newGame, step, act, away, season } from './sim/game.js';
import { makeBot, botPlay, botEvents } from './sim/bot.js';
import { FOES, RES, TOWERS, ABILITIES, UPGRADES, BUILDINGS, IDEAS, ideaCost, DECOS, SEASONS, BOSSES } from './sim/data.js';
import { MAPS, road } from './sim/maps.js';
import { upgradeCost } from './sim/raid.js';
import { buildCost, recruitCost, trade } from './sim/village.js';
import { INTRO, ENDING, friendTalk } from './script.js';
import { setupCloudSave } from '../../lib/core/cloud-ui.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(60, +(params.get('fast') || 1))) : 1;
const SPEEDS = [1, 2, 3];
const AWAY_MIN = 60;                       // closed for less than this isn't worth a report

const settings = loadSettings();
const audio = new Audio();
audio.volumes({ sfx: settings.sfx, music: settings.music, voice: settings.voice, muted: settings.muted });
const input = new Input();
let G = newGame(1), mode = 'title', acc = 0, time = 0, last = performance.now(), drawT = 0, speed = 1, bot = null, hiddenAt = 0, wasBusy = true;
const seen = {};
const ui = new UI({
    audio, settings, onAct: press,
    onSettings: (s) => { saveSettings(s); audio.volumes({ sfx: s.sfx, music: s.music, voice: s.voice, muted: s.muted }); },
    onDeleteSave: () => { clearSave(); refreshTitle(); },
});
const view = new View($('stage'), $('view'));

// ------------------------------------------------------------------ layout: sized from visualViewport, never 100vh
function layout() {
    const vv = window.visualViewport, w = Math.round(vv ? vv.width : innerWidth), h = Math.round(vv ? vv.height : innerHeight), r = document.documentElement.style;
    r.setProperty('--vw', w + 'px'); r.setProperty('--vh', h + 'px');
    r.setProperty('--map', Math.round(Math.min(w * 0.75, h * 0.5)) + 'px');
    view.resize();
}
window.addEventListener('resize', layout);
window.visualViewport?.addEventListener('resize', layout);

// ------------------------------------------------------------------ title and menus
function refreshTitle() { const s = hasSave(); $('btn-continue').hidden = !s; $('btn-new').classList.toggle('primary', !s); $('btn-new').textContent = 'New Game'; }
const unlock = () => audio.init();
for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, unlock, { capture: true });

let sureNew = 0;
function menu(e) {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'new') {
        if (hasSave() && Date.now() - sureNew > 4000) { sureNew = Date.now(); b.textContent = 'Start over? Tap again'; setTimeout(refreshTitle, 4000); return; }
        start(newGame((Date.now() % 1e9) | 0), true);
    } else if (a === 'continue') {
        const s = loadGame();
        if (!s) { ui.toast('That save could not be read.'); return; }
        start(s.G);
        catchUp(s.away);
    } else if (a === 'resume') ui.closeScreen('pause');
    else if (a === 'book') { ui.book(G); ui.openScreen('book'); }
    else if (a === 'quit') { save(); cloudUI.autosave({ force: true }); toTitle(); }
    else ui.openScreen(a);
}
$('title-menu').addEventListener('click', menu);
$('pause-menu').addEventListener('click', menu);

function start(g, fresh = false) {
    G = g; mode = 'play'; acc = 0; speed = 1; told.clear();
    for (const id of [...ui.stack]) ui.closeScreen(id);
    ui.queue.length = 0; ui.choose({}); ui.tab('road'); ui.sel.b = null; ui.html = {};
    view.reset(); view.preload(G);
    document.activeElement?.blur?.(); input.flush();
    if (fresh) { save(); ui.talk(INTRO); }
    music(); ui.draw(G, speed);
}
function toTitle() {
    for (const id of [...ui.stack]) ui.closeScreen(id);
    audio.hush(); mode = 'title'; G = newGame(1); refreshTitle(); ui.openScreen('title'); music();
}
/** Work done while the page was closed or hidden. */
function catchUp(secs) {
    if (secs < 5) return;
    const r = away(G, secs);
    if (secs >= AWAY_MIN) { ui.away(r.secs, r.got); audio.say('granny', 'back', { force: true }); }
    save();
}
function pause() { if (mode === 'play' && !ui.busy()) { audio.ui('click'); save(); ui.openScreen('pause'); } }

function music() {
    const s = season(G);
    audio.play(mode === 'title' ? 'title' : G.R ? (G.R.n % PER_SEASON === PER_SEASON - 1 ? 'boss' : s % 2 ? 'raid2' : 'raid') : s < 2 ? 'village' : 'winter');
}

// ------------------------------------------------------------------ doing things
const told = new Map();
/** Somebody says something in passing. At most once every `gap` seconds each, and never over a story. */
function bark(who, line, { force = false, gap = 45, show = false } = {}) {
    const k = who + line;
    if (!force && time - (told.get(k) ?? -1e9) < gap) return;
    if (audio.say(who, line, { force, gap: 5 })) { told.set(k, time); if (settings.subs || show) ui.bark(who, line); } else if (show) { told.set(k, time); ui.bark(who, line); }
}
function short(c) { const m = Object.entries(c).filter(([r, n]) => G.res[r] < n).map(([r, n]) => `${Math.ceil(n - G.res[r])} more ${RES[r].name.toLowerCase()}`); return m.length ? `Needs ${m.join(' and ')}` : ''; }
/** Try a command; say why if it can't be done. */
function go(cmd, price) {
    const r = act(G, cmd);
    if (r === true) { save(); ui.html.body = null; return true; }
    audio.ui('no'); ui.toast((r === 'cost' || r === 'Not enough shinies') && price ? short(price) : r);
    return false;
}
function bestAim() {
    let best = null, n = 0;
    for (const f of G.R?.foes || []) { const c = G.R.foes.reduce((a, o) => a + (Math.hypot(o.x - f.x, o.y - f.y) < ABILITIES.pie.radius ? Math.min(o.hp, 1e9) : 0), 0); if (c > n) { n = c; best = { x: f.x, y: f.y }; } }
    return best;
}
function throwPies(at) { const a = at || bestAim(); ui.sel.aim = null; ui.html.body = null; if (!a) { ui.toast('Nobody to throw at yet'); return; } go({ t: 'ability', a: 'pie', x: a.x, y: a.y }, ABILITIES.pie.cost); }
function useAbility(k) {
    if (!G.R) return;
    if (k !== 'pie') { if (go({ t: 'ability', a: k }, ABILITIES[k].cost) && k === 'drum') bark('pip', 'rally', { gap: 20 }); return; }
    if (ui.sel.aim) { throwPies(); return; }
    if (G.cd.pie > 0) { audio.ui('no'); ui.toast('The pies are still in the oven'); return; }
    const s = short(ABILITIES.pie.cost); if (s) { audio.ui('no'); ui.toast(s); return; }
    ui.choose({ aim: bestAim() || { x: 800, y: 600 } }); audio.ui('click');
}
function ring(again = false) {
    if (G.R) { ui.tab('road'); return; }
    if (!G.towers.length) { audio.ui('no'); ui.toast('Put somebody on a stump first'); ui.tab('road'); return; }
    if (go({ t: 'raid', again })) { ui.choose({}); ui.tab('road'); }
}
function place(kind, pad) { if (go({ t: 'place', kind, pad }, { shiny: TOWERS[kind].cost })) { bark('guard', kind); ui.choose({ tower: G.towers[G.towers.length - 1].id }); return true; } return false; }

/** Every button in the side panel and the top bar. */
function press(a, d) {
    if (mode !== 'play') return;
    const s = ui.sel;
    switch (a) {
        case 'pause': pause(); return;
        case 'speed': speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; audio.ui('click'); return;
        case 'claim': go({ t: 'goal' }); return;
        case 'goto': audio.ui('tab'); ui.tab(d.go); return;
        case 'bell': ring(); return;
        case 'again': ring(true); return;
        case 'auto': go({ t: 'auto', on: !G.auto }); audio.ui('click'); return;
        case 'foe': { const F = FOES[d.foe], t = foeTags(d.foe); audio.ui('click'); ui.toast(`${F.name}: ${F.text}${t.length ? ` (${t.join(', ')})` : ''}`); return; }
        case 'ability': useAbility(d.a); return;
        case 'clear': audio.ui('click'); ui.choose({}); return;
        case 'shop':
            if (s.pad !== null) { place(d.kind, s.pad); return; }
            audio.ui('click'); ui.choose({ placing: s.placing === d.kind ? null : d.kind }); return;
        case 'train': {
            const t = G.towers.find((o) => o.id === +d.id); if (!t) return;
            const lvl = t.lvl;
            if (go({ t: 'train', id: t.id, mastery: d.m }, upgradeCost(t))) bark('guard', lvl === 3 ? 'master' : 'train', { gap: 25 });
            return;
        }
        case 'mode': go({ t: 'mode', id: +d.id, mode: d.mode }); audio.ui('click'); return;
        case 'move': audio.ui('click'); s.moving = s.moving ? null : +d.id; return;
        case 'sell': if (go({ t: 'sell', id: +d.id })) ui.choose({}); return;
        case 'build': s.b = d.b; if (go({ t: 'build', b: d.b }, buildCost(G, d.b)) && G.b[d.b] === 1) bark('worker', 'built', { gap: 20 }); return;
        case 'trade': go({ t: 'trade', res: d.res }, { shiny: trade(G, d.res).cost }); return;
        case 'recruit': { const o = G.offers[+d.i]; if (o && go({ t: 'recruit', i: +d.i }, recruitCost(G))) { ui.toast(`${o.name} moves in!`); bark('worker', o.kind, { gap: 8 }); } return; }
        case 'reroll': go({ t: 'reroll' }, { shiny: 15 }); return;
        case 'farewell': if (s.bye !== +d.id) { s.bye = +d.id; audio.ui('click'); return; } s.bye = null; go({ t: 'farewell', gob: +d.id }); return;
        case 'idea': go({ t: 'idea', idea: d.i }, { trinket: ideaCost(G.ideas[d.i] || 0) }); return;
        case 'deco': if (go({ t: 'deco', deco: d.d }, DECOS[d.d].cost)) view.scene = 'village'; return;
    }
}

// ------------------------------------------------------------------ tapping the picture
const canvas = $('view');
let aiming = null;
canvas.addEventListener('pointerdown', (e) => {
    if (mode !== 'play' || ui.busy()) return;
    e.preventDefault();
    document.activeElement?.blur?.();
    const p = view.toWorld(e.clientX, e.clientY), s = ui.sel;
    if (s.aim) { aiming = e.pointerId; s.aim = p; try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ } return; }
    const h = view.pick(G, p.x, p.y);
    if (s.scene === 'road') {
        if (!h) { if (s.pad !== null || s.tower || s.placing) audio.ui('click'); ui.choose({}); return; }
        const t = G.towers.find((o) => o.pad === h.pad);
        if (s.moving) { const id = s.moving; if (t?.id !== id) go({ t: 'move', id, pad: h.pad }); ui.choose({ tower: id }); return; }
        if (t) { audio.ui('click'); ui.choose({ tower: t.id }); return; }
        if (s.placing) { place(s.placing, h.pad); return; }
        audio.ui('click'); ui.choose({ pad: h.pad });
    } else if (h?.gate) { audio.ui('tab'); ui.tab('gate'); } else if (h?.b) { audio.ui('click'); ui.tab('village'); s.b = h.b; const w = G.gob.find((g) => BUILDINGS[h.b].job === g.kind); if (w) bark('worker', w.kind); }
});
canvas.addEventListener('pointermove', (e) => { if (ui.sel.aim && (e.pointerId === aiming || e.pointerType === 'mouse')) ui.sel.aim = view.toWorld(e.clientX, e.clientY); });
canvas.addEventListener('pointerup', (e) => { if (e.pointerId === aiming) { aiming = null; if (ui.sel.aim) throwPies(ui.sel.aim); } });
canvas.addEventListener('pointercancel', () => { aiming = null; });

// ------------------------------------------------------------------ keys and gamepad
const TABS = ['road', 'village', 'gate', 'ideas', 'cosy'];
function handlePress() {
    const p = input.next(); if (!p) return;
    const k = p.key, talking = !$('talk').hidden;
    if (k === 'Enter' && p.pad) { document.activeElement?.click?.(); return; }
    if (talking) { if (k === 'Escape') { ui.queue = ui.queue.filter((q) => q.then); ui.nextTalk(); } else if (k === 'ArrowRight' || (k === 'Space' && !p.onButton)) ui.nextTalk(); return; }
    if (ui.top()) {
        if (k === 'ArrowDown' || k === 'ArrowRight') ui.moveFocus(1);
        else if (k === 'ArrowUp' || k === 'ArrowLeft') ui.moveFocus(-1);
        else if ((k === 'Escape' || k === 'KeyP') && ui.top() !== 'title') { audio.ui('click'); ui.closeTop(); }
        return;
    }
    if (mode !== 'play') return;
    const s = ui.sel, i = TABS.indexOf(s.tab);
    if (/^Digit[1-5]$/.test(k)) { audio.ui('tab'); ui.tab(TABS[+k[5] - 1]); }
    else if (k === 'TabNext' || k === 'TabPrev') { audio.ui('tab'); ui.tab(TABS[(i + (k === 'TabNext' ? 1 : 4)) % 5]); }
    else if (k === 'Space') { if (!p.onButton) ring(); }
    else if (k === 'KeyQ') { ui.tab('road'); if (G.R) { if (short(ABILITIES.pie.cost) || G.cd.pie > 0) useAbility('pie'); else throwPies(); } }
    else if (k === 'KeyW') useAbility('lull');
    else if (k === 'KeyE') useAbility('drum');
    else if (k === 'KeyF') press('speed', {});
    else if (k === 'Escape' && (s.aim || s.moving || s.placing || s.tower || s.pad !== null)) ui.choose({});
    else if (k === 'KeyP' || k === 'Escape') pause();
    else if (k === 'ArrowDown') ui.moveFocus(1);
    else if (k === 'ArrowUp') ui.moveFocus(-1);
    else if (k === 'ArrowLeft' || k === 'ArrowRight') {
        ui.tab('road');
        const n = MAPS[season(G)].pads.length, cur = s.tower ? G.towers.find((t) => t.id === s.tower)?.pad ?? -1 : s.pad ?? -1, to = (cur + (k === 'ArrowRight' ? 1 : -1) + n + (cur < 0 && k === 'ArrowLeft' ? 1 : 0)) % n;
        const t = G.towers.find((o) => o.pad === to); audio.ui('click'); ui.choose(t ? { tower: t.id } : { pad: to, placing: null });
    }
}

// ------------------------------------------------------------------ what happened
function flush() {
    if (!G.events.length) return;
    const ev = G.events.splice(0);
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    if (bot) botEvents(bot, ev);
    view.onEvents(G, ev);
    audio.events(ev, ui.sel.scene === 'road');
    let tune = false, saveNow = false;
    for (const e of ev) switch (e.type) {
        case 'raidstart': tune = true; if (!e.boss) bark('pip', e.n === 0 || e.n % 2 ? 'raid1' : 'raid2', { gap: 90, show: e.n === 0 }); break;
        case 'boss': ui.banner(FOES[e.kind].name, FOES[e.kind].text, 3); bark(e.kind, 'arrive', { force: true, show: true }); break;
        case 'wave': if (e.w === e.of && e.of > 1) ui.toast('Last wave!'); else if (e.w === 2) bark('pip', 'bell', { gap: 240 }); break;
        case 'happy': if (FOES[e.kind].boss) bark(e.kind, 'beaten', { force: true, show: true }); else if (Math.random() < 0.02) bark('pip', 'home', { gap: 180 }); break;
        case 'leak': bark('pip', 'stole', { gap: 40 }); break;
        case 'stole': ui.toast(`The Tax Collector took ${e.n} shinies`); break;
        case 'raidwon': {
            tune = saveNow = true;
            const loot = Object.entries(e.got).map(([r, n]) => `+${n} ${RES[r].name.toLowerCase()}`).join(', ');
            ui.banner(e.flawless ? 'Not one pie missing!' : `Raid ${e.n + 1} seen off!`, `${e.hearts} of ${e.max} hearts · ${loot}`);
            bark('pip', e.flawless && e.n > 1 ? 'perfect' : 'won', { gap: 60 });
            const T = Object.values(TOWERS).find((t) => t.open === G.cleared && !e.rematch), B = Object.values(BUILDINGS).filter((b) => b.open === G.cleared && b.open && !e.rematch);
            if (T) ui.toast(`New defender: ${T.name}`);
            for (const b of B) ui.toast(`You can build the ${b.name}`);
            break;
        }
        case 'raidlost': tune = saveNow = true; ui.banner('They ate the lot', `${e.ate ? `${e.ate} pies gone. ` : ''}You keep ${e.purse} shinies. ${lostTip()}`, 6); bark('granny', 'lost', { force: true, show: true }); break;
        case 'legend': ui.talk([{ who: e.line, line: 'hello' }], () => ui.toast(`${e.name} moves in, for nothing`)); break;
        case 'friend': if (e.kind !== 'dragon') ui.talk(friendTalk(e.kind)); break;
        case 'season': tune = saveNow = true; ui.choose({}); if (G.cleared !== 32) ui.talk([], () => ui.banner(`${SEASONS[e.season].name} comes in`, `${SEASONS[e.season].road}, with ${SEASONS[e.season].year}. Your defenders have picked new stumps.`, 5)); break;
        case 'ending': audio.play('ending'); tune = false; ui.talk(ENDING, () => ui.ending(G)); break;
        case 'goblinup': if (e.lvl % 5 === 0) { const g = G.gob.find((o) => o.id === e.gob); if (g) ui.toast(`${g.name} is now a level ${g.lvl} ${g.kind}`); } break;
    }
    if (ev.some((e) => e.type === 'ending')) tune = false;
    if (tune) music();
    if (saveNow) save();
}
ui.onClose = (id) => { if (id === 'ending') music(); };
function lostTip() {
    const t = [...G.towers].sort((a, b) => a.lvl - b.lvl)[0];
    if (G.towers.length < 12 && G.res.shiny >= 60) return 'There are still empty stumps.';
    if (t && upgradeCost(t) && G.b.workshop >= (UPGRADES[t.lvl - 1]?.shop ?? t.lvl + 2)) return `Your ${TOWERS[t.kind].name} could do with some training.`;
    if (Object.keys(IDEAS).some((i) => (G.ideas[i] || 0) < IDEAS[i].max && G.res.trinket >= ideaCost(G.ideas[i] || 0))) return 'There are trinkets waiting for a Big Idea.';
    return 'Grow the village a little, or try a Rematch for shinies.';
}
function hint() {
    const s = ui.sel;
    if (G.goal === 0 && !G.towers.length) return s.tab !== 'road' ? '' : s.pad !== null ? 'Now choose the Turnip Flinger' : s.placing ? 'Tap a stump next to the road' : 'Tap a tree stump next to the road';
    if (s.moving) return 'Tap a stump to move there, or swap';
    if (s.aim) return 'Tap the road to throw pies';
    return '';
}

// ------------------------------------------------------------------ the frame
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000); last = now; time += dt;
    handlePress();
    const busy = ui.busy() || mode !== 'play';
    if (!busy && wasBusy) input.flush();
    wasBusy = busy;
    if (!busy) {
        acc += dt * FAST * (G.R ? speed : 1);
        let n = 0;
        while (acc >= STEP && n < 12 * FAST) {
            step(G, STEP);
            if (bot) botPlay(G, bot, STEP);
            acc -= STEP; n++;
            if (G.events.length && G.events.some((e) => e.type === 'friend' || e.type === 'legend' || e.type === 'ending')) break;
        }
    } else acc = 0;
    if (mode === 'play') {
        flush();
        view.frame(G, dt, time, ui.sel, !!G.R);
        drawT -= dt;
        if (drawT <= 0 || ui.html.body === null) { drawT = 0.15; ui.draw(G, speed); ui.hint(hint()); }
    }
}

// ------------------------------------------------------------------ saving
function save() { if (mode === 'play') saveGame(G); }
document.addEventListener('visibilitychange', () => {
    if (mode !== 'play') return;
    if (document.hidden) { hiddenAt = Date.now(); save(); if (G.R && !ui.busy()) ui.openScreen('pause'); } else if (hiddenAt) { const s = (Date.now() - hiddenAt) / 1000; hiddenAt = 0; last = performance.now(); if (!ui.top() || ui.top() === 'pause') catchUp(s); else if (s > 5) { away(G, s); save(); } }
});
window.addEventListener('pagehide', save);

// ☁️ Cloud Save (lib/core/cloud-ui.js): one sign-in for every game on the site. The ☁️ buttons are caught here first.
const cloudUI = setupCloudSave({ game: 'game-188', keys: [SAVE_KEY], version: VERSION, flush: save });
document.addEventListener('click', (e) => { if (!e.target.closest?.('[data-act="cloud"]')) return; e.stopPropagation(); cloudUI.open(); }, true);
setInterval(() => { save(); if (mode === 'play') cloudUI.autosave(); }, 20000);

layout();
refreshTitle();
ui.openScreen('title');
music();
requestAnimationFrame((t) => { last = t; frame(t); });

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    window.__bb = {
        get G() { return G; }, get mode() { return mode; }, seen, view, ui, audio, input, act: (c) => act(G, c), BOSSES, road: () => road(season(G)),
        start(seed = 1) { start(newGame(seed)); return G; },
        /** Let the bot play from the start to raid n, at once. */
        skip(n, seed = 5) { const g = newGame(seed), b = makeBot(); let k = 0; while (g.cleared < n && g.t < 14400) { step(g, 1 / 30); if (++k % 8 === 0) botPlay(g, b, 8 / 30); botEvents(b, g.events); g.events.length = 0; } start(g); return G; },
        autoplay(on = true) { bot = on ? makeBot() : null; },
        ff(sec) { for (let t = 0; t < sec; t += STEP) step(G, STEP); flush(); },
        load: loadGame, save, hasSave, setSpeed: (n) => { speed = n; },
    };
}
