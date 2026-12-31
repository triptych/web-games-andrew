// Every wall as text. A wall is one or more layers (front first); a layer is rows of eight cells, top row first.
//   a b  the alley's two bricks    s  steel, takes two hits    t  dynamite    p  a bowling pin
//   ===  one plank, as long as the run, resting on whatever is under its ends    .  empty
// `par` is the number of balls for three stars (from the bot's table in dev/README.md); `tip` is Pip's line.

export const ALLEYS = [
    { id: 'neon', name: 'Neon Lanes', blurb: 'Learn the ropes', skins: [0, 1], neon: 0x36e0d0, accent: '#ff4fa3', ground: 0x120c28, fog: 0x0d0a24, light: 0xffe0f4, hook: 1, gravity: 12, friction: 0.3 },
    { id: 'yard', name: 'Wrecking Yard', blurb: 'Dynamite and planks', skins: [2, 3], neon: 0xffa53a, accent: '#ff8a3a', ground: 0x3a2416, fog: 0x2c1a10, light: 0xffc98a, hook: 1, gravity: 12, friction: 0.4 },
    { id: 'ice', name: 'Frostpin Lake', blurb: 'Ice hooks harder', skins: [4, 5], neon: 0x7fd8ff, accent: '#5cc4ff', ground: 0x0f3070, fog: 0x0a1a3c, light: 0xcfe6ff, hook: 1.7, gravity: 12, friction: 0.06 },
    { id: 'temple', name: 'Temple of Ten', blurb: 'Pillars in the way', skins: [6, 7], neon: 0xb6e35a, accent: '#a6d94a', ground: 0x232c1a, fog: 0x101a10, light: 0xfff0c0, hook: 1.3, gravity: 12, friction: 0.5 },
    { id: 'moon', name: 'Lunar Bowl', blurb: 'Low gravity, moving gates', skins: [8, 9], neon: 0xb58cff, accent: '#a57bff', ground: 0x4a4a58, fog: 0x14121f, light: 0xe6e0ff, hook: 1.1, gravity: 4.5, friction: 0.3 },
];

const pillar = (x, z, r = 0.8) => ({ k: 'pillar', x, z, r });
const gate = (z, w, amp, speed, ph = 0) => ({ k: 'gate', x: 0, z, w, amp, speed, ph });

export const WALLS = [
    // ---------------------------------------------------------------- Neon Lanes
    { name: 'First Frame', par: 2, tip: 'Touch the brick you want to hit, then hold BOWL and let go near the top.',
        w: [['..abab..', '..baba..', '..abab..']] },
    { name: 'Four Corners', par: 2, tip: 'Take a brick from the bottom and whatever stood on it comes down too.',
        w: [['ab....ab', 'ba....ba', 'ab....ab', 'ba....ba']] },
    { name: 'Pin Money', par: 3, tip: 'Hook bends the ball on its way. It still goes where you point, but it arrives at a slant.',
        w: [['.p.pp.p.', '.a.ab.b.', '.baabba.', '.abbaab.']] },
    { name: 'Heavy Metal', par: 3, balls: { heavy: 2 }, tip: 'Steel takes two hits. The Crusher counts as two all by itself.',
        w: [['abababab', 'sbabbabs', 'babaabab']] },
    { name: 'Marquee', par: 3, balls: { split: 2 }, tip: 'The Splitter breaks into three on its first brick. Give it a wide wall.',
        w: [['.abaaba.', 'babbabab', 'abaabaab', 'babbabab']] },
    { name: 'Lights Out', par: 3, balls: { heavy: 1, split: 1, blast: 1 }, tip: 'One of each. The Blast clears everything near the first brick it meets.',
        w: [['pp.aa.pp', 'abababab', 'sasbbsas', 'babaabab', 'ababbaba']] },
    // ---------------------------------------------------------------- Wrecking Yard
    { name: 'Short Fuse', par: 2, tip: 'Red crates are dynamite. You see where this is going.',
        w: [['.abaaba.', '.batbab.', '.aabbta.']] },
    { name: 'Scaffold', par: 2, balls: { split: 1 }, tip: 'Planks fall when either end loses its post.',
        w: [['.aa..bb.', '.======.', '.a....a.', '.b....b.', '.a....a.']] },
    { name: 'Loading Dock', par: 2, balls: { heavy: 1 }, tip: 'Two rows deep. A slow ball will not make it to the back.',
        w: [['..abab..', '.babbab.', '.abaaba.'], ['........', '..tabt..', '.babbab.']] },
    { name: 'Water Tower', par: 2, balls: { blast: 1 }, tip: 'It looks heavy at the top. Go for the legs.',
        w: [['..ptap..', '..abba..', '.======.', '.a.ss.a.', '.b.ss.b.', '.a.ss.a.']] },
    { name: 'Row Houses', par: 3, balls: { blast: 1, split: 1 }, tip: 'Three houses, one crate in each cellar.',
        w: [['p..pp..p', '==.==.==', 'ab.ab.ab', 'ba.ba.ba', 'ta.at.at']] },
    { name: 'Condemned', par: 3, balls: { heavy: 1, blast: 1, split: 1 }, tip: 'The city wants this one down by Friday. It is Friday.',
        w: [['.p.aa.p.', '.======.', 'sabttbas', 'abaabaab', '===..===', 'sba..abs', 'abt..tba']] },
    // ---------------------------------------------------------------- Frostpin Lake
    { name: 'Thin Ice', par: 3, tip: 'Everything slides here, and a hook bends almost twice as far.',
        w: [['..abab..', '.babbab.', '.abaaba.', '.babbab.']] },
    { name: 'Snow Fort', par: 3, balls: { split: 1, heavy: 1 }, tip: 'The front wall is cover for the back one. Come in at a slant.',
        w: [['........', 'a..aa..a', 'ba.bb.ab'], ['.aabbaa.', '.bbaabb.', '.aabbaa.']] },
    { name: 'Icicles', par: 4, balls: { heavy: 1 }, tip: 'Thin towers slide away whole if you hit them low and hard.',
        w: [['a.b..b.a', 'b.a..a.b', 'a.b..b.a', 'b.a..a.b', 'a.b..b.a']] },
    { name: 'Frozen Rink', par: 3, balls: { blast: 1, heavy: 1 }, tip: 'A post in the lane. Bend the ball round it.', lane: [pillar(0, -10, 0.9)],
        w: [['..pssp..', '..abba..', '.asbbsa.', '.batabt.']] },
    { name: 'Avalanche', par: 3, balls: { split: 1, blast: 1 }, tip: 'Start it on one side and let the rest follow.',
        w: [['ab......', 'baab....', 'abbaab..', 'baabbaab', 'tbaabbaa']] },
    { name: 'Ice Palace', par: 3, balls: { heavy: 1, blast: 1, split: 1 }, tip: 'Two posts, two walls, one palace.', lane: [pillar(-2.4, -9), pillar(2.4, -9)],
        w: [['p......p', 'a======a', 'bsa..asb', 'aba..aba'], ['........', '.p.tt.p.', '.abssba.', '.babbab.']] },
    // ---------------------------------------------------------------- Temple of Ten
    { name: 'Old Stones', par: 3, balls: { heavy: 1, split: 1 }, tip: 'Somebody left pillars in the lane about nine hundred years ago.', lane: [pillar(0, -13, 0.7)],
        w: [['...ab...', '..abab..', '.ababab.', 'abababab']] },
    { name: 'The Gatehouse', par: 2, balls: { split: 1 }, tip: 'Between the pillars, or round them.', lane: [pillar(-3.3, -11, 0.6), pillar(3.3, -11, 0.6)],
        w: [['.p....p.', '.======.', '.sa..as.', '.ab..ba.', '.sa..as.']] },
    { name: 'Offerings', par: 3, balls: { blast: 1, heavy: 1 }, tip: 'Pins on plinths. The gods will not mind. Probably.', lane: [pillar(0, -7)],
        w: [['p.p..p.p', 's.a..a.s', 'a.s..s.a', 's.at.b.s']] },
    { name: 'Three Steps', par: 3, balls: { heavy: 1, split: 1 }, tip: 'Three rows deep. Bring something heavy.', lane: [pillar(-3, -10), pillar(3, -10)],
        w: [['..abab..'], ['..baba..', '.asbbsa.'], ['..p..p..', '.batbab.', '.ababab.']] },
    { name: 'Colonnade', par: 4, balls: { heavy: 1, blast: 1 }, tip: 'Three posts. There is always a gap.', lane: [pillar(-2.2, -12, 0.6), pillar(0, -17, 0.6), pillar(2.2, -12, 0.6)],
        w: [['aa.pp.aa', '========', 's.ab.b.s', 'a.ba.a.a', 's.ab.b.s']] },
    { name: 'The Tenth Pin', par: 3, balls: { heavy: 1, blast: 1, split: 1 }, tip: 'The oldest wall there is. Mind the dynamite. The dynamite is new.', lane: [pillar(-1.7, -9), pillar(1.7, -9)],
        w: [['...pp...', '..====..', '.asbbsa.', '.ab..ba.', 'sabttbas', 'abbaabba']] },
    // ---------------------------------------------------------------- Lunar Bowl
    { name: 'Small Step', par: 3, tip: 'Bricks fall slowly up here. Be patient.',
        w: [['..abba..', '.abaaba.', '.babbab.', '.abaaba.']] },
    { name: 'Airlock', par: 3, balls: { heavy: 1 }, tip: 'The gate keeps moving. The line shows where the ball goes if you let go now.', lane: [gate(-9, 2.4, 3, 1.1)],
        w: [['.a.ss.a.', '.b.ab.b.', '.asbasa.', '.ababab.']] },
    { name: 'Solar Array', par: 3, balls: { blast: 1, split: 1 }, tip: 'Long planks and little gravity. Hit it hard and enjoy the view.',
        w: [['p.p..p.p', '========', 'a..bb..a', '========', 'b..aa..b']] },
    { name: 'Double Gate', par: 3, balls: { heavy: 1, split: 1 }, tip: 'Two gates, two speeds. Wait for the gap.', lane: [gate(-6, 2.2, 3, 1.3), gate(-13, 2.2, 3, -0.9)],
        w: [['.abttba.', 'sabaabas', 'babbabab', 'abaabaab']] },
    { name: 'Rocket Garden', par: 3, balls: { blast: 1, heavy: 1 }, tip: 'Four little rockets, all of them full of fuel.', lane: [pillar(0, -10)],
        w: [['p.p..p.p', 'a.b..a.b', 't.a..a.t', 's.s..s.s', 'a.b..a.b']] },
    { name: 'Full Moon', par: 3, balls: { heavy: 1, blast: 1, split: 1 }, tip: 'The last wall. Put on your helmet, and thank you for everything.', lane: [gate(-9, 2.4, 3.2, 1)],
        w: [['...pp...', '..abab..', '.======.', 'sabttbas', 'abaabaab'], ['........', '........', '..assa..', '.abssba.', '.baabab.']] },
];

export const PER_ALLEY = 6;
export const alleyOf = (i) => ALLEYS[Math.floor(i / PER_ALLEY) % ALLEYS.length];

/** Rows of text → bricks. Pure layout: positions are the centre of each block, resting. */
export function layout(layers, cell, brick, wallZ) {
    const out = [];
    layers.forEach((rows, layer) => {
        const z = wallZ - layer * cell.d;
        rows.forEach((row, i) => {
            const y = (rows.length - 1 - i + 0.5) * cell.h;
            for (let c = 0; c < row.length; c++) {
                const k = row[c];
                if (k === '.') continue;
                let n = 1;
                if (k === '=') while (row[c + n] === '=') n++;
                const x = (c + (n - 1) / 2 - (row.length - 1) / 2) * cell.w;
                out.push({ k, n, x, y, z, w: n * cell.w - (cell.w - brick.w) });
                c += n - 1;
            }
        });
    });
    return out;
}

/** An endless wall: mirrored columns that always stand on the floor, harder as `level` climbs. */
export function endlessWall(level, rng) {
    const h = Math.min(6, 3 + Math.floor(level / 4)), hard = Math.min(1, level / 24);
    const half = Array.from({ length: 4 }, () => rng.int(Math.max(1, h - 2), h));
    if (!half.some((x) => x === h)) half[rng.int(0, 3)] = h;
    if (rng() < 0.35) half[rng.int(0, 2)] = 0;
    const pick = (r) => { const v = rng(); return v < 0.03 + hard * 0.15 ? 's' : v < 0.1 + hard * 0.16 && r < h - 1 ? 't' : v < 0.56 ? 'a' : 'b'; };
    const cols = half.map((n) => Array.from({ length: n }, (_, r) => pick(r)));
    cols.forEach((c) => { if (c.length > 1 && c.length < h && rng() < 0.45) c.push('p'); });
    const all = [...cols, ...cols.slice().reverse()], rows = [];
    const top = Math.max(...all.map((c) => c.length));
    for (let r = top - 1; r >= 0; r--) rows.push(all.map((c) => c[r] || '.').join(''));
    const layers = [rows];
    if (level >= 8 && rng() < hard) layers.push(['........', '.abaaba.', '.babbab.']);
    const lane = [], v = rng();
    if (level > 5 && v < 0.3) lane.push(pillar(rng.pick([-2, 0, 2]), -9));
    else if (level > 10 && v < 0.55) lane.push(gate(-9, 2.2, 3, rng.pick([-1, 1]) * rng.range(0.8, 1.3)));
    return { name: `Wall ${level + 1}`, w: layers, lane, par: 3 };
}
