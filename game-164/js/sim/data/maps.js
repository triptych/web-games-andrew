// StoryCrafter — shared make maps (what a spell turns things into). Pure data.

// What the Witch's Spell (and the Frog in the Well) turn things into. Keys are ids, then `.tag`s in order, then '*'.
export const TRANSFORM = {
    prince: 'frogprince', princess: 'swanprincess', villager: 'toad', knave: 'fox', villain: 'snake', horse: 'unicorn',
    wolf: 'dog', witch: 'raven', king: 'stag', queen: 'swan', frogprince: 'prince', swanprincess: 'princess',
    toad: 'villager', beast: 'prince', werewolf: 'villager', mouse: 'horse', pumpkin: 'carriage', mirror: 'magicmirror',
    cloak: 'cloakinvis', boots: 'leagueboots', cottage: 'gingerhouse', egg: 'goldenegg', cat: 'puss', straw: 'goldthread',
    goose: 'goldengoose', fish: 'wishfish', scarecrow: 'villager', ghost: 'villager', stonetroll: 'troll',
    '.giant': 'mouse', '.person': 'toad', '.beast': 'frog', '*': '',
};
export const UNCURSE = { frogprince: 'prince', swanprincess: 'princess', beast: 'prince', toad: 'villager', werewolf: 'villager', stonetroll: 'troll', sleepingbeauty: 'princess', ghost: 'villager', '*': '' };
