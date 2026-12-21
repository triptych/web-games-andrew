// Chapters 1 to 5: the yard sale, the voice, the decision, the road, the hunter.
import { room, thing, nodes, chapter, say, sp, ph, snd, fx, go, talk, has, mv, give, gone, pts, energy, trust, learn, clock, calm, die, begin, checkpoint, here, emit } from '../core.js';

/* ---------- things that stay with you ---------- */
thing('phone', 'flip phone|phone|cell phone|cellphone|blue phone', 'the blue flip phone',
    (G) => (G.f.contact ? 'Metallic blue, scratched, no battery, no charger, no service. It glows anyway, like something breathing.' : 'A flip phone, the kind everyone had fifteen years ago. Metallic blue, scratched. The screen is dark. It is heavier than it ought to be.'),
    { on: { use: (G) => (G.f.contact ? false : say(G, 'You hold down the power button. Nothing. No battery, no charge. “What did you expect?” you ask yourself, out loud.')) } });
thing('watch', 'wristwatch|watch', 'your wristwatch', 'A plain steel wristwatch. Sarah bought it for your first day of teaching, so you would stop asking the students what time it was.', {
    at: 'inv', nature: 'It ticks against your pulse. It has only ever been about one thing.',
    enchant: { time: { cost: 3, do: (G) => say(G, 'The second hand slows, for a breath, and lets go again. Better to keep that for when you need it.') } },
});
thing('ring', 'wedding ring|sarahs ring|sarah ring|rings|gold ring', 'Sarah’s wedding ring', (G) => (has(G, 'ring') ? 'Two gold rings on one chain, hers and yours, warm against your chest.' : 'A thin gold band. You have not touched it in months. It is warm, as if someone had just taken it off.'));

/* ================= CHAPTER 1 ================= */
chapter(1, {
    title: 'The Yard Sale',
    start(G) {
        G.f.anniversary = 1;
        say(G, 'Millfield, Virginia. Sunday, half past one. Three years to the day since Sarah died, and the church parking lot is full of people being careful with you.');
        go(G, 'lot');
    },
    steps: [
        [(G) => G.room === 'lot', 'There’s a hand-painted sign on the corner. The alternative is going home.', 'go maple street'],
        [(G) => G.room === 'sale' && !G.f.saleWoman, 'The old woman running the sale is watching you. Talk to her.', 'talk to woman'],
        [(G) => G.room === 'sale' && !has(G, 'phone'), 'Something on the odds-and-ends table is not like the rest.', 'take phone'],
        [(G) => G.room === 'sale', 'Time to go home.', 'go home'],
        [(G) => !G.f.night && !G.f.graded && G.room === 'kitchen', 'There are essays to grade. There are always essays to grade.', 'use essays'],
        [(G) => !G.f.night && !G.f.graded, 'The essays are in the kitchen.', 'go kitchen'],
        [(G) => !G.f.night && G.room === 'kitchen', 'It’s nine o’clock. Go up to bed.', 'go bedroom'],
        [(G) => !G.f.night && G.room === 'living', 'It’s late. Bed is through the kitchen.', 'go kitchen'],
        [(G) => !G.f.night, 'Try to sleep.', 'sleep'],
        [(G) => G.room === 'bedroom', 'Blue light, coming from downstairs.', 'go kitchen'],
        [(G) => G.room === 'living', 'The light is in the kitchen.', 'go kitchen'],
        [() => true, 'The phone is ringing with light. Pick it up.', 'take phone'],
    ],
});
room('lot', {
    name: 'First Methodist Church, Parking Lot', pic: 'church',
    desc: 'The congregation breaks up into the bright afternoon, all pats on the shoulder and invitations you will decline. White steeple, old oaks. Your collar is too tight. MRS. ABERNATHY is bearing down on you. A SIGN on the corner points along Maple Street.',
    exits: { e: ['sale', 'Maple Street'], w: [(G) => say(G, 'You get as far as the car door. Home is the photographs, and the half of the closet that is still hers. A short detour, then.'), 'your car'] },
});
thing('abernathy', 'mrs abernathy|abernathy|widow', 'Mrs. Abernathy', 'Silver-haired, widowed, and determined that you will not become a hermit.', { at: 'lot', person: 1, on: { talk: (G) => (G.f.abernathy ? sp(G, 'MRS ABERNATHY', 'Saturday, dear. Six o’clock. I won’t say it again until I see you next.') : talk(G, 'aber')) } });
thing('saleSign', 'sign|yard sale sign|colorful sign', 'the sign', 'YARD SALE TODAY! And an arrow, painted by a child or by somebody in a great hurry.', { at: 'lot' });
nodes({
    aber: {
        do: (G) => { G.f.abernathy = 1; },
        say: 'MRS ABERNATHY: Thomas, we’re having a few people over next Saturday. Nothing fancy. You should join us.',
        opts: [
            ['Thank you, but I have papers to grade.', 'aber2'],
            ['Maybe. I’ll think about it.', 'aber3', (G) => { trust(G); pts(G, 'maybe', 2); }],
        ],
    },
    aber2: { say: ['Practiced and smooth. End of semester rush, you add.', 'MRS ABERNATHY: Another time, then.', 'You watch her go, and feel the guilt settle like a stone. Sarah would have said yes for both of you.'] },
    aber3: { say: ['It is out of your mouth before the excuse can get there.', 'MRS ABERNATHY: Well! I’ll set a place.', 'Sarah would have said yes for both of you. It’s nearly the same thing.'] },
});
room('sale', {
    name: 'Yard Sale on Maple Street', pic: 'sale',
    desc: 'You have passed this little Victorian a thousand times and never seen it. TABLES cover the lawn in neat rows: books, kitchenware, a one-eyed bear. An old WOMAN with a cloud of white hair is watching you as though you were the item for sale.',
    exits: { w: [(G) => { if (!has(G, 'phone')) return say(G, 'You could go. But nobody is waiting for you there, and the old woman has not finished looking at you.'); homeward(G); }, 'home', ['house']] },
});
function homeward(G) {
    say(G, 'You walk back to the car. The phone gets heavier in your pocket with every step, like a child that wants to be carried and also wants to be put down.');
    mv(G, 'phone', 'kitchen');
    go(G, 'kitchen');
    say(G, 'Keys on the counter. Then, almost as an afterthought, the phone beside them.');
}
thing('tables', 'tables|table|books|bear|kitchenware|odds and ends', 'the tables', (G) => (G.f.saleWoman ? 'Odds and ends: jewelry boxes, picture frames, vintage postcards of places nobody goes. And a blue flip PHONE.' : 'Castoffs, in rows. You pick up a plate and put it down. You have bought nothing new for the house in three years, as if it might crowd her out.'), { at: 'sale' });
thing('saleWoman', 'old woman|woman|elderly woman|lady', 'the old woman', 'Tiny. White hair like a dandelion clock. Eyes that know rather too much about you for a stranger’s.', {
    at: 'sale', person: 1, on: {
        talk(G) {
            if (G.f.saleWoman) return sp(G, 'OLD WOMAN', has(G, 'phone') ? 'Sometimes the things we think are broken still have a purpose. We only need to find the right connection.' : 'Go on. Pick it up. It won’t bite you. Not yet.');
            G.f.saleWoman = 1; mv(G, 'phone', 'sale');
            sp(G, 'OLD WOMAN', 'I think perhaps you’re looking for something, even if you don’t know it yet.');
            say(G, 'She beckons you to a table you’d swear was not there before. Jewelry boxes. Postcards. And among them, a blue flip PHONE.');
        },
    },
});
Object.assign(phoneOn(), {
    take(G) {
        if (G.ch === 1 && G.room === 'sale' && !has(G, 'phone')) {
            give(G, 'phone'); snd(G, 'take'); pts(G, 'phone', 5);
            say(G, 'For a moment you could swear it buzzes against your palm, like the ghost of a notification.');
            sp(G, 'OLD WOMAN', 'That’s an odd one. No charger, I’m afraid. Take it, free of charge. There’s something about the way you’re holding it. As if it belongs with you.');
            return;
        }
        if (G.ch === 1 && G.f.night && G.room === 'kitchen') return firstCall(G);
        return false;
    },
    x: (G) => (G.ch === 1 && G.f.night && G.room === 'kitchen' ? firstCall(G) : false),
    use: (G) => (G.ch === 1 && G.f.night && G.room === 'kitchen' ? firstCall(G) : G.f.contact ? phoneUse(G) : say(G, 'You hold down the power button. Nothing. No battery, no charge. “What did you expect?” you ask yourself, out loud.')),
});
function phoneOn() { return W_things().phone.on; }
import { W } from '../core.js';
function W_things() { return W.things; }

room('kitchen', {
    name: (G) => (G.ch === 1 && G.f.night ? 'Your Kitchen, 2:17 AM' : 'Your Kitchen'), pic: 'kitchen',
    desc: (G) => {
        if (G.ch === 1) return G.f.night ? 'The PHONE lies where you left it, and it is awake. Its screen throws a slow blue pulse across the granite. It has no battery. It cannot be doing that.' : 'Clean, still, preserved. The house has the feel of a museum with one exhibit. A FRIDGE with not much in it, and on the island a stack of student ESSAYS. The living room is north; the stairs go up.';
        if (G.ch === 2) return G.f.circle ? 'Morning. The library BOOKS you left in a stack are standing in a perfect circle on the table. In the middle of the circle lies Sarah’s wedding RING. You did not do that.' : 'Evening. Your LAPTOP is open on the table beside a stack of library BOOKS on witchcraft. The librarian raised an eyebrow. The PHONE lies next to them, where you can see it.';
        return (G.timer ? 'The doorbell again. A flashlight moves behind the blind.' : 'A legal pad covered in Willow’s directions.') + (has(G, 'maps') ? '' : ' A stack of road MAPS.') + (has(G, 'kit') ? '' : ' The first aid KIT, down from its shelf.') + (has(G, 'ring') ? '' : ' Sarah’s RING is on the table where it put itself this morning.') + ' The back DOOR leads out to the yard.';
    },
    exits: (G) => ({ n: ['living', G.ch === 3 ? 'Sarah’s studio' : 'the living room', ['living', 'studio']], u: ['bedroom', 'the bedroom', ['upstairs', 'bed']], ...(G.ch === 3 ? { e: [outBack, 'the back door', ['back', 'yard', 'outside']] } : {}) }),
    on: { sleep: (G) => (G.ch === 1 && !G.f.night ? say(G, 'Upstairs. You have not yet sunk to sleeping on the granite.') : false) },
});
thing('fridge', 'fridge|refrigerator|leftovers|takeout|dinner|food', 'the fridge', 'Friday’s takeout, a lemon, and condiments from another administration.', { hid: (G) => G.ch !== 1 || !!G.f.night, at: 'kitchen', on: { use: (G) => { if (G.f.fed) return say(G, 'You’ve eaten. More or less.'); G.f.fed = 1; pts(G, 'dinner', 1); say(G, 'You eat Friday’s takeout standing up. Your eyes keep going back to the phone.'); } } });
thing('essays', 'essays|essay|papers|homework', 'the essays', 'Thirty opinions on the causes of the Civil War, of which four are defensible.', { hid: (G) => G.ch !== 1 || !!G.f.night, at: 'kitchen', on: { use: (G) => { if (G.f.graded) return say(G, 'Done. Every last comma.'); G.f.graded = 1; pts(G, 'graded', 2); say(G, 'You circle the errors and underline the insights, such as they are. Teaching was a passion once. Now it is the thing that keeps one day from touching the next.\n\nWhen you look up it is nine o’clock.'); }, read: (G) => W.things.essays.on.use(G) } });
room('living', {
    name: (G) => (G.ch === 3 ? 'Sarah’s Studio Corner' : 'Living Room'), pic: 'studio',
    desc: (G) => (G.ch === 3 ? 'Brushes in jars, paints in order of color, everything as she left it. Her EASEL stands by the WINDOW' + (G.f.painting ? ', the painting uncovered.' : ', the unfinished CANVAS still under its cloth.') : 'Framed PHOTOGRAPHS on the mantel and the piano, all of one woman: wavy blonde hair, warm brown eyes. In the corner, her easel and an unfinished CANVAS under a cloth you have never lifted.'),
    exits: { s: ['kitchen', 'the kitchen'] },
});
thing('photos', 'photographs|photos|pictures|photograph|sarah', 'the photographs', 'Sarah laughing at someone out of frame. You remember who. It was you.', { at: 'living' });
thing('canvas', 'canvas|painting|cloth|easel|picture', 'the covered canvas', (G) => (G.f.painting ? 'A coastline. Black cliffs, white water, and far out on the point a lighthouse with its lamp lit. She never saw the Pacific.' : 'It has a cloth over it. You put it there.'), {
    at: 'living', on: {
        use(G) {
            if (G.ch < 3) return say(G, 'Your hand gets as far as the cloth. Not tonight.');
            if (G.f.painting) return say(G, 'The painted lamp seems to brighten as your fingers come near it. You pull your hand back.');
            G.f.painting = 1; pts(G, 'painting', 5); fx(G, 'glow'); snd(G, 'enchant');
            say(G, 'You pull the cloth away.\n\nA coastline. Rocky cliffs, a gray sea, and far off on the point: a lighthouse. Sarah painted The Lighthouse. Three years before you ever heard of it.\n\nYour fingers hover over it and the paint shimmers, the colors waking up under your hand. The studio lights flicker.');
            knockSoon(G);
        }, take: (G) => (G.ch === 3 ? W.things.canvas.on.use(G) : false),
    },
});
room('bedroom', {
    name: (G) => (G.ch === 1 && G.f.night ? 'Your Bedroom, 2:17 AM' : 'Your Bedroom'), pic: 'bedroom', acts: ['sleep'],
    desc: (G) => {
        if (G.ch === 1 && G.f.night) return 'You are awake again, reaching across an empty bed. The clock says 2:17. There is a light in the hall, blue, rising and falling, coming up the stairs from the kitchen.';
        if (G.ch === 2) return 'Your bed, made on one side only. The phone goes on the NIGHTSTAND, where you can see it. You tell yourself that’s so you’ll hear the alarm.';
        if (G.ch === 3) return 'You pack a bag without looking at yourself in the mirror. A DRAWER in the dresser holds what is left of your savings, in CASH.';
        return 'A glass of water on the NIGHTSTAND. Sarah’s PILLOW, smooth. You sleep on the left. You have never once woken up in the middle.';
    },
    exits: { d: ['kitchen', 'the kitchen', ['downstairs', 'stairs', 'hall']] },
    on: {
        sleep(G) {
            if (G.ch === 1) {
                if (G.f.night) return say(G, 'Not with that light on the wall.');
                if (!G.f.graded) return say(G, 'It’s barely dark, and there are essays on the kitchen island. If you lie down now you will only think.');
                G.f.night = 1; pts(G, 'sleep', 2);
                say(G, '“Goodnight,” you tell the pillow. You stopped expecting an answer a long time ago.\n\nSleep comes the way it always does, in pieces.'); snd(G, 'buzz');
                return go(G, 'bedroom');
            }
            if (G.ch === 2) return sleep2(G);
            return say(G, 'You won’t sleep here tonight. You have a feeling you won’t sleep here again.');
        },
    },
});
thing('pillow', 'pillow|sarahs pillow|bed', 'Sarah’s pillow', 'You smooth it. You smooth it every night.', { at: 'bedroom' });
thing('nightstand', 'nightstand|clock|glass|water', 'the nightstand', (G) => (G.ch === 1 && G.f.night ? '2:17 AM, in red.' : 'A digital clock and a glass of water.'), { at: 'bedroom' });

const firstCall = (G) => { give(G, 'phone'); G.f.contact = 1; pts(G, 'contact', 5); say(G, 'You flip it open with a hand that isn’t quite steady.'); return talk(G, 'c1'); };
nodes({
    c1: { phone: 1, say: ['UNKNOWN: Please help me. They’re coming back.'], opts: [['Who is this?', 'c2'], ['(Close the phone and go back to bed)', 'c1b']] },
    c1b: { phone: 1, say: ['You close it. It opens again. Not the hinge: the light. It comes through the plastic, blue, in time with something that is not your heartbeat.', 'UNKNOWN: Please don’t go. Please.'], opts: [['Who is this?', 'c2'], ['(Put the phone in the kitchen trash)', null, sensible]] },
    c2: { phone: 1, say: ['WILLOW: My name is Willow. I’ve been taken. I don’t know where I am. Please don’t stop responding.', 'You pinch your arm, hard. It hurts.'], opts: [['This isn’t funny. This phone isn’t even activated.', 'c3'], ['Taken by who?', 'c4']] },
    c3: { phone: 1, say: ['WILLOW: I know. I’m connecting to you another way. I don’t have much time. They monitor everything.'], opts: [['Who’s “they”?', 'c4']] },
    c4: { phone: 1, say: ['WILLOW: Project Grimoire. Government division. They take people like me.'], opts: [['People like you?', 'c5']] },
    c5: { phone: 1, say: ['The screen stays empty a long time. Then one word.', 'WILLOW: Witches.', 'Your thumb finds the power button.', 'WILLOW: I can prove it. Look at your lights.', 'The kitchen lights flicker, once, twice, sink to a glow, and come back. On the counter a steel paperweight slides an inch toward the phone, all by itself.', 'WILLOW: Please. I don’t know why the spell found you. But you’re all I have.'], do: (G) => { fx(G, 'flicker'); snd(G, 'enchant'); },
        opts: [['What do you want me to do?', 'c6', (G) => trust(G)], ['I’m a history teacher. You need the police.', 'c5b'], ['(Take out your thumbs, put down the phone, be sensible)', null, sensible]] },
    c5b: { phone: 1, say: ['WILLOW: They ARE the police, Thomas.', 'You never told her your name.'], opts: [['What do you want me to do?', 'c6']] },
    c6: { phone: 1, say: ['WILLOW: Help me escape. Before it’s too late.', 'Outside, the wind gets into the oaks. For the first time in three years, Thomas Walker, you are wide awake.'], end: (G) => { pts(G, 'ch1', 5); begin(G, 2); } },
});
function sensible(G) {
    die(G, '*** YOU HAVE DONE THE SENSIBLE THING ***', 'You do the sensible thing. You go back to bed, and in the morning it seems like a strange dream, and by Thursday you have stopped looking at the phone. It never lights again.\n\nYou grade essays for another nineteen years. Sometimes, at 2:17, you wake up and listen.');
}
function phoneUse(G) { const s = W.chapters[G.ch].on?.phone; if (s && s(G) !== false) return true; return false; }

/* ================= CHAPTER 2 ================= */
chapter(2, {
    title: 'The Voice',
    start(G) {
        say(G, 'You lie awake till dawn. Then you knot a tie, one of a dozen nearly the same, and you go to work, because on Monday that is what you do.');
        give(G, 'phone'); go(G, 'class');
        snd(G, 'buzz'); say(G, 'In your pocket, the phone buzzes.', 'warn');
    },
    on: {
        phone(G) {
            if (G.room === 'class' && !G.f.talk2) return talk(G, 'v1');
            if (G.room === 'kitchen' && G.f.searched && !G.f.proof) return talk(G, 'p1');
            return false;
        },
        text: (G) => W.chapters[2].on.phone(G),
    },
    steps: [
        [(G) => G.room === 'class', 'She’s waiting. Check that the door is shut, and use the phone.', 'use phone'],
        [(G) => G.room === 'living', 'Your laptop is in the kitchen.', 'go kitchen'],
        [(G) => G.room === 'bedroom' && !G.f.proof, 'Your laptop’s downstairs. So is the phone.', 'go kitchen'],
        [(G) => G.room === 'bedroom' && G.f.circle, 'Something’s different downstairs.', 'go kitchen'],
        [(G) => !G.f.searched, 'You are a historian. Do some research.', 'use laptop'],
        [(G) => !G.f.proof, 'The phone wants you.', 'use phone'],
        [(G) => G.room === 'kitchen' && !G.f.circle, 'Go upstairs. Try to sleep.', 'go bedroom'],
        [(G) => G.room === 'bedroom' && !G.f.circle, 'Sleep. Or try to.', 'sleep'],
        [() => true, 'That is Sarah’s ring, and you didn’t put it there.', 'take ring'],
    ],
});
room('class', {
    name: 'Millfield High School, Room 112', pic: 'class',
    desc: (G) => (G.ch === 3 ? 'Tuesday, after school. The scuffed rows of DESKS, the TIMELINE, the flag. Everything solid, factual, real. A PEN is lying on your desk. The last bell went ten minutes ago.' : 'Planning period, and a half-eaten sandwich. Neat rows of DESKS, the TIMELINE of the world along the back wall, the flag in its corner. Everything solid, factual, real. The DOOR is shut.'),
    exits: (G) => (G.ch === 3 ? { out: ['office', 'the church', ['church', 'pastor', 'office']] } : { out: [(G2) => say(G2, 'Thirty sophomores in ten minutes. You aren’t going anywhere.'), 'the hallway', ['door']] }),
});
thing('desks', 'desks|desk|sandwich', 'the desks', 'Someone has carved MR WALKER IS OK into the third one. You left it.', { at: 'class' });
thing('timeline', 'timeline|wall|flag', 'the timeline', '3000 BC to last Tuesday. There is no entry for witches, except 1692, and that one was about something else.', { at: 'class' });
nodes({
    v1: { phone: 1, say: ['WILLOW: Are you there? I wasn’t sure you’d answer after last night.'], opts: [['I’m here. At work. I’m not sure I believe any of this.', 'v2'], ['I’m a Christian. Methodist. What you say you are is supposed to be evil.', 'v2b']] },
    v2: { phone: 1, say: ['WILLOW: I wouldn’t believe it either. But I need you to try. Ask me anything.'], end: (G) => talk(G, 'vh') },
    v2b: { phone: 1, say: ['WILLOW: Many witches have faith too. Some see it as a gift from whatever they pray to. Ask me something. Ask me anything.', 'You had expected an argument. This is worse.'], do: (G) => trust(G), end: (G) => talk(G, 'vh') },
    vh: {
        phone: 1, hub: 1, say: (G) => (G.f.askN ? [] : ['WILLOW: What do you want to know?']),
        opts: (G) => [
            ['Tell me who you are. The real you, not just a witch.', 'va', (G2) => { ask(G2); trust(G2); pts(G2, 'who', 3); }],
            ['How did they find you?', 'vb', ask],
            ['What is Project Grimoire, exactly?', 'vc', ask],
            ['What do they want with you?', 'vd', ask],
            (G.f.askN ?? 0) >= 2 && ['I have to go. Students coming.', 've', null, 1],
        ],
    },
    va: { phone: 1, say: ['WILLOW: Willow Blackwood. I’m 25. I had a little herb shop in Portland, teas and remedies. I have (had) a cat called Juniper. I like old jazz and terrible sci-fi movies. My grandmother raised me after my parents died. I was 8. Is that real enough?', 'Your throat has gone tight. A witch is an idea. This is a person with a cat.'], end: (G) => talk(G, 'vh') },
    vb: { phone: 1, say: ['WILLOW: A friend told them about me. Someone I trusted. I’ve been in here six months.'], end: (G) => talk(G, 'vh') },
    vc: { phone: 1, say: ['WILLOW: They study people with abilities. “Contain” is their word. Officially they don’t exist. This place is dressed up as a marine biology center on the Oregon coast. They call it The Lighthouse.'], end: (G) => talk(G, 'vh') },
    vd: { phone: 1, say: ['WILLOW: I amplify. I make other people’s magic stronger. They want to use me to power their own people. Like a battery.'], end: (G) => talk(G, 'vh') },
    ve: { phone: 1, say: ['WILLOW: Please don’t ignore me. You’re my only connection to the outside.', 'The bell goes. You teach the fall of Constantinople to thirty sophomores while part of you stands in a cell in Oregon. On the way home you stop at the library.'], do: (G) => { G.f.talk2 = 1; pts(G, 'talk2', 4); }, end: (G) => { mv(G, 'books', 'kitchen'); go(G, 'kitchen'); } },
});
const ask = (G) => { G.f.askN = (G.f.askN ?? 0) + 1; };
thing('books', 'books|library books|book|circle', 'the library books', (G) => (G.f.circle ? 'Standing on end, spines out, evenly spaced. A compass could not have done it better.' : 'A History of Witchcraft. The Encyclopedia of the Occult. Three more like them. Overdue is the least of your worries.'), { hid: (G) => G.ch !== 2 });
thing('laptop', 'laptop|computer', 'your laptop', 'The cursor blinks at you, patient as a dog.', {
    at: 'kitchen', hid: (G) => G.ch !== 2, on: {
        use(G) {
            if (G.f.searched) return say(G, 'You search again. The internet still says you are being silly.');
            G.f.searched = 1; pts(G, 'searched', 3);
            say(G, 'Missing persons, Portland: nobody like her. “Project Grimoire”: spell books and a card game. If the government is running it, the government has been tidy.\n\nThe phone buzzes.'); snd(G, 'buzz');
        },
    },
});
nodes({
    p1: { phone: 1, say: ['WILLOW: You won’t find anything about them online. They’ve had decades to practice.'], opts: [['How did you know what I was doing?', 'p2'], ['I need to see something more. To believe this is real.', 'p3']] },
    p2: { phone: 1, say: ['WILLOW: I didn’t. I guessed. It’s what anyone would do.'], opts: [['I need to see something more. To believe this is real.', 'p3']] },
    p3: { phone: 1, do: (G) => { fx(G, 'flicker'); snd(G, 'enchant'); }, say: ['WILLOW: It costs me. But all right. Look at your laptop.', 'One by one your windows close. A blank page opens. The keys don’t move, but the words come.', 'I am real, Thomas. Please help me.', 'Your breath is smoking. It is seventy degrees outside and your breath is smoking.', 'WILLOW: Do you believe me now?'], opts: [['Yes. I believe you.', 'p4', (G) => trust(G)], ['I believe something is happening.', 'p4']] },
    p4: { phone: 1, say: ['WILLOW: Thank you. I have to rest. Restraints: they damp nearly everything I do. Be careful what you search for. They might be watching you too, now.', 'The cold goes out of the room, and so does she.'], do: (G) => { G.f.proof = 1; pts(G, 'proof', 5); } },
});
function sleep2(G) {
    if (!G.f.proof) return say(G, 'Your mind is downstairs, with the laptop. So is the phone.');
    if (G.f.circle) return say(G, 'It’s morning.');
    say(G, 'You dream of Sarah in her studio, sun in the window, a smudge of blue on her cheek. You know she is dying and she does not seem to mind.');
    sp(G, 'SARAH', 'You couldn’t save me. But maybe you can save her.');
    say(G, '“I don’t know how,” you tell her.');
    sp(G, 'SARAH', 'Yes, you do. You just don’t remember yet.');
    say(G, '3:17 AM. Blue light on the ceiling.'); G.f.dream1 = 1;
    return talk(G, 'n1');
}
nodes({
    n1: { phone: 1, say: ['WILLOW: Are you awake?'], opts: [['Yes. I had a dream about my late wife.', 'n2', (G) => { trust(G); pts(G, 'sarahtold', 2); }], ['I am now.', 'n2b']] },
    n2: { phone: 1, say: ['WILLOW: I’m sorry. It must be hard, to watch someone you love suffer and not be able to help. When my parents died I felt responsible, too. I was 8.', 'You had not expected her to know the exact shape of it.'], end: (G) => talk(G, 'n3') },
    n2b: { phone: 1, say: ['WILLOW: Sorry. I can’t sleep either. They leave the lights on.'], end: (G) => talk(G, 'n3') },
    n3: { phone: 1, say: [], opts: [['If magic is real, why couldn’t it save my wife?', 'n4'], ['What do they do to you there?', 'n5']] },
    n4: { phone: 1, say: ['WILLOW: Because it has rules. It can’t bring back the dead. It can’t cure everything. It isn’t all-powerful. It’s just another way of touching the world.', 'Oddly, that is the first thing she has said that you believe all the way down.'], opts: [['What do they do to you there?', 'n5']] },
    n5: { phone: 1, say: ['WILLOW: Tests. They pair me with other prisoners. The last one couldn’t take it. He collapsed, and I don’t know if he lived. Director Voss is getting desperate. I don’t think I have long. There are others who might help you, hidden, if you could', 'It stops there.'], opts: [['Willow?', 'n6'], ['Are you there?', 'n6']] },
    n6: { say: ['Nothing. Headlights slide across the bedroom wall. You go to the window. A dark sedan is passing your house at the speed of a hearse.', 'You don’t sleep again. At six you go downstairs.'], end: (G) => { G.f.circle = 1; G.f.sedan = 1; mv(G, 'ring', 'kitchen'); snd(G, 'sting'); go(G, 'kitchen'); } },
});
W.things.ring.on.take = (G) => {
    if (G.ch === 2) {
        fx(G, 'glow'); snd(G, 'enchant'); pts(G, 'jolt', 5);
        say(G, 'Your fingers close on it and the jolt goes up your arm to the shoulder. The books all shift, half an inch, together. You drop the ring.\n\nThe phone buzzes.');
        ph(G, 'Sorry for disappearing. Guards. I’m okay. Thomas, listen. Your own energy is waking up. That’s why the connection found you. You have magic too.');
        say(G, 'You read it standing up, in your own kitchen, beside a circle of books that nobody made.');
        return begin(G, 3);
    }
    if (G.ch === 3 && !has(G, 'ring')) { give(G, 'ring'); pts(G, 'ring', 4); snd(G, 'take'); say(G, 'This time you are ready for the jolt. You thread her ring onto the chain around your neck, next to your own. It settles against your chest as though it had been waiting to.'); knockSoon(G); return true; }
    return false;
};
W.things.ring.on.use = (G) => (G.ch < 4 && !has(G, 'ring') ? W.things.ring.on.take(G) : say(G, 'You hold the two rings together. They are always a little warmer than you are.'));

/* ================= CHAPTER 3 ================= */
chapter(3, {
    title: 'The Decision',
    start(G) { mv(G, 'ring', 'kitchen'); gone(G, 'books'); say(G, 'You are Thomas Walker, history teacher, churchgoer, widower. You say it to yourself all morning and it sounds more and more like an alibi.'); go(G, 'class'); },
    on: {
        phone(G) {
            if (G.room === 'motel' && !G.f.lesson) return talk(G, 'm1');
            if (G.room === 'motel' && G.f.keys) { ph(G, 'I didn’t send those. But there are others like us. I reached out, and somebody answered.'); return true; }
            return false;
        }, text: (G) => W.chapters[3].on.phone(G),
    },
    timers: {
        door(G, n) {
            if (n === 4) { snd(G, 'knock'); say(G, 'KNOCK KNOCK KNOCK. “Mr. Walker? Agent Davis, Department of Homeland Security. We’d like to ask you a few questions.”', 'warn'); }
            else if (n === 2) { snd(G, 'knock'); say(G, 'A second voice on the porch: “Check around back.” Flashlight beams start along the side of the house.', 'warn'); }
            else if (n <= 0) captured(G, 'The back door opens before you reach it. The man in the suit is very polite. He asks you to put the phone on the counter, slowly.');
        },
    },
    steps: [
        [(G) => G.room === 'class' && !G.f.pen, 'That pen isn’t where you left it.', 'take pen'],
        [(G) => G.room === 'class', 'You need to talk to someone you trust. Pastor Miller’s door is always open.', 'go church'],
        [(G) => G.room === 'office' && !G.f.pastor, 'Tell him what you can.', 'talk to pastor miller'],
        [(G) => G.room === 'office', 'Go home and pack.', 'go home'],
        [(G) => G.timer?.id === 'door' && G.room === 'living', 'Not the front. Through the kitchen, out the back, now.', 'go kitchen'],
        [(G) => G.timer?.id === 'door' && G.room === 'bedroom', 'Downstairs and out the back, now.', 'go kitchen'],
        [(G) => G.timer?.id === 'door', 'Out the back, now.', 'go back door'],
        [(G) => G.room === 'kitchen' && !has(G, 'kit'), 'You’ll want that first aid kit before this is over.', 'take kit'],
        [(G) => G.room === 'kitchen' && !has(G, 'maps'), 'Three thousand miles. Take the maps.', 'take maps'],
        [(G) => G.room === 'kitchen' && !has(G, 'ring'), 'Don’t leave Sarah’s ring behind.', 'take ring'],
        [(G) => G.room === 'kitchen' && !has(G, 'cash'), 'Cards can be traced. There’s cash upstairs.', 'go bedroom'],
        [(G) => G.room === 'bedroom' && !has(G, 'cash'), 'The dresser drawer.', 'take cash'],
        [(G) => G.room === 'bedroom', 'Finish packing downstairs.', 'go kitchen'],
        [(G) => G.room === 'kitchen' && !G.f.painting, 'One last look at Sarah’s studio.', 'go studio'],
        [(G) => G.room === 'living' && !G.f.painting, 'Three years. Lift the cloth.', 'open canvas'],
        [(G) => G.room === 'living', 'Is everything packed?', 'go kitchen'],
        [(G) => G.room === 'yard', 'Over the fence.', 'climb fence'],
        [(G) => G.room === 'store', 'A pay phone. Call a cab.', 'use pay phone'],
        [(G) => G.room === 'motel' && !G.f.lesson, 'Tell Willow what happened.', 'use phone'],
        [(G) => G.room === 'motel' && !G.f.dawn, 'Sleep, if you can.', 'sleep'],
        [(G) => G.room === 'motel' && !G.f.keys && !here(G, 'package'), 'Somebody’s at the door.', 'open door'],
        [(G) => G.room === 'motel' && !G.f.keys, 'Unwrap it.', 'open package'],
        [() => true, 'Space 17, back lot.', 'go back lot'],
    ],
});
const captured = (G, t) => die(G, '*** ASSET ACQUIRED ***', t + '\n\nLater there is a white room, and a woman with a metal hand who is delighted to meet you.');
thing('pen', 'pen', 'the pen', 'A red pen. It is lying at the very edge of a desk you once checked with a spirit level.', {
    at: 'class', hid: (G) => G.ch !== 3, on: {
        take(G) { if (G.f.pen) return say(G, 'You keep your hands to yourself.'); G.f.pen = 1; pts(G, 'pen', 3); snd(G, 'enchant'); say(G, 'You reach for it. It rolls an inch to meet your fingers.\n\nYou take your hand away. It stops. “This isn’t happening,” you tell the empty room, and the pen has the tact not to contradict you.'); },
        use: (G) => W.things.pen.on.take(G),
    },
});
room('office', {
    name: 'Pastor Miller’s Office', pic: 'office',
    desc: 'A small room at the back of First Methodist, all bookshelves, old paper and coffee. You were married in this building. You buried her from it. PASTOR MILLER looks up over wire-rimmed glasses, and is glad to see you.',
    exits: { out: [(G) => (G.f.pastor ? go(G, 'kitchen') : say(G, 'You came here to say something. Say it.')), 'home', ['house', 'kitchen']] },
});
thing('miller', 'pastor miller|pastor|miller', 'Pastor Miller', 'Silver hair, kind eyes. He has buried half this town and still likes the other half.', { at: 'office', person: 1, on: { talk: (G) => (G.f.pastor ? sp(G, 'PASTOR MILLER', 'My door is always open. And Thomas? Be careful. You’ve already lost so much.') : talk(G, 'pm1')) } });
nodes({
    pm1: { say: 'PASTOR MILLER: Thomas! What brings you by on a Tuesday?', opts: [['Someone has asked for my help. Someone whose beliefs are very different from mine.', 'pm2'], ['I think I may be losing my mind.', 'pm1b']] },
    pm1b: { say: 'PASTOR MILLER: In my experience the ones who are don’t knock first. What is it?', opts: [['Someone needs my help, and they practice things our faith calls wrong.', 'pm2']] },
    pm2: { say: 'PASTOR MILLER: Do you remember the Samaritan? He didn’t ask the man in the ditch what he believed. He saw someone in need.', opts: [['But what if helping means I have to take part in it?', 'pm3'], ['She’s in danger. Real danger. I might be the only one who can help.', 'pm3', (G) => trust(G)]] },
    pm3: {
        say: ['Your wedding ring is glowing. Faintly. You put your other hand over it.', 'PASTOR MILLER: Since Sarah passed you’ve been existing, Thomas, not living. I haven’t seen you this engaged with anything in years. I think your conscience has already decided, or you wouldn’t be here asking permission.', 'He pats your hand. Warmth goes up your arm. The desk lamp dips and steadies, and he doesn’t notice.', 'PASTOR MILLER: Just remember who you are. Your faith is strong enough to withstand questions.'],
        do: (G) => { G.f.pastor = 1; pts(G, 'pastor', 5); fx(G, 'flicker'); }, end: (G) => { ph(G, 'They’re escalating the tests. I don’t have much time. Have you decided?'); talk(G, 'pm4'); },
    },
    pm4: { phone: 1, say: [], opts: [['Yes. I’m coming to find you.', 'pm5', (G) => trust(G)], ['Tell me everything you know about where you are.', 'pm5']] },
    pm5: { phone: 1, say: ['WILLOW: There’s a cliff. A real lighthouse on top, labs underneath. And Thomas, they’re talking about moving me. Somewhere called The Vault. A week, maybe two. If they do that, nobody finds me.'] },
});
thing('kit', 'first aid kit|kit|first aid', 'a first aid kit', 'Bandages, tape, antiseptic. Sarah restocked it. The aspirin is four years out of date.', { at: 'kitchen', hid: (G) => G.ch < 3, get: 'Bandages, tape, antiseptic. You hope it is a silly thing to pack.', on: { take: (G) => { if (has(G, 'kit')) return false; pts(G, 'kit', 1); return false; } } });
thing('maps', 'road maps|maps|map|atlas', 'the road maps', 'Paper road maps, for when a phone is not a good idea. Virginia to Oregon is six folds.', { at: 'kitchen', hid: (G) => G.ch < 3, get: 'Paper doesn’t need a signal, and it doesn’t report where you are.', on: { take: (G) => { if (has(G, 'maps')) return false; pts(G, 'maps', 1); return false; } } });
thing('cash', 'cash|money|savings|drawer', 'the cash', 'Your savings, in twenties. It makes you feel like a thief in your own bedroom.', { at: 'bedroom', hid: (G) => G.ch < 3, get: 'You take the lot. You have already told the principal it’s a family emergency. It didn’t feel like lying.', on: { use: (G) => (has(G, 'cash') ? false : W.things.cash.on.take(G)), take: (G) => { if (has(G, 'cash')) return false; pts(G, 'cash', 2); give(G, 'cash'); return say(G, W.things.cash.get); } } });
thing('backdoor', 'back door|door', 'the back door', 'It sticks. It has always stuck.', { at: 'kitchen', hid: (G) => G.ch !== 3, on: { use: outBack } });
thing('window', 'window|curtains|sedan|car', 'the window', (G) => (G.timer?.id === 'door' ? 'A dark sedan at the curb. Two men in dark suits. One is on the porch. The other is looking up at the house the way a surveyor would.' : 'The street, the oaks, nobody.'), { at: 'living', hid: (G) => G.ch !== 3 });
function knockSoon(G) {
    if (G.timer || G.ch !== 3 || !G.f.painting || !has(G, 'ring')) return;
    snd(G, 'bell'); clock(G, 'door', 6);
    say(G, 'A car engine outside. Then no car engine. Footsteps on your front walk.\n\nThe doorbell rings.', 'warn');
}
function outBack(G) {
    if (!G.f.painting || !has(G, 'ring')) return say(G, 'Not yet. There’s Sarah’s ring to think of, and something in the studio you have been not looking at for three years.');
    if (!G.timer) return say(G, 'Not yet.');
    calm(G); pts(G, 'backdoor', 6); say(G, 'You ease the back door open an inch at a time, and for once in its life it does not stick.');
    return go(G, 'yard');
}
room('yard', {
    name: 'Behind Your House', pic: 'yard', acts: ['climb fence'],
    desc: 'Wet grass, no moon. A flashlight is coming down the side of the house. Your car is in the garage and might as well be on the moon. A FENCE, the neighbor’s yard, the next street over.',
    exits: { e: [(G) => overFence(G), 'the fence', ['neighbor', 'next street']] }, on: { climb: (G) => overFence(G) },
});
thing('fence', 'fence', 'the fence', 'Five feet of cedar. You were a younger man when you put it up.', { at: 'yard', on: { use: (G) => overFence(G) } });
function overFence(G) { say(G, 'You go over it like a sack of books. Then you are walking, just walking, a man in a tie out for some air, with your heart going like a drum.'); return go(G, 'store'); }
room('store', {
    name: 'All-Night Convenience Store', pic: 'store', desc: 'Three blocks away, a buzzing fluorescent box with a PAY PHONE bolted to the outside wall, possibly the last one in Virginia. You stand where the light isn’t.', exits: {},
});
thing('payphone', 'pay phone|payphone|telephone', 'the pay phone', 'It takes quarters. It asks no questions.', { at: 'store', on: { use(G) { pts(G, 'cab', 3); say(G, 'You call a cab, give an address two blocks off, and pay cash to a driver who never looks round. At the motel you are Mr. Smith. The clerk has met a lot of Mr. Smiths.'); checkpoint(go(G, 'motel') && G); } } });
room('motel', {
    name: (G) => (G.ch === 4 ? 'Blue Ridge Motel, Room 14' : 'Motel on the Edge of Town'), pic: 'motel', acts: ['sleep'],
    desc: (G) => (G.ch === 4 ? 'Eastern Kentucky. A faded floral bedspread, a TV that remembers Nixon. No card, no license, no questions.' : G.f.dawn ? 'Gray light around the curtain.' + (here(G, 'package') ? ' A PACKAGE in brown paper sits on the bed.' : G.f.keys ? ' Time to be somewhere else.' : ' Somebody is at the DOOR.') : 'A sagging bed, a LAMP, a clock that says 11:23. On Sunday you were an ordinary man. You take out the PHONE.'),
    exits: (G) => (G.ch === 3 && G.f.keys ? { out: [toCar, 'the back lot', ['lot', 'space 17', 'car', 'sedan']] } : {}),
    on: {
        focus(G) { if (G.ch !== 3) return false; return W.things.lamp.on.use(G); },
        sleep(G) {
            if (G.ch === 4) return sleep4(G);
            if (!G.f.lesson) return say(G, 'Willow doesn’t know what happened. Tell her first.');
            if (G.f.dawn) return say(G, 'You’ve had all the sleep you’re getting.');
            G.f.dawn = 1; say(G, '“What am I doing, Sarah?” you ask the ceiling. “Am I making a terrible mistake?”\n\nOn the edge of sleep there is a pressure on your hand, like fingers sliding between yours. You’re finally living again, says somebody you know.\n\nMorning. A KNOCK. “Housekeeping,” calls a woman’s voice. “I have a delivery for you, sir.” But nobody knows you’re here.', 'p'); snd(G, 'knock');
        },
    },
});
thing('lamp', 'lamp|light|bedside lamp', 'the bedside lamp', 'A brass lamp with a scorched shade.', { at: 'motel', on: { use: (G) => (G.f.lesson ? say(G, 'You breathe, and picture the light in you. The lamp leans toward it, brighter, in time with your heart. You turn yourself down. It goes back to being a lamp.') : say(G, 'Click. Click. A lamp.')) } });
thing('motelDoor', 'door|knock|housekeeping', 'the motel door', 'A chain, a peephole, a fire notice.', { at: 'motel', hid: (G) => G.ch !== 3 || !G.f.dawn, on: { use(G) { if (G.f.keys || here(G, 'package')) return say(G, 'The hall is still empty.'); mv(G, 'package', 'motel'); say(G, 'The hallway is empty in both directions. On the carpet sits a small PACKAGE in brown paper: no address, no stamp, just your name, in beautiful old-fashioned handwriting. Your real one. You bring it in and lock the door.'); } } });
thing('package', 'package|parcel|brown paper', 'the package', 'Your name, in a hand you don’t know.', { on: { use(G) { gone(G, 'package'); G.f.keys = 1; give(G, 'carkeys'); pts(G, 'carkeys', 4); say(G, 'Car keys, and a note.\n\nBLUE SEDAN, BACK LOT, SPACE 17. REGISTRATION IN GLOVE BOX. HEAD WEST ON BACK ROADS. CASH ONLY. —A FRIEND'); }, take: (G) => W.things.package.on.use(G), x: (G) => W.things.package.on.use(G) } });
thing('carkeys', 'car keys|keys|key', 'the keys to a blue sedan', 'Keys from a friend you haven’t met.');
nodes({
    m1: { phone: 1, say: ['WILLOW: Thomas? I felt something. Are you safe?'], opts: [['They came to my house. Homeland Security, they said. I had to run.', 'm2'], ['I climbed a fence in a tie. I’ve been better.', 'm2', (G) => trust(G)]] },
    m2: { phone: 1, say: ['WILLOW: This is my fault. I’ve put you in danger.'], opts: [['No. I made my choice.', 'm3', (G) => trust(G)], ['How did they find me?', 'm3']] },
    m3: { phone: 1, say: ['WILLOW: Your energy. When it first wakes it’s like a beacon. I can teach you to turn it down. Sit. Breathe. Picture it as a light, inside you. Now put your hands around it.', 'You sit cross-legged on a motel bed and feel like an idiot for the better part of an hour. Then something warm turns over in your chest. The bedside lamp brightens, and dims, and brightens, in time with your heart.', 'WILLOW: That’s you. You’re doing it. Whatever you are, Thomas, it’s unusual. It’s strong.'], do: (G) => { G.f.lesson = 1; pts(G, 'lesson', 5); snd(G, 'enchant'); fx(G, 'glow'); }, opts: [['Goodnight, Willow.', 'm4']] },
    m4: { phone: 1, say: ['WILLOW: Goodnight, Thomas. Thank you for believing me.'] },
});
function toCar(G) { say(G, 'Space 17. A blue sedan, ten years old, well looked after. In the glove box: a registration for one “Thomas Smith” and a map with a route in yellow marker, winding west and never once touching an interstate.\n\nYou turn the key. The sun comes up behind you and throws your shadow down the road ahead.'); pts(G, 'ch3', 3); return begin(G, 4); }

/* ================= CHAPTER 4 ================= */
chapter(4, {
    title: 'First Steps',
    start(G) { learn(G, 'warmth', 'light'); gone(G, 'carkeys', 'kit'); G.f.kitpacked = 1; go(G, 'road'); },
    on: { phone: (G) => (G.f.suv === 1 ? suvAdvice(G) : false), text: (G) => (G.f.suv === 1 ? suvAdvice(G) : false) },
    timers: {
        suv(G, n) {
            if (n === 2) say(G, 'The SUV is close enough now that you can count the men in it. Three.', 'warn');
            else if (n <= 0) captured(G, 'The black SUV comes up alongside, almost courteous, and leans on you until you run out of road.');
        },
    },
    steps: [
        [(G) => G.room === 'road' && !G.f.suv, 'West. Just drive.', 'drive'],
        [(G) => G.f.suv === 1 && !G.f.advice, 'Tell Willow you’re being followed.', 'text willow'],
        [(G) => G.f.suv === 1 && !G.f.turned, 'There’s a turnoff. See if they follow.', 'go turnoff'],
        [(G) => G.f.suv === 1, 'The watch you’re wearing. Touch it, and think about seconds stretching out.', 'enchant watch with time'],
        [(G) => G.room === 'overlook' && !G.f.ate, 'You need food and a rest.', 'eat granola bar'],
        [(G) => G.room === 'overlook', 'Back on the road.', 'drive'],
        [(G) => G.room === 'road' && G.f.static && !G.f.dimmed, 'Turn your light down, the way you practiced. FOCUS.', 'focus'],
        [(G) => G.room === 'road', 'Keep going west. Find somewhere to sleep.', 'drive'],
        [(G) => G.room === 'motel', 'Sleep.', 'sleep'],
        [(G) => G.room === 'shoulder' && !G.f.hood, 'Look under the hood.', 'open hood'],
        [(G) => G.room === 'shoulder' && !G.f.elijah, 'Someone’s stopped to help. Convenient.', 'talk to mechanic'],
        [() => true, 'You haven’t got a choice. Get in the truck.', 'go tow truck'],
    ],
});
function suvAdvice(G) {
    if (G.f.advice) return false;
    G.f.advice = 1; learn(G, 'time');
    say(G, 'THOMAS: I think I’m being followed.', 'me');
    ph(G, 'Don’t panic. There’s a turnoff ahead, a little park road. Take it. If they follow: the watch you’re wearing. Touch it. Think about time. Picture the seconds stretching out.');
}
room('road', {
    name: (G) => (G.f.dimmed || G.f.static ? 'Eastern Kentucky, Dusk' : G.f.suv === 1 ? 'Mountain Road, West Virginia' : 'Back Roads, Heading West'), pic: 'road', acts: ['drive'],
    desc: (G) => (G.f.suv === 1 ? `Switchbacks and pines. In the MIRROR, ${G.f.turned ? 'the black SUV takes the bend behind you. It isn’t even pretending any more.' : 'a black SUV that has been the same distance behind you for twenty miles.'}` : G.f.static && !G.f.dimmed ? 'The sun is going down into Kentucky. The RADIO, which was off, has switched itself on and is playing static, louder whenever you worry about it.' : 'The road unrolls. You keep the radio off and talk to Sarah instead. “I don’t know if this is madness or purpose,” you say, and the ring on its chain is warm. The phone rides in the cup holder.'),
    exits: (G) => (G.f.suv === 1 && !G.f.turned ? { n: [turnoff, 'the turnoff', ['park road', 'side road', 'turn off']] } : {}),
    on: {
        drive(G) {
            if (G.f.suv === 1) { if (G.f.turned) return say(G, 'You put your foot down. So do they. Theirs is a better car.'); return say(G, 'You drive on. The SUV drives on. There’s a TURNOFF coming up on the right.'); }
            if (!G.f.suv) {
                G.f.suv = 1; clock(G, 'suv', 7); learn(G, 'time'); snd(G, 'sting');
                say(G, 'Virginia goes by, and West Virginia comes up to meet you, all mountains. By mid-morning the back of your neck is prickling. You check the mirror.\n\nA black SUV. It has been there for twenty miles, and it has not got any nearer or any farther.', 'warn');
                emit(G, 'room'); return;
            }
            if (!G.f.static) {
                G.f.static = 1; ph(G, 'They took me for more tests. I’m back. They have Spotters, Thomas, everywhere. People who can feel us. Some of them don’t even know who pays them. Keep your light down low.');
                snd(G, 'static'); return go(G, 'road');
            }
            if (!G.f.dimmed) return say(G, 'The static climbs to a howl. Every dog in the county must be able to hear you. You have to quiet yourself first.');
            say(G, 'The first motel with a dead letter in its sign will do.'); return go(G, 'motel');
        },
        focus(G) {
            if (!G.f.static || G.f.dimmed) return false;
            G.f.dimmed = 1; pts(G, 'dimmed', 4); snd(G, 'thread');
            say(G, 'You picture the light in your chest and put your hands around it. The static sinks to a hiss, to a tick, and the radio turns itself off.');
            ph(G, 'Better. I could hardly find you. Keep practicing.');
        },
    },
});
thing('mirror', 'mirror|rearview mirror|suv|black suv', 'the mirror', (G) => (G.f.suv === 1 ? 'Black SUV. Tinted glass. No front plate.' : 'Empty road, going away from you.'), { at: 'road' });
thing('radio', 'radio|static', 'the radio', (G) => (G.f.static && !G.f.dimmed ? 'It is off. The switch says so. It is playing anyway.' : 'Off, and staying off.'), { at: 'road', on: { use: (G) => say(G, G.f.static && !G.f.dimmed ? 'You turn the knob to OFF. It was already at OFF.' : 'You prefer the quiet.') } });
thing('granola', 'granola bar|granola|bar|food', 'a granola bar', 'Oats and honey, crushed flat.', { hid: (G) => G.ch !== 4, on: { use(G) { gone(G, 'granola'); G.f.ate = 1; energy(G, 10); pts(G, 'ate', 2); say(G, 'You eat it in four bites and lick the wrapper. Magic, it turns out, is done with the same stuff as running for a bus.'); } } });
function turnoff(G) { G.f.turned = 1; say(G, 'You signal, like a man who is going to look at a waterfall, and turn. The SUV goes straight on. You breathe out.\n\nIn the mirror it brakes, swings across both lanes, and comes after you.', 'warn'); emit(G, 'room'); }
W.things.watch.enchant.time.do = (G) => {
    if (G.ch === 4 && G.f.suv === 1) {
        if (!G.f.turned) return say(G, 'The second hand drags. The SUV drags with it. But the road runs straight as a ruler here, and thirty seconds from now they would still be able to see you. You need a bend to put between you.');
        G.f.suv = 2; calm(G); energy(G, -10); pts(G, 'slow1', 8); trust(G);
        say(G, 'Warmth runs down your arm and into the steel, and the dial lights blue. The world goes thick. A bird hangs over the road like something on a wire. In the mirror the SUV is swimming through molasses.\n\n“My God,” you say, and it comes out an octave down and takes a week.\n\nThirty seconds, and then the glow dies and the noise comes back, and there is nobody behind you at all.');
        ph(G, 'Did it work?'); say(G, 'THOMAS: I think I just stopped time.', 'me'); ph(G, 'Slowed. People train for YEARS, Thomas. Who are you?');
        give(G, 'granola'); return go(G, 'overlook');
    }
    if (G.ch === 6 && W.chapters[6].slow) return W.chapters[6].slow(G);
    return say(G, 'The second hand slows, for a breath, and lets go again. Better to keep that for when you need it.');
};
room('overlook', {
    name: 'Scenic Overlook', pic: 'overlook', acts: ['drive', 'rest'], desc: 'You park where the road can’t see you. Six ridges, each bluer than the last. Your hands won’t stop shaking and there is a gray fringe on everything. There’s a GRANOLA BAR in your bag. “What am I becoming?” you ask Sarah.',
    exits: { w: [(G) => (G.f.ate ? W.rooms.road.on.drive(G) : say(G, 'You can’t feel your feet. Eat something first, or the next bend will be the last one.')), 'the road west', ['road', 'west']] },
    on: { drive: (G) => (G.f.ate ? W.rooms.road.on.drive(G) : say(G, 'You can’t feel your feet. Eat something first, or the next bend will be the last one.')) },
});
function sleep4(G) {
    say(G, 'You sleep, and you are somewhere else.\n\nA white room with no windows. Your wrists are in metal cuffs cut with signs you don’t know. People in lab coats write things down about you. You are afraid, and under the fear is something fierce and stubborn and burning.\n\nThey aren’t your wrists. You are looking out through her eyes.');
    pts(G, 'dream2', 4); trust(G);
    say(G, 'You are on the road by six. Eastern Kentucky lets go of you, and Tennessee takes hold. At ten in the morning the engine starts to tick. Then it stops, and so does everything else.');
    return go(G, 'shoulder');
}
room('shoulder', {
    name: 'Roadside, Tennessee', pic: 'shoulder',
    desc: (G) => 'Middle of nowhere. The sedan is stone dead, not so much as a click. The HOOD is ticking as it cools.' + (G.f.hood ? ' A tow truck has pulled in behind you, and a tattooed MECHANIC in a flannel shirt is walking up with an easy smile.' : ''),
    exits: (G) => (G.f.elijah ? { in: [intoTruck, 'the tow truck', ['truck', 'tow']] } : {}),
});
thing('hood', 'hood|engine|powder|car|sedan', 'the engine', (G) => (G.f.hood ? 'You don’t know engines. But you know that isn’t dust.' : 'You’d have to open it.'), { at: 'shoulder', on: { use(G) { if (G.f.hood) return say(G, 'It’s no deader than it was.'); G.f.hood = 1; pts(G, 'hood', 2); say(G, 'There’s a dusting of metal powder on the alternator. You touch it. It shimmers, and sinks into the steel like water into sand.\n\nBrakes behind you. A tow truck. The driver is already climbing down.'); }, x: (G) => (G.f.hood ? false : W.things.hood.on.use(G)) } });
thing('mechanic', 'mechanic|elijah|elijah cooper|driver|man', 'the mechanic', (G) => 'Thirties. Tattooed forearms. The smile is good. His eyes are doing something else: they keep going to your watch.', { at: 'shoulder', person: 1, hid: (G) => !G.f.hood, on: { talk: (G) => (G.f.elijah ? sp(G, 'ELIJAH', 'Hop in. Shop’s ten miles up the road.') : talk(G, 'e1')) } });
nodes({
    e1: { say: 'ELIJAH: Having trouble? I’m a mechanic. Elijah Cooper. And you are?', opts: [['Thomas. Thomas Smith.', 'e2', (G) => pts(G, 'smith', 2)], ['Thomas Walker.', 'e2b']] },
    e2: { say: ['He holds on to your hand half a second too long.'], end: (G) => talk(G, 'e3') },
    e2b: { say: ['ELIJAH: Walker. Sure. That’s an honest name.', 'Something about the way he says it makes you wish you’d used the other one.'], end: (G) => talk(G, 'e3') },
    e3: { say: 'ELIJAH: Something weird with your electrics. You’re not from around here. Well, you’re not going anywhere in this. I’ll tow you to my shop.', opts: [['That would be great, thanks.', 'e4'], ['(Check the phone behind the raised hood)', 'e3b', (G) => trust(G)]] },
    e3b: { phone: 1, say: ['WILLOW: Too convenient. Trust your instincts. If he’s a Spotter he’ll know you have a signature, not what you are. Keep your guard up. You have power now.'], end: (G) => talk(G, 'e4') },
    e4: { do: (G) => { G.f.elijah = 1; }, say: ['Better a threat you can see. He has the chains on in no time.'] },
});
function intoTruck(G) {
    say(G, 'Under the dashboard there’s a gauge that never came from Ford. Its needle swings toward you as you climb in. Elijah reaches across and flips a cover over it.');
    sp(G, 'ELIJAH', 'Just a custom gauge. I like to modify my rides.');
    say(G, 'It’s a long ten miles.'); pts(G, 'ch4', 3); return begin(G, 5);
}

/* ================= CHAPTER 5 ================= */
chapter(5, {
    title: 'The Hunter',
    start(G) { gone(G, 'maps'); learn(G, 'protection'); go(G, 'shop'); },
    on: { phone: (G) => (G.f.wallmap && !G.f.trap && G.room === 'shop' ? trapElijah(G) : false), text: (G) => W.chapters[5].on.phone(G) },
    timers: {
        fight(G, n) {
            if (n === 2) { sp(G, 'ELIJAH', 'I need you to put that phone on the desk. Slowly.'); say(G, 'The metal rod in his hand begins to whine.', 'warn'); }
            else if (n <= 0) captured(G, 'The rod touches your neck. It is, as he promised, quite painful, and causes no permanent damage. Usually.');
        },
        team(G, n) {
            if (n === 3) say(G, 'Far off down the valley, engines. More than one.', 'warn');
            else if (n <= 0) captured(G, 'Black vans fill the gravel lot from fence to fence. You are standing in the middle of it holding another man’s keys.');
        },
    },
    steps: [
        [(G) => G.room === 'shop' && !G.f.wallmap, 'Those aren’t road maps on the wall.', 'examine maps'],
        [(G) => G.room === 'shop' && !G.f.trap, 'Tell Willow what’s on that wall.', 'text willow'],
        [(G) => G.timer?.id === 'fight' && !has(G, 'iron'), 'There’s a tire iron against the wall, a few feet away. Get it.', 'take tire iron'],
        [(G) => G.timer?.id === 'fight', 'A bar of steel between you and him. What do you need it to be? Don’t attack. Protect.', 'enchant tire iron with protection'],
        [(G) => G.room === 'shop' && !has(G, 'truckkeys'), 'His truck. The keys will be in his pocket.', 'search elijah'],
        [(G) => G.room === 'shop' && !has(G, 'wallmaps'), 'That map shows how they track people. Take it.', 'take maps'],
        [(G) => G.room === 'shop', 'Go. Now.', 'go truck'],
        [(G) => G.room === 'rest' && !G.f.tip, 'You left a man lying on a floor. There’s a pay phone.', 'use pay phone'],
        [(G) => G.room === 'rest' && !G.f.veiled && G.energy < 5, 'You’re drained. Rest a while first.', 'rest'],
        [(G) => G.room === 'rest' && !G.f.veiled, 'They’ll be looking for this truck. Put your hands on the wheel and make it something nobody notices.', 'enchant truck with concealment'],
        [() => true, 'Find a bed before you fall over.', 'drive'],
    ],
});
room('shop', {
    name: 'Cooper Auto Repair, Office', pic: 'shop',
    desc: (G) => 'Peeling paint, woods on three sides, no neighbors. A cluttered office: pegboards, a DESK, an elderly computer, a TIRE IRON leaning by the wall. The WALL MAPS are covered in red circles and blue ink.' + (G.f.down ? ' ELIJAH is on the floor, eyes open, twitching.' : G.f.trap ? ' ELIJAH is between you and the door.' : ' Through the glass you can see Elijah winching your car into the bay.'),
    exits: (G) => ({ out: [(G2) => (has(G2, 'truckkeys') ? leaveShop(G2) : G2.f.down ? say(G2, 'On foot, with twenty minutes’ start, in woods he knows and you don’t? His truck is right there. You need the KEYS.') : say(G2, G2.f.trap ? 'He shifts his weight. You aren’t getting past him.' : 'Only the garage, and Elijah is in it.')), G.f.down ? 'the truck' : 'the garage', ['truck', 'garage', 'outside', 'f150']] }),
});
thing('wallmaps', 'wall maps|maps|map|wall map|charts', 'the tracking map', 'Red circles, thick over the cities, scattered everywhere else. A blue line starts in Millfield, Virginia, and wanders west, and stops here.', {
    at: 'shop', on: {
        x(G) { if (G.f.wallmap) return false; G.f.wallmap = 1; pts(G, 'wallmap', 4); say(G, 'Topographical charts. Red circles, dozens of them. And one blue line, wandering west out of Virginia by the back roads. You know every bend of it. You drove it.\n\nIt’s you.'); },
        take(G) { if (!G.f.down) return say(G, G.f.wallmap ? 'With him ten feet away? He’d miss it.' : 'You ought to look at them first.'); if (has(G, 'wallmaps')) return false; give(G, 'wallmaps'); pts(G, 'tookmap', 3); return say(G, 'You pull it off its pins and stuff it into your bag. Every red circle is somebody.'); },
    },
});
thing('shopdesk', 'desk|computer|invoices|rag', 'the desk', 'Invoices for work nobody ever did, all paid by the same agency.', { at: 'shop' });
thing('iron', 'tire iron|iron|bar', 'a tire iron', 'Two feet of drop-forged steel.', {
    at: 'shop', nature: 'Steel. It could be a weapon. It would rather be a wall.',
    fizz: (G, i) => (i === 'force' ? 'It wants to swing. You don’t. The light gutters.' : `Steel has no patience for ${i}. The glow stutters out.`),
    on: { take(G) { if (has(G, 'iron')) return false; if (!G.f.trap) return say(G, 'You’d look odd, reading a two-year-old magazine with a tire iron in your lap. Leave it. But it’s good to know where it is.'); give(G, 'iron'); snd(G, 'take'); say(G, 'You lunge sideways and it is in your hand. He’s fast, much faster than you. The rod comes up.', 'warn'); }, use: (G) => say(G, G.timer?.id === 'fight' ? 'You swing it, like a man who has never swung anything. He leans back and lets it go by. Steel alone won’t do it.' : 'You’ve had enough of it.') },
    enchant: { protection: { cost: 3, do(G) {
        if (G.timer?.id !== 'fight') return say(G, 'It hums. Nobody’s attacking you, and it goes quiet.');
        calm(G); G.f.down = 1; energy(G, -3); pts(G, 'tireiron', 10); mv(G, 'iron', null); snd(G, 'zap');
        say(G, 'You don’t decide to hit him. You only hold it up between you, and mean it: No. Not me. Not her.\n\nIt lights up blue from end to end. His arm meets it, and a pulse goes through him that you can see. Elijah Cooper goes rigid, and then he goes down.');
        ph(G, 'THOMAS! What was that? I felt it from here.'); say(G, 'THOMAS: He attacked me. I grabbed a tire iron and it started glowing.', 'me');
        ph(G, 'You ENCHANTED it. That’s impossible. That’s decades of training. Thomas, take his truck and go. He called a team.');
        clock(G, 'team', 9); emit(G, 'room');
    } } },
});
thing('elijah', 'elijah|elijah cooper|mechanic|spotter|pockets', 'Elijah', (G) => (G.f.down ? 'Rigid as a plank. His eyes follow you, and they’re furious.' : 'The smile is gone. He’s holding a metal rod the size of a pen, and he holds it like a tool he uses often.'), {
    at: 'shop', person: 1, hid: (G) => !G.f.trap, on: {
        talk: (G) => (G.f.down ? (sp(G, 'ELIJAH', 'Not... over. They’ll... find you.'), say(G, '“Maybe,” you say. “But not today.”')) : say(G, '“She’s a person,” you say. “Not a research subject.” He shrugs. He’s heard it before.')),
        search(G) { if (!G.f.down) return say(G, 'He’d object.'); if (has(G, 'truckkeys')) return say(G, 'You’ve taken enough.'); give(G, 'truckkeys'); pts(G, 'truckkeys', 3); snd(G, 'take'); return say(G, 'You kneel down and go through a man’s pockets. Truck keys. “I’m sorry,” you tell him. “I didn’t mean to hurt you. But I can’t let you take me to them.”'); },
        use: (G) => W.things.elijah.on.search(G), x: (G) => (G.f.down && !has(G, 'truckkeys') ? (say(G, 'Rigid, breathing, livid. There’s a bulge of KEYS in his pocket.')) : false),
        take: (G) => W.things.elijah.on.search(G),
    },
});
thing('truckkeys', 'truck keys|keys|key', 'the keys to Elijah’s truck', 'A Ford key on a rabbit’s foot. It didn’t help him.', { on: {} });
thing('pocketkeys', 'truck keys|keys|key', 'the keys in his pocket', 'Half out of his pocket.', { at: 'shop', hid: (G) => !G.f.down || has(G, 'truckkeys'), on: { take: (G) => W.things.elijah.on.search(G), use: (G) => W.things.elijah.on.search(G) } });
function trapElijah(G) {
    say(G, 'THOMAS: His shop has maps. They’re tracking people. There’s a line that’s ME.', 'me');
    ph(G, 'Get out of there. NOW. He’s a Spotter.');
    say(G, 'The office door closes. Elijah wipes his hands on a rag, one finger at a time.', 'warn');
    sp(G, 'ELIJAH', 'Never seen an electrical system fail quite that way before. Though I’ve seen a lot of unusual things since you started heading west. Mr. Walker.');
    G.f.trap = 1; return talk(G, 'k1');
}
nodes({
    k1: { say: [], opts: [['I told you, my name is Smith.', 'k2'], ['Who are you?', 'k2']] },
    k2: { say: ['ELIJAH: I pick up frequencies most people can’t. Been following an interesting one since Virginia. And that phone of yours is singing in tune with one of our most valuable research subjects.'], opts: [['She’s a person, not a research subject.', 'k3', (G) => trust(G)], ['I don’t know what you’re talking about.', 'k3']] },
    k3: { say: ['ELIJAH: So you ARE in contact with her. A retrieval team will be here in twenty minutes. Cooperate and you’ll be treated well.', 'He takes out a metal rod the size of a pen.', 'ELIJAH: Neural disruptor. No permanent damage. Usually. You’re a history teacher who stumbled into something way over his head.', 'He’s right about that. Something warm is waking up in your chest, all the same.'], end: (G) => { clock(G, 'fight', 5); checkpoint(G); emit(G, 'room'); } },
});
function leaveShop(G) {
    calm(G); pts(G, 'truck', 4);
    say(G, 'A black F-150, two years old. It starts first time. You’re a mile down the road before you think to breathe, and an hour down it before you see the vans go by the other way, a long line of them, in a hurry.');
    learn(G, 'concealment'); go(G, 'rest'); checkpoint(G);
}
room('rest', {
    name: 'Rest Area, West Tennessee', pic: 'rest', acts: ['rest', 'drive'],
    desc: (G) => 'Picnic tables, a brick washroom, a PAY PHONE. No cameras. ' + (G.f.veiled ? 'The TRUCK is right there and you keep losing it.' : 'The TRUCK sits in the last of the light, big and black and very obviously stolen. The little GAUGE under its dash still works.'),
    exits: { w: [(G) => driveOn5(G), 'the road west', ['road', 'west']] }, on: { drive: (G) => driveOn5(G) },
});
thing('gauge', 'gauge|detector|energy detector|needle', 'the energy detector', 'The needle leans toward you. When you breathe the way Willow taught you, it sinks. Useful. It will tell you when there are others.', { at: 'rest' });
thing('payphone2', 'pay phone|payphone|telephone', 'the pay phone', 'Another survivor.', { at: 'rest', on: { use(G) { if (G.f.tip) return say(G, 'You’ve done what you can for him.'); G.f.tip = 1; trust(G); pts(G, 'tip', 5); say(G, 'You ring the county sheriff and tell a bored man there’s an injured mechanic on the floor at Cooper Auto. You hang up on his next question. It’s not absolution, but it’s a quarter’s worth.'); ph(G, 'He’d have handed you over without blinking. And you called him help. ...I’m glad it’s you, Thomas.'); } } });
thing('truck', 'truck|f150|black truck|steering wheel|wheel', 'the truck', (G) => (G.f.veiled ? 'It’s... a truck? You were looking at it a second ago.' : 'A black Ford F-150. Every sheriff in three states has the plate by now.'), {
    at: 'rest', nature: 'A truck, among ten million trucks. It already knows how to be nothing special.',
    on: { use: (G) => driveOn5(G) },
    enchant: { concealment: { cost: 5, do(G) { if (G.f.veiled) return say(G, 'It’s as forgettable as it’s going to get.'); G.f.veiled = 1; pts(G, 'veil', 8); say(G, 'Not invisible. Just uninteresting. The kind of truck an eye slides off.\n\nThe wheel warms under your palms and blue light runs out along the dash, the doors, the hood, pulses with your heart, and soaks in like rain. It looks exactly the same. You find you’ve glanced away from it.'); emit(G, 'room'); } } },
});
function driveOn5(G) {
    if (!G.f.veiled) return say(G, 'In this? You wouldn’t make the county line. You need to do something about the TRUCK.');
    say(G, 'Ten miles on, a motel with half a sign. Room 8. You don’t take your shoes off.\n\nYou dream through her eyes again. They’ve wired her to a boy who makes fire. They tell her to push. The flames go up and up, and he starts to scream, and nobody turns it off.\n\n3:17 AM.');
    ph(G, 'You saw that. Didn’t you. The dreams are getting stronger. Thomas, the Director came today. They’re calling the Vault “soon”.');
    say(G, 'THOMAS: I’ll find you. I promise.', 'me'); trust(G); pts(G, 'ch5', 3);
    return begin(G, 6);
}
