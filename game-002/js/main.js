// main.js — the controller. Owns the current level, runs moves through the sim and the board, and keeps
// the save, the quests, Jewel and the screens in step.

import { createState, resolveMove, findHint, useHammer, useShuffle, usePlus5, usePrism, useWish, continueLevel, starsFor, goalsSnapshot, hashSeed, POWER_MAX } from './sim.js';
import { LEVELS, levelById, worldOf, dailyLevel, STARS_TO_OPEN } from './levels.js';
import * as Save from './save.js';
import * as Q from './quests.js';
import { audio } from './audio.js';
import { art } from './art.js';
import { portal } from './platform.js';
import { createBoard } from './board.js';
import { createScreenFx } from './screenfx.js';
import { ui, $, hud, jewel, toast, srSay, callout, setScreen, setWorld, renderTitle, renderMap, levelIntroModal, resultModal, pauseModal, questsModal, shopModal, settingsModal, closeModal, modalOpen, BOOSTERS, TIPS } from './ui.js';

const sv = Save.load();
Q.ensureQuests(sv);
Q.touchStreak(sv);
if (!portal) Save.save();

const fx = createScreenFx($('#fx'));
let cur = null;                       // { level, st, seed, committed, lastCallout }
let busy = false, busySince = 0, armed = null, hintTimer = 0;
function setBusy(v) { busy = v; busySince = Date.now(); }

// ---------------------------------------------------------------- the board and its hooks
const board = createBoard($('#board'), {
  busy: () => portal?.paused || busy || !cur || cur.st.status !== 'play' || modalOpen(),
  paused: () => portal?.paused,
  whenActive: () => portal.whenActive(),
  requestSwap: (a, b) => doSwap(a, b),
  requestTap: (c) => doHammer(c),
  mood: (n, ms) => jewel.mood(n, ms),
  hud(p) {
    if (!cur) return;
    if (p.moves !== undefined) hud.setMoves(p.moves);
    if (p.score !== undefined) { hud.setScore(p.score); hud.setStars(cur.level, p.score, scoreOnly()); }
    if (p.goals) hud.setGoals(p.goals);
    if (p.power !== undefined) updatePower(p.power);
    if (p.starsNow !== undefined && p.starsNow > (cur.starsNow || 0)) { cur.starsNow = p.starsNow; audio.play('star'); }
  },
  callout(casc, text) {
    if (text) { callout(text, true); return; }
    if (!cur || casc <= cur.lastCallout) return;
    cur.lastCallout = casc;
    const [txt, v] = casc >= 5 ? ['Gem-tastic!', 'gemtastic'] : casc === 4 ? ['Dazzling!', 'dazzling'] : casc === 3 ? ['Sparkly!', 'sparkly'] : ['Sweet!', 'sweet'];
    callout(txt); audio.voice(v); audio.duck(1.2, 0.5);
  },
  fly(kind, t, x, y, delay) {
    const chip = hud.goalChip(kind, t);
    if (!chip) return;
    const col = kind === 'ice' ? '#bdeeff' : kind === 'rock' ? '#c98f52' : '#fff';
    fx.fly(kind === 'gem' ? t : -1, x, y, chip, delay, () => { chip.classList.remove('hit'); void chip.offsetWidth; chip.classList.add('hit'); }, col);
  },
});

const scoreOnly = () => cur.level.goals.length === 1 && cur.level.goals[0].kind === 'score';

function updatePower(p) {
  const was = $('#power-ring').classList.contains('full');
  const ready = p >= POWER_MAX;
  hud.setPower(Math.min(1, p / POWER_MAX), ready);
  if (ready && !was) { jewel.say('My wish is ready! Tap me for three special gems!'); jewel.mood('cheer', 1500); audio.play('star'); }
}

// ---------------------------------------------------------------- starting a level
function startLevel(level, pre = []) {
  audio.unlock();
  const seed = level.daily ? hashSeed('daily' + Q.today()) : (Date.now() ^ (level.id * 7919) ^ Math.floor(Math.random() * 1e9)) >>> 0;
  const st = createState(level, seed);
  for (const b of pre) {
    if (!sv.boosters[b]) continue;
    sv.boosters[b]--;
    if (b === 'plus5') st.moves += 5;
    if (b === 'prism') usePrism(st);
  }
  cur = { level, st, seed, committed: false, lastCallout: 0, starsNow: 0 };
  setBusy(false); armed = null;
  if (level.daily) {
    Q.record(sv, { dailyRun: 1 });
    if (sv.daily.date !== Q.today()) { sv.daily.date = Q.today(); sv.daily.best = 0; }
    sv.daily.plays++;
  }
  if (sv.totals.lastDay !== Q.today()) { sv.totals.lastDay = Q.today(); Q.record(sv, { daysPlayed: 1 }); }
  sv.totals.plays++;
  if (portal && !level.daily && level.id === 2 && !sv.seen.playgamaLevelTwo) {
    sv.seen.playgamaLevelTwo = true;
    portal.milestone('gemcore_level_two_started');
  }
  Save.save();

  setWorld(level.world);
  setScreen('game');
  $('#g-world').textContent = level.daily ? 'Daily Run' : worldOf(level).name;
  $('#g-level').textContent = level.daily ? Q.today() : `Level ${level.id} · ${level.name}`;
  $('#lc-name').textContent = level.name;
  $('#lc-intro').textContent = level.intro || 'Reach the goals before you run out of moves.';
  hud.renderGoals(goalsSnapshot(st));
  $('#goals').classList.toggle('solo', scoreOnly());
  hud.setMoves(st.moves); hud.setScore(0, true); hud.setStars(level, 0, scoreOnly());
  hud.setBest(level.daily ? sv.daily.best : sv.best[level.id] || 0);
  hud.setPower(0, false);
  hud.renderBoosters(sv, null); hud.renderQuestPeek(sv);
  board.setReduce(sv.settings.reduce);
  board.setState(st);
  audio.music('play');
  jewel.mood('idle');
  jewel.say(level.intro || TIPS[Math.floor(Math.random() * TIPS.length)], 9000);
  srSay(`${level.name}. ${st.moves} moves.`);
  scheduleIdle();
}

// ---------------------------------------------------------------- playing a move
async function doSwapRaw(a, b) {
  if (busy || !cur || cur.st.status !== 'play') return;
  setBusy(true); clearHint();
  disarm();
  cur.lastCallout = 0;
  const r = resolveMove(cur.st, a, b);
  if (!r.valid) {
    if (r.steps.length) await board.play(r.steps);
    setBusy(false); scheduleIdle();
    return;
  }
  await board.play(r.steps);
  await afterMove();
}

/** Run a move; whatever goes wrong inside it, the board is put right and the game can be played again. */
async function guarded(fn, ...args) {
  try { await fn(...args); } catch (e) {
    console.error('gemcore: move failed', e);
    unstick();
  }
}
const doSwap = (a, b) => guarded(doSwapRaw, a, b);
const useBooster = (n) => guarded(useBoosterRaw, n);
const doHammer = (c) => guarded(doHammerRaw, c);
const wish = () => guarded(wishRaw);

function unstick() {
  setBusy(false);
  try {
    board.reconcile();
    if (cur) { hud.setMoves(cur.st.moves); hud.setScore(cur.st.score, true); hud.setGoals(goalsSnapshot(cur.st)); updatePower(cur.st.power); if (cur.st.status !== 'play' && !modalOpen()) finishLevel(); }
    hud.renderBoosters(sv, armed);
  } catch (e) { console.error(e); }
  scheduleIdle();
}
// belt and braces: a move never takes more than a few seconds, so a game still "busy" after 20 s is stuck
// (no unhandledrejection hook: a stray rejection from a sound or a picture loading is not a failed move, and freeing
// `busy` while a move is still animating let a second swap start on top of it)
setInterval(() => { if (!portal?.paused && busy && cur && cur.st.status === 'play' && !modalOpen() && Date.now() - busySince > 20000) { console.warn('gemcore: freeing a stuck move'); unstick(); } }, 2000);

async function afterMove() {
  const st = cur.st;
  hud.setMoves(st.moves); hud.setScore(st.score); hud.setGoals(goalsSnapshot(st)); hud.setStars(cur.level, st.score, scoreOnly());
  updatePower(st.power);
  srSay(`Score ${st.score.toLocaleString()}. ${st.moves} moves left.`);
  if (st.status !== 'play') { await finishLevel(); return; }
  setBusy(false); scheduleIdle();
}

// ---------------------------------------------------------------- boosters
function disarm() { if (armed) { armed = null; board.setMode(null); hud.renderBoosters(sv, null); } }

async function useBoosterRaw(name) {
  if (!cur || busy || cur.st.status !== 'play' || modalOpen()) return;
  audio.unlock();
  if (!(sv.boosters[name] > 0)) { audio.play('ui'); shopModal(sv, () => hud.renderBoosters(sv, armed)); return; }
  clearHint();
  if (name === 'hammer') {
    if (armed) { disarm(); return; }
    armed = 'hammer'; board.setMode('hammer'); hud.renderBoosters(sv, armed);
    audio.play('ui'); jewel.say('Tap any gem or crate to smash it!', 7000);
    return;
  }
  disarm();
  setBusy(true);
  const r = name === 'shuffle' ? useShuffle(cur.st) : name === 'plus5' ? usePlus5(cur.st) : usePrism(cur.st);
  if (!r.valid) { setBusy(false); return; }
  sv.boosters[name]--; Save.save();
  hud.renderBoosters(sv, null);
  if (name === 'plus5') { audio.play('claim'); hud.setMoves(cur.st.moves); }
  await board.play(r.steps);
  await afterMove();
}

async function doHammerRaw(c) {
  if (busy || !cur || armed !== 'hammer') return;
  const r = useHammer(cur.st, c.x, c.y);
  if (!r.valid) { toast('Nothing to smash there!'); return; }
  setBusy(true); clearHint();
  sv.boosters.hammer--; Save.save();
  disarm();
  cur.lastCallout = 0;
  await board.play(r.steps);
  await afterMove();
}

async function wishRaw() {
  if (!cur || busy || cur.st.status !== 'play' || modalOpen()) return;
  const r = useWish(cur.st);
  if (!r.valid) { jewel.say('Keep matching! My wish is still charging.'); return; }
  setBusy(true); clearHint(); disarm();
  jewel.say('Sparkle sparkle! Three special gems, coming up!');
  hud.setPower(0, false);
  await board.play(r.steps);
  await afterMove();
}

// ---------------------------------------------------------------- hints
function clearHint() { clearTimeout(hintTimer); board.showHint(null); }
function scheduleIdle() {
  clearTimeout(hintTimer);
  if (portal?.paused || !sv.settings.hints) return;
  hintTimer = setTimeout(() => showHint(true), 9000);
}
function showHint(auto = false) {
  if (!cur || busy || modalOpen() || cur.st.status !== 'play') { if (auto) scheduleIdle(); return; }
  const h = findHint(cur.st, Math.random);
  if (!h) return;
  board.showHint(h);
  jewel.mood('hint', 3500);
  jewel.say(auto ? 'Psst… try swapping these two!' : 'Try this swap!', 5000);
  audio.play('ui', { vol: 0.6, rate: 1.4 });
}

// ---------------------------------------------------------------- finishing
function commitStats(extra = {}) {
  if (!cur || cur.committed) return;
  cur.committed = true;
  const st = cur.st;
  // a level continued after a loss is committed twice: the second time counts only what happened since the first
  const all = Q.statsFromBoard(st);
  const fresh = cur.recorded ? Q.statsSince(all, cur.recorded) : all;
  cur.recorded = all;
  const done = Q.record(sv, { ...fresh, ...extra });
  sv.totals.specials += fresh.created;
  sv.totals.gems += fresh.cleared;
  sv.totals.bestCascade = Math.max(sv.totals.bestCascade, st.stats.maxCascade);
  Save.save();
  done.forEach((q, i) => setTimeout(() => toast(`Quest complete: ${q.text}`), 600 + i * 2400));
}

async function finishLevel() {
  if (!cur || cur.finishing) return;           // once per ending, even if something below throws and unstick() comes back here
  const mine = cur;
  mine.finishing = true;
  const st = cur.st, lv = cur.level;
  const won = st.status === 'won';
  const stars = starsFor(st);
  let gems = 0, firstClear = false, newBest = false;
  let best = lv.daily ? sv.daily.best : sv.best[lv.id] || 0;
  if (won) {
    const prev = lv.daily ? 0 : sv.stars[lv.id] || 0;
    firstClear = !lv.daily && !prev;
    gems = 12 + stars * 6 + (firstClear ? 25 : 0) + (lv.boss && firstClear ? 20 : 0) + (lv.daily ? 14 : 0);
    sv.gems += gems;
    if (!lv.daily) sv.stars[lv.id] = Math.max(prev, stars);
    if (portal && !lv.daily && lv.id === 1 && firstClear) portal.milestone('gemcore_level_one_completed');
    sv.totals.levels++;
    commitStats({ wins: 1, starsEarned: lv.daily ? 0 : Math.max(0, stars - prev), bosses: lv.boss ? 1 : 0 });
  } else commitStats({});
  if (st.score > best) { newBest = best > 0; best = st.score; if (lv.daily) sv.daily.best = best; else sv.best[lv.id] = best; hud.setBest(best); }
  Save.save();
  renderTitle(sv);

  if (won) {
    audio.duck(2.6, 0.2); audio.play('win'); audio.voice('yay', { delay: 0.5 });
    jewel.mood('cheer', 4000); jewel.say('We did it! You’re amazing!');
    callout(stars === 3 ? 'Perfect!' : 'Level Complete!');
    const r = $('#board').getBoundingClientRect();
    fx.confetti(r.left + r.width / 2, r.top + r.height * 0.6, 90);
    setTimeout(() => fx.confetti(r.left + r.width * 0.2, r.top + r.height * 0.7, 40, 0.6), 250);
    setTimeout(() => fx.confetti(r.left + r.width * 0.8, r.top + r.height * 0.7, 40, 0.6), 400);
  } else {
    audio.play('lose'); audio.voice('ohno', { delay: 0.3 });
    jewel.mood('sad', 4000); jewel.say('Aww. So close! Want a few more moves?');
  }
  setBusy(true);
  await new Promise((res) => setTimeout(res, won ? 1500 : 900));
  if (portal?.paused) await portal.whenActive();
  if (cur !== mine) return;                    // left for the map or the title (or restarted) while the fanfare played
  const next = lv.daily ? null : levelById(lv.id + 1);
  const canNext = won && next && Save.totalStars(sv) >= STARS_TO_OPEN[next.world];
  resultModal({
    won, level: lv, score: st.score, stars, best, newBest, gems, firstClear, canNext,
    canContinue: !won && sv.gems >= 30, continueCost: 30, gemsHave: sv.gems,
  });
}

async function continueRaw() {
  if (!cur || sv.gems < 30) return;
  const r = continueLevel(cur.st, 5);
  if (!r.valid) return;
  sv.gems -= 30; Save.save();
  cur.committed = false; cur.finishing = false;
  setBusy(true);
  jewel.mood('cheer', 1500); jewel.say('Five more moves. Make them count!');
  audio.play('claim');
  await board.play(r.steps);               // +5 on the HUD, and a shuffle if the lost board had no move left
  hud.setMoves(cur.st.moves);
  setBusy(false); scheduleIdle();
}

// ---------------------------------------------------------------- screens
function showTitle() {
  closeModal(true);
  commitStats();
  cur = null; setBusy(false); clearHint();
  setWorld(0); setScreen('title'); renderTitle(sv);
  audio.music('menu');
  greet();
}
/** A waiting daily gift is offered once per visit, on the title screen. */
let greeted = false;
function greet() {
  if (portal || greeted || sv.streak.claimed) return;
  greeted = true;
  setTimeout(() => { if (document.body.dataset.screen === 'title' && !modalOpen()) openQuests('gifts'); }, 700);
}
function showMap() {
  closeModal(true);
  commitStats();
  cur = null; setBusy(false); clearHint();
  const hi = Math.min(LEVELS.length, Save.highestUnlocked(sv));
  setScreen('map'); renderMap(sv, levelById(hi).world);
  audio.music('menu');
}
function playLevel(id) {
  const lv = levelById(id);
  if (!lv) return;
  audio.unlock();
  levelIntroModal(lv, sv, (pre) => startLevel(lv, pre), () => {});
}
function playDaily() {
  audio.unlock();
  const lv = dailyLevel(Q.today());
  levelIntroModal(lv, sv, (pre) => startLevel(lv, pre), () => {});
}
function openQuests(tab, back) {
  Q.ensureQuests(sv);
  questsModal(sv, tab, () => { Save.save(); renderTitle(sv); if (cur) hud.renderQuestPeek(sv); back?.(); });
}
function openPause() {
  if (!cur || modalOpen() || cur.st.status !== 'play') return;
  disarm();
  pauseModal(() => { scheduleIdle(); });
}

// ---------------------------------------------------------------- actions the UI asks for
ui.actions = {
  playLevel, playDaily,
  async leaveResult(action) {
    if (portal) await portal.betweenLevels();
    closeModal(true);
    action();
  },
  next() { const n = levelById(cur.level.id + 1); if (n) playLevel(n.id); else showMap(); },
  retry() { startLevel(cur.level); },
  toMap: showMap,
  continuePlay: () => guarded(continueRaw),
  booster: useBooster,
  pause: openPause,
  quests: (back) => openQuests(undefined, back),
  shop: (back) => shopModal(sv, () => { if (cur) hud.renderBoosters(sv, armed); back?.(); }),
  settings: (back) => settingsModal(sv, () => { Save.save(); back?.(); }),
  starBurst(el) { const r = el.getBoundingClientRect(); fx.starBurst(r.left + r.width / 2, r.top + r.height / 2, 80); },
  claimQuest(q) {
    const r = Q.claim(sv, q);
    if (!r) return;
    audio.play('claim'); toast(`+${r.gems} gems${r.booster ? ` and a ${BOOSTERS[r.booster].name}` : ''}!`);
    Save.save(); renderTitle(sv);
  },
  claimChest() {
    const r = Q.claimChest(sv);
    if (!r) return;
    audio.play('claim'); audio.voice('sparkly'); toast(`Daily chest: +${r.gems} gems and a ${BOOSTERS[r.booster].name}!`);
    Save.save(); renderTitle(sv);
  },
  claimGift() {
    const g = Q.claimGift(sv);
    if (!g) return;
    audio.play('claim'); audio.voice('sweet');
    toast(`Day ${sv.streak.day} gift: ${g.gems ? `+${g.gems} gems` : ''}${g.gems && g.booster ? ' and ' : ''}${g.booster ? `a ${BOOSTERS[g.booster].name}` : ''}!`);
    Save.save(); renderTitle(sv);
  },
  buy(b) {
    const m = BOOSTERS[b];
    if (sv.gems < m.price) return;
    sv.gems -= m.price; sv.boosters[b] = (sv.boosters[b] || 0) + 1;
    audio.play('claim'); Save.save(); renderTitle(sv);
    if (cur) hud.renderBoosters(sv, armed);
  },
  setSetting(k, v) {
    sv.settings[k] = v;
    audio.configure(sv.settings);
    if (k === 'reduce') { board.setReduce(v); document.body.classList.toggle('reduce', v); }
    Save.save();
  },
  async resetAll() {
    if (!portal) { Save.reset(); location.reload(); return; }
    try { await Save.reset(); location.reload(); }
    catch (error) { portal.reportError('Progress could not be reset.', error); }
  },
};

// ---------------------------------------------------------------- wiring
function bind() {
  $('#btn-play').addEventListener('click', () => { audio.unlock(); audio.play('ui'); playLevel(Math.min(LEVELS.length, Save.highestUnlocked(sv))); });
  $('#btn-daily').addEventListener('click', () => { audio.unlock(); audio.play('ui'); playDaily(); });
  $('#btn-quests').addEventListener('click', () => { audio.unlock(); audio.play('ui'); openQuests(); });
  $('#btn-map').addEventListener('click', () => { audio.unlock(); audio.play('ui'); showMap(); });
  $('#btn-settings').addEventListener('click', () => { audio.unlock(); audio.play('ui'); settingsModal(sv, () => Save.save()); });
  $('#map-back').addEventListener('click', () => { audio.play('ui'); showTitle(); });
  $('#btn-leave').addEventListener('click', () => { audio.play('ui'); showMap(); });
  $('#btn-pause').addEventListener('click', () => { audio.play('ui'); openPause(); });
  $('#btn-hint').addEventListener('click', () => { clearHint(); showHint(false); });
  $('#btn-hint-top').addEventListener('click', () => { clearHint(); showHint(false); });
  $('#btn-wish').addEventListener('click', wish);
  $('#nav-quests').addEventListener('click', () => { audio.play('ui'); openQuests(); });
  $('#nav-shop').addEventListener('click', () => { audio.play('ui'); ui.actions.shop(); });
  $('#nav-settings').addEventListener('click', () => { audio.play('ui'); ui.actions.settings(); });
  $('#btn-sound').addEventListener('click', () => {
    sv.settings.muted = !sv.settings.muted; audio.setMuted(sv.settings.muted);
    const b = $('#btn-sound'); b.textContent = sv.settings.muted ? '✕' : '♫'; b.setAttribute('aria-pressed', String(sv.settings.muted));
    Save.save(); toast(sv.settings.muted ? 'Sound off' : 'Sound on');
    if (!sv.settings.muted) audio.play('ui');
  });
  $('#jewel-img').addEventListener('click', () => {
    audio.unlock();
    const img = $('#jewel-img'); img.classList.remove('spin'); void img.offsetWidth; img.classList.add('spin'); setTimeout(() => img.classList.remove('spin'), 900);
    audio.voice('sparkly'); jewel.say(TIPS[Math.floor(Math.random() * TIPS.length)], 8000);
  });

  window.addEventListener('pointerdown', () => audio.unlock(), { passive: true });
  window.addEventListener('keydown', (e) => {
    if (portal?.paused) return;
    audio.unlock();
    if (e.target.matches?.('input, select, textarea')) return;
    if (document.body.dataset.screen !== 'game' || modalOpen() || !cur) return;
    const k = e.key.toLowerCase();
    if (k === 'escape') { if (portal) return; if (armed) { disarm(); e.preventDefault(); return; } if (!board.key(e)) openPause(); return; }
    if (k === 'p') { openPause(); return; }
    if (k === 'h') { clearHint(); showHint(false); return; }
    if (k === 'r') { useBooster('shuffle'); return; }
    if (k === 'b' && !e.repeat) { useBooster('hammer'); return; }
    if (['1', '2', '3', '4'].includes(k)) { useBooster(['hammer', 'shuffle', 'plus5', 'prism'][Number(k) - 1]); return; }
    if (board.key(e)) e.preventDefault();
  });
  document.addEventListener('visibilitychange', () => {
    if (!portal && document.hidden && cur && cur.st.status === 'play' && !modalOpen() && document.body.dataset.screen === 'game') openPause();
  });
}

bind();
portal?.onPause((paused) => {
  if (paused) clearHint();
  else { if (busy) busySince = Date.now(); if (cur) scheduleIdle(); }
});
board.setReduce(sv.settings.reduce);
document.body.classList.toggle('reduce', sv.settings.reduce);
audio.configure(sv.settings); audio.setMuted(sv.settings.muted);
if (sv.settings.muted) { $('#btn-sound').textContent = '✕'; $('#btn-sound').setAttribute('aria-pressed', 'true'); }
renderTitle(sv);
audio.music('menu');

// dev and test entry points (?level=7 jumps straight in; ?screen=map; ?date=2026-12-01 pretends it is that day)
if (!portal) {
  const params = new URLSearchParams(location.search);
  if (params.get('level')) { const lv = levelById(Number(params.get('level'))); if (lv) startLevel(lv); }
  else if (params.get('screen') === 'map') showMap();
  else if (params.get('screen') === 'quests') setTimeout(() => openQuests(), 100);
  else greet();
  window.__gemcore = { get cur() { return cur; }, get busy() { return busy; }, sv, startLevel, showMap, showTitle, board, art, Q, Save, fx, afterMove: () => afterMove() };
}
