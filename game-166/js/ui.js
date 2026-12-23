// The DOM layer: screens, the HUD, Oakhaven's hotspots, the villagers' sheets, the satchel, toasts and
// banners. Reads the sim; every change goes through the act() it is handed (the sim's own rules).

import { VERSION, XP } from './config.js';
import {
    POTIONS, STALLS, BLESSINGS, BEACONS, SKILLS, PATHS, CAST, SLOTS, SLOT_NAMES, RARITY, AFFIXES, MATS, BOSSES, BASE_STAT, depthInfo,
    OMENS, CHAMPIONS, CONSTELLATIONS, constellationCost, isMistdeep, MISTDEEP, isCheckpoint, CHECKPOINT_EVERY,
} from './sim/data.js';
import { baseValue, affixValue, itemScore, salvageValue, upgradeCost, maxUpgrade } from './sim/loot.js';
import { price, canAfford, skillState, potionRefund, startFloors } from './sim/meta.js';
import { nearestUsable, BAG_MAX } from './sim/hero.js';
import { floorName, floorDepth, clearLeft } from './sim/game.js';
import { lightRadius } from './sim/combat.js';
import { FRAMES } from './view/atlas.js';
import { Portrait } from './view/portrait.js';
import { QUESTS, currentQuest } from './sim/quests.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SHEET = { w: 256, h: 133 };
/** The floors to offer: all of them when there are few, else the top three and the deepest five. */
const offerFloors = (list) => (list.length <= 8 ? list : [...list.slice(0, 3), ...list.slice(-5)]);
/** What a start floor is: the first floor of a depth, or the floor below a cleared checkpoint. */
const startWhy = (G, f) => [f % 2 ? 'the guardian\'s floor' : 'the first floor of the depth', G.meta.checkpoints.includes(f - 1) ? `below checkpoint floor ${f}, cleared` : ''].filter(Boolean).join(' · ');
/** "Floor 9 · Mistdeep 5: Rootdeep Caverns": the floor counted from the top, then its depth. */
const startLabel = (f) => { const d = floorDepth(f); return `Floor ${f + 1} · ${isMistdeep(d) ? `Mistdeep ${d}: ` : ''}${depthInfo(d).name}`; };
const OMENS_LINE = (d) => (d >= 10 ? 'three omens a floor' : d >= 7 ? 'two omens a floor' : 'an omen a floor');
const MAT_ICON = { gold: 'i_gold', moss: 'i_moss', cogs: 'i_cogs', dust: 'i_dust', amber: 'i_amber', star: 'i_star', heart: 'i_heart' };
const SLOT_ICON = { blade: 'i_blade', focus: 'i_focus', cloak: 'i_cloak', charm: 'i_charm' };
const EL_COLOR = { fire: '#ff9a3a', frost: '#7fd0ff', spark: '#fff27a' };
const EL_NAME = { fire: 'Fire', frost: 'Frost', spark: 'Spark' };

/** A sprite from the sheet as an inline element. */
export function icon(name, scale = 2) {
    // Starlight has no painted icon: a glowing four-pointed star in type
    if (name === 'i_star') return `<span class="ico-star" style="font-size:${Math.round(9 * scale)}px" aria-hidden="true">✦</span>`;
    const f = FRAMES[name];
    if (!f) return '';
    const [x, y, w, h] = f;
    return `<span class="ico" style="width:${w * scale}px;height:${h * scale}px;background-position:-${x * scale}px -${y * scale}px;background-size:${SHEET.w * scale}px ${SHEET.h * scale}px"></span>`;
}

// ------------------------------------------------------------------ the villagers' words
// [0]-[3] are voiced (audio/vo-<who>-<n>.mp3); the tips are not.
const LINES = {
    fennick: {
        voiced: ['Come in, come in, little lantern-bearer. Mind the drying herbs.', 'A good brew for a brave heart. Off you pop!', 'Oh, that one will do you good.', 'Come home safe, dear. The kettle will be on.'],
        tips: [
            'Hearthberry for scrapes, Moonwell when your spells run dry. And never, ever lick a Moss Slime.',
            'Shadow Wisps can\'t be touched outside a lantern\'s glow, dear. Keep them close to your light, or light a lantern post.',
            'Mossmend heals slow and steady. Drink it before the big fight, not halfway through.',
            'The big slimes split when they burst. Mind your toes.',
            'The Hollow Warden hates the light. Down in the Heart, the lantern posts are your friends.',
        ],
    },
    brun: {
        voiced: ['Ha! The little fox returns. What have you dragged out of the ruins?', 'Steel that remembers the forge. Swing it true.', 'Now that is fine work, if I say so myself.', 'Go on, then. Keep your blade up and your lantern higher.'],
        tips: [
            'Three swings in rhythm and the third one spins your staff. It carries whatever spell you have ready.',
            'Clockwork Beetles charge in a straight line. Step aside and let the wall do the work.',
            'Salvage the junk, upgrade the keepers. Commons make good scrap.',
            'The Gearmother stuns herself when she charges into a wall. That is your moment.',
            'A Relic carries an old power: chain lightning, embers, frost. Don\'t you sell those to me cheap.',
        ],
    },
    pip: {
        voiced: ['Oh! Oh! You are back! Did you see the old stairs? Did you map them?', 'Every step you take, I draw. The Deepwood is getting smaller, I promise!', 'Hoo! That is the best news I have heard all season!', 'Bring me back a story. And maybe a map. Mostly the map!'],
        tips: [
            'Hold the dash to charge a leap! Let go, and whoosh, right over a chasm. The islands always hide the best chests.',
            'Red on the ground means trouble is coming. Step out of it, or dash right through!',
            'Every floor has a homestone where you arrive. Touch it to come home with everything you carry.',
            'Lantern posts mend you and light the whole room. And wisps can\'t hide in their light!',
            'The Mossback Troll jumps. Watch for the big red circle and get out from under it.',
            'Once you have beaten a depth\'s guardian, I can send you straight down there. Just ask!',
        ],
    },
};
// The opening talk, the first time you arrive in Oakhaven. `clip` is a voiced line in audio/.
const INTRO = [
    { who: null, text: 'Oakhaven Outpost was the last warm light at the edge of the Deepwood. Then the mist rolled in, and one by one its five Beacon Lanterns went out.' },
    { who: 'fennick', clip: 'intro-fennick-0', text: 'Wick! Oh, thank the stars, a lantern-bearer at last. Come in out of the damp, dear.' },
    { who: 'brun', clip: 'intro-brun-0', text: 'The mist creeps closer every night. Without the beacons, it\'ll have the whole outpost by spring.' },
    { who: 'pip', clip: 'intro-pip-0', text: 'The beacons burn on what\'s down there: moss, cogs, wisp dust. And the Lantern Hearts the old guardians keep! I\'ve mapped the way in. Well, the first bit.' },
    { who: 'fennick', clip: 'intro-fennick-1', text: 'Your lantern keeps the dark off you, dear. Bring back what you find, and we\'ll do the rest.' },
    { who: 'brun', clip: 'intro-brun-1', text: 'Here. A twig of a sword and a little oak wand. Better than nothing. Barely.' },
    { who: 'pip', clip: 'intro-pip-1', text: QUESTS[0].offer, quest: true },
];
const READY_LINE = {
    fennick: 'Oh, you\'ve done it already? Come here and let me look at you. Here\'s something for your trouble.',
    brun: 'Back, and in one piece. Done what I asked? Good. Come and get your due.',
    pip: 'You did it! You did it! Quick, tell me everything, and take this!',
};
const PLACE = { fennick: "Fennick's apothecary", brun: "Brun's forge", pip: "Pip's map tent" };
const SHORT = { fennick: 'Fennick', brun: 'Brun', pip: 'Pip' };

// the upright painting's own spots
const SPOTS_TALL = { fennick: [0.52, 0.405], brun: [0.17, 0.585], pip: [0.83, 0.585], beacons: [0.5, 0.69], shrine: [0.5, 0.865] };
const SPOTS = { fennick: [0.50, 0.40], brun: [0.19, 0.64], pip: [0.82, 0.61], beacons: [0.515, 0.595], shrine: [0.38, 0.87] };

export class UI {
    constructor({ audio, settings, view, onSettings, onDeleteSave, act, start }) {
        this.audio = audio;
        this.settings = settings;
        this.view = view;
        this.act = act;
        this.start = start;
        this.stack = [];
        this.touchOn = false;
        this.cache = {};
        this.portrait = new Portrait($('npc-portrait'));
        this.introP = new Portrait($('intro-portrait'));
        this.introI = 0;
        this.npc = null; this.npcTab = null;
        this.bagTab = 'gear'; this.bagSel = null; this.skillSel = null;
        this.greeted = {};
        this.voiceT = -99;
        this.clock = 0;
        $('version').textContent = 'v' + VERSION;

        // A press that began outside a screen (the finger that opened it) must not click inside it
        // when it lifts. Keyboard clicks have detail 0 and always count.
        this.downIn = null;
        window.addEventListener('pointerdown', (e) => { this.downIn = e.target.closest('.screen'); }, { capture: true });
        for (const el of document.querySelectorAll('.screen')) {
            el.addEventListener('click', (e) => {
                if (e.detail && this.downIn !== el) { e.stopImmediatePropagation(); e.preventDefault(); }
            }, { capture: true });
        }
        for (const b of document.querySelectorAll('[data-close]')) {
            b.addEventListener('click', () => { audio.ui('close'); this.closeTop(); });
        }

        // settings
        const ids = ['set-sfx', 'set-music', 'set-voice', 'set-touch', 'set-shake', 'set-bright'];
        const [sfx, music, voice, touch, shake, bright] = ids.map($);
        sfx.value = settings.sfx; music.value = settings.music; voice.value = settings.voice; touch.value = settings.touch; shake.value = settings.shake; bright.value = settings.bright;
        const changed = () => {
            Object.assign(settings, { sfx: +sfx.value, music: +music.value, voice: +voice.value, touch: touch.value, shake: shake.value, bright: +bright.value });
            onSettings(settings);
        };
        for (const el of [sfx, music, voice, touch, shake, bright]) { el.addEventListener('change', changed); el.addEventListener('input', changed); }
        $('set-mute').addEventListener('click', () => {
            const off = settings.sfx + settings.music + settings.voice > 0;
            if (off) { this.unmute = { sfx: settings.sfx, music: settings.music, voice: settings.voice }; sfx.value = music.value = voice.value = 0; }
            else { const u = this.unmute || { sfx: 0.8, music: 0.6, voice: 0.9 }; sfx.value = u.sfx; music.value = u.music; voice.value = u.voice; }
            changed();
            this.syncMute();
        });
        this.syncMute();
        $('set-delete').addEventListener('click', () => { onDeleteSave(); this.toast('Saved game deleted.'); });

        // satchel tabs
        $('bag-tabs').addEventListener('click', (e) => {
            const t = e.target.closest('[data-tab]');
            if (!t) return;
            this.audio.ui('click');
            this.bagTab = t.dataset.tab; this.bagSel = null;
            this.renderSatchel();
        });
        // the opening talk
        $('intro-next').addEventListener('click', () => { this.audio.ui('click'); this.nextIntro(); });
        $('intro-skip').addEventListener('click', () => { this.audio.ui('close'); this.closeScreen('intro'); });
        // the quest card: in Oakhaven it takes you to whoever gave the quest
        $('quest').addEventListener('click', () => {
            const G = this.G, q = G && currentQuest(G);
            if (!q || G.scene !== 'village' || this.anyScreen()) return;
            this.audio.ui('click');
            this.openNpc(G, q.who);
        });
        $('npc-chat').addEventListener('click', () => {
            if (!this.npc) return;
            this.audio.ui('click');
            this.act({ type: 'talk', who: this.npc });
            const L = LINES[this.npc].tips;
            this.setLine(L[(this.G.meta.talk[this.npc] - 1) % L.length]);
        });
    }

    syncMute() {
        const s = this.settings;
        $('set-mute').textContent = s.sfx + s.music + s.voice > 0 ? 'Mute all' : 'Unmute';
    }

    // ------------------------------------------------------------------ screens
    openScreen(id) {
        if (this.top() === id) return;
        $(id).hidden = false;
        this.stack = this.stack.filter((s) => s !== id).concat(id);
        // the newest screen draws on top, whatever its place in the page (How to Play from Pause came out under it)
        this.stack.forEach((s, i) => { $(s).style.zIndex = 50 + i; });
        this.markStack();
        this.focusFirst(id);
    }
    closeScreen(id) {
        $(id).hidden = true;
        this.stack = this.stack.filter((s) => s !== id);
        this.markStack();
        if (id === 'intro' && this.G && !this.G.meta.intro) this.finishIntro();
        if (id === 'npc' && this.npc) {
            if (this.clock - this.voiceT > 5) { this.audio.say(this.npc, 3); this.voiceT = this.clock; }
            this.npc = null;
        }
        if (this.top()) this.focusFirst(this.top());
    }
    /** The page knows whether a sheet is open: toasts then sit at the top, off the sheet's buttons. */
    markStack() { document.body.classList.toggle('sheet-open', this.stack.length > 0); }
    closeTop() { if (this.top()) this.closeScreen(this.top()); }
    closeAll() { for (const id of [...this.stack]) this.closeScreen(id); }
    top() { return this.stack[this.stack.length - 1] || null; }
    anyScreen() { return this.stack.length > 0; }
    buttons(id) { return [...$(id).querySelectorAll('button, select, input')].filter((b) => !b.hidden && !b.disabled && b.offsetParent !== null); }
    focusFirst(id) {
        const list = this.buttons(id);
        // prefer the sheet's first real choice over its tabs
        (list.find((b) => !b.classList.contains('tab')) || list[0])?.focus({ preventScroll: true });
    }
    /** Arrow keys move focus through the top screen's controls; Enter is the browser's own click. */
    moveFocus(dir) {
        const list = this.buttons(this.top());
        if (!list.length) return;
        const i = list.indexOf(document.activeElement);
        list[(i + dir + list.length) % list.length].focus();
    }
    moveVillageFocus(dir) {
        const list = [...document.querySelectorAll('#village button')].filter((b) => b.offsetParent !== null);
        const i = list.indexOf(document.activeElement);
        list[(i + dir + list.length) % list.length]?.focus();
    }

    // ------------------------------------------------------------------ small pieces
    toast(html, ms = 3000) {
        const el = document.createElement('div');
        el.className = 'toast';
        el.innerHTML = html;
        const box = $('toasts');
        box.appendChild(el);
        while (box.children.length > 4) box.firstChild.remove();
        setTimeout(() => el.remove(), ms);
    }
    banner(big, small = '') {
        $('banner').innerHTML = `<div class="b"><div class="b1">${esc(big)}</div>${small ? `<div class="b2">${esc(small)}</div>` : ''}</div>`;
    }
    costHTML(G, cost) {
        const c = price(G, cost), M = G.meta;
        const out = [];
        for (const k in c) {
            if (!c[k]) continue;
            if (k === 'heart') { const have = M.hearts[c.heart - 1]; out.push(`<span class="${have ? '' : 'no'}">${icon('i_heart', 1.5)}${['Mossback', 'Gearmother', 'Hollow'][c.heart - 1]} Heart</span>`); continue; }
            const have = k === 'gold' ? M.gold : M.mats[k] || 0;
            out.push(`<span class="${have >= c[k] ? '' : 'no'}">${icon(MAT_ICON[k], 1.5)}${c[k]}</span>`);
        }
        return `<span class="cost">${out.join('')}</span>`;
    }
    purseHTML(G) {
        const M = G.meta;
        const mats = ['moss', 'cogs', 'dust', 'amber'];
        if (M.ended || M.mats.star) mats.push('star');
        return `<span>${icon('i_gold', 1.5)}${M.gold}</span>` + mats.map((k) => `<span title="${MATS[k].name}">${icon(MAT_ICON[k], 1.5)}${M.mats[k] || 0}</span>`).join('');
    }
    /** The potion belt, a row per slot. With manage (in Oakhaven), each potion has a Give back button. */
    beltHTML(G, manage) {
        const M = G.meta, cap = G.st.belt;
        let h = `<div class="belt-list" role="list">`;
        for (let i = 0; i < Math.max(cap, M.belt.length); i++) {
            const k = M.belt[i];
            if (!k) { h += `<div class="item belt-empty" role="listitem"><div class="ico-box"></div><div class="txt"><div class="name dim">Empty slot</div></div></div>`; continue; }
            const P = POTIONS[k], back = potionRefund(G, k);
            h += `<div class="item" role="listitem"><div class="ico-box">${icon(P.icon, 2)}</div><div class="txt"><div class="name">${esc(P.name)}</div><div class="sub">${esc(P.desc)}</div></div>
                <div class="acts">${manage ? `<button class="btn" data-ret="${i}" aria-label="Give back ${esc(P.name)} for ${back} gold">Give back${back ? ` <span class="cost">${icon('i_gold', 1.5)}${back}</span>` : ''}</button>` : ''}</div></div>`;
        }
        return h + '</div>';
    }
    bindBelt(body) {
        this.bind(body, 'button[data-ret]', (d) => this.run({ type: 'returnPotion', i: +d.ret }, { joy: false }));
    }

    run(a, { joy = true } = {}) {
        const r = this.act(a);
        if (!r) return r;
        if (!r.ok) { this.toast(esc(r.msg)); this.audio.ui('no'); if (this.npc) this.portrait.no(); }
        else {
            if (r.msg) this.toast(esc(r.msg));
            if (this.npc && joy) {
                this.portrait.joy();
                if (this.clock - this.voiceT > 6) {
                    const n = this.G.meta.runs % 2 ? 1 : 2;
                    this.audio.say(this.npc, n);
                    this.setLine(LINES[this.npc].voiced[n]);
                    this.voiceT = this.clock;
                }
            }
        }
        this.refresh();
        return r;
    }
    refresh() {
        const t = this.top();
        if (t === 'npc') this.renderNpc();
        else if (t === 'shrine') this.renderShrine();
        else if (t === 'beacons') this.renderBeacons();
        else if (t === 'satchel') this.renderSatchel();
        else if (t === 'depart') this.renderDepart();
    }
    bind(root, sel, fn) {
        for (const el of root.querySelectorAll(sel)) el.addEventListener('click', (e) => { this.audio.ui('click'); fn(el.dataset, e); });
    }

    // ------------------------------------------------------------------ items
    affixLines(it) {
        return Object.keys(it.affixes).map((a) => {
            const A = AFFIXES[a];
            const v = affixValue(it, a);
            const txt = A.label.replace('{v}', A.pct ? Math.round(v * 100) : (Math.round(v * 10) / 10));
            return `<span class="aff ${A.relic ? 'relic' : ''}">${esc(txt)}</span>`;
        }).join('');
    }
    baseLine(it) {
        const v = baseValue(it);
        return { blade: `${v} weapon damage`, focus: `${v} spell power`, cloak: `+${Math.round(v)} max health`, charm: `+${v} lantern radius` }[it.slot];
    }
    itemRow(G, it, acts = '', { sel = false, cmp = true } = {}) {
        const eq = G.meta.equip[it.slot];
        let delta = '';
        if (cmp && eq && eq !== it) {
            const d = itemScore(it) - itemScore(eq);
            delta = d > 0 ? ' <span class="cmp-up">▲ better</span>' : d < 0 ? ' <span class="cmp-down">▼</span>' : '';
        } else if (cmp && !eq) delta = ' <span class="cmp-up">▲ empty slot</span>';
        return `<div class="item ${sel ? 'sel' : ''}" data-id="${it.id}">
            <div class="ico-box rar-${it.rarity}">${icon(SLOT_ICON[it.slot], 2)}</div>
            <div class="txt"><div class="name rar-${it.rarity}">${esc(it.name)}${delta}</div>
            <div class="sub">${RARITY[it.rarity].name} ${SLOT_NAMES[it.slot].toLowerCase()} · ilvl ${it.ilvl} · ${this.baseLine(it)}</div>${this.affixLines(it)}</div>
            <div class="acts">${acts}</div></div>`;
    }

    // ------------------------------------------------------------------ Oakhaven
    showVillage(on) { $('village').hidden = !on; }
    village(G) {
        this.G = G;
        const M = G.meta;
        const purse = this.purseHTML(G);
        if (this.cache.vpurse !== purse) { $('v-purse').innerHTML = purse; this.cache.vpurse = purse; }
        const belt = M.belt.join(',') + '/' + G.st.belt;
        if (this.cache.vbelt !== belt) {
            this.cache.vbelt = belt;
            let bh = M.belt.map((k) => icon(POTIONS[k].icon, 1.5)).join('');
            for (let i = M.belt.length; i < G.st.belt; i++) bh += '<span class="empty"></span>';
            $('v-belt').innerHTML = bh;
            $('v-belt').setAttribute('aria-label', `Potion belt, ${M.belt.length} of ${G.st.belt}: ${M.belt.map((k) => POTIONS[k].name).join(', ') || 'empty'}. Opens Fennick's apothecary.`);
        }
        const bt = `Beacons ${M.beacons}/5`;
        if (this.cache.vb !== bt) { $('v-beacons').textContent = bt; this.cache.vb = bt; }
        const pts = M.points;
        $('v-points').hidden = !pts; $('v-points').textContent = pts;
        // keep the hotspots over the painting
        const key = `${this.view.cssW}x${this.view.cssH}${this.view.tall}`;
        if (this.cache.spots !== key) {
            this.cache.spots = key;
            for (const b of document.querySelectorAll('.spot')) {
                const [fx, fy] = (this.view.tall ? SPOTS_TALL : SPOTS)[b.dataset.spot];
                const p = this.view.villagePoint(fx, fy);
                const hw = b.offsetWidth / 2 || 70;
                b.style.left = Math.max(hw + 6, Math.min(this.view.cssW - hw - 6, p.x)) + 'px';
                b.style.top = Math.max(96, Math.min(this.view.cssH - 96, p.y)) + 'px';
            }
        }
        const next = BEACONS[M.beacons];
        const ready = next && canAfford(G, price(G, next.cost));
        document.querySelector('.spot[data-spot=beacons]').classList.toggle('new', !!ready);
        // who has news: a new quest (!) or one to hand in (✔)
        const q = M.intro && currentQuest(G);
        const mark = q ? `${q.who}|${M.quest.ready ? 'ready' : M.quest.seen ? '' : 'new'}` : '';
        if (this.cache.mark !== mark) {
            this.cache.mark = mark;
            for (const b of document.querySelectorAll('.spot')) {
                const on = q && b.dataset.spot === q.who;
                b.classList.toggle('q-new', !!on && !M.quest.seen && !M.quest.ready);
                b.classList.toggle('q-ready', !!on && M.quest.ready);
            }
        }
        this.questCard(G, 'village');
    }
    

    openNpc(G, who, tab) {
        this.G = G;
        this.npc = who;
        const C = CAST[who];
        this.portrait.set(who, C.bg);
        $('npc-name').textContent = C.name;
        $('npc-role').textContent = C.role;
        this.npcTab = tab || { fennick: 'brews', brun: 'upgrade', pip: 'expedition' }[who];
        const q = currentQuest(G);
        if (q && q.who === who && (!G.meta.quest.seen || G.meta.quest.ready)) {
            this.greeted[who] = true;
            this.setLine(G.meta.quest.ready ? READY_LINE[who] : q.offer);
            if (G.meta.quest.ready) { this.audio.say(who, 0); this.voiceT = this.clock; }
            this.act({ type: 'questSeen' });
        } else if (!this.greeted[who]) {
            this.greeted[who] = true;
            this.setLine(LINES[who].voiced[0]);
            this.audio.say(who, 0);
            this.voiceT = this.clock;
        } else {
            const L = LINES[who].tips;
            this.setLine(L[G.meta.talk[who] % L.length]);
        }
        this.audio.ui('open');
        this.renderNpc();
        this.openScreen('npc');
        $('nq-claim')?.focus({ preventScroll: true });
    }
    setLine(text, el = $('npc-line')) {
        el.textContent = '';
        this.typing = { el, text: `“${text}”`, i: 0 };
    }

    // ------------------------------------------------------------------ the opening talk
    openIntro(G) {
        this.G = G;
        this.introI = 0;
        this.renderIntro();
        this.openScreen('intro');
        $('intro-next').focus({ preventScroll: true });
    }
    renderIntro() {
        const L = INTRO[this.introI];
        const C = L.who && CAST[L.who];
        $('intro').classList.toggle('narrator', !C);
        $('intro-portrait').hidden = !C;
        if (C) this.introP.set(L.who, C.bg);
        $('intro-name').textContent = C ? C.name : '';
        const el = $('intro-line');
        if (C) this.setLine(L.text, el);
        else { el.textContent = ''; this.typing = { el, text: L.text, i: 0 }; }
        $('intro-step').textContent = `${this.introI + 1} / ${INTRO.length}`;
        $('intro-next').textContent = this.introI === INTRO.length - 1 ? 'Let\'s go! ▸' : 'Next ▸';
        if (L.clip) this.audio.sayClip(L.clip);
    }
    nextIntro() {
        const ty = this.typing;
        // the first press finishes the line being typed; the next one moves on
        if (ty && ty.el === $('intro-line') && ty.i < ty.text.length) { ty.i = ty.text.length; ty.el.textContent = ty.text; return; }
        if (this.introI < INTRO.length - 1) { this.introI++; this.renderIntro(); return; }
        this.closeScreen('intro');
    }
    finishIntro() {
        this.act({ type: 'intro' });
        this.act({ type: 'questSeen' });
        this.audio.stopVoice();
        const q = currentQuest(this.G);
        if (q) this.toast(`New quest: <b>${esc(q.name)}</b>. ${esc(q.task)}.`, 4200);
        this.cache.quest = null;
    }

    // ------------------------------------------------------------------ quests
    questText(G) {
        const q = currentQuest(G), Q = G.meta.quest;
        if (!q) return null;
        const prog = q.goal > 1 ? ` (${Q.n}/${q.goal})` : '';
        let hint = q.task + prog;
        if (Q.ready) hint = `Done! Return to ${PLACE[q.who]} for your reward.`;
        else if (q.id === 'skill' && !G.meta.points) hint = 'Reach the next level in the Deepwood, then learn a skill in your satchel.';
        return { q, ready: Q.ready, hint };
    }
    /** The quest card: under ← Games in Oakhaven, under the potion belt in the Deepwood. */
    questCard(G, where) {
        const t = this.questText(G);
        const key = t ? `${where}|${G.st.belt}|${G.meta.belt.length}|${t.q.id}|${t.hint}|${t.ready}|${this.view.cssW}x${this.view.cssH}` : 'none';
        if (this.cache.quest === key) return;
        this.cache.quest = key;
        const el = $('quest');
        el.hidden = !t || !G.meta.intro;
        if (!t) return;
        el.classList.toggle('ready', t.ready);
        el.classList.toggle('in-dungeon', where === 'dungeon');
        el.innerHTML = `<span class="q-who" style="--c:${CAST[t.q.who].bg}">${t.ready ? '✔' : '!'}</span><span class="q-txt"><span class="q-name">${esc(t.q.name)} <span class="dim">· ${SHORT[t.q.who]}</span></span><span class="q-hint">${esc(t.hint)}</span></span>`;
        el.disabled = where !== 'village';
        if (where === 'dungeon') {
            const kit = $('hud-kit').getBoundingClientRect();
            el.style.top = Math.round(kit.bottom + 8) + 'px';
        } else {
            // on a narrow screen Oakhaven's top bar wraps to a second row (purse, belt, beacons): go under it
            const top = $('v-top').getBoundingClientRect();
            el.style.top = top.height > 56 ? Math.round(top.bottom + 8) + 'px' : '';
        }
    }
    hideQuest() { $('quest').hidden = true; this.cache.quest = null; }
    /** The quest panel on the giver's sheet: the task, or the hand-in. */
    renderNpcQuest() {
        const G = this.G, who = this.npc, box = $('npc-quest');
        const t = this.questText(G);
        if (!t || t.q.who !== who) { box.innerHTML = ''; box.hidden = true; return; }
        box.hidden = false;
        const q = t.q;
        const reward = Object.entries(q.reward).map(([k, n]) => `<span>${icon(MAT_ICON[k], 1.5)}${n}</span>`).join('');
        box.innerHTML = `<div class="npc-quest ${t.ready ? 'ready' : ''}">
            <div class="nq-txt"><div class="nq-name">${t.ready ? '✔ ' : ''}${esc(q.name)}</div>
            <div>${esc(t.ready ? 'Done! ' + q.task + '.' : t.hint)}</div>
            ${t.ready ? '' : `<div class="dim">${esc(q.how)}</div>`}</div>
            <div class="nq-acts"><span class="cost">${reward}</span>${t.ready ? '<button class="btn primary" id="nq-claim">Hand in</button>' : ''}</div></div>`;
        const b = $('nq-claim');
        if (b) b.addEventListener('click', () => {
            this.audio.ui('click');
            const r = this.act({ type: 'quest', who });
            if (!r?.ok) { this.toast(esc(r?.msg || '')); return; }
            this.portrait.joy();
            this.setLine(q.thanks);
            this.audio.say(who, 2);
            this.voiceT = this.clock;
            // the next quest may be this villager's too: offer it straight after
            const n = currentQuest(G);
            if (n && n.who === who) { this.pendingOffer = { who, text: n.offer, at: this.clock + Math.max(3, q.thanks.length / 40) }; this.act({ type: 'questSeen' }); }
            this.refresh();
        });
    }
    renderNpc() {
        const G = this.G, M = G.meta, who = this.npc;
        if (!who) return;
        const tabs = {
            fennick: [['brews', 'Brews'], ['stall', 'Improve stall']],
            brun: [['upgrade', 'Upgrade'], ['salvage', 'Salvage'], ...(M.stalls.smithy >= 2 ? [['reforge', 'Reforge']] : []), ['stall', 'Improve forge']],
            pip: [['expedition', 'Expedition'], ['stall', 'Improve tent'], ['journal', 'Journal']],
        }[who];
        $('npc-tabs').innerHTML = tabs.map(([k, n]) => `<button class="tab ${this.npcTab === k ? 'on' : ''}" data-k="${k}">${n}</button>`).join('');
        this.bind($('npc-tabs'), '[data-k]', (d) => { this.npcTab = d.k; this.renderNpc(); });
        this.renderNpcQuest();
        const body = $('npc-body');
        let h = '';
        const stallName = { fennick: 'apothecary', brun: 'smithy', pip: 'cartographer' }[who];
        if (this.npcTab === 'stall') {
            const S = STALLS[stallName], l = M.stalls[stallName];
            h += `<p class="dim">${esc(S.name)}, level ${l} of ${S.max}.</p>`;
            S.perks.forEach((perk, i) => {
                const done = i <= l;
                h += `<div class="item"><div class="ico-box">${done ? '✔' : i}</div><div class="txt"><div class="name ${done ? 'good' : ''}">Level ${i}</div><div class="sub">${esc(perk)}</div></div>
                    <div class="acts">${i === l + 1 ? `${this.costHTML(G, S.cost(l))}<button class="btn" data-a="stall">Improve</button>` : ''}</div></div>`;
            });
            body.innerHTML = h;
            this.bind(body, '[data-a=stall]', () => this.run({ type: 'stall', stall: stallName }));
        } else if (this.npcTab === 'brews') {
            const full = M.belt.length >= G.st.belt;
            h += `<h3>Your potion belt ${M.belt.length}/${G.st.belt}</h3>`;
            h += this.beltHTML(G, true);
            h += `<p class="dim">${full ? '<b>Your belt is full.</b> Give a potion back to make room for another. ' : ''}Fennick takes a potion back for half its gold. In the Deepwood, R (or the potion button) drinks whichever one suits the moment best.</p>`;
            h += '<h3>Brews</h3>';
            for (const [k, P] of Object.entries(POTIONS)) {
                const locked = (P.stall || 0) > M.stalls.apothecary;
                h += `<div class="item"><div class="ico-box">${icon(P.icon, 2)}</div><div class="txt"><div class="name">${esc(P.name)}</div><div class="sub">${locked ? `Fennick needs her stall at level ${P.stall}.` : esc(P.desc)}</div></div>
                    <div class="acts">${locked ? '' : `${this.costHTML(G, P.cost)}<button class="btn" data-k="${k}">Buy</button>`}</div></div>`;
            }
            body.innerHTML = h;
            this.bind(body, 'button[data-k]', (d) => this.run({ type: 'buyPotion', kind: d.k }));
            this.bindBelt(body);
        } else if (this.npcTab === 'upgrade') {
            const cap = maxUpgrade(M.stalls.smithy);
            h += `<p class="dim">Brun can work gear up to +${cap}. Each step adds 12% to everything it does.</p>`;
            const items = [...SLOTS.map((s) => M.equip[s]).filter(Boolean), ...M.bag];
            for (const it of items) {
                const worn = M.equip[it.slot] === it;
                const acts = it.up >= cap ? '<span class="dim">finest</span>' : `${this.costHTML(G, upgradeCost(it))}<button class="btn" data-id="${it.id}">+${it.up + 1}</button>`;
                h += this.itemRow(G, it, (worn ? '<span class="good">worn</span> ' : '') + acts, { cmp: false });
            }
            body.innerHTML = h;
            this.bind(body, 'button[data-id]', (d) => this.run({ type: 'upgrade', id: +d.id }));
        } else if (this.npcTab === 'salvage') {
            h += `<p class="dim">Break down what you don't need into gold and materials. Bag ${M.bag.length}/${BAG_MAX}.</p>`;
            if (M.bag.some((it) => it.rarity === 'common')) h += '<button class="btn" id="salv-all">Salvage spare commons</button>';
            if (!M.bag.length) h += '<p>Your bag is empty.</p>';
            for (const it of M.bag) {
                const v = salvageValue(it, M.stalls.smithy);
                const out = Object.entries(v).filter(([, n]) => n).map(([k, n]) => `<span>${icon(MAT_ICON[k], 1.5)}${n}</span>`).join('');
                h += this.itemRow(G, it, `<span class="cost">${out}</span><button class="btn" data-id="${it.id}">Salvage</button>`);
            }
            body.innerHTML = h;
            this.bind(body, 'button[data-id]', (d) => this.run({ type: 'salvage', id: +d.id }));
            this.bind(body, '#salv-all', () => this.run({ type: 'salvageCommons' }));
        } else if (this.npcTab === 'reforge') {
            h += '<p class="dim">Re-roll an item\'s enchantments. A Relic keeps its relic power.</p>';
            const items = [...SLOTS.map((s) => M.equip[s]).filter(Boolean), ...M.bag].filter((it) => Object.keys(it.affixes).length);
            for (const it of items) h += this.itemRow(G, it, `${this.costHTML(G, { gold: 40 + 10 * it.ilvl, amber: 1 })}<button class="btn" data-id="${it.id}">Reforge</button>`, { cmp: false });
            if (!items.length) h += '<p>Nothing enchanted to reforge yet.</p>';
            body.innerHTML = h;
            this.bind(body, 'button[data-id]', (d) => this.run({ type: 'reforge', id: +d.id }));
        } else if (this.npcTab === 'expedition') {
            const floors = offerFloors(startFloors(G));
            h += `<p class="dim">${M.stalls.cartographer >= 1 ? 'Pick where to begin. Each depth\'s second floor ends with its guardian.' : 'Improve Pip\'s tent and Pip can send you straight to any depth you have reached.'} Clear a checkpoint (every ${CHECKPOINT_EVERY}th floor: every foe, chest and lantern post) to start on the floor below it.</p>`;
            for (const f of floors) {
                const d = floorDepth(f), D = depthInfo(d), deep = isMistdeep(d), why = startWhy(G, f);
                h += `<div class="item ${deep ? 'deep' : ''}"><div class="ico-box">${icon(deep ? 'i_star' : 'i_map', 2)}</div><div class="txt"><div class="name">${esc(startLabel(f))}</div><div class="sub">${esc(why)} · Guardian: ${esc(BOSSES[D.boss].name)}${M.bossBeat[d] ? ' · <span class="good">beaten</span>' : ''}${deep ? ` · ${OMENS_LINE(d)}` : ''}</div></div>
                    <div class="acts"><button class="btn primary" data-f="${f}">Set out</button></div></div>`;
            }
            body.innerHTML = h;
            this.bind(body, 'button[data-f]', (d) => { this.closeAll(); this.start(1, +d.f); });
        } else if (this.npcTab === 'journal') {
            const hearts = M.hearts.map((x, i) => (x ? ['Mossback', 'Gearmother', 'Hollow'][i] : null)).filter(Boolean);
            h += `<div class="stats">
                <div>Expeditions</div><div>${M.runs}</div>
                <div>Times carried home</div><div>${M.deaths}</div>
                <div>Deepest floor</div><div>${M.deepest ? esc(floorName(M.deepest)) : '—'}</div>
                <div>Foes felled</div><div>${M.kills}</div>
                <div>Lantern Hearts</div><div>${hearts.length ? hearts.join(', ') : 'none yet'}</div>
                <div>Beacons lit</div><div>${M.beacons}/5</div>${M.ended || M.champs ? `
                <div>Deepest Mistdeep</div><div>${Math.floor(M.deepest / 2) + 1 >= MISTDEEP ? Math.floor(M.deepest / 2) + 1 : '—'}</div>
                <div>Champions felled</div><div>${M.champs}</div>
                <div>Bounties done</div><div>${Math.max(0, M.quest.i - QUESTS.length)}</div>
                <div>Constellation ranks</div><div>${Object.values(M.stars).reduce((a, b) => a + b, 0)}</div>` : ''}</div>`;
            if (M.last) h += `<p class="dim">Last time: ${M.last.died ? 'carried home from' : 'came home from'} ${esc(M.last.name)}.</p>`;
            body.innerHTML = h;
        }
        $('npc-purse').innerHTML = this.purseHTML(G);
    }

    openShrine(G) { this.G = G; this.audio.ui('open'); this.renderShrine(); this.openScreen('shrine'); }
    renderShrine() {
        const G = this.G, M = G.meta;
        let h = '';
        for (const [k, B] of Object.entries(BLESSINGS)) {
            const l = M.blessings[k] || 0;
            const pips = '●'.repeat(l) + '○'.repeat(B.max - l);
            h += `<div class="item"><div class="ico-box">${icon('i_amber', 2)}</div><div class="txt"><div class="name">${esc(B.name)} <span class="dim">${pips}</span></div><div class="sub">${esc(B.desc)} per blessing</div></div>
                <div class="acts">${l < B.max ? `${this.costHTML(G, B.cost(l))}<button class="btn" data-k="${k}">Bless</button>` : '<span class="good">complete</span>'}</div></div>`;
        }
        // the Starwell wakes once the mist has lifted: constellations with no top rank
        if (M.ended) {
            h += `<h3 class="starwell-h">${icon('i_star', 2)} The Starwell</h3><p class="dim">The mist sank into the Mistdeep, and left Starlight behind. Each constellation grows without end.</p>`;
            for (const [k, C] of Object.entries(CONSTELLATIONS)) {
                const l = M.stars[k] || 0;
                h += `<div class="item starwell"><div class="ico-box">${icon('i_star', 2.4)}</div><div class="txt"><div class="name">${esc(C.name)} <span class="dim">rank ${l}</span></div><div class="sub">${esc(C.desc)} per rank</div></div>
                    <div class="acts">${this.costHTML(G, constellationCost(l))}<button class="btn" data-star="${k}">Gaze</button></div></div>`;
            }
        } else {
            h += `<p class="dim starwell-locked">${icon('i_star', 1.5)} Something glimmers in the roots, under the mist. Light all five beacons to wake it.</p>`;
        }
        $('shrine-body').innerHTML = h;
        this.bind($('shrine-body'), 'button[data-k]', (d) => this.run({ type: 'bless', key: d.k }));
        this.bind($('shrine-body'), 'button[data-star]', (d) => this.run({ type: 'star', key: d.star }));
        $('shrine-purse').innerHTML = this.purseHTML(G);
    }

    openBeacons(G) { this.G = G; this.audio.ui('open'); this.renderBeacons(); this.openScreen('beacons'); }
    renderBeacons() {
        const G = this.G, M = G.meta;
        let h = '';
        BEACONS.forEach((B, i) => {
            const lit = i < M.beacons, next = i === M.beacons;
            h += `<div class="item ${next ? 'sel' : ''}"><div class="ico-box">${icon(lit ? 'post_lit' : 'post', 1.5)}</div>
                <div class="txt"><div class="name ${lit ? 'good' : ''}">${esc(B.name)}</div><div class="sub">${lit ? 'Burning bright. ' : ''}${esc(B.boon)}</div></div>
                <div class="acts">${next ? `${this.costHTML(G, B.cost)}<button class="btn primary" data-a="light">Light it</button>` : lit ? '✔' : '<span class="dim">later</span>'}</div></div>`;
        });
        $('beacons-body').innerHTML = h;
        this.bind($('beacons-body'), '[data-a=light]', () => this.run({ type: 'beacon' }));
        $('beacons-purse').innerHTML = this.purseHTML(G);
    }

    /** Ask before the stairs or a waystone takes Wick off this floor. onYes leaves. */
    openLeave(G, what, onYes) {
        this.G = G;
        const R = G.run;
        if (!R) return;
        const home = what === 'home';
        const carried = Object.entries(R.carried).filter(([, n]) => n > 0).map(([k, n]) => `<span>${icon(MAT_ICON[k], 1.5)}${n}</span>`).join('');
        const found = G.meta.bag.filter((it) => it.fresh).length;
        const closed = R.map.chests.filter((c) => !c.open && R.seen[Math.floor(c.y) * R.map.w + Math.floor(c.x)] === 1).length;
        $('leave-title').textContent = home ? 'Go home to Oakhaven?' : 'Take the stairs down?';
        let h = home
            ? `<p>The waystone carries Wick home with everything you found this trip. This run ends, and the next trip into the Deepwood starts fresh.</p>`
            : `<p>On to <b>${esc(floorName(R.floor + 1))}</b>. There is no way back up to this floor.</p>`;
        if (carried || found) h += `<p class="purse leave-carry">${home ? 'Bringing home:' : 'Carrying:'} ${carried}${found ? `<span>${icon('i_blade', 1.5)}${found} new item${found > 1 ? 's' : ''}</span>` : ''}</p>`;
        if (closed) h += `<p class="dim">${closed} chest${closed > 1 ? 's' : ''} you've seen on this floor ${closed > 1 ? 'are' : 'is'} still closed.</p>`;
        $('leave-text').innerHTML = h;
        $('leave-yes').textContent = home ? 'Go home' : 'Go down';
        $('leave-yes').onclick = () => { this.audio.ui('click'); this.closeScreen('leave'); onYes(); };
        this.audio.ui('open');
        this.openScreen('leave');
    }

    /** New Game with a game already saved: say whose lantern goes out. g may be null (an unreadable save). */
    openOverwrite(g, onYes) {
        const M = g?.meta;
        $('over-text').innerHTML = (M ? `<p>Your saved game is at <b>level ${M.level}</b>, with <b>${M.beacons} of 5</b> beacons lit after ${M.runs} expedition${M.runs === 1 ? '' : 's'}.</p>` : '')
            + '<p>There is one place for a saved game on this device. Starting again writes over it, and it can\'t be brought back.</p>';
        $('over-yes').onclick = () => { this.audio.ui('click'); this.closeScreen('overwrite'); onYes(); };
        this.audio.ui('open');
        this.openScreen('overwrite');
    }

    openDepart(G) {
        this.G = G;
        if (startFloors(G).length <= 1) { this.start(1); return; }
        this.renderDepart();
        this.openScreen('depart');
    }
    renderDepart() {
        const G = this.G;
        let h = '';
        const all = startFloors(G), floors = offerFloors(all), deepest = all[all.length - 1];
        for (const f of floors) {
            const why = startWhy(G, f);
            h += `<button class="btn ${f === deepest ? 'primary' : ''}" data-f="${f}"><span>${esc(startLabel(f))}</span><small class="dim">${esc(why)}</small></button>`;
        }
        $('depart-body').innerHTML = h;
        this.bind($('depart-body'), 'button[data-f]', (d) => { this.closeAll(); this.start(1, +d.f); });
    }

    // ------------------------------------------------------------------ the satchel
    openSatchel(G, tab) {
        this.G = G;
        if (tab) this.bagTab = tab;
        this.bagSel = null;
        this.audio.ui('open');
        this.renderSatchel();
        this.openScreen('satchel');
    }
    renderSatchel() {
        const G = this.G, M = G.meta;
        for (const t of document.querySelectorAll('#bag-tabs .tab')) t.classList.toggle('on', t.dataset.tab === this.bagTab);
        $('bag-points').hidden = !M.points; $('bag-points').textContent = M.points;
        const body = $('bag-body');
        let h = '';
        if (this.bagTab === 'gear') {
            h += '<div class="gear-slots">';
            for (const s of SLOTS) {
                const it = M.equip[s];
                h += `<button class="slot" data-slot="${s}"><span class="lbl">${SLOT_NAMES[s]}</span>${it ? `${icon(SLOT_ICON[s], 2)}<span class="rar-${it.rarity}">${esc(it.name)}</span>` : '<span class="dim">empty</span>'}</button>`;
            }
            h += '</div>';
            const sel = this.bagSel && (M.bag.find((i) => i.id === this.bagSel) || SLOTS.map((s) => M.equip[s]).find((i) => i && i.id === this.bagSel));
            if (sel) {
                const worn = M.equip[sel.slot] === sel;
                const acts = worn ? (sel.slot === 'cloak' || sel.slot === 'charm' ? '<button class="btn" data-a="unequip">Take off</button>' : '') : '<button class="btn primary" data-a="equip">Equip</button>';
                h += `<div class="detail">${this.itemRow(G, sel, acts)}</div>`;
            }
            h += `<h3>Bag ${M.bag.length}/${BAG_MAX}</h3>`;
            if (!M.bag.length) h += '<p class="dim">Nothing in your bag. Chests and fallen foes drop gear.</p>';
            h += '<div class="list">';
            for (const it of M.bag) h += this.itemRow(G, it, `<button class="btn" data-eq="${it.id}">Equip</button>`, { sel: it.id === this.bagSel });
            h += '</div>';
            body.innerHTML = h;
            this.bind(body, '.slot', (d) => { const it = M.equip[d.slot]; this.bagSel = it ? it.id : null; this.renderSatchel(); });
            this.bind(body, '.list .item .txt', (d, e) => { this.bagSel = +e.currentTarget.closest('.item').dataset.id; this.renderSatchel(); });
            this.bind(body, 'button[data-eq]', (d) => { this.run({ type: 'equip', id: +d.eq }, { joy: false }); });
            this.bind(body, '[data-a=equip]', () => { this.run({ type: 'equip', id: sel.id }, { joy: false }); });
            this.bind(body, '[data-a=unequip]', () => { this.run({ type: 'unequip', slot: sel.slot }, { joy: false }); this.bagSel = null; this.renderSatchel(); });
        } else if (this.bagTab === 'potions') {
            const home = G.scene === 'village';
            h += `<h3>Potion belt ${M.belt.length}/${G.st.belt}</h3>`;
            h += this.beltHTML(G, home);
            h += `<p class="dim">${home ? 'Give a potion back for half its gold, or buy more at Fennick\'s apothecary.' : 'R (or the potion button) drinks whichever one suits the moment best. Fennick sells more in Oakhaven.'}
                The belt grows with Fennick's stall, the Hearth Beacon and the Alchemist skill.</p>`;
            body.innerHTML = h;
            this.bindBelt(body);
        } else if (this.bagTab === 'skills') {
            h += `<p class="dim">${M.points ? `<b>${M.points}</b> skill point${M.points > 1 ? 's' : ''} to spend.` : 'Level up in the Deepwood to earn skill points.'} Tap a skill to read it.</p><div class="tree">`;
            for (const [pk, P] of Object.entries(PATHS)) {
                const keys = Object.keys(SKILLS).filter((k) => SKILLS[k].path === pk);
                const node = (k) => {
                    const S = SKILLS[k], st = skillState(G, k);
                    return `<button class="node ${st.rank ? 'has' : ''} ${st.can ? 'can' : ''} ${this.skillSel === k ? 'sel' : ''}" data-k="${k}">${esc(S.name)}<span class="rk">${st.rank}/${st.max}</span></button>`;
                };
                const t = (n) => keys.filter((k) => SKILLS[k].tier === n);
                const [a3, b3] = t(3), [a4, b4] = t(4);
                h += `<div class="path" style="--pc:${P.color}"><h4>${esc(P.name)}</h4>${node(t(1)[0])}${node(t(2)[0])}<div class="branch">${node(a3)}${node(b3)}</div><div class="branch">${node(a4)}${node(b4)}</div></div>`;
            }
            h += '</div>';
            if (this.skillSel) {
                const S = SKILLS[this.skillSel], st = skillState(G, this.skillSel);
                const need = S.needs && !st.unlocked ? `<span class="bad">Needs ${esc(SKILLS[S.needs].name)}.</span> ` : '';
                h += `<div class="detail"><div class="name" style="color:${PATHS[S.path].color}">${esc(S.name)} <span class="dim">(${st.rank}/${st.max})</span></div><p>${esc(S.desc)}</p>${need}
                    ${st.rank < st.max ? `<button class="btn primary" data-a="learn" ${st.can ? '' : 'disabled'}>Learn (1 point)</button>` : '<span class="good">Mastered</span>'}</div>`;
            }
            body.innerHTML = h;
            this.bind(body, '.node', (d) => { this.skillSel = d.k; this.renderSatchel(); });
            this.bind(body, '[data-a=learn]', () => { this.run({ type: 'learn', key: this.skillSel }, { joy: false }); });
        } else {
            const S = G.st;
            const pct = (v) => Math.round(v * 100) + '%';
            const need = XP.toNext(M.level);
            h += `<div class="stats">
                <div>Level</div><div>${M.level}</div>
                <div>Experience</div><div>${M.xp} / ${need}</div>
                <div>Health</div><div>${Math.round(S.maxHp)}</div>
                <div>Mana</div><div>${Math.round(S.maxMana)} (+${Math.round(S.manaRegen * 10) / 10}/s)</div>
                <div>Weapon damage</div><div>${Math.round(S.wdmg * S.dmgMul * 10) / 10}</div>
                <div>Spell power</div><div>${Math.round(S.sdmg * S.spellMul * 10) / 10}</div>
                <div>Spells</div><div>${S.elements.map((e) => EL_NAME[e]).join(', ')}</div>
                <div>Critical chance</div><div>${pct(Math.min(0.6, S.crit))}</div>
                <div>Damage reduction</div><div>${pct(Math.min(0.6, S.armor))}</div>
                <div>Lifesteal</div><div>${pct(S.steal)}</div>
                <div>Move speed</div><div>${pct(S.speedMul)}</div>
                <div>Lantern radius</div><div>${Math.round(S.light * 10) / 10}</div>
                <div>Gold found</div><div>${pct(S.goldMul)}</div>
                <div>Potion belt</div><div>${S.belt}</div></div>`;
            body.innerHTML = h;
        }
    }

    // ------------------------------------------------------------------ the HUD
    showHud(on) { $('hud').hidden = !on; this.setTouch(this.touchOn, on); }
    setTouch(on, playing = !$('hud').hidden) {
        this.touchOn = on;
        document.body.classList.toggle('touch-deck', !!(on && playing));
        this.view.deck = !!on;
        $('touch').hidden = !(on && playing);
    }
    set(id, key, val, fn) {
        if (this.cache[key] === val) return;
        this.cache[key] = val;
        fn($(id), val);
    }
    hud(G) {
        this.G = G;
        const p = G.p, S = G.st, M = G.meta, R = G.run;
        if (!p || !R) return;
        const hp = Math.max(0, p.hp) / S.maxHp;
        this.set('hud-stats', 'hp', Math.round(hp * 200), (el) => { el.querySelector('.hp i').style.transform = `scaleX(${hp})`; });
        this.set('hp-text', 'hpt', `${Math.ceil(Math.max(0, p.hp))}/${Math.round(S.maxHp)}`, (el, v) => { el.textContent = v; });
        const mp = p.mana / S.maxMana;
        this.set('hud-stats', 'mp', Math.round(mp * 100), () => { document.querySelector('#hud-stats .mp i').style.transform = `scaleX(${mp})`; });
        const xp = M.xp / XP.toNext(M.level);
        this.set('hud-stats', 'xp', Math.round(xp * 100), () => { document.querySelector('#hud-stats .xp i').style.transform = `scaleX(${Math.min(1, xp)})`; });
        // a phone has room for a short name only: "Mistdeep 11-1" for "Mistdeep 11: Rootdeep Caverns, floor 1"
        // and "Mossy Ruins 1" for "Mossy Ruins, floor 1"
        const narrow = this.view.cssW < 560;
        const fname = !narrow ? floorName(R.floor) : isMistdeep(R.depth) ? `Mistdeep ${R.depth}-${R.floor % 2 + 1}` : floorName(R.floor).replace(/, floor /i, ' ');
        this.set('hud-floor', 'floor', `${fname} · Lv ${M.level}`, (el, v) => { el.textContent = v; el.title = floorName(R.floor); });
        const c = R.carried;
        const carry = `${c.gold}|${c.moss}|${c.cogs}|${c.dust}|${c.amber}|${c.star}`;
        this.set('hud-carry', 'carry', carry, (el) => {
            el.innerHTML = `<span>${icon('i_gold', 1.5)}${c.gold}</span>` + ['moss', 'cogs', 'dust', 'amber', 'star'].filter((k) => c[k]).map((k) => `<span>${icon(MAT_ICON[k], 1.5)}${c[k]}</span>`).join('');
        });
        // the floor's omens, under the purse (the Mistdeep only)
        // on a checkpoint floor: what is left before it counts as cleared
        let cp = '';
        if (isCheckpoint(R.floor)) {
            const l = clearLeft(R);
            const left = [[l.foes, 'foe', 'foes'], [l.chests, 'chest', 'chests'], [l.posts, 'post', 'posts']].filter(([n]) => n).map(([n, a, b]) => `${n} ${n === 1 ? a : b}`);
            cp = R.clearDone ? '⚑ Checkpoint cleared' : `⚑ Checkpoint: ${left.join(', ')} left`;
        }
        this.set('hud-omens', 'omens', (R.omens || []).join(',') + '|' + cp, (el) => {
            el.hidden = !R.omens?.length && !cp;
            el.innerHTML = (cp ? `<span class="omen checkpoint ${R.clearDone ? 'done' : ''}" title="Clear every foe, chest and lantern post on this floor to start on the floor below it next time.">${esc(cp)}</span>` : '')
                + (R.omens || []).map((k) => `<span class="omen ${OMENS[k].good ? 'good' : ''}" title="${esc(OMENS[k].desc)}">${esc(OMENS[k].name)}</span>`).join('');
        });
        const belt = M.belt.join(',') + '/' + S.belt;
        this.set('hud-belt', 'belt', belt, (el) => {
            // each potion is a button: a click drinks that one (R drinks whichever suits the moment)
            let h = M.belt.map((k, i) => `<button class="hud-pot" data-i="${i}" title="${esc(POTIONS[k].name)}: ${esc(POTIONS[k].desc)} Click to drink, or press R." aria-label="Drink ${esc(POTIONS[k].name)}">${icon(POTIONS[k].icon, 2)}</button>`).join('');
            for (let i = M.belt.length; i < S.belt; i++) h += '<span class="empty"></span>';
            if (M.belt.length) h += '<span class="key-hint" aria-hidden="true">R</span>';
            el.innerHTML = h;
        });
        // the first time health runs low with a potion to hand, say how to drink it
        if (!this.potHint && M.belt.length && p.hp > 0 && p.hp < S.maxHp * 0.35) {
            this.potHint = true;
            this.toast(this.touchOn ? 'Low on health! Tap the potion button (or a potion at the top left) to drink.' : 'Low on health! Press <b>R</b> or click a potion at the top left to drink.', 4000);
        }
        const el = `${S.elements.join(',')}:${p.el % S.elements.length}`;
        this.set('hud-el', 'el', el, (box) => {
            $('t-swap').hidden = S.elements.length < 2;
            box.innerHTML = S.elements.map((e, i) => `<span class="${i === p.el % S.elements.length ? 'on' : ''}" style="background:${EL_COLOR[e]};color:${EL_COLOR[e]}" title="${EL_NAME[e]}"></span>`).join('');
        });
        this.questCard(G, 'dungeon');
        // the boss
        const boss = R.foes.find((f) => f.boss && f.hp > 0 && f.st !== 'sleep');
        $('boss-bar').hidden = !boss;
        this.placeHud(!!boss);
        if (boss) {
            const B = BOSSES[boss.kind];
            this.set('boss-name', 'bossn', B.name, (e, v) => {
                e.textContent = v;
                const bar = document.querySelector('#boss-bar .bar');
                bar.querySelectorAll('.pip').forEach((x) => x.remove());
                for (const ph of B.phases.slice(1)) { const d = document.createElement('div'); d.className = 'pip'; d.style.left = ph * 100 + '%'; bar.appendChild(d); }
            });
            this.set('boss-bar', 'bosshp', Math.round(boss.hp / boss.maxHp * 400), () => { document.querySelector('#boss-bar .bar i').style.transform = `scaleX(${boss.hp / boss.maxHp})`; });
        } else this.cache.bossn = null;
        // what F would do here
        const u = nearestUsable(G);
        const what = u ? { chest: u.o.kind === 'relic' ? 'Open the relic chest' : 'Open the chest', post: 'Light the lantern post', stairs: 'Take the stairs down', home: 'Return to Oakhaven' }[u.what] : '';
        this.set('prompt', 'prompt', what + (this.touchOn ? 't' : 'k'), (e) => {
            e.hidden = !what;
            e.innerHTML = what ? `${this.touchOn ? '<kbd>✋</kbd>' : '<kbd>F</kbd>'}${what}` : '';
            $('t-use').classList.toggle('hot', !!what);
        });
    }

    /** The small map hangs under the buttons, however far the omens push them down; on a phone held upright a
     *  guardian's health bar goes below the whole HUD, where the quest card was. */
    placeHud(boss) {
        const key = [this.view.cssW, this.view.cssH, boss, this.cache.omens, this.cache.belt, this.cache.carry].join();
        if (this.cache.place === key) return;
        this.cache.place = key;
        const right = $('hud-right').getBoundingClientRect().bottom, kit = $('hud-kit').getBoundingClientRect().bottom;
        this.view.miniTop = right + 10;
        const upright = this.view.cssW < 700 && this.view.cssH > this.view.cssW;
        $('boss-bar').style.top = upright ? Math.round(Math.max(right, kit) + 8) + 'px' : '';
        $('hud').classList.toggle('upright', upright);
        document.body.classList.toggle('boss-up', boss && upright);
    }

    // ------------------------------------------------------------------ results and the ending
    showResult(G) {
        const L = G.meta.last;
        if (!L) return;
        $('result-title').textContent = L.died ? 'The fireflies carried you home' : 'Home to Oakhaven';
        const rows = [];
        rows.push(['Reached', esc(L.name)]);
        rows.push(['Foes felled', L.kills]);
        const kept = Object.entries(L.kept).filter(([, n]) => n).map(([k, n]) => `${icon(MAT_ICON[k], 1.5)}${n}`).join(' ');
        rows.push([L.died ? 'Kept' : 'Brought home', kept || '—']);
        if (L.died) {
            const lost = Object.entries(L.lost).filter(([, n]) => n).map(([k, n]) => `${icon(MAT_ICON[k], 1.5)}${n}`).join(' ');
            if (lost) rows.push(['Lost in the dark', `<span class="bad">${lost}</span>`]);
        }
        rows.push(['Gear found', L.items + (L.lostItems.length ? ` <span class="bad">(${L.lostItems.length} lost)</span>` : '')]);
        let h = `<div class="result-grid">${rows.map(([a, b]) => `<div class="dim">${a}</div><div>${b}</div>`).join('')}</div>`;
        if (L.died) h += '<p class="dim">Half of what you carried and some of the gear you found stayed in the Deepwood. A waystone brings everything home.</p>';
        if (G.meta.points) h += `<p>You have <b>${G.meta.points}</b> skill point${G.meta.points > 1 ? 's' : ''} to spend. Open your satchel.</p>`;
        $('result-body').innerHTML = h;
        this.openScreen('result');
    }
    showEnding(G) {
        const M = G.meta;
        $('ending-stats').textContent = `${M.runs} expeditions · ${M.kills} foes felled · carried home ${M.deaths} time${M.deaths === 1 ? '' : 's'} · level ${M.level}`;
        this.openScreen('ending');
    }

    // ------------------------------------------------------------------ the game's events
    onEvents(G, events) {
        this.G = G;
        for (const e of events) {
            switch (e.type) {
                case 'floor': {
                    const omens = (e.omens || []).map((k) => OMENS[k].name).join(' · ');
                    this.banner(e.name, e.boss ? `${BOSSES[depthInfo(e.depth).boss].name} waits on this floor${omens ? ` · ${omens}` : ''}` : omens ? `Omens: ${omens}` : e.floor % 2 === 0 ? `Depth ${e.depth}` : '');
                    if (e.checkpoint) setTimeout(() => this.toast(`<b>Checkpoint: floor ${e.floor + 1}.</b> Defeat every foe, open every chest and light every lantern post, and Pip can start you on the floor below next time.`, 5200), 1400);
                    if (e.deep && !this.mistSeen) { this.mistSeen = true; setTimeout(() => this.toast('<b>The Mistdeep.</b> Gold-ringed <b>champions</b> drop Starlight. Spend it at the Starwell by the Oak Shrine.', 5200), 1800); }
                    break;
                }
                case 'floorClear': this.banner('Checkpoint cleared!', e.first ? `Next time you can start on floor ${e.next + 1}` : 'Cleared again'); break;
                case 'kill': if (e.champ) this.toast(`${icon('i_star', 1.5)} <b>${esc(CHAMPIONS[e.champ].name)} champion</b> felled!`, 2200); break;
                case 'boss': if (e.phase === 0) this.banner(BOSSES[e.kind].name, 'Guardian of the depth'); else this.toast(`<b>${esc(BOSSES[e.kind].name)}</b> grows desperate!`); break;
                case 'bossDead': this.banner(`${BOSSES[e.kind].name} falls!`, e.heart ? 'A Lantern Heart! Take it home to the beacons.' : 'The stairs lead deeper.'); break;
                case 'levelup': this.toast(`<b>Level ${e.lvl}!</b> A skill point to spend in your satchel.`); break;
                case 'loot': {
                    // is it worth stopping for? the satchel's own measure, said at once
                    const it = G.meta.bag.find((i) => i.id === e.id), worn = G.meta.equip[e.slot];
                    const up = it && (!worn || itemScore(it) > itemScore(worn));
                    this.toast(`${icon(SLOT_ICON[e.slot] || 'i_key', 1)} <span class="rar-${e.rarity}">${esc(e.name)}</span>${up ? ` <span class="cmp-up">▲ ${worn ? 'better than yours' : 'empty slot'}</span>` : ''}`, up ? 3400 : 2600);
                    break;
                }
                case 'asleep':
                    if (this.clock - (this.sleepT ?? -99) > 6) { this.sleepT = this.clock; this.toast(`<b>${esc(BOSSES[e.kind].name)}</b> sleeps, and nothing wakes it from out here. Walk into the arena.`, 3600); }
                    break;
                case 'bagfull': this.toast('Your bag is full. Salvage at Brun\'s forge.'); break;
                case 'nopotion': this.toast('Your potion belt is empty.', 1600); break;
                case 'post': this.toast('Lantern post lit: health and mana restored.', 2200); break;
                case 'secondwind': this.toast('<b>Second Wind!</b>'); break;
                case 'fall': this.toast('You tumbled into the chasm. Charge the leap longer!', 2400); break;
                case 'seal': this.toast('The gates slam shut!', 1800); break;
                case 'beacon': this.banner(e.name, 'blazes up over Oakhaven'); break;
                case 'depart': this.greeted = {}; break;
                case 'questReady': this.toast(`✔ <b>${esc(e.name)}</b> done! Return to ${PLACE[e.who]}.`, 4000); break;
                case 'questDone': {
                    const n = currentQuest(G);
                    this.toast(`<b>${esc(e.name)}</b> complete! ${Object.entries(e.reward).map(([k, v]) => `${icon(MAT_ICON[k], 1.5)}${v}`).join(' ')}`, 3200);
                    if (n) setTimeout(() => this.toast(`New ${n.bounty ? 'bounty' : 'quest'} from ${SHORT[n.who]}: <b>${esc(n.name)}</b>`, 3600), 900);
                    break;
                }
            }
        }
    }

    /** Called every frame: the portrait, and typing out a villager's line. */
    update(dt) {
        this.clock += dt;
        if (this.top() === 'npc') this.portrait.draw(dt);
        if (this.top() === 'intro' && !$('intro-portrait').hidden) this.introP.draw(dt);
        const po = this.pendingOffer;
        if (po && this.clock >= po.at) { this.pendingOffer = null; if (this.top() === 'npc' && this.npc === po.who) this.setLine(po.text); }
        const ty = this.typing;
        if (ty && ty.i < ty.text.length) {
            ty.i = Math.min(ty.text.length, ty.i + Math.max(1, Math.round(dt * 70)));
            ty.el.textContent = ty.text.slice(0, ty.i);
        }
    }
}
