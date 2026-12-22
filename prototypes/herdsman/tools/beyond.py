"""Bake what stands far from the trail, out to 9 km: the lie of the land, trees, houses, tall blocks, the city, masts and power poles.

All of it is real and at its real place, in metres east (x) and south (z) of the timber bridge, and one file serves all six stretches.
Usage: python3 tools/beyond.py <references dir> <cup gpx>. The large downloads are kept in data/cache: run fetch.py first.

Sources: ground heights from Copernicus GLO-30, colours from Sentinel-2 on 12 October 2026, tree heights from Meta and WRI,
building outlines, floors, masts and poles from Overture Maps (OpenStreetMap and Microsoft).
"""
import base64, io, json, math, pickle, struct, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from shapely.geometry import Polygon
from lake import DATA, KX, KZ, LAT, LON, features, heights, png, satellite, smooth, whole
from town import roads, stands

CACHE, R = DATA / 'cache', 9000
ORDER = ['door', 'drain', 'hill', 'centre', 'woods', 'home']  # one bit each
CENTRE = dict(door=(-950, -575), drain=(-1010, 240), hill=(-1420, 490), centre=(-600, 1600), woods=(0, 0), home=(-790, -530))
NEAR = 1400  # nearer than this to a stretch, houses and ground belong to that stretch
LAKE = (-2900, -2000, 880, 1010)  # the finer map round the lake: corner, and how many 5 m squares
SEA = 6.2  # what the surface model reads at the water's edge, where the paths are

# Tall buildings that the map has too low, or whose top is worth drawing: height, latitude, longitude, and what kind of top.
# Heights are from Wikipedia's list of the tallest buildings in Perth. The outlines and all other heights are the map's own.
TOWERS = [
    (226, -31.953703, 115.855568, 'steps'), (234, -31.95497, 115.854729, 'slab'),
    (214, -31.954466, 115.857216, 'slant'), (163, -31.952372, 115.850822, 'crown'),
    (149, -31.95526, 115.86044, 'glass'), (147, -31.97292, 115.85090, 'flats'),
    (146, -31.956331, 115.858749, 'peak'), (141, -31.95476, 115.850563, 'glass'),
    (140, -31.955116, 115.859421, 'stone'), (137, -31.952799, 115.85173, 'glass'),
    (133, -31.957098, 115.85832, 'glass'), (132, -31.955711, 115.858131, 'stone'),
    (131, -31.954224, 115.856369, 'stone'), (130, -31.953775, 115.849876, 'glass'),
    (125, -31.951081, 115.856852, 'flats'), (117, -31.959636, 115.869547, 'flats'),
    (113, -31.961185, 115.874985, 'flats'), (111, -31.95407, 115.861263, 'flats'),
    (110, -31.953934, 115.852585, 'stone'), (107, -31.955339, 115.864487, 'glass'),
    (106, -31.9505, 115.853989, 'stone'), (106, -31.951626, 115.857445, 'glass'),
    (105, -31.959475, 115.8938, 'glass'), (103, -31.958078, 115.858147, 'glass'),
    (103, -31.958452, 115.86673, 'flats'), (100, -31.951153, 115.854454, 'flats')]
MASTS = [(4135, 4314, 226, 23), (4299, 4384, 214, 33)]  # on top of the first and the third of those: x, z, foot and length
GLASS, STONE, FLATS = range(3)
MAST, TANK, POLE = 40., 28., 22.  # the map gives no height for these: ordinary sizes. far.js tells them apart by these numbers
WHITE = [(1994, -734)]  # the big white house on the ridge, seen from the drain


def rings(wkb):
    """Outer rings of a polygon or several, from their stored bytes, in metres."""
    def ring(o):
        n, = struct.unpack_from('<I', wkb, o)
        a = np.frombuffer(wkb, '<f8', n * 2, o + 4).reshape(n, 2)
        return np.c_[(a[:, 0] - LON) * KX, -(a[:, 1] - LAT) * KZ], o + 4 + n * 16
    out, stack = [], 0
    kind, count = struct.unpack_from('<II', wkb, 1)
    o = 9
    for _ in range(count if kind == 6 else 1):
        if kind == 6:
            count2, = struct.unpack_from('<I', wkb, o + 5); o += 9
        else:
            count2 = count
        for k in range(count2):
            r, o = ring(o)
            if k == 0:
                out.append(r)
    return out


def box(e):
    """The smallest rectangle round an outline: middle, sides and angle."""
    best = None
    d = np.diff(e, axis=0)
    for a in np.unique(np.round(np.arctan2(d[:, 1], d[:, 0]) % (math.pi / 2), 2)):
        c, s = math.cos(a), math.sin(a)
        u, v = e[:, 0] * c + e[:, 1] * s, -e[:, 0] * s + e[:, 1] * c
        w, h = np.ptp(u), np.ptp(v)
        if best is None or w * h < best[0]:
            m, n = (u.max() + u.min()) / 2, (v.max() + v.min()) / 2
            best = w * h, (m * c - n * s, m * s + n * c, w, h, a)
    x, z, w, h, a = best[1]
    return (x, z, w, h, a) if w >= h else (x, z, h, w, a + math.pi / 2)


def area(e):
    return abs(np.dot(e[:-1, 0], e[1:, 1]) - np.dot(e[1:, 0], e[:-1, 1])) / 2


def lie(surface):
    """Bare ground from a surface that has trees and roofs on it, level with the paths beside the wetland."""
    low = nd.minimum_filter(surface, 5)
    g = nd.gaussian_filter(nd.maximum_filter(low, 5), 1.6)
    wet = nd.binary_opening(g < 8.2, iterations=1)
    tag, n = nd.label(wet)
    mine = np.isin(tag, np.unique(tag[270:330, 260:300])[1:])  # the lake and what joins it
    away = nd.distance_transform_edt(~mine) * 30
    return .7 + np.maximum(0, g - SEA - .8) * smooth(0, 260, away)


def tower(kind, h, ring):
    """A tall building as upright prisms: material, foot, tops (one height, or one for each corner) and outline."""
    ring = np.asarray(Polygon(ring).simplify(2.5).exterior.coords)[:-1]
    if area(np.r_[ring, ring[:1]]) > 4200 and h > 60:  # the outline is the podium's
        ring = ring.mean(0) + (ring - ring.mean(0)) * math.sqrt(2000 / area(np.r_[ring, ring[:1]]))
    m = (ring.min(0) + ring.max(0)) / 2
    x, z, w, d, a = box(np.r_[ring, ring[:1]])
    u, v = np.array([math.cos(a), math.sin(a)]), np.array([-math.sin(a), math.cos(a)])
    part = lambda k, l=None: m + ((ring - m) @ u)[:, None] * u * k + ((ring - m) @ v)[:, None] * v * (l or k)
    out = []
    add = lambda what, y0, y1, r: out.append([what, round(y0), [round(float(y)) for y in y1] if np.ndim(y1) else round(y1), [round(float(q)) for q in np.ravel(r)]])
    if kind == 'steps':
        add(STONE, 0, 172, ring); add(STONE, 172, 194, part(.8, 1)); add(STONE, 194, 211, part(.6, .9)); add(STONE, 211, h, part(.42, .7))
    elif kind == 'slab':
        add(GLASS, 0, 203, ring); add(GLASS, 203, 219, part(.86, .8)); add(STONE, 219, h, part(.8, .34))
    elif kind == 'slant':
        t = (ring - m) @ u; t = (t - t.min()) / np.ptp(t)
        add(GLASS, 0, 176 + (h - 176) * t, ring)
    elif kind == 'crown':
        add(STONE, 0, 150, ring); add(GLASS, 150, h, part(.72))
    elif kind == 'peak':
        add(STONE, 0, 121, ring); add(STONE, 121, 134, part(.74)); add(GLASS, 134, h, part(.44))
    else:
        add(dict(glass=GLASS, stone=STONE, flats=FLATS)[kind], 0, h, ring)
        if h > 40:
            add(STONE, h, h + 4, part(.5))
    return out


def main(refs, gpx):
    surface = np.load(CACHE / 'ground30.npy').astype(float)
    ground = lie(surface)
    s2 = np.load(CACHE / 's2.npz')
    colour = np.dstack([s2[b].astype('float32') for b in ('B04', 'B03', 'B02')]) / 1e4
    nir = s2['B08'].astype('float32') / 1e4
    green = np.clip((nir - colour[..., 0]) / (nir + colour[..., 0] + .01), 0, 1)
    canopy = heights(-R, R, -R, R, 'canopy-9km5.npy', step=5., how='max').astype('float32') / 10 * 1.15  # this survey reads crowns about a seventh too low
    cell = lambda g, x, z, s: g[np.clip(((np.asarray(z) + R) / s).astype(int), 0, len(g) - 1), np.clip(((np.asarray(x) + R) / s).astype(int), 0, len(g) - 1)]
    fine = lambda g, x, z: nd.map_coordinates(g, [(np.asarray(z) + R) / 30 - .5, (np.asarray(x) + R) / 30 - .5], order=1, mode='nearest')

    # ------------------------------------------------------------ where you look from
    eyes = {n: stands(n, 75) for n in ORDER}

    # ------------------------------------------------------------ every building
    raw = pickle.load(open(CACHE / 'buildings.pkl', 'rb'))
    built = []
    for b in raw:
        for e in rings(b['geometry']):
            c = (e.min(0) + e.max(0)) / 2
            if max(abs(c)) > R - 60 or len(e) < 4:
                continue
            a = area(e)
            if a < 45 or b['class'] in ('roof', 'carport', 'shed', 'shelter', 'garage') and a < 300:
                continue
            x, z, w, d, q = box(e)
            floors, h = b['num_floors'], b['height']
            stated = h and any(s['dataset'] == 'OpenStreetMap' and s['property'] in ('', '/properties/height') for s in b['sources']) and h > 12
            if floors and not (stated and h > floors * 2.4):
                tall = floors * 3.3 + 1.5
            elif stated:
                tall = h
            elif a < 600:  # a house, one floor or two
                tall = 5.6 if (h or 0) > 5.4 else 3.2
            else:  # sheds, shops, schools; the picture survey reads these low
                tall = np.clip((h or 5) * (1.0 if (h or 0) < 6 else 1.35), 4.5, 45)
            k = math.sqrt(min(1, a / (w * d)))  # an L or a T takes up less than the box round it
            built.append([x, z, w * k, d * k, q, tall, a, floors or 0, b['class'], e])
    print(len(built), 'buildings')
    P = np.array([b[:8] for b in built], float)
    # ------------------------------------------------------------ what hides what
    im = Image.new('F', (3600, 3600)); d = ImageDraw.Draw(im)
    for b in built:
        d.polygon([((x + R) / 5, (z + R) / 5) for x, z in b[9]], fill=float(b[5]))
    cover = np.maximum(np.minimum(canopy, 30) * .8, np.array(im))
    # ------------------------------------------------------------ crowns
    peak = canopy + np.random.default_rng(4).random(canopy.shape).astype('float32') * .02
    j, i = np.where((canopy > 3.2) & (peak == nd.maximum_filter(peak, 3)))
    share = nd.uniform_filter((canopy > 3).astype('float32'), 5)
    rng = np.random.default_rng(9)
    T = np.c_[i * 5 - R + 2.5 + rng.uniform(-2, 2, len(i)), j * 5 - R + 2.5 + rng.uniform(-2, 2, len(i)), canopy[j, i], share[j, i]]
    # The survey is some years old and misses many garden trees. Where this October's picture is green but dark, which lawns are not, and houses
    # stand near, there is a tree of ordinary height.
    top = lambda g, s: g.reshape(1800, s, 1800, s).max((1, 3))
    homes_ = nd.maximum_filter(top(np.array(im), 2) > 0, 7) & (top(np.array(im), 2) == 0)
    j, i = np.where((nir - colour[..., 0] > .3 * (nir + colour[..., 0])) & (colour[..., 1] < .09) & homes_ & (nd.maximum_filter(top(canopy, 2), 3) < 3.2))
    T = np.r_[T, np.c_[i * 10 - R + 5 + rng.uniform(-4, 4, len(i)), j * 10 - R + 5 + rng.uniform(-4, 4, len(i)), 4.5 + (.09 - colour[j, i, 1]) * 70 + rng.uniform(-1, 1.5, len(i)), np.full(len(i), .12)]]
    print(len(T), 'crowns, of which', len(i), 'from the picture')

    def shows(eye, X, Z, H, half, start, margin):
        """Whether the top of each thing clears the land, trees and roofs before it."""
        ex, ez, ey = eye
        A = 2880
        az = np.arange(A) * 2 * math.pi / A
        D = np.arange(start - 300, R * 1.4, 10.)
        px, pz = ex + np.sin(az)[:, None] * D, ez - np.cos(az)[:, None] * D
        out = (abs(px) > R - 10) | (abs(pz) > R - 10)
        g = fine(ground, px, pz) - D ** 2 / 1.48e7
        e = (np.where(out, -99, g + cell(cover, px, pz, 5)) - ey) / D
        line = np.maximum.accumulate(e, 1)
        line = np.c_[np.full((A, 4), -1.), line[:, :-4]]  # a thing does not hide itself
        dx, dz = X - ex, Z - ez
        L = np.hypot(dx, dz)
        tip = (fine(ground, X, Z) + H - L ** 2 / 1.48e7 - ey) / L
        see = np.zeros(len(X), bool)
        for o in (-.7, 0, .7):
            a = (np.arctan2(dx, -dz) + o * half / L) % (2 * math.pi)
            k = np.clip(((L - D[0]) / 10).astype(int), 0, len(D) - 1)
            see |= tip > line[(a / (2 * math.pi) * A).astype(int) % A, k] + margin
        return see

    # ------------------------------------------------------------ the tall ones
    city, taken = [], set()
    for h, la, lo, kind in TOWERS:
        x, z = (lo - LON) * KX, (LAT - la) * KZ
        best = max((k for k in range(len(P)) if abs(P[k, 0] - x) < 24 and abs(P[k, 1] - z) < 24 and P[k, 6] > 180),
                   key=lambda k: (P[k, 7], -abs(P[k, 0] - x) - abs(P[k, 1] - z)), default=None)
        ring = built[best][9] if best is not None else np.array([[x - 14, z - 14], [x + 14, z - 14], [x + 14, z + 14], [x - 14, z + 14], [x - 14, z - 14]])
        if best is not None:
            taken.add(best)
        city += tower(kind, h, ring)
    # ------------------------------------------------------------ power poles and masts
    masks, poles = [], []
    for r in pickle.load(open(CACHE / 'infra.pkl', 'rb')):
        q = [((r['bbox']['xmin'] + r['bbox']['xmax']) / 2 - LON) * KX, -((r['bbox']['ymin'] + r['bbox']['ymax']) / 2 - LAT) * KZ]
        if r['class'] == 'power_tower' and math.hypot(q[0] + 700, q[1] - 300) < 4600:
            poles.append([*q, POLE])
        elif r['class'] in ('communication_tower', 'mobile_phone_tower', 'water_tower') and not (r['height'] or 0) > 200:
            poles.append([*q, TANK if r['class'] == 'water_tower' else MAST])
    O = np.array(poles)
    for V, near, half, H, margin in ((T, 500, 4., T[:, 2], .0003), (P, NEAR, P[:, 2] / 2, P[:, 5] + 1.5, .0002), (O, 0, 1., O[:, 2], .0015)):
        mask = np.zeros(len(V), int)
        for n, name in enumerate(ORDER):
            dx, dz = V[:, 0] - CENTRE[name][0], V[:, 1] - CENTRE[name][1]
            away, see = np.hypot(dx, dz), np.zeros(len(V), bool)
            for eye in eyes[name]:
                see |= shows(eye, V[:, 0], V[:, 1], H, half, 560 if near < NEAR else 1000, margin)
            if near < NEAR:  # close to the map every tree is kept, since you see between the trunks
                see = (see | (away < near)) & (np.maximum(abs(dx), abs(dz)) > 262)
            else:
                see &= away > near
            mask |= see.astype(int) << n
        masks.append(mask)
        print([(ORDER[n], int((mask >> n & 1).sum())) for n in range(6)], (mask > 0).sum(), 'of', len(V))

    # ------------------------------------------------------------ colours, and what to write down
    pick = lambda x, z: cell(colour, x, z, 10)
    k = np.where(masks[0])[0]
    t = T[k]
    lush = cell(green, t[:, 0], t[:, 1], 10)
    trees = np.c_[t[:, :2] / .3, np.clip(t[:, 2] * 8, 0, 255).astype(int) + (np.clip((6.5 + 9 * t[:, 3] + t[:, 2] * .28) * 8, 0, 127).astype(int) << 8),
                  masks[0][k] + (np.clip(lush * 127, 0, 127).astype(int) << 8)]
    k = [q for q in np.where(masks[1])[0] if q not in taken]
    homes = []
    for q in k:
        x, z, w, d, a, h, big, floors, what, ring = built[q]
        if floors >= 8 or h > 27:
            flats = what in ('apartments', 'residential', 'hotel', 'house')
            city += tower('flats' if flats else 'glass' if what in ('office', 'commercial') else 'stone', h, ring)
            continue
        u, v = np.array([math.cos(a), math.sin(a)]), np.array([-math.sin(a), math.cos(a)])
        at5 = np.array([[x, z] + u * w * i + v * d * j for i, j in ((0, 0), (.25, 0), (-.25, 0), (0, .2), (0, -.2))])
        c = np.median(pick(at5[:, 0], at5[:, 1]), 0)
        grey = c.mean()
        c = np.clip((grey + (c - grey) * 1.35) * 1.15, 0, .62)  # a roof shares its square of the picture with its garden
        rgb = np.rint(np.sqrt(c / .62) * [31, 63, 31]).astype(int)
        kind = 0 if big < 600 and floors < 4 else 2 if floors >= 3 or h > 11 else 1
        white = any(math.hypot(x - i, z - j) < 12 for i, j in WHITE)
        if white:
            h, kind = 11, 2
        homes.append([x / .3, z / .3, min(w, 600) * 50, min(d, 600) * 50, a * 1000, h * 10, (rgb[0] << 11 | rgb[1] << 5 | rgb[2]) - 32768, masks[1][q] | kind << 6 | white << 8])
    homes = np.array(homes)
    k = np.where(masks[2])[0]
    poles = np.c_[O[k, :2] / .3, O[k, 2] * 10, masks[2][k]]

    # ------------------------------------------------------------ the land: heights and colours
    webp = lambda a, q: (lambda b: (Image.fromarray(a).save(b, 'WEBP', quality=q, method=6), base64.b64encode(b.getvalue()).decode())[1])(io.BytesIO())
    code = lambda c: np.rint(np.sqrt(np.clip(c, 0, .5) / .5) * 255).astype('uint8')
    # A roof is many times brighter than what lies round it, and in the picture it spreads over its whole garden. So under and beside a
    # building the ground takes the colour of the open ground near by, and the streets are drawn over it in the grey of bitumen.
    im = Image.new('L', (3600, 3600)); d = ImageDraw.Draw(im)
    for b in built:
        d.polygon([((x + R) / 5, (z + R) / 5) for x, z in b[9]], fill=255)
    share = np.array(im).reshape(1800, 2, 1800, 2).mean((1, 3)) / 255
    free = np.clip(1 - nd.maximum_filter(share, 3) * 2.2, .002, 1) * smooth(.30, .20, colour.mean(2))
    soft = lambda g, s: nd.gaussian_filter(g, (s, s, 0) if g.ndim == 3 else s)
    open_ = soft(colour * free[..., None], 2.5) / np.maximum(soft(free, 2.5), 1e-4)[..., None]
    yard = np.array([.125, .118, .085])  # paving, mulch and a little lawn, where there is no open ground to go by
    trust = smooth(.01, .08, soft(free, 2.5))[..., None]; open_ = open_ * trust + yard * (1 - trust)
    lawn = smooth(.30, .55, green)[..., None]; open_ = open_ * (1 - lawn) + np.minimum(colour, .16) * lawn
    k = smooth(.03, .22, nd.gaussian_filter(share, .8))[..., None]
    bare = colour * (1 - k) + open_ * k
    m = bare.mean(2, keepdims=True); bare = bare * np.where(m > .17, (.17 + (m - .17) * .4) / m, 1) * np.where(m > .17, [1.05, 1., .90], 1)  # dry sand, as pale as it looks in this light
    far = bare.reshape(300, 6, 300, 6, 3).mean((1, 3))
    lowland = ground.reshape(300, 2, 300, 2).mean((1, 3))
    x0, z0, nx, nz = LAKE
    X, Z = np.meshgrid(np.arange(nx) * 5 + x0 + 2.5, np.arange(nz) * 5 + z0 + 2.5)
    named = lambda p: (p.get('names') or {}).get('primary') if isinstance(p.get('names'), dict) else p.get('names')
    lakes, wetland = [], []
    for p, e in features(refs / 'maps', 'water.geojson'):
        k = p.get('class')
        if k in ('lake', 'pond', 'basin') or k == 'water' and named(p) != 'Herdsman Lake' and len(e) > 3:
            lakes.append(e)
        elif named(p) == 'Herdsman Lake' and np.ptp(e[:, 0]) > 1000:
            wetland.append(e)
    def fill(ps):
        im = Image.new('1', (nx, nz)); d = ImageDraw.Draw(im)
        for e in ps:
            d.polygon([((a - x0) / 5, (b - z0) / 5) for a, b in e], fill=1)
        return np.array(im)
    wild, lake = fill(wetland), fill(lakes)
    old = (1250 - satellite(refs, X, Z)[0]) / 300
    f = lambda g: nd.map_coordinates(g, [(Z + R) / 10 - .5, (X + R) / 10 - .5], order=1)
    new = np.minimum((.075 - f(nir)) / .02, (f(colour[..., 1]) * 1.15 - f(nir)) / .02)
    # Open water on 12 October 2026. Beside a stretch the shores must meet those of its own map, which come from an older, sharper picture.
    out = np.min([np.maximum(abs(X - c[0]), abs(Z - c[1])) - 260 for c in CENTRE.values()], 0)
    w = smooth(140, 10, out)
    lake = nd.binary_opening(lake, iterations=2)
    water = lake | wild & (np.clip(old, -2, 2) * w + np.clip(new, -2, 2) * (1 - w) > 0)
    kind = np.where(water, 1, np.where(wild, 2, 0)).astype('uint8')
    i0, j0 = (x0 + R) // 10, (z0 + R) // 10
    near = np.dstack([nd.zoom(bare[j0:j0 + nz // 2, i0:i0 + nx // 2, k], 2, order=1) for k in range(3)])
    im = Image.new('L', (nx * 2, nz * 2)); d = ImageDraw.Draw(im)
    for e in roads(refs):
        d.line([((x - x0) / 2.5, (z - z0) / 2.5) for x, z in e], fill=255, width=3)
    tar = np.array(im).reshape(nz, 2, nx, 2).mean((1, 3))[..., None] / 255
    near = near * (1 - tar) + np.array([.108, .106, .102]) * tar
    for name, v in (('trees', trees), ('homes', homes), ('poles', poles)):
        assert np.abs(v).max() < 32768, name
    out = dict(order=ORDER, r=R, lake=[x0, z0, nx, nz], high=.4, ground=png(np.rint(lowland / .4).astype('uint8')), far=webp(code(far), 70), near=webp(code(near), 72),
               kind=png(kind * 100), trees=whole(trees), homes=whole(homes), poles=whole(poles), city=city, masts=MASTS)
    f = DATA / 'beyond.json'
    f.write_text(json.dumps(out, separators=(',', ':')))
    print(f'{f.stat().st_size // 1024} KB,', {k: len(v) // 1024 if isinstance(v, str) else len(json.dumps(v)) // 1024 for k, v in out.items()}, len(homes), 'houses', len(trees), 'trees', len(poles), 'poles', len(city), 'city parts, land up to', lowland.max().round())


if __name__ == '__main__':
    main(Path(sys.argv[1]), Path(sys.argv[2]))
