// WYRM ROM — the game's tables. Pure data: the sim, the bot, the view and the tests all read these.

// ------------------------------------------------------------------ data fragments (dragon food) and breath elements
export const ELEMENTS = {
    ember: { name: 'Ember', file: 'EMBER.DAT', colour: '#ff6a2a', hue: 15, breath: 'Fire breath', note: 'hits hardest' },
    frost: { name: 'Frost', file: 'FROST.DAT', colour: '#7fe3ff', hue: 190, breath: 'Frost breath', note: 'freezes for 2 turns' },
    spark: { name: 'Spark', file: 'SPARK.DAT', colour: '#ffe14a', hue: 52, breath: 'Spark breath', note: 'jumps to every foe nearby' },
    moss: { name: 'Moss', file: 'MOSS.DAT', colour: '#6fdc5a', hue: 105, breath: 'Moss breath', note: 'heals you as it hits' },
    void: { name: 'Void', file: 'VOID.DAT', colour: '#b46aff', hue: 275, breath: 'Void breath', note: 'huge, but costs more' },
};
export const EL_IDS = Object.keys(ELEMENTS);

/** Breath damage multiplier by element (before weakness). */
export const BREATH_MULT = { data: 1, ember: 1.4, frost: 0.85, spark: 0.75, moss: 0.6, void: 1.9 };

/** A dragon fed two elements in near-equal measure grows into a rare hybrid. Keys are sorted pairs. */
export const HYBRIDS = {
    'ember+frost': 'Steam', 'ember+spark': 'Plasma', 'ember+moss': 'Bloom', 'ember+void': 'Eclipse',
    'frost+spark': 'Aurora', 'frost+moss': 'Tundra', 'frost+void': 'Abyss',
    'moss+spark': 'Thunderleaf', 'spark+void': 'Quasar', 'moss+void': 'Mire',
};
export const STAGE_NAMES = ['Hatchling', 'Wyrmling', 'Drake', 'Wyrm'];

// ------------------------------------------------------------------ monsters (corrupted data). sprite = cell in art/enemies
// weak / resist: breath element ×2 / ×0.5. special: dodge, drain, regen, armor, eat, split
export const ENEMIES = {
    mite:    { name: 'Bit Mite',      sprite: 0,  hp: 6,  atk: 2, xp: 4,  bytes: 6,  weak: 'ember', resist: null,   special: null },
    slime:   { name: 'Ink Slime',     sprite: 1,  hp: 10, atk: 2, xp: 6,  bytes: 8,  weak: 'ember', resist: 'frost', special: 'regen' },
    moth:    { name: 'Paper Moth',    sprite: 2,  hp: 7,  atk: 3, xp: 6,  bytes: 8,  weak: 'ember', resist: 'moss',  special: 'dodge' },
    ghoul:   { name: 'Pixel Ghoul',   sprite: 3,  hp: 16, atk: 4, xp: 10, bytes: 12, weak: 'spark', resist: 'void',  special: null },
    imp:     { name: 'Joystick Imp',  sprite: 4,  hp: 14, atk: 5, xp: 11, bytes: 14, weak: 'frost', resist: 'ember', special: 'dodge' },
    bat:     { name: 'Glitch Bat',    sprite: 5,  hp: 12, atk: 4, xp: 10, bytes: 12, weak: 'spark', resist: null,    special: 'drain' },
    golem:   { name: 'Kernel Golem',  sprite: 6,  hp: 30, atk: 6, xp: 18, bytes: 22, weak: 'frost', resist: 'spark', special: 'armor' },
    serpent: { name: 'Stack Serpent', sprite: 7,  hp: 22, atk: 7, xp: 16, bytes: 20, weak: 'frost', resist: 'ember', special: 'eat' },
    wraith:  { name: 'Sector Wraith', sprite: 8,  hp: 28, atk: 8, xp: 22, bytes: 26, weak: 'ember', resist: 'frost', special: 'drain' },
    shade:   { name: 'Magnet Shade',  sprite: 9,  hp: 26, atk: 9, xp: 22, bytes: 26, weak: 'spark', resist: 'void',  special: 'dodge' },
    spider:  { name: 'Null Spider',   sprite: 10, hp: 34, atk: 10, xp: 28, bytes: 32, weak: 'moss', resist: 'void',  special: 'eat' },
    knight:  { name: 'Static Knight', sprite: 11, hp: 44, atk: 11, xp: 32, bytes: 36, weak: 'void', resist: 'spark', special: 'armor' },
};

export const BOSSES = {
    shredder: { name: 'The Shredder',          hp: 95,  atk: 7,  xp: 60,  bytes: 120, weak: 'frost', resist: 'ember', special: 'armor', art: 'boss-shredder' },
    lich:     { name: 'The High Score Lich',   hp: 170, atk: 10,  xp: 110, bytes: 220, weak: 'ember', resist: 'void',  special: 'drain', art: 'boss-lich' },
    behemoth: { name: 'The Blue Screen Behemoth', hp: 260, atk: 13, xp: 170, bytes: 320, weak: 'spark', resist: 'frost', special: 'armor', art: 'boss-behemoth' },
    sector:   { name: 'The Bad Sector',        hp: 340, atk: 15, xp: 230, bytes: 420, weak: 'moss',  resist: 'spark', special: 'regen', art: 'boss-sector' },
    nullwyrm: { name: 'The Null Wyrm',         hp: 480, atk: 17, xp: 400, bytes: 800, weak: 'ember', resist: 'void',  special: 'drain', art: 'boss-nullwyrm' },
};

// ------------------------------------------------------------------ regions (folders on the computer)
// gate: what opens it. loot: element weights for fragments. guaranteed: floor (0-based) → items placed on it.
export const REGIONS = [
    {
        id: 'docs', path: 'C:\\DOCS', name: 'The Paper Halls', floors: 3, boss: 'shredder', wall: 'docs',
        enemies: ['mite', 'slime', 'moth'], loot: { moss: 3, ember: 2 }, gate: null,
        guaranteed: { 0: ['spell:heal'], 1: ['app:paint'], 2: ['spell:bolt', 'floppy:1'] },
        blurb: 'Old letters and forgotten homework. Something has been chewing the margins.',
        fog: '#2a2014', floor: '#5a4a32', ceil: '#1c160e',
    },
    {
        id: 'games', path: 'C:\\GAMES', name: 'The Arcade Crypt', floors: 3, boss: 'lich', wall: 'games',
        enemies: ['ghoul', 'imp', 'bat'], loot: { spark: 3, ember: 2, moss: 1 }, gate: { ram: 1 },
        guaranteed: { 0: ['egg'], 1: ['app:castle', 'spell:map'], 2: ['app:incub', 'floppy:2'] },
        blurb: 'Shareware tombs and abandoned high scores. Insert coin to continue.',
        fog: '#140a22', floor: '#2c1d44', ceil: '#0c0614',
    },
    {
        id: 'system', path: 'C:\\SYSTEM', name: 'The Kernel Forge', floors: 4, boss: 'behemoth', wall: 'system',
        enemies: ['bat', 'golem', 'serpent'], loot: { ember: 2, spark: 2, frost: 2 }, gate: { cpu: 2 },
        guaranteed: { 0: ['spell:ward'], 2: ['app:merge'], 3: ['floppy:3'] },
        blurb: 'Hot drivers and humming memory. Do not touch the glowing parts.',
        fog: '#200c06', floor: '#3a2418', ceil: '#140806',
    },
    {
        id: 'floppy', path: 'A:\\', name: 'The Floppy Barrows', floors: 4, boss: 'sector', wall: 'floppy',
        enemies: ['wraith', 'shade', 'golem'], loot: { frost: 3, void: 2, moss: 1 }, gate: { floppies: 3 },
        guaranteed: { 0: ['spell:undo'], 3: ['cdrom'] },
        blurb: 'Three disks, one boot sector, a lot of magnetic ghosts.',
        fog: '#06101c', floor: '#182838', ceil: '#040810',
    },
    {
        id: 'cdrom', path: 'D:\\', name: 'The WYRM ROM', floors: 5, boss: 'nullwyrm', wall: 'cdrom',
        enemies: ['spider', 'knight', 'shade'], loot: { void: 3, ember: 1, frost: 1, spark: 1, moss: 1 }, gate: { drive: 1, disc: true },
        guaranteed: {},
        blurb: 'The shareware disc the dragon hatched from. Something else hatched with it.',
        fog: '#10061c', floor: '#2a1440', ceil: '#08030e',
    },
];

// ------------------------------------------------------------------ desktop programs, found in dungeons (start: lair, files, control)
export const APPS = {
    lair:    { name: 'LAIR.EXE',     icon: 1, title: 'The Lair', start: true },
    files:   { name: 'FILES.EXE',    icon: 7, title: 'File Manager', start: true },
    control: { name: 'CONTROL.EXE',  icon: 2, title: 'Control Panel', start: true },
    paint:   { name: 'PAINT.EXE',    icon: 3, title: 'Paintbrush' },
    castle:  { name: 'CASTLE.EXE',   icon: 6, title: 'Castle Builder' },
    incub:   { name: 'INCUB.EXE',    icon: 5, title: 'Incubator' },
    merge:   { name: 'MERGE.EXE',    icon: 4, title: 'Merge (dragon breeding)' },
};

// ------------------------------------------------------------------ spells (found as corrupted .SPL files)
export const SPELLS = {
    heal: { name: 'HEAL.SPL', mp: 4, text: 'Restore 12 HP (+4 per CPU level).' },
    bolt: { name: 'BOLT.SPL', mp: 5, text: 'A bolt down the corridor: 10 damage (+3 per CPU level).' },
    map:  { name: 'MAP.SPL',  mp: 3, text: 'Reveal the whole floor.' },
    ward: { name: 'WARD.SPL', mp: 6, text: 'Halve the damage you take for 8 turns.' },
    undo: { name: 'UNDO.SPL', mp: 8, text: 'Eject to the desktop with everything you carry.' },
};

// ------------------------------------------------------------------ hardware upgrades (bytes are KB)
export const HARDWARE = {
    ram:   { name: 'Memory',   levels: ['640K', '1 MB', '4 MB', '8 MB'], cost: [0, 160, 620, 1600], text: 'More HP. 1 MB opens C:\\GAMES.' },
    cpu:   { name: 'Processor', levels: ['8088', '286', '386', '486'], cost: [0, 200, 700, 1900], text: 'Harder hits, more MP. A 386 opens C:\\SYSTEM.' },
    disk:  { name: 'Hard drive', levels: ['10 MB', '20 MB', '40 MB', '120 MB'], cost: [0, 260, 800, 2000], text: 'Room for more dragons and buildings.' },
    gfx:   { name: 'Graphics', levels: ['EGA', 'VGA'], cost: [0, 900], text: 'VGA: 256 colours, and you can see a foe\'s health.' },
    drive: { name: 'Drives', levels: ['Floppy', 'CD-ROM'], cost: [0, 1200], text: 'A CD-ROM drive can read the WYRM ROM disc.' },
};
export const DISK_DRAGONS = [2, 3, 4, 6];
export const DISK_PLOTS = [4, 6, 9, 12];

// ------------------------------------------------------------------ the kingdom of the Bitlings (CASTLE.EXE)
export const BUILDINGS = {
    hut:     { name: 'Hut',          cost: 40,   folk: 1, sprite: 0, text: 'Home for two Bitlings.' },
    mill:    { name: 'Data Mill',    cost: 110,  folk: 2, sprite: 1, text: 'Grinds stray bits into 1 KB a minute.' },
    well:    { name: 'Cache Well',   cost: 90,   folk: 2, sprite: 2, text: 'Dragons in the sanctuary stay happier.' },
    library: { name: 'Library',      cost: 200,  folk: 3, sprite: 3, text: 'Dragons learn: +15% XP.' },
    tower:   { name: 'Watchtower',   cost: 300,  folk: 4, sprite: 4, text: '+15% bytes from dungeons.' },
    market:  { name: 'Market',       cost: 380,  folk: 5, sprite: 5, text: 'Hardware costs 10% less.' },
    castle:  { name: 'Castle',       cost: 900,  folk: 8, sprite: 6, text: 'Crown the desktop a kingdom. Needs 5 other buildings.' },
};

// ------------------------------------------------------------------ junk files on the desktop (dragon snacks)
export const JUNK = [
    'README.TXT', 'TAXES87.WK1', 'LETTER.DOC', 'AUTOEXEC.BAK', 'HOMEWORK.TXT', 'RECIPE.DOC', 'CHESS.SAV',
    'BUDGET.WK1', 'POEM.TXT', 'SCORES.DAT', 'MEMO.DOC', 'FONTS.OLD', 'BACKUP.TMP', 'SHOPPING.TXT', 'DIARY.DOC',
];

// ------------------------------------------------------------------ Old Dot, elder of the Bitlings. vo = the clip name in audio/
export const DOT = {
    meet: { vo: 'dot-meet', text: 'Oh! A User! Thank you for opening that cage. I am Old Dot. We Bitlings live in the gaps between the files.' },
    folk: { vo: 'dot-folk', text: 'More of us are trapped down in the folders. Every one you free will come up here to the desktop.' },
    castle: { vo: 'dot-castle', text: 'Castle Builder! With that program we can build real homes between your icons. If you can spare the bytes.' },
    boss1: { vo: 'dot-boss1', text: 'The Shredder is gone! The papers are quiet. That disk it dropped... it is one of three.' },
    boss2: { vo: 'dot-boss2', text: 'The Lich has lost its high score. Your dragon looks very proud of itself.' },
    boss3: { vo: 'dot-boss3', text: 'The Behemoth is down and the third disk is yours. Put all three in drive A. Carefully.' },
    floppy: { vo: 'dot-floppy', text: 'Drive A is humming. Those barrows are old, User. Older than me, and I am very old.' },
    boss4: { vo: 'dot-boss4', text: 'A shiny disc! It says WYRM ROM. That is where your dragon came from. You will need a CD drive to read it.' },
    final: { vo: 'dot-final', text: 'Something is eating the disc from the inside. Not your dragon. Something hungrier.' },
    ending: { vo: 'dot-ending', text: 'The Null Wyrm is gone. The files are safe. And look how big your little dragon has grown.' },
    kingdom: { vo: 'dot-kingdom', text: 'Good morning, User! Welcome to the Kingdom of the Desktop. We saved you the best seat.' },
    hungry: { vo: 'dot-hungry', text: 'Your dragon is hungry again. If you do not feed it, it will start on your files.' },
};

export const ENDING_TEXT = [
    'The Null Wyrm unravels into a shower of clean bits.',
    'Every folder on the computer is quiet. Every file is where you left it, more or less, give or take a few bites.',
    'Your dragon curls up on the hard drive, warm as a power supply, and falls asleep.',
];
