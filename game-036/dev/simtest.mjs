// Headless checks in Node: node game-036/dev/simtest.mjs [seed …]   (default: 6 seeds, in parallel)
//
// Builds each island and walks it with the game's own Player: every trail end to end, up the
// lighthouse and down again, out along the pier, into the cave and back, into both buildings, into
// the sea, and up to every item. Reading the layout would miss what only feet find.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

if (isMainThread) {
    const seeds = process.argv.slice(2).length ? process.argv.slice(2) : ['tour', '7421', 'a', 'b', 'heron', '31337'];
    const q = [...seeds]; let bad = 0, n = 0;
    await Promise.all(Array.from({ length: Math.min(q.length, Math.max(1, os.cpus().length - 1)) }, async () => {
        while (q.length) await new Promise((ok) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: q.shift() }); w.on('message', (r) => { n += r.n; bad += r.fails.length; console.log(`${r.fails.length ? 'FAIL' : 'ok  '} ${r.seed.padEnd(8)} ${r.n} checks  ${r.note}`); r.fails.forEach((f) => console.log('     -', f)); }); w.on('error', (e) => { bad++; console.log('CRASH', e); }); w.on('exit', ok); });
    }));
    console.log(`${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
}

globalThis.window = { addEventListener() {} }; globalThis.document = { addEventListener() {} }; globalThis.localStorage = { getItem: () => null, setItem() {} };
const J = '../js/';
const { World } = await import(J + 'world/world.js'), { hashSeedFromString } = await import(J + 'world/noise.js'), { Player } = await import(J + 'game/player.js');
const { generateItems, ItemManager } = await import(J + 'game/items.js'), { CollectionSites } = await import(J + 'game/collections.js'), { state } = await import(J + 'state.js'), { inventory } = await import(J + 'game/inventory.js');
const { TOWER } = await import(J + 'world/structures.js'), { PLAYER_EYE_HEIGHT: EYE } = await import(J + 'config.js');

const seed = workerData, fails = []; let n = 0;
const check = (c, m) => { n++; if (!c) fails.push(m); };
const world = new World(hashSeedFromString(seed)), cam = { pos: [0, 0, 0], yaw: 0, pitch: 0, forwardXZ() { return [Math.sin(this.yaw), 0, -Math.cos(this.yaw)]; } };
const player = new Player(cam, world, [0, 0, 0]), DT = 1 / 60;
const put = (x, z, y) => { cam.pos = [x, y ?? world.h(x, z) + EYE, z]; player.settle(); player.release(); };
/** Walk toward (x, z). Returns the distance left when we arrive or give up. */
function walk(x, z, sec = 20, near = 0.6, run = false) {
    player.keys.add('KeyW'); if (run) player.keys.add('ShiftLeft'); let d = 0, still = 0;
    for (let t = 0; t < sec; t += DT) {
        const dx = x - cam.pos[0], dz = z - cam.pos[2]; d = Math.hypot(dx, dz); if (d < near) break;
        // A person steps round a tree; so does this: when stuck, veer for a moment.
        cam.yaw = Math.atan2(dx, -dz) + (still > 0.35 ? (Math.floor(t / 1.6) % 2 ? 1.15 : -1.15) : 0);
        const a = cam.pos[0], b = cam.pos[2]; player.update(DT); still = Math.hypot(cam.pos[0] - a, cam.pos[2] - b) < 0.018 ? still + DT : Math.max(0, still - DT * 0.5);
        if (!cam.pos.every(Number.isFinite)) { check(false, 'position became NaN'); return 1e9; }
    }
    player.release(); return d;
}

// Trails, both ways, hopping between their points.
let metres = 0;
world.trails.forEach((t, i) => { for (const dir of [1, -1]) { const p = dir > 0 ? t : [...t].reverse(); put(p[0].x, p[0].z); let stuck = 0; for (let k = 2; k < p.length; k += 2) { metres += 8; if (walk(p[k].x, p[k].z, 9, 1.6, true) > 3) { stuck++; if (process.env.V) console.log(seed, "trail", i, dir, k, "at", cam.pos.map((v) => +v.toFixed(1)), "want", p[k].x.toFixed(1), p[k].z.toFixed(1), "h", world.h(p[k].x, p[k].z).toFixed(1), "solids", [...world.solidsNear(cam.pos[0], cam.pos[2])].filter((s) => Math.hypot(s.x - cam.pos[0], s.z - cam.pos[2]) < 2).length, "wet", world.land.wet[world.land._k(p[k].x, p[k].z)].toFixed(2), "cave", player.inCave, Object.keys(world.sites).find((n) => Math.hypot(world.sites[n].x - cam.pos[0], world.sites[n].z - cam.pos[2]) < 14)); put(p[k].x, p[k].z); } } check(stuck === 0, `trail ${i} (${dir > 0 ? 'out' : 'back'}): stuck ${stuck}×`); } });
{ const L = Object.values(world.sites); let near = 1e9, who = ''; L.forEach((a, i) => L.slice(i + 1).forEach((b) => { const d = Math.hypot(a.x - b.x, a.z - b.z); if (d < near) { near = d; who = `${a.name} and ${b.name}`; } })); check(near > 38, `${who} are ${near.toFixed(0)} m apart`);
  const { PROTO_ID } = await import(J + 'world/protos.js'), c = world.sites.camp, P = world.land.props; let logs = 0, fire = 0; for (let i = 0; i < P.length; i += 6) if (Math.hypot(P[i + 1] - c.x, P[i + 3] - c.z) < 3.2) { if (P[i] === PROTO_ID.log) logs++; if (P[i] === PROTO_ID.campfire) fire++; } check(logs >= 3 && fire === 1, `camp has ${logs} logs and ${fire} fires`); }
check(world.trails.length >= Object.keys(world.sites).length - 1, `only ${world.trails.length} trails`);

// Buildings: in through the door, a floor underfoot, walls that hold.
for (const k of ['library', 'museum']) {
    const s = world.sites[k]; put(...s.at(0, s.floor.d / 2 + 5)); const d = walk(...s.at(0, 1), 12);
    check(d < 0.7 && world.isInsideBuilding(cam.pos), `${k}: could not walk in (${d.toFixed(1)} m short)`); check(Math.abs(cam.pos[1] - EYE - s.y) < 0.15, `${k}: floor is off by ${(cam.pos[1] - EYE - s.y).toFixed(2)}`);
    for (const [x, z] of [[20, 1], [-20, 1], [1, -20]]) { put(...s.at(0, 1), s.y + EYE); walk(...s.at(x, z), 5); check(world.isInsideBuilding(cam.pos), `${k}: walked through a wall toward ${x},${z}`); }
    const g = []; for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) g.push(world.h(...s.at(x * s.floor.w / 2, z * s.floor.d / 2)) - s.y); check(Math.max(...g) < 0.03, `${k}: ground pokes ${Math.max(...g).toFixed(2)} through the floor`);
}

// The lighthouse: round and round to the gallery, a turn about it, and down.
{
    const s = world.sites.lighthouse, T = TOWER, at = (a, r) => [s.x + Math.sin(a + s.rot) * r, s.z + Math.cos(a + s.rot) * r]; put(...at(-0.25, 3.1)); let ok = true;
    for (let a = 0; a < T.turns * 6.283 + 0.7; a += 0.25) ok = walk(...at(a, a > T.turns * 6.283 ? 2.9 : 3.05), 4, 0.5) < 1.4 && ok;
    check(ok && Math.abs(cam.pos[1] - EYE - s.y - T.h) < 0.3, `lighthouse: climbed to ${(cam.pos[1] - EYE - s.y).toFixed(1)} of ${T.h}`);
    walk(...at(3.6, 30), 4); check(Math.abs(cam.pos[1] - EYE - s.y - T.h) < 0.3, 'lighthouse: fell off the gallery');
    for (let a = 0.6; a > -0.9; a -= 0.3) walk(...at(T.turns * 6.283 + a, 2.9), 3, 0.5);
    for (let a = T.turns * 6.283 - 0.9; a > -0.6; a -= 0.25) walk(...at(a, 3.05), 4, 0.5); check(cam.pos[1] - EYE - s.y < 1.4, `lighthouse: could not get down (${(cam.pos[1] - EYE - s.y).toFixed(1)})`);
}

// The pier, the sea, the cave.
{ const s = world.sites.pier; put(...s.at(0, -2)); const d = walk(...s.at(0, s.len - 1), 12); check(d < 1 && cam.pos[1] - EYE > 0.8, `pier: ${d.toFixed(1)} m short, feet at ${(cam.pos[1] - EYE).toFixed(2)}`); walk(...s.at(0, s.len + 30), 4); check(cam.pos[1] - EYE > 0.8, 'pier: walked off the end'); }
for (let a = 0; a < 6; a++) { const p = world.point('shore', a % 3); put(p.x, p.z); walk(p.x * 3, p.z * 3, 25, 0.6, true); check(cam.pos[1] > 0.9, `sea: eye sank to ${cam.pos[1].toFixed(2)}`); }
{
    const P = world.cavePath, s = world.sites.cave; put(...s.door); let miss = 0, up = 0; for (let i = 0; i < P.length - 5; i++) { if (walk(P[i].x, P[i].z, 5, 0.9) > 1.6) miss++; if (i > 2 && Math.abs(cam.pos[1] - EYE - P[i].y) > 0.9) up++; }
    check(!miss && !up && player.inCave, `cave: missed ${miss}, off the floor ${up}, inside ${player.inCave}`);
    for (let a = 0; a < 6; a++) { put(P[33].x, P[33].z, P[33].y + EYE); walk(P[33].x + Math.sin(a) * 40, P[33].z + Math.cos(a) * 40, 5); check(player.inCave, `cave: left through the rock (in ${player.inCave}, ${(cam.pos[1] - EYE - P[33].y).toFixed(1)} up, near ${world.caveAt(cam.pos[0], cam.pos[2]).i.toFixed(1)})`); }
    for (let i = P.length - 8; i >= 0; i--) walk(P[i].x, P[i].z, 5, 0.9); walk(...s.door, 6); check(!player.inCave && cam.pos[1] > s.y, 'cave: could not walk out');
    // From all along the cave, walk every way: you must never end up on the far side of the rock.
    const TV = world.tunnel.verts, faces = world.tunnel.tris, seesRock = (o, d) => { for (const [a, b, c] of faces) { const A = TV[a], B = TV[b], C = TV[c], e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]], det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2]; if (Math.abs(det) < 1e-9) continue; const s = [o[0] - A[0], o[1] - A[1], o[2] - A[2]], u = (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]) / det; if (u < -1e-4 || u > 1.0001) continue; const q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]], v = (d[0] * q[0] + d[1] * q[1] + d[2] * q[2]) / det; if (v < -1e-4 || u + v > 1.0001) continue; if ((e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]) / det > 0) return true; } return false; };
    let voids = 0; for (let k = 8; k < 39; k += k < 26 ? 4 : 1) for (let a = 0; a < 16; a++) { put(P[k].x, P[k].z, P[k].y + EYE); walk(P[k].x + Math.sin(a * 0.3927) * 30, P[k].z + Math.cos(a * 0.3927) * 30, 1.9); if (world.caveAt(cam.pos[0], cam.pos[2]).i < 6) continue; const at = [...cam.pos]; const c = world.caveAt(at[0], at[2]), dx = (at[0] - c.x) / (c.d || 1), dz = (at[2] - c.z) / (c.d || 1);
        // Outside means: rock between you and the middle of the passage, or none above or below.
        const why = c.d > 0.05 && world.caveWall(c.x, c.y, c.z, dx, dz) < c.d + 0.1 ? 'wall behind' : !seesRock(at, [0.01, 1, 0.02]) ? 'no roof' : !seesRock(at, [0.03, -1, 0.02]) ? 'no floor' : ''; if (why) { voids++; if (process.env.V) console.log(seed, why, 'from', k, 'heading', a, 'i', c.i.toFixed(2), 'd', c.d.toFixed(2), 'r', c.r.toFixed(2)); } }
    check(!voids, `cave: ${voids} ways to end up outside the rock`);
    let thin = 0; for (let i = 3; i < P.length; i++) if (world.h(P[i].x, P[i].z) < P[i].y + P[i].r + 1.2) thin++; check(!thin, `cave: roof breaks the surface at ${thin} points`);
}

// Benches face open air; every item can be walked up to and carried home.
world.benches.forEach((b, i) => check(!world.solidsNear || ![...world.solidsNear(b.x + Math.sin(b.rot) * 2, b.z + Math.cos(b.rot) * 2)].some((s) => Math.hypot(s.x - b.x - Math.sin(b.rot) * 1.5, s.z - b.z - Math.cos(b.rot) * 1.5) < s.r + 0.6), `bench ${i} faces something solid`));
check(world.curios.length === 3, `${world.curios.length} curiosities`);
{
    // Signpost lettering must lie on the boards, on whichever side of the post they point.
    const { buildSign } = await import(J + 'world/structures.js'), m = buildSign([0]); const board = m.tris.filter((t) => t[3][0] > 150).flatMap((t) => t.slice(0, 3)).map((k) => m.verts[k]), ink = m.tris.filter((t) => t[3][0] === 78).flatMap((t) => t.slice(0, 3)).map((k) => m.verts[k]), B = (k) => [Math.min(...board.map((v) => v[k])), Math.max(...board.map((v) => v[k]))];
    check(ink.length > 20 && [1, 2].every((k) => ink.every((v) => v[k] >= B(k)[0] && v[k] <= B(k)[1])), 'signpost lettering is off its board');
}
check(world.hands, 'no painted hands on the cave wall');
// A walk saved where furniture now stands must be able to leave the building.
for (const f of world.furniture) { const [x, z] = f.site.at(f.x, f.z), [a, b] = world.freeOf(x, z, f.site.y); cam.pos = [a, f.site.y + 1.65, b]; player.settle(); walk(...f.site.at(0, 3), 3, 0.7); walk(...f.site.door, 8); check(Math.hypot(cam.pos[0] - f.site.door[0], cam.pos[2] - f.site.door[1]) < 1.2, `saved inside furniture at ${f.x},${f.z}: stuck`); }
for (const nt of world.notes) { if (nt.up || nt.path) continue; const ins = ['library', 'museum'].includes(nt.site); let ok = false; for (let a = 0; a < 8 && !ok; a++) { const x = nt.x + Math.sin(a * 0.785) * 1.5, z = nt.z + Math.cos(a * 0.785) * 1.5; if (ins && !world.isInsideBuilding([x, nt.y + 1.5, z])) continue; put(x, z, ins || nt.hands || nt.site === 'pier' ? nt.y + EYE : undefined); walk(nt.x, nt.z, 1.5, 0.4); ok = Math.hypot(cam.pos[0] - nt.x, cam.pos[2] - nt.z) < 1.8 && Math.abs(cam.pos[1] - EYE - nt.y) < 1.5; } check(ok, `cannot get near “${nt.title}”`); }
const { books, artifacts } = generateItems(hashSeedFromString(seed), world), im = new ItemManager(books, artifacts, world.regionMap), site = new CollectionSites(world);
for (const it of im.all) {
    let got = false; const gallery = it.pos[1] > world.sites.lighthouse.y + 14 && Math.hypot(it.pos[0] - world.sites.lighthouse.x, it.pos[2] - world.sites.lighthouse.z) < 5;
    for (let a = 0; a < 8 && !got; a++) { const x = it.pos[0] + Math.sin(a * 0.785) * (gallery ? 0.9 : 2.6), z = it.pos[2] + Math.cos(a * 0.785) * (gallery ? 0.9 : 2.6); put(x, z, gallery || world.isInsideCave([it.pos[0], it.pos[1] + 1, it.pos[2]]) || it.pos[1] > world.h(x, z) + 0.5 ? it.pos[1] + EYE : undefined); walk(it.pos[0], it.pos[2], 3, 0.5); im.update(cam.pos); got = it.collected; }
    check(got, `cannot reach ${it.name}`);
}
for (const k of ['library', 'museum']) { const s = world.sites[k]; put(...s.at(0, 1), s.y + EYE); site.update(cam.pos); }
check(state.isComplete && inventory.count === 0 && site.shelvedBooks.length === 10 && site.displayedArtifacts.length === 8, 'bringing everything home did not complete the walk');
put(world.trails[0][3].x, world.trails[0][3].z); check(walk(world.trails[0][6].x, world.trails[0][6].z, 9, 1.6) < 3, 'cannot walk on after finishing');

// Low sun on the water, seen from its edge: sparkle, never a white sheet over the picture.
// Surf along the sand is white too and makes up most of what is counted (up to about 15%).
{
    const { Scene } = await import(J + 'engine/scene.js'), { skyAt } = await import(J + 'world/palette.js'), { bakeLight } = await import(J + 'world/bake.js'), { VIEW_FAR, FOV } = await import(J + 'config.js');
    const sc = world.scene(), scene = new Scene(sc), W = 320, H = 180, buf = new Uint32Array(W * H);
    for (const hour of [15.5, 16.5, 17.3]) {
        const env = { ...skyAt(hour), t: 20, sea: 0, under: false, inside: false, lamps: [], indoor: [0.3, 0.3, 0.3], pool: new Float32Array(12), beam: null, skyX: 0, skyZ: 0 }, [sx, , sz] = env.disc, l = Math.hypot(sx, sz); let d = 60; while (world.h(sx / l * d, sz / l * d) > 0.35) d += 0.5;
        bakeLight(sc, env.sun, scene.land.light); const x = sx / l * d, z = sz / l * d; let worst = 0;
        for (const t of [20, 23.7, 27.1]) { env.t = t; scene.draw({ W, H, y0: 0, y1: H, cam: { x, y: world.h(x, z) + EYE, z, yaw: Math.atan2(sx, -sz), pitch: -0.14 }, fov: FOV, env, dyn: new Float32Array(0), far: VIEW_FAR, detail: 1, mouth: true }, buf); let w = 0; for (let i = W * H / 2; i < W * H; i++) { const p = buf[i]; if ((p & 255) > 205 && ((p >> 8) & 255) > 200 && ((p >> 16) & 255) > 185) w++; } worst = Math.max(worst, w / (W * H / 2)); }
        check(worst < 0.2, `glare: ${(worst * 100).toFixed(0)}% of the near water is white at ${hour}`);
    }
}

// Animals stay above ground and out of the sea.
for (let t = 0; t < 40; t += 0.05) world.fauna.update(0.05, t, cam.pos, 3, { el: 1, night: 0 });
check(world.fauna.flyers.every((f) => f.y > world.h(f.x, f.z) + 1), 'a bird is underground'); check(world.fauna.grazers.every((g) => g.y > 0.3), 'a grazer is in the sea'); check(world.fauna.grazers.length > 12, 'few animals');
parentPort.postMessage({ seed, n, fails, note: `${(metres / 1000).toFixed(1)} km of trail walked` });
