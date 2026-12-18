/**
 * simtest.mjs — headless checks of LANTERNFALL's simulation. No browser.
 *
 *   node game-179/dev/simtest.mjs                         # everything (about two minutes)
 *   ONLY=purity,levels,rules,campaign,endings,determinism node game-179/dev/simtest.mjs
 *   ONLY=expeditions,balance SEEDS=8 VERBOSE=1 node game-179/dev/simtest.mjs
 *
 * 1. purity: js/sim, js/rng.js and js/config.js never touch the DOM, a renderer, storage,
 *    Math.random or the clock, and never import the view, the UI or the audio.
 * 2. levels: every mission type in every biome on many seeds generates a valid map (every
 *    objective and the landing zone reachable on foot and back), with the right objectives,
 *    no enemy on the landing pad, Sable only at the TEMPEST site.
 * 3. rules (surface): Quake movement (acceleration to run speed, friction, jumping, air control
 *    that can out-run the ground speed), holding USE completes objectives, a rescue becomes an
 *    extraction at the pod, the dropship lifts after the hold, lava and an empty suit hurt,
 *    downed and aborted drops end, guns spend ammo and fall back to the pistol.
 * 4. campaign (orbit): crew stations and the away-team limit, ward capacity, upgrades, refining,
 *    research gating and progress, the cure, the TEMPEST choice, launch fuel, a night's illness
 *    and decline, the Corsairs' search, the day limit.
 * 5. endings: each of the five endings from a constructed campaign.
 * 6. determinism: the same seed and bots give the same campaign; a save round trip mid-campaign
 *    plays on identically; an unknown save version is rejected.
 * 7. expeditions: the surface bot plays every mission type in every biome (SEEDS each).
 * 8. balance: the ship and surface bots play whole campaigns in three styles (hope, balance,
 *    corp) on SEEDS seeds; the table is printed and the endings must vary.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const SEEDS = +(process.env.SEEDS || 4);
const want = (name) => !ONLY.length || ONLY.includes(name);

const CF = await import('../js/config.js');
const Gm = await import('../js/sim/game.js');
const Bt = await import('../js/sim/bot.js');
const Lv = await import('../js/sim/level.js');
const Fp = await import('../js/sim/fps.js');
const Cp = await import('../js/sim/campaign.js');
const Pl = await import('../js/sim/player.js');
const D = await import('../js/sim/data.js');
const Wd = await import('../js/sim/world.js');
const En = await import('../js/sim/enemies.js');
const Cb = await import('../js/sim/combat.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const DT = CF.STEP;
const inp = (o = {}) => ({ ...Pl.NO_INPUT, ...o });
const TYPES = ['rescue', 'recon', 'resource', 'clash', 'final'];
const BIOMES = Object.keys(D.BIOMES);

function spec(o = {}) {
    return {
        seed: 11, type: 'rescue', biome: 'ash', threat: 2, day: 3, survivors: [0, 5, 11], seats: 4, pod: 1,
        away: ['okafor', 'asante'], abilities: ['stim', 'sonar'], guns: ['pistol', 'shotgun'],
        ammo: { shell: 16, rivet: 120, cell: 6 }, armor: 0, o2: 260, hp: 100, research: {}, mission: null, title: 'test', key: 'test',
        ...o,
    };
}
/** A quiet expedition: no enemies, no weather, invulnerable unless asked, already landed. */
function quiet(o = {}, { god = true } = {}) {
    const E = Fp.newExpedition(spec(o));
    E.enemies.length = 0; E.vents.length = 0; E.puffs.length = 0;
    E.lullT = 1e9; E.gust.next = 1e9; E.nextBolt = 1e9; E.nextRock = 1e9;
    E.god = god;
    while (E.phase === 'drop') Fp.stepExpedition(E, inp(), DT);
    E.events.length = 0;
    return E;
}
/** Make the whole map one open, flat floor (movement checks without walls or slopes). */
function flatten(E) {
    const L = E.L, p = E.player;
    for (let i = 0; i < L.N; i++) { L.solid[i] = 0; L.liquid[i] = 0; L.floor[i] = 0; if (L.top) L.top[i] = 0; }
    p.y = 0; p.x = L.W * CF.CELL / 2; p.z = L.H * CF.CELL / 2; p.yaw = 0; p.vx = p.vz = p.vy = 0;
}
const run = (E, input, secs) => { for (let t = 0; t < secs && E.phase !== 'done'; t += DT) { Fp.stepExpedition(E, typeof input === 'function' ? input(E) : input, DT); E.lullT = Math.max(E.lullT, 1); } };
const hspeed = (p) => Math.hypot(p.vx, p.vz);

// ====================================================================== 1. purity
if (want('purity')) {
    section('purity');
    const files = [...fs.readdirSync(path.join(ROOT, 'js/sim')).map((f) => 'js/sim/' + f), 'js/rng.js', 'js/config.js'];
    const banned = [
        [/\bdocument\b/, 'document'], [/\bwindow\b/, 'window'], [/Math\.random/, 'Math.random'], [/\bDate\b/, 'Date'],
        [/\bperformance\b/, 'performance'], [/localStorage|sessionStorage/, 'storage'], [/from ['"]three/, 'three.js'],
        [/from ['"]\.\.\/(view|ui|audio|input|save|main)/, 'a view/UI import'], [/requestAnimationFrame|setTimeout|setInterval/, 'a timer'],
    ];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
        for (const [re, what] of banned) ok(!re.test(src), `${f} has no ${what}`);
    }
}

// ====================================================================== 2. levels
if (want('levels')) {
    section('levels');
    const t0 = Date.now();
    for (const type of TYPES) for (const biome of BIOMES) for (let s = 1; s <= 6; s++) {
        const sp = spec({ seed: s * 7919 + biome.length, type, biome, threat: 1 + (s % 4) });
        const L = Lv.generateLevel(sp);
        const tag = `${type}/${biome}#${s}`;
        ok(Lv.validate(L).ok, `${tag}: every objective and the landing zone are reachable on foot and back`);
        const kinds = L.objectives.map((o) => o.kind).sort().join(',');
        const wantKinds = { rescue: 'pod', recon: 'blackbox,scan,scan', resource: 'node,node,node,node', clash: 'core', final: 'tempest' }[type];
        ok(kinds === wantKinds, `${tag}: objectives are ${wantKinds} (got ${kinds})`);
        const sx = Wd.cellX(L, L.start), sz = Wd.cellZ(L, L.start);
        ok(L.enemies.every((e) => Math.hypot(Wd.cellX(L, e.cell) - sx, Wd.cellZ(L, e.cell) - sz) > 12), `${tag}: no enemy within 12 m of the landing pad`);
        ok(L.enemies.some((e) => e.type === 'sable') === (type === 'final'), `${tag}: Sable is at the TEMPEST site and nowhere else`);
        ok(!L.liquid[L.start] && !L.solid[L.start], `${tag}: the landing pad is dry ground`);
    }
    console.log(`  ${TYPES.length * BIOMES.length * 6} maps in ${Date.now() - t0} ms`);
}

// ====================================================================== 3. surface rules
if (want('rules')) {
    section('surface rules');
    // movement
    {
        const E = quiet({ abilities: ['stim', 'barrage'] });          // no Sonar: it adds 10% speed
        flatten(E);
        const p = E.player;
        run(E, inp({ my: 1 }), 0.35);
        ok(hspeed(p) > CF.PLAYER.speed * 0.85 && hspeed(p) <= CF.PLAYER.speed * 1.05, `running reaches the run speed quickly (${hspeed(p).toFixed(2)} of ${CF.PLAYER.speed})`);
        run(E, inp(), 0.4);
        ok(hspeed(p) < 0.5, `ground friction stops you when you let go (${hspeed(p).toFixed(2)})`);
        ok(p.ground, 'standing on the ground');
        run(E, inp({ jump: true }), DT * 2);
        ok(!p.ground && p.vy > 0, 'jump leaves the ground going up');
        let landed = false;
        for (let t = 0; t < 2 && !landed; t += DT) { Fp.stepExpedition(E, inp(), DT); landed = p.ground; }
        ok(landed, 'and gravity brings you back within 2 s');
    }
    // air control: strafe-jumping can out-run the ground speed (Quake's air acceleration)
    {
        const E = quiet({ abilities: ['stim', 'barrage'] });
        const p = E.player;
        flatten(E);
        run(E, inp({ my: 1 }), 0.5);
        let best = 0;
        for (let hop = 0; hop < 14; hop++) {
            const dir = hop % 2 ? 1 : -1;
            for (let t = 0; t < 0.62; t += DT) {
                const v = Math.atan2(p.vx, -p.vz);
                const yawTo = v + dir * 0.75;         // aim ahead of the velocity, strafe into the turn
                const d = ((yawTo - p.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
                Fp.stepExpedition(E, inp({ my: 1, mx: dir, jump: true, dyaw: Math.max(-0.05, Math.min(0.05, d)) }), DT);
                best = Math.max(best, hspeed(p));
            }
        }
        ok(best > CF.PLAYER.speed * 1.08, `strafe-jumping builds speed past the run speed (${best.toFixed(2)} vs ${CF.PLAYER.speed})`);
    }
    // using objectives; a rescue turns into an extraction at the pod; the dropship lifts after the hold
    {
        const E = quiet({ type: 'rescue' });
        const p = E.player, o = E.objectives[0];
        p.x = o.x + 1.2; p.z = o.z; p.y = o.y;
        run(E, inp({ use: true }), CF.POD_HOLD + 0.6);
        ok(o.done, 'holding USE at the pod stabilises it');
        ok(E.phase === 'extract', 'and the extraction starts');
        ok(Math.hypot(E.extract.x - o.x, E.extract.z - o.z) < 4, 'at the pod');
        p.x = E.extract.x; p.z = E.extract.z; p.y = E.extract.y;
        for (let t = 0; t < CF.EXTRACT.hold + 12 && E.phase !== 'done'; t += DT) { Fp.stepExpedition(E, inp(), DT); p.hp = 100; }
        ok(E.phase === 'done' && E.outcome === 'extracted', `holding the landing zone ends in extraction (${E.outcome})`);
        const r = Fp.result(E);
        ok(r.rescued.length === 3 && r.lost.length === 0, `everyone aboard (${r.rescued.length} rescued, ${r.lost.length} lost)`);
    }
    {
        const E = quiet({ type: 'rescue', seats: 2 });
        const o = E.objectives[0], p = E.player;
        p.x = o.x + 1.2; p.z = o.z;
        run(E, inp({ use: true }), CF.POD_HOLD + 0.6);
        p.x = E.extract.x; p.z = E.extract.z;
        for (let t = 0; t < CF.EXTRACT.hold + 12 && E.phase !== 'done'; t += DT) { Fp.stepExpedition(E, inp(), DT); p.hp = 100; }
        ok(Fp.result(E).rescued.length === 2, 'the dropship carries only as many as it has seats');
    }
    for (const type of ['recon', 'resource', 'clash']) {
        const E = quiet({ type, biome: 'volcanic' });
        const p = E.player;
        for (const o of E.objectives) {
            p.x = o.x + 1; p.z = o.z; p.y = o.y;
            run(E, inp({ use: true }), 5);
        }
        ok(E.objectives.every((o) => o.done), `${type}: holding USE at every objective completes them`);
        ok(E.phase === 'extract' || Fp.goal(E).label.includes('landing'), `${type}: then the HUD points back to the landing zone`);
    }
    {
        const E = quiet({ type: 'final', biome: 'marsh' });
        const o = E.objectives[0], p = E.player;
        p.x = o.x + 1; p.z = o.z;
        const sable = Fp.newExpedition(spec({ type: 'final', biome: 'marsh' })).enemies.find((e) => e.type === 'sable');
        E.enemies.push({ ...sable, alert: false, state: 'idle', stun: 1e9 });
        run(E, inp({ use: true }), 5);
        ok(!o.done, 'TEMPEST cannot be recovered while Sable stands');
        E.enemies.length = 0;
        run(E, inp({ use: true }), 5);
        ok(o.done, 'and can be once she falls');
    }
    // hazards
    {
        const E = quiet({ biome: 'volcanic' }, { god: false });
        const lava = [...E.L.liquid.keys()].find((i) => E.L.liquid[i] === 1 && !E.L.solid[i]);
        if (ok(lava !== undefined, 'a volcanic map has lava')) {
            const p = E.player;
            p.x = Wd.cellX(E.L, lava); p.z = Wd.cellZ(E.L, lava); p.y = E.L.floor[lava];
            const hp = p.hp;
            run(E, inp(), 1.2);
            ok(p.hp < hp - 10, `standing in lava hurts (${hp} → ${p.hp.toFixed(0)})`);
        }
    }
    {
        const E = quiet({}, { god: false });
        E.player.o2 = 0;
        const hp = E.player.hp;
        run(E, inp(), 3);
        ok(E.player.hp < hp, 'an empty suit hurts');
    }
    {
        const E = quiet({}, { god: false });
        E.player.hp = 0.5; E.player.armor = 0;
        E.god = false;
        // a stray blaster bolt
        const p = E.player;
        E.proj.push({ id: 9999, owner: 'enemy', kind: 'blaster', x: p.x + 1.5, y: p.y + 1.1, z: p.z, vx: -30, vy: 0, vz: 0, dmg: 10, r: 0.2, life: 2, grav: 0, splash: 0 });
        run(E, inp(), 4);
        ok(E.phase === 'done' && E.outcome === 'downed', `a hit at half a hit point downs the commander (${E.outcome})`);
    }
    {
        const E = quiet();
        Fp.abort(E);
        run(E, inp(), 0.5);
        ok(E.phase === 'done' && E.outcome === 'aborted', 'emergency extraction ends the drop');
        ok(Fp.result(E).rescued.length === 0, 'and the pod is left behind');
    }
    // a flier shot out of the air falls to the floor (it used to hang where it died)
    {
        const E = quiet();
        flatten(E);
        const p = E.player;
        const ray = En.spawnEnemy(E, 'ray', p.x + 6, p.z);
        run(E, inp(), 0.5);
        const floorY = () => Wd.supportAt(E, ray.x, ray.z, ray.r).floor;
        ok(!ray.dead && ray.y > floorY() + 2, `a Stormray flies above the floor (${(ray.y - floorY()).toFixed(1)} m up)`);
        Cb.damageEnemy(E, ray, 1e4);
        ok(ray.dead, 'and dies to a big enough hit');
        run(E, inp(), 1.5);
        ok(Math.abs(ray.y - floorY()) < 0.01, `and its body falls to the floor within 1.5 s (${(ray.y - floorY()).toFixed(2)} m up)`);
    }
    // guns
    {
        const E = quiet({ ammo: { shell: 2, rivet: 0, cell: 0 } });
        const p = E.player;
        run(E, inp({ slot: 1 }), DT * 2);
        ok(Pl.gunOf(p).id === 'shotgun', 'slot 2 selects the scattergun');
        run(E, inp({ fire: true }), 3);
        ok(p.ammo.shell === 0, 'firing spends shells');
        ok(Pl.gunOf(p).id === 'pistol', 'and an empty gun falls back to the pistol');
    }
}

// ====================================================================== 4. campaign rules
if (want('campaign')) {
    section('campaign rules');
    const G = Gm.newGame(5);
    const C = G.C;
    ok(C.offers.length >= 3 && C.offers.some((o) => o.type === 'rescue'), 'day 1 offers missions, a rescue among them');
    ok(C.comms.length >= 3, 'and the opening comms are queued');
    ok(Gm.act(G, { type: 'assign', id: 'okafor', station: 'away' }) === true, 'a crew member can join the away team');
    ok(typeof Gm.act(G, { type: 'assign', id: 'brandt', station: 'away' }) === 'string', 'but only two go down');
    Gm.act(G, { type: 'assign', id: 'okafor', station: 'medbay' });
    C.res.materials = 3;
    ok(typeof Gm.act(G, { type: 'upgrade', id: 'lance' }) === 'string', 'an upgrade needs its materials');
    C.res.materials = 8;
    const mats = C.res.materials;
    ok(Gm.act(G, { type: 'upgrade', id: 'shotgun' }) === true && C.res.materials === mats - 4 && C.upgrades.shotgun === 1, 'buying the scattergun spends 4 materials');
    ok(typeof Gm.act(G, { type: 'upgrade', id: 'shotgun' }) === 'string', 'and it cannot be bought twice');
    const fuel = C.res.fuel;
    ok(Gm.act(G, { type: 'refine' }) === true && C.res.fuel === Math.min(100, fuel + 12), 'refining turns 2 materials into 12 fuel');
    ok(typeof Gm.act(G, { type: 'refine' }) === 'string', 'once a day');
    ok(typeof Gm.act(G, { type: 'research', id: 'cure' }) === 'string', 'the cure cannot be researched before isolating the agent');
    ok(typeof Gm.act(G, { type: 'dose', kind: 'surv', id: 13 }) === 'string', 'no doses before there is a cure');
    ok(typeof Gm.act(G, { type: 'fate', fate: 'corp' }) === 'string', 'no TEMPEST choice without the core');

    // wards
    for (const sid of [1, 4, 13, 0, 5, 11]) { C.surv[sid].where = 'holding'; }
    let placed = 0;
    for (const sid of [1, 4, 13, 0, 5]) if (Gm.act(G, { type: 'move', sid, where: 'bed' }) === true) placed++;
    ok(placed === C.cap.beds, `beds hold ${C.cap.beds}`);
    ok(Gm.act(G, { type: 'move', sid: 11, where: 'quarantine' }) === true, 'quarantine takes a patient');
    ok(typeof Gm.act(G, { type: 'move', sid: 7, where: 'bed' }) === 'string', 'nobody can be moved who is not aboard');

    // a night: holding declines, beds heal, the illness advances, the Corsairs search
    const holdHp = C.surv[5].where === 'holding' ? C.surv[5].hp : null;
    const bedSid = C.surv.findIndex((s) => s.where === 'bed' && s.stage < 0);
    const bedHp = C.surv[bedSid].hp;
    const pir = C.pirate;
    const day = C.day;
    ok(Gm.act(G, { type: 'hold' }) === true && C.day === day + 1, 'holding orbit passes the night');
    if (holdHp !== null) ok(C.surv[5].hp < holdHp || C.surv[5].where !== 'holding', `a patient in holding declines (${holdHp} → ${C.surv[5].hp})`);
    ok(C.surv[bedSid].hp > bedHp || C.surv[bedSid].where === 'recovered', `a patient in a bed heals (${bedHp} → ${C.surv[bedSid].hp})`);
    ok(C.pirate > pir, `the Corsairs search overnight (${pir} → ${C.pirate})`);

    // research progress
    {
        const G2 = Gm.newGame(6); const C2 = G2.C;
        C2.clues = 3;
        Gm.act(G2, { type: 'research', id: 'identify' });
        for (let k = 0; k < 3 && !Cp.hasResearch(C2, 'identify'); k++) Gm.act(G2, { type: 'hold' });
        ok(Cp.hasResearch(C2, 'identify'), 'with 3 clues and a scientist, identification finishes in a few nights');
        C2.clues = 0;
        Gm.act(G2, { type: 'research', id: 'isolate' });
        const before = C2.research.progress.isolate || 0;
        Gm.act(G2, { type: 'hold' });
        ok((C2.research.progress.isolate || 0) === before, 'isolating stalls without samples');
    }
    // the cure
    {
        const G3 = Gm.newGame(7); const C3 = G3.C;
        C3.research.done.push('identify', 'isolate', 'cure');
        C3.surv[13].where = 'quarantine';
        const med = C3.res.med;
        ok(Gm.act(G3, { type: 'dose', kind: 'surv', id: 13 }) === true && C3.surv[13].stage === -1 && C3.res.med === med - 2, 'a cure dose clears the illness for 2 med');
        ok(typeof Gm.act(G3, { type: 'dose', kind: 'surv', id: 13 }) === 'string', 'and is refused for the healthy');
    }
    // TEMPEST fates
    for (const [fate, check] of [['corp', (C) => C.corp > 80], ['cure', (C) => C.res.catalyst === 1], ['destroy', (C) => C.tempest === 'destroyed']]) {
        const G4 = Gm.newGame(8); const C4 = G4.C;
        C4.tempest = 'held';
        ok(typeof Gm.act(G4, { type: 'launch', k: 0 }) === 'string', 'no launch while the core is undecided');
        ok(Gm.act(G4, { type: 'fate', fate }) === true && check(C4), `the core can go to ${fate}`);
    }
    // launching
    {
        const G5 = Gm.newGame(9); const C5 = G5.C;
        const o = C5.offers[0], f = C5.res.fuel;
        ok(Gm.act(G5, { type: 'launch', k: 0 }) === true && G5.mode === 'expedition' && C5.res.fuel === f - o.fuel, 'launching spends the fuel and drops to the surface');
        ok(G5.E.spec.type === o.type && G5.E.spec.biome === o.biome, 'to the offered mission');
        ok(typeof Gm.act(G5, { type: 'hold' }) === 'string', 'no holding orbit while on the surface');
        C5.res.fuel = 0;
        const G6 = Gm.newGame(9); G6.C.res.fuel = 2;
        ok(typeof Gm.act(G6, { type: 'launch', k: 0 }) === 'string', 'no launch without the fuel');
    }
    // the day limit
    {
        const G7 = Gm.newGame(10);
        for (let k = 0; k < 30 && G7.mode !== 'end'; k++) Gm.act(G7, { type: 'hold' });
        ok(G7.mode === 'end' && G7.C.day === CF.DAYS + 1, `the campaign ends after ${CF.DAYS} days`);
        ok(D.ENDINGS[G7.C.ending.id], `with an ending (${G7.C.ending.id})`);
    }
}

// ====================================================================== 5. endings
if (want('endings')) {
    section('endings');
    const make = (saved, tempest, pirate = 40) => {
        const C = Cp.newCampaign();
        C.surv.forEach((s, i) => { s.where = i < saved ? 'recovered' : 'dead'; s.stage = -1; });
        C.tempest = tempest; C.pirate = pirate;
        return Cp.decideEnding(C).id;
    };
    ok(make(12, 'cure') === 'lantern', 'survivors saved and the weapon kept from everyone: Lantern Light');
    ok(make(9, 'corp') === 'company', 'the weapon delivered with fewer saved: Company Commendation');
    ok(make(11, 'corp') === 'balance', 'the weapon delivered and ten or more saved: Both Hands Full');
    ok(make(10, 'pirates') === 'ash', 'the Corsairs took it: Ash Tide');
    ok(make(10, 'lost', 85) === 'ash', 'left in the marsh with the Corsairs close: Ash Tide');
    ok(make(10, 'lost', 40) === 'lantern', 'left in the marsh with the Corsairs far behind: Lantern Light');
    ok(make(3, 'destroyed') === 'dark', 'too few saved: Dark Lantern');
    {
        const C = Cp.newCampaign();
        C.surv.forEach((s) => { s.where = 'recovered'; s.stage = 2; });
        ok(Cp.decideEnding(C).fates.every((f) => f.fate === 'lost'), 'without a cure, the critically ill do not survive the trip home');
    }
    for (const id of Object.keys(D.ENDINGS)) ok(fs.existsSync(path.join(ROOT, 'assets/art', D.ENDINGS[id].art + '.jpg')), `${id} has its art`);
}

// ====================================================================== campaign driver
function playCampaign(seed, style, { stopDay = 99 } = {}, G = Gm.newGame(seed)) {
    const log = [];
    let guard = 0;
    while (G.mode !== 'end' && G.C.day < stopDay && guard++ < 200) {
        if (G.mode === 'ship') {
            const d = Bt.shipBotDay(G, style);
            if (Gm.act(G, d) !== true) Gm.act(G, { type: 'hold' });
        } else if (G.mode === 'expedition') {
            const bot = Bt.makeFpsBot();
            const sp = G.E.spec;
            let n = 0;
            while (G.mode === 'expedition' && n++ < 120 * 900) Gm.stepGame(G, Bt.fpsBotInput(G.E, bot, DT), DT);
            if (G.mode === 'expedition') { Gm.act(G, { type: 'abort' }); for (let k = 0; k < 600; k++) Gm.stepGame(G, inp(), DT); }
            const r = G.lastResult;
            log.push(`d${sp.day} ${sp.type}/${sp.biome} ${r.outcome} ${Math.round(r.time)}s hp${Math.round(r.hp)} +${r.rescued.length}`);
        } else if (G.mode === 'debrief') {
            if (G.C.tempest === 'held') Gm.act(G, { type: 'fate', fate: style === 'hope' ? 'cure' : 'corp' });
            Gm.act(G, { type: 'continue' });
        }
        G.events.length = 0;
        G.C.comms.length = 0;
    }
    return { G, log };
}

// ====================================================================== 6. determinism
if (want('determinism')) {
    section('determinism');
    const a = playCampaign(21, 'balance', { stopDay: 5 }).G;
    const b = playCampaign(21, 'balance', { stopDay: 5 }).G;
    ok(JSON.stringify(Gm.serialize(a)) === JSON.stringify(Gm.serialize(b)), 'the same seed and bots give the same campaign');
    // a save round trip on day 3 plays on identically
    const x = playCampaign(22, 'hope', { stopDay: 3 }).G;
    const saved = JSON.parse(JSON.stringify(Gm.serialize(x)));
    const y = Gm.deserialize(saved);
    ok(JSON.stringify(Gm.serialize(y)) === JSON.stringify(saved), 'serialize → deserialize → serialize is the identity');
    const xe = playCampaign(0, 'hope', { stopDay: 7 }, x).G;
    const ye = playCampaign(0, 'hope', { stopDay: 7 }, y).G;
    ok(JSON.stringify(Gm.serialize(xe)) === JSON.stringify(Gm.serialize(ye)), 'and the loaded copy plays on exactly like the original');
    let threw = false;
    try { Gm.deserialize({ ...saved, v: 99 }); } catch { threw = true; }
    ok(threw, 'an unknown save version is rejected');
    threw = false;
    try { Gm.deserialize(null); } catch { threw = true; }
    ok(threw, 'and so is nothing at all');
    // a surface drop is deterministic too
    const run2 = () => { const E = Fp.newExpedition(spec({ seed: 77, type: 'clash', biome: 'storm', threat: 3 })); const bot = Bt.makeFpsBot(); for (let n = 0; n < 120 * 40; n++) Fp.stepExpedition(E, Bt.fpsBotInput(E, bot, DT), DT); return JSON.stringify([E.player.x, E.player.z, E.player.hp, E.enemies.map((e) => [e.x, e.z, e.hp])]); };
    ok(run2() === run2(), 'a drop with the same seed and bot plays out the same');
}

// ====================================================================== 7. expeditions
if (want('expeditions')) {
    section('expeditions (surface bot)');
    const rows = [];
    let total = 0, won = 0;
    for (const type of TYPES) for (const biome of BIOMES) {
        let w = 0, t = 0, hp = 0;
        const n = Math.max(2, Math.ceil(SEEDS / 2));
        for (let s = 1; s <= n; s++) {
            const late = type === 'final' || type === 'clash';
            const E = Fp.newExpedition(spec({
                seed: s * 131 + biome.length * 7, type, biome, threat: late ? 3 : 2,
                guns: late ? ['pistol', 'shotgun', 'rifle'] : ['pistol', 'shotgun'], armor: late ? 40 : 0,
                abilities: ['stim', 'barrage'], away: ['okafor', 'grieve'],
            }));
            const bot = Bt.makeFpsBot();
            let bad = 0;
            for (let k = 0; k < 120 * 600 && E.phase !== 'done'; k++) {
                Fp.stepExpedition(E, Bt.fpsBotInput(E, bot, DT), DT);
                E.events.length = 0;
                const p = E.player;
                if (!Number.isFinite(p.x + p.z + p.y + p.hp) || p.hp > 300) bad++;
                for (const e of E.enemies) if (!Number.isFinite(e.x + e.z + e.y + e.hp)) bad++;
            }
            ok(!bad, `${type}/${biome}#${s}: the commander's and every enemy's state stays finite`);
            const r = Fp.result(E);
            if (r.outcome === 'extracted') w++;
            t += r.time; hp += r.hp;
        }
        rows.push(`  ${(type + '/' + biome).padEnd(18)} ${w}/${n} won  ${Math.round(t / n)}s  hp ${Math.round(hp / n)}`);
        if (type !== 'final') { total += n; won += w; }
    }
    console.log(rows.join('\n'));
    ok(won / total >= 0.6, `the surface bot wins most ordinary drops (${won}/${total})`);
}

// ====================================================================== 8. balance
if (want('balance')) {
    section('balance (whole campaigns)');
    const endings = {};
    for (const style of ['hope', 'balance', 'corp']) {
        let saved = 0;
        const ends = {};
        const t0 = Date.now();
        for (let s = 1; s <= SEEDS; s++) {
            const { G, log } = playCampaign(s * 101, style);
            ok(G.mode === 'end' && G.C.ending, `${style}#${s}: the campaign reaches an ending`);
            const e = G.C.ending;
            saved += e.saved;
            ends[e.id] = (ends[e.id] || 0) + 1;
            endings[e.id] = (endings[e.id] || 0) + 1;
            if (process.env.VERBOSE) console.log(`  ${style}#${s} ${e.id} saved ${e.saved} weapon ${e.weapon} pirates ${G.C.pirate} research ${G.C.research.done.join(',')}\n    ${log.join('\n    ')}`);
        }
        console.log(`  ${style.padEnd(8)} saved ${(saved / SEEDS).toFixed(1)}/16 · endings ${JSON.stringify(ends)} · ${Date.now() - t0} ms`);
        if (style === 'hope') ok(saved / SEEDS >= 7, 'putting survivors first saves at least seven on average');
        if (style === 'corp') ok((ends.company || 0) + (ends.balance || 0) >= 1, 'chasing the weapon can deliver it to the company');
    }
    ok(Object.keys(endings).length >= 3, `the endings vary (${Object.keys(endings).join(', ')})`);
}

console.log(`\n${fails ? `${fails} FAILED` : 'all passed'} · ${checks} checks`);
process.exit(fails ? 1 : 0);
