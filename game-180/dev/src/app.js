// Hearthbloom: the app. Screens, panels, input (keyboard, mouse, touch), saving, and the loop.
// Every change to the game goes through act(); the view, the sound and the panels answer its events.

const MEDIA = (() => { try { return JSON.parse(document.getElementById('media').textContent || '{}'); } catch { return {}; } })();
const VERSION = '1.2.0';
const SAVE_KEY = 'hearthbloom.v1';
const SET_KEY = 'hearthbloom.v1.settings';
const params = new URLSearchParams(location.search);
const DEBUG = params.get('debug') === '1';
const FAST = DEBUG ? Math.max(1, Math.min(40, +(params.get('fast') || 1))) : 1;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ------------------------------------------------------------------ storage (every access guarded)
const store = {
    read(k) { try { const s = localStorage.getItem(k); return s ? JSON.parse(s) : null; } catch { return null; } },
    write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch { /* blocked */ } },
};
const settings = Object.assign({ mute: false, music: 0.5, sfx: 0.8, voice: 0.9, voices: true, style: 'storybook', dpad: 'auto' }, store.read(SET_KEY) || {});
Sound.set(settings);
function saveSettings() { store.write(SET_KEY, settings); Sound.set(settings); }

let G = null;                       // the game in play (null on the title)
const seen = {};                    // a count of every sim event, for the tests
let sub = null;                     // a panel sub-menu: 'item' | 'befriend' | 'floors'
let walkQueue = [];
let latched = null;                 // a movement press waiting for the last step to finish
let lastMoveT = 0;
let touchUsed = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches);
let saveTimer = 0;
let auto = false;
let pendingAfterDay = [];
let dayCardUntil = 0;

// ------------------------------------------------------------------ acting
function act(cmd) {
    if (!G || !cmd) return false;
    const ok = Sim.act(G, cmd);
    drain();
    return ok;
}
function drain() {
    const evs = G.events.splice(0);
    for (const e of evs) seen[e.type] = (seen[e.type] || 0) + 1;
    View.onEvents(G, evs);
    soundFor(evs);
    UI.onEvents(evs);
    UI.render();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 300);
}
function save() { if (G && G.mode !== 'create') store.write(SAVE_KEY, { savedAt: Date.now(), v: VERSION, data: Sim.serialize(G) }); }
function loadSave() {
    const s = store.read(SAVE_KEY);
    if (!s || !s.data) return null;
    try { return Sim.deserialize(s.data); } catch (e) { console.warn('[save] unreadable', e); return null; }
}

let stepSoundT = 0;
function soundFor(evs) {
    for (const e of evs) {
        switch (e.type) {
            case 'step': if (performance.now() - stepSoundT > 90) { Sound.play('step', 0.5, 0.9 + Math.random() * 0.2); stepSoundT = performance.now(); } break;
            case 'bump': Sound.play('bump'); break;
            case 'gather': Sound.play('pickup'); break;
            case 'chest': Sound.play('chest'); break;
            case 'event': Sound.play('blip'); break;
            case 'battle': Sound.play('blip'); break;
            case 'bonk': Sound.play('bonk'); break;
            case 'hurt': if (e.dmg) Sound.play('hurt'); break;
            case 'monIdle': Sound.play('blip', 0.6, 1.2); break;
            case 'win': Sound.play('fanfare'); break;
            case 'befriend': Sound.play('befriend'); break;
            case 'flee': Sound.play('page'); break;
            case 'heal': case 'energize': Sound.play('pickup', 0.6, 1.2); break;
            case 'give': Sound.play('coin'); break;
            case 'milestone': setTimeout(() => Sound.play('bloom'), 400); break;
            case 'festival': setTimeout(() => Sound.play('fanfare'), 1200); break;
            case 'nap': Sound.play('nap'); break;
            case 'buy': case 'sell': Sound.play('coin'); break;
            case 'stash': case 'fetch': Sound.play('chest', 0.5, 1.2); break;
            case 'homeUp': Sound.play('bloom'); break;
            case 'send': case 'readMail': Sound.play('page'); break;
            case 'mail': setTimeout(() => Sound.play('chest', 0.6, 1.3), 500); break;
            case 'craft': Sound.play('pickup', 0.8, 0.9); break;
            case 'homeFull': Sound.play('bump'); break;
            case 'equip': case 'look': Sound.play('blip'); break;
            case 'secret': Sound.play('secret'); break;
            case 'floor': Sound.play('stairs'); break;
            case 'enter': case 'home': case 'setOut': case 'leaveZone': Sound.play('page'); break;
            case 'tired': Sound.play('hurt', 0.5, 0.8); break;
            case 'item': if (e.isNew && ITEMS[e.item].rarity >= 2) setTimeout(() => Sound.play('bloom', 0.7), 300); break;
        }
    }
}
function themeFor() {
    if (!G || G.mode === 'create') return 'village';
    return G.mode === 'village' ? 'village' : 'explore';
}

// ------------------------------------------------------------------ the UI
const UI = (() => {
    const panel = $('panel');
    let sheetKind = null, sheetState = {};
    const icv = (id, sil = false, cls = '') => { const c = Art.icon(id, sil); const k = document.createElement('canvas'); k.width = 16; k.height = 16; k.getContext('2d').drawImage(c, 0, 0); if (cls) k.className = cls; return k; };
    const iconHTML = (id, sil = false) => `<canvas class="ic" data-icon="${id}"${sil ? ' data-sil="1"' : ''} width="16" height="16"></canvas>`;
    function paintIcons(root) {
        for (const c of root.querySelectorAll('canvas[data-icon]')) { const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(Art.icon(c.dataset.icon, c.dataset.sil === '1'), 0, 0); }
        for (const c of root.querySelectorAll('canvas[data-pc]')) { c.width = Art.PC.w; c.height = Art.PC.h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(Art.postcard(c.dataset.pc), 0, 0); }
        for (const c of root.querySelectorAll('canvas[data-mon]')) { c.width = 32; c.height = 32; c.getContext('2d').drawImage(Art.monster(c.dataset.mon, c.dataset.sil === '1'), 0, 0); }
    }
    const por = (who) => MEDIA['por-' + who] || '';
    const hearts = (n) => '♥'.repeat(n) + '♡'.repeat(10 - n);
    const zoneWhere = (id) => {
        const it = ITEMS[id];
        const out = [];
        if (it.zones.length) out.push(it.zones.map((z) => ZONES[z].name).join(' and '));
        if (it.chest) out.push(`a chest in ${ZONES[it.chest].name}${it.minFloor ? ` (B${it.minFloor}F or deeper)` : ''}`);
        if (it.price) out.push('the market');
        if (it.gift) out.push(`a gift from a ${MONSTERS[it.gift].name} friend`);
        if (it.from) { const site = DIG_SITES.find((d) => d.artifacts.includes(id)); out.push(`letters from ${G ? G.love.name : SWEETHEART.name}${site ? ' at ' + site.name : ''}`); }
        if (it.craft) out.push('your workshop');
        if (id === 'wooden_spoon') out.push('your own kitchen drawer');
        return out.join('; or ');
    };

    // -------------------------------------------------------------- top bar
    function bar() {
        $('topbar').hidden = !G || G.mode === 'create';
        if (!G) return;
        $('st-day').querySelector('b').textContent = 'Day ' + G.day;
        $('st-energy').querySelector('b').textContent = G.energy;
        $('st-energy').querySelector('i').style.width = (100 * G.energy / G.maxEnergy) + '%';
        $('st-hp').querySelector('b').textContent = G.hp;
        $('st-hp').querySelector('i').style.width = (100 * G.hp / G.maxHp) + '%';
        $('st-acorns').querySelector('b').textContent = G.acorns;
        $('st-codex').querySelector('b').textContent = Sim.codexPct(G) + '%';
        $('st-happy').querySelector('b').textContent = G.happiness;
        $('btn-mute').textContent = settings.mute ? '🔇' : '🔊';
        $('btn-mute').setAttribute('aria-label', settings.mute ? 'Unmute sound' : 'Mute sound');
    }

    // -------------------------------------------------------------- panel per mode
    function render() {
        bar();
        if (!G) return;
        const m = G.mode;
        $('maplayer').hidden = m !== 'map';
        $('view').style.visibility = m === 'map' ? 'hidden' : 'visible';
        const walk = m === 'outdoor' || m === 'dungeon';
        const showPad = walk && (settings.dpad === 'on' || (settings.dpad === 'auto' && touchUsed));
        $('dpad').hidden = !showPad;
        document.body.classList.toggle('padon', showPad);
        for (const b of document.querySelectorAll('.dq')) b.hidden = m !== 'dungeon';
        $('abtn').hidden = !(showPad && m === 'dungeon' && onStairs());
        let h = '';
        if (m === 'village') h = villagePanel();
        else if (m === 'map') h = mapPanel();
        else if (m === 'outdoor') h = outdoorPanel();
        else if (m === 'dungeon') h = dungeonPanel();
        else if (m === 'battle') h = battlePanel();
        const focusId = document.activeElement && panel.contains(document.activeElement) ? document.activeElement.dataset.act + (document.activeElement.dataset.id || '') : null;
        panel.innerHTML = h;
        paintIcons(panel);
        if (focusId) { const b = [...panel.querySelectorAll('[data-act]')].find((x) => x.dataset.act + (x.dataset.id || '') === focusId); if (b) b.focus({ preventScroll: true }); }
        if (m === 'map') mapPins();
    }
    function nextMilestone() { return MILESTONES[G.milestone] || null; }
    function villagePanel() {
        const eve = G.phase === 'evening';
        let h = `<div class="ph"><h2>${eve ? '🌙' : '☀️'} Hearthbloom</h2><small>${eve ? 'Evening' : 'Morning'} · Day ${G.day}</small></div>`;
        if (G.festival) h += `<div class="card" style="background:#fff0c0">🎉 <b>The Hearthbloom Festival!</b> The whole village is in bloom. Keep exploring: the Codex still has secrets.</div>`;
        const nUnread = Sim.unread(G);
        if (nUnread) h += `<div class="card req mail-card" data-act="mail" role="button" tabindex="0" aria-label="Open the letter from ${esc(G.love.name)}"><img class="por px" src="${por('elodie')}" alt=""><div><div class="who">💌 ${nUnread > 1 ? nUnread + ' letters' : 'A letter'} from ${esc(G.love.name)}!</div><div class="have ok">Tap to open it.</div></div></div>`;
        if (!G.requests.length) h += `<p class="hint">No one needs anything right now. New visitors come every morning.</p>`;
        for (const r of G.requests) {
            const v = VILLAGERS[r.who], have = Sim.owned(G, r.item), ok = have >= r.n;
            h += `<div class="card req" data-act="req" data-id="${r.id}" role="button" tabindex="0" aria-label="${esc(v.name)} wants ${r.n} ${esc(ITEMS[r.item].name)}">
                <img class="por px" src="${por(r.who)}" alt="">
                <div><div class="who">${esc(v.name)} <small>${esc(v.title)}</small></div>
                <div class="need">${iconHTML(r.item)} ${r.n}× ${esc(ITEMS[r.item].name)}</div>
                <div class="have ${ok ? 'ok' : ''}">${ok ? '✔ Ready to give!' : `You have ${have}/${r.n}`}${G.home.store[r.item] ? ' (🏡 ' + G.home.store[r.item] + ')' : ''} · 🌸+${r.happy} 🌰+${r.acorns}</div></div></div>`;
        }
        h += `<div class="row-btns">${eve ? '<button class="btn primary" data-act="sleep">🌙 Sleep <kbd>Space</kbd></button>' : '<button class="btn primary" data-act="setOut">🗺️ Set out <kbd>Space</kbd></button>'}</div>`;
        h += `<div class="grid-btns">
            <button class="btn" data-act="bag">🎒 Bag</button><button class="btn" data-act="codex">📖 Codex</button><button class="btn" data-act="market">🧺 Market</button>
            <button class="btn" data-act="friends">💞 Villagers</button><button class="btn" data-act="wardrobe">👗 Wardrobe</button><button class="btn" data-act="cottage">🏡 Cottage</button></div>`;
        const nm = nextMilestone();
        if (nm) {
            const prev = G.milestone ? MILESTONES[G.milestone - 1].at : 0;
            const pct = Math.max(0, Math.min(100, ((G.happiness - prev) / (nm.at - prev)) * 100));
            h += `<p class="hint">Village happiness 🌸 ${G.happiness} / ${nm.at}: something new blooms soon.</p><div class="meter"><i style="width:${pct}%"></i></div>`;
        }
        return h;
    }
    function mapPanel() {
        let h = `<div class="ph"><h2>🗺️ Where to?</h2><small>⚡ ${G.energy}/${G.maxEnergy}</small></div>`;
        h += `<p class="hint">${G.trips ? 'Another trip today costs 1 ⚡.' : 'Pick a place to explore today. Gathering costs 1 ⚡ each.'}</p><div class="zone-list">`;
        const ico = { forest: '🌳', beach: '🐚', castle: '🏰', dungeon: '✨' };
        ZONE_IDS.forEach((z, i) => {
            const Z = ZONES[z], open = G.unlocked.includes(z);
            h += `<button class="btn zone-btn" data-act="${open ? (z === 'dungeon' && G.dun.maxFloor > 1 ? 'floors' : 'travel') : 'locked'}" data-id="${z}" ${open ? '' : 'aria-disabled="true"'}>
                <span class="zi">${open ? ico[z] : '🔒'}</span><span>${esc(Z.name)} <kbd>${i + 1}</kbd><small>${open ? esc(Z.blurb) : `Opens at 🌸 ${Z.unlock} village happiness`}</small></span></button>`;
        });
        h += `</div>`;
        if (sub === 'floors') {
            h += `<div class="card"><b>Twinkle Hollow</b>: the sun lift can take you to any floor you've reached.<div class="row-btns">`;
            for (let f = 1; f <= G.dun.maxFloor; f++) h += `<button class="btn" data-act="floor" data-id="${f}">B${f}F</button>`;
            h += `</div></div>`;
        }
        h += `<div class="row-btns"><button class="btn primary" data-act="home">🏡 Head home <kbd>H</kbd></button></div>`;
        return h;
    }
    function foundToday() {
        if (!G.today.length) return '<p class="hint">Nothing found yet today.</p>';
        const counts = {};
        for (const id of G.today) counts[id] = (counts[id] || 0) + 1;
        return `<div class="found">${Object.keys(counts).map((id) => iconHTML(id)).join('')}</div>`;
    }
    function outdoorPanel() {
        const Z = ZONES[G.zone.id];
        const left = G.zone.objs.filter((o) => !o.done && o.k === 'spot').length;
        let h = `<div class="ph"><h2>${esc(Z.name)}</h2><small>✨ ${left} left</small></div>`;
        h += `<p class="hint">Walk onto ✨ sparkles to gather (1 ⚡). Chests and surprises are free. Tap a spot to walk there, or use <kbd>WASD</kbd>/arrows. The signpost at the bottom leads back to the map.</p>`;
        if (G.energy <= 0) h += `<div class="card">😴 You're out of energy for gathering. Chests still open! Head home when you're ready.</div>`;
        h += `<b>Found today</b>${foundToday()}`;
        h += `<div class="row-btns"><button class="btn" data-act="bag">🎒 Bag <kbd>B</kbd></button><button class="btn primary" data-act="leave">🧭 Back to map</button></div>`;
        return h;
    }
    function onStairs() {
        if (!G || G.mode !== 'dungeon') return null;
        const M = Sim.dunMap(G.seed, G.dun.floor), i = G.dun.y * M.n + G.dun.x;
        return i === M.stairs ? 'down' : i === M.start ? 'up' : null;
    }
    function dungeonPanel() {
        const st = onStairs();
        let h = `<div class="ph"><h2>✨ Twinkle Hollow B${G.dun.floor}F</h2><small>deepest B${G.dun.maxFloor}F</small></div>`;
        h += `<p class="hint"><kbd>W</kbd>/<kbd>S</kbd> step, <kbd>A</kbd>/<kbd>D</kbd> turn, <kbd>Z</kbd>/<kbd>X</kbd> sidestep, <kbd>E</kbd> stairs, <kbd>M</kbd> map. Glowing crystals can be gathered; chests hide in dead ends; a cracked wall might be a secret door.</p>`;
        if (st) h += `<div class="row-btns"><button class="btn primary" data-act="stairs">${st === 'down' ? (G.dun.floor >= DUNGEON_FLOORS ? '🌟 The very bottom' : '⬇️ Go down') : (G.dun.floor === 1 ? '⬆️ Climb out' : '⬆️ Go up')} <kbd>E</kbd></button></div>`;
        h += `<b>Found today</b>${foundToday()}`;
        h += `<div class="row-btns"><button class="btn" data-act="dunmap">🗺️ Map <kbd>M</kbd></button><button class="btn" data-act="bag">🎒 Bag</button><button class="btn" data-act="leave" title="A Warp Feather takes you back to the map">🪶 Warp out</button></div>`;
        return h;
    }
    function treats() { return Object.keys(G.inv).filter((id) => ITEMS[id].cat === 'treat'); }
    function battlePanel() {
        const B = G.battle, M = MONSTERS[B.mon];
        let h = `<div class="ph"><h2>${esc(M.name)}</h2><small>HP ${B.hp}/${B.maxHp}</small></div>`;
        h += `<div class="log">${B.log.map((l) => `<p>${esc(l)}</p>`).join('')}</div>`;
        if (B.over) {
            h += `<div class="row-btns"><button class="btn primary" data-act="continue">${B.over === 'friend' ? '💞' : B.over === 'win' ? '⭐' : '👋'} Continue <kbd>Space</kbd></button></div>`;
            return h;
        }
        if (sub === 'item' || sub === 'befriend') {
            const list = treats().filter((id) => sub === 'befriend' || ITEMS[id].heal || ITEMS[id].energy);
            h += `<p class="hint">${sub === 'befriend' ? `Offer a treat and the ${esc(M.name)} becomes your friend (and gives you a rare gift). It loves ${esc(ITEMS[M.likes].name)}!` : 'Have a snack:'}</p>`;
            if (!list.length) h += `<p class="hint">You have no treats. The market sells some!</p>`;
            h += `<div class="zone-list">${list.map((id) => `<button class="btn zone-btn" data-act="${sub === 'befriend' ? 'giveTreat' : 'eat'}" data-id="${id}">${iconHTML(id)}<span>${esc(ITEMS[id].name)} ×${G.inv[id]}${id === M.likes && sub === 'befriend' ? ' 💖' : ''}<small>${ITEMS[id].heal ? `+${ITEMS[id].heal >= 99 ? 'all' : ITEMS[id].heal} HP ` : ''}${ITEMS[id].energy ? `+${ITEMS[id].energy} ⚡` : ''}</small></span></button>`).join('')}</div>`;
            h += `<div class="row-btns"><button class="btn" data-act="back">↩ Back <kbd>Esc</kbd></button></div>`;
            return h;
        }
        h += `<div class="grid-btns" style="grid-template-columns:1fr 1fr">
            <button class="btn primary" data-act="bonk">🥄 Bonk <kbd>1</kbd></button>
            <button class="btn blue" data-act="item">🍯 Item <kbd>2</kbd></button>
            <button class="btn green" data-act="befriend">💞 Befriend <kbd>3</kbd></button>
            <button class="btn" data-act="flee">🏃 Flee <kbd>4</kbd></button></div>
            <p class="hint">${esc(M.lore)} Monsters never really hurt: if you run out of HP you just take a nap.</p>`;
        return h;
    }
    function mapPins() {
        $('mapimg').src = MEDIA.worldmap || '';
        for (const p of document.querySelectorAll('.pin')) {
            const z = p.dataset.zone;
            const open = z === 'village' || G.unlocked.includes(z);
            p.classList.toggle('locked', !open);
            p.querySelector('span').textContent = z === 'village' ? 'Home' : (open ? '' : '🔒 ') + ZONES[z].name;
        }
    }

    // -------------------------------------------------------------- panel clicks
    panel.addEventListener('click', (e) => {
        const b = e.target.closest('[data-act]');
        if (!b) return;
        doAct(b.dataset.act, b.dataset.id);
    });
    panel.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.req')) { e.preventDefault(); doAct(e.target.dataset.act, e.target.dataset.id); }
    });
    function doAct(a, id) {
        Sound.play('click');
        switch (a) {
            case 'req': openRequest(+id); break;
            case 'setOut': act({ t: 'setOut' }); break;
            case 'sleep': act({ t: 'sleep' }); break;
            case 'bag': openSheet('bag'); break;
            case 'codex': openSheet('codex'); break;
            case 'market': openSheet('market'); break;
            case 'friends': openSheet('friends'); break;
            case 'wardrobe': Creator.open('edit'); break;
            case 'menu': openSheet('menu'); break;
            case 'cottage': openSheet('cottage'); break;
            case 'mail': openMail(); break;
            case 'travel': sub = null; act({ t: 'travel', zone: id }); break;
            case 'floors': sub = sub === 'floors' ? null : 'floors'; render(); break;
            case 'floor': sub = null; act({ t: 'travel', zone: 'dungeon', floor: +id }); break;
            case 'locked': toast(`🔒 ${ZONES[id].name} opens at 🌸 ${ZONES[id].unlock} village happiness. Help your neighbours!`); break;
            case 'home': sub = null; act({ t: 'home' }); break;
            case 'leave': walkQueue = []; act({ t: 'leave' }); break;
            case 'stairs': act({ t: 'stairs' }); break;
            case 'dunmap': openSheet('dunmap'); break;
            case 'bonk': act({ t: 'bonk' }); break;
            case 'flee': act({ t: 'flee' }); break;
            case 'item': sub = 'item'; render(); break;
            case 'befriend': sub = 'befriend'; render(); break;
            case 'back': sub = null; render(); break;
            case 'eat': sub = null; act({ t: 'item', id }); break;
            case 'giveTreat': sub = null; act({ t: 'befriend', id }); break;
            case 'continue': sub = null; act({ t: 'continue' }); break;
        }
    }

    // -------------------------------------------------------------- the sheet
    const SH = $('sheet');
    function openSheet(kind, state = {}) {
        sheetKind = kind; sheetState = state;
        SH.hidden = false;
        $('sheet-tabs').hidden = true;
        $('sheet-tabs').innerHTML = '';
        fillSheet();
        Sound.play('page');
        const f = SH.querySelector('#sheet-foot .primary') || SH.querySelector('#sheet-body button, #sheet-foot button') || $('sheet-x');
        f && f.focus({ preventScroll: true });
        $('sheet-box').scrollTop = 0;
    }
    function closeSheet() {
        if (SH.hidden) return;
        SH.hidden = true;
        const k = sheetKind;
        sheetKind = null;
        if (k === 'request' || k === 'tea' || k === 'festival') render();
        const b = panel.querySelector('.btn.primary') || panel.querySelector('button');
        b && b.focus({ preventScroll: true });
    }
    $('sheet-x').addEventListener('click', closeSheet);
    function tabs(list, cur, onPick) {
        const t = $('sheet-tabs');
        t.hidden = false;
        t.innerHTML = list.map(([k, label]) => `<button role="tab" data-tab="${k}" aria-selected="${k === cur}">${label}</button>`).join('');
        t.onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) { onPick(b.dataset.tab); Sound.play('page'); } };
    }
    function fillSheet() {
        const body = $('sheet-body'), foot = $('sheet-foot');
        const k = sheetKind, s = sheetState;
        let head = '', h = '', f = '';
        if (k === 'request') {
            const r = G.requests.find((q) => q.id === s.id);
            const v = VILLAGERS[s.who || (r && r.who)];
            head = `${v.name} ${v.title}`;
            if (s.done) {
                h = `<div class="talk"><img class="px" src="${por(s.who)}" alt=""><div class="speech">${esc(v.thanks)}<div class="need">🌸 +${s.happy} happiness · 🌰 +${s.acorns}</div><p class="hearts">${hearts(G.friends[s.who])}</p></div></div>`;
                f = `<button class="btn primary" data-sa="close">Yay! 💛</button>`;
            } else if (r) {
                const have = Sim.owned(G, r.item), ok = have >= r.n, atHome = G.home.store[r.item] || 0;
                h = `<div class="talk"><img class="px" src="${por(r.who)}" alt="${esc(v.name)}"><div class="speech">${esc(v.ask[r.line])} <b>${r.n}× ${esc(ITEMS[r.item].name)}</b>?
                    <div class="need">${iconHTML(r.item)} You have ${have}/${r.n}${atHome ? ` <small>(${atHome} in your cottage)</small>` : ''}</div>
                    <p class="hint">Found in: ${esc(zoneWhere(r.item))}.<br>Reward: 🌸 +${r.happy} happiness, 🌰 +${r.acorns}, and ${esc(v.name)}'s friendship.</p></div></div>`;
                f = `<button class="btn" data-sa="decline">Sorry, not this time</button><button class="btn" data-sa="close">Later</button>${ok ? '<button class="btn primary" data-sa="give">🎁 Give</button>' : ''}`;
            }
        } else if (k === 'villager') {
            const v = VILLAGERS[s.who];
            head = `${v.name} ${v.title}`;
            h = `<div class="talk"><img class="px" src="${por(s.who)}" alt="${esc(v.name)}"><div class="speech">${esc(v.bio)}<p class="hearts">${hearts(G.friends[s.who])}</p><p class="hint">Loves:</p><div class="likes">${v.likes.map((id) => iconHTML(id, !G.codex[id])).join('')}</div></div></div>`;
            f = `<button class="btn" data-sa="voice" data-id="${s.who}">🔈 Say hello</button><button class="btn primary" data-sa="close">Bye!</button>`;
        } else if (k === 'bag') {
            head = `🎒 Bag (${Sim.bagCount(G)}/${G.invCap})`;
            const ids = Object.keys(G.inv).sort((a, b) => Object.keys(CATS).indexOf(ITEMS[a].cat) - Object.keys(CATS).indexOf(ITEMS[b].cat) || ITEMS[a].rarity - ITEMS[b].rarity);
            const sel = s.sel && G.inv[s.sel] ? s.sel : ids[0];
            h = `<div class="igrid">${ids.map((id) => slot(id, G.inv[id], id === sel, G.equip.weapon === id || G.equip.shield === id)).join('')}</div>`;
            if (!ids.length) h = '<p class="hint">Your bag is empty. Go exploring!</p>';
            if (sel) {
                h += detail(sel, true);
                const it = ITEMS[sel];
                if (it.cat === 'gear') f += G.equip[it.slot] === sel ? (it.slot === 'shield' ? `<button class="btn" data-sa="unequip">Take off</button>` : '<span class="hint">Equipped</span>') : `<button class="btn primary" data-sa="equip" data-id="${sel}">Equip</button>`;
                if (it.cat === 'treat' && G.mode !== 'battle') f += `<button class="btn primary" data-sa="use" data-id="${sel}">Eat</button>`;
            }
            if (G.mode === 'village') f += `<button class="btn" data-sa="open" data-id="cottage">🏡 Cottage</button>`;
            f += `<button class="btn" data-sa="close">Close</button>`;
            sheetState.sel = sel;
        } else if (k === 'codex') {
            const tab = s.tab || 'items';
            head = `📖 Codex`;
            tabs([['items', 'Items'], ['monsters', 'Monsters'], ['stats', 'Journal']], tab, (t) => { sheetState.tab = t; fillSheet(); });
            const n = Object.keys(G.codex).length;
            if (tab === 'items') {
                h = `<div><b>${n} / ${ITEM_IDS.length}</b> discovered (${Sim.codexPct(G)}%) · ${G.found} treasures found in all</div><div class="meter"><i style="width:${Sim.codexPct(G)}%"></i></div>`;
                for (const c of Object.keys(CATS)) {
                    h += `<div class="cat-h">${CATS[c]}</div><div class="igrid">${ITEM_IDS.filter((id) => ITEMS[id].cat === c).map((id) => slot(id, 0, id === s.sel, false, !G.codex[id])).join('')}</div>`;
                }
                if (s.sel) h = detail(s.sel, !!G.codex[s.sel]) + h;
            } else if (tab === 'monsters') {
                h = `<div class="igrid" style="grid-template-columns:1fr">${MONSTER_IDS.map((m) => {
                    const r = G.mons[m];
                    return `<div class="card" style="display:grid;grid-template-columns:64px 1fr;gap:8px;align-items:center"><canvas data-mon="${m}" ${r ? '' : 'data-sil="1"'} style="width:64px;height:64px"></canvas><div><b>${r ? esc(MONSTERS[m].name) : '???'}</b><br><small>${r ? `${esc(MONSTERS[m].lore)}<br>Met ${r.seen} · befriended ${r.friend} · napped ${r.won}` : 'Not met yet.'}</small>${r && r.friend ? `<br><small>Gift: ${esc(ITEMS[MONSTERS[m].gift].name)}</small>` : ''}</div></div>`;
                }).join('')}</div>`;
            } else {
                const st = G.stats;
                h = `<table style="width:100%;font-size:14px">${[['Days in Hearthbloom', G.day], ['Requests completed', st.requests], ['Treasures found', G.found], ['Chests opened', st.chests], ['Secret walls found', st.secrets], ['Monsters befriended', st.friends], ['Monsters tuckered out', st.wins], ['Naps taken', st.naps], ['Deepest floor', 'B' + G.dun.maxFloor + 'F'], ['Neighbours', G.residents.length + ' / ' + VILLAGER_IDS.length], ['Parcels sent to ' + G.love.name, G.love.sent], ['Letters from ' + G.love.name, G.love.mail.length], [G.love.name + "'s hearts", Sim.loveHearts(G) + ' / 10']].map(([a, b]) => `<tr><td>${a}</td><td style="text-align:right"><b>${b}</b></td></tr>`).join('')}</table>`;
            }
            f = `<button class="btn primary" data-sa="close">Close</button>`;
        } else if (k === 'market') {
            const tab = s.tab || 'buy';
            head = `🧺 Market · 🌰 ${G.acorns}`;
            tabs([['buy', 'Buy treats'], ['sell', 'Sell']], tab, (t) => { sheetState.tab = t; sheetState.pending = null; fillSheet(); });
            if (tab === 'buy') {
                const list = ITEM_IDS.filter((id) => ITEMS[id].price);
                h = `<p class="hint">Pip's bakery and Lumi's potion cart. Treats heal, give energy, and make monster friends.</p><div class="zone-list">${list.map((id) => `<button class="btn zone-btn" data-sa="buy" data-id="${id}" ${G.acorns < ITEMS[id].price ? 'disabled' : ''}>${iconHTML(id)}<span>${esc(ITEMS[id].name)} · 🌰 ${ITEMS[id].price} <small>${ITEMS[id].heal ? `+${ITEMS[id].heal} HP ` : ''}${ITEMS[id].energy ? `+${ITEMS[id].energy} ⚡ ` : ''}· you have ${G.inv[id] || 0}</small></span></button>`).join('')}</div>`;
            } else {
                const wanted = new Set(G.requests.map((q) => q.item));
                const ids = Object.keys(G.inv).filter((id) => !((G.equip.weapon === id || G.equip.shield === id) && G.inv[id] <= 1));
                // a tap only picks the item: selling asks first, so nothing is lost to a stray click
                const pid = s.pending && ids.includes(s.pending) ? s.pending : null;
                if (pid) {
                    const it = ITEMS[pid], n = G.inv[pid], price = RARITY_VALUE[it.rarity];
                    const asks = G.requests.filter((q) => q.item === pid).map((q) => esc(VILLAGERS[q.who].name));
                    const notes = [
                        asks.length ? `💌 ${asks.join(' and ')} asked for this!` : '',
                        n <= 1 ? 'This is your last one.' : '',
                        n <= 1 && it.rarity >= 2 ? `${RARITY[it.rarity]} things are hard to find again.` : '',
                    ].filter(Boolean);
                    h = `<div class="sell-confirm" role="group" aria-label="Sell ${esc(it.name)}?"><h3>Sell this?</h3>${detail(pid, true)}
                        <p>You have <b>${n}</b>. Sell <b>1</b> for <b>🌰 ${price}</b>?</p>
                        ${notes.map((t) => `<p class="warn">${t}</p>`).join('')}
                        <div class="sc-btns"><button class="btn primary" data-sa="sellNo">Keep it</button><button class="btn danger" data-sa="sellYes" data-id="${pid}">Sell for 🌰 ${price}</button></div></div>`;
                } else h = `<p class="hint">Tap something to sell it; you'll be asked first. 💌 marks something a neighbour asked for.</p><div class="igrid">${ids.map((id) => `<button class="islot r${ITEMS[id].rarity}" data-sa="sell" data-id="${id}" aria-label="Sell ${esc(ITEMS[id].name)} for ${RARITY_VALUE[ITEMS[id].rarity]} acorns">${iconHTML(id)}<span class="n">${G.inv[id]}</span><span class="eq">${wanted.has(id) ? '💌' : '🌰' + RARITY_VALUE[ITEMS[id].rarity]}</span></button>`).join('')}</div>`;
                if (!pid && !ids.length) h += '<p class="hint">Nothing to sell.</p>';
            }
            f = `<button class="btn primary" data-sa="close">Done</button>`;
        } else if (k === 'cottage') {
            const tab = s.tab || 'chest';
            tabs([['chest', '📦 Chest'], ['workshop', '🔨 Workshop'], ['post', `💌 Post${Sim.unread(G) ? ' •' : ''}`]], tab, (t) => { sheetState = { tab: t }; fillSheet(); $('sheet-box').scrollTop = 0; });
            head = `🏡 ${G.player.name}'s Cottage`;
            if (tab === 'workshop') { [h, f] = workshopView(s); }
            else if (tab === 'post') { [h, f] = postView(s); }
            else {
            const L = HOME_LEVELS[G.home.lvl], nx = HOME_LEVELS[G.home.lvl + 1];
            const bagN = Sim.bagCount(G), homeN = Sim.homeCount(G), cap = Sim.homeCap(G);
            head = `🏡 ${G.player.name}'s Cottage`;
            const order = (a, b) => Object.keys(CATS).indexOf(ITEMS[a].cat) - Object.keys(CATS).indexOf(ITEMS[b].cat) || ITEMS[a].rarity - ITEMS[b].rarity || (a < b ? -1 : 1);
            const bagIds = Object.keys(G.inv).sort(order), homeIds = Object.keys(G.home.store).sort(order);
            // the selection is a side and an item; once that side runs out of it, it follows the item across
            const onSide = (side) => (side === 'home' ? G.home.store[s.sel] : G.inv[s.sel]);
            if (s.sel && !onSide(s.side)) { s.side = s.side === 'home' ? 'bag' : 'home'; if (!onSide(s.side)) s.sel = null; }
            const atHome = G.mode === 'village';
            const cslot = (id, side) => {
                const n = side === 'home' ? G.home.store[id] : G.inv[id], eq = side === 'bag' && (G.equip.weapon === id || G.equip.shield === id);
                return `<button class="islot r${ITEMS[id].rarity} ${s.sel === id && s.side === side ? 'sel' : ''}" data-sa="cpick" data-id="${id}" data-side="${side}" aria-label="${esc(ITEMS[id].name)}, ${n} ${side === 'home' ? 'in the chest' : 'in your bag'}">${iconHTML(id)}<span class="n">${n}</span>${eq ? '<span class="eq">✋</span>' : ''}</button>`;
            };
            const meter = (label, n, c) => `<div class="cot-m"><div>${label} <b>${n} / ${c}</b></div><div class="meter"><i style="width:${Math.min(100, Math.round((n / c) * 100))}%"></i></div></div>`;
            h = `<p class="hint">${esc(L.name)}. Things in the chest stay home safe; only your bag comes along on adventures. Requests can be filled from either.</p>
                <div class="cot-meters">${meter('🎒 Bag', bagN, G.invCap)}${meter('📦 Chest', homeN, cap)}</div>`;
            if (!atHome) h += `<p class="warn">You're out exploring. The chest is at home: open it in the village.</p>`;
            else h += `<button class="btn wide" data-sa="stashAll" ${bagIds.some((id) => HOME_STASH_CATS.includes(ITEMS[id].cat)) && homeN < cap ? '' : 'disabled'}>📦 Put away all finds <small>(materials and treasures; treats and gear stay packed)</small></button>`;
            h += `<div class="cat-h">🎒 In your bag</div>${bagIds.length ? `<div class="igrid">${bagIds.map((id) => cslot(id, 'bag')).join('')}</div>` : '<p class="hint">Your bag is empty.</p>'}`;
            h += `<div class="cat-h">📦 In the chest</div>${homeIds.length ? `<div class="igrid">${homeIds.map((id) => cslot(id, 'home')).join('')}</div>` : '<p class="hint">The chest is empty. Tap something in your bag to store it.</p>'}`;
            h += nx ? `<div class="card cot-up"><div><b>Make room: ${esc(nx.name)}</b><br><small>The chest holds ${nx.cap} instead of ${cap}.</small></div><button class="btn" data-sa="homeUp" ${atHome && G.acorns >= nx.cost ? '' : 'disabled'}>Build for 🌰 ${nx.cost}</button></div>`
                : `<div class="card cot-up"><div><b>${esc(L.name)}</b><br><small>Your chest is as roomy as it gets.</small></div></div>`;
            if (s.sel) {
                const side = s.side, n = side === 'home' ? G.home.store[s.sel] : G.inv[s.sel];
                const eq = side === 'bag' && (G.equip.weapon === s.sel || G.equip.shield === s.sel);
                const mov = eq ? n - 1 : n;
                f += `<span class="cot-sel">${iconHTML(s.sel)} <span>${esc(ITEMS[s.sel].name)} ×${n}<small>${side === 'home' ? 'in the chest' : eq ? 'in your bag (wearing one)' : 'in your bag'}</small></span></span>`;
                if (atHome && side === 'bag' && mov > 0) f += `<button class="btn primary" data-sa="cstash" data-n="1">Store 1</button>${mov > 1 ? `<button class="btn" data-sa="cstash" data-n="${mov}">Store all ${mov}</button>` : ''}`;
                if (atHome && side === 'home') f += `<button class="btn primary" data-sa="cfetch" data-n="1">Take 1</button>${n > 1 ? `<button class="btn" data-sa="cfetch" data-n="${n}">Take all ${n}</button>` : ''}`;
            }
            f += `<button class="btn ${s.sel ? '' : 'primary'}" data-sa="close">Close</button>`;
            }
        } else if (k === 'letter') {
            const L = G.love, m = L.mail.find((x) => x.id === s.id);
            if (m) {
                const site = DIG_SITES[m.site] || DIG_SITES[0];
                head = m.kind === 'card' ? `🏞️ A postcard from ${L.name}` : `💌 A letter from ${L.name}`;
                const encl = Object.keys(m.encl || {});
                h = `<figure class="postcard"><canvas data-pc="${site.art}" aria-label="A postcard of ${esc(site.name)}"></canvas><figcaption>Greetings from ${esc(site.name)} · Day ${m.day}</figcaption></figure>
                    <div class="letter">${m.lines.map((t) => `<p>${esc(t).replace(/\n/g, '<br>')}</p>`).join('')}</div>`;
                if (encl.length) h += `<div class="cat-h">Tucked inside</div><div class="igrid">${encl.map((id) => slot(id, m.encl[id], false, false)).join('')}</div>`;
                const left = Object.keys(m.items);
                if (left.length) h += `<p class="warn">Your bag and chest are full, so ${andList(left.map((id) => ITEMS[id].name))} ${left.length > 1 ? 'are' : 'is'} still in the envelope. Make room, then take ${left.length > 1 ? 'them' : 'it'} out.</p>`;
                else if (encl.length) h += `<p class="hint">Packed into your bag (or the chest when the bag is full).</p>`;
                f = `${left.length ? '<button class="btn" data-sa="reclaim">Take out</button>' : ''}<button class="btn" data-sa="toPost">All letters</button><button class="btn primary" data-sa="close">💛 Lovely</button>`;
            }
        } else if (k === 'friends') {
            head = '💞 Villagers';
            h = `<div class="card vcard love-v"><img class="px" src="${por('elodie')}" alt=""><div><h3>${esc(G.love.name)}</h3><small>${SWEETHEART.title}, far away at ${esc(Sim.siteOf(G).name)}</small><p class="hearts">${hearts(Sim.loveHearts(G))}</p><button class="btn" data-sa="toPost" style="min-height:36px;padding:4px 10px">💌 Post</button></div></div>`;
            h += `<div class="vgrid">${VILLAGER_IDS.map((v) => {
                const V = VILLAGERS[v], here = G.residents.includes(v);
                const at = (MILESTONES.find((m) => m.resident === v) || {}).at;
                return `<div class="card vcard"><img class="px ${here ? '' : 'lock'}" src="${por(v)}" alt=""><div><h3>${here ? esc(V.name) : '???'}</h3><small>${here ? esc(V.title) : `Moves in at 🌸 ${at}`}</small>${here ? `<p class="hearts">${hearts(G.friends[v])}</p><button class="btn" data-sa="villager" data-id="${v}" style="min-height:36px;padding:4px 10px">Profile</button>` : ''}</div></div>`;
            }).join('')}</div>`;
            f = `<button class="btn primary" data-sa="close">Close</button>`;
        } else if (k === 'settings') {
            head = '⚙️ Settings';
            h = `<label class="set-row">Sound off <input type="checkbox" id="s-mute" ${settings.mute ? 'checked' : ''}></label>
                <label class="set-row">Sound style <select id="s-style"><option value="storybook">Storybook (recorded)</option><option value="chiptune">Chiptune (made live)</option></select></label>
                <label class="set-row">Music <input type="range" id="s-music" min="0" max="1" step="0.05" value="${settings.music}"></label>
                <label class="set-row">Effects <input type="range" id="s-sfx" min="0" max="1" step="0.05" value="${settings.sfx}"></label>
                <label class="set-row">Voices <input type="range" id="s-voice" min="0" max="1" step="0.05" value="${settings.voice}"></label>
                <label class="set-row">Villager voices <input type="checkbox" id="s-voices" ${settings.voices ? 'checked' : ''}></label>
                <label class="set-row">On-screen D-pad <select id="s-dpad"><option value="auto">Automatic</option><option value="on">Always</option><option value="off">Never</option></select></label>
                <div class="set-row">Saved game <button class="btn danger" data-sa="reset">Reset everything…</button></div>
                <p class="hint">Art, music, sound effects and voices were made with ElevenLabs; sprites, icons, monsters and the dungeon are drawn by code. Chiptune style uses no recordings at all.</p>`;
            f = `<button class="btn primary" data-sa="close">Done</button>`;
        } else if (k === 'help') {
            head = '❓ How to Play';
            h = `<p><b>Letters</b>: your sweetheart ${esc(G ? G.love.name : SWEETHEART.name)} is an archaeologist on the far side of the world. In the cottage's 💌 Post tab, pack up to three gifts with a letter (postage 🌰 ${POSTAGE}). She writes back with a postcard, an artifact from her dig and feathers and gems for your 🔨 Workshop, where finds become keepsakes, gear and treats. Pebble's post office makes the post faster.</p>
                <p><b>Your cottage</b> has a chest for things you want to keep but not carry: tap 🏡 Cottage, or your house at the top of the lane. Requests can be filled from the chest too, and acorns build it bigger.</p>
                <p><b>Every day</b>: visitors bring requests in the morning. Set out, gather what they need, come home, hand it over, then sleep. Happy neighbours make the village bloom: new places open, new friends move in, your bag and stamina grow.</p>
                <table style="width:100%;font-size:14px">
                <tr><td><kbd>WASD</kbd> / arrows</td><td>Walk; in the dungeon <kbd>W</kbd>/<kbd>S</kbd> step, <kbd>A</kbd>/<kbd>D</kbd> turn</td></tr>
                <tr><td><kbd>Z</kbd> / <kbd>X</kbd></td><td>Sidestep (dungeon)</td></tr>
                <tr><td><kbd>E</kbd> / <kbd>Space</kbd></td><td>Use stairs · continue · set out or sleep</td></tr>
                <tr><td><kbd>1</kbd>–<kbd>4</kbd></td><td>Bonk, Item, Befriend, Flee (battle) · pick a place (map)</td></tr>
                <tr><td><kbd>B</kbd> <kbd>C</kbd> <kbd>M</kbd></td><td>Bag · Codex · market (village) or dungeon map</td></tr>
                <tr><td><kbd>H</kbd></td><td>Your cottage (village) · go home (map)</td></tr>
                <tr><td><kbd>N</kbd> · <kbd>Esc</kbd></td><td>Mute · menu or close</td></tr></table>
                <p>Mouse and touch: tap anything. Outdoors, tap a spot to walk there. The D-pad appears when you play by touch.</p>
                <p><b>Gathering</b> costs 1 ⚡; chests are free. <b>Battles</b> are gentle: <i>Bonk</i>, have a snack, or <i>Befriend</i> with any treat for a rare gift. Run out of HP and you just nap; a neighbour brings you home with tea, and you keep everything.</p>`;
            f = `<button class="btn primary" data-sa="close">Got it</button>`;
        } else if (k === 'menu') {
            head = '☰ Menu';
            h = `<div class="menu"><button class="btn primary" data-sa="close">Resume</button><button class="btn" data-sa="open" data-id="help">How to Play</button><button class="btn" data-sa="open" data-id="settings">Settings</button>${window.hbCloud.available ? '<button class="btn" data-act="cloud">☁️ Cloud Save</button>' : ''}<button class="btn" data-sa="open" data-id="codex">Codex</button><button class="btn" data-sa="open" data-id="friends">Villagers</button><button class="btn" data-sa="title">Save &amp; back to title</button></div>`;
        } else if (k === 'dunmap') {
            head = `🗺️ B${G.dun.floor}F map`;
            h = `<canvas id="bigmap" width="128" height="128" style="width:100%;max-width:384px;display:block;margin:auto;aspect-ratio:1"></canvas><p class="hint">▲ you · 🟩 way up · 🟥 way down · 🟧 chest · 🟦 glowing crystal · 🟨 secret passage</p>`;
            f = `<button class="btn primary" data-sa="close">Close</button>`;
        } else if (k === 'tea') {
            const v = VILLAGERS[s.who];
            head = '☕ A cozy nap';
            h = `<div class="talk"><img class="px" src="${por(s.who)}" alt="${esc(v.name)}"><div class="speech">${esc(s.text)}<div class="need">${iconHTML('honey_tea')} Honey Tea</div><p class="hint">You kept everything you found.</p></div></div>`;
            f = `<button class="btn primary" data-sa="close">Thank you, ${esc(v.name)}!</button>`;
        } else if (k === 'home') {
            head = '🏡 Home again';
            const counts = {};
            for (const id of s.found) counts[id] = (counts[id] || 0) + 1;
            const ids = Object.keys(counts);
            const ready = G.requests.filter((r) => Sim.owned(G, r.item) >= r.n);
            h = ids.length ? `<p>Today you found:</p><div class="igrid">${ids.map((id) => slot(id, counts[id], false, false)).join('')}</div>` : '<p>A quiet day of wandering.</p>';
            if (ready.length) h += `<p><b>✔ You can help ${ready.map((r) => esc(VILLAGERS[r.who].name)).join(', ')}!</b> Tap them in the square.</p>`;
            f = `<button class="btn primary" data-sa="close">Lovely</button>`;
        } else if (k === 'festival') {
            head = '🎉 The Hearthbloom Festival';
            h = `<div class="talk"><img class="px" src="${MEDIA.title || ''}" style="aspect-ratio:auto" alt=""><div class="speech">Lanterns, music, cinnamon swirls and every neighbour in the square. Hearthbloom is in full bloom, and it's all thanks to you, ${esc(G.player.name)}!<p class="hint">The adventure goes on: the Codex still has secrets, and Twinkle Hollow goes deep.</p></div></div>`;
            f = `<button class="btn primary" data-sa="close">Hooray!</button>`;
        } else if (k === 'confirm') {
            head = s.title;
            h = `<p>${esc(s.text)}</p>`;
            f = `<button class="btn" data-sa="close">Cancel</button><button class="btn danger" data-sa="yes">${esc(s.yes || 'Yes')}</button>`;
        }
        $('sheet-h').textContent = head;
        body.innerHTML = h;
        foot.innerHTML = f;
        paintIcons(SH);
        if (k === 'dunmap') { const c = $('bigmap'); const g = c.getContext('2d'); g.imageSmoothingEnabled = false; View.drawMinimap(G, 4, 4, 8, true, g); }
        if (k === 'settings') {
            $('s-style').value = settings.style; $('s-dpad').value = settings.dpad;
            const upd = () => { Object.assign(settings, { mute: $('s-mute').checked, style: $('s-style').value, music: +$('s-music').value, sfx: +$('s-sfx').value, voice: +$('s-voice').value, voices: $('s-voices').checked, dpad: $('s-dpad').value }); saveSettings(); if (G) render(); else bar(); };
            for (const id of ['s-mute', 's-style', 's-music', 's-sfx', 's-voice', 's-voices', 's-dpad']) $(id).addEventListener('change', upd);
        }
    }
    function slot(id, n, sel, eq, unk = false) {
        const it = ITEMS[id];
        return `<button class="islot r${it.rarity} ${sel ? 'sel' : ''} ${unk ? 'unk' : ''}" data-sa="pick" data-id="${id}" aria-label="${unk ? 'Undiscovered item' : esc(it.name)}">${iconHTML(id, unk)}${n ? `<span class="n">${n}</span>` : ''}${eq ? '<span class="eq">✋</span>' : ''}</button>`;
    }
    function detail(id, known) {
        const it = ITEMS[id];
        if (!known) return `<div class="detail card">${iconHTML(id, true)}<div><h3>???</h3><p class="hint">Not discovered yet. Look in: ${esc(zoneWhere(id))}.</p></div></div>`;
        const stats = [it.atk ? `Bonk +${it.atk}` : '', it.def ? `Defence +${it.def}` : '', it.heal ? `Heals ${it.heal >= 99 ? 'fully' : it.heal}` : '', it.energy ? `+${it.energy} energy` : ''].filter(Boolean).join(' · ');
        return `<div class="detail card">${iconHTML(id)}<div><h3>${esc(it.name)}</h3><span class="rar" style="color:${RARITY_COLOR[it.rarity]}">${RARITY[it.rarity]} · ${CATS[it.cat]}</span><p class="lore">${esc(it.lore)}</p>${stats ? `<b>${stats}</b><br>` : ''}<small class="hint">Found in: ${esc(zoneWhere(id))}</small></div></div>`;
    }
    SH.addEventListener('click', (e) => {
        const b = e.target.closest('[data-sa]');
        if (!b) { if (e.target === SH) closeSheet(); return; }
        const a = b.dataset.sa, id = b.dataset.id;
        if (a === 'close') { closeSheet(); return; }
        if (a === 'pick') { sheetState.sel = id; Sound.play('click'); fillSheet(); return; }
        if (a === 'give') {
            const r = G.requests.find((q) => q.id === sheetState.id);
            if (r && act({ t: 'give', id: r.id })) {
                Sound.voice(r.who, 'thanks', true);
                sheetState = { done: true, who: r.who, happy: r.happy, acorns: r.acorns };
                fillSheet();
                SH.querySelector('#sheet-foot .primary').focus();
            }
            return;
        }
        if (a === 'decline') { act({ t: 'decline', id: sheetState.id }); closeSheet(); return; }
        if (a === 'voice') { Sound.voice(id, 'hello', true); return; }
        if (a === 'villager') { openSheet('villager', { who: id }); Sound.voice(id, 'hello'); return; }
        if (a === 'equip') { act({ t: 'equip', id }); fillSheet(); return; }
        if (a === 'unequip') { act({ t: 'unequip', slot: 'shield' }); fillSheet(); return; }
        if (a === 'use') { if (!act({ t: 'use', id })) toast('You feel just fine already!'); fillSheet(); return; }
        if (a === 'buy') { if (act({ t: 'buy', id })) toast(`Bought ${ITEMS[id].name}.`, id); fillSheet(); return; }
        if (a === 'sell') { sheetState.pending = id; sheetState.pendingAt = performance.now(); fillSheet(); const k = SH.querySelector('[data-sa="sellNo"]'); k && k.focus({ preventScroll: true }); $('sheet-box').scrollTop = 0; return; }
        if (a === 'sellNo' || a === 'sellYes') {
            const pid = sheetState.pending;
            // the second tap of a double-tap on an item must not land on Sell
            if (a === 'sellYes' && performance.now() - (sheetState.pendingAt || 0) < 400) return;
            if (a === 'sellYes' && pid && act({ t: 'sell', id: pid })) toast(`Sold ${ITEMS[pid].name} for 🌰 ${RARITY_VALUE[ITEMS[pid].rarity]}.`, pid);
            sheetState.pending = null; fillSheet();
            const b2 = (pid && SH.querySelector(`[data-sa="sell"][data-id="${pid}"]`)) || SH.querySelector('[data-sa="sell"]') || SH.querySelector('#sheet-foot .primary');
            b2 && b2.focus({ preventScroll: true });
            return;
        }
        if (a === 'cpick') { sheetState.sel = id; sheetState.side = b.dataset.side; Sound.play('click'); fillSheet(); const f2 = SH.querySelector('#sheet-foot .primary'); f2 && f2.focus({ preventScroll: true }); return; }
        if (a === 'cstash' || a === 'cfetch') {
            const sid = sheetState.sel, n = +b.dataset.n || 1;
            if (sid) act({ t: a === 'cstash' ? 'stash' : 'fetch', id: sid, n });
            fillSheet();
            const f2 = SH.querySelector('#sheet-foot .primary') || SH.querySelector(`[data-sa="cpick"]`) || SH.querySelector('#sheet-foot .btn');
            f2 && f2.focus({ preventScroll: true });
            return;
        }
        if (a === 'stashAll') { act({ t: 'stashAll' }); sheetState.sel = null; fillSheet(); const f2 = SH.querySelector('#sheet-foot .primary'); f2 && f2.focus({ preventScroll: true }); return; }
        if (a === 'homeUp') { act({ t: 'upgradeHome' }); fillSheet(); return; }
        if (a === 'make') { act({ t: 'craft', id }); fillSheet(); const b2 = SH.querySelector(`[data-sa="make"][data-id="${id}"]`); (b2 && !b2.disabled ? b2 : SH.querySelector('#sheet-foot .primary')).focus({ preventScroll: true }); return; }
        if (a === 'pack' || a === 'unpack') {
            const pk = sheetState.pack || (sheetState.pack = []);
            if (a === 'pack' && pk.length < PARCEL_MAX) pk.push(id); else if (a === 'unpack') pk.splice(+b.dataset.i, 1);
            sheetState.confirm = false; Sound.play('click'); fillSheet();
            const b2 = SH.querySelector(a === 'pack' ? `[data-sa="pack"][data-id="${id}"]:not([disabled])` : '[data-sa="unpack"]') || SH.querySelector('[data-sa="sendAsk"]');
            b2 && b2.focus({ preventScroll: true });
            return;
        }
        if (a === 'letter') { sheetState.letter = id; Sound.play('click'); fillSheet(); const b2 = SH.querySelector(`[data-sa="letter"][data-id="${id}"]`); b2 && b2.focus({ preventScroll: true }); return; }
        if (a === 'sendAsk') { sheetState.confirm = true; sheetState.confirmAt = performance.now(); fillSheet(); const k2 = SH.querySelector('[data-sa="sendNo"]'); k2 && k2.focus({ preventScroll: true }); const c = SH.querySelector('.sell-confirm'); c && c.scrollIntoView({ block: 'nearest' }); return; }
        if (a === 'sendNo') { sheetState.confirm = false; fillSheet(); const b2 = SH.querySelector('[data-sa="sendAsk"]'); b2 && b2.focus({ preventScroll: true }); return; }
        if (a === 'sendYes') {
            // the second tap of a double-tap must not land on Send
            if (performance.now() - (sheetState.confirmAt || 0) < 400) return;
            if (act({ t: 'send', items: (sheetState.pack || []).slice(), letter: sheetState.letter })) sheetState = { tab: 'post' };
            else sheetState.confirm = false;
            fillSheet(); $('sheet-box').scrollTop = 0;
            const b2 = SH.querySelector('#sheet-foot .primary'); b2 && b2.focus({ preventScroll: true });
            return;
        }
        if (a === 'readLetter') { openMail(+id); return; }
        if (a === 'reclaim') { act({ t: 'readMail', id: sheetState.id }); fillSheet(); return; }
        if (a === 'toPost') { openSheet('cottage', { tab: 'post' }); return; }
        if (a === 'open') { openSheet(id); return; }
        if (a === 'title') { save(); window.hbCloud.ui?.autosave({ force: true }); closeSheet(); toTitle(); return; }
        if (a === 'reset') { openSheet('confirm', { title: 'Reset everything?', text: 'This deletes your village, your Codex and your friends. It cannot be undone.', yes: 'Reset', onYes: 'reset' }); return; }
        if (a === 'yes') { if (sheetState.onYes === 'reset') { store.del(SAVE_KEY); G = null; closeSheet(); toTitle(); toast('Saved game deleted. A fresh start awaits!'); } else if (sheetState.onYes === 'newgame') { closeSheet(); Creator.open('new'); } return; }
    });
    const andList = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
    /** Open a letter (the newest unread one when no id is given): reading it packs what she enclosed. */
    function openMail(id) {
        const L = G.love;
        const m = id ? L.mail.find((x) => x.id === id) : L.mail.filter((x) => !x.read).sort((a, b) => b.id - a.id)[0] || L.mail[L.mail.length - 1];
        if (!m) { openSheet('cottage', { tab: 'post' }); return; }
        const first = !m.read;
        if (G.mode === 'village') act({ t: 'readMail', id: m.id });
        openSheet('letter', { id: m.id });
        if (first) Sound.voice('elodie', m.kind === 'card' ? 'hello' : 'thanks', true);
    }
    function workshopView(s) {
        const atHome = G.mode === 'village';
        let h = `<p class="hint">Turn your finds into keepsakes, gear and treats. Ingredients come from your bag and the chest. ${esc(G.love.name)}'s letters bring the feathers and gems.</p>`;
        h += RECIPES.map((r) => {
            const it = ITEMS[r.out], n = r.n || 1, ok = atHome && Sim.canCraft(G, r) && Sim.craftRoom(G, r);
            const stats = [it.atk ? `Bonk +${it.atk}` : '', it.def ? `Defence +${it.def}` : '', it.heal ? `Heals ${it.heal}` : '', it.energy ? `+${it.energy} ⚡` : '', SWEETHEART.loves.includes(r.out) ? `💝 ${esc(G.love.name)} loves these` : '', LETTER_KINDS.poem.needs === r.out ? 'lets you write poems' : ''].filter(Boolean).join(' · ');
            const need = Object.keys(r.use).map((id) => {
                const have = Sim.spare(G, id), known = !!G.codex[id] || have > 0;
                return `<span class="ing ${have >= r.use[id] ? 'ok' : ''}" title="${known ? esc(ITEMS[id].name) : 'Not found yet'}">${iconHTML(id, !known)}<b>${Math.min(have, r.use[id])}/${r.use[id]}</b><small>${known ? esc(ITEMS[id].name) : '???'}</small></span>`;
            }).join('');
            return `<div class="card recipe"><div class="rc-out">${iconHTML(r.out, false)}<div><b>${esc(it.name)}${n > 1 ? ' ×' + n : ''}</b><br><small>${stats || esc(CATS[it.cat])}</small><br><small class="hint">You have ${Sim.owned(G, r.out)}</small></div></div><div class="rc-in">${need}</div><button class="btn ${ok ? 'primary' : ''}" data-sa="make" data-id="${r.out}" ${ok ? '' : 'disabled'}>🔨 Make</button></div>`;
        }).join('');
        if (!atHome) h = `<p class="warn">The workshop is at home: open it in the village.</p>` + h;
        return [h, `<button class="btn primary" data-sa="close">Close</button>`];
    }
    function postView(s) {
        const L = G.love, atHome = G.mode === 'village', site = Sim.siteOf(G), P = L.parcel;
        let h = `<div class="card love-card"><img class="px" src="${por('elodie')}" alt="${esc(L.name)}"><div><h3>${esc(L.name)} <small>${SWEETHEART.title}</small></h3><p class="hearts">${hearts(Sim.loveHearts(G))}</p><small>Digging at ${esc(site.name)}.</small></div></div>`;
        let f = '';
        const days = (n) => (n <= 1 ? 'tomorrow' : `in ${n} days`);
        if (P) {
            h += P.got ? `<p class="status">✍️ ${esc(L.name)} has your parcel and is writing back. Her letter comes ${days(P.reply - G.day)}.</p>`
                : `<p class="status">📦 Your parcel is on its way to ${esc(site.name)}. It reaches her ${days(P.arrive - G.day)}.</p>`;
        } else if (!atHome) {
            h += `<p class="warn">The post desk is at home: pack a parcel in the village.</p>`;
        } else {
            const pk = (s.pack = (s.pack || []).filter((id) => ITEMS[id]));
            const used = {}; for (const id of pk) used[id] = (used[id] || 0) + 1;
            if (pk.some((id) => Sim.spare(G, id) < used[id])) { s.pack = []; return postView(s); }
            const kinds = Object.keys(LETTER_KINDS);
            if (!s.letter || !Sim.canWrite(G, s.letter)) s.letter = 'miss';
            h += `<div class="cat-h">📦 Pack a parcel</div><div class="parcel" aria-label="Your parcel">${[0, 1, 2].map((i) => pk[i] ? `<button class="islot r${ITEMS[pk[i]].rarity}" data-sa="unpack" data-i="${i}" aria-label="Take ${esc(ITEMS[pk[i]].name)} out of the parcel">${iconHTML(pk[i])}<span class="eq">✕</span></button>` : '<span class="islot empty" aria-hidden="true"></span>').join('')}<small>Up to ${PARCEL_MAX} gifts, or just a letter.</small></div>`;
            if (s.confirm) {
                const wanted = new Set(G.requests.map((q) => q.item));
                const notes = [...new Set(pk)].flatMap((id) => {
                    const it = ITEMS[id], left = Sim.owned(G, id) - used[id];
                    return [wanted.has(id) ? `💌 ${esc(VILLAGERS[G.requests.find((q) => q.item === id).who].name)} asked for the ${esc(it.name)}!` : '', left <= 0 ? `This is your last ${esc(it.name)}.` : '', left <= 0 && it.rarity >= 2 ? `${RARITY[it.rarity]} things are hard to find again.` : ''];
                }).filter(Boolean);
                h += `<div class="sell-confirm" role="group" aria-label="Send the parcel?"><h3>Send this to ${esc(L.name)}?</h3>
                    <p>${pk.length ? andList(pk.map((id) => esc(ITEMS[id].name))) + ', and ' : ''}a letter: <b>${LETTER_KINDS[s.letter].label}</b>. Postage 🌰 ${POSTAGE}. It reaches her ${days(G.residents.includes('pebble') ? 1 : 2)}.</p>
                    ${notes.map((t) => `<p class="warn">${t}</p>`).join('')}
                    <div class="sc-btns"><button class="btn primary" data-sa="sendNo">Keep packing</button><button class="btn danger" data-sa="sendYes">💌 Send it</button></div></div>`;
            } else {
                const ids = [...new Set([...Object.keys(G.inv), ...Object.keys(G.home.store)])].filter((id) => Sim.spare(G, id) > 0)
                    .sort((a, b) => Sim.giftScore(b) - Sim.giftScore(a) || ITEMS[b].rarity - ITEMS[a].rarity || (a < b ? -1 : 1));
                h += ids.length ? `<div class="igrid">${ids.map((id) => {
                    const left = Sim.spare(G, id) - (used[id] || 0), mark = SWEETHEART.loves.includes(id) ? '💝' : SWEETHEART.likes.includes(id) ? '♡' : '';
                    return `<button class="islot r${ITEMS[id].rarity}" data-sa="pack" data-id="${id}" ${left > 0 && pk.length < PARCEL_MAX ? '' : 'disabled'} aria-label="Pack ${esc(ITEMS[id].name)}${mark ? ` (${esc(L.name)} ${mark === '💝' ? 'loves' : 'likes'} these)` : ''}">${iconHTML(id)}<span class="n">${left}</span>${mark ? `<span class="eq">${mark}</span>` : ''}</button>`;
                }).join('')}</div><p class="hint">💝 she loves it · ♡ she likes it. Handmade things from the workshop always make her smile.</p>` : '<p class="hint">Nothing to send yet, but a letter on its own is lovely too.</p>';
                h += `<div class="cat-h">✍️ Your letter</div><div class="letters">${kinds.map((k) => {
                    const K = LETTER_KINDS[k], can = Sim.canWrite(G, k);
                    return `<button class="btn ltr" data-sa="letter" data-id="${k}" aria-pressed="${s.letter === k}" ${can ? '' : 'disabled'}>${K.label}<small>${can ? esc(K.hint) : 'Needs a Feather Quill from the workshop.'}</small></button>`;
                }).join('')}</div>`;
                f += `<button class="btn primary" data-sa="sendAsk" ${G.acorns >= POSTAGE ? '' : 'disabled'}>✉️ Seal &amp; send · 🌰 ${POSTAGE}</button>`;
            }
        }
        const mail = L.mail.slice().sort((a, b) => b.id - a.id);
        h += `<div class="cat-h">💌 Letters (${mail.length})</div>`;
        h += mail.length ? `<div class="mail-list">${mail.map((m) => `<button class="btn mrow ${m.read ? '' : 'new'}" data-sa="readLetter" data-id="${m.id}"><span>${m.read ? '✉️' : '💌'} ${m.kind === 'card' ? 'Postcard' : 'Letter'} from ${esc((DIG_SITES[m.site] || DIG_SITES[0]).name)}<small>Day ${m.day}${m.read ? '' : ' · new!'}${Object.keys(m.items).length ? ' · something inside' : ''}</small></span><span class="mi">${Object.keys(m.encl || {}).slice(0, 3).map((id) => iconHTML(id)).join('')}</span></button>`).join('')}</div>`
            : `<p class="hint">No letters yet. ${esc(L.name)} writes soon after she reaches her dig.</p>`;
        f += `<button class="btn ${f ? '' : 'primary'}" data-sa="close">Close</button>`;
        return [h, f];
    }
    function openRequest(id) {
        const r = G.requests.find((q) => q.id === id);
        if (!r) return;
        openSheet('request', { id, who: r.who });
        if (!r.heard) { r.heard = true; Sound.voice(r.who, 'hello'); }
    }

    // -------------------------------------------------------------- toasts and event reactions
    function toast(text, item = null, big = false) {
        const el = document.createElement('div');
        el.className = 'toast' + (big ? ' big' : '');
        if (item) el.appendChild(icv(item));
        el.appendChild(document.createTextNode(text));
        $('toasts').appendChild(el);
        while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
        setTimeout(() => el.remove(), 3300);
        if (window.A11Y) window.A11Y.announce(text);
    }
    function onEvents(evs) {
        for (const e of evs) {
            if (e.type === 'item') toast(`${e.isNew ? '✨ New! ' : ''}${ITEMS[e.item].name}${e.n > 1 ? ' ×' + e.n : ''}`, e.item, e.isNew);
            else if (e.type === 'chest') toast(`Chest! 🌰 +${e.acorns}`);
            else if (e.type === 'event') toast(`${e.name}: ${e.text}`);
            else if (e.type === 'acorns') toast(`🌰 +${e.n}`);
            else if (e.type === 'rest') toast('You feel rested. ⚡ and ❤️ restored!');
            else if (e.type === 'tired') toast('😴 Too sleepy to gather. Chests still open!');
            else if (e.type === 'bagFull') toast(G.mode === 'village' ? '🎒 Your bag is full! Store things in your 🏡 cottage, or sell or give some.' : '🎒 Your bag is full! Back home, your 🏡 cottage chest can keep things for you.');
            else if (e.type === 'homeFull') toast('📦 The chest is full! Build more room in your cottage, or sell something.');
            else if (e.type === 'stash') toast(e.all ? `📦 Put away ${e.n} thing${e.n > 1 ? 's' : ''}.` : `📦 Stored ${ITEMS[e.item].name}${e.n > 1 ? ' ×' + e.n : ''}.`, e.item || null);
            else if (e.type === 'fetch') toast(`🎒 Packed ${ITEMS[e.item].name}${e.n > 1 ? ' ×' + e.n : ''}.`, e.item);
            else if (e.type === 'mail') toast(`💌 ${e.kind === 'card' ? 'A postcard' : 'A letter'} from ${G.love.name} came today!`, null, true);
            else if (e.type === 'send') toast(`💌 Parcel sent! It reaches ${G.love.name} in ${e.days / 2} day${e.days > 2 ? 's' : ''}.`);
            else if (e.type === 'parcelGot') toast(`📦 Your parcel reached ${G.love.name}. She's writing back!`);
            else if (e.type === 'newSite') toast(`🗺️ ${G.love.name} is packing up for ${DIG_SITES[e.site].name}.`);
            else if (e.type === 'craft') toast(`🔨 Made ${ITEMS[e.item].name}${e.n > 1 ? ' ×' + e.n : ''}!`, e.item);
            else if (e.type === 'homeUp') toast(`🏡 Your cottage now has a ${HOME_LEVELS[e.lvl].name.toLowerCase()}: the chest holds ${e.cap}!`, null, true);
            else if (e.type === 'note') toast(e.text);
            else if (e.type === 'secret') toast('A hidden passage! ✨');
            else if (e.type === 'floor') toast(`Twinkle Hollow B${e.floor}F`);
            else if (e.type === 'stairsHere') toast(e.down ? 'Stairs going down. Press E!' : 'The way up. Press E to climb.');
            else if (e.type === 'milestone') toast('🌸 ' + e.text, null, true);
            else if (e.type === 'friend') toast('💞 ' + e.text, null, true);
            else if (e.type === 'battle') { sub = null; walkQueue = []; }
            else if (e.type === 'battleEnd') sub = null;
            else if (e.type === 'day') dayCard(e);
            else if (e.type === 'tea') pendingAfterDay.push(() => openSheet('tea', { who: e.who, text: e.text }));
            else if (e.type === 'home') { if (!auto) openSheet('home', { found: e.found }); }
            else if (e.type === 'festival') pendingAfterDay.push(() => openSheet('festival'));
            else if (e.type === 'leaveZone' || e.type === 'enter') walkQueue = [];
        }
        if (pendingAfterDay.length && $('daycard').hidden) flushAfterDay();
    }
    function dayCard(e) {
        walkQueue = [];
        const dc = $('daycard');
        $('daycard-n').textContent = 'Day ' + e.day;
        const names = e.visitors.map((v) => VILLAGERS[v].name);
        $('daycard-s').textContent = (e.why === 'nap' ? 'You wake up cozy in your own bed.' : e.why === 'new' ? `Welcome to Hearthbloom, ${G.player.name}!` : names.length ? `${names.join(' and ')} ${names.length > 1 ? 'are' : 'is'} at the square!` : 'Good morning!') + (e.mail ? ` 💌 A letter from ${G.love.name}!` : '');
        if (auto) { dc.hidden = true; return; }
        dc.hidden = false;
        dc.style.animation = 'none'; void dc.offsetWidth; dc.style.animation = '';
        dayCardUntil = performance.now() + 2200;
        setTimeout(() => Sound.play('morning'), 150);
        if (e.visitors.length) { const v = e.visitors[0]; setTimeout(() => { if (G && G.requests.some((r) => r.who === v)) Sound.voice(v, 'hello'); }, 2300); }
    }
    function hideDayCard() { $('daycard').hidden = true; dayCardUntil = 0; flushAfterDay(); }
    function flushAfterDay() { const q = pendingAfterDay.splice(0); for (const f of q) f(); }
    $('daycard').addEventListener('click', hideDayCard);

    return { render, bar, openSheet, closeSheet, get sheet() { return sheetKind; }, get state() { return sheetState; }, toast, onEvents, openRequest, openMail, doAct, hideDayCard, paintIcons, onStairs, fillSheet };
})();

// ------------------------------------------------------------------ character creator (also the wardrobe)
const Creator = (() => {
    let look = null, mode = 'new', name = '';
    const SW = { skin: Art.SKIN, hairColor: Art.HAIR, outfitColor: Art.OUTFIT };
    const LABEL = { skin: 'Skin', hairStyle: 'Hair', hairColor: 'Hair colour', eyes: 'Eyes', outfit: 'Outfit', outfitColor: 'Outfit colour', acc: 'Accessory', pet: 'Companion' };
    function open(m) {
        mode = m;
        look = m === 'edit' && G ? { ...G.player.look } : randomLook();
        name = m === 'edit' && G ? G.player.name : ['Wren', 'Clover', 'Bean', 'Juno', 'Maple', 'Pippa', 'Rowan', 'Sunny'][Math.floor(Math.random() * 8)];
        $('creator-h').textContent = m === 'edit' ? '👗 Wardrobe' : 'Who are you?';
        $('cr-ok').textContent = m === 'edit' ? 'Save look' : 'Begin!';
        $('cr-name').value = name;
        $('cr-love').value = m === 'edit' && G ? G.love.name : SWEETHEART.name;
        $('creator').hidden = false;
        build();
        $('cr-name').focus({ preventScroll: true });
    }
    function randomLook() { const o = {}; for (const k of LOOK_KEYS) o[k] = Math.floor(Math.random() * LOOK_OPTS[k].length); return o; }
    function build() {
        $('cr-opts').innerHTML = LOOK_KEYS.map((k) => `<div class="opt"><b>${LABEL[k]}</b><button class="btn" data-k="${k}" data-d="-1" aria-label="Previous ${LABEL[k]}">◀</button><span class="val" id="cv-${k}"></span><button class="btn" data-k="${k}" data-d="1" aria-label="Next ${LABEL[k]}">▶</button></div>`).join('');
        draw();
    }
    function draw() {
        for (const k of LOOK_KEYS) $('cv-' + k).innerHTML = (SW[k] ? `<span class="sw" style="background:${SW[k][look[k]]}"></span>` : '') + LOOK_OPTS[k][look[k]];
        const big = $('cr-big').getContext('2d');
        big.clearRect(0, 0, 32, 32); big.drawImage(Art.chibi(look, 32, 2, 0), 0, 0);
        const t = Math.floor(performance.now() / 300) % 2;
        const w = $('cr-walk').getContext('2d'); w.clearRect(0, 0, 16, 16); w.drawImage(Art.chibi(look, 16, 2, t), 0, 0);
        const sd = $('cr-side').getContext('2d'); sd.clearRect(0, 0, 16, 16); sd.drawImage(Art.chibi(look, 16, 1, t), 0, 0);
        const p = $('cr-pet').getContext('2d'); p.clearRect(0, 0, 12, 12); p.drawImage(Art.pet(look.pet, t), 0, 0);
    }
    $('cr-opts').addEventListener('click', (e) => {
        const b = e.target.closest('[data-k]');
        if (!b) return;
        const k = b.dataset.k, n = LOOK_OPTS[k].length;
        look[k] = (look[k] + +b.dataset.d + n) % n;
        Sound.play('blip');
        draw();
    });
    $('cr-random').addEventListener('click', () => { look = randomLook(); Sound.play('blip'); draw(); });
    $('cr-cancel').addEventListener('click', () => { $('creator').hidden = true; if (mode === 'new' && !G) $('title').hidden = false; });
    $('cr-ok').addEventListener('click', () => {
        const nm = $('cr-name').value, love = $('cr-love').value;
        $('creator').hidden = true;
        if (mode === 'new') {
            G = Sim.newGame((Date.now() % 1e9) | 0);
            $('title').hidden = true;
            act({ t: 'create', name: nm, look, love });
        } else act({ t: 'look', name: nm, look, love });
    });
    setInterval(() => { if (!$('creator').hidden) draw(); }, 300);
    return { open, get look() { return look; } };
})();

// ------------------------------------------------------------------ title
function toTitle() {
    G = null;
    $('title').hidden = false;
    $('topbar').hidden = true;
    $('btn-continue').hidden = !store.read(SAVE_KEY);
    $('panel').innerHTML = '';
    $('maplayer').hidden = true;
    $('dpad').hidden = true; $('abtn').hidden = true;
    Sound.setTheme('village');
    const b = $('title').querySelector('.btn.primary:not([hidden])');
    b && b.focus({ preventScroll: true });
}
$('titleimg').src = MEDIA.title || '';
$('version').textContent = 'v' + VERSION;
$('title-menu').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    Sound.init();
    Sound.play('click');
    const a = b.dataset.act;
    if (a === 'continue') {
        const g = loadSave();
        if (!g) { UI.toast('That save could not be read.'); return; }
        G = g;
        $('title').hidden = true;
        UI.render();
        Sound.setTheme(themeFor());
    } else if (a === 'new') {
        if (store.read(SAVE_KEY)) UI.openSheet('confirm', { title: 'Start a new game?', text: 'Your saved village will be replaced when you begin.', yes: 'Start fresh', onYes: 'newgame' });
        else { $('title').hidden = true; Creator.open('new'); }
    } else if (a === 'help') UI.openSheet('help');
    else if (a === 'settings') UI.openSheet('settings');
});

// ------------------------------------------------------------------ layout: the canvas in whole pixels where it can be
function layout() {
    const vv = window.visualViewport;
    const w = Math.round(vv ? vv.width : innerWidth), h = Math.round(vv ? vv.height : innerHeight);
    const wide = w >= 760 && w / h >= 1.2;
    document.body.classList.toggle('wide', wide);
    document.body.classList.toggle('narrow', w < 560);
    const barH = $('topbar').hidden ? 0 : $('topbar').offsetHeight;
    const dpr = window.devicePixelRatio || 1;
    let aw, ah;
    if (wide) { aw = w - 340 - 20; ah = h - barH - 20; }
    else { aw = w - 16; ah = Math.max(140, Math.min((h - barH) * 0.58, h - barH - 230)); }
    const fit = Math.max(0.5, Math.min(aw / 320, ah / 192));
    const k = Math.floor(fit * dpr);
    const s = k >= 1 && k / dpr >= fit * 0.86 ? k / dpr : fit;
    const cw = Math.round(320 * s), ch = Math.round(192 * s);
    const cvs = $('view');
    cvs.style.width = cw + 'px'; cvs.style.height = ch + 'px';
    const st = $('stage');
    if (wide) { st.style.height = ''; }
    else st.style.height = (ch + 16) + 'px';
    // the map keeps its own picture's shape, at its own full resolution, scaled by the browser with nearest-neighbour
    const sw = wide ? w - 340 : w, sh = wide ? h - barH : ch + 16;
    const ma = 1376 / 768;
    let mw = sw - 16, mh = mw / ma;
    if (mh > sh - 16) { mh = sh - 16; mw = mh * ma; }
    $('mapframe').style.width = Math.round(mw) + 'px';
    $('mapframe').style.height = Math.round(mh) + 'px';
}
window.addEventListener('resize', layout);
window.visualViewport && window.visualViewport.addEventListener('resize', layout);

// ------------------------------------------------------------------ input
const KEYS = new Set();
const NO_SCROLL = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
function moveFor(code) {
    if (!G) return null;
    if (G.mode === 'outdoor') {
        const d = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 }[code];
        return d === undefined ? null : { t: 'move', dir: d };
    }
    if (G.mode === 'dungeon') {
        return ({ ArrowUp: { t: 'step', rel: 'f' }, KeyW: { t: 'step', rel: 'f' }, ArrowDown: { t: 'step', rel: 'b' }, KeyS: { t: 'step', rel: 'b' },
            ArrowLeft: { t: 'turn', s: -1 }, KeyA: { t: 'turn', s: -1 }, ArrowRight: { t: 'turn', s: 1 }, KeyD: { t: 'turn', s: 1 },
            KeyZ: { t: 'step', rel: 'l' }, KeyX: { t: 'step', rel: 'r' } })[code] || null;
    }
    return null;
}
function overlayOpen() { return !$('sheet').hidden || !$('creator').hidden || !$('title').hidden; }
function focusMove(root, dir) {
    const list = [...root.querySelectorAll('button:not([disabled]):not([hidden]), [role=button], select, input')].filter((b) => b.offsetWidth || b.offsetHeight);
    if (!list.length) return;
    const i = list.indexOf(document.activeElement);
    list[(i + dir + list.length) % list.length].focus();
}
window.addEventListener('keydown', (e) => {
    Sound.init();
    const tag = e.target && e.target.tagName;
    const typing = tag === 'INPUT' && e.target.type !== 'checkbox' && e.target.type !== 'range';
    if ((tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') && e.code !== 'Escape') {
        if (typing && e.code === 'Enter' && !$('creator').hidden) { $('cr-ok').click(); e.preventDefault(); }
        return;
    }
    const onButton = tag === 'BUTTON' || (e.target && e.target.getAttribute && e.target.getAttribute('role') === 'button');
    if (NO_SCROLL.includes(e.code) && !(e.code === 'Space' && onButton)) e.preventDefault();
    if (!$('daycard').hidden) { if (!e.repeat) UI.hideDayCard(); return; }
    if (e.code === 'KeyN' && !e.repeat) { settings.mute = !settings.mute; saveSettings(); UI.bar(); return; }
    // screens and sheets: arrows move focus, Escape closes, Enter/Space press the focused button
    if (overlayOpen()) {
        if (e.code === 'Escape') { if (!$('sheet').hidden) UI.closeSheet(); else if (!$('creator').hidden) $('cr-cancel').click(); return; }
        const root = !$('sheet').hidden ? $('sheet') : !$('creator').hidden ? $('creator') : $('title');
        if (e.code === 'ArrowDown' || e.code === 'ArrowRight') focusMove(root, 1);
        else if (e.code === 'ArrowUp' || e.code === 'ArrowLeft') focusMove(root, -1);
        else if ((e.code === 'Space' || e.code === 'Enter') && !onButton) { const b = root.querySelector('.sheet-foot .primary, .btn.primary:not([hidden])'); if (b) { e.preventDefault(); b.click(); } }
        return;
    }
    if (!G || e.repeat && !moveFor(e.code)) return;
    if (e.code === 'Escape') { if (sub) { sub = null; UI.render(); } else UI.openSheet('menu'); return; }
    const m = G.mode;
    const mv = moveFor(e.code);
    if (mv) { KEYS.add(e.code); if (!e.repeat) { walkQueue = []; latched = mv; } return; }
    if (e.code === 'KeyB') { UI.openSheet('bag'); return; }
    if (e.code === 'KeyC') { UI.openSheet('codex'); return; }
    if (m === 'village') {
        if (e.code === 'ArrowDown' || e.code === 'ArrowRight') focusMove($('panel'), 1);
        else if (e.code === 'ArrowUp' || e.code === 'ArrowLeft') focusMove($('panel'), -1);
        else if ((e.code === 'Space' || e.code === 'Enter') && !onButton) UI.doAct(G.phase === 'morning' ? 'setOut' : 'sleep');
        else if (e.code === 'KeyE' && G.requests.length) UI.openRequest(G.requests[0].id);
        else if (e.code === 'KeyM') UI.doAct('market');
        else if (e.code === 'KeyH') UI.doAct('cottage');
    } else if (m === 'map') {
        const n = { Digit1: 'forest', Digit2: 'beach', Digit3: 'castle', Digit4: 'dungeon' }[e.code];
        if (n) UI.doAct(G.unlocked.includes(n) ? 'travel' : 'locked', n);
        else if (e.code === 'KeyH') UI.doAct('home');
        else if (e.code === 'ArrowDown' || e.code === 'ArrowRight') focusMove($('panel'), 1);
        else if (e.code === 'ArrowUp' || e.code === 'ArrowLeft') focusMove($('panel'), -1);
    } else if (m === 'dungeon') {
        if (e.code === 'KeyE' || ((e.code === 'Space' || e.code === 'Enter') && !onButton)) { if (UI.onStairs()) act({ t: 'stairs' }); }
        else if (e.code === 'KeyM') UI.openSheet('dunmap');
    } else if (m === 'battle') {
        const B = G.battle;
        if (B.over) { if (['Space', 'Enter', 'KeyE'].includes(e.code) && !onButton) UI.doAct('continue'); return; }
        const n = { Digit1: 'bonk', Digit2: 'item', Digit3: 'befriend', Digit4: 'flee' }[e.code];
        if (n && !sub) UI.doAct(n);
        else if (sub && /^Digit[1-9]$/.test(e.code)) { const b = $('panel').querySelectorAll('[data-act="eat"],[data-act="giveTreat"]')[+e.code.slice(5) - 1]; if (b) b.click(); }
        else if (e.code === 'ArrowDown' || e.code === 'ArrowRight') focusMove($('panel'), 1);
        else if (e.code === 'ArrowUp' || e.code === 'ArrowLeft') focusMove($('panel'), -1);
        else if (e.code === 'KeyE' && !onButton) UI.doAct('bonk');
    }
});
window.addEventListener('keyup', (e) => KEYS.delete(e.code));
window.addEventListener('blur', () => { KEYS.clear(); padHeld = null; });
window.addEventListener('pointerdown', (e) => {
    Sound.init();
    if (e.pointerType === 'touch' && !touchUsed) { touchUsed = true; if (G) UI.render(); }
}, { capture: true });
$('btn-mute').addEventListener('click', () => { Sound.init(); settings.mute = !settings.mute; saveSettings(); UI.bar(); });
$('btn-menu').addEventListener('click', () => UI.openSheet('menu'));

// d-pad: acts on finger-down, repeats while held
let padHeld = null;
function padCmd(k) {
    if (!G) return null;
    if (G.mode === 'outdoor') return { t: 'move', dir: { up: 0, right: 1, down: 2, left: 3 }[k] };
    if (G.mode === 'dungeon') return { up: { t: 'step', rel: 'f' }, down: { t: 'step', rel: 'b' }, left: { t: 'turn', s: -1 }, right: { t: 'turn', s: 1 }, sl: { t: 'step', rel: 'l' }, sr: { t: 'step', rel: 'r' } }[k];
    return null;
}
for (const b of document.querySelectorAll('#dpad .dbtn')) {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); const c = padCmd(b.dataset.k); if (c) { walkQueue = []; latched = c; padHeld = b.dataset.k; } try { b.setPointerCapture(e.pointerId); } catch { /* synthetic */ } });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => { if (padHeld === b.dataset.k) padHeld = null; });
}
$('abtn').addEventListener('pointerdown', (e) => { e.preventDefault(); act({ t: 'stairs' }); });

// canvas taps: talk to villagers, walk outdoors
$('view').addEventListener('click', (e) => {
    if (!G) return;
    const r = $('view').getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * View.W, y = ((e.clientY - r.top) / r.height) * View.H;
    if (G.mode === 'village') {
        const p = View.hitVillage(G, x, y);
        if (p && p.mail) { if (Sim.unread(G)) UI.openMail(); else UI.openSheet('cottage', { tab: 'post' }); }
        else if (p && p.home) UI.openSheet('cottage');
        else if (p && p.req) UI.openRequest(p.req.id);
        else if (p) { UI.openSheet('villager', { who: p.who }); Sound.voice(p.who, 'hello'); }
    } else if (G.mode === 'outdoor') {
        const t = View.tileAt(x, y);
        const path = Sim.outdoorPath(G, t.x, t.y);
        if (path && path.length) { walkQueue = path; latched = null; }
        else if (path === null) Sound.play('bump');
    } else if (G.mode === 'dungeon') {
        // tap the left or right third to turn, the middle to step
        const c = x < View.W / 3 ? { t: 'turn', s: -1 } : x > (View.W * 2) / 3 ? { t: 'turn', s: 1 } : { t: 'step', rel: 'f' };
        latched = c;
    } else if (G.mode === 'battle' && G.battle.over) UI.doAct('continue');
});
for (const p of document.querySelectorAll('.pin')) {
    p.addEventListener('click', () => {
        if (!G || G.mode !== 'map') return;
        const z = p.dataset.zone;
        if (z === 'village') UI.doAct('home');
        else UI.doAct(G.unlocked.includes(z) ? (z === 'dungeon' && G.dun.maxFloor > 1 ? 'floors' : 'travel') : 'locked', z);
    });
}

// ------------------------------------------------------------------ the loop
let last = performance.now();
let botT = 0;
const bot = Sim.makeBot(7);
function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (dayCardUntil && now > dayCardUntil) UI.hideDayCard();
    if (G) {
        // movement: one step at a time, never lost, never merged
        if (!overlayOpen() && $('daycard').hidden && (G.mode === 'outdoor' || G.mode === 'dungeon')) {
            for (let k = 0; k < FAST; k++) {
                if (View.busy()) break;
                if (latched) { const c = latched; latched = null; act(c); lastMoveT = now; }
                else if (walkQueue.length) { act({ t: 'move', dir: walkQueue.shift() }); lastMoveT = now; }
                else {
                    let held = null;
                    for (const c of KEYS) { held = moveFor(c); if (held) break; }
                    if (!held && padHeld) held = padCmd(padHeld);
                    if (held && now - lastMoveT > 140) { act(held); lastMoveT = now; }
                    break;
                }
                if (G.mode !== 'outdoor' && G.mode !== 'dungeon') { walkQueue = []; break; }
            }
        } else if (G.mode !== 'outdoor' && G.mode !== 'dungeon') { latched = null; walkQueue = []; }
        if (auto) {
            if (!$('sheet').hidden) UI.closeSheet();
            $('daycard').hidden = true; dayCardUntil = 0;
            botT += dt * FAST;
            for (let k = 0; k < FAST && botT > 0.05; k++) { botT -= 0.05; if (View.busy() && FAST === 1) break; act(Sim.botCmd(G, bot)); }
        }
        View.frame(G, dt);
        Sound.setTheme(themeFor());
    } else View.frame({ mode: 'title' }, dt);
    requestAnimationFrame(tick);
}

// ------------------------------------------------------------------ boot
View.init($('view'));
layout();
toTitle();
$('btn-continue').hidden = !store.read(SAVE_KEY);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
window.addEventListener('pagehide', save);
// ☁️ Cloud Save is set up by dev/src/cloud.js (a module, so it runs after this script): it needs these, and fills in .ui and
// .available (false on hosts where sign-in can't come back, such as an itch.io build)
window.hbCloud = { flush: save, version: VERSION, key: SAVE_KEY, ui: null, available: false };
requestAnimationFrame(tick);
new ResizeObserver(layout).observe(document.body);
const _render = UI.render;
// the top bar's height changes the canvas size: lay out again after every render that shows or hides it
UI.render = () => { const was = $('topbar').hidden; _render(); if (was !== $('topbar').hidden) layout(); };

if (DEBUG) {
    window.__hb = {
        get G() { return G; }, seen, Sim, View, Sound, UI, MEDIA, settings, ITEMS,
        act, busy: () => View.busy() || (G && G.events.length > 0),
        start(seed = 1, look) { G = Sim.newGame(seed); $('title').hidden = true; $('creator').hidden = true; act({ t: 'create', name: 'Tester', look }); UI.hideDayCard(); return G; },
        load(data) { G = Sim.deserialize(data); $('title').hidden = true; UI.render(); return G; },
        auto(on = true) { auto = on; },
        get walkQueue() { return walkQueue; },
    };
}
