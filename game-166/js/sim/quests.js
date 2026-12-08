// The villagers' quests: one at a time, in order, each from Fennick, Brun or Pip. They walk a new player
// through the whole game: light a post, fight, come home, gear up, learn a skill, light the beacons, and
// beat each depth's guardian. Pure: progress comes from the sim's own events and state.
//
// A quest is counted from events (`on`: an event type and an optional filter) or read from the game
// (`have(G)`: a number that only grows). When it reaches `goal` it is ready; the player hands it in at its
// giver's sheet in Oakhaven for the reward, and the next quest begins at once.

import { BEACONS } from './data.js';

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

export const newQuestState = () => ({ i: 0, n: 0, ready: false, seen: false });

/** The active quest, or null once every quest is done. */
export const currentQuest = (G) => QUESTS[G.meta.quest?.i] || null;

/** Count events since index `from` and re-read state; mark the quest ready when its goal is met. */
export function updateQuests(G, from = 0) {
    const Q = G.meta.quest;
    if (!Q) return;
    const q = QUESTS[Q.i];
    if (!q || Q.ready) return;
    const end = G.events.length;
    if (q.on) {
        for (let k = from; k < end; k++) {
            const e = G.events[k];
            if (e.type === q.on.type && (!q.on.test || q.on.test(e))) Q.n++;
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
    const q = QUESTS[Q.i];
    if (!q) return { ok: false, msg: 'Every task is done.' };
    if (!Q.ready) return { ok: false, msg: `${q.name}: ${q.task}.` };
    for (const k in q.reward) if (k === 'gold') M.gold += q.reward.gold; else M.mats[k] += q.reward[k];
    G.events.push({ type: 'questDone', i: Q.i, id: q.id, who: q.who, name: q.name, reward: q.reward });
    Object.assign(Q, { i: Q.i + 1, n: 0, ready: false, seen: false });
    // a state quest may already be met (a beacon lit early): check at once
    updateQuests(G, G.events.length);
    return { ok: true, msg: `${q.name} complete!` };
}

/** Saves from before quests: skip what's plainly behind the player, with no rewards, and no intro. */
export function migrateQuests(G) {
    const M = G.meta;
    if (M.quest) return;
    M.intro = true;
    M.quest = newQuestState();
    let last = -1;
    QUESTS.forEach((q, i) => { if (q.have && q.have(G) >= q.goal) last = i; });
    M.quest.i = last + 1;
    updateQuests(G, G.events.length);
}
