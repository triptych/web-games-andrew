// Guns for the right arm. Two ride on the mech at once. Each has three bench tracks of four levels, and two
// signature refits, of which it can carry one: they open once two tracks reach level 2. `use` says what a shot eats: ammo or battery.
// kind: bolt (a projectile), flame (short cone), arc (chain lightning), rail (instant line)

export const WEAPONS = {
    autocannon: {
        name: 'Autocannon', kind: 'bolt', use: 'ammo', cost: 1, dmg: 9, rate: 7.5, speed: 34, spread: 0.055, range: 17, pellets: 1, pierce: 0, knock: 1.2,
        price: 0, color: 0xffc14d, desc: 'The gun Dolly came with. Honest, loud, and easy to feed.',
        tags: ['gun', 'bolt'], sigs: [{ name: 'Tracer Belts', desc: 'Every 5th round bursts for 70% damage in a small blast.' }, { name: 'Long Burst', desc: 'The longer you hold the trigger the faster it fires, up to 60%. Moving is fine. Stopping is not.' }],
    },
    scattergun: {
        name: 'Scattergun', kind: 'bolt', use: 'ammo', cost: 3, dmg: 8, rate: 1.7, speed: 30, spread: 0.3, range: 9.5, pellets: 8, pierce: 0, knock: 5,
        price: 180, color: 0xff9a5a, desc: 'Eight slugs and an opinion. Best said up close.',
        tags: ['gun', 'bolt'], sigs: [{ name: 'Double Tap', desc: 'A second barrel fires a moment after the first, at a third of the damage.' }, { name: 'Full Choke', desc: 'Half the spread, a third more reach, and slugs go through the first xeno.' }],
    },
    flamer: {
        name: 'Slag Thrower', kind: 'flame', use: 'ammo', cost: 0.5, dmg: 5.2, rate: 13, speed: 13, spread: 0.2, range: 6.6, pellets: 1, pierce: 99, knock: 0.2,
        burn: 6, price: 220, color: 0xff6a2a, desc: 'Borrowed from the foundry. Sets the whole corridor on fire.',
        tags: ['fire'], sigs: [{ name: 'Sticky Slag', desc: 'Flames leave burning puddles on the deck.' }, { name: 'Blue Flame', desc: 'A narrow cutting jet: a third more reach and damage, and armour means nothing to it.' }],
    },
    pulse: {
        name: 'Pulse Laser', kind: 'bolt', use: 'bat', cost: 1.5, dmg: 15, rate: 5, speed: 46, spread: 0.012, range: 20, pellets: 1, pierce: 1, knock: 0.6,
        price: 240, color: 0x66f0ff, desc: 'Runs on battery. Goes through one xeno and into its friend.',
        tags: ['gun', 'bolt', 'bat'], sigs: [{ name: 'Prism Head', desc: 'Each hit splits into two weaker beams.' }, { name: 'Focus Ring', desc: 'Every hit in a row on the same xeno does 9% more, up to 90%.' }],
    },
    arc: {
        name: 'Arc Welder', kind: 'arc', use: 'bat', cost: 2, dmg: 17, rate: 4.2, speed: 0, spread: 0, range: 9, pellets: 1, pierce: 0, knock: 0.4,
        chains: 3, price: 280, color: 0x9ab8ff, desc: 'Lightning that jumps between anything standing close together.',
        tags: ['shock', 'bat'], sigs: [{ name: 'Static Field', desc: 'Arcs stun for a moment and jump two more times.' }, { name: 'Ground Strike', desc: 'Every 6th arc brings a bolt down on its target, and on whoever stands beside it.' }],
    },
    rail: {
        name: 'Rail Driver', kind: 'rail', use: 'ammo', cost: 8, dmg: 128, rate: 0.95, speed: 0, spread: 0, range: 26, pellets: 1, pierce: 99, knock: 6,
        price: 340, color: 0xd9a8ff, noarm: 1, desc: 'Built to pin hull plates together. Goes through every xeno in line, armour and all.',
        tags: ['gun'], sigs: [{ name: 'Overpenetration', desc: '+25% damage for every xeno the slug has already passed through.' }, { name: 'Capacitor Bank', desc: 'Hold your fire for a second and a half and the next slug hits two and a half times as hard.' }],
    },
    riveter: {
        name: 'Riveter', kind: 'bolt', use: 'ammo', cost: 1.6, dmg: 19, rate: 3.6, speed: 38, spread: 0.02, range: 15, pellets: 1, pierce: 0, knock: 2,
        burn: 5, price: 260, bp: 12, color: 0xff7a3a, desc: 'Red-hot rivets, one at a time. They stay in, and they stay hot.',
        tags: ['gun', 'bolt', 'fire'], sigs: [{ name: 'Riveted Down', desc: 'Every 4th rivet in the same xeno pins it to the deck for a second and a half.' }, { name: 'Cook-Off', desc: 'A xeno that dies with rivets in it explodes, harder for every rivet.' }],
    },
    saw: {
        name: 'Saw Thrower', kind: 'bolt', use: 'ammo', cost: 6, dmg: 54, rate: 1.35, speed: 19, spread: 0.01, range: 26, pellets: 1, pierce: 5, knock: 2, bounce: 3, r: 0.34,
        price: 320, bp: 16, color: 0xe8f0ff, desc: 'Throws circular saw blades. They go through things and come off walls.',
        tags: ['gun', 'bolt'], sigs: [{ name: 'Paired Blades', desc: 'Throws two at a time, each at 60% damage.' }, { name: 'Homing Chain', desc: 'A blade that hits a wall turns toward the nearest xeno, and bounces twice more.' }],
    },
};
export const WEAPON_IDS = Object.keys(WEAPONS);

export const TRACKS = {
    dmg: { name: 'Calibre', per: 0.2, desc: '+20% damage' },
    rate: { name: 'Feed', per: 0.13, desc: '+13% rate of fire' },
    eff: { name: 'Loader', per: 0.14, desc: '-14% ammo or battery per shot, +6% range' },
};
export const TRACK_MAX = 4;
export const trackCost = (lvl) => [90, 170, 280, 420][lvl] ?? null;
export const SIG_COST = 340;
// past level 4 a gun can still be overbored: +6% damage each time, for as long as there is scrip
export const BORE = { per: 0.06, cost: (n) => 480 + 220 * n };

// Rockets for the left shoulder: one warhead loaded at a time, and four bench tracks shared by all of them.
export const WARHEADS = {
    he: { name: 'HE Rockets', dmg: 85, blast: 2.9, speed: 22, count: 1, price: 0, color: 0xffa040, desc: 'One rocket, one large hole.' },
    swarm: { name: 'Swarm Rockets', dmg: 34, blast: 1.7, speed: 17, count: 4, seek: 5.5, price: 200, color: 0xffd060, desc: 'Four small rockets that go looking for trouble.' },
    cryo: { name: 'Cryo Rockets', dmg: 48, blast: 3.8, speed: 20, count: 1, freeze: 2.6, price: 200, color: 0x8fe4ff, desc: 'Freezes everything in the blast. Frozen xenos take 40% more.' },
    breach: { name: 'Breach Rockets', dmg: 60, blast: 2.2, speed: 24, count: 1, cluster: 5, price: 260, color: 0xff7070, desc: 'Bursts into five bomblets that go off a moment later.' },
};
export const RTRACKS = {
    payload: { name: 'Payload', per: 0.25, desc: '+25% rocket damage' },
    blast: { name: 'Blast', per: 0.14, desc: '+14% blast radius' },
    rack: { name: 'Rack', per: 2, desc: '+2 rockets carried' },
    loader: { name: 'Autoloader', per: 0.15, desc: '-15% time between rockets' },
};
export const ROCKET_CD = 1.0;
