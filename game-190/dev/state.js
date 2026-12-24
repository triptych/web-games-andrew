// A lived-in colony for screenshots: window.demo(season, hour, day). Loaded by play.mjs.
window.demo = (season = 0, hour = 11, day = 4) => {
    const g = __sf.start(2, { scenes: false }), at = (x, y) => y * 80 + x;
    Object.assign(g.built, { galley: 1, barn: 1, workshop: 1, lab: 1, fountain: 1, hearth: 1, pad: 1, observatory: 1, dome: 1 }); g.pop = 48; g.credits = 4820; g.tool = 3;
    for (const w in g.people) { g.people[w].met = true; g.people[w].pts = 350; g.people[w].seen = { 2: 1, 4: 1 }; }
    const crops = [['skyradish', 'moonpea', 'starberry', 'hullwheat'], ['comettomato', 'sunmelon', 'starcorn', 'starberry'], ['embergourd', 'plumlantern', 'rustroot', 'starcorn'], ['frostcap', 'glowkale', 'aurorabean', 'glowkale']][season];
    for (let y = 29; y < 35; y++) for (let x = 25; x < 34; x++) { const i = at(x, y); delete g.obj[i]; g.murk[i] = 0; if (x !== 29) g.soil[i] = { c: crops[(y - 29) >> 1 & 3], d: (x * 3 + y) % 8, w: x % 3 ? 1 : 0 }; else g.placed[i] = { k: y % 3 ? 'path' : 'sprinkler' }; }
    [['smelter', 36, 31], ['churn', 37, 31], ['panel', 35, 33], ['panel', 36, 33], ['lamp', 34, 28], ['lamp', 24, 28], ['bench', 35, 28], ['harvester', 24, 31], ['flowerbed', 24, 30], ['windchime', 24, 33], ['scrubber', 24, 34], ['bunting', 35, 30], ['birdbath', 37, 33]].forEach(([k, x, y]) => { const i = at(x, y); delete g.obj[i]; g.murk[i] = 0; g.placed[i] = { k }; }); g.placed[at(36, 31)].left = 40; g.placed[at(36, 31)].of = 60; g.placed[at(36, 31)].out = 'plate'; g.placed[at(37, 31)].done = 'cheese';
    ['cow', 'cow', 'hen', 'fluff'].forEach((k, n) => g.animals.push({ k, name: 'Moolah', x: 14 + n * 2, y: 44 + n % 2, dir: n % 2 ? 1 : -1, age: 5, love: 70, pet: 0, ready: n === 1 ? 1 : 0, wait: 0 }));
    Object.assign(g.inv, { seed_moonpea: 6, wood: 42, stone: 30, copper: 9, plate: 7, milk: 3, cheese: 2, moonberry: 14, pie: 1, scrubber: 1, lamp: 4, bouquet: 1, crystal: 3, scrap: 20, fiber: 22, geode: 1 }); for (const k of Object.keys(g.inv)) g.found[k] = 1;
    g.season = season; g.day = day; g.t = hour * 60; g.weather = 'clear'; g.player.x = 34.5; g.player.y = 30.5; for (const q of ['talk', 'plant', 'water', 'chop']) g.goals[q] = 1; return g;
};
