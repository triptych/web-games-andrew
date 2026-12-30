import { PARTY_DEFS, CLASS_ABILITIES, ABILITY_DEFS, ENEMY_DEFS, ENCOUNTERS, SHOP_ITEMS, XP_TABLE, LEVEL_UP_GROWTH } from '../config.js';
import { generateMapGraph } from '../mapGen.js';

function random(g) {
    g.rng = (g.rng + 0x6D2B79F5) >>> 0;
    let t = g.rng;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
const pick = (g, list) => list[Math.floor(random(g) * list.length)];
const alive = units => units.filter(unit => unit.hp > 0);

function makeParty() {
    return Object.entries(PARTY_DEFS).map(([classId, d]) => ({
        classId, name: d.name, level: 1, xp: 0, xpToNext: XP_TABLE[0],
        hp: d.hp, maxHp: d.hp, mp: d.mp, maxMp: d.mp,
        atk: d.atk, def: d.def, mag: d.mag, spd: d.spd,
        buffs: {}, statusEffects: [], isKO: false,
    }));
}

export function newGame(seed) {
    const g = {
        format: 2, rng: seed >>> 0, phase: 'map', score: 0, gold: 120, lives: 3,
        inventory: { potion: 3, ether: 1, antidote: 2 }, party: makeParty(),
        currentNodeId: 'start', ngPlusMultiplier: 1, bossPhase: 0, battle: null,
        message: 'Choose a path to begin your journey.',
    };
    g.mapGraph = generateMapGraph(() => random(g));
    return g;
}

export function importLegacy(data, seed) {
    if (!data || !Array.isArray(data.party) || data.party.length !== 4 ||
        !data.mapGraph?.nodes?.some(n => n.id === data.currentNodeId) ||
        !Array.isArray(data.mapGraph.edges) ||
        data.party.some(p => !PARTY_DEFS[p.classId] || !Number.isFinite(p.hp) || !Number.isFinite(p.maxHp))) {
        throw new Error('The old save is invalid.');
    }
    const g = newGame(seed);
    Object.assign(g, {
        score: data.score ?? 0, gold: data.gold ?? 120, lives: data.lives ?? 3,
        inventory: { ...g.inventory, ...data.inventory }, mapGraph: data.mapGraph,
        currentNodeId: data.currentNodeId,
        party: data.party.map(p => ({ ...p, buffs: p.buffs || {}, statusEffects: p.statusEffects || [] })),
        message: 'Old save imported. Your current encounter will restart.',
    });
    for (const n of g.mapGraph.nodes) {
        if (n.col < 6 && !g.mapGraph.edges.some(([from]) => from === n.id)) {
            const next = g.mapGraph.nodes.filter(other => other.col === n.col + 1);
            if (!next.length) throw new Error('The old map is incomplete.');
            next.sort((a, b) => Math.abs(a.row - n.row) - Math.abs(b.row - n.row));
            g.mapGraph.edges.push([n.id, next[0].id]);
        }
    }
    const node = g.mapGraph.nodes.find(n => n.id === g.currentNodeId);
    if (node.type === 'battle' || node.type === 'boss') startBattle(g, node.encounterIdx);
    return g;
}

export function choices(g) {
    const ids = g.mapGraph.edges.filter(([from]) => from === g.currentNodeId).map(([, to]) => to);
    return g.mapGraph.nodes.filter(n => ids.includes(n.id));
}

function startBattle(g, index) {
    const enc = ENCOUNTERS[index];
    if (!enc) throw new Error(`Unknown encounter: ${index}`);
    const enemies = enc.enemies.map((type, i) => {
        const d = ENEMY_DEFS[type], mult = g.ngPlusMultiplier;
        return { ...d, type, id: `e${i}`, hp: Math.round(d.hp * mult), maxHp: Math.round(d.hp * mult),
            atk: Math.round(d.atk * mult), def: Math.round(d.def * mult), mag: Math.round(d.mag * mult),
            buffs: {}, statusEffects: [], isKO: false };
    });
    for (const p of g.party) p.buffs = {};
    g.battle = { index, enemies, order: [], turn: 0 };
    g.phase = 'battle';
    g.message = `${enc.region}: battle begins!`;
    nextRound(g);
    const msgs = advance(g);
    if (msgs.length) g.message = [g.message, ...msgs].join(' ');
}

function getUnit(g, id) {
    return id.startsWith('e') ? g.battle.enemies.find(e => e.id === id) : g.party.find(p => p.classId === id);
}

function nextRound(g) {
    const units = [...alive(g.party), ...alive(g.battle.enemies)];
    units.sort((a, b) => b.spd - a.spd);
    g.battle.order = units.map(u => u.id || u.classId);
    g.battle.turn = 0;
}

function beginUnitTurn(u) {
    if (u.buffs.defending) delete u.buffs.defending;
}

function damage(g, actor, target, power, magical = false, elem, defMult = 0.5) {
    let raw = magical
        ? actor.mag * power - (target.mag || 0) * 0.3
        : actor.atk * (actor.buffs.atkUp ? 1.5 : 1) * power - target.def * (target.buffs.defUp ? 1.4 : 1) * defMult;
    if (elem && target.weakness === elem) raw *= 1.5;
    const amount = Math.max(1, Math.round(Math.max(1, raw) * (0.85 + random(g) * 0.3) * (target.buffs.defending ? 0.5 : 1)));
    target.hp = Math.max(0, target.hp - amount);
    target.isKO = target.hp === 0;
    return amount;
}

function endCheck(g) {
    if (!alive(g.party).length) {
        g.lives--;
        g.phase = g.lives ? 'defeat' : 'gameover';
        g.message = g.lives ? `The party fell. ${g.lives} lives remain.` : 'The darkness has prevailed.';
        return true;
    }
    if (!alive(g.battle.enemies).length) {
        const xp = g.battle.enemies.reduce((s, e) => s + e.xp, 0);
        const gold = g.battle.enemies.reduce((s, e) => s + e.gold, 0);
        g.gold += gold;
        g.score += xp;
        for (const p of alive(g.party)) {
            p.xp += Math.floor(xp / alive(g.party).length);
            while (p.level < XP_TABLE.length && p.xp >= p.xpToNext) {
                p.xp -= p.xpToNext;
                p.level++;
                p.xpToNext = XP_TABLE[p.level - 1];
                for (const [stat, [min, max]] of Object.entries(LEVEL_UP_GROWTH[p.classId])) {
                    const gain = min + Math.floor(random(g) * (max - min + 1));
                    if (stat === 'hp') { p.maxHp += gain; p.hp += gain; }
                    else if (stat === 'mp') { p.maxMp += gain; p.mp += gain; }
                    else p[stat] += gain;
                }
            }
        }
        g.phase = 'victory';
        g.message = `Victory! ${xp} XP and ${gold} gold.`;
        return true;
    }
    return false;
}

function tick(g) {
    for (const u of [...alive(g.party), ...alive(g.battle.enemies)]) {
        const poison = u.statusEffects.find(s => s.type === 'poison');
        if (poison) {
            u.hp = Math.max(0, u.hp - Math.max(1, Math.floor(u.maxHp * 0.05)));
            u.isKO = u.hp === 0;
            poison.turnsLeft--;
            u.statusEffects = u.statusEffects.filter(s => s.turnsLeft > 0);
        }
        for (const key of Object.keys(u.buffs)) {
            if (key === 'defending') continue;
            if (--u.buffs[key] <= 0) delete u.buffs[key];
        }
    }
}

function enemyTurn(g, enemy) {
    const party = alive(g.party);
    if (enemy.type === 'dragon' && random(g) < 0.35) {
        for (const p of party) damage(g, enemy, p, 1.6, true, 'fire');
        return 'The Dragon unleashes fire breath!';
    } else if (enemy.type === 'lichKing' && random(g) < 0.30) {
        for (const p of party) {
            if (!p.statusEffects.some(s => s.type === 'poison')) p.statusEffects.push({ type: 'poison', turnsLeft: 5 });
            damage(g, enemy, p, 1, true);
        }
        return 'The Lich King casts Death Curse!';
    } else {
        const target = enemy.type === 'golem' ? party.reduce((a, b) => a.atk > b.atk ? a : b) : pick(g, party);
        if (enemy.type === 'darkElf' && random(g) < 0.4 && !target.statusEffects.some(s => s.type === 'poison'))
            target.statusEffects.push({ type: 'poison', turnsLeft: 4 });
        if (enemy.buffs.accDown && random(g) < 0.3) return `${enemy.name} misses ${target.name}.`;
        return `${enemy.name} hits ${target.name} for ${damage(g, enemy, target, 1)}.`;
    }
}

function advance(g) {
    const messages = [];
    while (g.phase === 'battle') {
        if (endCheck(g)) { messages.push(g.message); return messages; }
        if (g.battle.turn >= g.battle.order.length) {
            tick(g);
            if (endCheck(g)) { messages.push(g.message); return messages; }
            nextRound(g);
        }
        const u = getUnit(g, g.battle.order[g.battle.turn]);
        if (!u || u.hp <= 0) { g.battle.turn++; continue; }
        beginUnitTurn(u);
        if (u.classId) return messages;
        messages.push(enemyTurn(g, u));
        g.battle.turn++;
    }
    return messages;
}

export function actor(g) {
    return g.phase === 'battle' ? getUnit(g, g.battle.order[g.battle.turn]) : null;
}

export function act(g, cmd) {
    if (g.phase === 'map' && cmd.type === 'travel') {
        const node = choices(g).find(n => n.id === cmd.id);
        if (!node) return false;
        g.currentNodeId = node.id;
        node.visited = true;
        if (node.type === 'rest') {
            for (const p of alive(g.party)) p.hp = Math.min(p.maxHp, p.hp + Math.floor(p.maxHp * 0.3));
            g.message = 'The party rests and recovers 30% HP.';
        } else if (node.type === 'shop') { g.phase = 'shop'; g.message = 'The travelling merchant welcomes you.'; }
        else { g.bossPhase = 0; startBattle(g, node.encounterIdx); }
        return true;
    }
    if (g.phase === 'shop') {
        if (cmd.type === 'leave') { g.phase = 'map'; return true; }
        const item = SHOP_ITEMS[cmd.id];
        if (cmd.type !== 'buy' || !item || g.gold < item.cost) return false;
        g.gold -= item.cost; g.inventory[cmd.id] = (g.inventory[cmd.id] || 0) + 1;
        g.message = `Bought ${item.name}.`; return true;
    }
    if (g.phase === 'victory' && cmd.type === 'continue') {
        if (g.battle.index === 10) { g.bossPhase = 1; startBattle(g, 11); }
        else if (g.battle.index === 11) { g.phase = 'won'; g.message = 'The Lich King falls. The Ember Crown is restored.'; }
        else { g.battle = null; g.phase = 'map'; g.message = 'Choose the next leg of your journey.'; }
        return true;
    }
    if (g.phase === 'defeat' && cmd.type === 'retry') {
        for (const p of g.party) { p.hp = p.maxHp; p.mp = p.maxMp; p.isKO = false; p.buffs = {}; p.statusEffects = []; }
        startBattle(g, g.battle.index); return true;
    }
    if (g.phase === 'won' && cmd.type === 'newPlus') {
        const next = newGame(g.rng);
        next.ngPlusMultiplier = g.ngPlusMultiplier * 1.35;
        next.party = g.party.map(p => ({ ...p, hp: p.maxHp, mp: p.maxMp, isKO: false, buffs: {}, statusEffects: [] }));
        Object.assign(g, next); return true;
    }
    if (g.phase !== 'battle') return false;
    const p = actor(g);
    if (!p?.classId) return false;
    if (cmd.type === 'flee') {
        if (g.battle.index >= 10) { g.message = 'You cannot flee a boss.'; return true; }
        if (random(g) < 0.5) { g.phase = 'map'; g.battle = null; g.message = 'The party escaped.'; return true; }
        g.message = 'Escape failed!';
    } else if (cmd.type === 'defend') {
        p.buffs.defending = 1; g.message = `${p.name} defends.`;
    } else if (cmd.type === 'attack') {
        const target = g.battle.enemies.find(e => e.id === cmd.target && e.hp > 0);
        if (!target) return false;
        if (p.buffs.accDown && random(g) < 0.3) {
            g.message = `${p.name} attacks ${target.name} but misses!`;
        } else {
            const amount = damage(g, p, target, 1);
            g.message = `${p.name} attacks ${target.name} for ${amount} damage.`;
        }
    } else if (cmd.type === 'ability') {
        const a = ABILITY_DEFS[cmd.id];
        if (!a || !CLASS_ABILITIES[p.classId].includes(cmd.id) || p.mp < a.mp) return false;
        const pool = a.target === 'enemy' || a.target === 'allEnemies' ? alive(g.battle.enemies) : alive(g.party);
        const targets = a.target === 'allEnemies' || a.target === 'allAllies' ? pool : pool.filter(t => (t.id || t.classId) === cmd.target);
        if (!targets.length) return false;
        p.mp -= a.mp;
        if (a.type === 'physical' || a.type === 'magical') {
            const defMult = cmd.id === 'powerSlash' ? 0.2 : 0.5;
            let total = 0;
            for (const t of targets) {
                for (let i = 0; i < (a.hits || 1) && t.hp > 0; i++) {
                    if (p.buffs.accDown && random(g) < 0.3) continue;
                    total += damage(g, p, t, a.power, a.type === 'magical', a.elem, defMult);
                }
                if (a.steal && t.gold) { const stolen = Math.min(t.gold, Math.floor(t.gold * 0.3) + 1); t.gold -= stolen; g.gold += stolen; }
            }
            g.message = `${p.name} uses ${a.name}: ${total} damage.`;
        } else if (a.type === 'heal') {
            for (const t of targets) t.hp = Math.min(t.maxHp, t.hp + Math.max(1, Math.round(p.mag * a.power * (0.9 + random(g) * 0.2))));
            g.message = `${p.name} uses ${a.name}.`;
        } else {
            for (const t of targets) t.buffs[a.effect] = 3;
            g.message = `${p.name} uses ${a.name}.`;
        }
    } else if (cmd.type === 'item') {
        const item = SHOP_ITEMS[cmd.id], target = g.party.find(u => u.classId === cmd.target);
        if (!item || !g.inventory[cmd.id] || !target || (item.effect === 'revive' ? target.hp > 0 : target.hp <= 0)) return false;
        g.inventory[cmd.id]--;
        if (item.effect === 'healHp') target.hp = Math.min(target.maxHp, target.hp + item.amount);
        if (item.effect === 'healMp') target.mp = Math.min(target.maxMp, target.mp + item.amount);
        if (item.effect === 'revive') { target.hp = Math.max(1, Math.floor(target.maxHp * item.amount / 100)); target.isKO = false; }
        if (item.effect === 'cureStatus') target.statusEffects = target.statusEffects.filter(s => s.type !== item.status);
        g.message = `${p.name} uses ${item.name} on ${target.name}.`;
    } else return false;
    g.battle.turn++;
    const msgs = advance(g);
    if (msgs.length) g.message = [g.message, ...msgs].join(' ');
    return true;
}
