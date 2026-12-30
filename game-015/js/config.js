// ============================================================
// Tamagoji v2.0.0 — Configuration (Kaplay-free DOM edition)
// ============================================================

export const SAVE_KEY = 'tamagoji_save';

// --- Pet stat limits ---
export const STAT_MAX = 100;
export const STAT_MIN = 0;

// --- Stat decay rates (per second) ---
export const HUNGER_DECAY = 0.8;
export const HAPPY_DECAY = 0.5;
export const ENERGY_DECAY = 0.3;
export const HEALTH_DECAY_THRESHOLD = 20;

// --- Stage lifecycle ---
export const VALID_STAGES = ['egg', 'baby', 'child', 'teen', 'adult'];

export const STAGE_DURATIONS = {
    egg: 8,
    baby: 120,
    child: 300,
    teen: 600,
};

// --- Economy & cooldowns ---
export const GOLD_INTERVAL = 30;
export const GOLD_AMOUNT = 10;
export const EGG_PRICE = 30;
export const FEED_COOLDOWN_SEC = 1.5;

// --- Feeding ---
export const FOODS = [
    { id: 'berry',  emoji: '🍓', name: 'Berry',  cost: 0, hunger: 20, happy: 5,  energy: 5,  health: 0  },
    { id: 'veggie', emoji: '🥦', name: 'Veggie', cost: 2, hunger: 25, happy: -2, energy: 15, health: 4  },
    { id: 'meal',   emoji: '🍖', name: 'Meal',   cost: 6, hunger: 40, happy: 10, energy: 15, health: 2  },
    { id: 'cake',   emoji: '🎂', name: 'Cake',   cost: 5, hunger: 15, happy: 25, energy: 10, health: -2 },
];

// --- Play / Care Interactions ---
export const PLAY_ACTIONS = [
    { id: 'play',   emoji: '🎾', name: 'Play',   happy: 20, energy: -15, hunger: -10, health: 0  },
    { id: 'sleep',  emoji: '😴', name: 'Sleep',  happy: 5,  energy: 40,  hunger: -5,  health: 0  },
    { id: 'bath',   emoji: '🛁', name: 'Bath',   happy: 10, energy: 0,   hunger: 0,   health: 10 },
    { id: 'cuddle', emoji: '🤗', name: 'Cuddle', happy: 15, energy: 5,   hunger: 0,   health: 2  },
];

// --- Pet species (5 distinct species with distinct eggs, tints, and Dragonlet child/adult) ---
export const SPECIES = [
    {
        id: 'dino',
        name: 'Dinofriend',
        egg: '🥚',
        baby: '🐣',
        child: '🦕',
        teen: '🦖',
        adult: '🦖',
        tint: '#50c864',
    },
    {
        id: 'spirit',
        name: 'Spirit',
        egg: '🔮',
        baby: '✨',
        child: '👻',
        teen: '🌟',
        adult: '🌈',
        tint: '#b464ff',
    },
    {
        id: 'dragon',
        name: 'Dragonlet',
        egg: '🔥',
        baby: '🐣',
        child: '🦎',
        teen: '🐲',
        adult: '🐉',
        tint: '#ff783c',
    },
    {
        id: 'aqua',
        name: 'Aquapup',
        egg: '🫧',
        baby: '🐟',
        child: '🐠',
        teen: '🐬',
        adult: '🐳',
        tint: '#3cb4ff',
    },
    {
        id: 'bunny',
        name: 'Bunbun',
        egg: '🌸',
        baby: '🐇',
        child: '🐰',
        teen: '🌷',
        adult: '🦄',
        tint: '#ffb4d2',
    },
];
