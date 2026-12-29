/**
 * items.js — the lost books and artifacts: where they lie and picking them up.
 *
 * Placement is a pure function of the seed. A few have a fixed home that suits what they are (the
 * cave book is in the cave); the rest are scattered through the regions that fit them.
 */
import { makeRng } from '../world/noise.js';
import { ART_KINDS } from '../world/protos.js';
import { BOOK_COUNT, ARTIFACT_COUNT, PICKUP_RADIUS, PLAYER_EYE_HEIGHT } from '../config.js';
import { events } from '../events.js';
import { state } from '../state.js';
import { inventory } from './inventory.js';
import { playPickupBook, playPickupArtifact } from '../sounds.js';

const BOOKS = ['Tidewrack Almanac', "The Keeper's Log", 'Cairn & Compass', 'Leaves of the Grove', 'A History of Silt', 'Lighthouse Watches', 'Names for the Dead', 'The Garden Ledger', 'Cave Songs', 'Charts of a Small Sea', 'The Last Harvest', 'Notes on Migration', 'Forty Kinds of Rain', 'How to Whistle', 'The Slow Atlas', 'Letters Never Sent', 'Soup', 'A Field Guide to Gates', 'Stars, Mostly', 'What the Gulls Said'];
const ARTIFACTS = ['Corroded Sextant', 'Bone Needle', 'Shattered Sundial', 'Tide-worn Coin', 'Carved Antler', 'Fogged Lens', 'Iron Ring', 'Sea-glass Idol'];   // same order as ART_KINDS
const OTHER = { 'Bone Needle': 'Wooden Spoon', 'Tide-worn Coin': 'Whale-tooth Button', 'Fogged Lens': 'Glass Eye', 'Iron Ring': 'Lamp Key', 'Corroded Sextant': 'Tin Compass', 'Shattered Sundial': 'Brass Nameplate' };   // what may lie there instead
const BOOK_W = { forest: 3, cemetery: 2, ruins: 2, garden: 2, meadow: 3, shore: 1 }, ART_W = { ruins: 3, lighthouse: 2, shore: 3, cemetery: 1, forest: 2, garden: 1, meadow: 1 };

/** Homes that go with the name. Each returns [x, y, z] or null. */
const HOMES = {
    "The Keeper's Log": (w) => { const s = w.sites.pier, [x, z] = s.at(0.6, s.len - 1); return [x, s.y + 0.05, z]; },
    'Lighthouse Watches': (w) => onLand(w, w.sites.lighthouse.at(-6.2, 1.4)),
    'Names for the Dead': (w) => onLand(w, w.sites.cemetery.at(0.3, -9)),
    'The Garden Ledger': (w) => onLand(w, w.sites.garden.at(-4, 2.4)),
    'Cave Songs': (w) => { const p = w.cavePath[15]; return [p.x, p.y + 0.03, p.z]; },
    'Cairn & Compass': (w) => { const d = w.sites.stones.at(0.8, 0.5); return onLand(w, d); },
    'Fogged Lens': (w) => { const s = w.sites.lighthouse; return [s.x + Math.sin(s.rot + 3.2) * 2.9, s.y + 15.5, s.z + Math.cos(s.rot + 3.2) * 2.9]; },
    'Sea-glass Idol': (w) => { const p = w.cavePath[35]; return [p.x + 2.9, p.y + 0.03, p.z + 0.6]; },
    'Tide-worn Coin': (w) => { const s = w.sites.wreck; return s ? onLand(w, [s.door[0], s.door[1]]) : null; },
    'Shattered Sundial': (w) => onLand(w, w.sites.ruins.at(0.6, -5)),
};
const onLand = (w, [x, z]) => { const y = w.h(x, z); return y > 0.25 ? [x, y, z] : null; };

export function generateItems(seed, world) {
    const rng = makeRng(seed + 90210), P = world.regionMap.points;
    const pick = (W) => { let r = rng() * Object.values(W).reduce((a, b) => a + b, 0); for (const [k, v] of Object.entries(W)) { if (r < v) return k; r -= v; } return 'meadow'; };
    // More was lost than any one island gives back: ten of the twenty books, and some different keepsakes.
    const draw = makeRng(seed + 1717), shelf = [...BOOKS]; for (let i = shelf.length - 1; i > 0; i--) { const j = (draw() * (i + 1)) | 0; [shelf[i], shelf[j]] = [shelf[j], shelf[i]]; }
    const spots = [];
    const place = (name, W) => {
        const settled = rng() < 0.6, home = settled ? HOMES[name]?.(world) : null;      // not always where you would expect
        if (home) { spots.push(home); return home; }
        for (let n = 0; n < 400; n++) {
            const c = P.filter((p) => p.type === pick(W)), p = c[(rng() * c.length) | 0]; if (!p) continue;
            const a = rng() * 6.283, d = 6 + rng() * 26, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, y = world.h(x, z);
            if (y < 0.5 || world.land._slope(x, z) > 0.4 || world.land.wet[world.land._k(x, z)] > 0.4 || world.solidAt(x, z, 0.7) || world.land.bare(x, z) || spots.some((s) => Math.hypot(s[0] - x, s[2] - z) < 26)) continue;
            spots.push([x, y, z]); return [x, y, z];
        }
        const p = world.sites.library.at(4, 9); return onLand(world, p) || [p[0], 1, p[1]];
    };
    const make = (kind, names, count, W) => Array.from({ length: count }, (_, i) => ({ id: `${kind}_${i}`, kind, name: kind === 'artifact' && OTHER[names[i]] && draw() < 0.5 ? OTHER[names[i]] : names[i], pos: place(names[i], W), rot: rng() * 6.283, collected: false, mesh: kind === 'book' ? 'book' + (i % 5) : 'art_' + ART_KINDS[i] }));
    return { books: make('book', shelf, BOOK_COUNT, BOOK_W), artifacts: make('artifact', ARTIFACTS, ARTIFACT_COUNT, ART_W) };
}

export class ItemManager {
    constructor(books, artifacts, regionMap) { this.all = [...books, ...artifacts]; this.regionMap = regionMap; }

    update(eye) {
        for (const it of this.all) {
            if (it.collected) continue;
            const dy = eye[1] - PLAYER_EYE_HEIGHT - it.pos[1];
            if (Math.hypot(it.pos[0] - eye[0], it.pos[2] - eye[2]) < PICKUP_RADIUS && Math.abs(dy) < 1.4) this._collect(it);
        }
    }

    _collect(it) {
        it.collected = true;
        const region = this.regionMap.regionAt(it.pos[0], it.pos[2]);
        // Into the pack before the counters, so anything listening sees both agree.
        const entry = inventory.add({ id: it.id, kind: it.kind, name: it.name, region });
        if (it.kind === 'book') { state.collectBook(it.id); playPickupBook(); } else { state.collectArtifact(it.id); playPickupArtifact(); }
        events.emit('itemCollected', { id: it.id, kind: it.kind, name: it.name, region, lore: entry?.lore });
    }

    /** They lie where they were left; a fleck of light over each one catches the eye. */
    emit(out, t, p) {
        for (const it of this.all) {
            if (it.collected) continue;
            const d = Math.hypot(it.pos[0] - p[0], it.pos[2] - p[2]); if (d > 90) continue;
            out.push(it.mesh, it.pos[0], it.pos[1], it.pos[2], it.rot, 1.25);
            for (let i = 0; i < 3; i++) { const u = (t * 0.22 + i / 3 + it.rot) % 1, a = it.rot + i * 2.1 + t * 0.5; out.push('mote', it.pos[0] + Math.cos(a) * 0.22, it.pos[1] + 0.2 + u * 1.1, it.pos[2] + Math.sin(a) * 0.22, 0, Math.sin(u * 3.14) * (0.8 + d * 0.07) * Math.max(0, Math.min(1, (d - 0.8) / 1.5))); }
        }
    }
}
