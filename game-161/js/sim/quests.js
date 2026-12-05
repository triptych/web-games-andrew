// The story: five chapters of quests that teach the game in order and end with the rival, plus bonus
// quests that can be done any time. Every quest earns an achievement; every chapter earns one more.
// Pure: tests are functions of the census and the game, and the state is plain JSON in G.q.
//
//   G.q = { n: index of the current main quest, ch: the last chapter whose intro was queued,
//           done: { questId: day }, side: { sideId: day } }
//
// Dialogue is queued on G.pending as { kind: 'story', ch, part: 'intro' | 'outro' } and the
// achievements ride on the 'quest' and 'chapter' events, for the view to show and main.js to keep.

const alliesOf = (G) => Object.values(G.gods).filter((g) => g.met && g.rel >= 50).length;
const metCount = (G) => Object.values(G.gods).filter((g) => g.met).length;
const anyDeal = (G) => Object.values(G.gods).some((g) => g.deal);
const bestRel = (G) => Math.max(0, ...Object.values(G.gods).filter((g) => g.met).map((g) => g.rel));

/** The narrator: a spark of the player's own fire. */
export const EMBER = { name: 'Ember', title: 'A spark of your own fire', emoji: '🌋', color: '#ffb347' };

export const CHAPTERS = [
    {
        id: 'light', title: 'First Light', ach: ['🌅', 'First Light', 'Finish the first chapter: a real village.'],
        intro: {
            who: 'ember', key: 'ch0-intro', pages: [
                'Psst! Up here, on your rim. I am Ember, a spark of your own fire. You have just risen out of the sea, little volcano. You are a god now, a very small one.',
                'A god with a great deal of lava and not much island. Lava pays for everything you do: shaping land, building, hurling things. It trickles in by itself, and faster the more villagers you have.',
                'Two castaways are already camping on your slopes. Let us give them somewhere to live. Pick the pulsing 🌊 Raise shore tool, then tap the sea beside your island where the marker shows.',
            ],
        },
        outro: { who: 'ember', key: 'ch0-outro', pages: ['Look at them! A hut, a farm, a lodge and a full table. That is not a camp any more, that is a village.', 'Word travels fast in the sky. I think you are about to have visitors.'] },
    },
    {
        id: 'friends', title: 'Old Friends', ach: ['🤝', 'Old Friends', 'Meet all four gods and make your first deal.'],
        intro: {
            who: 'ember', key: 'ch1-intro', pages: [
                'Four gods look after this corner of the world: the sky, the sea, the land and the wild. Each one arrives when your island has something they care about.',
                'Every friend teaches you a new tool, and every friend has wishes you can grant. Keep an eye on the 🌤️ button. That is where they live.',
            ],
        },
        outro: { who: 'sky', key: 'ch1-outro', pages: ['Oooh, well done! Four friends in one village. I knew you were a nice volcano.', 'Now. Do not look at the horizon. Just, you know. Do not.'] },
    },
    {
        id: 'rumble', title: 'The Rumble', ach: ['🌋', 'Held the Line', 'Come through Ashmaw’s first bombs.'],
        intro: {
            who: 'ember', key: 'ch2-intro', pages: [
                'You looked. I can tell. That smoke on the horizon is Ashmaw, the rival volcano. He hates company, and his lava bombs start on day 5.',
                'A 🗿 totem catches bombs within three tiles. Put one beside your huts, and one by the crater. Your heart is the thing to protect: if it goes out, so do you.',
            ],
        },
        outro: { who: 'land', key: 'ch2-outro', pages: ['Mmmm. Stone and friends will hold, dear. But holding is not the same as winning.'] },
    },
    {
        id: 'allies', title: 'Strength in Friends', ach: ['🛡️', 'Strength in Friends', 'Befriend the gods and strike back.'],
        intro: {
            who: 'ember', key: 'ch3-intro', pages: [
                'Here is the secret. Every god who likes you at 50 or more makes your ☄️ Strike hit harder. A strike costs 15 lava, and Ashmaw sends extra bombs at dawn in revenge.',
                'So make friends first, grow the village, and then hit him when you can afford the revenge.',
            ],
        },
        outro: { who: 'animals', key: 'ch3-outro', pages: ['Yip! The whole forest is cheering. Quietly. Squirrels are not great at cheering.'] },
    },
    {
        id: 'ashes', title: 'Ashes and Embers', ach: ['👑', 'Caldera Crowned', 'Finish the story.'],
        intro: {
            who: 'ember', key: 'ch4-intro', pages: [
                'This is it. Ashmaw is cross, cornered and still very loud. Wear him down with strikes, keep the totems standing, and keep your friends fed.',
                'Put him to sleep for good, or outlast him to day 30. Either way the island is yours.',
            ],
        },
        outro: null,
    },
];

/** The main quests, in order. hint.tool lights up in the toolbar and marks a tile on the map. */
export const QUESTS = [
    // ---- 0 First Light: the tutorial
    { id: 'shore', ch: 0, title: 'Raise the shore', text: 'Pick 🌊 Raise shore and tap the sea beside your island. Do it three times: each new beach tile is somewhere to live.',
      hint: { tool: 'raise' }, test: (c, G) => G.stats.raised >= 3, prog: (c, G) => [G.stats.raised, 3], reward: { lava: 4 }, ach: ['🏖️', 'Shore Leave', 'Raise the shore.'] },
    { id: 'meadow', ch: 0, title: 'Sow a meadow', text: 'Beaches by the sea are too salty. Use 🌱 Sow meadow on sand further inland to make three meadow tiles.',
      hint: { tool: 'sow' }, test: (c) => c.grass >= 3, prog: (c) => [c.grass, 3], reward: { lava: 3 }, ach: ['🌱', 'Green Thumb', 'Grow three meadow tiles.'] },
    { id: 'hut', ch: 0, title: 'Build a hut', text: 'Pick 🛖 Hut and tap a free tile. Huts house three villagers each, and more villagers mean more lava.',
      hint: { tool: 'hut' }, test: (c) => c.huts >= 1, prog: (c) => [c.huts, 1], reward: { wood: 4 }, ach: ['🛖', 'A Roof Overhead', 'Build your first hut.'] },
    { id: 'farm', ch: 0, title: 'Plant a farm', text: 'Farms grow food and need a villager to work them. Put a 🌾 Farm on a meadow tile.',
      hint: { tool: 'farm' }, test: (c) => c.farms >= 1, prog: (c) => [c.farms, 1], reward: { wood: 4 }, ach: ['🌾', 'First Harvest', 'Build your first farm.'] },
    { id: 'lodge', ch: 0, title: 'Raise a lodge', text: 'Wood builds everything else. A 🪓 Lodge gathers it from groves nearby, and from driftwood on the shore.',
      hint: { tool: 'lodge' }, test: (c) => c.lodges >= 1, prog: (c) => [c.lodges, 1], reward: { wood: 4 }, ach: ['🪓', 'Timber!', 'Build your first lodge.'] },
    { id: 'village', ch: 0, title: 'A village of four', text: 'Villagers move in when there is food and a free bed. Keep the farm and the lodge staffed and wait for a little growth.',
      hint: { tool: null }, test: (c) => c.pop >= 4, prog: (c) => [c.pop, 4], reward: { lava: 4, food: 6 }, ach: ['🏘️', 'Hearth and Home', 'Reach four villagers.'] },

    // ---- 1 Old Friends: the gods
    { id: 'meet-sky', ch: 1, title: 'Meet the sky', text: 'Cirra drifts in once a hut has a roof, from day 2. Keep building and she will find you.',
      hint: { tool: null }, test: (c, G) => G.gods.sky.met, prog: (c, G) => [G.day, 2], reward: { faith: 3 }, ach: ['☁️', 'Head in the Clouds', 'Meet Cirra.'] },
    { id: 'shrine', ch: 1, title: 'Build a shrine', text: 'Cirra taught you ⛩️ Shrine. It makes faith, and raises how much lava you can hold.',
      hint: { tool: 'shrine' }, test: (c) => c.shrines >= 1, prog: (c) => [c.shrines, 1], reward: { lava: 5 }, ach: ['⛩️', 'Quiet Reverence', 'Build a shrine.'] },
    { id: 'meet-sea', ch: 1, title: 'Meet Old Tidewick', text: 'The sea god visits an island of 44 land tiles. Raise more shore, and sow more meadow.',
      hint: { tool: 'raise' }, test: (c, G) => G.gods.ocean.met, prog: (c) => [c.land, 44], reward: { wood: 5 }, ach: ['🌊', 'Tide Turner', 'Meet Old Tidewick.'] },
    { id: 'dock', ch: 1, title: 'Build a dock', text: 'Tidewick taught you ⚓ Dock. Put one on a beach by the sea for fish, and later pearls.',
      hint: { tool: 'dock' }, test: (c) => c.docks >= 1, prog: (c) => [c.docks, 1], reward: { food: 8 }, ach: ['⚓', 'Fisherfolk', 'Build a dock.'] },
    { id: 'meet-green', ch: 1, title: 'Wake the green', text: 'Mossmother Burr stirs at six meadow tiles. Fennel follows birdsong into six grove tiles, and Burr teaches you 🌳 groves.',
      hint: { tool: 'forest' }, test: (c, G) => G.gods.land.met && G.gods.animals.met, prog: (c, G) => [(G.gods.land.met ? 1 : 0) + (G.gods.animals.met ? 1 : 0), 2], reward: { lava: 6, wood: 4 }, ach: ['🌳', 'Friends of the Forest', 'Meet Burr and Fennel.'] },
    { id: 'deal', ch: 1, title: 'Strike a deal', text: 'Open 🌤️ and pick a deal with any god. It is paid in advance and again every dawn, so choose one you can afford.',
      hint: { tool: null }, test: (c, G) => anyDeal(G), prog: (c, G) => [anyDeal(G) ? 1 : 0, 1], reward: { faith: 5 }, ach: ['🤝', 'Handshake', 'Make your first deal.'] },

    // ---- 2 The Rumble: the rival
    { id: 'totem', ch: 2, title: 'Raise a totem', text: 'Pick 🗿 Totem (it unlocks on day 3). A totem catches bombs within three tiles, so guard your huts and the crater.',
      hint: { tool: 'totem' }, test: (c) => c.totems >= 1, prog: (c) => [c.totems, 1], reward: { wood: 5 }, ach: ['🗿', 'Stone Guardian', 'Raise your first totem.'] },
    { id: 'first-bomb', ch: 2, title: 'Weather the first bomb', text: 'Ashmaw throws his first bombs on day 5. Watch the ☄️ warning at the top of the screen, and do not panic.',
      hint: { tool: null }, test: (c, G) => G.stats.bombs >= 1, prog: (c, G) => [G.stats.bombs, 1], reward: { lava: 5 }, ach: ['💥', 'Baptism of Fire', 'Survive your first bomb.'] },
    { id: 'stop3', ch: 2, title: 'Stop three bombs', text: 'Totems, the sea wall and your gods’ blessings all stop bombs. Stop three of them.',
      hint: { tool: 'totem' }, test: (c, G) => G.stats.stopped >= 3, prog: (c, G) => [G.stats.stopped, 3], reward: { faith: 4, wood: 4 }, ach: ['🛡️', 'Bomb Catcher', 'Stop three bombs.'] },
    { id: 'trust', ch: 2, title: 'Earn a god’s trust', text: 'Give gifts in 🌤️ (a favourite counts for more) and grant their wishes, until one god likes you at 30.',
      hint: { tool: null }, test: (c, G) => bestRel(G) >= 30, prog: (c, G) => [Math.floor(bestRel(G)), 30], reward: { lava: 5 }, ach: ['💛', 'Good Friends', 'Reach friendship 30 with a god.'] },

    // ---- 3 Strength in Friends
    { id: 'ally', ch: 3, title: 'Win an ally', text: 'A god at friendship 50 is an ally, and every ally adds 2 to your strikes. Keep your deals paid: each dawn they count.',
      hint: { tool: null }, test: (c, G) => alliesOf(G) >= 1, prog: (c, G) => [alliesOf(G), 1], reward: { lava: 6 }, ach: ['🤗', 'Trusted Ally', 'Win your first ally.'] },
    { id: 'town', ch: 3, title: 'A busy town', text: 'More people, more lava. Build huts and keep the farms fed until twelve villagers live here.',
      hint: { tool: 'hut' }, test: (c) => c.pop >= 12, prog: (c) => [c.pop, 12], reward: { lava: 6, food: 8 }, ach: ['🏙️', 'Bustling Town', 'Reach twelve villagers.'] },
    { id: 'strike1', ch: 3, title: 'Hit back', text: 'Pick ☄️ Strike (15 lava) and tap anywhere. Ashmaw will send extra bombs at dawn, so have your totems ready.',
      hint: { tool: 'strike' }, test: (c, G) => G.stats.strikes >= 1, prog: (c, G) => [G.stats.strikes, 1], reward: { lava: 6, faith: 3 }, ach: ['☄️', 'First Blood', 'Strike Ashmaw for the first time.'] },
    { id: 'ally3', ch: 3, title: 'A circle of friends', text: 'Three allies make every strike hit for 10. Befriend the rest of the gods.',
      hint: { tool: null }, test: (c, G) => alliesOf(G) >= 3, prog: (c, G) => [alliesOf(G), 3], reward: { lava: 8 }, ach: ['🌟', 'Circle of Friends', 'Win three allies.'] },

    // ---- 4 Ashes and Embers
    { id: 'strike5', ch: 4, title: 'Lava slinger', text: 'Keep hitting him. Five strikes in all.',
      hint: { tool: 'strike' }, test: (c, G) => G.stats.strikes >= 5, prog: (c, G) => [G.stats.strikes, 5], reward: { lava: 8 }, ach: ['🔥', 'Lava Slinger', 'Strike Ashmaw five times.'] },
    { id: 'weak', ch: 4, title: 'Make him wobble', text: 'Bring Ashmaw down to 40 strength or less. His strength is the 🔥 number at the top.',
      hint: { tool: 'strike' }, test: (c, G) => G.rival.hp <= 40, prog: (c, G) => [Math.max(0, G.rival.max - Math.ceil(G.rival.hp)), G.rival.max - 40], reward: { lava: 8, faith: 4 }, ach: ['😤', 'Ashmaw Wobbles', 'Bring Ashmaw to 40 or less.'] },
    { id: 'finale', ch: 4, title: 'Put him to sleep', text: 'Defeat Ashmaw, or outlast him until day 30.',
      hint: { tool: 'strike' }, test: (c, G) => !!(G.over && G.over.won), prog: (c, G) => [G.day, 30], reward: {}, ach: ['🏆', 'Island Hero', 'Win a story island.'] },
];

/** Bonus quests: any order, from chapter 2 onward. They have no story, just an achievement. */
export const SIDE = [
    { id: 'big-island', title: 'A proper island', text: 'Reach 70 land tiles.', after: 6, test: (c) => c.land >= 70, ach: ['🏝️', 'Big Island', 'Reach 70 land tiles.'] },
    { id: 'grove10', title: 'Deep woods', text: 'Grow 10 grove tiles.', after: 6, test: (c) => c.forest >= 10, ach: ['🌲', 'Deep Woods', 'Grow 10 grove tiles.'] },
    { id: 'river4', title: 'River maker', text: 'Run a river 4 tiles to the sea.', after: 6, test: (c) => c.river >= 4, ach: ['💧', 'River Maker', 'Run a river to the sea.'] },
    { id: 'wild12', title: 'Wildlife haven', text: 'Have 12 animals of 3 kinds on the island.', after: 6, test: (c) => c.animals >= 12 && c.species >= 3, ach: ['🦌', 'Wildlife Haven', 'Have 12 animals of 3 kinds.'] },
    { id: 'pearls5', title: 'Pearl diver', text: 'Hold 5 pearls at once.', after: 6, test: (c, G) => G.res.pearls >= 5, ach: ['🦪', 'Pearl Diver', 'Hold 5 pearls.'] },
    { id: 'pop20', title: 'A small city', text: 'Reach twenty villagers.', after: 6, test: (c) => c.pop >= 20, ach: ['🌆', 'Small City', 'Reach twenty villagers.'] },
];

/** Every achievement in one list, for the journal: { id, icon, name, desc, from } */
export const ACHIEVEMENTS = [
    ...QUESTS.flatMap((q, i) => [
        { id: q.id, icon: q.ach[0], name: q.ach[1], desc: q.ach[2], from: q.title, ch: q.ch },
        ...(i + 1 === QUESTS.length || QUESTS[i + 1].ch !== q.ch ? [{ id: 'ch:' + CHAPTERS[q.ch].id, icon: CHAPTERS[q.ch].ach[0], name: CHAPTERS[q.ch].ach[1], desc: CHAPTERS[q.ch].ach[2], from: 'Chapter: ' + CHAPTERS[q.ch].title, ch: q.ch, chapter: true }] : []),
    ]),
    ...SIDE.map((s) => ({ id: s.id, icon: s.ach[0], name: s.ach[1], desc: s.ach[2], from: 'Bonus: ' + s.title, ch: -1 })),
];

// ------------------------------------------------------------------ state
export function newQuests() { return { n: 0, ch: -1, done: {}, side: {} }; }

export const currentQuest = (G) => (G.q && G.q.n < QUESTS.length ? QUESTS[G.q.n] : null);
export const questProgress = (G, c) => { const q = currentQuest(G); return q ? q.prog(c, G) : null; };
export const chapterOf = (G) => { const q = currentQuest(G); return q ? CHAPTERS[q.ch] : null; };

const CAP = { lava: 40, wood: 80, food: 100, faith: 60, pearls: 99 };
function reward(G, r) {
    for (const k in r) G.res[k] = Math.max(G.res[k], Math.min(G.res[k] + r[k], CAP[k]));
}

function complete(G, q, kind) {
    const day = Math.max(1, G.day);
    if (kind === 'side') G.q.side[q.id] = day; else G.q.done[q.id] = day;
    reward(G, q.reward || {});
    G.events.push({ type: 'quest', id: q.id, title: q.title, ach: q.ach, reward: q.reward || {}, side: kind === 'side', done: Object.keys(G.q.done).length, total: QUESTS.length });
}

/**
 * Called every tick with the census. Queues a chapter's intro when the player gets there, completes
 * quests in order (a quest the island already satisfies completes at once), and queues the outro when
 * a chapter's last quest is done. Side quests complete whenever their test passes.
 */
export function stepQuests(G, c) {
    const q = G.q;
    if (!q) return;
    while (q.n < QUESTS.length) {
        const cur = QUESTS[q.n];
        if (q.ch < cur.ch) {
            q.ch = cur.ch;
            G.pending.push({ kind: 'story', ch: cur.ch, part: 'intro' });
            G.events.push({ type: 'chapter', ch: cur.ch, start: true });
        }
        if (!cur.test(c, G)) break;
        complete(G, cur, 'main');
        q.n++;
        const next = QUESTS[q.n];
        if (!next || next.ch !== cur.ch) {
            const chap = CHAPTERS[cur.ch];
            q.done['ch:' + chap.id] = Math.max(1, G.day);
            G.events.push({ type: 'chapter', ch: cur.ch, start: false, ach: chap.ach, id: 'ch:' + chap.id });
            if (chap.outro) G.pending.push({ kind: 'story', ch: cur.ch, part: 'outro' });
        }
    }
    for (const s of SIDE) {
        if (q.side[s.id] || q.n < s.after || !s.test(c, G)) continue;
        complete(G, s, 'side');
    }
}

/** The game ended in a win: the last quest is done even if earlier ones were skipped. */
export function questsWon(G, c) {
    const q = G.q;
    if (!q) return;
    stepQuests(G, c);
    const fin = QUESTS[QUESTS.length - 1];
    if (!q.done[fin.id] && G.over?.won) {
        complete(G, fin, 'main');
        q.n = QUESTS.length;
        const chap = CHAPTERS[fin.ch], key = 'ch:' + chap.id;
        if (!q.done[key]) { q.done[key] = Math.max(1, G.day); G.events.push({ type: 'chapter', ch: fin.ch, start: false, ach: chap.ach, id: key }); }
    }
}

/** How many achievements this game has earned, quests and chapters and bonuses together. */
export const achievementsEarned = (G) => (G.q ? Object.keys(G.q.done).length + Object.keys(G.q.side).length : 0);
