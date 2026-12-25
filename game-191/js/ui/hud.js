// The heads-up display. Writes to the page only when a value has changed.
import { $, toast, fmtNum } from '../../../lib/core/dom.js';
import { WEAPONS, WARHEADS } from '../sim/data/weapons.js';
import { ITEMS, POWERUPS } from '../sim/data/items.js';
import { PEOPLE, BARKS, JOB_LINES } from '../sim/data/story.js';
import { ENEMIES } from '../sim/data/enemies.js';
import { gunStats, storyQuests } from '../sim/game.js';
import { SECTORS } from '../config.js';
import { drawMap, KEYCOL } from './map.js';

const SHEET = { guns: [4, 3], perks: [4, 4], perks2: [4, 4], extras: [4, 2], upgrades: [4, 4], codex: [3, 3], items1: [4, 4], items2: [4, 4] };
/** A picture out of an atlas. */
export function ic(sheet, i) { if (sheet === 'items') { sheet = i > 15 ? 'items2' : 'items1'; i %= 16; } else if (sheet === 'perks' && i > 15) { sheet = 'perks2'; i -= 16; } const [c, r] = SHEET[sheet]; return `<i class="ic" style="background-image:url(art/${sheet}.webp);background-size:${c * 100}% ${r * 100}%;background-position:${(i % c) / (c - 1) * 100}% ${Math.floor(i / c) / (r - 1) * 100}%"></i>`; }
export const GUN_I = { autocannon: 0, scattergun: 1, flamer: 2, pulse: 3, arc: 4, rail: 5, he: 6, swarm: 7, cryo: 8, breach: 9 };
export const gunIc = (id) => (id === 'riveter' ? ic('extras', 0) : id === 'saw' ? ic('extras', 1) : ic('guns', GUN_I[id]));
const JOB = { purge: ['Burn the hive hearts', 'They show on the map as soon as you see the room'], power: ['Restart the generators', 'Hold E beside one. Noise brings company'], rescue: ['Open the cold lockers', 'Someone is alive in each'], data: ['Pull the archive drives', 'Hold E beside one. It sets off the alarm'], boss: ['Kill what sits on the lift', 'Find the lift shaft'],
    hunt: ['Hunt the alphas', 'They are on the map. Hurt one badly and it runs for the vents'], hold: ['Bring the lift up to pressure', 'Start the pump by the lift, then stay close to it'], haul: ['Haul fuel cells to the lift', 'The lift is on your map. Clear the way before you lift one: she walks slower'] };

export class Hud {
    constructor(ui) { this.ui = ui; this.c = {}; this.mini = $('mini').getContext('2d'); this.miniT = 0; this.radioQ = []; this.radioT = 0; this.barkT = {}; this.tipT = 0; }
    set(id, v, html) { if (this.c[id] === v) return false; this.c[id] = v; const e = $(id); if (html) e.innerHTML = v; else e.textContent = v; return true; }
    bar(id, k) { k = Math.max(0, Math.min(1, k)); const v = Math.round(k * 250); if (this.c[id] !== v) { this.c[id] = v; $(id).style.transform = `scaleX(${v / 250})`; } }
    cls(id, name, on) { const k = `${id}.${name}`; if (this.c[k] !== on) { this.c[k] = on; $(id).classList.toggle(name, on); } }
    show(id, on) { const k = `${id}#`; if (this.c[k] !== on) { this.c[k] = on; $(id).hidden = !on; return true; } return false; }

    update(G, dt, time, dev) {
        const { m, S, R, L } = G, deck = G.L.deck > 0;
        this.set('h-where', deck ? `Deck ${L.deck} · ${L.deck > 12 ? 'The Under-decks' : SECTORS[L.sector].name}` : 'Topside');
        this.set('h-purse', `<span class="s" title="Scrip">¢${fmtNum(R.scrip)}</span><span class="c" title="Cores">◆${G.P.cores}</span>${R.streak ? `<span class="st" title="Decks cleared in a row">×${(1 + 0.15 * Math.min(4, R.streak)).toFixed(2)}</span>` : ''}`, 1);
        // the job
        let g = '';
        if (deck) {
            const O = L.objective, [a, b] = JOB[O.kind] || JOB.boss;
            const B = O.kind === 'hold' && L.objs.find((o) => o.k === 'beacon' && o.on && !o.used);
            const boss = G.bossId && G.foes.find((f) => f.id === G.bossId);
            g = boss ? `<b>Kill what sits on the lift</b><small>${boss.shell > 0 ? 'It has closed up. Nothing hurts it: keep moving' : 'The doors open when it is dead'}</small>` : B ? `<b>Hold the lift: ${Math.ceil(B.T - B.t)} s</b><small>It only counts while Dolly is by the pump</small>` : m.carry ? `<b>Take the cell to the lift</b><small>Dashes cost double. ${dev === 'touch' ? 'Use' : dev === 'pad' ? 'X' : 'E'} puts it down</small>` : G.live ? '<b>The lift is live</b><small>Take it, or look round for more salvage</small>' : `<b>${a}${O.n > 1 ? ` ${Math.min(O.done, O.n)}/${O.n}` : ''}</b><small>${b.replace('Hold E beside', dev === 'touch' ? 'Hold Use beside' : dev === 'pad' ? 'Hold X beside' : 'Hold E beside')}</small>`;
            const near = this.closest(G); if (near && !G.bossId) g += `<div class="side"><i style="width:${Math.min(100, near.p / near.n * 100)}%"></i><span>${near.name} ${fmtNum(Math.min(near.p, near.n))}/${fmtNum(near.n)}</span></div>`;
            const keys = Object.keys(R.keys || {}); if (keys.length) g += `<div class="keys">${keys.map((k) => `<i style="background:${KEYCOL[k]}"></i>`).join('')}</div>`;
        } else { const q = storyQuests(G.P).filter((s) => s.on && s.p >= s.q.n).length + G.P.contracts.filter((c) => c.p >= c.n).length, c = this.closest(G); g = q ? `<b>${q} finished job${q > 1 ? 's' : ''} to hand in</b>` : c ? `<b>${c.who ? `${PEOPLE[c.who].name}: ` : ''}${c.name}</b><small>${c.text} ${fmtNum(c.p)} of ${fmtNum(c.n)}</small>` : '<b>Take the lift when you are ready</b>'; }
        this.set('h-goal', g, 1);
        this.bar('m-hull', m.hull / S.hull); this.set('t-hull', `${Math.ceil(m.hull)}/${S.hull}`); this.cls('t-hull', 'x', false); const low = m.hull < S.hull * 0.3; if (this.c.lowh !== low) { this.c.lowh = low; $('m-hull').closest('.meter').classList.toggle('low', low); }
        this.bar('m-shield', S.shield ? m.shield / S.shield : 0); this.set('t-shield', `${Math.ceil(m.shield)}/${S.shield}`); this.bar('m-bat', m.bat / Math.max(S.bat, m.bat)); this.set('t-bat', `${Math.floor(m.bat)}/${S.bat}`);
        for (const i of [0, 1]) { const q = R.guns[i]; if (this.set(`h-gun${i}`, q ? gunIc(q.id) + `<em>${q.sig ? '★' : ''}${q.dmg + q.rate + q.eff || ''}</em>` : '', 1)) $(`h-gun${i}`).setAttribute('aria-label', q ? WEAPONS[q.id].name : 'Empty mount'); this.show(`h-gun${i}`, !!q); this.cls(`h-gun${i}`, 'on', i === R.gi); }
        const gs = gunStats(G, R.guns[R.gi]), bat = gs.use === 'bat'; this.set('h-ammo', `<b>${bat ? Math.floor(m.bat) : Math.floor(m.ammo)}</b><span>${bat ? 'battery' : 'ammo'}</span>`, 1); this.cls('h-ammo', 'low', bat ? m.bat < 20 : m.ammo < 50); this.set('h-rk', `<b>${m.rk}</b><span>${WARHEADS[R.wh].name.split(' ')[0]} rkts</span>`, 1); this.cls('h-rk', 'low', m.rk < 1);
        let h = ''; for (let i = 0; i < 4; i++) { const id = R.hold[i]; if (id) h += `<button class="slot" data-quick="${i}" aria-label="Use ${ITEMS[id].name}" title="${ITEMS[id].name}: ${ITEMS[id].use}"><em>${i + 1}</em>${ic('items', ITEMS[id].icon)}</button>`; } h += `<button class="slot more" data-quick="hold" aria-label="Open the hold">${R.hold.length}/${S.hold}</button>`; this.set('h-hold', h, 1);
        const bf = Object.entries(m.pow).map(([k, t]) => [POWERUPS[k].name, t, '#' + POWERUPS[k].color.toString(16).padStart(6, '0')]).concat(['coil', 'watch', 'whisky'].filter((k) => m.buff[k] > 0).map((k) => [ITEMS[k].name, m.buff[k], '#ffd9a0'])).concat(m.plush ? [['Otter aboard', 0, '#ffb8d8']] : []); this.set('h-buffs', bf.map(([n, t, c]) => `<span style="color:${c}">${n}${t ? ' ' + Math.ceil(t) : ''}</span>`).join(''), 1);
        const b = G.bossId && G.foes.find((f) => f.id === G.bossId); if (this.show('h-boss', !!b)) document.body.classList.toggle('boss', !!b); if (b) { this.set('h-boss-name', ENEMIES[b.k].name + (b.shell > 0 ? ' <small>closed up</small>' : ''), 1); this.cls('h-boss', 'shut', b.shell > 0); if (this.set('h-boss-gates', (ENEMIES[b.k].gates || []).map((q) => `<i style="left:${q * 100}%"></i>`).join(''), 1)) void 0; this.bar('h-boss-bar', b.hp / b.max); }
        if ((this.miniT -= dt) <= 0) { this.miniT = 0.1; const c = this.mini, k = deck ? 180 / 62 : 180 / 36; c.clearRect(0, 0, 180, 180); drawMap(c, G, { x: 0, y: 0, w: 180, h: 180, scale: k, cx: deck ? m.x : 17, cy: deck ? m.y : 12, time }); }
        // the radio
        if (this.hush > 0) this.hush -= dt;
        if (this.radioT > 0 && (this.radioT -= dt) <= 0) $('radio').hidden = true; if (this.radioT <= 0 && this.radioQ.length && !(this.hush > 0)) { const [who, text] = this.radioQ.shift(); $('radio-face').src = `art/por-${who}.webp`; $('radio-name').textContent = PEOPLE[who].name + ':'; $('radio-text').textContent = text; $('radio').hidden = false; this.radioT = 2.6 + text.length * 0.045; }
        if (this.tipT > 0 && (this.tipT -= dt) <= 0) $('tip').hidden = true;
    }
    say(who, text, now) { if (now) { this.radioQ.length = 0; this.radioT = 0.001; } if (this.radioQ.length < 2) this.radioQ.push([who, text]); }
    bark(id, G) { if (!this.ui.settings.barks) return; const t = performance.now(), lines = BARKS[id]; if (!lines || t - (this.barkT[id] || -1e9) < 45000) return; this.barkT[id] = t; this.say('dolly', lines[Math.floor(t) % lines.length]); void G; }
    banner(small, big, sub = '') { const b = $('banner'); b.hidden = true; void b.offsetWidth; b.children[0].textContent = small; b.children[1].textContent = big; b.children[2].textContent = sub; b.hidden = false; this.hush = innerWidth < 760 || innerHeight < 480 ? 3 : 0.4; document.body.classList.toggle('titled', innerWidth < 760); clearTimeout(this.bt); this.bt = setTimeout(() => { b.hidden = true; document.body.classList.remove('titled'); }, 2600); }
    /** The favour or contract nearest to done: the one worth keeping in sight. */
    closest(G) { return [...storyQuests(G.P).filter((s) => s.on && s.p < s.q.n).map((s) => ({ ...s.q, p: s.p, who: s.who })), ...G.P.contracts.filter((c) => c.p < c.n)].sort((a, b) => b.p / b.n - a.p / a.n)[0] || null; }
    tip(html, t = 6) { $('tip').innerHTML = html; $('tip').hidden = false; this.tipT = t; }
    clear() { this.radioQ.length = 0; this.radioT = 0; $('radio').hidden = true; $('tip').hidden = true; this.tipT = 0; $('banner').hidden = true; }
    toast(text, cls = '') { toast('toasts', text, { cls, max: 4, ms: 3300 }); }

    onEvents(G, ev) {
        for (const e of ev) switch (e.type) {
            case 'deck': this.clear(); this.banner(e.deck > 12 ? 'The Under-decks' : SECTORS[e.sector].name, `Deck ${e.deck}`, (JOB[G.L.objective.kind] || JOB.boss)[0]); this.say(e.line[0], e.line[1]); { const q = JOB_LINES[G.L.objective.kind]; if (q) this.say(...q); } break;
            case 'bark': this.bark(e.id, G); break; case 'lowbat': this.bark('lowbat', G); this.toast('Battery low', 'bad'); break; case 'norocket': this.toast('No rockets left', 'bad'); break;
            case 'nestdead': this.bark('nest', G); if (e.job) this.toast(`Hive heart burned: ${Math.min(G.L.objective.done, G.L.objective.n)} of ${G.L.objective.n}`, 'good'); break;
            case 'boss': this.banner(e.title, e.name); break; case 'bossdead': this.banner('Dead at last', e.name); break;
            case 'cleared': this.banner(`Deck ${e.deck}`, 'Lift is live', 'Go on down, or look round for salvage first'); break;
            case 'locked': this.toast(`Locked. Needs the ${e.name} keycard`, 'bad'); break; case 'unlock': this.toast('Unlocked', 'good'); break; case 'key': this.toast(`Found the ${e.name} keycard`, 'good'); break;
            case 'pickup': if (e.k === 'item') this.toast(`${ITEMS[e.id].name}: ${ITEMS[e.id].use}`); else if (e.k === 'power') this.toast(`${POWERUPS[e.id].name}: ${POWERUPS[e.id].desc}`, 'good'); else if (e.k === 'core') this.toast('+1 core. Rivet will want that', 'core'); break;
            case 'alphadead': this.toast(`Alpha down: ${Math.min(G.L.objective.done, G.L.objective.n)} of ${G.L.objective.n}`, 'good'); break; case 'burrow': this.toast('The alpha ran for the vents. It is on the map', 'bad'); break; case 'holdon': this.banner('Stay close', 'Pressure rising', 'They can hear it'); break; case 'held': this.toast('The lift has pressure', 'good'); break; case 'loaded': this.toast(`Fuel cell loaded: ${G.L.objective.done} of ${G.L.objective.n}`, 'good'); break;
            case 'gun': this.toast(`${WEAPONS[e.id].name} fitted`, 'good'); break; case 'swept': this.toast('Every room seen: +1 core at the lift', 'core'); break;
            case 'ambush': this.banner('The doors have locked', 'It was bait'); break; case 'ambushover': this.toast('That was all of them. Doors open', 'good'); break; case 'seal': break;
            case 'rescued': this.toast(`Survivor out: ${G.L.objective.done} of ${G.L.objective.n}`, 'good'); break; case 'archive': this.toast(`Archive drive pulled: ${G.L.objective.done} of ${G.L.objective.n}`, 'good'); break; case 'gen': if (e.on) this.toast(`Generator running: ${G.L.objective.done} of ${G.L.objective.n}`, 'good'); break;
            case 'log': this.say('dolly', `${e.who}: “${e.text}”`, true); this.radioT = 0.001; if (e.first) this.toast('New log: +1 core', 'core'); break;
            case 'codex': this.toast(`New in the codex: ${ENEMIES[e.k].name}`); break; case 'mapped': this.toast('Deck mapped', 'good'); break; case 'say': this.say('dolly', e.text, true); break;
            case 'ach': this.toast(`Achievement: ${e.name}. +${e.cores} cores`, 'core'); break; case 'questready': this.toast(`Job done: ${e.name}. Hand it in Topside`, 'good'); break;
            case 'upgraded': if (e.later) this.toast('Ready for the next Dolly', 'core'); break;
            case 'saved': this.toast(e.by === 'plush' ? 'The otter took the hit' : 'Black Box: Dolly restarts', 'good'); break; case 'use': this.toast(`Used ${ITEMS[e.id].name}`); break;
        }
    }
}
