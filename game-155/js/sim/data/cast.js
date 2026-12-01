// The cast: 42 souls who step through the portal, in portrait-sheet order (sheet = floor(i / 6), cell = i % 6).
//
// Every soul has a TRUTH (what the Mark, the satchel, the spoken name and the stated purpose would reveal) and a
// WRIT (what the paper they hand over claims). Where they differ the soul is lying (`lie`), and every lie comes
// with a `tell`: a glimpse in the greeting that points at the question which exposes it. A `tell` on a soul with
// no lie is a red herring. Nothing is random: the day decides who comes and in what company.
//
//   id, name, species, group (kind: mortal|construct|undead|fae|beast|spirit|giant|demon), role, origin,
//   item [name, cat], coin (carries an obol), hello (said on arrival), why (answer to "why have you come?"),
//   lie { field: writValue } for fields name | role | origin | item, tell { hint, text } (hint = question).
//
// `art` is the portrait prompt: it is also in dev/art/prompts.json, which is what generated the sheets.

export const ORIGINS = {
    'Ashfields': 'Ember',
    'Frostmarch': 'Frost',
    'Verdance': 'Verdant',
    'Gloaming': 'Umbral',
    'Gilt Coast': 'Gilded',
    'Cogworks': 'Static',
};
export const MARKS = Object.values(ORIGINS);
export const markOf = (origin) => ORIGINS[origin];

export const ROLE_BUCKET = {
    soldier: 'vanguard', hunter: 'vanguard', miner: 'vanguard', smith: 'vanguard',
    healer: 'healer', priest: 'healer', cook: 'healer', farmer: 'healer',
    mage: 'caster', scholar: 'caster', bard: 'caster', scribe: 'caster',
    thief: 'rogue', sailor: 'rogue', merchant: 'rogue', noble: 'rogue',
};

const I = (n, cat) => ({ n, cat });

const RAW = [
    // ---- sheet 1
    { id: 'tobbin', name: 'Tobbin Reedle', species: 'Human', group: 'mortal', role: 'farmer', origin: 'Verdance', item: I('Sack of turnips', 'food'), coin: true,
      hello: 'Oh! Is this the right queue? I only came up from the field to find my hat.', why: 'I grow turnips. Good ones. Somebody ought to grow something where I am going.' },
    { id: 'anselm', name: 'Sister Anselm', species: 'Human', group: 'mortal', role: 'priest', origin: 'Frostmarch', item: I('Dagger', 'weapon'), coin: true,
      lie: { item: I('Prayer book', 'book') }, tell: { hint: 'satchel', text: 'She keeps one hand clamped over her satchel, and the book she shows you is very thin.' },
      hello: 'Peace upon this room. I have only my prayers to declare.', why: 'I tend the grieving. I always have.' },
    { id: 'halvard', name: 'Captain Halvard Stormrude', species: 'Human', group: 'mortal', role: 'soldier', origin: 'Frostmarch', item: I('Longsword', 'weapon'), coin: true,
      hello: 'Captain Stormrude, reporting. Where do I hang the sword? Everyone asks that. Nobody likes the answer.', why: 'Orders. I follow orders. Give me some.' },
    { id: 'grusk', name: 'Grusk Ironbelly', species: 'Dwarf', group: 'mortal', role: 'smith', origin: 'Ashfields', item: I('Smithing hammer', 'tool'), coin: true,
      hello: 'Hrmph. Cold in here. Where is the forge? There is always a forge.', why: 'Mend what is broken. Break what needs mending. Same craft.' },
    { id: 'pellam', name: 'Pellam the Quick', species: 'Goblin', group: 'mortal', role: 'thief', origin: 'Gloaming', item: I('Lockpicks', 'tool'), coin: false,
      lie: { role: 'farmer' }, tell: { hint: 'purpose', text: 'His eyes slide across your desk drawer, then the ink, then the candlestick.' },
      hello: 'A humble farmhand, that is me! Nothing to see, nothing to count, nothing to miss.', why: 'Oh, you know. Looking around. For opportunities. Crops. I meant crops.' },
    { id: 'vexa', name: 'Vexa-9', species: 'Cybernetic robot', group: 'construct', role: 'scribe', origin: 'Cogworks', item: I('Ink and stylus', 'tool'), coin: false,
      hello: 'Greeting protocol: hello. I am experiencing an unfamiliar sensation. Is this what you call "nerves"?', why: 'I record things. Someone must record that I was here.' },
    // ---- sheet 2
    { id: 'eldrael', name: 'Prince Eldrael', species: 'Undead elven prince', group: 'undead', role: 'noble', origin: 'Gloaming', item: I('Signet ring', 'relic'), coin: true,
      hello: 'I am told this is the antechamber. I have not been in an antechamber for some centuries.', why: 'My court sleeps. I would see it woken, if it is not too much trouble.' },
    { id: 'marguerite', name: 'Marguerite Bloom', species: 'Human', group: 'mortal', role: 'healer', origin: 'Verdance', item: I('Bundle of herbs', 'herb'), coin: true,
      hello: 'There you are. You look tired. Has anyone told you that you look tired?', why: 'People hurt. I mend them. I would like to go on doing it.' },
    { id: 'kessra', name: 'Kessra Dragonblood', species: 'Dragonkin', group: 'beast', role: 'soldier', origin: 'Ashfields', item: I('Barbed spear', 'weapon'), coin: true,
      lie: { origin: 'Frostmarch' }, tell: { hint: 'mark', text: 'Her Writ is stamped Frostmarch, yet her scales are warm as a hearth and ash drifts off her shoulders.' },
      hello: 'Dragonkin do not queue. But I will queue, since it is you asking.', why: 'A guard is a guard. I will stand wherever the line needs a wall.' },
    { id: 'orrin', name: 'Orrin Lutewhistle', species: 'Satyr bard', group: 'fae', role: 'bard', origin: 'Verdance', item: I('Lute', 'music'), coin: true,
      lie: { origin: 'Gloaming' }, tell: { hint: 'mark', text: 'He swears he is a Gloaming man, but there is soot on his cuffs and a smell of woodsmoke.' },
      hello: 'A song for the keeper of the door! Do you take requests? Do you take bribes?', why: 'I trade in songs. Heartbreak, mostly. It sells.' },
    { id: 'tamsin', name: 'Ember-Tamsin', species: 'Flame spirit', group: 'spirit', role: 'mage', origin: 'Ashfields', item: I('Lantern of living flame', 'fire'), coin: false,
      hello: 'Do not touch the lantern! I mean it kindly. It bites.', why: 'To light the dark places. Someone has to. It is mostly dark places.' },
    { id: 'moss', name: 'Old Moss', species: 'Treant elder', group: 'fae', role: 'farmer', origin: 'Verdance', item: I('Acorn', 'food'), coin: true,
      hello: 'Hhhhhhello, small one. I have been walking since your grandmother was a seed.', why: 'To plant. There is always more ground than trees.' },
    // ---- sheet 3
    { id: 'zyrkata', name: 'Zyr-Kata', species: 'Cybernetic mercenary', group: 'construct', role: 'soldier', origin: 'Cogworks', item: I('Plasma blade', 'weapon'), coin: false,
      hello: 'Target acquired. Correction: not a target. Habit.', why: 'Contract work. Pays in whatever you have.' },
    { id: 'oriel', name: 'Lady Oriel Vance', species: 'Human', group: 'mortal', role: 'noble', origin: 'Gilt Coast', item: I('Perfumed fan', 'charm'), coin: true,
      lie: { name: 'Lady Oriel Vaunt' }, tell: { hint: 'name', text: 'The Writ is signed with a flourish. She flinches when you read the name aloud.' },
      hello: 'I do not wait. I am not used to waiting. How long is this going to take?', why: 'My family has always had a seat at the table. I am here for the chair.' },
    { id: 'garrick', name: 'Bonehand Garrick', species: 'Undead pirate', group: 'undead', role: 'sailor', origin: 'Gilt Coast', item: I('Cutlass', 'weapon'), coin: true,
      hello: 'Yarr! Ahem. Pardon. Old habit. Is this port?', why: 'The sea gave me up. I would like a shore to be given up to.' },
    { id: 'whisper', name: 'Whisper-of-Lanterns', species: 'Will-o-wisp', group: 'spirit', role: 'scholar', origin: 'Gloaming', item: I('Glowing wisp-lantern', 'fire'), coin: false,
      hello: '...hello? I am here. I think I am here. I am quite a small light.', why: 'To read. Everything. The slow way. I have had a long time.' },
    { id: 'cael', name: 'Brother Cael', species: 'Human', group: 'mortal', role: 'priest', origin: 'Frostmarch', item: I('Incense censer', 'fire'), coin: true,
      hello: 'May I? The smoke is only sweet cedar. It calms the frightened.', why: 'To sit with the afraid. I am quite good at sitting.' },
    { id: 'nimbus', name: 'Nimbus Quillfeather', species: 'Owl-folk', group: 'beast', role: 'scholar', origin: 'Frostmarch', item: I('Scroll case', 'book'), coin: true,
      tell: { hint: 'satchel', text: 'He fusses with the buckle of his scroll case and will not stop blinking.' },
      hello: 'Whoo is next? Ah. Me. Quite so. Do check my papers. Twice. I enjoy it.', why: 'To read what has not been read. To correct what has been misread.' },
    // ---- sheet 4
    { id: 'ilsabet', name: 'Doctor Ilsabet Crane', species: 'Plague doctor', group: 'mortal', role: 'healer', origin: 'Gloaming', item: I('Herb pouch', 'herb'), coin: true,
      hello: 'The mask is for the smell, not for show. The smell was considerable.', why: 'There is always a fever somewhere. I would like to be near it.' },
    { id: 'thrum', name: 'Thrum', species: 'Mountain giant', group: 'giant', role: 'miner', origin: 'Ashfields', item: I('Pickaxe', 'tool'), coin: true,
      hello: 'Mind your head. I mean, mind MY head. Ducked it. Twice.', why: 'I dig. There are things worth finding down there. There are things worth keeping down there too.' },
    { id: 'seraphine', name: 'Seraphine of Brass', species: 'Clockwork dancer', group: 'construct', role: 'bard', origin: 'Cogworks', item: I('Music box', 'music'), coin: false,
      hello: 'Tick, tick, tick. I will not dance unless asked. Do you wish me to dance?', why: 'To perform. I have one dance. I do it well.' },
    { id: 'fenwick', name: 'Fenwick Pocketwhistle', species: 'Halfling', group: 'mortal', role: 'cook', origin: 'Verdance', item: I('Soup pot', 'food'), coin: true,
      hello: 'Is there a kitchen? I can smell that there is no kitchen. I will build one.', why: 'To feed people. Fed people are kind people. Mostly.' },
    { id: 'maw', name: 'Maw', species: 'Shadow wraith', group: 'spirit', role: 'thief', origin: 'Gloaming', item: I('Black pearl', 'relic'), coin: false,
      lie: { role: 'scribe' }, tell: { hint: 'purpose', text: 'Your candle gutters when it leans in, and three of your quills are no longer on the desk.' },
      hello: 'Such a lovely desk. Such lovely drawers. I am only a scribe, come to write things down.', why: 'I... take notes. On valuables. Mostly.' },
    { id: 'isolde', name: 'Queen Isolde of Moths', species: 'Fae queen', group: 'fae', role: 'noble', origin: 'Verdance', item: I('Moth-silk charm', 'charm'), coin: true,
      hello: 'Do not curtsey. I am cold, and tired, and a long way from my hive.', why: 'My court has dispersed. I wish to gather it again, softly.' },
    // ---- sheet 5
    { id: 'rustjaw', name: 'Rustjaw', species: 'Orc', group: 'mortal', role: 'hunter', origin: 'Ashfields', item: I('Hunting bow', 'weapon'), coin: true,
      hello: 'Orc. Hunter. Not hunting you. Very important to say that first.', why: 'To keep the wolves from the door. Any door.' },
    { id: 'quill', name: 'Madam Quill', species: 'Vampire merchant', group: 'undead', role: 'merchant', origin: 'Gilt Coast', item: I('Ledger of debts', 'book'), coin: true,
      lie: { item: I('Tea and biscuits', 'food') }, tell: { hint: 'satchel', text: 'The biscuit tin she shows you rattles like a tin full of keys, and she smiles with her mouth closed.' },
      hello: 'Charmed. Truly. Is there a charge for the crossing? There is always a charge.', why: 'Commerce. Everything has a price, and a rate of exchange.' },
    { id: 'sunder', name: 'Ser Sunder', species: 'Human knight', group: 'mortal', role: 'soldier', origin: 'Frostmarch', item: I('Shield and sword', 'weapon'), coin: true,
      hello: 'I have not lowered this visor in a hundred years. May I?', why: 'My last duty was unfinished. I would like to finish it.' },
    { id: 'pip', name: 'Pip Thistlewick', species: 'Pixie', group: 'fae', role: 'thief', origin: 'Verdance', item: I('Jar of stardust', 'charm'), coin: false,
      lie: { role: 'bard' }, tell: { hint: 'purpose', text: 'A button off your coat is quietly missing, and she is humming too innocently.' },
      hello: 'I am a singer. A singer! Do not look in my pockets. They are full of music.', why: 'I... borrow. Tunes. Also other things. Mostly shiny ones.' },
    { id: 'null', name: 'Archivist Null', species: 'Robot archivist', group: 'construct', role: 'scholar', origin: 'Cogworks', item: I('Stack of tomes', 'book'), coin: false,
      hello: 'Query: are you the Registry? No? Query: is there a Registry? I have forms.', why: 'To catalogue. The shelves above are empty. I intend to fill them.' },
    { id: 'hesper', name: 'Mother Hesper', species: 'Swamp witch', group: 'mortal', role: 'mage', origin: 'Gloaming', item: I('Bone charms', 'charm'), coin: true,
      hello: 'Do not pity me, child. I have buried six husbands and one of them deserved it.', why: 'To make a few small things better. Poultices. Curses. Mostly poultices.' },
    // ---- sheet 6
    { id: 'tidus', name: 'Tidus Brine', species: 'Merfolk sailor', group: 'beast', role: 'sailor', origin: 'Gilt Coast', item: I('Trident', 'weapon'), coin: true,
      hello: 'Dry land. I never could stand it. But no more drowning, eh? That was nice.', why: 'To sail. There must be water somewhere. There is always water.' },
    { id: 'jack', name: 'Jack Hollow', species: 'Scarecrow', group: 'fae', role: 'farmer', origin: 'Ashfields', item: I('Rusty scythe', 'weapon'), coin: false,
      hello: 'Do not mind the crows. They follow me out of habit. I stopped scaring them years ago.', why: 'To tend what grows. I stood guard over a field a very long time.' },
    { id: 'yara', name: 'Yara the Frost-Singer', species: 'Ice elf bard', group: 'fae', role: 'bard', origin: 'Frostmarch', item: I('Silver harp', 'music'), coin: true,
      hello: 'Shall I sing the hush or the howl? Both are true.', why: 'To sing the quiet places warm.' },
    { id: 'gorbo', name: 'Gorbo Gnashtooth', species: 'Ogre', group: 'mortal', role: 'cook', origin: 'Gloaming', item: I('Soup ladle', 'food'), coin: true,
      hello: 'Gorbo is hungry. Gorbo is not going to eat YOU. Gorbo has a ladle and manners.', why: 'To cook. Stew is peace. Peace is stew.' },
    { id: 'cogsworth', name: 'Cogsworth-Eleven', species: 'Robot butler', group: 'construct', role: 'merchant', origin: 'Cogworks', item: I('Silver tea tray', 'tool'), coin: false,
      lie: { origin: 'Gilt Coast' }, tell: { hint: 'mark', text: 'The Writ claims the Gilt Coast. His mustache is painted on slightly crooked, and one of his gears is stamped with a cog.' },
      hello: 'Tea, sir? Madam? I have been programmed to ask. I have not been programmed to stop.', why: 'To serve. Whatever is served. Whoever it is served to.' },
    { id: 'hollow', name: 'The Hollow Knight', species: 'Haunted armour', group: 'undead', role: 'soldier', origin: 'Gloaming', item: I('Rusted greatsword', 'weapon'), coin: false,
      hello: '...', why: 'To stand. To stand guard. To be stood beside.' },
    // ---- sheet 7
    { id: 'wren', name: 'Wren Falcon', species: 'Human huntress', group: 'mortal', role: 'hunter', origin: 'Verdance', item: I('Longbow', 'weapon'), coin: true,
      hello: 'Do not mistake the bow for a threat. I am a careful shot, not a cruel one.', why: 'To feed my people. The forests are always hungry.' },
    { id: 'azrakh', name: 'Azrakh', species: 'Demon lawyer', group: 'demon', role: 'merchant', origin: 'Ashfields', item: I('Contract scroll', 'book'), coin: true,
      lie: { name: 'Mr. A. Smith' }, tell: { hint: 'name', text: 'He will not say his given name. The pen behind his ear is singed.' },
      hello: 'Oh, I am sure the paperwork is all in order. Is there a clause for me?', why: 'To broker. There are always parties. There is always an angle.' },
    { id: 'lumen', name: 'Lumen', species: 'Angelic healer', group: 'spirit', role: 'healer', origin: 'Gilt Coast', item: I('White feather', 'charm'), coin: true,
      hello: 'Be at ease. I mean you no harm. I mean nobody any harm. It is a rule I keep.', why: 'To heal what can be healed. The rest I sit with.' },
    { id: 'hex', name: 'Doctor Hex-3', species: 'Cyborg surgeon', group: 'construct', role: 'healer', origin: 'Cogworks', item: I('Plasma scalpel', 'weapon'), coin: false,
      lie: { item: I('Medical kit', 'tool') }, tell: { hint: 'satchel', text: 'The kit hums faintly, and a thin blue light leaks from the seam.' },
      hello: 'Diagnosis: nervous. Prognosis: unstable. Treatment: tea, if anyone has the capacity.', why: 'To make people well again. It is the part of me that stayed human.' },
    { id: 'bess', name: 'Old Bess', species: 'Human', group: 'mortal', role: 'cook', origin: 'Frostmarch', item: I('Knitting needles', 'tool'), coin: true,
      hello: 'Do not mind the cat. He follows me. I did not ask him to. Sit, sit, you look peaky.', why: 'To knit. To feed folk. To remind the young to put a scarf on.' },
    { id: 'mirewife', name: 'Mother Mire', species: 'Swamp troll', group: 'mortal', role: 'healer', origin: 'Gloaming', item: I('Basket of reeds', 'food'), coin: true,
      tell: { hint: 'mark', text: 'Her shawl is damp and she smells of the bog, but so does everyone from the Gloaming.' },
      hello: 'I carry only reeds, dear. Reeds and old complaints.', why: 'To keep the sick warm. A troll has a warm belly, and a long memory.' },
];

export const CAST = RAW.map((c, i) => ({
    ...c,
    index: i, sheet: Math.floor(i / 6), cell: i % 6,
    mark: markOf(c.origin),
    bucket: ROLE_BUCKET[c.role],
}));
export const BY_ID = Object.fromEntries(CAST.map((c) => [c.id, c]));
export const TRUTH = (c) => ({ name: c.name, role: c.role, origin: c.origin, item: c.item });
export const WRIT = (c) => ({
    name: c.lie?.name ?? c.name, role: c.lie?.role ?? c.role, origin: c.lie?.origin ?? c.origin,
    item: c.lie?.item ?? c.item, species: c.species, group: c.group,
});
