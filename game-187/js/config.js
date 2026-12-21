// Aetherial Genesis — tuning and constants. Shared by the sim, the view and the tests.

export const VERSION = '1.0.0';
export const SAVE_KEY = 'aetherial-genesis.v1';

export const STEP = 1 / 120;              // fixed simulation step (s)
export const MAX_FRAME = 0.05;            // a long frame never runs more than this much game time

export const MAP = { w: 16, h: 12 };
export const SHRINE = { x: 7, y: 9 };     // the goddess's shrine; never painted over

// Phase 1: creation thresholds
export const GENESIS = {
    tiles: 64,          // painted tiles before step 2 opens (the rest of the mist settles into sea)
    each: 4,            // at least this many of every biome, so every creature has a home
    features: 3,        // at least one herb, one tree and one beast
    maxFeat: { herb: 6, tree: 4, beast: 6 },
    villages: 2,        // the first settlements
    maxVillages: 3,
};

// Phase 2: the night harvest
export const NIGHT = {
    seconds: 20,        // emission time; the night ends when the last mote lands
    linger: 6,          // the longest a mote may still drift after emission stops
    base: 0.22,         // motes per second per village
    perPop: 0.009,      // and per villager
    tree: 0.1,          // motes per second per Ancient Tree
    speed: 1.5,         // tiles per second
    aura: 1.6,          // tiles: the shrine's pull radius at level 1 (+0.25 a level)
    clickMul: 2,        // a mote caught by hand is worth double
    riftRange: 0.7,     // a rift devours motes that pass this close
    riftSkipLoss: 0.12, // the share a skipped night loses to each open rift
};

export const VILLAGE = { startPop: 20, cap: 30, capPerLevel: 10, growth: 2, beastBonus: 1, cropsBonus: 3, minGap: 2 };
export const BAG_CAP = { herb: 9, sap: 5 };

// Phase 3: battles
export const BATTLE = {
    atkK: 1.6,          // damage = power x atkK x 50 / (50 + def x 2), +-10%
    defK: 2,
    crit: 0.08, critMul: 1.6,
    guard: 0.45,        // damage taken while guarding
    rally: 1.3, rallyTurns: 3,
    divine: 30,         // faith for Divine Intervention
    divineHeal: 0.5,    // of max HP to every hero
    divinePow: 60,      // holy damage to every foe (x1.5 chaos), + 8 a goddess level
    armor: 0.5,         // damage the Chaos Lord's armour lets through until holy light breaks it
    oblivion: 3,        // rounds before Oblivion erases its mark
};

export const XP_NEED = (lv) => 15 + lv * lv * 10;
export const ENDGAME = { level: 5, quests: 3, rifts: 3, lordDays: 6 };
