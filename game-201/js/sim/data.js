// The cast, the booths, the monsters and the lands. Pure data: numbers the sim uses and words the screens show.

/** Stats are for level 1, one star. int = seconds between attacks. */
export const GIRLS = {
    bella: {
        name: 'Bella', job: 'The Ringleader', role: 'Frontline Leader', row: 'front', weapon: 'Baton & Whistle', color: '#d8314a',
        hp: 640, atk: 34, int: 1.1, range: 105, crit: .06, spd: 130, shot: null, booth: 'stage',
        short: 'Shields and speeds up the whole squad', does: 'guard',
        skill: 'Grand Opening!', skillText: 'Blows her golden whistle: the squad attacks 30% faster for 8 s and gets a small shield, while her baton smacks everything nearby.',
        morale: { key: 'hp', v: .15, text: '+15% max HP' }, line: 'Ladies, gentlemen and slimes!',
    },
    sylvie: {
        name: 'Sylvie', job: 'The Archer', role: 'Backline Marksman', row: 'back', weapon: 'Ribboned Longbow', color: '#2f9e5b',
        hp: 340, atk: 44, int: 1.15, range: 520, crit: .14, spd: 120, shot: 'arrow', booth: 'dart',
        short: 'Six sure crits on the weakest foe', does: 'burst',
        skill: 'Bullseye Barrage!', skillText: 'Six precision arrows, every one a critical hit, always at the monster with the least HP left.',
        morale: { key: 'crit', v: .10, text: '+10% crit' }, line: 'One arrow. One balloon.',
    },
    mimi: {
        name: 'Mimi', job: 'The Lion Tamer', role: 'Midline Summoner', row: 'front', weapon: 'Ribbon Hoop', color: '#f08a24',
        hp: 480, atk: 31, int: 1.15, range: 260, crit: .08, spd: 130, shot: 'hoop', booth: 'ring',
        short: 'A lion cub that bites and soaks up hits', does: 'guard',
        skill: 'Hoop Jump!', skillText: 'A baby lion leaps through a flaming hoop, chomps the front of the enemy line and stays for 12 s to soak up hits.',
        morale: { key: 'atk', v: .12, text: '+12% attack' }, line: 'He only bites if you ask nicely!',
    },
    pip: {
        name: 'Pip', job: 'The Jester', role: 'Agile Assassin', row: 'front', weapon: 'Juggling Clubs & Pie Bombs', color: '#ef6fae',
        hp: 410, atk: 38, int: .8, range: 100, crit: .12, spd: 190, shot: null, booth: 'acro',
        short: 'Leaps to the back line and confuses', does: 'daze',
        skill: 'Confetti Cartwheel!', skillText: 'Flips over the front line onto the furthest monster, drops bouncy clubs around her and confuses everyone in the confetti for 3 s.',
        morale: { key: 'aspd', v: .12, text: '+12% attack speed' }, line: 'Pie first, questions later.',
    },
    luna: {
        name: 'Luna', job: 'The Fortune Teller', role: 'Backline Mystic', row: 'back', weapon: 'Crystal Ball & Tarot', color: '#7a63d8',
        hp: 360, atk: 31, int: 1.35, range: 480, crit: .06, spd: 115, shot: 'card', booth: 'tarot',
        short: 'Three cards: heal, zap or mana', does: 'heal',
        skill: "Fate's Draw!", skillText: 'Draws three glowing cards. Sun heals the weakest ally, Star zaps a monster, Moon fills everyone else\'s mana.',
        morale: { key: 'mana', v: .25, text: '+25% mana gain' }, line: 'I knew you would come.',
    },
    roxy: {
        name: 'Roxy', job: 'The High-Roller', role: 'Risk/Reward Striker', row: 'back', weapon: 'Loaded Dice & Cards', color: '#c9a227',
        hp: 430, atk: 48, int: 1.2, range: 340, crit: .10, spd: 130, shot: 'cards', booth: 'wheel',
        short: 'A huge blast, and maybe a jackpot', does: 'blast',
        skill: 'Jackpot Roll!', skillText: 'Throws the giant die. 1 to 3 is a solid blast; 4 to 6 is a JACKPOT: a huge critical explosion and bonus gold.',
        morale: { key: 'crit', v: .10, text: '+10% crit' }, line: 'Double or nothing?',
    },
    choco: {
        name: 'Choco', job: 'The Candy Floss Alchemist', role: 'Sticky Controller', row: 'back', weapon: 'Cotton Candy Cannon', color: '#d98bb4',
        hp: 400, atk: 30, int: 1.25, range: 380, crit: .06, spd: 120, shot: 'floss', booth: 'candy',
        short: 'Slows and fizzes a crowd, small heal', does: 'slow',
        skill: 'Sugar Storm!', skillText: 'A sticky pink cloud settles on the enemy line for 5 s, halving their speed and fizzing them, and gives the squad a sweet little heal.',
        morale: { key: 'hp', v: .12, text: '+12% max HP' }, line: 'It is only a little bit explosive.', after: 5,
    },
    mei: {
        name: 'Mei', job: 'The Lantern Maker', role: 'Backline Firework Artist', row: 'back', weapon: 'Lanterns & Firecrackers', color: '#1f8f96',
        hp: 390, atk: 40, int: 1.3, range: 430, crit: .08, spd: 120, shot: 'spark', booth: 'lantern',
        short: 'Five lanterns that burst and burn', does: 'blast',
        skill: 'Sky Full of Lanterns!', skillText: 'Five lanterns float up, drift over the enemy line and burst one after another. Whoever stands beneath them keeps burning for 3 s.',
        morale: { key: 'atk', v: .12, text: '+12% attack' }, line: 'Every lantern carries a wish. Some of them go bang.', after: 10,
    },
    anaya: {
        name: 'Anaya', job: 'The Puppeteer', role: 'Frontline Trickster', row: 'front', weapon: 'Kathputli Puppets', color: '#c2338f',
        hp: 540, atk: 33, int: 1.05, range: 160, crit: .08, spd: 130, shot: null, booth: 'puppet',
        short: 'Ties up three foes and shields a friend', does: 'daze',
        skill: 'Strings Attached!', skillText: 'Golden strings tie up the three nearest foes for 2.6 s and drag the furthest one to the front. Whoever is weakest gets a strong shield. A boss only slows down and hits softer.',
        morale: { key: 'hp', v: .12, text: '+12% max HP' }, line: 'The Prince says hello. He is shy, so I do the talking.', after: 15,
    },
};
export const GIRL_IDS = Object.keys(GIRLS);
/** What a squad can be short of, and who brings it. */
export const NEEDS = [
    { text: 'You have no healer', by: ['luna', 'choco'] }, { text: 'You have nobody to hold the front', by: ['bella', 'mimi', 'anaya'] },
    { text: 'You have nothing that hits a crowd', by: ['roxy', 'choco', 'pip', 'mimi', 'mei'] }, { text: 'Nobody can slow or confuse them', by: ['choco', 'pip', 'anaya'] },
];
export const fills = (G, g) => NEEDS.find((n) => n.by.includes(g) && !n.by.some((q) => G.girls[q]));

/** Left to right along the midway. The Recruit Tent stands after the last one. */
export const BOOTHS = {
    candy: { name: 'Cotton Candy Cart', girl: 'choco', gold: 2.38, mood: 8, text: 'Sweet, steady gold, and a sugar rush that lifts moods.' },
    wheel: { name: 'Spin-the-Wheel', girl: 'roxy', gold: 2.9, mood: 3, text: 'High stakes: nothing, or up to eight times the gold.' },
    dart: { name: 'Dart & Balloon-Pop', girl: 'sylvie', gold: 2.64, ticket: .13, mood: 4, text: 'Steady gold, and prize tickets for good shots.' },
    stage: { name: 'Main Stage', girl: 'bella', gold: 1.98, mood: 6, text: 'Draws a bigger crowd, and the booths next door earn 20% more.' },
    ring: { name: 'Animal Show Ring', girl: 'mimi', gold: 1.32, ticket: .32, tickets: 2, mood: 6, text: 'Leaping lion tricks that pay out in tickets.' },
    acro: { name: 'Acrobatics & Comedy', girl: 'pip', gold: 1.72, mood: 14, tip: .3, text: 'Keeps the crowd laughing, so more Tip Stars float up.' },
    tarot: { name: 'Tarot & Crystal', girl: 'luna', gold: 1.98, star: .08, mood: 5, text: 'Gold, and now and then a drop of Starlight Essence.' },
    lantern: { name: 'Lanterns & Fireworks', girl: 'mei', gold: 2.5, mood: 10, after: 10, text: 'Good gold, and twice as many guests make a wish.' },
    puppet: { name: 'Puppet Theatre', girl: 'anaya', gold: 2.2, ticket: .16, mood: 9, after: 15, text: 'Tickets and gold, and everybody stays for one booth more.' },
};
export const BOOTH_IDS = Object.keys(BOOTHS);
/** The plots on the midway: the last two are only marked out once the road has come that far. */
export const plots = (G) => BOOTH_IDS.filter((b) => G.best >= (BOOTHS[b].after || 0));
/** Who else is good at it: half as much again, so that a night off costs less. */
export const SECOND = { candy: 'mimi', wheel: 'pip', dart: 'roxy', stage: 'luna', ring: 'sylvie', acro: 'bella', tarot: 'choco', lantern: 'anaya', puppet: 'mei' };
/** Past its top level a booth can be mastered, once. */
export const MASTERY = {
    candy: { name: 'Rainbow Floss', text: 'Every guest arrives in a better mood.' },
    wheel: { name: 'Second Chance', text: 'Whoever loses spins once more, for free.' },
    dart: { name: 'Golden Balloon', text: 'Prize tickets come twice as often.' },
    stage: { name: 'Standing Room Only', text: 'The booths next door earn 40% more in place of 20%.' },
    ring: { name: 'Biscuit\'s Fan Club', text: 'Every ticket payout has two more in it.' },
    acro: { name: 'Curtain Call', text: 'Tips are worth twice as much.' },
    tarot: { name: 'Second Sight', text: 'Starlight turns up twice as often.' },
    lantern: { name: 'Thousand Lights', text: 'A wish granted here pays three times over.' },
    puppet: { name: 'The Prince\'s Encore', text: 'Every visit here lifts the mood twice as much.' },
};
export const MASTER_COST = { gold: 3500, cloth: 20, tickets: 20 };

/** size = drawn height in world units; special = seconds between a boss's big moves */
export const MONS = {
    slime: { name: 'Jelly Slime', hp: 150, atk: 13, int: 1.3, range: 85, spd: 70, size: 88, hop: 1, text: 'Bouncy, sticky and always hungry. Mostly harmless on its own, never on its own.' },
    goblin: { name: 'Goblin Rascal', hp: 185, atk: 17, int: 1.2, range: 95, spd: 95, size: 118, text: 'Stole the popcorn bucket. Refuses to discuss the popcorn.' },
    bee: { name: 'Bumblepuff', hp: 110, atk: 15, int: 1.5, range: 360, spd: 85, size: 92, fly: 34, shot: 'pollen', text: 'Spits pollen from a safe distance and takes everything personally.' },
    grump: { name: 'Grumpcap', hp: 330, atk: 16, int: 1.6, range: 90, spd: 55, size: 120, text: 'A great deal of health and no patience at all.' },
    acorn: { name: 'Acorn Knight', hp: 190, atk: 23, int: 1.2, range: 140, spd: 120, size: 108, text: 'Reaches over the front line with a very long twig.' },
    owl: { name: 'Hoot Hexer', hp: 150, atk: 21, int: 1.6, range: 420, spd: 75, size: 116, fly: 14, shot: 'hex', text: 'Her hexes hurt, and shake a little mana out of whoever they hit.' },
    golem: { name: 'Clockwork Golem', hp: 400, atk: 23, int: 1.8, range: 100, spd: 48, size: 162, text: 'Slow, heavy, and wound up about something.' },
    pup: { name: 'Cog Pup', hp: 180, atk: 21, int: .9, range: 85, spd: 180, size: 92, dive: true, text: 'Runs straight past the front line to nip at the back. Good boy.' },
    wisp: { name: 'Lantern Wisp', hp: 170, atk: 25, int: 1.6, range: 440, spd: 80, size: 118, fly: 40, shot: 'flame', text: 'Throws cold blue fire from far away. Keep somebody quick handy.' },
    gummy: { name: 'Gummy Bruiser', hp: 370, atk: 22, int: 1.4, range: 95, spd: 65, size: 128, text: 'Soft to the touch. The gloves are not.' },
    ginger: { name: 'Gingersnap Bandit', hp: 210, atk: 23, int: 1.0, range: 110, spd: 135, size: 122, text: 'Fast, crumbly, and quite sure that you cannot catch him.' },
    bat: { name: 'Licorice Bat', hp: 160, atk: 22, int: 1.5, range: 420, spd: 110, size: 100, fly: 46, shot: 'mint', text: 'Fires peppermints. They are fresh, and they sting.' },
    'boss-jelly': { name: 'King Jelly', hp: 5000, atk: 27, int: 1.7, range: 125, spd: 45, size: 235, boss: true, epi: 'He Who Has Never Paid for a Picnic', special: 9, adds: 'slime', text: 'Slams the front line and calls little slimes. Half beaten, he splits into two kings.', trick: ['burst', 'No tricks. Hit him with everything while he winds up.'] },
    'boss-toad': { name: 'Old Man Toadstool', hp: 4900, atk: 33, int: 1.7, range: 140, spd: 42, size: 240, boss: true, epi: 'He Was Here First', special: 6, spores: true, text: 'His spores slow the squad. Half beaten, he plants three mushrooms that heal him: pull them up first.', trick: ['deadlamp', 'He bluffs. When his lantern goes out he is only joking: hold your Encores, or he laughs himself better.'] },
    'boss-clock': { name: 'Grandfather Clockwork', hp: 6100, atk: 34, int: 1.9, range: 150, spd: 42, size: 262, boss: true, epi: 'Late for Nothing Since 1743', special: 6.5, stun: true, text: 'His punch stuns. Half beaten, he winds up a ten-second clock: break him before it strikes.', trick: ['dial', 'His guard opens only as the hand passes twelve, twice in each wind-up. Wait for the bell.'] },
    'boss-duke': { name: 'Duke Gobstopper', hp: 5800, atk: 22, int: 1.7, range: 160, spd: 45, size: 262, boss: true, epi: 'Sole Owner of All Fun', special: 6, sweep: true, adds: 'ginger', text: 'Sweeps the whole squad. Half beaten, he pockets one girl\'s mana until you break him.', trick: ['lollipop', 'He wants the fullest bar. Play her first, or a pair move. Anyone else\'s Encore bounces off, and he grabs at once.'] },
};

export const AREAS = [
    { id: 'meadow', name: 'Breezy Meadow', mobs: ['slime', 'goblin', 'bee'], boss: 'boss-jelly', intro: 'Slimes are eating the picnic. All of the picnics.' },
    { id: 'forest', name: 'Toadstool Forest', mobs: ['grump', 'acorn', 'owl'], boss: 'boss-toad', intro: 'The mushrooms have opinions about noise after dark.' },
    { id: 'ruins', name: 'Clockwork Ruins', mobs: ['golem', 'pup', 'wisp'], boss: 'boss-clock', intro: 'Somebody has wound everything up, and it is cross.' },
    { id: 'candy', name: 'Sugarfrost Peaks', mobs: ['gummy', 'ginger', 'bat'], boss: 'boss-duke', intro: 'The Duke wants the only carnival in the land to be his.' },
];

/** Prize Counter: tickets for a treat that lasts one battle. */
export const TREATS = {
    apple: { name: 'Caramel Apples', text: '+15% attack for the squad in the next battle.', icon: 'apple' },
    lemon: { name: 'Fizzy Lemonade', text: 'Everyone starts the next battle with half a mana bar.', icon: 'lemon' },
    ribbon: { name: 'Lucky Ribbon', text: '+50% gold from the next battle you win.', icon: 'rosette' },
    pie: { name: 'Custard Pies', text: 'Every wave starts with a pie: foes come in slowed and a little hurt.', icon: 'pie' },
    cocoa: { name: 'Hot Cocoa', text: 'The squad heals twice as much between waves.', icon: 'hp' },
    whistle: { name: 'Bella\'s Spare Whistle', text: 'Break bars fill 40% faster in the next battle.', icon: 'note' },
    sparkler: { name: 'Sparklers', text: 'Encore combos hold for twice as long.', icon: 'burst' },
};
/** The first treat for a battle is cheap, the next ones less so. */
export const treatCost = (G) => 8 + 6 * Object.keys(G.treats).length;

export const areaOf = (stage) => Math.floor((stage - 1) / 5) % AREAS.length;

/** Most stages have a rule of their own; the camp shows it before the fight. No land repeats one. */
export const RULES = {
    treasure: { name: 'Treasure Goblin', icon: 'gold', text: 'A goblin with a sack turns up in wave 2. Catch him within 12 seconds and the gold is yours.' },
    ambush: { name: 'Ambush', icon: 'tip', text: 'In wave 2, two of them come from behind. Who is guarding the back?' },
    rush: { name: 'Rush', icon: 'spark', text: 'Five small waves instead of three. Bars filled early carry over.' },
    choir: { name: 'The Mushroom Choir', icon: 'note', text: 'While they sing, everything hurts them 45% less. Any Encore stops the song for 8 seconds.' },
    fog: { name: 'Thick Fog', icon: 'star4', text: 'Nobody sees far: everything thrown or shot has 30% less range.' },
    cart: { name: 'Escort', icon: 'floss', text: 'Bring the candy cart through in one piece for extra tickets and materials.' },
    elite: { name: 'Big Trouble', icon: 'heart', text: 'A big one leads the first wave as well.' },
    wind: { name: 'Strong Wind', icon: 'note', text: 'Everything thrown or shot does 25% less damage. Clubs and batons don\'t mind.' },
    echo: { name: 'Warm Crowd', icon: 'heart', text: 'They are cheering from the hills: mana fills 40% faster.' },
    frost: { name: 'Cold Snap', icon: 'star4', text: 'Everybody attacks 20% slower, and skills hit 20% harder.' },
};
/** After the Gala: one more string of lanterns over the midway, each dearer than the last and each worth 2% more gold, for good. */
export const garland = (G) => (G.best >= 20 ? { cloth: 20 + 8 * (G.lights || 0), tickets: 30 + 20 * (G.lights || 0) } : null);
/** What a tap does, as a small painting on each portrait. */
export const DOES = { guard: 'shield', burst: 'burst', daze: 'dizzy', heal: 'hp', blast: 'boom', slow: 'sugar' };
const ROAD = [null, 'treasure', 'ambush', 'rush', null, 'choir', 'cart', 'elite', 'fog', null, 'wind', 'rush', 'ambush', 'echo', null, 'frost', 'cart', 'wind', 'elite', null];
/** The rules of a stage: none or one up to the Gala, two on the endless road. */
export function rulesOf(stage) {
    if (stage <= ROAD.length) return ROAD[stage - 1] ? [ROAD[stage - 1]] : [];
    const K = Object.keys(RULES), a = (stage * 5) % K.length, b = (a + 1 + (stage % (K.length - 1))) % K.length;
    return stage % 5 === 0 ? [K[a]].filter((k) => !['treasure', 'rush', 'ambush', 'elite'].includes(k)) : [K[a], K[b]];
}

/** The waves of a stage: [[monster, elite?, tag?], …]. The last one always brings a big one or a boss. */
export function waves(stage) {
    const A = AREAS[areaOf(stage)], n = (stage - 1) % 5, [a, b, c] = A.mobs, R = rulesOf(stage), has = (r) => R.includes(r);
    const more = Math.min(3, Math.floor((stage - 1) / 5));
    const w1 = [a, a, ...(n > 0 ? [b] : []), ...(more > 1 && n > 2 ? [c] : [])].map((k) => [k, false]);
    const w2 = [a, b, ...(n > 1 ? [c] : []), ...(n > 3 ? [b] : [])].map((k) => [k, false]);
    const w3 = n === 4 ? [[A.boss, false], ...(more ? [[c, false]] : [])] : [[A.mobs[n % 3], true], [a, false], ...(n > 1 ? [[c, false]] : [])];
    if (has('elite')) w1.splice(0, 2, [b, true]);
    if (has('ambush')) w2.push([a, false, 'behind'], [a, false, 'behind']);
    if (has('treasure')) w2.push(['goblin', false, 'thief']);
    if (has('rush')) return [w1.slice(0, 2), w1.slice(2).concat([[a, false]]), w2.slice(0, 2), w2.slice(2).concat([[b, false]]), w3];
    return [w1, w2, w3];
}

/** Two Encores in the right order, close together. Finding them is half the fun, so the game only lists the ones you have seen. */
export const PAIRS = {
    caramel: { by: ['choco', 'roxy'], name: 'Caramel Blast', text: 'Choco, then Roxy: the die hits half as hard again.' },
    pride: { by: ['mimi', 'bella'], name: 'Lion\'s Share', text: 'Mimi, then Bella: the cub is healed and heavily shielded.' },
    starlit: { by: ['luna', 'sylvie'], name: 'Starlit Arrows', text: 'Luna, then Sylvie: every arrow goes on into the next foe.' },
    festival: { by: ['anaya', 'mei'], name: 'Tied to the Sky', text: 'Anaya, then Mei: the lanterns burst 40% harder over foes who cannot run.' },
    pie: { by: ['pip', null], name: 'Pie in the Face', text: 'Pip, then anyone: a confused crowd takes 30% more.' },
};
export const pairOf = (a, b) => Object.keys(PAIRS).find((k) => PAIRS[k].by[0] === a && a !== b && (PAIRS[k].by[1] === b || !PAIRS[k].by[1]));

/** Tonight's card, with a name in it if it is about somebody. */
export const eventText = (G) => (EVENTS[G.show]?.text || '').replace('{g}', GIRLS[G.who]?.name || 'her');
/** What is special about tonight. Each gives something and takes something, so the usual staffing is not always the best. */
export const EVENTS = {
    moon: { name: 'Full Moon', icon: 'moon', text: 'The Tarot tent pays three times over. The lion is asleep: the Show Ring stays shut.', pay: { tarot: 3 }, shut: ['ring'] },
    rich: { name: 'Rich Visitors', icon: 'gold', text: 'They win twice as often at the Wheel, and spend 40% more everywhere. They arrive in a bad mood.', pay: { all: 1.4 }, luck: true, mood: 25 },
    kids: { name: 'Children\'s Night', icon: 'floss', text: 'Cotton candy and the lion pay double. Nobody here is allowed near the Wheel.', pay: { candy: 2, ring: 2 }, shut: ['wheel'] },
    judge: { name: 'The Inspector', icon: 'book', text: 'Send the crowd home at 85% mood or better and he hands over 15 tickets. He pays for nothing himself, so gold is down 20%.', pay: { all: .8 }, goal: 85 },
    rain: { name: 'A Little Rain', icon: 'star4', text: 'A third of the crowd stays home. Those who come are grateful: twice as many tips.', crowd: .67, tips: 2 },
    parade: { name: 'Parade Day', icon: 'popper', text: 'Half as many guests again, all of them tired and grumpy.', crowd: 1.5, mood: 30 },
    swap: { name: 'Understudies\' Night', icon: 'squad', text: 'Everyone wants to see something new: girls away from their own booth earn double, girls at their own booth nothing extra.', swap: true },
    fuse: { name: 'Blown Fuse', icon: 'key', text: 'There is only power for four booths. Each of them pays half as much again.', pay: { all: 1.5 }, limit: 4 },
    critics: { name: 'The Critics', icon: 'masks', text: 'A Great or Perfect act counts double tonight. A missed one costs the crowd its mood.', acts: 2 },
    market: { name: 'Night Market', icon: 'gift', text: 'Guests pay in kind: tickets and materials instead of half the gold.', pay: { all: .5 }, kind: true },
    spies: { name: 'The Duke\'s Spies', icon: 'target', text: 'They are watching {g}. Wherever she works tonight, nobody dares to pay.', who: 0 },
    fans: { name: 'Fan Club Outing', icon: 'trophy', text: 'They came to see {g}. Wherever she works, they pay three times over.', who: 3 },
};
/** Nothing special on the first two nights; after that something always is, and never the same twice running. */
export function eventFor(day, last) { if (day < 3) return null; const K = Object.keys(EVENTS), i = (day * 7 + Math.floor(day / 3)) % K.length; return K[i] === last ? K[(i + 3) % K.length] : K[i]; }

/** Bosses don't hold a grudge. Once beaten, each comes back now and then for a night, and is asked to do one of three things. */
export const GUESTS = {
    'boss-jelly': { kind: 'fill', act: 'Hold: pour his lemonade, but not over the top!', hello: 'I have bought a ticket. It is the first thing I ever paid for.' },
    'boss-toad': { kind: 'cards', act: 'Which card is he hiding the star under?', hello: 'I was here first. I may as well be here tonight.' },
    'boss-clock': { kind: 'beat', act: 'Tap as he strikes three!', hello: 'I am four minutes early. I do apologise.' },
    'boss-duke': { kind: 'wheel', act: 'Stop his lollipop with the gold at the top!', hello: 'I merely wish to see how it SHOULD be done.' },
};
export const GUEST_JOBS = {
    greet: { name: 'Stand at the gate', icon: 'squad', text: 'Everybody wants to see him: a third more guests.' },
    show: { name: 'Do a turn', icon: 'masks', text: 'A fourth act tonight, and every booth gains by it.' },
    lift: { name: 'Carry things', icon: 'cloth', text: 'He is very strong: 8 materials by closing time.' },
};
/** Every third night after the first boss, whoever is next in line. */
export function guestFor(day, best) { const K = AREAS.slice(0, Math.min(4, Math.floor(best / 5))).map((a) => a.boss); return K.length && day % 3 === 1 ? K[Math.floor(day / 3) % K.length] : null; }
/** The one-tap act each girl does when the lights find her booth. */
export const ACTS = {
    bella: { kind: 'beat', text: 'Tap on the third beat!' }, sylvie: { kind: 'drift', text: 'Tap when the balloon is in the sight!' }, mimi: { kind: 'jump', text: 'Tap as Biscuit reaches the hoop!' }, pip: { kind: 'aim', text: 'Hold to aim, let go to throw!' },
    luna: { kind: 'cards', text: 'Follow the star card, then tap it!' }, roxy: { kind: 'wheel', text: 'Stop it with the gold at the top!' }, choco: { kind: 'fill', text: 'Hold to fill it, let go before it spills!' },
    mei: { kind: 'rise', text: 'Tap when all three lanterns are level!' }, anaya: { kind: 'copy', text: 'Watch his steps, then tap the same three!' },
};
