// Numbers for people: 1.23K, 45.6M, 7.89e42 past the named suffixes; times as 1h 05m.

const SUF = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

export function fmt(n) {
    if (!Number.isFinite(n)) return '∞';
    if (n < 0) return '-' + fmt(-n);
    if (n < 1000) return n < 10 && n % 1 ? n.toFixed(1) : String(Math.floor(n));
    const k = Math.floor(Math.log10(n) / 3);
    if (k >= SUF.length) return n.toExponential(2).replace('e+', 'e');
    const v = n / Math.pow(1000, k);
    return (v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : Math.floor(v)) + SUF[k];
}

export function fmtTime(s) {
    s = Math.max(0, Math.round(s));
    if (s < 60) return s + 's';
    const m = Math.floor(s / 60), h = Math.floor(m / 60);
    if (h) return `${h}h ${String(m % 60).padStart(2, '0')}m`;
    return `${m}m ${String(s % 60).padStart(2, '0')}s`;
}

export const pct = (x) => `${Math.round(x * 100)}%`;
