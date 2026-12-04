"""Painted fal textures (dev/tex/raw/*.png) -> seamless 512 px JPEGs in assets/tex/.

    python3 dev/tex/make.py

Ground layers keep their colour (grass, forest, dirt, sand, rock). Prop materials become grey detail maps packed three to a
JPEG (saved 4:4:4 so the channels don't bleed): detail-a = bark, leaves, wood; detail-b = stone, shingle, rock.
The shader multiplies a model's vertex colour by 2 * detail, so a detail map is centred on 0.5 and its palette comes from the
vertex colours. The seams are hidden by cross-fading a band of each edge with the far side (an overlap crop).
"""
import os
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'raw')
OUT = os.path.join(HERE, '..', '..', 'assets', 'tex')
SIZE, BAND = 512, 96


def load(name):
    return np.asarray(Image.open(os.path.join(RAW, name + '.png')).convert('RGB')).astype(np.float32) / 255


def seamless(a, band=BAND):
    """Cross-fade the first `band` columns/rows with the last ones and drop the last ones: the result wraps cleanly."""
    for axis in (1, 0):
        n = a.shape[axis]
        m = n - band
        t = np.linspace(0, 1, band, dtype=np.float32)
        t = t * t * (3 - 2 * t)
        shape = [1, 1, 1]; shape[axis] = band
        t = t.reshape(shape)
        head = np.take(a, range(0, band), axis=axis)
        tail = np.take(a, range(m, n), axis=axis)
        mid = np.take(a, range(band, m), axis=axis)
        a = np.concatenate([tail * (1 - t) + head * t, mid], axis=axis)
    return a


def resize(a, size=SIZE):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
    return np.asarray(im.resize((size, size), Image.LANCZOS)).astype(np.float32) / 255


def saturate(a, s):
    g = a.mean(axis=2, keepdims=True)
    return g + (a - g) * s


def save(a, name, sub=2):
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
    path = os.path.join(OUT, name + '.jpg')
    im.save(path, quality=86, subsampling=sub, optimize=True, progressive=True)
    print(f'{path}  {os.path.getsize(path) // 1024} KB')


def detail(name):
    a = resize(seamless(load(name)))
    lum = a @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
    d = 0.5 + (lum - lum.mean()) / (4 * lum.std())
    return np.clip(d, 0, 1)


os.makedirs(OUT, exist_ok=True)
# ground layers: a little less neon than painted, so they sit with the models
for name, sat in (('grass', 0.82), ('forest', 0.95), ('dirt', 0.78), ('sand', 0.9), ('rock', 0.95)):
    save(saturate(resize(seamless(load(name))), sat), name)
save(np.stack([detail('bark'), detail('leaves'), detail('wood')], axis=2), 'detail-a', sub=0)
save(np.stack([detail('stone'), detail('shingle'), detail('rock')], axis=2), 'detail-b', sub=0)
