// The five districts of Neon Bay. Pure data: the sim reads the numbers, the view reads `look`.
//
// speed    base forward speed (u/s); length  distance to the boss (u)
// quota    deliveries for the 2nd star; rowSec seconds between obstacle rows (range)
// mix      weights of the obstacle rows; orderChance  share of houses that ordered
// boss     { name, hp, interval (s between attack volleys), patterns }

export const DISTRICTS = [
    {
        id: 'strip', name: 'Sunset Strip', short: 'STRIP',
        speed: 23, length: 1200, quota: 12,
        rowSec: [1.15, 1.6], houseGap: [12, 17], orderChance: 0.42,
        mix: { cone: 6, coins: 3, ramp: 2, oil: 0, car: 1, wall: 0, truck: 0 },
        boss: { name: 'Big Bruno', hp: 8, interval: 2.7, patterns: ['single', 'single', 'double'] },
        look: { skyTop: '#2d0b59', skyMid: '#c2257f', skyLow: '#ff9d4d', sun: '#ffd35c', fog: '#ff7a59', ground: '#1fb5a3', road: '#2c2c44', prop: 'palm', glow: '#ff4fa3' },
    },
    {
        id: 'boardwalk', name: 'Boardwalk Rush', short: 'BOARDWALK',
        speed: 25.5, length: 1350, quota: 14,
        rowSec: [1.05, 1.5], houseGap: [11, 16], orderChance: 0.45,
        mix: { cone: 5, coins: 3, ramp: 3, oil: 2, car: 2, wall: 0, truck: 0 },
        boss: { name: 'Calamari Kev', hp: 10, interval: 2.4, patterns: ['single', 'double', 'sweep'] },
        look: { skyTop: '#06214f', skyMid: '#1d6fbf', skyLow: '#7ee6e6', sun: '#fff0a8', fog: '#4fb8d8', ground: '#e8c27a', road: '#3a3552', prop: 'pier', glow: '#32e6ff' },
    },
    {
        id: 'suburbia', name: 'Suburbia Loop', short: 'SUBURBIA',
        speed: 28, length: 1500, quota: 16,
        rowSec: [1.0, 1.4], houseGap: [9, 13], orderChance: 0.5,
        mix: { cone: 4, coins: 3, ramp: 2, oil: 2, car: 3, wall: 2, truck: 0 },
        boss: { name: 'Mama Marinara', hp: 12, interval: 2.2, patterns: ['single', 'double', 'sweep', 'double'] },
        look: { skyTop: '#3b1355', skyMid: '#e0568c', skyLow: '#ffd2a1', sun: '#fff2cc', fog: '#f08fa0', ground: '#68c24a', road: '#3a3a4f', prop: 'tree', glow: '#ffd23f' },
    },
    {
        id: 'downtown', name: 'Chrome Downtown', short: 'DOWNTOWN',
        speed: 30.5, length: 1650, quota: 18,
        rowSec: [1.0, 1.4], houseGap: [9, 13], orderChance: 0.5,
        mix: { cone: 3, coins: 3, ramp: 2, oil: 2, car: 3, wall: 3, truck: 2 },
        boss: { name: 'The Sardine King', hp: 14, interval: 2.0, patterns: ['double', 'sweep', 'sweep', 'rush'] },
        look: { skyTop: '#0a0626', skyMid: '#5a1fb8', skyLow: '#ff4fd8', sun: '#8cf7ff', fog: '#7a2fd0', ground: '#2a2a58', road: '#202038', prop: 'tower', glow: '#00f0ff' },
    },
    {
        id: 'tower', name: 'Anchovy Tower Freeway', short: 'TOWER',
        speed: 33, length: 1800, quota: 20,
        rowSec: [1.0, 1.35], houseGap: [8, 12], orderChance: 0.55,
        mix: { cone: 3, coins: 3, ramp: 3, oil: 3, car: 3, wall: 3, truck: 3 },
        boss: { name: 'Don Anchovy', hp: 18, interval: 1.8, patterns: ['double', 'sweep', 'rush', 'rush'] },
        look: { skyTop: '#14000f', skyMid: '#8a0b3a', skyLow: '#ff6a2b', sun: '#ffe14d', fog: '#b0261e', ground: '#331320', road: '#1d1a26', prop: 'tower', glow: '#ff3b3b' },
    },
];
