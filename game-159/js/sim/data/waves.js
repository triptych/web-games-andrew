// What each wave throws at you. Every fifth wave is a boss.

export function isBoss(n) { return n % 5 === 0; }

export function waveSpec(n) {
    const hp = Math.min(400, Math.max(1, Math.round(1 + 0.4 * n + 0.004 * n * n * n)));          // body segment health
    const speed = Math.min(17, 6.2 + 0.7 * n);                    // cells per second
    if (isBoss(n)) {
        const tier = n / 5;
        return {
            boss: true, speed: speed * 0.8, hp: Math.min(15, hp + 1),
            chains: [{ len: 14 + Math.min(10, tier * 2) }],
            heads: Math.min(5, tier),
            bossHp: 40 + n * 8,
        };
    }
    return {
        boss: false, speed, hp,
        chains: [{ len: Math.min(22, 8 + Math.floor(n / 2)) }],
        heads: Math.min(26, Math.max(0, n)),
        bossHp: 0,
    };
}

/** Seconds between the pests, by wave. NEVER = not yet (a number, not Infinity: JSON turns Infinity into null). */
export const NEVER = 1e9;
export function pestTimers(n) {
    return {
        flea: n >= 2 ? Math.max(4, 14 - n * 0.8) : NEVER,
        spider: n >= 2 ? Math.max(5, 15 - n * 0.9) : NEVER,
        scorpion: n >= 3 ? Math.max(8, 22 - n * 1.0) : NEVER,
    };
}
