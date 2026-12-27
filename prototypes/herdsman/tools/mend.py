"""Put right what somebody who runs there says is wrong with the ground, without baking the whole lake again.

The bake (world.py) can't be repeated exactly, so a correction is laid into the tiles as they are: where the sand of the trail runs, where the asphalt ends,
what is lawn, which trees are not there, and then the light that those trees no longer take. Everything it does is in MENDS below. Each is done once: `mended` in
lap.json counts them, so add new ones at the end. Afterwards run birds.mjs, sights.mjs and roof.mjs again, for they ask where the trees are.

Usage: python3 tools/mend.py [--dry] [--dark]   --dry writes nothing, --dark leaves the light as it was, for a quick look
"""
import base64, json, math, sys, zlib
from pathlib import Path
import cv2
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter1d
from scipy.spatial import cKDTree
import tiles as Q
from world import march, SHADOWS

DATA = Path(__file__).resolve().parent.parent / 'data'
X0, Z0, R = Q.X0, Q.Z0, Q.R
RUN = json.loads((DATA / 'lap.json').read_text())
unpack = lambda s, kind: np.frombuffer(zlib.decompress(base64.b64decode(s)), kind)
PATH = unpack(RUN['path'], '<i2').reshape(2, -1).T / 16
between = lambda a, b: [tuple(p) for p in PATH[a:b]]

# The middle of the carriageway of John Sanders Drive on the lake's side, the way you run. It is 7.5 m wide.
SANDERS = [(435.7, 878), (412.3, 871.4), (391, 862.6), (369.9, 852.9), (349.5, 841.2), (329.2, 827.5), (311.3, 811.8), (293.4, 796.2), (277.3, 778.9), (263.2, 760.5), (250.2, 741), (239.2, 719.9), (230.2, 698.7), (223, 676.2), (215.6, 653.4), (211.1, 629.9), (209, 606), (207.2, 582.1), (206.6, 558.1), (206.4, 534.1), (205.9, 510.1), (206.2, 486.1), (205.6, 462.1), (205.2, 438.1), (204.8, 414.2), (204.2, 390.1), (202.8, 366.1), (201.3, 342.2), (199, 318.3), (195.6, 294.5), (192.1, 270.8), (188, 247.2), (182.2, 223.9), (176.5, 200.8), (169.8, 177.8), (163, 154.8), (155, 132.2), (146.8, 109.7), (137.8, 87.4), (128, 65.4), (118.1, 43.4), (107, 22), (95.8, 0.6), (84.1, -20.3), (72, -41.6), (58.9, -61.8), (45.4, -82.6), (30.8, -101.7), (16.2, -121.1), (1.3, -140.2), (-15.2, -158.6), (-31.4, -176.3), (-48, -194), (-65.3, -210.8), (-82.6, -227.7), (-100.6, -243.8), (-119, -259), (-138.1, -274), (-157.7, -288.6), (-177.3, -302.5), (-197.2, -316.5), (-218.4, -328.6), (-239.1, -340.8), (-259.8, -352.9), (-280.4, -365.3), (-301, -377.6), (-321.6, -389.9), (-342.3, -402.1), (-362.7, -414.7), (-383.4, -426.9), (-403.8, -439.5), (-424.4, -451.9), (-444.8, -464.4), (-465, -477.5), (-485.8, -489.4), (-506.3, -501.9), (-526.8, -514.4), (-547.4, -526.7), (-568, -539), (-588.3, -551.8)]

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
    # Said on 26 December. The red path lies right against John Sanders Drive all the way, without a gap and with no grass between, and the lap comes out of the woods
    # straight on to it. Only at the first corner is there a verge, which narrows to nothing. `lap` says where you run on it: from where to where, and how long you take to get there.
    dict(box=(-640, -600, 440, 905), beside=dict(road=SANDERS, verge=[(0, 9), (52, 9), (78, 5), (104, 0), (9e9, 0)]), lap=[(5252, 5262, 5284, 5306), (5774, 5794, 5838, 5856), (6700, 6738, 7128, 7164)],
         away=[[(224, 841), (240, 844), (262, 842.5), (285, 836), (305, 834)]], trees=dict(median=9, wood=(5.2, 17, 5)),
         things=[('fence', (367.85, 857.05), dict(path=[[390.2, 867.8], [384.7, 865.4], [379.2, 862.9], [373.6, 860.4], [368.1, 857.7], [362.7, 854.8], [359.1, 852.8]])), ('fence', (-503.46, -494.02), None)]),  # the log rail stands on that verge, and the one by the pony club stood in your way
    # No water on the right of the trails between that road and the lake, unless it has rained for weeks.
    dict(box=(160, 735, 226, 836), dry=[(172, 744), (190, 744), (212, 800), (214, 828), (192, 828), (170, 770)]),
    # So the drain is dry on the right of the timber bridge too, no puddle lies on those trails, and the sign by the road stands on the lake's side of the path.
    dict(box=(-10, -74, 52, 8), dry=[(13, 1), (17, -13), (25, -28), (33, -43), (42, -58), (41, -68), (29, -68), (26, -62), (19, -47), (11, -32), (3, -17), (-1, 1)], puddles=(5250, 7000), sign=(6871, -1)),
    # One path goes round the pony club, and on its right there is grass, a single row of leaning trees and the paddock's fence. No wood.
    dict(box=(-732, -520, -480, -270), away=[[(-580, -353), (-584, -344), (-587, -334), (-590, -326)]], open=(7166, 7640, 1.4, 34), row=(7178, 7600, 2.7, 3.9, 8.5), lawn=.85),
    # The last stretch has mown grass on its right as far as the lane, and one big tree.
    dict(box=(-856, -626, -712, -530), clear=[(-850, -606), (-842, -616.5), (-800, -607), (-760, -594), (-737, -584.5), (-724, -574), (-721.5, -545), (-722, -530), (-731, -530), (-732.6, -550), (-737, -565), (-746, -579), (-757, -588.6), (-771, -594.2), (-783, -596), (-800, -596.4), (-812, -599), (-828, -601), (-838, -602.4)], lawn=1, plant=[(-822.5, -603, 16.5, 1)]),
    # The mound is a terrace: nearly upright toward the trail, broad and flat on top, and it runs out gently on the far side. You get up it at its east end.
    dict(box=(-1475, 330, -1280, 432), mound=dict(lip=402, back=(361, 387), bits=True), side=[(-1302.2, 401.2), (-1307, 402.6), (-1313, 401.5), (-1320, 398.4), (-1328, 395.2), (-1338, 393.4), (-1350, 393), (-1362, 394), (-1374, 396), (-1383.5, 398.6)]),
    # The storage yard's roads stop behind its fence. None of them comes out to the lake path, or lies across it.
    dict(box=(-470, 1610, -330, 1650), red=True, grass=[(-380, 1627), (-335, 1626.8), (-335, 1633), (-380, 1633)]), dict(box=(-384, 1610, -350, 1640), grass=[(-373, 1618), (-361, 1618), (-361, 1623.5), (-373, 1623.5)]),
    # And where they met it, the path keeps its own width.
    dict(box=(-384, 1616, -326, 1634), even=1.25),
    # A last puddle right of the inner trail.
    dict(box=(76, 100, 98, 126), dry=[(82.5, 107), (92.5, 107), (92.5, 118), (82.5, 118)]),
    # Where the mound's new front met the old slope a ridge was left standing, over half a metre high, with a ditch behind it.
    dict(box=(-1404, 404, -1312, 428), foot=(408, 417)),
    # Said on 27 December, and seen on Street View: the sand goes on past the car park, where the lawn had been laid over it. By the water, where the lap leaves it, stands a
    # great spreading gum with nothing but reeds and low bushes round it. src/sets/home.js draws the tree itself; here is only its shade.
    dict(box=(-950, -626, -816, -578), sand=(.9, 2.6)),
    dict(box=(-876, -632, -812, -566), great=dict(at=(-844.3, -597.9), high=18, wide=11.5, alone=8.6)),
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
        self.regions, self.bits = [r for r in regions if self.file(r).exists()], {}; i, j = zip(*regions); self.i0, self.j0 = min(i), min(j); self.x0, self.z0 = X0 + self.i0 * R, Z0 + self.j0 * R
        shape = ((max(j) - self.j0 + 1) * R + 1, (max(i) - self.i0 + 1) * R + 1); self.P = {k: np.zeros(shape, 'uint8') for k in Q.PLANES}
        for r in self.regions:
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


def walk(line, step=1.):
    """A line with a point every `step` metres, its corners rounded off, and which way is right at each of them."""
    p = np.array(line, float); d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; q = CubicSpline(d, p)(np.arange(0, d[-1], step)); t = np.gradient(q, axis=0); t /= np.hypot(*t.T)[:, None]
    return q, np.c_[-t[:, 1], t[:, 0]]


ease = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
WIDE, KERB, HALF = 3.75, .3, 1.7  # half the carriageway, the kerb, and half the red path


# ---------------------------------------------------------------- mending
def along_road(S, P, b, m, path, trees):
    """Lays the red path against a road and moves the lap on to it. Gives back the lap, and the trees with those on the path taken out and new ones where the old path ran."""
    x, z = S.gx[b], S.gz[b]; mid, right = walk(m['beside']['road']); far, near = cKDTree(mid).query(np.stack([x, z], -1), distance_upper_bound=60); near = np.minimum(near, len(mid) - 1)
    q = -((x - mid[near, 0]) * right[near, 0] + (z - mid[near, 1]) * right[near, 1]); on = np.isfinite(far) & (near > 0) & (near < len(mid) - 1)  # metres to the left of the middle of the road
    q = np.where(on, q, 99); verge = np.interp(np.arange(len(mid)), *zip(*m['beside']['verge'])); axis = WIDE + verge + KERB + HALF; line = mid - right * axis[:, None]
    # The lap: over to the path, along it, and off again.
    old = path.copy(); tree = cKDTree(line)
    for s0, s1, s2, s3 in m['lap']:
        s = np.arange(s0, s3 + 1); w = np.minimum(ease(s0, s1, s), ease(s3, s2, s))[:, None]; t = gaussian_filter1d(tree.query(old[s])[1].astype(float), 4); path[s] = old[s] * (1 - w) + np.stack([np.interp(t, np.arange(len(line)), line[:, a]) for a in (0, 1)], -1) * w
        k = np.hypot(*np.diff(path[s0 - 1:s3 + 2], axis=0).T); print('lap', s0, s3, 'steps', k.min().round(2), k.max().round(2), 'moved by', np.hypot(*(path[s] - old[s]).T).max().round(1))
        d = np.r_[0, np.cumsum(np.hypot(*np.diff(path[s0:s3 + 1], axis=0).T))]; e = np.linspace(0, d[-1], len(s)); path[s] = np.c_[np.interp(e, d, path[s, 0]), np.interp(e, d, path[s, 1])]  # one point a metre, as near as the new length allows
    dist = lambda lines: np.min([cv2_line(l, x, z) for l in lines], 0)
    part = lambda p: p[5150:7300:2]; was, now = dist([part(old)]), dist([part(path)]); d = P['dist'][b] / 20; gone = dist(m['away']); moved = abs(was - now) > .05; keep = np.where((abs(d - was) < .8) & moved | (gone < was + 2) & (gone < 14), 99, d)
    P['dist'][b] = np.clip(np.rint(np.minimum(np.minimum(keep, now), dist([line[::2]])) * 20), 0, 255)
    # Paving, as metres to its edge: everything else as it was, the road from its own middle, and the path as one piece with it.
    pave, cloth = P['pave'][b] / 32 - 4, P['cloth'][b]; strip = (pave < 0) & (cloth == 64) & (q > WIDE - .6) & (q < 26) & (near > 30); rest = (pave < 0) & ~strip & ~((abs(q) < WIDE + 1.2) & (cloth == 0))
    out, lab = cv2.distanceTransformWithLabels(np.where(rest, 0, 1).astype('uint8'), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); edge = np.zeros(lab.max() + 1); edge[lab[rest]] = pave[rest]
    sd = np.where(rest, pave, out + edge[lab]); south = cv2_line(path[5180:5268], x, z) - HALF; sd = np.minimum(sd, np.where(abs(z - 890) < 60, south, 99)); a = q - axis[near]; red = np.where(on, abs(a) - HALF, 99)
    sd = np.minimum(np.minimum(sd, red), np.where(on, abs(q) - WIDE, 99)); one = on & (verge[near] < .3); top = axis[near] + HALF; sd = np.where(one, np.minimum(sd, abs(q - (top - WIDE) / 2) - (top + WIDE) / 2), sd)
    P['pave'][b] = np.where((abs(q) < 34) | (south < 6) & (z > 862), np.clip(np.rint(sd * 32 + 128), 0, 255), P['pave'][b]); drive = on & (q > -30) & (q < WIDE + KERB) & (cloth == 0); P['cloth'][b] = np.where((red < 2.5) & (a > -HALF - KERB / 2) | (south < 2) & (z > 862), 64, np.where(drive | (abs(q) < WIDE + KERB / 2) & on, 4, np.where(strip, 0, cloth)))
    # The path lies as high as the road beside it, and what is left of the old one is woodland floor.
    y = (P['high'][b].astype(int) << 8 | P['low'][b]) * Q.FINE + Q.DEEP; c = np.array([[y[int(pz - z[0, 0] + .5), int(px - x[0, 0] + .5)] for px, pz in np.clip(mid - right * o, [x[0, 0], z[0, 0]], [x[0, -1], z[-1, 0]])] for o in (1.5, 2.5, 3.2)]).mean(0); level = gaussian_filter1d(c, 5)[near] + .02
    t = np.where(on & (verge[near] < 3), ease(axis[near] + HALF + 3.5, axis[near] + HALF + .3, q) * ease(2.4, 3.4, q) * ease(3, 0, verge[near]), 0); P['high'][b], P['low'][b] = Q.split(y + (level - y) * t)
    clear = on & (red < .5); 
    for k in ('lawn', 'shrub', 'sprout', 'long'): P[k][b] = np.where(clear, 0, P[k][b])
    # Trees: none on the path, a row in the median, and more at the edge of the wood.
    tx, tz = trees[:, 0] / 16, trees[:, 1] / 16; cell = lambda v: (np.clip((tz - z[0, 0] + .5).astype(int), 0, z.shape[0] - 1), np.clip((tx - x[0, 0] + .5).astype(int), 0, x.shape[1] - 1)); inside = (tx > x[0, 0]) & (tx < x[0, -1]) & (tz > z[0, 0]) & (tz < z[-1, 0]); i = cell(0)
    out_ = inside & ((red[i] < 1.4) | moved[i] & (P['dist'][b][i] < 42)); print(out_.sum(), 'trees stood in the way'); R = np.random.default_rng(26); have = [tuple(v) for v in np.c_[tx, tz][inside & ~out_]]; new = []; look = trees[inside & (red[i] < 25)]
    ground = lambda px, pz: int(round(((int(P['high'][b][int(pz - z[0, 0] + .5), int(px - x[0, 0] + .5)]) << 8 | int(P['low'][b][int(pz - z[0, 0] + .5), int(px - x[0, 0] + .5)])) * Q.FINE + Q.DEEP) * 100))
    def plant(px, pz, h, kind, room):
        if not (x[0, 0] + 2 < px < x[0, -1] - 2 and z[0, 0] + 2 < pz < z[-1, 0] - 2) or any(abs(px - u) < room and abs(pz - v) < room and math.hypot(px - u, pz - v) < room for u, v in have): return
        have.append((px, pz)); new.append((round(px * 16), round(pz * 16), ground(px, pz), round(h * 100), kind))
    gap, (lo, hi, every) = m['trees']['median'], m['trees']['wood']; s = 6.
    while s < len(mid) - 6:
        c = mid[int(s)] + right[int(s)] * (7.6 + R.uniform(-1.1, 1.1)); j = (int(c[1] - z[0, 0] + .5), int(c[0] - x[0, 0] + .5))
        if 0 <= j[0] < z.shape[0] and 0 <= j[1] < z.shape[1] and sd[j] > 1.6: plant(*c, R.uniform(6, 10.5), 1, 5)
        s += gap * R.uniform(.7, 1.45)
    for s in np.arange(110, len(mid) - 60, 1.5):
        o = axis[int(s)] + HALF + R.uniform(lo - 3.5, hi); c = mid[int(s)] - right[int(s)] * o; j = (int(c[1] - z[0, 0] + .5), int(c[0] - x[0, 0] + .5))
        if 0 <= j[0] < z.shape[0] and 0 <= j[1] < z.shape[1] and P['crown'][b][j] < 60 and P['dist'][b][j] > 60 and sd[j] > 2.4 and P['wet'][b][j] > 140: plant(*c, R.uniform(4.5, 11), int(R.random() < .62), every)
    print(len(new), 'trees planted'); crown(P, b, x, z, new); return path, np.r_[trees[~out_], np.array(new, trees.dtype).reshape(-1, 5)]


def beside(path, s0, s1, x, z):
    """How far to the right of the lap a place lies, between two points on it. 99 for what is nearer to another part."""
    k = cKDTree(path).query(np.stack([x, z], -1))[1]; a, b = path[np.maximum(k - 2, 0)], path[np.minimum(k + 2, len(path) - 1)]; t = b - a; o = ((x - path[k][..., 0]) * -t[..., 1] + (z - path[k][..., 1]) * t[..., 0]) / np.hypot(t[..., 0], t[..., 1])
    return np.where((k > s0) & (k < s1), o, 99), k


def mound(x, z, y, m):
    """The same hill, as high and as long as the map has it, but cut like the real one."""
    axis = np.arange(x[0, 0], x[0, -1] + 1); top = gaussian_filter1d(y.max(0), 4); foot = 1.; n = lambda seed, w: gaussian_filter1d(np.random.default_rng(seed).normal(size=len(axis) + 200), w)[100:-100] * math.sqrt(w * 3.55)
    lip = m['lip'] + 2.4 * ease(-1352, -1330, axis) - 2 * ease(-1430, -1455, axis) + n(3, 5) * 1.1 + n(4, 1.6) * .55; v = z - lip[None, :]; a, c = m['back']
    back = np.clip((z - a) / (c - a), 0, 1); back = back + (ease(0, 1, back) - back) * .55; face = np.interp(v, [-1.2, -.3, 1.0, 2.6, 5.2, 9.5], [1, .97, .62, .34, .13, 0]); lumps = cv2.GaussianBlur(np.random.default_rng(5).normal(size=x.shape).astype('float32'), (0, 0), 3.) * 2.4
    h = foot + np.maximum(top - foot, 0)[None, :] * np.minimum(back, face) + lumps * .22 * np.minimum(back, face); t = ease(z[0, 0], z[0, 0] + 25, z) * ease(-1475, -1466, x) * ease(-1296, -1306, x)
    out = np.where((v > 9.5) & (y < 2), y, h); return y + (np.maximum(out, np.where(z < a + 1, y, 0)) - y) * t


def cv2_line(line, x, z):
    """Metres to a line with many points, fast and true to a centimetre near it."""
    l = np.array(line, float); d, k = cKDTree(l).query(np.stack([x, z], -1)); best = d
    for a, c in ((np.maximum(k - 1, 0), k), (k, np.minimum(k + 1, len(l) - 1))):
        u = l[c] - l[a]; t = np.clip(((x - l[a][..., 0]) * u[..., 0] + (z - l[a][..., 1]) * u[..., 1]) / np.maximum(1e-9, (u ** 2).sum(-1)), 0, 1); best = np.minimum(best, np.hypot(x - l[a][..., 0] - t * u[..., 0], z - l[a][..., 1] - t * u[..., 1]))
    return best


def crown(P, b, x, z, trees):
    for tx, tz, _, h, _ in trees:
        tx, tz, h = tx / 16, tz / 16, h / 100; w = 1 + h * .28; j = np.s_[max(0, int(tz - w - z[0, 0])):int(tz + w - z[0, 0]) + 2, max(0, int(tx - w - x[0, 0])):int(tx + w - x[0, 0]) + 2]; r = np.hypot(x[j] - tx, z[j] - tz) / w
        P['crown'][b][j] = np.maximum(P['crown'][b][j], np.rint(np.clip(h * np.sqrt(np.clip(1 - r * r, 0, 1)) ** .5 * 10, 0, 255)))


def main():
    todo = MENDS[RUN.get('mended', 0):]; 
    if not todo: sys.exit('All of it has been mended already.')
    cells = [(int((m['box'][a] - X0) // R), int((m['box'][c] - Z0) // R)) for m in todo for a in (0, 2) for c in (1, 3)]; i, j = zip(*cells)
    S = Sheet([(a, c) for c in range(min(j), max(j) + 1) for a in range(min(i), max(i) + 1)]); P, before = S.P, {k: S.P[k].copy() for k in S.P}; path = PATH.copy()
    trees = unpack(RUN['trees'], '<i2').reshape(5, -1).T.copy(); gone = np.zeros(len(trees), bool)
    for m in todo:
        tx, tz, th = trees[:, 0] / 16, trees[:, 1] / 16, trees[:, 3] / 100
        b = S.box(m['box']); x, z = S.gx[b], S.gz[b]
        if 'trail' in m:
            P['dist'][b] = np.clip(np.rint(to_line(m['trail'], x, z) * 20), 0, 255)
        if 'grass' in m:
            into = within(m['grass'], x, z); was = P['pave'][b] / 32 - 4; now = np.maximum(was, np.minimum(into, 3.9)); P['pave'][b] = np.clip(np.rint(now * 32 + 128), 0, 255); P['lawn'][b] = np.where(into > -.5, 255, P['lawn'][b])
            P['cloth'][b] = np.where(now >= 3.9, 0, P['cloth'][b])
        for kind, at, new in m.get('things', []):
            k = next(k for k, t in enumerate(RUN['things']) if t['kind'] == kind and math.dist(t.get('at') or t['path'][0], at) < 2); RUN['things'][k:k + 1] = [{**RUN['things'][k], **new}] if new else []
        if 'beside' in m:
            path, trees = along_road(S, P, b, m, path, trees[~gone]); gone = np.zeros(len(trees), bool); continue
        if 'away' in m:
            d = P['dist'][b] / 20; own, other = to_line([tuple(p) for p in path[max(0, m['open'][0] - 60):m['open'][1] + 60:2]], x, z), to_line(m['away'][0], x, z); P['dist'][b] = np.where((other < own + 1.5) & (other < 14), np.clip(np.rint(own * 20), 0, 255), P['dist'][b])
        if 'open' in m:
            s0, s1, o0, o1 = m['open']; o, _ = beside(path, s0, s1, x, z); t = np.where(o < 90, ease(o0 - .6, o0 + .8, o) * ease(o1, o1 - 6, o), 0); q, k = beside(path, s0, s1, tx, tz); here = (q > .9) & (q < o1 - 3) & (tz > z[0, 0]) & (tz < z[-1, 0]); gone |= here; print(here.sum(), 'trees off the right side')
            for p in ('crown', 'shrub', 'sprout', 'long'): P[p][b] = np.rint(P[p][b] * (1 - t))
            P['lawn'][b] = np.rint(P['lawn'][b] * (1 - t) + 255 * m['lawn'] * t); dice = np.random.default_rng(7); new = []; s0, s1, lo, hi, gap = m['row']; s = s0
            while s < s1:
                a = path[s + 2] - path[s - 2]; a /= np.hypot(*a); c = path[s] + np.array([-a[1], a[0]]) * dice.uniform(lo, hi); new.append((round(c[0] * 16), round(c[1] * 16), 0, round(dice.uniform(6, 10) * 100), int(dice.random() < .6))); s += round(gap * dice.uniform(.7, 1.5))
            m['plant_'] = new
        if 'mound' in m:
            y = (P['high'][b].astype(int) << 8 | P['low'][b]) * Q.FINE + Q.DEEP; P['high'][b], P['low'][b] = Q.split(mound(x, z, y, m['mound'])); own = to_line([tuple(p) for p in path[1740:1990:2]], x, z); mine = walk(m['side'])[0]; side = cv2_line(mine, x, z) + .45
            P['dist'][b] = np.clip(np.rint(np.minimum(own, side) * 20), 0, 255); RUN['sides'][0]['path'] = [[round(float(v), 2) for v in p] for p in mine]; here = (tx > x[0, 0]) & (tx < x[0, -1]) & (tz > z[0, 0]) & (tz < z[-1, 0])
            near = np.array([cv2_line(mine, tx[k:k + 1, None], tz[k:k + 1, None])[0, 0] if here[k] else 99 for k in range(len(tx))]); lip = here & (tx > -1440) & (tx < -1316) & (tz > 384) & (tz < 413) & (th > 3); gone |= near < 1.6; gone |= lip & (np.random.default_rng(1).random(len(tx)) < .6)
        if 'foot' in m:
            y = (P['high'][b].astype(int) << 8 | P['low'][b]) * Q.FINE + Q.DEEP; lo, hi = (int(v - z[0, 0]) for v in m['foot']); k = lo + np.argmin(y[lo:hi], 0); on = z - z[k, 0]; most = np.take_along_axis(y, k[None], 0) + .05 * on
            flat = np.where(on > 0, np.minimum(y, most), y); soft = cv2.GaussianBlur(flat, (0, 0), 1.); edge = ease(x[0, 0], x[0, 0] + 5, x) * ease(x[0, -1], x[0, -1] - 5, x) * ((on > -2) & (on < 9)); P['high'][b], P['low'][b] = Q.split(y + (soft - y) * edge)
        if 'red' in m:
            on = (P['dist'][b] < 34) & (P['cloth'][b] < 64); P['cloth'][b] = np.where(on, 64, P['cloth'][b]); P['pave'][b] = np.where(on, np.minimum(P['pave'][b], np.rint((P['dist'][b] / 20 - 1.45) * 32 + 128)), P['pave'][b]).clip(0, 255)
        if 'even' in m:
            own = to_line([tuple(p) for p in path[3900:4300]], x, z); P['pave'][b] = np.where(own < 4, np.rint((own - m['even']) * 32 + 128), P['pave'][b]).clip(0, 255); P['cloth'][b] = np.where(own < 2.2, 64, P['cloth'][b])
        if 'puddles' in m:
            for n in RUN['nature']: n['puddles'] = 0. if m['puddles'][0] <= n['s'] <= m['puddles'][1] else n['puddles']
            next(q for q in RUN['signs'] if q['s'] == m['sign'][0])['side'] = m['sign'][1]
        if 'dry' in m:  # the hollow is filled to just above the lake, and rushes give way to litter
            into = within(m['dry'], x, z); t = np.clip(into / 3, 0, 1); y = (P['high'][b].astype(int) << 8 | P['low'][b]) * Q.FINE + Q.DEEP; P['high'][b], P['low'][b] = Q.split(y + (np.maximum(y, .55) - y) * t)
            P['wet'][b] = np.where(into > 0, np.maximum(P['wet'][b], np.rint(127.5 + 10 * np.clip(into, 0, 5) + 4)), P['wet'][b]); P['pool'][b] = np.rint(P['pool'][b] * (1 - t))
        if 'deck' in m:
            d = m['deck']; (ax, az), (bx, bz) = d['points']; l = math.hypot(bx - ax, bz - az); a = ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l; o = abs((x - ax) * (bz - az) - (z - az) * (bx - ax)) / l; past = np.maximum(-a, a - l)
            y = (P['high'][b].astype(int) << 8 | P['low'][b]) * Q.FINE + Q.DEEP; off = np.where(P['pave'][b] / 32 - 4 < 3.8, np.minimum(o, np.maximum(P['pave'][b] / 32 - 4 + 1.3, 0)), o)
            up = ease(9, 1, past) * ease(3.4, 1.7, off) * (past > -.8); P['high'][b], P['low'][b] = Q.split(np.maximum(y, y + (d['y'] - .03 - y) * up)); under = -past > 1.2
            P['pave'][b] = np.where(under & (o < 6), 255, P['pave'][b]); P['cloth'][b] = np.where(under & (o < 6), 0, P['cloth'][b]); RUN['decks'].append(d)
        if 'clear' in m:
            into = within(m['clear'], x, z); t = np.clip(into / 1.5 + .5, 0, 1); here = np.flatnonzero(within(m['clear'], tx, tz) > 0); stay = []
            for k in sorted(here, key=lambda k: -th[k]):  # the tallest stay, with room round them
                if len(stay) < m.get('keep', 0) and to_line(list(PATH[150:500]), tx[k:k + 1], tz[k:k + 1])[0] > 5 and all(math.hypot(tx[k] - tx[q], tz[k] - tz[q]) > m['apart'] for q in stay):
                    stay.append(k)
            gone[[k for k in here if k not in stay]] = True; print(len(here), 'trees there,', len(stay), 'stay', [(float(tx[k]), float(tz[k]), float(th[k]), int(trees[k, 4])) for k in stay])
            leaves = np.zeros(x.shape)
            m['plant_'] = [(round(a * 16), round(c * 16), 0, round(h * 100), k) for a, c, h, k in m.get('plant', [])]
            for k in stay:
                r = np.hypot(x - tx[k], z - tz[k]) / (1 + th[k] * .28); leaves = np.maximum(leaves, th[k] * np.sqrt(np.clip(1 - r * r, 0, 1)) ** .5)
            for k in ('shrub', 'sprout', 'long'):
                P[k][b] = np.rint(P[k][b] * (1 - t))
            P['crown'][b] = np.rint(P['crown'][b] * (1 - t) + np.clip(leaves * 10, 0, 255) * t); P['lawn'][b] = np.rint(P['lawn'][b] * (1 - t) + 255 * m['lawn'] * t)
        if 'sand' in m:
            P['lawn'][b] = np.rint(np.minimum(P['lawn'][b], 255 * ease(*m['sand'], P['dist'][b] / 20)))
        if 'great' in m:
            g = m['great']; r = np.hypot(x - g['at'][0], z - g['at'][1]); here = np.flatnonzero(np.hypot(tx - g['at'][0], tz - g['at'][1]) < g['alone']); gone[here] = True; print(len(here), 'trees made room')
            P['crown'][b] = np.rint(np.maximum(P['crown'][b] * ease(g['alone'] - 2, g['alone'] + 2, r), g['high'] * 10 * np.sqrt(np.clip(1 - (r / g['wide']) ** 2, 0, 1)) ** .5))
        if m.get('plant_'):
            crown(P, b, x, z, m['plant_']); trees = np.r_[trees, np.array(m['plant_'], trees.dtype)]; gone = np.r_[gone, np.zeros(len(m['plant_']), bool)]
    # Every tree stands on the ground as it is now, and so does the coarse map that shows the lake from afar.
    level = lambda p: (p['high'].astype(int) << 8 | p['low']) * Q.FINE + Q.DEEP; was, ground = level(before).astype('float32'), level(P).astype('float32'); i = (np.clip((trees[:, 1] / 16 - S.z0).astype(int), 0, ground.shape[0] - 1), np.clip((trees[:, 0] / 16 - S.x0).astype(int), 0, ground.shape[1] - 1))
    here = (trees[:, 0] / 16 > S.x0) & (trees[:, 0] / 16 < S.x0 + ground.shape[1] - 1) & (trees[:, 1] / 16 > S.z0) & (trees[:, 1] / 16 < S.z0 + ground.shape[0] - 1) & ((trees[:, 2] == 0) | (abs(was - ground)[i] > .05)); trees[here, 2] = np.rint(ground[i][here] * 100)
    w, h = RUN['coarseSize']; coarse = unpack(RUN['coarse'], '<i2').reshape(h, w).copy(); kinds = unpack(RUN['kinds'], 'uint8').reshape(h, w).copy(); n = 8; diff = ground - was; dry = (before['wet'] < 128) & (P['wet'] >= 128)
    for r, c in {(r // n, c // n) for r, c in np.argwhere(abs(diff) > .1)}:
        a = np.s_[r * n:r * n + n, c * n:c * n + n]; u = r + int(S.z0 - Z0) // n, c + int(S.x0 - X0) // n; coarse[u] = round(float(coarse[u] + diff[a].mean() * 100)); kinds[u] = 0 if dry[a].mean() > .3 else kinds[u]
    RUN['coarse'], RUN['kinds'] = Q.pack(coarse, 'int16'), Q.pack(kinds, 'uint8')
    # The light that the trees took. Only the change is laid on, so that walls and hills keep what was worked out for them.
    if (before['crown'] != P['crown']).any() and '--dark' not in sys.argv:
        none = np.full(ground.shape, -99, 'float32'); az, alt = (math.radians(v) for v in SHADOWS)
        old, new = ([g, np.where(p['crown'] > 12, p['crown'] / 10, 0).astype('float32'), none] for g, p in ((was, before), (ground, P))); see = lambda y, v, steps, dt: [march(s[0], s, y, v, steps, dt) for s in (old, new)]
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
    S.save(); RUN['mended'] = len(MENDS); RUN['trees'] = Q.pack(trees[~gone].T, 'int16'); RUN['path'] = Q.pack(np.rint(path.T * 16), 'int16')
    for t in RUN['things']:
        if t['kind'] == 'footbridge': t['path'] = next(d for d in RUN['decks'] if d.get('kind') == 'red')['points']
    (DATA / 'lap.json').write_text(json.dumps(RUN, separators=(',', ':')))


if __name__ == '__main__':
    main()
