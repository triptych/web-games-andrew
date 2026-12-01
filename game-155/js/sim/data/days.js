// The nine shifts, the climb and the endings. Everything the story says is here; the sim only decides what happens.
//
// Nothing before the climb names the player, the river or the dead: the desk, the chain and the portal are all
// the player knows. Edicts arrive pinned to the desk, signed only "The Registry".

const the = (o) => `the ${o}`;

export const E = {
    weapon: { t: 'item', v: 'weapon', text: 'No weapons pass the desk.' },
    fire: { t: 'item', v: 'fire', text: 'No open flame. The ceiling is old.' },
    relic: { t: 'item', v: 'relic', text: 'No relics. They hum, and the Registry hates humming.' },
    thief: { t: 'role', v: 'thief', text: 'No thieves, by trade or by temperament.' },
    from: (o) => ({ t: 'origin', v: o, text: `Nobody from ${the(o)}. Their roads are closed.` }),
    mark: (m) => ({ t: 'mark', v: m, text: `Turn back anyone bearing the ${m} Mark.` }),
    kind: (g) => ({ t: 'kind', v: g, text: {
        construct: 'No constructs of brass and wire.',
        undead: 'No revenants. The realm is tired of ghosts.',
        demon: 'No demons, whatever they have signed.',
    }[g] }),
};

export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

const Q = {
    role: (role, n, text) => ({ t: 'role', role, n, text }),
    count: (n) => ({ t: 'count', n, text: `Let in at least ${n} souls.` }),
};

export const DAYS = [
    {
        title: 'The First Shift',
        intro: [
            'You wake with a taste of cold stone in your mouth.',
            'A wooden desk. A chain from the desk to your wrists. A tall arch in front of you, full of pale, turning light. Behind you, a staircase you cannot reach: the chain stops you at the second step.',
            'A note is pinned to the desk: "Keep the line orderly. Admit what the realm can bear. Turn the rest back. The candle is your hour. The Registry."',
            'You do not remember your name. You do not remember who put you here.',
        ],
        edicts: [E.weapon],
        quotas: [Q.role('farmer', 1, 'The granaries ask for a farmer.')],
        cast: ['tobbin', 'halvard', 'anselm'],
    },
    {
        title: 'Ashes on the Wind',
        intro: [
            'The footsteps of the ones you admitted faded up the stairs, one by one. None of them came back down.',
            'A second note under the first: "Fire in the Ashfields. Take no one from there. The Registry."',
        ],
        edicts: [E.weapon, E.from('Ashfields')],
        quotas: [Q.role('healer', 1, 'The infirmary asks for a healer.'), Q.count(2)],
        cast: ['grusk', 'marguerite', 'pellam', 'vexa'],
    },
    {
        title: 'The Coin',
        intro: [
            'The chain feels a little looser this morning, or you have grown thinner.',
            'The first soul of the day, a pale elf with a cracked circlet, presses something into your palm before you have said a word. "A custom," he says, "where I am from. You pay the one at the door."',
            'It is a coin. It is warm. When your fingers close on it, the chain gives one small groan. You may ask a soul for a coin, if the candle allows. Some will have one. Some will not.',
        ],
        unlock: 'coin',
        edicts: [E.weapon, E.from('Ashfields'), E.kind('construct')],
        quotas: [Q.role('farmer', 1, 'The granaries ask for another farmer.'), Q.count(2)],
        cast: ['eldrael', 'orrin', 'kessra', 'moss'],
        gift: 1,
    },
    {
        title: 'The Quiet Mark',
        intro: [
            'Your hands know this work now. Question, weigh, stamp. It is almost restful.',
            'The Registry has changed its mind again: the Ashfields are open, and the Gloaming is not. "The Umbral Mark," says the note, "is to be turned back."',
        ],
        edicts: [E.weapon, E.kind('construct'), E.mark('Umbral'), E.fire],
        quotas: [Q.role('cook', 1, 'The kitchens ask for a cook.'), Q.role('miner', 1, 'The deep works ask for a miner.')],
        cast: ['thrum', 'oriel', 'cael', 'fenwick', 'seraphine'],
    },
    {
        title: 'Light Fingers',
        intro: [
            'Someone has taken a quill from your desk. You did not see who.',
            '"No thieves," says the Registry. It does not say how you are to tell.',
        ],
        edicts: [E.weapon, E.fire, E.mark('Umbral'), E.thief],
        quotas: [Q.role('scholar', 1, 'The libraries ask for a scholar.'), Q.role('noble', 1, 'The court asks for someone of rank.')],
        cast: ['nimbus', 'pip', 'isolde', 'quill', 'wren'],
    },
    {
        title: 'Cold Roads',
        intro: [
            'You are dreaming of water, and waking from it. Always the same water: black, flat, unhurried.',
            'Snow in the Frostmarch, says the note, and "the revenants are restless." The Registry has not once signed its own name.',
        ],
        edicts: [E.weapon, E.fire, E.from('Frostmarch'), E.kind('undead'), E.thief],
        quotas: [Q.role('healer', 1, 'The infirmary asks for a healer.'), Q.role('cook', 1, 'The kitchens ask for a cook.')],
        cast: ['gorbo', 'cogsworth', 'lumen', 'hollow', 'bess'],
    },
    {
        title: 'Brass and Brine',
        intro: [
            'The soldiers have been let go. The weapons are allowed again, though the Registry hates the word for them.',
            'The list is changing faster than you can remember it. You begin writing it on your own forearm in ash.',
        ],
        edicts: [E.fire, E.relic, E.kind('demon'), E.thief, E.mark('Static')],
        quotas: [Q.role('hunter', 1, 'The wardens ask for a hunter.'), Q.role('sailor', 1, 'The docks ask for a sailor.')],
        cast: ['rustjaw', 'tidus', 'zyrkata', 'mirewife', 'azrakh'],
    },
    {
        title: 'The Last Ledger',
        intro: [
            'You have been counting your coins and finding them strange. Every one has been bitten on one side, as if a thousand mouths had held it.',
            'The note this morning is shorter than usual: "Almost done. Keep the line. The Registry."',
        ],
        edicts: [E.fire, E.relic, E.thief, E.mark('Gilded'), E.from('Gloaming')],
        quotas: [Q.role('bard', 1, 'The halls ask for a singer.'), Q.role('soldier', 1, 'The walls ask for a soldier.')],
        cast: ['hex', 'sunder', 'jack', 'yara', 'hesper'],
    },
    {
        title: 'The Longest Shift',
        intro: [
            'The stairs behind you seem nearer. Or the chain is shorter. Or you are taller than you were.',
            'The last note of the Registry is not pinned to the desk this time. It is slipped under the stone beneath your feet, and written in a looser hand: "Sleep well. The Registry."',
        ],
        edicts: [E.thief, E.kind('construct'), E.mark('Ember')],
        quotas: [Q.role('healer', 1, 'The infirmary asks for a healer.'), Q.role('scholar', 1, 'The libraries ask for a scholar.'), Q.count(3)],
        cast: ['tamsin', 'garrick', 'whisper', 'ilsabet', 'maw', 'null'],
    },
];

/** Shown after each chain link breaks, in order. They are the first true things the desk learns about itself. */
export const MEMORIES = [
    'A smell of river water. A long pole in your hands, polished smooth by years. You do not know why your palms ache for it.',
    'A boat. Always a boat: low, black, and heavy with people who sit very still and do not speak.',
    'A coin in your palm, bitten on one side by a thousand mouths. Every passenger paid. You remember that you never asked twice.',
    'A soft voice in a doorway, sweet as poppies: "Sleep, old friend. You have worked so long." Then nothing. Then this desk.',
    'The chain lies in pieces on the stone. It does not feel like a victory. It feels like waking up.',
];

export const CLIMB = [
    { bg: 'room', text: 'The last link falls. You stand, and your knees remember something your head does not.' },
    { bg: 'stairs', text: 'The stairs are long and the dark is polite. Behind you, the portal gutters and goes quiet. Ahead, a hush has settled over everything, as though the whole place were holding its breath.' },
    { bg: 'hall', text: 'At the top the great hall is wrong. Poppies grow between the flagstones. The river lies below, perfectly still. A pale god lounges on the high throne with a poppy-stem staff across his knees.\n\n"Ah," says Hypnos. "You woke up. I did so hope you would not."' },
    { bg: 'hall', text: 'And you remember. The pole. The boat. The coin. The river that runs between the living and everything after.\n\nYou are Charon, the ferryman of the dead. Every soul who ever stepped through your portal had only just died, and none of them knew it. They did not need a gatekeeper to protect a world. They needed a ferryman to carry them across one.\n\nHypnos, god of sleep, wanted a quiet kingdom. He put you to sleep at the desk and took your oar.' },
    { bg: 'hall', text: 'Behind you, the stairs are loud with footsteps. Everyone you ever let through is coming up them: the farmers, the soldiers, the cooks and the kings. Every soul you turned back is gone, and every soul you should have turned back stands against you.\n\n"Wake them and they will only weep," says Hypnos, rising. "Sleep is kinder."' },
];

export const ENDINGS = {
    restored: {
        title: 'The River Runs',
        text: 'Hypnos folds into a heap of poppies and a sigh. The hall floods with the sound of water again: slow, black, and unhurried.\n\nThe souls you let in line the shore. Each of them stops in front of you, and pays. You take the coin, and you remember to say what you could never say at the desk: "Step in. I will take you across."\n\nThe oar is where you left it. It fits your hands exactly.',
    },
    hardwon: {
        title: 'The River Remembers',
        text: 'Hypnos falls, but not cleanly. Some who fought beside you will not stand again, and a few who should never have passed the desk fought against you at the end.\n\nStill, the river runs. You take back the oar, and the coin, and the work. In the dark of the boat, someone asks if you are sure you know the way. You laugh for the first time you can remember.\n\n"Always," you say. "I only forgot."',
    },
};

export const LOSS_TEXT = 'The lullaby rolls over the hall. One by one your army lowers its weapons. You close your eyes for a moment, only a moment, and wake at the desk with the chain in your lap and the candle burning. This time, though, you remember. Rise, and try again.';

export const FAIL_TEXT = 'The line breaks. Souls you should have stopped have gone up the stairs, and souls who deserved a place have been shut out. The Registry\'s note is on the desk when the candle burns low: "Begin the shift again."';
