"""Re-encode every PNG texture in a GLB as JPEG (in place). gltf-transform's `jpeg` needs sharp, which isn't
always installable; this only needs Pillow. Usage: python3 dev/meshy/jpeg-textures.py assets/models/elowen.glb [quality]"""
import io, json, struct, sys
from PIL import Image

path = sys.argv[1]; q = int(sys.argv[2]) if len(sys.argv) > 2 else 85
data = open(path, 'rb').read()
magic, ver, _ = struct.unpack_from('<4sII', data, 0)
assert magic == b'glTF'
jl, _ = struct.unpack_from('<II', data, 12)
gl = json.loads(data[20:20 + jl])
o = 20 + jl
bl, _ = struct.unpack_from('<II', data, o)
binc = data[o + 8:o + 8 + bl]
views = gl['bufferViews']
new = {}
for img in gl.get('images', []):
    if img.get('mimeType') != 'image/png': continue
    v = views[img['bufferView']]
    raw = binc[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]
    out = io.BytesIO(); Image.open(io.BytesIO(raw)).convert('RGB').save(out, 'JPEG', quality=q, optimize=True)
    new[img['bufferView']] = out.getvalue(); img['mimeType'] = 'image/jpeg'
# rebuild the binary chunk, every view 4-byte aligned
blob = bytearray()
for i, v in enumerate(views):
    chunk = new.get(i, binc[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']])
    while len(blob) % 4: blob.append(0)
    v['byteOffset'] = len(blob); v['byteLength'] = len(chunk); blob += chunk
while len(blob) % 4: blob.append(0)
gl['buffers'][0]['byteLength'] = len(blob)
js = json.dumps(gl, separators=(',', ':')).encode()
js += b' ' * (-len(js) % 4)
out = struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(js) + 8 + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob)
open(path, 'wb').write(out)
print(f'{path}: {len(data)//1024} KB -> {len(out)//1024} KB ({len(new)} texture(s) to JPEG)')
