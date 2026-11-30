// The probe's skill tree: six branches of attacks and systems. A node needs one rank in its `req` first; a rank
// costs `cost` skill points (1 SP per probe level). `fx` names the stat it adds `per` rank of (js/sim/stats.js).
// Ability nodes unlock a button; their ranks make it stronger.

export const BRANCHES = [
    { id: 'kinetic', name: 'Kinetic', icon: 0, colour: '#ffb35c', blurb: 'The spike gun: raw damage, crits, more barrels.' },
    { id: 'energy', name: 'Energy', icon: 1, colour: '#7fd8ff', blurb: 'Arcs and storms that jump between targets and shatter shields.' },
    { id: 'swarm', name: 'Swarm', icon: 2, colour: '#9dff7a', blurb: 'Nanite clouds that eat armour and pay you for every kill.' },
    { id: 'control', name: 'Gravity', icon: 3, colour: '#c59bff', blurb: 'Slow, freeze, pull and push the waves around.' },
    { id: 'bulwark', name: 'Bulwark', icon: 4, colour: '#ffe07a', blurb: 'Integrity, plating, shields and repairs.' },
    { id: 'command', name: 'Command', icon: 5, colour: '#ff8fb3', blurb: 'Your minions and assimilated defenders.' },
];

const n = (branch, id, tier, req, name, max, fx, per, desc, extra = {}) => ({ branch, id, tier, req, name, max, fx, per, desc, cost: tier + 1, ...extra });

export const SKILLS = [
    // Kinetic
    n('kinetic', 'k_dmg', 0, null, 'Spike Rounds', 20, 'dmgPct', 0.1, '+10% probe damage per rank.'),
    n('kinetic', 'k_rate', 1, 'k_dmg', 'Autoloader', 15, 'ratePct', 0.06, '+6% fire rate per rank.'),
    n('kinetic', 'k_crit', 1, 'k_dmg', 'Weak Points', 10, 'critAdd', 0.025, '+2.5% critical chance per rank.'),
    n('kinetic', 'k_critmul', 2, 'k_crit', 'Shatter', 10, 'critMulAdd', 0.25, '+25% critical damage per rank.'),
    n('kinetic', 'k_multi', 2, 'k_rate', 'Twin Barrels', 3, 'multishot', 1, 'Fire at one more target per rank.'),
    n('kinetic', 'k_rail', 3, 'k_critmul', 'Railgun', 5, 'railgun', 1, 'Every 8th shot is a rail that pierces a whole line for 4× damage (+1× per rank).'),
    n('kinetic', 'k_barrage', 3, 'k_multi', 'Spike Barrage', 5, 'barrage', 1, 'Every 12 s, a ring of spikes bursts out from the probe.'),
    n('kinetic', 'a_overdrive', 2, 'k_rate', 'Overdrive', 5, 'abOverdrive', 1, 'Ability: double fire rate for 10 s (+2 s per rank).', { ability: 'overdrive' }),
    // Energy
    n('energy', 'e_arc', 0, null, 'Arc Lightning', 10, 'arcChance', 0.06, '6% per rank that a hit arcs to nearby enemies for 80% damage.'),
    n('energy', 'e_chain', 1, 'e_arc', 'Chain Conductor', 5, 'arcChains', 1, 'Arcs jump to one more enemy per rank.'),
    n('energy', 'e_shield', 1, 'e_arc', 'Overcharge', 10, 'vsShieldPct', 0.15, '+15% damage to shields and fliers per rank.'),
    n('energy', 'e_tesla', 2, 'e_chain', 'Tesla Field', 10, 'tesla', 1, 'An aura that zaps everything within 4 units of the probe.'),
    n('energy', 'e_ion', 3, 'e_tesla', 'Ion Storm', 5, 'ion', 1, 'Lightning strikes random enemies every 2 s.'),
    n('energy', 'e_capacitor', 2, 'e_shield', 'Capacitor Banks', 10, 'energyPct', 0.12, '+12% to every energy attack per rank.'),
    n('energy', 'a_emp', 3, 'e_capacitor', 'EMP Burst', 5, 'abEmp', 1, 'Ability: stun every enemy for 3 s and strip their shields.', { ability: 'emp' }),
    // Swarm
    n('swarm', 's_cloud', 0, null, 'Nanoswarm', 10, 'cloudChance', 0.06, '6% per rank that a hit leaves a nanite cloud that eats enemies.'),
    n('swarm', 's_corrode', 1, 's_cloud', 'Corrosion', 10, 'corrode', 0.08, 'Nanites strip 8% armour per rank.'),
    n('swarm', 's_harvest', 1, 's_cloud', 'Assimilation Field', 15, 'nanitePct', 0.08, '+8% nanites from every kill per rank.'),
    n('swarm', 's_swarmdmg', 2, 's_corrode', 'Hungry Nanites', 10, 'swarmPct', 0.15, '+15% swarm damage per rank.'),
    n('swarm', 's_goo', 3, 's_swarmdmg', 'Grey Goo', 5, 'goo', 1, 'A kill spreads a cloud onto its neighbours.'),
    n('swarm', 's_replicate', 2, 's_harvest', 'Replicators', 5, 'replicate', 0.04, '4% per rank that a kill builds a nanite mite that fights for 15 s.'),
    n('swarm', 'a_surge', 3, 's_replicate', 'Nanite Surge', 5, 'abSurge', 1, 'Ability: triple nanites from kills for 15 s.', { ability: 'surge' }),
    // Control
    n('control', 'c_range', 0, null, 'Long Sight', 10, 'rangePct', 0.04, '+4% range per rank.'),
    n('control', 'c_well', 1, 'c_range', 'Gravity Well', 10, 'well', 1, 'Enemies near the probe slow by 4% per rank (max 40%).'),
    n('control', 'c_stasis', 1, 'c_range', 'Stasis Rounds', 10, 'stasis', 0.02, '2% per rank that a hit freezes for 1.5 s.'),
    n('control', 'c_repulse', 2, 'c_well', 'Repulsor', 5, 'repulse', 1, 'Every 6 s, a pulse throws back enemies touching the probe.'),
    n('control', 'c_horizon', 3, 'c_repulse', 'Event Horizon', 5, 'horizon', 1, 'A black hole opens on the thickest crowd every 15 s.'),
    n('control', 'c_tap', 2, 'c_stasis', 'Guided Strike', 10, 'tapPct', 0.25, '+25% tap damage per rank.'),
    n('control', 'a_orbital', 0, null, 'Orbital Strike', 10, 'abOrbital', 1, 'Ability: a strike from orbit on the thickest crowd (+30% per rank).', { ability: 'orbital', free: 1 }),
    // Bulwark
    n('bulwark', 'b_hp', 0, null, 'Hull Lattice', 20, 'hpPct', 0.15, '+15% integrity per rank.'),
    n('bulwark', 'b_regen', 1, 'b_hp', 'Self-Repair', 15, 'regenPct', 0.2, '+20% integrity regeneration per rank.'),
    n('bulwark', 'b_plate', 1, 'b_hp', 'Plating', 10, 'armorPct', 0.03, 'Take 3% less damage per rank.'),
    n('bulwark', 'b_thorns', 2, 'b_plate', 'Thorns', 10, 'thorns', 0.1, 'Enemies touching the probe take 10% of its damage per second per rank.'),
    n('bulwark', 'b_shield', 2, 'b_regen', 'Shield Lattice', 10, 'shieldPct', 0.06, 'A shield of 6% integrity per rank that recharges.'),
    n('bulwark', 'b_emergency', 3, 'b_shield', 'Emergency Protocol', 3, 'emergency', 1, 'At 25% integrity, repair 40% at once (90 s cooldown, -15 s per rank).'),
    // Command
    n('command', 'm_dmg', 0, null, 'Combat Uplink', 20, 'minionDmgPct', 0.12, '+12% minion and defender damage per rank.'),
    n('command', 'm_hp', 1, 'm_dmg', 'Reinforced Frames', 15, 'minionHpPct', 0.12, '+12% minion and defender health per rank.'),
    n('command', 'm_respawn', 1, 'm_dmg', 'Fast Fabrication', 8, 'respawnPct', 0.07, 'Fallen units return 7% sooner per rank.'),
    n('command', 'm_xp', 2, 'm_hp', 'Drill Instructor', 10, 'unitXpPct', 0.15, 'Defenders learn 15% faster per rank.'),
    n('command', 'm_slot', 3, 'm_xp', 'Expanded Uplink', 2, 'slotAdd', 1, 'Deploy one more assimilated defender per rank.'),
    n('command', 'm_swarm', 2, 'm_respawn', 'Swarm Doctrine', 5, 'droneCap', 1, 'Build one more drone per rank.'),
];

export const SKILL_BY_ID = Object.fromEntries(SKILLS.map((s) => [s.id, s]));
export const ABILITIES = [
    { id: 'orbital', name: 'Orbital Strike', key: '1', cd: 30, icon: 6, skill: 'a_orbital' },
    { id: 'overdrive', name: 'Overdrive', key: '2', cd: 60, icon: 7, skill: 'a_overdrive' },
    { id: 'emp', name: 'EMP Burst', key: '3', cd: 45, icon: 8, skill: 'a_emp' },
    { id: 'surge', name: 'Nanite Surge', key: '4', cd: 90, icon: 9, skill: 'a_surge' },
];
