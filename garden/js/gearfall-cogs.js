// What there is to look for in Gearfall: the four memory cogs that Unit 1337
// lost when it fell. Each turns slowly in the dark of some building (the last
// lies out on the crater's slope), with a thin shaft of amber light standing
// over it that you can see down the streets, and a page of H.'s log beside it.
// Bring all four to the giant and it wakes. Which you have is remembered.
// Also here: the walkers' map of the streets round about you, so that a click
// takes you round the cars and in through the doors.

import * as THREE from 'three';
import { Acc, gearGeo } from './gearfall-kit.js';
import { BLOCK, groundY, lotPlan } from './gearfall-land.js';
import { buildBuilding } from './gearfall-rooms.js';
import { NavGrid } from './nav.js';
import { store } from './util.js';

/** Where each cog is: `kind` of building, the nearest one to (x, z); or out in the open. */
const COGS = [
    {
        id: 'house', kinds: ['house'], x: 50, z: 930, place: 'a house in the outskirts',
        title: 'Day 1', page: [
            'It came down before breakfast. The whole street ran. I went the other way, because I knew what it was.',
            'Unit 1337 is not a weapon, whatever they said on the radio. It wound the city. Every morning, for forty years, it leaned on the great gear downtown and pushed, and the lights came on.',
        ],
    },
    {
        id: 'shop', kinds: ['shop'], x: -55, z: 520, place: 'a shop in midtown',
        title: 'Day 3', page: [
            'Four cogs were thrown clear when it hit. Not drive gears: memory. They are still turning, all by themselves, looking for each other.',
            'With them gone it only knows its own number. I set the vault door to answer to it. It seemed right that one door should remember.',
        ],
    },
    {
        id: 'tower', kinds: ['tower', 'office'], x: 60, z: 240, place: 'a tower downtown',
        title: 'Day 40', page: [
            'They asked me at the enquiry who signed for the last inspection. I said the page was missing. It is not missing. I signed it. I never climbed up to look.',
            'I have told everybody to keep away from the crater. I say it is the light. It is only that I can’t bear for it to look at me.',
        ],
    },
    {
        id: 'crater', at: { x: 40, z: 66 }, place: 'the slope of the crater',
        title: 'Day 210', page: [
            'I got this far, with one cog in my coat, and set it down, and went home. I am too old to be forgiven by something that size.',
            'There is a spare of the great gear, up in the garden, and it still turns. If you are reading this, you came down behind it. So finish it for me. Put them back.',
        ],
    },
];

/** The building of one of these kinds nearest (x, z). */
function nearest(kinds, x, z) {
    const bi = Math.floor(x / BLOCK), bj = Math.floor(z / BLOCK);
    let best = null, bd = Infinity;
    for (let j = bj - 3; j <= bj + 3; j++) for (let i = bi - 3; i <= bi + 3; i++) for (const b of lotPlan(i, j).items) {
        const d = Math.hypot(b.x - x, b.z - z);
        if (b.type === 'bld' && kinds.includes(b.kind) && d < bd) bd = d, best = b;
    }
    return best;
}

/** Each cog's place in the world: { id, x, z, building }. The same every time. */
export function cogSpots() {
    return COGS.map((c) => {
        if (c.at) return { ...c, ...c.at, building: null };
        const b = nearest(c.kinds, c.x, c.z);
        const spots = buildBuilding({ acc: new Acc(), cols: [], lights: [], fires: [], steam: [] }, b);
        // in the first doorway past the front room, or just inside the front door if there is only the one room
        const s = spots[1] ?? spots[0];
        return { ...c, x: s.x, z: s.z, building: b };
    });
}

const BEAM_V = 'varying float vH; varying vec3 vN; varying vec3 vV; varying float vD; void main(){ vH = uv.y; vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - w.xyz; vD = length(vV.xz); gl_Position = projectionMatrix * viewMatrix * w; }';
const BEAM_F = /* glsl */ `
varying float vH; varying vec3 vN; varying vec3 vV; varying float vD; uniform float uTime;
void main() {
    float face = clamp(abs(dot(normalize(vV), normalize(vN))), 0.0, 1.0);
    float a = face * face * (1.0 - vH) * (0.8 + 0.2 * sin(uTime * 1.7 - vH * 24.0));
    a *= smoothstep(2.0, 14.0, vD) * (1.0 - smoothstep(260.0, 420.0, vD));
    gl_FragColor = vec4(vec3(1.0, 0.62, 0.22) * a * 0.55, 1.0);
}`;

export class Cogs {
    constructor(scene, uni) {
        this.have = new Set(store.get('gearfallCogs', []).filter((id) => COGS.some((c) => c.id === id)));
        this.mat = new THREE.MeshStandardMaterial({ color: 0xd8a040, emissive: 0xff9a30, emissiveIntensity: 0.8, roughness: 0.4, metalness: 0.3 });
        const beamMat = new THREE.ShaderMaterial({ uniforms: { uTime: uni.uTime }, vertexShader: BEAM_V, fragmentShader: BEAM_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
        const beamGeo = new THREE.CylinderGeometry(0.5, 0.5, 90, 12, 1, true).translate(0, 45, 0);
        const hitGeo = new THREE.SphereGeometry(0.8, 8, 6), hitMat = new THREE.MeshBasicMaterial({ visible: false });
        this.list = cogSpots().map((c) => {
            const y = groundY(c.x, c.z);
            const gear = new THREE.Mesh(gearGeo(0), this.mat);
            gear.scale.setScalar(0.36);
            gear.position.set(c.x, y + 1.15, c.z);
            gear.rotation.x = Math.PI / 2;
            const beam = new THREE.Mesh(beamGeo, beamMat);
            beam.position.set(c.x, y, c.z);
            beam.renderOrder = 3;
            const hit = new THREE.Mesh(hitGeo, hitMat);
            hit.position.copy(gear.position);
            hit.userData.kind = 'cog';
            hit.updateMatrixWorld();
            scene.add(gear, beam, hit);
            const cog = { ...c, y, gear, beam, hit, light: { x: c.x, y: y + 1.6, z: c.z, color: 0xffa040, flick: 0, power: 1.5, range: 9 } };
            hit.userData.cog = cog;
            this._show(cog);
            return cog;
        });
    }

    _show(c) {
        c.taken = this.have.has(c.id);
        c.gear.visible = c.beam.visible = !c.taken;
    }

    get left() {
        return this.list.filter((c) => !c.taken);
    }

    get hits() {
        return this.left.map((c) => c.hit);
    }

    /** The untaken cog nearest p, or null. */
    nearest(p) {
        let best = null, bd = Infinity;
        for (const c of this.list) {
            const d = Math.hypot(c.x - p.x, c.z - p.z);
            if (!c.taken && d < bd) bd = d, best = c;
        }
        return best;
    }

    take(c) {
        this.have.add(c.id);
        store.set('gearfallCogs', [...this.have]);
        this._show(c);
    }

    update(dt, t) {
        for (const c of this.list) {
            if (c.taken) continue;
            c.gear.rotation.z = t * 0.9;
            c.gear.position.y = c.y + 1.15 + Math.sin(t * 1.4) * 0.06;
        }
    }
}

const REACH = 72;

/** A walkability grid that moves with you: only the streets round about are ever in it. */
export class CityNav extends NavGrid {
    constructor(world) {
        super(world, REACH);
    }

    /** Centre it on (x, z) and forget what it knew (chunks come and go). */
    centre(x, z) {
        this.x0 = Math.round(x) - REACH;
        this.z0 = Math.round(z) - REACH;
        this.reset();
    }

    repair(x, z, points) {
        this.centre(x, z);
        return super.repair(x, z, points);
    }
}
