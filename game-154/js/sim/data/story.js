// Bixie's story: twelve chapters. A chapter's scene plays when it begins; its goal, met by playing,
// begins the next one and pays the reward. Pure data plus a pure goal check (no DOM).
//
// lines: [speaker, mood, text]. Speakers: bixie (moods happy, excited, determined, worried, proud,
// crowned), opaline, queen (kind, stern), vex (smug, sulky), narrator. A scene may name a cg picture.

export const CAST = {
    bixie: { name: 'Bixie', color: '#7fe3a0' },
    opaline: { name: 'Opaline', color: '#c9b6ff' },
    queen: { name: 'Queen Grizzlewort', color: '#ffcf5c' },
    vex: { name: 'Vex', color: '#ff8a7a' },
    narrator: { name: '', color: '#d1bca8' },
};

export const STORY = [
    {
        id: 'crate', title: 'The Crate in the Rafters', reward: 30,
        goal: { t: 'found', n: 10 }, goalText: 'Paste 10 trinkets into your scrapbook',
        lines: [
            ['narrator', '', 'High in the rafters of a crooked old house lives a warren of goblins, and every goblin keeps a hoard.'],
            ['queen', 'kind', 'My dears! My ears are tired and my crown of spoons is heavy. At the Great Hoard Moot, I shall choose the next Goblin Queen.'],
            ['queen', 'stern', 'Not the loudest goblin. Not the biggest. The one with the finest hoard, who truly knows every piece of it.'],
            ['bixie', 'worried', 'The finest hoard... but all I have is a button and half a biscuit.'],
            ['bixie', 'happy', "Wait. What's that crate in the corner, all tied up in rope? It's... humming?"],
            ['bixie', 'excited', "It's full of treasure! And it fills up again! I'm going to be QUEEN!"],
        ],
    },
    {
        id: 'magpie', title: 'A Magpie in the Window', reward: 100,
        goal: { t: 'tier', n: 1 }, goalText: 'Upgrade to the Iron-Bound Chest at the Workshop',
        lines: [
            ['opaline', '', "Pardon me! I couldn't help noticing all that sparkle. Opaline, curator, at your service."],
            ['bixie', 'happy', "A curator? What's a curator?"],
            ['opaline', '', 'Someone who knows her treasures. Each one has a kind, a size, a use, and a world it came from.'],
            ['opaline', '', "That old crate is a door, you know. Its trinkets come from other worlds: inns and deserts, dungeons and starfields."],
            ['bixie', 'determined', 'Then I need a better door! Something sturdier than rope.'],
        ],
    },
    {
        id: 'vex', title: 'Vex', reward: 200,
        goal: { t: 'bases', n: 60 }, goalText: 'Find 60 different trinkets',
        lines: [
            ['vex', 'smug', "Well, well. Little Bixie and her little box. I've got forty-two necklaces. FORTY-TWO."],
            ['bixie', 'worried', '...Whose necklaces are they, Vex?'],
            ['vex', 'smug', "Mine, now. That's how hoarding works. You grab, and you keep on grabbing."],
            ['bixie', 'determined', 'Not my hoard. Every piece in my scrapbook is found fair and square.'],
            ['vex', 'sulky', 'Pfft. Scrapbooks. See you at the Moot, Book-Goblin.'],
        ],
    },
    {
        id: 'shine', title: 'A Shine in the Dark', reward: 250,
        goal: { t: 'finishes' }, goalText: 'Find a Gilded and a Prismatic trinket',
        lines: [
            ['bixie', 'excited', 'Opaline! Some of them come out GOLD. Gold all over!'],
            ['opaline', '', "Gilded, dear. And if you're very lucky, Prismatic: every colour at once. Queens have been crowned for less."],
            ['bixie', 'happy', 'And every twenty-fifth open the crate hums extra loud. Lucky opens! I will watch the little bar.'],
        ],
    },
    {
        id: 'silver', title: 'Silver and Sapphire', reward: 400,
        goal: { t: 'tier', n: 2 }, goalText: 'Upgrade to the Silver Sapphire Chest',
        lines: [
            ['queen', 'kind', 'Bixie! I hear the rafters are rattling with your treasures.'],
            ['queen', 'kind', 'A word from an old queen: a finer chest finds rarer things. My first was a tin. I traded up.'],
            ['bixie', 'happy', "Thank you, Your Majesty! I'll save every coin."],
        ],
    },
    {
        id: 'page', title: 'The First Page', reward: 600,
        goal: { t: 'sets', n: 1 }, goalText: 'Complete your first set in the scrapbook',
        lines: [
            ['opaline', '', 'Look at your scrapbook: pages and pages, and every one with gaps.'],
            ['opaline', '', 'Fill a page completely, every finish of a teapot or every pocket-sized thing, and it is a set. Sets are what the Moot will count.'],
            ['bixie', 'determined', "One whole page. Let's do it!"],
        ],
    },
    {
        id: 'trick', title: "Vex's Trick", reward: 1200,
        goal: { t: 'kindSet' }, goalText: 'Complete a whole Kind (every Potion, every Toy...)',
        lines: [
            ['vex', 'smug', 'Heard you filled a page. Cute. I filled a whole SACK this morning.'],
            ['bixie', 'worried', "Vex... that's the Queen's teapot in your sack!"],
            ['vex', 'sulky', '...It looked lonely.'],
            ['queen', 'stern', 'VEX. Put. It. Back.'],
            ['bixie', 'happy', 'Trade your spares instead! My satchel turns old duplicates into new finds.'],
        ],
    },
    {
        id: 'golden', title: 'The Golden Ruby Chest', reward: 2000,
        goal: { t: 'tier', n: 3 }, goalText: 'Upgrade to the Golden Ruby Chest',
        lines: [
            ['bixie', 'excited', "A whole kind! Every single one! Opaline, I'm ready for a REAL chest."],
            ['opaline', '', "There's a Golden Ruby Chest in the junk-shop window, dear, and it is very dear indeed."],
            ['bixie', 'determined', "Then I'll sell my spares and fill pages until I can buy it!"],
        ],
    },
    {
        id: 'souvenirs', title: 'Souvenirs', reward: 3000,
        goal: { t: 'fromSets', n: 12 }, goalText: 'Complete 12 Souvenir sets, one for each of 12 worlds',
        lines: [
            ['opaline', '', 'Every world the crate opens onto leaves souvenirs. A desert, an inn, a harbour full of toy trucks...'],
            ['bixie', 'proud', 'The Queen said a goblin should know where every piece comes from.'],
            ['bixie', 'excited', "So I'll collect a whole set from every world!"],
        ],
    },
    {
        id: 'eve', title: 'The Eve of the Moot', reward: 6000,
        goal: { t: 'broad', n: 30 }, goalText: 'Complete 30 of the 42 big sets (Kinds, Sizes, Uses, Souvenirs)',
        lines: [
            ['queen', 'kind', 'The Moot is close, little one. The whole warren is talking about Bixie and her book.'],
            ['vex', 'sulky', '...Okay. Fine. Your hoard is better. Can I see the toy trucks?'],
            ['bixie', 'happy', "Of course! Sit down, I'll show you the souvenir pages."],
            ['bixie', 'determined', 'Thirty big sets before the Moot. Every kind, size, use and world I can manage.'],
        ],
    },
    {
        id: 'moot', title: 'The Great Hoard Moot', reward: 10000,
        goal: { t: 'broad', n: 42 }, goalText: 'Complete all 42 big sets',
        lines: [
            ['narrator', '', 'Every goblin of the rafters climbs to the Moot, dragging their hoards behind them.'],
            ['bixie', 'worried', 'There are still a few gaps... I want it to be perfect. Every kind, every size, every use, every world.'],
            ['opaline', '', 'Then fill them, dear. The Moot will wait for the finest hoard.'],
        ],
    },
    {
        id: 'queen', title: 'Queen Bixie', reward: 0, cg: 'coronation',
        goal: null, goalText: 'Find every finish of everything: all 2,004 finds',
        lines: [
            ['narrator', '', 'The Moot falls silent as Bixie opens her scrapbook. Page after page, every piece in its place.'],
            ['queen', 'kind', 'Every kind. Every size. Every use. A souvenir from every world. And she knows them all.'],
            ['queen', 'kind', 'Bixie of the Rafters, wear the crown of spoons. You are the Goblin Queen!'],
            ['vex', 'smug', '...Long live the Book-Goblin. Er, Queen.'],
            ['bixie', 'crowned', "Thank you! But listen, the crate's still humming... and there are Prismatics I've never seen."],
            ['bixie', 'crowned', "A queen's collection is never finished. Let's keep going!"],
        ],
    },
];

export const LAST = STORY.length - 1;
