import { MONSTERS } from '../data.js';

export function getElementMultiplier(atkElem, defElem) {
  if (atkElem === 'fire' && defElem === 'nature') return 1.5;
  if (atkElem === 'nature' && defElem === 'water') return 1.5;
  if (atkElem === 'water' && defElem === 'fire') return 1.5;
  if (atkElem === 'lightning' && defElem === 'water') return 1.5;
  if ((atkElem === 'light' && defElem === 'shadow') || (atkElem === 'shadow' && defElem === 'light')) return 1.5;
  return 1.0;
}

// ---------- 6. STAT CALCULATIONS ----------
export function getActiveEntry(state) {
  return state.roster.find(r => r.id === state.activeMonsterId) || state.roster[0];
}

export function getMonsterStats(state, entry) {
  const base = MONSTERS[entry.id];
  const evoMult = entry.evolved ? 1.45 : 1.0;
  const lvlMult = 1 + (entry.level - 1) * 0.22;
  const maxHp = Math.round((base.baseHp * lvlMult * evoMult) + state.upgrades.hp * 28);
  const atk = Math.round((base.baseAtk * lvlMult * evoMult) + state.upgrades.atk * 6);
  return { maxHp, atk };
}

export function getAutoInterval(state) {
  return Math.max(1.2, 3.6 - state.upgrades.speed * 0.35);
}

export function getGemMultiplier(state) {
  return 1 + state.upgrades.gem * 0.18;
}

export function getUpgradeCost(state, key) {
  const lvl = state.upgrades[key];
  const bases = { atk: 25, hp: 25, speed: 40, gem: 35 };
  return Math.round(bases[key] * Math.pow(1.48, lvl));
}
