"""Bake the level searches' results (found/*.json) and boards.mjs into js/sim/data/levels.js.
Run from the game folder: python3 -I dev/levels/bake.py"""
import json, re, os
D = os.path.dirname(os.path.abspath(__file__))
specs = {l.split()[0]: l.split() for l in open(D + '/specs.txt') if l.strip()}
beams = {'10c', '8d', '6c', '5d', '2b', '1e'}
out = ["// The fifty contraptions' levels. Found by the searches in dev/levels/ (gen.mjs for the grid kinds, beamgen.mjs",
       "// for the mirrors; boards.mjs lists the rest) and baked by dev/levels/bake.py. dev/simtest.mjs proves them again:",
       "// every level is solvable with the powers it needs and, where it needs one, impossible without it.",
       "", "export const LEVELS = {"]
def js(o): return json.dumps(o, separators=(',', ':')).replace('"', "'")
for f in sorted(os.listdir(D + '/found')):
    pid = f[:-5]; d = json.load(open(D + '/found/' + f))
    if pid in beams:
        out.append(f"    p{pid}: {{ kind: 'beam', rows: {json.dumps(d['rows'])}, src: {js(d['src'])}, gems: {js(d['gems'])} }},")
    else:
        sp = specs[pid]; needs = [] if sp[6] == '-' else sp[6].split(',')
        g = ', ghosts: ' + js(d['ghosts']) if d.get('ghosts') else ''
        out.append(f"    p{pid}: {{ kind: '{sp[1]}', needs: {js(needs)}, level: {{ rows: {json.dumps(d['rows'])}{g} }} }},")
for m in re.finditer(r"\{ id:'(\w+)', (kind:.*?) \},\n", open(D + '/boards.mjs').read()):
    out.append(f"    p{m.group(1)}: {{ {m.group(2)} }},")
out.append("};")
open(os.path.join(D, '../../js/sim/data/levels.js'), 'w').write('\n'.join(out) + '\n')
print(len(out) - 6, 'levels')
