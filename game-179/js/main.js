// LANTERNFALL — entry point. Boots the renderer, the orbit and surface views, sound, input and the
// screens; runs the fixed-step simulation; moves between the title, the ship, an expedition, the
// debrief, the night and the ending.
//
// ?debug=1 exposes window.__lf for the dev/ harnesses; &fast=N runs N× simulation per frame.

import { STEP, MAX_FRAME, VERSION } from './config.js';
import { Stage } from './view/stage.js';
import { OrbitView } from './view/orbitview.js';
import { FpsView } from './view/fpsview.js';
import { loadModels } from './view/models.js';
import { Audio } from './audio.js';
import { Input } from './input.js';
import { Menus } from './ui/menus.js';
import { Hud } from './ui/hud.js';
import { ShipUI, renderBriefing } from './ui/ship.js';
import { loadSettings, saveSettings, hasSave, saveInfo, saveGame, loadGame, clearSave } from './save.js';
import { newGame, act, stepGame } from './sim/game.js';
import { makeFpsBot, fpsBotInput, shipBotDay } from './sim/bot.js';
import { NO_INPUT } from './sim/player.js';
import { epilogue } from './sim/campaign.js';
import { ENDINGS, SURVIVORS, MISSION_TYPES } from './sim/data.js';
import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { SAVE_KEY as CLOUD_KEY, VERSION as CLOUD_VERSION } from './config.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(40, +(params.get('fast') || 1))) : 1;

// ==================================================================== boot
const settings = loadSettings();
const audio = new Audio();
audio.setVolumes(settings);
const input = new Input();
input.sens = settings.sens; input.invert = settings.invert;
const stage = new Stage($('view'));
stage.setMode(settings.pixels);
const orbit = new OrbitView(stage);
loadModels();                                    // props show stand-ins until their GLB arrives

const menus = new Menus({
    audio, settings,
    onSettings: (s) => {
        saveSettings(s);
        audio.setVolumes(s);
        input.sens = s.sens; input.invert = s.invert;
        if (stage.mode !== s.pixels) stage.setMode(s.pixels);
        updateTouch();
    },
    onDeleteSave: () => { clearSave(); refreshTitle(); },
});
const hud = new Hud(audio);
const ship = new ShipUI({
    audio,
    onAct: (a) => doAct(a),
    onBrief: (k) => openBriefing(k),
    onConfirm: (title, text, a) => confirm(title, text, () => doAct(a)),
    onMenu: () => openPause(),
});

let G = null;
let ui = 'title';             // title | ship | expedition | debrief | night | end
let paused = false;
let fps = null;               // the FpsView while on the surface
let acc = 0, time = 0, last = performance.now();
let briefK = -1;
let confirmFn = null;
let autoplay = false, fpsBot = null, botT = 0, botStyle = 'hope';
let touchOn = settings.touch === 'on' || (settings.touch === 'auto' && matchMedia('(pointer: coarse)').matches);
let wasLocked = false;
const seen = {};

// ==================================================================== audio unlock, touch
const unlock = () => audio.init();
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true });
input.onTouch = () => { if (settings.touch === 'auto') { touchOn = true; updateTouch(); } };

function updateTouch() {
    if (settings.touch === 'on') touchOn = true;
    if (settings.touch === 'off') touchOn = false;
    document.body.classList.toggle('touch', touchOn);
    $('touch').hidden = !(touchOn && ui === 'expedition' && !paused);
}

input.bindCanvas($('view'), () => { if (ui === 'expedition' && !paused && !touchOn) input.requestLock(); });
input.bindStick($('stick-zone'), $('stick'), $('stick').querySelector('.knob'));
input.bindLook($('look-zone'));
input.bindLook($('t-fire'), () => { input.hold('fire', true); $('t-fire').classList.add('held'); }, () => { input.hold('fire', false); $('t-fire').classList.remove('held'); });
input.bindButton($('t-jump'), () => input.hold('jump', true), () => input.hold('jump', false));
input.bindButton($('t-use'), () => input.hold('use', true), () => input.hold('use', false));
input.bindButton($('t-swap'), () => input.cycle(1));
input.bindButton($('t-ab1'), () => input.press('ab1'));
input.bindButton($('t-ab2'), () => input.press('ab2'));
$('btn-pause').addEventListener('click', () => openPause());

// ==================================================================== title
function refreshTitle() {
    const info = saveInfo();
    const b = $('btn-continue');
    b.hidden = !hasSave();
    if (info) b.textContent = `Continue · Day ${info.day}`;
}
refreshTitle();
menus.openScreen('title');
orbit.setShot('title');
$('version').textContent = 'v' + VERSION;

$('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'new') {
        if (hasSave()) confirm('Start a new campaign?', 'Your saved campaign will be replaced.', () => startCampaign(newGame(seedNow())));
        else startCampaign(newGame(seedNow()));
    } else if (a === 'continue') {
        const g = loadGame();
        if (g) startCampaign(g); else { menus.toast('That save could not be read.'); refreshTitle(); }
    } else menus.openScreen(a);
});

function seedNow() { return (Date.now() % 1e9) | 0; }

function startCampaign(g) {
    G = g;
    menus.closeAll();
    menus.clearComms();
    input.flush();
    document.activeElement?.blur?.();
    if (G.mode === 'end') { showEnding(); return; }
    if (G.mode === 'debrief') { G.mode = 'ship'; }
    enterShip();
    audio.playMusic('orbit');
}

// ==================================================================== the ship
function enterShip() {
    ui = 'ship';
    paused = false;
    $('ship').hidden = false;
    $('hud').hidden = true;
    orbit.setShot('ship');
    ship.G = G;
    ship.show(ship.tab || 'bridge');
    updateTouch();
    save();
}

function doAct(a) {
    if (!G) return;
    const r = act(G, a);
    if (r !== true) { audio.ui('bad'); menus.toast(r, 'bad'); }
    else audio.ui(a.type === 'upgrade' || a.type === 'research' || a.type === 'dose' ? 'good' : 'click');
    if (ui === 'ship') { ship.render(G); save(); }
    return r;
}

function openBriefing(k) {
    briefK = k;
    renderBriefing(G.C, k);
    audio.ui('open');
    menus.openScreen('briefing');
}
$('brief-launch').addEventListener('click', () => {
    audio.ui('click');
    menus.closeScreen('briefing');
    const r = doAct({ type: 'launch', k: briefK });
    if (r === true && !touchOn) input.requestLock();       // this click is the gesture pointer lock needs
});

function confirm(title, text, fn) {
    $('confirm-title').textContent = title;
    $('confirm-text').textContent = text;
    confirmFn = fn;
    menus.openScreen('confirm');
}
$('confirm-yes').addEventListener('click', () => {
    audio.ui('click');
    menus.closeScreen('confirm');
    const fn = confirmFn; confirmFn = null;
    fn?.();
});

// ==================================================================== the surface
function startExpedition() {
    ui = 'expedition';
    paused = false;
    menus.closeAll();
    menus.clearComms();
    $('ship').hidden = true;
    $('hud').hidden = false;
    fps = new FpsView(stage, G.E);
    hud.begin(G.E);
    input.flush();
    input.enabled = true;
    acc = 0;
    const s = G.E.spec;
    audio.playMusic(s.type === 'final' || s.type === 'clash' || s.biome === 'storm' ? 'storm' : 'expedition');
    audio.loop('wind', s.biome === 'storm' || s.biome === 'ash' ? 0.35 : 0.18);
    updateTouch();
}

function endExpedition() {
    input.enabled = false;
    input.exitLock();
    input.clear();
    fps?.dispose();
    fps = null;
    $('hud').hidden = true;
    audio.loop('wind', 0);
    audio.playMusic('orbit');
}

function openPause() {
    if (paused || !G) return;
    if (ui !== 'expedition' && ui !== 'ship') return;
    paused = true;
    input.enabled = false;
    input.exitLock();
    input.clear();
    const E = G.E;
    $('pause-where').textContent = ui === 'expedition' && E ? `${E.spec.title} · ${MISSION_TYPES[E.spec.type].name}` : `Day ${G.C.day} in orbit`;
    $('btn-abort').hidden = ui !== 'expedition' || !E || E.phase === 'done';
    menus.openScreen('pause');
    updateTouch();
}
function resume() {
    menus.closeScreen('pause');
    paused = false;
    if (ui === 'expedition') {
        input.flush();
        input.enabled = true;
        if (!touchOn) input.requestLock();
    }
    updateTouch();
}
$('pause-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('click');
    const a = b.dataset.act;
    if (a === 'resume') resume();
    else if (a === 'abort') {
        confirm('Emergency extraction?', 'The dropship pulls you out now. Objectives left undone stay undone, and anyone not yet aboard stays on the surface.', () => {
            act(G, { type: 'abort' });
            resume();
        });
    } else if (a === 'quit') {
        save(); cloudUI.autosave({ force: true });
        if (ui === 'expedition') endExpedition();
        G = null;
        toTitle();
    } else menus.openScreen(a);
});

function toTitle() {
    ui = 'title';
    paused = false;
    menus.closeAll();
    menus.clearComms();
    $('ship').hidden = true;
    $('hud').hidden = true;
    orbit.setShot('title');
    audio.playMusic('orbit');
    refreshTitle();
    menus.openScreen('title');
    updateTouch();
}

// ==================================================================== debrief, night, ending
function showDebrief(d, r) {
    endExpedition();
    ui = 'debrief';
    orbit.setShot('wide');
    $('ship').hidden = true;
    const outcome = { extracted: 'Extracted', aborted: 'Emergency extraction', downed: 'Commander down' }[r.outcome] || r.outcome;
    $('debrief-title').textContent = d.title;
    $('debrief-outcome').textContent = `${outcome} · ${r.objectives}/${r.objectivesTotal} objectives · ${r.kills} kills · ${Math.round(r.time)} s`;
    $('debrief-outcome').className = 'outcome ' + (r.outcome === 'extracted' ? 'good' : 'bad');
    $('debrief-lines').innerHTML = d.lines.map((l) => `<li class="${l.good ? 'good' : l.bad ? 'bad' : ''}">${esc(l.t)}</li>`).join('');
    refreshTempestChoice();
    menus.openScreen('debrief');
}
function refreshTempestChoice() {
    const held = G.C.tempest === 'held';
    $('tempest-choice').hidden = !held;
    $('debrief-next').disabled = held;
}
for (const b of document.querySelectorAll('#tempest-choice [data-fate]')) {
    b.addEventListener('click', () => {
        const r = act(G, { type: 'fate', fate: b.dataset.fate });
        if (r !== true) { menus.toast(r, 'bad'); return; }
        audio.ui('good');
        refreshTempestChoice();
        $('debrief-next').focus();
    });
}
$('debrief-next').addEventListener('click', () => {
    audio.ui('click');
    const r = act(G, { type: 'continue' });
    if (r !== true) menus.toast(r, 'bad');
});

function showNight(night) {
    ui = 'night';
    menus.closeAll();
    $('ship').hidden = true;
    orbit.setShot('wide');
    $('night-title').textContent = G.mode === 'end' ? 'The last night' : `Night of day ${G.C.day - 1}`;
    $('night-lines').innerHTML = night.length
        ? night.map((n) => `<li class="${n.kind || ''}">${esc(n.t)}</li>`).join('')
        : '<li>A quiet night. The storms below rage on without you.</li>';
    $('night-next').textContent = G.mode === 'end' ? 'Epilogue →' : `Day ${G.C.day} →`;
    menus.openScreen('night');
}
$('night-next').addEventListener('click', () => {
    audio.ui('click');
    menus.closeScreen('night');
    if (G.mode === 'end') showEnding();
    else enterShip();
});

function showEnding() {
    ui = 'end';
    paused = false;
    menus.closeAll();
    menus.clearComms();
    $('ship').hidden = true;
    $('hud').hidden = true;
    orbit.setShot('wide');
    const e = G.C.ending;
    const D = ENDINGS[e.id];
    $('end-img').src = `assets/art/${D.art}.jpg`;
    $('end-title').textContent = D.title;
    $('end-text').textContent = D.text;
    const n = (f) => e.fates.filter((x) => x.fate === f).length;
    $('end-stats').textContent = `${e.saved} of 16 saved · ${n('dead')} died · ${n('left')} left on Kessra · ${n('lost')} lost to the Glassbloom · ${e.crewLost} crew lost · day ${Math.min(e.day, 12)}`;
    const order = { saved: 0, lost: 1, left: 2, dead: 3 };
    $('end-epilogue').innerHTML = e.fates.slice().sort((a, b) => order[a.fate] - order[b.fate]).map((f) =>
        `<div class="epi ${f.fate}"><img src="assets/art/surv_${String(f.id).padStart(2, '0')}.jpg" alt=""><div><b>${esc(SURVIVORS[f.id].name)}</b><p>${esc(epilogue(f.id, f.fate))}</p></div></div>`).join('');
    audio.playMusic(D.music === 'music_storm' ? 'storm' : 'ending');
    clearSave();
    menus.openScreen('ending');
}
$('end-done').addEventListener('click', () => { audio.ui('click'); G = null; toTitle(); });

// ==================================================================== events
function drain() {
    if (!G || !G.events.length) return;
    const events = G.events.splice(0);
    for (const e of events) seen[e.type] = (seen[e.type] || 0) + 1;
    const E = G.E || fps?.E;
    if (fps) {
        fps.onEvents(events);
        hud.onEvents(events);
        if (E) audio.onSurface(events, E);
    }
    for (const e of events) {
        if (e.type === 'launch') startExpedition();
        else if (e.type === 'debrief') showDebrief(e.debrief, e.result);
        else if (e.type === 'night') showNight(e.night);
        else if (e.type === 'ending' && ui !== 'night') showEnding();
    }
}

function save() { if (G && G.mode !== 'end') saveGame(G); }

// ==================================================================== menu keys (one per frame)
const TAB_KEYS = { Digit1: 'bridge', Digit2: 'crew', Digit3: 'medbay', Digit4: 'lab', Digit5: 'eng', Digit6: 'log' };
function menuKeys() {
    const k = input.next();
    if (!k) return;
    const key = k.key;
    if (key === 'Escape' || key === 'KeyP') {
        if (menus.commsOpen() && key === 'Escape') { menus.nextComms(); return; }
        const top = menus.top();
        if (top === 'pause') { resume(); return; }
        if (top && ['howto', 'settings', 'credits', 'briefing', 'confirm'].includes(top)) { audio.ui('close'); menus.closeTop(); return; }
        if (!top && (ui === 'expedition' || ui === 'ship') && key === 'Escape') { openPause(); return; }
        if (!top && ui === 'expedition' && key === 'KeyP') { openPause(); return; }
        return;
    }
    if (ui === 'expedition' && !paused) return;       // play keys are the sim's
    if (key === 'ArrowDown' && menus.anyScreen()) menus.moveFocus(1);
    else if (key === 'ArrowUp' && menus.anyScreen()) menus.moveFocus(-1);
    else if (k.pad && key === 'Enter') document.activeElement?.click?.();
    else if (ui === 'ship' && !menus.anyScreen() && TAB_KEYS[key]) { audio.ui('click'); ship.show(TAB_KEYS[key]); }
}

// ==================================================================== the loop
function stepSim(dt) {
    acc += dt * FAST;
    let steps = 0;
    const maxSteps = 12 * FAST;
    while (acc >= STEP && steps < maxSteps && G && G.mode === 'expedition') {
        let inp;
        if (autoplay) { fpsBot = fpsBot || makeFpsBot(); inp = fpsBotInput(G.E, fpsBot, STEP); }
        else inp = paused ? NO_INPUT : input.state();
        stepGame(G, inp, STEP);
        if (!autoplay) input.consumeEdges();      // presses and look deltas go to exactly one step
        acc -= STEP;
        steps++;
    }
    if (steps >= maxSteps) acc = 0;
}

function botShip(dt) {
    botT += dt * FAST;
    if (botT < 0.4) return;
    botT = 0;
    if (menus.commsOpen()) { menus.clearComms(); return; }
    const top = menus.top();
    if (ui === 'debrief') {
        if (G.C.tempest === 'held') act(G, { type: 'fate', fate: botStyle === 'hope' ? 'cure' : 'corp' });
        refreshTempestChoice();
        $('debrief-next').click();
    } else if (ui === 'night') $('night-next').click();
    else if (ui === 'ship' && !top) {
        const d = shipBotDay(G, botStyle);
        ship.render(G);
        if (d.type === 'launch') { fpsBot = makeFpsBot(); doAct(d); } else doAct(d);
    }
}

function frame(now) {
    requestAnimationFrame(frame);
    const real = Math.min(MAX_FRAME, Math.max(0, (now - last) / 1000));
    last = now;
    time += real;
    input.frame(real);
    menuKeys();

    // pointer lock lost (the browser's own Esc) → pause
    if (wasLocked && !input.locked && ui === 'expedition' && !paused && !autoplay && G?.E?.phase !== 'done') openPause();
    wasLocked = input.locked;

    if (G && ui === 'expedition' && !paused && document.visibilityState !== 'hidden') stepSim(real);
    else acc = 0;
    if (autoplay && G && !paused && ui !== 'expedition') botShip(real);
    drain();

    // comms from the crew, the company and the Corsairs: on the ship, between screens
    if (G && ui === 'ship' && !menus.anyScreen() && G.C.comms.length) menus.queueComms(G.C.comms.splice(0));

    if (fps && G?.E) {
        hud.frame(G.E, real);
        fps.frame(real, time, input.takeLookFrame());
    } else {
        stage.resize();
        orbit.frame(real, time);
    }
}
requestAnimationFrame(frame);

// ==================================================================== background
document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'hidden') return;
    if (ui === 'expedition' && !paused && !autoplay) openPause();
    save();
});
window.addEventListener('pagehide', () => save());

// ☁️ Cloud Save (lib/core/cloud-ui.js): one sign-in for every game on the site; this game's rows are 'game-179'.
// The menus' ☁️ Cloud Save buttons are caught here, before their own menu handlers.
const cloudUI = setupCloudSave({ game: 'game-179', keys: CLOUD_KEY, version: CLOUD_VERSION, flush: () => save(), poll: true });
document.addEventListener('click', (e) => {
    if (!e.target.closest?.('[data-act="cloud"]')) return;
    e.stopPropagation();
    cloudUI.open();
}, true);

function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

// ==================================================================== debug hooks
if (DEBUG) {
    window.__lf = {
        get game() { return G; },
        get ui() { return ui; },
        get mode() { return ui; },
        save() { return G ? saveGame(G) : false; },
        get paused() { return paused; },
        seen,
        start(seed = 1) { startCampaign(newGame(seed)); return G; },
        autoplay(on = true, style = 'hope') { autoplay = !!on; botStyle = style; fpsBot = null; return autoplay; },
        act(a) { return doAct(a); },
        launch(k = 0) { return doAct({ type: 'launch', k }); },
        /** Run the simulation for `seconds` of game time right now (bot input if autoplay, else none). */
        ff(seconds) {
            let t = 0;
            while (t < seconds && G && G.mode === 'expedition') {
                const inp = autoplay ? fpsBotInput(G.E, fpsBot = fpsBot || makeFpsBot(), STEP) : NO_INPUT;
                stepGame(G, inp, STEP);
                t += STEP;
                if (G.events.length > 4000) drain();
            }
            return t;
        },
        menus, ship, stage,
    };
}
