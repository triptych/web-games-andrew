// StoryCrafter — every tale (story template), its slots, its beats and its quests, and the villages. Pure data.
//
// A tale's beats are told in order; in each beat the first variant whose `if` holds is told (see ../story.js for the
// condition language). A variant can `set` flags, choose the `end`ing, `make` (craft) Elements and `morph` a slot:
// the sticker in that slot becomes what was made, on stage and for the rest of the telling.
//
// Quests: `main` quests restore a spark of the kingdom's magic; the rest are secret endings that give stickers.
// `give` lists Elements, `pages` the tales the quest adds to the book. Arriving in a village gives its `gifts` and
// adds its tales (Thimblewick's tales come one at a time from quests instead, as a tutorial).

const V = (cond, say, act = 'tell', x = {}) => ({ if: cond, say, act, ...x });
const D = (say, act = 'tell', x = {}) => ({ say, act, ...x });
const S = (k, label, kinds) => ({ k, label, kinds });
const Q = (id, goal, need, give = [], x = {}) => ({ id, goal, need, give, main: false, pages: [], ...x });
const M = (id, goal, need, give = [], x = {}) => Q(id, goal, need, give, { main: true, ...x });

// What the Witch's Spell (and the Frog in the Well) turn things into. Keys are ids, then `.tag`s in order, then '*'.
const TRANSFORM = {
    prince: 'frogprince', princess: 'swanprincess', villager: 'toad', knave: 'fox', villain: 'snake', horse: 'unicorn',
    wolf: 'dog', witch: 'raven', king: 'stag', queen: 'swan', frogprince: 'prince', swanprincess: 'princess',
    toad: 'villager', beast: 'prince', werewolf: 'villager', mouse: 'horse', pumpkin: 'carriage', mirror: 'magicmirror',
    cloak: 'cloakinvis', boots: 'leagueboots', cottage: 'gingerhouse', egg: 'goldenegg', cat: 'puss', straw: 'goldthread',
    goose: 'goldengoose', fish: 'wishfish', scarecrow: 'villager', ghost: 'villager', stonetroll: 'troll',
    '.giant': 'mouse', '.person': 'toad', '.beast': 'frog', '*': '',
};
const UNCURSE = { frogprince: 'prince', swanprincess: 'princess', beast: 'prince', toad: 'villager', werewolf: 'villager', stonetroll: 'troll', sleepingbeauty: 'princess', ghost: 'villager', '*': '' };

export const TALES = [
    // =================================================================== THIMBLEWICK
    {
        id: 'wedding', title: 'The Wedding', village: 'thimble',
        blurb: 'Two sweethearts, one wedding. Who marries whom is up to you.',
        art: 'a sunny village green with an apple tree, bunting, a flower arch and a long table set for a feast',
        slots: [S('A', 'a sweetheart', 'being'), S('B', 'their beloved', 'being')],
        beats: [
            [
                V('A.wicked', 'Once upon a time, {A} decided to marry {B}, mostly for the presents.', 'enter A B'),
                V('A.beast', 'Once upon a time, {A} fell head over hooves in love with {B}. "{A.says}" it sighed.', 'love A B'),
                D('Once upon a time, {A} fell head over heels in love with {B}.', 'love A B'),
            ],
            [
                V('B.wicked & !A.wicked', '{A} knelt with a bunch of daisies. {B} laughed, "{B.says}", and ran off with the daisies.', 'steal B A', { set: 'refused' }),
                V('A.wicked & B.kind', '{A} twirled a moustache and proposed. "Only if you promise to be good," said {B}. {A} grumbled... and promised!', 'love A B', { set: 'reformed' }),
                V('A.wicked & B.wicked', '"Marry me and we shall rule the world!" said {A}. "Obviously," said {B}.', 'laugh A B', { set: 'villains' }),
                V('A.person & B.beast', '"Will you marry me?" asked {A}. {B} said "{B.says}", which everyone agreed meant yes.', 'love A B'),
                V('A.beast & B.person', '{A} trotted up with a flower in its mouth. {B} blushed. "Well... why not?"', 'give A B'),
                D('{A} knelt and asked, "Will you marry me?" and {B} cried, "Yes, yes, yes!"', 'love A B'),
            ],
            [
                V('#refused', 'So there was no wedding at all, and {A} ate the whole wedding cake alone.', 'cry A', { end: 'jilted', make: 'cake' }),
                V('#villains', 'They married at midnight in a thunderstorm, and the cake was black as coal.', 'wed A B', { end: 'villains', make: 'cake' }),
                V('#reformed', 'At the wedding, {A} was so happy that he gave back everything he had ever stolen.', 'wed A B', { end: 'reformed', make: 'cake' }),
                V('A.royal & B.royal', 'The bells of the whole kingdom rang for the royal wedding, and there was cake for everyone.', 'wed A B', { end: 'royal', make: 'cake' }),
                V('A.beast & B.beast', 'The meadow animals threw the wedding in the clover, with dandelion confetti.', 'wed A B', { end: 'beasts', make: 'cake' }),
                V('A.beast | B.beast', 'It was the strangest wedding Thimblewick had ever seen, and quite the happiest.', 'wed A B', { end: 'odd', make: 'cake' }),
                D('They were married under the old apple tree, with the whole village singing.', 'wed A B', { end: 'wed', make: 'cake' }),
            ],
            [
                V('end=royal', 'Within the year a little heir was born, and the kingdom threw another party.', 'appear', { make: 'heir' }),
                V('end=odd', 'They lived happily ever after, and nobody ever mentioned the hay.', 'cheer A B'),
                V('end=jilted', 'It was a very good cake, at least.', 'cry A'),
                V('end=villains', 'They lived wickedly ever after.', 'laugh A B'),
                D('And they lived happily ever after.', 'cheer A B'),
            ],
        ],
        quests: [
            M('wed-royal', 'A prince and a princess are married.', 'end=royal & (A.man & B.woman | A.woman & B.man)', ['witch', 'apple', 'cottage'], { pages: ['spell', 'woods'] }),
            Q('wed-horse', 'Someone marries a horse.', '(A=horse | B=horse) & !#refused', ['donkey', 'ring']),
            Q('wed-reform', 'The villain turns over a new leaf.', 'end=reformed', ['rose', 'letter']),
            Q('wed-jilt', 'A proposal is turned down.', 'end=jilted', ['bard', 'shepherdess']),
        ],
    },
    {
        id: 'spell', title: 'The Witch\'s Spell', village: 'thimble',
        blurb: 'Someone casts a spell on someone (or something). Spells change things, and changed things are new stickers!',
        art: 'a crooked witch\'s cottage kitchen with a bubbling cauldron, jars of herbs, a black cat on a shelf and candlelight',
        slots: [S('A', 'a spellcaster', 'person'), S('M', 'a spell', 'magic'), S('B', 'someone or something', 'being thing place')],
        beats: [
            [
                V('A.magical & A.wicked', 'In a crooked cottage, {A} cackled over a bubbling cauldron.', 'enter A'),
                V('A.magical', 'In a tower full of books, {A} rolled up both sleeves.', 'enter A'),
                D('{A} found a spellbook in the attic and thought, "How hard can it be?"', 'enter A', { set: 'amateur' }),
            ],
            [
                V('B.place', '{A} pointed at {B}.', 'enter B'),
                V('B.thing', 'On the table sat {B}.', 'enter B'),
                D('Along came {B}, humming. "{B.says}"', 'enter B'),
            ],
            [
                V('#amateur', '{A} waved a stick and shouted something like magic... and the spell bounced right back! POP!', 'boom A', { end: 'backfire', make: 'toad', morph: 'A' }),
                V('M.transform & M.gold', '{A} cast {M} upon {B}, and {B} turned to solid gold!', 'gold B', { end: 'gold', make: { of: 'B', map: { goose: 'goldengoose', egg: 'goldenegg', straw: 'goldthread', '.being': 'statue', '.thing': 'gold', '*': '' } }, morph: 'B' }),
                V('M.transform', '{A} cast {M} upon {B}... POOF! {B} turned into {made}!', 'morph B', { end: 'changed', make: { of: 'B', map: TRANSFORM }, morph: 'B' }),
                V('M.sleep & B=potion', '{A} cast {M} into {B}. It turned blue and smelled of lavender.', 'morph B', { end: 'brewed', make: 'sleepdraught', morph: 'B' }),
                V('M.sleep & B=princess', '{A} cast {M}, and {B} fell asleep for a hundred years.', 'sleep B', { end: 'sleep', make: 'sleepingbeauty', morph: 'B' }),
                V('M.sleep', '{A} cast {M}, and {B} yawned, curled up and began to snore.', 'sleep B', { end: 'sleep' }),
                V('M.love & B=potion', '{A} cast {M} into {B}. It turned pink and started to giggle.', 'morph B', { end: 'brewed', make: 'lovepotion', morph: 'B' }),
                V('M.love', '{A} cast {M}, and {B} fell head over heels in love with {A}.', 'love B A', { end: 'love' }),
                V('M.curse & B=prince', '{A} cast {M} upon {B}, who grew fur, horns and a terrible temper!', 'morph B', { end: 'cursed', make: 'beast', morph: 'B' }),
                V('M.curse & B=apple', '{A} cast {M} into {B}. Half of it turned a nasty green.', 'morph B', { end: 'cursed', make: 'poisonapple', morph: 'B' }),
                V('M.curse', '{A} cast {M} upon {B}, who got the hiccups for a week.', 'boom B', { end: 'hiccups' }),
                V('M.luck', '{A} spoke {M} over {B}. {B} glowed softly.', 'glow B', { end: 'blessed', make: { of: 'B', map: { sword: 'magicsword', horseshoe: 'luck', ghost: 'villager', '*': '' } }, morph: 'B' }),
                V('M.grow & B=beans', '{A} cast {M} on {B}, and a beanstalk burst up through the roof!', 'grow B', { end: 'grown', make: 'beanstalk', morph: 'B' }),
                V('M.grow', '{A} cast {M}, and {B} grew as big as a house!', 'grow B', { end: 'grown' }),
                V('M.shrink', '{A} cast {M}, and {B} shrank to the size of a thimble.', 'shrink B', { end: 'shrunk' }),
                V('M.flying & B=horse', '{A} cast {M}, and {B} sprouted great feathered wings!', 'morph B', { end: 'wings', make: 'pegasus', morph: 'B' }),
                V('M.flying', '{A} cast {M}, and {B} floated up to the ceiling.', 'fly B', { end: 'float' }),
                V('M.ice & B=castle', '{A} cast {M}, and {B} froze into glittering ice!', 'freeze B', { end: 'frozen', make: 'icepalace', morph: 'B' }),
                V('M.ice', '{A} cast {M}, and {B} was frozen stiff. Brrr.', 'freeze B', { end: 'frozen' }),
                V('M.fire', '{A} cast {M}. Whoops! {B} was a little toasted around the edges.', 'burn B', { end: 'toast' }),
                V('M.wish & B=fish', '{A} cast {M} upon {B}, and its scales shimmered with stars.', 'morph B', { end: 'changed', make: 'wishfish', morph: 'B' }),
                V('M.wish', '{A} cast {M}, and wished {B} a very happy birthday.', 'cheer B', { end: 'wish' }),
                D('{A} cast {M}... which fizzled into soap bubbles. Everyone clapped anyway.', 'spark A', { end: 'fizzle' }),
            ],
            [
                V('end=backfire', '{A} hopped away, croaking with embarrassment.', 'flee A'),
                V('end=fizzle', 'And that was the end of that.', 'tell'),
                D('"Ta-da!" said {A}.', 'cheer A'),
            ],
        ],
        quests: [
            M('spell-frog', 'A witch turns a prince into a frog.', 'A=witch & made=frogprince', ['sleepspell', 'cat', 'boots'], { pages: ['pigs'] }),
            Q('spell-oops', 'A spell goes terribly wrong.', 'end=backfire', ['wand', 'potion']),
            Q('spell-unicorn', 'A horse becomes something magical.', 'made=unicorn | made=pegasus', ['clover', 'meadow']),
            Q('spell-snore', 'Someone is put to sleep.', 'end=sleep', ['shepherd', 'candle']),
        ],
    },
    {
        id: 'woods', title: 'Into the Woods', village: 'thimble',
        blurb: 'A walk to Grandmother\'s house, and a stranger on the path.',
        art: 'a winding storybook forest path through tall trees and ferns, a little cottage with smoke in the distance',
        slots: [S('A', 'a traveller', 'being'), S('T', 'something to carry', 'thing'), S('G', 'who lives at the cottage', 'being'), S('W', 'a stranger on the path', 'being')],
        beats: [
            [D('{A} set off through the woods, carrying {T} to {G}\'s cottage.', 'walk A')],
            [
                V('W.fierce | W.hungry & !W.gentle', 'On the path, {A} met {W}. "{W.says}" it said, licking its lips. "Where are you going?"', 'enter W', { set: 'danger' }),
                V('W.wicked', '{W} stepped out from behind a tree with a very nasty smile.', 'enter W', { set: 'danger' }),
                D('On the path, {A} met {W}, who said "{W.says}" and offered to walk along.', 'enter W', { set: 'friend' }),
            ],
            [
                V('#danger & A.trickster', '"Grandmother\'s cottage? It\'s that way," fibbed {A}, pointing at a bees\' nest.', 'trick A W', { set: 'outwit' }),
                V('#danger & T.weapon', '{W} pounced, but {A} raised {T} high! {W} yelped and ran.', 'fight A W', { set: 'outwit' }),
                V('#danger & T.food & W.hungry', '{A} threw {T} into the bushes. {W} dived after it, and {A} ran!', 'give A W', { set: 'outwit' }),
                V('#danger & A.brave', '{A} stood tall and said "SHOO!" and {W} slunk away.', 'fight A W', { set: 'outwit' }),
                V('#danger', '{W} raced ahead by a shortcut, and gobbled up {G} in one bite!', 'eat W G', { set: 'eaten' }),
                D('They picked flowers and sang all the way.', 'dance A W'),
            ],
            [
                V('#eaten & (G.brave | G.big | G.giant | G.fierce)', 'But {G} was far too tough to swallow, and {W} hiccupped {G} back out, quite unharmed and very cross.', 'fight G W', { end: 'rescued' }),
                V('#eaten', '"What big teeth you have," said {A}, to {W} in {G}\'s nightcap. And that was the end of the tea party.', 'eat W A', { end: 'gobbled' }),
                V('#outwit', '{A} reached the cottage safe and sound, and {G} was delighted with {T}.', 'give A G', { end: 'outwit' }),
                D('At the cottage, {G} made tea for everyone, even {W}.', 'cheer A G W', { end: 'tea' }),
            ],
            [
                V('end=outwit & W.fierce', 'And {W} never bothered anyone on that path again.', 'cheer A G'),
                V('end=gobbled', 'Let that be a lesson: never stop to chat with strangers.', 'tell'),
                D('The end.', 'tell'),
            ],
        ],
        quests: [
            M('woods-wolf', 'The wolf is outwitted on the path.', 'W=wolf & end=outwit', ['red', 'grandma', 'woodcutter', 'axe'], { pages: ['market'] }),
            Q('woods-gobble', 'Grandmother gets gobbled.', 'end=gobbled', ['bricks', 'bread']),
            Q('woods-rescue', 'Someone is rescued from a tummy.', 'end=rescued', ['huntsman', 'bow']),
            Q('woods-tea', 'Everyone has tea at the cottage.', 'end=tea', ['teapot', 'hedgehog']),
        ],
    },
    {
        id: 'pigs', title: 'The Three Little Houses', village: 'thimble',
        blurb: 'Someone builds a house. Someone else huffs and puffs.',
        art: 'a grassy hillside with a little building plot, a picket fence, a wheelbarrow and a big blue sky',
        slots: [S('P', 'a homebuilder', 'being'), S('T', 'what the house is made of', 'thing'), S('W', 'a visitor', 'being')],
        beats: [
            [
                V('T=straw', '{P} built a quick little house out of straw.', 'build P'),
                V('T.food', '{P} built a delicious little house out of {T}.', 'build P', { set: 'edible' }),
                V('T.stone | T.gold | T.tool | T.weapon', '{P} built a sturdy little house out of {T}.', 'build P', { set: 'sturdy' }),
                D('{P} built a wobbly little house out of {T}.', 'build P'),
            ],
            [
                V('W.gentle | W.kind', 'Then {W} knocked politely and asked to borrow a cup of sugar.', 'enter W', { set: 'nice' }),
                D('Then {W} came knocking. "{W.says} Little one, let me come in!"', 'enter W'),
            ],
            [
                V('#nice', '{P} let {W} in, and they had supper together.', 'cheer P W', { end: 'neighbours' }),
                V('W.big | W.giant | W.fierce', '"Not by the hair on my chinny-chin-chin!" So {W} huffed, and puffed...', 'blow W P', { set: 'huff' }),
                D('{W} huffed and puffed, but only managed a little wheeze.', 'blow W P', { end: 'wheeze' }),
            ],
            [
                V('#huff & #edible', '...and then simply ate the house. Burp.', 'eat W', { end: 'eaten' }),
                V('#huff & #sturdy', '...but the house of {T} did not budge one bit! {W} slid down the chimney into a pot of soup and ran off howling.', 'flee W', { end: 'sturdy' }),
                V('#huff', '...and blew the house of {T} right down! {P} ran away squealing.', 'flee P', { end: 'blown' }),
                V('end=wheeze', '{P} gave {W} a cough drop.', 'give P W'),
            ],
        ],
        quests: [
            M('pigs-firm', 'A house stands firm against the wolf.', 'W=wolf & end=sturdy', ['pig', 'straw', 'hen', 'goat']),
            Q('pigs-eat', 'A house gets eaten.', 'end=eaten', ['honey', 'egg']),
            Q('pigs-blow', 'A house is blown down.', 'end=blown', ['feather', 'mill']),
            Q('pigs-friends', 'A visitor turns out to be a good neighbour.', 'end=neighbours', ['mouse', 'garden']),
        ],
    },
    {
        id: 'market', title: 'Market Day', village: 'thimble',
        blurb: 'Something is taken to market. A stranger offers a strange trade.',
        art: 'a cheerful village market square with striped stalls, baskets of fruit, a fountain and bunting',
        slots: [S('S', 'a seller', 'being'), S('C', 'something to sell', 'being thing'), S('B', 'a stranger with a bargain', 'person')],
        beats: [
            [
                V('C.beast', '{S} led poor old {C} to market to sell. "{C.says}" it said sadly.', 'walk S C'),
                D('{S} took {C} to market to sell it.', 'walk S'),
            ],
            [
                V('B.magical | B.trickster', 'On the road, {B} opened one hand. "Magic beans! I\'ll trade you five for {C}."', 'give B S', { set: 'beans' }),
                V('B.royal', '{B} rode by and offered a whole bag of gold for {C}.', 'give B S', { set: 'gold' }),
                V('B.greedy | B.wicked', '{B} offered one silver coin. "Take it or leave it."', 'give B S', { set: 'coin' }),
                D('{B} offered a fresh loaf of bread.', 'give B S', { set: 'bread' }),
            ],
            [
                V('#beans', '{S} traded {C} for the beans. Back home everyone was furious, and the beans were thrown out into the garden.', 'cry S', { end: 'beans', make: 'beans' }),
                V('#gold', '{S} went home rich, and bought everyone in Thimblewick a pie.', 'gold S', { end: 'rich', make: 'gold' }),
                V('#coin', '{S} took the coin. It was a terrible deal.', 'cry S', { end: 'cheated', make: 'coin' }),
                D('{S} took the bread, and it was delicious.', 'cheer S', { end: 'bread', make: 'bread' }),
            ],
            [
                V('end=beans', 'But that night, under the window, something began to grow...', 'grow'),
                D('The end.', 'tell'),
            ],
        ],
        quests: [
            M('market-beans', 'Someone trades for magic beans.', 'made=beans', ['jack', 'pumpkin', 'growth']),
            Q('market-rich', 'Something sells for a fortune.', 'end=rich', ['crown', 'market']),
            Q('market-cheat', 'Someone is cheated at market.', 'end=cheated', ['scarecrow', 'baker']),
        ],
    },

    // =================================================================== MOSSBROOK
    {
        id: 'sleeping', title: 'The Sleeping Curse', village: 'moss',
        blurb: 'Someone was not invited to the christening. They are very cross about it.',
        art: 'a rose-covered castle courtyard overgrown with thorny briars and climbing roses, soft dreamy light',
        slots: [S('C', 'an uninvited guest', 'person'), S('B', 'the royal baby', 'person'), S('T', 'a christening gift', 'thing'), S('H', 'who comes, years later', 'being')],
        beats: [
            [
                V('C.wicked | C.magical', 'At the christening of {B}, everyone was invited... except {C}, who swept in, furious.', 'enter C', { set: 'angry' }),
                D('At the christening of {B}, {C} turned up uninvited, but was quite nice about it.', 'enter C'),
            ],
            [
                V('#angry & C.magical', '"On your sixteenth birthday," hissed {C}, "you shall prick your finger on {T}!"', 'spark C B', { set: 'cursed' }),
                V('#angry', '{C} shouted a great deal, but could not do magic, so nothing happened.', 'roar C', { end: 'fizzle' }),
                D('{C} gave {B} {T} as a present.', 'give C B', { end: 'gift' }),
            ],
            [
                V('#cursed & (T=spindle | T=needle | T=rose | T.weapon)', 'Sixteen years later, {B} touched {T}, pricked a finger, and the whole castle fell fast asleep.', 'sleep B', { set: 'asleep' }),
                V('#cursed', 'Sixteen years later, {B} picked up {T}. It was not the least bit sharp. The curse was very embarrassed.', 'laugh B', { end: 'dud' }),
                V('end=gift', '{B} treasured {T} forever.', 'cheer B'),
            ],
            [
                V('#asleep & (H.royal | H.brave) & H.person', 'A hundred years later, {H} hacked through the briars and woke {B} with a kiss.', 'love H B', { end: 'woken' }),
                V('#asleep & H.beast', 'A hundred years later, {H} wandered in and licked {B}\'s face. {B} woke up giggling.', 'wake B', { end: 'licked' }),
                V('#asleep', '{H} tried and tried to wake {B}, but {B} only snored.', 'sleep B', { end: 'asleep' }),
            ],
        ],
        quests: [
            M('sleep-kiss', 'A cursed sleep is broken by a brave kiss.', 'end=woken', ['kiss', 'godmother', 'rumpel']),
            Q('sleep-lick', 'A creature wakes the sleeper.', 'end=licked', ['dog', 'bell']),
            Q('sleep-snore', 'The sleeper sleeps on and on.', 'end=asleep', ['mattress', 'pea']),
            Q('sleep-dud', 'A curse fails to prick.', 'end=dud', ['acorn', 'rabbit']),
        ],
    },
    {
        id: 'frogwell', title: 'The Frog in the Well', village: 'moss',
        blurb: 'Something falls down a well. Someone offers to fetch it, for a promise.',
        art: 'a mossy old stone well in a sunlit forest glade with ferns, mushrooms and lily pads',
        slots: [S('P', 'someone by the well', 'person'), S('T', 'what falls in', 'thing'), S('F', 'who lives in the well', 'being'), S('K', 'how the promise is kept', 'magic')],
        beats: [
            [D('{P} was playing with {T} beside the well, when... PLOP! It fell right in.', 'cry P')],
            [
                V('F.swimming', 'Up popped {F}. "{F.says} I\'ll fetch it, if you promise to be my friend."', 'swim F', { set: 'fetched' }),
                D('Up popped {F}, soaking wet. "I can\'t swim!" it wailed.', 'splash F'),
            ],
            [
                V('#fetched & K.love & F.cursed', '{P} kept the promise and gave {F} {K}... and in a puff of sparkles the curse was broken!', 'morph F', { end: 'uncursed', make: { of: 'F', map: UNCURSE }, morph: 'F' }),
                V('#fetched & K.love', '{P} gave {F} {K}. {F} blushed bright pink, but stayed exactly the same.', 'love P F', { end: 'friends' }),
                V('#fetched & K.transform', '{P} kept the promise with {K}... and {F} became {made}!', 'morph F', { end: 'changed', make: { of: 'F', map: TRANSFORM }, morph: 'F' }),
                V('#fetched & K.wish', '{P} wished {F} a whole pond of its own, and it was so.', 'cheer F', { end: 'pond', make: 'swamp' }),
                V('#fetched', '{P} took {T} and ran off without keeping the promise. How rude!', 'flee P', { end: 'broken' }),
                D('So {T} stayed at the bottom of the well forever.', 'cry P', { end: 'lost' }),
            ],
        ],
        quests: [
            M('frog-prince', 'The Frog Prince\'s curse is broken.', 'F=frogprince & end=uncursed', ['ball', 'well', 'lovespell']),
            Q('frog-broken', 'A promise to a frog is broken.', 'end=broken', ['goldfinch', 'seeds']),
            Q('frog-lost', 'Something is lost down the well forever.', 'end=lost', ['bottle', 'shovel']),
            Q('frog-swan', 'A swan becomes a princess again.', 'F=swanprincess & end=uncursed', ['swan', 'flute']),
        ],
    },
    {
        id: 'ginger', title: 'The Gingerbread Cottage', village: 'moss',
        blurb: 'Two lost little ones find a house in the woods. Who lives there?',
        art: 'a dark enchanted forest clearing at dusk with a trail of breadcrumbs and glowing mushrooms',
        slots: [S('K', 'a lost little one', 'being'), S('L', 'another lost one', 'being'), S('H', 'a house in the woods', 'place'), S('W', 'who lives there', 'person')],
        beats: [
            [D('{K} and {L} were lost in the woods, following a trail of breadcrumbs.', 'walk K L')],
            [
                V('H.food', 'At last they found {H}, with a roof of icing and windows of sugar!', 'enter K L', { set: 'yummy' }),
                D('At last they found {H}.', 'enter K L'),
            ],
            [
                V('W.wicked & W.magical', '{W} cackled, "Come in, my plump little dumplings!" and locked the door.', 'enter W', { set: 'danger' }),
                V('W.wicked | W.hungry', '{W} smiled with far too many teeth and locked the door.', 'enter W', { set: 'danger' }),
                D('{W} welcomed them in with hot cocoa.', 'enter W', { set: 'safe' }),
            ],
            [
                V('#danger & (K.clever | K.trickster | K.brave | L.clever | L.trickster | L.brave)', '"Could you peek in the oven for us?" they asked. {W} leaned in... and they slammed the door and ran! Out of the oven popped a gingerbread man.', 'trick K W', { end: 'escaped', make: 'gingerman' }),
                V('#danger', '{W} kept them both to fatten up. Oh dear, oh dear.', 'eat W', { end: 'caught' }),
                V('#yummy', 'They nibbled the drainpipe and the doorknob, and {W} did not mind one bit.', 'eat K L', { end: 'feast' }),
                D('{W} walked them all the way home.', 'walk W K L', { end: 'home' }),
            ],
        ],
        quests: [
            M('ginger-escape', 'Two lost ones outwit the witch.', 'W=witch & end=escaped', ['hansel', 'gretel', 'candy', 'potion']),
            Q('ginger-feast', 'Someone nibbles a gingerbread house.', 'end=feast', ['alchemist', 'pie']),
            Q('ginger-caught', 'The lost ones are caught.', 'end=caught', ['broom', 'raven']),
        ],
    },
    {
        id: 'ball', title: 'The Fairy Godmother', village: 'moss',
        blurb: 'Someone can\'t go to the ball. A helper appears. Bibbidi-bobbidi-what?',
        art: 'a cosy cinder-strewn kitchen hearth at night with a big window showing a distant glowing palace',
        slots: [S('C', 'someone left at home', 'person'), S('G', 'a helper', 'being'), S('T', 'something to change', 'thing'), S('R', 'a small creature', 'beast')],
        beats: [
            [
                V('C.royal', '{C} could not go to the royal ball, even though {C} lived in the castle. (It is a long story.)', 'cry C'),
                D('{C} could not go to the royal ball, and sat crying in the cinders.', 'cry C'),
            ],
            [
                V('G.wicked', '"Help? Ha!" sneered {G}, and went off to the ball instead.', 'laugh G', { set: 'mean' }),
                V('G.magical & G.kind', 'Then, in a shower of sparkles, {G} appeared! "Dry your tears, dear!"', 'appear G', { set: 'magic' }),
                V('G.magical', '"Oh, very well," sighed {G}, appearing in a puff of smoke. "I suppose I can help."', 'appear G', { set: 'magic' }),
                D('"I have no magic," said {G}, "but I can sew!"', 'enter G', { set: 'sew' }),
            ],
            [
                V('#magic & T=pumpkin', '{G} waved, and {T} swelled into a glittering carriage!', 'morph T', { make: 'carriage', morph: 'T', set: 'coach' }),
                V('#magic', '{G} waved at {T}. It turned into a rather lumpy sort of carriage.', 'spark G T', { set: 'lumpy' }),
                V('#sew', '{G} sewed all night, and made a dress out of {T}.', 'give G C'),
            ],
            [
                V('#magic & R.small', 'Then {R} became a fine white horse to pull it!', 'morph R', { make: 'horse', morph: 'R' }),
                V('#magic', '{R} was simply told to pull. "{R.says}" it grumbled.', 'walk R'),
            ],
            [
                V('#coach', '{C} danced with the prince until midnight, then fled, leaving behind one glass slipper.', 'dance C', { end: 'ball', make: 'slipper' }),
                V('#lumpy', '{C} arrived at the ball in a lumpy carriage and danced anyway. Nobody noticed the lumps.', 'dance C', { end: 'lumpy' }),
                V('#mean', '{C} stayed home and ate {T} for supper, and honestly it was a lovely quiet evening.', 'cheer C', { end: 'home' }),
                D('{C} went to the ball in a homemade dress and had the best time of anyone.', 'dance C', { end: 'homemade' }),
            ],
        ],
        quests: [
            M('ball-slipper', 'Someone goes to the ball in a pumpkin carriage.', 'end=ball', ['cinderella', 'ballroom', 'stepmother']),
            Q('ball-sew', 'Someone goes to the ball in a homemade dress.', 'end=homemade', ['needle', 'cloak']),
            Q('ball-lumpy', 'A carriage goes wrong.', 'end=lumpy', ['lantern', 'bee']),
        ],
    },
    {
        id: 'spin', title: 'Straw into Gold', village: 'moss',
        blurb: 'Someone boasts. Someone else is locked in a room full of straw. A helper comes at midnight.',
        art: 'a high stone tower room at night with a spinning wheel, heaps of golden straw and moonlight through the window',
        slots: [S('B', 'a boaster', 'person'), S('D', 'who is locked in', 'person'), S('T', 'what must be spun', 'thing'), S('H', 'a midnight helper', 'being')],
        beats: [
            [D('{B} boasted to the king that {D} could spin {T} into gold. "Then prove it!" said the king.', 'enter B D')],
            [D('So {D} was locked in a tower room with {T} and a spinning wheel.', 'cry D')],
            [
                V('H.magical & (H.trickster | H.wicked)', 'At midnight, {H} popped up. "I\'ll spin it," said {H}, "for your firstborn child!"', 'appear H', { set: 'deal' }),
                V('H.magical', 'At midnight, {H} appeared. "I\'ll spin it for free," said {H} kindly.', 'appear H', { set: 'free' }),
                V('H.small | H.wee', 'At midnight, {H} crept in, and tried to help, but kept getting tangled.', 'enter H', { end: 'tangled' }),
                D('At midnight, {H} came. {H} could not spin either, so they played cards all night.', 'enter H', { end: 'cards' }),
            ],
            [
                V('(#deal | #free) & T.gold', 'Whirr, whirr! {H} spun the gold into... straw. Oops.', 'spark H', { end: 'oops', make: 'straw' }),
                V('#deal | #free', 'Whirr, whirr, whirr! By morning the room was full of golden thread!', 'gold H', { set: 'spun', make: 'goldthread' }),
            ],
            [
                V('#deal & #spun & H=rumpel', 'A year later {H} came back for the baby. "Guess my name!" {D} guessed and guessed... "RUMPELSTILTSKIN!" {H} stamped so hard he went through the floor.', 'boom H', { end: 'named' }),
                V('#deal & #spun', '{H} came back for the baby, but {D} only offered a nice cup of tea, and {H} settled for that.', 'give D H', { end: 'tea' }),
                V('#spun', 'The king was so pleased he let {D} go home with a bag of gold.', 'gold D', { end: 'gold', make: 'gold' }),
            ],
        ],
        quests: [
            M('spin-name', 'Straw is spun into gold, and the little helper\'s name is guessed.', 'H=rumpel & end=named', ['maid', 'miller', 'wheel']),
            Q('spin-oops', 'Gold gets spun into straw.', 'end=oops', ['jewel', 'quill']),
            Q('spin-cards', 'A long night of card games.', 'end=cards', ['jester', 'owl']),
            Q('spin-tangle', 'A small helper gets tangled.', 'end=tangled', ['spider', 'ant']),
        ],
    },

    // =================================================================== SALTMARROW
    {
        id: 'mermaid', title: 'The Little Mermaid', village: 'salt',
        blurb: 'Someone from the sea longs to walk on land. A bargain must be struck.',
        art: 'a glowing underwater grotto with coral, kelp, shells, shafts of light and bubbles',
        slots: [S('M', 'someone from the sea', 'being'), S('W', 'who grants legs', 'person'), S('T', 'the price', 'thing'), S('P', 'someone on the shore', 'person')],
        beats: [
            [
                V('M.swimming', '{M} longed to walk on land and meet {P}.', 'swim M'),
                D('{M}, who already had legs, wondered what all the fuss about legs was.', 'enter M', { set: 'legs' }),
            ],
            [
                V('#legs', '{M} went to see {W} anyway, for the company.', 'walk M W'),
                V('W.magical & W.wicked', '{M} swam to {W}\'s grotto. "Legs? Easy," said {W}. "But it will cost you {T}... or your voice."', 'enter W', { set: 'bargain' }),
                V('W.magical', '{M} swam to {W}, who gave a pair of legs for free.', 'spark W M', { set: 'walk' }),
                D('{W} had no idea how to make legs, and said so.', 'enter W', { end: 'stayed' }),
            ],
            [
                V('#bargain & T.music', '{M} paid with {T} instead, and kept a lovely voice. Clever!', 'give M W', { set: 'walk' }),
                V('#bargain', '{T} was not enough, so {M} paid with a beautiful voice, sealed in a seashell.', 'give M W', { set: 'walk mute', make: 'voiceshell' }),
            ],
            [
                V('#walk & M=mermaid', '{M}\'s tail shimmered into two legs!', 'morph M', { make: 'seaprincess', morph: 'M' }),
                V('#walk', '{M} got a pair of legs. They were a bit wobbly.', 'spark M'),
            ],
            [
                V('#walk & #mute', '{M} could not say a single word, and {P} never knew who had saved them from the sea.', 'cry M', { end: 'mute' }),
                V('#walk & (P.royal | P.kind)', '{M} sang to {P}, and they danced on the beach all night long.', 'dance M P', { end: 'love' }),
                V('#walk', '{P} said hello, but {M} found land rather dull, and swam home.', 'swim M', { end: 'home' }),
                V('#legs', 'So nothing much happened at all.', 'tell', { end: 'nothing' }),
            ],
        ],
        quests: [
            M('mer-love', 'A mermaid walks on land and keeps her voice.', 'M=mermaid & end=love', ['dolphin', 'pearl', 'beach']),
            Q('mer-mute', 'A voice is traded away.', 'end=mute', ['octopus', 'crab']),
            Q('mer-home', 'Someone decides the sea is better.', 'end=home', ['turtle', 'anchor']),
        ],
    },
    {
        id: 'fishwish', title: 'The Fisherman\'s Wish', village: 'salt',
        blurb: 'Someone casts a net and catches something that talks.',
        art: 'a little wooden fishing jetty at sunset with a rowing boat, nets and a tumbledown hut by the sea',
        slots: [S('F', 'someone fishing', 'person'), S('C', 'what they catch', 'being'), S('W', 'who waits at home', 'person')],
        beats: [
            [D('{F} cast a net into the sea, and caught {C}.', 'sail F')],
            [
                V('C.magical & C.swimming', '"Let me go," said {C}, "and I shall grant you a wish!"', 'spark C', { set: 'wish' }),
                V('C.swimming', '"{C.says}" said {C}, which is not a wish at all.', 'splash C', { set: 'fish' }),
                D('{C} was very surprised to be in a fishing net.', 'splash C', { set: 'odd' }),
            ],
            [
                V('#wish & F.kind', '{F} let {C} go without asking for a single thing.', 'give F C', { set: 'kind' }),
                V('#wish', '{F} let {C} go and asked for a wish.', 'give F C'),
                V('#odd', '{F} untangled {C} and said sorry.', 'give F C', { end: 'release' }),
            ],
            [
                V('#wish & W.greedy', 'At home, {W} cried, "Go back! Wish for a cottage! A castle! Wish to be EMPEROR of the SEA!"', 'roar W', { set: 'greed' }),
                V('#fish', '{W} was delighted. "Fish for supper!"', 'cheer W', { end: 'supper' }),
            ],
            [
                V('#greed', '{C} granted it all, then took it all back again, and {W} was left with a leaky bucket.', 'cry W', { end: 'greed' }),
                V('#kind', 'The next morning, the tide left a gift on the doorstep: a wish wrapped in starlight, and a singing shell.', 'gold F W', { end: 'kind', make: 'wish shell' }),
                V('#wish', '{F} wished for a nice hot pie and got one.', 'cheer F', { end: 'pie', make: 'pie' }),
            ],
        ],
        quests: [
            M('fish-kind', 'A kind fisher sets a magic fish free.', 'C.magical & end=kind', ['mermaid', 'fishwife', 'blessing']),
            Q('fish-greed', 'Greed sinks a wish.', 'end=greed', ['whale', 'gull']),
            Q('fish-supper', 'Fish for supper.', 'end=supper', ['cheese', 'basket']),
        ],
    },
    {
        id: 'pirate', title: 'The Pirate\'s Treasure', village: 'salt',
        blurb: 'A treasure hunter follows a map across the sea. Something guards the gold.',
        art: 'a tropical treasure island cove with palm trees, a rowing boat on the sand and a pirate ship at anchor',
        slots: [S('P', 'a treasure hunter', 'person'), S('M', 'a map', 'thing'), S('L', 'where to sail', 'place'), S('G', 'what guards the treasure', 'being')],
        beats: [
            [
                V('M=treasuremap', '{P} unrolled the treasure map. X marked the spot!', 'enter P', { set: 'real' }),
                V('M=bottle', '{P} found {M}. Inside was a treasure map!', 'morph M', { set: 'real', make: 'treasuremap', morph: 'M' }),
                V('M=map', '{P} squinted at {M}. It showed the way to the market.', 'enter P', { set: 'vague' }),
                D('{M} was not a map at all, but {P} set sail anyway.', 'enter P'),
            ],
            [
                V('#vague', '{P} followed {M} all the way to the market, and bought a very nice hat.', 'cheer P', { end: 'market' }),
                V('#real & L=island', '{P} sailed through the spray to {L}.', 'sail P', { set: 'there' }),
                V('L.water', '{P} sailed in great circles around {L}.', 'sail P', { end: 'lost' }),
                D('{P} sailed... to {L}? Not even a pirate can sail there.', 'sail P', { end: 'lost' }),
            ],
            [
                V('#there & G.fierce', 'But on the beach sat {G}! "{G.says}"', 'roar G', { set: 'guarded' }),
                V('#there', 'Only {G} was there, napping on the sand.', 'enter G'),
            ],
            [
                V('#guarded & P.trickster', '{P} tricked {G} into chasing its own tail, and dug up a chest of gold!', 'trick P G', { end: 'treasure', make: 'chest' }),
                V('#guarded & P.brave', '{P} and {G} fought up and down the beach, until {G} gave up and {P} dug up the chest.', 'fight P G', { end: 'treasure', make: 'chest' }),
                V('#guarded', '{G} chased {P} straight back into the sea.', 'chase G P', { end: 'chased' }),
                V('#there', '{P} dug up a chest of gold while {G} snored. Too easy!', 'gold P', { end: 'treasure', make: 'chest' }),
            ],
        ],
        quests: [
            M('pirate-gold', 'Pirate treasure is dug up on an island.', 'end=treasure', ['pirate', 'ship', 'serpent']),
            Q('pirate-lost', 'A treasure hunter gets hopelessly lost.', 'end=lost', ['rope', 'monkey']),
            Q('pirate-chase', 'The guard chases the hunter off.', 'end=chased', ['sailor', 'coin']),
        ],
    },
    {
        id: 'serpent', title: 'The Sea Serpent', village: 'salt',
        blurb: 'A ship sails home. Something rises from the deep.',
        art: 'a stormy green sea with towering waves, a small sailing ship and dark clouds parting over the horizon',
        slots: [S('C', 'a ship\'s captain', 'person'), S('S', 'something from the deep', 'being'), S('T', 'something to offer', 'thing')],
        beats: [
            [D('{C}\'s ship was sailing home when the sea began to churn and bubble.', 'sail C')],
            [
                V('S.fierce & S.big & S.swimming', 'Up rose {S}, huge and hungry! "{S.says}"', 'roar S', { set: 'monster' }),
                V('S.swimming', 'Up popped {S}, who only wanted to say hello.', 'swim S', { set: 'friendly' }),
                D('Up rose {S}, dripping wet and very confused about how it got into the sea.', 'splash S', { set: 'silly' }),
            ],
            [
                V('#monster & T.music', '{C} played {T}, soft and slow. {S} swayed... and yawned... and fell fast asleep.', 'sleep S', { end: 'lullaby' }),
                V('#monster & T.food & S=serpent', '{C} tossed {T} to {S}, who gulped it and grew, and GREW, into a kraken!', 'grow S', { end: 'kraken', make: 'kraken', morph: 'S' }),
                V('#monster & T.food', '{C} tossed {T}. {S} gulped it down and swam away happy.', 'give C S', { end: 'fed' }),
                V('#monster', '{C} waved {T} at {S}. {S} laughed and gave the ship a big wet shove.', 'splash S', { end: 'sunk' }),
                V('#friendly', '{C} gave {S} {T}, and they raced the dolphins home.', 'swim S', { end: 'friend' }),
                D('{C} pulled {S} aboard and gave it a towel.', 'give C S', { end: 'towel' }),
            ],
            [
                V('end=lullaby & S=serpent', 'When the serpent woke, it was so rested that it gave {C} the Sea\'s Heart, a pearl with the whole ocean inside.', 'gold C', { make: 'mermaidpearl' }),
                V('end=sunk', '{C} swam home, grumbling.', 'swim C'),
            ],
        ],
        quests: [
            M('serp-song', 'A sea serpent is sung to sleep.', 'S=serpent & end=lullaby', ['seawitch', 'storm']),
            Q('serp-kraken', 'Something grows into a kraken.', 'made=kraken', ['ship', 'island']),
            Q('serp-sunk', 'A ship gets a soaking.', 'end=sunk', ['captain', 'net']),
        ],
    },
    {
        id: 'lighthouse', title: 'The Light in the Storm', village: 'salt',
        blurb: 'On a wild night, someone climbs the lighthouse. Someone is lost at sea.',
        art: 'a red and white lighthouse on a rocky point on a wild stormy night, waves crashing, a beam of light',
        slots: [S('K', 'who keeps the light', 'person'), S('L', 'something to shine', 'thing'), S('W', 'the weather', 'magic'), S('B', 'someone lost at sea', 'being')],
        beats: [
            [
                V('L.light', 'On a wild night, {K} climbed the lighthouse stairs with {L}.', 'climb K', { set: 'lit' }),
                D('On a wild night, {K} climbed the lighthouse stairs with {L}, which did not glow at all.', 'climb K'),
            ],
            [
                V('W=storm', '{W} howled and the waves crashed over the rocks.', 'boom', { set: 'storm' }),
                V('W.ice', 'The night turned so cold that the sea froze solid!', 'freeze', { set: 'frozen' }),
                D('{W} drifted over the sea, doing nothing much.', 'spark', { set: 'calm' }),
            ],
            [
                V('#lit & #storm', 'Far out, {B} saw {L} shining, and followed the light safely home.', 'glow K B', { end: 'saved' }),
                V('#storm', 'Without a light, {B} was washed up on the beach, soggy but safe.', 'splash B', { end: 'washed' }),
                V('#frozen', '{B} simply walked home across the ice.', 'walk B', { end: 'ice' }),
                D('{B} rowed home by moonlight, wondering what all the fuss was about.', 'sail B', { end: 'calm' }),
            ],
            [
                V('end=saved & B.royal', 'In thanks, the royal family gave {K} a lifetime supply of candles.', 'cheer K B'),
                D('And every night after, the light shone on.', 'glow K'),
            ],
        ],
        quests: [
            M('light-saved', 'A lost one follows the light home through a storm.', 'end=saved', ['keeper', 'lighthouse', 'sword']),
            Q('light-ice', 'The sea freezes solid.', 'end=ice', ['snowflake', 'yeti']),
            Q('light-washed', 'Someone washes up on the beach.', 'end=washed', ['candle', 'beach']),
        ],
    },

    // =================================================================== EMBERPEAK
    {
        id: 'hoard', title: 'The Dragon\'s Gold', village: 'ember',
        blurb: 'Deep in a mountain, something sleeps on a heap of gold. Someone wants it.',
        art: 'a vast mountain cavern lit by glowing lava cracks, with heaps of gold coins, goblets and crowns',
        slots: [S('T', 'a thief', 'being'), S('D', 'who guards the gold', 'being'), S('H', 'a helpful thing', 'thing')],
        beats: [
            [
                V('D.fierce', 'Deep inside the mountain, {D} slept on a heap of gold, one eye half open.', 'sleep D', { set: 'guard' }),
                D('Deep inside the mountain, {D} sat on a heap of gold, mostly to keep it warm.', 'enter D'),
            ],
            [
                V('T.trickster', '{T} tiptoed in, very quietly indeed.', 'walk T', { set: 'sneaky' }),
                D('{T} marched in, rather loudly.', 'walk T'),
            ],
            [
                V('H.sleep', '{T} dripped {H} into {D}\'s mouth. {D} began to snore like thunder.', 'sleep D', { set: 'out' }),
                V('H=cloakinvis', '{T} pulled on {H} and vanished completely.', 'hide T', { set: 'out' }),
                V('H.food & #sneaky', '{T} rolled {H} into a dark corner. {D} went sniffing after it.', 'give T D', { set: 'out' }),
                V('H.music', '{T} played {H}. {D} sang along, wide awake, at the top of its lungs.', 'sing D', { set: 'sang' }),
                D('{T} held up {H}. {D} was not impressed.', 'tell'),
            ],
            [
                V('#guard & #out', '{T} filled a sack with gold and tiptoed out of the mountain.', 'steal T D', { end: 'stolen', make: 'hoard' }),
                V('#guard & #sang', 'The singing shook the mountain so hard that {T} ran out with ringing ears and not a single coin.', 'flee T', { end: 'concert' }),
                V('#guard', '{D} woke with a ROAR, and {T} ran all the way to the bottom of the mountain!', 'chase D T', { end: 'chased' }),
                D('{D} shared the gold with {T}, and they counted it together.', 'gold D T', { end: 'shared', make: 'gold' }),
            ],
            [
                V('end=stolen & D=dragon', 'And in the empty nest where the gold had been, something glowed: a dragon egg!', 'glow', { make: 'dragonegg' }),
                V('end=chased', '{T}\'s eyebrows never quite grew back.', 'tell'),
            ],
        ],
        quests: [
            M('hoard-stolen', 'The dragon\'s gold is stolen!', 'D=dragon & end=stolen', ['pickaxe', 'volcano', 'lion']),
            Q('hoard-chase', 'A thief is chased out of the mountain.', 'end=chased', ['shield', 'horseshoe']),
            Q('hoard-share', 'The gold is shared.', 'end=shared', ['thief', 'chest']),
        ],
    },
    {
        id: 'egg', title: 'The Dragon Egg', village: 'ember',
        blurb: 'Someone finds an egg and keeps it warm. What will hatch?',
        art: 'a warm volcanic hillside nest of twigs and glowing embers under a pink sunset sky',
        slots: [S('W', 'who keeps it warm', 'being'), S('E', 'something to hatch', 'thing'), S('P', 'where it is kept', 'place')],
        beats: [
            [
                V('P.hot', '{W} found {E} and kept it warm in {P}, where the ground was toasty.', 'enter W', { set: 'hot' }),
                D('{W} found {E} and kept it warm in {P}.', 'enter W'),
            ],
            [
                V('E=dragonegg & #hot', 'Crack! Crack! Out tumbled a baby dragon!', 'appear', { set: 'hatched', make: 'babydragon' }),
                V('E=dragonegg', 'The egg wobbled, but stayed shut. Too cold!', 'shrink', { end: 'cold' }),
                V('E=goldenegg', 'Out hatched a chick of shining gold, which grew into a golden goose!', 'appear', { end: 'goose', make: 'goldengoose' }),
                V('E.egg', 'Out hatched a fluffy little chick, cheeping away.', 'appear', { end: 'chick', make: 'hen' }),
                D('{W} sat and sat on {E}, but {E} did not hatch, being {E}.', 'sleep W', { end: 'silly' }),
            ],
            [
                V('#hatched & W.brave & W.person', '{W} and the little dragon grew up together, and {W} became a Dragon Rider.', 'fly W', { end: 'rider', make: { of: 'W', map: { '.woman': 'heroine', '*': 'emberknight' } } }),
                V('#hatched', 'The baby dragon followed {W} everywhere, sneezing tiny sparks.', 'cheer W', { end: 'hatched' }),
            ],
        ],
        quests: [
            M('egg-hatch', 'A dragon egg hatches.', 'made=babydragon', ['griffin', 'fire']),
            Q('egg-rider', 'A Dragon Rider is born.', 'end=rider', ['stag', 'bat']),
            Q('egg-silly', 'Someone tries to hatch something that is not an egg.', 'end=silly', ['rooster', 'porridge']),
        ],
    },
    {
        id: 'beanstalk', title: 'Up the Beanstalk', village: 'ember',
        blurb: 'Someone plants something. Something grows. Someone climbs.',
        art: 'a cottage garden at dawn with a giant twisting beanstalk rising into fluffy clouds',
        slots: [S('J', 'a climber', 'being'), S('B', 'something to plant', 'thing'), S('M', 'a little magic', 'magic'), S('G', 'who lives up top', 'person')],
        beats: [
            [D('{J} planted {B} under the moon.', 'build J')],
            [
                V('B=beans', 'By morning a beanstalk reached right up into the clouds!', 'grow', { set: 'stalk', make: 'beanstalk' }),
                V('B.plant & M.grow', '{M} made {B} shoot up and up and up, right into the sky!', 'grow', { set: 'stalk', make: 'beanstalk' }),
                V('B.plant', 'A little green sprout came up. It was very nice.', 'grow', { end: 'sprout' }),
                D('Nothing grew, because {B} was not a seed. Of course.', 'tell', { end: 'nothing' }),
            ],
            [V('#stalk', '{J} climbed up, up, up into a land of clouds, where stood a castle.', 'climb J', { make: 'cloudland' })],
            [
                V('#stalk & G.giant & G.hungry', '"FEE-FI-FO-FUM!" boomed {G}. {J} hid in the teapot.', 'roar G', { set: 'giant' }),
                V('#stalk', 'There lived {G}, who was delighted to have a visitor and put the kettle on.', 'enter G', { set: 'tea' }),
            ],
            [
                V('#giant & (J.trickster | J.small | J.wee | J.child)', 'While {G} snored, {J} grabbed the singing harp and scrambled all the way down!', 'steal J G', { end: 'harp', make: 'goldenharp' }),
                V('#giant', '{G} spotted {J} at once and chased {J} all the way down the beanstalk!', 'chase G J', { end: 'chased' }),
                V('#tea', '{J} came home with a golden egg, a present from {G}.', 'give G J', { end: 'tea', make: 'goldenegg' }),
            ],
        ],
        quests: [
            M('bean-harp', 'The singing harp is taken from the giant.', 'end=harp', ['shovel', 'ladder', 'ox']),
            Q('bean-tea', 'A golden egg is brought home from the clouds.', 'end=tea', ['goose', 'nanny']),
            Q('bean-chase', 'The giant gives chase.', 'end=chased', ['ogre', 'boots']),
        ],
    },
    {
        id: 'troll', title: 'The Troll Bridge', village: 'ember',
        blurb: 'Someone wants to cross the bridge. Someone lives underneath it.',
        art: 'an old humped stone bridge over a rushing mountain stream, with a dark arch beneath it and green pastures beyond',
        slots: [S('C', 'who crosses first', 'being'), S('D', 'who crosses next', 'being'), S('T', 'who lives under the bridge', 'being'), S('M', 'the morning', 'magic')],
        beats: [
            [
                V('T.wicked | T.hungry', 'Under the old bridge lived {T}, who was always hungry.', 'enter T', { set: 'mean' }),
                D('Under the old bridge lived {T}, who just liked the echo.', 'enter T'),
            ],
            [
                V('#mean', 'Trip-trap! {C} began to cross. "I\'ll gobble you up!" roared {T}. "Wait for the next one," said {C}. "Much tastier."', 'roar T', { set: 'wait' }),
                D('Trip-trap! {C} crossed, and {T} waved.', 'walk C'),
            ],
            [
                V('#wait & (D.big | D.fierce | D.brave | D.giant)', 'TRIP-TRAP! Along came {D}, who butted {T} right off the bridge! SPLASH!', 'fight D T', { end: 'splash' }),
                V('#wait', 'Along came {D}. {T} gobbled {D} up in one bite.', 'eat T D', { end: 'gobbled' }),
                D('{D} crossed too, and they all had a picnic.', 'cheer C D', { end: 'picnic' }),
            ],
            [
                V('T=troll & M.luck', 'Then the sun rose, and {M} shone on {T}, who turned to stone! Trolls, you know.', 'freeze T', { end: 'stone', make: 'stonetroll', morph: 'T' }),
                V('M.ice', '{M} froze the stream, so everybody skated home.', 'freeze', { end: 'skate' }),
            ],
        ],
        quests: [
            M('troll-stone', 'A troll turns to stone in the morning light.', 'made=stonetroll', ['frost', 'dwarf']),
            Q('troll-splash', 'Someone is butted off the bridge.', 'end=splash', ['bridge', 'river']),
            Q('troll-picnic', 'A picnic on the bridge.', 'end=picnic', ['village', 'bread']),
            Q('troll-gobble', 'The troll gobbles someone up.', 'end=gobbled', ['ghost', 'raven']),
        ],
    },
    {
        id: 'knight', title: 'The Knight and the Dragon', village: 'ember',
        blurb: 'Someone has been carried off to the mountain. A hero rides to the rescue.',
        art: 'a craggy mountaintop under a dramatic sunset with a ruined tower and smoke curling from a cave',
        slots: [S('K', 'a hero', 'being'), S('D', 'who carried them off', 'being'), S('W', 'what the hero brings', 'thing'), S('P', 'who needs saving', 'being')],
        beats: [
            [D('{D} had carried {P} off to the top of the mountain.', 'fly D P')],
            [D('Up the mountain rode {K}, holding {W}.', 'walk K')],
            [
                V('D.fierce & W=magicsword', '{W} blazed so brightly that {D} bowed low and gave {P} back at once.', 'glow K D', { end: 'bow' }),
                V('D.fierce & W.weapon & K.brave', '{K} and {D} fought all day and all night, and in the end they shook hands.', 'fight K D', { end: 'draw' }),
                V('D.fierce & W.food', '{K} offered {W}. It turned out {D} was only hungry, not wicked at all!', 'give K D', { end: 'snack' }),
                V('D.fierce', '{D} sneezed a puff of fire, and {K} rode home with a sooty face.', 'burn K', { end: 'singed' }),
                V('P.fierce', 'But {P} turned out to be scarier than {D}, and {D} begged {K} to take {P} home.', 'flee D', { end: 'scary' }),
                D('{D} let {P} go at once and said sorry very nicely.', 'cheer P', { end: 'sorry' }),
            ],
            [
                V('end=bow & D=dragon', 'Then {D} gave {K} a glowing ember from its own heart, as a token of peace.', 'gold K', { make: 'dragonscale' }),
                V('end=draw', 'They became the best of friends.', 'cheer K D'),
            ],
        ],
        quests: [
            M('knight-bow', 'The dragon bows before an enchanted sword.', 'D=dragon & end=bow', ['knight', 'yeti', 'goldtouch']),
            Q('knight-snack', 'The beast was only hungry.', 'end=snack', ['cheese', 'tower']),
            Q('knight-singe', 'A hero gets singed.', 'end=singed', ['fire', 'rope']),
            Q('knight-scary', 'The rescued one is scarier than the kidnapper.', 'end=scary', ['bear', 'dungeon']),
        ],
    },

    // =================================================================== GLIMMERHOLD
    {
        id: 'slipper', title: 'The Glass Slipper', village: 'glimmer',
        blurb: 'Someone searches the kingdom with a clue. Who does it belong to?',
        art: 'a grand palace hall with a sweeping staircase, red carpet, velvet cushion and tall windows',
        slots: [S('K', 'who searches', 'person'), S('S', 'what was left behind', 'thing'), S('C', 'who tries it', 'person')],
        beats: [
            [D('{K} searched the whole kingdom, carrying {S} on a velvet cushion.', 'walk K')],
            [
                V('S=slipper & C=cinderella', '{C} slipped it on, and it fit perfectly!', 'glow C', { end: 'fit' }),
                V('S=slipper & (C.wicked | C.greedy)', '{C} squeezed and squashed and shoved, but it would not go on.', 'boom C', { end: 'squeeze' }),
                V('S=slipper', '{C} tried it on. It almost fit... but not quite.', 'cry C', { end: 'almost' }),
                V('S.garment', '{C} tried {S} on. It fit nicely, but it was not what {K} was looking for.', 'tell', { end: 'wrong' }),
                D('{C} tried to put on {S}. It did not go well.', 'laugh C', { end: 'silly' }),
            ],
            [
                V('end=fit', '{K} and {C} were married that very day, with cake for the whole city.', 'wed K C', { make: 'cake' }),
                V('end=squeeze', 'Off went {K} to the next house, and the next...', 'walk K'),
            ],
        ],
        quests: [
            M('slip-fit', 'The glass slipper finds its true owner.', 'end=fit', ['evilqueen', 'stepsisters', 'mirror']),
            Q('slip-squeeze', 'Someone squeezes into the wrong shoe.', 'end=squeeze', ['peacock', 'cobbler']),
            Q('slip-silly', 'Someone tries to wear something silly.', 'end=silly', ['elf', 'hen']),
        ],
    },
    {
        id: 'clothes', title: 'The Emperor\'s New Clothes', village: 'glimmer',
        blurb: 'A vain ruler, a sly tailor, and an outfit that may not exist.',
        art: 'a bustling royal parade street with bunting, cobblestones, cheering townsfolk and a palace balcony',
        slots: [S('E', 'a vain ruler', 'person'), S('T', 'a sly tailor', 'person'), S('G', 'the "magic cloth"', 'thing'), S('C', 'someone in the crowd', 'being')],
        beats: [
            [
                V('E.vain', '{E} loved fine clothes more than anything in the world.', 'enter E', { set: 'vain' }),
                D('{E} did not care much about clothes, and wore the same comfy jumper every day.', 'enter E'),
            ],
            [
                V('T.trickster', 'One day {T} arrived holding up {G}. "Cloth so fine that only the wise can see it!"', 'trick T E', { set: 'swindle' }),
                D('One day {T} arrived with {G}. "This is {G}," said {T}, honestly.', 'give T E'),
            ],
            [
                V('#vain & #swindle', '{E} paid a fortune for nothing at all, and paraded through town in it.', 'walk E', { set: 'parade', make: 'newclothes' }),
                V('#swindle', '"That\'s just {G}," said {E}, and bought nothing.', 'laugh E', { end: 'wise' }),
                D('{E} bought {G} and was very pleased with it.', 'cheer E', { end: 'bought' }),
            ],
            [
                V('#parade & C.child', '"But he hasn\'t got anything on!" shouted {C}. The whole town burst out laughing, and {E} laughed too.', 'laugh C E', { end: 'truth' }),
                V('#parade & C.beast', '{C} said "{C.says}" Nobody knew what it meant, so the parade went on.', 'tell', { end: 'parade' }),
                V('#parade', '"Lovely outfit, sire," said {C}. (It was not.)', 'cheer C', { end: 'parade' }),
            ],
        ],
        quests: [
            M('clothes-truth', 'A child tells the truth at the parade.', 'end=truth', ['tailor', 'rapunzel', 'transformation']),
            Q('clothes-parade', 'Nobody says a word about the outfit.', 'end=parade', ['jester', 'harp']),
            Q('clothes-wise', 'The ruler is too wise to be fooled.', 'end=wise', ['owl', 'library']),
        ],
    },
    {
        id: 'mirror', title: 'Mirror, Mirror', village: 'glimmer',
        blurb: 'Someone asks a mirror a question. The answer makes them jealous...',
        art: 'a dark gothic royal chamber with purple curtains, candelabras and an ornate golden wall mirror',
        slots: [S('Q', 'who asks', 'person'), S('M', 'a mirror', 'thing'), S('F', 'the fairest of them all', 'being'), S('A', 'a gift', 'thing')],
        beats: [
            [
                V('M=magicmirror', '"Mirror, mirror, on the wall," said {Q}, "who is the fairest of them all?"', 'enter Q', { set: 'magic' }),
                V('M.glass', '"Mirror, mirror," asked {Q}. {M} just showed {Q}\'s own face, looking rather silly.', 'laugh Q', { end: 'plain' }),
                D('{Q} asked {M} a question. {M} said nothing at all, being {M}.', 'tell', { end: 'silent' }),
            ],
            [
                V('#magic & Q.vain', '"{F} is the fairest!" said the mirror. {Q} turned green with jealousy.', 'roar Q', { set: 'jealous' }),
                V('#magic', '"{F} is fairest," said the mirror. "Good for {F}," said {Q}.', 'cheer Q', { end: 'content' }),
            ],
            [
                V('#jealous & A=poisonapple', '{Q} put on an old woman\'s shawl and gave {F} {A}. {F} took one bite... and fell into an enchanted sleep.', 'sleep F', { end: 'sleep', make: 'glasscoffin' }),
                V('#jealous & A.food', '{Q} gave {F} {A}. It was a perfectly ordinary {A.name}. "Thank you!" said {F}.', 'give Q F', { end: 'thanks' }),
                V('#jealous & A.cursed', '{Q} gave {F} {A}, but {F} was far too sensible to touch it.', 'tell', { end: 'sensible' }),
                V('#jealous', '{Q} gave {F} {A}, hoping it was cursed. It was not.', 'give Q F', { end: 'gift' }),
            ],
            [
                V('end=sleep & F.kind', 'The seven dwarfs laid {F} in a glass case among the flowers, and waited for a prince.', 'cry'),
            ],
        ],
        quests: [
            M('mirror-apple', 'The fairest falls under the poisoned apple\'s spell.', 'end=sleep', ['snowwhite', 'crystal', 'blessing']),
            Q('mirror-thanks', 'A jealous gift turns out perfectly fine.', 'end=thanks', ['pie', 'rose']),
            Q('mirror-content', 'Someone is happy for the fairest.', 'end=content', ['queen', 'goldfinch']),
        ],
    },
    {
        id: 'midas', title: 'The Golden Touch', village: 'glimmer',
        blurb: 'Someone wishes that everything they touch turned to gold. Careful...',
        art: 'a sumptuous golden treasure room with marble pillars, a fountain and gold-leaf ceilings',
        slots: [S('K', 'who makes the wish', 'person'), S('M', 'the wish', 'magic'), S('T', 'the first thing touched', 'being thing'), S('F', 'a loved one', 'being')],
        beats: [
            [
                V('M=goldtouch | M.wish', '{K} wished that everything {K} touched would turn to gold. And it was so!', 'spark K', { set: 'gold' }),
                D('{K} wished for gold, but the magic was {M}, which does not do gold.', 'spark K', { end: 'fizzle' }),
            ],
            [
                V('#gold & T.being', '{K} patted {T}, and {T} turned to solid gold!', 'gold T', { make: 'statue', morph: 'T' }),
                V('#gold', '{K} touched {T}, and it turned to shining gold!', 'gold T', { make: 'gold' }),
            ],
            [
                V('#gold & (F.flying | F.trickster | F.clever)', 'Then {F} saw the golden hug coming, and dodged it just in time!', 'flee F', { end: 'dodge' }),
                V('#gold', 'Then {F} ran to give {K} a hug... and became a golden statue too!', 'gold F', { set: 'sad', make: 'statue', morph: 'F' }),
            ],
            [
                V('#sad & K.greedy', '{K} hardly noticed, and went on touching things until {K} was gold from crown to toes.', 'gold K', { end: 'greed', make: 'greedking', morph: 'K' }),
                V('#sad', '{K} wept and wished it all undone. The river washed the gold away, and {F} hugged {K} for real.', 'love K F', { end: 'undone' }),
            ],
        ],
        quests: [
            M('midas-undone', 'Someone learns that love is worth more than gold.', 'end=undone', ['chest', 'garden', 'crown']),
            Q('midas-greed', 'Someone becomes the Golden King.', 'end=greed', ['coin', 'jewel']),
            Q('midas-fizzle', 'A wish for gold fizzles.', 'end=fizzle', ['clover', 'bell']),
        ],
    },
    {
        id: 'tourney', title: 'The Grand Tournament', village: 'glimmer',
        blurb: 'Trumpets! Two champions ride into the lists. One has a very unusual steed.',
        art: 'a medieval tournament field with striped tents, fluttering banners, a wooden jousting fence and grandstands',
        slots: [S('K', 'a champion', 'being'), S('R', 'a rival', 'being'), S('S', 'the champion\'s steed', 'being'), S('P', 'the prize', 'thing')],
        beats: [
            [
                V('S.flying & S.mount', 'Trumpets! {K} swooped in on {S}, high over the crowd!', 'fly K', { set: 'fly' }),
                V('S.mount', 'Trumpets! {K} galloped in on {S}.', 'walk K', { set: 'ride' }),
                D('Trumpets! {K} rode in on {S}. Sort of. {S} sat down.', 'laugh S', { set: 'sat' }),
            ],
            [D('Then in rode {R}, waving to the crowd.', 'enter R')],
            [
                V('#fly', '{K} swooped, and {R} fell off in surprise!', 'fly K', { set: 'win' }),
                V('R.trickster', '{R} cheated with a banana peel, and {K} went flying.', 'trick R K', { end: 'cheat' }),
                V('#ride & K.brave & R.brave', 'Clash! Clang! {K} and {R} were so evenly matched that the judges called it a draw.', 'fight K R', { end: 'draw' }),
                V('#ride & K.brave', 'Clash! {K} knocked {R} clean out of the saddle!', 'fight K R', { set: 'win' }),
                D('{R} won easily, and {K} waved anyway.', 'cheer R', { end: 'lost' }),
            ],
            [
                V('#win & #fly', 'The queen was so amazed that she gave {K} {P}, AND placed the Crown of Stars on {K}\'s head!', 'gold K', { end: 'stars', make: 'crownoflight' }),
                V('#win', 'The king gave {K} {P}, and everyone cheered.', 'cheer K', { end: 'win' }),
            ],
        ],
        quests: [
            M('tourney-stars', 'A champion wins the tournament on a flying steed.', 'end=stars', ['flight', 'castle', 'shrink']),
            Q('tourney-cheat', 'A rival cheats with a banana peel.', 'end=cheat', ['monkey', 'thief']),
            Q('tourney-draw', 'The joust is a draw.', 'end=draw', ['shield', 'throne']),
        ],
    },

    // =================================================================== WITCHWOOD HOLLOW
    {
        id: 'tower', title: 'The Tall Tower', village: 'witch',
        blurb: 'Someone is locked in a tower with no door. Someone else comes calling below.',
        art: 'a tall lonely stone tower in a misty dark forest with a single window at the top, ivy climbing up',
        slots: [S('R', 'who is in the tower', 'person'), S('W', 'who locked them in', 'person'), S('H', 'a hopeful visitor', 'being'), S('T', 'a way up', 'thing')],
        beats: [
            [D('{W} locked {R} at the top of a tall tower with no door and no stairs.', 'enter W R')],
            [D('One day {H} called up: "{R}, {R}, let down your hair!"', 'enter H')],
            [
                V('R=rapunzel', 'Down tumbled a golden braid, long as a river!', 'grow R', { set: 'braid up', make: 'braid' }),
                V('H.flying', '{R} had short hair, but {H} simply flew up to the window ledge.', 'fly H', { set: 'up' }),
                V('T.high | T=rope | T=braid', '{R} had short hair, so {H} climbed up {T} instead.', 'climb H', { set: 'up' }),
                D('{R} had short hair, and {H} could not get up with only {T}.', 'cry H', { set: 'stuck' }),
            ],
            [
                V('#up & W.wicked & W.magical & !#braid', 'But {W} was waiting at the window and turned {H} into a toad!', 'morph H', { end: 'toad', make: 'toad', morph: 'H' }),
                V('#up & !W.wicked', '{W} came home, saw them both and said, "Oh! I would have let you out if you had only asked."', 'laugh W', { end: 'asked' }),
                V('#up', 'Together {R} and {H} climbed down and ran away to be happy.', 'flee R H', { end: 'escape' }),
                V('#stuck', 'So they wrote each other letters every day, tied to the legs of pigeons.', 'give H R', { end: 'letters', make: 'letter' }),
            ],
        ],
        quests: [
            M('tower-hair', 'Rapunzel lets down her hair and escapes.', 'R=rapunzel & end=escape', ['mooncurse', 'spider', 'bat']),
            Q('tower-letters', 'Two friends write letters.', 'end=letters', ['quill', 'key']),
            Q('tower-toad', 'A visitor is turned into a toad.', 'end=toad', ['toad', 'swamp']),
        ],
    },
    {
        id: 'moon', title: 'Under the Full Moon', village: 'witch',
        blurb: 'Someone walks home under the full moon. Something strange happens.',
        art: 'a moonlit forest road with a huge glowing full moon, silver mist and silhouetted trees',
        slots: [S('V', 'who walks home', 'being'), S('M', 'the moonlight', 'magic'), S('F', 'a friend', 'being'), S('C', 'a cure', 'thing')],
        beats: [
            [D('{V} walked home through the woods under the full moon.', 'walk V')],
            [
                V('M=mooncurse', '{M} fell on {V}... fur sprouted, ears grew pointy... AWOOOO!', 'morph V', { set: 'were', make: 'werewolf', morph: 'V' }),
                V('M.luck', 'The moon smiled down on {V}, and {V} found a silver coin on the path.', 'gold V', { end: 'lucky', make: 'coin' }),
                V('M.sleep', '{V} yawned and fell asleep under a tree till morning.', 'sleep V', { end: 'nap' }),
                D('{M} sparkled in the moonlight, and {V} thought it was very pretty.', 'spark V', { end: 'pretty' }),
            ],
            [
                V('#were & (F.brave | F.kind)', '{F} did not run away. "I know you\'re still in there," said {F}.', 'enter F', { set: 'stay' }),
                V('#were', '{F} saw the werewolf and ran away screaming!', 'flee F', { end: 'scared' }),
            ],
            [
                V('#stay & C.love', '{F} held out {C}... and with a sigh, the werewolf was {V} again!', 'morph V', { end: 'cured', make: { of: 'V', map: { werewolf: 'villager', '*': '' } } }),
                V('#stay & C.food', '{F} gave the werewolf {C}, and they became best friends anyway.', 'give F V', { end: 'pet' }),
                V('#stay', '{F} sat with the werewolf till dawn, and they howled at the moon together.', 'sing F V', { end: 'howl' }),
            ],
            [
                V('end=cured', 'And a star fell from the sky, right into {F}\'s hands.', 'glow F', { make: 'star' }),
            ],
        ],
        quests: [
            M('moon-cure', 'A werewolf is cured by a friend\'s love.', 'end=cured', ['spellbook', 'hermit', 'squirrel']),
            Q('moon-howl', 'Friends howl at the moon together.', 'end=howl', ['wolf', 'drum']),
            Q('moon-scared', 'A friend runs away from a werewolf.', 'end=scared', ['candle', 'ghost']),
        ],
    },
    {
        id: 'newspell', title: 'The Witch\'s New Spell', village: 'witch',
        blurb: 'A witch has forgotten all her spells. Someone brings a gift.',
        art: 'a cosy cluttered witch\'s workshop with tall shelves of potions, a cauldron, hanging herbs and a big round window',
        slots: [S('W', 'who needs a new spell', 'person'), S('G', 'who brings a gift', 'being'), S('B', 'the gift', 'thing'), S('I', 'a secret ingredient', 'thing')],
        beats: [
            [
                V('W.magical', '{W} had forgotten every single spell she ever knew. "Not even a little one!" she wailed.', 'cry W', { set: 'witch' }),
                D('{W} had never known any spells at all, but wanted one very badly.', 'cry W'),
            ],
            [
                V('B=spellbook', 'Then {G} knocked at the door with {B}. "For you!"', 'give G W', { set: 'book' }),
                V('B.magical', 'Then {G} brought {B}. "Maybe this will help?"', 'give G W', { set: 'book' }),
                D('Then {G} brought {B}. It was not a spellbook, but {W} read it anyway.', 'give G W', { set: 'fake' }),
            ],
            [
                V('#book & #witch & (I.enchanted | I.light)', 'Into the cauldron went {I}. The pages glowed, the cauldron sang, and a brand-new spell was born!', 'spark W', { end: 'newspell', make: 'newspell' }),
                V('#book & I.enchanted', 'Into the cauldron went {I}. It sparkled, but {W} had no magic to catch the spell.', 'spark', { end: 'sparkle' }),
                V('#book | I.food', '{W} stirred in {I}... and made a rather nice soup.', 'cheer W G', { end: 'soup' }),
                D('{W} stirred in {I}. The cauldron burped and fell silent.', 'boom', { end: 'burp' }),
            ],
            [
                V('end=newspell & W.wicked & G.kind', '{W} was so touched by the gift that she promised to use her new spell only for good.', 'love W G', { end: 'goodwitch' }),
                V('end=newspell', '"Thank you!" cried {W}, and the spell twinkled in her hands.', 'cheer W G'),
            ],
        ],
        quests: [
            M('new-spell', 'A witch is given a brand-new spell.', 'W.magical & made=newspell', ['crystal', 'invisibility', 'apprentice']),
            Q('new-good', 'A wicked witch turns good.', 'end=goodwitch', ['speech', 'fairy']),
            Q('new-soup', 'A spell becomes soup.', 'end=soup', ['porridge', 'cauldron']),
        ],
    },
    {
        id: 'bargain', title: 'The Midnight Bargain', village: 'witch',
        blurb: 'At the crossroads at midnight, someone meets a stranger in a dark cloak.',
        art: 'a misty crossroads at midnight with a crooked signpost, a lantern on a post and bare twisted trees',
        slots: [S('S', 'someone who wants something', 'person'), S('D', 'a stranger in a cloak', 'person'), S('W', 'what they want', 'magic'), S('P', 'what they pay', 'thing')],
        beats: [
            [
                V('D.wicked & D.magical', 'At midnight, {S} met {D} at the crossroads. "What is your heart\'s desire?" hissed {D}.', 'enter D', { set: 'deal' }),
                V('D.magical', 'At midnight, {S} met {D}, who was kind, and offered help for free.', 'enter D', { set: 'kind' }),
                D('At midnight, {S} met {D}, who was only waiting for a coach.', 'enter D', { end: 'coach' }),
            ],
            [V('#deal | #kind', '"I want {W}," said {S}.', 'tell')],
            [
                V('#deal & P.cursed', '{S} paid with {P}... and the curse jumped onto {D} instead! Ha!', 'trick S D', { end: 'tricked' }),
                V('#deal & S.trickster', '{S} paid with a promise, with fingers crossed behind the back.', 'trick S D', { end: 'cheated' }),
                V('#deal & P.treasure', '{S} paid with {P}.', 'give S D', { set: 'paid' }),
                V('#deal', '{P} was not enough, so {D} took {S}\'s shadow instead!', 'steal D S', { end: 'shadow' }),
                V('#kind', '{D} smiled and waved a hand.', 'spark D', { set: 'paid' }),
            ],
            [
                V('#paid & W.wish', 'And so {D} kept the bargain: in {S}\'s hands swam a little fish made of stars.', 'appear', { end: 'deal', make: 'wishfish' }),
                V('#paid & W.love', 'And so {D} kept the bargain: a bottle of love potion, pink and giggling.', 'appear', { end: 'deal', make: 'lovepotion' }),
                V('#paid & W.sleep', 'And so {D} kept the bargain: a bottle of sleeping draught.', 'appear', { end: 'deal', make: 'sleepdraught' }),
                V('#paid & W.flying', 'And so {D} kept the bargain: a pair of boots that stride seven leagues at a step.', 'appear', { end: 'deal', make: 'leagueboots' }),
                V('#paid & W.trickster', 'And so {D} kept the bargain: a cloak you could see right through.', 'appear', { end: 'deal', make: 'cloakinvis' }),
                V('#paid', '{D} kept the bargain, and {S} had {W} at last.', 'spark S', { end: 'deal' }),
            ],
        ],
        quests: [
            M('bargain-trick', 'The cloaked stranger is out-tricked.', 'end=tricked', ['wish', 'lamp', 'snowqueen']),
            Q('bargain-shadow', 'Someone loses their shadow.', 'end=shadow', ['ghost', 'mirror']),
            Q('bargain-cloak', 'An invisible cloak is bargained for.', 'made=cloakinvis', ['map', 'thief']),
        ],
    },
    {
        id: 'beauty', title: 'The Beast\'s Castle', village: 'witch',
        blurb: 'A traveller shelters in a gloomy castle. Its master is not what they seem.',
        art: 'a gloomy enchanted castle hall in winter with a grand fireplace, dusty chandeliers and frosted rose garden beyond',
        slots: [S('G', 'a lost traveller', 'person'), S('H', 'the castle\'s master', 'being'), S('R', 'something picked from the garden', 'thing'), S('K', 'what breaks the spell', 'magic')],
        beats: [
            [
                V('H=beast', '{G} took shelter in a gloomy castle. Its master was {H}, who roared at the door.', 'roar H', { set: 'cursed' }),
                V('H.fierce', '{G} took shelter in a gloomy castle, where {H} prowled the halls.', 'roar H'),
                D('{G} took shelter in a gloomy castle, where {H} was the host.', 'enter H'),
            ],
            [
                V('R.love', 'In the frosty garden, {G} picked {R}. "THAT WAS MY ROSE!" roared {H}.', 'roar H', { set: 'rose' }),
                D('In the garden, {G} picked {R}. {H} did not mind.', 'enter G'),
            ],
            [
                V('G.kind', 'Day by day, {G} and {H} read books by the fire, and slowly became friends.', 'love G H', { set: 'kind' }),
                D('{G} grumbled and sulked and wanted to go home.', 'cry G'),
            ],
            [
                V('#cursed & #kind & K.love', 'As the last petal fell, {G} gave {H} {K}... and in a whirl of light, {H} became a prince again!', 'morph H', { end: 'love', make: 'prince enchantedrose', morph: 'H' }),
                V('#cursed & #kind', '{G} and {H} stayed friends forever, fur and all.', 'cheer G H', { end: 'friends' }),
                V('#cursed', '{H} let {G} go home, and was lonely ever after.', 'cry H', { end: 'lonely' }),
                V('#kind', 'They had tea every Tuesday from then on.', 'cheer G H', { end: 'tea' }),
                D('{G} went home the next morning, glad to be out of there.', 'walk G', { end: 'home' }),
            ],
        ],
        quests: [
            M('beauty-love', 'The Beast\'s curse is broken by love.', 'H=beast & end=love', ['fairyqueen', 'kiss', 'curse']),
            Q('beauty-friends', 'A beast and a guest stay friends, fur and all.', 'end=friends', ['teapot', 'library']),
            Q('beauty-tea', 'Tea every Tuesday.', 'end=tea', ['hammer', 'cow']),
        ],
    },

    // =================================================================== THE HEART TREE
    {
        id: 'finale', title: 'The Last Tale', village: 'heart',
        blurb: 'The Grey Hush has swallowed the kingdom\'s stories. One last tale must be told at the Heart Tree.',
        art: 'a giant ancient glowing heart tree with golden leaves on a hill, grey mist swirling around its roots, a starry sky',
        slots: [S('H', 'the hero', 'person'), S('S', 'a trusty steed', 'beast'), S('T', 'a legendary treasure', 'thing'), S('M', 'the final magic', 'magic')],
        beats: [
            [D('Long ago, the Grey Hush crept over Fablemere and swallowed its stories, one by one, until only one tale was left.', 'boom')],
            [
                V('S.flying & S.mount', '{H} leapt onto {S}, and they soared high over the grey, straight to the Heart Tree!', 'fly H S', { set: 'flew' }),
                V('S.mount', '{H} rode {S} through the grey fog, all the way to the Heart Tree.', 'walk H S', { set: 'rode' }),
                D('{H} walked to the Heart Tree, with {S} trotting faithfully behind.', 'walk H S', { set: 'walked' }),
            ],
            [
                V('T.legend', 'The Grey Hush rose to swallow {H}. But {H} held up {T}, and it blazed with every story ever told!', 'glow H', { set: 'blaze' }),
                D('The Grey Hush rose up. {H} held up {T}. The Hush yawned.', 'roar', { set: 'yawn' }),
            ],
            [
                V('#blaze & #flew & (M.wish | M=newspell | M.love)', 'Then {H} spoke {M}, and the Heart Tree burst into bloom! Light poured into every village, and every story came home.', 'gold H S', { end: 'restored', make: 'kingdomheart' }),
                V('#blaze & (M.wish | M=newspell | M.love)', '{H} spoke {M}, and the tree began to glow... but {H} had come too slowly, and only the nearest villages shone again.', 'glow H', { end: 'dawn' }),
                V('#blaze', '{H} cast {M}. The Hush shrank back, but the tree stayed dark. Something was missing.', 'spark H', { end: 'almost' }),
                D('{H} cast {M}, and the grey swallowed it up. "Not this tale," whispered the Hush.', 'cry H', { end: 'hush' }),
            ],
            [
                V('end=restored', 'And from that day on, in every village in Fablemere, there was always someone telling a story. THE END.', 'cheer H S'),
                V('end=dawn', 'It was a start. Perhaps another telling, a swifter one, could finish the job.', 'tell'),
                D('But a StoryCrafter never gives up. Try another telling!', 'tell'),
            ],
        ],
        quests: [
            M('finale', 'Bring the stories home: fly to the Heart Tree with a legendary treasure and the right magic.', 'end=restored', ['wizard', 'owl'], { win: true }),
            Q('finale-dawn', 'A slow telling lights only the nearest villages.', 'end=dawn', ['horseshoe', 'star']),
        ],
    },

    // =================================================================== FREE PLAY
    {
        id: 'own', title: 'A Tale of Your Own', village: 'heart',
        blurb: 'Free play: a hero, a friend, a foe, a treasure, a place and a magic. Mix anything at all.',
        art: 'an open storybook landscape where the pages unfold into hills, a castle, a forest and a sea under a golden sky',
        slots: [S('H', 'a hero', 'being'), S('F', 'a friend', 'being'), S('X', 'a foe', 'being'), S('T', 'a treasure', 'thing'), S('L', 'a place', 'place'), S('M', 'a magic', 'magic')],
        beats: [
            [
                V('L.water', 'Once upon a time, by {L}, there lived {H}.', 'enter H'),
                V('L.high', 'Once upon a time, high up in {L}, there lived {H}.', 'enter H'),
                V('L.dark', 'Once upon a time, deep in {L}, there lived {H}.', 'enter H'),
                D('Once upon a time, in {L}, there lived {H}.', 'enter H'),
            ],
            [
                V('F.flying', '{H}\'s best friend was {F}, who could fly.', 'fly F', { set: 'wings' }),
                V('F.clever | F.trickster', '{H}\'s best friend was {F}, the cleverest creature for miles.', 'enter F', { set: 'wits' }),
                V('F.big | F.giant | F.fierce', '{H}\'s best friend was {F}, who was enormous.', 'enter F', { set: 'muscle' }),
                D('{H}\'s best friend was {F}.', 'enter F'),
            ],
            [
                V('X.wicked | X.fierce', 'One day {X} stole {T}! "{X.says}"', 'steal X', { set: 'foe' }),
                V('X.greedy | X.hungry', 'One day {X} gobbled {T} right up. "{X.says}"', 'eat X', { set: 'foe' }),
                D('One day {X} borrowed {T} and forgot to give it back.', 'walk X', { set: 'mild' }),
            ],
            [
                V('#foe & #wings', '{F} flew {H} straight to {X}\'s hiding place.', 'fly F H'),
                V('#foe & #wits', '{F} found {X}\'s footprints and followed them.', 'walk F H'),
                V('#foe & #muscle', '{F} stomped after {X}, shaking the ground.', 'walk F H'),
                V('#foe', '{H} and {F} set off after {X}, though it was a very long way.', 'walk H F'),
                D('{H} and {F} went round to {X}\'s house to ask nicely.', 'walk H F'),
            ],
            [
                V('M.love', '{H} cast {M}, and {X} was so overcome with love that {X} gave {T} back with a kiss.', 'love X H', { end: 'love' }),
                V('M.sleep', '{H} cast {M}, and {X} curled up and snored, and {H} took {T} home.', 'sleep X', { end: 'sleep' }),
                V('M.transform', '{H} cast {M}, and {X} turned into {made}!', 'morph X', { end: 'changed', make: { of: 'X', map: TRANSFORM }, morph: 'X' }),
                V('M.ice', '{H} cast {M}, and {X} froze solid till spring.', 'freeze X', { end: 'frozen' }),
                V('M.fire', '{H} cast {M}, and {X} ran off with a smoking bottom.', 'burn X', { end: 'fire' }),
                V('M.grow', '{H} cast {M} and grew so tall that {X} handed {T} straight back.', 'grow H', { end: 'grow' }),
                V('M.shrink', '{H} cast {M}, and {X} shrank so small that {T} fell right out of {X}\'s pocket.', 'shrink X', { end: 'shrink' }),
                V('M.flying', '{H} cast {M} and swooped down and snatched {T}!', 'fly H', { end: 'fly' }),
                V('M.luck | M.wish', '{H} cast {M}, and by pure luck {X} tripped over and dropped {T}.', 'cheer H', { end: 'luck' }),
                V('M.curse', '{H} cast {M}, and {X} got the hiccups so badly that {T} popped out.', 'boom X', { end: 'curse' }),
                D('{H} cast {M}, and everyone was so astonished that they forgot what they were fighting about.', 'spark H', { end: 'astonish' }),
            ],
            [
                V('#mild', 'And they all had tea together. The end.', 'cheer H F X'),
                D('And {H} and {F} lived happily ever after. The end.', 'cheer H F'),
            ],
        ],
        quests: [
            Q('own-first', 'Tell a tale of your very own.', '!end=none', ['phoenix']),
        ],
    },
];

export const VILLAGES = [
    { id: 'thimble', name: 'Thimblewick', need: 0, gifts: [], tales: ['wedding', 'spell', 'woods', 'pigs', 'market'], x: 0.22, y: 0.68,
        blurb: 'A sleepy meadow village, and your home. The book was found in its old library.',
        art: 'a cozy meadow village of thatched cottages, a duck pond, an old stone library and rolling green hills at golden hour' },
    { id: 'moss', name: 'Mossbrook', need: 3, gifts: ['fairy', 'frog', 'forest', 'spindle', 'curse'], tales: ['sleeping', 'frogwell', 'ginger', 'ball', 'spin'], x: 0.18, y: 0.32,
        blurb: 'A green village under the fey woods, where the mushrooms glow at night.',
        art: 'a fairytale village of mushroom-roofed cottages beneath enormous mossy trees, fireflies and little streams' },
    { id: 'salt', name: 'Saltmarrow', need: 7, gifts: ['fisherman', 'fish', 'sea', 'lantern', 'bottle', 'island'], tales: ['mermaid', 'fishwish', 'pirate', 'serpent', 'lighthouse'], x: 0.78, y: 0.72,
        blurb: 'A fishing town of crooked houses on a windy bay.',
        art: 'a seaside fishing village of crooked colourful houses on a windy bay, a harbour with boats, gulls and a lighthouse' },
    { id: 'ember', name: 'Emberpeak', need: 11, gifts: ['dragon', 'mountain', 'cave', 'giant', 'troll', 'sword'], tales: ['hoard', 'egg', 'beanstalk', 'troll', 'knight'], x: 0.56, y: 0.2,
        blurb: 'A mining town clinging to the mountainside. The dragon on the peak keeps everyone warm (and nervous).',
        art: 'a mountain mining village of stone houses clinging to a steep slope, a smoking volcano peak and a dragon silhouette in the sky' },
    { id: 'glimmer', name: 'Glimmerhold', need: 15, gifts: ['king', 'emperor', 'throne', 'castle', 'knave'], tales: ['slipper', 'clothes', 'mirror', 'midas', 'tourney'], x: 0.82, y: 0.38,
        blurb: 'The royal city, all towers and banners. The king loves a good story.',
        art: 'a grand fairytale royal city of white towers, blue roofs and golden banners on a hill above a river' },
    { id: 'witch', name: 'Witchwood Hollow', need: 19, gifts: ['sorcerer', 'cauldron', 'hut', 'raven', 'wolf'], tales: ['tower', 'moon', 'newspell', 'bargain', 'beauty'], x: 0.36, y: 0.12,
        blurb: 'A hollow in the dark woods. Not everyone here is wicked, but quite a lot of them are.',
        art: 'a spooky but charming hollow in a dark twisted wood with crooked witch cottages, purple lanterns and a big moon' },
    { id: 'heart', name: 'The Heart Tree', need: 24, gifts: [], tales: ['finale'], x: 0.5, y: 0.5,
        blurb: 'The ancient tree at the centre of the kingdom, where every story begins and ends.',
        art: 'a giant ancient glowing tree on a hill at the centre of a kingdom, misty grey veil around it, warm light inside' },
];

export const START = {
    found: ['prince', 'princess', 'knave', 'villain', 'horse', 'villager', 'wolf', 'transformation'],
    pages: ['wedding'],
};

export const TALE_BY_ID = Object.fromEntries(TALES.map((t) => [t.id, t]));
export const VILLAGE_BY_ID = Object.fromEntries(VILLAGES.map((v) => [v.id, v]));
export const QUESTS = TALES.flatMap((t) => t.quests.map((q) => ({ ...q, tale: t.id })));
export const QUEST_BY_ID = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
export const MAIN_COUNT = QUESTS.filter((q) => q.main && !q.win).length;
