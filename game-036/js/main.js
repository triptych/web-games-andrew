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
import { initUI, place, hint, setPrompt, setSign, card, hideCard } from './ui.js';
import { events } from './events.js';
import { state } from './state.js';
import { initAudio, playUiClick, playArrive, setSoundscape, applyVolume, playDrip, playPage, meter } from './sounds.js';
import { SEED_STORAGE_KEY, FOV, VIEW_FAR, DAY_MINUTES, START_HOUR, REST_RATE, REST_DUSK, PLAYER_EYE_HEIGHT, VERSION } from './config.js';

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

const spawn = world.spawn ?? { x: world.sites.library.door[0], z: world.sites.library.door[1], yaw: 0 }, player = new Player(camera, world, [spawn.x, 0, spawn.z]);
camera.yaw = spawn.yaw; camera.pitch = 0.03;

initUI();
const mapUI = new MapUI(mapState, camera), quests = new QuestLog({ mapState });
const save = new SaveManager({ seedString, camera, world, itemManager, collections, mapState, quests, clock });
const panels = new Panels({ camera, quests, save, mapUI });
const resumed = save.load();
[camera.pos[0], camera.pos[2]] = world.freeOf(camera.pos[0], camera.pos[2], camera.pos[1]);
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
    startBtn.blur();
    if (!resumed) {
        const T = camera.touch;
        const say = (...a) => { if (!player.bench) hint(...a); };
        setTimeout(() => say(T ? 'Left thumb to walk · right thumb to look' : 'W A S D to walk · mouse to look · Shift to hurry', 8000), 2600);
        setTimeout(() => say(T ? 'The trails all lead somewhere' : 'The trails all lead somewhere · M for the map', 7000), 16000);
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
events.on('settingsChanged', ({ key }) => { if (key === 'volume' || key === 'music') applyVolume(); if (key === 'taste') { renderer.taste = settings.get('taste'); renderer.calm = 0; } });
renderer.taste = settings.get('taste');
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
/** Standing by a signpost: what the boards say, with arrows for the way you are facing. */
function readSign() {
    const p = camera.pos, s = !player.bench && world.signs.find((q) => Math.hypot(q.x - p[0], q.z - p[2]) < 3 && Math.abs(q.y - p[1] + PLAYER_EYE_HEIGHT) < 2);
    if (!s) { setSign(null); return; }
    setSign(s.ways.map((w) => { const a = ((Math.PI - w.turn - camera.yaw) / (Math.PI / 4) % 8 + 16.5) % 8 | 0; return ['↑↗→↘↓↙←↖'[a], PLACES[w.to][0]]; }));
}
let reading = null;
/** The note within reach that you are most nearly facing. */
const noteNear = () => { const p = camera.pos, f = camera.forwardXZ(); let best = null, bs = 2; for (const n of world.notes) { const dx = n.x - p[0], dz = n.z - p[2], d = Math.hypot(dx, dz); if (d < 1.9 && Math.abs(n.y - p[1] + PLAYER_EYE_HEIGHT) < 1.6) { const s = d - (dx * f[0] + dz * f[2]) / (d || 1) * 0.5; if (s < bs) { bs = s; best = n; } } } return best; };
function use() {
    if (!started || paused()) return;
    if (player.bench) { player.stand(); return; }
    const n = noteNear(); if (n) { reading = n; card(n.title, n.text, '', 14000); setPrompt(null); playPage(); return; }
    const b = benchNear(); if (b) { player.sit(b); hint(null); }
}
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

/** The lamp and its beam, as the shader wants them: position, axis, haze, glare. */
function beamAt(t, e, night) {
    const L = world.sites.lighthouse, x = L.x, y = L.y + TOWER.h + 1.3, z = L.z, a = t * 0.42, n = Math.hypot(1, 0.03), d = Math.hypot(x - e[0], z - e[2]);
    const face = Math.max(0, Math.cos(a - Math.atan2(e[0] - x, e[2] - z))) ** 30;      // brighter as it swings across you
    // Looking straight into it is a flash at the lamp, not a grey sheet over everything.
    const s = Math.max(0, d * Math.cos(a - Math.atan2(e[0] - x, e[2] - z))), off = Math.hypot(d * Math.sin(a - Math.atan2(e[0] - x, e[2] - z)), e[1] - y + s * 0.03), veil = 1 / (1 + (off / (0.45 + s * 0.05)) ** 2);
    return [x, y, z, Math.sin(a) / n, -0.03 / n, Math.cos(a) / n, night * 0.62 * (1 - 0.88 * veil) * Math.min(1, 0.3 + Math.max(0, Math.hypot(d, e[1] - y) - 3) / 22), night * (0.8 + face * 1.6) * Math.min(1, 0.4 + d / 60)];
}

events.on('itemCollected', () => { foundAt = [...camera.pos]; });

// ---------- frame ----------
let last = performance.now(), T = 40, shown = false, sky = null, slow = 0, rest = 1, satFor = 0, dripN = 0, fresh = false, quiet = 0, lastLook = 0, foundAt = null;
const skyOff = [(seed >>> 3) % 512, (seed >>> 14) % 512], pool = new Float32Array(12), list = [], caveSeen = () => { if (!state.sawCave) { state.sawCave = true; events.emit('caveEntered'); } };
/** Ask for a picture of the world as it is now, unless one is being drawn or nothing has moved since. */
function request() {
    if (!fresh || !renderer.ready || renderer.busy) return;
    fresh = false;
    const p = camera.pos;
    const eye = started ? player.eye() : { pos: [p[0], p[1] + 0.25 + Math.sin(T * 0.2) * 0.1, p[2]], yaw: camera.yaw + Math.sin(T * 0.045) * 0.3, pitch: camera.pitch + 0.02 }, e = eye.pos;
    const cave = started && player.inCave, building = !cave && world.isInsideBuilding(e), day = 1 - sky.night, L = world.lampsFor(e, cave, day);
    const env = { ...sky, t: T, sea: Math.sin(T * 0.42) * 0.07, skyX: skyOff[0] + clock.day * 173, skyZ: skyOff[1] + clock.day * 97, under: cave, inside: building, lamps: L.lamps, indoor: L.indoor, pool: world.drips(T, pool), beam: sky.night > 0.12 && !cave ? beamAt(T, e, sky.night) : null };
    list.length = 0;
    const mouth = cave && world.caveAt(e[0], e[2]).i < 9;
    if (!cave || mouth) { world.fauna.emit(list, T, e, sky); if (sky.night > 0.15) { const c = world.sites.camp; for (let i = 0; i < 2; i++) list.push('flame' + (1 + ((T * 9 + i * 2) | 0) % 4), c.x, c.y + 0.05, c.z, (T * 3 | 0) + i * 1.7, 0.85 + Math.sin(T * 11 + i) * 0.12); } }
    itemManager.emit(list, T, e); collections.emit(list, e);
    renderer.sunlight(env.sun);
    renderer.seated = !!player.bench;
    renderer.still = !started || quiet > 1;      // nobody is moving: spend the time on sharpness
    renderer.draw(eye, env, list, VIEW_FAR, !cave || mouth);
}
renderer.onidle = request;

function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    const live = started && !paused();
    if (!started || live) {
        T += dt;
        // Sitting lets the hours run, but lingers over sunrise and sunset.
        const h = clock.hour, slowly = (h > 4.8 && h < 7.6) || (h > 16.4 && h < 19.7), want = player.bench && player.sitT >= 1 ? (slowly ? REST_DUSK : REST_RATE) : 1;
        rest += (want - rest) * Math.min(1, dt * (want < rest ? 1.6 : 0.45));
        clock.hour += dt * 24 / (DAY_MINUTES * 60) * (started ? (rest > 1.5 ? rest : sky && sky.night > 0.9 ? 2 : 1) : 0.3);
        if (clock.hour >= 24) { clock.hour -= 24; clock.day++; }
    }
    if (!sky || live || !started) { sky = skyAt(clock.hour, clock.day); }
    const p = camera.pos;
    if (live) {
        player.update(dt);
        world.fauna.update(dt, T, p, player.speed, sky);
        itemManager.update(p); collections.update(p);
        if (player.inCave && world.caveAt(p[0], p[2]).i > 4) caveSeen();
        if ((slow += dt) > 0.2) { slow = 0; state.setRegion(world.regionMap.regionAt(p[0], p[2])); arrivals(now / 1000); mapUI.update(p); if (reading && noteNear() !== reading) { reading = null; hideCard(); } satFor = player.bench ? satFor + 0.2 : 0; readSign(); setPrompt(player.bench ? (player.sitT >= 1 && satFor < 6 ? (camera.touch ? 'Tap to stand' : 'E to stand') : null) : noteNear() ? (noteNear() === reading ? null : camera.touch ? 'Look closer' : 'E · look closer') : benchNear() ? (camera.touch ? 'Sit a while' : 'E · sit a while') : null); }
        const dn = Math.floor(T / 1.7); if (dn !== dripN) { dripN = dn; if (player.inCave) playDrip(Math.hypot(world.cavePool.x - p[0], world.cavePool.z - p[2])); }
        const look = camera.yaw + camera.pitch; quiet = player.speed < 0.05 && Math.abs(look - lastLook) < 0.0008 ? quiet + dt : 0; lastLook = look;
        // Walk on and the card about your find lets go.
        if (foundAt && Math.hypot(foundAt[0] - p[0], foundAt[2] - p[2]) > 7) { foundAt = null; if (!reading) hideCard(); }
        save.update(dt);
    } else if (!started) world.fauna.update(dt, T, p, 0, sky);
    if (started && (sndT += dt) > 0.25) { sndT = 0; listen(sky); }

    // Show what the workers finished, then ask for the next picture.
    const sent = renderer.present();
    if (sent) { if (!shown) { shown = true; document.body.classList.add('ready'); startBtn.disabled = false; startBtn.textContent = resumed ? 'Keep walking' : 'Begin walking'; } }
    fresh = true; request();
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
    Object.assign(window, { __debugWorld: world, __debugCamera: camera, __debugItems: itemManager, __debugCollections: collections, __debugRenderer: renderer, __debugMap: mapState, __debugQuests: quests, __debugSave: save, __debugInventory: inventory, __debugPlayer: player, __debugClock: clock, __debugState: state, __debugMeter: meter,
        __debugTeleport: (x, z, y) => { camera.pos = [x, y ?? Math.max(world.h(x, z), -0.5) + PLAYER_EYE_HEIGHT, z]; player.settle(); },
        __debugRevealAll: () => { for (let j = 0; j < mapState.size; j++) for (let i = 0; i < mapState.size; i++) { const [x, z] = mapState.cellCenter(i, j); mapState.update([x, 0, z]); } } });
}

await renderer.load(world.scene());
if (renderer.stats.workers === 0) startBtn.title = 'Drawing on one thread';
requestAnimationFrame(frame);
