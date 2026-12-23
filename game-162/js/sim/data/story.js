// SAGEBOUND — the story: scenes, the voices that speak them, villager chatter and lore. Pure data.
//
// A scene is a list of lines { who, text, vo }. `who` is a speaker key in SPEAKERS; `vo` names the recorded line
// (audio/vo-<vo>.mp3). Lines without `vo` are shown but not spoken. dev/audio/takes.mjs builds the recording
// script and takes.json from this file, so the two never drift apart.

export const SPEAKERS = {
    narrator: { name: '', portrait: null },
    maribel: { name: 'Maribel', portrait: 'p_maribel' },
    jory: { name: 'Jory', portrait: 'p_jory' },
    sylvara: { name: 'Sylvara', portrait: 'p_sylvara' },
    maelis: { name: 'Maelis', portrait: 'p_maelis' },
    ignar: { name: 'Ignar', portrait: 'p_ignar' },
    aeris: { name: 'Aeris', portrait: 'p_aeris' },
    quillon: { name: 'Quillon', portrait: 'p_quillon' },
    sahra: { name: 'Sahra', portrait: 'p_sahra' },
    vesper: { name: 'Vesper', portrait: 'p_vesper' },
    hollis: { name: 'Guildmaster Hollis', portrait: null },
    brannoc: { name: 'Brannoc', portrait: null },
    ysolde: { name: 'Archmage Ysolde', portrait: null },
    fennel: { name: 'Fennel', portrait: null },
    cobb: { name: 'Trader Cobb', portrait: null },
    bertha: { name: 'Cook Bertha', portrait: null },
    odo: { name: 'Old Odo', portrait: null },
    pell: { name: 'Pell', portrait: null },
    hero: { name: '', portrait: null },
};

const L = (who, text, vo) => (vo ? { who, text, vo } : { who, text });

export const SCENES = {
    prologue: [
        L('narrator', 'Long ago, seven sages sang the world of Elyndra into colour. Six sang of forest and sea, of flame and sky, of the written word and the shifting sand. The seventh, Vesper, sang of silence.', 'nar-1'),
        L('narrator', 'One autumn the seventh sage stopped singing. Wherever his silence spread, the colour drained out of the world. The people called it the Hush.', 'nar-2'),
        L('narrator', 'In the village of Hearthmere the old bell no longer rings. And on the morning this story begins, someone has come to answer it.', 'nar-3'),
    ],
    maribel_intro: [
        L('maribel', 'Oh! You gave me a start. Come in out of the grey, love. You\'re the one who answered my letter, aren\'t you? Good. We haven\'t much time.', 'mar-1'),
        L('maribel', 'The Hush has reached the Thornwood. The six sages were taken one by one and sealed in their own sanctums. Free them, and they will teach you what they know.', 'mar-2'),
        L('maribel', 'You\'ll not get far alone. The Guild will help you find companions. And come home to rest when you\'re weary. The kettle\'s always on.', 'mar-3'),
        L('narrator', 'Recruit companions at the Guild (the first three join for free), then take the World Gate south and walk north-east to the Thornwood.'),
    ],
    forest_enter: [L('narrator', 'Grey mist hangs between the trees. Even the birdsong sounds far away.')],
    sage_forest: [
        L('sylvara', 'You came. I could feel your footsteps through every root of the Thornwood. Thank you, children of the hearth.', 'syl-1'),
        L('sylvara', 'Take my bloom, and my bow. Wherever you walk, the thorns will step aside for you.', 'syl-2'),
    ],
    after_forest: [
        L('maribel', 'Sylvara is free! I heard the bell hum last night, just a little. The roads east are opening. Saltreach and Emberfall will need you now.', 'mar-4'),
    ],
    sage_tide: [
        L('maelis', 'The bell rings again. I had forgotten how my own voice sounded beneath the waves.', 'mae-1'),
        L('maelis', 'Breathe the tide as I do. Deep water and fierce currents will carry you now, instead of holding you back.', 'mae-2'),
    ],
    sage_ember: [
        L('ignar', 'Ha! Feel that? The forge is warm again. Took you long enough, little sparks.', 'ign-1'),
        L('ignar', 'Here: the fire of the sun in your palm, and my hammer besides. Bring me your blades, and I\'ll teach them to burn past their limits.', 'ign-2'),
    ],
    jory_plans: [
        L('maribel', 'Jory has been up all night over her plans. Something about a sky-skiff to reach the Spire. Do go and see her.', 'mar-5'),
        L('jory', 'A skiff that rides the wind! I just need a heart that never cools, and something that can sing to the sky. A Forge Core and a bell shard, I reckon.', 'jor-1'),
    ],
    skylark_built: [
        L('jory', 'The Skylark is ready! She\'ll ride the wind all the way up to Gale Spire. Sail her from Skyharbor. And bring her back in one piece!', 'jor-2'),
    ],
    sage_sky: [
        L('aeris', 'The wind was caged, and I was caged with it. Now listen to it run!', 'aer-1'),
        L('aeris', 'Step where there is no ground, and the wind will be your floor. Nothing will ever catch you again.', 'aer-2'),
    ],
    after_sky: [
        L('maribel', 'Word came by skiff from the east. Quillhaven\'s books are emptying themselves, and in Sunscar the sand runs upward. Two sages left to free, love.', 'mar-6'),
    ],
    sage_academy: [
        L('quillon', 'Every word I ever wrote was being unwritten. You arrived just before the last page.', 'qui-1'),
        L('quillon', 'Knowledge is a spell in itself. Your spells will hold another rune, and no riddle will bar your way.', 'qui-2'),
    ],
    sage_desert: [
        L('sahra', 'Sand runs one way only, unless you know how to ask it kindly. Thank you, travellers.', 'sah-1'),
        L('sahra', 'Take the hourglass, and my blade. Quicksand will not hold you, and every road home is now a single step.', 'sah-2'),
    ],
    six_sages: [
        L('maribel', 'All six sages are singing again. Can you hear it? The road to Hushspire has opened at the Crossing. Whatever waits there, Hearthmere will be waiting for you.', 'mar-7'),
    ],
    vesper_meet: [
        L('vesper', 'So. The six are singing again, and you have climbed all this way to make me listen.', 'ves-1'),
        L('vesper', 'Do you know what it is to sing for a thousand years and never once be heard? I only wanted quiet. Is that so much to ask?', 'ves-2'),
    ],
    vesper_unsung: [
        L('vesper', 'Then let there be nothing left to hear at all!', 'ves-3'),
        L('narrator', 'But six voices rise, one from every corner of Elyndra. Your wounds close, the fallen stand, and the song goes on.'),
    ],
    ending: [
        L('vesper', 'I can hear it. All of it. Six voices, and yours. Perhaps there is room for a seventh after all.', 'ves-4'),
        L('narrator', 'And so the seventh sage was heard at last. Colour ran back into Elyndra like dawn into a valley, and the bell of Hearthmere rang out across the hills.', 'nar-4'),
        L('maribel', 'Listen to it! Oh, listen to that bell. You did it, all of you. Welcome home.', 'mar-8'),
        L('narrator', 'But far to the north-east, beneath the Starwell crater, something old stirred at the sound of the bell, and opened its eyes.', 'nar-5'),
    ],
    endless_open: [
        L('narrator', 'Beneath the sage\'s chamber the Echo Depths stir awake: floors without end, for those who dare. Return to this sanctum to descend.', 'nar-6'),
    ],
    wiped: [
        L('maribel', 'There now. You\'re home, and you\'re safe. Rest, and try again when you\'re ready. The Hush can wait one more night.', 'mar-9'),
    ],
    starwell_clear: [
        L('narrator', 'The great wyrm of the Starwell falls still, and its stars scatter into the sky. Elyndra is whole. But the Echo Depths still call, for anyone who never wants the song to end.', 'nar-7'),
    ],
};

/** Shopkeepers greet you (spoken once a visit). */
export const GREETINGS = {
    inn: L('maribel', 'Welcome home, love. A warm bed and a hot meal are waiting.', 'mar-inn'),
    guild: L('hollis', 'Looking for strong arms, or a new trade to learn? You\'ve come to the right hall.', 'hol-1'),
    smithy: L('brannoc', 'The steel\'s hot. What\'ll it be?', 'bra-1'),
    arcanum: L('ysolde', 'Mind the floating books. Some of them bite.', 'ysl-1'),
    apothecary: L('fennel', 'Herbs, tonics, and the occasional explosive. Mind your step.', 'fen-1'),
    trading: L('cobb', 'Buy low, sell high, and never trust a gull with your purse.', 'cob-1'),
    kitchen: L('bertha', 'Hungry? Course you are. Pull up a stool, and tell me what you\'ve brought.', 'ber-1'),
    workshop: L('jory', 'Careful! That one\'s still ticking. What can I build for you?', 'jor-3'),
    docks: L('odo', 'The fish are biting today. Mostly.', 'odo-1'),
    farm: L('pell', 'Good soil wants good hands. Come and see how your crops are doing.', 'pel-1'),
    bell: L('maribel', 'The old bell. When the sages sing again, it will ring by itself. That\'s what my grandmother told me.'),
};

/** Villager chatter: [sages freed at least, text]. The latest line that applies is used, then the others in turn. */
export const NPC_LINES = {
    maribel: [[0, 'The Thornwood is north-east of the World Gate. Rest at my inn before you go, and come back when you\'re hurt.'], [1, 'Saltreach is south along the coast road, Emberfall up past the Crossing.'], [3, 'Jory\'s at her workshop. She\'s building something marvellous.'], [4, 'Quillhaven and Sunscar are past Emberfall and along the south coast.'], [6, 'Hushspire is at the heart of the grey waste, past the Crossing.'], [7, 'Bless you all. Hearthmere has never sounded so alive.']],
    jory: [[0, 'I\'m Jory! I build things. Bring me materials and I\'ll make you charms, tools, and farm upgrades.'], [2, 'If you ever find a Forge Core and a bell shard, bring them to me. I have a plan.'], [4, 'The Skylark flies like a dream, doesn\'t she?'], [7, 'Next I want to build something that reaches the stars. Literally.']],
    pell: [[0, 'Plant seeds, water them every morning, and harvest when they\'re ripe. The days pass when you sleep or travel.'], [2, 'Fertilizer makes a crop grow faster and give more. Jory can make it from bark and slime.'], [5, 'Have you tried Moonmelons? They take an age, but they sell for a fortune.']],
    odo: [[0, 'Cast your line from the end of the pier, then reel when the fish fights. Stop when the line goes red, or it snaps.'], [1, 'Better rods and bait bring up rarer fish. Every town has its own waters.'], [4, 'They say a Golden Carp lives in this very pond. I\'ve seen it twice in forty years.']],
    tamsin: [[0, 'The colours are fading on the Thornwood side. Mum says not to look at the grey for too long.'], [1, 'The flowers by the well came back! Did you do that?'], [6, 'I want to be an adventurer like you when I grow up.']],
    garrick: [[0, 'Keep your blade sharp. Brannoc at the Smithy can forge weapons stronger with ore.'], [2, 'Monsters that touch you first get a free swing. Charge them first if you can.'], [4, 'Every class you train keeps its passives forever. A thief who learned to be a knight still has a knight\'s grit.']],
    wren: [[0, 'Cobb at the Trading Post says grain is cheap here and dear in Emberfall. I don\'t know what that means.'], [3, 'Did you know ink pots are cheap in Quillhaven? Cobb told me. He tells me everything.']],
    hilde: [[0, 'The Arcanum sells glyphs. Inscribe them into a spell and it changes: stronger, wider, even a different element.'], [2, 'Soak a monster with water, then hit it with lightning. You\'ll see.'], [5, 'Chained spells of one element resonate. Five in a row and the air hums.']],
};

/** Lore pages, found on shelves, in chests and in the Bell Tower. The Chronicle counts them. */
export const LORE = [
    ['The Seven', 'Before the sages, Elyndra was grey and soundless. Then seven voices rose from the Starwell, and where they sang, colour came.'],
    ['Sylvara', 'The forest sage was the youngest of the six. They say she taught the first seed to listen to the rain.'],
    ['Maelis', 'Maelis sang the tides into rhythm. Her choir sank with its temple, and she went down with them gladly.'],
    ['Ignar', 'Ignar the smith struck the first sword from a falling star. He laughed so loudly the mountain caught fire.'],
    ['Aeris', 'Aeris never stood still. Even the wind had to run to keep up.'],
    ['Quillon', 'Quillon wrote down every song the sages sang, so that none would be lost. Every song but one.'],
    ['Sahra', 'Sahra turned the hourglass of the world so that day followed night. Without her, the sun would stand still.'],
    ['Vesper', 'The seventh sage sang the quiet between notes, the rest that gives music its shape. No one wrote his song down.'],
    ['The Hush', 'The Hush does not destroy. It forgets. What it touches is still there, but no one remembers its colour or its name.'],
    ['Echoes', 'When the Hush takes a creature, an echo remains: grey and hollow, singing a song it cannot hear.'],
    ['Reactions', 'A soaked foe conducts lightning. A frozen one shatters. A burning one spreads its flames on the wind. Elements remember each other.'],
    ['Glyphs', 'A glyph is a written word placed inside a spoken one. The Arcanum guards the art: Amplify, Spread, Echo, Siphon and their cousins.'],
    ['The Starwell', 'Where the sages first rose there is a crater full of stars. Something sleeps beneath it, older than song.'],
    ['Hearthmere\'s Bell', 'The bell was cast from the six sages\' gifts. It rings only when all six are singing.'],
    ['Classes', 'A fighter who learns the knight\'s shield keeps the knight\'s grit forever. Masters of two crafts may learn a third that joins them.'],
    ['The Sagecaller', 'It is said that one who has been taught by all six sages may carry their song at once.'],
];
