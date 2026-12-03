// The magical folk of Hazelmoor: where they live, what they love, what they trade, and the scenes that open as
// a friendship grows. Pure data.
//
// Lines: a plain string is the friend speaking; '>' starts the apprentice's words; '*' starts narration.
// Hearts: friendship points / 100 (0–10). Scenes play the first time you talk after reaching their heart level.
// A romance friend stays at 8 hearts until you give them a Moonlit Locket; then 'locket' plays and hearts go to 10.

export const HEART = 100;
export const MAX_HEARTS = 10;

export const FRIENDS = {
    elowen: {
        id: 'elowen', name: 'Elowen', title: 'Dryad of the Great Oak', species: 'dryad', romance: true,
        home: 'oak', hours: [6 * 60, 21 * 60], color: '#8fce7a',
        loves: ['moonpetal', 'bloomcharm', 'greenthumb', 'honeycomb', 'honeysyrup'],
        likes: ['cat:flower', 'cat:herb', 'cat:moss', 'tonic', 'dewessence', 'cat:fruit'],
        dislikes: ['flint', 'sulphur', 'charcoal', 'sulphurash', 'flintspark', 'dragonfire', 'courage'],
        heirloom: 'goldenacorn',
        trades: [
            { hearts: 0, give: { honeycomb: 1 }, get: { oakmoss: 3 } },
            { hearts: 2, give: { tonic: 1 }, get: { moonpetal: 2 } },
            { hearts: 4, give: { greenthumb: 1 }, get: { dryadamber: 1 } },
            { hearts: 7, give: { bloomcharm: 2 }, get: { starcap: 2 } },
        ],
        hello: [
            ['Oh! A footstep that does not snap twigs. Hello, little apprentice.', 'The old oak and I have stood here four hundred years. You may sit, if you like.'],
            ['You came back. The oak hummed when you crossed the stream.', 'Did you see the foxgloves opening? They were waiting for you, I think.'],
            ['There you are. I was counting acorns and lost my place smiling.', 'Stay a while. The light is kind this time of day.'],
            ['My heart-tree knows your step now. It leans toward the path when you come.', 'Hello, my dear one.'],
        ],
        chat: [
            'Moonpetals only open for moonlight. They are shy, like me.',
            'If you hear the oak creak, it is only laughing at the wind.',
            'Pip waters my roots on hot days. He pretends it is an accident.',
            'Mushrooms are the forest\'s gossip. Never tell a redcap a secret.',
            'The fern fronds uncurl a little each morning. Watch closely and you will see.',
            'Grubnik once tried to sell me my own bark. I bought it. It was a very good price.',
            'Rain is the forest\'s favourite song. Listen for the snails dancing.',
        ],
        react: {
            love: 'Oh… oh, this is wonderful. My leaves are rustling, can you hear?',
            like: 'How thoughtful. Thank you, apprentice.',
            neutral: 'A gift? That is kind of you.',
            dislike: 'Ah… that smells of burning. Perhaps keep it away from the trees?',
        },
        scenes: {
            2: { lines: ['*Elowen is pressing her palm to the oak\'s bark, eyes closed.', 'Shh. Feel this. The sap is rising: summer is coming.', '>It feels like a heartbeat.', 'It is one. Slower than yours. A tree\'s heart beats once a day.'],
                choice: { prompt: 'What do you say?', options: [
                    { text: '"Can I listen with you?"', reply: 'Of course. Here, palm flat. Breathe slowly… there. Do you hear?', pts: 40 },
                    { text: '"That must be lonely."', reply: 'Sometimes. But a forest is never truly quiet. And now there is you.', pts: 30 },
                ] } },
            4: { lines: ['*A ring of white mushrooms has sprung up around the oak overnight.', 'Do not step inside! A fairy ring. If you dance in it, you dance until morning.', '>Is that a bad thing?', '…I suppose it depends on who you dance with.', '*She laughs, a sound like leaves in a breeze.'],
                choice: { prompt: 'Dance in the ring?', options: [
                    { text: 'Offer her your hand.', reply: 'Just one turn, then. One. …Perhaps two.', pts: 50 },
                    { text: 'Step carefully around it.', reply: 'Wise. Master Orrin taught you well.', pts: 25 },
                ] } },
            6: { lines: ['*Elowen holds something cupped in both hands, glowing gold.', 'Once every hundred years the great oak drops a golden acorn. It fell this morning, right at my feet.', 'I think it fell for you. Take it. Your master\'s Great Working will need something that remembers being a seed.', '>I will keep it safe.', 'I know. That is why the oak gave it to you.'], gift: 'goldenacorn' },
            8: { lines: ['*At dusk, the fireflies gather around the oak like a slow, gold snowfall.', 'I have watched a thousand summers from this hill. I never minded being rooted.', 'Lately… I find myself wishing the path to your tower were shorter.', '>I could walk it every day.', 'Then I will listen for you every day.'] },
            locket: { lines: ['*You hold out the Moonlit Locket. Its moonstone glows against her bark-brown fingers.', 'This is… for me? Apprentice, do you know what it means, in the old ways, to give a dryad moonlight?', '>I think I do.', '*She closes the locket around her neck. Every blossom in her hair opens at once.', 'Then yes. Walk with me, under the oak, whenever the moon is up.'] },
            10: { lines: ['*Elowen has woven a crown of white blossoms and sets it on your head.', 'The oak and I have talked it over. It agrees: you belong to this hill now, as much as I do.', 'Whatever you become, Magus or meadow-mouse, come home to this tree.', '>Always.', '*The great oak creaks, and somewhere above you, an acorn laughs.'] },
        },
    },

    pip: {
        id: 'pip', name: 'Pip Mossbottom', title: 'Gnome Gardener', species: 'gnome', romance: false,
        home: 'garden', hours: [7 * 60, 19 * 60], color: '#e66b5b',
        loves: ['greenthumb', 'honeycomb', 'brambleberry', 'berrymash', 'luckyclover'],
        likes: ['cat:mushroom', 'cat:fruit', 'tonic', 'cat:herb', 'cat:sweet'],
        dislikes: ['seasalt', 'kelp', 'brine', 'sulphur', 'sulphurash'],
        heirloom: 'everbloomseed',
        trades: [
            { hearts: 0, give: { redcap: 2 }, get: { clover: 4 } },
            { hearts: 1, give: { brambleberry: 3 }, get: { chamomile: 3 } },
            { hearts: 3, give: { tonic: 1 }, get: { honeycomb: 2 } },
            { hearts: 5, give: { greenthumb: 1 }, get: { luckyclover: 1 } },
        ],
        hello: [
            ['Oi! Mind the carrots! …Oh, you\'re Orrin\'s new one. Pip Mossbottom, gardener, at your service.', 'Don\'t mind the dirt. Dirt\'s just tomorrow\'s supper for the roots.'],
            ['Back again! The radishes said you would be.', 'Got any worms? No? Fine, fine, conversation will do.'],
            ['Ah, my favourite apprentice! Don\'t tell the other apprentices. There aren\'t any. Still.', 'Sit on that pumpkin, it doesn\'t mind.'],
            ['There\'s my best mate! I planted a row of lavender for you. In the shape of a hat!'],
        ],
        chat: [
            'Talk to your plants, I always say. Mine talk back, mostly to complain.',
            'A gnome\'s hat grows a little every year. Mine\'s two hundred and six.',
            'Bees are just tiny gardeners with excellent hats.',
            'Never pick clover on a windy day. It gets distracted.',
            'Rain tomorrow, I reckon. My left knee says so, and my left knee\'s never wrong.',
            'Grubnik owes me three turnips. Has since spring. I\'m patient. Gnomes are VERY patient.',
            'Elowen\'s oak is the oldest thing in Hazelmoor. Older than my hat, even.',
        ],
        react: {
            love: 'Well I never! Now THAT is a proper gift. Come here, you!',
            like: 'Ooh, lovely. That\'s going straight on the shelf. The good shelf.',
            neutral: 'Ta very much! I\'ll find a use for it.',
            dislike: 'Salt? Near MY garden? Away with it, away!',
        },
        scenes: {
            2: { lines: ['*Pip is glaring at a single enormous turnip.', 'Fifteen years I\'ve tried to grow a prize turnip. This one\'s perfect. Absolutely perfect.', 'Problem is, it\'s grown so big I can\'t pull it up.', '>Want help?', 'Grab my belt. On three. One, two… THREE!', '*The turnip comes free and you both tumble into the lettuces.'],
                choice: { prompt: 'Covered in soil, you…', options: [
                    { text: 'Laugh until you can\'t breathe.', reply: 'Ha! Best harvest I\'ve had in years. You\'re all right, apprentice.', pts: 40 },
                    { text: 'Ask what he\'ll do with it.', reply: 'Soup! For the whole valley! You\'re invited. Bring a spoon. A big one.', pts: 35 },
                ] } },
            4: { lines: ['*Pip\'s cap is drooping. He\'s sitting on an upturned flowerpot.', 'My old mum\'s rose bush. Planted it the day I left the burrow. It\'s not blooming this year.', '>Maybe it needs something.', 'Maybe it just needs remembering. Gnome roses are funny like that.', '*He hums an old song to it. After a while, you hum too.'],
                choice: { prompt: 'Afterwards…', options: [
                    { text: 'Promise to brew something for it.', reply: 'A Green Thumb Elixir? You\'d do that? …You\'re a good egg.', pts: 45 },
                    { text: 'Sit with him a while longer.', reply: 'Thanks for that. Sometimes a gnome just wants company.', pts: 40 },
                ] } },
            6: { lines: ['*Pip holds out something cupped in his hands like a baby bird.', 'This is an Everbloom Seed. My great-great-grandgnome got it from a star that fell in a cabbage patch.', 'It won\'t sprout for me. Gnomes are too patient, see. Seeds need someone in a hurry to believe in them.', 'Your master\'s Great Working wants one, I hear. Take it. Make it bloom.', '>Thank you, Pip.', 'Bah. Go on. Before I get soppy.'], gift: 'everbloomseed' },
            8: { lines: ['*The prize-turnip soup is bubbling in a pot as big as Pip.', 'Whole valley came! Elowen, Sylas, even Grubnik, though he tried to sell the spoons.', 'And it\'s thanks to you, apprentice. You pulled the turnip.', '>We pulled it together.', 'Aye. That\'s what friends are. People who pull your turnips.'] },
            10: { lines: ['*Pip has made you a tiny red gnome cap. It does not fit.', 'Made you an honorary Mossbottom. You\'re family now. The garden agrees.', 'That means you get a row of your own. And you have to come to every soup.', '>Every single one.', 'Good. Now help me with these radishes, family.'] },
        },
    },

    sylas: {
        id: 'sylas', name: 'Sylas Thornwhistle', title: 'Elf Ranger of Willowrun', species: 'elf', romance: true,
        home: 'ford', hours: [7 * 60, 20 * 60], color: '#5ba7a3',
        loves: ['kingfisher', 'featherstep', 'hawkplume', 'owlfeather', 'silverfin', 'thymeoil'],
        likes: ['cat:feather', 'cat:wood', 'cat:fruit', 'tonic', 'hearthwarm'],
        dislikes: ['cat:mushroom', 'sleepy', 'kelp'],
        heirloom: 'moonarrow',
        trades: [
            { hearts: 0, give: { hazeltwig: 3 }, get: { riverreed: 3 } },
            { hearts: 2, give: { brambleberry: 2 }, get: { kingfisher: 1 } },
            { hearts: 4, give: { featherstep: 1 }, get: { silverfin: 1 } },
            { hearts: 6, give: { hearthwarm: 1 }, get: { hawkplume: 2 } },
        ],
        hello: [
            ['Careful on the stones. The river likes to keep boots.', 'Sylas. I watch the ford, and the herons watch me.'],
            ['Apprentice. The kingfishers have been busy this morning. Keep an eye out.'],
            ['There you are. I left a feather on the bridge rail for you. Did you find it?'],
            ['I heard your footsteps from the bend. I would know them anywhere now.'],
        ],
        chat: [
            'The river runs faster after rain. So do I, when it\'s cold.',
            'Herons stand on one leg to keep the other warm. Or to look clever.',
            'Dewdrop lilies open at sunrise and close by midday. Early riser\'s flower.',
            'Elves count years in winters. I\'m two hundred and thirty winters. Young, they tell me.',
            'If you follow the river south you\'ll smell the sea before you see it.',
            'Never trust a goblin\'s map. Trust a goblin\'s snacks, though. Grubnik\'s are good.',
            'Wisp motes drift over the water on misty nights. Like lost little stars.',
        ],
        react: {
            love: 'This… is exactly what I would have chosen. How did you know?',
            like: 'Thank you. That\'s useful out here.',
            neutral: 'Hm. Kind of you.',
            dislike: '…A mushroom. I appreciate the thought. I really do not like mushrooms.',
        },
        scenes: {
            2: { lines: ['*Sylas is crouched at the water\'s edge, perfectly still.', 'Shh. There. On the willow branch.', '*A kingfisher drops like a blue spark into the river and comes up with a fish.', 'Every time. Every time it takes my breath.', '>Mine too.'],
                choice: { prompt: 'You say…', options: [
                    { text: '"Teach me to be that still."', reply: 'Breathe with the river. In when it rises, out when it falls. …There. You\'re a natural.', pts: 40 },
                    { text: '"You\'re not so bad at stillness yourself."', reply: 'Ha. Two hundred winters of practice. Watching herons.', pts: 35 },
                ] } },
            4: { lines: ['*Sylas\'s bowstring has snapped. He\'s tying a new one, badly.', 'My mother restrung this bow every spring. I never learned properly. Too proud to ask.', '>Let me hold the end.', '*Together you work the string onto the bow. It sings when he plucks it.', 'Huh. Two hands are better. Who knew.'],
                choice: { prompt: 'You ask…', options: [
                    { text: '"Tell me about your mother."', reply: 'She sang to the river every morning. It sang back, I swear. Maybe I\'ll sing to it for you sometime.', pts: 50 },
                    { text: '"Can you teach me to shoot?"', reply: 'Arrows and apprentices… all right. But you\'re fetching the ones that miss.', pts: 35 },
                ] } },
            6: { lines: ['*Sylas holds out a silver arrowhead that shines like the moon on water.', 'My people make one of these when a ranger finds what they were watching for.', 'I\'ve been watching this ford two hundred years. I think… I finally found it.', 'Take it. For your master\'s Working. And so you remember the river.', '>I could never forget it.'], gift: 'moonarrow' },
            8: { lines: ['*Sylas has built a small fire on the riverbank. The stars are out.', 'Rangers aren\'t supposed to stay in one place. We guard, and move on.', 'I haven\'t moved on. I keep finding reasons to be at this ford.', '>What reasons?', '*He looks at you, then at the fire, then back at you.', 'You know what reasons.'] },
            locket: { lines: ['*You hold out the Moonlit Locket. Sylas stares at it for a long moment.', 'Moonlight in silver. Elves give these when they\'re… when they mean to stay.', '>I mean it.', '*He laughs, a little shakily, and fastens it at his throat.', 'Then I\'m staying. The herons will just have to get used to sharing me.'] },
            10: { lines: ['*At dawn, Sylas sings to the river. The water ripples back, gold with sunrise.', 'I told you it sang back. I just needed the right reason to sing.', 'Wherever your road goes, Magus, there\'ll be a ranger walking it beside you.', '>And a ford to come home to.', 'Always.'] },
        },
    },

    grubnik: {
        id: 'grubnik', name: 'Grubnik', title: 'Goblin Trader of Cragside', species: 'goblin', romance: false,
        home: 'stall', hours: [9 * 60, 22 * 60], color: '#9ccf4a',
        loves: ['seaglass', 'amethyst', 'pearl', 'hearthwarm', 'courage', 'clearglass'],
        likes: ['cat:mineral', 'cat:gem', 'cat:shell', 'cat:crystal', 'cat:ore'],
        dislikes: ['cat:flower', 'lavdust', 'sleepy'],
        heirloom: 'phoenixfeather',
        trades: [
            { hearts: 0, give: { seashell: 3 }, get: { flint: 3 } },
            { hearts: 2, give: { seaglass: 1 }, get: { quartz: 3 } },
            { hearts: 4, give: { amethyst: 2 }, get: { sulphur: 3 } },
            { hearts: 7, give: { pearl: 1 }, get: { dragonglass: 1 } },
        ],
        hello: [
            ['A CUSTOMER! Come, come! Grubnik\'s Wonder Wagon has everything! Well. Lots of things. Some things.', 'First visit discount: I will only overcharge you a LITTLE.'],
            ['Apprentice! My favourite customer! You\'re my only customer, but STILL.'],
            ['Grubnik saved you the shiniest rock. Not for sale. For FRIEND.'],
            ['Best friend! Business partner! Honorary goblin! What can Grubnik do for you?'],
        ],
        chat: [
            'Goblins don\'t steal. We "relocate things toward appreciation."',
            'Glimmerdeep\'s crystals hum if you whistle. Try it. Annoys the bats. No, wait, no bats. Annoys ME.',
            'Grubnik once traded a sneeze for a sandwich. Best deal of my life.',
            'Flowers make me sneeze. Then I owe myself a sandwich.',
            'You know what\'s better than gold? MORE gold. Also friends. Mostly gold.',
            'The deep cave has starmetal in it. Fell from the sky, they say. Probably someone\'s lost spoon.',
            'Pip says I owe him turnips. I say turnips are a state of mind.',
        ],
        react: {
            love: 'SHINY! Oh, oh, oh! Grubnik will treasure it forever! Or at least until Tuesday!',
            like: 'Ooh, good stuff. Very good stuff. You have an eye, apprentice.',
            neutral: 'Hmm. Grubnik can sell this. Thanks!',
            dislike: 'Achoo! A FLOWER?! Achoo! Take it away! Achoo!',
        },
        scenes: {
            2: { lines: ['*Grubnik is frantically searching through his enormous backpack.', 'My lucky cog! Gone! I had it this morning! Or yesterday! Or last year!', '>Is this it?', '*You point. It is stuck to his own boot.', '…Grubnik meant to put it there. For safekeeping. Clever goblin trick.'],
                choice: { prompt: 'You…', options: [
                    { text: 'Agree it was a very clever trick.', reply: 'You understand business! Grubnik likes you. Here, have a free rock.', pts: 40 },
                    { text: 'Help him sort the backpack.', reply: 'Sort?! Grubnik\'s system is PERFECT chaos! …but thank you.', pts: 30 },
                ] } },
            4: { lines: ['*Grubnik is sitting alone at the cave mouth, not selling anything.', 'Other goblins went east. Big tunnels, big market. Grubnik stayed.', 'Too small for the big market. That\'s what they said.', '>Your stall is my favourite place in the valley.', '*He sniffs loudly and pretends it is the flowers.', 'Achoo. Allergies. Big allergies. …Thanks, apprentice.'],
                choice: { prompt: 'You say…', options: [
                    { text: '"Hazelmoor is lucky to have you."', reply: 'Lucky! Ha! Grubnik is a lucky charm! Should charge for that…', pts: 50 },
                    { text: '"Let\'s make the stall bigger together."', reply: 'A SIGN! With LIGHTS! You\'re a genius!', pts: 40 },
                ] } },
            6: { lines: ['*Grubnik unwraps a bundle of rags. Inside, a feather burns gold and red without smoke.', 'Phoenix Feather. Grubnik won it from a dragon at cards. Dragon cheated. Grubnik cheated BETTER.', 'Been saving it for the right deal. Today Grubnik makes the best deal: giving it away.', '>That doesn\'t sound like business.', 'Friendship IS business. Long-term investment. Very long. Forever-long.'], gift: 'phoenixfeather' },
            8: { lines: ['*The stall has a new hand-painted sign: GRUBNIK & FRIEND, WONDERS & SHINIES.', 'You see? FRIEND. In the sign. In paint. Very permanent paint.', 'Other goblins wrote. They want to visit. See Grubnik\'s famous stall.', '>You\'re famous now.', 'Grubnik was always famous. Now it\'s just true.'] },
            10: { lines: ['*Grubnik hands you a tiny brass cog on a string.', 'Grubnik\'s lucky cog. The real one. Not the one on the boot.', 'Goblins give their lucky cog to one person ever. Grubnik picked.', '>I\'ll keep it close.', 'Good. Now buy something. Friendship discount: Grubnik only overcharges you SLIGHTLY.'] },
        },
    },

    nerissa: {
        id: 'nerissa', name: 'Nerissa', title: 'Selkie of Saltmere', species: 'selkie', romance: true,
        home: 'cove', hours: [15 * 60, 23 * 60 + 30], rainAllDay: true, color: '#6fb6e0',
        loves: ['seaglass', 'calm', 'moonpetal', 'honeysyrup', 'starfish', 'deepbreath'],
        likes: ['cat:shell', 'cat:seaweed', 'cat:gem', 'moonwater', 'tonic'],
        dislikes: ['charcoal', 'flint', 'flintspark', 'cat:ore'],
        heirloom: 'tideheart',
        trades: [
            { hearts: 0, give: { driftwood: 2 }, get: { kelp: 4 } },
            { hearts: 2, give: { honeycomb: 1 }, get: { seaglass: 2 } },
            { hearts: 4, give: { calm: 1 }, get: { pearl: 1 } },
            { hearts: 6, give: { moonwater: 2 }, get: { starfish: 3 } },
        ],
        hello: [
            ['Oh! I didn\'t hear you over the waves. Most people don\'t come down here at dusk.', 'I\'m Nerissa. Don\'t mind the cloak. I keep it close.'],
            ['You came back. The tide said you might.', 'The sea glass is good tonight. Look along the wet line.'],
            ['There you are! I found a shell shaped exactly like your hat. Here, look.'],
            ['I waited on the rocks for you. The seals laughed at me. I didn\'t mind.'],
        ],
        chat: [
            'When the tide goes out, the tidepools are little worlds. Tiny towns of starfish.',
            'My sisters live past the third sandbar. They visit when the moon is full.',
            'Sea glass was once a broken bottle. The sea is patient. It made it beautiful anyway.',
            'I came ashore for one summer, years ago. I keep finding reasons to stay.',
            'The pearls come up at low tide. The sea gives what it wants to give.',
            'Grubnik once offered me a dragon tooth for my cloak. I said no. He offered two.',
            'Rain is just the sea visiting the land. I love the rain.',
        ],
        react: {
            love: 'Oh! It\'s beautiful. Like something the tide would bring only once.',
            like: 'Thank you. I\'ll keep it with my shells.',
            neutral: 'For me? That\'s sweet.',
            dislike: 'Oh… that\'s heavy and dry. I\'m sorry. It\'s not for a sea creature.',
        },
        scenes: {
            2: { lines: ['*Nerissa is sitting on a rock, sealskin cloak wrapped tight, watching the waves.', 'Do you know what a selkie\'s skin is? It\'s how we go home. If you lose it, you can\'t.', 'I keep it close because… sometimes I want to go back. Sometimes I don\'t.', '>Which is today?'],
                choice: { prompt: 'She looks at you, considering.', options: [
                    { text: 'Wait quietly for her answer.', reply: '…Today, I want to stay. Ask me again tomorrow?', pts: 45 },
                    { text: '"I hope it\'s a staying day."', reply: 'You\'re bold for an apprentice. …It is. A staying day.', pts: 40 },
                ] } },
            4: { lines: ['*The full moon lights a silver road across the sea. Seals are singing far out.', 'My sisters. They\'re calling me to swim with them tonight.', 'Will you wait here? Watch my things? I\'ll come back. I promise.', '*She slips the cloak on and is a sleek grey seal, gone into the silver.', '*Hours later she returns, laughing, hair full of starlight.'],
                choice: { prompt: 'When she returns…', options: [
                    { text: 'Hand her the dry towel you brought.', reply: 'You brought a towel. For a selkie. …That is the sweetest thing anyone has done.', pts: 50 },
                    { text: '"Tell me everything."', reply: 'There was a whale. A whale! She sang so low the sand shook…', pts: 40 },
                ] } },
            6: { lines: ['*Nerissa presses something cold and smooth into your palm: a heart-shaped stone, waves swirling inside it.', 'A Tide Heart. Every selkie is born holding one. It\'s… a part of the sea that loves you back.', 'Your master needs one for his Working. I can\'t think of anyone I\'d rather give mine to.', '>Won\'t you need it?', 'I have the sea. Now you have a little of it too.'], gift: 'tideheart' },
            8: { lines: ['*You walk the shore together at sunset, leaving two sets of footprints.', 'Selkies have a word, "saumrah". It means the moment you realise the shore is home too.', 'I think I\'ve been having saumrah for a while now.', '>Since when?', 'Since an apprentice brought me sea glass and didn\'t ask about my cloak.'] },
            locket: { lines: ['*You hold out the Moonlit Locket. Nerissa\'s eyes fill with the moon.', 'Moonlight to keep… on land. Do you know what you\'re asking?', '>I\'m asking you to stay. Only if you want to.', '*She laughs, and the seals out on the rocks bark as if they heard.', 'I want to. I\'ve wanted to for a long time.'] },
            10: { lines: ['*Nerissa folds her sealskin cloak and puts it in your hands.', 'Selkies give their skin to one person, once. Not to be kept. To be trusted with.', 'Hold it for me. If I ever swim away, it will be to bring you a pearl.', '>And I\'ll be on the shore waiting.', 'I know. That\'s why I can go, and why I\'ll always come back.'] },
        },
    },
};

export const FRIEND_IDS = Object.keys(FRIENDS);
export const ROMANCE_IDS = FRIEND_IDS.filter((id) => FRIENDS[id].romance);

/** The heart events in the order they unlock. */
export const SCENE_HEARTS = [2, 4, 6, 8, 10];
