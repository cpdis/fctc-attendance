"""Put right what somebody who runs there says is wrong with the ground, without baking the whole lake again.

The bake (world.py) can't be repeated exactly, so a correction is laid into the tiles as they are: where the sand of the trail runs, where the asphalt ends,
what is lawn, which trees are not there, and then the light that those trees no longer take. Everything it does is in MENDS below. Each is done once: `mended` in
lap.json counts them, so add new ones at the end. Afterwards run birds.mjs, sights.mjs and roof.mjs again, for they ask where the trees are.

Usage: python3 tools/mend.py [--dry]
"""
import base64, json, math, sys, zlib
from pathlib import Path
import cv2
import numpy as np
import tiles as Q
from world import march, SHADOWS

DATA = Path(__file__).resolve().parent.parent / 'data'
X0, Z0, R = Q.X0, Q.Z0, Q.R
RUN = json.loads((DATA / 'lap.json').read_text())
unpack = lambda s, kind: np.frombuffer(zlib.decompress(base64.b64decode(s)), kind)
PATH = unpack(RUN['path'], '<i2').reshape(2, -1).T / 16
between = lambda a, b: [tuple(p) for p in PATH[a:b]]

# Said by Colin on 25 December 2026, with pictures, and held against the aerial he sent the day before. `box` is x0, z0, x1, z1.
MENDS = [
    # The trail does not turn up to the car park. It goes straight on along the shore, and you cross grass to get to it.
    dict(box=(-882, -640, -826, -588), trail=between(7800, 7884)[::-1] + [(-845.5, -601.2), (-852.5, -602.2), (-860, -602.3)] + between(236, 300)),
    # So the asphalt ends in a kerb, with grass from there to the trail.
    dict(box=(-875, -640, -826, -588), grass=[(-864, -613.2), (-853.6, -616.6), (-849.4, -618.6), (-845.6, -619.6), (-841, -618.6), (-837.2, -615.9), (-834, -614.6), (-834, -596), (-864, -596)]),
    # No trees between the car park and the trail, just grass.
    dict(box=(-946, -624, -828, -586), clear=[(-938, -608), (-927.4, -613.6), (-926.4, -598), (-905, -604.6), (-880, -609), (-862, -613.4), (-853, -616.8), (-845.6, -619.2), (-838, -615.4), (-836.5, -599), (-855, -600), (-880, -599.6), (-900, -596.8), (-922, -592.4), (-936, -587)], lawn=1),
    # Far fewer trees on the right past the playground: just a few on the lawn.
    dict(box=(-1036, -590, -950, -520), clear=[(-1031, -585), (-1010, -581), (-972, -582), (-962, -576.4), (-956.5, -569.4), (-967.4, -553.4), (-981, -538.4), (-989, -529), (-1003, -532), (-1016, -556), (-1033, -566)], lawn=1, keep=5, apart=13),
    # Only grass on the right before the footbridge, no bushes.
    dict(box=(-1128, -344, -1058, -280), clear=[(-1121, -334), (-1064.4, -334), (-1065.4, -316.6), (-1077.4, -306.4), (-1092, -298), (-1102.6, -292), (-1110, -286), (-1121, -290)], lawn=1),
    # The footbridge takes the red path over the drain: it lies where that path lies, and the path rises to it at both ends.
    dict(box=(-1150, -290, -1106, -258), deck=dict(points=[[-1120.9, -274.2], [-1133.1, -272.75]], width=2.6, y=.56, kind='red')),
]


# ---------------------------------------------------------------- the tiles as one sheet
def grow(d):
    """The other way round from tiles.smaller."""
    a = d.astype(int)
    for s in range(1, sum(a.shape) - 1):  # one slant after the other, for every cell needs those to its left and above
        j = np.arange(max(0, s - a.shape[1] + 1), min(a.shape[0], s + 1)); i = s - j
        l, u, c = np.where(i > 0, a[j, i - 1], 0), np.where(j > 0, a[j - 1, i], 0), np.where((i > 0) & (j > 0), a[j - 1, i - 1], 0)
        a[j, i] = (a[j, i] + np.clip(l + u - c, np.minimum(l, u), np.maximum(l, u))) & 255
    return a.astype('uint8')


class Sheet:
    def __init__(self, regions):
        self.regions, self.bits = regions, {}; i, j = zip(*regions); self.i0, self.j0 = min(i), min(j); self.x0, self.z0 = X0 + self.i0 * R, Z0 + self.j0 * R
        shape = ((max(j) - self.j0 + 1) * R + 1, (max(i) - self.i0 + 1) * R + 1); self.P = {k: np.zeros(shape, 'uint8') for k in Q.PLANES}
        for r in regions:
            bits, body = json.loads(self.file(r).read_text()); raw = np.frombuffer(zlib.decompress(base64.b64decode(body)), 'uint8').reshape(len(Q.PLANES), R + 1, R + 1); self.bits[r] = bits
            for k, a in zip(Q.PLANES, raw):
                self.P[k][self.cut(r)] = grow(a)
        self.gx, self.gz = np.meshgrid(self.x0 + .5 + np.arange(shape[1]), self.z0 + .5 + np.arange(shape[0]))
    file = staticmethod(lambda r: DATA / 'world' / f'r_{r[0]}_{r[1]}.json')

    def cut(self, r):
        a, b = (r[1] - self.j0) * R, (r[0] - self.i0) * R; return np.s_[a:a + R + 1, b:b + R + 1]

    def save(self):
        for r in self.regions:
            body = zlib.compress(b''.join(Q.smaller(self.P[k][self.cut(r)]).tobytes() for k in Q.PLANES), 9); text = json.dumps([self.bits[r], base64.b64encode(body).decode()], separators=(',', ':'))
            if text != self.file(r).read_text():
                self.file(r).write_text(text); print('wrote', self.file(r).name)

    def box(self, b):
        x0, z0, x1, z1 = b; return np.s_[int(z0 - self.z0):int(z1 - self.z0), int(x0 - self.x0):int(x1 - self.x0)]


def to_line(line, x, z):
    d = np.full(x.shape, 1e9)
    for (ax, az), (bx, bz) in zip(line[:-1], line[1:]):
        dx, dz = bx - ax, bz - az; t = np.clip(((x - ax) * dx + (z - az) * dz) / max(1e-9, dx * dx + dz * dz), 0, 1); d = np.minimum(d, np.hypot(x - ax - t * dx, z - az - t * dz))
    return d


def within(poly, x, z):
    """Metres into a shape, negative outside it."""
    inside = np.zeros(x.shape, bool)
    for (ax, az), (bx, bz) in zip(poly, poly[1:] + poly[:1]):
        inside ^= ((az > z) != (bz > z)) & (x < (bx - ax) * (z - az) / (bz - az + 1e-12) + ax)
    return to_line(poly + poly[:1], x, z) * np.where(inside, 1, -1)


# ---------------------------------------------------------------- mending
def main():
    S = Sheet([(i, j) for j in (2, 3) for i in (3, 4)]); P, before = S.P, {k: S.P[k].copy() for k in S.P}
    trees = unpack(RUN['trees'], '<i2').reshape(5, -1).T.copy(); gone = np.zeros(len(trees), bool); tx, tz, th = trees[:, 0] / 16, trees[:, 1] / 16, trees[:, 3] / 100
    for m in MENDS[RUN.get('mended', 0):]:
        b = S.box(m['box']); x, z = S.gx[b], S.gz[b]
        if 'trail' in m:
            P['dist'][b] = np.clip(np.rint(to_line(m['trail'], x, z) * 20), 0, 255)
        if 'grass' in m:
            into = within(m['grass'], x, z); was = P['pave'][b] / 32 - 4; now = np.maximum(was, np.minimum(into, 3.9)); P['pave'][b] = np.clip(np.rint(now * 32 + 128), 0, 255); P['lawn'][b] = np.where(into > -.5, 255, P['lawn'][b])
            P['cloth'][b] = np.where(now >= 3.9, 0, P['cloth'][b])
        if 'deck' in m:
            d = m['deck']; (ax, az), (bx, bz) = d['points']; l = math.hypot(bx - ax, bz - az); a = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l; o = abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / l; past = np.maximum(-a, a - l)
            ease = lambda p, q, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - p) / (q - p), 0, 1)); y = (P['high'][b].astype(int) << 8 | P['low'][b]) * Q.FINE + Q.DEEP; off = np.where(P['pave'][b] / 32 - 4 < 3.8, np.minimum(o, np.maximum(P['pave'][b] / 32 - 4 + 1.3, 0)), o)
            up = ease(9, 1, past) * ease(3.4, 1.7, off) * (past > -.8); P['high'][b], P['low'][b] = Q.split(np.maximum(y, y + (d['y'] - .03 - y) * up)); under = -past > 1.2
            P['pave'][b] = np.where(under & (o < 6), 255, P['pave'][b]); P['cloth'][b] = np.where(under & (o < 6), 0, P['cloth'][b]); RUN['decks'].append(d)
        if 'clear' in m:
            into = within(m['clear'], x, z); t = np.clip(into / 1.5 + .5, 0, 1); here = np.flatnonzero(within(m['clear'], tx, tz) > 0); stay = []
            for k in sorted(here, key=lambda k: -th[k]):  # the tallest stay, with room round them
                if len(stay) < m.get('keep', 0) and to_line(list(PATH[150:500]), tx[k:k + 1], tz[k:k + 1])[0] > 5 and all(math.hypot(tx[k] - tx[q], tz[k] - tz[q]) > m['apart'] for q in stay):
                    stay.append(k)
            gone[[k for k in here if k not in stay]] = True; print(len(here), 'trees there,', len(stay), 'stay', [(float(tx[k]), float(tz[k]), float(th[k]), int(trees[k, 4])) for k in stay])
            leaves = np.zeros(x.shape)
            for k in stay:
                r = np.hypot(x - tx[k], z - tz[k]) / (1 + th[k] * .28); leaves = np.maximum(leaves, th[k] * np.sqrt(np.clip(1 - r * r, 0, 1)) ** .5)
            for k in ('shrub', 'sprout', 'long'):
                P[k][b] = np.rint(P[k][b] * (1 - t))
            P['crown'][b] = np.rint(P['crown'][b] * (1 - t) + np.clip(leaves * 10, 0, 255) * t); P['lawn'][b] = np.rint(P['lawn'][b] * (1 - t) + 255 * m['lawn'] * t)
    # The light that the trees took. Only the change is laid on, so that walls and hills keep what was worked out for them.
    if (before['crown'] != P['crown']).any():
        ground = ((P['high'].astype(int) << 8 | P['low']) * Q.FINE + Q.DEEP).astype('float32'); none = np.full(ground.shape, -99, 'float32'); az, alt = (math.radians(v) for v in SHADOWS)
        old, new = ([ground, np.where(p['crown'] > 12, p['crown'] / 10, 0).astype('float32'), none] for p in (before, P)); see = lambda y, v, steps, dt: [march(ground, s, y, v, steps, dt) for s in (old, new)]
        V = [math.sin(az) * math.cos(alt), math.sin(alt), -math.cos(az) * math.cos(alt)]; lit = lambda k, d: P.__setitem__(k, np.clip(np.rint(before[k] + cv2.GaussianBlur(d.astype('float32'), (0, 0), .9) * 255), 0, 255).astype('uint8'))
        for n, y in enumerate((.8, 4., 8.)):
            a, c = see(y, V, 90, 2.); lit(f'sun{n}', c - a)
        d, w = 0, 0
        for e, m in ((18, 6), (40, 6), (68, 4)):
            for q in np.arange(m) * 360 / m + e:
                e_, q_ = math.radians(e), math.radians(q); v = [math.cos(q_) * math.cos(e_), math.sin(e_), math.sin(q_) * math.cos(e_)]; k = v[1] * math.cos(e_) * (1 if e < 60 else 1.2); a, c = see(.4, v, int(17 / v[1] / 1.4) + 1, 1.4); d, w = d + (c - a) * k, w + k
        lit('sky', d / w)
    print({k: int((before[k] != P[k]).sum()) for k in P if (before[k] != P[k]).any()}, gone.sum(), 'trees gone of', len(trees))
    if '--dry' in sys.argv:
        return
    S.save(); RUN['mended'] = len(MENDS); RUN['trees'] = Q.pack(trees[~gone].T, 'int16')
    for t in RUN['things']:
        if t['kind'] == 'footbridge': t['path'] = next(d for d in RUN['decks'] if d.get('kind') == 'red')['points']
    (DATA / 'lap.json').write_text(json.dumps(RUN, separators=(',', ':')))


if __name__ == '__main__':
    main()
