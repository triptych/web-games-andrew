// Chapters 11 to 14: into the Lighthouse, out over the sea, what Gabriel knew, what they can do.
import { W, room, thing, nodes, chapter, say, sp, ph, snd, fx, go, talk, has, mv, give, gone, pts, energy, trust, learn, clock, calm, die, begin, checkpoint, here, emit } from '../core.js';
import './act2.js';

const captured = (G, t) => die(G, '*** BOTH HALVES ACQUIRED ***', t + '\n\nIn Lab E-1 there are two chairs that face each other. Helena Voss has waited a long time to see them both filled.');

/* ================= CHAPTER 11 ================= */
chapter(11, {
    title: 'Infiltration',
    start(G) {
        gone(G, 'planmap'); mv(G, 'marcus', 'cliff'); mv(G, 'iris', 'cliff'); mv(G, 'leila', 'cliff'); give(G, 'token', 'rod', 'quartz', 'disc', 'bracelet', 'coin');
        learn(G, 'force');
        say(G, 'The Oregon coast, twenty to midnight, and a fog you could lean on. Above it, going round and round, a light.\n\nYou’ve seen it before. She got everything right but the gulls.');
        go(G, 'cliff');
    },
    iris(G) {
        if (G.room === 'station') return sp(G, 'IRIS', G.f.shift ? 'Now. They’re thinking about lunch. NOW.' : 'Two of them. Bored, but watching. Not yet. Wait for the handover.');
        return sp(G, 'IRIS', 'I can feel her. She’s trying not to hope.');
    },
    marcus(G) {
        if (G.room === 'atrium') return marcusBox(G);
        return sp(G, 'MARCUS', 'You’ve got the bracelet and the coin? Bracelet’s a shield, coin’s a headache. Anybody near it goes out like a lamp. One use each.');
    },
    leila(G) {
        if (G.room === 'atrium') return shadowWalk(G);
        return sp(G, 'LEILA', 'Plenty of shadow. Good.');
    },
    on: {
        text: (G) => { if (G.f.together || G.f.net) return false; if (G.room === 'l3' || G.room === 'station' || G.room === 'ecell') { ph(G, G.room === 'ecell' ? 'You’re outside. I can feel you outside. The door, Thomas. HARMONY.' : 'Is that you? The runes have gone quiet. Like they’re listening.'); return true; } return false; },
        focus: (G) => (G.f.net ? say(G, 'You are focusing. You are extremely focused.') : false),
    },
    timers: {
        box(G, n) { if (n === 2) say(G, 'Marcus’s box is ticking down. The red light on the nearest camera gives a twitch.', 'warn'); else if (n <= 0) captured(G, 'Thirty seconds is thirty seconds. The cameras blink back on, and there you all are, among the jellyfish.'); },
        alarm(G, n) {
            const l = { 11: 'Boots, somewhere overhead.', 8: '“Containment breach, Level Three, East,” says a pleasant recorded voice. “This is not a drill.”', 5: 'They’re on this level now. You can hear them calling the doors.', 2: 'A flashlight beam comes round the corner and slides along the wall.' };
            if (l[n]) say(G, l[n], 'warn'); if (n <= 0) captured(G, 'They come from both ends of the corridor at once.');
        },
        voss(G, n) {
            if (n === 3) { snd(G, 'zap'); say(G, 'A pulse leaves the metal hand like a thrown door. ' + (G.f.shield ? 'It breaks on the shield, and you feel it in your teeth.' : 'It takes a bite out of the wall by your head.'), 'warn'); if (!G.f.shield) say(G, 'You won’t survive a better aim.', 'warn'); }
            else if (n <= 1 && !G.f.shield) captured(G, 'The second one doesn’t miss.');
            else if (n <= 0) captured(G, 'The shield goes like a window.');
        },
        count(G, n) {
            const l = { 4: '“Three,” says Gabriel.', 3: '“Two.” A bullet sings off the crane.', 2: '“One.” Willow’s arms go round you both.', 1: '“MARK!” The hook lets go.' };
            if (l[n]) say(G, l[n], n === 1 ? 'warn' : 'p'); if (n === 1) snd(G, 'fall');
            if (n <= 0) die(G, '*** YOU HAVE REACHED THE BOTTOM ***', 'It’s two hundred feet to the rocks. It turns out that this is less time than you’d think.');
        },
    },
    steps: [
        [(G) => G.room === 'cliff' && !G.f.hidden, 'Cameras on every post. You’ve got something for that.', 'use obsidian token'],
        [(G) => G.room === 'cliff' && !G.f.gate, 'The rod wants a lock.', 'use rod on gate'],
        [(G) => G.room === 'cliff', 'In.', 'go gate'],
        [(G) => G.room === 'atrium' && !G.timer, 'Marcus has a box for the cameras. Tell him when.', 'talk to marcus'],
        [(G) => G.room === 'atrium', 'Thirty seconds. Leila’s holding out her hand.', 'talk to leila'],
        [(G) => G.room === 'l3', 'The cells are east.', 'go east wing'],
        [(G) => G.room === 'station' && !G.f.shift, 'You’ve stood here before, in a dream. They change over at five to. Wait for it.', 'wait'],
        [(G) => G.room === 'station' && !G.f.down11, 'Now. Marcus’s coin.', 'throw coin'],
        [(G) => G.room === 'station', 'Past them, quick.', 'go cells'],
        [(G) => G.room === 'ecell' && !G.f.celldoor, 'Seven runes, one flat. Don’t break it. Tune it.', 'use quartz on runes'],
        [(G) => G.room === 'ecell' && !G.f.together, 'She’s in there.', 'go cell'],
        [(G) => G.room === 'cellr' && !G.f.together, 'Say something.', 'talk to willow'],
        [(G) => G.room === 'cellr', 'Out. Now.', 'go corridor'],
        [(G) => G.room === 'ecell', 'The labs. Gabriel’s in E-2.', 'go labs'],
        [(G) => G.room === 'labs', 'You can’t fight four guards. E-1 isn’t being watched.', 'go lab e-1'],
        [(G) => G.room === 'lab1' && !has(G, 'oldphone'), 'That phone on the bench. It’s where it started.', 'take white phone'],
        [(G) => G.room === 'lab1', 'There’s a supply closet at the back.', 'go supply room'],
        [(G) => G.room === 'supply' && !G.f.gabUp, 'He’s sedated. Willow knows herbs, and she knows blood.', 'talk to gabriel'],
        [(G) => G.room === 'supply', 'The service lift goes to the dock.', 'go service lift'],
        [(G) => G.room === 'dock' && !G.f.dockdoor, 'It’s locked down, and you’re out of keys. But there are two of you now.', 'enchant panel with access'],
        [(G) => G.room === 'dock' && !G.f.shield, 'The bracelet. Now!', 'use bracelet'],
        [(G) => G.room === 'dock', 'The crane net! Go!', 'go net'],
        [(G) => G.room === 'net' && G.timer?.n > 1, 'Not yet. Wait for his mark.', 'wait'],
        [() => true, 'NOW!', 'use wooden disc'],
    ],
});
thing('bracelet', 'bracelet|shield bracelet|shield', 'the shield bracelet', 'Braided steel. Marcus made it and you woke it up. It’s good for a minute or so of saying no.', {
    nature: 'It’s made for standing in front of people.',
    on: { use(G) { if (G.room === 'dock' && G.f.dockdoor) { if (G.f.shield) return say(G, 'It’s up. It’s holding. It won’t hold long.'); G.f.shield = 1; pts(G, 'shield', 5); snd(G, 'enchant'); fx(G, 'glow'); say(G, 'You put yourself in front of them and make a fist. A blue wall stands up out of the floor.'); sp(G, 'VOSS', 'Impressive, for the time you had. Ultimately futile.'); say(G, 'Gabriel’s hand is on your sleeve. “The crane,” he says in your ear. “The NET.”'); return; } if (G.ch === 12) return say(G, 'A shield would keep off bullets. It won’t start an engine or hide a boat. But it’s a thing the two of you can hold on to.'); return say(G, 'Not yet. It’s only got the one minute in it.'); } },
    enchant: {
        protection: (G) => W.things.bracelet.on.use(G),
        force: { cost: 4, do: (G) => (G.ch === 12 ? W.chapters[12].surge(G) : say(G, 'It shudders. It isn’t made for that. Not here.')) },
        concealment: (G) => (G.ch === 12 ? W.things.fog.enchant.concealment(G) : say(G, 'It isn’t made for hiding.')),
    },
});
thing('coin', 'coin|disruption coin', 'the disruption coin', 'A silver dollar with the eagle filed off. When you hold it to your ear you hear your own name, almost.', { on: { use(G) {
    if (G.room !== 'station') return say(G, 'You’ve only got the one. Not here.');
    if (!G.f.shift) return captured(G, 'You toss the coin. The nearer guard catches it, looks at it, and looks at you.');
    if (G.f.down11) return; G.f.down11 = 1; gone(G, 'coin'); pts(G, 'coin', 4); snd(G, 'zap');
    say(G, 'You roll it. It goes along the floor on its edge, quite slowly, and falls over between them with a sound like a very small bell. All eleven screens go to snow. Four men sit down.');
}, } });
W.things.coin.on.hit = W.things.coin.on.use;
W.things.token.on.use = (G) => {
    if (G.ch === 10) return say(G, 'Save it. It only has so much in it.');
    if (G.room !== 'cliff') return say(G, 'It’s doing its work already. Someone looks through you, and yawns.');
    if (G.f.hidden) return say(G, 'You’re as unremarkable as you can get. You were a teacher. You had a head start.');
    G.f.hidden = 1; pts(G, 'hidden', 4); snd(G, 'enchant'); say(G, 'You close your hand on it. Nobody disappears. It’s only that the four of you become very uninteresting. The camera on the post swings toward you, and past you, like a man looking for his glasses.');
};
W.things.rod.on.use = (G) => {
    if (G.ch === 10) return say(G, 'Save it. It only has so much in it.');
    if (G.room !== 'cliff') return say(G, 'It’s melted into a gate two hundred feet above you.');
    if (!G.f.hidden) return captured(G, 'The gate opens. So do a great many eyes. There’s a camera on every post, and you’re standing in front of all of them.');
    if (G.f.gate) return; G.f.gate = 1; gone(G, 'rod'); pts(G, 'gate', 4); snd(G, 'unlock'); say(G, 'The rod goes soft in your fingers, flows into the lock, has a look round, and turns. The GATE opens an inch, as if by accident.'); emit(G, 'room');
};
W.things.quartz.on.use = (G) => {
    if (G.ch === 10) return say(G, 'Save it. It only has so much in it.');
    if (G.room !== 'ecell') return say(G, 'It hums. It’s listening for something.');
    if (G.f.celldoor) return say(G, 'It’s cracked right through. It gave everything it had.');
    G.f.celldoor = 1; gone(G, 'quartz'); pts(G, 'celldoor', 8); snd(G, 'harmony'); fx(G, 'gold');
    say(G, 'You hold the crystal up to the seventh rune, the flat one, and the note comes up in it, clear as water. You don’t push. You sing along. You’ve stood in church next to people who couldn’t hold a tune, and you know what to do: you just hold yours, and wait for them.\n\nThe seventh rune comes up a hair. Then all of them are in tune, and the hurt goes out of the air, and the lock lets out a long breath and opens.');
    emit(G, 'room');
};
room('cliff', {
    name: 'The Lighthouse, Perimeter', pic: 'lighthouse', desc: (G) => 'Wire, posts, and a camera on every post. Beyond, the PACIFIC MARINE RESEARCH AQUARIUM (school parties welcome), and over it the tower, and the light going round. ' + (G.f.gate ? 'The GATE stands an inch open.' : 'There’s a GATE with a lock the size of a Bible.') + ' MARCUS, IRIS and LEILA are lying in the wet grass on either side of you.',
    exits: (G) => ({ in: [(G2) => { if (!G2.f.gate) return say(G2, 'Locked.'); for (const p of ['marcus', 'iris', 'leila']) mv(G2, p, 'atrium'); go(G2, 'atrium'); }, 'the gate', ['aquarium', 'inside']] }),
});
thing('gate11', 'gate|lock|fence', 'the gate', (G) => (G.f.gate ? 'Open.' : 'Steel. Card, keypad, padlock. They really don’t want you to see the fish.'), { at: 'cliff', on: { use: (G, a, b) => (G.f.gate ? false : say(G, 'Locked. You’d need a key, or half of one.')), with: (G, a) => (a === 'rod' ? (W.things.rod.on.use(G), true) : false) } });
thing('cameras', 'cameras|camera', 'the cameras', (G) => (G.f.hidden ? 'It’s looking right at you. It doesn’t care.' : 'They swing back and forth. They’d see a rabbit.'), { at: 'cliff' });
room('atrium', {
    name: 'Aquarium Atrium', pic: 'aquarium', desc: (G) => 'Three floors of dark water behind glass. Jellyfish go up and down like slow thoughts. A cardboard otter wants you to be THIS TALL. Sixty feet away across an open floor, under four cameras: the staff ELEVATOR. MARCUS has a box in his hand. LEILA is looking at the darkest part of the floor. IRIS listens.' + (G.timer ? ' The cameras are blind. Seconds are going by.' : ''),
    exits: { e: [(G) => (G.timer ? captured(G, 'You run. Thirty seconds isn’t long enough to run it. You find that out at about twenty-eight.') : captured(G, 'You stroll across the floor under four cameras. A token is one thing. Waving is another.')), 'the elevator', ['staff elevator']] },
});
thing('jelly', 'jellyfish|tanks|water|fish|otter', 'the jellyfish', 'No brain, no heart, no plan. They’ve been going for five hundred million years.', { at: 'atrium' });
function marcusBox(G) {
    if (G.timer) return sp(G, 'MARCUS', 'Clock’s running, teacher. Take the lady’s hand.');
    pts(G, 'box', 3); snd(G, 'click'); sp(G, 'MARCUS', 'Thirty seconds of nothing at all. Starting... now.'); say(G, 'He presses it. Four red lights go out.'); clock(G, 'box', 4); emit(G, 'room'); return true;
}
function shadowWalk(G) {
    if (!G.timer) return sp(G, 'LEILA', 'Not while those are looking. The shadow’s no good if someone’s watching it. Marcus first.');
    calm(G); pts(G, 'shadow', 4); snd(G, 'slow');
    say(G, 'Her fingers are cold. The four of you step into the shadow of a tank, and it’s deeper than it looks.\n\nIt’s like being under a coat in a dark hall when you were small and the grown-ups were talking. Something is very pleased to see you. It would like you to stay. Then you stumble out by the elevator, and it lets go of your sleeve last.');
    say(G, 'Marcus feeds the reader a card that was a playing card this morning. The panel shows two floors. He presses three. The doors open on a smell of nothing at all: Maya’s clean room.');
    sp(G, 'MARCUS', 'West for me and Leila. We’ll get your professor. You and Iris, east. Dock in fifteen minutes.');
    gone(G, 'marcus', 'leila'); mv(G, 'iris', 'l3'); return go(G, 'l3');
}
room('l3', { name: 'Level Three', pic: 'corridor', desc: 'White walls, white floor, a hum. You drew this. It’s eerie to find that you got the fire extinguisher right. West, Marcus and Leila are already gone. East, IRIS is beckoning.', exits: { e: [(G) => { mv(G, 'iris', 'station'); go(G, 'station'); }, 'the east wing', ['east', 'cells']], w: [(G) => say(G, 'That’s Marcus’s side. You promised you’d go east.'), 'the west wing'] } });
room('station', {
    name: 'East Wing, the Bend', pic: 'guards', acts: ['wait'], desc: (G) => 'The GUARD STATION. One desk, eleven screens. ' + (G.f.down11 ? 'Four men are asleep on the floor with half-eaten sandwiches.' : G.f.shift ? 'Two new guards have come in, and all four of them are looking into a paper bag.' : 'Two men, facing your way. The clock over them says 11:52.') + ' You and IRIS are flat against the wall.',
    exits: { e: [(G) => (G.f.down11 ? (mv(G, 'iris', 'ecell'), go(G, 'ecell')) : captured(G, 'You step out. You were going to be very quick.')), 'the cells', ['east', 'cell']] },
    on: { wait(G) { if (G.f.shift) return say(G, G.f.down11 ? 'They won’t sleep for ever.' : 'Don’t wait too long. There’s only so much in a sandwich.'); G.f.w11 = (G.f.w11 ?? 0) + 1; if (G.f.w11 < 2) return say(G, '11:53. One of them yawns. You try not to.'); G.f.shift = 1; pts(G, 'shift', 3); say(G, '11:55, on the dot. A door bangs, two more guards wander in, and somebody says “What’d you get?” Nobody in the room is looking at anything but a paper bag.'); emit(G, 'room'); } },
});
thing('guards11', 'guard station|guards|guard|screens|desk', 'the guard station', (G) => (G.f.down11 ? 'Snoring.' : G.f.shift ? 'Egg salad, by the look on their faces.' : 'They look bored. Bored isn’t blind.'), { at: 'station' });
room('ecell', {
    name: 'Outside Cell E-7', pic: 'runes', desc: (G) => (G.f.together ? 'Red light, on and off, slowly. The siren has a very calm voice. West, the way you came, and the LABS beyond.' : 'Seven RUNES round a white door marked E-7. Six agree with each other, and the seventh is a hair flat. It makes your eyes water. ' + (G.f.celldoor ? 'It was a hair flat. The door is open.' : 'Behind that door, a few feet away, is the person you’ve been talking to all this time.')),
    exits: (G) => (G.f.together ? { w: [(G2) => { gone(G2, 'iris'); go(G2, 'labs'); }, 'the labs', ['lab', 'west']] } : { in: [(G2) => (G2.f.celldoor ? go(G2, 'cellr') : say(G2, 'You put your hand on the door, and it puts your hand back.')), 'the cell', ['door', 'e7', 'cell e7']] }),
});
thing('runes', 'runes|rune|door|cell door', 'the runes', (G) => (G.f.celldoor ? 'Seven runes, all in tune. It’s almost pretty.' : 'Seven. One of them is lying.'), {
    at: 'ecell', hid: (G) => !!G.f.together, nature: 'It isn’t locked. It’s out of tune.',
    fizz: (G, i) => (i === 'force' || i === 'access' ? 'The runes drink it and swell. Your nose starts to bleed. Maya told you: you’ll want to break them. They like it.' : 'It slides off. The flat note goes on and on.'),
    on: { with: (G, a) => (a === 'quartz' ? (W.things.quartz.on.use(G), true) : false), use: (G) => say(G, 'Pushing is what it wants.') },
    enchant: { harmony: (G) => { if (G.f.celldoor) return say(G, 'It’s in tune.'); return has(G, 'quartz') ? W.things.quartz.on.use(G) : false; } },
});
room('cellr', { name: 'Cell E-7', pic: 'cell', desc: (G) => (G.f.together ? 'A cot, a drain, a camera, and nobody in it ever again if you’ve got anything to say about it.' : 'White. A cot, a drain, a camera. WILLOW BLACKWOOD has stood up. Auburn hair, hacked short on one side. Green eyes. She’s holding on to the wall with one hand. You’re wearing a tie. You don’t know why you’re wearing a tie.'), exits: { out: [(G) => (G.f.together ? go(G, 'ecell') : say(G, 'You didn’t come three thousand miles to leave without saying hello.')), 'the corridor', ['door']] } });
thing('willow', 'willow|willow blackwood', 'Willow', (G) => (G.ch === 11 ? 'She’s real. She’s got a bruise on one wrist in the shape of a cuff. She’s looking at you as though you might be a dream and she isn’t going to blink first.' : 'Auburn hair, green eyes, somebody else’s sweater. When she catches you looking she looks right back.'), { at: 'cellr', person: 1, on: { talk: (G) => { if (G.ch === 11 && !G.f.together) return talk(G, 'w1'); const h = W.chapters[G.ch].willow; return (h && h(G)) || willowAdvice(G); } } });
import { nextStep } from '../game.js';
function willowAdvice(G) { const s = nextStep(G); return sp(G, 'WILLOW', s ? s[0] : 'I’m right here.'); }
nodes({
    w1: { say: ['For a moment neither of you can think of a word. You’ve said thousands.'], opts: [['You’re real.', 'w2'], ['I brought shoes.', 'w2b', (G) => trust(G)], ['Willow. It’s Thomas.', 'w2']] },
    w2: { say: ['WILLOW: So are you. You’re wearing a TIE.'], opts: [['(Hold out your hand)', 'w3']] },
    w2b: { say: ['She looks at the boots somebody in Haven gave you, size seven, tied round your neck by the laces. She starts to laugh, and it goes wrong halfway, and she wipes her face on her sleeve.', 'WILLOW: You’re wearing a TIE.'], opts: [['(Hold out your hand)', 'w3', (G) => pts(G, 'shoes', 2)]] },
    w3: {
        do: (G) => { G.f.together = 1; G.f.silent = 1; fx(G, 'gold'); snd(G, 'harmony'); },
        say: ['She takes it.', 'You’ve been drinking from a dripping tap for weeks. This is the river. Every light on the level comes up white, and hums, and all the hair on your arms stands on end. The gold line isn’t a line any more. It’s just the two of you.', 'And then, naturally, all the alarms go off.', 'IRIS: Somebody felt that! EVERYBODY felt that! I’ll lead them off. No, I’m good at this. Go and get Gabriel!', 'She’s gone before you can argue.'],
        end: (G) => { pts(G, 'together', 10); energy(G, 10); trust(G, 2); mv(G, 'willow', 'inv'); snd(G, 'alarm'); clock(G, 'alarm', 13); checkpoint(G); emit(G, 'room'); },
    },
});
room('labs', { name: 'Research Corridor', pic: 'corridor', desc: 'Down the hall: LAB E-2, and in front of it four GUARDS in armor with their backs to a wall. This side of them, LAB E-1, dark, nobody watching it. WILLOW pulls you in behind a gurney.', exits: { n: [(G) => captured(G, 'Four guards. You’ve got a wooden disc and a bracelet. It’s over very quickly.'), 'lab E-2', ['e2']], e: ['lab1', 'lab E-1', ['e1']], w: ['ecell', 'the cells', ['cell']] } });
thing('fourguards', 'guards|guard', 'the guards', 'Rifles, and things that aren’t rifles.', { at: 'labs' });
room('lab1', { name: 'Lab E-1', pic: 'lab', desc: (G) => 'The room from your dream. Two CHAIRS, facing. Wires. WILLOW won’t look at them. ' + (has(G, 'oldphone') ? '' : 'On a bench under a lamp, tagged like evidence: a WHITE PHONE. ') + 'At the back, a door marked SUPPLY.', exits: { w: ['labs', 'the corridor'], e: ['supply', 'the supply room', ['supply', 'closet', 'supply door']] } });
thing('chairs', 'chairs|chair|wires|restraints', 'the chairs', 'Built for a pair. There’s a clipboard on one. SUBJECT B: WALKER, T. They’d already filled in your name.', { at: 'lab1' });
thing('oldphone', 'white phone|phone|other phone', 'the white phone', 'A white flip phone with an evidence tag: E-7, REMOTE CONTACT TRIAL 9. Gave it to subject and told her to reach out. No contact established, says the tag. That’s what she told them.', { at: 'lab1', get: true, on: { take(G) { if (has(G, 'oldphone')) return false; give(G, 'oldphone'); pts(G, 'oldphone', 3); trust(G); sp(G, 'WILLOW', 'That’s it. That’s my end. They told me to call one of theirs. And I shut my eyes and called you.'); emit(G, 'room'); } } });
room('supply', { name: 'Supply Room', pic: 'supply', desc: (G) => 'Shelves of tape and gloves. The shadow behind the door is much too thick, and then it’s LEILA, gray with tiredness, holding up GABRIEL by the belt. ' + (G.f.gabUp ? 'He’s on his feet, more or less.' : 'His eyes are open but there’s nobody at the desk.') + ' Behind the shelving is a service lift.', exits: { d: [(G) => { if (!G.f.gabUp) return say(G, 'He’s a dead weight. You’d get him as far as the door.'); calm(G); gone(G, 'leila'); sp(G, 'LEILA', 'Three’s my limit, and you’re four. Go. I’ll find Marcus. I’ve got the whole dark to do it in.'); say(G, 'The shadow shuts behind her like a drawer.'); go(G, 'dock'); }, 'the service lift', ['lift', 'elevator', 'dock']], w: ['lab1', 'the lab'] }, enter: (G) => { mv(G, 'gabriel', 'supply'); mv(G, 'leila', 'supply'); emit(G, 'room'); } });
W.chapters[11].gabriel = (G) => {
    if (G.room === 'supply') { if (G.f.gabUp) return sp(G, 'GABRIEL', 'I told you not to come. I wrote it down.'); G.f.gabUp = 1; pts(G, 'gabup', 4); fx(G, 'gold'); say(G, 'Willow puts two fingers on the pulse in his neck, and shuts her eyes, and asks his blood to hurry up. You hold her other hand and she’s twice as sure. He shudders. He coughs. Somebody comes back to the desk.'); sp(G, 'GABRIEL', 'I wrote it in the BOOK. Don’t come for me, I wrote. Did nobody read the book?'); emit(G, 'room'); return true; }
    if (G.room === 'dock') return sp(G, 'GABRIEL', G.f.dockdoor ? 'The net! Into the net!' : 'It’ll be locked down. The panel, there.');
    return false;
};
room('dock', { name: 'Loading Dock', pic: 'dock', desc: (G) => (G.f.dockdoor ? 'Fog, floodlights, a line of men in black. In front of them stands VOSS, silver hair without one strand out of place, and her left hand shines. Overhead: a CRANE, a cargo NET, and Gabriel edging toward the levers.' : 'Concrete, diesel, crates of fish food. A huge steel door, rolled down and locked, with a control PANEL. A CRANE on rails overhead runs out over the cliff. WILLOW and GABRIEL lean on each other.'), exits: (G) => (G.f.dockdoor ? { u: [intoNet, 'the net', ['cargo net', 'crane']] } : {}), enter: (G) => { mv(G, 'gabriel', 'dock'); mv(G, 'willow', 'inv'); checkpoint(G); } });
thing('panel', 'panel|control panel|controls|door', 'the control panel', 'Red light. LOCKDOWN. No slot, no keypad. Nothing to put a key in, even if you had one left.', { at: 'dock', hid: (G) => !!G.f.dockdoor, nature: 'It’s a door’s idea of a brain. All it does all day is open and shut.', on: { use: (G) => say(G, 'LOCKDOWN, it says. You’re out of keys. You haven’t got anything left but your bare hands. And hers.') }, enchant: { access: (G) => {
    G.f.dockdoor = 1; pts(G, 'dockdoor', 5); snd(G, 'unlock');
    say(G, 'No tool. No token. Just your palm on the steel, and then Willow’s hand comes down over yours. It’s like leaning on a door that somebody opens from the other side. The panel spits a spark. The great steel shutter starts to climb.');
    sp(G, 'WILLOW', 'We’re stronger together.'); say(G, 'Fog rolls in under it. Then light. Then a pair of very good shoes.'); snd(G, 'sting');
    G.f.voss = 1; mv(G, 'vossd', 'dock'); return talk(G, 'vd1');
} } });
thing('vossd', 'voss|helena voss|director voss|director', 'Director Voss', 'She isn’t angry. You could do something with angry. She’s interested.', { person: 1, on: { talk: (G) => sp(G, 'VOSS', G.ch === 12 ? 'I’m waiting, Mr. Walker.' : 'You’re tired, Mr. Walker. Let us look after you.') } });
nodes({
    vd1: { say: ['VOSS: Mr. Walker. And Ms. Blackwood. How convenient of you to bring yourselves together. It saves us such a lot of driving.'], opts: [['She’s leaving. They’re all leaving.', 'vd2'], ['You were one of us. What happened to you?', 'vd2b', (G) => trust(G)]] },
    vd2: { say: ['VOSS: A teacher. It’s always the quiet ones who read.', 'The metal hand comes up, and light runs between its fingers.'], end: (G) => { clock(G, 'voss', 5); emit(G, 'room'); checkpoint(G); } },
    vd2b: { say: ['It takes her a second longer to answer than it should.', 'VOSS: I ran out. I don’t intend for that to happen to anyone else. Take them, please.', 'The metal hand comes up, and light runs between its fingers.'], end: (G) => { clock(G, 'voss', 5); emit(G, 'room'); checkpoint(G); } },
});
thing('crane', 'crane|net|cargo net|levers', 'the crane', 'It’s for unloading boats, two hundred feet down. The cargo net is hanging just over your heads.', { at: 'dock', on: { use: (G) => (G.f.dockdoor ? intoNet(G) : say(G, 'It’d only take you as far as the door, and the door’s shut.')) } });
function intoNet(G) {
    if (!G.f.shield) return captured(G, 'You turn your back on her. She was rather hoping you would.');
    calm(G); G.f.net = 1; pts(G, 'net', 4); snd(G, 'zap');
    say(G, 'Somewhere inside the building a very large thing falls over, and all the lights turn green. “Marcus,” says Gabriel fondly, and throws himself on the levers. Voss looks round. It’s only half a second. You all jump.\n\nThe net snaps shut round you and goes up and OUT. The dock slides away underneath, then the fence, then the cliff. The second pulse goes by below your feet. You stop, swinging, with nothing under you but fog and the sound of rocks.');
    sp(G, 'GABRIEL', 'I’ve got the release. You’ve got the disc. Too soon and she’ll track where it took us. Too late and, well. ON MY MARK.');
    gone(G, 'vossd', 'gabriel'); go(G, 'net'); clock(G, 'count', 5); checkpoint(G); return true;
}
room('net', { name: 'Hanging Over the Pacific', pic: 'net', acts: ['wait'], desc: 'A cargo net on a hook. Gunfire, a bit wild. Willow’s hair is in your mouth. The WOODEN DISC is in your hand.', exits: {}, on: { jump: (G) => say(G, 'That’s coming. Wait for it.'), wait: () => true } });
W.things.disc.on.use = (G) => {
    if (G.ch === 10) return say(G, 'Save it. It only has so much in it.');
    if (G.room !== 'net') return say(G, 'It’s for getting out. You haven’t finished getting in.');
    if (G.timer.n > 1) return captured(G, 'There’s a wrench, and a smell of somebody’s kitchen, and you land in a heap on a beach. It’s the right beach. It’s also lit up like a ballpark. She had all the time in the world to see where it was pointing.');
    calm(G); gone(G, 'disc', 'bracelet'); give(G, 'bracelet'); pts(G, 'disc', 8); fx(G, 'gold'); snd(G, 'enchant');
    say(G, 'You’re falling. The disc was made for one. Willow says something you don’t hear and it burns gold from rim to rim, and all three of you go through the eye of a needle, over an old oak step two hundred years deep, and...\n\nShingle. Cold. A cove, half a mile down the coast. The disc is a ring of charcoal in your hand.\n\nThere’s a boat. There’s nobody else. You wait for Iris, and Marcus, and Leila as long as you dare, and then for longer than that. Then there are lights on the cliff path, and shots in the water, and Gabriel says “Now,” very gently, and you go.');
    return begin(G, 12);
};

/* ================= CHAPTER 12 ================= */
chapter(12, {
    title: 'Face to Face',
    start(G) { learn(G, 'cold', 'force', 'concealment'); gone(G, 'token'); mv(G, 'gabriel', 'boat'); mv(G, 'willow', 'boat'); G.f.together = 1; say(G, 'A mile out, the engine coughs twice, says something under its breath, and dies.'); go(G, 'boat'); clock(G, 'boats', 9); },
    gabriel: (G) => sp(G, 'GABRIEL', G.f.surge ? 'Row!' : G.f.fogged && !G.f.chilled ? 'Fog’s no good against heat cameras. We’re the only warm thing out here.' : 'Ten minutes! I need ten minutes. Can you two do something about the visibility?'),
    timers: {
        boats(G, n) {
            if (n === 6) say(G, 'Engines, out in the dark. Two boats. Three.', 'warn'); else if (n === 3) say(G, 'A searchlight comes across the water like a stick feeling for a step.', 'warn');
            else if (n <= 0) captured(G, 'A loudhailer. A boathook. Blankets, even. They’re very well organised.');
        },
        heli(G, n) { if (n === 2) sp(G, 'VOSS', 'I admire your determination, Mr. Walker. I shall be sorry to sedate it.'); else if (n <= 0) captured(G, 'Men come down on ropes. It hardly rocks the boat.'); },
    },
    surge(G) {
        if (G.timer?.id !== 'heli') return say(G, 'You could let it all go at once. You’d get one chance at it. Not until they’re close.');
        G.f.surge = 1; calm(G); gone(G, 'bracelet', 'vossd'); G.energy = 1; pts(G, 'surge', 10); trust(G); snd(G, 'surge'); fx(G, 'gold');
        say(G, '“It’ll hurt,” says Willow. “I know,” you say. You put the bracelet between your palms and hers, and stop holding anything back.\n\nIt goes round and round between you, faster than you can follow, and when there’s nowhere else for it to go you let it out. The bracelet bursts. A ring of gold goes across the sea in every direction.\n\nEvery light goes out. Every engine stops. For half a second it’s so quiet that you can hear the helicopter thinking about it. Then it settles onto the water on its floats, quite slowly, like a big disappointed bird. All the plankton in the bay has lit up blue.\n\nYou’ve been struck by lightning. So has Willow. She’s grinning.');
        sp(G, 'GABRIEL', 'That was our engine as well, by the way. OARS!');
        say(G, 'On the skid of the helicopter stands a woman in a gray coat, wet to the knees. She isn’t shouting. She’s taking notes.'); emit(G, 'room'); checkpoint(G); return true;
    },
    steps: [
        [(G) => G.room === 'boat' && G.timer?.id !== 'heli' && !G.f.surge && G.energy < 2, 'Take my hand. FOCUS.', 'focus'],
        [(G) => G.room === 'boat' && !G.f.fogged, 'The fog. It’s halfway to hiding us already.', 'enchant fog with concealment'],
        [(G) => G.room === 'boat' && !G.f.chilled, 'They’ve got heat cameras. The sea could be colder. A lot colder.', 'enchant sea with cold'],
        [(G) => G.room === 'boat' && G.timer?.id === 'heli' && G.energy < 4, 'Take my hand. FOCUS.', 'focus'],
        [(G) => G.room === 'boat' && G.timer?.id === 'heli', 'Everything we’ve got, all at once, through the bracelet.', 'enchant bracelet with force'],
        [(G) => G.room === 'boat', 'Away from the light. What does the compass say?', 'row northwest'],
        [() => true, 'He’s waiting for you to say something.', 'talk to hector'],
    ],
});
room('boat', {
    name: 'Adrift, the Pacific', pic: 'boat', desc: (G) => (G.f.surge ? 'Black water, blue sparks in it at every ripple. Three dead boats and a drowned helicopter. A COMPASS, spinning down. OARS. East: the lighthouse, going round.' : 'A twelve-foot boat, and an ocean. Some FOG lying about in rags. The SEA slaps at the boards. GABRIEL is head down in the engine. WILLOW is next to you, in an old coat, looking up: she hasn’t seen the sky in six months.' + (G.timer?.id === 'heli' ? ' It’s got a helicopter in it. VOSS is standing in the door.' : '')),
    exits: (G) => (G.f.surge ? { w: [(G2) => rowNW(G2), 'northwest', ['north west', 'nw']], e: [(G2) => captured(G2, 'You row toward the lights. They turn out to be exactly the lights you’d think.'), 'east to the lights', ['shore', 'lights']], s: [(G2) => say(G2, 'You row south till your hands bleed, and find a bell buoy. You row for another hour, and find it again.'), 'south', ['s']] } : {}),
    on: { row: (G, a, b, phrase) => false },
});
thing('fog', 'fog|mist', 'the fog', (G) => (G.f.fogged ? 'You could cut it into blocks and build with it.' : 'Rags of it. It’d hide you if there were more.'), { at: 'boat', hid: (G) => !!G.f.surge, nature: 'It hides things. It’s all it’s ever done.', enchant: { concealment: (G) => {
    if (G.f.fogged) return say(G, 'It’s as thick as it goes.'); G.f.fogged = 1; pts(G, 'fogged', 5); say(G, 'Willow’s palm against yours. You think of being overlooked; she thinks of it LOUDER. The rags draw together and thicken and shut over you like a lid. You can’t see the bow.'); sp(G, 'GABRIEL', 'You’ve made a microclimate. Do you know you’ve made a micro... never mind. They’ll have heat cameras.');
} } });
thing('sea', 'sea|water|ocean|pacific', 'the sea', 'Fifty-one degrees, in the dark, and a mile deep.', { at: 'boat', hid: (G) => !!G.f.surge, nature: 'Deep down it’s colder than anything alive.', enchant: { cold: (G) => {
    if (!G.f.fogged) return say(G, 'The water smokes. But anyone with eyes could still see you. Hide first.');
    if (G.f.chilled) return say(G, 'There’s ice on the oars.'); G.f.chilled = 1; pts(G, 'chilled', 5); snd(G, 'slow');
    say(G, 'You ask the deep water to come up and look around. It comes. The boat heaves. Frost runs along the gunwale, and your breath goes white, and on somebody’s screen out there a small warm smudge goes out.');
    sp(G, 'WILLOW', 'Is it always like this? For... what he called us?'); say(G, '“I don’t know,” you say. “I’ve only ever done it with you.”');
    say(G, 'And then the fog goes white from above, and flattens, and tears.', 'warn'); snd(G, 'heli'); mv(G, 'vossd', 'boat');
    calm(G); return talk(G, 'vh1');
} } });
nodes({
    vh1: { say: ['VOSS: Thomas Walker. Willow Blackwood. This is Director Voss. You can be seen from ORBIT, the two of you. Your position is untenable. Surrender, and nobody will be harmed.'], opts: [['Don’t answer her. (Look at Willow)', 'vh2', (G) => trust(G)], ['Let these two go and I’ll come with you.', 'vh1b']] },
    vh1b: { say: ['WILLOW: No. No! I didn’t get out of there so that you could get IN.', 'VOSS: Touching. But I need the set.'], end: (G) => talk(G, 'vh2') },
    vh2: { say: ['Gabriel’s got the engine running, and it won’t matter: three boats and a helicopter. Everything they have runs on electricity. You look at the bracelet on your wrist. You look at Willow. She’s already nodding.'], end: (G) => { clock(G, 'heli', 5); energy(G, 4); emit(G, 'room'); checkpoint(G); } },
});
thing('compass12', 'compass', 'the compass', (G) => (G.f.surge ? 'The needle goes round twice, sulks, and settles. There’s a scrap of tape on the glass in Elena’s handwriting: HECTOR: NORTHWEST.' : 'It points north. There’s a scrap of tape on the glass: HECTOR: NORTHWEST.'), { at: 'boat' });
thing('oars', 'oars|oar', 'the oars', 'Two. You take one and Willow takes the other.', { at: 'boat', hid: (G) => !G.f.surge, on: { use: (G) => say(G, 'Which way? You’d better pick right. Look at the compass.') } });
function rowNW(G) { pts(G, 'rownw', 4); energy(G, 6); say(G, 'You row. After a while you find you’ve got the same stroke. Gabriel hums something, dreadfully. The light gets smaller behind you, and goes round, and round.\n\nTowards dawn there’s a lantern, and under the lantern a man.'); return go(G, 'hector'); }
room('hector', { name: 'Fishing Village, Before Dawn', pic: 'harbor', desc: 'Nets, gulls, one lamp. HECTOR is sixty-odd and looks like something the sea had carved for practice. He’s looking from you to Willow, and back.', exits: { n: [(G) => W.things.hector.on.talk(G), 'the truck'] } });
thing('hector', 'hector|fisherman|man', 'Hector', 'Hands like rope. He hasn’t asked a question yet, and he doesn’t look as if he’s going to.', { at: 'hector', person: 1, on: { talk(G) { return talk(G, 'he1'); } } });
nodes({ he1: { say: ['HECTOR: You’re late. The radio’s been going mad. Something out there turned off half the coast guard.'], opts: [['That was us. Sorry.', 'he2'], ['Did anybody else come? Three people?', 'he2b', (G) => trust(G)]] }, he2b: { say: ['He shakes his head, and he’s sorry about it.'], end: (G) => talk(G, 'he2') }, he2: { say: ['HECTOR: So it’s true, then. The two of you. Huh. My grandmother told me about such.', 'HECTOR: Truck’s there. Fish on top. Don’t breathe through your nose.'], end: (G) => { pts(G, 'ch12', 3); begin(G, 13); } } });

/* ================= CHAPTER 13 ================= */
chapter(13, {
    title: 'The Truth',
    start(G) { mv(G, 'gabriel', 'coast'); mv(G, 'willow', 'coast'); gone(G, 'vossd'); if (!has(G, 'oldphone')) G.f.noold = 1; say(G, 'A house on stilts among dripping spruce, four hours inland by back roads and mackerel. You’ve slept. You’ve washed. In the next room somebody who used to be words on a screen is walking about in socks.'); go(G, 'coast'); },
    gabriel(G) {
        if (!G.f.files) { G.f.files = 1; mv(G, 'file1', 'coast'); mv(G, 'file2', 'coast'); mv(G, 'file3', 'coast'); mv(G, 'file4', 'coast'); pts(G, 'files', 2); sp(G, 'GABRIEL', 'I said I’d tell you. Four files. I copied them when I left, and I’ve been hoping ever since that nobody would ever need to read them. Read them in any order. It doesn’t help.'); emit(G, 'room'); return true; }
        const left = [1, 2, 3, 4].filter((i) => !G.f['r' + i]).length;
        if (left) return sp(G, 'GABRIEL', left === 4 ? 'They won’t bite. Well.' : 'Finish them. Then shout at me.');
        if (!G.f.asked13) return talk(G, 'tr1');
        return sp(G, 'GABRIEL', 'Go to her. I’m a scientist. I’m no use for this part.');
    },
    willow: (G) => (G.f.asked13 ? talk(G, 'tw1') : G.f.files ? sp(G, 'WILLOW', 'I’ve read two of them already. Go on. I want to see your face.') : talk(G, 'tw0')),
    steps: [
        [(G) => !G.f.sock && !G.f.files, 'You’ve never just... sat in a room with her. Say something.', 'talk to willow'],
        [(G) => !G.f.files, 'Gabriel has a satchel he keeps not opening.', 'talk to gabriel'],
        [(G) => !G.f.r1, 'Start at the beginning.', 'read gray file'],
        [(G) => !G.f.r2, 'The chart.', 'read blue chart'],
        [(G) => !G.f.r3, 'This one’s got your name on it.', 'read red file'],
        [(G) => !G.f.r4, 'And the last.', 'read black file'],
        [(G) => !G.f.asked13, 'Have it out with him.', 'talk to gabriel'],
        [() => true, 'She’s at the window, with her back to you.', 'talk to willow'],
    ],
});
room('coast', { name: 'House in the Spruces', pic: 'coast', desc: (G) => 'A table, a lamp, rain on a tin roof. ' + (G.f.asked13 ? 'WILLOW is at the window with her arms folded, looking out at nothing. GABRIEL has discovered something that needs doing to the stove.' : 'WILLOW has her feet up on the stove and is eating toast as though it might be taken away. GABRIEL has a satchel in his lap.') + (G.f.files ? ' On the table: a GRAY FILE, a BLUE CHART, a RED FILE, a BLACK FILE.' : ''), exits: {} });
const file = (id, n, names, short, p, text) => thing(id, names, short, 'It’s stamped CLASSIFIED in two places.', { on: { x: (G) => { if (!G.f[n]) { G.f[n] = 1; pts(G, n, p); } return say(G, text); }, use: (G) => W.things[id].on.x(G), take: (G) => W.things[id].on.x(G) } });
file('file1', 'r1', 'gray file|file|folder|gray', 'the gray file', 2, 'PROJECT GRIMOIRE: A HISTORY. Set up in 1952 to look into odd reports. For thirty years it wrote things down and bothered no one. Then in 1983 a frightened boy in Ohio set fire to a gymnasium, and somebody used the words “protective custody”. After that there was no going back.\n\nYou’ve taught this. Different names, same file.');
file('file2', 'r2', 'blue chart|chart|blue', 'the blue chart', 2, 'It’s a drawing of something under the world. Gabriel’s handwriting: “the substrate?” Points of light, and lines between them, as if everybody who had ever lost something hung in the same dark, humming, and now and then two of them hummed the same note.\n\nOne of the lines is in gold pencil. It goes from Virginia to Oregon.');
file('file3', 'r3', 'red file|red', 'the red file', 3, 'WALKER, T. Your whole life in nine pages. “Subject’s late wife exhibits retrospective markers for latent amplification. Bond of eleven years. On her death the pattern was left OPEN, like a lock with the key gone. Subject B-7 (BLACKWOOD) is a close match for the missing key.”\n\nYou read it twice. Then you put it down on the table, face down, very exactly, in line with the edge.');
file('file4', 'r4', 'black file|black', 'the black file', 3, 'PAIRS, ARTIFICIAL. Photographs, in twos. They took strangers and gave them matching griefs. There’s a list of how they did it, and a list of how long each pair lasted. The longest is nineteen days.\n\nAt the bottom, in a different ink: “A natural pair would settle the matter. H.V.”');
nodes({
    tw0: { do: (G) => { G.f.sock = 1; }, say: ['WILLOW: It’s strange, isn’t it? Being in the same room.'], opts: [['Very strange. And also not at all.', 'tw0b', (G) => trust(G)], ['I keep wanting to text you.', 'tw0b', (G) => trust(G)]] },
    tw0b: { say: ['WILLOW: What was it like, your end? That first night?'], opts: [['Terrifying. I thought I was losing my mind.', 'tw0c'], ['It was the first thing that had happened in three years.', 'tw0c', (G) => trust(G)]] },
    tw0c: { say: ['WILLOW: They gave me a phone and told me who to call. And I shut my eyes and thought, not them. Anybody. Somebody KIND.', 'She looks at her toast.', 'WILLOW: Gabriel’s been holding that bag for an hour. I think we should make him open it.'], end: (G) => { pts(G, 'sock', 3); } },
    tr1: { do: (G) => { G.f.asked13 = 1; pts(G, 'asked13', 3); }, say: ['You ask him how long he’s known.'], opts: [['You let me think it was fate.', 'tr2'], ['Did Voss make this happen?', 'tr2']] },
    tr2: { say: ['GABRIEL: No. She wanted it. She’d have done anything to arrange it. But nobody arranged you. You had an empty place in the shape of someone, and Willow reached out in the dark, and that’s where her hand went. That’s all I know. The rest is just numbers.', 'WILLOW: So it’s physics.', 'She gets up and goes to the window.', 'WILLOW: I’m the key that fits. That’s what it says. I’m the right SHAPE.'], end: (G) => emit(G, 'room') },
    tw1: { say: ['WILLOW: What if that’s all it is? What if everything you feel is just an echo of what you felt for her?'], opts: [
        ['What I feel for you is yours. Sarah would be the first to say so.', 'tw2', (G) => { trust(G, 2); pts(G, 'yours', 5); }],
        ['Does it matter how it started?', 'tw2', (G) => { trust(G); pts(G, 'yours', 5); }],
        ['I don’t know. I honestly don’t know yet.', 'tw2c', (G) => pts(G, 'yours', 5)]] },
    tw2c: { say: ['WILLOW: That’s the worst answer. It’s the only one I’d have believed.'], end: (G) => talk(G, 'tw2') },
    tw2: { say: ['She turns round. Her eyes are wet, and she’s cross about it.', 'You tell her the empty place may be why the phone rang. It isn’t why you answered. You could have put it in the trash. She could have stopped texting a man who told her she was probably evil. Nobody made either of you do the next thing, or the next.', 'WILLOW: You did say that.', '“I said ‘supposed to be’.”', 'WILLOW: Tell me about her. Sarah. Not the file. What was she LIKE?', 'You tell her. It takes most of the night. It’s the first time that it hasn’t felt like putting something down.'], end: (G) => { pts(G, 'ch13', 3); begin(G, 14); } },
});

/* ================= CHAPTER 14 ================= */
chapter(14, {
    title: 'Awakening',
    start(G) { gone(G, 'file1', 'file2', 'file3', 'file4', 'oldphone'); mv(G, 'gabriel', 'training'); mv(G, 'willow', 'training'); learn(G, 'light', 'connection'); say(G, 'Gabriel has cleared out the boat shed and put down gym mats. He’s got a clipboard. He’s been wanting to use a clipboard for years.'); go(G, 'training'); },
    gabriel: (G) => sp(G, 'GABRIEL', !G.f.t1 ? 'Something simple. Join hands. A little light, that’s all.' : !G.f.t2 ? 'Now change it. Don’t re-enchant it. Just both of you think of something better. FOCUS.' : !G.f.t3 ? 'The pendants. One idea, two objects. If I’m right... well, let’s see if I’m right.' : 'That’s enough for one day. For one lifetime, possibly.'),
    willow: (G) => (G.room === 'deck' ? talk(G, 'pa1') : false),
    steps: [
        [(G) => !G.f.t1, 'Same as Colorado. A stone, and what it’s never had.', 'enchant gray stone with light'],
        [(G) => !G.f.t2, 'He wants us to change it. Take my hand. FOCUS.', 'focus'],
        [(G) => !G.f.t3, 'Two pendants. What if they were one thing?', 'enchant pendants with connection'],
        [(G) => G.room === 'training', 'Let’s get some air.', 'go deck'],
        [() => true, 'Something’s on her mind.', 'talk to willow'],
    ],
});
room('training', { name: 'The Boat Shed', pic: 'training', desc: (G) => 'Mats, lamplight, a smell of varnish. GABRIEL and his clipboard. WILLOW sits cross-legged opposite you. Between you there’s a GRAY STONE' + (G.f.t2 ? ', wearing a slow spiral of gold light,' : '') + ' and two silver PENDANTS.', exits: { out: [(G) => (G.f.t3 ? (mv(G, 'willow', 'deck'), go(G, 'deck')) : sp(G, 'GABRIEL', 'We’re not finished. Science, please.')), 'the deck', ['outside']] },
    on: { focus(G) { if (!G.f.t1 || G.f.t2) return false; G.f.t2 = 1; energy(G, 4); fx(G, 'gold'); snd(G, 'harmony'); pts(G, 't2', 4); say(G, 'You think of lamplight. She thinks of October. The blue goes out of the stone and it fills up slowly with gold, and then the gold lifts off it and stands in the air between you, turning, a spiral like a shell or a staircase.\n\nYou ought to be exhausted. You feel as if you’d just had breakfast.'); sp(G, 'GABRIEL', 'It’s feeding you back. Do you see why she wants it? Do you see why she can’t have it?'); emit(G, 'room'); } } });
thing('gstone', 'gray stone|stone|river stone', 'the gray stone', (G) => (G.f.t2 ? 'Gold, and turning.' : 'You’ve come a long way since the last one.'), { at: 'training', nature: 'A stone. It’s never had this.', enchant: { light: { cost: 1, do: (G) => { if (G.f.t1) return say(G, 'It’s lit.'); G.f.t1 = 1; pts(G, 't1', 3); say(G, 'You hardly touch it. It used to be like pushing through fog. With Willow’s hands in yours it’s like opening a curtain. Blue light, clear and steady, to the corners of the shed.'); sp(G, 'GABRIEL', 'Off the scale. I’ll need another scale. Now, change it.'); emit(G, 'room'); } } } });
thing('pendants', 'pendants|pendant|discs', 'the pendants', (G) => (G.f.t3 ? 'One’s round your neck, one’s round hers. Yours is warm. It’s her pulse.' : 'Two silver discs on two chains. Blank.'), { at: 'training', two: 0, nature: 'Two of them, made from one piece of silver.', enchant: { connection: { cost: 2, do(G) {
    if (!G.f.t2) return say(G, 'They stir. But Gabriel’s waving his clipboard. “The stone! The stone first!”'); if (G.f.t3) return say(G, 'They’re one thing already.');
    G.f.t3 = 1; pts(G, 't3', 7); fx(G, 'gold'); snd(G, 'thread'); trust(G); say(G, 'Two of them; one idea. They light together, and the light isn’t blue and it isn’t gold. It’s violet. It’s a color neither of you has.\n\n“Let go of each other,” says Gabriel. You let go. You walk to the far end of the shed. She breathes on hers, and yours fogs over.'); sp(G, 'WILLOW', 'It’s the phone. We’ve made the phone. On PURPOSE.');
    sp(G, 'GABRIEL', 'One object, in two places. Nobody has ever... I need to sit down.'); emit(G, 'room');
} } }, on: { use: (G) => (G.f.t3 ? say(G, 'Thump, thump. Hers.') : false) } });
room('deck', { name: 'The Deck, Night', pic: 'deck', desc: 'It’s stopped raining. The stars are out, all of them. WILLOW is leaning on the rail.', exits: { in: ['training', 'the shed'] } });
nodes({
    pa1: { say: ['WILLOW: He says it goes on growing. He used the word “godlike”, and then he cleaned his glasses for about five minutes.'], opts: [['Does that frighten you?', 'pa2'], ['It frightens me.', 'pa2', (G) => trust(G)]] },
    pa2: { say: ['WILLOW: She was one of us. Voss. She just wanted a bit more, and she had good reasons. I want a rule, Thomas. While we’re still small enough to make one.'], opts: [['We only ever use it to protect people. Never to rule them.', 'pa3', (G) => { G.f.pact = 1; trust(G, 2); pts(G, 'pact', 5); }], ['We use it for whatever we have to.', 'pa3b', (G) => { G.f.pact = 0; pts(G, 'pact', 5); }]] },
    pa3b: { say: ['She looks at you for a while.', 'WILLOW: That’s what I’m afraid of. I’ll be the rule, then. I’ll tell you when.'], end: (G) => talk(G, 'pa4') },
    pa3: { say: ['She holds out her little finger. You haven’t done this since second grade. You hook yours round it.', 'WILLOW: That’s binding. I’m a witch, I should know.'], end: (G) => talk(G, 'pa4') },
    pa4: { say: ['You stand there and look at the stars. In a minute one of you will say something about going in.', 'Every light in the house goes red.', 'GABRIEL: PERIMETER! Bags! Jeep! Two minutes!'], end: (G) => { snd(G, 'alarm'); pts(G, 'ch14', 2); begin(G, 15); } },
});
