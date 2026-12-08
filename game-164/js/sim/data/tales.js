// StoryCrafter — every tale and every place, from every book on the library shelf. Pure data.
//
// Each book's tales and places are in its own file (tales-kingdom.js, tales-stars.js, ...); books.js lists the books.
// A tale's beats are told in order; in each beat the first variant whose `if` holds is told (see ../story.js for the
// condition language). A variant can `set` flags, choose the `end`ing, `make` (craft) Elements and `morph` a slot.
//
// Quests: `main` quests restore a spark of their book's magic; the rest are secret endings that give stickers. A
// book's `win` quest finishes the book. `give` lists Elements, `pages` the tales the quest adds to the book. Arriving
// somewhere gives its `gifts` and adds its tales (Thimblewick's tales come one at a time from quests instead, as a
// tutorial). A tale with `free: true` is a free-play page with no main quest.

import { BOOKS } from './books.js';
import * as kingdom from './tales-kingdom.js';
import * as stars from './tales-stars.js';
import * as monsters from './tales-monsters.js';
import * as pirates from './tales-pirates.js';
import * as multiverse from './tales-multiverse.js';

const FILES = { kingdom, stars, monsters, pirates, multiverse };

export const VILLAGES = BOOKS.flatMap((b) => FILES[b.id].VILLAGES.map((v) => ({ ...v, book: b.id })));
export const VILLAGE_BY_ID = Object.fromEntries(VILLAGES.map((v) => [v.id, v]));
export const TALES = BOOKS.flatMap((b) => FILES[b.id].TALES.map((t) => ({ ...t, book: VILLAGE_BY_ID[t.village].book })));
export const TALE_BY_ID = Object.fromEntries(TALES.map((t) => [t.id, t]));

export const START = {
    found: ['prince', 'princess', 'knave', 'villain', 'horse', 'villager', 'wolf', 'transformation'],
    pages: ['wedding'],
};

export const QUESTS = TALES.flatMap((t) => t.quests.map((q) => ({ ...q, tale: t.id, book: t.book })));
export const QUEST_BY_ID = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
/** Main quests (sparks) in a book, not counting its winning tale; with no book, in the whole library. */
export const mainCount = (book) => QUESTS.filter((q) => q.main && !q.win && (!book || q.book === book)).length;
export const MAIN_COUNT = mainCount();
