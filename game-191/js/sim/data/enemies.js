// The xenos. `cost` is what one takes out of a room's budget; `deck` is the first deck it can appear on.

export const ENEMIES = {
    skitter: { name: 'Skitter', deck: 1, cost: 1, hp: 15, dmg: 10, speed: 6.3, r: 0.42, scrip: 1, reach: 0.35, wind: 0.22, cd: 0.8, color: 0x63f0c8,
        lore: 'About the size of a dog and about as patient. Never comes alone. Dash straight through them.' },
    spitter: { name: 'Spitter', deck: 1, cost: 2.4, hp: 32, dmg: 13, speed: 3.6, r: 0.6, scrip: 2, range: 11, keep: 6.5, wind: 0.55, cd: 2.0, color: 0xb6f04a,
        lore: 'Keeps its distance and lobs acid. The glow in its throat brightens before each spit.' },
    lurker: { name: 'Lurker', deck: 2, cost: 3, hp: 42, dmg: 20, speed: 5.2, r: 0.62, scrip: 4, range: 7, wind: 0.6, cd: 2.2, color: 0xff7ab8,
        lore: 'Folds itself up small, then jumps. It commits to where you were, not to where you are.' },
    bloater: { name: 'Bloater', deck: 3, cost: 3, hp: 46, dmg: 30, speed: 3.9, r: 0.85, scrip: 4, reach: 0.9, wind: 0.75, cd: 9, blast: 3.1, color: 0xffa23a,
        lore: 'A walking boiler with bad valves. Shoot it early, near its family.' },
    brute: { name: 'Brute', deck: 4, cost: 6, hp: 165, dmg: 34, speed: 3.3, r: 1.15, scrip: 8, range: 9, wind: 0.85, cd: 3.4, armor: 0.55, color: 0xff5548,
        lore: 'The plate on its face stops most rounds. It charges in a straight line and gets stuck in walls. Shoot its back.' },
    weaver: { name: 'Weaver', deck: 5, cost: 5, hp: 62, dmg: 0, speed: 3.8, r: 0.7, scrip: 7, range: 8, keep: 8, wind: 0.4, cd: 3, color: 0xc48cff,
        lore: 'Spins a shell around everything near it. While it lives the others take 60% less. It goes first.' },
    stalker: { name: 'Stalker', deck: 7, cost: 5, hp: 72, dmg: 26, speed: 7, r: 0.6, scrip: 7, reach: 0.6, wind: 0.32, cd: 1.7, color: 0x7fb4ff,
        lore: 'Bends light until it strikes. Watch the floor for shimmer, or hit it once and keep hitting it.' },
    watcher: { name: 'Watcher', deck: 4, cost: 4, hp: 95, dmg: 12, speed: 0, r: 0.8, scrip: 6, range: 13, wind: 0.7, cd: 2.5, color: 0xffe066,
        lore: 'A station sentry gun with something growing in it. Fires three times, then thinks about it.' },
    nest: { name: 'Hive Heart', deck: 1, cost: 0, hp: 210, dmg: 0, speed: 0, r: 1.3, scrip: 17, cd: 4.6, color: 0xff4f7a,
        lore: 'It beats. Every few beats it lays something. Burn it and the deck goes quiet.' },
    // bosses
    broodguard: { name: 'The Broodguard', boss: true, deck: 3, gates: [0.5], shell: 2.2, hp: 3400, dmg: 34, speed: 4.2, r: 1.9, scrip: 80, color: 0xff6a4a, title: 'Doorkeeper of the Habitat Ring',
        lore: 'It ate the lift cable, the lift, and the man who came to fix the lift.' },
    slagmaw: { name: 'Slagmaw', boss: true, deck: 6, gates: [0.5], shell: 2.6, hp: 9500, dmg: 38, speed: 3.4, r: 2.1, scrip: 130, color: 0xffa020, title: 'What Fell in the Smelter',
        lore: 'It nested in the crucible and liked it. It vents molten slag in rings; walk through the gaps.' },
    choir: { name: 'The Choir', boss: true, deck: 9, gates: [0.75, 0.5, 0.25], shell: 4.4, hp: 9500, dmg: 15, speed: 5, r: 1.7, scrip: 180, color: 0x9a8cff, title: 'Subject Seven, and Six, and Five',
        lore: 'The lab logs call it one animal. It splits into three that sing to each other. Only the lit one can be hurt.' },
    matriarch: { name: 'The Matriarch', boss: true, deck: 12, gates: [0.75, 0.5, 0.25], shell: 4.4, hp: 18500, dmg: 35, speed: 3.2, r: 2.7, scrip: 350, color: 0xff3f6f, title: 'Mother of Everything Down Here',
        lore: 'She was here before the station. The station was built around her, and nobody wrote it down.' },
};
export const GRUNTS = ['skitter', 'spitter', 'lurker', 'bloater', 'brute', 'weaver', 'stalker', 'watcher'];
export const BOSS_FOR = (deck) => ['broodguard', 'slagmaw', 'choir', 'matriarch'][(deck / 3 - 1) % 4];

export const ELITES = {
    plated: { name: 'Plated', hp: 2.1, color: 0xffd27a, desc: 'Twice as tough' },
    swift: { name: 'Swift', hp: 1.3, speed: 1.4, color: 0x7dffea, desc: 'Much faster' },
    volatile: { name: 'Volatile', hp: 1.4, color: 0xff8040, desc: 'Explodes when it dies' },
    mending: { name: 'Mending', hp: 1.5, regen: 0.05, color: 0x9dff7a, desc: 'Heals until it dies' },
};
export const ELITE_IDS = Object.keys(ELITES);
