// Every ingredient, refined good and brew in Hazelmoor. Pure data.
//
// Aspects: e earth, w water, a air, f fire, m moon, l life. A recipe asks for aspect totals; going past them
// raises the quality of what comes out. Quality is 1–3 stars and travels with the item (bag key "id|q").
//
// spot: where a node of this item grows (see world.js): glade, forest, deep, oak, log, riverbank, shallows, beach,
// shore, tidepool, hills, cave1, cave2. when: day (6–20), night (20–6), morning (5–11). weather: rain, mist.
// tide: 'low' (tidepools are only reachable at low tide). rarity: c common, u uncommon, r rare, l legendary.

export const ASPECTS = ['e', 'w', 'a', 'f', 'm', 'l'];
export const ASPECT_NAMES = { e: 'Earth', w: 'Water', a: 'Air', f: 'Fire', m: 'Moon', l: 'Life' };
export const ASPECT_ICONS = { e: '🪨', w: '💧', a: '🍃', f: '🔥', m: '🌙', l: '🌱' };

const raw = (id, name, cat, spot, rarity, asp, value, extra = {}) => ({ id, name, cat, spot, rarity, asp, value, kind: 'raw', ...extra });
const made = (id, name, cat, asp, value, extra = {}) => ({ id, name, cat, asp, value, kind: 'made', ...extra });

export const ITEMS = Object.fromEntries([
    // ---------------------------------------------------------------- the glade (around the tower)
    raw('clover', 'Clover', 'herb', 'glade', 'c', { l: 2, e: 1 }, 2, { art: 'a sprig of green three-leaf clover' }),
    raw('lavender', 'Lavender', 'herb', 'glade', 'c', { a: 2, m: 1 }, 3, { art: 'a bundle of purple lavender stems tied with string' }),
    raw('dandelion', 'Dandelion Puff', 'flower', 'glade', 'c', { a: 2, l: 1 }, 2, { art: 'a white fluffy dandelion seed head' }),
    raw('chamomile', 'Chamomile', 'flower', 'glade', 'c', { m: 2, l: 1 }, 3, { art: 'three small white chamomile daisies with yellow centres' }),
    raw('honeycomb', 'Wild Honeycomb', 'sweet', 'log', 'u', { l: 2, f: 1 }, 8, { art: 'a dripping golden piece of wild honeycomb' }),
    raw('luckyclover', 'Four-leaf Clover', 'herb', 'glade', 'r', { l: 3, a: 1, m: 1 }, 30, { art: 'a single bright four-leaf clover with a tiny sparkle' }),

    // ---------------------------------------------------------------- the Elderwood (forest)
    raw('fernfrond', 'Fernfrond', 'herb', 'forest', 'c', { e: 2, l: 1 }, 2, { art: 'a curling green fern frond' }),
    raw('hazeltwig', 'Hazel Twig', 'wood', 'forest', 'c', { e: 1, a: 1 }, 2, { art: 'a forked hazel twig with two green leaves' }),
    raw('brambleberry', 'Bramble Berries', 'fruit', 'forest', 'c', { l: 2, w: 1 }, 3, { art: 'a cluster of dark purple blackberries on a bramble stem' }),
    raw('redcap', 'Redcap Toadstool', 'mushroom', 'forest', 'c', { e: 1, f: 2 }, 4, { art: 'a red toadstool mushroom with white spots' }),
    raw('oakmoss', 'Oakmoss', 'moss', 'forest', 'c', { e: 2, w: 1 }, 3, { art: 'a soft cushion of green-grey oak moss' }),
    raw('owlfeather', 'Owl Feather', 'feather', 'deep', 'u', { a: 3, m: 1 }, 9, { art: 'a soft barred tawny owl feather' }),
    raw('moonpetal', 'Moonpetal', 'flower', 'forest', 'u', { m: 3, l: 1 }, 12, { when: 'night', glow: 0xbfd8ff, art: 'a pale silver-blue flower glowing softly like moonlight' }),
    raw('starcap', 'Starcap', 'mushroom', 'deep', 'r', { m: 3, f: 1, a: 1 }, 25, { when: 'night', glow: 0x9fe8ff, art: 'a small mushroom with a cap speckled with glowing star points' }),
    raw('dryadamber', "Dryad's Amber", 'resin', 'oak', 'r', { e: 2, l: 2, f: 1 }, 30, { art: 'a glowing honey-coloured lump of tree amber with a tiny leaf inside' }),

    // ---------------------------------------------------------------- Willowrun (the river)
    raw('willowbark', 'Willow Bark', 'wood', 'riverbank', 'c', { w: 2, e: 1 }, 3, { art: 'a curl of grey-green willow bark' }),
    raw('riverreed', 'River Reed', 'herb', 'riverbank', 'c', { w: 2, a: 1 }, 2, { art: 'a few tall green river reeds with a brown cattail' }),
    raw('pebble', 'Smooth River Stone', 'mineral', 'riverbank', 'c', { e: 2, w: 1 }, 2, { art: 'a smooth round grey river pebble with a white band' }),
    raw('dewlily', 'Dewdrop Lily', 'flower', 'shallows', 'u', { w: 3, l: 1 }, 9, { when: 'morning', art: 'a white water lily flower with sparkling dewdrops' }),
    raw('kingfisher', 'Kingfisher Feather', 'feather', 'riverbank', 'u', { a: 2, w: 1, f: 1 }, 10, { art: 'a bright turquoise-blue and orange kingfisher feather' }),
    raw('snailshell', 'Rain Snail Shell', 'shell', 'riverbank', 'u', { w: 2, m: 1 }, 8, { weather: 'rain', art: 'a spiral snail shell striped cream and brown, glistening with rain' }),
    raw('silverfin', 'Silverfin Scale', 'scale', 'shallows', 'r', { w: 3, m: 2 }, 28, { art: 'a large iridescent silver fish scale' }),
    raw('wispmote', 'Wisp Mote', 'light', 'riverbank', 'r', { m: 2, a: 2, f: 1 }, 26, { when: 'night', glow: 0xd8ffb0, art: 'a tiny floating mote of pale green-gold light in a glass bead' }),

    // ---------------------------------------------------------------- Saltmere (the beach)
    raw('seasalt', 'Sea Salt', 'mineral', 'beach', 'c', { w: 1, e: 1, f: 1 }, 2, { art: 'a little heap of coarse white sea salt crystals' }),
    raw('kelp', 'Kelp Ribbon', 'seaweed', 'shore', 'c', { w: 2, l: 1 }, 2, { art: 'a wavy ribbon of brown-green kelp' }),
    raw('seashell', 'Seashell', 'shell', 'beach', 'c', { w: 1, e: 1, m: 1 }, 3, { art: 'a pink and cream scallop seashell' }),
    raw('driftwood', 'Driftwood', 'wood', 'beach', 'c', { w: 1, a: 1, e: 1 }, 3, { art: 'a bleached silver-grey piece of driftwood' }),
    raw('seaglass', 'Sea Glass', 'mineral', 'shore', 'u', { w: 2, m: 1, a: 1 }, 10, { art: 'a frosted smooth piece of pale green sea glass' }),
    raw('starfish', 'Starfish', 'shell', 'tidepool', 'u', { w: 2, l: 1, m: 1 }, 11, { tide: 'low', art: 'an orange five-armed starfish' }),
    raw('anemone', 'Tidepool Anemone', 'seaweed', 'tidepool', 'u', { w: 2, f: 1, l: 1 }, 11, { tide: 'low', art: 'a soft pink sea anemone with waving tentacles' }),
    raw('pearl', 'Moon Pearl', 'gem', 'tidepool', 'r', { m: 3, w: 2 }, 35, { tide: 'low', glow: 0xfff0ff, art: 'a lustrous round pearl in an open oyster shell' }),

    // ---------------------------------------------------------------- Cragside (the hills)
    raw('thyme', 'Mountain Thyme', 'herb', 'hills', 'c', { a: 1, f: 1, l: 1 }, 3, { art: 'a small bushy sprig of thyme with tiny purple flowers' }),
    raw('flint', 'Flint', 'mineral', 'hills', 'c', { f: 2, e: 1 }, 2, { art: 'a sharp dark grey flint stone' }),
    raw('hawkplume', 'Hawk Plume', 'feather', 'hills', 'u', { a: 3, f: 1 }, 10, { art: 'a long brown and cream striped hawk feather' }),

    // ---------------------------------------------------------------- Glimmerdeep (cave)
    raw('glowcap', 'Glowcap', 'mushroom', 'cave1', 'c', { m: 2, e: 1 }, 4, { glow: 0x7fffd0, art: 'a cluster of small mushrooms glowing soft teal' }),
    raw('quartz', 'Quartz Shard', 'mineral', 'cave1', 'c', { e: 2, a: 1 }, 4, { art: 'a clear six-sided quartz crystal shard' }),
    raw('echomoss', 'Echo Moss', 'moss', 'cave1', 'c', { e: 1, w: 1, m: 1 }, 3, { art: 'a tuft of blue-green cave moss with tiny glowing tips' }),
    raw('sulphur', 'Sulphur Crystal', 'mineral', 'cave1', 'u', { f: 3, e: 1 }, 10, { art: 'a bright yellow sulphur crystal cluster' }),
    raw('amethyst', 'Amethyst', 'gem', 'cave1', 'u', { m: 2, e: 2 }, 14, { glow: 0xc9a0ff, art: 'a cluster of purple amethyst crystals' }),

    // ---------------------------------------------------------------- the Underglass Grotto (deep cave)
    raw('crystaldew', 'Crystal Dew', 'water', 'cave2', 'u', { w: 2, m: 2 }, 14, { art: 'a glittering drop of water held on a crystal tip' }),
    raw('ghostcap', 'Ghostcap', 'mushroom', 'cave2', 'u', { m: 3, e: 1 }, 15, { glow: 0xe0e8ff, art: 'a pale translucent white mushroom glowing faintly' }),
    raw('dragonglass', 'Dragonglass', 'gem', 'cave2', 'r', { f: 3, e: 2, m: 1 }, 40, { glow: 0xff7a40, art: 'a shard of black volcanic glass with an ember-orange glow inside' }),
    raw('starmetal', 'Starmetal Ore', 'ore', 'cave2', 'r', { e: 3, f: 2, m: 2 }, 50, { glow: 0xb0c8ff, art: 'a lump of dark ore flecked with glittering silver-blue stars' }),

    // ---------------------------------------------------------------- heirlooms (friends give these at six hearts)
    raw('goldenacorn', 'Golden Acorn', 'heirloom', null, 'l', { e: 3, l: 3, m: 2 }, 120, { from: 'elowen', glow: 0xffe08a, art: 'a golden acorn glowing with warm light' }),
    raw('everbloomseed', 'Everbloom Seed', 'heirloom', null, 'l', { l: 4, e: 2 }, 120, { from: 'pip', glow: 0xb8ff9a, art: 'a large seed with a tiny green sprout and a rainbow shimmer' }),
    raw('moonarrow', 'Moonlit Arrowhead', 'heirloom', null, 'l', { a: 3, m: 3 }, 120, { from: 'sylas', glow: 0xd8e8ff, art: 'a leaf-shaped silver arrowhead shining like moonlight' }),
    raw('phoenixfeather', 'Phoenix Feather', 'heirloom', null, 'l', { f: 4, l: 3 }, 120, { from: 'grubnik', glow: 0xffa040, art: 'a long flame-red and gold phoenix feather with glowing edges' }),
    raw('tideheart', 'Tide Heart', 'heirloom', null, 'l', { w: 4, m: 3 }, 120, { from: 'nerissa', glow: 0x80e0ff, art: 'a heart-shaped sea-blue stone with waves swirling inside' }),

    // ---------------------------------------------------------------- mortar (ground)
    made('lavdust', 'Lavender Dust', 'powder', { a: 2, m: 2 }, 9, { art: 'a small cloth pouch of fine purple powder' }),
    made('fernpaste', 'Fern Paste', 'paste', { e: 3, l: 2 }, 10, { art: 'a little wooden bowl of green herbal paste' }),
    made('berrymash', 'Berry Mash', 'paste', { l: 3, w: 2 }, 12, { art: 'a small clay bowl of glossy purple berry mash' }),
    made('flintspark', 'Flintspark Powder', 'powder', { f: 3, e: 1 }, 10, { art: 'a twist of paper with sparkling grey-orange powder' }),
    made('shellmeal', 'Shell Meal', 'powder', { e: 2, m: 2 }, 10, { art: 'a small jar of pearly white powder' }),
    made('quartzdust', 'Quartz Dust', 'powder', { e: 2, a: 2, m: 1 }, 14, { art: 'a small glass vial of glittering clear crystal dust' }),

    // ---------------------------------------------------------------- alembic (distilled)
    made('dewessence', 'Dew Essence', 'essence', { w: 4, l: 2 }, 24, { art: 'a teardrop-shaped glass vial of clear sparkling water' }),
    made('moonwater', 'Moonwater', 'essence', { m: 4, w: 2 }, 30, { glow: 0xbfd8ff, art: 'a round glass vial of silvery glowing water' }),
    made('honeysyrup', 'Honey Syrup', 'essence', { l: 3, f: 1, m: 1 }, 22, { art: 'a small corked jar of amber honey syrup' }),
    made('brine', 'Sea Brine', 'essence', { w: 3, e: 1 }, 12, { art: 'a stoppered bottle of blue-green sea water' }),
    made('thymeoil', 'Thyme Oil', 'essence', { f: 2, a: 2, l: 1 }, 16, { art: 'a tiny glass dropper bottle of golden oil' }),

    // ---------------------------------------------------------------- kiln (calcined)
    made('amberglow', 'Amberglow', 'crystal', { f: 3, l: 2, e: 2 }, 60, { glow: 0xffc060, art: 'a glowing orange-gold crystal bead' }),
    made('moonsalt', 'Moon Salt', 'crystal', { m: 3, e: 2 }, 40, { glow: 0xd0c0ff, art: 'a small dish of lilac salt crystals' }),
    made('charcoal', 'Willow Charcoal', 'crystal', { f: 2, e: 2 }, 12, { art: 'three sticks of black willow charcoal' }),
    made('sulphurash', 'Sulphur Ash', 'powder', { f: 4 }, 26, { art: 'a little iron dish of glowing yellow-orange ash' }),
    made('clearglass', 'Clear Glass Bead', 'crystal', { e: 1, f: 2, a: 1 }, 18, { art: 'a clear round glass bead' }),

    // ---------------------------------------------------------------- cauldron (brews; some are spells you drink)
    made('tonic', 'Meadow Tonic', 'potion', { l: 4, a: 1 }, 18, { tier: 1, art: 'a round potion bottle of bright green liquid with a clover on the cork' }),
    made('sleepy', 'Sleepy-Time Draught', 'potion', { m: 4, w: 1 }, 22, { tier: 1, art: 'a squat potion bottle of lavender liquid with tiny stars' }),
    made('glowlight', 'Glowlight Draught', 'spell', { f: 3, m: 2 }, 26, { tier: 1, spell: 'glowlight', glow: 0xffe48a, art: 'a slim potion bottle of glowing golden liquid like a lantern' }),
    made('featherstep', 'Featherstep Philter', 'spell', { a: 4, l: 1 }, 20, { tier: 1, spell: 'featherstep', art: 'a tall potion bottle of pale sky-blue liquid with a feather tied on' }),
    made('bloomcharm', 'Bloom Charm', 'spell', { l: 5, e: 2 }, 30, { tier: 1, spell: 'bloom', art: 'a small potion bottle of pink liquid with a flower bud inside' }),
    made('seekerseye', "Seeker's Eye", 'spell', { a: 3, m: 4 }, 48, { tier: 2, spell: 'seeker', art: 'a round potion bottle of deep blue liquid with a glowing eye shape' }),
    made('tidecall', 'Tidecall Tincture', 'spell', { w: 5, m: 2 }, 44, { tier: 2, spell: 'tidecall', art: 'a swirling sea-green potion in a shell-shaped bottle' }),
    made('calm', 'Calming Cordial', 'potion', { l: 3, a: 2, m: 2 }, 40, { tier: 2, art: 'a small rose-pink cordial bottle with a ribbon' }),
    made('greenthumb', 'Green Thumb Elixir', 'potion', { l: 5, e: 3, w: 2 }, 55, { tier: 2, art: 'a leafy green elixir in a bottle with a sprouting cork' }),
    made('hearthwarm', 'Hearthwarm Brew', 'potion', { f: 4, l: 3 }, 50, { tier: 2, art: 'a warm orange brew in a little mug-shaped bottle, steaming' }),
    made('raincaller', 'Raincaller', 'spell', { w: 4, a: 3 }, 46, { tier: 2, spell: 'rain', art: 'a grey-blue potion with a tiny raincloud swirling inside' }),
    made('starlamp', 'Starlamp', 'spell', { f: 3, m: 4, e: 2 }, 110, { tier: 3, spell: 'starlamp', glow: 0xbfe0ff, art: 'a lantern-shaped bottle full of tiny glowing stars' }),
    made('moonmilk', 'Moonmilk Elixir', 'potion', { m: 6, l: 2 }, 95, { tier: 3, glow: 0xeef0ff, art: 'a creamy white glowing elixir in a crescent-moon bottle' }),
    made('courage', 'Hearth Courage', 'potion', { f: 6, l: 2 }, 80, { tier: 3, art: 'a deep red-orange potion with a flame-shaped stopper' }),
    made('locket', 'Moonlit Locket', 'charm', { m: 5, l: 3 }, 120, { tier: 3, art: 'a small silver locket with a glowing pale blue moonstone' }),
    made('deepbreath', 'Breath of the Deep', 'potion', { w: 6, a: 2 }, 100, { tier: 3, art: 'a bubble-filled turquoise potion in a fish-shaped bottle' }),
    made('dragonfire', 'Dragonfire Draught', 'potion', { f: 7, e: 3 }, 180, { tier: 4, glow: 0xff7030, art: 'a fierce glowing red-orange potion with a dragon-scale bottle' }),
    made('dreamweave', "Dreamweaver's Draught", 'potion', { m: 6, a: 4 }, 170, { tier: 4, glow: 0xc8b0ff, art: 'a shimmering violet potion with swirling silver threads' }),
    made('everbloom', 'Everbloom Elixir', 'potion', { l: 9, m: 5, e: 4 }, 600, { tier: 5, glow: 0xfff0a0, art: 'a radiant golden elixir in an ornate bottle wrapped in flowering vines' }),
].map((it) => [it.id, it]));

// ------------------------------------------------------------------ devices
// time: in-game minutes a batch takes (0 = done at once, with the stir/grind game). rank: needed to use it.
export const DEVICES = {
    mortar: { id: 'mortar', name: 'Mortar & Pestle', verb: 'Grind', time: 0, rank: 0, slots: 3 },
    cauldron: { id: 'cauldron', name: 'Cauldron', verb: 'Brew', time: 0, rank: 0, slots: 5 },
    alembic: { id: 'alembic', name: 'Alembic', verb: 'Distil', time: 90, rank: 1, slots: 3 },
    kiln: { id: 'kiln', name: 'Moon Kiln', verb: 'Fire', time: 180, rank: 2, slots: 3 },
};

// ------------------------------------------------------------------ recipes
// need: one entry per slot, either an item id or { cat }. asp: aspect totals the inputs must reach.
// page: the spellbook page (rank) that teaches it; hidden recipes are never taught, only discovered by experimenting,
// and the book shows their hint. out: how many come out.
const R = (id, device, need, asp, page, extra = {}) => ({ id, device, need, asp, page, out: 1, ...extra });
export const RECIPES = [
    // mortar
    R('lavdust', 'mortar', ['lavender', 'lavender'], { a: 3 }, 0, { out: 2 }),
    R('fernpaste', 'mortar', ['fernfrond', 'fernfrond', 'oakmoss'], { e: 5 }, 0, { out: 2 }),
    R('berrymash', 'mortar', ['brambleberry', 'brambleberry', { cat: 'fruit' }], { l: 5 }, 0, { out: 2 }),
    R('flintspark', 'mortar', ['flint', 'flint', 'redcap'], { f: 5 }, 1, { out: 2 }),
    R('shellmeal', 'mortar', ['seashell', 'seashell'], { e: 2 }, 0, { hidden: true, hint: 'Two shells from Saltmere, ground fine.' }),
    R('quartzdust', 'mortar', ['quartz', 'quartz'], { e: 3 }, 1),
    // alembic
    R('dewessence', 'alembic', ['dewlily', 'riverreed', 'riverreed'], { w: 6 }, 1, { out: 2 }),
    R('moonwater', 'alembic', ['moonpetal', 'riverreed', 'riverreed'], { m: 3, w: 3 }, 1, { out: 2 }),
    R('honeysyrup', 'alembic', ['honeycomb', 'chamomile'], { l: 3 }, 1, { out: 2 }),
    R('brine', 'alembic', ['kelp', 'kelp', 'seasalt'], { w: 4 }, 1, { out: 2 }),
    R('thymeoil', 'alembic', ['thyme', 'thyme', 'thyme'], { f: 2, a: 2 }, 1),
    // kiln
    R('amberglow', 'kiln', ['dryadamber', 'flint'], { f: 3, l: 2 }, 2),
    R('moonsalt', 'kiln', ['amethyst', 'seasalt'], { m: 2, e: 3 }, 2, { out: 2 }),
    R('charcoal', 'kiln', ['willowbark', 'willowbark', 'driftwood'], { e: 3 }, 2, { out: 2 }),
    R('sulphurash', 'kiln', ['sulphur', 'flint'], { f: 4 }, 2, { out: 2 }),
    R('clearglass', 'kiln', ['seasalt', 'quartz', 'quartz'], { e: 4 }, 2, { out: 2 }),
    // cauldron, tier 1
    R('tonic', 'cauldron', ['clover', 'clover', 'dandelion'], { l: 4 }, 0),
    R('sleepy', 'cauldron', ['chamomile', 'lavdust', 'riverreed'], { m: 4 }, 0),
    R('featherstep', 'cauldron', ['dandelion', 'dandelion', { cat: 'feather' }], { a: 5 }, 0),
    R('glowlight', 'cauldron', ['redcap', 'lavdust', 'hazeltwig'], { f: 2, m: 2 }, 0),
    R('bloomcharm', 'cauldron', ['berrymash', 'clover', 'fernfrond'], { l: 6 }, 0),
    // tier 2
    R('seekerseye', 'cauldron', [{ cat: 'feather' }, 'moonwater', 'lavdust'], { a: 4, m: 5 }, 1),
    R('tidecall', 'cauldron', ['brine', 'seashell', 'moonwater'], { w: 6, m: 4 }, 1),
    R('calm', 'cauldron', ['honeysyrup', 'lavdust'], { l: 3, a: 2 }, 1, { hidden: true, hint: 'Something sweet from the alembic, softened with lavender.' }),
    R('greenthumb', 'cauldron', ['fernpaste', 'dewessence', 'clover'], { l: 5, e: 3 }, 1),
    R('hearthwarm', 'cauldron', ['thymeoil', 'honeysyrup', 'redcap'], { f: 4, l: 3 }, 1),
    R('raincaller', 'cauldron', ['dewessence', 'snailshell', { cat: 'feather' }], { w: 6, a: 2 }, 1, { hidden: true, hint: 'A shell found only in the rain, a river essence and a feather to carry it up.' }),
    // tier 3
    R('starlamp', 'cauldron', ['amberglow', 'quartzdust', 'glowcap'], { f: 3, m: 3 }, 2),
    R('moonmilk', 'cauldron', ['moonwater', 'moonsalt', 'chamomile'], { m: 8 }, 2),
    R('courage', 'cauldron', ['sulphurash', 'honeysyrup'], { f: 5, l: 3 }, 2),
    R('locket', 'cauldron', ['moonsalt', 'seaglass', 'moonpetal'], { m: 7 }, 2),
    R('deepbreath', 'cauldron', ['brine', 'pearl', { cat: 'feather' }], { w: 5, m: 3 }, 2, { hidden: true, hint: 'Sea brine, a pearl and something light as air.' }),
    // tier 4
    R('dragonfire', 'cauldron', ['dragonglass', 'sulphurash', 'amberglow'], { f: 9 }, 3),
    R('dreamweave', 'cauldron', ['moonmilk', 'wispmote', 'owlfeather'], { m: 8, a: 4 }, 3, { hidden: true, hint: 'Moonmilk, a wisp caught at night, and an owl\'s dream.' }),
    // the Great Working
    R('everbloom', 'cauldron', ['starmetal', 'moonmilk', { cat: 'heirloom' }, { cat: 'heirloom' }, { cat: 'heirloom' }], { l: 5, m: 6 }, 3),
];
export const RECIPE = Object.fromEntries(RECIPES.map((r) => [r.id, r]));

export const RARITY_NAMES = { c: 'Common', u: 'Uncommon', r: 'Rare', l: 'Legendary' };
export const CAT_NAMES = {
    herb: 'herb', flower: 'flower', sweet: 'sweet', wood: 'wood', fruit: 'fruit', mushroom: 'mushroom', moss: 'moss',
    feather: 'feather', resin: 'resin', mineral: 'mineral', shell: 'shell', scale: 'scale', light: 'light', seaweed: 'seaweed',
    gem: 'gem', water: 'water', ore: 'ore', heirloom: 'heirloom', powder: 'powder', paste: 'paste', essence: 'essence',
    crystal: 'crystal', potion: 'potion', spell: 'spell', charm: 'charm',
};

/** Spells: what drinking one does. Lasts the rest of the day unless said. */
export const SPELLS = {
    glowlight: { name: 'Glowlight', text: 'A warm light follows you. You can walk the dark of Glimmerdeep today.' },
    featherstep: { name: 'Featherstep', text: 'Your feet are light: you walk a third faster today.' },
    bloom: { name: 'Bloom', text: 'Everything picked near you grows back at once.', instant: true },
    seeker: { name: "Seeker's Eye", text: 'Rare things sparkle on your map today, and turn up more often.' },
    tidecall: { name: 'Tidecall', text: 'The sea draws back: the tidepools stay open all day.' },
    rain: { name: 'Raincaller', text: 'Clouds gather. Tomorrow it will rain.', instant: true },
    starlamp: { name: 'Starlamp', text: 'Stars swirl around you. You can walk the Underglass Grotto today.' },
};

export const itemName = (id) => ITEMS[id]?.name ?? id;
