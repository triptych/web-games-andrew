// StoryCrafter — Moonlit Monsters' tales and places (the monster book). Pure data.
// The tale language is in tales.js and ../story.js. Every id here starts with mo- so no book's ids clash.

import { V, D, S, Q, M } from './dsl.js';

const MONSTROUS = '(A.monster | A.undead)';
const mon = (k) => MONSTROUS.replace(/A/g, k);

export const TALES = [
    // =================================================================== HOLLOW TOWN
    {
        id: 'mo-treat', title: 'Trick or Treat', village: 'hollow',
        blurb: 'A costume, a doorstep and a knock-knock. Who opens the door?',
        art: 'a crooked cobbled street at night lined with jack-o\'-lanterns, a creaky front door with a knocker and autumn leaves',
        slots: [S('K', 'a trick-or-treater', 'person'), S('C', 'a costume', 'thing'), S('H', 'who opens the door', 'being')],
        beats: [
            [
                V('C.garment & C.spooky', '{K} put on {C} and looked truly terrifying. Well, a bit.', 'enter K', { set: 'scary' }),
                V('C.garment', '{K} put on {C} as a costume.', 'enter K'),
                D('{K} had no costume, so carried {C} and hoped for the best.', 'enter K', { set: 'nocos' }),
            ],
            [
                V(mon('H'), 'Knock knock! The door creaked open, and there stood {H}! "{H.says}"', 'appear H', { set: 'monster' }),
                V('H.beast', 'Knock knock! {H} answered the door, which was surprising.', 'appear H', { set: 'beast' }),
                D('Knock knock! {H} opened the door. "{H.says}"', 'appear H'),
            ],
            [
                V('#monster & #scary', '{H} took one look at {K} and screamed! Then laughed, and handed over the biggest bag of sweets in town.', 'laugh H K', { end: 'jackpot' }),
                V('#monster & #nocos', '"Where\'s your costume?" asked {H}. "This IS my costume," said {K}, holding up {C}. {H} was deeply impressed.', 'give H K', { end: 'clever' }),
                V('#monster', '{K} screamed. {H} screamed. Then they both laughed, and shared the sweets.', 'laugh H K', { end: 'friends' }),
                V('#beast & H.hungry', '{H} ate all the sweets before {K} could get any.', 'eat H', { end: 'eaten' }),
                V('#beast', '{H} dropped a bone into {K}\'s bucket. It was the thought that counted.', 'give H K', { end: 'bone' }),
                V('#scary & H.kind', '{H} pretended to faint with fright, and gave {K} two handfuls of sweets.', 'cheer K', { end: 'faint' }),
                V('H.wicked', '{H} said "Trick!" and slammed the door. So {K} played a trick: string all over the hedge!', 'trick K H', { end: 'trick' }),
                D('{H} dropped one single sweet into the bucket. "Happy Halloween, dear."', 'give H K', { end: 'one' }),
            ],
            [
                V('end=jackpot | end=friends | end=faint', 'It was the best Halloween night ever.', 'cheer K'),
                D('And {K} went home to count the sweets.', 'walk K'),
            ],
        ],
        quests: [
            M('mo-treat-main', 'Go trick-or-treating at a monster\'s house.', 'end=friends | end=jackpot', ['ghostgirl', 'skull']),
            Q('mo-treat-trick', 'Get tricked, and trick back.', 'end=trick', ['imp']),
            Q('mo-treat-bone', 'A creature opens the door.', 'end=bone', ['bone']),
            Q('mo-treat-eaten', 'A hungry creature eats all the sweets.', 'end=eaten', ['ghostdog']),
            Q('mo-treat-faint', 'Make a kind neighbour faint with fright.', 'end=faint', ['witchgirl']),
        ],
    },
    {
        id: 'mo-ball', title: 'The Monster Ball', village: 'hollow',
        blurb: 'Under the full moon, everyone who\'s anyone dances. Bring a partner, and some music.',
        art: 'a grand old town hall ballroom at night with cobwebbed chandeliers, a moonlit window, streamers of bats and a dance floor',
        slots: [S('A', 'a dancer', 'being'), S('B', 'a partner', 'being'), S('M', 'the music', 'thing')],
        beats: [
            [
                V(`${mon('A')} & ${mon('B')}`, 'Under the full moon, {A} and {B} arrived at the Monster Ball in their finest rags.', 'enter A B', { set: 'both' }),
                V(`${mon('A')} | ${mon('B')}`, 'Under the full moon, {A} brought {B} to the Monster Ball. Some of the guests stared.', 'enter A B', { set: 'mixed' }),
                D('Under the full moon, {A} and {B} sneaked into the Monster Ball, in disguise.', 'enter A B', { set: 'sneak' }),
            ],
            [
                V('M.music & M.spooky', '{M} played a creepy waltz. Wooo-ooo!', 'sing', { set: 'waltz' }),
                V('M.music', '{M} played a jolly jig.', 'sing'),
                D('Nobody had brought any music, so {A} banged {M} like a drum.', 'boom A', { set: 'bang' }),
            ],
            [
                V('#bang & (A.big | A.giant)', '{A} banged so hard the floor cracked, and everyone fell into the cellar.', 'boom', { end: 'cellar' }),
                V('#bang', 'Everyone danced the Stomp, which is a very easy dance.', 'dance A B', { end: 'stomp' }),
                V('#sneak & #waltz', 'The music was so spooky that {A}\'s disguise fell off! Everyone gasped... then cheered.', 'laugh', { end: 'unmasked' }),
                V('#sneak', '{A} and {B} danced so well that nobody guessed they weren\'t monsters.', 'dance A B', { end: 'disguise' }),
                V('#mixed', '{A} and {B} danced, and everyone agreed it doesn\'t matter who you are when the music is good.', 'dance A B', { end: 'together' }),
                V('#both & #waltz', '{A} and {B} waltzed so beautifully that the ghosts wept with joy.', 'dance A B', { end: 'waltz' }),
                D('{A} and {B} did the Wobbly Ghoul, the dance craze of the season.', 'dance A B', { end: 'wobble' }),
            ],
            [
                V('end=together | end=waltz', 'They were crowned King and Queen of the Ball.', 'cheer A B'),
                D('The ball went on till sunrise, when everyone ran for their coffins.', 'flee'),
            ],
        ],
        quests: [
            M('mo-ball-main', 'A monster and a non-monster dance together at the ball.', 'end=together', ['banshee']),
            Q('mo-ball-unmask', 'Lose your disguise on the dance floor.', 'end=unmasked', ['headless']),
            Q('mo-ball-cellar', 'Dance so hard the floor gives way.', 'end=cellar', ['gargoyle']),
        ],
    },
    {
        id: 'mo-pumpkin', title: 'The Great Pumpkin Patch', village: 'hollow',
        blurb: 'Carve a face, light it up. What lives in a pumpkin when the magic gets in?',
        art: 'a moonlit pumpkin patch with huge orange pumpkins, curly vines, a scarecrow post and a carving table with tools',
        slots: [S('C', 'a carver', 'person'), S('P', 'something to carve', 'thing'), S('L', 'something to light it', 'thing magic')],
        beats: [
            [
                V('P=pumpkin', '{C} chose the biggest, roundest pumpkin in the patch.', 'enter C', { set: 'pumpkin' }),
                V('P.food', '{C} couldn\'t find a pumpkin, so carved {P} instead.', 'enter C', { set: 'veg' }),
                D('{C} tried to carve {P}, which was not a vegetable.', 'enter C', { set: 'odd' }),
            ],
            [
                V('#odd', '{C} scratched a face on {P} anyway. It looked surprised.', 'build C'),
                V('C.wicked', '{C} carved a wicked grin.', 'build C', { set: 'grin' }),
                V('C.child', '{C} carved a face with three eyes and one tooth.', 'build C'),
                D('{C} carved a big friendly smile.', 'build C'),
            ],
            [
                V('#pumpkin & L.light', '{C} put {L} inside. The jack-o\'-lantern lit up and grinned at the whole street!', 'glow P', { end: 'lantern', make: 'jackolantern', morph: 'P' }),
                V('#pumpkin & (L.magic | L.magical)', '{C} put {L} inside. The pumpkin blinked, stood up, and put on a crown!', 'morph P', { end: 'king', make: 'pumpkinking', morph: 'P' }),
                V('#veg & L.light', '{C} lit {P} up. It glowed a bit, and smelled of soup.', 'glow P', { end: 'soup' }),
                V('L.light', '{C} lit {P} up. It looked rather fine on the doorstep.', 'glow P', { end: 'doorstep' }),
                D('{C} had nothing to light it with, so {P} sat in the dark, looking sulky.', 'cry C', { end: 'sulky' }),
            ],
            [
                V('end=king', '"Bow before the Pumpkin King!" it boomed. Everyone bowed, giggling.', 'cheer'),
                V('#grin', 'Its wicked grin scared away three crows and one postman.', 'laugh C'),
                D('It was the finest lantern in Hollow Town.', 'cheer C'),
            ],
        ],
        quests: [
            M('mo-pumpkin-main', 'Carve a glowing jack-o\'-lantern.', 'made=jackolantern', ['witchhat']),
            Q('mo-pumpkin-king', 'Crown a pumpkin king.', 'made=pumpkinking', ['carnival']),
            Q('mo-pumpkin-soup', 'Carve a vegetable that isn\'t a pumpkin.', 'end=soup', ['gravedigger']),
        ],
    },
    {
        id: 'mo-scaredy', title: 'The Scaredy Monster', village: 'hollow',
        blurb: 'Even monsters are scared of something. Who helps them be brave?',
        art: 'a messy monster\'s bedroom with a big bed, a wardrobe slightly open, toys on the floor and a full moon in the window',
        slots: [S('M', 'someone scared', 'being'), S('F', 'what they fear', 'being thing'), S('H', 'a helper', 'being')],
        beats: [
            [
                V(mon('M'), '{M} was the scariest thing in Hollow Town, except for one secret: {M} was afraid of {F}.', 'enter M'),
                D('{M} was no monster, but was still very afraid of {F}.', 'enter M', { set: 'notmon' }),
            ],
            [
                V('F.small', '{F} was very small, which somehow made it worse.', 'enter F', { set: 'tiny' }),
                V('F.light', '{F} was SO bright. Monsters like the dark.', 'glow F', { set: 'bright' }),
                V('F.kind | F.gentle', '{F} only wanted to be friends.', 'love F M', { set: 'nice' }),
                D('{F} came closer... and closer...', 'enter F'),
            ],
            [
                V('H.brave & #tiny', '{H} picked up {F} and showed {M} how tiny it was. "See? It\'s more scared of you!"', 'give H M', { end: 'brave' }),
                V('H.brave', '{H} held {M}\'s hand, and together they said hello to {F}.', 'walk H M', { end: 'brave' }),
                V('#nice', '{F} gave {M} a hug, and {M} decided it wasn\'t so bad after all.', 'love F M', { end: 'hug' }),
                V('#bright', '{H} lent {M} a pair of sunglasses. Problem solved!', 'give H M', { end: 'shades' }),
                V('H.trickster', '{H} told {M} that {F} was even more afraid of monsters. It worked!', 'trick H M', { end: 'fib' }),
                V('#notmon', 'In the end {M} decided being scared is perfectly normal, and had a cup of cocoa.', 'tell', { end: 'cocoa' }),
                D('{M} hid under the bed for a week. {H} brought snacks.', 'hide M', { end: 'hide' }),
            ],
            [
                V('end=brave | end=hug', '{M} was never scared of {F} again. Well, hardly ever.', 'cheer M'),
                D('Even monsters have their off days.', 'tell'),
            ],
        ],
        quests: [
            M('mo-scaredy-main', 'A brave friend helps a monster face its fear.', `end=brave & ${mon('M')}`, ['sunglasses']),
            Q('mo-scaredy-shades', 'Be scared of something bright.', 'end=shades', ['nightlight']),
            Q('mo-scaredy-hug', 'The scary thing only wanted a hug.', 'end=hug', ['skelecat']),
        ],
    },

    // =================================================================== THE HAUNTED MANOR
    {
        id: 'mo-vampire', title: 'The Vampire Who Hated the Dark', village: 'manor',
        blurb: 'A creature of the night who is afraid of the dark. Can a friend help?',
        art: 'a grand gloomy manor bedroom with a coffin bed, heavy velvet curtains, portraits and a single candle',
        slots: [S('V', 'someone afraid of the dark', 'person'), S('L', 'something to help', 'thing magic'), S('F', 'a friend', 'being')],
        beats: [
            [
                V('V.undead', '{V} had a secret: {V} was afraid of the dark. Which is awkward, for a creature of the night.', 'cry V', { set: 'vamp' }),
                D('{V} lived in the manor and was afraid of the dark, like plenty of people.', 'cry V'),
            ],
            [
                V('L.fire', '{F} brought {L}. Too hot! It singed {V}\'s cape.', 'burn V', { set: 'singe' }),
                V('L.light', '{F} brought {L}, and the room filled with a soft glow.', 'glow', { set: 'glow' }),
                V('L.sleep', '{F} used {L}. {V} fell asleep before the dark could be scary.', 'sleep V', { set: 'asleep' }),
                D('{F} brought {L}, which did not help at all.', 'tell'),
            ],
            [
                V('#vamp & #glow', '{V} smiled for the first time in three hundred years. "Thank you, my friend!"', 'love V F', { end: 'nightlight' }),
                V('#glow', '{V} could finally read a bedtime story without peeking.', 'cheer V', { end: 'reading' }),
                V('#asleep', 'And {V} slept right through until morning. In the MORNING!', 'sleep V', { end: 'morning' }),
                V('#singe', '{V} ran round the room, flapping. Then they both laughed and laughed.', 'laugh V F', { end: 'singed' }),
                V('F.flying', '{F} kept {V} company all night, flapping softly in the dark.', 'fly F', { end: 'company' }),
                D('{V} hid under the covers until sunrise. Poor thing.', 'hide V', { end: 'covers' }),
            ],
            [
                V('end=nightlight', 'From then on, the manor always had a little light on, all night long.', 'glow'),
                D('The end. (Leave the light on.)', 'tell'),
            ],
        ],
        quests: [
            M('mo-vampire-main', 'Help a vampire who is afraid of the dark.', 'end=nightlight', ['vampirebat']),
            Q('mo-vampire-morning', 'Sleep through until morning.', 'end=morning', ['crypt']),
            Q('mo-vampire-singe', 'Bring a light that is far too hot.', 'end=singed', ['haunting']),
        ],
    },
    {
        id: 'mo-alive', title: 'It\'s Alive!', village: 'manor',
        blurb: 'A stormy night, a tower laboratory, a big lever. What wakes up on the table?',
        art: 'a tower laboratory on a stormy night with sparking coils, bubbling flasks, a big lever and an empty table under a skylight',
        slots: [S('S', 'a scientist', 'person'), S('B', 'what lies on the table', 'being thing'), S('Z', 'a spark', 'magic thing')],
        beats: [
            [
                V('S.tech', 'In the tower laboratory, {S} pulled the great lever. "{S.says}"', 'enter S'),
                D('{S} wandered into the laboratory and pulled the lever, just to see.', 'enter S'),
            ],
            [
                V('Z.wake', '{Z} crackled down the tower! ZZZAP! {B} twitched...', 'boom B', { set: 'zap' }),
                V('Z.light', '{Z} glowed and flickered over {B}...', 'glow B', { set: 'glow' }),
                D('Nothing happened. {Z} just sat there.', 'tell'),
            ],
            [
                V('#zap & (B=scarecrow | B=teddy)', '...and {B} sat up! "Friend?" it said. A Patchwork Pal was born!', 'morph B', { end: 'alive', make: 'patchwork', morph: 'B' }),
                V('#zap & B.thing', '...and {B} hopped across the table all by itself!', 'dance B', { end: 'hopping' }),
                V('#zap & B.undead', '...and {B} woke up, stretched and asked what was for breakfast.', 'wake B', { end: 'breakfast' }),
                V('#zap', '...and {B} jumped three feet in the air with hair standing on end!', 'boom B', { end: 'frizz' }),
                V('#glow', '{B} glowed in the dark for a week, which was handy for finding the bathroom.', 'glow B', { end: 'glowing' }),
                D('"Well," said {S}. "Back to the drawing board."', 'cry S', { end: 'fail' }),
            ],
            [
                V('end=alive', '{S} and the Patchwork Pal became the best of friends, and went to the Monster Ball together.', 'dance S B'),
                D('And the tower went quiet again, apart from the thunder.', 'tell'),
            ],
        ],
        quests: [
            M('mo-alive-main', 'Bring a patchwork friend to life.', 'end=alive', ['monsterbook']),
            Q('mo-alive-frizz', 'Zap someone\'s hair on end.', 'end=frizz', ['cerberpup']),
            Q('mo-alive-hop', 'Make a thing hop about by itself.', 'end=hopping', ['tombstone']),
        ],
    },
    {
        id: 'mo-haunted', title: 'The Haunted Manor', village: 'manor',
        blurb: 'Someone new moves into the old manor. Someone old is already there.',
        art: 'the dusty grand hall of a haunted manor with a sweeping staircase, sheet-covered furniture, portraits with moving eyes and moonlight',
        slots: [S('N', 'the newcomer', 'being'), S('G', 'who already lives there', 'being'), S('H', 'a housewarming gift', 'thing')],
        beats: [
            [D('{N} moved into the old manor on the hill. That night, the lights flickered.', 'enter N')],
            [
                V('G.undead | G.cursed', '"Woooo!" moaned {G}, floating through the wall. "{G.says}"', 'appear G', { set: 'ghost' }),
                V('G.small', 'Something went bump in the night. It was only {G}.', 'appear G', { set: 'bump' }),
                D('{G} burst out of the wardrobe shouting "BOO!"', 'appear G'),
            ],
            [
                V('#ghost & N.brave', '{N} said "Good evening!" and offered {G} {H}.', 'give N G', { set: 'polite' }),
                V(`#ghost & ${mon('N')}`, '"Oh, hello," said {N}. "I\'m a bit spooky too."', 'laugh N G', { set: 'kin' }),
                V('#ghost', '{N} screamed and ran all the way down the hill.', 'flee N', { set: 'fled' }),
                V('#bump', '{N} laughed and gave {G} a cuddle.', 'love N G', { set: 'pet' }),
                D('{N} screamed. {G} screamed. Everyone screamed.', 'boom'),
            ],
            [
                V('#polite & (H.food | H.kind)', '{G} had never been given a present before. They became the best housemates in Hollow Town.', 'love G N', { end: 'housemates' }),
                V('#polite', '{G} looked at {H}, shrugged, and floated off to haunt the attic instead.', 'fly G', { end: 'attic' }),
                V('#kin', 'They had tea and talked about the old days until dawn.', 'eat N G', { end: 'tea' }),
                V('#fled', '{G} had the whole manor to itself again. It was a bit lonely, actually.', 'cry G', { end: 'lonely' }),
                V('#pet', 'And {G} became the manor\'s official pet.', 'cheer N', { end: 'pet' }),
                D('When everyone stopped screaming, they felt rather silly.', 'laugh N G', { end: 'silly' }),
            ],
            [
                V('end=housemates', 'Every morning {G} made the toast, slightly see-through.', 'cheer N G'),
                D('The old manor creaked contentedly.', 'tell'),
            ],
        ],
        quests: [
            M('mo-haunted-main', 'Make friends with the ghost in your new home.', 'end=housemates', ['belltower']),
            Q('mo-haunted-tea', 'Two spooky neighbours share a pot of tea.', 'end=tea', ['brew']),
            Q('mo-haunted-lonely', 'Run away from a ghost.', 'end=lonely', ['scare']),
        ],
    },
    {
        id: 'mo-mummy', title: 'The Mummy in the Cellar', village: 'manor',
        blurb: 'A stone tomb in the cellar, and something on its lid. Grab it, or knock?',
        art: 'a candle-lit stone cellar under a manor with a painted sarcophagus, dusty jars, cobwebs and a winding staircase',
        slots: [S('X', 'an explorer', 'person'), S('M', 'who sleeps in the tomb', 'being'), S('T', 'what lies on the lid', 'thing')],
        beats: [
            [D('Deep in the manor cellar, {X} found an old stone tomb with {T} on the lid.', 'walk X')],
            [
                V('X.greedy', '{X} grabbed {T}. The lid of the tomb began to creak...', 'steal X', { set: 'grab' }),
                V('X.kind', '{X} dusted the tomb politely and left {T} where it was.', 'tell', { set: 'tidy' }),
                D('{X} knocked on the tomb. Knock knock.', 'walk X'),
            ],
            [
                V('#grab & M.undead', 'Out lurched {M}! "{M.says}" {X} dropped {T} and ran.', 'chase M X', { set: 'chase' }),
                V('#grab', 'Out popped {M}, who had been napping in there. "Excuse me. That\'s mine."', 'appear M', { set: 'caught' }),
                V('#tidy', 'The lid slid open. {M} sat up. "Thank you. Nobody ever dusts."', 'wake M', { set: 'thanks' }),
                V('M.undead', 'From inside, {M} said: "Who\'s there?"', 'wake M', { set: 'joke' }),
                D('Nobody answered. {X} sighed and went to bed.', 'walk X'),
            ],
            [
                V('#chase & M.hungry', '{M} chased {X} round and round the cellar until they both fell over laughing.', 'laugh X M', { end: 'laugh' }),
                V('#chase', '{M} chased {X} all the way up the stairs, tripped on a loose bandage and unwound completely!', 'boom M', { end: 'unravel' }),
                V('#caught', '{X} said sorry and put {T} back.', 'give X M', { end: 'returned' }),
                V('#thanks', '{M} gave {X} {T} as a thank-you, and a little bandaged cat besides.', 'give M X', { end: 'gift', make: 'mummycat' }),
                V('#joke', '"Me." "Me who?" "Me-OW!" They told knock-knock jokes until morning.', 'laugh X M', { end: 'jokes' }),
                D('And the cellar stayed quiet.', 'tell', { end: 'quiet' }),
            ],
        ],
        quests: [
            M('mo-mummy-main', 'Be kind to a mummy, and get a gift.', 'end=gift', ['tomb']),
            Q('mo-mummy-unravel', 'Make a mummy unravel.', 'end=unravel', ['giantspider']),
            Q('mo-mummy-jokes', 'Tell jokes through a tomb lid.', 'end=jokes', ['trickspell']),
        ],
    },

    // =================================================================== THE GLOWING BOG
    {
        id: 'mo-bog', title: 'The Bog Beast\'s Birthday', village: 'marsh',
        blurb: 'Nobody ever comes to the Bog Beast\'s birthday. Who will, and what will they bring?',
        art: 'a misty glowing green marsh with reeds, lily pads, fireflies, a little party table on a mossy log and a banner of leaves',
        slots: [S('B', 'the birthday beast', 'beast'), S('G', 'a guest', 'being'), S('P', 'a present', 'thing')],
        beats: [
            [
                V('B.swimming', '{B} rose out of the glowing bog, dripping. "{B.says}" Nobody had ever come to its birthday.', 'appear B', { set: 'bog' }),
                D('{B} sat by the bog. It was its birthday, and nobody had come.', 'cry B'),
            ],
            [
                V(mon('G'), 'Then {G} squelched up through the reeds. "Happy birthday!"', 'enter G'),
                V('G.brave', '{G} waded bravely through the bog. "Happy birthday!"', 'walk G'),
                D('{G} peeked out from behind a tree, too scared to come any closer.', 'hide G', { set: 'shy' }),
            ],
            [
                V('#shy', '{B} waved. {G} waved back. That was a start.', 'tell', { end: 'wave' }),
                V('P.food & #bog', '{G} gave {B} {P}. {B} ate it, plate and all, and cried happy swampy tears.', 'eat B', { end: 'feast' }),
                V('P.food', '{G} gave {B} {P}. Yum!', 'eat B', { end: 'snack' }),
                V('P.music', '{G} played {P}, and all the frogs of the bog joined in!', 'sing G', { end: 'chorus' }),
                V('P.light', '{G} gave {B} {P}. Now {B} could see the bottom of the bog for the first time!', 'glow B', { end: 'light' }),
                D('{G} gave {B} {P}. {B} wore it on its head. Perfect.', 'cheer B', { end: 'hat' }),
            ],
            [
                V('end=feast', 'And from then on the whole marsh came to the party every year, with a big green cake.', 'cheer B G', { make: 'swampcake' }),
                D('And that was a birthday to remember.', 'cheer B'),
            ],
        ],
        quests: [
            M('mo-bog-main', 'Throw a swampy birthday feast.', 'end=feast', ['spookywoods']),
            Q('mo-bog-chorus', 'Start a frog chorus.', 'end=chorus', ['nightmare']),
            Q('mo-bog-wave', 'Be too shy to come to the party.', 'end=wave', ['shadowhound']),
        ],
    },
    {
        id: 'mo-werewolf', title: 'The Werewolf\'s Haircut', village: 'marsh',
        blurb: 'Every full moon, SO much fur. Time for a trip to the barber.',
        art: 'a cozy old-fashioned barber shop at night with a red-and-white pole, a big leather chair, mirrors and a full moon outside',
        slots: [S('W', 'someone shaggy', 'being'), S('B', 'a barber', 'person'), S('T', 'something to cut with', 'thing magic')],
        beats: [
            [
                V('W=werewolf', 'Every full moon {W} grew SO much fur that it got in the soup.', 'grow W', { set: 'wolf' }),
                V('W.beast', '{W} needed a haircut, badly.', 'enter W', { set: 'shaggy' }),
                D('{W} wanted a new hairstyle for the Monster Ball.', 'enter W'),
            ],
            [
                V('T.tool & T.weapon', '{B} picked up {T}. That seemed a bit much.', 'tell', { set: 'axe' }),
                V('T.tool', '{B} picked up {T} and got snipping.', 'build B', { set: 'cut' }),
                V('T.magic | T.magical', '{B} waved {T}...', 'magic B', { set: 'magic' }),
                D('{B} tried to cut hair with {T}. It did not go well.', 'laugh B'),
            ],
            [
                V('#axe', '{W} ran out of the shop at top speed.', 'flee W', { end: 'fled' }),
                V('#cut & #wolf', 'Snip snip! {W} looked so dashing that it was invited to three balls at once!', 'cheer W', { end: 'dashing' }),
                V('#cut & #shaggy', 'Snip snip! Underneath all that fur, {W} turned out to be rather small.', 'shrink W', { end: 'small' }),
                V('#cut', 'Snip snip! {W} got the trendiest hairdo in Hollow Town.', 'cheer W', { end: 'trendy' }),
                V('#magic', '...and {W}\'s hair turned every colour of the rainbow!', 'spark W', { end: 'rainbow' }),
                D('{W} ended up with a bald patch shaped like a bat.', 'cry W', { end: 'bat' }),
            ],
            [
                V('end=dashing', 'And the barber shop had a queue of werewolves every full moon after that.', 'cheer B'),
                D('Hair grows back. It always does.', 'tell'),
            ],
        ],
        quests: [
            M('mo-werewolf-main', 'Give a werewolf a dashing haircut.', 'end=dashing', ['vampiress']),
            Q('mo-werewolf-rainbow', 'Give someone a magical rainbow hairdo.', 'end=rainbow', ['scarysheet']),
            Q('mo-werewolf-small', 'Find out how small a shaggy beast really is.', 'end=small', ['goblin']),
        ],
    },
    {
        id: 'mo-potion', title: 'The Bog Hag\'s Potion Class', village: 'marsh',
        blurb: 'Two ingredients in the cauldron. Stir. Will it be a potion, or soup?',
        art: 'the inside of a swamp witch\'s hut on stilts with a huge bubbling cauldron, shelves of jars, hanging herbs and a frog on a stool',
        slots: [S('W', 'a brewer', 'person'), S('I', 'an ingredient', 'thing'), S('J', 'another ingredient', 'thing')],
        beats: [
            [D('In the Bog Hag\'s hut, {W} stood before a bubbling cauldron for potion class.', 'enter W')],
            [
                V('W.magical & I.spooky & J.spooky', 'Into the cauldron went {I} and {J}. It bubbled purple and smelled of old socks. A Monster Brew!', 'magic W', { end: 'brew', make: 'monsterbrew' }),
                V('W.magical & (I.flying | J.flying)', 'Into the cauldron went {I} and {J}. It bubbled up sky-blue... a Flying Potion! The cauldron floated off the floor.', 'fly W', { end: 'fly', make: 'flypotion' }),
                V('W.magical & (I.food | J.food)', 'Into the cauldron went {I} and {J}. Pink bubbles! A Giggle Potion! Everyone who sniffed it giggled for an hour.', 'laugh W', { end: 'giggle', make: 'gigglepotion' }),
                V('W.magical', 'Into the cauldron went {I} and {J}. It turned into perfectly ordinary soup.', 'eat W', { end: 'soup' }),
                V('I.food & J.food', '{W} is no witch, so {I} and {J} just made a nice stew.', 'eat W', { end: 'stew' }),
                D('{W} stirred {I} and {J} together. BANG! Everybody\'s eyebrows vanished.', 'boom W', { end: 'bang' }),
            ],
            [
                V('end=brew | end=fly | end=giggle', '"Top marks!" cackled the Bog Hag.', 'cheer W'),
                D('"Must try harder," said the Bog Hag.', 'tell'),
            ],
        ],
        quests: [
            M('mo-potion-main', 'Brew a Monster Brew from two spooky things.', 'made=monsterbrew', ['organ']),
            Q('mo-potion-fly', 'Brew a Flying Potion.', 'made=flypotion', ['slime']),
            Q('mo-potion-giggle', 'Brew a Giggle Potion.', 'made=gigglepotion', ['candyapple']),
            Q('mo-potion-bang', 'Blow up the cauldron.', 'end=bang', ['fangs']),
        ],
    },
    {
        id: 'mo-bone', title: 'The Skeleton\'s Lost Bone', village: 'marsh',
        blurb: 'Someone has lost their favourite bone. Who took it, and what will they swap for it?',
        art: 'a moonlit graveyard by a misty marsh with crooked tombstones, a bell tower, a dog kennel and a twisted tree',
        slots: [S('K', 'who lost a bone', 'being'), S('T', 'who has it', 'being'), S('H', 'something to swap', 'thing')],
        beats: [
            [
                V('K.undead', '{K} woke up one morning missing a bone. "{K.says}" Which one? The funny one!', 'cry K', { set: 'skel' }),
                D('{K} had lost a favourite bone. It was a long story.', 'cry K'),
            ],
            [
                V('T=dog | T.hungry & T.beast', 'Across the graveyard, {T} was happily chewing something...', 'eat T', { set: 'chew' }),
                V('T.trickster', '{T} had it hidden behind their back, whistling.', 'trick T', { set: 'hidden' }),
                V('T.flying', '{T} had carried it up to the top of the bell tower.', 'fly T', { set: 'tower' }),
                D('{T} had no idea where the bone was.', 'tell'),
            ],
            [
                V('#chew & H.food', '{K} offered {T} {H} in a swap. Deal! {T} dropped the bone.', 'give K T', { end: 'swap' }),
                V('#chew', '{K} and {T} played tug-of-war until both fell over.', 'laugh K T', { end: 'tug' }),
                V('#hidden & H.treasure', '{K} offered {H}, and {T} handed the bone back with a grin.', 'give T K', { end: 'bargain' }),
                V('#hidden', '{K} said "Please?" very nicely, and {T} gave it back, blushing.', 'give T K', { end: 'please' }),
                V('#tower & H.flying', '{K} used {H} to fly up the tower and fetch it back!', 'fly K', { end: 'fetch' }),
                V('#tower', '{K} rattled all the way up three hundred stairs. Clatter, clatter.', 'climb K', { end: 'stairs' }),
                D('The bone turned up in {K}\'s own sock drawer. Of course.', 'laugh K', { end: 'drawer' }),
            ],
            [
                V('#skel & (end=swap | end=bargain | end=please | end=fetch)', '{K} clicked the bone back in place and did a happy jig. Rattle rattle!', 'dance K'),
                D('All\'s well that ends well.', 'tell'),
            ],
        ],
        quests: [
            M('mo-bone-main', 'Swap a snack for a stolen bone.', 'end=swap', ['howl']),
            Q('mo-bone-tug', 'Play tug-of-war for a bone.', 'end=tug', ['moonpie']),
            Q('mo-bone-drawer', 'Find it in the sock drawer all along.', 'end=drawer', ['oddsock']),
        ],
    },

    // =================================================================== MOON HILL
    {
        id: 'mo-finale', title: 'Bring Back the Moon', village: 'moonhill',
        blurb: 'The moon is missing, and the monsters can\'t find their way home. Climb Moon Hill with a monster friend.',
        art: 'the top of a tall grassy hill under a dark starless sky with no moon, an old tree and a winding path of lanterns below',
        slots: [S('H', 'the hero', 'person'), S('F', 'a monster friend', 'being'), S('L', 'a light', 'thing'), S('M', 'a waking magic', 'magic')],
        beats: [
            [D('One night the moon went missing, and without moonlight the monsters of Hollow Town could not find their way home.', 'boom')],
            [
                V(mon('F'), '{H} and {F} climbed Moon Hill together, {F} leading the way through the dark.', 'climb H F', { set: 'team' }),
                V('F.flying', '{F} flew {H} up to the top of Moon Hill.', 'fly F H'),
                D('{H} and {F} got lost on the way up Moon Hill.', 'walk H F', { set: 'lost' }),
            ],
            [
                V('#lost', 'They had to sit down and wait for morning.', 'tell'),
                V('L.light', 'At the top, {H} held {L} up high, and the dark sky shimmered...', 'glow H', { set: 'shimmer' }),
                D('At the top, {H} held up {L}. Nothing happened.', 'tell'),
            ],
            [
                V('#shimmer & #team & (M.wake | M.light)', '{H} and {F} called on {M} together, and a great silver moon rose over Hollow Town! Every monster found its way home.', 'glow H F', { end: 'moon', make: 'newmoon' }),
                V('#shimmer & (M.wake | M.light)', 'A thin silver crescent appeared, but it needed a monster\'s help to grow full.', 'glow H', { end: 'crescent' }),
                V('#shimmer', '{H} tried {M}. The stars twinkled, but the moon stayed away.', 'spark H', { end: 'stars' }),
                D('The night stayed moonless and dark. Try another telling!', 'cry H', { end: 'dark' }),
            ],
            [
                V('end=moon', 'And to this day the monsters of Hollow Town hold a party every full moon, in honour of {H} and {F}. THE END.', 'cheer H F'),
                D('Perhaps with a different friend...', 'tell'),
            ],
        ],
        quests: [
            M('mo-finale', 'Climb Moon Hill with a monster friend, a light and a waking magic.', 'end=moon', ['moonowl'], { win: true }),
            Q('mo-finale-crescent', 'Raise only a thin crescent moon.', 'end=crescent', ['werecub']),
        ],
    },
];

export const VILLAGES = [
    { id: 'hollow', name: 'Hollow Town', need: 0, x: 0.22, y: 0.68,
        gifts: ['trickortreater', 'vampire', 'blackcat', 'pumpkinpatch', 'pumpkin', 'treatbag', 'mask', 'cape', 'hollowtown', 'musicbox', 'candelabra', 'cobweb'],
        tales: ['mo-treat', 'mo-ball', 'mo-pumpkin', 'mo-scaredy'],
        blurb: 'A crooked little town where it is always the night before Halloween.',
        art: 'a crooked little town of leaning houses with pumpkin-lit windows, bunting of bats and a twisty street at twilight' },
    { id: 'manor', name: 'The Haunted Manor', need: 3, x: 0.72, y: 0.3,
        gifts: ['mansion', 'monsterhunter', 'madscientist', 'lightning', 'lab', 'teddy', 'butler', 'garlic', 'bandages', 'mummy', 'coffin'],
        tales: ['mo-vampire', 'mo-alive', 'mo-haunted', 'mo-mummy'],
        blurb: 'A tall manor on a misty hill. The lights are on, but who is home?',
        art: 'a tall haunted manor on a misty hill with crooked towers, a lightning storm behind and one warmly lit window' },
    { id: 'marsh', name: 'The Glowing Bog', need: 6, x: 0.78, y: 0.75,
        gifts: ['bog', 'bogbeast', 'boghag', 'wisp', 'hex', 'zombie', 'graveyard', 'werewolf', 'skeleton'],
        tales: ['mo-bog', 'mo-werewolf', 'mo-potion', 'mo-bone'],
        blurb: 'A misty marsh of glowing water, croaking frogs and a witch\'s hut on stilts.',
        art: 'a misty marsh of glowing green water with reeds, will-o\'-the-wisps, a witch\'s hut on stilts and an old graveyard' },
    { id: 'moonhill', name: 'Moon Hill', need: 9, x: 0.42, y: 0.18, gifts: ['moonhill', 'moonstone', 'moonbeam'], tales: ['mo-finale'],
        blurb: 'The tallest hill, where the moon used to rise. The sky above it is empty now.',
        art: 'a tall grassy hill with an old tree on top under a dark empty sky, a winding lantern path up its side' },
];
