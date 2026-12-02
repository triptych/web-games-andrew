// CRYPTDOOR content tables: classes, zones and their foes, the story, the epic quests, item names, ASCII art.
// Pure data. Numbers that tune the pace live in ../config.js.

const art = (s) => s.replace(/^\n/, '').replace(/\n$/, '').split('\n');
// every piece of art in a group is padded to one width so portraits and foes line up
const padTo = (lines, w) => lines.map((l) => l.padEnd(w));

// ---------------------------------------------------------------- classes
// role decides what a hero does each round of a fight (see game.js `heroAct`)
export const CLASSES = {
    knight: { name: 'Knight', abbr: 'KNT', role: 'tank', hp: 34, atk: 5, def: 5, mag: 1, ghp: 8, gatk: 1.5, gdef: 1.5, gmag: 0.2,
        skill: 'Taunt: draws enemy blows, hits hard', blurb: 'Armoured and stubborn. Foes aim for the Knight first.' },
    rogue: { name: 'Rogue', abbr: 'RGE', role: 'crit', hp: 24, atk: 6, def: 3, mag: 1, ghp: 5.5, gatk: 1.9, gdef: 0.9, gmag: 0.3,
        skill: 'Backstab: 30% chance to strike double', blurb: 'Quick blades and quicker exits. Glass, but sharp.' },
    mage: { name: 'Mage', abbr: 'MAG', role: 'magic', hp: 20, atk: 2, def: 2, mag: 7, ghp: 4.5, gatk: 0.5, gdef: 0.7, gmag: 2.0,
        skill: 'Arcane Burst: hits every foe, ignores armour', blurb: 'Casts through the firewall. Fragile in melee.' },
    cleric: { name: 'Cleric', abbr: 'CLR', role: 'heal', hp: 26, atk: 3, def: 3, mag: 6, ghp: 6, gatk: 0.8, gdef: 1.0, gmag: 1.7,
        skill: 'Mend: heals the most wounded ally', blurb: 'Keeps the party backed up and error-free.' },
    ranger: { name: 'Ranger', abbr: 'RNG', role: 'multi', hp: 25, atk: 5, def: 3, mag: 2, ghp: 5.8, gatk: 1.6, gdef: 0.9, gmag: 0.5,
        skill: 'Twin Shot: two arrows a round', blurb: 'Patient, ranged, and annoyingly accurate.' },
    bard: { name: 'Bard', abbr: 'BRD', role: 'buff', hp: 26, atk: 4, def: 3, mag: 5, ghp: 5.5, gatk: 0.9, gdef: 0.8, gmag: 1.1,
        skill: 'Anthem: the whole party hits 10% harder', blurb: 'Plays the 14.4k blues. Everyone fights better.' },
};
export const CLASS_IDS = Object.keys(CLASSES);

// what each class wants from its gear (for auto-equip and the "better?" markers)
export const WANT = {
    knight: { atk: 1, def: 1.2, hp: 0.4, mag: 0.1 }, rogue: { atk: 1.2, def: 0.6, hp: 0.3, mag: 0.1 },
    mage: { atk: 0.1, def: 0.5, hp: 0.3, mag: 1.3 }, cleric: { atk: 0.2, def: 0.7, hp: 0.4, mag: 1.1 },
    ranger: { atk: 1.1, def: 0.6, hp: 0.3, mag: 0.2 }, bard: { atk: 0.6, def: 0.6, hp: 0.4, mag: 0.7 },
};

// ---------------------------------------------------------------- portraits (nine columns each: face on top, class below)
export const FACES = [
    art(String.raw`
  .---.
 ( o o )
  \ - /  `),
    art(String.raw`
  .---.
 ( ^ ^ )
  \ w /  `),
    art(String.raw`
 ,-----,
 |>o o<|
  \ - /  `),
    art(String.raw`
  .===.
 [ o_o ]
  \ ^ /  `),
];
for (let i = 0; i < FACES.length; i++) FACES[i] = padTo(FACES[i], 9);
export const FACE_NAMES = ['Plain', 'Grinning', 'Stern', 'Masked'];
export const BODIES = {
    knight: art(String.raw`
 /[###]\
 |[ + ]|=
 /_| |_\ `),
    rogue: art(String.raw`
  /|~|\
 / | | \-
   / \   `),
    mage: art(String.raw`
  /*|*\ !
 /  |  \|
   / \  |`),
    cleric: art(String.raw`
  /+++\
 |  +  |+
  \___/ |`),
    ranger: art(String.raw`
  /|=|\ )
 / | | |)
   / \  )`),
    bard: art(String.raw`
  /~~~\
 |  o  |#
  \___/ #`),
};

for (const k of Object.keys(BODIES)) BODIES[k] = padTo(BODIES[k], 9);

// ---------------------------------------------------------------- foe shapes (all ASCII, up to 11 columns)
export const SHAPES = {
    rat: art(String.raw`
  (\_/)
 ( o.o )~
  >( )<    `),
    slime: art(String.raw`
   .---.
  ( o o )
 (_______) `),
    bot: art(String.raw`
  [o_o]
 /|===|\
  _| |_    `),
    wolf: art(String.raw`
 |\___/|
 ( o o )>
 /(_^_)\   `),
    ghost: art(String.raw`
  .-"-.
 | o o |
 '~^~^~'   `),
    golem: art(String.raw`
 [=====]
 |[o o]|
 /_|___|_\ `),
    serpent: art(String.raw`
 ~~~~~~>@
  \_/\_/\~
   ~~~~~~  `),
    skull: art(String.raw`
  .-"""-.
 / o   o \
 \ WWWWW / `),
    eye: art(String.raw`
  .-----.
 / (@@@) \
 \'-...-'/ `),
    knight: art(String.raw`
   _O_
  /|#|\
  /| |\    `),
    spider: art(String.raw`
 /\ o o /\
 \/(___)\/
  /\   /\  `),
    dragon: art(String.raw`
  /\_/\___
 ( @ ___ >
  \_/\___/ `),
};

for (const k of Object.keys(SHAPES)) SHAPES[k] = padTo(SHAPES[k], 11);

// ---------------------------------------------------------------- zones, foes, chapters
// foes: hp/atk/def/xp are multipliers on the level curve in config.js
export const ZONES = [
    { id: 'boot', name: 'The Boot Sector', place: 'Lowbaud Village', lvl: 1,
      foes: [{ n: 'Glitch Rat', a: 'rat' }, { n: 'Lag Slime', a: 'slime', hp: 1.2 }, { n: 'Spam Bot', a: 'bot', atk: 1.1 }, { n: 'Parse Imp', a: 'spider', atk: 1.15, hp: 0.9 }],
      boss: { n: 'The Corrupted Greeter', a: 'knight' } },
    { id: 'wires', name: 'The Whispering Wires', place: 'Cableglen Forest', lvl: 8,
      foes: [{ n: 'Wire Wolf', a: 'wolf', atk: 1.15 }, { n: 'Static Wisp', a: 'ghost', def: 0.7 }, { n: 'Fuse Spider', a: 'spider' }, { n: 'Ground Loop', a: 'serpent', hp: 1.15 }],
      boss: { n: 'The Static Queen', a: 'ghost' } },
    { id: 'drive', name: 'The Dead Drive Mines', place: 'Sector Nine', lvl: 15,
      foes: [{ n: 'Bad Sector', a: 'slime', hp: 1.3 }, { n: 'Head Crash', a: 'golem', def: 1.2 }, { n: 'Floppy Bat', a: 'rat', atk: 1.2 }, { n: 'Rust Daemon', a: 'skull' }],
      boss: { n: 'The Bad Sector Golem', a: 'golem' } },
    { id: 'marsh', name: 'The Packet Marsh', place: 'Fenwork Landing', lvl: 22,
      foes: [{ n: 'Lost Packet', a: 'slime' }, { n: 'Latency Leech', a: 'serpent', hp: 1.2 }, { n: 'Ping Flood', a: 'ghost', atk: 1.15 }, { n: 'Mire Hound', a: 'wolf', hp: 1.1 }],
      boss: { n: 'The Hydra of Lost Packets', a: 'serpent' } },
    { id: 'wall', name: 'The Firewall Citadel', place: 'Keep Iptables', lvl: 29,
      foes: [{ n: 'Packet Sniffer', a: 'eye' }, { n: 'ACL Guard', a: 'knight', def: 1.25 }, { n: 'Port Scanner', a: 'spider', atk: 1.2 }, { n: 'Honeypot', a: 'slime', hp: 1.3 }],
      boss: { n: 'The Warden Daemon', a: 'skull' } },
    { id: 'null', name: 'The Archives of Null', place: 'The Quiet Stacks', lvl: 36,
      foes: [{ n: 'Null Pointer', a: 'eye', atk: 1.15 }, { n: 'Orphan Process', a: 'ghost' }, { n: 'Stack Wraith', a: 'skull', hp: 1.1 }, { n: 'Memory Leak', a: 'slime', hp: 1.4 }],
      boss: { n: 'Lord Segfault', a: 'eye' } },
    { id: 'root', name: 'The Root Directory', place: 'The Sysop Chair', lvl: 43,
      foes: [{ n: 'Admin Shade', a: 'knight', atk: 1.15 }, { n: 'Kernel Panic', a: 'dragon', hp: 1.1 }, { n: 'Zombie Process', a: 'skull' }, { n: 'Root Kit', a: 'bot', def: 1.2 }],
      boss: { n: 'Sysop Zero, the Ashen King', a: 'dragon' } },
];

// ---------------------------------------------------------------- the story: seven chapters, three stages each
// A stage is { name, enc: fights before the way is clear, boss?: true (a boss fight closes the stage), text }
export const PROLOGUE = [
    'CONNECT 14400/ARQ/V42BIS',
    'The CRYPTDOOR BBS went dark on the night of the Midnight Reset.',
    'The Sysop vanished from the chair. The Root Directory sealed itself,',
    'and the Ashen Crown, the master password of the whole board,',
    'cracked into seven Keycodes that scattered across the dead realms.',
    'Callers who dial in now are pulled through the modem and into the Door.',
    'You are the newest Caller. Find the Keycodes. Take the chair.',
];

export const STORY = [
    { id: 's1', name: 'The Boot Sector', zone: 0, minLvl: 1, key: 'the Greeting Key',
      intro: 'You wake in Lowbaud Village with the smell of hot dust in your nose. The old modem-light on the well still blinks. Villagers whisper of the Greeter, who once welcomed every caller and now only hisses ACCESS DENIED.',
      outro: 'The Corrupted Greeter crumbles into a drift of green text. In its ribs you find the first Keycode, warm as a coin. Somewhere above you, a connection tone rises.',
      stages: [
        { name: 'Out the village gate', enc: 14, text: 'Glitch Rats nest in the old BBS sign. Clear the road to the Sector.' },
        { name: 'The Cracked Terminal', enc: 18, text: 'An abandoned terminal types a single line, over and over: HE IS STILL LISTENING.' },
        { name: 'The Greeter Awakens', enc: 10, boss: true, text: 'The Greeter stands in the doorway of the Boot Sector, smiling the wrong way.' },
      ] },
    { id: 's2', name: 'The Whispering Wires', zone: 1, minLvl: 7, key: 'the Carrier Key',
      intro: 'Past the Sector lies Cableglen: a forest where cables hang like vines and every leaf hums at 60 cycles. The Static Queen keeps the signal, and the signal keeps her.',
      outro: 'The Queen unspools into a thousand quiet wires. Her crown of copper holds the second Keycode. The forest, at last, goes silent. You can hear your own heartbeat on the line.',
      stages: [
        { name: 'Into the cable canopy', enc: 16, text: 'Wire Wolves pace between the trunks, sparking where they brush the bark.' },
        { name: 'The Ground Loop', enc: 20, text: 'A coil of earth-wire the size of a river bends the path back on itself.' },
        { name: 'The Queen of Static', enc: 11, boss: true, text: 'The air buzzes and she turns to look at you, every face at once.' },
      ] },
    { id: 's3', name: 'The Dead Drive Mines', zone: 2, minLvl: 14, key: 'the Sector Key',
      intro: 'Sector Nine was a data mine once. Now the shafts are lined with dead floppies and the miners are only a sound, a click of heads against platters.',
      outro: 'The Golem falls apart into labelled fragments, each one a lost file. In the dust sits the third Keycode, and under it, a note: RESTORE FROM BACKUP. You pocket both.',
      stages: [
        { name: 'The upper shafts', enc: 18, text: 'Head Crashes thunder through the tunnels. Stay out of the bad sectors.' },
        { name: 'The Fragmented Deep', enc: 22, text: 'The map here rewrites itself every time you blink. Count your steps.' },
        { name: 'Defrag the Golem', enc: 12, boss: true, text: 'A thing the size of a barn, built from every file anyone ever lost.' },
      ] },
    { id: 's4', name: 'The Packet Marsh', zone: 3, minLvl: 21, key: 'the Handshake Key',
      intro: 'Fenwork Landing is a town on stilts over a marsh of dropped packets. Every bubble is a message that never arrived. The Hydra swims below, collecting them all.',
      outro: 'The Hydra surrenders its last head and the marsh exhales, a million tiny messages finally delivered. The fourth Keycode surfaces in a bubble. SYN, ACK, you think, and laugh.',
      stages: [
        { name: 'The stilt road', enc: 20, text: 'Latency Leeches slow every step. The road is much longer than it looks.' },
        { name: 'The Lost Mail Quay', enc: 24, text: 'Letters float by, addressed to you, dated years ago.' },
        { name: 'The Hydra of Lost Packets', enc: 12, boss: true, text: 'Seven heads rise from the water. Each speaks in a different timeout.' },
      ] },
    { id: 's5', name: 'The Firewall Citadel', zone: 4, minLvl: 28, key: 'the Gateway Key',
      intro: 'Keep Iptables squats on the only road to the Root. Its walls are rules, and the rules are watched. Nothing passes without a reason, and your reason had better be a good one.',
      outro: 'The Warden bows its great helm and the gates open, rule by rule. In its gauntlet: the fifth Keycode. Beyond the walls the sky is plain white, like an empty page.',
      stages: [
        { name: 'The outer wall', enc: 22, text: 'ACL Guards check your papers with their swords.' },
        { name: 'The Honeypot Hall', enc: 26, text: 'Everything glitters. Everything is bait. Eat nothing, touch nothing, kill everything.' },
        { name: 'The Warden Daemon', enc: 13, boss: true, text: 'It has been guarding this door since before there were doors.' },
      ] },
    { id: 's6', name: 'The Archives of Null', zone: 5, minLvl: 35, key: 'the Void Key',
      intro: 'The Quiet Stacks hold every file that was deleted and never overwritten. Shelves go up forever. Something is cataloguing you, and it is not yet finished.',
      outro: 'Lord Segfault dereferences himself and the shelves fall quiet. The sixth Keycode floats in the empty air, spelling your handle in light. It knows you now.',
      stages: [
        { name: 'The reading room', enc: 24, text: 'Null Pointers stare from every aisle. Do not stare back.' },
        { name: 'The Orphan Stacks', enc: 28, text: 'Processes that lost their parents wander the shelves, looking for anyone to adopt them.' },
        { name: 'Lord Segfault', enc: 14, boss: true, text: 'He is the last librarian, and he is overdue for retirement.' },
      ] },
    { id: 's7', name: 'The Root Directory', zone: 6, minLvl: 42, key: 'the Ashen Crown',
      intro: 'The Sysop Chair stands at the bottom of everything. Six Keycodes hum in your pack, sounding the same note. Someone has been waiting here a very long time, and it is not the Sysop.',
      outro: 'You fit the seventh Keycode to the other six and the Ashen Crown blazes, then settles, no longer ash. The old board remembers its own name. Lights come on, one by one, in every dead realm. CONNECT 56000.',
      stages: [
        { name: 'The long corridor', enc: 26, text: 'Admin Shades reset your path, and your path, and your path.' },
        { name: 'The Kernel Hall', enc: 30, text: 'A Kernel Panic circles overhead, trying to remember what it was supposed to be doing.' },
        { name: 'Sysop Zero', enc: 15, boss: true, text: 'The Ashen King wears the Sysop\'s face and the Sysop\'s grief. He has not logged off in thirty years.' },
      ] },
];

export const ENDING = [
    'SYSOP ZERO has logged off.',
    'The chair, a plain stool with a cracked cushion, sits empty.',
    'You sit. The Ashen Crown rests on your head, and the board answers.',
    'Every line is ringing. Every node is up. The callers are coming back.',
    'You are the Sysop now, and the Door never closes.',
    '',
    'The realm keeps running. There are always more quests on the board.',
];

// ---------------------------------------------------------------- epic quests: optional chains with a unique legendary
export const EPICS = [
    { id: 'e1', name: 'The Sunken Shareware Vault', zone: 0, minLvl: 3, unlock: 's1', item: { n: 'Floppy Blade of Ages', slot: 'weapon', kind: 'blade' },
      intro: 'An old trader in Lowbaud swears there is a vault under the village well, stocked with every shareware disk ever mailed.',
      outro: 'The last disk spins up in your hands. The label reads SHAREWARE: PLEASE COPY. You take it, and the vault sighs shut.',
      stages: [
        { name: 'Down the well', enc: 16, text: 'The rope is fraying. The thing at the bottom is not.' },
        { name: 'The disk library', enc: 20, text: 'Shelves of labelled disks, none of them labelled correctly.' },
        { name: 'The Vault Keeper', enc: 10, boss: true, text: 'A tall shape in a tattered robe: REGISTER NOW, it says. REGISTER NOW.' },
      ] },
    { id: 'e2', name: 'The Phreaker\'s Gambit', zone: 1, minLvl: 10, unlock: 's2', item: { n: 'Blue Box of the Dial Tone', slot: 'charm' },
      intro: 'A masked woman with a whistle around her neck needs a crew. She calls herself Captain Crunch, and she has a line into the very first board.',
      outro: 'The call connects. Down the line, the first Sysop\'s voice says only: "Keep the door open." The Captain hangs up and grins.',
      stages: [
        { name: 'Tapping the trunk line', enc: 18, text: 'Cut into the cable, keep the guards busy, listen for the tone.' },
        { name: 'The payphone shrine', enc: 22, text: 'Quarters rain from the sky. Every one of them is a trap.' },
        { name: 'The Operator', enc: 11, boss: true, text: 'A voice from every receiver: "Please deposit more coins."' },
      ] },
    { id: 'e3', name: 'Ballad of the Last Baud', zone: 2, minLvl: 17, unlock: 's3', item: { n: 'Harmonica of 300 Baud', slot: 'charm' },
      intro: 'In a cave off Sector Nine, a hermit plays a single note on a harmonica, slow and awful. It is the sound of the slowest modem in the world.',
      outro: 'The note finally resolves and the whole cave rings, a perfect fifth. The hermit smiles and presses the harmonica into your hand.',
      stages: [
        { name: 'Follow the sound', enc: 20, text: 'The tunnel narrows. The note gets slower, and so do you.' },
        { name: 'The Wheezing Hall', enc: 24, text: 'Echoes of echoes of echoes. Some of them attack.' },
        { name: 'The Chorus of Noise', enc: 12, boss: true, text: 'Every dead dial tone, singing together, off key.' },
      ] },
    { id: 'e4', name: 'The Hydra\'s Ledger', zone: 3, minLvl: 24, unlock: 's4', item: { n: 'Ledger-Bound Plate', slot: 'armor' },
      intro: 'A drowned accountant in Fenwork Landing says the Hydra keeps books, and that one of the debts is yours.',
      outro: 'The page burns green and turns to ash: PAID IN FULL. The plate on the accountant\'s desk is yours, and so is the quiet.',
      stages: [
        { name: 'Into the counting house', enc: 22, text: 'Rows of ledgers, each one longer than a life.' },
        { name: 'Audit by water', enc: 26, text: 'The marsh itself checks your numbers. Wrong answers bite.' },
        { name: 'The Chief Auditor', enc: 12, boss: true, text: 'A pale heron in a very small hat. It has found a discrepancy.' },
      ] },
    { id: 'e5', name: 'Siege of the Warez Keep', zone: 4, minLvl: 31, unlock: 's5', item: { n: 'Crackling Cracker\'s Edge', slot: 'weapon', kind: 'blade' },
      intro: 'A rebel cell inside the Firewall Citadel has hidden a sword in the one room the Warden cannot see. They need hands to carry it out.',
      outro: 'The blade comes free with a sound like a modem hanging up. It has no license key, and it needs none.',
      stages: [
        { name: 'The smugglers\' stair', enc: 24, text: 'Ten flights, ten doors, ten polite questions about your business.' },
        { name: 'The blind room', enc: 28, text: 'Nothing here is logged. Nothing here is safe.' },
        { name: 'The Compliance Officer', enc: 13, boss: true, text: 'Clipboard raised, a Warden with a lawful smile.' },
      ] },
    { id: 'e6', name: 'The Ghost in the Directory', zone: 5, minLvl: 38, unlock: 's6', item: { n: 'Staff of the Undeleted', slot: 'weapon', kind: 'staff' },
      intro: 'In the Quiet Stacks a single card is filed under your handle. It is a message from yourself, and it is dated tomorrow.',
      outro: 'You read the card to the end. It says: THANK YOU. The staff in your hand is cold, and light, and entirely yours.',
      stages: [
        { name: 'The card catalogue', enc: 26, text: 'Drawers within drawers. Each one hums a little differently.' },
        { name: 'The Restricted Section', enc: 30, text: 'Nothing here may be read. Everything here wants to be.' },
        { name: 'The Undeleted', enc: 14, boss: true, text: 'A figure that looks like you, if you had never closed a file.' },
      ] },
    { id: 'e7', name: 'Dial Tone of the Gods', zone: 6, minLvl: 45, unlock: 's7', item: { n: 'Aegis of the First Connection', slot: 'armor' },
      intro: 'Beneath the Sysop Chair, a hum. Not a tone: a promise. Tonight the Door is quiet enough to follow it down.',
      outro: 'The tone breaks into a hundred voices, every caller who ever dialed in and said HELLO. The armour that forms around you is made of greetings.',
      stages: [
        { name: 'Through the floor', enc: 28, text: 'The stone gives way to cable, then to light, then to something warmer.' },
        { name: 'The Hall of Callers', enc: 32, text: 'A thousand silhouettes, each paused mid-keystroke.' },
        { name: 'The First Caller', enc: 15, boss: true, text: 'The oldest ghost in the machine, and the loneliest.' },
      ] },
];

// ---------------------------------------------------------------- side quests
export const SIDE_VERBS = ['Purge', 'Hunt', 'Defrag', 'Scour', 'Patch', 'Escort', 'Recover', 'Sweep'];
export const SIDE_OBJECTS = ['the Spam Swarm', 'a Lost Floppy', 'the Cache Caravan', 'Bit Rot Beasts', 'the Orphan Packets', 'a Corrupted Cache',
    'the Phantom Caller', 'a Runaway Daemon', 'the Dead Link', 'a Stuck Process', 'the Echo Pack', 'a Broken Beacon'];
export const SIDE_REWARD_NOTES = ['a bounty', 'a favour', 'a rumour', 'a tip'];

// ---------------------------------------------------------------- items
export const ITEM_BASES = {
    blade: ['Rusty Dagger', 'Iron Sword', 'Steel Blade', 'Mithril Edge', 'Runed Claymore', 'Starforged Saber'],
    staff: ['Twig Wand', 'Oak Staff', 'Ember Rod', 'Moon Staff', 'Arc Scepter', 'Cosmic Scepter'],
    armor: ['Rag Tunic', 'Leather Vest', 'Chain Mail', 'Plate Cuirass', 'Rune Plate', 'Aegis Armor'],
    charm: ['Lucky Disk', 'Copper Ring', 'Silver Amulet', 'Gold Sigil', 'Jeweled Torc', 'Crown Shard'],
};
export const RARITY_NAMES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
export const RARITY_TAGS = ['', '+', '++', '*', '**'];
export const ITEM_PREFIX = [[''], ['Sturdy', 'Keen', 'Warded', 'Polished'], ['Glitched', 'Overclocked', 'Hex-Coded', 'Gilded'],
    ['Daemonic', 'Neon', 'Phosphor', 'Runic'], ['Mythic', 'Ancient', 'Ashen', 'Sovereign']];
export const ITEM_SUFFIX = ['of Lost Packets', 'of 14.4k', 'of the Sysop', 'of Static', 'of the Carrier', 'of Handshakes', 'of the Dial Tone', 'of Ctrl-Alt-Del'];
export const SLOTS = ['weapon', 'armor', 'charm'];

// ---------------------------------------------------------------- recruits
export const HANDLE_A = ['Dark', 'Neon', 'Pixel', 'Cyber', 'Zero', 'Night', 'Chrome', 'Bit', 'Ghost', 'Lag', 'Vector', 'Hex'];
export const HANDLE_B = ['Wraith', 'Witch', 'Cowboy', 'Phreak', 'Runner', 'Monk', 'Raven', 'Fox', 'Syntax', 'Daemon', 'Knave', 'Sprite'];
export const BIOS = [
    'Dials in at 3 AM and never says why.', 'Once held the high score on three boards at once.', 'Carries a floppy disk of unknown contents.',
    'Swears the modem screech is a kind of music.', 'Left the Sysop a rude message once. Regrets it.', 'Claims to have outrun a Head Crash.',
    'Writes poetry in ANSI colour.', 'Has never lost a game of Tradewars and will tell you so.', 'Smells faintly of ozone and ramen.',
    'Remembers the old Door games, all of them.', 'Quiet. Keeps a log of everything.', 'Travels with a very small, very loud speaker.',
];

// ---------------------------------------------------------------- bulletins and the fake caller list on the BBS menu
export const CALLERS = ['xX_Wraith_Xx', 'AcidBurn', 'ZeroCool', 'LordNikon', 'Phr0zen', 'The_Plague', 'CerealBox', 'Joshua', 'MonkeyWrench', 'NightOwl', 'Trin', 'Dr_Zaius'];
export const BULLETINS = [
    'NEW: Door CRYPTDOOR now online 24 hours! Please do not hang up on the Sysop.',
    'REMINDER: Downloads are limited to 2:1. Upload something good.',
    'LOST: one 3.5" floppy, label says DO NOT DELETE. Reward offered.',
    'The Sysop will be away until the next Reset. Please be patient.',
    'WARNING: Keycode scavengers have been spotted in the Packet Marsh.',
    'TIP: Rested heroes hit 10% harder. Visit the Inn.',
    'TIP: Retired heroes bless the whole party for ever.',
    'Wanted: a Cleric for the Firewall run. Dial 555-0113.',
];
