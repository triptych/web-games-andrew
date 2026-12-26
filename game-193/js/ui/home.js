// Willowmere and its scrolls: the painted meadow with eight plots, cultivation, companions, the bestiary, and the map.
import { $, esc, txt, ic, num, cost, doo, elTag, bar, por, openSheet } from './core.js';
import { MATS, STATIONS, STATION_IDS, TEAS, MEALS, CHARMS, ARTS, ART_IDS, REALMS, INSIGHTS, PATHS, MAX_STATION } from '../sim/data/base.js';
import { SKILLS, HERO_SKILLS, RANK_PAGES, MAX_RANK } from '../sim/data/skills.js';
import { COMPANIONS, COMPANION_IDS, BOND_AT, BOND_WED } from '../sim/data/companions.js';
import { GOALS, SHOU_IDLE } from '../sim/data/story.js';
import { FOES, FOE_IDS } from '../sim/data/foes.js';
import { REGIONS } from '../sim/data/regions.js';
import { BOONS } from '../sim/data/marks.js';
import { EL, WHEEL, feeds, overcomes } from '../sim/data/elements.js';
import { BANK_HOURS, MAX_LEVEL } from '../config.js';
import * as H from '../sim/home.js';
import * as J from '../sim/journey.js';
import { goalDone, canWed, closest } from '../sim/game.js';
import { realmOf, statsOf, gather, bondOf, stationLvl, power, foePower, loadoutSize, kitOf } from '../sim/stats.js';

const PLOTS = { shrine: [26.5, 53], forge: [42.5, 40], garden: [61, 30], mill: [84, 28], wood: [19, 80], scribe: [46, 80], dojo: [59, 60], grove: [75, 51] };
const hrs = (h) => h < 1 ? Math.floor(h * 60) + ' min' : h.toFixed(h < 10 ? 1 : 0).replace('.0', '') + ' h';
export const RES = ['karma', 'timber', 'ore', 'herb', 'grain', 'page', 'coin'];
export const resBar = (G) => `<div class="res">${RES.map((k) => `<span title="${MATS[k].name}" aria-label="${MATS[k].name} ${num(G.res[k])}">${ic(MATS[k].icon)} ${num(G.res[k])}</span>`).join('')}</div>`;

export class HomeUI {
    constructor(app) { this.app = app; this.tab = 'rise'; this.land = 1; this.echo = 0; this.walk = {}; }
    get G() { return this.app.G; }
    dots() {
        const G = this.G, L = G.hero.level;
        return { rise: G.res.karma >= H.levelCost(L) && L < MAX_LEVEL, path: ['might', 'mercy'].some((p) => PATHS[p].nodes.some((n) => H.nodeState(G, p, n) === 'open')), strokes: stationLvl(G, 'scribe') > 0 && G.hero.loadout.length < loadoutSize(G) && Object.keys(G.hero.skills).length > G.hero.loadout.length };
    }
    canGrow(id) { const G = this.G; return H.openPerk(G, id) || (H.isUnlocked(G, id) && stationLvl(G, id) < H.stationCap(G) && H.afford(G, H.stationCost(G, id))); }
    render() {
        const G = this.G, el = $('#home'), d = this.dots(), g = GOALS[G.goal], done = goalDone(G), bk = H.banked(G), any = Object.values(bk).some((v) => v > 0), k = G.bank.h / BANK_HOURS;
        if (!$('.land', el)) { el.innerHTML = '<header class="top"></header><div class="land"><div class="paint"></div></div><div class="dock"></div>'; new ResizeObserver(() => this.fit()).observe($('.land', el)); }
        $('.top', el).innerHTML = `${resBar(G)}<button class="ibtn" data-ui="menu" aria-label="Menu">☰</button>`;
        const key = document.activeElement?.dataset?.k;
        $('.paint', el).innerHTML = STATION_IDS.map((id) => {
            const s = G.stations[id], l = s?.lvl || 0, open = H.isUnlocked(G, id), tier = l >= 8 ? 3 : l >= 4 ? 2 : 1;
            return `<button class="plot ${l ? '' : 'empty'} ${this.canGrow(id) ? 'can' : ''}" style="left:${PLOTS[id][0]}%;top:${PLOTS[id][1]}%;${id === 'grove' ? 'width:12%;' : ''}z-index:${Math.round(PLOTS[id][1])}" data-ui="station:${id}" data-k="plot-${id}">${l ? `<img src="art/build/${id}${tier}.webp" alt="">` : ''}<span class="nm">${open || l ? STATIONS[id].name + (l ? ' ' + l : '') : 'Later'}</span>${s?.helper ? `<img class="help" src="art/pup/${s.helper}.webp" alt="">` : ''}</button>`;
        }).join('') + this.wanderers();
        const heir = G.flags.shou ?? 0;
        $('.dock', el).innerHTML = `<div class="panel clock"><div class="ring">${ring(k)}${ic('incense')}</div><div class="grow"><p style="margin:0"><b>Incense clock</b> ${hrs(G.bank.h)} of ${BANK_HOURS} h</p><p class="dim" style="margin:0">${stationLvl(G, 'shrine') || Object.keys(G.stations).length ? (any ? Object.entries(bk).filter(([, v]) => v > 0).map(([m, v]) => m === 'art' ? `${ARTS[G.focus].name} training` : `${num(v)} ${MATS[m].name.toLowerCase()}`).join(', ') : 'Burning. Come back in a while.') : 'Build something, and it will work while you are away.'}</p></div><button class="btn ${k > 0.3 && any ? 'red' : ''}" ${doo({ t: 'collect' })} data-k="collect" ${any ? '' : 'disabled'}>Gather</button></div>
            <div class="panel goal"><img class="por" style="width:52px;height:52px" src="${por('shou')}" alt="Grandmother Shou"><div class="grow">${g ? `<p><b>${txt(g.text)}</b></p><p class="dim">${Object.entries(g.reward).map(([m, v]) => `${num(v)} ${MATS[m].name.toLowerCase()}`).join(', ')}</p>` : `<p>${txt(SHOU_IDLE[heir % SHOU_IDLE.length])}</p>`}</div>${g && done ? `<button class="btn red" ${doo({ t: 'goal' })} data-k="goal">Claim</button>` : ''}</div>
            <nav class="nav"><button class="btn ${d.rise || d.path || d.strokes ? 'dot' : ''}" data-ui="self" data-k="self">Cultivate</button><button class="btn" data-ui="friends" data-k="friends">Friends</button><button class="btn" data-ui="beasts" data-k="beasts">Creatures</button><button class="btn" data-ui="pack" data-k="pack">Pack</button><button class="btn red" data-ui="map" data-k="map">Set out</button></nav>`;
        if (key) document.querySelector(`#home [data-k="${key}"]`)?.focus({ preventScroll: true });
        this.fit();
    }
    /** The whole painting, as large as it fits; on a phone held upright it may run a little off the sides. */
    fit() { const l = $('#home .land'), p = $('#home .paint'); if (!l?.clientWidth) return; const W = l.clientWidth, Hh = l.clientHeight, w = Math.min(W * (W < Hh * 1.5 ? 1.2 : 1), Hh * 1.06 * 16 / 9); p.style.width = w + 'px'; p.style.height = w * 9 / 16 + 'px'; }
    wanderers() { const G = this.G, used = new Set(Object.values(G.stations).map((s) => s.helper)); return Object.keys(G.spirits).filter((f) => !used.has(f)).slice(-7).map((f, i) => { const w = this.walk[f] || (this.walk[f] = [30 + (i * 37) % 50, 42 + (i * 23) % 46]); return `<span class="wander" data-w="${f}" style="left:${w[0]}%;top:${w[1]}%"><img src="art/pup/${f}.webp" alt=""></span>`; }).join(''); }
    stroll() { for (const el of document.querySelectorAll('#home .wander')) if (Math.random() < 0.5) { const w = this.walk[el.dataset.w]; w[0] = Math.max(14, Math.min(88, w[0] + (Math.random() - 0.5) * 22)); w[1] = Math.max(40, Math.min(94, w[1] + (Math.random() - 0.5) * 16)); el.style.left = w[0] + '%'; el.style.top = w[1] + '%'; } }

    // ------------------------------------------------------------------ a station
    station(id) {
        const S = STATIONS[id];
        openSheet('station', () => {
            const G = this.G, s = G.stations[id], l = s?.lvl || 0, c = H.stationCost(G, id), cap = H.stationCap(G), at = H.openPerk(G, id), rates = H.rates(G);
            if (!H.isUnlocked(G, id)) return { cls: 'narrow', icon: S.icon, title: S.name, body: `<p>${S.blurb}</p><p class="dim">${S.unlock === 1 ? 'Come through Reedwater Fields, or reach level 5, and there will be room for it.' : 'Come through Thornwhisper Wood, or reach level 10, and there will be room for it.'}</p>` };
            let b = `<div class="talk"><img src="art/build/${id}${l >= 8 ? 3 : l >= 4 ? 2 : 1}.webp" alt="" style="border:0;object-fit:contain;${l ? '' : 'opacity:.45;filter:grayscale(1)'}"><div class="grow"><p>${S.blurb}</p>${l ? `<p><b>Now:</b> ${S.power(l)}</p>` : ''}${l < MAX_STATION ? `<p class="dim"><b>${l ? 'Level ' + (l + 1) : 'Built'}:</b> ${S.power(l + 1)}</p>` : ''}${Object.keys(S.yields).map((k) => l ? `<p class="dim">Banks ${k === 'art' ? 'training' : `${(rates[k] || 0).toFixed(1)} ${MATS[k].name.toLowerCase()}`} each hour.</p>` : '').join('')}
                <button class="btn red" ${doo({ t: 'build', id })} data-k="build" ${l < cap && H.afford(G, c) ? '' : 'disabled'}>${l >= MAX_STATION ? 'Complete' : l >= cap ? `Waits for your next realm` : l ? 'Raise to ' + (l + 1) : 'Build'}</button> ${l < cap ? cost(G, c) : ''}</div></div>`;
            if (at) b += `<h3 style="margin:12px 0 6px">Choose a power-up</h3><div class="grid">${S.perks[at].map((p) => `<button class="tile on" ${doo({ t: 'perk', id, perk: p.id })} data-k="${p.id}"><div><b class="brush">${p.name}</b><p>${p.desc}</p></div></button>`).join('')}</div>`;
            if (s?.perks.length) b += `<p>${s.perks.map((p) => { const x = Object.values(S.perks).flat().find((q) => q.id === p); return `<span class="tag el-fire">${x.name}</span> <small>${x.desc}</small>`; }).join('<br>')}</p>`;
            if (l && !at && l < 8) b += `<p class="dim"><small>Next power-up at level ${l < 4 ? 4 : 8}.</small></p>`;
            if (l) b += (this['at_' + id]?.() || '') + this.helperRow(id);
            return { icon: S.icon, title: S.name + (l ? ` <small>level ${l}</small>` : ''), body: b };
        });
    }
    helperRow(id) {
        const G = this.G; if (!stationLvl(G, 'grove') || id === 'grove') return '';
        const cur = G.stations[id].helper;
        return `<h3 style="margin:14px 0 6px">Helper</h3>${cur ? `<div class="row"><img src="art/pup/${cur}.webp" alt="" style="height:60px"><span>${FOES[cur].name} helps here: +${Math.round(H.helperPower(G) * 100 + (FOES[cur].elite ? 10 : 0))}%</span><button class="btn" ${doo({ t: 'helper', id, foe: null })} data-k="unhelp">Let it rest</button></div>` : H.helpersUsed(G) >= H.helperSlots(G) ? '<p class="dim">Every place for a helper is taken. Raise the Grove for more.</p>' : `<div class="row">${Object.keys(G.spirits).filter((f) => !Object.values(G.stations).some((s) => s.helper === f)).map((f) => `<button class="btn" ${doo({ t: 'helper', id, foe: f })} data-k="help-${f}" style="padding:4px 8px"><img src="art/pup/${f}.webp" alt="" style="height:42px;vertical-align:middle"> ${FOES[f].name}</button>`).join('') || '<p class="dim">Release a creature in battle and it may come and live here.</p>'}</div>`}`;
    }
    at_grove() { const G = this.G; return `<p>${H.helpersUsed(G)} of ${H.helperSlots(G)} helpers at work. Send one to a station from that station's own scroll.</p><div class="row">${Object.entries(G.spirits).map(([f, n]) => `<span class="center" style="width:84px"><img src="art/pup/${f}.webp" alt="" style="height:62px;max-width:84px;object-fit:contain"><br><small>${FOES[f].name}${n > 1 ? ' ×' + n : ''}</small></span>`).join('') || '<p class="dim">Nobody lives here yet.</p>'}</div>`; }
    at_garden() { const G = this.G; return `<h3 style="margin:12px 0 6px">Brew <small>${H.teaCount(G)} of ${H.teaCap(G)} carried</small></h3><div class="grid">${Object.entries(TEAS).map(([id, t]) => `<button class="tile" ${doo({ t: 'brew', id })} data-k="brew-${id}" ${realmOf(G) >= t.realm && H.teaCount(G) < H.teaCap(G) && G.res.herb >= H.teaCost(G, id) ? '' : 'disabled'}>${ic(t.icon, 'l')}<div><b>${t.name}</b> ×${G.teas[id] || 0}<p>${realmOf(G) >= t.realm ? t.desc : 'From the realm of ' + REALMS[t.realm].name}</p>${cost(G, { herb: H.teaCost(G, id) })}</div></button>`).join('')}</div>`; }
    at_mill() { const G = this.G; return `<h3 style="margin:12px 0 6px">Pack a meal <small>${G.meal ? 'packed: ' + MEALS[G.meal].name : 'lasts one whole journey'}</small></h3><div class="grid">${Object.entries(MEALS).map(([id, m]) => `<button class="tile ${G.meal === id ? 'on' : ''}" ${doo({ t: 'cook', id })} data-k="cook-${id}" ${!G.meal && stationLvl(G, 'mill') >= m.lvl && G.res.grain >= H.mealCost(G, id) ? '' : 'disabled'}>${ic('meal', 'l')}<div><b>${m.name}</b><p>${stationLvl(G, 'mill') >= m.lvl ? m.desc : 'Mill level ' + m.lvl}</p>${cost(G, { grain: H.mealCost(G, id) })}</div></button>`).join('')}</div>`; }
    at_forge() { const G = this.G, t = G.hero.temper, c = H.temperCost(G); return `<h3 style="margin:12px 0 6px">Temper everyone's arms</h3><p>Now +${t}: ${t * 6}% to Blade, Brush and Mercy for the whole party.</p><div class="row"><button class="btn red" ${doo({ t: 'temper' })} data-k="temper" ${t < stationLvl(G, 'forge') && H.afford(G, c) ? '' : 'disabled'}>Temper to +${t + 1}</button>${cost(G, c)}${t >= stationLvl(G, 'forge') ? '<span class="dim">Raise the Forge first.</span>' : ''}</div>`; }
    at_wood() { const G = this.G, n = Math.min(10, 2 + stationLvl(G, 'wood')); return `<h3 style="margin:12px 0 6px">Charms <small>${G.hero.charms.length} of ${H.charmSlots(G)} worn</small></h3><div class="grid">${Object.entries(CHARMS).slice(0, n).map(([id, c]) => { const own = G.hero.owned.includes(id), on = G.hero.charms.includes(id); return `<button class="tile ${on ? 'on' : ''}" ${doo(own ? { t: 'wear', id } : { t: 'carve', id })} data-k="ch-${id}" ${own ? (on || G.hero.charms.length < H.charmSlots(G) ? '' : 'disabled') : H.afford(G, { timber: c.timber, coin: c.coin }) ? '' : 'disabled'}>${ic(c.icon, 'l')}<div><b>${c.name}</b><p>${c.desc}</p>${own ? `<small>${on ? 'Worn. Press to take off.' : 'Press to wear.'}</small>` : cost(G, { timber: c.timber, coin: c.coin })}</div></button>`; }).join('')}</div>`; }
    at_dojo() { const G = this.G; return `<h3 style="margin:12px 0 6px">While you are away, train</h3><div class="grid">${ART_IDS.map((k) => `<button class="tile ${G.focus === k ? 'on' : ''}" ${doo({ t: 'focus', k })} data-k="fo-${k}">${ic(ARTS[k].icon, 'l')}<div><b>${ARTS[k].name}</b> ${G.hero.arts[k].lv}<p>${ARTS[k].desc}</p></div></button>`).join('')}</div><h3 style="margin:12px 0 6px">Sparring partner</h3><div class="row">${COMPANION_IDS.filter((c) => G.comp[c].joined).map((c) => `<button class="btn ${G.spar === c ? 'dark' : ''}" ${doo({ t: 'spar', id: G.spar === c ? null : c })} data-k="sp-${c}" style="padding:4px 12px 4px 4px"><img class="por" style="width:42px;height:42px;vertical-align:middle" src="${por(c)}" alt=""> ${COMPANIONS[c].name} <small style="display:inline">${ARTS[COMPANIONS[c].dojo].name}</small></button>`).join('')}</div>`; }
    at_scribe() {
        const G = this.G, cap = H.rankCap(G);
        return `<h3 style="margin:12px 0 6px">Strokes <small>rank up to ${cap}</small></h3><div class="grid">${HERO_SKILLS.filter((h) => !h.path || G.hero.skills[h.id]).map((h) => {
            const s = SKILLS[h.id], k = G.hero.skills[h.id], known = !!k, need = known ? RANK_PAGES[k.rank] : h.pages;
            const can = known ? k.rank < cap && G.res.page >= need : realmOf(G) >= h.realm && G.res.page >= need;
            return `<div class="tile">${ic(s.icon, 'l')}<div><b>${s.name}</b> ${elTag(s.el)} ${known ? `<small>rank ${k.rank}</small>` : ''}<p>${s.desc}</p>${known && k.rank >= 3 ? `<div class="row" style="gap:5px"><button class="btn ${k.tech === 'swift' ? 'dark' : ''}" style="padding:4px 10px" ${doo({ t: 'tech', id: h.id, tech: 'swift' })} data-k="sw-${h.id}">Swift <small>1 less Qi</small></button><button class="btn ${k.tech === 'heavy' ? 'dark' : ''}" style="padding:4px 10px" ${doo({ t: 'tech', id: h.id, tech: 'heavy' })} data-k="hv-${h.id}">Heavy <small>30% stronger</small></button></div>` : ''}${known && k.rank >= MAX_RANK ? '<small>Mastered.</small>' : `<button class="btn" style="margin-top:4px" ${doo({ t: known ? 'deepen' : 'learn', id: h.id })} data-k="le-${h.id}" ${can ? '' : 'disabled'}>${known ? 'Deepen' : 'Learn'} ${ic('page')} ${need}</button> <small>${!known && realmOf(G) < h.realm ? 'from ' + REALMS[h.realm].name : known && k.rank >= cap ? 'raise the Scriptorium' : ''}</small>`}</div></div>`;
        }).join('')}</div>`;
    }

    // ------------------------------------------------------------------ yourself
    self(tab) {
        if (tab) this.tab = tab;
        openSheet('self', () => {
            const d = this.dots(), T = [['rise', 'Cultivate'], ['arts', 'Arts'], ['strokes', 'Strokes'], ['path', 'Two paths']];
            return { cls: 'wide', title: `${esc(this.G.name)} <small>${REALMS[realmOf(this.G)].name}</small>`, tabs: T.map(([id, name]) => ({ id, name, on: id === this.tab, dot: d[id] })), body: this['tab_' + this.tab]() };
        });
    }
    tab_rise() {
        const G = this.G, L = G.hero.level, gate = H.atGate(G), c = { karma: H.levelCost(L) }, r = realmOf(G), m = gather(G, { journey: false }), s = statsOf(G, 'hero', m), max = L >= MAX_LEVEL, road = !!G.J;
        return `<div class="talk"><img src="art/pup/${this.app.heroPup()}.webp" alt="" style="object-fit:contain;aspect-ratio:3/4;background:rgba(255,250,238,.6)"><div class="grow"><h3>${REALMS[r].name}, level ${L}</h3><p class="dim">${REALMS[r].say}</p><div class="row" style="gap:5px">${Array.from({ length: 5 }, (_, i) => `<span style="width:22px;height:22px;border-radius:50%;border:2px solid var(--ink);background:${(L - 1) % 5 >= i || max ? 'var(--ink)' : 'none'}"></span>`).join('')}</div>
            <p>${max ? 'There is no higher rung. They will have to build you one.' : gate ? `<b>The gate of the ${REALMS[r + 1].name}.</b> To pass, you must face your own Heart-Shadow, alone. If you lose, most of the karma comes back.` : `Next level: ${num(s.hp)} HP becomes ${num(s.hp * 1.085)}, and everything you do is 8% stronger. Your friends rise with you.`}</p>
            ${max ? '' : `<div class="row"><button class="btn red" ${doo({ t: gate ? 'trial' : 'cultivate' })} data-k="rise" ${H.afford(G, c) && !(gate && road) ? '' : 'disabled'}>${gate ? (road ? 'Tribulations wait for home' : 'Face the tribulation') : 'Rise a level'}</button>${cost(G, c)}</div>`}</div></div>
            <div class="grid" style="margin-top:12px">${[['HP', num(s.hp)], ['Blade', num(s.might)], ['Brush', num(s.brush)], ['Mercy', num(s.mercy)], ['Guard', num(s.guard)], ['Critical', Math.round(s.crit * 100) + '%'], ['Resolve earned', G.hero.resolveAll], ['Compassion earned', G.hero.compassionAll]].map(([k, v]) => `<div class="panel" style="display:flex;justify-content:space-between"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
            ${G.hero.insights.length || Object.keys(G.boons).length ? `<h3 style="margin:12px 0 4px">Insights and boons</h3><p>${G.hero.insights.map((i) => INSIGHTS.flat().find((x) => x?.id === i)).concat(Object.entries(G.boons).map(([b, h]) => BOONS[b][h])).map((x) => `<span class="tag">${x.name}</span> <small>${x.desc}</small>`).join('<br>')}</p>` : ''}`;
    }
    tab_arts() { const G = this.G; return `<p class="dim">Arts grow by doing. Each level adds 2.5% to what it governs, for you, and most of that for your friends. The Training Yard grows one of them while you are away.</p><div class="grid">${ART_IDS.map((k) => { const a = G.hero.arts[k]; return `<div class="tile">${ic(ARTS[k].icon, 'l')}<div><b>${ARTS[k].name}</b> ${a.lv} <small>${ARTS[k].desc}</small>${bar(a.xp / H.artCost(a.lv))}<p class="dim">${ARTS[k].train}</p></div></div>`; }).join('')}</div>`; }
    tab_strokes() {
        const G = this.G, n = loadoutSize(G), lo = G.hero.loadout, locked = !!G.J;
        return `<h3>Your brush's own phase</h3><p class="dim">Plain strikes count as this phase, cost nothing and give 1 Qi. Pick the one that links what your friends do.</p><div class="row">${WHEEL.map((e) => `<button class="btn ${G.hero.el === e ? 'dark' : ''} el-${e}" style="${G.hero.el === e ? 'color:#fff3df' : ''}" ${doo({ t: 'phase', el: e })} data-k="ph-${e}" ${locked ? 'disabled' : ''}><span class="glyph">${EL[e].glyph}</span> ${EL[e].name}</button>`).join('')}</div>
            <p><small>${WHEEL.map((e) => `${EL[e].name} feeds ${EL[feeds(e)].name}, beats ${EL[overcomes(e)].name}`).join(' · ')}</small></p>
            <h3 style="margin:12px 0 6px">Strokes you carry <small>${lo.length} of ${n}</small></h3><div class="grid">${Object.keys(G.hero.skills).map((id) => { const s = SKILLS[id], on = lo.includes(id); return `<button class="tile ${on ? 'on' : ''}" ${doo({ t: 'loadout', list: on ? lo.filter((x) => x !== id) : [...lo, id] })} data-k="lo-${id}" ${locked || (on ? lo.length < 2 : lo.length >= n) ? 'disabled' : ''}>${ic(s.icon, 'l')}<div><b>${s.name}</b> ${elTag(s.el)} <small>${s.cost} Qi · rank ${G.hero.skills[id].rank}${G.hero.skills[id].tech ? ', ' + G.hero.skills[id].tech : ''}</small><p>${s.desc}</p></div></button>`; }).join('')}</div>${stationLvl(G, 'scribe') ? '' : '<p class="dim">Build the Scriptorium to learn more.</p>'}`;
    }
    tab_path() {
        const G = this.G;
        return `<p>Two ways to end a fight, and both are karma. Blows earn <b class="el-fire">Resolve</b>. Letting a creature go earns <b class="el-wood">Compassion</b>. What you become, and how the story ends, follows from which you did.</p><div style="display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))">${Object.entries(PATHS).map(([p, P]) => `<div class="panel"><h3 class="el-${p === 'might' ? 'fire' : 'wood'}"><span class="glyph" style="font-size:1.8rem">${P.glyph}</span> ${P.name}</h3><p>${P.point}: <b>${G.hero[p === 'might' ? 'resolve' : 'compassion']}</b> to spend</p>${P.nodes.map((n) => { const st = H.nodeState(G, p, n); return `<button class="tile ${st === 'owned' ? 'on' : ''}" style="margin-bottom:6px" ${doo({ t: 'node', id: n.id })} data-k="n-${n.id}" ${st === 'open' && !G.J ? '' : 'disabled'}><div><b>${n.name}</b> <small>${st === 'owned' ? 'walked' : st === 'locked' ? `after ${n.tier === 2 ? 2 : 4} steps` : n.cost + ' ' + P.point}</small><p>${n.desc}</p></div></button>`; }).join('')}</div>`).join('')}</div>`;
    }

    // ------------------------------------------------------------------ friends
    friends() {
        openSheet('friends', () => {
            const G = this.G;
            return { cls: 'wide', title: 'Friends <small>two walk with you</small>', body: COMPANION_IDS.map((id) => {
                const c = COMPANIONS[id], g = G.comp[id], b = bondOf(G, id);
                if (!g.joined) return `<div class="tile" style="margin-bottom:8px;opacity:.6"><img class="por" src="${por(id)}" alt="" style="filter:brightness(0) opacity(.55)"><div><b class="brush">Somebody you have not met</b><p>${['', 'Reedwater Fields', 'Thornwhisper Wood', 'The Salt Coast', 'The Ember Desert', 'The High Snow'][c.joins]}</p></div></div>`;
                const on = G.party.includes(id), next = BOND_AT[b], prev = b ? BOND_AT[b - 1] : 0, s = statsOf(G, id), gc = H.giftCost(G, id);
                return `<div class="panel" style="margin-bottom:9px"><div class="row" style="align-items:flex-start;flex-wrap:nowrap"><img class="por" src="${por(id, b >= 3)}" alt=""><div class="grow"><h3>${c.name} <small>${c.role}, ${c.age}</small> ${elTag(c.el)}</h3><p class="dim" style="margin:2px 0">${c.bio}</p><p style="margin:2px 0">${'♥'.repeat(b)}<span class="dim">${'♡'.repeat(5 - b)}</span> ${J.chapterReady(G, id) ? '<b class="el-fire">has something to tell you at the next campfire</b>' : next ? '' : 'as close as people get'}</p>${next ? bar((g.bond - prev) / (next - prev), 'var(--red)') : ''}
                    <p style="margin:4px 0"><small>${num(s.hp)} HP · Blade ${num(s.might)} · Brush ${num(s.brush)} · Mercy ${num(s.mercy)} · Guard ${num(s.guard)}</small></p><p style="margin:2px 0"><b>${c.passive.name}:</b> ${c.passive.desc}</p>${kitOf(G, id).map((k) => `<p style="margin:2px 0"><small>${ic(SKILLS[k].icon)} <b>${SKILLS[k].name}</b> ${SKILLS[k].cost} Qi, <span class="el-${SKILLS[k].el}">${EL[SKILLS[k].el].name}</span>. ${SKILLS[k].desc}</small></p>`).join('')}${b < 2 ? '<p class="dim"><small>Another stroke at bond 2. A Duet with you at bond 4.</small></p>' : b < 4 ? '<p class="dim"><small>A Duet with you at bond 4.</small></p>' : ''}
                    <div class="row">${on ? `<button class="btn dark" ${doo({ t: 'party', list: G.party.filter((x) => x !== id) })} data-k="pa-${id}">Walking with you</button>` : `<button class="btn" ${doo({ t: 'party', list: [...G.party.slice(G.party.length >= 2 ? 1 : 0), id] })} data-k="pa-${id}">Ask along</button>`}<button class="btn" ${doo({ t: 'gift', id })} data-k="gi-${id}" ${!g.gifted && H.afford(G, gc) ? '' : 'disabled'}>${g.gifted ? 'Gift given' : 'Bring a gift'} ${g.gifted ? '' : cost(G, gc)}</button>${g.ch ? `<button class="btn quiet" data-ui="recall:${id}" data-k="re-${id}">Their story</button>` : ''}${canWed(G, id) ? `<button class="btn red" data-ui="propose:${id}" data-k="we-${id}">Ask to marry</button>` : ''}</div></div></div></div>`;
            }).join('') + (G.ending && !G.wed ? `<p class="dim">Anyone at bond ${BOND_WED} or closer can be asked. You have spent the most evenings with ${COMPANIONS[closest(G)].name}.</p>` : '') };
        });
    }
    recall(id) { const c = COMPANIONS[id], g = this.G.comp[id]; openSheet('recall', () => ({ title: c.name + '\'s story', body: c.chapters.slice(0, g.ch).map((ch, i) => `<h3>${ch.title}</h3>${ch.text.map((t) => `<p>${txt(t)}</p>`).join('')}<p class="dim">${txt(ch.q)}</p><p><b>You:</b> ${txt(ch.a[g.heard[i]][0])}</p><p>${txt(ch.a[g.heard[i]][1])}</p><hr style="border:0;border-top:1px solid var(--line)">`).join('') })); }
    beasts() {
        openSheet('beasts', () => {
            const G = this.G, met = FOE_IDS.filter((f) => G.seen[f]).length;
            return { cls: 'wide', title: `The Scroll of Strange Creatures <small>${met} of ${FOE_IDS.length}</small>`, body: `<div class="grid">${FOE_IDS.map((id) => { const f = FOES[id], s = G.seen[id]; return s ? `<button class="tile" data-ui="beast:${id}" data-k="b-${id}"><img src="art/pup/${id}.webp" alt="" style="width:62px;height:62px;object-fit:contain"><div><b>${f.name}</b><p class="dim">${f.from}</p><small>${s.freed ? `freed ${s.freed}` : ''} ${s.slain ? `beaten ${s.slain}` : ''}</small></div></button>` : `<div class="tile" style="opacity:.5"><img src="art/pup/${id}.webp" alt="" style="width:62px;height:62px;object-fit:contain;filter:brightness(0) opacity(.4)"><div><b>?</b></div></div>`; }).join('')}</div>` };
        });
    }
    beast(id) { const f = FOES[id], s = this.G.seen[id]; openSheet('beast', () => ({ cls: 'narrow', title: f.name, body: `<div class="center"><img src="art/pup/${id}.webp" alt="" style="max-height:34vh;max-width:90%"></div><p>${elTag(f.el)} <span class="dim">from ${f.from}</span></p><p>${txt(f.lore)}</p>${s.freed && f.ask ? `<p class="panel"><em>When you let it go:</em> ${txt(f.ask)}</p>` : ''}` })); }

    // ------------------------------------------------------------------ setting out
    pack() { const G = this.G; openSheet('pack', () => ({ title: 'What you carry', icon: 'coin', body: `<div class="grid">${RES.map((k) => `<div class="tile">${ic(MATS[k].icon, 'l')}<div><b>${MATS[k].name}</b><p>${{ karma: 'Rise in level. From battles, the Shrine and kind acts.', timber: 'Building and carving.', ore: 'The Forge.', herb: 'Teas.', grain: 'Packed meals.', page: 'Learn and deepen strokes.', coin: 'Tempering, charms, Anansi.' }[k]}</p></div><b>${num(G.res[k])}</b></div>`).join('')}</div><p>Teas: ${Object.entries(TEAS).map(([id, t]) => `${t.name} ×${G.teas[id] || 0}`).join(', ')}</p><p>Meal: ${G.meal ? MEALS[G.meal].name + ', ' + MEALS[G.meal].desc : 'none packed'}</p><p>Charms: ${G.hero.charms.map((c) => CHARMS[c].name).join(', ') || 'none'}</p><p class="dim">Battles ${G.stats.battles} · journeys ${G.stats.journeys} · Great Characters ${G.stats.characters} · Collapses ${G.stats.collapses}</p>` })); }
    map(r) {
        const G = this.G; if (r !== undefined) { this.land = r; this.echo = 0; } else { let n = 1; while (n < 7 && G.regions[n]?.done) n++; this.land = n; this.echo = 0; }
        openSheet('map', () => {
            const R = REGIONS.find((x) => x.id === this.land), done = G.regions[this.land]?.done, me = power(G), lvl = R.lvl + 3 + this.echo * 4, it = foePower(lvl), k = me / it, me2 = J.maxEcho(G, this.land), boss = FOES[R.boss];
            return { cls: 'wide', title: 'The Scroll of Seven Lands', body: `<div class="scrollmap">${REGIONS.map((x) => `<button class="land-pin ${G.regions[x.id]?.done ? 'done' : J.canGo(G, x.id) ? 'now' : ''} ${x.id === this.land ? 'on' : ''}" style="left:${x.at[0]}%;top:${x.at[1]}%" data-ui="land:${x.id}" data-k="land-${x.id}" ${J.canGo(G, x.id) ? '' : 'disabled'} aria-label="${x.name}">${G.regions[x.id]?.done ? '✓' : x.id}</button>`).join('')}</div>
                <div style="margin-top:11px"><h3>${R.name} ${done ? `<small>come through ${done === 1 ? 'once' : done + ' times'}</small>` : ''}</h3><p>${txt(R.say)}</p><p>Strength asked: <b>${num(it)}</b> · yours: <b class="el-${k > 1.06 ? 'wood' : k > 0.86 ? 'earth' : 'fire'}">${num(me)}</b> <span class="dim">${k > 1.33 ? 'an easy road' : k > 1.06 ? 'a fair road' : k > 0.86 ? 'a hard road, but people have done it' : 'a very hard road: rise, temper and train first'}</span></p><p class="dim">Gives ${R.mats.map((m) => MATS[m].name.toLowerCase()).join(' and ')}. At its end: ${G.seen[R.boss] ? boss.name : 'somebody large'}.</p>
                ${me2 ? `<div class="row"><b>Echo</b>${Array.from({ length: me2 + 1 }, (_, i) => `<button class="btn ${this.echo === i ? 'dark' : ''}" style="min-width:46px;padding:6px" data-ui="echo:${i}" data-k="echo-${i}">${i}</button>`).join('')}<small>Each echo: foes 4 levels stronger, a third more spoils.</small></div>` : ''}
                <p>With you: ${G.party.map((c) => COMPANIONS[c].name).join(' and ') || 'nobody'}. ${G.meal ? 'Packed: ' + MEALS[G.meal].name + '.' : stationLvl(G, 'mill') ? '<span class="el-fire">No meal packed.</span>' : ''} ${H.teaCount(G)} tea${H.teaCount(G) === 1 ? '' : 's'}.</p></div>`,
            foot: `${G.ending ? '<button class="btn" data-ui="endless" data-k="endless">The Endless Scroll' + (G.endless ? ` <small>furthest: ${G.endless}</small>` : '') + '</button>' : ''}<button class="btn" data-ui="friends" data-k="fr">Friends</button><button class="btn red" ${doo({ t: 'setout', region: this.land, echo: this.echo })} data-k="go">Set out</button>` };
        });
    }
}
function ring(k) { const r = 27, c = 2 * Math.PI * r; return `<svg viewBox="0 0 62 62" width="100%" height="100%" aria-hidden="true"><circle cx="31" cy="31" r="${r}" fill="none" stroke="rgba(50,34,22,.18)" stroke-width="6"/><circle cx="31" cy="31" r="${r}" fill="none" stroke="#a8301d" stroke-width="6" stroke-linecap="round" stroke-dasharray="${c * k} ${c}" transform="rotate(-90 31 31)"/></svg>`; }
