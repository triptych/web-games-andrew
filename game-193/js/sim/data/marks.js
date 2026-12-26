// Brushmarks: blessings that last one journey, seven to nine of them. Most change a rule rather than a number.
// tag: the family it belongs to. r: 1 common, 2 rare, 3 legendary. pair: only offered once you carry a mark of both families.
const M = (id, r, name, desc, mods, tag, icon, pair) => ({ id, r, name, desc, mods, tag, icon, ...(pair ? { pair } : {}) });
export const TAGS = { flow: 'Flow', strings: 'Strings', burn: 'Burning', mend: 'Mending', mercy: 'Mercy', blade: 'Blade', tempo: 'Breath' };
export const MARKS = Object.fromEntries([
    // ---- Flow
    M('longline', 1, 'One Long Line', 'Flow +8% per step.', { flow: 0.08 }, 'flow', 'gust'),
    M('wetbrush', 1, 'Wet Brush', 'Begin each battle with a Flow of 2.', { flowStart: 2 }, 'flow', 'inkstone'),
    M('brokenline', 2, 'The Broken Line', 'Breaking the Flow is a blow: every foe takes harm for each step you lose.', { breakDmg: 1 }, 'flow', 'slash'),
    M('echo', 2, 'Echo', 'After a Great Character, Flow restarts at 2.', { charKeep: 2 }, 'flow', 'bell'),
    M('widdershins', 3, 'Widdershins', 'The wheel turns both ways: Flow also grows backwards round it.', { reverse: 1 }, 'flow', 'circle'),
    M('fourstroke', 3, 'Four-Stroke Hand', 'Great Characters are written at Flow 4.', { charAt: 1 }, 'flow', 'scroll'),
    // ---- Strings
    M('scissors', 1, 'Duende\'s Scissors', '+25% harm from string-cutting strokes.', { cutDmg: 0.25 }, 'strings', 'snip'),
    M('looseknot', 1, 'Loose Knots', 'Foes begin with one string already cut.', { precut: 1 }, 'strings', 'thorn'),
    M('heapofsticks', 2, 'A Heap of Sticks', 'A Collapse tears off 7% of the foe\'s full HP.', { snapDmg: 0.07 }, 'strings', 'boulder'),
    M('interrupt', 2, 'I Was Speaking', 'Collapse a foe that is gathering: 3 Qi, and everyone mends 12%.', { interrupt: 1 }, 'strings', 'bell'),
    M('gravity', 3, 'Gravity', 'When a foe Collapses: 2 Qi, and every other foe loses a string. Collapsed foes take 25% more.', { chainCut: 1, collapseQi: 2, collapse: 0.25 }, 'strings', 'fist'),
    // ---- Burning
    M('tinder', 1, 'Tinder', 'Burns hurt twice as much.', { burn: 1 }, 'burn', 'flame'),
    M('lampoil', 1, 'Lamp Oil', 'Every Fire stroke Burns, and Burns last 1 turn longer.', { fireBurn: 1 }, 'burn', 'lantern'),
    M('spreading', 2, 'Paper Catches', 'When a Burning foe Collapses or leaves the stage, its Burn jumps to every other foe. A lone foe Burns double.', { burnSpread: 1 }, 'burn', 'feather'),
    M('smoke', 2, 'Smoke in the Eyes', 'Burning foes are Weak as well.', { burnWeak: 1 }, 'burn', 'gust'),
    M('crackers', 3, 'Firecrackers', 'Every stroke that hits a Burning foe sets the Burn off at once, and does not put it out.', { burnPop: 1 }, 'burn', 'meteor'),
    // ---- Mending
    M('warmsoup', 1, 'Warm Soup', 'Mend 12% HP after each battle.', { afterHeal: 0.12 }, 'mend', 'meal'),
    M('thickpaper', 1, 'Thick Paper', '+18% HP.', { hp: 0.18 }, 'mend', 'page'),
    M('overflow', 2, 'The Cup Runs Over', 'Healing past full becomes a Shield.', { overheal: 1, heal: 0.1 }, 'mend', 'cup'),
    M('needlework', 2, 'Needlework', 'Healing strokes also strike the foe with most HP, for all they mend.', { healHit: 1 }, 'mend', 'needles'),
    M('shellgame', 2, 'Shell Game', 'Begin battles Shielded. Whatever a Shield stops goes back to whoever threw it.', { shieldBack: 1, startShield: 0.12 }, 'mend', 'shell'),
    M('secondskin', 3, 'Paper Doll', 'The first of you to fall in each battle gets straight up with half HP, and Bold.', { revive: 0.5, reviveBold: 1 }, 'mend', 'halo'),
    // ---- Mercy
    M('goodmanners', 1, 'Good Manners', 'Foes listen at 12% more HP.', { release: 0.12 }, 'mercy', 'heart'),
    M('gifts', 2, 'They Leave Gifts', 'Each foe Released mends the party 10% and gives 2 Qi.', { releaseHeal: 0.1, releaseQi: 2 }, 'mercy', 'lamp'),
    M('reputation', 3, 'Your Name Goes Ahead', '+4% harm and healing for each foe Released this journey, and 1% for each kind of creature you have ever freed (up to 20%).', { mercyStack: 0.04, kinFreed: 0.01 }, 'mercy', 'crane'),
    // ---- Blade
    M('eyetoeye', 1, 'Eye to Eye', '+28% harm while only one foe is left standing.', { soloDmg: 0.28 }, 'blade', 'swords'),
    M('eye', 1, 'The Painter\'s Eye', '+12% critical chance.', { crit: 0.12 }, 'blade', 'sunfist'),
    M('trophy', 2, 'Notches on the Staff', '+4% harm for each foe defeated this journey.', { slayStack: 0.04 }, 'blade', 'slash'),
    M('laststand', 2, 'Back to the Wall', '+40% harm while anyone is below 40% HP.', { lowDmg: 0.4 }, 'blade', 'helmet'),
    M('encore', 3, 'Encore', 'Whoever defeats a foe, or makes one Collapse, may act again. Once a round.', { encore: 1 }, 'blade', 'tiger'),
    // ---- Breath
    M('breathing', 1, 'Breathing Stroke', 'Bracing moves the Flow on one step.', { braceFlow: 1 }, 'tempo', 'gust'),
    M('deepbreath', 1, 'Deep Breath', '2 more Qi at the start of battle.', { qiStart: 2 }, 'tempo', 'drop'),
    M('fullcup', 2, 'Full Cup', 'Strokes made with 6 or more Qi in hand do 30% more.', { fullQi: 0.3 }, 'tempo', 'cup'),
    M('emptycup', 2, 'Empty Cup', 'Plain strikes made with 2 Qi or less do double harm and cut a string.', { emptyQi: 1 }, 'tempo', 'ink'),
    M('wellspring', 3, 'Wellspring', '1 more Qi every round, and strokes that cost 2 or more do 20% more.', { qiRound: 1, bigDmg: 0.2 }, 'tempo', 'wave'),
    // ---- pairs: two families meeting
    M('phoenixscript', 3, 'Phoenix Script', 'Every Great Character, whatever it says, also sets every foe Burning for 4 turns.', { charBurn: 1 }, 'burn', 'feather', ['flow', 'burn']),
    M('cutloose', 3, 'Cut Loose', 'A Collapsed foe will listen at any HP, and asks for nothing. When a lord Collapses the party mends 15%.', { cutLoose: 1 }, 'mercy', 'snip', ['strings', 'mercy']),
    M('livingletters', 3, 'Living Letters', 'Every step the Flow grows mends the whole party 3%.', { flowHealAll: 0.03 }, 'mend', 'willow', ['flow', 'mend']),
    M('courtesy', 3, 'The Executioner\'s Courtesy', 'Every stroke on a Collapsed foe is critical.', { collCrit: 1 }, 'blade', 'sunfist', ['blade', 'strings']),
    M('unbrokenbreath', 3, 'Unbroken Breath', 'Growing the Flow to 3 or more gives back 1 Qi.', { flowQi: 1 }, 'tempo', 'wave', ['tempo', 'flow']),
    M('hearth', 3, 'Hearth', 'Your Burns warm you: half the harm they do comes back to the party as healing.', { burnHeal: 0.5 }, 'burn', 'incense', ['burn', 'mend']),
    M('bothhands', 3, 'Both Hands', 'In a battle where you have both Released and defeated a foe, or against a lord, all harm and healing +25%.', { both: 0.25 }, 'mercy', 'hands', ['mercy', 'blade']),
].map((m) => [m.id, m]));

// Boss boons: permanent, one of two, by how the fight ended.
export const BOONS = {
    nian: { slay: { name: 'Red Mane', desc: 'Burns hurt 40% more.', mods: { burn: 0.4 } }, free: { name: 'New Year Guest', desc: '+20% coin, +7% HP.', mods: { coin: 0.2, hp: 0.07 } } },
    leshy: { slay: { name: 'Heart of Oak', desc: '+7% harm.', mods: { dmg: 0.07 } }, free: { name: 'Guest of the Forest', desc: '+14% healing, +4% HP.', mods: { heal: 0.14, hp: 0.04 } } },
    umibozu: { slay: { name: 'Black Pearl', desc: 'Hold 1 more Qi.', mods: { qiMax: 1 } }, free: { name: 'Bottomless Barrel', desc: 'Begin each battle Shielded.', mods: { startShield: 0.12 } } },
    ifrit: { slay: { name: 'Smokeless Ember', desc: '+8% critical chance.', mods: { crit: 0.08 } }, free: { name: 'Oath of Fire', desc: 'Great Characters 25% stronger.', mods: { character: 0.25 } } },
    fenrir: { slay: { name: 'Gleipnir', desc: '+12% to Collapsed foes.', mods: { collapse: 0.12 } }, free: { name: 'Wolf at the Door', desc: '+8% HP and +4% harm.', mods: { hp: 0.08, dmg: 0.04 } } },
    orochi: { slay: { name: 'Grass-Cutter', desc: '+18% harm from string-cutting strokes.', mods: { cutDmg: 0.18 } }, free: { name: 'The Ninth Cup', desc: 'Flow +3% per step, +6% healing.', mods: { flow: 0.03, heal: 0.06 } } },
};

// Keepsakes: what each companion's own road leaves you with. Permanent, one of two.
export const KEEPSAKES = {
    mei: [{ name: 'The Wooden Spoon', desc: '+12% healing. Bracing also mends whoever braces.', mods: { heal: 0.12, braceHeal: 0.08 } }, { name: 'A Yellow Door', desc: 'The party mends 6% after every battle, and +5% HP.', mods: { afterHeal: 0.06, hp: 0.05 } }],
    oye: [{ name: 'The Plum-sized Bell', desc: '+6% critical chance, and +15% harm to Collapsed foes.', mods: { crit: 0.06, collapse: 0.15 } }, { name: 'Adewale\'s Tongs', desc: '+14% harm from string-cutting strokes.', mods: { cutDmg: 0.14 } }],
    killa: [{ name: 'The Red Cord', desc: 'Begin each battle Shielded. +8% Guard.', mods: { startShield: 0.1, guard: 0.08 } }, { name: 'Eleven Knots', desc: 'Once a battle you stay up with 1 HP.', mods: { unbroken: 1 } }],
    sunniva: [{ name: 'The Faded Ribbon', desc: '1 more Qi at the start of battle.', mods: { qiStart: 1 } }, { name: 'Verse Forty', desc: 'Flow +5% per step.', mods: { flow: 0.05 } }],
    idris: [{ name: 'The Unnamed Star', desc: 'Great Characters 35% stronger.', mods: { character: 0.35 } }, { name: 'The Wrong Tables', desc: 'Burns hurt 50% more.', mods: { burn: 0.5 } }],
    shiori: [{ name: 'The Ninth Tail', desc: 'Hold 2 more Qi.', mods: { qiMax: 2 } }, { name: 'A Radish, Pressed', desc: '+7% harm and healing.', mods: { dmg: 0.07, heal: 0.07 } }],
};
