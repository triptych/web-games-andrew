// One expedition on Kessra's surface, in first person. Pure.
//
// drop → play (objectives) → extract (hold the landing zone while the dropship comes down) → done.
// The storm builds the whole time; suit oxygen is the clock. What comes back (survivors, loot,
// ammo, the commander's health) is handed to the campaign by result().

import { CELL, STEP, PLAYER, O2, STORM, EXTRACT, POD_HOLD, NODE_HOLD, SCAN_HOLD } from '../config.js';
import { makeRng, seedOf } from '../rng.js';
import { BIOMES, ENEMIES, SURVIVORS } from './data.js';
import { generateLevel } from './level.js';
import { cellAt, cellX, cellZ, flowField, los } from './world.js';
import { newPlayer, stepPlayer, aimDir } from './player.js';
import { spawnEnemy, stepEnemies, stepSentries } from './enemies.js';
import { ev, radio, hurtPlayer, damageEnemy, newPickup, stepProjectiles, explode } from './combat.js';

const OBJ_LABEL = {
    pod: 'Stabilise the survivors', blackbox: 'Recover the black box', scan: 'Scan the anomaly', node: 'Harvest the node',
    core: 'Seize the weapon lead', tempest: 'Secure the TEMPEST core',
};

export function newExpedition(spec) {
    const L = generateLevel(spec);
    const E = {
        spec, L, rng: makeRng(seedOf(spec.seed, 4242)),
        t: 0, phase: 'drop', dropT: 2.2, outcome: null, doneT: 0,
        events: [], said: {}, nextId: 1,
        player: newPlayer(spec),
        enemies: [], proj: [], pickups: [], sentries: [], strikes: [], clouds: [],
        vents: L.vents.map((v) => ({ ...v, x: cellX(L, v.cell), z: cellZ(L, v.cell), y: L.floor[v.cell], state: 'idle', t: v.phase })),
        puffs: L.puffs.map((p) => ({ ...p, x: cellX(L, p.cell), z: cellZ(L, p.cell), y: L.floor[p.cell], state: 'ready', t: 0 })),
        objectives: L.objectives.map((o) => ({
            kind: o.kind, cell: o.cell, x: cellX(L, o.cell), z: cellZ(L, o.cell), y: L.floor[o.cell], done: false, prog: 0,
            label: OBJ_LABEL[o.kind], boss: !!o.boss,
        })),
        pod: null, lost: [],
        extract: { x: cellX(L, L.extract), z: cellZ(L, L.extract), y: L.floor[L.extract], t: 0, r: 7 },
        dropship: { state: 'landed', t: 0 },           // landed (at start) | away | inbound | down | leaving
        storm: 0, lullT: 0, sonarT: 0,
        gust: { t: 0, x: 0, z: 0, next: 12 }, nextBolt: 14, nextRock: 10,
        loot: { med: 0, samples: 0, materials: 0, fuel: 0, intel: 0, clue: 0 }, core: false,
        stats: { kills: 0, shots: 0, hits: 0, taken: 0 },
        noise: { x: 0, z: 0, t: 0 },
        flow: null, flowCell: -1, flowT: 0, podFlow: null,
        waveT: 0, waves: 0,
        useTarget: -1, hint: '',
        o2Warned: false, outcomeText: '',
    };
    const p = E.player;
    p.x = cellX(L, L.start); p.z = cellZ(L, L.start); p.y = L.floor[L.start]; p.yaw = L.startYaw;
    for (const e of L.enemies) spawnEnemy(E, e.type, cellX(L, e.cell) + (E.rng() - 0.5), cellZ(L, e.cell) + (E.rng() - 0.5), { yaw: e.yaw });
    for (const k of L.pickups) E.pickups.push(newPickup(E, k.kind, cellX(L, k.cell), cellZ(L, k.cell)));
    if (spec.type === 'rescue') {
        const o = E.objectives[0];
        E.pod = { x: o.x, y: o.y, z: o.z, hp: 260, maxHp: 260 };
    }
    return E;
}

/** The current objective, or null once all are done. */
export function currentObjective(E) {
    if (E.phase === 'extract' || E.phase === 'done') return null;
    // nearest unfinished one
    let best = null, bd = Infinity;
    for (const o of E.objectives) {
        if (o.done) continue;
        const d = Math.hypot(o.x - E.player.x, o.z - E.player.z);
        if (d < bd) { bd = d; best = o; }
    }
    return best;
}

/** Where the commander should be heading: an objective, or the extraction zone. */
export function goal(E) {
    const o = currentObjective(E);
    if (o) return { x: o.x, z: o.z, cell: o.cell, label: o.label };
    return { x: E.extract.x, z: E.extract.z, cell: cellAt(E.L, E.extract.x, E.extract.z), label: E.phase === 'extract' ? 'Hold the landing zone' : 'Return to the landing zone' };
}

// ==================================================================== step

export function stepExpedition(E, inp, dt) {
    if (E.phase === 'done') return;
    E.t += dt;
    if (E.phase === 'drop') {
        E.dropT -= dt;
        if (E.dropT <= 0) {
            E.phase = 'play'; E.dropship.state = 'away'; E.dropship.t = 0;
            radio(E, 'drop', 'Drop pod away. Good luck down there, Commander.', 'vo_yuki_0');
            if (E.spec.type === 'rescue') radio(E, 'beacon', 'Beacon signal located. Marking it on your visor.', 'vo_yuki_3');
            if (E.spec.type === 'clash' || E.spec.type === 'final') radio(E, 'sableClash', 'That wreck\'s mine, rescue ship. Go save your tourists.', 'vo_sable_1', 'sable');
            ev(E, 'begin', {});
        }
        stepPlayer(E, { ...inp, fire: false, mx: 0, my: 0, jump: false }, dt);
        return;
    }
    const p = E.player;
    E.noise.t -= dt;
    E.lullT = Math.max(0, E.lullT - dt);
    E.sonarT = Math.max(0, E.sonarT - dt);
    E.storm = Math.min(1, E.t / STORM.ramp + (E.spec.threat - 1) * 0.08);

    stepPlayer(E, inp, dt);
    stepUse(E, inp, dt);
    stepEnemies(E, dt);
    stepSentries(E, dt);
    stepProjectiles(E, dt);
    stepHazards(E, dt);
    stepOxygen(E, dt);
    if (E.phase === 'extract') stepExtraction(E, dt);
    else checkExtractStart(E);
    if (E.t > 55) radio(E, 'storm', 'Storm front building. You have minutes before it hits.', 'vo_yuki_1');

    if (p.dead && E.phase !== 'done') {
        E.doneT += dt;
        if (E.doneT > 2.2) finish(E, 'downed');
    }
    if (E.dropship.state === 'leaving') { E.dropship.t += dt; }
}

// ==================================================================== objectives

function stepUse(E, inp, dt) {
    const p = E.player;
    E.hint = '';
    E.useTarget = -1;
    let holding = false;
    for (let i = 0; i < E.objectives.length; i++) {
        const o = E.objectives[i];
        if (o.done) continue;
        const d = Math.hypot(o.x - p.x, o.z - p.z);
        if (o.kind === 'scan') {
            if (d < 4.5 && Math.abs(p.y - o.y) < 2.5) {
                o.prog += dt / SCAN_HOLD;
                E.hint = `Scanning… ${Math.round(o.prog * 100)}%`;
                if (o.prog >= 1) complete(E, o);
            }
            continue;
        }
        if (d > PLAYER.useRange + 0.6 || Math.abs(p.y - o.y) > 2) continue;
        // blocked objectives tell you why
        if (o.kind === 'tempest' && E.enemies.some((e) => e.type === 'sable' && !e.dead)) { E.hint = 'Sable guards the core. Bring her down.'; continue; }
        if (o.kind === 'core' && E.enemies.some((e) => !e.dead && ENEMIES[e.type].faction === 'pirate' && Math.hypot(e.x - o.x, e.z - o.z) < 13)) { E.hint = 'Clear the Corsairs off the wreck first.'; continue; }
        E.useTarget = i;
        const need = o.kind === 'pod' ? POD_HOLD * (E.spec.abilities.includes('stim') ? 0.5 : 1) : o.kind === 'node' ? NODE_HOLD : o.kind === 'blackbox' ? 1.5 : 2.4;
        if (inp.use) {
            holding = true;
            o.prog += dt / need;
            E.hint = `${o.label}… ${Math.round(Math.min(1, o.prog) * 100)}%`;
            if (o.prog >= 1) complete(E, o);
        } else E.hint = `Hold USE: ${o.label.toLowerCase()}`;
    }
    p.useT = holding ? 0.1 : 0;
}

function complete(E, o) {
    o.done = true; o.prog = 1;
    ev(E, 'objective', { kind: o.kind, x: o.x, y: o.y, z: o.z, label: o.label });
    const sp = E.spec;
    if (o.kind === 'node') {
        // resource missions: what the node gives depends on the job
        const m = sp.mission;
        if (m === 'samples') E.loot.samples += sp.abilities.includes('calm') ? 2 : 1;
    }
    if (o.kind === 'blackbox') E.loot.intel += 1;
    if (o.kind === 'scan') E.loot.samples += sp.mission === 'bloomfield' ? 0 : 0;
    if (o.kind === 'tempest') { E.core = true; radio(E, 'core', 'Core is sealed and in your pack. Get it to the dropship.', null, 'brandt'); }
    if (o.kind === 'pod') {
        // the dropship comes to the pod: hold here
        const names = sp.survivors.map((sid) => SURVIVORS[sid].name.split(' ')[0]).join(', ');
        radio(E, 'podok', `They're stable: ${names}. Hold that position, I'm calling the dropship to you.`, null, 'okafor');
        startExtraction(E);
    }
}

function checkExtractStart(E) {
    if (E.objectives.some((o) => !o.done)) return;
    const p = E.player;
    if (Math.hypot(p.x - E.extract.x, p.z - E.extract.z) < E.extract.r) startExtraction(E);
}

function startExtraction(E) {
    if (E.phase === 'extract') return;
    E.phase = 'extract';
    E.extract.t = 0;
    E.waveT = 2;
    E.dropship.state = 'inbound'; E.dropship.t = 0;
    radio(E, 'extract', 'Dropship is inbound to extraction. Hold the line.', 'vo_yuki_4', 'brandt', true);
    ev(E, 'extract_start', { x: E.extract.x, z: E.extract.z });
    if (E.pod) E.podFlow = flowField(E, cellAt(E.L, E.pod.x, E.pod.z), false);
}

function stepExtraction(E, dt) {
    const p = E.player;
    const inZone = Math.hypot(p.x - E.extract.x, p.z - E.extract.z) < E.extract.r + 2;
    if (inZone && !p.dead) E.extract.t += dt;
    E.dropship.t += dt;
    if (E.dropship.state === 'inbound' && E.extract.t > EXTRACT.hold - 5) E.dropship.state = 'down';
    // waves from the dark
    E.waveT -= dt;
    if (E.waveT <= 0 && E.extract.t < EXTRACT.hold - 3) {
        E.waveT = Math.max(3, 6 - E.spec.threat * 0.6);
        spawnWave(E);
    }
    if (E.extract.t >= EXTRACT.hold) {
        radio(E, 'home', 'Extraction complete. Bringing you home.', 'vo_yuki_7', 'brandt', true);
        finish(E, 'extracted');
    }
}

function spawnWave(E) {
    const L = E.L, p = E.player;
    const B = BIOMES[E.spec.biome];
    const pirates = E.spec.type === 'clash' || E.spec.type === 'final' || E.spec.threat >= 3;
    const n = 2 + Math.min(3, Math.floor(E.spec.threat / 2 + E.waves / 2));
    E.waves++;
    for (let k = 0; k < n; k++) {
        for (let tries = 0; tries < 40; tries++) {
            const c = Math.floor(E.rng() * L.N);
            if (L.solid[c] || L.liquid[c]) continue;
            const x = cellX(L, c), z = cellZ(L, c);
            const d = Math.hypot(x - E.extract.x, z - E.extract.z);
            if (d < 22 || d > 45) continue;
            if (los(E, x, L.floor[c] + 1, z, p.x, p.y + 1.6, p.z)) continue;
            const type = pirates && E.rng() < 0.4 ? (E.rng() < 0.3 ? 'heavy' : 'raider') : B.fauna[Math.floor(E.rng() * B.fauna.length)];
            spawnEnemy(E, type, x, z, { alert: true, target: E.pod && E.rng() < 0.5 ? 'pod' : 'player' });
            break;
        }
    }
    ev(E, 'wave', { n });
}

function finish(E, outcome) {
    if (E.phase === 'done') return;
    E.phase = 'done';
    E.outcome = outcome;
    if (outcome === 'extracted') E.dropship.state = 'leaving';
    ev(E, 'done', { outcome });
}

/** Emergency extraction from the pause menu: keep what you carry, leave the job undone. */
export function abort(E) {
    radio(E, 'abort', 'Pulling you out. Hang on.', null, 'brandt', true);
    finish(E, 'aborted');
}

// ==================================================================== hazards

function stepHazards(E, dt) {
    const p = E.player, B = BIOMES[E.spec.biome], s = E.storm;
    const tele = E.spec.research?.stormmodel ? 1.5 : 1;
    const calm = E.lullT > 0 || E.phase === 'drop';
    // lightning: telegraphed by a glowing ring
    if (B.hazards.includes('lightning')) {
        E.nextBolt -= dt * (0.4 + s * 1.2) * (B.hazards[0] === 'lightning' ? 1.4 : 0.7);
        if (E.nextBolt <= 0 && !calm) {
            E.nextBolt = 5 + E.rng() * 4;
            const a = E.rng() * 6.28, r = E.rng() < 0.4 ? 0.5 : 2 + E.rng() * 7;
            addStrike(E, p.x + Math.sin(a) * r + p.vx * 0.6, p.z + Math.cos(a) * r + p.vz * 0.6, 1.3 * tele, 'bolt', 38, 3);
            radio(E, 'bolt', 'Lightning strike incoming. Move!', 'vo_yuki_2');
        }
    }
    if (B.hazards.includes('rockfall')) {
        E.nextRock -= dt * (0.5 + s);
        if (E.nextRock <= 0 && !calm) {
            E.nextRock = 4 + E.rng() * 3;
            const a = E.rng() * 6.28, r = 1 + E.rng() * 7;
            addStrike(E, p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, 1.4 * tele, 'rock', 32, 2.4);
        }
    }
    if (B.hazards.includes('gust')) {
        const g = E.gust;
        g.next -= dt;
        if (g.t > 0) g.t -= dt;
        if (g.next <= 0 && !calm) {
            g.next = 9 + E.rng() * 7 - s * 3;
            const a = E.rng() * 6.28, f = 7 + s * 7;
            g.x = Math.sin(a) * f; g.z = Math.cos(a) * f; g.t = 2.5;
            ev(E, 'gust', { x: g.x, z: g.z });
        }
    }
    for (const k of E.strikes) {
        k.t -= dt;
        if (k.t > 0) continue;
        k.done = true;
        if (k.kind === 'barrage') { explode(E, k.x, k.y + 0.5, k.z, k.r, k.dmg, 'player', 'barrage'); continue; }
        ev(E, k.kind === 'bolt' ? 'bolt' : 'rock', { x: k.x, y: k.y, z: k.z, r: k.r });
        if (Math.hypot(p.x - k.x, p.z - k.z) < k.r && p.y < k.y + 4) hurtPlayer(E, k.dmg, k.x, k.z, k.kind);
        for (const e of E.enemies) if (!e.dead && Math.hypot(e.x - k.x, e.z - k.z) < k.r + e.r) damageEnemy(E, e, k.dmg * 1.5, 'storm');
    }
    E.strikes = E.strikes.filter((k) => !k.done);
    // vents: rumble, glow, then a column of fire and ash
    for (const v of E.vents) {
        v.t -= dt;
        if (v.state === 'idle' && v.t <= 0) {
            if (calm) { v.t = 1; continue; }
            v.state = 'warn'; v.t = 1.4 * tele;
            if (Math.hypot(v.x - p.x, v.z - p.z) < 30) ev(E, 'vent_warn', { x: v.x, y: v.y, z: v.z });
        } else if (v.state === 'warn' && v.t <= 0) {
            v.state = 'erupt'; v.t = 1.6;
            ev(E, 'vent', { x: v.x, y: v.y, z: v.z });
        } else if (v.state === 'erupt') {
            if (Math.hypot(v.x - p.x, v.z - p.z) < 1.9 && p.y < v.y + 6) { v.hurtT = (v.hurtT || 0) - dt; if (v.hurtT <= 0) { v.hurtT = 0.25; hurtPlayer(E, 8, v.x, v.z, 'vent'); p.vy = Math.max(p.vy, 7); } }
            for (const e of E.enemies) if (!e.dead && Math.hypot(e.x - v.x, e.z - v.z) < 1.9 + e.r) damageEnemy(E, e, 40 * dt, 'vent');
            if (v.t <= 0) { v.state = 'idle'; v.t = 5 + E.rng() * 5 - s * 2; }
        }
    }
    // spore puffs: swell when you come close, then burst into a toxic cloud
    for (const f of E.puffs) {
        f.t -= dt;
        const d = Math.hypot(f.x - p.x, f.z - p.z);
        if (f.state === 'ready' && d < 3.2) { f.state = 'swell'; f.t = 0.75 * tele; ev(E, 'puff_warn', { x: f.x, y: f.y, z: f.z }); }
        else if (f.state === 'swell' && f.t <= 0) {
            f.state = 'cloud'; f.t = 4;
            ev(E, 'puff', { x: f.x, y: f.y, z: f.z });
        } else if (f.state === 'cloud') {
            if (d < 3.6) { f.hurtT = (f.hurtT || 0) - dt; if (f.hurtT <= 0) { f.hurtT = 0.5; hurtPlayer(E, 6, f.x, f.z, 'toxic'); } }
            if (f.t <= 0) { f.state = 'regrow'; f.t = 11; }
        } else if (f.state === 'regrow' && f.t <= 0) f.state = 'ready';
    }
}

function addStrike(E, x, z, t, kind, dmg, r) {
    const c = cellAt(E.L, x, z);
    if (c < 0 || E.L.solid[c]) return;
    const y = E.L.floor[c];
    E.strikes.push({ x, y, z, t, kind, dmg, r });
    ev(E, 'strike_warn', { x, y, z, t, r, kind });
}

function stepOxygen(E, dt) {
    const p = E.player;
    if (p.dead) return;
    p.o2 = Math.max(0, p.o2 - dt);
    if (p.o2 < p.o2Max * 0.25) radio(E, 'o2', 'Suit oxygen is low. Get back to the dropship.', 'vo_yuki_5');
    if (p.o2 <= 0) {
        E.o2T = (E.o2T || 0) - dt;
        if (E.o2T <= 0) { E.o2T = 1; hurtPlayer(E, O2.dps, p.x, p.z, 'o2'); }
    }
}

// ==================================================================== result

export function result(E) {
    const p = E.player;
    const ok = E.outcome === 'extracted';
    const podDone = E.objectives.some((o) => o.kind === 'pod' && o.done);
    const rescued = ok && podDone ? E.spec.survivors.filter((sid) => !E.lost.includes(sid)).slice(0, E.spec.seats) : [];
    return {
        outcome: E.outcome,
        rescued,
        lost: E.lost.slice(),
        loot: { ...E.loot },
        ammo: { shell: p.ammo.shell || 0, rivet: p.ammo.rivet || 0, cell: p.ammo.cell || 0 },
        hp: p.hp,
        kills: E.stats.kills,
        core: E.core && ok,
        objectives: E.objectives.filter((o) => o.done).length,
        objectivesTotal: E.objectives.length,
        time: E.t,
    };
}

export { aimDir, STEP, CELL };
