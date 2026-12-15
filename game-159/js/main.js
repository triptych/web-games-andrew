// NEON MEGAPEDE '84 — boot, the mode machine, the fixed-step loop, input routing and the debug hooks.
//
//   mode: loading → attract (title / demo / teaser panels / high scores) → play ⇄ pause → over (initials) → attract
// The sim is stepped at a fixed 1/120 s; everything else (view, audio, UI) only reads G and drains G.events.

import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import * as THREE from 'three';
import { SAVE_KEY, SCORES_KEY, VERSION, STEP, MAX_FRAME, SLOT_Y } from './config.js';
import { newGame, step } from './sim/game.js';
import { makeBot, botInput } from './sim/bot.js';
import { TOWER_KINDS, buildCost } from './sim/data/towers.js';
import { Stage } from './view/stage.js';
import { Models } from './view/models.js';
import { Arena } from './view/arena.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui/ui.js';
import * as save from './save.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = Math.max(1, +params.get('fast') || 1);
const settings = save.loadSettings();
if (params.get('q') === 'low') settings.gfx = 'low';

const app = {
    mode: 'loading', G: null, demo: null, bot: null, playBot: null, auto: false,
    credits: 0, sel: 4, pickKind: 'blaster', cmds: [], acc: 0, clearInfo: null, seen: {},
    phase: 'title', phaseT: 0, phaseIdx: 0, cycles: 0, hi: save.bestScore(), over: null, lastSave: 0, wasHidden: false,
};

// ---------------------------------------------------------------------------------------------- the pieces
const canvas = $('view');
const stage = new Stage(canvas, { gfx: settings.gfx, crt: settings.crt, bloom: settings.bloom });
const models = new Models();
const audio = new Audio();
audio.setVolumes({ sfx: settings.sfx, music: settings.music, voice: settings.voice });
const input = new Input();
let arena = null;

const ui = new UI({
    settings, version: VERSION,
    act: (a, pointer) => actions[a]?.(pointer),
    sfx: (k) => audio.ui(k),
    bindButton: (el, fn) => input.bindButton(el, fn),
    settingsChanged,
    closed: (id) => { if (id === 'pause' && app.mode === 'pause') resume(true); },
    build: (k) => { app.pickKind = k; cmd({ t: 'build', slot: app.sel, kind: k }); },
    upgrade: () => cmd({ t: 'upgrade', slot: app.sel }),
    sell: () => cmd({ t: 'sell', slot: app.sel }),
    shop: (item) => cmd({ t: 'buy', item }),
    perk: (id) => cmd({ t: 'perk', id }),
});

function cmd(c) { if (app.mode === 'play' || app.mode === 'attract-play') app.cmds.push(c); }

function settingsChanged(key) {
    save.saveSettings(settings);
    audio.setVolumes({ sfx: settings.sfx, music: settings.music, voice: settings.voice });
    stage.setOptions({ crt: settings.crt, bloom: settings.bloom, gfx: settings.gfx });
    input.stickOff = settings.touch === 'off';
    updateTouch();
    if (key === 'sfx') audio.ui('click');
}

function updateTouch() {
    const coarse = matchMedia('(pointer: coarse)').matches;
    const show = settings.touch === 'on' || (settings.touch === 'auto' && (coarse || input.lastDevice === 'touch'));
    $('touch').hidden = !show;
    document.body.classList.toggle('touch', show);
}
input.onTouch = updateTouch;
input.stickOff = settings.touch === 'off';
input.bindStick(canvas, $('stick'), $('stick').querySelector('.knob'));

// ---------------------------------------------------------------------------------------------- layout
function layout() {
    const vv = window.visualViewport;
    const w = Math.floor(vv ? vv.width : innerWidth), h = Math.floor(vv ? vv.height : innerHeight);
    const playing = app.mode === 'play' || app.mode === 'pause' || app.mode === 'over';
    if (playing) {
        const hud2 = $('hud2').getBoundingClientRect(), dock = $('dock').getBoundingClientRect();
        const landscape = w / h > 1.25;                            // the dock is a side panel there, so the field gets the full height
        const top = Math.min(0.3, Math.max(0.08, (hud2.bottom + 6) / h));
        stage.fitInfo = landscape ? { top, bottom: 0.03 } : { top, bottom: Math.min(0.4, Math.max(0.06, (h - dock.top + 4) / h)) };
    } else stage.fitInfo = { top: 0.03, bottom: 0.03 };
    stage.resize(w, h);
    // keep the page itself at the visible size (phones: 100vh is taller than the visible area)
    document.documentElement.style.setProperty('--vh', h + 'px');
}
addEventListener('resize', layout);
window.visualViewport?.addEventListener('resize', layout);
addEventListener('orientationchange', () => setTimeout(layout, 120));

// ---------------------------------------------------------------------------------------------- game flow
const actions = {
    coin() { insertCoin(); },
    start(pointer) { if (pointer && app.credits < 1) { app.credits = 1; audio.play('coin'); } insertCoin(); },
    continue() { audio.init(); const G = save.loadGame(); if (G) begin(G); else ui.toast('NO SAVED GAME'); },
    scores() { audio.init(); ui.open('scores'); },
    howto() { ui.open('howto'); },
    settings() { ui.open('settings'); },
    pause() { pauseGame(); },
    resume() { ui.close(); },
    cloud() { cloudUI.open(); },
    quit() { if (app.G) save.saveGame(app.G); cloudUI.autosave({ force: true }); toTitle(); },
    nextwave() { cmd({ t: 'nextwave' }); },
    bomb() { input.pressA(); },
    again() { ui.closeAll(); app.credits = 1; startFromCredit(); },
    title() { toTitle(); },
    'delete-save'() { save.clearSave(); ui.toast('SAVE DELETED'); ui.setCredits(app.credits, false); },
    'clear-scores'() { try { localStorage.removeItem('neon-megapede.scores.v1'); } catch { /* blocked */ } ui.renderScores($('scores-list')); app.hi = save.bestScore(); },
};

function insertCoin() {
    audio.init();
    if (app.credits > 0) return startFromCredit();
    app.credits = 1;
    audio.play('coin', { vol: 1 }); audio.voice('getready');
    ui.setCredits(app.credits, save.hasSave());
    setPhase('title'); app.phaseT = 0;
}

function startFromCredit() {
    app.credits = Math.max(0, app.credits - 1);
    ui.setCredits(app.credits, save.hasSave());
    begin(newGame((Date.now() ^ (Math.random() * 1e9)) >>> 0));
}

function begin(G) {
    audio.init();
    app.G = G; app.demo = null; app.mode = 'play'; app.sel = 4; app.acc = 0; app.cmds.length = 0; app.clearInfo = null;
    ui.closeAll(); ui.showAttract(false); ui.showHud(true);
    app.seen = {};
    input.flush();
    arena.selected = app.sel;
    audio.music(G.bossWave ? 'boss' : 'battle', true);
    document.activeElement?.blur?.();
    layout();
    ui.banner(G.wave > 1 ? `WAVE ${G.wave}` : 'GET READY!');
    if (G.wave === 1 && G.t < 1) audio.voice('getready');
}

function toTitle() {
    ui.closeAll(); ui.showHud(false); ui.showAttract(true);
    app.mode = 'attract'; app.G = null; app.over = null;
    startDemo();
    setPhase('title'); app.phaseT = 0;
    ui.setCredits(app.credits, save.hasSave());
    app.hi = save.bestScore();
    audio.music('title');
    document.activeElement?.blur?.();
    layout();
}

function startDemo() {
    const seed = (Date.now() & 0xffff) + 1;
    app.demo = newGame(seed, { attract: true });
    app.bot = makeBot(seed, 0.9);
}

function pauseGame() {
    if (app.mode !== 'play') return;
    app.mode = 'pause'; save.saveGame(app.G);
    ui.open('pause'); audio.ui('click');
}
function resume() { if (app.mode !== 'pause') return; app.mode = 'play'; input.flush(); }

function finishGame(ev) {
    app.mode = 'over';
    const G = app.G;
    save.clearSave();
    ui.showHud(false);
    audio.voice('gameover');
    const q = save.qualifies(G.score);
    app.hi = Math.max(app.hi, G.score);
    ui.gameOver(G, {
        qualified: q,
        onInitials: (name) => {
            const rank = save.addScore(name, G.score, G.wave);
            cloudUI.autosave({ force: true });
            ui.showOverTable(rank);
            audio.music('hiscore', true); audio.voice('highscore');
            app.hi = save.bestScore();
        },
    });
    if (!q) audio.music('title');
    else audio.music('hiscore', true);
    layout();
}

// ---------------------------------------------------------------------------------------------- attract loop
const PHASES = [['title', 7], ['demo', 20], ['towers', 5], ['bugs', 5], ['boss', 5], ['demo', 16], ['scores', 7]];
function setPhase(name) { app.phase = name; ui.setPhase(name); if (name === 'title' && app.cycles % 2 === 1) audio.voice('insertcoin'); }
function attractTick(dt) {
    if (ui.top()) return;                                         // a settings/how-to sheet is open: hold
    app.phaseT += dt;
    if (app.credits > 0 && app.phase !== 'title') { setPhase('title'); app.phaseT = 0; return; }
    if (app.credits > 0) return;
    if (app.phaseT >= PHASES[app.phaseIdx][1]) {
        app.phaseIdx = (app.phaseIdx + 1) % PHASES.length;
        if (app.phaseIdx === 0) app.cycles++;
        app.phaseT = 0;
        setPhase(PHASES[app.phaseIdx][0]);
    }
}

// ---------------------------------------------------------------------------------------------- the loop
let last = performance.now();
function frame(now) {
    requestAnimationFrame(frame);
    const rdt = Math.min(0.1, (now - last) / 1000); last = now;
    if (app.mode === 'loading') return;
    routeKeys();
    let G = app.G || app.demo;
    const dtSim = Math.min(rdt, MAX_FRAME);
    if (app.mode === 'attract') {
        attractTick(rdt);
        if (app.demo && (app.phase === 'demo' || app.phase === 'title') && !ui.top()) {
            runSim(app.demo, dtSim, () => botInput(app.bot, app.demo, STEP));
            if (app.demo.mode === 'over' || app.demo.t > 150) startDemo();
        }
        G = app.demo;
    } else if (app.mode === 'play') {
        runSim(app.G, dtSim, playInput);
        if (app.G.mode === 'over') finishGame();
    }
    if (G) {
        const events = G.events.splice(0);
        arena.sync(G, rdt);
        arena.events(events, G);
        handleEvents(events, G);
        if (app.mode === 'play' || app.mode === 'pause') {
            ui.hud(G, app.hi); ui.dock(G, app.sel, app.pickKind); ui.between(G, app.clearInfo);
            if (settings.flash === false) $('flash').style.opacity = 0;
        }
    }
    arena.selected = (app.mode === 'play' || app.mode === 'pause') ? app.sel : -1;
    stage.render(rdt, now / 1000, settings.shake);
}

function runSim(G, dt, getInput) {
    app.acc += dt * FAST;
    let n = 0;
    while (app.acc >= STEP && n < 12 * FAST) {
        const inp = getInput();
        step(G, inp, STEP);
        input.consumeEdges();
        app.acc -= STEP; n++;
        if (G.mode === 'over') break;
    }
    if (n >= 12 * FAST) app.acc = 0;
}

function playInput() {
    if (app.auto) { app.playBot = app.playBot || makeBot(7, 1); const i = botInput(app.playBot, app.G, STEP); i.cmds.push(...app.cmds.splice(0)); return i; }
    const s = input.state();
    const inp = { x: s.x, y: s.y, a: s.a, cmds: app.cmds.length ? app.cmds.splice(0) : [] };
    return inp;
}

function handleEvents(events, G) {
    const demo = app.mode === 'attract';
    for (const e of events) {
        app.seen[e.type] = (app.seen[e.type] || 0) + 1;
        if (demo) { if (e.type === 'pop' || e.type === 'boom' || e.type === 'tfire') audio.event({ ...e, vol: 0.3 }); continue; }
        audio.event(e);
        switch (e.type) {
            case 'wavestart':
                ui.banner(e.boss ? `BOSS WAVE ${e.wave}!` : `WAVE ${e.wave}`);
                audio.music(e.boss ? 'boss' : 'battle');
                ui.toggleShop(false);
                G.bossMax = e.boss ? G.chains[0]?.segs[0]?.hp : 0;
                break;
            case 'waveclear':
                app.clearInfo = e; app.pickKind = app.pickKind || 'blaster';
                if (e.boss) audio.music('battle');
                save.saveGame(G);
                cloudUI.autosave();
                break;
            case 'perk': ui.toast(`PERK: ${e.id.toUpperCase()}`); break;
            case 'death': navigator.vibrate?.(150); ui.banner(G.lives > 0 ? 'SHIP LOST' : 'GAME OVER'); break;
            case 'extralife': ui.toast('EXTRA SHIP!'); break;
            case 'towerdown': ui.toast('TOWER WRECKED — REPAIR IT'); break;
            case 'bomb': navigator.vibrate?.(80); break;
            case 'flash': break;
            default: break;
        }
        if (e.type === 'build' || e.type === 'upgrade') ui.toggleShop(false);
    }
}

// ---------------------------------------------------------------------------------------------- keys
function routeKeys() {
    const k = input.next();
    if (!k) return;
    const code = k.key;
    audio.init();                                                  // the first key press unlocks audio
    if (app.mode === 'attract') {
        const top = ui.top();
        if (top) { if (code === 'Escape') ui.close(); return; }
        if (code === 'Escape') return;
        if ((code === 'Enter' || code === 'Space') && document.activeElement?.tagName === 'BUTTON') return;   // a focused button handles its own click
        if (code === 'Enter' || code === 'Space' || code === 'KeyZ' || code === 'KeyJ') insertCoin();
        else if (code === 'KeyC' || code === 'Digit5') { if (app.credits < 1) insertCoin(); }
        else if (code === 'KeyH') ui.open('howto');
        else if (code === 'KeyS' && app.credits < 1) ui.open('settings');
        return;
    }
    if (app.mode === 'over') {
        if (ui.initialsOpen()) { if ((code === 'Enter' || code === 'Space') && document.activeElement?.tagName === 'BUTTON') document.activeElement.blur(); ui.initialsKey(code); return; }
        if ((code === 'Enter' || code === 'Space') && document.activeElement?.tagName === 'BUTTON') return;   // the focused button handles its own click
        if (code === 'Enter' || code === 'Space') actions.again();
        else if (code === 'Escape') actions.title();
        return;
    }
    if (app.mode === 'pause') {
        if (code === 'Escape' || code === 'KeyP') ui.close();
        return;
    }
    if (app.mode !== 'play') return;
    const G = app.G;
    if (code === 'Escape' || code === 'KeyP') return pauseGame();
    if (code === 'KeyM') { settings.sfx = settings.sfx > 0 ? 0 : 0.8; settings.music = settings.music > 0 ? 0 : 0.6; settingsChanged(); return; }
    if (code === 'KeyE' || (code === 'Tab')) selectSlot(app.sel + 1);
    else if (code === 'KeyQ') selectSlot(app.sel - 1);
    else if (/^Digit[1-6]$/.test(code)) { const kind = TOWER_KINDS[+code[5] - 1]; app.pickKind = kind; cmd({ t: 'build', slot: app.sel, kind }); }
    else if (code === 'KeyU') { const t = G.slots[app.sel].tower; if (!t) cmd({ t: 'build', slot: app.sel, kind: app.pickKind }); else if (t.wrecked) cmd({ t: 'build', slot: app.sel, kind: t.kind }); else cmd({ t: 'upgrade', slot: app.sel }); }
    else if (code === 'KeyX') cmd({ t: 'sell', slot: app.sel });
    else if (code === 'KeyT') app.pickKind = TOWER_KINDS[(TOWER_KINDS.indexOf(app.pickKind) + 1) % TOWER_KINDS.length];
    else if (code === 'KeyN' || (code === 'Enter' && G.mode === 'between')) { if (G.mode === 'between' && !G.offer) cmd({ t: 'nextwave' }); else if (G.mode === 'between' && G.offer && code === 'Enter') cmd({ t: 'perk', id: G.offer[0] }); }
    else if (/^Digit[7-9]$/.test(code) && G.mode === 'between' && G.offer) { const id = G.offer[+code[5] - 7]; if (id) cmd({ t: 'perk', id }); }
}
function selectSlot(i) { app.sel = (i + 10) % 10; arena.selected = app.sel; audio.ui('click'); }

// a click or tap on a pad selects it (and stops the touch stick from starting under that finger)
canvas.addEventListener('pointerdown', (e) => {
    if (app.mode !== 'play') return;
    const c = stage.pick(e.clientX, e.clientY);
    if (!c) return;
    if (Math.abs(c.y - (SLOT_Y + 0.5)) < 1.15) {
        let best = -1, bd = 1.25;
        app.G.slots.forEach((s, i) => { const d = Math.abs(c.x - (s.x + 0.5)); if (d < bd) { bd = d; best = i; } });
        if (best >= 0) { e.stopImmediatePropagation(); e.preventDefault(); selectSlot(best); audio.init(); }
    }
}, { capture: true });

// ---------------------------------------------------------------------------------------------- page lifecycle
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        if (app.mode === 'play') pauseGame();
        else if (app.G && app.mode === 'pause') save.saveGame(app.G);
    }
});
addEventListener('pagehide', () => { if (app.G && (app.mode === 'play' || app.mode === 'pause')) save.saveGame(app.G); });

const cloudUI = setupCloudSave({
    game: 'game-159', keys: [SAVE_KEY, SCORES_KEY], version: VERSION,
    summary: (s) => `Wave ${s.wave} · Score ${s.score}`,
    flush: () => { if (app.G && app.mode === 'pause') save.saveGame(app.G); },
});

// ---------------------------------------------------------------------------------------------- boot
async function boot() {
    layout();
    ui.showLoading(true, 0);
    const t0 = performance.now();
    const loading = models.load('assets/models/', (f) => ui.showLoading(true, f, f < 1 ? 'LOADING MODELS…' : 'READY'));
    await Promise.race([loading, new Promise((r) => setTimeout(r, 15000))]);     // never wait on the network: stand-ins fill in
    try { stage.setBackground(await new THREE.TextureLoader().loadAsync('assets/art/bg.webp')); } catch { /* the grid alone is fine */ }
    arena = new Arena(stage, models);
    arena.popup = (x, y, text, cls) => { const p = stage.project(x - 10 + 10, y, 0.6); ui.popup(p.x, p.y, text, cls); };
    ui.showLoading(false);
    updateTouch();
    toTitle();
    app.mode = 'attract';
    if (DEBUG) exposeDebug();
    requestAnimationFrame(frame);
    if (models.failed.length) console.info('[models] stand-ins in use for', models.failed.join(', '), `(${Math.round(performance.now() - t0)} ms)`);
}

function exposeDebug() {
    window.__nm = {
        app, stage, ui, audio, input, models,
        get G() { return app.G || app.demo; },
        get arena() { return arena; },
        get seen() { return app.seen; },
        start(seed = 1) { const G = newGame(seed); begin(G); return G; },
        autoplay(on = true) { app.auto = !!on; app.playBot = null; },
        /** run the sim ahead with the bot, no animation */
        ff(secs, until) { const G = app.G; const bot = makeBot(3, 0.9); for (let i = 0; i < secs / STEP && G.mode !== 'over'; i++) { step(G, botInput(bot, G, STEP), STEP); G.events.length = 0; if (until?.(G)) break; } return G; },
        cmd,
        credits: () => app.credits,
    };
}

boot();
