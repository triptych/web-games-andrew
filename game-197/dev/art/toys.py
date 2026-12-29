#!/usr/bin/env python3
"""The animatronics' meshes and paint. python3 game-197/dev/art/toys.py <folder of glb> <folder of cut-out pngs> [debug folder]   (needs numpy, pillow, opencv)
Each toy was painted (fal nano-banana-2), turned into a mesh (fal trellis-2) and cut out (fal birefnet). The mesh's own baked texture is blotchy at
this size, so the game projects the painting onto the mesh from the front. Mesh and painting don't quite agree about where the features are, so the
projection follows an optical flow from a front view of the baked mesh to the painting. Where the front view can't see, the painted colours spread along the mesh.
art/toys/<kind>.bin: 'LTT2', vertex count, index count (uint32 each), int16 xyz (1 unit = 1/32000), int8 normal xyz 0, int16 uv (1/32000), uint8 rgb + how
much of the painting to use, uint16 indices. art/toys/<kind>.webp: the painting, cropped, its edge colours spread outwards. art/toppers/<kind>.webp: small."""
import sys, os, io, struct, json
import numpy as np, cv2
from PIL import Image
glb, cut = sys.argv[1:3]; dbg = sys.argv[3] if len(sys.argv) > 3 else None; out = os.path.join(os.path.dirname(__file__), '../../art/toys'); os.makedirs(out + '/../toppers', exist_ok=True); os.makedirs(out, exist_ok=True)
only = os.environ.get('ONLY', '').split(',') if os.environ.get('ONLY') else None

def spread(c, w, n):
    """Grow the known colours (w = 1) into the unknown."""
    c = c * w[..., None]
    for _ in range(n):
        if w.min() > 0: break
        W = sum(np.roll(w, s, ax) for s in (1, -1) for ax in (0, 1)); C = sum(np.roll(c, s, ax) for s in (1, -1) for ax in (0, 1)); m = (w == 0) & (W > 0); c[m] = C[m] / W[m][:, None]; w[m] = 1
    return c, w

# What the painting never shows: the back, in bands from the feet (-0.5) to the top (0.5), each one flat colour. all: the front takes it too
FLOW = {'ghost': 0, 'bear': 0, 'frog': 0, 'fox': 0, 'yeti': 0}       # these already line up with their paintings
NEAR = {'frog': 0.16, 'yeti': 0.09}     # how far behind the front skin still counts as front
BACK = {
    'hen': [(-.345, -.215, (250, 240, 228), 'all'), (-.215, .16, (243, 150, 176)), (.16, .41, (250, 246, 240)), (.41, .5, (240, 140, 170))], 'bear': [(-.3, .35, (124, 66, 40)), (.35, .5, (76, 138, 88))], 'frog': [(-.34, .42, (84, 150, 66)), (.42, .5, (214, 176, 110))],
    'fox': [(-.4, -.3, (244, 242, 246)), (-.3, -.23, (240, 160, 184)), (-.23, -.195, (228, 104, 34)), (-.195, -.115, (244, 242, 246)), (-.115, .08, (134, 62, 186)), (.08, .335, (232, 108, 36)), (.335, .385, (38, 160, 160)), (.385, .5, (232, 108, 36))], 'yeti': [(-.34, .015, (240, 241, 244)), (.015, .12, (168, 36, 44)), (.12, .5, (240, 241, 244))],
    'octopus': [(-.3, .27, (238, 142, 160)), (.27, .345, (84, 190, 214)), (.345, .5, (238, 142, 160))], 'mouse': [(-.27, -.09, (240, 236, 228)), (-.09, -.055, (240, 134, 44)), (-.055, .1, (240, 236, 228)), (.1, .135, (190, 194, 204)), (.135, .5, (150, 150, 160))],
    'cat': [(-.37, .075, (249, 246, 240)), (.075, .115, (190, 34, 38)), (.115, .5, (249, 246, 240))], 'ghost': [(-.5, -.45, (190, 134, 204), 'all'), (-.45, .0, (202, 150, 214)), (.0, .27, (247, 245, 242)), (.27, .5, (208, 158, 220))],
}
for k in 'hen bear frog fox yeti octopus ghost mouse dragon cat'.split():
    if only and k not in only: continue
    b = open(f'{glb}/{k}.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); bin = b[28 + n:]; pr = j['meshes'][0]['primitives'][0]
    def acc(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); c = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}[a['type']]; return np.frombuffer(bin, {5126: '<f4', 5125: '<u4', 5123: '<u2'}[a['componentType']], a['count'] * c, o).reshape(a['count'], c)
    P0 = acc(pr['attributes']['POSITION']).astype(float); T0 = acc(pr['attributes']['TEXCOORD_0']).astype(float); I0 = acc(pr['indices']).reshape(-1, 3).astype(int)
    v = j['bufferViews'][j['images'][0]['bufferView']]; tex = np.asarray(Image.open(io.BytesIO(bin[v.get('byteOffset', 0):][:v['byteLength']])).convert('RGB')).astype(np.float32); th, tw = tex.shape[:2]
    if k == 'dragon': P0 = np.stack([-P0[:, 2], P0[:, 1], P0[:, 0]], 1)              # it came out facing sideways
    lo, hi = P0.min(0), P0.max(0); P0 = (P0 - (lo + hi) / 2) / (hi[1] - lo[1])            # one unit tall, centred
    q, inv = np.unique(np.round(P0 * 4000).astype(int), axis=0, return_inverse=True); inv = inv.reshape(-1); P = q / 4000; I = inv[I0]; keep = (I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2]); I = I[keep]; I0 = I0[keep]
    f = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); N = np.zeros_like(P); area = np.zeros(len(P))
    for c in range(3): np.add.at(N, I[:, c], f); np.add.at(area, I[:, c], np.linalg.norm(f, axis=1))
    L = np.linalg.norm(N, axis=1); gone = L < area * 0.35 + 1e-12; N /= np.maximum(L, 1e-12)[:, None]; N[gone] = 0    # two skins back to back cancel out: such a corner leans the way its neighbours do
    ee = np.vstack([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]); ee = np.vstack([ee, ee[:, ::-1]])
    for _ in range(12):
        a = np.zeros_like(N); np.add.at(a, ee[:, 0], N[ee[:, 1]]); l = np.linalg.norm(a, axis=1); m = gone & (l > .2); N[m] = a[m] / l[m][:, None]
    N[np.linalg.norm(N, axis=1) < .5] = [0, .3, .95]
    # the baked colour at each vertex, averaged over the faces that meet there
    col = np.zeros((len(P), 3)); cn = np.zeros(len(P)); small = cv2.blur(tex, (9, 9))
    for w in ([.7, .15, .15], [.15, .7, .15], [.15, .15, .7]):
        t = sum(T0[I0[:, c]] * w[c] for c in range(3)); s = small[np.clip((t[:, 1] % 1 * th).astype(int), 0, th - 1), np.clip((t[:, 0] % 1 * tw).astype(int), 0, tw - 1)]; c = int(np.argmax(w)); np.add.at(col, I[:, c], s); np.add.at(cn, I[:, c], 1)
    col /= np.maximum(cn, 1)[:, None]
    # a front view of the baked mesh
    R = 512; hw = np.abs(P[:, 0]).max(); W = int(round(2 * hw * R)); px = np.stack([(P[:, 0] + hw) * R, (0.5 - P[:, 1]) * R], 1); Z = np.full((R, W), -9.0); B = np.zeros((R, W, 3), np.float32)
    for t, t0 in zip(I, I0):
        a = px[t]; x0, y0 = np.floor(a.min(0)).astype(int); x1, y1 = np.ceil(a.max(0)).astype(int); x0 = max(x0, 0); y0 = max(y0, 0); x1 = min(x1, W - 1); y1 = min(y1, R - 1); d = (a[1, 0] - a[0, 0]) * (a[2, 1] - a[0, 1]) - (a[2, 0] - a[0, 0]) * (a[1, 1] - a[0, 1])
        if abs(d) < 1e-9 or x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5); u = ((X - a[0, 0]) * (a[2, 1] - a[0, 1]) - (a[2, 0] - a[0, 0]) * (Y - a[0, 1])) / d; v = ((a[1, 0] - a[0, 0]) * (Y - a[0, 1]) - (X - a[0, 0]) * (a[1, 1] - a[0, 1])) / d; m = (u >= -.02) & (v >= -.02) & (u + v <= 1.02); z = P[t[0], 2] * (1 - u - v) + P[t[1], 2] * u + P[t[2], 2] * v; zz = Z[y0:y1 + 1, x0:x1 + 1]; m &= z > zz
        if not m.any(): continue
        zz[m] = z[m]; uv = T0[t0[0]] * (1 - u - v)[m][:, None] + T0[t0[1]] * u[m][:, None] + T0[t0[2]] * v[m][:, None]; B[y0:y1 + 1, x0:x1 + 1][m] = tex[np.clip((uv[:, 1] % 1 * th).astype(int), 0, th - 1), np.clip((uv[:, 0] % 1 * tw).astype(int), 0, tw - 1)]
    # the painting, in the same frame
    im = Image.open(f'{cut}/{k}.png').convert('RGBA'); im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 128 else 0).getbbox()); t = im.copy(); t.thumbnail((160, 160)); t.save(f'{out}/../toppers/{k}.webp', quality=86)
    A = np.asarray(im.resize((W, R), Image.LANCZOS)).astype(np.float32); am = A[..., 3] > 128; bm = Z > -8
    def prep(c, m):
        g = cv2.cvtColor(np.clip(c[..., :3], 0, 255).astype(np.uint8), cv2.COLOR_RGB2GRAY).astype(np.float32); g = (g - g[m].mean()) / g[m].std() * 45 + 128; g[~m] = 30; return cv2.GaussianBlur(np.clip(g, 0, 255), (0, 0), 1.6).astype(np.uint8)
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); dis.setFinestScale(1); dis.setVariationalRefinementAlpha(40); fl = dis.calc(prep(B, bm), prep(A, am), None); wm = cv2.GaussianBlur(bm.astype(np.float32), (0, 0), 5); fl = fl * FLOW.get(k, 1); fl = cv2.GaussianBlur(fl * bm[..., None], (0, 0), 5) / np.maximum(wm, .05)[..., None]
    ix = np.clip(px[:, 0].astype(int), 0, W - 1); iy = np.clip(px[:, 1].astype(int), 0, R - 1); F = fl[iy, ix]; uv = np.stack([(px[:, 0] + F[:, 0]) / W, 1 - (px[:, 1] + F[:, 1]) / R], 1)
    # how far to trust the painting: seen from the front, and facing it
    near = cv2.erode(np.where(bm, Z, 9).astype(np.float32), np.ones((5, 5))); see = P[:, 2] > near[iy, ix] - NEAR.get(k, 0.05); w = np.clip((np.abs(N[:, 2]) - 0.1) / 0.25, 0, 1) * see
    if FLOW.get(k, 1) == 0: w = w * cv2.erode(am.astype(np.uint8), np.ones((13, 13) if k == 'frog' else (5, 5)))[np.clip(((1 - uv[:, 1]) * R).astype(int), 0, R - 1), np.clip((uv[:, 0] * W).astype(int), 0, W - 1)]      # off the edge of the painting there is nothing to use
    E = np.vstack([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]); E = np.vstack([E, E[:, ::-1]])
    def around(v): s = np.zeros((len(P),) + v.shape[1:]); c = np.zeros(len(P)); np.add.at(s, E[:, 0], v[E[:, 1]]); np.add.at(c, E[:, 0], 1); return s, c
    # close small holes in what counts as seen, or the two kinds of paint meet in ragged patches
    face = (np.abs(N[:, 2]) > .3) & (P[:, 2] > near[iy, ix] - 0.16)
    for _ in range(4): s, c = around((w > .5).astype(float)); w = np.where(face & (s / np.maximum(c, 1) > .45), np.maximum(w, .85), w)
    s, c = around(w); w = np.where(w > .5, np.maximum(w, s / np.maximum(c, 1)), w)
    # where it can't be seen, the painting's colours spread over the mesh from the parts that can; a part with nothing painted on it keeps its baked colour
    paint = cv2.GaussianBlur(A[..., :3], (0, 0), 2)[np.clip((1 - uv[:, 1]) * R, 0, R - 1).astype(int), np.clip(uv[:, 0] * W, 0, W - 1).astype(int)]; g = w > .8; base = np.clip(col * (paint[g].mean(0) / np.maximum(col[g].mean(0), 1)), 0, 255); known = g.copy(); col = np.where(g[:, None], paint, 0)
    for _ in range(80):
        if known.all(): break
        s, c = around(np.hstack([col * known[:, None], known[:, None]])); m = ~known & (s[:, 3] > 0); col[m] = s[m, :3] / s[m, 3:]; known |= m
    col[~known] = base[~known]
    # the spread colour can carry an ear or a seam a long way round; where the baked mesh, smoothed, clearly says otherwise, believe that
    soft = base.copy()
    for _ in range(10): s, c = around(soft); soft = np.where((c > 0)[:, None], soft * .35 + s / np.maximum(c, 1)[:, None] * .65, soft)
    far = np.linalg.norm(soft - col, axis=1); m = ~g & (far > 45) & (soft.sum(1) > 150); mix = np.clip((far - 45) / 40, 0, 1)[:, None]; col = np.where(m[:, None], col * (1 - mix) + soft * mix, col)
    for _ in range(6): s, c = around(col); m = ~g & (c > 0); col[m] = col[m] * .4 + s[m] / c[m][:, None] * .6
    red = (col[:, 0] > 150) & (col[:, 1] < 90) & (col[:, 2] < 90)
    for lo2, hi2, c2, *o2 in BACK.get(k, []):
        y = P[:, 1]; band = np.clip((y - lo2) / .012 + .5, 0, 1) * np.clip((hi2 - y) / .012 + .5, 0, 1); m = band * (1.0 if o2 else 1 - w)
        if not o2: m = m * (N[:, 2] < .45)
        if k == 'yeti' and c2[1] < 90: m = m * (np.abs(P[:, 0]) < .2)
        if k == 'mouse': m = m * ~red                                              # the rocket
        if k == 'fox': m = m * ~((P[:, 2] < -.1) & (y < .08))                      # the tail
        if k == 'fox' and c2[2] > 180: m = m * ~((np.abs(P[:, 0]) > .215) & (y < .0))   # and the paws
        col = col * (1 - m[:, None]) + np.array(c2) * m[:, None]
        if o2: w = np.where(m > .5, .0, w)
    # and lone specks of painting in an unseen patch, or the other way round, go with their neighbours
    for _ in range(3): s, c = around((w > .5).astype(float)); a = s / np.maximum(c, 1); w = np.where((w > .5) & (a < .4), .1, np.where((w <= .5) & (a > .62) & (np.abs(N[:, 2]) > .2), .9, w))
    with open(f'{out}/{k}.bin', 'wb') as h:
        h.write(b'LTT2' + struct.pack('<II', len(P), I.size)); h.write(np.round(P * 32000).astype('<i2').tobytes()); h.write(np.hstack([np.round(N * 127), np.zeros((len(N), 1))]).astype('i1').tobytes()); h.write(np.round(np.clip(uv, 0, 1) * 32000).astype('<i2').tobytes()); h.write(np.hstack([col, w[:, None] * 255]).round().astype('u1').tobytes()); h.write(I.astype('<u2').tobytes())
    s = 640 / max(im.size); im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS); a = np.asarray(im).astype(float); c, w1 = spread(a[..., :3].copy(), (a[..., 3] > 225).astype(float), 60); c[w1 == 0] = a[..., :3][a[..., 3] > 225].mean(0); Image.fromarray(c.clip(0, 255).astype('uint8')).save(f'{out}/{k}.webp', quality=86)
    print(k, len(P), I.size // 3, 'moved', np.abs(F).mean().round(1), 'max', np.abs(F).max().round(1), 'painted', round(w.mean(), 2))
    if dbg: g = np.meshgrid(np.arange(W), np.arange(R)); wp = cv2.remap(A[..., :3], (g[0] + fl[..., 0]).astype(np.float32), (g[1] + fl[..., 1]).astype(np.float32), cv2.INTER_LINEAR); wp[~bm] = 0; Image.fromarray(np.hstack([B, wp, A[..., :3]]).clip(0, 255).astype('uint8')).save(f'{dbg}/{k}.jpg')
