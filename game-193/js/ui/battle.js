// The hand under the stage: whose turn, the Flow wheel, Qi, the strokes as cards, and what each would do before you commit.
import { $, $$, esc, txt, ic, num, por, toast, openSheet } from './core.js';
import { EL, WHEEL, feeds, overcomeBy, CHARACTERS } from '../sim/data/elements.js';
import { SKILLS, STATUS } from '../sim/data/skills.js';
import { FOES, TRAITS, PLEAS } from '../sim/data/foes.js';
import { TEAS } from '../sim/data/base.js';
import { RULES } from '../sim/data/regions.js';
import { LESSON, TIPS } from '../sim/data/story.js';
import * as B_ from '../sim/battle.js';
import { kitOf } from '../sim/stats.js';
import { battleMove } from '../sim/bot.js';

const st_ = (n) => innerWidth < 560 ? n.replace(/^The /, '').split(' ')[0].replace(/^Yamata.*/, 'Orochi') : n;
const thin = () => innerWidth < 560, slim = () => thin() || innerHeight < 460;          // a phone held upright: tags become pictures and numbers
const stIcon = { fray: 'wave', weak: 'willow', curse: 'thorn', burn: 'flame', blank: 'page', might: 'fist', focus: 'halo', regen: 'herb', taunt: 'helmet' };
const stName = (k) => STATUS[k]?.name || k;
export class BattleUI {
    constructor(app) { this.app = app; this.who = null; this.sel = null; this.aim = null; this.auto = false; this.hover = null; this.say = null; this.tip = null; this.flow = { last: null, n: 0 }; }
    get G() { return this.app.G; } get B() { return this.app.G?.B; } get stage() { return this.app.stage; }
    /** They may play by themselves only on roads you have already come to the end of, and never against a lord or your shadow. */
    canAuto() { const G = this.G, B = this.B; return !!B && !['boss', 'trial', 'prologue'].includes(B.kind) && !G.J?.quest && (!G.J || G.J.region === 0 || (G.J.road === 'near' ? !!G.regions[G.J.region]?.near : !!G.regions[G.J.region]?.done)); }
    begin() { this.look = null; this.was = false; this.flow = { last: null, n: 0 }; $('#banner').innerHTML = ''; this.tip = null; this.wings(); if (!this.canAuto()) this.auto = false; this.who = null; this.sel = null; this.aim = null; this.built = ''; this.hand(); }
    ready() { return this.B?.phase === 'party' && !this.stage.busy; }
    skill(id, u) { return id === 'basic' ? B_.BASIC(u) : SKILLS[id]; }
    get step() { const B = this.B; return B && B.lesson !== null && B.lesson !== undefined ? LESSON[B.lesson] || null : null; }
    actor() { const a = B_.allies(this.B).filter((u) => !u.acted); if (this.step) return a.find((u) => u.uid === this.step.u) || a[0] || null; return a.find((u) => u.uid === this.who) || a[0] || null; }

    // ------------------------------------------------------------------ the figures: names, HP, strings, tags
    layout() {
        const st = this.stage, box = $('#units'); if (!this.B) { box.innerHTML = ''; return; }
        const ids = st.order.join(); if (ids !== this.built) { this.built = ids; box.innerHTML = st.order.map((id) => `<button class="unit ${st.vm[id].side === 'p' ? 'ally' : 'foe'}" data-uid="${id}" tabindex="-1"></button>`).join(''); }
        for (const id of st.order) { const v = st.vm[id], el = $(`[data-uid="${id}"]`, box), h = v.home?.h || 100, w = Math.min(h * v.pup.art.w / v.pup.art.h, h * 1.1); el.style.left = v.home.x + 'px'; el.style.top = v.home.y - h + 'px'; el.style.width = Math.max(70, w) + 'px'; el.style.height = h + 'px'; el.style.setProperty('--pw', Math.min(180, Math.max(44, Math.min(...st.order.filter((o) => o !== id && st.vm[o].side === v.side && !st.vm[o].out && st.vm[o].home).map((o) => Math.abs(st.vm[o].home.x - v.home.x)), 2 * (st.W - v.home.x) + 6, 2 * v.home.x + 6, 186) - 6)) + 'px'); el.style.zIndex = Math.round(v.home.y); this.unit(id); }
    }
    unit(id) {
        const v = this.stage.vm[id], el = $(`#units [data-uid="${id}"]`); if (!v || !el) return;
        el.hidden = !!v.out; if (v.out) return;
        const ready = this.ready(), u = B_.unit(this.B, id), foe = v.side === 'e', act = ready && this.actor();
        const pct = v.hp / v.maxhp * 100, rel = foe && u && v.alive ? B_.releaseAt(this.B, u) : 0;
        const sts = Object.keys(v.st).map((k) => `<span class="${STATUS[k]?.bad ? '' : 'good'}">${stName(k)}</span>`).join('') + (v.shield > 0 ? `<span class="shd">${slim() ? '⛨' : 'Shield '}${num(v.shield)}</span>` : '');
        const marks = slim() ? Object.keys(v.st).map((k) => `<span class="si ${STATUS[k]?.bad ? '' : 'good'}" title="${stName(k)}" aria-label="${stName(k)}">${ic(stIcon[k] || 'ink')}</span>`).join('') + (v.shield > 0 ? `<span class="shd">⛨${num(v.shield)}</span>` : '') : sts;
        let intent = '';
        if (foe && ready && v.alive && u) intent = u.collapsed === 1 ? `<span>${slim() ? 'Down' : 'Down: misses its turn'}</span>` : u.gone ? '<span>Out of reach</span>' : u.intents.map((it) => this.tag(u, it)).join('');
        let pv = ''; const s = this.sel && act ? this.skill(this.sel, act) : null;
        if (s || this.sel === 'release') pv = this.preview(act, s, u);
        const can = ready && act && this.valid(act).includes(id);
        const over = 78 - (v.home.y - v.home.h); el.style.setProperty('--it', Math.max(0, over) + 'px');
        el.className = `unit ${foe && over > 0 && u?.boss ? 'tall ' : ''}${foe ? 'foe' : 'ally'} ${can ? 'hit' : u?.alive && this.ready() ? 'ask' : ''} ${can && this.aim === id ? 'aim' : ''} ${!foe && act?.uid === id ? 'turn' : ''} ${!foe && u?.acted && this.B.phase === 'party' ? 'done' : ''}`;
        el.setAttribute('aria-label', `${v.name}, ${v.hp} of ${v.maxhp} HP${foe ? ', ' + EL[v.el].name + ', ' + v.strings + ' strings' : ''}`);
        const beat = foe && v.el !== 'ink' ? overcomeBy(v.el) : null, plea = foe && ready && u && B_.listens(this.B, u) && !B_.pleaMet(this.B, u) ? PLEAS[u.ref][1] : '';
        if (plea && slim()) intent = intent.replace('</span>', '<i class="want" title="it would listen"></i></span>'); else if (plea) intent += `<span class="plea">Wants: ${esc(plea)}</span>`;
        const strs = foe && v.alive ? `<span title="strings">${v.down ? 'down' : '𝄁'.repeat(0) + v.strings + ' string' + (v.strings === 1 ? '' : 's')}</span>` : '';
        el.innerHTML = v.alive || v.hp > 0 ? `${intent ? `<div class="intent">${intent}</div>` : ''}${pv}<div class="plate"><b>${foe && !thin() ? `<span class="glyph" style="color:${v.el === 'ink' ? '#fff' : ({ wood: '#8fd0ab', fire: '#ff9a80', earth: '#f0c56d', metal: '#dcd6c8', water: '#9dbbf2' })[v.el]}">${EL[v.el].glyph}</span> ` : ''}${esc(st_(v.name))}${beat && slim() && !thin() ? ` <span class="glyph mini el-${beat}" title="weak to ${EL[beat].name}">${EL[beat].glyph}</span>` : ''}</b><div class="hp"><i style="width:${pct}%"></i><u style="width:${Math.min(100, v.shield / v.maxhp * 100)}%"></u>${rel ? `<s style="left:${rel * 100}%"></s>` : ''}</div><span class="hpn">${num(Math.ceil(v.hp))}${foe ? (slim() ? `<i class="ticks" aria-label="${v.strings} strings">${'<u></u>'.repeat(Math.max(0, Math.min(8, v.strings)))}</i>` : ` · ${strs}`) : `<span class="mx"> / ${num(v.maxhp)}</span>`}</span>${beat && !slim() ? `<span class="beat">weak to <b class="glyph el-${beat}">${EL[beat].glyph}</b> ${EL[beat].name}</span>` : ''}${foe && thin() ? `<div class="pair"><span class="glyph">${EL[v.el].glyph}</span>${beat ? `<i>◂</i><span class="glyph el-${beat} on" title="weak to ${EL[beat].name}">${EL[beat].glyph}</span>` : ''}</div>` : ''}${marks ? `<div class="sts">${marks}</div>` : ''}</div>` : '';
        const pl = $('.plate', el); if (pl) { const q = pl.getBoundingClientRect(), low = q.bottom - ($('#stage').getBoundingClientRect().bottom - 2); if (low > 0) pl.style.translate = `0 ${-low}px`; }          // whole, however low the figure stands
    }
    tag(u, it) {
        const up = it.getup ? 'Gets up: ' : '', B = this.B, d = B_.intentDamage(B, u, it), t = it.target && B_.unit(B, it.target), who = it.k === 'all' || it.all ? 'all' : t ? (slim() ? `<img class="tf" src="${t.ref === 'hero' ? this.app.heroPor() : por(t.ref)}" alt="${esc(t.name.split(' ')[0])}">` : esc(t.name.split(' ')[0])) : '', sti = it.st ? (slim() && stIcon[it.st] ? ic(stIcon[it.st]) : ` <i>${stName(it.st)}</i>`) : '';
        if (it.k === 'charge') return `<span class="bad">${slim() ? 'Gathering' : 'Gathering: ' + esc(it.name)}</span>`;
        if (d) return `<span class="${it.k === 'unleash' || d > (t?.hp || 1e9) * 0.4 ? 'bad' : ''}">${slim() ? (up ? '↑' : '') : up}<b>${num(d)}</b>${slim() ? ' ' : ' → '}${who}${sti}</span>`;
        return `<span>${({ smudge: 'Smudge Flow', heal: 'Mend itself', shield: 'Shield', curse: slim() && stIcon[it.st] ? ic(stIcon[it.st]) + ' ' + who : stName(it.st) + ' → ' + who, summon: 'Call for help', blank: 'Blank → ' + who, buff: 'Grow bold' })[it.k] || esc(it.name)}</span>`;
    }
    /** What the chosen stroke would do to this figure. */
    preview(a, s, u) {
        if (!a || !u || !u.alive) return '';
        const B = this.B, G = this.G;
        if (this.sel === 'release') return B_.canRelease(B, u) ? '<div class="pv">Let it go</div>' : '';
        if (s.kind === 'dmg' && u.side === 'e' && (s.target === 'foes' || this.aim === u.uid || (this.aim === null && s.target === 'foe') || this.hover === u.uid)) {
            const el = B_.strokeEl(B, a, s.el), nf = B_.nextFlow(B, el), d = B_.expect(G, B, a, s, u), m = B_.matchup(el, u.el);
            let c = u.collapsed ? 0 : (s.cut || 0) + (s.id === 'basic' && B.m.emptyQi && B.qi <= 2 ? 1 : 0) + (m > 1 ? 1 : 0) + (nf.n >= 3 ? 1 : 0) + (u.trait === 'dread' && el === 'fire' ? 1 : 0); if (u.trait === 'dish' && el === 'earth' && !u.spilt) c = 9;
            const note = [m > 1 ? 'overcomes' : m < 1 ? 'feeds it' : '', d >= u.hp + u.shield ? 'finishes it' : '', c >= u.strings && !u.collapsed && c ? 'Collapse!' : c ? `cuts ${c}` : ''].filter(Boolean).join(' · ');
            return `<div class="pv">${num(d)}${note ? `<small>${note}</small>` : ''}</div>`;
        }
        if (s.kind !== 'dmg' && u.side === 'p' && (s.target === 'allies' || (s.target === 'self' && u === a) || (s.target === 'ally' && (this.aim === u.uid || this.aim === null)))) { const v = s.pow ? B_.expectHeal(G, B, a, s) : 0; return `<div class="pv">${v ? (s.kind === 'heal' ? '+' : 'Shield ') + num(v) : s.name.startsWith('Duet') ? 'Duet' : (s.fx || []).map((f) => stName(f[0])).join(', ') || 'Flow'}</div>`; }
        return '';
    }
    valid(a) {
        if (!this.sel || !a) return []; const B = this.B;
        if (this.sel === 'release') return B_.foes(B).filter((f) => B_.canRelease(B, f)).map((f) => f.uid);
        const s = this.skill(this.sel, a); return s.target === 'foe' ? B_.foes(B).filter((f) => !f.gone || B_.foes(B).length === 1).map((f) => f.uid) : s.target === 'ally' ? B_.allies(B).map((f) => f.uid) : s.target === 'foes' ? B_.foes(B).map((f) => f.uid) : s.target === 'allies' ? B_.allies(B).map((f) => f.uid) : [a.uid];
    }

    // ------------------------------------------------------------------ the hand
    refresh() { if (!this.B) return; this.layout(); this.hand(); if (slim()) this.wings(); this.untangle(); }
    /** No tag may hide another, or run off the stage: whoever is in the way moves down or up until it is clear. */
    untangle() {
        const box = $('#stage').getBoundingClientRect(), bar = $('#stagebar').getBoundingClientRect(), placed = [], seals = slim() ? $$('#units .sts span').map((x) => x.getBoundingClientRect()) : [];
        const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        for (const el of $$('#units .foe .intent')) {
            el.style.translate = ''; const q = el.getBoundingClientRect(); if (!q.width) continue;
            const dx = Math.min(0, box.right - 4 - q.right) + Math.max(0, box.left + 4 - q.left);
            const at = (y) => ({ left: q.left + dx, right: q.right + dx, top: y, bottom: y + q.height });
            const clear = (y, all) => y >= box.top + 3 && !hit(at(y), bar) && ![...placed, ...(all ? seals : [])].some((p) => hit(at(y), p));
            let y = null; for (const all of [true, false]) for (let k = 0; k < 60 && y === null; k++) { const t = q.top + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 5; if (clear(t, all)) y = t; }
            y ??= q.top;
            placed.push(at(y)); if (dx || y !== q.top) el.style.translate = `${dx}px ${y - q.top}px`;
        }
    }
    hand() {
        const B = this.B, G = this.G; if (!B) return;
        const ready = this.ready(), a = ready ? this.actor() : null, el = $('#hand');
        if (a && this.who !== a.uid) { this.who = a.uid; this.sel = null; this.aim = null; }
        const f = ready ? B.flow : this.flow, s = this.sel && a && this.sel !== 'release' ? this.skill(this.sel, a) : null, use = s && this.sel !== 'basic' ? B_.costOf(G, B, a, s) : 0;
        const pos = WHEEL.map((_, i) => { const t = -Math.PI / 2 + i * Math.PI * 2 / 5; return [50 + Math.cos(t) * 38, 53 + Math.sin(t) * 40]; });
        const wheel = `<button class="wheel" data-ui="flowhelp" style="border:0;background:none;padding:0" aria-label="Flow ${f.n}${f.last ? ', next ' + EL[feeds(f.last)].name : ''}">${WHEEL.map((e, i) => `<span class="ph el-${e} ${f.last === e && f.n ? 'last' : ''} ${f.last && f.n && feeds(f.last) === e ? 'next' : ''}" style="left:${pos[i][0]}%;top:${pos[i][1]}%;border-color:currentColor"><span class="glyph">${EL[e].glyph}</span></span>`).join('')}<span class="n"><b>${f.n}</b><small>of ${B_.charAt(B)}</small></span></button>`;
        const qi = `<div class="qi" title="Qi" aria-label="${B.qi} Qi">${Array.from({ length: B.qiMax }, (_, i) => `<i class="${i < B.qi ? (i >= B.qi - use ? 'use' : 'on') : ''}"></i>`).join('')}</div>`;
        const who = B.units.filter((u) => u.side === 'p').map((u, i) => `<button data-ui="who:${u.uid}" class="${a?.uid === u.uid ? 'on' : ''} ${u.acted || !u.alive ? 'done' : ''}" ${ready && u.alive && !u.acted ? '' : 'disabled'} data-k="who${i}"><img src="${u.ref === 'hero' ? this.app.heroPor() : por(u.ref)}" alt=""><span>${esc(u.name.split(' ')[0])}</span></button>`).join('');
        let cards = '';
        const step = ready ? this.step : null;
        const show = a || B_.allies(B).find((u) => u.uid === this.who) || B_.allies(B)[0];
        if (show) {
            const kit = ['basic', ...kitOf(G, show.ref)]; if (B_.foes(B).some((x) => B_.canRelease(B, x))) kit.push('release'); if (!thin() || B.lesson !== null) kit.push('brace');
            cards = kit.map((id, i) => {
                const sk = id === 'brace' ? { name: 'Brace', el: 'ink', icon: 'shell', desc: `Halve the next blows, a small Shield, 1 Qi. ${B.m.braceFlow ? 'Moves the Flow on a step.' : 'Holds the Flow.'}` } : id === 'release' ? { name: 'Release', el: 'wood', icon: 'crane', desc: 'Speak to a spent foe and let it go. Ends its fight. Compassion instead of Resolve.' } : this.skill(id, show);
                const on = !!a && (!step || step.any || step.s === id) && (id === 'release' ? B_.foes(B).some((x) => B_.canRelease(B, x)) : B_.usable(G, B, a, id)), c = id === 'basic' || id === 'brace' ? '+1' : id === 'release' ? (B.m.releaseQi ? '+' + B.m.releaseQi : 1) : B_.costOf(G, B, show, sk);
                const e = id === 'brace' || id === 'release' ? null : B_.strokeEl(B, show, sk.el), grow = on && e && B_.nextFlow(B, e).move === 'grow';
                return `<button class="card el-${sk.el} ${this.sel === id ? 'sel' : ''} ${grow ? 'grow' : ''} ${step?.s === id ? 'teach' : ''}" data-ui="card:${id}" data-k="card-${id}" ${on ? '' : 'disabled'}><span class="t">${ic(sk.icon)}<span>${esc(sk.name.replace('Duet: ', '♥ '))}</span></span><span class="c">${c}</span>${e ? `<span class="ph el-${e}"><b class="glyph">${EL[e].glyph}</b> ${EL[e].name}</span>` : ''}<span class="d">${id === 'basic' ? 'A plain strike; gives 1 Qi.' : esc(sk.desc)}</span><kbd>${i + 1}</kbd></button>`;
            }).join('');
        }
        const teas = Object.entries(G.teas).filter(([, n]) => n > 0), can = this.sel && a;
        const ctl = `<button class="btn red" data-ui="confirm" data-k="confirm" ${can ? '' : 'disabled'}>${this.sel === 'release' ? 'Release' : 'Do it'}</button><button class="btn" data-ui="tea" ${ready && !step && teas.length && B.tea < (B.rules.includes('nightmarket') ? 2 : 1) ? '' : 'disabled'} data-k="tea">Tea ${teas.reduce((n, t) => n + t[1], 0)}</button>${thin() && B.lesson === null ? `<button class="btn" data-ui="card:brace" data-k="card-brace" title="Halve the next blows, a small Shield, 1 Qi" ${a && B_.usable(G, B, a, 'brace') ? '' : 'disabled'}>Brace</button>` : ''}<button class="btn" data-ui="endturn" data-k="end" ${ready && !step ? '' : 'disabled'}>End turn</button>`;
        const key = document.activeElement?.dataset?.k, sc = $('.list', el)?.scrollLeft || 0;
        el.innerHTML = `<div class="flow">${wheel}${qi}</div><div class="cards"><div class="who">${who}</div><div class="list">${cards}</div></div><div class="ctl">${ctl}</div>`;
        $('.list', el).scrollLeft = sc; if (key) $$('[data-k]', el).find((b) => b.dataset.k === key && !b.disabled)?.focus({ preventScroll: true });
        $('#stagebar').innerHTML = `${B.rules.map((x) => `<button class="ibtn rule" data-ui="rule:${x}" aria-label="${RULES[x].name}" title="${RULES[x].name}: ${esc(RULES[x].desc)}">${ic(RULES[x].icon)}</button>`).join('')}${this.canAuto() ? `<button class="ibtn ${this.auto ? 'on' : ''}" data-ui="auto" aria-pressed="${this.auto}" title="Let them play (A)" aria-label="Let them play by themselves">▶</button>` : ''}<button class="ibtn" data-ui="speed" aria-label="Speed" title="Speed">${this.app.set.speed}×</button><button class="ibtn" data-ui="menu" aria-label="Menu">☰</button>`;
    }
    pick(id) {
        const a = this.actor(); if (!this.ready() || !a) return;
        if (this.sel === id) { this.confirm(); return; }
        if (this.step && !this.step.any && this.step.s !== id) return;
        if (id !== 'release' && !B_.usable(this.G, this.B, a, id)) return;
        this.app.audio.fx('tap', { vol: 0.5 });
        if (id === 'brace') { this.go({ t: 'act', u: a.uid, s: 'brace' }); return; }
        this.sel = id; const v = this.valid(a); this.aim = id === 'release' || this.skill(id, a).target === 'foe' ? this.best(a, id, v) : this.skill(id, a).target === 'ally' ? v.slice().sort((x, y) => { const p = B_.unit(this.B, x), q = B_.unit(this.B, y); return p.hp / p.maxhp - q.hp / q.maxhp; })[0] : null;
        if (this.app.set.quick && v.length === 1) { this.confirm(); return; }
        this.refresh();
    }
    best(a, id, v) { if (id === 'release') return v[0]; const s = this.skill(id, a); return v.slice().sort((x, y) => { const f = (q) => { const u = B_.unit(this.B, q), d = B_.expect(this.G, this.B, a, s, u); return (d >= u.hp + u.shield ? 1e6 : 0) + d / u.maxhp * 100 + (B_.matchup(s.el, u.el) - 1) * 100; }; return f(y) - f(x); })[0]; }
    target(uid) { const a = this.actor(); if (!this.sel || !a || !this.valid(a).includes(uid)) { const u = B_.unit(this.B, uid); if (slim() && u?.side === 'e' && this.look !== uid && B_.listens(this.B, u) && !B_.pleaMet(this.B, u)) { this.look = uid; this.tip = null; this.refresh(); return; } this.info(uid); return; } const multi = this.sel !== 'release' && ['foes', 'allies', 'self'].includes(this.skill(this.sel, a).target); if (multi || this.aim === uid) this.confirm(); else { this.aim = uid; this.confirm(); } }
    confirm() { const a = this.actor(); if (!this.sel || !a || !this.ready()) return; const s = this.sel === 'release' ? null : this.skill(this.sel, a), need = !s || s.target === 'foe' || s.target === 'ally'; if (need && !this.aim) this.aim = this.valid(a)[0]; this.go({ t: 'act', u: a.uid, s: this.sel, ...(need ? { to: this.aim } : {}) }); }
    go(cmd) { this.sel = null; this.aim = null; this.tip = null; if (this.app.do(cmd)) { const s = SKILLS[cmd.s], u = cmd.u && B_.unit(this.B, cmd.u); if (u && u.ref !== 'hero' && (s?.duet || s?.cost >= 3)) this.app.audio.say(u.ref + '-cry', { chance: s.duet ? 1 : 0.5 }); } this.refresh(); }
    move(d) { const a = this.actor(), v = this.sel && a ? this.valid(a) : []; if (v.length > 1 && this.aim) { this.aim = v[(v.indexOf(this.aim) + d + v.length) % v.length]; this.refresh(); return; } const l = B_.allies(this.B).filter((u) => !u.acted); if (l.length) { const i = l.findIndex((u) => u.uid === a?.uid); this.who = l[(i + d + l.length) % l.length].uid; this.sel = null; this.refresh(); } }
    info(uid) {
        const v = this.stage.vm[uid]; if (!v) return;
        const f = FOES[v.ref], u = B_.unit(this.B, uid); if (!u) return;
        const has = Object.entries(u.st).filter(([, x]) => x).map(([k, x]) => `<p style="display:flex;gap:8px;align-items:center">${ic(stIcon[k] || 'ink')} <span><b>${stName(k)}</b>${x.n || x > 0 ? `, ${x.n || x} more turn${(x.n || x) === 1 ? '' : 's'}` : ''}: ${STATUS[k]?.desc || ''}${k === 'burn' && x.v ? ` (${num(x.v)})` : ''}.</span></p>`).join('') + (u.shield > 0 ? `<p><b>⛨ Shield ${num(u.shield)}</b> takes the next blows first.</p>` : '');
        if (!f) { openSheet('foe', () => ({ cls: 'narrow', title: esc(u.name), body: `<div class="talk"><img src="${u.ref === 'hero' ? this.app.heroPor() : por(u.ref)}" alt=""><div><p>${num(u.hp)} of ${num(u.maxhp)} HP.</p>${has || '<p class="dim">Nothing ails them, and nothing helps.</p>'}</div></div>` })); return; }
        const beat = f.el === 'ink' ? null : overcomeBy(v.el);
        openSheet('foe', () => ({ cls: 'narrow', title: esc(f.name), body: `<div class="talk"><img src="art/pup/${v.ref}.webp" alt="" style="object-fit:contain;background:#efe3c8"><div><p><span class="tag el-${v.el}">${EL[v.el].name}</span> ${f.from ? `<span class="dim">from ${esc(f.from)}</span>` : ''}</p>${beat ? `<p><b class="el-${beat}">${EL[beat].name}</b> overcomes it: half again the harm, and a string cut.</p>` : '<p>Ink. No phase overcomes it.</p>'}<p>${u.strings} of ${u.maxStrings} strings. ${B_.releaseAt(this.B, u) ? `Listens below ${Math.round(B_.releaseAt(this.B, u) * 100)}% HP. <b>${esc(PLEAS[v.ref]?.[1] || '')}.</b>` : 'It will kneel, and then you may choose.'}</p>${has}${f.trait ? `<p><b>${txt(TRAITS[f.trait])}</b></p>` : ''}</div></div><p class="dim">${txt(f.lore)}</p>` }));
    }
    teas() { openSheet('tea', () => ({ cls: 'narrow', title: 'Tea', icon: 'tea', body: `<p class="dim">${this.B.rules.includes('nightmarket') ? 'Two pots' : 'One pot'} a round. It does not use anybody's turn.</p>` + Object.entries(TEAS).filter(([id]) => this.G.teas[id] > 0).map(([id, t]) => id === 'ginger' ? B_.allies(this.B).map((u) => `<button class="tile" data-ui="drink:${id}:${u.uid}">${ic(t.icon, 'l')}<div><b>${t.name} for ${esc(u.name)}</b><p>${num(u.hp)} / ${num(u.maxhp)} HP · ${this.G.teas[id]} left</p></div></button>`).join('') : `<button class="tile" data-ui="drink:${id}:">${ic(t.icon, 'l')}<div><b>${t.name}</b><p>${t.desc} · ${this.G.teas[id]} left</p></div></button>`).join('') })); }
    help() { openSheet('flow', () => ({ cls: 'narrow', title: 'Flow', body: `<p>Every stroke belongs to one of five phases. Each phase <b>feeds</b> the next one round the wheel:</p><p class="center" style="font-size:1.25rem">${WHEEL.map((e) => `<span class="el-${e}"><span class="glyph">${EL[e].glyph}</span> ${EL[e].name}</span>`).join(' → ')} → ${EL.wood.name}</p><p>Use a stroke that is fed by the last one and the <b>Flow</b> grows: more harm, more healing, and from step 3 every hit cuts a string. The same phase again holds it. Anything else starts over at 1. It does not matter who makes the stroke, so <b>order your friends</b>.</p><p>At ${B_.charAt(this.B)} steps you write a <b>Great Character</b>, named by the last stroke:</p>${WHEEL.map((e) => `<p><span class="glyph el-${e}" style="font-size:1.5rem">${CHARACTERS[e].glyph}</span> <b>${CHARACTERS[e].name}</b> ${CHARACTERS[e].desc}.</p>`).join('')}<p>Each phase also <b>overcomes</b> the one two steps along: Wood beats Earth, Earth beats Water, Water beats Fire, Fire beats Metal, Metal beats Wood.</p>` })); }
    /** Called every frame by main: when the last gesture is over, hand the turn back, or let the bot play. */
    tick() {
        const r = this.ready(); if (r && !this.was) { this.refresh(); this.t = 0; this.teach(); } this.was = r;
        if (r && this.auto && !document.querySelector('#sheets .veil')) { this.t = (this.t || 0) + 1; if (this.t > 8 / this.app.set.speed) { this.t = 0; const a = battleMove(this.G, { skill: 1, mercy: 0.5, rng: Math.random }); this.go(a); } }
    }
    /** Grandmother Shou, from the wings: the lesson, step by step, and later one remark the first time something matters. */
    teach() {
        if (this.step) { this.tip = this.step.text; this.wings(); return; }
        const G = this.G, B = this.B, seen = G.flags.tips || (G.flags.tips = {}); if (this.auto || !B || B.kind === 'prologue') return;
        const es = B_.foes(B), a = this.actor(), say = (k) => { if (seen[k]) return false; seen[k] = 1; this.tip = TIPS[k]; this.wings(); return true; };
        if (es.some((f) => f.intents.some((i) => i.k === 'charge' || i.k === 'unleash')) && say('gather')) return;
        if (B.slain.length && say('kill')) return;
        const aimed = {}; for (const f of es) for (const i of f.intents) if (i.target && B_.intentDamage(B, f, i)) aimed[i.target] = (aimed[i.target] || 0) + 1;
        if (Object.values(aimed).some((n) => n > 1) && say('two')) return;
        if (es.some((f) => B_.listens(B, f) && !B_.pleaMet(B, f)) && say('listen')) return;
        if (B.flow.n >= 3 && say('flow3')) return;
        if (B_.allies(B).some((u) => u.hp < u.maxhp * 0.45) && Object.values(G.teas).some((n) => n > 0) && !B.tea && say('tea')) return;
        if (B.qi <= 0 && say('qi')) return;
        if (a && ['basic', ...kitOf(G, a.ref)].some((id) => { const k = this.skill(id, a); return k.kind === 'dmg' && es.some((f) => B_.matchup(k.el, f.el) > 1); })) say('overcome');
    }
    /** Her strip. On a phone it is always there, one height, and says something useful when she does not: what a creature wants, or what comes next. */
    wings() {
        const w = $('#wings'); if (!w) return; const B = this.B; let html = '';
        if (this.tip) html = `<img src="${por('shou')}" alt=""><p>${txt(this.tip)}</p>${this.step ? '<button class="btn quiet" data-ui="unlesson">' + (thin() ? 'Skip' : 'I know how') + '</button>' : '<button class="btn quiet" data-ui="tipok" aria-label="Thank you">✓</button>'}`;
        else if (slim() && B) {
            const es = B_.foes(B), f = es.find((u) => u.uid === (this.aim || this.look) && B_.listens(B, u) && !B_.pleaMet(B, u)) || es.find((u) => B_.listens(B, u) && !B_.pleaMet(B, u)), fl = this.ready() ? B.flow : this.flow;
            html = f ? `<img src="art/pup/${f.ref}.webp" alt="" class="crea"><p><b>${esc(f.name)}</b> would listen. ${esc(PLEAS[f.ref][1])}.</p>` : !thin() ? '' : fl.n ? `<p class="hint">Flow ${fl.n}. <b class="el-${feeds(fl.last)}"><span class="glyph">${EL[feeds(fl.last)].glyph}</span> ${EL[feeds(fl.last)].name}</b> feeds it.</p>` : '<p class="hint">Begin a Flow with any stroke.</p>';
        }
        w.innerHTML = html; w.hidden = !html;
    }
    event(e) { if (e.type === 'rule') this.shout(RULES[e.id].name, 900); if (e.type === 'act' && this.tip) { this.tip = null; this.wings(); } if (e.type === 'flow') { this.flow = { last: e.last, n: e.n }; this.hand(); } if (e.type === 'qi') this.hand(); if (['half', 'say'].includes(e.type)) this.shout(e.text, 2300); if (e.type === 'late') this.shout('The candles are burning low. Foes grow fiercer.', 1800); if (e.type === 'foesturn') { this.hand(); this.clear(); } if (e.type === 'round') this.layout(); }
    clear() { $$('#units .intent, #units .pv').forEach((x) => x.remove()); $$('#units .hit, #units .ask').forEach((x) => x.classList.remove('hit', 'aim', 'ask')); }
    shout(t, ms = 1800) { const b = $('#banner'); b.innerHTML = `<div>${txt(t)}</div>`; clearTimeout(this.bt); this.bt = setTimeout(() => { b.innerHTML = ''; }, ms / this.app.set.speed + 300); }
}
export { toast };
