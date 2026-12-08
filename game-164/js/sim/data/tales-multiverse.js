// StoryCrafter — the Multiverse's tales and places: the last book, where every book's stickers mix. Pure data.
// The tale language is in tales.js and ../story.js. Every id here starts with mv- so no book's ids clash.
//
// Every sticker carries its book's genre tag (fable, scifi, moonlit, nautical, multi; see elements.js), so these tales
// can ask whether two stickers come from the same book. same('A', 'B') and other('A', 'B') write those tests.

import { V, D, S, Q, M } from './dsl.js';
import { TRANSFORM } from './maps.js';

const GENRES = ['fable', 'scifi', 'moonlit', 'nautical', 'multi'];
/** Slots a and b hold stickers from the same book. */
const same = (a, b) => '(' + GENRES.map((g) => `${a}.${g} & ${b}.${g}`).join(' | ') + ')';
/** Slots a and b hold stickers from different books. */
const other = (a, b) => `!${same(a, b)}`;
/** Some slot in `keys` holds a sticker from book genre g. */
const any = (keys, g) => '(' + keys.map((k) => `${k}.${g}`).join(' | ') + ')';
/** Either way round: slot A is x and B is y, or the other way. */
const pair = (x, y) => `(${x('A')} & ${y('B')} | ${x('B')} & ${y('A')})`;
const is = (id) => (k) => `${k}=${id}`;
const tag = (t) => (k) => `${k}.${t}`;

// What the Mirror Pool's twins are: the opposite of the one who looks in.
const MIRROR = {
    witch: 'goodwitch', evilqueen: 'goodwitch', seawitch: 'goodwitch', boghag: 'goodwitch', dragon: 'shydragon',
    villain: 'kindvillain', sorcerer: 'kindvillain', ghost: 'happyghost', ghostgirl: 'happyghost', pirate: 'nicepirate',
    redbeard: 'nicepirate', robot: 'grumpyrobot', evilbot: 'robot', '*': '',
};

// The Mix-Up Machine's recipes, most particular first. Each makes a hybrid of A and B.
const MIX = [
    [pair(is('kraken'), tag('space')), 'krakennaut'],
    [pair(is('dragon'), tag('robot')), 'robotdragon'],
    [pair(is('dragon'), tag('tech')), 'dragonrocket'],
    [pair(is('wolf'), tag('robot')), 'cyberwolf'],
    [pair(is('mummy'), tag('royal')), 'mummypharaoh'],
    [pair(is('skeleton'), tag('pirate')), 'skeletonpirate'],
    [pair(is('jellyfish'), tag('undead')), 'jellyghost'],
    [pair(is('frog'), tag('alien')), 'frogalien'],
    [pair(is('unicorn'), tag('pirate')), 'pirateunicorn'],
    [pair(tag('pirate'), (k) => `(${k}.space | ${k}.alien)`), 'spacepirate'],
    [pair(tag('undead'), tag('royal')), 'vampireprincess'],
    [pair(tag('undead'), tag('brave')), 'ghostknight'],
    [pair(tag('alien'), tag('magical')), 'alienwitch'],
    [pair(tag('robot'), tag('magical')), 'wizardbot'],
    [pair(tag('robot'), tag('brave')), 'robotknight'],
    [pair(tag('swimming'), tag('space')), 'mermaidastronaut'],
];

export const TALES = [
    // =================================================================== THE CROSSROADS
    {
        id: 'mv-portal', title: 'Through the Portal', village: 'crossroads',
        blurb: 'A door in the middle of nowhere. Step through into another book, and see what it makes of you.',
        art: 'a lone open wooden door standing in a meadow at the crossroads of four paths, bright light and stars pouring through it',
        slots: [S('A', 'a traveller', 'being'), S('L', 'the world beyond the door', 'place'), S('T', 'something to bring', 'thing')],
        beats: [
            [D('A door appeared in the middle of nowhere. {A} took a deep breath and stepped through...', 'walk A')],
            [
                V(same('A', 'L'), '...and came out somewhere very familiar: {L}. "Huh. Home again."', 'tell', { set: 'home' }),
                V('L.scifi', '...into {L}, where everything beeped and the sky was full of rockets!', 'appear A', { set: 'space' }),
                V('L.moonlit', '...into {L}, where it was always midnight and something was howling.', 'appear A', { set: 'spooky' }),
                V('L.nautical', '...into {L}, where the air smelled of salt and someone shouted "Ahoy!"', 'appear A', { set: 'sea' }),
                V('L.fable', '...into {L}, where a castle stood on a hill and a dragon was napping.', 'appear A', { set: 'fairy' }),
                D('...into {L}, which was a little bit of every story at once.', 'appear A'),
            ],
            [
                V('#space & A.brave & A.person', 'A friendly robot fitted {A} with chrome armour and a jet-powered lance. A Robot Knight!', 'morph A', { end: 'knight', make: 'robotknight', morph: 'A' }),
                V('#space & A.pirate', 'Someone handed {A} a spacesuit. "Arr! A Space Pirate at last!"', 'morph A', { end: 'spacepirate', make: 'spacepirate', morph: 'A' }),
                V('#spooky & A.royal & A.woman', 'A bat landed on {A}\'s tiara and whispered a secret. {A} grew tiny pink fangs!', 'morph A', { end: 'vampire', make: 'vampireprincess', morph: 'A' }),
                V('#spooky & A.brave', 'A ghostly wind blew through {A}... and {A} became a glowing Ghost Knight!', 'morph A', { end: 'ghost', make: 'ghostknight', morph: 'A' }),
                V('#sea & A.mount', 'A pirate gave {A} an eyepatch and a hat. Arr!', 'morph A', { end: 'unicorn', make: 'pirateunicorn', morph: 'A' }),
                V('#fairy & A.robot', 'A wizard tapped {A} with a wand, and {A} grew a beard and a pointed hat!', 'morph A', { end: 'wizard', make: 'wizardbot', morph: 'A' }),
                V('#home', '{A} gave {T} to a neighbour and went straight back through the door.', 'give A', { end: 'home' }),
                V('T.food', '{A} shared {T} with the locals, who had never tasted anything like it!', 'eat A', { end: 'shared' }),
                V('T.tech & !#space', 'The locals thought {T} was magic, and made {A} their wizard!', 'magic A', { end: 'magic' }),
                D('{A} looked around, waved hello, and had a wonderful holiday.', 'cheer A', { end: 'holiday' }),
            ],
            [
                V('end=home', 'There\'s no place like home. Even in the multiverse.', 'tell'),
                D('And the door closed behind them with a soft click, ready for next time.', 'tell'),
            ],
        ],
        quests: [
            M('mv-portal-main', 'A brave hero steps into a world of rockets, and comes back a Robot Knight.', 'made=robotknight', ['castleinspace']),
            Q('mv-portal-pirate', 'A pirate goes to space.', 'made=spacepirate', ['stargalleon']),
            Q('mv-portal-vampire', 'A princess visits the world of monsters.', 'made=vampireprincess', ['hauntedrocket']),
            Q('mv-portal-unicorn', 'A steed joins the pirates.', 'made=pirateunicorn'),
            Q('mv-portal-wizard', 'A robot visits the fairy-tale kingdom.', 'made=wizardbot'),
        ],
    },
    {
        id: 'mv-mixup', title: 'The Mix-Up Machine', village: 'crossroads',
        blurb: 'Two stickers in, one sticker out. What do you get when you mix a dragon with a robot?',
        art: 'a whimsical workshop at a crossroads with a huge brass machine with two funnels, pipes, gears, dials and a chute, sparks and glitter',
        slots: [S('A', 'one thing to mix', 'being'), S('B', 'another thing to mix', 'being'), S('P', 'something to power it', 'magic thing')],
        beats: [
            [D('In the Crossroads workshop stood the Mix-Up Machine. {A} climbed in the left funnel, and {B} climbed in the right.', 'enter A B')],
            [
                V('P.tech | P.magic', '{P} powered it up. Whirr... clunk... DING!', 'magic', { set: 'on' }),
                D('{P} didn\'t power anything. The machine just sat there, so {A} and {B} climbed back out.', 'tell'),
            ],
            [
                ...MIX.map(([cond, id]) => V(`#on & ${cond}`, 'Out of the chute tumbled {made}!', 'morph A', { end: id, make: id, morph: 'A' })),
                V(`#on & ${same('A', 'B')}`, 'Out tumbled {A} and {B} again, holding hands. "Same book," sighed the machine. "Nothing to mix."', 'tell', { end: 'same' }),
                V('#on', 'Out came something with {A}\'s head and {B}\'s feet. It waddled off, delighted.', 'laugh', { end: 'mixed' }),
                D('"Maybe plug it in?" said {B}.', 'tell', { end: 'nothing' }),
            ],
            [
                V('end=mixed', 'Nobody knew what to call it, so they called it Steve.', 'laugh'),
                D('The Mix-Up Machine went DING again, pleased with itself.', 'spark'),
            ],
        ],
        quests: [
            M('mv-mixup-main', 'Mix a pirate with someone from outer space.', 'made=spacepirate', ['candyplanet']),
            Q('mv-mix-dragon', 'Give a dragon a rocket engine.', 'made=dragonrocket', ['pumpkincoach']),
            Q('mv-mix-clock', 'Mix a dragon with a robot.', 'made=robotdragon'),
            Q('mv-mix-kraken', 'Send the kraken to space.', 'made=krakennaut'),
            Q('mv-mix-wolf', 'Mix a wolf with a robot.', 'made=cyberwolf'),
            Q('mv-mix-pharaoh', 'Mix a mummy with royalty.', 'made=mummypharaoh'),
            Q('mv-mix-bones', 'Mix a skeleton with a pirate.', 'made=skeletonpirate'),
            Q('mv-mix-jelly', 'Mix a jellyfish with a ghost.', 'made=jellyghost'),
            Q('mv-mix-frog', 'Mix a frog with an alien.', 'made=frogalien'),
            Q('mv-mix-witch', 'Mix an alien with magic.', 'made=alienwitch'),
            Q('mv-mix-mermaid', 'Mix a swimmer with outer space.', 'made=mermaidastronaut'),
            Q('mv-mix-steve', 'Make something nobody can name.', 'end=mixed'),
        ],
    },
    {
        id: 'mv-teaparty', title: 'The Multiverse Tea Party', village: 'crossroads',
        blurb: 'Three guests for tea. The more different their books, the better the stories.',
        art: 'a long garden tea table at a crossroads signpost with mismatched teacups, cake stands and lanterns, four different skies meeting overhead',
        slots: [S('A', 'a guest', 'being'), S('B', 'another guest', 'being'), S('C', 'a third guest', 'being'), S('T', 'a treat', 'thing')],
        beats: [
            [D('The Grand Librarian laid a long table at the Crossroads, and three guests came to tea: {A}, {B} and {C}.', 'enter A B C')],
            [
                V(`${same('A', 'B')} & ${same('B', 'C')}`, 'All three came from the very same book.', 'tell', { set: 'all' }),
                V(`${other('A', 'B')} & ${other('B', 'C')} & ${other('A', 'C')}`, 'Three guests from three different books! The teacups rattled with excitement.', 'cheer', { set: 'three' }),
                D('Two of them came from the same book, and one from somewhere else entirely.', 'tell'),
            ],
            [
                V('#three & T.food', 'They passed {T} round, and swapped stories from three different worlds until the moon came up.', 'eat A B C', { end: 'stories' }),
                V('#three', 'They didn\'t understand each other at all, and laughed about it all afternoon.', 'laugh A B C', { end: 'laugh' }),
                V('#all', '"This is just like home," said {A}. They were a bit bored, to be honest.', 'tell', { end: 'bored' }),
                V('T.food & (A.hungry | B.hungry | C.hungry)', 'Someone ate all of {T} before anyone else could get a bite. Typical.', 'eat', { end: 'gobbled' }),
                V('T.food', 'Two of them had a lovely chat over {T}, and one felt left out.', 'cry', { end: 'leftout' }),
                D('There was nothing to eat but {T}. Everyone went home hungry.', 'cry', { end: 'hungry' }),
            ],
            [
                V('end=stories', 'And that was how the Multiverse Story Club began, with a cake from every world.', 'cheer A B C', { make: 'everycake' }),
                D('The Librarian tidied up the cups.', 'tell'),
            ],
        ],
        quests: [
            M('mv-tea-main', 'Guests from three different books share a treat and their stories.', 'end=stories'),
            Q('mv-tea-bored', 'Invite three guests from the same book.', 'end=bored'),
            Q('mv-tea-gobbled', 'A hungry guest eats everything.', 'end=gobbled'),
        ],
    },
    {
        id: 'mv-everything', title: 'The Everything Tale', village: 'crossroads', free: true,
        blurb: 'Free play: a hero, a friend, a foe, a treasure, a world and a magic, from any book at all.',
        art: 'a landscape stitched from every book: a castle on a hill, a rocket pad, a haunted manor and a pirate cove under a sky half day and half starry night',
        slots: [S('H', 'a hero', 'being'), S('F', 'a friend', 'being'), S('X', 'a foe', 'being'), S('T', 'a treasure', 'thing'), S('L', 'a world', 'place'), S('M', 'a magic', 'magic')],
        beats: [
            [
                V('L.scifi', 'Once upon a time, out among the stars on {L}, there lived {H}.', 'enter H'),
                V('L.moonlit', 'Once upon a midnight, in {L}, there lived {H}.', 'enter H'),
                V('L.nautical', 'Once upon a tide, on {L}, there lived {H}.', 'enter H'),
                V('L.multi', 'Once upon every time at once, in {L}, there lived {H}.', 'enter H'),
                D('Once upon a time, in {L}, there lived {H}.', 'enter H'),
            ],
            [
                V(other('H', 'F'), '{H}\'s best friend was {F}, who came from another story entirely.', 'enter F', { set: 'cross' }),
                D('{H}\'s best friend was {F}.', 'enter F'),
            ],
            [
                V('X.wicked | X.fierce', 'One day {X} stole {T}! "{X.says}"', 'steal X', { set: 'foe' }),
                D('One day {X} borrowed {T} and forgot to give it back.', 'walk X', { set: 'mild' }),
            ],
            [
                V('M.portal', '{H} opened {M}, and {X} fell into a completely different story!', 'magic H', { end: 'portal' }),
                V('M.tech', '{H} zapped {X} with {M}. Bzzt! {T} came flying back.', 'boom X', { end: 'zapped' }),
                V('M.spooky', '{H} used {M}, and {X} was so spooked that {T} came flying back.', 'boom X', { end: 'spooked' }),
                V('M.water', '{H} called up {M}, and a great wave washed {T} home.', 'splash', { end: 'wave' }),
                V('M.love', '{H} cast {M}, and {X} was so overcome with love that {X} gave {T} back with a kiss.', 'love X H', { end: 'love' }),
                V('M.transform', '{H} cast {M}, and {X} turned into {made}!', 'morph X', { end: 'changed', make: { of: 'X', map: TRANSFORM }, morph: 'X' }),
                V('M.sleep', '{H} cast {M}, and {X} curled up and snored, and {H} took {T} home.', 'sleep X', { end: 'sleep' }),
                D('{H} used {M}, and everyone was so astonished that they forgot what they were fighting about.', 'spark H', { end: 'astonish' }),
            ],
            [
                V('#cross & #foe', 'And {H} and {F} lived happily ever after, in two stories at once. The end.', 'cheer H F'),
                V('#mild', 'And they all had tea together. The end.', 'cheer H F X'),
                D('And {H} and {F} lived happily ever after. The end.', 'cheer H F'),
            ],
        ],
        quests: [
            Q('mv-every-cross', 'Tell a tale whose hero and friend come from different books.', '#cross & #foe', ['everyink']),
            Q('mv-every-portal', 'Throw a foe into another story through a portal.', 'end=portal'),
        ],
    },

    // =================================================================== THE MIRRORVERSE
    {
        id: 'mv-mirror', title: 'The Mirror Twin', village: 'mirrorverse',
        blurb: 'Look into the Mirror Pool, and your opposite climbs out.',
        art: 'a perfectly still silver pool in a crystal glade where everything is reflected upside down, with an upside-down castle in the sky',
        slots: [S('A', 'someone who looks in', 'being'), S('G', 'a gift for the twin', 'thing')],
        beats: [
            [D('{A} bent over the Mirror Pool, and the reflection climbed right out!', 'appear A')],
            [
                V('A.wicked', 'It was {A}\'s mirror twin, and it was... NICE! "Hello! Lovely day!"', 'appear', { set: 'nice', make: { of: 'A', map: MIRROR } }),
                V('A.kind', 'It was {A}\'s mirror twin, and it was rather grumpy.', 'appear', { set: 'grumpy', make: { of: 'A', map: MIRROR } }),
                V('A.fierce', 'It was {A}\'s mirror twin, and it was terribly shy.', 'hide', { set: 'shy', make: { of: 'A', map: MIRROR } }),
                D('It was {A}\'s mirror twin, and it did everything backwards.', 'appear', { make: { of: 'A', map: MIRROR } }),
            ],
            [
                V('#nice & G.food', '{A} and the twin shared {G}. {A} found that being nice was rather fun.', 'eat A', { end: 'nicer' }),
                V('#nice', 'The twin was so nice that {A} got embarrassed and went home.', 'flee A', { end: 'embarrassed' }),
                V('#grumpy & G.music', '{A} played {G}, and the grumpy twin cracked a smile.', 'sing A', { end: 'smile' }),
                V('#grumpy', 'The twin stomped back into the pool in a huff.', 'splash', { end: 'huff' }),
                V('#shy', '{A} held out {G}, and the shy twin crept closer.', 'give A', { end: 'friends' }),
                V('G.glass', '{A} held up {G}, and now there were THREE of them!', 'spark', { end: 'three' }),
                D('They walked backwards together all the way home, which took ages.', 'walk A', { end: 'backwards' }),
            ],
            [D('And sometimes, if you look into the Mirror Pool, the twin still waves.', 'tell')],
        ],
        quests: [
            M('mv-mirror-main', 'Share a snack with the nice mirror twin of someone wicked.', 'end=nicer'),
            Q('mv-mirror-shy', 'Coax a shy twin out with a gift.', 'end=friends'),
            Q('mv-mirror-three', 'Make a twin of a twin.', 'end=three'),
        ],
    },
    {
        id: 'mv-swap', title: 'The Story Swap', village: 'mirrorverse',
        blurb: 'Two heroes wake up in each other\'s stories. How does the first one get on?',
        art: 'a bedroom split down the middle: one half a fairy-tale castle chamber, the other a starship cabin, a portal glowing between',
        slots: [S('A', 'one hero', 'person'), S('B', 'another hero', 'person'), S('P', 'where it all happens', 'place')],
        beats: [
            [D('One morning, {A} and {B} woke up in each other\'s stories!', 'boom')],
            [
                V(same('A', 'B'), 'But their stories were so alike that nobody noticed.', 'tell', { set: 'same' }),
                V('B.scifi', '{A} was flying a starship! Which button was "go"?', 'fly A', { set: 'space' }),
                V('B.moonlit', '{A} was hosting a vampire\'s dinner party, at midnight!', 'enter A', { set: 'spooky' }),
                V('B.nautical', '{A} was captain of a pirate ship! "Er... arr?"', 'sail A', { set: 'sea' }),
                V('B.fable', '{A} was at a royal ball, in glass slippers!', 'dance A', { set: 'ball' }),
                D('{A} was somewhere very strange indeed.', 'tell'),
            ],
            [
                V('#same', 'They had a quiet day at {P} instead.', 'tell', { end: 'quiet' }),
                V('#space & A.tech', '{A} flew it perfectly. "I always wanted to do this!"', 'fly A', { end: 'natural' }),
                V('#space', '{A} pressed every button and landed at {P}, upside down.', 'boom', { end: 'crash' }),
                V('#spooky & A.brave', '{A} was the bravest dinner host the manor had ever had.', 'cheer A', { end: 'host' }),
                V('#spooky', '{A} screamed and hid under the table at {P}.', 'hide A', { end: 'hid' }),
                V('#sea & A.swimming', '{A} jumped overboard and swam to {P}. Best day ever.', 'swim A', { end: 'swim' }),
                V('#sea', '{A} steered the ship straight into {P}. CRUNCH.', 'boom', { end: 'aground' }),
                V('#ball & A.robot', '{A} danced the robot at the royal ball. Everyone copied!', 'dance A', { end: 'robotdance' }),
                V('#ball', '{A} lost a glass slipper on the steps of {P}, and a prince came looking.', 'dance A', { end: 'slipper' }),
                D('{A} made the best of it at {P}.', 'cheer A', { end: 'best' }),
            ],
            [D('And meanwhile, {B} was having the time of their life in the other story.', 'cheer B')],
        ],
        quests: [
            M('mv-swap-main', 'A robot wakes up at a royal ball.', 'end=robotdance'),
            Q('mv-swap-host', 'A brave hero hosts a midnight dinner for monsters.', 'end=host'),
            Q('mv-swap-crash', 'Press every button on a starship.', 'end=crash'),
        ],
    },
    {
        id: 'mv-villains', title: 'The Villains\' Club', village: 'mirrorverse',
        blurb: 'Villains from different books meet in a secret lair. Twice the plans! Who foils them?',
        art: 'a secret villains\' lair between worlds with a round table, a big map of every book, spooky candles and a portal in the wall',
        slots: [S('X', 'a villain', 'person'), S('Y', 'another villain', 'being'), S('H', 'a hero', 'being')],
        beats: [
            [
                V('X.wicked & Y.wicked', '{X} and {Y} met in a secret lair between the worlds. "Let us team up!"', 'enter X Y', { set: 'team' }),
                V('X.wicked', '{X} wanted to start a Villains\' Club, but {Y} only came for the biscuits.', 'enter X Y', { set: 'biscuits' }),
                D('{X} tried to start a Villains\' Club, but nobody was very wicked.', 'enter X Y', { set: 'nice' }),
            ],
            [
                V(`#team & ${other('X', 'Y')}`, 'They came from different books, so they had twice the evil plans!', 'laugh X Y', { set: 'twice' }),
                V('#team', 'They came from the same book and kept agreeing with each other. Boring.', 'tell'),
                D('They had a meeting. There were minutes.', 'tell'),
            ],
            [
                V('#twice & H.brave', 'Then {H} burst in and tangled their plans so that each villain foiled the other!', 'trick H X Y', { end: 'foiled' }),
                V('#twice & H.trickster', '{H} swapped their plans while they weren\'t looking. Chaos!', 'trick H', { end: 'swapped' }),
                V('#twice', 'Their plans went wrong all by themselves.', 'boom X Y', { end: 'oops' }),
                V('#biscuits', '{H} brought more biscuits, and the Club became a Bakery.', 'eat X Y', { end: 'bakery' }),
                V('#nice', '{H} joined too, and the Villains\' Club became a Knitting Circle.', 'cheer', { end: 'knitting' }),
                V('H.brave', '{H} told them both off, and they went home.', 'roar H', { end: 'told' }),
                D('{H} watched, eating popcorn.', 'eat H', { end: 'popcorn' }),
            ],
            [
                V('end=foiled', 'And the multiverse was safe, for now.', 'cheer H'),
                D('The secret lair was very quiet after that.', 'tell'),
            ],
        ],
        quests: [
            M('mv-villains-main', 'Villains from two books team up, and a brave hero foils them both.', 'end=foiled'),
            Q('mv-villains-bakery', 'Turn a villains\' club into a bakery.', 'end=bakery'),
            Q('mv-villains-knit', 'Start a villains\' club with nobody wicked.', 'end=knitting'),
        ],
    },
    {
        id: 'mv-upside', title: 'The Upside-Down Day', village: 'mirrorverse',
        blurb: 'In the Mirrorverse, one morning, everything falls UP. Hold on to something!',
        art: 'a topsy-turvy village where houses, trees and a duck pond float upside down in the sky above a grassy meadow',
        slots: [S('A', 'someone', 'being'), S('H', 'something to hold on to', 'thing'), S('L', 'where they drift', 'place')],
        beats: [
            [D('In the Mirrorverse, one morning, everything fell UP!', 'boom')],
            [
                V('A.flying', '{A} didn\'t mind at all, and flew the right way up.', 'fly A'),
                V('H.stone | H.gold | H=anchor', '{A} held on tight to {H}, which was heavy enough to keep {A} down.', 'tell', { set: 'heavy' }),
                V('A.big | A.giant', '{A} was much too heavy to fall up.', 'tell', { set: 'heavy' }),
                D('{A} floated up, up, up, still clutching {H}.', 'fly A', { set: 'float' }),
            ],
            [
                V('#float & L.high', '{A} bumped gently against the top of {L} and stuck there.', 'climb A', { end: 'stuck' }),
                V('#float & L.space', '{A} floated all the way to {L}!', 'fly A', { end: 'space' }),
                V('#float', '{A} drifted over {L} and waved at everyone below.', 'fly A', { end: 'drift' }),
                V('#heavy', '{A} walked about rescuing everybody else, one by one, on a long string.', 'cheer A', { end: 'rescuer' }),
                D('{A} gave flying lessons all day long.', 'fly A', { end: 'lessons' }),
            ],
            [D('At teatime, everything fell back DOWN again. Bump.', 'boom')],
        ],
        quests: [
            M('mv-upside-main', 'Keep your feet on the ground and rescue everyone.', 'end=rescuer'),
            Q('mv-upside-space', 'Float all the way to outer space.', 'end=space'),
            Q('mv-upside-stuck', 'Get stuck to the top of something tall.', 'end=stuck'),
        ],
    },

    // =================================================================== THE JUMBLE
    {
        id: 'mv-zoo', title: 'The Zoo of Everywhere', village: 'jumble',
        blurb: 'Creatures from every book, in one zoo. Who shares a pen with whom?',
        art: 'a cheerful patchwork zoo with pens from every world: a castle moat, a moon crater, a spooky swamp and a rock pool, and a little ticket booth',
        slots: [S('K', 'the zookeeper', 'person'), S('A', 'a creature', 'beast'), S('B', 'another creature', 'beast')],
        beats: [
            [D('{K} looked after the Zoo of Everywhere, with creatures from every book.', 'enter K')],
            [
                V(`${other('A', 'B')} & (A.fierce | B.fierce)`, '{A} and {B} came from different books and had never met. Someone growled.', 'roar', { set: 'clash' }),
                V(other('A', 'B'), '{A} and {B} came from different books, and sniffed each other curiously.', 'enter A B', { set: 'curious' }),
                D('{A} and {B} were old friends from the same book.', 'love A B', { set: 'friends' }),
            ],
            [
                V('#clash & K.brave', '{K} stepped between them with a bucket of snacks. Peace!', 'give K', { end: 'snacks' }),
                V('#clash', '{A} and {B} chased each other round the whole zoo, and {K} chased both of them.', 'chase A B', { end: 'chase' }),
                V('#curious & (A.flying | B.flying)', 'One gave the other a ride, high over the zoo.', 'fly A B', { end: 'ride' }),
                V('#curious', 'By morning they were sharing a pen, and a blanket.', 'sleep A B', { end: 'pals' }),
                V('#friends & (A.small | B.small)', 'They escaped through a tiny hole in the fence. {K} found them at the ice-cream stand.', 'flee A B', { end: 'escape' }),
                D('They played all day, and {K} put up a sign: BEST FRIENDS.', 'cheer A B', { end: 'sign' }),
            ],
            [D('The Zoo of Everywhere got one more visitor every day.', 'tell')],
        ],
        quests: [
            M('mv-zoo-main', 'Two gentle creatures from different books become pals.', 'end=pals'),
            Q('mv-zoo-ride', 'One creature gives another a ride.', 'end=ride'),
            Q('mv-zoo-escape', 'Two small friends escape for ice cream.', 'end=escape'),
        ],
    },
    {
        id: 'mv-bakeoff', title: 'The Great Multiverse Bake-Off', village: 'jumble',
        blurb: 'One hour, two ingredients, from as many books as you dare.',
        art: 'a big striped tent with baking stations, mixing bowls, ovens and bunting, cakes on stands and judges\' chairs',
        slots: [S('B', 'a baker', 'person'), S('I', 'an ingredient', 'thing'), S('J', 'another ingredient', 'thing')],
        beats: [
            [D('It was the Great Multiverse Bake-Off, and {B} had one hour!', 'enter B')],
            [
                V(`I.food & J.food & ${other('I', 'J')}`, '{B} mixed {I} with {J}. Two worlds of flavour!', 'build B', { set: 'fusion' }),
                V('I.food & J.food', '{B} mixed {I} and {J}. A classic.', 'build B', { set: 'classic' }),
                V('I.food | J.food', '{B} baked {I} and {J} together. An interesting choice.', 'build B', { set: 'odd' }),
                D('{B} tried to bake {I} and {J}. Neither of them was food.', 'build B'),
            ],
            [
                V('#fusion & B.humble', 'The judges took one bite and gasped. A cake with a layer from every world: the Every-Cake!', 'cheer B', { end: 'winner', make: 'everycake' }),
                V('#fusion', 'The judges loved it! Second place!', 'cheer B', { end: 'second' }),
                V('#classic', 'The judges said it was "nice". Just nice.', 'tell', { end: 'nice' }),
                V('#odd & (I.tech | J.tech)', 'The cake beeped when you cut it.', 'spark', { end: 'beeping' }),
                V('#odd', 'The judges were very brave about it.', 'eat', { end: 'brave' }),
                D('It came out of the oven exactly as it went in.', 'cry B', { end: 'raw' }),
            ],
            [D('And everyone got a slice of something.', 'eat')],
        ],
        quests: [
            M('mv-bake-main', 'A humble baker mixes foods from two books, and wins.', 'end=winner'),
            Q('mv-bake-beep', 'Bake a cake that beeps.', 'end=beeping'),
            Q('mv-bake-raw', 'Bake something that isn\'t food at all.', 'end=raw'),
        ],
    },
    {
        id: 'mv-race', title: 'The Race Across the Worlds', village: 'jumble',
        blurb: 'Through a castle, a nebula, a graveyard and a whirlpool. What will you ride?',
        art: 'a winding race track that runs from a fairy-tale castle through a starry nebula, a graveyard and a whirlpool, flags and a finish line',
        slots: [S('R', 'a racer', 'person'), S('V', 'a ride', 'beast place'), S('X', 'a shortcut', 'magic thing')],
        beats: [
            [D('The Race Across the Worlds began at the Crossroads: through a castle, a nebula, a graveyard and a whirlpool!', 'walk R')],
            [
                V('V.hybrid', '{R} rode {V}, which was built for every world at once!', 'fly R V', { set: 'all' }),
                V('V.flying', '{R} flew {V} over the castle and the graveyard, but got soaked in the whirlpool.', 'fly R V', { set: 'wet' }),
                V('V.swimming', '{R} swam {V} through the whirlpool easily, but couldn\'t climb the castle.', 'swim R V'),
                V('V.vessel', '{R} sailed {V} as far as it could go.', 'sail R'),
                D('{R} rode {V} at a gentle plod.', 'walk R V', { set: 'slow' }),
            ],
            [
                V('#all', '{R} crossed every world without stopping, and won by a mile!', 'cheer R', { end: 'won' }),
                V('X.portal', '{R} opened {X} and took a shortcut straight to the finish! Is that allowed? (It is.)', 'magic R', { end: 'shortcut' }),
                V('#wet & X.fire', '{R} dried off with {X} and crossed the line second.', 'burn R', { end: 'second' }),
                V('#slow & X.flying', '{R} used {X} to fly the last bit. Third place!', 'fly R', { end: 'third' }),
                V('#slow', '{R} finished last, but had the nicest time.', 'cheer R', { end: 'last' }),
                D('{R} didn\'t finish, but waved at everyone from the side of the road.', 'cry R', { end: 'dnf' }),
            ],
            [D('The crowd cheered for everybody, because that\'s how races work in the multiverse.', 'cheer')],
        ],
        quests: [
            M('mv-race-main', 'Take a shortcut through a portal.', 'end=shortcut'),
            Q('mv-race-won', 'Win on a ride built for every world.', 'end=won'),
            Q('mv-race-last', 'Come last, happily.', 'end=last'),
        ],
    },
    {
        id: 'mv-heist', title: 'The Great Page Heist', village: 'jumble',
        blurb: 'Someone wants to steal a page from the library of every story. Who\'s on the crew?',
        art: 'a vast moonlit library with towering shelves of glowing books, rolling ladders, a skylight and velvet ropes around a golden page on a stand',
        slots: [S('T', 'a thief', 'person'), S('L', 'a lookout', 'being'), S('G', 'what they take', 'thing')],
        beats: [
            [D('Someone was planning to steal a page from the Nexus, the library of every story!', 'hide T')],
            [
                V('T.trickster & L.clever', '{T} sneaked in while {L} kept watch, cleverly.', 'hide T L', { set: 'pro' }),
                V('T.trickster', '{T} sneaked in. {L} was meant to keep watch, but fell asleep.', 'hide T', { set: 'snooze' }),
                V('T.kind', '{T} came in through the front door and asked to borrow a book.', 'enter T', { set: 'honest' }),
                D('{T} tripped over the welcome mat. CRASH!', 'boom T'),
            ],
            [
                V('#pro & G.legend', '{T} swiped {G}... but it glowed so brightly that the whole library woke up!', 'glow', { end: 'caught' }),
                V('#pro', '{T} swiped {G} and got clean away! But then felt bad, and posted it back.', 'give T', { end: 'returned' }),
                V('#snooze', 'The Grand Librarian found {T} and {L}, and gave them a library card each.', 'give', { end: 'card' }),
                V('#honest', '{T} borrowed {G} and brought it back on time. A model citizen!', 'cheer T', { end: 'borrowed' }),
                D('Everyone woke up. {T} pretended to be a statue. It almost worked.', 'tell', { end: 'statue' }),
            ],
            [D('The Nexus hummed quietly, every story safe on its shelf.', 'tell')],
        ],
        quests: [
            M('mv-heist-main', 'A clever crew swipes a legendary treasure, and its glow gives them away.', 'end=caught'),
            Q('mv-heist-borrow', 'Just ask to borrow it.', 'end=borrowed'),
            Q('mv-heist-statue', 'Pretend to be a statue.', 'end=statue'),
        ],
    },

    // =================================================================== THE NEXUS
    {
        id: 'mv-finale', title: 'The Everything Story', village: 'nexus',
        blurb: 'Every book\'s pages are blowing loose. Gather one hero from each book, and call on a wish or a portal.',
        art: 'a shining hall of floating open books joined by bridges of light, loose pages whirling in a great storm around the middle',
        slots: [S('A', 'a hero', 'being'), S('B', 'a hero', 'being'), S('C', 'a hero', 'being'), S('D', 'a hero', 'being'), S('M', 'the last magic', 'magic')],
        beats: [
            [D('At the Nexus, the pages of every book were blowing loose, and the stories were mixing up for good.', 'boom')],
            [
                V(['fable', 'scifi', 'moonlit', 'nautical'].map((g) => any(['A', 'B', 'C', 'D'], g)).join(' & '), 'Then four heroes stepped forward, one from every book: {A}, {B}, {C} and {D}!', 'enter A B C D', { set: 'four' }),
                D('Then {A}, {B}, {C} and {D} stepped forward, though some came from the same book.', 'enter A B C D'),
            ],
            [
                V('#four & (M.wish | M.portal)', 'Together they called on {M}, and every loose page flew home to its own book... and one new book appeared: The Everything Story!', 'gold A B C D', { end: 'everything', make: 'everybook' }),
                V('#four', 'Together they tried {M}. The pages stopped blowing, but lay in a heap.', 'spark', { end: 'heap' }),
                V('M.wish | M.portal', '{M} sent the pages flying... into all the wrong books. Pirates in the castle! Robots in the graveyard!', 'boom', { end: 'muddle' }),
                D('Nothing happened. The pages kept blowing.', 'cry', { end: 'blow' }),
            ],
            [
                V('end=everything', 'And so every story in every book was told, and told again, forever. THE END OF EVERYTHING (for now).', 'cheer A B C D'),
                D('One hero from every book, perhaps?', 'tell'),
            ],
        ],
        quests: [
            M('mv-finale', 'Gather a hero from each of the four books, and call on a wish or a portal.', 'end=everything', [], { win: true }),
            Q('mv-finale-muddle', 'Send every page into the wrong book.', 'end=muddle'),
        ],
    },
];

export const VILLAGES = [
    { id: 'crossroads', name: 'The Crossroads', need: 0, x: 0.22, y: 0.7,
        gifts: ['traveller', 'librarian', 'portal', 'doorway', 'mixer', 'mixbot'],
        tales: ['mv-portal', 'mv-mixup', 'mv-teaparty', 'mv-everything'],
        blurb: 'Where every book\'s paths meet, under a signpost pointing everywhere.',
        art: 'a crossroads of four paths under a tall signpost with arrows to every world, a lone door standing open and four different skies' },
    { id: 'mirrorverse', name: 'The Mirrorverse', need: 3, x: 0.74, y: 0.68,
        gifts: ['mirrorpool', 'pagewind'],
        tales: ['mv-mirror', 'mv-swap', 'mv-villains', 'mv-upside'],
        blurb: 'Everything is the other way round here. Even the people.',
        art: 'a shining silver world reflected upside down in a great mirror lake, crystal trees and an upside-down castle hanging in the sky' },
    { id: 'jumble', name: 'The Jumble', need: 6, x: 0.7, y: 0.25,
        gifts: ['patchworld'],
        tales: ['mv-zoo', 'mv-bakeoff', 'mv-race', 'mv-heist'],
        blurb: 'A patchwork world where castles, rockets, haunted houses and pirate coves are all stitched together.',
        art: 'a patchwork world where a fairy castle, a rocket launch pad, a haunted manor and a pirate cove are stitched together like a quilt' },
    { id: 'nexus', name: 'The Nexus', need: 9, x: 0.44, y: 0.36, gifts: ['nexus', 'everyink'], tales: ['mv-finale'],
        blurb: 'The library of every story, where every book begins and ends.',
        art: 'a shining hall of floating open books joined by bridges of light, a storm of loose pages whirling around it' },
];
