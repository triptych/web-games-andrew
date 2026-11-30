// The six worlds, their creatures and their bosses. Numbers are relative to a wave's base enemy (config WAVE);
// `art` is the description every sprite prompt was written from (dev/art/README.md), and `cell` is the sprite's
// place in the generated sheets: [sheet, index] in a 4×4 grid read left to right, top to bottom.
//
// Traits: armor (flat damage soak, so big hits matter), regen (heals over time), fast, ranged (stops and shoots),
// split (breaks into two smalls), shield (a barrier energy damage breaks twice as fast), flier (melee can't reach),
// hack (silences a defender), adapt (resists the damage type that hurt the swarm most), heal (mends neighbours).

export const PLANETS = [
    {
        id: 'ferrum', name: 'Ferrum', biome: 'Rocky', sky: '#2a1d1a', ground: '#6b4a3a', accent: '#ff9a4d',
        blurb: 'A cracked red rock world. Its creatures wear stone: only hard hits get through their armour.',
        challenge: 'Armoured hides soak every hit. Crits, the Railgun and Orbital Strike break through.',
        mod: {},
        enemies: [
            { id: 'pebblemite', name: 'Pebblemite', hp: 1, spd: 1.7, dps: 1, reward: 1, size: 0.55, from: 1, w: 5, traits: {}, cell: [0, 0],
                art: 'a small round pebble mite crawler with six stubby legs and a grey-brown stony shell' },
            { id: 'shalebeetle', name: 'Shale Beetle', hp: 1.6, spd: 1.4, dps: 1.2, reward: 1.5, size: 0.7, from: 3, w: 4, traits: { armor: 0.6 }, cell: [0, 1],
                art: 'a stocky beetle covered in layered slate-grey shale plates, orange glowing eyes' },
            { id: 'cinderskink', name: 'Cinder Skink', hp: 0.7, spd: 3, dps: 0.8, reward: 1.2, size: 0.55, from: 6, w: 3, traits: { fast: 1 }, cell: [0, 2],
                art: 'a quick lizard with black basalt skin and glowing orange lava cracks along its back' },
            { id: 'basaltgolem', name: 'Basalt Golem', hp: 4, spd: 0.9, dps: 2.2, reward: 4, size: 1, from: 11, w: 1.5, traits: { armor: 1.2 }, cell: [0, 3],
                art: 'a hulking little golem made of dark basalt columns with a glowing magma core in its chest' },
        ],
        bosses: [
            { id: 'oldcrag', name: 'Old Crag', role: 'tank', sig: 'slam', hp: 1, spd: 0.7, dps: 1, size: 1.7, cell: [2, 0],
                art: 'a huge ancient rock tortoise with a volcano-shaped shell trickling lava', ability: 'Quake Slam: stuns everything near it.' },
            { id: 'quarryworm', name: 'Quarry Worm', role: 'melee', sig: 'cleave', hp: 0.9, spd: 1, dps: 1.3, size: 1.6, cell: [2, 1],
                art: 'a giant segmented rock worm with a round mouth ringed with crystal teeth, rearing up', ability: 'Grinding Maw: hits every enemy in front of it.' },
        ],
        warden: { id: 'colossus', name: 'Obsidian Colossus', role: 'tank', sig: 'slam', hp: 1, spd: 0.55, dps: 1, size: 2.3, cell: [2, 2],
            art: 'a towering obsidian giant with jagged black glass shoulders and molten orange veins', ability: 'Fault Line: a ground shock that stuns and breaks armour.' },
    },
    {
        id: 'verdance', name: 'Verdance', biome: 'Jungle', sky: '#0f2a1a', ground: '#2f6b3a', accent: '#7dff6a',
        blurb: 'A steaming jungle moon where everything grows back. Its swarms are quick and heal as they come.',
        challenge: 'Fast swarms that regenerate. Burst them down before they mend: Arc Lightning and Nanoswarm.',
        mod: {},
        enemies: [
            { id: 'leafhopper', name: 'Leafhopper', hp: 0.8, spd: 2.6, dps: 0.9, reward: 1, size: 0.55, from: 1, w: 5, traits: { fast: 1 }, cell: [0, 4],
                art: 'a bright green leafhopper insect with big jumping legs and leaf-shaped wings' },
            { id: 'thornback', name: 'Thornback', hp: 1.5, spd: 1.5, dps: 1.2, reward: 1.4, size: 0.7, from: 3, w: 4, traits: { regen: 0.04 }, cell: [0, 5],
                art: 'a squat lizard with a back full of green thorns and red berries' },
            { id: 'sporepuffer', name: 'Spore Puffer', hp: 1.1, spd: 1.2, dps: 1.4, reward: 1.6, size: 0.65, from: 6, w: 3, traits: { ranged: 7 }, cell: [0, 6],
                art: 'a round purple-and-green mushroom puffball creature on tiny feet, puffing spores' },
            { id: 'vineape', name: 'Vine Ape', hp: 3.2, spd: 1.2, dps: 2, reward: 3.5, size: 0.95, from: 11, w: 1.5, traits: { regen: 0.06 }, cell: [0, 7],
                art: 'a stocky ape made of twisted jungle vines and moss with glowing yellow eyes' },
        ],
        bosses: [
            { id: 'orchidmantis', name: 'Orchid Mantis', role: 'melee', sig: 'cleave', hp: 0.8, spd: 1.6, dps: 1.4, size: 1.5, cell: [2, 3],
                art: 'a large pink and white orchid mantis with petal-shaped arms raised to strike', ability: 'Petal Scythes: slashes everything around it.' },
            { id: 'canopycat', name: 'Canopy Jaguar', role: 'melee', sig: 'pounce', hp: 0.9, spd: 2, dps: 1.3, size: 1.5, cell: [2, 4],
                art: 'a sleek jaguar with emerald rosettes and glowing green markings, crouched to pounce', ability: 'Pounce: leaps onto the toughest enemy for a big hit.' },
        ],
        warden: { id: 'stranglerfig', name: 'Grand Strangler Fig', role: 'support', sig: 'heal', hp: 1, spd: 0.5, dps: 0.9, size: 2.3, cell: [2, 5],
            art: 'a walking ancient strangler fig tree with a face in its bark, roots for legs, glowing fruit', ability: 'Rootmend: heals the probe and every defender.' },
    },
    {
        id: 'mirefen', name: 'Mirefen', biome: 'Swamp', sky: '#16201c', ground: '#3d4a35', accent: '#b8e04a',
        blurb: 'A foggy bog. The fog shortens your sight, and the slimes split when they burst.',
        challenge: 'Fog cuts the probe\'s range by a fifth; slimes split in two. Area damage clears the pieces.',
        mod: { rangeMul: 0.8 },
        enemies: [
            { id: 'bogslime', name: 'Bog Slime', hp: 1.2, spd: 1.3, dps: 1, reward: 1, size: 0.65, from: 1, w: 5, traits: { split: 2 }, cell: [0, 8],
                art: 'a blobby murky green swamp slime with bubbles and a lily pad stuck on its head' },
            { id: 'mireleech', name: 'Mire Leech', hp: 0.8, spd: 2.6, dps: 1.3, reward: 1.2, size: 0.55, from: 3, w: 4, traits: { fast: 1 }, cell: [0, 9],
                art: 'a slick dark purple leech with a round toothy sucker mouth, wriggling' },
            { id: 'marshtoad', name: 'Marsh Toad', hp: 2.4, spd: 1.1, dps: 1.6, reward: 2.4, size: 0.85, from: 6, w: 2.5, traits: { ranged: 6 }, cell: [0, 10],
                art: 'a fat warty olive toad with a long sticky tongue and glowing yellow throat sac' },
            { id: 'swampwisp', name: 'Swamp Wisp', hp: 0.9, spd: 2.2, dps: 1.2, reward: 1.8, size: 0.6, from: 11, w: 2, traits: { flier: 1 }, cell: [0, 11],
                art: 'a floating will-o-the-wisp: a pale green ghostly flame with two dark eyes' },
        ],
        bosses: [
            { id: 'crocqueen', name: 'Mud Croc Queen', role: 'tank', sig: 'roar', hp: 1.1, spd: 0.9, dps: 1, size: 1.8, cell: [2, 6],
                art: 'a big swamp crocodile queen with a crown of reeds and mud armour plates', ability: 'Bellow: draws enemies to her and toughens her hide.' },
            { id: 'fenwitch', name: 'Fen Witch', role: 'ranged', sig: 'poison', hp: 0.8, spd: 1, dps: 1.2, size: 1.4, cell: [2, 7],
                art: 'a hunched bog witch person in a moss cloak with a glowing green lantern staff', ability: 'Mire Hex: a poison cloud that eats armour.' },
        ],
        warden: { id: 'hydra', name: 'Drowned Hydra', role: 'ranged', sig: 'volley', hp: 1, spd: 0.6, dps: 1.1, size: 2.4, cell: [2, 8],
            art: 'a three-headed swamp hydra with dripping algae, murky teal scales and glowing eyes', ability: 'Three Heads: fires three bolts at once.' },
    },
    {
        id: 'glacia', name: 'Glacia', biome: 'Icy', sky: '#10202e', ground: '#a8c8de', accent: '#8fe6ff',
        blurb: 'A white world under a blizzard. The cold slows every weapon, and its creatures hide behind ice.',
        challenge: 'The blizzard slows all fire by a fifth; ice shields soak damage. Energy shatters ice twice as fast.',
        mod: { rateMul: 0.8 },
        enemies: [
            { id: 'frostmite', name: 'Frost Mite', hp: 0.9, spd: 1.8, dps: 1, reward: 1, size: 0.55, from: 1, w: 5, traits: {}, cell: [0, 12],
                art: 'a tiny white snow mite with frosty blue legs and icicle spikes on its back' },
            { id: 'yeticub', name: 'Yeti Cub', hp: 2, spd: 1.3, dps: 1.4, reward: 1.8, size: 0.8, from: 3, w: 3.5, traits: {}, cell: [0, 13],
                art: 'a fluffy white yeti cub with a blue face, small horns and big feet' },
            { id: 'shardling', name: 'Ice Shardling', hp: 1.3, spd: 1.4, dps: 1.2, reward: 2, size: 0.7, from: 6, w: 3, traits: { shield: 1 }, cell: [0, 14],
                art: 'a small elemental made of floating cyan ice crystals around a bright blue core' },
            { id: 'penguinlancer', name: 'Penguin Lancer', hp: 1.8, spd: 2.2, dps: 1.6, reward: 2.4, size: 0.75, from: 11, w: 2, traits: { fast: 1, shield: 0.6 }, cell: [0, 15],
                art: 'a penguin knight in blue ice armour charging with an icicle lance' },
        ],
        bosses: [
            { id: 'mammoth', name: 'Glacier Mammoth', role: 'tank', sig: 'slam', hp: 1.2, spd: 0.7, dps: 1, size: 1.9, cell: [2, 9],
                art: 'a woolly mammoth with long icy tusks and frost-covered blue fur', ability: 'Avalanche Stomp: stuns and slows everything near it.' },
            { id: 'frostknight', name: 'Frost Knight', role: 'melee', sig: 'freeze', hp: 0.9, spd: 1.2, dps: 1.3, size: 1.5, cell: [2, 10],
                art: 'a knight person in pale blue crystal plate armour holding a frost greatsword', ability: 'Rime Blade: freezes what it strikes.' },
        ],
        warden: { id: 'aurorawyrm', name: 'Aurora Wyrm', role: 'ranged', sig: 'beam', hp: 1, spd: 0.6, dps: 1.1, size: 2.4, cell: [2, 11],
            art: 'a serpentine ice dragon with translucent wings shimmering green and violet like the aurora', ability: 'Aurora Breath: a beam that pierces a whole line.' },
    },
    {
        id: 'neonprime', name: 'Neon Prime', biome: 'High-tech', sky: '#0c0a24', ground: '#24234a', accent: '#ff4df0',
        blurb: 'A city-planet of chrome and neon. Its machines shoot from range and hack your defenders.',
        challenge: 'Ranged machines and hackers that silence defenders. Keep tanks in front and the Mender busy.',
        mod: {},
        enemies: [
            { id: 'secdrone', name: 'Security Drone', hp: 0.9, spd: 1.8, dps: 1.1, reward: 1, size: 0.6, from: 1, w: 5, traits: { flier: 1, ranged: 8 }, cell: [1, 0],
                art: 'a small hovering security drone with a red camera eye and two little rotors' },
            { id: 'cyberhound', name: 'Cyber Hound', hp: 1.3, spd: 2.6, dps: 1.3, reward: 1.4, size: 0.7, from: 3, w: 4, traits: { fast: 1 }, cell: [1, 1],
                art: 'a robotic dog with chrome plating, magenta neon stripes and a glowing visor' },
            { id: 'hacker', name: 'Hacker Unit', hp: 1.4, spd: 1.3, dps: 1, reward: 2.2, size: 0.7, from: 6, w: 2.5, traits: { hack: 1, ranged: 7 }, cell: [1, 2],
                art: 'a hooded cyborg hacker person with a glowing holographic keyboard on their wrist' },
            { id: 'riotmech', name: 'Riot Mech', hp: 3.5, spd: 1, dps: 2, reward: 3.5, size: 1, from: 11, w: 1.5, traits: { shield: 1.2, armor: 0.5 }, cell: [1, 3],
                art: 'a squat bipedal riot mech with a big glowing energy shield on one arm' },
        ],
        bosses: [
            { id: 'enforcer', name: 'Enforcer Captain', role: 'ranged', sig: 'volley', hp: 0.9, spd: 1.1, dps: 1.3, size: 1.5, cell: [2, 12],
                art: 'a cyberpunk enforcer captain person in black and magenta armour with a big plasma rifle', ability: 'Suppressing Fire: a burst of shots.' },
            { id: 'siegewalker', name: 'Siege Walker', role: 'ranged', sig: 'mortar', hp: 1.2, spd: 0.6, dps: 1.2, size: 1.9, cell: [2, 13],
                art: 'a four-legged siege walker robot with a heavy cannon on its back and neon lights', ability: 'Plasma Mortar: shells that burst on a crowd.' },
        ],
        warden: { id: 'overmind', name: 'The Overmind', role: 'support', sig: 'hack', hp: 1, spd: 0.4, dps: 1, size: 2.3, cell: [2, 14],
            art: 'a floating AI core: a big glowing magenta sphere of circuitry inside a ring of chrome cables', ability: 'Override: turns enemies on each other for a moment.' },
    },
    {
        id: 'aurelith', name: 'Aurelith', biome: 'Rival nanotech', sky: '#1a1408', ground: '#5a4a1e', accent: '#ffd34d',
        blurb: 'A planet already eaten by a rival swarm. Gold nanites learn from you: they resist whatever hurt them most.',
        challenge: 'The swarm adapts: each wave resists the damage type you used most in the last one. Mix kinetic, energy and swarm.',
        mod: { adapt: 0.25 },
        enemies: [
            { id: 'goldmite', name: 'Gold Mite', hp: 0.9, spd: 2, dps: 1, reward: 1, size: 0.5, from: 1, w: 5, traits: {}, cell: [1, 4],
                art: 'a tiny shiny gold nanite mite: a hexagonal golden bug with glowing yellow circuitry' },
            { id: 'mirrorprobe', name: 'Mirror Drone', hp: 1.3, spd: 1.7, dps: 1.2, reward: 1.6, size: 0.65, from: 3, w: 4, traits: { flier: 1, shield: 0.5 }, cell: [1, 5],
                art: 'a floating mirror-polished golden diamond drone reflecting light, with a single amber eye' },
            { id: 'assimilator', name: 'Assimilator', hp: 2, spd: 1.3, dps: 1.4, reward: 2.4, size: 0.8, from: 6, w: 3, traits: { heal: 1 }, cell: [1, 6],
                art: 'a golden crawler with a big funnel mouth absorbing a stream of glittering nanites' },
            { id: 'sentinel', name: 'Shard Sentinel', hp: 3.4, spd: 1, dps: 2, reward: 3.5, size: 1, from: 11, w: 1.5, traits: { armor: 0.7, shield: 0.8 }, cell: [1, 7],
                art: 'a tall golden crystal sentinel with angular shard armour and a glowing amber core' },
        ],
        bosses: [
            { id: 'harvester', name: 'Rival Harvester', role: 'support', sig: 'summon', hp: 1, spd: 0.9, dps: 1.1, size: 1.7, cell: [2, 15],
                art: 'a golden nanotech harvester machine with many thin arms and a glowing hopper full of nanites', ability: 'Fabricate: builds little gold mites that fight for you.' },
            { id: 'twinprism', name: 'Twin Prism', role: 'ranged', sig: 'beam', hp: 0.9, spd: 1, dps: 1.3, size: 1.6, cell: [1, 13],
                art: 'two linked floating golden prisms joined by a beam of amber light', ability: 'Refraction: a beam that pierces a whole line.' },
        ],
        warden: { id: 'primeprobe', name: 'Aurelith Prime', role: 'ranged', sig: 'swarm', hp: 1, spd: 0.4, dps: 1.2, size: 2.4, cell: [1, 14],
            art: 'a rival golden nanotech space probe planted in the ground like a spike, with radiating gold fins and an evil amber eye', ability: 'Grey Goo: a spreading nanite cloud that devours everything it touches.' },
    },
];

// Sprites that are not creatures, in sheet 1.
export const MISC_ART = {
    probe: { cell: [1, 8], art: 'a sleek silver and teal nanotech space probe spiked into the ground like a spike, glowing cyan core and antenna fins' },
    spark: { cell: [1, 9], art: 'a small round hovering spark drone with a cyan glowing lens and tiny thruster fins' },
    bulwark: { cell: [1, 10], art: 'a small sturdy crawler robot with a big front shield plate, teal and silver' },
    mender: { cell: [1, 11], art: 'a small floating repair drone with a soft green cross light and two tiny welding arms' },
    harvester: { cell: [1, 12], art: 'a small six-legged collector robot with a nanite hopper on its back, teal and silver' },
    seed: { cell: [1, 15], art: 'a small teardrop-shaped baby probe seed with a cyan flame trail, flying upward' },
};

export const ALL_BOSSES = PLANETS.flatMap((p, pi) => [...p.bosses.map((b) => ({ ...b, planet: pi })), { ...p.warden, planet: pi, warden: true }]);
export const BOSS_BY_ID = Object.fromEntries(ALL_BOSSES.map((b) => [b.id, b]));
