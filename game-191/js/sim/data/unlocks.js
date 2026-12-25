// What cores buy besides upgrades: blueprints for guns and Field Mods, and other chassis for Dolly to ride in.
// And the Alert levels: once the lights have come on, the station can be told to try harder.

import { WEAPONS } from './weapons.js';
import { PERKS } from './perks.js';

/** The body she starts a run in. Only the start differs: everything on the deck fits all of them. */
export const CHASSIS = {
    loader:  { name: 'Loader', icon: 4, price: 0, gun: 'autocannon', desc: 'The one she has always been. No tricks.', perk: 'Good at everything, best at nothing' },
    dozer:   { name: 'Dozer', icon: 5, price: 22, gun: 'scattergun', desc: 'Made to push rubble. Now the rubble pushes back.', perk: '+45 hull, dashes hit twice as hard. 12% slower, and dashes take longer to come back',
        hull: 45, speed: -0.12, dashCd: 0.3, dash: 1 },
    courier: { name: 'Courier', icon: 6, price: 22, gun: 'pulse', desc: 'Carried the mail between rings. Never once caught.', perk: '15% faster, dashes cost half and come back sooner. 25 less hull',
        hull: -25, speed: 0.15, dashCd: -0.3, dashCost: 0.5 },
    welder:  { name: 'Welder', icon: 7, price: 30, gun: 'arc', desc: 'A repair rig with a good deal of current in it.', perk: '+60 battery that refills by itself to 70%, +15 shield, and a drone from the start. Carries 100 less ammo',
        bat: 60, floor: 0.3, shield: 15, ammo: -100, start: { drone: 1 } },
};
export const CHASSIS_IDS = Object.keys(CHASSIS);

const LINES = {
    riveter: 'A hot-rivet gun for the store’s shelves', saw: 'A blade thrower for the store’s shelves',
};
/** id -> { kind, cost, name, desc } for everything on the blueprint wall. */
export const BLUEPRINTS = Object.fromEntries([
    ...Object.entries(WEAPONS).filter(([, w]) => w.bp).map(([id, w]) => [id, { kind: 'gun', cost: w.bp, name: w.name, desc: `${LINES[id]}. ${w.desc}` }]),
    ...Object.entries(PERKS).filter(([, p]) => p.bp).map(([id, p]) => [id, { kind: 'mod', cost: p.bp, name: p.name, desc: p.desc, icon: p.icon }]),
]);
export const known = (P, id) => !BLUEPRINTS[id] || !!P.bp?.[id];

/** Each level adds its line to all the ones before it. Winning at the highest level you have opens the next. */
export const ALERTS = [
    { name: 'Hungry', desc: 'A quarter more xenos on every deck.' },
    { name: 'Well Bred', desc: 'Elites turn up twice as often.' },
    { name: 'Thin Shelves', desc: 'Oda and the fabricators charge a third more.' },
    { name: 'The Hunt', desc: 'Packs come out of the vents sooner, larger, and more of them.' },
    { name: 'Thick Shells', desc: 'Every xeno has 25% more health.' },
    { name: 'Short Fuses', desc: 'Everything winds up its attacks a quarter faster.' },
    { name: 'Dry Vents', desc: 'Repairs found on the decks mend half as much.' },
    { name: 'Old Grudges', desc: 'The four big ones start the fight already angry.' },
    { name: 'Crossbred', desc: 'Every elite has two traits.' },
    { name: 'The Queen’s Court', desc: 'The Matriarch is not alone in there.' },
];
export const ALERT_CORES = 0.12;                    // more cores per level, for everything earned at the lift
export const alertPrize = (lvl) => 10 + 4 * lvl;    // the first time each level is won
