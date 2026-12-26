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
    event: { name: 'Something strange', icon: 'scroll' }, rest: { name: 'Tea house', icon: 'cup' }, shop: { name: 'Anansi\'s web', icon: 'coin' }, chest: { name: 'Offering box', icon: 'charm' },
};
