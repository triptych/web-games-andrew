// THRESHOLD: tuning and constants. Shared by the sim, the view and the tests.

export const VERSION = '1.0.0';
export const SAVE_KEY = 'threshold.v1';

/** Questions the desk can ask. Each costs one wick of the candle. */
export const QUESTIONS = ['name', 'purpose', 'mark', 'satchel'];

export const CANDLE = { slack: 3, coinShare: 0.6, coinBase: 1 };     // spare wicks per shift (see sim/game.js dayCandle)
export const UNREST = { max: 8, badAdmit: 2, badRefuse: 1, quotaFail: 2, rest: 2 };

/** Chain links: cost in obols, and what breaking each one gives the desk. */
export const LINKS = [
    { cost: 2, power: 'wick', title: 'Long Wick', text: 'Two more wicks every shift.' },
    { cost: 3, power: 'mark', title: 'Mark-Sight', text: 'You read every Mark at a glance, free.' },
    { cost: 3, power: 'voice', title: 'Plain Speech', text: 'Names and purposes come out true, free.' },
    { cost: 4, power: 'satchel', title: 'True Weight', text: 'You feel what every satchel holds, free.' },
    { cost: 5, power: 'free', title: 'The Last Link', text: 'The chain falls away.' },
];

/** The Rally at the end: your army against the Sleeper. */
export const BATTLE = {
    hypnosHp: 120, armyBase: 10, armyPerSoul: 4, linkHp: 3, rounds: 12, secondWind: 6, windCap: 6,
    wave: 10, wavePerTraitor: 3, fogMax: 3, obolStrike: 22, obolCost: 3,
    charge: 5, chargeVan: 3, chargeRogue: 1.5, mend: 4, mendHealer: 3, rouseCaster: 3, rouseBase: 2,
};

export const PORTRAIT = { cols: 3, rows: 2, perSheet: 6, sheets: 7 };
