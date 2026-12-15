// What the car can do, from its upgrade levels. Pure helpers shared by the sim, the bot and the UI.

import { CAR, GUN, UPGRADES } from '../config.js';

export const lvl = (G, k) => G.up[k] || 0;
export const maxFuel = (G) => CAR.tank + lvl(G, 'tank') * CAR.tankPerLevel;
export const maxHull = (G) => CAR.hull + lvl(G, 'armor') * CAR.hullPerLevel;
export const maxAmmo = (G) => CAR.ammo + lvl(G, 'mag') * CAR.ammoPerLevel;
export const capacity = (G) => CAR.cargo + lvl(G, 'rack');
export const vmax = (G) => CAR.vmax + lvl(G, 'engine') * CAR.vmaxPerLevel;
export const accel = (G) => CAR.accel * (1 + lvl(G, 'engine') * 0.12);
export const gunRate = (G) => GUN.rate + lvl(G, 'gun') * GUN.ratePerLevel;
export const gunTurn = (G) => GUN.turn + lvl(G, 'gun') * GUN.turnPerLevel;
export const armorMul = (G) => 1 - lvl(G, 'armor') * 0.1;
export const upgradeCost = (G, k) => {
    const u = UPGRADES[k];
    const l = lvl(G, k);
    return l >= u.max ? null : u.costs[l];
};

/** Day phase from the hour: 'night', 'dawn', 'day' or 'dusk'. */
export function phaseOf(hour) {
    const h = ((hour % 24) + 24) % 24;
    if (h >= 21 || h < 5) return 'night';
    if (h < 8) return 'dawn';
    if (h < 17) return 'day';
    return 'dusk';
}

/** Darkness 0 (grey day) .. 1 (deep night), smooth through dusk and dawn. */
export function darkness(hour) {
    const h = ((hour % 24) + 24) % 24;
    if (h >= 22 || h < 4) return 1;
    if (h >= 9 && h < 16) return 0.15;
    if (h >= 16 && h < 22) return 0.15 + 0.85 * (h - 16) / 6;
    return 1 - 0.85 * (h - 4) / 5;
}

export function gunRange(G, weather) {
    const dark = darkness(G.hour);
    const night = 1 - (1 - GUN.nightRange) * dark * Math.max(0, 1 - lvl(G, 'lamps') * 0.3);
    return (GUN.range + lvl(G, 'lamps') * GUN.rangePerLamp) * night * (weather === 'fog' ? GUN.fogRange : 1);
}
