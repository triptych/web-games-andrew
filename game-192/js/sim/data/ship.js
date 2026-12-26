// The ship: 23 rooms on four decks, seen from the side, and every way between them.
// `c` and `w` are columns, `r` is the deck (0 = top). `sys` are the systems bolted into the room.

export const COLS = 6, ROWS = 4;

export const ROOMS = {
    bridge:   { name: 'Bridge', r: 0, c: 0, sys: ['grav'] },
    comms:    { name: 'Comms', r: 0, c: 1, sys: ['arc'] },
    quarters: { name: 'Crew Quarters', r: 0, c: 2, sys: ['water', 'steam'], crates: 1 },
    galley:   { name: 'Galley', r: 0, c: 3, sys: ['water', 'flame'], crates: 1 },
    chapel:   { name: 'Chapel', r: 0, c: 4, sys: ['grav'] },
    stores:   { name: 'Med Stores', r: 0, c: 5, sys: ['arc'], crates: 1 },
    hydro:    { name: 'Hydroponics', r: 1, c: 0, w: 2, sys: ['water'] },
    mess:     { name: 'Mess Hall', r: 1, c: 2, sys: ['steam', 'grav'] },
    atrium:   { name: 'Atrium', r: 1, c: 3, sys: ['turret', 'arc', 'water'] },
    ward:     { name: 'Quarantine', r: 1, c: 4, sys: ['turret', 'steam', 'cryo'] },
    med:      { name: 'Infirmary', r: 1, c: 5, sys: [] },
    port:     { name: 'Port Airlock', r: 2, c: 0, sys: ['airlock'] },
    shop:     { name: 'Workshop', r: 2, c: 1, sys: ['arc'], crates: 1 },
    armoury:  { name: 'Armoury', r: 2, c: 2, sys: ['turret', 'water'], crates: 1 },
    lab:      { name: 'Cryo Lab', r: 2, c: 3, sys: ['cryo', 'water'] },
    water:    { name: 'Water Plant', r: 2, c: 4, sys: ['water', 'steam', 'arc'] },
    star:     { name: 'Starboard Airlock', r: 2, c: 5, sys: ['airlock', 'grav'] },
    cargo:    { name: 'Cargo Bay', r: 3, c: 0, sys: ['airlock'], crates: 2 },
    reactor:  { name: 'Reactor', r: 3, c: 1, sys: ['arc', 'flame'] },
    boiler:   { name: 'Boiler Room', r: 3, c: 2, sys: ['steam', 'flame'] },
    engine:   { name: 'Engine Room', r: 3, c: 3, sys: ['flame', 'water'] },
    cold:     { name: 'Cold Store', r: 3, c: 4, sys: ['cryo'], crates: 1 },
    pods:     { name: 'Pod Bay', r: 3, c: 5, sys: ['airlock', 'steam'] },
};
for (const id in ROOMS) { const R = ROOMS[id]; R.id = id; R.w ||= 1; R.crates ||= 0; }
export const ROOM_IDS = Object.keys(ROOMS);

// kind: door (side to side), hatch (up and down), shaft (a lift: no door, the car blocks it), grille (starts shut; small things and cats slip through)
const E = (a, b, kind, extra = {}) => ({ id: `${a}-${b}`, a, b, kind, ...extra });
export const EDGES = [
    E('bridge', 'comms', 'door'), E('comms', 'quarters', 'door'), E('quarters', 'galley', 'door'), E('galley', 'chapel', 'door'), E('chapel', 'stores', 'door'),
    E('hydro', 'mess', 'door'), E('mess', 'atrium', 'door'), E('atrium', 'ward', 'door'), E('ward', 'med', 'door'),
    E('port', 'shop', 'door'), E('shop', 'armoury', 'door'), E('armoury', 'lab', 'door'), E('lab', 'water', 'door'), E('water', 'star', 'door'),
    E('cargo', 'reactor', 'door'), E('reactor', 'boiler', 'door'), E('boiler', 'engine', 'door'), E('engine', 'cold', 'door'), E('cold', 'pods', 'door'),
    E('bridge', 'hydro', 'hatch', { c: 0 }), E('quarters', 'mess', 'hatch', { c: 2 }), E('port', 'cargo', 'hatch', { c: 0 }),
    E('ward', 'water', 'hatch', { c: 4 }), E('water', 'cold', 'hatch', { c: 4 }), E('star', 'pods', 'hatch', { c: 5 }),
    E('stores', 'med', 'hatch', { c: 5, shut: true }),
    E('med', 'star', 'grille', { c: 5, shut: true }),
    E('comms', 'hydro', 'shaft', { c: 1, shaft: 'A', i: 0 }), E('hydro', 'shop', 'shaft', { c: 1, shaft: 'A', i: 1 }), E('shop', 'reactor', 'shaft', { c: 1, shaft: 'A', i: 2 }),
    E('galley', 'atrium', 'shaft', { c: 3, shaft: 'B', i: 0 }), E('atrium', 'lab', 'shaft', { c: 3, shaft: 'B', i: 1 }), E('lab', 'engine', 'shaft', { c: 3, shaft: 'B', i: 2 }),
];
export const EDGE = Object.fromEntries(EDGES.map((e) => [e.id, e]));
export const SHAFTS = {
    A: { name: 'Lift A', c: 1, rooms: ['comms', 'hydro', 'shop', 'reactor'] },
    B: { name: 'Lift B', c: 3, rooms: ['galley', 'atrium', 'lab', 'engine'] },
};
export const LINKS = Object.fromEntries(ROOM_IDS.map((id) => [id, EDGES.filter((e) => e.a === id || e.b === id).map((e) => ({ e, to: e.a === id ? e.b : e.a }))]));

/** Which way an exit leaves a room: left, right, up or down. */
export function side(room, e) {
    const o = e.a === room ? e.b : e.a, A = ROOMS[room], B = ROOMS[o];
    return A.r === B.r ? (B.c > A.c ? 'right' : 'left') : (B.r > A.r ? 'down' : 'up');
}

/** Rooms apart, ignoring doors. */
const HOPS = {};
for (const s of ROOM_IDS) {
    const d = HOPS[s] = { [s]: 0 }, q = [s];
    while (q.length) { const a = q.shift(); for (const l of LINKS[a]) if (!(l.to in d)) { d[l.to] = d[a] + 1; q.push(l.to); } }
}
export const hops = (a, b) => HOPS[a][b];
