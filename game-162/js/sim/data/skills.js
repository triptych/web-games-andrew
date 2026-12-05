// SAGEBOUND — abilities, elements, statuses, reactions and spell glyphs. Pure data.
//
// An ability: { id, name, desc, mp, tgt, kind, el, pow, hits, st: [status, chance, turns], buff, flags }
//   tgt:  foe | foes | ally | allies | self | ko (a fallen ally) | rnd (random foes, `hits` times)
//   kind: phys | mag | heal | buff | debuff | revive | steal | scan | cure | hybrid
//   el:   one of ELEMENTS, or '' for none (a weapon's own element still applies to phys)

export const ELEMENTS = ['fire', 'frost', 'storm', 'earth', 'tide', 'gale', 'light', 'shadow', 'arcane'];
export const EL_NAME = { fire: 'Fire', frost: 'Frost', storm: 'Storm', earth: 'Earth', tide: 'Tide', gale: 'Gale', light: 'Light', shadow: 'Shadow', arcane: 'Arcane' };
export const EL_COLOR = { fire: '#ff6a3d', frost: '#8fdcff', storm: '#ffe35c', earth: '#c8a060', tide: '#3fa8ff', gale: '#9cf0c0', light: '#fff4c8', shadow: '#a070ff', arcane: '#ff7ce8', '': '#ffffff' };
/** The status an element leaves behind, and its base chance from a spell. */
export const EL_STATUS = { fire: 'burn', frost: 'chill', storm: 'shock', earth: 'root', tide: 'soak', gale: 'knock', light: 'mark', shadow: 'curse', arcane: '' };

/** Statuses. dot: fraction of max HP lost per turn; skip: loses the turn; mods: stat multipliers while it lasts. */
export const STATUS = {
    burn: { name: 'Burn', icon: '🔥', dot: 0.06, bad: true },
    poison: { name: 'Poison', icon: '☠', dot: 0.08, bad: true },
    chill: { name: 'Chill', icon: '❄', mods: { agi: 0.7 }, bad: true },
    frozen: { name: 'Frozen', icon: '🧊', skip: true, bad: true },
    shock: { name: 'Shock', icon: '⚡', skip: true, bad: true },
    soak: { name: 'Soaked', icon: '💧', mods: { def: 0.85 }, bad: true },
    root: { name: 'Rooted', icon: '🌿', mods: { agi: 0.5 }, bad: true },
    knock: { name: 'Off-balance', icon: '🌀', mods: { def: 0.8, agi: 0.8 }, bad: true },
    mark: { name: 'Marked', icon: '✦', mods: { def: 0.8 }, bad: true },
    curse: { name: 'Cursed', icon: '☾', mods: { atk: 0.8, mag: 0.8 }, bad: true },
    blind: { name: 'Blind', icon: '◌', hitMul: 0.5, bad: true },
    silence: { name: 'Silence', icon: '🤐', noMagic: true, bad: true },
    sleep: { name: 'Sleep', icon: '💤', skip: true, wakeOnHit: true, bad: true },
    slow: { name: 'Slow', icon: '🐢', mods: { agi: 0.5 }, bad: true },
    haste: { name: 'Haste', icon: '⏩', mods: { agi: 1.6 } },
    regen: { name: 'Regen', icon: '✚', hot: 0.07 },
    protect: { name: 'Protect', icon: '🛡', mods: { def: 1.35 } },
    shell: { name: 'Shell', icon: '🔰', mods: { res: 1.35 } },
    atkUp: { name: 'Might', icon: '⚔', mods: { atk: 1.3 } },
    magUp: { name: 'Insight', icon: '✧', mods: { mag: 1.3 } },
    focus: { name: 'Focus', icon: '◎', mods: { atk: 1.6, mag: 1.6 }, oneShot: true },
    taunt: { name: 'Taunt', icon: '❗', taunt: true },
    cover: { name: 'Guarding', icon: '⛨', cover: true },
    evade: { name: 'Vanished', icon: '👤', evade: true },
    ward: { name: 'Ward', icon: '◈', shield: true },
    enfire: { name: 'Fire Blade', icon: '🔥', enchant: 'fire' },
    enfrost: { name: 'Frost Blade', icon: '❄', enchant: 'frost' },
    enstorm: { name: 'Storm Blade', icon: '⚡', enchant: 'storm' },
    enlight: { name: 'Holy Blade', icon: '✦', enchant: 'light' },
    defDown: { name: 'Armor Broken', icon: '⇩', mods: { def: 0.65 }, bad: true },
    resDown: { name: 'Ward Broken', icon: '⇩', mods: { res: 0.65 }, bad: true },
    atkDown: { name: 'Weakened', icon: '⇩', mods: { atk: 0.7 }, bad: true },
    hunted: { name: 'Hunted', icon: '🎯', dmgTaken: 1.25, bad: true },
    guard: { name: 'Defending', icon: '🛡', dmgTaken: 0.5 },
};

/**
 * Elemental reactions: an element landing on a target that carries a status. Checked in order; the first match wins.
 * mul: damage multiplier; consume: the status is removed; add: [status, turns]; spread: the reaction hits every foe.
 */
export const REACTIONS = [
    { el: 'storm', on: 'soak', name: 'Conduct', mul: 1.8, consume: true, add: ['shock', 1] },
    { el: 'frost', on: 'soak', name: 'Flash Freeze', mul: 1.3, consume: true, add: ['frozen', 2] },
    { el: 'fire', on: 'frozen', name: 'Melt', mul: 2.0, consume: true },
    { el: 'earth', on: 'frozen', name: 'Shatter', mul: 1.8, consume: true },
    { el: '', on: 'frozen', name: 'Shatter', mul: 1.5, consume: true },
    { el: 'gale', on: 'burn', name: 'Wildfire', mul: 1.4, spread: ['burn', 3] },
    { el: 'tide', on: 'burn', name: 'Steam Burst', mul: 1.2, consume: true, blindAll: 2 },
    { el: 'fire', on: 'root', name: 'Kindle', mul: 1.5, consume: true, add: ['burn', 4] },
    { el: 'storm', on: 'knock', name: 'Thunderclap', mul: 1.5, consume: true, add: ['shock', 1] },
    { el: 'shadow', on: 'mark', name: 'Eclipse', mul: 1.75, consume: true },
    { el: 'light', on: 'curse', name: 'Dawnbreak', mul: 1.75, consume: true },
    { el: 'earth', on: 'shock', name: 'Grounding', mul: 1.4, consume: true, add: ['root', 2] },
];

/** Party spell resonance: consecutive party spells of one element stack (max 5), +RESONANCE per stack. */
export const RESONANCE = { per: 0.1, max: 5 };

/**
 * Glyphs: spell components inscribed into a hero's spell (Arcanum). An inscription consumes the component.
 * A spell holds as many glyphs as its caster has glyph slots (1, +1 Glyphwright, +1 the Lore gift).
 */
export const GLYPHS = {
    amplify: { name: 'Amplify', desc: '+40% power, +50% MP.', pow: 1.4, mp: 1.5 },
    spread: { name: 'Spread', desc: 'Hits every foe (or heals every ally) at 60% power. +30% MP.', spread: true, pow: 0.6, mp: 1.3 },
    echo: { name: 'Echo', desc: '35% chance the spell casts again for free.', echo: 0.35 },
    siphon: { name: 'Siphon', desc: 'Restores MP equal to 12% of the damage dealt.', siphon: 0.12 },
    linger: { name: 'Linger', desc: 'Leaves a 3-turn burn of 20% power (or a regen, for heals).', linger: true },
    thrift: { name: 'Thrift', desc: '−35% MP cost.', mp: 0.65 },
    hex: { name: 'Hex', desc: 'Doubles the chance of the element\'s status.', hex: 2 },
    ward: { name: 'Ward', desc: 'The caster gains a shield worth 25% of the spell\'s power.', ward: 0.25 },
    pierce: { name: 'Pierce', desc: 'Ignores half of the target\'s Resistance.', pierce: 0.5 },
    infuse_fire: { name: 'Ember Infusion', desc: 'The spell becomes Fire.', infuse: 'fire' },
    infuse_frost: { name: 'Rime Infusion', desc: 'The spell becomes Frost.', infuse: 'frost' },
    infuse_storm: { name: 'Spark Infusion', desc: 'The spell becomes Storm.', infuse: 'storm' },
    infuse_earth: { name: 'Loam Infusion', desc: 'The spell becomes Earth.', infuse: 'earth' },
    infuse_tide: { name: 'Brine Infusion', desc: 'The spell becomes Tide.', infuse: 'tide' },
    infuse_gale: { name: 'Zephyr Infusion', desc: 'The spell becomes Gale.', infuse: 'gale' },
    infuse_light: { name: 'Dawn Infusion', desc: 'The spell becomes Light.', infuse: 'light' },
    infuse_shadow: { name: 'Dusk Infusion', desc: 'The spell becomes Shadow.', infuse: 'shadow' },
};

const A = (id, name, mp, tgt, kind, pow, extra = {}) => ({ id, name, mp, tgt, kind, pow, el: '', hits: 1, ...extra });

/** Every active ability in the game: class skills, spells, sage arts and monster moves. */
export const ABILITIES = Object.fromEntries([
    // ---------------------------------------------------------------- basics
    A('attack', 'Attack', 0, 'foe', 'phys', 1.0, { desc: 'A plain weapon attack.' }),
    // ---------------------------------------------------------------- Fighter
    A('power_strike', 'Power Strike', 3, 'foe', 'phys', 1.6, { desc: 'A heavy two-handed blow.' }),
    A('provoke', 'Provoke', 2, 'self', 'buff', 0, { st: ['taunt', 1, 3], desc: 'Foes target you for 3 turns.' }),
    A('cleave', 'Cleave', 6, 'foes', 'phys', 0.85, { desc: 'Sweeps every foe.' }),
    A('second_wind', 'Second Wind', 8, 'self', 'heal', 0, { pct: 0.35, desc: 'Recover 35% of max HP.' }),
    A('armor_break', 'Armor Break', 7, 'foe', 'phys', 1.2, { st: ['defDown', 0.9, 3], desc: 'Cracks armor: −35% DEF for 3 turns.' }),
    A('rally', 'Rally', 10, 'allies', 'buff', 0, { st: ['atkUp', 1, 3], desc: 'All allies +30% ATK for 3 turns.' }),
    A('titan_blow', 'Titan Blow', 18, 'foe', 'phys', 3.0, { desc: 'Everything behind one swing.' }),
    A('whirlwind', 'Whirlwind', 16, 'foes', 'phys', 0.8, { hits: 2, desc: 'Two spinning sweeps through every foe.' }),
    // ---------------------------------------------------------------- Knight
    A('shield_bash', 'Shield Bash', 4, 'foe', 'phys', 1.2, { st: ['shock', 0.3, 1], desc: 'May stun.' }),
    A('guard_ally', 'Guard', 5, 'ally', 'buff', 0, { st: ['cover', 1, 3], cover: true, desc: 'Take the hits meant for one ally for 3 turns.' }),
    A('lance_charge', 'Lance Charge', 7, 'foe', 'phys', 2.0, { desc: 'A running thrust.' }),
    A('bulwark', 'Bulwark', 10, 'allies', 'buff', 0, { st: ['protect', 1, 3], desc: 'All allies +35% DEF for 3 turns.' }),
    A('piercing_lance', 'Piercing Lance', 10, 'foe', 'phys', 1.8, { pierce: 0.5, desc: 'Ignores half of DEF.' }),
    A('rampart', 'Rampart', 14, 'allies', 'buff', 0, { st: ['shell', 1, 3], desc: 'All allies +35% RES for 3 turns.' }),
    A('dragoon_leap', 'Dragoon Leap', 20, 'foe', 'phys', 3.2, { desc: 'Falls out of the sky.' }),
    A('valor_oath', 'Valor Oath', 22, 'allies', 'buff', 0, { st: ['regen', 1, 4], st2: ['atkUp', 1, 4], desc: 'All allies regenerate and gain Might for 4 turns.' }),
    // ---------------------------------------------------------------- Thief
    A('steal', 'Steal', 0, 'foe', 'steal', 0, { desc: 'Lift an item from a foe.' }),
    A('mug', 'Mug', 4, 'foe', 'steal', 1.2, { gold: true, desc: 'Hit, and pocket some gold.' }),
    A('poison_blade', 'Poison Blade', 4, 'foe', 'phys', 1.0, { st: ['poison', 0.7, 4], desc: 'Envenoms the target.' }),
    A('shadowstep', 'Shadowstep', 8, 'foe', 'phys', 1.5, { crit: 0.6, desc: 'Strikes from the blind side; often critical.' }),
    A('smoke_bomb', 'Smoke Bomb', 8, 'foes', 'debuff', 0, { st: ['blind', 0.6, 3], desc: 'Blinds foes.' }),
    A('assassinate', 'Assassinate', 16, 'foe', 'phys', 2.6, { vsStatus: 1.6, desc: '+60% damage against an afflicted target.' }),
    A('master_steal', 'Master Steal', 6, 'foe', 'steal', 0, { rare: true, desc: 'Steal the rare item.' }),
    // ---------------------------------------------------------------- Ranger
    A('aimed_shot', 'Aimed Shot', 3, 'foe', 'phys', 1.7, { sure: true, desc: 'Never misses.' }),
    A('volley', 'Volley', 6, 'foes', 'phys', 0.8, { desc: 'Arrows over every foe.' }),
    A('hunters_mark', "Hunter's Mark", 5, 'foe', 'debuff', 0, { st: ['hunted', 1, 4], desc: 'The target takes +25% damage for 4 turns.' }),
    A('flame_arrow', 'Flame Arrow', 7, 'foe', 'phys', 1.5, { el: 'fire', st: ['burn', 0.5, 3], desc: 'A burning shot.' }),
    A('pin_down', 'Pin Down', 7, 'foe', 'phys', 1.3, { st: ['root', 0.8, 3], desc: 'Pins the target in place.' }),
    A('frost_arrow', 'Frost Arrow', 9, 'foe', 'phys', 1.5, { el: 'frost', st: ['chill', 0.6, 3], desc: 'A freezing shot.' }),
    A('storm_volley', 'Storm Volley', 16, 'foes', 'phys', 1.1, { el: 'storm', st: ['shock', 0.2, 1], desc: 'Lightning-tipped arrows over every foe.' }),
    A('barrage', 'Barrage', 18, 'rnd', 'phys', 0.65, { hits: 5, desc: 'Five shots at random foes.' }),
    // ---------------------------------------------------------------- Monk
    A('flurry', 'Flurry', 3, 'foe', 'phys', 0.75, { hits: 2, desc: 'Two quick blows.' }),
    A('focus', 'Focus', 2, 'self', 'buff', 0, { st: ['focus', 1, 9], desc: 'Your next attack or spell is +60%.' }),
    A('pressure_point', 'Pressure Point', 6, 'foe', 'phys', 1.3, { st: ['shock', 0.35, 1], desc: 'May stun.' }),
    A('chakra', 'Chakra', 6, 'self', 'heal', 0, { pct: 0.3, cure: true, desc: 'Heal 30% and shake off ailments.' }),
    A('hundred_fists', 'Hundred Fists', 14, 'foe', 'phys', 0.45, { hits: 6, desc: 'Six blurred punches.' }),
    A('aura_of_peace', 'Aura of Peace', 12, 'allies', 'buff', 0, { st: ['regen', 1, 4], desc: 'All allies regenerate for 4 turns.' }),
    A('phoenix_palm', 'Phoenix Palm', 18, 'foe', 'phys', 2.6, { el: 'light', desc: 'A palm strike of burning dawn.' }),
    A('spirit_bomb', 'Spirit Bomb', 24, 'foes', 'phys', 1.7, { el: 'light', desc: 'A sphere of ki over every foe.' }),
    // ---------------------------------------------------------------- Mage
    A('fire', 'Fire', 4, 'foe', 'mag', 1.3, { el: 'fire' }),
    A('fireball', 'Fireball', 9, 'foes', 'mag', 1.0, { el: 'fire' }),
    A('inferno', 'Inferno', 16, 'foe', 'mag', 2.8, { el: 'fire' }),
    A('meteor', 'Meteor', 30, 'foes', 'mag', 2.4, { el: 'fire', st: ['knock', 0.5, 2] }),
    A('frost', 'Frost', 4, 'foe', 'mag', 1.3, { el: 'frost' }),
    A('blizzard', 'Blizzard', 9, 'foes', 'mag', 1.0, { el: 'frost' }),
    A('glacial_spike', 'Glacial Spike', 16, 'foe', 'mag', 2.8, { el: 'frost', st: ['frozen', 0.35, 2] }),
    A('absolute_zero', 'Absolute Zero', 30, 'foes', 'mag', 2.2, { el: 'frost', st: ['frozen', 0.4, 2] }),
    A('spark', 'Spark', 4, 'foe', 'mag', 1.3, { el: 'storm' }),
    A('chain_lightning', 'Chain Lightning', 10, 'foes', 'mag', 1.0, { el: 'storm' }),
    // ---------------------------------------------------------------- Cleric
    A('cure', 'Cure', 4, 'ally', 'heal', 1.4),
    A('cura', 'Cura', 10, 'allies', 'heal', 1.0),
    A('curaga', 'Curaga', 16, 'ally', 'heal', 3.0),
    A('miracle', 'Miracle', 34, 'allies', 'heal', 2.4, { cure: true }),
    A('protect', 'Protect', 5, 'ally', 'buff', 0, { st: ['protect', 1, 4] }),
    A('esuna', 'Esuna', 6, 'ally', 'cure', 0, { cure: true, desc: 'Removes ailments.' }),
    A('raise', 'Raise', 16, 'ko', 'revive', 0.3, { desc: 'Revives a fallen ally with 30% HP.' }),
    A('sanctuary', 'Sanctuary', 24, 'allies', 'buff', 0, { st: ['regen', 1, 4], st2: ['shell', 1, 4] }),
    A('smite', 'Smite', 4, 'foe', 'mag', 1.3, { el: 'light' }),
    A('holy_mark', 'Holy Mark', 6, 'foe', 'debuff', 0, { el: 'light', st: ['mark', 1, 4] }),
    A('banish', 'Banish', 16, 'foe', 'mag', 2.6, { el: 'light', vsHush: 2 }),
    A('judgment', 'Judgment', 30, 'foes', 'mag', 2.1, { el: 'light' }),
    // ---------------------------------------------------------------- Druid
    A('stone', 'Stone', 4, 'foe', 'mag', 1.3, { el: 'earth' }),
    A('quake', 'Quake', 10, 'foes', 'mag', 1.0, { el: 'earth' }),
    A('stalagmite', 'Stalagmite', 16, 'foe', 'mag', 2.8, { el: 'earth', st: ['root', 0.6, 3] }),
    A('gaias_wrath', "Gaia's Wrath", 30, 'foes', 'mag', 2.3, { el: 'earth', st: ['root', 0.5, 3] }),
    A('splash', 'Splash', 3, 'foe', 'mag', 1.2, { el: 'tide', st: ['soak', 0.8, 3] }),
    A('downpour', 'Downpour', 9, 'foes', 'mag', 0.85, { el: 'tide', st: ['soak', 0.6, 3] }),
    A('regrowth', 'Regrowth', 8, 'ally', 'heal', 1.2, { st: ['regen', 1, 4] }),
    A('monsoon', 'Monsoon', 28, 'foes', 'mag', 2.1, { el: 'tide', st: ['soak', 0.8, 3] }),
    A('barkskin', 'Barkskin', 6, 'ally', 'buff', 0, { st: ['protect', 1, 4] }),
    A('spirit_wolf', 'Spirit Wolf', 12, 'foe', 'hybrid', 1.1, { hits: 2, desc: 'A wolf of green light bites twice.' }),
    // ---------------------------------------------------------------- Spellblade
    A('enfire', 'Enfire', 6, 'self', 'buff', 0, { st: ['enfire', 1, 4], desc: 'Your attacks become Fire.' }),
    A('enfrost', 'Enfrost', 6, 'self', 'buff', 0, { st: ['enfrost', 1, 4], desc: 'Your attacks become Frost.' }),
    A('enstorm', 'Enstorm', 6, 'self', 'buff', 0, { st: ['enstorm', 1, 4], desc: 'Your attacks become Storm.' }),
    A('spellstrike', 'Spellstrike', 10, 'foe', 'hybrid', 2.0, { desc: 'Steel and spell together, in your blade\'s element.' }),
    A('arcane_cleave', 'Arcane Cleave', 18, 'foes', 'hybrid', 1.3, { desc: 'A spell-edged sweep through every foe.' }),
    A('runic_burst', 'Runic Burst', 26, 'foe', 'hybrid', 3.4, { el: 'arcane' }),
    // ---------------------------------------------------------------- Paladin
    A('holy_strike', 'Holy Strike', 8, 'foe', 'phys', 2.0, { el: 'light', vsHush: 1.5 }),
    A('lay_on_hands', 'Lay on Hands', 10, 'ally', 'heal', 2.6, { cure: true }),
    A('divine_shield', 'Divine Shield', 14, 'self', 'buff', 0, { st: ['ward', 1, 3], wardPct: 0.6, desc: 'A shield worth 60% of your max HP.' }),
    A('aura_valor', 'Aura of Valor', 18, 'allies', 'buff', 0, { st: ['protect', 1, 4], st2: ['atkUp', 1, 4] }),
    A('sacred_judgment', 'Sacred Judgment', 28, 'foes', 'hybrid', 1.8, { el: 'light' }),
    // ---------------------------------------------------------------- Shadow
    A('shadow_strike', 'Shadow Strike', 7, 'foe', 'phys', 1.8, { el: 'shadow', st: ['blind', 0.4, 2] }),
    A('vanish', 'Vanish', 8, 'self', 'buff', 0, { st: ['evade', 1, 2], desc: 'Untouchable until your next turn.' }),
    A('venom_fang', 'Venom Fang', 10, 'foe', 'phys', 1.4, { st: ['poison', 1, 5], desc: 'A deep, certain poison.' }),
    A('throat_chop', 'Throat Chop', 8, 'foe', 'phys', 1.2, { st: ['silence', 0.7, 3] }),
    A('thousand_cuts', 'Thousand Cuts', 24, 'foe', 'phys', 0.5, { hits: 8 }),
    // ---------------------------------------------------------------- Warden
    A('thorn_arrow', 'Thorn Arrow', 6, 'foe', 'phys', 1.6, { el: 'earth', st: ['root', 0.6, 3] }),
    A('wild_hunt', 'Wild Hunt', 14, 'foes', 'hybrid', 1.2, { hits: 2 }),
    A('rain_of_thorns', 'Rain of Thorns', 22, 'foes', 'phys', 1.6, { el: 'earth', st: ['poison', 0.4, 3] }),
    A('natures_mark', "Nature's Mark", 6, 'foe', 'debuff', 0, { st: ['hunted', 1, 5], st2: ['soak', 1, 3] }),
    // ---------------------------------------------------------------- Sagecaller
    A('sixfold_song', 'Sixfold Song', 60, 'foes', 'mag', 4.2, { el: 'arcane', desc: 'All six sages sing through you.' }),
    A('sage_chorus', 'Sage Chorus', 40, 'allies', 'heal', 3.0, { cure: true, st: ['regen', 1, 4] }),
    // ---------------------------------------------------------------- Sage arts (every hero learns these)
    A('verdant_bloom', 'Verdant Bloom', 18, 'allies', 'heal', 1.6, { st: ['regen', 1, 4], sage: 'forest' }),
    A('maelstrom', 'Maelstrom', 22, 'foes', 'mag', 2.4, { el: 'tide', st: ['soak', 1, 3], sage: 'tide' }),
    A('sunforge', 'Sunforge', 24, 'foes', 'mag', 2.6, { el: 'fire', st: ['burn', 0.7, 3], sage: 'ember' }),
    A('tempest', 'Tempest', 26, 'foes', 'mag', 2.7, { el: 'storm', st: ['shock', 0.3, 1], sage: 'sky' }),
    A('codex_arcana', 'Codex Arcana', 24, 'foe', 'mag', 3.6, { el: 'arcane', pierce: 1, sage: 'academy' }),
    A('hourglass', 'Hourglass', 28, 'allies', 'buff', 0, { st: ['haste', 1, 4], foeSt: ['slow', 0.8, 4], sage: 'desert' }),
    A('scan', 'Scan', 0, 'foe', 'scan', 0, { desc: 'Reveal HP, weaknesses and what it carries.' }),
    // ---------------------------------------------------------------- monster moves
    A('m_bite', 'Bite', 0, 'foe', 'phys', 1.2),
    A('m_claw', 'Rending Claw', 0, 'foe', 'phys', 1.35),
    A('m_slam', 'Slam', 0, 'foe', 'phys', 1.5),
    A('m_gore', 'Gore', 0, 'foe', 'phys', 1.6, { st: ['knock', 0.4, 2] }),
    A('m_sting', 'Sting', 0, 'foe', 'phys', 1.0, { st: ['poison', 0.5, 4] }),
    A('m_spores', 'Spore Cloud', 0, 'foes', 'debuff', 0, { st: ['poison', 0.4, 3] }),
    A('m_lull', 'Lullaby', 0, 'foes', 'debuff', 0, { st: ['sleep', 0.35, 2] }),
    A('m_hush', 'Hush', 0, 'foe', 'debuff', 0, { st: ['silence', 0.6, 3] }),
    A('m_thorns', 'Thornwhip', 0, 'foes', 'mag', 0.8, { el: 'earth', st: ['root', 0.3, 2] }),
    A('m_vine', 'Strangling Vine', 0, 'foe', 'mag', 1.4, { el: 'earth', st: ['root', 0.6, 3] }),
    A('m_howl', 'Howl', 0, 'self', 'buff', 0, { st: ['atkUp', 1, 3] }),
    A('m_bubble', 'Bubble Jet', 0, 'foe', 'mag', 1.3, { el: 'tide', st: ['soak', 0.7, 3] }),
    A('m_wave', 'Undertow', 0, 'foes', 'mag', 0.9, { el: 'tide', st: ['soak', 0.5, 3] }),
    A('m_siren', 'Siren Song', 0, 'foes', 'debuff', 0, { st: ['sleep', 0.3, 2] }),
    A('m_shock', 'Eel Shock', 0, 'foe', 'mag', 1.4, { el: 'storm', st: ['shock', 0.3, 1] }),
    A('m_ember', 'Ember Spit', 0, 'foe', 'mag', 1.3, { el: 'fire', st: ['burn', 0.5, 3] }),
    A('m_flame', 'Flame Breath', 0, 'foes', 'mag', 1.0, { el: 'fire', st: ['burn', 0.4, 3] }),
    A('m_magma', 'Magma Burst', 0, 'foes', 'mag', 1.3, { el: 'fire' }),
    A('m_gust', 'Gust', 0, 'foes', 'mag', 0.9, { el: 'gale', st: ['knock', 0.4, 2] }),
    A('m_thunder', 'Thunderclap', 0, 'foe', 'mag', 1.5, { el: 'storm', st: ['shock', 0.25, 1] }),
    A('m_dive', 'Sky Dive', 0, 'foe', 'phys', 1.7),
    A('m_ink', 'Ink Splash', 0, 'foe', 'debuff', 0, { st: ['blind', 0.7, 3] }),
    A('m_rune', 'Rune Bolt', 0, 'foe', 'mag', 1.4, { el: 'arcane' }),
    A('m_paper', 'Papercut Storm', 0, 'foes', 'phys', 0.8),
    A('m_sand', 'Sandblast', 0, 'foes', 'mag', 0.9, { el: 'earth', st: ['blind', 0.3, 2] }),
    A('m_curse', 'Tomb Curse', 0, 'foe', 'debuff', 0, { el: 'shadow', st: ['curse', 0.8, 4] }),
    A('m_drain', 'Life Drain', 0, 'foe', 'mag', 1.2, { el: 'shadow', drain: 0.5 }),
    A('m_void', 'Void Pulse', 0, 'foes', 'mag', 1.1, { el: 'shadow' }),
    A('m_mend', 'Mend', 0, 'ally', 'heal', 1.3),
    A('m_guard', 'Harden', 0, 'self', 'buff', 0, { st: ['protect', 1, 3] }),
    A('m_slow', 'Time Snare', 0, 'foe', 'debuff', 0, { st: ['slow', 0.8, 3] }),
    A('m_frostbite', 'Frostbite', 0, 'foe', 'mag', 1.3, { el: 'frost', st: ['chill', 0.6, 3] }),
    A('m_crush', 'Crushing Blow', 0, 'foe', 'phys', 2.2),
    A('m_rampage', 'Rampage', 0, 'foes', 'phys', 1.1),
    A('m_lightbeam', 'Prism Beam', 0, 'foes', 'mag', 1.2, { el: 'light' }),
    A('m_silence_all', 'Great Hush', 0, 'foes', 'debuff', 0, { st: ['silence', 0.5, 3] }),
    A('m_unmake', 'Unmaking', 0, 'foes', 'mag', 1.6, { el: 'shadow', st: ['curse', 0.4, 3] }),
    A('m_flee', 'Scurry', 0, 'self', 'flee', 0),
].map((a) => [a.id, a]));
