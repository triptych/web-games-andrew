// Chapters 6 to 10: the chase, the cabin, the hidden village, the dream of the Lighthouse, the plan.
import { W, room, thing, nodes, chapter, say, sp, ph, snd, fx, go, talk, has, mv, give, gone, pts, energy, trust, learn, clock, calm, die, begin, checkpoint, here, emit } from '../core.js';
import './act1.js';

const captured = (G, t) => die(G, '*** ASSET ACQUIRED ***', t + '\n\nLater there is a white room, and a woman with a metal hand who is delighted to meet you.');

/* ================= CHAPTER 6 ================= */
chapter(6, {
    title: 'Pursuit',
    start(G) {
        gone(G, 'truckkeys', 'granola', 'maps');
        say(G, 'Missouri. You have been Mr. Smith for so long that you’ve begun to answer to it.');
        ph(G, 'I heard the guards. They’ve classified you: “high-value magical asset”. They don’t want to question you any more, Thomas. They want to study you.');
        go(G, 'mo');
    },
    on: {
        text(G) { if (G.room === 'barn' && !G.f.thread) return threadLesson(G); return false; },
        phone(G) { if (G.room === 'barn' && !G.f.thread) return threadLesson(G); return false; },
    },
    timers: {
        pond(G, n) {
            if (n === 2) say(G, 'Engines, turning in off the road. Headlights swing through the trunks. One pair, two, four.', 'warn');
            else if (n <= 0) captured(G, 'The trees fill up with flashlights, and somebody says “Got him,” in the bored voice of a person near the end of a shift.');
        },
        search(G, n) {
            const lines = { 4: 'Headlights sweep the front of the barn, slice through the gaps in the boards, and go on.', 3: 'A vehicle stops at the end of the track. A door. A man’s voice. You don’t breathe.', 2: 'The needle on the gauge crawls up, and up, and hangs there. The door slams again.' };
            if (lines[n]) return say(G, lines[n], 'warn');
            if (n <= 1) { calm(G); G.f.lostthem = 1; pts(G, 'silence', 5); say(G, 'Tail lights. The needle sinks back to nothing. An owl, who has been holding his tongue as long as you have, says something about it.'); ph(G, 'They’re moving on. I saw her, through you. The Director. Her left hand isn’t real. It drinks magic. Some say she’s been experimenting on herself.'); emit(G, 'room'); }
        },
    },
    steps: [
        [(G) => G.room === 'mo' && !G.f.spike, 'Keep heading west.', 'drive'],
        [(G) => G.room === 'mo' && !G.f.hushed, 'They’re scanning for you. Put your hands around the light: FOCUS.', 'focus'],
        [(G) => G.room === 'mo', 'Get off the main road.', 'drive'],
        [(G) => G.room === 'town' && !has(G, 'supplies'), 'You need food and water, and a reason to be here.', 'take supplies'],
        [(G) => G.room === 'town', 'There’s a dirt road into the woods. Somewhere to sleep.', 'go dirt road'],
        [(G) => G.room === 'pond' && !G.timer, 'You can’t keep your eyes open.', 'sleep'],
        [(G) => G.room === 'pond' && !G.f.dark, 'Kill the headlights, or they will follow them like a string.', 'turn off headlights'],
        [(G) => G.room === 'pond', 'Through the trees. Go.', 'go trees'],
        [(G) => G.room === 'junction', 'It’s a trap, and there’s no way round it. The watch did it once.', 'enchant watch with time'],
        [(G) => G.room === 'barn' && !G.f.thread, 'You’re about to pass out. Talk to me.', 'text willow'],
        [(G) => G.room === 'barn' && !G.f.lostthem, 'Not a sound. Not a spark. WAIT.', 'wait'],
        [() => true, 'West.', 'drive'],
    ],
    slow(G) {
        if (G.room !== 'junction') { G.f.slowTry = 1; return say(G, 'The second hand drags, and so does everything else, for a breath. It takes a great deal out of you. Not here. Not yet.'); }
        energy(G, -10); pts(G, 'slow2', 8); snd(G, 'slow');
        say(G, 'At first nothing. Then the blue, coming up through the dial like something surfacing. The second hand stops to think.\n\nYou pull out onto the paved road and drive straight at them. A moth hangs in front of the windshield, rowing. Men in work clothes, with the wrong haircuts, are turning their heads by quarter inches. A thread of gasoline stands in the air between a nozzle and a tank.\n\nAnd in the middle of it, tall, a bob of silver hair cut like a blade: Director Helena Voss. You pass close enough to touch her. She is slow, but she is not as slow as the others. Her metal hand has started to open. You can feel the seconds draining toward it.\n\nHer eyes meet yours. Then you’re by, and the world falls back on you like a wall.');
        say(G, 'You see an old barn through a tunnel of black. You get the truck behind it. You don’t remember turning the key.');
        return go(G, 'barn');
    },
});
room('mo', {
    name: 'Highway, Missouri', pic: 'road2', acts: ['drive'],
    desc: (G) => 'Flat fields, a big sky, one distant semi. The GAUGE under the dash is ' + (G.f.spike && !G.f.hushed ? 'screaming, its needle jammed hard over.' : 'quiet.') + ' You check the MIRROR for the hundredth time this hour.',
    exits: {}, on: {
        drive(G) {
            if (!G.f.spike) { G.f.spike = 1; snd(G, 'alarm'); say(G, 'The gauge comes alive. The needle swings hard right and it starts to beep, higher and higher. There’s nobody behind you. There’s nobody anywhere.', 'warn'); ph(G, 'They’re scanning. The whole region. They can’t see you, but they can hear you. Get quiet and get off the road, NOW.'); emit(G, 'room'); return; }
            if (!G.f.hushed) return say(G, 'You drive faster. The needle doesn’t care how fast you drive. It isn’t the truck they’re listening for.');
            say(G, 'You take an exit without signaling, and ten miles of nothing after it.'); return go(G, 'town');
        },
        focus(G) { if (!G.f.spike || G.f.hushed) return false; G.f.hushed = 1; pts(G, 'hushed', 3); snd(G, 'thread'); say(G, 'Breathe. Hands around the light. The beeping slows, and stutters, and stops. The needle lies down like a dog.'); emit(G, 'room'); },
    },
});
thing('mirror6', 'mirror', 'the mirror', 'A semi. A long way back. It’s only a semi.', { at: 'mo' });
thing('gauge6', 'gauge|detector|needle|energy detector', 'the energy detector', (G) => (G.room === 'barn' && !G.f.lostthem ? 'The needle is trembling. There are people out there who can do what Elijah did.' : 'It listens for people like you. Tonight you’re listening back.'), { at: ['mo', 'pond', 'junction', 'barn'] });
room('town', {
    name: 'A Town With No Sign', pic: 'town',
    desc: (G) => 'A gas station, a diner, a post office, nine houses. A woman is watering flowers. In the store an old CLERK is doing the crossword beside a shelf of SUPPLIES.' + (has(G, 'supplies') ? ' The back of your neck is prickling. A dirt road leads off into the woods.' : ''),
    exits: { w: [(G) => (has(G, 'supplies') ? go(G, 'pond') : say(G, 'You haven’t eaten since Tennessee. Buy something first.')), 'the dirt road', ['woods', 'road']] },
});
thing('supplies', 'supplies|water|sandwiches|food|sandwich', 'some supplies', 'Water, sandwiches, energy bars.', { at: 'town', on: { take(G) { if (has(G, 'supplies')) return false; give(G, 'supplies'); pts(G, 'supplies', 2); snd(G, 'take'); sp(G, 'CLERK', 'Six letters. ‘Fugitive.’'); say(G, 'Your heart stops.'); sp(G, 'CLERK', 'Runner. Ha.'); say(G, 'He writes it in. You pay in cash.'); ph(G, 'I keep getting a feeling. Like you’re being watched. I get impressions now, from you. Don’t stay in the open.'); emit(G, 'room'); }, use: (G) => (energy(G, 3), say(G, 'Egg salad. You’ve had worse. You’ve had school cafeteria.')) } });
thing('clerk', 'clerk|old clerk|crossword|man', 'the clerk', 'He hasn’t looked at you once. It’s the kindest thing anyone’s done all week.', { at: 'town', person: 1, on: { talk: (G) => sp(G, 'CLERK', 'Pump’s slow. Everything’s slow. You passing through? Everybody’s passing through.') } });
room('pond', {
    name: (G) => (G.timer ? 'Fishing Pond, Dark' : 'Fishing Pond, Dusk'), pic: 'pond', acts: ['sleep'],
    desc: (G) => (G.timer ? `Moonlight on water. Engines, close. The only road out is the one they’re coming in by. Behind you there’s a gap in the TREES, if you’re feeling brave. ${G.f.dark ? 'Your lights are off.' : 'Your HEADLIGHTS are blazing.'}` : 'Half a mile of dirt track, then a picnic table, a trash can, and a pond with the sunset in it. You park facing out. You’ve been awake since Virginia, or it feels like it.'),
    exits: (G) => (G.timer ? { w: [(G2) => intoTrees(G2), 'the trees', ['woods', 'gap', 'forest']] } : {}),
    on: { sleep(G) { if (G.timer) return say(G, 'No.'); say(G, 'You mean to shut your eyes for a minute. Men moving through darkness. A woman bent over a map. Willow, eyes shut tight, pushing at something with all her strength.\n\nThree hours later the phone is so bright that it wakes you through your eyelids.'); ph(G, 'Thomas, wake up. Something’s wrong.'); ph(G, 'They’re getting closer. You need to move NOW.'); ph(G, 'THOMAS! PLEASE RESPOND!'); say(G, 'You turn the key. The headlights come on and light up the whole clearing. In the distance: engines.', 'warn'); clock(G, 'pond', 4); emit(G, 'room'); checkpoint(G); }, drive: (G) => (G.timer ? intoTrees(G) : say(G, 'You’d be asleep at the wheel in a mile.')) },
});
thing('headlights', 'headlights|lights|headlight', 'the headlights', (G) => (G.f.dark ? 'Off.' : 'On, and throwing your shadow halfway to St. Louis.'), { at: 'pond', hid: (G) => !G.timer, on: { use(G) { if (G.f.dark) return say(G, 'Off is where you want them.'); G.f.dark = 1; pts(G, 'dark', 3); say(G, 'You kill the lights. The dark comes in like water. After a second there’s a moon.'); } } });
thing('trees6', 'trees|woods|gap', 'the gap in the trees', 'Not a road. Not even an opinion about a road.', { at: 'pond', hid: (G) => !G.timer, on: { use: (G) => intoTrees(G) } });
function intoTrees(G) {
    if (!G.f.dark) return captured(G, 'You crash into the trees with your headlights blazing. They follow them the way you’d follow a parade.');
    calm(G);
    say(G, 'You put it in gear and go in among the trunks by moonlight. It ought to be impossible. But the truck is still wearing what you gave it: branches lean aside, roots lie flat, the forest declines to notice. Behind you the clearing goes white with light, and men shout at an empty picnic table.');
    say(G, 'Then a dirt lane, and at the end of it, a glow.'); return go(G, 'junction');
}
room('junction', {
    name: 'Junction, 1:40 AM', pic: 'junction', acts: ['drive'],
    desc: 'You stop short, lights out. A hundred yards on, a gas STATION is lit up like a stage. Eight cars at four pumps, at twenty to two in the morning. Nobody is actually buying gas. Behind you, the ones from the pond. Your WATCH ticks. You’re tired to the bone.',
    exits: {}, on: { drive: (G) => captured(G, 'You floor it. It’s a good truck. They have better ones, and a strip of nails.') , focus: (G) => { energy(G, 10); return say(G, 'You breathe. You gather up everything that’s left, every scrap of it, and hold it. It might be enough for one more thing.'); }, rest: (G) => W.rooms.junction.on.focus(G) },
});
thing('station', 'station|gas station|trap|cars|pumps', 'the gas station', 'A man has been washing the same windshield since you got here. In the middle stands a tall woman with silver hair, perfectly still, looking at the mouth of your lane.', { at: 'junction' });
room('barn', {
    name: 'Behind an Abandoned Barn', pic: 'barn', acts: (G) => (G.f.lostthem ? ['drive'] : []),
    desc: (G) => 'Gray boards, no roof to speak of. ' + (G.f.lostthem ? 'Quiet. Real quiet, with crickets in it.' : G.f.thread ? 'Vehicles on the main road, going slowly. They haven’t seen the track yet.' : 'Your hands won’t close. There are black spots at the edges of everything. The PHONE is buzzing.'),
    exits: (G) => (G.f.lostthem ? { w: [toColorado, 'the road west', ['west', 'road']] } : {}),
    on: {
        drive(G) { return G.f.lostthem ? toColorado(G) : captured(G, 'You start the engine. In all that listening dark it sounds like a brass band.'); },
        focus(G) { if (!G.f.thread) return threadLesson(G); return false; },
        rest: (G) => (G.f.thread ? false : say(G, 'If you shut your eyes now you won’t open them. Talk to Willow.')),
        sleep: (G) => W.rooms.barn.on.rest(G),
        wait: (G) => G.timer?.id === 'search',
    },
});
function threadLesson(G) {
    say(G, 'THOMAS: Used the watch. Got past them. Hiding now. Can’t', 'me');
    ph(G, 'Listen to me. I can help. Picture us as a thread of light, between you and me. Just find it. I’ll do the rest.');
    G.f.thread = 1; learn(G, 'connection'); energy(G, 6); pts(G, 'thread', 6); snd(G, 'thread'); fx(G, 'gold');
    say(G, 'There’s nothing behind your eyelids but the dark and your own breath. Then there’s something: a faint gold line, running away west over the curve of the world. You take hold of it. Warmth starts to come down it, a drop at a time.\n\n(From now on, FOCUS will draw strength from the golden thread.)');
    ph(G, 'I can’t hold it for long. Now stay still. They’re close.');
    say(G, 'Engines on the main road. Slow ones.', 'warn'); clock(G, 'search', 5); checkpoint(G); return true;
}
function toColorado(G) { say(G, 'Kansas goes by at night. You trade the truck, cash, no questions, for a sedan that smells of dog.'); pts(G, 'ch6', 3); return begin(G, 7); }

/* ================= CHAPTER 7 ================= */
chapter(7, {
    title: 'The Safehouse',
    start(G) {
        gone(G, 'supplies'); G.f.silent = 1;
        say(G, 'The Rockies come up over the hood like the end of an argument. Willow has given you coordinates, a line at a time, whenever the mountains let her through.');
        ph(G, 'Gabriel Reyes. He built things for them, until he saw what they were for. There are wards. Just walk forward with a clear intention. You’re expected.');
        go(G, 'clearing');
    },
    steps: [
        [(G) => G.room === 'clearing' && !G.f.warded, 'Go up to the cabin.', 'go cabin'],
        [(G) => G.room === 'cabin' && !G.f.stew, 'When did you last eat a proper meal?', 'eat stew'],
        [(G) => G.room === 'cabin' && !G.f.gab1, 'He has the answers. Ask.', 'talk to gabriel'],
        [(G) => G.room === 'cabin' && !G.f.lent, 'He wants to look at the phone. Let him.', 'give phone to gabriel'],
        [(G) => G.room === 'cabin' && !G.f.compass && here(G, 'sring'), 'A ring is a circle. Unbroken. It binds one thing to another. What do you really need?', 'enchant silver ring with connection'],
        [(G) => G.room === 'cabin' && !G.f.iris1, 'She says she can read you. Let her.', 'talk to iris'],
        [() => true, 'It’s going to be a long night. Start on the books.', 'read books'],
    ],
});
room('clearing', {
    name: 'Clearing, Colorado Rockies', pic: 'cabinout',
    desc: 'A cairn of stones, two miles of dirt, and then a CABIN with a green pickup beside it and smoke going straight up. Twenty feet from the porch the air has a kind of grain to it.',
    exits: { in: [(G) => { if (G.mode) return; talk(G, 'ward'); }, 'the cabin', ['porch', 'door']] },
});
thing('wards', 'wards|air|ward', 'the wards', 'Like walking into a spider’s web the size of a house.', { at: 'clearing' });
nodes({
    ward: { say: ['The air thickens and pushes back. It isn’t hostile. It’s a question: why are you here?'], opts: [
        ['To hide from the people who are hunting me.', 'ward2'], ['To help Willow Blackwood.', null, (G) => { pts(G, 'ward', 4); trust(G); G.f.warded = 1; say(G, 'The air lets go all at once, and you stumble up onto the porch. The door opens before you can knock: a man in his forties, salt-and-pepper beard, tired eyes behind wire rims.'); sp(G, 'GABRIEL', 'Thomas Walker. I’ve been expecting you.'); go(G, 'cabin'); }], ['I don’t know. I honestly don’t know.', 'ward2']] },
    ward2: { say: ['It’s true, but it isn’t clear, and the web holds. You think about it again. Why did you really come?'], opts: [['To help Willow Blackwood.', null, (G) => W.nodes.ward.opts[1][2](G)]] },
});
room('cabin', {
    name: 'Gabriel’s Cabin', pic: 'cabin',
    desc: (G) => 'A stone fireplace, and a wall of monitors. BOOKS bound in leather next to books bound by the government printer. A MAP of the country bristling with pins.' + (G.f.stew ? '' : ' A bowl of STEW is waiting by the fire.') + ' GABRIEL has the look of a professor on a long retreat.' + (here(G, 'iris') ? ' IRIS MEADOWS sits by the fire, watching the air next to your head.' : ''),
    exits: {},
});
thing('stew', 'stew|bowl|food|bread', 'a bowl of stew', 'Beef and barley. A chunk of bread the size of a brick.', { at: 'cabin', hid: (G) => !!G.f.stew || G.ch !== 7, on: { use(G) { G.f.stew = 1; pts(G, 'stew', 1); say(G, 'You’d meant to be polite about it. The bowl is empty before you’ve sat down properly.'); } } });
thing('pinmap', 'map|pins|string', 'the map', 'Red pins, a lot of them. A blue string from Virginia to here. Somebody has been worrying about you.', { at: 'cabin' });
thing('gabriel', 'gabriel|gabriel reyes|scientist', 'Gabriel', 'He keeps taking his glasses off to rub his eyes. A man who hasn’t forgiven himself and has decided to be useful instead.', {
    at: 'cabin', person: 1, on: {
        talk: (G) => gabTalk(G),
        with(G, a) { if (a === 'phone' && G.ch === 7) return lend(G); return false; },
    },
});
function gabTalk(G) {
    if (G.ch === 7) return !G.f.gab1 ? talk(G, 'g1') : !G.f.lent ? sp(G, 'GABRIEL', 'May I see the phone? I’ll be careful. I know what it is to you.') : !G.f.compass ? sp(G, 'GABRIEL', 'You’re trying to push. Don’t. Everything has a purpose. Find out what a ring is for.') : sp(G, 'GABRIEL', 'She’s an empath. She’ll know more about you in a minute than I would in a year. Let her.');
    if (G.ch === 8) return G.timer ? sp(G, 'GABRIEL', 'The floorboard by the hearth! Take the box and GO!') : G.f.back8 ? false : sp(G, 'GABRIEL', 'Everybody in Haven has something to teach you. Try to be a good student.');
    const h = W.chapters[G.ch].gabriel; return h ? h(G) : false;
}
nodes({
    g1: { do: (G) => { G.f.gab1 = 1; }, say: 'GABRIEL: Not what you expected?', opts: [['I’m not sure what I expect any more.', 'g2'], ['You’ve been tracking me.', 'g1b']] },
    g1b: { say: 'GABRIEL: I listen for signatures. I only added your string after Willow told me about you. From inside dampening restraints, by the way, which is impossible.', end: (G) => talk(G, 'g2') },
    g2: { say: 'GABRIEL: Tell me about the tire iron. All of it.', opts: [['I didn’t want to hurt him. I just wanted him to stop.', 'g3', (G) => trust(G)], ['I grabbed it and it lit up.', 'g3']] },
    g3: { say: ['GABRIEL: Enchantment. People study for decades to put one small idea into one small object. You did it with a man trying to stun you.', 'He holds out his hand, palm up.', 'GABRIEL: May I see the phone?'], end: (G) => pts(G, 'gab1', 3) },
});
function lend(G) {
    if (!G.f.gab1) return gabTalk(G);
    if (G.f.lent) return say(G, 'He’s seen all he needs to.');
    G.f.lent = 1; pts(G, 'lent', 4); mv(G, 'sring', 'cabin');
    say(G, 'It’s harder than it ought to be to let go of it. He puts it under a lens and turns dials, and stops.');
    sp(G, 'GABRIEL', 'It’s a phone. Just a phone. There’s no enchantment on it at all. Which means it’s not in the device. It’s in you.');
    say(G, 'You tell him she called you.');
    sp(G, 'GABRIEL', 'You called her. The anniversary of your wife’s death, a man so lonely he’d talk to a broken phone. You made it into something that could find somebody. And it found the one person whose magic fits yours like the other half of a coin. There’s an old name for it. Resonant Pairs.');
    say(G, 'He gives it back, and puts a plain SILVER RING on the table.');
    sp(G, 'GABRIEL', 'Ordinary silver. Try to make it warm.'); learn(G, 'warmth', 'connection'); emit(G, 'room'); return true;
}
W.things.phone.on.give = (G, a, b) => (b === 'gabriel' && G.ch === 7 ? lend(G) : say(G, 'You’re not giving that to anybody.'));
thing('sring', 'silver ring|ring|silver', 'the silver ring', (G) => (G.f.compass ? 'A plain silver band with a slow gold pulse. It pulls, very gently, toward Willow.' : 'Plain silver. A circle, endless, unbroken.'), {
    nature: 'A circle: endless, unbroken. A ring joins one thing to another.',
    fizz: (G, i) => (i === 'warmth' ? 'You think about heat. You think about it until your ears hurt. The ring stays as cold as a doorknob. “You’re trying to push,” Gabriel says. “Magic answers what you need, not what you’re told. What do you truly need, right now?”' : 'The ring listens politely and does nothing. “What’s a ring for?” says Gabriel.'),
    on: { take: (G) => { if (has(G, 'sring')) return false; if (!G.f.compass) return say(G, 'You hold it. It’s cold. It wants an idea put into it, and the idea is up to you.'); return false; }, use: (G) => say(G, G.f.compass ? (G.f.together ? 'It’s quite content. She’s right here.' : 'A small steady pull. West.') : 'You turn it over in your fingers. A circle.') },
    enchant: { connection: { cost: 2, do(G) {
        if (G.f.compass) return say(G, 'It’s already pointing at the only thing it wants to.');
        G.f.compass = 1; give(G, 'sring'); pts(G, 'compass', 8); fx(G, 'gold'); trust(G); mv(G, 'iris', 'cabin');
        say(G, 'You stop thinking about the ring. You think about a woman in a white room with no windows, and that you want to find her.\n\nIt glows, and the light isn’t blue. It’s gold. It beats like a heart, and it pulls.');
        sp(G, 'GABRIEL', 'That isn’t warmth. That’s... it’s pointing. It’s pointing at her.');
        ph(G, 'What was that? I felt something. Like a tug.');
        say(G, 'A chime from the monitors. Something has crossed the outer wards. Gabriel looks, and his shoulders come down. A small woman in hiking gear, long black hair, is climbing the steps as though she’d heard her name called.');
        sp(G, 'IRIS', 'You’re the one with the phone. There’s a gold thread coming out of you. It goes right through the wall.'); emit(G, 'room');
    } } },
});
thing('iris', 'iris|iris meadows|empath', 'Iris', 'Early thirties, long black hair, dark eyes that look slightly to one side of you, where the feelings are.', { person: 1, on: { talk(G) {
    if (G.ch === 7) return G.f.iris1 ? sp(G, 'IRIS', 'Go and study. You’re so loud when you worry.') : talk(G, 'i1');
    if (G.ch === 8) return sp(G, 'IRIS', G.timer ? 'I can hear them. All of them. They’re not even angry. Move!' : 'The best magic doesn’t force a change. It shows you what was there.');
    const h = W.chapters[G.ch].iris; return h ? h(G) : false;
} } });
nodes({
    i1: { say: 'IRIS: May I? It doesn’t hurt.', opts: [['(Give her your hand)', 'i2'], ['What will you see?', 'i1b']] },
    i1b: { say: 'IRIS: Whatever you’re standing on.', opts: [['(Give her your hand)', 'i2']] },
    i2: { say: ['Like somebody turning the pages of a book, gently, and the book is you.', 'IRIS: Grief. Deep, and well looked after. Your wife. And underneath... oh. She had it too.', 'You ask her what she means.', 'IRIS: Magic. Asleep. She never knew. Most people never do. But the two of you were living in tune for years, and when she went, it left you ringing.', 'You think about a lighthouse on a cliff, painted by a woman who had never seen the Pacific.'], opts: [['She painted it. She painted The Lighthouse.', 'i3', (G) => { trust(G); pts(G, 'latent', 2); }], ['She’d have liked to know.', 'i3']] },
    i3: { say: ['IRIS: Then she’s been helping you for longer than you think.', 'GABRIEL: They’re speeding up the transfer. We have days, not weeks. There’s a lot of reading.', 'He puts a stack of BOOKS on the table in front of you.'], end: (G) => { G.f.iris1 = 1; pts(G, 'iris1', 4); } },
});
thing('gbooks', 'books|book|stack', 'the books', (G) => (G.ch === 7 ? 'Enchantment Theory. On Resonance. Field Expedient Wards.' : 'You’ve read as far as you’re going to.'), { at: 'cabin', on: { use(G) {
    if (G.ch !== 7) return say(G, 'No time.');
    if (!G.f.iris1) return say(G, 'You open one. It’s in Latin, and the Latin is in a mood. Finish with the people first.');
    pts(G, 'ch7', 3); say(G, 'You haven’t studied like this since graduate school. Gabriel makes coffee. Iris tells you when you’re lying about having understood. Around four in the morning a candle leans toward you, and nobody remarks on it.'); return begin(G, 8);
}, read: (G) => W.things.gbooks.on.use(G), x: (G) => (G.ch === 7 && G.f.iris1 ? W.things.gbooks.on.use(G) : false) } });

/* ================= CHAPTER 8 ================= */
chapter(8, {
    title: 'The Network',
    start(G) { learn(G, 'light'); mv(G, 'iris', 'porch'); mv(G, 'gabriel', 'porch'); G.f.silent = 0; say(G, 'Dawn comes up rose and gold over the peaks. You’ve slept three hours. It’s the best three hours in years.'); go(G, 'porch'); },
    timers: {
        raid(G, n) {
            if (n === 6) { snd(G, 'glass'); say(G, 'Glass breaks. A canister bounces across the floor, hissing white.', 'warn'); }
            else if (n === 4 && !G.f.mask) say(G, 'The gas is up to your waist. Your lips have gone numb.', 'warn');
            else if (n === 3 && G.f.mask !== 1) captured(G, 'You take one breath too many. The floor is much softer than you expected.');
            else if (n === 2) { snd(G, 'zap'); say(G, 'The door comes off its hinges. Gabriel meets it with both hands up and light coming out of them.', 'warn'); }
            else if (n <= 0) captured(G, 'Gabriel goes down. Then there’s nobody between you and them.');
        },
    },
    steps: [
        [(G) => G.room === 'porch' && !G.f.stonelit, 'Gabriel left you a river stone. A stone has been lying in the dark for a million years. What might it like?', 'enchant river stone with light'],
        [(G) => G.room === 'porch', 'They’re waiting for you up the trail.', 'go trail'],
        [(G) => G.room === 'rock', 'Hold the lit stone up to the rock face.', 'use river stone on rock face'],
        [(G) => G.room === 'haven' && !G.f.elena, 'Talk to Elena. She runs the place.', 'talk to elena'],
        [(G) => G.room === 'haven' && !G.f.marcus, 'There’s a man with moving tattoos.', 'talk to marcus'],
        [(G) => G.room === 'haven' && !G.f.maya, 'Maya escaped from The Lighthouse. Hear her out.', 'talk to maya'],
        [(G) => G.room === 'haven', 'Back to the cabin with what you know.', 'go trail back'],
        [(G) => G.room === 'cabin' && !G.f.mask, 'Gas masks by the door. Put one on.', 'take gas mask'],
        [(G) => G.room === 'cabin' && !G.f.board, 'The loose floorboard by the hearth.', 'open floorboard'],
        [(G) => G.room === 'cabin' && !has(G, 'box'), 'Take the box.', 'take metal box'],
        [(G) => G.room === 'cabin', 'Down the tunnel.', 'go tunnel'],
        [(G) => G.room === 'forest' && !G.f.stanch, 'Hold onto the thread. FOCUS.', 'focus'],
        [() => true, 'Keep going. Iris knows a place.', 'go with iris'],
    ],
});
room('porch', {
    name: 'Cabin Porch, Dawn', pic: 'cabinout', desc: (G) => 'Coffee, cold air, a hundred miles of mountains. IRIS is wrapped in a sweater. GABRIEL has ' + (G.f.stonelit ? 'his boots on, and looks pleased.' : 'left a RIVER STONE on the rail for you. This morning’s homework.') + ' A trail goes up through the pines.',
    exits: { n: [(G) => { if (!G.f.stonelit) return sp(G, 'GABRIEL', 'Homework first. You’ll need it to get in.'); mv(G, 'gabriel', 'haven'); mv(G, 'iris', 'haven'); go(G, 'rock'); }, 'the trail', ['pines', 'path']] },
});
thing('stone', 'river stone|stone|rock', 'the river stone', (G) => (G.f.stonelit ? 'A river stone with a small steady daylight inside it.' : 'Smooth, gray, egg-shaped. It’s been in the dark at the bottom of a river since before there were rivers.'), {
    at: 'porch', get: true, nature: 'It has been lying in the dark for a very long time.', fizz: (G, i) => `You offer it ${i}. The stone has no use for it. “What has it never had?” says Gabriel.`,
    enchant: { light: (G) => { if (G.f.stonelit) return say(G, 'It’s lit. It’s quite proud of it.'); G.f.stonelit = 1; give(G, 'stone'); pts(G, 'stonelit', 5); say(G, 'A small light wakes up in the middle of the stone, the color of the inside of a shell. You put it in your pocket and your pocket glows.'); sp(G, 'GABRIEL', 'One try. I hate you a little.'); emit(G, 'room'); } },
    on: { use: (G, a, b) => (b === 'rockface' ? openRock(G) : G.room === 'rock' ? openRock(G) : say(G, 'It glows. It’s good company.')) },
});
room('rock', { name: 'Foot of a Cliff', pic: 'rock', desc: 'The trail stops at a blank ROCK FACE, sixty feet of granite. Gabriel and Iris walked round the last bend ahead of you, and they’re not here.', exits: { s: ['porch', 'the porch'] } });
thing('rockface', 'rock face|rock|cliff|granite|wall', 'the rock face', 'Granite. Your eyes slide along it as though it would really rather you looked at the view.', { at: 'rock', on: { use: (G) => (G.f.stonelit ? say(G, 'Cold stone. But your pocket is glowing brighter than it was.') : say(G, 'Cold stone.')) } });
function openRock(G) { if (!G.f.stonelit) return say(G, 'It’s a rock. You show it to another rock.'); pts(G, 'rock', 3); snd(G, 'enchant'); say(G, 'You hold the lit stone up, and in its light the cliff has a seam in it, and then an arch, and there’s Iris on the other side, holding a branch out of your way.'); return go(G, 'haven'); }
room('haven', {
    name: 'Haven', pic: 'haven', desc: 'A dozen cabins round a meadow that isn’t on any map. A child is making a leaf go round and round without touching it. ELENA VASQUEZ is coming to meet you. MARCUS leans on a fence, his tattoos changing places. MAYA, close-cropped gray hair, sits apart.',
    exits: { s: [(G) => { if (!(G.f.elena && G.f.marcus && G.f.maya)) return say(G, 'You came to meet these people. Meet them. All three.'); raid(G); }, 'the trail back', ['trail', 'cabin']] },
});
thing('elena', 'elena|elena vasquez|vasquez', 'Elena', 'Fifties, straight-backed. She looks at newcomers the way a harbormaster looks at weather.', { at: 'haven', person: 1, on: { talk: (G) => (G.f.elena ? sp(G, 'ELENA', 'You’re welcome here. That’s not a thing I say to be polite.') : talk(G, 'el1')) } });
thing('marcus', 'marcus|tattoos', 'Marcus', 'Forearms like a blacksmith’s. The ink on them is moving: a fox crosses from his wrist to his elbow and lies down.', { at: 'haven', person: 1, on: { talk(G) {
    if (G.ch === 8) return G.f.marcus ? sp(G, 'MARCUS', 'Ask the object. That’s all I know. That’s all anybody knows.') : talk(G, 'mc1');
    const h = W.chapters[G.ch].marcus; return h ? h(G) : false;
} } });
thing('maya', 'maya', 'Maya', 'A weathered face, and a way of always sitting where she can see the door.', { at: 'haven', person: 1, on: { talk: (G) => (G.f.maya ? sp(G, 'MAYA', 'The clean room smell. That’s how you’ll know you’re close.') : talk(G, 'my1')) } });
thing('child', 'child|leaf|girl', 'the child', 'About six. The leaf goes round. She’s bored of it already.', { at: 'haven', person: 1, on: { talk: (G) => sp(G, 'CHILD', 'Are you the phone man?') } });
nodes({
    el1: { do: (G) => { G.f.elena = 1; pts(G, 'elena', 2); }, say: ['ELENA: So this is him. Forty-one people live here, Mr. Walker, and what keeps them alive is that nobody knows it. You have the whole of Project Grimoire behind you. Why should I be pleased to see you?'], opts: [['Because you know what it is to have someone in there.', 'el2', (G) => trust(G)], ['You shouldn’t. I’ll be gone tonight.', 'el3']] },
    el2: { say: ['Something in her face gives, a quarter of an inch.', 'ELENA: My son. Nine years ago. Ask your questions.'] },
    el3: { say: ['ELENA: Hm. An honest one. Ask your questions before you go.'] },
    mc1: { do: (G) => { G.f.marcus = 1; pts(G, 'marcus', 2); }, say: ['MARCUS: Enchanter, huh. Me too, after a fashion. I do artifacts. You want advice?'], opts: [['Please.', 'mc2'], ['Do they hurt?', 'mc1b']] },
    mc1b: { say: ['MARCUS: Only the fox. He bites.'], end: (G) => talk(G, 'mc2') },
    mc2: { say: ['MARCUS: A key wants to open. A mirror wants to hide behind what it shows you. A bell wants to be in tune. Never tell a thing what to be. Ask what it’s for, and then agree with it.'] },
    my1: { do: (G) => { G.f.maya = 1; pts(G, 'maya', 3); }, say: ['MAYA: Three months, five years ago. I got out in a power cut.'], opts: [['What’s it like inside?', 'my2'], ['You don’t have to talk about it.', 'my1b', (G) => trust(G)]] },
    my1b: { say: ['MAYA: That’s why I will.'], end: (G) => talk(G, 'my2') },
    my2: { say: ['MAYA: An aquarium on top, for the school buses. Fish and gift shop. An elevator that says it has two floors. It has five. Level Three is containment: labs to the west, cells to the east. The cells don’t have locks so much as... songs. Bad ones. You’ll want to break them. Don’t. They like it.', 'Everyone has stopped to listen. A boy offers you a pair of boots. An old man offers you soup.'] },
});
function raid(G) {
    say(G, 'You’re halfway home in the dusk, with three pages of notes and somebody else’s boots, when Iris stops as if she’d walked into a wire.');
    sp(G, 'IRIS', 'There are people round the cabin. Twenty. Thirty. They’re so calm.');
    say(G, 'Gabriel runs. Of course he does. Everything he knows is in there. You run after him.');
    G.f.back8 = 1; mv(G, 'gabriel', 'cabin'); mv(G, 'iris', 'cabin'); mv(G, 'gasmask', 'cabin'); mv(G, 'floorboard', 'cabin'); clock(G, 'raid', 8); snd(G, 'alarm'); go(G, 'cabin'); checkpoint(G);
}
Object.assign(W.rooms.cabin, {
    desc: ((old) => (G) => (G.ch !== 8 ? old(G) : 'The monitors show the forest full of men. GABRIEL is at the window, IRIS at the hearth, feeding papers to the fire. GAS MASKS hang by the door. One FLOORBOARD by the hearth sits proud of the rest. ' + 'He’s kicked the rug aside: under it, a trapdoor and a tunnel.'))(W.rooms.cabin.desc),
    exits: (G) => (G.ch === 8 ? { d: [tunnel, 'the tunnel', ['trapdoor', 'down']] } : {}),
});
thing('gasmask', 'gas mask|mask|gas masks|masks', 'a gas mask', 'Army surplus. It smells of rubber and other people’s emergencies.', { on: { take(G) { if (G.f.mask) return say(G, 'You’re wearing it.'); G.f.mask = 1; give(G, 'gasmask'); pts(G, 'mask', 3); say(G, 'You drag it on and pull the straps. The world becomes two small round windows and the sound of your own breath.'); }, use: (G) => W.things.gasmask.on.take(G) } });
thing('floorboard', 'floorboard|loose floorboard|board', 'the floorboard', 'Proud by a quarter inch.', { on: { use(G) { if (G.f.board) return say(G, 'It’s up.'); G.f.board = 1; mv(G, 'box', 'cabin'); say(G, 'It comes up with a squeal. Underneath is a flat metal BOX.'); }, take: (G) => W.things.floorboard.on.use(G), x: (G) => (G.f.board ? false : say(G, 'Proud by a quarter inch, and the nails are fakes. OPEN it.')) } });
thing('box', 'metal box|box', 'Gabriel’s metal box', 'Fifteen years of work in a tin the size of a dictionary.', { get: 'It’s heavier than it looks. Fifteen years of a man’s conscience.', on: { take(G) { if (!has(G, 'box')) pts(G, 'box', 3); return false; }, use: (G) => (G.ch === 9 ? W.things.journal.on.use(G) : say(G, 'Not now.')) } });
function tunnel(G) {
    if (!has(G, 'box')) return sp(G, 'GABRIEL', 'Not without the box! The floorboard!');
    if (!G.f.mask) return captured(G, 'The gas is heavier than air. It’s got to the tunnel before you.');
    calm(G); snd(G, 'zap');
    say(G, 'You’re on the ladder when the wall comes in. Gabriel looks round once.');
    sp(G, 'GABRIEL', 'Go! Find Willow!');
    say(G, 'He puts out both hands, and the light coming off them is very bright, and then Iris slams the trapdoor on it.\n\nA hundred yards on your hands and knees. Stars. Pine needles. You stand up, which is a mistake. You never hear the shot. Something slaps your shoulder, quite hard, and you sit down again.');
    mv(G, 'gabriel', null); mv(G, 'iris', 'forest'); gone(G, 'gasmask', 'stone'); G.energy = 1; pts(G, 'tunnel', 4); snd(G, 'shot'); return go(G, 'forest');
}
room('forest', {
    name: 'Forest, Night', pic: 'forest', desc: (G) => 'Pines, cold, flashlights a long way back among them. ' + (G.f.stanch ? 'IRIS has tied your sleeve round your shoulder. You’re on your feet. She’s already moving.' : 'Your shirt is wet and warm. It’s hard to think about anything. IRIS has both hands on your shoulder, and her face is gray: she can feel it too.'),
    exits: (G) => ({ w: [(G2) => { if (!G2.f.stanch) return say(G2, 'You get one knee under you and the trees go round. You can’t. Not on your own.'); pts(G2, 'ch8', 3); begin(G2, 9); }, 'with Iris', ['iris', 'west', 'trees']] }),
    on: { focus(G) { if (G.f.stanch) return false; G.f.stanch = 1; energy(G, 5); pts(G, 'stanch', 4); fx(G, 'gold'); snd(G, 'thread'); say(G, 'You go looking for the gold line with your eyes shut and it’s there, it’s right there, and she’s on the other end of it, pulling. The bleeding slows. The cold goes back a step.'); ph(G, 'I’ve got you. I’ve got you. Get up, Thomas. Please.'); emit(G, 'room'); }, rest: (G) => say(G, 'If you lie down here you’ll stay here.') },
});

/* ================= CHAPTER 9 ================= */
chapter(9, {
    title: 'Healing',
    start(G) { mv(G, 'iris', 'safe'); G.energy = 4; learn(G, 'harmony'); say(G, 'Iris gets you there. You don’t remember the last mile. Door, wards, a young man’s voice saying “clean through, you’re lucky,” as though luck were the word for it.'); go(G, 'safe'); G.energy = 4; },
    iris: (G) => healing(G),
    steps: [
        [(G) => G.room === 'safe' && !G.f.journal, 'Gabriel died for that box. Or didn’t die. Open it.', 'read journal'],
        [(G) => G.room === 'safe' && !G.f.tea, 'Drink your tea.', 'drink tea'],
        [(G) => G.room === 'safe' && !G.f.healed, 'Iris says that between the three of you, it could be done tonight.', 'talk to iris'],
        [(G) => G.room === 'safe' && !G.f.walked, 'Sleep. She’ll be there.', 'sleep'],
        [(G) => G.room === 'safe', 'Draw it, before it fades.', 'use pencil'],
        [(G) => G.room === 'dcell' && !G.f.d1, 'Talk to her.', 'talk to willow'],
        [(G) => G.room === 'dcell' && !G.f.d2, 'Look at the door. Really look.', 'examine runes'],
        [(G) => G.room === 'dcell', 'The door won’t stop you. You aren’t here.', 'go corridor'],
        [(G) => G.room === 'dcorr' && !G.f.d2, 'You never looked properly at that cell door.', 'go cell'],
        [(G) => G.room === 'dcorr' && !G.f.d3, 'How many guards?', 'examine guard station'],
        [(G) => G.room === 'dcorr' && !G.f.d4, 'How do you get in and out of here?', 'examine elevator'],
        [(G) => G.room === 'dcorr' && !G.f.d5, 'Something’s wrong with the lab at the far end.', 'examine far door'],
        [() => true, 'That’s everything. Wake up.', 'wake up'],
    ],
});
room('safe', {
    name: 'Michael’s Safehouse', pic: 'safehouse', acts: ['sleep'],
    desc: (G) => 'One room, a woodstove, shelves of cans. ' + (G.f.healed ? 'Your shoulder itches, which Michael says is a good sign.' : 'You’re on a cot, and your shoulder is a hot coal somebody has left in you.') + ' MICHAEL is at the window. IRIS hasn’t slept. A mug of TEA. Gabriel’s JOURNAL, out of its box. A PENCIL and paper.',
    exits: {}, on: { sleep: (G) => dreamwalk(G), rest: (G) => (G.f.healed && !G.f.walked ? dreamwalk(G) : false) },
});
thing('journal', 'journal|notebook|gabriels journal', 'Gabriel’s journal', 'Neat, small, slanted. The handwriting gets smaller as the years go on.', { at: 'safe', on: { use(G) {
    if (G.f.journal) return say(G, '“If you’re reading this I was too slow. Don’t waste time on me.” You’ve decided to ignore that part.');
    G.f.journal = 1; pts(G, 'journal', 4);
    say(G, '“Resonant Pairs: the literature gives four, all dead. Each half amplifies the other, without limit that anyone has found. The Director believes such a pair could be made to order. I have shown her that it cannot. I am no longer certain that I was right, and I have stopped showing her things.”\n\nOn the last page: “If you’re reading this I was too slow. Don’t waste time on me. Get HER out.”');
}, read: (G) => W.things.journal.on.use(G), x: (G) => (G.f.journal ? false : W.things.journal.on.use(G)) } });
thing('tea', 'tea|mug|cup', 'the tea', (G) => (G.f.tea ? 'An empty mug with a green tidemark.' : 'It’s the color of a pond and it smells like a hedge.'), { at: 'safe', on: { use(G) { if (G.f.tea) return say(G, 'You’ve had it. All of it. Iris watched.'); G.f.tea = 1; pts(G, 'tea', 1); energy(G, 4); say(G, 'It tastes like a hedge as well. But Willow, faintly, through the thread, recognises it: yarrow, plantain, and a bit too much comfrey. She would have used less.'); } } });
thing('michael', 'michael|young man', 'Michael', 'Twenty-three at the outside. He does wards the way other people check they’ve locked the car.', { at: 'safe', person: 1, on: { talk: (G) => sp(G, 'MICHAEL', 'They took Gabriel alive. There was a van. I’m sorry. I thought you’d want it straight.') } });
function healing(G) {
    if (G.f.healed) return sp(G, 'IRIS', 'Now sleep. That’s not a suggestion, I can feel how tired you are and it’s making me tired.');
    if (!G.f.tea) return sp(G, 'IRIS', 'Tea first. All of it. Then we’ll talk about the shoulder.');
    return talk(G, 'h1');
}
nodes({
    h1: { say: ['IRIS: I can’t heal. But I can feel exactly where it’s wrong. Willow knows herbs, and she amplifies. You have the thread. If we all hold on at once...'], opts: [['Tell me what to do.', 'h2'], ['And if it goes wrong, she pays for it. In there.', 'h1b', (G) => trust(G)]] },
    h1b: { phone: 1, say: ['WILLOW: She can hear you, you know. She says yes.'], end: (G) => talk(G, 'h2') },
    h2: { phone: 1, do: (G) => { fx(G, 'gold'); snd(G, 'thread'); }, say: ['Iris’s cool hand on the wound. The phone in your other hand, warm. You shut your eyes and take hold.', 'It’s like a chord. You’re one note of it. For a moment you don’t know which of the three of you is hurt, and then none of you is.', 'WILLOW: Oh. Is THAT what it’s supposed to feel like?'], end: (G) => { G.f.healed = 1; pts(G, 'healed', 6); energy(G, 10); trust(G); emit(G, 'room'); } },
});
function dreamwalk(G) {
    if (G.f.walked) return say(G, 'You’ve slept. You’ve got a map in your head and it’s melting.');
    if (!G.f.healed) return say(G, 'Not with a coal in your shoulder. Talk to Iris.');
    if (!G.f.journal) return say(G, 'You lie there and look at Gabriel’s journal. You can’t sleep till you know.');
    G.f.silent = 1; say(G, 'You go down the thread hand over hand, like a man going down a rope into a well.'); return go(G, 'dcell');
}
room('dcell', { name: 'A Dream: Cell E-7', pic: 'cell', desc: 'White. A cot, a drain, a camera. She’s sitting against the wall, and she looks up, straight at you. WILLOW. The RUNES round the door give off a noise just under hearing. You find that you cast no shadow.', exits: { out: ['dcorr', 'the corridor', ['door']] }, on: { wake: (G) => wake(G) }, acts: [] });
thing('dwillow', 'willow', 'Willow', 'Smaller than you’d thought. Auburn hair, hacked short on one side. Green eyes. Gray jumpsuit. She’s looking at you as if you were a window somebody had opened.', { at: 'dcell', person: 1, on: { talk: (G) => (G.f.d1 ? sp(G, 'WILLOW', 'Go and look. All of it. I’ve only ever seen it from a gurney.') : talk(G, 'dw')) } });
nodes({
    dw: { do: (G) => { G.f.d1 = 1; pts(G, 'dreamwillow', 3); }, say: ['WILLOW: You’re taller than your texts.'], opts: [['You’re exactly the same as yours.', 'dw2', (G) => trust(G)], ['Is this real?', 'dw1b']] },
    dw1b: { say: ['WILLOW: You’re asking the witch?'], end: (G) => talk(G, 'dw2') },
    dw2: { say: ['She laughs, and puts her hand over her mouth, as though it had been a long time and she wasn’t sure of the mechanism.', 'WILLOW: You’re walking. In my dream, or yours. So walk. Go and see what I can’t. Remember everything. And listen to the door: it isn’t locked, it’s out of tune.'] },
});
thing('drunes', 'runes|door|cell door|symbols', 'the runes', 'Runes', { at: 'dcell', on: { x(G) { if (G.f.d2) return say(G, 'Seven runes. Six agree. The seventh is a hair flat, on purpose, and it’s that which hurts.'); G.f.d2 = 1; pts(G, 'd2', 2); say(G, 'Seven runes round the frame. You look at them the way you’d look at a document you suspected of being a forgery. Six agree with one another. The seventh is a hair flat, on purpose. That’s what the noise is. Push at it and the whole thing would push back.\n\nIt doesn’t want to be broken. It wants to be resolved. HARMONY.'); }, use: (G) => W.things.drunes.on.x(G) } });
room('dcorr', { name: 'A Dream: Level Three, East Wing', pic: 'corridor', desc: 'A corridor that goes on too long. A GUARD STATION at the bend. An ELEVATOR at one end. At the other, a FAR DOOR with light under it. The guards don’t look round. One of them shivers.', exits: { in: ['dcell', 'cell E-7', ['cell']] }, on: { wake: (G) => wake(G) }, acts: ['wake up'] });
thing('dguard', 'guard station|guards|station|guard', 'the guard station', 'Guard station', { at: 'dcorr', on: { x(G) { G.f.d3 = 1; pts(G, 'd3', 2); say(G, 'Two men, one desk, eleven screens. They change over at five to the hour and for ninety seconds neither one looks at anything but the other’s sandwiches. You write it on the inside of your head.'); } } });
thing('delev', 'elevator|lift', 'the elevator', 'Elevator', { at: 'dcorr', on: { x(G) { G.f.d4 = 1; pts(G, 'd4', 2); say(G, 'A card reader, a palm plate, and five buttons, of which the public ones are 1 and 2. A second, wider door at the back: a service lift, going down as well as up. It smells of diesel and salt. A dock.'); }, use: (G) => W.things.delev.on.x(G) } });
thing('ddoor', 'far door|lab|lab door|light', 'the far door', 'Lab', { at: 'dcorr', on: { x(G) { G.f.d5 = 1; pts(G, 'd5', 2); say(G, 'LAB E-1. Through the glass: a bench, bright lights, equipment built round an empty chair. Two sets of restraints on the chair’s arms, two on the one that faces it.\n\nIt’s built for a pair.\n\nOn the wall is a whiteboard: TRANSFER TO VAULT, and a date. You count. Eleven days.'); }, use: (G) => W.things.ddoor.on.x(G) } });
const wake = (G) => {
    if (!(G.f.d2 && G.f.d3 && G.f.d4 && G.f.d5)) return say(G, 'Not yet. You haven’t seen enough. ' + (!G.f.d2 ? 'You still don’t understand that cell door.' : 'Look at everything in this corridor.'));
    say(G, 'A guard lifts his head. “Is it cold in here?” You let go of the rope, and fall upward.'); G.f.walked = 1; G.f.silent = 0; G.energy = 10; return go(G, 'safe');
};
thing('pencil', 'pencil|paper|pencil and paper', 'the pencil and paper', 'The back of a feed-store calendar.', { at: 'safe', on: { take: (G) => W.things.pencil.on.use(G), use(G) {
    if (!G.f.walked) return say(G, 'You draw a small house. It has a lighthouse next to it. You don’t know what else to put.');
    pts(G, 'plan', 5); give(G, 'planmap'); say(G, 'You draw for an hour without lifting your head: Level Three, the bend, the two men and their sandwiches, seven runes with one flat. When you look up, Michael is standing behind you with his mouth a little open.'); sp(G, 'MICHAEL', 'We’ve been trying to get that for five years.'); return begin(G, 10);
} } });
thing('planmap', 'floor plan|plan|drawing', 'your floor plan of Level Three', 'Level Three: elevator west, service lift behind it. The bend, with the guard station. Cells east. Labs E-1 and E-2.');

/* ================= CHAPTER 10 ================= */
chapter(10, {
    title: 'The Plan',
    start(G) {
        gone(G, 'box', 'journal'); mv(G, 'iris', 'evergreen'); mv(G, 'marcus', 'workshop'); learn(G, 'access', 'harmony', 'passage', 'concealment', 'force');
        say(G, 'North, at night, in the back of a bakery van. Evergreen, Idaho, looks like a timber camp with a good roof. There’s a round table with a dozen people at it, and they get to their feet when you come in. You look behind you to see who it’s for.');
        go(G, 'evergreen');
    },
    iris: (G) => sp(G, 'IRIS', 'Everybody at this table is terrified. It’s quite restful. It means nobody’s lying.'),
    marcus: (G) => sp(G, 'MARCUS', 'Four things on that bench. Ask each one what it’s for. And go easy, you’ve only got so much in the tank.'),
    on: { text: (G) => (G.f.crafted ? askWillow(G) : false), phone: (G) => (G.f.crafted ? askWillow(G) : false) },
    steps: [
        [(G) => G.room === 'evergreen' && !G.f.brief, 'It’s your map. Show them.', 'talk to elias'],
        [(G) => G.room === 'evergreen' && !G.f.leila, 'The woman with the silver streak keeps half vanishing.', 'talk to leila'],
        [(G) => G.room === 'evergreen', 'There’s work to do in the workshop.', 'go workshop'],
        [(G) => G.room === 'workshop' && !G.f.sophia, 'Ask the old lady what she’s laid out for you.', 'talk to sophia'],
        [(G) => G.room === 'workshop' && !G.f.crafted && G.energy < 2, 'You’re empty. Find the thread.', 'focus'],
        [(G) => G.room === 'workshop' && !G.f.e_token, 'Black volcanic glass. It keeps its secrets.', 'enchant obsidian with concealment'],
        [(G) => G.room === 'workshop' && !G.f.e_rod, 'Half silver, half copper, notched at the end. It looks like half a key.', 'enchant metal rod with access'],
        [(G) => G.room === 'workshop' && !G.f.e_quartz, 'Quartz hums. Remember what that door needed.', 'enchant quartz with harmony'],
        [(G) => G.room === 'workshop' && !G.f.e_disc, 'It was cut from a door sill. People have crossed it for two hundred years.', 'enchant wooden disc with passage'],
        [(G) => G.room === 'workshop' && G.f.crafted && !G.f.asked, 'Tell Willow you’re coming.', 'text willow'],
        [() => true, 'Get some sleep. Then go and get her.', 'sleep'],
    ],
});
room('evergreen', {
    name: 'Evergreen, the Round Table', pic: 'table', desc: 'A long log hall. ELIAS WRIGHT, white beard, sits where the head would be if the table had one. LEILA, a silver streak in her black hair, is sitting in a shadow that doesn’t belong to anything. IRIS has saved you a chair. Elena nods to you across the room.',
    exits: { e: [(G) => (G.f.brief && G.f.leila ? go(G, 'workshop') : say(G, 'They’re all looking at you. You’re the one with the map.')), 'the workshop'] },
});
thing('elias', 'elias|elias wright', 'Elias', 'Seventy or so. He’s got the voice of a man who’s never needed to raise it.', { at: 'evergreen', person: 1, on: { talk: (G) => (G.f.brief ? sp(G, 'ELIAS', 'Go and see Sophia. She’s been at that bench since four this morning.') : talk(G, 'ev1')) } });
thing('leila', 'leila|shadow', 'Leila', 'Petite, precise, not altogether there. When she shifts in her chair the chair doesn’t creak.', { at: 'evergreen', person: 1, on: { talk(G) {
    if (G.ch === 10) return G.f.leila ? sp(G, 'LEILA', 'One minute in the dark. No more. It wants you to stay, you see.') : talk(G, 'le1');
    const h = W.chapters[G.ch].leila; return h ? h(G) : false;
} } });
nodes({
    ev1: { say: ['You spread the back of a feed-store calendar on the table. Nobody laughs.', 'ELIAS: Eleven days until they move her. And our friends inside say Gabriel is there too, in Lab E-2. How would you go in, Mr. Walker?'], opts: [['By the front door. It’s an aquarium. It opens at nine.', 'ev2', (G) => pts(G, 'front', 3)], ['At night, over the fence, while they’re changing the guard.', 'ev2', (G) => pts(G, 'front', 3)]] },
    ev2: { do: (G) => { G.f.brief = 1; pts(G, 'brief', 3); }, say: ['ELIAS: Over the fence, and then the front door. Four of you. Marcus for the machines, Leila for the dark, Iris to tell you who’s round the corner. Out by the service lift, and the dock. A boat.', 'It’s the first plan you’ve ever been part of that had a boat in it.', 'ELIAS: You should know about Helena Voss. She was one of us. She took in more power than she could hold, and it cost her the hand and nearly all her gift. The one she has now can drink an enchantment like water. Don’t fight her. Leave.'] },
    le1: { do: (G) => { G.f.leila = 1; pts(G, 'leila', 2); }, say: ['LEILA: You’re wondering if I’m really here. Mostly. I walk through shadows. I can take three people, a little way, for about a minute.'], opts: [['What’s it like?', 'le2'], ['Why are you doing this?', 'le3', (G) => trust(G)]] },
    le2: { say: ['LEILA: Cold. And very, very friendly.'] },
    le3: { say: ['LEILA: They had my sister two years. She came home. She didn’t come home the same. So.'] },
});
room('workshop', {
    name: 'Evergreen, Sophia’s Workshop', pic: 'workshop', acts: ['rest', 'sleep'], desc: (G) => 'Drawers to the ceiling, each with a careful label. SOPHIA, silver braid, sleeves rolled. MARCUS is swearing at something the size of a matchbox. ' + (G.f.crafted ? 'Four finished things lie in a row on the bench. You made those.' : 'On the bench: OBSIDIAN, a METAL ROD, a QUARTZ crystal, a WOODEN DISC.'),
    exits: { w: ['evergreen', 'the hall', ['hall', 'table']] },
    on: { sleep(G) { if (!G.f.crafted) return say(G, 'Not until the bench is clear.'); if (!G.f.asked) return say(G, 'She’s in there, not knowing. Tell her you’re coming.'); pts(G, 'ch10', 3); return begin(G, 11); } },
});
thing('sophia', 'sophia|old lady|old woman', 'Sophia', 'Seventies. Hands that have been burned, cut and pinched for sixty years and have forgiven all of it.', { at: 'workshop', person: 1, on: { talk(G) { if (!G.f.sophia) { G.f.sophia = 1; pts(G, 'sophia', 2); sp(G, 'SOPHIA', 'Four things for four jobs. Something to keep eyes off you. Something to open what’s shut. Something for that nasty singing door. And something to bring you home.'); return sp(G, 'SOPHIA', 'I picked the stuff. You tell me what’s what. No hurry. Well. Some hurry.'); } return sp(G, 'SOPHIA', G.f.crafted ? 'Sixty years, and it took you an afternoon. Get out of my workshop, dear. And come back.' : 'Hold each one. Look at it. What is it already?'); } } });
const craft = (id, names, short, desc, done, nature, intent, flag, text, hint) => thing(id, names, short, (G) => (G.f[flag] ? done : desc), {
    at: 'workshop', nature, fizz: (G, i) => (id === 'quartz' && i === 'force' ? 'The crystal shrieks. Every drawer in the room rattles. “Not in my workshop,” says Sophia.' : `You offer it ${i}. ${hint}`),
    on: { take: (G) => { if (!G.f[flag]) return say(G, 'It’s not anything yet. Enchant it first.'); if (G.at[id] === 'inv') return false; give(G, id); return say(G, 'You put it in your pocket.'); }, use: (G) => (G.ch === 10 ? say(G, G.f[flag] ? 'Save it. It only has so much in it.' : 'It’s only itself, so far.') : false) },
    enchant: { [intent]: (G) => { if (G.f[flag]) return say(G, 'It’s as much itself as it can be.'); G.f[flag] = 1; give(G, id); pts(G, flag, 4); say(G, text); if (G.f.e_token && G.f.e_rod && G.f.e_quartz && G.f.e_disc) { G.f.crafted = 1; pts(G, 'crafted', 3); sp(G, 'SOPHIA', 'That’s the four. My word.'); say(G, 'Your hands are shaking. You reach for the phone.'); emit(G, 'room'); } } },
});
craft('token', 'obsidian|token|obsidian token|black disc', 'the obsidian token', 'A disc of black volcanic glass, polished like a mirror. You look for your face in it and don’t find it.', 'A token of black glass. Your eyes don’t want to stay on it.', 'Black glass, mirror-bright, and it doesn’t show you your face. It keeps things to itself.', 'concealment', 'e_token', 'The glass goes blacker. Sophia says “Now where did he put—” and then sees that you’re still holding it.', 'It gives it back. This is a thing that keeps secrets.');
craft('rod', 'metal rod|rod|key|alloy', 'the silver-copper rod', 'Silver and copper twisted together, as long as your finger, notched at one end. It looks like half a key.', 'Half a key, looking for the other half.', 'Notched at the end like a key that hasn’t met its lock.', 'access', 'e_rod', 'The notches run like wax, settle, and run again. Across the room, all the drawers slide open an inch.', 'It isn’t interested. Those notches are for something.');
craft('quartz', 'quartz|crystal|quartz crystal', 'the quartz crystal', 'Clear quartz. Hold it near your ear: one pure note, so quiet you might be imagining it.', 'It hums, and whatever’s near it hums along.', 'It’s humming. It would like everything else to be in tune with it.', 'harmony', 'e_quartz', 'The note opens like a flower. The window hums it, and the stove, and your back teeth. For a moment the whole room agrees.', 'The note wavers and sulks. It’s a musical sort of stone.');
craft('disc', 'wooden disc|disc|wood|oak', 'the wooden disc', 'Old oak, worn into a dip in the middle. “Threshold,” says Sophia. “From my grandmother’s house. Two hundred years of people coming home over it.”', 'A round of old doorstep. It would like you to be on the other side of it.', 'A piece of a doorstep. Two hundred years of people going across it, to somewhere.', 'passage', 'e_disc', 'Your hand tries to go through it. Just for a second there’s a smell of somebody else’s kitchen, and rain.', 'It creaks. It was a doorstep. Doorsteps have one idea.');
function askWillow(G) {
    if (G.f.asked) return false;
    return talk(G, 'aw1');
}
nodes({
    aw1: { phone: 1, say: ['WILLOW: They were talking about Gabriel. He’s in Lab E-2, just down the hall. I can hear him singing, sometimes. He’s awful.'], opts: [['Tomorrow night. We’re coming for you both.', 'aw2', (G) => trust(G)], ['Is there anything you need?', 'aw1b']] },
    aw1b: { phone: 1, say: ['WILLOW: Shoes. And a cheeseburger. And you’d better bring you.'], opts: [['Tomorrow night. We’re coming for you both.', 'aw2', (G) => trust(G)]] },
    aw2: { phone: 1, do: (G) => { G.f.asked = 1; pts(G, 'asked', 3); }, say: ['It’s a long time before the screen changes.', 'WILLOW: Six months I’ve been telling myself someone would say that. I had a whole speech. I can’t remember any of it.', 'WILLOW: Be careful, Thomas Walker.'] },
});
