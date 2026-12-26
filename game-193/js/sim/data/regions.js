// Seven lands, read left to right along the scroll. lvl: foe level at the first stop; each stop adds a little.
export const REGIONS = [
    { id: 1, name: 'Reedwater Fields', bg: '1', lvl: 1, foes: ['kappa', 'kasa', 'wisp', 'jackalope'], elite: 'domovoi', boss: 'nian', mats: ['grain', 'timber'], at: [9, 58],
        say: 'Reedwater Fields. The water is low, the reeds are whispering, and something with a dish on its head has been stealing cucumbers.' },
    { id: 2, name: 'Thornwhisper Wood', bg: '2', lvl: 7, foes: ['duende', 'tsuchigumo', 'cusith', 'kitsunebi'], elite: 'tikbalang', boss: 'leshy', mats: ['timber', 'herb'], at: [24, 34],
        say: 'Thornwhisper Wood, where every path comes back to the same tree. Be polite to the trees. One of them is in charge.' },
    { id: 3, name: 'The Salt Coast', bg: '3', lvl: 13, foes: ['kelpie', 'draugr', 'karkinos', 'ahuizotl'], elite: 'siren', boss: 'umibozu', mats: ['ore', 'grain'], at: [38, 64],
        say: 'The Salt Coast. The sea here has a face, and it would like to borrow a barrel.' },
    { id: 4, name: 'The Ember Desert', bg: '4', lvl: 19, foes: ['ghoul', 'manticore', 'scorpionman', 'salamander'], elite: 'sphinx', boss: 'ifrit', mats: ['ore', 'herb'], at: [53, 42],
        say: 'The Ember Desert, made of glass and old arguments. Drink before you are thirsty.' },
    { id: 5, name: 'The High Snow', bg: '5', lvl: 25, foes: ['yeti', 'yukionna', 'krampus', 'strix'], elite: 'griffin', boss: 'fenrir', mats: ['timber', 'ore'], at: [67, 30],
        say: 'The High Snow. Up here even the wind has a name, and it has forgotten how to say it kindly.' },
    { id: 6, name: 'The Lantern Deep', bg: '6', lvl: 31, foes: ['jiangshi', 'camazotz', 'banshee', 'gargoyle'], elite: 'dullahan', boss: 'orochi', mats: ['herb', 'grain'], at: [80, 62],
        say: 'The Lantern Deep. A city under the city, where the dead keep shop, and a thing with eight heads keeps the peace.' },
    { id: 7, name: 'The Blank', bg: '7', lvl: 37, foes: ['doll', 'moth', 'unfinished'], elite: 'crane', boss: 'void1', mats: ['ore', 'herb'], at: [92, 48],
        say: 'The Blank. No paint, no sound, no ground unless you draw it. Stay close together.' },
];
export const NODE = {
    fight: { name: 'Battle', icon: 'swords' }, elite: { name: 'Strong foe', icon: 'mask' }, boss: { name: 'Lord of the land', icon: 'tiger' },
    event: { name: 'Something strange', icon: 'scroll' }, rest: { name: 'Tea house', icon: 'cup' }, shop: { name: 'Anansi\'s web', icon: 'coin' }, chest: { name: 'Offering box', icon: 'charm' }, quest: { name: 'A friend\'s errand', icon: 'heart' }, gate: { name: 'The gate', icon: 'mask' },
};

// Every land is walked twice: in by the near road, to whoever keeps its gate, and on by the far road, to its lord. The far road
// has a rule of its own. Gate foes come with friends. Lands 1 to 6; the Blank has only one road, and no rule but itself.
export const FAR = {
    1: { rule: 'festival', name: 'Festival Eve', say: 'It is the last night of the year in Reedwater. Every door has red paper on it, and somewhere past the millrace something large is not looking forward to midnight.' },
    2: { rule: 'listening', name: 'The Wood Listens', say: 'Past the crossroads the trees stop pretending. They lean. Speak clearly and finish your sentences: the wood does not like a broken line.' },
    3: { rule: 'springtide', name: 'Spring Tide', say: 'The moon is close and the tide is coming up the beach like something with an appointment. Whatever you hide behind, it will want.' },
    4: { rule: 'noon', name: 'Noon', say: 'The deep desert keeps one hour and it is noon. Travel by water, even if you have to imagine it.' },
    5: { rule: 'thinair', name: 'Thin Air', say: 'Above the last cairn there is not much air and none of it is spare. Say less. Mean it more.' },
    6: { rule: 'nightmarket', name: 'The Night Market', say: 'The dead keep shop until late. Everything is for sale, including second cups. The customers have brought umbrellas, and shields.' },
};
export const RULES = {
    festival: { name: 'Festival Eve', icon: 'lantern', desc: 'Great Characters also give 2 Qi.' },
    listening: { name: 'The Wood Listens', icon: 'willow', desc: 'Whenever you break the Flow, every foe mends 5%.' },
    springtide: { name: 'Spring Tide', icon: 'wave', desc: 'At the start of every third round the tide takes everyone\'s Shields, yours and theirs.' },
    noon: { name: 'Noon', icon: 'sunfist', desc: 'From round 3, any round without a Water stroke costs each of you 5% HP.' },
    thinair: { name: 'Thin Air', icon: 'gust', desc: 'You hold 2 less Qi at most. Strokes that cost 2 or more do 25% more.' },
    nightmarket: { name: 'The Night Market', icon: 'tea', desc: 'Two teas a round. Foes begin with Shields.' },
    // echoes add one of these each, on top of the last
    stiff: { name: 'Stiffer Strings', icon: 'thorn', desc: 'Every foe has 1 more string.' },
    grudge: { name: 'Long Memories', icon: 'fist', desc: 'From round 4 foes do 25% more harm.' },
    dry: { name: 'Dry Inkstone', icon: 'inkstone', desc: 'You begin battles with 1 less Qi.' },
    elders: { name: 'Elders', icon: 'mask', desc: 'One foe in every ordinary battle is an elder of its kind.' },
    nocurtain: { name: 'No Second Curtain', icon: 'scroll', desc: 'A lost battle cannot be tried again.' },
    remembers: { name: 'The Lord Remembers', icon: 'tiger', desc: 'Lords act one more time each round.' },
};
export const ECHO_RULES = ['stiff', 'grudge', 'dry', 'elders', 'nocurtain', 'remembers'];
export const GATE = { 1: 'the gate of Reedwater', 2: 'the crossroads', 3: 'the harbour mouth', 4: 'the last well', 5: 'the cairn', 6: 'the ferry stair' };
