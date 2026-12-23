// What every tab and every sheet says, as HTML made from the game state. Nothing here changes the game.
import * as D from '../sim/data.js';
import * as S from '../sim/game.js';
import { ico, src, symArt, chips, go, cost, bar, rate, fmt, left, CUR } from './bits.js';

const sec = (G, t) => left((t - G.now) / 1000), until = (G, w) => left(S.untilReset(G, w) / 1000);
const U = (G) => S.unit(G);
const done = '<span class="tick">✓</span>';
const odds = (rows) => `<details class="odds"><summary>The odds</summary><table>${rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table></details>`;
export const ARCADE = ['wheel', 'scratch', 'caps', 'slots', 'wrap', 'pick', 'plinko', 'code'];
const FACE = { wheel: 'c-red', scratch: 'c-blue', caps: 'c-pink', slots: 'c-violet', wrap: 'c-mint', pick: 'c-orange', plinko: 'c-blue', code: 'c-violet' };
const state = (G, id) => ({
    wheel: G.now >= G.wheel.at ? 'Free spin!' : 'Free in ' + sec(G, G.wheel.at), scratch: G.card ? 'Card waiting' : '1 ticket', caps: G.caps ? `${G.caps} to open` : 'Collect stickers', slots: '1, 3 or 10 tickets',
    wrap: G.now >= G.wrap.at ? `${30 - G.wrap.popped.length} left to pop` : 'New sheet ' + sec(G, G.wrap.at), pick: '1 ticket', plinko: '1, 3 or 10 tickets', code: G.code?.done ? 'New code ' + until(G, 'day') : 'One try a day, six guesses',
}[id]);

// ------------------------------------------------------------------ tabs
export const TABS = {
    fair(G, ui) {
        const tap = S.tapCost(G), n = ui.amount, next = D.MACHINES.findIndex((_, i) => !G.machines[i]);
        const ms = (own) => D.MILESTONES.find((m) => m > own);
        const row = (i) => {
            const m = D.MACHINES[i], own = G.machines[i], k = n === 'max' ? Math.max(1, S.maxBuy(G, i)) : n, c = S.machineCost(G, i, k), ok = G.coins >= c, to = ms(own);
            return `<li class="ride${own ? '' : ' new'}" data-k="r${i}"><img src="art/fair/${m.id}.webp" alt=""><div class="mid"><h3>${m.name} ${own ? `<em>${own}</em>` : ''}</h3>${own ? `<p>${rate(S.machineRate(G, i))} coins a second</p>${to ? bar(own - (D.MILESTONES[D.MILESTONES.indexOf(to) - 1] || 0), to - (D.MILESTONES[D.MILESTONES.indexOf(to) - 1] || 0), `×2 at ${to}`) : ''}` : `<p>${m.line}</p>`}</div>${go({ t: 'buy', i, n }, `<small>${own ? 'Buy' : 'Build'}${k > 1 ? ' ' + k : ''}</small>${cost('coins', c, G.coins)}`, { off: !ok, cls: ok ? 'green' : 'dim', k: 'b' + i })}</li>`;
        };
        if (!S.has(G, 'machines')) return lockedCard('machines');
        const re = S.has(G, 'reinstall'), gain = S.loyalGain(G);
        return `<div class="lead"><h2>The Funfair</h2><p><b>${rate(S.perSec(G))}</b> coins a second, <b>${rate(S.perTap(G))}</b> a tap</p><div class="seg" role="group" aria-label="How many to buy">${[1, 10, 'max'].map((x) => `<button data-amount="${x}" aria-pressed="${x === n}">${x === 'max' ? 'Max' : '×' + x}</button>`).join('')}</div></div>
        <ul class="rides"><li class="ride tapup" data-k="tap">${ico('coin')}<div class="mid"><h3>Bigger Taps <em>${G.tapLv}</em></h3><p>Each tap is worth more</p>${ms(G.tapLv) ? bar(G.tapLv, ms(G.tapLv), `×2 at ${ms(G.tapLv)}`) : ''}</div>${go({ t: 'buyTap' }, `<small>Upgrade</small>${cost('coins', tap, G.coins)}`, { off: G.coins < tap, cls: G.coins < tap ? 'dim' : 'green', k: 'bt' })}</li>
        ${D.MACHINES.map((_, i) => (i <= next || next < 0 ? row(i) : i === next + 1 ? `<li class="ride hush" data-k="r${i}"><img src="art/fair/${D.MACHINES[i].id}.webp" alt=""><div class="mid"><h3>???</h3><p>Build the ${D.MACHINES[next].name} first</p></div></li>` : '')).join('')}</ul>
        ${re ? `<button class="card wide c-violet" data-open="reinstall">${ico('rocket')}<span><b>Reinstall</b><small>${gain ? `Start again with +${Math.round(gain * D.LOYAL.bonus * 100)}% for ever` : `Earn ${fmt(D.LOYAL.at)} coins first`}</small></span></button>` : ''}`;
    },
    arcade(G, ui) {
        const red = ui.red(G);
        return `<div class="lead"><h2>The Arcade</h2><p>Tickets buy plays. Tickets are free. Everything is.</p></div><div class="grid">${ARCADE.map((id) => { const f = D.FEATURE[id], open = S.has(G, id); return `<button class="card ${open ? FACE[id] : 'off'}" data-k="${id}" ${open ? `data-open="${id}"` : 'aria-disabled="true"'}>${ico(f.icon)}<b>${f.name}</b><small>${open ? state(G, id) : '🔒 Level ' + f.lv}</small>${dot(red, id)}</button>`; }).join('')}</div>`;
    },
    album(G, ui) {
        if (!S.has(G, 'album')) return lockedCard('album');
        const got = D.STICKERS.filter((s) => G.stickers[s.id]).length, p = ui.page, set = D.SETS[p], red = S.claims(G);
        const pages = [...D.SETS.map((s) => s.name), 'Months'];
        const st = (id, name, rank) => { const k = G.stickers[id] || 0; return `<li class="st r${rank}${k ? '' : ' none'}" data-k="${id}"><img src="art/sticker/${id}.webp" alt="${k ? '' : 'Missing: '}"><b>${name}</b><small>${k ? '★'.repeat(S.stars(k)) + (k > 1 ? ` ×${k}` : '') : p < 6 ? D.RARITY[rank].name : 'Not this year yet'}</small></li>`; };
        return `<div class="lead"><h2>Sticker Album</h2><p><b>${got}</b> of 48. Coins <b>×${S.mult(G).toFixed(2)}</b> from everything you have.</p></div>
        <div class="chipsrow" role="group" aria-label="Album pages">${pages.map((n, i) => `<button data-page="${i}" aria-pressed="${i === p}">${n}${i < 6 && red.some((c) => c.cmd.t === 'set' && c.cmd.i === i) ? '<i class="dot">1</i>' : ''}</button>`).join('')}</div>
        <ul class="stickers">${p < 6 ? set.items.map((s) => st(s.id, s.name, s.rank)).join('') : D.MONTHS.map((n, i) => st('month' + (i + 1), n, 3)).join('')}</ul>
        ${p < 6 ? (G.sets[p] ? `<p class="note">${done} Set complete: +${D.SET_BONUS * 100}% coins</p>` : `<div class="setrow">${chips(D.SET_PRIZE, U(G))}${go({ t: 'set', i: p }, S.setDone(G, p) ? 'Claim the set' : `${set.items.filter((s) => G.stickers[s.id]).length} of 8`, { off: !S.setDone(G, p), cls: S.setDone(G, p) ? 'gold' : 'dim' })}</div>`) : '<p class="note">One a month, and +25% coins each. They come round again next year.</p>'}
        <button class="card wide c-pink" data-open="caps">${ico('capsule')}<span><b>Open capsules</b><small>${G.caps} waiting</small></span>${dot(ui.red(G), 'caps')}</button>`;
    },
    goals(G, ui) {
        const red = ui.red(G), T = S.has(G, 'pass') ? S.passTier(G) : null;
        const tile = (id, icon, name, small) => { const f = D.FEATURE[id], open = !f || S.has(G, id); return `<button class="card wide ${open ? 'c-white' : 'off'}" data-k="${id}" ${open ? `data-open="${id}"` : 'aria-disabled="true"'}>${ico(icon)}<span><b>${name}</b><small>${open ? small() : '🔒 Level ' + f.lv}</small></span>${dot(red, id)}</button>`; };
        return `<div class="lead"><h2>Goals</h2><p>Five lists of things to finish. None of them matter. Look how nice the bars are.</p></div>
        ${G.quests ? questList(G) : lockedCard('quests')}
        ${tile('pass', 'pass', 'Season Pass', () => `Tier ${T.tier} of ${D.PASS_TIERS}, ends in ${until(G, 'month')}`)}
        ${tile('league', 'trophy', 'Robot League', () => { const s = S.standings(G); return `${D.TIERS[G.league.tier]} League, place ${s.findIndex((r) => r.you) + 1} of 12`; })}
        ${tile('trophies', 'medal', 'Trophies', () => `${Object.values(G.trophies).reduce((a, b) => a + b, 0)} of ${D.TROPHIES.length * 5} medals`)}
        ${tile('hooks', 'book', 'How They Hook You', () => `${Object.keys(G.hooks).length} of ${D.FEATURES.length} cards read`)}`;
    },
};
const lockedCard = (id) => { const f = D.FEATURE[id]; return `<div class="locked">${ico(f.icon)}<h3>${f.name}</h3><p>Opens at level ${f.lv}. Tap the Big Coin and claim everything red to get there.</p></div>`; };
export const dot = (red, id) => (red[id] ? `<i class="dot">${red[id]}</i>` : red.soft?.includes(id) ? '<i class="dot soft"></i>' : '');
const questList = (G) => `<section class="box"><h3>${ico('check')} Daily List <small>new in ${until(G, 'day')}</small></h3><ul class="list">${G.quests.map((q, i) => { const g = S.questGoal(q), n = S.questN(G, q), ok = n >= g.goal; return `<li class="${q.done ? 'past' : ''}"><div class="mid"><b>${g.text}</b>${bar(n, g.goal, `${Math.floor(n)} / ${g.goal}`)}</div>${q.done ? done : go({ t: 'quest', i }, ok ? 'Claim' : chips(D.QUEST_PRIZE, U(G)), { off: !ok, cls: ok ? 'gold' : 'dim' })}</li>`; }).join('')}
    <li class="last"><div class="mid"><b>Finish all five</b>${chips(D.QUEST_ALL, U(G))}</div>${G.questsAll ? done : go({ t: 'questAll' }, G.quests.every((q) => q.done) ? 'Claim' : `${G.quests.filter((q) => q.done).length} / 5`, { off: !G.quests.every((q) => q.done), cls: G.quests.every((q) => q.done) ? 'gold' : 'dim' })}</li></ul></section>`;

// ------------------------------------------------------------------ sheets: { body, foot }
const betBar = (ui) => `<div class="seg" role="group" aria-label="Tickets for each play">${D.BETS.map((b) => `<button data-bet="${b}" aria-pressed="${b === ui.bet}">×${b}</button>`).join('')}</div>`;
const tick = (G) => `<span class="cost">${ico('ticket')}${G.tickets}</span>`;
export const SHEETS = {
    login(G) {
        const L = G.login, today = L.day === G.day, at = today ? (L.n - 1) % 7 : L.n % 7;
        return { body: `<ol class="week">${D.LOGIN.map((p, i) => `<li class="${i < at || (i === at && today) ? 'past' : i === at ? 'now' : ''}${i === 6 ? ' big' : ''}"><b>Day ${i + 1}</b>${chips(p, U(G))}${i < at || (i === at && today) ? done : ''}</li>`).join('')}</ol>
            <div class="pair"><div>${ico('flame')}<b>${L.streak}</b><small>day streak, best ${L.best}</small></div><div>${ico('freeze')}<b>${L.freezes}</b><small>freezes: each covers a day you miss</small></div></div>
            ${L.broken ? `<div class="box center"><p>Your ${L.broken}-day streak lapsed. You were busy. That is allowed.</p>${go({ t: 'repair' }, `Mend it ${cost('gems', D.REPAIR_GEMS, G.gems)}`, { cls: 'blue', off: G.gems < D.REPAIR_GEMS })}</div>` : ''}<p class="note">Each day of streak adds 2% to every coin you earn.</p>`,
            foot: today ? `<p>Next one in ${until(G, 'day')}</p>` : go({ t: 'login' }, 'Collect the Coin of the Day') };
    },
    gift(G) { const w = G.gift > G.now; return { body: `<div class="hero">${ico('gift', w ? 'grey' : 'bounce')}</div><p class="center">One free gift every ${D.GIFT_WAIT} minutes, for ever.</p>${odds(D.GIFTS.map(([n, p]) => [chips(p, U(G)), n + '%']))}`, foot: w ? `<p>Next gift in ${sec(G, G.gift)}</p>` : go({ t: 'gift' }, 'Open it') }; },
    punch(G) {
        const P = G.punch, w = P.at > G.now;
        return { body: `<ol class="punchcard">${D.PUNCH.map((p, i) => `<li class="${i < P.n ? 'past' : i === P.n ? 'now' : ''}${i === 9 ? ' big' : ''}">${i < P.n ? `<i>✓</i>` : `<b>${i + 1}</b>`}${chips(p, U(G))}</li>`).join('')}</ol><p class="note">Ten check-ins a day. The waits get longer: you have been warned.</p>`, foot: P.n >= 10 ? `<p>All ten! A new card in ${until(G, 'day')}</p>` : w ? `<p>Check in again in ${sec(G, P.at)}</p>` : go({ t: 'punch' }, `Check in (${P.n + 1} of 10)`) };
    },
    play(G) {
        return { body: `<p class="center">You have been here <b>${left(G.play.sec)}</b> today.</p><ul class="list">${D.PLAY.map((p, i) => { const got = i < G.play.got, ok = G.play.sec >= p.min * 60; return `<li class="${got ? 'past' : ''}"><div class="mid"><b>${p.min} minute${p.min > 1 ? 's' : ''}</b>${chips(p.prize, U(G))}</div>${got ? done : i === G.play.got ? (ok ? go({ t: 'play' }, 'Claim') : `<span class="wait">${left(p.min * 60 - G.play.sec)}</span>`) : ico('lock', 'small')}</li>`; }).join('')}</ul>`, foot: '<p>Being away does not lose anything.</p>' };
    },
    week(G) {
        const base = D.WEEK_GEMS + Math.min(7, G.login.streak) * D.WEEK_PER_DAY;
        return { body: `<div class="hero">${ico('gemjar', G.wk.claimed ? 'grey' : 'bounce')}</div><p class="center">${G.wk.claimed ? 'This week\'s jar is empty. A new one on Monday.' : `The jar holds <b>${base} gems</b>: ${D.WEEK_GEMS}, and ${D.WEEK_PER_DAY} for each day of streak up to seven. It also refills one streak freeze.`}</p><h3>This week's list</h3><ul class="list">${D.WEEK_QUESTS.map((q, i) => { const n = S.weekN(G, i), k = G.wk.quests[i].done, ok = n >= q.goal; return `<li class="${k ? 'past' : ''}"><div class="mid"><b>${q.text}</b>${bar(n, q.goal, `${n} / ${q.goal}`)}</div>${k ? done : go({ t: 'weekQuest', i }, ok ? 'Claim' : chips(q.prize), { off: !ok, cls: ok ? 'gold' : 'dim' })}</li>`; }).join('')}</ul>`,
            foot: G.wk.claimed ? `<p>New jar in ${until(G, 'week')}</p>` : go({ t: 'week' }, 'Take the Gems of the Week') };
    },
    month(G) {
        const m = S.dateOf(G.day).m;
        return { body: `<div class="hero"><img class="i ${G.mo.claimed ? '' : 'bounce'}" src="art/sticker/month${m + 1}.webp" alt=""></div><h3 class="center">${D.MONTHS[m]}</h3><p class="center">${G.mo.claimed ? 'It is in your album.' : 'Only this month, and then again every year after that.'}</p>${G.mo.claimed ? '' : `<p class="center">${chips(D.MONTH_PRIZE, U(G))}</p>`}<h3>Days visited this month: ${G.mo.days}</h3><ol class="stamps">${D.STAMPS.map((s, i) => { const got = G.mo.got.includes(i), ok = G.mo.days >= s.days; return `<li class="${got ? 'past' : ok ? 'now' : ''}"><b>${s.days}</b>${chips(s.prize, U(G))}${got ? done : ok ? go({ t: 'stamp', i }, 'Claim') : ''}</li>`; }).join('')}</ol>`,
            foot: G.mo.claimed ? `<p>${D.MONTHS[(m + 1) % 12]} arrives in ${until(G, 'month')}</p>` : go({ t: 'month' }, 'Take the Bonus of the Month') };
    },
    piggy(G) { const cap = S.piggyCap(G), full = G.piggy >= cap * 0.999; return { body: `<div class="hero">${ico('piggy', full ? 'bounce' : '')}</div>${bar(G.piggy, cap, `${fmt(G.piggy)} / ${fmt(cap)}`)}<p class="center">A tenth of everything you earn is copied in here. When the pig is full, use the hammer. The pig is a piece of pottery and does not mind.</p>`, foot: go({ t: 'piggy' }, `${ico('hammer')} ${full ? 'Hammer time' : 'Not full yet'}`, { off: !full, cls: full ? 'gold' : 'dim' }) }; },
    ads(G) { const on = G.boost > G.now, full = G.boost - G.now > (D.AD.max - 20) * 1000; return { body: `<div class="hero">${ico('tv')}</div><p class="center">Watch five seconds of something that does not exist and get <b>double coins for ${D.AD.boost / 60} minutes</b>. It stacks to ${D.AD.max / 60}.</p>${on ? `<p class="center big">×2 for ${sec(G, G.boost)}</p>` : ''}`, foot: `<button class="btn gold" data-ad="boost"${full ? ' aria-disabled="true"' : ''}>${full ? 'All topped up' : 'Watch an advert'}</button>` }; },
    offer(G) {
        const o = S.offerNow(G), c = S.offerCost(G), k = c.gems ? 'gems' : 'coins', end = (G.offer.slot + 1) * D.OFFER_MIN * 60000;
        return { body: `<div class="sale"><span class="burst">−80%</span><h3>${o.name}</h3>${chips(o.prize)}<p><s>${k === 'coins' ? fmt(c[k] * 5) : c[k] * 5}</s> ${cost(k, c[k], G[k])}</p><p class="clock">${sec(G, end)}</p></div><p class="note">It has never once been sold at the crossed-out price.</p>`, foot: G.offer.bought ? '<p>Sold! Another once-in-a-lifetime offer is on its way.</p>' : go({ t: 'offer' }, `Get it ${cost(k, c[k], G[k])}`, { off: G[k] < c[k], cls: G[k] < c[k] ? 'dim' : 'gold' }) };
    },
    chests(G) {
        const busy = G.chests.some((c) => c.at > G.now);
        return { body: `<ul class="slots4">${[0, 1, 2, 3].map((i) => { const c = G.chests[i]; if (!c) return `<li class="empty" data-k="e${i}"><b>Empty</b></li>`; const T = D.CHESTS[c.k], w = c.at > G.now, open = c.at && !w; return `<li data-k="c${i}">${ico(T.id + 'a', open ? 'bounce' : '')}<b>${T.name}</b>${open ? go({ t: 'chestOpen', i }, 'Open!') : w ? `<span class="wait">${sec(G, c.at)}</span>${go({ t: 'chestSkip', i }, `Now ${cost('gems', S.chestSkip(G, i), G.gems)}`, { cls: 'blue', off: G.gems < S.chestSkip(G, i) })}${S.has(G, 'ads') ? `<button class="btn violet" data-ad="chest" data-i="${i}">Advert −${D.AD.chest}m</button>` : ''}` : go({ t: 'chestStart', i }, busy ? `${T.min} min` : `Start: ${T.min} min`, { off: busy, cls: busy ? 'dim' : 'green' })}</li>`; }).join('')}</ul>${bar(G.chestN, D.CHEST_EVERY, G.chests.length >= 4 ? 'All four slots are full' : `Next chest: ${G.chestN} / ${D.CHEST_EVERY} plays or claims`)}${odds(D.CHESTS.map((c) => [`${c.name}: ${c.min} min`, c.w + '%']))}`, foot: '<p>One opens at a time. They keep going while you are away.</p>' };
    },
    wheel(G) { const free = G.now >= G.wheel.at; return { body: `<div class="wheelbox" data-keep><canvas id="wheel" role="img" aria-label="The Lucky Wheel"></canvas><i class="pin"></i></div><p class="center">Jackpot in <b>${D.WHEEL_PITY - G.wheel.pity}</b> spins or fewer, guaranteed.</p>${odds(D.WHEEL.map(([n, p]) => [chips(p, U(G)), n + '%']))}`, foot: free ? go({ t: 'wheel' }, 'Free spin!', { k: 'spin' }) : go({ t: 'wheel', paid: true }, `Spin ${cost('tickets', 1, G.tickets)}`, { off: !G.tickets, cls: G.tickets ? 'gold' : 'dim', k: 'spin' }) + `<p>Free in ${sec(G, G.wheel.at)}. You have ${tick(G)}</p>` }; },
    scratch(G) { return { body: `<div class="scratchbox" id="scratch" data-keep><div class="cells"></div><canvas aria-label="Scratch card"></canvas></div><p class="center" id="scratch-say">${G.card ? 'Rub the silver off with a finger. Match three.' : 'Rub to start a card. Match three. Every card wins something.'}</p>${odds(D.SCRATCH.map((s) => [`<img class="i" src="${symArt(s.sym)}" alt="${s.sym}"> ${chips(s.prize, U(G))}`, s.w + '%']))}`, foot: G.card ? '<button class="btn blue" data-act="scratchall">Scratch it all</button>' : go({ t: 'scratch' }, `New card ${cost('tickets', 1, G.tickets)}`, { off: !G.tickets, cls: G.tickets ? 'gold' : 'dim' }) + `<p>You have ${tick(G)}</p>` }; },
    slots(G, ui) { const n = ui.bet, off = G.tickets < n; return { body: `<div class="machine" id="slots" data-keep><div class="reel"></div><div class="reel"></div><div class="reel"></div></div>${betBar(ui)}<table class="pays">${D.REEL.map((s) => `<tr><td>${`<img class="i" src="${symArt(s.sym)}" alt="${s.sym}">`.repeat(3)}</td><td>${chips(s.three, U(G) * n)}</td><td>${((s.w / 100) ** 3 * 100).toFixed(2)}%</td></tr>`).join('')}<tr><td>Any two</td><td>${chips(D.REEL_PAIR, U(G) * n)}</td><td></td></tr></table>`, foot: go({ t: 'slots', bet: n }, `Pull ${cost('tickets', n, G.tickets)}`, { off, cls: off ? 'dim' : 'gold', k: 'pull' }) + `<p>You have ${tick(G)}</p>` }; },
    plinko(G, ui) { const n = ui.bet, off = G.tickets < n; return { body: `<canvas id="plinko" class="plinko" data-keep role="img" aria-label="The coin drop board"></canvas>${betBar(ui)}<p class="center">×1 is worth ${chips({ coins: 1 }, U(G) * n)}</p>`, foot: go({ t: 'plinko', bet: n }, `Drop ${cost('tickets', n, G.tickets)}`, { off, cls: off ? 'dim' : 'gold', k: 'drop' }) + `<p>You have ${tick(G)}</p>` }; },
    pick(G, ui) { const P = ui.picked; return { body: `<div class="boxes">${[0, 1, 2].map((i) => `<button data-k="p${i}" class="${P ? (P.i === i ? 'mine' : 'other') : ''}" ${P ? 'aria-disabled="true"' : `data-do="{&quot;t&quot;:&quot;pick&quot;,&quot;i&quot;:${i}}"`} aria-label="Box ${i + 1}">${P ? chips(P.boxes[i]) : ico('gift', 'sway')}</button>`).join('')}</div><p class="center">${P ? (P.missed ? 'Look what was in the other one, though.' : 'You picked the best box! It will not feel like that next time.') : 'One is good, one is fine, one is a bit sad.'}</p>`, foot: P ? `<button class="btn gold" data-act="again">Again ${cost('tickets', 1, G.tickets)}</button><p>You have ${tick(G)}</p>` : `<p>Each pick costs ${cost('tickets', 1, G.tickets)}. You have ${tick(G)}</p>` }; },
    wrap(G) { const w = G.wrap.at > G.now; return { body: `<div class="bubbles${w ? ' wait' : ''}">${Array.from({ length: D.WRAP.size }, (_, i) => `<button data-pop="${i}" class="${G.wrap.popped.includes(i) ? 'popped' : ''}" aria-label="Bubble ${i + 1}"></button>`).join('')}</div>`, foot: w ? `<p>Fresh sheet in ${sec(G, G.wrap.at)}</p>` : `<p>One bubble hides gems, one hides a ticket. All thirty: ${chips(D.WRAP.done, U(G))}</p>` }; },
    code(G, ui) {
        const C = G.code, s = (i) => `<img class="i" src="${symArt(D.CODE.syms[i])}" alt="${D.CODE.syms[i]}">`, g = ui.guess;
        return { body: `<ol class="tries">${C.tries.map((t) => `<li>${t.guess.map((x, i) => `<span class="m${t.marks[i]}">${s(x)}</span>`).join('')}</li>`).join('')}${C.done ? '' : `<li class="now">${[0, 1, 2].map((i) => `<span>${g[i] === undefined ? '?' : s(g[i])}</span>`).join('')}</li>`}</ol>
            ${C.done ? `<p class="center">${C.won ? 'Cracked it!' : `It was ${C.secret.map(s).join('')}. So close. (It was not that close.)`}</p>` : `<div class="syms">${D.CODE.syms.map((n, i) => `<button data-sym="${i}" aria-label="${n}" ${g.includes(i) ? 'aria-pressed="true"' : ''}>${s(i)}</button>`).join('')}</div><p class="note"><span class="key m2"></span> right place <span class="key m1"></span> wrong place <span class="key m0"></span> not in it. No picture is used twice. Guess ${C.tries.length + 1} of ${D.CODE.tries}.</p>`}`,
            foot: C.done ? `<p>New code in ${until(G, 'day')}</p>` : `<button class="btn dim" data-act="rub">Rub out</button>${go({ t: 'code', guess: g }, 'Try it', { off: g.length < 3, cls: g.length < 3 ? 'dim' : 'gold' })}` };
    },
    caps(G) { return { body: `<div class="hero">${ico('capsule', G.caps ? 'bounce' : '')}</div><p class="center"><b>${G.caps}</b> capsule${G.caps === 1 ? '' : 's'} to open. ${D.STICKERS.filter((s) => G.stickers[s.id]).length} of 48 stickers found.</p><p class="center">Epic or better within <b>${D.PITY_EPIC - G.pity.epic}</b>, legendary within <b>${D.PITY_LEGEND - G.pity.legend}</b>.</p>${odds(D.RARITY.map((r) => [`${r.name}: +${Math.round(r.bonus * 100)}% coins a star`, r.p + '%']))}<p class="note">Doubles pay gems and add stars at 2, 4, 8 and 16.</p>`,
        foot: G.caps ? go({ t: 'capsule', n: 1 }, 'Open one') + (G.caps >= 10 ? go({ t: 'capsule', n: 10 }, 'Open ten', { cls: 'violet' }) : '') : go({ t: 'capsule', n: 1, gems: true }, `One ${cost('gems', D.CAP_GEMS, G.gems)}`, { cls: 'blue', off: G.gems < D.CAP_GEMS }) + go({ t: 'capsule', n: 10, gems: true }, `Ten ${cost('gems', D.CAP_GEMS * 9, G.gems)}`, { cls: 'violet', off: G.gems < D.CAP_GEMS * 9 }) }; },
    pass(G) {
        const T = S.passTier(G), P = G.pass, cell = (p, i, gold) => { const k = gold ? P.paid : P.free, got = i < k, ok = i < T.tier && i === k && (!gold || P.gold); return `<div class="${got ? 'past' : ''}${gold ? ' au' : ''}">${chips(p, U(G))}${got ? done : ok ? go({ t: 'pass', gold: !!gold }, 'Claim') : gold && !P.gold ? ico('lock', 'small') : ''}</div>`; };
        return { body: `${bar(T.xp, T.need, T.need ? `Tier ${T.tier}: ${Math.floor(T.xp)} / ${T.need}` : 'Finished!')}<div class="track"><header><b>Free</b><i></i><b>Golden</b></header>${D.PASS.map((r, i) => `<div class="tier${i < T.tier ? ' on' : ''}" data-k="t${i}">${cell(r.free, i, false)}<i>${i + 1}</i>${cell(r.gold, i, true)}</div>`).join('')}</div>`,
            foot: P.gold ? `<p>Golden Pass on. The season ends in ${until(G, 'month')}</p>` : go({ t: 'goldPass' }, `Golden Pass ${cost('gems', D.PASS_GEMS, G.gems)}`, { off: G.gems < D.PASS_GEMS, cls: G.gems < D.PASS_GEMS ? 'dim' : 'gold' }) + `<p>Ends in ${until(G, 'month')}</p>` };
    },
    league(G) {
        const L = G.last, rows = S.standings(G);
        return { body: `${L ? `<div class="box center"><h3>Last week: place ${L.place + 1}${L.up ? ', and up you go!' : ''}</h3>${go({ t: 'league' }, 'Claim the prize')}</div>` : ''}<h3 class="center">${D.TIERS[G.league.tier]} League</h3><ol class="board">${rows.map((r, i) => `<li class="${r.you ? 'you' : ''}${i < 3 ? ' top' : ''}"><b>${i + 1}</b><img src="${r.you ? 'art/dot/joy' : 'art/robot/r' + r.robot}.webp" alt=""><span>${r.name}${r.you ? '' : ' <small>robot</small>'}</span><em>${fmt(r.pts)}</em></li>`).join('')}</ol><p class="note">All eleven are robots on a timer. They cannot see you. The first three move up a league on Monday.</p>`, foot: `<p>The week ends in ${until(G, 'week')}</p>` };
    },
    trophies(G) { return { body: `<ul class="list">${D.TROPHIES.map((t) => { const got = G.trophies[t.stat] || 0, n = G.stats[t.stat] || 0, goal = t.goals[Math.min(got, 4)], ok = got < S.trophyTier(G, t); return `<li class="${got >= 5 ? 'past' : ''}"><div class="mid"><b>${t.name}</b> <small>${'●'.repeat(got)}${'○'.repeat(5 - got)}</small>${bar(n, goal, `${fmt(n)} / ${fmt(goal)} ${t.unit}`)}</div>${got >= 5 ? done : go({ t: 'trophy', id: t.stat }, ok ? 'Claim' : chips({ gems: D.TROPHY_GEMS[got] }), { off: !ok, cls: ok ? 'gold' : 'dim' })}</li>`; }).join('')}</ul>`, foot: '<p>A medal for tapping. Somebody had to.</p>' }; },
    hooks(G) { return { body: `<p>Every toy in here is a real trick from real apps. Read a card, get a gem. That is a trick too.</p><ul class="hooks">${D.FEATURES.map((f) => { const open = S.has(G, f.id); return `<li class="${open ? '' : 'off'}" data-k="${f.id}"><button ${open ? `data-hook="${f.id}"` : 'aria-disabled="true"'}>${ico(f.icon)}<span><b>${open ? f.trick : '???'}</b><small>${open ? f.name : 'Level ' + f.lv}</small></span>${open && !G.hooks[f.id] ? ico('gem', 'small') : ''}</button></li>`; }).join('')}</ul>`, foot: `<p>${Object.keys(G.hooks).length} of ${D.FEATURES.length} read</p>` }; },
    reinstall(G) {
        const n = S.loyalGain(G);
        return { body: `<div class="hero">${ico('rocket', n ? 'bounce' : '')}</div><p class="center">Delete the app. Install it again. Your coins, funfair and tap upgrades go. <b>Your level, stickers, gems and trophies stay</b>, and every loyalty point adds ${D.LOYAL.bonus * 100}% to all coins for ever.</p><div class="pair"><div><b>${G.loyalty}</b><small>points now: +${Math.round(G.loyalty * D.LOYAL.bonus * 100)}%</small></div><div><b>+${n}</b><small>if you go now</small></div></div>${n ? '' : `<p class="note">Earn ${fmt(D.LOYAL.at)} coins since your last install. So far: ${fmt(G.run)}.</p>`}`, foot: go({ t: 'reinstall' }, 'Reinstall', { off: !n, cls: n ? 'gold' : 'dim' }) };
    },
};
export const TITLE = { trophies: ['medal', 'Trophies'], hooks: ['book', 'How They Hook You'] };
export const titleOf = (id) => TITLE[id] || [D.FEATURE[id].icon, D.FEATURE[id].name];

// ------------------------------------------------------------------ home
export const SIDE = { l: ['login', 'gift', 'punch', 'play', 'week', 'month'], r: ['piggy', 'ads', 'offer', 'hooks', 'wrap'] };
export function icon(G, id, red) {
    const f = D.FEATURE[id], ic = id === 'hooks' ? 'book' : f.icon, wait = { gift: G.gift, punch: G.punch.n < 10 ? G.punch.at : 0 }[id];
    const small = red[id] ? 'Claim!' : wait > G.now ? sec(G, wait) : id === 'login' ? `Day ${G.login.streak}` : id === 'punch' ? `${G.punch.n}/10` : id === 'play' ? (G.play.got < D.PLAY.length ? left(D.PLAY[G.play.got].min * 60 - G.play.sec) : 'Done') : id === 'week' ? 'Weekly' : id === 'month' ? 'Monthly' : id === 'piggy' ? Math.floor(G.piggy / S.piggyCap(G) * 100) + '%' : id === 'ads' ? (G.boost > G.now ? sec(G, G.boost) : '×2') : id === 'offer' ? (G.offer.bought ? 'Sold' : sec(G, (G.offer.slot + 1) * D.OFFER_MIN * 60000)) : id === 'hooks' ? 'Hooks' : id === 'wrap' ? 'Pop' : '';
    return `<button class="ficon${red[id] ? ' hot' : ''}" data-k="${id}" data-open="${id}" aria-label="${id === 'hooks' ? 'How they hook you' : f.name}${red[id] ? ', something to claim' : ''}">${ico(ic)}<small>${small}</small>${dot(red, id)}</button>`;
}
/** The soonest things to come back for. */
export function nextUp(G) {
    const out = [], add = (id, n, t) => { if (S.has(G, id) && t > G.now) out.push([t, n, id]); };
    add('gift', 'Free Gift', G.gift); if (G.punch.n < 10) add('punch', 'Check in', G.punch.at); add('wheel', 'Free spin', G.wheel.at); for (const c of G.chests) add('chests', D.CHESTS[c.k].name, c.at);
    if (S.has(G, 'play') && G.play.got < D.PLAY.length) add('play', 'Stay a While', G.now + (D.PLAY[G.play.got].min * 60 - G.play.sec) * 1000);
    return out.sort((a, b) => a[0] - b[0])[0] || null;
}
export { src };
