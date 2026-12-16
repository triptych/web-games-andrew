// Turn an expedition map into meshes: textured floor quads, rock walls and cliff steps, rock tops,
// and liquid. Blocky on purpose (the boomer-shooter look). Vertex colours carry the biome tint,
// per-cell variation and fake ambient occlusion at wall feet.
//
// Every quad is wound counter-clockwise seen from the side it faces: quad() checks the normal
// against the direction it should face and flips the order if needed.

import * as THREE from 'three';
import { CELL } from '../config.js';
import { hash3 } from '../rng.js';
import { retroTexture } from './stage.js';
import { BIOMES } from '../sim/data.js';

class Builder {
    constructor() { this.pos = []; this.uv = []; this.col = []; }
    /** p: 4 corners [x,y,z]; uv: 4 [u,v]; c: 4 brightness or [r,g,b]; want: the normal it must face. */
    quad(p, uv, c, want) {
        const [a, b, d] = [p[0], p[1], p[2]];
        const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
        const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
        const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
        let order = [0, 1, 2, 0, 2, 3];
        if (n[0] * want[0] + n[1] * want[1] + n[2] * want[2] < 0) order = [0, 2, 1, 0, 3, 2];
        for (const k of order) {
            this.pos.push(...p[k]); this.uv.push(...uv[k]);
            const cc = c[k];
            this.col.push(cc[0], cc[1], cc[2]);
        }
    }
    geometry() {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
        g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
        g.computeVertexNormals();
        g.computeBoundingSphere();
        return g;
    }
}

const tintMul = (t, k) => [t[0] * k, t[1] * k, t[2] * k];

export function buildLevelMeshes(L) {
    const B = BIOMES[L.biome];
    const T = B.tint;
    const floor = new Builder(), wall = new Builder(), liquid = new Builder();
    const { W, H } = L;
    const open = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !L.solid[y * W + x];
    const nearWall = (x, y) => {
        for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) if (!open(x + ox, y + oy)) return true;
        return false;
    };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const x0 = x * CELL, x1 = x0 + CELL, z0 = y * CELL, z1 = z0 + CELL;
        const h = hash3(x, y, 7);
        if (!L.solid[i]) {
            const f = L.floor[i];
            const k = (0.78 + h * 0.22) * (nearWall(x, y) ? 0.78 : 1) * (L.mesa[i] ? 1.08 : 1);
            const c = tintMul(T, k);
            const target = L.liquid[i] ? liquid : floor;
            const fy = L.liquid[i] ? f + 0.04 : f;
            target.quad([[x0, fy, z0], [x0, fy, z1], [x1, fy, z1], [x1, fy, z0]],
                [[x0 / CELL, z0 / CELL], [x0 / CELL, z1 / CELL], [x1 / CELL, z1 / CELL], [x1 / CELL, z0 / CELL]],
                [c, c, c, c], [0, 1, 0]);
            // step faces down to lower open neighbours (east and south; west/north are handled by them)
            for (const [ox, oy, nx, nz] of [[1, 0, 1, 0], [-1, 0, -1, 0], [0, 1, 0, 1], [0, -1, 0, -1]]) {
                const xx = x + ox, yy = y + oy;
                if (!open(xx, yy)) continue;
                const fj = L.floor[yy * W + xx];
                if (fj >= f - 0.01) continue;
                face(floor, x0, x1, z0, z1, nx, nz, fj, f, T, 0.62, 0.85);
            }
        } else {
            // walls: every face toward an open neighbour, from its floor to this rock's top
            const top = L.top[i];
            let minF = Infinity;
            for (const [ox, oy, nx, nz] of [[1, 0, 1, 0], [-1, 0, -1, 0], [0, 1, 0, 1], [0, -1, 0, -1]]) {
                const xx = x + ox, yy = y + oy;
                if (!open(xx, yy)) continue;
                const fj = L.floor[yy * W + xx];
                minF = Math.min(minF, fj);
                face(wall, x0, x1, z0, z1, nx, nz, fj - 0.3, top, T, 0.42, 1.0, true);
            }
            if (minF < Infinity || hash3(x, y, 3) < 0.15) {
                const c = tintMul(T, 0.55 + h * 0.2);
                wall.quad([[x0, top, z0], [x0, top, z1], [x1, top, z1], [x1, top, z0]],
                    [[x0 / CELL, z0 / CELL], [x0 / CELL, z1 / CELL], [x1 / CELL, z1 / CELL], [x1 / CELL, z0 / CELL]],
                    [c, c, c, c], [0, 1, 0]);
            }
            // tall rocks next to each other: fill the height difference so the skyline has no gaps
            for (const [ox, oy, nx, nz] of [[1, 0, 1, 0], [0, 1, 0, 1], [-1, 0, -1, 0], [0, -1, 0, -1]]) {
                const xx = x + ox, yy = y + oy;
                if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
                const j = yy * W + xx;
                if (!L.solid[j] || L.top[j] >= top) continue;
                face(wall, x0, x1, z0, z1, nx, nz, L.top[j], top, T, 0.5, 0.8, true);
            }
        }
    }
    const tex = retroTexture(`assets/art/${B.tex}.png`);
    const wtex = retroTexture(`assets/art/${B.wall}.png`);
    const meshes = [];
    const fm = new THREE.Mesh(floor.geometry(), new THREE.MeshLambertMaterial({ map: tex, vertexColors: true }));
    const wm = new THREE.Mesh(wall.geometry(), new THREE.MeshLambertMaterial({ map: wtex, vertexColors: true }));
    meshes.push(fm, wm);
    let liquidMat = null;
    if (liquid.pos.length) {
        const lava = B.liquid === 'lava';
        liquidMat = new THREE.MeshBasicMaterial({
            map: retroTexture(`assets/art/${lava ? 'tex_basalt' : 'tex_mud'}.png`),
            color: lava ? 0xff6a1a : 0x6cff7a, vertexColors: false, transparent: !lava, opacity: 0.82,
        });
        const lm = new THREE.Mesh(liquid.geometry(), liquidMat);
        lm.userData.liquid = true;
        meshes.push(lm);
    }
    return { meshes, liquidMat };
}

/**
 * A vertical face on the edge of cell (x0..x1, z0..z1) on side (nx, nz), from y0 to y1, facing
 * outward toward that side (for a step) or inward toward it (rock seen from the open neighbour).
 */
function face(b, x0, x1, z0, z1, nx, nz, y0, y1, T, kLow, kHigh, rock = false) {
    if (y1 - y0 < 0.01) return;
    const lo = tintMul(T, kLow), hi = tintMul(T, kHigh);
    let p, uv;
    const v0 = y0 / CELL, v1 = y1 / CELL;
    if (nx) {
        const x = nx > 0 ? x1 : x0;
        p = [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]];
        uv = [[z0 / CELL, v0], [z1 / CELL, v0], [z1 / CELL, v1], [z0 / CELL, v1]];
    } else {
        const z = nz > 0 ? z1 : z0;
        p = [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]];
        uv = [[x0 / CELL, v0], [x1 / CELL, v0], [x1 / CELL, v1], [x0 / CELL, v1]];
    }
    b.quad(p, uv, [lo, lo, hi, hi], [nx, 0, nz]);
    void rock;
}
