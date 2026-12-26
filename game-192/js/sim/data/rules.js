// Every number and every table: systems, creatures, nights, upgrades. One night is up to 13 turns of half an hour.

export const DOOR_HP = 2, GRILLE_HP = 4, CRATE_HP = 3, CAR_HP = 4, CARRY = 2, HOLD = 2;
export const START = '00:00';

// cost in power, cd = turns until it can be used again
export const SYS = {
    door:    { name: 'Doors', icon: '▥', cost: 1, night: 1, text: 'Shut any door or hatch, and it has to be clawed through. The motors can hold 2 shut at a time. Opening one is free.' },
    steam:   { name: 'Steam', icon: '♨', cost: 1, cd: 2, night: 1, type: 'heat', text: '1 heat damage. Drives everything in the room back the way it came; if the way is shut, the wall does 1 more.' },
    turret:  { name: 'Turret', icon: '⌖', cost: 1, cd: 1, night: 2, type: 'shot', text: '2 damage to one target in the room, or next door through an open way. Three shots a night.' },
    lure:    { name: 'Intercom', icon: '♪', cost: 1, cd: 3, night: 2, text: 'Play a voice in any room. Everything within 3 rooms goes that way this turn, and listens when it gets there. The Stowaway never believes the same room twice in a night.' },
    water:   { name: 'Sprinklers', icon: '☂', cost: 1, cd: 2, night: 3, text: 'Soaks a room for 3 turns. Water doubles what Arc and Cryo do and puts out fires. In Hydroponics, vines grow and snare the next thing to walk in.' },
    arc:     { name: 'Arc', icon: 'ϟ', cost: 1, cd: 2, night: 4, type: 'shock', text: '1 shock damage to everything in the room. In a soaked room: 3 damage and a lost turn.' },
    airlock: { name: 'Airlock', icon: '◎', cost: 2, cd: 4, night: 5, text: 'Cycles at the end of the turn, after they have moved, and whatever is in the room goes outside. Anything with more than 5 health clings on and takes 3.' },
    bot:     { name: 'Repair bot', icon: '⚙', cost: 1, night: 6, text: 'Sends the bot up to 3 rooms. On arrival it mends every broken door and system there. Creatures stop to tear it up.' },
    lift:    { name: 'Lifts', icon: '⇕', cost: 1, cd: 1, night: 7, type: 'crush', text: 'Moves a lift car. The car plugs the shaft at its deck, and does 2 damage to anything it lands on.' },
    cryo:    { name: 'Cryo', icon: '❄', cost: 2, cd: 3, night: 7, text: 'Everything in the room loses a turn. In a soaked room: two turns, and the next hit does 2 more.' },
    flame:   { name: 'Burn-off', icon: '♆', cost: 2, cd: 3, night: 8, type: 'heat', text: '3 heat damage, and the room burns for 2 turns: 1 damage a turn, and creatures would rather go round.' },
    grav:    { name: 'Grav plates', icon: '⇄', cost: 1, cd: 2, night: 8, text: 'Throws everything in the room into the room next door, through an open way you choose.' },
    defib:   { name: 'Crash cart', icon: '♥', cost: 0, night: 1, text: 'Once a night. Throws everything out of the Infirmary, 1 damage and a lost turn.' },
};
export const TURRET_AMMO = 3;

// claw: how much door it gets through in one action. acts: actions a turn. bite: vitals it takes.
export const KINDS = {
    stow:  { name: 'The Stowaway', hp: 6, claw: 1, acts: 2, bite: 1, text: 'It came aboard with the ice. It learns: whatever hurt it most tonight will hurt it less tomorrow.' },
    skit:  { name: 'Skitter', hp: 2, claw: 0, acts: 3, bite: 1, small: true, text: 'Quick, and slips through grilles. Cannot open a shut door.' },
    shade: { name: 'Shade', hp: 4, claw: 1, acts: 2, bite: 1, hidden: true, text: 'Cameras cannot see it. Water, fire, frost and a cat can.' },
    drool: { name: 'Drooler', hp: 5, claw: 1, acts: 2, bite: 1, acid: true, text: 'Its spit knocks out the systems of every room it stops in, until a bot mends them.' },
    ram:   { name: 'Ram', hp: 8, claw: 3, acts: 1, bite: 2, heavy: true, text: 'Goes through a shut door in one blow. Too heavy for steam to move.' },
    queen: { name: 'The Matriarch', hp: 14, claw: 2, acts: 1, bite: 2, heavy: true, text: 'What the Stowaway was going to be. Drops a skitter every third turn.' },
};
export const TYPES = { shot: 'gunfire', heat: 'heat', shock: 'shock', crush: 'falling things' };

// Spawns: [turn, kind, room, { overrides }]. Power is per turn.
export const NIGHTS = [
    null,
    { len: 10, power: 3, spawn: [[1, 'stow', 'port', { hp: 6, acts: 1 }]] },
    { len: 9, power: 3, spawn: [[1, 'stow', 'cargo', { hp: 8 }], [5, 'skit', 'port']] },
    { len: 10, power: 3, spawn: [[1, 'stow', 'cargo', { hp: 8 }], [4, 'skit', 'port'], [7, 'skit', 'bridge']] },
    { len: 10, power: 4, spawn: [[1, 'skit', 'engine'], [1, 'stow', 'cargo', { hp: 10 }], [4, 'skit', 'bridge'], [4, 'skit', 'port'], [7, 'skit', 'cargo']] },
    { len: 10, power: 4, spawn: [[1, 'stow', 'port', { hp: 12 }], [3, 'shade', 'bridge'], [5, 'skit', 'cargo'], [5, 'skit', 'engine'], [8, 'shade', 'cargo']] },
    { len: 11, power: 4, spawn: [[1, 'drool', 'cargo'], [3, 'stow', 'bridge', { hp: 12 }], [4, 'skit', 'engine'], [5, 'skit', 'pods'], [8, 'drool', 'port']] },
    { len: 11, power: 5, spawn: [[1, 'ram', 'port'], [1, 'skit', 'pods'], [3, 'stow', 'cargo', { hp: 14, claw: 2 }], [5, 'skit', 'bridge'], [5, 'skit', 'port'], [7, 'shade', 'engine']] },
    { len: 12, power: 5, spawn: [[1, 'shade', 'bridge'], [1, 'ram', 'cargo'], [3, 'stow', 'port', { hp: 15, claw: 2 }], [5, 'drool', 'engine'], [6, 'skit', 'pods'], [6, 'skit', 'bridge'], [8, 'ram', 'port']] },
    { len: 12, power: 5, dock: true, spawn: [[1, 'stow', 'port', { hp: 15, claw: 2 }], [1, 'skit', 'engine'], [2, 'queen', 'cargo'], [5, 'shade', 'bridge'], [6, 'skit', 'port'], [7, 'ram', 'engine'], [9, 'drool', 'cargo']] },
];
export const LAST_NIGHT = 9;

/** The Long Dark: night n of the endless mode, built from a budget that outgrows the ship. */
export function longNight(n, rng) {
    const price = { skit: 2, shade: 4, drool: 4, ram: 6, stow: 6, queen: 12 }, from = { skit: 1, drool: 1, shade: 2, ram: 3, stow: 1, queen: 5 };
    const spawn = [], len = 12, doors = ['port', 'cargo', 'bridge', 'engine'], extra = Math.floor(n / 2);
    let left = 9 + n * 4, last = 1;
    const buy = (k) => {
        left -= price[k];
        const K = KINDS[k], room = rng.pick(k === 'skit' && n > 2 ? [...doors, 'pods'] : doors);
        spawn.push([Math.min(9, Math.round(last)), k, room, { hp: K.hp + extra + (k === 'stow' ? 2 : 0), claw: K.claw && K.claw + (n > 6 ? 1 : 0), acts: K.acts + (n > 11 ? 1 : 0) }]);
        last += rng() * 24 / (6 + n);
    };
    buy(n % 5 === 0 ? 'queen' : 'stow');
    while (left >= 2 && spawn.length < 8 + n) buy(rng.pick(Object.keys(price).filter((k) => k !== 'stow' && from[k] <= n && price[k] <= left && (k !== 'queen' || n > 8))));
    return { len, power: 5 + (n > 4 ? 1 : 0), spawn: spawn.sort((a, b) => a[0] - b[0]) };
}

export const UPGRADES = {
    doors:   { name: 'Pressure doors', cost: 4, icon: '▥', text: 'Doors take 1 more to claw through, and the motors hold 3 shut, not 2.' },
    battery: { name: 'Second battery', cost: 3, icon: '▮', text: 'Keep up to 4 unspent power for the next turn, not 2.' },
    tap:     { name: 'Reactor tap', cost: 7, icon: '☢', text: '1 more power every turn.' },
    ammo:    { name: 'Belt feeders', cost: 3, icon: '⌖', text: 'Turrets carry 5 shots a night, not 3.', needs: 'turret' },
    boiler:  { name: 'Hotter boiler', cost: 4, icon: '♨', text: 'Steam does 1 more damage.' },
    pumps:   { name: 'Quick pumps', cost: 3, icon: '☂', text: 'Sprinklers are ready again every turn, and rooms stay wet for 1 more.', needs: 'water' },
    voice:   { name: 'Better impressions', cost: 3, icon: '♪', text: 'The intercom is ready a turn sooner and carries 4 rooms.', needs: 'lure' },
    cart:    { name: 'Second crash cart', cost: 4, icon: '♥', text: 'The crash cart works twice a night.' },
    drip:    { name: 'Better drip', cost: 5, icon: '✚', text: '1 more vital, for good.' },
    coils:   { name: 'Heavy coils', cost: 4, icon: 'ϟ', text: 'Arc costs a creature 1 more, wet or dry.', needs: 'arc' },
    seals:   { name: 'Fast seals', cost: 3, icon: '◎', text: 'Airlocks cycle for 1 power and are ready 2 turns sooner.', needs: 'airlock' },
    collar:  { name: 'Bosun’s collar', cost: 3, icon: '🐾', text: 'Bosun goes 1 room further with each move.', needs: 'cat' },
};

// What the cat will do for you, by trust (0 to 5).
export const TRUST = [
    '', 'Comes when called: moves, and yowls to draw things to him',
    'Pushes crates: across a doorway, or down a lift shaft',
    'Rides the lifts: sends a car for no power',
    'Hisses: skitters nearby freeze for a turn',
    'Lies on your chest: 1 vital, once a night',
];
export const LIVES = 9, PAWS = 2, CAT_RANGE = 2;

export const LEVELS = {
    calm: { name: 'Calm', text: '1 more power a turn and 2 more vitals', power: 1, vitals: 5, hp: 0 },
    steady: { name: 'Steady', text: 'As it was meant to be', power: 0, vitals: 3, hp: 0 },
    grim: { name: 'Grim', text: 'Everything out there has 2 more health', power: 0, vitals: 3, hp: 2 },
};
export const PAR = 3;           // scrap for living through a night
