// Broadside Bay — perks (a crew member picks one of two at every level-up) and trinkets (run-wide relics).

// stack: how many times one crew member can take it. `ships`/`land`: only offered to that kind.
export const PERKS = {
    heavy: { name: 'Heavy Shot', icon: '💥', text: '+30% damage', stack: 3 },
    quick: { name: 'Quick Hands', icon: '⚡', text: '+20% fire rate', stack: 3 },
    glass: { name: 'Spyglass', icon: '🔭', text: '+0.6 range', stack: 2 },
    chain: { name: 'Chain Shot', icon: '⛓️', text: 'Hits slow foes by 35%', stack: 1 },
    redhot: { name: 'Red-Hot Shot', icon: '🔥', text: 'Hits set foes ablaze (5/s for 3 s)', stack: 1 },
    grape: { name: 'Grapeshot', icon: '🎯', text: '+0.6 blast radius', stack: 2 },
    double: { name: 'Double Shot', icon: '✌️', text: 'Fires at one more foe', stack: 2 },
    lucky: { name: 'Lucky Coin', icon: '🍀', text: '+20% chance of a double-damage crit', stack: 2 },
    plunder: { name: 'Plunderer', icon: '💰', text: '+2 doubloons a kill', stack: 2 },
    tough: { name: 'Tough as Nails', icon: '🛡️', text: '+60% health, fully healed', stack: 2 },
    deadeye: { name: 'Deadeye', icon: '🎖️', text: '+60% damage to elites and bosses', stack: 1 },
    stalwart: { name: 'Stalwart', icon: '⚓', text: 'Can\'t be charmed or stunned', stack: 1 },
};
export const PERK_IDS = Object.keys(PERKS);

// icon: cell in art/ui/icons.webp (a 4x4 atlas); cost at a port.
export const TRINKETS = {
    compass: { name: 'Lucky Compass', icon: 0, cost: 140, text: '+20% doubloons from kills', art: 'a brass pocket compass with a four-leaf clover on its face' },
    parrot: { name: 'Talking Parrot', icon: 1, cost: 160, text: 'All crew +10% range', art: 'a bright red and green parrot perched on a little wooden stand, squawking' },
    grog: { name: 'Barrel of Grog', icon: 2, cost: 160, text: 'All crew +15% fire rate', art: 'a small wooden barrel of grog with a tap and foam spilling over the top' },
    figurehead: { name: 'Golden Figurehead', icon: 3, cost: 150, text: 'Ships +30% health', art: 'a golden carved mermaid ship figurehead' },
    boots: { name: 'Sea Boots', icon: 4, cost: 110, text: 'Crew move and sail 60% faster', art: 'a pair of tall black leather pirate boots with brass buckles and little wings' },
    chest: { name: 'Iron-Bound Chest', icon: 5, cost: 130, text: 'Hoard +10 max and +10 now', art: 'a sturdy treasure chest bound in iron bands, overflowing with gold coins' },
    earplugs: { name: 'Wax Earplugs', icon: 6, cost: 150, text: 'Crew can\'t be charmed', art: 'a little tin of yellow beeswax earplugs, open' },
    flag: { name: 'Jolly Roger', icon: 7, cost: 170, text: 'Foes move 10% slower', art: 'a black pirate flag with a white skull and crossbones on a short pole, fluttering' },
    powder: { name: 'Dry Powder', icon: 8, cost: 150, text: 'Blasts +25% damage and +0.3 radius', art: 'a round black powder keg with a skull label and a short fuse' },
    map: { name: 'Treasure Map', icon: 9, cost: 120, text: '+40 doubloons after every battle', art: 'a rolled-out old treasure map with a big red X' },
    bell: { name: "Ship's Bell", icon: 10, cost: 140, text: '+2 berths for crew', art: 'a polished brass ship bell hanging from a small wooden frame' },
    cutlass: { name: "Captain's Cutlass", icon: 11, cost: 130, text: 'Crew earn 40% more experience', art: 'an ornate captain cutlass with a golden basket hilt and a jewel' },
};
export const TRINKET_IDS = Object.keys(TRINKETS);
// The last four atlas cells are UI icons.
export const UI_ICONS = { gold: 12, hoard: 13, xp: 14, berth: 15 };
export const UI_ICON_ART = [
    'a single shiny gold doubloon coin stamped with a skull',
    'a small red heart-shaped ruby sitting on a pile of gold coins',
    'a glowing golden five-pointed star',
    'a small heavy iron ship anchor',
];
