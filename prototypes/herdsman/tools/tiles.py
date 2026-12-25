"""The shared shape of the world's files. src/place.js reads what this writes, so change both together.

The world is a grid of one-metre cells, cut into tiles of 64 m and, for loading, into regions of 4 by 4 tiles. A region holds one byte
for each cell in each of PLANES, with one more row and column than it covers, so that places can be read right up to its edge.
"""
import base64, json, zlib
from pathlib import Path
import numpy as np

T, SPAN = 64, 4                      # metres in a tile, tiles in a region
X0, Z0, COLS, ROWS = -2048, -1280, 44, 52  # where the first tile begins, in metres from the timber bridge, and how many tiles there are
R = T * SPAN
DEEP, FINE = -4., .002               # the lowest height that can be written, and the steps heights are written in
# dist: metres to the middle of the nearest path x20. crown: height of the canopy x10. wet: metres into the water, negative, x10 + 127.5.
# pool: where water stands after rain. high, low: the ground. sky: how much of it shows. sun0, sun1, sun2: sunlight at .8, 4 and 8 m.
# lawn: mown grass. bed: metres into a reed bed x8 + 128. pave: metres from paving x32 + 128. cloth: what the paving is made of.
# long, shrub, sprout: long grass, low shrubs and leafy cover.
PLANES = ['dist', 'crown', 'wet', 'pool', 'high', 'low', 'sky', 'sun0', 'sun1', 'sun2', 'lawn', 'bed', 'pave', 'cloth', 'long', 'shrub', 'sprout']


def split(y):
    """Heights in metres as two bytes."""
    v = np.clip(np.rint((np.asarray(y, float) - DEEP) / FINE), 0, 65535).astype(int)
    return (v >> 8).astype('uint8'), (v & 255).astype('uint8')


def smaller(a):
    """Each cell less what its neighbours lead you to expect (left + up - corner, kept between the two), which packs far better."""
    a = a.astype(int); l = np.pad(a, ((0, 0), (1, 0)))[:, :-1]; u = np.pad(a, ((1, 0), (0, 0)))[:-1]; c = np.pad(a, ((1, 0), (1, 0)))[:-1, :-1]
    return ((a - np.clip(l + u - c, np.minimum(l, u), np.maximum(l, u))) & 255).astype('uint8')


def write(folder, planes):
    """`planes` maps each name in PLANES to a whole-world array of bytes, one row and one column larger than the world. `have` says which tiles exist."""
    folder = Path(folder); folder.mkdir(parents=True, exist_ok=True)
    for f in folder.glob('r_*.json'): f.unlink()
    have, sizes = planes['have'], []
    for j in range(0, ROWS // SPAN):
        for i in range(0, COLS // SPAN):
            some = have[j * SPAN:(j + 1) * SPAN, i * SPAN:(i + 1) * SPAN]
            if not some.any(): continue
            cut = [planes[k][j * R:(j + 1) * R + 1, i * R:(i + 1) * R + 1] for k in PLANES]
            body = zlib.compress(b''.join(smaller(c).tobytes() for c in cut), 9)
            bits = int(sum(1 << n for n, v in enumerate(some.ravel()) if v))
            (folder / f'r_{i}_{j}.json').write_text(json.dumps([bits, base64.b64encode(body).decode()], separators=(',', ':'))); sizes.append(len(body))
    print(len(sizes), 'regions', round(sum(sizes) / 1e6, 2), 'MB, the largest', round(max(sizes) / 1e3), 'KB')


def pack(a, kind):
    """A list of numbers, packed for lap.json."""
    return base64.b64encode(zlib.compress(np.asarray(a, kind).tobytes(), 9)).decode()
