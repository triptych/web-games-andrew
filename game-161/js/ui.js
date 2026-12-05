// The DOM layer: screens, the HUD, the toolbar, the gods' panel, dialogue, toasts and settings.
// Reads the sim (and asks it check() for the reason a tile is refused); never changes it.

import { VERSION, DAYS, DAY_LEN, RES } from './config.js';
import { TOOLS, TOOL_ORDER, GODS, GOD_IDS, RIVAL_INFO, resIcon } from './sim/data.js';
import { capacity, strikeDamage, allies, census } from './sim/game.js';
import { QUESTS, CHAPTERS, SIDE, ACHIEVEMENTS, EMBER, currentQuest, achievementsEarned } from './sim/quests.js';

const $ = (id) => document.getElementById(id);
const ART = (name) => new URL(`../assets/art/${name}.webp`, import.meta.url).href;

export class UI {
    constructor({ audio, settings, onSettings, onDeleteSave, onResetMeta }) {
        this.audio = audio;
        this.settings = settings;
        this.stack = [];                   // open screens, top last
        this.touchOn = false;
        this.last = {};                    // last HUD text per element, so the DOM is only touched when it changes
        this.toolSig = '';
        this.godsHandler = null;
        this.talkQueue = [];
        $('version').textContent = 'v' + VERSION;

        // A press that began outside a screen (the finger that opened it) must not click inside it
        // when it lifts. Keyboard clicks have detail 0 and always count.
        this.downIn = null;
        window.addEventListener('pointerdown', (e) => { this.downIn = e.target.closest?.('.screen') || null; }, { capture: true });
        for (const el of document.querySelectorAll('.screen')) {
            el.addEventListener('click', (e) => {
                if (e.detail && this.downIn !== el) { e.stopImmediatePropagation(); e.preventDefault(); }
            }, { capture: true });
        }
        for (const b of document.querySelectorAll('[data-close]')) {
            b.addEventListener('click', () => { audio.ui('close'); this.closeTop(); });
        }

        const sfx = $('set-sfx'), music = $('set-music'), voice = $('set-voice'), touch = $('set-touch'), calm = $('set-calm');
        sfx.value = settings.sfx; music.value = settings.music; voice.value = settings.voice; touch.value = settings.touch; calm.checked = !!settings.calm;
        const changed = () => {
            Object.assign(settings, { sfx: +sfx.value, music: +music.value, voice: +voice.value, touch: touch.value, calm: calm.checked });
            onSettings(settings);
            document.body.classList.toggle('calm', !!settings.calm);
        };
        document.body.classList.toggle('calm', !!settings.calm);
        for (const el of [sfx, music, voice, touch, calm]) el.addEventListener('change', changed);
        $('set-delete').addEventListener('click', () => { onDeleteSave(); this.toast('Saved island deleted.'); });
        $('set-reset').addEventListener('click', () => { onResetMeta(); this.toast('Unlocks and friends reset.'); });
        $('journal').addEventListener('click', (e) => {
            const b = e.target.closest('button[data-tab]');
            if (b) { audio.ui('click'); this.renderJournal(b.dataset.tab); }
        });
        $('gods-list').addEventListener('click', (e) => {
            const b = e.target.closest('button[data-cmd]');
            if (b && !b.disabled) this.godsHandler?.(JSON.parse(b.dataset.cmd));
        });
    }

    // ------------------------------------------------------------------ screens
    openScreen(id) {
        if (this.top() === id) return;
        const el = $(id);
        el.hidden = false;
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        // a screen opened from another appears on top of it, whatever the page order
        el.style.zIndex = String(50 + this.stack.length);
        this.focusFirst(id);
    }
    closeScreen(id) {
        $(id).hidden = true;
        this.stack = this.stack.filter((s) => s !== id);
        if (this.top()) this.focusFirst(this.top());
    }
    closeTop() { if (this.top()) this.closeScreen(this.top()); }
    closeAll() { for (const id of [...this.stack]) this.closeScreen(id); }
    top() { return this.stack[this.stack.length - 1] || null; }
    anyScreen() { return this.stack.length > 0; }

    buttons(id) { return [...$(id).querySelectorAll('button, select, input')].filter((b) => !b.hidden && !b.disabled && b.getClientRects().length); }
    focusFirst(id) { this.buttons(id)[0]?.focus({ preventScroll: true }); }
    /** Arrow keys move focus through the top screen's controls; Enter is the browser's own click. */
    moveFocus(dir) {
        const list = this.buttons(this.top());
        if (!list.length) return;
        const i = list.indexOf(document.activeElement);
        list[(i + dir + list.length) % list.length].focus();
    }

    // ------------------------------------------------------------------ HUD
    showHud(on) { $('hud').hidden = !on; $('tray').hidden = !on; $('cam').hidden = !(on && this.touchOn); }
    setTouch(on) { this.touchOn = on; $('cam').hidden = !(on && !$('hud').hidden); }
    text(id, s, cls) {
        const key = id + '|' + s + '|' + (cls || '');
        if (this.last[id] === key) return;
        this.last[id] = key;
        const el = $(id);
        el.textContent = s;
        if (cls !== undefined) el.className = cls;
    }
    hud(G) {
        const night = (G.ticks % DAY_LEN) >= DAY_LEN * 0.55;
        this.text('hud-day', `${night ? '🌙' : '☀️'} Day ${Math.max(1, G.day)}${G.sandbox ? '' : '/' + DAYS}`, 'chip');
        const cap = capacity(G);
        this.text('hud-pop', `🧑‍🌾 ${G.pop}/${cap}`, G.pop > cap ? 'chip low' : 'chip');
        this.text('hud-heart', `❤️ ${G.heart}`, G.heart <= 3 ? 'chip low' : 'chip');
        $('hud-rival').hidden = !G.rivalOn;
        if (G.rivalOn) this.text('hud-rival', `🔥 ${Math.ceil(G.rival.hp)}`, 'chip');
        for (const k of RES) {
            const el = $('res-' + k);
            el.hidden = k === 'pearls' && G.res.pearls < 1 && !G.gods.ocean.met;
            this.text('res-' + k, `${resIcon(k)} ${Math.floor(G.res[k])}`, 'chip res' + (k === 'food' && G.res.food < 4 ? ' low' : ''));
        }
        const warn = $('hud-warn');
        const n = G.bombs.length;
        warn.hidden = !(G.rivalOn && n > 0);
        if (n) this.text('hud-warn', `☄️ Ashmaw is throwing lava: ${n} to come`);
        this.questCard(G);
        // tools you can't pay for dim down; the current quest's tool pulses until you pick it
        for (const b of $('toolbar').children) {
            const t = TOOLS[b.dataset.tool];
            b.classList.toggle('poor', Object.entries(t.cost).some(([k, v]) => G.res[k] < v));
            b.classList.toggle('hint', b.dataset.tool === this.hintTool && !b.classList.contains('sel'));
        }
    }

    /** The card above the toolbar: where you are in the story and what to do next. Refreshed once per game second. */
    questCard(G) {
        const el = $('quest');
        const q = G.q ? currentQuest(G) : null;
        this.hintTool = q?.hint?.tool || null;
        if (!G.q) { el.hidden = true; this.questSig = ''; return; }
        const sig = `${G.ticks}|${G.q.n}|${Object.keys(G.q.side).length}`;
        if (sig === this.questSig) return;
        this.questSig = sig;
        el.hidden = false;
        if (!q) {
            $('q-kick').textContent = 'The story is told';
            $('q-title').textContent = 'The island is yours';
            $('q-text').textContent = 'Bonus quests and your achievements are in the journal.';
            $('q-prog').textContent = '';
            $('q-fill').style.width = '100%';
            return;
        }
        const [cur, tgt] = q.prog(census(G), G);
        const done = Object.keys(G.q.done).filter((k) => !k.startsWith('ch:')).length;
        $('q-kick').textContent = `Chapter ${q.ch + 1} · ${CHAPTERS[q.ch].title}`;
        $('q-title').textContent = q.title;
        $('q-text').textContent = q.text;
        $('q-prog').textContent = `${Math.min(cur, tgt)}/${tgt}`;
        $('q-fill').style.width = Math.round(Math.max(0, Math.min(1, cur / tgt)) * 100) + '%';
        el.setAttribute('aria-label', `Quest ${done + 1} of ${QUESTS.length}: ${q.title}, ${Math.min(cur, tgt)} of ${tgt}. Open the journal.`);
    }

    buildToolbar(G, tool, onPick) {
        const list = TOOL_ORDER.filter((k) => G.tools.includes(k) && (k !== 'strike' || G.rivalOn));
        const sig = list.join() + '|' + tool;
        if (sig === this.toolSig) return list;
        this.toolSig = sig;
        const bar = $('toolbar');
        bar.textContent = '';
        list.forEach((k, i) => {
            const t = TOOLS[k];
            const b = document.createElement('button');
            b.className = 'tool' + (k === tool ? ' sel' : '');
            b.dataset.tool = k;
            b.title = `${t.label} (${i + 1}): ${t.tip}`;
            b.setAttribute('aria-label', t.label);
            const cost = Object.entries(t.cost).map(([r, v]) => resIcon(r) + v).join(' ');
            b.innerHTML = `<span class="ic">${t.icon}</span><span>${t.label}</span><span class="cost">${cost || '&nbsp;'}</span>`;
            b.addEventListener('click', () => onPick(k));
            bar.appendChild(b);
        });
        bar.querySelector('.sel')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        return list;
    }
    tip(text, bad = false) {
        const el = $('tip');
        if (this.last.tip === text + bad) return;
        this.last.tip = text + bad;
        el.textContent = text;
        el.classList.toggle('bad', !!bad);
    }
    toast(text, kind = '') {
        const el = document.createElement('div');
        el.className = 'toast ' + kind;
        el.textContent = text;
        this.pushToast(el, 3300);
    }
    pushToast(el, ms) {
        const box = $('toasts');
        box.appendChild(el);
        while (box.children.length > 4) (box.querySelector('.toast:not(.ach)') || box.firstChild).remove();
        setTimeout(() => el.remove(), ms);
    }
    /** A bigger, longer card for an achievement: icon, name, what it was for and what it paid. */
    achToast(ach, what, reward = {}, bonus = false) {
        const el = document.createElement('div');
        el.className = 'toast ach' + (bonus ? ' bonus' : '');
        el.setAttribute('role', 'status');
        const paid = Object.entries(reward).map(([k, v]) => `+${v} ${resIcon(k)}`).join(' ');
        el.innerHTML = `<span class="ai" aria-hidden="true">${ach[0]}</span><span><small>${bonus ? 'Bonus quest' : 'Achievement'} · ${what}</small><b>${ach[1]}</b>${paid ? `<small class="pay">${paid}</small>` : ''}</span>`;
        this.pushToast(el, 5200);
    }

    // ------------------------------------------------------------------ events
    onEvents(G, events) {
        for (const e of events) {
            switch (e.type) {
                case 'unlock': this.toast(`New: ${TOOLS[e.tool].icon} ${TOOLS[e.tool].label}`, 'good'); break;
                case 'warn': this.toast(e.big ? `☄️ A big eruption: ${e.n} bombs today!` : `☄️ ${e.n} lava bomb${e.n > 1 ? 's' : ''} today`, 'bad'); break;
                case 'bomb':
                    if (e.result === 'totem') this.toast(e.broke ? '🗿 A totem caught a bomb and crumbled' : '🗿 A totem caught a bomb!', 'good');
                    else if (e.result === 'shield') this.toast('☁️ The storm put a bomb out', 'good');
                    else if (e.result === 'tide') this.toast('🌊 The tide swallowed a bomb', 'good');
                    else this.toast(e.destroyed ? `💥 A bomb destroyed a ${e.destroyed}!` : e.heart != null ? `💥 A bomb hit the crater! Heart ${e.heart}` : '💥 A bomb scorched the island', 'bad');
                    break;
                case 'strike': this.toast(`☄️ Your lava hit Ashmaw for ${e.dmg}!`, 'good'); break;
                case 'hunger': this.toast('A villager left: not enough food', 'bad'); break;
                case 'homeless': this.toast('A villager left: no hut for them', 'bad'); break;
                case 'gift': this.toast(`${GODS[e.god].name} is pleased (+${e.gain})`, 'good'); break;
                case 'wish': this.toast(`${GODS[e.god].emoji} ${GODS[e.god].name}'s wish came true!`, 'good'); break;
                case 'lapse': this.toast(`${GODS[e.god].name}'s deal lapsed: you could not pay`, 'bad'); break;
                case 'quest': this.achToast(e.ach, e.title, e.reward, e.side); break;
                case 'chapter': if (!e.start) this.achToast(e.ach, 'Chapter complete'); break;
                case 'dawn': if (G.day > 1) this.toast(`Day ${G.day}`); break;
            }
        }
    }

    // ------------------------------------------------------------------ dialogue
    /** A god (or the rival) speaks. pages: strings. done() runs after the last page. */
    openTalk({ who, pages, voiceKey, done }) {
        const info = who === 'rival' ? RIVAL_INFO : who === 'ember' ? EMBER : GODS[who];
        $('talk-name').textContent = info.name;
        $('talk-role').textContent = info.title;
        const face = $('talk-face');
        face.style.setProperty('--gc', info.color);
        face.textContent = '';
        const img = new Image();
        img.alt = '';
        img.onload = () => { face.textContent = ''; face.appendChild(img); };
        img.onerror = () => { face.textContent = info.emoji; };
        face.textContent = info.emoji;
        if (who !== 'ember') img.src = ART(who);       // Ember is a spark of your own fire: no portrait, just the flame
        face.classList.toggle('spark', who === 'ember');
        let i = 0;
        const show = () => {
            $('talk-text').textContent = pages[i];
            $('talk-next').textContent = i < pages.length - 1 ? 'Next' : 'Continue';
        };
        this.talkNext = () => {
            this.audio.ui('click');
            if (++i < pages.length) { show(); return; }
            this.audio.stopVoice();
            this.closeScreen('talk');
            done?.();
        };
        show();
        this.openScreen('talk');
        if (voiceKey) this.audio.voice(who, voiceKey);
    }

    // ------------------------------------------------------------------ the gods' panel
    renderGods(G) {
        const list = $('gods-list');
        const keep = list.parentElement.scrollTop;
        let html = '';
        for (const id of GOD_IDS) {
            const info = GODS[id], g = G.gods[id];
            if (!g.met) {
                html += `<div class="god unmet" style="--gc:${info.color}"><div class="god-head"><div class="face">❔</div><div><div class="who">???</div><div class="dim">${info.hint}</div></div></div></div>`;
                continue;
            }
            const wish = g.wish < 2 ? `<div class="wish">🎯 ${info.wishes[g.wish].text}</div>` : '<div class="wish done">🎯 Every wish granted</div>';
            const gifts = [info.likes, ...RES.filter((r) => r !== info.likes)].map((r) => {
                const amt = r === 'pearls' ? 1 : 5, can = G.res[r] >= amt && !(g.giftDay === G.day && g.gifts >= 3);
                return `<button class="btn" ${can ? '' : 'disabled'} data-cmd='${JSON.stringify({ t: 'gift', god: id, res: r })}' aria-label="Give ${amt} ${r} to ${info.name}">${resIcon(r)}${amt}${r === info.likes ? ' ♥' : ''}</button>`;
            }).join('');
            const deals = info.deals.map((d) => {
                const on = g.deal === d.id, locked = g.rel < d.need;
                const up = Object.entries(d.upkeep).map(([k, v]) => `${resIcon(k)}${v}`).join(' ');
                const cmd = JSON.stringify({ t: 'deal', god: id, deal: on ? null : d.id });
                return `<button class="btn deal${on ? ' on' : ''}" ${locked ? 'disabled' : ''} data-cmd='${cmd}'><b>${d.name}</b> ${on ? '· active (tap to end)' : locked ? `· needs friendship ${d.need}` : ''}<small>${d.desc} Costs ${up} a day.</small></button>`;
            }).join('');
            html += `<div class="god" style="--gc:${info.color}"><div class="god-head"><div class="face">${info.emoji}</div><div style="flex:1"><div class="who">${info.name}</div><div class="dim">${info.title} · friendship ${Math.floor(g.rel)}</div><div class="bar"><i style="width:${g.rel}%"></i></div></div></div>${wish}<div class="gifts">${gifts}</div><div class="deals">${deals}</div></div>`;
        }
        const a = allies(G);
        html += G.rivalOn ? `<p class="dim">Friends of 50+ make your strikes hit harder: ${a} now, ${strikeDamage(G)} damage a strike.</p>` : '';
        list.innerHTML = html;
        list.parentElement.scrollTop = keep;
    }

    // ------------------------------------------------------------------ the journal
    /** Open the journal: the quest list for the current island (if it has a story) and every achievement ever earned. */
    openJournal(G, meta, tab) {
        this.journal = { G: G?.q ? G : null, meta };
        this.renderJournal(tab || (this.journal.G ? 'quests' : 'ach'));
        this.openScreen('journal');
    }
    renderJournal(tab) {
        const { G, meta } = this.journal;
        if (tab === 'quests' && !G) tab = 'ach';
        $('tab-quests').hidden = !G;
        for (const b of document.querySelectorAll('#journal .tab')) { const on = b.dataset.tab === tab; b.classList.toggle('sel', on); b.setAttribute('aria-selected', String(on)); }
        const got = new Set([...Object.keys(meta?.ach || {}), ...Object.keys(G?.q?.done || {}), ...Object.keys(G?.q?.side || {})]);
        $('ach-count').textContent = `${ACHIEVEMENTS.filter((a) => got.has(a.id)).length}/${ACHIEVEMENTS.length}`;
        const body = $('journal-body');
        if (tab === 'ach') {
            body.innerHTML = '<div class="ach-grid">' + ACHIEVEMENTS.map((a) => {
                const has = got.has(a.id);
                return `<div class="ach-card${has ? ' got' : ''}${a.chapter ? ' chap' : ''}"><span class="ai" aria-hidden="true">${has ? a.icon : '🔒'}</span><span><b>${a.name}</b><small>${a.desc}</small><small class="from">${has ? 'Earned' : a.from}</small></span></div>`;
            }).join('') + '</div>';
            return;
        }
        const q = G.q, cur = currentQuest(G), c = census(G);
        let html = '';
        CHAPTERS.forEach((chap, i) => {
            const qs = QUESTS.filter((x) => x.ch === i);
            const finished = !!q.done['ch:' + chap.id];
            const now = cur && cur.ch === i;
            const state = finished ? 'done' : now ? 'now' : 'later';
            html += `<section class="chap-block ${state}"><h3>${finished ? '✅' : now ? '▶' : '🔒'} Chapter ${i + 1}: ${chap.title}</h3>`;
            if (state !== 'later') {
                html += '<ul class="qlist">' + qs.map((x) => {
                    if (q.done[x.id]) return `<li class="done">✓ ${x.title}</li>`;
                    if (cur && x.id === cur.id) {
                        const [n, t] = x.prog(c, G);
                        return `<li class="cur"><b>${x.title}</b><span>${x.text}</span><span class="q-bar"><i style="width:${Math.round(Math.max(0, Math.min(1, n / t)) * 100)}%"></i></span><small>${Math.min(n, t)}/${t}</small></li>`;
                    }
                    return `<li class="later">${x.title}</li>`;
                }).join('') + '</ul>';
            } else html += '<p class="dim">Not started.</p>';
            html += '</section>';
        });
        html += '<section class="chap-block"><h3>⭐ Bonus quests</h3>';
        html += q.n < 6 ? '<p class="dim">They open when you finish the first chapter.</p>' : '<ul class="qlist">' + SIDE.map((x) => (q.side[x.id] ? `<li class="done">✓ ${x.title}</li>` : `<li class="cur"><b>${x.title}</b><span>${x.text}</span></li>`)).join('') + '</ul>';
        html += '</section>';
        body.innerHTML = html;
    }

    // ------------------------------------------------------------------ sandbox and end screens
    openSandbox(meta, stock) {
        const tools = (meta?.tools || []).map((k) => TOOLS[k]?.icon).join(' ');
        const known = (meta?.known || []).map((k) => GODS[k].emoji).join(' ');
        $('sb-note').textContent = meta ? 'New islands start with everything you have unlocked.' : 'Play a campaign island to unlock tools, friends and starting stock for the sandbox.';
        $('sb-unlocks').textContent = `Tools: ${tools || 'the basics'} · Friends: ${known || 'none yet'} · Starting stock: ${RES.map((r) => resIcon(r) + stock[r]).join(' ')}`;
        if (!$('sb-seed').value) $('sb-seed').value = String(Math.floor(Math.random() * 90000) + 10000);
        this.openScreen('sandbox');
    }
    sandboxChoice() {
        const raw = $('sb-seed').value.trim();
        let seed = /^\d+$/.test(raw) ? +raw : 0;
        if (!seed) for (const ch of raw || 'caldera') seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) | 0;
        return { seed: Math.abs(seed) || 1, size: $('sb-size').value, rival: $('sb-rival').checked };
    }
    showOver(G, newTools) {
        const o = G.over;
        $('over-head').textContent = o.kind === 'rival' ? 'Ashmaw is out!' : o.kind === 'peace' ? 'Thirty quiet days' : 'The heart has gone out';
        const pieces = {
            rival: 'You hurled enough lava to put the rival volcano to sleep at the bottom of the sea. Your island is safe.',
            peace: 'Ashmaw has grumbled himself back to sleep. The island is yours, and the gods are fond of it.',
            heart: 'Too many bombs fell on the crater, and your little volcano went cold. The gods will remember you kindly.',
        };
        $('over-text').textContent = `${pieces[o.kind]} Day ${o.day} · ${G.pop} villagers · score ${o.score}.`;
        $('over-ach').textContent = G.q ? `🏆 Achievements on this island: ${achievementsEarned(G)} of ${ACHIEVEMENTS.length}` : '';
        $('over-unlocks').textContent = newTools.length ? `Unlocked for the sandbox: ${newTools.map((k) => TOOLS[k].icon + ' ' + TOOLS[k].label).join(', ')}` : 'Everything you unlocked is kept for the sandbox.';
        this.openScreen('over');
    }
}
