// Corwen and the four who walk with him: stats, skills, what they like, and the kindnesses he can do for them.

/** Corwen's numbers are a function of his level, which only ever goes down. */
export function corwenStats(level) {
    const L = Math.max(0, level);
    return {
        maxHp: Math.round(90 + 7.5 * L),
        maxMp: Math.round(24 + 2.1 * L),
        atk: Math.round(9 + 0.35 * L),
        def: Math.round(8 + 0.5 * L),
        mag: Math.round(14 + 1.25 * L),
        mdef: Math.round(10 + 0.7 * L),
        spd: Math.round(10 + 0.18 * L),
    };
}

/**
 * The companions grow as Corwen fades. Base stats are at chapter 0; each chapter after they join multiplies the
 * core stats by GROWTH (their own level is shown as 5 + 6 × chapters walked, purely for the reverse-RPG joke).
 */
export const GROWTH = 0.16;

export const COMPANIONS = {
    pell: {
        name: 'Pell Ashby', short: 'Pell', age: 19, role: 'Squire', weapon: 'blade', color: '#e8b04a',
        base: { maxHp: 230, maxMp: 40, atk: 30, def: 22, mag: 10, mdef: 14, spd: 12 },
        skills: ['cleave', 'twinstrike', 'rally'], relicSkills: ['dawnguard', 'sunder'], relic: 'aegis',
        romance: false,
        likes: { loved: ['whetstone', 'honeycake'], liked: ['feather', 'oldmap', 'carvedfox'] },
        bio: 'Squire to Dame Orla Ashby, who was also his mother. She died at the Hollow King\'s door, shielding the wizard. Pell came to the Citadel to bring her home and found only Corwen.',
        art: 'nineteen year old squire with messy sandy hair, freckles, earnest stubborn face, dented steel breastplate over a mustard-yellow tabard with a sun emblem, a longsword',
    },
    marisol: {
        name: 'Marisol Quell', short: 'Marisol', age: 47, role: 'Harpooner', weapon: 'spear', color: '#4fb6c9',
        base: { maxHp: 250, maxMp: 60, atk: 27, def: 18, mag: 24, mdef: 20, spd: 11 },
        skills: ['harpoon', 'brine', 'mendnets'], relicSkills: ['calldeep', 'shoals'], relic: 'conch',
        romance: true,
        likes: { loved: ['seaglass', 'pipe'], liked: ['honeycake', 'pressedflower', 'shell'] },
        bio: 'A Saltmere harpooner, widowed, wry, and three years stuck upriver since the war froze the locks. She has not looked straight at the sea since it took her husband, and she is walking home to it anyway.',
        art: 'weathered warm-hearted fisherwoman in her late forties, sun-browned skin, silver-streaked black hair in a thick braid, laugh lines, oiled teal sea coat, a long iron harpoon',
    },
    ilo: {
        name: 'Brother Ilo Farrow', short: 'Ilo', age: 54, role: 'Monk', weapon: 'staff', color: '#d6c08a',
        base: { maxHp: 210, maxMp: 80, atk: 20, def: 18, mag: 30, mdef: 28, spd: 9 },
        skills: ['cudgel', 'balm', 'psalm', 'kindlylight'], relicSkills: ['mercies'], relic: 'lantern',
        romance: true,
        likes: { loved: ['pressedflower', 'starchart'], liked: ['honeycake', 'shell', 'oldmap'] },
        bio: 'The last brother of the drowned Abbey of St. Wend. He still says every prayer at every hour. He just no longer believes anyone is listening, and he is too kind to stop on their account.',
        art: 'gentle broad-shouldered monk in his fifties, dark brown skin, close-cropped grey beard, tired kind eyes, patched oatmeal-coloured habit with a rope belt, a plain wooden walking staff',
    },
    kestrel: {
        name: 'Kestrel Vane', short: 'Kestrel', age: 36, role: 'Huntress', weapon: 'bow', color: '#a77bd6',
        base: { maxHp: 200, maxMp: 50, atk: 33, def: 15, mag: 16, mdef: 16, spd: 16 },
        skills: ['twinshot', 'hamstring', 'shadowshot', 'smoke'], relicSkills: ['unbound'], relic: 'ring',
        romance: true,
        likes: { loved: ['carvedfox', 'feather'], liked: ['whetstone', 'seaglass', 'pipe'] },
        bio: 'The Hollow King\'s Hound, taken from her village as a child and raised in his court. The oath-brand on her wrist orders her to kill the wizard who killed her master. It burns every day she does not.',
        art: 'lean sharp-featured huntress in her thirties, pale skin, cropped dark auburn hair, a scar across one eyebrow, dark plum leather hunting coat, a glowing violet oath-brand on her wrist, a recurve bow',
    },
};
export const COMPANION_ORDER = ['pell', 'marisol', 'ilo', 'kestrel'];

export const CORWEN = {
    name: 'Corwen Hale', short: 'Corwen', age: 61, role: 'Archmage', weapon: 'staff', color: '#9fb8ff',
    art: 'tired kind old wizard of sixty, long silver beard and hair tied back, deep laugh lines, faded midnight-blue robes with frayed silver star embroidery, travelling cloak, a tall pale wooden staff',
};

/** Bond levels: hearts at these bond points. */
export const BOND_HEARTS = [0, 20, 45, 75, 110, 150];
export const heartsFor = (b) => BOND_HEARTS.filter((t) => b >= t).length - 1;

/** Trinkets found on the road and given at camp. */
export const TRINKETS = {
    honeycake: { name: 'Honey Cake', text: 'Sticky, slightly squashed, from an Emberwick oven.' },
    feather: { name: 'Kestrel Feather', text: 'Barred brown and cream, light as a held breath.' },
    oldmap: { name: 'Old Road Map', text: 'The kingdom before the war, every village still named.' },
    whetstone: { name: 'River Whetstone', text: 'Smooth grey stone, perfect for a blade.' },
    seaglass: { name: 'Sea Glass', text: 'Green, frosted, worn round by a hundred tides.' },
    pressedflower: { name: 'Pressed Heartsease', text: 'A purple pansy, kept flat in a book.' },
    shell: { name: 'Whorl Shell', text: 'Hold it to your ear: still the sea.' },
    starchart: { name: 'Star Chart', text: 'Wennick\'s hand, the winter sky of forty years ago.' },
    pipe: { name: 'Clay Pipe', text: 'An old sailor\'s pipe, the stem bitten flat.' },
    carvedfox: { name: 'Carved Fox', text: 'A child\'s toy whittled from pale wood.' },
};

/**
 * Kindnesses: a spell Corwen still knows, spent on one companion at camp. Each happens once. When the spell is
 * gone, so is the kindness — the camp shows it crossed out, which is the point.
 */
export const KINDNESS = {
    pell: {
        kindle: ['You light the campfire with a snap of your fingers. Pell grins in spite of himself.', 'Pell: Mum used to do that with a flint and a lot of swearing. Yours is quieter.'],
        mend: ['You see him favouring his left hand and heal the blistered palm without asking.', 'Pell: ...Thanks. Don\'t tell anyone I let you.'],
        stonewake: ['You raise a flat stone table from the earth so he can oil his sword properly.', 'Pell: That\'s... actually really useful. Can you make it a bit higher? No — perfect.'],
        quicken: ['He bets you he can beat you to the far tree. You cheat. He knows.', 'Pell: You cheated! You absolutely cheated! ...Do it again, I want to see how.'],
    },
    marisol: {
        rime: ['You chill her flask of river ale until the tin frosts over.', 'Marisol: Oh, you are a dangerous man to have around. Again tomorrow, yes?'],
        undertow: ['You call a little fountain from the stream and make it dance the way the harbour used to.', 'Marisol: Don\'t. ...No, don\'t stop. Tobin would have loved this. He was always a child about the sea.'],
        kindle: ['You dry her soaked coat with a warm wind of fire, slow enough not to scorch it.', 'Marisol: Forty years of wet sleeves and I meet you now. Unfair.'],
        sanctuary: ['She can\'t sleep. You hold a soft ring of light over her bedroll until she does.', 'Marisol (half asleep): ...like a lighthouse...'],
    },
    ilo: {
        dawnspear: ['Before dawn you make the sun rise early, just a little, so his matins are lit.', 'Ilo: You know that\'s not how prayer works. ...It\'s very beautiful, though. Thank you.'],
        mend: ['You ease the old ache in his knees. He sits down without the usual sigh.', 'Ilo: Fifty-four years, and I\'d forgotten sitting could be quiet.'],
        stonewake: ['You raise a little cairn for his drowned brothers, one stone for each name he says.', 'Ilo: Twenty-two. ...Twenty-three. I forgot Brother Amos. He\'d have laughed at that.'],
        whitesilence: ['The fen is loud with frogs. You lay a hush of snow over it so he can hear himself pray.', 'Ilo: Oh. Oh, that\'s what silence sounds like. I\'d made a habit of the noise.'],
    },
    kestrel: {
        nightglass: ['You make her a dagger of black glass, balanced exactly the way her old one was.', 'Kestrel: You noticed how I hold it. ...No one notices things about me unless they mean to kill me.'],
        thunderhand: ['A storm rolls in. You split it gently so it rains on either side of her tent.', 'Kestrel: Show-off. ...Thank you.'],
        veil: ['She wakes from the nightmare swinging. You catch her blade in a veil of light, and sit up with her.', 'Kestrel: I dreamt I obeyed. I dreamt I did it. ...Don\'t go back to sleep yet.'],
        quicken: ['You race her through the trees. She wins, fair, without your help. She is very pleased.', 'Kestrel: I could always outrun anything. I just never had anywhere to run to.'],
    },
};

/** Talk lines between hearts (chats), by companion. Bond scenes at each heart are in scenes.js. */
export const CHATS = {
    pell: [
        'Pell: Mum said a squire\'s first job is to be useful and his second is to be quiet. I\'m bad at the second one.',
        'Pell: Do you think the people in Emberwick will remember us? Not you — us. Me.',
        'Pell: I\'ve been practising the low guard. Mum always said I dropped my elbow. I still drop my elbow.',
        'Pell: When this is done I\'m going to learn to cook something. Anything. One thing.',
        'Pell: You talk to her too, don\'t you? At night. I can hear you. ...It\'s all right. So do I.',
        'Pell: If you get all the way to zero... will you still be you? You\'d better be. I\'m not training a new wizard.',
    ],
    marisol: [
        'Marisol: Saltmere has the worst fish stew on the coast. You\'ll love it. Everyone does. It\'s a mystery.',
        'Marisol: Tobin used to sing the shanties wrong on purpose to make me furious. Forty years later I still sing them wrong.',
        'Marisol: You keep looking south like the sea\'s going to run off before we get there. It won\'t. It\'s very patient. It\'s the worst.',
        'Marisol: When I was a girl I swore I\'d leave Saltmere and never come back. Now look at me. Walking.',
        'Marisol: You\'re allowed to be scared of the sea, you know. I am. I just like it anyway.',
        'Marisol: I\'ve decided you\'re going to like gulls. You\'re going to hate them at first. Then you\'re going to like them.',
    ],
    ilo: [
        'Ilo: I still keep the hours. Matins, lauds, prime. It\'s like setting a table for guests who stopped coming.',
        'Ilo: Brother Amos used to say God was a very good listener and a very bad correspondent.',
        'Ilo: You don\'t need to apologise for the lantern. Well. You need to a little. But not much.',
        'Ilo: Have you ever noticed that a kindness takes exactly as long as an unkindness? We just choose.',
        'Ilo: I think I would like to keep bees. Bees don\'t ask what you believe.',
        'Ilo: When you lose a thing, Corwen, the space it leaves is not empty. Other things live there. Smaller, softer ones.',
    ],
    kestrel: [
        'Kestrel: I could still do it, you know. The brand says now. I just... don\'t.',
        'Kestrel: The court taught me eleven ways to kill a man and none to say thank you. I\'m working on it.',
        'Kestrel: You snore. Very loudly. For an archmage.',
        'Kestrel: I don\'t remember my mother\'s face. Just her hands. Flour on them.',
        'Kestrel: When you\'re weak enough that anyone could kill you, I\'ll make sure no one does. That\'s all. Go to sleep.',
        'Kestrel: You keep asking what I want. Nobody asked me that before. I need more time to think of an answer.',
    ],
};
