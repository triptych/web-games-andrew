import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { makeRng } from '../../lib/core/rng.js';
import { VERSION, SAVE_KEY, BOARD_SIZE } from './config.js';
import { MONSTERS, MONSTER_KEYS, GEM_COLORS } from './data.js';
import { Sound } from './audio.js';
import { newProgress, readProgress, writeProgress } from './save.js';
import { installArt, monsterArt, runeArt } from './view/art.js';
import {
  collapse, createPlayableBoard, emptySpecials, expandBlasts, findMatches, findValidMove, planSpecials, swap
} from './sim/board.js';
import * as rules from './sim/rules.js';

const $ = id => document.getElementById(id);
const rng = makeRng(Date.now());
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const getActiveEntry = () => rules.getActiveEntry(state);
const getMonsterStats = entry => rules.getMonsterStats(state, entry);
const getAutoInterval = () => rules.getAutoInterval(state);
const getGemMultiplier = () => rules.getGemMultiplier(state);
const getUpgradeCost = key => rules.getUpgradeCost(state, key);
const { getElementMultiplier } = rules;

let state = loadState();
let enemy = null;
let allyHp = 130;
let allyMaxHp = 130;
let autoTimer = 0;
let enemyTimer = 0;
let board = [];
let selectedCell = null;
let isBusy = false;   // the board is playing a swap or cascade; mirrored as aria-busy on the grid by setBusy()
let comboCount = 0;
let autoMatchTimer = 0;
let boardTimer;
let spawnTimer;
let focusCell = { r: 0, c: 0 };
let canSave = true;

function saveNotice(message, error) {
  const status = $('save-status');
  if (status.textContent !== message) console.warn('[Aether Tamer]', message, error);
  status.textContent = message;
  status.hidden = !message;
}

function loadState() {
  try {
    return readProgress() ?? newProgress();
  } catch (error) {
    saveNotice('Saved progress could not be loaded. Reset to start a new save.', error);
    return newProgress();
  }
}

canSave = $('save-status').hidden;

function saveState() {
  if (!canSave) return;
  try {
    writeProgress(state);
  } catch (error) {
    canSave = false;
    saveNotice('Progress cannot be saved on this device.', error);
  }
}

function addLog(msg) {
  state.logs.unshift(msg);
  if (state.logs.length > 25) state.logs.pop();
  renderLogs();
}

function spawnEnemy() {
  const isBoss = state.stage % 5 === 0;
  const id = MONSTER_KEYS[Math.floor(rng() * MONSTER_KEYS.length)];
  const base = MONSTERS[id];
  const scale = Math.pow(1.2, state.stage - 1);
  const maxHp = Math.round(base.baseHp * 0.72 * scale * (isBoss ? 2.1 : 1));
  const atk = Math.round(base.baseAtk * 0.55 * scale * (isBoss ? 1.35 : 1));
  enemy = {
    id,
    name: (isBoss ? 'Elder ' : '') + base.name,
    element: base.element,
    maxHp,
    hp: maxHp,
    atk,
    isBoss
  };
  enemyTimer = 0;
  const badge = document.getElementById('waveBadge');
  badge.textContent = isBoss ? `👑 STAGE ${state.stage} • BOSS` : `STAGE ${state.stage} • WILD ENCOUNTER`;
  badge.classList.toggle('boss', isBoss);
  if (isBoss) Sound.boss();
  Sound.music(isBoss ? 'boss' : 'battle');
  renderCombatants();
  updateHUD();
}

// ---------- 8. COMBAT ACTIONS ----------
function spawnFloatText(text, side = 'enemy', color = '#fff') {
  const layer = document.getElementById('calloutLayer');
  const el = document.createElement('div');
  el.className = 'float-dmg';
  el.textContent = text;
  el.style.color = color;
  el.style.left = side === 'enemy' ? `${72 + (Math.random() * 10 - 5)}%` : `${28 + (Math.random() * 10 - 5)}%`;
  el.style.top = `${36 + (Math.random() * 16 - 8)}%`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1100);
}

function showBanner(text) {
  const layer = document.getElementById('calloutLayer');
  const el = document.createElement('div');
  el.className = 'banner-toast';
  el.textContent = text;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1450);
}

function shakeArena() {
  const arena = document.getElementById('arenaWrap');
  arena.classList.remove('shake');
  void arena.offsetWidth;
  arena.classList.add('shake');
}

function triggerSpriteAnim(who, cls) {
  const el = document.getElementById(who === 'ally' ? 'allySprite' : 'enemySprite');
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), 360);
}

function damageEnemy(amount, label = '', color = '#fde047', isCrit = false) {
  if (!enemy || enemy.hp <= 0) return;
  const dmg = Math.max(1, Math.round(amount));
  enemy.hp = Math.max(0, enemy.hp - dmg);
  Sound.hit();
  triggerSpriteAnim('enemy', 'hit-flash');
  if (isCrit || dmg > enemy.maxHp * 0.25) shakeArena();
  spawnFloatText(`${isCrit ? '💥 ' : ''}-${dmg}${label ? ' ' + label : ''}`, 'enemy', color);
  renderCombatants();

  if (enemy.hp <= 0) {
    onEnemyDefeated();
  }
}

function damageAlly(amount) {
  const dmg = Math.max(1, Math.round(amount));
  allyHp = Math.max(0, allyHp - dmg);
  Sound.hurt();
  triggerSpriteAnim('ally', 'hit-flash');
  spawnFloatText(`-${dmg}`, 'ally', '#fb7185');
  if (allyHp <= 0) {
    // Soft revive for idle flow
    allyHp = allyMaxHp;
    Sound.secondWind();
    showBanner('SECOND WIND!');
    addLog('Your monster rallied with Second Wind!');
  }
  renderCombatants();
}

function healAlly(amount) {
  const heal = Math.round(amount);
  allyHp = Math.min(allyMaxHp, allyHp + heal);
  Sound.heal();
  spawnFloatText(`+${heal} HP`, 'ally', '#34d399');
  renderCombatants();
}

function onEnemyDefeated() {
  const goldGain = Math.round((16 + state.stage * 7) * (enemy.isBoss ? 2.5 : 1));
  const essenceGain = Math.round((8 + state.stage * 3) * (enemy.isBoss ? 2.4 : 1));
  state.gold += goldGain;
  state.essence += essenceGain;
  if (enemy.isBoss) {
    state.orbs += 1;
    showBanner('BOSS DEFEATED! +1 ORB');
  }
  addLog(`Defeated ${enemy.name}! +${goldGain} Gold, +${essenceGain} Essence.`);
  state.stage += 1;
  allyHp = Math.min(allyMaxHp, allyHp + Math.round(allyMaxHp * 0.25));
  Sound.victory();
  saveState();
  updateHUD();
  spawnTimer = setTimeout(spawnEnemy, 450);
}

function getTameChance() {
  if (!enemy || enemy.hp <= 0) return 0;
  const hpRatio = enemy.hp / enemy.maxHp;
  if (hpRatio > 0.7) return 15;
  if (hpRatio > 0.4) return 35;
  return Math.min(92, Math.round(55 + (0.4 - hpRatio) * 95));
}

function tryTame() {
  if (!enemy || enemy.hp <= 0) return;
  const alreadyOwned = state.roster.some(r => r.id === enemy.id);
  if (state.orbs <= 0) {
    showBanner('NO TAME ORBS!');
    return;
  }
  state.orbs -= 1;
  const chance = getTameChance();
  const roll = rng() * 100;
  Sound.tame(roll <= chance);
  if (roll <= chance) {
    if (alreadyOwned) {
      const bonusEssence = 45 + state.stage * 6;
      state.essence += bonusEssence;
      showBanner(`TAMED! +${bonusEssence} ESSENCE`);
      addLog(`Tamed duplicate ${MONSTERS[enemy.id].name} → converted to +${bonusEssence} Essence!`);
    } else {
      state.roster.push({ id: enemy.id, level: 1, evolved: false });
      showBanner(`CAPTURED ${MONSTERS[enemy.id].name.toUpperCase()}!`);
      addLog(`Captured wild ${MONSTERS[enemy.id].name}! Check your Sanctuary.`);
    }
    renderRoster();
    state.stage += 1;
    spawnEnemy();
  } else {
    spawnFloatText('RESISTED!', 'enemy', '#94a3b8');
    addLog(`${enemy.name} broke free from the Tame Orb!`);
  }
  saveState();
  updateHUD();
}

function castSkill() {
  if (!enemy || enemy.hp <= 0) return;
  const entry = getActiveEntry();
  const mon = MONSTERS[entry.id];
  const sk = mon.skill;
  if ((state.mana[sk.manaType] || 0) < sk.cost) return;
  state.mana[sk.manaType] -= sk.cost;
  Sound.skill();
  shakeArena();
  triggerSpriteAnim('ally', 'lunge-right');
  const { atk } = getMonsterStats(entry);
  const mult = getElementMultiplier(mon.element, enemy.element);
  showBanner(`${sk.name.toUpperCase()}!`);

  if (mon.id === 'tidecaller') {
    healAlly(allyMaxHp * 0.35);
    damageEnemy(atk * 2.2 * mult, mult > 1 ? 'WEAK!' : '', '#38bdf8', true);
  } else if (mon.id === 'briarstag') {
    enemyTimer = 0;
    damageEnemy(atk * 2.5 * mult, 'SNARED', '#34d399', true);
  } else if (mon.id === 'umbra') {
    const dmg = atk * 2.4 * mult;
    damageEnemy(dmg, 'DRAIN', '#c084fc', true);
    healAlly(dmg * 0.45);
  } else if (mon.id === 'solareon') {
    state.essence += 15;
    damageEnemy(atk * 2.8 * mult, 'RADIANT', '#fde047', true);
  } else {
    damageEnemy(atk * 3.0 * mult, mult > 1 ? 'WEAKNESS!' : 'BURST', mon.color, true);
  }
  addLog(`Cast ${sk.name}!`);
  updateHUD();
  saveState();
}

// ---------- 9. MATCH-3 BOARD LOGIC ----------
// The board is 49 buttons rebuilt from `board` after every change; the motion (glides, pops, falls, blasts) is
// played on the rune images with the Web Animations API, so the DOM always matches the sim and a skipped
// animation (reduced motion, a hidden tab) never leaves the board out of step.
let specials = emptySpecials();
let lastBoardInput = performance.now();
let hintShown = false;
let suppressClickUntil = 0;
let drag = null;
let boardGen = 0;   // bumped when a new board is dealt, so effects scheduled for the old one are dropped
const SPECIAL_NAMES = { row: 'row surge', col: 'column surge', nova: 'nova' };
const COMBO_WORDS = ['', '', 'Nice!', 'Great!', 'Superb!', 'Mythic!', 'Legendary!'];
const COMBO_HUES = [45, 45, 45, 28, 335, 280, 190];
const motion = () => !reducedMotion.matches;
const cellEl = (r, c) => $('gemGrid').children[r * BOARD_SIZE + c];
const artEl = (r, c) => cellEl(r, c)?.firstElementChild;   // the rune image, or its SVG fallback
const keyRC = key => key.split(',').map(Number);
const later = (ms, fn) => setTimeout(fn, ms);

function createBoard(intro = true) {
  boardGen++;
  board = createPlayableBoard(rng);
  specials = emptySpecials();
  selectedCell = null;
  $('turnStatus').textContent = 'Match 4+ for a special rune!';
  renderBoard();
  // The runes rain in, bottom rows first.
  if (intro && motion()) animateFalls(board.map(row => row.map(() => BOARD_SIZE)), { col: 16, row: 38 });
}

function renderBoard() {
  const grid = $('gemGrid');
  const restoreFocus = grid.contains(document.activeElement);
  grid.replaceChildren();
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const cell = document.createElement('button');
      const sp = specials[r][c];
      cell.type = 'button';
      cell.className = 'gem-cell';
      if (sp) cell.classList.add('special', `sp-${sp}`);
      cell.dataset.r = r;
      cell.dataset.c = c;
      const selected = selectedCell?.r === r && selectedCell?.c === c;
      cell.classList.toggle('selected', selected);
      cell.setAttribute('aria-pressed', selected);
      cell.setAttribute('aria-label', `${board[r][c]} rune${sp ? `, ${SPECIAL_NAMES[sp]}` : ''}, row ${r + 1}, column ${c + 1}`);
      cell.tabIndex = focusCell.r === r && focusCell.c === c ? 0 : -1;
      cell.innerHTML = runeArt(board[r][c], `rune-${r}-${c}`);
      grid.appendChild(cell);
    }
  }
  hintShown = false;
  if (restoreFocus) grid.querySelector('[tabindex="0"]').focus({ preventScroll: true });
}

function setBusy(busy) {
  isBusy = busy;
  $('gemGrid').setAttribute('aria-busy', busy);
}

function noteBoardInput() {
  lastBoardInput = performance.now();
  if (!hintShown) return;
  document.querySelectorAll('.gem-cell.hint').forEach(el => el.classList.remove('hint'));
  hintShown = false;
}

function onCellClick(r, c) {
  if (isBusy) return;
  noteBoardInput();
  focusCell = { r, c };
  Sound.click();
  if (!selectedCell) {
    selectedCell = { r, c };
    renderBoard();
    return;
  }
  if (selectedCell.r === r && selectedCell.c === c) {
    selectedCell = null;
    renderBoard();
    return;
  }
  const dist = Math.abs(selectedCell.r - r) + Math.abs(selectedCell.c - c);
  if (dist === 1) {
    const first = selectedCell;
    selectedCell = null;
    trySwap(first.r, first.c, r, c);
  } else {
    selectedCell = { r, c };
    renderBoard();
  }
}

/** Pixel vector between two cells' places on screen. */
function cellVector(r1, c1, r2, c2) {
  const a = cellEl(r1, c1).getBoundingClientRect();
  const b = cellEl(r2, c2).getBoundingClientRect();
  return [b.left - a.left, b.top - a.top];
}

/** Swap two runes. `lead` is how far (in cells) a drag has already carried the first rune toward the second. */
function trySwap(r1, c1, r2, c2, lead = 0) {
  if (isBusy) return;
  setBusy(true);
  selectedCell = null;
  noteBoardInput();
  swap(board, r1, c1, r2, c2);
  if (findMatches(board).groups.length === 0) {
    // No match: the runes bump into each other and slide home.
    swap(board, r1, c1, r2, c2);
    renderBoard();
    Sound.nope();
    boardTimer = later(bump(r1, c1, r2, c2, lead), () => { setBusy(false); });
    return;
  }
  [specials[r1][c1], specials[r2][c2]] = [specials[r2][c2], specials[r1][c1]];
  Sound.swap();
  renderBoard();
  comboCount = 0;
  boardTimer = later(glide(r1, c1, r2, c2, lead), () => resolveMatches([[r1, c1], [r2, c2]]));
}

function glide(r1, c1, r2, c2, lead) {
  if (!motion()) return 0;
  const [dx, dy] = cellVector(r1, c1, r2, c2);
  const opts = { duration: 170, easing: 'cubic-bezier(.3,.7,.4,1.2)' };
  cellEl(r2, c2).style.zIndex = 4;   // the rune the player moved passes over the other
  artEl(r2, c2)?.animate([{ transform: `translate(${-dx * (1 - lead)}px, ${-dy * (1 - lead)}px) scale(1.12)` }, { transform: 'none' }], opts);
  artEl(r1, c1)?.animate([{ transform: `translate(${dx}px, ${dy}px) scale(.9)` }, { transform: 'none' }], opts);
  return 175;
}

function bump(r1, c1, r2, c2, lead) {
  cellEl(r1, c1).classList.add('nope');
  cellEl(r2, c2).classList.add('nope');
  if (!motion()) return 140;
  const [dx, dy] = cellVector(r1, c1, r2, c2);
  const go = (el, k, from) => el?.animate([
    { transform: `translate(${dx * from}px, ${dy * from}px)` },
    { transform: `translate(${dx * k}px, ${dy * k}px)`, offset: 0.38 },
    { transform: `translate(${-dx * k * 0.14}px, ${-dy * k * 0.14}px)`, offset: 0.72 },
    { transform: 'none' }
  ], { duration: 300, easing: 'ease-out' });
  go(artEl(r1, c1), 0.44, lead);
  go(artEl(r2, c2), -0.44, 0);
  jolt(2);
  return 300;
}

/** One step of a cascade: score the matches, make special runes, set off blasts, then clear, collapse and refill. */
function resolveMatches(moved = []) {
  const { matchedSet, groups } = findMatches(board);
  if (groups.length === 0) {
    endCascade();
    if (!findValidMove(board)) {
      showBanner('RESHUFFLING!');
      Sound.shuffle();
      createBoard();
    }
    setBusy(false);
    return;
  }

  comboCount++;
  Sound.match(comboCount);

  const made = planSpecials(groups, specials, moved);
  const keep = new Set(made.map(m => `${m.r},${m.c}`));
  const { cleared, blasts } = expandBlasts(matchedSet, specials, keep);

  const entry = getActiveEntry();
  const mon = MONSTERS[entry.id];
  const { atk } = getMonsterStats(entry);
  const gemMult = getGemMultiplier() * (1 + (comboCount - 1) * 0.25);

  const score = (g, blasted) => {
    const big = g.cells.length >= 4;
    flyOrb(g.cells, g.type);
    if (g.type === 'gold') {
      const coins = Math.round(g.cells.length * (4 + state.stage) * gemMult);
      state.gold += coins;
      Sound.coin();
      spawnFloatText(`+${coins}g`, 'ally', '#fde047');
    } else if (g.type === 'skull') {
      triggerSpriteAnim('ally', 'lunge-right');
      damageEnemy(atk * (g.cells.length / 2.2) * gemMult, blasted ? 'BLAST' : comboCount > 1 ? `x${comboCount}` : '', '#f8fafc', big);
    } else {
      // Elemental mana + bolt
      state.mana[g.type] = Math.min(20, (state.mana[g.type] || 0) + g.cells.length);
      const elemBonus = g.type === mon.element ? 1.35 : 1.0;
      const weakMult = enemy ? getElementMultiplier(g.type, enemy.element) : 1;
      const dmg = atk * 0.55 * g.cells.length * elemBonus * weakMult * gemMult;
      damageEnemy(dmg, weakMult > 1 ? 'WEAK!' : blasted ? 'BLAST' : '', GEM_COLORS[g.type], big);
    }
  };
  groups.forEach(g => score(g, false));
  // Runes caught only by a blast score too, pooled by type.
  const swept = new Map();
  cleared.forEach(key => {
    if (matchedSet.has(key)) return;
    const [r, c] = keyRC(key);
    if (!swept.has(board[r][c])) swept.set(board[r][c], []);
    swept.get(board[r][c]).push([r, c]);
  });
  swept.forEach((cells, type) => score({ type, cells }, true));

  if (made.length) {
    const nova = made.some(m => m.kind === 'nova');
    $('turnStatus').textContent = nova ? '🌟 Nova rune forged!' : '⚡ Surge rune forged!';
  }
  if (blasts.length >= 2) showBanner(`CHAIN BLAST x${blasts.length}!`);
  else if (comboCount >= 4) showBanner(`COMBO x${comboCount}! ${COMBO_WORDS[Math.min(comboCount, 6)].toUpperCase()}`);
  showCombo(comboCount);

  cleared.forEach(key => {
    const [r, c] = keyRC(key);
    cellEl(r, c)?.classList.add('matched');
  });
  const clearTime = playClear(groups, cleared, blasts, made);

  updateHUD();
  saveState();

  boardTimer = later(clearTime, () => {
    made.forEach(m => { specials[m.r][m.c] = m.kind; });
    const drops = collapse(board, cleared, rng, specials);
    renderBoard();
    boardTimer = later(animateFalls(drops), resolveMatches);
  });
}

/** Pop the cleared runes outward from the middle of each match and outward from each blast; returns how long
 *  the clear takes. */
function playClear(groups, cleared, blasts, made) {
  if (!motion()) {
    made.forEach(m => cellEl(m.r, m.c)?.classList.add('special', `sp-${m.kind}`));
    return 200;
  }
  const delay = new Map();
  const setDelay = (r, c, d) => {
    const key = `${r},${c}`;
    if (cleared.has(key)) delay.set(key, Math.min(delay.get(key) ?? Infinity, d));
  };
  groups.forEach(g => {
    const mid = (g.cells.length - 1) / 2;
    g.cells.forEach(([r, c], i) => setDelay(r, c, Math.abs(i - mid) * 34));
  });
  const blastAt = b => 110 + b.depth * 150;
  blasts.forEach(b => b.cells.forEach(([r, c]) => setDelay(r, c, blastAt(b) + (Math.abs(r - b.r) + Math.abs(c - b.c)) * 30)));

  let end = 0;
  delay.forEach((d, key) => {
    const [r, c] = keyRC(key);
    const spin = (Math.random() - 0.5) * 80;
    artEl(r, c)?.animate([
      { transform: 'scale(1)', filter: 'brightness(1)' },
      { transform: 'scale(1.3)', filter: 'brightness(2.3)', offset: 0.35 },
      { transform: `scale(0) rotate(${spin}deg)`, filter: 'brightness(3)', opacity: 0 }
    ], { duration: 280, delay: d, easing: 'ease-in', fill: 'forwards' });
    end = Math.max(end, d + 280);
  });

  const power = 1 + Math.min(comboCount - 1, 6) * 0.2;
  groups.forEach(g => {
    burstCells(g.cells, GEM_COLORS[g.type], power * (g.cells.length >= 4 ? 1.5 : 1));
    ringAt(g.cells, GEM_COLORS[g.type], g.cells.length >= 4 ? 1.6 : 1);
  });
  const gen = boardGen;
  blasts.forEach(b => later(blastAt(b), () => gen === boardGen && blastFx(b)));
  made.forEach(m => later(150, () => gen === boardGen && forgeFx(m)));
  if (comboCount >= 3) jolt(Math.min(2 + comboCount, 9));
  return end + 30;
}

/** Runes drop the rows the collapse reports, accelerating, then squash as they land. Returns the longest fall. */
function animateFalls(drops, stagger = { col: 9, row: 0 }) {
  if (!motion()) return 60;
  const pitch = cellVector(0, 0, 1, 0)[1];
  let end = 0;
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const d = drops[r][c];
      if (!d) continue;
      const delay = c * stagger.col + (BOARD_SIZE - 1 - r) * stagger.row;
      const duration = Math.min(560, 190 + 62 * Math.sqrt(d) * 1.6);
      const art = artEl(r, c);
      if (!art) continue;
      art.style.transformOrigin = '50% 90%';
      art.animate([
        { transform: `translateY(${-d * pitch}px)`, easing: 'cubic-bezier(.5,0,.9,.6)' },
        { transform: 'translateY(0) scale(1.12, .84)', offset: 0.74, easing: 'ease-out' },
        { transform: `translateY(${-pitch * 0.08}px) scale(.95, 1.06)`, offset: 0.88 },
        { transform: 'none' }
      ], { duration, delay, fill: 'backwards' });
      end = Math.max(end, delay + duration);
    }
  }
  if (end) later(end * 0.72, () => Sound.land());
  return end + 20;
}

/** A special rune is made: it flares up and takes its mark. */
function forgeFx(m) {
  const cell = cellEl(m.r, m.c);
  if (!cell) return;
  cell.classList.add('special', `sp-${m.kind}`);
  artEl(m.r, m.c)?.animate([
    { transform: 'scale(.5)', filter: 'brightness(3)' },
    { transform: 'scale(1.35)', filter: 'brightness(1.8)', offset: 0.45 },
    { transform: 'none', filter: 'none' }
  ], { duration: 420, easing: 'cubic-bezier(.3,1.5,.5,1)' });
  ringAt([[m.r, m.c]], '#fff6c8', 2.2);
  burstCells([[m.r, m.c]], '#fde68a', 2);
  boardFloat(m.r, m.c, m.kind === 'nova' ? 'NOVA!' : 'SURGE!', GEM_COLORS[m.type]);
  Sound.forge();
}

/** A special rune goes off: a Surge sweeps a beam down its line, a Nova sends out a shockwave. */
function blastFx(b) {
  Sound.blast(b.kind, b.depth);
  jolt(b.kind === 'nova' ? 9 : 6);
  const fx = $('boardFx');
  const frame = $('boardFrame').getBoundingClientRect();
  const box = el => {
    const rc = el.getBoundingClientRect();
    return { x: rc.left - frame.left - $('boardFrame').clientLeft, y: rc.top - frame.top - $('boardFrame').clientTop, w: rc.width, h: rc.height };
  };
  const color = GEM_COLORS[board[b.r][b.c]] ?? '#fde68a';
  if (b.kind === 'nova') {
    const ring = document.createElement('div');
    const at = box(cellEl(b.r, b.c));
    ring.className = 'fx-nova';
    ring.style.cssText = `left:${at.x + at.w / 2}px;top:${at.y + at.h / 2}px;width:${at.w * 3.2}px;height:${at.w * 3.2}px;--c:${color}`;
    fx.appendChild(ring);
    ring.animate([
      { transform: 'translate(-50%, -50%) scale(.1)', opacity: 1 },
      { transform: 'translate(-50%, -50%) scale(1)', opacity: 0.9, offset: 0.55 },
      { transform: 'translate(-50%, -50%) scale(1.25)', opacity: 0 }
    ], { duration: 460, easing: 'ease-out' }).finished.then(() => ring.remove(), () => ring.remove());
  } else {
    const first = box(b.kind === 'row' ? cellEl(b.r, 0) : cellEl(0, b.c));
    const last = box(b.kind === 'row' ? cellEl(b.r, BOARD_SIZE - 1) : cellEl(BOARD_SIZE - 1, b.c));
    const beam = document.createElement('div');
    beam.className = `fx-beam ${b.kind}`;
    beam.style.cssText = `left:${first.x}px;top:${first.y}px;width:${last.x + last.w - first.x}px;height:${last.y + last.h - first.y}px;--c:${color}`;
    fx.appendChild(beam);
    const axis = b.kind === 'row' ? 'X' : 'Y';
    const cross = b.kind === 'row' ? 'Y' : 'X';
    beam.animate([
      { transform: `scale${axis}(0) scale${cross}(.4)`, opacity: 1 },
      { transform: `scale${axis}(1) scale${cross}(1)`, opacity: 1, offset: 0.35 },
      { transform: `scale${axis}(1) scale${cross}(.15)`, opacity: 0 }
    ], { duration: 420, easing: 'ease-out' }).finished.then(() => beam.remove(), () => beam.remove());
  }
  burstCells(b.cells, color, 1.3);
}

/** The cascade meter on the board grows, heats up and shakes with each step past the first. */
function showCombo(n) {
  if (n < 2) return;
  const el = $('comboMeter');
  const tier = Math.min(n, 6);
  el.replaceChildren();
  const big = document.createElement('b');
  big.textContent = `×${n}`;
  const word = document.createElement('span');
  word.textContent = COMBO_WORDS[tier];
  el.append(big, word);
  const grow = 1 + (tier - 2) * 0.14;
  el.style.setProperty('--hue', COMBO_HUES[tier]);
  el.style.setProperty('--grow', grow);
  el.classList.add('show');
  if (motion()) el.animate([
    { transform: `translateX(-50%) scale(${grow * 1.6}) rotate(-6deg)`, opacity: 0.4 },
    { transform: `translateX(-50%) scale(${grow * 0.9}) rotate(2deg)`, opacity: 1, offset: 0.55 },
    { transform: `translateX(-50%) scale(${grow}) rotate(0deg)`, opacity: 1 }
  ], { duration: 320, easing: 'ease-out' });
}

function endCascade() {
  $('comboMeter').classList.remove('show');
  if (comboCount >= 5) {
    // A long cascade pays a little extra gold.
    const bonus = comboCount * (2 + state.stage);
    state.gold += bonus;
    spawnFloatText(`Cascade bonus +${bonus}g`, 'ally', '#fde047');
    Sound.coin();
    updateHUD();
  }
}

/** The board frame shudders (amp in px). */
function jolt(amp) {
  if (!motion()) return;
  const a = amp;
  $('boardFrame').animate([
    { transform: 'none' },
    { transform: `translate(${a}px, ${-a * 0.5}px)` },
    { transform: `translate(${-a * 0.8}px, ${a * 0.4}px)` },
    { transform: `translate(${a * 0.5}px, ${a * 0.3}px)` },
    { transform: `translate(${-a * 0.25}px, 0)` },
    { transform: 'none' }
  ], { duration: 260, easing: 'ease-out' });
}

/** Text that pops up over a cell on the board. */
function boardFloat(r, c, text, color) {
  const cell = cellEl(r, c);
  if (!cell) return;
  const frame = $('boardFrame').getBoundingClientRect();
  const rc = cell.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = 'board-float';
  el.textContent = text;
  el.style.color = color;
  el.style.left = `${rc.left - frame.left + rc.width / 2}px`;
  el.style.top = `${rc.top - frame.top + rc.height * 0.2}px`;
  $('boardFx').appendChild(el);
  later(1000, () => el.remove());
}

/** A glowing orb flies from a match to what it feeds: gold to the purse, everything else at the enemy. */
function flyOrb(cells, type) {
  if (!motion() || document.querySelectorAll('.fx-orb').length > 10) return;
  const target = type === 'gold' ? $('hudGold') : $('enemySprite');
  const to = target.getBoundingClientRect();
  if (!to.width) return;
  let x = 0, y = 0;
  cells.forEach(([r, c]) => {
    const rc = cellEl(r, c).getBoundingClientRect();
    x += rc.left + rc.width / 2;
    y += rc.top + rc.height / 2;
  });
  x /= cells.length;
  y /= cells.length;
  const tx = to.left + to.width / 2, ty = to.top + to.height / 2;
  const mx = (x + tx) / 2 + (Math.random() - 0.5) * 160, my = Math.min(y, ty) - 60;
  const orb = document.createElement('div');
  orb.className = 'fx-orb';
  orb.style.setProperty('--c', GEM_COLORS[type]);
  document.body.appendChild(orb);
  orb.animate([
    { transform: `translate(${x}px, ${y}px) scale(.5)`, opacity: 0 },
    { transform: `translate(${x}px, ${y - 12}px) scale(1.3)`, opacity: 1, offset: 0.15 },
    { transform: `translate(${mx}px, ${my}px) scale(1)`, opacity: 1, offset: 0.55 },
    { transform: `translate(${tx}px, ${ty}px) scale(.5)`, opacity: 0.2 }
  ], { duration: 520, delay: 60, easing: 'ease-in', fill: 'backwards' }).finished.then(() => orb.remove(), () => orb.remove());
}

// ---------- 10. BOARD PARTICLES ----------
let boardParticles = [];
let boardRings = [];
const fxCanvas = document.getElementById('fxCanvas');
const fxCtx = fxCanvas.getContext('2d');

function cellCentre(r, c) {
  const rect = fxCanvas.getBoundingClientRect();
  const cell = cellEl(r, c).getBoundingClientRect();
  return [cell.left + cell.width / 2 - rect.left, cell.top + cell.height / 2 - rect.top, cell.width];
}

/** Sparks and shards burst from each cell, falling under a little gravity. */
function burstCells(cells, color, power = 1) {
  if (!motion() || boardParticles.length > 420) return;
  cells.forEach(([r, c]) => {
    const [cx, cy] = cellCentre(r, c);
    const n = Math.round(7 * power);
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (1.6 + Math.random() * 3.6) * Math.sqrt(power);
      boardParticles.push({
        x: cx, y: cy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 1.2,
        life: 1, decay: 0.028 + Math.random() * 0.02, color: Math.random() < 0.25 ? '#ffffff' : color,
        size: 1.8 + Math.random() * 3.2, shard: Math.random() < 0.4, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4
      });
    }
  });
}

/** A shockwave ring at the middle of some cells. */
function ringAt(cells, color, scale = 1) {
  if (!motion()) return;
  let x = 0, y = 0, w = 0;
  cells.forEach(([r, c]) => { const [cx, cy, cw] = cellCentre(r, c); x += cx; y += cy; w = cw; });
  boardRings.push({ x: x / cells.length, y: y / cells.length, max: w * scale, life: 1, color });
}

function drawBoardFx() {
  fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
  boardRings = boardRings.filter(g => g.life > 0.02);
  boardRings.forEach(g => {
    g.life -= 0.05;
    fxCtx.globalAlpha = g.life;
    fxCtx.strokeStyle = g.color;
    fxCtx.lineWidth = 2 + 5 * g.life;
    fxCtx.beginPath();
    fxCtx.arc(g.x, g.y, g.max * (1.15 - g.life), 0, Math.PI * 2);
    fxCtx.stroke();
  });
  boardParticles = boardParticles.filter(p => p.life > 0.02);
  boardParticles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= 0.97;
    p.vy = p.vy * 0.97 + 0.16;
    p.rot += p.vr;
    p.life -= p.decay;
    fxCtx.globalAlpha = Math.max(0, p.life);
    fxCtx.fillStyle = p.color;
    if (p.shard) {
      fxCtx.save();
      fxCtx.translate(p.x, p.y);
      fxCtx.rotate(p.rot);
      fxCtx.fillRect(-p.size, -p.size * 0.35, p.size * 2, p.size * 0.7);
      fxCtx.restore();
    } else {
      fxCtx.beginPath();
      fxCtx.arc(p.x, p.y, p.size * (0.5 + p.life * 0.5), 0, Math.PI * 2);
      fxCtx.fill();
    }
  });
  fxCtx.globalAlpha = 1;
}

const arenaCanvas = document.getElementById('arenaCanvas');
const arenaCtx = arenaCanvas.getContext('2d');
const motes = Array.from({ length: 28 }, () => ({
  x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.4,
  vy: 0.015 + Math.random() * 0.03, vx: (Math.random() - 0.5) * 0.015,
  color: Math.random() > 0.5 ? '#fde68a' : '#7dd3fc'
}));

function resizeCanvases() {
  const bf = document.getElementById('boardFrame');
  if (bf) { fxCanvas.width = bf.clientWidth; fxCanvas.height = bf.clientHeight; }
  const aw = document.getElementById('arenaWrap');
  if (aw) { arenaCanvas.width = aw.clientWidth; arenaCanvas.height = aw.clientHeight; }
}
const sizeObserver = new ResizeObserver(resizeCanvases);
sizeObserver.observe($('boardFrame'));
sizeObserver.observe($('arenaWrap'));

// ---------- 11. UI RENDERING ----------
function renderCombatants() {
  const entry = getActiveEntry();
  const mon = MONSTERS[entry.id];
  const stats = getMonsterStats(entry);
  allyMaxHp = stats.maxHp;
  if (allyHp > allyMaxHp) allyHp = allyMaxHp;

  const allySprite = document.getElementById('allySprite');
  allySprite.innerHTML = monsterArt(entry.id, entry.evolved, 'ally');
  allySprite.classList.toggle('evolved', entry.evolved);
  document.getElementById('allyName').textContent = `${mon.name} Lv.${entry.level}`;
  const allyElem = document.getElementById('allyElem');
  allyElem.textContent = mon.element.toUpperCase();
  allyElem.className = `elem-badge elem-${mon.element}`;
  document.getElementById('allyHpBar').style.width = `${(allyHp / allyMaxHp) * 100}%`;
  document.getElementById('allyHpText').textContent = `${allyHp} / ${allyMaxHp}`;

  if (enemy) {
    const enemySprite = document.getElementById('enemySprite');
    enemySprite.innerHTML = (enemy.isBoss ? `<div class="boss-crown">👑</div>` : '') + monsterArt(enemy.id, enemy.isBoss, 'enemy');
    document.getElementById('enemyName').textContent = enemy.name;
    const eElem = document.getElementById('enemyElem');
    eElem.textContent = enemy.element.toUpperCase();
    eElem.className = `elem-badge elem-${enemy.element}`;
    document.getElementById('enemyHpBar').style.width = `${(enemy.hp / enemy.maxHp) * 100}%`;
    document.getElementById('enemyHpText').textContent = `${enemy.hp} / ${enemy.maxHp}`;
  }

  document.getElementById('tameChanceTxt').textContent = `${getTameChance()}%`;
  $('btnTame').disabled = !enemy || enemy.hp <= 0 || state.orbs <= 0;
}

function updateHUD() {
  document.getElementById('hudGold').textContent = state.gold.toLocaleString();
  document.getElementById('hudEssence').textContent = state.essence.toLocaleString();
  document.getElementById('hudOrbs').textContent = state.orbs;
  document.getElementById('hudStage').textContent = state.stage;
  document.getElementById('rosterCount').textContent = state.roster.length;

  ['fire', 'water', 'nature', 'arcane'].forEach(k => {
    const val = Math.min(20, state.mana[k] || 0);
    const cap = k.charAt(0).toUpperCase() + k.slice(1);
    document.getElementById(`mana${cap}Txt`).textContent = `${val}/20`;
    document.getElementById(`mana${cap}Bar`).style.width = `${(val / 20) * 100}%`;
  });

  const entry = getActiveEntry();
  const mon = MONSTERS[entry.id];
  const sk = mon.skill;
  const btnSkill = document.getElementById('btnCastSkill');
  document.getElementById('skillNameLabel').textContent = sk.name;
  document.getElementById('skillCostLabel').textContent = `${sk.cost} ${sk.manaType.toUpperCase()} Mana`;
  const ready = (state.mana[sk.manaType] || 0) >= sk.cost;
  btnSkill.disabled = !ready || !enemy || enemy.hp <= 0;
  btnSkill.classList.toggle('ready', ready);

  const autoBtn = document.getElementById('btnAutoMatch');
  autoBtn.textContent = `🤖 Auto-Match: ${state.autoMatch ? 'ON' : 'OFF'}`;
  autoBtn.classList.toggle('active', state.autoMatch);
  autoBtn.setAttribute('aria-pressed', state.autoMatch);

  document.getElementById('btnMute').textContent = state.muted ? '🔇 Muted' : '🔊 Sound';
  $('btnMute').setAttribute('aria-pressed', state.muted);
  $('btnTame').disabled = !enemy || enemy.hp <= 0 || state.orbs <= 0;
}

function renderRoster() {
  const grid = document.getElementById('rosterGrid');
  grid.innerHTML = '';
  state.roster.forEach(entry => {
    const mon = MONSTERS[entry.id];
    const stats = getMonsterStats(entry);
    const isActive = entry.id === state.activeMonsterId;
    const lvlCost = 20 * entry.level;
    const canEvolve = entry.level >= 5 && !entry.evolved;
    const tile = document.createElement('div');
    tile.className = `monster-tile ${isActive ? 'active-mon' : ''}`;
    tile.innerHTML = `
      ${entry.evolved ? `<span class="evo-tag">EVOLVED</span>` : ''}
      <div class="mini-svg">${monsterArt(entry.id, entry.evolved, `roster-${entry.id}`)}</div>
      <div class="m-title">${mon.name}</div>
      <span class="elem-badge elem-${mon.element}">${mon.element}</span>
      <div class="m-stats">Lv.${entry.level} • ATK ${stats.atk} • HP ${stats.maxHp}</div>
      <div class="monster-tile-actions">
        <button class="btn-swap" ${isActive ? 'disabled' : ''}>${isActive ? 'Active' : 'Swap'}</button>
        <button class="btn-lvl">${canEvolve ? '✨ Evolve' : `Lv+ (${lvlCost}✨)`}</button>
      </div>
    `;
    tile.querySelector('.btn-swap').addEventListener('click', () => {
      state.activeMonsterId = entry.id;
      allyHp = getMonsterStats(entry).maxHp;
      Sound.click();
      renderCombatants();
      renderRoster();
      updateHUD();
      saveState();
    });
    tile.querySelector('.btn-lvl').addEventListener('click', () => {
      if (canEvolve) {
        entry.evolved = true;
        Sound.evolve();
        showBanner(`${mon.name.toUpperCase()} EVOLVED!`);
        addLog(`${mon.name} evolved to Stage 2! Huge stat boost unlocked.`);
      } else {
        if (state.essence < lvlCost) return;
        state.essence -= lvlCost;
        entry.level += 1;
        Sound.levelup();
        addLog(`Leveled up ${mon.name} to Lv.${entry.level}!`);
      }
      if (isActive) {
        const newStats = getMonsterStats(entry);
        allyMaxHp = newStats.maxHp;
        allyHp = allyMaxHp;
      }
      renderCombatants();
      renderRoster();
      updateHUD();
      saveState();
    });
    grid.appendChild(tile);
  });
}

function renderUpgrades() {
  const list = [
    { key: 'atk', title: '⚔️ Relic Blades', desc: '+6 ATK to all monsters' },
    { key: 'hp', title: '🛡️ Aegis Heart', desc: '+28 Max HP to all monsters' },
    { key: 'speed', title: '⏱️ Haste Rune', desc: 'Faster auto-attacks' },
    { key: 'gem', title: '💎 Arcane Prism', desc: '+18% Match-3 gem power' }
  ];
  const grid = document.getElementById('upgradesGrid');
  grid.innerHTML = '';
  list.forEach(u => {
    const cost = getUpgradeCost(u.key);
    const card = document.createElement('div');
    card.className = 'upgrade-card';
    card.innerHTML = `
      <h4>${u.title} <span style="color:#fde047; font-size:0.74rem;">Lv.${state.upgrades[u.key]}</span></h4>
      <p>${u.desc}</p>
      <button class="btn-buy" ${state.gold < cost ? 'disabled' : ''}>Upgrade • 🪙 ${cost}</button>
    `;
    card.querySelector('.btn-buy').addEventListener('click', () => {
      if (state.gold < cost) return;
      state.gold -= cost;
      state.upgrades[u.key] += 1;
      Sound.coin();
      renderUpgrades();
      renderCombatants();
      renderRoster();
      updateHUD();
      saveState();
    });
    grid.appendChild(card);
  });
}

function renderLogs() {
  const el = document.getElementById('logList');
  el.replaceChildren(...state.logs.map(line => {
    const item = document.createElement('div');
    item.className = 'log-item';
    item.textContent = line;
    return item;
  }));
}

// ---------- 12. MAIN GAME LOOP ----------
let lastTime = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  if (document.hidden || document.querySelector('dialog[open]')) return;

  // Auto-Attack Timer
  const autoInterval = getAutoInterval();
  autoTimer += dt;
  document.getElementById('autoTimerBar').style.width = `${Math.min(100, (autoTimer / autoInterval) * 100)}%`;
  if (autoTimer >= autoInterval && enemy && enemy.hp > 0) {
    autoTimer = 0;
    const entry = getActiveEntry();
    const { atk } = getMonsterStats(entry);
    const mult = getElementMultiplier(MONSTERS[entry.id].element, enemy.element);
    triggerSpriteAnim('ally', 'lunge-right');
    damageEnemy(atk * mult, mult > 1 ? 'WEAK!' : '', '#fde68a');
    state.gold += 1 + Math.floor(state.stage / 3);
    updateHUD();
    saveState();
  }

  // Enemy Attack Timer
  const enemyInterval = 3.8;
  enemyTimer += dt;
  document.getElementById('enemyTimerBar').style.width = `${Math.min(100, (enemyTimer / enemyInterval) * 100)}%`;
  if (enemyTimer >= enemyInterval && enemy && enemy.hp > 0) {
    enemyTimer = 0;
    triggerSpriteAnim('enemy', 'lunge-left');
    damageAlly(enemy.atk);
  }

  // Auto-Match AI
  if (state.autoMatch && !isBusy) {
    autoMatchTimer += dt;
    if (autoMatchTimer >= 1.1) {
      autoMatchTimer = 0;
      const mv = findValidMove(board);
      if (mv) trySwap(mv.r1, mv.c1, mv.r2, mv.c2);
    }
  }

  // Board sparks, rings and the idle hint
  drawBoardFx();
  if (!isBusy && !state.autoMatch && !hintShown && !drag && now - lastBoardInput > 7000) {
    const mv = findValidMove(board);
    if (mv) {
      cellEl(mv.r1, mv.c1)?.classList.add('hint');
      cellEl(mv.r2, mv.c2)?.classList.add('hint');
      hintShown = true;
    }
  }

  // Render Arena Floating Motes
  arenaCtx.clearRect(0, 0, arenaCanvas.width, arenaCanvas.height);
  if (!reducedMotion.matches) motes.forEach(m => {
    m.y -= m.vy * dt;
    m.x += m.vx * dt;
    if (m.y < -0.05) { m.y = 1.05; m.x = Math.random(); }
    if (m.x < 0 || m.x > 1) m.vx *= -1;
    arenaCtx.fillStyle = m.color;
    arenaCtx.globalAlpha = 0.45;
    arenaCtx.beginPath();
    arenaCtx.arc(m.x * arenaCanvas.width, m.y * arenaCanvas.height, m.r, 0, Math.PI * 2);
    arenaCtx.fill();
  });
  arenaCtx.globalAlpha = 1;

}

// ---------- 13. EVENTS & BOOT ----------
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach(b => {
      const active = b === btn;
      b.classList.toggle('active', active);
      b.setAttribute('aria-pressed', active);
      $(`tab-${b.dataset.tab}`).hidden = !active;
    });
    if (tab === 'upgrades') renderUpgrades();
    if (tab === 'sanctuary') renderRoster();
    if (tab === 'log') renderLogs();
  });
});

$('gemGrid').addEventListener('click', event => {
  // A drag that already swapped also ends in a click on its rune: skip that one (keyboard clicks have detail 0).
  if (event.detail && performance.now() < suppressClickUntil) return;
  const cell = event.target.closest('.gem-cell');
  if (cell) onCellClick(+cell.dataset.r, +cell.dataset.c);
});

// Drag to slide: the rune follows the pointer up to 0.4 of a cell along the stronger axis, and once the pointer is
// 0.42 of a cell away it swaps with the neighbour on that side. A press that never gets that far is a tap.
$('gemGrid').addEventListener('pointerdown', event => {
  noteBoardInput();
  const cell = event.target.closest('.gem-cell');
  if (!cell || isBusy || event.button > 0) return;
  const pitch = cellVector(0, 0, 1, 1);
  drag = {
    r: +cell.dataset.r, c: +cell.dataset.c, x: event.clientX, y: event.clientY, id: event.pointerId,
    px: pitch[0], py: pitch[1], art: cell.firstElementChild
  };
  cell.classList.add('dragging');
  try { cell.setPointerCapture(event.pointerId); } catch { /* synthetic event */ }
});
$('gemGrid').addEventListener('pointermove', event => {
  if (!drag || event.pointerId !== drag.id) return;
  const dx = (event.clientX - drag.x) / drag.px;
  const dy = (event.clientY - drag.y) / drag.py;
  const across = Math.abs(dx) >= Math.abs(dy);
  const pull = Math.max(-0.4, Math.min(0.4, across ? dx : dy));
  if (motion() && drag.art) {
    drag.art.style.transform = across ? `translateX(${pull * drag.px}px)` : `translateY(${pull * drag.py}px)`;
  }
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 0.42) return;
  const r2 = drag.r + (across ? 0 : Math.sign(dy));
  const c2 = drag.c + (across ? Math.sign(dx) : 0);
  if (r2 < 0 || c2 < 0 || r2 >= BOARD_SIZE || c2 >= BOARD_SIZE) return;
  const { r, c, art } = drag;
  drag = null;
  if (art) art.style.transform = '';
  art?.parentElement?.classList.remove('dragging');
  suppressClickUntil = performance.now() + 450;
  if (isBusy) return;
  focusCell = { r: r2, c: c2 };
  trySwap(r, c, r2, c2, motion() ? Math.abs(pull) : 0);
});
const endDrag = event => {
  if (!drag || event.pointerId !== drag.id) return;
  const { art } = drag;
  drag = null;
  art?.parentElement?.classList.remove('dragging');
  if (!art?.style.transform) return;
  const from = art.style.transform;
  art.style.transform = '';
  art.animate([{ transform: from }, { transform: 'none' }], { duration: 140, easing: 'ease-out' });
};
$('gemGrid').addEventListener('pointerup', endDrag);
$('gemGrid').addEventListener('pointercancel', endDrag);

$('gemGrid').addEventListener('keydown', event => {
  noteBoardInput();
  const offsets = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  const offset = offsets[event.key];
  if (!offset) return;
  event.preventDefault();
  const bounded = value => Math.max(0, Math.min(BOARD_SIZE - 1, value));
  const { r, c } = focusCell;
  const grid = $('gemGrid');
  grid.children[r * BOARD_SIZE + c].tabIndex = -1;
  focusCell = { r: bounded(r + offset[0]), c: bounded(c + offset[1]) };
  const next = grid.children[focusCell.r * BOARD_SIZE + focusCell.c];
  next.tabIndex = 0;
  next.focus({ preventScroll: true });
});

document.getElementById('btnCastSkill').addEventListener('click', castSkill);
document.getElementById('btnTame').addEventListener('click', tryTame);
document.getElementById('btnShuffle').addEventListener('click', () => {
  if (isBusy) return;
  Sound.shuffle();
  createBoard();
});
document.getElementById('btnAutoMatch').addEventListener('click', () => {
  state.autoMatch = !state.autoMatch;
  Sound.click();
  updateHUD();
  saveState();
});
document.getElementById('btnMute').addEventListener('click', () => {
  state.muted = !state.muted;
  Sound.muted = state.muted;
  updateHUD();
  saveState();
});
document.getElementById('btnReset').addEventListener('click', () => {
  if (!window.confirm('Reset your sanctuary and start from Stage 1?')) return;
  clearTimeout(boardTimer);
  clearTimeout(spawnTimer);
  state = newProgress();
  canSave = true;
  setBusy(false);
  comboCount = autoTimer = autoMatchTimer = 0;
  boardParticles = [];
  boardRings = [];
  drag = null;
  $('calloutLayer').replaceChildren();
  $('comboMeter').classList.remove('show');
  Sound.muted = state.muted;
  allyHp = getMonsterStats(getActiveEntry()).maxHp;
  spawnEnemy();
  createBoard();
  renderRoster();
  renderUpgrades();
  renderLogs();
  updateHUD();
  saveState();
  if (canSave) saveNotice('');
  showBanner('SAVE RESET');
});

$('version').textContent = `· v${VERSION}`;
const cloud = setupCloudSave({
  game: 'game-184', keys: SAVE_KEY, version: VERSION, flush: saveState, poll: true,
  summary: save => `Stage ${save.stage} · ${save.gold} gold`
});
document.querySelector('[data-act="cloud"]').addEventListener('click', () => cloud.open());
document.addEventListener('visibilitychange', () => { lastTime = performance.now(); });
for (const event of ['pointerdown', 'keydown']) {
  window.addEventListener(event, () => Sound.init(), { capture: true });
}

// Boot
installArt();
Sound.muted = state.muted;
allyHp = getMonsterStats(getActiveEntry()).maxHp;
resizeCanvases();
spawnEnemy();
createBoard();
renderRoster();
renderUpgrades();
renderLogs();
updateHUD();
requestAnimationFrame(loop);
