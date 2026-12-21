// Chapters 15 to 18: flight, sanctuary, back into the Lighthouse, and the next call.
import { W, room, thing, nodes, chapter, say, sp, ph, snd, fx, go, talk, has, mv, give, gone, pts, energy, trust, learn, clock, calm, die, begin, checkpoint, emit } from '../core.js';
import './act3.js';

const captured = (G, t) => die(G, '*** BOTH HALVES ACQUIRED ***', t + '\n\nIn Lab E-1 there are two chairs that face each other. Helena Voss has waited a long time to see them both filled.');

/* ================= CHAPTER 15 ================= */
chapter(15, {
    title: 'Escape',
    start(G) { mv(G, 'gabriel', 'jeep'); mv(G, 'willow', 'jeep'); learn(G, 'cold', 'force', 'lightness'); say(G, 'Out the back in an old Jeep with no doors, down a logging road in the dark. Gabriel drives like a man correcting an equation.'); go(G, 'jeep'); clock(G, 'suv15', 6); },
    gabriel: (G) => sp(G, 'GABRIEL', G.room === 'jeep' ? 'I’m driving! You two do the other thing!' : G.room === 'ridge' ? 'Three trucks and a detector. They’ve closed every road over the Cascades. All of the ROADS.' : 'Jack’s an old friend. He was in it before I was.'),
    timers: { suv15(G, n) { if (n === 3) say(G, 'The first SUV hits you, not hard, the way you’d nudge a cow.', 'warn'); else if (n <= 0) captured(G, 'The Jeep goes into the ditch quite slowly. Everyone’s very polite about it.'); } },
    steps: [
        [(G) => G.room === 'jeep' && !G.f.pebcold, 'Pebbles, all over the floor. Little bits of mountain, that remember winter. COLD.', 'enchant pebbles with cold'],
        [(G) => G.room === 'jeep' && !G.f.iced, 'Now throw them!', 'throw pebbles'],
        [(G) => G.room === 'jeep', 'One left. The crossbow. Aim for the engine, not the people.', 'enchant crossbow with force'],
        [(G) => G.room === 'farm' && !has(G, 'binoculars'), 'He’s offering you the binoculars.', 'talk to jack'],
        [(G) => G.room === 'farm', 'The van.', 'go van'],
        [(G) => G.room === 'ridge' && !G.f.block, 'Look before we leap.', 'use binoculars'],
        [(G) => G.room === 'ridge' && !G.f.cut, 'We need something to stand on. And something to hold on to. Those floor mats.', 'cut floor mats'],
        [(G) => G.room === 'ridge' && !G.f.straps, 'I’m not going up there without a strap.', 'use straps on floor mats'],
        [(G) => G.room === 'ridge' && !G.f.flymat, 'A mat’s for keeping your feet off the ground. What if it took that seriously?', 'enchant floor mats with lightness'],
        [(G) => G.room === 'ridge', 'Up!', 'fly'],
        [() => true, 'Over the ridge. Keep going.', 'go east'],
    ],
});
room('jeep', { name: 'Logging Road, Fast', pic: 'jeep', desc: (G) => 'Trees whipping by. ' + (G.f.iced ? 'One SUV left, and it has got the hang of the road.' : 'Two black SUVs behind you, gaining.') + ' GABRIEL at the wheel. WILLOW is hanging on to the roll bar with one hand and to you with the other. The floor’s full of PEBBLES. There’s a CROSSBOW in the back, because it’s that kind of Jeep.', exits: {} });
thing('pebbles', 'pebbles|pebble|gravel|stones', 'the pebbles', (G) => (G.f.pebcold ? 'They’re burning cold. Your fingers are sticking to them.' : 'River gravel, rolling round your boots. They came down off a glacier, once.'), { at: 'jeep', hid: (G) => !!G.f.iced, nature: 'They came down off a glacier, a long time ago. They haven’t forgotten.', enchant: { cold: (G) => { if (G.f.pebcold) return say(G, 'Any colder and they’d crack. THROW them.'); G.f.pebcold = 1; pts(G, 'pebcold', 4); say(G, 'Frost jumps from stone to stone. You scoop up a double handful, and swear, and hold on.'); } }, on: { take: (G) => say(G, 'You’ve got a handful. They’re only pebbles. For now.'), use(G) {
    if (!G.f.pebcold) return say(G, 'You throw a handful of gravel at a two-ton truck. It isn’t impressed.'); G.f.iced = 1; pts(G, 'iced', 4); snd(G, 'glass');
    say(G, 'They hit the road and burst, and the road goes white. The first SUV finds itself on a skating rink on a bend. It turns round twice, with dignity, and sits down in a creek.'); emit(G, 'room'); } } });
thing('crossbow', 'crossbow|bow|bolt', 'the crossbow', 'A hunting crossbow and one bolt with a blunt steel head.', { at: 'jeep', nature: 'It’s all held breath, a crossbow. It only wants to let go, once, hard.', on: { use: (G) => say(G, 'You could just fire it. It’d go through a windshield, and then through whoever was behind it. You take your finger off the trigger. There’s got to be another way to do this.') }, enchant: { force: (G) => {
    if (!G.f.iced) return say(G, 'There are two of them and one bolt. Slow them down first: the PEBBLES!'); calm(G); pts(G, 'bolt', 5); snd(G, 'zap'); energy(G, 6);
    say(G, 'Willow puts her hand over yours on the stock. You breathe out. You aim at the grille.\n\nThe bolt goes in like a nail into a cake. There’s a thump you feel in the seat, every light on the SUV goes off, and the hood opens as if it wanted to tell you something. It rolls to a stop. Two men get out and look at it.'); sp(G, 'WILLOW', 'Nobody hurt?'); say(G, '“Nobody hurt.” She lets out her breath.');
    say(G, 'Gabriel turns down a track you can’t see. Twenty minutes later there’s a farm.'); mv(G, 'gabriel', 'farm'); mv(G, 'willow', 'farm'); go(G, 'farm'); return checkpoint(G);
} } });
room('farm', { name: 'Jack’s Farm', pic: 'farm', desc: 'A barn, a yard light, dogs who’ve been told not to bark. JACK is eighty and hasn’t bothered to put a coat on. There’s a dark green VAN: EVERGREEN LANDSCAPING, WE LEAF YOU SMILING.', exits: { e: [(G) => { if (!has(G, 'binoculars')) return sp(G, 'JACK', 'Hold your horses. I’ve got something for you.'); mv(G, 'gabriel', 'ridge'); mv(G, 'willow', 'ridge'); go(G, 'ridge'); }, 'the van'] } });
thing('jack', 'jack|old man|farmer', 'Jack', '“Just Jack.” There’s a rowan twig pinned inside his collar.', { at: 'farm', person: 1, on: { talk(G) { if (has(G, 'binoculars')) return sp(G, 'JACK', 'Get on, then. Go on. You’re letting the dark in.'); give(G, 'binoculars'); pts(G, 'binoculars', 2); snd(G, 'take'); sp(G, 'JACK', 'They took three folk in Portland yesterday. Sweeping the whole coast. They’ll have the passes shut. Take these. See them before they see you.'); say(G, 'A pair of BINOCULARS, older than you are. He leans in at the window.'); sp(G, 'JACK', 'Is it true, then? The two of you?'); say(G, 'Willow holds up your hand with hers round it. He nods for some time.'); } } });
thing('binoculars', 'binoculars|field glasses|glasses', 'Jack’s binoculars', 'U.S. NAVY 1943.', { on: { use(G) {
    if (G.room !== 'ridge') return say(G, 'Nothing to see from here but manure.'); if (G.f.block) return say(G, 'Still there. One of them’s got a thermos.');
    G.f.block = 1; pts(G, 'block', 3); say(G, 'Two miles down, at the mouth of the pass: three trucks across the road, floodlights, and a man walking up and down with a thing like a metal detector, only he’s pointing it at drivers.'); sp(G, 'GABRIEL', 'That’s every road. It’s snowed in north. We could walk. In June.'); say(G, 'You look at the road, and at the ridge, and at the sky, which is empty. You look at the FLOOR MATS.'); emit(G, 'room');
} } });
room('ridge', { name: 'Lay-by Above the Pass', pic: 'ridge', acts: ['fly'], desc: (G) => 'Snow on the high ground, stars over it. The van ticks as it cools. ' + (G.f.block ? 'Below, the roadblock. In the van: rubber FLOOR MATS, STRAPS for tying down lawnmowers, a hooked KNIFE.' : 'The road goes on down round the bend, and you can’t see past it.'), exits: { e: [(G) => (G.f.flymat ? takeoff(G) : G.f.block ? captured(G, 'You drive down and try to look like landscapers. “Bit late for hedges,” says the man with the detector.') : say(G, 'Round a blind bend, tonight? Have a look first.')), 'the pass', ['road', 'roadblock']] }, on: { fly: (G) => (G.f.flymat ? takeoff(G) : say(G, 'You look at the sky. The sky’s waiting for you to make a suggestion.')) } });
thing('mats', 'floor mats|mats|mat|floor mat', 'the floor mats', (G) => 'Heavy black rubber, three of them. ' + (G.f.cut ? 'You’ve cut handholds in them. ' : '') + (G.f.straps ? 'Lashed edge to edge with straps, and a loop for every wrist.' : 'WE LEAF YOU SMILING, it says.'), { at: 'ridge', hid: (G) => !G.f.block, nature: 'All its life it’s been keeping people’s feet off the ground.', on: {
    use: (G) => (G.f.flymat ? takeoff(G) : !G.f.cut ? cutMats(G) : say(G, 'Handholds. Good. Now something to tie you on with.')), take: (G) => cutMats(G),
    with: (G, a) => (a === 'straps' ? strapMats(G) : a === 'knife' ? cutMats(G) : false),
}, enchant: { lightness: { cost: 3, do(G) {
    if (!G.f.cut || !G.f.straps) return say(G, `The mats get up off the snow by themselves, like a dog that has heard the word “walk”. They’re very willing. They’re also very slippery, and there’s ${G.f.cut ? 'nothing tying you on' : 'nothing to hold on to'}. You let them down again.`);
    if (G.f.flymat) return say(G, 'They’re already straining at the leash.'); G.f.flymat = 1; pts(G, 'flymat', 6); snd(G, 'enchant'); say(G, 'You don’t tell it to fly. You just agree with it, wholeheartedly, about the ground. It rises to the height of your knee and hangs there humming.'); sp(G, 'GABRIEL', 'No. No. I have a DOCTORATE.'); emit(G, 'room');
} } } });
thing('straps', 'straps|strap', 'the straps', 'Ratchet straps. Good for half a ton of lawnmower.', { at: 'ridge', hid: (G) => !G.f.block, on: { use: (G) => strapMats(G), take: (G) => strapMats(G) } });
thing('knife', 'knife|hooked knife', 'the hooked knife', 'For turf.', { at: 'ridge', hid: (G) => !G.f.block, on: { use: (G) => cutMats(G), take: (G) => cutMats(G) } });
function cutMats(G) { if (G.f.cut) return say(G, 'You’ve cut enough holes in it.'); G.f.cut = 1; pts(G, 'cut', 2); say(G, 'You cut handholds down both edges. You’ve been a teacher for sixteen years, and it’s a comfort to be doing crafts.'); return true; }
function strapMats(G) { if (!G.f.cut) return say(G, 'There’s nothing to thread them through yet. Cut some handholds.'); if (G.f.straps) return say(G, 'They’re on. They’re tight. Willow checked. Then she checked again.'); G.f.straps = 1; pts(G, 'straps', 2); say(G, 'Through the handholds, round, and ratcheted down: three mats in a row, and a wrist loop for each of you.'); return true; }
function takeoff(G) { snd(G, 'fly'); pts(G, 'takeoff', 3); gone(G, 'binoculars'); say(G, 'You kneel, like people about to pray, and it goes UP.'); mv(G, 'gabriel', 'sky'); mv(G, 'willow', 'sky'); return go(G, 'sky'); }
room('sky', { name: 'Nine Thousand Feet, More or Less', pic: 'sky', desc: 'Moonlight on snow, forty miles of it. The roadblock is a little box of lights. A man down there has a thermos in one hand and is looking up, and he’s never going to tell anyone. GABRIEL has his eyes shut. WILLOW has her head back and her mouth open, and six months are blowing off her like dust.', exits: { e: [(G) => { pts(G, 'ch15', 3); say(G, 'The far side of the mountains. A valley with one light in it. You come down in somebody’s vegetable garden, in the dark, through the beans.'); begin(G, 16); }, 'east over the ridge', ['ridge', 'over']], w: [(G) => say(G, 'You look back once. There’s nothing there you need.'), 'back'] } });

/* ================= CHAPTER 16 ================= */
chapter(16, {
    title: 'Aftermath',
    start(G) { mv(G, 'gabriel', 'commons'); mv(G, 'willow', 'commons'); say(G, 'Cascade was a ski lodge once. It’s got thirty residents, a vegetable garden (it’ll recover), and the best wards you’ve ever walked into. You sleep for two days.'); go(G, 'commons'); },
    gabriel: (G) => sp(G, 'GABRIEL', 'I’ve put your name down to speak to the council. Don’t look at me like that. You’re a teacher. Teach.'),
    willow: (G) => { if (G.room === 'council') return false; return sp(G, 'WILLOW', G.f.towns ? 'You’ve got your lesson-plan face on.' : 'There’s a chapel. I saw you see it. Go on. I’ll save you some soup.'); },
    steps: [
        [(G) => G.room === 'commons' && !G.f.elaine, 'Thank your host.', 'talk to elaine'],
        [(G) => G.room === 'commons' && !G.f.zoe, 'That’s the person who’ll be teaching you.', 'talk to zoe'],
        [(G) => G.room === 'commons' && !G.f.towns, 'There’s a chapel. You’ve been not going into it.', 'go chapel'],
        [(G) => G.room === 'chapel' && !G.f.towns, 'He’s seen you.', 'talk to reverend'],
        [(G) => G.room === 'chapel', 'The council’s waiting.', 'go commons'],
        [(G) => G.room === 'commons', 'Seven people and a long table. You’ve faced sophomores.', 'go council'],
        [(G) => G.room === 'council' && !G.f.demo, 'Show them what the pendants do.', 'use pendants'],
        [() => true, 'Now tell them what you want.', 'talk to council'],
    ],
});
room('commons', { name: 'Cascade, the Common Room', pic: 'cascade', desc: 'A stone hearth you could park in. Children, cats, a chess game nobody’s touching that’s nevertheless in progress. ELAINE MERCER has a tray. ZOE CHEN is upside down on the wall bars. GABRIEL is asleep in a chair with his glasses on.', exits: { n: [(G) => (G.f.elaine && G.f.zoe && G.f.towns ? (mv(G, 'willow', 'council'), go(G, 'council')) : say(G, `They’re not ready for you yet. ${!G.f.elaine || !G.f.zoe ? 'And you haven’t met everyone here.' : 'And neither are you. You keep looking at the chapel door.'}`)), 'the council room', ['council']], e: ['chapel', 'the chapel'] } });
thing('elaine', 'elaine|elaine mercer|mercer', 'Elaine Mercer', 'Sixty, gray suit, garden boots. She runs this place, and it shows in the way the cats get out of her way.', { at: 'commons', person: 1, on: { talk: (G) => (G.f.elaine ? sp(G, 'ELAINE', 'Eat something. Then talk to the council. In that order.') : talk(G, 'ea1')) } });
thing('zoe', 'zoe|zoe chen|chen', 'Zoe', 'Mid-twenties, buzz cut. Things float when she isn’t concentrating.', { at: 'commons', person: 1, on: { talk: (G) => { if (G.ch === 17) return sp(G, 'ZOE', 'Boat’s on the slip. Two a.m. tide. Whenever you’ve got that thing pointing.'); return G.f.zoe ? sp(G, 'ZOE', 'Tomorrow. Six a.m. Bring the witch.') : talk(G, 'zo1'); } } });
nodes({
    ea1: { do: (G) => { G.f.elaine = 1; pts(G, 'elaine', 2); }, say: ['ELAINE: Mr. Walker. You landed in my beans.'], opts: [['I’m so sorry about the beans.', 'ea2'], ['Is there any news of Iris? Marcus? Leila?', 'ea3', (G) => trust(G)]] },
    ea2: { say: ['ELAINE: They’re beans. We’ve had worse in them.'], end: (G) => talk(G, 'ea3') },
    ea3: { say: ['ELAINE: Your friends from the Lighthouse. They were taken that night, all three. They haven’t been moved. It’s the only good thing I can tell you about it.', 'You’ve been hoping so hard that they’d got away that it takes you a moment to put it down.'] },
    zo1: { do: (G) => { G.f.zoe = 1; pts(G, 'zoe', 2); }, say: ['ZOE: You’re the flying carpet guy! That was AWESOME. That was so dangerous. Never do it again. Can you do it again?'], opts: [['Willow did most of it.', 'zo2', (G) => trust(G)], ['It was a floor mat.', 'zo2']] },
    zo2: { say: ['ZOE: I do control. Everybody comes here thinking it’s about power. It’s about not breaking the plates.'] },
    rt1: { say: ['REVEREND TOWNSEND: You’ve got the look of a man wondering if the roof will come in.'], opts: [['I was raised to think that people like me were damned.', 'rt2'], ['Can you be both? What you are, and this?', 'rt2']] },
    rt2: { say: ['REVEREND TOWNSEND: I’ve been an Episcopal priest for forty years, and I’ve been able to hear stones for fifty. For the first ten of them I prayed for it to be taken away. Then one day I was fixing a wall for a widow, and the stones told me how they went, and it’s still standing. After that I prayed about other things.', 'He moves a hymn book along, so that you can sit down.', 'REVEREND TOWNSEND: You put your neighbor before yourself, across three thousand miles. Which part of that did you think He’d mind?'], opts: [['I think I stopped praying when Sarah died. I think I just kept going to church.', 'rt3', (G) => { trust(G); G.f.faith = 1; }], ['(Sit with him a while)', 'rt3', (G) => { G.f.faith = 1; }]] },
    rt3: { say: ['Nobody says anything for a bit. The sun comes round, and gets as far as your hands.', 'REVEREND TOWNSEND: Start with thank you. It’s short. You can work up to the rest.'], end: (G) => { G.f.towns = 1; pts(G, 'towns', 4); snd(G, 'harmony'); } },
});
room('chapel', { name: 'Cascade, the Chapel', pic: 'chapel', desc: 'Eight pews, a plain cross, a window with mountains in it. The stones of the wall fit together without mortar, better than stones do. An old REVEREND is dusting hymn books.', exits: { w: ['commons', 'the common room', ['commons']] }, on: { pray: (G) => say(G, G.f.towns ? 'Thank you, you say. It’s short. You mean it all the way to the end.' : 'You kneel, and find you’ve got a lump in your throat where the words go.') } });
thing('townsend', 'reverend|townsend|reverend townsend|priest', 'Reverend Townsend', 'Seventy, broad as a door, with a dog collar and a mason’s hands.', { at: 'chapel', person: 1, on: { talk: (G) => (G.f.towns ? sp(G, 'REVEREND TOWNSEND', 'The door sticks. Push. It’s only a metaphor on Sundays.') : talk(G, 'rt1')) } });
room('council', { name: 'Cascade, the Council', pic: 'table', desc: (G) => 'A long table. The seven of the COUNCIL are behind it, with papers. Elaine, a doctor, an ex-soldier, Reverend Townsend, an old Frenchwoman who’s already nodding, two more. WILLOW stands next to you. ' + (G.f.demo ? 'The violet light is still fading on their faces.' : 'The PENDANTS hang round your necks. The papers say RISK ASSESSMENT.'), exits: { s: [(G) => say(G, 'You could go and hide in the kitchen. You’ve thought about it.'), 'the common room'] }, enter: (G) => { mv(G, 'pendants', 'inv'); } });
W.things.pendants.on.use = (G) => {
    if (G.room === 'council' && !G.f.demo) { G.f.demo = 1; pts(G, 'demo', 5); fx(G, 'gold'); snd(G, 'thread'); say(G, 'Willow takes hers off and gives it to the soldier, and he walks out with it, down the hall, across the yard, and up the hill till he’s a dot in the snow. You hold yours up. Violet.\n\n“Is anyone there?” says the soldier’s voice, out of the silver in your hand, not very steadily.\n\n“Yes,” you say. “We hear you.”\n\nNobody at the table writes anything down.'); emit(G, 'room'); return true; }
    return G.f.t3 ? say(G, 'Thump, thump. Hers.') : false;
};
thing('councilp', 'council|table|seven', 'the council', 'Seven people who’ve spent fifteen years being careful, and are alive because of it.', { at: 'council', person: 1, on: { talk: (G) => (G.f.demo ? talk(G, 'co1') : sp(G, 'ELAINE', 'We’ve read about it, Mr. Walker. We’d like to see it.')) } });
nodes({
    co1: { say: ['ELAINE: Very well. We’re impressed. What do you want us to DO?', 'You think about a woman of twenty-five texting into the dark, for months, with nobody there.'], opts: [
        ['Stop hiding. Build something that can answer when people call.', 'co2', (G) => { trust(G); G.f.answer = 1; }],
        ['First, we go back to the Lighthouse and get our friends.', 'co2b', (G) => { trust(G); G.f.friends = 1; }]] },
    co2b: { say: ['ELAINE: And after that?', '“After that we stop hiding, and build something that can answer when people call.”'], end: (G) => talk(G, 'co2') },
    co2: { say: ['There’s a silence. The soldier says that it’s how people get killed. The old Frenchwoman says, so is the other thing, James, only slower.', 'REVEREND TOWNSEND: All in favor of picking up the phone?', 'Six hands. Then, after a while, James’s.'], end: (G) => { pts(G, 'ch16', 4); begin(G, 17); } },
});

/* ================= CHAPTER 17 ================= */
// The second Lighthouse mission: a small maze, a clock, and a compass that says warmer or colder.
const MAZE = { m0: [0, 0], m1: [1, 0], m2: [2, 0], m3: [0, 1], m4: [1, 1], m5: [2, 1], m6: [0, 2], m7: [1, 2], m8: [2, 2] };
const LINKS = { m0: { e: 'm1', s: 'm3' }, m1: { w: 'm0', s: 'm4' }, m2: { s: 'm5' }, m3: { n: 'm0' }, m4: { n: 'm1', e: 'm5', s: 'm7' }, m5: { w: 'm4', n: 'm2' }, m6: { e: 'm7' }, m7: { n: 'm4', w: 'm6', e: 'm8' }, m8: { w: 'm7' } };
const TARGET = { iris: 'm2', leila: 'm6', marcus: 'm8' };
const MNAME = { m0: 'Sub-level Four, Service Stair', m1: 'Pipe Gallery', m2: 'Quiet Room', m3: 'Pump Room', m4: 'Crossways', m5: 'Records', m6: 'Bright Room', m7: 'Long Gallery', m8: 'Cell E-19' };
const MDESC = {
    m0: 'Bare bulbs, wet concrete, a stair back up to the sea door. It smells of salt. This is the part with no gift shop.', m1: 'Pipes as thick as your body, ticking.', m2: (G) => (G.f.gotIris ? 'Foam on every wall, and nobody in it.' : 'Gray foam on the walls, the floor, the ceiling. No sound at all. In the middle of it is IRIS, in a chair, with her hands over her ears. It’s the only room in the building where nobody can feel anything. For her it’s like being buried.'), m3: 'A dead end full of machinery, thudding.', m4: 'Corridors go off three ways. Someone’s left a mop.', m5: 'Filing cabinets to the ceiling. Every drawer’s a person.',
    m6: (G) => (G.f.gotLeila ? 'A dark room. Quite an ordinary dark.' : `Floodlights in the ceiling, the walls, the floor. ${G.f.lightsOff ? 'All out.' : 'There’s no shadow anywhere in it, not under the chair, not under your own feet. LEILA is lying in the middle with her arm over her eyes. A steel door between you, a thick glass panel, and a fuse BOX on your side.'}`),
    m7: 'It goes on and on. Your footsteps come back to you a little late.', m8: (G) => 'An empty cell, door open, bed made. MARCUS isn’t here.' + (G.f.fox ? '' : ' There’s something on the WALL.'),
};
chapter(17, {
    title: 'The Signal',
    start(G) { mv(G, 'gabriel', 'cworks'); mv(G, 'willow', 'cworks'); mv(G, 'zoe', 'cworks'); mv(G, 'rescomp', 'cworks'); give(G, 'scarf', 'marcuswatch', 'notebook'); G.f.demo = 1; learn(G, 'harmony', 'light'); say(G, 'Two weeks. Zoe teaches you not to break the plates. You break some plates. And in the evenings, with Gabriel, you build a thing to find three people with.'); go(G, 'cworks'); },
    gabriel: (G) => sp(G, 'GABRIEL', G.f.cal === 3 ? 'It works. I don’t altogether know why it works. Go!' : 'It knows how to point. It doesn’t know at WHAT. Give it something of theirs. One at a time.'),
    willow: (G) => (G.room in MAZE ? sp(G, 'WILLOW', compassText(G)) : false),
    iris: (G) => (G.room === 'm2' && !G.f.gotIris ? freeIris(G) : sp(G, 'IRIS', 'You came BACK.')),
    leila: (G) => (G.room === 'm6' && !G.f.gotLeila ? say(G, 'She can’t hear you through the glass. She lifts one hand and points at the lights.') : sp(G, 'LEILA', 'I owe you a minute.')),
    timers: { maint(G, n) {
        const l = { 20: '“Maintenance cycle: twenty minutes remaining,” says the pleasant recorded voice.', 10: '“Ten minutes remaining.” Somewhere a fan starts up.', 5: '“Five minutes.” Zoe, in the pendant: “Guys? GUYS.”', 2: 'The cameras begin to lift their heads.' };
        if (l[n]) say(G, l[n], 'warn'); if (n <= 0) captured(G, 'The wards come back on all at once, like a held breath let go, and you’re on the wrong side of them.');
    } },
    steps: [
        [(G) => G.room === 'cworks' && !G.f.cBlue, 'Iris’s scarf. It still smells of woodsmoke.', 'use scarf on compass'],
        [(G) => G.room === 'cworks' && !G.f.cAmber, 'Marcus left his watch on Sophia’s bench.', 'use old watch on compass'],
        [(G) => G.room === 'cworks' && !G.f.cSilver, 'Leila’s notebook. It’s mostly drawings of the dark.', 'use notebook on compass'],
        [(G) => G.room === 'cworks', 'Zoe’s got the boat.', 'go boat'],
        [(G) => G.room === 'trawler', 'The sea door.', 'go sea door'],
        [(G) => G.room === 'm2' && !G.f.gotIris, 'She can’t feel us in there. Go and take her hand.', 'talk to iris'],
        [(G) => G.room === 'm6' && !G.f.lightsOff, 'She needs a shadow. Any shadow. Kill those lights.', 'use fuse box'],
        [(G) => G.room === 'm8' && !G.f.fox, 'Look at the wall.', 'examine wall'],
        [(G) => G.room in MAZE, (G) => compassText(G), (G) => 'go ' + ({ n: 'north', s: 'south', e: 'east', w: 'west' }[mazeStep(G)] ?? 'sea door')],
        [() => true, 'Go home.', 'go home'],
    ],
});
const goal = (G) => (!G.f.gotIris ? TARGET.iris : !G.f.gotLeila ? TARGET.leila : !G.f.fox ? TARGET.marcus : 'm0');
function mazeStep(G) {                       // first step of the shortest way to what is left
    const to = goal(G); if (G.room === to) return null;
    const from = { [G.room]: null }, q = [G.room];
    while (q.length) { const r = q.shift(); for (const [d, t] of Object.entries(LINKS[r])) if (!(t in from)) { from[t] = [r, d]; if (t === to) { let k = t, dd = d; while (from[k][0] !== G.room) { k = from[k][0]; dd = from[k][1]; } return dd; } q.push(t); } }
    return null;
}
function compassText(G) {
    if (!(G.room in MAZE)) return 'Blue leans west, and so does silver. Amber can’t make up its mind.';
    const [x, y] = MAZE[G.room], out = [];
    const rd = (who, name, gem) => { const [tx, ty] = MAZE[TARGET[who]]; const dir = [ty < y ? 'north' : ty > y ? 'south' : '', tx > x ? 'east' : tx < x ? 'west' : ''].filter(Boolean).join('-'); out.push(dir ? `${gem} leans ${dir}` : `${gem} is blazing`); };
    if (!G.f.gotIris) rd('iris', 'Iris', 'Blue'); if (!G.f.gotLeila) rd('leila', 'Leila', 'Silver'); if (!G.f.fox) rd('marcus', 'Marcus', 'Amber, faint,');
    return out.length ? out.join('. ') + '.' : 'All quiet. North and west, to the stair. Let’s go home.';
}
room('cworks', { name: 'Cascade, Gabriel’s New Workshop', pic: 'workshop', desc: (G) => 'It took him a week to make it look exactly like the old one. On the bench is the RESONANCE COMPASS: brass, three glass needles, ' + (G.f.cal ? ['', 'one', 'two', 'all three'][G.f.cal] + ' lit.' : 'all dark.') + ' ZOE is packing. WILLOW has your coat. You’ve brought what you could find: Iris’s SCARF, Marcus’s OLD WATCH, Leila’s NOTEBOOK.', exits: { w: [(G) => { if ((G.f.cal ?? 0) < 3) return sp(G, 'GABRIEL', 'Not until all three needles are lit! Do you want to wander about down there?'); give(G, 'rescomp'); gone(G, 'zoe'); mv(G, 'willow', 'trawler'); G.energy = 10; pts(G, 'compass17', 3); go(G, 'trawler'); }, 'the boat', ['harbor']] } });
thing('rescomp', 'resonance compass|compass|brass compass', 'the Resonance Compass', (G) => (G.f.cal === 3 ? compassText(G) : 'Brass, with three glass needles, each on its own pivot. It’d like to be introduced to someone.'), { on: { with: (G, a) => calibrate(G, a), use: (G) => say(G, G.f.cal === 3 ? compassText(G) : 'The needles swing about. They don’t know anybody.') }, nature: 'It’s for finding people. It has to know them first.', enchant: { connection: (G) => say(G, 'It’s willing. But connection to whom? It needs something of theirs.') } });
const token17 = (id, names, short, desc) => thing(id, names, short, desc, { on: { use: (G, a, b) => (b === 'rescomp' || !b ? calibrate(G, id) : false), give: (G) => calibrate(G, id) } });
token17('scarf', 'scarf|iriss scarf|blue scarf', 'Iris’s scarf', 'Blue wool. Woodsmoke, and a bit of worry.');
token17('marcuswatch', 'old watch|marcuss watch|pocket watch', 'Marcus’s old watch', 'A pocket watch with a fox on the lid. It runs eleven minutes fast, on purpose, he said.');
token17('notebook', 'notebook|leilas notebook', 'Leila’s notebook', 'Page after page of careful black.');
function calibrate(G, a) {
    if (G.room !== 'cworks') return false;
    const m = { scarf: ['cBlue', 'The first needle shivers and fills with BLUE, from the point down. It swings west and stays there.'], marcuswatch: ['cAmber', 'AMBER, in the second needle. It swings west, and wavers, and swings back, like a dog that has lost the scent. Nobody says anything.'], notebook: ['cSilver', 'The third needle doesn’t light. It goes dark, darker than glass can be, with a SILVER edge. It points west.'] }[a];
    if (!m) return false; if (G.f[m[0]]) return say(G, 'It’s been introduced.');
    G.f[m[0]] = 1; G.f.cal = (G.f.cal ?? 0) + 1; pts(G, m[0], 2); snd(G, 'enchant'); fx(G, 'glow'); say(G, m[1]); if (G.f.cal === 3) { sp(G, 'ZOE', 'Tide’s at two. Who gets seasick?'); } emit(G, 'room'); return true;
}
room('trawler', { name: 'Fishing Boat, 0200', pic: 'trawler', desc: 'No lights. Zoe at the wheel, Hector at the nets, the swell coming in long and black. Over you there’s the cliff, and the light going round. At its foot is a steel SEA DOOR, for things they didn’t want seen on the road. For half an hour every second Tuesday, the wards go down for cleaning. It’s Tuesday. WILLOW takes your hand.', exits: { in: [(G) => { pts(G, 'seadoor', 2); for (const p of ['scarf', 'marcuswatch', 'notebook']) gone(G, p); mv(G, 'willow', 'inv'); mv(G, 'iris', 'm2'); mv(G, 'leila', 'm6'); say(G, '“Maintenance cycle,” says the pleasant recorded voice. “Thirty minutes remaining.”', 'warn'); go(G, 'm0'); clock(G, 'maint', 30); checkpoint(G); }, 'the sea door', ['door']] } });
for (const id in MAZE) room(id, {
    name: MNAME[id], pic: { m2: 'quiet', m6: 'bright', m8: 'cell', m5: 'records' }[id] ?? 'tunnel',
    desc: (G) => { const d = MDESC[id]; return (typeof d === 'function' ? d(G) : d) + ` The COMPASS reads: ${compassText(G)}`; },
    exits: (G) => ({ ...Object.fromEntries(Object.entries(LINKS[id]).map(([d, t]) => [d, [t, { n: 'north', s: 'south', e: 'east', w: 'west' }[d]]])), ...(id === 'm0' ? { out: [leave17, 'the sea door', ['door', 'boat', 'stair']] } : {}) }),
    enter: (G) => { if (G.f.gotIris) mv(G, 'iris', id); if (G.f.gotLeila) mv(G, 'leila', id); },
});
function freeIris(G) {
    G.f.gotIris = 1; pts(G, 'gotIris', 5); snd(G, 'harmony'); fx(G, 'gold');
    say(G, 'You go in on your knees and take her hands away from her ears, and hold them. For a second she doesn’t know what you are. Then everything you feel goes into her all at once, and it’s mostly relief, and a certain amount of fright.'); sp(G, 'IRIS', 'You’re so LOUD.'); say(G, 'She holds on to you, and cries.'); sp(G, 'IRIS', 'You’re so wonderfully loud.'); emit(G, 'room'); return true;
}
thing('fuse', 'fuse box|box|fuses|lights|floodlights', 'the fuse box', 'A big gray one with a lever. MAINTENANCE ONLY. Well, it’s Tuesday.', { at: 'm6', hid: (G) => !!G.f.gotLeila, on: { use(G) {
    G.f.lightsOff = 1; G.f.gotLeila = 1; pts(G, 'gotLeila', 6); snd(G, 'click'); say(G, 'You haul the lever down. The lights go out one bank at a time, and for the first time in a month there’s some dark in that room. It’s only there for a second before there’s nobody in it.\n\nSomeone behind you sighs. LEILA steps out of your own shadow and puts her forehead against your back.'); sp(G, 'LEILA', 'It missed me.'); emit(G, 'room'); return true;
} } });
thing('foxwall', 'wall|drawing|fox', 'the wall', 'A fox', { at: 'm8', on: { x(G) {
    if (G.f.fox) return say(G, 'The fox looks west. Then it isn’t looking anywhere. It’s only ink.'); G.f.fox = 1; pts(G, 'fox', 5); snd(G, 'enchant');
    say(G, 'There’s a fox on the wall, no bigger than your hand. It isn’t painted. It’s the one from his arm. When it sees you it gets up, turns round twice, and trots along the plaster to the corner, and there it’s scratched some words with one claw.\n\nMOVED ME. VAULT. DON’T COME YET. BRING MORE PEOPLE.\n\nWillow puts her pendant to the wall. The fox sniffs at it, and steps in.'); sp(G, 'WILLOW', 'He’s alive. He’s ALIVE. We’ll get him.'); say(G, 'Not tonight. You’re going to have to be able to stand that.'); emit(G, 'room');
}, use: (G) => W.things.foxwall.on.x(G) } });
function leave17(G) {
    if (!G.f.gotIris || !G.f.gotLeila) return say(G, 'Not without them.');
    if (!G.f.fox) return say(G, 'Amber’s still flickering. Marcus. You can’t go until you know.');
    calm(G); snd(G, 'surge'); pts(G, 'ch17', 5);
    say(G, 'You come out of the sea door with six minutes in hand, or two, or none, and it doesn’t matter, because there’s a storm coming in and the storm is Zoe’s. Rain like nails. A searchlight looks for you and finds weather. Hector laughs out loud, once.\n\nIris sleeps with her head in Willow’s lap and her hand round your ankle. Leila sits at the stern, in the dark, being welcomed home.\n\nThe light goes round behind you. You’ll be back. You think it knows.');
    return begin(G, 18);
}

/* ================= CHAPTER 18 ================= */
chapter(18, {
    title: 'The Next Call',
    start(G) { gone(G, 'rescomp', 'iris', 'leila', 'pendants'); mv(G, 'gabriel', 'commsroom'); mv(G, 'willow', 'commsroom'); mv(G, 'newphone', 'commsroom'); learn(G, 'connection', 'harmony', 'protection', 'passage'); say(G, 'Six weeks later. Snow on the beans. The common room has a wall of clocks now, and a rota.'); go(G, 'commsroom'); },
    gabriel: (G) => sp(G, 'GABRIEL', !G.f.voss18 ? 'I suppose you’d better hear it from me. Read that.' : ['It has to hear them, first. Before anything else.', 'It’s heard them. Now they have to be able to understand each other. Tuned.', 'And then they have to be safe while they’re talking. She’ll be listening.', 'And last, a way out. Hearing isn’t enough. Somewhere to GO.', 'It’s done. It’s the best thing I’ve ever had a hand in. Go on.'][G.f.layers ?? 0]),
    willow: (G) => sp(G, 'WILLOW', (G.f.layers ?? 0) === 4 ? 'What if nobody calls?' : 'Ready when you are. I’ve got your hand.'),
    on: { answer: (G) => ((G.f.layers ?? 0) === 4 ? talk(G, 'z1') : false) },
    steps: [
        [(G) => !G.f.voss18, 'Gabriel has a letter, and he doesn’t like it.', 'read letter'],
        [(G) => G.energy < 2, 'You’re running dry. Take my hand. FOCUS.', 'focus'],
        [(G) => (G.f.layers ?? 0) === 0, 'First it’s got to find them. The same thing you did, by accident, in a church parking lot.', 'enchant smartphone with connection'],
        [(G) => G.f.layers === 1, 'Now so that they can understand each other. In tune.', 'enchant smartphone with harmony'],
        [(G) => G.f.layers === 2, 'So nobody can listen in. Keep them safe.', 'enchant smartphone with protection'],
        [(G) => G.f.layers === 3, 'And a door, for when they need to run.', 'enchant smartphone with passage'],
        [(G) => !G.f.map18, 'Look at the map. LOOK at it.', 'examine world map'],
        [() => true, 'Thomas. The phone.', 'answer smartphone'],
    ],
});
const LAYERS = [
    ['connection', 'A phone wants to reach somebody. That’s easy. You think of a man in an empty kitchen, and all the other kitchens. The black glass clears, and there’s gold deep down in it.'],
    ['harmony', 'You find the note, and Willow finds it an octave up. Whoever they are, whatever they’ve been told they are, whatever language they pray in: it’ll come through.'],
    ['protection', 'No. Not them. Not on our watch. Blue, all round the edge, like a hand cupped round a match.'],
    ['passage', 'An old oak step, with a dip in the middle. Somebody’s kitchen, rain, a light on. If you’re in trouble, this way. This way. Come in.'],
];
room('commsroom', { name: 'Cascade, the Listening Room', pic: 'comms', desc: (G) => 'It used to be the ski-hire. There’s a big WORLD MAP on the wall, ' + (G.f.layers === 4 ? 'and it’s full of lights.' : 'dark.') + ' On the bench, on a folded cloth: a matte black SMARTPHONE. ' + (G.f.voss18 ? '' : 'GABRIEL is holding a LETTER by one corner. ') + 'WILLOW is on the windowsill with JUNIPER, who has walked here from Portland, and isn’t discussing it.', exits: {} });
thing('juniper', 'juniper|cat', 'Juniper', 'Gray, thin, enormously pleased with herself. Four hundred miles. Nobody told her where.', { at: 'commsroom', on: { use: (G) => say(G, 'You’re permitted to scratch her under the chin.'), talk: (G) => say(G, 'She looks at you as if you’d been late.') } });
thing('letter', 'letter|report', 'the letter', 'From someone still inside', { at: 'commsroom', hid: (G) => !!G.f.voss18, on: { x(G) {
    G.f.voss18 = 1; pts(G, 'voss18', 2); say(G, 'It’s from a friend who’s still inside.\n\nVoss hasn’t been fired. She’s been PROMOTED. Grimoire’s been closed, with regrets, and the next day something called the Consortium for Paranormal Research and Application opened in nine countries. She’s got a budget now. She’s got a new program. PROJECT CATALYST: to bring on a “Resonant Cascade”. To wake up everybody who’s asleep, all at once, and be standing there with a net.\n\nPairs are lighting up all over the world, says the letter. They don’t know what’s happening to them. She’s going to get to them first.');
    sp(G, 'GABRIEL', 'So.'); sp(G, 'WILLOW', 'So we’d better be quick.'); say(G, 'She rolls up her sleeves.'); emit(G, 'room');
}, use: (G) => W.things.letter.on.x(G), take: (G) => W.things.letter.on.x(G) } });
const layer = (id) => ({ cost: 2, do(G) {
    const n = G.f.layers ?? 0; if (!G.f.voss18) return say(G, 'It’s ready, and so are you. But Gabriel’s got a face like a wet week. What’s in that LETTER?');
    const k = LAYERS.findIndex((l) => l[0] === id);
    if (k < n) return say(G, 'It’s got that already.');
    if (k > n) return say(G, 'It takes, for a moment, and slides off. There’s nothing under it to hold it up. ' + ['It hasn’t heard anybody yet.', 'They can hear each other, but it’s only noise.', 'They’re talking. Anyone could be listening.'][n]);
    G.f.layers = n + 1; pts(G, 'layer' + n, 4); fx(G, 'gold'); say(G, LAYERS[k][1]);
    if (n === 3) { trust(G); say(G, 'The four of them settle, one inside another like the rings of a tree, and close.\n\nBehind you something goes tick. Then tick, tick. The MAP.'); emit(G, 'room'); }
} });
thing('newphone', 'smartphone|phone|black phone|black smartphone', 'the matte black smartphone', (G) => ['Matte black. No maker’s name. It’s waiting to be told what it’s for.', 'There’s gold in it, a long way down.', 'It hums, just under hearing. In tune.', 'A line of blue runs round the edge.', 'It hasn’t got a battery, or a charger, or a service plan. It’s glowing.'][G.f.layers ?? 0], {
    nature: 'It’s a phone. You know what a phone is for. You’ve known it longer than anybody.', fizz: (G, i) => `You think about ${i}. The black glass thinks about it too, and gives it back. Hear them; understand them; keep them safe; bring them home. That’s all it’s for.`,
    enchant: { connection: layer('connection'), harmony: layer('harmony'), protection: layer('protection'), passage: layer('passage') },
    on: { use: (G) => answer18(G), answer: (G) => answer18(G), take: (G) => answer18(G), x: (G) => (G.f.map18 ? answer18(G) : false) },
});
function answer18(G) { if ((G.f.layers ?? 0) < 4) return say(G, 'Nothing. It’s a slab of black glass, with a very patient look.'); if (!G.f.map18) return say(G, 'It’s warm. It hasn’t rung. Behind you the MAP is ticking.'); return talk(G, 'z1'); }
thing('worldmap', 'world map|map|lights', 'the world map', 'Dark', { at: 'commsroom', on: { x(G) {
    if ((G.f.layers ?? 0) < 4) return say(G, 'Paper, pins, a lot of blue. It’s wired to the bench. It’s waiting too.');
    if (!G.f.map18) { G.f.map18 = 1; pts(G, 'map18', 2); say(G, 'Portland, in gold: that’s only you. Then Lagos. Then Lyon. Osaka, two of them, a street apart. Tromsø. A fishing boat off Chile. Dozens, and then you can’t count them, a light and then another light, all over the dark half of the world and all over the bright half, and here and there between two of them is a thin gold line.\n\nSeattle. It’s brighter than the rest. It’s blinking.'); snd(G, 'buzz'); say(G, 'On the bench, the phone buzzes.', 'warn'); return; }
    return say(G, 'You could look at it all night. People do; that’s what the rota’s for. But the phone is ringing.');
} } });
nodes({
    z1: { phone: 1, say: ['UNKNOWN: Hello? I don’t know if this is real. I found this phone in my grandfather’s things. Things keep moving when I’m upset. There’s a car outside, and it’s been there for two days.', 'You know what it is to hold your thumb over the button. Willow’s hand is on your shoulder. What do you say?'], opts: [
        ['It’s real. You’re not losing your mind. Tell me your name.', 'z2', (G) => trust(G)],
        ['I hear you. I’m Thomas. I’m a history teacher. I know how that sounds.', 'z2', (G) => trust(G)],
        ['You’re not alone. Start with the back door.', 'z2', (G) => trust(G)]] },
    z2: { phone: 1, say: ['The little dots come and go, and come.', 'UNKNOWN: You hear me. I’ve been waiting for someone to understand. Please help me.', 'You read it, and you’re in your own kitchen at 2:17 in the morning, with a blue light on the wall.'], opts: [['We’re coming.', 'z3'], ['What do you want us to do?', 'z3']] },
    z3: { say: [], end: (G) => ending(G) },
});
function ending(G) {
    pts(G, 'end', 6);
    say(G, 'Willow’s already got her boots on. Gabriel’s throwing things into a bag. Down the hall a door bangs, and Zoe yells for the keys, and somebody very quiet steps out of the shadow of the coat rack and says that she’s driving.');
    say(G, G.f.tip ? 'There’s a postcard pinned over the bench. It came by way of a county sheriff, with no return address and a picture of a tow truck. WAS NOT GOING TO THANK YOU, it says. QUIT THE JOB THOUGH. E.C.' : 'Sometimes you still think about a man lying on a shop floor in Tennessee. You never found out. You keep a tire iron over the bench so that you won’t forget to wonder.');
    if (G.f.pact) say(G, 'She holds up her little finger as she goes by. You hook it with yours. That’s binding.'); else say(G, '“I’ll tell you when,” she says as she goes by. She hasn’t had to yet. You’ve begun to hope that she never will.');
    if (G.f.faith) say(G, 'Thank you, you say, under your breath, to whoever it is you say it to. It’s short. You’ve worked up to some of the rest.');
    say(G, 'On the shelf by the door sits a metallic blue flip phone, scratched, with no battery. Next to it, two gold rings on a chain. You touch them as you pass, the way you’d touch somebody’s shoulder.\n\nSometimes the things we think are broken still have a purpose. We only need to find the right connection.');
    say(G, 'The next call was coming. And you would be ready.');
    say(G, '*** THE END ***', 'title');
    say(G, `You finished with ${G.score} points and a Resonance of ${G.trust}${G.trust >= 30 ? ', which is higher than Gabriel’s scale goes' : G.trust >= 18 ? ', which Gabriel says is off his scale' : ''}. ${G.deaths ? `They caught you ${G.deaths} time${G.deaths > 1 ? 's' : ''}. It didn’t take.` : 'They never once caught you.'}`, 'sys');
    snd(G, 'win'); G.mode = null; G.timer = null; G.over = true; emit(G, 'end'); return true;
}
