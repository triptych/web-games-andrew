// What goes in the cargo hold. Everything can be sold Topside; almost everything can also be used, once.
// w = how often it turns up (0: only given by something), min = first deck.

export const ITEMS = {
    foam:     { name: 'Repair Foam', icon: 0, sell: 24, buy: 60, w: 9, min: 1, use: 'Repairs 45 hull.' },
    cell:     { name: 'Battery Cell', icon: 1, sell: 14, buy: 35, w: 8, min: 1, use: 'Adds 60 battery.' },
    drum:     { name: 'Ammo Drum', icon: 2, sell: 14, buy: 30, w: 8, min: 1, use: 'Adds 120 ammo.' },
    rack:     { name: 'Rocket Bundle', icon: 3, sell: 20, buy: 45, w: 6, min: 1, use: 'Adds 3 rockets.' },
    coil:     { name: 'Overdrive Coil', icon: 4, sell: 38, buy: 85, w: 4, min: 1, use: 'Fire 75% faster for 12 seconds.' },
    scanner:  { name: 'Motion Scanner', icon: 5, sell: 30, buy: 55, w: 4, min: 1, use: 'Maps the whole deck and marks what matters.' },
    sentry:   { name: 'Folding Sentry', icon: 6, sell: 44, buy: 95, w: 4, min: 2, use: 'Unfolds a gun that fights beside you for 25 seconds.' },
    mine:     { name: 'Proximity Mine', icon: 7, sell: 18, buy: 40, w: 5, min: 1, use: 'Drops a mine. The first xeno near it regrets it.' },
    cryo:     { name: 'Cryo Canister', icon: 8, sell: 26, buy: 55, w: 5, min: 1, use: 'Freezes every xeno within 7 metres for 4 seconds.' },
    charge:   { name: 'Bulkhead Charge', icon: 9, sell: 34, buy: 75, w: 4, min: 1, use: 'Blows open the nearest locked door or cracked wall, no key needed. Hurts whoever is behind it.' },
    decoy:    { name: 'Noisy Decoy', icon: 10, sell: 22, buy: 50, w: 4, min: 2, use: 'A small robot that xenos would rather bite than you. 9 seconds.' },
    projector:{ name: 'Shield Projector', icon: 11, sell: 42, buy: 90, w: 4, min: 2, use: 'Nothing hurts you for 5 seconds.' },
    // from the xenos
    gland:    { name: 'Acid Gland', icon: 12, sell: 46, w: 5, min: 1, use: 'Rub it on the rounds: +20% damage until the end of the deck. Costs 8 hull.' },
    jelly:    { name: 'Royal Jelly', icon: 13, sell: 90, w: 2, min: 3, use: 'Dolly has not been told what this is. +12 maximum hull for the run, and a full repair.' },
    egg:      { name: 'Quiet Egg', icon: 14, sell: 75, w: 3, min: 2, use: 'Hatches. It thinks you are its mother, and fights for you for 40 seconds.' },
    claw:     { name: 'Trophy Claw', icon: 15, sell: 55, w: 4, min: 2, use: 'Bolt it to a foot: dashes hit twice as hard until the end of the deck.' },
    // from the people
    wiring:   { name: 'Gold Wiring', icon: 16, sell: 52, w: 7, min: 1, use: 'Splice it in: battery refills on its own all the way up until the end of the deck.' },
    datacore: { name: 'Data Core', icon: 17, sell: 80, w: 3, min: 3, use: 'Dolly reads it. +2 cores.' },
    watch:    { name: 'Officer’s Watch', icon: 18, sell: 68, w: 3, min: 1, use: 'Winds slowly. So does everything else: xenos move at half speed for 8 seconds.' },
    whisky:   { name: 'Pre-War Whisky', icon: 19, sell: 95, w: 2, min: 2, use: 'Straight into the coolant. +30% speed and slightly worse aim for 20 seconds.' },
    ration:   { name: 'Galley Tin', icon: 20, sell: 12, w: 7, min: 1, use: 'Peaches. The pilot feels better. Repairs 12 hull.' },
    plush:    { name: 'Lost Plush Otter', icon: 21, sell: 40, w: 2, min: 1, use: 'Strap it to the dash. Saves you once: at 0 hull, come back with 25.' },
    reactor:  { name: 'Reactor Pellet', icon: 22, sell: 120, w: 2, min: 5, use: 'Feed the rocket tubes: full rockets, and the next 4 do double damage.' },
    idol:     { name: 'Miners’ Idol', icon: 23, sell: 150, w: 1, min: 6, use: 'Nobody knows. Calls a hunting pack, which drops triple.' },
};
export const ITEM_IDS = Object.keys(ITEMS);
export const SHOP_ITEMS = ITEM_IDS.filter((id) => ITEMS[id].buy);

// instant pickups that lie on the deck
export const POWERUPS = {
    quad: { name: 'Hot Rounds', time: 12, color: 0xff5a3a, desc: 'Double damage' },
    haste: { name: 'Overclock', time: 12, color: 0xffd23a, desc: 'Fire and move faster' },
    ward: { name: 'Hard Shell', time: 8, color: 0x62d8ff, desc: 'Nothing hurts you' },
    magnet: { name: 'Free Power', time: 15, color: 0xb488ff, desc: 'Guns, dashes and rockets cost nothing' },
};
export const POWER_IDS = Object.keys(POWERUPS);
