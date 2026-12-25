// Field Mods: pick one of three after every deck. They last for the run. `max` is how many times one can be taken.
// `tags` say what a mod is about: the offers lean toward what Dolly already carries (rollPerks in ../shop.js), so a run
// grows into something. `needs` is a list of things of which at least one must be aboard for the mod to do anything.
// `bp` mods are only offered once Rivet has their blueprint.

export const PERKS = {
    crusher:   { name: 'Crusher Feet', icon: 0, max: 3, tags: ['dash'], desc: 'Dashes hit 60% harder, and a kill gives the battery back.' },
    leech:     { name: 'Scrap Eater', icon: 1, max: 3, tags: ['tank'], desc: 'Every 12 kills repair 4 hull.' },
    thorns:    { name: 'Live Plating', icon: 2, max: 2, tags: ['shock', 'tank'], desc: 'When something hits you, everything near you takes 30 shock damage.' },
    volatile:  { name: 'Chain Reaction', icon: 3, max: 2, tags: ['boom'], desc: 'Xenos you kill have a 15% chance to explode.' },
    steady:    { name: 'Planted Stance', icon: 4, max: 3, tags: ['gun'], desc: 'Stand still for half a second: +25% damage until you move.' },
    runner:    { name: 'Hot Hydraulics', icon: 5, max: 3, tags: ['dash'], desc: '+9% walking speed, and dashes recharge 15% faster.' },
    salvage:   { name: 'Magnetic Hold', icon: 6, max: 2, tags: ['loot'], desc: 'Pick things up from much farther away. +10% scrip.' },
    demo:      { name: 'Demolition Permit', icon: 7, max: 3, tags: ['boom', 'rocket'], desc: 'Explosions of every kind do 25% more damage, crates included, and hurt you 30% less.' },
    capac:     { name: 'Spare Capacitors', icon: 8, max: 3, tags: ['shock', 'shield', 'dash'], desc: '+25 maximum battery, and shields return a second sooner.' },
    plates:    { name: 'Welded Plate', icon: 9, max: 4, tags: ['tank'], desc: '+18 maximum hull. Repairs 18 right away.' },
    crit:      { name: 'Weak Spot Finder', icon: 10, max: 3, tags: ['gun'], desc: '10% of hits do triple damage.' },
    frost:     { name: 'Coolant Leak', icon: 11, max: 2, tags: ['ice', 'gun'], desc: 'Your shots have a 9% chance to freeze for a second. Frozen xenos take 40% more.' },
    opener:    { name: 'First Impression', icon: 12, max: 2, tags: ['gun'], desc: '+45% damage to xenos at full health.' },
    drone:     { name: 'Shoulder Drone', icon: 13, max: 3, tags: ['drone'], desc: 'A small drone fires at whatever is nearest.' },
    lucky:     { name: 'Lucky Rivet', icon: 14, max: 2, tags: ['loot'], desc: 'Crates and xenos drop more, and rarer things.' },
    rocketeer: { name: 'Spare Tube', icon: 15, max: 2, tags: ['rocket'], desc: '25% of rockets cost nothing. +2 rockets carried.' },
    // the ones that change how you play
    hotfoot:   { name: 'Hot Feet', icon: 16, max: 2, tags: ['dash', 'fire'], desc: 'A dash leaves a trail of fire behind it.' },
    wildfire:  { name: 'Wildfire', icon: 17, max: 2, tags: ['fire'], desc: 'Your shots have a 12% chance to set xenos alight. One that dies burning passes the fire to everything near it.' },
    shatter:   { name: 'Shatter', icon: 18, max: 2, tags: ['ice'], needs: ['ice'], desc: 'Xenos that die frozen burst into shards, which hurt and chill whatever stands near.' },
    jumper:    { name: 'Jumper Leads', icon: 19, max: 2, tags: ['shock', 'boom'], desc: 'Every explosion throws lightning at three more xenos. Red crates count.' },
    reactive:  { name: 'Reactive Plating', icon: 20, max: 2, tags: ['shield', 'rocket'], desc: 'When your shield breaks, five small rockets go looking for whoever did it.' },
    ricochet:  { name: 'Ricochet', icon: 21, max: 2, tags: ['gun'], needs: ['bolt'], bp: 8, desc: 'Shots bounce off walls once more, and hit 25% harder after a bounce.' },
    bomblets:  { name: 'Cluster Charge', icon: 22, max: 2, tags: ['rocket', 'boom'], desc: 'Every rocket drops three bomblets where it lands.' },
    dividend:  { name: 'Blast Dividend', icon: 23, max: 1, tags: ['rocket', 'boom', 'loot'], desc: 'Every red crate that goes off puts a rocket back in the rack.' },
    powder:    { name: 'Loaded Crates', icon: 24, max: 1, tags: ['boom', 'loot'], bp: 8, desc: 'Grey crates explode as well, never on you. Red ones no longer hurt you either.' },
    quick:     { name: 'Quick Hands', icon: 25, max: 2, tags: ['gun'], needs: ['two'], bp: 6, desc: 'After you swap guns, the new one does 45% more damage and fires faster for 2.5 seconds.' },
    backhand:  { name: 'Backhand', icon: 26, max: 1, tags: ['dash'], bp: 8, desc: 'Dash through a shot and it goes back where it came from, four times as hard.' },
    hoard:     { name: 'Cargo Cult', icon: 27, max: 2, tags: ['loot', 'gun'], bp: 8, desc: '+3% damage for every thing in the hold. Selling can wait.' },
    gilded:    { name: 'Gold Plate', icon: 28, max: 1, tags: ['loot', 'tank'], bp: 10, desc: 'Take 1% less damage for every 40 scrip you carry, up to 30%.' },
    follow:    { name: 'Follow Through', icon: 29, max: 1, tags: ['gun', 'dash'], bp: 8, desc: 'Damage a dead xeno had no use for goes to the nearest one instead.' },
    canopy:    { name: 'Open Canopy', icon: 30, max: 1, tags: ['gun', 'rocket'], bp: 10, desc: '+40% damage of every kind. A quarter less hull.' },
    uplink:    { name: 'Drone Uplink', icon: 31, max: 1, tags: ['drone'], needs: ['drone'], desc: 'Drones and sentries fire faster, and what they hit takes 25% more from you for two seconds.' },
};
export const PERK_IDS = Object.keys(PERKS);
