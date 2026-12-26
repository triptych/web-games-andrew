// What a room can do, as a list the page turns into buttons. Pure, so a test can check that every legal command has a button.
import { ROOMS, EDGE, EDGES, LINKS, SHAFTS, side } from './data/ship.js';
import { SYS, KINDS } from './data/rules.js';
import { legal, hearers } from './game.js';
import { unlocked, sysCost, held, holdMax, broken, threat, catReach } from './core.js';

const ARROW = { left: '←', right: '→', up: '↑', down: '↓' };
const nice = (id) => ROOMS[id].name;

/** The room whose menu shows a command. */
export function placeOf(G, c) {
    if (c.t === 'turret') return [threat(G, c.id)?.room, c.room];
    if (c.t === 'door') return [EDGE[c.e].a, EDGE[c.e].b];
    if (c.t === 'lift' || c.t === 'ride') return [SHAFTS[c.shaft].rooms[c.at]];
    if (c.t === 'yowl' || c.t === 'push' || c.t === 'drop' || c.t === 'hiss') return [G.cat.room];
    if (c.t === 'nap' || c.t === 'defib') return ['med'];
    return [c.room];
}

/** Rows for a room: { c, icon, label, sub, cost, paw, off, group }. `off` says why it can't be done now. */
export function menu(G, room) {
    const L = legal(G), can = (f) => L.find(f), out = [], R = G.rooms[room];
    const row = (o) => out.push({ cost: 0, paw: 0, off: null, group: 'sys', ...o });
    if (can((c) => c.t === 'defib') && room === 'med') row({ c: { t: 'defib' }, icon: SYS.defib.icon, label: 'Crash cart', sub: 'Throw them out of here', cost: 0 });
    for (const s of ROOMS[room].sys) {
        if (!unlocked(G, s)) continue;
        const Y = SYS[s], cost = sysCost(G, s), cd = G.cd[`${room}.${s}`];
        const off = R.off ? 'Knocked out by spit' : s === 'turret' && !G.ammo[room] ? 'No shots left' : cd ? (cd === 1 ? 'Ready next turn' : `Ready in ${cd} turns`) : G.power < cost ? 'Not enough power' : null;
        if (s === 'turret') {
            const L2 = L.filter((c) => c.t === 'turret' && c.room === room);
            if (!L2.length) row({ icon: Y.icon, label: Y.name, sub: off || 'Nothing in its sights', cost, off: off || 'Nothing in its sights', s });
        } else if (s === 'grav') {
            const L2 = L.filter((c) => c.t === 'grav' && c.room === room);
            for (const c of L2) row({ c, icon: Y.icon, label: `Throw ${ARROW[side(room, LINKS[room].find((l) => l.to === c.to).e)]}`, sub: `Into ${nice(c.to)}`, cost, s });
            if (!L2.length) row({ icon: Y.icon, label: Y.name, sub: off || 'Nothing here to throw', cost, off: off || 'Nothing here to throw', s });
        } else {
            const c = can((x) => x.t === 'sys' && x.room === room && x.s === s), why = off || (c ? null : 'Bosun is in there');
            row({ c, icon: Y.icon, label: s === 'airlock' && R.armed ? 'Airlock armed' : Y.name, sub: why || BRIEF[s](G, room), cost, off: why, s });
        }
    }
    for (const c of L) if (c.t === 'turret' && threat(G, c.id).room === room) row({ c, icon: SYS.turret.icon, label: `Shoot ${KINDS[threat(G, c.id).kind].name.replace('The ', '')}`, sub: `2 damage. ${nice(c.room)} turret, ${G.ammo[c.room]} left`, cost: 1, s: 'turret' });
    const lure = can((c) => c.t === 'lure' && c.room === room);
    if (lure) { const n = hearers(G, room).length; row({ c: lure, icon: SYS.lure.icon, label: 'Call from here', sub: n === 1 ? 'One of them will come' : `${n} of them will come`, cost: 1, s: 'lure' }); }
    for (const c of L) if (c.t === 'lift' && SHAFTS[c.shaft].rooms[c.at] === room) row({ c, icon: SYS.lift.icon, label: `${SHAFTS[c.shaft].name} here`, sub: 'Plugs the shaft. Crushes for 2', cost: 1, s: 'lift' });
    for (const c of L) if (c.t === 'bot' && c.room === room) { const n = broken(G, room).length; row({ c, icon: SYS.bot.icon, label: 'Send Six', sub: n ? `Mends ${n} thing${n > 1 ? 's' : ''}` : 'As bait, or to be near', cost: 1, s: 'bot' }); }
    // Bosun
    const paw = (c, icon, label, sub) => row({ c, icon, label, sub, paw: 1, group: 'cat' });
    const m = can((c) => c.t === 'cat' && c.room === room); if (m) paw(m, '🐾', 'Call Bosun here', catReach(G)[room] === 1 ? '1 room away' : `${catReach(G)[room]} rooms away`);
    if (G.cat.room === room && G.cat.state === 'home') {
        const y = can((c) => c.t === 'yowl'); if (y) paw(y, '♪', 'Yowl', 'Draws what is next door in here');
        for (const c of L) if (c.t === 'push') paw(c, '▣', `Push crate ${ARROW[side(room, LINKS[room].find((l) => l.to === c.to).e)]}`, `Blocks the way to ${nice(c.to)}`);
        if (can((c) => c.t === 'drop')) paw({ t: 'drop' }, '▼', 'Drop crate', '3 damage down the lift shaft');
        if (can((c) => c.t === 'hiss')) paw({ t: 'hiss' }, '‼', 'Hiss', 'Skitters nearby lose a turn');
    }
    for (const c of L) if (c.t === 'ride' && SHAFTS[c.shaft].rooms[c.at] === room) paw(c, '⇕', `${SHAFTS[c.shaft].name} here`, 'Bosun has the button. Crushes for 2');
    if (room === 'med' && can((c) => c.t === 'nap')) paw({ t: 'nap' }, '♥', 'Lie on you', '1 vital back');
    // doors
    for (const { e, to } of LINKS[room]) {
        if (e.kind === 'shaft' || e.kind === 'grille') continue;
        const d = G.doors[e.id], arrow = ARROW[side(room, e)], word = e.kind === 'hatch' ? 'hatch' : 'door';
        if (d.hp <= 0) { row({ icon: arrow, label: `Broken ${word}`, sub: `To ${nice(to)}`, off: 'Broken', group: 'door' }); continue; }
        const c = can((x) => x.t === 'door' && x.e === e.id);
        const why = c ? null : G.power < 1 ? 'Not enough power' : `Motors busy: ${held(G)} of ${holdMax(G)} held`;
        row({ c, icon: arrow, label: `${d.shut ? 'Open' : 'Shut'} ${word}`, sub: why || `To ${nice(to)}`, cost: d.shut ? 0 : 1, off: why, group: 'door', shut: d.shut });
    }
    return out;
}
const BRIEF = {
    steam: (G, r) => (G.up.boiler ? '2' : '1') + ' damage, drives them back',
    water: (G, r) => (r === 'hydro' && !G.th.some((t) => t.room === r) ? 'Soaks it, and grows a snare' : 'Soaks the room, puts out fire'),
    arc: (G, r) => (G.rooms[r].wet ? 'Soaked: big damage, lose a turn' : `${G.up.coils ? 2 : 1} damage. Better when soaked`),
    cryo: (G, r) => (G.rooms[r].wet ? 'Soaked: frozen for 2 turns' : 'They lose a turn'),
    flame: () => '3 damage, then burns 2 turns',
    airlock: () => 'Opens after they have moved',
};
export { EDGES };
