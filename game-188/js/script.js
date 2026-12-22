// Every spoken line. The key is the file name in audio/voice/<who>_<key>.mp3, and the text is what is said, word for word.

export const WHO = {
    granny: 'Granny Grumblecake', pip: 'Pip, lookout', guard: 'Defender', worker: 'Villager',
    gumboot: 'Old Gumboot', crustina: 'Dame Crustina', fizzwick: 'Fizzwick', humbert: 'Humbert Deep',
    unicorn: 'Lady Glimmerhoof', knight: 'Sir Reginald Pompous III', witch: 'Hazel Nightpudding', dragon: 'Cindersnooze',
};
export const LINES = {
    granny: {
        intro1: 'That’s Butterbog out there, dearie. One hearth, a handful of goblins, and the best mushroom pies in the whole wide wood.',
        intro2: 'Trouble is… everybody can smell them.',
        intro3: 'So we fling turnips. Gently, mind. Nobody goes home hurt. They just go home happy.',
        friend_unicorn: 'A unicorn in my turnip patch! Well, she can stay, if she wipes her hooves.',
        friend_knight: 'Sir Reginald wants a door to guard. We’ve got a door.',
        friend_witch: 'Hazel’s brought her own cauldron. And eleven cats. Eleven.',
        friend_dragon: 'He wasn’t angry, you know. He was only cold.',
        ending: 'So we moved the hearth a little closer to the door… and now there’s room for everybody.',
        lost: 'They ate the lot and said thank you. Never mind. We’ll bake more.',
        back: 'There you are! The kettle’s on, and everyone’s been busy.',
    },
    pip: {
        raid1: 'Raiders! On the road! I can see their hats!',
        raid2: 'They’re coming! And they’ve brought their own forks!',
        bell: 'Ring the bell! Ring the bell!',
        boss: 'Um… that’s a big one. That’s a really big one!',
        home: 'They’re going home! Look, they’re waving!',
        won: 'We did it! Is it pie time?',
        perfect: 'Not one pie missing! Not ONE!',
        stole: 'Hey! Put that pie back!',
        rally: 'Come on, everybody! Faster, faster!',
    },
    guard: {
        turnip: 'Got a good one here. Nice and round.', mud: 'Mud’s lovely today.', bees: 'Easy, girls. Easy.', harp: 'Shhh. Nap time.',
        pie: 'Who ordered the blueberry?', zap: 'Ooh, my hat’s tingling!', frog: 'In you get, Gerald.', drum: 'I’ve been told I’m loud!',
        train: 'Ooh, I’ve learned a thing!', master: 'Watch this. No, really, watch this.',
    },
    worker: {
        forager: 'Found a spotty one! Don’t worry, I won’t lick it.', woodcutter: 'Chop, chop, tea. Chop, chop, tea.', fisher: 'Shh. They can hear your knees.',
        baker: 'Don’t open the oven! Oh, you opened the oven.', miner: 'It’s dark, and it’s damp, and I love it.', tinkerer: 'It does something. I just don’t know what yet.',
        merchant: 'Fresh pies! Only slightly sat on!', storyteller: 'Once upon a time there was a goblin, and she had a very good lunch.',
        built: 'Ooh, it’s got a door and everything!',
    },
    unicorn: {
        arrive: 'Goblins. How quaint. Do step aside, darlings, I am told there is pastry.',
        beaten: 'Oh! Oh, I say. Nobody has ever thrown a turnip at me before. How refreshing.',
        friend: 'I shall stay. The grass here is adequate. And the company is… rather lovely, actually.',
    },
    knight: {
        arrive: 'Halt! I am Sir Reginald Pompous the Third, and I hereby confiscate these pies in the name of lunch!',
        beaten: 'I yield! I yield! Is that… is that mud in my good boots?',
        friend: 'In truth, nobody at the castle ever saves me a slice. Might I… guard your door?',
    },
    witch: {
        arrive: 'Eye of newt, toe of frog… oh, forget it, I’m starving. Go on, my kitties! Fetch mother a pie.',
        beaten: 'Bees! In my hat! All right, all right, I’m laughing, you win!',
        friend: 'It’s a lonely old wood, you know. Eleven cats, and not one of them can cook.',
    },
    dragon: {
        arrive: 'So much noise… who is awake… at this time of winter?',
        beaten: 'Oh… that tickles. It has been a hundred years… since anything tickled.',
        friend: 'I smelled the ovens. I only wanted… to be warm. May I sit… by your fire?',
    },
    gumboot: { hello: 'Name’s Gumboot. Been fishing this bog since before it was damp. Budge up, lads, and nobody mention the big one that got away.' },
    crustina: { hello: 'I am Dame Crustina of the Golden Crust. Who made this pastry? Never mind. Fetch me butter, fetch me a bigger oven, and stand well back!' },
    fizzwick: { hello: 'Hello hello! Fizzwick! Inventor! That smoke is supposed to be there. Mostly. Have you got a hammer, and somewhere without a roof?' },
    humbert: { hello: 'Evening. Humbert. I dig. I hum a bit, while I dig. If you hear humming under the floor, that’s me. If it stops, bring a sandwich.' },
};
export const INTRO = [
    { who: 'granny', line: 'intro1', scene: 'key' },
    { who: 'granny', line: 'intro2', scene: 'smell' },
    { who: 'granny', line: 'intro3', scene: 'smell' },
];
export const friendTalk = (k) => [{ who: k, line: 'friend' }, { who: 'granny', line: 'friend_' + k }];
export const ENDING = [{ who: 'dragon', line: 'friend', scene: 'ending' }, { who: 'granny', line: 'friend_dragon', scene: 'ending' }, { who: 'granny', line: 'ending', scene: 'ending' }];
