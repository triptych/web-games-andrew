// The game's panels, all in one sheet (#panel) with tabs: satchel, spellbook, journal, map, workshop, board,
// pantry, shop and trades. Each renders from G and acts through ctx.act().
import { ITEMS, RECIPES, RECIPE, DEVICES, SPELLS, ASPECT_NAMES, RARITY_NAMES } from '../sim/data/items.js';
import { FRIENDS, FRIEND_IDS, HEART, MAX_HEARTS } from '../sim/data/friends.js';
import { RANKS } from '../sim/data/story.js';
import { SKILLS, SKILL_NAMES, skillXp, levelXp, FRIENDSHIP } from '../config.js';
import {
    parseKey, keyOf, atHome, autoPick, aspectsOf, aspectsMet, fills, deviceOpen, trialStatus, hearts, shopStock, sellPrice,
    absTime, world, npcState, bagUsed, spellOn, countItem,
} from '../sim/game.js';
import { BIOME } from '../sim/world.js';
import { icon, portrait, stars, aspects, whereFrom, itemLine, esc, name } from './icons.js';

const $ = (id) => document.getElementById(id);
const ROMAN = ['I', 'II', 'III', 'IV', 'V'];
const CAT_ORDER = ['herb', 'flower', 'mushroom', 'moss', 'fruit', 'sweet', 'wood', 'feather', 'resin', 'mineral', 'gem', 'crystal', 'ore', 'shell', 'scale', 'seaweed', 'water', 'light', 'powder', 'paste', 'essence', 'potion', 'spell', 'charm', 'heirloom'];
const sortKeys = (keys) => keys.sort((a, b) => {
    const A = parseKey(a), B = parseKey(b), ia = ITEMS[A.id], ib = ITEMS[B.id];
    return CAT_ORDER.indexOf(ia.cat) - CAT_ORDER.indexOf(ib.cat) || ia.name.localeCompare(ib.name) || B.q - A.q;
});
export function heartsHtml(G, id) {
    const h = hearts(G, id), F = FRIENDS[id], cap = F.romance && !G.friends[id].dating ? 8 : 10;
    let s = '';
    for (let i = 1; i <= MAX_HEARTS; i++) s += i <= h ? '♥' : `<span class="off">${i > cap ? '♡' : '♥'}</span>`;
    return `<span class="hearts">${s}</span>`;
}

export class Panels {
    constructor(ctx) {
        this.ctx = ctx;           // { G(), act(cmd), ui, audio, stir, talk, view }
        this.kind = null;
        this.tab = null;
        this.sel = null;
        this.opts = {};
        $('panel-tabs').addEventListener('click', (e) => {
            const b = e.target.closest('.tab');
            if (!b) return;
            this.ctx.audio.ui('click');
            this.tab = b.dataset.tab; this.sel = null; this.render();
        });
        $('panel-body').addEventListener('click', (e) => this.click(e));
        $('panel-foot').addEventListener('click', (e) => this.click(e));
    }
    get G() { return this.ctx.G(); }
    open(kind, opts = {}) {
        this.kind = kind; this.opts = opts; this.sel = null;
        this.tab = opts.tab || this.tabsFor(kind)[0]?.[0] || null;
        this.ctx.audio.ui('open');
        this.render();
        if (!this.ctx.ui.stack.includes('panel')) this.ctx.ui.openScreen('panel');
        else this.ctx.ui.focusFirst('panel');
        if (opts.onClose) this.ctx.ui.onClose.panel = opts.onClose;
    }
    get isOpen() { return this.ctx.ui.stack.includes('panel'); }
    refresh() { if (this.isOpen) this.render(); }
    tabsFor(kind) {
        const G = this.G;
        if (kind === 'satchel') return atHome(G) && !this.opts.pick ? [['bag', '🎒 Satchel'], ['pantry', '🏺 Pantry']] : [['bag', '🎒 Satchel']];
        if (kind === 'book') return [['recipes', '📖 Spellbook'], ['me', '🧙 Apprentice']];
        if (kind === 'journal') return [['friends', '💞 Friends'], ['herbarium', '🌿 Herbarium']];
        if (kind === 'workshop') return [['recipes', '📜 Recipes'], ['experiment', '🧪 Experiment']];
        if (kind === 'shop') return [['buy', '🛒 Buy'], ['sell', '◈ Sell']];
        return [];
    }
    render() {
        const tabs = this.tabsFor(this.kind);
        $('panel-tabs').hidden = tabs.length < 2;
        $('panel-tabs').innerHTML = tabs.map(([k, t]) => `<button class="tab${k === this.tab ? ' on' : ''}" data-tab="${k}">${t}</button>`).join('');
        const fn = this['r_' + this.kind];
        $('panel-body').innerHTML = fn ? fn.call(this) : '';
        $('panel-foot').innerHTML = this.foot || '';
        this.foot = '';
        if (this.kind === 'map') this.drawMap();
    }
    act(cmd) {
        const r = this.ctx.act(cmd);
        if (r && r.msg) this.ctx.ui.toast(esc(r.msg), r.ok ? '' : '');
        this.render();
        return r;
    }

    // ------------------------------------------------------------------ shared bits
    grid(keys, box, { pick = false, price = null } = {}) {
        const G = this.G;
        const slots = keys.map((k) => {
            const { id, q } = parseKey(k), it = ITEMS[id];
            const n = box[k];
            return `<button class="slot${this.sel === k ? ' sel' : ''}" data-key="${k}" title="${esc(it.name)}">${icon(id)}<span class="q">${'★'.repeat(q)}</span>${it.rarity && it.rarity !== 'c' ? `<span class="r r-${it.rarity}"></span>` : ''}<span class="n">${price ? '◈' + price(k) : n > 1 ? n : ''}</span></button>`;
        });
        if (this.tab === 'bag' && !pick && !price) for (let i = keys.length; i < G.bagSlots; i++) slots.push('<div class="slot empty"></div>');
        return `<div class="grid">${slots.join('')}</div>`;
    }
    detail(id, q, acts = '') {
        const it = ITEMS[id];
        const r = RECIPE[id];
        let extra = '';
        if (it.spell) extra += `<div class="small">✨ ${esc(SPELLS[it.spell].text)}</div>`;
        if (r && this.G.recipesKnown.includes(id)) extra += `<div class="small dim">Recipe: ${r.need.map((n) => typeof n === 'string' ? name(n) : `any ${n.cat}`).join(' + ')}</div>`;
        return `<div class="detail">${icon(id, 'big')}<div><h3>${esc(it.name)} ${q ? stars(q) : ''}</h3><div class="small dim">${esc(itemLine(id))} · worth ◈${it.value}</div>
            <div>${aspects(it.asp)}</div><div class="small">${esc(whereFrom(id))}</div>${extra}<div class="acts">${acts}</div></div></div>`;
    }
    inv(box) { return sortKeys(Object.keys(box).filter((k) => box[k] > 0)); }

    // ------------------------------------------------------------------ satchel and pantry
    r_satchel() {
        const G = this.G;
        const pantry = this.tab === 'pantry';
        const box = pantry ? G.pantry : G.bag;
        const keys = this.inv(box);
        let h = '';
        if (this.opts.pick) h += `<p>${esc(this.opts.prompt || 'Choose something.')}</p>`;
        else h += `<p class="dim small">${pantry ? 'The pantry shelf at the tower holds everything. Tap a thing to take it.' : `Your satchel holds ${G.bagSlots} kinds of things (${bagUsed(G)} used). ${atHome(G) ? 'At home, crafting also uses the pantry.' : ''}`}</p>`;
        h += keys.length ? this.grid(keys, box, { pick: !!this.opts.pick }) : `<p class="dim">${pantry ? 'The shelf is bare.' : 'Your satchel is empty. Go and find something sparkly!'}</p>`;
        if (this.sel && box[this.sel]) {
            const { id, q } = parseKey(this.sel), it = ITEMS[id];
            let acts = '';
            if (this.opts.pick) acts += `<button class="btn primary" data-do="pick">${esc(this.opts.pickLabel || 'Choose')}</button>`;
            else {
                if (it.spell) acts += `<button class="btn primary" data-do="drink">Drink</button>`;
                if (atHome(G)) acts += pantry ? `<button class="btn" data-do="take">Take 1</button><button class="btn" data-do="takeall">Take all</button>` : `<button class="btn" data-do="stash">Put away</button>`;
            }
            h += this.detail(id, q, acts);
        }
        if (!pantry && atHome(G) && !this.opts.pick && keys.length) this.foot = '<button class="btn small" data-do="stashall" form="">Put everything away</button>';
        return h;
    }

    // ------------------------------------------------------------------ the spellbook and the apprentice
    r_book() {
        const G = this.G;
        if (this.tab === 'me') return this.r_me();
        let h = '';
        for (const dev of ['mortar', 'cauldron', 'alembic', 'kiln']) {
            const D = DEVICES[dev];
            const list = RECIPES.filter((r) => r.device === dev);
            h += `<h3>${esc(D.name)}${deviceOpen(G, dev) ? '' : ` <span class="dim small">(opens at ${RANKS[D.rank].name})</span>`}</h3><div class="list">`;
            for (const r of list) {
                const known = G.recipesKnown.includes(r.id);
                if (known) h += this.recipeRow(r, false);
                else if (r.hidden) h += `<div class="rcp off">${icon('x')}<div class="mid"><b>??? (a secret recipe)</b><div>“${esc(r.hint)}” Try it in the Experiment tab.</div></div></div>`;
                else h += `<div class="rcp off">${icon(r.id)}<div class="mid"><b>${esc(ITEMS[r.id].name)}</b><div>Page ${ROMAN[r.page]} wakes when you become ${RANKS[r.page].name}.</div></div></div>`;
            }
            h += '</div>';
        }
        return h;
    }
    recipeRow(r, selectable = true) {
        const G = this.G, picks = autoPick(G, r);
        const need = r.need.map((n) => typeof n === 'string' ? `${icon(n, 'xs')} ${esc(name(n))}` : `<i>any ${n.cat}</i>`).join(' + ');
        return `<${selectable ? 'button' : 'div'} class="rcp${this.sel === r.id ? ' sel' : ''}${picks ? '' : ' off'}" data-rcp="${r.id}">${icon(r.id)}<div class="mid"><b>${esc(ITEMS[r.id].name)}</b>${r.out > 1 ? ` ×${r.out}` : ''}<div>${need}</div></div><div class="end">${aspects(r.asp)}<br>${picks ? '<span class="ok">ready</span>' : '<span class="dim">missing</span>'}</div></${selectable ? 'button' : 'div'}>`;
    }
    r_me() {
        const G = this.G;
        const R = RANKS[G.rank];
        const lo = levelXp(G.level), hi = levelXp(G.level + 1);
        let h = `<div class="friend"><img src="${portrait('apprentice')}" alt=""><div class="mid"><b>${esc(R.title)}</b><div>Level ${G.level} · ${G.xp} XP${G.level < 20 ? ` (next at ${hi})` : ''}</div><div class="bar"><s style="width:${G.level >= 20 ? 100 : ((G.xp - lo) / (hi - lo)) * 100}%"></s></div><div class="small dim">Day ${G.day} · ◈ ${G.silver} silver${G.partner ? ` · 💍 sweethearts with ${esc(FRIENDS[G.partner].name.split(' ')[0])}` : ''}</div></div></div>`;
        h += '<h3>Skills</h3>';
        const SK = { forage: 'More finds, finer finds.', alchemy: 'Finer brews, and sometimes an extra one.', wayfare: 'A quicker step.', charm: 'Friends warm to you faster.' };
        for (const s of SKILLS) {
            const k = G.skills[s], a = skillXp(k.lvl), b = skillXp(k.lvl + 1);
            h += `<div class="row"><div><b>${SKILL_NAMES[s]}</b> ${k.lvl}<div class="small dim">${SK[s]}</div></div><div style="width:40%"><div class="bar"><s style="width:${k.lvl >= 10 ? 100 : ((k.xp - a) / (b - a)) * 100}%"></s></div></div></div>`;
        }
        const st = trialStatus(G);
        if (st) {
            h += `<h3>The ${st.rank.name} trial</h3><p class="small">${esc(st.rank.trialText)}</p>`;
            h += st.goals.map((g) => `<div class="goal${g.done ? ' done' : ''}">${esc(g.text)}</div>`).join('');
            h += `<p class="small dim">Opens: ${esc(st.rank.opens)}</p>`;
        }
        h += `<h3>So far</h3><table><tr><td>Picked</td><td>${G.stats.picked}</td></tr><tr><td>Crafted</td><td>${G.stats.crafted}</td></tr><tr><td>Errands</td><td>${G.stats.quests}</td></tr><tr><td>Gifts</td><td>${G.stats.gifts}</td></tr><tr><td>Secret recipes</td><td>${G.stats.discovered}</td></tr><tr><td>Walked</td><td>${(G.stats.walked / 1000).toFixed(1)} leagues</td></tr></table>`;
        return h;
    }

    // ------------------------------------------------------------------ journal: friends and the herbarium
    r_journal() {
        const G = this.G;
        if (this.tab === 'herbarium') {
            const all = Object.values(ITEMS);
            const seen = all.filter((it) => G.seen[it.id]).length;
            let h = `<p class="dim small">${seen} of ${all.length} things found.</p><div class="grid">`;
            for (const it of all) {
                const s = G.seen[it.id];
                h += s ? `<button class="slot${this.sel === it.id ? ' sel' : ''}" data-item="${it.id}" title="${esc(it.name)}">${icon(it.id)}${it.rarity && it.rarity !== 'c' ? `<span class="r r-${it.rarity}"></span>` : ''}</button>` : '<div class="slot empty" title="Not found yet"><b>?</b></div>';
            }
            h += '</div>';
            if (this.sel && G.seen[this.sel]) h += this.detail(this.sel, 0);
            return h;
        }
        let h = '<div class="list">';
        for (const id of FRIEND_IDS) {
            const F = FRIENDS[id], f = G.friends[id];
            if (!f.met) { h += `<div class="friend"><img src="${portrait(id)}" alt="" style="filter:brightness(0.15)"><div class="mid"><b>???</b><div class="small dim">Someone lives ${{ oak: 'by the great oak in the Elderwood', garden: 'in a garden past the glade', ford: 'by the ford on Willowrun', stall: 'up in Cragside, by the cave', cove: 'on the shore at Saltmere Cove' }[F.home]}.</div></div></div>`; continue; }
            const known = Object.entries(f.known || {});
            const loves = known.filter(([, t]) => t === 'love').map(([k]) => icon(k, 'xs')).join('');
            const likes = known.filter(([, t]) => t === 'like').map(([k]) => icon(k, 'xs')).join('');
            const dis = known.filter(([, t]) => t === 'dislike').map(([k]) => icon(k, 'xs')).join('');
            const next = [2, 4, 6, 8, 10].find((s) => !f.scenes.includes(s));
            const hr = F.hours.map((m) => `${Math.floor(m / 60) % 12 || 12}${m % 60 ? ':' + String(m % 60).padStart(2, '0') : ''}${m < 720 ? 'am' : 'pm'}`).join('–');
            h += `<div class="friend"><img src="${portrait(id)}" alt=""><div class="mid"><b>${esc(F.name)}</b> <span class="small dim">${esc(F.title)}</span>${F.romance ? ' <span class="small" title="Could be more than a friend">🌹</span>' : ''}${G.partner === id ? ' 💍' : ''}
                <div>${heartsHtml(G, id)}</div>
                <div class="small dim">Out ${hr}${F.rainAllDay ? ' (all day in the rain)' : ''} · ${f.talked === G.day ? 'talked today ✔' : 'not seen today'} · ${f.gifted === G.day ? 'gift given ✔' : 'gift: not yet'}</div>
                ${loves ? `<div class="small">Loves ${loves}</div>` : ''}${likes ? `<div class="small">Likes ${likes}</div>` : ''}${dis ? `<div class="small">Dislikes ${dis}</div>` : ''}
                <div class="small dim">${next ? `Something to share at ${next}♥` : 'Every story shared.'}${F.romance && hearts(G, id) >= 8 && !f.dating && !G.partner ? ' · A Moonlit Locket might say what words can’t.' : ''}</div></div></div>`;
        }
        return h + '</div>';
    }

    // ------------------------------------------------------------------ the map
    r_map() {
        const G = this.G;
        return `<canvas id="map-canvas" width="768" height="768" aria-label="Map of Hazelmoor"></canvas>
            <div class="legend"><span>🧙 You</span><span>🏰 Tower</span><span style="color:#d0506a">● Friends out now</span>${spellOn(G, 'seeker') ? '<span style="color:#c060e0">✦ Rare finds (Seeker\'s Eye)</span>' : ''}</div>`;
    }
    drawMap() {
        const G = this.G, W = world(G);
        const cv = $('map-canvas');
        if (!cv) return;
        const x = cv.getContext('2d');
        const S = cv.width;
        if (G.zone !== 'over') {
            const C = W.caves[G.zone], k = S / C.size;
            x.fillStyle = '#1a1620'; x.fillRect(0, 0, S, S);
            x.fillStyle = G.zone === 'cave1' ? '#6a5a7a' : '#4a5a8a';
            for (let j = 0; j < C.h; j++) for (let i = 0; i < C.w; i++) if (!C.grid[j * C.w + i]) x.fillRect(i * C.cell * k, j * C.cell * k, C.cell * k + 1, C.cell * k + 1);
            const mark = (p, t, c) => { x.fillStyle = c; x.font = 'bold 26px Nunito, sans-serif'; x.textAlign = 'center'; x.fillText(t, p.x * k, p.z * k); };
            mark(C.entry, '⇧ Exit', '#fff0c0');
            if (G.zone === 'cave1') mark(C.far, '⇩ Down', '#9ac0ff');
            this.drawYou(x, G.player.x * k, G.player.z * k);
            return;
        }
        const k = S / W.size;
        if (!this._mapImg || this._mapSeed !== G.seed) {
            const N = W.n, img = x.createImageData(N, N);
            const BC = { [BIOME.GLADE]: [178, 206, 128], [BIOME.FOREST]: [124, 168, 104], [BIOME.DEEP]: [92, 138, 88], [BIOME.RIVER]: [110, 170, 200], [BIOME.BEACH]: [236, 222, 176], [BIOME.SEA]: [128, 184, 210], [BIOME.HILLS]: [188, 180, 140] };
            for (let i = 0; i < N * N; i++) {
                let c = BC[W.B[i]];
                if (W.PATH[i]) c = [200, 168, 120];
                if (!W.WALK[i] && W.B[i] !== BIOME.SEA && W.B[i] !== BIOME.RIVER) c = c.map((v) => v * 0.8);
                const sh = 1 - Math.min(0.25, W.H[Math.floor(i / N) * (N + 1) + (i % N)] * 0.008);
                img.data.set([c[0] * sh, c[1] * sh, c[2] * sh, 255], i * 4);
            }
            const off = document.createElement('canvas'); off.width = off.height = N;
            off.getContext('2d').putImageData(img, 0, 0);
            this._mapImg = off; this._mapSeed = G.seed;
        }
        x.imageSmoothingEnabled = true;
        x.drawImage(this._mapImg, 0, 0, S, S);
        const L = W.L;
        x.font = 'bold 20px Fraunces, Georgia, serif'; x.textAlign = 'center'; x.lineWidth = 4; x.strokeStyle = 'rgba(255,248,230,0.85)';
        const label = (p, t, dy = -14) => { x.fillStyle = '#4a2e14'; x.strokeText(t, p.x * k, p.z * k + dy); x.fillText(t, p.x * k, p.z * k + dy); };
        const dot = (p, c, r = 6) => { x.fillStyle = c; x.beginPath(); x.arc(p.x * k, p.z * k, r, 0, 7); x.fill(); };
        x.font = '28px serif'; x.fillText('🏰', L.tower.x * k, L.tower.z * k + 10);
        x.font = 'bold 18px Fraunces, Georgia, serif';
        label(L.tower, 'Hazel Tower', -22);
        const met = (id) => G.friends[id].met;
        label(L.oak, met('elowen') ? 'The Great Oak' : '?'); dot(L.oak, '#3a6a2a');
        label(L.garden, met('pip') ? "Pip's Garden" : '?'); dot(L.garden, '#c84a3a');
        label(L.ford, 'Willowrun Ford'); dot(L.ford, '#3a6a8a');
        label(L.stall, met('grubnik') ? "Grubnik's Stall" : 'Cragside'); dot(L.stall, '#8a5a3a');
        label(L.mouth, 'Glimmerdeep', 22); dot(L.mouth, '#2a2030', 7);
        label(L.cove, 'Saltmere Cove'); dot(L.cove, '#4a8aa8');
        label(L.tidepools, 'Tidepools'); dot(L.tidepools, '#4a8aa8', 4);
        label(L.stones, 'Standing Stones'); dot(L.stones, '#6a6a70');
        for (const id of FRIEND_IDS) { const s = npcState(G, id); if (s.present && met(id)) dot(s, '#d0506a', 8); }
        if (spellOn(G, 'seeker')) {
            x.fillStyle = '#c060e0'; x.font = 'bold 22px serif';
            for (const n of W.nodes) if (n.zone === 'over' && ITEMS[n.item].rarity === 'r' && G.nodes[n.id] !== G.day) x.fillText('✦', n.x * k, n.z * k + 8);
        }
        this.drawYou(x, G.player.x * k, G.player.z * k, G.player.face);
    }
    drawYou(x, px, pz, face = 0) {
        x.save(); x.translate(px, pz); x.rotate(-face + Math.PI);
        x.fillStyle = '#f2c14e'; x.strokeStyle = '#3a2c1c'; x.lineWidth = 3;
        x.beginPath(); x.moveTo(0, -14); x.lineTo(10, 10); x.lineTo(0, 5); x.lineTo(-10, 10); x.closePath(); x.fill(); x.stroke();
        x.restore();
    }

    // ------------------------------------------------------------------ the workshop
    r_workshop() {
        const G = this.G, dev = this.opts.device, D = DEVICES[dev];
        let h = `<h2>${esc(D.name)}</h2>`;
        const busy = G.devices[dev];
        if (busy) {
            const left = Math.ceil(busy.ready - absTime(G));
            h += `<div class="detail">${icon(busy.item, 'big')}<div><h3>${esc(ITEMS[busy.item].name)} ×${busy.n} ${stars(busy.q)}</h3>${left > 0 ? `<p>Working… ready in ${left >= 60 ? Math.floor(left / 60) + ' h ' : ''}${left % 60} min.</p>` : `<p class="ok">Ready!</p><div class="acts"><button class="btn primary" data-do="collect">Collect</button></div>`}</div></div>`;
            if (left > 0) return h + '<p class="dim small">Go and wander; it will keep.</p>';
        }
        h += `<p class="dim small">${dev === 'cauldron' ? 'Brew potions and spells.' : dev === 'mortar' ? 'Grind herbs, shells and stones into powders and pastes.' : dev === 'alembic' ? 'Distil essences. It takes an hour and a half.' : 'Fire crystals, salts and glass. It takes three hours.'} Uses your satchel and the pantry.</p>`;
        if (this.tab === 'experiment') return h + this.r_experiment();
        const list = RECIPES.filter((r) => r.device === dev && G.recipesKnown.includes(r.id));
        if (!list.length) return h + '<p>No recipes yet for this.</p>';
        if (!this.sel || !list.some((r) => r.id === this.sel)) this.sel = (list.find((r) => autoPick(G, r)) || list[0]).id;
        h += '<div class="list">' + list.map((r) => this.recipeRow(r)).join('') + '</div>';
        const r = RECIPE[this.sel], picks = autoPick(G, r);
        if (picks) {
            const ids = picks.map((k) => parseKey(k).id);
            h += `<div class="detail"><div style="flex:1"><h3>${esc(ITEMS[r.id].name)}</h3><div class="slots">${picks.map((k) => { const p = parseKey(k); return `<div class="slot">${icon(p.id)}<span class="q">${'★'.repeat(p.q)}</span></div>`; }).join('')}</div>
                <div>${aspects(aspectsOf(ids), r.asp)}</div><div class="acts"><button class="btn primary" data-do="craft">${D.verb}!</button></div><p class="small dim">Your finest ingredients go in first. Stir in the gold for a finer result.</p></div></div>`;
        } else {
            const missing = r.need.filter((n) => typeof n === 'string' && countItem(G, n) < r.need.filter((m) => m === n).length).map((n) => name(n));
            h += `<div class="detail"><div><h3>${esc(ITEMS[r.id].name)}</h3><p>Missing: ${missing.length ? esc([...new Set(missing)].join(', ')) : 'an ingredient of the right kind'}.</p><p class="small dim">${esc(whereFrom(r.need.find((n) => typeof n === 'string' && countItem(G, n) < 1) || r.id))}</p></div></div>`;
        }
        return h;
    }
    r_experiment() {
        const G = this.G, dev = this.opts.device, D = DEVICES[dev];
        this.exp ||= [];
        const box = {};
        for (const b of atHome(G) ? [G.bag, G.pantry] : [G.bag]) for (const k in b) box[k] = (box[k] || 0) + b[k];
        for (const k of this.exp) box[k]--;
        const keys = sortKeys(Object.keys(box).filter((k) => box[k] > 0 && ITEMS[parseKey(k).id].cat !== 'heirloom'));
        let h = `<p>Put in two to ${D.slots} things and see what happens. If nothing does, you keep them.</p><div class="slots">`;
        for (let i = 0; i < D.slots; i++) {
            const k = this.exp[i];
            h += k ? `<button class="slot" data-unexp="${i}">${icon(parseKey(k).id)}<span class="q">${'★'.repeat(parseKey(k).q)}</span></button>` : '<div class="slot empty"></div>';
        }
        h += `</div><div>${aspects(aspectsOf(this.exp.map((k) => parseKey(k).id)))}</div><div class="acts" style="margin:8px 0"><button class="btn primary" data-do="experiment"${this.exp.length < 2 ? ' disabled' : ''}>Try it!</button> <button class="btn" data-do="expclear">Empty</button></div>`;
        const secrets = RECIPES.filter((r) => r.device === dev && r.hidden && !G.recipesKnown.includes(r.id) && deviceOpen(G, dev));
        if (secrets.length) h += `<p class="small dim">Whispers in the margins: ${secrets.map((r) => `“${esc(r.hint)}”`).join(' ')}</p>`;
        h += `<div class="grid">${keys.map((k) => { const { id, q } = parseKey(k); return `<button class="slot" data-exp="${k}" title="${esc(ITEMS[id].name)}">${icon(id)}<span class="q">${'★'.repeat(q)}</span><span class="n">${box[k] > 1 ? box[k] : ''}</span></button>`; }).join('')}</div>`;
        return h;
    }
    async craft(dev, cmd) {
        const D = DEVICES[dev];
        this.ctx.audio.device(dev);
        const stirs = await this.ctx.stir.run(dev === 'cauldron' ? 'Stir!' : dev === 'mortar' ? 'Grind!' : dev === 'alembic' ? 'Tend the flame!' : 'Stoke the kiln!', dev === 'mortar' ? 1.2 : 1);
        const r = this.ctx.act({ ...cmd, stirs });
        if (r?.msg) this.ctx.ui.toast(`${r.item ? icon(r.item, 'sm') : ''} ${esc(r.msg)}`, r.ok ? 'gold' : '');
        if (r?.discovered) this.ctx.ui.toast(`📖 Discovered: <b>${esc(ITEMS[r.item].name)}</b>!`, 'gold');
        if (r?.ok) this.exp = [];
        void D;
        this.render();
    }

    // ------------------------------------------------------------------ the board
    r_board() {
        const G = this.G;
        let h = '<h2>The Errand Board</h2><div class="list">';
        G.board.forEach((p, i) => {
            const it = ITEMS[p.item], have = countItem(G, p.item, p.minQ);
            const from = p.from === 'orrin' ? 'Master Orrin' : FRIENDS[p.from].name.split(' ')[0];
            h += `<div class="post${p.done ? ' done' : ''}"><img class="face" src="${portrait(p.from)}" alt=""><div class="mid"><b>${esc(from)}</b> wants ${p.n}× ${icon(p.item, 'xs')} ${esc(it.name)}${p.minQ > 1 ? ' ' + '★'.repeat(p.minQ) + '+' : ''}
                <div class="small">◈ ${p.silver} · ${p.xp} XP${p.from !== 'orrin' ? ' · 💗' : ''} · you have ${have}</div></div>
                ${p.done ? '<b>✔ Done</b>' : `<button class="btn${have >= p.n ? ' primary' : ''}" data-deliver="${i}"${have >= p.n ? '' : ' disabled'}>Deliver</button>`}</div>`;
        });
        h += '</div><p class="small dim">New errands go up every morning. Errands from friends warm their hearts, too.</p>';
        return h;
    }

    // ------------------------------------------------------------------ the pantry chest
    r_chest() {
        this.tab = this.tab || 'pantry';
        const G = this.G;
        const pk = this.inv(G.pantry), bk = this.inv(G.bag);
        let h = '<h2>Pantry Chest</h2><h3>Your satchel</h3>';
        h += bk.length ? `<div class="grid">${bk.map((k) => `<button class="slot" data-stash="${k}" title="Put away">${icon(parseKey(k).id)}<span class="q">${'★'.repeat(parseKey(k).q)}</span><span class="n">${G.bag[k] > 1 ? G.bag[k] : ''}</span></button>`).join('')}</div><div class="acts" style="margin-top:8px"><button class="btn primary" data-do="stashall">Put everything away</button></div>` : '<p class="dim">Empty.</p>';
        h += '<h3>The shelf</h3>';
        h += pk.length ? `<div class="grid">${pk.map((k) => `<button class="slot" data-take="${k}" title="Take one">${icon(parseKey(k).id)}<span class="q">${'★'.repeat(parseKey(k).q)}</span><span class="n">${G.pantry[k] > 1 ? G.pantry[k] : ''}</span></button>`).join('')}</div>` : '<p class="dim">Bare.</p>';
        return h + '<p class="small dim">Tap a thing to move it. At the workshop, the pantry is used just like your satchel.</p>';
    }

    // ------------------------------------------------------------------ Grubnik's Wonder Wagon
    r_shop() {
        const G = this.G;
        let h = `<h2>Grubnik's Wonder Wagon</h2><p class="small dim">◈ ${G.silver} silver</p>`;
        if (this.tab === 'sell') {
            const keys = this.inv(G.bag).filter((k) => ITEMS[parseKey(k).id].cat !== 'heirloom');
            h += keys.length ? this.grid(keys, G.bag, { price: (k) => sellPrice(parseKey(k).id, parseKey(k).q) }) : '<p class="dim">Nothing in your satchel to sell.</p>';
            if (this.sel && G.bag[this.sel]) { const { id, q } = parseKey(this.sel); h += this.detail(id, q, `<button class="btn primary" data-do="sell">Sell 1 for ◈${sellPrice(id, q)}</button>${G.bag[this.sel] > 1 ? `<button class="btn" data-do="sellall">Sell all ${G.bag[this.sel]}</button>` : ''}`); }
            return h;
        }
        h += '<div class="list">' + shopStock(G).map((s, i) => s.upgrade
            ? `<div class="rcp"><span class="ico" style="--c:#8a5a3a"><i>🎒</i></span><div class="mid"><b>A bigger satchel</b><div>Holds ${s.upgrade} kinds of things.</div></div><button class="btn${G.silver >= s.price ? ' primary' : ''}" data-buy="${i}"${G.silver >= s.price ? '' : ' disabled'}>◈ ${s.price}</button></div>`
            : `<div class="rcp">${icon(s.item)}<div class="mid"><b>${esc(ITEMS[s.item].name)}</b><div>${esc(itemLine(s.item))}</div></div><button class="btn${G.silver >= s.price ? ' primary' : ''}" data-buy="${i}"${G.silver >= s.price ? '' : ' disabled'}>◈ ${s.price}</button></div>`).join('') + '</div>';
        return h + '<p class="small dim">New stock every day. "Everything guaranteed! Mostly!"</p>';
    }

    // ------------------------------------------------------------------ trades with a friend
    r_trade() {
        const G = this.G, id = this.opts.npc, F = FRIENDS[id], f = G.friends[id];
        let h = `<h2>Trade with ${esc(F.name.split(' ')[0])}</h2><div class="list">`;
        F.trades.forEach((t, i) => {
            const locked = hearts(G, id) < t.hearts, done = f.trades[i] === G.day;
            const can = !locked && !done && Object.entries(t.give).every(([it, n]) => countItem(G, it) >= n);
            h += `<div class="rcp${locked ? ' off' : ''}"><div class="mid">${Object.entries(t.give).map(([it, n]) => `${n}× ${icon(it, 'xs')} ${esc(name(it))}`).join(', ')} → <b>${Object.entries(t.get).map(([it, n]) => `${n}× ${icon(it, 'xs')} ${esc(name(it))}`).join(', ')}</b><div>${locked ? `Needs ${t.hearts}♥` : done ? 'Traded today' : 'Once a day'}</div></div>${locked ? '🔒' : `<button class="btn${can ? ' primary' : ''}" data-trade="${i}"${can ? '' : ' disabled'}>Trade</button>`}</div>`;
        });
        return h + '</div>';
    }

    // ------------------------------------------------------------------ clicks
    click(e) {
        const t = e.target.closest('[data-key],[data-do],[data-rcp],[data-item],[data-deliver],[data-stash],[data-take],[data-buy],[data-trade],[data-exp],[data-unexp]');
        if (!t) return;
        const G = this.G, au = this.ctx.audio;
        const d = t.dataset;
        au.ui('click');
        if (d.key) { this.sel = this.sel === d.key ? null : d.key; return this.render(); }
        if (d.rcp) { this.sel = d.rcp; return this.render(); }
        if (d.item) { this.sel = d.item; return this.render(); }
        if (d.deliver) return this.act({ t: 'deliver', idx: +d.deliver });
        if (d.stash) return this.act({ t: 'stash', key: d.stash });
        if (d.take) { const r = this.ctx.act({ t: 'take', key: d.take, n: 1 }); if (!r.ok && r.msg) this.ctx.ui.toast(esc(r.msg)); return this.render(); }
        if (d.buy) return this.act({ t: 'buy', idx: +d.buy });
        if (d.trade) return this.act({ t: 'trade', npc: this.opts.npc, idx: +d.trade });
        if (d.exp) { if (this.exp.length < DEVICES[this.opts.device].slots) this.exp.push(d.exp); return this.render(); }
        if (d.unexp) { this.exp.splice(+d.unexp, 1); return this.render(); }
        switch (d.do) {
            case 'drink': { const r = this.act({ t: 'drink', key: this.sel }); if (r.ok) this.sel = null; break; }
            case 'stash': this.act({ t: 'stash', key: this.sel }); this.sel = null; break;
            case 'stashall': this.act({ t: 'stash' }); break;
            case 'take': this.act({ t: 'take', key: this.sel, n: 1 }); break;
            case 'takeall': this.act({ t: 'take', key: this.sel }); this.sel = null; break;
            case 'pick': { const k = this.sel, cb = this.opts.pick; this.ctx.ui.onClose.panel = null; this.ctx.ui.closeScreen('panel'); cb(k); break; }
            case 'collect': this.act({ t: 'collect', device: this.opts.device }); break;
            case 'craft': this.craft(this.opts.device, { t: 'craft', recipe: this.sel }); break;
            case 'experiment': this.craft(this.opts.device, { t: 'experiment', device: this.opts.device, picks: [...this.exp] }); break;
            case 'expclear': this.exp = []; this.render(); break;
            case 'sell': this.act({ t: 'sell', key: this.sel, n: 1 }); if (!G.bag[this.sel]) this.sel = null; break;
            case 'sellall': this.act({ t: 'sell', key: this.sel, n: G.bag[this.sel] }); this.sel = null; break;
            default: break;
        }
    }
}
export { heartsHtml as hearts, FRIENDSHIP, HEART, ASPECT_NAMES, RARITY_NAMES, keyOf, fills, aspectsMet };
