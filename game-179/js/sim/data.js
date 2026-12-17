// LANTERNFALL — the tables: crew, survivors, pods, biomes, enemies, missions, research and
// upgrades. Pure data, shared by the sim, the UI and the tests.

// ------------------------------------------------------------------ crew
// skill 1..3 per station; `ability` is what they bring on an away team.
export const STATIONS = [
    { id: 'medbay', name: 'Med Bay', icon: '✚', blurb: 'Treats patients in beds and quarantine. Each point of medicine heals faster and slows the illness.' },
    { id: 'engineering', name: 'Engineering', icon: '⚙', blurb: 'Adds reactor power, patches the hull and refines salvage into fuel.' },
    { id: 'sensors', name: 'Sensors', icon: '◉', blurb: 'Finds escape pods, forecasts storms and tracks the Corsairs.' },
    { id: 'lab', name: 'Lab', icon: '⚗', blurb: 'Researches the illness and new tools.' },
    { id: 'armory', name: 'Armory', icon: '▲', blurb: 'Presses ammunition from salvage and guards the airlock.' },
    { id: 'rest', name: 'Rest', icon: '☾', blurb: 'Sleep. Fatigue falls fast and morale rises.' },
    { id: 'away', name: 'Away Team', icon: '⇣', blurb: 'Drops with you. Brings an ability to the surface. Tiring.' },
];
export const STATION_IDS = STATIONS.map((s) => s.id);

export const CREW = [
    { id: 'okafor', name: 'Dr. Inés Okafor', short: 'Okafor', role: 'Medic', portrait: 'crew_okafor', skills: { medbay: 3, lab: 2 }, ability: 'stim',
      bio: 'Ship\'s doctor. Calm as a held breath. Believes everyone can be saved until the moment they can\'t, and then tries anyway.' },
    { id: 'reyes', name: 'Tamsin "Tam" Reyes', short: 'Reyes', role: 'Engineer', portrait: 'crew_reyes', skills: { engineering: 3, armory: 2 }, ability: 'sentry',
      bio: 'Keeps the Lantern alive with tape, swearing and a socket set she calls "the Choir".' },
    { id: 'asante', name: 'Kofi Asante', short: 'Asante', role: 'Scout', portrait: 'crew_asante', skills: { sensors: 2, armory: 1 }, ability: 'sonar',
      bio: 'Pathfinder. Mapped three moons on foot. Hums when he is frightened, which is how you know.' },
    { id: 'brandt', name: 'Yuki Brandt', short: 'Brandt', role: 'Sensors & Comms', portrait: 'crew_brandt', skills: { sensors: 3, lab: 1 }, ability: 'forecast',
      bio: 'Your voice in the dark. Reads storms the way other people read faces.' },
    { id: 'grieve', name: 'Hollis Grieve', short: 'Grieve', role: 'Security', portrait: 'crew_grieve', skills: { armory: 3, engineering: 1 }, ability: 'barrage',
      bio: 'Ex-HTD security. Left the company. Has not said why.' },
    { id: 'nandakumar', name: 'Dr. Priya Nandakumar', short: 'Nandakumar', role: 'Xenobiologist', portrait: 'crew_nandakumar', skills: { lab: 3, medbay: 1 }, ability: 'calm',
      bio: 'Came for the fungus, stayed for the rescue. Talks to samples. They do not answer, yet.' },
];

export const ABILITIES = {
    stim: { name: 'Stim', key: 'Okafor', cd: 24, desc: 'Heal 45 and steady your aim. Pods stabilise twice as fast.' },
    sentry: { name: 'Sentry', key: 'Reyes', cd: 30, desc: 'Drop an auto-turret for 20 s.' },
    sonar: { name: 'Sonar', key: 'Asante', cd: 18, desc: 'See every creature, pirate and objective through rock for 8 s. Move 10% faster.' },
    forecast: { name: 'Lull', key: 'Brandt', cd: 32, desc: 'Brandt reads the storm: no lightning, vents or rockfall for 10 s.' },
    barrage: { name: 'Barrage', key: 'Grieve', cd: 34, desc: 'Call a mortar strike where you aim. Huge damage after 1 s.' },
    calm: { name: 'Calm', key: 'Nandakumar', cd: 26, desc: 'A pheromone burst stuns creatures within 16 m for 5 s. Double samples.' },
};

// ------------------------------------------------------------------ survivors
// portrait: index into assets/art/surv_NN.jpg. infected: illness stage at the start (-1 none).
// trait: what they do once recovered (volunteer: a station they help, +1 skill there).
export const SURVIVORS = [
    { id: 0, name: 'Augustin Pell', age: 81, desc: 'Retired conductor in a crushed tuxedo.', trait: 'elder', hp: 55, infected: -1, volunteer: null, perk: 'Tells the crew stories of the old liners. Morale +2 a day.' },
    { id: 1, name: 'Lottie Vance', age: 7, desc: 'Will not let go of the rabbit.', trait: 'child', hp: 60, infected: -1, volunteer: null, perk: 'The crew works harder with her aboard. Morale +3 a day.' },
    { id: 2, name: 'Dev Raman', age: 34, desc: 'Grace steward. Still in uniform. Still helping.', trait: 'steward', hp: 70, infected: -1, volunteer: 'medbay', perk: 'Volunteers in the Med Bay.' },
    { id: 3, name: 'Jun Park', age: 16, desc: 'Headphones on. Hears radio in the static.', trait: 'listener', hp: 75, infected: -1, volunteer: 'sensors', perk: 'Volunteers at Sensors.' },
    { id: 4, name: 'Rosa Delacroix', age: 29, desc: 'Seven months pregnant. Furious about it.', trait: 'expecting', hp: 50, infected: -1, volunteer: null, perk: 'If she reaches term aboard, everyone will remember why.' },
    { id: 5, name: 'Celeste Marr', age: 44, desc: 'Lounge singer. Sequins and soot.', trait: 'singer', hp: 65, infected: -1, volunteer: null, perk: 'Sings in the mess. Crew fatigue falls 5 more a day.' },
    { id: 6, name: 'Bram Okoye', age: 52, desc: 'Head chef. Brought his knives.', trait: 'chef', hp: 70, infected: -1, volunteer: null, perk: 'Real food. Morale +2 and fatigue −4 a day.' },
    { id: 7, name: 'Iris Holt', age: 77, desc: 'Grandmother of nine. Knits through anything.', trait: 'elder', hp: 50, infected: 0, volunteer: null, perk: 'Keeps the holding bay calm. Outbreaks are less likely.' },
    { id: 8, name: 'Dr. Sefa Mensah', age: 31, desc: 'Ship\'s junior doctor. First to see the glass.', trait: 'doctor', hp: 60, infected: -1, volunteer: 'medbay', clue: true, perk: 'Volunteers in the Med Bay (+2). Brings her case notes: a clue.' },
    { id: 9, name: 'Ilya Strand', age: 58, desc: 'Grace second officer. Flew her until she broke.', trait: 'pilot', hp: 65, infected: -1, volunteer: 'engineering', lead: true, perk: 'Volunteers in Engineering. Knows which hold the company sealed: a weapon lead.' },
    { id: 10, name: 'Conrad Hale', age: 49, desc: 'HTD "logistics consultant". Clutches a tablet.', trait: 'insider', hp: 70, infected: 0, volunteer: null, lead: true, clue: true, perk: 'Knows what TEMPEST is. A weapon lead and a clue, if he talks.' },
    { id: 11, name: 'Anouk Visser', age: 38, desc: 'Violinist. Saved the case, lost the bow.', trait: 'musician', hp: 65, infected: -1, volunteer: null, perk: 'Plays at shift change. Morale +2 a day.' },
    { id: 12, name: 'Pike Morrow', age: 26, desc: 'Deckhand. Good with his hands and a wrench.', trait: 'deckhand', hp: 75, infected: 0, volunteer: 'engineering', perk: 'Volunteers in Engineering.' },
    { id: 13, name: 'Eli Sandoval', age: 22, desc: 'Found shivering in a blanket by the fungus.', trait: 'patient', hp: 55, infected: 1, volunteer: 'lab', clue: true, perk: 'The first case. Studying him is a clue. Volunteers in the Lab.' },
    { id: 14, name: 'Walt Brenner', age: 70, desc: 'Old soldier. Two wars, one cruise.', trait: 'veteran', hp: 60, infected: -1, volunteer: 'armory', perk: 'Volunteers in the Armory.' },
    { id: 15, name: 'Nell Avery', age: 15, desc: 'Draws everything. Drew the glass fields.', trait: 'artist', hp: 70, infected: -1, volunteer: null, clue: true, perk: 'Her sketches of the bloom fields are a clue.' },
];

/** Escape pods: who is in each and where it came down. `found` = day Sensors can see it from. */
export const PODS = [
    { id: 'A', name: 'Pod A-3', biome: 'storm', who: [1, 4, 13], found: 1 },
    { id: 'B', name: 'Pod B-7', biome: 'ash', who: [0, 5, 11], found: 1 },
    { id: 'C', name: 'Pod C-1', biome: 'volcanic', who: [6, 12], found: 2 },
    { id: 'D', name: 'Pod D-4', biome: 'marsh', who: [8, 7, 15], found: 3 },
    { id: 'E', name: 'Pod E-9', biome: 'storm', who: [9, 10, 2], found: 4 },
    { id: 'F', name: 'Pod F-2', biome: 'volcanic', who: [3, 14], found: 5 },
];

// ------------------------------------------------------------------ biomes
export const BIOMES = {
    storm: {
        name: 'Cyclone Steppe', art: 'biome_storm', tex: 'tex_rock', wall: 'tex_basalt', liquid: null,
        sky: [0x1a2233, 0x3d4a5e], fog: 0x2a3344, fogNear: 12, fogFar: 85, light: 0x9fb4d8, sun: 0.75,
        hazards: ['lightning', 'gust'], fauna: ['skitter', 'ray', 'spitter'], tint: [0.78, 0.84, 0.95],
        blurb: 'Endless cyclone. Lightning walks the ridges.',
    },
    ash: {
        name: 'Cinder Barrens', art: 'biome_ash', tex: 'tex_ash', wall: 'tex_basalt', liquid: null,
        sky: [0x2a2422, 0x5a4a40], fog: 0x4a3e36, fogNear: 6, fogFar: 52, light: 0xd8b49a, sun: 0.6,
        hazards: ['vent', 'lightning'], fauna: ['skitter', 'spitter', 'brute'], tint: [0.95, 0.88, 0.82],
        blurb: 'Ashfall so thick you taste it. Vents erupt without warning, almost.',
    },
    volcanic: {
        name: 'Basalt Rift', art: 'biome_volcanic', tex: 'tex_basalt', wall: 'tex_rock', liquid: 'lava',
        sky: [0x1c0c0a, 0x6a2a14], fog: 0x3a1a10, fogNear: 14, fogFar: 80, light: 0xff9a60, sun: 0.65,
        hazards: ['rockfall', 'vent'], fauna: ['skitter', 'brute', 'spitter'], tint: [1.0, 0.78, 0.68],
        blurb: 'Lava rivers and falling basalt. Hot enough to cook the air.',
    },
    marsh: {
        name: 'Glass Marsh', art: 'biome_marsh', tex: 'tex_mud', wall: 'tex_fungus', liquid: 'toxic',
        sky: [0x0e1a16, 0x2e4a3c], fog: 0x24382e, fogNear: 10, fogFar: 70, light: 0xa8e8c8, sun: 0.7,
        hazards: ['puff', 'lightning'], fauna: ['spitter', 'skitter', 'ray'], tint: [0.8, 1.0, 0.9],
        blurb: 'Fungal glass and toxic pools. Where the Glassbloom grows.',
    },
};
export const BIOME_IDS = Object.keys(BIOMES);

// ------------------------------------------------------------------ enemies
// speed m/s; r, h collision cylinder; dmg per hit; atk: melee|spit|swoop|blaster|grenade|boss
export const ENEMIES = {
    skitter: { name: 'Skitterling', model: 'skitter', hp: 32, speed: 7.5, r: 0.45, h: 0.8, dmg: 7, atk: 'melee', reach: 1.5, cd: 0.7, faction: 'fauna', score: 1, len: 1.3 },
    spitter: { name: 'Spitback', model: 'spitter', hp: 62, speed: 3.6, r: 0.6, h: 1.4, dmg: 12, atk: 'spit', range: 22, cd: 2.0, faction: 'fauna', score: 2, len: 1.7 },
    brute: { name: 'Basalt Brute', model: 'brute', hp: 280, speed: 3.0, r: 1.0, h: 2.5, dmg: 28, atk: 'charge', reach: 2.4, cd: 2.4, faction: 'fauna', score: 5, len: 3.2 },
    ray: { name: 'Stormray', model: 'ray', hp: 70, speed: 9, r: 0.8, h: 0.6, dmg: 14, atk: 'swoop', reach: 1.8, cd: 2.2, faction: 'fauna', fly: true, score: 3, len: 2.6 },
    raider: { name: 'Corsair Raider', model: 'raider', hp: 70, speed: 5.5, r: 0.45, h: 1.8, dmg: 5, atk: 'blaster', range: 34, cd: 1.9, faction: 'pirate', score: 3, len: 1.85 },
    heavy: { name: 'Corsair Heavy', model: 'heavy', hp: 190, speed: 3.4, r: 0.6, h: 2.1, dmg: 20, atk: 'grenade', range: 26, cd: 3.0, faction: 'pirate', score: 6, len: 2.15 },
    sable: { name: 'Captain Mara Sable', model: 'sable', hp: 700, speed: 6.5, r: 0.5, h: 1.9, dmg: 6, atk: 'boss', range: 40, cd: 1.6, faction: 'pirate', boss: true, score: 30, len: 1.95 },
};

// ------------------------------------------------------------------ missions
export const MISSION_TYPES = {
    rescue: { name: 'Rescue', icon: '✚', color: '#7fe0a8', blurb: 'Reach the pod, stabilise the survivors, hold the landing zone while the dropship loads.' },
    recon: { name: 'Recon', icon: '◉', color: '#7fc8ff', blurb: 'Recover data and scan anomalies. Intel and clues.' },
    resource: { name: 'Resource', icon: '◆', color: '#ffcc66', blurb: 'Harvest nodes in a dangerous zone.' },
    clash: { name: 'Weapon Lead', icon: '✕', color: '#ff7a6a', blurb: 'The Corsairs are salvaging TEMPEST wreckage. Take it first.' },
    final: { name: 'TEMPEST', icon: '☢', color: '#ff4d6d', blurb: 'The prototype itself. Sable is there.' },
};

/** Non-rescue mission templates. `need`: gate on the campaign; `once`: may only be done once. */
export const MISSIONS = [
    { id: 'blackbox', type: 'recon', title: 'Aurelian Grace Black Box', biome: 'storm', fuel: 10, once: true,
      brief: 'The liner\'s flight recorder came down on the steppe. It knows what was in the sealed hold.', reward: { intel: 3, clue: 1 } },
    { id: 'bloomfield', type: 'recon', title: 'Bloom Field Survey', biome: 'marsh', fuel: 12, once: true,
      brief: 'Scan the glass fields where the first patient was found. Bring back spores.', reward: { intel: 1, clue: 2, samples: 2 } },
    { id: 'corsairtrack', type: 'recon', title: 'Track the Corsairs', biome: 'ash', fuel: 10,
      brief: 'Plant trackers at Corsair salvage sites. Slows their search.', reward: { intel: 2, pirate: -14 } },
    { id: 'minerals', type: 'resource', title: 'Basalt Salvage', biome: 'volcanic', fuel: 9,
      brief: 'Liner hull plates and rare metals scattered over the rift.', reward: { materials: 7 } },
    { id: 'fuelcells', type: 'resource', title: 'Fuel Cell Recovery', biome: 'ash', fuel: 6,
      brief: 'The Grace\'s reactor cells are leaking on the barrens. Grab them before they cook.', reward: { fuel: 26 } },
    { id: 'medcache', type: 'resource', title: 'Liner Medical Cache', biome: 'storm', fuel: 8,
      brief: 'A medical locker survived re-entry intact.', reward: { med: 9 } },
    { id: 'samples', type: 'resource', title: 'Fungal Sampling', biome: 'marsh', fuel: 9,
      brief: 'Harvest live Glassbloom spore bodies for the Lab.', reward: { samples: 3 } },
    { id: 'auric', type: 'resource', title: 'Auric Crystal Seam', biome: 'volcanic', fuel: 14, once: true, need: 'auric',
      brief: 'Nandakumar thinks a crystal in the deep rift can catalyse a cure. It is guarded.', reward: { catalyst: 1, samples: 1 } },
    { id: 'lead1', type: 'clash', title: 'Weapon Lead: The Sealed Hold', biome: 'ash', fuel: 12, once: true, need: 'lead1',
      brief: 'The Grace\'s sealed hold broke open on the barrens. Corsairs are cutting into it.', reward: { lead: 1, intel: 1, pirate: -10 } },
    { id: 'lead2', type: 'clash', title: 'Weapon Lead: Telemetry Spire', biome: 'storm', fuel: 12, once: true, need: 'lead2',
      brief: 'A TEMPEST telemetry spike traced to a spire on the steppe. Pirate scouts are already there.', reward: { lead: 1, clue: 1, pirate: -10 } },
    { id: 'lead3', type: 'clash', title: 'Weapon Lead: Corsair Camp', biome: 'volcanic', fuel: 14, once: true, need: 'lead3',
      brief: 'Sable\'s forward camp holds the last piece of the crash map.', reward: { lead: 1, materials: 3, pirate: -12 } },
    { id: 'tempest', type: 'final', title: 'The TEMPEST Crash Site', biome: 'marsh', fuel: 16, once: true, need: 'tempest',
      brief: 'The prototype lies in the Glass Marsh, seeding the fungus. Sable is digging it out. End this.', reward: { tempest: 1 } },
];

// ------------------------------------------------------------------ research (Lab)
export const RESEARCH = [
    { id: 'identify', name: 'Identify the Pathogen', cost: 30, clues: 3, samples: 0,
      desc: 'Name it. Diagnostics reveal hidden infections; the illness advances 30% slower.' },
    { id: 'isolate', name: 'Isolate the Agent', cost: 40, clues: 0, samples: 3, after: 'identify',
      desc: 'An antiviral: treated patients no longer worsen. Reveals what a cure needs.' },
    { id: 'cure', name: 'Synthesise the Cure', cost: 45, clues: 0, samples: 2, after: 'isolate', catalyst: true,
      desc: 'Needs a catalyst: an Auric Crystal, or the TEMPEST core itself. Each dose costs 2 med.' },
    { id: 'barrier', name: 'Barrier Protocols', cost: 20, clues: 1, samples: 0,
      desc: 'Crew in the Med Bay can no longer catch it. Holding spreads it half as often.' },
    { id: 'stormmodel', name: 'Storm Modelling', cost: 25, clues: 0, samples: 0,
      desc: 'Lightning and vents telegraph 50% longer on the surface.' },
    { id: 'pheromone', name: 'Fauna Pheromones', cost: 25, clues: 0, samples: 1,
      desc: 'Fewer creatures on every expedition (−25%).' },
];

// ------------------------------------------------------------------ upgrades (Engineering, paid in materials)
export const UPGRADES = [
    { id: 'beds', name: 'Med Bay Expansion', cost: 6, max: 2, desc: '+2 beds.' },
    { id: 'quarantine', name: 'Quarantine Wing', cost: 5, max: 1, desc: '+2 quarantine cells.' },
    { id: 'dropship', name: 'Dropship Bay', cost: 6, max: 1, desc: '+2 dropship seats.' },
    { id: 'reactor', name: 'Reactor Tuning', cost: 6, max: 2, desc: '+3 power.' },
    { id: 'o2', name: 'Suit O₂ Tanks', cost: 4, max: 2, desc: '+70 s of suit oxygen.' },
    { id: 'armor', name: 'Hardsuit Plating', cost: 5, max: 2, desc: 'Start each drop with +40 armour.' },
    { id: 'shotgun', name: 'Scattergun', cost: 4, max: 1, desc: 'Unlock the scattergun. +16 shells.' },
    { id: 'rifle', name: 'Rivet Rifle', cost: 6, max: 1, desc: 'Unlock the rivet rifle. +120 rivets.' },
    { id: 'lance', name: 'Thermal Lance', cost: 8, max: 1, desc: 'Unlock the thermal lance. +8 cells.' },
];

// ------------------------------------------------------------------ endings
export const ENDINGS = {
    lantern: { title: 'Lantern Light', art: 'end_lantern', music: 'music_ending',
      text: 'The Lantern climbs out of Kessra\'s storms carrying everyone it could. TEMPEST will never be sold. The company will call it a failure. The people in your med bay call it something else.' },
    company: { title: 'Company Commendation', art: 'end_company', music: 'music_ending',
      text: 'Halvorsen-Teague receives its prototype. Director Varga sends a commendation and a bonus. The empty beds in your med bay do not send anything.' },
    balance: { title: 'Both Hands Full', art: 'end_balance', music: 'music_ending',
      text: 'You did what no one thought possible: the weapon in the hold and the survivors in the beds. Varga gets her prototype. The survivors get their lives. You get to wonder whether that trade will hold.' },
    ash: { title: 'Ash Tide', art: 'end_ash', music: 'music_storm',
      text: 'The Corsairs lift TEMPEST from the marsh. Somewhere, months from now, a sky will turn to glass. You saved who you could, and the dark remembers you tried.' },
    dark: { title: 'Dark Lantern', art: 'end_dark', music: 'music_storm',
      text: 'The Lantern goes quiet above Kessra. Too much was lost. But a beacon still pulses in the static, and the next ship will find it.' },
};
