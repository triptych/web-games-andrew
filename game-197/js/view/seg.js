// The scoreboard: two rows of sixteen 14-segment characters, as on a mid-80s machine, drawn on a canvas.
// Every character is lit from a segment table, so it can wipe, scroll and flash like the real thing.
const S = { // segments: a top, b upper right, c lower right, d bottom, e lower left, f upper left, g mid left, h mid right, i diag up left, j up centre, k diag up right, l diag low left, m low centre, n diag low right
    0: 'abcdefkl', 1: 'bck', 2: 'abdegh', 3: 'abcdh', 4: 'bcfgh', 5: 'acdfgh', 6: 'acdefgh', 7: 'abc', 8: 'abcdefgh', 9: 'abcdfgh', A: 'abcefgh', B: 'abcdhjm', C: 'adef', D: 'abcdjm', E: 'adefgh', F: 'aefgh', G: 'acdefh', H: 'bcefgh', I: 'adjm', J: 'bcde', K: 'efgkn', L: 'def', M: 'bcefik', N: 'bcefin', O: 'abcdef', P: 'abefgh', Q: 'abcdefn', R: 'abefghn', S: 'acdfgh', T: 'ajm', U: 'bcdef', V: 'efkl', W: 'bcefln', X: 'ikln', Y: 'ikm', Z: 'adkl', '-': 'gh', '+': 'ghjm', '*': 'ghijklmn', '/': 'kl', '\\': 'in', '!': 'jm', '?': 'abhm', '\'': 'k', '=': 'dgh', '(': 'kn', ')': 'il', '<': 'kn', '>': 'il', '_': 'd', ' ': '',
};
const CW = 64, CH = 92, COLS = 16;
export class Board {
    constructor() {
        const c = this.canvas = document.createElement('canvas'); c.width = CW * COLS + 24; c.height = CH * 2 + 28; this.g = c.getContext('2d'); this.color = '#ff8a2a'; this.rows = ['', '']; this.want = ['LUCKY TILT', '']; this.q = []; this.t = 0; this.cur = null; this.score = 0; this.shown = 0; this.glyphs = {}; this.dirty = true;
    }
    tint(color) { this.color = color; this.glyphs = {}; this.dirty = true; }
    glyph(ch, dot) {
        const k = ch + (dot || ''); if (this.glyphs[k]) return this.glyphs[k];
        const c = document.createElement('canvas'); c.width = CW; c.height = CH; const g = c.getContext('2d'); g.setTransform(1, 0, -0.1, 1, 7, 0);
        const x0 = 9, x1 = 43, y0 = 13, y1 = 46, y2 = 79, xm = 26, w = 6.4, on = S[ch] ?? '', bar = (a, b, p, q, id) => {
            const L = Math.hypot(p - a, q - b), ux = (p - a) / L, uy = (q - b) / L, n = 3.4; g.beginPath(); const X0 = a + ux * n, Y0 = b + uy * n, X1 = p - ux * n, Y1 = q - uy * n, h = w / 2; g.moveTo(X0, Y0); g.lineTo(X0 + ux * h - uy * h, Y0 + uy * h + ux * h); g.lineTo(X1 - ux * h - uy * h, Y1 - uy * h + ux * h); g.lineTo(X1, Y1); g.lineTo(X1 - ux * h + uy * h, Y1 - uy * h - ux * h); g.lineTo(X0 + ux * h + uy * h, Y0 + uy * h - ux * h); g.closePath();
            if (on.includes(id)) { g.shadowColor = this.color; g.shadowBlur = 9; g.fillStyle = this.color; g.fill(); g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.16)'; g.fill(); } else { g.fillStyle = 'rgba(255,255,255,.035)'; g.fill(); }
        };
        for (const pass of [0, 1]) for (const [id, ...p] of [['a', x0, y0, x1, y0], ['b', x1, y0, x1, y1], ['c', x1, y1, x1, y2], ['d', x0, y2, x1, y2], ['e', x0, y1, x0, y2], ['f', x0, y0, x0, y1], ['g', x0, y1, xm, y1], ['h', xm, y1, x1, y1], ['i', x0 + 3, y0 + 3, xm - 2, y1 - 3], ['j', xm, y0 + 3, xm, y1], ['k', x1 - 3, y0 + 3, xm + 2, y1 - 3], ['l', x0 + 3, y2 - 3, xm - 2, y1 + 3], ['m', xm, y1, xm, y2 - 3], ['n', x1 - 3, y2 - 3, xm + 2, y1 + 3]]) if (on.includes(id) === !!pass) bar(...p, id);
        if (dot) { g.shadowColor = this.color; g.shadowBlur = 8; g.fillStyle = this.color; g.beginPath(); if (dot === ',') { g.moveTo(54, 74); g.lineTo(63, 76); g.lineTo(55, 91); g.lineTo(50, 89); g.fill(); } else { g.arc(54, 80, 3.4, 0, 7); g.fill(); } }
        return (this.glyphs[k] = c);
    }
    /** Queue a message for the bottom row. fx: wipe | flash | scroll. top puts it on the upper row as well. */
    say(text, { hold = 1.4, fx = 'wipe', top = null, now = false } = {}) { if ([...String(text)].filter((c) => c !== ',' && c !== '.').length > COLS) fx = 'scroll'; const m = { text: String(text).toUpperCase(), hold, fx, top: top?.toUpperCase() ?? null, t: 0 }; if (now) { this.q.length = 0; this.cur = m; } else { this.q.push(m); if (this.q.length > 5) this.q.shift(); } }
    /** A show in segments: march, or the machine's own little picture going by. */
    show(kind, t = 2) { if (kind === 'march') this.anim = { kind, t, T: t }; else this.anim = { kind: 'motif', t, T: t, text: kind }; }
    idle(text) { this.rest = text.toUpperCase(); }
    clear() { this.q.length = 0; this.cur = null; }
    set(row, s) { if (this.rows[row] !== s) { this.rows[row] = s; this.dirty = true; } }
    update(dt, calm) {
        this.t += dt; if (this.shown !== this.score) { const d = this.score - this.shown; this.shown = d < 40 || d < 0 ? this.score : Math.floor((this.shown + Math.max(37, d * Math.min(1, dt * 9))) / 10) * 10 + (Math.random() * 10 | 0) * (d > 4000 ? 10 : 0); if (this.shown > this.score) this.shown = this.score; }
        let top = this.shown.toLocaleString('en-US').padStart(COLS + (Math.max(0, Math.floor((String(this.shown).length - 1) / 3))), ' '), bot = this.rest || ''; if (this.label) { const L = this.label; top = L + top.slice(L.length); }
        if (!this.cur && this.q.length) this.cur = this.q.shift(); const m = this.cur;
        if (m) {
            m.t += dt; const s = centre(m.text);
            if (m.fx === 'scroll') { const p = Math.floor(m.t * 13), w = ' '.repeat(COLS) + m.text + ' '.repeat(COLS); bot = w.slice(p, p + COLS); if (p > m.text.length + COLS) this.cur = null; }
            else if (m.fx === 'flash') { bot = calm || Math.floor(m.t * 5) % 2 === 0 || m.t > 0.9 ? s : ''; if (m.t > m.hold) this.cur = null; }
            else { const n = Math.floor(m.t * 34); bot = n < COLS ? s.slice(0, n) + (n % 2 ? '*' : '+') : s; if (m.t > m.hold) this.cur = null; }
            if (m.top && (this.score === 0 || m.t < Math.min(0.75, m.hold * 0.5))) top = centre(m.top);          // the label first, then the score again
        } else if (bot.length > COLS) { const w = bot + '   ', p = Math.floor(this.t * 5) % w.length; bot = (w + w).slice(p, p + COLS); } else bot = centre(bot);
        if (this.grow && !(m && m.t < 0.8)) bot = centre(this.grow);
        this.stage = Math.max(0, (this.stage || 0) - dt); if (this.anim) { const a = this.anim, p = Math.floor((a.T - a.t) * 14), F = ['-', '/', '+', '*', '+', '-', ' ', ' ']; a.t -= dt; if (a.t <= 0) this.anim = null; else if (a.kind === 'march') { const line = (d) => Array.from({ length: COLS }, (_, i) => F[(((d ? i : COLS - i) + p) % 8 + 8) % 8]).join(''); top = line(1); if (!m) bot = line(0); } else { const w = ' '.repeat(COLS) + a.text + ' '.repeat(COLS), q = Math.min(w.length - COLS, p); if (!m) bot = w.slice(q, q + COLS); } }
        this.set(0, top); this.set(1, bot); if (this.dirty) { this.dirty = false; this.draw(); return true; } return false;
    }
    draw() {
        const g = this.g, c = this.canvas; g.fillStyle = '#0a0506'; g.fillRect(0, 0, c.width, c.height);
        this.rows.forEach((s, r) => { let x = 0; for (let i = 0; i < s.length && x < COLS; i++) { const ch = s[i], n = s[i + 1], dot = n === ',' || n === '.' ? n : ''; if (dot) i++; g.drawImage(this.glyph(ch in S ? ch : ' ', dot), 12 + x * CW, 8 + r * (CH + 8)); x++; } for (; x < COLS; x++) g.drawImage(this.glyph(' '), 12 + x * CW, 8 + r * (CH + 8)); });
        g.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < c.height; y += 4) g.fillRect(0, y, c.width, 1);
    }
}
const centre = (s) => { const n = [...s].filter((c) => c !== ',' && c !== '.').length, p = Math.max(0, COLS - n) >> 1; return ' '.repeat(p) + s; };
