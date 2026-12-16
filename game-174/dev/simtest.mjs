/**
 * simtest.mjs — headless checks of Lowlight Courier's simulation. No browser.
 *
 *   node game-174/dev/simtest.mjs                  # everything
 *   ONLY=purity,world,rules node game-174/dev/simtest.mjs
 *   SEEDS=24 VERBOSE=1 node game-174/dev/simtest.mjs
 *
 * 1. purity: js/sim (and its data), js/rng.js and js/config.js never touch the DOM, a renderer,
 *    storage, Math.random or the clock, and never import the view, the UI or the audio.
 * 2. world: the generator's proof holds for WORLDS seeds (every town reachable, a haven in reach
 *    of every node, the Choir only behind the last haven, six distinct chapter stops), and every
 *    road is a finite, gentle ribbon.
 * 3. rules: driving, fuel, the ditch, the gun and its modes, pickups, contacts, buying, upgrades,
 *    side jobs, deliveries and chapters, talks, the tow, the town patch-up, the haven floor,
 *    the Choir's barrier and its heart.
 * 4. story: every line the sim can name exists, and every voiced line has a file name.
 * 5. determinism: the same seed and inputs give the same game; a save round trip mid-leg plays
 *    on identically, and a save from another version is refused.
 * 6. bot: whole games at three skills on SEEDS seeds with per-step invariants, and the balance
 *    table with bands the full-skill bot must land in.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');
const ONLY = (process.env.ONLY || '').split(',').filter(Boolean);
const SEEDS = +(process.env.SEEDS || 10);
const WORLDS = +(process.env.WORLDS || 60);
const want = (name) => !ONLY.length || ONLY.includes(name);

const C = await import('../js/config.js');
const Gm = await import('../js/sim/game.js');
const Bt = await import('../js/sim/bot.js');
const Wd = await import('../js/sim/world.js');
const Tk = await import('../js/sim/track.js');
const Dv = await import('../js/sim/drive.js');
const Cr = await import('../js/sim/car.js');
const St = await import('../js/sim/data/story.js');

let fails = 0, checks = 0;
const ok = (cond, msg) => {
    checks++;
    if (!cond) { fails++; console.log('  FAIL', msg); } else if (process.env.VERBOSE) console.log('  ok', msg);
    return cond;
};
const section = (name) => console.log(`\n== ${name}`);
const DT = C.STEP;
const NONE = { x: 0, y: 0, a: false };
const GAS = { x: 0, y: -1, a: false };
const run = (G, inp, secs) => {
    for (let t = 0; t < secs && G.mode === 'drive'; t += DT) Gm.step(G, typeof inp === 'function' ? inp(G) : inp, DT);
};
const evs = (G, type) => G.events.filter((e) => e.type === type);
/** A game sitting on a fresh leg out of the start haven, the road cleared of everything. */
function onRoad(seed = 1, clear = true) {
    const G = Gm.newGame(seed);
    const to = Gm.roadsFrom(G)[0].to;
    Gm.act(G, { t: 'travel', to });
    if (clear) { G.drive.ents = []; G.drive.obs = []; G.drive.picks = []; G.drive.runnerT = G.drive.wraithT = G.drive.droneT = 1e9; }
    G.events.length = 0;
    return G;
}

// ------------------------------------------------------------------ purity
if (want('purity')) {
    section('purity');
    const walk = (dir) => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })
        .flatMap((d) => d.isDirectory() ? walk(dir + '/' + d.name) : [dir + '/' + d.name]);
    const files = ['js/rng.js', 'js/config.js', ...walk('js/sim')];
    for (const f of files) {
        const src = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
        ok(!/\bdocument\.|\bwindow\.|from 'three'|Math\.random|localStorage|performance\.now|Date\.now|new Date|requestAnimationFrame|setTimeout/.test(src), `${f} is pure`);
        ok(!/from '\.\.?\/(\.\.\/)?(view|ui|audio|input|save|main)/.test(src), `${f} never imports the view, UI, audio, input or storage`);
    }
    console.log(`  ${files.length} files checked`);
}

// ------------------------------------------------------------------ world
if (want('world')) {
    section('world');
    let tries = 0, maxTries = 0, legs = 0, badTrack = 0;
    const biomes = {};
    for (let seed = 1; seed <= WORLDS; seed++) {
        const W = Wd.makeWorld(seed);
        tries += W.tries; maxTries = Math.max(maxTries, W.tries);
        const err = Wd.checkWorld(W).join('; ');
        if (!ok(!err, `seed ${seed}: the world's proof holds${err ? ' — ' + err : ''}`)) continue;
        const again = Wd.makeWorld(seed);
        ok(JSON.stringify(Wd.worldPublic(again)) === JSON.stringify(Wd.worldPublic(W)), `seed ${seed}: the same seed builds the same world`);
        for (const E of W.edges) {
            biomes[E.biome] = (biomes[E.biome] || 0) + 1;
            if (seed > 12) continue;          // roads: a dozen worlds is plenty
            legs++;
            const T = Tk.makeTrack(seed * 977 + E.id, E.len, E.biome);
            let bad = false;
            for (let s = 0; s <= E.len; s += 4) {
                const p = Tk.toWorld(T, s, 0), k = Tk.curvAt(T, s);
                if (!Number.isFinite(p.x) || !Number.isFinite(p.z) || !Number.isFinite(k) || Math.abs(k) > 1 / C.CAR.turnRadius) { bad = true; break; }
            }
            if (bad) badTrack++;
        }
    }
    ok(badTrack === 0, `${legs} roads are finite and never bend tighter than the car can turn (${badTrack} bad)`);
    ok(maxTries <= 20, `the generator needs at most 20 tries (most ${maxTries}, mean ${(tries / WORLDS).toFixed(2)})`);
    for (const b of ['ruins', 'coast', 'forest', 'desert', 'wastes', 'choir']) ok(biomes[b] > 0, `${b} roads exist somewhere`);
    console.log(`  ${WORLDS} worlds; roads by biome ${JSON.stringify(biomes)}`);
}

// ------------------------------------------------------------------ rules
if (want('rules')) {
    section('rules');
    // ---- a new game
    let G = Gm.newGame(1);
    ok(G.mode === 'node' && Gm.isHaven(G) && G.at === 0, 'a new game starts at the first haven');
    ok(G.chapter === 0 && G.cargo.some((c) => c.main), 'chapter one starts with its cargo loaded');
    ok(G.fuel === Gm.maxFuel(G) && G.hull === Gm.maxHull(G) && G.ammo === Gm.maxAmmo(G), 'full tank, hull and drum');
    ok(Gm.goal(G) === G.world.chapters[0].to, 'the goal is the first drop');
    ok(!Gm.roadsFrom(G).some((r) => r.to === 1), 'the Choir is locked at the start');
    ok(!Gm.act(G, { t: 'travel', to: 1 }), 'travel to the Choir is refused');
    ok(Gm.act(G, { t: 'gun', mode: 'guard' }) && G.gunMode === 'guard', 'the gun mode can be set between legs');

    // ---- driving
    G = onRoad(1);
    const s0 = G.drive.car.s, f0 = G.fuel;
    run(G, GAS, 4);
    ok(G.drive.car.v > 15 && G.drive.car.v <= Cr.vmax(G) + 0.01, `the throttle reaches speed, under the top speed (${G.drive.car.v.toFixed(1)})`);
    ok(G.drive.car.s > s0 + 40, 'the car moves along the road');
    ok(G.fuel < f0, 'driving burns fuel');
    const v1 = G.drive.car.v;
    run(G, { x: 0, y: 1, a: false }, 1);
    ok(G.drive.car.v < v1 - 10, 'the brake slows the car');
    run(G, NONE, 6);
    ok(G.drive.car.v < 1, 'rolling with no throttle stops the car');
    // steering into the ditch
    G = onRoad(1);
    run(G, GAS, 2);
    run(G, { x: 1, y: -1, a: false }, 4);
    ok(Math.abs(G.drive.car.d) <= C.ROAD.edge + 1e-9, 'the car never leaves the ditch line');
    ok(evs(G, 'scrape').length > 0 && G.hull < Gm.maxHull(G), 'scraping the ditch hurts');
    // a long straight run keeps to the road when the driver lets go of the stick
    G = onRoad(2);
    for (let t = 0; t < 30; t += DT) Gm.step(G, Bt.botInput(G, Bt.makeBot()), DT);
    ok(Math.abs(G.drive.car.d) < C.ROAD.half + 1, `the bot keeps to the road on an empty leg (d ${G.drive.car.d.toFixed(2)})`);
    // out of fuel: the car coasts to a stop and is towed
    G = onRoad(1);
    G.scrap = 100; G.fuel = 0.4;
    run(G, GAS, 20);
    ok(G.mode === 'node' && G.at === G.lastHaven && evs(G, 'stranded')[0]?.cause === 'fuel', 'running dry ends in a tow to the last haven');
    ok(G.scrap === 65 && G.fuel >= Gm.maxFuel(G) * C.RESCUE.fuel - 1e-9, 'the tow costs a share of scrap and leaves a little fuel');
    ok(G.stats.rescues === 1, 'the tow is counted');

    // ---- the gun
    G = onRoad(1);
    G.drive.car.v = 0;
    let e = { id: 99, type: 'shambler', s: G.drive.car.s + 20, d: 6, hp: 2, vs: 0, vd: 0, cd: 0, wake: false, ph: 0 };
    G.drive.ents.push(e);
    G.drive.gun = 'off';
    run(G, { x: 0, y: 0.5, a: false }, 2);
    ok(G.stats.shots === 0, 'OFF never fires');
    G.drive.gun = 'guard'; e.s = G.drive.car.s + 30; e.d = 9;
    for (let t = 0; t < 1; t += DT) { e.s = G.drive.car.s + 30; e.d = 9; Gm.step(G, { x: 0, y: 0.5, a: false }, DT); }
    ok(G.stats.shots === 0, 'GUARD leaves a far roadside shambler alone');
    G.drive.gun = 'auto';
    const a0 = G.ammo;
    run(G, { x: 0, y: 0.5, a: false }, 4);
    ok(e.hp <= 0 && G.ammo < a0, 'AUTO turns, fires and kills it');
    ok(evs(G, 'kill').some((k) => k.what === 'shambler') && G.scrap > 70, 'a kill drops scrap');
    // the action button cycles the mode
    G = onRoad(1);
    G.drive.gun = 'auto';
    Gm.step(G, { x: 0, y: 0, a: true }, DT);
    ok(G.drive.gun === 'guard' && evs(G, 'gunmode').length === 1, 'the action press cycles AUTO → GUARD');
    Gm.step(G, { x: 0, y: 0, a: true }, DT);
    Gm.step(G, { x: 0, y: 0, a: true }, DT);
    ok(G.drive.gun === 'auto', '… → OFF → AUTO');
    // an empty drum clicks
    G = onRoad(1);
    G.ammo = 0;
    G.drive.ents.push({ id: 98, type: 'runner', s: G.drive.car.s + 12, d: 0, hp: 2, vs: 0, vd: 0, cd: 0, wake: true, ph: 0 });
    run(G, NONE, 0.5);
    ok(evs(G, 'dry').length === 1 && G.stats.shots === 0, 'an empty drum clicks once and fires nothing');

    // ---- contacts and pickups
    G = onRoad(1);
    const h0 = G.hull;
    G.drive.gun = 'off';
    G.drive.ents.push({ id: 97, type: 'shambler', s: G.drive.car.s + 8, d: G.drive.car.d, hp: 2, vs: 0, vd: 0, cd: 0, wake: false, ph: 0 });
    run(G, GAS, 2);
    ok(evs(G, 'splat').length === 1 && G.hull < h0, 'running one down splats it and dents the hull');
    G = onRoad(1);
    const fu0 = G.fuel;
    G.drive.ents.push({ id: 96, type: 'wraith', s: G.drive.car.s + 6, d: G.drive.car.d, hp: 4, vs: 0, vd: 0, cd: 0, wake: true, ph: 0 });
    G.drive.gun = 'off';
    run(G, GAS, 1);
    ok(evs(G, 'drain').length === 1 && G.fuel < fu0 - 5 && G.hull === Gm.maxHull(G), 'a wraith drains fuel, not hull');
    G = onRoad(1);
    G.drive.gun = 'off';
    G.drive.ents.push({ id: 95, type: 'brute', s: G.drive.car.s + 10, d: G.drive.car.d, hp: 14, vs: 0, vd: 0, cd: 0, wake: false, ph: 0 });
    run(G, GAS, 1.5);
    ok(evs(G, 'crash').length >= 1 && G.drive.car.v < 15, 'a brute stops the car dead');
    ok(G.drive.ents.find((x) => x.id === 95)?.hp > 0 || evs(G, 'kill').length > 0, 'and survives the first hit unless the car is fast');
    G = onRoad(1);
    G.drive.obs.push({ s: G.drive.car.s + 10, d: G.drive.car.d, r: 1.6, kind: 'wreck', hit: 0, rot: 0 });
    run(G, GAS, 1.5);
    ok(evs(G, 'crash').some((c) => c.what === 'wreck') && G.hull < Gm.maxHull(G), 'a wreck in the lane hurts');
    G = onRoad(1);
    G.fuel = 40; G.ammo = 10; const sc0 = G.scrap;
    for (const [k, i] of [['fuel', 0], ['ammo', 1], ['scrap', 2]]) G.drive.picks.push({ s: G.drive.car.s + 10 + i * 12, d: G.drive.car.d, kind: k, taken: false });
    run(G, GAS, 3);
    ok(G.fuel > 40 && G.ammo === 10 + C.PICKUP.ammo.amount && G.scrap === sc0 + C.PICKUP.scrap.amount, 'fuel, ammo and scrap pickups each add theirs');

    // ---- the road itself: bends, holes, gates, bridges
    {
        // every kind of stretch turns up, where it should
        const kinds = {}, per = {};
        for (const b of ['ruins', 'coast', 'forest', 'desert', 'wastes', 'choir']) for (let i = 0; i < 40; i++) {
            const T = Tk.makeTrack(i * 131 + 7, 1400 + i * 30, b);
            for (const g of T.segs) { kinds[g.kind] = (kinds[g.kind] || 0) + 1; per[b + g.kind] = 1; }
            kinds.bridge = (kinds.bridge || 0) + T.bridges.length;
            if (b === 'choir') per.choirCalm = (per.choirCalm || 0) + T.segs.length + T.bridges.length;
            if (Tk.selfNear(T)) kinds.near = (kinds.near || 0) + 1;
            for (const br of T.bridges) {
                const y0 = Tk.frameAt(T, br.s0).y, y1 = Tk.frameAt(T, br.s1).y, ym = Tk.frameAt(T, (br.s0 + br.s1) / 2).y;
                if (Math.abs(ym - (y0 + y1) / 2) > 0.2) kinds.bentBridge = (kinds.bentBridge || 0) + 1;
            }
        }
        ok(kinds.sharp > 0 && kinds.esses > 0 && kinds.hairpin > 0 && kinds.bridge > 0, `roads have sharp bends, esses, hairpins and bridges (${JSON.stringify(kinds)})`);
        ok(per.foresthairpin && per.coasthairpin && !per.deserthairpin && !per.ruinshairpin, 'hairpins only in the hills (forest, coast)');
        ok(!per.choirCalm, 'the road into the Choir stays straight and wide');
        ok(!kinds.near, 'no road doubles back near itself');
        ok(!kinds.bentBridge, 'bridges are level from bank to bank');
    }
    // a hairpin at full speed carries the car wide; braked, the car holds it
    const hairpinTest = (speed) => {
        for (let seed = 1; seed < 400; seed++) {
            const G = onRoad(seed);
            const T = Dv.trackOf(G), g = T.segs.find((x) => x.kind === 'hairpin' || x.kind === 'sharp');
            if (!g || g.kind !== 'hairpin') continue;
            G.drive.car.s = g.s0 - 30; G.drive.car.v = speed; G.drive.car.d = 0;
            G.drive.holes = []; G.drive.gates = []; G.drive.obs = [];
            let worst = 0;
            const steerFor = (G) => {
                const c = G.drive.car, k = Tk.curvAt(T, c.s + 6);
                return { x: Math.max(-1, Math.min(1, (k * c.v - c.a * 3 - c.d * 0.25) / Math.max(0.05, Math.min(C.CAR.maxYaw, c.v / C.CAR.turnRadius)))), y: c.v > speed ? 0.3 : -0.4, a: false };
            };
            for (let t = 0; t < 5 && G.mode === 'drive'; t += DT) { Gm.step(G, steerFor(G), DT); worst = Math.max(worst, Math.abs(G.drive.car.d)); }
            return { worst, skids: evs(G, 'skid').length };
        }
        return null;
    };
    const fast = hairpinTest(25), slow = hairpinTest(13);
    ok(fast && fast.skids > 0 && fast.worst > C.ROAD.half, `a hairpin at 25 m/s slides the car off the tarmac (${fast?.worst.toFixed(1)} m, ${fast?.skids} skids)`);
    ok(slow && slow.skids === 0 && slow.worst < C.ROAD.half, `at 13 m/s the same hairpin holds (${slow?.worst.toFixed(1)} m)`);
    // potholes
    G = onRoad(1);
    G.drive.holes = []; G.drive.gates = [];
    let hc = G.drive.car;
    hc.v = 20; hc.d = 0;
    G.drive.holes.push({ s: hc.s + 10, d: 0.85, r: 0.6 });
    let hh0 = G.hull;
    run(G, { x: 0, y: -0.3, a: false }, 1.5);
    ok(evs(G, 'hole').filter((e) => e.hard).length === 2 && G.hull < hh0, 'a hole under the right wheels jolts both axles and dents the hull');
    G = onRoad(1); G.drive.holes = []; G.drive.gates = [];
    hc = G.drive.car; hc.v = 20; hc.d = 0;
    G.drive.holes.push({ s: hc.s + 10, d: 0, r: 0.4 });
    hh0 = G.hull;
    run(G, { x: 0, y: -0.3, a: false }, 1.5);
    ok(evs(G, 'hole').length === 0 && G.hull === hh0, 'a small hole between the wheels passes under the car');
    G = onRoad(1); G.drive.holes = []; G.drive.gates = [];
    hc = G.drive.car; hc.v = 4; hc.d = 0;
    G.drive.holes.push({ s: hc.s + 4, d: 0.85, r: 0.6 });
    hh0 = G.hull;
    run(G, NONE, 2);
    ok(evs(G, 'hole').length > 0 && evs(G, 'hole').every((e) => !e.hard) && G.hull === hh0, 'crawling over a hole is only a bump');
    // gates
    const gateRoad = (v) => {
        const G = onRoad(1);
        G.drive.holes = [];
        G.drive.gates = [{ s: G.drive.car.s + 14, kind: 'wood', open: 0, touch: false, burst: false }];
        G.drive.car.v = v; G.drive.car.d = 0;
        return G;
    };
    G = gateRoad(5);
    hh0 = G.hull;
    let gt = 0;
    const gs = G.drive.gates[0].s;
    for (; gt < 20 && G.drive.car.s < gs + 5; gt += DT) Gm.step(G, { x: 0, y: G.drive.car.v < 4 || G.drive.gates[0].touch ? -1 : 0, a: false }, DT);
    ok(evs(G, 'gatepush').length === 1 && evs(G, 'gateopen').length === 1 && G.hull === hh0, 'a gate met slowly is pushed open, no harm done');
    ok(G.drive.car.s > gs && gt < 7, `and the car goes through it (${gt.toFixed(1)} s)`);
    G = gateRoad(5);
    for (let t = 0; t < 4; t += DT) Gm.step(G, NONE, DT);
    ok(G.drive.car.s + C.CAR.length / 2 <= G.drive.gates[0].s + 1e-6 && G.drive.gates[0].open < C.GATE.pass, 'without the throttle the gate stays shut and the car stops at it');
    G = gateRoad(22);
    hh0 = G.hull;
    run(G, GAS, 2.5);
    ok(evs(G, 'crash').some((e) => e.what === 'gate') && G.hull < hh0 - 8 && G.drive.gates[0].burst, 'ramming a gate at speed bursts it and hurts');
    ok(G.drive.car.s > G.drive.gates[0].s, 'but you are through');
    // a bridge's railings
    {
        let done = false;
        for (let seed = 1; seed < 200 && !done; seed++) {
            const G = onRoad(seed);
            const br = Dv.trackOf(G).bridges[0];
            if (!br) continue;
            done = true;
            G.drive.holes = []; G.drive.gates = [];
            Object.assign(G.drive.car, { s: br.s0 + 3, d: 0, v: 15, a: 0 });
            const h1 = G.hull;
            let worst = 0;
            for (let t = 0; t < 2 && G.drive.car.s < br.s1 - 2; t += DT) { Gm.step(G, { x: 1, y: 0, a: false }, DT); worst = Math.max(worst, Math.abs(G.drive.car.d)); }
            ok(worst <= C.ROAD.half + C.RAIL - C.CAR.width / 2 + 1e-6, `the railings keep the car on a bridge (${worst.toFixed(2)} m)`);
            ok(evs(G, 'scrape').length > 0 && G.hull < h1, 'and scraping them hurts');
        }
        ok(done, 'a leg with a bridge was found');
    }
    // Ivy's tips: once a game
    G = gateRoad(5);
    G.drive.gates[0].s = G.drive.car.s + 100;
    run(G, { x: 0, y: -0.3, a: false }, 3);
    ok(evs(G, 'radio').filter((e) => e.id === 'tip_gate').length === 1 && G.tips.tip_gate, 'Ivy warns about the first gate');
    G.events.length = 0;
    G.drive.gates.push({ s: G.drive.car.s + 100, kind: 'wood', open: 0, touch: false, burst: false });
    run(G, { x: 0, y: -0.3, a: false }, 3);
    ok(!evs(G, 'radio').some((e) => e.id === 'tip_gate'), 'and only once');

    // ---- the town and the haven
    G = Gm.newGame(1);
    const town = Gm.roadsFrom(G).find((r) => Gm.node(G, r.to).kind === 'town');
    ok(!!town, 'the first haven has a town next door');
    Gm.act(G, { t: 'travel', to: town.to });
    G.drive.car.s = G.drive.len - 5;
    run(G, GAS, 1);
    ok(G.mode === 'node' && G.at === town.to && G.legs === 1, 'reaching the end of the road arrives');
    ok(Gm.buyable(G, 'ammo').n === 0, 'a town sells no ammo');
    G.hull = 20; G.scrap = 500;
    const rp = Gm.buyable(G, 'repair');
    ok(rp.n === Math.floor(Gm.maxHull(G) * C.PRICE.townRepairTo) - 20, 'a town patches only up to half');
    Gm.act(G, { t: 'buy', what: 'repair' });
    ok(G.hull === Math.floor(Gm.maxHull(G) * C.PRICE.townRepairTo) && G.scrap === 500 - Math.ceil(rp.n * C.PRICE.townRepair), 'the patch-up costs the town price');
    G.fuel = 10;
    Gm.act(G, { t: 'buy', what: 'fuel' });
    ok(G.fuel === 10 + C.PRICE.townFuelMax, 'a town spares only so much fuel');
    ok(!Gm.act(G, { t: 'upgrade', key: 'tank' }), 'no upgrades in a town');
    // the haven
    G = Gm.newGame(3);
    G.scrap = 1000; G.fuel = 5; G.hull = 10; G.ammo = 0;
    for (const w of ['fuel', 'repair', 'ammo']) Gm.act(G, { t: 'buy', what: w });
    ok(G.fuel === Gm.maxFuel(G) && G.hull === Gm.maxHull(G) && G.ammo === Gm.maxAmmo(G), 'a haven fills everything');
    const cost = Gm.upgradeCost(G, 'tank'), mf = Gm.maxFuel(G), sc3 = G.scrap;
    ok(Gm.act(G, { t: 'upgrade', key: 'tank' }) && Gm.maxFuel(G) === mf + C.CAR.tankPerLevel && G.scrap === sc3 - cost, 'a tank upgrade adds capacity for its price');
    ok(G.fuel === mf, 'new tank capacity arrives empty');
    G.scrap = 1e4;
    for (let i = 0; i < 9; i++) Gm.act(G, { t: 'upgrade', key: 'tank' });
    ok(G.up.tank === C.UPGRADES.tank.max && Gm.upgradeCost(G, 'tank') == null, 'upgrades stop at their maximum');
    const mh = Gm.maxHull(G), hh = G.hull;
    Gm.act(G, { t: 'upgrade', key: 'armor' });
    ok(Gm.maxHull(G) === mh + C.CAR.hullPerLevel && G.hull === hh + C.CAR.hullPerLevel, 'armour comes bolted on');
    // charity floor
    G = onRoad(4);
    G.scrap = 5; G.hull = 0.5; G.ammo = 0;
    G.drive.ents.push({ id: 94, type: 'runner', s: G.drive.car.s + 3, d: G.drive.car.d, hp: 2, vs: 0, vd: 0, cd: 0, wake: true, ph: 0 });
    G.drive.gun = 'off';
    run(G, GAS, 2);
    ok(G.mode === 'node' && evs(G, 'charity').length === 1, 'towed in broke: the haven patches you up');
    ok(G.hull >= Gm.maxHull(G) * C.CHARITY.hull - 1e-9 && G.ammo >= Math.round(Gm.maxAmmo(G) * C.CHARITY.ammo) && G.fuel >= Gm.maxFuel(G) * C.CHARITY.fuel - 1e-9, 'to the charity floor');

    // ---- side jobs, deliveries and chapters
    G = Gm.newGame(5);
    ok(G.offers.length === 3, 'a haven offers three side jobs');
    const o = G.offers[0];
    ok(Gm.act(G, { t: 'accept', i: 0 }) && G.cargo.some((c) => c.to === o.to && !c.main), 'a side job loads its crate');
    for (let i = 0; i < 5; i++) Gm.act(G, { t: 'accept', i: 0 });
    ok(G.cargo.filter((c) => !c.main).length === Gm.capacity(G), 'the rack holds only so many crates');
    ok(!Gm.act(G, { t: 'drop', i: G.cargo.findIndex((c) => c.main) }), 'the main cargo cannot be dropped');
    // deliver the first main job by teleporting along its path, as the bot test does in full
    G = Gm.newGame(6);
    const target = Gm.goal(G);
    const p = Gm.pathTo(G, target);
    ok(p && p.path[0] === 0 && p.path[p.path.length - 1] === target, 'a path exists to the first drop');
    const sc6 = G.scrap;
    for (let i = 1; i < p.path.length; i++) {
        Gm.act(G, { t: 'travel', to: p.path[i] });
        G.drive.car.s = G.drive.len - 3;
        G.fuel = Gm.maxFuel(G);
        run(G, NONE, 0.2);
    }
    ok(G.at === target && G.chapter === 1, 'delivering the main cargo starts chapter two');
    ok(G.scrap > sc6 && G.bond >= St.BOND.deliver + St.BOND.main && G.stats.delivered === 1, 'the delivery pays scrap and builds the bond');
    ok(evs(G, 'chapter').some((c) => c.n === St.CHAPTERS[1].id) && evs(G, 'story').length >= 2, 'the radio tells the next chapter');
    // fragile cargo pays less when shaken
    G = onRoad(7);
    const med = G.cargo.find((c) => c.main);
    ok(St.CARGO[med.kind].fragile, 'chapter one\'s medicine is fragile');
    G.drive.obs.push({ s: G.drive.car.s + 10, d: G.drive.car.d, r: 1.6, kind: 'wreck', hit: 0, rot: 0 });
    run(G, GAS, 2);
    ok(med.cond < 100, 'a crash shakes fragile cargo');

    // ---- talks
    G = Gm.newGame(8);
    G.bond = 3; G.talk = St.TALKS.findIndex((t) => G.bond >= t.bond);
    ok(G.talk === 0, 'a talk is waiting once the bond is high enough');
    Gm.act(G, { t: 'talk', warm: true });
    ok(G.talksDone.includes(0) && G.warm === 1 && evs(G, 'talk')[0]?.warm, 'a warm answer is remembered');
    ok(G.talk === 1, 'the next talk is offered when its bond is reached');
    Gm.act(G, { t: 'talk', warm: false });
    ok(G.warm === 1 && G.talk === -1, 'a cool answer adds nothing; no talk beyond the bond');

    // ---- the Choir
    G = Gm.newGame(9);
    G.chapter = St.CHAPTERS.length - 2;
    G.job = { stage: 'carry' };
    G.cargo = [{ kind: 'cure', label: 'x', to: G.at, reward: 1, cond: 100, main: true }];
    // deliver in place: arriving at the drop finishes the chapter and opens the Choir
    G.world.chapters[G.chapter].to = 2;
    G.cargo[0].to = 2;
    const pth = Gm.pathTo(G, 2);
    for (let i = 1; i < pth.path.length; i++) {
        Gm.act(G, { t: 'travel', to: pth.path[i] });
        G.drive.car.s = G.drive.len - 3; G.fuel = Gm.maxFuel(G); G.hull = Gm.maxHull(G);
        run(G, NONE, 0.2);
    }
    ok(G.chapter === St.CHAPTERS.length - 1 && G.choirOpen, 'the last chapter opens the road to the Choir');
    ok(Gm.goal(G) === 1 && Gm.roadsFrom(G, 2).some((r) => r.to === 1), 'from the last haven, the Choir');
    G.at = 2;
    ok(Gm.act(G, { t: 'travel', to: 1 }) && G.drive.final, 'the final leg starts');
    const D = G.drive;
    ok(D.ents.some((x) => x.type === 'heart') && D.wall > 0, 'the Choir has a barrier and a heart behind it');
    D.ents = D.ents.filter((x) => x.type === 'heart'); D.obs = []; D.droneT = 1e9; D.heartT = 1e9;
    D.car.s = D.wall - 30; D.car.v = 20;
    G.hull = 999;
    run(G, GAS, 3);
    ok(D.car.s <= D.wall + 1e-9 && evs(G, 'crash').some((c) => c.what === 'barrier'), 'the barrier stops the car');
    G.ammo = 999; D.gun = 'auto'; G.hour = 0;
    run(G, NONE, 60);
    ok(G.won && G.over && G.mode === 'over', 'the gun reaches the heart from the barrier, at night, and wins');
    ok(evs(G, 'over').length === 1, 'the end is announced once');
    // a failed run makes the next easier
    G = Gm.newGame(10);
    G.chapter = St.CHAPTERS.length - 1; G.choirOpen = true; G.job = { stage: 'go' }; G.at = 2; G.lastHaven = 2;
    const twin = Gm.deserialize(Gm.serialize(G));
    twin.choirTries = 3;
    Gm.act(twin, { t: 'travel', to: 1 });
    Gm.act(G, { t: 'travel', to: 1 });
    const n0 = G.drive.ents.length, n3 = twin.drive.ents.length;
    ok(twin.drive.ease < 1 && n3 < n0 * 0.8, `three failed runs thin the Choir's road (${n0} → ${n3})`);
    G.hull = 0.1;
    G.drive.ents.push({ id: 900, type: 'shambler', s: G.drive.car.s + 3, d: G.drive.car.d, hp: 2, vs: 0, vd: 0, cd: 0, wake: true, ph: 0 });
    run(G, GAS, 1);
    ok(G.choirTries === 1 && G.at === 2 && evs(G, 'jam').length === 1, 'failing the Choir is a tow back and one try counted');
    Gm.act(G, { t: 'travel', to: 1 });
    ok(G.drive.ease === 1 - C.FINAL.easePerTry, 'the next run is eased by one step');
}

// ------------------------------------------------------------------ story
if (want('story')) {
    section('story');
    const ids = new Set(Object.keys(St.LINES));
    const named = new Set();
    for (const ch of St.CHAPTERS) for (const k of ['brief', 'pickup', 'done']) for (const id of ch[k] || []) named.add(id);
    for (const t of St.TALKS) for (const s of ['_q', '_warm', '_cool']) named.add(t.id + s);
    for (const id of Object.values(St.BARKS).flat()) named.add(id);
    const src = ['js/sim/game.js', 'js/sim/drive.js'].map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
    for (const m of src.matchAll(/(?:id: |bark\(G, |push\(\{ type: 'radio', id: )'([a-z0-9_]+)'/g)) if (!m[1].startsWith('leg_')) named.add(m[1]);
    for (const b of St.BIOMES || ['ruins', 'coast', 'forest', 'desert', 'wastes', 'choir']) named.add('leg_' + b);
    const missing = [...named].filter((id) => !ids.has(id));
    ok(!missing.length, `every line the sim names exists${missing.length ? ' — missing ' + missing.join(', ') : ''}`);
    for (const [id, L] of Object.entries(St.LINES)) {
        ok(L.who === 'ivy' || L.who === 'cantor', `${id} has a speaker`);
        ok(St.plain(L.text).length > 3 && !/\[/.test(St.plain(L.text)), `${id} has plain subtitle text`);
    }
    const voice = path.join(ROOT, 'audio/voice');
    if (fs.existsSync(voice)) {
        const have = new Set(fs.readdirSync(voice).map((f) => f.replace(/\.mp3$/, '')));
        const unvoiced = [...ids].filter((id) => !have.has(id));
        ok(!unvoiced.length, `every line has a voice file${unvoiced.length ? ' — missing ' + unvoiced.join(', ') : ''}`);
    }
    console.log(`  ${ids.size} lines, ${named.size} named by the sim`);
}

// ------------------------------------------------------------------ determinism
if (want('determinism')) {
    section('determinism');
    const play = (G, bot, secs) => {
        let t = 0;
        while (t < secs && !G.over) {
            if (G.mode === 'node') { const c = Bt.botPlan(G, bot); if (!c) break; Gm.act(G, c); }
            else { Gm.step(G, Bt.botInput(G, bot), DT); t += DT; }
            G.events.length = 0;
        }
    };
    const A = Gm.newGame(42), B = Gm.newGame(42);
    play(A, Bt.makeBot(), 200); play(B, Bt.makeBot(), 200);
    ok(JSON.stringify(Gm.serialize(A)) === JSON.stringify(Gm.serialize(B)), 'the same seed and inputs give the same game');
    // save mid-leg, load, and both play on identically
    const S = Gm.newGame(43);
    const bs = Bt.makeBot();
    play(S, bs, 90);
    while (S.mode !== 'drive') play(S, bs, 1);
    play(S, bs, 7);
    ok(S.mode === 'drive', 'saved in the middle of a leg');
    const json = JSON.stringify(Gm.serialize(S));
    const L = Gm.deserialize(JSON.parse(json));
    ok(JSON.stringify(Gm.serialize(L)) === json, 'a save round trip is exact');
    ok(!Object.keys(Gm.serialize(S)).includes('world') && json.length < 60000, `the save is small (${(json.length / 1024).toFixed(1)} KB, the world rebuilt from the seed)`);
    const bl = JSON.parse(JSON.stringify(bs));
    play(S, bs, 60); play(L, bl, 60);
    ok(JSON.stringify(Gm.serialize(S)) === JSON.stringify(Gm.serialize(L)), 'the loaded game plays on identically');
    let threw = false;
    try { Gm.deserialize({ ...JSON.parse(json), v: 99 }); } catch { threw = true; }
    ok(threw, 'a save from another version is refused');
}

// ------------------------------------------------------------------ bot
if (want('bot')) {
    section(`bot (${SEEDS} seeds per skill)`);
    const rows = [];
    for (const skill of [1, 0.6, 0.3]) {
        let won = 0, bad = 0, endings = 0;
        const mins = [], resc = [], legs = [], hull = [];
        for (let seed = 1000; seed < 1000 + SEEDS; seed++) {
            const G = Gm.newGame(seed), bot = Bt.makeBot({ skill });
            const r = Bt.playGame(Gm, G, bot, {
                maxSeconds: 12000, maxLegs: 220,
                onStep(G) {
                    const c = G.drive?.car;
                    if (!c) return;
                    if (!Number.isFinite(c.s + c.d + c.v + c.a + G.fuel + G.hull + G.ammo + G.scrap) || G.fuel < 0 || G.hull < 0 || G.ammo < 0 || G.scrap < 0 || Math.abs(c.d) > C.ROAD.edge + 1e-6) bad++;
                },
            });
            if (G.won) { won++; mins.push(r.t / 60); hull.push(G.hull); if (Gm.closeEnding(G)) endings++; }
            resc.push(G.stats.rescues); legs.push(G.legs);
        }
        ok(bad === 0, `skill ${skill}: every step keeps finite, non-negative numbers on the road (${bad} bad)`);
        const avg = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
        const med = (a) => a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : NaN;
        rows.push({ skill, won: `${won}/${SEEDS}`, 'drive min (median)': med(mins).toFixed(1), legs: avg(legs).toFixed(1), tows: avg(resc).toFixed(1), 'most tows': Math.max(...resc), 'hull at end': avg(hull).toFixed(0), 'close ending': endings });
        if (skill === 1) {
            ok(won === SEEDS, `the full-skill courier wins every seed (${won}/${SEEDS})`);
            ok(med(mins) > 14 && med(mins) < 45, `a won game takes 15–45 minutes of driving (median ${med(mins).toFixed(1)})`);
            ok(avg(resc) < 3, `the full-skill courier is rarely towed (${avg(resc).toFixed(1)})`);
            ok(avg(hull) < Gm.maxHull({ up: {} }) * 0.8, 'the last road still leaves a mark on the hull');
            ok(endings === won, 'warm answers lead to the close ending');
        }
        if (skill === 0.3) ok(won >= SEEDS * 0.3, `a careless courier still gets there sometimes (${won}/${SEEDS})`);
    }
    console.table(rows);
}

console.log(`\n${checks - fails}/${checks} checks passed${fails ? `, ${fails} FAILED` : ''}`);
process.exit(fails ? 1 : 0);
