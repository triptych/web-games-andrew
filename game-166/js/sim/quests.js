// The villagers' quests: one at a time, in order, each from Fennick, Brun or Pip. They walk a new player
// through the whole game: light a post, fight, come home, gear up, learn a skill, light the beacons, and
// beat each depth's guardian. Pure: progress comes from the sim's own events and state.
//
// A quest is counted from events (`on`: an event type and an optional filter) or read from the game
// (`have(G)`: a number that only grows). When it reaches `goal` it is ready; the player hands it in at its
// giver's sheet in Oakhaven for the reward, and the next quest begins at once.

import { BEACONS, FOES, MISTDEEP } from './data.js';
import { hash3 } from '../rng.js';

const beacons = (G) => G.meta.beacons;
const reached = (floor) => (G) => (G.meta.deepest >= floor ? 1 : 0);
const beat = (depth) => (G) => (G.meta.bossBeat[depth] ? 1 : 0);
// anything worn that isn't the twig sword and oak wand you start with
const newGear = (G) => Object.values(G.meta.equip).filter((it) => it && !(it.rarity === 'common' && !Object.keys(it.affixes).length && (it.base === 'Twig Sword' || it.base === 'Oak Wand'))).length;
const skillRanks = (G) => Object.values(G.meta.skills).reduce((a, b) => a + b, 0);

export const QUESTS = [
    {
        id: 'firstlight', who: 'pip', name: 'First Light', goal: 1, on: { type: 'post' },
        task: 'Light a lantern post in the Mossy Ruins',
        how: 'Walk up to a dark lantern post and press F (or ✋) to light it.',
        offer: 'Start small! The old lantern posts in the ruins have gone dark. Light one for me, so I can see it from the tent. Walk up to it and give it a poke!',
        thanks: 'I saw it! A little gold spark, right where my map says the ruins are. Hoo! Here, for your trouble.',
        reward: { gold: 15 },
    },
    {
        id: 'practice', who: 'brun', name: 'Blade Practice', goal: 8, on: { type: 'kill' },
        task: 'Defeat 8 creatures of the Deepwood',
        how: 'Space (or ⚔) swings. Three swings in a row end in a spin.',
        offer: 'That twig of a sword won\'t learn anything hanging on your belt. Go and use it. Eight of them, then come and tell me how it went.',
        thanks: 'Eight! You\'re holding it right, at least. Take some moss for the beacons.',
        reward: { gold: 20, moss: 3 },
    },
    {
        id: 'home', who: 'pip', name: 'The Way Home', goal: 1, on: { type: 'home' },
        task: 'Come home by touching a homestone or waystone',
        how: 'Every floor has a glowing homestone where you arrive. Touch it (F or ✋) to come home with everything you carry.',
        offer: 'Falling in a fight means the fireflies carry you home, but half your haul stays behind! Touch a homestone instead, and you keep it all.',
        thanks: 'Home safe, bag full! That\'s the trick of it. Every good explorer knows the way back.',
        reward: { gold: 20 },
    },
    {
        id: 'gear', who: 'brun', name: 'Something Better', goal: 1, have: newGear,
        task: 'Equip a piece of gear from your satchel',
        how: 'Open your satchel (I, or the Satchel button) and equip something you found. Chests and fallen foes drop gear.',
        offer: 'Found anything down there? Cloaks, charms, a proper blade? Don\'t carry it about like a souvenir. Put it on.',
        thanks: 'Now you look like you mean it. And bring me the spares: I\'ll salvage them into moss and cogs.',
        reward: { cogs: 3 },
    },
    {
        id: 'skill', who: 'fennick', name: 'A Wiser Fox', goal: 1, have: skillRanks,
        task: 'Learn a skill in your satchel',
        how: 'Each level gives a skill point. Spend it on the Skills tab of your satchel.',
        offer: 'Every time you grow stronger down there, dear, you learn something. Sit down and think about it, then pick a skill. Blade, lantern or luck.',
        thanks: 'There, you\'ve a thoughtful look about you already. Here, a little something for the road.',
        reward: { gold: 20 },
    },
    {
        id: 'hearth', who: 'fennick', name: 'The Hearth Beacon', goal: 1, have: beacons,
        task: `Light the Hearth Beacon (${BEACONS[0].cost.gold} gold, ${BEACONS[0].cost.moss} moss)`,
        how: 'Bring home gold and moss, then light it at the Beacon Lanterns in the middle of the village.',
        offer: 'The Hearth Beacon by the well was the first to go out. Bring home gold and moss enough to fuel it, and light it again. Oh, I\'ve missed its glow.',
        thanks: 'Look at it! The mist has backed right off the well. That\'s the first warm night we\'ve had in months.',
        reward: { gold: 25 },
    },
    {
        id: 'blessing', who: 'fennick', name: 'The Old Oak', goal: 1, have: (G) => Object.values(G.meta.blessings).reduce((a, b) => a + b, 0),
        task: 'Receive a blessing at the Oak Shrine',
        how: 'The Oak Shrine at the bottom of the village trades gold and materials for blessings that last forever.',
        offer: 'The old oak at the shrine remembers every kindness. Leave it an offering, and it will watch over you in the dark.',
        thanks: 'I felt that from here. The old oak likes you. Most things do, you know.',
        reward: { moss: 3 },
    },
    {
        id: 'stairs', who: 'pip', name: 'The Old Stairs', goal: 1, have: reached(1),
        task: 'Find the stairs down to the second floor of the Mossy Ruins',
        how: 'Each floor has stairs down somewhere. Lantern posts and the map (M) help you find them.',
        offer: 'There are stairs in the ruins, going down! I\'ve only ever drawn the top of them. Find them for me?',
        thanks: 'A second floor! I knew it. I\'ve drawn it already, from what you told me. Mostly guessing. Hoo!',
        reward: { gold: 25 },
    },
    {
        id: 'troll', who: 'brun', name: 'Mossback', goal: 1, have: beat(1),
        task: 'Defeat Mossback the Bramble Troll on the second floor',
        how: 'Watch for red on the ground and dash through it. Drink a potion (R or 🧪) when you need it.',
        offer: 'Something big sleeps at the bottom of the ruins. Mossback, the old stories call it. Its heart burns like a lantern: that\'s what the next beacon wants.',
        thanks: 'You beat the troll! With that twig! Take this, and get that Lantern Heart to the beacons.',
        reward: { gold: 40, cogs: 3 },
    },
    {
        id: 'stall', who: 'brun', name: 'Fixing Up', goal: 1, have: (G) => Object.values(G.meta.stalls).reduce((a, b) => a + b, 0),
        task: 'Improve a stall: Fennick\'s, Brun\'s or Pip\'s',
        how: 'Each villager\'s sheet has an Improve tab. Better stalls mean better potions, upgrades and maps.',
        offer: 'My forge has seen better days, and so has Fennick\'s kettle and Pip\'s tent. Put some of that gold into the outpost. We\'ll make it worth your while.',
        thanks: 'Now we\'re cooking. Literally, in Fennick\'s case.',
        reward: { gold: 25 },
    },
    {
        id: 'caverns', who: 'pip', name: 'Rootdeep', goal: 1, have: reached(2),
        task: 'Reach the Rootdeep Caverns below the ruins',
        how: 'Take the stairs past Mossback. Once a depth\'s guardian has fallen, Pip can send you straight there.',
        offer: 'Below the troll\'s lair the roots go down and down. Clockwork things tick in there! I need to see it. Well, you need to see it.',
        thanks: 'Glowing mushrooms! Ticking beetles! I\'ve used up half my ink already.',
        reward: { gold: 30 },
    },
    {
        id: 'queen', who: 'brun', name: 'The Gearmother', goal: 1, have: beat(2),
        task: 'Defeat Gearmother, the Clockwork Queen',
        how: 'She stuns herself when she charges into a wall. That is your moment.',
        offer: 'All those beetles are wound by one key: the Gearmother. Somebody built her once, and built her too well. Unwind her.',
        thanks: 'Unwound! I\'d have liked a look at her gears, mind. Here, you earned this.',
        reward: { gold: 50, amber: 2 },
    },
    {
        id: 'three', who: 'fennick', name: 'Three Lights', goal: 3, have: beacons,
        task: 'Light three Beacon Lanterns',
        how: 'The third beacon needs Mossback\'s Lantern Heart as well as gold and moss.',
        offer: 'One beacon is a candle, dear. Three is a hearth. Light three, and the children can play outside again.',
        thanks: 'Three lights! The mist is down past the old oaks. I could cry. I might.',
        reward: { gold: 40, dust: 3 },
    },
    {
        id: 'heart', who: 'pip', name: 'The Hollow Heart', goal: 1, have: reached(4),
        task: 'Reach the Hollow Heart, the deepest place',
        how: 'Wisps can\'t be touched outside a lantern\'s glow. Light posts and keep them close.',
        offer: 'There\'s a place at the bottom of every map I\'ve ever drawn where I just wrote "here be wisps". Go and see what\'s really there?',
        thanks: 'Blue stone and cold fire. So that\'s what it looks like. I\'ll never sleep again. Hoo!',
        reward: { gold: 40 },
    },
    {
        id: 'warden', who: 'fennick', name: 'The Hollow Warden', goal: 1, have: beat(3),
        task: 'Defeat the Hollow Warden',
        how: 'The Warden hates the light. Fight it near the lantern posts.',
        offer: 'The mist comes from somewhere, dear, and the Hollow Warden keeps it. Be careful. Take every potion I\'ve got.',
        thanks: 'You came back. That\'s all I wanted. Well, and the Warden gone. Both, really.',
        reward: { gold: 60, amber: 2 },
    },
    {
        id: 'mist', who: 'fennick', name: 'Lift the Mist', goal: BEACONS.length, have: beacons,
        task: 'Light all five Beacon Lanterns',
        how: 'The last beacons need the Gearmother\'s and the Hollow Warden\'s Lantern Hearts.',
        offer: 'Five beacons, five lights, and the mist goes back where it belongs. You can do this, little lantern-bearer.',
        thanks: 'Morning, at last. Thank you, Wick. The kettle\'s always on for you.',
        reward: { gold: 60 },
    },
];

// ------------------------------------------------------------------ endless bounties (the post-game)
// Once the last story quest is handed in, the three villagers keep asking: one bounty at a time, for ever,
// each a little bigger than the one before. A bounty's numbers are fixed when it is offered (M.quest.b),
// so a save reloads the same task; its words come from small pools picked by a hash of the seed.

const deepestDepth = (G) => Math.floor(G.meta.deepest / 2) + 1;
const nextGuardian = (G) => { let d = 1; while (G.meta.bossBeat[d]) d++; return Math.max(MISTDEEP, d); };
const GIVERS = ['pip', 'brun', 'fennick'];
const KINDS = { pip: ['deeper', 'posts'], brun: ['champions', 'hunt'], fennick: ['guardian', 'starlight'] };
const MAT_OF = { pip: 'dust', brun: 'cogs', fennick: 'moss' };
const WORDS = {
    pip: {
        offer: ['The mist didn\'t vanish, you know. It sank! Down past the Hollow Heart, into a Mistdeep nobody has mapped. My map has a lot of blank in it again.',
            'More blank paper! I can\'t stand it. Go deeper, light things, tell me everything.',
            'I\'ve started a second map. It\'s just the word "down", over and over. Help me fill it in?'],
        thanks: ['Hoo! That\'s another page of the Mistdeep drawn. Well, mostly guessed. Here!', 'Every time you come back the map gets longer. I\'ll need a bigger tent.', 'Got it, got it, all written down. Here, for the boots.'],
    },
    brun: {
        offer: ['Things down in the Mistdeep wear the mist like armour. Champions, Pip calls them. I call them practice.',
            'Heard more of those mist-touched brutes are about. Bring me their scrap and I\'ll make something of it.',
            'You\'ve got the swing of it now. Go and swing at something worth the trouble.'],
        thanks: ['Good work. Here: cogs, gold, and a bit of that starlight they leave about.', 'Ha! That\'s the stuff. Take this before I change my mind.', 'Not bad at all. The forge is warm whenever you want it.'],
    },
    fennick: {
        offer: ['That Starlight you bring home, dear: it hums in the kettle. Bring me a little more? It\'s good for the Starwell.',
            'There\'s always one more guardian down there, isn\'t there. Be careful. Take a draught for the road.',
            'The Starwell at the shrine drinks the stuff like tea. Fetch some, and look after yourself.'],
        thanks: ['There we are. You\'re a good fox, Wick.', 'Back in one piece. That\'s what matters. Here, take this.', 'Lovely. The kettle\'s on, and here\'s a little something.'],
    },
};

/** The numbers of bounty number k (0 is the first), fixed when it is offered. */
export function makeBounty(G, k) {
    const h = (n) => hash3(G.seed | 0, k, n);
    const who = k === 0 ? 'pip' : GIVERS[k % 3];
    const kind = k === 0 ? 'deeper' : KINDS[who][h(1) < 0.5 ? 0 : 1];
    const b = { k, who, kind, line: Math.floor(h(2) * 3) };
    const grow = Math.min(k, 40);
    if (kind === 'deeper') b.d = Math.max(MISTDEEP, deepestDepth(G) + 1);
    else if (kind === 'guardian') b.d = nextGuardian(G);
    else if (kind === 'champions') b.n = 3 + Math.min(5, Math.floor(k / 4));
    else if (kind === 'posts') b.n = 4 + Math.min(6, Math.floor(k / 4));
    else if (kind === 'starlight') b.n = 4 + Math.min(10, Math.floor(k / 3));
    else if (kind === 'hunt') {
        const kinds = Object.keys(FOES);
        b.foe = kinds[Math.floor(h(3) * kinds.length)];
        b.n = 10 + Math.min(15, k);
    }
    b.reward = { gold: 70 + 15 * grow, star: 2 + Math.floor(grow / 4), [MAT_OF[who]]: 3 + Math.floor(grow / 5) };
    return b;
}

/** A bounty as a quest (the shape QUESTS use). */
function bountyQuest(b) {
    const W = WORDS[b.who];
    const base = { id: `bounty-${b.k}`, who: b.who, reward: b.reward, offer: W.offer[b.k === 0 ? 0 : b.line], thanks: W.thanks[b.line], bounty: b.k + 1 };
    const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    switch (b.kind) {
        case 'deeper': return { ...base, name: b.k === 0 ? 'Into the Mistdeep' : `Mistdeep ${b.d}`, goal: 1, have: (G) => (deepestDepth(G) >= b.d ? 1 : 0),
            task: `Reach Mistdeep ${b.d}`, how: 'Take the stairs past each guardian. Pip can send you to any depth whose way down is open.' };
        case 'guardian': return { ...base, name: `The Guardian of Mistdeep ${b.d}`, goal: 1, have: (G) => (G.meta.bossBeat[b.d] ? 1 : 0),
            task: `Defeat the guardian of Mistdeep ${b.d}`, how: 'Every second floor ends in a guardian. The deeper, the stronger: visit the Starwell first.' };
        case 'champions': return { ...base, name: 'Champions of the Mist', goal: b.n, on: { type: 'kill', test: (e) => !!e.champ },
            task: `Defeat ${plural(b.n, 'champion', 'champions')} in the Mistdeep`, how: 'Champions glow gold and carry a trait: Mighty, Swift, Stoneskin or Vampiric. Each drops gear and Starlight.' };
        case 'posts': return { ...base, name: 'Lights in the Deep', goal: b.n, on: { type: 'post', test: (e) => !!e.deep },
            task: `Light ${plural(b.n, 'lantern post', 'lantern posts')} in the Mistdeep`, how: 'Every Mistdeep floor has dark lantern posts. Lighting one heals you and maps its room.' };
        case 'starlight': return { ...base, name: 'Starlight for the Well', goal: b.n, on: { type: 'pickup', test: (e) => e.what === 'star', add: (e) => e.n },
            task: `Gather ${b.n} Starlight`, how: 'Champions and Mistdeep guardians drop Starlight. Starlit floors give more.' };
        case 'hunt': return { ...base, name: `${FOES[b.foe].name} Hunt`, goal: b.n, on: { type: 'kill', test: (e) => e.kind === b.foe && !!e.deep },
            task: `Defeat ${b.n} ${FOES[b.foe].name}s in the Mistdeep`, how: 'Each depth of the Mistdeep has its own mix of foes: if these are scarce, try another depth.' };
    }
    return null;
}

export const newQuestState = () => ({ i: 0, n: 0, ready: false, seen: false });

/** The active quest (a story quest, then endless bounties once the mist lifts), or null. */
export function currentQuest(G) {
    const Q = G.meta.quest;
    if (!Q) return null;
    if (QUESTS[Q.i]) return QUESTS[Q.i];
    return Q.b ? bountyQuest(Q.b) : null;
}
/** Make sure a bounty is on offer once the story quests are done. */
function offerBounty(G) {
    const Q = G.meta.quest;
    if (Q.i >= QUESTS.length && G.meta.ended && (!Q.b || Q.b.k !== Q.i - QUESTS.length)) {
        Q.b = makeBounty(G, Q.i - QUESTS.length);
        G.events.push({ type: 'bounty', k: Q.b.k, who: Q.b.who });
    }
}

/** Count events since index `from` and re-read state; mark the quest ready when its goal is met. */
export function updateQuests(G, from = 0) {
    const Q = G.meta.quest;
    if (!Q) return;
    offerBounty(G);
    const q = currentQuest(G);
    if (!q || Q.ready) return;
    const end = G.events.length;
    if (q.on) {
        for (let k = from; k < end; k++) {
            const e = G.events[k];
            if (e.type === q.on.type && (!q.on.test || q.on.test(e))) Q.n += q.on.add ? q.on.add(e) : 1;
        }
    } else Q.n = q.have(G);
    Q.n = Math.min(Q.n, q.goal);
    if (Q.n >= q.goal) {
        Q.ready = true;
        G.events.push({ type: 'questReady', i: Q.i, id: q.id, who: q.who, name: q.name });
    }
}

/** Hand in the ready quest: pay the reward and start the next one. */
export function claimQuest(G) {
    const M = G.meta, Q = M.quest;
    const q = currentQuest(G);
    if (!q) return { ok: false, msg: 'Every task is done.' };
    if (!Q.ready) return { ok: false, msg: `${q.name}: ${q.task}.` };
    for (const k in q.reward) if (k === 'gold') M.gold += q.reward.gold; else M.mats[k] = (M.mats[k] || 0) + q.reward[k];
    G.events.push({ type: 'questDone', i: Q.i, id: q.id, who: q.who, name: q.name, reward: q.reward, bounty: q.bounty || 0 });
    Object.assign(Q, { i: Q.i + 1, n: 0, ready: false, seen: false });
    // a state quest may already be met (a beacon lit early): check at once
    updateQuests(G, G.events.length);
    return { ok: true, msg: `${q.name} complete!` };
}

/** Saves from before quests: skip what's plainly behind the player, with no rewards, and no intro. */
export function migrateQuests(G) {
    const M = G.meta;
    if (M.quest) { updateQuests(G, G.events.length); return; }   // a finished save gets its first bounty
    M.intro = true;
    M.quest = newQuestState();
    let last = -1;
    QUESTS.forEach((q, i) => { if (q.have && q.have(G) >= q.goal) last = i; });
    M.quest.i = last + 1;
    updateQuests(G, G.events.length);
}
