// Numbers and times for people. Pure.
const SUF = ['', 'K', 'M', 'B', 'T'];
export function fmt(n) {
    if (!Number.isFinite(n)) return '∞';
    n = Math.floor(n + 1e-9);
    if (n < 10000) return n.toLocaleString('en-US');
    let e = Math.floor(Math.log10(n) / 3), v = n / 10 ** (e * 3);
    if (v >= 999.5) { v /= 1000; e++; }
    // after trillions, the alphabet: aa, ab, ac …
    const s = e < SUF.length ? SUF[e] : String.fromCharCode(97 + Math.floor((e - 5) / 26), 97 + (e - 5) % 26);
    return (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)) + s;
}
/** 75 → "1:15", 3700 → "1h 01m", 200000 → "2d 7h" */
export function left(sec) {
    sec = Math.max(0, Math.ceil(sec));
    const d = Math.floor(sec / 86400), h = Math.floor(sec / 3600) % 24, m = Math.floor(sec / 60) % 60, s = sec % 60, p = (x) => String(x).padStart(2, '0');
    return d ? `${d}d ${h}h` : h ? `${h}h ${p(m)}m` : `${m}:${p(s)}`;
}
