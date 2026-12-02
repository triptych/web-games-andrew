// CRYPTDOOR — tuning and constants. Shared by the sim, the view and the tests.

export const VERSION = '1.1.0';
export const SAVE_KEY = 'cryptdoor.v1';

export const STEP = 1;                    // the sim ticks once per game second; the view animates between ticks
export const OFFLINE_CAP = 8 * 3600;      // away longer than this and the rest is lost (the door "times out")

export const PARTY_MAX = 4;               // members out adventuring
export const ROSTER_MAX = 8;              // everyone who isn't retired
export const INV_MAX = 40;
export const MAX_LEVEL = 60;
export const ENC_TICKS = 8;               // seconds between encounters
export const MAX_ROUNDS = 14;
export const REST_SECS = 60;              // a rest at the Inn
export const DOWN_SECS = 90;             // a knocked-out hero takes longer
export const RESTED_FIGHTS = 15;          // "well rested" bonus lasts this many fights
export const TAVERN_REFRESH = 600;        // new faces at the Inn every ten minutes
export const LOG_MAX = 80;

export const ENEMY = { hp0: 10, hpL: 9.5, atk0: 2.2, atkL: 1.55, defL: 0.62, xp0: 4, xpL: 2.6, bossHp: 6, bossAtk: 1.35, bossDef: 1.15 };
export const XP = { base: 38, pow: 1.7, reserveShare: 0.25 };
export const LOOT = { chance: 0.3, perFoe: 0.05, bossTier: 1 };
export const LEGACY = { per: 0.003, cap: 0.5 };       // retired heroes bless the whole party
export const RARITY_MULT = [1, 1.25, 1.55, 1.95, 2.5];
export const RARITY_WEIGHT = [62, 25, 10, 2.7, 0.3];
