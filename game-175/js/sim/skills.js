// The skill tree Madame Zola teaches between shows. Pure data plus stats(): the player's numbers are always
// rebuilt from the list of owned skills, so a save holds only ids.
//
// Three branches grow up from the Lantern Heart. A skill needs ANY ONE of its `req` (the root is always owned).
// Layout: br (0 left, 1 middle, 2 right), tier (1 = nearest the root), lane (-1, 0, 1 within the branch).

export const ROOT = 'heart';

export const BRANCHES = [
    { id: 'gallery', name: 'Shooting Gallery', color: '#ff7a59' },
    { id: 'strong', name: 'Strongman', color: '#ffd166' },
    { id: 'fortune', name: 'Fortune Teller', color: '#b388ff' },
];

const S = (id, br, tier, lane, icon, name, cost, req, desc, apply) => ({ id, br, tier, lane, icon, name, cost, req, desc, apply });

export const SKILLS = [
    // ---- Shooting Gallery: the popgun and the ring toss
    S('quick', 0, 1, 0, '🍾', 'Quick Corks', 19, [ROOT], 'Popgun fires 30% faster.', (s) => { s.pop.cd *= 0.77; }),
    S('double', 0, 2, -1, '🔫', 'Double Barrel', 44, ['quick'], 'Popgun fires 2 corks.', (s) => { s.pop.shots += 1; }),
    S('rings', 0, 2, 1, '⭕', 'Ring Toss', 52, ['quick'], 'Throw a ring that flies out, cuts through everything and comes back.', (s) => { s.rings.n += 1; }),
    S('heavy', 0, 3, -1, '💥', 'Heavy Corks', 72, ['double'], 'Corks hit 50% harder and pierce 1 more creep.', (s) => { s.pop.dmg *= 1.5; s.pop.pierce += 1; }),
    S('lucky', 0, 3, 1, '🎯', 'Ringer!', 76, ['rings'], '+1 ring, rings are bigger and hit harder.', (s) => { s.rings.n += 1; s.rings.size += 0.25; s.rings.dmg *= 1.35; }),
    S('sharp', 0, 4, 0, '🎪', 'Sharpshooter', 120, ['heavy', 'lucky'], 'Every hit has a 20% chance to crit for double.', (s) => { s.crit += 0.2; }),
    S('gatling', 0, 5, 0, '🎆', 'Gatling Gallery', 192, ['sharp'], '+2 corks, popgun fires 30% faster, +1 ring.', (s) => { s.pop.shots += 2; s.pop.cd *= 0.77; s.rings.n += 1; }),

    // ---- Strongman: the body, the juggling pins and the hammer
    S('belly', 1, 1, 0, '🍖', 'Iron Belly', 19, [ROOT], '+30 max health.', (s) => { s.maxHp += 30; }),
    S('pins', 1, 2, -1, '🤹', 'Juggling Pins', 44, ['belly'], 'Two pins whirl around you, bonking anything they touch.', (s) => { s.pins.n += 2; }),
    S('boots', 1, 2, 1, '👢', 'Sawdust Boots', 36, ['belly'], 'Move 15% faster. Dodge recharges faster.', (s) => { s.speed *= 1.15; s.dashCd *= 0.75; }),
    S('morepins', 1, 3, -1, '🎳', 'Pin Juggler', 74, ['pins'], '+2 pins that hit harder and swing wider.', (s) => { s.pins.n += 2; s.pins.dmg *= 1.4; s.pins.r += 0.4; }),
    S('striker', 1, 3, 1, '🔨', 'High Striker', 70, ['boots'], 'Slam the hammer: a shockwave that flattens everything around you.', (s) => { s.hammer.on = true; }),
    S('hide', 1, 4, 0, '🛡️', 'Tough Hide', 104, ['morepins', 'striker'], 'Take 25% less damage and heal 1.5 health a second.', (s) => { s.armor += 0.25; s.regen += 1.5; }),
    S('bigtop', 1, 5, 0, '🏋️', 'Big Top Strength', 184, ['hide'], 'Everything hits 30% harder. Bigger, faster hammer.', (s) => { s.dmgMul *= 1.3; s.hammer.r += 1.2; s.hammer.cd *= 0.75; }),

    // ---- Fortune Teller: tickets, cotton candy, fire and the crystal ball
    S('magnet', 2, 1, 0, '🧲', 'Ticket Magnet', 16, [ROOT], 'Tickets fly to you from 60% farther away.', (s) => { s.magnet *= 1.6; }),
    S('cloud', 2, 2, -1, '🍭', 'Cotton Candy Cloud', 44, ['magnet'], 'A sticky cloud around you slows and hurts creeps.', (s) => { s.cloud.on = true; }),
    S('golden', 2, 2, 1, '🎟️', 'Golden Tickets', 36, ['magnet'], 'Every ticket is worth 50% more.', (s) => { s.tixMul *= 1.5; }),
    S('breath', 2, 3, -1, '🔥', 'Fire Breather', 74, ['cloud'], 'Breathe a cone of fire the way you are moving.', (s) => { s.fire.on = true; }),
    S('second', 2, 3, 1, '🍀', 'Second Chance', 80, ['golden'], 'Once each show, a fallen lantern relights at half health.', (s) => { s.revive += 1; }),
    S('sweet', 2, 4, 0, '🌪️', 'Sweet Tooth', 100, ['breath', 'second'], 'Bigger, stickier cloud. Longer flames.', (s) => { s.cloud.r += 1.1; s.cloud.slow += 0.15; s.cloud.dps *= 1.5; s.fire.range += 1.5; s.fire.dmg *= 1.3; }),
    S('crystal', 2, 5, 0, '🔮', 'Crystal Ball', 168, ['sweet'], 'Every 7 seconds, lightning strikes the five creeps nearest the lip.', (s) => { s.bolt.on = true; }),
];

export const SKILL = Object.fromEntries(SKILLS.map((s) => [s.id, s]));

export function baseStats() {
    return {
        maxHp: 100, speed: 6.2, magnet: 2.3, armor: 0, regen: 0, tixMul: 1, dmgMul: 1, crit: 0, revive: 0, dashCd: 1.1,
        pop: { cd: 0.42, dmg: 14, shots: 1, pierce: 0, range: 9.5, spd: 18 },
        pins: { n: 0, dmg: 9, r: 1.7, spin: 3.4, tick: 0.35 },
        rings: { n: 0, cd: 1.7, dmg: 15, size: 0.55, range: 7.5, spd: 11 },
        cloud: { on: false, r: 2.4, dps: 12, slow: 0.35 },
        fire: { on: false, cd: 2.0, dmg: 24, range: 4.2, arc: 0.95 },
        hammer: { on: false, cd: 3.6, dmg: 42, r: 3.0, kb: 7 },
        bolt: { on: false, cd: 7, n: 5, dmg: 400 },
    };
}

/** The player's numbers for a list of owned skill ids. */
export function stats(owned) {
    const s = baseStats();
    for (const sk of SKILLS) if (owned.includes(sk.id)) sk.apply(s);
    return s;
}

/** Can this skill be learned now? Returns '' or the reason it can't. */
export function canLearn(owned, tickets, id) {
    const sk = SKILL[id];
    if (!sk) return 'unknown';
    if (owned.includes(id)) return 'owned';
    if (!sk.req.some((r) => r === ROOT || owned.includes(r))) return 'locked';
    if (tickets < sk.cost) return 'tickets';
    return '';
}
