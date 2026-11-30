// save.js — progress, inventory, quests and settings, in one guarded localStorage key.
// Every read and write is wrapped: with storage blocked the game still plays, it just can't remember.

const KEY = 'gemcore.save.v2';
const LEGACY_BEST = 'gemcore.best';

export const START_BOOSTERS = { hammer: 2, shuffle: 2, plus5: 1, prism: 1 };

function fresh() {
  return {
    v: 2,
    gems: 50,                       // soft currency
    stars: {},                      // levelId -> 1..3
    best: {},                       // levelId -> best score
    boosters: { ...START_BOOSTERS },
    daily: { date: '', best: 0, plays: 0 },
    quests: { dayKey: '', weekKey: '', daily: [], weekly: [], chestClaimed: false },
    streak: { last: '', day: 0, claimed: true },
    settings: { music: 0.7, sfx: 0.9, voice: true, reduce: false, hints: true, muted: false },
    totals: { levels: 0, gems: 0, specials: 0, plays: 0, bestCascade: 0, lastDay: '' },
    seen: {},                       // one-time hints and intros
    legacyBest: 0,
    level: 1,                       // furthest level open, and total stars: plain numbers for Jewel in Pocket Garden to read
    starTotal: 0,
  };
}

let memory = null;
let storageOk = true;

function merge(base, over) {
  if (!over || typeof over !== 'object') return base;
  for (const k of Object.keys(base)) {
    if (!(k in over)) continue;
    const b = base[k], o = over[k];
    if (b && typeof b === 'object' && !Array.isArray(b)) base[k] = merge(b, o);
    else if (typeof o === typeof b || Array.isArray(b) === Array.isArray(o)) base[k] = o;
  }
  return base;
}

export function load() {
  if (memory) return memory;
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { storageOk = false; }
  const s = fresh();
  if (raw) {
    try { merge(s, JSON.parse(raw)); } catch { /* corrupt save: start over */ }
  } else {
    try { s.legacyBest = Number(localStorage.getItem(LEGACY_BEST) || 0) || 0; } catch { /* blocked */ }
  }
  memory = s;
  return s;
}

let pending = 0;
export function save() {
  if (!memory) return;
  clearTimeout(pending);
  pending = setTimeout(flush, 120);
}

export function flush() {
  clearTimeout(pending);
  if (!memory || !storageOk) return;
  memory.level = highestUnlocked(memory);
  memory.starTotal = totalStars(memory);
  try { localStorage.setItem(KEY, JSON.stringify(memory)); } catch { storageOk = false; }
}

export function canPersist() { return storageOk; }

export function reset() {
  memory = fresh();
  try { localStorage.removeItem(KEY); } catch { /* blocked */ }
  return memory;
}

export function totalStars(s = load()) { return Object.values(s.stars).reduce((a, b) => a + b, 0); }
export function highestUnlocked(s = load()) {
  let n = 1;
  while (s.stars[n]) n++;
  return n;
}
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
}
