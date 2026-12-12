// Number and time formatting for the HUD, the shop and the popups. Idle-game numbers get big fast.

const UNITS = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

/** 950 → "950", 12345 → "12.3K", 4.5e15 → "4.50Qa", 1e40 → "1.00e40". */
export function fmt(n) {
    if (!Number.isFinite(n)) return '∞';
    if (n < 0) return '-' + fmt(-n);
    if (n < 1000) return n < 10 && n % 1 ? n.toFixed(1) : String(Math.floor(n));
    const e = Math.floor(Math.log10(n) / 3);
    if (e >= UNITS.length) return n.toExponential(2).replace('e+', 'e');
    const v = n / Math.pow(1000, e);
    return (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)) + UNITS[e];
}

/** 75 → "1m 15s", 7300 → "2h 1m". */
export function fmtTime(s) {
    s = Math.max(0, Math.round(s));
    if (s < 60) return `${s}s`;
    if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
    return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
}

/** A multiplier: 3 → "×3", 1.5 → "×1.5", 2.375 → "×2.38". */
export function fmtX(m) {
    if (m >= 1000) return '×' + fmt(m);
    return '×' + (Math.abs(m - Math.round(m)) < 0.005 ? Math.round(m) : m >= 10 ? m.toFixed(1) : m.toFixed(2).replace(/0$/, ''));
}
