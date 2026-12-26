// Every skill in the game. kind: dmg | heal | shield | buff | special. target: foe | foes | ally | allies | self.
// scale: which stat drives it. pow: multiplier. cut: strings cut. fx: statuses [id, turns, amount?].
// The number in a description is filled in by the UI from the live stats, so text never goes stale.

const S = (id, name, el, cost, kind, target, o) => ({ id, name, el, cost, kind, target, pow: 0, scale: 'brush', ...o });

export const SKILLS = Object.fromEntries([
    // ------------------------------------------------------------------ the hero: sixteen strokes
    S('willow', 'Willow Lash', 'wood', 1, 'dmg', 'foe', { pow: 1.35, scale: 'brush', heal: 0.35, icon: 'willow', desc: 'A springing lash. A third of the harm it does comes back to you as healing.' }),
    S('thorn', 'Thorn Bind', 'wood', 2, 'dmg', 'foe', { pow: 1.15, cut: 1, fx: [['weak', 2]], icon: 'thorn', desc: 'Cuts a string and leaves the foe Weak for 2 turns.' }),
    S('lotus', 'Lotus Bloom', 'wood', 3, 'heal', 'allies', { pow: 1.15, scale: 'mercy', icon: 'lotus', desc: 'Heals the whole party.' }),
    S('ember', 'Ember Stroke', 'fire', 1, 'dmg', 'foe', { pow: 1.6, fx: [['burn', 2, 0.35]], icon: 'flame', desc: 'One hot stroke that leaves the foe Burning for 2 turns.' }),
    S('phoenix', 'Phoenix Arc', 'fire', 3, 'dmg', 'foes', { pow: 1.2, fx: [['burn', 2, 0.35]], icon: 'feather', desc: 'Sweeps every foe and sets them Burning.' }),
    S('kindle', 'Kindle', 'fire', 1, 'buff', 'ally', { fx: [['might', 3]], icon: 'lantern', desc: 'An ally does 35% more harm for 3 turns.' }),
    S('bow', 'Low Bow', 'earth', 1, 'dmg', 'foe', { pow: 0.95, scale: 'mercy', fx: [['weak', 2]], icon: 'hands', desc: 'You bow. It is very hard not to bow back: the foe is Weak for 2 turns.' }),
    S('stance', 'Mountain Stance', 'earth', 1, 'shield', 'self', { pow: 1.7, scale: 'guard', fx: [['taunt', 2]], icon: 'mountain', desc: 'Shield yourself and draw every blow aimed at one person for 2 turns.' }),
    S('stonefall', 'Stonefall', 'earth', 2, 'dmg', 'foe', { pow: 1.75, scale: 'might', cut: 1, icon: 'boulder', desc: 'A falling mountain. Cuts a string.' }),
    S('tortoise', 'Tortoise Ward', 'earth', 2, 'shield', 'allies', { pow: 0.95, scale: 'guard', icon: 'shell', desc: 'Shields the whole party.' }),
    S('crescent', 'Crescent Cut', 'metal', 1, 'dmg', 'foe', { pow: 1.3, scale: 'might', cut: 1, icon: 'crescent', desc: 'A clean cut that always takes a string.' }),
    S('needles', 'Needle Rain', 'metal', 2, 'dmg', 'foes', { pow: 0.62, scale: 'might', cut: 1, icon: 'needles', desc: 'Light harm to every foe, and a string from each.' }),
    S('bell', 'Bell of Clarity', 'metal', 2, 'buff', 'allies', { fx: [['focus', 2]], cleanse: true, icon: 'bell', desc: 'Cleanses the party. Everyone strikes true (critical) for 2 turns more often.' }),
    S('tide', 'Tide Palm', 'water', 1, 'dmg', 'foe', { pow: 1.45, fx: [['fray', 2]], icon: 'wave', desc: 'Soaks the paper: the foe is Frayed and takes 25% more harm for 2 turns.' }),
    S('mirror', 'Snow Mirror', 'water', 2, 'dmg', 'foes', { pow: 0.7, fx: [['weak', 2]], icon: 'snow', desc: 'A cold flash. Every foe is Weak for 2 turns.' }),
    S('rain', 'Spring Rain', 'water', 1, 'heal', 'ally', { pow: 1.9, scale: 'mercy', cleanse: true, icon: 'drop', desc: 'Heals one ally and washes away what ails them.' }),
    // the two paths
    S('tiger', 'Tiger Breaks the Drum', 'fire', 2, 'dmg', 'foe', { pow: 2.5, scale: 'might', vsCollapsed: 1.4, icon: 'tiger', path: 'might', desc: 'A heavy blow, far heavier on a Collapsed foe.' }),
    S('sunder', 'Sun-Severing Stroke', 'metal', 4, 'dmg', 'foes', { pow: 2.6, scale: 'might', cut: 2, once: true, icon: 'sunfist', path: 'might', desc: 'Once a battle. The godlike warrior\'s stroke: all foes, two strings each.' }),
    S('needle', 'Red Thread Needle', 'wood', 2, 'heal', 'allies', { pow: 0.85, scale: 'mercy', fx: [['regen', 3, 0.35]], icon: 'hands', path: 'mercy', desc: 'Stitches the whole party: healing now and for 3 turns.' }),
    S('mend', 'World-Mending Rain', 'water', 4, 'heal', 'allies', { pow: 2.6, scale: 'mercy', revive: 0.6, cleanse: true, once: true, icon: 'halo', path: 'mercy', desc: 'Once a battle. The godlike healer\'s rain: raises the fallen and heals everyone.' }),

    // ------------------------------------------------------------------ companions: two to begin, a third at bond 2, a Duet at bond 4
    S('mei1', 'Lantern Mend', 'wood', 1, 'heal', 'ally', { pow: 1.8, scale: 'mercy', fx: [['regen', 2, 0.25]], icon: 'lamp', desc: 'Heals one ally now, and a little for 2 turns.' }),
    S('mei2', 'Moonwater Tea', 'water', 2, 'heal', 'allies', { pow: 0.95, scale: 'mercy', cleanse: true, icon: 'cup', desc: 'Heals and cleanses the party.' }),
    S('mei3', 'Willow Cage', 'wood', 3, 'dmg', 'foes', { pow: 1.2, cut: 1, fx: [['weak', 2]], icon: 'thorn', desc: 'Roots every foe: a string cut and Weak for 2 turns.' }),
    S('mei4', 'Duet: Two Lanterns', 'wood', 3, 'heal', 'allies', { pow: 1.8, scale: 'mercy', fx: [['might', 2]], once: true, duet: true, icon: 'heart', desc: 'Once a battle, with you. Heals everyone deeply and lifts their harm for 2 turns.' }),
    S('oye1', 'Anvil Blow', 'metal', 1, 'dmg', 'foe', { pow: 1.6, scale: 'might', cut: 1, icon: 'fist', desc: 'A hammer blow that takes a string.' }),
    S('oye2', 'Bellows', 'fire', 2, 'dmg', 'foe', { pow: 1.6, scale: 'might', fx: [['burn', 3, 0.45]], selfFx: [['might', 2]], icon: 'flame', desc: 'Burns a foe and heats Oye\'s own arm for 2 turns.' }),
    S('oye3', 'Quenching Strike', 'water', 3, 'dmg', 'foe', { pow: 2.6, scale: 'might', fx: [['fray', 3]], icon: 'harpoon', desc: 'White-hot bronze into cold water. Heavy harm, and Frayed for 3 turns.' }),
    S('oye4', 'Duet: Hammer and Brush', 'metal', 3, 'dmg', 'foe', { pow: 3.6, scale: 'might', cut: 3, once: true, duet: true, icon: 'heart', desc: 'Once a battle, with you. One enormous blow that cuts three strings.' }),
    S('killa1', 'Terrace Wall', 'earth', 1, 'shield', 'self', { pow: 2.1, scale: 'guard', fx: [['taunt', 2]], icon: 'mountain', desc: 'Killa plants her shield: a deep Shield, and foes must strike her for 2 turns.' }),
    S('killa2', 'Condor Drop', 'metal', 2, 'dmg', 'foe', { pow: 2.1, scale: 'might', cut: 1, icon: 'gust', desc: 'From high up. Cuts a string.' }),
    S('killa3', 'Avalanche', 'earth', 3, 'dmg', 'foes', { pow: 1.65, scale: 'might', cut: 1, icon: 'boulder', desc: 'The mountain comes too. All foes lose a string.' }),
    S('killa4', 'Duet: Stone and Story', 'earth', 3, 'shield', 'allies', { pow: 2.2, scale: 'guard', fx: [['regen', 3, 0.3]], once: true, duet: true, icon: 'heart', desc: 'Once a battle, with you. A great Shield for all, healing for 3 turns behind it.' }),
    S('sunniva1', 'Harpoon Line', 'water', 1, 'dmg', 'foe', { pow: 1.7, scale: 'might', cut: 1, icon: 'harpoon', desc: 'Hooks a foe and pulls: a string cut.' }),
    S('sunniva2', 'Driftwood', 'wood', 1, 'shield', 'allies', { pow: 0.8, scale: 'guard', fx: [['regen', 2, 0.35]], icon: 'willow', desc: 'Something to hold on to: party Shield and healing for 2 turns.' }),
    S('sunniva3', 'Maelstrom', 'water', 3, 'dmg', 'foes', { pow: 1.6, scale: 'might', fx: [['fray', 2]], icon: 'wave', desc: 'Every foe is soaked and Frayed.' }),
    S('sunniva4', 'Duet: Nine Waves', 'water', 3, 'dmg', 'foes', { pow: 2.7, scale: 'might', cut: 1, once: true, duet: true, icon: 'heart', desc: 'Once a battle, with you. The ninth wave takes everything on the stage.' }),
    S('idris1', 'Falling Star', 'fire', 1, 'dmg', 'foe', { pow: 1.7, cut: 1, fx: [['burn', 2, 0.4]], icon: 'meteor', desc: 'A small star, well aimed. Cuts a string and leaves a Burn.' }),
    S('idris2', 'Dune Mirror', 'earth', 1, 'buff', 'allies', { fx: [['might', 2], ['focus', 2]], icon: 'sunfist', desc: 'The party hits harder and truer for 2 turns.' }),
    S('idris3', 'Constellation', 'fire', 3, 'dmg', 'foes', { pow: 1.75, fx: [['burn', 3, 0.4]], icon: 'feather', desc: 'He joins the dots, and the dots catch fire.' }),
    S('idris4', 'Duet: Write the Sky', 'fire', 3, 'dmg', 'foes', { pow: 2.4, fx: [['burn', 3, 0.5]], once: true, duet: true, icon: 'heart', desc: 'Once a battle, with you. You draw it, he lights it.' }),
    S('shiori1', 'Unwrite', 'ink', 1, 'dmg', 'foe', { pow: 1.4, pierce: true, icon: 'ink', desc: 'Ignores Guard and Shields. Shiori\'s ink always becomes the next phase of your Flow.' }),
    S('shiori2', 'Ninefold Copy', 'ink', 2, 'special', 'self', { special: 'copy', icon: 'tail', desc: 'She copies your last strokes: Flow moves two steps instead of one.' }),
    S('shiori3', 'The Tale\'s End', 'ink', 3, 'dmg', 'foe', { pow: 1.4, cut: 3, pierce: true, icon: 'scroll', desc: 'She reads the last line aloud. Three strings.' }),
    S('shiori4', 'Duet: Our Own Ending', 'ink', 3, 'special', 'self', { special: 'ending', once: true, duet: true, icon: 'heart', desc: 'Once a battle, with you. Finish a Great Character at once, whatever the Flow.' }),
].map((s) => [s.id, s]));

// What the hero can learn at the Scriptorium: page cost and the realm it asks for.
export const HERO_SKILLS = [
    { id: 'ember', pages: 0, realm: 0 }, { id: 'rain', pages: 0, realm: 0 }, { id: 'crescent', pages: 0, realm: 0 }, { id: 'bow', pages: 0, realm: 0 },
    { id: 'willow', pages: 3, realm: 0 }, { id: 'stance', pages: 3, realm: 0 }, { id: 'tide', pages: 4, realm: 1 },
    { id: 'stonefall', pages: 5, realm: 1 }, { id: 'thorn', pages: 5, realm: 1 }, { id: 'kindle', pages: 5, realm: 2 },
    { id: 'tortoise', pages: 7, realm: 2 }, { id: 'needles', pages: 8, realm: 2 }, { id: 'mirror', pages: 8, realm: 3 },
    { id: 'lotus', pages: 10, realm: 3 }, { id: 'phoenix', pages: 12, realm: 3 }, { id: 'bell', pages: 10, realm: 4 },
    { id: 'tiger', path: 'might' }, { id: 'sunder', path: 'might' }, { id: 'needle', path: 'mercy' }, { id: 'mend', path: 'mercy' },
];
export const RANK_PAGES = [0, 2, 5, 10, 18];       // to reach rank 2, 3, 4, 5
export const MAX_RANK = 5;

export const STATUS = {
    burn: { name: 'Burn', bad: true, desc: 'takes harm each turn' },
    weak: { name: 'Weak', bad: true, desc: 'does 25% less harm' },
    fray: { name: 'Frayed', bad: true, desc: 'takes 25% more harm' },
    curse: { name: 'Cursed', bad: true, desc: 'healing halved' },
    blank: { name: 'Blanked', bad: true, desc: 'can only strike or brace' },
    might: { name: 'Bold', desc: 'does 35% more harm' },
    focus: { name: 'Clear', desc: 'far more critical hits' },
    regen: { name: 'Mending', desc: 'heals each turn' },
    taunt: { name: 'Standing Out', desc: 'draws every single-target blow' },
};
