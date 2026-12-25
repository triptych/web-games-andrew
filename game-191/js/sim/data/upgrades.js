// Permanent upgrades, bought with xenite cores in Rivet's workshop. They survive everything, including you.
// cost(level) in cores for the next level.

export const UPGRADES = {
    hull:     { name: 'Hull Frames', icon: 0, max: 6, cost: (l) => 3 + l * 2 + l * l, desc: '+12 starting hull', row: 0 },
    shield:   { name: 'Shield Coils', icon: 1, max: 5, cost: (l) => 3 + l * 2 + l * l, desc: '+8 shield', row: 0 },
    battery:  { name: 'Deep Cells', icon: 2, max: 5, cost: (l) => 3 + l * 2 + l * l, desc: '+15 battery, and it trickles back faster', row: 0 },
    servos:   { name: 'Leg Servos', icon: 3, max: 4, cost: (l) => 4 + l * 3 + l * l, desc: '+4% walking speed', row: 0 },
    gunnery:  { name: 'Gunnery Suite', icon: 4, max: 6, cost: (l) => 4 + l * 3 + l * l, desc: '+6% gun damage', row: 1 },
    ordnance: { name: 'Ordnance Bay', icon: 5, max: 5, cost: (l) => 3 + l * 2 + l * l, desc: '+8% rocket damage, +1 rocket carried', row: 1 },
    drums:    { name: 'Bigger Drums', icon: 6, max: 4, cost: (l) => 2 + l * 3, desc: '+50 ammo carried', row: 1 },
    foundry:  { name: 'Warm Bench', icon: 7, max: 3, cost: (l) => 6 + l * 6, desc: 'Start each run with one free gun upgrade', row: 1 },
    hold:     { name: 'Cargo Hold', icon: 8, max: 4, cost: (l) => 3 + l * 4, desc: '+2 cargo slots', row: 2 },
    purse:    { name: 'Petty Cash', icon: 9, max: 4, cost: (l) => 3 + l * 2, desc: '+60 scrip at the start of a run', row: 2 },
    insure:   { name: 'Salvage Insurance', icon: 10, max: 3, cost: (l) => 4 + l * 4, desc: 'Keep 20% of your scrip when Dolly is lost', row: 2 },
    reroll:   { name: 'Second Opinion', icon: 11, max: 3, cost: (l) => 4 + l * 3, desc: 'Reroll the Field Mod choice once more per run', row: 2 },
    lift:     { name: 'Express Lift', icon: 12, max: 3, cost: (l) => 8 + l * 6, desc: 'Start a run at the next sector whose boss you have beaten, with gear to match', row: 3 },
    patch:    { name: 'Auto-Welder', icon: 13, max: 3, cost: (l) => 6 + l * 7, desc: 'Repairs 8 hull for every deck cleared', row: 3 },
    phoenix:  { name: 'Black Box', icon: 14, max: 1, cost: () => 40, desc: 'Once per run, come back from 0 hull with half', row: 3 },
    drone:    { name: 'Drone Cradle', icon: 15, max: 1, cost: () => 26, desc: 'Start each run with a Shoulder Drone', row: 3 },
};
export const UPGRADE_IDS = Object.keys(UPGRADES);
export const UPGRADE_ROWS = ['Chassis', 'Weapons', 'Logistics', 'Long Haul'];
