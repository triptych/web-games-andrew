// Broadside Bay — the crew you can hire. Ships sail on water; land crew walk (or roll) on sand.
// Numbers are per level 1. `art` is the fal prompt for the sprite (see dev/art/README.md).
//
// range, splash in tiles; rate = shots a second; move = tiles a second; cost in doubloons.

export const CREW = {
    sloop: {
        name: 'Sloop', kind: 'ship', cost: 60, hp: 60, dmg: 8, rate: 1.1, range: 2.6, move: 1.6, proj: 'ball',
        blurb: 'Quick little sloop with twin swivel guns. Cheap, nimble, never stops firing.',
        art: 'a small cheerful pirate sloop with one mast, a patched white sail, a red hull stripe and two little brass swivel cannons, seen from a high three-quarter angle above the water line, sitting on a tiny splash of water',
    },
    brig: {
        name: 'Brigantine', kind: 'ship', cost: 110, hp: 110, dmg: 14, rate: 0.6, range: 3.0, move: 1.2, proj: 'ball', targets: 2,
        blurb: 'Two masts and a broadside: fires at two foes at once.',
        art: 'a sturdy two-masted pirate brigantine with blue and cream striped sails, a row of black cannon ports along its side, seen from a high three-quarter angle, sitting on a small splash of water',
    },
    galleon: {
        name: 'Galleon', kind: 'ship', cost: 190, hp: 200, dmg: 30, rate: 0.35, range: 3.4, move: 0.8, proj: 'big', splash: 1.0,
        blurb: 'A floating fortress. Slow, tough, and its cannonballs blow holes in crowds.',
        art: 'a huge three-masted pirate galleon with a tall carved stern castle, gold trim, crimson sails with a skull emblem and two decks of cannons, seen from a high three-quarter angle, sitting on a small splash of water',
    },
    ketch: {
        name: 'Bomb Ketch', kind: 'ship', cost: 150, hp: 80, dmg: 24, rate: 0.3, range: 4.6, minRange: 1.4, move: 1.0, proj: 'mortar', splash: 1.3,
        blurb: 'A stubby mortar boat that lobs bombs a long way. Can\'t hit what\'s right next to it.',
        art: 'a stubby round-bellied pirate bomb ketch with a single short mast and a huge fat black mortar cannon pointing up at the sky from its deck, fuse smoke curling, seen from a high three-quarter angle, sitting on a small splash of water',
    },
    gunner: {
        name: 'Musketeer', kind: 'land', walk: 'walk', cost: 50, hp: 50, dmg: 6, rate: 1.6, range: 2.4, move: 2.2, proj: 'shot', crit: 0.15,
        blurb: 'A sharp-eyed sailor with a long musket. Fast shots, the odd lucky crit.',
        art: 'a grinning young pirate sharpshooter in a blue coat and tricorn hat with a feather, aiming a long flintlock musket, standing full body, one bare foot on a little sand mound',
    },
    cannon: {
        name: 'Rolling Cannon', kind: 'land', walk: 'roll', cost: 120, hp: 90, dmg: 22, rate: 0.45, range: 3.0, move: 1.0, proj: 'ball', splash: 0.9,
        blurb: 'A big bronze cannon on wooden wheels, pushed along the beach by a burly gunner.',
        art: 'a big shiny bronze cannon on a wooden carriage with large wooden wheels, pushed by a burly bald pirate gunner with a striped shirt and a bandana, full body',
    },
    harpoon: {
        name: 'Harpooner', kind: 'land', walk: 'walk', cost: 80, hp: 70, dmg: 10, rate: 0.8, range: 2.6, move: 2.0, proj: 'harpoon', slow: 0.4, beastBonus: 2,
        blurb: 'Hurls roped harpoons that slow anything they hit. Double damage to sea beasts.',
        art: 'a tall weathered whaler pirate woman in an oilskin coat and a knitted cap, holding a big barbed harpoon with a coil of rope over her shoulder, ready to throw, full body',
    },
    bard: {
        name: 'Shanty Singer', kind: 'land', walk: 'walk', cost: 90, hp: 60, dmg: 3, rate: 1.0, range: 2.2, move: 2.0, proj: 'bottle', aura: 0.25,
        blurb: 'Sings sea shanties: crew nearby fire 25% faster and can\'t be charmed by sirens.',
        art: 'a jolly round pirate musician with a big ginger beard and a green waistcoat, playing a squeezebox accordion and singing with his mouth wide open, little music notes around him, full body',
    },
};

export const CREW_IDS = Object.keys(CREW);
export const SHIP_IDS = CREW_IDS.filter((id) => CREW[id].kind === 'ship');
export const LAND_IDS = CREW_IDS.filter((id) => CREW[id].kind === 'land');

// Seeded names for crew members: every hire is a character.
export const FIRST = ['Salty', 'One-Eyed', 'Lucky', 'Mad', 'Peg-Leg', 'Calico', 'Bonnie', 'Black', 'Red', 'Old', 'Jolly', 'Barnacle', 'Squiffy', 'Gentle', 'Iron', 'Patchy', 'Stormy', 'Tiny'];
export const LAST = ['Meg', 'Jack', 'Annie', 'Bart', 'Nell', 'Finn', 'Rosie', 'Hob', 'Tess', 'Silas', 'Molly', 'Ned', 'Wren', 'Gus', 'Ivy', 'Rook', 'Dot', 'Bram'];
export const SHIP_NAMES = ['Gull', 'Sea Biscuit', 'Saucy Kate', 'Rum Runner', 'Merry Widow', 'Dauntless', 'Kingfisher', 'Thunderpants', 'Lady Luck', 'Wavecutter', 'Old Ironsides', 'Plucky Puffin', 'Bilge Rat', 'Morning Star'];
