// Every ElevenLabs prompt used for Lanterns of the Deepwood's painted art, music, effects and voices.
// Written from the game's own data (the cast, the foes and bosses in js/sim/data/, the props and items),
// so a picture can be regenerated to match. `node game-166/dev/art/prompts.mjs` prints them as JSON.
//
// Images: model gemini-nano-banana-2.1 (one generation each). Music: eleven_music_v2_5, instrumental.
// Effects: eleven_text_to_sound_v2. Voices: eleven_v4, one take per character, lines split at [long pause].

export const STYLE = '16-bit SNES-era top-down action adventure RPG pixel art, like a classic Super Nintendo adventure game: crisp hard-edged pixels, a limited warm palette, clean dark outlines and dithered shading, cozy whimsical woodland fantasy.';
export const CLEAN = 'No text, letters, numbers, logos, watermarks, borders, frames, grid lines or user-interface elements anywhere.';
const KEY = 'Each figure stands alone on a plain flat solid magenta (#ff00ff) background with clear magenta space all around it; no ground, no shadows on the background.';

export const HERO = 'Wick, a small young fox adventurer with russet fur and a white-tipped tail, in a moss-green hooded cloak and a brown leather tunic, a short steel sword in one paw, a wooden staff with a glowing amber crystal strapped on the back and a little brass lantern hanging at the belt';

export const IMAGES = {
    hero: {
        aspect: '1:1', res: '1K',
        prompt: `${STYLE} A 2 by 2 sprite sheet of the same character, full body, small game sprites seen from a top-down three-quarter view: ${HERO}. Top left: facing the viewer, walking down. Top right: back view, walking up, cloak and staff visible. Bottom left: right side profile walking to the right. Bottom right: lunging to the right with the sword swung forward in a slash. Same size and proportions in all four. ${KEY} ${CLEAN}`,
    },
    foes: {
        aspect: '16:9', res: '2K',
        prompt: `${STYLE} A 3 by 2 sheet of six different small monster game sprites, top-down three-quarter view, each facing the viewer, full body. Top row, left to right: (1) a round translucent moss-green slime blob with a sprig of clover on top and two shiny black eyes; (2) a small woodland goblin with leaf-green skin, big pointed ears and a bark helmet, holding a crude wooden spear; (3) a woodland goblin slinger with a red mushroom-cap hat, a leather sling and a pouch of stones. Bottom row: (4) a clockwork beetle made of brass and copper plates with a wind-up key on its back and glowing teal eyes; (5) a shadow wisp, a floating ball of deep indigo-black smoke with two pale cyan glowing eyes and trailing wispy tendrils; (6) a goblin hexer shaman with an antler headdress of twigs and feathers and a crooked twig staff with a glowing green flame. ${KEY} ${CLEAN}`,
    },
    bosses: {
        aspect: '16:9', res: '2K',
        prompt: `${STYLE} Three large boss monster game sprites in one row, evenly spaced, top-down three-quarter view, each facing the viewer, full body. Left: Mossback the Bramble Troll, a hulking troll of grey stone and brambles with a mossy back sprouting mushrooms, thorny vines and huge fists, glowing amber eyes. Middle: Gearmother the Clockwork Queen, a huge beetle of brass, copper and green enamel plates with a big wind-up key, a glowing furnace belly seen through grates and many jointed gear legs. Right: the Hollow Warden, a towering wraith of dark indigo smoke and ragged sleeves wearing a cracked old iron lantern for a head with a cold blue flame inside. ${KEY} ${CLEAN}`,
    },
    props: {
        aspect: '1:1', res: '1K',
        prompt: `${STYLE} A 4 by 4 sheet of sixteen small game prop sprites, top-down three-quarter view, each centred in its own cell. Row 1: a closed wooden treasure chest with iron bands; the same wooden chest open with gold glinting inside; an ornate golden relic chest with a glowing blue gem, closed; the same relic chest open and shining. Row 2: a tall carved wooden lantern post holding a dark unlit iron lantern; the same lantern post with the lantern lit and glowing warm gold; a stone brazier with a crackling flame; a broken mossy stone pillar. Row 3: a cluster of glowing blue mushrooms; a round leafy bush; a clay pot; a wooden crate. Row 4: a square stone stairway leading down into darkness seen from above; a glowing runestone waystone with a swirl of teal light; an old mossy tree stump; an amethyst crystal cluster. ${KEY} ${CLEAN}`,
    },
    icons: {
        aspect: '1:1', res: '1K',
        prompt: `${STYLE} A 4 by 4 sheet of sixteen inventory item icons, each centred in its own cell, bold and readable at small size. Row 1: a steel short sword; a wooden staff topped with an amber crystal; a moss-green hooded cloak; a silver charm amulet with a leaf. Row 2: a little pile of gold coins; a bundle of glowing green moss tied with string; a handful of brass cogs and gears; a glass vial of shimmering violet wisp dust. Row 3: a red healing potion in a round flask; an orange ember tonic flask with a flame; a green swiftleaf potion with a leaf on the cork; a blue mistward potion with swirling mist. Row 4: a polished amber gemstone; a Lantern Heart, a glowing golden heart-shaped crystal in a tiny brass cage; a rolled old treasure map; a small brass key. ${KEY} ${CLEAN}`,
    },
    portraits: {
        aspect: '16:9', res: '2K',
        prompt: `${STYLE} A 3 by 2 sheet of six character bust portraits (head and shoulders, facing the viewer, large and detailed), three woodland villagers. Columns, left to right: Mother Fennick the apothecary, a kindly elderly hedgehog in round spectacles, a lavender shawl and a sprig of herbs tucked behind one ear; Brun Tallowmane the blacksmith, a burly brown bear with a singed leather apron, a soot smudge on the nose and a braided beard; Pip Quillfeather the forest cartographer, a young tawny owl with a feathered explorer's cap, a quill behind one ear and a rolled map under one wing. Top row: each one with a calm, friendly, welcoming expression. Bottom row: the same three, now delighted and laughing with eyes crinkled. Same framing and size in all six. ${KEY} ${CLEAN}`,
    },
    village: {
        aspect: '16:9', res: '2K',
        prompt: `${STYLE} Oakhaven Outpost, a cozy village in a deep forest at dusk, seen from a high three-quarter top-down view, like a town screen in a classic 16-bit RPG. In the middle a big timber tavern and apothecary with warm glowing windows and a hanging sign of a mortar and pestle; on the left a blacksmith's open forge with an anvil and glowing coals; on the right a cartographer's patched canvas tent with maps pinned outside; at the front a small stone shrine with a carved tree; a cobbled square with an old well. Five tall wooden lantern posts with dark, unlit iron lanterns stand around the square, spaced apart. Giant ancient trees all round, and thick pale blue mist creeping in from the dark forest at the edges. Warm golden light in the village against cool blue mist. ${CLEAN}`,
    },
    title: {
        aspect: '16:9', res: '2K',
        prompt: `${STYLE} Title key art: ${HERO}, seen from behind and slightly to the side, holding up the glowing brass lantern at the edge of a dark, misty, ancient forest. Overgrown stone ruins and a mossy stairway lead down into the earth ahead; fireflies drift around; warm golden lantern light against deep cool blue mist and huge dark trees. The top third of the picture is calm dark canopy and mist with no important detail, leaving room for a title. ${CLEAN}`,
    },
    avatar: {
        aspect: '1:1', res: '1K',
        prompt: 'A cute chibi character avatar portrait for a phone messaging app contact picture. Head and shoulders, centered, facing the viewer with a warm friendly expression and big shiny eyes. Polished painterly 3D-rendered cartoon style, soft rim light, glossy highlights, high contrast so it reads at 32 pixels. Square, full-bleed, a simple soft background that reaches every edge. No border, no frame, no circle, no text, no letters. Character: Pip Quillfeather, a young tawny owl cartographer with a feathered explorer\'s cap, a quill tucked behind one ear and a rolled map under one wing. Background: a warm lantern-lit forest village at dusk, softly blurred, with drifting fireflies.',
    },
};

// Walk cycles (1.4.0): one sheet per character, 5 columns of directions by 3 rows of walk frames. The view
// mirrors the right-facing columns for the left, so five painted directions make eight. Drawn at 3x the detail
// of the first sheets (see export.py's DENSITY), which is what makes Wick and the monsters crisp.
const DIRS = 'Five columns, left to right: (1) facing down toward the viewer; (2) facing diagonally down and to the right, three-quarter front view; (3) facing right in side profile; (4) facing diagonally up and to the right, three-quarter back view; (5) facing up and away from the viewer, back view.';
const WALK = 'Three rows of a walk cycle, top to bottom: (1) mid-stride with the left foot forward; (2) passing pose, standing upright with the feet together; (3) mid-stride with the right foot forward.';
// Clean cel shading rather than fine dithered pixels: the figures are shrunk a lot, and big flat shapes with bold
// outlines stay sharp when shrunk where tiny painted pixels turn to mush.
const ACTOR = 'Polished 2D top-down action RPG game sprite art in a cozy whimsical woodland fantasy style: bold clean dark outlines, flat cel shading with one highlight and one shadow tone, a limited warm palette, big readable shapes, no tiny details, no dithering, no noise.';
const GRID = (who, rows = WALK) => `${ACTOR} A sprite sheet of 15 small game sprites of the same character in a neat grid of 5 columns and 3 rows, evenly spaced, top-down three-quarter view, full body: ${who}. ${DIRS} ${rows} Exactly the same character, size, proportions and colours in all fifteen, each one standing alone with wide gaps between them. ${KEY} ${CLEAN}`;
const HOP = 'Three rows of a hopping cycle, top to bottom: (1) squashed low and wide; (2) round and resting; (3) stretched tall in mid-hop.';
const FLOAT = 'Three rows of a floating cycle, top to bottom: (1) drifting with the trailing wisps swept to the left; (2) hanging still; (3) drifting with the trailing wisps swept to the right.';
const SCUTTLE = 'Three rows of a scuttling walk cycle, top to bottom: (1) the left legs forward; (2) the legs gathered underneath; (3) the right legs forward.';

export const WALKS = {
    hero: GRID(HERO),
    slime: GRID('a round translucent moss-green slime blob with a sprig of clover on top and two shiny black eyes (no eyes on the back view)', HOP),
    goblin: GRID('a small woodland goblin with leaf-green skin, big pointed ears and a bark helmet, holding a crude wooden spear'),
    slinger: GRID('a woodland goblin slinger with leaf-green skin, a red mushroom-cap hat, a leather sling in one hand and a pouch of stones at the belt'),
    beetle: GRID('a clockwork beetle made of brass and copper plates with six jointed metal legs, a wind-up key on its back and glowing teal eyes', SCUTTLE),
    wisp: GRID('a shadow wisp, a floating ball of deep indigo-black smoke with two pale cyan glowing eyes (no eyes on the back view) and trailing wispy tendrils', FLOAT),
    hexer: GRID('a goblin hexer shaman with leaf-green skin, an antler headdress of twigs and feathers, a ragged brown robe and a crooked twig staff topped with a glowing green flame'),
    troll: GRID('Mossback the Bramble Troll, a hulking troll of grey stone and brambles with a mossy back sprouting mushrooms, thorny vines and huge fists, glowing amber eyes'),
    gearmother: GRID('Gearmother the Clockwork Queen, a huge beetle of brass, copper and green enamel plates with a big wind-up key, a glowing furnace belly seen through grates and many jointed gear legs', SCUTTLE),
    warden: GRID('the Hollow Warden, a towering wraith of dark indigo smoke and ragged sleeves wearing a cracked old iron lantern for a head with a cold blue flame inside', FLOAT),
};

export const MUSIC = {
    hub: { secs: 60, prompt: 'Instrumental cozy village theme for a 16-bit fantasy adventure game: a lantern-lit forest village at dusk. A gentle music box melody over soft harp arpeggios, a warm pizzicato bass, a breathy wooden flute answering, light glockenspiel and soft brushed hand drum. Homely, warm and safe, like coming home to a fireside. Loops smoothly. 84 bpm, major key. No vocals.' },
    ruins: { secs: 60, prompt: 'Instrumental exploration theme for a 16-bit action adventure game: mossy forest ruins under an ancient canopy. Chiptune square-wave arpeggios blended with a soft kalimba ostinato, a curious ocarina melody, low pulsing bass, light woodblock percussion and distant chimes. Adventurous, mysterious but gentle. Loops smoothly. 100 bpm, dorian mode. No vocals.' },
    caverns: { secs: 60, prompt: 'Instrumental dungeon theme for a 16-bit action adventure game: deep caverns tangled with glowing roots and mushrooms. Dripping marimba and celesta notes, a slow chiptune bassline, a hollow flute melody echoing as if through caves, soft low drum pulses and shimmering pads. Eerie, wondering and calm. Loops smoothly. 88 bpm, minor key. No vocals.' },
    heart: { secs: 60, prompt: 'Instrumental deep dungeon theme for a 16-bit action adventure game: an ancient sealed vault of blue stone and cold lantern flame at the heart of the forest. EGA-era chiptune square leads and a detuned music box over a slow ominous pulse bass, tolling low bell, ticking percussion and tense string pad. Dark, ancient and determined. Loops smoothly. 96 bpm, phrygian minor. No vocals.' },
    boss: { secs: 60, prompt: 'Instrumental mini-boss battle theme for a 16-bit action adventure game. Driving chiptune bass and fast square-wave arpeggios layered with punchy orchestral stabs, pounding timpani and snare, a heroic brass and pulse-wave lead melody, urgent string runs. Energetic, dangerous and exciting. Loops smoothly. 150 bpm, harmonic minor. No vocals.' },
    victory: { secs: 8, prompt: 'Short instrumental victory fanfare for a 16-bit fantasy adventure game after defeating a boss: a bright chiptune and brass fanfare with rising triplets, a music box sparkle and a held warm major chord. No vocals.' },
};

export const SFX = {
    swing: [0.5, 'Quick light sword swoosh through the air, crisp retro video game sound effect'],
    swing3: [0.7, 'A heavy spinning staff whoosh ending in a magical thump, retro action game sound effect'],
    hit: [0.5, 'A punchy sword hit on a small monster, a quick thwack with a squishy impact, retro action game sound effect'],
    heavy: [0.8, 'A heavy crunching impact, a big hammer blow on stone with a deep thud, retro action game sound effect'],
    clank: [0.5, 'A sword striking a brass clockwork shell, a bright metallic clank, game sound effect'],
    fire: [0.8, 'A small fireball spell launched, a quick fiery whoosh with crackle, game sound effect'],
    frost: [0.8, 'An ice shard spell, a cold crystalline shimmer and a sharp icy crack, game sound effect'],
    spark: [0.8, 'A lightning spark spell, a short electric zap and crackle chaining, game sound effect'],
    dash: [0.5, 'A quick dash whoosh of a cloak, short airy swish, game sound effect'],
    leap: [0.9, 'A charged jump leap whoosh followed by a heavy landing thud and a dust burst, game sound effect'],
    hurt: [0.5, 'A small creature hurt grunt with a soft impact thump, cute retro adventure game sound effect'],
    coin: [0.5, 'A single gold coin pickup, a bright cheerful ting, retro video game sound effect'],
    pickup: [0.6, 'Picking up a crafting material, a soft magical twinkle, game sound effect'],
    loot: [1.0, 'A rare magical item dropping, a rising shimmering chime with sparkles, game sound effect'],
    chest: [1.2, 'Opening a wooden treasure chest, a creaky hinge then a magical sparkling chime of treasure'],
    slime: [0.6, 'A slime monster defeated, a wet squelchy pop and splat, cute game sound effect'],
    goblin: [0.6, 'A small goblin yelping as it is defeated, a squeaky cartoon cry and a poof, game sound effect'],
    gears: [0.8, 'A clockwork beetle breaking apart, springs boinging and gears clattering to the floor, game sound effect'],
    wisp: [0.9, 'A shadow wisp dissolving, a ghostly breathy whoosh fading into a soft chime, game sound effect'],
    levelup: [1.3, 'Level up in a retro fantasy adventure game, a bright rising arpeggio of bells and a warm shimmer'],
    potion: [0.8, 'Drinking a potion, a quick gulp and a bubbly magical sparkle, game sound effect'],
    beacon: [2.0, 'A great lantern being lit, a deep warm whoomph of flame rising into a choir-like shimmering bell chord'],
    roar: [1.5, 'A big monster boss roar, a deep growling bellow with a rumble, game sound effect'],
    stairs: [1.0, 'Footsteps hurrying down stone stairs in a dungeon with a short echo'],
    click: [0.5, 'A soft wooden UI click, cozy menu button sound'],
    anvil: [0.9, 'A blacksmith hammer striking an anvil twice with a ringing clang, game sound effect'],
    telegraph: [0.6, 'A short rising warning whistle before a monster attack, retro game sound effect'],
};

// One take per character, lines joined with [long pause]; split at the pauses (dev/audio/process.py).
export const VOICES = {
    fennick: { who: 'elderly kind female hedgehog apothecary, warm grandmotherly', lines: [
        '[warmly] Come in, come in, little lantern-bearer. Mind the drying herbs.',
        'A good brew for a brave heart. Off you pop!',
        '[chuckles] Oh, that one will do you good.',
        'Come home safe, dear. The kettle will be on.',
    ] },
    brun: { who: 'big gruff friendly bear blacksmith, deep hearty voice', lines: [
        '[hearty] Ha! The little fox returns. What have you dragged out of the ruins?',
        'Steel that remembers the forge. Swing it true.',
        '[laughs] Now that is fine work, if I say so myself.',
        'Go on, then. Keep your blade up and your lantern higher.',
    ] },
    pip: { who: 'young excitable owl cartographer, bright and quick', lines: [
        '[excited] Oh! Oh! You are back! Did you see the old stairs? Did you map them?',
        'Every step you take, I draw. The Deepwood is getting smaller, I promise!',
        '[delighted] Hoo! That is the best news I have heard all season!',
        'Bring me back a story. And maybe a map. Mostly the map!',
    ] },
};

/** The opening talk (v1.1): one clip per line, same voices, `eleven_v4`. Pip's second line is QUESTS[0].offer. */
export const INTRO_VOICES = {
    'intro-fennick-0': 'Wick! Oh, thank the stars, a lantern-bearer at last. Come in out of the damp, dear.',
    'intro-brun-0': "The mist creeps closer every night. Without the beacons, it'll have the whole outpost by spring.",
    'intro-pip-0': "The beacons burn on what's down there: moss, cogs, wisp dust. And the Lantern Hearts the old guardians keep! I've mapped the way in. Well, the first bit.",
    'intro-fennick-1': "Your lantern keeps the dark off you, dear. Bring back what you find, and we'll do the rest.",
    'intro-brun-1': 'Here. A twig of a sword and a little oak wand. Better than nothing. Barely.',
    'intro-pip-1': 'Start small! The old lantern posts in the ruins have gone dark. Light one for me, so I can see it from the tent. Walk up to it and give it a poke!',
};

/** 1.7.0, made with fal. tall was an edit of village.webp, poses an edit of Wick's five standing directions on magenta. */
export const PLACES = {
    terrain: `A texture sheet for a top-down 2D action role-playing game in the style of a beautiful 16-bit era pixel art painting, moonlit storybook forest ruins. The image is an exact 3 by 3 grid of nine equal square cells that touch each other edge to edge, with no gaps, no borders, no labels, no text, no characters, no objects. Each cell is one flat, evenly lit, seamless repeating texture that fills its whole cell to the edges, with no vignette, no shadows from outside and no perspective.

TOP ROW, ground seen from directly above, small stones, low contrast so that characters stand out on it: left cell: old mossy flagstones, grey-olive stone slabs of mixed sizes, moss and tiny ferns in the joints. Middle cell: blue-grey cave floor of worn stone slabs with thin tree roots running between them and small patches of teal lichen. Right cell: dusky violet stone slabs with fine glowing magenta veins, few and thin, in the joints.

MIDDLE ROW, wall faces seen straight from the front: left cell: rows of old grey-green stone bricks with hanging ivy. Middle cell: rows of dark blue rough stone blocks wrapped by gnarled roots. Right cell: rows of dark violet carved stone bricks with thin black thorn vines.

BOTTOM ROW, the tops of walls seen from directly above, very dark: left cell: a dense dark green forest canopy of small leaves and moss. Middle cell: very dark navy packed rock with roots. Right cell: very dark purple tangled thorn thicket.`,
    tall: `Repaint this same forest village as a tall upright picture (9:16) for a phone screen, in exactly the same pixel art style, palette, dusk light and slightly raised camera. The village fills the whole height; everything is large and close, nothing is cropped, no text. Layout from top to bottom: at the top the giant trees, blue mist and leaves (top 12 percent). Below them the big timber tavern with its glowing windows and hanging bowl sign, centred, filling most of the width (from 12 to 38 percent of the height). In the middle, left side, the open blacksmith forge with its glowing furnace, anvil and weapon racks (around 50 percent of the height). In the middle, right side, the patched cream tent of the map maker with its notice board (around 55 percent of the height). Between and below them the round cobbled square with the small roofed well. Exactly five wooden lantern posts with unlit lanterns stand around the square, well apart, each clearly visible. Near the bottom centre the grey stone shrine with the carved tree (around 82 percent of the height), then ferns, leaves, roots and mist at the bottom edge. No people and no animals anywhere.`,
    poses: `This is the hero of a pixel art game, a small fox in a green hooded cloak, shown from five directions: facing the viewer, turned three quarters to the right, side view facing right, seen from behind turned three quarters to the right, and seen from directly behind. Make an action pose sheet of the same fox, with exactly the same pixel art style, colours, proportions, outline and size: 5 columns and 3 rows, 15 separate full body figures, evenly spaced with wide empty gaps, nothing touching or overlapping, on a perfectly flat pure magenta #FF00FF background with no shadows, no effects, no slash trails, no glow, no text and no grid lines. The five columns keep the same five directions in the same order as the reference.

Row 1, sword slash: the fox lunges forward in its facing direction, front knee bent, sword arm fully stretched out with the short silver sword pointing the way it faces, cloak and tail streaming behind.
Row 2, staff cast: the fox stands with legs apart and thrusts the wooden staff with the glowing amber crystal forward in its facing direction with both paws.
Row 3, leap: the fox is in the air, body leaning forward, knees tucked up, arms back, cloak and tail flying up behind it.`,
};
/** 1.7.0, fal's elevenlabs/music/v2.5: 60 s, instrumental. */
export const MUSIC_FAL = {
    gearmother: `Instrumental boss battle theme for a 16-bit action adventure game: a giant clockwork mother of brass gears in a root-tangled cavern. Relentless ticking and clanking metal percussion, anvil hits and steam bursts in rhythm, a heavy chiptune bass that marches like a machine, a twisted music box and low brass lead melody, fast square-wave arpeggios. Mechanical, heavy and exciting. Starts at full energy at once and loops smoothly. 138 bpm, minor key. No vocals.`,
    warden: `Instrumental final boss battle theme for a 16-bit action adventure game: the ghostly warden of a sealed vault at the heart of an ancient forest. Fast chiptune arpeggios and a galloping bass under a tragic, soaring string and pulse-wave melody, tolling deep bells, pipe organ stabs, thunderous taiko and snare, a haunted music box answering between phrases. Epic, sorrowful and desperate. Starts at full energy at once and loops smoothly. 160 bpm, phrygian minor. No vocals.`,
    mistdeep: `Instrumental endless dungeon theme for a 16-bit action adventure game: a bottomless misty deep below the forest, with falling starlight. Slow glassy synth pads that drift like fog, sparse celesta notes like stars, a soft deep heartbeat bass, a distant chiptune ostinato, light ticking percussion and a lonely ocarina phrase now and then. Hypnotic, lonely, beautiful and a little dangerous. Loops smoothly. 92 bpm, minor key. No vocals.`,
};

if (import.meta.url === `file://${process.argv[1]}`) console.log(JSON.stringify({ IMAGES, WALKS, MUSIC, SFX, VOICES, INTRO_VOICES, PLACES, MUSIC_FAL }, null, 1));
