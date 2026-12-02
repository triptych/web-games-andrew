// CRYPTDOOR: entry point. Boots the terminal, runs the clock (one sim tick per real second, and catches up on time
// away), routes keys and taps to actions, and moves between the BBS screens.
//
// ?debug=1 exposes window.__cd for the dev/ harnesses; &fast=N runs the clock N times faster.

import { VERSION, SAVE_KEY, OFFLINE_CAP, PARTY_MAX } from './config.js';
import { UI } from './ui.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { loadSettings, saveSettings, peekSave, hasSave, saveGame, loadGame, clearSave } from './save.js';
import { newGame, step, advance, act, tally, roster, qdef, hgcUnlocked, claimUnlocks } from './sim/game.js';
import { SLOTS, STORY, EPICS, CLASS_IDS, CLASSES } from './sim/data.js';
import { renderScreen, partyList, sortedPack, bestFit, THEMES, BOOT_END } from './view/screens.js';
import { fmtDur } from './sim/game.js';
import { makeCloud, snapshot, restore, snapValue } from '../../lib/core/cloud.js';
import { makeCloudUI } from '../../lib/core/cloud-ui.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(600, +(params.get('fast') || 1))) : 1;

const settings = loadSettings();
const audio = new Audio();
audio.setVolumes({ sfx: settings.sfx, music: settings.music });
const input = new Input();
const ui = new UI();

let G = newGame(1);
const S = {
    screen: 'dial', stack: [], sel: 0, tab: 0, count: 0, loggedIn: false, settings,
    hasSave: hasSave(), saveInfo: null, create: null, cardId: null, itemId: null, gear: null, confirm: null,
    away: null, awayReturn: 'door', mail: false, boot: { t0: 0 }, msg: '', from: 'door',
};
const seen = {};
let last = Date.now(), acc = 0, saveT = 0, lastRender = 0, keys = [], nav = {}, wasHidden = false;

function refreshSaveInfo() {
    S.hasSave = hasSave();
    const p = peekSave();
    S.saveInfo = p ? { handle: p.handle, ago: p.savedAt ? fmtDur((Date.now() - p.savedAt) / 1000) : '' } : null;
}
refreshSaveInfo();

// ------------------------------------------------------------------ saving and the cloud
const saveNow = () => (S.loggedIn ? saveGame(G) : false);

// The Hercules display is a quest reward: unlocked by resolving any first quest. The character's own save says so (older saves
// with a finished quest qualify too); the device remembers it, so the option stays on the login screen and for new characters.
const hgcOpen = () => !!settings.hgcUnlocked || (S.loggedIn && G.phase === 'play' && hgcUnlocked(G));
const displayMode = () => (settings.display === 'hgc' && hgcOpen() ? 'hgc' : 'ascii');
function noteUnlock() {
    if (!settings.hgcUnlocked) { settings.hgcUnlocked = true; saveSettings(settings); }
    ui.toast('QUEST REWARD: Hercules graphics unlocked! Options > Display');
}
const cloud = makeCloud({ game: 'game-158' });
const cloudUI = makeCloudUI(cloud, {
    getSave: () => { saveNow(); return snapshot(SAVE_KEY); },
    applySave: (snap) => { restore(snap); cloudUI.reload(); },
    summary: (snap) => {
        const g = snapValue(snap, SAVE_KEY)?.data;
        if (!g) return 'A CRYPTDOOR caller';
        const mc = Object.values(g.mem || {}).find((m) => m.mc);
        const keysDone = STORY.filter((s) => g.done?.[s.id]).length;
        return `${g.handle || 'Caller'} the ${CLASSES[mc?.cls]?.name || 'Caller'} · L${mc?.lvl ?? 1} · ${keysDone}/7 keycodes · ${Object.values(g.mem || {}).filter((m) => m.st !== 'retired').length} heroes`;
    },
    hasGame: () => S.loggedIn || !!snapshot(SAVE_KEY),
    version: VERSION,
});
cloudUI.boot();

// The shared dialog is written with colour emoji; this game is all ASCII, so they become terminal glyphs as the dialog draws.
const ASCII_ICONS = [[/☁️\s?(?=[A-Z])/g, ''], [/☁️/g, '(~)'], [/⬆️/g, '[^]'], [/⬇️/g, '[v]'], [/✉️/g, '[@]'], [/⚠️/g, '[!]'], [/✕/g, 'x']];
function asciify(root) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
        let t = n.nodeValue;
        if (!/[☁⬆⬇✉⚠✕]/.test(t)) continue;
        for (const [re, to] of ASCII_ICONS) t = t.replace(re, to);
        if (t !== n.nodeValue) n.nodeValue = t;
    }
}
new MutationObserver((list) => {
    for (const m of list) {
        const el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        const host = el?.closest?.('dialog.wg-cloud, .wg-cloud-toast');
        if (host) asciify(host);
        for (const a of m.addedNodes) if (a.nodeType === 1 && (a.matches?.('dialog.wg-cloud, .wg-cloud-toast') || a.querySelector?.('.wg-cloud'))) asciify(a);
    }
}).observe(document.body, { childList: true, subtree: true, characterData: true });

// ------------------------------------------------------------------ navigation
const PUSHED = new Set(['options', 'card', 'gear', 'equipto', 'confirm']);
function goto(name) {
    if (PUSHED.has(name)) S.stack.push({ screen: S.screen, sel: S.sel, tab: S.tab });
    else S.stack.length = 0;
    if (name === 'story') S.from = S.screen === 'bbs' ? 'bbs' : 'door';
    S.screen = name; S.sel = 0; S.msg = '';
    if (name === 'quests' && G.quest) S.tab = G.quest.kind === 'epic' ? 1 : G.quest.kind === 'side' ? 2 : 0;
    if (name === 'party') S.sel = 0;
    ui.scrollTo(0);
    music();
}
function back() {
    const p = S.stack.pop();
    if (p) { S.screen = p.screen; S.sel = p.sel; S.tab = p.tab; }
    else S.screen = S.loggedIn ? 'door' : 'login';
    S.msg = '';
    music();
}
function music() {
    const playing = S.loggedIn && ['door', 'party', 'card', 'inv', 'gear', 'equipto', 'quests', 'inn', 'story', 'hall'].includes(S.screen);
    audio.music(S.screen === 'dial' || S.screen === 'boot' ? null : playing ? 'quest' : 'bbs');
}
const say = (r) => { if (r?.msg) ui.toast(r.msg); if (r) audio.ui(r.ok ? 'beep' : 'key'); return r; };

// ------------------------------------------------------------------ the story of a session
function finishBoot() { audio.stopModem(); S.screen = 'login'; S.sel = 0; refreshSaveInfo(); music(); }
function doLogin() {
    const got = loadGame();
    if (!got) { ui.toast('That save could not be read.'); return; }
    G = got.G;
    const hadSeen = !!G.seen?.hgc; S.loggedIn = true; S.stack = []; acc = 0; last = Date.now();
    audio.carrier(); ui.toast('CARRIER DETECTED');
    const secs = got.savedAt ? (Date.now() - got.savedAt) / 1000 : 0;
    if (secs >= 60) { runAway(secs); S.awayReturn = 'bbs'; S.screen = 'away'; } else S.screen = 'bbs';
    // a reward the player has not been told about: finished quests in an older save, or a quest finished while away
    if (hgcUnlocked(G)) {
        if (secs >= 60) { if (!hadSeen && G.seen?.hgc) { noteUnlock(); if (S.away) S.away.unlock = true; } }
        else claimUnlocks(G);                      // its event is heard on the next frame (drain)
        if (!settings.hgcUnlocked) { settings.hgcUnlocked = true; saveSettings(settings); }
    }
    S.sel = 0; music();
}
function doLogoff() {
    saveNow(); cloudUI.autosave({ force: true });
    audio.play('hangup');
    S.loggedIn = false; S.stack = []; S.screen = 'login'; S.sel = 0;
    refreshSaveInfo(); music();
}
function runAway(secs) {
    const a = tally(G);
    advance(G, secs);
    const b = tally(G);
    S.away = { away: secs, capped: secs > OFFLINE_CAP, cap: OFFLINE_CAP, kills: b.kills - a.kills, xp: b.xp - a.xp, gold: b.gold - a.gold, levels: b.levels - a.levels, items: b.items - a.items, quests: b.quests - a.quests, chapters: b.chapters - a.chapters, bosses: b.bosses - a.bosses, wipes: b.wipes - a.wipes };
    S.mail = true;
    saveNow();
}
function startCreate() {
    S.create = { step: 1, name: '', cls: 'knight', face: 0, pts: { hp: 0, atk: 0, def: 0, mag: 0 } };
    S.screen = 'create'; S.sel = 0; S.msg = ''; S.stack = []; music();
}
const NAME_RE = /^[A-Za-z0-9_.\- ]{1,12}$/;
function createNext() {
    const cr = S.create;
    S.msg = '';
    if (cr.step === 1) {
        cr.name = cr.name.trim();
        if (!NAME_RE.test(cr.name)) { S.msg = 'Handles are 1-12 letters, digits, spaces, _ . -'; return; }
        cr.step = 2; S.sel = Math.max(0, CLASS_IDS.indexOf(cr.cls));
    } else if (cr.step === 2) { cr.step = 3; S.sel = cr.face; }
    else if (cr.step === 3) { cr.step = 4; S.sel = 0; }
    else if (cr.step === 4) { cr.step = 5; S.sel = 0; }
    else {
        const g = newGame((Date.now() % 1e9) | 0);
        const r = act(g, { t: 'newchar', name: cr.name, cls: cr.cls, face: cr.face, pts: cr.pts });
        if (!r.ok) { S.msg = r.msg; return; }
        G = g; S.loggedIn = true; S.stack = []; acc = 0; last = Date.now();
        saveNow(); cloudUI.autosave({ force: true });
        G.events.length = 0;
        audio.carrier();
        S.screen = 'bbs'; S.sel = 0; S.create = null; S.mail = false;
        ui.toast(`Welcome, ${G.handle}!`);
        music();
    }
}
function createBack() {
    const cr = S.create;
    if (cr.step <= 1) { S.screen = 'login'; S.create = null; refreshSaveInfo(); music(); return; }
    cr.step--; S.sel = cr.step === 2 ? Math.max(0, CLASS_IDS.indexOf(cr.cls)) : cr.step === 3 ? cr.face : 0;
}

// ------------------------------------------------------------------ actions
const optRows = () => ['display', 'sfx', 'music', 'theme', 'crt', 'size', ...(S.loggedIn && G.phase === 'play' ? ['autoRest', 'autoEquip', 'sellMax'] : []), 'cloud', 'delete'];
function applySettings() {
    ui.theme(settings, displayMode());                       // also switches the text and Hercules views
    audio.setVolumes({ sfx: settings.sfx, music: settings.music });
    saveSettings(settings);
    ui.layout(settings.size);
}
function option(dir) {
    const id = optRows()[S.sel];
    const cyc = (v, n) => (v + dir + n) % n;
    if (id === 'display') {
        if (!hgcOpen()) { ui.toast('LOCKED: finish any quest to unlock Hercules graphics.'); audio.ui('key'); return; }
        settings.hgcTried = true;
        settings.display = settings.display === 'hgc' ? 'ascii' : 'hgc';
        ui.toast(settings.display === 'hgc' ? 'DISPLAY UPGRADED: Hercules graphics, 720x348' : 'DISPLAY: original ASCII text');
        audio.play(settings.display === 'hgc' ? 'carrier' : 'beep', { gap: 0 });
    } else if (id === 'sfx' || id === 'music') settings[id] = Math.max(0, Math.min(1, Math.round((settings[id] + dir * 0.1) * 10) / 10));
    else if (id === 'theme') settings.theme = THEMES[cyc(THEMES.indexOf(settings.theme), THEMES.length)];
    else if (id === 'crt') settings.crt = !settings.crt;
    else if (id === 'size') settings.size = cyc(settings.size || 0, 3);
    else if (id === 'autoRest' || id === 'autoEquip') act(G, { t: 'opt', k: id, v: !G.opts[id] });
    else if (id === 'sellMax') act(G, { t: 'opt', k: 'sellMax', v: G.opts.sellMax + dir > 4 ? -1 : G.opts.sellMax + dir < -1 ? 4 : G.opts.sellMax + dir });
    else if (id === 'cloud') { cloudUI.open(); return; }
    else if (id === 'delete') { askConfirm('Delete your character and every hero, item and quest? A cloud save (if any) is not touched.', 'delete!'); return; }
    applySettings(); audio.ui('beep');
}
function askConfirm(msg, action) { S.confirm = { msg, act: action }; goto('confirm'); }

const DATA_VERBS = new Set(['go', 'card', 'retire!']);
const selMember = () => partyList(G)[S.sel];
function dispatch(a) {
    const [v, arg, arg2] = a.split(':');
    const key = DATA_VERBS.has(v) || arg === undefined ? v : `${v}:${arg}`;     // go:inn, card:7 and retire!:3 carry data
    audio.init();
    switch (key) {
        case 'go': goto(arg); audio.ui('beep'); break;
        case 'back': back(); audio.ui('beep'); break;
        case 'dial': S.screen = 'boot'; S.boot.t0 = performance.now(); audio.modem(); music(); break;
        case 'bootskip': finishBoot(); break;
        case 'login': doLogin(); break;
        case 'newuser':
            if (S.hasSave) askConfirm(`${S.saveInfo?.handle || 'Your caller'} is saved on this device. Registering a new caller replaces them.`, 'newuser!');
            else startCreate();
            break;
        case 'newuser!': startCreate(); break;
        case 'cloud': cloudUI.open(); break;
        case 'logoff': doLogoff(); break;
        case 'create:next': createNext(); audio.ui('beep'); break;
        case 'create:back': createBack(); audio.ui('key'); break;
        case 'create:cancel': createBack(); break;
        case 'create:inc': case 'create:dec': {
            if (arg2 !== undefined) S.sel = +arg2;           // the buttons on a row act on that row
            const id = ['hp', 'atk', 'def', 'mag'][S.sel], pts = S.create.pts, used = Object.values(pts).reduce((x, y) => x + y, 0);
            if (key === 'create:inc' && used < 6) pts[id]++; else if (key === 'create:dec' && pts[id] > 0) pts[id]--;
            audio.ui('key'); break;
        }
        case 'card': S.cardId = +arg; goto('card'); audio.ui('beep'); break;
        case 'away:ok': S.screen = S.awayReturn || 'door'; S.mail = false; S.sel = 0; music(); break;
        case 'confirm:no': back(); break;
        case 'confirm:yes': { const c = S.confirm; back(); S.confirm = null; dispatch(c.act); break; }
        case 'delete!': clearSave(); G = newGame(1); S.loggedIn = false; S.stack = []; S.screen = 'login'; refreshSaveInfo(); ui.toast('Character deleted.'); music(); break;
        case 'retire!': say(act(G, { t: 'retire', id: +arg })); saveNow(); break;
        // the party
        case 'p:card': { const m = selMember(); if (m) dispatch('card:' + m.id); break; }
        case 'p:add': case 'p:bench': case 'p:rest': case 'p:wake': case 'p:train': case 'p:add2': case 'p:bench2': {
            const m = key.endsWith('2') ? G.mem[S.cardId] : selMember();
            if (!m) break;
            const t = { add: 'add', bench: 'bench', rest: 'rest', wake: 'finishrest', train: 'train', add2: 'add', bench2: 'bench' }[arg];
            say(act(G, { t, id: m.id })); break;
        }
        case 'p:retire': { const m = selMember(); if (m && !m.mc) askConfirm(`${m.name} the ${CLASSES[m.cls].name} (level ${m.lvl}) will retire to the Hall of Legends and never fight again. Their legacy blesses the whole party.`, 'retire!:' + m.id); else if (m) ui.toast('You cannot retire yourself: you are the Caller.'); break; }
        case 'c:gear': S.gear = { mid: S.cardId, slot: S.sel }; goto('gear'); break;
        case 'c:unequip': say(act(G, { t: 'unequip', id: S.cardId, slot: SLOTS[S.sel] })); break;
        case 'c:prev': case 'c:next': {
            const list = partyList(G), i = list.findIndex((m) => m.id === S.cardId), d = key === 'c:next' ? 1 : -1;
            S.cardId = list[(i + d + list.length) % list.length].id; audio.ui('key'); break;
        }
        case 'g:equip': { const it = sortedPack(G).filter((x) => x.slot === SLOTS[S.gear.slot])[S.sel]; if (it) { say(act(G, { t: 'equip', id: S.gear.mid, item: it.id })); back(); } break; }
        // the pack
        case 'i:equip': { const it = sortedPack(G)[S.sel]; if (it) { const { m } = bestFit(G, it); say(act(G, { t: 'equip', id: m.id, item: it.id })); } break; }
        case 'i:hero': { const it = sortedPack(G)[S.sel]; if (it) { S.itemId = it.id; goto('equipto'); } break; }
        case 'i:sell': { const it = sortedPack(G)[S.sel]; if (it) say(act(G, { t: 'sell', item: it.id })); break; }
        case 'p:gearup': case 'i:gearup': say(act(G, { t: 'autoequip' })); break;
        case 'i:junk': say(act(G, { t: 'selljunk', max: Math.max(0, G.opts.sellMax) })); break;
        case 'i:autoequip': say(act(G, { t: 'opt', k: 'autoEquip', v: !G.opts.autoEquip })); break;
        case 'i:autosell': say(act(G, { t: 'opt', k: 'sellMax', v: G.opts.sellMax >= 4 ? -1 : G.opts.sellMax + 1 })); break;
        case 'e:give': { const m = roster(G)[S.sel]; if (m && S.itemId) { say(act(G, { t: 'equip', id: m.id, item: S.itemId })); back(); } break; }
        // quests and the Inn
        case 'q:start': {
            const q = S.tab === 0 ? { kind: 'story', qid: STORY[S.sel]?.id } : S.tab === 1 ? { kind: 'epic', qid: EPICS[S.sel]?.id } : { kind: 'side', qid: G.board[S.sel]?.id };
            if (q.qid) { const r = say(act(G, { t: 'quest', ...q })); if (r.ok) goto('door'); }
            break;
        }
        case 'q:policy': { const order = ['story', 'epic', 'side', 'hold'], v = order[(order.indexOf(G.policy) + 1) % 4]; say(act(G, { t: 'policy', v })); break; }
        case 'q:abandon': say(act(G, { t: 'abandon' })); break;
        case 'q:prev': case 'q:next': S.tab = (S.tab + (key === 'q:next' ? 1 : 2)) % 3; S.sel = 0; audio.ui('key'); break;
        case 'n:hire': say(act(G, { t: 'recruit', idx: S.sel })); break;
        case 'n:reroll': say(act(G, { t: 'reroll' })); break;
        case 'o:dec': option(-1); break;
        case 'o:inc': case 'o:go': option(1); break;
        default: console.warn('[cryptdoor] unknown action', a);
    }
    if (S.loggedIn) saveSoon();
    renderNow();
}
let saveSoonT = 0;
function saveSoon() { saveSoonT = 2; }

// ------------------------------------------------------------------ keys and taps
function handleKey(name) {
    if (S.screen === 'dial') { if (name === 'Enter') dispatch('dial'); return; }
    if (S.screen === 'boot') { dispatch('bootskip'); return; }
    audio.init();
    if (name === 'Back') name = 'Esc';                   // Backspace goes back, like Escape
    if (name === 'Up' || name === 'Down') {
        if (S.count > 0) { S.sel = (S.sel + (name === 'Down' ? 1 : -1) + S.count) % S.count; audio.ui('key'); renderNow(); ui.scrollToSelected(); }
        return;
    }
    if (name === 'Left' && nav.left) { dispatch(nav.left); return; }
    if (name === 'Right' && nav.right) { dispatch(nav.right); return; }
    if (S.screen === 'quests' && /^[1-3]$/.test(name)) { S.tab = +name - 1; S.sel = 0; audio.ui('key'); renderNow(); return; }
    const hit = keys.find((x) => x.k === name || x.code === name) || (name === 'Enter' ? keys.find((x) => x.primary) : null);
    if (hit) dispatch(hit.act);
}

// taps on rows: act on the lift, and only if the same row is under the finger (the picture refreshes every second)
let down = null;
const term = document.getElementById('term');
function segOf(el) { return el?.closest?.('.seg')?.dataset.act || null; }
function rowOf(el) { const r = el?.closest?.('.ln.pick, .ln.act'); return r ? { sel: r.dataset.sel, act: r.dataset.act } : null; }
/** What is under a point: a row ({ sel, act }) and a button inside it, from the text view's elements or the canvas's rectangles. */
function under(x, y, target) {
    if (ui.mode === 'hgc' && target === ui.canvas) return ui.hit(x, y);
    const el = document.elementFromPoint(x, y);
    return { row: rowOf(el), seg: segOf(el) };
}
term.addEventListener('pointerdown', (e) => { audio.init(); down = { ...under(e.clientX, e.clientY, e.target), x: e.clientX, y: e.clientY }; });
term.addEventListener('pointerup', (e) => {
    if (!down?.row) { down = null; return; }
    const d = down; down = null;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 10) return;
    const now = under(e.clientX, e.clientY, e.target);
    if (d.seg) { if (now.seg === d.seg) { audio.ui('key'); dispatch(d.seg); } return; }
    const row = now.row;
    if (!row || row.sel !== d.row.sel || row.act !== d.row.act) return;
    if (row.act) { dispatch(row.act); return; }
    const i = +row.sel;
    if (i === S.sel && S.count) { const p = keys.find((x) => x.primary); if (p && ['inv', 'inn', 'quests', 'party', 'gear', 'equipto', 'options'].includes(S.screen)) { audio.ui('beep'); dispatch(p.act); return; } }
    S.sel = i; audio.ui('key'); renderNow();
});
term.addEventListener('pointercancel', () => { down = null; });
document.getElementById('keys').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.init(); dispatch(b.dataset.act);
});
document.getElementById('btn-cloud').addEventListener('click', () => { audio.init(); cloudUI.open(); });
document.getElementById('btn-snd').addEventListener('click', () => {
    audio.init();
    const on = settings.sfx > 0 || settings.music > 0;
    settings.sfx = on ? 0 : 0.8; settings.music = on ? 0 : 0.5;
    applySettings(); ui.toast(on ? 'Sound off.' : 'Sound on.');
});
// the handle prompt
const entry = document.getElementById('entry-input');
entry.addEventListener('input', () => { if (S.create) { S.create.name = entry.value; S.msg = ''; audio.ui('key'); renderNow(); } });
entry.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); dispatch('create:next'); }
    else if (e.key === 'Escape') { e.preventDefault(); dispatch('create:cancel'); }
});
document.getElementById('entry-ok').addEventListener('click', () => dispatch('create:next'));
window.addEventListener('pointerdown', () => audio.init(), { capture: true });
window.addEventListener('keydown', () => audio.init(), { capture: true });

// ------------------------------------------------------------------ drawing
function renderNow() {
    if (S.loggedIn && G.phase === 'play' && !settings.hgcUnlocked && hgcUnlocked(G)) { settings.hgcUnlocked = true; saveSettings(settings); }
    if (ui.mode !== displayMode()) applySettings();                // a locked character on a device set to Hercules, or the reverse
    if (S.count) S.sel = Math.max(0, Math.min(S.sel, S.count - 1));
    const res = renderScreen(S.screen, { G, S, W: ui.W, now: performance.now(), version: VERSION, gfx: displayMode() === 'hgc', hgcOpen: hgcOpen() });
    S.count = res.count || 0; keys = res.keys || []; nav = res.nav || {};
    if (S.count) S.sel = Math.max(0, Math.min(S.sel, S.count - 1));
    ui.renderLines(res.lines, S.sel, { header: res.header });
    ui.renderKeys(keys);
    if (S.screen === 'create' && S.create.step === 1) {
        ui.showEntry('Handle:', S.create.name, 'Next');
        if (document.activeElement !== entry && !entry.dataset.focused) { entry.dataset.focused = '1'; ui.focusEntry(); }
    } else { ui.hideEntry(); delete entry.dataset.focused; }
    ui.status(S.loggedIn && G.phase === 'play' ? `T+${fmtDur(G.t)}  ${G.quest ? qdef(G).name : 'idle'}` : '');
    lastRender = performance.now();
}

// ------------------------------------------------------------------ the clock
function drain() {
    if (!G.events.length) return;
    const ev = G.events.splice(0);
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    audio.onEvents(ev);
    if (ev.some((e) => e.type === 'unlock')) noteUnlock();
    if (ev.some((e) => e.type === 'ending')) { S.screen = 'ending'; S.sel = 0; S.stack = []; }
}
function frame() {
    requestAnimationFrame(frame);
    const now = Date.now();
    let gap = (now - last) / 1000;
    last = now;
    const p = input.next();
    if (p) handleKey(p.key);
    if (S.loggedIn && G.phase === 'play') {
        gap *= FAST;
        if (gap > 30 && !DEBUG) {                                   // the tab was asleep: catch up, and say what happened
            runAway(gap);
            if (S.away.away >= 60 && S.screen !== 'away' && S.screen !== 'ending') { S.awayReturn = S.screen === 'confirm' ? 'door' : S.screen; S.stack = []; S.screen = 'away'; }
        } else {
            acc += gap;
            let n = 0;
            while (acc >= 1 && n < 3600) { step(G); acc -= 1; n++; if (n % 50 === 0) G.events.length = Math.min(G.events.length, 400); }
        }
        drain();
        saveT += gap;
        if (saveT >= 15) { saveT = 0; saveNow(); cloudUI.autosave(); }
        if (saveSoonT > 0 && (saveSoonT -= gap) <= 0) saveNow();
    }
    if (S.screen === 'boot' && (performance.now() - S.boot.t0) / 1000 > BOOT_END) finishBoot();
    if (performance.now() - lastRender > (S.screen === 'boot' ? 120 : 400)) renderNow();
}

function hide() { saveNow(); cloudUI.autosave({ keepalive: true }); }
document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); else { last = Date.now(); } });
window.addEventListener('pagehide', hide);
const onResize = () => { ui.layout(settings.size); renderNow(); };
window.addEventListener('resize', onResize);
window.visualViewport?.addEventListener('resize', onResize);

ui.theme(settings, displayMode());
ui.layout(settings.size);
renderNow();
music();
requestAnimationFrame(frame);

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    window.__cd = {
        get G() { return G; }, get S() { return S; }, seen, ui, audio, input, settings, cloudUI,
        dispatch, key: handleKey, render: renderNow,
        /** Skip the modem and the application: log in as a ready-made caller. */
        start({ name = 'Tester', cls = 'knight', seed = 1 } = {}) {
            const g = newGame(seed);
            act(g, { t: 'newchar', name, cls, face: 1, pts: { hp: 2, atk: 2, def: 2, mag: 0 } });
            G = g; S.loggedIn = true; S.stack = []; S.screen = 'door'; S.sel = 0; acc = 0; saveNow(); renderNow(); music();
            return G;
        },
        go(name) { goto(name); renderNow(); },
        setDisplay(mode) { settings.display = mode; if (mode === 'hgc') settings.hgcUnlocked = true; applySettings(); renderNow(); },
        /** Run the clock ahead the way time away would (events are dropped). */
        ff(secs) { advance(G, secs); renderNow(); },
        runAway,
        save: saveNow, hasSave,
    };
}
void PARTY_MAX;
