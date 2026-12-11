// SUPERNOVA SQUADRON — the simulation. Pure: no DOM, no rendering, no Math.random, no clock.
// The view reads G and drains G.events; the tests and the bot drive step() directly.
//
// Input each step: inp = { x, y, dx, dy, bomb, nova }
//   x, y   — the stick, in [-1, 1] (y down)
//   dx, dy — a touch drag since the last step, in field px (moves the ship directly)
//   bomb   — pressed since the last step;  nova — pressed since the last step
// The ship fires on its own.

import { FIELD, PLAYER, BOMB, NOVA, SCORE, WAVE, SECTORS } from '../config.js';
import { makeRng } from '../rng.js';
import { clamp, emit, W, H, aimAt } from './util.js';
import { KINDS, addEnemy, updateEnemies, deathRattle, touches } from './enemies.js';
import { BOSSES, spawnBoss, updateBoss } from './bosses.js';
import { planWave, SECTOR_INFO, WAVES_LAST } from './waves.js';

export { SECTOR_INFO, BOSSES, KINDS };

/** Item kinds: P power, S shield, B bomb, W wingman, M star medal, L extra life, R rapid fire, G magnet. */
export const ITEMS = ['P', 'S', 'B', 'W', 'M', 'L', 'R', 'G'];

export function newGame(seed = 1, sector = 0) {
    const G = {
        v: 1,                       // save format version
        seed,
        rng: makeRng(hashSeed(seed)),
        t: 0,
        over: false, won: false,
        score: 0,
        lives: PLAYER.lives,
        bombs: PLAYER.bombs,
        continues: 0,
        sector, wave: 0,
        phase: 'intro',             // intro | fight | clear | warning | boss | bossdead | sectorclear | ending
        phaseT: 0,
        plan: null,
        player: freshPlayer(),
        enemies: [], ebullets: [], pbullets: [], items: [], lasers: [],
        pull: null,                 // a boss's tractor pull on the ship { x, y, k, t }
        bossId: 0,
        bossT: 0,                   // how long the current boss fight has run
        chain: 0, chainT: 0, bestChain: 0,
        star: 0,                    // star medals in a row (worth more each time)
        nova: 0, novaT: 0,          // the Supernova meter (0..NOVA.max) and time left in SUPERNOVA MODE
        bombT: 0,                   // time left on the bomb's flash
        freeze: 0,                  // hit-stop: the world holds still for a moment after a big blow
        nextLife: 0,                // index into SCORE.extends
        nid: 1,
        stats: { kills: 0, shots: 0, deaths: 0, hits: 0, bombs: 0, novas: 0, grazes: 0, perfects: 0, stars: 0, bosses: 0 },
        events: [],                 // { type, ... } since the last drain; never saved
    };
    startSector(G, sector);
    return G;
}

function hashSeed(s) {
    let h = (s | 0) ^ 0x9e3779b9;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
}

function freshPlayer() {
    return {
        x: W / 2, y: PLAYER.startY, alive: true, respawn: 0, inv: PLAYER.startInv,
        shield: PLAYER.shields, power: 1, wing: 0, fireT: 0, missileT: 0, rapidT: 0, magnetT: 0, bank: 0, vx: 0, vy: 0,
    };
}

export const multiplier = (G) => 1 + Math.min(SCORE.multMax - 1, Math.floor(G.chain / SCORE.chainPer));
export const boss = (G) => G.enemies.find((e) => e.id === G.bossId && e.kind === 'boss' && !e.dead) || null;

// ------------------------------------------------------------------ sectors and waves
function startSector(G, s) {
    G.sector = s;
    emit(G, { type: 'sector', n: s, name: SECTOR_INFO[s].name });
    startWave(G, 0);
}

function startWave(G, w) {
    G.wave = w;
    G.plan = { ...planWave(G.sector, w, G.rng), idx: 0, total: 0, killed: 0, escaped: 0 };
    G.plan.total = 0;
    G.phase = 'intro';
    G.phaseT = 0;
    emit(G, { type: 'wave', sector: G.sector, n: w, set: G.plan.set });
}

function startBoss(G) {
    G.phase = 'warning';
    G.phaseT = 0;
    G.plan = { orders: [], idx: 0, total: 0, killed: 0, escaped: 0 };
    const bk = SECTOR_INFO[G.sector].boss;
    spawnBoss(G, bk);
    G.bossT = 0;
    emit(G, { type: 'warning', bk, sector: G.sector });
}

/** Cut straight to a sector's wave, or its boss with w = 'boss' (debug hooks and tests). */
export function jumpTo(G, s, w = 0) {
    G.enemies.length = 0; G.ebullets.length = 0; G.lasers.length = 0; G.items.length = 0; G.pull = null;
    G.sector = s;
    if (w === 'boss') { G.wave = WAVES_LAST; startBoss(G); } else startWave(G, w);
}

/** After a game over: a fresh set of ships where you fell, and the score back to zero. */
export function continueGame(G) {
    if (!G.over || G.won) return;
    G.over = false;
    G.continues++;
    G.score = 0;
    G.nextLife = 0;
    G.lives = PLAYER.lives;
    G.bombs = PLAYER.bombs;
    G.chain = 0;
    G.ebullets.length = 0;
    Object.assign(G.player, freshPlayer(), { power: 2 });
    emit(G, { type: 'continue' });
}

function updateWave(G, dt) {
    G.phaseT += dt;
    const plan = G.plan;
    switch (G.phase) {
        case 'intro':
            if (G.phaseT >= WAVE.intro) { G.phase = 'fight'; G.phaseT = 0; }
            break;
        case 'fight':
            while (plan.idx < plan.orders.length && plan.orders[plan.idx].t <= G.phaseT) {
                const o = plan.orders[plan.idx++];
                addEnemy(G, o.kind, { ...o.props, mv: { ...o.props.mv } });
            }
            if (plan.idx >= plan.orders.length && (G.enemies.every((e) => e.dead) || G.phaseT > WAVE.timeCap)) endWave(G);
            break;
        case 'clear':
            if (G.phaseT >= WAVE.clear) { if (G.wave >= WAVES_LAST) startBoss(G); else startWave(G, G.wave + 1); }
            break;
        case 'warning': {
            const b = boss(G);
            if (b) updateBoss(G, b, dt);
            if (G.phaseT >= WAVE.warning && (!b || b.armed)) { G.phase = 'boss'; G.phaseT = 0; }
            break;
        }
        case 'boss': {
            G.bossT += dt;
            const b = boss(G);
            if (b) updateBoss(G, b, dt);
            break;
        }
        case 'bossdead':
            if (Math.floor(G.phaseT * 6) !== Math.floor((G.phaseT - dt) * 6) && G.phaseT < WAVE.bossDead - 0.6) {
                const bk = SECTOR_INFO[G.sector].boss, sz = BOSSES[bk].size;
                emit(G, { type: 'bossboom', x: G.deadAt.x + (G.rng() - 0.5) * sz * 0.8, y: G.deadAt.y + (G.rng() - 0.5) * sz * 0.6, big: G.rng() < 0.3 });
            }
            if (G.phaseT >= WAVE.bossDead) {
                G.phase = 'sectorclear'; G.phaseT = 0;
                const bonus = sectorBonus(G);
                addScore(G, bonus.total);
                emit(G, { type: 'sectorclear', sector: G.sector, ...bonus });
            }
            break;
        case 'sectorclear':
            if (G.phaseT >= WAVE.sectorClear) {
                if (G.sector + 1 >= SECTORS) {
                    G.phase = 'ending'; G.phaseT = 0;
                    G.won = true; G.over = true;
                    emit(G, { type: 'victory', score: G.score });
                } else startSector(G, G.sector + 1);
            }
            break;
    }
}

function sectorBonus(G) {
    const time = Math.max(0, Math.round(SCORE.bossTime - G.bossT)) * 100 * (G.sector + 1);
    const lives = G.lives * 5000;
    const bombs = G.bombs * 2000;
    return { time, lives, bombs, total: time + lives + bombs };
}

function endWave(G) {
    const plan = G.plan;
    const perfect = plan.escaped === 0 && plan.killed > 0;
    let bonus = 0;
    if (perfect) { bonus = SCORE.perfect * (G.sector + 1); G.stats.perfects++; addScore(G, bonus); }
    G.phase = 'clear';
    G.phaseT = 0;
    emit(G, { type: 'waveclear', sector: G.sector, n: G.wave, perfect, bonus, killed: plan.killed, total: plan.total });
}

// ------------------------------------------------------------------ scoring
function addScore(G, pts) {
    G.score += Math.round(pts);
    while (G.nextLife < SCORE.extends.length && G.score >= SCORE.extends[G.nextLife]) {
        G.nextLife++;
        if (G.lives < PLAYER.maxLives) { G.lives++; emit(G, { type: '1up' }); }
    }
}

function gainNova(G, n) {
    if (G.novaT > 0) return;
    const was = G.nova;
    G.nova = Math.min(NOVA.max, G.nova + n);
    if (was < NOVA.max && G.nova >= NOVA.max) emit(G, { type: 'novaready' });
}

// ------------------------------------------------------------------ items
function dropItem(G, x, y, kind) {
    G.items.push({ x, y, vx: (G.rng() - 0.5) * 60, vy: -80, kind, t: 0 });
}

function rollDrop(G, e) {
    const K = KINDS[e.kind];
    if (!K) return;
    const p = G.player;
    // big ships always drop something (what you need, half the time); small fry now and then
    const big = K.hp >= 13;
    const r = G.rng();
    if (big) {
        const need = p.power < PLAYER.maxPower ? 'P' : p.wing < PLAYER.maxWing ? 'W' : p.shield < PLAYER.shields ? 'S' : null;
        dropItem(G, e.x, e.y, need && G.rng() < 0.5 ? need : G.rng.pick(['M', 'M', 'B', 'R', 'G']));
        dropItem(G, e.x + 12, e.y, 'M');
    } else if (r < 0.12) dropItem(G, e.x, e.y, 'M');
    else if (r < 0.15) dropItem(G, e.x, e.y, p.power < PLAYER.maxPower ? 'P' : 'M');
    else if (r < 0.16) dropItem(G, e.x, e.y, G.rng.pick(['S', 'R', 'G', 'B']));
}

/** The last kill of a wave pays out: power while you're short of it, then a star (and a shield every third wave). */
function waveReward(G, e) {
    const p = G.player;
    const k = p.power < PLAYER.maxPower ? 'P' : G.wave % 3 === 2 && p.shield < PLAYER.shields ? 'S' : 'M';
    dropItem(G, e.x, e.y, k);
}

function collect(G, it) {
    const p = G.player;
    let pts = 0;
    switch (it.kind) {
        case 'P': if (p.power < PLAYER.maxPower) { p.power++; if (p.power === PLAYER.maxPower) emit(G, { type: 'maxpower' }); } else pts = 1000; break;
        case 'S': if (p.shield < PLAYER.shields) p.shield++; else pts = 500; break;
        case 'B': if (G.bombs < PLAYER.maxBombs) G.bombs++; else pts = 1000; break;
        case 'W': if (p.wing < PLAYER.maxWing) p.wing++; else pts = 1500; break;
        case 'L': if (G.lives < PLAYER.maxLives) { G.lives++; emit(G, { type: '1up' }); } else pts = 5000; break;
        case 'R': p.rapidT = 9; break;
        case 'G': p.magnetT = 12; break;
        case 'M': {
            pts = SCORE.star[Math.min(G.star, SCORE.star.length - 1)];
            G.star++;
            G.stats.stars++;
            gainNova(G, NOVA.starGain);
            break;
        }
    }
    if (pts) { addScore(G, pts); emit(G, { type: 'popup', x: it.x, y: it.y, text: String(pts), kind: it.kind }); }
    emit(G, { type: 'pickup', kind: it.kind, x: it.x, y: it.y });
}

function updateItems(G, dt) {
    const p = G.player;
    for (let i = G.items.length - 1; i >= 0; i--) {
        const it = G.items[i];
        it.t += dt;
        const dx = p.x - it.x, dy = p.y - it.y, d = Math.hypot(dx, dy) || 1;
        const magnet = p.alive && (p.magnetT > 0 || G.novaT > 0 || d < 70 || G.phase === 'clear' || G.phase === 'sectorclear' || G.phase === 'bossdead');
        if (magnet) {
            const sp = Math.max(260, 900 - d);
            it.vx += ((dx / d) * sp - it.vx) * Math.min(1, dt * 8);
            it.vy += ((dy / d) * sp - it.vy) * Math.min(1, dt * 8);
        } else {
            it.vx *= Math.pow(0.4, dt);
            it.vy = Math.min(it.vy + 160 * dt, 90);
        }
        it.x = clamp(it.x + it.vx * dt, 10, W - 10);
        it.y += it.vy * dt;
        if (p.alive && d < PLAYER.pickR) { G.items.splice(i, 1); collect(G, it); continue; }
        if (it.y > H + 30) { G.items.splice(i, 1); if (it.kind === 'M') G.star = 0; }
    }
}

// ------------------------------------------------------------------ the player
function fire(G) {
    const p = G.player, s = PLAYER.bulletSpeed, y = p.y - 22, w = p.power;
    const b = (dx, ang, dmg = 1, k = 0) => G.pbullets.push({ x: p.x + dx, y: y + Math.abs(dx) * 0.3, vx: Math.sin(ang) * s, vy: -Math.cos(ang) * s, dmg, k, t: 0 });
    b(-7, 0, 0.6); b(7, 0, 0.6);
    if (w >= 2) { b(-14, -0.12, 0.45); b(14, 0.12, 0.45); }
    if (w >= 3) { b(-18, -0.26, 0.4); b(18, 0.26, 0.4); }
    if (w >= 5) { b(0, 0, 1.0, 1); b(-22, -0.42, 0.35); b(22, 0.42, 0.35); }
    for (let i = 0; i < p.wing; i++) {
        const o = wingPos(G, i);
        G.pbullets.push({ x: o.x, y: o.y - 8, vx: 0, vy: -s, dmg: 0.45, k: 2, t: 0 });
    }
    G.stats.shots++;
    emit(G, { type: 'shoot', w });
}

/** Where wingman i sits: tucked beside the ship, swinging out a little as it banks. */
export function wingPos(G, i) {
    const p = G.player, d = i === 0 ? -1 : 1;
    return { x: p.x + d * (40 + Math.sin(G.t * 3 + i) * 4), y: p.y + 14 + Math.cos(G.t * 3 + i) * 5 };
}

function fireMissiles(G) {
    const p = G.player;
    const targets = G.enemies.filter((e) => !e.dead && e.y > -20 && e.y < H);
    for (const d of [-1, 1]) {
        let best = null, bd = Infinity;
        for (const e of targets) { const dd = (e.x - p.x - d * 40) ** 2 + (e.y - p.y) ** 2; if (dd < bd) { bd = dd; best = e; } }
        G.pbullets.push({ x: p.x + d * 16, y: p.y, vx: d * 220, vy: -260, dmg: 1.6, k: 3, t: 0, homing: best ? best.id : 0 });
    }
}

function setOffBomb(G) {
    const p = G.player;
    G.bombs--;
    G.stats.bombs++;
    G.bombT = BOMB.dur;
    p.inv = Math.max(p.inv, BOMB.inv);
    G.ebullets.length = 0;
    G.lasers.length = 0;
    for (const e of G.enemies) {
        if (e.dead || e.y < -30) continue;
        if (e.kind === 'boss') { if (e.armed) hurt(G, e, BOMB.bossDmg); }
        else hurt(G, e, BOMB.dmg);
    }
    G.freeze = Math.max(G.freeze, 0.08);
    emit(G, { type: 'bomb', x: p.x, y: p.y });
}

function startNova(G) {
    G.nova = 0;
    G.novaT = NOVA.dur;
    G.stats.novas++;
    G.player.inv = Math.max(G.player.inv, NOVA.dur + 0.5);
    emit(G, { type: 'nova', x: G.player.x, y: G.player.y });
}

function updatePlayer(G, inp, dt) {
    const p = G.player;
    if (!p.alive) {
        p.respawn -= dt;
        if (p.respawn <= 0 && G.lives > 0) {
            const keep = { power: Math.max(1, p.power - 1), wing: Math.max(0, p.wing - 1) };
            Object.assign(p, freshPlayer(), keep, { inv: PLAYER.invuln });
            emit(G, { type: 'respawn' });
        }
        return;
    }
    const busy = G.phase === 'sectorclear' || G.phase === 'ending';
    const len = Math.hypot(inp.x, inp.y), k = len > 1 ? 1 / len : 1;
    let vx = inp.x * k * PLAYER.speed, vy = inp.y * k * PLAYER.speed;
    if (G.pull && G.pull.t > 0) {
        const dx = G.pull.x - p.x, dy = G.pull.y - p.y, d = Math.hypot(dx, dy) || 1;
        vx += (dx / d) * G.pull.k; vy += (dy / d) * G.pull.k;
    }
    const ox = p.x, oy = p.y;
    p.x += vx * dt; p.y += vy * dt;
    if (inp.dx || inp.dy) {
        const m = Math.hypot(inp.dx, inp.dy), c = m > PLAYER.dragMax ? PLAYER.dragMax / m : 1;
        p.x += inp.dx * c; p.y += inp.dy * c;
    }
    p.x = clamp(p.x, PLAYER.margin, W - PLAYER.margin);
    p.y = clamp(p.y, PLAYER.minY, H - PLAYER.margin - 10);
    p.vx = (p.x - ox) / dt; p.vy = (p.y - oy) / dt;
    p.bank += (clamp(p.vx / PLAYER.speed, -1, 1) - p.bank) * Math.min(1, dt * 10);
    p.inv = Math.max(0, p.inv - dt);
    p.rapidT = Math.max(0, p.rapidT - dt);
    p.magnetT = Math.max(0, p.magnetT - dt);
    if (busy) return;

    p.fireT -= dt;
    if (p.fireT <= 0) { p.fireT = p.rapidT > 0 ? PLAYER.rapidGap : PLAYER.fireGap; fire(G); }
    if (p.power >= 4) {
        p.missileT -= dt;
        if (p.missileT <= 0) { p.missileT = 0.7; fireMissiles(G); }
    }
    if (inp.bomb && G.bombs > 0 && G.bombT <= 0) setOffBomb(G);
    if (inp.nova && G.nova >= NOVA.max && G.novaT <= 0) startNova(G);
}

function hitPlayer(G, why) {
    const p = G.player;
    if (!p.alive || p.inv > 0) return;
    G.stats.hits++;
    if (p.shield > 0) {
        p.shield--;
        p.inv = PLAYER.hurtInv;
        G.chain = 0;
        G.freeze = Math.max(G.freeze, 0.06);
        emit(G, { type: 'hurt', x: p.x, y: p.y, shield: p.shield, why });
        return;
    }
    p.alive = false;
    p.respawn = PLAYER.respawn;
    G.lives--;
    G.stats.deaths++;
    G.chain = 0;
    G.novaT = 0;
    G.freeze = Math.max(G.freeze, 0.14);
    G.ebullets.length = 0;
    G.pull = null;
    // a lost ship leaves a little of its kit behind to grab again
    if (p.power > 1) dropItem(G, p.x, p.y - 20, 'P');
    emit(G, { type: 'pdie', x: p.x, y: p.y, lives: G.lives, why });
    if (G.lives <= 0) { G.over = true; emit(G, { type: 'over', score: G.score }); }
}

// ------------------------------------------------------------------ damage
function hurt(G, e, dmg) {
    if (e.dead) return;
    if (e.kind === 'boss' && !e.armed) return;
    e.hp -= dmg;
    e.hitT = 0.06;
    if (e.hp <= 0) kill(G, e);
}

function kill(G, e) {
    e.dead = true;
    e.hp = 0;
    const plan = G.plan;
    if (e.kind === 'boss') {
        G.stats.bosses++;
        G.deadAt = { x: e.x, y: e.y };
        G.ebullets.length = 0; G.lasers.length = 0; G.pull = null;
        for (const o of G.enemies) if (!o.dead) { o.dead = true; emit(G, { type: 'kill', kind: o.kind, x: o.x, y: o.y, pts: 0, chain: G.chain }); }
        const pts = 50000 * (G.sector + 1);
        addScore(G, pts);
        for (let i = 0; i < 10; i++) dropItem(G, e.x + (G.rng() - 0.5) * 140, e.y + (G.rng() - 0.5) * 80, 'M');
        dropItem(G, e.x, e.y, G.sector % 2 ? 'L' : 'B');
        G.phase = 'bossdead';
        G.phaseT = 0;
        G.freeze = 0.25;
        emit(G, { type: 'bossdie', bk: e.bk, x: e.x, y: e.y, pts });
        return;
    }
    const K = KINDS[e.kind];
    G.stats.kills++;
    if (plan) plan.killed++;
    if (e.blownUp) { deathRattle(G, e); emit(G, { type: 'kill', kind: e.kind, x: e.x, y: e.y, pts: 0, chain: G.chain }); return; }
    G.chain++;
    G.chainT = SCORE.chainWindow;
    G.bestChain = Math.max(G.bestChain, G.chain);
    const pts = K.score * multiplier(G);
    addScore(G, pts);
    gainNova(G, K.nova * NOVA.killGain);
    if (K.hp >= 13) G.freeze = Math.max(G.freeze, 0.05);
    emit(G, { type: 'kill', kind: e.kind, x: e.x, y: e.y, pts, chain: G.chain, mult: multiplier(G), big: K.hp >= 13 });
    if (G.chain > 0 && G.chain % 10 === 0) emit(G, { type: 'combo', chain: G.chain, x: e.x, y: e.y });
    deathRattle(G, e);
    rollDrop(G, e);
    // the last ship of the wave pays out
    if (plan && plan.idx >= plan.orders.length && G.phase === 'fight' && G.enemies.every((o) => o.dead || o === e)) waveReward(G, e);
}

// ------------------------------------------------------------------ bullets and collisions
function updateBullets(G, dt) {
    const p = G.player;
    // the player's shots
    for (let i = G.pbullets.length - 1; i >= 0; i--) {
        const b = G.pbullets[i];
        b.t += dt;
        if (b.homing) {
            const e = G.enemies.find((o) => o.id === b.homing && !o.dead);
            if (e) {
                const a = Math.atan2(e.y - b.y, e.x - b.x), s = Math.min(760, Math.hypot(b.vx, b.vy) + 900 * dt);
                const cur = Math.atan2(b.vy, b.vx);
                let d = ((a - cur + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
                const na = cur + clamp(d, -7 * dt, 7 * dt);
                b.vx = Math.cos(na) * s; b.vy = Math.sin(na) * s;
            } else { b.vy = Math.min(b.vy - 900 * dt, -400); }
        }
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.y < -30 || b.x < -30 || b.x > W + 30 || b.y > H + 30) { G.pbullets.splice(i, 1); continue; }
        for (const e of G.enemies) {
            if (e.dead || e.y < -20) continue;
            const ey = e.y + (e.hy || 0);
            if ((e.x - b.x) ** 2 + (ey - b.y) ** 2 < (e.r + 4) ** 2) {
                if (e.kind === 'boss' && !e.armed) { G.pbullets.splice(i, 1); break; }
                hurt(G, e, b.dmg);
                emit(G, { type: 'hit', id: e.id, x: b.x, y: b.y, k: b.k, boss: e.kind === 'boss' });
                G.pbullets.splice(i, 1);
                break;
            }
        }
    }
    // the enemy's
    for (let i = G.ebullets.length - 1; i >= 0; i--) {
        const b = G.ebullets[i];
        if (!b) continue;               // a lost ship clears the screen mid-loop
        b.t += dt;
        if (b.delay > 0) { b.delay -= dt; continue; }
        if (b.acc) { const f = 1 + b.acc * dt; b.vx *= f; b.vy *= f; const s = Math.hypot(b.vx, b.vy); if (s > 520) { b.vx *= 520 / s; b.vy *= 520 / s; } }
        if (b.brake) {
            if (!b.s0) b.s0 = Math.hypot(b.vx, b.vy);
            if (b.t < b.brake) { const f = Math.pow(0.02, dt / b.brake); b.vx *= f; b.vy *= f; }
            if (b.reaim && b.t >= b.reaim && !b.aimed) {
                b.aimed = true;
                const a = aimAt(G, b.x, b.y);
                b.vx = Math.cos(a) * b.s0 * 1.05; b.vy = Math.sin(a) * b.s0 * 1.05;
                b.brake = 0;
            }
        }
        b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.y > H + 20 || b.y < -40 || b.x < -20 || b.x > W + 20) { G.ebullets.splice(i, 1); continue; }
        if (!p.alive) continue;
        const d2 = (b.x - p.x) ** 2 + (b.y - p.y) ** 2;
        if (d2 < (b.r + PLAYER.r) ** 2) {
            if (p.inv > 0) { if (G.novaT > 0) { G.ebullets.splice(i, 1); } continue; }
            G.ebullets.splice(i, 1);
            hitPlayer(G, 'bullet');
            continue;
        }
        if (!b.grazed && p.inv <= 0 && d2 < (b.r + PLAYER.grazeR) ** 2) {
            b.grazed = true;
            G.stats.grazes++;
            addScore(G, SCORE.graze);
            gainNova(G, NOVA.grazeGain);
            emit(G, { type: 'graze', x: b.x, y: b.y });
        }
    }
    // bodies
    if (p.alive) {
        for (const e of G.enemies) {
            if (e.dead || e.kind === 'boss') continue;
            if (touches(e, p, PLAYER.bodyR)) {
                if (G.novaT > 0) { hurt(G, e, 50); continue; }
                if (p.inv > 0) continue;
                hurt(G, e, 6);
                hitPlayer(G, 'ram');
            }
        }
        const b = boss(G);
        if (b && b.armed && (b.x - p.x) ** 2 + (b.y + (b.hy || 0) - p.y) ** 2 < (b.r * 0.85 + PLAYER.bodyR) ** 2) hitPlayer(G, 'ram');
    }
}

function updateLasers(G, dt) {
    const p = G.player, b = boss(G);
    for (let i = G.lasers.length - 1; i >= 0; i--) {
        const l = G.lasers[i];
        l.t += dt;
        if (l.t > l.warn) l.x = clamp(l.x + l.vx * dt, 10, W - 10);
        l.y0 = b ? b.y + 40 : 0;
        if (l.t >= l.warn + l.on) { G.lasers.splice(i, 1); continue; }
        if (l.t >= l.warn && !l.fired) { l.fired = true; emit(G, { type: 'laser', x: l.x, w: l.w }); }
        if (l.t >= l.warn && p.alive && Math.abs(p.x - l.x) < l.w / 2 + PLAYER.r && p.y > l.y0) {
            if (G.novaT > 0) continue;
            hitPlayer(G, 'laser');
        }
    }
}

function updateNova(G, dt) {
    if (G.novaT <= 0) return;
    G.novaT -= dt;
    const p = G.player;
    // the beam: a column of light above the ship that eats bullets and burns everything in it
    const half = NOVA.beamW / 2;
    for (let i = G.ebullets.length - 1; i >= 0; i--) {
        const b = G.ebullets[i];
        if (Math.abs(b.x - p.x) < half + 6 && b.y < p.y) { G.ebullets.splice(i, 1); addScore(G, 5); }
    }
    for (const e of G.enemies) {
        if (e.dead || e.y < -20 || e.y > p.y) continue;
        if (Math.abs(e.x - p.x) < half + e.r) hurt(G, e, NOVA.dps * dt);
    }
    if (G.novaT <= 0) { G.novaT = 0; emit(G, { type: 'novaend' }); }
}

// ------------------------------------------------------------------ the step
/** Advance one fixed step. */
export function step(G, inp, dt) {
    if (G.over) {
        // the ending still lets the ship fly about and pick things up
        if (G.won) { G.t += dt; updatePlayer(G, { x: 0, y: 0 }, dt); updateItems(G, dt); }
        return;
    }
    if (G.freeze > 0) { G.freeze = Math.max(0, G.freeze - dt); return; }
    G.t += dt;
    updateWave(G, dt);
    if (G.over) return;
    updatePlayer(G, inp, dt);
    updateEnemies(G, dt);
    updateNova(G, dt);
    updateBullets(G, dt);
    updateLasers(G, dt);
    updateItems(G, dt);
    if (G.pull) { G.pull.t -= dt; if (G.pull.t <= 0) G.pull = null; }
    G.bombT = Math.max(0, G.bombT - dt);
    // the bomb keeps burning for its whole flash
    if (G.bombT > 0) { G.ebullets.length = 0; }
    // enemies a mine blew up, or that something else finished off
    for (const e of G.enemies) if (!e.dead && e.hp <= 0) kill(G, e);
    // the dead and the escaped
    for (let i = G.enemies.length - 1; i >= 0; i--) {
        const e = G.enemies[i];
        if (!e.dead) continue;
        if (e.escaped && G.plan) G.plan.escaped++;
        G.enemies.splice(i, 1);
    }
    if (G.chainT > 0) { G.chainT -= dt; if (G.chainT <= 0) G.chain = 0; }
}

// ------------------------------------------------------------------ saving
export function serialize(G) {
    const { rng, events, ...rest } = G;
    return JSON.parse(JSON.stringify({ ...rest, rngState: rng.state() }));
}

export function deserialize(d) {
    if (!d || d.v !== 1) throw new Error('unknown save version');
    const { rngState, ...rest } = d;
    const G = { ...JSON.parse(JSON.stringify(rest)), rng: makeRng(0), events: [] };
    G.rng.setState(rngState);
    return G;
}
