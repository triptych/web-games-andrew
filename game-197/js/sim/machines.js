// The ten machines. Each is one level: a board, its gadgets, its toy and three missions.
// map: . token  # no cell  B pop bumper  S spinner  H kickout hole  M magnet  D/E drop targets (two banks)
// colours: 0 red 1 yellow 2 green 3 blue 4 purple 5 white. up: tokens fall upwards. Goals: see GOALS.

export const GOALS = {
    color: { icon: '', name: (g, m) => `Clear ${m.tokens[g.c]}` }, bumper: { icon: '🔔', name: () => 'Bumper hits' }, bank: { icon: '🎯', name: () => 'Knock down a target bank' },
    toy: { icon: '🎪', name: (g, m) => `Wake ${m.toy.name}` }, spin: { icon: '🌀', name: () => 'Spinner turns' }, letters: { icon: '🔤', name: (g, m) => `Spell ${m.word}` },
    lamps: { icon: '💡', name: () => 'Light every lamp' }, turn: { icon: '💿', name: () => 'Spin a turntable' }, ice: { icon: '🧊', name: () => 'Crack the ice' }, saucer: { icon: '🕳️', name: () => 'Kickout awards' },
    special: { icon: '✨', name: () => 'Make special tokens' }, boo: { icon: '👻', name: () => 'Shoo the ghosts' }, magnet: { icon: '🧲', name: () => 'Fire a magnet' }, ball: { icon: '⚪', name: () => 'Tokens hit by the ball' }, egg: { icon: '🥚', name: () => 'Bring eggs down' },
};

export const MACHINES = [
    {
        id: 'sunny', stars: [12e6, 22e6], name: 'Sunny Side Up', year: 1981, swaps: 11, colors: [0, 1, 2, 3, 4], feed: 1, need: 12,
        toy: { name: 'Henrietta', does: 'lays three pop bumpers' }, mode: 'lay', tokens: ['pie', 'eggs', 'milkshakes', 'coffee', 'jam', 'doughnuts'],
        blurb: 'A roadside diner that never closes. Feed the hen eggs. Do not think about it.',
        map: ['.......', '.......', '..B.B..', '.......', '.......', '...S...', '.......', '#.....#'],
        missions: [{ name: 'BREAKFAST RUSH', goals: [{ k: 'color', c: 1, n: 20 }] }, { name: 'RING FOR SERVICE', goals: [{ k: 'bumper', n: 15 }] }, { name: 'LAST ORDERS', goals: [{ k: 'color', c: 0, n: 30 }, { k: 'toy', n: 2 }] }],
    },
    {
        id: 'camp', stars: [17e6, 28e6], name: 'Camp Firefly', year: 1982, swaps: 11, colors: [0, 1, 2, 3, 4], feed: 0, need: 13,
        toy: { name: 'Bruno', does: 'sets off four firefly lanes' }, mode: 'lanes', tokens: ['campfires', 'lanterns', 'tents', 'canoes', 'berries', 'marshmallows'],
        blurb: 'Two banks of drop targets and a bear who is very serious about marshmallows.',
        map: ['#.....#', '.......', 'D.....E', 'D..B..E', 'D.....E', '.......', '.......', '.......'],
        missions: [{ name: 'PITCH THE TENTS', goals: [{ k: 'bank', n: 1 }] }, { name: 'LIGHTS IN THE TREES', goals: [{ k: 'color', c: 1, n: 24 }, { k: 'color', c: 2, n: 24 }] }, { name: 'MIDNIGHT FEAST', goals: [{ k: 'bank', n: 3 }, { k: 'toy', n: 2 }] }],
    },
    {
        id: 'koi', stars: [22e6, 34e6], name: 'Koi Pond', year: 1983, swaps: 11, colors: [0, 1, 2, 3, 5], feed: 0, need: 13, word: 'KOI',
        toy: { name: 'Gama', does: 'eats every token of one colour' }, mode: 'eat', tokens: ['koi', 'lanterns', 'lily pads', 'teapots', 'irises', 'rice balls'],
        blurb: 'Light the lamps under the water. The frog will help, if there is something in it for him.',
        map: ['.......', '.......', '.......', 'S.....S', '.......', '.......', '.......', '#.....#'],
        lamps: ['.......', '.o...o.', '..o.o..', '...o...', '..o.o..', '.o...o.', '...o...', '.......'], letters: [[1, 6], [3, 0], [5, 6]],
        missions: [{ name: 'SAY IT WITH KOI', goals: [{ k: 'letters', n: 2 }] }, { name: 'LANTERN NIGHT', goals: [{ k: 'lamps', n: 10 }] }, { name: 'BIG LUNCH', goals: [{ k: 'toy', n: 2 }, { k: 'color', c: 0, n: 34 }] }],
    },
    {
        id: 'rink', stars: [33e6, 54e6], name: 'Starlight Rink', year: 1984, swaps: 11, colors: [0, 1, 2, 3, 4], feed: 4, need: 13, turns: [[1, 2], [4, 5]],
        toy: { name: 'Roxy', does: 'raises the playfield multiplier by 2' }, mode: 'disco', tokens: ['skates', 'boomboxes', 'sodas', 'tapes', 'mirrorballs', 'popcorn'],
        blurb: 'Tap a turntable to spin its four tokens. Couples’ skate in five minutes.',
        map: ['.......', '.......', '.......', '...S...', '.......', '.......', '.......', '.......'],
        missions: [{ name: 'DROP THE NEEDLE', goals: [{ k: 'turn', n: 3 }] }, { name: 'MIRRORBALL', goals: [{ k: 'color', c: 4, n: 22 }, { k: 'spin', n: 20 }] }, { name: 'COUPLES’ SKATE', goals: [{ k: 'special', n: 6 }, { k: 'toy', n: 1 }] }],
    },
    {
        id: 'snow', stars: [16e6, 33e6], name: 'Snowed Inn', year: 1985, swaps: 12, colors: [0, 1, 2, 3, 5], feed: 5, need: 13,
        toy: { name: 'Morris', does: 'ploughs the bottom two rows' }, mode: 'plough', tokens: ['mittens', 'bells', 'pines', 'snowflakes', 'hats', 'cocoa'],
        blurb: 'Frozen tokens can be matched but not moved. The yeti clears the road, eventually.',
        map: ['.......', '.......', '...H...', '.......', '.......', '.......', '.......', '.......'],
        ice: ['.......', '.......', '.......', '1.....1', '.1...1.', '..1.1..', '.1.1.1.', '1.1.1.1'],
        missions: [{ name: 'DIG OUT THE DOOR', goals: [{ k: 'ice', n: 6 }] }, { name: 'ROOM SERVICE', goals: [{ k: 'saucer', n: 1 }, { k: 'color', c: 5, n: 20 }] }, { name: 'CLEAR THE ROAD', goals: [{ k: 'ice', n: 7 }, { k: 'toy', n: 1 }] }],
    },
    {
        id: 'deep', stars: [14e6, 30e6], name: 'Deep Sea Disco', year: 1986, swaps: 11, colors: [0, 1, 2, 3, 4], feed: 4, need: 13, belts: [[3, 1], [6, -1]],
        toy: { name: 'Otto', does: 'drums on eight tokens at once' }, mode: 'drum', tokens: ['crabs', 'submarines', 'seahorses', 'whales', 'jellyfish', 'shells'],
        blurb: 'Two currents carry their rows one step after every swap. Plan ahead, or go with the flow.',
        map: ['#.....#', '.......', '...B...', '.......', '.......', '.B...B.', '.......', '.......'],
        missions: [{ name: 'SOUND CHECK', goals: [{ k: 'special', n: 5 }] }, { name: 'RISING TIDE', goals: [{ k: 'color', c: 3, n: 26 }, { k: 'bumper', n: 16 }] }, { name: 'DRUM SOLO', goals: [{ k: 'toy', n: 2 }, { k: 'color', c: 4, n: 30 }] }],
    },
    {
        id: 'tea', stars: [20e6, 31e6], name: 'Tea with Ghosts', year: 1987, swaps: 12, colors: [0, 1, 2, 3, 4], feed: 1, need: 13, boos: 5,
        toy: { name: 'Miss Vapour', does: 'shoos the ghosts and gathers one colour' }, mode: 'party', tokens: ['toffee apples', 'candles', 'potions', 'moons', 'witch hats', 'teacups'],
        blurb: 'Uninvited guests keep taking seats. Match beside one to send it off politely.',
        map: ['.......', '.......', '.......', '.H...H.', '.......', '.......', '.......', '#.....#'],
        missions: [{ name: 'WHO INVITED YOU', goals: [{ k: 'boo', n: 10 }] }, { name: 'ONE LUMP OR TWO', goals: [{ k: 'saucer', n: 3 }] }, { name: 'THE WITCHING HOUR', goals: [{ k: 'boo', n: 16 }, { k: 'toy', n: 2 }] }],
    },
    {
        id: 'moon', stars: [17e6, 28e6], name: 'Moon Mice', year: 1988, swaps: 11, colors: [0, 1, 2, 3, 5], feed: 1, need: 13, up: true,
        toy: { name: 'Captain Crumb', does: 'launches a free three-ball multiball' }, mode: 'launch', tokens: ['rockets', 'cheese', 'cacti', 'planets', 'saucers', 'helmets'],
        blurb: 'No gravity to speak of, so tokens fall up. Charge a magnet, then tap it.',
        map: ['#.....#', '.......', '.......', '.M...M.', '.......', '.......', '.......', '.......'],
        missions: [{ name: 'POWER TO THE COILS', goals: [{ k: 'magnet', n: 2 }] }, { name: 'ONE SMALL STEP', goals: [{ k: 'ball', n: 25 }] }, { name: 'CHEESE RUN', goals: [{ k: 'color', c: 1, n: 36 }, { k: 'toy', n: 2 }] }],
    },
    {
        id: 'dragon', stars: [17e6, 29e6], name: 'Dragon Drop', year: 1989, swaps: 12, colors: [0, 1, 2, 3, 4], feed: 0, need: 13, eggs: 2,
        toy: { name: 'Cinder', does: 'breathes fire across the board' }, mode: 'fire', tokens: ['shields', 'crowns', 'vines', 'helmets', 'spellbooks', 'towers'],
        blurb: 'Clear the tokens under an egg to bring it down safely. She is counting them.',
        map: ['.......', '.......', '.......', 'D.....E', 'D..S..E', '.......', '.......', '.......'],
        missions: [{ name: 'FIRST CLUTCH', goals: [{ k: 'egg', n: 2 }] }, { name: 'STORM THE GATE', goals: [{ k: 'bank', n: 2 }] }, { name: 'ALL HOME SAFE', goals: [{ k: 'egg', n: 3 }, { k: 'toy', n: 1 }] }],
    },
    {
        id: 'lucky', stars: [75e6, 105e6], name: 'Lucky Tilt', year: 1990, swaps: 12, colors: [0, 1, 2, 3, 4, 5], feed: 1, need: 12, word: 'LUCK', turns: [[0, 6], [5, 6]],
        toy: { name: 'Tilt', does: 'grants two wishes' }, mode: 'wish', tokens: ['darumas', 'coins', 'clovers', 'fish', 'pouches', 'dice'],
        blurb: 'The first machine in the arcade and the last one fixed. It has a bit of everything in it.',
        map: ['.......', '.......', 'D..B..E', 'D.....E', '...M...', '.......', '...H...', '.......'], letters: [[1, 1], [2, 5], [4, 5], [5, 1]],
        missions: [{ name: 'COUNT YOUR BLESSINGS', goals: [{ k: 'letters', n: 1 }, { k: 'bank', n: 1 }] }, { name: 'MAKE A WISH', goals: [{ k: 'toy', n: 1 }, { k: 'saucer', n: 1 }] }, { name: 'WIZARD MODE', goals: [{ k: 'special', n: 7 }, { k: 'ball', n: 25 }] }],
    },
];
export const machine = (id) => MACHINES.find((m) => m.id === id);
