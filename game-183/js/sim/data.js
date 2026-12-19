// Tables: monster families, part types, areas, quests and the lab's chatter. Pure data, no logic
// beyond a few tiny helpers. The view draws every part from FAMILIES[fam].look; the sim reads the stats.

export const PART_TYPES = ['head', 'torso', 'arms', 'legs', 'back', 'tail'];

export const TYPE_INFO = {
    head:  { name: 'Head',  icon: '🎃', base: { hp: 12, atk: 2, def: 1, spd: 0,    crit: 0.08, dodge: 0 },    blurb: 'Brains and bite. Adds crit chance.' },
    torso: { name: 'Torso', icon: '🫙', base: { hp: 30, atk: 0, def: 4, spd: 0,    crit: 0,    dodge: 0 },    blurb: 'The big squishy middle. Lots of HP.' },
    arms:  { name: 'Arms',  icon: '💪', base: { hp: 6,  atk: 7, def: 1, spd: 0,    crit: 0.02, dodge: 0 },    blurb: 'Bonking power. Most of the attack.' },
    legs:  { name: 'Legs',  icon: '🦵', base: { hp: 8,  atk: 1, def: 2, spd: 0.15, crit: 0,    dodge: 0.02 }, blurb: 'Hop faster, hit sooner.' },
    back:  { name: 'Wings', icon: '🦇', base: { hp: 4,  atk: 1, def: 0, spd: 0.12, crit: 0,    dodge: 0.06 }, blurb: 'Wings, fins or flappy rags. Speed and dodge.' },
    tail:  { name: 'Tail',  icon: '〰️', base: { hp: 6,  atk: 3, def: 1, spd: 0.05, crit: 0.03, dodge: 0.01 }, blurb: 'A swishy extra whack.' },
};

/**
 * Each family scales the base stats and grants a trait when a monster wears 2, 4 or 6 of its parts.
 * look: the colours and shape words the Canvas 2D painter uses (and the art prompts are written from).
 */
export const FAMILIES = {
    pumpkin: {
        name: 'Pumpkin', mult: { hp: 1.15, atk: 0.95, def: 1.1, spd: 0.9 },
        trait: 'burn', traitName: 'Spicy Seeds', traitText: 'Hits set the target smouldering.',
        look: { base: '#f28a1e', shade: '#b3500c', light: '#ffc160', accent: '#3f7a2a', eye: '#ffe36b', shape: 'ribbed' },
        art: 'a grinning jack-o-lantern creature with ribbed orange skin, curly green vines and a candle glow inside',
        syll: ['Gourd', 'Pump', 'Squash'],
    },
    slime: {
        name: 'Slime', mult: { hp: 1.3, atk: 0.8, def: 0.9, spd: 0.95 },
        trait: 'regen', traitName: 'Goo Mends', traitText: 'Slowly glorps its wounds shut.',
        look: { base: '#7bd65b', shade: '#3f9a3a', light: '#c9ff8f', accent: '#d8ff6a', eye: '#1d3317', shape: 'drip' },
        art: 'a glossy wobbly green slime creature with drips, bubbles and a jelly shine',
        syll: ['Gloop', 'Blorb', 'Ooz'],
    },
    bat: {
        name: 'Bat', mult: { hp: 0.85, atk: 1.0, def: 0.9, spd: 1.4 },
        trait: 'lifesteal', traitName: 'Snack Bite', traitText: 'Heals a bit of every hit it lands.',
        look: { base: '#6b4b8f', shade: '#3c2758', light: '#a88ad0', accent: '#ff7eb6', eye: '#ffd24a', shape: 'round' },
        art: 'a fluffy purple fruit bat creature with big pointy ears, leathery wings and a tiny fang',
        syll: ['Flap', 'Squeak', 'Nib'],
    },
    bone: {
        name: 'Bone', mult: { hp: 0.9, atk: 1.15, def: 1.2, spd: 1.0 },
        trait: 'thorns', traitName: 'Pointy Bits', traitText: 'Hitting it hurts the hitter back.',
        look: { base: '#efe6cf', shade: '#a99d7f', light: '#ffffff', accent: '#5b4f3c', eye: '#3ad7ff', shape: 'skull' },
        art: 'a goofy cartoon skeleton with cream bones, a big jaw and glowing blue eye sockets',
        syll: ['Rattle', 'Clack', 'Skull'],
    },
    ghost: {
        name: 'Ghost', mult: { hp: 0.8, atk: 1.05, def: 0.85, spd: 1.2 },
        trait: 'dodge', traitName: 'Boo-Phase', traitText: 'Swooshes right through attacks.',
        look: { base: '#dff4ff', shade: '#8fb8d8', light: '#ffffff', accent: '#9fe3ff', eye: '#2a3554', shape: 'sheet', alpha: 0.85 },
        art: 'a pale wispy bedsheet ghost, translucent and floaty, with a shy round mouth',
        syll: ['Boo', 'Wisp', 'Haunt'],
    },
    fuzz: {
        name: 'Fuzzbeast', mult: { hp: 1.05, atk: 1.3, def: 0.8, spd: 1.0 },
        trait: 'rage', traitName: 'Grumpy Fluff', traitText: 'Hits much harder when nearly beaten.',
        look: { base: '#a0603a', shade: '#5e3320', light: '#e0a074', accent: '#f6e0c2', eye: '#ffef7a', shape: 'fuzzy' },
        art: 'a shaggy brown werewolf-ish fuzzball beast with tufty fur, chunky claws and a goofy underbite',
        syll: ['Fluff', 'Grrb', 'Shag'],
    },
    squid: {
        name: 'Squid', mult: { hp: 1.0, atk: 1.0, def: 1.0, spd: 1.05 },
        trait: 'ink', traitName: 'Inky Splat', traitText: 'Hits splash ink that slows the target.',
        look: { base: '#3cc4c0', shade: '#1d7a8a', light: '#9ff5e8', accent: '#ff8fa3', eye: '#16233a', shape: 'bulb' },
        art: 'a teal cartoon squid creature with curly tentacles, pink suckers and a bulbous head',
        syll: ['Squish', 'Tenta', 'Splorch'],
    },
    mummy: {
        name: 'Mummy', mult: { hp: 1.1, atk: 0.95, def: 1.3, spd: 0.8 },
        trait: 'wrap', traitName: 'Tangle Wrap', traitText: 'Sometimes ties the target up for a second.',
        look: { base: '#e8d9b0', shade: '#a6916a', light: '#fff6dc', accent: '#c9473c', eye: '#7cff8a', shape: 'wrapped' },
        art: 'a bandage-wrapped cartoon mummy with loose trailing wraps, one glowing green eye peeking out',
        syll: ['Wrap', 'Tut', 'Bandy'],
    },
};
export const FAMILY_IDS = Object.keys(FAMILIES);

/** Trait strength by tier (tier 1: 2–3 matching parts, tier 2: 4–5, tier 3: all 6). */
export const TRAIT = {
    burn:      [0, 2.0, 4.0, 7.0],      // damage per second for 3 s, times the attacker's level factor
    regen:     [0, 0.015, 0.03, 0.05],  // of max HP per second
    lifesteal: [0, 0.2, 0.35, 0.5],     // of damage dealt
    thorns:    [0, 0.2, 0.35, 0.5],     // of damage taken, back at the attacker
    dodge:     [0, 0.12, 0.2, 0.3],     // extra dodge chance
    rage:      [0, 0.5, 0.8, 1.2],      // extra attack below 40% HP
    ink:       [0, 0.3, 0.45, 0.6],     // slow on the target for 2 s
    wrap:      [0, 0.12, 0.2, 0.3],     // stun chance (1 s)
};
export const tierFor = (n) => (n >= 6 ? 3 : n >= 4 ? 2 : n >= 2 ? 1 : 0);

const SUFFIX = ['ington', 'zilla', 'kins', 'o-tron', 'muffin', 'saurus', 'bert', 'wick', 'ella', 'osaurus'];
const TITLE = ['Lil\'', 'Sir', 'Big', 'Lady', 'Baron', 'Dr.', 'Mx.', 'Wee'];
/** A goofy name from the head and torso (stable while those two parts stay on). */
export function monsterName(headPart, torsoPart) {
    if (!headPart && !torsoPart) return 'Empty Slab';
    const a = headPart || torsoPart, b = torsoPart || headPart;
    const fa = FAMILIES[a.fam], h = (a.uid * 7 + b.uid * 13) >>> 0;
    const syl = fa.syll[h % fa.syll.length];
    const suf = SUFFIX[(b.uid * 5 + a.uid) % SUFFIX.length];
    const t = TITLE[(a.uid + b.uid * 3) % TITLE.length];
    return `${t} ${syl}${suf}`;
}

/**
 * Areas unlock one after another. pack: how many wild monsters stand in each of the three fights.
 * lvl: the wild monsters' part level. champ: the family the champion wears head to tail.
 */
export const AREAS = [
    { id: 'patch', tough: 0.75,  name: 'Pumpkin Patch',       lvl: 1,  fams: ['pumpkin', 'slime'],        pack: [1, 1, 1], champ: 'pumpkin', champName: 'Gourdon the Grinning',  sky: ['#ff9d5c', '#5b2a6e'], ground: '#4b6b2c', fog: '#ffd29a' },
    { id: 'woods', tough: 1.0,  name: 'Whispering Woods',     lvl: 3,  fams: ['bat', 'fuzz'],             pack: [1, 2, 1], champ: 'fuzz',    champName: 'Big Shaggy Bob',        sky: ['#6e8fd6', '#241b4a'], ground: '#2f4a3a', fog: '#b6c8ff' },
    { id: 'yard', tough: 1.12,   name: 'Gloomy Graveyard',     lvl: 5,  fams: ['bone', 'ghost'],           pack: [2, 2, 1], champ: 'bone',    champName: 'Count Rattlebones',     sky: ['#7fa0b8', '#1a2236'], ground: '#3b4440', fog: '#d6ecff' },
    { id: 'pier', tough: 1.25,   name: 'Soggy Pier',           lvl: 7,  fams: ['squid', 'slime'],          pack: [2, 2, 2], champ: 'squid',   champName: 'Admiral Inkwell',       sky: ['#5fc6c9', '#16304a'], ground: '#6b4c34', fog: '#c8fff4' },
    { id: 'crypt', tough: 1.35,  name: 'Crumbling Crypt',      lvl: 9,  fams: ['mummy', 'bone', 'ghost'],  pack: [2, 3, 2], champ: 'mummy',   champName: 'Pharaoh Wobbletep',     sky: ['#c79a5b', '#2c1a2a'], ground: '#5d4a38', fog: '#ffe6b0' },
    { id: 'castle', tough: 1.45, name: "Count Cuddlefang's Castle", lvl: 12, fams: ['bat', 'ghost', 'mummy', 'fuzz'], pack: [3, 3, 1], champ: 'bat', champName: 'Count Cuddlefang', boss: true, sky: ['#b0466e', '#12081e'], ground: '#2b2233', fog: '#ffb0d0' },
];

/** Quests come in order; one is active at a time. `need` names the check in sim/game.js questDone(). */
export const QUESTS = [
    { id: 'build',   name: 'It\'s Alive!',         need: 'ready1',    goo: 20,  text: 'Stitch a monster on the slab: it needs at least a head and a torso.' },
    { id: 'win1',    name: 'First Bonk',           need: 'wins1',     goo: 25,  text: 'Send your monster to the Pumpkin Patch and win one fight.' },
    { id: 'zap',     name: 'Mad Science!',         need: 'zaps3',     goo: 25,  text: 'Press ZAP! three times during battles to supercharge your squad.' },
    { id: 'harv',    name: 'Spare Parts',          need: 'harvest3',  goo: 30,  text: 'Harvest three parts from defeated monsters.' },
    { id: 'lvl2',    name: 'Upgrade Juice',        need: 'level2',    goo: 30,  text: 'Pour goo into any part to raise it to level 2.' },
    { id: 'squad2',  name: 'Buddy System',         need: 'ready2',    goo: 40,  text: 'Have two battle-ready monsters on your slabs.' },
    { id: 'clear1',  name: 'Patch Boss',           need: 'clear_patch', goo: 50, text: 'Beat Gourdon the Grinning at the end of the Pumpkin Patch.' },
    { id: 'wings',   name: 'Fly, My Pretty!',      need: 'back1',     goo: 40,  text: 'Give a monster wings (any part in the Wings slot).' },
    { id: 'set2',    name: 'Matchy-Matchy',        need: 'set1',      goo: 50,  text: 'Put two parts from the same family on one monster to wake its trait.' },
    { id: 'clear2',  name: 'Shaggy Showdown',      need: 'clear_woods', goo: 60, text: 'Beat Big Shaggy Bob in the Whispering Woods.' },
    { id: 'squad3',  name: 'Full House',           need: 'ready3',    goo: 80,  text: 'Fill all three slabs with battle-ready monsters.' },
    { id: 'clear3',  name: 'Bone Zone',            need: 'clear_yard', goo: 80, text: 'Beat Count Rattlebones in the Gloomy Graveyard.' },
    { id: 'lvl5',    name: 'Maximum Goo',          need: 'level5',    goo: 80,  text: 'Raise any part to level 5.' },
    { id: 'clear4',  name: 'Ink Spill',            need: 'clear_pier', goo: 100, text: 'Beat Admiral Inkwell on the Soggy Pier.' },
    { id: 'set4',    name: 'Fashion Statement',    need: 'set2',      goo: 100, text: 'Put four parts from one family on a single monster.' },
    { id: 'clear5',  name: 'Unwrapped',            need: 'clear_crypt', goo: 120, text: 'Beat Pharaoh Wobbletep in the Crumbling Crypt.' },
    { id: 'boss',    name: 'Cuddle Crisis',        need: 'clear_castle', goo: 200, text: 'Storm Count Cuddlefang\'s Castle and win!' },
];

/** What Ivy (the student) and Dr. Fizzlebottom say. who: 'ivy' | 'doc'. mood picks the portrait. */
export const TALK = {
    intro: [
        { who: 'doc', mood: 'happy', text: 'MWAHAHA! Welcome to my laboratory! I am Doctor Mortimer Fizzlebottom, the maddest scientist in the whole valley. Slightly mad. Medium mad.' },
        { who: 'ivy', mood: 'happy', text: 'And I\'m Ivy, his student! Third year. I mostly mop up the goo. Professor, show them the slabs!' },
        { who: 'doc', mood: 'happy', text: 'Behold! Three slabs. On each we stitch a monster from parts: heads, torsos, arms, legs, wings and tails.' },
        { who: 'ivy', mood: 'think', text: 'I found a crate of starter parts in the pantry. Tap a slot on the slab, then pick a part to stitch it on. A head and a torso is the bare minimum!' },
    ],
    quest: {
        build:  { who: 'ivy', mood: 'happy', text: 'It\'s ALIVE! Look at its little face! Okay, now tap Expedition and send it to the Pumpkin Patch.' },
        win1:   { who: 'doc', mood: 'happy', text: 'A victory! The wild ones drop parts when they pop. We take those home. Science!' },
        zap:    { who: 'ivy', mood: 'happy', text: 'The ZAP! button charges your whole squad for a few seconds. It needs a moment to recharge, so time it well.' },
        harv:   { who: 'ivy', mood: 'think', text: 'Three new parts! Every part has a family. Match two from one family on a monster and it wakes up a special trait.' },
        lvl2:   { who: 'doc', mood: 'happy', text: 'Goo makes everything better. Bigger. Shinier. Do not drink the goo, Ivy.' },
        squad2: { who: 'ivy', mood: 'happy', text: 'Two monsters! They fight side by side. The one on top slab stands in front.' },
        clear1: { who: 'doc', mood: 'shock', text: 'Gourdon the Grinning, defeated! The Whispering Woods are open. Bring back wings, I want wings!' },
        wings:  { who: 'ivy', mood: 'happy', text: 'It has WINGS! They make it quicker, and harder to hit.' },
        set2:   { who: 'ivy', mood: 'think', text: 'Matching parts woke the family trait. Four of a family make it stronger, all six makes it ridiculous.' },
        clear2: { who: 'doc', mood: 'happy', text: 'Big Shaggy Bob is a rug now. A very nice rug. The Graveyard awaits!' },
        squad3: { who: 'ivy', mood: 'happy', text: 'Full house! Three monsters, three slabs. The lab smells like victory. And pumpkin.' },
        clear3: { who: 'doc', mood: 'happy', text: 'Rattlebones rattled his last rattle! Onward, to the Soggy Pier. Bring a towel.' },
        lvl5:   { who: 'ivy', mood: 'shock', text: 'Level five! That part is practically glowing. Is it supposed to hum like that?' },
        clear4: { who: 'doc', mood: 'happy', text: 'The Admiral has been inked! Only the Crypt stands between us and the Count.' },
        set4:   { who: 'ivy', mood: 'happy', text: 'Four of a family! That trait is really cooking now.' },
        clear5: { who: 'doc', mood: 'shock', text: 'Wobbletep is unwrapped! The castle gates creak open. Count Cuddlefang has stolen every teddy bear in the valley. FOR SCIENCE AND TEDDIES!' },
        boss:   { who: 'ivy', mood: 'happy', text: 'We did it! The teddies are free! Professor, you\'re crying. Into your lab coat.' },
    },
    hint: {
        noReady: { who: 'ivy', mood: 'think', text: 'None of our monsters can fight yet. Each one needs a head and a torso.' },
        lost:    { who: 'ivy', mood: 'sad',   text: 'Ouchie. We keep the parts we harvested, though! Try upgrading with goo, or matching families.' },
        won:     { who: 'doc', mood: 'happy', text: 'Splendid! Take the spoils to the slabs and get stitching.' },
        retreat: { who: 'ivy', mood: 'think', text: 'Sometimes a strategic run-away is the smartest science.' },
    },
    ending: [
        { who: 'doc', mood: 'happy', text: 'Count Cuddlefang surrenders! He says he only wanted someone to hug. ...Ivy, make him a monster friend.' },
        { who: 'ivy', mood: 'happy', text: 'Already on it! The full moon is up, too. Every area hums with stronger monsters now. More parts for the lab!' },
    ],
};
