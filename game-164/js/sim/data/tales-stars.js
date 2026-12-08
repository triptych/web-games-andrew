// StoryCrafter — the Starlight Voyages' tales and places (the science fiction book). Pure data.
// The tale language is in tales.js and ../story.js. Every id here starts with st- so no book's ids clash.

import { V, D, S, Q, M } from './dsl.js';
import { TRANSFORM } from './maps.js';

export const TALES = [
    // =================================================================== MOONBASE DOCK
    {
        id: 'st-launch', title: 'The Big Launch', village: 'dock',
        blurb: 'Ten, nine, eight... Who flies, in what, and where do they land?',
        art: 'a launch pad on a grassy hill at dawn with a gantry tower, a countdown clock and a starry sky fading to pink',
        slots: [S('P', 'a pilot', 'person'), S('V', 'something to fly in', 'place beast'), S('D', 'where to land', 'place')],
        beats: [
            [
                V('P.robot', '{P} beeped through the countdown. "{P.says}" Ten, nine, eight...', 'enter P'),
                V('P.child', '{P} had dreamed of space since before {P} could walk. Ten, nine, eight...', 'enter P'),
                D('{P} buckled up aboard {V}. Ten, nine, eight...', 'enter P'),
            ],
            [
                V('V.vessel & V.tech', '...THREE, TWO, ONE! {V} roared up on a pillar of fire!', 'fly P', { set: 'launch' }),
                V('V.flying & V.mount', '{P} hopped onto {V}, which flapped bravely up and up, past the clouds and into the stars!', 'fly P V', { set: 'launch' }),
                V('V.flying', '{V} flapped and flapped, and lifted {P} just above the treetops.', 'fly V P', { set: 'hover' }),
                V('V.vessel', '{V} rocked and bobbed. It turned out {V} could only sail on water.', 'splash P', { set: 'grounded' }),
                V('V.beast', '{V} jumped as high as it could. Boing. Not quite space.', 'climb V', { set: 'grounded' }),
                D('{P} pushed the big red button. Nothing happened. {V} does not, it turns out, fly.', 'cry P', { set: 'grounded' }),
            ],
            [
                V('#launch & D.space', '{P} landed on {D}, the first visitor in a thousand years, and was given a medal by a very small committee!', 'cheer P', { end: 'landed', make: 'medal' }),
                V('#launch & D.water', 'SPLASHDOWN! {P} came back down right in the middle of {D}.', 'splash P', { end: 'splash' }),
                V('#launch', '{P} looped once round the moon and came home to {D} in time for tea.', 'fly P', { end: 'orbit' }),
                V('#hover & D.high', '{V} carried {P} to the very top of {D}. Not space, but a lovely view.', 'climb P', { end: 'view' }),
                V('#hover', '{V} got tired and set {P} gently down in {D}.', 'walk P', { end: 'tired' }),
                D('So {P} had a picnic in {D} instead, and looked at the stars through a straw.', 'eat P', { end: 'picnic' }),
            ],
            [
                V('end=landed', '{P} planted a flag and said "{P.says}" The whole galaxy waved back.', 'cheer P'),
                D('And that was the first launch of many.', 'tell'),
            ],
        ],
        quests: [
            M('st-launch-main', 'Fly a rocket into space and land on another world.', 'end=landed & V.tech', ['cadet', 'spacesuit']),
            Q('st-launch-splash', 'Splash down in the water.', 'end=splash', ['moonbunny']),
            Q('st-launch-picnic', 'Try to launch something that cannot fly.', 'end=picnic', ['stargazer']),
            Q('st-launch-beast', 'Fly to space on a creature.', '#launch & V.beast', ['starcat']),
        ],
    },
    {
        id: 'st-workshop', title: 'The Robot Workshop', village: 'dock',
        blurb: 'A tinkerer, a workbench and a box of parts. Bolt something new onto something old!',
        art: 'a cluttered cozy robot workshop with pegboards of tools, half-built robots, blinking lights and a big workbench',
        slots: [S('M', 'a tinkerer', 'person'), S('R', 'something to rebuild', 'being thing'), S('P', 'a part', 'thing')],
        beats: [
            [
                V('M.tech', '{M} rolled up both sleeves in the workshop. "{M.says}"', 'enter M'),
                V('M.magical', '{M} peered at the bolts and muttered a spell over them, just in case.', 'magic M'),
                D('{M} had never built anything before, but how hard could it be?', 'enter M', { set: 'amateur' }),
            ],
            [
                V('R.robot & R.wicked', 'In clanked {R}, rattling and grumbling. "{R.says}"', 'enter R', { set: 'grumpy' }),
                V('R.robot', 'In rolled {R}, with a very squeaky wheel.', 'enter R', { set: 'squeak' }),
                V('R.being', 'In trotted {R}, curious about all the blinking lights.', 'enter R'),
                D('On the bench sat {R}, waiting.', 'enter R'),
            ],
            [
                V('#amateur & P.tech', '{M} attached {P} upside down. BZZZT! Sparks flew everywhere!', 'boom M', { end: 'zap' }),
                V('#amateur', '{M} glued {P} onto {R} and stood back proudly. It fell off.', 'cry M', { end: 'glue' }),
                V('#grumpy & P.music', '{M} fitted {P} inside {R}, and {R} began to hum. All the grumpiness drained away!', 'morph R', { end: 'fixed', make: 'robot', morph: 'R' }),
                V('#grumpy & P.tech', '{M} tightened every bolt with {P}. {R} blinked... and said "thank you" for the very first time.', 'morph R', { end: 'fixed', make: 'robot', morph: 'R' }),
                V('#squeak & P.food', '{M} oiled {R} with {P}. It squeaked a little less, and smelled delicious.', 'cheer R', { end: 'oiled' }),
                V('#squeak & P.tech', '{M} fitted {P}, and {R} spun round and round, faster than ever!', 'dance R', { end: 'upgrade' }),
                V('R=horse & P.tech', '{M} bolted {P} onto {R}... and built the world\'s very first Robo-Pony!', 'morph R', { end: 'robo', make: 'robopony', morph: 'R' }),
                V('R=dog & P.tech', '{M} gave {R} springy metal legs and a tail that wagged four hundred times a minute!', 'morph R', { end: 'robo', make: 'robodog', morph: 'R' }),
                V('R.being & P.tech', '{M} gave {R} a shiny metal hat with a blinking light. {R} looked very modern.', 'glow R', { end: 'hat' }),
                V('R.thing & P.tech', '{M} wired {P} into {R}. Now {R} could talk! It mostly talked about the weather.', 'spark R', { end: 'talking' }),
                D('{M} tinkered with {R} and {P} all day, and built a very nice birdhouse.', 'build M', { end: 'birdhouse' }),
            ],
            [
                V('end=fixed | end=robo', '"{R.says}" said the brand-new {R.name}, and gave {M} a hug.', 'love R M'),
                V('end=zap', '{M}\'s hair stood on end for a week.', 'laugh M'),
                D('And the workshop lights blinked happily.', 'glow'),
            ],
        ],
        quests: [
            M('st-workshop-main', 'Build a robot horse.', 'made=robopony', ['android']),
            Q('st-workshop-fix', 'Mend a grumpy robot.', 'end=fixed', ['forcefield']),
            Q('st-workshop-zap', 'Make the sparks fly.', 'end=zap', ['lightblade']),
            Q('st-workshop-dog', 'Give a dog robot legs.', 'made=robodog', ['moonminer']),
        ],
    },
    {
        id: 'st-contact', title: 'First Contact', village: 'dock',
        blurb: 'Something has landed in the cornfield! Say hello nicely, and bring a gift.',
        art: 'a moonlit cornfield with a glowing crop circle, a farmhouse in the distance and a beam of light from the sky',
        slots: [S('H', 'an earthling', 'person'), S('A', 'a visitor from the stars', 'being'), S('G', 'a welcome gift', 'thing')],
        beats: [
            [
                V('A.alien & A.wicked', 'A saucer landed in the cornfield, and out stepped {A}. "{A.says}"', 'appear A', { set: 'hostile' }),
                V('A.alien', 'A saucer landed in the cornfield, and out wobbled {A}. "{A.says}"', 'appear A'),
                V('A.robot', 'A shooting star crashed into the cornfield. It was {A}! "{A.says}"', 'appear A'),
                D('Something landed in the cornfield... it was only {A}, who had climbed onto the barn roof and fallen off.', 'appear A', { set: 'local' }),
            ],
            [
                V('#local', '{H} blinked. "You\'re not from outer space at all!"', 'laugh H', { set: 'silly' }),
                V('H.robot', '{H} beeped politely. {A} beeped back.', 'enter H', { set: 'beeps' }),
                D('{H} walked up slowly, holding out {G}.', 'give H A'),
            ],
            [
                V('#silly', 'They laughed so hard that they became best friends anyway.', 'laugh H A', { end: 'silly' }),
                V('#hostile & G.music', '{A} heard {G} and began to tap a foot. "This... is... GROOVY!" The invasion was called off.', 'dance A H', { end: 'groovy' }),
                V('#hostile & G.food', '{A} tasted {G}. "We shall conquer you... after second helpings."', 'eat A', { end: 'snack' }),
                V('#hostile', '{A} sniffed {G}, said "Bah!" and zapped it into a cloud of glitter.', 'boom A', { end: 'zapped' }),
                V('#beeps', 'The two of them beeped all night, and by morning they were best friends.', 'love H A', { end: 'friends' }),
                V('G.music', '{A} heard {G} and sang back in a voice like wind chimes. Friends at first song!', 'sing A H', { end: 'friends' }),
                V('G.food', '{A} gobbled {G} and turned bright pink with joy.', 'eat A', { end: 'yum' }),
                V('G.weapon', '{A} took one look at {G} and zoomed off into space at top speed.', 'flee A', { end: 'scared' }),
                D('{A} turned {G} over and over, then wore it as a hat.', 'cheer A', { end: 'hat' }),
            ],
            [
                V('end=friends | end=groovy', 'Before leaving, {A} gave {H} the flying saucer, with a note: "Come and visit!"', 'give A H', { make: 'saucer' }),
                V('end=scared', '{H} put {G} away. Next time: flowers.', 'cry H'),
                D('And {H} told nobody, because nobody would believe it.', 'tell'),
            ],
        ],
        quests: [
            M('st-contact-main', 'Make friends with a visitor from the stars.', 'end=friends & A.alien', ['alienprincess']),
            Q('st-contact-groovy', 'Stop an invasion with music.', 'end=groovy', ['evilbot']),
            Q('st-contact-silly', 'Mistake a neighbour for an alien.', 'end=silly', ['telescope']),
            Q('st-contact-scared', 'Scare a visitor away.', 'end=scared', ['skipper']),
        ],
    },
    {
        id: 'st-picnic', title: 'Picnic on the Moon', village: 'dock',
        blurb: 'A checked blanket, a basket and hardly any gravity. What could float away?',
        art: 'a picnic blanket on the grey cratered moon with a basket, the blue Earth rising over the horizon and a little moonbase nearby',
        slots: [S('A', 'a picnicker', 'being'), S('B', 'a guest', 'being'), S('F', 'the picnic', 'thing')],
        beats: [
            [D('{A} spread a checked blanket on the grey moon dust and invited {B}.', 'enter A B')],
            [
                V('F.food & F.tech', '{A} unpacked {F}, which was made specially for space. It stayed right where it was.', 'give A B', { set: 'snack' }),
                V('F.food', '{A} unpacked {F}. In the low gravity it floated gently up off the plate!', 'fly', { set: 'float' }),
                V('F.music', '{A} played {F}, but in space nobody can hear you play anything.', 'sing A', { set: 'silent' }),
                D('{A} unpacked {F}, which was not food, but they admired it anyway.', 'give A B'),
            ],
            [
                V('#float & B.hungry', '{B} leapt after the floating food and gobbled it in mid-air!', 'eat B', { end: 'gobble' }),
                V('#float & B.flying', '{B} flew up and fetched it back down. What a good guest!', 'fly B', { end: 'fetched' }),
                V('#float', 'The food drifted off into space. Somewhere, an alien got a lovely surprise.', 'cry A B', { end: 'drift' }),
                V('#snack & B.alien', '{B} tasted it and declared it the best thing in the galaxy.', 'eat B', { end: 'galaxy' }),
                V('#snack', 'They munched away and watched the Earth rise, blue and lovely.', 'eat A B', { end: 'earthrise' }),
                V('#silent', 'So they played silent charades instead, and laughed without a sound.', 'laugh A B', { end: 'charades' }),
                D('{B} used {F} as a pillow and fell asleep under the stars.', 'sleep B', { end: 'nap' }),
            ],
            [
                V('end=galaxy | end=earthrise', 'It was the best picnic in the whole solar system.', 'cheer A B'),
                D('Then they bounced home, three metres a step.', 'walk A B'),
            ],
        ],
        quests: [
            M('st-picnic-main', 'Share a space snack with an alien on the moon.', 'end=galaxy', ['moonmoth']),
            Q('st-picnic-gobble', 'A hungry guest catches the floating food.', 'end=gobble', ['overlord']),
            Q('st-picnic-silent', 'Play music where nobody can hear it.', 'end=charades', ['spacebeast']),
            Q('st-picnic-drift', 'Lose your lunch to outer space.', 'end=drift', ['blob']),
        ],
    },

    // =================================================================== THE RUSTY PLANET
    {
        id: 'st-dust', title: 'The Dust Storm', village: 'rusty',
        blurb: 'Someone is lost in a howling red storm. Who goes to find them, and how?',
        art: 'a swirling red dust storm over a rusty desert planet, a lonely rover with headlamps and rock arches',
        slots: [S('R', 'a rescuer', 'person'), S('V', 'a ride', 'beast place'), S('L', 'someone lost in the storm', 'being')],
        beats: [
            [D('A great red dust storm swept over the Rusty Planet, and {L} was lost in it!', 'boom')],
            [
                V('V.robot', '{R} jumped on {V}, whose headlamps cut through the dust like knives.', 'walk R V', { set: 'lights' }),
                V('V.flying & V.beast', '{R} rode {V} high above the storm.', 'fly R V', { set: 'above' }),
                V('V.vessel & V.tech', '{R} flew {V} into the swirling dust. Bump, bump, BUMP.', 'fly R', { set: 'bumpy' }),
                V('V.place', '{R} set off from {V} on foot, which was either very brave or very silly.', 'walk R', { set: 'foot' }),
                D('{R} rode {V} into the storm, coughing.', 'walk R V', { set: 'foot' }),
            ],
            [
                V('#lights', 'The lamps found {L} huddled behind a rock!', 'glow V', { set: 'found' }),
                V('#above & L.big', 'From up high, {R} spotted {L} at once. Hard to miss something that big!', 'fly R', { set: 'found' }),
                V('#above', 'From up high, {R} saw nothing but red dust.', 'cry R', { set: 'lost' }),
                V('#bumpy', '{V} landed with a crunch right on top of... {L}! Luckily the dust was soft.', 'boom', { set: 'found' }),
                V('R.brave', '{R} followed a faint "{L.says}" through the howling dust.', 'walk R', { set: 'found' }),
                D('{R} got completely lost too.', 'cry R', { set: 'lost' }),
            ],
            [
                V('#found & L.alien', '{R} brought {L} home, and the Martians made {R} an honorary Martian, antennae and all.', 'cheer R L', { end: 'hero' }),
                V('#found', '{R} brought {L} safely home, and the storm blew itself out.', 'cheer R L', { end: 'rescue' }),
                V('L.clever', 'In the end it was {L} who found {R}, and led them both home.', 'walk L R', { end: 'reverse' }),
                D('When the dust settled, {R} and {L} were standing three feet apart, feeling rather foolish.', 'laugh R L', { end: 'oops' }),
            ],
        ],
        quests: [
            M('st-dust-main', 'Rescue someone lost in the dust storm.', '#found', ['asteroid']),
            Q('st-dust-reverse', 'The lost one does the finding.', 'end=reverse', ['icemoon']),
            Q('st-dust-hero', 'Become an honorary Martian.', 'end=hero', ['jungleplanet']),
        ],
    },
    {
        id: 'st-muncher', title: 'The Rock Muncher', village: 'rusty',
        blurb: 'Something big and hungry lives in the craters. What\'s for dinner?',
        art: 'a huge crater on a red planet with boulders, a little kitchen table set up at its edge and two moons above',
        slots: [S('M', 'the muncher', 'beast'), S('F', 'its dinner', 'thing'), S('K', 'a cook', 'person')],
        beats: [
            [
                V('M.hungry & M.big', '{M} was SO hungry that it had already eaten half a mountain. "{M.says}"', 'eat M', { set: 'starving' }),
                V('M.hungry', '{M} was feeling peckish. "{M.says}"', 'enter M'),
                D('{M} was not hungry at all, but it liked to be included.', 'enter M', { set: 'full' }),
            ],
            [
                V('#starving & F.stone', '{K} served {F}. {M} crunched it down in one gulp, and grew even bigger!', 'grow M', { set: 'big' }),
                V('F.stone', '{K} served {F}. CRUNCH. "Delicious," said {M}.', 'eat M', { set: 'fed' }),
                V('F.food', '{K} served {F}, which was much too soft. {M} looked puzzled.', 'eat M', { set: 'soft' }),
                V('F.tech', '{K} served {F}. {M} ate it and began to beep.', 'eat M', { set: 'beep' }),
                D('{K} served {F}. {M} sniffed it and sneezed.', 'boom M'),
            ],
            [
                V('#big', '{M} grew so big it could carry the whole town on its back. So it did!', 'grow M', { end: 'giant' }),
                V('#fed & !#full', '{M} burped up a sparkling crystal, as a thank-you.', 'give M K', { end: 'thanks', make: 'starcrystal' }),
                V('#fed', '{M} said thank you very politely and fell fast asleep.', 'sleep M', { end: 'nap' }),
                V('#beep', '{M} beeped the space anthem all night long.', 'sing M', { end: 'beeping' }),
                V('#soft', 'So {K} taught {M} to eat soup, which was a terrible mess.', 'laugh K M', { end: 'soup' }),
                D('{M} sneezed again, so hard that it flew into orbit.', 'fly M', { end: 'orbit' }),
            ],
            [D('And the Rusty Planet was a little bit quieter after that.', 'tell')],
        ],
        quests: [
            M('st-muncher-main', 'Feed a hungry muncher a proper dinner of rocks.', 'end=thanks', ['scientist']),
            Q('st-muncher-giant', 'Feed a starving giant until it grows enormous.', 'end=giant', ['ringplanet']),
            Q('st-muncher-beep', 'Feed a beast a gadget.', 'end=beeping', ['robotarm']),
        ],
    },
    {
        id: 'st-race', title: 'The Comet Race', village: 'rusty',
        blurb: 'Twice round the rings of the giant planet. Ready, set... any tricks up your sleeve?',
        art: 'a race track of glowing hoops through the rings of a giant pastel planet, a chequered flag and cheering aliens on asteroids',
        slots: [S('A', 'a racer', 'being'), S('B', 'a rival', 'being'), S('X', 'a trick or gadget', 'thing magic')],
        beats: [
            [D('Ready, set, GO! {A} and {B} shot off round the rings of the giant planet.', 'walk A B')],
            [
                V('A.flying & !B.flying', '{A} flew straight over the rings while {B} went the long way round.', 'fly A', { set: 'ahead' }),
                V('B.flying & !A.flying', '{B} soared ahead, waving.', 'fly B', { set: 'behind' }),
                V('A.robot', '{A} switched to turbo mode. ZOOM!', 'walk A', { set: 'ahead' }),
                D('They were neck and neck!', 'walk A B'),
            ],
            [
                V('#behind & X.flying', '{A} switched on {X} and whooshed right past {B}!', 'fly A', { end: 'comeback' }),
                V('#behind & X.trickster', '{A} used {X} to paint a fake finish line. {B} stopped there, very proud.', 'trick A B', { end: 'trick' }),
                V('#behind', '{A} tried everything, but {B} won by a mile.', 'cry A', { end: 'lost' }),
                V('#ahead & B.trickster', 'But {B} hid behind a moon and jumped out at the finish! A photo finish!', 'trick B A', { end: 'photo' }),
                V('#ahead', '{A} crossed the line first, in record time! The prize was a tame comet to ride home.', 'cheer A', { end: 'won', make: 'comet' }),
                V('X.ice', '{A} fired {X}. {B} froze, and {A} won. Hmm. Was that fair?', 'freeze B', { end: 'cheat' }),
                V('X.shrink', '{A} fired {X} at the finish line, and it shrank out of sight. Nobody won!', 'shrink', { end: 'nowin' }),
                D('They crossed the line at exactly the same moment, and shared the cup.', 'cheer A B', { end: 'tie' }),
            ],
            [
                V('end=won', '"{A.says}" cheered {A}, all the way home on the comet.', 'fly A'),
                D('Then everyone went home for space cocoa.', 'tell'),
            ],
        ],
        quests: [
            M('st-race-main', 'Win the Comet Race fair and square.', 'end=won', ['satellite']),
            Q('st-race-trick', 'Win the race with a trick.', 'end=trick', ['cosmicegg']),
            Q('st-race-cheat', 'Freeze your rival on the track.', 'end=cheat', ['moonboots']),
        ],
    },
    {
        id: 'st-garden', title: 'The Space Garden', village: 'rusty',
        blurb: 'Can anything grow in red dust? Plant something, and help it along.',
        art: 'a little greenhouse dome on a red planet with seed trays, watering cans and a single green shoot in the dust',
        slots: [S('G', 'a gardener', 'person'), S('P', 'something to plant', 'thing'), S('M', 'something to help it grow', 'magic thing')],
        beats: [
            [D('{G} knelt in the red dust of the Rusty Planet and planted {P}.', 'build G')],
            [
                V('P.plant & M.grow', '{G} sprinkled {M}. A green shoot burst up, then another, then a whole forest!', 'grow P', { set: 'jungle' }),
                V('P.plant & (M.light | M.water)', '{G} gave it {M}, and a shoot poked up toward the light.', 'glow P', { set: 'sprout' }),
                V('P.plant & M.ice', '{G} used {M}. The seeds froze into little ice marbles.', 'freeze P', { set: 'frozen' }),
                V('P.plant', '{G} waited and waited. A small, sad sprout appeared.', 'tell', { set: 'sad' }),
                V('P.tech', '{G} planted {P} and watered it. It grew into a tangle of blinking wires!', 'spark P', { set: 'wires' }),
                D('{G} planted {P}. Nothing grew, because {P} is not a seed.', 'laugh G'),
            ],
            [
                V('#jungle', 'Soon the Rusty Planet had its very first forest, and a silver tree grew tall in the middle.', 'grow', { end: 'jungle', make: 'moontree' }),
                V('#sprout', 'Up came a flower that glowed like a tiny star!', 'glow P', { end: 'starflower', make: 'starflower' }),
                V('#frozen', 'The ice marbles made excellent marbles.', 'laugh G', { end: 'marbles' }),
                V('#sad', '{G} sang to the sprout every day, and it grew one brave leaf.', 'sing G', { end: 'leaf' }),
                V('#wires', 'The wire-tree grew glowing berries. They tasted of batteries.', 'eat G', { end: 'circuits', make: 'powercell' }),
                D('{G} sat in the dust and had a little think.', 'tell', { end: 'think' }),
            ],
            [D('And {G} came back every day to see how things were growing.', 'walk G')],
        ],
        quests: [
            M('st-garden-main', 'Grow a glowing flower on the Rusty Planet.', 'made=starflower', ['spacecow']),
            Q('st-garden-jungle', 'Grow a whole forest at once.', 'end=jungle', ['nebulajelly']),
            Q('st-garden-wires', 'Plant a gadget and see what grows.', 'end=circuits', ['robotbird']),
        ],
    },

    // =================================================================== THE NEBULA
    {
        id: 'st-whale', title: 'Song of the Star Whale', village: 'nebula',
        blurb: 'Something huge is lost in the pink mists, calling for home. Light the way, or sing it there.',
        art: 'a vast glowing pink and teal nebula of soft clouds and baby stars, deep and dreamy',
        slots: [S('H', 'a helper', 'person'), S('W', 'someone lost', 'beast'), S('L', 'something to guide it home', 'thing magic')],
        beats: [
            [
                V('W.big & W.flying', 'In the pink mists of the nebula, {W} had lost its way, and was calling sadly. "{W.says}"', 'cry W', { set: 'whale' }),
                V('W.big', '{W} had floated into the nebula by mistake, and could not swim through space at all.', 'cry W', { set: 'stuck' }),
                D('{W} had got lost in the nebula. It was very small and very lost.', 'cry W', { set: 'tiny' }),
            ],
            [
                V('L.music', '{H} played {L}, a slow and lovely song.', 'sing H', { set: 'song' }),
                V('L.light', '{H} held up {L}. It shone through the pink mist like a lighthouse.', 'glow H', { set: 'beam' }),
                V('L.flying', '{H} used {L} to float up beside {W}.', 'fly H', { set: 'lift' }),
                D('{H} waved {L} about hopefully.', 'tell'),
            ],
            [
                V('#whale & #song', '{W} sang back! Far away its family answered, and they all came gliding home through the stars, with a baby in tow.', 'sing W', { end: 'family', make: 'babywhale' }),
                V('#song', '{W} closed its eyes and listened to the music until it felt quite at home.', 'sleep W', { end: 'lullaby' }),
                V('#beam & #whale', '{W} followed the light out of the mist, all the way home.', 'fly W', { end: 'home' }),
                V('#beam', '{W} followed the light, and so did a thousand curious moths.', 'glow', { end: 'moths' }),
                V('#lift & #stuck', '{H} gave {W} a gentle push, and {W} floated free!', 'fly W', { end: 'floated' }),
                V('#tiny', '{H} tucked {W} into a pocket and carried it home.', 'give H W', { end: 'pocket' }),
                D('{W} looked at {H} and sighed. They waited for the mist to clear, which took a hundred years.', 'sleep H W', { end: 'wait' }),
            ],
            [
                V('end=family', 'And every year after, the whales sang a song about {H}.', 'cheer H'),
                D('The nebula glowed softly behind them.', 'glow'),
            ],
        ],
        quests: [
            M('st-whale-main', 'Sing a lost star whale home to its family.', 'end=family', ['goldenrecord']),
            Q('st-whale-pocket', 'Carry a tiny lost creature home.', 'end=pocket', ['spacehamster']),
            Q('st-whale-moths', 'Draw a crowd of moths.', 'end=moths', ['starcandy']),
        ],
    },
    {
        id: 'st-lab', title: 'The Mad Lab', village: 'nebula',
        blurb: 'A scientist, a gadget and something to test it on. For science!',
        art: 'a round laboratory inside a space station with bubbling tubes, glowing screens, a big red button and a window full of stars',
        slots: [S('S', 'a scientist', 'person'), S('X', 'a gadget', 'magic'), S('B', 'the test subject', 'being thing place')],
        beats: [
            [
                V('S.tech', 'In the lab of the space station, {S} pulled down a pair of goggles. "{S.says}"', 'enter S'),
                V('S.magical', '{S} pointed a wand at the gadget, which is not how gadgets work.', 'magic S', { set: 'wand' }),
                D('{S} wandered into the lab and saw a big red button labelled DO NOT PRESS.', 'enter S', { set: 'button' }),
            ],
            [
                V('#button', '{S} pressed it, obviously.', 'boom'),
                D('{S} aimed {X} at {B}.', 'magic S'),
            ],
            [
                V('#button', 'ZAP! {B} turned bright purple and started hiccupping bubbles.', 'boom B', { end: 'purple' }),
                V('#wand', '{X} fizzed, popped and turned into a bunch of flowers.', 'spark', { end: 'flowers' }),
                V('X.shrink & B=rocket', '{X} zapped {B}, and it shrank into a toy rocket!', 'shrink B', { end: 'shrunk', make: 'tinyrocket', morph: 'B' }),
                V('X.shrink', '{X} zapped {B}, and {B} shrank to the size of a peanut.', 'shrink B', { end: 'shrunk' }),
                V('X.ice', '{X} zapped {B}, and {B} froze into a sparkly ice statue.', 'freeze B', { end: 'frozen' }),
                V('X.flying', '{X} zapped {B}, and {B} floated up and bumped on the ceiling.', 'fly B', { end: 'float' }),
                V('X=cloner & B.robot', '{X} zapped {B}... and now there were TWO of them!', 'morph B', { end: 'clone', make: 'twinbots', morph: 'B' }),
                V('X=cloner', '{X} zapped {B}, and now there were two of them, arguing about which one was the real one.', 'laugh B', { end: 'double' }),
                V('X.trickster', '{X} made a pretend copy of {B}. The real one was very offended.', 'trick S B', { end: 'fake' }),
                V('X.transform', '{X} hit {B} and turned it into {made}!', 'morph B', { end: 'changed', make: { of: 'B', map: TRANSFORM }, morph: 'B' }),
                V('X.tech', '{X} hummed, beeped and did absolutely nothing. "Hmm," said {S}.', 'tell', { end: 'nothing' }),
                D('{X} sparkled all over {B}, which is not very scientific, but rather pretty.', 'spark B', { end: 'pretty' }),
            ],
            [
                V('end=clone', '"Twice the help!" said {S}. "And twice the oil," sighed the mechanic.', 'cheer S'),
                D('{S} wrote it all down in a notebook. Science!', 'tell'),
            ],
        ],
        quests: [
            M('st-lab-main', 'Shrink a rocket into a toy.', 'made=tinyrocket', ['teleporter']),
            Q('st-lab-clone', 'Make two of a robot.', 'made=twinbots', ['timewarp']),
            Q('st-lab-purple', 'Press the button you must not press.', 'end=purple', ['lunarlander']),
        ],
    },
    {
        id: 'st-stowaway', title: 'The Stowaway', village: 'nebula',
        blurb: 'Someone has sneaked aboard the starship! Where are they hiding, and will they be caught?',
        art: 'the cargo hold of a cozy starship with crates, barrels, hammocks and a round porthole looking out on a pink nebula',
        slots: [S('C', 'the captain', 'person'), S('W', 'a stowaway', 'being'), S('H', 'a hiding place', 'thing place')],
        beats: [
            [D('{C} was flying a starship full of cargo to the far side of the nebula.', 'fly C')],
            [
                V('W.big | W.giant', '{W} tried to hide in {H}, but stuck out at both ends.', 'hide W', { set: 'spotted' }),
                V('H.garment | H.dark', '{W} hid in {H}. Nobody would ever look there.', 'hide W', { set: 'hidden' }),
                V('W.trickster', '{W} hid in {H}, disguised as a pile of socks.', 'trick W', { set: 'hidden' }),
                D('{W} hid in {H}, giggling.', 'hide W', { set: 'giggle' }),
            ],
            [
                V('#spotted & C.kind', '{C} laughed. "You can come along, but you\'re doing the dishes."', 'laugh C W', { end: 'crew' }),
                V('#spotted', '"STOWAWAY!" bellowed {C}. {W} was put off at the next moon.', 'flee W', { end: 'dropped' }),
                V('#giggle', '{C} heard giggling. "Who\'s there?" "Nobody!" said {W}. Caught!', 'laugh C W', { end: 'busted' }),
                V('#hidden & W.hungry', 'At night {W} crept out and ate all the space snacks. In the morning there were crumbs everywhere.', 'eat W', { end: 'crumbs' }),
                V('#hidden & C.robot', '{C}\'s scanners found {W} in a second. Beep!', 'spark C', { end: 'scanned' }),
                D('{W} stayed hidden all the way across the nebula, and hopped out at the other end, waving.', 'cheer W', { end: 'secret' }),
            ],
            [
                V('end=crew', 'And {W} became the best dishwasher in the fleet, and one day its captain.', 'cheer W'),
                D('What an adventure!', 'tell'),
            ],
        ],
        quests: [
            M('st-stow-main', 'A stowaway is found, and joins the crew.', 'end=crew', ['wormhole']),
            Q('st-stow-secret', 'Stow away without being caught.', 'end=secret', ['cardboardrocket']),
            Q('st-stow-crumbs', 'A hungry stowaway raids the snacks.', 'end=crumbs', ['spacepizza']),
        ],
    },
    {
        id: 'st-zorg', title: 'The Galactic Overlord', village: 'nebula',
        blurb: 'Someone wants to rule the space station. Who stands up to them, and with what trick?',
        art: 'the grand control room of a space station with a big round window onto the stars, consoles, banners and a throne-like chair',
        slots: [S('Z', 'a would-be overlord', 'person'), S('H', 'a hero', 'being'), S('T', 'a trick', 'thing magic')],
        beats: [
            [
                V('Z.wicked', '{Z} landed on the space station and announced: "{Z.says}"', 'appear Z'),
                D('{Z} landed on the space station and asked, quite politely, to be in charge.', 'appear Z', { set: 'polite' }),
            ],
            [
                V('#polite', 'Everyone voted, and {Z} came fourth out of three.', 'laugh'),
                V('H.robot', '{H} beeped: "INSUFFICIENT AUTHORITY."', 'enter H'),
                V('H.fierce', '{H} roared at {Z}.', 'roar H'),
                D('{H} stepped up. "Not today!"', 'enter H'),
            ],
            [
                V('#polite', '{Z} was given a nice job sorting the post instead.', 'cheer Z', { end: 'post' }),
                V('T.trickster', '{H} used {T} to make a hundred pretend heroes. {Z} ran away screaming, and dropped a crown on the way!', 'trick H Z', { end: 'tricked', make: 'galacticcrown' }),
                V('T.music', '{H} played {T}. {Z} tried very hard not to dance, and failed.', 'dance Z', { end: 'dance' }),
                V('T.shrink', '{H} used {T}, and {Z} shrank to the size of a button.', 'shrink Z', { end: 'tiny' }),
                V('T.ice', '{H} froze {Z} into a popsicle until {Z} promised to be good.', 'freeze Z', { end: 'frozen' }),
                V('T.food', '{H} offered {Z} {T}. "Conquering can wait," said {Z}, munching.', 'eat Z', { end: 'snack' }),
                V('H.fierce', '{H} chased {Z} all the way back to the far side of the galaxy.', 'chase H Z', { end: 'chased' }),
                D('{H} waved {T}. {Z} laughed and took over the station. Uh-oh.', 'laugh Z', { end: 'conquered' }),
            ],
            [
                V('end=conquered', 'But {Z} was terrible at paperwork, and gave the station back on Tuesday.', 'cry Z'),
                D('And the space station was peaceful again.', 'cheer H'),
            ],
        ],
        quests: [
            M('st-zorg-main', 'Foil a wicked overlord with a trick.', 'end=tricked & Z.wicked', ['warship']),
            Q('st-zorg-frozen', 'Freeze an overlord until they promise to be good.', 'end=frozen', ['popsicle']),
            Q('st-zorg-post', 'Ask politely to rule, and lose the vote.', 'end=post', ['starlantern']),
        ],
    },

    // =================================================================== THE OLD STAR
    {
        id: 'st-finale', title: 'Relight the Old Star', village: 'core',
        blurb: 'The star at the heart of the galaxy is going dark. Fly there fast, with a light and a wish.',
        art: 'a huge dim golden star at the centre of a dark galaxy, flickering, with tiny planets circling it and streaks of light',
        slots: [S('H', 'the hero', 'person'), S('V', 'a ship', 'place beast'), S('P', 'a power source', 'thing'), S('M', 'a wish', 'magic')],
        beats: [
            [D('Far away at the heart of the galaxy, the Old Star was going dark, and every planet was growing cold.', 'boom')],
            [
                V('V.vessel & V.tech', '{H} flew {V} at hyperspeed toward the Old Star!', 'fly H', { set: 'fast' }),
                V('V.flying & V.beast', '{H} rode {V} across the dark between the stars.', 'fly H V'),
                D('{H} tried to set off in {V}, which did not leave the launch pad.', 'cry H', { set: 'stuck' }),
            ],
            [
                V('#stuck', 'The Old Star went on fading.', 'tell'),
                V('P.light', 'At the Old Star, {H} held up {P}. It glowed, and the star flickered back!', 'glow H', { set: 'flicker' }),
                D('At the Old Star, {H} offered {P}. The star yawned.', 'tell'),
            ],
            [
                V('#flicker & #fast & M.wish', '{H} made {M}, and the Old Star blazed up new and gold! Every planet in the galaxy warmed through.', 'gold H', { end: 'relit', make: 'newstar' }),
                V('#flicker & M.wish', '{H} wished with all their heart. The star glowed... but only a little. Too slow!', 'glow H', { end: 'glow' }),
                V('#flicker', '{H} tried {M}. The star flickered on and off, like a nightlight.', 'spark H', { end: 'nightlight' }),
                D('The Old Star dimmed. "Not yet," it whispered. "Try again, StoryCrafter."', 'cry H', { end: 'dim' }),
            ],
            [
                V('end=relit', 'And from that day on, the Starlight Voyages never ran out of light. THE END.', 'cheer H'),
                D('There must be another way. Try another telling!', 'tell'),
            ],
        ],
        quests: [
            M('st-finale', 'Fly a fast ship to the Old Star, with a light and a wish.', 'end=relit', ['starchild'], { win: true }),
            Q('st-finale-glow', 'A slow telling makes the star glow, just a little.', 'end=glow', ['robopony']),
        ],
    },
];

export const VILLAGES = [
    { id: 'dock', name: 'Moonbase Dock', need: 0, x: 0.2, y: 0.7,
        gifts: ['astronaut', 'robot', 'alien', 'rocket', 'moonbase', 'raygun', 'jetpack', 'foodcube', 'mechanic', 'wrench', 'antigrav'],
        tales: ['st-launch', 'st-workshop', 'st-contact', 'st-picnic'],
        blurb: 'A cozy moonbase where every voyage begins. The kettle is always on.',
        art: 'a cozy moonbase of white domes with round lit windows, a launch pad with a red rocket and the blue Earth in a starry sky' },
    { id: 'rusty', name: 'The Rusty Planet', need: 3, x: 0.75, y: 0.72,
        gifts: ['martian', 'rockmunch', 'redplanet', 'meteor', 'moonrock', 'starmap', 'shrinkray'],
        tales: ['st-dust', 'st-muncher', 'st-race', 'st-garden'],
        blurb: 'A dusty red planet of rock arches, rovers and very hungry craters.',
        art: 'a dusty red desert planet with rust-coloured rock arches, a little rover, martian domes and two moons in a pink sky' },
    { id: 'nebula', name: 'The Pink Nebula', need: 6, x: 0.7, y: 0.25,
        gifts: ['spacewhale', 'nebula', 'radio', 'hologram', 'freezeray', 'cloner', 'stardust', 'spacestation'],
        tales: ['st-whale', 'st-lab', 'st-stowaway', 'st-zorg'],
        blurb: 'Soft pink clouds where baby stars are born, and a ring-shaped space station.',
        art: 'a glowing pink and teal nebula of soft clouds with a ring-shaped space station and baby stars twinkling' },
    { id: 'core', name: 'The Old Star', need: 9, x: 0.42, y: 0.42, gifts: ['oldstar', 'starwish', 'hyperdrive'], tales: ['st-finale'],
        blurb: 'The heart of the galaxy, where the oldest star of all is going dark.',
        art: 'a huge dim golden star at the heart of a dark galaxy, flickering, with a grey haze around it' },
];
