import { setupCloudSave } from '../../lib/core/cloud-ui.js';
import { makeRng } from '../../lib/core/rng.js';
import { VERSION, SAVE_KEY, BOARD_SIZE } from './config.js';
import { MONSTERS, MONSTER_KEYS, GEM_COLORS } from './data.js';
import { Sound } from './audio.js';
import { newProgress, readProgress, writeProgress } from './save.js';
import { installArt, monsterArt, runeArt } from './view/art.js';
import { collapse, createPlayableBoard, findMatches, findValidMove, swap } from './sim/board.js';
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
let isBusy = false;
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
function createBoard() {
  board = createPlayableBoard(rng);
  selectedCell = null;
  $('turnStatus').textContent = 'Match 4+ for a bonus!';
  renderBoard();
}

function renderBoard() {
  const grid = $('gemGrid');
  const restoreFocus = grid.contains(document.activeElement);
  grid.replaceChildren();
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'gem-cell';
      cell.dataset.r = r;
      cell.dataset.c = c;
      const selected = selectedCell?.r === r && selectedCell?.c === c;
      cell.classList.toggle('selected', selected);
      cell.setAttribute('aria-pressed', selected);
      cell.setAttribute('aria-label', `${board[r][c]} rune, row ${r + 1}, column ${c + 1}`);
      cell.tabIndex = focusCell.r === r && focusCell.c === c ? 0 : -1;
      cell.innerHTML = runeArt(board[r][c], `rune-${r}-${c}`);
      grid.appendChild(cell);
    }
  }
  if (restoreFocus) grid.querySelector('[tabindex="0"]').focus({ preventScroll: true });
}

function onCellClick(r, c) {
  if (isBusy) return;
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

function trySwap(r1, c1, r2, c2) {
  isBusy = true;
  selectedCell = null;
  swap(board, r1, c1, r2, c2);
  Sound.swap();
  renderBoard();

  const matches = findMatches(board);
  if (matches.groups.length === 0) {
    // Revert invalid swap
    boardTimer = setTimeout(() => {
      swap(board, r1, c1, r2, c2);
      renderBoard();
      isBusy = false;
    }, 160);
  } else {
    comboCount = 0;
    resolveMatches();
  }
}

function resolveMatches() {
  const { matchedSet, groups } = findMatches(board);
  if (groups.length === 0) {
    if (!findValidMove(board)) {
      showBanner('RESHUFFLING!');
      createBoard();
    }
    isBusy = false;
    return;
  }

  comboCount++;
  Sound.match(comboCount);

  let extraTurn = false;
  const entry = getActiveEntry();
  const mon = MONSTERS[entry.id];
  const { atk } = getMonsterStats(entry);
  const gemMult = getGemMultiplier() * (1 + (comboCount - 1) * 0.25);

  groups.forEach(g => {
    if (g.cells.length >= 4) extraTurn = true;
    spawnBoardParticles(g.cells, GEM_COLORS[g.type]);

    if (g.type === 'gold') {
      const coins = Math.round(g.cells.length * (4 + state.stage) * gemMult);
      state.gold += coins;
      Sound.coin();
      spawnFloatText(`+${coins}g`, 'ally', '#fde047');
    } else if (g.type === 'skull') {
      triggerSpriteAnim('ally', 'lunge-right');
      damageEnemy(atk * (g.cells.length / 2.2) * gemMult, comboCount > 1 ? `x${comboCount}` : '', '#f8fafc', g.cells.length >= 4);
    } else {
      // Elemental mana + bolt
      state.mana[g.type] = Math.min(20, (state.mana[g.type] || 0) + g.cells.length);
      const elemBonus = g.type === mon.element ? 1.35 : 1.0;
      const weakMult = getElementMultiplier(g.type, enemy.element);
      const dmg = atk * 0.55 * g.cells.length * elemBonus * weakMult * gemMult;
      damageEnemy(dmg, weakMult > 1 ? 'WEAK!' : '', GEM_COLORS[g.type], g.cells.length >= 4);
    }
  });

  if (extraTurn) {
    showBanner('EXTRA TURN! ✨');
    document.getElementById('turnStatus').textContent = '✨ 4+ Match Bonus!';
  } else if (comboCount >= 2) {
    showBanner(`COMBO x${comboCount}!`);
  }

  // Highlight matched cells
  matchedSet.forEach(key => {
    const [r, c] = key.split(',').map(Number);
    const cell = document.querySelector(`.gem-cell[data-r="${r}"][data-c="${c}"]`);
    if (cell) cell.classList.add('matched');
  });

  updateHUD();
  saveState();

  boardTimer = setTimeout(() => {
    collapse(board, matchedSet, rng);
    renderBoard();
    boardTimer = setTimeout(resolveMatches, 190);
  }, 240);
}

let boardParticles = [];
const fxCanvas = document.getElementById('fxCanvas');
const fxCtx = fxCanvas.getContext('2d');

function spawnBoardParticles(cells, color) {
  if (reducedMotion.matches) return;
  const rect = fxCanvas.getBoundingClientRect();
  cells.forEach(([r, c]) => {
    const cell = $('gemGrid').children[r * BOARD_SIZE + c].getBoundingClientRect();
    const cx = cell.left + cell.width / 2 - rect.left;
    const cy = cell.top + cell.height / 2 - rect.top;
    for (let i = 0; i < 6; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.4 + Math.random() * 3.2;
      boardParticles.push({
        x: cx, y: cy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        life: 1, color, size: 2.5 + Math.random() * 3
      });
    }
  });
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

  // Render Board Particles
  fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
  boardParticles = boardParticles.filter(p => p.life > 0.02);
  boardParticles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    p.life -= 0.04;
    fxCtx.globalAlpha = Math.max(0, p.life);
    fxCtx.fillStyle = p.color;
    fxCtx.beginPath();
    fxCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    fxCtx.fill();
  });
  fxCtx.globalAlpha = 1;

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
  const cell = event.target.closest('.gem-cell');
  if (cell) onCellClick(+cell.dataset.r, +cell.dataset.c);
});
$('gemGrid').addEventListener('keydown', event => {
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
  isBusy = false;
  comboCount = autoTimer = autoMatchTimer = 0;
  boardParticles = [];
  $('calloutLayer').replaceChildren();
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
