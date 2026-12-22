// Every table in the game. Pure data: the sim reads it, the UI and the tests describe it.

export const RES = {
    shiny: { name: 'Shinies', emoji: '🪙' },
    shroom: { name: 'Mushrooms', emoji: '🍄' },
    wood: { name: 'Wood', emoji: '🪵' },
    fish: { name: 'Fish', emoji: '🐟' },
    ore: { name: 'Ore', emoji: '🪨' },
    pie: { name: 'Pies', emoji: '🥧' },
    trinket: { name: 'Trinkets', emoji: '⚙️' },
};

export const SEASONS = [
    { id: 'spring', name: 'Spring', road: 'Blossom Road', year: 'the first warm wind' },
    { id: 'summer', name: 'Summer', road: 'Clover Lane', year: 'the long gold evenings' },
    { id: 'autumn', name: 'Autumn', road: 'Whisperwood', year: 'the smoky leaf-fall' },
    { id: 'winter', name: 'Winter', road: 'Frostfern Pass', year: 'the deep white hush' },
];

// ------------------------------------------------------------------ the village
// open: raids cleared before it can be built. slots: goblins that can work there = 1 + floor(level / 2).
export const BUILDINGS = {
    hearth:   { name: 'Great Hearth', blurb: 'The heart of Butterbog. Every level adds a heart to each raid, more shelf space, and lets the other buildings grow.', cost: { wood: 60, shiny: 80 }, grow: 1.85, max: 10, open: 0, start: 1 },
    burrow:   { name: 'Burrows', blurb: 'Snug round doors in the hill. Each level is room for two more goblins.', cost: { wood: 35, shiny: 40 }, grow: 1.6, max: 10, open: 0, start: 1 },
    patch:    { name: 'Mushroom Patch', job: 'forager', blurb: 'Foragers pick mushrooms here.', cost: { wood: 25, shiny: 25 }, grow: 1.6, max: 12, open: 0, start: 1 },
    stump:    { name: 'Chopping Stump', job: 'woodcutter', blurb: 'Woodcutters split logs here, and count their toes afterwards.', cost: { wood: 20, shiny: 30 }, grow: 1.6, max: 12, open: 0, start: 1 },
    dock:     { name: 'Fishing Dock', job: 'fisher', blurb: 'Fishers sit very still here. It is their favourite thing.', cost: { wood: 45, shiny: 50 }, grow: 1.6, max: 12, open: 1, start: 0 },
    bakery:   { name: 'Bakery', job: 'baker', blurb: 'Bakers turn mushrooms and fish into pies. Each level makes the Pie Barrage stronger.', cost: { wood: 70, shiny: 80 }, grow: 1.6, max: 12, open: 2, start: 0 },
    mine:     { name: 'Glimmer Mine', job: 'miner', blurb: 'Miners dig ore and hum in the dark.', cost: { wood: 80, shiny: 90 }, grow: 1.6, max: 12, open: 3, start: 0 },
    workshop: { name: 'Tinker Shed', job: 'tinkerer', blurb: 'Tinkerers turn wood and ore into trinkets. Levels 1, 3 and 5 unlock better defenders.', cost: { wood: 90, ore: 30, shiny: 120 }, grow: 1.6, max: 12, open: 4, start: 0 },
    market:   { name: 'Market Cart', job: 'merchant', blurb: 'Merchants sell pies down the road for shinies, and bring back wood, ore and trinkets if you ask.', cost: { wood: 110, ore: 25, shiny: 150 }, grow: 1.6, max: 12, open: 5, start: 0 },
    circle:   { name: 'Story Circle', job: 'storyteller', blurb: 'Storytellers make everyone work happier and learn faster.', cost: { wood: 140, trinket: 6, shiny: 200 }, grow: 1.6, max: 12, open: 7, start: 0 },
};

export const JOBS = {
    forager:     { name: 'Forager', at: 'patch', secs: 5, out: { shroom: 2 }, does: 'picks mushrooms' },
    woodcutter:  { name: 'Woodcutter', at: 'stump', secs: 6, out: { wood: 2 }, does: 'chops wood' },
    fisher:      { name: 'Fisher', at: 'dock', secs: 6, out: { fish: 1 }, does: 'catches fish' },
    baker:       { name: 'Baker', at: 'bakery', secs: 8, in: { shroom: 3, fish: 1 }, out: { pie: 1 }, does: 'bakes pies' },
    miner:       { name: 'Miner', at: 'mine', secs: 6, out: { ore: 1 }, does: 'digs ore' },
    tinkerer:    { name: 'Tinkerer', at: 'workshop', secs: 10, in: { wood: 3, ore: 2 }, out: { trinket: 1 }, does: 'crafts trinkets' },
    merchant:    { name: 'Merchant', at: 'market', secs: 8, in: { pie: 1 }, out: { shiny: 16 }, does: 'sells pies' },
    storyteller: { name: 'Storyteller', at: 'circle', secs: 10, out: {}, does: 'cheers everyone up' },
};

export const TRAITS = {
    plain:   { name: 'Easygoing', text: 'Happy with a stool and a biscuit.' },
    busy:    { name: 'Busy', text: 'Works 20% faster.' },
    snoozy:  { name: 'Snoozy', text: 'Works twice as fast while you are away.' },
    lucky:   { name: 'Lucky', text: 'One job in six pays double.' },
    tidy:    { name: 'Tidy', text: 'One job in four uses no ingredients.' },
    singer:  { name: 'Hummer', text: 'Everybody works 3% faster.' },
    brave:   { name: 'Brave', text: 'Defenders hit 3% harder.' },
    curious: { name: 'Curious', text: 'Learns twice as fast.' },
};

export const NAMES = ['Snib', 'Mogwort', 'Pudge', 'Tansy', 'Grubbins', 'Nettle', 'Wimble', 'Clod', 'Fenna', 'Bogsworth', 'Twiggle', 'Plum', 'Squelch', 'Dibble', 'Marrow', 'Hobnail', 'Pipkin', 'Sorrel', 'Glump', 'Thistle', 'Moppet', 'Crumb', 'Burdock', 'Figgy', 'Noggin', 'Tuffet', 'Wart', 'Bramble', 'Dollop', 'Snuffle', 'Beetroot', 'Muddle', 'Clover', 'Gristle', 'Posy', 'Trundle', 'Yarrow', 'Bickle', 'Mossy', 'Quill'];

// Named goblins who turn up on their own after a raid, and stay for nothing.
export const LEGENDS = [
    { after: 4, name: 'Old Gumboot', kind: 'fisher', trait: 'lucky', lvl: 5, line: 'gumboot' },
    { after: 10, name: 'Dame Crustina', kind: 'baker', trait: 'busy', lvl: 6, line: 'crustina' },
    { after: 18, name: 'Fizzwick', kind: 'tinkerer', trait: 'tidy', lvl: 8, line: 'fizzwick' },
    { after: 26, name: 'Humbert Deep', kind: 'miner', trait: 'singer', lvl: 10, line: 'humbert' },
];

export const DECOS = {
    lantern: { name: 'Firefly Lanterns', cost: { shiny: 60, wood: 20 } },
    bunting: { name: 'Patchwork Bunting', cost: { shiny: 140, wood: 40 } },
    flowers: { name: 'Teapot Flowerbeds', cost: { shiny: 260, shroom: 80 } },
    bench:   { name: 'Mossy Bench', cost: { shiny: 420, wood: 140 } },
    pond:    { name: 'Duck Pond', cost: { shiny: 800, fish: 90 } },
    swing:   { name: 'Tyre Swing', cost: { shiny: 1400, wood: 300, trinket: 12 } },
    kettle:  { name: 'Everlasting Kettle', cost: { shiny: 2600, ore: 200, trinket: 30 } },
    statue:  { name: 'Statue of a Pie', cost: { shiny: 5200, pie: 60, trinket: 60 } },
};
export const DECO_CHEER = 0.04;           // each one makes everybody work this much faster

// Big Ideas: permanent, bought with trinkets.
export const IDEAS = {
    turnips: { name: 'Rounder Turnips', text: 'Defenders hit 6% harder', max: 8 },
    hands:   { name: 'Quicker Hands', text: 'Defenders act 4% faster', max: 6 },
    ears:    { name: 'Longer Ears', text: 'Defenders reach 3% further', max: 5 },
    door:    { name: 'Thicker Door', text: '+1 heart in every raid', max: 6 },
    crust:   { name: 'Flakier Crust', text: 'Pie Barrage hits 20% harder', max: 6 },
    pockets: { name: 'Deeper Pockets', text: '+10% shinies from raids', max: 6 },
    mittens: { name: 'Snug Mittens', text: 'Workers are 6% faster', max: 8 },
    shelves: { name: 'Taller Shelves', text: '+25% shelf space', max: 6 },
    beds:    { name: 'Softer Beds', text: '+1 hour of work while you are away', max: 6 },
};
export const ideaCost = (lvl) => Math.round(4 * Math.pow(1.7, lvl));

// ------------------------------------------------------------------ defenders
// kind of hit: splat (armour stops it), magic (wards stop it), sting (nothing stops it).
export const TOWERS = {
    turnip: { name: 'Turnip Flinger', cost: 60, dmg: 10, rate: 1.1, range: 250, hit: 'splat', air: true, open: 0, blurb: 'Good aim, plenty of turnips.',
        m: [{ id: 'gold', name: 'Golden Turnips', text: 'One in four hits three times as hard.' }, { id: 'twin', name: 'Twin Slings', text: 'Flings at two raiders at once.' }] },
    mud:    { name: 'Mud Slinger', cost: 90, dmg: 7, rate: 0.7, range: 220, hit: 'splat', splash: 85, slow: 0.4, slowT: 1.8, open: 1, blurb: 'Splashes and slows everyone nearby. Cannot reach flyers.',
        m: [{ id: 'quick', name: 'Quicksand', text: 'Slows by 65% for longer.' }, { id: 'volcano', name: 'Mud Volcano', text: 'A much bigger, harder splash.' }] },
    bees:   { name: 'Bee Keeper', cost: 110, dmg: 4, rate: 0.9, range: 230, hit: 'sting', air: true, sting: 9, stingT: 3, open: 3, blurb: 'Stings ignore armour and wards.',
        m: [{ id: 'queen', name: 'Cross Queen', text: 'Stings hurt twice as much.' }, { id: 'swarm', name: 'Big Swarm', text: 'Bees chase three raiders at once.' }] },
    harp:   { name: 'Lullaby Harpist', cost: 140, dmg: 5, rate: 0.5, range: 220, hit: 'magic', air: true, aura: 'slow', slow: 0.25, nap: 1.6, open: 5, blurb: 'Slows all who hear it, and one of them nods off.',
        m: [{ id: 'deep', name: 'Deep Sleep', text: 'Two raiders nod off, for longer.' }, { id: 'catchy', name: 'Catchy Tune', text: 'Raiders who hear it take 25% more.' }] },
    pie:    { name: 'Pie Catapult', cost: 170, dmg: 36, rate: 0.42, range: 300, hit: 'splat', splash: 105, open: 8, blurb: 'Slow, heavy, delicious. Cannot reach flyers.',
        m: [{ id: 'berry', name: 'Blueberry Bomb', text: 'A 60% wider splash.' }, { id: 'crust', name: 'Extra Crust', text: 'Raiders are stunned for a moment.' }] },
    zap:    { name: 'Zap Shaman', cost: 210, dmg: 24, rate: 0.7, range: 260, hit: 'magic', air: true, chain: 3, open: 12, blurb: 'Tickly lightning that hops between raiders.',
        m: [{ id: 'storm', name: 'Storm Hat', text: 'Lightning hops to six.' }, { id: 'thunder', name: 'Thunder Voice', text: 'Double strength, and wards are no use.' }] },
    frog:   { name: 'Frog Gunner', cost: 190, dmg: 20, rate: 0.35, range: 340, hit: 'splat', air: true, push: 110, open: 16, blurb: 'The frog enjoys it. Knocks raiders back up the road.',
        m: [{ id: 'bull', name: 'Bullfrog', text: 'Knocks them back twice as far.' }, { id: 'rain', name: 'Frog Rain', text: 'Three frogs at a time.' }] },
    drum:   { name: 'Grumble Drummer', cost: 160, dmg: 0, rate: 0.5, range: 260, hit: 'splat', aura: 'buff', buffD: 0.2, buffR: 0.1, open: 20, blurb: 'Defenders nearby hit 20% harder and act 10% faster.',
        m: [{ id: 'war', name: 'Belly Thunder', text: 'Defenders nearby hit 40% harder.' }, { id: 'jolly', name: 'Jolly Beat', text: 'Defenders nearby act 30% faster.' }] },
};
// What the Market Cart will fetch for shinies. Each trade nudges the price up; it settles again within a few minutes.
export const TRADES = { wood: { n: 40, cost: 90 }, ore: { n: 25, cost: 110 }, trinket: { n: 4, cost: 260 } };
export const LVL_DMG = 1.75, LVL_RANGE = 1.08, MASTER_DMG = 1.8;
/** What the next step costs: level 1→2, 2→3, then a mastery. shop is the Tinker Shed level it needs. */
export const UPGRADES = [
    { shiny: 1.4, trinket: 2, shop: 1 },
    { shiny: 4, trinket: 7, shop: 3 },
    { shiny: 11, trinket: 18, pie: 6, shop: 5 },
];
/** After a mastery a defender keeps practising: +22% a level, up to MAX_LVL. */
export const MAX_LVL = 12, PRACTICE = 1.22;
export const MODES = ['first', 'last', 'strong'];

export const ABILITIES = {
    pie:  { name: 'Pie Barrage', cost: { pie: 2 }, cd: 18, radius: 190, text: 'Everybody throws a pie. Tap the road to aim.' },
    lull: { name: 'Big Lullaby', cost: { shroom: 15 }, cd: 45, text: 'Granny sings. Every raider naps for 4 seconds.' },
    drum: { name: 'Rally', cost: { fish: 5 }, cd: 40, text: 'Defenders act 60% faster for 8 seconds.' },
};

// ------------------------------------------------------------------ raiders
// hp is a multiple of the raid's base; armour stops splat, ward stops magic; leak is the hearts they take.
export const FOES = {
    gnome:     { name: 'Garden Gnome', hp: 1, speed: 62, pay: 1, season: 0, size: 92, text: 'Says your lawn is a disgrace.' },
    pixie:     { name: 'Pixie', hp: 0.6, speed: 92, pay: 1, fly: true, season: 0, size: 78, text: 'Flies over mud and pies.' },
    slime:     { name: 'Slime', hp: 1.3, speed: 48, pay: 1, split: 2, season: 0, size: 88, text: 'Splits in two when cheered up.' },
    slimelet:  { name: 'Slimelet', hp: 0.4, speed: 66, pay: 0.4, season: 0, size: 54, art: 'slime', text: 'Half a slime.' },
    hedge:     { name: 'Hedge Knight', hp: 1.2, speed: 55, pay: 1.5, armour: 0.4, season: 0, size: 86, text: 'A tin pot stops turnips.' },
    farmhand:  { name: 'Farmhand', hp: 1.1, speed: 66, pay: 1, season: 1, size: 98, text: 'Was told there would be pie.' },
    squire:    { name: 'Squire', hp: 1.6, speed: 46, pay: 1.8, armour: 0.55, season: 1, size: 98, text: 'Heavy armour. Try bees or magic.' },
    taxman:    { name: 'Tax Collector', hp: 1.5, speed: 76, pay: 4, thief: true, few: true, season: 1, size: 104, text: 'Drops a fat purse, or takes yours.' },
    bard:      { name: 'Bard', hp: 1.3, speed: 55, pay: 2, haste: 0.3, few: true, season: 1, size: 98, text: 'Raiders near him march faster.' },
    scarecrow: { name: 'Scarecrow', hp: 1.3, speed: 50, pay: 1.5, rise: true, season: 2, size: 108, text: 'Gets up again once.' },
    ghost:     { name: 'Little Ghost', hp: 1, speed: 60, pay: 1.5, armour: 0.8, season: 2, size: 86, text: 'Turnips go straight through.' },
    cat:       { name: "Witch's Cat", hp: 0.7, speed: 122, pay: 1.3, season: 2, size: 84, text: 'Very fast. Not interested in you.' },
    troll:     { name: 'Moss Troll', hp: 4, speed: 38, pay: 4, regen: 0.02, leak: 2, season: 2, size: 150, text: 'Slowly grows grumpy again, unless stung.' },
    imp:       { name: 'Snow Imp', hp: 0.8, speed: 100, pay: 1.2, fly: true, season: 3, size: 78, text: 'Flies, giggles, throws snow.' },
    dwarf:     { name: 'Ice Dwarf', hp: 2, speed: 45, pay: 2.2, armour: 0.6, season: 3, size: 94, text: 'Thick frosty armour.' },
    wizard:    { name: 'Wizard', hp: 1.6, speed: 50, pay: 2.6, ward: 0.6, bubble: true, few: true, season: 3, size: 118, text: 'Blows bubbles around his friends.' },
    yeti:      { name: 'Yeti', hp: 5, speed: 40, pay: 5, tough: 0.5, leak: 2, season: 3, size: 160, text: 'Mud and lullabies half work on it.' },
    // bosses
    unicorn:   { name: 'Lady Glimmerhoof', boss: true, hp: 13, speed: 34, pay: 25, tough: 0.4, heal: 0.06, leak: 10, season: 0, size: 200, text: 'Cheers her friends back up.' },
    knight:    { name: 'Sir Reginald Pompous III', boss: true, hp: 14, speed: 32, pay: 30, tough: 0.4, armour: 0.45, charge: true, leak: 10, season: 1, size: 205, text: 'Announces himself, then charges.' },
    witch:     { name: 'Hazel Nightpudding', boss: true, hp: 17, speed: 32, pay: 35, tough: 0.4, ward: 0.35, summon: 'cat', leak: 10, season: 2, size: 200, text: 'Calls her cats.' },
    dragon:    { name: 'Cindersnooze', boss: true, hp: 27, speed: 27, pay: 50, tough: 0.3, armour: 0.25, ward: 0.25, yawn: true, leak: 12, season: 3, size: 270, text: 'His yawns send defenders to sleep.' },
};
export const BOSSES = ['unicorn', 'knight', 'witch', 'dragon'];
export const FRIENDS = {
    unicorn: { text: 'Lady Glimmerhoof grazes by the hearth. Everybody works 15% faster.' },
    knight:  { text: 'Sir Reginald guards the door. +4 hearts in every raid.' },
    witch:   { text: 'Hazel minds the cauldron. Magic and stings hit 20% harder.' },
    dragon:  { text: 'Cindersnooze keeps the ovens hot. Bakers bake twice as many pies.' },
};
