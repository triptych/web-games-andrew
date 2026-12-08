// The museum: rooms, things, the words the adventure understands, and the walkthrough the
// planner (hint, bot and the muse) follows. Pure data and small pure functions of G.
//
// Text is written for the log: *word* renders in italics, [WORD] as a word chip.

// ------------------------------------------------------------------ directions
export const DIR_WORDS = {
    north: 'n', south: 's', east: 'e', west: 'w', up: 'u', down: 'd',
    northward: 'n', southward: 's', eastward: 'e', westward: 'w',
    upstairs: 'u', downstairs: 'd', ascend: 'u', descend: 'd', upward: 'u', downward: 'd',
};
export const DIR_NAME = { n: 'north', s: 'south', e: 'east', w: 'west', u: 'up', d: 'down' };
export const DIR_OPTIONS = {
    n: ['north', 'northward'], s: ['south', 'southward'], e: ['east', 'eastward'], w: ['west', 'westward'],
    u: ['up', 'upstairs', 'ascend', 'climb', 'upward'], d: ['down', 'downstairs', 'descend', 'climb', 'downward'],
};

// ------------------------------------------------------------------ verbs (first word of a command)
export const VERBS = {
    look: ['look', 'see', 'examine', 'inspect', 'search', 'view', 'watch', 'study', 'check', 'explore'],
    read: ['read', 'decipher', 'translate', 'skim'],
    take: ['take', 'get', 'grab', 'steal', 'nab', 'snatch', 'collect', 'pocket', 'fetch', 'pick', 'gather', 'carry', 'lift'],
    drop: ['drop', 'dump', 'discard'],
    light: ['light', 'ignite', 'burn', 'kindle', 'strike', 'spark', 'fire'],
    feed: ['feed', 'give', 'offer', 'share', 'treat'],
    open: ['open', 'unlock', 'unseal', 'pry'],
    close: ['close', 'shut', 'lock', 'seal'],
    wind: ['wind', 'crank', 'turn', 'twist', 'rewind', 'twirl', 'rotate', 'spin'],
    pull: ['pull', 'yank', 'tug', 'heave', 'drag', 'lower'],
    push: ['push', 'press', 'shove', 'nudge', 'raise'],
    put: ['put', 'insert', 'fit', 'place', 'install', 'mount', 'screw', 'attach', 'set', 'fix', 'repair'],
    gaze: ['gaze', 'peer', 'squint', 'observe', 'peek', 'peep', 'stare', 'glance'],
    say: ['say', 'speak', 'shout', 'whisper', 'yell', 'utter', 'call', 'answer', 'chant', 'tell', 'cry', 'scream', 'announce', 'declare', 'pronounce', 'spell'],
    go: ['go', 'walk', 'run', 'head', 'enter', 'move', 'travel', 'step', 'stroll', 'wander', 'tiptoe', 'hurry'],
    climb: ['climb', 'scale', 'clamber'],
    pet: ['pet', 'stroke', 'pat', 'cuddle', 'hug', 'scratch', 'tickle', 'kiss', 'love'],
    wake: ['wake', 'awake', 'rouse', 'waken', 'awaken'],
    eat: ['eat', 'taste', 'lick', 'bite', 'chew', 'drink', 'nibble', 'munch'],
    hint: ['hint', 'help', 'clue', 'advice'],
    wait: ['wait', 'rest', 'sit', 'sleep', 'nap', 'pause', 'relax', 'stay', 'dream', 'yawn'],
    listen: ['listen', 'hear'],
    smell: ['smell', 'sniff'],
    break: ['break', 'smash', 'kick', 'hit', 'punch', 'attack', 'kill', 'destroy', 'shatter', 'bash', 'force'],
    knock: ['knock', 'tap', 'rap', 'bang'],
    dance: ['dance', 'jump', 'hop', 'skip', 'sing', 'laugh', 'smile', 'whistle', 'hum', 'clap', 'cheer', 'wave'],
    inventory: ['inventory', 'items', 'pockets', 'belongings'],
    escape: ['escape', 'exit', 'leave', 'flee', 'quit'],
    think: ['think', 'remember', 'recall', 'wonder', 'ponder'],
};
export const VERB_OF = {};
for (const [v, ws] of Object.entries(VERBS)) for (const w of ws) if (!VERB_OF[w]) VERB_OF[w] = v;

/** Little words the parser skips ("look AT the cat", "put lens IN telescope"). */
export const FILLER = new Set(['the', 'a', 'an', 'at', 'to', 'on', 'onto', 'in', 'into', 'with', 'through', 'thru', 'from', 'of', 'my', 'some', 'this', 'that', 'it', 'please', 'all', 'everything', 'around', 'about', 'under', 'inside', 'out', 'off', 'for', 'and', 'then', 'now']);

// ------------------------------------------------------------------ rooms
export const ROOMS = {
    rotunda: {
        name: 'The Rotunda', img: 'rotunda',
        exits: { n: 'hall', e: 'shop', w: 'security', d: 'basement' },
        desc: (G) => [
            'A round marble hall under a cracked glass dome. Moonlight pools on the checkered floor around a worn wooden *bench*.',
            G.loc.brochure === 'rotunda' ? 'A folded paper *brochure* lies on the bench.' : '',
            G.flags.won ? 'The great bronze *doors* stand open on the dawn.' : 'Behind you, the great bronze front *doors* are wrapped in an iron chain, held by a brass *padlock* with four letter-wheels.',
            'Archways lead north, east and west. A stone stair goes down into darkness.',
        ],
    },
    hall: {
        name: 'Hall of Giants', img: 'hall',
        exits: { s: 'rotunda', w: 'egypt', e: 'gallery', n: 'clock' },
        desc: (G) => [
            'A long vaulted gallery. A Tyrannosaurus *skeleton* stalks across the middle of it, ribs throwing cage-shaped shadows in the moonlight.',
            G.flags.doorOpen ? 'At the far north end the oak *door* to the Clock Tower stands open.' : 'At the far north end, a stout oak *door* with a brass keyhole is shut tight.',
            'Archways open east and west; the Rotunda is back to the south.',
        ],
    },
    shop: {
        name: 'Gift Shop', img: 'shop',
        exits: { w: 'rotunda' },
        desc: (G) => [
            'Dusty shelves of plush dinosaurs, toy mummies and snow globes. An old brass *register* squats on the counter.',
            G.loc.sardines === 'shop' ? 'Beside it sits a small round *tin* of sardines, "Captain Finley\'s Finest".' : '',
            G.loc.lens === 'shop' ? 'On the optics shelf, a loose brass-rimmed telescope *lens* catches the moonlight.' : '',
            'The way out is west.',
        ],
    },
    security: {
        name: 'Security Office', img: 'security',
        exits: { e: 'rotunda' },
        desc: (G) => [
            'A cramped office. A wall of dead *monitors* stares at nothing.',
            G.loc.logbook === 'security' ? 'On the desk, an open leather *logbook* beside a cold mug.' : '',
            G.loc.lantern === 'security' ? `A brass oil *lantern* stands on the desk${G.flags.lit ? ', burning' : ', unlit'}.` : '',
            G.loc.matches === 'security' ? 'Next to it, a little box of *matches*.' : '',
            'The doorway is east.',
        ],
    },
    basement: {
        name: 'The Stores', img: 'basement', dark: true,
        exits: { u: 'rotunda' },
        desc: (G) => [
            'Your lantern pushes a warm circle into the dark: a hulking iron *boiler*, stacked crates, a crated bear, a draped statue.',
            G.loc.crank === 'basement' ? 'On a hook on the brick wall hangs a big iron winding *crank*, bent like an L.' : 'An empty hook on the brick wall.',
            'The stair leads back up.',
        ],
    },
    egypt: {
        name: 'Egyptian Wing', img: 'egypt',
        exits: { e: 'hall' },
        desc: (G) => [
            'Sandstone pillars and jackal-headed statues. A gold-and-lapis *sarcophagus* lies at the centre.',
            G.flags.panel
                ? 'The square stone panel in the great carved *wall* has slid aside; the niche behind it is empty now.'
                : 'One whole *wall* is a carved slab with a square stone panel at its heart. Under the carvings, someone has chiselled a *riddle* in plain English.',
            'The Hall of Giants is back east.',
        ],
    },
    gallery: {
        name: 'Portrait Gallery', img: (G) => (G.flags.caseOpen ? 'gallery-empty' : 'gallery'),
        exits: { w: 'hall' },
        desc: (G) => [
            'Gilt-framed *portraits* of stern scholars line the walls. Their eyes follow you about.',
            G.flags.fed
                ? 'Inkwell the *cat* has moved to a picture rail, washing a white paw.'
                : 'Curled asleep on the lid of a glass display *case* is a sleek black *cat* with white paws and a red collar. A tag says INKWELL.',
            G.flags.caseOpen
                ? (G.loc.key === 'gallery' ? 'The *case* stands open. On its red velvet lies an ornate brass *key*.' : 'The *case* stands open and empty.')
                : 'Under the cat, through the glass: an ornate brass *key* on red velvet.',
            'The Hall of Giants is back west.',
        ],
    },
    clock: {
        name: 'Clock Tower', img: 'clock',
        exits: { s: 'hall', u: 'observatory' },
        desc: (G) => [
            'Huge brass gears fill the tower behind the back of a great moonlit clock face.',
            G.flags.wound ? 'The *clock* ticks steadily now, its pendulum swinging.' : 'Everything is still. The *clock* has stopped, and a square winding socket waits at waist height.',
            'A wooden *ladder* climbs up to a trapdoor. The Hall is back south.',
        ],
    },
    observatory: {
        name: 'Observatory', img: (G) => (G.flags.dome ? 'observatory-open' : 'observatory'),
        exits: { d: 'clock' },
        desc: (G) => [
            G.flags.lensIn ? 'A big brass *telescope*, its new lens gleaming, stands on an iron mount.' : 'A big brass *telescope* stands on an iron mount. The lens at its far end is missing.',
            G.flags.dome ? 'The copper *dome* is rolled open on a sky crowded with stars.' : 'The copper *dome* above is shut; a heavy iron *lever* sits on the wall beside a toothed track.',
            'Star *charts* are pinned around the curved wall. The ladder goes back down.',
        ],
    },
};
export const roomImg = (G, id) => { const im = ROOMS[id].img; return typeof im === 'function' ? im(G) : im; };

// ------------------------------------------------------------------ things
// at: where it starts ('case' = hidden inside the case). take: it can be carried.
export const ITEMS = {
    brochure: { name: 'the brochure', words: ['brochure', 'pamphlet', 'leaflet', 'map', 'guide', 'paper', 'flyer'], at: 'rotunda', take: true, read: true,
        desc: 'A visitor\'s brochure for the Lexington Museum, the "Lexeum". There\'s a floor plan inside.' },
    doors: { name: 'the front doors', words: ['doors', 'door', 'padlock', 'lock', 'chain', 'wheels', 'plaque', 'entrance'], at: 'rotunda', read: true, open: true,
        desc: 'Bronze doors three times your height, chained shut. The padlock has no keyhole, just four brass letter-wheels. A small plaque above it reads: THESE DOORS OPEN AT ____.' },
    bench: { name: 'the bench', words: ['bench', 'seat', 'floor', 'dome', 'marble'], at: 'rotunda',
        desc: 'The bench you woke up on. There\'s a dent in the dust the shape of you.' },
    lantern: { name: 'the lantern', words: ['lantern', 'lamp', 'torch'], at: 'security', take: true,
        desc: (G) => (G.flags.lit ? 'A brass oil lantern, burning with a steady warm flame.' : 'A brass oil lantern with plenty of oil and a dry wick. It wants lighting.') },
    matches: { name: 'the matches', words: ['matches', 'match', 'matchbox', 'matchbook', 'box'], at: 'security', take: true,
        desc: 'A small box of matches. Three left. Enough.' },
    logbook: { name: 'the logbook', words: ['logbook', 'log', 'book', 'diary', 'journal', 'notebook'], at: 'security', take: true, read: true,
        desc: 'The night guard\'s logbook, open at the last page.' },
    monitors: { name: 'the monitors', words: ['monitors', 'monitor', 'screens', 'screen', 'cameras', 'desk', 'mug', 'cap'], at: 'security',
        desc: 'A dozen dead monitors. In one, very faintly, your own reflection. You don\'t recognise it.' },
    crank: { name: 'the crank', words: ['crank', 'handle', 'winder'], at: 'basement', take: true,
        desc: 'A heavy iron crank handle, bent like an L. The end is square, made to fit a socket.' },
    boiler: { name: 'the boiler', words: ['boiler', 'furnace', 'pipes', 'crates', 'crate', 'bear', 'statue', 'hook'], at: 'basement',
        desc: 'The boiler is cold. The crates hold more crates. The bear, stuffed long ago, looks embarrassed about it.' },
    sardines: { name: 'the tin of sardines', words: ['sardines', 'sardine', 'tin', 'fish', 'can', 'food'], at: 'shop', take: true,
        desc: '"Captain Finley\'s Finest. A Treat For The Discerning Cat." A pull-ring tin.' },
    lens: { name: 'the lens', words: ['lens', 'lenses', 'optics'], at: 'shop', take: true,
        desc: 'A thick brass-rimmed glass lens, a hand\'s width across. A label says SPARE: OBSERVATORY.' },
    register: { name: 'the register', words: ['register', 'till', 'counter', 'shelves', 'toys', 'plush', 'souvenirs', 'globes', 'mummies'], at: 'shop', open: true,
        desc: 'Souvenirs nobody bought. The register\'s drawer is shut.' },
    rex: { name: 'the skeleton', words: ['skeleton', 'rex', 'dinosaur', 'bones', 'fossil', 'fossils', 'tyrannosaurus', 'skull', 'teeth'], at: 'hall',
        desc: 'Forty feet of Tyrannosaurus, mid-stride. Someone has hung a tiny bow tie on its lower jaw.' },
    oakdoor: { name: 'the oak door', words: ['door', 'keyhole', 'oak', 'doors'], at: 'hall', open: true,
        desc: (G) => (G.flags.doorOpen ? 'The oak door stands open on the Clock Tower.' : 'Stout oak, banded with iron, and locked. A brass keyhole the size of your thumb.') },
    cat: { name: 'Inkwell', words: ['cat', 'inkwell', 'kitty', 'puss', 'kitten', 'pussycat', 'feline', 'collar', 'tag'], at: 'gallery',
        desc: (G) => (G.flags.fed
            ? 'Inkwell, sleek and black with white paws, is washing behind one ear. The charm is gone from her collar now.'
            : 'A sleek black cat with white paws, fast asleep on the glass. Her red collar has a tag (INKWELL) and a round gold charm. One eye opens, checks whether you have food, and closes.') },
    case: { name: 'the display case', words: ['case', 'cabinet', 'display', 'lid', 'velvet'], at: 'gallery', open: true,
        desc: (G) => (G.flags.caseOpen ? (G.loc.key === 'gallery' ? 'The case is open. The brass key lies on the velvet.' : 'An open, empty display case.')
            : G.flags.fed ? 'A glass display case. Its lid is free now. Inside, a brass key on red velvet.' : 'A glass display case with a brass key inside. The lid is under a cat.') },
    key: { name: 'the brass key', words: ['key', 'brass'], at: 'case', take: true,
        desc: 'An ornate brass key. The bow is shaped like a clock face.' },
    portraits: { name: 'the portraits', words: ['portraits', 'portrait', 'paintings', 'painting', 'pictures', 'scholars', 'frames', 'faces', 'eyes'], at: 'gallery',
        desc: 'Founders and curators. The last, newest portrait is of a sharp-eyed old woman with ink on her fingers: Professor Ada Lexington. She looks very much like she is about to say something.' },
    sarcophagus: { name: 'the sarcophagus', words: ['sarcophagus', 'coffin', 'mummy', 'tomb', 'casket'], at: 'egypt', open: true,
        desc: 'Gold and lapis. The lid is ajar. You tell yourself that is normal.' },
    wall: { name: 'the carved wall', words: ['wall', 'carvings', 'carving', 'riddle', 'panel', 'hieroglyphs', 'slab', 'niche'], at: 'egypt', read: true,
        desc: 'Birds, eyes and suns, row after row. At the heart, a square stone panel; beneath it, a riddle carved in plain English.' },
    clock: { name: 'the clock', words: ['clock', 'gears', 'gear', 'mechanism', 'socket', 'pendulum', 'clockwork', 'face'], at: 'clock',
        desc: (G) => (G.flags.wound ? 'Wound and ticking, the clock has come back to life.' : 'Stopped. The square winding socket is empty and dusty. It needs a crank.') },
    ladder: { name: 'the ladder', words: ['ladder', 'trapdoor', 'hatch', 'rungs'], at: 'clock',
        desc: 'A sturdy wooden ladder up to a trapdoor. Starlight leaks around its edges.' },
    telescope: { name: 'the telescope', words: ['telescope', 'scope', 'eyepiece', 'tube', 'refractor'], at: 'observatory',
        desc: (G) => (G.flags.lensIn ? 'The telescope is whole again.' : 'A splendid brass refractor, but its big front lens is missing. Its mount has a spare lens\'s worth of empty brass ring.') },
    lever: { name: 'the lever', words: ['lever', 'track'], at: 'observatory',
        desc: (G) => (G.flags.dome ? 'The lever is down. The dome is open.' : 'A heavy iron lever, up. Its track runs round to the dome.') },
    dome: { name: 'the dome', words: ['dome', 'shutter', 'slit', 'roof', 'sky', 'stars'], at: 'observatory',
        desc: (G) => (G.flags.dome ? 'Open to the whole sky. The stars are very bright and very close.' : 'Copper, shut. A thin line of starlight shows at the slit.') },
    charts: { name: 'the star charts', words: ['charts', 'chart', 'constellations', 'chair', 'armchair', 'sphere'], at: 'observatory', read: true,
        desc: 'Constellations in faded ink. One, circled four times, is labelled THE CURATOR\'S CROWN.' },
};
// Hidden things that must not answer to their words while out of sight.
export const findWords = (id) => ITEMS[id].words;

// ------------------------------------------------------------------ readable text
export const READ = {
    brochure: [
        'THE LEXINGTON MUSEUM. "Every word a door."',
        'The floor plan: the Rotunda at the centre. NORTH, the Hall of Giants, with the Egyptian Wing to its west and the Portrait Gallery to its east, and the Clock Tower and Observatory beyond. EAST of the Rotunda, the Gift Shop. WEST, staff only. DOWN, the Stores.',
        'Folded, it makes a handy little *map*.',
    ],
    logbook: [
        '"Night 2,113. Clock\'s stopped again. Crank\'s down in the Stores, the stair\'s black as a boot, so not tonight."',
        '"The spare lens for the telescope is STILL on the shelf in the gift shop."',
        '"Inkwell asleep on the key case again. Only thing that shifts that cat is Captain Finley\'s sardines."',
        '"Professor L. changed the front-door word again. Says the museum keeps it in four golden pieces, one in each of its wonders, and I\'ll know it when I see it. Says it\'s about TIME I went home. Very funny, Professor."',
    ],
    doors: ['The plaque: THESE DOORS OPEN AT ____.', 'Four brass letter-wheels wait. There\'s no keyhole. Maybe you just have to *say* it.'],
    wall: (G) => (G.flags.panel ? ['The riddle is still there, but the panel has already opened.'] : [
        '"I have cities, but no houses.',
        'I have forests, but no trees.',
        'I have water, but no fish.',
        'Speak my name, and I open."',
    ]),
    charts: ['THE CURATOR\'S CROWN, circled four times. Beside it, in Ada Lexington\'s hand: "Look up. The sky still knows its letters."'],
};

// ------------------------------------------------------------------ answers to SAY
export const ANSWERS = {
    egypt: ['map', 'maps', 'atlas', 'chart', 'globe'],
    rotunda: ['dawn'],
};

// ------------------------------------------------------------------ the walkthrough (planner)
// Each step is done when `done(G)` holds. `at(G)` is the room it happens in (null: anywhere).
// `words` lists the choices of words the command needs (any one from each list).
const has = (G, id) => G.loc[id] === 'inv';
export const STEPS = [
    { id: 'look', done: (G) => G.flags.looked, at: () => 'rotunda', words: [VERBS.look], cmd: ['look'],
        hint: 'Look around. Spell LOOK on the board (down through the K of WAKE), then use it.' },
    { id: 'lantern', done: (G) => has(G, 'lantern'), at: (G) => G.loc.lantern, words: [VERBS.take], cmd: ['take'],
        hint: 'It\'s dark down the stairs. The staff room to the west might have a light.' },
    { id: 'matches', done: (G) => has(G, 'matches') || G.flags.lit, at: (G) => G.loc.matches, words: [VERBS.take], cmd: ['take'],
        hint: 'A lantern needs something to light it with. Look on the security desk.' },
    { id: 'light', done: (G) => G.flags.lit, at: () => null, words: [VERBS.light], cmd: ['light'],
        hint: 'You have a lantern and matches. Light the lantern.' },
    { id: 'crank', done: (G) => has(G, 'crank') || G.flags.wound, at: (G) => G.loc.crank, words: [VERBS.take], cmd: ['take'],
        hint: 'The logbook says the clock\'s crank is down in the Stores. Your lantern will show the way.' },
    { id: 'sardines', done: (G) => has(G, 'sardines') || G.flags.fed, at: (G) => G.loc.sardines, words: [VERBS.take], cmd: ['take'],
        hint: 'Something in the gift shop is a cat\'s favourite treat.' },
    { id: 'lens', done: (G) => has(G, 'lens') || G.flags.lensIn, at: (G) => G.loc.lens, words: [VERBS.take], cmd: ['take'],
        hint: 'The observatory telescope is missing a lens. The gift shop has a spare.' },
    { id: 'feed', done: (G) => G.flags.fed, at: () => 'gallery', words: [VERBS.feed], cmd: ['feed'],
        hint: 'Inkwell is asleep on the key case in the Portrait Gallery. Feed her.' },
    { id: 'case', done: (G) => G.flags.caseOpen, at: () => 'gallery', words: [VERBS.open], cmd: ['open'],
        hint: 'With the cat gone, open the display case.' },
    { id: 'key', done: (G) => has(G, 'key') || G.flags.doorOpen, at: (G) => G.loc.key, words: [VERBS.take], cmd: ['take'],
        hint: 'Take the brass key from the case.' },
    { id: 'oakdoor', done: (G) => G.flags.doorOpen, at: () => 'hall', words: [VERBS.open], cmd: ['open'],
        hint: 'The brass key fits the oak door at the north end of the Hall of Giants.' },
    { id: 'wind', done: (G) => G.flags.wound, at: () => 'clock', words: [VERBS.wind], cmd: ['wind'],
        hint: 'The great clock has stopped. You have its crank. Wind it.' },
    { id: 'lever', done: (G) => G.flags.dome, at: () => 'observatory', words: [VERBS.pull], cmd: ['pull'],
        hint: 'The observatory dome is shut. That lever on the wall wants pulling.' },
    { id: 'putlens', done: (G) => G.flags.lensIn, at: () => 'observatory', words: [VERBS.put], cmd: ['put'],
        hint: 'Put the spare lens into the telescope.' },
    { id: 'gaze', done: (G) => G.flags.gazed, at: () => 'observatory', words: [VERBS.gaze], cmd: ['gaze'],
        hint: 'The telescope is mended and the dome is open. Gaze through it.' },
    { id: 'riddle', done: (G) => G.flags.panel, at: () => 'egypt', words: [VERBS.say, ANSWERS.egypt], cmd: ['say', 'map'],
        hint: 'The riddle in the Egyptian Wing: cities but no houses, forests but no trees, water but no fish. You may be holding the answer. SAY it.' },
    { id: 'dawn', done: (G) => G.flags.won, at: () => 'rotunda', words: [VERBS.say, ANSWERS.rotunda], cmd: ['say', 'dawn'],
        hint: 'Four golden letters, and a plaque: THESE DOORS OPEN AT ____. Unscramble them and SAY the word at the front doors.' },
];
