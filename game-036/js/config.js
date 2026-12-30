// ============================================================
// Island Walker — configuration
// ============================================================
export const VERSION = '2.0.2';

export const ISLAND_RADIUS = 260;
export const FOV = 62 * Math.PI / 180;      // vertical
export const VIEW_FAR = 640;                // the whole island, from anywhere on it

export const PLAYER_EYE_HEIGHT = 1.68;
export const PLAYER_RADIUS = 0.32;
export const PLAYER_SPEED = 3.7;
export const PLAYER_SPRINT_MULT = 1.85;
export const GRAVITY = 16;
export const JUMP_SPEED = 5.2;
// The lowest ground you can stand on: shin deep. Beyond it the sea turns you back.
export const WADE_FLOOR = -0.55;

export const PICKUP_RADIUS = 1.5;
export const BOOK_COUNT = 10;
export const ARTIFACT_COUNT = 8;

export const DAY_MINUTES = 24;              // real minutes for one day; nights pass twice as fast
export const START_HOUR = 8.4;
export const REST_RATE = 24;                // how much faster time runs while you sit…
export const REST_DUSK = 3.6;               // …and around sunrise and sunset, which last most of a minute

export const SEED_STORAGE_KEY = 'island-walker-seed';
