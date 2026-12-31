// The ten machines. Each is one level: a board, its gadgets, its toy and three missions.
// map: . token  # a solid plastic  ~ open space B pop bumper  S spinner  H kickout hole  M magnet  D/E drop targets (two banks)
// colours: 0 red 1 yellow 2 green 3 blue 4 purple 5 white. up: tokens fall upwards. Goals: see GOALS.

const some = (n, one, many = `${one}s`) => (n === 1 ? one : `<b>${n}</b> ${many}`);
/** Goals: a picture and a sentence for how many are left. */
const ODD = { 'lily pads': 'lily pad', irises: 'iris', koi: 'koi', coffee: 'coffee', jam: 'jam', popcorn: 'popcorn', cocoa: 'cocoa', cheese: 'cheese', cacti: 'cactus', jellyfish: 'jellyfish', fish: 'fish', dice: 'die', pouches: 'pouch', boomboxes: 'boombox', pies: 'pie', berries: 'berry' };
/** One of a token whose name is written in the plural. */
export const one = (t) => ODD[t] ?? t.replace(/ies$/, 'y').replace(/s$/, '');
/** Short names for the run card and the scoreboard. */
export const ERRAND = { orbit: 'Orbit', bridge: 'Bridge', hole: 'Sink the ball', toast: 'Toaster', cups: 'Teacups', shots: 'Flashing arrows', jackpot: 'Jackpots', ball: 'Tokens hit', bumper: 'Bumpers' };
export const GOALS = {
    color: { name: (g, m, n = g.n) => `Clear ${n === 1 ? `one more ${one(m.tokens[g.c])}` : `<b>${n}</b> ${m.tokens[g.c]}`}` }, bumper: { name: (g, m, n = g.n) => `Hit bumpers <b>${n}</b> time${n === 1 ? '' : 's'}` }, bank: { name: (g, m, n = g.n) => `Knock down ${some(n, 'a target bank', 'target banks')}` },
    toy: { name: (g, m, n = g.n) => `Wake ${m.toy.name}${n > 1 ? ` <b>${n}</b> times` : ''}` }, spin: { name: (g, m, n = g.n) => `Turn a spinner <b>${n}</b> time${n === 1 ? '' : 's'}` }, letters: { name: (g, m, n = g.n) => `Spell ${m.word}${n > 1 ? ` <b>${n}</b> times` : ''}` },
    lamps: { name: (g, m, n = g.n) => `Light ${some(n, 'the last lamp', 'lamps')}` }, turn: { name: (g, m, n = g.n) => `Spin turntables <b>${n}</b> time${n === 1 ? '' : 's'}` }, ice: { name: (g, m, n = g.n) => `Crack ${some(n, 'one more ice', 'pieces of ice')}` }, saucer: { name: (g, m, n = g.n) => `Win ${some(n, 'a kickout award', 'kickout awards')}` },
    toast: { name: (g, m, n = g.n) => `Hit the toaster <b>${n}</b> time${n === 1 ? '' : 's'}` }, orbit: { name: (g, m, n = g.n) => `Shoot ${some(n, 'the orbit', 'orbits')}` }, hole: { name: (g, m, n = g.n) => `Sink ${some(n, 'the ball', 'balls')} in the ${{ pond: 'side pond', crater: 'crater', well: 'well' }[m.low]}` },
    chain: { name: (g, m, n = g.n) => `Make ${some(n, 'a chain of four', 'chains of four')}` }, cups: { name: (g, m, n = g.n) => `Send the ball through the teacups <b>${n}</b> time${n === 1 ? '' : 's'}` }, bridge: { name: (g, m, n = g.n) => `Storm the bridge <b>${n}</b> time${n === 1 ? '' : 's'}` },
    shots: { name: (g, m, n = g.n) => `Shoot ${some(n, 'a flashing arrow', 'flashing arrows')}` },
    jackpot: { name: (g, m, n = g.n) => `Shoot ${some(n, 'a jackpot', 'jackpots')}` },
    pair: { name: (g, m, n = g.n) => `Swap ${some(n, 'two specials together', 'pairs of specials')}` }, big: { name: (g, m, n = g.n) => `Make ${some(n, 'a combo of 14', 'combos of 14')}` },
    special: { name: (g, m, n = g.n) => `Make ${some(n, 'a special token', 'special tokens')}` }, boo: { name: (g, m, n = g.n) => `Shoo ${some(n, 'one more ghost', 'ghosts')}` }, magnet: { name: (g, m, n = g.n) => `Fire ${some(n, 'a magnet', 'magnets')}` }, ball: { name: (g, m, n = g.n) => `Hit <b>${n}</b> tokens with the ball` }, egg: { name: (g, m, n = g.n) => `Bring down ${some(n, 'an egg', 'eggs')}` },
};
/** The same without markup. */
export const say = (g, m, n = g.n) => GOALS[g.k].name(g, m, n).replace(/<[^>]*>/g, '');

export const MACHINES = [
    {
        id: 'sunny', news: ['bumper', 'pop bumpers. Match beside one three times and it blows.'], luck: 0.06, live: 0.86, pay: 0.29, low: 'toaster', feats: ['toy2', 'run30', 'skill'], stars: [14e6, 40e6], name: 'Sunny Side Up', year: 1981, swaps: 11, colors: [0, 1, 2, 3, 4], feed: 1, need: 12,
        toy: { name: 'Henrietta', does: 'lays three pop bumpers' }, mode: 'lay', tokens: ['pies', 'eggs', 'milkshakes', 'coffee', 'jam', 'doughnuts'],
        blurb: 'A roadside diner that never closes. Feed the hen eggs. Do not think about it.',
        trick: 'flip', ballTip: 'Hit Henrietta twice and she flips you a second ball.', map: ['.......', '.......', '..B.B..', '.......', '.......', '...S...', '.......', '#.....#'],
        missions: [{ name: 'BREAKFAST RUSH', goals: [{ k: 'color', c: 1, n: 14 }] }, { name: 'RING FOR SERVICE', goals: [{ k: 'bumper', n: 18 }, { k: 'shots', n: 1 }] }, { name: 'LAST ORDERS', goals: [{ k: 'color', c: 0, n: 56 }, { k: 'toast', n: 1 }] }],
    },
    {
        id: 'camp', tire: -4, news: ['bank', 'drop targets. Knock down a whole side for a bank.'], sig: { k: 'jar', name: 'firefly jar', does: 'clears what is round it, then lights four more of its colour' }, luck: 0.18, live: 0.82, pay: 0.44, low: 'orbit', feats: ['bank3', 'shots3', 'calm'], stars: [21e6, 50e6], name: 'Camp Firefly', year: 1982, swaps: 11, colors: [0, 1, 2, 3, 4], feed: 0, need: 13,
        toy: { name: 'Bruno', does: 'sets off four firefly lanes' }, mode: 'lanes', tokens: ['campfires', 'lanterns', 'tents', 'canoes', 'berries', 'marshmallows'],
        blurb: 'Two banks of drop targets and a bear who is very serious about marshmallows.',
        trick: 'fire', ballTip: 'Hit Bruno and the ball catches fire for a while.', map: ['#.....#', '.......', '.......', 'D..B..E', 'D.....E', 'D.....E', '..#.#..', '..#.#..'],
        missions: [{ name: 'PITCH THE TENTS', goals: [{ k: 'bank', n: 2 }] }, { name: 'TREE LIGHTS', goals: [{ k: 'color', c: 1, n: 33 }, { k: 'pair', n: 1 }] }, { name: 'MIDNIGHT FEAST', goals: [{ k: 'bank', n: 6 }, { k: 'orbit', n: 2 }] }],
    },
    {
        id: 'koi', news: ['lamps', 'lamps to light and letters to collect under the tokens.'], luck: 0.12, live: 1.1, pay: 0.89, low: 'pond', feats: ['letters3', 'swallow3', 'run30'], stars: [44e6, 62e6], name: 'Koi Pond', year: 1983, swaps: 11, colors: [0, 1, 2, 3, 5], feed: 0, need: 13, word: 'KOI',
        toy: { name: 'Gama', does: 'eats every token of one colour' }, mode: 'eat', tokens: ['koi', 'lanterns', 'lily pads', 'teapots', 'irises', 'rice balls'],
        blurb: 'Light the lamps under the water. The frog will help, if there is something in it for him.',
        trick: 'swallow', toyAt: [3.5, 4], ballTip: 'Gama swallows the ball and spits it back out.', map: ['.......', '.......', '.......', 'S.~~~.S', '..~~~..', '.......', '.......', '#.....#'],
        lamps: ['.......', '.o.o.o.', '..o.o..', '.......', '.......', '..o.o..', '.o.o.o.', '.......'], letters: [[0, 1], [3, 0], [6, 1]],
        missions: [{ name: 'SAY IT WITH KOI', goals: [{ k: 'letters', n: 2 }] }, { name: 'LANTERN NIGHT', goals: [{ k: 'lamps', n: 10 }] }, { name: 'BIG LUNCH', goals: [{ k: 'color', c: 0, n: 50 }, { k: 'hole', n: 1 }] }],
    },
    {
        id: 'rink', news: ['turn', 'turntables. Tap the hub to spin four tokens for free.'], sig: { k: 'record', name: 'record', does: 'clears the groove two tokens out, all the way round' }, luck: 0.12, live: 0.68, pay: 0.29, low: 'flip3', feats: ['turns8', 'disco5', 'field5'], stars: [35e6, 75e6], name: 'Starlight Rink', year: 1984, swaps: 11, colors: [0, 1, 2, 3, 4], feed: 4, need: 13, turns: [[1, 3], [4, 3]],
        toy: { name: 'Roxy', does: 'raises the playfield multiplier by 2' }, mode: 'disco', tokens: ['skates', 'boomboxes', 'sodas', 'tapes', 'mirrorballs', 'popcorn'],
        blurb: 'Tap a turntable to spin its four tokens. Couples’ skate in five minutes.',
        trick: 'disco', ballTip: 'Keep the ball off the floor and into the moving mirrorball.', map: ['#.....#', '...S...', '.......', '...#...', '...#...', '.......', '.......', '#.....#'],
        missions: [{ name: 'DROP THE NEEDLE', goals: [{ k: 'turn', n: 2 }, { k: 'spin', n: 6 }] }, { name: 'MIRRORBALL', goals: [{ k: 'color', c: 4, n: 32 }, { k: 'shots', n: 4 }] }, { name: 'COUPLES’ SKATE', goals: [{ k: 'special', n: 12 }, { k: 'chain', n: 2 }] }],
    },
    {
        id: 'snow', news: ['ice', 'ice. Frozen tokens can be matched, but not moved.'], sig: { k: 'snowball', name: 'snowball', does: 'rolls to the far side and grows as it goes' }, luck: 0.14, live: 0.42, pay: 0.82, low: 'post', feats: ['ice20', 'toy2', 'ball2'], stars: [39e6, 90e6], name: 'Snowed Inn', year: 1985, swaps: 11, colors: [0, 1, 2, 3, 5], feed: 5, need: 13,
        toy: { name: 'Morris', does: 'ploughs two rows, wherever you point' }, mode: 'plough', tokens: ['mittens', 'bells', 'pines', 'snowflakes', 'hats', 'cocoa'],
        blurb: 'Frozen tokens can be matched but not moved. The yeti clears the road, eventually.',
        trick: 'snowball', ballTip: 'The ball picks up snow and grows with every token.', map: ['###.###', '##...##', '#.....#', '...H...', '.......', '.......', '.......', '.......'],
        ice: ['.......', '.......', '.......', '1.....1', '.1...1.', '..1.1..', '.1.1.1.', '1.1.1.1'],
        missions: [{ name: 'DIG OUT THE DOOR', goals: [{ k: 'ice', n: 7 }] }, { name: 'ROOM SERVICE', goals: [{ k: 'saucer', n: 2 }, { k: 'color', c: 5, n: 48 }] }, { name: 'CLEAR THE ROAD', goals: [{ k: 'ice', n: 6 }, { k: 'toy', n: 1 }] }],
    },
    {
        id: 'deep', news: ['bumper', 'a current that carries two rows along after every swap.'], luck: 0.1, live: 0.43, pay: 1.1, low: 'captive', feats: ['silver2', 'shots3', 'bonus5'], stars: [39e6, 108e6], name: 'Deep Sea Disco', year: 1986, swaps: 11, colors: [0, 1, 2, 3, 4], feed: 4, need: 13, belts: [[3, 1], [6, -1]],
        toy: { name: 'Otto', does: 'drums on nine tokens at once' }, mode: 'drum', tokens: ['crabs', 'submarines', 'seahorses', 'whales', 'jellyfish', 'shells'],
        blurb: 'Two currents carry their rows one step after every swap. Plan ahead, or go with the flow.',
        trick: 'current', ballTip: 'The currents push the ball too.', map: ['#.....#', '.......', '..B.B..', '.......', '#..#..#', '.......', '.......', '##...##'],
        missions: [{ name: 'SOUND CHECK', goals: [{ k: 'special', n: 4 }] }, { name: 'RISING TIDE', goals: [{ k: 'color', c: 3, n: 60 }, { k: 'pair', n: 2 }, { k: 'shots', n: 2 }] }, { name: 'DRUM SOLO', goals: [{ k: 'toy', n: 2 }, { k: 'color', c: 4, n: 77 }] }],
    },
    {
        id: 'tea', news: ['boo', 'ghosts that get in the way. Match beside them.'], sig: { k: 'potion', name: 'potion', does: 'clears a cross and turns the tokens beyond it to its own colour' }, luck: 0.22, live: 0.55, pay: 0.54, low: 'ghostpost', feats: ['boo25', 'cups3', 'ball2'], stars: [54e6, 130e6], name: 'Tea with Ghosts', year: 1987, swaps: 11, colors: [0, 1, 2, 3, 4], feed: 1, need: 13, boos: 5,
        toy: { name: 'Miss Vapour', does: 'shoos the ghosts and gathers one colour' }, mode: 'party', tokens: ['toffee apples', 'candles', 'potions', 'moons', 'witch hats', 'teacups'],
        blurb: 'Uninvited guests keep taking seats. Match beside one to send it off politely.',
        trick: 'cups', ballTip: 'Into one teacup and out of the other.', map: ['.......', '.......', '...#...', '.H.#.H.', '...#...', '.......', '.......', '#.....#'],
        missions: [{ name: 'WHO INVITED YOU', goals: [{ k: 'boo', n: 10 }] }, { name: 'ONE LUMP OR TWO', goals: [{ k: 'saucer', n: 5 }, { k: 'shots', n: 2 }] }, { name: 'WITCHING HOUR', goals: [{ k: 'boo', n: 68 }, { k: 'cups', n: 3 }] }],
    },
    {
        id: 'moon', coil: 2, news: ['magnet', 'magnets, and tokens that fall upwards.'], sig: { k: 'rocket', name: 'rocket', does: 'clears its column, and three wide above it' }, luck: 0.28, live: 0.32, pay: 0.74, low: 'crater', feats: ['magnet4', 'lanes', 'run40'], stars: [86e6, 155e6], name: 'Moon Mice', year: 1988, swaps: 11, colors: [0, 1, 2, 3, 5], feed: 1, need: 13, up: true,
        toy: { name: 'Captain Crumb', does: 'launches a free three-ball multiball' }, mode: 'launch', tokens: ['rockets', 'cheese', 'cacti', 'planets', 'saucers', 'helmets'],
        blurb: 'No gravity to speak of, so tokens fall up. Charge a magnet, then tap it.',
        trick: 'lowg', toyAt: [6.05, 4], ballTip: 'The ball floats for its first few seconds. Use them.', map: ['##...##', '#.....#', '.....~~', '.M...~~', '.....~~', '.....~~', '#.M...#', '##...##'],
        missions: [{ name: 'COIL POWER', goals: [{ k: 'magnet', n: 1 }] }, { name: 'ONE SMALL STEP', goals: [{ k: 'ball', n: 190 }, { k: 'shots', n: 3 }] }, { name: 'CHEESE RUN', goals: [{ k: 'color', c: 1, n: 84 }, { k: 'big', n: 1 }, { k: 'magnet', n: 4 }, { k: 'hole', n: 1 }] }],
    },
    {
        id: 'dragon', tire: -2, news: ['egg', 'eggs to bring down to the bottom row.'], luck: 0.24, live: 0.23, pay: 2.1, low: 'bridge', feats: ['egg8', 'shots3', 'calm'], stars: [66e6, 185e6], name: 'Dragon Drop', year: 1989, swaps: 11, colors: [0, 1, 2, 3, 4], feed: 0, need: 13, eggs: 2,
        toy: { name: 'Cinder', does: 'breathes fire across the board' }, mode: 'fire', tokens: ['shields', 'crowns', 'vines', 'helmets', 'spellbooks', 'towers'],
        blurb: 'Clear the tokens under an egg to bring it down safely. She is counting them.',
        trick: 'eggs', ballTip: 'The ball knocks an egg one step nearer home.', map: ['#.#.#.#', '.......', '.......', 'D.....E', 'D..S..E', '.......', '...~...', '..~~~..'],
        missions: [{ name: 'FIRST CLUTCH', goals: [{ k: 'egg', n: 4 }] }, { name: 'STORM THE GATE', goals: [{ k: 'bank', n: 5 }, { k: 'color', c: 1, n: 44 }] }, { name: 'ALL HOME SAFE', goals: [{ k: 'egg', n: 9 }, { k: 'bridge', n: 6 }] }],
    },
    {
        id: 'lucky', tire: -4, news: ['jackpot', 'a bit of everything. Good luck.'], chargeX: 0.8, luck: 0.28, live: 0.46, pay: 0.5, low: 'well', feats: ['jackpot', 'silver2', 'field5'], stars: [162e6, 225e6], name: 'Lucky Tilt', year: 1990, swaps: 12, colors: [0, 1, 2, 3, 4, 5], feed: 1, need: 12, word: 'LUCK', turns: [[1, 6], [4, 6]],
        toy: { name: 'Tilt', does: 'grants two wishes' }, mode: 'wish', tokens: ['darumas', 'coins', 'clovers', 'fish', 'pouches', 'dice'],
        blurb: 'The first machine in the arcade and the last one fixed. It has a bit of everything in it.',
        trick: 'wish', ballTip: 'Every hit on Tilt grants the ball a wish.', map: ['#..#..#', '.......', 'D..B..E', 'D.....E', '#..M..#', '.......', '...H...', '#..#..#'], letters: [[1, 1], [2, 5], [4, 5], [5, 1]],
        missions: [{ name: 'BLESSINGS', goals: [{ k: 'letters', n: 2 }, { k: 'bank', n: 1 }] }, { name: 'MAKE A WISH', goals: [{ k: 'toy', n: 2 }, { k: 'saucer', n: 2 }] }, { name: 'WIZARD MODE', goals: [{ k: 'special', n: 18 }, { k: 'jackpot', n: 4 }] }],
    },
];
/** The B sides: a second board for each machine, opened by two stars on the first. Same art and toy, another layout and other missions. */
const SIDES = {
    sunny: { title: 'Night Shift', live: 0.45, pay: 0.62, swaps: 10, stars: [18e6, 46e6], map: ['#.....#', '.......', '.B...B.', '...S...', '.......', '..B.B..', '.......', '.......'], missions: [{ name: 'FRESH COFFEE', goals: [{ k: 'bumper', n: 12 }] }, { name: 'PIE OF THE DAY', goals: [{ k: 'color', c: 0, n: 66 }, { k: 'toy', n: 1 }] }, { name: 'CLOSING TIME', goals: [{ k: 'special', n: 6 }, { k: 'spin', n: 17 }] }] },
    camp: { title: 'Rainy Day', live: 0.73, pay: 0.79, swaps: 10, stars: [35e6, 57e6], map: ['.......', 'D.....E', 'D..S..E', 'D.....E', '#..#..#', '.......', '.......', '##...##'], missions: [{ name: 'DIG A TRENCH', goals: [{ k: 'bank', n: 2 }] }, { name: 'DRY FIREWOOD', goals: [{ k: 'color', c: 0, n: 40 }, { k: 'special', n: 6 }] }, { name: 'RAINBOW', goals: [{ k: 'bank', n: 3 }, { k: 'toy', n: 2 }] }] },
    koi: { title: 'Moon Viewing', live: 0.67, pay: 0.66, swaps: 11, stars: [37e6, 71e6], map: ['..#.#..', '.......', '.......', 'B.~~~.B', '..~~~..', '.......', '.......', '.......'], lamps: ['.......', '.......', 'o.o.o.o', '.......', '.......', '.o...o.', 'o.....o', '.......'], letters: [[1, 1], [3, 6], [5, 1]], missions: [{ name: 'PAPER LANTERNS', goals: [{ k: 'lamps', n: 8 }] }, { name: 'WRITE A POEM', goals: [{ k: 'letters', n: 2 }] }, { name: 'MIDNIGHT SNACK', goals: [{ k: 'toy', n: 3 }, { k: 'bumper', n: 12 }] }] },
    rink: { title: 'All-Night Skate', live: 0.49, pay: 0.92, swaps: 11, stars: [62e6, 86e6], map: ['.......', '...#...', '...#...', '...S...', '.......', '...#...', '...#...', '.......'], turns: [[0, 1], [5, 1], [0, 5], [5, 5]], missions: [{ name: 'FOUR DECKS', goals: [{ k: 'turn', n: 4 }] }, { name: 'SLOW DANCE', goals: [{ k: 'color', c: 4, n: 26 }, { k: 'special', n: 4 }] }, { name: 'LIGHTS UP', goals: [{ k: 'toy', n: 1 }, { k: 'spin', n: 20 }] }] },
    snow: { title: 'Avalanche', live: 0.47, pay: 0.43, swaps: 10, stars: [62e6, 103e6], map: ['.......', '.......', '..H.H..', '#.....#', '##...##', '#.....#', '.......', '.......'], ice: ['1.....1', '.1...1.', '.......', '.......', '.......', '.......', '1.1.1.1', '1111111'], missions: [{ name: 'RING THE BELLS', goals: [{ k: 'saucer', n: 2 }] }, { name: 'SHOVEL', goals: [{ k: 'ice', n: 18 }] }, { name: 'COCOA FOR ALL', goals: [{ k: 'color', c: 5, n: 38 }, { k: 'toy', n: 3 }] }] },
    deep: { title: 'Undertow', live: 0.62, pay: 0.27, swaps: 10, stars: [43e6, 124e6], belts: [[1, 1], [3, -1], [5, 1]], map: ['.......', '.......', '#.....#', '.......', '#.....#', '.......', '...B...', '.......'], missions: [{ name: 'WHALE SONG', goals: [{ k: 'color', c: 3, n: 44 }] }, { name: 'REMIX', goals: [{ k: 'special', n: 22 }] }, { name: 'ENCORE', goals: [{ k: 'toy', n: 4 }, { k: 'bumper', n: 35 }] }] },
    tea: { title: 'Second Pot', chargeX: 0.7, live: 0.35, pay: 0.56, swaps: 10, stars: [108e6, 150e6], map: ['#.....#', '.......', '.H...H.', '...#...', '.......', '.H...H.', '.......', '##...##'], missions: [{ name: 'MORE GUESTS', goals: [{ k: 'boo', n: 8 }] }, { name: 'POUR', goals: [{ k: 'saucer', n: 4 }, { k: 'color', c: 1, n: 60 }] }, { name: 'LAST TRAIN HOME', goals: [{ k: 'boo', n: 51 }, { k: 'toy', n: 5 }] }] },
    moon: { title: 'Far Side', live: 0.22, pay: 0.66, swaps: 9, stars: [63e6, 178e6], map: ['#.....#', '.......', '..M..~~', '.....~~', 'M....~~', '.....~~', '..M....', '#.....#'], missions: [{ name: 'THREE COILS', goals: [{ k: 'magnet', n: 4 }] }, { name: 'CHEESE MINE', goals: [{ k: 'color', c: 1, n: 90 }] }, { name: 'SPLASHDOWN', goals: [{ k: 'ball', n: 110 }, { k: 'toy', n: 2 }] }] },
    dragon: { title: 'Siege', live: 0.31, pay: 3.1, swaps: 9, stars: [90e6, 213e6], eggs: 3, map: ['.......', '#.....#', '.......', 'D..#..E', 'D.....E', '...S...', '.......', '#.#.#.#'], missions: [{ name: 'EGG RUN', goals: [{ k: 'egg', n: 4 }] }, { name: 'SHIELD WALL', goals: [{ k: 'bank', n: 2 }, { k: 'color', c: 0, n: 78 }] }, { name: 'HATCHING DAY', goals: [{ k: 'egg', n: 5 }, { k: 'toy', n: 2 }] }] },
    lucky: { title: 'Double or Nothing', live: 0.35, pay: 1.1, swaps: 10, stars: [186e6, 259e6], map: ['...#...', '.......', '..B.B..', '.......', 'D.....E', 'D..H..E', 'D.....E', '#.....#'], letters: [[0, 1], [6, 1], [1, 3], [5, 3]], turns: [[1, 6], [4, 6]], missions: [{ name: 'BEGINNER’S LUCK', goals: [{ k: 'letters', n: 1 }, { k: 'bumper', n: 14 }] }, { name: 'HOT HAND', goals: [{ k: 'bank', n: 2 }, { k: 'saucer', n: 1 }] }, { name: 'ALL IN', goals: [{ k: 'special', n: 6 }, { k: 'toy', n: 1 }] }] },
};
export const side = (id) => SIDES[id];
export const machine = (id) => MACHINES.find((m) => m.id === id);

/** Twists for the daily machine. Each one changes a few of the machine's own numbers. */
export const MODS = {
    surge: { name: 'Power surge', text: 'The plunger charges twice as fast.', chargeX: 2 }, hungry: { name: 'Hungry toys', text: 'The toy needs half as much to eat.', needX: 0.5 }, haunted: { name: 'Haunted', text: 'Ghosts have got into this machine too.', boos: 4 }, light: { name: 'Low gravity', text: 'The ball hangs in the air.', lowg: true },
    silver: { name: 'Silver rain', text: 'A silverball drops every fourth swap.', silver: 4 }, tight: { name: 'Short balls', text: 'Eight swaps a ball, but the playfield starts at X3.', swaps: 8, startX: 3 },
    b: { name: 'B side', text: 'Another board and other missions.', side: true },
    wizard: { name: 'Wizard mode', text: 'Bigger missions and fewer swaps. The plunger starts charged and the playfield starts at X2.', harder: 1.45, less: 2, startX: 2, startCharge: 100 },
};
const COUNTED = { shots: 1, orbit: 1, hole: 1, chain: 1, bank: 1, letters: 1, turn: 2, magnet: 1, saucer: 1, toy: 1, egg: 2 }, made = new Map();
/** The rules in force for a game: its machine, with today's twist on top. */
export function rule(G) {
    const key = `${G.m}|${G.mod || ''}`; if (made.has(key)) return made.get(key); const m = machine(G.m), x = MODS[G.mod]; let r = m;
    if (x) { const { name, text, harder, less, needX, side: B, ...o } = x; void name; void text; r = { ...m, ...(B ? { lamps: null, letters: null, turns: null, ice: null, ...SIDES[m.id] } : {}), ...o }; if (needX) r.need = Math.ceil(m.need * needX); if (less) r.swaps = m.swaps - less; if (harder) r.missions = m.missions.map((M) => ({ ...M, goals: M.goals.map((g) => ({ ...g, n: g.k === 'lamps' ? g.n : COUNTED[g.k] ? g.n + COUNTED[g.k] : Math.ceil(g.n * harder) })) })); }
    made.set(key, r); return r;
}

/** Small challenges, three a machine. at(stat, game) says whether it was done by the end of the game. */
export const FEATS = {
    toy2: ['Wake the toy twice on one ball', (s) => s.toyBall >= 2], run30: ['Clear 90 tokens in one ball run', (s) => s.run >= 90], run40: ['Clear 130 tokens in one ball run', (s) => s.run >= 130], skill: ['Land two skill shots', (s) => s.skill >= 2], shots3: ['Hit three lit shots', (s) => s.shots >= 3], jackpot: ['Hit a jackpot shot', (s) => s.jackpot >= 1], calm: ['Clear it without a nudge', (s, G) => G.phase === 'won' && !s.nudge], ball2: ['Clear it before the last ball', (s, G) => G.phase === 'won' && G.ball < 3],
    bank3: ['Knock down five target banks', (s) => s.bank >= 5], letters3: ['Spell the word three times', (s) => s.letters >= 3], swallow3: ['Get the ball eaten three times', (s) => s.swallow >= 3], turns8: ['Spin the turntables eight times', (s) => s.turn >= 8], disco5: ['Hit the mirrorball five times', (s) => s.disco >= 5], field5: ['Raise the playfield to X5', (s) => s.field >= 5], ice20: ['Crack 20 ice', (s) => s.ice >= 20], silver2: ['Make two silverballs', (s) => s.silver >= 2],
    bonus5: ['Raise the bonus to X3', (s) => s.bonus >= 3], boo25: ['Shoo 30 ghosts', (s) => s.boo >= 30], cups3: ['Send the ball through the cups three times', (s) => s.cups >= 3], magnet4: ['Fire four magnets', (s) => s.magnet >= 4], lanes: ['Light all seven rollover lanes', (s) => s.lanes >= 1], egg8: ['Bring eight eggs home', (s) => s.egg >= 8],
};
export const feats = (G) => machine(G.m).feats.filter((k) => FEATS[k][1](G.stat, G));
