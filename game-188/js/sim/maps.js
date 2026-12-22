// The four roads (1600 × 1200 units). These waypoints were drawn first and given to the painter as a sketch,
// so the road in art/map/road<n>.webp lies exactly under the path. Pads are the twelve stumps.
// smooth() turns the waypoints into evenly spaced samples, so posAt(d) is a lookup.

export const MAPS = [
    // Blossom Road: a long S
    { path: [[-60, 240], [250, 235], [700, 250], [1150, 235], [1370, 290], [1430, 420], [1350, 560], [1100, 610], [700, 600], [330, 610], [180, 700], [180, 850], [320, 960], [700, 975], [1150, 965], [1660, 960]],
        pads: [[330, 400], [410, 770], [540, 400], [660, 770], [750, 390], [870, 810], [900, 1100], [950, 440], [1080, 810], [1190, 390], [1290, 810], [1420, 1090]] },
    // Clover Lane: up and down the meadow
    { path: [[250, -60], [240, 300], [250, 820], [420, 1000], [600, 840], [610, 400], [790, 230], [970, 400], [980, 840], [1150, 1000], [1330, 840], [1340, 500], [1470, 350], [1660, 330]],
        pads: [[100, 480], [110, 270], [380, 140], [400, 760], [410, 550], [440, 340], [770, 710], [780, 480], [1130, 760], [1180, 560], [1470, 720], [1480, 510]] },
    // Whisperwood: a loop that crosses itself
    { path: [[-60, 1010], [300, 990], [570, 840], [640, 540], [540, 270], [300, 200], [150, 360], [260, 580], [600, 680], [900, 640], [1060, 800], [1290, 970], [1470, 800], [1360, 580], [1060, 450], [980, 270], [1160, 160], [1660, 170]],
        pads: [[220, 830], [380, 430], [380, 1100], [420, 780], [760, 790], [770, 310], [820, 510], [950, 880], [1110, 1020], [1220, 320], [1230, 740], [1420, 370]] },
    // Frostfern Pass: down the switchbacks
    { path: [[800, -60], [770, 130], [560, 240], [280, 260], [150, 420], [330, 560], [750, 530], [1150, 440], [1400, 520], [1440, 700], [1250, 790], [850, 760], [400, 780], [210, 900], [400, 1040], [900, 1030], [1660, 1040]],
        pads: [[280, 680], [390, 400], [460, 900], [600, 390], [670, 890], [810, 370], [890, 900], [900, 630], [1020, 330], [1210, 640], [1260, 320], [1360, 900]] },
];

const STEP = 10;
const cache = new Map();

export function smooth(path) {
    const raw = [];
    const P = (i) => path[Math.max(0, Math.min(path.length - 1, i))];
    for (let i = 0; i < path.length - 1; i++) {
        const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
        for (let k = 0; k < 24; k++) {
            const t = k / 24, t2 = t * t, t3 = t2 * t;
            raw.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)));
        }
    }
    raw.push(path[path.length - 1]);
    const pts = [raw[0]];
    let need = STEP;
    for (let i = 1; i < raw.length; i++) {
        let [ax, ay] = raw[i - 1];
        const [bx, by] = raw[i];
        let l = Math.hypot(bx - ax, by - ay);
        while (l >= need) {
            ax += ((bx - ax) * need) / l; ay += ((by - ay) * need) / l;
            pts.push([ax, ay]);
            l = Math.hypot(bx - ax, by - ay);
            need = STEP;
        }
        need -= l;
    }
    return { pts, len: (pts.length - 1) * STEP };
}

export function road(season) {
    if (!cache.has(season)) cache.set(season, smooth(MAPS[season].path));
    return cache.get(season);
}

export function posAt(season, d) {
    const { pts, len } = road(season);
    const f = Math.max(0, Math.min(len - 0.001, d)) / STEP;
    const i = Math.floor(f), k = f - i;
    const a = pts[i], b = pts[i + 1];
    return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k };
}

/** Distance from a point to the middle of the road. */
export function toRoad(season, x, y) {
    let best = Infinity;
    for (const p of road(season).pts) best = Math.min(best, Math.hypot(p[0] - x, p[1] - y));
    return best;
}
