import { SAVE_KEY } from './config.js';
import { MONSTERS } from './data.js';

const whole = (value, min = 0, max = Infinity) => Number.isInteger(value) && value >= min && value <= max;

export function newProgress() {
  return {
    gold: 50, essence: 30, orbs: 3, stage: 1,
    mana: { fire: 0, water: 0, nature: 0, arcane: 0 },
    roster: [{ id: 'ignis', level: 1, evolved: false }],
    activeMonsterId: 'ignis',
    upgrades: { atk: 0, hp: 0, speed: 0, gem: 0 },
    autoMatch: false, muted: false,
    logs: ['Welcome to Aether Tamer! Match runes or let your monster idle-battle.']
  };
}

export function readProgress() {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw === null) return null;
  const data = JSON.parse(raw);
  if (data?.v !== undefined && data.v !== 1) throw new Error('Unsupported save version.');
  if (!data || !whole(data.stage, 1) || !['gold', 'essence', 'orbs'].every(key => whole(data[key])) ||
      !Array.isArray(data.roster) || !data.roster.length || data.roster.length > Object.keys(MONSTERS).length ||
      !data.roster.every(entry => entry && Object.hasOwn(MONSTERS, entry.id) && whole(entry.level, 1) && typeof entry.evolved === 'boolean') ||
      new Set(data.roster.map(entry => entry.id)).size !== data.roster.length ||
      !data.roster.some(entry => entry.id === data.activeMonsterId)) {
    throw new Error('Invalid sanctuary progress.');
  }
  const result = newProgress();
  for (const key of ['gold', 'essence', 'orbs', 'stage', 'roster', 'activeMonsterId']) result[key] = data[key];
  for (const key of Object.keys(result.mana)) {
    if (whole(data.mana?.[key], 0, 20)) result.mana[key] = data.mana[key];
  }
  for (const key of Object.keys(result.upgrades)) {
    if (whole(data.upgrades?.[key])) result.upgrades[key] = data.upgrades[key];
  }
  result.autoMatch = data.autoMatch === true;
  result.muted = data.muted === true;
  if (Array.isArray(data.logs)) result.logs = data.logs.filter(line => typeof line === 'string').slice(0, 25);
  return result;
}

export function writeProgress(state) {
  localStorage.setItem(SAVE_KEY, JSON.stringify({ ...state, v: 1 }));
}
