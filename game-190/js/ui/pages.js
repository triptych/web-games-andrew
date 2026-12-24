// The pages, as HTML made from G. No state of their own beyond what is in `s` (tab, picked item, amount).
import { ITEMS, CROPS, PLACE, PROCESS, JAMMABLE, RECIPES, TOKENS, TOOL, PROJECTS, PROJECT_ORDER, ANIMALS, FISH, GOALS, COLLECT, SEASONS } from '../sim/data.js';
import { ENERGY } from '../config.js';
import { shopList, price, has, power, charm, rank, RANKS, hearts, present, barnRoom, recipeFor } from '../sim/game.js';
import { nextStep, waiting } from '../sim/people.js';
import { PEOPLE, ROMANCE } from '../sim/story/cast.js';
import { itemKey, known } from '../view/assets.js';
import { isUp } from '../sim/world.js';

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const pic = (k, cls = '') => (k ? `<img class="${cls}" src="art/${k}.webp" alt="" loading="lazy" draggable="false">` : '');
export const icon = (id, cls = 'ic') => { const k = itemKey(id); if (id.startsWith('seed_')) return `<span class="${cls} seed">${pic('item/seed')}${pic(itemKey(id.slice(5)), 'sub')}</span>`; return k ? `<span class="${cls}">${pic(k)}</span>` : `<span class="${cls} em">${ITEMS[id]?.icon || '❔'}</span>`; };
const coin = (n) => `<span class="coin">${pic('item/coin')}${n.toLocaleString('en')}</span>`;
export const heartsRow = (p, max = 10) => { let s = ''; for (let k = 0; k < max; k++) s += `<i class="h${p.pts >= (k + 1) * 100 ? ' on' : p.pts > k * 100 ? ' half' : ''}"></i>`; return `<span class="hearts" role="img" aria-label="${hearts(p)} of ${max} hearts">${s}</span>`; };
const anyFish = (G) => Object.keys(FISH).reduce((n, f) => n + (G.inv[f] || 0), 0);
const cost = (G, c, cr = 0) => `<span class="cost">${Object.entries(c).map(([k, n]) => { const h = k === 'fish' ? anyFish(G) : G.inv[k] || 0; return `<span class="need${h >= n ? '' : ' no'}" title="${k === 'fish' ? 'Any fish' : esc(ITEMS[k].name)}">${icon(k === 'fish' ? 'pebblefin' : k, 'ic xs')}${Math.min(h, 999)}/${n}</span>`; }).join('')}${cr ? `<span class="need${G.credits >= cr ? '' : ' no'}">${pic('item/coin')}${cr.toLocaleString('en')}</span>` : ''}</span>`;
const btn = (label, act, data = {}, o = {}) => `<button class="btn small${o.primary ? ' primary' : ''}" data-act="${act}"${Object.entries(data).map(([k, v]) => ` data-${k}="${esc(v)}"`).join('')}${o.off ? ' aria-disabled="true"' : ''}>${label}</button>`;
const foot = (extra = '') => `<div class="sheet-foot">${extra}<button class="btn primary" data-act="close">Close</button></div>`;
const bar = (v, cls = '') => `<span class="meter ${cls}"><i style="width:${Math.round(Math.min(1, v) * 100)}%"></i></span>`;
const KIND = [['material', 'Materials'], ['crop', 'Crops'], ['forage', 'Found'], ['mineral', 'Minerals'], ['animal', 'From the barn'], ['fish', 'Fish'], ['artisan', 'Made'], ['meal', 'Meals'], ['seed', 'Seeds'], ['place', 'Machines and decor'], ['token', 'Tokens']];
const order = Object.fromEntries(KIND.map(([k], n) => [k, n]));
export const carried = (G) => Object.keys(G.inv).sort((a, b) => order[ITEMS[a].kind] - order[ITEMS[b].kind]);

const TABS = [['bag', 'Pack'], ['craft', 'Craft'], ['people', 'People'], ['colony', 'Colony'], ['book', 'Book']];
const tabs = (now) => `<div class="tabs" role="tablist">${TABS.map(([id, n]) => `<button role="tab" class="tab${id === now ? ' on' : ''}" aria-selected="${id === now}" data-act="tab" data-id="${id}">${n}</button>`).join('')}</div>`;
export const TAB_IDS = TABS.map((t) => t[0]);

const slot = (G, id, s, act = 'pick') => `<button class="slot${s.item === id ? ' on' : ''}" data-act="${act}" data-id="${id}" aria-label="${esc(ITEMS[id].name)}, ${G.inv[id]}">${icon(id)}<b>${G.inv[id]}</b></button>`;

export const PAGES = {
    bag(G, s) {
        const list = carried(G), id = G.inv[s.item] ? s.item : list[0], it = ITEMS[id]; s.item = id;
        return `${tabs('bag')}${!id ? '<p class="empty">Your pack is empty. The valley is full.</p>' : `<div class="detail">${icon(id, 'ic xl')}<div><h3>${it.name} <small>×${G.inv[id]}</small></h3><p>${it.about}</p><div class="acts">${it.food ? btn(`Eat (+${it.food} energy)`, 'eat', { id }, { primary: 1, off: G.energy >= ENERGY }) : ''}${it.kind === 'seed' || it.kind === 'place' ? btn('Hold it', 'hold', { id }, { primary: 1 }) : ''}${it.sell ? `<span class="dim">Sells for ${coin(price(G, id))}</span>` : ''}</div></div></div><div class="grid">${list.map((k) => slot(G, k, s)).join('')}</div>`}${foot()}`;
    },
    craft(G, s) {
        const t = TOOL[G.tool + 1], row = (id, d) => { const lock = d.need && !G.built[d.need]; return `<div class="line${lock ? ' lock' : ''}">${icon(id, 'ic lg')}<div class="grow"><h3>${ITEMS[id].name}${id === 'path' ? ' <small>makes 2</small>' : ''}${G.inv[id] ? ` <small>you have ${G.inv[id]}</small>` : ''}</h3><p>${ITEMS[id].about}</p>${lock ? `<p class="dim">Needs ${PROJECTS[d.need].name}.</p>` : cost(G, d.cost)}${d.power ? `<span class="pw ${d.power > 0 ? 'up' : ''}">⚡${d.power > 0 ? '+' : ''}${d.power}</span>` : ''}${d.charm ? `<span class="pw ch">✿ ${d.charm}</span>` : ''}</div>${lock ? '' : `<div class="col">${btn('Make', 'craft', { id }, { primary: 1, off: !has(G, d.cost) })}${id === 'path' || id === 'fence' ? btn('Make 5', 'craft', { id, n: 5 }, { off: !has(G, Object.fromEntries(Object.entries(d.cost).map(([k, v]) => [k, v * 5]))) }) : ''}</div>`}</div>`; };
        const P = power(G), sect = s.sect || 'machines', of = Object.keys(PLACE).filter((k) => (sect === 'decor' ? PLACE[k].charm : !PLACE[k].charm));
        return `${tabs('craft')}<div class="seg">${[['machines', 'Machines'], ['decor', 'Decor'], ['other', 'Tool and gifts']].map(([k, n]) => `<button class="${sect === k ? 'on' : ''}" data-act="sect" data-id="${k}">${n}</button>`).join('')}</div>
        ${sect === 'machines' ? `<p class="dim">Power: ${P.make} made, ${P.use} used.${P.use > P.make ? ' <b class="warn">Machines run slowly. Set down a Sunflower Panel.</b>' : ''}</p>` : sect === 'decor' ? `<p class="dim">Charm: ${Math.round(charm(G))}. A charming colony is a happier one.</p>` : ''}
        ${sect === 'other' ? `${t ? `<div class="line">${pic('item/tool', 'ic lg')}<div class="grow"><h3>${t.name}</h3><p>${t.about}</p>${cost(G, t.cost, t.credits)}</div>${btn('Upgrade', 'upgrade', {}, { primary: 1, off: !has(G, t.cost) || G.credits < t.credits })}</div>` : `<p class="dim">Your ${TOOL[G.tool].name} is as good as it gets.</p>`}${Object.keys(TOKENS).map((k) => row(k, TOKENS[k])).join('')}` : of.map((k) => row(k, PLACE[k])).join('')}${foot()}`;
    },
    people(G, s) {
        const w = s.who; if (w && G.people[w].met) return person(G, w);
        return `${tabs('people')}<div class="folks">${Object.keys(PEOPLE).filter((k) => present(G, k)).map((k) => { const p = G.people[k], c = PEOPLE[k]; return `<button class="friend" data-act="who" data-id="${k}" style="--c:${c.color}">${pic(`face/${k}_${p.met ? 'h' : 'n'}`, p.met ? '' : 'shy')}<span class="grow"><b>${p.met ? c.name : '???'}${waiting(G, k) && p.met ? ' <i class="new">!</i>' : ''}</b>${p.met ? heartsRow(p) : ''}<small>${nextStep(G, k)}</small></span></button>`; }).join('')}</div>${Object.keys(PEOPLE).some((k) => !present(G, k)) ? '<p class="dim">More people will wake up as the colony grows.</p>' : ''}${foot()}`;
    },
    colony(G) {
        const n = Object.keys(G.built).length, line = (id) => {
            const d = PROJECTS[id], up = G.built[id], now = G.building === id, lock = id === 'dome' && n < 6, ok = has(G, d.cost) && G.credits >= d.credits && !G.building && !lock;
            return `<div class="line${up ? ' done' : ''}">${pic(known('build/' + (id === 'hearth' ? 'home' : id)) ? 'build/' + (id === 'hearth' ? 'home' : id) : 'item/build', 'ic big')}<div class="grow"><h3>${d.name}${up ? ' ✓' : ''}</h3><p>${d.about}</p>${up ? '' : now ? '<p class="warn">Being built. Ready tomorrow morning.</p>' : lock ? `<p class="dim">Finish six projects first (${n}/6).</p>` : cost(G, d.cost, d.credits)}</div>${up || now || lock ? '' : btn('Build', 'build', { id }, { primary: 1, off: !ok })}</div>`;
        };
        const todo = PROJECT_ORDER.filter((k) => !G.built[k]), fin = PROJECT_ORDER.filter((k) => G.built[k]);
        return `${tabs('colony')}<div class="tiles"><div><small>Standing</small><b>${RANKS[rank(G)]}</b></div><div><small>People</small><b>${G.pop}</b></div><div><small>Bloom</small><b>${Math.floor(G.bloom * 100)}%</b>${bar(G.bloom, 'bloom')}</div><div><small>Charm</small><b>${Math.round(charm(G))}</b></div><div><small>Power</small><b>${power(G).use}/${power(G).make}</b></div><div><small>Ship’s logs</small><b>${G.logs}/10</b></div></div>${todo.length ? '<h3 class="sec">To build</h3>' : ''}${todo.map(line).join('')}${fin.length ? '<h3 class="sec">Built together</h3>' : ''}${fin.map(line).join('')}${foot()}`;
    },
    book(G, s) {
        const done = GOALS.filter((g) => G.goals[g.id]).length, sect = s.bsect || 'finds';
        const id = COLLECT.includes(s.find) && G.found[s.find] ? s.find : null, it = id && ITEMS[id];
        return `${tabs('book')}<div class="seg">${[['finds', 'Field book'], ['goals', 'Goals']].map(([k, n]) => `<button class="${sect === k ? 'on' : ''}" data-act="bsect" data-id="${k}">${n}</button>`).join('')}</div>${sect === 'goals' ? `<p class="dim">${done} of ${GOALS.length} done. They can be done in any order.</p><ul class="goals">${GOALS.map((g) => `<li class="${G.goals[g.id] ? 'done' : ''}">${G.goals[g.id] ? '✓' : '○'} ${g.text}</li>`).join('')}</ul>` : `<p class="dim">${Object.keys(G.found).length} of ${COLLECT.length} found.</p>${it ? `<div class="detail">${icon(id, 'ic xl')}<div><h3>${it.name}</h3><p>${it.about}${CROPS[id] ? ` Grows in ${CROPS[id].seasons.map((q) => SEASONS[q]).join(' and ')}.` : ''}</p></div></div>` : ''}${KIND.filter(([k]) => COLLECT.some((q) => ITEMS[q].kind === k)).map(([k, n]) => `<h3 class="sec">${n}</h3><div class="grid">${COLLECT.filter((q) => ITEMS[q].kind === k).map((q) => (G.found[q] ? `<button class="slot${q === id ? ' on' : ''}" data-act="find" data-id="${q}" aria-label="${esc(ITEMS[q].name)}">${icon(q)}</button>` : `<span class="slot un" title="Not found yet">${icon(q)}</span>`)).join('')}</div>`).join('')}`}${foot()}`;
    },
    shop(G, s) {
        const sell = s.shop !== 'buy', list = carried(G).filter((k) => ITEMS[k].sell && ITEMS[k].kind !== 'token'), n = s.n || 1;
        const amt = `<div class="seg">${[1, 5, 'all'].map((k) => `<button class="${n === k ? 'on' : ''}" data-act="amt" data-n="${k}">${k === 'all' ? (sell ? 'All' : '×10') : '×' + k}</button>`).join('')}</div>`;
        return `<h2>Pip’s stall <span class="right">${coin(G.credits)}</span></h2><div class="tabs"><button class="tab${sell ? '' : ' on'}" data-act="shop" data-id="buy">Buy</button><button class="tab${sell ? ' on' : ''}" data-act="shop" data-id="sell">Sell</button></div>${amt}
        ${sell ? (list.length ? `<div class="deals">${list.map((k) => { const m = n === 'all' ? G.inv[k] : Math.min(n, G.inv[k]); return `<button class="deal" data-act="sell" data-id="${k}">${icon(k)}<span class="grow">${ITEMS[k].name}<small>you have ${G.inv[k]}</small></span><span>${m > 1 ? `×${m} ` : ''}${coin(price(G, k) * m)}</span></button>`; }).join('')}</div>` : '<p class="empty">Nothing to sell yet. Pip is patient. Pip is a robot.</p>')
        : `<div class="deals">${shopList(G).map(([k, c]) => { const m = n === 'all' ? 10 : n; return `<button class="deal" data-act="buy" data-id="${k}"${G.credits < c * m ? ' aria-disabled="true"' : ''}>${icon(k)}<span class="grow">${ITEMS[k].name}<small>${ITEMS[k].kind === 'seed' ? ITEMS[k].about + ` · sells ${CROPS[ITEMS[k].crop].sell}` : `you have ${G.inv[k] || 0}`}</small></span><span>${m > 1 ? `×${m} ` : ''}${coin(c * m)}</span></button>`; }).join('')}</div>`}${foot()}`;
    },
    orders(G) {
        return `<h2>Notice board</h2><p class="dim">Neighbours pay well for what they need, and remember who helped.</p>${G.orders.map((o, k) => { const h = G.inv[o.item] || 0; return `<div class="line">${pic(`face/${o.who}_n`, 'ic lg faceic')}<div class="grow"><h3>${PEOPLE[o.who].short} would like ${o.n} ${ITEMS[o.item].name}</h3><p>${icon(o.item, 'ic xs')} You have ${h}. ${o.days} day${o.days === 1 ? '' : 's'} left.</p></div><div class="col">${coin(o.pay)}${btn('Hand over', 'order', { id: k }, { primary: 1, off: h < o.n })}</div></div>`; }).join('') || '<p class="empty">All done. New notes go up in the morning.</p>'}${foot()}`;
    },
    cook(G) {
        return `<h2>The Galley</h2>${isUp(G, 'galley') && G.built.galley ? `<p class="dim">Energy ${Math.round(G.energy)} of ${ENERGY}.</p>${Object.keys(RECIPES).map((k) => `<div class="line">${icon(k, 'ic lg')}<div class="grow"><h3>${ITEMS[k].name}${G.inv[k] ? ` <small>you have ${G.inv[k]}</small>` : ''}</h3><p>${ITEMS[k].about} +${ITEMS[k].food} energy.</p>${cost(G, RECIPES[k])}</div><div class="col">${btn('Cook', 'cook', { id: k }, { primary: 1, off: !has(G, RECIPES[k]) })}${G.inv[k] ? btn('Eat', 'eat', { id: k }, { off: G.energy >= ENERGY }) : ''}</div></div>`).join('')}` : ''}${foot()}`;
    },
    animals(G) {
        return `<h2>The Barn <span class="right">${coin(G.credits)}</span></h2>${Object.keys(ANIMALS).map((k) => { const d = ANIMALS[k]; return `<div class="line">${pic(`animal/${k}2`, 'ic lg')}<div class="grow"><h3>${d.name}</h3><p>${d.about} Gives ${ITEMS[d.good].name}.</p></div><div class="col">${coin(d.price)}${btn('Bring home', 'animal', { id: k }, { primary: 1, off: G.credits < d.price || G.animals.length >= barnRoom })}</div></div>`; }).join('')}<h3 class="sec">Living here (${G.animals.length}/${barnRoom})</h3>${G.animals.length ? `<div class="deals">${G.animals.map((a) => `<div class="deal">${pic(`animal/${a.k}2`, 'ic')}<span class="grow"><b>${esc(a.name)}</b><small>${a.ready ? `${ITEMS[ANIMALS[a.k].good].name} ready` : a.pet ? 'Petted today' : 'Would like a pat'}</small></span>${bar(a.love / 100, 'love')}</div>`).join('')}</div>` : '<p class="empty">Quiet in here.</p>'}<p class="dim">They graze on their own. In Longnight each eats one Reed Fibre a day.</p>${foot()}`;
    },
    machine(G, s) {
        const m = G.placed[s.i]; if (!m || !PROCESS[m.k]) return foot(); const busy = m.left > 0;
        const make = (r, k) => (r.in.any ? JAMMABLE.filter((q) => G.inv[q] >= r.in.any).map((q) => `<button class="deal" data-act="fill" data-k="${k}" data-id="${q}">${icon(q)}<span class="grow">2 ${ITEMS[q].name}<small>you have ${G.inv[q]}</small></span>→ ${icon(r.out)}</button>`).join('') || '<p class="empty">Bring two of the same fruit or vegetable.</p>'
            : `<div class="line">${icon(r.out, 'ic lg')}<div class="grow"><h3>${ITEMS[r.out].name}</h3>${cost(G, r.in)}<p class="dim">Takes ${r.min / 60} hour${r.min > 60 ? 's' : ''}.</p></div>${btn('Start', 'fill', { k }, { primary: 1, off: !has(G, r.in) })}</div>`);
        return `<h2>${PLACE[m.k].name}</h2>${busy ? `<div class="detail">${icon(m.out, 'ic xl')}<div class="grow"><h3>Making ${ITEMS[m.out].name}</h3><p>Ready in ${Math.floor(m.left / 60)}:${String(Math.floor(m.left % 60)).padStart(2, '0')}. It carries on overnight.</p>${bar(1 - m.left / m.of)}</div></div>` : PROCESS[m.k].map(make).join('')}${foot()}`;
    },
    home(G) {
        const eat = carried(G).filter((k) => ITEMS[k].food).slice(0, 8), late = G.t >= 18 * 60;
        return `<h2>Home</h2><div class="homepic" style="background-image:url(art/bg/cabin.webp)"></div><p>${G.married ? `${PEOPLE[G.married].short} left a light on for you.` : late ? 'The bed looks very soft.' : 'It is still light out, but nobody will judge you.'} Sleeping starts a new day, and the crops you watered will have grown.</p>${eat.length ? `<h3 class="sec">A snack first? Energy ${Math.round(G.energy)}/${ENERGY}</h3><div class="grid">${eat.map((k) => slot(G, k, {}, 'eat')).join('')}</div>` : ''}<div class="sheet-foot"><button class="btn" data-act="close">Not yet</button><button class="btn primary" data-act="sleep">Sleep until morning</button></div>`;
    },
    report(G) {
        const r = G.report; if (!r) return foot(); const got = Object.entries(r.got);
        return `<h2>${SEASONS[G.season]} ${G.day}</h2><p class="dim">Good morning, ${esc(G.name)}. ${{ clear: 'Clear skies.', rain: 'It is raining.', snow: 'It is snowing.' }[G.weather]}${G.built.observatory ? ` Nao says tomorrow: ${G.tomorrow === 'clear' ? 'clear' : G.season === 3 ? 'snow' : 'rain'}.` : ''}</p>${r.earned ? `<p>You earned ${coin(r.earned)} yesterday.</p>` : ''}${got.length ? `<h3 class="sec">Overnight</h3><div class="grid">${got.map(([k, n]) => `<span class="slot" title="${esc(ITEMS[k].name)}">${icon(k)}<b>+${n}</b></span>`).join('')}</div>` : ''}${r.notes.length ? `<ul class="notes">${r.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}<div class="sheet-foot"><button class="btn primary" data-act="report">Start the day</button></div>`;
    },
    gift(G, s) {
        const w = s.who, p = G.people[w], list = carried(G).filter((k) => !['seed', 'place'].includes(ITEMS[k].kind)), face = { love: '💗', like: '🙂', ok: '·', meh: '💧' };
        return `<h2>A present for ${PEOPLE[w].short}</h2><p class="dim">${p.gifted ? 'You have already given a present today, but a token is always welcome.' : 'One a day. You will remember what they thought of it.'}</p><div class="grid">${list.filter((k) => !p.gifted || ITEMS[k].kind === 'token').map((k) => `<button class="slot named" data-act="give" data-id="${k}">${icon(k)}<b>${G.inv[k]}</b><small>${ITEMS[k].name}</small>${p.tastes?.[k] ? `<em>${face[p.tastes[k]]}</em>` : ''}</button>`).join('') || '<p class="empty">Nothing in your pack to give.</p>'}</div>${foot()}`;
    },
};
function person(G, w) {
    const p = G.people[w], c = PEOPLE[w], t = p.tastes || {}, by = (r) => Object.keys(t).filter((k) => t[k] === r), row = (r, n) => (by(r).length ? `<p><b>${n}</b> ${by(r).map((k) => `<span class="taste">${icon(k, 'ic xs')}${ITEMS[k].name}</span>`).join(' ')}</p>` : '');
    return `${tabs('people')}<div class="person" style="--c:${c.color}">${pic(`face/${w}_${G.partner === w || G.married === w ? 'b' : 'h'}`)}<div class="grow"><h2>${c.name}</h2><p class="dim">${c.job}${G.married === w ? ' · Married to you' : G.partner === w ? ' · Your partner' : ''}</p>${heartsRow(p)}<p>${nextStep(G, w)}</p></div></div>${p.gifted ? '<p class="dim">Had a present today.</p>' : ''}${row('love', 'Loves')}${row('like', 'Likes')}${row('ok', 'Doesn’t mind')}${row('meh', 'Not keen on')}${Object.keys(t).length ? '' : '<p class="dim">You don’t know their taste yet. Give them something and see.</p>'}${ROMANCE.includes(w) && G.partner === w && !G.married ? `<div class="acts">${btn('Go back to being friends', 'part', { id: w })}</div>` : ''}<div class="sheet-foot"><button class="btn" data-act="who" data-id="">Everyone</button><button class="btn primary" data-act="close">Close</button></div>`;
}
void recipeFor;
