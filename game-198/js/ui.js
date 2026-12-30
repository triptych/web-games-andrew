// The DOM layer: screens, the HUD, the planner panels for each phase, the notebook, the market and the album.
// It renders from G and sends commands; it never changes G.

import { VERSION, WEEKS, EVENINGS, SKILLS, SKILL, CLASS_SUBJECT, COST, OVERTIME, REST, ENERGY_MAX, WAGE, RENT, GRADES, HEARTS, PARTNER_BOND, GUILD_BOND, levelFor } from './config.js';
import { GIRLS, CAST, GIFTS, GIFT_IDS } from './sim/data/cast.js';
import { THEORY, BOONS } from './sim/data/weeks.js';
import { JOB_LINES, ENDING_LIST } from './sim/data/endings.js';
import { STORY, dateId, canChoose, canFound, gainFor } from './sim/game.js';
import { ART, icon, IC } from './assets.js';
import { esc, rich } from './view/vn.js';

const $ = (id) => document.getElementById(id);
const cmd = (o) => `data-cmd='${JSON.stringify(o)}'`;
const face = (g, e = 'neutral') => `<span class="face" style="background-image:url('${ART.face(g, e)}');--c:${CAST[g].color}"></span>`;
export const hearts = (b) => `<span class="hearts" role="img" aria-label="${Math.floor(b / 20)} of ${HEARTS} hearts">${Array.from({ length: HEARTS }, (_, i) => `<i style="--f:${Math.max(0, Math.min(100, (b - i * 20) * 5))}%"></i>`).join('')}</span>`;
const bar = (v, col) => `<span class="bar"><i style="width:${v}%;background:${col}"></i></span>`;
const HOW = {
    runes: 'Watch the gold line, then draw it back in the same order.', brew: 'Hold to pour. Let go when the glass is filled to the line.',
    charm: 'Tap each string as its note reaches the ring.', ward: 'Tap a tile to turn it. Bring the moonlight to every candle.',
};
const KEYS = { runes: 'Drag or tap · arrows + Space', brew: 'Hold anywhere · hold Space', charm: 'Tap the strings · D F J K', ward: 'Tap · arrows + Space' };

export class UI {
    constructor({ audio, settings, send, onSettings, onClose }) {
        Object.assign(this, { audio, settings, send, onClose });
        this.stack = []; this.html = '';
        $('version').textContent = 'v' + VERSION;
        // a press that began outside a screen (the finger that opened it) must not click inside it when it lifts
        this.downIn = null;
        window.addEventListener('pointerdown', (e) => { this.downIn = e.target.closest?.('.screen, #panel') || null; }, { capture: true });
        for (const el of document.querySelectorAll('.screen, #panel')) el.addEventListener('click', (e) => { if (e.detail && this.downIn !== el) { e.stopImmediatePropagation(); e.preventDefault(); } }, { capture: true });
        for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => { audio.sfx('close'); this.closeTop(); });
        for (const id of ['panel', 'market-body', 'notes-body']) $(id).addEventListener('click', (e) => {
            const b = e.target.closest('[data-cmd], [data-open]');
            if (!b || b.disabled) return;
            audio.sfx('click');
            if (b.dataset.open) { if (b.dataset.open === 'market') this.openMarket(this.G); else this.openScreen(b.dataset.open); return; }
            send(JSON.parse(b.dataset.cmd));
        });
        const S = settings, f = { sfx: $('set-sfx'), music: $('set-music'), voice: $('set-voice'), speed: $('set-speed'), assist: $('set-assist'), calm: $('set-calm') };
        for (const k of ['sfx', 'music', 'voice', 'speed', 'assist']) f[k].value = S[k];
        f.calm.checked = S.calm;
        const changed = () => { Object.assign(S, { sfx: +f.sfx.value, music: +f.music.value, voice: +f.voice.value, speed: +f.speed.value, assist: +f.assist.value, calm: f.calm.checked }); onSettings(S); };
        for (const el of Object.values(f)) { el.addEventListener('change', changed); if (el.type === 'range') el.addEventListener('input', changed); }
    }

    // ------------------------------------------------------------------ screens
    openScreen(id) {
        if (this.top() === id) return;
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        $(id).hidden = false; $(id).style.zIndex = 50 + this.stack.length;
        this.focusFirst(id);
    }
    closeScreen(id) { $(id).hidden = true; this.stack = this.stack.filter((s) => s !== id); document.activeElement?.blur?.(); if (this.top()) this.focusFirst(this.top()); else this.onClose?.(); }
    closeTop() { if (this.top()) this.closeScreen(this.top()); }
    closeAll() { for (const id of [...this.stack]) { $(id).hidden = true; } this.stack = []; }
    top() { return this.stack[this.stack.length - 1] || null; }
    anyScreen() { return this.stack.length > 0; }
    buttons(el) { return [...el.querySelectorAll('button, select, input')].filter((b) => !b.hidden && !b.disabled && b.getClientRects().length); }
    focusFirst(id) { const l = this.buttons($(id)); (l.find((b) => b.classList.contains('primary')) || l[0])?.focus({ preventScroll: true }); }
    moveFocus(dir) {
        const l = this.buttons(this.top() ? $(this.top()) : $('panel'));
        if (l.length) l[(l.indexOf(document.activeElement) + dir + l.length) % l.length].focus();
    }
    toast(text) { const el = document.createElement('div'); el.className = 'toast'; el.innerHTML = rich(text); $('toasts').appendChild(el); setTimeout(() => el.remove(), 3200); }
    /** "+5 ♥ Mari" rising from the top of the picture. */
    float(fx) {
        for (const [k, v] of Object.entries(fx)) {
            const el = document.createElement('div'), sign = v > 0 ? '+' : '−', n = Math.abs(v);
            el.className = 'float';
            el.innerHTML = CAST[k]?.short ? `${icon(IC.heart)} ${sign}${n} ${CAST[k].short}` : SKILL[k] ? `${icon(SKILL[k].icon)} ${sign}${n} ${SKILL[k].name}` : `${icon(k === 'coins' ? IC.coin : IC.energy)} ${sign}${n}`;
            $('floats').appendChild(el);
            setTimeout(() => el.remove(), 2400);
        }
    }

    // ------------------------------------------------------------------ the HUD and the panels
    refresh(G) {
        this.G = G;
        $('hud').hidden = false;
        const wk = G.resit ? 'Resit week' : G.week ? `Week ${Math.min(G.week, WEEKS)}<i> of ${WEEKS}</i>` : 'Before term';
        const day = G.phase === 'evening' ? EVENINGS[G.evening] : G.phase === 'date' ? 'Friday' : G.phase === 'sunday' ? 'Sunday' : G.exam && !G.resit ? 'Exam night' : '';
        $('hud-when').innerHTML = `<b>${G.exam && G.phase !== 'evening' && G.phase !== 'date' && G.phase !== 'sunday' && !G.resit ? 'Finals' : wk}</b>${day ? `<span>${day}</span>` : ''}`;
        $('hud-coins').innerHTML = `${icon(IC.coin)}${G.coins}`;
        $('hud-coins').setAttribute('aria-label', `${G.coins} coins`);
        $('hud-energy').innerHTML = `${icon(IC.energy)}${G.energy}<small>/${ENERGY_MAX}</small>`;
        $('hud-energy').setAttribute('aria-label', `${G.energy} of ${ENERGY_MAX} energy`);
        const draw = G.scene ? null : this['p_' + G.phase], el = $('panel');
        const running = G.phase === 'task' && G.mg && !G.result;
        $('task').hidden = !(G.phase === 'task' && G.mg && !G.result);
        el.hidden = !draw || running;
        document.body.dataset.phase = G.scene ? 'story' : G.phase;
        if (el.hidden) { this.html = ''; return; }
        const html = draw.call(this, G);
        if (html !== this.html) { this.html = html; el.innerHTML = html; el.className = 'p-' + G.phase; el.scrollTop = 0; el.querySelector('.body')?.scrollTo?.(0, 0); }
        if (!$('market').hidden) this.openMarket(G);
    }
    wrap(head, sub, body, foot = '') { return `<div class="card"><div class="head"><h2>${head}</h2>${sub ? `<p>${sub}</p>` : ''}</div><div class="body">${body}</div>${foot ? `<div class="foot">${foot}</div>` : ''}</div>`; }

    p_seat(G) {
        const s = CLASS_SUBJECT[G.week - 1], K = SKILL[s];
        return this.wrap(`Tonight's practical: ${K.name}`, 'Who will you sit beside?', `<div class="girls">${GIRLS.map((g) => `
            <button class="girl" style="--c:${CAST[g].color}" ${cmd({ t: 'seat', who: g })}>${face(g, CAST[g].skill === s ? 'happy' : 'neutral')}<b>${CAST[g].short}</b>${hearts(G.bond[g])}
            <small>${CAST[g].skill === s ? `${icon(K.icon)} her best subject` : `best at ${SKILL[CAST[g].skill].name.toLowerCase()}`}</small></button>`).join('')}</div>`);
    }

    p_evening(G) {
        const tired = G.energy < COST.study, due = RENT[G.week - 1], bank = G.coins + WAGE - due;
        const study = SKILLS.map((s) => { const K = SKILL[s]; return `<button class="act study" style="--c:${K.color}" ${cmd({ t: 'study', skill: s })}>${icon(K.icon, 'big')}<span><b>${K.name}</b>${bar(G.skill[s], K.color)}</span><em>${Math.floor(G.skill[s])}</em></button>`; }).join('');
        const see = GIRLS.map((g) => `<button class="girl mini" style="--c:${CAST[g].color}" ${G.hung.includes(g) ? 'disabled' : ''} ${cmd({ t: 'hang', who: g })}>${face(g, G.hung.includes(g) ? 'neutral' : 'happy')}<b>${CAST[g].short}</b>${hearts(G.bond[g])}${G.hung.includes(g) ? '<small>seen this week</small>' : ''}</button>`).join('');
        return this.wrap(`${EVENINGS[G.evening]} evening`, `Your shift is over. ${G.resit ? 'One week to the resit, and all four of them are drilling you: everything sinks in faster.' : G.week === WEEKS ? 'The exam is after this weekend.' : `${WEEKS - G.week} more week${WEEKS - G.week > 1 ? 's' : ''} after this one.`}`, `
            <h3>Study <small>${tired ? 'you are worn out: half as much goes in' : `${COST.study} energy · ${levelFor(Math.min(WEEKS, G.week)) > 2 ? 'it is getting harder' : 'a mini-game'}`}</small></h3><div class="acts four">${study}</div>
            <h3>See somebody</h3><div class="girls">${see}</div>
            <h3>Or</h3><div class="acts">
                <button class="act" ${cmd({ t: 'overtime' })} ${G.energy < COST.overtime ? 'disabled' : ''}>${icon(IC.coin, 'big')}<span><b>Late shift</b><small>+${OVERTIME} coins, −${COST.overtime} energy</small></span></button>
                <button class="act" ${cmd({ t: 'rest' })}>${icon(IC.energy, 'big')}<span><b>Early night</b><small>+${REST} energy</small></span></button>
                <button class="act free" data-open="market">${icon(4, 'big')}<span><b>Night market</b><small>presents · takes no time</small></span></button>
            </div><p class="rentline ${bank < 0 ? 'bad' : ''}">Rent on Sunday: ${due}. After wages you will have ${bank >= 0 ? `${bank} left.` : `<b>${-bank} too little.</b>`}</p>`);
    }

    p_date(G) {
        return this.wrap('Friday: a study date', 'Who are you studying with tonight?', `<div class="girls">${GIRLS.map((g) => {
            const id = dateId(G, g), K = SKILL[CAST[g].skill], t = { kind: 'date', who: g, skill: CAST[g].skill };
            return `<button class="girl date" style="--c:${CAST[g].color}" ${cmd({ t: 'date', who: g })}>${face(g, G.bond[g] >= 40 ? 'shy' : 'happy')}<b>${CAST[g].short}</b>${hearts(G.bond[g])}
                <i class="q">${esc(STORY[id].title)}</i><small>${icon(K.icon)} ${K.name}, up to +${gainFor(G, t, 1)}</small></button>`;
        }).join('')}</div>`, `<button class="btn" data-open="market">Bring a present</button>`);
    }

    p_task(G) {
        const t = G.task, K = SKILL[t.skill], paper = t.kind === 'paper';
        if (!G.result) {
            const sub = paper ? `Paper ${G.exam.paper + 1} of 4` : t.kind === 'class' ? `Class practical${t.who ? ` with ${CAST[t.who].short}` : ''}` : t.kind === 'date' ? `${CAST[t.who].short} is teaching you` : `On your own, in the library`;
            const story = this.settings.assist === 2;
            return this.wrap(`${K.name}`, sub, `<div class="brief">${icon(K.icon, 'huge')}<p>${HOW[t.skill]}</p><p class="dim">${KEYS[t.skill]}</p>${t.tired ? '<p class="warn">You can hardly keep your eyes open. Half as much will go in.</p>' : ''}${t.boon ? `<p class="boon">${rich(BOONS[t.skill])}</p>` : ''}</div>`,
                `<button class="btn ${story ? 'primary' : ''}" ${cmd({ t: 'story' })}>Read it as a story</button><button class="btn ${story ? '' : 'primary'}" ${cmd({ t: 'start' })}>Begin</button>`);
        }
        const R = G.result, p = R.score, stars = p >= 0.9 ? 3 : p >= 0.65 ? 2 : p >= 0.35 ? 1 : 0;
        const said = paper ? ['The pen shook.', 'It holds together.', 'Neat work.', 'Not a stroke wrong.'][stars] : t.kind === 'study' ? ['Well. You will know for next time.', 'Some of that stuck.', 'That is starting to feel natural.', 'You look up, and it is midnight.'][stars] : [
            { mari: 'Never mind! It\'s only smoke!', isolde: 'We shall call that a draft.', tam: 'I\'ve heard worse. From me.', odette: 'It was very *brave*.' }, { mari: 'That\'s coming on!', isolde: 'Adequate. I mean it kindly.', tam: 'There you go. Bit wonky. I like wonky.', odette: 'How nicely you did the middle.' },
            { mari: 'Look at you!', isolde: 'I have very few corrections.', tam: 'Oi, who\'s teaching who?', odette: 'Oh, *well* done.' }, { mari: 'Perfect! I\'m telling *everyone*!', isolde: '...I should like to keep that one.', tam: 'Okay, now you\'re showing off.', odette: 'I have waited a century to see that done properly.' }][stars][t.who] || '';
        return this.wrap(['Oh dear', 'Not bad', 'Lovely', 'Flawless'][stars], `${K.name}`, `<div class="brief"><div class="stars" role="img" aria-label="${stars} of 3 stars">${[0, 1, 2].map((i) => `<i class="${i < stars ? 'on' : ''}">★</i>`).join('')}</div>
            <p class="gain">${paper ? `Paper mark: <b>${R.mark}</b>` : `${icon(K.icon)} ${K.name} <b>+${R.gain}</b>`}</p>${paper ? '' : bar(G.skill[t.skill], K.color)}<p>${rich(said)}</p></div>`, `<button class="btn primary" ${cmd({ t: 'done' })}>Go on</button>`);
    }

    p_sunday(G) {
        const r = G.report;
        return this.wrap('Sunday', r.short ? 'Mrs Grubb is on the stairs.' : 'A lie-in, and a reckoning.', `<table class="sums"><tr><td>In your tin</td><td>${r.before}</td></tr><tr><td>Wages from the depot</td><td>+${r.wage}</td></tr><tr><td>Rent</td><td>−${r.rent}</td></tr><tr class="tot"><td>${r.short ? 'Short by' : 'Left over'}</td><td>${r.short || r.after}</td></tr></table>
            <div class="weeksum">${SKILLS.map((s) => `<div>${icon(SKILL[s].icon)}<span>${SKILL[s].name}</span>${bar(G.skill[s], SKILL[s].color)}<em>${Math.floor(G.skill[s])}</em></div>`).join('')}</div>`, `<button class="btn primary" ${cmd({ t: 'ok' })}>${r.short ? 'Answer the door' : G.week >= WEEKS ? 'To the Guildhall' : 'On to Monday'}</button>`);
    }

    p_theory(G) {
        const X = G.exam, Q = X.qs[X.q], T = THEORY[Q.i];
        return this.wrap('Theory paper', `Question ${X.q + 1} of ${X.qs.length}`, `<p class="question">${esc(T.q)}</p><div class="answers">${Q.order.map((o, i) => `<button class="btn choice" ${cmd({ t: 'answer', i })}><span class="k">${i + 1}</span><span>${esc(T.a[o])}</span></button>`).join('')}</div>`);
    }

    p_marks(G) {
        const X = G.exam;
        return this.wrap('Certificate of Sorcery', esc(G.name), `<table class="sums marks"><tr><td>Theory</td><td>${X.right} of ${X.qs.length}</td></tr>${SKILLS.map((s) => `<tr><td>${icon(SKILL[s].icon)} ${SKILL[s].name}</td><td>${X.marks[s]}</td></tr>`).join('')}<tr class="tot"><td>Final mark</td><td>${X.total}</td></tr></table><p class="stamp g-${G.grade}">${GRADES[G.grade]}</p>`, `<button class="btn primary" ${cmd({ t: 'ok' })}>Look up</button>`);
    }

    p_choose(G) {
        return this.wrap('Before the sun comes up', 'Who do you go to?', `<div class="girls">${GIRLS.map((g) => { const ok = canChoose(G, g); return `<button class="girl date" style="--c:${CAST[g].color}" ${ok ? '' : 'disabled'} ${cmd({ t: 'partner', who: g })}>${face(g, ok ? 'shy' : 'neutral')}<b>${CAST[g].short}</b>${hearts(G.bond[g])}<small>${ok ? 'Tell her' : 'A good friend'}</small></button>`; }).join('')}</div>`, `<button class="btn" ${cmd({ t: 'partner', who: 'friends' })}>To all of them, as you are</button>`);
    }

    p_job(G) {
        const jobs = [G.grade, ...(canFound(G) ? ['guild'] : [])], why = GIRLS.some((g) => G.bond[g] < GUILD_BOND);
        return this.wrap('One more thing', 'The envelope is still in your pocket.', `<div class="jobs">${jobs.map((j) => `<button class="btn choice" ${cmd({ t: 'job', job: j })}><span><b>${JOB_LINES[j][0]}</b><small>${j === 'guild' ? 'Turn them all down, and start your own with the others' : { pass: 'Steady, warm and well paid', merit: 'A brass nameplate and a corner office', distinction: 'The most powerful guild there is' }[j]}</small></span></button>`).join('')}</div>${jobs.length < 2 ? `<p class="dim">${why ? 'There might have been another way, if all five of you had been closer.' : 'There might have been another way, with a merit.'}</p>` : ''}`);
    }

    p_end(G) {
        const e = G.ending, E = ENDING_LIST.find((x) => x.id === e.partner), J = JOB_LINES[e.job], held = e.job === 'held';
        return this.wrap(esc(E.name), held ? 'The end, for this term' : `${GRADES[e.grade]} · ${e.total}`, `<p class="jobname">${J[0]}</p><p>${rich(J[1])}</p><p class="dim">${esc(G.name)}, ${held ? 'student' : 'Certified Mage'}.</p>`, `<button class="btn" data-open="album">Endings</button><button class="btn primary" data-act="again" id="end-again">Back to the title</button>`);
    }

    // ------------------------------------------------------------------ notebook, market, album, log, slots
    openNotes(G) {
        const wk = G.week;
        $('notes-body').innerHTML = `<h3>What Oddlot said</h3><ol class="facts">${THEORY.filter((t) => t.week <= wk && !(t.week === wk && G.scene?.id === 'wk' + wk)).map((t) => `<li><b>${esc(t.q)}</b> ${esc(t.a[0])}.</li>`).join('') || '<li>Nothing yet. It is a parcel label.</li>'}</ol>
            <h3>The night shift</h3>${wk ? GIRLS.map((g) => { const C = CAST[g], kn = Object.entries(G.known[g]); return `<div class="who" style="--c:${C.color}">${face(g)}<div><b>${C.name}</b>, ${C.age}. ${C.job}.<br>${hearts(G.bond[g])} ${G.bond[g] >= PARTNER_BOND ? '<i>Something is going on here.</i>' : ''}<p>${C.why}</p><p class="dim">${C.about} Teaches ${SKILL[C.skill].name.toLowerCase()}.${kn.length ? ' Presents: ' + kn.map(([id, t]) => `${GIFTS[id].name} (${{ loved: 'loved it', liked: 'liked it', kind: 'was kind about it' }[t]})`).join(', ') + '.' : ''}</p></div></div>`; }).join('') : '<p>You have not met anybody yet.</p>'}`;
        this.openScreen('notes');
    }
    openMarket(G) {
        const free = GIRLS.filter((g) => !G.gave.includes(g)), have = GIFT_IDS.filter((i) => G.bag[i] > 0), canBuy = G.phase === 'evening';
        const taste = (id) => GIRLS.filter((g) => G.known[g][id] && G.known[g][id] !== 'kind').map((g) => `${CAST[g].short} ${G.known[g][id] === 'loved' ? '♥♥' : '♥'}`).join(' ');
        $('market-body').innerHTML = `${have.length ? `<h3>In your bag</h3>${have.map((id) => `<div class="ware mine">${icon(GIFTS[id].icon, 'big')}<div><b>${GIFTS[id].name}</b>${G.bag[id] > 1 ? ` ×${G.bag[id]}` : ''}<small>${free.length ? 'Give it to' : 'Everybody has had a present this week'}</small><div class="gives">${free.map((g) => `<button class="btn small" style="--c:${CAST[g].color}" ${cmd({ t: 'give', who: g, gift: id })}>${CAST[g].short}</button>`).join('')}</div></div></div>`).join('')}` : ''}
            <h3>${canBuy ? 'On the stalls' : 'The stalls are shut on Fridays'}</h3><div class="wares">${canBuy ? GIFT_IDS.map((id) => `<button class="ware" ${G.coins < GIFTS[id].cost ? 'disabled' : ''} ${cmd({ t: 'buy', gift: id })}>${icon(GIFTS[id].icon, 'big')}<div><b>${GIFTS[id].name}</b><small>${esc(GIFTS[id].note)}</small>${taste(id) ? `<small class="taste">${taste(id)}</small>` : ''}</div><em>${icon(IC.coin)}${GIFTS[id].cost}</em></button>`).join('') : ''}</div>`;
        $('market-coins').innerHTML = `${icon(IC.coin)}${G.coins}`;
        this.openScreen('market');
    }
    openAlbum(album) {
        $('album-list').innerHTML = `<div class="album">${ENDING_LIST.map((E) => { const got = album.endings.includes(E.id); return `<figure class="${got ? 'got' : ''}"><div style="${got && E.cg ? `background-image:url('${ART.cg(E.cg, 1280)}')` : got ? `background-image:url('art/bg/class-1280.webp')` : ''}">${got ? '' : '?'}</div><figcaption>${got ? E.name : 'Not yet'}</figcaption></figure>`; }).join('')}</div><p class="dim">${album.endings.length} of ${ENDING_LIST.length} found.</p>`;
        this.openScreen('album');
    }
    openLog(log) {
        $('log-list').innerHTML = log.map((l) => `<p>${l.who ? `<b>${esc(l.who)}</b> ` : ''}${rich(l.text)}</p>`).join('') || '<p>Nothing yet.</p>';
        this.openScreen('log');
        $('log-list').scrollTop = 1e6;
    }
    openSlots(mode, slots, pick) {
        $('slots-head').textContent = mode === 'save' ? 'Save' : 'Load';
        $('slots-list').innerHTML = slots.map((s, i) => (mode === 'save' && i === 0 ? '' : `<button class="btn slot" data-i="${i}" ${mode === 'load' && !s ? 'disabled' : ''}><b>${i ? `Slot ${i}` : 'Autosave'}</b><small>${s ? `${esc(s.sum.name)} · ${s.sum.week ? `week ${s.sum.week}` : 'before term'} · ${new Date(s.savedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}` : 'Empty'}</small></button>`)).join('');
        for (const b of $('slots-list').querySelectorAll('button')) b.addEventListener('click', () => { this.audio.sfx('click'); pick(mode, +b.dataset.i); });
        this.openScreen('slots');
    }
    taskText(G) { const K = SKILL[G.task.skill]; $('task-name').innerHTML = `${icon(K.icon)} ${K.name}`; $('task-how').textContent = HOW[G.task.skill]; $('task').style.setProperty('--c', K.color); }
}
