// Plain-string layout helpers for the BBS look. Everything is ASCII (0x20-0x7e) and every helper takes the width in
// columns, so the same screens fit an 80-column desktop terminal and a 38-column phone.
//
// Colour is a tag around a run of text: T('h', 'bright') makes "\u0001hbright\u0002". Widths are always measured on the
// visible text (tags removed), and a run never nests another.

export const T = (k, s) => `\u0001${k}${s}\u0002`;
/** A graphics token, zero-width in text: the Hercules view draws it over the spaces that follow (see view/hgc.js). */
export const tok = (kind, arg, cols, rows) => `\u0003${kind}|${arg}|${cols}|${rows}\u0004`;
export const vis = (s) => String(s).replace(/\u0001.|\u0002|\u0003[^\u0004]*\u0004/g, '');
export const vlen = (s) => vis(s).length;
export const padR = (s, w) => s + ' '.repeat(Math.max(0, w - vlen(s)));
export const padL = (s, w) => ' '.repeat(Math.max(0, w - vlen(s))) + s;
export const center = (s, w) => { const n = Math.max(0, w - vlen(s)), l = n >> 1; return ' '.repeat(l) + s + ' '.repeat(n - l); };
/** Cut plain text to w columns, ending in a dot when it was cut. */
export const clip = (s, w) => { s = String(s); return s.length <= w ? s : w <= 1 ? s.slice(0, w) : s.slice(0, w - 1) + '.'; };
/** Cut text that may carry colour tags to w visible columns, closing any tag left open. */
export function clipv(s, w) {
    let n = 0, out = '', open = false;
    for (let i = 0; i < s.length; i++) {
        const ch = s[i];
        if (ch === '\u0001') { out += ch + s[++i]; open = true; continue; }
        if (ch === '\u0002') { out += ch; open = false; continue; }
        if (ch === '\u0003') { const j = s.indexOf('\u0004', i); out += s.slice(i, j + 1); i = j; continue; }
        if (n >= w) break;
        out += ch; n++;
    }
    return open ? out + '\u0002' : out;
}
export const hr = (w, ch = '-') => ch.repeat(w);
/** A progress bar [####....] of total width w (brackets included). */
export const bar = (frac, w, fill = '#', empty = '.') => {
    const inner = Math.max(1, w - 2), n = Math.round(Math.max(0, Math.min(1, frac || 0)) * inner);
    return '[' + fill.repeat(n) + empty.repeat(inner - n) + ']';
};
/** Word-wrap plain text to w columns. */
export function wrap(text, w) {
    const out = [];
    for (const para of String(text).split('\n')) {
        let line = '';
        for (const word of para.split(/\s+/).filter(Boolean)) {
            if (!line) line = word;
            else if (line.length + 1 + word.length <= w) line += ' ' + word;
            else { out.push(line); line = word; }
            while (line.length > w) { out.push(line.slice(0, w)); line = line.slice(w); }
        }
        out.push(line);
    }
    return out;
}
/** A framed box: +--[ TITLE ]--+ / | line | / +-----+, w columns wide in total. */
export function box(title, lines, w) {
    const inner = w - 4, out = [];
    const t = title ? `[ ${title} ]` : '';
    out.push('+-' + t + '-'.repeat(Math.max(0, w - 3 - t.length)) + '+');
    for (const l of lines) out.push('| ' + padR(l, inner) + ' |');
    out.push('+' + '-'.repeat(w - 2) + '+');
    return out;
}
/** Two blocks side by side; the left one is wa columns wide. */
export function sideBySide(a, b, wa, gap = 2) {
    const n = Math.max(a.length, b.length), out = [];
    for (let i = 0; i < n; i++) out.push(padR(a[i] || '', wa) + ' '.repeat(gap) + (b[i] || ''));
    return out;
}
/** A mm:ss clock. */
export const mmss = (s) => { s = Math.max(0, Math.round(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const tidy = (x) => x.toFixed(1).replace(/\.0$/, '');
export const num = (n) => (n >= 1e6 ? tidy(n / 1e6) + 'M' : n >= 1e4 ? tidy(n / 1e3) + 'k' : String(Math.round(n)));

// the title in block letters: a 4x5 font with a column of space between letters
const GLYPH = {
    C: [' ## ', '#  #', '#   ', '#  #', ' ## '], R: ['### ', '#  #', '### ', '# # ', '#  #'], Y: ['#  #', '#  #', ' ## ', ' ## ', ' ## '],
    P: ['### ', '#  #', '### ', '#   ', '#   '], T: ['####', ' ## ', ' ## ', ' ## ', ' ## '], D: ['### ', '#  #', '#  #', '#  #', '### '],
    O: [' ## ', '#  #', '#  #', '#  #', ' ## '],
};
export function blockText(word) {
    const rows = ['', '', '', '', ''];
    for (const ch of word) for (let r = 0; r < 5; r++) rows[r] += (GLYPH[ch] || GLYPH.O)[r] + ' ';
    return rows.map((r) => r.replace(/\s+$/, ''));
}
/** The CRYPTDOOR banner: one line of block letters where it fits, two where it doesn't. */
export function logo(w) {
    const one = blockText('CRYPTDOOR');
    if (w >= one[0].length) return one.map((l) => center(l, w));
    return [...blockText('CRYPT'), '', ...blockText('DOOR')].map((l) => center(l, w));
}
