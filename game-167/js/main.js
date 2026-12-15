// WORLDBREAK: Champions of the Garden — entry point. Boots the view, routes input, runs the fixed-step
// fight, and moves between the modes: Story, Arcade, Versus (1P vs CPU or 2P), Trainer and Training.
//
// ?debug=1 exposes window.__wb for the dev/ harnesses; &fast=N runs N× simulation per frame.

import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { SAVE_KEY, VERSION, STEP, MAX_FRAME } from './config.js';
import { View } from './view/view.js';
import { STAGE_KEYS } from './view/stages.js';
import { Audio, STAGE_MUSIC } from './audio.js';
import { Input, LABELS, LEGEND, keyText } from './input.js';
import { UI } from './ui.js';
import { loadSettings, saveSettings, loadProgress, saveProgress, clearProgress } from './save.js';
import { newMatch, step, pointOf } from './sim/match.js';
import { makeBot, botInput } from './sim/bot.js';
import { BY_KEY, PLAYABLE } from './sim/fighters.js';
import { HEROES, PROLOGUE, CHAPTERS, EPILOGUE, freedBy } from './sim/story.js';
import { Trainer, lessonsFor } from './trainer.js';
import { Tutorial } from './tutorial.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(40, +(params.get('fast') || 1))) : 1;

const settings = loadSettings();
let progress = loadProgress();
const audio = new Audio();
audio.setVolumes(settings.sfx, settings.music, settings.voice);
const input = new Input();
const view = new View(document.getElementById('view'));
view.setShake(settings.shake !== 'off');
const ui = new UI({
    audio, settings,
    onSettings: (s) => { saveSettings(s); audio.setVolumes(s.sfx, s.music, s.voice); view.setShake(s.shake !== 'off'); updateTouch(); },
});
document.getElementById('version').textContent = `v${VERSION}`;

let mode = 'title';            // title | menu | fight
let G = null;
let fight = null;              // the session: { ctrl, bots, onEnd, ... }
let acc = 0, time = 0, last = performance.now();
let seedN = (Date.now() % 1e9) | 0;
const seen = {};

const rnd = (n) => Math.floor(Math.random() * n);
function randomTeam(size, not = []) {
    const out = [];
    while (out.length < size) { const k = PLAYABLE[rnd(PLAYABLE.length)]; if (!out.includes(k) && !not.includes(k)) out.push(k); }
    return out;
}
const lead = (team) => BY_KEY[team[0]].name.toUpperCase();
const randStage = () => STAGE_KEYS[rnd(STAGE_KEYS.length - 1)];   // the void is kept for UNTITLED
const unlock = () => audio.init();
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, unlock, { capture: true });

// ------------------------------------------------------------------ title
function toTitle() {
    ui.closeAll();
    endFight();
    mode = 'title';
    input.mode = '1p';
    view.setStage(STAGE_KEYS[rnd(STAGE_KEYS.length)]);
    document.getElementById('story-badge').textContent = progress.storyDone ? '✓' : progress.story ? `ch. ${Math.min(12, progress.story + 1)}` : '';
    const cleared = trainerCleared().size;
    document.getElementById('trainer-badge').textContent = cleared ? `${cleared}/${PLAYABLE.length}` : '';
    ui.open('title');
    audio.playMusic('title');
    updateTouch();
}

document.getElementById('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('ok');
    const a = b.dataset.act;
    if (a === 'cloud') { cloudUI.open(); return; }
    if (a === 'tutorial') startTutorial(null);
    // a new player's first fight, whatever they pick, is the tutorial (they can skip it)
    else if (PLAY_MODES[a] && !progress.tutorial) startTutorial(a);
    else if (PLAY_MODES[a]) goMode(a);
    else ui.open(a);
});
const PLAY_MODES = { story: 'Story', arcade: 'Arcade', versus: 'Versus', training: 'Training', trainer: 'Trainer' };
function goMode(a) {
    // leaving the tutorial's fight for a mode's own menus
    if (fight) { ui.closeAll(); endFight(); mode = 'menu'; }
    if (a === 'story') openStory();
    else if (a === 'arcade') startArcade();
    else if (a === 'versus') startVersus();
    else if (a === 'training') startTraining();
    else if (a === 'trainer') startTrainer();
    else toTitle();
}
document.querySelector('#settings [data-act="wipe"]').addEventListener('click', () => {
    clearProgress(); progress = loadProgress(); ui.toast('Story progress cleared.');
});

// ------------------------------------------------------------------ fights
/**
 * o: { teams, stage, players (1|2), cpu (level), training, glitchSide, labels, meter, music, onEnd(G) }
 */
async function startFight(o) {
    ui.closeAll();
    mode = 'menu';
    input.mode = o.players === 2 ? '2p' : '1p';
    input.flush();
    const labels = o.labels || (o.players === 2 ? ['Player 1', 'Player 2'] : ['Player 1', 'CPU']);
    ui.showVs(o.teams, o.stage, labels);
    audio.play('superflash', { vol: 0.6 });
    if (o.challenger) audio.say('challenger');
    const wait = new Promise((r) => setTimeout(r, bots0() ? 50 : 2300));
    await Promise.all([view.preload([...o.teams[0], ...o.teams[1]], o.stage), wait]);
    ui.close('vs');
    const ctrl = o.players === 2 ? ['human', 'human'] : ['human', o.training ? 'dummy' : 'cpu'];
    const seed = (seedN = (seedN * 1103515245 + 12345) >>> 0) || 1;
    const tr = o.training ? { ...o.training, dummySide: 1 } : null;
    G = newMatch({ seed, teams: o.teams, stage: o.stage, timer: o.training ? 0 : settings.timer, training: tr, ctrl, meter: o.meter });
    fight = {
        ...o, ctrl, tr, ended: false,
        bots: [debugBot ? makeBot(debugBot, seed + 11) : null,
            ctrl[1] === 'cpu' ? makeBot(o.cpu ?? settings.cpu, seed + 7) : ctrl[1] === 'dummy' ? makeBot(settings.cpu, seed + 7, tr.dummy === 'cpu' ? 'cpu' : tr.dummy) : null],
    };
    if (debugBot && o.players === 2) fight.bots[1] = makeBot(debugBot, seed + 13);
    if (o.trainer) fight.trainer = newTrainer(o.trainer);
    if (o.tutorial) fight.trainer = new Tutorial(o.teams[0][0]);
    showTrainer();
    view.reset();
    view.snapCam();
    view.setStage(o.stage);
    view.names = o.names || o.teams.map(lead);
    view.glitchSide = o.glitchSide ?? -1;
    view.training = tr;
    view.showBoxes = !!(tr && tr.boxes === 'on');
    document.getElementById('btn-topts').hidden = !tr;
    audio.playMusic(o.music || STAGE_MUSIC[o.stage] || 'rock');
    mode = 'fight';
    acc = 0;
    document.body.classList.add('fighting');
    document.getElementById('btn-pause').hidden = false;
    document.activeElement?.blur?.();
    updateTouch();
}
const bots0 = () => !!debugBot;

function endFight() {
    fight = null;
    G = null;
    showTrainer();
    document.body.classList.remove('fighting');
    document.getElementById('btn-pause').hidden = true;
}

function rematch() { const o = fight; startFight({ ...o, onEnd: o.onEnd }); }

function pause() {
    if (mode !== 'fight' || ui.any()) return;
    audio.ui('ok');
    ui.open('pause');
}
document.getElementById('btn-pause').addEventListener('click', () => pause());
document.getElementById('pause-menu').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b) return;
    audio.ui('ok');
    const a = b.dataset.act;
    if (a === 'resume') ui.close('pause');
    else if (a === 'cloud') cloudUI.open();
    else if (a === 'quit') { toTitle(); cloudUI.autosave({ force: true }); }
    else if (a === 'moves') (ui.devices = input.mode === '2p' && input.lastDevice === 'keys' ? ['keysP1', 'keys'] : [input.lastDevice, input.lastDevice]), ui.openMoves(G.teams.map((T) => T.keys), fight.labels || ['Player 1', fight.players === 2 ? 'Player 2' : 'CPU']);
    else if (a === 'training-opts') ui.openTraining(fight.tr, (tr, reset) => {
        G.training = { ...tr, dummySide: 1 };
        fight.bots[1] = makeBot(settings.cpu, 7, tr.dummy === 'cpu' ? 'cpu' : tr.dummy);
        view.showBoxes = tr.boxes === 'on';
        if (reset) { const t = fight.teams; G = newMatch({ seed: 1, teams: t, stage: fight.stage, timer: 0, training: G.training, ctrl: fight.ctrl }); view.reset(); view.snapCam(); }
    });
    else ui.open(a);
});

function updateTouch() {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    const want = settings.touch === 'on' || (settings.touch === 'auto' && (coarse || input.lastDevice === 'touch'));
    const on = want && mode === 'fight' && !(fight && fight.players === 2);
    ui.setTouch(on);
    view.touch = on;
}
input.onTouch = updateTouch;
input.bindStick(document.getElementById('stick-zone'), document.getElementById('stick'), document.querySelector('#stick .knob'));
for (const a of ['L', 'H', 'S', 'T', 'SH', 'AS']) input.bindButton(document.getElementById('t-' + a), a);

// ------------------------------------------------------------------ versus
function startVersus() {
    ui.closeAll();
    const cfg = { players: fight?.players || 1, size: settings.size || 3 };
    ui.openVersus(cfg, (c) => {
        settings.size = c.size; saveSettings(settings);
        ui.close('versus');
        pickVersus(c);
    });
}
function pickVersus(c) {
    input.mode = c.players === 2 ? '2p' : '1p';
    audio.playMusic('select');
    ui.openSelect({
        players: c.players, size: c.size, title: c.players === 2 ? 'Choose your teams' : 'Choose your team',
        onBack: () => startVersus(),
        onDone: (teams) => {
            if (c.players === 1) teams[1] = randomTeam(c.size, teams[0]);
            ui.openStages((stage) => {
                const go = () => startFight({
                    teams, stage, players: c.players, cpu: settings.cpu,
                    onEnd: async (G) => {
                        const w = G.winner;
                        const T = w >= 0 ? fight.teams[w] : fight.teams[0];
                        const title = w < 0 ? 'DRAW' : c.players === 2 ? `PLAYER ${w + 1} WINS` : w === 0 ? 'YOU WIN' : 'YOU LOSE';
                        if (c.players === 1) audio.say(w === 0 ? 'youwin' : w === 1 ? 'youlose' : 'draw');
                        const F = BY_KEY[T[0]];
                        const act = await ui.showResult({
                            title, color: w === 1 && c.players === 1 ? '#ff6060' : '#ffd23f', team: w >= 0 ? T : [],
                            quote: w >= 0 ? `${F.name}: “${F.hello[(seedN >> 3) % F.hello.length]}”` : '',
                            stats: statsLine(G),
                            buttons: [{ label: 'Rematch', act: 'again', primary: true }, { label: 'New Fighters', act: 'pick' }, { label: 'Title', act: 'title' }],
                        });
                        if (act === 'again') rematch();
                        else if (act === 'pick') { endFight(); mode = 'menu'; pickVersus(c); }
                        else toTitle();
                    },
                });
                go();
            });
        },
    });
}

function statsLine(G) {
    const hp = G.teams.map((T) => Math.round(100 * T.f.reduce((s, f) => s + Math.max(0, f.hp), 0) / T.f.reduce((s, f) => s + f.maxHp, 0)));
    return `Health left: ${hp[0]}% – ${hp[1]}% · ${Math.round(G.frame / 60)} s`;
}

// ------------------------------------------------------------------ arcade
function startArcade() {
    ui.closeAll();
    audio.playMusic('select');
    input.mode = '1p';
    ui.openSelect({
        players: 1, size: 3, title: 'Arcade: choose your team',
        onBack: () => toTitle(),
        onDone: (teams) => {
            const ladder = [];
            const used = [...teams[0]];
            for (let i = 0; i < 7; i++) { const t = randomTeam(3, used); used.push(...t); ladder.push({ team: t, stage: randStage() }); }
            ladder.push({ team: ['untitled2'], stage: 'void', boss: true });
            arcadeFight({ team: teams[0], ladder, i: 0 });
        },
    });
}
function arcadeFight(A) {
    const L = A.ladder[A.i];
    const lvl = Math.max(1, Math.min(8, settings.cpu - 1 + Math.round(A.i * 0.5)));
    startFight({
        teams: [A.team, L.team], stage: L.stage, players: 1, cpu: L.boss ? Math.min(8, lvl + 1) : lvl,
        labels: ['Player 1', L.boss ? 'Final Boss' : `Stage ${A.i + 1} of 8`], challenger: A.i === 7,
        music: L.boss ? 'boss' : undefined, glitchSide: L.boss ? 1 : -1,
        onEnd: async (G) => {
            const won = G.winner === 0;
            if (won && A.i === A.ladder.length - 1) {
                progress.arcadeClears++; persistProgress();
                audio.say('youwin');
                const F = BY_KEY[A.team[0]];
                const act = await ui.showResult({
                    title: 'ARCADE CLEAR', team: A.team, quote: `${F.name}: “${F.hello[0]}” ${F.bio}`,
                    stats: `Clears: ${progress.arcadeClears}`, buttons: [{ label: 'Title', act: 'title', primary: true }],
                });
                if (act) toTitle();
                return;
            }
            if (won) {
                progress.arcadeBest = Math.max(progress.arcadeBest, A.i + 1); persistProgress();
                const act = await ui.showResult({
                    title: `STAGE ${A.i + 1} CLEAR`, color: '#9cf5b8', team: A.team, stats: statsLine(G),
                    buttons: [{ label: 'Next Fight', act: 'next', primary: true }, { label: 'Title', act: 'title' }],
                });
                if (act === 'next') arcadeFight({ ...A, i: A.i + 1 }); else toTitle();
            } else {
                audio.say('continue');
                const act = await ui.showResult({
                    title: 'CONTINUE?', color: '#ff6060', team: [], stats: statsLine(G),
                    buttons: [{ label: 'Continue', act: 'again', primary: true }, { label: 'Give Up', act: 'title' }],
                });
                if (act === 'again') arcadeFight(A); else { audio.say('gameover'); toTitle(); }
            }
        },
    });
}

// ------------------------------------------------------------------ training
function startTraining() {
    ui.closeAll();
    audio.playMusic('select');
    input.mode = '1p';
    ui.openSelect({
        players: 1, size: 3, cpuPick: true, p2Label: 'Training dummy', title: 'Training: your team, then the dummy',
        onBack: () => toTitle(),
        onDone: (teams) => startFight({
            teams, stage: randStage(), players: 1, labels: ['Player 1', 'Dummy'],
            training: { dummy: 'stand', meter: 'inf', boxes: settings.boxes || 'off' },
            onEnd: () => toTitle(),
        }),
    });
}

// ------------------------------------------------------------------ trainer
// Pick any fighter and learn their kit move by move against a standing dummy, ending with their combo.
// progress.trainer[key] lists the lessons passed; a fighter is cleared when every lesson is.
function trainerCleared() {
    const T = progress.trainer || {};
    return new Set(PLAYABLE.filter((k) => Array.isArray(T[k]) && T[k].length >= lessonsFor(k).length));
}
function startTrainer() {
    ui.closeAll();
    endFight();
    mode = 'menu';
    audio.playMusic('select');
    input.mode = '1p';
    const cleared = trainerCleared();
    ui.openSelect({
        players: 1, size: 1, marks: cleared,
        title: `Trainer: pick a fighter to learn (${cleared.size}/${PLAYABLE.length} cleared)`,
        onBack: () => toTitle(),
        onDone: (teams) => trainerFight(teams[0][0]),
    });
}
function trainerFight(key) {
    const dummy = key === 'c001' ? 'c021' : 'c001';
    return startFight({
        teams: [[key], [dummy]], stage: randStage(), players: 1, labels: ['You', 'Dummy'], trainer: key,
        training: { dummy: 'stand', meter: 'inf', boxes: settings.boxes || 'off' },
        onEnd: () => toTitle(),
    });
}
function newTrainer(key) {
    const t = new Trainer(key);
    const saved = (progress.trainer || {})[key];
    // a fighter part-way through picks up where they left off; a cleared one starts the round again
    if (Array.isArray(saved) && saved.length < t.lessons.length) {
        for (const id of saved) if (t.lessons.some((l) => l.id === id)) t.done.add(id);
        if (t.done.has(t.lesson.id)) t.advance();
    }
    return t;
}
/** The device the lesson panels name keys for. A touch screen reads as keys until its first touch. */
function deviceShown() {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    return input.lastDevice === 'pad' ? 'pad' : input.lastDevice === 'touch' || coarse ? 'touch' : 'keys';
}
function showTrainer() {
    const hud = document.getElementById('trainer-hud');
    const t = fight?.trainer;
    hud.hidden = !t;
    if (!t) return;
    const l = t.lesson, dev = deviceShown();
    document.getElementById('tr-count').textContent = t.tutorial ? `Tutorial · ${t.i + 1} / ${t.lessons.length}` : `${BY_KEY[t.key].name} · ${t.i + 1} / ${t.lessons.length}`;
    document.getElementById('tr-title').textContent = (t.done.has(l.id) ? '✓ ' : '') + l.title;
    document.getElementById('tr-name').textContent = l.test === 'combo' ? keyText(l.name, dev) : l.name;
    const esc = (x) => x.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
    document.getElementById('tr-how').innerHTML = esc(l.how).replace(/\[([A-Z+]+)\]/g, (_, k) => `<kbd>${esc(LABELS[dev][k] || k)}</kbd>`);
    document.getElementById('tr-dots').innerHTML = t.lessons.map((x, i) => `<i class="${t.done.has(x.id) ? 'ok' : ''}${i === t.i ? ' cur' : ''}"></i>`).join('');
    document.getElementById('tr-keys').textContent = LEGEND[dev] ?? '';
    hud.querySelector('.tr-skip').hidden = !t.tutorial;
    // the tutorial's sparring partner: still, or swinging in the blocking lessons
    if (t.tutorial && fight) {
        const want = l.dummy || 'stand';
        if (fight.bots[1]?.mode !== want) fight.bots[1] = makeBot(settings.cpu, 7, want);
    }
}
document.getElementById('trainer-hud').addEventListener('click', (e) => {
    const b = e.target.closest('[data-tr]');
    const t = fight?.trainer;
    if (!b || !t) return;
    if (b.dataset.tr === 'skip') return skipTutorial();
    audio.ui('move');
    t.go(t.i + (b.dataset.tr === 'next' ? 1 : -1));
    showTrainer();
    b.blur();
});
function watchTrainer() {
    const t = fight?.trainer;
    if (!t || t.wait) return;
    const l = t.watch(G);
    if (!l) return;
    const key = t.key, f = fight;
    if (!t.tutorial) {
        progress.trainer ||= {};
        const before = new Set(progress.trainer[key] || []);
        const wasClear = before.size >= t.lessons.length;
        progress.trainer[key] = wasClear ? [...before] : [...new Set([...before, ...t.done])];
        persistProgress();
    }
    audio.ui('ok');
    const hud = document.getElementById('trainer-hud');
    hud.classList.add('pass');
    document.getElementById('tr-title').textContent = '✓ ' + l.title;
    // a beat to see the tick, then the next lesson
    t.wait = true;
    setTimeout(() => {
        hud.classList.remove('pass');
        if (fight !== f) return;
        t.wait = false;
        if (t.complete) return t.tutorial ? tutorialClear(t) : trainerClear(t);
        t.advance();
        showTrainer();
    }, debugBot ? 0 : 900);
}
async function trainerClear(t) {
    const f = fight;
    progress.trainer[t.key] = t.lessons.map((l) => l.id);
    persistProgress();
    audio.say('youwin');
    const cleared = trainerCleared();
    const next = PLAYABLE.slice(PLAYABLE.indexOf(t.key) + 1).concat(PLAYABLE).find((k) => !cleared.has(k));
    const F = BY_KEY[t.key];
    const act = await ui.showResult({
        title: 'TRAINER CLEAR', color: '#9cf5b8', team: [t.key],
        quote: `${F.name}: “${F.hello[0]}”`,
        stats: `${cleared.size} of ${PLAYABLE.length} fighters cleared`,
        buttons: [
            ...(next ? [{ label: `Next: ${BY_KEY[next].name}`, act: 'next', primary: true }] : []),
            { label: 'Keep Practising', act: 'stay', primary: !next }, { label: 'Pick Fighter', act: 'pick' }, { label: 'Title', act: 'title' },
        ],
    });
    if (fight !== f) return;
    if (act === 'next') trainerFight(next);
    else if (act === 'pick') startTrainer();
    else if (act === 'stay') { f.trainer = new Trainer(t.key); showTrainer(); }
    else toTitle();
}

// ------------------------------------------------------------------ tutorial
// Every input once, checked as it's done, against a sparring partner who can't be knocked out (nor can you).
// It runs before a new player's first fight, then carries on to the mode they picked; the title replays it.
function startTutorial(next) {
    const [a, b] = HEROES;
    return startFight({
        teams: [[a, b], ['c021']], stage: randStage(), players: 1, labels: ['You', 'Sparring partner'], tutorial: true, next,
        training: { dummy: 'stand', meter: 'inf', boxes: 'off', safe: true },
        onEnd: () => toTitle(),
    });
}
function finishTutorial() {
    if (progress.tutorial) return;
    progress.tutorial = true;
    persistProgress();
}
function skipTutorial() {
    const next = fight?.next;
    finishTutorial();
    audio.ui('back');
    ui.toast('Tutorial skipped. Replay it any time from the title.');
    goMode(next);
}
async function tutorialClear(t) {
    const f = fight;
    finishTutorial();
    audio.say('youwin');
    const next = f.next;
    const act = await ui.showResult({
        title: 'TUTORIAL CLEAR', color: '#9cf5b8', team: [t.key],
        quote: 'You know every input now. Each fighter\'s own moves are in the pause menu\'s Command List, and the Trainer teaches them one by one.',
        stats: `${t.lessons.length} of ${t.lessons.length} inputs done`,
        buttons: [
            { label: next ? `Continue to ${PLAY_MODES[next]}` : 'Title', act: 'go', primary: true },
            { label: 'Play It Again', act: 'again' },
            ...(next ? [{ label: 'Title', act: 'title' }] : []),
        ],
    });
    if (fight !== f) return;
    if (act === 'again') startTutorial(next);
    else if (act === 'go') goMode(next);
    else toTitle();
}

// ------------------------------------------------------------------ story
function storyTeam() {
    const t = progress.storyTeam;
    const pool = new Set([...HEROES, ...freedBy(progress.story)]);
    return Array.isArray(t) && t.length === 3 && t.every((k) => pool.has(k)) ? t : HEROES.slice();
}
function openStory() {
    ui.closeAll();
    audio.playMusic('story');
    input.mode = '1p';
    ui.openChapters(CHAPTERS, progress, storyTeam(), {
        onPlay: (i) => { ui.close('chapters'); playChapter(i); },
        onTeam: () => {
            ui.close('chapters');
            ui.openSelect({
                players: 1, size: 3, pool: [...HEROES, ...freedBy(progress.story)], title: 'Story team: the heroes and everyone you\'ve freed',
                onBack: () => openStory(),
                onDone: (teams) => { progress.storyTeam = teams[0]; persistProgress(); openStory(); },
            });
        },
    });
}
async function playChapter(i) {
    const c = CHAPTERS[i];
    ui.closeAll();
    mode = 'menu';
    audio.playMusic(c.boss ? 'boss' : 'story');
    view.setStage(c.stage);
    if (i === 0) await ui.playScene(PROLOGUE, { title: 'WORLDBREAK', sub: 'The Garden Wakes' });
    await ui.playScene(c.pre, { title: `Chapter ${c.id}`, sub: c.title });
    const lvl = Math.max(1, Math.min(8, c.lvl + Math.round((settings.cpu - 4) / 2)));
    const team = storyTeam();
    startFight({
        teams: [team, c.foes.slice()], stage: c.stage, players: 1, cpu: lvl, glitchSide: 1,
        labels: ['The Garden', c.boss ? 'UNTITLED' : 'Possessed'], music: c.boss ? 'boss' : undefined,
        meter: [c.id >= 5 ? 100 : 0, c.boss ? 100 : 0],
        onEnd: async (G) => {
            const won = G.winner === 0;
            if (won) {
                mode = 'menu';
                endFight();
                view.setStage(c.stage);
                audio.playMusic('story');
                await ui.playScene(c.post, { title: 'Chapter clear', sub: c.title });
                progress.story = Math.max(progress.story, i + 1);
                if (c.id === CHAPTERS.length) {
                    progress.storyDone = true; persistProgress();
                    audio.playMusic('title');
                    ui.showEnding(EPILOGUE, () => toTitle());
                    return;
                }
                persistProgress();
                const freed = c.boss ? [] : c.foes;
                const act = await ui.showResult({
                    title: `CHAPTER ${c.id} CLEAR`, color: '#9cf5b8', team: freed,
                    quote: freed.length ? `${freed.map((k) => BY_KEY[k].name).join(', ')} can join your team now.` : '',
                    buttons: [{ label: `Chapter ${c.id + 1} ➜`, act: 'next', primary: true }, { label: 'Chapter List', act: 'list' }, { label: 'Title', act: 'title' }],
                });
                if (act === 'next') playChapter(i + 1); else if (act === 'list') openStory(); else toTitle();
            } else {
                audio.say(G.winner < 0 ? 'draw' : 'youlose');
                const act = await ui.showResult({
                    title: G.winner < 0 ? 'DRAW' : 'DEFEATED', color: '#ff6060', team: [], stats: statsLine(G),
                    quote: 'The grey creeps a little further. Try again?',
                    buttons: [{ label: 'Retry', act: 'again', primary: true }, { label: 'Chapter List', act: 'list' }, { label: 'Title', act: 'title' }],
                });
                if (act === 'again') startFight({ ...fight }); else if (act === 'list') { endFight(); openStory(); } else toTitle();
            }
        },
    });
}

// ------------------------------------------------------------------ input routing
const CONFIRM = new Set(['Enter', 'Space', 'KeyJ', 'KeyZ', 'KeyF', 'Numpad1', 'Comma']);
const BACK = new Set(['Escape', 'Backspace', 'KeyK', 'KeyX', 'KeyG', 'Numpad2', 'Period']);
const DIRS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };

function handlePresses() {
    const press = input.next();               // one per frame: presses never merge
    if (!press) return;
    const key = press.key;
    const top = ui.top();
    if (top === 'scene' && ui.sceneState) {
        if (key === 'Escape') ui.sceneState.skip();
        else if (CONFIRM.has(key) || key === 'KeyL') ui.sceneState.next();
        return;
    }
    if (top === 'select' && ui.sel) {
        if (document.activeElement?.id === 'sel-search' && !DIRS[key] && key !== 'Enter' && key !== 'Escape') return;
        let p = press.p || 0;
        if (ui.sel.cpuPick && ui.sel.done[0]) p = 1;
        if (input.mode !== '2p' && !ui.sel.cpuPick) p = 0;
        const d = DIRS[key];
        if (d) {
            // in two-player mode, WASD moves player 1 and the arrows player 2
            if (input.mode === '2p' && !press.pad) p = key.startsWith('Arrow') ? 1 : 0;
            ui.moveSelect(p, d[0], d[1]);
        } else if (CONFIRM.has(key)) ui.pickSelect(input.mode === '2p' && !press.pad ? (['KeyJ', 'Numpad1', 'Comma'].includes(key) ? 1 : 0) : p);
        else if (BACK.has(key)) ui.backSelect(input.mode === '2p' && !press.pad ? (['KeyK', 'Numpad2', 'Period'].includes(key) ? 1 : 0) : p);
        return;
    }
    if (top === 'vs') return;
    if (top) {
        if (key === 'ArrowDown' || key === 'ArrowRight') ui.moveFocus(1);
        else if (key === 'ArrowUp' || key === 'ArrowLeft') ui.moveFocus(-1);
        else if ((key === 'Escape' || key === 'KeyP') && !['title', 'result', 'ending'].includes(top)) {
            audio.ui('back');
            if (top === 'chapters') { ui.close('chapters'); toTitle(); }
            else if (top === 'versus' || top === 'stages') { ui.closeTop(); if (!ui.any()) toTitle(); }
            else ui.closeTop();
        } else if (key === 'Enter' && press.pad) document.activeElement?.click?.();
        return;
    }
    // a pad's B is a fighting button: only Start (sent as KeyP) pauses from a pad
    if (mode === 'fight' && ((key === 'Escape' && !press.pad) || key === 'KeyP')) pause();
}

// ------------------------------------------------------------------ events
function flushEvents() {
    if (!G || !G.events.length) return;
    const ev = G.events.splice(0);
    for (const e of ev) seen[e.type] = (seen[e.type] || 0) + 1;
    view.onEvents(G, ev);
    audio.onEvents(G, ev, view.cam.x);
    for (const e of ev) {
        if (e.type === 'matchEnd' && fight && !fight.ended) {
            fight.ended = true;
            const g = G, f = fight;
            setTimeout(() => { if (fight === f) { mode = 'menu'; updateTouch(); f.onEnd(g); } }, debugBot ? 10 : 1700);
        }
    }
}

// ------------------------------------------------------------------ frame loop
let debugBot = 0;
let shownDevice = null;
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    time += dt;
    handlePresses();
    const running = mode === 'fight' && G && !ui.any();
    if (running) {
        // On a ~60 Hz screen run exactly one sim step per display frame. A plain accumulator drifts against the
        // display clock and now and then runs 0 steps one frame and 2 the next, which feels like a dropped or
        // late input; locking to the display removes that jitter. Other refresh rates keep the accumulator.
        if (FAST === 1 && dt > 0.0150 && dt < 0.0185) acc = STEP;
        else acc += dt * FAST;
        let n = 0;
        while (acc >= STEP && n < 12 * FAST) {
            const inp = [0, 1].map((p) => {
                const b = fight.bots[p];
                if (b) return botInput(G, p, b);
                if (fight.ctrl[p] === 'human') return input.state(p);
                return {};
            });
            step(G, inp);
            watchTrainer();
            input.consumeEdges();
            acc -= STEP;
            n++;
        }
    } else acc = 0;
    // the lesson panel names keys for the device in use: redraw it when the player picks up another
    if (fight?.trainer && deviceShown() !== shownDevice) { shownDevice = deviceShown(); showTrainer(); }
    flushEvents();
    view.frame(mode === 'fight' || (G && fight) ? G : null, dt, time);
}

document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

function persistProgress() { saveProgress(progress); cloudUI.autosave(); }

const cloudUI = setupCloudSave({
    game: 'game-167', keys: SAVE_KEY, version: VERSION,
    summary: (s) => `${s.wins} wins · ${s.arcadeClears} arcade clears`,
});

toTitle();
requestAnimationFrame((t) => { last = t; frame(t); });

// ------------------------------------------------------------------ debug hooks (?debug=1)
if (DEBUG) {
    window.__wb = {
        get G() { return G; },
        get mode() { return mode; },
        get run() { return fight; },   // the fight in progress (fight() below starts one)
        seen, view, ui, audio, input, progress: () => progress,
        /** Start a fight straight away: teams, stage, players; both sides played by bots at level `bot` if given. */
        fight(teams, o = {}) {
            debugBot = o.bot || 0;
            return startFight({ teams, stage: o.stage || 'neon', players: o.players || 1, cpu: o.cpu || 4, training: o.training, onEnd: o.onEnd || (() => {}) , glitchSide: o.glitchSide });
        },
        autoplay(lvl = 5) { debugBot = lvl; if (fight) fight.bots[0] = makeBot(lvl, 99); },
        /** Run the fight ahead synchronously; events reach the view and the audio. */
        ff(sec) {
            if (!G || !fight) return;
            for (let t = 0; t < sec * 60 && G.phase !== 'end'; t++) {
                step(G, [0, 1].map((p) => (fight.bots[p] ? botInput(G, p, fight.bots[p]) : {})));
                watchTrainer();
                if (t % 30 === 0) flushEvents();
            }
            flushEvents();
        },
        point: (s) => G && pointOf(G.teams[s]),
        toTitle, openStory, playChapter, startVersus, startArcade, startTraining, startTrainer,
        get lessons() { return fight?.trainer || null; },   // the Trainer (or tutorial) in progress
        startTutorial,
        /** Start the Trainer for one fighter, skipping the select screen. */
        trainer(key, o = {}) { debugBot = o.bot || 0; return trainerFight(key); },
    };
}
