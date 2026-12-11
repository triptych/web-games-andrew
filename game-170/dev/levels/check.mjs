// usage: node check.mjs file.mjs  — file exports an array of { id, kind, needs, ...def }
import { KINDS } from '../../js/sim/kinds/index.js';
const ALL = ['ember', 'wings', 'veil', 'tide', 'grip'];
const defs = (await import(process.argv[2])).default;
for (const d of defs) {
    const K = KINDS[d.kind], needs = d.needs || [];
    const t0 = Date.now();
    const S = K.init(d);
    const sol = K.solve(S, needs);
    let out = `${d.id.padEnd(5)} ${d.kind.padEnd(7)} needs=[${needs}] min=${sol ? sol.length : 'UNSOLVABLE'}`;
    for (const a of needs) { const s2 = K.solve(K.init(d), needs.filter((x) => x !== a)); out += ` without ${a}: ${s2 ? 'SOLVABLE(' + s2.length + ')' : 'no'}`; }
    console.log(out, `${Date.now() - t0}ms`);
}
