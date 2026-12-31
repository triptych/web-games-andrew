// The Garden of Games: boots the island, runs the loop and wires input,
// picking, audio and the UI together.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { roundBloom, scrubBloom } from './bloom.js';
import games from '../../js/gamedata.js';
import { buildLayout, projectOnPath, samplePath, PLAZA_R, PATH_HALF, GATE_S, PAVILION_PLAZA } from './layout.js';
import { Island } from './terrain.js';
import { VC, SUMMIT } from './volcano-data.js';
import { setTextureQuality } from './textures.js';
import { bakeReady, bakeSettle } from './bakecache.js';
import { makeMaterials } from './materials.js';
import { Sky } from './sky.js';
import { Weather, WEATHER } from './weather.js';
import { Water } from './water.js';
import { buildArchitecture } from './architecture.js';
import { buildPaths } from './paths.js';
import { planSpurs, buildWalks } from './walks.js';
import { buildStatues, hoverUniforms, STATUE_TOP } from './statues.js';
import { buildVegetation, updateGrass, windUniforms } from './vegetation.js';
import { Vines, sparkleVine } from './vines.js';
import { Particles, Bursts } from './particles.js';
import { Hologram } from './hologram.js';
import { Controls } from './controls.js';
import { NavGrid } from './nav.js';
import { AudioEngine } from './music.js';
import { UI } from './ui.js';
import { IslandMap } from './map.js';
import { nextFrame, store, smoothstep, lerp, damp } from './util.js';
import { FoxVisitor } from './fox.js';
import { DetailCull } from './lod.js';
import { Works } from './works.js';
import { Foundry } from './foundry.js';
import { Hut, buildHutExterior } from './hut.js';
import { Galaxy } from './galaxy.js';
import { Subway } from './subway.js';
import { Boat } from './boat.js';
import { Fishing } from './fishing.js';
import { Fireworks, SHOW_DIST } from './fireworks.js';
import { Cinderpeak } from './cinderpeak.js';
import { Mine } from './mine.js';
import { MineAudio } from './mine-audio.js';
import { END_S } from './minepath.js';
import { Tower } from './tower.js';
import { Scope } from './scope.js';
import { FountainSub } from './submarine.js';
import { Undersea } from './undersea.js';
import { Forest } from './forest.js';
import { inDoorway, rayPortal } from './forest-portal.js';
import { Gearfall } from './gearfall.js';
import { PaperNote } from './gearfall-ui.js';
import { onHatch } from './gear-hatch.js';
import { Arcade } from './arcade.js';
import { Carousel } from './carousel.js';
import { Ship } from './ship.js';
import { buildWharf } from './wharf.js';
import { buildWell, atWell } from './well.js';
import { Grotto } from './grotto.js';
import { buildRocketSite, atHatch, SHIP_NAME, ROCKET_ACCENT } from './rocket-site.js';
import { Rocket } from './rocket.js';
import { Companion } from './companion.js';

const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');

// ---------------------------------------------------------------- quality

function pickQuality() {
    const coarse = matchMedia('(pointer: coarse)').matches;
    const small = Math.min(innerWidth, innerHeight) < 700;
    let tier = params.get('q') || (store.get('lowGfx', false) ? 'low' : coarse && small ? 'low' : coarse ? 'medium' : 'high');
    const Q = {
        high: { shadows: 2048, shadowBox: 42, waterStep: 1.0, waterSegs: 256, treeTries: 9000, rockTries: 5000, grassDensity: 3.0, bladesPerClump: 5, grassFade: 36, flowerScale: 1, wildflowers: 2600, motes: 5, fireflies: 260, plaqueCell: 512, tex: 512, bloom: true, maxPR: 2, terrainRes: 0.8, lights: 6, samples: 4 },
        medium: { shadows: 1536, shadowBox: 36, waterStep: 1.4, waterSegs: 192, treeTries: 8000, rockTries: 4000, grassDensity: 2.0, bladesPerClump: 4, grassFade: 32, flowerScale: 0.8, wildflowers: 1600, motes: 3, fireflies: 170, plaqueCell: 512, tex: 512, bloom: true, maxPR: 1.5, terrainRes: 0.9, lights: 4, samples: 2 },
        low: { shadows: 1024, shadowBox: 30, waterStep: 2.0, waterSegs: 128, treeTries: 6000, rockTries: 3000, grassDensity: 0.9, bladesPerClump: 4, grassFade: 23, flowerScale: 0.6, wildflowers: 800, motes: 2, fireflies: 90, plaqueCell: 256, tex: 256, bloom: false, maxPR: 1.5, terrainRes: 1.1, lights: 2, samples: 0 },
    };
    if (!Q[tier]) tier = 'high';
    const q = { tier, ...Q[tier] };
    // ?pr=0.5 pins the pixel ratio (handy for software-GL test runs)
    if (params.has('pr')) q.fixedPR = Number(params.get('pr'));
    // ?bloom=0 and ?samples=0 switch a single post-processing feature off (to bisect render bugs)
    if (params.has('bloom')) q.bloom = params.get('bloom') !== '0';
    if (params.has('samples')) q.samples = Number(params.get('samples'));
    return q;
}

// ---------------------------------------------------------------- world

function makeWorld(layout, island, quality) {
    const w = {
        layout, island, quality, root: new THREE.Group(),
        colliders: [], floors: [], boxFloors: [], spans: [], dynFloors: [], vines: [], lampSpots: [], updaters: [], glowMats: [], nightSigns: [],
        flowerBeds: [], hedges: [], cypress: [], topiary: [], windows: [], runes: [], altars: [], beacons: [], fountains: [],
        landmarks: [], petalSources: [], sparkSources: [], statues: [], statueGlows: [],
    };
    w.groundAt = (x, z) => island.heightAt(x, z);
    // decks along a straight line, like the bridge: { ax, az, bx, bz, half, heightAt(t) }
    w.spanAt = (x, z) => {
        for (const s of w.spans) {
            const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz;
            const t = ((x - s.ax) * dx + (z - s.az) * dz) / l2;
            if (t < 0 || t > 1) continue;
            if (Math.abs((x - s.ax) * dz - (z - s.az) * dx) / Math.sqrt(l2) <= s.half) return s.heightAt(t);
        }
        return -Infinity;
    };
    // floors that move (the galleon's decks): functions of (x, z) giving a height, or -Infinity
    w.dynAt = (x, z) => {
        let h = -Infinity;
        for (const f of w.dynFloors) h = Math.max(h, f(x, z));
        return h;
    };
    w.onDeck = (x, z) => w.boxFloors.some((b) => x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1) || w.spanAt(x, z) > -Infinity || w.dynAt(x, z) > -Infinity;
    w.walkHeight = (x, z) => {
        let h = Math.max(island.heightAt(x, z), w.spanAt(x, z), w.dynAt(x, z));
        for (const f of w.floors) if (!f.block && (x - f.x) ** 2 + (z - f.z) ** 2 < f.r * f.r && f.y > h) h = f.y;
        for (const b of w.boxFloors) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && b.y > h) h = b.y;
        return h;
    };
    w.inPlaza = (x, z) => {
        for (const sp of layout.spokes) if (Math.hypot(x - sp.pavilion.x, z - sp.pavilion.z) < PAVILION_PLAZA + 0.4) return true;
        for (const f of layout.features) {
            if (f.type === 'fountain' && Math.hypot(x - f.x, z - f.z) < 6.6) return true;
            if (f.type === 'carousel' && Math.hypot(x - f.x, z - f.z) < 9.7) return true;
        }
        return w.spanAt(x, z) > -Infinity;
    };
    // flagstones underfoot: a path, the Ring Walk or a plaza
    w.paved = (x, z) => island.pathDistAt(x, z) < PATH_HALF + 0.2 || Math.hypot(x, z) < PLAZA_R || w.inPlaza(x, z);
    const CELL = 4;
    w.finalize = () => {
        w.grid = new Map();
        for (const c of w.colliders) {
            const i0 = Math.floor((c.x - c.r) / CELL), i1 = Math.floor((c.x + c.r) / CELL);
            const j0 = Math.floor((c.z - c.r) / CELL), j1 = Math.floor((c.z + c.r) / CELL);
            for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
                const k = i * 7919 + j;
                if (!w.grid.has(k)) w.grid.set(k, []);
                w.grid.get(k).push(c);
            }
        }
    };
    const empty = [];
    w.collidersNear = (x, z) => w.grid?.get(Math.floor(x / CELL) * 7919 + Math.floor(z / CELL)) || empty;
    return w;
}

function lighthouseBeams(world, scene) {
    const mat = new THREE.ShaderMaterial({
        uniforms: { uOpacity: { value: 0 } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: 'uniform float uOpacity; varying vec2 vUv; void main(){ float a = pow(max(vUv.y, 0.0), 2.0) * uOpacity * 0.35; gl_FragColor = vec4(vec3(1.0, 0.85, 0.55) * a, 1.0); }',
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const beams = world.beacons.map((b) => {
        const g = new THREE.Group();
        g.position.set(b.x, b.y, b.z);
        for (const s of [0, Math.PI]) {
            const cone = new THREE.Mesh(new THREE.ConeGeometry(4, 46, 24, 1, true).translate(0, -23, 0).rotateZ(Math.PI / 2), mat);
            cone.rotation.y = s;
            g.add(cone);
        }
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd890 }));
        g.add(lamp);
        scene.add(g);
        return { g, lamp };
    });
    const lampTint = new THREE.Color(0xffd890);
    const smokeAt = new THREE.Vector3(VC.x, SUMMIT, VC.z);
    return (dt, night, camPos) => {
        mat.uniforms.uOpacity.value = night;
        const smokeD = camPos.distanceToSquared(smokeAt);
        for (const b of beams) {
            b.g.rotation.y += dt * 0.5;
            // transparents are drawn in renderOrder, not by depth, and the volcano's smoke, glow and
            // lava sit at 4-6 -- so a beam nearer than the volcano has to be drawn after them (or the
            // smoke paints over it), and one beyond the volcano before them
            const order = camPos.distanceToSquared(b.g.position) < smokeD ? 6.5 : 0;
            b.g.children.forEach((c) => { c.visible = night > 0.05; c.renderOrder = order; });
            b.lamp.visible = true;
            b.lamp.material.color.copy(lampTint).multiplyScalar(0.4 + night * 2.5);
        }
    };
}

// ---------------------------------------------------------------- picking

const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();

function rayCylinder(o, d, cx, cz, r, y0, y1) {
    const ox = o.x - cx, oz = o.z - cz;
    const a = d.x * d.x + d.z * d.z;
    const b = 2 * (ox * d.x + oz * d.z);
    const c = ox * ox + oz * oz - r * r;
    const disc = b * b - 4 * a * c;
    if (disc < 0 || a < 1e-8) return Infinity;
    const sq = Math.sqrt(disc);
    for (const t of [(-b - sq) / (2 * a), (-b + sq) / (2 * a)]) {
        if (t <= 0) continue;
        const y = o.y + d.y * t;
        if (y >= y0 && y <= y1) return t;
    }
    return Infinity;
}

function marchGround(world, o, d, maxT) {
    let prev = 0;
    for (let t = 0.5; t < maxT; t += t < 20 ? 0.35 : 0.8) {
        const x = o.x + d.x * t, z = o.z + d.z * t;
        const y = o.y + d.y * t;
        if (y < world.walkHeight(x, z) || y < 0) {
            // refine
            let lo = prev, hi = t;
            for (let i = 0; i < 8; i++) {
                const m = (lo + hi) / 2;
                const mx = o.x + d.x * m, mz = o.z + d.z * m;
                if (o.y + d.y * m < Math.max(world.walkHeight(mx, mz), 0)) hi = m;
                else lo = m;
            }
            return hi;
        }
        prev = t;
    }
    return Infinity;
}

// ---------------------------------------------------------------- boot

async function boot() {
    const ui = new UI(games);
    const canvas = document.getElementById('scene');
    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
        if (!renderer.capabilities.isWebGL2) throw new Error('WebGL2 required');
    } catch (e) {
        console.warn(e);
        ui.noWebGL();
        return;
    }
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    const quality = pickQuality();
    let pixelRatio = quality.fixedPR || Math.min(devicePixelRatio || 1, quality.maxPR);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(innerWidth, innerHeight, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.shadowMap.enabled = quality.shadows > 0;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    setTextureQuality(quality.tex, Math.min(8, renderer.capabilities.getMaxAnisotropy()));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 3000);
    camera.position.set(0, 40, 120);

    ui.progress(0.03, 'Laying out the paths…');
    await nextFrame();
    const layout = buildLayout(games);
    ui.progress(0.06, 'Raising the island…');
    // what earlier visits baked (terrain, painted textures) is read in the background from the start
    await Promise.all([nextFrame(), bakeReady()]);
    const island = new Island(layout, quality.terrainRes);
    const world = makeWorld(layout, island, quality);
    world.ui = ui;
    scene.add(world.root);

    ui.progress(0.16, 'Quarrying marble…');
    await nextFrame();
    world.mats = makeMaterials();
    const sky = new Sky(scene, renderer, quality);
    world.sky = sky;
    sky.setTime(params.has('t') ? Number(params.get('t')) : 0.33);
    const terrain = island.buildMesh();
    scene.add(terrain);
    ui.progress(0.22, 'Filling the sea…');
    await nextFrame();
    const water = new Water(scene, island, sky, quality);

    ui.progress(0.26, 'Raising pavilions…');
    await nextFrame();
    buildArchitecture(world);
    world.wharf = buildWharf(world);
    world.hut = buildHutExterior(world);
    // the glowing well beside the Hearthgarden
    buildWell(world);
    // the crashed rocket on its headland past the grove
    buildRocketSite(world);
    // the toy submarine in the Moon Fountain's pool
    const fountainSub = new FountainSub(world);
    // the Starlight Carousel on its plaza between the paths
    const carousel = new Carousel(world);
    ui.progress(0.29, 'Smoking out a volcano…');
    await nextFrame();
    const volcano = new Cinderpeak({ world, scene, sky, quality, water });
    // the mountain coughs after dark; the sound reaches you late, by its distance
    volcano.mountain.onErupt = (delay, strength, dist) => window.setTimeout(() => audio.volcanoRumble({ near: Math.max(0.06, 1 - dist / 1800), size: strength }), Math.max(0, delay * 1000 - 200));
    planSpurs(world);
    buildPaths(world);
    buildWalks(world);
    ui.progress(0.33, 'Carving statues…');
    await nextFrame();
    const statues = buildStatues(world);
    const statueByGame = new Map(statues.map((s) => [s.game, s]));
    ui.progress(0.38, 'Planting the gardens…');
    await nextFrame();
    buildVegetation(world);
    ui.progress(0.45, 'Coaxing the vines…');
    await nextFrame();
    const vines = new Vines(world);
    const audio = new AudioEngine();
    const weather = new Weather(scene, sky, audio, quality);
    if (WEATHER[params.get('w')]) {
        weather.set(params.get('w'));
        Object.assign(weather.v, weather.target);
        weather.auto = false;
    } else weather.rollFirst();
    const hologram = new Hologram(world, games);
    const particles = new Particles(world);
    particles.build();
    const bursts = new Bursts(world);
    const beams = lighthouseBeams(world, scene);
    world.finalize();
    // auto-walks detour round anything in their way (cells are worked out on demand)
    {
        const L = world.layout;
        let reach = L.islandR + 20;
        for (const sp of world.spans) reach = Math.max(reach, Math.hypot(sp.ax, sp.az) + 10, Math.hypot(sp.bx, sp.bz) + 10);
        if (L.islet.x !== undefined) reach = Math.max(reach, Math.hypot(L.islet.x, L.islet.z) + 20);
        world.nav = new NavGrid(world, reach);
    }

    // lamp light pool
    const lampLights = [];
    for (let i = 0; i < quality.lights; i++) {
        const l = new THREE.PointLight(0xffb45a, 0, 13, 2);
        scene.add(l);
        lampLights.push(l);
    }
    let lampTimer = 1;

    // post-processing
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: quality.samples });
    const composer = new EffectComposer(renderer, rt);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);
    const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.42, 0.5, 1.15);
    // its blurs are nearly box blurs, which give small lights square halos: make them Gaussian (see bloom.js)
    roundBloom(bloom);
    // and drop any NaN pixel a shader produces before the blur can smear it into a flashing block (see bloom.js)
    scrubBloom(bloom);
    if (quality.bloom) composer.addPass(bloom);
    composer.addPass(new OutputPass());

    // The galaxy is soft additive glow that gains nothing from MSAA, and multisampled half-float
    // targets render it near-black on some Intel/D3D11 drivers, so it is drawn without.
    const setMSAA = (on) => {
        const n = on ? quality.samples : 0;
        for (const t of [composer.renderTarget1, composer.renderTarget2]) {
            if (t.samples === n) continue;
            t.samples = n;
            t.dispose();
        }
    };

    const controls = new Controls(world, camera, canvas);
    world.controls = controls;
    // a fox spirit from Worldroot comes by on about one visit in five (?fox=1 always, ?fox=0 never)
    const fox = new FoxVisitor(scene, world, controls, camera, { force: params.get('fox') });
    fox.onHome = (dist) => {
        if (dist < 40) ui.hint('The fox dashed through the shimmering door in the Great Tree · it must live on the other side', 7000);
    };
    // the dragonfly companion: it waits on the lamp at the end of the dock (?dragonfly=0 leaves it out)
    const companion = params.get('dragonfly') === '0' ? null : new Companion({
        scene, world, games, ui, audio, canvas, camera, fox,
        hooks: {
            travel: (dest) => companionTravel(dest),
            walkTo: (dest) => companionWalk(dest),
            walkToGame: (game) => walkToGame(game),
            openGame: (game) => openGame(game),
            showCard: (game) => ui.showCard(game, { fromHologram: true }),
            isStarred: (game) => ui.isStarred(game),
        },
    });
    const boat = new Boat(world, scene, camera, controls);
    const fishing = new Fishing({ world, scene, camera, controls, ui, audio, bursts, canvas, weather });
    ui.progress(0.52, 'Rigging the galleon…');
    await nextFrame();
    const ship = new Ship({ world, scene, camera, controls, ui, audio, quality });
    const riding = () => boat.busy || ship.busy;
    let shipHintShown = false;
    controls.canJump = () => !fishing.active && !ui.blocking && !riding() && !diving && !arcade?.busy;
    // The title orbit circles the island looking in, so its show goes up over the island's heart. The flying
    // boat circles it too, turning from the bow to the island and back, so each shell goes up ahead of the rider's view.
    const islandHeart = new THREE.Vector3(), ahead = new THREE.Vector3();
    const fireworksAim = () => {
        if (!entered) return islandHeart;
        if (carousel.busy) return carousel.aimAhead(camera, ahead, SHOW_DIST);
        if (!riding()) return null;
        camera.getWorldDirection(ahead).setY(0).normalize();
        return ahead.multiplyScalar(SHOW_DIST).add(camera.position);
    };
    const fireworks = new Fireworks(world, camera, audio, { high: 4096, medium: 3072, low: 2048 }[quality.tier], fireworksAim);
    const map = new IslandMap(world, document.getElementById('map-canvas'));
    map.ship = ship;

    const resize = () => {
        const w = innerWidth, h = innerHeight;
        camera.aspect = w / h;
        camera.fov = w < h ? 72 : 62;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(pixelRatio);
        renderer.setSize(w, h, false);
        composer.setPixelRatio(pixelRatio);
        composer.setSize(w, h);
    };
    // Resizing clears the canvas, so it must happen right before a render,
    // never after one — otherwise that frame is presented blank.
    let resizePending = false;
    addEventListener('resize', () => (resizePending = true));
    resize();

    // The bar must not reach 100% until the first frame can really be drawn. Compiling every shader
    // program, building the post-processing targets and uploading the textures all happen on the first
    // render, and that is the longest stall of the whole load, so it is done here, behind its own steps
    // (each awaits a frame first, so its caption is on screen before the browser blocks on the work).
    ui.progress(0.58, 'Lighting the lamps…');
    await nextFrame();
    if (renderer.compileAsync) await renderer.compileAsync(scene, camera);
    else renderer.compile(scene, camera);
    ui.progress(0.66, 'Warming the sky…');
    await nextFrame();
    {
        // draw one frame through the real composer, from where the title orbit begins
        const R = layout.islandR * 0.85;
        camera.position.set(Math.sin(-0.6) * R, 30, Math.cos(-0.6) * R);
        camera.lookAt(0, 4, 0);
        composer.render();
        renderer.getContext().finish(); // wait for the GPU, so the stall lands here and not after "Ready"
    }
    ui.progress(1, 'Ready.');
    await nextFrame(); // let the full bar paint before the title buttons replace it

    // ------------------------------------------------------------ state

    let entered = false;
    let intro = null; // fly-in transition
    let orbitA = -0.6;
    let muted = store.get('muted', false);
    audio.muted = muted;
    ui.sound(muted);
    let hovered = null;
    let lastHoverSound = 0;
    let mouse = null;
    let highlight = { id: -1, until: 0 };
    let zoneKey = '';
    const clock = new THREE.Clock();
    let elapsed = 0;
    let fireworksPending = params.has('fireworks');
    // the Works under the clock tower: built on the first visit
    let works = null;
    // the Robot Foundry down the lift at the far end of the Works: built on the first ride
    let foundry = null, liftArmed = false, foundryHintShown = false;
    // the Hut by the dock and the galaxy in its sphere: both built on the first visit
    let hut = null, galaxy = null;
    // the Violet Line behind the ticket on the desk: built on the first ride
    let subway = null;
    // the Observatory's tower and the view through its telescope: built on the first visit
    let tower = null, scope = null, scoping = null;
    // the Lighthouse Arcade behind the lighthouse door: built on the first visit
    let arcade = null, arcadeHintShown = false, lhDoorHintShown = false;
    // the sea inside the fountain's submarine: built on the first dive
    let undersea = null, diving = null, subPending = false, subHintShown = false;
    // the Springwood through the door in the Great Tree: built on the first visit
    let forest = null, treeArmed = false, treeHintShown = false, forestHintShown = false;
    // Gearfall, down the trap door behind the Great Gear: built on the first visit
    let city = null, hatchArmed = false, hatchHintShown = false, cityHintShown = false;
    // the Glowing Well beside the Hearthgarden and the garden under it: built on the first visit
    let grotto = null, wellArmed = false, wellHintShown = false;
    // the Silver Comet, crashed past the grove, and the worlds beyond its transporter: built on the first visit
    let rocket = null, rocketArmed = false, rocketHintShown = false;
    // the maintenance log on the hut's desk
    const paperNote = new PaperNote();
    let trip = null;       // falling into / climbing out of the sphere

    /**
     * The hut television's channels: live pictures of the island's secret places. Each draws a
     * scene the garden already has from a camera of its own (see hut-tv.js). The galaxy and the
     * Violet Line are built the first time they're tuned in (and shared with the real trips); the
     * arcade and the Works only come in once you have found them.
     */
    function tvChannels() {
        const garden = (name, sub, aim, prep) => ({
            name, sub, ready: () => true, scene: () => scene, aim,
            prep: (dt, t) => {
                water.update(t);
                windUniforms.uWindTime.value = t;
                prep?.(dt, t);
            },
        });
        const list = [];
        if (world.pier) {
            const s = world.pier.stand, y = world.walkHeight(s.x, s.z);
            const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);
            list.push(garden('The Fishing Hole', 'Pier camera · the far side of the island', (cam, t) => {
                // from a pole beside the end of the pier, panning slowly across the water
                cam.position.set(s.x - fx * 3 + fz * 2.2, y + 3.4, s.z - fz * 3 - fx * 2.2);
                const a = Math.sin(t * 0.1) * 0.5;
                const lx = fx * Math.cos(a) - fz * Math.sin(a), lz = fz * Math.cos(a) + fx * Math.sin(a);
                cam.lookAt(s.x + lx * 18, 0.2, s.z + lz * 18);
            }));
        }
        list.push({
            name: 'The Galaxy in the Glass', sub: 'Inside the sphere on the desk', ready: () => true,
            scene: () => (galaxy ??= new Galaxy()).scene,
            aim: (cam, t, dt, h) => galaxy.update(dt, cam, { x: 0, y: 0 }, h, 10),
        });
        list.push({
            name: 'The Violet Line', sub: 'Hearthside station · platform camera', ready: () => true, gain: 1.8,
            scene: () => (subway ??= new Subway({ renderer, ui, mats: world.mats, audio, quality })).scene,
            aim: (cam, t) => {
                cam.position.set(-8.2, 3.3, -26);
                cam.lookAt(-1.5 + Math.sin(t * 0.13) * 3.5, 1.2, 8);
            },
        });
        const moon = world.landmarks.find((l) => l.name === 'The Moon Fountain');
        const mf = moon && world.fountains.reduce((a, f) => (Math.hypot(f.x - moon.x, f.z - moon.z) < Math.hypot(a.x - moon.x, a.z - moon.z) ? f : a), world.fountains[0]);
        if (mf) {
            list.push(garden('The Moon Fountain', 'Somebody is down there in a submarine', (cam, t) => {
                const a = t * 0.05;
                cam.position.set(mf.x + Math.sin(a) * 7.5, mf.poolY + 3.2, mf.z + Math.cos(a) * 7.5);
                cam.lookAt(mf.x, mf.poolY + 0.4, mf.z);
            }, (dt, t) => fountainSub.update(dt, t, sky.state.night)));
        }
        list.push({
            name: 'The Lighthouse Arcade', sub: 'Free play · open all night', hint: 'There is a door at the foot of the lighthouse',
            ready: () => !!arcade,
            scene: () => arcade.scene,
            prep: (dt, t) => arcade.tick(t),
            aim: (cam, t) => {
                const sp = arcade.plan.spawn;
                cam.position.set(sp.x + 5.5, 4.4, sp.z + 1.6);
                cam.lookAt(sp.x - 2 + Math.sin(t * 0.09) * 8, 1.2, sp.z - 14);
            },
        });
        list.push({
            name: 'The Robot Foundry', sub: 'Line 1 · the head shop camera', hint: 'There is a lift at the far end of the Works',
            ready: () => !!foundry,
            scene: () => foundry.scene,
            prep: (dt) => foundry.tick(dt),
            aim: (cam, t) => {
                cam.position.set(11, 6.5, 9);
                cam.lookAt(0, 2.6 + Math.sin(t * 0.1) * 0.5, -14 + Math.sin(t * 0.07) * 10);
            },
        });
        list.push({
            name: 'The Works', sub: 'Under the clock tower · the machines never stop', hint: 'Cross the bridge to the clock tower and go through the door at its foot',
            ready: () => !!works,
            scene: () => works.scene,
            aim: (cam, t) => {
                const sp = works.spawn;
                cam.position.set(sp.x + 3, 5.5, sp.z + 2);
                cam.lookAt(sp.x + Math.sin(t * 0.08) * 6, 2, sp.z - 12);
            },
        });
        return list;
    }
    const look = { x: 0, y: 0 };
    let roomKind = null;   // which room 'below' means: 'works' | 'foundry' | 'hut' | 'subway' | 'mine' | 'tower' | 'arcade' | 'forest' | 'city' | 'well' | 'rocket'
    let below = false;
    let transit = false;   // fading through a door
    let doorArmed = false; // you must step away from a door before it takes you again
    let towerHintShown = false, obsDoorHintShown = false;
    let worksHintShown = false, doorHintShown = false, hutHintShown = false, hutDoorHintShown = false, orbHintShown = false, boatHintShown = false;
    let boardPending = false; // walking to the dock edge to climb into the boat
    let fishPending = false;  // walking out along the pier to pick up the rod
    let carouselPending = -1; // walking over to the carousel to climb onto that creature
    let carouselHintShown = false;
    // Cinderpeak: the Standing Stones lead to its cove, a cart there rides into the mine, and a dais leads home
    let place = 'garden';     // 'garden' | 'cove' | 'mine'
    let mine = null, mineAudio = null;
    let portalArmed = false, portalPending = false, daisArmed = false, cartArmed = false, cartPending = false;
    let stonesHintShown = false, coveHintShown = false;
    const altar = world.altars[0] ?? null;
    const stones = world.landmarks.find((l) => l.name === 'The Standing Stones') ?? null;
    /** A way into the ring of stones: the gap nearest the hub, and the spot just inside it. */
    const stonesStand = (() => {
        if (!altar || !stones) return null;
        const toHub = Math.atan2(-altar.x, -altar.z);
        let best = null;
        for (let k = 0; k < 9; k++) {
            const a = ((k + 0.5) / 9) * Math.PI * 2;
            const d = Math.abs(Math.atan2(Math.sin(a - toHub), Math.cos(a - toHub)));
            if (!best || d < best.d) best = { a, d };
        }
        const out = { x: altar.x + Math.sin(best.a) * 6.8, z: altar.z + Math.cos(best.a) * 6.8 };
        const inner = { x: altar.x + Math.sin(best.a) * 2.3, z: altar.z + Math.cos(best.a) * 2.3 };
        return { ...out, inner, yaw: Math.atan2(-(altar.x - out.x), -(altar.z - out.z)) };
    })();
    const mineDrives = () => !!mine && (mine.state === 'boarding' || mine.state === 'riding' || mine.state === 'exiting');

    const setHover = (h) => {
        const prevId = hovered?.statue?.id ?? -2;
        hovered = h;
        const id = h?.statue?.id ?? -1;
        if (id >= 0 && id !== prevId && performance.now() - lastHoverSound > 250) {
            audio.hover();
            lastHoverSound = performance.now();
        }
        for (const k of ['prev', 'next']) hologram.arrows[k].userData.hover = h?.type === 'arrow' && h.key === k;
        hologram.hover = h?.type === 'panel' ? 1 : 0;
        document.body.classList.toggle('can-hover-pick', !!h && h.type !== 'ground');
    };

    function pick(cx, cy) {
        ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        const o = ray.ray.origin, d = ray.ray.direction;
        if (place === 'cove') return volcano.pick(ray);
        let best = null, bt = Infinity;
        // the swirling motes over the Standing Stones' altar
        if (altar) {
            const t = rayCylinder(o, d, altar.x, altar.z, 1.7, altar.y - 0.2, altar.y + 5);
            if (t < 90) {
                bt = t;
                best = { type: 'portal', t };
            }
        }
        // the shimmering door in the Great Tree
        if (world.treePortal) {
            const t = rayPortal(world.treePortal, ray);
            if (t < bt && t < 90) {
                bt = t;
                best = { type: 'treePortal', t };
            }
        }
        // the trap door behind the Great Gear
        if (world.gearHatch) {
            const hh = ray.intersectObject(world.gearHatch.hit, false)[0];
            if (hh && hh.distance < bt && hh.distance < 40) {
                bt = hh.distance;
                best = { type: 'gearHatch', t: bt };
            }
        }
        // the glowing well beside the Hearthgarden
        if (world.well) {
            const wh = ray.intersectObject(world.well.hit, false)[0];
            if (wh && wh.distance < bt && wh.distance < 45) {
                bt = wh.distance;
                best = { type: 'well', t: bt };
            }
        }
        // the crashed rocket
        if (world.rocket) {
            const rh = ray.intersectObject(world.rocket.hit, false)[0];
            if (rh && rh.distance < bt && rh.distance < 60) {
                bt = rh.distance;
                best = { type: 'rocket', t: bt };
            }
        }
        for (const st of statues) {
            const t = rayCylinder(o, d, st.x, st.z, 0.9, st.y, st.y + STATUE_TOP);
            if (t < bt && t < 70) {
                bt = t;
                best = { type: 'statue', statue: st, t };
            }
        }
        const hits = ray.intersectObjects(hologram.pickables, false);
        if (hits.length && hits[0].distance < bt && hits[0].distance < 60) {
            const obj = hits[0].object;
            bt = hits[0].distance;
            best = obj.userData.kind === 'arrow' ? { type: 'arrow', dir: obj.userData.dir, key: obj.userData.dir > 0 ? 'next' : 'prev', t: bt } : { type: 'panel', t: bt };
        }
        const bt0 = ray.intersectObject(boat.group, true)[0];
        if (bt0 && bt0.distance < bt && bt0.distance < 60) {
            bt = bt0.distance;
            best = { type: 'boat', t: bt };
        }
        if (!ship.busy) {
            const st = ship.pick(ray);
            if (st !== null && st < bt && st < 80) {
                bt = st;
                best = { type: 'ship', t: bt };
            }
        }
        // the submarine is small and moving, so it gets a generous upright target round it
        if (fountainSub.ok && fountainSub.state !== 'under' && !diving) {
            const sp = fountainSub.group.position;
            const t = rayCylinder(o, d, sp.x, sp.z, 1.15, sp.y - 0.6, sp.y + 1.1);
            if (t < bt && t < 90) {
                bt = t;
                best = { type: 'sub', t };
            }
        }
        const cr = carousel.pick(ray, Math.min(bt, 70));
        if (cr && cr.t < bt) {
            bt = cr.t;
            best = { type: 'carousel', idx: cr.idx, t: bt };
        }
        const rod = ray.intersectObjects(fishing.pickables, false)[0];
        if (rod && rod.distance < bt && rod.distance < 60) {
            bt = rod.distance;
            best = { type: 'rod', t: bt };
        }
        const door = ray.intersectObject(world.clockDoor.mesh, false)[0];
        if (door && door.distance < bt && door.distance < 60) {
            bt = door.distance;
            best = { type: 'door', t: bt };
        }
        const hd = world.hut && ray.intersectObject(world.hut.mesh, false)[0];
        if (hd && hd.distance < bt && hd.distance < 60) {
            bt = hd.distance;
            best = { type: 'hutDoor', t: bt };
        }
        const od = world.observatory && ray.intersectObject(world.observatory.mesh, false)[0];
        if (od && od.distance < bt && od.distance < 60) {
            bt = od.distance;
            best = { type: 'obsDoor', t: bt };
        }
        const ld = world.lighthouse && ray.intersectObject(world.lighthouse.mesh, false)[0];
        if (ld && ld.distance < bt && ld.distance < 60) {
            bt = ld.distance;
            best = { type: 'lhDoor', t: bt };
        }
        const tg = marchGround(world, o, d, Math.min(bt, 120));
        // it floats right at the plaza's level, so the ground under it must not steal the click
        if (tg < bt && !(best?.type === 'sub' && bt - tg < 3)) {
            const p = o.clone().addScaledVector(d, tg);
            return { type: 'ground', point: p, t: tg };
        }
        return best;
    }

    // ------------------------------------------------------------ actions

    const standForStatue = (st) => controls.standFor(st);

    /** Somewhere dry and clear to stand near (x, z), searching outward and favouring the hub side. */
    function standNear(x, z) {
        const free = (px, pz) => {
            if (!world.onDeck(px, pz) && island.heightAt(px, pz) < 0.6) return false;
            return !world.collidersNear(px, pz).some((c) => Math.hypot(px - c.x, pz - c.z) < c.r + 0.5);
        };
        const toHub = Math.atan2(-x, -z);
        for (let d = 8; d < 40; d += 1.5) {
            for (let k = 0; k < 16; k++) {
                const a = toHub + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8);
                const px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
                if (free(px, pz)) return { x: px, z: pz };
            }
        }
        return layout.spawn;
    }

    /** The linking flash and chord that accompany opening a game. */
    function play() {
        audio.link();
        ui.flash(true);
        setTimeout(() => ui.flash(false), 450);
    }

    function openGame(game) {
        // a real new tab, opened inside the click so popup blockers allow it
        window.open(`${game.folder}/index.html`, '_blank', 'noopener');
        play();
    }

    let linking = false;    // until it lands you: a second flight begun meanwhile would drop you in the wrong place
    function linkTo(x, z, yaw, after) {
        if (ship.busy) return ui.hint('You are at sea · take her home to the wharf first (Esc, or Return)', 4000);
        fishing.stop();
        fishPending = false;
        audio.link();
        ui.flash(true);
        controls.route = null;
        linking = true;
        setTimeout(() => {
            linking = false;
            carousel.abort(controls);
            boat.abort();
            boardPending = false;
            carouselPending = -1;
            if (diving) endDive();
            if (place !== 'garden') abortCinder();
            else if (below) surface();
            controls.teleport(x, z, yaw);
            setTimeout(() => ui.flash(false), 120);
            after?.();
        }, 650);
    }

    // ------------------------------------------------------------ Cinderpeak

    const duckMusic = (on) => {
        if (!audio.ctx || !audio.music) return;
        audio.music.gain.setTargetAtTime(audio.musicVol * (on ? 0.1 : 1), audio.ctx.currentTime, 0.6);
    };

    const ZONES = {
        station: ['Cinderpeak Station', 'Railway to the Heartfire', '#ff9a4a'],
        gallery: ['The Old Gallery', 'Timber, lantern-light and hot stone', '#ffb060'],
        crossing: ['The Molten River', 'Hold on to your hat', '#ff6a2a'],
        descent: ['The Spiral Drop', 'Down and round and down', '#ff7a3a'],
        tube: ['The Lava Tube', 'Keep your hands in the cart', '#ff5a20'],
        hairpin: ['The Switchback', '', '#ffa050'],
        rift: ['The Rift', 'Don’t look down. Or do.', '#ff6a2a'],
        quiet: ['The Quiet Seam', 'Something glitters ahead', '#b79bff'],
        gems: ['The Glittering Deep', 'Every wall a jewel box', '#8ff6ff'],
        passage: ['The Heat Passage', '', '#ff8a3a'],
        approach: ['The Heat Passage', 'The glare ahead is the lava source', '#ff7a2a'],
        source: ['The Heartfire', 'The lava source of Cinderpeak', '#ff6a2a'],
    };

    /** The mine is built once, under the white flash of the first arrival, and wired to the host here. */
    function prepareMine() {
        if (mine) return true;
        try {
            mine = new Mine({ renderer, ui, mats: world.mats, audio, quality, cart: volcano.cart });
        } catch (e) {
            console.error(e);
            mine = null;
            return false;
        }
        // what is put off a moment must not happen to a mine that is gone (you can leave by the map at any time)
        const m = mine;
        const later = (fn, ms) => setTimeout(() => mine === m && fn(), ms);
        mine.onEvent = (name, data) => {
            if (name === 'board') {
                if (!mineAudio?.ctx) mineAudio = new MineAudio(audio);
                mineAudio.start();
                duckMusic(true);
                mineAudio.clang(2);
            } else if (name === 'roll') {
                const touch = matchMedia('(pointer: coarse)').matches;
                ui.hint(touch ? 'Hold on · drag to look around · tap to ring the bell' : `Hold on · drag to look around · W to hurry, S to brake · Space rings the bell · Esc skips to the ${data.dir > 0 ? 'Heartfire' : 'station'}`, 9000);
            } else if (name === 'ring') {
                mineAudio?.ring(data.gems);
            } else if (name === 'skip') {
                ui.fadeBlack(true);
                later(() => {
                    m.jump();
                    if ((m.dir > 0) === (place === 'mine')) ui.fadeBlack(false);   // else the way in or out lifts it
                }, 400);
            } else if (name === 'enter') {
                ui.fadeBlack(true);
                later(() => {
                    mine.scene.add(mine.cart.group);
                    setBelow(true, 'mine');
                    place = 'mine';
                    ui.fadeBlack(false);
                }, 300);
            } else if (name === 'leave') {
                ui.fadeBlack(true);
                later(() => {
                    world.root.add(mine.cart.group);
                    setBelow(false);
                    place = 'cove';
                    controls.world = volcano.world;
                    ui.fadeBlack(false);
                }, 300);
            } else if (name === 'zone') {
                const z = ZONES[data.id];
                if (z && z[0]) ui.zone(z[0], z[1], z[2]);
            } else if (name === 'ledge') {
                mineAudio?.brake(1);
                later(() => {
                    const sp = mine.ledgeSpawn();
                    mine.stepOut(camera, new THREE.Vector3(sp.x, mine.ledgeY() + 1.65, sp.z), sp.yaw, () => {
                        controls.seated = false;
                        controls.world = mine.walk;
                        controls.teleport(sp.x, sp.z, sp.yaw);
                        cartArmed = false;
                        ui.hint('The Heartfire · walk to the rail and look down · step back into the cart to ride home', 12000);
                    });
                }, 900);
            } else if (name === 'station') {
                mineAudio?.brake(1);
                later(() => {
                    const ps = volcano.platformStand;
                    mine.stepOut(camera, new THREE.Vector3(ps.x, volcano.world.walkHeight(ps.x, ps.z) + 1.65, ps.z), ps.yaw, () => {
                        controls.seated = false;
                        controls.world = volcano.world;
                        controls.teleport(ps.x, ps.z, ps.yaw);
                        mine.parkCart();
                        mineAudio?.stop();
                        duckMusic(false);
                        cartArmed = false;
                        daisArmed = false;
                        ui.hint('Back at the station · the dais by the water takes you home', 9000);
                    });
                }, 900);
            }
        };
        return true;
    }

    /** Step into the swirling motes: a flash, and the Cinderpeak cove with its dais under your feet. */
    function travelToCove() {
        if (transit || place !== 'garden' || trip || riding() || diving) return;
        transit = true;
        portalPending = false;
        fishing.stop();
        fishPending = false;
        boardPending = false;
        controls.route = null;
        controls.keys.clear();
        controls.vel.set(0, 0);
        setHover(null);
        ui.tooltip(null);
        ui.closeAll();
        audio.link();
        audio.sparkle();
        ui.flash(true);
        setTimeout(() => {
            const ok = prepareMine();
            place = 'cove';
            volcano.trim(scene, true);
            controls.world = volcano.world;
            const sp = volcano.spawn;
            controls.teleport(sp.x, sp.z, sp.yaw);
            camera.fov = baseFov();
            daisArmed = false;
            cartArmed = false;
            zoneKey = 'cove';
            ui.zone('Cinderpeak Cove', ok ? 'A cart waits at the mine' : 'The mine is closed today', '#ff9a4a');
            if (!coveHintShown) {
                coveHintShown = true;
                soon(() => ui.hint('Climb into the cart by the mine entrance · the dais you arrived on leads home · turn around to see the sea', 11000), 1800);
            }
            setTimeout(() => {
                ui.flash(false);
                transit = false;
            }, 250);
        }, 700);
    }

    /** Leave Cinderpeak at once, whatever is going on there (the caller covers the cut). */
    function abortCinder() {
        if (mine) {
            world.root.add(mine.cart.group);
            if (mine.state !== 'idle') mine.parkCart();
        }
        mineAudio?.stop();
        duckMusic(false);
        controls.seated = false;
        cartPending = false;
        if (below) setBelow(false);
        // the mine is big on the GPU; phones in particular can lose layers (the HUD) if it lingers, so it is rebuilt next visit
        if (mine) {
            const m = mine;
            mine = null;
            m.onEvent = null;
            m.dispose();
        }
        document.getElementById('hud').hidden = false;
        document.getElementById('fade').classList.remove('on', 'dark');
        place = 'garden';
        volcano.trim(scene, false);
        controls.world = world;
        camera.fov = baseFov();
        camera.updateProjectionMatrix();
        zoneKey = '';
    }

    /** The dais: a flash, and back among the Standing Stones. */
    function travelToGarden(instant = false) {
        if (place === 'garden') return;
        if (transit && !instant) return;
        transit = true;
        controls.route = null;
        controls.keys.clear();
        controls.vel.set(0, 0);
        audio.link();
        ui.flash(true);
        const land = () => {
            abortCinder();
            if (stonesStand) controls.teleport(stonesStand.x, stonesStand.z, stonesStand.yaw);
            portalArmed = false;
            ui.hint('Back among the Standing Stones', 5000);
            setTimeout(() => {
                ui.flash(false);
                transit = false;
            }, 200);
        };
        setTimeout(land, 650);
    }

    /** Climb into the cart: at the station it rolls in, on the cliff it rolls home. */
    function boardCart(dir) {
        if (!mine || mine.state === 'boarding' || mine.state === 'riding' || mine.state === 'exiting' || transit) return;
        controls.route = null;
        controls.keys.clear();
        controls.vel.set(0, 0);
        controls.seated = true;
        cartPending = false;
        setHover(null);
        ui.tooltip(null);
        ui.closeAll();
        mine.begin(camera, controls, dir);
    }

    /** Frame by frame: walking into the motes, onto the dais, or up to the cart. */
    function cinderCheck() {
        if (transit || !controls.enabled || trip || controls.seated) return;
        const p = controls.pos;
        if (place === 'garden') {
            if (!altar) return;
            const d = Math.hypot(p.x - altar.x, p.z - altar.z);
            if (d > 4.5) portalArmed = true;
            if (portalArmed && d < 2.6) travelToCove();
            else if (!stonesHintShown && d < 16 && !below && !riding()) {
                stonesHintShown = true;
                ui.hint('The motes over the stones are humming · click them, or walk into them', 9000);
            }
        } else if (place === 'cove') {
            const dd = volcano.dais;
            const d = Math.hypot(p.x - dd.x, p.z - dd.z);
            if (d > 4.5) daisArmed = true;
            if (daisArmed && d < dd.trigger) return travelToGarden();
            const cp = volcano.cartPos;
            const dc = Math.hypot(p.x - cp.x, p.z - cp.z);
            if (dc > 4.5) cartArmed = true;
            if (cartArmed && dc < 1.95) {
                if (!mine) prepareMine();
                if (mine) boardCart(1);
            }
        } else if (place === 'mine' && mine?.state === 'free') {
            const cp = mine.cart.group.position;
            const dc = Math.hypot(p.x - cp.x, p.z - cp.z);
            if (dc > 4.5) cartArmed = true;
            if (cartArmed && dc < 1.95) boardCart(-1);
        }
    }

    function linkToGame(game) {
        const st = statueByGame.get(game);
        const s = standForStatue(st);
        ui.closeAll();
        linkTo(s.x, s.z, s.yaw, () => (highlight = { id: st.id, until: performance.now() + 4000, accent: st.genre.accent }));
    }

    function walkToGame(game) {
        if (riding() || below || diving || place !== 'garden' || carousel.busy) return linkToGame(game);
        fishing.stop();
        const st = statueByGame.get(game);
        const s = standForStatue(st);
        ui.closeAll();
        const route = controls.plan(s.x, s.z);
        controls.walkTo(route, s.yaw);
        controls.route.statue = st;
        controls.route.run = route.length > 14;
        ui.hint(`Walking to ${game.title}…`, 3500);
    }

    // ------------------------------------------------------------ the dragonfly's travel

    /** Where a companion destination stands in the garden ({ x, z, yaw }), or null for a hidden place. */
    function standAt(dest) {
        if (dest.spoke) {
            const p = samplePath(dest.spoke.pts, GATE_S + 2.5);
            return { x: p.x, z: p.z, yaw: Math.atan2(-p.tx, -p.tz) };
        }
        const pl = dest.place;
        if (!pl || pl.room) return null;
        if (pl.id === 'ring') {
            // the stretch of it farthest from the set pieces and the paths it crosses, looking along it
            const far = (q) => Math.min(Math.abs(q.x), ...world.landmarks.map((l) => Math.hypot(l.x - q.x, l.z - q.z) - 4), ...layout.spokes.map((sp) => projectOnPath(sp.pts, q.x, q.z).d));
            let best = null;
            for (let k = 0; k < layout.ring.length; k += 3) {
                const q = samplePath(layout.ring.pts, k), d = far(q);
                if (!best || d > best.d) best = { d, k };
            }
            const p = samplePath(layout.ring.pts, best.k);
            return { x: p.x, z: p.z, yaw: Math.atan2(-p.tx, -p.tz) };
        }
        if (pl.id === 'dock') return layout.spawn;
        if (pl.id === 'hub') return { x: 0, z: PLAZA_R - 2.5, yaw: 0 };
        const lm = world.landmarks.find((l) => l.name === pl.landmark);
        if (!lm) return null;
        if (lm.stand) return lm.stand;
        const s = standNear(lm.x, lm.z);
        return { x: s.x, z: s.z, yaw: Math.atan2(-(lm.x - s.x), -(lm.z - s.z)) };
    }

    /** The dragonfly flies you somewhere you have been: a spot in the garden, a game's statue or a hidden place. */
    function companionTravel(dest) {
        if (!entered || intro || transit || linking || trip || riding() || mineDrives() || arcade?.busy) return false;
        if (dest.game) {
            linkToGame(dest.game);
            return true;
        }
        const s = standAt(dest);
        if (s) {
            ui.closeAll();
            linkTo(s.x, s.z, s.yaw);
            return true;
        }
        const room = dest.place?.room;
        if (!room) return false;
        ui.closeAll();
        fishing.stop();
        fishPending = false;
        controls.route = null;
        const go = () => {
            if (room === 'cove') travelToCove();
            else if (room === 'subway') {
                // the Violet Line starts from the Hut's desk
                ensureHut();
                setBelow(true, 'hut');
                const h = hut.spawn;
                controls.teleport(h.x, h.z, h.yaw);
                startSubway();
            } else if (room === 'foundry') {
                ensureWorks();
                rideLift(true);
            } else throughDoor(true, room);
        };
        // already standing in the garden: straight through
        if (place === 'garden' && !below && !diving && !carousel.busy) {
            go();
            return true;
        }
        transit = true;
        audio.link();
        ui.flash(true);
        setTimeout(() => {
            carousel.abort(controls);
            boat.abort();
            boardPending = false;
            carouselPending = -1;
            if (diving) endDive();
            if (place !== 'garden') abortCinder();
            else if (below) surface();
            transit = false;
            go();
        }, 650);
        return true;
    }

    /** "Lead the way": walk to a place in the garden along the paths. */
    function companionWalk(dest) {
        if (below || diving || place !== 'garden' || carousel.busy || riding() || transit) return false;
        const s = standAt(dest);
        if (!s) return false;
        fishing.stop();
        ui.closeAll();
        const route = controls.plan(s.x, s.z);
        controls.walkTo(route, s.yaw);
        controls.route.run = route.length > 14;
        return true;
    }

    // ------------------------------------------------------------ the sphere

    const baseFov = () => (innerWidth < innerHeight ? 72 : 62);
    const FALL = 2.1;

    /** Click the sphere: fall into it, and out the other side into its galaxy. */
    function startTrip() {
        if (trip || transit || roomKind !== 'hut') return;
        galaxy ??= new Galaxy();
        controls.enabled = false;
        controls.route = null;
        controls.keys.clear();
        controls.vel.set(0, 0);
        setHover(null);
        ui.tooltip(null);
        look.x = look.y = 0;
        trip = { phase: 'fall', t: 0, age: 0, from: camera.position.clone(), fromQ: camera.quaternion.clone(), flashed: false };
        audio.sparkle();
    }

    /** Leave the galaxy: a flash, then back at the desk with the sphere in front of you. */
    function leaveTrip() {
        if (!trip || trip.phase !== 'in' || trip.age < 0.9) return;
        trip.phase = 'out';
        audio.link();
        ui.flash(true);
        setTimeout(() => {
            if (!trip) return;
            renderPass.scene = hut.scene;
            setMSAA(true);
            const d = hut.deskStand;
            controls.teleport(d.x, d.z, d.yaw);
            controls.pitch = d.pitch;
            endTrip();
            setTimeout(() => ui.flash(false), 150);
        }, 650);
    }

    function endTrip() {
        trip = null;
        camera.fov = baseFov();
        camera.updateProjectionMatrix();
        controls.enabled = true;
    }

    const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpM = new THREE.Matrix4();
    function tripUpdate(dt) {
        if (trip.phase === 'fall') {
            trip.t += dt;
            const k = Math.min(1, trip.t / FALL);
            const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;   // then turn to it, and let the flash do the rest
            const e = calm ? 0 : k * k * (1.4 - 0.4 * k);   // slow start, quick finish
            tmpV.copy(trip.from).lerp(hut.orbPos, e);
            camera.position.copy(tmpV);
            // turn to face the sphere early, then keep it dead ahead
            tmpQ.setFromRotationMatrix(tmpM.lookAt(trip.from, hut.orbPos, camera.up));
            camera.quaternion.copy(trip.fromQ).slerp(tmpQ, smoothstep(0, 0.45, k));
            camera.fov = baseFov() + (calm ? 0 : smoothstep(0.5, 1, k) * 70);
            camera.updateProjectionMatrix();
            if (!trip.flashed && k > 0.8) {
                trip.flashed = true;
                ui.flash(true);
            }
            if (k >= 1) {
                renderPass.scene = galaxy.scene;
                setMSAA(false);
                camera.fov = 68;
                camera.updateProjectionMatrix();
                galaxy.update(0, camera, look, renderer.domElement.height, 0);
                trip.phase = 'in';
                trip.age = 0;
                setTimeout(() => ui.flash(false), 120);
                ui.hint(matchMedia('(pointer: coarse)').matches ? 'Drag to look around · tap to return to the hut' : 'Move the pointer to look around · click or press Esc to return to the hut', 7000);
            }
        } else {
            trip.age += dt;
            galaxy.update(dt, camera, look, renderer.domElement.height, trip.age);
        }
    }

    addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && trip) leaveTrip();
    });
    // a click or a tap comes back out of the sphere; a drag is only you looking round
    let tripDown = null;
    canvas.addEventListener('pointerdown', (e) => (tripDown = { x: e.clientX, y: e.clientY }));
    canvas.addEventListener('pointerup', (e) => {
        if (!tripDown || Math.hypot(e.clientX - tripDown.x, e.clientY - tripDown.y) < 12) leaveTrip();
    });
    canvas.addEventListener('pointermove', (e) => {
        look.x = (e.clientX / innerWidth) * 2 - 1;
        look.y = (e.clientY / innerHeight) * 2 - 1;
    });

    // ------------------------------------------------------------ the Violet Line

    /** Click the ticket: a flash, and you are on the platform at Hearthside station. */
    function startSubway() {
        if (transit || trip || roomKind !== 'hut') return;
        transit = true;
        controls.route = null;
        controls.keys.clear();
        controls.vel.set(0, 0);
        setHover(null);
        ui.tooltip(null);
        audio.sparkle();
        ui.flash(true);
        setTimeout(() => {
            try {
                subway ??= new Subway({ renderer, ui, mats: world.mats, audio, quality });
                setBelow(true, 'subway');
                const s = subway.spawn;
                controls.teleport(s.x, s.z, s.yaw);
                subway.enter(camera);
            } catch (e) {
                console.error(e);
                ui.hint('The ticket crumbles in your hand.', 4000);
            }
            setTimeout(() => {
                ui.flash(false);
                transit = false;
            }, 250);
        }, 700);
    }

    /** Up the stair and through the wooden door: back in the hut. */
    function leaveSubway() {
        if (transit || roomKind !== 'subway') return;
        transit = true;
        controls.route = null;
        audio.door();
        ui.flash(true);
        setTimeout(() => {
            setBelow(true, 'hut');
            const s = hut.spawn;
            controls.teleport(s.x, s.z, s.yaw);
            ui.zone('The Hut', 'A sphere glows on the desk', '#c9a7ff');
            zoneKey = 'hut';
            setTimeout(() => {
                ui.flash(false);
                transit = false;
            }, 150);
        }, 650);
    }

    // ------------------------------------------------------------ the Great Telescope

    /** Click the telescope: the camera glides into the eyepiece, a flash, and you are looking at the sky. */
    function startScope() {
        if (scoping || transit || roomKind !== 'tower') return;
        const tel = tower.cur.center;
        if (!tel?.eye) return;
        controls.enabled = false;
        controls.route = null;
        controls.keys.clear();
        controls.vel.set(0, 0);
        tower.clearHover();
        tel.setBusy(true);
        tower.audio.focus();
        const to = tel.eye.clone().addScaledVector(tel.dir, 0.05);
        to.y += tower.floorY;
        const toQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(to, to.clone().add(tel.dir), new THREE.Vector3(0, 1, 0)));
        scoping = { phase: 'in', t: 0, from: camera.position.clone(), fromQ: camera.quaternion.clone(), to, toQ, tel, flashed: false };
    }

    function scopeUpdate(dt, t) {
        const s = scoping;
        if (s.phase === 'in') {
            s.t += dt;
            const k = Math.min(1, s.t / 1.5);
            const e = k * k * (3 - 2 * k);
            camera.position.lerpVectors(s.from, s.to, e);
            camera.quaternion.copy(s.fromQ).slerp(s.toQ, smoothstep(0, 0.7, k));
            camera.fov = baseFov() - smoothstep(0.4, 1, k) * 34;
            camera.updateProjectionMatrix();
            s.tel.update?.(dt, t);
            if (!s.flashed && k > 0.82) {
                s.flashed = true;
                ui.flash(true);
            }
            if (k >= 1) {
                scope ??= new Scope({ renderer, audio: tower.audio, canvas });
                scope.onLeave = leaveScope;
                renderPass.scene = scope.scene;
                bloom.strength = 0.8;
                camera.fov = 40;
                camera.updateProjectionMatrix();
                scope.open();
                scope.update(0, t, camera);
                s.phase = 'view';
                ui.hint('Drag to turn it · turn the dial for something new · Esc to step back', 6000);
                setTimeout(() => ui.flash(false), 150);
            }
        } else if (s.phase === 'view') scope.update(dt, t, camera);
    }

    /** Step back from the eyepiece. */
    function leaveScope() {
        if (!scoping || scoping.phase !== 'view') return;
        scoping.phase = 'out';
        audio.click();
        ui.flash(true);
        setTimeout(() => {
            if (scoping) endScope();
            setTimeout(() => ui.flash(false), 150);
        }, 600);
    }

    /** Back at the telescope's foot, at once (the caller covers it). */
    function endScope() {
        const tel = scoping.tel;
        scoping = null;
        scope?.close();
        tel.setBusy(false);
        renderPass.scene = tower.scene;
        bloom.strength = 0.55;
        camera.fov = baseFov();
        camera.updateProjectionMatrix();
        const st = tel.stand;
        controls.teleport(st.x, st.z, st.yaw);
        controls.pitch = st.pitch;
        controls.enabled = true;
    }

    // ------------------------------------------------------------ the fountain's submarine

    /** Click the submarine: the camera stoops to its hatch, a flash, and you are looking out of its porthole. */
    function startDive() {
        if (diving || transit || trip || riding() || below || place !== 'garden' || !fountainSub.ok) return;
        fishing.stop();
        fishPending = false;
        boardPending = false;
        subPending = false;
        controls.enabled = false;
        controls.route = null;
        controls.keys.clear();
        controls.vel.set(0, 0);
        setHover(null);
        ui.tooltip(null);
        ui.closeAll();
        fountainSub.board();
        audio.sparkle();
        diving = { phase: 'in', t: 0, from: camera.position.clone(), fromQ: camera.quaternion.clone(), flashed: false };
    }

    const hatchV = new THREE.Vector3(), diveTo = new THREE.Vector3();
    function diveUpdate(dt, t) {
        const d = diving;
        if (d.phase !== 'in') return;
        fountainSub.hatch(hatchV);
        // it comes round to the rim first: watch it, rather than lean out through the fountain's column
        d.wait = (d.wait ?? 0) + dt;
        if (!d.t && !fountainSub.alongside && d.wait < 5) {
            tmpQ.setFromRotationMatrix(tmpM.lookAt(camera.position, hatchV, camera.up));
            camera.quaternion.slerp(tmpQ, 1 - Math.exp(-3 * dt));
            d.fromQ.copy(camera.quaternion);
            return;
        }
        d.t += dt;
        const k = Math.min(1, d.t / 1.9);
        const e = k * k * (3 - 2 * k);
        // just above the hatch, a touch back towards where you stood, looking down into it
        diveTo.set(d.from.x - hatchV.x, 0, d.from.z - hatchV.z).setLength(0.12).add(hatchV);
        diveTo.y += 0.35;
        camera.position.lerpVectors(d.from, diveTo, e);
        tmpQ.setFromRotationMatrix(tmpM.lookAt(camera.position, hatchV, camera.up));
        camera.quaternion.copy(d.fromQ).slerp(tmpQ, smoothstep(0, 0.55, k));
        camera.fov = baseFov() - smoothstep(0.5, 1, k) * 24;
        camera.updateProjectionMatrix();
        if (!d.flashed && k > 0.82) {
            d.flashed = true;
            ui.flash(true);
        }
        if (k >= 1) {
            try {
                undersea ??= new Undersea({ renderer, audio, ui, canvas, quality });
            } catch (err) {
                console.error(err);
                undersea = null;
                diving.phase = 'view';
                ui.hint('The hatch is stuck today.', 4000);
                endDive();
                setTimeout(() => ui.flash(false), 150);
                return;
            }
            undersea.onLeave = leaveDive;
            fountainSub.submerge();
            fireworks.stop();
            audio.setUnderground(true, false);
            renderPass.scene = undersea.scene;
            bloom.strength = 0.6;
            camera.fov = 70;
            camera.updateProjectionMatrix();
            undersea.open(camera, sky.state.night);
            d.phase = 'view';
            ui.zone('Beneath the Moon Fountain', 'A whole sea, inside a fountain', '#7fe0ff');
            const touch = matchMedia('(pointer: coarse)').matches;
            ui.hint(touch ? 'Hold the arrows to steer and dive · + and − for speed · Log: what lives here, and where' : 'Steer with W A S D · Space and C to rise and dive · J opens the sea log: what lives here, and where', 10000);
            setTimeout(() => ui.flash(false), 150);
        }
    }

    /** Blow the tanks: a flash, and you are back on the fountain's rim. */
    function leaveDive() {
        if (!diving || diving.phase !== 'view') return;
        diving.phase = 'out';
        audio.click();
        ui.flash(true);
        setTimeout(() => {
            if (diving) endDive();
            setTimeout(() => ui.flash(false), 150);
        }, 600);
    }

    /** Back beside the fountain at once (the caller covers it). */
    function endDive() {
        diving = null;
        undersea?.close();
        renderPass.scene = scene;
        bloom.strength = 0.42;
        audio.setUnderground(false);
        camera.fov = baseFov();
        camera.updateProjectionMatrix();
        fountainSub.surface();
        const s = fountainSub.stand;
        controls.teleport(s.x, s.z, s.yaw);
        controls.pitch = -0.3;
        controls.enabled = true;
        zoneKey = '';
    }

    // ------------------------------------------------------------ the Works

    /**
     * Say something about where you are, in a moment. If you have gone somewhere else by then it is not
     * said: hints and banners used to follow people out of the door and turn up in the next place.
     */
    function soon(say, ms) {
        const room = roomKind, where = place;
        setTimeout(() => roomKind === room && place === where && !transit && say(), ms);
    }

    function setBelow(on, kind = 'works') {
        if ((on ? kind : null) !== roomKind) ui.hintOver();
        if (roomKind === 'subway' && (!on || kind !== 'subway')) subway.leave();
        if (roomKind === 'tower' && (!on || kind !== 'tower')) {
            if (scoping) endScope();
            tower.leave();
        }
        if (roomKind === 'arcade' && (!on || kind !== 'arcade')) arcade.leave();
        if (roomKind === 'forest' && (!on || kind !== 'forest')) forest.leave();
        if (roomKind === 'city' && (!on || kind !== 'city')) city.leave();
        if (roomKind === 'well' && (!on || kind !== 'well')) grotto.leave();
        if (roomKind === 'rocket' && (!on || kind !== 'rocket')) rocket.leave();
        if (roomKind === 'foundry' && (!on || kind !== 'foundry')) foundry.leave();
        if (roomKind === 'works') works.leave(); // (a ride in its lift ends here too)
        if (roomKind === 'hut' && (!on || kind !== 'hut')) hut.leave(); // (so do the flute, the computer and a sleep)
        if (on && kind === 'hut') hut.enter();
        below = on;
        roomKind = on ? kind : null;
        const room = kind === 'hut' ? hut : kind === 'subway' ? subway : kind === 'mine' ? mine : kind === 'tower' ? tower : kind === 'arcade' ? arcade : kind === 'forest' ? forest : kind === 'city' ? city : kind === 'well' ? grotto : kind === 'rocket' ? rocket : kind === 'foundry' ? foundry : works;
        controls.world = on ? (kind === 'mine' ? mine.walk : room.world) : place === 'cove' ? volcano.world : world;
        renderPass.scene = on ? room.scene : scene;
        bloom.strength = on ? (kind === 'hut' ? 0.55 : kind === 'subway' ? 0.5 : kind === 'mine' ? 0.7 : kind === 'tower' ? 0.55 : kind === 'arcade' ? 0.75 : kind === 'forest' ? 0.5 : kind === 'city' ? 0.62 : kind === 'well' ? 0.6 : kind === 'rocket' ? 0.55 : kind === 'foundry' ? 0.55 : 0.6) : 0.42;
        audio.setUnderground(on && (kind === 'works' || kind === 'foundry' || kind === 'mine' || kind === 'city' || kind === 'well' || kind === 'rocket'), kind === 'works');
        if (on && kind === 'works') works.enter(controls);
        if (on) fireworks.stop();
        doorArmed = false;
        mouse = null;
        setHover(null);
        ui.tooltip(null);
    }

    /** Back to the garden at once (the caller covers it with a flash). */
    function surface() {
        if (trip) endTrip();
        setMSAA(true);
        setBelow(false);
        zoneKey = '';
    }

    function throughDoor(down, kind = 'works') {
        if (transit) return;
        const leaving = roomKind;
        transit = true;
        controls.route = null;
        audio.door();
        ui.flash(true);
        setTimeout(() => {
            if (down && kind === 'tower') {
                try {
                    tower ??= new Tower({ renderer, ui, mats: world.mats, audio, quality, camera });
                    tower.onExit = () => throughDoor(false);
                    tower.onScope = () => startScope();
                    setBelow(true, 'tower');
                    tower.enter(controls);
                    ui.zone('The Observatory', 'Rather larger on the inside', '#9db8ff');
                    zoneKey = 'tower';
                    if (!towerHintShown) {
                        towerHintShown = true;
                        soon(() => ui.hint('Five floors of rooms · touch anything that glows · the lift of light on each floor goes up and down · the door behind you leads out', 10000), 1400);
                    }
                } catch (e) {
                    console.error(e);
                    tower = null;
                    setBelow(false);
                    ui.hint('The Observatory door is stuck today.', 4000);
                }
            } else if (down && kind === 'arcade') {
                try {
                    arcade ??= new Arcade({ renderer, ui, mats: world.mats, audio, quality, camera, canvas, games, showCard: (g) => ui.showCard(g) });
                    setBelow(true, 'arcade');
                    arcade.enter(controls);
                    ui.zone('The Lighthouse Arcade', `${games.length} cabinets · bowling · disco · fortunes · plush`, '#ff5fd2');
                    zoneKey = 'arcade';
                    if (!arcadeHintShown) {
                        arcadeHintShown = true;
                        soon(() => ui.hint('Every cabinet is a game from the garden · fortunes and plush by the door · bowling to your left, the disco to your right', 12000), 1400);
                    }
                } catch (e) {
                    console.error(e);
                    arcade = null;
                    setBelow(false);
                    ui.hint('The arcade is closed for repairs today.', 4000);
                }
            } else if (down && kind === 'forest') {
                try {
                    forest ??= new Forest({ renderer, audio, ui, quality });
                    forest.onExit = () => throughDoor(false);
                    setBelow(true, 'forest');
                    forest.enter(controls);
                    ui.zone('The Springwood', 'Through the Great Tree, where it is always April', '#ffb7d5');
                    zoneKey = 'forest';
                    if (!forestHintShown) {
                        forestHintShown = true;
                        const touch = matchMedia('(pointer: coarse)').matches;
                        const met = fox.wentHome ? 'There is the fox: so this is where it lives! ' : 'A fox spirit lives here, and it has come to meet you. ';
                        setTimeout(() => roomKind === 'forest' && ui.hint(`${met}Touch a lantern and it will lead you to that place · ${touch ? 'tap' : 'click'} anything that glints · the door behind you, or Step home, leads back`, 12000), 1600);
                    }
                } catch (e) {
                    console.error(e);
                    forest = null;
                    setBelow(false);
                    ui.hint('The door in the Great Tree is only shimmering today.', 4000);
                }
            } else if (down && kind === 'city') {
                try {
                    city ??= new Gearfall({ renderer, audio, ui, quality });
                    city.onExit = () => throughDoor(false);
                    setBelow(true, 'city');
                    city.enter(controls);
                    zoneKey = 'city';
                    if (!cityHintShown) {
                        cityHintShown = true;
                        const touch = matchMedia('(pointer: coarse)').matches;
                        soon(() => ui.hint(`Down the ladder, a long hall runs on under the ground · ${touch ? 'tap anywhere to walk there' : 'walk anywhere'} · there is a door at the far end · the ladder behind you, or Climb home, leads back`, 11000), 1600);
                    }
                } catch (e) {
                    console.error(e);
                    city = null;
                    setBelow(false);
                    ui.hint('The trap door is rusted shut today.', 4000);
                }
            } else if (down && kind === 'well') {
                try {
                    grotto ??= new Grotto({ renderer, audio, ui, quality });
                    grotto.onExit = () => throughDoor(false);
                    setBelow(true, 'well');
                    grotto.enter(controls, camera);
                    zoneKey = 'well';
                } catch (e) {
                    console.error(e);
                    grotto = null;
                    setBelow(false);
                    ui.hint('The rope is too frayed to trust today.', 4000);
                }
            } else if (down && kind === 'rocket') {
                try {
                    rocket ??= new Rocket({ renderer, audio, ui, quality });
                    rocket.onExit = () => throughDoor(false);
                    setBelow(true, 'rocket');
                    rocket.enter(controls, camera);
                    zoneKey = 'rocket';
                } catch (e) {
                    console.error(e);
                    rocket = null;
                    setBelow(false);
                    ui.hint('The hatch has jammed shut today.', 4000);
                }
            } else if (down && kind === 'hut') {
                ensureHut();
                setBelow(true, 'hut');
                const s = hut.spawn;
                controls.teleport(s.x, s.z, s.yaw);
                ui.zone('The Hut', 'A sphere glows on the desk', '#c9a7ff');
                zoneKey = 'hut';
                if (!hutHintShown) {
                    hutHintShown = true;
                    setTimeout(() => roomKind === 'hut' && ui.hint(`${matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click'} the glowing sphere on the desk · a stair by the door climbs to the loft · walk back into the door to leave`, 9000), 1200);
                }
            } else if (down) {
                ensureWorks();
                setBelow(true);
                const s = works.spawn;
                controls.teleport(s.x, s.z, s.yaw);
                ui.zone('The Works', 'Beneath the Clock Tower', '#ffb45a');
                zoneKey = 'works';
                if (!worksHintShown) {
                    worksHintShown = true;
                    setTimeout(() => roomKind === 'works' && ui.hint('Four boilers drive the hall: touch one to stoke it · follow the painted line round to the lift · the stair door behind you climbs out', 9000), 1200);
                }
            } else {
                surface();
                const o = leaving === 'hut' ? world.hut.out : leaving === 'tower' ? world.observatory.out : leaving === 'arcade' ? world.lighthouse.out : leaving === 'forest' ? world.treePortal.out : leaving === 'city' ? world.gearHatch.out : leaving === 'well' ? world.well.out : leaving === 'rocket' ? world.rocket.out : world.clockDoor.out;
                if (leaving === 'rocket') {
                    rocketArmed = false;
                    ui.hint(`Back down the ramp of the ${SHIP_NAME}`, 4000);
                }
                if (leaving === 'well') {
                    wellArmed = false;
                    ui.hint('Back at the well, beside the Hearthgarden', 4000);
                }
                if (leaving === 'city') {
                    hatchArmed = false;
                    ui.hint('Back up the ladder, beside the Great Gear', 4000);
                }
                if (leaving === 'forest') {
                    treeArmed = false;
                    ui.hint('Back beside the Great Tree', 4000);
                }
                controls.teleport(o.x, o.z, o.yaw);
            }
            setTimeout(() => {
                ui.flash(false);
                transit = false;
            }, 150);
        }, 650);
    }

    function ensureHut() {
        hut ??= new Hut({
            renderer, ui, mats: world.mats, camera, quality, tv: tvChannels(), onChannel: () => audio.click(), titles: games.map((g) => g.title),
            // for the loft: the clock (the bed and the twinkle lights), the walking (the stair, sitting down),
            // the sound (the flute) and the island itself (the old computer's survey)
            sky, controls, audio, island, landmarks: world.landmarks, islandR: layout.islandR, home: { x: world.hut.cx, z: world.hut.cz },
        });
    }

    function ensureWorks() {
        works ??= new Works({ renderer, games, sky, island, layout, statues, ui, mats: world.mats, audio });
    }

    /** The lift at the far end of the Works: down to the Robot Foundry, or back up. */
    function rideLift(down) {
        if (transit) return;
        transit = true;
        controls.route = null;
        audio.door();
        ui.flash(true);
        setTimeout(() => {
            if (down) {
                try {
                    foundry ??= new Foundry({ renderer, audio, ui, quality });
                    foundry.onExit = () => rideLift(false);
                    // out through the exit at the end of the walkway: into the Springwood
                    foundry.onForest = () => throughDoor(true, 'forest');
                    setBelow(true, 'foundry');
                    foundry.enter(controls, camera);
                    zoneKey = 'foundry';
                } catch (e) {
                    console.error(e);
                    foundry = null;
                    setBelow(true, 'works');
                    ui.hint('The lift is out of order today.', 4000);
                }
            } else {
                setBelow(true, 'works');
                works.rideLift('up');
                ui.zone('The Works', 'Back up the lift', '#ffb45a');
                zoneKey = 'works';
            }
            liftArmed = false;
            setTimeout(() => {
                ui.flash(false);
                transit = false;
            }, 150);
        }, 650);
    }

    /** Walking through the shimmering door in the Great Tree takes you to the Springwood. */
    function treeCheck() {
        const tp = world.treePortal;
        if (!tp || transit || trip || !controls.enabled || riding() || diving || carousel.busy) return;
        const p = controls.pos;
        const d = Math.hypot(p.x - tp.x, p.z - tp.z);
        tp.near = Math.max(0, Math.min(1, 1 - (d - 1.5) / 8));
        // armed whenever you are out of the doorway, so you can turn round and walk straight back in
        if (!inDoorway(tp, p.x, p.z)) treeArmed = true;
        else if (treeArmed) {
            treeArmed = false;
            throughDoor(true, 'forest');
            return;
        }
        if (!treeHintShown && d < 14 && entered && !intro) {
            treeHintShown = true;
            ui.hint('A door of light has opened in the Great Tree’s roots · walk through it, or click it', 9000);
        }
    }

    /** Stepping onto the trap door behind the Great Gear takes you down to Gearfall. */
    function hatchCheck() {
        const h = world.gearHatch;
        if (!h || transit || trip || !controls.enabled || riding() || diving || carousel.busy) return;
        const p = controls.pos;
        const d = Math.hypot(p.x - h.x, p.z - h.z);
        h.near = Math.max(0, Math.min(1, 1 - (d - 1) / 5));
        if (d > 1.4) hatchArmed = true;
        else if (hatchArmed && onHatch(h, p.x, p.z)) {
            hatchArmed = false;
            throughDoor(true, 'city');
            return;
        }
        if (!hatchHintShown && d < 7 && entered && !intro) {
            hatchHintShown = true;
            ui.hint('Behind the Great Gear, an iron trap door lifts on its hinge · a ladder goes down · step onto it, or click it', 8000);
        }
    }

    /** Walking up to the curb of the glowing well beside the Hearthgarden takes you down the rope. */
    function wellCheck() {
        const w = world.well;
        if (!w || transit || trip || !controls.enabled || riding() || diving || carousel.busy) return;
        const p = controls.pos;
        const d = Math.hypot(p.x - w.x, p.z - w.z);
        w.near = Math.max(0, Math.min(1, 1 - (d - 2) / 9));
        // armed once you are a few steps back from the curb, so coming up out of it doesn't send you straight down again
        if (d > 3.4) wellArmed = true;
        else if (wellArmed && atWell(w, p.x, p.z)) {
            wellArmed = false;
            throughDoor(true, 'well');
            return;
        }
        if (!wellHintShown && d < 12 && entered && !intro) {
            wellHintShown = true;
            ui.hint('A stone well beside the Hearthgarden, a rope hanging down it, and something green shining far below · walk up to the curb, or click it, to slide down the rope', 10000);
        }
    }

    /** Walking up the ramp of the crashed rocket takes you aboard. */
    function rocketCheck() {
        const rk = world.rocket;
        if (!rk || transit || trip || !controls.enabled || riding() || diving || carousel.busy) return;
        const p = controls.pos;
        const d = Math.hypot(p.x - rk.hatch.x, p.z - rk.hatch.z);
        // armed once you are a few steps back from the ramp, so walking down it doesn't send you straight up again
        if (d > 3.2) rocketArmed = true;
        else if (rocketArmed && atHatch(rk, p.x, p.z)) {
            rocketArmed = false;
            throughDoor(true, 'rocket');
            return;
        }
        if (!rocketHintShown && Math.hypot(p.x - rk.x, p.z - rk.z) < 26 && entered && !intro) {
            rocketHintShown = true;
            ui.hint(`A rocket ship has come down in the trees, and it is still smoking · its hatch is open: walk up the ramp, or click the ship, to go aboard`, 10000);
        }
    }

    /** Walking into a door's spot goes through it. */
    function doorCheck() {
        if (transit || !controls.enabled) return;
        if (trip) return;
        const p = controls.pos;
        if (below && roomKind === 'tower') return;   // the tower minds its own door
        if (below && roomKind === 'forest') return;  // so does the Springwood
        if (below && roomKind === 'city') return;    // and Gearfall
        if (below && roomKind === 'well') return;    // and the garden under the well
        if (below && roomKind === 'rocket') return;  // and the rocket
        if (below && roomKind === 'foundry') return; // and the Foundry, its lift
        if (below && roomKind === 'works') {
            if (works.riding) return;
            // the lift at the far end goes down to the Foundry
            const L = works.lift, dl = Math.hypot(p.x - L.x, p.z - L.z);
            if (dl > 2.4) liftArmed = true;
            else if (liftArmed && dl < 0.8) {
                liftArmed = false;
                works.rideLift('down', () => rideLift(true));
                return;
            }
            if (!foundryHintShown && dl < 9) {
                foundryHintShown = true;
                ui.hint('The lift down to the Robot Foundry, its gate open · walk in, or click it', 7000);
            }
        }
        if (below && roomKind === 'arcade') {
            if (arcade.busy) return;
            const e = arcade.exit, dist = Math.hypot(p.x - e.x, p.z - e.z);
            if (dist > 2) doorArmed = true;
            if (doorArmed && dist < 0.7) throughDoor(false);
            return;
        }
        if (below && roomKind === 'subway') {
            const e = subway.exit, dist = Math.hypot(p.x - e.x, p.z - e.z);
            if (dist > 2) doorArmed = true;
            if (doorArmed && dist < 0.7 && subway.at === 'A') leaveSubway();
            return;
        }
        let d, kind = 'works';
        // the hut's door is downstairs: the loft floor above it is just floor
        if (below && roomKind === 'hut' && hut.level) return;
        if (below) {
            d = roomKind === 'hut' ? hut.exit : works.exit;
            kind = roomKind;
        } else {
            d = world.clockDoor;
            if (world.hut && Math.hypot(p.x - world.hut.x, p.z - world.hut.z) < Math.hypot(p.x - d.x, p.z - d.z)) {
                d = world.hut;
                kind = 'hut';
            }
            const ob = world.observatory;
            if (ob && Math.hypot(p.x - ob.x, p.z - ob.z) < Math.hypot(p.x - d.x, p.z - d.z)) {
                d = ob;
                kind = 'tower';
            }
            const lh = world.lighthouse;
            if (lh && Math.hypot(p.x - lh.x, p.z - lh.z) < Math.hypot(p.x - d.x, p.z - d.z)) {
                d = lh;
                kind = 'arcade';
            }
        }
        const dist = Math.hypot(p.x - d.x, p.z - d.z);
        if (dist > 1.6) doorArmed = true;
        if (doorArmed && dist < 0.6) throughDoor(!below, kind);
        else if (!below && kind === 'works' && !doorHintShown && dist < 6) {
            doorHintShown = true;
            ui.hint('A door at the foot of the clock tower: walk through it to go down into the Works', 6000);
        } else if (!below && kind === 'tower' && !obsDoorHintShown && dist < 8) {
            obsDoorHintShown = true;
            ui.hint('The Observatory: walk through its door', 6000);
        } else if (!below && kind === 'arcade' && !lhDoorHintShown && dist < 8) {
            lhDoorHintShown = true;
            ui.hint('A door at the foot of the lighthouse, with music behind it: walk through it', 6000);
        } else if (!below && kind === 'hut' && !hutDoorHintShown && dist < 7) {
            hutDoorHintShown = true;
            ui.hint('A little hut: walk through its door', 6000);
        }
    }

    /** Taps below ground: the stair door or the grating. */
    function pickBelow(cx, cy) {
        ndc.set((cx / innerWidth) * 2 - 1, -(cy / innerHeight) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        if (roomKind === 'subway') return subway.pick(ray);
        if (roomKind === 'hut') return hut.pick(ray);
        return works.pick(ray);
    }

    world.onArrive = (r) => {
        if (r.statue) {
            highlight = { id: r.statue.id, until: performance.now() + 4000, accent: r.statue.genre.accent };
            ui.showCard(r.statue.game, { here: true });
        }
    };

    ui.on('play', play);
    ui.on('walk', walkToGame);
    ui.on('link', linkToGame);
    ui.on('find', linkToGame);
    ui.on('sound', () => {
        muted = !muted;
        audio.setMuted(muted);
        ui.sound(muted);
    });
    // pause the music while the garden tab is hidden or unfocused, e.g. after
    // it opens a game in a new tab, so the two don't play over each other
    const syncFocus = () => audio.setPaused(document.hidden || !document.hasFocus());
    document.addEventListener('visibilitychange', syncFocus);
    addEventListener('blur', syncFocus);
    addEventListener('focus', syncFocus);
    syncFocus();

    // below ground the map shows you at the tower
    const mapPos = () => (place !== 'garden' && stones ? stones : below ? (roomKind === 'works' || roomKind === 'foundry' ? world.clockDoor : roomKind === 'tower' ? { x: world.observatory.cx, z: world.observatory.cz } : roomKind === 'arcade' ? { x: world.lighthouse.cx, z: world.lighthouse.cz } : roomKind === 'forest' ? world.treePortal : roomKind === 'city' ? world.gearHatch : roomKind === 'well' ? world.well : roomKind === 'rocket' ? world.rocket : { x: world.hut.cx, z: world.hut.cz }) : controls.pos);
    ui.on('mapOpen', () => map.draw(mapPos(), controls.yaw));
    ui.on('timeOpen', () => {
        document.getElementById('time-slider').value = Math.round(sky.time * 1440);
        document.getElementById('music-vol').value = audio.musicVol;
        document.getElementById('time-pause').textContent = sky.paused ? 'Resume' : 'Pause';
        syncWeather();
        document.getElementById('quality-low').checked = quality.tier === 'low';
    });
    map.onPick = ({ statue, place }) => {
        if (statue) ui.showCard(statue.game, { fromHologram: true });
        else if (place) {
            ui.closeAll();
            if (place.stand) linkTo(place.stand.x, place.stand.z, place.stand.yaw);
            else if (place.spoke) {
                const p = samplePath(place.spoke.pts, GATE_S + 2.5);
                linkTo(p.x, p.z, Math.atan2(-p.tx, -p.tz));
            } else if (place.landmark) {
                const lm = place.landmark;
                if (lm.stand) linkTo(lm.stand.x, lm.stand.z, lm.stand.yaw);
                else {
                    const s = standNear(lm.x, lm.z);
                    linkTo(s.x, s.z, Math.atan2(-(lm.x - s.x), -(lm.z - s.z)));
                }
            }
        }
    };
    hologram.onSelect = (game) => ui.showCard(game, { fromHologram: true });

    document.getElementById('time-slider').addEventListener('input', (e) => sky.setTime(e.target.value / 1440));
    document.querySelectorAll('[data-time]').forEach((b) => b.addEventListener('click', () => sky.setTime(Number(b.dataset.time))));
    const syncWeather = () => document.querySelectorAll('[data-weather]').forEach((b) => b.classList.toggle('active', b.dataset.weather === weather.name));
    weather.onChange = syncWeather;
    document.querySelectorAll('[data-weather]').forEach((b) => b.addEventListener('click', () => {
        weather.auto = false;
        weather.set(b.dataset.weather);
        syncWeather();
    }));
    document.getElementById('time-pause').addEventListener('click', (e) => {
        sky.paused = !sky.paused;
        e.target.textContent = sky.paused ? 'Resume' : 'Pause';
    });
    document.getElementById('music-vol').addEventListener('input', (e) => audio.setMusicVolume(Number(e.target.value)));
    document.getElementById('quality-low').addEventListener('change', (e) => {
        store.set('lowGfx', e.target.checked);
        location.reload();
    });

    controls.onHoverMove = (x, y) => {
        mouse = x < 0 ? null : { x, y };
        if (!mouse) {
            setHover(null);
            ui.tooltip(null);
        }
    };
    controls.onTap = (x, y, type) => {
        if (!entered || intro || transit || riding() || fishing.active) return;
        if (ui.blocking) return;
        // on the carousel, a click asks to get off
        if (carousel.busy) {
            if (!carousel.grab(camera, { x, y }) && carousel.leave()) audio.click();
            return;
        }
        if (place === 'cove') return tapCove(x, y);
        if (place === 'mine') return tapMine(x, y);
        if (below && roomKind === 'arcade') {
            ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
            ray.setFromCamera(ndc, camera);
            const h = arcade.tap(ray);
            if (h?.type === 'ground') ui.marker(x, y);
            else if (h && h.type !== 'cabinet' && h.type !== 'bowl') audio.click();
            return;
        }
        if (below && roomKind === 'forest') {
            ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
            ray.setFromCamera(ndc, camera);
            const h = forest.tap(ray);
            if (h?.type === 'ground') ui.marker(x, y);
            else if (h?.type === 'portal') audio.click();
            return;
        }
        if (below && roomKind === 'well') {
            ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
            ray.setFromCamera(ndc, camera);
            const h = grotto.tap(ray);
            if (h?.type === 'ground') ui.marker(x, y);
            else if (h) audio.click();
            return;
        }
        if (below && roomKind === 'foundry') {
            ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
            ray.setFromCamera(ndc, camera);
            const h = foundry.tap(ray);
            if (h?.type === 'ground') ui.marker(x, y);
            else if (h) audio.click();
            return;
        }
        if (below && roomKind === 'rocket') {
            ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
            ray.setFromCamera(ndc, camera);
            const h = rocket.tap(ray);
            if (h?.type === 'ground') ui.marker(x, y);
            else if (h) audio.click();
            return;
        }
        if (below && roomKind === 'city') {
            ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
            ray.setFromCamera(ndc, camera);
            const h = city.tap(ray);
            if (h?.type === 'ground' || h?.type === 'wall') ui.marker(x, y);
            else if (h) audio.click();
            return;
        }
        if (below && roomKind === 'tower') {
            if (scoping) return;
            ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
            ray.setFromCamera(ndc, camera);
            const h = tower.tap(ray);
            if (h?.type === 'ground') ui.marker(x, y);
            else if (h) audio.click();
            return;
        }
        if (below) {
            if (roomKind === 'hut' && hut.busy) return;
            const h = pickBelow(x, y);
            if (roomKind === 'hut' && hut.use(h)) return;
            if (h?.type === 'stairs') {
                audio.click();
                controls.walkTo(hut.stairRoute());
                return;
            }
            if (h?.type === 'source') {
                // a real new tab, opened inside the click so popup blockers allow it
                window.open(h.url, '_blank', 'noopener');
                audio.click();
            } else if (h?.type === 'orb') {
                startTrip();
            } else if (h?.type === 'tv') {
                hut.tv.next();
            } else if (h?.type === 'navigator') {
                audio.click();
                location.assign('navigator.html');
            } else if (h?.type === 'papers') {
                audio.click();
                paperNote.show();
            } else if (h?.type === 'ticket') {
                audio.click();
                startSubway();
            } else if (h?.type === 'console') {
                // the handheld lights up, and a moment later you are holding it (console/)
                audio.click();
                hut.handheld.boot();
                ui.hint('Pocket Garden: powering on…', 2000);
                setTimeout(() => location.assign('console/'), 350);
            } else if (h?.type === 'pool') {
                subway.touchPool(h.point);
            } else if (h?.type === 'subway-use') {
                subway.use(h);
            } else if (h?.type === 'thing') {
                works.use(h.what);
            } else if (h?.type === 'lift') {
                const L = works.lift;
                liftArmed = true;
                controls.walkTo([{ x: L.x, z: L.z + 3 }, { x: L.x, z: L.z }]);
            } else if (h?.type === 'door') {
                const e = roomKind === 'hut' ? hut.exit : roomKind === 'subway' ? subway.exit : works.exit;
                controls.walkTo([{ x: e.x, z: e.z }]);
            }
            else if (h && h.t < 60) {
                ui.marker(x, y);
                controls.walkTo([{ x: h.point.x, z: h.point.z }]);
            }
            return;
        }
        const h = pick(x, y);
        if (!h) return;
        if (h.type === 'statue') {
            if (type === 'mouse') openGame(h.statue.game);
            else {
                audio.hover();
                highlight = { id: h.statue.id, until: Infinity, accent: h.statue.genre.accent };
                ui.showCard(h.statue.game, { here: h.t < 9 });
            }
        } else if (h.type === 'arrow') {
            hologram.step(h.dir);
            audio.arrow();
        } else if (h.type === 'panel') {
            audio.click();
            ui.showCard(hologram.current, { fromHologram: true });
        } else if (h.type === 'ship') {
            audio.click();
            ui.closeAll();
            controls.walkTo(ship.route(controls));
            ui.hint('Heading aboard the Black Nocturne… stand behind the wheel to take the helm', 5000);
        } else if (h.type === 'boat') {
            audio.click();
            boardPending = true;
            ui.closeAll();
            controls.walkTo(controls.plan(boat.stand.x, boat.stand.z));
        } else if (h.type === 'sub') {
            audio.click();
            ui.closeAll();
            const st = fountainSub.stand;
            if (Math.hypot(controls.pos.x - st.x, controls.pos.z - st.z) < 2.5) startDive();
            else {
                subPending = true;
                fountainSub.call();
                controls.walkTo(controls.plan(st.x, st.z), st.yaw);
            }
        } else if (h.type === 'carousel') {
            audio.click();
            ui.closeAll();
            ui.tooltip(null);
            if (carousel.near(controls.pos.x, controls.pos.z)) carousel.mount(h.idx, camera, controls);
            else {
                carouselPending = h.idx;
                const ap = carousel.approach(controls.pos.x, controls.pos.z);
                // close by it is a straight walk over the grass; from further off, by the paths
                controls.walkTo(carousel.near(controls.pos.x, controls.pos.z, 35) ? [ap] : controls.plan(ap.x, ap.z));
                ui.hint(`Walking over to ${carousel.info(h.idx).name}…`, 3000);
            }
        } else if (h.type === 'rod') {
            audio.click();
            ui.closeAll();
            if (fishing.near(controls.pos.x, controls.pos.z, 2.5)) fishing.start();
            else {
                fishPending = true;
                controls.walkTo(fishing.route());
            }
        } else if (h.type === 'portal' && stonesStand) {
            audio.click();
            ui.closeAll();
            const route = controls.plan(stonesStand.x, stonesStand.z);
            route.push(stonesStand.inner);
            controls.walkTo(route);
        } else if (h.type === 'treePortal') {
            audio.click();
            ui.closeAll();
            const tp = world.treePortal;
            const route = Math.hypot(controls.pos.x - tp.front.x, controls.pos.z - tp.front.z) < 6 ? [tp.front] : controls.plan(tp.front.x, tp.front.z);
            route.push(tp.back);
            treeArmed = true;
            controls.walkTo(route);
        } else if (h.type === 'well') {
            audio.click();
            ui.closeAll();
            const w = world.well;
            const route = Math.hypot(controls.pos.x - w.front.x, controls.pos.z - w.front.z) < 6 ? [w.front] : controls.plan(w.front.x, w.front.z);
            route.push(w.stand);
            wellArmed = true;
            controls.walkTo(route);
        } else if (h.type === 'rocket') {
            audio.click();
            ui.closeAll();
            const rk = world.rocket;
            const route = Math.hypot(controls.pos.x - rk.front.x, controls.pos.z - rk.front.z) < 8 ? [rk.front] : controls.plan(rk.front.x, rk.front.z);
            route.push(rk.stand);
            rocketArmed = true;
            controls.walkTo(route);
        } else if (h.type === 'gearHatch') {
            audio.click();
            ui.closeAll();
            const gh = world.gearHatch;
            const route = Math.hypot(controls.pos.x - gh.front.x, controls.pos.z - gh.front.z) < 6 ? [gh.front] : controls.plan(gh.front.x, gh.front.z);
            route.push({ x: gh.x, z: gh.z });
            hatchArmed = true;
            controls.walkTo(route);
        } else if (h.type === 'hutDoor') {
            audio.click();
            ui.closeAll();
            controls.walkTo(controls.plan(world.hut.x, world.hut.z));
        } else if (h.type === 'obsDoor') {
            audio.click();
            ui.closeAll();
            const ob = world.observatory;
            const route = controls.plan(ob.out.x, ob.out.z);
            route.push({ x: ob.x, z: ob.z });
            controls.walkTo(route);
        } else if (h.type === 'lhDoor') {
            audio.click();
            ui.closeAll();
            const lh = world.lighthouse;
            const route = controls.plan(lh.out.x, lh.out.z);
            route.push({ x: lh.x, z: lh.z });
            controls.walkTo(route);
        } else if (h.type === 'door') {
            const d = world.clockDoor;
            controls.walkTo([{ x: d.x, z: d.z }]);
        } else if (h.type === 'ground') {
            if (ui.cardGame) {
                ui.closeAll();
                return;
            }
            if (h.t < 90 && (world.walkHeight(h.point.x, h.point.z) > 0.35 || world.onDeck(h.point.x, h.point.z))) {
                ui.marker(x, y);
                controls.walkTo([{ x: h.point.x, z: h.point.z }]);
            }
        }
    };
    /** Taps at the foot of Cinderpeak: the cart, the dais, or the ground. */
    function tapCove(x, y) {
        if (controls.seated) return mine?.ring();
        const h = pick(x, y);
        if (!h) return;
        if (h.type === 'cart') {
            audio.click();
            cartArmed = true;   // asked for: no need to have walked off first
            controls.walkTo([{ x: volcano.cartPos.x, z: volcano.cartPos.z }]);
        } else if (h.type === 'dais') {
            audio.click();
            daisArmed = true;
            controls.walkTo([{ x: volcano.dais.x, z: volcano.dais.z }]);
        } else if (h.type === 'ground' && h.t < 90) {
            ui.marker(x, y);
            controls.walkTo([{ x: h.point.x, z: h.point.z }]);
        }
    }

    /** Taps on the cliff over the lava: the cart, or a place to stand. */
    function tapMine(x, y) {
        if (controls.seated) return mine?.ring();
        if (!mine || mine.state !== 'free') return;
        ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        const h = mine.pickLedge(ray);
        if (!h) return;
        if (h.type === 'cart') {
            audio.click();
            cartArmed = true;
            controls.walkTo([{ x: mine.cart.group.position.x, z: mine.cart.group.position.z }]);
        } else {
            ui.marker(x, y);
            controls.walkTo([{ x: h.point.x, z: h.point.z }]);
        }
    }

    controls.onStep = () => {
        if (place !== 'garden' && !below) return audio.step(controls.pos.x > volcano.platformStand.x - 3 && controls.pos.x < volcano.platformStand.x + 3 && controls.pos.z > volcano.cartPos.z - 8 && controls.pos.z < volcano.cartPos.z + 17 ? 'wood' : 'stone');
        if (below && roomKind === 'mine') return audio.step('stone');
        if (below && roomKind === 'tower') return audio.step(tower.stepSurface());
        if (below && roomKind === 'arcade') return audio.step(arcade.stepSurface(controls.pos));
        if (below && roomKind === 'forest') return audio.step(forest.stepSurface());
        if (below && roomKind === 'city') return audio.step(city.stepSurface());
        if (below && roomKind === 'well') return audio.step(grotto.stepSurface());
        if (below && roomKind === 'rocket') return audio.step(rocket.stepSurface());
        if (below && roomKind === 'foundry') return audio.step(foundry.stepSurface());
        if (below) return audio.step(roomKind === 'subway' ? subway.stepSurface(controls.pos) : roomKind === 'hut' ? 'wood' : 'metal');
        const p = controls.pos;
        const surface = world.onDeck(p.x, p.z) ? 'wood' : world.paved(p.x, p.z) ? 'stone' : 'grass';
        audio.step(surface);
    };
    world.onVineGrow = (k) => {
        sparkleVine(k, bursts);
        if (entered) audio.sparkle();
    };

    addEventListener('keydown', (e) => {
        if (!entered || e.target.closest?.('input')) return;
        if (e.key === ']') {
            hologram.step(1);
            audio.arrow();
        } else if (e.key === '[') {
            hologram.step(-1);
            audio.arrow();
        } else if (e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey) ui.emit('sound');
        else if (e.key.toLowerCase() === 'c' && !e.ctrlKey && !e.metaKey && !e.altKey && canFish() && fishing.near(controls.pos.x, controls.pos.z)) fishing.start();
    });

    const canFish = () => entered && !intro && !below && !transit && !riding() && !trip && !ui.blocking && controls.enabled;

    boat.onPhase = (phase) => {
        if (phase === 'transform') audio.sparkle();
        else if (phase === 'flight') {
            const touch = matchMedia('(pointer: coarse)').matches;
            ui.zone('Aloft', 'Once around the island', '#8ff6ff');
            ui.hint(touch ? 'Drag to look around · tap to turn for home' : 'Drag to look around · click or press Esc to turn for home', 7000);
        } else if (phase === 'homeward') ui.hint('Turning for home, over the garden', 4000);
        else if (phase === 'wingbeat') audio.wingbeat();
        else if (phase === 'unmorph') audio.splash(0.7);
        else if (phase === 'leave') audio.click();
    };
    ship.onEvent = (name) => {
        const touch = matchMedia('(pointer: coarse)').matches;
        if (name === 'aboard') ui.hint('The Black Nocturne · climb the steps to the quarterdeck and stand behind the wheel at the stern to take the helm', 9000);
        else if (name === 'castoff') {
            audio.shipBell();
            zoneKey = 'ship';
            ui.zone('The Black Nocturne', 'Casting off from the Delvers\u2019 Wharf', '#c0405a');
            ui.hint('Casting off · hold fast · drag to look around', 6000);
        } else if (name === 'helm') ui.hint(touch ? 'The helm is yours · hold the arrows to steer and set the sails · make for the green lanterns out at sea' : 'The helm is yours · A/D steer · W/S set the sails · Space fires the guns · make for the green lanterns out at sea', 14000);
        else if (name === 'return') ui.hint(touch ? 'Homeward · steer to take the helm back, or Skip ahead' : 'Homeward · steer to take the helm back, or Esc again to skip ahead', 7000);
        else if (name === 'view') ui.hint(ship.view === 'chase' ? 'The view from behind her · drag to swing round, C for the wheel' : 'The wheel\u2019s own view · C for the view from behind', 3500);
        else if (name === 'moored') {
            audio.shipBell();
            zoneKey = '';
            ui.hint('Moored at the Delvers\u2019 Wharf · step ashore over the gangplank, or walk away from the wheel and back to sail again', 9000);
        } else if (name === 'shoal') ui.hint('Shoal water ahead · turn her away', 3000);
        else if (name === 'mist') ui.hint('A bank of mist hides the open sea beyond · turn back', 4000);
    };
    boat.onDone = () => {
        zoneKey = '';
        ui.hint('Back at the dock · follow the path up to the hub', 5000);
    };
    boat.onSight = (name) => ui.hint(`Coming up to port · ${name}`, 5000);
    boat.bind(canvas, ui);
    // the carousel: Esc, or trying to walk, asks to get off; Space reaches for the ring; Enter climbs on what you face.
    // It listens first (capture), so an Esc that closes a panel, or typing in the search box, doesn't end the ride.
    addEventListener('keydown', (e) => {
        if (!carousel.ok || e.repeat || e.ctrlKey || e.metaKey || e.altKey || ui.open || ui.cardGame || e.target.closest?.('input, textarea, select')) return;
        const k = e.key.toLowerCase();
        if ((k === ' ' || k === 'enter') && e.target.closest?.('button, a, summary')) return; // those press the button
        if (carousel.busy) {
            if (k === ' ') {
                e.preventDefault();
                carousel.grab(camera);
            } else if (['escape', 'w', 'a', 's', 'd', 'arrowup', 'arrowdown'].includes(k) && carousel.leave()) audio.click();
        } else if (k === 'enter' && entered && !intro && !below && !diving && place === 'garden' && !transit && !trip && !riding() && !fishing.active && controls.enabled && carousel.near(controls.pos.x, controls.pos.z)) {
            const idx = carousel.facing(camera);
            if (idx < 0) return;
            ui.tooltip(null);
            carousel.mount(idx, camera, controls);
        }
    }, true);
    let ringHints = 0;
    carousel.onEvent = (name, c) => {
        const touch = matchMedia('(pointer: coarse)').matches;
        carouselHintShown = true;
        if (name === 'mount') ui.hint(`Climbing onto ${c.name}, ${c.kind}…`, 2500);
        else if (name === 'ride') {
            // the carousel's own zone, so the banner for the creature isn't replaced by the place's
            zoneKey = 'The Starlight Carousel';
            ui.zone(`${c.name}, ${c.kind}`, c.all ? 'That makes all eight. The carousel lights up for you' : touch ? 'Hold on! Drag to look around · tap to get off' : 'Hold on! Drag to look around · click or press Esc to get off', c.accent);
        } else if (name === 'ringNear') {
            if (ringHints++ < 2) ui.hint(touch ? 'Aurum’s ring arm is coming up · tap the ring as you pass' : 'Aurum’s ring arm is coming up · click the ring, or press Space, as you pass', 5000);
        } else if (name === 'ring') {
            ringHints = 9;
            if (c.brass) {
                ui.zone('The Brass Ring', c.total > 1 ? `Number ${c.total}. Aurum is beginning to worry` : 'Aurum guards it, and you caught it', '#ffcf5a');
                ui.hint('The whole carousel turns to gold for you · it is steel again now, and every fourth is brass', 5000);
            } else ui.hint(c.left > 0 ? `A steel ring! ${c.left} more and the brass one comes down` : 'A steel ring! The next one is brass', 4000);
        } else if (name === 'leave') ui.hint('The carousel is slowing down to let you off…', 4000);
        else if (name === 'off') {
            ui.hint(`Back on solid ground · ${c.ridden < c.of ? `${c.ridden} of the ${c.of} creatures ridden` : 'all eight creatures ridden'} · ${touch ? 'tap' : 'click'} any of them to ride again`, 5000);
        }
    };

    const enter = (thenLibrary) => {
        if (entered) return;
        entered = true;
        ui.enter();
        audio.start();
        audio.setMuted(muted);
        const sp = layout.spawn;
        const endPos = new THREE.Vector3(sp.x, world.walkHeight(sp.x, sp.z) + 1.65, sp.z);
        const endQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.02, sp.yaw, 0, 'YXZ'));
        intro = { t: 0, dur: thenLibrary ? 0.01 : 3.4, fromP: camera.position.clone(), fromQ: camera.quaternion.clone(), endPos, endQ, mid: new THREE.Vector3(sp.x * 0.5, 22, sp.z + 30) };
        if (thenLibrary) ui.show('library');
    };
    document.getElementById('enter').addEventListener('click', () => enter(false));
    document.getElementById('enter-library').addEventListener('click', () => enter(true));
    ui.ready();
    bakeSettle(); // keep this load's bakes for the next visit, once the title is up
    if (params.has('enter')) enter(false);
    // ?go=place:tree (or path:…, game:…): the Pocket Garden's Dragonfly menu. Straight onto the island,
    // and once the fly-in is over the dragonfly flies you there. The address loses ?go so a reload stays put.
    const goKey = params.get('go');
    if (goKey && companion?.met) {
        const rest = new URLSearchParams(location.search);
        rest.delete('go');
        history.replaceState(history.state, '', location.pathname + (rest.toString() ? `?${rest}` : '') + location.hash);
        enter(false);
        const iv = setInterval(() => {
            if (!entered || intro) return;
            clearInterval(iv);
            setTimeout(() => companion.summon(goKey), 350);
        }, 150);
    }
    if (params.has('cove')) {
        // ?cove: straight to the cove once the fly-in is over (for testing)
        const iv = setInterval(() => {
            if (entered && !intro) {
                clearInterval(iv);
                travelToCove();
            }
        }, 200);
    }

    // ------------------------------------------------------------ loop

    let fpsAcc = 0, fpsN = 0, fpsTimer = 0, clockTimer = 0, zoneTimer = 0;
    const camPos = new THREE.Vector3();

    const hudZone = document.getElementById('hud-zone');
    function zoneCheck() {
        if (place !== 'garden') return;
        const p = controls.pos;
        let key = 'wilds', name = 'The Island', sub = '', accent;
        if (Math.hypot(p.x, p.z) < PLAZA_R + 1) {
            key = 'hub';
            name = 'The Hub';
            sub = `${games.length} games · ${layout.spokes.length} paths`;
            accent = '#8ff6ff';
        } else if (fishing.onPier(p.x, p.z)) {
            key = 'pier';
            name = 'The Fishing Pier';
            sub = 'A rod waits on the rail at the end';
            accent = '#7fd6e8';
        } else if (ship.onBoard(p.x, p.z)) {
            key = 'ship';
            name = 'The Black Nocturne';
            sub = 'Stand behind the wheel to take the helm';
            accent = '#c0405a';
        } else if (world.wharf.on(p.x, p.z)) {
            key = 'wharf';
            name = 'The Delvers\u2019 Wharf';
            sub = 'A galleon lies at berth';
            accent = '#c0405a';
        } else if (world.onDeck(p.x, p.z) || (Math.abs(p.x) < 6 && p.z > layout.dock.start - 6)) {
            key = 'dock';
            name = 'The Dock';
            sub = 'Follow the path up to the hub';
        } else {
            for (const sp of layout.spokes) {
                const pr = projectOnPath(sp.pts, p.x, p.z);
                const inPav = Math.hypot(p.x - sp.pavilion.x, p.z - sp.pavilion.z) < PAVILION_PLAZA + 2;
                if ((pr.d < 9 && pr.s > GATE_S - 0.5) || inPav) {
                    key = 'g' + sp.index;
                    name = sp.genre.name;
                    sub = `${sp.genre.short} · ${sp.games.length} game${sp.games.length === 1 ? '' : 's'}`;
                    accent = sp.genre.accent;
                    break;
                }
            }
            if (key === 'wilds' && projectOnPath(layout.ring.pts, p.x, p.z).d < 3) name = 'The Ring Walk';
            if (key === 'wilds') {
                for (const lm of world.landmarks) {
                    if (Math.hypot(p.x - lm.x, p.z - lm.z) < 13) {
                        key = lm.name;
                        name = lm.name;
                        accent = '#d9b46a';
                        break;
                    }
                }
            }
        }
        if (key !== zoneKey) {
            const quiet = key === 'wilds';
            zoneKey = key;
            if (!quiet) ui.zone(name, sub, accent);
        }
        // (no banner for the open ground, or it would come up between every two places)
        if (key === 'wilds' && hudZone.textContent !== name) hudZone.textContent = name;
    }

    let hintShown = false, shadowTurn = 1;
    const detail = new DetailCull(scene);
    function frame() {
        const rawDt = clock.getDelta();
        const dt = Math.min(rawDt, DEBUG && params.has('bigdt') ? 0.5 : 0.05);
        elapsed += dt;
        const t = elapsed;
        if (resizePending) {
            resizePending = false;
            resize();
        }

        carousel.spin(dt);
        // camera: title orbit, fly-in, or walking
        if (!entered) {
            orbitA += dt * 0.035;
            const R = layout.islandR * 0.85;
            camera.position.set(Math.sin(orbitA) * R, 30 + Math.sin(orbitA * 0.7) * 6, Math.cos(orbitA) * R);
            camera.lookAt(0, 4, 0);
        } else if (intro) {
            intro.t += dt;
            const k = smoothstep(0, 1, Math.min(1, intro.t / intro.dur));
            // a gentle arc down to the dock
            const a = intro.fromP.clone().lerp(intro.mid, k).lerp(intro.mid.clone().lerp(intro.endPos, k), k);
            camera.position.copy(a);
            camera.quaternion.copy(intro.fromQ).slerp(intro.endQ, smoothstep(0.2, 1, k));
            if (intro.t >= intro.dur) {
                intro = null;
                controls.enabled = true;
                if (!hintShown) {
                    hintShown = true;
                    const touch = matchMedia('(pointer: coarse)').matches;
                    ui.hint(touch ? 'Slide in the lower-left to walk · drag to look · tap a statue' : 'WASD to walk · drag to look · click the ground to go there · hover a statue', 9000);
                    soon(() => zoneKey === 'dock' && ui.zone('The Dock', 'Follow the path up to the hub'), 600);
                    zoneKey = 'dock';
                }
            }
        } else if (trip) {
            tripUpdate(dt);
        } else if (diving) {
            diveUpdate(dt, t);
        } else if (mineDrives()) {
            mine.update(dt, t, camera, controls);
        } else if (carousel.busy) {
            carousel.drive(dt, camera, controls);
        } else if (!riding() && !fishing.active) {
            controls.update(dt);
        }
        if (!below) boat.update(dt, t);
        fishing.lookUp = fireworks.active;
        if (!below) fishing.update(dt, t, entered && !intro && !riding() && !transit && !ui.blocking);
        if (fishPending && entered && !intro && !controls.route) {
            fishPending = false;
            if (canFish() && fishing.near(controls.pos.x, controls.pos.z, 2.5)) fishing.start();
        }
        if (carouselPending >= 0 && entered && !intro && !controls.route) {
            const idx = carouselPending;
            carouselPending = -1;
            // only if the walk got you to the plinth's edge (a key press that stopped it short doesn't count)
            if (!below && !diving && place === 'garden' && carousel.near(controls.pos.x, controls.pos.z, 8.3)) carousel.mount(idx, camera, controls);
        }
        if (entered && !intro && !carouselHintShown && !below && !diving && place === 'garden' && !carousel.busy && carousel.near(controls.pos.x, controls.pos.z, 18)) {
            carouselHintShown = true;
            ui.hint(matchMedia('(pointer: coarse)').matches ? 'The Starlight Carousel · tap any creature to climb on and ride' : 'The Starlight Carousel · click any creature, or face one and press Enter, to climb on and ride', 8000);
        }
        if (subPending && entered && !intro && !controls.route) {
            subPending = false;
            const st = fountainSub.stand;
            if (Math.hypot(controls.pos.x - st.x, controls.pos.z - st.z) < 2.5) startDive();
        }
        if (entered && !intro && !subHintShown && !diving && !below && place === 'garden' && fountainSub.ok && Math.hypot(controls.pos.x - fountainSub.f.x, controls.pos.z - fountainSub.f.z) < 10) {
            subHintShown = true;
            ui.hint('A tiny submarine is circling the fountain · click it to climb aboard', 8000);
        }
        if (boardPending && entered && !intro && !riding() && !controls.route) {
            boardPending = false;
            if (Math.hypot(controls.pos.x - boat.stand.x, controls.pos.z - boat.stand.z) < 2.5) boat.board();
        }
        if (entered && !intro && !boatHintShown && !riding() && Math.hypot(controls.pos.x - boat.home.x, controls.pos.z - boat.home.z) < 9) {
            boatHintShown = true;
            ui.hint('Your rowboat is still moored here · click it to climb back in', 7000);
        }
        camPos.copy(entered && !intro && !riding() && !mineDrives() ? controls.pos : camera.position);
        // the title orbit and the boat flight keep the camera aloft, so weather must follow it up there
        if (!entered || intro) camPos.y = world.groundAt(camPos.x, camPos.z);

        const wind = weather.update(dt, t, camPos, renderer.domElement.height, below || !!diving);
        windUniforms.uWind.value = 1 + wind * 2.2;
        sky.update(dt, camPos);
        const s = sky.state;
        const night = s.night;
        if (!below) ship.update(dt, t, night);
        if (entered && !intro && !shipHintShown && !riding() && !below && place === 'garden' && Math.hypot(controls.pos.x - ship.pos.x, controls.pos.z - ship.pos.z) < 34) {
            shipHintShown = true;
            ui.hint('A gothic galleon lies at the Delvers\u2019 Wharf · click her, or walk aboard and stand behind the wheel to sail', 9000);
        }
        // the garden sees in each new day with fireworks (?fireworks shows them at once)
        if ((sky.midnight || fireworksPending) && !below && !diving) {
            fireworksPending = false;
            fireworks.start();
            if (entered && !intro) ui.hint(sky.midnight ? 'Midnight · look up' : 'Fireworks · look up', 5000);
        }
        if (below && roomKind === 'hut') {
            hut.update(dt, t, !!trip);
            audio.update(night, -100);
            // the pointer shows a hand over the sphere and the door
            if (entered && !intro && !trip && !hut.busy && mouse && !ui.blocking && !controls.look?.moved) {
                const h = pickBelow(mouse.x, mouse.y);
                hut.setHover(h?.type, mouse);
                document.body.classList.toggle('can-hover-pick', !!h && h.type !== 'ground');
            } else {
                hut.setHover(null);
                if (hut.busy) document.body.classList.remove('can-hover-pick');
            }
            if (!orbHintShown && entered && !trip && !hut.level && Math.hypot(controls.pos.x - hut.orbPos.x, controls.pos.z - hut.orbPos.z) < 2.2) {
                orbHintShown = true;
                ui.hint(`${matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click'} anything on the desk: old papers, a Pocket Garden handheld, the glass sphere, a train ticket, the teal Navigator book · or the old television, to change the channel`, 8000);
            }
        } else if (below && roomKind === 'tower') {
            if (scoping) scopeUpdate(dt, t);
            else {
                tower.update(dt, t, camera);
                if (entered && !intro && mouse && !ui.blocking && !controls.look?.moved) {
                    ndc.set((mouse.x / innerWidth) * 2 - 1, -(mouse.y / innerHeight) * 2 + 1);
                    ray.setFromCamera(ndc, camera);
                    document.body.classList.toggle('can-hover-pick', tower.hover(ray, mouse.x, mouse.y));
                } else tower.clearHover();
            }
            audio.update(night, -100);
        } else if (below && roomKind === 'arcade') {
            arcade.update(dt, t);
            audio.update(night, -100);
            if (entered && !intro && mouse && !ui.blocking && !controls.look?.moved && !transit) {
                ndc.set((mouse.x / innerWidth) * 2 - 1, -(mouse.y / innerHeight) * 2 + 1);
                ray.setFromCamera(ndc, camera);
                document.body.classList.toggle('can-hover-pick', arcade.hover(ray, mouse.x, mouse.y));
            } else arcade.clearHover();
        } else if (below && roomKind === 'forest') {
            forest.update(dt, t, camera, s);
            audio.update(night, -100);
            if (entered && !intro && mouse && !ui.blocking && !controls.look?.moved && !transit) {
                ndc.set((mouse.x / innerWidth) * 2 - 1, -(mouse.y / innerHeight) * 2 + 1);
                ray.setFromCamera(ndc, camera);
                const n = forest.hoverNote(ray);
                document.body.classList.toggle('can-hover-pick', !!n);
                if (n) ui.note(n, mouse.x, mouse.y);
                else ui.tooltip(null);
            } else ui.tooltip(null);
        } else if (below && roomKind === 'rocket') {
            rocket.update(dt, t, camera, s);
            renderPass.scene = rocket.scene;
            audio.update(night, -100);
            if (entered && !intro && mouse && !ui.blocking && !controls.look?.moved && !transit && !rocket.busy) {
                ndc.set((mouse.x / innerWidth) * 2 - 1, -(mouse.y / innerHeight) * 2 + 1);
                ray.setFromCamera(ndc, camera);
                const n = rocket.hoverNote(ray);
                document.body.classList.toggle('can-hover-pick', !!n);
                if (n) ui.note(n, mouse.x, mouse.y);
                else ui.tooltip(null);
            } else ui.tooltip(null);
        } else if (below && roomKind === 'foundry') {
            foundry.update(dt, t, camera, renderer.domElement.height);
            audio.update(night, -100);
            if (entered && !intro && mouse && !ui.blocking && !controls.look?.moved && !transit && !foundry.busy) {
                ndc.set((mouse.x / innerWidth) * 2 - 1, -(mouse.y / innerHeight) * 2 + 1);
                ray.setFromCamera(ndc, camera);
                const n = foundry.hover(ray);
                document.body.classList.toggle('can-hover-pick', !!n);
                if (n) ui.note(n, mouse.x, mouse.y);
                else ui.tooltip(null);
            } else ui.tooltip(null);
        } else if (below && roomKind === 'well') {
            grotto.update(dt, t, camera, s);
            audio.update(night, -100);
            if (entered && !intro && mouse && !ui.blocking && !controls.look?.moved && !transit && !grotto.busy) {
                ndc.set((mouse.x / innerWidth) * 2 - 1, -(mouse.y / innerHeight) * 2 + 1);
                ray.setFromCamera(ndc, camera);
                const n = grotto.hoverNote(ray);
                document.body.classList.toggle('can-hover-pick', !!n);
                if (n) ui.note(n, mouse.x, mouse.y);
                else ui.tooltip(null);
            } else {
                grotto.clearHover();
                ui.tooltip(null);
            }
        } else if (below && roomKind === 'city') {
            city.update(dt, t, camera, s);
            audio.update(night, -100);
            if (entered && !intro && mouse && !ui.blocking && !controls.look?.moved && !transit && !city.keypad.open) {
                ndc.set((mouse.x / innerWidth) * 2 - 1, -(mouse.y / innerHeight) * 2 + 1);
                ray.setFromCamera(ndc, camera);
                const n = city.hover(ray);
                document.body.classList.toggle('can-hover-pick', !!n);
                if (n) ui.note(n, mouse.x, mouse.y);
                else ui.tooltip(null);
            } else ui.tooltip(null);
        } else if (below && roomKind === 'subway') {
            subway.update(Math.min(rawDt, 0.25), t, camera, controls);
            audio.update(night, -100);
            if (entered && !intro && mouse && !ui.blocking && !controls.look?.moved) {
                const h = pickBelow(mouse.x, mouse.y);
                document.body.classList.toggle('can-hover-pick', h?.type === 'pool' || h?.type === 'door' || h?.type === 'subway-use');
            }
        } else if (below && roomKind === 'mine') {
            if (!mineDrives()) mine.update(dt, t, camera, controls);
            mine.setSky(s, sky.wx);
            audio.update(night, -100);
            if (entered && !intro && mouse && !ui.blocking && !controls.look?.moved && mine.state === 'free') {
                ndc.set((mouse.x / innerWidth) * 2 - 1, -(mouse.y / innerHeight) * 2 + 1);
                ray.setFromCamera(ndc, camera);
                document.body.classList.toggle('can-hover-pick', mine.pickLedge(ray)?.type === 'cart');
            }
        } else if (diving && diving.phase !== 'in') {
            undersea.update(dt, t, camera, night);
            audio.update(night, -100);
        } else if (below) {
            const hisses = works.update(dt, t, controls.pos, renderer.domElement.height);
            for (const v of hisses) audio.hiss(v);
            audio.update(night, -100);
            // the pointer shows a hand over the GitHub panels and the stair door
            if (entered && !intro && mouse && !ui.blocking && !controls.look?.moved) {
                const h = transit ? null : pickBelow(mouse.x, mouse.y), n = works.note(h);
                document.body.classList.toggle('can-hover-pick', !!h && h.type !== 'ground');
                if (n) ui.note(n, mouse.x, mouse.y);
                else ui.tooltip(h?.what?.game, mouse.x, mouse.y, 'Click for its card →');
            } else ui.tooltip(null);
        } else {
            water.update(t);
            windUniforms.uWindTime.value = t;
            fountainSub.update(dt, t, night);
            carousel.update(dt, t, night, camera, fireworks.active, audio, place === 'garden');

            // night lighting
            world.mats.glass.emissiveIntensity = 0.15 + night * 3.2;
            for (const g of world.glowMats) g.mat.emissiveIntensity = lerp(g.day, g.night, night);
            for (const m of world.nightSigns) m.emissiveIntensity = 0.06 + night * 0.45;
            hoverUniforms.uNightGlow.value = night;
            hoverUniforms.uHoverTime.value = t;
            lampTimer += dt;
            if (lampTimer > 0.4) {
                lampTimer = 0;
                const near = world.lampSpots.map((l) => ({ l, d: (l.x - camPos.x) ** 2 + (l.z - camPos.z) ** 2 })).sort((a, b) => a.d - b.d);
                lampLights.forEach((L, i) => {
                    const n = near[i];
                    if (n && n.d < 40 * 40) {
                        L.position.copy(n.l.light);
                        L.userData.on = true;
                    } else L.userData.on = false;
                });
            }
            for (const L of lampLights) L.intensity = damp(L.intensity, L.userData.on ? night * 9 : 0, 4, dt);
            beams(dt, night, camera.position);

            // hover highlight
            if (entered && !intro && mouse && !ui.blocking && !controls.look?.moved && !fishing.active && !diving && !carousel.busy) {
                const h = pick(mouse.x, mouse.y);
                setHover(h);
                if (h?.type === 'statue') ui.tooltip(h.statue.game, mouse.x, mouse.y);
                else if (h?.type === 'panel') ui.tooltip(hologram.current, mouse.x, mouse.y, 'Click for details · [ ] to turn');
                else if (h?.type === 'carousel') {
                    const c = carousel.info(h.idx);
                    ui.note({ icon: c.icon, kicker: 'The Starlight Carousel', title: `${c.name}, ${c.kind}`, desc: c.desc, cta: carousel.cta(h.idx), accent: c.accent }, mouse.x, mouse.y);
                } else if (h?.type === 'gearHatch') {
                    ui.note({ icon: '⚙️', kicker: 'Behind the Great Gear', title: 'A trap door', desc: 'Iron, riveted, with a gear cast in its lid. It isn’t locked, and a cold draught comes up from below.', cta: 'Click or step onto it →', accent: '#d8b070' }, mouse.x, mouse.y);
                } else if (h?.type === 'well') {
                    ui.note({ icon: '\u{1FAA3}', kicker: 'The Hearthgarden', title: 'The Glowing Well', desc: 'A stone well with a rope that goes a long way down. Something green shines at the bottom, and a cool draught smells of rain and mushrooms.', cta: 'Click, or walk up to the curb →', accent: '#8affc8' }, mouse.x, mouse.y);
                } else if (h?.type === 'rocket') {
                    ui.note({ icon: '\u{1F680}', kicker: 'Past the grove', title: `The ${SHIP_NAME}`, desc: 'A chrome rocket ship with a red nose and red fins, down on its belly in a crater it dug, smoke still rolling out of the engine. Its hatch has fallen open into a ramp.', cta: 'Click, or walk up the ramp →', accent: ROCKET_ACCENT }, mouse.x, mouse.y);
                } else if (h?.type === 'treePortal') {
                    ui.note({ icon: '🌸', kicker: 'The Great Tree', title: 'A door to the Springwood', desc: 'Through the roots of the Great Tree lies a spring forest that goes on for ever: blossom, bluebells, lily ponds and hidden places.', cta: 'Click or walk through →', accent: '#ffb7d5' }, mouse.x, mouse.y);
                } else if (h?.type === 'ship') {
                    ui.note({ icon: '\u2693', kicker: 'The Delvers\u2019 Wharf', title: 'The Black Nocturne', desc: 'A gothic galleon: a tier of cannons, tattered black sails and a stern like a cathedral front. Stand behind her wheel to take the helm.', cta: 'Click to go aboard →', accent: '#c0405a' }, mouse.x, mouse.y);
                } else ui.tooltip(null);
            } else if (controls.look?.moved || ui.blocking || fishing.active || carousel.busy) {
                if ((fishing.active || carousel.busy) && hovered) setHover(null);
                ui.tooltip(null);
            }
            const hid = hovered?.statue?.id ?? -1;
            if (hid >= 0) {
                hoverUniforms.uHover.value = hid;
                hoverUniforms.uHoverColor.value.set(hovered.statue.genre.accent);
            } else if (highlight.id >= 0 && performance.now() < highlight.until && (highlight.until !== Infinity || ui.cardGame)) {
                hoverUniforms.uHover.value = highlight.id;
                hoverUniforms.uHoverColor.value.set(highlight.accent);
            } else {
                hoverUniforms.uHover.value = -1;
                if (highlight.until === Infinity && !ui.cardGame) highlight = { id: -1, until: 0 };
            }

            hologram.update(dt, t, camPos, night);
            vines.update(dt, camPos, camera);
            particles.update(t, night, renderer.domElement.height);
            bursts.update(t, renderer.domElement.height);
            fireworks.update(dt, renderer.domElement.height);
            fireworks.light(sky.hemi);
            for (const u of world.updaters) u(t, sky);
            volcano.update(dt, t, camPos);
            fox.update(dt, t, entered && !intro && controls.enabled && !transit && !riding() && place === 'garden', ui.blocking || !!ui.cardGame);
            updateGrass(world, camPos);
            audio.update(night, place === 'cove' ? volcano.world.island.shoreAt(camPos.x, camPos.z) : island.shoreAt(camPos.x, camPos.z));
        }

        // indoors, under the sea or in the mine the organ can't be heard
        if (below || (diving && diving.phase !== 'in')) carousel.hush(audio);
        // the cart's sounds, in the open part of the ride too
        if (mineAudio?.on && !(below && roomKind === 'mine')) mineAudio.update(dt, mine.soundState());
        clockTimer += dt;
        if (clockTimer > 0.5) {
            clockTimer = 0;
            ui.clock(sky.clockText(), night);
            if (ui.open === 'map') map.draw(mapPos(), controls.yaw);
        }
        zoneTimer += dt;
        if (entered && !intro && !riding() && zoneTimer > 0.3) {
            zoneTimer = 0;
            if (!below && !diving) zoneCheck();
        }
        if (entered && !intro && !riding()) {
            if (place === 'garden') doorCheck();
            if (place === 'garden' && !below) treeCheck();
            if (place === 'garden' && !below) hatchCheck();
            if (place === 'garden' && !below) wellCheck();
            if (place === 'garden' && !below) rocketCheck();
            cinderCheck();
        }

        // Out in the open the near plane sits at 0.2 m: twice the depth precision all the way to the
        // horizon, which keeps distant shorelines (the sea against the volcano and the far coast)
        // from flickering. Rooms, rides (the boat, the carousel, the cart) and the rod in your hands keep
        // 0.1 m so nothing close clips.
        // the dragonfly flies in whichever scene is being drawn
        if (companion) {
            const away = !!trip || !!scoping || !!diving;
            companion.update(dt, t, {
                scene: renderPass.scene, active: entered && !intro, hidden: away,
                hudHidden: away || fishing.active || ship.busy || !!arcade?.busy || mineDrives(),
                blocked: ui.blocking || !!ui.cardGame,
                place, room: below ? roomKind : null, planet: below && roomKind === 'rocket' && rocket.onPlanet ? rocket.info?.name : null, zone: zoneKey, pos: controls.pos,
                night, time: sky.time, weather: weather.name,
                canTravel: !transit && !linking && !trip && !riding() && !mineDrives() && !arcade?.busy,
            });
        }

        const near = below || diving || trip || scoping || riding() || fishing.active || carousel.busy || mineDrives() ? 0.1 : 0.2;
        if (camera.near !== near) {
            camera.near = near;
            camera.updateProjectionMatrix();
        }
        // Out in the garden the sun's shadows are redrawn every other frame: that is half the
        // frame's draw calls, and nothing that casts one moves far in a sixtieth of a second.
        // (The light's matrix is only updated with the map, so a shadow never slides.)
        const outside = renderPass.scene === scene;
        if (outside && renderer.shadowMap.autoUpdate) shadowTurn = 1;   // just come out: draw them at once
        renderer.shadowMap.autoUpdate = !outside;
        if (outside) {
            shadowTurn = (shadowTurn + 1) % 2;
            if (!shadowTurn) renderer.shadowMap.needsUpdate = true;
            detail.update(camera.position);
        } else detail.reset();   // (the Hut's television looks in on the garden from anywhere)
        composer.render(dt);

        // adaptive resolution
        fpsAcc += dt;
        fpsN++;
        fpsTimer += dt;
        if (fpsTimer > 2.5 && !quality.fixedPR) {
            const fps = fpsN / fpsAcc;
            const maxPR = Math.min(devicePixelRatio || 1, quality.maxPR);
            let next = pixelRatio;
            if (fps < 42 && pixelRatio > 0.6) next = Math.max(0.6, pixelRatio - 0.15);
            else if (fps > 57 && pixelRatio < maxPR) next = Math.min(maxPR, pixelRatio + 0.1);
            if (Math.abs(next - pixelRatio) > 0.01) {
                pixelRatio = next;
                resizePending = true;
            }
            world.fps = fps;
            fpsAcc = fpsN = fpsTimer = 0;
        }
        world.frameMs = damp(world.frameMs || 16, rawDt * 1000, 2, 0.1);
        world.canvasH = renderer.domElement.height;
    }
    // The next frame is asked for before this one is drawn, so one that throws costs a frame and not the
    // garden (asked for last, it froze everything for good). Each error is reported once, not sixty times a second.
    const reported = new Set();
    function loop() {
        requestAnimationFrame(loop);
        try {
            frame();
        } catch (e) {
            const k = String(e?.stack ?? e);
            if (reported.has(k)) return;
            reported.add(k);
            console.error(e);
        }
    }
    requestAnimationFrame(loop);

    if (DEBUG) {
        window.__garden = { get arcade() { return arcade; }, get undersea() { return undersea; }, get diving() { return diving; }, startDive, leaveDive, fountainSub, get tower() { return tower; }, get scope() { return scope; }, get scoping() { return scoping; }, startScope, leaveScope, get roomKind() { return roomKind; }, volcano, get mine() { return mine; }, get place() { return place; }, travelToCove, travelToGarden, boardCart, prepareMine, startTrip, leaveTrip, get trip() { return trip; }, get hut() { return hut; }, get subway() { return subway; }, startSubway, leaveSubway, get galaxy() { return galaxy; }, get forest() { return forest; }, get city() { return city; }, get grotto() { return grotto; }, get rocket() { return rocket; }, paperNote, map, world, controls, throughDoor, get works() { return works; }, get foundry() { return foundry; }, rideLift, get below() { return below; }, hologram, sky, ui, pick, statues, layout, island, camera, renderer, audio, boat, ship, fishing, fireworks, linkToGame, walkToGame, scene, fox, carousel, companion, companionTravel, get entered() { return entered && !intro; } };
    }
}

boot().catch((e) => {
    console.error(e);
    const t = document.getElementById('loader-text');
    if (t) t.innerHTML = 'Something went wrong building the garden. <a href="classic.html">Open the game list instead.</a>';
});
