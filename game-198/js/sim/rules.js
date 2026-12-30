// The small rules the scene scripts and the game share: applying effects and testing conditions. Pure.
//
// Effects: "mari+5 coins-8 energy+1 runes+3 flag:met_tam". Conditions: "mari>=40", "flag:met_tam", "!flag:x", joined by " & ".

import { ENERGY_MAX, SKILLS } from '../config.js';
import { GIRLS } from './data/cast.js';

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function bumpBond(G, who, n) {
    const before = G.bond[who];
    G.bond[who] = clamp(before + n, 0, 100);
    const got = G.bond[who] - before;
    if (got) G.events.push({ type: 'fx', fx: { [who]: got } });
    if (Math.floor(G.bond[who] / 20) > Math.floor(before / 20)) G.events.push({ type: 'heart', who, hearts: Math.floor(G.bond[who] / 20) });
}

export function bumpSkill(G, skill, n) {
    const before = G.skill[skill];
    G.skill[skill] = clamp(Math.round((before + n) * 10) / 10, 0, 100);
    const got = Math.round((G.skill[skill] - before) * 10) / 10;
    if (got) G.events.push({ type: 'fx', fx: { [skill]: got } });
}

export function applyFx(G, str) {
    for (const part of str.trim().split(/\s+/)) {
        if (part.startsWith('flag:')) { G.flags[part.slice(5)] = 1; continue; }
        const m = part.match(/^([a-z]+)([+-]\d+)$/);
        if (!m) throw new Error(`bad effect "${part}"`);
        const [, key, num] = m, n = +num;
        if (GIRLS.includes(key)) bumpBond(G, key, n);
        else if (SKILLS.includes(key)) bumpSkill(G, key, n);
        else if (key === 'coins') { G.coins = Math.max(0, G.coins + n); G.events.push({ type: 'fx', fx: { coins: n } }); }
        else if (key === 'energy') { G.energy = clamp(G.energy + n, 0, ENERGY_MAX); G.events.push({ type: 'fx', fx: { energy: n } }); }
        else throw new Error(`unknown effect "${part}"`);
    }
}

export function evalCond(G, str) {
    return str.split('&').every((raw) => {
        let c = raw.trim(), neg = false;
        if (c[0] === '!') { neg = true; c = c.slice(1); }
        let v;
        if (c.startsWith('flag:')) v = !!G.flags[c.slice(5)];
        else {
            const m = c.match(/^(\w+)(>=|<|==)(\w+)$/);
            if (!m) throw new Error(`bad condition "${str}"`);
            const have = GIRLS.includes(m[1]) ? G.bond[m[1]] : SKILLS.includes(m[1]) ? G.skill[m[1]] : G[m[1]];
            v = m[2] === '>=' ? have >= +m[3] : m[2] === '<' ? have < +m[3] : String(have) === m[3];
        }
        return neg ? !v : v;
    });
}
