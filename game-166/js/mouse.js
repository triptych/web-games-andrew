// Mouse play in the Deepwood: click the ground to walk there, click a foe to fight it, click a chest, a
// lantern post, the stairs, a waystone, a pot or a dropped item to go and use it. Right-click casts a spell
// toward the pointer.
//
// It never touches the game. Each simulation step it turns the current order into the same input a stick
// and buttons give ({ x, y, atk, use, cast } plus an aim angle), so the sim stays pure and replays the same.
// Moving with keys, a stick or a pad takes over at once and drops the order.
//
// A finger does the same: a tap on the ground, a foe, a chest and so on is a click there (a quick tap on the
// stick's half of the screen counts too, main passes it to tap()). A finger leaves no resting pointer behind,
// so it never aims a dash or a spell by itself, and it is given a little more room for error than a mouse.

import { COMBO, PLAYER } from './config.js';
import { T, idx, tileAt } from './sim/dungeon.js';
import { dist, lineClear } from './sim/world.js';
import { findPath, clearWalk } from './sim/path.js';
import { nearestUsable } from './sim/hero.js';

const REPATH = 0.3;        // seconds between path refreshes while chasing something that moves
const HOLD_REPATH = 0.12;  // while the button is held on the ground, the goal follows the pointer

export class Mouse {
    constructor(canvas, view) {
        this.canvas = canvas;
        this.view = view;
        this.active = false;       // main says when the Deepwood is running
        this.order = null;         // { kind: 'go'|'foe'|'use'|'prop'|'drop', ... }
        this.click = null;         // a press waiting for the next step: { cx, cy, button }
        this.held = false;
        this.pt = null;            // the pointer, in client px
        this.moveT = -1e9;         // when the mouse last moved or clicked (ms): a resting pointer aims nothing
        this.hoverKind = null;
        this.marker = null;        // { x, y, c } a ring where the last click landed, for the view
        this.onHint = null;        // (text) => void: says why a click can't be done (main shows a toast)

        const ok = (e) => e.pointerType === 'mouse' || e.pointerType === 'pen' || e.pointerType === 'touch';
        canvas.addEventListener('pointerdown', (e) => {
            if (!ok(e) || !this.active || (e.button !== 0 && e.button !== 2)) return;
            e.preventDefault();
            this.pt = { x: e.clientX, y: e.clientY };
            this.moveT = performance.now();
            this.click = { cx: e.clientX, cy: e.clientY, button: e.button, fat: e.pointerType === 'touch' };
            if (e.button === 0) { this.held = true; try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ } }
        });
        canvas.addEventListener('pointermove', (e) => { if (ok(e)) { this.pt = { x: e.clientX, y: e.clientY }; this.moveT = performance.now(); } });
        const up = (e) => { if (e.button === 0 || e.type !== 'pointerup') this.held = false; if (e.pointerType === 'touch') this.pt = null; };
        for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(ev, up);
        canvas.addEventListener('pointerleave', () => { if (!this.held) this.pt = null; });
        // the right button casts; it must not open the browser's menu over the game
        canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    /** Main calls this every frame: orders only live while the Deepwood runs. */
    setActive(on) {
        if (on === this.active) return;
        this.active = on;
        if (!on) this.cancel();
    }

    /** A tap that landed somewhere else on the screen (the stick's zone), in client px. */
    tap(cx, cy) { if (this.active) this.click = { cx, cy, button: 0, fat: true }; }

    cancel() { this.order = null; this.click = null; this.held = false; }

    /** What a point in the world is: a foe, something to use, a pot to break, a dropped item, or ground. */
    pick(G, wx, wy, fat = false) {
        const R = G.run, m = R.map;
        // only what the lantern has shown can be clicked (not what is still in the dark)
        const lit = (o) => R.seen[idx(Math.floor(o.x), Math.floor(o.y))] === 1;
        // foes: the body stands above its feet, and big ones are easier to hit
        let best = null, bd = Infinity;
        for (const f of R.foes) {
            if (f.hp <= 0 || !lit(f)) continue;
            const d = Math.hypot(wx - f.x, wy - (f.y - 0.35 * (f.big ? 1.4 : 1)));
            if (d < Math.max(0.6, f.r + 0.3) + (fat ? 0.35 : 0) && d < bd) { bd = d; best = { kind: 'foe', f }; }
        }
        if (best) return best;
        // things to use: chests, unlit posts (tall: their lamp hangs above), the stairs, waystones
        const uses = [], more = fat ? 0.25 : 0;
        for (const c of m.chests) if (!c.open) uses.push({ what: 'chest', o: c, h: 0.4 });
        for (const q of m.posts) if (!q.lit) uses.push({ what: 'post', o: q, h: 1.6 });
        if (m.stairs) uses.push({ what: 'stairs', o: m.stairs, h: 0.3 });
        for (const ws of [m.waystone, m.homestone]) if (ws) uses.push({ what: 'home', o: ws, h: 0.9 });
        for (const u of uses) {
            if (!lit(u.o)) continue;
            const dx = Math.abs(wx - u.o.x), dy = wy - u.o.y;
            if (dx < 0.7 + more && dy < 0.6 + more && dy > -0.6 - more - u.h) return { kind: 'use', what: u.what, o: u.o };
        }
        for (const d of R.drops) if (!d.gone && Math.hypot(wx - d.x, wy - (d.y - 0.2)) < 0.55 + more) return { kind: 'drop', d };
        for (const pr of m.props) {
            if (!pr.hp || !lit(pr)) continue;
            if (Math.abs(wx - pr.x) < 0.6 && wy - pr.y < 0.6 && wy - pr.y > -0.9) return { kind: 'prop', pr };
        }
        return { kind: 'go', x: wx, y: wy };
    }

    /** Called once a frame: the pointer's shape says what a click would do. */
    hover(G) {
        let k = null;
        if (this.active && this.pt && G.run) {
            const w = this.view.toWorld(this.pt.x, this.pt.y);
            const t = this.pick(G, w.x, w.y);
            k = t.kind === 'foe' ? 'foe' : t.kind === 'go' ? null : 'use';
        }
        if (k !== this.hoverKind) {
            this.hoverKind = k;
            this.canvas.classList.toggle('cur-foe', k === 'foe');
            this.canvas.classList.toggle('cur-use', k === 'use');
        }
        this.view.target = this.order?.kind === 'foe' ? this.order.id : null;
        this.view.marker = this.marker;
    }

    /**
     * Turn the order into this step's input. inp comes from the keys, stick and pad; anything they move
     * wins and drops the order.
     */
    apply(G, inp, dt) {
        if (!this.active || G.scene !== 'dungeon' || !G.run) return inp;
        const p = G.p;
        if (Math.hypot(inp.x, inp.y) > 0.15) { this.order = null; this.click = null; return inp; }
        if (this.order && this.order.floor !== G.run.floor) this.order = null;

        if (this.click) {
            const c = this.click; this.click = null;
            const w = this.view.toWorld(c.cx, c.cy);
            if (c.button === 2) {
                // right-click: a spell toward the pointer; keep walking if Wick was walking
                return { ...inp, cast: true, aim: Math.atan2(w.y - p.y, w.x - p.x), ...this.steer(G, dt) };
            }
            this.newOrder(G, this.pick(G, w.x, w.y, c.fat));
        }
        // held on the ground: the goal follows the pointer
        if (this.held && this.order?.kind === 'go' && this.pt) {
            const w = this.view.toWorld(this.pt.x, this.pt.y);
            if (Math.hypot(w.x - this.order.x, w.y - this.order.y) > 0.3) { this.order.x = w.x; this.order.y = w.y; this.order.repath = Math.min(this.order.repath, HOLD_REPATH); }
        }
        // a mouse in use (moved in the last few seconds, or walking an order) aims the dash, the leap and
        // a spell cast from the keys: they go toward the pointer, and while a leap charges walking waits
        const aiming = this.pt && (this.order || performance.now() - this.moveT < 3000);
        if (aiming && (p.charging || inp.dash || inp.cast)) {
            const w = this.view.toWorld(this.pt.x, this.pt.y);
            const a = Math.atan2(w.y - p.y, w.x - p.x);
            if (p.charging) return { ...inp, x: Math.cos(a) * 0.01, y: Math.sin(a) * 0.01 };
            if (!this.order) return { ...inp, aim: a };
        }
        if (!this.order) return inp;
        return { ...inp, ...this.steer(G, dt) };
    }

    newOrder(G, t) {
        const fl = G.run.floor;
        const o = this.order;
        if (t.kind === 'foe') {
            // clicking the same foe again queues another swing of the combo
            if (o?.kind === 'foe' && o.id === t.f.id) { o.swings = Math.min(3, o.swings + 1); return; }
            this.order = { kind: 'foe', id: t.f.id, swings: 1, floor: fl, repath: 0, path: null };
            this.marker = { x: t.f.x, y: t.f.y, t: 0, c: '#ff7a5a' };
        } else if (t.kind === 'use') {
            this.order = { kind: 'use', o: t.o, what: t.what, floor: fl, repath: 0, path: null };
            this.marker = { x: t.o.x, y: t.o.y, t: 0, c: '#ffd27a' };
        } else if (t.kind === 'prop') {
            this.order = { kind: 'prop', pr: t.pr, floor: fl, repath: 0, path: null, swung: false };
            this.marker = { x: t.pr.x, y: t.pr.y, t: 0, c: '#ffd27a' };
        } else if (t.kind === 'drop') {
            this.order = { kind: 'drop', d: t.d, floor: fl, repath: 0, path: null };
            this.marker = { x: t.d.x, y: t.d.y, t: 0, c: '#ffd27a' };
        } else {
            this.order = { kind: 'go', x: t.x, y: t.y, floor: fl, repath: 0, path: null };
            this.marker = { x: t.x, y: t.y, t: 0, c: '#ffe6b0' };
        }
        this.order.stuck = 0; this.order.last = null; this.order.tries = 0;
    }

    /** This step's movement and buttons for the order: { x, y, atk?, use?, aim? }. */
    steer(G, dt) {
        const o = this.order;
        if (!o) return {};
        const p = G.p, R = G.run, m = R.map;
        // mid-dash or mid-leap the sim ignores walking; keep the order for when Wick lands
        if (p.air || p.dashT > 0) return { x: 0, y: 0 };

        if (o.kind === 'foe') {
            const f = R.foes.find((q) => q.id === o.id);
            if (!f || f.hp <= 0) { this.order = null; return { x: 0, y: 0 }; }
            const reach = COMBO.hits[0].reach + f.r - 0.1;
            const d = dist(f, p);
            if (d <= reach && lineClear(m, p.x, p.y, f.x, f.y)) {
                const aim = Math.atan2(f.y - p.y, f.x - p.x);
                const want = o.swings > 0 || this.held;
                if (want && p.swingT <= 0 && p.rest <= 0 && p.atkBuf <= 0) {
                    if (o.swings > 0) o.swings--;
                    return { x: 0, y: 0, atk: true, aim };
                }
                if (!want && p.swingT <= 0) this.order = null;
                return { x: 0, y: 0, aim };
            }
            return this.follow(G, f.x, f.y, dt, REPATH);
        }
        if (o.kind === 'use') {
            const u = nearestUsable(G);
            if (u && u.o === o.o) { this.order = null; return { x: 0, y: 0, use: true }; }
            const used = (o.what === 'chest' && o.o.open) || (o.what === 'post' && o.o.lit);
            if (used) { this.order = null; return { x: 0, y: 0 }; }
            return this.follow(G, o.o.x, o.o.y, dt, 99);
        }
        if (o.kind === 'prop') {
            if (!m.props.includes(o.pr)) { this.order = null; return { x: 0, y: 0 }; }
            const d = Math.hypot(o.pr.x - p.x, o.pr.y - p.y);
            if (d <= COMBO.hits[0].reach + 0.35) {
                const aim = Math.atan2(o.pr.y - p.y, o.pr.x - p.x);
                if (o.swung) { if (p.swingT <= 0) this.order = null; return { x: 0, y: 0, aim }; }
                if (p.swingT <= 0 && p.rest <= 0) { o.swung = true; return { x: 0, y: 0, atk: true, aim }; }
                return { x: 0, y: 0, aim };
            }
            return this.follow(G, o.pr.x, o.pr.y, dt, 99);
        }
        if (o.kind === 'drop') {
            if (o.d.gone || !R.drops.includes(o.d)) { this.order = null; return { x: 0, y: 0 }; }
            return this.follow(G, o.d.x, o.d.y, dt, 0.5);
        }
        return this.follow(G, o.x, o.y, dt, 99);
    }

    /** Walk the path toward (gx, gy), refreshing it every `every` seconds; ends a 'go' order on arrival. */
    follow(G, gx, gy, dt, every) {
        const o = this.order, p = G.p, m = G.run.map;
        o.repath -= dt;
        if (!o.path || o.repath <= 0) {
            const first = !o.path;
            o.path = findPath(G, gx, gy);
            o.repath = every;
            if (!o.path) { this.order = null; return { x: 0, y: 0 }; }
            // something to use or pick up that no path reaches (an island in a chasm): say how to get there
            const e = o.path.end;
            if (first && o.kind !== 'go' && o.kind !== 'foe' && !o.path.exact && Math.hypot(e.x - gx, e.y - gy) > 1.4) {
                this.onHint?.(crossesChasm(G, gx, gy)
                    ? 'Out of reach: hold Shift (or the dash button) to charge a leap, point at it, then let go.'
                    : 'Wick can\'t find a way there yet.');
                this.order = null;
                return { x: 0, y: 0 };
            }
        }
        const pts = o.path.pts;
        // drop waypoints already reached, then head for the furthest one in a clear straight line
        while (pts.length > 1 && Math.hypot(pts[0].x - p.x, pts[0].y - p.y) < 0.3) pts.shift();
        let tgt = pts[0];
        for (let k = Math.min(pts.length - 1, 8); k > 0; k--) {
            if (clearWalk(m, p.x, p.y, pts[k].x, pts[k].y, PLAYER.radius + 0.02)) { tgt = pts[k]; break; }
        }
        const last = pts[pts.length - 1] || { x: p.x, y: p.y };
        const left = Math.hypot(last.x - p.x, last.y - p.y);
        if (!tgt || left < 0.12) {
            // arrived (or as near as the known map allows)
            if (o.kind === 'go' && !this.held) this.order = null;
            else if (o.kind === 'use' || o.kind === 'prop') this.order = null;
            return { x: 0, y: 0 };
        }
        // barely moving for a while (a foe in the way, a gate that closed): look again, then give up
        if (!o.last) o.last = { x: p.x, y: p.y };
        if ((o.stuck += dt) > 0.5) {
            const moved = Math.hypot(p.x - o.last.x, p.y - o.last.y);
            o.stuck = 0; o.last = { x: p.x, y: p.y };
            if (moved > 0.4) o.tries = 0;
            else { o.repath = 0; if (++o.tries > 4) { this.order = null; return { x: 0, y: 0 }; } }
        }
        const dx = tgt.x - p.x, dy = tgt.y - p.y, len = Math.hypot(dx, dy) || 1;
        // ease in on the very end so Wick stops on the spot instead of overshooting it
        const k = tgt === last ? Math.min(1, Math.max(0.35, left / 0.4)) : 1;
        return { x: dx / len * k, y: dy / len * k };
    }
}

/** Is there a chasm tile within a few tiles of (x, y)? Then a leap is the way across. */
function crossesChasm(G, x, y) {
    const m = G.run.map;
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (tileAt(m, x + dx, y + dy) === T.CHASM) return true;
    return false;
}
