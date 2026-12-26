// Particles (one pool, one draw call), lightning, tracers and rings.
import { THREE } from './kit.js';

const MAX = 1400;
export class Fx {
    constructor(scene) {
        this.scene = scene; this.p = []; const g = this.geo = new THREE.BufferGeometry();
        this.pos = new Float32Array(MAX * 3); this.col = new Float32Array(MAX * 4); this.siz = new Float32Array(MAX);
        g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.siz, 1));
        this.mat = new THREE.ShaderMaterial({
            uniforms: { uH: { value: 700 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
            vertexShader: 'attribute vec4 color; attribute float size; varying vec4 c; uniform float uH; void main(){ c = color; vec4 m = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * m; gl_PointSize = size * uH / max(0.1, -m.z); }',
            fragmentShader: 'varying vec4 c; void main(){ vec2 q = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.05, length(q)); gl_FragColor = vec4(c.rgb * a, c.a * a); }',
        });
        const m = new THREE.Points(g, this.mat); m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
        this.lines = []; this.lineMat = {};
    }
    /** add: 1 = light (additive), 0 = smoke. */
    put(x, y, z, vx, vy, vz, r, g, b, a, size, life, { add = 1, grav = 0, drag = 0, grow = 0, floor = -99 } = {}) { if (this.p.length >= MAX) this.p.shift(); this.p.push({ x, y, z, vx, vy, vz, r, g, b, a, size, life, max: life, add, grav, drag, grow, floor }); }
    burst(n, x, y, z, sp, c, size, life, o = {}) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), s = sp * (0.3 + Math.random() * 0.7); this.put(x, y, z, Math.cos(a) * q * s, Math.sin(a) * q * s + (o.up || 0), u * s * 0.6, c[0], c[1], c[2], o.a ?? 0.8, size * (0.6 + Math.random() * 0.8), life * (0.5 + Math.random() * 0.5), o); } }
    steam(b, n = 60) { for (let i = 0; i < n; i++) this.put(b.x0 + Math.random() * (b.x1 - b.x0), b.y0 + 0.1 + Math.random() * 0.5, (Math.random() - 0.3) * 2, (Math.random() - 0.5) * 2, 1.5 + Math.random() * 2.4, 0, 0.62, 0.64, 0.66, 0.4, 0.45, 0.7 + Math.random() * 0.7, { add: 0.25, drag: 1.6, grow: 1.1 }); }
    rain(b, n = 5) { for (let i = 0; i < n; i++) this.put(b.x0 + Math.random() * (b.x1 - b.x0), b.y1 - 0.1, (Math.random() - 0.4) * 2.4, 0, -5, 0, 0.35, 0.7, 0.8, 0.3, 0.05, 0.6, { floor: b.y0, grav: 6 }); }
    fire(b, dt) { const n = (b.x1 - b.x0) * 16 * dt; for (let i = 0; i < n || Math.random() < n - i; i++) { if (i > 6) break; this.put(b.x0 + 0.2 + Math.random() * (b.x1 - b.x0 - 0.4), b.y0 + 0.05, -0.8 + Math.random() * 1.8, 0, 1.1 + Math.random() * 1.3, 0, 1.6, 0.55 + Math.random() * 0.3, 0.1, 0.15, 0.42, 0.45 + Math.random() * 0.45, { grow: -0.5 }); } }
    ice(b) { for (let i = 0; i < 70; i++) this.put(b.x0 + Math.random() * (b.x1 - b.x0), b.y0 + Math.random() * (b.y1 - b.y0), (Math.random() - 0.3) * 2, (Math.random() - 0.5) * 0.8, -0.3 - Math.random() * 0.4, 0, 0.7, 0.95, 1.2, 0.3, 0.07 + Math.random() * 0.1, 0.8 + Math.random()); }
    line(points, color, life, width = 0.05) { for (let i = 1; i < points.length; i++) { const [a, b] = [points[i - 1], points[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), m = new THREE.Mesh(this.box ||= new THREE.BoxGeometry(1, 1, 1), this.lineMat[color] ||= new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(4), transparent: true, toneMapped: false })); m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); m.scale.set(l, width, width); m.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()); this.scene.add(m); this.lines.push({ m, life, max: life, w: width }); } }
    bolt(b, n = 4) { for (let k = 0; k < n; k++) { const pts = [], y = b.y0 + 0.1; let x = b.x0; while (x < b.x1) { pts.push([x, y + Math.random() * 0.55 * (k ? 1 : 0.4), -0.6 + Math.random() * 1.2]); x += 0.25 + Math.random() * 0.3; } pts.push([b.x1, y, 0]); this.line(pts, '#7ab8ff', 0.22 + Math.random() * 0.25, 0.035); } }
    clear() { this.p.length = 0; for (const l of this.lines) this.scene.remove(l.m); this.lines.length = 0; }
    update(dt, h, fov) {
        this.mat.uniforms.uH.value = h / (2 * Math.tan(fov * Math.PI / 360)); let n = 0; const P = this.p;
        for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; p.life -= dt; if (p.life <= 0) { P.splice(i, 1); continue; } p.vy -= p.grav * dt; const k = Math.max(0, 1 - p.drag * dt); p.vx *= k; p.vy *= k; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.floor) { p.y = p.floor; p.vy *= -0.25; p.vx *= 0.7; } p.size = Math.max(0.01, p.size + p.grow * dt); }
        for (const p of P) { const f = Math.min(1, p.life / p.max * 1.6), o = p.a * f; this.pos[n * 3] = p.x; this.pos[n * 3 + 1] = p.y; this.pos[n * 3 + 2] = p.z; this.col[n * 4] = p.r * o; this.col[n * 4 + 1] = p.g * o; this.col[n * 4 + 2] = p.b * o; this.col[n * 4 + 3] = o * (1 - p.add); this.siz[n] = p.size; n++; }
        this.geo.setDrawRange(0, n); for (const k of ['position', 'color', 'size']) this.geo.attributes[k].needsUpdate = true;
        for (let i = this.lines.length - 1; i >= 0; i--) { const l = this.lines[i]; l.life -= dt; if (l.life <= 0) { this.scene.remove(l.m); this.lines.splice(i, 1); } else l.m.scale.y = l.m.scale.z = l.w * (l.life / l.max); }
    }
}
