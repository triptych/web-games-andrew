// Every table in the game: items, crops, animals, machines, recipes, colony projects, fish, goals.

export const SEASONS = ['Thaw', 'Highsun', 'Emberfall', 'Longnight'];
export const SEASON_NOTE = ['Everything is waking up.', 'Long gold days.', 'The canopies turn copper.', 'Two moons, soft snow.'];

// item: name, icon, sell price, kind, and what it is. Icons are emoji until art/item/<id>.webp exists.
export const ITEMS = {
    // gathered
    wood: { name: 'Glowpine Log', icon: '🪵', sell: 3, kind: 'material', about: 'Light, strong and faintly warm.' },
    fiber: { name: 'Reed Fibre', icon: '🌾', sell: 1, kind: 'material', about: 'From bushes and tall grass. Animals like it too.' },
    stone: { name: 'Fieldstone', icon: '🪨', sell: 2, kind: 'material', about: 'Lavender-grey, good for walls.' },
    scrap: { name: 'Old Scrap', icon: '⚙️', sell: 4, kind: 'material', about: 'Bits of the first ship. Still good.' },
    copper: { name: 'Sun Copper Ore', icon: '🟠', sell: 8, kind: 'material', about: 'From the Crystal Flats.' },
    cobalt: { name: 'Night Cobalt Ore', icon: '🔵', sell: 16, kind: 'material', about: 'Deeper seams. Needs a Mk II tool.' },
    crystal: { name: 'Hum Crystal', icon: '🔮', sell: 30, kind: 'mineral', about: 'Rings if you hold it to your ear.' },
    geode: { name: 'Star Geode', icon: '💠', sell: 75, kind: 'mineral', about: 'A little night sky in a rock.' },
    plate: { name: 'Copper Plate', icon: '🟧', sell: 24, kind: 'material', about: 'Smelted from Sun Copper.' },
    alloy: { name: 'Cobalt Alloy', icon: '🟦', sell: 55, kind: 'material', about: 'For the clever machines.' },
    // forage
    moonberry: { name: 'Moonberry', icon: '🫐', sell: 12, kind: 'forage', food: 6, about: 'Grows on bushes. Stains everything.' },
    pinkcap: { name: 'Pinkcap', icon: '🍄', sell: 16, kind: 'forage', food: 10, season: 0, about: 'A polite little mushroom.' },
    sunpetal: { name: 'Sunpetal', icon: '🌼', sell: 18, kind: 'forage', season: 1, about: 'Turns to face whoever is kindest.' },
    copperleaf: { name: 'Copperleaf', icon: '🍁', sell: 20, kind: 'forage', season: 2, about: 'Jingles when dry.' },
    snowbell: { name: 'Snowbell', icon: '🔔', sell: 24, kind: 'forage', season: 3, about: 'Opens only in the dark.' },
    shell: { name: 'Ripple Shell', icon: '🐚', sell: 14, kind: 'forage', about: 'Washed up on the south shore.' },
    // animal goods
    milk: { name: 'Moon Milk', icon: '🥛', sell: 32, kind: 'animal', food: 20, about: 'Creamy, and it glows a bit.' },
    egg: { name: 'Speckled Egg', icon: '🥚', sell: 20, kind: 'animal', food: 10, about: 'Puffhens are very proud of these.' },
    wool: { name: 'Cloud Wool', icon: '☁️', sell: 60, kind: 'animal', about: 'Floats if you let go.' },
    // made
    cheese: { name: 'Moon Cheese', icon: '🧀', sell: 85, kind: 'artisan', food: 30, about: 'Yes, everyone makes the joke.' },
    jam: { name: 'Colony Jam', icon: '🍯', sell: 70, kind: 'artisan', food: 22, about: 'One jar, one spoon, no witnesses.' },
    cloth: { name: 'Cloud Cloth', icon: '🧵', sell: 140, kind: 'artisan', about: 'Soft enough to nap in.' },
    // cooked
    flatbread: { name: 'Hull Flatbread', icon: '🫓', sell: 40, kind: 'meal', food: 40, about: 'Baked on an old hull plate.' },
    salad: { name: 'Thaw Salad', icon: '🥗', sell: 65, kind: 'meal', food: 45, about: 'Crunchy. Slightly luminous.' },
    omelette: { name: 'Puffhen Omelette', icon: '🍳', sell: 80, kind: 'meal', food: 55, about: 'The secret is not telling the hens.' },
    chowder: { name: 'Lakeside Chowder', icon: '🍲', sell: 120, kind: 'meal', food: 70, about: 'Any fish will do.' },
    pie: { name: 'Moonberry Pie', icon: '🥧', sell: 140, kind: 'meal', food: 70, about: 'Purple all the way down.' },
    curry: { name: 'Emberfall Curry', icon: '🍛', sell: 190, kind: 'meal', food: 90, about: 'Warms you to the boots.' },
    cocoa: { name: 'Starlight Cocoa', icon: '☕', sell: 90, kind: 'meal', food: 50, about: 'For cold nights and good company.' },
    // tokens
    bouquet: { name: 'Starbloom Bouquet', icon: '💐', sell: 50, kind: 'token', about: 'Give this to a close friend to ask them out.' },
    twinring: { name: 'Twinring', icon: '💍', sell: 200, kind: 'token', about: 'Two bands of cobalt that hum in the same key.' },
};

// crop: season(s), days to ripen, days to regrow (0 = once), seed price, sell price, yield
export const CROPS = {
    skyradish: { name: 'Skyradish', icon: '🔴', seasons: [0], days: 2, seed: 10, sell: 24, food: 12, about: 'Quick, crisp, cheerful.' },
    moonpea: { name: 'Moonpea', icon: '🫛', seasons: [0], days: 4, regrow: 2, seed: 30, sell: 26, food: 10, about: 'Keeps giving all season.' },
    starberry: { name: 'Starberry', icon: '🍓', seasons: [0, 1], days: 5, regrow: 3, seed: 55, sell: 50, food: 18, about: 'Five points. Very sweet.' },
    hullwheat: { name: 'Hullwheat', icon: '🌾', seasons: [0, 1, 2], days: 3, seed: 8, sell: 18, yield: 2, about: 'Bread for people, fodder for cows.' },
    comettomato: { name: 'Comet Tomato', icon: '🍅', seasons: [1], days: 4, regrow: 2, seed: 45, sell: 38, food: 14, about: 'Leaves a tail when thrown.' },
    sunmelon: { name: 'Sunmelon', icon: '🍈', seasons: [1], days: 6, seed: 70, sell: 170, food: 40, about: 'Heavy as a toddler.' },
    starcorn: { name: 'Starcorn', icon: '🌽', seasons: [1, 2], days: 5, regrow: 3, seed: 60, sell: 58, food: 16, about: 'Pops into tiny stars.' },
    embergourd: { name: 'Ember Gourd', icon: '🎃', seasons: [2], days: 6, seed: 80, sell: 195, food: 40, about: 'Lights itself at dusk.' },
    rustroot: { name: 'Rustroot', icon: '🥔', seasons: [2], days: 3, seed: 25, sell: 32, yield: 2, food: 14, about: 'Humble. Dependable. Delicious.' },
    plumlantern: { name: 'Plum Lantern', icon: '🍇', seasons: [2], days: 4, regrow: 2, seed: 55, sell: 46, food: 14, about: 'Little purple lamps on a vine.' },
    frostcap: { name: 'Frostcap', icon: '🍄', seasons: [3], days: 3, seed: 35, sell: 62, food: 14, about: 'Likes the cold and says so.' },
    glowkale: { name: 'Glowkale', icon: '🥬', seasons: [3], days: 4, regrow: 2, seed: 50, sell: 45, food: 16, about: 'You can read by it.' },
    aurorabean: { name: 'Aurora Bean', icon: '🫘', seasons: [3], days: 6, seed: 90, sell: 215, food: 20, about: 'Different colour every morning.' },
};
for (const [id, c] of Object.entries(CROPS)) {
    ITEMS[id] = { name: c.name, icon: c.icon, sell: c.sell, kind: 'crop', food: c.food, about: c.about };
    ITEMS['seed_' + id] = { name: c.name + ' Seeds', icon: '🌱', sell: Math.floor(c.seed / 3), kind: 'seed', crop: id, about: `${c.seasons.map((s) => SEASONS[s]).join(', ')} · ${c.days} days${c.regrow ? `, then every ${c.regrow}` : ''}` };
}

// fish: seasons, hours, where it bites best
export const FISH = {
    pebblefin: { name: 'Pebblefin', sell: 18, seasons: [0, 1, 2, 3], from: 6, to: 24, w: 10 },
    mintminnow: { name: 'Mint Minnow', sell: 22, seasons: [0, 1], from: 6, to: 18, w: 7 },
    lanternfish: { name: 'Lampfish', sell: 48, seasons: [0, 1, 2, 3], from: 18, to: 24, w: 5 },
    ringray: { name: 'Ring Ray', sell: 70, seasons: [1, 2], from: 10, to: 20, w: 3 },
    coppertail: { name: 'Coppertail', sell: 40, seasons: [2], from: 6, to: 24, w: 6 },
    icekoi: { name: 'Ice Koi', sell: 65, seasons: [3], from: 6, to: 24, w: 5 },
    sleepyeel: { name: 'Sleepy Eel', sell: 55, seasons: [0, 3], from: 6, to: 11, w: 4 },
    cometcarp: { name: 'Comet Carp', sell: 180, seasons: [0, 1, 2, 3], from: 20, to: 24, w: 1 },
};
for (const [id, f] of Object.entries(FISH)) ITEMS[id] = { name: f.name, icon: '🐟', sell: f.sell, kind: 'fish', food: 15, about: `${f.seasons.length === 4 ? 'All year' : f.seasons.map((s) => SEASONS[s]).join(', ')}, ${f.from}:00 to ${f.to}:00` };

export const ANIMALS = {
    cow: { name: 'Mooncow', icon: '🐄', price: 400, good: 'milk', verb: 'Milk', grow: 2, every: 1, names: ['Buttercup', 'Moolah', 'Clementine', 'Pudding', 'Juno', 'Marzipan', 'Biscuit', 'Dumpling'], about: 'Woken from a very old freezer. Extremely calm about it.' },
    hen: { name: 'Puffhen', icon: '🐔', price: 180, good: 'egg', verb: 'Collect', grow: 1, every: 1, names: ['Pom', 'Dot', 'Nugget', 'Waffle', 'Bean', 'Tuft', 'Clove', 'Pepper'], about: 'Native, round, and always slightly surprised.' },
    fluff: { name: 'Fluffalo', icon: '🐑', price: 650, good: 'wool', verb: 'Shear', grow: 3, every: 2, names: ['Nimbus', 'Truffle', 'Mallow', 'Bramble', 'Haggis', 'Cumulus'], about: 'Nine-tenths wool, one-tenth opinion.' },
};

// things you craft and set down. power > 0 makes power; < 0 uses it. need: the colony project that teaches it.
export const PLACE = {
    sprinkler: { name: 'Mist Sprinkler', icon: '💦', cost: { scrap: 4, plate: 1 }, power: -1, r: 1, about: 'Waters the 8 tiles around it every morning.' },
    raindrone: { name: 'Rain Drone', icon: '🛸', cost: { alloy: 2, crystal: 1, plate: 2 }, power: -2, r: 2, need: 'workshop', about: 'Waters 24 tiles around it every morning.' },
    scrubber: { name: 'Murk Scrubber', icon: '🌀', cost: { scrap: 6, wood: 6, copper: 4 }, power: -1, r: 4, about: 'Slowly cleans the murk around it, day and night.' },
    scrubber2: { name: 'Bloom Engine', icon: '🌸', cost: { alloy: 3, plate: 4, crystal: 2 }, power: -3, r: 8, need: 'workshop', about: 'Cleans a huge circle, even deep murk.' },
    harvester: { name: 'Harvest Bot', icon: '🤖', cost: { plate: 5, crystal: 1, scrap: 8 }, power: -2, r: 3, need: 'workshop', about: 'Picks ripe crops around it and puts them in your pack.' },
    sawbot: { name: 'Woodwalker', icon: '🪚', cost: { plate: 3, scrap: 8, wood: 10 }, power: -2, r: 5, need: 'workshop', about: 'Prunes nearby trees for wood without felling them.' },
    drill: { name: 'Burrow Drill', icon: '⛏️', cost: { plate: 4, scrap: 6, stone: 15 }, power: -2, r: 0, need: 'workshop', about: 'Set it on rocky ground. Digs up stone and ore.' },
    milker: { name: 'Milkmaid Bot', icon: '🐮', cost: { plate: 4, alloy: 1, wood: 10 }, power: -2, r: 9, need: 'barn', about: 'Set it by the pasture. Gathers from every animal at dawn.' },
    panel: { name: 'Sunflower Panel', icon: '🌻', cost: { plate: 1, scrap: 3, crystal: 0 }, power: 4, about: 'Turns to the sun. Makes 4 power.' },
    smelter: { name: 'Little Smelter', icon: '🔥', cost: { stone: 12, copper: 3 }, power: 0, about: 'Turns ore into plates and alloy.' },
    churn: { name: 'Cheese Churn', icon: '🧀', cost: { wood: 12, plate: 1 }, power: 0, need: 'barn', about: 'Milk goes in. Patience. Cheese comes out.' },
    jampot: { name: 'Jam Pot', icon: '🍯', cost: { stone: 10, plate: 1 }, power: 0, about: 'Turns fruit and vegetables into jam.' },
    loom: { name: 'Cloud Loom', icon: '🧵', cost: { wood: 15, plate: 2 }, power: 0, need: 'barn', about: 'Weaves wool into cloth.' },
    warmlamp: { name: 'Season Lamp', icon: '🏮', cost: { alloy: 1, crystal: 2, plate: 1 }, power: -1, r: 2, need: 'lab', about: 'Any crop grows in its light, whatever the season.' },
    // decorations: charm
    path: { name: 'Stone Path', icon: '🧱', cost: { stone: 1 }, charm: 0.2, flat: true, about: 'You walk a little faster on it.' },
    fence: { name: 'Picket Fence', icon: '🚧', cost: { wood: 1 }, charm: 0.2, about: 'Mostly for looks. The cows know.' },
    lamp: { name: 'Firefly Lamp', icon: '💡', cost: { wood: 3, crystal: 0, copper: 1 }, charm: 2, light: 3.4, about: 'Lights up at dusk.' },
    bench: { name: 'Sitting Bench', icon: '🪑', cost: { wood: 6 }, charm: 2, about: 'Room for two.' },
    flowerbed: { name: 'Flower Bed', icon: '🌷', cost: { fiber: 4, stone: 2 }, charm: 2, about: 'Blooms in every season.' },
    windchime: { name: 'Hum Chime', icon: '🎐', cost: { crystal: 1, wood: 2 }, charm: 4, about: 'Sings when you walk past.' },
    bunting: { name: 'Bunting Pole', icon: '🎏', cost: { wood: 2, fiber: 5 }, charm: 3, about: 'Somebody cut up the parachutes.' },
    birdbath: { name: 'Star Pool', icon: '⛲', cost: { stone: 12, crystal: 1 }, charm: 5, about: 'Holds a small piece of sky.' },
    statue: { name: 'Cow Statue', icon: '🗿', cost: { stone: 25, geode: 1 }, charm: 9, light: 1.5, about: 'Moolah posed for hours.' },
};
for (const [id, p] of Object.entries(PLACE)) {
    for (const k of Object.keys(p.cost)) if (!p.cost[k]) delete p.cost[k];
    ITEMS[id] = { name: p.name, icon: p.icon, sell: 0, kind: 'place', about: p.about };
}

// processors: what goes in, what comes out, in game minutes
export const PROCESS = {
    smelter: [{ in: { copper: 2 }, out: 'plate', min: 60 }, { in: { cobalt: 2 }, out: 'alloy', min: 120 }],
    churn: [{ in: { milk: 1 }, out: 'cheese', min: 180 }],
    jampot: [{ in: { any: 2 }, out: 'jam', min: 180 }],
    loom: [{ in: { wool: 1 }, out: 'cloth', min: 240 }],
};
export const JAMMABLE = ['moonberry', 'skyradish', 'moonpea', 'rustroot', 'comettomato', 'plumlantern', 'glowkale', 'starberry', 'frostcap', 'starcorn'];

// cooked at the Galley. fish: any fish
export const RECIPES = {
    flatbread: { hullwheat: 2 },
    salad: { skyradish: 1, moonpea: 1, fiber: 1 },
    omelette: { egg: 2, pinkcap: 1 },
    chowder: { fish: 1, milk: 1, rustroot: 1 },
    pie: { moonberry: 4, hullwheat: 2 },
    curry: { embergourd: 1, rustroot: 1, plumlantern: 1 },
    cocoa: { milk: 1, starberry: 1 },
};
// made by hand from the Craft page
export const TOKENS = {
    bouquet: { cost: { fiber: 5, crystal: 1, moonberry: 2 }, need: null },
    twinring: { cost: { alloy: 2, geode: 1 }, need: 'fountain' },
};

// multitool levels
export const TOOL = [
    null,
    { name: 'Multitool Mk I', power: 1, water: 0 },
    { name: 'Multitool Mk II', power: 2, water: 0, cost: { plate: 5, wood: 20 }, credits: 300, about: 'Twice as strong. Breaks cobalt seams. Scrubs deep murk.' },
    { name: 'Multitool Mk III', power: 3, water: 1, cost: { alloy: 4, plate: 5 }, credits: 1200, about: 'Waters three tiles at once. Scrubs a wider patch.' },
    { name: 'Multitool Mk IV', power: 5, water: 2, cost: { alloy: 8, geode: 2 }, credits: 3500, about: 'Waters nine tiles. Trees fall when they see it coming.' },
];

// colony projects, in the order the Captain suggests. pop: settlers who move in.
export const PROJECTS = {
    galley: { name: 'The Galley', cost: { wood: 30, stone: 15 }, credits: 0, pop: 4, who: 'soren', about: 'A kitchen and a long table. Soren wakes up to run it, and you can cook.' },
    barn: { name: 'The Barn', cost: { wood: 45, stone: 25, fiber: 15 }, credits: 250, pop: 3, who: 'oona', about: 'Home for mooncows, puffhens and fluffalo. Oona comes with it.' },
    workshop: { name: 'The Workshop', cost: { wood: 35, scrap: 25, plate: 6 }, credits: 500, pop: 4, about: 'Tamsin gets a roof, and you get clever machines.' },
    lab: { name: 'The Seed Lab', cost: { wood: 30, stone: 30, plate: 5 }, credits: 700, pop: 4, about: 'Idris can breed hardier seeds: crops here ripen a day sooner.' },
    pad: { name: 'The Landing Pad', cost: { stone: 60, plate: 12, scrap: 30 }, credits: 1200, pop: 6, who: 'marisol', about: 'Shuttles bring trade. Everything you sell earns 15% more. Marisol lands first.' },
    hearth: { name: 'A Bigger Home', cost: { wood: 80, cloth: 1, plate: 6 }, credits: 1500, pop: 0, about: 'Your cabin gets a second room. Room for someone else, one day.' },
    observatory: { name: 'The Observatory', cost: { stone: 50, alloy: 6, crystal: 8 }, credits: 3000, pop: 5, who: 'nao', about: 'Nao can see the sky. You can see tomorrow, and more stars fall.' },
    fountain: { name: 'The Heart Fountain', cost: { stone: 80, crystal: 10, geode: 2 }, credits: 5000, pop: 6, about: 'The middle of everything. A place for festivals, and for weddings.' },
    dome: { name: 'The Great Dome', cost: { alloy: 15, plate: 20, crystal: 15, cloth: 4 }, credits: 15000, pop: 12, about: 'A garden under glass, big enough for the whole colony. The last thing on the Charter.' },
};
export const PROJECT_ORDER = Object.keys(PROJECTS);

export const FESTIVALS = [
    { id: 'thawfair', name: 'The Thaw Fair', place: 'farm' },
    { id: 'lakelights', name: 'Lake Lights', place: 'lake' },
    { id: 'emberfeast', name: 'The Ember Feast', place: 'galley' },
    { id: 'longnight', name: 'The Night of Two Moons', place: 'stars' },
];

// The next thing to do, one at a time. test(G) is true when it is done. All of them can be done in any order.
export const GOALS = [
    { id: 'talk', text: 'Say hello to Captain Ines by the ship', test: (G) => G.people.ines.met, give: { seed_skyradish: 8, seed_hullwheat: 4 } },
    { id: 'plant', text: 'Pick seeds in your bar and plant 6 on open grass', test: (G) => G.stats.planted >= 6, give: { moonberry: 3 } },
    { id: 'water', text: 'Water your seedlings', test: (G) => G.stats.watered >= 6, credits: 40 },
    { id: 'chop', text: 'Gather 12 logs from trees', test: (G) => (G.stats.got.wood || 0) >= 12, give: { fiber: 6 } },
    { id: 'sleep', text: 'Sleep in your cabin to start a new day', test: (G) => G.stats.days >= 1, credits: 40 },
    { id: 'meet', text: 'Meet Tamsin, Idris and Pip', test: (G) => G.people.tamsin.met && G.people.idris.met && G.stats.pip, give: { seed_moonpea: 3 } },
    { id: 'harvest', text: 'Harvest 6 crops', test: (G) => G.stats.harvested >= 6, credits: 60 },
    { id: 'sell', text: 'Sell something to Pip at the market stall', test: (G) => G.stats.earned >= 60, credits: 50 },
    { id: 'scrub', text: 'Scrub away 15 patches of murk', test: (G) => G.stats.scrubbed >= 15, give: { scrap: 8 } },
    { id: 'galley', text: 'Build the Galley', test: (G) => !!G.built.galley, credits: 100 },
    { id: 'smelt', text: 'Craft a Little Smelter and make a Copper Plate', test: (G) => (G.stats.got.plate || 0) >= 1, give: { plate: 2 } },
    { id: 'scrubber', text: 'Build a Murk Scrubber and set it near murk', test: (G) => (G.stats.placed.scrubber || 0) >= 1, give: { panel: 1 } },
    { id: 'order', text: 'Fill an order from the notice board', test: (G) => G.stats.orders >= 1, credits: 100 },
    { id: 'barn', text: 'Build the Barn', test: (G) => !!G.built.barn, credits: 250 },
    { id: 'cow', text: 'Bring home a mooncow and milk her', test: (G) => (G.stats.got.milk || 0) >= 1, give: { fiber: 10 } },
    { id: 'friend', text: 'Reach 3 hearts with someone', test: (G) => Object.values(G.people).some((p) => p.pts >= 300), credits: 150 },
    { id: 'workshop', text: 'Build the Workshop', test: (G) => !!G.built.workshop, give: { crystal: 2 } },
    { id: 'tool', text: 'Upgrade your Multitool with Tamsin', test: (G) => G.tool >= 2, credits: 150 },
    { id: 'lab', text: 'Build the Seed Lab', test: (G) => !!G.built.lab, credits: 300 },
    { id: 'bloom40', text: 'Bring the valley to 40% Bloom', test: (G) => G.bloom >= 0.4, give: { geode: 1 } },
    { id: 'pad', text: 'Build the Landing Pad', test: (G) => !!G.built.pad, credits: 500 },
    { id: 'date', text: 'Ask someone out with a Starbloom Bouquet (6 hearts)', test: (G) => !!G.partner, credits: 300 },
    { id: 'observatory', text: 'Build the Observatory', test: (G) => !!G.built.observatory, credits: 500 },
    { id: 'fountain', text: 'Build the Heart Fountain', test: (G) => !!G.built.fountain, credits: 500 },
    { id: 'bloom75', text: 'Bring the valley to 75% Bloom', test: (G) => G.bloom >= 0.75, give: { geode: 2 } },
    { id: 'dome', text: 'Build the Great Dome and sign the Charter', test: (G) => !!G.built.dome, credits: 2000 },
    { id: 'wed', text: 'Make a life with someone (a Twinring, at 10 hearts)', test: (G) => !!G.married, credits: 1000 },
    { id: 'bloom100', text: 'Clean every last patch of murk', test: (G) => G.bloom >= 0.999, give: { geode: 5 } },
];

export const COLLECT = Object.keys(ITEMS).filter((k) => ['crop', 'forage', 'fish', 'mineral', 'animal', 'artisan', 'meal'].includes(ITEMS[k].kind));
export const LOOKS = 4;
