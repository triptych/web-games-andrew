// StoryCrafter — every Element (sticker) in every book, and the tag vocabulary. Pure data.
//
// Each book's stickers are in its own file (el-kingdom.js, el-stars.js, ...), written with E(id, name, tags, art, says):
//   tags: the first word is the kind (person, beast, thing, place, magic); the rest are traits the tales test with
//         conditions like `A.royal` or `B.fierce`. `named` means a proper name (no "the"). `being` covers every person
//         and beast. Every tag must be one of TAGS below, and on some sticker (simtest checks both).
//   art:  what the sticker shows. It is the fal prompt for the picture (dev/art/prompts.mjs), so keep it concrete.
//   says: a beast's or person's sound, used by some lines ("Neigh!").
//
// Every sticker also gets `book` (the book it belongs to) and that book's genre tag (fable, scifi, moonlit, nautical,
// multi), so the Multiverse's tales can ask where a sticker came from: `A.scifi & B.fable`.
//
// Where each element comes from (the start, a village gift, a quest reward or a tale that crafts it) is in the tale
// files; simtest proves every one of them can be got.

import { ELEMENTS as KINGDOM } from './el-kingdom.js';
import { ELEMENTS as STARS } from './el-stars.js';
import { ELEMENTS as MONSTERS } from './el-monsters.js';
import { ELEMENTS as PIRATES } from './el-pirates.js';
import { ELEMENTS as MULTI } from './el-multiverse.js';

export const TAGS = [
    // kinds
    'person', 'beast', 'thing', 'place', 'magic', 'being',
    // the book a sticker comes from
    'fable', 'scifi', 'moonlit', 'nautical', 'multi',
    // people
    'man', 'woman', 'child', 'old', 'royal', 'wicked', 'magical', 'brave', 'trickster', 'humble', 'giant', 'wee', 'named',
    // beasts
    'fierce', 'gentle', 'flying', 'swimming', 'mount', 'big', 'small', 'clever', 'hungry',
    // things
    'treasure', 'gold', 'food', 'weapon', 'tool', 'music', 'garment', 'light', 'key', 'glass', 'plant', 'egg', 'legend',
    // places
    'high', 'dark', 'water', 'home', 'castle', 'wild', 'cold', 'hot',
    // magic
    'transform', 'sleep', 'love', 'curse', 'grow', 'shrink', 'wish', 'fire', 'ice', 'wake', 'luck',
    // anything
    'stone', 'cursed', 'enchanted', 'greedy', 'kind', 'vain',
    // the Starlight Voyages
    'robot', 'alien', 'tech', 'space',
    // Moonlit Monsters
    'monster', 'undead', 'spooky',
    // Pirate Tides
    'pirate', 'vessel',
    // the Multiverse
    'portal', 'hybrid',
];

const GENRE = { kingdom: 'fable', stars: 'scifi', monsters: 'moonlit', pirates: 'nautical', multiverse: 'multi' };
const tagged = (book, list) => list.map((e) => ({ ...e, book, tags: [...e.tags, GENRE[book]] }));

export const ELEMENTS = [
    ...tagged('kingdom', KINGDOM),
    ...tagged('stars', STARS),
    ...tagged('monsters', MONSTERS),
    ...tagged('pirates', PIRATES),
    ...tagged('multiverse', MULTI),
];

export const BY_ID = Object.fromEntries(ELEMENTS.map((e) => [e.id, e]));

/** Does element e have tag t? `being` covers people and beasts. */
export function hasTag(e, t) {
    if (!e) return false;
    if (t === 'being') return e.tags[0] === 'person' || e.tags[0] === 'beast';
    return e.tags.includes(t);
}

export const kindOf = (e) => e.tags[0];
