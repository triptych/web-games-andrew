#!/usr/bin/env python3
"""The animatronics' meshes and paint. python3 game-197/dev/art/toys.py <folder of glb> <folder of cut-out pngs>
Each toy was painted (fal nano-banana-2), turned into a mesh (fal trellis-2) and cut out (fal birefnet). The mesh's own baked texture is blotchy at
this size, so the game projects the painting onto the mesh from the front instead: only the shape is kept here.
art/toys/<kind>.bin: 'LTT1', vertex count, index count (uint32 each), then int16 xyz (1 unit = 1/32000), int8 normals xyz + 0, uint16 indices.
art/toys/<kind>.webp: the painting, cropped to the figure, its edge colours spread outwards so no background shows at the rim. art/toppers/<kind>.webp: the figure itself, small."""
import sys, os, struct, json
import numpy as np
from PIL import Image, ImageFilter
glb, cut = sys.argv[1:3]; out = os.path.join(os.path.dirname(__file__), '../../art/toys'); os.makedirs(out, exist_ok=True)
for k in 'hen bear frog fox yeti octopus ghost mouse dragon cat'.split():
    b = open(f'{glb}/{k}.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bin = b[28 + n:]; pr = j['meshes'][0]['primitives'][0]
    def acc(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; return np.frombuffer(bin, {5126: '<f4', 5125: '<u4', 5123: '<u2'}[a['componentType']], a['count'] * c, o).reshape(a['count'], c)
    P = acc(pr['attributes']['POSITION']).astype(float); I = acc(pr['indices']).reshape(-1, 3).astype(int)
    if k == 'dragon': P = np.stack([-P[:, 2], P[:, 1], P[:, 0]], 1)              # it came out facing sideways
    q, inv = np.unique(np.round(P * 4000).astype(int), axis=0, return_inverse=True); P = q / 4000; I = inv.reshape(-1)[I]; I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
    N = np.zeros_like(P); f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); [np.add.at(N, I[:, c], f) for c in range(3)]; L = np.linalg.norm(N, axis=1); area = np.zeros(len(P)); [np.add.at(area, I[:, c], np.linalg.norm(f, axis=1)) for c in range(3)]; bad = L < area * 0.35 + 1e-12    # two skins back to back cancel out
    N[bad] = [0, 0.3, 0.95]; N /= np.linalg.norm(N, axis=1, keepdims=True)
    lo, hi = P.min(0), P.max(0); P = (P - (lo + hi) / 2) / (hi[1] - lo[1])            # one unit tall, centred
    with open(f'{out}/{k}.bin', 'wb') as h: h.write(b'LTT1' + struct.pack('<II', len(P), I.size)); h.write(np.round(P * 32000).astype('<i2').tobytes()); h.write(np.hstack([np.round(N * 127), np.zeros((len(N), 1))]).astype('i1').tobytes()); h.write(I.astype('<u2').tobytes())
    im = Image.open(f'{cut}/{k}.png').convert('RGBA'); im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 128 else 0).getbbox()); s = 640 / max(im.size); im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    t = im.copy(); t.thumbnail((160, 160)); os.makedirs(out + '/../toppers', exist_ok=True); t.save(f'{out}/../toppers/{k}.webp', quality=86)       # the shop's picture
    a = np.asarray(im).astype(float); w = (a[..., 3] > 225).astype(float); c = a[..., :3] * w[..., None]
    for _ in range(60):                                                                 # spread the figure's colours into the empty part
        if w.min() > 0: break
        W = sum(np.roll(w, s, ax) for s in (1, -1) for ax in (0, 1)); C = sum(np.roll(c, s, ax) for s in (1, -1) for ax in (0, 1)); m = (w == 0) & (W > 0); c[m] = C[m] / W[m][:, None]; w[m] = 1
    c[w == 0] = a[..., :3][a[..., 3] > 225].mean(0); Image.fromarray(c.clip(0, 255).astype('uint8')).save(f'{out}/{k}.webp', quality=86); print(k, len(P), I.size // 3, 'aspect mesh', round((hi[0] - lo[0]) / (hi[1] - lo[1]), 3) if k != 'dragon' else '-', 'art', round(im.width / im.height, 3))
