// ==SIM START== (data.js and sim.js are pure: no DOM, no Math.random, no clock. dev/simtest.mjs loads them in Node.)
// Hearthbloom: the tables. Items, monsters, villagers, places and the village's milestones.

const RARITY = ['Common', 'Charming', 'Rare', 'Mythic'];
const RARITY_COLOR = ['#8a7a66', '#3f9a6a', '#3d76c9', '#b0569e'];
const RARITY_VALUE = [2, 5, 12, 30];       // acorns when sold
const RARITY_HAPPY = [2, 3, 5, 8];         // village happiness for a request
const RARITY_WEIGHT = [60, 26, 9, 1.6];    // how often a gather spot gives each rarity
const CATS = { mat: 'Materials', treasure: 'Treasures & Relics', gear: 'Weapons & Shields', treat: 'Potions & Treats' };

// [id, name, category, rarity, zones (comma list, '' = none), icon [shape, colours…], lore, extra]
const ITEM_ROWS = [
    // Whispering Forest
    ['sunberry', 'Sunberry', 'mat', 0, 'forest', ['berry', '#e8553e', '#5fa04a'], 'Warm as a pocket of morning, it tastes faintly of honeysuckle.'],
    ['twig', 'Crooked Twig', 'mat', 0, 'forest', ['twig', '#8a5a34', '#6fae4c'], 'It points somewhere interesting, but never says where.'],
    ['mint', 'Mint Sprig', 'mat', 0, 'forest', ['sprig', '#4fbf7a', '#2f8a52'], 'Rub a leaf between your fingers and the whole day feels freshly swept.'],
    ['owl_feather', 'Owl Feather', 'mat', 0, 'forest', ['feather', '#c9a77a', '#7a5a3e'], 'Soft, silent, and very wise about bedtimes.'],
    ['glowcap', 'Glowcap Mushroom', 'mat', 1, 'forest', ['mushroom', '#5ad0e0', '#e9fbff'], 'It glows a little brighter whenever someone hums nearby.'],
    ['amber', 'Honey Amber', 'mat', 1, 'forest', ['gem', '#f2a93b', '#ffe08a'], 'A drop of old honey that decided to keep a sunbeam forever.'],
    ['dawn_petal', 'Dawn Petal', 'mat', 1, 'forest', ['flower', '#ffb3c7', '#ffe27a'], 'It only opens at sunrise and smells like fresh bread.'],
    ['moonbloom', 'Moonbloom', 'mat', 2, 'forest', ['flower', '#dfe4ff', '#9fb3ff'], 'A pale flower that hums lullabies to the other flowers.'],
    ['golden_acorn', 'Golden Acorn', 'treasure', 2, 'forest', ['acorn', '#b7792c', '#f5c84a'], 'Squirrels tell stories about it, mostly exaggerated.'],
    ['clover', 'Lucky Clover', 'treasure', 2, 'forest', ['clover', '#46b35a', '#2c7a3c'], 'Four leaves, five if you count the one it is hiding.'],
    // Sunbeam Beach
    ['shell', 'Spiral Shell', 'mat', 0, 'beach', ['shell', '#ffd9b8', '#e7a27a'], 'Hold it to your ear and you will hear a seagull telling jokes.'],
    ['sea_glass', 'Sea Glass', 'mat', 0, 'beach', ['gem', '#7fd8c4', '#d6fff4'], 'A bottle that the ocean polished into a gentle jewel.'],
    ['driftwood', 'Driftwood', 'mat', 0, 'beach', ['log', '#c4a07a', '#8e6c4c'], 'It has been on a long holiday and is ready to become a shelf.'],
    ['starfish', 'Sleepy Starfish', 'mat', 1, 'beach', ['star', '#ff9a6a', '#ffd0a0'], 'A star that fell into the sea and decided to nap there instead.'],
    ['coral', 'Sunset Coral', 'mat', 1, 'beach', ['coral', '#ff7d8a', '#ffc0a8'], 'Washed ashore in the exact colour of a seven o\'clock sky.'],
    ['pearl', 'Pink Pearl', 'treasure', 2, 'beach', ['pearl', '#ffc6dc', '#fff2f7'], 'Blushing, because everyone keeps saying how pretty it is.'],
    ['bottle', 'Message Bottle', 'treasure', 2, 'beach', ['bottle', '#8fd0b8', '#fff3d6'], 'The note inside says "Have a lovely day!" in very neat writing.'],
    ['comb', 'Mermaid Comb', 'treasure', 3, '', ['comb', '#7fe0e0', '#ffffff'], 'Every tooth is carved with a tiny wave. Tangles simply give up.', { chest: 'beach' }],
    // Ivy-Covered Castle
    ['dusty_book', 'Dusty Book', 'treasure', 0, 'castle', ['book', '#7a5ab0', '#fff3d6'], 'A cookbook of soups that make you feel brave.'],
    ['tapestry', 'Tapestry Scrap', 'mat', 0, 'castle', ['cloth', '#c9504a', '#f2c46b'], 'A stitched corner of a picnic that happened three hundred years ago.'],
    ['gold_button', 'Gold Button', 'treasure', 0, 'castle', ['button', '#f5c84a', '#b7792c'], 'Popped off a royal waistcoat after an especially big feast.'],
    ['silk', 'Silk Thread', 'mat', 0, 'castle', ['spool', '#f4a3c0', '#a87a54'], 'Spun by castle spiders who take great pride in their work.'],
    ['antique_key', 'Antique Key', 'treasure', 1, 'castle', ['key', '#d9a94a', '#8a6a2a'], 'It opens a door that is probably still waiting somewhere.'],
    ['ancient_coin', 'Ancient Coin', 'treasure', 1, 'castle,dungeon', ['coin', '#e0b84a', '#9a7a2a'], 'One side shows a king, the other a very happy cow.'],
    ['royal_teacup', 'Royal Teacup', 'treasure', 1, 'castle', ['teacup', '#ffffff', '#6a9ae0'], 'Tea poured into it never goes cold before the last sip.'],
    ['crown', 'Tarnished Crown', 'treasure', 2, 'castle', ['crown', '#d8b45a', '#e05a7a'], 'Worn by a kind old queen who preferred gardening to ruling.'],
    ['pocket_watch', 'Pocket Watch', 'treasure', 2, 'castle', ['watch', '#e0c06a', '#fff8e0'], 'It is always five minutes to teatime, which is ideal.'],
    // Pixel Dungeon (Twinkle Hollow)
    ['iron_ore', 'Iron Ore', 'mat', 0, 'dungeon', ['ore', '#8a8a9a', '#c8ccd8'], 'Sturdy, dependable, and secretly fond of being hammered into spoons.'],
    ['copper_ore', 'Copper Ore', 'mat', 0, 'dungeon', ['ore', '#9a7a6a', '#f09a5a'], 'It turns the colour of a sunset when you polish it.'],
    ['pixie_dust', 'Pixie Dust', 'mat', 1, 'dungeon,forest', ['dust', '#ffe27a', '#ffb3f0'], 'A pinch makes your boots feel like they want to dance.'],
    ['crystal', 'Crystal Shard', 'mat', 1, 'dungeon', ['crystal', '#a8d8ff', '#ffffff'], 'It sings a single clear note when tapped, always in tune.'],
    ['moonstone', 'Moonstone', 'mat', 2, 'dungeon', ['gem', '#c8c8ff', '#ffffff'], 'Cool to the touch, and it glows when you are feeling homesick.'],
    ['star_shard', 'Star Shard', 'treasure', 2, 'dungeon', ['star', '#ffe27a', '#fff8d0'], 'A crumb of a shooting star, still a little warm.'],
    ['wishing_lantern', 'Wishing Lantern', 'treasure', 3, '', ['lantern', '#c9504a', '#ffe27a'], 'Light it and make a wish: it always grants the kind ones.', { chest: 'dungeon', minFloor: 3 }],
    // Weapons & Shields
    ['wooden_spoon', 'Wooden Spoon', 'gear', 0, '', ['spoon', '#c4925a', '#8a5a34'], 'A trusty stirring spoon, surprisingly good at bonking.', { slot: 'weapon', atk: 1 }],
    ['acorn_buckler', 'Acorn Buckler', 'gear', 0, '', ['shield', '#b7792c', '#6e4a22'], 'An acorn cap big enough to hide behind, if you crouch.', { slot: 'shield', def: 1, chest: 'forest' }],
    ['dewdrop_dagger', 'Dewdrop Dagger', 'gear', 1, '', ['dagger', '#9fe0ff', '#c4925a'], 'A blade of glass-clear water that never spills.', { slot: 'weapon', atk: 2, chest: 'beach' }],
    ['leaf_shield', 'Leaf Shield', 'gear', 1, '', ['leafshield', '#5fbf5a', '#2f7a3a'], 'One giant leaf, folded with great care by a patient beetle.', { slot: 'shield', def: 2, chest: 'castle' }],
    ['starlight_wand', 'Starlight Wand', 'gear', 2, '', ['wand', '#8a5a34', '#ffe27a'], 'It leaves a trail of twinkles with every swish.', { slot: 'weapon', atk: 4, chest: 'castle' }],
    ['seashell_shield', 'Seashell Shield', 'gear', 2, '', ['shield', '#ffd0b0', '#e78a6a'], 'Waves break politely against it.', { slot: 'shield', def: 3, chest: 'dungeon' }],
    ['mythril_ladle', 'Mythril Ladle', 'gear', 3, '', ['ladle', '#c8f0ff', '#7ab0d0'], 'Legendary among chefs, feared by no one, admired by all.', { slot: 'weapon', atk: 6, chest: 'dungeon', minFloor: 4 }],
    // Potions & Treats
    ['sea_salt_cookie', 'Sea Salt Cookie', 'treat', 0, '', ['cookie', '#e0b07a', '#8a5a34'], 'Crunchy, salty-sweet, and shaped a bit like a crab.', { heal: 6, price: 5 }],
    ['berry_jam', 'Berry Jam', 'treat', 0, '', ['jar', '#d8404a', '#f4e6c8'], 'Spread it on anything and that thing becomes breakfast.', { heal: 8, price: 6 }],
    ['honey_tea', 'Honey Tea', 'treat', 0, '', ['tea', '#f2c46b', '#ffffff'], 'A warm cup that tastes like being tucked in.', { heal: 14, price: 10 }],
    ['clover_muffin', 'Clover Muffin', 'treat', 1, '', ['muffin', '#7acb6a', '#e8a85a'], 'Bake one on a lucky day and it tastes twice as good.', { heal: 10, energy: 2, price: 12 }],
    ['mushroom_soup', 'Mushroom Soup', 'treat', 1, '', ['soup', '#e8c48a', '#b06a4a'], 'Stirred clockwise forty times, which is the secret.', { heal: 12, price: 14 }],
    ['sparkle_tonic', 'Sparkle Tonic', 'treat', 1, '', ['potion', '#ffd84a', '#fff8c0'], 'Fizzy, golden, and tastes of a second wind.', { energy: 6, price: 16 }],
    ['mooncake', 'Mooncake', 'treat', 2, '', ['mooncake', '#e8a85a', '#fff3c0'], 'Baked by moonlight; one bite and every bruise forgets itself.', { heal: 99, chest: 'castle' }],
    // Gifts from monster friends (befriend them with a treat)
    ['wobbly_pudding', 'Wobbly Pudding', 'treat', 1, '', ['pudding', '#ffd98a', '#a86a3a'], 'A Pudding Slime\'s favourite snack, offered with a happy wobble.', { heal: 10, gift: 'slime' }],
    ['berry_bow', 'Berry Bat Bow', 'treasure', 2, '', ['bow', '#d8405a', '#ff9ab0'], 'A ribbon a Berry Bat wore to its own birthday party.', { gift: 'bat' }],
    ['acorn_bell', 'Acorn Bell', 'treasure', 2, '', ['bell', '#d8a84a', '#8a5a34'], 'It rings in the key of "time for a snack".', { gift: 'sprite' }],
    ['lucky_pebble', 'Crab\'s Lucky Pebble', 'treasure', 2, '', ['pebble', '#9ac0c8', '#e0f4f8'], 'The Mossy Crab polished it for a whole summer before giving it away.', { gift: 'crab' }],
    ['chatty_saucer', 'Chatty Saucer', 'treasure', 2, '', ['saucer', '#ffffff', '#e07a9a'], 'A Teacup Mimic\'s saucer. It still tells the occasional joke.', { gift: 'mimic' }],
    ['ghost_lace', 'Ghostly Lace', 'mat', 2, '', ['cloth', '#eef0ff', '#b8c0f0'], 'Light as a sigh, and somehow always freshly ironed.', { gift: 'ghost' }],
    ['bunny_fluff', 'Dust Bunny Fluff', 'mat', 1, '', ['fluff', '#e8e0f0', '#b0a0c8'], 'Extremely soft. Do not sneeze near it.', { gift: 'bunny' }],
    ['moth_glow', 'Lantern Moth Glow', 'mat', 2, '', ['dust', '#ffcf5a', '#fff8d0'], 'A jar of the gentle light a Lantern Moth left behind as thanks.', { gift: 'moth' }],
];

const ITEMS = {};
const ITEM_IDS = [];
for (const [id, name, cat, rarity, zones, icon, lore, extra] of ITEM_ROWS) {
    ITEMS[id] = { id, name, cat, rarity, zones: zones ? zones.split(',') : [], icon, lore, ...(extra || {}) };
    ITEM_IDS.push(id);
}

// ------------------------------------------------------------------ monsters
// hp, atk, def, acorns; drops: zone loot on a win; gift: the rare thing they give a friend.
const MONSTERS = {
    slime: { name: 'Pudding Slime', hp: 6, atk: 2, def: 0, acorns: 3, zones: ['forest', 'beach'], gift: 'wobbly_pudding', likes: 'berry_jam',
        lore: 'Wobbles when happy, which is nearly always.', idle: ['wobbles happily', 'tries to look fierce, then giggles', 'bounces in a little circle'] },
    bat: { name: 'Berry Bat', hp: 5, atk: 2, def: 0, acorns: 3, zones: ['forest', 'dungeon'], gift: 'berry_bow', likes: 'berry_jam',
        lore: 'Hangs upside down to keep its berries from rolling away.', idle: ['does a loop-the-loop', 'squeaks a tiny song', 'hangs upside down for a moment'] },
    sprite: { name: 'Acorn Sprite', hp: 7, atk: 2, def: 1, acorns: 4, zones: ['forest'], gift: 'acorn_bell', likes: 'clover_muffin',
        lore: 'Guards the oldest oak and its very important nap schedule.', idle: ['adjusts its little cap', 'counts its acorns twice', 'yawns enormously'] },
    crab: { name: 'Mossy Crab', hp: 9, atk: 3, def: 1, acorns: 5, zones: ['beach'], gift: 'lucky_pebble', likes: 'sea_salt_cookie',
        lore: 'Grows a tiny garden on its shell and is very proud of it.', idle: ['waters the moss on its shell', 'clicks its claws in rhythm', 'scuttles sideways, then back'] },
    mimic: { name: 'Teacup Mimic', hp: 10, atk: 3, def: 1, acorns: 7, zones: ['castle', 'dungeon'], gift: 'chatty_saucer', likes: 'honey_tea',
        lore: 'Pretends to be a teacup in the hope someone will pour it tea.', idle: ['rattles its lid', 'pretends to be an ordinary teacup', 'blows a little puff of steam'] },
    ghost: { name: 'Sleepy Ghost', hp: 8, atk: 3, def: 0, acorns: 6, zones: ['castle', 'dungeon'], gift: 'ghost_lace', likes: 'mooncake',
        lore: 'Haunts the castle mostly by napping in its sunniest rooms.', idle: ['dozes off mid-spook', 'says "boo" very softly', 'floats in a slow, dreamy circle'] },
    bunny: { name: 'Dust Bunny', hp: 7, atk: 2, def: 1, acorns: 5, zones: ['castle', 'dungeon'], gift: 'bunny_fluff', likes: 'clover_muffin',
        lore: 'Rolls through forgotten halls collecting fluff and secrets.', idle: ['sneezes a little cloud', 'twitches its whiskers', 'rolls into a ball'] },
    moth: { name: 'Lantern Moth', hp: 9, atk: 3, def: 1, acorns: 8, zones: ['dungeon'], gift: 'moth_glow', likes: 'honey_tea',
        lore: 'Lights the way for anyone lost underground, then asks for directions.', idle: ['flutters around your head', 'glows a little brighter', 'lands on your shoulder, then flits off'] },
};
const MONSTER_IDS = Object.keys(MONSTERS);

// ------------------------------------------------------------------ villagers
// look: the chibi on the village map (same generator as the player). likes: request pool.
const VILLAGERS = {
    pip: { name: 'Pip', title: 'the Baker', color: '#e8955a', start: true,
        look: { skin: 0, hairStyle: 5, hairColor: 1, eyes: 0, outfit: 0, outfitColor: 7, acc: 8, pet: 0 },
        bio: 'Pip is up before the sun, humming over warm ovens. Their cinnamon swirls are famous three villages over, and there is always a spare one for whoever knocks.',
        likes: ['sunberry', 'mint', 'amber', 'dawn_petal', 'golden_acorn', 'clover', 'shell', 'coral', 'royal_teacup', 'copper_ore'],
        ask: ['I\'m dreaming up a new pastry! Could you find me', 'The ovens are warm and my pantry is not. Might you bring', 'A secret recipe calls for'],
        thanks: 'Perfect! I\'ll save you the first slice, promise!' },
    lumi: { name: 'Lumi', title: 'the Alchemist', color: '#a98ae0', start: true,
        look: { skin: 0, hairStyle: 1, hairColor: 4, eyes: 2, outfit: 2, outfitColor: 2, acc: 6, pet: 0 },
        bio: 'Lumi brews potions that fizz, glow and occasionally sing. Nothing has exploded in weeks, and she would like everyone to notice.',
        likes: ['glowcap', 'moonbloom', 'mint', 'sea_glass', 'pixie_dust', 'crystal', 'moonstone', 'star_shard', 'starfish', 'owl_feather'],
        ask: ['My newest potion is missing just one sparkle. Could you fetch', 'For science! And a little bit of glitter. I need', 'The cauldron is bubbling! Quick, I need'],
        thanks: 'Fascinating! The cauldron just turned a happy pink!' },
    bramble: { name: 'Bramble', title: 'the Blacksmith', color: '#6a9a5a', start: true,
        look: { skin: 4, hairStyle: 0, hairColor: 3, eyes: 0, outfit: 4, outfitColor: 5, acc: 7, pet: 0 },
        bio: 'Bramble is gentle as a summer rain and strong enough to lift the well. He forges spoons, hinges and, once, a very small crown for a frog.',
        likes: ['iron_ore', 'copper_ore', 'driftwood', 'twig', 'ancient_coin', 'antique_key', 'crystal', 'gold_button', 'amber', 'sea_glass'],
        ask: ['The forge is toasty and ready. Could you bring me', 'I\'m mending the old bridge and could use', 'There\'s a commission I can\'t finish without'],
        thanks: 'Now that\'s fine work. Much obliged, friend.' },
    mochi: { name: 'Mochi', title: 'the Florist', color: '#f2a0b8', start: true,
        look: { skin: 0, hairStyle: 3, hairColor: 5, eyes: 1, outfit: 1, outfitColor: 3, acc: 1, pet: 0 },
        bio: 'Mochi talks to every flower and swears they talk back. Her shop is a jumble of petals, pots and one extremely opinionated sunflower.',
        likes: ['dawn_petal', 'clover', 'moonbloom', 'coral', 'shell', 'sunberry', 'mint', 'glowcap', 'silk', 'pearl'],
        ask: ['The flowers told me you\'d come! They\'d love', 'I\'m making a bouquet for the whole village. Could you find', 'Eee, I need something pretty! Maybe'],
        thanks: 'It\'s so pretty! The sunflower approves, and it never approves!' },
    toby: { name: 'Toby', title: 'the Historian', color: '#b0a070', start: true,
        look: { skin: 1, hairStyle: 5, hairColor: 7, eyes: 3, outfit: 4, outfitColor: 4, acc: 9, pet: 0 },
        bio: 'Toby has read every book in Hearthbloom twice and is writing the third. He keeps the village archive, and a jar of humbugs for good listeners.',
        likes: ['dusty_book', 'crown', 'pocket_watch', 'ancient_coin', 'tapestry', 'bottle', 'golden_acorn', 'royal_teacup', 'antique_key', 'owl_feather'],
        ask: ['Ah! A gap in the archive. Might you recover', 'History awaits, young explorer! I seek', 'For the museum, if you please:'],
        thanks: 'Splendid! A treasure for the archives. Thank you.' },
    juniper: { name: 'Juniper', title: 'the Bard', color: '#c9504a',
        look: { skin: 0, hairStyle: 2, hairColor: 2, eyes: 1, outfit: 2, outfitColor: 5, acc: 2, pet: 0 },
        bio: 'Juniper wandered in with a lute and a hundred songs, and stayed for the cinnamon swirls. Every good deed in the village ends up in a ballad.',
        likes: ['owl_feather', 'shell', 'bottle', 'starfish', 'pearl', 'coral', 'silk', 'star_shard', 'moonbloom', 'crystal'],
        ask: ['I need a little inspiration for my next verse. Perhaps', 'A song is only as good as its story! Bring me', 'Tra-la! My lute wants'],
        thanks: 'Ha! That\'s going straight into my next ballad!' },
    pebble: { name: 'Pebble', title: 'the Postmaster', color: '#5a8ad0',
        look: { skin: 0, hairStyle: 4, hairColor: 3, eyes: 0, outfit: 4, outfitColor: 1, acc: 3, pet: 0 },
        bio: 'Pebble opened Hearthbloom\'s very first post office in a converted shed. No letter has ever been late, though one was delivered to a goose.',
        likes: ['bottle', 'gold_button', 'antique_key', 'silk', 'owl_feather', 'tapestry', 'driftwood', 'ancient_coin', 'sea_glass', 'twig'],
        ask: ['Special request! For the post office I need', 'The mailbags are a bit sad. Could you bring', 'Signed, sealed and almost delivered! Just need'],
        thanks: 'Signed, sealed and delivered! You\'re a star!' },
    sable: { name: 'Sable', title: 'the Tailor', color: '#8a5a9a',
        look: { skin: 0, hairStyle: 2, hairColor: 6, eyes: 3, outfit: 3, outfitColor: 4, acc: 4, pet: 0 },
        bio: 'Sable stitches cloaks for travellers and tiny scarves for snails. She can tell what you need to wear before you know it yourself.',
        likes: ['silk', 'tapestry', 'pearl', 'gold_button', 'owl_feather', 'coral', 'dawn_petal', 'sea_glass', 'moonstone', 'clover'],
        ask: ['What a lovely day for stitching. I\'m short on', 'A new cloak is taking shape. It wants', 'My needle is restless, dear. Could you find'],
        thanks: 'Oh, how wonderful! It\'s just right. Thank you kindly.' },
};
const VILLAGER_IDS = Object.keys(VILLAGERS);

// ------------------------------------------------------------------ places
const ZONES = {
    forest: { name: 'Whispering Forest', unlock: 0, kind: 'outdoor', blurb: 'Berries, glowing mushrooms, twigs, amber and herbs.', monsters: ['slime', 'bat', 'sprite'] },
    beach: { name: 'Sunbeam Beach', unlock: 6, kind: 'outdoor', blurb: 'Seashells, sea glass, driftwood, pearls and starfish.', monsters: ['slime', 'crab'] },
    castle: { name: 'Ivy-Covered Castle', unlock: 18, kind: 'outdoor', blurb: 'Dusty books, crowns, tapestries, keys and shields.', monsters: ['mimic', 'ghost', 'bunny'] },
    dungeon: { name: 'Twinkle Hollow', unlock: 32, kind: 'dungeon', blurb: 'A first-person crawl: chests, glowing ore, secret walls, stairs down.', monsters: ['bat', 'mimic', 'ghost', 'bunny', 'moth'] },
};
const ZONE_IDS = Object.keys(ZONES);
const DUNGEON_FLOORS = 5;

// ------------------------------------------------------------------ village growth
// at: happiness needed. Every milestone shows up in the village square.
const MILESTONES = [
    { at: 3, id: 'flowers', text: 'Mochi planted flower beds around the square.' },
    { at: 6, id: 'beach', text: 'Sunbeam Beach is open: the path to the sea is clear!', unlock: 'beach', invCap: 10 },
    { at: 10, id: 'lanterns', text: 'Lanterns now line the square, and the market stall is busier.', maxEnergy: 2 },
    { at: 14, id: 'juniper', text: 'Juniper the Bard moved into a cottage by the stream!', resident: 'juniper', maxHp: 4 },
    { at: 18, id: 'castle', text: 'The Ivy-Covered Castle gate swung open.', unlock: 'castle' },
    { at: 22, id: 'windmill', text: 'A windmill now turns on the hill.', maxEnergy: 2, invCap: 10 },
    { at: 27, id: 'pebble', text: 'Pebble the Postmaster opened the village post office!', resident: 'pebble', maxHp: 4 },
    { at: 32, id: 'dungeon', text: 'A glimmering hollow opened under the hill: Twinkle Hollow!', unlock: 'dungeon' },
    { at: 38, id: 'stalls', text: 'Market stalls and bunting brighten the square.', invCap: 10, maxEnergy: 2 },
    { at: 45, id: 'sable', text: 'Sable the Tailor moved into the blue cottage!', resident: 'sable', maxHp: 4 },
    { at: 52, id: 'fountain', text: 'The fountain bloomed with water lilies.', maxEnergy: 2 },
    { at: 60, id: 'orchard', text: 'Fruit trees blossomed beside the cottages.', maxHp: 4, invCap: 10 },
    { at: 70, id: 'starlights', text: 'Star lanterns hang over the whole village.', maxEnergy: 2 },
    { at: 82, id: 'bandstand', text: 'A bandstand appeared, and Juniper has not stopped playing.', maxHp: 4 },
    { at: 100, id: 'festival', text: 'The Hearthbloom Festival! The whole village is in bloom.' },
];
const FESTIVAL_AT = 100;

// ------------------------------------------------------------------ your cottage
// A chest at home that is not the bag: room for finds you want to keep but not carry. Each level costs acorns.
const HOME_LEVELS = [
    { cap: 40, name: 'Cosy cupboard' },
    { cap: 70, cost: 120, name: 'Pantry shelves' },
    { cap: 110, cost: 300, name: 'Attic nook' },
    { cap: 160, cost: 650, name: 'Root cellar' },
    { cap: 240, cost: 1200, name: 'Treasure room' },
];
// Put away all finds stores these categories; treats and gear stay in the bag for the road.
const HOME_STASH_CATS = ['mat', 'treasure'];

// ------------------------------------------------------------------ character generator
const LOOK_OPTS = {
    skin: ['Peach', 'Rose', 'Honey', 'Caramel', 'Cocoa', 'Umber'],
    hairStyle: ['Short', 'Bob', 'Long', 'Twin Buns', 'Spiky', 'Curly'],
    hairColor: ['Honey', 'Ginger', 'Chestnut', 'Ink', 'Lavender', 'Blossom', 'Moss', 'Silver'],
    eyes: ['Round', 'Happy', 'Sparkly', 'Sleepy', 'Wink'],
    outfit: ['Tunic', 'Overalls', 'Robe', 'Dress', 'Explorer'],
    outfitColor: ['Berry', 'Sky', 'Lilac', 'Mint', 'Plum', 'Moss', 'Sunflower', 'Cream'],
    acc: ['None', 'Flower Crown', 'Beret', 'Explorer Cap', 'Ribbon Bow', 'Round Glasses', 'Goggles', 'Bandana'],
    pet: ['Bunny', 'Kitten', 'Chick', 'Puddle Slime'],
};
// accessories only villagers wear (8 = chef hat, 9 = glasses and moustache)
const LOOK_KEYS = Object.keys(LOOK_OPTS);

const OUTDOOR_EVENTS = {
    picnic: { name: 'Abandoned Picnic', text: 'A picnic basket with a note: "Help yourself!"' },
    frog: { name: 'Friendly Frog', text: 'A frog in a tiny hat bows and hands you some acorns.' },
    fairy: { name: 'Fairy Ring', text: 'You sit in the fairy ring. The mushrooms hum, and you feel rested.' },
    well: { name: 'Wishing Well', text: 'You toss an acorn into the wishing well...' },
    cat: { name: 'Sleepy Cat', text: 'A sleepy cat lets you pet it. It purrs like a tiny engine.' },
};
const OUTDOOR_EVENT_IDS = Object.keys(OUTDOOR_EVENTS);
