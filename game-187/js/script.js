// Aetherial Genesis — what the voices say (ElevenLabs takes in audio/vo-*.mp3), for subtitles and dialogue boxes.
// who: the portrait and name shown with the line.

import { CREATURES } from './sim/data.js';

export const SPEAKERS = {
    narrator: { name: 'The Void', por: 'art/god/wisp.webp' },
    warrior: { name: 'Brannoc', por: 'art/por/warrior.webp' },
    mage: { name: 'Ilsa', por: 'art/por/mage.webp' },
    cleric: { name: 'Sorel', por: 'art/por/cleric.webp' },
    rogue: { name: 'Vex', por: 'art/por/rogue.webp' },
    lord: { name: 'The Chaos Lord', por: 'art/mon/lord1.webp' },
    farmer: { name: 'A Farmer', por: 'art/por/farmer.webp' },
    healer: { name: 'The Village Healer', por: 'art/por/healer.webp' },
    guard: { name: 'A Village Guard', por: 'art/por/guard.webp' },
    elder: { name: 'The Village Elder', por: 'art/por/elder.webp' },
    stag: { name: CREATURES.stag.name, por: 'art/cre/stag.webp' },
    phoenix: { name: CREATURES.phoenix.name, por: 'art/cre/phoenix.webp' },
    dragon: { name: CREATURES.dragon.name, por: 'art/cre/dragon.webp' },
    owl: { name: CREATURES.owl.name, por: 'art/cre/owl.webp' },
};

export const LINES = {
    'narrator-intro': ['narrator', 'In the beginning there was only mist. Then you awoke, small and bright, and the void waited for your hand.'],
    'narrator-world': ['narrator', 'Land and sea, root and beast. Now give your world its first people.'],
    'narrator-mortals': ['narrator', 'The first mortals kneel beneath the stars. Tonight, for the first time, someone prays to you.'],
    'narrator-level': ['narrator', 'Your light grows. The mortals see you more clearly now.'],
    'narrator-rifts': ['narrator', 'The sky tears. Violet rifts bleed across your world. Far away, in a fortress of black glass, something old opens its eyes.'],
    'narrator-march': ['narrator', 'The Chaos Lord marches on your shrine.'],
    'narrator-victory': ['narrator', 'The rifts close. The dawn is yours. The world you made will remember its goddess forever.'],
    'narrator-defeat': ['narrator', 'Your light gutters out, and the mist returns.'],
    'warrior-join': ['warrior', 'Brannoc, sword of the dawn. Point me at the dark, Goddess.'],
    'warrior-cry': ['warrior', 'Have at you!'],
    'warrior-win': ['warrior', 'Ha! Another one for the songs.'],
    'mage-join': ['mage', 'Ilsa. I read the stars you lit. Let\'s see what they can burn.'],
    'mage-cry': ['mage', 'Burn!'],
    'mage-win': ['mage', 'Elegant, if I do say so myself.'],
    'cleric-join': ['cleric', 'Sorel, your servant. Where your light goes, I follow.'],
    'cleric-cry': ['cleric', 'Light, mend them!'],
    'cleric-win': ['cleric', 'The goddess watches over us.'],
    'rogue-join': ['rogue', 'Vex. I don\'t pray much. But for you? I\'ll make an exception.'],
    'rogue-cry': ['rogue', 'Didn\'t see me coming.'],
    'rogue-win': ['rogue', 'Easy. Who\'s counting the loot?'],
    'lord-appear': ['lord', 'A goddess of mud and motes. I have swallowed brighter stars than you.'],
    'lord-phase2': ['lord', 'You crack my armour? Then witness what lies beneath!'],
    'lord-phase3': ['lord', 'Enough! I am the ruin at the end of every world!'],
    'lord-defeat': ['lord', 'Impossible... the light... it burns...'],
    'farmer': ['farmer', 'Goddess, the fields are thirsty. Hear us!'],
    'healer': ['healer', 'Please, Goddess. The children are sick.'],
    'guard-plea': ['guard', 'Something moves in the dark beyond the fields.'],
    'guard-raid': ['guard', 'To arms! Monsters at the village!'],
    'elder': ['elder', 'Our village has grown, Goddess. Where shall we build?'],
    stag: ['stag', CREATURES.stag.line],
    phoenix: ['phoenix', CREATURES.phoenix.line],
    dragon: ['dragon', CREATURES.dragon.line],
    owl: ['owl', CREATURES.owl.line],
};

// Villages get names from their id, so the same village is always called the same thing.
const NAMES = ['Oakvale', 'Brightwater', 'Fernhollow', 'Duskmere', 'Highmeadow', 'Willowford', 'Amberfield', 'Larkspur', 'Stonebridge', 'Mossbrook', 'Goldenrod', 'Ashcombe'];
export const villageName = (v) => NAMES[(v.id * 7) % NAMES.length];
