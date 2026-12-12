// The story of Captain Ezra Vane, told in eight memories, a final choice and two endings. Pure data.
// `art` names art/<art>.webp, `vo` names audio/vo-<vo>.mp3, `line` is the voiced line (shown in italics).

export const CAPTAIN = 'Captain Ezra Vane';

export const MEMORIES = [
    {
        title: "The Keeper's Daughter",
        art: 'mem-1', vo: 'ezra-m1',
        line: 'She promised to keep the lamp lit for me. Every night, until I came home.',
        text: [
            'Saltmarrow, a fishing town with more gulls than people. A boy called Ezra mends his father\'s nets on the shingle and watches the lighthouse at Gull Point.',
            'Up on the gallery, the keeper\'s daughter, Maren Hale, trims the wick and sings to the sea. When he tells her he means to sail away and come back rich, she laughs and makes him a promise.',
        ],
    },
    {
        title: 'The Press-Gang',
        art: 'mem-2', vo: 'ezra-m2',
        line: 'I never chose the black flag. I only chose not to hang.',
        text: [
            'At seventeen a press-gang takes him off the quay with a club and a shilling, and he wakes on the *Retribution* under Captain Hask, who flogs a man for looking at the sky.',
            'Two years of it. Then a night of knives and lanterns, Hask over the side, and a crew who look to Ezra to tell them what they are now. Pirates, he says. It is the only word left.',
        ],
    },
    {
        title: 'The Winning Throw',
        art: 'mem-3', vo: 'ezra-m3',
        line: 'Fortune smiled at me once. I spent the rest of my life asking her to do it again.',
        text: [
            'In a tavern in Port Sorrow he stakes everything he owns on one throw of the dice against a drunk merchant captain, and wins a brig.',
            'He names her the *Calliope*, after the song Maren sang on the gallery. From that night on he believes in one god only, and her name is Fortune.',
        ],
    },
    {
        title: 'Gold',
        art: 'mem-4', vo: 'ezra-m4',
        line: 'One more prize, I told her. Then home. One more.',
        text: [
            'The *Calliope* grows fat on prizes. At every port there is a letter in Maren\'s hand waiting for him, and at every port he ties it into a bundle with the rest, unopened.',
            'He will read them all when he is home, he tells himself. When he is rich enough to deserve her. The bundle grows thick in his sea chest, under the gold.',
        ],
    },
    {
        title: 'The Crew',
        art: 'mem-5', vo: 'ezra-m5',
        line: 'Tobe said the sea had given us enough. I said the sea never gives enough.',
        text: [
            'Tobias Wren, his first mate and his oldest friend from Saltmarrow, comes to his cabin with his hat in his hands. The men are tired. They have more gold than they can spend. They want to go home.',
            'Ezra pours two glasses of rum and promises: one more voyage. Just one. Tobe drinks, and believes him, because he always has.',
        ],
    },
    {
        title: 'The Last Prize',
        art: 'mem-6', vo: 'ezra-m6',
        line: 'Heads, we run for home. Tails, one more. It came up tails. It always came up tails.',
        text: [
            'A treasure galleon, low in the water, and behind it a sky turning the colour of a bruise. Tobe begs him to run for harbour before the storm.',
            'Ezra flips a doubloon on the rail to decide. He takes the galleon, and its gold, and the storm takes everything else.',
        ],
    },
    {
        title: 'Gull Point',
        art: 'mem-7', vo: 'ezra-m7',
        line: 'She promised to keep the lamp lit. Why was it dark, sailor? Why was it dark?',
        text: [
            'The storm drives the *Calliope* home at last, toward Saltmarrow, in the black of a winter night. Ezra stands at the wheel looking for Maren\'s light to guide him in.',
            'The lighthouse at Gull Point is dark. The *Calliope* breaks on the rocks beneath it. Tobe, the crew and the captain go down together, and the captain goes down holding the gold.',
        ],
    },
    {
        title: 'The Unopened Letters',
        art: 'mem-8', vo: 'maren-m8',
        line: 'Come home, Ezra. I never needed the gold.',
        voice: 'maren',
        text: [
            'The townsfolk salvaged the *Calliope*\'s timbers, and a pier carpenter built a fortune machine from her hull. The captain came with the wood. His sea chest was never found, until now: a bundle of letters falls out of the coin box, tied with tarred string.',
            'The last one is dated the winter of the wreck. *The fever has me, Ezra. I keep the lamp lit as long as I can stand. Come home. I don\'t need gold. I never needed the gold.* She died a week before the storm. There was no one left to light the lamp.',
        ],
    },
];

export const FINAL = {
    title: 'One More Spin',
    art: 'final', vo: 'ezra-final',
    line: 'One more spin, sailor. Just one. Then I\'ll go home. I swear it.',
    text: [
        'The machine shudders. Every reel turns to lanterns. The captain\'s face hangs in the glass, close enough to touch, and his voice is very small.',
    ],
    walk: 'Walk away',
    spin: 'One more spin',
};

export const ENDINGS = {
    free: {
        title: 'The Light at Gull Point',
        art: 'end-free', vo: 'maren-end',
        line: 'There you are. I kept the lamp lit.',
        voice: 'maren',
        text: [
            'You take your hand off the lever. For the first time in a hundred years, someone stops.',
            'The captain laughs, or sobs; it is hard to tell with the dead. *Is that all it ever took?* Far across the bay, the light at Gull Point flickers on, and there is a figure on the gallery, waving a lantern.',
            'The machine goes quiet: old wood and tarnished brass. In the coin tray lies a single letter, opened at last.',
        ],
    },
    bound: {
        title: 'Forever One More',
        art: 'end-bound', vo: 'ezra-bound',
        line: 'One more. One more. One more...',
        text: [
            'The reels spin, and spin, and do not stop. Somewhere in the wood a drowned man counts doubloons, one more, one more, and the pier lights go out one by one.',
            'Some captains are never freed. (There is another way for this to end.)',
        ],
    },
};

// The captain's barks: event → a line and its clip. The view shows them as a whisper; the audio plays one at a time.
export const BARKS = {
    greet:       { vo: 'ezra-greet', line: 'Ahoy, sailor. Feed the old girl a coin. She\'s hungry, and so am I.' },
    win:         { vo: 'ezra-win', line: 'Ha! Fortune favours the bold.' },
    bigwin:      { vo: 'ezra-bigwin', line: 'Lanterns! Like the old light at Gull Point!' },
    offer:       { vo: 'ezra-offer', line: 'Double it? One more spin, sailor. One more.' },
    gambleWin:   { vo: 'ezra-gamblewin', line: 'There! You feel it too, don\'t you?' },
    gambleLose:  { vo: 'ezra-gamblelose', line: 'The sea takes. It always takes.' },
    collect:     { vo: 'ezra-collect', line: 'Pocket it, then. Coward or wise man; I never knew which.' },
    curse:       { vo: 'ezra-curse', line: 'Hask\'s mark. The dead pay their debts in salt.' },
    letter:      { vo: 'ezra-letter', line: 'Her hand... I\'d know it anywhere.' },
    rescue:      { vo: 'ezra-rescue', line: 'Empty pockets? Here. A dead man has no use for coin.' },
    possess:     { vo: 'ezra-possess', line: 'Let me. Let me hold the reel.' },
    storm:       { vo: 'ezra-storm', line: 'Storm\'s coming. Double the stakes!' },
    tithe:       { vo: 'ezra-tithe', line: 'The sea takes its tithe...' },
    whisper:     { vo: 'ezra-whisper', line: 'Listen. Can you hear her singing?' },
};
