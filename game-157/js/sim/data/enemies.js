// The Hollowed: creatures and people the Hollow King drained of colour. Beaten, they are not killed but restored,
// and the view shows the colour flowing back. Stats are relative (1 = an ordinary foe of the chapter's tier) and
// scaled by TIERS[chapter]. Weaknesses are hidden until a hit of that kind lands.

/** Per chapter: what an ordinary foe has. */
export const TIERS = [
    { hp: 330, atk: 40, mag: 40, def: 30, mdef: 30, spd: 10 },   // 0 the Citadel
    { hp: 440, atk: 52, mag: 50, def: 28, mdef: 28, spd: 10 },   // 1 Ashen Marches
    { hp: 520, atk: 60, mag: 58, def: 30, mdef: 30, spd: 11 },   // 2 the Long River
    { hp: 600, atk: 68, mag: 66, def: 32, mdef: 32, spd: 11 },   // 3 Greyfen
    { hp: 660, atk: 74, mag: 72, def: 34, mdef: 34, spd: 12 },   // 4 Thornwood
    { hp: 720, atk: 80, mag: 78, def: 36, mdef: 36, spd: 12 },   // 5 Skyreach
    { hp: 780, atk: 84, mag: 82, def: 38, mdef: 38, spd: 13 },   // 6 Lantern Coast
    { hp: 860, atk: 90, mag: 88, def: 40, mdef: 40, spd: 13 },   // 7 Saltmere
];

/**
 * Enemy actions. { name, target: 'one'|'all', stat: 'atk'|'mag', power, kind, hits, drain, charge, buff }
 * `charge` spends the turn winding up (telegraphed) and the next attack hits `charge` times as hard.
 */
export const FOE_SKILLS = {
    strike: { name: 'Strike', target: 'one', stat: 'atk', power: 1.0 },
    maul: { name: 'Maul', target: 'one', stat: 'atk', power: 1.45 },
    sweep: { name: 'Sweep', target: 'all', stat: 'atk', power: 0.7 },
    bolt: { name: 'Hollow Bolt', target: 'one', stat: 'mag', power: 1.2 },
    wave: { name: 'Grey Wave', target: 'all', stat: 'mag', power: 0.75 },
    drain: { name: 'Drain Colour', target: 'one', stat: 'mag', power: 1.0, drain: 0.6 },
    windup: { name: 'Gathering...', target: 'self', charge: 2.6 },
    harden: { name: 'Harden', target: 'self', buff: { def: 2 } },
    // bosses
    crown: { name: 'Crown of Ash', target: 'all', stat: 'mag', power: 1.0 },
    toll: { name: 'Toll of Despair', target: 'all', stat: 'mag', power: 0.9, drainMp: 8 },
    hunt: { name: 'Hound\'s Volley', target: 'one', stat: 'atk', power: 0.65, hits: 3 },
    avalanche: { name: 'Avalanche', target: 'all', stat: 'atk', power: 1.05 },
    greytide: { name: 'The Grey Tide', target: 'all', stat: 'mag', power: 1.1 },
    unbecome: { name: 'Unbecoming', target: 'one', stat: 'mag', power: 1.6 },
};

export const FOES = {
    // ---------------------------------------------------------------- 0 the Citadel
    thrall: {
        name: 'Hollow Thrall', model: 'thrall', hp: 1, atk: 1, mag: 0.6, def: 1.2, mdef: 0.9, spd: 1, shell: 3,
        weak: ['spear', 'light', 'storm'], skills: { strike: 3, maul: 1 }, grat: 2,
        restored: 'A conscript from Varrow Ford, grey dust falling from his hair. He sits down hard and starts to cry, and then to laugh.',
        art: 'a hollow armoured foot soldier, grey ashen plate armour with a cracked helmet, a notched spear',
    },
    vaskhar: {
        name: 'Vaskhar, the Hollow King', model: 'vaskhar', boss: true, scale: 1.5, hp: 9, atk: 1.3, mag: 1.5, def: 1.3, mdef: 1.4, spd: 1.2, shell: 8,
        weak: ['light', 'fire', 'storm'], skills: { crown: 2, bolt: 2, drain: 1, windup: 2 }, grat: 0,
        restored: 'The grey goes out of him like a held breath. For a moment he is only a tired man of sixty, and he looks at Corwen as if from very far away.',
        art: 'a tall gaunt sorcerer king in tattered ash-grey robes, a crown of black thorns, a hollow mask-like face, ragged cape',
    },
    // ---------------------------------------------------------------- 1 Ashen Marches
    cinderhound: {
        name: 'Cinder Hound', model: 'hound', tint: 0xff7a3a, hp: 0.85, atk: 1.05, mag: 0.7, def: 0.9, mdef: 0.9, spd: 1.3, shell: 3,
        weak: ['frost', 'tide', 'spear'], skills: { strike: 2, maul: 1 }, grat: 2,
        restored: 'A farm dog again: brindled, soot-faced, tail going. It trots off toward Emberwick as if it is late for something.',
        art: 'a lean farm hound',
    },
    ashcrow: {
        name: 'Ash Crow', model: 'bird', hp: 0.6, atk: 0.9, mag: 0.8, def: 0.7, mdef: 0.8, spd: 1.6, shell: 2,
        weak: ['bow', 'storm', 'frost'], skills: { strike: 2, sweep: 1 }, grat: 1,
        restored: 'Glossy black feathers under the ash. It caws once, offended, and flies off.',
        art: 'a big crow',
    },
    scarecrow: {
        name: 'Hollow Scarecrow', model: 'scarecrow', hp: 1.1, atk: 0.9, mag: 1.0, def: 1.0, mdef: 0.8, spd: 0.8, shell: 4,
        weak: ['fire', 'blade', 'dagger'], skills: { strike: 1, bolt: 2, drain: 1 }, grat: 2,
        restored: 'Just straw and a farmer\'s old coat again. Someone had sewn a smile on its sack face, long ago, very carefully.',
        art: 'a scarecrow',
    },
    ashenbull: {
        name: 'Old Clover, the Ashen Bull', model: 'bull', boss: true, scale: 1.35, hp: 5.5, atk: 1.35, mag: 0.8, def: 1.2, mdef: 1.0, spd: 0.9, shell: 6,
        weak: ['frost', 'tide', 'spear'], skills: { maul: 2, sweep: 2, windup: 2, harden: 1 }, grat: 8,
        restored: 'Old Clover blinks, snorts, and lowers her enormous head to be scratched. A little girl runs out of Emberwick screaming her name.',
        art: 'a huge shaggy aurochs bull',
    },
    // ---------------------------------------------------------------- 2 the Long River
    mudmaw: {
        name: 'Mudmaw Toad', model: 'toad', tint: 0x8a7a40, hp: 1.15, atk: 1.0, mag: 0.8, def: 1.1, mdef: 0.8, spd: 0.8, shell: 4,
        weak: ['storm', 'blade', 'fire'], skills: { strike: 2, maul: 1, harden: 1 }, grat: 2,
        restored: 'A fat green toad the size of a barrel, very surprised to be green. It sits in the reeds and sings one low note.',
        art: 'a giant toad',
    },
    reedwraith: {
        name: 'Reed Wraith', model: 'wraith', tint: 0x9ac0a0, hp: 0.8, atk: 0.7, mag: 1.15, def: 0.7, mdef: 1.2, spd: 1.1, shell: 3,
        weak: ['fire', 'light', 'staff'], skills: { bolt: 2, drain: 2, wave: 1 }, grat: 2,
        restored: 'A boatwoman\'s ghost, faded and smiling. She points downriver, toward the sea, and is gone.',
        art: 'a wraith',
    },
    silteel: {
        name: 'Silt Eel', model: 'eel', hp: 0.9, atk: 1.1, mag: 0.8, def: 0.9, mdef: 0.9, spd: 1.3, shell: 3,
        weak: ['storm', 'spear', 'earth'], skills: { strike: 2, maul: 1 }, grat: 2,
        restored: 'Silver and slick, it whips back into the clear water with a slap like applause.',
        art: 'an eel',
    },
    gubb: {
        name: 'Gubb, Keeper of the Lock', model: 'troll', boss: true, scale: 1.3, hp: 6, atk: 1.4, mag: 0.9, def: 1.4, mdef: 1.0, spd: 0.8, shell: 7,
        weak: ['storm', 'staff', 'light'], skills: { maul: 2, sweep: 2, windup: 2, harden: 1 }, grat: 9,
        restored: 'The river troll Gubb, mossy and enormous, sits down in the lock with a splash. "Oh," he says. "Oh, I was being awful, wasn\'t I. Who wants a ride?"',
        art: 'a troll',
    },
    // ---------------------------------------------------------------- 3 Greyfen
    boglight: {
        name: 'Bog Light', model: 'wisp', tint: 0x9fffb0, hp: 0.65, atk: 0.6, mag: 1.2, def: 0.6, mdef: 1.4, spd: 1.5, shell: 2,
        weak: ['tide', 'dagger', 'earth'], skills: { bolt: 2, drain: 2 }, grat: 1,
        restored: 'A will-o\'-the-wisp, gold now instead of green. It bobs once, politely, and goes to light someone\'s way home.',
        art: 'a wisp',
    },
    drownedmonk: {
        name: 'Drowned Brother', model: 'wraith', tint: 0x7a8aa0, hp: 1.0, atk: 0.8, mag: 1.15, def: 0.9, mdef: 1.2, spd: 0.9, shell: 4,
        weak: ['light', 'fire', 'staff'], skills: { bolt: 2, wave: 1, drain: 1 }, grat: 3,
        restored: 'A young monk, water streaming from his habit. He makes the sign of St. Wend over Ilo, smiles, and fades like breath on glass.',
        art: 'a ghost',
    },
    fentoad: {
        name: 'Fen Toad', model: 'toad', tint: 0x5a8a70, hp: 1.1, atk: 1.05, mag: 0.8, def: 1.1, mdef: 0.9, spd: 0.8, shell: 4,
        weak: ['storm', 'blade', 'fire'], skills: { strike: 2, maul: 1, harden: 1 }, grat: 2,
        restored: 'It croaks, hugely, and the whole fen croaks back.',
        art: 'a toad',
    },
    drownedbell: {
        name: 'The Drowned Bell', model: 'bell', boss: true, scale: 1.4, hp: 6.2, atk: 0.9, mag: 1.4, def: 1.6, mdef: 1.2, spd: 0.85, shell: 8,
        weak: ['earth', 'storm', 'staff'], skills: { toll: 2, bolt: 2, wave: 1, harden: 1 }, grat: 10,
        restored: 'The great bell of St. Wend rings once, clear and true, and every bird in Greyfen rises at once.',
        art: 'a bell',
    },
    // ---------------------------------------------------------------- 4 Thornwood
    briarwolf: {
        name: 'Briar Wolf', model: 'hound', tint: 0x5a7a3a, hp: 0.9, atk: 1.15, mag: 0.7, def: 0.9, mdef: 0.9, spd: 1.35, shell: 3,
        weak: ['fire', 'blade', 'light'], skills: { strike: 2, maul: 1 }, grat: 2,
        restored: 'A grey wolf with thorns falling out of its pelt. It licks its paw, looks at Kestrel a long moment, and lopes off.',
        art: 'a wolf',
    },
    thornstag: {
        name: 'Thorn Stag', model: 'stag', hp: 1.25, atk: 1.15, mag: 0.8, def: 1.1, mdef: 1.0, spd: 1.0, shell: 4,
        weak: ['fire', 'dagger', 'frost'], skills: { maul: 2, sweep: 1, windup: 1 }, grat: 3,
        restored: 'A red stag, crowned with new green leaves instead of thorns. It bows its head and walks into the trees like a king going home.',
        art: 'a stag',
    },
    shademoth: {
        name: 'Shade Moth', model: 'moth', hp: 0.7, atk: 0.7, mag: 1.2, def: 0.6, mdef: 1.3, spd: 1.55, shell: 2,
        weak: ['light', 'bow', 'fire'], skills: { bolt: 1, drain: 2, wave: 1 }, grat: 1,
        restored: 'Its wings are luna-green and dusted with silver. It lands, for one second, on Corwen\'s hand.',
        art: 'a moth',
    },
    kestrelboss: {
        name: 'Kestrel, the King\'s Hound', model: 'kestrel', boss: true, scale: 1.0, hp: 5, atk: 1.5, mag: 1.0, def: 1.0, mdef: 1.0, spd: 1.7, shell: 6,
        weak: ['light', 'staff', 'tide'], skills: { hunt: 3, strike: 1, windup: 2 }, grat: 6,
        restored: 'Her bow drops. The brand on her wrist flares violet and she screams through her teeth, and does not get up, and does not let them come near her.',
        art: 'kestrel',
    },
    // ---------------------------------------------------------------- 5 Skyreach Pass
    frostram: {
        name: 'Frost Aurochs', model: 'bull', tint: 0xbfe0ff, scale: 0.85, hp: 1.2, atk: 1.15, mag: 0.8, def: 1.2, mdef: 0.9, spd: 0.9, shell: 4,
        weak: ['fire', 'earth', 'spear'], skills: { maul: 2, sweep: 1, windup: 1 }, grat: 3,
        restored: 'A shaggy white aurochs with frost in its eyelashes. It breathes on Corwen\'s hands to warm them.',
        art: 'aurochs',
    },
    snowwraith: {
        name: 'Snow Wraith', model: 'wraith', tint: 0xe0f0ff, hp: 0.85, atk: 0.7, mag: 1.2, def: 0.7, mdef: 1.2, spd: 1.2, shell: 3,
        weak: ['fire', 'light', 'shadow'], skills: { bolt: 2, wave: 2, drain: 1 }, grat: 2,
        restored: 'A climber lost on the pass long ago. She stamps her feet, laughs, and points the way to the observatory.',
        art: 'a wraith',
    },
    icegolem: {
        name: 'Ice Golem', model: 'golem', tint: 0xa8d8ff, hp: 1.5, atk: 1.25, mag: 0.6, def: 1.6, mdef: 0.8, spd: 0.65, shell: 5,
        weak: ['fire', 'earth', 'staff'], skills: { maul: 2, harden: 1, windup: 1 }, grat: 3,
        restored: 'It is only the mountain again: a cairn of blue ice that the sun makes sparkle.',
        art: 'a golem',
    },
    whitewyrm: {
        name: 'Halvard, the White Wyrm', model: 'wyrm', boss: true, scale: 1.5, hp: 6.5, atk: 1.35, mag: 1.3, def: 1.3, mdef: 1.2, spd: 1.0, shell: 8,
        weak: ['fire', 'earth', 'bow'], skills: { avalanche: 2, bolt: 1, maul: 2, windup: 2 }, grat: 10,
        restored: 'Halvard, Wennick\'s old wyrm, shakes the grey off like snow and puts his great head in Corwen\'s lap. He still smells of apples.',
        art: 'a wyrm',
    },
    // ---------------------------------------------------------------- 6 Lantern Coast
    brinecrab: {
        name: 'Brine Crab', model: 'crab', hp: 1.3, atk: 1.15, mag: 0.7, def: 1.6, mdef: 0.9, spd: 0.8, shell: 5,
        weak: ['storm', 'staff', 'earth'], skills: { strike: 2, maul: 1, harden: 1 }, grat: 3,
        restored: 'Red as a sunset, it clacks its claws at the party in what might be thanks and scuttles into the surf.',
        art: 'a crab',
    },
    gullharpy: {
        name: 'Gull Harpy', model: 'bird', tint: 0xeeeeee, scale: 1.2, hp: 0.8, atk: 1.05, mag: 0.9, def: 0.8, mdef: 0.9, spd: 1.6, shell: 3,
        weak: ['bow', 'storm', 'shadow'], skills: { strike: 2, sweep: 1 }, grat: 2,
        restored: 'A huge herring gull, furious and white. It immediately tries to steal Marisol\'s lunch.',
        art: 'a gull',
    },
    drownedsailor: {
        name: 'Drowned Sailor', model: 'thrall', tint: 0x6aa0b0, hp: 1.05, atk: 1.05, mag: 1.0, def: 1.0, mdef: 1.0, spd: 1.0, shell: 4,
        weak: ['light', 'storm', 'spear'], skills: { strike: 2, bolt: 1, drain: 1 }, grat: 3,
        restored: 'A Gullhaven fisherman, years lost. He looks out to sea, and then at Marisol, and says, "Tell Tobin\'s widow he went down singing." Marisol says, "She knows."',
        art: 'a sailor',
    },
    greytide: {
        name: 'The Grey Tide', model: 'leviathan', boss: true, scale: 1.6, hp: 7, atk: 1.2, mag: 1.45, def: 1.3, mdef: 1.3, spd: 0.95, shell: 9,
        weak: ['storm', 'light', 'tide'], skills: { greytide: 2, drain: 1, bolt: 1, windup: 1 }, grat: 12,
        restored: 'The leviathan rolls over in the bay, and the grey runs off her like rain, and the sea behind her is suddenly, impossibly blue.',
        art: 'a sea serpent',
    },
    // ---------------------------------------------------------------- 7 Saltmere
    hollowguard: {
        name: 'Hollow Watchman', model: 'thrall', tint: 0x8a8070, hp: 1.1, atk: 1.1, mag: 0.9, def: 1.1, mdef: 1.0, spd: 1.0, shell: 4,
        weak: ['light', 'blade', 'tide'], skills: { strike: 2, maul: 1, bolt: 1 }, grat: 3,
        restored: 'Saltmere\'s night watchman, lantern still in his hand. "Evening," he says, mild as milk. "You\'ll be wanting the inn."',
        art: 'a watchman',
    },
    echo: {
        name: 'The Echo of Vaskhar', model: 'vaskhar', boss: true, final: true, scale: 1.7, hp: 9.5, atk: 1.2, mag: 1.35, def: 1.3, mdef: 1.3, spd: 1.1, shell: 12,
        weak: ['light', 'tide', 'blade', 'spear', 'bow', 'staff'], skills: { unbecome: 2, crown: 2, drain: 1, windup: 2 }, grat: 0,
        restored: 'The Echo looks at Corwen with Vaskhar\'s young face, the one from the observatory roof. "Oh," it says. "You let go. I never could." And it is wind, and then it is nothing at all.',
        art: 'vaskhar',
    },
};

/** Encounters: which foes, by node. Bosses come with escorts where the story wants them. */
export const ENCOUNTERS = {
    vaskhar: ['vaskhar'],
    gate: ['thrall', 'thrall', 'thrall'],
    charredroad: ['cinderhound', 'cinderhound'],
    scarecrows: ['scarecrow', 'scarecrow', 'ashcrow'],
    rookery: ['ashcrow', 'ashcrow', 'ashcrow', 'cinderhound'],
    clover: ['ashenbull'],
    reedbank: ['reedwraith', 'mudmaw'],
    shallows: ['silteel', 'silteel', 'reedwraith'],
    millpond: ['mudmaw', 'silteel', 'mudmaw'],
    gubb: ['gubb', 'silteel'],
    causeway: ['boglight', 'fentoad', 'boglight'],
    boglights: ['boglight', 'boglight', 'boglight', 'drownedmonk'],
    cloister: ['drownedmonk', 'drownedmonk'],
    bell: ['drownedbell', 'drownedmonk'],
    briar: ['briarwolf', 'briarwolf', 'shademoth'],
    mothglade: ['shademoth', 'shademoth', 'thornstag'],
    hound: ['kestrelboss', 'briarwolf', 'briarwolf'],
    hollowoak: ['thornstag', 'briarwolf', 'shademoth'],
    switchbacks: ['frostram', 'snowwraith'],
    icecaves: ['icegolem', 'snowwraith', 'snowwraith'],
    wyrm: ['whitewyrm'],
    cliffroad: ['gullharpy', 'gullharpy', 'brinecrab'],
    tidepools: ['brinecrab', 'brinecrab', 'drownedsailor'],
    greytide: ['greytide', 'drownedsailor'],
    harbour: ['hollowguard', 'hollowguard', 'gullharpy'],
    echo: ['echo'],
};
