import assert from 'node:assert/strict';
import { newGame, importLegacy, choices, actor, act } from '../js/sim/game.js';
import { ABILITY_DEFS, CLASS_ABILITIES, ENCOUNTERS } from '../js/config.js';

for (let seed = 0; seed < 100; seed++) {
    const g = newGame(seed);
    for (const n of g.mapGraph.nodes) {
        if (n.col < 6) assert.ok(g.mapGraph.edges.some(([a]) => a === n.id), `dead end ${seed} ${n.id}`);
        if (n.col > 0) assert.ok(g.mapGraph.edges.some(([, b]) => b === n.id), `unreachable ${seed} ${n.id}`);
    }
    assert.deepEqual(g, newGame(seed));
}
{
    const g = newGame(1);
    assert.equal(act(g, { type: 'travel', id: 'boss' }), false);
    act(g, { type: 'travel', id: choices(g)[0].id });
    const before = JSON.stringify(g);
    const copy = JSON.parse(before);
    const p = actor(g), enemy = g.battle.enemies[0];
    assert.equal(act(g, { type: 'ability', id: 'cure', target: p.classId }), p.classId === 'healer');
    if (p.classId !== 'healer') assert.equal(JSON.stringify(g), before);
    const command = { type: 'ability', id: 'attack', target: enemy.id };
    if (p.classId !== 'healer') {
        act(g, command); act(copy, command); assert.deepEqual(g, copy, 'saved state continues deterministically');
    }
    const legacy = { score: 9, gold: 70, lives: 2, inventory: g.inventory, party: g.party, mapGraph: g.mapGraph, currentNodeId: g.currentNodeId };
    const imported = importLegacy(legacy, 4);
    assert.equal(imported.gold, 70);
    assert.equal(imported.phase, 'battle');
    assert.equal(imported.battle.index, g.mapGraph.nodes.find(n => n.id === g.currentNodeId).encounterIdx);
    assert.throws(() => importLegacy({}, 1));
}
{
    const g = newGame(7);
    const n = g.mapGraph.nodes.find(n => n.id === 'n_4_2');
    const legacy = { ...g, mapGraph: JSON.parse(JSON.stringify(g.mapGraph)), currentNodeId: n.id };
    legacy.mapGraph.edges = legacy.mapGraph.edges.filter(([from]) => from !== n.id);
    const restored = importLegacy(legacy, 7);
    assert.ok(restored.mapGraph.edges.some(([from]) => from === n.id), 'repair old dead-end map');
}

function play(seed) {
    const g = newGame(seed);
    let turns = 0;
    while (!['won', 'gameover'].includes(g.phase) && turns++ < 5000) {
        if (g.phase === 'map') {
            const nodes = choices(g);
            const chosen = nodes.find(n => n.type === 'battle') || nodes[0];
            assert.ok(chosen);
            act(g, { type: 'travel', id: chosen.id });
        } else if (g.phase === 'shop') {
            while (g.gold >= 40) act(g, { type: 'buy', id: 'ether' });
            act(g, { type: 'leave' });
        } else if (g.phase === 'victory') act(g, { type: 'continue' });
        else if (g.phase === 'defeat') act(g, { type: 'retry' });
        else if (g.phase === 'battle') {
            const p = actor(g), friends = g.party.filter(x => x.hp > 0), foes = g.battle.enemies.filter(x => x.hp > 0);
            const hurt = friends.slice().sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
            const ko = g.party.find(x => x.hp <= 0);
            let cmd;
            if (ko && g.inventory.revive) cmd = { type: 'item', id: 'revive', target: ko.classId };
            else if (p.classId === 'healer' && p.mp >= 12 && hurt.hp < hurt.maxHp * 0.6) cmd = { type: 'ability', id: 'cure', target: hurt.classId };
            else if (hurt.hp < hurt.maxHp * 0.35 && g.inventory.potion) cmd = { type: 'item', id: 'potion', target: hurt.classId };
            else if (p.classId === 'mage' && p.mp < 8 && g.inventory.ether) cmd = { type: 'item', id: 'ether', target: p.classId };
            else {
                const id = CLASS_ABILITIES[p.classId].find(id => id !== 'attack' && ['physical', 'magical'].includes(ABILITY_DEFS[id].type) && ABILITY_DEFS[id].mp <= p.mp) || 'attack';
                cmd = { type: 'ability', id, target: foes[0].id };
            }
            assert.equal(act(g, cmd), true);
        }
    }
    assert.ok(turns < 5000, 'game terminates');
    return g;
}
const results = Array.from({ length: 20 }, (_, i) => play(i + 10));
assert.ok(results.filter(g => g.phase === 'won').length >= 15, 'a careful bot wins most runs');
const won = results.find(g => g.phase === 'won');
const level = won.party[0].level;
act(won, { type: 'newPlus' });
assert.equal(won.phase, 'map');
assert.equal(won.party[0].level, level);
assert.equal(won.ngPlusMultiplier, 1.35);
console.log(`Sim checks passed. Bot won ${results.filter(g => g.phase === 'won').length}/20 journeys; final battles: ${results.map(g => ENCOUNTERS[g.battle?.index]?.region || g.phase).join(', ')}.`);
