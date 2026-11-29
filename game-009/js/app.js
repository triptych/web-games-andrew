import { VERSION, ABILITY_DEFS, CLASS_ABILITIES, SHOP_ITEMS } from './config.js';
import { newGame, importLegacy, choices, actor, act } from './sim/game.js';
import { initAudio, toggleSound, isSoundEnabled, playMenuSelect, playPhysicalHit, playHeal, playVictoryFanfare } from './sounds.js';

const KEY = 'emberCrown_save_v2', OLD_KEY = 'emberCrown_save_v1';
const $ = id => document.getElementById(id);
let game = null, pending = null, storageAvailable = true, keyboardNavigation = false, autoBattle = false, autoTimer = 0;
const images = { warrior: 'warrior_1', mage: 'wizard_1', healer: 'healer_1', rogue: 'rogue_1',
    goblin: 'goblin_1', skeleton: 'skeleton_1', orc: 'orc_1', darkElf: 'dark_elf_1',
    golem: 'stone_golem_1', dragon: 'dragon_boss_1', lichKing: 'lich_king_1' };
const image = id => `img/${images[id]}.png`;
const seed = () => Math.floor(Math.random() * 4294967296);

function read(key) {
    try { return localStorage.getItem(key); }
    catch (e) { storageAvailable = false; $('notice').textContent = 'Storage is unavailable; progress cannot be saved.'; return null; }
}
function save() {
    try { localStorage.setItem(KEY, JSON.stringify(game)); storageAvailable = true; }
    catch (e) { storageAvailable = false; $('notice').textContent = 'Could not save progress; this journey will not persist.'; }
}
function title() {
    clearTimeout(autoTimer);
    $('game').hidden = true; $('title').hidden = false;
    $('version').textContent = `v${VERSION}`;
    $('continue').hidden = !read(KEY);
    $('import').hidden = !read(OLD_KEY);
}
function begin(g) {
    game = g; pending = null; $('title').hidden = true; $('game').hidden = false;
    save(); render();
}
function startAudio() {
    try { initAudio(); } catch (e) { console.warn('Audio unavailable:', e); $('notice').textContent = 'Audio is unavailable in this browser.'; }
}
function button(text, fn, disabled = false) {
    const b = document.createElement('button');
    b.textContent = text; b.disabled = disabled; b.addEventListener('click', fn);
    return b;
}
function dispatch(cmd) {
    const before = game.phase;
    const oldHp = [...(game.party || []), ...(game.battle?.enemies || [])].map(u => ({ id: u.id || u.classId, hp: u.hp }));
    if (!act(game, cmd)) { $('notice').textContent = 'That action is not available.'; return; }
    pending = null; $('notice').textContent = storageAvailable ? '' : 'Storage is unavailable; progress cannot be saved.';
    if (game.phase === 'victory' && before !== 'victory') playVictoryFanfare();
    else if (cmd.type === 'ability') cmd.id.startsWith('cure') ? playHeal() : playPhysicalHit();
    else playMenuSelect();
    save(); render(); showCombatFeedback(oldHp);
    if (keyboardNavigation) $('scene').querySelector('.actions button:not(:disabled)')?.focus();
}
function showCombatFeedback(oldHp) {
    if (!game.battle) return;
    for (const u of [...game.party, ...game.battle.enemies]) {
        const id = u.id || u.classId, old = oldHp.find(o => o.id === id);
        if (!old || old.hp === u.hp) continue;
        const card = $('scene').querySelector(`[data-unit="${id}"]`); if (!card) continue;
        const delta = u.hp - old.hp; card.classList.remove('hit','healed'); void card.offsetWidth; card.classList.add(delta < 0 ? 'hit' : 'healed');
        const pop = document.createElement('span'); pop.className = `damage-float${delta > 0 ? ' heal' : ''}`; pop.textContent = `${delta > 0 ? '+' : ''}${delta}`; card.append(pop); setTimeout(() => pop.remove(), 900);
    }
}
function scheduleAuto() {
    clearTimeout(autoTimer);
    if (!autoBattle || game?.phase !== 'battle' || pending || !$('overlay').hidden || $('game').hidden) return;
    autoTimer = setTimeout(() => {
        if (!game || game.phase !== 'battle') return;
        const p = actor(game); if (!p) return;
        const enemies = game.battle.enemies.filter(e => e.hp > 0), allies = game.party.filter(u => u.hp > 0);
        let cmd = { type: 'attack', target: enemies[0]?.id };
        const missing = allies.filter(u => u.hp < u.maxHp * .62).sort((a,b) => a.hp/a.maxHp - b.hp/b.maxHp);
        if (p.classId === 'healer' && p.mp >= 24 && missing.length >= 2) cmd = {type:'ability',id:'cureAll'};
        else if (p.classId === 'healer' && p.mp >= 12 && missing.length) cmd = {type:'ability',id:'cure',target:missing[0].classId};
        else if (p.classId === 'mage' && p.mp >= 22 && enemies.length > 1) cmd = {type:'ability',id:'blizzard'};
        else if (p.classId === 'mage' && p.mp >= 18) cmd = {type:'ability',id:'fireball',target:enemies[0]?.id};
        else if (p.classId === 'rogue' && p.mp >= 12) cmd = {type:'ability',id:'doubleStrike',target:enemies[0]?.id};
        else if (p.classId === 'warrior' && p.mp >= 8) cmd = {type:'ability',id:'powerSlash',target:enemies[0]?.id};
        if (cmd.target === undefined && cmd.type === 'attack') return;
        dispatch(cmd);
    }, 520);
}
function renderParty() {
    const el = $('party'); el.replaceChildren();
    const heading = document.createElement('h2'); heading.textContent = 'The fellowship'; el.append(heading);
    for (const p of game.party) {
        const row = document.createElement('div'); row.className = 'member'; row.dataset.unit = p.classId;
        const img = document.createElement('img'); img.src = image(p.classId); img.alt = '';
        const details = document.createElement('div');
        const title = document.createElement('strong'); title.textContent = `${p.name} · Lv ${p.level}${p.hp <= 0 ? ' · KO' : ''}`;
        const hp = document.createElement('div'); hp.className = 'small'; hp.textContent = `HP ${p.hp}/${p.maxHp}`;
        const hpBar = document.createElement('div'); hpBar.className = 'bar'; const h = document.createElement('span'); h.style.width = `${100 * p.hp / p.maxHp}%`; hpBar.append(h);
        const mp = document.createElement('div'); mp.className = 'small'; mp.textContent = `MP ${p.mp}/${p.maxMp}`;
        const mpBar = document.createElement('div'); mpBar.className = 'bar mana'; const m = document.createElement('span'); m.style.width = `${100 * p.mp / p.maxMp}%`; mpBar.append(m);
        details.append(title, hp, hpBar, mp, mpBar);
        const statuses = [...p.statusEffects.map(s => s.type), ...Object.keys(p.buffs || {}).filter(k => p.buffs[k] > 0 && k !== 'defending')];
        if (statuses.length) { const status = document.createElement('div'); status.className = 'small status-tag'; status.textContent = statuses.join(' · '); details.append(status); }
        row.append(img, details); el.append(row);
    }
}
function render() {
    $('resources').textContent = `Gold ${game.gold}  ·  Lives ${game.lives}  ·  Score ${game.score}  ·  Journey ${Math.round(game.ngPlusMultiplier * 100)}%`;
    renderParty();
    const scene = $('scene'); scene.replaceChildren();
    const heading = document.createElement('h2');
    heading.textContent = ({ map: 'The journey', shop: 'Travelling merchant', battle: 'Battle', victory: 'Victory', defeat: 'Defeat', gameover: 'Journey ended', won: 'The Crown restored' })[game.phase];
    scene.append(heading);
    if (game.phase === 'map') {
        const map = document.createElement('div'); map.className = 'map-columns';
        const available = choices(game);
        for (let col = 1; col <= 6; col++) {
            const column = document.createElement('div'); column.className = 'map-col';
            for (const n of game.mapGraph.nodes.filter(n => n.col === col)) {
                const node = document.createElement('div');
                node.className = `map-node${n.id === game.currentNodeId ? ' current' : ''}${available.includes(n) ? ' reachable' : ''}`;
                node.textContent = n.type === 'boss' ? 'Boss' : n.label; column.append(node);
            }
            map.append(column);
        }
        scene.append(map);
    }
    if (game.phase === 'battle' || game.phase === 'victory' || game.phase === 'defeat') {
        const field = document.createElement('div'); field.className = 'fighters';
        for (const e of game.battle.enemies) {
            const unit = document.createElement('div'); unit.className = `fighter${e.hp <= 0 ? ' ko' : ''}`; unit.dataset.unit = e.id;
            const img = document.createElement('img'); img.src = image(e.type); img.alt = '';
            const label = document.createElement('div'); label.textContent = `${e.name} · ${e.hp}/${e.maxHp} HP`;
            const track = document.createElement('div'); track.className = 'hp-track'; const fill = document.createElement('i'); fill.style.width = `${100*e.hp/e.maxHp}%`; track.append(fill);
            unit.append(img, label, track); field.append(unit);
        }
        scene.append(field);
    }
    const message = document.createElement('p'); message.className = 'message'; message.textContent = game.message; scene.append(message);
    const actions = document.createElement('div'); actions.className = 'buttons actions'; scene.append(actions);
    if (game.phase === 'map') {
        for (const n of choices(game)) actions.append(button(`${n.label}${n.region ? ` · ${n.region}` : ''}`, () => dispatch({ type: 'travel', id: n.id })));
    } else if (game.phase === 'shop') {
        for (const [id, item] of Object.entries(SHOP_ITEMS)) actions.append(button(`${item.name} · ${item.cost}G (×${game.inventory[id] || 0})`, () => dispatch({ type: 'buy', id }), game.gold < item.cost));
        actions.append(button('Leave', () => dispatch({ type: 'leave' })));
    } else if (game.phase === 'battle') {
        const p = actor(game);
        const label = document.createElement('h3'); label.textContent = pending ? `Choose ${pending.kind === 'attack' || (pending.kind === 'ability' && ABILITY_DEFS[pending.id].target.includes('enem')) ? 'an enemy' : 'a hero'}` : `${p.name}'s turn`;
        scene.insertBefore(label, actions);
        if (pending) {
            const isEnemy = pending.kind === 'attack' || (pending.kind === 'ability' && ABILITY_DEFS[pending.id].target === 'enemy');
            const targets = isEnemy ? game.battle.enemies.filter(e => e.hp > 0) : game.party.filter(u => pending.kind === 'item' && pending.id === 'revive' ? u.hp <= 0 : u.hp > 0);
            for (const t of targets) actions.append(button(`${t.name} · ${t.hp}/${t.maxHp} HP`, () => dispatch({ type: pending.kind, id: pending.id, target: t.id || t.classId })));
            actions.append(button('Back', () => { pending = null; render(); }));
        } else {
            actions.append(button('Attack', () => { pending = {kind:'attack'}; render(); }));
            for (const id of CLASS_ABILITIES[p.classId]) {
                if (id === 'attack') continue;
                const ability = ABILITY_DEFS[id];
                actions.append(button(`${ability.name}${ability.mp ? ` · ${ability.mp} MP` : ''}`, () => {
                    if (ability.target === 'allEnemies' || ability.target === 'allAllies') dispatch({ type: 'ability', id });
                    else { pending = { kind: 'ability', id }; render(); if (keyboardNavigation) $('scene').querySelector('.actions button:not(:disabled)')?.focus(); }
                }, p.mp < ability.mp));
            }
            actions.append(button('Defend', () => dispatch({ type: 'defend' })));
            for (const [id, item] of Object.entries(SHOP_ITEMS)) if (game.inventory[id]) actions.append(button(`${item.name} ×${game.inventory[id]}`, () => { pending = { kind: 'item', id }; render(); if (keyboardNavigation) $('scene').querySelector('.actions button:not(:disabled)')?.focus(); }));
            actions.append(button('Flee', () => dispatch({ type: 'flee' }), game.battle.index >= 10));
        }
    } else if (game.phase === 'victory') actions.append(button('Continue', () => dispatch({ type: 'continue' })));
    else if (game.phase === 'defeat') actions.append(button('Retry battle', () => dispatch({ type: 'retry' })));
    else if (game.phase === 'won') actions.append(button('New Game+', () => dispatch({ type: 'newPlus' })), button('Title', title));
    else if (game.phase === 'gameover') actions.append(button('Title', title));
    $('auto').textContent = `Auto battle: ${autoBattle ? 'on' : 'off'}`; $('auto').setAttribute('aria-pressed', String(autoBattle));
    scheduleAuto();
}
$('new').addEventListener('click', () => { startAudio(); begin(newGame(seed())); });
$('continue').addEventListener('click', () => {
    startAudio();
    try {
        const data = JSON.parse(read(KEY));
        if (!data || data.format !== 2 || !data.party || !data.mapGraph) throw new Error('Invalid save.');
        begin(data);
    } catch (e) { console.warn('Could not load save:', e); $('notice').textContent = 'Could not load this save. Start a new journey or import an old save.'; }
});
$('import').addEventListener('click', () => {
    startAudio();
    try { begin(importLegacy(JSON.parse(read(OLD_KEY)), seed())); }
    catch (e) { console.warn('Could not import old save:', e); $('notice').textContent = 'Could not import the old save; it has not been changed.'; }
});
$('mute').addEventListener('click', () => { toggleSound(); $('mute').textContent = `Sound: ${isSoundEnabled() ? 'on' : 'off'}`; $('mute').setAttribute('aria-pressed', String(!isSoundEnabled())); });
$('mute').setAttribute('aria-pressed', String(!isSoundEnabled()));
$('auto').addEventListener('click', () => { autoBattle = !autoBattle; render(); });
$('quit').addEventListener('click', () => { save(); title(); });
$('pause').addEventListener('click', () => openOverlay('Paused', '<p>Your journey is saved after every action.</p>', [['Resume', closeOverlay], ['Save & title', () => { closeOverlay(); save(); title(); }]]));
$('help').addEventListener('click', () => openOverlay('How to play', '<p>Choose a path on the journey map. In battle, select a hero’s action, then choose a target when asked. Abilities spend MP; items are shared by the party. Defend to reduce incoming damage. Auto battle chooses attacks, stronger skills, and healing for you.</p><p><b>Keyboard:</b> Tab to move between buttons, Enter or Space to select, Escape to cancel a target or close this panel. Press P to pause.</p><p><b>Mobile:</b> Tap the large action buttons. Scroll the page when needed; the party status stays below the battle scene.</p>', [['Got it', closeOverlay]]));
$('close-overlay').addEventListener('click', closeOverlay);
function openOverlay(title, html, actions) {
    clearTimeout(autoTimer);
    $('overlay-title').textContent = title; $('overlay-content').innerHTML = html; const el = $('overlay-actions'); el.replaceChildren();
    for (const [text, fn] of actions) el.append(button(text, fn)); $('game').inert = true; $('overlay').hidden = false; $('close-overlay').focus();
}
function closeOverlay() { $('overlay').hidden = true; $('game').inert = false; $('help').focus(); scheduleAuto(); }
document.addEventListener('keydown', e => {
    keyboardNavigation = true;
    if (e.key.startsWith('Arrow')) {
        const group = !$('overlay').hidden ? $('overlay') : (document.activeElement.closest('.buttons') || $('scene').querySelector('.actions'));
        const controls = [...(group?.querySelectorAll('button:not(:disabled)') || [])];
        if (controls.length) { e.preventDefault(); const at = controls.indexOf(document.activeElement); const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1; controls[(at + step + controls.length) % controls.length].focus(); return; }
    }
    if (e.key === 'Escape' && !$('overlay').hidden) { closeOverlay(); return; }
    if (e.key === 'Escape' && pending) { pending = null; render(); $('scene').querySelector('.actions button:not(:disabled)')?.focus(); }
    else if ((e.key.toLowerCase() === 'p' || e.key === 'Escape') && game && !$('game').hidden && $('overlay').hidden) { $('pause').click(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && game && !$('game').hidden) { clearTimeout(autoTimer); save(); if (game.phase === 'battle' && $('overlay').hidden) $('pause').click(); } });
document.addEventListener('pointerdown', () => { keyboardNavigation = false; });
title();
