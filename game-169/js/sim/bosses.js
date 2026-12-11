// The five bosses: Crabbo-Tron, Gobbledoom, Frostfang, Junkzilla and Emperor Vorgoth's Doom Throne. Pure.
//
// A boss is an enemy with kind 'boss' and bk naming its entry in BOSSES. It sways about its rest
// spot and runs its phase's attacks in turn. Each attack is { dur, start(G, b), tick(G, b, dt, t) }.
// Lasers are G.lasers entries: harmless while they warn, deadly while on.

import { W, H, TAU, clamp, shoot, fan, ring, aimAt, emit, bulletSpeed } from './util.js';
import { addEnemy } from './enemies.js';

export const BOSSES = {
    crabbo: {
        name: 'CRABBO-TRON', title: 'The Pinching Peril', hp: 900, size: 270, r: 78, hy: -6, y: 150, sway: [70, 0.55],
        phases: [
            { at: 1.0, attacks: ['clawFans', 'aimedStream', 'bubbleRing'], gap: 0.9 },
            { at: 0.6, attacks: ['clawLasers', 'clawFans', 'spiral'], gap: 0.7 },
            { at: 0.28, attacks: ['clawLasers', 'bubbleRain', 'spiral', 'clawFans'], gap: 0.5 },
        ],
    },
    gobble: {
        name: 'GOBBLEDOOM', title: 'The Bottomless Belly', hp: 1250, size: 270, r: 88, hy: 0, y: 150, sway: [60, 0.5],
        phases: [
            { at: 1.0, attacks: ['spit', 'bubbleRing', 'summonJellets'], gap: 0.9 },
            { at: 0.62, attacks: ['inhale', 'spit', 'doubleSpiral'], gap: 0.7 },
            { at: 0.3, attacks: ['inhale', 'spitStorm', 'doubleSpiral', 'bubbleRing'], gap: 0.5 },
        ],
    },
    frost: {
        name: 'FROSTFANG', title: 'The Glacier Jaw', hp: 1550, size: 280, r: 84, hy: 10, y: 140, sway: [80, 0.45],
        phases: [
            { at: 1.0, attacks: ['icicles', 'breath', 'shardRing'], gap: 0.8 },
            { at: 0.62, attacks: ['freezeBeam', 'icicles', 'breath'], gap: 0.6 },
            { at: 0.3, attacks: ['freezeBeam', 'shardRing', 'blizzard', 'breath'], gap: 0.45 },
        ],
    },
    junk: {
        name: 'JUNKZILLA', title: 'The Scrap Heap Tyrant', hp: 1900, size: 290, r: 90, hy: -10, y: 150, sway: [60, 0.4],
        phases: [
            { at: 1.0, attacks: ['scrapToss', 'wreckingBall', 'summonMines'], gap: 0.8 },
            { at: 0.62, attacks: ['magnet', 'scrapToss', 'wreckingBall', 'spiral'], gap: 0.6 },
            { at: 0.3, attacks: ['magnet', 'scrapStorm', 'wreckingBall', 'summonMines', 'spiral'], gap: 0.45 },
        ],
    },
    vorgoth: {
        name: 'EMPEROR VORGOTH', title: 'The Unending', hp: 3200, size: 320, r: 96, hy: 0, y: 150, sway: [60, 0.35],
        phases: [
            { at: 1.0, attacks: ['fistFans', 'royalRing', 'summonElites', 'aimedStream'], gap: 0.8 },
            { at: 0.66, attacks: ['twinLasers', 'doubleSpiral', 'fistFans', 'royalRing'], gap: 0.6 },
            { at: 0.33, attacks: ['darkStar', 'twinLasers', 'rain', 'sweepBeam', 'royalRing'], gap: 0.4 },
        ],
    },
};

const D = Math.PI / 2;

/** Lasers: a vertical beam below the boss. warn seconds of harmless warning, then on seconds of beam. */
function laser(G, x, w, warn, on, vx = 0) {
    G.lasers.push({ x, w, warn, on, t: 0, vx, y0: 0 });
    emit(G, { type: 'laserwarn', x });
}

// ------------------------------------------------------------------ attacks
const A = {
    clawFans: { dur: 1.6, tick(G, b, dt, t, k) { if (k(0.1) || k(0.7) || k(1.3)) for (const d of [-1, 1]) fan(G, b.x + d * 92, b.y + 70, aimAt(G, b.x + d * 92, b.y + 70), 5, 0.8, bulletSpeed(G), 0); } },
    aimedStream: { dur: 1.4, tick(G, b, dt, t, k) { if (k(0.05) || k(0.2) || k(0.35) || k(0.5) || k(0.65) || k(0.8)) shoot(G, b.x, b.y + 60, aimAt(G, b.x, b.y + 60), bulletSpeed(G, 1.35), 2); } },
    bubbleRing: { dur: 1.5, tick(G, b, dt, t, k) { if (k(0.1)) ring(G, b.x, b.y + 20, 16, bulletSpeed(G, 0.7), 0, 1); if (k(0.8)) ring(G, b.x, b.y + 20, 16, bulletSpeed(G, 0.7), Math.PI / 16, 1); } },
    bubbleRain: { dur: 2.2, tick(G, b, dt, t, k) { if (Math.floor(t * 10) !== Math.floor((t - dt) * 10)) shoot(G, b.x + (G.rng() - 0.5) * 160, b.y + 50, D + (G.rng() - 0.5) * 0.9, bulletSpeed(G, 0.6 + G.rng() * 0.5), 1); } },
    clawLasers: { dur: 2.6, start(G, b) { laser(G, b.x - 92, 34, 1.0, 1.2); laser(G, b.x + 92, 34, 1.0, 1.2); } },
    spiral: {
        dur: 2.4, tick(G, b, dt, t) {
            if (Math.floor(t * 14) !== Math.floor((t - dt) * 14)) { const a = t * 4.2; shoot(G, b.x, b.y + 30, a, bulletSpeed(G, 0.85), 0); shoot(G, b.x, b.y + 30, a + Math.PI, bulletSpeed(G, 0.85), 0); }
        },
    },
    doubleSpiral: {
        dur: 2.6, tick(G, b, dt, t) {
            if (Math.floor(t * 12) !== Math.floor((t - dt) * 12)) {
                for (let i = 0; i < 3; i++) { shoot(G, b.x, b.y + 30, t * 3 + (i * TAU) / 3, bulletSpeed(G, 0.8), 0); shoot(G, b.x, b.y + 30, -t * 3 + (i * TAU) / 3, bulletSpeed(G, 0.65), 3); }
            }
        },
    },
    spit: { dur: 1.6, tick(G, b, dt, t, k) { if (k(0.15) || k(0.75) || k(1.35)) fan(G, b.x, b.y + 70, aimAt(G, b.x, b.y + 70), 7, 1.1, bulletSpeed(G, 0.9), 1); } },
    spitStorm: { dur: 2.0, tick(G, b, dt, t) { if (Math.floor(t * 8) !== Math.floor((t - dt) * 8)) fan(G, b.x, b.y + 70, aimAt(G, b.x, b.y + 70) + Math.sin(t * 6) * 0.4, 3, 0.4, bulletSpeed(G, 1.1), 1); } },
    inhale: {
        dur: 2.8,
        start(G, b) { G.pull = { x: b.x, y: b.y + 80, k: 95, t: 2.6 }; emit(G, { type: 'inhale', x: b.x, y: b.y }); },
        tick(G, b, dt, t, k) { if (G.pull) { G.pull.x = b.x; G.pull.y = b.y + 80; } if (k(2.4)) ring(G, b.x, b.y + 70, 20, bulletSpeed(G, 0.9), 0, 1); },
    },
    summonJellets: { dur: 1.2, start(G, b) { for (const d of [-1, 1]) addEnemy(G, 'jellet', { x: b.x + d * 70, y: b.y + 40, mv: { kind: 'drift', vy: 80, sway: 70 * d, f: 1.8 } }); emit(G, { type: 'summon', x: b.x, y: b.y }); } },
    icicles: { dur: 2.2, tick(G, b, dt, t) { if (Math.floor(t * 9) !== Math.floor((t - dt) * 9)) shoot(G, 20 + G.rng() * (W - 40), -10, D, bulletSpeed(G, 0.5), 2, { acc: 1.9, delay: 0.25 }); } },
    breath: {
        dur: 2.0, tick(G, b, dt, t) {
            if (Math.floor(t * 16) !== Math.floor((t - dt) * 16)) { const a = D + Math.sin(t * 2.6) * 0.75; shoot(G, b.x, b.y + 90, a, bulletSpeed(G, 1.1), 2); shoot(G, b.x, b.y + 90, a + 0.12, bulletSpeed(G, 0.9), 2); }
        },
    },
    shardRing: {
        dur: 2.0, tick(G, b, dt, t, k) {
            // shards that fly out, stop, then re-aim at the player
            if (k(0.1)) ring(G, b.x, b.y + 30, 14, bulletSpeed(G, 0.9), 0, 3, { brake: 0.6, reaim: 1.0 });
            if (k(1.0)) ring(G, b.x, b.y + 30, 14, bulletSpeed(G, 0.9), 0.22, 3, { brake: 0.6, reaim: 1.0 });
        },
    },
    freezeBeam: { dur: 2.6, start(G, b) { const x = clamp(G.player.x, 30, W - 30); laser(G, x, 46, 1.1, 1.3); } },
    blizzard: { dur: 2.4, tick(G, b, dt, t) { if (Math.floor(t * 14) !== Math.floor((t - dt) * 14)) shoot(G, G.rng() * W, -10, D + (G.rng() - 0.5) * 0.5, bulletSpeed(G, 0.75 + G.rng() * 0.4), 0); } },
    scrapToss: { dur: 1.8, tick(G, b, dt, t, k) { if (k(0.1) || k(0.6) || k(1.1)) for (let i = 0; i < 6; i++) shoot(G, b.x + (G.rng() - 0.5) * 120, b.y + 60, D + (G.rng() - 0.5) * 1.4, bulletSpeed(G, 0.6 + G.rng() * 0.6), 1); } },
    scrapStorm: { dur: 2.2, tick(G, b, dt, t) { if (Math.floor(t * 12) !== Math.floor((t - dt) * 12)) shoot(G, b.x + (G.rng() - 0.5) * 200, b.y + 60, D + (G.rng() - 0.5) * 1.6, bulletSpeed(G, 0.7 + G.rng() * 0.6), 1); } },
    wreckingBall: { dur: 2.6, start(G, b) { const x = clamp(G.player.x, 50, W - 50); laser(G, x, 90, 1.2, 0.7); } },
    magnet: {
        dur: 2.8,
        start(G, b) { G.pull = { x: b.x, y: b.y + 60, k: 80, t: 2.6 }; emit(G, { type: 'inhale', x: b.x, y: b.y, magnet: true }); },
        tick(G, b, dt, t, k) { if (G.pull) G.pull.x = b.x; if (k(0.6) || k(1.6)) fan(G, b.x, b.y + 70, D, 9, 2.0, bulletSpeed(G, 0.8), 0); },
    },
    summonMines: { dur: 1.2, start(G, b) { for (let i = 0; i < 3; i++) addEnemy(G, 'mine', { x: 60 + i * (W - 120) / 2, y: -30, mv: { kind: 'drift', vy: 70, sway: 30, f: 1.5 } }); emit(G, { type: 'summon', x: b.x, y: b.y }); } },
    fistFans: { dur: 1.8, tick(G, b, dt, t, k) { if (k(0.1) || k(0.9)) for (const d of [-1, 1]) fan(G, b.x + d * 120, b.y + 40, aimAt(G, b.x + d * 120, b.y + 40), 7, 1.0, bulletSpeed(G), d > 0 ? 0 : 1); } },
    royalRing: { dur: 1.8, tick(G, b, dt, t, k) { if (k(0.1)) ring(G, b.x, b.y, 24, bulletSpeed(G, 0.75), 0, 3); if (k(0.6)) ring(G, b.x, b.y, 24, bulletSpeed(G, 0.6), 0.13, 0); if (k(1.1)) ring(G, b.x, b.y, 24, bulletSpeed(G, 0.75), 0.26, 3); } },
    summonElites: { dur: 1.4, start(G, b) { for (const d of [-1, 1]) addEnemy(G, 'elite', { x: b.x + d * 110, y: b.y, mv: { kind: 'strafe', ty: 260, inT: 0.6, stay: 5 } }); emit(G, { type: 'summon', x: b.x, y: b.y }); } },
    twinLasers: { dur: 2.6, start(G, b) { const x = clamp(G.player.x, 40, W - 40); laser(G, x - 70, 36, 1.0, 1.2); laser(G, x + 70, 36, 1.0, 1.2); } },
    darkStar: {
        dur: 3.0, tick(G, b, dt, t) {
            if (Math.floor(t * 10) !== Math.floor((t - dt) * 10)) for (let i = 0; i < 5; i++) shoot(G, b.x, b.y + 20, t * 1.7 + (i * TAU) / 5, bulletSpeed(G, 0.8), 3);
        },
    },
    rain: { dur: 2.0, tick(G, b, dt, t) { if (Math.floor(t * 12) !== Math.floor((t - dt) * 12)) shoot(G, G.rng() * W, -10, D, bulletSpeed(G, 0.7 + G.rng() * 0.5), 1); } },
    sweepBeam: { dur: 3.2, start(G, b) { const left = G.player.x > W / 2; laser(G, left ? 30 : W - 30, 40, 0.9, 2.0, left ? 150 : -150); } },
};
export const ATTACKS = A;

// ------------------------------------------------------------------ the boss itself
export function spawnBoss(G, bk) {
    const B = BOSSES[bk];
    const hp = B.hp;
    const b = addEnemy(G, 'boss', {
        bk, x: W / 2, y: -B.size * 0.5, hp, maxHp: hp, r: B.r, hy: B.hy, armed: false, phase: 0,
        att: null, attIdx: 0, gapT: 1.2, enterT: 0, mv: { kind: 'boss' },
    });
    G.bossId = b.id;
    return b;
}

export function phaseOf(b) {
    const B = BOSSES[b.bk], f = b.hp / b.maxHp;
    let p = 0;
    for (let i = 0; i < B.phases.length; i++) if (f <= B.phases[i].at) p = i;
    return p;
}

/** One step of the boss. Called by game.js during the warning (entering) and the fight. */
export function updateBoss(G, b, dt) {
    const B = BOSSES[b.bk];
    b.t += dt;
    if (!b.armed) {
        b.enterT += dt;
        const k = Math.min(1, b.enterT / 2.6);
        b.y = -B.size * 0.5 + (B.y + B.size * 0.5) * (1 - (1 - k) ** 3);
        if (k >= 1) { b.armed = true; b.t = 0; emit(G, { type: 'bossready', bk: b.bk }); }
        return;
    }
    const p = phaseOf(b);
    if (p !== b.phase) {
        b.phase = p;
        b.att = null; b.gapT = 1.0;
        G.lasers.length = 0;
        emit(G, { type: 'bossphase', bk: b.bk, phase: p, x: b.x, y: b.y });
    }
    const [amp, f] = B.sway;
    const speed = 1 + b.phase * 0.25;
    b.x = W / 2 + Math.sin(b.t * f * speed) * amp;
    b.y = B.y + Math.sin(b.t * f * 1.7) * 14;
    const ph = B.phases[b.phase];
    if (!b.att) {
        b.gapT -= dt;
        if (b.gapT <= 0) {
            const name = ph.attacks[b.attIdx % ph.attacks.length];
            b.attIdx++;
            b.att = { name, t: 0 };
            A[name].start?.(G, b);
            emit(G, { type: 'bossattack', bk: b.bk, name });
        }
    } else {
        const at = A[b.att.name];
        const t0 = b.att.t;
        b.att.t += dt;
        const t = b.att.t;
        const k = (when) => t0 < when && t >= when;       // fires once when the attack's clock passes `when`
        at.tick?.(G, b, dt, t, k);
        if (t >= at.dur) { b.att = null; b.gapT = ph.gap; }
    }
}
