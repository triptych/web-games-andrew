// quests.js — daily and weekly quests, the seven-day gift calendar, and the clock they run on.
// Pure data in, pure data out: ui.js shows it, main.js feeds it events.

import { hashSeed, makeRng } from './sim.js';
import { GEMS } from './levels.js';

const pad = (n) => String(n).padStart(2, '0');
export const dayKeyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** "Today". `?date=2026-12-01` overrides it so the quest rollover can be tested. */
export function now() {
  try {
    const q = new URLSearchParams(location.search).get('date');
    if (q && /^\d{4}-\d{2}-\d{2}$/.test(q)) {
      const [y, m, d] = q.split('-').map(Number);
      return new Date(y, m - 1, d, 12, 0, 0);
    }
  } catch { /* no location */ }
  return new Date();
}
export const today = () => dayKeyOf(now());

/** Monday of the week containing `d`. */
export function weekKeyOf(d) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const back = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - back);
  return dayKeyOf(x);
}
export const thisWeek = () => weekKeyOf(now());

export function yesterdayKey() {
  const d = now();
  d.setDate(d.getDate() - 1);
  return dayKeyOf(d);
}

export function timeToReset(kind) {
  const real = new Date();
  const end = new Date(real.getFullYear(), real.getMonth(), real.getDate());
  end.setDate(end.getDate() + (kind === 'daily' ? 1 : (8 - real.getDay()) % 7 || 7));
  const ms = Math.max(0, end - real);
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
  if (h >= 48) return `${Math.floor(h / 24)}d ${h % 24}h`;
  return h >= 1 ? `${h}h ${m}m` : `${m}m`;
}

// ---- definitions. `stat` is what a game reports; `mode` 'sum' adds up, 'max' keeps the best single value.
const g = (t) => GEMS[t].plural;
const DAILY = [
  { id: 'clear', stat: 'cleared', mode: 'sum', tiers: [90, 140, 200], text: (n) => `Clear ${n} gems`, gems: [14, 18, 24] },
  { id: 'color', stat: 'color', mode: 'sum', tiers: [26, 36, 48], text: (n, x) => `Clear ${n} ${g(x)}`, gems: [16, 20, 26], pickColor: true },
  { id: 'special', stat: 'created', mode: 'sum', tiers: [2, 3, 5], text: (n) => `Forge ${n} special gems`, gems: [16, 20, 28] },
  { id: 'cascade', stat: 'cascade', mode: 'max', tiers: [3, 4, 5], text: (n) => `Chain a ${n}× cascade`, gems: [16, 22, 30] },
  { id: 'win', stat: 'wins', mode: 'sum', tiers: [1, 2, 3], text: (n) => (n === 1 ? 'Win a level' : `Win ${n} levels`), gems: [14, 20, 28] },
  { id: 'score', stat: 'score', mode: 'max', tiers: [7000, 10000, 14000], text: (n) => `Score ${n.toLocaleString()} in a single level`, gems: [18, 24, 32] },
  { id: 'combo', stat: 'combos', mode: 'sum', tiers: [1, 2, 3], text: (n) => (n === 1 ? 'Swap two special gems together' : `Swap special gems together ${n} times`), gems: [18, 24, 30] },
  { id: 'ice', stat: 'ice', mode: 'sum', tiers: [8, 14, 20], text: (n) => `Melt ${n} ice tiles`, gems: [14, 20, 26] },
  { id: 'crates', stat: 'rocks', mode: 'sum', tiers: [4, 7, 10], text: (n) => `Smash ${n} crates`, gems: [14, 20, 26] },
  { id: 'daily', stat: 'dailyRun', mode: 'sum', tiers: [1, 1, 1], text: () => 'Play today’s Daily Run', gems: [20, 20, 20] },
];
const WEEKLY = [
  { id: 'wwin', stat: 'wins', mode: 'sum', tiers: [6, 9, 12], text: (n) => `Win ${n} levels`, gems: [60, 80, 100] },
  { id: 'wstars', stat: 'starsEarned', mode: 'sum', tiers: [8, 12, 16], text: (n) => `Earn ${n} stars`, gems: [60, 80, 100] },
  { id: 'wspecial', stat: 'created', mode: 'sum', tiers: [18, 26, 34], text: (n) => `Forge ${n} special gems`, gems: [60, 80, 100] },
  { id: 'wclear', stat: 'cleared', mode: 'sum', tiers: [900, 1300, 1700], text: (n) => `Clear ${n.toLocaleString()} gems`, gems: [60, 80, 100] },
  { id: 'wdays', stat: 'daysPlayed', mode: 'sum', tiers: [3, 4, 5], text: (n) => `Play on ${n} different days`, gems: [60, 80, 100] },
  { id: 'wboss', stat: 'bosses', mode: 'sum', tiers: [1, 1, 2], text: (n) => (n === 1 ? 'Beat a boss level' : `Beat ${n} boss levels`), gems: [70, 90, 110] },
  { id: 'wscore', stat: 'score', mode: 'max', tiers: [12000, 16000, 20000], text: (n) => `Score ${n.toLocaleString()} in a single level`, gems: [60, 80, 100] },
  { id: 'wcombo', stat: 'combos', mode: 'sum', tiers: [4, 7, 10], text: (n) => `Swap special gems together ${n} times`, gems: [60, 80, 100] },
];
const BOOST = ['hammer', 'shuffle', 'plus5', 'prism'];

// The first level that makes each quest possible, so nobody is asked to melt ice before they have met any.
const NEEDS = { ice: 4, crates: 13, combo: 3, special: 3, wspecial: 3, wboss: 12, wcombo: 3 };
const FIRST_LEVEL_WITH_COLOR = [1, 1, 1, 1, 3, 9];   // ruby..topaz from the start, amethyst from level 3, sunstone from level 9

/** The furthest level a player has reached. */
export function reached(sv) {
  let n = 1;
  for (const k of Object.keys(sv.stars)) n = Math.max(n, Number(k) + 1);
  return n;
}

function pickQuests(pool, count, seed, tierBias, hi = 99) {
  const rng = makeRng(seed);
  const bag = pool.filter((d) => (NEEDS[d.id] || 0) <= hi);
  const out = [];
  for (let i = 0; i < count && bag.length; i++) {
    const def = bag.splice(rng.int(bag.length), 1)[0];
    const tier = Math.min(2, Math.max(0, tierBias(i) + (rng() < 0.3 ? 1 : 0)));
    const colors = [0, 1, 2, 3, 4, 5].filter((t) => FIRST_LEVEL_WITH_COLOR[t] <= hi);
    const color = def.pickColor ? colors[rng.int(colors.length)] : undefined;
    out.push({
      id: def.id, stat: def.stat, mode: def.mode, color,
      target: def.tiers[tier], text: def.text(def.tiers[tier], color),
      gems: def.gems[tier], booster: tier === 2 || def.gems[0] >= 60 ? BOOST[rng.int(4)] : null,
      progress: 0, claimed: false,
    });
  }
  return out;
}

/** Make sure the saved quests belong to today and this week; roll them over if not. Returns true when anything changed. */
export function ensureQuests(sv) {
  const q = sv.quests;
  let changed = false;
  const day = today(), week = thisWeek();
  if (q.dayKey !== day) {
    q.dayKey = day;
    q.daily = pickQuests(DAILY, 3, hashSeed('d' + day), (i) => i, reached(sv));
    q.chestClaimed = false;
    changed = true;
  }
  if (q.weekKey !== week) {
    q.weekKey = week;
    q.weekly = pickQuests(WEEKLY, 3, hashSeed('w' + week), (i) => i, reached(sv));
    changed = true;
  }
  return changed;
}

/** Feed a batch of stats from a level (or a single event). Returns the quests that just became complete. */
export function record(sv, stats) {
  const done = [];
  for (const list of [sv.quests.daily, sv.quests.weekly]) {
    for (const quest of list) {
      if (quest.claimed || quest.progress >= quest.target) continue;
      let v = stats[quest.stat];
      if (quest.stat === 'color') v = stats.colors?.[quest.color] || 0;
      if (!v) continue;
      quest.progress = quest.mode === 'max' ? Math.max(quest.progress, v) : quest.progress + v;
      if (quest.progress >= quest.target) { quest.progress = quest.target; done.push(quest); }
    }
  }
  return done;
}

export const claimable = (sv) => [...sv.quests.daily, ...sv.quests.weekly].filter((q) => !q.claimed && q.progress >= q.target).length
  + (chestReady(sv) ? 1 : 0);
export const chestReady = (sv) => !sv.quests.chestClaimed && sv.quests.daily.length > 0 && sv.quests.daily.every((q) => q.claimed);

export function claim(sv, quest) {
  if (quest.claimed || quest.progress < quest.target) return null;
  quest.claimed = true;
  sv.gems += quest.gems;
  if (quest.booster) sv.boosters[quest.booster] = (sv.boosters[quest.booster] || 0) + 1;
  return { gems: quest.gems, booster: quest.booster };
}

export function claimChest(sv) {
  if (!chestReady(sv)) return null;
  sv.quests.chestClaimed = true;
  const b = BOOST[hashSeed('chest' + sv.quests.dayKey) % 4];
  sv.gems += 25;
  sv.boosters[b] += 1;
  return { gems: 25, booster: b };
}

// ---- seven-day gifts
export const GIFTS = [
  { gems: 15 }, { booster: 'hammer' }, { gems: 25 }, { booster: 'shuffle' }, { gems: 35 }, { booster: 'prism' }, { gems: 60, booster: 'plus5' },
];

/** On launch: advance or restart the streak for a new day. Returns true when a gift is waiting. */
export function touchStreak(sv) {
  const s = sv.streak, day = today();
  if (s.last === day) return !s.claimed;
  s.day = s.last === yesterdayKey() ? (s.day % 7) + 1 : 1;
  s.last = day;
  s.claimed = false;
  return true;
}

export function claimGift(sv) {
  const s = sv.streak;
  if (s.claimed || !s.day) return null;
  s.claimed = true;
  const gift = GIFTS[s.day - 1];
  if (gift.gems) sv.gems += gift.gems;
  if (gift.booster) sv.boosters[gift.booster] = (sv.boosters[gift.booster] || 0) + 1;
  return gift;
}

/** Turn a finished board's stats into quest events. */
export function statsFromBoard(st, extra = {}) {
  const c = st.stats;
  return {
    cleared: c.cleared.reduce((a, b) => a + b, 0),
    colors: c.cleared.slice(),
    created: c.created.h + c.created.v + c.created.bomb + c.created.rainbow,
    cascade: c.maxCascade, combos: c.combos, ice: c.iceBroken, rocks: c.rocksBroken, score: st.score,
    ...extra,
  };
}

/**
 * What a board added since an earlier statsFromBoard() of the same board: running totals are subtracted, best-of
 * values (the longest cascade, the score) stay as they are, since quests keep the best of those anyway.
 */
export function statsSince(now, before) {
  const out = { ...now };
  for (const k of ['cleared', 'created', 'combos', 'ice', 'rocks']) out[k] = Math.max(0, (now[k] || 0) - (before[k] || 0));
  out.colors = (now.colors || []).map((v, i) => Math.max(0, v - (before.colors?.[i] || 0)));
  return out;
}
