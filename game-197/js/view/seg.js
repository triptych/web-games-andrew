// The scoreboard: two rows of sixteen 14-segment characters, as on a mid-80s machine, drawn on a canvas.
// Every character is lit from a segment table, so it can wipe, scroll and flash like the real thing.
const S = { // segments: a top, b upper right, c lower right, d bottom, e lower left, f upper left, g mid left, h mid right, i diag up left, j up centre, k diag up right, l diag low left, m low centre, n diag low right
    0: 'abcdefkl', 1: 'bck', 2: 'abdegh', 3: 'abcdh', 4: 'bcfgh', 5: 'acdfgh', 6: 'acdefgh', 7: 'abc', 8: 'abcdefgh', 9: 'abcdfgh', A: 'abcefgh', B: 'abcdhjm', C: 'adef', D: 'abcdjm', E: 'adefgh', F: 'aefgh', G: 'acdefh', H: 'bcefgh', I: 'adjm', J: 'bcde', K: 'efgkn', L: 'def', M: 'bcefik', N: 'bcefin', O: 'abcdef', P: 'abefgh', Q: 'abcdefn', R: 'abefghn', S: 'acdfgh', T: 'ajm', U: 'bcdef', V: 'efkl', W: 'bcefln', X: 'ikln', Y: 'ikm', Z: 'adkl', '-': 'gh', '+': 'ghjm', '*': 'ghijklmn', '/': 'kl', '\\': 'in', '!': 'jm', '?': 'abhm', '\'': 'k', '=': 'dgh', '(': 'kn', ')': 'il', '<': 'kn', '>': 'il', '_': 'd', '★': '', ' ': '',
};
/** Pictures in segments, one per machine. Each gets the time and gives the segments lit in cell x of row y (0 top, 1 bottom). */
const R2 = (a) => { const v = Math.sin(a * 91.7 + 3.1) * 43758.5; return v - Math.floor(v); }, BAR = ['', 'd', 'deln', 'cdeghln', 'cdefghikln', 'abcdefghikln'];
const SHOWS = {
    // three eggs drop, land, and open into three yolks
    sunny: (t, x, y) => { for (let e = 0; e < 3; e++) { const c = 2 + e * 5, u = t - e * 0.35; if (u < 0) continue; if (u < 0.3) { if (y === 0 && x === c) return 'abcdef'; } else if (u < 0.6) { if (y === 1 && x === c) return 'abcdef'; } else if (y === 1) { if (x === c) return Math.floor(t * 6) % 2 ? 'ghijklmn' : 'abcdefgh'; if (x === c - 1) return 'adef'; if (x === c + 1) return 'abcd'; } } return ''; },
    // a fire along the bottom that keeps leaping up
    camp: (t, x, y) => { const f = Math.floor(t * 12), h = (0.35 + 0.65 * Math.sin((x + 0.5) / 16 * 3.14)) * (0.5 + 0.5 * R2(x * 7 + f)) * Math.min(1, t * 1.6) * 10; const v = y ? Math.min(5, h) : Math.max(0, h - 5); return ['', 'ln', 'dln', 'dlmn', 'cdelmn', 'cdefijklmn'][Math.floor(v)]; },
    // two fish swim across over the ripples
    koi: (t, x, y) => { for (const [o, r] of [[0, 0], [9, 1]]) { const h = Math.floor(t * 9) - o, d = h - x; if (y === r && d >= 0 && d < 4) return ['abcdil', 'adgh', 'adgh', Math.floor(t * 9) % 2 ? 'ikln' : 'bcgh'][d]; } return y ? (Math.floor(x + t * 8) % 3 ? 'd' : 'dg') : ''; },
    // a mirrorball: spokes that turn, and light running out from the middle
    rink: (t, x, y) => { const d = Math.abs(x - 7.5), k = Math.floor(t * 12 - d * 1.2); return d < 2 ? 'abcdefghijklmn' : ['gh', 'kl', 'jm', 'in'][((k % 4) + 4) % 4] + ((k >> 2) % 3 === 0 ? 'ad' : ''); },
    // snow comes down and settles
    snow: (t, x, y) => { const p = (t * (1.2 + R2(x) * 0.9) + R2(x + 30)) * 4 % 4, a = Math.floor(p); return (a === y * 2 ? 'ijk' : a === y * 2 + 1 ? 'lmn' : '') + (y && t > 0.5 + R2(x + 9) ? 'd' : '') + (y && t > 1.3 + R2(x + 5) ? 'ce' : ''); },
    // the drums, as level meters
    deep: (t, x, y) => { const f = Math.floor(t * 10), v = 10 * Math.abs(Math.sin(f * 1.3 + (x >> 1) * 1.9)) * (0.55 + 0.45 * R2(f + (x >> 1))); return ['', 'd', 'cde', 'cdegh', 'bcdefgh', 'abcdefgh'][Math.floor(Math.max(0, Math.min(5, y ? v : v - 5)))]; },
    // ghosts bob past, one up, one down
    tea: (t, x, y) => { for (let g = 0; g < 4; g++) { const c = Math.floor(t * 7) - g * 5; if (x === c && y === (Math.floor(t * 3) + g) % 2) return Math.floor(t * 8) % 2 ? 'abcefglnh' : 'abcefghm'; } return R2(x + y * 20 + Math.floor(t * 4)) > 0.93 ? 'gh' : ''; },
    // a rocket, fins and flame, through the stars
    moon: (t, x, y) => { const h = Math.floor(t * 11), d = h - x; if (y === 1 && d >= 0 && d < 7) return ['il', 'adgh', 'abcdefgh', 'adgh', 'aikdln', Math.floor(t * 20) % 2 ? 'ghkn' : 'ghil', Math.floor(t * 20) % 2 ? 'gh' : 'g'][d]; if (y === 0 && d >= 3 && d < 5) return d === 3 ? 'n' : 'dm'; return R2(x * 3 + y * 50 + Math.floor(t * 2)) > 0.82 ? 'jm' : ''; },
    // fire from the left, over everything
    dragon: (t, x, y) => { const e = t * 14 - x, f = Math.floor(t * 16); if (e < 0) return ''; if (e < 3) return ['kn', 'ghkn', 'ghijklmn'][Math.floor(e)]; if (e > 22) return R2(x + y * 9 + f) > 0.8 ? 'd' : ''; return 'ghijklmnabcdef'.split('').filter((q, i) => R2(x * 3 + y * 40 + i * 7 + f) > 0.3 + e * 0.016).join(''); },
    // three reels stop on 7
    lucky: (t, x, y) => { const c = [3, 7, 11].indexOf(x); if (c >= 0) { const stop = 0.7 + c * 0.5; if (t > stop) return y ? (t > 1.8 && Math.floor(t * 8) % 2 ? 'abcdefgh' : 'abkl'.replace('b', '')) : 'a'; return S[Math.floor(R2(x + y * 5 + Math.floor(t * 18)) * 10)]; } return t > 1.8 && Math.floor(t * 8 + x) % 2 ? 'ghijklmn' : x === 5 || x === 9 ? 'jm' : ''; },
};
const CW = 64, CH = 92, COLS = 16;
export class Board {
    constructor() {
        const c = this.canvas = document.createElement('canvas'); c.width = CW * COLS + 24; c.height = CH * 2 + 28; this.g = c.getContext('2d'); this.color = '#ff8a2a'; this.rows = ['', '']; this.want = ['LUCKY TILT', '']; this.q = []; this.t = 0; this.cur = null; this.score = 0; this.shown = 0; this.glyphs = {}; this.dirty = true;
    }
    tint(color) { this.color = color; this.glyphs = {}; this.dirty = true; }
    glyph(ch, dot, raw = null) {
        const k = raw !== null ? `#${raw}` : ch + (dot || ''); if (this.glyphs[k]) return this.glyphs[k];
        const c = document.createElement('canvas'); c.width = CW; c.height = CH; const g = c.getContext('2d'); g.setTransform(1, 0, -0.1, 1, 7, 0);
        const x0 = 9, x1 = 43, y0 = 13, y1 = 46, y2 = 79, xm = 26, w = 6.4, on = raw ?? S[ch] ?? '', bar = (a, b, p, q, id) => {
            const L = Math.hypot(p - a, q - b), ux = (p - a) / L, uy = (q - b) / L, n = 3.4; g.beginPath(); const X0 = a + ux * n, Y0 = b + uy * n, X1 = p - ux * n, Y1 = q - uy * n, h = w / 2; g.moveTo(X0, Y0); g.lineTo(X0 + ux * h - uy * h, Y0 + uy * h + ux * h); g.lineTo(X1 - ux * h - uy * h, Y1 - uy * h + ux * h); g.lineTo(X1, Y1); g.lineTo(X1 - ux * h + uy * h, Y1 - uy * h - ux * h); g.lineTo(X0 + ux * h + uy * h, Y0 + uy * h - ux * h); g.closePath();
            if (on.includes(id)) { g.shadowColor = this.color; g.shadowBlur = 9; g.fillStyle = this.color; g.fill(); g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,.16)'; g.fill(); } else { g.fillStyle = 'rgba(255,255,255,.035)'; g.fill(); }
        };
        for (const pass of [0, 1]) for (const [id, ...p] of [['a', x0, y0, x1, y0], ['b', x1, y0, x1, y1], ['c', x1, y1, x1, y2], ['d', x0, y2, x1, y2], ['e', x0, y1, x0, y2], ['f', x0, y0, x0, y1], ['g', x0, y1, xm, y1], ['h', xm, y1, x1, y1], ['i', x0 + 3, y0 + 3, xm - 2, y1 - 3], ['j', xm, y0 + 3, xm, y1], ['k', x1 - 3, y0 + 3, xm + 2, y1 - 3], ['l', x0 + 3, y2 - 3, xm - 2, y1 + 3], ['m', xm, y1, xm, y2 - 3], ['n', x1 - 3, y2 - 3, xm + 2, y1 + 3]]) if (on.includes(id) === !!pass) bar(...p, id);
        if (ch === '★') { g.shadowColor = this.color; g.shadowBlur = 12; g.fillStyle = this.color; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 11 : 26; g.lineTo(27 + Math.cos(a) * q, 47 + Math.sin(a) * q); } g.fill(); g.shadowBlur = 0; }
        if (dot) { g.shadowColor = this.color; g.shadowBlur = 8; g.fillStyle = this.color; g.beginPath(); if (dot === ',') { g.moveTo(54, 74); g.lineTo(63, 76); g.lineTo(55, 91); g.lineTo(50, 89); g.fill(); } else { g.arc(54, 80, 3.4, 0, 7); g.fill(); } }
        return (this.glyphs[k] = c);
    }
    /** Queue a message for the bottom row. fx: wipe | flash | scroll. top puts it on the upper row as well. */
    say(text, { hold = 1.4, fx = 'wipe', top = null, now = false } = {}) { if ([...String(text)].filter((c) => c !== ',' && c !== '.').length > COLS) fx = 'scroll'; const m = { text: String(text).toUpperCase().replace(/[’‘]/g, '\''), hold, fx, top: top?.toUpperCase() ?? null, t: 0 }; if (now) { this.q.length = 0; this.cur = m; } else { this.q.push(m); if (this.q.length > 5) this.q.shift(); } }
    /** A show in segments: march, or the machine's own little picture going by. */
    show(kind, t = 2) { if (kind === 'march') this.anim = { kind, t, T: t }; else this.anim = { kind: 'show', t, T: t, id: SHOWS[kind] ? kind : 'rink' }; }
    idle(text) { this.rest = text.toUpperCase().replace(/[’‘]/g, '\''); }
    clear() { this.q.length = 0; this.cur = null; }
    set(row, s) { if (this.rows[row] !== s) { this.rows[row] = s; this.dirty = true; } }
    update(dt, calm) {
        this.t += dt; if (this.shown !== this.score) { const d = this.score - this.shown; this.shown = d < 40 || d < 0 ? this.score : Math.floor((this.shown + Math.max(37, d * Math.min(1, dt * 9))) / 10) * 10 + (Math.random() * 10 | 0) * (d > 4000 ? 10 : 0); if (this.shown > this.score) this.shown = this.score; }
        let top = this.shown.toLocaleString('en-US').padStart(COLS + (Math.max(0, Math.floor((String(this.shown).length - 1) / 3))), ' '), bot = this.rest || ''; if (this.label) { const L = this.label; top = L + top.slice(L.length); }
        if (!this.cur && this.q.length) this.cur = this.q.shift(); const m = this.cur;
        if (m) {
            m.t += dt; const s = centre(m.text);
            if (m.fx === 'scroll') { const p = Math.floor(m.t * 13), w = ' '.repeat(COLS) + m.text + ' '.repeat(COLS); bot = w.slice(p, p + COLS); if (p > m.text.length + COLS) this.cur = null; }
            else if (m.fx === 'still') { bot = s; if (m.t > m.hold) this.cur = null; }
            else if (m.fx === 'flash') { bot = calm || Math.floor(m.t * 5) % 2 === 0 || m.t > 0.9 ? s : ''; if (m.t > m.hold) this.cur = null; }
            else { const n = Math.floor(m.t * 34); bot = n < COLS ? s.slice(0, n) + (n % 2 ? '*' : '+') : s; if (m.t > m.hold) this.cur = null; }
            if (m.top && (m.fx === 'still' || this.score === 0 || m.t < Math.min(0.75, m.hold * 0.5))) top = centre(m.top);          // the label first, then the score again
        } else if (bot.length > COLS) { const w = bot + '   ', p = Math.floor(this.t * 5) % w.length; bot = (w + w).slice(p, p + COLS); } else bot = centre(bot);
        if (this.grow && !(m && m.t < 0.8)) bot = centre(this.grow);
        this.stage = Math.max(0, (this.stage || 0) - dt); if (this.anim) { const a = this.anim, p = Math.floor((a.T - a.t) * 14), F = ['-', '/', '+', '*', '+', '-', ' ', ' ']; a.t -= dt; if (a.t <= 0) this.anim = null; else if (a.kind === 'march') { const line = (d) => Array.from({ length: COLS }, (_, i) => F[(((d ? i : COLS - i) + p) % 8 + 8) % 8]).join(''); top = line(1); if (!m) bot = line(0); } else { const f = Math.floor((a.T - a.t) * 20); if (f !== this.maskF) { this.maskF = f; this.mask = [0, 1].map((y) => Array.from({ length: COLS }, (_, x) => SHOWS[a.id](f / 20, x, y))); this.dirty = true; } } } if (this.mask && this.anim?.kind !== 'show') { this.mask = null; this.dirty = true; }
        if (this.power) { const { k, goal, pct, hit } = this.power, at = (v) => Math.max(0, Math.min(COLS - 1, Math.floor(v * COLS))), n = at(k), q = at(goal); top = centre(hit ? 'LET GO NOW' : `PULL ${pct}`); bot = Array.from({ length: COLS }, (_, i) => (i === n ? '*' : Math.abs(i - q) < 2 ? '+' : i < n ? '-' : ' ')).join(''); }
        this.set(0, top); this.set(1, bot); if (this.dirty) { this.dirty = false; this.draw(); return true; } return false;
    }
    draw() {
        const g = this.g, c = this.canvas; g.fillStyle = '#0a0506'; g.fillRect(0, 0, c.width, c.height);
        if (this.mask) { this.mask.forEach((R, r) => R.forEach((q, x) => g.drawImage(this.glyph('', '', q), 12 + x * CW, 8 + r * (CH + 8)))); } else this.rows.forEach((s, r) => { let x = 0; for (let i = 0; i < s.length && x < COLS; i++) { const ch = s[i], n = s[i + 1], dot = n === ',' || n === '.' ? n : ''; if (dot) i++; g.drawImage(this.glyph(ch in S ? ch : ' ', dot), 12 + x * CW, 8 + r * (CH + 8)); x++; } for (; x < COLS; x++) g.drawImage(this.glyph(' '), 12 + x * CW, 8 + r * (CH + 8)); });
        g.fillStyle = 'rgba(0,0,0,.16)'; for (let y = 0; y < c.height; y += 4) g.fillRect(0, y, c.width, 1);
    }
}
const centre = (s) => { const n = [...s].filter((c) => c !== ',' && c !== '.').length, p = Math.max(0, COLS - n) >> 1; return ' '.repeat(p) + s; };
