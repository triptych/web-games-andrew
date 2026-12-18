// The ship in orbit: the resource bar and six tabs (Bridge, Crew, Med Bay, Lab, Engineering, Log).
// Reads G.C; every change goes through onAct(action), which calls the sim's act() and re-renders.

import { DAYS, AMMO_MAX } from '../config.js';
import { CREW, SURVIVORS, PODS, STATIONS, ABILITIES, BIOMES, MISSION_TYPES, RESEARCH, UPGRADES, MISSIONS } from '../sim/data.js';
import { skillOf, stationPoints, power, researchNeeds, hasResearch, wardSummary, crewDef, loadout } from '../sim/campaign.js';
import { PEOPLE } from '../sim/story.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const STAGE = ['Incubating', 'Fever', 'Glass lesions', 'Critical'];
const WHERE = { holding: 'Holding', bed: 'Bed', quarantine: 'Quarantine', recovered: 'Recovered' };

export class ShipUI {
    constructor({ onAct, onBrief, onConfirm, onMenu, audio }) {
        this.onAct = onAct; this.onBrief = onBrief; this.onConfirm = onConfirm; this.audio = audio;
        this.tab = 'bridge';
        for (const b of document.querySelectorAll('#ship-tabs [data-tab]')) {
            b.addEventListener('click', () => { audio.ui('click'); this.show(b.dataset.tab); });
        }
        $('ship-menu').addEventListener('click', () => { audio.ui('open'); onMenu(); });
        // one delegated handler for every action button in the panel
        $('ship-panel').addEventListener('click', (e) => {
            const b = e.target.closest('[data-a]');
            if (!b || b.disabled) return;
            const a = JSON.parse(b.dataset.a);
            if (a.type === 'brief') { this.onBrief(a.k); return; }
            if (a.type === 'hold') { this.onConfirm('Hold orbit?', 'Skip today\'s drop. The crew catches up, the night still passes, and the Corsairs keep searching.', { type: 'hold' }); return; }
            if (a.type === 'break') { this.onConfirm('Break orbit and go home?', 'The campaign ends now. Anyone still on the surface stays there.', { type: 'break' }); return; }
            if (a.type === 'tab') { this.show(a.tab); return; }
            this.onAct(a);
        });
    }

    show(tab) {
        this.tab = tab;
        for (const b of document.querySelectorAll('#ship-tabs [data-tab]')) b.classList.toggle('on', b.dataset.tab === tab);
        this.render(this.G);
        $('ship-panel').scrollTop = 0;
    }

    render(G) {
        this.G = G;
        if (!G) return;
        const C = G.C;
        this.top(C);
        const p = $('ship-panel');
        const html = this[this.tab](C);
        p.innerHTML = html;
        // badges on tabs
        const w = wardSummary(C);
        const bad = { medbay: w.holding + (C.surv.some((s) => s.known && s.stage >= 1 && s.where !== 'quarantine' && s.where !== 'dead' && s.where !== 'pod') ? 1 : 0), crew: C.crew.filter((c) => c.alive && c.fatigue >= 80).length, eng: power(C).ok ? 0 : 1 };
        for (const b of document.querySelectorAll('#ship-tabs [data-tab]')) {
            const n = bad[b.dataset.tab] || 0;
            let badge = b.querySelector('.badge');
            if (n && !badge) { badge = document.createElement('span'); badge.className = 'badge'; b.appendChild(badge); }
            if (badge) { if (n) badge.textContent = n; else badge.remove(); }
        }
    }

    top(C) {
        $('day-n').textContent = Math.min(C.day, DAYS);
        $('day-of').textContent = `/ ${DAYS}`;
        const pw = power(C);
        const chip = (icon, label, val, cls = '') => `<span class="chip ${cls}" title="${label}">${icon} <b>${val}</b></span>`;
        $('res').innerHTML = [
            chip('⛽', 'Fuel', C.res.fuel, C.res.fuel < 15 ? 'low' : C.res.fuel < 25 ? 'warn' : ''),
            chip('✚', 'Med supplies', C.res.med, C.res.med < 3 ? 'low' : ''),
            chip('⬢', 'Materials', C.res.materials),
            chip('⛨', 'Hull', C.res.hull + '%', C.res.hull < 40 ? 'low' : ''),
            chip('⚡', 'Power used / supply', `${pw.used}/${pw.supply}`, pw.ok ? '' : 'low'),
            chip('◉', 'Intel', C.res.intel),
            chip('⚗', 'Samples', C.res.samples),
            chip('?', 'Clues about the illness', C.clues),
            chip('☢', 'Weapon leads', `${C.leads}/3`),
            chip('♥', 'Commander health', C.commander.hp, C.commander.hp < 50 ? 'warn' : ''),
        ].join('');
        $('pirate-bar').style.width = C.pirate + '%';
        $('corp-bar').style.width = C.corp + '%';
    }

    // ================================================================== bridge
    bridge(C) {
        let h = '<h2>Bridge · Mission Board</h2>';
        if (C.tempest === 'held') h += `<div class="banner bad"><b>The TEMPEST core is in the hold.</b> Decide its fate before the next drop.
            <div class="choice-row" style="margin-top:8px"><button class="btn small-btn" data-a='{"type":"fate","fate":"corp"}'>Deliver to HTD</button><button class="btn small-btn" data-a='{"type":"fate","fate":"cure"}'>Use it for the cure</button><button class="btn small-btn danger" data-a='{"type":"fate","fate":"destroy"}'>Destroy it</button></div></div>`;
        const down = C.pods.filter((p) => p.state === 'down').length;
        const aboardN = C.surv.filter((s) => ['holding', 'bed', 'quarantine', 'recovered'].includes(s.where)).length;
        h += `<p class="panel-intro">One drop a day. ${down} pod${down === 1 ? '' : 's'} still on the surface, ${aboardN} survivor${aboardN === 1 ? '' : 's'} aboard, ${C.stats.deaths} lost. Fuel decides how many drops you have left; the company resupplies every three days if it likes you.</p>`;
        h += '<div class="grid">';
        C.offers.forEach((o, k) => {
            const T = MISSION_TYPES[o.type], B = BIOMES[o.biome];
            const rw = rewardText(o, C);
            const can = C.res.fuel >= o.fuel && C.tempest !== 'held';
            h += `<div class="card mission">
                <div class="art" style="background-image:url(assets/art/${B.art}.jpg)"><span style="color:${T.color}">${T.icon} ${T.name.toUpperCase()}</span><em>⛽ ${o.fuel}</em></div>
                <div class="body">
                    <h4>${esc(o.title)}</h4>
                    <div class="sub">${B.name} · threat <span class="pips">${'■'.repeat(o.threat)}${'□'.repeat(4 - o.threat)}</span></div>
                    <p>${esc(o.brief)}</p>
                    <div class="reward">${rw}</div>
                    <div class="foot"><button class="btn primary small-btn" data-a='{"type":"brief","k":${k}}' ${can ? '' : 'disabled'}>${C.res.fuel >= o.fuel ? 'Brief & launch' : 'Not enough fuel'}</button></div>
                </div></div>`;
        });
        if (!C.offers.length) h += '<p class="dim">No missions today. Hold orbit.</p>';
        h += '</div>';
        h += `<div class="bridge-actions"><button class="btn" data-a='{"type":"hold"}'>Hold orbit (skip the drop)</button><button class="btn danger" data-a='{"type":"break"}'>Break orbit and go home</button></div>`;
        // the latest messages
        const recent = C.log.filter((l) => l.who).slice(-4).reverse();
        if (recent.length) {
            h += '<h3>Recent comms</h3><ul class="log">';
            for (const l of recent) h += `<li><b>${esc((PEOPLE[l.who] || { name: l.who }).name)}:</b> ${esc(l.text)}</li>`;
            h += '</ul>';
        }
        return h;
    }

    // ================================================================== crew
    crew(C) {
        let h = '<h2>Crew</h2><p class="panel-intro">Green station buttons are a specialist\'s trained stations. Working tires the crew; at 80 fatigue they work at half skill. Two can join the away team.</p>';
        h += '<div class="summary">' + STATIONS.filter((s) => s.id !== 'rest' && s.id !== 'away').map((s) => `<span class="chip">${s.icon} ${s.name} <b>${fmt(stationPoints(C, s.id))}</b></span>`).join('') + '</div>';
        h += '<div class="grid">';
        for (const c of C.crew) {
            const d = crewDef(c.id);
            if (!c.alive) { h += `<div class="card person"><img src="assets/art/${d.portrait}.jpg" alt="" style="filter:grayscale(1)"><div class="info"><h4>${esc(d.name)}</h4><div class="sub">${d.role} · lost</div></div></div>`; continue; }
            const ill = c.stage >= 0 ? `<span class="tag ${c.stage >= 2 ? 'crit' : 'ill'}">${STAGE[Math.min(3, c.stage)]}</span>` : '';
            h += `<div class="card person"><img src="assets/art/${d.portrait}.jpg" alt="">
                <div class="info">
                    <h4>${esc(d.name)}</h4>
                    <div class="sub">${d.role} · away ability: <b>${ABILITIES[d.ability].name}</b> ${ill}${c.injury > 0 ? `<span class="tag crit">Injured ${c.injury}</span>` : ''}</div>
                    <div class="lbl"><span>Fatigue</span><span>${c.fatigue}</span></div><div class="bar fat"><i style="width:${c.fatigue}%"></i></div>
                    <div class="lbl"><span>Morale</span><span>${c.morale}</span></div><div class="bar mor"><i style="width:${c.morale}%"></i></div>
                    <div class="stations">${STATIONS.map((s) => `<button class="chip-btn ${c.station === s.id ? 'on' : ''} ${d.skills[s.id] ? 'skill' : ''}" title="${s.name}${d.skills[s.id] ? ' (skill ' + d.skills[s.id] + ')' : ''}" data-a='{"type":"assign","id":"${c.id}","station":"${s.id}"}'>${s.icon} ${s.name}</button>`).join('')}</div>
                    <div class="sub">Working at ${fmt(skillOf(C, c))} today. ${esc(d.bio)}</div>
                </div></div>`;
        }
        h += '</div>';
        const vol = C.surv.filter((s) => s.where === 'recovered');
        if (vol.length) {
            h += '<h3>Recovered survivors</h3><div class="grid">';
            for (const s of vol) {
                const d = SURVIVORS[s.id];
                h += `<div class="card person surv"><img src="assets/art/surv_${String(s.id).padStart(2, '0')}.jpg" alt=""><div class="info"><h4>${esc(d.name)}</h4><p>${esc(d.perk)}</p>${s.stage >= 0 && s.known ? '<span class="tag ill">Carrier</span>' : ''}</div></div>`;
            }
            h += '</div>';
        }
        return h;
    }

    // ================================================================== med bay
    medbay(C) {
        const w = wardSummary(C);
        const cure = hasResearch(C, 'cure');
        let h = '<h2>Med Bay</h2><p class="panel-intro">Beds heal (1 med a night each). Quarantine heals a little and stops the spread. Holding is a corridor with blankets: patients decline and the Glassbloom spreads there. Anyone who reaches full health and is clear of the illness recovers and joins the ship.</p>';
        h += `<div class="wards">
            <div class="ward ${w.beds >= w.bedCap ? 'full' : ''}"><small>BEDS</small><b>${w.beds}/${w.bedCap}</b></div>
            <div class="ward ${w.quarantine >= w.quarantineCap ? 'full' : ''}"><small>QUARANTINE</small><b>${w.quarantine}/${w.quarantineCap}</b></div>
            <div class="ward ${w.holding ? 'full' : ''}"><small>HOLDING</small><b>${w.holding}</b></div>
            <div class="ward"><small>RECOVERED</small><b>${w.recovered}</b></div>
            <div class="ward"><small>MED SUPPLIES</small><b>${C.res.med}</b></div>
        </div>`;
        const list = C.surv.filter((s) => ['holding', 'bed', 'quarantine'].includes(s.where)).sort((a, b) => order(a) - order(b));
        if (!list.length) h += '<p class="dim">Nobody in the wards. Bring them home.</p>';
        h += '<div class="grid">';
        for (const s of list) {
            const d = SURVIVORS[s.id];
            const ill = s.known && s.stage >= 0 ? `<span class="tag ${s.stage >= 2 ? 'crit' : 'ill'}">${STAGE[Math.min(3, s.stage)]}</span>` : '';
            const hc = s.hp < 30 ? 'low' : s.hp < 60 ? 'mid' : '';
            const btn = (where, label) => `<button class="chip-btn ${s.where === where ? 'on' : ''}" data-a='{"type":"move","sid":${s.id},"where":"${where}"}'>${label}</button>`;
            h += `<div class="card person surv"><img src="assets/art/surv_${String(s.id).padStart(2, '0')}.jpg" alt="">
                <div class="info">
                    <h4>${esc(d.name)} <span class="sub">${d.age}</span></h4>
                    <div class="sub">${esc(d.desc)}</div>
                    <div>${ill}<span class="tag">${WHERE[s.where]}</span>${s.treated ? '<span class="tag good">treated</span>' : ''}</div>
                    <div class="lbl"><span>Health</span><span>${Math.max(0, Math.round(s.hp))}</span></div><div class="bar hp ${hc}"><i style="width:${Math.max(0, s.hp)}%"></i></div>
                    <div class="stations">${btn('bed', '✚ Bed')}${btn('quarantine', '☣ Quarantine')}${btn('holding', '▭ Holding')}${cure && s.stage >= 0 && s.known ? `<button class="chip-btn skill" data-a='{"type":"dose","kind":"surv","id":${s.id}}'>💉 Cure (2 med)</button>` : ''}</div>
                </div></div>`;
        }
        h += '</div>';
        // carriers among the recovered, sick crew
        const extra = [];
        for (const s of C.surv) if (s.where === 'recovered' && s.known && s.stage >= 0) extra.push(`<li>${esc(SURVIVORS[s.id].name)} is a carrier. ${cure ? `<button class="chip-btn skill" data-a='{"type":"dose","kind":"surv","id":${s.id}}'>Cure (2 med)</button>` : ''}</li>`);
        for (const c of C.crew) if (c.alive && c.stage >= 0) extra.push(`<li>${esc(crewDef(c.id).name)}: ${STAGE[Math.min(3, c.stage)]}. ${cure ? `<button class="chip-btn skill" data-a='{"type":"dose","kind":"crew","id":"${c.id}"}'>Cure (2 med)</button>` : 'Needs a cure.'}</li>`);
        if (extra.length) h += `<h3>Also infected</h3><ul class="log">${extra.join('')}</ul>`;
        // the pods still down
        h += '<h3>Pods on the surface</h3><ul class="log">';
        const sens = stationPoints(C, 'sensors');
        PODS.forEach((p, i) => {
            const st = C.pods[i].state;
            const known = p.found <= C.day + Math.floor(sens / 2);
            const left = p.who.filter((sid) => C.surv[sid].where === 'pod');
            const text = st === 'rescued' ? 'Recovered' : st === 'lost' ? 'Signal lost' : !known ? 'Not yet located (Sensors)' : `${left.length} aboard · ${BIOMES[p.biome].name} · weakest signal ${Math.max(0, Math.min(...left.map((sid) => C.surv[sid].hp)))}`;
            h += `<li class="${st === 'rescued' ? 'good' : st === 'lost' ? 'bad' : ''}"><b>${p.name}</b> · ${text}</li>`;
        });
        h += '</ul>';
        return h;
    }

    // ================================================================== lab
    lab(C) {
        let h = `<h2>Lab</h2><p class="panel-intro">Research runs overnight with someone in the Lab and power to spare. Clues come from survivors, scans and recovered data; samples from the Glass Marsh and fungal sampling missions.</p>
            <div class="summary"><span class="chip">? Clues <b>${C.clues}</b></span><span class="chip">⚗ Samples <b>${C.res.samples}</b></span><span class="chip">◆ Catalyst <b>${C.res.catalyst}</b></span><span class="chip">⚗ Lab <b>${fmt(stationPoints(C, 'lab'))}</b> → ${Math.round(stationPoints(C, 'lab') * 9)} a night</span></div>`;
        h += '<div class="grid">';
        for (const r of RESEARCH) {
            const done = hasResearch(C, r.id);
            const locked = r.after && !hasResearch(C, r.after);
            const prog = C.research.progress[r.id] || 0;
            const need = done ? [] : researchNeeds(C, r);
            const sel = C.research.current === r.id;
            h += `<div class="card ${sel ? 'sel' : ''}"><h4>${esc(r.name)}</h4><p>${esc(r.desc)}</p>
                <div class="prog"><i style="width:${Math.min(100, prog / r.cost * 100)}%"></i></div>
                <div class="sub">${done ? '<span class="done">✔ Complete</span>' : `${prog}/${r.cost}`}${r.clues ? ` · needs ${r.clues} clues` : ''}${r.samples ? ` · uses ${r.samples} samples` : ''}${r.catalyst ? ' · uses a catalyst' : ''}</div>
                ${need.length && !done ? `<div class="need">Waiting on: ${esc(need.join(', '))}</div>` : ''}
                ${locked ? `<div class="need">After ${esc(RESEARCH.find((k) => k.id === r.after).name)}</div>` : ''}
                <div class="foot">${done ? '' : `<button class="btn small-btn ${sel ? 'primary' : ''}" data-a='{"type":"research","id":"${r.id}"}' ${locked ? 'disabled' : ''}>${sel ? 'Researching' : 'Research this'}</button>`}</div></div>`;
        }
        h += '</div>';
        return h;
    }

    // ================================================================== engineering
    eng(C) {
        const pw = power(C);
        let h = `<h2>Engineering</h2><p class="panel-intro">Engineers add power and patch the hull each night. If draw exceeds supply, the Armory, Sensors and Lab shut down first, then quarantine, then beds.</p>
            <div class="summary"><span class="chip ${pw.ok ? '' : 'low'}">⚡ Supply <b>${pw.supply}</b></span>${Object.entries(pw.draw).map(([k, v]) => `<span class="chip">${k} <b>${v}</b></span>`).join('')}<span class="chip">⛨ Hull <b>${C.res.hull}%</b></span></div>
            <div class="bridge-actions"><button class="btn" data-a='{"type":"refine"}' ${C.flags.refinedDay === C.day ? 'disabled' : ''}>Refine salvage: 2 materials → 12 fuel</button></div>
            <h3>Armory stock</h3><div class="summary"><span class="chip">Shells <b>${C.res.shell}/${AMMO_MAX.shell}</b></span><span class="chip">Rivets <b>${C.res.rivet}/${AMMO_MAX.rivet}</b></span><span class="chip">Cells <b>${C.res.cell}/${AMMO_MAX.cell}</b></span></div>
            <h3>Upgrades (materials: ${C.res.materials})</h3><div class="grid">`;
        for (const u of UPGRADES) {
            const n = C.upgrades[u.id];
            const maxed = n >= u.max;
            h += `<div class="card"><h4>${esc(u.name)} ${u.max > 1 ? `<span class="sub">${n}/${u.max}</span>` : ''}</h4><p>${esc(u.desc)}</p>
                <div class="foot">${maxed ? '<span class="done">✔ Installed</span>' : `<button class="btn small-btn" data-a='{"type":"upgrade","id":"${u.id}"}' ${C.res.materials < u.cost ? 'disabled' : ''}>Build · ⬢ ${u.cost}</button>`}</div></div>`;
        }
        h += '</div>';
        return h;
    }

    // ================================================================== log
    log(C) {
        let h = '<h2>Ship\'s Log</h2><ul class="log">';
        for (const l of C.log.slice().reverse()) {
            const who = l.who ? `<b>${esc((PEOPLE[l.who] || { name: l.who }).name)}:</b> ` : '';
            h += `<li class="${l.kind || ''}"><span class="dim">Day ${l.day}</span> · ${who}${esc(l.text)}</li>`;
        }
        h += '</ul>';
        return h;
    }
}

function order(s) { return { quarantine: 0, bed: 1, holding: 2 }[s.where] * 1000 + s.hp; }
function fmt(n) { return Math.round(n * 10) / 10; }

export function rewardText(o, C) {
    if (o.type === 'rescue') {
        const names = PODS[o.pod].who.filter((sid) => C.surv[sid].where === 'pod').map((sid) => SURVIVORS[sid].name.split(' ')[0]);
        return `✚ ${names.join(', ')}`;
    }
    const r = o.reward, out = [];
    if (r.intel) out.push(`+${r.intel} intel`);
    if (r.clue) out.push(`+${r.clue} clue`);
    if (r.samples) out.push(`+${r.samples} samples`);
    if (r.materials) out.push(`+${r.materials} materials`);
    if (r.fuel) out.push(`+${r.fuel} fuel`);
    if (r.med) out.push(`+${r.med} med`);
    if (r.pirate) out.push(`Corsairs ${r.pirate}`);
    if (r.lead) out.push('a weapon lead');
    if (r.catalyst) out.push('a cure catalyst');
    if (r.tempest) out.push('the TEMPEST core');
    return out.join(' · ');
}

/** The briefing dialog for offer k. */
export function renderBriefing(C, k) {
    const o = C.offers[k];
    const T = MISSION_TYPES[o.type], B = BIOMES[o.biome];
    const lo = loadout(C);
    $('brief-img').src = `assets/art/${B.art}.jpg`;
    $('brief-type').textContent = `${T.icon} ${T.name.toUpperCase()} · ${B.name}`;
    $('brief-type').style.color = T.color;
    $('brief-title').textContent = o.title;
    $('brief-text').textContent = `${o.brief} ${T.blurb}`;
    const hz = { lightning: 'Lightning (rings on the ground)', gust: 'Wind gusts', vent: 'Erupting vents', rockfall: 'Falling basalt', puff: 'Spore puffs' };
    const away = lo.away.length ? lo.away.map((id, i) => `${crewDef(id).short}: <b>${ABILITIES[lo.abilities[i]].name}</b> (${i === 0 ? 'Q' : 'F'})`).join('<br>') : '<span class="need">No away team: no abilities. Assign crew on the Crew tab.</span>';
    const guns = lo.guns.map((g) => ({ pistol: 'Arc Pistol', shotgun: `Scattergun (${lo.ammo.shell})`, rifle: `Rivet Rifle (${lo.ammo.rivet})`, lance: `Thermal Lance (${lo.ammo.cell})` }[g])).join(', ');
    $('brief-grid').innerHTML = `
        <div class="card"><h4>The drop</h4><p>Fuel ⛽ ${o.fuel} (you have ${C.res.fuel})<br>Threat ${'■'.repeat(o.threat)}${'□'.repeat(4 - o.threat)}<br>Hazards: ${B.hazards.map((h) => hz[h]).join(', ')}${B.liquid ? `, ${B.liquid} pools` : ''}</p></div>
        <div class="card"><h4>Away team</h4><p>${away}</p></div>
        <div class="card"><h4>Loadout</h4><p>${guns}<br>Armour ${lo.armor} · O₂ ${lo.o2}s<br>Dropship seats: ${C.cap.dropship}</p></div>
        <div class="card"><h4>Commander</h4><p>${lo.hp < 60 ? `<span class="need">You are hurt: ${lo.hp} HP.</span>` : `${lo.hp} HP`}<br>Reward: ${rewardText(o, C)}</p></div>`;
    void MISSIONS;
}
