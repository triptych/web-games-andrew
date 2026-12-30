/**
 * renderer.js — the main thread's side of the software renderer.
 *
 * Every frame is cut into horizontal bands, one per worker. Each worker holds its own copy of the
 * island (sent once), so a frame is only a camera, a few colours and a list of animals; what comes
 * back is finished pixels. The band edges move so that all workers finish together, and the
 * resolution follows how long that takes: sharp on a fast machine, soft but smooth on a slow one.
 *
 * If module workers are missing, the same code draws the whole frame on this thread.
 */
import { PROTO_ID } from '../world/protos.js';

const STEPS = [0.36, 0.45, 0.56, 0.7, 0.85, 1], MAX_PIXELS = 1.45e6;

export class Renderer {
    constructor(canvas, fov) {
        this.canvas = canvas; this.ctx = canvas.getContext('2d', { alpha: false }); this.fov = fov;
        this.step = 3; this.scale = STEPS[3]; this.easy = 0; this.taste = 1; this.maxScale = 1; this.frame = 0; this.pending = 0; this.workers = []; this.local = null; this.ready = false;
        this.cost = 14; this.stats = { tris: 0, ms: 0, W: 0, H: 0, workers: 0, frames: 0 }; this.detail = 1; this.auto = true;
        this.onidle = null;            // called the moment the workers are free, so none of them waits for the screen
        this._size();
    }

    async load(scene) {
        const cores = navigator.hardwareConcurrency || 4, n = Math.max(1, Math.min(7, cores - 1));
        try {
            const make = () => new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
            this.workers = await Promise.all(Array.from({ length: n }, () => new Promise((ok, no) => { const w = make(); const to = setTimeout(() => no(new Error('worker timeout')), 12000); w.onerror = (e) => { clearTimeout(to); no(e); }; w.onmessage = () => { clearTimeout(to); ok(w); }; w.postMessage({ type: 'scene', scene }); })));
            this.workers.forEach((w) => { w.onmessage = ({ data }) => this._band(data); w.onerror = null; });
            this.baker = make(); this.baker.postMessage({ type: 'land', scene });
            this.baker.onmessage = ({ data }) => { for (const w of this.workers) w.postMessage({ type: 'light', light: data.out }); this.baking = false; this.lit = true; };
        } catch {
            for (const w of this.workers) w.terminate?.();
            const [{ Scene }, { bakeLight }] = await Promise.all([import('./scene.js'), import('../world/bake.js')]);
            this.workers = []; this.local = new Scene(scene); this.bakeLocal = (sun) => bakeLight(scene, sun, this.local.land.light);
        }
        const k = Math.max(1, this.workers.length);
        this.cuts = Array.from({ length: k + 1 }, (_, i) => i / k);
        this.bufs = []; this.bands = []; this.stats.workers = this.workers.length; this.ready = true;
    }

    /** Ask for new ground shadows once the light has moved enough to matter. */
    sunlight(dir) {
        if (this.baking || (this.baked && dir.reduce((s, v, i) => s + v * this.baked[i], 0) > 0.99985)) return;
        this.baked = dir;
        if (this.local) { this.bakeLocal(dir); this.lit = true; } else if (this.baker) { this.baking = true; this.baker.postMessage({ type: 'bake', sun: dir }); }
    }

    _size() {
        const w = Math.max(1, this.canvas.clientWidth), h = Math.max(1, this.canvas.clientHeight), dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        const s = Math.min(this.scale * dpr, Math.sqrt(MAX_PIXELS / (w * h)));
        this.W = Math.max(160, Math.round(w * s / 2) * 2); this.H = Math.max(90, Math.round(h * s / 2) * 2);
    }
    onResize() { this._size(); }
    get busy() { return this.pending > 0; }

    /** Start drawing a frame. The pixels appear when present() next finds them finished. */
    draw(cam, env, list, far, mouth = true) {
        if (!this.ready || this.pending) return;
        this._size();
        const dyn = new Float32Array(list.length); for (let i = 0; i < list.length; i++) dyn[i] = i % 6 ? list[i] : PROTO_ID[list[i]];
        const { W, H } = this, k = Math.max(1, this.workers.length), msg = { type: 'frame', frame: ++this.frame, W, H, cam: { x: cam.pos[0], y: cam.pos[1], z: cam.pos[2], yaw: cam.yaw, pitch: cam.pitch }, fov: this.fov, env, dyn, far, mouth, detail: this.detail };
        this.started = performance.now(); this.pending = k; this.sent = { cam: msg.cam, W, H, env };
        const rows = this.cuts.map((c) => Math.round(c * H));
        if (this.local) { const buf = new ArrayBuffer(W * H * 4), t = performance.now(), tris = this.local.draw({ ...msg, y0: 0, y1: H }, new Uint32Array(buf)); this._band({ i: 0, W, H, y0: 0, y1: H, buf, tris, ms: performance.now() - t }); return; }
        this.workers.forEach((w, i) => { const b = this.bufs[i]; this.bufs[i] = null; w.postMessage({ ...msg, i, y0: rows[i], y1: rows[i + 1], buf: b }, b ? [b] : []); });
    }

    _band(b) {
        this.bands[b.i] = b;
        if (--this.pending) return;
        if (this.done) for (const q of this.done) this.bufs[q.i] = q.buf;      // never shown: a newer one is ready
        const B = this.bands, k = B.length, ms = Math.max(...B.map((q) => q.ms)), wall = performance.now() - this.started;
        this.done = B.slice(); this.shown = this.sent; this.stats.ms = ms; this.stats.wall = wall; this.stats.tris = B.reduce((s, q) => s + q.tris, 0); this.stats.W = b.W; this.stats.H = b.H; this.stats.frames++;
        // Rebalance: give each band a height in proportion to how cheap its rows were.
        if (k > 1) { const speed = B.map((q) => (q.y1 - q.y0) / Math.max(0.3, q.ms)), tot = speed.reduce((a, c) => a + c, 0); let at = 0; for (let i = 1; i < k; i++) { at += speed[i - 1] / tot; this.cuts[i] += (Math.max(this.cuts[i - 1] + 0.03, Math.min(1 - (k - i) * 0.03, at)) - this.cuts[i]) * 0.18; } }
        this.cost += (wall - this.cost) * 0.08;
        if (this.auto && document.visibilityState === 'visible') this._adapt(performance.now());
        if (this.onidle && !this.local) this.onidle();
    }

    /**
     * Pick a resolution. It moves in a few fixed steps, down as soon as frames run long and up only
     * after several easy seconds, so the picture is not forever changing its mind. Below about half
     * size the picture suffers more than the motion gains, so there it lets frames run longer first.
     */
    _adapt(now) {
        // Standing still buys a sharper picture. The size for walking is kept and comes straight back.
        if (this.still !== this.wasStill) { this.wasStill = this.still; if (this.still) this.pace = this.step; else if (this.pace !== undefined && this.step > this.pace) { this.cost *= (STEPS[this.pace] / STEPS[this.step]) ** 2; this.step = this.pace; this.scale = STEPS[this.pace]; this.hold = now + 600; this.easy = 0; return; } }
        if (now < (this.hold || 0)) return;
        // Time allowed for a frame, by how sharp the picture already is. A small one may run long before it
        // gives up more detail; a large one must keep pace. The menu's choice shifts the whole scale.
        const tall = this.canvas.clientHeight * Math.min(window.devicePixelRatio || 1, 1.5), allow = (n) => { if (this.still) return this.seated && this.taste < 2 ? 24 : this.taste === 2 ? 34 : this.canvas.clientHeight > 800 ? 23 : this.taste ? 32 : 24; /* seated, the sea and sky are the show: keep them moving */ const r = tall * STEPS[n]; return (r > 560 ? 17.3 : r > 470 ? 18.5 : r > 390 ? 22 : 27) * [0.82, 1, 1.6][this.taste]; };
        // Come to rest: go straight to the largest size the measured time allows, in one change.
        if (this.still && !this.settled) { this.settled = true; this.fixed = false; let n = STEPS.length - 1; while (n > this.step && (this.cost * (0.3 + 0.7 * (STEPS[n] / STEPS[this.step]) ** 2) > allow(n) * 0.82 || STEPS[n] > this.maxScale + 0.01)) n--; if (n > this.step) { this.cost *= 0.3 + 0.7 * (STEPS[n] / STEPS[this.step]) ** 2; this.step = n; this.scale = STEPS[n]; this.hold = now + 900; return; } }
        if (!this.still) { this.settled = false; this.usual = (this.usual ?? this.step) + (this.step - (this.usual ?? this.step)) * 0.002; }      // the size of the last half minute or so
        // At rest the picture may think again once, and after that only if it is badly wrong.
        if (this.still && this.fixed && this.cost < allow(this.step) * 1.5) return;
        let to = this.step;
        if (this.cost > allow(to)) {
            to--;
            // Fell straight back: that size is too much for this place. Leave it be for a while.
            if (!this.still && now - (this.rose || -1e9) < 9000) this.wait = Math.min(60000, (this.wait || 12000) * 2);
            this.calm = now + (this.still ? 5000 : to < 2 ? 2500 : this.wait || 6000);
        } else if (to < STEPS.length - 1 && now > (this.calm || 0) && (this.still || to + 1 <= this.usual + 1.2)) {
            // Judge the next size by its own limit, and by what it would cost (part of a frame does not scale).
            const grow = 0.3 + 0.7 * (STEPS[to + 1] / STEPS[to]) ** 2;
            if (this.cost * grow < allow(to + 1) * 0.92) { if (!this.easy) this.easy = now; if (now - this.easy > (this.still ? 500 : 2500)) { to++; this.rose = now; } } else this.easy = 0;
        }
        while (to > 0 && STEPS[to] > this.maxScale + 0.01) to--;
        to = Math.max(0, Math.min(STEPS.length - 1, to));
        if (to !== this.step) { this.fixed = this.still; this.cost *= to < this.step ? 0.75 : 1.3; this.step = to; this.scale = STEPS[to]; this.easy = 0; this.hold = now + (this.still ? 450 : 1200); this.detail = to < 1 ? 0.75 : 1; }
    }

    /** Copy a finished frame to the canvas. Returns what it was drawn from, or null. */
    present() {
        if (!this.done) return null;
        const B = this.done, { W, H } = B[0];
        if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
        for (const b of B) { this.ctx.putImageData(new ImageData(new Uint8ClampedArray(b.buf), W, b.y1 - b.y0), 0, b.y0); this.bufs[b.i] = b.buf; }
        this.done = null;
        return this.shown;
    }
}
