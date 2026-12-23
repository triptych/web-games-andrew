// Every table in the game. Coin prizes are written in "units": unit(G) in game.js is worth about ten seconds of
// whatever the player earns now, so a prize feels the same size at level 2 and at level 40.

/** What opens at which level, with its Hook Card: what the trick is, and why it works on people. */
export const FEATURES = [
    { id: 'tap', lv: 1, name: 'The Big Coin', icon: 'coin', trick: 'Tap to earn',
        how: 'One tap, one coin, one ding. The combo makes stopping feel like a waste, and the energy bar stops you just before you get bored.',
        wild: 'Clicker games, and the tap-to-earn craze of 2024 where millions tapped a picture of a hamster.' },
    { id: 'login', lv: 1, name: 'Coin of the Day', icon: 'calendar', trick: 'Daily login streak',
        how: 'Day 7 is always the big one, and a streak is something you own. People work much harder to keep a thing than to get it.',
        wild: 'Nearly every free mobile game, and language apps. Some sell "streak freezes": insurance against a worry they created.' },
    { id: 'machines', lv: 2, name: 'The Funfair', icon: 'm8', trick: 'Idle income',
        how: 'The number goes up even while you do nothing, so doing nothing feels like progress, and coming back feels like payday.',
        wild: 'Idle and tycoon games. Each upgrade costs a bit more than the last, so you are always nearly there.' },
    { id: 'gift', lv: 2, name: 'Free Gift', icon: 'gift', trick: 'The free gift timer',
        how: 'It is free, but only every few minutes. A short wait turns "one quick look" into "I may as well stay until the next one".',
        wild: 'Shop tabs with one free box a day, put right next to the boxes that are not.' },
    { id: 'punch', lv: 2, name: 'Ten a Day', icon: 'punch', trick: 'Check in 10 times a day',
        how: 'Ten little reasons to pick up the phone. After the fourth or fifth you stop deciding to. It is just what your thumb does.',
        wild: 'Energy refills, hourly bonuses and lunchtime log-in windows.' },
    { id: 'wheel', lv: 3, name: 'Lucky Wheel', icon: 'wheel', trick: 'Spin the wheel',
        how: 'You never know which spin pays, so every spin might. Rewards that arrive at random hold attention far better than ones on a schedule.',
        wild: 'Shopping apps and casino-style games. Some wheels stop a hair before the jackpot on purpose. This one is honest: the odds are printed under it.' },
    { id: 'week', lv: 3, name: 'Gems of the Week', icon: 'gemjar', trick: 'The weekly reset',
        how: 'It disappears on Monday, so on Sunday night it suddenly matters. Nothing about the gems changed. Only the clock did.',
        wild: 'Weekly challenges, weekly shops, weekly everything.' },
    { id: 'play', lv: 3, name: 'Stay a While', icon: 'clock', trick: 'Playtime rewards',
        how: 'A present for being here one minute, then three, then five. The gaps grow slowly enough that you do not notice them growing.',
        wild: '"Online rewards" in mobile RPGs. The game is paying you to leave it open.' },
    { id: 'month', lv: 4, name: 'Bonus of the Month', icon: 'moon', trick: 'The limited edition',
        how: 'A sticker you can only get this month. Rare is not the same as good, but it is very hard to feel the difference.',
        wild: 'Seasonal skins and limited events. Here it comes round again next year, and Dot will remind you.' },
    { id: 'scratch', lv: 4, name: 'Scratch Card', icon: 'scratch', trick: 'Scratch to reveal',
        how: 'The prize was fixed before you touched it. Scratching only makes you feel you had a hand in it.',
        wild: 'Lottery tickets, checkout pop-ups, "you have won a discount" cards.' },
    { id: 'chests', lv: 5, name: 'Chest Queue', icon: 'c1a', trick: 'Chests that take time to open',
        how: 'You won it, it is yours, and you cannot have it for twenty minutes. A few gems would fix that. That is an appointment, made for you.',
        wild: 'Card battlers with four chest slots, and farm games where the crops are done at 3 a.m.' },
    { id: 'quests', lv: 5, name: 'Daily List', icon: 'check', trick: 'The to-do list',
        how: 'An unfinished list itches. Five small jobs, and the last box pays the most, so four out of five feels like zero.',
        wild: 'Daily quests everywhere. Notice that the list quietly tours you through every other feature.' },
    { id: 'caps', lv: 6, name: 'Sticker Capsules', icon: 'capsule', trick: 'Gacha and the pity timer',
        how: 'Random boxes with four rarities. "Pity" promises a good one after enough bad ones, so quitting now would waste the bad ones.',
        wild: 'Hero collectors and loot boxes. Several countries now make games print the odds, or restrict them.' },
    { id: 'album', lv: 6, name: 'Sticker Album', icon: 'book', trick: 'Sets to complete',
        how: 'Seven of eight is not nearly full. It is one hole, shaped exactly like the thing you do not have.',
        wild: 'Football stickers, and the album seasons of the big board-game and slot apps.' },
    { id: 'slots', lv: 7, name: 'Three in a Row', icon: 'slots', trick: 'Slots and the bet button',
        how: 'Two matching and one off reads as "so close", though it is just a loss. The ×10 button makes the same spin feel braver.',
        wild: 'Coin games built on a slot machine, with about five free spins an hour to keep you calling back.' },
    { id: 'piggy', lv: 7, name: 'Piggy Bank', icon: 'piggy', trick: 'The piggy bank',
        how: 'It fills with money that is already yours, where you can see it. In most games you then pay real cash for the hammer.',
        wild: 'Puzzle and casino apps. Here the hammer is free.' },
    { id: 'pass', lv: 8, name: 'Season Pass', icon: 'pass', trick: 'The battle pass',
        how: 'Two rows of prizes, and you can see what the locked row would have given you. It also started partly full: people given a head start on a card finish it far more often.',
        wild: 'Every big shooter since about 2017. In a car wash study, pre-stamped cards were finished by 34% of people and empty ones by 19%.' },
    { id: 'wrap', lv: 8, name: 'Bubble Wrap', icon: 'wrap', trick: 'Pure tactile pleasure',
        how: 'No trick. Popping is nice. But you will not leave three bubbles unpopped, will you?',
        wild: 'Fidget apps, and the satisfying little click in every good button.' },
    { id: 'ads', lv: 9, name: 'Watch to Double', icon: 'tv', trick: 'The rewarded advert',
        how: 'You choose to watch, so it does not feel like an interruption. Five seconds for double coins sounds fair every single time.',
        wild: 'Most free games. All the adverts here are for things that do not exist.' },
    { id: 'pick', lv: 9, name: 'Pick a Box', icon: 'boxes', trick: 'The one you did not pick',
        how: 'After you choose, it shows you what was in the others. Regret is a wonderful reason to go again.',
        wild: 'Bonus rounds, and end-of-level card flips.' },
    { id: 'plinko', lv: 10, name: 'Coin Drop', icon: 'plinko', trick: 'Watching it fall',
        how: 'The result takes four seconds to arrive and you lean the whole way. Anticipation is the fun part. The prize is just the end of it.',
        wild: 'TV game shows, then every casino app.' },
    { id: 'offer', lv: 10, name: 'Flash Sale', icon: 'tag', trick: 'The countdown and the crossed-out price',
        how: 'The big number was never the price. It is there so the small number looks kind, and the clock is there so you do not do the sums.',
        wild: 'Shops, travel sites and "starter packs". When this timer runs out, a new one starts. They all do that.' },
    { id: 'code', lv: 11, name: 'Code of the Day', icon: 'safe', trick: 'The daily puzzle',
        how: 'One a day, the same for the whole day, so it becomes a ritual. This one is honestly rather nice.',
        wild: 'Daily word games, and the daily combos of tap-to-earn apps.' },
    { id: 'league', lv: 12, name: 'Robot League', icon: 'trophy', trick: 'The leaderboard',
        how: 'There is always somebody just ahead of you, and always somebody just behind. In plenty of games they are robots. Ours say so.',
        wild: 'Weekly leagues in learning apps, tournaments in puzzle games.' },
    { id: 'claimall', lv: 13, name: 'The Claim All Button', icon: 'button', trick: 'Relief from a chore the game gave you',
        how: 'First we made twenty things to collect. Now we give you a button that makes them go away, and it feels like a present.',
        wild: 'Often sold as part of a monthly subscription. Yours is free. You earned it, one red dot at a time.' },
    { id: 'reinstall', lv: 15, name: 'Reinstall', icon: 'rocket', trick: 'Prestige',
        how: 'Throw it all away for a small permanent bonus, and get the lovely fast beginning again. The number goes back to zero so that it can go up.',
        wild: 'Every idle game, and starting a new notebook in January.' },
];
export const FEATURE = Object.fromEntries(FEATURES.map((f) => [f.id, f]));

export const MACHINES = [
    ['Couch Cushions', 15, 0.3, 'There is always one more coin down there.'], ['Vending Machine', 150, 2, 'It ate the coin. That is income.'],
    ['Arcade Cabinet', 2200, 13, 'Insert coin. Insert another.'], ['Popcorn Wagon', 36e3, 85, 'Salty, so they buy the lemonade.'],
    ['Claw Machine', 650e3, 560, 'It nearly had it that time.'], ['Photo Booth', 13e6, 3900, 'Four poses, one good one.'],
    ['Little Carousel', 280e6, 28e3, 'Round and round. That is the whole business.'], ['Ferris Wheel', 6.5e9, 210e3, 'It stops at the top so you will want to again.'],
    ['Roller Coaster', 160e9, 1.6e6, 'Two hours of queue for ninety seconds.'], ['Rocket Ride', 4.2e12, 13e6, 'Numbers go up. So do you.'],
    ['Golden Castle', 120e12, 110e6, 'Nobody knows what it does. Everybody wants one.'],
].map(([name, cost, rate, line], i) => ({ id: 'm' + (i + 1), name, cost, rate, line }));
export const MACHINE_GROW = 1.17, MILESTONES = [10, 25, 50, 100, 150, 200, 300, 400, 500];   // each one doubles that machine
export const TAP_COST = 25, TAP_GROW = 1.32;

/** Prizes are { coins (in units), gems, tickets, caps, boost (seconds of ×2), happy (seconds of ×3) }. */
export const LOGIN = [
    { coins: 10 }, { tickets: 3 }, { coins: 20 }, { gems: 15 }, { tickets: 6 }, { coins: 45, gems: 10 }, { coins: 90, gems: 40, tickets: 10, caps: 3 },
];
export const REPAIR_GEMS = 25, MAX_FREEZES = 3, STREAK_BONUS = 0.02;
export const PUNCH_WAIT = [1, 2, 3, 5, 8, 10, 15, 20, 30];         // minutes after each punch until the next one
export const PUNCH = [
    { coins: 4 }, { coins: 6 }, { tickets: 1 }, { coins: 10 }, { gems: 5 }, { coins: 15 }, { tickets: 3 }, { coins: 25 }, { gems: 10 }, { coins: 60, gems: 20, tickets: 5, caps: 1 },
];
export const PLAY = [[1, { coins: 5 }], [3, { tickets: 2 }], [5, { coins: 25, gems: 5 }], [10, { tickets: 3, gems: 5 }], [15, { coins: 35 }], [20, { caps: 1 }],
    [30, { coins: 60, gems: 10 }], [45, { tickets: 8 }], [60, { coins: 100, gems: 20, caps: 1 }]].map(([min, prize]) => ({ min, prize }));
export const WEEK_GEMS = 40, WEEK_PER_DAY = 10;
export const WEEK_QUESTS = [['taps', 1200, 'Tap the Big Coin'], ['plays', 60, 'Play in the Arcade'], ['claims', 80, 'Claim things'], ['chests', 12, 'Open chests']]
    .map(([stat, goal, text]) => ({ stat, goal, text, prize: { gems: 25, tickets: 3 } }));
export const MONTH_PRIZE = { coins: 120, gems: 30, tickets: 5 };
export const STAMPS = [[1, { coins: 10 }], [3, { tickets: 4 }], [5, { gems: 15 }], [10, { caps: 3 }], [15, { gems: 40 }], [20, { tickets: 20 }], [25, { coins: 300, gems: 100, caps: 5 }]]
    .map(([days, prize]) => ({ days, prize }));

export const GIFT_WAIT = 3;
export const GIFTS = [[44, { coins: 6 }], [22, { tickets: 1 }], [16, { gems: 2 }], [12, { boost: 60 }], [6, { caps: 1 }]];
export const WHEEL_WAIT = 4, WHEEL_PITY = 30;
/** Ten slices in the order they are painted. The first number is the chance in percent. */
export const WHEEL = [[18, { coins: 4 }], [12, { gems: 3 }], [15, { coins: 8 }], [14, { tickets: 1 }], [11, { coins: 15 }], [6, { caps: 1 }], [10, { boost: 60 }], [8, { tickets: 3 }], [4, { gems: 15 }], [2, { coins: 100 }]];
export const JACKPOT = 9;
export const SCRATCH = [['cherry', 34, { coins: 5 }], ['coin', 26, { coins: 8 }], ['star', 14, { coins: 15 }], ['clover', 12, { tickets: 3 }], ['gem', 8, { gems: 8 }], ['crown', 4, { coins: 60 }], ['heart', 2, { caps: 2 }]]
    .map(([sym, w, prize]) => ({ sym, w, prize }));
export const REEL = [['cherry', 30, { coins: 25 }], ['coin', 25, { coins: 40 }], ['star', 17, { tickets: 6 }], ['gem', 13, { gems: 25 }], ['dot', 10, { coins: 120, caps: 1 }], ['crown', 5, { coins: 700, gems: 50 }]]
    .map(([sym, w, three]) => ({ sym, w, three }));
export const REEL_PAIR = { coins: 5 }, REEL_NONE = { coins: 2 };
export const BETS = [1, 3, 10];
export const PLINKO_ROWS = 8, PLINKO = [80, 20, 8, 4, 2, 4, 8, 20, 80];
export const WRAP = { size: 30, wait: 60, pop: 0.25, gems: 3, tickets: 1, done: { coins: 5 } };

export const CHESTS = [
    { id: 'c1', name: 'Wooden Chest', w: 58, min: 1, coins: 10, gems: 2, tickets: 1, caps: 0.2 }, { id: 'c2', name: 'Silver Chest', w: 28, min: 5, coins: 25, gems: 6, tickets: 3, caps: 1 },
    { id: 'c3', name: 'Golden Chest', w: 11, min: 20, coins: 70, gems: 15, tickets: 6, caps: 2 }, { id: 'c4', name: 'Royal Chest', w: 3, min: 60, coins: 200, gems: 50, tickets: 15, caps: 5 },
];
export const CHEST_EVERY = 8;               // arcade plays and claims between chests
export const RARITY = [
    { id: 'common', name: 'Common', p: 70, gems: 1, bonus: 0.02 }, { id: 'rare', name: 'Rare', p: 22, gems: 2, bonus: 0.05 },
    { id: 'epic', name: 'Epic', p: 6.5, gems: 6, bonus: 0.15 }, { id: 'legend', name: 'Legendary', p: 1.5, gems: 20, bonus: 0.4 },
];
export const CAP_GEMS = 25, PITY_EPIC = 15, PITY_LEGEND = 60, NEW_LEAN = 0.12, STAR_AT = [1, 2, 4, 8, 16];
export const RANK = [0, 0, 0, 0, 1, 1, 2, 3];   // rarity by place in a set of eight
export const SETS = [
    ['Pocket Things', ['Bent Paperclip', 'Odd Button', 'Bottle Cap', 'Good Pebble', 'Rubber Band', 'Loose Key', 'Last Mint', 'Lucky Penny']],
    ['Snack Break', ['Popcorn', 'Soft Pretzel', 'Sprinkle Donut', 'Gummy Worm', 'Hot Ramen', 'Pizza Slice', 'Fancy Macaron', 'Golden Nugget']],
    ['Desk Pets', ['Stapler Crab', 'Mug Cat', 'Sticky Bird', 'Eraser Mouse', 'Pot Frog', 'Cable Snake', 'Lamp Giraffe', 'Disco Hamster']],
    ['Weather Moods', ['Happy Sun', 'Glad Puddle', 'Curly Breeze', 'Snowflake', 'Cheeky Thunder', 'Double Rainbow', 'Sleepy Moon', 'Golden Comet']],
    ['Night Shift', ['Wide Owl', 'Biscuit Raccoon', 'Soft Moth', 'Little Bat', 'Backpack Possum', 'Firefly Jar', 'Pyjama Fox', 'Moon Rabbit']],
    ['Royal Nonsense', ['Crown Duck', 'Sir Potato', 'Frog Prince', 'Queen Toast', 'Pickle Duke', 'Jester Pineapple', 'Baron Cactus', 'Emperor Goose']],
].map(([name, items], s) => ({ name, items: items.map((n, i) => ({ id: `s${s}${i}`, name: n, rank: RANK[i] })) }));
export const STICKERS = SETS.flatMap((s) => s.items);
export const SET_PRIZE = { coins: 150, gems: 60, tickets: 10 }, SET_BONUS = 0.25;
export const MONTHS = ['Snow Globe', 'Heart Locket', 'Kite', 'Umbrella', 'Flower Basket', 'Pink Shades', 'Ice Pop', 'Seashell', 'Golden Acorn', 'Pumpkin', 'Cosy Mug', 'Gingerbread House'];
export const MONTH_BONUS = 0.25;

export const QUESTS = [
    ['taps', 120, 'Tap the Big Coin', 'tap'], ['wheel', 3, 'Spin the Lucky Wheel', 'wheel'], ['scratch', 3, 'Scratch cards', 'scratch'], ['slots', 5, 'Pull the slots', 'slots'],
    ['plinko', 4, 'Drop coins', 'plinko'], ['pops', 30, 'Pop bubbles', 'wrap'], ['chests', 2, 'Open chests', 'chests'], ['bought', 10, 'Buy for the funfair', 'machines'],
    ['punches', 4, 'Check in', 'punch'], ['balloons', 2, 'Catch golden balloons', 'tap'], ['capsules', 3, 'Open capsules', 'caps'], ['gifts', 3, 'Take free gifts', 'gift'], ['picks', 3, 'Pick a box', 'pick'],
].map(([stat, goal, text, f]) => ({ stat, goal, text, f }));
export const QUEST_PRIZE = { coins: 8, gems: 3 }, QUEST_ALL = { coins: 40, gems: 20, tickets: 5, caps: 1 };

export const PASS_TIERS = 30, PASS_GEMS = 150, PASS_START = 130;
export const passNeed = (i) => 260 + 24 * i;
const FREE = [{ coins: 8 }, { tickets: 1 }, { coins: 12 }, { gems: 5 }, { caps: 1 }], GOLD = [{ gems: 10 }, { coins: 30 }, { tickets: 5 }, { caps: 2 }, { coins: 60, gems: 25 }];
export const PASS = Array.from({ length: PASS_TIERS }, (_, i) => (i === PASS_TIERS - 1
    ? { free: { coins: 150, gems: 50 }, gold: { coins: 500, gems: 150, caps: 10 } } : { free: FREE[i % 5], gold: GOLD[i % 5] }));

export const PIGGY = { share: 0.1, cap: 40, gems: 5 };
export const CODE = { syms: ['cherry', 'star', 'crown', 'clover', 'heart', 'moon', 'gem', 'coin'], len: 3, tries: 6, prize: { coins: 60, gems: 12, caps: 1 }, sorry: { coins: 10 } };
export const TIERS = ['Paper', 'Copper', 'Silver', 'Gold', 'Diamond'];
export const LEAGUE_PACE = [500, 1200, 2600, 5000, 9000];           // what the best robot will have by the end of the week
export const ROBOTS = ['Beepsworth', 'Sunny', 'Toastron', 'Lovebyte', 'Visor V', 'Moustachio', 'Meowtron', 'Sir Bits', 'DJ Volt', 'Chef Sprocket', 'Goldie Gear', 'Snorebot'];
export const LEAGUE_PRIZE = [{ gems: 60, caps: 3 }, { gems: 40, caps: 2 }, { gems: 30, caps: 1 }, { gems: 15 }, { gems: 15 }, { gems: 10 }];
export const AD = { boost: 240, max: 1200, chest: 10 };             // seconds of ×2, the most it can stack, minutes off a chest
export const OFFERS = [
    { id: 'tub', name: 'Ticket Tub', coins: 18, prize: { tickets: 10 } }, { id: 'nibble', name: 'Gem Nibble', coins: 30, prize: { gems: 15 } },
    { id: 'crate', name: 'Capsule Crate', gems: 45, prize: { caps: 4 } }, { id: 'tin', name: 'Tinned Happy Minute', gems: 10, prize: { happy: 60, tickets: 2 } },
];
export const OFFER_MIN = 10;
export const BALLOON = { every: [40, 80], stay: 14 };
export const BALLOONS = [[48, { coins: 6 }], [22, { tickets: 1 }], [15, { gems: 2 }], [15, { happy: 30 }]];
export const ENERGY = { max: 120, regen: 3 }, COMBO = { gap: 1.1, step: 0.02, max: 3, fever: 60, secs: 8, mult: 5 }, CRIT = { p: 0.04, mult: 10 };
export const OFFLINE = { after: 90, hours: 8, share: 0.5 };
export const LOYAL = { at: 1e9, bonus: 0.04 };
export const RATE_GEMS = 25;
export const XP = { tap: 0.25, buy: 2, play: 9, claim: 10, pop: 0.7, quest: 25 };
export const xpNeed = (lv) => (lv === 1 ? 13 : Math.round(30 + 34 * (lv - 1) ** 1.27));     // the first one comes almost at once
export const LEVEL_PRIZE = { coins: 8, gems: 4, tickets: 2 };

export const TROPHIES = [
    ['taps', 'Thumb of Steel', 'taps', [100, 1000, 5000, 20000, 100000]], ['claims', 'Red Dot Hunter', 'things claimed', [20, 100, 500, 2000, 10000]],
    ['days', 'Regular', 'days visited', [2, 7, 30, 100, 365]], ['wheel', 'Dizzy', 'wheel spins', [5, 25, 100, 500, 2000]],
    ['scratch', 'Itchy Fingers', 'cards scratched', [5, 25, 100, 500, 2000]], ['slots', 'Three of a Kind', 'slot pulls', [10, 50, 200, 1000, 5000]],
    ['plinko', 'Gravity Fan', 'coins dropped', [5, 25, 100, 500, 2000]], ['pops', 'Pop Star', 'bubbles popped', [30, 300, 1500, 6000, 30000]],
    ['chests', 'Lid Lifter', 'chests opened', [3, 15, 60, 250, 1000]], ['capsules', 'Just One More', 'capsules opened', [5, 30, 120, 500, 2000]],
    ['balloons', 'Sky Watcher', 'balloons caught', [2, 10, 50, 200, 1000]], ['bought', 'Showrunner', 'funfair rides bought', [10, 100, 400, 1000, 3000]],
    ['ads', 'Target Audience', 'pretend adverts watched', [1, 10, 40, 150, 500]], ['codes', 'Safe Cracker', 'codes cracked', [1, 5, 20, 60, 200]],
    ['piggies', 'Hammer Time', 'piggy banks opened', [1, 5, 25, 100, 400]], ['reinstalls', 'Fresh Start', 'reinstalls', [1, 3, 8, 20, 50]],
].map(([stat, name, unit, goals]) => ({ stat, name, unit, goals }));
export const TROPHY_GEMS = [3, 6, 12, 25, 60];

export const ADVERTS = [
    ['Sock Quest', 'He lost his other half. He will find it.'], ['Duck Dentist', 'Open wide. Quack twice.'], ['Idle Toast Tycoon', 'It pops up while you sleep!'],
    ['Merge Grandmas', 'Two grandmas become one LEGENDARY grandma.'], ['Trolley Drift 9', 'One wheel is always broken.'], ['Is It Soup?', '94% of people cannot reach level 3. It is soup.'],
];
