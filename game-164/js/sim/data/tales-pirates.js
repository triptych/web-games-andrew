// StoryCrafter — Pirate Tides' tales and places (the pirate book). Pure data.
// The tale language is in tales.js and ../story.js. Every id here starts with pi- so no book's ids clash.

import { V, D, S, Q, M } from './dsl.js';

export const TALES = [
    // =================================================================== BARNACLE PORT
    {
        id: 'pi-crew', title: 'Join the Crew', village: 'port',
        blurb: 'A captain needs a crew. Who signs up, and can they pass the test?',
        art: 'a busy wooden harbour dock with a pirate ship moored, a notice board, barrels, ropes and gulls in a blue sky',
        slots: [S('C', 'the captain', 'person'), S('R', 'a recruit', 'being'), S('T', 'a test', 'thing')],
        beats: [
            [
                V('C.pirate', '{C} stood on the dock and bellowed: "Who wants to be a PIRATE?"', 'enter C', { set: 'pirates' }),
                D('{C} pinned a notice up in the harbour: CREW WANTED. NO EXPERIENCE NEEDED.', 'enter C'),
            ],
            [
                V('R.flying & R.clever', '{R} flapped down onto {C}\'s shoulder. "{R.says}"', 'fly R', { set: 'parrot' }),
                V('R.swimming', '{R} popped up out of the harbour. "{R.says}"', 'splash R', { set: 'swim' }),
                V('R.child', '{R} ran up, very small and very eager.', 'enter R', { set: 'young' }),
                D('{R} stepped forward. "{R.says}"', 'enter R'),
            ],
            [
                V('#parrot', '"Every pirate needs a parrot!" said {C}. {R} was hired on the spot.', 'cheer C R', { end: 'parrot' }),
                V('#swim & T.tool', '{C} tossed {T} into the sea. {R} fetched it in a flash. Hired!', 'swim R', { end: 'diver' }),
                V('#swim', '"Can you climb the rigging?" asked {C}. {R} could not. {R} could only swim.', 'cry R', { end: 'splash' }),
                V('T.weapon & R.brave', '{C} tossed {R} {T}. {R} twirled it like a hero. "Welcome aboard!"', 'cheer C R', { end: 'hired' }),
                V('T.food', '{C} handed {R} {T}. "You\'re the new cook!"', 'eat R', { end: 'cook' }),
                V('#young', '"Cabin crew it is," said {C}. "Start with the potatoes."', 'tell', { end: 'potatoes' }),
                D('{C} asked {R} to tie a knot with {T}. {R} tied {C} to the mast by mistake.', 'trick R C', { end: 'knot' }),
            ],
            [
                V('#pirates & (end=parrot | end=hired | end=diver)', '"Yo ho ho!" sang the whole crew, and they sailed off with the tide.', 'sail C R'),
                D('And the ship\'s bell rang out across the harbour.', 'tell'),
            ],
        ],
        quests: [
            M('pi-crew-main', 'A pirate captain hires a parrot.', '#pirates & end=parrot', ['piratequeen', 'jollyroger']),
            Q('pi-crew-cook', 'Hire a new cook.', 'end=cook', ['cabinboy']),
            Q('pi-crew-knot', 'Tie the captain to the mast.', 'end=knot', ['shipwright']),
            Q('pi-crew-diver', 'Hire a swimmer who fetches things.', 'end=diver', ['pelican']),
        ],
    },
    {
        id: 'pi-bottle', title: 'The Message in a Bottle', village: 'port',
        blurb: 'A bottle bumps against your toes, with a letter inside. Who sent it, and will you go?',
        art: 'a sunny sandy beach at low tide with rock pools, shells, a little rowing boat and a green bottle on the sand',
        slots: [S('F', 'who finds it', 'person'), S('W', 'who wrote it', 'person'), S('V', 'a way to sail', 'place beast')],
        beats: [
            [D('{F} was paddling at the water\'s edge when a bottle bumped against {F}\'s toes. Inside was a message!', 'enter F', { make: 'bottlemessage' })],
            [
                V('W.wicked', 'It said: "Ha ha! The treasure is MINE. Signed, {W}."', 'laugh', { set: 'taunt' }),
                V('W.royal', 'It said: "Do come for tea. Signed, {W}." How fancy!', 'tell', { set: 'tea' }),
                V('W.old | W.humble', 'It said: "HELP! Stranded on a desert island. Love, {W}."', 'tell', { set: 'help' }),
                D('It said: "Hello, whoever you are! From {W}." A pen-pal!', 'tell', { set: 'penpal' }),
            ],
            [
                V('V.vessel | V.swimming', '{F} set off across the sea on {V}.', 'sail F', { set: 'sail' }),
                V('V.flying', '{F} flew off on {V}.', 'fly F V', { set: 'sail' }),
                D('{F} couldn\'t go anywhere on {V}, so wrote a reply and threw it back into the sea.', 'tell', { set: 'reply' }),
            ],
            [
                V('#sail & #help', '{F} found {W} waving from a palm tree, and brought {W} home a hero!', 'cheer F W', { end: 'rescue' }),
                V('#sail & #tea', '{F} arrived just in time for tea with {W}. Scones!', 'eat F W', { end: 'tea' }),
                V('#sail & #taunt', '{F} caught up with {W} and pinched the treasure back!', 'steal F W', { end: 'treasure' }),
                V('#sail', '{F} met {W}, and they became pen-pals in person.', 'love F W', { end: 'penpal' }),
                V('#reply & #penpal', 'A week later another bottle washed up: "Thanks for writing back!"', 'cheer F', { end: 'letters' }),
                D('The bottle floated off. Nobody ever found out what happened next.', 'tell', { end: 'mystery' }),
            ],
        ],
        quests: [
            M('pi-bottle-main', 'Sail out and rescue the castaway who sent the bottle.', 'end=rescue', ['desertisland']),
            Q('pi-bottle-tea', 'Sail to tea with royalty.', 'end=tea', ['governor']),
            Q('pi-bottle-letters', 'Become pen-pals by bottle.', 'end=letters', ['navigator']),
        ],
    },
    {
        id: 'pi-shanty', title: 'The Sea Shanty Contest', village: 'port',
        blurb: 'Yo ho! The whole tavern is listening. Sing your heart out.',
        art: 'a warm lantern-lit seaside tavern with a little stage, barrels for tables, a ship\'s wheel on the wall and a big window onto the harbour',
        slots: [S('S', 'a singer', 'being'), S('I', 'an instrument', 'thing'), S('A', 'someone in the audience', 'being')],
        beats: [
            [D('At the Seaside Tavern it was the night of the great Sea Shanty Contest, and up stepped {S}!', 'enter S')],
            [
                V('I.music & S.music', '{S} played {I} and sang like a nightingale. "Yo ho, yo ho!"', 'sing S', { set: 'great' }),
                V('I.music | S.music', '{S} played {I} and sang. Mostly in tune!', 'sing S', { set: 'good' }),
                D('{S} banged {I} and bellowed. It was loud, at least.', 'boom S', { set: 'loud' }),
            ],
            [
                V('#great', 'The whole tavern stood up and roared. {S} won the Golden Anchor!', 'cheer S A', { end: 'winner' }),
                V('#good & A.music', '{A} joined in, and they sang the chorus together.', 'sing S A', { end: 'duet' }),
                V('#good & A.old', '{A} wiped away a tear. "That\'s the song my grandmother sang."', 'cry A', { end: 'tears' }),
                V('#good', 'Everybody clapped politely.', 'cheer', { end: 'polite' }),
                V('A.fierce | A.big', '{A} roared along! It was the loudest shanty ever sung.', 'roar A', { end: 'roar' }),
                D('{A} covered their ears and fled the tavern.', 'flee A', { end: 'fled' }),
            ],
            [
                V('end=winner | end=duet', 'And that song is still sung in every port to this day.', 'sing'),
                D('Then everyone went home, humming.', 'tell'),
            ],
        ],
        quests: [
            M('pi-shanty-main', 'Win the Sea Shanty Contest.', 'end=winner', ['conch']),
            Q('pi-shanty-duet', 'Sing a duet with someone in the audience.', 'end=duet', ['siren']),
            Q('pi-shanty-roar', 'Get a big beast roaring along.', 'end=roar', ['walrus']),
        ],
    },
    {
        id: 'pi-parrot', title: 'The Talking Parrot', village: 'port',
        blurb: 'A pet who hears where the treasure is buried. Will they keep the secret?',
        art: 'a captain\'s cabin with a big map table, a perch, a lantern swinging, treasure maps and a round window onto the sea',
        slots: [S('P', 'a pet', 'beast'), S('O', 'its owner', 'person'), S('X', 'a snoop', 'being')],
        beats: [
            [
                V('P.clever & P.flying', '{P} could talk, and {P} remembered EVERYTHING. "{P.says}"', 'fly P', { set: 'talker' }),
                V('P.clever', '{P} could not talk, but listened very carefully.', 'enter P', { set: 'listener' }),
                D('{P} could not talk at all. It mostly went "{P.says}"', 'enter P'),
            ],
            [D('{O} whispered a secret to {P}: where the treasure was buried.', 'hide O')],
            [
                V('#talker & X.wicked', '{P} told {X} all about it! "{P.says} Under the palm tree! Under the palm tree!"', 'fly P X', { set: 'blab' }),
                V('#talker & X.kind', '{P} told {X} the secret. {X} kept it, of course.', 'love P X', { set: 'safe' }),
                V('#talker', '{P} repeated the secret so often that everyone got bored of it.', 'laugh', { set: 'bored' }),
                V('#listener & X.wicked', '{X} tried to make {P} talk. {P} just stared.', 'tell', { set: 'stare' }),
                D('{X} asked {P} where the treasure was. "{P.says}" said {P}. Not helpful.', 'laugh X'),
            ],
            [
                V('#blab & O.brave', '{X} ran for the palm tree, but {O} got there first!', 'chase O X', { end: 'race' }),
                V('#blab', '{X} dug up the treasure and sailed away. Oops.', 'steal X', { end: 'lost' }),
                V('#safe', 'And {O} and {X} shared the treasure, fair and square.', 'cheer O X', { end: 'shared' }),
                V('#bored', 'In the end, nobody could be bothered to dig it up at all.', 'tell', { end: 'forgotten' }),
                V('#stare', '{X} gave up. {P} winked at {O}.', 'trick P', { end: 'loyal' }),
                D('The treasure stayed buried, and {P} got a cracker.', 'eat P', { end: 'cracker' }),
            ],
        ],
        quests: [
            M('pi-parrot-main', 'A chatty parrot blabs, but its brave owner reaches the treasure first.', 'end=race', ['spyglass']),
            Q('pi-parrot-loyal', 'A clever pet keeps the secret from a villain.', 'end=loyal', ['smuggler']),
            Q('pi-parrot-shared', 'Share the secret with a kind friend.', 'end=shared', ['starfish']),
        ],
    },

    // =================================================================== THE CORAL REEF
    {
        id: 'pi-raft', title: 'The Castaway\'s Raft', village: 'reef',
        blurb: 'Stranded on a tiny island with two things. Build a way home, or don\'t.',
        art: 'a tiny sandy desert island with one palm tree, scattered driftwood and crates, turquoise sea all around',
        slots: [S('C', 'a castaway', 'person'), S('A', 'one thing', 'thing'), S('B', 'another thing', 'thing')],
        beats: [
            [D('{C} had been stranded on a desert island for three whole weeks, and was very tired of coconuts.', 'cry C')],
            [
                V('A.tool & B.tool', '{C} lashed {A} and {B} together and built a raft!', 'build C', { set: 'raft', make: 'raft' }),
                V('A.tool | B.tool', '{C} tried to build a raft with {A} and {B}. It was a very wobbly raft.', 'build C', { set: 'wobbly' }),
                V('A.music | B.music', '{C} played a tune to pass the time.', 'sing C', { set: 'tune' }),
                V('A.food | B.food', '{C} had a feast instead of building anything.', 'eat C', { set: 'feast' }),
                D('{C} looked at {A} and {B} and sighed.', 'cry C'),
            ],
            [
                V('#raft', '{C} paddled away from the island, waving goodbye to the crabs!', 'sail C', { end: 'escape' }),
                V('#wobbly', '{C} got ten feet from the shore, and the raft fell apart. Splash!', 'splash C', { end: 'sunk' }),
                V('#tune', 'A passing ship heard the music and came to see!', 'sail', { end: 'rescued' }),
                V('#feast', '{C} decided island life wasn\'t so bad after all.', 'sleep C', { end: 'stay' }),
                D('{C} wrote HELP in the sand. A seagull wrote back: NO.', 'laugh C', { end: 'help' }),
            ],
            [
                V('end=escape | end=rescued', '{C} was home in time for a proper dinner, with no coconuts at all.', 'eat C'),
                D('The island\'s crabs were glad of the company.', 'tell'),
            ],
        ],
        quests: [
            M('pi-raft-main', 'Build a raft and escape the island.', 'end=escape', ['lifebuoy']),
            Q('pi-raft-stay', 'Decide to stay on the island.', 'end=stay', ['bananas']),
            Q('pi-raft-help', 'Ask a seagull for help.', 'end=help', ['lookout']),
        ],
    },
    {
        id: 'pi-shark', title: 'Mind the Shark!', village: 'reef',
        blurb: 'A swim in the lagoon, and then a fin. What do you do?',
        art: 'a sunny turquoise lagoon seen half above and half below the water, coral below, palm trees and a beach above',
        slots: [S('S', 'a swimmer', 'being'), S('K', 'what swims up', 'beast'), S('G', 'something you brought', 'thing')],
        beats: [
            [D('{S} went for a swim in the coral lagoon. Then a fin appeared...', 'swim S')],
            [
                V('K.fierce & K.hungry', 'It was {K}! "{K.says}" It circled closer, licking its lips.', 'enter K', { set: 'danger' }),
                V('K.fierce', 'It was {K}, looking fierce but not at all hungry.', 'enter K', { set: 'grumpy' }),
                D('It was only {K}, who wanted to play.', 'enter K'),
            ],
            [
                V('#danger & G.food', '{S} threw {G}. {K} gobbled it up and swam off, full and happy.', 'eat K', { end: 'fed' }),
                V('#danger & S.swimming', '{S} swam faster than {K} could follow!', 'swim S', { end: 'escape' }),
                V('#danger & G.music', '{S} played {G} underwater. {K} wiggled along.', 'dance K', { end: 'dance' }),
                V('#danger', '{S} shouted "I\'m very chewy!" {K} wasn\'t so sure, and swam off.', 'flee K', { end: 'chewy' }),
                V('#grumpy', '{S} said "Hello!", and {K} found out it had never had a friend before.', 'love K S', { end: 'friend' }),
                V('G.tool', '{S} and {K} played fetch with {G} until sunset.', 'swim S K', { end: 'fetch' }),
                D('{S} and {K} raced each other round the reef. {K} won.', 'swim S K', { end: 'race' }),
            ],
            [
                V('end=friend | end=fetch', 'From then on, {K} guarded the lagoon, and everyone could swim safely.', 'cheer K'),
                D('And {S} got out of the water. Just in case.', 'walk S'),
            ],
        ],
        quests: [
            M('pi-shark-main', 'Feed a hungry shark, before it feeds on you.', 'end=fed', ['firstmate']),
            Q('pi-shark-friend', 'Befriend a fierce beast of the sea.', 'end=friend', ['manta']),
            Q('pi-shark-chewy', 'Convince a hungry beast you are too chewy.', 'end=chewy', ['pufferfish']),
        ],
    },
    {
        id: 'pi-pearl', title: 'The Giant Clam\'s Pearl', village: 'reef',
        blurb: 'Deep on the reef, a black pearl, and someone guarding it.',
        art: 'a deep underwater coral reef with sunbeams slanting down, sea fans, bubbles and a giant clam on a rock',
        slots: [S('D', 'a diver', 'person'), S('G', 'some gear', 'thing'), S('K', 'who guards the clam', 'beast')],
        beats: [
            [D('Deep down on the coral reef lay a giant clam, with a black pearl inside.', 'splash')],
            [
                V('G.water & G.garment', '{D} put on {G} and dived down, down, down.', 'swim D', { set: 'dive' }),
                V('D.swimming', '{D} swam down easily. "{D.says}"', 'swim D', { set: 'dive' }),
                V('G.flying', '{D} tried to use {G}, and flew up instead of down.', 'fly D', { set: 'up' }),
                D('{D} held their breath and dived... and came up spluttering.', 'splash D'),
            ],
            [
                V('#dive & K.gentle', '{K} was guarding the clam. "You may have it," it said, "if you promise to look after it."', 'give K D', { end: 'pearl', make: 'blackpearl' }),
                V('#dive & K.fierce', '{K} was guarding the clam, and chased {D} all the way back up!', 'chase K D', { end: 'chased' }),
                V('#dive & K.clever', '{K} asked {D} a riddle. {D} got it wrong.', 'laugh K', { end: 'riddle' }),
                V('#dive', 'The clam snapped shut on {D}\'s finger. OUCH!', 'cry D', { end: 'pinch' }),
                V('#up', '{D} landed in the crow\'s nest of a passing ship.', 'climb D', { end: 'nest' }),
                D('{D} sat on the beach and made a necklace of shells instead.', 'build D', { end: 'shells' }),
            ],
            [
                V('end=pearl', 'The black pearl shone like the night sky.', 'glow D'),
                D('The sea sparkled.', 'tell'),
            ],
        ],
        quests: [
            M('pi-pearl-main', 'Dive for the black pearl, and be given it kindly.', 'end=pearl', ['compass']),
            Q('pi-pearl-pinch', 'Get pinched by the clam.', 'end=pinch', ['giantclam']),
            Q('pi-pearl-riddle', 'Get a riddle wrong.', 'end=riddle', ['anglerfish']),
        ],
    },
    {
        id: 'pi-mutiny', title: 'The Mutiny', village: 'reef',
        blurb: 'The crew is grumbling. Who\'s leading the mutiny, and what will calm them?',
        art: 'the deck of a pirate ship at sea with masts, rigging, barrels, a plank sticking out and a stormy orange sunset',
        slots: [S('C', 'the captain', 'person'), S('R', 'the ringleader', 'being'), S('T', 'something to calm the crew', 'thing magic')],
        beats: [
            [D('Aboard the ship, the crew was grumbling. "No more weevils in the biscuits!"', 'boom')],
            [
                V('R.wicked', '{R} led the mutiny! "Make the captain walk the plank!"', 'chase R C', { set: 'mean' }),
                V('R.hungry', '{R} led the mutiny. "We want PUDDING!"', 'enter R', { set: 'hungry' }),
                D('{R} led the mutiny, but mostly because everyone else was.', 'enter R', { set: 'meh' }),
            ],
            [
                V('#hungry & T.food', '{C} served {T}. The mutiny ended at once, with seconds.', 'eat R', { end: 'pudding' }),
                V('T.music', '{C} played {T}, and soon the whole crew was dancing a hornpipe.', 'dance R C', { end: 'hornpipe' }),
                V('#mean & C.brave', '{C} stood tall. "Back to work, or no shore leave!" {R} gulped.', 'roar C', { end: 'stern' }),
                V('#mean', '{C} walked the plank... into a rowing boat waiting below. Ha!', 'trick C', { end: 'trick' }),
                V('T.food', '{C} served {T}. Everyone cheered, even {R}.', 'eat R C', { end: 'feast' }),
                V('#meh', '{C} asked everyone what was wrong, and they talked it over nicely.', 'tell', { end: 'talk' }),
                D('{C} waved {T} about. Nobody knew what it meant.', 'laugh', { end: 'confused' }),
            ],
            [
                V('end=pudding | end=hornpipe | end=feast', 'And from then on, Friday was Pudding Day.', 'cheer'),
                D('The ship sailed on.', 'sail'),
            ],
        ],
        quests: [
            M('pi-mutiny-main', 'Stop a hungry mutiny with pudding.', 'end=pudding', ['shipwheel']),
            Q('pi-mutiny-hornpipe', 'Dance a mutiny away.', 'end=hornpipe', ['sirensong']),
            Q('pi-mutiny-trick', 'Walk the plank into a waiting boat.', 'end=trick', ['seafog']),
        ],
    },

    // =================================================================== SKULL ISLAND
    {
        id: 'pi-cursed', title: 'The Cursed Gold', village: 'skullisle',
        blurb: 'A chest of gold and a sign that says TAKE NOTHING. Well?',
        art: 'a dark cave on a jungle island lit by green glowing gold coins in an open chest, a skull carved into the wall and a sign',
        slots: [S('P', 'who finds it', 'person'), S('G', 'what they take', 'thing'), S('M', 'something to help', 'magic thing')],
        beats: [
            [D('In a cave on Skull Island lay a chest of shining gold. A sign said: TAKE NOTHING.', 'enter P')],
            [
                V('G.cursed', '{P} took {G}. The moon came out... and {P} went pale and see-through!', 'morph P', { set: 'ghost', make: { of: 'P', map: { '.pirate': 'ghostpirate', '*': '' } }, morph: 'P' }),
                V('G.gold & P.greedy', '{P} stuffed every pocket full of {G}. The cave began to rumble...', 'steal P', { set: 'rumble' }),
                V('G.gold', '{P} picked up {G} and turned it over. It felt... wrong.', 'tell', { set: 'doubt' }),
                D('{P} wasn\'t interested in gold, and picked up {G} instead.', 'tell'),
            ],
            [
                V('#ghost & M.luck', '{P} used {M}, and the curse lifted like morning mist!', 'glow P', { end: 'lifted', make: { of: 'P', map: { ghostpirate: 'pirate', '*': '' } }, morph: 'P' }),
                V('#ghost & M.curse', '{P} tried {M}. Now {P} was a ghost with hiccups.', 'boom P', { end: 'hiccups' }),
                V('#ghost', '{P} decided being a ghost was quite fun, and sailed away in a ghost ship!', 'sail P', { end: 'ghostship', make: 'ghostship' }),
                V('#rumble & M.flying', '{P} used {M} to fly out just as the cave fell in!', 'fly P', { end: 'escape' }),
                V('#rumble', 'The cave fell in, and {P} had to dig out with a spoon.', 'cry P', { end: 'spoon' }),
                V('#doubt', '{P} put {G} back. "Better safe than sorry." The skull on the wall winked.', 'tell', { end: 'wise' }),
                D('{P} found {G} quite nice, really, and went home.', 'walk P', { end: 'home' }),
            ],
        ],
        quests: [
            M('pi-cursed-main', 'Take cursed gold, then lift the curse with luck.', 'end=lifted', ['admiral']),
            Q('pi-cursed-ghostship', 'Become a ghost and sail away.', 'end=ghostship', ['galleon']),
            Q('pi-cursed-wise', 'Put the gold back.', 'end=wise', ['hook']),
        ],
    },
    {
        id: 'pi-plank', title: 'Walk the Plank', village: 'skullisle',
        blurb: 'Someone must walk the plank! Who comes to the rescue?',
        art: 'the side of a pirate ship with a long plank over deep blue water, sharks\' fins far off, a skull island on the horizon',
        slots: [S('W', 'who walks the plank', 'person'), S('P', 'who makes them', 'person'), S('H', 'a rescuer', 'beast')],
        beats: [
            [
                V('P.pirate', '"Walk the plank!" growled {P}. "{P.says}"', 'chase P W'),
                D('{P} asked {W}, quite politely, to walk the plank.', 'tell'),
            ],
            [
                V('W.trickster', '{W} walked to the end... and bounced off it like a diving board, straight back onto the deck!', 'trick W P', { set: 'bounce' }),
                V('W.swimming', '{W} dived off gracefully. "{W.says}"', 'swim W', { set: 'swim' }),
                D('{W} walked to the end and... SPLASH!', 'splash W'),
            ],
            [
                V('#bounce', '{P} was so surprised that {P} fell in instead!', 'splash P', { end: 'bounce' }),
                V('#swim', '{W} swam happily away. Walking the plank was the best part of the trip!', 'swim W', { end: 'swim' }),
                V('H.swimming & H.big', '{H} rose up beneath {W} and carried {W} away on its back!', 'swim H W', { end: 'rescued' }),
                V('H.swimming', '{H} pushed {W} all the way to the shore.', 'swim H W', { end: 'pushed' }),
                V('H.flying', '{H} swooped down and plucked {W} out of the water!', 'fly H W', { end: 'plucked' }),
                D('{H} threw {W} a rope from the deck. What a good friend.', 'give H W', { end: 'rope' }),
            ],
            [
                V('end=rescued | end=pushed | end=plucked', 'And {W} came back with an army of friends from the sea. {P} said sorry.', 'cheer W'),
                D('The waves rolled on.', 'tell'),
            ],
        ],
        quests: [
            M('pi-plank-main', 'A big sea creature rescues someone who walks the plank.', 'end=rescued', ['fairwind']),
            Q('pi-plank-bounce', 'Bounce off the plank and back on deck.', 'end=bounce', ['sunkencity']),
            Q('pi-plank-plucked', 'Get plucked from the sea by a flyer.', 'end=plucked', ['pirateduck']),
        ],
    },
    {
        id: 'pi-kraken', title: 'The Kraken\'s Toothache', village: 'skullisle',
        blurb: 'The sea is shaking because something huge has a sore tooth. Who\'s brave enough to look?',
        art: 'a stormy dark sea off a skull-shaped island with huge waves, a rowing boat and giant tentacles rising from the water',
        slots: [S('K', 'the patient', 'beast'), S('D', 'the dentist', 'person'), S('T', 'something to help', 'thing')],
        beats: [
            [
                V('K.big & K.swimming', 'The whole sea was shaking. {K} had a TERRIBLE toothache! "{K.says}"', 'roar K', { set: 'huge' }),
                V('K.big', '{K} sat on the beach, clutching a sore tooth.', 'cry K'),
                D('{K} had a teeny tiny toothache.', 'cry K', { set: 'tiny' }),
            ],
            [
                V('D.brave', '{D} rowed out bravely. "Open wide!"', 'sail D', { set: 'brave' }),
                D('{D} peered at {K} from behind a rock. "Er... open wide?"', 'hide D'),
            ],
            [
                V('#brave & T.tool & #huge', '{D} climbed right into {K}\'s mouth with {T} and pulled out a tooth as big as a boat!', 'climb D', { end: 'pulled', make: 'goldentooth' }),
                V('#brave & T.tool', '{D} fixed the tooth with {T}. Good as new!', 'build D', { end: 'fixed' }),
                V('T.food', '{D} gave {K} {T}. Now {K} had TWO toothaches.', 'cry K', { end: 'worse' }),
                V('T.sleep | T.magical', '{D} used {T}, and {K} fell fast asleep. Snore!', 'sleep K', { end: 'asleep' }),
                V('#tiny', '{D} gave {K} a kiss on the cheek. All better!', 'love D K', { end: 'kiss' }),
                D('{D} shouted "BOO!" The tooth fell out from fright.', 'boom', { end: 'boo' }),
            ],
            [
                V('end=pulled', 'The giant tooth washed up on Skull Island, and everyone called it the Kraken\'s Tooth.', 'cheer'),
                D('The sea was calm again.', 'tell'),
            ],
        ],
        quests: [
            M('pi-kraken-main', 'Pull a giant sea monster\'s sore tooth.', 'end=pulled', ['octopuschef']),
            Q('pi-kraken-worse', 'Make a toothache worse with sweets.', 'end=worse', ['seaglass']),
            Q('pi-kraken-asleep', 'Put a patient to sleep.', 'end=asleep', ['krakenbaby']),
        ],
    },
    {
        id: 'pi-dig', title: 'X Marks the Spot', village: 'skullisle',
        blurb: 'A map, a spade and a sandy beach. Dig!',
        art: 'a sunny jungle beach on a skull-shaped island with palm trees, a big X drawn in the sand and footprints leading to it',
        slots: [S('D', 'a treasure hunter', 'person'), S('M', 'a map', 'thing'), S('T', 'something to dig with', 'thing')],
        beats: [
            [
                V('M=treasuremap', '{D} unrolled {M}. A big red X!', 'enter D', { set: 'map' }),
                V('M.tool', '{D} studied {M} very hard, but it was not a treasure map.', 'enter D', { set: 'wrongmap' }),
                D('{D} didn\'t have a map, so just picked a spot.', 'enter D'),
            ],
            [
                V('T=shovel | T=pickaxe', '{D} dug and dug and dug...', 'build D', { set: 'dig' }),
                V('T.tool', '{D} dug with {T}. It took ages.', 'build D', { set: 'slow' }),
                D('{D} tried to dig with {T}. It did not work at all.', 'cry D'),
            ],
            [
                V('#map & #dig', 'CLUNK! A chest, stuffed with gold and jewels! The pirate hoard!', 'gold D', { end: 'hoard', make: 'pirateshoard' }),
                V('#map & #slow', 'By the time {D} reached the treasure, the tide came in and washed it away.', 'splash', { end: 'tide' }),
                V('#wrongmap & #dig', '{D} dug up... a very old sandwich.', 'eat D', { end: 'sandwich', make: 'oldsandwich' }),
                V('#dig', '{D} dug so deep that {D} came out on the other side of the world.', 'climb D', { end: 'through' }),
                V('#slow', '{D} found a crab. The crab was not pleased.', 'chase', { end: 'crab' }),
                D('{D} built a sandcastle instead. A very good one.', 'build D', { end: 'sandcastle', make: 'sandcastle' }),
            ],
            [
                V('end=hoard', '"I\'m rich!" cried {D}... and shared it with the whole island.', 'cheer D'),
                D('Treasure hunting is hard work.', 'tell'),
            ],
        ],
        quests: [
            M('pi-dig-main', 'Follow the map and dig up the pirate hoard.', 'end=hoard'),
            Q('pi-dig-through', 'Dig right through the world.', 'end=through'),
            Q('pi-dig-sandwich', 'Dig up something nobody wanted.', 'end=sandwich'),
        ],
    },

    // =================================================================== THE MAELSTROM
    {
        id: 'pi-finale', title: 'The Heart of the Sea', village: 'maelstrom',
        blurb: 'The great whirlpool is swallowing the sea. Sail in with a friend who knows the water, and the magic of the waves.',
        art: 'a vast swirling whirlpool in a dark green sea under storm clouds, a glow deep at its centre and spray flying',
        slots: [S('C', 'the captain', 'person'), S('S', 'a ship', 'place'), S('F', 'a guide', 'beast'), S('M', 'the magic of the waves', 'magic')],
        beats: [
            [D('At the edge of the map, the great Maelstrom was swallowing the sea itself, and every tide was running backwards.', 'boom')],
            [
                V('S.vessel', '{C} sailed {S} straight toward the whirlpool!', 'sail C', { set: 'sail' }),
                D('{C} set out from {S} on a raft made of hope. It sank.', 'splash C', { set: 'sunk' }),
            ],
            [
                V('#sunk', '{C} swam back to shore.', 'swim C'),
                V('F.swimming', '{F} swam ahead, showing the way through the spinning water.', 'swim F', { set: 'guide' }),
                V('F.flying', '{F} flew ahead, but couldn\'t see through the spray.', 'fly F'),
                D('{F} hid in the hold, shaking.', 'hide F'),
            ],
            [
                V('#guide & (M.water | M.wish)', 'At the heart of the whirlpool {C} called on {M}... and the Heart of the Sea rose glowing from the deep! The Maelstrom stilled.', 'glow C F', { end: 'calm', make: 'heartofsea' }),
                V('#guide', '{C} tried {M}, and the whirlpool slowed... but would not stop.', 'spark C', { end: 'slow' }),
                V('#sail', 'The whirlpool spun {S} round and round, and spat it out again.', 'boom', { end: 'spun' }),
                D('The Maelstrom roared on. Try another telling!', 'cry C', { end: 'roar' }),
            ],
            [
                V('end=calm', 'And the tides of the Pirate Seas ran true forever after. THE END.', 'cheer C F'),
                D('The sea is a tricky thing.', 'tell'),
            ],
        ],
        quests: [
            M('pi-finale', 'Sail into the Maelstrom behind a sea creature, with the magic of the waves.', 'end=calm', [], { win: true }),
            Q('pi-finale-slow', 'Slow the whirlpool, but not stop it.', 'end=slow'),
        ],
    },
];

export const VILLAGES = [
    { id: 'port', name: 'Barnacle Port', need: 0, x: 0.2, y: 0.7,
        gifts: ['redbeard', 'parrot', 'pirateship', 'tavern', 'harbour', 'cutlass', 'doubloons', 'barrel', 'accordion', 'shantysinger', 'shipcat', 'cook', 'tricorn', 'castaway'],
        tales: ['pi-crew', 'pi-bottle', 'pi-shanty', 'pi-parrot'],
        blurb: 'A bustling harbour town of taverns, docks and very loud parrots.',
        art: 'a bustling harbour town of crooked painted houses, wooden docks, a pirate ship at anchor, gulls and bunting' },
    { id: 'reef', name: 'The Coral Reef', need: 3, x: 0.72, y: 0.75,
        gifts: ['reef', 'lagoon', 'oar', 'plank', 'divinghelmet', 'coconut', 'jellyfish', 'shark', 'seahorse'],
        tales: ['pi-raft', 'pi-shark', 'pi-pearl', 'pi-mutiny'],
        blurb: 'Turquoise lagoons, coral gardens and tiny islands with one palm tree each.',
        art: 'a ring of coral reefs and turquoise lagoons around tiny palm-tree islands, colourful fish visible in clear water' },
    { id: 'skullisle', name: 'Skull Island', need: 6, x: 0.7, y: 0.28,
        gifts: ['skullisland', 'cursedcoin', 'seacave', 'shipwreck', 'treasuremap', 'shovel', 'kraken', 'piratecurse', 'eyepatch', 'cannon'],
        tales: ['pi-cursed', 'pi-plank', 'pi-kraken', 'pi-dig'],
        blurb: 'A jungle island shaped like a skull. Everyone says the treasure is here.',
        art: 'a jungle island with a giant skull-shaped rock, a dark cave mouth, palm trees and a shipwreck on its reef' },
    { id: 'maelstrom', name: 'The Maelstrom', need: 9, x: 0.42, y: 0.2, gifts: ['whirlpool', 'tidecall', 'narwhal'], tales: ['pi-finale'],
        blurb: 'The edge of the map, where a great whirlpool is swallowing the sea.',
        art: 'a vast swirling whirlpool at the edge of a dark sea under storm clouds, the sea pulled into a spiral' },
];
