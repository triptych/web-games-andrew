import { VERSION, ABILITY_DEFS, CLASS_ABILITIES, SHOP_ITEMS } from './config.js';
import { newGame, importLegacy, choices, actor, act } from './sim/game.js';
import {
    initAudio, setSoundEnabled, toggleSound, isSoundEnabled,
    playMenuMove, playMenuSelect, playMenuBack,
    playWarriorHit, playMageHit, playHealerHit, playRogueHit, playPhysicalHit,
    playMagicCast, playFireSpell, playIceSpell, playHealerMagic,
    playStatusBuff, playStatusDebuff, playHeal, playHealAll,
    playEnemyAttack, playEnemyMagic, playDamageHit,
    playPartyKO, playEnemyDeath, playVictoryFanfare, playLevelUp,
    playPoison, playBuffApply, playBattleStart, playGameOver,
    playItemUse, playItemHeal, playItemMana, playItemRevive, playItemCure, playRun
} from './sounds.js';

const KEY = 'emberCrown_save_v2', OLD_KEY = 'emberCrown_save_v1';
const $ = id => document.getElementById(id);
let game = null, pending = null, storageAvailable = true, keyboardNavigation = false, autoBattle = false, autoTimer = 0, lastFocusedEl = null;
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
function announce(msg) {
    let el = $('sr-status');
    if (!el) {
        el = document.createElement('div');
        el.id = 'sr-status';
        el.setAttribute('role', 'status');
        el.setAttribute('aria-live', 'polite');
        el.setAttribute('aria-atomic', 'true');
        el.style.cssText = 'position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;';
        document.body.append(el);
    }
    el.textContent = '';
    if (msg) requestAnimationFrame(() => { el.textContent = msg; });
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
    try { initAudio(); setSoundEnabled(isSoundEnabled()); } catch (e) { console.warn('Audio unavailable:', e); $('notice').textContent = 'Audio is unavailable in this browser.'; }
}
function playClassHit(classId) {
    if (classId === 'warrior') playWarriorHit();
    else if (classId === 'mage') playMageHit();
    else if (classId === 'healer') playHealerHit();
    else if (classId === 'rogue') playRogueHit();
    else playPhysicalHit();
}
function playAbilityCue(id) {
    const def = ABILITY_DEFS[id];
    if (!def) { playPhysicalHit(); return; }
    if (def.elem === 'fire') playFireSpell();
    else if (def.elem === 'ice') playIceSpell();
    else if (id === 'cureAll') playHealAll();
    else if (id === 'cure') { playHealerMagic(); playHeal(); }
    else if (id === 'protect') { playHealerMagic(); playStatusBuff(); }
    else if (def.type === 'heal') playHeal();
    else if (def.type === 'status') {
        if (def.target === 'allEnemies' || def.target === 'enemy') playStatusDebuff();
        else { playStatusBuff(); playBuffApply(); }
    } else if (def.type === 'magical') playMagicCast();
    else playClassHit(actor(game)?.classId);
}
function playItemCue(id) {
    if (id === 'potion' || id === 'hiPotion') playItemHeal();
    else if (id === 'ether') playItemMana();
    else if (id === 'revive') playItemRevive();
    else if (id === 'antidote') playItemCure();
    else playItemUse();
}
function button(text, fn, disabled = false) {
    const b = document.createElement('button');
    b.textContent = text; b.disabled = disabled; b.addEventListener('click', fn);
    return b;
}
function dispatch(cmd) {
    const before = game.phase;
    const beforeActor = game.phase === 'battle' ? actor(game) : null;
    const oldHp = [...(game.party || []), ...(game.battle?.enemies || [])].map(u => ({ id: u.id || u.classId, hp: u.hp }));
    const oldLevels = (game.party || []).map(p => p.level);
    const oldStatuses = (game.party || []).map(p => (p.statusEffects || []).length);
    const oldEnemyAlive = (game.battle?.enemies || []).filter(e => e.hp > 0).length;
    const oldPartyAlive = (game.party || []).filter(p => p.hp > 0).length;
    if (!act(game, cmd)) { $('notice').textContent = 'That action is not available.'; return; }
    pending = null; $('notice').textContent = storageAvailable ? '' : 'Storage is unavailable; progress cannot be saved.';

    const leveledUp = (game.party || []).some((p, i) => p.level > (oldLevels[i] || 0));
    const poisoned = (game.party || []).some((p, i) => (p.statusEffects || []).length > (oldStatuses[i] || 0));
    const enemyDied = game.battle && game.battle.enemies.filter(e => e.hp > 0).length < oldEnemyAlive;
    const partyKO = (game.party || []).filter(p => p.hp > 0).length < oldPartyAlive;
    const partyHit = (game.party || []).some(p => {
        const prev = oldHp.find(o => o.id === p.classId);
        return prev && p.hp < prev.hp;
    });

    if (game.phase === 'battle' && before !== 'battle') playBattleStart();
    else if (game.phase === 'gameover' && before !== 'gameover') playGameOver();
    else if (game.phase === 'victory' && before !== 'victory') {
        playVictoryFanfare();
        if (leveledUp) setTimeout(() => playLevelUp(), 280);
    } else if (cmd.type === 'flee') playRun();
    else if (cmd.type === 'defend') playBuffApply();
    else if (cmd.type === 'item') playItemCue(cmd.id);
    else if (cmd.type === 'attack') playClassHit(beforeActor?.classId);
    else if (cmd.type === 'ability') {
        const def = ABILITY_DEFS[cmd.id];
        if (def?.type === 'physical') playClassHit(beforeActor?.classId);
        else playAbilityCue(cmd.id);
    } else playMenuSelect();

    if (enemyDied) setTimeout(() => playEnemyDeath(), 120);
    if (partyHit) {
        setTimeout(() => {
            if (/spell|magic|fire|ice|blast|curse/i.test(game.message || '')) playEnemyMagic();
            else playEnemyAttack();
            playDamageHit();
        }, 160);
    }
    if (poisoned) setTimeout(() => playPoison(), 220);
    if (partyKO) setTimeout(() => playPartyKO(), 260);
    if (leveledUp && !(game.phase === 'victory' && before !== 'victory')) setTimeout(() => playLevelUp(), 280);

    save(); render(); showCombatFeedback(oldHp); announce(game.message);
    if (keyboardNavigation) $('scene').querySelector('.actions button:not(:disabled)')?.focus();
}
function showCombatFeedback(oldHp) {
    if (!game.battle) return;
    for (const u of [...game.party, ...game.battle.enemies]) {
        const id = u.id || u.classId, old = oldHp.find(o => o.id === id);
        if (!old || old.hp === u.hp) continue;
        const card = document.querySelector(`[data-unit="${id}"]`); if (!card) continue;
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
        if (p.classId === 'healer' && p.mp >= ABILITY_DEFS.cureAll.mp && missing.length >= 2) cmd = {type:'ability',id:'cureAll'};
        else if (p.classId === 'healer' && p.mp >= ABILITY_DEFS.cure.mp && missing.length) cmd = {type:'ability',id:'cure',target:missing[0].classId};
        else if (p.classId === 'mage' && p.mp >= ABILITY_DEFS.blizzard.mp && enemies.length > 1) cmd = {type:'ability',id:'blizzard'};
        else if (p.classId === 'mage' && p.mp >= ABILITY_DEFS.fireball.mp) cmd = {type:'ability',id:'fireball',target:enemies[0]?.id};
        else if (p.classId === 'rogue' && p.mp >= ABILITY_DEFS.doubleStrike.mp) cmd = {type:'ability',id:'doubleStrike',target:enemies[0]?.id};
        else if (p.classId === 'warrior' && p.mp >= ABILITY_DEFS.powerSlash.mp) cmd = {type:'ability',id:'powerSlash',target:enemies[0]?.id};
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
        const hpBar = document.createElement('div'); hpBar.className = 'bar';
        hpBar.setAttribute('role', 'progressbar');
        hpBar.setAttribute('aria-label', `${p.name} HP`);
        hpBar.setAttribute('aria-valuemin', '0');
        hpBar.setAttribute('aria-valuemax', String(p.maxHp));
        hpBar.setAttribute('aria-valuenow', String(p.hp));
        const h = document.createElement('span'); h.style.width = `${100 * p.hp / p.maxHp}%`; hpBar.append(h);
        const mp = document.createElement('div'); mp.className = 'small'; mp.textContent = `MP ${p.mp}/${p.maxMp}`;
        const mpBar = document.createElement('div'); mpBar.className = 'bar mana';
        mpBar.setAttribute('role', 'progressbar');
        mpBar.setAttribute('aria-label', `${p.name} MP`);
        mpBar.setAttribute('aria-valuemin', '0');
        mpBar.setAttribute('aria-valuemax', String(p.maxMp));
        mpBar.setAttribute('aria-valuenow', String(p.mp));
        const m = document.createElement('span'); m.style.width = `${100 * p.mp / p.maxMp}%`; mpBar.append(m);
        details.append(title, hp, hpBar, mp, mpBar);
        const statuses = [...p.statusEffects.map(s => s.type), ...Object.keys(p.buffs || {}).filter(k => p.buffs[k] > 0 && k !== 'defending')];
        if (statuses.length) { const status = document.createElement('div'); status.className = 'small status-tag'; status.textContent = statuses.join(' · '); details.append(status); }
        row.append(img, details); el.append(row);
    }
}
function drawMapEdges(map) {
    const svg = map.querySelector('svg.map-edges');
    if (!svg || !game?.mapGraph) return;
    const rect = map.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    svg.setAttribute('viewBox', `0 0 ${rect.width} ${rect.height}`);
    svg.setAttribute('width', String(rect.width));
    svg.setAttribute('height', String(rect.height));
    const ns = 'http://www.w3.org/2000/svg';
    const pairs = [];
    if (Array.isArray(game.mapGraph.edges)) {
        for (const e of game.mapGraph.edges) {
            const from = e.from ?? e.source ?? e[0];
            const to = e.to ?? e.target ?? e[1];
            if (from != null && to != null) pairs.push([from, to]);
        }
    } else {
        for (const n of game.mapGraph.nodes || []) {
            for (const to of (n.next || n.edges || [])) pairs.push([n.id, to]);
        }
    }
    svg.replaceChildren();
    for (const [fromId, toId] of pairs) {
        const a = map.querySelector(`[data-node-id="${fromId}"]`);
        const b = map.querySelector(`[data-node-id="${toId}"]`);
        if (!a || !b) continue;
        const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
        const line = document.createElementNS(ns, 'line');
        line.setAttribute('x1', String(ra.left - rect.left + ra.width / 2));
        line.setAttribute('y1', String(ra.top - rect.top + ra.height / 2));
        line.setAttribute('x2', String(rb.left - rect.left + rb.width / 2));
        line.setAttribute('y2', String(rb.top - rect.top + rb.height / 2));
        line.setAttribute('stroke', 'currentColor');
        line.setAttribute('stroke-opacity', '0.45');
        line.setAttribute('stroke-width', '2');
        svg.append(line);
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
        const map = document.createElement('div'); map.className = 'map-columns'; map.style.position = 'relative';
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('class', 'map-edges');
        svg.setAttribute('aria-hidden', 'true');
        svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;';
        map.append(svg);
        const available = choices(game);
        for (let col = 0; col <= 6; col++) {
            const column = document.createElement('div'); column.className = 'map-col'; column.style.position = 'relative'; column.style.zIndex = '1';
            for (const n of game.mapGraph.nodes.filter(n => n.col === col)) {
                const node = document.createElement('div');
                node.className = `map-node${n.id === game.currentNodeId ? ' current' : ''}${available.includes(n) ? ' reachable' : ''}`;
                node.dataset.nodeId = String(n.id);
                node.textContent = n.type === 'boss' ? 'Boss' : n.label; column.append(node);
            }
            map.append(column);
        }
        scene.append(map);
        requestAnimationFrame(() => drawMapEdges(map));
    }
    if (game.phase === 'battle' || game.phase === 'victory' || game.phase === 'defeat') {
        const field = document.createElement('div'); field.className = 'fighters';
        for (const e of game.battle.enemies) {
            const unit = document.createElement('div'); unit.className = `fighter${e.hp <= 0 ? ' ko' : ''}`; unit.dataset.unit = e.id;
            const img = document.createElement('img'); img.src = image(e.type); img.alt = '';
            const label = document.createElement('div'); label.textContent = `${e.name} · ${e.hp}/${e.maxHp} HP`;
            const track = document.createElement('div'); track.className = 'hp-track';
            track.setAttribute('role', 'progressbar');
            track.setAttribute('aria-label', `${e.name} HP`);
            track.setAttribute('aria-valuemin', '0');
            track.setAttribute('aria-valuemax', String(e.maxHp));
            track.setAttribute('aria-valuenow', String(e.hp));
            const fill = document.createElement('i'); fill.style.width = `${100*e.hp/e.maxHp}%`; track.append(fill);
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
            actions.append(button('Back', () => { playMenuBack(); pending = null; render(); if (keyboardNavigation) $('scene').querySelector('.actions button:not(:disabled)')?.focus(); }));
        } else {
            const hasKO = game.party.some(u => u.hp <= 0);
            actions.append(button('Attack', () => { playMenuSelect(); pending = {kind:'attack'}; render(); if (keyboardNavigation) $('scene').querySelector('.actions button:not(:disabled)')?.focus(); }));
            for (const id of CLASS_ABILITIES[p.classId]) {
                if (id === 'attack') continue;
                const ability = ABILITY_DEFS[id];
                actions.append(button(`${ability.name}${ability.mp ? ` · ${ability.mp} MP` : ''}`, () => {
                    if (ability.target === 'allEnemies' || ability.target === 'allAllies') dispatch({ type: 'ability', id });
                    else { playMenuSelect(); pending = { kind: 'ability', id }; render(); if (keyboardNavigation) $('scene').querySelector('.actions button:not(:disabled)')?.focus(); }
                }, p.mp < ability.mp));
            }
            actions.append(button('Defend', () => dispatch({ type: 'defend' })));
            for (const [id, item] of Object.entries(SHOP_ITEMS)) if (game.inventory[id]) actions.append(button(`${item.name} ×${game.inventory[id]}`, () => { playMenuSelect(); pending = { kind: 'item', id }; render(); if (keyboardNavigation) $('scene').querySelector('.actions button:not(:disabled)')?.focus(); }, id === 'revive' && !hasKO));
            actions.append(button('Flee', () => dispatch({ type: 'flee' }), game.battle.index >= 10));
        }
    } else if (game.phase === 'victory') actions.append(button('Continue', () => dispatch({ type: 'continue' })));
    else if (game.phase === 'defeat') actions.append(button('Retry battle', () => dispatch({ type: 'retry' })));
    else if (game.phase === 'won') actions.append(button('New Game+', () => dispatch({ type: 'newPlus' })), button('Title', title));
    else if (game.phase === 'gameover') actions.append(button('Title', title));
    $('auto').textContent = `Auto battle: ${autoBattle ? 'on' : 'off'}`; $('auto').setAttribute('aria-pressed', String(autoBattle));
    scheduleAuto();
}
$('new').addEventListener('click', () => { startAudio(); playMenuSelect(); begin(newGame(seed())); });
$('continue').addEventListener('click', () => {
    startAudio(); playMenuSelect();
    try {
        const data = JSON.parse(read(KEY));
        if (!data || data.format !== 2 || !data.party || !data.mapGraph) throw new Error('Invalid save.');
        begin(data);
    } catch (e) { console.warn('Could not load save:', e); $('notice').textContent = 'Could not load this save. Start a new journey or import an old save.'; }
});
$('import').addEventListener('click', () => {
    startAudio(); playMenuSelect();
    try { begin(importLegacy(JSON.parse(read(OLD_KEY)), seed())); }
    catch (e) { console.warn('Could not import old save:', e); $('notice').textContent = 'Could not import the old save; it has not been changed.'; }
});
$('mute').addEventListener('click', () => { toggleSound(); $('mute').textContent = `Sound: ${isSoundEnabled() ? 'on' : 'off'}`; $('mute').setAttribute('aria-pressed', String(!isSoundEnabled())); });
$('mute').setAttribute('aria-pressed', String(!isSoundEnabled()));
$('auto').addEventListener('click', () => { playMenuSelect(); autoBattle = !autoBattle; render(); });
$('quit').addEventListener('click', () => { playMenuBack(); save(); title(); });
$('pause').addEventListener('click', () => { playMenuSelect(); openOverlay('Paused', '<p>Your journey is saved after every action.</p>', [['Resume', closeOverlay], ['Save & title', () => { closeOverlay(); save(); title(); }]]); });
$('help').addEventListener('click', () => { playMenuSelect(); openOverlay('How to play', '<p>Choose a path on the journey map. In battle, select a hero’s action, then choose a target when asked. Abilities spend MP; items are shared by the party. Defend to reduce incoming damage. Auto battle chooses attacks, stronger skills, and healing for you.</p><p><b>Keyboard:</b> Tab to move between buttons, Enter or Space to select, Escape to cancel a target or close this panel. Press P to pause.</p><p><b>Mobile:</b> Tap the large action buttons. Scroll the page when needed; the party status stays below the battle scene.</p>', [['Got it', closeOverlay]]); });
$('close-overlay').addEventListener('click', closeOverlay);
function openOverlay(title, html, actions) {
    clearTimeout(autoTimer);
    lastFocusedEl = document.activeElement;
    $('overlay-title').textContent = title; $('overlay-content').innerHTML = html; const el = $('overlay-actions'); el.replaceChildren();
    for (const [text, fn] of actions) el.append(button(text, fn)); $('game').inert = true; $('overlay').hidden = false; $('close-overlay').focus();
}
function closeOverlay() {
    playMenuBack();
    $('overlay').hidden = true; $('game').inert = false;
    const target = lastFocusedEl && document.contains(lastFocusedEl) ? lastFocusedEl : $('pause');
    lastFocusedEl = null;
    target?.focus();
    scheduleAuto();
}
document.addEventListener('keydown', e => {
    keyboardNavigation = true;
    if (e.key.startsWith('Arrow')) {
        const group = !$('overlay').hidden ? $('overlay') : (document.activeElement.closest('.buttons') || $('scene').querySelector('.actions'));
        const controls = [...(group?.querySelectorAll('button:not(:disabled)') || [])];
        if (controls.length) { e.preventDefault(); const at = controls.indexOf(document.activeElement); const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1; controls[(at + step + controls.length) % controls.length].focus(); playMenuMove(); return; }
    }
    if (e.key === 'Escape' && !$('overlay').hidden) { closeOverlay(); return; }
    if (e.key === 'Escape' && pending) { playMenuBack(); pending = null; render(); $('scene').querySelector('.actions button:not(:disabled)')?.focus(); }
    else if ((e.key.toLowerCase() === 'p' || e.key === 'Escape') && game && !$('game').hidden && $('overlay').hidden) { $('pause').click(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && game && !$('game').hidden) { clearTimeout(autoTimer); save(); if (game.phase === 'battle' && $('overlay').hidden) $('pause').click(); } });
document.addEventListener('pointerdown', () => { keyboardNavigation = false; });
title();
