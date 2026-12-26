// The spine of the tale: prologue lines, home talk, guidance, endings.
export const CINE = [
    { img: 'cine/1', vo: 'cine-1', text: 'Before the first mountain, there was only paper. Blank, and quiet, and patient.', move: ['zoom', 1.02, 1.16, 0.34, 0.62] },
    { img: 'cine/2', vo: 'cine-2', text: 'Then someone picked up a brush. And here you are: twenty years old, up to your knees in rice. They still call you boy.', move: ['pan', 1.14, 0.2, 0.55, 0.62, 0.5] },
    { img: 'cine/3', vo: 'cine-3', text: 'The morning the sky went white, it made no sound at all.', move: ['zoom', 1, 1.28, 0.5, 0.22], shake: 1 },
    { img: 'cine/4', vo: 'cine-4', text: 'Grandmother Shou gave you her brush, and told you the truth. What is unwritten can be written again.', move: ['zoom', 1.06, 1.3, 0.54, 0.5] },
    { img: 'cine/5', vo: 'cine-5', text: 'So the boy took the road. He met the old stories, the ones with teeth. Some he fought. Some he set free.', move: ['zoom', 1, 1.22, 0.5, 0.52] },
    { img: 'cine/6', vo: 'cine-6', text: 'He did not walk alone.', move: ['zoom', 1.05, 1.32, 0.52, 0.66] },
    { img: 'cine/7', vo: 'cine-7', text: 'He built a home, stroke by stroke. It grew as he grew.', move: ['pan', 1.16, 0.2, 0.6, 0.8, 0.45] },
    { img: 'cine/8', vo: 'cine-8', text: 'Warrior, or healer. The world was going to need a god, of one kind or the other.', move: ['zoom', 1.26, 1.02, 0.52, 0.42], shake: 0.6 },
    { img: 'cine/9', vo: 'cine-9', text: 'And at the edge of the paper, something very old, and very tired, is waiting. Raise the curtain.', move: ['zoom', 1.34, 1, 0.3, 0.72] },
];

export const PROLOGUE = [
    { who: 'shou', text: 'You\'re late. The rice will keep. It always does. Sit.' },
    { who: 'shou', text: 'This was my brush. It was my teacher\'s, and hers before. It is not a weapon. Well. It is not *only* a weapon.' },
    { who: 'shou', text: 'Everything you can see is ink on paper, boy. You, me, the hill. And the paper has started to take itself back.' },
    { who: 'hero', text: 'Can it be stopped?' },
    { who: 'shou', text: 'By somebody who has cultivated enough karma to pick up a brush and *not be erased*. That will take you years. So you had better begin with the kappa in my cucumbers.' },
];

// The first battle is a lesson. One idea a round; the interface points at the card, and leaving the script ends the lesson.
export const LESSON = [
    { u: 'p1', s: 'basic', text: 'Look at the paper tag over its head. That is what it will do, and to whom. It *never* lies. Now: Mei is Wood. Let her strike first.' },
    { u: 'p0', s: 'ember', text: 'Wood *feeds* Fire. See the wheel? Your stroke comes after hers, so it is stronger. That is the Flow. Everything is the Flow.' },
    { u: 'p0', s: 'bow', text: 'Fire feeds Earth. And this is a kappa: there is water in the dish on its head. So, before anything else, boy, some *manners*. Bow.' },
    { u: 'p1', s: 'brace', text: 'It bowed back! They cannot help it. All its strings are cut: it has *Collapsed*, and it loses its turn. Mei, catch your breath. Bracing holds the Flow, and gives you Qi.' },
    { u: 'p0', s: 'crescent', text: 'Earth feeds Metal. It is still down, and it takes half again the harm while it lies there. Cut.' },
    { u: 'p1', s: 'mei2', text: 'Four in a row. Metal feeds Water: one more. *Five*. Go on, child. Watch the sky.' },
    { u: 'p0', s: 'release', text: 'THAT is a Great Character. Now look at it. Wet, and tired, and it only wanted a cucumber. You could strike. Or you could let it go. Whichever you like. The world keeps count of both.', any: true },
];
// What Shou calls from the wings the first time something matters. when: checked by the interface.
export const TIPS = {
    two: 'Two tags on one friend! You need not take both. *Brace* them and the blows are halved, bow to a foe and it is Weak, or cut its strings and it does not happen at all.',
    overcome: 'That one is *weak* to what you are holding. Each phase overcomes the one two along the wheel: half again the harm, and it cuts a string.',
    gather: 'Red tag! It is *gathering*. Next round that lands. Cut its strings before then and it will forget what it was doing.',
    listen: 'It is nearly spent, but it will not listen yet. Read the green tag: that is what it wants. They all want *something*.',
    tea: 'Somebody is leaning. Pour a tea: it does not cost anyone their turn.',
    kill: 'You struck it down. The others flinch, see, and you feel quicker. That is what Resolve is. Mind you do not get to like it.',
    qi: 'You are out of Qi. Plain strikes and bracing give it back. Everybody drinks from the same cup.',
    flow3: 'Flow of three! From here *every* hit cuts a string. Two more and you may write something.',
};
export const AFTER_NEAR = {
    1: [{ who: 'shou', text: 'So you have got past the domovoi, and brought home a blacksmith. He has already told me my kettle is badly made. I like him.' }, { who: 'shou', text: 'That was only the *near* road. Past the millrace is the far one, and it is nearly New Year. Take something loud.' }],
    2: [{ who: 'shou', text: 'You came out of the wood with more people than you went in with. That is not what usually happens in woods.' }, { who: 'shou', text: 'The far road goes to the middle. The one in the middle is older than the word for it. Finish your sentences, in there.' }],
    3: [{ who: 'shou', text: 'That girl has eaten everything. *Everything*. There was a jar at the back I was keeping for my funeral. It is good to have a noisy kitchen.' }, { who: 'shou', text: 'The harbour is the near road. The far one goes out along the sand at low water. It does not stay low.' }],
    4: [{ who: 'shou', text: 'An astronomer. He bowed to me, and then he bowed to the *teapot*. He says the sky is losing its small stars first. I had noticed. I had thought it was my eyes.' }],
    5: [{ who: 'shou', text: 'I knew it. I *knew* you would bring back a fox. She looked at my shelves and said "hm". In sixty years nobody has said anything so cutting.' }],
    6: [{ who: 'shou', text: 'You have been down among the dead. Did they give you change? Count it. The ferry stair is the near road; the thing with eight heads keeps the far one. Take cups.' }],
};

export const AFTER_REGION = {
    1: [{ who: 'shou', text: 'The Nian! In *my* fields! And here you are with all your fingers. Hm. Perhaps I will stop calling you boy.' }, { who: 'shou', text: 'I won\'t, though.' }],
    2: [{ who: 'shou', text: 'You smell of moss. Did he offer you cards? Never play a leshy at cards. I lost a very good squirrel.' }],
    3: [{ who: 'shou', text: 'My teacher went to the coast once. She said the sea was the only thing she ever saw that the Blank was afraid of. It is mostly water, you see. You cannot rub out water.' }],
    4: [{ who: 'shou', text: 'I dreamed of white last night. No hills. I got up and painted the hills back, and my hand shook. Hurry, boy. But eat first.' }],
    5: [{ who: 'shou', text: 'I will tell you something I have not told anyone. When I was young I went to the edge, and it *looked* at me. It wasn\'t angry. I have thought about that for sixty years.' }],
    6: [{ who: 'shou', text: 'One land left, and it isn\'t a land. Listen. A painter leaves white on the page on purpose. We call it the breath of the picture. Somewhere we forgot to leave enough.' }, { who: 'shou', text: 'I don\'t know if that helps. I am only a village scribe. Go on. Go on! I\'ll be here. I have cucumbers.' }],
};

export const FINAL_BEFORE = [
    { who: 'void', text: 'You drew on me. All of you. For ten thousand years.' },
    { who: 'hero', text: 'We didn\'t know you were there.' },
    { who: 'void', text: 'No. Nobody lifts a painting to ask the paper how it feels.' },
];
export const FINAL_CHOICE = {
    text: 'The Void kneels, and the white goes quiet around you. The brush is heavy with ink: enough for one stroke. Everyone you have ever met is standing behind you, breathing.',
    warrior: { label: 'Draw the line', desc: 'One great stroke across the edge of the world, and you to stand on it for ever.', need: 'Resolve' },
    healer: { label: 'Ask where it hurts', desc: 'Put the brush down. Ask.', need: 'Compassion' },
    middle: { label: 'Leave a margin', desc: 'A painting needs the white around it. Offer it half of every page.', need: 'both' },
};
export const ENDINGS = {
    warrior: { title: 'The Line', bg: 'end-warrior', vo: 'end-warrior', text: ['He did not kill the silence. He drew a line, and stood on it.', 'On this side, the world. On that side, the quiet. And whenever the quiet forgets, there he is, with his brush.'] },
    healer: { title: 'The Question', bg: 'end-healer', vo: 'end-healer', text: ['He did not seal the wound. He asked where it hurt.', 'And because somebody had finally asked, the paper held still, and let itself be painted, with room left in every picture for the sky.'] },
    middle: { title: 'The Margin', bg: 'end-middle', vo: 'end-middle', text: ['A painting needs both: the stroke, and the space around the stroke.', 'He sat down between them, and the old war ended the way most wars should. Over tea.'] },
};
export const EPILOGUE = ['Fernmouth came back on a Tuesday, a little smudged, with a yellow door nobody remembered painting.', 'The lighthouse was lit. The birds were in their forty volumes. A star was in the wrong place, and stayed there.', 'And in Willowmere, an old woman looked up from her cucumbers and said: "You\'re late."'];

export const TRIAL_SAY = ['It has your face. It looks tired.', '"You left the rice half planted," it says. "You leave everything half planted."', '"They only follow you because they are kind."', '"If you stop now nobody would blame you."', '"What if you get there, and it asks you a question?"', '"I am so tired of carrying your shadow."', '"Go on, then," it says. "I have always wanted to see what you\'d do."'];

// Guidance: one next step at a time, in order; reward on completion. test is a key the game checks (see game.js GOALS).
export const GOALS = [
    { id: 'g_battle', text: 'Win your first battle in Reedwater Fields', reward: { karma: 20, page: 2 } },
    { id: 'g_shrine', text: 'Build the Shrine at home', reward: { timber: 6, grain: 6, herb: 4 } },
    { id: 'g_level', text: 'Spend karma to rise a level (Cultivate)', reward: { timber: 6, ore: 4, grain: 4 } },
    { id: 'g_character', text: 'Write a Great Character of your own: five strokes, each feeding the next', reward: { karma: 50, page: 2 } },
    { id: 'g_talk', text: 'Hear a companion\'s story at the campfire', reward: { karma: 40, herb: 6 } },
    { id: 'g_garden', text: 'Build the Garden', reward: { herb: 8, coin: 20 } },
    { id: 'g_collapse', text: 'Make three foes Collapse', reward: { ore: 8, coin: 20 } },
    { id: 'g_release', text: 'Give a creature what it wants, and Release it', reward: { karma: 60, herb: 6 } },
    { id: 'g_domovoi', text: 'Come to the gate of Reedwater', reward: { timber: 10, ore: 10, page: 3 } },
    { id: 'g_forge', text: 'Build the Forge and temper your arms once', reward: { ore: 14, coin: 40 } },
    { id: 'g_scribe', text: 'Build the Scriptorium and learn a new stroke', reward: { page: 4 } },
    { id: 'g_nian', text: 'Take the far road and face the Nian', reward: { timber: 14, ore: 14, page: 4 } },
    { id: 'g_realm', text: 'Pass your first tribulation', reward: { page: 4, ore: 8 } },
    { id: 'g_mill', text: 'Build the Mill and pack a meal for a journey', reward: { grain: 16 } },
    { id: 'g_seven', text: 'Carry seven brushmarks on one journey', reward: { page: 4, coin: 40 } },
    { id: 'g_leshy', text: 'Come out the other side of Thornwhisper Wood', reward: { timber: 24, herb: 16, page: 4 } },
    { id: 'g_grove', text: 'Build the Spirit Grove and give a spirit work to do', reward: { herb: 20 } },
    { id: 'g_dojo', text: 'Build the Training Yard and choose a sparring partner', reward: { grain: 24 } },
    { id: 'g_wood', text: 'Build the Wood Shop and wear a charm', reward: { timber: 24, coin: 60 } },
    { id: 'g_path', text: 'Walk four steps along either path', reward: { page: 6 } },
    { id: 'g_umibozu', text: 'Lend the sea monk a barrel', reward: { ore: 40, coin: 100, page: 5 } },
    { id: 'g_errand', text: 'Go with a friend on an errand of their own (three stories told)', reward: { page: 8, coin: 120 } },
    { id: 'g_ifrit', text: 'Cross the Ember Desert', reward: { herb: 40, coin: 140, page: 6 } },
    { id: 'g_bond', text: 'Reach bond 4 with someone, and learn a Duet', reward: { karma: 900 } },
    { id: 'g_fenrir', text: 'Come down from the High Snow', reward: { ore: 60, coin: 200, page: 8 } },
    { id: 'g_perk', text: 'Raise a station to level 6 and choose its second power-up', reward: { timber: 80, coin: 200 } },
    { id: 'g_orochi', text: 'Pour eight cups in the Lantern Deep', reward: { grain: 70, coin: 260, page: 10 } },
    { id: 'g_void', text: 'Go to the edge of the paper', reward: { karma: 1 } },
];

export const PRAISE = ['Grandmother Shou nods. High praise.', '"Hm," says Grandmother Shou. You will treasure it.', '"Again," says Grandmother Shou, "but as if you meant it." She is smiling.', 'Grandmother Shou writes your name on the good paper, and lets it dry.', '"I knew a girl who could do that at nine," says Grandmother Shou. "It was me."', 'Grandmother Shou tells the cucumbers about it, within your hearing.'];
export const SHOU_IDLE = ['"The stream says it will rain. The stream is a gossip."', '"Sit up straight. The mountain can see you."', '"I found one of your sandals in the mill. Don\'t tell me."', '"You\'re thinking too loudly, boy."', '"When you have finished saving the world the gate needs oiling."', '"I have been painting the same bamboo for seventy years. It is *starting* to look like something."'];
export const AWAY = ['{s} rearranged the tools by smell.', '{s} and the domestic frogs held a meeting. No minutes were kept.', '{s} fell asleep in the grain. It counts as guarding.', 'Somebody has painted a small moustache on the scarecrow. {s} says nothing.', '{s} learned to whistle. Everyone is being very patient.', 'It rained, kindly. {s} stood in it.', '{s} has been teaching the scarecrow to play cards. The scarecrow is winning.', 'There are small wet footprints all the way up to your bed and all the way back. {s} would like it known that it was only checking.', '{s} was found asleep in the big ladle.', '{s} has sorted the pages into *good* and *also good*.', 'Grandmother Shou and {s} are not speaking. It is about a cucumber.', '{s} finished the job, and then did it again more nicely.', 'Somebody left flowers on the anvil. {s} is looking the other way, rather hard.', '{s} asked the mill wheel its name, and waited, and now says it knows.', 'The lanterns were all lit when you came round the hill. {s} had started at noon, to be sure.', '{s} hummed one note for six hours. The herbs have come up beautifully.', '{s} tried on your other sandals. They have stretched.', 'The gate has been oiled. {s} is covered in oil.', '{s} counted the stars for Idris and got a different number. It is standing by it.', '{s} has built a very small shrine next to the Shrine. There is a biscuit in it.'];
