// What makes one troupe different from another: act tags, talents, props, bonds, relics and daily tasks. Pure data and small rules.

import { GIRLS, GIRL_IDS } from './data.js';

/** Two or three girls who share a tag strengthen everybody in the squad. */
export const TAGS = {
    dare: { name: 'Daredevils', girls: ['pip', 'roxy', 'sylvie', 'mei'], stat: 'crit', v: [.08, .16], text: 'crit' },
    mystic: { name: 'Mystics', girls: ['luna', 'roxy', 'choco', 'mei'], stat: 'mana', v: [.15, .3], text: 'mana gain' },
    critter: { name: 'Critter Club', girls: ['mimi', 'sylvie', 'choco'], stat: 'atk', v: [.08, .16], text: 'attack' },
    star: { name: 'Headliners', girls: ['bella', 'mimi', 'luna', 'anaya'], stat: 'hp', v: [.1, .2], text: 'max HP' },
    ring: { name: 'Ring Crew', girls: ['bella', 'pip', 'anaya'], stat: 'aspd', v: [.1, .16], text: 'attack speed' },
};
export const tagsOf = (g) => Object.keys(TAGS).filter((t) => TAGS[t].girls.includes(g));
/** The tags a squad has lit: { id: count - 1 } */
export function lit(squad) { const out = {}; for (const t in TAGS) { const n = squad.filter((g) => g && TAGS[t].girls.includes(g)).length; if (n > 1) out[t] = Math.min(n - 2, TAGS[t].v.length - 1); } return out; }

/** At two and at three stars a girl picks one of two ways to do her act. She can change her mind for tickets. */
export const TALENTS = {
    bella: { 2: [['drum', 'Drumroll', 'The rush of attack speed lasts half as long again.'], ['rope', 'Velvet Rope', 'Her shield is twice as strong.']], 3: [['cue', 'On Cue', 'Everyone else gains 20 mana.'], ['finish', 'Big Finish', 'Her baton hits twice as hard, and further.']] },
    sylvie: { 2: [['focus', 'Dead Centre', 'All six arrows still go to one foe, 25% stronger.'], ['spread', 'One Each', 'Each arrow picks a different foe.']], 3: [['refund', 'Clean Kill', 'Every foe her arrows drop gives back 25 mana.'], ['chink', 'Chink in the Armour', 'Her arrows crack a boss\'s guard.']] },
    mimi: { 2: [['tough', 'Grown-up Mane', 'The cub has 80% more health.'], ['twins', 'Two Cubs', 'Two smaller cubs jump instead of one.']], 3: [['roar', 'Little Roar', 'Foes under the landing are stunned.'], ['snack', 'Shared Snack', 'The landing heals whoever is weakest.']] },
    pip: { 2: [['glue', 'Whoopee Glue', 'Confusion lasts twice as long.'], ['pie', 'Extra Cream', 'The far foe takes 60% more.']], 3: [['blur', 'Slippery Shoes', 'Nothing can hit her for 3 seconds.'], ['party', 'Everybody Dance', 'The squad attacks faster for 5 seconds.']] },
    luna: { 2: [['four', 'Fourth Card', 'She draws four cards.'], ['sunny', 'Marked Deck', 'The first card is always the Sun.']], 3: [['tide', 'High Tide', 'The Moon gives twice as much mana.'], ['shower', 'Star Shower', 'The Star strikes three foes.']] },
    roxy: { 2: [['loaded', 'Loaded Dice', 'She never rolls a 1 or a 2.'], ['double', 'Double or Nothing', 'A 1 or 2 is a dud; anything else hits 50% harder.']], 3: [['bank', 'House Money', 'A jackpot pays three times the gold.'], ['streak', 'Hot Streak', 'A jackpot gives her back half a bar.']] },
    choco: { 2: [['wide', 'Big Batch', 'The cloud is wider and lasts 8 seconds.'], ['sweet', 'Extra Sweet', 'The heal is two and a half times as big.']], 3: [['fizz', 'Popping Candy', 'The cloud fizzes twice as hard.'], ['gum', 'Chewing Gum', 'Foes in the cloud hit 30% softer.']] },
    mei: { 2: [['seven', 'Two for Luck', 'Seven lanterns instead of five.'], ['bright', 'Thick Paper', 'Each lantern bursts 35% harder.']], 3: [['wish', 'Everybody\'s Wish', 'Each lantern gives the squad 4 mana.'], ['rocket', 'Last One Is a Rocket', 'The last lantern hits three times as hard.']] },
    anaya: { 2: [['five', 'Ten Fingers', 'She ties up five foes.'], ['tight', 'Tight Knots', 'The strings hold half as long again.']], 3: [['cross', 'Crossed Strings', 'Foes on a string take 25% more damage.'], ['honour', 'The Prince\'s Honour', 'Everybody gets the shield.']] },
};
export const talent = (G, g, id) => !!G.girls[g]?.tal && Object.values(G.girls[g].tal).includes(id);

/** One of each exists. Bosses bring them; the Prize Counter sells two different ones a day. */
export const PROPS = {
    feather: { name: 'Pheasant Feather', slot: 'hat', icon: 'arrow', st: { crit: .07 }, cost: 24 },
    tinbell: { name: 'Tin Bell', slot: 'hat', icon: 'note', st: { aspd: .08 }, cost: 24 },
    tophat: { name: 'Second-best Top Hat', slot: 'hat', icon: 'hat', st: { hp: .12 }, cost: 24 },
    bow: { name: 'Prize Rosette', slot: 'hat', icon: 'rosette', st: { atk: .08 }, cost: 26 },
    veil: { name: 'Moonlit Veil', slot: 'hat', icon: 'moon', st: { mana: .15 }, cost: 30 },
    tiara: { name: 'Paste Tiara', slot: 'hat', icon: 'crown', st: { hp: .1, atk: .06 }, cost: 40 },
    sunhat: { name: 'Sun Hat', slot: 'hat', icon: 'sun', st: { hp: .08, mana: .12 }, cost: 40 },
    crown: { name: 'King Jelly\'s Spare Crown', slot: 'hat', icon: 'crown', st: { hp: .16, crit: .06 }, cost: 60 },
    stick: { name: 'Practice Baton', slot: 'prop', icon: 'club', st: { atk: .09 }, cost: 24 },
    buckler: { name: 'Pie-tin Shield', slot: 'prop', icon: 'shield', st: { guard: .1 }, cost: 26 },
    dice: { name: 'Lopsided Die', slot: 'prop', icon: 'die', st: { crit: .06, atk: .04 }, cost: 28 },
    orb: { name: 'Snow Globe', slot: 'prop', icon: 'star4', st: { mana: .18 }, cost: 30 },
    springs: { name: 'Pocket Springs', slot: 'prop', icon: 'burst', st: { aspd: .11 }, cost: 32 },
    key: { name: 'Grandfather\'s Key', slot: 'prop', icon: 'key', st: { aspd: .08, mana: .12 }, cost: 44 },
    heart: { name: 'Sugar Heart', slot: 'prop', icon: 'hp', st: { hp: .18 }, cost: 40 },
    comet: { name: 'Bottled Comet', slot: 'prop', icon: 'star', st: { atk: .12, crit: .05 }, cost: 60 },
};
const WORD = { hp: 'max HP', atk: 'attack', crit: 'crit', aspd: 'attack speed', mana: 'mana gain', guard: 'less damage taken' };
export const statText = (st) => Object.entries(st).map(([k, v]) => `+${Math.round(v * 100)}% ${WORD[k]}`).join(', ');
/** Two for sale each day, never one you own. */
export function onSale(G) { const left = Object.keys(PROPS).filter((p) => !(p in G.props)); return left.length ? [...new Set([left[(G.day * 5) % left.length], left[(G.day * 5 + 1 + (G.day % 3)) % left.length]])] : []; }
export const worn = (G, g) => Object.keys(G.props).filter((p) => G.props[p] === g);

/** A Gala costume, for a girl with three stars and a full purse. The bonus stays, whichever one she wears. */
export const GOWNS = {
    bella: { name: 'White Tie and Tails', st: { hp: .15 } }, sylvie: { name: 'Midnight Huntress', st: { crit: .08 } }, mimi: { name: 'Royal Tamer', st: { hp: .15 } }, pip: { name: 'Golden Harlequin', st: { aspd: .12 } },
    luna: { name: 'Moonlight Gown', st: { mana: .18 } }, roxy: { name: 'Crimson Velvet', st: { atk: .12 } }, choco: { name: 'Sugarplum Ball Dress', st: { mana: .18 } },
    mei: { name: 'Festival Silk', st: { atk: .12 } }, anaya: { name: 'Peacock Lehenga', st: { hp: .15 } },
};
export const gownCost = (G) => 3000 + 500 * Object.values(G.girls).filter((o) => o.gown).length;
export const willTire = (G, g) => G.squad.includes(g) && (G.girls[g]?.run || 0) >= 1;

/** Friendship: a point for each battle fought and each night in her own booth. */
export const BONDS = [0, 3, 8, 15, 25];
export const bondRank = (o) => BONDS.filter((n) => (o?.bond || 0) >= n).length;
export const PERKS = [null, null, '+5% attack', '+8% max HP', '+10% mana gain', '+6% to everything'];

/** After the Gala: one of three, every fifth stage, for as long as the road goes on. They add up. */
export const RELICS = {
    drum: { name: 'The Big Drum', icon: 'popper', st: { atk: .12 }, text: '+12% attack for everyone' },
    quilt: { name: 'Patchwork Quilt', icon: 'hp', st: { hp: .15 }, text: '+15% max HP for everyone' },
    metronome: { name: 'Hurried Metronome', icon: 'fast', st: { aspd: .1 }, text: '+10% attack speed for everyone' },
    clover: { name: 'Five-leaf Clover', icon: 'star', st: { crit: .08 }, text: '+8% crit for everyone' },
    kettle: { name: 'Bottomless Kettle', icon: 'lemon', st: { mana: .15 }, text: '+15% mana gain for everyone' },
    cloak: { name: 'Ringmaster\'s Cloak', icon: 'shield', st: { guard: .08 }, text: 'everyone takes 8% less damage' },
};

/** Three small jobs a day. `on` is the event they count. */
export const TASKS = {
    win: { text: 'Win a battle', on: 'win', need: 1, pay: { tickets: 3 } },
    chain: { text: 'Reach Spotlight x3', on: 'chain3', need: 1, pay: { tickets: 5 } },
    double: { text: 'Play a double Encore', on: 'double', need: 1, pay: { tickets: 5 } },
    six: { text: 'Play 6 Encores', on: 'encore', need: 6, pay: { cloth: 3 } },
    pair: { text: 'Play a pair move', on: 'pair', need: 1, pay: { star: 2 } },
    tips: { text: 'Catch 6 tips', on: 'tip', need: 6, pay: { tickets: 5 } },
    crowd: { text: 'Pay out at 80 booth visits', on: 'pay', need: 80, pay: { cloth: 3 } },
    unhurt: { text: 'Win with nobody dizzy', on: 'unhurt', need: 1, pay: { star: 2 } },
    fresh: { text: 'Win with a girl who rested yesterday', on: 'fresh', need: 1, pay: { tickets: 5 } },
    wish: { text: 'Grant 2 guest wishes', on: 'wish', need: 2, pay: { cloth: 4 } },
    show: { text: 'Get a Great or Perfect act', on: 'great', need: 1, pay: { star: 2 } },
    craft: { text: 'Upgrade a booth', on: 'upgrade', need: 1, pay: { tickets: 4 } },
};
/** The day's three. The first day keeps to what a new player can do. */
export function tasksFor(day, G) {
    if (day === 1) return ['win', 'tips', 'craft'];
    const K = Object.keys(TASKS), out = [];
    for (let i = 0; out.length < 3; i++) { const k = K[(day * 5 + i * 7) % K.length]; if (!out.includes(k) && !(k === 'craft' && G && Object.values(G.booths).every((l) => l >= 5)) && !(k === 'fresh' && G && Object.keys(G.girls).length < 4)) out.push(k); }
    return out;
}

/** Everything that adds to a girl's numbers, summed: tags, props, bond and relics. */
export function extras(G, g, squad = G.squad) {
    const sum = { hp: 0, atk: 0, crit: 0, aspd: 0, mana: 0, guard: 0 }, add = (st) => { for (const k in st) sum[k] += st[k]; };
    if (squad.includes(g)) { const L = lit(squad); for (const t in L) add({ [TAGS[t].stat]: TAGS[t].v[L[t]] }); }
    for (const p of worn(G, g)) add(PROPS[p].st);
    if (G.girls[g]?.gown) add(GOWNS[g].st);
    const r = bondRank(G.girls[g]);
    if (r > 1) add({ atk: .05 }); if (r > 2) add({ hp: .08 }); if (r > 3) add({ mana: .1 }); if (r > 4) add({ hp: .06, atk: .06, crit: .06, aspd: .06, mana: .06 });
    for (const q of G.relics) add(RELICS[q].st);
    return sum;
}
export { GIRLS, GIRL_IDS };
