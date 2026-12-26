// The simulation moves in steps of 1/60 s; screens draw at 60, 90, 120 or 144. Drawn as they are, things stand still on
// some frames and jump on others, which looks like shaking. So a frame is drawn a fraction of the way between the last two
// steps. The places are put back afterwards: the simulation never sees them.

const LISTS = ['foes', 'shots', 'bolts', 'rockets', 'pals', 'drops'];
const wrap = (d) => Math.atan2(Math.sin(d), Math.cos(d));

export class Smooth {
    constructor() { this.was = new Map(); this.back = []; }
    /** Before each step: where everything is. */
    note(G) {
        const w = this.was; w.clear(); w.set(G.m, [G.m.x, G.m.y, G.m.face, G.m.aim]);
        for (const k of LISTS) for (const e of G[k]) w.set(e, [e.x, e.y, e.a, 0]);
    }
    /** Move everything to `alpha` of the way from the step before to the last one. */
    begin(G, alpha) {
        this.back.length = 0; const put = (e, mech) => {
            const p = this.was.get(e); if (!p || Math.abs(p[0] - e.x) > 2 || Math.abs(p[1] - e.y) > 2) return;      // new, or it jumped
            this.back.push([e, e.x, e.y, mech ? e.face : e.a, mech ? e.aim : 0]); e.x = p[0] + (e.x - p[0]) * alpha; e.y = p[1] + (e.y - p[1]) * alpha;
            if (mech) { e.face = p[2] + wrap(e.face - p[2]) * alpha; e.aim = p[3] + wrap(e.aim - p[3]) * alpha; } else if (typeof e.a === 'number' && typeof p[2] === 'number') e.a = p[2] + wrap(e.a - p[2]) * alpha;
        };
        put(G.m, true); for (const k of LISTS) for (const e of G[k]) put(e, false);
    }
    end() { for (const [e, x, y, a, aim] of this.back) { e.x = x; e.y = y; if (e.aim !== undefined && e.face !== undefined) { e.face = a; e.aim = aim; } else if (a !== undefined) e.a = a; } this.back.length = 0; }
    reset() { this.was.clear(); }
}
