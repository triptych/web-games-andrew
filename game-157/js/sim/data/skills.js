// Every skill in the game, Corwen's spellbook and its memories, and the four relics.
// Pure data. Kinds: weapons blade spear bow staff dagger; elements fire frost storm light shadow earth tide.
//
// A skill: { name, kind, target: 'foe' | 'foes' | 'ally' | 'allies' | 'self' | 'fallen', power, hits, mp,
//            heal (fraction of the caster's mag), buff, text }
// `power` multiplies the attacker's atk (weapon kinds) or mag (elements). `heal` is mag × heal.

export const WEAPONS = ['blade', 'spear', 'bow', 'staff', 'dagger'];
export const ELEMENTS = ['fire', 'frost', 'storm', 'light', 'shadow', 'earth', 'tide'];
export const KINDS = [...WEAPONS, ...ELEMENTS];
export const KIND_LABEL = {
    blade: 'Blade', spear: 'Spear', bow: 'Bow', staff: 'Staff', dagger: 'Dagger',
    fire: 'Fire', frost: 'Frost', storm: 'Storm', light: 'Light', shadow: 'Shadow', earth: 'Earth', tide: 'Tide',
};

export const SKILLS = {
    // ------------------------------------------------------------ Corwen's spellbook (the things the curse takes)
    kindle: { name: 'Kindle', kind: 'fire', target: 'foe', power: 1.7, mp: 6, text: 'A coal-red bloom of fire on one foe.' },
    starfall: { name: 'Starfall', kind: 'fire', target: 'foes', power: 1.35, mp: 22, text: 'Burning stars rain on every foe.' },
    rime: { name: 'Rime Lance', kind: 'frost', target: 'foe', power: 1.8, mp: 8, text: 'A spear of blue ice through one foe.' },
    whitesilence: { name: 'White Silence', kind: 'frost', target: 'foes', power: 1.3, mp: 24, text: 'A hush of snow that freezes every foe.' },
    thunderhand: { name: 'Thunderhand', kind: 'storm', target: 'foe', power: 1.05, hits: 2, mp: 9, text: 'Two forks of lightning on one foe.' },
    dawnspear: { name: 'Dawnspear', kind: 'light', target: 'foe', power: 1.9, mp: 10, text: 'A shaft of morning through one foe.' },
    stonewake: { name: 'Stonewake', kind: 'earth', target: 'foes', power: 1.25, mp: 20, text: 'The ground rises under every foe.' },
    undertow: { name: 'Undertow', kind: 'tide', target: 'foe', power: 1.75, mp: 8, text: 'A pull of cold sea on one foe.' },
    nightglass: { name: 'Nightglass', kind: 'shadow', target: 'foe', power: 1.8, mp: 9, text: 'Black glass shatters around one foe.' },
    mend: { name: 'Mend', kind: 'light', target: 'ally', heal: 3.2, mp: 7, text: 'Close one ally\'s wounds.' },
    sanctuary: { name: 'Sanctuary', kind: 'light', target: 'allies', heal: 1.9, mp: 20, text: 'A ring of warm light heals everyone.' },
    veil: { name: 'Aegis Veil', kind: 'light', target: 'allies', buff: { def: 3 }, mp: 14, text: 'The party takes half damage for three turns.' },
    quicken: { name: 'Quicken', kind: 'storm', target: 'ally', buff: { spd: 3, ember: 2 }, mp: 8, text: 'One ally moves first and gains 2 Embers.' },
    unmake: { name: 'Unmake', kind: 'shadow', target: 'foes', power: 2.2, mp: 55, shatter: 2, text: 'The word that ended the war. Strips 2 Shell from every foe.' },

    // ------------------------------------------------------------ Pell (blade)
    cleave: { name: 'Cleave', kind: 'blade', target: 'foe', power: 1.6, mp: 5, text: 'A heavy two-handed cut.' },
    twinstrike: { name: 'Twin Strike', kind: 'blade', target: 'foe', power: 0.75, hits: 2, mp: 6, text: 'Two quick cuts. Good for cracking Shells.' },
    rally: { name: 'Rally', kind: 'blade', target: 'allies', buff: { atk: 3 }, mp: 10, text: 'Everyone hits harder for three turns.' },
    dawnguard: { name: 'Dawnguard', kind: 'light', target: 'allies', buff: { def: 2 }, mp: 12, relic: 'aegis', text: 'Orla\'s shield covers the whole party: half damage for two turns.' },
    sunder: { name: 'Sunder', kind: 'light', stat: 'atk', target: 'foe', power: 2.2, mp: 14, relic: 'aegis', text: 'The Aegis rings like a bell: a blow of light.' },

    // ------------------------------------------------------------ Marisol (spear, tide)
    harpoon: { name: 'Harpoon', kind: 'spear', target: 'foe', power: 1.6, mp: 5, text: 'Thrown iron on a line.' },
    brine: { name: 'Brine Spray', kind: 'tide', target: 'foes', power: 0.9, mp: 10, text: 'A slap of salt water on every foe.' },
    mendnets: { name: 'Mend the Nets', kind: 'tide', target: 'ally', heal: 2.4, mp: 6, text: 'Rough hands, gentle work: heals one ally.' },
    calldeep: { name: 'Call the Deep', kind: 'tide', target: 'foes', power: 1.9, mp: 20, relic: 'conch', text: 'The Conch answers: the sea itself rises on every foe.' },
    shoals: { name: 'Lullaby of the Shoals', kind: 'tide', target: 'allies', heal: 1.5, mp: 14, relic: 'conch', text: 'A fishing song that heals everyone.' },

    // ------------------------------------------------------------ Brother Ilo (staff, light)
    cudgel: { name: 'Cudgel', kind: 'staff', target: 'foe', power: 1.4, mp: 4, text: 'An abbey walking-stick, firmly applied.' },
    balm: { name: 'Balm', kind: 'light', target: 'ally', heal: 3.6, mp: 7, text: 'Heals one ally a great deal.' },
    psalm: { name: 'Psalm', kind: 'light', target: 'allies', heal: 1.7, mp: 14, text: 'A half-remembered psalm heals everyone.' },
    kindlylight: { name: 'Kindly Light', kind: 'light', target: 'foe', power: 1.6, mp: 8, text: 'Light that does not burn, only reminds.' },
    mercies: { name: 'Small Mercies', kind: 'light', target: 'fallen', heal: 2.2, mp: 22, relic: 'lantern', text: 'The Lantern raises every fallen ally and heals the rest.' },

    // ------------------------------------------------------------ Kestrel (bow, dagger, shadow)
    twinshot: { name: 'Twin Shot', kind: 'bow', target: 'foe', power: 0.8, hits: 2, mp: 5, text: 'Two arrows, one breath.' },
    hamstring: { name: 'Hamstring', kind: 'dagger', target: 'foe', power: 1.3, mp: 6, debuff: { spd: 3 }, text: 'A low cut. The foe acts last for three turns.' },
    shadowshot: { name: 'Shadow Arrow', kind: 'shadow', stat: 'atk', target: 'foe', power: 1.6, mp: 9, text: 'An arrow fletched with dark.' },
    smoke: { name: 'Smoke', kind: 'dagger', target: 'allies', buff: { evade: 2 }, mp: 10, text: 'Foes miss half their attacks for two turns.' },
    unbound: { name: 'Unbound', kind: 'bow', target: 'foe', power: 0.75, hits: 4, mp: 16, relic: 'ring', text: 'Free at last: four arrows faster than the eye.' },

    // ------------------------------------------------------------ the last thing Corwen can do
    letgo: { name: 'Let Go', kind: 'light', target: 'foes', power: 0, mp: 0, letgo: true, text: 'Give up something you still hold. It breaks every Shell.' },
};

/** Corwen's spellbook in the order it is shown. */
export const SPELLBOOK = ['kindle', 'starfall', 'rime', 'whitesilence', 'thunderhand', 'dawnspear', 'stonewake',
    'undertow', 'nightglass', 'mend', 'sanctuary', 'veil', 'quicken', 'unmake'];

/**
 * The relics Corwen carries out of the war. Held, each lends him a power; given to its keeper (a companion who has
 * joined), the keeper learns the skills marked with that relic and their story can close.
 */
export const RELICS = {
    aegis: {
        name: 'Dawnward Aegis', keeper: 'pell', icon: 'shield',
        held: 'While Corwen holds it the party takes 15% less damage.',
        given: 'Pell learns Dawnguard and Sunder. His blade carries Light.',
        art: 'a round bronze knight\'s shield with a rising sun boss, dented and scorched',
    },
    conch: {
        name: 'Tidecaller Conch', keeper: 'marisol', icon: 'conch',
        held: 'While Corwen holds it he regains 6 MP every turn.',
        given: 'Marisol learns Call the Deep and Lullaby of the Shoals.',
        art: 'a pearly spiral sea conch bound with silver wire and a blue tassel',
    },
    lantern: {
        name: 'Lantern of Small Mercies', keeper: 'ilo', icon: 'lantern',
        held: 'While Corwen holds it the party heals 4% of its health every turn.',
        given: 'Ilo learns Small Mercies, which raises the fallen.',
        art: 'a small brass abbey lantern with a warm candle flame and a pilgrim\'s shell on the handle',
    },
    ring: {
        name: 'Ring of Unbinding', keeper: 'kestrel', icon: 'ring',
        held: 'While Corwen holds it his spells strike 25% harder.',
        given: 'Kestrel\'s oath-brand breaks: she learns Unbound and moves faster.',
        art: 'a plain iron ring with a single pale moonstone and a broken chain engraved around it',
    },
    staff: {
        name: 'Starwood Staff', keeper: null, icon: 'staff',
        held: 'Corwen\'s spells strike 20% harder and cost 20% less MP.',
        given: 'Laid down. There is no one it belongs to now.',
        art: 'a tall gnarled pale wooden wizard staff with a small star caught in its crook',
    },
};
export const RELIC_ORDER = ['aegis', 'conch', 'lantern', 'ring', 'staff'];

/**
 * What the curse takes with each thing: Corwen remembers it once, clearly, and then the magic and the memory go
 * together. Shown on the Ebb screen when the player chooses.
 */
export const MEMORIES = {
    kindle: 'He was seven. His mother cupped his hands around the kitchen hearth and said, "Ask it nicely." The first flame he ever called was the size of a wren, and it sat in his palm and did not burn. She laughed so hard she had to sit down.',
    starfall: 'The siege of Varrow Ford. He called the stars down and a hundred Hollow thralls went still, and when the smoke cleared the soldiers cheered his name and he went behind a wall and was sick.',
    rime: 'Winter at the observatory. Wennick taught him frost by making ice for their tea, because the well was frozen and the old man refused to waste good firewood on "a lesson".',
    whitesilence: 'He learned it alone, in the year after Wennick died, on the night he could not stop shaking. Snow is very quiet. He had needed something to be quiet.',
    thunderhand: 'Showing off for the village girls at Hob\'s Fair, age fifteen. He set the maypole on fire. Nobody remembered the lightning; everybody remembered the maypole.',
    dawnspear: 'The morning the Free Companies broke the siege of Aldermoor, the sun came up behind him, and for once he did not feel like a weapon. He felt like a window.',
    stonewake: 'Wennick\'s garden. "Earth is the patient one, lad. Ask it to move and it thinks about it for a hundred years. Ask it to hold you up and it already has."',
    undertow: 'A river he cannot name, a boy he could not reach in time. He learned to call water the day after, so that it would never happen again. It happened again anyway, but less.',
    nightglass: 'Vaskhar taught him this one. They were nineteen, on the observatory roof, passing a stolen bottle of plum wine. "Shadow is only light that\'s tired," Vaskhar said. Corwen had thought that was beautiful.',
    mend: 'Dame Orla\'s arm, the first winter of the war. His hands shook so much she had to hold his wrist steady while he healed her. "There," she said. "Now we\'re even."',
    sanctuary: 'A cellar in Brightwater full of children, and the Hollow host above them, and the light he held around them for eleven hours. He has never been so tired or so sure.',
    veil: 'He wove it for the Free Companies, every one of them, by name. Four hundred and twelve names. He said them every night for nine years. He is not sure how many he can still say.',
    quicken: 'A footrace with his little sister Bel, who always won. He cheated, once, with this spell. She knew immediately, and never let him forget it, and he would give anything to hear her bring it up again.',
    unmake: 'The word that ended Vaskhar. He found it at the bottom of himself, where Wennick said the worst and truest words are kept. Letting go of it is the first thing in forty years that feels like rest.',
    aegis: 'Orla stepped in front of him at the throne-room door. The shield caught the Hollow King\'s first blow and Orla caught the second. He picked the shield up because his hands needed something to do.',
    conch: 'A gift from a sea-witch in the war, for a favour he no longer remembers doing. "When you\'re done," she told him, "give it to someone who\'s going home."',
    lantern: 'He borrowed it from the Abbey of St. Wend thirty years ago, "for the war". The abbot made him sign for it. He still has the receipt somewhere.',
    ring: 'He took it from the Hollow King\'s own hand. It was the only thing in that throne room that was not grey. Vaskhar had worn it since they were students; Corwen gave it to him.',
    staff: 'Wennick cut it from the starwood tree on the night Corwen passed his trials. "It will be too tall for you for about ten years," the old man said, "and then, one day, it won\'t."',
};
