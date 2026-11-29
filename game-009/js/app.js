import { ABILITY_DEFS, CLASS_ABILITIES, SHOP_ITEMS } from './config.js';
import { newGame, importLegacy, choices, actor, act } from './sim/game.js';
import { initAudio, toggleSound, isSoundEnabled, playMenuSelect, playPhysicalHit, playHeal, playVictoryFanfare } from './sounds.js';

const KEY = 'emberCrown_save_v2', OLD_KEY = 'emberCrown_save_v1';
const $ = id => document.getElementById(id);
let game = null, pending = null, storageAvailable = true, keyboardNavigation = false;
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
    $('game').hidden = true; $('title').hidden = false;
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
    if (!act(game, cmd)) { $('notice').textContent = 'That action is not available.'; return; }
    pending = null; $('notice').textContent = storageAvailable ? '' : 'Storage is unavailable; progress cannot be saved.';
    if (game.phase === 'victory' && before !== 'victory') playVictoryFanfare();
    else if (cmd.type === 'ability') cmd.id.startsWith('cure') ? playHeal() : playPhysicalHit();
    else playMenuSelect();
    save(); render();
    if (keyboardNavigation) $('scene').querySelector('.actions button:not(:disabled)')?.focus();
}
function renderParty() {
    const el = $('party'); el.replaceChildren();
    const heading = document.createElement('h2'); heading.textContent = 'The fellowship'; el.append(heading);
    for (const p of game.party) {
        const row = document.createElement('div'); row.className = 'member';
        const img = document.createElement('img'); img.src = image(p.classId); img.alt = '';
        const details = document.createElement('div');
        const title = document.createElement('strong'); title.textContent = `${p.name} · Lv ${p.level}${p.hp <= 0 ? ' · KO' : ''}`;
        const hp = document.createElement('div'); hp.className = 'small'; hp.textContent = `HP ${p.hp}/${p.maxHp}`;
        const hpBar = document.createElement('div'); hpBar.className = 'bar'; const h = document.createElement('span'); h.style.width = `${100 * p.hp / p.maxHp}%`; hpBar.append(h);
        const mp = document.createElement('div'); mp.className = 'small'; mp.textContent = `MP ${p.mp}/${p.maxMp}${p.statusEffects.some(s => s.type === 'poison') ? ' · Poison' : ''}`;
        const mpBar = document.createElement('div'); mpBar.className = 'bar mana'; const m = document.createElement('span'); m.style.width = `${100 * p.mp / p.maxMp}%`; mpBar.append(m);
        details.append(title, hp, hpBar, mp, mpBar); row.append(img, details); el.append(row);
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
            const unit = document.createElement('div'); unit.className = `fighter${e.hp <= 0 ? ' ko' : ''}`;
            const img = document.createElement('img'); img.src = image(e.type); img.alt = '';
            const label = document.createElement('div'); label.textContent = `${e.name} · ${e.hp}/${e.maxHp} HP`;
            unit.append(img, label); field.append(unit);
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
        const label = document.createElement('h3'); label.textContent = pending ? `Choose ${pending.kind === 'ability' && ABILITY_DEFS[pending.id].target.includes('enem') ? 'an enemy' : 'a hero'}` : `${p.name}'s turn`;
        scene.insertBefore(label, actions);
        if (pending) {
            const isEnemy = pending.kind === 'ability' && ABILITY_DEFS[pending.id].target === 'enemy';
            const targets = isEnemy ? game.battle.enemies.filter(e => e.hp > 0) : game.party.filter(u => pending.kind === 'item' && pending.id === 'revive' ? u.hp <= 0 : u.hp > 0);
            for (const t of targets) actions.append(button(`${t.name} · ${t.hp}/${t.maxHp} HP`, () => dispatch({ type: pending.kind, id: pending.id, target: t.id || t.classId })));
            actions.append(button('Back', () => { pending = null; render(); }));
        } else {
            for (const id of CLASS_ABILITIES[p.classId]) {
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
$('mute').addEventListener('click', () => { toggleSound(); $('mute').textContent = `Sound: ${isSoundEnabled() ? 'on' : 'off'}`; });
$('quit').addEventListener('click', () => { save(); title(); });
document.addEventListener('keydown', e => {
    keyboardNavigation = true;
    if (e.key === 'Escape' && pending) { pending = null; render(); $('scene').querySelector('.actions button:not(:disabled)')?.focus(); }
});
document.addEventListener('pointerdown', () => { keyboardNavigation = false; });
title();
