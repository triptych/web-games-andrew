// The sprite atlas (art/sprites.png + sprites.json, painted with ElevenLabs, see dev/art/README.md), each sprite's
// white silhouette for hit flashes and a few of its colours for death bursts, and the icon strip (art/icons.png).
// Anything that fails to load falls back to a small blob drawn in code, so the game still plays without art.

export class Sprites {
    constructor() {
        this.rects = {};
        this.img = null;
        this.white = {};
        this.red = {};
        this.colours = {};
        this.icons = null;
        this.ready = false;
        this.bg = {};
        this.title = null;
    }

    async load() {
        const img = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
        try {
            const [json, atlas, icons] = await Promise.all([
                fetch('art/sprites.json').then((r) => (r.ok ? r.json() : null)).catch(() => null),
                img('art/sprites.png'), img('art/icons.png'),
            ]);
            if (json && atlas) { this.rects = json; this.img = atlas; this._bake(); }
            this.icons = icons;
        } catch { /* code fallbacks */ }
        this.ready = true;
    }

    loadBg(id) {
        if (this.bg[id] !== undefined) return this.bg[id];
        this.bg[id] = null;
        const i = new Image();
        i.onload = () => { this.bg[id] = i; };
        i.src = `art/bg-${id}.webp`;
        return null;
    }

    _bake() {
        for (const [id, [x, y, w, h]] of Object.entries(this.rects)) {
            const c = document.createElement('canvas');
            c.width = w; c.height = h;
            const g = c.getContext('2d');
            g.drawImage(this.img, x, y, w, h, 0, 0, w, h);
            // colours: the most common opaque colours, for particles
            const d = g.getImageData(0, 0, w, h).data, count = new Map();
            for (let i = 0; i < d.length; i += 4 * 3) {
                if (d[i + 3] < 128) continue;
                const k = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);
                count.set(k, (count.get(k) || 0) + 1);
            }
            this.colours[id] = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(1, 7)
                .map(([k]) => `rgb(${((k >> 8) & 15) * 17},${((k >> 4) & 15) * 17},${(k & 15) * 17})`);
            g.globalCompositeOperation = 'source-in';
            g.fillStyle = '#fff';
            g.fillRect(0, 0, w, h);
            this.white[id] = c;
            const r = document.createElement('canvas');
            r.width = w; r.height = h;
            const q = r.getContext('2d');
            q.drawImage(c, 0, 0);
            q.globalCompositeOperation = 'source-in';
            q.fillStyle = '#ff3040';
            q.fillRect(0, 0, w, h);
            this.red[id] = r;
        }
    }

    has(id) { return !!(this.img && this.rects[id]); }
    aspect(id) { const r = this.rects[id]; return r ? r[2] / r[3] : 1; }

    /** Draw sprite `id` with its feet at (x, y), `h` px tall, mirrored when flip. */
    draw(ctx, id, x, y, h, { flip = false, white = 0, red = 0, alpha = 1, sx = 1, sy = 1, rot = 0, filter = '' } = {}) {
        const r = this.rects[id];
        if (!r || !this.img) return false;
        const w = h * r[2] / r[3];
        ctx.save();
        ctx.translate(x, y);
        if (rot) ctx.rotate(rot);
        ctx.scale((flip ? -1 : 1) * sx, sy);
        ctx.globalAlpha = alpha;
        if (filter) ctx.filter = filter;
        ctx.drawImage(this.img, r[0], r[1], r[2], r[3], -w / 2, -h, w, h);
        if (filter) ctx.filter = 'none';
        if (red > 0 && this.red[id]) { ctx.globalAlpha = alpha * red; ctx.drawImage(this.red[id], -w / 2, -h, w, h); }
        if (white > 0 && this.white[id]) { ctx.globalAlpha = alpha * white; ctx.drawImage(this.white[id], -w / 2, -h, w, h); }
        ctx.restore();
        return true;
    }

    icon(ctx, i, x, y, s) {
        if (!this.icons) return false;
        ctx.drawImage(this.icons, i * 32, 0, 32, 32, x, y, s, s);
        return true;
    }

    /** An icon as a data URL for the DOM (cached). */
    iconURL(i) {
        this._urls = this._urls || {};
        if (this._urls[i]) return this._urls[i];
        if (!this.icons) return '';
        const c = document.createElement('canvas');
        c.width = c.height = 32;
        c.getContext('2d').drawImage(this.icons, i * 32, 0, 32, 32, 0, 0, 32, 32);
        return (this._urls[i] = c.toDataURL());
    }
    spriteURL(id) {
        this._surls = this._surls || {};
        if (this._surls[id]) return this._surls[id];
        const r = this.rects[id];
        if (!r || !this.img) return '';
        const c = document.createElement('canvas');
        c.width = r[2]; c.height = r[3];
        c.getContext('2d').drawImage(this.img, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);
        return (this._surls[id] = c.toDataURL());
    }
}
