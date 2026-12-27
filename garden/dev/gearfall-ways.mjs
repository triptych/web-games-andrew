/**
 * Can every room in Gearfall be walked to? For `per` buildings of each kind it takes the walkers' own
 * map (nav.js, through CityNav), floods it from the street in front, and lists the doorways and rooms the
 * flood does not reach. Then each memory cog, with everything in the streets round it. Runs in the page
 * (gearfalltest.mjs imports it there), on the garden's own modules, with nothing drawn.
 */
export async function surveyWays(js, per = 30) {
    const load = (f) => import(js + f);
    const { cogSpots, CityNav } = await load('gearfall-cogs.js');
    const { buildBuilding } = await load('gearfall-rooms.js');
    const { buildChunk } = await load('gearfall-street.js');
    const { lotPlan, groundY, CHUNK, BLOCK } = await load('gearfall-land.js');
    const { Acc } = await load('gearfall-kit.js');

    const navOf = (cols) => {
        const grid = new Map();
        for (const c of cols) {
            const p = c.r + 0.4;
            for (let i = Math.floor((c.x - p) / 2); i <= Math.floor((c.x + p) / 2); i++) for (let j = Math.floor((c.z - p) / 2); j <= Math.floor((c.z + p) / 2); j++) {
                const k = `${i},${j}`;
                if (!grid.has(k)) grid.set(k, []);
                grid.get(k).push(c);
            }
        }
        return new CityNav({ island: { heightAt: () => 1 }, onDeck: () => false, walkHeight: groundY, collidersNear: (x, z) => grid.get(`${Math.floor(x / 2)},${Math.floor(z / 2)}`) || [] });
    };
    /** Every cell within `reach` of (x, z) that can be walked to from the cell at (sx, sz). */
    const flood = (nav, x, z, sx, sz, reach) => {
        nav.centre(x, z);
        const s = nav.nearestOpen(sx, sz, 3), seen = new Set(s < 0 ? [] : [s]), stack = [...seen];
        while (stack.length) {
            const c = stack.pop();
            for (const d of [c - 1, c + 1, c - nav.n, c + nav.n]) if (!seen.has(d) && Math.abs(nav.cx(d) - x) < reach && Math.abs(nav.cz(d) - z) < reach && nav.open(d) && nav.climb(c, d)) seen.add(d), stack.push(d);
        }
        return seen;
    };
    const touches = (nav, seen, x, z) => {
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (seen.has(nav.cellOf(x + i * 0.5, z + j * 0.5))) return true;
        return false;
    };

    const kinds = {}, missed = [];
    // blocks taken in a fixed scattered order, so that every kind and every part of the city comes up
    for (let q = 0, bi = 0, bj = 0; q < 58 * 58; q++) {
        bi = ((q * 37) % 58) - 29;
        bj = ((Math.floor(q / 58) * 23 + q * 11) % 58) - 29;
        for (const b of lotPlan(bi, bj).items) {
            if (b.type !== 'bld') continue;
            const k = (kinds[b.kind] ??= { buildings: 0, doorways: 0, rooms: 0, shutDoorways: 0, shutRooms: 0 });
            if (k.buildings >= per) continue;
            k.buildings++;
            const build = () => {
                const ctx = { acc: new Acc(), cols: [], lights: [], fires: [], steam: [] };
                return { spots: buildBuilding(ctx, b), ctx };
            };
            const { spots, ctx } = build();
            if (k.buildings <= 3 && JSON.stringify(build().ctx.cols) !== JSON.stringify(ctx.cols)) missed.push(`${b.kind} at ${b.x.toFixed()},${b.z.toFixed()} is not the same twice`);
            const nav = navOf(ctx.cols), out = b.d / 2 + 9, cy = Math.cos(b.yaw), sy = Math.sin(b.yaw);
            const seen = flood(nav, b.x, b.z, b.x + sy * out, b.z + cy * out, 26);
            spots.forEach((s, i) => {
                k.doorways++;
                if (!touches(nav, seen, s.x, s.z)) k.shutDoorways++, missed.push(`${b.kind} at ${b.x.toFixed()},${b.z.toFixed()}: doorway ${i}`);
            });
            (spots.rooms ?? []).forEach((rect, i) => {
                k.rooms++;
                let open = 0, got = 0;
                for (let lx = rect.x0 + 0.25; lx < rect.x1; lx += 0.5) for (let lz = rect.z0 + 0.25; lz < rect.z1; lz += 0.5) {
                    const c = nav.cellOf(b.x + lx * cy + lz * sy, b.z - lx * sy + lz * cy);
                    if (nav.open(c)) open++, got += seen.has(c);
                }
                if (!got || got < open * 0.5) k.shutRooms++, missed.push(`${b.kind} at ${b.x.toFixed()},${b.z.toFixed()}: room ${i} (${got} of ${open} cells)`);
            });
        }
    }
    // the cogs: with the cars, fences, trees and rubble of the nine chunks round each, from the middle of the nearest street
    const cogs = {};
    for (const c of cogSpots()) {
        const ci = Math.floor(c.x / CHUNK), cj = Math.floor(c.z / CHUNK), cols = [];
        for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) cols.push(...buildChunk(i, j, null, null).cols);
        const nav = navOf(cols), sx = Math.round(c.x / BLOCK) * BLOCK, sz = (Math.floor(c.z / BLOCK) + 0.5) * BLOCK;
        cogs[c.id] = touches(nav, flood(nav, c.x, c.z, sx, sz, 60), c.x, c.z);
    }
    return { kinds, missed, cogs };
}
