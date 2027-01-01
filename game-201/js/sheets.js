// The sheets: squad, booths, recruiting, prizes, monsters, results and takings. Each draw_<id>(G) fills one; they are methods of UI.

import { HAGGLE, COST, MAX_STAR, MAX_BOOTH, DUPES, STAGES, GRAND } from './config.js';
import { GIRLS, GIRL_IDS, BOOTHS, BOOTH_IDS, MONS, AREAS, TREATS, treatCost, waves, fills, PAIRS, EVENTS, MASTERY, MASTER_COST, eventText, GUESTS, GUEST_JOBS, plots, garland } from './sim/data.js';
import { TAGS, tagsOf, lit, TALENTS, PROPS, statText, onSale, worn, BONDS, bondRank, PERKS, RELICS, TASKS, GOWNS, gownCost, willTire } from './sim/troupe.js';
import { girlStats } from './sim/battle.js';
import { rate, expected, shut, tonight } from './sim/carnival.js';
import { upgradeCost, draftCost, trainCost, trainCap, xpFor, pool, preview, haggleCost } from './sim/game.js';
import { $, stars, ic, por, face, fmt, cost, cmd, pips } from './bits.js';
import { TITLES } from './story.js';

/** What went wrong, as plainly as Sylvie would put it. */
function lesson(r) {
    const f = r.fool || {}, n = (k, one, many) => (k === 1 ? one : many.replace('#', k));
    if (f.laughed) return `Nobody is hurt, only grumpy. He fooled you ${n(f.laughed, 'once', '# times')}. When his lantern goes out he is only joking: hold your Encore.`;
    if (f.swat || f.emptied) return `Nobody is hurt, only grumpy. ${f.emptied ? `He drank ${n(f.emptied, 'a mana bar', '# mana bars')}. ` : ''}Play the girl he wants first, or a pair move; anybody else's Encore bounces off.`;
    if (f.clang) return `Nobody is hurt, only grumpy. ${n(f.clang, 'One Encore', '# Encores')} hit a shut guard. Wait for the hand to pass twelve: the portraits say NOW!`;
    if (f.shelter > 1) return `Nobody is hurt, only grumpy. The bubble drank ${f.shelter} Encores. Play the girl with the pink frame first: the others can wait for the pop.`;
    if (f.soon > 1) return `Nobody is hurt, only grumpy. ${n(f.soon, 'One Encore', '# Encores')} came too soon. Wait until the big one's ring turns gold, and he falls over.`;
    if (f.big > 1) return `Nobody is hurt, only grumpy. The big one's slam landed ${f.big === 2 ? 'twice' : f.big + ' times'}. Keep one Encore back for him, and play it when his ring turns gold.`;
    if (r.foe && f.slam > 2) return `Nobody is hurt, only grumpy. His big move landed ${f.slam} times. Save your Encores until he winds up, and break him.`;
    return 'Nobody is hurt, only grumpy. Morale, a treat, a talent or a rehearsal will help. The stage will wait.';
}

export const Sheets = {
    // ------------------------------------------------------------------ the squad
    draw_roster(G) {
        const free = G.phase === 'day' || G.phase === 'night', g = this.sel, d = GIRLS[g], o = G.girls[g], L = lit(G.squad), at = G.squad.indexOf(g);
        const slot = (i) => { const k = G.squad[i]; return `<button class="slot ${k ? 'full' : ''} ${this.aim === i ? 'aim' : ''}" data-slot="${i}" ${free ? '' : 'disabled'} aria-label="${i < 2 ? 'Front' : 'Back'} place ${i % 2 + 1}: ${k ? GIRLS[k].name : 'empty'}">${k ? por(k) + `<span>${GIRLS[k].name}</span>${G.girls[k].tired ? '<em>Tired</em>' : ''}` : '+'}</button>`; };
        const tag = (t, on) => `<button class="tagchip ${on ? 'on' : ''}" data-tag="${t}" aria-expanded="${this.tag === t}"><b>${TAGS[t].name}</b> ${TAGS[t].girls.filter((q) => G.squad.includes(q)).length}/${TAGS[t].girls.length}${on ? ` +${Math.round(TAGS[t].v[L[t]] * 100)}% ${TAGS[t].text}` : ''}</button>`;
        const near = Object.keys(TAGS).filter((t) => TAGS[t].girls.some((q) => G.squad.includes(q))).sort((a, b) => (b in L) - (a in L));
        let prof = '', foot = '';
        if (o) {
            const s = girlStats(G, g, Math.max(0, at)), tc = trainCost(G, g), m = G.morale[g] || 0, r = bondRank(o), P = worn(G, g);
            const T = (tier) => `<div class="tal"><b aria-label="${tier} stars">${'★'.repeat(tier)}</b>${o.star < tier ? `<span class="dim">Two ways to do her act, at ${tier} stars.</span>` : TALENTS[g][tier].map(([id, n, t]) => `<button class="opt ${o.tal?.[tier] === id ? 'on' : ''}" ${cmd({ t: 'talent', girl: g, tier, id })} ${!free || o.tal?.[tier] === id || (o.tal?.[tier] && G.tickets < 10) ? 'disabled' : ''}><b>${n}</b><span>${t}</span>${o.tal?.[tier] && o.tal[tier] !== id ? `<small>${ic('ticket', 'tickets')} 10 to change</small>` : ''}</button>`).join('')}</div>`;
            const wear = (sl, name) => { const p = P.find((q) => PROPS[q].slot === sl), any = Object.keys(G.props).some((q) => PROPS[q].slot === sl); return `<button class="wear" data-wear="${sl}" ${free && any ? '' : 'disabled'}>${p ? ic(PROPS[p].icon) : '<i></i>'}<span><b>${p ? PROPS[p].name : name}</b>${p ? statText(PROPS[p].st) : any ? 'Choose one' : 'Bosses and the Prize Counter have them'}</span></button>`; };
            const pick = this.wear ? `<div class="picker">${Object.keys(G.props).filter((p) => PROPS[p].slot === this.wear).map((p) => `<button class="opt ${G.props[p] === g ? 'on' : ''}" ${cmd({ t: 'equip', prop: p, girl: G.props[p] === g ? null : g })}>${ic(PROPS[p].icon)}<b>${PROPS[p].name}</b><span>${statText(PROPS[p].st)}</span>${G.props[p] && G.props[p] !== g ? `<small>worn by ${GIRLS[G.props[p]].name}</small>` : G.props[p] === g ? '<small>tap to take off</small>' : ''}</button>`).join('')}</div>` : '';
            prof = `<section class="prof" style="--c:${d.color}"><header>${o.gown === 1 ? `<canvas class="gownpic" data-sprite="${g}-g idle"></canvas>` : por(g, d.name)}<div><h3>${d.name} ${stars(o.star)}</h3><p>${r > 4 ? `<b>${TITLES[g]}</b>` : d.job} · ${d.role}</p><p>Level ${o.lv}${o.tired ? ' · <b class="warn">Tired: 15% less health and half morale until she has a day or a night off</b>' : ''}</p><div class="xp" style="--v:${o.xp / xpFor(o.lv)}" title="Experience"></div>
                <div class="stat"><span>${ic('hp', 'Health')} ${fmt(s.max)}</span><span>${ic('fight', 'Attack')} ${Math.round(s.atk)}</span><span>${ic('fast', 'Seconds between attacks')} ${s.int.toFixed(2)} s</span><span>${ic('burst', 'Crit')} ${Math.round(s.crit * 100)}%</span></div></div></header>
                <p>${ic('sun')} <b>${d.skill}</b> ${d.skillText}</p><p>${ic('moon')} <b>${BOOTHS[d.booth].name}</b> Working there gives her ${d.morale.text} for the next battle.${m ? ` <span class="tag">Morale ${Math.round(m * (o.tired ? 50 : 100))}%</span>` : ''}</p>
                <p>${tagsOf(g).map((t) => `<span class="tagchip ${t in L && at >= 0 ? 'on' : ''}"><b>${TAGS[t].name}</b></span>`).join(' ')}</p>
                <h4>Her act ${o.star < MAX_STAR ? `<small>copies for the next star: ${o.dup} of ${DUPES[o.star]}</small>` : ''}</h4>${T(2)}${T(3)}
                ${o.star >= MAX_STAR ? `<div class="gownbox"><canvas data-sprite="${g}-g joy"></canvas><div><h4>${ic('dress')} ${GOWNS[g].name}</h4><p>Her Gala costume: ${statText(GOWNS[g].st)}, for good.</p><button class="btn ${o.gown ? '' : 'primary'}" ${cmd({ t: 'gown', girl: g })} ${free && (o.gown || G.gold >= gownCost(G)) ? '' : 'disabled'}>${o.gown === 1 ? 'Everyday clothes' : o.gown ? 'Put it on' : `Have it made ${ic('gold', 'gold')} ${fmt(gownCost(G))}`}</button></div></div>` : ''}
                <h4>Hat and prop</h4><div class="wears">${wear('hat', 'No hat')}${wear('prop', 'No prop')}</div>${pick}
                <h4>Friendship ${pips(r, 5, 'hearts')} <small>${r < 5 ? `${BONDS[r] - (o.bond || 0)} more battles or nights at her booth` : 'Friends for ever'}</small></h4><p class="dim">${PERKS.slice(2).map((t, i) => `<span class="${r > i + 1 ? 'got' : ''}">${t}</span>`).join(' · ')}</p></section>`;
            foot = `<button class="btn" ${cmd({ t: 'slot', slot: at, girl: null })} ${free && at >= 0 && G.squad.filter(Boolean).length > 1 ? '' : 'disabled'}>Rest</button><button class="btn primary" ${cmd({ t: 'train', girl: g })} ${free && tc && G.gold >= tc ? '' : 'disabled'}>${tc ? `Rehearse ${d.name} ${ic('gold', 'gold')} ${tc}` : `Level ${trainCap(G)} is the most for now`}</button>`;
        } else prof = `<section class="prof"><header><i class="shade">${por(g)}</i><div><h3>???</h3><p>${d.job}</p><p>${pool(G).includes(g) ? 'She might be waiting in the Recruit Tent.' : `She may come looking for work once ${MONS[AREAS[d.after / 5 - 1].boss].name} is beaten.`}</p></div></header></section>`;
        $('roster-body').innerHTML = `<div class="form"><div class="lab">${ic('shield')} Front: takes 20% less</div><div class="lab">${ic('arrow')} Back: hits 15% harder</div>${[0, 1, 2, 3].map(slot).join('')}</div>
            <p class="dim">${this.aim >= 0 ? 'Now tap another place, or a girl below.' : 'Tap a place, then a girl. Dragging works too.'}</p><p>${near.map((t) => tag(t, t in L)).join(' ')}</p>${this.tag ? `<p class="tagline"><b>${TAGS[this.tag].name}</b>: ${TAGS[this.tag].girls.map((q) => (G.girls[q] ? GIRLS[q].name : '???')).join(', ')}. ${TAGS[this.tag].v.map((v, i) => `${['Two', 'Three or more'][i]} of them in the squad: +${Math.round(v * 100)}% ${TAGS[this.tag].text} for everyone`).join('. ')}.</p>` : ''}
            <div class="girls">${GIRL_IDS.map((k) => { const q = G.girls[k]; return `<button class="gc ${q ? '' : 'no'} ${k === g ? 'sel' : ''} ${G.squad.includes(k) ? 'in' : ''}" data-sel="${k}" aria-label="${q ? GIRLS[k].name : 'Someone you have not met'}">${por(k)}${q ? `<em>${q.lv}</em>` : ''}${q && free && trainCost(G, k) && G.gold >= trainCost(G, k) ? '<i class="plus" title="She can rehearse">+1</i>' : ''}<span>${q ? GIRLS[k].name : '?'}</span></button>`; }).join('')}</div>${prof}
            ${G.relics.length ? `<h3>Relics of the road</h3><p>${[...new Set(G.relics)].map((k) => `<span class="tag">${ic(RELICS[k].icon)} ${RELICS[k].name}${G.relics.filter((q) => q === k).length > 1 ? ' x' + G.relics.filter((q) => q === k).length : ''}</span>`).join(' ')}</p>` : ''}`;
        $('roster-foot').innerHTML = foot; $('roster-foot').hidden = !foot;
        if (this.bring) { this.bring = false; const c = $('roster-body').querySelector('.prof'), box = $('roster').querySelector('.sheet'), r = c?.getBoundingClientRect(), b = $('roster-foot').getBoundingClientRect(); if (r && r.top + 130 > Math.min(b.top, innerHeight)) c.scrollIntoView({ block: 'start', behavior: this.settings?.calm ? 'auto' : 'smooth' }); }      // on a small phone her page is below the fold
        this.drag();
    },

    // ------------------------------------------------------------------ the booths, a thumb-sized row each
    draw_booths(G) {
        const night = G.phase === 'night', owned = Object.keys(G.girls), at = (g) => BOOTH_IDS.find((b) => G.assign[b] === g), E = EVENTS[G.show], open = BOOTH_IDS.filter((b) => G.assign[b]).length;
        const own = plots(G).map((b) => BOOTHS[b].girl).filter((g) => G.girls[g]), tired = (L) => L.filter((g) => willTire(G, g)).length;
        const restful = night && !E?.swap && tired(own) > 0, restBest = restful && preview(G, true).gold > preview(G, false).gold;      // gold frame on whichever brings more
        const promise = (rest) => { const p = preview(G, rest), o = preview(G, !rest); p.best = restful && p.gold > o.gold; return `<small>${p.best ? '<b>Best tonight:</b> ' : ''}about ${fmt(p.gold)} gold, more with acts and tips · ${p.tired ? p.tired + ' tired' : 'all fresh'}</small>`; };
        const row = (b) => {
            const d = BOOTHS[b], lv = G.booths[b], g = G.assign[b], r = rate(G, b), k = upgradeCost(G, b), can = k && night && G.gold >= k.gold && G.cloth >= k.cloth && G.tickets >= k.tickets, no = shut(G, b);
            const pick = this.booth === b && !no ? `<div class="picker">${owned.map((q) => { const was = G.assign[b]; G.assign[b] = q; const w = rate(G, b); G.assign[b] = was; return `<button class="opt ${q === g ? 'on' : ''}" ${cmd({ t: 'assign', booth: b, girl: q === g ? null : q })} ${night ? '' : 'disabled'}>${face(q, q === d.girl ? 0 : 3)}<b>${GIRLS[q].name}${G.girls[q].tired ? ' (tired)' : ''}</b><span>${(w.gold).toFixed(w.gold < 10 ? 1 : 0)} gold a visit${q === d.girl ? ', and morale' : w.second ? ', she is good at it' : ''}${willTire(G, q) ? ' <b class="warn">will be tired</b>' : ''}</span><small>${q === g ? 'tap to send home' : at(q) ? `now at ${BOOTHS[at(q)].name}` : G.squad.includes(q) ? 'fights tomorrow' : 'free'}</small></button>`; }).join('')}</div>` : '';
            return `<section class="bh ${g && !no ? 'lit' : ''} ${no ? 'shut' : ''}" id="bh-${b}"><canvas data-sprite="booth-${b} ${lv >= GRAND ? 'v2' : 'v1'}"></canvas><div class="bt"><h3>${d.name}</h3>${pips(lv, MAX_BOOTH)}<p>${no ? '<span class="tag off">Shut tonight</span>' : g ? `${E?.swap ? (r.synergy ? '' : '<span class="tag">New: x2</span> ') : r.synergy ? '<span class="tag">Hers: x2</span> ' : r.second ? '<span class="tag">Good at it: x1.5</span> ' : ''}${G.who && G.who === g && E?.who !== undefined ? `<span class="tag ${E.who ? '' : 'off'}">${E.who ? 'Fan club: x3' : 'Spies!'}</span> ` : ''}${r.stage ? `<span class="tag">Stage +${G.master.stage ? 40 : 20}%</span> ` : ''}<b>${r.gold < 10 ? r.gold.toFixed(1) : Math.round(r.gold)}</b> gold a visit` : `<span class="dim">${G.girls[d.girl] ? `${GIRLS[d.girl].name}'s booth` : 'Waiting for its performer'}</span>`}</p></div>
                <button class="wk ${g ? 'on' : ''} ${g === d.girl ? 'hers' : ''}" data-booth="${b}" ${no ? 'disabled' : ''} aria-expanded="${this.booth === b}" aria-label="${d.name}: ${g ? GIRLS[g].name + ' works here. Change' : 'choose who works here'}">${g ? por(g) : '+'}</button>
                ${!k && G.master[b] ? `<span class="mastered">${ic('trophy')}<b>${MASTERY[b].name}</b></span>` : !k ? `<button class="btn up" ${cmd({ t: 'master', booth: b })} ${night && Object.entries(MASTER_COST).every(([q, v]) => G[q] >= v) ? '' : 'disabled'} aria-label="Master ${d.name}: ${MASTERY[b].text}"><span>Master ${ic('trophy')}</span>${cost(G, MASTER_COST)}</button>` : night && !can && G.gold >= k.gold + (haggleCost(G) || 1e9) && G.tickets >= k.tickets && G.cloth < k.cloth ? `<button class="btn up" ${cmd({ t: 'haggle' })} aria-label="Buy ${HAGGLE.cloth} materials for ${haggleCost(G)} gold"><span>Needs ${ic('cloth', 'materials')} ${k.cloth - G.cloth} more</span>${HAGGLE.cloth} for ${ic('gold', 'gold')} ${haggleCost(G)}</button>` : `<button class="btn up" ${cmd({ t: 'upgrade', booth: b })} ${can ? '' : 'disabled'} aria-label="Upgrade ${d.name}">${k ? `<span>Upgrade${lv + 1 === GRAND ? ' ' + ic('crown') : ''}</span>${cost(G, k)}` : ''}</button>`}${pick}${!k ? `<p class="mline">${G.master[b] ? '' : `<b>${MASTERY[b].name}:</b> `}${MASTERY[b].text}</p>` : ''}</section>`;
        };
        $('booths-body').innerHTML = `${E ? `<div class="event">${ic(E.icon)}<p><b>Tonight: ${E.name}</b> ${eventText(G)}</p></div>` : ''}<p>About <b>${expected(G)}</b> guests tonight.${G.assign.stage ? '' : ' Without an act on the Main Stage the crowd stays small.'}${E?.limit ? ` <b>${open} of ${E.limit}</b> booths have power.` : ''}</p>
            <div class="row2"><button class="btn ${restBest ? '' : 'primary'}" ${cmd({ t: 'auto' })} ${night ? '' : 'disabled'}>${E?.swap ? 'Everyone somewhere new' : 'Everyone to her own booth'}${night ? promise(false) : ''}</button><button class="btn ${restBest ? 'primary' : ''}" ${cmd({ t: 'auto', rest: true })} ${night && !E?.swap && tired(own) ? '' : 'disabled'}>Let the weary rest${night && !E?.swap && tired(own) ? promise(true) : '<small>nobody is weary</small>'}</button></div>${plots(G).map(row).join('')}`;
    },

    // ------------------------------------------------------------------ recruiting
    draw_recruit(G) {
        const dc = draftCost(G), D = G.draft;
        $('recruit-x').hidden = !!D;
        if (!D) this.eye = null;
        const what = (g) => { const d = GIRLS[g], o = G.girls[g], need = !o && fills(G, g); return { d, o, need: need ? `<span class="need">${need.text}</span>` : '', tag: !o ? 'New!' : o.star >= MAX_STAR ? 'Keepsake: 120 gold' : `Copy ${o.dup + 1} of ${DUPES[o.star]} for ${'★'.repeat(o.star + 1)}` }; };
        if (D && this.eye !== null) {                                    // one card, up close: a slip of the finger never costs a draft
            const g = D.cards[this.eye], { d, o, need, tag } = what(g);
            $('recruit-body').innerHTML = `<div class="closeup" style="--c:${d.color}">${por(g, d.name)}<div><h3>${d.name}<small>${d.job} · ${d.role}</small></h3><em class="${o ? 'dup' : ''}">${tag}</em>${need}
                <p>${ic('sun')} <b>${d.skill}</b> ${d.skillText}</p><p>${ic('moon')} <b>${BOOTHS[d.booth].name}</b> ${BOOTHS[d.booth].text}</p><p>${tagsOf(g).map((t) => `<span class="tagchip">${TAGS[t].name}</span>`).join(' ')}</p></div></div>
                <div class="offer"><button class="btn" data-eye="-">Look at the others</button><button class="btn primary" ${cmd({ t: 'pick', i: this.eye })}>Choose ${d.name}</button></div>`;
            return;
        }
        $('recruit-body').innerHTML = D ? `<p class="plate">${this.hintPick ? this.hintPick.why : 'Three performers step into the light. Tap one to meet her.'}</p><div class="cards">${D.cards.map((g, i) => {
            const { d, o, need, tag } = what(g);
            return `<button class="card ${this.hintPick?.i === i ? 'chosen' : ''}" data-eye="${i}" data-girl="${g}" style="border-color:${d.color}">${por(g, d.name)}<b>${d.name}</b><span class="does">${d.short}</span><span class="more">${ic('moon')} ${BOOTHS[d.booth].name}</span>${need}<em class="${o ? 'dup' : ''}">${tag}</em></button>`; }).join('')}</div>
            <div class="offer"><button class="btn" ${cmd({ t: 'reroll' })} ${G.tickets >= COST.reroll ? '' : 'disabled'}>Three others ${ic('ticket', 'tickets')} ${COST.reroll}</button></div>`
            : `<div class="stagebox"><p>Who will step into the light tonight?</p></div><div class="offer">
            <button class="btn primary" ${cmd({ t: 'draft', star: true })} ${G.star >= COST.star ? '' : 'disabled'}>${ic('star4', 'Starlight')} ${COST.star} Starlight draft<small>always someone new, while there is anyone new</small></button>
            <button class="btn" ${cmd({ t: 'draft' })} ${G.gold >= dc ? '' : 'disabled'}>${ic('gold', 'gold')} ${dc} Gold draft<small>costs more each time tonight</small></button></div>`;
    },

    // ------------------------------------------------------------------ prizes and today's jobs
    draw_prizes(G) {
        const tc = treatCost(G), sale = onSale(G), lg = garland(G);
        $('prizes-body').innerHTML = `<h3>Today's jobs</h3>${G.tasks.map((q) => { const T = TASKS[q.id], done = q.n >= T.need; return `<div class="job ${done ? 'done' : ''}"><i>${done ? '✓' : ''}</i><span>${T.text}${T.need > 1 ? ` <b>${q.n}/${T.need}</b>` : ''}</span>${cost({ gold: 9, cloth: 9, tickets: 9, star: 9 }, T.pay)}</div>`; }).join('')}
            <h3>Treats for the next battle</h3><p class="dim">Each one costs more than the last.</p><div class="treats">${Object.entries(TREATS).map(([id, t]) => `<button class="opt treat ${G.treats[id] ? 'on' : ''}" ${cmd({ t: 'treat', id })} ${!G.treats[id] && G.tickets >= tc ? '' : 'disabled'}>${ic(t.icon)}<b>${t.name}</b><span>${t.text}</span><small>${G.treats[id] ? 'Packed!' : `${ic('ticket', 'tickets')} ${tc}`}</small></button>`).join('')}</div>
            ${sale.length ? `<h3>Hats and props</h3><p class="dim">${G.bought ? 'One a day. Different ones tomorrow.' : 'Yours to keep. One a day.'}</p><div class="treats">${sale.map((p) => `<button class="opt" ${cmd({ t: 'buy', prop: p })} ${!G.bought && G.tickets >= PROPS[p].cost ? '' : 'disabled'}>${ic(PROPS[p].icon)}<b>${PROPS[p].name}</b><span>${statText(PROPS[p].st)}</span><small>${ic('ticket', 'tickets')} ${PROPS[p].cost}</small></button>`).join('')}</div>` : ''}
            <h3>Trade</h3><button class="btn" ${cmd({ t: 'trade' })} ${G.tickets >= 6 ? '' : 'disabled'}>${ic('ticket', 'tickets')} 6 for ${ic('cloth', 'materials')} 5 materials</button> <button class="btn" ${cmd({ t: 'haggle' })} ${haggleCost(G) && G.gold >= haggleCost(G) ? '' : 'disabled'}>${haggleCost(G) ? `${ic('gold', 'gold')} ${haggleCost(G)} for ${ic('cloth', 'materials')} ${HAGGLE.cloth}` : 'The cloth seller has gone home'}</button>${lg ? `<h3>Lanterns for the midway</h3><p class="dim">${G.lights ? `${G.lights} ${G.lights > 1 ? 'strings hang' : 'string hangs'} there now: +${G.lights * 2}% gold every night.` : 'Each string stays up and brings 2% more gold every night.'}</p><button class="btn" ${cmd({ t: 'garland' })} ${G.phase === 'night' && G.cloth >= lg.cloth && G.tickets >= lg.tickets ? '' : 'disabled'}>Hang a string ${ic('lantern')} ${ic('cloth', 'materials')} ${lg.cloth} ${ic('ticket', 'tickets')} ${lg.tickets}</button>${G.phase === 'night' ? '' : '<p class="dim">They go up at night.</p>'}` : ''}`;
    },

    draw_guide(G) {
        const met = new Set(); for (let s = 1; s <= Math.min(STAGES, G.stage); s++) waves(s).flat().forEach(([k]) => met.add(k));
        const trait = (m) => (m.boss ? 'Boss: break him' : m.dive ? 'Runs to your back row' : m.range > 200 ? 'Shoots from afar: use a diver' : m.hp > 300 ? 'Tough: slow it, or bring a blast' : 'Weak alone: hit them together');
        $('guide-body').innerHTML = AREAS.map((a) => `<h3>${a.name}</h3><div class="mons">${[...a.mobs, a.boss].map((k) => { const m = MONS[k], y = met.has(k); return `<div class="mon ${y ? '' : 'no'}"><canvas data-sprite="${k} ${m.boss ? 'hit' : 'idle'}"></canvas><b>${y ? m.name : '???'}</b>${y ? `<span class="tag">${trait(m)}</span><p>${m.text}</p>${m.trick ? `<p class="trick">${ic(m.trick[0])} ${m.trick[1]}</p>` : ''}` : '<p>Not met yet.</p>'}</div>`; }).join('')}</div>`).join('') + `<h3>In every fight</h3><p>${ic('burst')} <b>The big one.</b> A ring closes round his feet before his big move. From the forest on he shrugs off anything early: play an Encore when the ring turns gold, and he falls over and takes double damage.</p><p>${ic('floss')} <b>The bubble charm.</b> It shelters the whole wave, and it drinks every Encore but one kind. Play the girl with the pink frame first: pop it cleanly and the whole wave is stunned.</p><h3>Pair moves: ${Object.keys(G.pairs).length} of ${Object.keys(PAIRS).length} found</h3>${Object.entries(PAIRS).map(([k, q]) => `<p class="pair ${G.pairs[k] ? '' : 'dim'}">${G.pairs[k] ? `<b>${q.name}</b> ${q.text}` : '<b>???</b> Two Encores, close together, in the right order.'}</p>`).join('')}`;
    },

    // ------------------------------------------------------------------ after the battle: one thing after another, and a tap shows it all
    draw_result(G) {
        const r = G.result; if (!r) return;
        const loot = [['gold', r.gold], ['ticket', r.tickets], ['star4', r.star], ['cloth', r.cloth]].filter(([, n]) => n), who = Object.keys(r.hurt), sum = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0) || 1, best = who.sort((a, b) => r.hurt[b] / sum(r.hurt) + (r.took?.[b] || 0) / sum(r.took) * .8 + (r.healed?.[b] || 0) / sum(r.healed) * .5 - (r.hurt[a] / sum(r.hurt) + (r.took?.[a] || 0) / sum(r.took) * .8 + (r.healed?.[a] || 0) / sum(r.healed) * .5));
        const mvp = best[0], bar = (o, k, cls) => `<i class="${cls}" style="--v:${(o?.[k] || 0) / Math.max(1, ...Object.values(o || { a: 1 }))}"></i>`;
        const why = mvp && (r.healed?.[mvp] > r.hurt[mvp] ? 'kept everyone on their feet' : r.took?.[mvp] >= Math.max(...Object.values(r.took || {})) && G.squad.indexOf(mvp) < 2 ? 'stood in front of everything' : 'stole the show');
        $('result-body').innerHTML = `<h2 class="banner">${r.won ? (r.boss ? ic('crown') + ' Boss beaten!' : ic('popper') + ' Stage cleared!') : 'Knocked off the road'}</h2>
            <p>${r.won ? `Stage ${r.stage} is safe. ${r.boss && r.stage < STAGES ? 'A new land lies ahead.' : 'The lamps are being lit.'}` : lesson(r)}${!r.won && r.tired ? ' <b>They are getting tired too:</b> next time will be a little easier.' : ''}</p>
            <div class="loot">${loot.map(([n, v], i) => `<span style="--d:${i * .16}s">${ic(n)} +<b data-count="${v}">${v}</b></span>`).join('')}</div>${r.cart ? '<p>The candy cart made it through: 5 tickets and 3 materials more.</p>' : ''}${r.prop ? `<p class="found">${ic(PROPS[r.prop].icon)} <b>${PROPS[r.prop].name}</b> was in the boss's pocket: ${statText(PROPS[r.prop].st)}. Give it to someone in Squad.</p>` : ''}
            ${G.offer ? `<div id="relics"><h3>A relic of the road: choose one</h3><div class="treats">${G.offer.map((k) => `<button class="opt" ${cmd({ t: 'relic', id: k })}>${ic(RELICS[k].icon)}<b>${RELICS[k].name}</b><span>${RELICS[k].text}, for good</span></button>`).join('')}</div></div>` : ''}
            ${this.held.length ? `<p class="news">${this.held.map((t) => `<span class="tag">${t}</span>`).join(' ')}</p>` : ''}
            ${mvp && r.won ? `<div class="mvpbox"><canvas data-sprite="${mvp}${G.girls[mvp].gown === 1 ? '-g' : ''} joy"></canvas><p><b>${GIRLS[mvp].name}</b> ${why}${r.combo > 2 ? ` · best Spotlight x${r.combo}` : ''}${r.breaks ? ` · ${r.breaks} break${r.breaks > 1 ? 's' : ''}` : ''}</p></div>` : ''}
            <div class="tally"><p class="key"><span class="d1">damage</span> <span class="d2">taken</span> <span class="d3">healed</span></p>${best.map((g) => `<div class="mvp">${face(g, r.won ? 0 : 1)}<span>${GIRLS[g].name}</span><div>${bar(r.hurt, g, 'd1')}${bar(r.took, g, 'd2')}${sum(r.healed) > 1 ? bar(r.healed, g, 'd3') : ''}</div><b>${fmt(r.hurt[g])}</b></div>`).join('')}</div>
            <p class="ups">${r.up.length ? r.up.map((g) => `<span class="tag">${GIRLS[g].name} is level ${G.girls[g].lv}</span>`).join(' ') : `+${r.xp} experience for everyone.`}</p>
            <div class="sheet-foot"><button class="btn primary" id="btn-dusk">${G.offer ? 'Choose a relic first' : ic('tent') + ' ' + (r.gala ? 'To the Grand Gala!' : 'On to the carnival')}</button></div>`;
        $('result-body').classList.toggle('still', this.shown === r); this.shown = r;          // drawn again after a choice: nothing jumps about a second time
        $('btn-dusk').onclick = () => { if (!G.offer) return this.go('dusk'); const q = $('relics'); q.scrollIntoView({ block: 'center' }); q.classList.remove('look'); void q.offsetWidth; q.classList.add('look'); };
    },
    draw_star(G) {
        const b = G.guest; if (!b) return;
        $('star-body').innerHTML = `<h2>${MONS[b].name} is in town</h2><div class="guestbox"><canvas data-sprite="${b} idle"></canvas><p class="quote">“${GUESTS[b].hello}”</p></div><p>He holds no grudge. What should he do tonight?</p>
            <div class="treats">${Object.entries(GUEST_JOBS).map(([id, j]) => `<button class="opt ${G.job === id ? 'on' : ''}" ${cmd({ t: 'job', id })} ${G.opened || G.job === id ? 'disabled' : ''}>${ic(j.icon)}<b>${j.name}</b><span>${j.text}</span></button>`).join('')}</div><div class="sheet-foot"><button class="btn primary" data-close>${G.job ? 'Settled' : 'Later'}</button></div>`;
    },
    draw_daybook(G) {
        const B = this.pages || { up: {}, calls: [] }, what = (e) => (e.type === 'joined' ? 'is new here!' : e.type === 'starup' ? `has ${'★'.repeat(e.star)} now` : e.type === 'copy' ? `${e.dup} of ${e.need} for her next star` : `left ${e.gold} gold`);
        $('daybook-body').innerHTML = `<h2>While the lamps were lit</h2>${Object.keys(B.up).length ? `<h3>They rehearsed</h3><div class="ladder">${Object.entries(B.up).map(([g, [a, b]], i) => `<span style="--d:${i * .18}s">${face(g, 0)}<b>${GIRLS[g].name}</b><em>${a} → ${b}</em></span>`).join('')}</div>` : ''}
            ${B.calls.length ? `<h3>Also at the Recruit Tent</h3><div class="ladder">${[...new Map(B.calls.map((e) => [e.girl + (e.type === 'keepsake' ? '$' : ''), e.type === 'keepsake' ? { ...e, gold: B.calls.filter((q) => q.type === 'keepsake' && q.girl === e.girl).reduce((a, q) => a + q.gold, 0) } : e])).values()].map((e, i) => `<span style="--d:${.3 + i * .18}s">${face(e.girl, 0)}<b>${GIRLS[e.girl].name}</b><em>${what(e)}</em></span>`).join('')}</div>` : ''}<div class="sheet-foot"><button class="btn primary" data-close>Lovely</button></div>`;
    },
    draw_summary(G) {
        const N = G.night; if (!N) return;
        const best = Object.entries(N.by).sort((a, b) => b[1] - a[1])[0], joy = N.joy || 0, E = tonight(G);
        $('summary-body').innerHTML = `<h2 class="banner">${ic('tent')} Lights out!</h2><p>${N.served} guests, ${N.visits} visits, and the crowd went home ${joy > 88 ? 'singing' : joy > 74 ? 'smiling' : joy > 55 ? 'content' : 'grumbling'} (${Math.round(joy)}% mood).</p>
            <div class="loot"><span>${ic('gold')} +${N.gold}</span><span>${ic('ticket')} +${N.tickets}</span>${N.star ? `<span>${ic('star4')} +${N.star}</span>` : ''}${N.cloth ? `<span>${ic('cloth')} +${N.cloth}</span>` : ''}</div>
            ${G.guest && G.job ? `<p class="found">${MONS[G.guest].name} ${{ greet: 'shook every hand at the gate.', show: 'took nine bows.', lift: 'left 8 materials by the door.' }[G.job]}</p>` : ''}
            ${E.goal ? `<p class="found">${N.passed ? 'The Inspector stamped your form: 15 tickets!' : `The Inspector wanted ${E.goal}%. He will be back.`}</p>` : ''}
            ${N.plan && N.gold > N.plan * 1.06 ? `<p>The night promised ${fmt(N.plan)} gold. <b>You added ${fmt(N.gold - N.plan)}</b> with your acts, tips and wishes.</p>` : ''}
            ${best ? `<p>Best booth: <b>${BOOTHS[best[0]].name}</b> with ${best[1]} gold.${N.tipGold ? ` Tips you caught: ${N.tipGold} gold.` : ''}${N.granted ? ` Wishes granted: ${N.granted}.` : ''}</p>` : ''}
            ${this.held.length ? `<p class="news">${this.held.map((t) => `<span class="tag">${t}</span>`).join(' ')}</p>` : ''}
            <p>${Object.keys(G.morale).length ? `Morale for tomorrow: ${Object.keys(G.morale).map((g) => `<span class="tag">${GIRLS[g].name} ${GIRLS[g].morale.text}${G.girls[g].tired ? ' (halved: tired)' : ''}</span>`).join(' ')}` : 'Nobody worked her own booth, so there is no morale for tomorrow.'}</p>
            <div class="sheet-foot"><button class="btn primary" data-close>Count the takings</button></div>`;
    },
};
