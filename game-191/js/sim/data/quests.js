// Quests. `key`/`tag` name what is counted (see note() in ../quests.js); `mode: 'max'` tracks a best value instead of a sum.
// Story quests belong to one of the four people Topside, open one after another, and stay with the profile between runs.
// Contracts are drawn from templates, three on the go at most.

export const CHAINS = {
    oda: [
        { name: 'Sign For It', text: 'Before I trust you with anything nice: break forty crates down there. My inventory says they exist. I want them not to.', key: 'crate', n: 40, scrip: 60, cores: 2, done: 'Forty crates. The spreadsheet finally balances. Here.' },
        { name: 'Peaches', text: 'Someone hid the officers’ stock behind gold doors. Open two vaults and we eat properly this week.', key: 'vault', n: 2, scrip: 120, cores: 4, done: 'Tinned salmon! I may weep. Don’t tell anyone.' },
        { name: 'The Lift Man', text: 'Teodor went to fix the lift and never came back. Kill the thing at the bottom of the Habitat Ring. For Teodor.', key: 'boss', tag: 'broodguard', n: 1, scrip: 150, cores: 6, done: 'He owed me eleven scrip, you know. I’ll let it go.' },
        { name: 'Long Haul', text: 'Every trip up here burns lift cable we can’t replace. Clear four decks in a row without coming home.', key: 'streak', mode: 'max', n: 4, scrip: 250, cores: 8, done: 'You were gone so long I sold your parking space. Welcome back.' },
        { name: 'Lights On', text: 'You know what the last one is. Go and turn the lights back on.', key: 'boss', tag: 'matriarch', n: 1, scrip: 500, cores: 21, done: 'I’ve run out of things to be stern about. Thank you, pilot.' },
    ],
    quill: [
        { name: 'A Discerning Buyer', text: 'Bring me trinkets. Eight of them, sold to me and no other. There is no other, but still.', key: 'sellitem', n: 8, scrip: 80, cores: 2, done: 'Exquisite. I shall tell the customers you suffered for them.' },
        { name: 'Living Goods', text: 'I have a client who collects claws. Do not ask who. Do not ask why there are only forty-one of us and I have a client.', key: 'sold', tag: 'claw', n: 3, scrip: 160, cores: 4, done: 'They are for my umbrella stand. There, now you know.' },
        { name: 'Volume, Darling', text: 'Sell me two thousand scrip’s worth in all. I feel a boom coming.', key: 'sell', n: 2000, scrip: 300, cores: 7, done: 'You have single-handedly caused inflation. I am so proud.' },
        { name: 'The Idol', text: 'There is a small stone man the miners prayed to. I would like to own him. Sell him to me.', key: 'sold', tag: 'idol', n: 1, scrip: 400, cores: 10, done: 'He is looking at me. He is definitely looking at me. Worth every coin.' },
    ],
    rivet: [
        { name: 'Break Her In', text: 'Her hips are stiff. Dash through thirty bugs and she’ll loosen right up.', key: 'dashkill', n: 30, scrip: 60, cores: 2, done: 'Hear that? No squeak! Well. A wetter squeak.' },
        { name: 'Barrel of Laughs', text: 'You know those red crates that go off? I packed those. Blow up twenty-five bugs with explosions and tell me EVERYTHING.', key: 'boomkill', n: 25, scrip: 120, cores: 4, done: 'Did it go WHUMP or more of a BADOOM? Both?! Oh, that’s lovely.' },
        { name: 'Full Workshop', text: 'I can only learn by doing. Fit five bench upgrades to your guns and I’ll have the hang of it.', key: 'bench', n: 5, scrip: 150, cores: 6, done: 'I only welded my sleeve to it once this time. We’re getting good.' },
        { name: 'Smelter Two', text: 'The Slagmaw’s sitting on the only foundry press on this station and I want it back.', key: 'boss', tag: 'slagmaw', n: 1, scrip: 260, cores: 10, done: 'MY PRESS! Oh, it’s all sticky. Oh, I don’t even mind.' },
    ],
    varga: [
        { name: 'Field Notes', text: 'I need data. Kill sixty skitters and I shall pretend that it is data.', key: 'kill', tag: 'skitter', n: 60, scrip: 60, cores: 2, done: 'Fascinating. They bounce. I had it down as a rumour.' },
        { name: 'Reading Matter', text: 'People write things down when they are frightened. Find five of the logs they left.', key: 'log', n: 5, scrip: 120, cores: 4, done: 'I knew some of these people. Thank you for reading them.' },
        { name: 'Cardiology', text: 'The hive hearts all beat together, did you know? Stop ten of them. I want to hear the gap.', key: 'nest', n: 10, scrip: 180, cores: 6, done: 'There. It’s quieter. You can hear it all the way up here.' },
        { name: 'My Mistake', text: 'Subject Seven was mine. I taught it to sing. Please make it stop.', key: 'boss', tag: 'choir', n: 1, scrip: 360, cores: 13, done: 'I’ve switched the cello off. Thank you. I mean that.' },
    ],
};

/** Contract templates. n grows with the deck you are on; min is the first deck they are offered at. */
export const CONTRACTS = [
    { id: 'cull', name: 'Cull: {t}', text: 'Kill {n} of them.', key: 'kill', tags: ['skitter', 'spitter', 'lurker', 'bloater', 'brute', 'stalker', 'watcher'], n: { skitter: 40, spitter: 14, lurker: 12, bloater: 8, brute: 5, stalker: 6, watcher: 6 }, min: 1, cores: 2, scrip: 60 },
    { id: 'elite', name: 'Big Game', text: 'Bring down {n} elite xenos.', key: 'elite', n: 6, min: 2, cores: 3, scrip: 70 },
    { id: 'chest', name: 'Cargo Recovery', text: 'Open {n} strongboxes.', key: 'chest', n: 5, min: 1, cores: 2, scrip: 50 },
    { id: 'boom', name: 'Controlled Demolition', text: 'Kill {n} xenos with explosions.', key: 'boomkill', n: 14, min: 1, cores: 2, scrip: 60 },
    { id: 'dash', name: 'Pest Control, On Foot', text: 'Crush {n} xenos by dashing.', key: 'dashkill', n: 16, min: 1, cores: 2, scrip: 50 },
    { id: 'swept', name: 'Leave Nothing', text: 'See every room of {n} decks.', key: 'swept', n: 2, min: 1, cores: 3, scrip: 60 },
    { id: 'clean', name: 'Not a Scratch', text: 'Finish {n} deck after losing no more than 25 hull on it.', key: 'clean', n: 1, min: 1, cores: 3, scrip: 80 },
    { id: 'nest', name: 'Heart Trouble', text: 'Burn {n} hive hearts.', key: 'nest', n: 3, min: 2, cores: 3, scrip: 70 },
    { id: 'sell', name: 'Quill’s Quarter', text: 'Sell {n} scrip of salvage.', key: 'sell', n: 300, min: 1, cores: 2, scrip: 50 },
    { id: 'depth', name: 'Going Down', text: 'Clear {n} decks.', key: 'deck', n: 3, min: 1, cores: 3, scrip: 70 },
    { id: 'alpha', name: 'Name on the Wall', text: 'Put down {n} alphas.', key: 'alpha', n: 2, min: 3, cores: 3, scrip: 90 },
    { id: 'item', name: 'Use It or Lose It', text: 'Use {n} things from the hold.', key: 'use', n: 6, min: 1, cores: 2, scrip: 40 },
    { id: 'ambush', name: 'It’s a Trap', text: 'Survive {n} ambushes.', key: 'ambush', n: 2, min: 2, cores: 3, scrip: 80 },
];
