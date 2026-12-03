// The whole game, as a pure function of (state, input, dt). No DOM, no renderer, no clock, no Math.random:
// the view reads G and drains G.events; a seed replays a run exactly; serialize() is a JSON round trip.
//
//   G.mode   'play' | 'between' (wave cleared, draft a perk, build) | 'over'
//   inp      { x, y, a, cmds }   x,y = -1..1 ship move, a = smart bomb (edge), cmds = [{ t, ... }]
//
// Coordinates: x 0..W, y 0..H in cells; a cell (cx, cy) has its centre at (cx + .5, cy + .5).

import {
    W, H, ENEMY_ROWS, SLOT_Y, SLOT_XS, PZ_TOP, MUSH_HP, SHIP, START, EXTRA_LIFE, COMBO, SCORE, SHOP,
} from '../config.js';
import { makeRng } from '../rng.js';
import { TOWERS, TOWER_KINDS, towerStats, buildCost, upgradeCost, towerValue } from './data/towers.js';
import { PERKS, PERK_IDS } from './data/perks.js';
import { waveSpec, pestTimers, isBoss, NEVER } from './data/waves.js';

export const SAVE_VERSION = 1;
const idx = (cx, cy) => cy * W + cx;
const inField = (cx, cy) => cx >= 0 && cx < W && cy >= 0 && cy < H;
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

// ------------------------------------------------------------------------------------------------ new game

export function newGame(seed = 1, opts = {}) {
    const G = {
        v: SAVE_VERSION, seed: seed >>> 0, mode: 'play', t: 0, wave: 0,
        score: 0, lives: START.lives, bombs: START.bombs, gold: START.gold,
        combo: 0, comboT: 0, mult: 1, nid: 1, nextLife: EXTRA_LIFE.first,
        mush: new Array(W * H).fill(0), poison: new Array(W * H).fill(0),
        chains: [], queue: [], bullets: [], shots: [], pests: [], pickups: [], pending: [], fx: [],
        slots: SLOT_XS.map((x) => ({ x, y: SLOT_Y, tower: null })),
        ship: { x: SHIP.start.x, y: SHIP.start.y, cd: 0.2, inv: 2, alive: true, respawn: 0, rapid: 0, spread: 0, shield: 0, vx: 0, vy: 0 },
        perks: {}, offer: null, betweenT: 0, overT: 0, spawn: { flea: NEVER, spider: NEVER, scorpion: NEVER },
        bossWave: false, stats: { kills: 0, heads: 0, pests: 0, bosses: 0, built: 0, bombs: 0, deaths: 0, maxCombo: 0, mushrooms: 0 },
        events: [], attract: !!opts.attract,
    };
    G.rng = makeRng(seed);
    seedMushrooms(G, 26);
    startWave(G);
    return G;
}

function seedMushrooms(G, n) {
    let tries = 0;
    while (n > 0 && tries++ < 400) {
        const cx = G.rng.int(0, W - 1), cy = G.rng.int(1, ENEMY_ROWS - 2);
        if (G.mush[idx(cx, cy)]) continue;
        G.mush[idx(cx, cy)] = MUSH_HP;
        n--;
    }
}

function emit(G, type, data) { G.events.push({ type, ...data }); }

// ------------------------------------------------------------------------------------------------ waves

function startWave(G) {
    G.wave++;
    G.mode = 'play';
    G.offer = null;
    const spec = waveSpec(G.wave);
    G.bossWave = spec.boss;
    G.spawn = pestTimers(G.wave);
    G.pests.length = 0; G.shots.length = 0;
    G.chains.length = 0; G.queue.length = 0;
    const sh = G.ship;
    if (G.perks.shield) sh.shield = Math.max(sh.shield, G.perks.shield);
    for (const c of spec.chains) {
        const segs = [];
        for (let i = 0; i < c.len; i++) segs.push(makeSeg(G, -i, 0, spec.hp));
        if (spec.boss) segs[0].hp = spec.bossHp;
        G.chains.push(makeChain(G, segs, 1, spec.speed, spec.boss));
    }
    for (let i = 0; i < spec.heads; i++) {
        G.queue.push({ t: 1.2 + i * (spec.boss ? 4.5 : 1.1), x: G.rng.int(1, W - 2), dir: G.rng() < 0.5 ? 1 : -1, hp: spec.hp, speed: spec.speed * 1.1 });
    }
    emit(G, 'wavestart', { wave: G.wave, boss: spec.boss });
}

function makeSeg(G, x, y, hp) { return { id: G.nid++, x, y, px: x - 1, py: y, hp, mhp: hp, flash: 0 }; }
function makeChain(G, segs, dir, speed, boss) {
    return { id: G.nid++, segs, dir, vdir: 1, acc: 0, speed, boss: !!boss, dive: false, slow: 0, poisoned: 0 };
}

function waveCleared(G) {
    G.pests.length = 0; G.shots.length = 0; G.bullets.length = 0;
    const bonus = SCORE.waveBase + SCORE.wavePer * G.wave;
    addScore(G, bonus, false);
    // the mushrooms the centipede left are rebuilt, and each one earns points
    let healed = 0;
    for (let i = 0; i < G.mush.length; i++) {
        if (G.mush[i] > 0 && (G.mush[i] < MUSH_HP || G.poison[i])) { G.mush[i] = MUSH_HP; G.poison[i] = 0; healed++; }
    }
    if (healed) addScore(G, healed * SCORE.regen, false);
    const gold = Math.round((50 + 12 * G.wave) * (1 + 0.25 * (G.perks.greed || 0)));
    G.gold += gold;
    G.mode = 'between';
    G.betweenT = 0;
    G.offer = drawOffer(G);
    emit(G, 'waveclear', { wave: G.wave, bonus, healed, gold, boss: G.bossWave });
}

function drawOffer(G) {
    const pool = PERK_IDS.filter((id) => (G.perks[id] || 0) < PERKS[id].max && !(id === 'life' && G.lives >= 6));
    const out = [];
    while (out.length < 3 && pool.length) out.push(pool.splice(G.rng.int(0, pool.length - 1), 1)[0]);
    return out.length ? out : null;
}

// ------------------------------------------------------------------------------------------------ scoring

function addScore(G, base, combo = true) {
    const pts = Math.round(base * (combo ? G.mult : 1));
    G.score += pts;
    while (G.score >= G.nextLife) {
        G.lives++; G.nextLife += EXTRA_LIFE.every;
        emit(G, 'extralife', {});
    }
    return pts;
}
function bumpCombo(G) {
    G.combo++;
    G.comboT = COMBO.hold + (G.perks.combo || 0);
    G.mult = Math.min(COMBO.maxMult, 1 + Math.floor(G.combo / COMBO.per));
    if (G.combo > G.stats.maxCombo) G.stats.maxCombo = G.combo;
    if (G.combo % COMBO.per === 0) emit(G, 'combo', { mult: G.mult, combo: G.combo });
}
function earn(G, gold) { G.gold += Math.round(gold * (1 + 0.25 * (G.perks.greed || 0))); }

// ------------------------------------------------------------------------------------------------ commands

function doCmd(G, c) {
    if (G.mode === 'over') return;
    if (c.t === 'build') {
        const s = G.slots[c.slot];
        if (!s || !TOWERS[c.kind]) return;
        if (s.tower?.wrecked) {                       // repair: half price
            const cost = Math.ceil(buildCost(s.tower.kind, G.perks) / 2);
            if (G.gold < cost) return emit(G, 'denied', { slot: c.slot });
            G.gold -= cost; s.tower.wrecked = false; s.tower.cd = 0.5;
            return emit(G, 'build', { slot: c.slot, kind: s.tower.kind, repair: true, x: s.x, y: s.y });
        }
        if (s.tower) return;
        const cost = buildCost(c.kind, G.perks);
        if (G.gold < cost) return emit(G, 'denied', { slot: c.slot });
        G.gold -= cost;
        s.tower = { kind: c.kind, lvl: 0, cd: 0.4, wrecked: false, aim: 0, id: G.nid++ };
        G.stats.built++;
        emit(G, 'build', { slot: c.slot, kind: c.kind, x: s.x, y: s.y });
    } else if (c.t === 'upgrade') {
        const s = G.slots[c.slot], t = s?.tower;
        if (!t || t.wrecked || t.lvl >= 2) return;
        const cost = upgradeCost(t.kind, t.lvl, G.perks);
        if (G.gold < cost) return emit(G, 'denied', { slot: c.slot });
        G.gold -= cost; t.lvl++;
        emit(G, 'upgrade', { slot: c.slot, kind: t.kind, lvl: t.lvl, x: s.x, y: s.y });
    } else if (c.t === 'sell') {
        const s = G.slots[c.slot], t = s?.tower;
        if (!t) return;
        const v = Math.floor(towerValue(t.kind, t.lvl, G.perks) * (t.wrecked ? 0.3 : 0.6));
        G.gold += v; s.tower = null;
        emit(G, 'sell', { slot: c.slot, gold: v, x: s.x, y: s.y });
    } else if (c.t === 'buy') {
        const it = SHOP[c.item];
        if (!it || G.gold < it.cost) return emit(G, 'denied', {});
        if (c.item === 'bomb') { if (G.bombs >= it.max) return; G.bombs++; }
        else if (c.item === 'shield') { if (G.ship.shield >= it.max) return; G.ship.shield++; }
        else if (c.item === 'life') { if (G.lives >= it.max) return; G.lives++; }
        G.gold -= it.cost;
        emit(G, 'buy', { item: c.item });
    } else if (c.t === 'perk') {
        if (G.mode !== 'between' || !G.offer || !G.offer.includes(c.id)) return;
        G.perks[c.id] = (G.perks[c.id] || 0) + 1;
        if (c.id === 'bomb') G.bombs++;
        if (c.id === 'life') G.lives++;
        if (c.id === 'shield') G.ship.shield = Math.max(G.ship.shield, G.perks.shield);
        G.offer = null;
        emit(G, 'perk', { id: c.id });
    } else if (c.t === 'nextwave') {
        if (G.mode === 'between' && !G.offer) startWave(G);
    }
}

// ------------------------------------------------------------------------------------------------ the step

export function step(G, inp, dt) {
    if (G.mode === 'over') { G.overT += dt; return; }
    G.t += dt;
    for (const c of inp.cmds || []) doCmd(G, c);
    updateShip(G, inp, dt);
    if (G.mode === 'between') { updatePickups(G, dt); return; }

    if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) { G.combo = 0; G.mult = 1; } }
    if (inp.a && G.ship.alive && G.bombs > 0) smartBomb(G);
    shipFire(G, dt);
    updateBullets(G, dt);
    updateChains(G, dt);
    updatePests(G, dt);
    updateShots(G, dt);
    updateTowers(G, dt);
    updatePending(G, dt);
    updatePickups(G, dt);
    shipDeathChecks(G);
    for (const ch of G.chains) for (const s of ch.segs) if (s.flash > 0) s.flash = Math.max(0, s.flash - dt * 6);

    if (G.mode === 'play' && !G.chains.length && !G.queue.length) waveCleared(G);
}

// ------------------------------------------------------------------------------------------------ the ship

function blocked(G, x, y) {
    const r = 0.3;
    for (const [dx, dy] of [[-r, -r], [r, -r], [-r, r], [r, r]]) {
        const cx = Math.floor(x + dx), cy = Math.floor(y + dy);
        if (inField(cx, cy) && G.mush[idx(cx, cy)] > 0) return true;
    }
    return false;
}

function updateShip(G, inp, dt) {
    const s = G.ship;
    if (s.rapid > 0) s.rapid -= dt;
    if (s.spread > 0) s.spread -= dt;
    if (s.inv > 0) s.inv -= dt;
    if (!s.alive) {
        s.respawn -= dt;
        if (s.respawn <= 0) {
            if (G.lives <= 0) { G.mode = 'over'; G.overT = 0; emit(G, 'over', { score: G.score, wave: G.wave }); return; }
            s.alive = true; s.x = SHIP.start.x; s.y = SHIP.start.y; s.inv = 3; s.cd = 0.3;
            G.shots.length = 0;
            G.pests = G.pests.filter((p) => p.y < PZ_TOP - 1);
            let healed = 0;
            for (let i = 0; i < G.mush.length; i++) if (G.mush[i] > 0 && (G.mush[i] < MUSH_HP || G.poison[i])) { G.mush[i] = MUSH_HP; G.poison[i] = 0; healed++; }
            if (healed) { addScore(G, healed * SCORE.regen, false); emit(G, 'regen', { count: healed }); }
            emit(G, 'respawn', {});
        }
        return;
    }
    let mx = Math.max(-1, Math.min(1, inp.x || 0)), my = Math.max(-1, Math.min(1, inp.y || 0));
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    s.vx = mx * SHIP.speed; s.vy = my * SHIP.speed;
    const nx = Math.max(SHIP.x0, Math.min(SHIP.x1, s.x + s.vx * dt));
    if (!blocked(G, nx, s.y)) s.x = nx;
    const ny = Math.max(SHIP.y0, Math.min(SHIP.y1, s.y + s.vy * dt));
    if (!blocked(G, s.x, ny)) s.y = ny;
}

function shipFire(G, dt) {
    const s = G.ship;
    if (!s.alive) return;
    s.cd -= dt;
    if (s.cd > 0) return;
    s.cd = SHIP.cd / (1 + 0.2 * (G.perks.rate || 0)) / (s.rapid > 0 ? 1.8 : 1);
    G.bullets.push({ x: s.x, y: s.y - 0.5, vx: 0, vy: -SHIP.bulletSpeed, y0: s.y - 0.5 });
    if (s.spread > 0) {
        G.bullets.push({ x: s.x - 0.25, y: s.y - 0.4, vx: -3.4, vy: -SHIP.bulletSpeed, y0: s.y - 0.4 });
        G.bullets.push({ x: s.x + 0.25, y: s.y - 0.4, vx: 3.4, vy: -SHIP.bulletSpeed, y0: s.y - 0.4 });
    }
    emit(G, 'fire', { x: s.x, y: s.y });
}

function smartBomb(G) {
    G.bombs--; G.stats.bombs++;
    const s = G.ship;
    emit(G, 'bomb', { x: s.x, y: s.y });
    s.inv = Math.max(s.inv, 0.8);
    for (const p of [...G.pests]) hurtPest(G, p, 99);
    for (const ch of [...G.chains]) for (const seg of [...ch.segs]) hurtSeg(G, seg, 3 + Math.floor(G.wave / 3), 'bomb');
    G.shots.length = 0;
}

function shipDeathChecks(G) {
    const s = G.ship;
    if (!s.alive || s.inv > 0) return;
    const r = SHIP.radius;
    for (const ch of G.chains) for (const seg of ch.segs) {
        const [vx, vy] = segPos(ch, seg);
        if (dist(vx, vy, s.x, s.y) < r + 0.38) return killShip(G, 'centipede');
    }
    for (const p of G.pests) if (dist(p.x, p.y, s.x, s.y) < r + (p.type === 'spider' ? 0.55 : 0.4)) return killShip(G, p.type);
    for (const sh of G.shots) if (dist(sh.x, sh.y, s.x, s.y) < r + 0.25) return killShip(G, 'shot');
}

function killShip(G, by) {
    const s = G.ship;
    if (s.shield > 0) { s.shield--; s.inv = 1.5; emit(G, 'shieldbreak', { x: s.x, y: s.y }); return; }
    G.lives--; G.stats.deaths++;
    s.alive = false; s.respawn = 1.9; s.rapid = 0; s.spread = 0;
    G.combo = 0; G.mult = 1; G.comboT = 0;
    emit(G, 'death', { x: s.x, y: s.y, by });
}

// ------------------------------------------------------------------------------------------------ bullets

function updateBullets(G, dt) {
    for (let i = G.bullets.length - 1; i >= 0; i--) {
        const b = G.bullets[i];
        b.x += (b.vx || 0) * dt; b.y += b.vy * dt;
        let dead = b.y < -0.5 || b.x < 0 || b.x > W || b.y < b.y0 - SHIP.range;
        if (!dead) {
            const cx = Math.floor(b.x), cy = Math.floor(b.y);
            if (inField(cx, cy) && G.mush[idx(cx, cy)] > 0 && cy < SLOT_Y) { hurtMush(G, cx, cy, 1, true); dead = true; }
        }
        if (!dead) dead = bulletHits(G, b);
        if (dead) G.bullets.splice(i, 1);
    }
}

function bulletHits(G, b) {
    for (const ch of G.chains) for (const seg of ch.segs) {
        const [x, y] = segPos(ch, seg);
        if (Math.abs(b.x - x) < 0.55 && Math.abs(b.y - y) < 0.6) { hurtSeg(G, seg, 1, 'ship'); return true; }
    }
    for (const p of G.pests) {
        if (Math.abs(b.x - p.x) < p.r && Math.abs(b.y - p.y) < p.r) { hurtPest(G, p, 1); return true; }
    }
    for (const sh of G.shots) {
        if (Math.abs(b.x - sh.x) < 0.3 && Math.abs(b.y - sh.y) < 0.35) { sh.dead = true; return true; }
    }
    return false;
}

function hurtMush(G, cx, cy, dmg, byShip) {
    const i = idx(cx, cy);
    if (G.mush[i] <= 0) return;
    G.mush[i] -= dmg;
    emit(G, 'mushhit', { x: cx + 0.5, y: cy + 0.5, hp: G.mush[i] });
    if (G.mush[i] <= 0) {
        G.mush[i] = 0; G.poison[i] = 0;
        G.stats.mushrooms++;
        if (byShip) addScore(G, SCORE.mushroom, false);
        emit(G, 'mushdie', { x: cx + 0.5, y: cy + 0.5 });
    }
}

// ------------------------------------------------------------------------------------------------ centipedes

/** Where a segment is drawn (and collides): between its last cell and its current one. */
export function segPos(ch, seg) {
    const a = Math.min(1, ch.acc);
    return [seg.px + (seg.x - seg.px) * a + 0.5, seg.py + (seg.y - seg.py) * a + 0.5];
}

function updateChains(G, dt) {
    // heads that are still queued walk in from the top
    for (let i = G.queue.length - 1; i >= 0; i--) {
        const q = G.queue[i];
        q.t -= dt;
        if (q.t <= 0) {
            G.queue.splice(i, 1);
            const x = q.dir > 0 ? 0 : W - 1;
            const seg = makeSeg(G, x, 0, q.hp); seg.px = x - q.dir; seg.py = 0;
            G.chains.push(makeChain(G, [seg], q.dir, q.speed, false));
            emit(G, 'spawn', { x, y: 0 });
        }
    }
    for (const ch of [...G.chains]) {
        if (ch.slow > 0) ch.slow -= dt;
        ch.acc += dt * ch.speed * (ch.slow > 0 ? 0.5 : 1);
        let guard = 4;
        while (ch.acc >= 1 && guard-- > 0) { ch.acc -= 1; moveChain(G, ch); }
        if (guard <= 0) ch.acc = Math.min(ch.acc, 0.99);
    }
}

function moveChain(G, ch) {
    const head = ch.segs[0];
    for (let i = ch.segs.length - 1; i > 0; i--) {
        const s = ch.segs[i], f = ch.segs[i - 1];
        s.px = s.x; s.py = s.y; s.x = f.x; s.y = f.y;
    }
    head.px = head.x; head.py = head.y;
    if (ch.dive) {
        head.y += 1;
        if (head.y >= H - 1) { head.y = H - 1; ch.dive = false; ch.vdir = -1; }
        return afterMove(G, ch);
    }
    const nx = head.x + ch.dir;
    let turn = false;
    if (nx < 0 || nx >= W) turn = true;
    else if (inField(nx, head.y) && G.mush[idx(nx, head.y)] > 0) {
        turn = true;
        if (G.poison[idx(nx, head.y)] && head.y < PZ_TOP) { ch.dive = true; ch.poisoned = 1; emit(G, 'dive', { x: head.x, y: head.y }); }
    }
    if (turn) {
        ch.dir = -ch.dir;
        let ny = head.y + ch.vdir;
        if (ny >= H) { ch.vdir = -1; ny = head.y - 1; }
        else if (ch.vdir < 0 && ny < PZ_TOP) { ch.vdir = 1; ny = head.y + 1; }
        head.y = Math.max(0, ny);
        if (ch.dive) head.y = Math.min(H - 1, head.y);
    } else head.x = nx;
    afterMove(G, ch);
}

function afterMove(G, ch) {
    for (const s of ch.segs) {
        if (s.y !== SLOT_Y || s.x < 0) continue;
        const slot = G.slots.find((q) => q.x === s.x);
        if (slot?.tower && !slot.tower.wrecked) {
            slot.tower.wrecked = true;
            emit(G, 'towerdown', { slot: G.slots.indexOf(slot), x: slot.x, y: slot.y, kind: slot.tower.kind });
        }
    }
}

function hurtSeg(G, seg, dmg, src) {
    seg.hp -= dmg; seg.flash = 1;
    if (seg.hp > 0) return emit(G, 'hit', { x: seg.x + 0.5, y: seg.y + 0.5, src });
    for (const ch of G.chains) {
        const i = ch.segs.indexOf(seg);
        if (i >= 0) return killSeg(G, ch, i, src);
    }
}

function killSeg(G, ch, i, src) {
    const seg = ch.segs[i];
    const [vx, vy] = segPos(ch, seg);
    const head = i === 0;
    G.stats.kills++; if (head) G.stats.heads++;
    bumpCombo(G);
    const pts = addScore(G, head ? SCORE.head : SCORE.body);
    earn(G, head ? 10 : 2);
    emit(G, 'pop', { x: vx, y: vy, head, pts, src, boss: head && ch.boss });
    const cx = seg.x, cy = seg.y;
    if (inField(cx, cy) && cy < H - 1 && cy !== SLOT_Y && !G.mush[idx(cx, cy)]) {
        G.mush[idx(cx, cy)] = MUSH_HP; G.poison[idx(cx, cy)] = 0;
        emit(G, 'mushgrow', { x: cx + 0.5, y: cy + 0.5 });
    }
    maybeDrop(G, vx, vy, head ? 0.1 : 0.025);
    const tail = ch.segs.splice(i + 1);
    ch.segs.splice(i, 1);
    if (tail.length) {
        const nc = makeChain(G, tail, ch.dir, ch.speed, false);
        nc.vdir = ch.vdir; nc.dive = false; nc.acc = ch.acc; nc.slow = ch.slow;
        G.chains.push(nc);
    }
    if (!ch.segs.length) G.chains.splice(G.chains.indexOf(ch), 1);
    if (head && ch.boss) bossDown(G, vx, vy);
}

function bossDown(G, x, y) {
    G.stats.bosses++;
    addScore(G, SCORE.boss, false);
    earn(G, 300);
    emit(G, 'bossdown', { x, y });
    // every segment goes up in a chain of explosions
    for (const ch of [...G.chains]) for (const seg of [...ch.segs]) { seg.hp = 0; }
    for (const ch of [...G.chains]) for (const seg of ch.segs) {
        const [vx, vy] = segPos(ch, seg);
        addScore(G, SCORE.body, false);
        emit(G, 'pop', { x: vx, y: vy, head: false, pts: SCORE.body, src: 'boss', boss: false });
    }
    G.chains.length = 0; G.queue.length = 0;
}

// ------------------------------------------------------------------------------------------------ pests

const PEST = {
    flea:     { r: 0.45, hp: 1, gold: 15 },
    spider:   { r: 0.65, hp: 2, gold: 25 },
    scorpion: { r: 0.5, hp: 2, gold: 40 },
};

function addPest(G, type, x, y, extra) {
    const d = PEST[type];
    const hp = d.hp + (type === 'flea' ? Math.floor(G.wave / 8) : Math.floor(G.wave / 6));
    G.pests.push({ id: G.nid++, type, x, y, r: d.r, hp, slow: 0, vx: 0, vy: 0, t: 0, flash: 0, ...extra });
    emit(G, 'pest', { type, x, y });
}

function updatePests(G, dt) {
    const sp = G.spawn;
    for (const k of ['flea', 'spider', 'scorpion']) {
        if (sp[k] >= NEVER / 2) continue;
        sp[k] -= dt;
        if (sp[k] <= 0) {
            const t = pestTimers(G.wave)[k];
            sp[k] = t * G.rng.range(0.7, 1.3);
            if (k === 'flea') addPest(G, 'flea', G.rng.int(0, W - 1) + 0.5, -0.5, { vy: 7.5 });
            if (k === 'spider') { const dir = G.rng() < 0.5 ? 1 : -1; addPest(G, 'spider', dir > 0 ? -0.8 : W + 0.8, G.rng.range(PZ_TOP + 0.5, H - 1), { vx: dir * 4.6, vy: G.rng() < 0.5 ? 3.5 : -3.5, t: G.rng.range(0.4, 0.9) }); }
            if (k === 'scorpion') { const dir = G.rng() < 0.5 ? 1 : -1; addPest(G, 'scorpion', dir > 0 ? -0.8 : W + 0.8, G.rng.int(2, ENEMY_ROWS - 2) + 0.5, { vx: dir * 3.4 }); }
        }
    }
    for (let i = G.pests.length - 1; i >= 0; i--) {
        const p = G.pests[i];
        if (p.slow > 0) p.slow -= dt;
        if (p.flash > 0) p.flash = Math.max(0, p.flash - dt * 6);
        const k = p.slow > 0 ? 0.5 : 1;
        if (p.type === 'flea') {
            const oy = p.y;
            p.y += p.vy * dt * k;
            const row = Math.floor(p.y);
            if (row !== Math.floor(oy) && row >= 1 && row < SLOT_Y && G.rng() < 0.32) {
                const cx = Math.floor(p.x);
                if (!G.mush[idx(cx, row)]) { G.mush[idx(cx, row)] = MUSH_HP; emit(G, 'mushgrow', { x: cx + 0.5, y: row + 0.5 }); }
            }
            if (p.y > H + 0.6) G.pests.splice(i, 1);
        } else if (p.type === 'spider') {
            p.x += p.vx * dt * k; p.y += p.vy * dt * k; p.t -= dt;
            if (p.t <= 0) { p.vy = -p.vy * (G.rng() < 0.7 ? 1 : -1); if (!p.vy) p.vy = 3.5; p.t = G.rng.range(0.35, 0.9); }
            if (p.y < PZ_TOP + 0.3) { p.y = PZ_TOP + 0.3; p.vy = Math.abs(p.vy); }
            if (p.y > H - 0.7) { p.y = H - 0.7; p.vy = -Math.abs(p.vy); }
            const cx = Math.floor(p.x), cy = Math.floor(p.y);
            if (inField(cx, cy) && G.mush[idx(cx, cy)] > 0) { G.mush[idx(cx, cy)] = 0; G.poison[idx(cx, cy)] = 0; emit(G, 'mushdie', { x: cx + 0.5, y: cy + 0.5, eaten: true }); }
            if ((p.vx > 0 && p.x > W + 1) || (p.vx < 0 && p.x < -1)) G.pests.splice(i, 1);
        } else {
            p.x += p.vx * dt * k;
            const cx = Math.floor(p.x), cy = Math.floor(p.y);
            if (inField(cx, cy) && G.mush[idx(cx, cy)] > 0 && !G.poison[idx(cx, cy)]) { G.poison[idx(cx, cy)] = 1; emit(G, 'poison', { x: cx + 0.5, y: cy + 0.5 }); }
            if ((p.vx > 0 && p.x > W + 1) || (p.vx < 0 && p.x < -1)) G.pests.splice(i, 1);
        }
    }
}

function hurtPest(G, p, dmg) {
    p.hp -= dmg; p.flash = 1;
    if (p.hp > 0) return emit(G, 'hit', { x: p.x, y: p.y, src: 'pest' });
    const at = G.pests.indexOf(p);
    if (at < 0) return;
    G.pests.splice(at, 1);
    G.stats.pests++;
    bumpCombo(G);
    let base = SCORE[p.type];
    if (p.type === 'spider') {
        const d = dist(p.x, p.y, G.ship.x, G.ship.y);
        base = d < 3 ? 900 : d < 6 ? 600 : 300;
    }
    const pts = addScore(G, base);
    earn(G, PEST[p.type].gold);
    emit(G, 'pestdie', { type: p.type, x: p.x, y: p.y, pts });
    maybeDrop(G, p.x, p.y, p.type === 'flea' ? 0.3 : p.type === 'spider' ? 0.5 : 0.6);
}

function updateShots(G, dt) {
    // the boss fires spit down the screen
    if (G.bossWave) {
        for (const ch of G.chains) {
            if (!ch.boss) continue;
            ch.spit = (ch.spit ?? 2.5) - dt;
            if (ch.spit <= 0) {
                ch.spit = Math.max(1.2, 3.2 - G.wave * 0.08);
                const [x, y] = segPos(ch, ch.segs[0]);
                const dx = (G.ship.x - x) * 0.18;
                G.shots.push({ x, y, vx: Math.max(-2.5, Math.min(2.5, dx)), vy: 6.5, dead: false });
                emit(G, 'spit', { x, y });
            }
        }
    }
    for (let i = G.shots.length - 1; i >= 0; i--) {
        const s = G.shots[i];
        s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.dead || s.y > H + 1 || s.x < -1 || s.x > W + 1) G.shots.splice(i, 1);
    }
}

// ------------------------------------------------------------------------------------------------ pickups

function maybeDrop(G, x, y, p) {
    if (G.rng() >= p) return;
    const kind = G.rng.pick(['rapid', 'spread', 'shield', 'bomb', 'gold', 'gold']);
    G.pickups.push({ id: G.nid++, kind, x, y, t: 0 });
    emit(G, 'drop', { kind, x, y });
}

function updatePickups(G, dt) {
    const s = G.ship;
    for (let i = G.pickups.length - 1; i >= 0; i--) {
        const p = G.pickups[i];
        p.y += 2.2 * dt; p.t += dt;
        if (s.alive && dist(p.x, p.y, s.x, s.y) < 0.9) {
            G.pickups.splice(i, 1);
            if (p.kind === 'rapid') s.rapid = 9;
            else if (p.kind === 'spread') s.spread = 9;
            else if (p.kind === 'shield') s.shield = Math.min(3, s.shield + 1);
            else if (p.kind === 'bomb') G.bombs = Math.min(9, G.bombs + 1);
            else { G.gold += 40; }
            emit(G, 'pickup', { kind: p.kind, x: p.x, y: p.y });
        } else if (p.y > H + 1) G.pickups.splice(i, 1);
    }
}

// ------------------------------------------------------------------------------------------------ towers

/** Every thing a tower may shoot, with where it is drawn. */
function targets(G) {
    const out = [];
    for (const ch of G.chains) for (const seg of ch.segs) {
        const [x, y] = segPos(ch, seg);
        if (y > -0.2) out.push({ seg, ch, x, y });
    }
    for (const p of G.pests) if (p.y > -0.2 && p.y < H) out.push({ pest: p, x: p.x, y: p.y });
    return out;
}

function hurtTarget(G, t, dmg, slow, slowFor) {
    if (t.seg) {
        if (slow && t.ch) t.ch.slow = Math.max(t.ch.slow, slowFor);
        hurtSeg(G, t.seg, dmg, 'tower');
    } else if (t.pest) {
        if (slow) t.pest.slow = Math.max(t.pest.slow, slowFor);
        hurtPest(G, t.pest, dmg);
    }
}
const alive = (G, t) => (t.seg ? G.chains.some((c) => c.segs.includes(t.seg)) : G.pests.includes(t.pest));

function updateTowers(G, dt) {
    let tg = null;
    for (const slot of G.slots) {
        const t = slot.tower;
        if (!t || t.wrecked) continue;
        t.cd -= dt;
        if (t.cd > 0) continue;
        tg = tg || targets(G);
        const st = towerStats(t.kind, t.lvl, G.perks);
        const sx = slot.x + 0.5, sy = slot.y + 0.5;
        const inRange = tg.filter((q) => alive(G, q) && dist(q.x, q.y, sx, sy) <= st.range);
        if (!inRange.length) { t.cd = 0.08; continue; }
        // the nearest to the bottom of the screen first: the biggest threat to the ship
        inRange.sort((a, b) => b.y - a.y || a.x - b.x);
        const first = inRange[0];
        t.cd = st.cd;
        t.aim = Math.atan2(first.x - sx, -(first.y - sy));
        fireTower(G, slot, t, st, first, inRange, sx, sy);
        tg = null;
    }
}

function fireTower(G, slot, t, st, first, inRange, sx, sy) {
    const k = t.kind;
    const ev = (extra) => emit(G, 'tfire', { kind: k, slot: G.slots.indexOf(slot), lvl: t.lvl, sx, sy, tx: first.x, ty: first.y, ...extra });
    if (k === 'blaster') { ev({}); hurtTarget(G, first, st.dmg); }
    else if (k === 'cryo') { ev({}); hurtTarget(G, first, st.dmg, true, st.slowFor); }
    else if (k === 'rail') {
        const ang = Math.atan2(first.x - sx, -(first.y - sy));
        const dx = Math.sin(ang), dy = -Math.cos(ang);
        const hit = [];
        for (const q of inRange) {
            const rx = q.x - sx, ry = q.y - sy;
            const along = rx * dx + ry * dy, perp = Math.abs(rx * dy - ry * dx);
            if (along > 0 && perp < 0.6) hit.push(q);
        }
        ev({ ex: sx + dx * 26, ey: sy + dy * 26 });
        for (const q of hit) if (alive(G, q)) hurtTarget(G, q, st.dmg);
    } else if (k === 'scatter') {
        const picks = inRange.slice(0, st.multi);
        ev({ to: picks.map((q) => [q.x, q.y]) });
        for (const q of picks) if (alive(G, q)) hurtTarget(G, q, st.dmg);
    } else if (k === 'arc') {
        const chainT = [first];
        let cur = first;
        const rest = inRange.slice(1);
        for (let j = 0; j < st.jumps; j++) {
            let best = null, bd = st.jumpR;
            for (const q of rest) {
                if (chainT.includes(q)) continue;
                const d = dist(q.x, q.y, cur.x, cur.y);
                if (d < bd) { bd = d; best = q; }
            }
            if (!best) break;
            chainT.push(best); cur = best;
        }
        ev({ to: chainT.map((q) => [q.x, q.y]) });
        for (const q of chainT) if (alive(G, q)) hurtTarget(G, q, st.dmg);
    } else if (k === 'mortar') {
        // lead the target a little: the shell lands where a centipede heading along its row will be
        let lx = first.x, ly = first.y;
        if (first.ch) lx += first.ch.dir * Math.min(first.ch.speed * st.flight, 3) * (first.ch.slow > 0 ? 0.5 : 1);
        lx = Math.max(0.5, Math.min(W - 0.5, lx));
        G.pending.push({ t: st.flight, x: lx, y: ly, r: st.radius, dmg: st.dmg });
        ev({ tx: lx, ty: ly, flight: st.flight });
    }
}

function updatePending(G, dt) {
    for (let i = G.pending.length - 1; i >= 0; i--) {
        const m = G.pending[i];
        m.t -= dt;
        if (m.t > 0) continue;
        G.pending.splice(i, 1);
        emit(G, 'boom', { x: m.x, y: m.y, r: m.r });
        for (const q of targets(G)) {
            if (dist(q.x, q.y, m.x, m.y) <= m.r && alive(G, q)) hurtTarget(G, q, m.dmg);
        }
    }
}

// ------------------------------------------------------------------------------------------------ save

export function serialize(G) {
    const { rng, events, ...rest } = G;
    return JSON.stringify({ ...rest, rngState: rng.state() });
}

export function deserialize(json) {
    const d = typeof json === 'string' ? JSON.parse(json) : json;
    if (!d || d.v !== SAVE_VERSION) throw new Error('unknown save version');
    const { rngState, ...rest } = d;
    const G = { ...rest, events: [] };
    G.rng = makeRng(0);
    G.rng.setState(rngState);
    if (!Array.isArray(G.mush) || G.mush.length !== W * H) throw new Error('bad save');
    return G;
}

export { TOWER_KINDS, TOWERS, PERKS, isBoss, towerStats, buildCost, upgradeCost, towerValue };
