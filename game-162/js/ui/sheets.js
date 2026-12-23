// SAGEBOUND — full-screen sheets: the party menu (status, equipment, skill trees, glyphs, items, jobs, chronicle),
// every shop counter in Hearthmere and the outposts, the farm, the pier, the market, and making your first hero.

import { h, icon, portrait, spriteEl, itemIcon, nameOf, gearLabel, fmt, bar, opt } from './dom.js';
import { CLASSES, BASE_CLASSES, HERO_NAMES, SUB_UNLOCK } from '../sim/data/classes.js';
import { ABILITIES, GLYPHS, EL_COLOR, EL_NAME } from '../sim/data/skills.js';
import { ITEMS, EQUIP, RARITY, CROPS, GEMS, GEM_GRADE, TIER_ORE, AFFIXES } from '../sim/data/items.js';
import { MONSTERS } from '../sim/data/monsters.js';
import { CRAFTS, MEALS, MASTERWORK } from '../sim/data/recipes.js';
import { TOWNS, SHOP_SCENE, SHOPKEEPERS, DOORS, SAGES, SAGE_ORDER, FISH_SPOTS, MARKET_GOODS, PLOTS, SHARD_SHOP, GIFTS, DUNGEONS } from '../sim/data/regions.js';
import { GREETINGS, LORE } from '../sim/data/story.js';
import { life as L, HERO_CLASSES, fishSpots } from '../sim/game.js';
import { heroStats, heroAbilities, abilityCost, canWear, gearPower, nodeState, classUnlocked, subUnlocked, canGlyph, xpNext, cpNext, STATS, MAX_PARTY } from '../sim/party.js';
import { count, gearBy, wornBy, gearValue, sagesFreed, shopTier, gearName } from '../sim/core.js';
import { quest } from '../sim/quest.js';
import { heroLook } from '../view/view.js';
import { ATLAS } from '../view/atlas.js';

const STAT_NAME = { hp: 'HP', mp: 'MP', atk: 'ATK', def: 'DEF', mag: 'MAG', res: 'RES', agi: 'AGI', luk: 'LUK' };

export class Sheets {
    constructor(ui) {
        this.ui = ui;
        this.host = h('div.screen#sheet', { hidden: true });
        this.root = h('div.sheet');
        this.host.append(this.root);
        document.body.append(this.host);
        this.host.addEventListener('pointerdown', (e) => { if (e.target === this.host && !this.modal) this.close(); });
        this.stack = [];
        this.tab = {};
    }
    get G() { return this.ui.G; }
    get open() { return !this.host.hidden; }
    act(cmd, okMsg = null) {
        const r = this.ui.act(cmd);
        if (typeof r === 'string' && r !== 'ok' && FAIL[r]) { this.ui.toast(FAIL[r]); this.ui.audio.blip('nope'); }
        else if (okMsg && (r === 'ok' || (r && typeof r === 'object'))) this.ui.toast(okMsg);
        this.redraw();
        return r;
    }

    // ------------------------------------------------------------------ the stack
    push(build) { this.stack.push(build); this.host.hidden = false; this.redraw(true); }
    back() {
        if (this.modal) return;
        this.stack.pop();
        if (!this.stack.length) this.close(); else this.redraw(true);
    }
    close() {
        this.modal = false;
        this.host.hidden = true;
        this.stack = [];
        this.root.textContent = '';
        if (this.G?.shop) this.ui.act({ t: 'close' });
        this.ui.sig = '';
    }
    redraw(top = false) {
        if (!this.stack.length) return;
        const y = this.root.scrollTop;
        const focusKey = document.activeElement?.dataset?.k;
        this.root.textContent = '';
        const body = this.stack[this.stack.length - 1]();
        this.root.append(body);
        // a screen may bring its own foot (the creation sheet's Begin); `modal` screens can't be dismissed
        this.modal = !!body.modal;
        this.root.append(h('div.sheet-foot', body.foot || h('button.btn.primary', { onclick: () => { this.ui.audio.blip('back'); this.back(); } }, this.stack.length > 1 ? 'Back' : 'Close')));
        if (!top) this.root.scrollTop = y;
        else this.root.scrollTop = 0;
        const again = focusKey ? this.root.querySelector(`[data-k="${focusKey}"]`) : null;
        if (again) again.focus({ preventScroll: true });
        else if (top && this.ui.input.lastDevice !== 'touch') { const f = this.root.querySelector('.opt:not([disabled]), .tab, .btn'); if (f) f.focus({ preventScroll: true }); }
    }
    frame() { /* sheets are event-driven */ }
    tabs(key, list, pick) {
        const cur = this.tab[key] && list.some(([k]) => k === this.tab[key]) ? this.tab[key] : list[0][0];
        this.tab[key] = cur;
        const bar = h('div.tabs', list.map(([k, label]) => h(`button.tab${k === cur ? '.on' : ''}`, { 'data-k': `tab-${key}-${k}`, onclick: () => { this.tab[key] = k; this.ui.audio.blip('move'); this.redraw(); } }, label)));
        return [bar, pick(cur)];
    }

    // ------------------------------------------------------------------ first hero
    openCreate() {
        const st = { name: HERO_NAMES[(Math.random() * HERO_NAMES.length) | 0], cls: 'fighter', sex: 'm' };
        this.push(() => {
            const input = h('input', { type: 'text', value: st.name, maxlength: '12', 'aria-label': 'Name', oninput: (e) => { st.name = e.target.value; } });
            const C = CLASSES[st.cls];
            const kids = [
                h('h2', 'Who answered Maribel\'s letter?'),
                h('div.row', h('span', 'Name'), input),
                h('div.row', h('span', 'Look'), h('div.row2', ['m', 'f'].map((s) => h(`button.tab${st.sex === s ? '.on' : ''}`, { onclick: () => { st.sex = s; this.redraw(); } }, spriteEl(`${st.cls}_${s}`, 40))))),
                h('h3', 'Class'),
                h('div.cols', BASE_CLASSES.map((c) => opt({ icon: spriteEl(`${c}_${st.sex}`, 36), label: CLASSES[c].name, sub: CLASSES[c].role, cls: st.cls === c ? 'sel' : '', onclick: () => { st.cls = c; this.redraw(); } }))),
                h('p.small', h('b', C.name), ': ', C.desc, ' ', h('span.dim', `Weapons: ${C.weapons.join(', ')} · ${C.armor} armour`)),
            ];
            const begin = () => {
                const name = (st.name || 'Hero').trim().slice(0, 12) || 'Hero';
                this.stack = [];
                this.modal = false;
                this.host.hidden = true;
                this.ui.act({ t: 'create', name, cls: st.cls, look: `${st.cls}_${st.sex}` });
            };
            const body = h('div', ...kids);
            body.modal = true;
            body.foot = h('button.btn.primary', { 'data-k': 'begin', onclick: begin }, 'Begin the journey ▶');
            return body;
        });
    }

    // ------------------------------------------------------------------ the party menu
    openMenu() {
        this.push(() => {
            const G = this.G;
            const [bar, body] = this.tabs('menu', [['quest', 'Quest'], ['party', 'Party'], ['items', 'Items'], ['jobs', 'Jobs'], ['chron', 'Chronicle'], ['sys', 'System']], (t) => {
                if (t === 'quest') return this.questView();
                if (t === 'party') return this.partyList();
                if (t === 'items') return this.itemList();
                if (t === 'jobs') return this.jobList(false);
                if (t === 'chron') return this.chronicle();
                return this.system();
            });
            return h('div', h('div.mhead', h('h2', `Day ${G.day} · ${fmt(G.gold)} G`), h('span.sages', `${sagesFreed(G)} of 6 sages freed`)), bar, body);
        });
    }
    /** The current quest: the story so far in a line, and what to do next, ticked off as it is done. */
    questView() {
        const q = quest(this.G);
        if (!q) return h('div');
        const next = q.steps.find((x) => !x.done);
        return h('div.quest',
            h('div.quest-kicker', 'Current quest'),
            h('h3', q.title),
            h('p', q.text),
            h('ul.steps', q.steps.map((x) => h(`li${x.done ? '.done' : x === next ? '.next' : ''}`, h('span.tick', x.done ? '✓' : x === next ? '▶' : '·'), h('span', x.text)))),
            h('p.small.dim', 'Lost? Maribel at the inn always has news, and the Jobs tab lists the guild work you have taken on.'));
    }
    partyList() {
        const G = this.G;
        const box = h('div.list');
        box.append(this.bestBar(null));
        for (const id of G.party) box.append(this.heroRow(G.heroes.find((x) => x.id === id), true));
        const bench = G.heroes.filter((x) => !G.party.includes(x.id));
        if (bench.length) { box.append(h('h3', 'In reserve (they earn a third of the XP)')); for (const x of bench) box.append(this.heroRow(x, false)); }
        if (G.meal) box.append(h('div.small.good', `Meal: ${nameOf(G.meal.id)} · ${G.meal.left} battles left`));
        return box;
    }
    heroRow(x, active) {
        const G = this.G;
        const s = heroStats(G, x);
        return opt({
            icon: spriteEl(heroLook(x), 36),
            label: h('span', x.name, ' ', h('span.dim.small', `Lv ${x.lv} ${CLASSES[x.main].name}${x.sub ? ' / ' + CLASSES[x.sub].name : ''}`)),
            sub: h('span', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginTop: '3px' } }, h('span', bar(x.hp, s.hp), `${x.hp}/${s.hp}`), h('span', bar(x.mp, s.mp, 'mp'), `${x.mp}/${s.mp}`)),
            right: active ? '' : 'reserve', go: true,
            onclick: () => this.push(() => this.heroPage(x.id)),
        });
    }
    heroPage(hid) {
        const G = this.G;
        const x = G.heroes.find((q) => q.id === hid);
        if (!x) return h('div', 'Gone.');
        const s = heroStats(G, x);
        const head = h('div.hero-card', spriteEl(heroLook(x), 56), h('div',
            h('h2', x.name), h('div.small', `Level ${x.lv} · ${CLASSES[x.main].name} ${x.cls[x.main].lv}${x.sub ? ` / ${CLASSES[x.sub].name} ${x.cls[x.sub]?.lv}` : ''}`),
            h('div.small', bar(x.xp, xpNext(x.lv), 'xp'), `XP ${fmt(x.xp)} / ${fmt(xpNext(x.lv))}`)));
        const [tb, body] = this.tabs('hero', [['stat', 'Status'], ['eq', 'Equip'], ['tree', 'Skills'], ['glyph', 'Glyphs']], (t) => {
            if (t === 'stat') return this.statusTab(x, s);
            if (t === 'eq') return this.equipTab(x);
            if (t === 'tree') return this.treeTab(x);
            return this.glyphTab(x, s);
        });
        return h('div', head, tb, body);
    }
    statusTab(x, s) {
        const G = this.G;
        const box = h('div');
        box.append(h('div.stat', STATS.map((k) => h('span', h('b', STAT_NAME[k]), ' ', k === 'hp' ? `${x.hp}/${s.hp}` : k === 'mp' ? `${x.mp}/${s.mp}` : s[k]))));
        box.append(h('div.small', `Critical ${Math.round(s.crit * 100)}%${s.el ? ` · weapon element ${EL_NAME[s.el]}` : ''}`));
        const pass = Object.entries(s.P).filter(([k, v]) => v && typeof v === 'number' && !STATS.includes(k)).map(([k, v]) => `${k} ${v < 1 ? Math.round(v * 100) + '%' : v}`);
        if (pass.length) box.append(h('div.small.dim', 'Passives: ', pass.join(' · ')));
        box.append(h('h3', 'Classes trained'));
        box.append(h('div.list', Object.entries(x.cls).map(([c, r]) => h('div.small', `${CLASSES[c].name} ${r.lv}`, ' ', h('span.dim', `${r.sp} skill point${r.sp === 1 ? '' : 's'} · CP ${r.cp}/${cpNext(r.lv)}`)))));
        const abs = heroAbilities(G, x).filter((a) => a !== 'attack');
        box.append(h('h3', 'Abilities'));
        box.append(h('div.small', abs.map((a) => h('span.chip', { style: { color: ABILITIES[a].el ? EL_COLOR[ABILITIES[a].el] : null } }, ABILITIES[a].name)) ));
        if (G.loc.at === 'town') {
            const i = G.party.indexOf(x.id);
            if (i >= 0) box.append(h('div.row2', { style: { marginTop: '8px' } },
                h('button.btn.sm', { disabled: i === 0, onclick: () => this.act({ t: 'swap', hid: x.id, dir: -1 }) }, '▲ Earlier'),
                h('button.btn.sm', { disabled: i === G.party.length - 1, onclick: () => this.act({ t: 'swap', hid: x.id, dir: 1 }) }, '▼ Later'),
                h('span.small.dim', 'The first hero leads on the map.')));
        }
        return box;
    }
    // Two buttons: equip the best gear on one hero, or on the whole party (hid null: the whole party only).
    bestBar(hid) {
        const G = this.G;
        const x = hid != null ? G.heroes.find((q) => q.id === hid) : null;
        const run = (cmd, who) => {
            const r = this.act(cmd);
            if (r && typeof r === 'object') this.ui.toast(r.changed ? `${who}: ${r.changed} piece${r.changed === 1 ? '' : 's'} changed.` : `${who}: already wearing the best you have.`);
        };
        return h('div.bestbar',
            x ? h('button.btn.sm.act', { type: 'button', disabled: !!G.battle, onclick: () => run({ t: 'autoequip', hid: x.id }, x.name) }, icon('sword', 20), ` Equip best: ${x.name}`) : null,
            h('button.btn.sm.act', { type: 'button', disabled: !!G.battle, onclick: () => run({ t: 'autoequip', all: true }, 'The party') }, icon('heavy', 20), ' Equip best: whole party'));
    }
    equipTab(x) {
        const G = this.G;
        const box = h('div.list');
        box.append(this.bestBar(x.id));
        for (const slot of ['weapon', 'armor', 'acc']) {
            const g = x.eq[slot] != null ? gearBy(G, x.eq[slot]) : null;
            box.append(opt({
                icon: g ? itemIcon(g.id) : icon('mat'), label: h('span', h('span.dim.small', `${slot === 'acc' ? 'Accessory' : slot === 'weapon' ? 'Weapon' : 'Armour'}: `), g ? gearLabel(g) : '—'),
                sub: g ? gearDesc(g) : null, go: true, onclick: () => this.push(() => this.pickGear(x.id, slot)),
            }));
        }
        return box;
    }
    pickGear(hid, slot) {
        const G = this.G;
        const x = G.heroes.find((q) => q.id === hid);
        const cur = x.eq[slot] != null ? gearBy(G, x.eq[slot]) : null;
        const list = G.gear.filter((g) => EQUIP[g.id].slot === slot).sort((a, b) => gearPower(b) - gearPower(a) || b.rar - a.rar);
        const box = h('div.list');
        box.append(h('h2', `${x.name}: ${slot === 'acc' ? 'accessory' : slot}`));
        if (cur) box.append(opt({ label: 'Take it off', onclick: () => { this.act({ t: 'equip', hid, slot, uid: null }); this.back(); } }));
        for (const g of list) {
            const ok = canWear(x, g);
            const who = wornBy(G, g.uid);
            const whoName = who ? G.heroes.find((q) => q.id === who)?.name : null;
            const diff = slot !== 'acc' && cur ? Math.round(gearPower(g) - gearPower(cur)) : null;
            box.append(opt({
                icon: itemIcon(g.id), label: gearLabel(g), sub: h('span', gearDesc(g), !ok ? h('span.bad', ' · cannot wear') : '', whoName ? h('span.dim', ` · worn by ${whoName}`) : ''),
                right: diff != null ? h('span', { cls: diff > 0 ? 'good' : diff < 0 ? 'bad' : 'dim' }, diff > 0 ? `+${diff}` : String(diff)) : '',
                disabled: !ok || g === cur, onclick: () => { this.act({ t: 'equip', hid, slot, uid: g.uid }); this.back(); },
            }));
        }
        if (!list.length) box.append(h('div.dim', 'Nothing to wear here yet.'));
        return box;
    }
    treeTab(x) {
        const classes = Object.keys(x.cls);
        const box = h('div');
        const [tb, body] = this.tabs(`tree${x.id}`, classes.map((c) => [c, `${CLASSES[c].name} ${x.cls[c].lv}`]), (c) => {
            const C = CLASSES[c];
            const r = x.cls[c];
            const wrap = h('div');
            wrap.append(h('div.small', h('b', `${r.sp} skill point${r.sp === 1 ? '' : 's'}`), h('span.dim', ` · a node costs its tier · ${c === x.main ? 'main class' : c === x.sub ? 'sub class (actives usable)' : 'trained (passives stay on)'}`)));
            const branches = [0, 1, 2];
            const grid = h('div.tree');
            for (const br of branches) {
                const col = h('div.list');
                for (const n of C.tree.filter((q) => q.br === br).sort((a, b) => a.tier - b.tier)) {
                    const st = nodeState(x, c, n);
                    const A = n.kind === 'act' ? ABILITIES[n.ab] : null;
                    col.append(h(`button.node.${st}`, { 'data-k': `node-${n.id}`, disabled: st !== 'open', onclick: () => { if (this.act({ t: 'learn', hid: x.id, c, node: n.id }) === 'ok') { this.ui.audio.blip('ok'); this.ui.toast(`${x.name} learned ${n.name}!`); } } },
                        h('b', n.name, A?.el ? h('span', { style: { color: EL_COLOR[A.el] } }, ' ●') : ''),
                        h('span.small', A ? `${A.mp ? A.mp + ' MP · ' : ''}${A.desc || ''}` : n.desc), h('span.small.dim', ` · T${n.tier}${st === 'learned' ? ' ✓' : st === 'locked' ? ` · class Lv ${(C.adv ? [0, 1, 10, 22] : [0, 1, 8, 16, 26])[n.tier]}` : ''}`)));
                }
                grid.append(col);
            }
            wrap.append(grid);
            return wrap;
        });
        box.append(tb, body);
        return box;
    }
    glyphTab(x, s) {
        const G = this.G;
        const spells = heroAbilities(G, x).filter((a) => canGlyph(a));
        const box = h('div');
        box.append(h('p.small.dim', `Each spell holds ${s.glyphSlots} glyph${s.glyphSlots > 1 ? 's' : ''}. Inscribing uses up a glyph scroll; erasing is free but the scroll is lost.`));
        if (!spells.length) { box.append(h('div.dim', 'No spells to inscribe yet.')); return box; }
        const have = Object.keys(G.inv).filter((id) => id.startsWith('glyph_') && GLYPHS[id.slice(6)]);
        const list = h('div.list');
        for (const a of spells) {
            const gl = x.glyphs[a] || [];
            list.append(opt({
                label: h('span', { style: { color: ABILITIES[a].el ? EL_COLOR[ABILITIES[a].el] : null } }, ABILITIES[a].name),
                sub: gl.length ? gl.map((g) => GLYPHS[g].name).join(' · ') : 'no glyphs', right: `${abilityCost(G, x, a)} MP`,
                onclick: () => this.push(() => {
                    const b = h('div.list');
                    b.append(h('h2', ABILITIES[a].name), h('p.small', ABILITIES[a].desc || ''));
                    (x.glyphs[a] || []).forEach((g, i) => b.append(opt({ icon: icon('rune'), label: `Erase ${GLYPHS[g].name}`, sub: GLYPHS[g].desc, onclick: () => this.act({ t: 'erase', hid: x.id, ab: a, i }) })));
                    for (const id of have) {
                        const g = id.slice(6);
                        b.append(opt({ icon: icon('rune'), label: `Inscribe ${GLYPHS[g].name}`, sub: GLYPHS[g].desc, right: `×${count(G, id)}`, onclick: () => this.act({ t: 'inscribe', hid: x.id, ab: a, glyph: g }, `${GLYPHS[g].name} inscribed.`) }));
                    }
                    if (!have.length) b.append(h('div.dim', 'You have no glyph scrolls. The Arcanum sells and makes them.'));
                    return b;
                }),
            }));
        }
        box.append(list);
        return box;
    }
    itemList() {
        const G = this.G;
        const cats = [['use', 'Use'], ['meal', 'Meals'], ['mat', 'Materials'], ['crop', 'Farm & fish'], ['trade', 'Goods'], ['gear', 'Gear']];
        const [tb, body] = this.tabs('items', cats, (c) => {
            const box = h('div.list');
            if (c === 'gear') {
                for (const g of G.gear.slice().sort((a, b) => EQUIP[a.id].slot.localeCompare(EQUIP[b.id].slot) || gearPower(b) - gearPower(a))) {
                    const who = wornBy(G, g.uid);
                    box.append(opt({ icon: itemIcon(g.id), label: gearLabel(g), sub: gearDesc(g), right: who ? h('span.dim', G.heroes.find((q) => q.id === who)?.name) : '' }));
                }
                return box;
            }
            const ids = Object.keys(G.inv).filter((id) => {
                const cat = ITEMS[id]?.cat;
                if (c === 'use') return cat === 'use' || cat === 'key' || cat === 'rod' || cat === 'bait';
                if (c === 'crop') return ['crop', 'seed', 'fish', 'meat', 'ingr'].includes(cat);
                if (c === 'mat') return cat === 'mat' || cat === 'junk';
                return cat === c;
            }).sort();
            for (const id of ids) {
                const it = ITEMS[id];
                const usable = (it.cat === 'use' && !it.dmg && !it.escape) || it.cat === 'meal';
                box.append(opt({ icon: itemIcon(id), label: it.name, sub: it.desc || (it.meal ? mealDesc(it) : null), right: `×${count(G, id)}`, disabled: !usable, onclick: () => this.useItem(id) }));
            }
            if (!ids.length) box.append(h('div.dim', 'Nothing here.'));
            return box;
        });
        return h('div', tb, body);
    }
    useItem(id) {
        const it = ITEMS[id];
        const G = this.G;
        if (it.meal || it.field) { this.act({ t: 'use', id }, it.meal ? `The party eats ${it.name}.` : null); return; }
        this.push(() => h('div.list', h('h2', `Use ${it.name} on…`), G.party.map((hid) => {
            const x = G.heroes.find((q) => q.id === hid);
            const s = heroStats(G, x);
            return opt({ icon: spriteEl(heroLook(x), 32), label: x.name, sub: `HP ${x.hp}/${s.hp} · MP ${x.mp}/${s.mp}`, onclick: () => { this.act({ t: 'use', id, hid }); if (!count(this.G, id)) this.back(); } });
        })));
    }
    jobList(board) {
        const G = this.G;
        const box = h('div.list');
        box.append(h('div.small.dim', `Guild rank: ${L.RANKS[G.rank]} (${G.rankPts} jobs) · shop discount ${Math.round(Math.min(0.2, G.rank * 0.02) * 100)}%`));
        const qs = board ? G.quests : G.quests.filter((q) => q.taken);
        for (const q of qs) {
            const ready = L.questReady(G, q);
            const what = q.kind === 'hunt' ? `Hunt ${q.n} ${MONSTERS[q.target].name}` : `Bring ${q.n} ${nameOf(q.target)}`;
            const prog = q.kind === 'hunt' ? `${q.have}/${q.n}` : `${Math.min(count(G, q.target), q.n)}/${q.n}`;
            box.append(opt({
                icon: q.kind === 'hunt' ? icon('sword') : itemIcon(q.target), label: what, sub: `Reward ${fmt(q.gold)} G${q.item ? ` + ${nameOf(q.item)}` : ''}${q.taken ? ` · ${prog}` : ''}`,
                right: ready ? h('span.good', 'Turn in') : q.taken ? 'taken' : board ? 'Take' : '',
                disabled: !board || (q.taken && !ready),
                onclick: () => this.act(ready ? { t: 'turnIn', id: q.id } : { t: 'takeQuest', id: q.id }),
            }));
        }
        if (!qs.length) box.append(h('div.dim', board ? 'No work today.' : 'No jobs taken. The Guild board has work.'));
        return box;
    }
    chronicle() {
        const G = this.G;
        const [tb, body] = this.tabs('chron', [['sages', 'Sages'], ['mon', 'Bestiary'], ['lore', 'Lore'], ['fish', 'Fish & crops'], ['rec', 'Records']], (t) => {
            const box = h('div.list');
            if (t === 'sages') {
                for (const d of SAGE_ORDER) {
                    const S = SAGES[d];
                    const free = G.sages[d];
                    box.append(h('div.hero-card', portrait(S.portrait, 48), h('div', h('b', free ? `${S.name}, ${S.title}` : '???'), h('div.small', free ? `Gift: ${GIFTS[S.gift].name}. ${GIFTS[S.gift].desc}` : `Sealed in ${DUNGEONS[d].name}.`))));
                }
                return box;
            }
            if (t === 'mon') {
                const all = Object.values(MONSTERS).filter((m) => !m.hidden);
                box.append(h('div.small.dim', `${Object.keys(G.dex.mon).length} of ${all.length} defeated`));
                const grid = h('div.cols');
                for (const m of all) {
                    const n = G.dex.mon[m.id] || 0;
                    grid.append(h('div.opt', { style: { cursor: 'default' } }, n ? spriteEl(m.id, 32) : h('span', { style: { width: '32px' } }, '?'), h('span.grow', n ? m.name : '???', n ? h('span.sub', `×${n}${G.dex.scan[m.id] ? ' · ' + [m.weak?.length ? 'weak ' + m.weak.map((e) => EL_NAME[e]).join('/') : ''].join('') : ''}`) : null)));
                }
                box.append(grid);
                return box;
            }
            if (t === 'lore') {
                box.append(h('div.small.dim', `${Object.keys(G.dex.lore).length} of ${LORE.length} pages found (shelves, chests, the Athenaeum)`));
                LORE.forEach(([title, text], i) => box.append(G.dex.lore[i] ? h('div', h('b', title), h('p.small', text)) : h('div.dim', '— a missing page —')));
                return box;
            }
            if (t === 'fish') {
                const fish = Object.values(ITEMS).filter((i) => i.cat === 'fish');
                box.append(h('div.small.dim', `${Object.keys(G.dex.fish).length} of ${fish.length} fish caught`));
                box.append(h('div.cols', fish.map((f) => h('div.small', G.dex.fish[f.id] ? `${f.icon || '🐟'} ${f.name} ×${G.dex.fish[f.id]}` : '— ? —'))));
                box.append(h('h3', 'Harvests'));
                box.append(h('div.cols', Object.keys(CROPS).map((c) => h('div.small', G.dex.crops[c] ? `${nameOf(c)} ×${G.dex.crops[c]}` : '— ? —'))));
                box.append(h('h3', 'Recipes cooked'));
                box.append(h('div.cols', MEALS.filter((m) => m.id !== 'mystery_stew').map((m) => h('div.small', G.cook[m.id] ? `${m.name} ×${G.cook[m.id]}` : '— ? —'))));
                return box;
            }
            const S = G.stats;
            const rows = [['Days', G.day], ['Battles won', `${S.wins} of ${S.battles}`], ['Times fallen', S.wipes], ['Steps', S.steps], ['Chests', S.chests], ['Traps sprung', S.traps], ['Puzzles solved', S.puzzles],
                ['Reactions', S.reactions], ['Best resonance', S.maxReso], ['Deepest Echo floor', S.deepest], ['Forged', `${S.forged} (best +${S.maxPlus})`], ['Crafted', S.crafted], ['Meals cooked', S.cooked], ['Harvests', S.harvests], ['Fish caught', S.fish], ['Goods traded', `${S.traded} (${fmt(S.tradeGold)} G sold)`], ['Jobs done', S.quests]];
            box.append(h('table', rows.map(([k, v]) => h('tr', h('td.dim', k), h('td', String(v))))));
            const rec = Object.entries(G.records.endless);
            if (rec.length) box.append(h('div.small', 'Echo Depths: ', rec.map(([d, f]) => `${DUNGEONS[d].name} B${f}`).join(' · ')));
            return box;
        });
        return h('div', tb, body);
    }
    system() {
        return h('div.list',
            this.ui.onCloud && opt({ label: '☁️ Cloud Save', onclick: this.ui.onCloud }),
            opt({ label: 'Settings', onclick: () => this.ui.openScreen('settings') }),
            opt({ label: 'How to Play', onclick: () => this.ui.openScreen('howto') }),
            opt({ label: 'Save & quit to title', onclick: () => { this.close(); this.ui.onQuit(); } }));
    }

    // ------------------------------------------------------------------ shops
    openShop() {
        const G = this.G;
        const shop = G.shop;
        const town = G.loc.town;
        const greet = GREETINGS[shop];
        if (greet && !this.greeted?.[`${town}:${shop}`]) { this.greeted = { ...(this.greeted || {}), [`${town}:${shop}`]: true }; if (greet.vo) this.ui.audio.say(greet.vo); }
        this.push(() => {
            const G2 = this.G;
            if (!G2.shop) return h('div');
            const scene = SHOP_SCENE[shop];
            const r = ATLAS.scenes.includes(scene) ? scene : null;
            const title = town === 'hearthmere' ? (Object.values(DOORS).find((d) => d.shop === shop)?.name || shop) : `${TOWNS[town].name}: ${shop === 'trading' ? 'Market' : shop === 'docks' ? FISH_SPOTS[TOWNS[town].fish].name : SHOPKEEPERS[shop] || 'Shop'}`;
            const head = h('div.shop-head', r ? h('div.scene-art', { style: { backgroundImage: `url(art/${r}.webp)` } }) : null,
                h('div.greet', h('h2', title), h('div.small', greet && town === 'hearthmere' ? `“${greet.text}”` : ''), h('div.small.gold', `${fmt(G2.gold)} G`)));
            return h('div', head, this.shopBody(shop, town));
        });
    }
    shopBody(shop, town) {
        switch (shop) {
            case 'inn': return this.inn();
            case 'guild': return this.guild();
            case 'kitchen': return this.kitchen();
            case 'workshop': return this.workshop();
            case 'smithy': return this.smithy(town);
            case 'arcanum': return this.arcanum(town);
            case 'apothecary': return this.apothecary();
            case 'trading': return this.market(town);
            case 'bell': return this.chronicle();
            case 'farm': return this.farm();
            case 'docks': return this.docks(town);
            default: return this.storeTabs(shop, town);
        }
    }
    buyRow(id, shop, town) {
        const G = this.G;
        const p = L.buyPrice(G, id);
        const E = EQUIP[id];
        const it = ITEMS[id];
        const sub = E ? `${E.slot === 'acc' ? accDesc(E) : `${E.slot === 'weapon' ? 'Power' : 'Defence'} ${E.power}`}${E.slot === 'weapon' ? ` · ${wearers(E)}` : E.slot === 'armor' ? ` · ${wearers(E)}` : ''}` : it?.desc || (it?.meal ? mealDesc(it) : '');
        const row = h('div.row2', { style: { flexWrap: 'nowrap' } },
            opt({ icon: itemIcon(id), label: nameOf(id), sub, right: h('span.gold', `${fmt(p)} G`), disabled: G.gold < p, onclick: () => this.act({ t: 'buy', id, n: 1, shop }, `Bought ${nameOf(id)}.`) }));
        if (!E && it && ['use', 'seed', 'bait', 'ingr', 'mat'].includes(it.cat)) row.append(h('button.btn.sm', { disabled: G.gold < p * 5, onclick: () => this.act({ t: 'buy', id, n: 5, shop }, `Bought 5 ${nameOf(id)}.`) }, '×5'));
        void town;
        return row;
    }
    buyList(ids, shop, town) {
        const box = h('div.list');
        for (const id of ids) box.append(this.buyRow(id, shop, town));
        if (!ids.length) box.append(h('div.dim', 'Sold out.'));
        return box;
    }
    // One button to sell all the junk: junk items, and plain spare gear no hero would rather wear.
    junkRow() {
        const G = this.G;
        const j = L.junk(G);
        const n = j.items.reduce((t, x) => t + x[1], 0) + j.gear.length;
        const what = [...j.items.map(([id, k]) => `${nameOf(id)}${k > 1 ? ' ×' + k : ''}`), ...(j.gear.length ? [`${j.gear.length} piece${j.gear.length === 1 ? '' : 's'} of spare gear`] : [])];
        return opt({
            icon: icon('gold'), cls: 'junk', disabled: !n,
            label: h('span', h('b', 'Sell all junk'), ' ', h('span.dim.small', n ? `${n} thing${n === 1 ? '' : 's'}` : '')),
            sub: n ? what.join(' · ') : 'No junk: worn, better, gemmed, forged and rare gear is kept.',
            right: n ? h('span.gold', `+${fmt(j.gold)} G`) : null,
            onclick: () => { const r = this.act({ t: 'sellJunk' }); if (r && typeof r === 'object') this.ui.toast(`Sold ${n} thing${n === 1 ? '' : 's'} for ${fmt(r.gold)} G.`); },
        });
    }
    sellList(filter) {
        const G = this.G;
        const box = h('div.list');
        box.append(this.junkRow());
        const ids = Object.keys(G.inv).filter((id) => ITEMS[id] && !['key', 'rod'].includes(ITEMS[id].cat) && filter(ITEMS[id])).sort();
        for (const id of ids) {
            const p = L.sellPrice(G, id);
            const row = h('div.row2', { style: { flexWrap: 'nowrap' } }, opt({ icon: itemIcon(id), label: h('span', nameOf(id), ITEMS[id].cat === 'junk' ? h('span.chip.junkchip', 'junk') : null), sub: `you have ${count(G, id)}`, right: h('span.gold', `${fmt(p)} G`), onclick: () => this.act({ t: 'sell', id, n: 1 }) }));
            if (count(G, id) > 1) row.append(h('button.btn.sm', { onclick: () => this.act({ t: 'sell', id, n: count(this.G, id) }) }, 'All'));
            box.append(row);
        }
        if (!ids.length) box.append(h('div.dim', 'Nothing else to sell.'));
        return box;
    }
    storeTabs(shop, town) {
        const G = this.G;
        const [tb, body] = this.tabs(`store-${town}`, [['buy', 'Buy'], ['sell', 'Sell']], (t) => (t === 'buy' ? this.buyList(L.shopStock(G, shop, town), shop, town) : this.sellList((it) => it.cat !== 'trade')));
        return h('div', tb, body);
    }
    inn() {
        const G = this.G;
        const free = sagesFreed(G) === 0;
        const c = free ? 0 : L.innCost(G, 'hearthmere');
        return h('div.list',
            opt({ icon: icon('tent'), label: 'Rest the night', sub: 'Everyone recovers fully. Crops grow overnight. The game saves.', right: c ? `${fmt(c)} G` : 'free', onclick: () => { if (this.act({ t: 'rest' }) === 'ok') { this.ui.toast('A good night\'s sleep. Everyone is restored.'); } } }),
            opt({ icon: icon('meal'), label: 'Ask Maribel for news', onclick: () => { this.close(); this.ui.act({ t: 'tmove', dx: 0, dy: 0 }); } }));
    }
    guild() {
        const G = this.G;
        if (!this.tab.guild && !sagesFreed(G) && L.suggestParty(G).length) this.tab.guild = 'recruit';     // a new player comes here to hire
        const [tb, body] = this.tabs('guild', [['jobs', 'Job board'], ['recruit', 'Recruit'], ['party', 'Party'], ['class', 'Classes']], (t) => {
            if (t === 'jobs') return this.jobList(true);
            if (t === 'recruit') return this.recruitTab();
            if (t === 'party') return this.formationTab();
            return this.classTab();
        });
        void G;
        return h('div', tb, body);
    }
    recruitTab() {
        const G = this.G;
        const cost = L.recruitCost(G);
        const st = this.rec || (this.rec = { cls: 'knight', sex: 'f', name: freshName(G) });
        const box = h('div');
        box.append(h('p.small', `${G.heroes.length}/8 heroes. ${cost ? `The next recruit asks ${fmt(cost)} G.` : 'The first three companions join for free.'} Up to ${MAX_PARTY} fight; the rest wait in reserve and still learn.`));
        const team = cost ? [] : L.suggestParty(G);
        if (team.length) {
            box.append(h('div.list', opt({
                cls: 'team', label: team.length > 1 ? `Hire ${team.length === 3 ? 'three' : 'two'} who suit you` : 'Hire one who suits you', right: 'free',
                sub: team.map((c) => `${CLASSES[c].name} (${CLASSES[c].role})`).join(', '),
                icon: h('span.team-pics', team.map((c, i) => spriteEl(`${c}_${i % 2 ? 'm' : 'f'}`, 30))),
                onclick: () => {
                    team.forEach((c, i) => this.act({ t: 'recruit', name: freshName(G), cls: c, look: `${c}_${i % 2 ? 'm' : 'f'}` }));
                    this.rec = null; this.tab.guild = 'party'; this.redraw();
                },
            })), h('p.small.dim', { style: { margin: '10px 0 4px' } }, 'Or choose each one yourself:'));
        }
        box.append(h('div.row', h('span', 'Name'), h('input', { type: 'text', value: st.name, maxlength: '12', oninput: (e) => { st.name = e.target.value; } })));
        box.append(h('div.row2', ['m', 'f'].map((s) => h(`button.tab${st.sex === s ? '.on' : ''}`, { onclick: () => { st.sex = s; this.redraw(); } }, spriteEl(`${st.cls}_${s}`, 36)))));
        box.append(h('div.cols', BASE_CLASSES.map((c) => opt({ icon: spriteEl(`${c}_${st.sex}`, 32), label: CLASSES[c].name, sub: CLASSES[c].role, cls: st.cls === c ? 'sel' : '', onclick: () => { st.cls = c; this.redraw(); } }))));
        box.append(h('div.list', { style: { marginTop: '8px' } }, opt({ label: `Recruit ${st.name || '…'} the ${CLASSES[st.cls].name}`, right: cost ? `${fmt(cost)} G` : 'free', disabled: G.heroes.length >= 8 || G.gold < cost, onclick: () => {
            if (this.act({ t: 'recruit', name: (st.name || 'Ally').slice(0, 12), cls: st.cls, look: `${st.cls}_${st.sex}` }) === 'ok') this.rec = null;
            this.redraw();
        } })));
        return box;
    }
    formationTab() {
        const G = this.G;
        const box = h('div.list');
        box.append(h('p.small.dim', 'Tap a hero to move them between the party and the reserve. The order sets who leads.'));
        for (const x of G.heroes) {
            const on = G.party.includes(x.id);
            box.append(opt({
                icon: spriteEl(heroLook(x), 32), label: h('span', x.name, h('span.dim.small', ` Lv ${x.lv} ${CLASSES[x.main].name}`)), right: on ? h('span.good', `#${G.party.indexOf(x.id) + 1}`) : 'reserve',
                onclick: () => {
                    const ids = on ? G.party.filter((q) => q !== x.id) : [...G.party, x.id];
                    if (!ids.length) return this.ui.toast('Someone has to go.');
                    if (ids.length > MAX_PARTY) return this.ui.toast(`Only ${MAX_PARTY} can fight at once.`);
                    this.act({ t: 'setParty', ids });
                },
            }));
        }
        if (G.heroes.length > 1) box.append(h('h3', 'Part ways'), h('div.small.dim', 'A dismissed hero leaves their gear behind.'), ...G.heroes.filter((x) => x.id !== G.heroes[0].id).map((x) => opt({ label: `Dismiss ${x.name}`, onclick: () => { if (window.confirm(`Let ${x.name} go? They will not come back.`)) this.act({ t: 'dismiss', hid: x.id }); } })));
        return box;
    }
    classTab() {
        const G = this.G;
        const box = h('div');
        box.append(h('p.small.dim', `A main class level ${SUB_UNLOCK} opens a sub class: its actives join yours and a quarter of its growth too. Passives from every class you have trained stay on. Advanced classes open once two base classes reach level 15.`));
        for (const x of G.heroes) {
            const pick = (main, sub) => this.act({ t: 'setClass', hid: x.id, main, sub }, `${x.name} is now a ${CLASSES[main].name}${sub ? ' / ' + CLASSES[sub].name : ''}.`);
            box.append(h('h3', `${x.name} · ${CLASSES[x.main].name}${x.sub ? ' / ' + CLASSES[x.sub].name : ''}`));
            const list = h('div.cols');
            for (const c of Object.keys(CLASSES)) {
                const ok = classUnlocked(G, x, c);
                const C = CLASSES[c];
                list.append(opt({ icon: spriteEl(`${c}_${(x.look || '').endsWith('_f') ? 'f' : 'm'}`, 28), label: C.name, sub: ok ? `Lv ${x.cls[c]?.lv || 1}${c === x.main ? ' · main' : c === x.sub ? ' · sub' : ''}` : needText(C), disabled: !ok || c === x.main, onclick: () => pick(c, x.sub === c ? x.main : x.sub) }));
            }
            box.append(list);
            if (subUnlocked(x)) {
                box.append(h('div.small', 'Sub class: '));
                box.append(h('div.row2', h('button.btn.sm', { disabled: !x.sub, onclick: () => pick(x.main, null) }, 'None'), ...Object.keys(CLASSES).filter((c) => c !== x.main && classUnlocked(G, x, c)).map((c) => h(`button.btn.sm${x.sub === c ? '.primary' : ''}`, { onclick: () => pick(x.main, c) }, CLASSES[c].name))));
            }
        }
        return box;
    }
    kitchen() {
        const G = this.G;
        const [tb, body] = this.tabs('kitchen', [['cook', 'Cook'], ['eat', 'Eat'], ['pantry', 'Pantry'], ['book', 'Recipes']], (t) => {
            if (t === 'cook') return this.cookTab();
            if (t === 'eat') {
                const box = h('div.list');
                const meals = Object.keys(G.inv).filter((id) => ITEMS[id]?.meal);
                box.append(h('p.small.dim', 'A meal heals the party and blesses the next few battles. One blessing at a time.'));
                for (const id of meals) box.append(opt({ icon: itemIcon(id), label: ITEMS[id].name, sub: mealDesc(ITEMS[id]), right: `×${count(G, id)}`, onclick: () => this.act({ t: 'use', id }, `The party eats ${ITEMS[id].name}.`) }));
                if (!meals.length) box.append(h('div.dim', 'No meals. Cook something!'));
                return box;
            }
            if (t === 'pantry') return this.buyList(L.shopStock(G, 'kitchen'), 'kitchen');
            const box = h('div.list');
            for (const m of MEALS.filter((q) => q.id !== 'mystery_stew')) {
                const known = G.cook[m.id];
                box.append(h('div.small', known ? h('span', h('b', m.name), ` — ${m.needs.map((n) => (n.startsWith('#') ? `any ${n.slice(1)}` : nameOf(n))).join(' + ')} · `, h('span.dim', mealDesc(ITEMS[m.id]))) : h('span.dim', `??? — ${m.needs.length} ingredients`)));
            }
            return box;
        });
        return h('div', tb, body);
    }
    cookTab() {
        const G = this.G;
        const pot = this.pot || (this.pot = []);
        const box = h('div');
        const ing = Object.keys(G.inv).filter((id) => ['crop', 'fish', 'meat', 'ingr'].includes(ITEMS[id]?.cat) || (ITEMS[id]?.tags || []).length).filter((id) => !['key', 'rod', 'glyph', 'gem', 'meal', 'use', 'seed', 'auto', 'bait'].includes(ITEMS[id].cat)).sort();
        const left = (id) => count(G, id) - pot.filter((p) => p === id).length;
        box.append(h('p.small.dim', 'Put one to three ingredients in the pot. Tags count: any fish, any vegetable, any herb…'));
        box.append(h('div.row2', h('b', 'Pot: '), pot.length ? pot.map((id, i) => h('button.btn.sm', { onclick: () => { pot.splice(i, 1); this.redraw(); } }, nameOf(id), ' ✕')) : h('span.dim', 'empty')));
        box.append(h('div.list', { style: { margin: '8px 0' } }, opt({ icon: icon('meal'), label: pot.length ? 'Cook!' : 'Choose ingredients', disabled: !pot.length, onclick: () => { const r = this.ui.act({ t: 'cook', ings: [...pot] }); if (ITEMS[r]?.meal) { this.pot = []; } this.redraw(); } })));
        const grid = h('div.cols');
        for (const id of ing) grid.append(opt({ icon: itemIcon(id, 20), label: nameOf(id), right: `×${left(id)}`, disabled: left(id) <= 0 || pot.length >= 3, onclick: () => { pot.push(id); this.redraw(); } }));
        if (!ing.length) grid.append(h('div.dim', 'No ingredients. Farm, fish, hunt, or buy from the pantry.'));
        box.append(grid);
        return box;
    }
    craftList(at) {
        const G = this.G;
        const box = h('div.list');
        for (const c of CRAFTS.filter((q) => q.at === at)) {
            const st = L.canCraft(G, c.id);
            if (st === 'locked' && !c.story) continue;
            if (st === 'done') continue;
            const name = c.special ? c.name : `${nameOf(c.out)}${c.n > 1 ? ` ×${c.n}` : ''}`;
            const needs = Object.entries(c.needs).map(([id, n]) => h('span', { cls: count(G, id) >= n ? '' : 'bad' }, `${nameOf(id)} ${count(G, id)}/${n}`));
            const parts = [];
            needs.forEach((x, i) => { if (i) parts.push(', '); parts.push(x); });
            box.append(opt({
                icon: c.special ? icon(c.special === 'skylark' ? 'wing' : 'mat') : itemIcon(c.out), label: name,
                sub: h('span', c.desc || ITEMS[c.out]?.desc || EQUIP[c.out]?.name || '', c.desc || ITEMS[c.out]?.desc ? ' · ' : '', ...parts),
                right: c.gold ? h('span.gold', `${fmt(c.gold)} G`) : '', disabled: st !== 'ok',
                onclick: () => this.act({ t: 'craft', id: c.id }),
            }));
        }
        return box;
    }
    workshop() {
        const G = this.G;
        const [tb, body] = this.tabs('workshop', [['craft', 'Build'], ['polish', 'Polish gems']], (t) => {
            if (t === 'craft') return this.craftList('workshop');
            const box = h('div.list');
            box.append(h('p.small.dim', `A Sage Gem polishes any gem one grade. You have ${count(G, 'sage_gem')}.`));
            for (const id of Object.keys(G.inv).filter((q) => ITEMS[q]?.gem && ITEMS[q].grade < 3)) box.append(opt({ icon: itemIcon(id), label: nameOf(id), right: `×${count(G, id)}`, disabled: !count(G, 'sage_gem'), onclick: () => this.act({ t: 'polish', gem: id }) }));
            return box;
        });
        return h('div', tb, body);
    }
    smithy(town) {
        const G = this.G;
        const home = town === 'hearthmere';
        const tabs = [['buy', 'Buy'], ['forge', 'Forge'], ...(home ? [['gems', 'Sockets'], ['master', 'Masterwork']] : []), ['sell', 'Sell']];
        const [tb, body] = this.tabs(`smith-${town}`, tabs, (t) => {
            if (t === 'buy') return this.buyList(L.shopStock(G, 'smithy', town), 'smithy', town);
            if (t === 'forge') return this.forgeTab();
            if (t === 'gems') return this.socketTab();
            if (t === 'master') return this.masterTab();
            return this.sellGearTab();
        });
        return h('div', tb, body);
    }
    forgeTab() {
        const G = this.G;
        const box = h('div.list');
        box.append(h('p.small.dim', `Each + adds 7% power. Past +6 needs Ignar's flame${G.gifts.forgeflame ? ' (you have it)' : ''}. Higher steps can fail; a failure costs the ore and gold but never the piece.`));
        for (const g of G.gear.filter((q) => EQUIP[q.id].slot !== 'acc').sort((a, b) => gearPower(b) - gearPower(a))) {
            const ok = L.canForge(G, g);
            const c = L.forgeCost(G, g);
            box.append(opt({
                icon: itemIcon(g.id), label: gearLabel(g), sub: ok === 'max' ? 'At its limit.' : ok === 'needgift' ? 'Needs the forge-sage\'s flame.' : `${nameOf(c.ore)} ${count(G, c.ore)}/${c.oreN} · ${Math.round(c.chance * 100 + (G.gifts.forgeflame ? 10 : 0))}% chance`,
                right: ok === 'max' || ok === 'needgift' ? '' : h('span.gold', `${fmt(c.gold)} G`), disabled: ok !== 'ok', onclick: () => this.act({ t: 'forge', uid: g.uid }),
            }));
        }
        return box;
    }
    socketTab() {
        const G = this.G;
        const box = h('div.list');
        box.append(h('p.small.dim', 'Fine gear has a socket, Epic two, Legendary three. Set a gem; prising one out costs gold.'));
        const gems = Object.keys(G.inv).filter((id) => ITEMS[id]?.gem);
        for (const g of G.gear.filter((q) => q.sock.length)) {
            box.append(h('div', { style: { marginTop: '6px' } }, itemIcon(g.id, 20), ' ', gearLabel(g)));
            g.sock.forEach((s, i) => {
                if (s) box.append(opt({ label: `Socket ${i + 1}: ${nameOf(s)}`, sub: 'Take it out', right: `${50 * ITEMS[s].grade} G`, onclick: () => this.act({ t: 'unsocket', uid: g.uid, slot: i }) }));
                else box.append(h('div.row2', h('span.small.dim', `Socket ${i + 1}: empty`), ...gems.map((gm) => h('button.btn.sm', { onclick: () => this.act({ t: 'socket', uid: g.uid, slot: i, gem: gm }) }, `${nameOf(gm)} ×${count(G, gm)}`))));
            });
        }
        if (!G.gear.some((q) => q.sock.length)) box.append(h('div.dim', 'Nothing with sockets yet.'));
        return box;
    }
    masterTab() {
        const G = this.G;
        const st = this.mw || (this.mw = { type: 'sword', tier: shopTier(G) });
        const box = h('div');
        box.append(h('p.small.dim', 'Brannoc forges a new Rare-or-better piece from ore and a monster trophy. Better trophies roll better pieces.'));
        box.append(h('div.row2', ['sword', 'axe', 'spear', 'dagger', 'bow', 'staff', 'wand', 'mace', 'fist', 'heavy', 'light', 'robe'].map((t) => h(`button.tab${st.type === t ? '.on' : ''}`, { onclick: () => { st.type = t; this.redraw(); } }, t))));
        box.append(h('div.row2', { style: { margin: '6px 0' } }, 'Tier ', ...Array.from({ length: shopTier(G) }, (_, i) => i + 1).map((t) => h(`button.tab${st.tier === t ? '.on' : ''}`, { onclick: () => { st.tier = t; this.redraw(); } }, String(t)))));
        const c = L.masterworkCost(G, st.type, st.tier);
        box.append(h('div.small', `Needs ${nameOf(c.ore)} ${count(G, c.ore)}/${c.oreN} and `, h('span.gold', `${fmt(c.gold)} G`), ', plus one trophy:'));
        const list = h('div.list');
        for (const tr of MASTERWORK.trophies) if (count(G, tr)) list.append(opt({ icon: itemIcon(tr), label: nameOf(tr), right: `×${count(G, tr)}`, onclick: () => this.act({ t: 'masterwork', type: st.type, tier: st.tier, trophy: tr }) }));
        if (!list.children.length) list.append(h('div.dim', 'No trophies. Elites and bosses drop them.'));
        box.append(list);
        return box;
    }
    sellGearTab() {
        const G = this.G;
        const box = h('div.list');
        box.append(this.junkRow());
        const junk = new Set(L.junk(G).gear);
        for (const g of G.gear.filter((q) => !wornBy(G, q.uid) && !EQUIP[q.id].legend)) box.append(opt({ icon: itemIcon(g.id), label: h('span', gearLabel(g), junk.has(g.uid) ? h('span.chip.junkchip', 'junk') : null), sub: gearDesc(g), right: h('span.gold', `${fmt(Math.round(gearValue(g) * 0.4))} G`), onclick: () => this.act({ t: 'sellGear', uid: g.uid }) }));
        if (box.children.length === 1) box.append(h('div.dim', 'Nothing spare to sell.'));
        return box;
    }
    arcanum(town) {
        const G = this.G;
        if (town !== 'hearthmere') return this.storeTabs('arcanum', town);
        const [tb, body] = this.tabs('arcanum', [['glyphs', 'Glyphs'], ['make', 'Glyph-craft'], ['shards', 'Echo Shards']], (t) => {
            if (t === 'glyphs') return h('div', h('p.small.dim', 'Inscribe glyphs into spells from a hero\'s Glyphs page.'), this.buyList(L.shopStock(G, 'arcanum'), 'arcanum'));
            if (t === 'make') return this.craftList('arcanum');
            const box = h('div.list');
            box.append(h('p.small.dim', `You have ${count(G, 'echo_shard')} Echo Shards. Echo monsters and the Echo Depths give them.`));
            for (const [id, n, s] of SHARD_SHOP) if (sagesFreed(G) >= s) box.append(opt({ icon: itemIcon(id), label: nameOf(id), sub: ITEMS[id]?.desc || (EQUIP[id] ? accDesc(EQUIP[id]) : ''), right: `${n} shards`, disabled: count(G, 'echo_shard') < n, onclick: () => this.act({ t: 'shard', id }, `Traded for ${nameOf(id)}.`) }));
            return box;
        });
        return h('div', tb, body);
    }
    apothecary() {
        const G = this.G;
        const [tb, body] = this.tabs('apoth', [['buy', 'Buy'], ['brew', 'Brew'], ['sell', 'Sell']], (t) => {
            if (t === 'buy') return this.buyList(L.shopStock(G, 'apothecary'), 'apothecary');
            if (t === 'brew') return this.craftList('apothecary');
            return this.sellList((it) => it.cat !== 'trade');
        });
        return h('div', tb, body);
    }
    market(town) {
        const G = this.G;
        const mk = TOWNS[town].market;
        const box = h('div');
        box.append(h('p.small', `Cart: ${L.cargo(G)}/${L.cargoCap(G)} goods. Buy where a good is made, sell where it is wanted. Prices drift each day and move as you trade.`));
        const goods = [...new Set([...MARKET_GOODS[mk], ...Object.keys(G.inv).filter((id) => ITEMS[id]?.cat === 'trade')])];
        const list = h('div.list');
        for (const g of goods) {
            const listed = MARKET_GOODS[mk].includes(g);
            const b = L.tradeBuy(G, mk, g), s = L.tradeSell(G, mk, g);
            const base = ITEMS[g].price;
            const hint = s > base * 1.15 ? h('span.good', ' wanted here') : b < base * 0.85 ? h('span.good', ' cheap here') : '';
            const have = count(G, g);
            list.append(h('div.mrow',
                h('div.mi', itemIcon(g), h('span.grow', ITEMS[g].name, hint, h('span.sub', `buy ${fmt(b)} · sell ${fmt(s)} · have ${have}`))),
                h('div.mb',
                    h('button.btn.sm', { disabled: !listed || G.gold < b, onclick: () => this.act({ t: 'trade', good: g, n: 1 }) }, 'Buy'),
                    h('button.btn.sm', { disabled: !have, onclick: () => this.act({ t: 'trade', good: g, n: -1 }) }, 'Sell 1'),
                    h('button.btn.sm', { disabled: !have, onclick: () => this.act({ t: 'trade', good: g, n: -count(this.G, g) }) }, have > 1 ? `Sell ${have}` : 'Sell all'))));
        }
        box.append(list);
        if (town === 'hearthmere') { box.append(h('h3', 'Sell anything else')); box.append(this.sellList((it) => it.cat !== 'trade')); }
        return box;
    }
    farm() {
        const G = this.G;
        const box = h('div');
        const seeds = Object.keys(G.inv).filter((id) => ITEMS[id]?.crop);
        const sel = this.seed && count(G, this.seed) ? this.seed : seeds[0];
        this.seed = sel;
        box.append(h('p.small.dim', 'Plant, water every morning (or build a sprinkler), and harvest when ripe. Crops grow while you sleep or travel.'));
        box.append(h('div.row2', h('button.btn.sm', { onclick: () => this.act({ t: 'water' }, 'Watered.') }, '💧 Water all'),
            h('button.btn.sm', { onclick: () => { for (let i = 0; i < G.farm.n; i++) if (G.farm.plots[i].crop && L.cropReady(G.farm.plots[i])) this.ui.act({ t: 'harvest', plot: i }); this.redraw(); } }, '🧺 Harvest ripe'),
            h('span.small', 'Seed: '), ...seeds.map((s) => h(`button.tab${sel === s ? '.on' : ''}`, { onclick: () => { this.seed = s; this.redraw(); } }, `${nameOf(s)} ×${count(G, s)}`))));
        if (count(G, 'fertilizer')) box.append(h('div.small.good', `Fertilizer ×${count(G, 'fertilizer')}: used automatically when you plant.`));
        const grid = h('div.cols', { style: { marginTop: '6px' } });
        for (let i = 0; i < PLOTS.length; i++) {
            const p = G.farm.plots[i];
            if (i >= G.farm.n) { grid.append(opt({ label: `Plot ${i + 1}`, sub: 'Jory can clear more land', disabled: true })); continue; }
            const C = p.crop ? CROPS[p.crop] : null;
            const ready = p.crop && L.cropReady(p);
            grid.append(opt({
                icon: p.crop ? itemIcon(p.crop, 20) : icon('seed', 20),
                label: p.crop ? nameOf(p.crop) : `Plot ${i + 1}`,
                sub: p.crop ? (ready ? 'Ripe!' : `day ${p.age}/${C.days - (p.fert ? 1 : 0)}${p.water ? ' · watered' : ' · dry'}`) : sel ? `plant ${nameOf(sel)}` : 'empty',
                right: ready ? h('span.good', '✓') : '',
                disabled: !p.crop && !sel || (p.crop && !ready),
                onclick: () => this.act(ready ? { t: 'harvest', plot: i } : { t: 'plant', plot: i, seed: sel }),
            }));
        }
        box.append(grid);
        box.append(h('h3', 'Seeds'));
        box.append(this.buyList(L.shopStock(G, 'farm'), 'farm'));
        return box;
    }
    docks(town) {
        const G = this.G;
        const box = h('div');
        const spot = fishSpots(G)[0];
        const rod = L.bestRod(G);
        const baits = Object.keys(G.inv).filter((id) => ITEMS[id]?.cat === 'bait');
        box.append(h('p.small.dim', `Rod: ${rod ? nameOf(['rod1', 'rod2', 'rod3', 'rod4'][rod - 1]) : 'none'}. Better rods and bait bring up rarer fish.`));
        const list = h('div.list');
        for (const s of fishSpots(G)) {
            list.append(opt({ icon: icon('fish'), label: `Cast into ${FISH_SPOTS[s].name}`, sub: 'no bait', disabled: !rod, onclick: () => { this.close(); this.ui.act({ t: 'cast', spot: s }); } }));
            for (const b of baits) list.append(opt({ icon: itemIcon(b), label: `Cast with ${nameOf(b)}`, right: `×${count(G, b)}`, disabled: !rod, onclick: () => { this.close(); this.ui.act({ t: 'cast', spot: s, bait: b }); } }));
        }
        box.append(list);
        if (town === 'hearthmere') { box.append(h('h3', 'Tackle')); box.append(this.buyList(L.shopStock(G, 'docks'), 'docks')); }
        void spot;
        return box;
    }
}

// ------------------------------------------------------------------ text helpers
/** A suggested name for a recruit that nobody in the company already has (two Gwyns are one too many). */
function freshName(G) {
    const taken = new Set(G.heroes.map((x) => x.name.toLowerCase()));
    const free = HERO_NAMES.filter((n) => !taken.has(n.toLowerCase()));
    const pool = free.length ? free : HERO_NAMES;
    return pool[(Math.random() * pool.length) | 0];
}
const FAIL = {
    poor: 'Not enough gold.', mats: 'You are missing materials.', ore: 'Not enough ore.', locked: 'Not yet.', full: 'No room.', notsold: 'Not sold here.',
    bad: 'That won\'t work.', none: 'You have none.', cannot: 'They can\'t use that.', needgift: 'Past +6 needs the forge-sage\'s flame.', max: 'It can\'t go higher.',
    dupe: 'That glyph is already there.', nouse: 'It would do nothing.', ko: 'They have fallen: a Phoenix Feather would help.', notdungeon: 'Only in a dungeon.',
    busy: 'Not now.', badsub: 'That sub class isn\'t open.', done: 'Already done.', fail: 'The forging failed.', norod: 'You need a rod.', nobait: 'No bait left.', escape: 'It got away.',
};
function gearDesc(g) {
    const b = EQUIP[g.id];
    const parts = [];
    if (b.slot !== 'acc') parts.push(`${b.slot === 'weapon' ? 'Power' : 'Defence'} ${Math.round(gearPower(g))}`);
    else parts.push(accDesc(b));
    if (b.el) parts.push(EL_NAME[b.el]);
    for (const a of g.aff) parts.push(AFFIXES[a].name.replace(/^of /, ''));
    if (g.sock.length) parts.push(`sockets ${g.sock.map((s) => (s ? nameOf(s) : '○')).join(' ')}`);
    parts.push(RARITY[g.rar].name);
    return parts.join(' · ');
}
function accDesc(E) {
    return Object.entries(E.mods || {}).map(([k, v]) => (typeof v === 'number' ? `${k} ${v < 1 ? '+' + Math.round(v * 100) + '%' : '+' + v}` : `${k}`)).join(', ') || E.desc || '';
}
function wearers(E) {
    const who = Object.entries(CLASSES).filter(([, C]) => (E.slot === 'weapon' ? C.weapons.includes(E.type) : C.armor === E.type || (C.armor === 'heavy' && E.type === 'light') || (C.armor === 'robe' && E.type === 'light'))).map(([, C]) => C.name);
    return who.slice(0, 4).join(', ') + (who.length > 4 ? '…' : '');
}
function mealDesc(it) {
    if (!it?.meal) return '';
    const m = MEALS.find((q) => q.id === it.id);
    if (!m) return '';
    const mods = Object.entries(m.mods).map(([k, v]) => `${k.toUpperCase()} +${Math.round(v * 100)}%`).join(', ');
    return `heals ${Math.round(m.heal * 100)}%${mods ? ` · ${mods} for ${m.battles} battles` : ''}`;
}
function needText(C) {
    if (!C.needs) return '';
    if (C.needs.sages) return `${C.needs.sages} sages + a class at ${C.needs.any}`;
    return Object.entries(C.needs).map(([k, v]) => `${CLASSES[k].name} ${v}`).join(' + ');
}
export { gearName as _gearName, GEMS as _GEMS, GEM_GRADE as _GEM_GRADE, TIER_ORE as _TIER_ORE, HERO_CLASSES as _HC };
