// Guns, rockets, explosions, damage both ways, and what falls out of things.

import { MECH, SCALE, ALERT } from '../config.js';
import { ENEMIES, ELITES } from './data/enemies.js';
import { ITEMS, ITEM_IDS, POWERUPS, POWER_IDS } from './data/items.js';
import { WEAPONS, WARHEADS } from './data/weapons.js';
import { emit, angDiff, objsNear, curGun, gunStats, streakMult, clamp, alerted } from './state.js';
import { solidAt, SOLID, los } from './nav.js';
import { note } from './quests.js';
import { weightedItem } from '../../../lib/core/rng.js';

const TAU = Math.PI * 2;

// ------------------------------------------------------------------ damage to xenos
export function multNow(G) {
    const m = G.m, p = (k) => G.R.perks[k] || 0;
    let k = 1;
    if (m.pow.quad > 0) k *= 2;
    if (p('hoard')) k *= 1 + 0.03 * p('hoard') * G.R.hold.length;
    if (m.quickT > 0) k *= 1 + 0.45 * p('quick');
    if (m.buff.gland) k *= 1.2;
    if (p('steady') && m.still > 0.5) k *= 1 + 0.25 * p('steady');
    return k;
}
/** o: { x, y (where it came from), src: 'gun'|'boom'|'dash'|'barrel'|'pal'|'burn'|'shock', knock, burn, freeze, crit } */
export function hurtFoe(G, f, dmg, o = {}) {
    if (f.dead) return false;
    const E = ENEMIES[f.k], p = (k) => G.R.perks[k] || 0;
    if (f.k === 'choir' && !f.lit) { if (o.src !== 'burn') emit(G, 'immune', { x: f.x, y: f.y }); return false; }
    if (f.spawnT > 0) return false;
    if (E.boss && f.st === 'sleep') { G.bossCall = 1; if (Math.hypot(G.m.x - f.x, G.m.y - f.y) > 24) return false; }      // the first hit starts the fight
    let d = dmg * G.S.all, crit = false;
    if (f.mark > 0 && o.src !== 'pal') d *= 1.25;
    if (o.src === 'gun' || o.src === 'pal') {
        if (p('opener') && f.hp >= f.max * 0.999) d *= 1 + 0.45 * p('opener');
        if (o.src === 'gun' && G.S.crit && G.rng() < G.S.crit) { d *= 3; crit = true; }
        if (o.src === 'gun' && p('frost') && G.rng() < 0.09 * p('frost')) f.frz = Math.max(f.frz || 0, E.boss ? 0.3 : 1);
        if (o.src === 'gun' && p('wildfire') && G.rng() < 0.12 * p('wildfire')) { f.burn = 2.5; f.burnD = Math.max(f.burnD || 0, 9 * SCALE.hp(G.L.deck) ** 0.7); }
        if (o.src === 'pal' && p('uplink')) f.mark = 2;
    }
    if (f.frz > 0) d *= 1.4;
    if (f.guard > 0) d *= 0.4;
    let block = false;
    if (E.armor && !o.noarm && o.x !== undefined && o.src !== 'burn' && !(f.stun > 0) && !(f.frz > 0)) {
        const from = Math.atan2(o.y - f.y, o.x - f.x);
        if (Math.abs(angDiff(f.a, from)) < 1.05) { d *= 1 - E.armor; block = true; }
    }
    const main = f.main ? G.foes.find((q) => q.id === f.main) : f;
    if (!main) return false;
    // at set points a boss closes up, cannot be hurt for a few seconds, and does the worst thing it knows
    if (E.boss) {
        if (main.shell > 0) { if (o.src !== 'burn') emit(G, 'immune', { x: f.x, y: f.y }); return false; }
        const gate = (E.gates || [])[main.phase || 0]; if (gate && !main.court && main.hp - d < main.max * gate) { d = Math.max(0, main.hp - main.max * gate); main.phase = (main.phase || 0) + 1; main.shell = E.shell; }
    }
    main.hp -= d; f.flash = 0.12;
    if (o.knock && !E.boss) { const kx = f.x - (o.x ?? f.x), ky = f.y - (o.y ?? f.y), l = Math.hypot(kx, ky) || 1, k = o.knock / (f.r * 2.2); f.kx = (f.kx || 0) + (kx / l) * k; f.ky = (f.ky || 0) + (ky / l) * k; }
    if (o.burn && f.k !== 'slagmaw') { f.burn = Math.max(f.burn || 0, 2.5); f.burnD = Math.max(f.burnD || 0, o.burn); }
    if (o.freeze) f.frz = Math.max(f.frz || 0, E.boss ? o.freeze * 0.2 : o.freeze);
    if (o.stun && !E.boss) f.stun = Math.max(f.stun || 0, o.stun);
    if (o.rivet) { f.riv = (f.riv || 0) + 1; f.rivD = d; if (o.rivet === 1 && f.riv % 4 === 0) f.stun = Math.max(f.stun || 0, E.boss ? 0.35 : 1.5); if (o.rivet === 2) f.cook = 1; }
    if (f.st === 'sleep' && !E.boss) wake(G, f);
    if (f.k === 'stalker') f.vis = 1.6;
    if (o.src !== 'burn' || G.rng() < 0.12) emit(G, 'hit', { x: f.x, y: f.y, r: f.r, n: Math.round(d), crit, block, src: o.src, k: f.k });
    if (main.hp <= 0) {
        const over = -main.hp; killFoe(G, main, o);
        if (p('follow') && o.src !== 'follow' && over > 4) { const q = nearFoes(G, f.x, f.y, 7, 1)[0]; if (q) { emit(G, 'arc', { pts: [[f.x, f.y], [q.x, q.y]], col: 0xffd27a }); hurtFoe(G, q, over / G.S.all, { x: f.x, y: f.y, src: 'follow', knock: 3 }); } }
        return true;
    }
    return false;
}

/** Awake or not, the n nearest xenos to a point that can be hurt. */
export function nearFoes(G, x, y, r, n) {
    return G.foes.filter((f) => !f.dead && !(f.spawnT > 0) && !(f.k === 'choir' && !f.lit) && !(ENEMIES[f.k].boss && f.st === 'sleep') && Math.hypot(f.x - x, f.y - y) < r + f.r && los(G, x, y, f.x, f.y)).sort((a, b) => (a.x - x) ** 2 + (a.y - y) ** 2 - (b.x - x) ** 2 - (b.y - y) ** 2).slice(0, n);
}

export function wake(G, f, quiet) {
    if (f.st !== 'sleep') return;
    f.st = 'hunt'; f.cd = 0.3 + G.rng() * 0.6;
    emit(G, 'wake', { x: f.x, y: f.y, k: f.k });
    if (!quiet) for (const q of G.foes) if (q.st === 'sleep' && q.room === f.room && q.k !== 'nest' && !ENEMIES[q.k].boss && Math.hypot(q.x - f.x, q.y - f.y) < 10) wake(G, q, true);
}

export function killFoe(G, f, o = {}) {
    if (f.dead) return;
    const E = ENEMIES[f.k], R = G.R, m = G.m, p = (k) => R.perks[k] || 0;
    f.dead = true;
    emit(G, 'kill', { x: f.x, y: f.y, k: f.k, r: f.r, elite: f.elite, src: o.src, boss: !!E.boss });
    note(G, 'kill', 1, f.k);
    if (!G.P.codex[f.k]) { G.P.codex[f.k] = 0; note(G, 'codex'); emit(G, 'codex', { k: f.k }); }
    G.P.codex[f.k]++;
    if (o.src === 'dash') { note(G, 'dashkill'); if (p('crusher')) m.bat = Math.min(G.S.bat, m.bat + 7 * p('crusher')); }
    if (o.src === 'boom' || o.src === 'barrel') note(G, 'boomkill');
    if (f.elite) note(G, 'elite');
    const hp = SCALE.hp(G.L.deck);
    if (p('shatter') && f.frz > 0) { emit(G, 'shards', { x: f.x, y: f.y, r: 3.6 }); for (const q of G.foes) if (q !== f && !q.dead && Math.hypot(q.x - f.x, q.y - f.y) < 3.6 + q.r) hurtFoe(G, q, 26 * p('shatter') * hp ** 0.85, { x: f.x, y: f.y, src: 'shard', knock: 3, freeze: 0.9 }); }
    if (p('wildfire') && f.burn > 0) { const r = 3 + p('wildfire'); emit(G, 'flare', { x: f.x, y: f.y, r }); for (const q of G.foes) if (q !== f && !q.dead && !(q.burn > 1) && Math.hypot(q.x - f.x, q.y - f.y) < r) { q.burn = 2.5; q.burnD = Math.max(q.burnD || 0, f.burnD || 0, 9 * hp ** 0.7); if (q.st === 'sleep') wake(G, q); } }
    if (f.cook) G.fuses.push({ x: f.x, y: f.y, t: 0.1, r: 2.2 + Math.min(1.4, 0.15 * f.riv), dmg: (f.rivD || 10) * Math.min(6, f.riv) * 0.5, src: 'chain' });
    if (p('leech')) { R.leech = (R.leech || 0) + 1; if (R.leech % 12 === 0) heal(G, 4 * p('leech')); }
    // what it leaves
    const lean = f.pack || f.brood ? 0.4 : 1;
    const v = E.scrip * SCALE.scrip(G.L.deck) * (f.elite ? 3 : 1) * lean * (f.triple ? 3 : 1);
    if (v >= 1 || G.rng() < v) scatter(G, f.x, f.y, 'scrip', v);
    const r = G.rng(), luck = 1 + 0.4 * p('lucky');
    if (lean === 1 && !E.boss) {
        if (r < 0.1 * luck) drop(G, f.x, f.y, 'ammo', 24); else if (r < 0.16 * luck) drop(G, f.x, f.y, 'cell', 14); else if (r < 0.185 * luck) drop(G, f.x, f.y, 'hull', 8);
        if (G.rng() < 0.012 * E.cost * luck) drop(G, f.x, f.y, 'item', 1, { id: G.rng.pick(G.L.deck >= 3 ? ['gland', 'claw', 'egg', 'jelly'] : ['gland', 'claw', 'gland']) });
    }
    if (f.elite && lean === 1) { if (G.rng() < 0.4) drop(G, f.x, f.y, 'power', 1, { id: G.rng.pick(POWER_IDS) }); else drop(G, f.x, f.y, 'item', 1, { id: rollItem(G) }); }
    if (f.warden) drop(G, f.x, f.y, 'key', 1, { key: 4 });
    if (f.k === 'nest') { drop(G, f.x, f.y, 'core', 1); note(G, 'nest'); if (f.job) G.L.objective.done++; emit(G, 'nestdead', { x: f.x, y: f.y, job: f.job }); for (let i = 0; i < 2; i++) drop(G, f.x, f.y, i ? 'cell' : 'ammo', i ? 25 : 50); }
    if (f.alpha) { G.L.objective.done++; note(G, 'alpha'); drop(G, f.x, f.y, 'core', 1); drop(G, f.x, f.y, 'hull', 18); emit(G, 'alphadead', { x: f.x, y: f.y, k: f.k }); }
    if (p('volatile') && o.src !== 'chain' && G.rng() < 0.15 * p('volatile')) G.fuses.push({ x: f.x, y: f.y, t: 0.12, r: 2.1, dmg: 26 * SCALE.hp(G.L.deck), src: 'chain' });
    if (f.elite === 'volatile' || f.elite2 === 'volatile') G.fuses.push({ x: f.x, y: f.y, t: 0.55, r: 2.6, dmg: 40, src: 'foe', warn: 1 });
    if (f.k === 'bloater') G.fuses.push({ x: f.x, y: f.y, t: 0.05, r: E.blast, dmg: 34 * SCALE.hp(G.L.deck) * 0.7, src: 'bloat' });
    if (E.boss && !f.court) bossDown(G, f);
}
function bossDown(G, f) {
    const E = ENEMIES[f.k], d = G.L.deck;
    for (const q of G.foes) if (q !== f && !q.dead && (q.main === f.id || q.brood || q.k === 'pod')) { q.dead = true; emit(G, 'kill', { x: q.x, y: q.y, k: q.k, r: q.r }); }
    G.bolts.length = 0; G.zones = G.zones.filter((z) => !z.foe);
    G.L.objective.done = 1; G.bossId = 0;
    for (let i = 0; i < 4; i++) drop(G, f.x, f.y, 'item', 1, { id: i ? rollItem(G, 1.6) : 'jelly' });
    for (let i = 0; i < 4 + d / 3; i++) drop(G, f.x, f.y, 'core', 1);
    drop(G, f.x, f.y, 'hull', 40); drop(G, f.x, f.y, 'rocket', 3); drop(G, f.x, f.y, 'ammo', 80);
    note(G, 'boss', 1, f.k);
    G.P.bosses = Math.max(G.P.bosses, Math.min(4, d / 3));
    emit(G, 'bossdead', { k: f.k, name: E.name, x: f.x, y: f.y });
}

// ------------------------------------------------------------------ damage to Dolly
export const heal = (G, n) => { const m = G.m, was = m.hull; m.hull = Math.min(G.S.hull, m.hull + n); const g = Math.round(m.hull - was); if (g > 0) emit(G, 'heal', { x: m.x, y: m.y, n: g }); return g; };
export function hurtMech(G, dmg, o = {}) {
    const m = G.m, p = (k) => G.R.perks[k] || 0;
    if (G.phase !== 'deck' || G.R.over || m.inv > 0 || m.pow.ward > 0 || (m.dashT > 0 && !o.always)) return false;
    if (G.god) { G.godHurt = (G.godHurt || 0) + dmg; m.inv = MECH.invuln; return false; }
    let d = dmg * (G.P.assist || 1) * (1 + ALERT.dmg * (G.R.alert || 0));
    if (o.boom) d *= 1 - 0.3 * Math.min(2, p('demo'));
    if (p('gilded')) d *= 1 - Math.min(0.3, G.R.scrip / 4000);
    m.shieldT = G.S.shieldDelay; m.hitT = 0;
    if (!o.dot) m.inv = MECH.invuln;
    const s = Math.min(m.shield, d); m.shield -= s; d -= s;
    if (s > 0 && m.shield <= 0) {
        emit(G, 'shieldbreak', { x: m.x, y: m.y });
        if (p('reactive')) for (let i = 0; i < 5; i++) { const a = m.aim + (i - 2) * 0.7; G.rockets.push({ x: m.x, y: m.y, vx: Math.cos(a) * 17, vy: Math.sin(a) * 17, t: 0, life: 1.4, dmg: 30 * p('reactive') * SCALE.hp(G.L.deck) ** 0.6, r: 1.8, wh: 'swarm', seek: 7, freeze: 0, cluster: 0, mini: 1, d: 0 }); }
    }
    if (d > 0) {
        m.hull -= d; G.R.deckStat.lost = (G.R.deckStat.lost || 0) + d;
        if (m.hull < G.S.hull * 0.27 && !m.hot) { m.hot = 1; emit(G, 'bark', { id: 'lowhull' }); }
    }
    emit(G, 'hurt', { x: m.x, y: m.y, n: Math.round(s + d), hull: d > 0, from: o.x !== undefined ? Math.atan2(o.y - m.y, o.x - m.x) : null, by: o.by });
    if (p('thorns') && !o.dot) { emit(G, 'thorns', { x: m.x, y: m.y }); for (const f of G.foes) if (!f.dead && Math.hypot(f.x - m.x, f.y - m.y) < 3.4 + f.r) hurtFoe(G, f, 30 * p('thorns') * SCALE.hp(G.L.deck) * 0.6, { src: 'shock', x: m.x, y: m.y, knock: 5 }); }
    if (m.hull <= 0) {
        if (m.plush) { m.plush--; m.hull = 25; m.inv = 1.8; note(G, 'plush'); emit(G, 'saved', { by: 'plush' }); clearAround(G); }
        else if (G.R.phoenix) { G.R.phoenix = 0; m.hull = G.S.hull / 2; m.shield = G.S.shield; m.inv = 2; emit(G, 'saved', { by: 'phoenix' }); clearAround(G); }
        else { m.hull = 0; G.R.over = { by: o.by || 'something', deck: G.L.deck }; emit(G, 'mechdown', { x: m.x, y: m.y, by: o.by }); }
    }
    return true;
}
function clearAround(G) { const m = G.m; for (const f of G.foes) if (!f.dead && Math.hypot(f.x - m.x, f.y - m.y) < 7) { f.stun = 1.4; const a = Math.atan2(f.y - m.y, f.x - m.x); f.kx = Math.cos(a) * 12; f.ky = Math.sin(a) * 12; } G.bolts.length = 0; }

// ------------------------------------------------------------------ explosions
/** src: rocket | mine | barrel | chain | bloat | foe | charge */
export function explode(G, x, y, r, dmg, src, o = {}) {
    emit(G, 'boom', { x, y, r, src, color: o.color });
    let n = 0, fam = 0;
    const mult = src === 'foe' ? 0.6 : G.S.boom;
    if (src !== 'foe' || o.all) for (const f of G.foes) {
        if (f.dead) continue;
        const d = Math.hypot(f.x - x, f.y - y) - f.r; if (d > r || !los(G, x, y, f.x, f.y)) continue;
        const k = 1 - 0.45 * clamp(d / r, 0, 1);
        if (hurtFoe(G, f, dmg * k * mult, { x, y, src: src === 'barrel' ? 'barrel' : 'boom', knock: 9, freeze: o.freeze })) { n++; fam++; }
    }
    if (n) note(G, 'multi', n, null, 'max');
    const pk = (k) => G.R.perks[k] || 0;
    if (pk('jumper') && src !== 'foe') for (const f of nearFoes(G, x, y, r + 5, 3)) { emit(G, 'arc', { pts: [[x, y], [f.x, f.y]] }); hurtFoe(G, f, 16 * pk('jumper') * SCALE.hp(G.L.deck) ** 0.8, { x, y, src: 'shock', stun: 0.25 }); }
    if (src === 'barrel' && pk('dividend') && G.m.rk < G.S.rk) { G.m.rk++; emit(G, 'pickup', { k: 'rocket', x, y, n: 1 }); }
    if (src === 'bloat' && fam) note(G, 'bloatmulti', fam, null, 'max');
    // barrels, bloaters and other people's bombs hurt Dolly; her own rockets do not
    if (['barrel', 'bloat', 'foe'].includes(src) && !(src === 'barrel' && pk('powder'))) {
        const m = G.m, d = Math.hypot(m.x - x, m.y - y) - 0.6;
        if (d < r && los(G, x, y, m.x, m.y)) hurtMech(G, (src === 'foe' ? dmg : src === 'bloat' ? ENEMIES.bloater.dmg : 17) * SCALE.dmg(G.L.deck) * (1 - 0.4 * clamp(d / r, 0, 1)), { x, y, boom: 1, by: src === 'barrel' ? 'an exploding crate' : src === 'bloat' ? 'Bloater' : o.by });
    }
    objsNear(G, x, y, Math.min(4, r + 0.8), (o2) => { if (SOLID[o2.k] && Math.hypot(o2.x - x, o2.y - y) < r + 0.5) hitObj(G, o2, 60, true); });
    if (src !== 'foe' && src !== 'bloat') for (const d of G.L.doors) if (d.lock === 9 && !d.unlocked) {
        const dx = d.v ? d.x + 0.5 : d.x + 1.5, dy = d.v ? d.y + 1.5 : d.y + 0.5;
        if (Math.hypot(dx - x, dy - y) < r + 1.2) breakWall(G, d);
    }
}
export function breakWall(G, d) { d.unlocked = true; d.on = true; d.broken = true; d.seal = false; G.doorV++; note(G, 'secret'); emit(G, 'wallbreak', { id: d.id, x: d.v ? d.x + 0.5 : d.x + 1.5, y: d.v ? d.y + 1.5 : d.y + 0.5 }); }

/** Shots and blasts against crates, barrels and tanks. */
export function hitObj(G, o, dmg, boom) {
    if (o.dead) return false;
    if (o.k === 'crate') { o.hp = (o.hp ?? 16) - dmg; if (o.hp > 0) { emit(G, 'clang', { x: o.x, y: o.y }); return true; } o.dead = true; note(G, 'crate'); emit(G, 'crate', { x: o.x, y: o.y }); crateLoot(G, o); if (G.R.perks.powder) G.fuses.push({ x: o.x, y: o.y, t: 0.12, r: 2.5, dmg: 42 * SCALE.hp(G.L.deck) ** 0.8, src: 'powder' }); return true; }
    if (o.k === 'barrel') { if (o.lit) return true; o.lit = true; const t = boom ? 0.16 : 0.45; emit(G, 'fuse', { x: o.x, y: o.y, r: 3.1, T: t, id: o.id }); G.fuses.push({ x: o.x, y: o.y, t, r: 3.1, dmg: 62 * SCALE.hp(G.L.deck) ** 0.85, src: 'barrel', obj: o.id }); return true; }
    if (o.k === 'tank') { o.hp = (o.hp ?? 26) - dmg; if (o.hp > 0) { emit(G, 'clang', { x: o.x, y: o.y, glass: 1 }); return true; } breakTank(G, o); return true; }
    return true;
}
export function breakTank(G, o) {
    if (o.dead) return; o.dead = true; emit(G, 'tank', { x: o.x, y: o.y, live: o.live });
    if (o.live) spawnFoe(G, 'lurker', o.x, o.y, { room: o.room, awake: 1 }); else if (G.rng() < 0.5) scatter(G, o.x, o.y, 'scrip', 5 * SCALE.scrip(G.L.deck));
}

// ------------------------------------------------------------------ loot
export function drop(G, x, y, k, n = 1, extra = {}) {
    const a = G.rng() * TAU, s = 1.5 + G.rng() * 2.5;
    let px = x, py = y; if (solidAt(G, px, py)) { px = G.m.x; py = G.m.y; }
    G.drops.push({ i: G.nid++, k, n, x: px, y: py, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: 0, ...extra });
}
export function scatter(G, x, y, k, v) {
    v = Math.max(1, Math.round(v)); const c = Math.min(5, Math.ceil(v / 6)); let left = v;
    for (let i = 0; i < c; i++) { const n = i === c - 1 ? left : Math.round(v / c); left -= n; if (n > 0) drop(G, x, y, k, n); }
}
export function rollItem(G, rare = 1) {
    const d = G.L.deck, k = rare + 0.35 * (G.R.perks.lucky || 0);
    return weightedItem(G.rng, ITEM_IDS.filter((id) => ITEMS[id].w > 0 && ITEMS[id].min <= d), (id) => ITEMS[id].w ** (1 / k));
}
function crateLoot(G, o) {
    const m = G.m, S = G.S, r = G.rng(), luck = 0.12 * (G.R.perks.lucky || 0);
    // a crate leans toward what the mech is short of
    const w = { scrip: 34, ammo: 22 + 26 * (1 - m.ammo / S.ammo), cell: 11 + 12 * (1 - m.bat / S.bat), hull: 5 + 9 * (1 - m.hull / S.hull), rocket: 6 + 7 * (1 - m.rk / S.rk), item: 7 * (1 + luck * 4), power: 2.4 * (1 + luck * 4), none: 13 * (1 - luck * 3) };
    let tot = 0; for (const k in w) tot += w[k];
    let q = r * tot, pick = 'none'; for (const k in w) { q -= w[k]; if (q < 0) { pick = k; break; } }
    if (pick === 'scrip') scatter(G, o.x, o.y, 'scrip', (4 + G.rng() * 7) * SCALE.scrip(G.L.deck));
    else if (pick === 'item') drop(G, o.x, o.y, 'item', 1, { id: rollItem(G) });
    else if (pick === 'power') drop(G, o.x, o.y, 'power', 1, { id: G.rng.pick(POWER_IDS) });
    else if (pick !== 'none') drop(G, o.x, o.y, pick, { ammo: 40, cell: 22, hull: 12, rocket: 1 }[pick]);
}

export function spawnFoe(G, k, x, y, o = {}) {
    const E = ENEMIES[k], d = Math.max(1, G.L.deck);
    const f = { id: G.nid++, k, x, y, vx: 0, vy: 0, a: G.rng() * TAU, r: E.r, hp: 0, max: 0, st: o.awake ? 'hunt' : 'sleep', cd: 0.5 + G.rng(), t: 0, room: o.room ?? -1 };
    for (const q of ['pack', 'brood', 'warden', 'job', 'main', 'lit', 'triple', 'alpha', 'court']) if (o[q]) f[q] = o[q];
    let hp = E.hp * (E.boss ? 1 + Math.max(0, d - 12) * 0.12 : SCALE.hp(d));
    hp *= 1 + ALERT.hp * (G.R.alert || 0);
    if (!E.boss && alerted(G, 5)) hp *= 1.25;
    if (o.elite) { f.elite = o.elite; hp *= ELITES[o.elite].hp; f.r *= 1.18; if (alerted(G, 9)) { const L = Object.keys(ELITES); f.elite2 = L[(L.indexOf(o.elite) + 1 + Math.floor(G.rng() * 3)) % 4]; hp *= 1 + (ELITES[f.elite2].hp - 1) * 0.5; } }
    if (o.alpha) { hp = 260 * SCALE.hp(d); f.r *= 1.22; }
    if (o.court) hp *= 0.6 * d / 3;
    if (o.warden) hp *= 1.4;
    f.hp = f.max = hp;
    if (o.rise) f.spawnT = o.rise;
    G.foes.push(f); return f;
}

// ------------------------------------------------------------------ Dolly's guns
const free = (G) => G.m.pow.magnet > 0;
export function fireGun(G, dt) {
    const m = G.m, g = curGun(G), w = gunStats(G, g), rng = G.rng;
    let rate = w.rate; if (g.id === 'autocannon' && w.sig === 2) rate *= 1 + 0.6 * (m.spin || 0); if (m.quickT > 0) rate *= 1.25; if (m.pow.haste > 0) rate *= 1.4; if (m.buff.coil > 0) rate *= 1.75;
    let dmg = w.dmg * multNow(G), dry = false;
    if (!free(G)) {
        if (w.use === 'ammo') { if (m.ammo < w.cost) dry = true; else m.ammo -= w.cost; }
        else if (m.bat < w.cost) dry = true; else m.bat -= w.cost;
    }
    if (!G.R.gunsUsed[g.id]) { G.R.gunsUsed[g.id] = 1; if (!G.P.stat['gun:' + g.id]) { G.P.stat['gun:' + g.id] = 1; note(G, 'gunsused'); } }
    const ox = m.x + Math.cos(m.aim) * 0.9 - Math.sin(m.aim) * 0.55, oy = m.y + Math.sin(m.aim) * 0.9 + Math.cos(m.aim) * 0.55;
    // the muzzle sits to the right of the middle; aim it back at the point being aimed at
    const reach = clamp(m.aimD || 8, 2.5, 18), ax = m.x + Math.cos(m.aim) * reach, ay = m.y + Math.sin(m.aim) * reach;
    const mx = solidAt(G, ox, oy) ? m.x : ox, my = solidAt(G, ox, oy) ? m.y : oy, aim = Math.atan2(ay - my, ax - mx);
    const wob = m.buff.whisky > 0 ? 0.09 : 0;
    m.shots++; m.fireT += 1 / rate; const charged = g.id === 'rail' && w.sig === 2 && m.idle > 1.5; m.idle = 0; if (charged) dmg *= 2.5;
    if (dry) {          // reserve slugs: weak, slow and never run out, so no deck can become unwinnable
        m.fireT = 1 / 3.4;
        shot(G, mx, my, aim + (rng() - 0.5) * 0.08, { sp: 30, dmg: 7 * G.S.dmg * SCALE.hp(G.L.deck) ** 0.5 * multNow(G), life: 0.5, knock: 1, col: 0xc8c8c8, k: 'slug' });
        emit(G, 'shoot', { x: mx, y: my, a: aim, k: 'slug', dry: 1 });
        if (!m.dry) { m.dry = 1; emit(G, 'bark', { id: 'dry' }); }
        return;
    }
    m.dry = 0;
    emit(G, 'shoot', { x: mx, y: my, a: aim, k: g.id });
    if (w.kind === 'bolt') {
        const one = (mul, side) => { for (let i = 0; i < w.pellets; i++) shot(G, mx, my, aim + side + (g.id === 'saw' && w.pellets > 1 ? (i - 0.5) * 0.34 : 0) + (rng() - 0.5) * w.spread * 2 + (rng() - 0.5) * wob * 2, { sp: w.speed * (w.pellets > 2 ? 0.85 + rng() * 0.3 : 1), dmg: dmg * mul, life: w.range / w.speed, pierce: w.pierce, knock: w.knock, col: w.color, k: g.id, burst: g.id === 'autocannon' && w.sig === 1 && m.shots % 5 === 0, prism: g.id === 'pulse' && w.sig === 1, focus: g.id === 'pulse' && w.sig === 2, r: w.r, burn: w.burn ? w.burn * (1 + 0.2 * g.dmg) * SCALE.hp(G.L.deck) ** 0.5 : 0, bounce: w.bounce + (G.R.perks.ricochet || 0), home: g.id === 'saw' && w.sig === 2, rivet: g.id === 'riveter' ? w.sig || 3 : 0 }); };
        one(1, 0);
        if (g.id === 'scattergun' && w.sig === 1) m.tap = 0.13;
    } else if (w.kind === 'flame') {
        shot(G, mx, my, aim + (rng() - 0.5) * w.spread * 2, { sp: w.speed * (0.85 + rng() * 0.3), dmg, life: w.range / w.speed, pierce: 99, knock: w.knock, col: w.color, k: 'flamer', r: 0.35, grow: 1.5, burn: w.burn * (1 + 0.2 * g.dmg) * SCALE.hp(G.L.deck) ** 0.5, slag: w.sig === 1 && m.shots % 7 === 0, noarm: w.noarm });
    } else if (w.kind === 'arc') {
        let x = mx, y = my, from = null; const done = [], pts = [[mx, my]], jumps = w.chains + (w.sig === 1 ? 2 : 0);
        for (let j = 0; j <= jumps; j++) {
            let best = null, bs = 1e9;
            for (const f of G.foes) {
                if (f.dead || done.includes(f.id) || f.spawnT > 0) continue;
                const d = Math.hypot(f.x - x, f.y - y) - f.r; if (d > (j ? 5 : w.range)) continue;
                const off = j ? 0 : Math.abs(angDiff(aim, Math.atan2(f.y - y, f.x - x)));
                if (off > 0.62 || !los(G, x, y, f.x, f.y)) continue;
                const s = d + off * 6; if (s < bs) { bs = s; best = f; }
            }
            if (!best) break;
            done.push(best.id); pts.push([best.x, best.y]); from = best; x = best.x; y = best.y;
            hurtFoe(G, best, dmg * 0.86 ** j, { x: m.x, y: m.y, src: 'gun', knock: w.knock, stun: w.sig === 1 ? 0.18 : 0 });
        }
        if (from && w.sig === 2 && m.shots % 6 === 0) { const q = G.foes.find((f) => f.id === done[0]) || from; explode(G, q.x, q.y, 2.5, dmg * 2.2, 'strike', { color: 0xb8ccff }); }
        if (!from) { const L = 4.5; let d = 0; while (d < L && !solidAt(G, mx + Math.cos(aim) * d, my + Math.sin(aim) * d)) d += 0.25; pts.push([mx + Math.cos(aim) * d, my + Math.sin(aim) * d]); objsNear(G, pts[1][0], pts[1][1], 1.5, (o) => { if (['crate', 'barrel', 'tank'].includes(o.k) && Math.hypot(o.x - pts[1][0], o.y - pts[1][1]) < 1.6) { hitObj(G, o, dmg); return false; } }); }
        emit(G, 'arc', { pts });
    } else {
        // rail: everything along the line at once
        const c = Math.cos(aim), s = Math.sin(aim); let d = 0; while (d < w.range && !solidAt(G, mx + c * d, my + s * d)) d += 0.2;
        const hit = [];
        for (const f of G.foes) { if (f.dead || f.spawnT > 0) continue; const px = f.x - mx, py = f.y - my, t = px * c + py * s; if (t > 0 && t < d + f.r && Math.abs(px * s - py * c) < f.r + (charged ? 0.6 : 0.25)) hit.push([t, f]); }
        hit.sort((a, b) => a[0] - b[0]).forEach(([, f], i) => hurtFoe(G, f, dmg * (w.sig === 1 ? 1 + 0.25 * i : 1), { x: mx, y: my, src: 'gun', knock: w.knock * (charged ? 2 : 1), noarm: 1 }));
        for (const o of G.L.objs) if (!o.dead && ['crate', 'barrel', 'tank'].includes(o.k)) { const px = o.x - mx, py = o.y - my, t = px * c + py * s; if (t > 0 && t < d && Math.abs(px * s - py * c) < 0.7) hitObj(G, o, dmg); }
        emit(G, 'rail', { x: mx, y: my, x2: mx + c * d, y2: my + s * d, big: charged ? 1 : 0 });
        m.vx -= c * 5; m.vy -= s * 5;
    }
}
export function doubleTap(G) {
    const m = G.m, g = curGun(G); if (g.id !== 'scattergun') return;
    const w = gunStats(G, g), dmg = w.dmg * multNow(G) * 0.33;
    emit(G, 'shoot', { x: m.x, y: m.y, a: m.aim, k: 'scattergun' });
    for (let i = 0; i < w.pellets; i++) shot(G, m.x + Math.cos(m.aim) * 0.9, m.y + Math.sin(m.aim) * 0.9, m.aim + (G.rng() - 0.5) * w.spread * 2, { sp: w.speed, dmg, life: w.range / w.speed, pierce: 0, knock: w.knock, col: w.color, k: g.id });
}
export function shot(G, x, y, a, o) {
    if (G.shots.length > 220) return;
    G.shots.push({ x, y, vx: Math.cos(a) * o.sp, vy: Math.sin(a) * o.sp, dmg: o.dmg, life: o.life, t: 0, pierce: o.pierce || 0, knock: o.knock || 0, col: o.col, k: o.k, r: o.r || 0.12, grow: o.grow || 0, burn: o.burn || 0, hit: [], src: o.src || 'gun', ...(o.burst ? { burst: 1 } : {}), ...(o.prism ? { prism: 1 } : {}), ...(o.slag ? { slag: 1 } : {}), ...(o.focus ? { focus: 1 } : {}), ...(o.bounce ? { bounce: o.bounce } : {}), ...(o.home ? { home: 1 } : {}), ...(o.rivet ? { rivet: o.rivet } : {}), ...(o.noarm ? { noarm: 1 } : {}) });
}

export function fireRocket(G) {
    const m = G.m, R = G.R, w = WARHEADS[R.wh], S = G.S;
    if (m.rkT > 0) return;
    const freeShot = free(G) || G.rng() < 0.25 * (R.perks.rocketeer || 0);
    if (m.rk < 1 && !freeShot) { if (!m.noRk) emit(G, 'norocket', {}); m.noRk = 1; m.rkT = 0.3; return; }
    m.noRk = 0; if (!freeShot) m.rk--;
    m.rkT = S.rkCd; note(G, 'rocket');
    const k = (m.buff.reactor > 0 ? 2 : 1) * (m.pow.quad > 0 ? 2 : 1); if (m.buff.reactor > 0) m.buff.reactor--;
    const ox = m.x - Math.cos(m.aim) * 0.1 + Math.sin(m.aim) * 0.6, oy = m.y - Math.sin(m.aim) * 0.1 - Math.cos(m.aim) * 0.6;
    const x = solidAt(G, ox, oy) ? m.x : ox, y = solidAt(G, ox, oy) ? m.y : oy;
    const tx = m.x + Math.cos(m.aim) * Math.max(3, m.aimD || 9), ty = m.y + Math.sin(m.aim) * Math.max(3, m.aimD || 9), a = Math.atan2(ty - y, tx - x);
    for (let i = 0; i < w.count; i++) {
        const aa = a + (w.count > 1 ? (i - 1.5) * 0.28 : 0);
        G.rockets.push({ x, y, vx: Math.cos(aa) * w.speed, vy: Math.sin(aa) * w.speed, t: 0, life: 24 / w.speed, dmg: w.dmg * S.rkDmg * SCALE.hp(G.L.deck) ** 0.35 * k, r: w.blast * S.blast, wh: R.wh, seek: w.seek || 0, freeze: w.freeze || 0, cluster: (w.cluster || 0) + 3 * (R.perks.bomblets || 0), d: 0 });
    }
    emit(G, 'rocket', { x, y, a, wh: R.wh });
}

export function stepShots(G, dt) {
    const L = G.L;
    for (const s of G.shots) {
        s.t += dt; s.life -= dt; s.r += s.grow * dt;
        const n = Math.max(1, Math.ceil(Math.hypot(s.vx, s.vy) * dt / 0.32));
        for (let i = 0; i < n && s.life > 0; i++) {
            s.x += s.vx * dt / n; s.y += s.vy * dt / n;
            if (s.bounce > 0 && solidAt(G, s.x, s.y)) {
                const px = s.x - s.vx * dt / n, py = s.y - s.vy * dt / n; if (solidAt(G, s.x, py)) s.vx = -s.vx; if (solidAt(G, px, s.y)) s.vy = -s.vy;
                s.x = px; s.y = py; s.bounce--; s.dmg *= 1 + 0.25 * (G.R.perks.ricochet || 0); s.hit = s.hit.slice(-1); emit(G, 'spark', { x: px, y: py, k: s.k });
                if (s.home) { const q = nearFoes(G, px, py, 11, 1)[0]; if (q) { const a = Math.atan2(q.y - py, q.x - px), v = Math.hypot(s.vx, s.vy); s.vx = Math.cos(a) * v; s.vy = Math.sin(a) * v; } }
                continue;
            }
            if (solidAt(G, s.x, s.y)) { emit(G, 'spark', { x: s.x - s.vx * 0.01, y: s.y - s.vy * 0.01, k: s.k }); if (s.burst) miniBurst(G, s); s.life = 0; break; }
            let stop = false;
            objsNear(G, s.x, s.y, 1.1, (o) => {
                if (!SOLID[o.k] || (o.k === 'chest' && o.used)) return;
                if (Math.hypot(o.x - s.x, o.y - s.y) > SOLID[o.k] + s.r * 0.6 || s.hit.includes(-o.id)) return;
                s.hit.push(-o.id);
                if (['crate', 'barrel', 'tank'].includes(o.k)) { hitObj(G, o, s.dmg); if (s.k !== 'flamer' && s.k !== 'saw') stop = true; } else if (s.k !== 'flamer') { stop = true; emit(G, 'spark', { x: s.x, y: s.y, k: s.k }); }
                return false;
            });
            if (stop) { s.life = 0; break; }
            for (const f of G.foes) {
                if (f.dead || f.spawnT > 0) continue;
                const dx = f.x - s.x, dy = f.y - s.y, rr = f.r + s.r + 0.08;
                if (dx * dx + dy * dy > rr * rr || s.hit.includes(f.id)) continue;
                s.hit.push(f.id);
                let d = s.dmg; if (s.focus) { const m = G.m; if (m.foc === f.id) m.focN = Math.min(10, m.focN + 1); else { m.foc = f.id; m.focN = 0; } d *= 1 + 0.09 * m.focN; }
                hurtFoe(G, f, d, { x: s.x - s.vx, y: s.y - s.vy, src: s.src, knock: s.knock, burn: s.burn, rivet: s.rivet, noarm: s.noarm });
                if (s.burst) miniBurst(G, s);
                if (s.prism) { const a = Math.atan2(s.vy, s.vx); for (const da of [-0.7, 0.7]) { shot(G, s.x, s.y, a + da, { sp: 40, dmg: s.dmg * 0.4, life: 0.18, col: s.col, k: 'pulse' }); G.shots[G.shots.length - 1].hit.push(f.id); } }
                if (s.pierce-- <= 0) { s.life = 0; break; }
            }
        }
        if (s.slag && s.life <= 0) G.zones.push({ k: 'fire', x: s.x - s.vx * 0.05, y: s.y - s.vy * 0.05, r: 1.3, t: 0, T: 2.6, dmg: s.burn * 2.4 });
    }
    G.shots = G.shots.filter((s) => s.life > 0);
    for (const r of G.rockets) {
        r.t += dt; const sp = Math.hypot(r.vx, r.vy);
        if (r.seek && r.t > 0.12) {
            let best = null, bd = 81;
            for (const f of G.foes) if (!f.dead && f.st !== 'sleep' && !(f.spawnT > 0) && !(f.k === 'choir' && !f.lit)) { const d = (f.x - r.x) ** 2 + (f.y - r.y) ** 2; if (d < bd && Math.abs(angDiff(Math.atan2(r.vy, r.vx), Math.atan2(f.y - r.y, f.x - r.x))) < 1.9) { bd = d; best = f; } }
            if (best) { const a = Math.atan2(r.vy, r.vx), b = a + clamp(angDiff(a, Math.atan2(best.y - r.y, best.x - r.x)), -r.seek * dt, r.seek * dt); r.vx = Math.cos(b) * sp; r.vy = Math.sin(b) * sp; }
        }
        let bang = r.t > r.life;
        const n = Math.ceil(sp * dt / 0.3);
        for (let i = 0; i < n && !bang; i++) {
            const px = r.x, py = r.y; r.x += r.vx * dt / n; r.y += r.vy * dt / n;
            if (solidAt(G, r.x, r.y)) { r.x = px; r.y = py; bang = true; }
            else if (G.foes.some((f) => !f.dead && !(f.spawnT > 0) && Math.hypot(f.x - r.x, f.y - r.y) < f.r + 0.25)) bang = true;
            else objsNear(G, r.x, r.y, 1.1, (o) => { if (SOLID[o.k] && !(o.k === 'chest' && o.used) && Math.hypot(o.x - r.x, o.y - r.y) < SOLID[o.k] + 0.1) { bang = true; return false; } });
        }
        if (bang) {
            r.done = true; explode(G, r.x, r.y, r.r, r.dmg, 'rocket', { freeze: r.freeze, color: WARHEADS[r.wh].color });
            for (let i = 0; i < r.cluster; i++) { const a = (i / r.cluster) * TAU + r.t, d = 1.6 + G.rng() * 1.2; let x = r.x + Math.cos(a) * d, y = r.y + Math.sin(a) * d; if (solidAt(G, x, y)) { x = r.x; y = r.y; } G.fuses.push({ x, y, t: 0.35 + i * 0.07, r: r.r * 0.75, dmg: r.dmg * 0.45, src: 'rocket', warn: 1 }); }
        }
    }
    G.rockets = G.rockets.filter((r) => !r.done);
    for (const f of G.fuses) if ((f.t -= dt) <= 0) {
        f.done = true;
        if (f.obj) { const o = L.objs.find((q) => q.id === f.obj); if (o) o.dead = true; }
        explode(G, f.x, f.y, f.r, f.dmg, f.src, { by: f.by || 'an explosion' });
    }
    G.fuses = G.fuses.filter((f) => !f.done);
}
function miniBurst(G, s) { emit(G, 'boom', { x: s.x, y: s.y, r: 1.1, src: 'tracer' }); for (const f of G.foes) if (!f.dead && !s.hit.includes(f.id) && Math.hypot(f.x - s.x, f.y - s.y) < 1.5 + f.r) hurtFoe(G, f, s.dmg * 0.7, { x: s.x, y: s.y, src: 'gun' }); }

/** Xeno projectiles. */
export function bolt(G, x, y, a, sp, dmg, o = {}) { if (G.bolts.length < 260) G.bolts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, dmg, life: o.life || 3, r: o.r || 0.26, k: o.k || 'acid', by: o.by || '', t: 0, ...(o.pool ? { pool: o.pool } : {}) }); }
export function stepBolts(G, dt) {
    const m = G.m, slow = m.buff.watch > 0 ? 0.5 : 1;
    for (const b of G.bolts) {
        b.t += dt; b.life -= dt; b.x += b.vx * dt * slow; b.y += b.vy * dt * slow;
        if (solidAt(G, b.x, b.y)) { b.life = 0; emit(G, 'splat', { x: b.x, y: b.y, k: b.k }); continue; }
        let gone = false;
        objsNear(G, b.x, b.y, 1.1, (o) => { if (SOLID[o.k] && !(o.k === 'chest' && o.used) && Math.hypot(o.x - b.x, o.y - b.y) < SOLID[o.k]) { gone = true; if (o.k === 'crate' || o.k === 'barrel') hitObj(G, o, 8); return false; } });
        if (gone) { b.life = 0; emit(G, 'splat', { x: b.x, y: b.y, k: b.k }); continue; }
        if (Math.hypot(b.x - m.x, b.y - m.y) < MECH.radius * 0.82 + b.r) { if (m.dashT > 0) { if (G.R.perks.backhand) { const q = nearFoes(G, b.x, b.y, 14, 1)[0], a = q ? Math.atan2(q.y - b.y, q.x - b.x) : Math.atan2(-b.vy, -b.vx); shot(G, b.x, b.y, a, { sp: 24, dmg: b.dmg * 4 * SCALE.hp(G.L.deck) ** 0.4, life: 1.2, knock: 5, col: 0x9dffb0, k: 'pulse', r: 0.3 }); emit(G, 'backhand', { x: b.x, y: b.y }); b.life = 0; } continue; } hurtMech(G, b.dmg, { x: b.x - b.vx, y: b.y - b.vy, by: b.by }); b.life = 0; emit(G, 'splat', { x: b.x, y: b.y, k: b.k }); continue; }
        for (const p of G.pals) if (p.hp !== undefined && Math.hypot(b.x - p.x, b.y - p.y) < 0.7) { p.hp -= b.dmg; b.life = 0; }
        if (b.life <= 0 && b.pool) G.zones.push({ k: 'acid', x: b.x, y: b.y, r: b.pool, t: 0, T: 3.5, dmg: 7, foe: 1 });
    }
    G.bolts = G.bolts.filter((b) => b.life > 0);
}
export { WEAPONS, POWERUPS };
