/**
 * main.js — boot and the frame loop.
 *
 *   build the island from its seed → hand it to the drawing workers → title screen over the live
 *   view → walk. Each frame: move, let the island live, show the picture the workers finished,
 *   ask them for the next one.
 */
import { Renderer } from './engine/renderer.js';
import { FirstPersonCamera } from './engine/camera.js';
import { hashSeedFromString } from './world/noise.js';
import { World } from './world/world.js';
import { skyAt } from './world/palette.js';
import { TOWER } from './world/structures.js';
import { generateItems, ItemManager } from './game/items.js';
import { CollectionSites } from './game/collections.js';
import { Player } from './game/player.js';
import { MapState } from './game/mapstate.js';
import { MapUI } from './game/mapui.js';
import { Panels } from './game/panels.js';
import { QuestLog } from './game/quests.js';
import { SaveManager } from './game/save.js';
import { inventory } from './game/inventory.js';
import { settings } from './game/settings.js';
import { initTouch } from './game/touch.js';
import { initUI, place, hint, setPrompt } from './ui.js';
import { events } from './events.js';
import { state } from './state.js';
import { initAudio, playUiClick, playArrive, setSoundscape, applyVolume } from './sounds.js';
import { SEED_STORAGE_KEY, FOV, VIEW_FAR, DAY_MINUTES, START_HOUR, REST_RATE, PLAYER_EYE_HEIGHT, VERSION } from './config.js';

const params = new URLSearchParams(location.search), debug = params.has('debug');

/** ?seed= wins, then this session's island, then the saved one, then a new one. */
function resolveSeed() {
    const url = params.get('seed'), put = (s) => { try { sessionStorage.setItem(SEED_STORAGE_KEY, s); } catch { /* storage blocked */ } return { seed: hashSeedFromString(s), seedString: s }; };
    if (url) return put(url);
    let s = null; try { s = sessionStorage.getItem(SEED_STORAGE_KEY); } catch { /* storage blocked */ }
    return put(s || SaveManager.storedSeedString() || String(Math.floor(Math.random() * 1e9)));
}

const $ = (id) => document.getElementById(id), canvas = $('game-canvas');
$('version').textContent = `v${VERSION}`;
const { seed, seedString } = resolveSeed();
await new Promise((r) => setTimeout(r, 30));            // let the title paint before the heavy work

const world = new World(seed), renderer = new Renderer(canvas, FOV), camera = new FirstPersonCamera(canvas);
const clock = { hour: Number(params.get('hour')) || START_HOUR, day: 0 };
const { books, artifacts } = generateItems(seed, world), itemManager = new ItemManager(books, artifacts, world.regionMap), collections = new CollectionSites(world);
const mapState = new MapState(world); mapState.registerItems(itemManager.all);

/** Begin on a trail, on level ground, with the lighthouse in view and nothing in your face. */
function findSpawn() {
    const L = world.sites.lighthouse, top = L.y + 13; let best = null, bs = -1e9;
    for (const t of world.trails) for (let i = 2; i < t.length - 2; i++) {
        const { x, z } = t[i], h = world.h(x, z), d = Math.hypot(x - L.x, z - L.z); if (h < 2.5 || d < 45 || d > 210 || Object.values(world.sites).some((s) => Math.hypot(s.x - x, s.z - z) < 24) || world.solidAt(x + (L.x - x) / d * 3, z + (L.z - z) / d * 3, 2.6)) continue;
        let clear = 0; for (let k = 1; k <= 24; k++) { const u = k / 25, px = x + (L.x - x) * u, pz = z + (L.z - z) * u; if (h + 1.7 + (top - h) * u - world.h(px, pz) > (world._near(px, pz) ? 6.5 : 0.4)) clear++; else if (k < 6) clear -= 3; }
        const s = clear * 2 - world.land._slope(x, z) * 25 - Math.abs(d - 105) * 0.12 + Math.min(12, h) * 0.8; if (s > bs) { bs = s; best = { p: [x, 0, z], yaw: Math.atan2(L.x - x, -(L.z - z)) }; }
    }
    return best || { p: [world.sites.library.door[0], 0, world.sites.library.door[1]], yaw: 0 };
}
const spawn = findSpawn(), player = new Player(camera, world, spawn.p);
camera.yaw = spawn.yaw; camera.pitch = 0.03;

initUI();
const mapUI = new MapUI(mapState, camera), quests = new QuestLog({ mapState });
const save = new SaveManager({ seedString, camera, world, itemManager, collections, mapState, quests, clock });
const panels = new Panels({ camera, quests, save, mapUI });
const resumed = save.load();
player.settle();
if (params.get('hour')) clock.hour = Number(params.get('hour'));
mapState.updateSilent(camera.pos);
quests.start(); save.start();

// ---------- title ----------
let started = false, startedAt = 0;
$('start-resumed').classList.toggle('hidden', !resumed); $('start-fresh').classList.toggle('hidden', resumed);
const startBtn = $('start-btn');

function begin() {
    if (started || !renderer.ready) return;
    started = true; startedAt = performance.now();
    initAudio(); playUiClick(); camera.active = player.enabled = mapUI.enabled = panels.enabled = true; camera.requestLock();
    document.body.classList.add('walking'); $('start-overlay').classList.add('gone'); setTimeout(() => $('start-overlay').classList.add('hidden'), 1600);
    canvas.focus?.({ preventScroll: true });
    if (!resumed) {
        const T = camera.touch;
        setTimeout(() => hint(T ? 'Left thumb to walk · right thumb to look' : 'W A S D to walk · mouse to look · Shift to hurry', 8000), 2600);
        setTimeout(() => hint(T ? 'The trails all lead somewhere' : 'The trails all lead somewhere · M for the map', 7000), 16000);
    }
}
startBtn.addEventListener('click', begin);
initTouch({ canvas, camera, player });
$('t-map').addEventListener('click', () => mapUI.toggle()); $('t-journal').addEventListener('click', () => panels.toggle('journal')); $('t-pause').addEventListener('click', () => panels.toggle('pause'));
$('map-close').addEventListener('click', () => mapUI.close());

const paused = () => mapUI.isOpen || panels.isOpen;
document.addEventListener('pointerlockchange', () => { if (started && !document.pointerLockElement && !paused() && !mapUI.suppressLockHint && !panels.suppressLockHint && !camera.touch) panels.toggle('pause'); });
canvas.addEventListener('click', () => { if (started && !paused()) camera.requestLock(); });
window.addEventListener('resize', () => renderer.onResize());
events.on('settingsChanged', ({ key }) => { if (key === 'volume' || key === 'music') applyVolume(); if (key === 'sharp') renderer.maxScale = settings.get('sharp'); });
renderer.maxScale = settings.get('sharp');
if (params.has('sharp')) { renderer.auto = false; renderer.scale = Number(params.get('sharp')) || 1; }   // fixed resolution, for screenshots
document.addEventListener('visibilitychange', () => { if (document.hidden && started) save.save(); });
window.addEventListener('pagehide', () => { if (started) save.save(); });

// ---------- places, benches ----------
const PLACES = { library: ['The Library', 14], museum: ['The Museum', 17], lighthouse: ['The Lighthouse', 17], garden: ['The Garden', 14], cemetery: ['The Cemetery', 17], ruins: ['The Ruins', 17], stones: ['The Standing Stones', 13], camp: ['Someone’s Camp', 8], pier: ['The Pier', 9], wreck: ['The Wreck', 12], cave: ['The Cave', 5] };
const seen = {}; let near = null;
function arrivals(now) {
    const p = camera.pos; let at = null;
    for (const [k, [, r]] of Object.entries(PLACES)) { const s = world.sites[k]; if (s && Math.hypot(s.x - p[0], s.z - p[2]) < r) at = k; }
    if (at && at !== near && now - (seen[at] ?? -1e9) > 240) { const first = seen[at] === undefined; seen[at] = now; place(PLACES[at][0]); if (first) playArrive(); }
    near = at;
}
const benchNear = () => world.benches.find((b) => Math.hypot(b.x - camera.pos[0], b.z - camera.pos[2]) < 1.9 && Math.abs(b.y - camera.pos[1] + PLAYER_EYE_HEIGHT) < 1.5);
function use() { if (!started || paused()) return; if (player.bench) player.stand(); else { const b = benchNear(); if (b) player.sit(b); } }
document.addEventListener('keydown', (e) => { if (e.code === 'KeyE' && !e.repeat) use(); if (e.code === 'KeyN' && started) settings.set('minimap', !settings.get('minimap')); });
$('prompt').addEventListener('click', use);

// ---------- sound ----------
let sndT = 0;
function listen(env) {
    const [x, , z] = camera.pos, cy = Math.cos(camera.yaw), sy = Math.sin(camera.yaw), pan = (dx, dz) => (dx * cy + dz * sy) / (Math.hypot(dx, dz) || 1);
    let sea = 200, sp = 0; for (let a = 0; a < 16; a++) { const ux = Math.cos(a * 0.3927), uz = Math.sin(a * 0.3927); for (let d = 0; d < sea; d += 7) if (world.h(x + ux * d, z + uz * d) < 0.1) { sea = d; sp = pan(ux, uz); break; } }
    let st = 99, stp = 0; for (const s of world.streams) for (const q of s) { const d = Math.hypot(q.x - x, q.z - z); if (d < st) { st = d; stp = pan(q.x - x, q.z - z); } }
    const f = world.sites.garden, fd = Math.hypot(f.x - x, f.z - z); if (fd < st) { st = fd; stp = pan(f.x - x, f.z - z); }
    let tr = 0; const c = world.land.canopy; for (let i = 0; i < c.length; i += 5) if (Math.abs(c[i] - x) < 22 && Math.abs(c[i + 2] - z) < 22) tr++;
    const k = world.sites.camp;
    setSoundscape({ sea, seaPan: sp, stream: st, streamPan: stp, trees: Math.min(1, tr / 14), height: camera.pos[1], cave: player.inCave, indoors: world.isInsideBuilding(camera.pos), night: env.night, dawn: clock.hour > 4.6 && clock.hour < 8, fire: env.night > 0.15 ? Math.hypot(k.x - x, k.z - z) : 99 });
}

// ---------- the lighthouse beam: light laid over the finished picture ----------
const beamCtx = renderer.ctx;
function beam(sent) {
    const n = sent.env.night; if (n < 0.2 || sent.env.under || sent.env.inside) return;
    const { cam, W, H, env } = sent, L = world.sites.lighthouse, P = [L.x, L.y + TOWER.h + 1.3, L.z], f = H / 2 / Math.tan(FOV / 2), sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch);
    const view = (x, y, z) => { x -= cam.x; y -= cam.y; z -= cam.z; return [x * cy + z * sy, -x * sy * sp + y * cp + z * cy * sp, x * sy * cp + y * sp - z * cy * cp]; }, scr = ([x, y, z]) => [W / 2 + x / z * f, H / 2 - y / z * f];
    const d = Math.hypot(P[0] - cam.x, P[2] - cam.z); let hid = 0; for (let i = 1; i < 30; i++) { const u = i / 30; if (world.h(cam.x + (P[0] - cam.x) * u, cam.z + (P[2] - cam.z) * u) > cam.y + (P[1] - cam.y) * u) hid++; }
    if (hid) return;
    beamCtx.save(); beamCtx.globalCompositeOperation = 'lighter';
    const a0 = env.t * 0.42, o = view(...P);
    for (const s of [0, Math.PI]) {
        const a = a0 + s, dx = Math.sin(a), dz = Math.cos(a); let p0 = o, p1 = view(P[0] + dx * 210, P[1] - 7, P[2] + dz * 210);
        if (p0[2] < 0.5 && p1[2] < 0.5) continue;
        const cut = (q, r) => { if (q[2] >= 0.5) return q; const t = (0.5 - q[2]) / (r[2] - q[2]); return q.map((v, i) => v + (r[i] - v) * t); }; const u0 = p0[2] < 0.5 ? 0.35 : 0; p0 = cut(p0, p1); p1 = cut(p1, p0);
        const A = scr(p0), B = scr(p1), l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, nx = -(B[1] - A[1]) / l, ny = (B[0] - A[0]) / l, w0 = Math.min(W, 0.5 * f / p0[2]), w1 = Math.min(W * 0.6, 12 * f / p1[2]);
        const g = beamCtx.createLinearGradient(A[0], A[1], B[0], B[1]), k = n * (s ? 0.09 : 0.17) * (1 - u0); g.addColorStop(0, `rgba(255,236,180,${k * 1.6})`); g.addColorStop(0.35, `rgba(255,232,180,${k * 0.6})`); g.addColorStop(1, 'rgba(255,230,180,0)'); beamCtx.fillStyle = g;
        for (const m of [1, 0.55]) { beamCtx.beginPath(); beamCtx.moveTo(A[0] + nx * w0 * m, A[1] + ny * w0 * m); beamCtx.lineTo(B[0] + nx * w1 * m, B[1] + ny * w1 * m); beamCtx.lineTo(B[0] - nx * w1 * m, B[1] - ny * w1 * m); beamCtx.lineTo(A[0] - nx * w0 * m, A[1] - ny * w0 * m); beamCtx.fill(); }
    }
    if (o[2] > 0.5) {
        // Brighter when it swings across you.
        const face = Math.max(0, Math.cos(a0 - Math.atan2(cam.x - P[0], cam.z - P[2]))) ** 24, [x, y] = scr(o), r = (2.2 + face * 9) * f / Math.max(12, o[2]) + H * 0.02 * (1 + face * 2), g = beamCtx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,240,196,${n * (0.55 + face * 0.4)})`); g.addColorStop(0.25, `rgba(255,224,160,${n * 0.22})`); g.addColorStop(1, 'rgba(255,214,140,0)'); beamCtx.fillStyle = g; beamCtx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    beamCtx.restore();
}

// ---------- frame ----------
let last = performance.now(), T = 40, shown = false, sky = null, slow = 0;
const list = [], caveSeen = () => { if (!state.sawCave) { state.sawCave = true; events.emit('caveEntered'); } };
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    const live = started && !paused();
    if (!started || live) {
        T += dt;
        const rest = player.bench && player.sitT >= 1 ? REST_RATE : 1;
        clock.hour += dt * 24 / (DAY_MINUTES * 60) * (sky && sky.night > 0.9 ? 2 : 1) * (started ? rest : 0.3);
        if (clock.hour >= 24) { clock.hour -= 24; clock.day++; }
    }
    if (!sky || live || !started) { sky = skyAt(clock.hour, clock.day); }
    const p = camera.pos;
    if (live) {
        player.update(dt);
        world.fauna.update(dt, T, p, player.speed, sky);
        itemManager.update(p); collections.update(p);
        if (player.inCave && world.caveAt(p[0], p[2]).i > 4) caveSeen();
        if ((slow += dt) > 0.2) { slow = 0; state.setRegion(world.regionMap.regionAt(p[0], p[2])); arrivals(now / 1000); mapUI.update(p); setPrompt(player.bench ? (player.sitT >= 1 ? (camera.touch ? 'Tap to stand' : 'E to stand') : null) : benchNear() ? (camera.touch ? 'Sit a while' : 'E · sit a while') : null); }
        save.update(dt);
    } else if (!started) world.fauna.update(dt, T, p, 0, sky);
    if (started && (sndT += dt) > 0.25) { sndT = 0; listen(sky); }

    // Show what the workers finished, then ask for the next picture.
    const sent = renderer.present();
    if (sent) { beam(sent); if (!shown) { shown = true; document.body.classList.add('ready'); startBtn.disabled = false; startBtn.textContent = resumed ? 'Keep walking' : 'Begin walking'; } }
    if (renderer.ready && !renderer.busy) {
        const eye = started ? player.eye() : { pos: [p[0], p[1] + 0.25 + Math.sin(T * 0.2) * 0.1, p[2]], yaw: camera.yaw + Math.sin(T * 0.045) * 0.3, pitch: camera.pitch + 0.02 }, e = eye.pos;
        const cave = started && player.inCave, building = !cave && world.isInsideBuilding(e), day = 1 - sky.night, L = world.lampsFor(e, cave, day);
        const env = { ...sky, t: T, sea: Math.sin(T * 0.42) * 0.07, under: cave, inside: building, lamps: L.lamps, indoor: L.indoor };
        list.length = 0;
        const mouth = cave && world.caveAt(e[0], e[2]).i < 9;
        if (!cave || mouth) { world.fauna.emit(list, T, e, sky); if (sky.night > 0.15) { const c = world.sites.camp; for (let i = 0; i < 2; i++) list.push('flame' + (1 + ((T * 9 + i * 2) | 0) % 4), c.x, c.y + 0.05, c.z, (T * 3 | 0) + i * 1.7, 0.85 + Math.sin(T * 11 + i) * 0.12); } }
        itemManager.emit(list, T, e); collections.emit(list, e);
        renderer.sunlight(env.sun);
        renderer.draw(eye, env, list, VIEW_FAR, !cave || mouth);
    }
    if (started) mapUI.draw();
    if (hud) debugLine(dt);
}

// ---------- debug (?debug=1) ----------
let hud = null, acc = 0, frames = 0, at = 0;
function debugLine(dt) {
    acc += dt; if (acc < 0.4) return; const s = renderer.stats; hud.textContent = `${((s.frames - at) / acc).toFixed(0)} fps · ${s.W}×${s.H} · ${s.ms.toFixed(1)} ms draw, ${s.wall?.toFixed(1)} ms wall · ${s.workers} workers · ${s.tris} tris · ${clock.hour.toFixed(1)} h`; at = s.frames; acc = 0;
}
if (debug) {
    hud = document.createElement('div'); hud.id = 'debug'; document.body.appendChild(hud);
    Object.assign(window, { __debugWorld: world, __debugCamera: camera, __debugItems: itemManager, __debugCollections: collections, __debugRenderer: renderer, __debugMap: mapState, __debugQuests: quests, __debugSave: save, __debugInventory: inventory, __debugPlayer: player, __debugClock: clock, __debugState: state,
        __debugTeleport: (x, z, y) => { camera.pos = [x, y ?? Math.max(world.h(x, z), -0.5) + PLAYER_EYE_HEIGHT, z]; player.settle(); },
        __debugRevealAll: () => { for (let j = 0; j < mapState.size; j++) for (let i = 0; i < mapState.size; i++) { const [x, z] = mapState.cellCenter(i, j); mapState.update([x, 0, z]); } } });
}

await renderer.load(world.scene());
if (renderer.stats.workers === 0) startBtn.title = 'Drawing on one thread';
requestAnimationFrame(frame);
