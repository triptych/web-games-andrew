// The upgrade panel's six tabs. Each tab is built once (and rebuilt when its shape changes: a new unlock, a new
// defender, a new planet) and then updated in place a few times a second, so buttons keep their focus and hover.
// Every button sends a command; main.js hands it to act() and answers with a sound or a reason.

import { UPGRADES, DRONES, RESEARCH, LEGACY, DEF_TREE, PROTOCOLS, SIGS, ROLES } from '../sim/data/upgrades.js';
import { SKILLS, BRANCHES, ABILITIES } from '../sim/data/skills.js';
import { PLANETS, ALL_BOSSES, BOSS_BY_ID } from '../sim/data/planets.js';
import { S, planetOf, sectorOf, waveScale } from '../sim/stats.js';
const waveReward = (G) => waveScale(G).reward;
import { comboMul, upCost, droneBuyCost, droneLvlCost, legacyCost, droneCount, deployedCount, defPoints, launchCores, researchCost, researchTime, activeResearch, droneUnlocked, skillOpen } from '../sim/game.js';
import { defXpNeed } from '../sim/combat.js';
import { defStats } from '../sim/units.js';
import { WAVE, UNIT, TAP } from '../config.js';
import { fmt, fmtTime, pct } from '../fmt.js';

const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
        if (k === 'class') el.className = v;
        else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
        else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid != null) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    return el;
};

export class Panels {
    constructor(body, sprites, onCmd, onNav) {
        this.body = body;
        this.sprites = sprites;
        this.onCmd = onCmd;
        this.onNav = onNav;      // (tab, { branch, focus }) → switch tab, then highlight a card
        this.focus = null;       // a card to scroll to and flash after the next build
        this.tab = 'core';
        this.key = '';
        this.ups = [];
        this.qty = 1;            // core upgrades bought 1, 10 or max at a time
        this.branch = 'kinetic';
        this.openDef = null;
    }

    icon(i) { const el = h('i', { class: 'ico' }); const u = this.sprites.iconURL(i); if (u) el.style.backgroundImage = `url(${u})`; return el; }
    sprite(id) { const u = this.sprites.spriteURL(id); return u ? h('img', { class: 'spr', src: u, alt: '' }) : h('i', { class: 'ico' }); }
    cmd(c) { return () => this.onCmd(c); }

    setTab(t) { this.tab = t; this.key = ''; this.body.scrollTop = 0; }

    /** Rebuild when the tab's shape changed, then refresh every number in place. */
    render(G) {
        const k = this.tab + '|' + this.shape(G);
        if (k !== this.key) {
            this.key = k;
            const top = this.body.scrollTop;
            this.body.textContent = '';
            this.ups = [];
            this['build_' + this.tab](G);
            this.body.scrollTop = top;
            if (this.focus) {
                const el = this.body.querySelector(`[data-id="${this.focus}"]`);
                this.focus = null;
                if (el) { el.scrollIntoView({ block: 'center' }); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }
            }
        }
        for (const u of this.ups) u(G);
    }

    shape(G) {
        switch (this.tab) {
            case 'core': return this.qty + ':' + G.planet;
            case 'skills': return this.branch + ':' + SKILLS.filter((s) => s.branch === this.branch).map((s) => +skillOpen(G, s.id)).join('') + G.planet;
            case 'units': return DRONES.map((d) => +droneUnlocked(G, d.id)).join('') + Object.keys(G.defenders).join(',') + ':' + this.openDef + Object.values(G.defenders).map((d) => +d.deployed).join('');
            case 'lab': return '';
            case 'awards': return String(Object.keys(G.protocols).length);
            case 'legacy': return '';
            case 'planet': return G.planet + ':' + G.taken + ':' + (G.legacy.L_autocast | 0) + (G.legacy.L_autobuy | 0);
            default: return '';
        }
    }

    /** What deserves a dot on each tab: something affordable. */
    dots(G) {
        const s = S(G);
        return {
            core: UPGRADES.some((u) => (G.up[u.id] | 0) < u.max && G.nanites >= upCost(G, u.id)),
            skills: G.sp > 0 && SKILLS.some((k) => G.sp >= k.cost && (G.skills[k.id] | 0) < k.max && skillOpen(G, k.id)),
            units: Object.values(G.defenders).some((d) => defPoints(d) > 0) || (droneCount(G) < s.droneCap && DRONES.some((d) => droneUnlocked(G, d.id) && G.nanites >= droneBuyCost(G, d.id))),
            lab: activeResearch(G) < s.labs && RESEARCH.some((R) => { const r = G.research[R.id]; return (r?.lvl | 0) < R.max && G.data >= researchCost(r?.lvl | 0); }),
            legacy: LEGACY.some((L) => (G.legacy[L.id] | 0) < L.max && G.cores >= legacyCost(G, L.id)),
            planet: G.taken,
        };
    }

    buyBtn(label, sub, onClick) {
        const b = h('button', { class: 'buy', onclick: onClick }, h('span', {}, label), h('small', {}, sub));
        // aria-disabled, not disabled: a disabled button gets no hover, so it could never explain itself; pressing one
        // anyway is answered with the reason
        b.set = (label2, sub2, ok, disabled = !ok, tip = '') => {
            if (b._l !== label2) { b.firstChild.textContent = label2; b._l = label2; }
            if (b._s !== sub2) { b.lastChild.textContent = sub2; b._s = sub2; }
            b.classList.toggle('ok', !!ok);
            b.setAttribute('aria-disabled', String(!!disabled));
            if (tip) b.dataset.tip = tip; else delete b.dataset.tip;
        };
        return b;
    }

    // ------------------------------------------------------------------ Core
    build_core(G) {
        const seg = h('div', { class: 'seg' }, ...[1, 10, 'max'].map((q) => h('button', { 'aria-pressed': String(this.qty === q), onclick: () => { this.qty = q; this.key = ''; } }, q === 'max' ? 'Max' : '×' + q)));
        this.body.append(h('div', { class: 'ph' }, h('span', {}, 'Tapping'), seg));
        const tapInfo = h('div', { class: 'tapinfo' });
        this.body.append(tapInfo);
        this.ups.push((G) => {
            const s = S(G);
            const per = (waveReward(G) * s.tapValue + s.tapFlat) * s.nanite;
            tapInfo.textContent = `Tap or click anywhere on the field. Each tap: +${fmt(per * comboMul(G))} nanites and zaps the nearest creature for ${fmt(s.dmg * s.tapMul * comboMul(G))}. Combo ×${comboMul(G).toFixed(2)} (max ×${(1 + s.comboMax * TAP.per).toFixed(2)})${s.autoTap ? ` · Auto-Tapper ${s.autoTap.toFixed(1)}/s` : ''}.`;
        });
        for (const U of UPGRADES.filter((u) => u.group === 'tap')) this.upCard(U);
        this.body.append(h('div', { class: 'ph', style: 'margin-top:10px' }, h('span', {}, 'Core systems')));
        const rate = h('div', { class: 'dim' });
        this.body.append(rate);
        this.ups.push((G) => { const s = S(G); rate.textContent = `Damage ${fmt(s.dmg)} · ${s.rate.toFixed(2)} shots/s · range ${s.range.toFixed(1)} · crit ${pct(s.crit)} ×${s.critMul.toFixed(2)} · integrity ${fmt(s.maxHp)} (+${fmt(s.regen)}/s)`; });
        for (const U of UPGRADES.filter((u) => u.group !== 'tap')) this.upCard(U);
    }

    upCard(U) {
        const lvl = h('em'), desc = h('div', { class: 'desc' }, U.desc);
        const b = this.buyBtn('', '', () => this.onCmd({ t: 'buy', id: U.id, n: this.qty }));
        const card = h('div', { class: 'card', 'data-up': U.id, 'data-id': U.id }, this.icon(U.icon), h('div', {}, h('div', { class: 'name' }, U.name, lvl), desc), b);
        this.body.append(card);
        this.ups.push((G) => {
            const l = G.up[U.id] | 0;
            lvl.textContent = 'Lv ' + l;
            const maxed = l >= U.max;
            card.classList.toggle('maxed', maxed);
            let n = 0, c = 0, lv = l;
            const want = this.qty === 'max' ? 500 : this.qty;
            while (n < want && lv < U.max) { const p = U.base * Math.pow(U.growth, lv); if (this.qty === 'max' && c + p > G.nanites && n > 0) break; c += p; lv++; n++; }
            b.set(fmt(c), maxed ? 'max' : (this.qty === 'max' ? `+${n}` : `×${n}`), G.nanites >= c, !(G.nanites >= c) || maxed,
                maxed ? `${U.name} is at its maximum.` : G.nanites >= c ? `${U.desc}\nBuy for ${fmt(c)} nanites.` : `${U.desc}\n${fmt(c - G.nanites)} more nanites needed. Kills, taps and the Excavator earn them.`);
        });
    }

    // ------------------------------------------------------------------ Achievements
    build_awards(G) {
        const got = Object.keys(G.protocols).length;
        this.body.append(h('div', { class: 'ph' }, h('span', {}, 'Achievements'), h('span', { class: 'sub' }, `${got} / ${PROTOCOLS.length} · +${got * 2}% damage and nanites`)));
        this.body.append(h('div', { class: 'dim' }, 'Every achievement is a lasting +2% damage and +2% nanites, kept through every launch.'));
        // earned ones first, then the nearest unearned tier of each family, then the rest
        const fam = (p) => p.stat;
        const next = new Set();
        for (const p of PROTOCOLS) if (!G.protocols[p.id] && ![...next].some((q) => fam(q) === fam(p))) next.add(p);
        const order = [...PROTOCOLS.filter((p) => next.has(p)), ...PROTOCOLS.filter((p) => G.protocols[p.id]), ...PROTOCOLS.filter((p) => !G.protocols[p.id] && !next.has(p))];
        for (const p of order) {
            const done = !!G.protocols[p.id];
            const val = h('em'), bar = h('div', { class: 'bar' }, h('div'));
            const card = h('div', { class: 'card ach' + (done ? ' on' : next.has(p) ? '' : ' locked') }, this.icon(p.icon ?? 38),
                h('div', {}, h('div', { class: 'name' }, (done ? '✓ ' : '') + p.name, val), h('div', { class: 'desc' }, p.desc)), h('span', { class: 'reward' }, '+2%'), bar);
            this.body.append(card);
            this.ups.push((G) => {
                const v = Math.min(p.v, G.life[p.stat] || 0);
                val.textContent = p.stat === 'awayS' ? `${fmtTime(v)} / ${fmtTime(p.v)}` : `${fmt(v)} / ${fmt(p.v)}`;
                bar.firstChild.style.width = pct(G.protocols[p.id] ? 1 : v / p.v);
            });
        }
    }

    // ------------------------------------------------------------------ Skills
    build_skills(G) {
        const sp = h('span', { class: 'sub' });
        const respec = h('button', { class: 'btn', style: 'min-height:32px;padding:2px 10px;font-size:12px', 'data-tip': 'Respec: every skill point comes back to spend again, for free. Skills also reset when you launch to a new planet.', onclick: this.cmd({ t: 'respec', ask: true }) }, 'Respec');
        this.body.append(h('div', { class: 'ph' }, h('span', {}, 'Skill tree'), sp, respec));
        this.ups.push((G) => { sp.textContent = `${G.sp} point${G.sp === 1 ? '' : 's'} · level ${G.level}`; });
        const row = h('div', { class: 'branches' });
        for (const B of BRANCHES) {
            const n = h('b', {});
            row.append(h('button', { 'aria-pressed': String(this.branch === B.id), style: `color:${B.colour}`, 'data-tip': `${B.name}: ${B.blurb}`, onclick: () => { this.branch = B.id; this.key = ''; } }, this.icon(B.icon), B.name));
            void n;
        }
        this.body.append(row);
        const B = BRANCHES.find((b) => b.id === this.branch);
        this.body.append(h('div', { class: 'dim' }, B.blurb));
        const nodes = SKILLS.filter((s) => s.branch === this.branch).sort((a, b) => a.tier - b.tier);
        let tier = -1;
        for (const k of nodes) {
            if (k.tier !== tier) { tier = k.tier; this.body.append(h('div', { class: 'tier' }, `TIER ${tier + 1} · ${k.cost} point${k.cost > 1 ? 's' : ''} a rank`)); }
            const ab = ABILITIES.find((a) => a.skill === k.id);
            const rank = h('em'), req = h('div', { class: 'node-req' });
            const b = this.buyBtn('', '', this.cmd({ t: 'skill', id: k.id }));
            const card = h('div', { class: 'card', 'data-id': k.id }, this.icon(ab ? ab.icon : B.icon),
                h('div', {}, h('div', { class: 'name' }, k.name, rank), h('div', { class: 'desc' }, k.desc), req), b);
            card.style.marginLeft = `${k.tier * 8}px`;
            this.body.append(card);
            this.ups.push((G) => {
                const r = G.skills[k.id] | 0, open = skillOpen(G, k.id);
                rank.textContent = `${r}/${k.max}`;
                card.classList.toggle('locked', !open);
                card.classList.toggle('maxed', r >= k.max);
                card.classList.toggle('on', r > 0);
                req.textContent = open ? '' : `needs ${nodes.find((x) => x.id === k.req)?.name || k.req}`;
                const parent = nodes.find((x) => x.id === k.req)?.name;
                b.set(`${k.cost} SP`, r ? 'rank up' : 'learn', open && G.sp >= k.cost && r < k.max, undefined,
                    r >= k.max ? `${k.name} is fully learned.` : !open ? `Learn at least one rank of ${parent} first.`
                        : G.sp < k.cost ? `Needs ${k.cost} skill point${k.cost > 1 ? 's' : ''}; you have ${G.sp}. The probe earns one each level (two every fifth): kill and tap to level up.`
                            : `${k.desc}\nCosts ${k.cost} skill point${k.cost > 1 ? 's' : ''}.`);
            });
        }
    }

    // ------------------------------------------------------------------ Units
    build_units(G) {
        const s = S(G);
        const cap = h('span', { class: 'sub', 'data-tip': 'How many drones you can have at once, of all four kinds together.' });
        this.body.append(h('div', { class: 'ph' }, h('span', {}, 'Drones'), cap));
        this.ups.push((G) => { cap.textContent = `${droneCount(G)} / ${S(G).droneCap} built`; });
        // the cap line: the two ways to raise it, each a jump to its card
        const doc = h('button', { class: 'linkbtn', onclick: () => this.onNav('skills', { branch: 'command', focus: 'm_swarm' }) }, '');
        const tmpl = h('button', { class: 'linkbtn', onclick: () => this.onNav('legacy', { focus: 'L_drone' }) }, '');
        this.body.append(h('div', { class: 'capline' }, h('span', {}, 'Raise the cap:'), doc, tmpl));
        this.ups.push((G) => {
            const r = G.skills.m_swarm | 0, l = G.legacy.L_drone | 0;
            doc.textContent = `Swarm Doctrine ${r}/5 ›`;
            tmpl.textContent = `Swarm Templates ${l}/4 ›`;
            doc.dataset.tip = r >= 5 ? 'Swarm Doctrine is maxed: +5 drones.'
                : `Skills › Command: Combat Uplink (1 point) → Fast Fabrication (2) → Swarm Doctrine (3 points a rank). Each rank: +1 drone, up to 5. Skills reset when you launch, so you learn it again on each planet.`;
            tmpl.dataset.tip = l >= 4 ? 'Swarm Templates is maxed: +4 drones, forever.'
                : G.cores || G.life.launches ? `Legacy: +1 drone on every future probe (up to 4), bought with cores.`
                    : `Legacy: +1 drone forever (up to 4), bought with cores. Cores come from launching a new seed after your first takeover (beat the Warden on wave 50).`;
        });
        for (const D of DRONES) {
            if (!droneUnlocked(G, D.id)) { this.body.append(h('div', { class: 'card locked', 'data-tip': `${D.name} unlocks once you reach wave ${D.unlock} on any planet.` }, this.sprite(D.id), h('div', {}, h('div', { class: 'name' }, D.name), h('div', { class: 'desc' }, `Unlocks at wave ${D.unlock}.`)), h('span'))); continue; }
            const info = h('em'), stat = h('div', { class: 'desc' });
            const buy = this.buyBtn('', '', this.cmd({ t: 'drone', id: D.id }));
            const lvl = this.buyBtn('', '', this.cmd({ t: 'droneLvl', id: D.id }));
            const card = h('div', { class: 'card' }, this.sprite(D.id), h('div', {}, h('div', { class: 'name' }, D.name, info), h('div', { class: 'desc' }, D.desc), stat), h('div', { style: 'display:flex;flex-direction:column;gap:4px' }, buy, lvl));
            this.body.append(card);
            this.ups.push((G) => {
                const d = G.drones[D.id] || { n: 0, lvl: 0 };
                info.textContent = `×${d.n} · Lv ${d.lvl}`;
                const full = droneCount(G) >= S(G).droneCap;
                const bc = droneBuyCost(G, D.id), lc = droneLvlCost(G, D.id);
                buy.set(fmt(bc), full ? 'cap full' : 'build', !full && G.nanites >= bc, undefined,
                    full ? `Drone cap reached (${droneCount(G)}/${S(G).droneCap}). Raise it with Swarm Doctrine (Skills › Command) or Swarm Templates (Legacy): see "Raise the cap" above.`
                        : G.nanites >= bc ? `Build another ${D.name} for ${fmt(bc)} nanites.` : `${fmt(bc - G.nanites)} more nanites needed to build a ${D.name}.`);
                lvl.set(fmt(lc), 'upgrade', d.n > 0 && G.nanites >= lc, undefined,
                    !d.n ? `Build a ${D.name} first; then this makes every one of them stronger.` : G.nanites >= lc ? `+20% damage and health for every ${D.name}.` : `${fmt(lc - G.nanites)} more nanites needed.`);
                stat.textContent = d.n ? `Each fights at ${Math.round(D.dmg * (1 + 0.2 * d.lvl) * 100)}% of the probe's damage.` : '';
            });
        }

        const slots = h('span', { class: 'sub' });
        this.body.append(h('div', { class: 'ph', style: 'margin-top:12px' }, h('span', {}, 'Assimilated'), slots));
        this.ups.push((G) => { slots.textContent = `${deployedCount(G)} / ${S(G).slots} deployed · ${Object.keys(G.defenders).length} / ${ALL_BOSSES.length} found`; });
        const owned = ALL_BOSSES.filter((b) => G.defenders[b.id]);
        if (!owned.length) this.body.append(h('div', { class: 'empty' }, 'Beat a boss (every tenth wave) to assimilate it. It becomes a defender that fights beside you, learns, and rises again when it falls.'));
        for (const b of owned) this.defCard(G, b);
        const unknown = ALL_BOSSES.filter((b) => !G.defenders[b.id]);
        if (unknown.length) {
            this.body.append(h('div', { class: 'tier' }, 'NOT YET ASSIMILATED'));
            const grid = h('div', { class: 'protos' });
            for (const b of unknown) {
                const i = h('i', { class: 'ico', 'data-tip': `Not yet assimilated. Beat it on ${PLANETS[b.planet].name}, ${b.warden ? 'as the Warden on wave 50' : 'on a boss wave (every tenth)'}, and it fights for you.` });
                const u = this.sprites.spriteURL(b.id);
                if (u) { i.style.backgroundImage = `url(${u})`; i.style.filter = 'brightness(0) opacity(0.5)'; }
                grid.append(i);
            }
            this.body.append(grid);
        }
        void s;
    }

    defCard(G, b) {
        const d = G.defenders[b.id];
        const open = this.openDef === b.id;
        const lvl = h('em'), state = h('div', { class: 'desc' });
        const dep = this.buyBtn('', '', () => this.onCmd({ t: 'deploy', id: b.id }));
        const xp = h('div', { class: 'bar' }, h('div'));
        const head = h('div', { style: 'cursor:pointer', onclick: () => { this.openDef = open ? null : b.id; this.key = ''; } },
            h('div', { class: 'name' }, b.name, lvl), h('div', { class: 'desc' }, `${PLANETS[b.planet].name} · ${b.role} · ${b.ability}`), state);
        const card = h('div', { class: 'card' }, this.sprite(b.id), head, dep, xp);
        if (open) {
            const mini = h('div', { class: 'mini' });
            for (const N of DEF_TREE) {
                const btn = h('button', { onclick: this.cmd({ t: 'deftree', id: b.id, node: N.id }), 'data-tip': `${N.name}: ${N.desc}. One point per defender level.` }, h('b', {}, ''), N.name);
                mini.append(btn);
                this.ups.push((G) => {
                    const r = G.defenders[b.id].tree[N.id] | 0;
                    btn.firstChild.textContent = `${r}/${N.max}`;
                    btn.setAttribute('aria-disabled', String(r >= N.max || defPoints(G.defenders[b.id]) <= 0 || !!(N.need && G.defenders[b.id].lvl < N.need)));
                });
            }
            const stats = h('div', { class: 'desc', style: 'grid-column:1/4' });
            this.ups.push((G) => { const st = defStats(G, b.id); stats.textContent = `Damage ${fmt(st.dmg)} · health ${fmt(st.hp)} · ${SIGS[b.sig].name} every ${st.sigCd.toFixed(1)} s · ${defPoints(G.defenders[b.id])} point(s) to spend`; });
            card.append(stats, mini);
        }
        this.body.append(card);
        this.ups.push((G) => {
            const d2 = G.defenders[b.id];
            const s = S(G);
            lvl.textContent = `Lv ${d2.lvl}${d2.lvl >= s.lvlCap ? ' (cap)' : ''}${defPoints(d2) > 0 ? ' ●' : ''}`;
            const u = G.units.find((x) => x.kind === 'def' && x.ref === b.id);
            state.textContent = !d2.deployed ? 'Resting.' : u?.down > 0 ? `Rebuilding… ${Math.ceil(u.down)} s` : u?.hacked > 0 ? 'Hacked!' : 'On the field. Tap the name for its tree.';
            const full = !d2.deployed && deployedCount(G) >= s.slots;
            dep.set(d2.deployed ? 'Recall' : 'Deploy', full ? 'slots full' : '', !full, full,
                full ? `Every deploy slot is in use (${s.slots}). Recall another defender first, or raise the slots with Expanded Uplink (Skills › Command) or Defender Uplink (Legacy).`
                    : d2.deployed ? 'Send it back to rest (it keeps its levels).' : 'Put it on the field. It learns from every kill while deployed.');
            xp.firstChild.style.width = pct(d2.lvl >= s.lvlCap ? 1 : d2.xp / defXpNeed(d2.lvl));
        });
        void d; void ROLES; void UNIT;
    }

    // ------------------------------------------------------------------ Lab
    build_lab(G) {
        const head = h('span', { class: 'sub' });
        this.body.append(h('div', { class: 'ph' }, h('span', {}, 'Research'), head));
        this.body.append(h('div', { class: 'dim' }, 'Data buys research. Projects take real time and keep running while you are away. Research is never lost.'));
        this.ups.push((G) => { head.textContent = `${activeResearch(G)} / ${S(G).labs} labs busy`; });
        for (const R of RESEARCH) {
            const lvl = h('em'), bar = h('div', { class: 'bar data' }, h('div'));
            const b = this.buyBtn('', '', this.cmd({ t: 'research', id: R.id }));
            const card = h('div', { class: 'card' }, this.icon(R.icon), h('div', {}, h('div', { class: 'name' }, R.name, lvl), h('div', { class: 'desc' }, R.desc)), b, bar);
            this.body.append(card);
            this.ups.push((G) => {
                const r = G.research[R.id] || { lvl: 0, t: 0 };
                lvl.textContent = `${r.lvl}/${R.max}`;
                card.classList.toggle('maxed', r.lvl >= R.max);
                const total = researchTime(r.lvl);
                if (r.t > 0) { b.set(fmtTime(r.t), 'running', false, true); bar.firstChild.style.width = pct(1 - r.t / total); }
                else { b.set(fmt(researchCost(r.lvl)) + ' ◆', fmtTime(total), G.data >= researchCost(r.lvl) && activeResearch(G) < S(G).labs && r.lvl < R.max); bar.firstChild.style.width = '0%'; }
            });
        }
    }

    // ------------------------------------------------------------------ Legacy
    build_legacy(G) {
        const head = h('span', { class: 'sub' });
        this.body.append(h('div', { class: 'ph' }, h('span', {}, 'Legacy'), head));
        this.body.append(h('div', { class: 'dim' }, 'Cores come from launching a new seed after a takeover. What you buy here, every future probe inherits.'));
        this.ups.push((G) => { head.textContent = `${fmt(G.cores)} core${G.cores === 1 ? '' : 's'}`; });
        for (const L of LEGACY) {
            const lvl = h('em');
            const b = this.buyBtn('', '', this.cmd({ t: 'legacy', id: L.id }));
            const card = h('div', { class: 'card', 'data-id': L.id }, this.icon(L.icon), h('div', {}, h('div', { class: 'name' }, L.name, lvl), h('div', { class: 'desc' }, L.desc)), b);
            this.body.append(card);
            this.ups.push((G) => {
                const l = G.legacy[L.id] | 0;
                lvl.textContent = L.max < 1e6 ? `${l}/${L.max}` : `Lv ${l}`;
                card.classList.toggle('maxed', l >= L.max);
                const lc = legacyCost(G, L.id);
                b.set(`${lc} ●`, l ? 'more' : 'buy', l < L.max && G.cores >= lc, undefined,
                    l >= L.max ? `${L.name} is at its maximum.` : G.cores >= lc ? `${L.desc} Kept forever.`
                        : `${lc - G.cores} more core${lc - G.cores === 1 ? '' : 's'} needed. Cores come from launching a new seed after a takeover (World tab).`);
            });
        }
    }

    // ------------------------------------------------------------------ World
    build_planet(G) {
        const P = planetOf(G), sec = sectorOf(G);
        this.body.append(h('div', { class: 'ph' }, h('span', {}, `${P.name}${sec ? ' · sector ' + (sec + 1) : ''}`), h('span', { class: 'sub' }, P.biome)));
        this.body.append(h('div', { class: 'desc', style: 'margin-bottom:4px' }, P.blurb));
        this.body.append(h('div', { class: 'desc', style: 'color:#ffd34d;margin-bottom:8px' }, '⚠ ' + P.challenge));
        const prog = h('div', { class: 'bar' }, h('div'));
        const progText = h('div', { class: 'dim' });
        const launch = h('button', { class: 'btn primary', style: 'width:100%;margin:8px 0', onclick: this.cmd({ t: 'launch', ask: true }) }, '');
        this.body.append(h('div', { class: 'card', style: 'grid-template-columns:1fr' }, progText, prog), launch);
        prog.style.gridColumn = '1 / 2';
        this.ups.push((G) => {
            const m = Math.min(1, (G.maxWave - 1) / (WAVE.takeover - 1));
            prog.firstChild.style.width = pct(G.taken ? 1 : m);
            progText.textContent = G.taken ? `Takeover complete. Furthest wave: ${G.maxWave}. Each wave past ${WAVE.takeover} adds to the launch.` : `Takeover: reach and beat the Warden on wave ${WAVE.takeover}. Furthest wave ${G.maxWave}.`;
            launch.disabled = !G.taken;
            launch.textContent = G.taken ? `🚀 Launch a baby probe · +${launchCores(G)} cores` : '🔒 Launch after the takeover';
        });
        const grid = h('div', { class: 'planets' });
        PLANETS.forEach((Q, i) => {
            const cyc = G.planet % PLANETS.length;
            const done = sec > 0 || i < cyc || (i === cyc && G.taken);
            grid.append(h('div', { class: i === cyc ? 'cur' : done ? 'done' : 'lock', 'data-tip': `${Q.name} (${Q.biome}): ${Q.blurb}\n${Q.challenge}` }, `${done ? '✓ ' : ''}${Q.name}`, h('br'), Q.biome));
        });
        this.body.append(h('div', { class: 'tier' }, 'THE SIX WORLDS'), grid);

        const tog = (label, key, owned) => {
            if (!owned) return;
            const inp = h('input', { type: 'checkbox', onchange: () => this.onCmd({ t: 'toggle', key }) });
            this.body.append(h('label', { class: 'toggle' }, label, inp));
            this.ups.push((G) => { inp.checked = key === 'advance' ? G.advance : G.auto[key]; });
        };
        this.body.append(h('div', { class: 'tier' }, 'AUTOMATION'));
        tog('Advance to the next wave', 'advance', true);
        tog('Autonomic Protocols (auto-cast)', 'cast', G.legacy.L_autocast);
        tog('Self-Assembly (auto-buy core)', 'buy', G.legacy.L_autobuy);

        const st = h('div', { class: 'stat-grid' });
        this.body.append(h('div', { class: 'tier' }, 'RECORDS'), st);
        this.ups.push((G) => {
            const L = G.life;
            const rows = [['Taps and clicks', fmt(L.clicks || 0)], ['Nanites from taps', fmt(L.tapNanites || 0)], ['Best combo', L.maxCombo || 0], ['Enemies destroyed', fmt(L.kills)], ['Bosses beaten', fmt(L.bosses)], ['Takeovers', L.takeovers], ['Seeds launched', L.launches],
                ['Best wave', L.bestWave], ['Comets caught', L.comets], ['Abilities used', fmt(L.casts)], ['Research finished', L.research],
                ['Time played', fmtTime(L.playS)], ['Time away (paid)', fmtTime(L.awayS)], ['Nanites / s lately', fmt(G.rate.n)]];
            const sig = rows.map((r) => r[1]).join('|');
            if (st._sig === sig) return;
            st._sig = sig;
            st.textContent = '';
            for (const [a, b] of rows) st.append(h('span', {}, a), h('span', {}, String(b)));
        });
    }
}

export { BOSS_BY_ID };
