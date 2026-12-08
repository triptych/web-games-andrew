// StoryCrafter — six more tales for the Kingdom of Fablemere, one for each village. Pure data.
// tales-kingdom.js puts them in its villages' pages; the tale language is in tales.js and ../story.js.

import { V, D, S, Q, M } from './dsl.js';

export const MORE = [
    {
        id: 'hare', title: 'The Great Race', village: 'thimble',
        blurb: 'From the old oak to the duck pond. Who\'s fast, who\'s steady, and who stops for a snack?',
        art: 'a sunny country lane between hedgerows from a big old oak tree to a duck pond, a finish ribbon and bunting',
        slots: [S('A', 'a racer', 'being'), S('B', 'a rival', 'being'), S('S', 'somewhere on the way', 'thing place')],
        beats: [
            [D('{A} and {B} lined up for the Great Race, from the old oak to the duck pond.', 'enter A B')],
            [
                V('A.small & A.gentle & !B.gentle', '{B} laughed: "You\'re so slow! I could have a nap and still win."', 'laugh B', { set: 'boast' }),
                V('B.flying', '{B} flapped off over the hedges.', 'fly B', { set: 'flew' }),
                D('They were off! Neck and neck!', 'walk A B'),
            ],
            [
                V('#boast & (S.food | S.home)', '{B} stopped at {S} for a snack and a snooze. Zzzz...', 'sleep B', { set: 'nap' }),
                V('#boast', '{B} stopped to admire {S}, and kept on admiring it.', 'tell', { set: 'dawdle' }),
                V('#flew & S.high', '{B} landed on top of {S} and forgot the way.', 'climb B', { set: 'lost' }),
                D('{A} and {B} both stopped at {S} to say hello.', 'tell'),
            ],
            [
                V('#nap', 'Slow and steady, {A} plodded past the sleeping {B.name} and won the race, and a shining cup!', 'cheer A', { end: 'steady', make: 'trophy' }),
                V('#dawdle', '{A} won, and {B} never even noticed.', 'cheer A', { end: 'dawdle' }),
                V('#lost', '{A} won by walking in a straight line.', 'cheer A', { end: 'straight' }),
                V('#flew', '{B} won easily. "Flying is cheating!" said {A}.', 'cry A', { end: 'flew' }),
                V('A.big & !B.big', '{A} won with great big strides.', 'cheer A', { end: 'strides' }),
                D('It was a tie! They shared the prize.', 'cheer A B', { end: 'tie' }),
            ],
        ],
        quests: [
            M('hare-steady', 'Slow and steady wins the race against a boaster.', 'end=steady', ['tortoise', 'hare']),
            Q('hare-flew', 'A flyer wins the race.', 'end=flew', ['scarf']),
            Q('hare-tie', 'A dead heat.', 'end=tie'),
        ],
    },
    {
        id: 'bears', title: 'The Three Bowls', village: 'moss',
        blurb: 'A cottage in the woods, three helpings on the table, and somebody coming home.',
        art: 'the inside of a cozy woodland cottage with a table set with three bowls, three chairs of different sizes and a sunny window',
        slots: [S('G', 'a visitor', 'person'), S('P', 'what is on the table', 'thing'), S('B', 'who lives there', 'beast')],
        beats: [
            [D('{G} wandered into a little cottage in the woods. On the table sat {P}, in three sizes: big, middle and tiny.', 'walk G')],
            [
                V('P.food & G.hungry', '{G} ate the big one, the middle one AND the tiny one.', 'eat G', { set: 'all' }),
                V('P.food', '{G} tried the big one (too hot), the middle one (too cold) and the tiny one: just right!', 'eat G', { set: 'right' }),
                V('P.garment', '{G} tried them all on. The tiny one fitted perfectly.', 'tell', { set: 'right' }),
                D('{G} looked at them, puzzled, and sat down in the tiny chair. CRACK!', 'boom', { set: 'chair' }),
            ],
            [
                V('B.fierce & #all', 'Then home came {B}! "Who\'s been eating my dinner?!" {G} ran for the door!', 'chase B G', { end: 'chased' }),
                V('B.fierce', 'Then home came {B}, growling. {G} jumped out of the window and ran all the way home.', 'flee G', { end: 'fled' }),
                V('B.gentle & #right', 'Home came {B}. "Someone\'s been eating my breakfast... and here they are!" They became the best of friends.', 'love B G', { end: 'friends' }),
                V('#chair & B.big', '{B} came home and fixed the chair with one paw. "Happens all the time."', 'build B', { end: 'fixed' }),
                V('#all', '{B} came home to three empty bowls. {G} felt terrible, and baked a pie to say sorry.', 'cry B', { end: 'pie', make: 'pie' }),
                D('{B} came home, found {G} fast asleep in its bed, and tucked {G} in.', 'sleep G', { end: 'tucked' }),
            ],
            [
                V('end=friends', 'And {G} came round for breakfast every Sunday after that.', 'eat G B'),
                D('And {G} never went into a stranger\'s house again. Probably.', 'walk G'),
            ],
        ],
        quests: [
            M('bears-friends', 'Find the helping that is just right, and make friends with who lives there.', 'end=friends', ['goldilocks', 'babybear']),
            Q('bears-chased', 'Eat everything, and be chased out.', 'end=chased', ['tinychair']),
            Q('bears-pie', 'Say sorry with a pie.', 'end=pie'),
        ],
    },
    {
        id: 'selkie', title: 'The Selkie\'s Coat', village: 'salt',
        blurb: 'On a moonlit beach, someone from the sea leaves a shimmering coat on the rocks.',
        art: 'a moonlit rocky beach with gentle waves, seals on the rocks, a fisher\'s cottage with a lit window and silver light on the sea',
        slots: [S('F', 'who walks the beach', 'person'), S('S', 'who comes from the sea', 'being'), S('C', 'something to give', 'thing')],
        beats: [
            [
                V('S.swimming', 'On a moonlit beach, {S} slipped out of the sea and laid a shimmering sealskin coat on the rocks.', 'enter S', { set: 'sea' }),
                D('On a moonlit beach, {S} sat on the rocks, looking out to sea.', 'enter S'),
            ],
            [
                V('F.greedy | F.wicked', '{F} snatched the coat and hid it. "Now you can\'t go home!"', 'steal F S', { set: 'stolen' }),
                V('F.kind', '{F} saw the coat, and left it well alone.', 'tell', { set: 'kind' }),
                D('{F} tripped over the coat and said "Oops, sorry!"', 'laugh F'),
            ],
            [
                V('#stolen & #sea & C.garment', '{S} found the coat hidden under {C}, put it on, and slipped back into the waves forever.', 'swim S', { end: 'home' }),
                V('#stolen', '{S} cried so hard that {F} gave the coat back, ashamed.', 'cry S', { end: 'returned' }),
                V('#kind & #sea', '{S} was so touched that {S} gave {F} a coat of {F}\'s own, sewn with sea-silver.', 'give S F', { end: 'gift', make: 'sealskin' }),
                V('#kind', '{F} and {S} watched the moon together, saying nothing at all.', 'love F S', { end: 'moon' }),
                V('C.food', '{F} offered {S} {C}. {S} would have preferred fish.', 'eat S', { end: 'fish' }),
                D('{S} and {F} talked till dawn about the sea and the land.', 'tell', { end: 'talk' }),
            ],
            [
                V('end=gift', 'And every year after, the seals came to sing outside {F}\'s window at night.', 'sing'),
                D('The waves came in, and went out again.', 'splash'),
            ],
        ],
        quests: [
            M('selkie-gift', 'Leave a selkie\'s coat alone, and be given a gift from the sea.', 'end=gift', ['selkie', 'seal']),
            Q('selkie-home', 'A stolen coat finds its way home.', 'end=home'),
            Q('selkie-fish', 'Offer someone from the sea the wrong snack.', 'end=fish'),
        ],
    },
    {
        id: 'cold', title: 'The Dragon Who Lost Its Fire', village: 'ember',
        blurb: 'Atchoo! The dragon has a cold, and the whole mountain is getting chilly.',
        art: 'a dragon\'s cave high on a snowy mountain, its fire pit gone cold, icicles at the entrance and a village far below',
        slots: [S('D', 'someone with a cold', 'beast'), S('H', 'a helper', 'person'), S('T', 'a remedy', 'thing magic')],
        beats: [
            [
                V('D.fire', '{D} opened its mouth to roar, and out came... a tiny puff of smoke. Atchoo! It had a cold.', 'cry D', { set: 'cold' }),
                D('{D} had never once breathed fire, and today it was fed up about it.', 'cry D'),
            ],
            [
                V('T.hot | T.fire', '{H} brought {T}. "Try this!"', 'give H D', { set: 'hot' }),
                V('T.food', '{H} brought {T} and a blanket.', 'give H D', { set: 'soup' }),
                V('T.garment', '{H} wrapped {D} up snugly in {T}.', 'give H D', { set: 'cosy' }),
                D('{H} brought {T}, which was no help at all, but it was the thought that counted.', 'give H D'),
            ],
            [
                V('#cold & #hot', '{D} swallowed it... and WHOOSH! A blast of fire lit up the whole valley! The cold was gone!', 'burn D', { end: 'fire' }),
                V('#hot', '{D} swallowed it, hiccupped, and blew a perfect smoke ring.', 'spark D', { end: 'ring' }),
                V('#soup', '{D} had a mug of something warm and felt much better, though not at all fiery.', 'eat D', { end: 'soup', make: 'hotcocoa' }),
                V('#cosy', '{D} fell asleep, warm and snug, and woke up feeling fine.', 'sleep D', { end: 'nap' }),
                V('#cold', 'ATCHOO! {D} sneezed so hard that {H} was blown into the next valley.', 'boom D', { end: 'sneeze' }),
                D('{D} decided it didn\'t need fire after all. It could hum instead.', 'sing D', { end: 'hum' }),
            ],
            [
                V('end=fire', 'And the miners of Emberpeak were warm all winter long.', 'cheer H D'),
                D('Get well soon!', 'tell'),
            ],
        ],
        quests: [
            M('cold-fire', 'Cure a dragon\'s cold with something hot.', 'end=fire'),
            Q('cold-sneeze', 'Get blown away by a dragon\'s sneeze.', 'end=sneeze'),
            Q('cold-soup', 'Make something warm to drink.', 'end=soup'),
        ],
    },
    {
        id: 'pea', title: 'The Princess and the Pea', village: 'glimmer',
        blurb: 'Is the visitor a real princess? Hide something under the mattresses and find out.',
        art: 'a grand castle bedroom on a stormy night with a ridiculously tall stack of colourful mattresses, a ladder and a candle',
        slots: [S('Q', 'the one who tests', 'person'), S('P', 'the visitor', 'person'), S('T', 'something to hide', 'thing')],
        beats: [
            [D('One stormy night, {P} knocked at the castle door. "I\'m a real princess!" {Q} raised an eyebrow.', 'enter P')],
            [D('{Q} hid {T} under twenty mattresses and twenty feather beds.', 'build Q', { make: 'mattresstower' })],
            [
                V('T.small & P.royal', 'In the morning {P} yawned: "I didn\'t sleep a wink! Something tiny was poking me!" A real princess!', 'cry P', { end: 'real' }),
                V('T.small', '{P} slept like a log. "Not a princess, then," said {Q}. "But a very good sleeper."', 'sleep P', { end: 'sleeper' }),
                V('T.big | T.stone', '{P} rolled right off the top of the pile! Something lumpy was under there.', 'boom P', { end: 'lumpy' }),
                V('T.music', 'All night the mattresses went "ding!" whenever {P} turned over.', 'sing', { end: 'ding' }),
                V('T.food', 'In the morning there was jam all through the mattresses.', 'laugh', { end: 'jam' }),
                D('{P} climbed the tower of mattresses and slept beautifully.', 'sleep P', { end: 'slept' }),
            ],
            [
                V('end=real', '{Q} gave {P} a crown, and the pea was put in a museum.', 'cheer Q P'),
                D('And it stopped raining, eventually.', 'tell'),
            ],
        ],
        quests: [
            M('pea-real', 'Prove a real princess with something tiny.', 'end=real', ['nightcap']),
            Q('pea-sleeper', 'Sleep like a log on a tiny lump.', 'end=sleeper'),
            Q('pea-ding', 'Hide something musical under the mattresses.', 'end=ding'),
        ],
    },
    {
        id: 'snowqueen', title: 'The Snow Queen\'s Splinter', village: 'witch',
        blurb: 'A splinter of ice has frozen someone\'s heart. Who will cross the snow to bring them home?',
        art: 'a glittering ice palace across a vast snowy plain under the northern lights, a lone set of footprints leading to it',
        slots: [S('R', 'a rescuer', 'person'), S('K', 'a friend with a frozen heart', 'person'), S('W', 'something warm', 'thing magic')],
        beats: [
            [D('A splinter of the Snow Queen\'s mirror flew into {K}\'s eye, and {K}\'s heart turned cold as ice. Off went {K} to the Snow Queen\'s palace.', 'freeze K')],
            [
                V('R.child & R.brave', '{R} set off barefoot across the snow to bring {K} home.', 'walk R', { set: 'brave' }),
                V('R.brave', '{R} set off across the snow on a borrowed reindeer.', 'walk R', { set: 'brave' }),
                D('{R} set off, shivering, then went back for a coat.', 'walk R', { set: 'coat' }),
            ],
            [
                V('#brave & (W.love | W.kind)', 'At the ice palace, {R} hugged {K} and wept, and the warm tears melted the splinter right out!', 'love R K', { end: 'melted', make: 'icesplinter' }),
                V('W.fire | W.hot', '{R} used {W}, and the ice palace began to drip, drip, drip...', 'burn', { end: 'thaw' }),
                V('W.food', '{R} gave {K} {W}. It froze solid.', 'freeze', { end: 'frozen' }),
                V('#coat', 'By the time {R} came back with a coat, {K} had built a snowman and felt much better.', 'build K', { end: 'snowman' }),
                D('{R} and {K} stayed at the palace and learned to ice skate.', 'dance R K', { end: 'skate' }),
            ],
            [
                V('end=melted', 'They walked home together, and everywhere they went, it turned to spring.', 'cheer R K'),
                D('The Snow Queen watched from her window, and almost smiled.', 'tell'),
            ],
        ],
        quests: [
            M('snow-melted', 'A brave friend melts a frozen heart with love.', 'end=melted', ['gerda', 'kai']),
            Q('snow-thaw', 'Melt the ice palace.', 'end=thaw', ['reindeer']),
            Q('snow-skate', 'Stay for the ice skating.', 'end=skate', ['iceskates']),
        ],
    },
];
