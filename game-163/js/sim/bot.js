// PAGEFORGE — an auto-player: builds each page's reference solution. Used by the tests, the
// attract screen and the debug hooks.
import { act, runToEnd } from './game.js';
import { PAGES } from './data.js';

export function buildSolution(G, id) {
    const p = PAGES.find(q => q.id === id);
    if (!act(G, { cmd: 'open', id })) return false;
    act(G, { cmd: 'clear' });
    for (const [part, x, y, d, f] of p.solution) act(G, { cmd: 'place', x, y, part, d, f });
    return true;
}

/** Build, run and (if it wins) bank one page. Returns the run status. */
export function solvePage(G, id) {
    if (!buildSolution(G, id)) return 'locked';
    const status = runToEnd(G);
    return status;
}

export function playAll(G) {
    const out = [];
    for (const p of PAGES) { const s = solvePage(G, p.id); out.push([p.id, s]); if (s !== 'won') break; }
    return out;
}
