// SAGEBOUND — classes and their skill trees. Pure data.
//
// A hero has a MAIN class and (from main class level 10) a SUB class. Every class keeps its own level and its own
// skill points (one per class level). Stats grow from the main class at its level plus half of the sub class's
// growth at the sub's level. Actives from the main and sub trees can be used in battle; passives from EVERY tree
// the hero has learned stay on, whichever class they wear (so training other classes always pays).
//
// A tree has three branches of four tiers (advanced classes three tiers). A node costs its tier in skill points and
// needs the node above it in its branch and a class level of TIER_LV[tier].

export const TIER_LV = [0, 1, 8, 16, 26];
export const TIER_LV_ADV = [0, 1, 10, 22];
export const SUB_UNLOCK = 10;          // main class level that opens the sub-class slot

/** growth per level: hp mp atk def mag res agi luk */
const g = (hp, mp, atk, def, mag, res, agi, luk) => ({ hp, mp, atk, def, mag, res, agi, luk });

const P = (id, name, tier, br, pass, desc) => ({ id, name, tier, br, kind: 'pass', pass, desc });
const S = (id, name, tier, br, ab) => ({ id, name, tier, br, kind: 'act', ab });

export const CLASSES = {
    fighter: {
        name: 'Fighter', icon: '⚔', role: 'Front line, raw damage', color: '#d8553a',
        growth: g(11, 1.2, 2.7, 1.9, 0.6, 1.0, 1.4, 1.0), weapons: ['sword', 'axe', 'spear'], armor: 'heavy',
        desc: 'A sell-sword who hits hard and keeps standing. Strong with any heavy blade.',
        tree: [
            S('f1', 'Power Strike', 1, 0, 'power_strike'), P('f2', 'Toughness', 1, 1, { hp: 0.1 }, '+10% max HP'), S('f3', 'Provoke', 1, 2, 'provoke'),
            S('f4', 'Cleave', 2, 0, 'cleave'), P('f5', 'Weapon Mastery', 2, 1, { atk: 0.1 }, '+10% ATK'), S('f6', 'Second Wind', 2, 2, 'second_wind'),
            S('f7', 'Armor Break', 3, 0, 'armor_break'), P('f8', 'Counter Stance', 3, 1, { counter: 0.2 }, '20% chance to strike back when hit'), S('f9', 'Rally', 3, 2, 'rally'),
            S('f10', 'Titan Blow', 4, 0, 'titan_blow'), P('f11', 'Berserker', 4, 1, { berserker: 0.25 }, '+25% ATK while below half HP'), S('f12', 'Whirlwind', 4, 2, 'whirlwind'),
        ],
    },
    knight: {
        name: 'Knight', icon: '🛡', role: 'Protector, tank', color: '#7ea6d8',
        growth: g(12, 1.5, 2.2, 2.6, 0.7, 1.6, 1.0, 0.9), weapons: ['sword', 'spear', 'mace'], armor: 'heavy',
        desc: 'Sworn to the shield. Takes the blows meant for others.',
        tree: [
            S('k1', 'Shield Bash', 1, 0, 'shield_bash'), P('k2', 'Fortify', 1, 1, { def: 0.15 }, '+15% DEF'), S('k3', 'Guard', 1, 2, 'guard_ally'),
            S('k4', 'Lance Charge', 2, 0, 'lance_charge'), P('k5', 'Iron Will', 2, 1, { res: 0.15 }, '+15% RES'), S('k6', 'Bulwark', 2, 2, 'bulwark'),
            S('k7', 'Piercing Lance', 3, 0, 'piercing_lance'), P('k8', 'Last Stand', 3, 1, { lastStand: 1 }, 'Once a battle, survive a killing blow at 1 HP'), S('k9', 'Rampart', 3, 2, 'rampart'),
            S('k10', 'Dragoon Leap', 4, 0, 'dragoon_leap'), P('k11', 'Aegis', 4, 1, { def: 0.2, res: 0.2 }, '+20% DEF and RES'), S('k12', 'Valor Oath', 4, 2, 'valor_oath'),
        ],
    },
    thief: {
        name: 'Thief', icon: '🗝', role: 'Speed, steals, traps', color: '#58c27a',
        growth: g(8, 1.6, 1.9, 1.3, 0.9, 1.1, 2.4, 2.2), weapons: ['dagger', 'sword', 'bow'], armor: 'light',
        desc: 'Quick fingers, quicker feet. Finds traps before they find you, and steals what monsters carry.',
        tree: [
            S('t1', 'Steal', 1, 0, 'steal'), P('t2', 'Quick Hands', 1, 1, { agi: 0.1 }, '+10% AGI'), P('t3', 'Trap Sense', 1, 2, { detect: 0.35, disarm: 0.6 }, 'Spot hidden traps; disarm them'),
            S('t4', 'Mug', 2, 0, 'mug'), P('t5', 'Lucky Star', 2, 1, { luk: 0.25, drop: 0.15 }, '+25% LUK, more drops'), S('t6', 'Poison Blade', 2, 2, 'poison_blade'),
            S('t7', 'Shadowstep', 3, 0, 'shadowstep'), P('t8', 'Treasure Hunter', 3, 1, { gold: 0.3, drop: 0.2, chestSense: 1 }, '+30% gold, more drops, chests show on the map'), S('t9', 'Smoke Bomb', 3, 2, 'smoke_bomb'),
            S('t10', 'Master Steal', 4, 0, 'master_steal'), P('t11', 'Dual Strike', 4, 1, { dualStrike: 1 }, 'Attack strikes twice'), S('t12', 'Assassinate', 4, 2, 'assassinate'),
        ],
    },
    ranger: {
        name: 'Ranger', icon: '🏹', role: 'Ranged, elemental arrows, scouting', color: '#a6c94a',
        growth: g(9, 1.8, 2.3, 1.4, 1.1, 1.2, 1.9, 1.6), weapons: ['bow', 'dagger', 'spear'], armor: 'light',
        desc: 'Bow and trail-craft. Sees the dungeon\'s monsters coming and puts an arrow where it hurts.',
        tree: [
            S('r1', 'Aimed Shot', 1, 0, 'aimed_shot'), P('r2', 'Scout', 1, 1, { scout: 1, light: 1 }, 'See monsters further off; a wider light'), S('r3', "Hunter's Mark", 1, 2, 'hunters_mark'),
            S('r4', 'Volley', 2, 0, 'volley'), P('r5', 'Keen Eye', 2, 1, { crit: 0.1, detect: 0.15 }, '+10% critical chance; spot traps'), S('r6', 'Flame Arrow', 2, 2, 'flame_arrow'),
            S('r7', 'Pin Down', 3, 0, 'pin_down'), P('r8', 'Survivalist', 3, 1, { survivalist: 0.12 }, 'Heal 12% after each battle'), S('r9', 'Frost Arrow', 3, 2, 'frost_arrow'),
            S('r10', 'Barrage', 4, 0, 'barrage'), P('r11', 'Deadeye', 4, 1, { atk: 0.15, crit: 0.1 }, '+15% ATK, +10% critical'), S('r12', 'Storm Volley', 4, 2, 'storm_volley'),
        ],
    },
    monk: {
        name: 'Monk', icon: '👊', role: 'Fists, self-healing, combos', color: '#e8a440',
        growth: g(11, 1.4, 2.5, 1.6, 0.8, 1.5, 1.9, 1.2), weapons: ['fist', 'staff'], armor: 'light',
        desc: 'Body as weapon. Hits many times, heals itself, and turns a fight with one breath.',
        tree: [
            S('m1', 'Flurry', 1, 0, 'flurry'), P('m2', 'Inner Calm', 1, 1, { mpRegen: 0.04 }, 'Recover 4% MP every turn'), S('m3', 'Focus', 1, 2, 'focus'),
            S('m4', 'Pressure Point', 2, 0, 'pressure_point'), P('m5', 'Iron Body', 2, 1, { hp: 0.12, def: 0.1 }, '+12% HP, +10% DEF'), S('m6', 'Chakra', 2, 2, 'chakra'),
            S('m7', 'Hundred Fists', 3, 0, 'hundred_fists'), P('m8', 'Riposte', 3, 1, { counter: 0.3 }, '30% chance to counter'), S('m9', 'Aura of Peace', 3, 2, 'aura_of_peace'),
            S('m10', 'Phoenix Palm', 4, 0, 'phoenix_palm'), P('m11', 'Ki Mastery', 4, 1, { atk: 0.2 }, '+20% ATK'), S('m12', 'Spirit Bomb', 4, 2, 'spirit_bomb'),
        ],
    },
    mage: {
        name: 'Mage', icon: '🔮', role: 'Elemental magic, glyphcraft', color: '#c56cf0',
        growth: g(6, 4.2, 0.8, 0.9, 2.9, 2.0, 1.3, 1.1), weapons: ['staff', 'wand', 'dagger'], armor: 'robe',
        desc: 'Fire and frost from the Arcanum\'s books. Inscribes glyphs into spells and chains elements into reactions.',
        tree: [
            S('w1', 'Fire', 1, 0, 'fire'), S('w2', 'Frost', 1, 1, 'frost'), P('w3', 'Arcane Mind', 1, 2, { mag: 0.12 }, '+12% MAG'),
            S('w4', 'Fireball', 2, 0, 'fireball'), S('w5', 'Blizzard', 2, 1, 'blizzard'), P('w6', 'Glyphwright', 2, 2, { glyph: 1 }, 'One more glyph slot on every spell'),
            S('w7', 'Inferno', 3, 0, 'inferno'), S('w8', 'Glacial Spike', 3, 1, 'glacial_spike'), P('w9', 'Mana Font', 3, 2, { mpCost: 0.15, mp: 0.15 }, '−15% MP cost, +15% max MP'),
            S('w10', 'Meteor', 4, 0, 'meteor'), S('w11', 'Absolute Zero', 4, 1, 'absolute_zero'), P('w12', 'Spellweave', 4, 2, { doubleCast: 0.2 }, '20% chance a spell casts twice'),
        ],
    },
    cleric: {
        name: 'Cleric', icon: '✚', role: 'Healing, protection, light', color: '#f2e6a8',
        growth: g(8, 3.6, 1.2, 1.3, 2.3, 2.6, 1.1, 1.3), weapons: ['mace', 'staff'], armor: 'robe',
        desc: 'Keeps the party alive and sends the Hush back into the dark.',
        tree: [
            S('c1', 'Cure', 1, 0, 'cure'), S('c2', 'Protect', 1, 1, 'protect'), S('c3', 'Smite', 1, 2, 'smite'),
            S('c4', 'Cura', 2, 0, 'cura'), S('c5', 'Esuna', 2, 1, 'esuna'), S('c6', 'Holy Mark', 2, 2, 'holy_mark'),
            S('c7', 'Curaga', 3, 0, 'curaga'), S('c8', 'Raise', 3, 1, 'raise'), S('c9', 'Banish', 3, 2, 'banish'),
            S('c10', 'Miracle', 4, 0, 'miracle'), P('c11', 'Devotion', 4, 1, { heal: 0.25, res: 0.15 }, '+25% healing, +15% RES'), S('c12', 'Judgment', 4, 2, 'judgment'),
        ],
    },
    druid: {
        name: 'Druid', icon: '🌿', role: 'Earth and tide, soaking, regrowth', color: '#4fbf8f',
        growth: g(9, 3.2, 1.3, 1.4, 2.4, 2.1, 1.4, 1.2), weapons: ['staff', 'spear', 'mace'], armor: 'robe',
        desc: 'Stone and rain. Soaks foes for the storm, roots them for the fire, and grows the party back.',
        tree: [
            S('d1', 'Stone', 1, 0, 'stone'), S('d2', 'Splash', 1, 1, 'splash'), S('d3', 'Barkskin', 1, 2, 'barkskin'),
            S('d4', 'Quake', 2, 0, 'quake'), S('d5', 'Downpour', 2, 1, 'downpour'), P('d6', "Nature's Bond", 2, 2, { regenTurn: 0.03 }, 'Recover 3% HP every turn'),
            S('d7', 'Stalagmite', 3, 0, 'stalagmite'), S('d8', 'Regrowth', 3, 1, 'regrowth'), S('d9', 'Spirit Wolf', 3, 2, 'spirit_wolf'),
            S('d10', "Gaia's Wrath", 4, 0, 'gaias_wrath'), S('d11', 'Monsoon', 4, 1, 'monsoon'), P('d12', 'Wild Heart', 4, 2, { mag: 0.15, hp: 0.1 }, '+15% MAG, +10% HP'),
        ],
    },
    // ---------------------------------------------------------------- advanced classes
    spellblade: {
        name: 'Spellblade', icon: '🗡', role: 'Blade and spell together', color: '#ff7ab0', adv: true,
        needs: { fighter: 15, mage: 15 },
        growth: g(10, 2.6, 2.4, 1.7, 2.2, 1.6, 1.6, 1.1), weapons: ['sword', 'staff', 'dagger'], armor: 'heavy',
        desc: 'Wraps the blade in an element, then strikes with steel and spell at once. Reactions are its trade.',
        tree: [
            S('sb1', 'Enfire', 1, 0, 'enfire'), S('sb2', 'Enfrost', 1, 1, 'enfrost'), S('sb3', 'Enstorm', 1, 2, 'enstorm'),
            S('sb4', 'Spellstrike', 2, 0, 'spellstrike'), P('sb5', 'Runic Edge', 2, 1, { atk: 0.1, mag: 0.1 }, '+10% ATK and MAG'), P('sb6', 'Arcane Reflex', 2, 2, { doubleCast: 0.1, glyph: 1 }, '+1 glyph slot, 10% double cast'),
            S('sb7', 'Arcane Cleave', 3, 0, 'arcane_cleave'), P('sb8', 'Elemental Flow', 3, 1, { reaction: 0.3 }, 'Reactions deal +30%'), S('sb9', 'Runic Burst', 3, 2, 'runic_burst'),
        ],
    },
    paladin: {
        name: 'Paladin', icon: '⚜', role: 'Holy knight', color: '#ffe080', adv: true,
        needs: { knight: 15, cleric: 15 },
        growth: g(12, 2.6, 2.3, 2.4, 1.6, 2.4, 1.1, 1.1), weapons: ['sword', 'mace', 'spear'], armor: 'heavy',
        desc: 'Shield, sword and prayer. Heals while it holds the line.',
        tree: [
            S('pa1', 'Holy Strike', 1, 0, 'holy_strike'), S('pa2', 'Lay on Hands', 1, 1, 'lay_on_hands'), P('pa3', 'Martyr', 1, 2, { martyr: 1, def: 0.1 }, 'Shields allies below 25% HP; +10% DEF'),
            S('pa4', 'Divine Shield', 2, 0, 'divine_shield'), P('pa5', 'Blessed', 2, 1, { heal: 0.2, hp: 0.1 }, '+20% healing, +10% HP'), S('pa6', 'Aura of Valor', 2, 2, 'aura_valor'),
            S('pa7', 'Sacred Judgment', 3, 0, 'sacred_judgment'), P('pa8', 'Undying', 3, 1, { lastStand: 1, regenTurn: 0.03 }, 'Survive a killing blow once; 3% regen'), P('pa9', 'Hushbane', 3, 2, { vsHush: 0.3 }, '+30% damage to Hush creatures'),
        ],
    },
    shadow: {
        name: 'Shadow', icon: '🥷', role: 'Assassin', color: '#8a6cff', adv: true,
        needs: { thief: 15, monk: 15 },
        growth: g(9, 1.8, 2.6, 1.3, 1.0, 1.2, 2.6, 2.0), weapons: ['dagger', 'fist', 'sword'], armor: 'light',
        desc: 'Silence, poison and a thousand cuts. Vanishes when the blow comes.',
        tree: [
            S('sh1', 'Shadow Strike', 1, 0, 'shadow_strike'), S('sh2', 'Venom Fang', 1, 1, 'venom_fang'), P('sh3', 'Silent Step', 1, 2, { stealth: 0.5, agi: 0.1 }, 'Monsters notice you later; +10% AGI'),
            S('sh4', 'Vanish', 2, 0, 'vanish'), S('sh5', 'Throat Chop', 2, 1, 'throat_chop'), P('sh6', 'Lethality', 2, 2, { crit: 0.2 }, '+20% critical'),
            S('sh7', 'Thousand Cuts', 3, 0, 'thousand_cuts'), P('sh8', 'Toxicology', 3, 1, { dotUp: 0.6 }, 'Poison and burn you cause hurt +60%'), P('sh9', 'Ghost', 3, 2, { evade: 0.15 }, '15% chance to dodge any blow'),
        ],
    },
    warden: {
        name: 'Warden', icon: '🦌', role: 'Wild hunter', color: '#6fd06f', adv: true,
        needs: { ranger: 15, druid: 15 },
        growth: g(10, 2.4, 2.2, 1.6, 1.9, 1.8, 1.8, 1.4), weapons: ['bow', 'spear', 'staff'], armor: 'light',
        desc: 'Ranger and druid in one. Marks prey, roots it, and calls the wild hunt.',
        tree: [
            S('wa1', 'Thorn Arrow', 1, 0, 'thorn_arrow'), S('wa2', "Nature's Mark", 1, 1, 'natures_mark'), P('wa3', 'Pathfinder', 1, 2, { scout: 1, detect: 0.3, light: 1 }, 'See monsters and traps from afar'),
            S('wa4', 'Wild Hunt', 2, 0, 'wild_hunt'), P('wa5', 'Hunter-Gatherer', 2, 1, { drop: 0.25, survivalist: 0.1 }, 'More drops; heal after battle'), S('wa6', 'Regrowth', 2, 2, 'regrowth'),
            S('wa7', 'Rain of Thorns', 3, 0, 'rain_of_thorns'), P('wa8', 'Apex', 3, 1, { atk: 0.15, mag: 0.15 }, '+15% ATK and MAG'), S('wa9', 'Monsoon', 3, 2, 'monsoon'),
        ],
    },
    sagecaller: {
        name: 'Sagecaller', icon: '✺', role: 'The song of the six', color: '#ffffff', adv: true,
        needs: { sages: 6, any: 30 },
        growth: g(11, 3.6, 2.0, 1.9, 2.8, 2.6, 1.7, 1.6), weapons: ['staff', 'sword', 'wand', 'bow', 'mace', 'spear', 'dagger', 'fist', 'axe'], armor: 'heavy',
        desc: 'Carries every sage\'s gift at once. Opened only when all six sages have taught you.',
        tree: [
            P('sc1', 'Sixfold Vessel', 1, 0, { hp: 0.1, mp: 0.2, glyph: 1 }, '+10% HP, +20% MP, +1 glyph slot'), P('sc2', 'Chorus Mind', 1, 1, { mag: 0.15, heal: 0.15 }, '+15% MAG and healing'), P('sc3', 'Harmonic', 1, 2, { reaction: 0.25, mpCost: 0.1 }, 'Reactions +25%; −10% MP'),
            S('sc4', 'Sage Chorus', 2, 0, 'sage_chorus'), P('sc5', 'Wellspring', 2, 1, { mpRegen: 0.05, regenTurn: 0.03 }, '5% MP and 3% HP each turn'), P('sc6', 'Sagesight', 2, 2, { crit: 0.1, atk: 0.1 }, '+10% critical, +10% ATK'),
            S('sc7', 'Sixfold Song', 3, 0, 'sixfold_song'), P('sc8', 'Resonant Soul', 3, 1, { resoStart: 2 }, 'Battles start at Resonance 2'), P('sc9', 'Unhushed', 3, 2, { vsHush: 0.4, res: 0.2 }, '+40% vs the Hush, +20% RES'),
        ],
    },
};

export const BASE_CLASSES = Object.keys(CLASSES).filter((k) => !CLASSES[k].adv);
export const ADV_CLASSES = Object.keys(CLASSES).filter((k) => CLASSES[k].adv);

/** Stats every hero starts from before class growth. */
export const BASE_STATS = { hp: 40, mp: 12, atk: 9, def: 7, mag: 8, res: 7, agi: 9, luk: 6 };

/** Hero looks: battle sprite variant names per class (A and B), used for portraits and map sprites. */
export const HERO_NAMES = ['Aldric', 'Brienne', 'Cassia', 'Dorian', 'Elowen', 'Fenwick', 'Gwyn', 'Halric', 'Isolde', 'Jory', 'Kestrel', 'Lysander', 'Mira', 'Nyx', 'Orrin', 'Perrin', 'Quinn', 'Rowan', 'Sable', 'Tamsin', 'Ulric', 'Vala', 'Wren', 'Yara', 'Zephyr'];
