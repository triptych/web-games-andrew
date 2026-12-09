"""Plan the fighter sprite sheets: which characters go on which sheet, the reference composite for each
(the eight Pocket Garden portraits in a 4x2 grid), and the prompt.

    python3 game-167/dev/art/sheets.py        # writes dev/art/refs/sheet-NN.png and dev/art/sheets.json
"""
import json, os, re
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..', '..', '..')
src = json.load(open(os.path.join(HERE, 'roster-src.json')))
PILOT = {1, 21, 89, 137}            # drawn on the pilot sheet (one row of four)

STYLE = ("Character select line-up for a 2D anime arcade fighting game, drawn in the style of modern hand-drawn "
         "fighting games like King of Fighters XV and BlazBlue: bold clean black ink outlines, crisp two-tone cel "
         "shading with hard shadow shapes, glossy highlights on hair and armor, saturated colours, confident "
         "adult-proportioned anime anatomy for the people (no chibi, no super-deformed heads), dramatic and cool. "
         "Creatures, robots and objects stay the creature, robot or object they are, but look battle-ready and tough.")

def clean(s):
    s = re.sub(r'\b(super cute|cute|chibi|tiny|little|small)\b\s*', '', s, flags=re.I)
    s = re.sub(r'\s+', ' ', s).strip().rstrip('.')
    s = re.sub(r'^(a|an)\s+', '', s, flags=re.I)
    return s[:260]

rest = [c for c in src if c['n'] not in PILOT]
sheets = []
for i in range(0, 160, 8):
    sheets.append(rest[i:i + 8])
tail = rest[160:]

os.makedirs(os.path.join(HERE, 'refs'), exist_ok=True)
plan = []
for si, group in enumerate(sheets, start=1):
    comp = Image.new('RGB', (4 * 256 + 3 * 16, 2 * 256 + 16), (255, 255, 255))
    for k, c in enumerate(group):
        im = Image.open(os.path.join(ROOT, c['game'], 'avatar', 'avatar.webp')).convert('RGB').resize((256, 256))
        comp.paste(im, ((k % 4) * 272, (k // 4) * 272))
    name = f'sheet-{si:02d}.png'
    comp.save(os.path.join(HERE, 'refs', name))
    lines = []
    for k, c in enumerate(group):
        row = 'top' if k < 4 else 'bottom'
        col = k % 4 + 1
        lines.append(f"{k+1}. {row} row, position {col} (portrait {k+1} in the reference): {c['name']}, {c['role']}: {clean(c['subject'])}.")
    prompt = (STYLE + "\n\nThe attached reference is a grid of eight character portraits, four on top and four below. "
              "Each portrait is the identity of one fighter: their face, hair, colours, costume and signature item. "
              "Keep every character recognisable, but redraw them as battle-ready fighting-game combatants.\n\n"
              "Draw exactly eight full-body fighters in two rows of four, in the same positions as the portraits in the "
              "reference, evenly spaced, each in its own cell, never overlapping or touching, each one whole from the top "
              "of the head to the feet with clear empty space around them. Every fighter is in a ready fighting stance, body "
              "turned three-quarters to the viewer's right, facing right, fists or weapon raised. All eight are about the "
              "same height and fill most of the height of their row.\n\n" + "\n".join(lines) +
              "\n\nBackground: plain flat solid magenta (#ff00ff) everywhere, no floor, no shadows on the ground, no "
              "gradient. No text, no names, no numbers, no frames, no grid lines, no user interface.")
    plan.append({'sheet': si, 'ref': name, 'layout': '4x2', 'ids': [c['n'] for c in group], 'prompt': prompt})

plan.insert(0, {'sheet': 0, 'ref': None, 'layout': '4x1', 'ids': [1, 21, 89, 137], 'prompt': '(pilot, see README)'})
plan.append({'sheet': 21, 'ref': 'sheet-21.png', 'layout': '4x1', 'ids': [c['n'] for c in tail] + ['untitled', 'untitled2'], 'prompt': None})
comp = Image.new('RGB', (2 * 256 + 16, 256), (255, 255, 255))
for k, c in enumerate(tail):
    comp.paste(Image.open(os.path.join(ROOT, c['game'], 'avatar', 'avatar.webp')).convert('RGB').resize((256, 256)), (k * 272, 0))
comp.save(os.path.join(HERE, 'refs', 'sheet-21.png'))
json.dump(plan, open(os.path.join(HERE, 'sheets.json'), 'w'), indent=1)
print(len(plan), 'sheets; tail', [c['n'] for c in tail])
print(plan[1]['prompt'])
