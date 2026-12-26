// Brushmarks: blessings that last one journey. Take one of three after each battle. Built to pull in directions:
// Flow, strings, burning, mending, mercy, tempo. r: 1 common, 2 rare, 3 legendary.
const M = (id, r, name, desc, mods, tag, icon) => ({ id, r, name, desc, mods, tag, icon });
export const MARKS = Object.fromEntries([
    M('longline', 1, 'One Long Line', 'Flow +5% per step.', { flow: 0.05 }, 'flow', 'gust'),
    M('wetbrush', 1, 'Wet Brush', 'Begin each battle with a Flow of 1.', { flowStart: 1 }, 'flow', 'inkstone'),
    M('bigword', 1, 'Say It Loudly', 'Great Characters 35% stronger.', { character: 0.35 }, 'flow', 'scroll'),
    M('fourstroke', 3, 'Four-Stroke Hand', 'Great Characters are written at Flow 4.', { charAt: 1 }, 'flow', 'circle'),
    M('echo', 2, 'Echo', 'After a Great Character, Flow restarts at 2.', { charKeep: 2 }, 'flow', 'bell'),
    M('scissors', 1, 'Duende\'s Scissors', '+18% harm from string-cutting strokes.', { cutDmg: 0.18 }, 'strings', 'snip'),
    M('looseknot', 2, 'Loose Knots', 'Foes begin with one string already cut.', { precut: 1 }, 'strings', 'thorn'),
    M('heapofsticks', 1, 'A Heap of Sticks', '+22% harm to Collapsed foes.', { collapse: 0.22 }, 'strings', 'boulder'),
    M('gravity', 3, 'Gravity', 'When a foe Collapses, every other foe loses a string.', { chainCut: 1 }, 'strings', 'fist'),
    M('tinder', 1, 'Tinder', 'Burns hurt 60% more.', { burn: 0.6 }, 'burn', 'flame'),
    M('lampoil', 2, 'Lamp Oil', 'Every Fire stroke Burns, and Burns last 1 turn longer.', { fireBurn: 1 }, 'burn', 'lantern'),
    M('crackers', 2, 'Firecrackers', 'Burning foes take 15% more harm.', { burnVuln: 0.15 }, 'burn', 'meteor'),
    M('warmsoup', 1, 'Warm Soup', 'Heal 8% HP after each battle.', { afterHeal: 0.08 }, 'mend', 'meal'),
    M('patches', 1, 'Patches', '+18% healing.', { heal: 0.18 }, 'mend', 'hands'),
    M('overflow', 2, 'The Cup Runs Over', 'Healing past full becomes a Shield.', { overheal: 1 }, 'mend', 'cup'),
    M('thickpaper', 1, 'Thick Paper', '+12% HP.', { hp: 0.12 }, 'mend', 'page'),
    M('goodmanners', 1, 'Good Manners', 'Foes listen at 8% more HP.', { release: 0.08 }, 'mercy', 'heart'),
    M('gifts', 2, 'They Leave Gifts', 'Each foe Released heals the party 8% and gives 1 Qi.', { releaseHeal: 0.08, releaseQi: 1 }, 'mercy', 'lamp'),
    M('reputation', 3, 'Your Name Goes Ahead', 'Each foe Released this journey gives +3% harm and healing.', { mercyStack: 0.03 }, 'mercy', 'crane'),
    M('trophy', 2, 'Notches on the Staff', 'Each foe defeated this journey gives +2% harm.', { slayStack: 0.02 }, 'blade', 'slash'),
    M('sharptooth', 1, 'Sharp Tooth', '+9% harm.', { dmg: 0.09 }, 'blade', 'tiger'),
    M('eye', 1, 'The Painter\'s Eye', '+9% critical chance.', { crit: 0.09 }, 'blade', 'sunfist'),
    M('deepbreath', 2, 'Deep Breath', '1 more Qi at the start of battle.', { qiStart: 1 }, 'tempo', 'gust'),
    M('earlybird', 2, 'Early for the Tide', 'The first stroke of every round costs 1 less.', { firstCheap: 1 }, 'tempo', 'wave'),
    M('wellspring', 3, 'Wellspring', '1 more Qi every round.', { qiRound: 1 }, 'tempo', 'drop'),
    M('shellskin', 1, 'Shell', 'Begin each battle Shielded.', { startShield: 0.1 }, 'mend', 'shell'),
    M('fulllantern', 2, 'Full Lantern', '+15% harm while everyone is above 70% HP.', { fullDmg: 0.15 }, 'blade', 'lamp'),
    M('laststand', 2, 'Back to the Wall', '+25% harm while anyone is below 35% HP.', { lowDmg: 0.25 }, 'blade', 'helmet'),
].map((m) => [m.id, m]));

// Boss boons: permanent, one of two, by how the fight ended.
export const BOONS = {
    nian: { slay: { name: 'Red Mane', desc: 'Burns hurt 25% more.', mods: { burn: 0.25 } }, free: { name: 'New Year Guest', desc: '+15% coin, +5% HP.', mods: { coin: 0.15, hp: 0.05 } } },
    leshy: { slay: { name: 'Heart of Oak', desc: '+7% harm.', mods: { dmg: 0.07 } }, free: { name: 'Guest of the Forest', desc: '+10% healing.', mods: { heal: 0.1 } } },
    umibozu: { slay: { name: 'Black Pearl', desc: 'Hold 1 more Qi.', mods: { qiMax: 1 } }, free: { name: 'Bottomless Barrel', desc: 'Begin each battle Shielded.', mods: { startShield: 0.07 } } },
    ifrit: { slay: { name: 'Smokeless Ember', desc: '+8% critical chance.', mods: { crit: 0.08 } }, free: { name: 'Oath of Fire', desc: 'Great Characters 25% stronger.', mods: { character: 0.25 } } },
    fenrir: { slay: { name: 'Gleipnir', desc: '+12% to Collapsed foes.', mods: { collapse: 0.12 } }, free: { name: 'Wolf at the Door', desc: '+8% HP and +4% harm.', mods: { hp: 0.08, dmg: 0.04 } } },
    orochi: { slay: { name: 'Grass-Cutter', desc: '+18% harm from string-cutting strokes.', mods: { cutDmg: 0.18 } }, free: { name: 'The Ninth Cup', desc: 'Flow +3% per step, +6% healing.', mods: { flow: 0.03, heal: 0.06 } } },
};
