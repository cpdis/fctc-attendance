"""Bake one or more stretches of the lap: ground, water, reeds, trees, light and what stands far off, in metres.

The woods around the timber bridge came first and have a tool of their own, woods.py.
Usage: python3 tools/bake.py <references dir> <cup gpx> [names]
"""
import json, math, sys
from pathlib import Path
import numpy as np
from scipy import ndimage as nd
from scipy.interpolate import splev, splprep
import shapely
from shapely.geometry import Polygon
import looks
from lake import (DATA, cup, features, heights, lifted, paint, png, satellite, smooth, sun, whole)
from stretches import APPROACH, ASPHALT, CONCRETE, JOIN, RED, STRETCHES, WALK, clock

HALF, N, LEAD, FAR = 260, 520, 70, 1400
WIDTH = dict(primary=7.6, secondary=7.4, tertiary=7, residential=6.6, unclassified=6.8, service=5, cycleway=2.6)


def cells(d):
    return np.clip(np.rint(d), 0, 255).astype('uint8')


def distance(line, gx, gz, reach=16., none=99.):
    """Metres to a line, worked out near it only."""
    d, x0, z0 = np.full((N, N), none), gx[0, 0], gz[0, 0]
    for (ax, az), (bx, bz) in zip(line[:-1], line[1:]):
        i0, i1 = np.clip([int(min(ax, bx) - x0 - reach), int(max(ax, bx) - x0 + reach) + 1], 0, N)
        j0, j1 = np.clip([int(min(az, bz) - z0 - reach), int(max(az, bz) - z0 + reach) + 1], 0, N)
        if i0 >= i1 or j0 >= j1:
            continue
        x, z, dx, dz = gx[j0:j1, i0:i1] - ax, gz[j0:j1, i0:i1] - az, bx - ax, bz - az
        t = np.clip((x * dx + z * dz) / max(1e-9, dx * dx + dz * dz), 0, 1)
        d[j0:j1, i0:i1] = np.minimum(d[j0:j1, i0:i1], np.hypot(x - t * dx, z - t * dz))
    return d


def even(line, s, close=.18):
    """The line made smooth, with one point per metre."""
    tck, _ = splprep(np.asarray(line, float).T, s=len(line) * s)
    fine = np.array(splev(np.linspace(0, 1, 9000), tck)).T
    q = np.r_[0, np.hypot(*np.diff(fine, axis=0).T).cumsum()]
    t = np.arange(0, q[-1], 1.)
    return np.c_[np.interp(t, q, fine[:, 0]), np.interp(t, q, fine[:, 1])]


def bake(name, refs, gpx):
    C, maps = STRETCHES[name], refs / 'maps'
    cx, cz = C['centre']
    rng = np.random.default_rng(1410 + sum(map(ord, name)))
    gx, gz = np.meshgrid(np.arange(N) - HALF + .5 + cx, np.arange(N) - HALF + .5 + cz)
    inside = lambda e, r=HALF + 60: (np.abs(np.asarray(e) - [cx, cz]) < r).all(1).any()
    poly = lambda ps, **k: paint(N, 1, (cx, cz), ps, **k)

    # ------------------------------------------------------------ the way through
    track, S = cup(gpx)
    at = lambda s: np.c_[np.interp(s, S, track[:, 0]), np.interp(s, S, track[:, 1])]
    a, b = C['run']
    lead = [LEAD, LEAD]
    if a is None:  # out of the door
        line, a, lead[0] = np.vstack([APPROACH, at(np.arange(JOIN, b + LEAD, 7.))]), JOIN - WALK, 0
    elif b is None:  # home to the door
        line = np.vstack([at(np.arange(a - LEAD, S[-1], 7.)), at(np.arange(8., JOIN - 6, 7.)), APPROACH[::-1]])
        b, lead[1] = S[-1] + JOIN + WALK, 0
    else:
        # Where the recorded track strays off the path it followed, the map's own line for that path is used instead.
        steps, bits = np.arange(a - LEAD, b + LEAD, 6.), []
        for s0, s1, way in C.get('follow', []):
            bits += [at(steps[steps < s0]), np.array(way, float)]; steps = steps[steps > s1]
        line = np.vstack(bits + [at(steps)])
    path = even(line, C.get('ease', .22))
    lap0 = a - JOIN + WALK - lead[0]
    start, end = lead[0] or 4, len(path) - 1 - (lead[1] or 5)
    if 'path' in C:  # worked out elsewhere, one point per metre
        path, (start, end) = np.asarray(C['path'], float), C['ends']
    dline = dmain = distance(path, gx, gz)
    side = even(C['side'], .05) if 'side' in C else None
    if side is not None:
        side = np.vstack([path[np.hypot(*(path - side[0]).T).argmin()], side[1:]])
        dline = np.minimum(dline, distance(side, gx, gz) + C.get('side_narrow', .45))
    for way in C.get('trods', []):  # worn by feet, about as wide as a foot is long
        dline = np.minimum(dline, distance(np.array(way, float), gx, gz) + 1.35 + C.get('wide', 1.25) - 1.25)
    dpath = np.maximum(0, dline - (C.get('wide', 1.25) - 1.25))

    # ------------------------------------------------------------ water and reeds
    named = lambda p: (p.get('names') or {}).get('primary') if isinstance(p.get('names'), dict) else p.get('names')
    lakes, wetland, drains = [], [], []
    for p, e in features(maps, 'water.geojson'):
        if not inside(e, 1200):
            continue
        k = p.get('class')
        if k in ('lake', 'pond', 'basin') or k == 'water' and named(p) != 'Herdsman Lake' and len(e) > 3:
            lakes.append(e)
        elif named(p) == 'Herdsman Lake' and np.ptp(e[:, 0]) > 1000:
            wetland.append(e)
        elif k == 'drain' and inside(e) and (named(p) or not C.get('only_named')):
            drains.append((named(p), e))
    nir, red = satellite(refs, gx, gz)
    lake, wild = poly(lakes), poly(wetland)
    lake &= ~poly(C.get('dry', []))
    open_ = lake | wild & (nd.gaussian_filter(nir, 1.5) < 1250) | poly(C.get('flood', []))
    sdf = nd.distance_transform_edt(~open_) - nd.distance_transform_edt(open_)
    wob = nd.gaussian_filter(rng.normal(size=(N, N)), 3.5) * 9
    wet = nd.gaussian_filter(sdf.astype(float), 2) + wob * .3
    half, main = C.get('drain', (2.2, ''))
    ditch = np.full((N, N), 99.)
    for who, e in drains:
        w = half if who == main else 2.2
        shift = C.get('shift', 0) if who == main else 0
        d = distance(e + [shift, 0], gx, gz, reach=w + 40, none=60.)
        d = d - w - .6 * np.sin(gx * .13) * np.sin(gz * .17)
        ditch = np.minimum(ditch, d)
        wet = np.minimum(wet, d)
    for line, w in C.get('stream', []):  # a creek the map does not have
        wet = np.minimum(wet, distance(even(line, 0), gx, gz) - (w + .9 * np.sin(gx * .31) * np.sin(gz * .23)))
    for x, z, r in C.get('isles', []):  # a hump of roots and reeds in open water
        wet = np.maximum(wet, np.minimum(1.6, (r - np.hypot(gx - x, gz - z) + wob * .25) * .8))
    marsh = wild & ~lake & (wet > -.4) & (dline > C.get('reed_gap', 3)) & ~poly(C.get('meadow', []))
    for deep, ps in C.get('beds', []):  # reeds the map leaves out, from the shore to so many metres into the water
        m = poly([ps]) & (wet > -deep) & (wet < 3.2) & (dline > 1.9)
        wet, marsh = np.where(m, np.clip(wet, 0, .3), wet), marsh | m
    marsh = nd.binary_opening(marsh, iterations=2)
    bed = nd.gaussian_filter(nd.distance_transform_edt(marsh) - nd.distance_transform_edt(~marsh), 1.2) + wob * .12
    bed = np.where(wet < -.3, np.minimum(bed, -.5), bed)
    wet = np.where(bed > 0, np.minimum(wet, .3), np.where(poly(C.get('meadow', [])), np.minimum(wet, 1.15), wet))
    # The trail itself always has dry ground beside it.
    decks = []
    for d in C.get('decks', []):
        if 'along' in d:
            p, q = [path[int(round(s - a + lead[0]))] for s in d['along']]
            d = {**{k: v for k, v in d.items() if k != 'along'}, 'points': [p.tolist(), q.tolist()]}
        decks.append(d)
    under = np.zeros((N, N), bool)
    for d in decks:
        if not d.get('over'):
            P = np.array(d['points'], float)
            u = [(P[1] - P[0]) / np.hypot(*(P[1] - P[0])), (P[-1] - P[-2]) / np.hypot(*(P[-1] - P[-2]))]
            P[0] += u[0] * 1.6; P[-1] -= u[1] * 1.6
            under |= distance(P, gx, gz) < d['width'] / 2 + 3
            gap = d.get('span', None)
            if gap:  # the channel it crosses
                m = (P[0] + P[-1]) / 2; v = np.array([-u[0][1], u[0][0]])
                wet = np.where(dline < 9, np.minimum(wet, np.abs((gx - m[0]) * u[0][0] + (gz - m[1]) * u[0][1]) - gap / 2), wet)
    dry = np.where(under, 99, dline)
    near = smooth(2.6 + C.get('wide', 1.25), C.get('wide', 1.25) + .3, dry)
    wet = wet + (np.maximum(wet, 1.7) - wet) * near

    # ------------------------------------------------------------ ground
    bumps = nd.gaussian_filter(rng.normal(size=(N, N)), 5) * 3.2 + nd.gaussian_filter(rng.normal(size=(N, N)), 1.6) * .22
    base = -.75 + 1.25 * smooth(-3.5, 3.2, wet) + .35 * smooth(3, 40, wet)
    base = np.where(bed > 0, base + (.04 - base) * smooth(0, 1.5, bed), base)
    if 'rise' in C:  # the land climbs away from the lake
        h, r0, r1 = C['rise']
        base = base + h * smooth(r0, r1, nd.gaussian_filter(np.maximum(0, nd.distance_transform_edt(wet > 0)), 6))
    if 'mound' in C:
        m = C['mound']
        d = distance(np.array(m['line'], float), gx, gz, reach=m['wide'] + 14, none=99.)
        rough = nd.gaussian_filter(rng.normal(size=(N, N)), 9) * 26
        base = base + m['high'] * (1 - smooth(0, m['wide'], d + rough * smooth(3, 14, d) * .5)) * smooth(3, 9, dmain)
    keep = smooth(1.5, 5.5, dline - (C.get('wide', 1.25) - 1.25))
    level = np.where(under, base, np.maximum(base, .56) - .05 * smooth(0, 1.4, dpath))
    ground = level * (1 - keep) + (base + bumps * smooth(0, 6, wet) * smooth(1, -1, bed) * .8 * C.get('bumps', 1)) * keep

    # ------------------------------------------------------------ roads and buildings
    roads = [(p.get('class'), named(p), p.get('road_surface'), e) for p, e in features(maps, 'roads.geojson') if inside(e)]
    pave, cloth = np.full((N, N), 9.), np.zeros((N, N), 'uint8')

    def lay(d, c):
        """Paving goes down in order, the later over the earlier."""
        nonlocal pave, cloth
        cloth = np.where((d < pave) & (d < 3.9) & ((d < .2) | (pave > .2)) | (d < 0), c, cloth).astype('uint8')
        pave = np.minimum(pave, d)
    for k, who, surface, e in roads:
        if not C.get('drawn_roads') and k in WIDTH and k not in C.get('no_roads', ()) and (k != 'cycleway' or 'paved' in str(surface)) and 'unpaved' not in str(surface):
            lay(distance(e, gx, gz) - WIDTH[k] / 2, RED if k == 'cycleway' else ASPHALT)
    for c, shape, *w in C.get('pave', []):
        if w:
            lay(distance(np.array(shape, float), gx, gz) - w[0] / 2, c)
        else:
            lay(distance(np.array([*shape, shape[0]], float), gx, gz) * np.where(shapely.contains_xy(Polygon(shape), gx, gz), -1, 1), c)
    for q in C.get('islands', []):  # beds and kerbed islands left out of the paving
        q = np.array([*q, q[0]], float)
        pave = np.maximum(pave, distance(q, gx, gz) * np.where(shapely.contains_xy(Polygon(q), gx, gz), 1, -1))
    # Sand does not run on beside a sealed path.
    dpath = np.where((pave > -.8) & (pave < 2.4), np.maximum(dpath, 1.9), dpath)
    flat = smooth(1.2, -.4, pave)
    ground = ground * (1 - flat) + nd.gaussian_filter(base, 4) * flat
    ground = nd.gaussian_filter(ground, .7) + C.get('kerb', 0) * smooth(-.3, .7, pave)
    blocks, far_blocks = [], []
    for p, e in features(maps, 'footprints.geojson'):
        c = e.mean(0) - [cx, cz]
        if len(e) < 4 or np.hypot(*c) > 800 or not Polygon(e).is_valid or Polygon(e).area < 24:
            continue
        h = looks.top(*e.mean(0), Polygon(e).area, p.get('height'))
        if (np.abs(c) < HALF + 45).all():
            if not any(Polygon(e).intersects(Polygon(q)) for _, q in C.get('own', [])):
                blocks.append((round(h, 1), Polygon(e).simplify(.4)))
        elif Polygon(e).area > 60:
            r = np.array(Polygon(e).minimum_rotated_rectangle.exterior.coords)
            u, v = r[1] - r[0], r[2] - r[1]
            m = r[:4].mean(0) - [cx, cz]
            far_blocks.append((np.hypot(*c), [m[0] * 10, m[1] * 10, np.hypot(*u) * 10, np.hypot(*v) * 10, math.atan2(u[1], u[0]) * 1000, h * 10]))
    far_blocks = [r for _, r in sorted(far_blocks, key=lambda q: q[0])][:C.get('far_blocks', 700)]
    solid = paint(N, 1, (cx, cz), [(list(q.exterior.coords), h) for h, q in blocks] + [(q, h) for h, q in C.get('own', [])], mode='F')

    # ------------------------------------------------------------ light
    az, alt = C.get('sun') or (lambda q: (q[0], lifted(q[1])))(sun(clock(lap0 + (start + end) / 2)))
    V = np.array([math.sin(math.radians(az)) * math.cos(math.radians(alt)), math.sin(math.radians(alt)),
                  -math.cos(math.radians(az)) * math.cos(math.radians(alt))])
    chm = heights(-1760, 300, -900, 1920, 'canopy-lake.npy').astype(float) / 10
    chm = nd.map_coordinates(chm, [gz - .5 + 900, gx - .5 + 1760], order=0, mode='constant')
    chm = np.where(poly(C.get('clear', [])), np.minimum(chm, .5), chm)
    top = nd.gaussian_filter(np.minimum(chm, 17), 1.2) * (smooth(1.2, 2.6, dline) * .35 + .65)
    jj, ii = np.mgrid[0:N, 0:N].astype(float)

    def march(y0, v, steps, dt):
        """How much light comes from one direction, through leaves and past walls and hills."""
        tr, hit = np.zeros((N, N)), np.zeros((N, N), bool)
        for k in range(steps):
            s = (k + .5) * dt
            q = [jj + v[2] * s, ii + v[0] * s]
            g = nd.map_coordinates(ground, q, order=1, mode='nearest')
            y = ground + y0 + v[1] * s - g
            t = nd.map_coordinates(top, q, order=1, mode='constant')
            rel = y / np.maximum(t, .5)
            crown = np.clip((rel - .4) / .2, 0, 1) * np.clip((1.02 - rel) / .12, 0, 1)
            tr += np.where(t > 2.5, .008 + .15 * crown, 0) * dt
            hit |= (nd.map_coordinates(solid, q, order=0, mode='constant') > y) | (y < -.05)
        return np.exp(-tr) * ~hit

    sun_t = [nd.gaussian_filter(march(y, V, 90, 2.), .6) if alt > .1 else np.ones((N, N)) * .0 for y in (.8, 4., 8.)]
    sky, weight = np.zeros((N, N)), 0
    for e, n in ((18, 6), (40, 6), (68, 4)):
        for q in np.arange(n) * 360 / n + e:
            v = [math.cos(math.radians(q)) * math.cos(math.radians(e)), math.sin(math.radians(e)), math.sin(math.radians(q)) * math.cos(math.radians(e))]
            w = v[1] * math.cos(math.radians(e)) * (1 if e < 60 else 1.2)
            sky += w * march(.4, v, int(17 / v[1] / 1.4) + 1, 1.4); weight += w
    sky /= weight
    if solid.any():  # the outside of a wall sees what the ground in front of it sees
        j_, i_ = nd.distance_transform_edt(solid > 0, return_distances=False, return_indices=True)
        sky = sky[j_, i_]

    # ------------------------------------------------------------ trees
    trees, seen = [], {}

    def free(x, z, r):
        c = int(x // 4), int(z // 4)
        return not any((q[0] - x) ** 2 + (q[1] - z) ** 2 < max(r, q[2] * .8) ** 2
                       for i in range(c[0] - 2, c[0] + 3) for j in range(c[1] - 2, c[1] + 3) for q in seen.get((i, j), ()))

    def add(x, z, h, kind, r):
        trees.append((x - cx, z - cz, h, kind)); seen.setdefault((int(x // 4), int(z // 4)), []).append((x, z, r))
    for x, z, h, kind in C.get('plant', []):
        add(x, z, h, kind, 3.2)
    paper, gum = C.get('mix', (.7, .2))
    keepoff = poly(C.get('treeless', []))
    apart, domes = C.get('apart', (2.3, 3.1, 4.6)), C.get('domes', 45)
    on_deck = np.zeros((N, N), bool)
    for d in decks:
        on_deck |= distance(np.array(d['points'], float), gx, gz) < d['width'] / 2 + .35
    wood = nd.uniform_filter((chm > 2.5).astype(float), 25)
    draws = rng.uniform(-HALF + 1, HALF - 1, (400000, 2))
    odds = rng.random((400000, 3))
    i, j = (draws[:, 0] + HALF).astype(int), (draws[:, 1] + HALF).astype(int)
    ok = (top[j, i] > 2.4) & (dline[j, i] > 1.75) & (solid[j, i] == 0) & ~keepoff[j, i] & ~on_deck[j, i] & (pave[j, i] > .5)
    ok &= (wet[j, i] > .15) | (chm[j, i] > 3.5) & (wet[j, i] > C.get('wade', .15))
    ok &= (dline[j, i] > 2.6) | (odds[:, 0] > .55)
    for (x, z), o, a_, b_ in zip(draws[ok], odds[ok], i[ok], j[ok]):
        p, h = dline[b_, a_], chm[b_, a_]
        r = apart[0] if p < 14 else apart[1] if p < 36 else apart[2]
        if not free(x + cx, z + cz, r):
            continue
        k = 1 if o[1] < gum * (2.2 if h > 11 else 1 if h > 7 else .3) else 0 if o[2] < paper / max(.01, 1 - gum) else 2
        if (bed[b_, a_] > 0 or wet[b_, a_] < .6) and wood[b_, a_] > .5:
            k = 0
        if k == 0 and (wood[b_, a_] < .3 or dline[b_, a_] > domes):  # with room round it, or seen only from outside its stand, a paperbark is a full dome
            k = 2
        if k == 2 and h > 5.5 and o[2] > .62:
            k = 3
        h = min(17, max(2.6, h * rng.uniform(.82, 1.08)))
        if k > 1 and h * .48 + 1.2 > p:  # a dome is about as wide as it is tall: beside the path stands a tree with its crown up, or nothing
            if h < 4.2:
                continue
            k = 1
        add(x + cx, z + cz, h, k, r)
    # Farther off each tree is only a picture of itself.
    far = heights(-3200, 3200, -3200, 3200, 'canopy-far10.npy', step=5., how='max').astype(float) / 10
    fz, fx = np.where((far > 4.5) & (far == nd.maximum_filter(far, 3)))
    X, Z, H = fx * 5 - 3200 + 2.5 - cx, fz * 5 - 3200 + 2.5 - cz, far[fz, fx]
    d = np.hypot(X, Z)
    m = (np.maximum(abs(X), abs(Z)) > HALF) & (d < 950)
    X, Z, H, d = [v[m] + (rng.uniform(-2, 2, m.sum()) if n < 2 else 0) for n, v in enumerate((X, Z, H, d))]
    k = np.argsort(d * rng.uniform(.8, 1.25, len(d)))[:C.get('far_trees', 4200)]
    p0, g0 = C.get('far', (.4, .3))
    u = rng.random(len(k))
    outside = np.c_[X[k] * 10, Z[k] * 10, np.minimum(H[k], 17) * 100, np.where(u < g0, 1, np.where(u < g0 + p0 * .15, 0, np.where(u > .6, 3, 2)))]
    trees = np.array(trees)

    # ------------------------------------------------------------ the land beyond, and the skyline
    n = FAR * 2 // 5
    X, Z = np.meshgrid((np.arange(n) + .5) * 5 - FAR + cx, (np.arange(n) + .5) * 5 - FAR + cz)
    nir2, red2 = satellite(refs, X, Z)
    known = (X > -1700) & (X < 540) & (Z > -820) & (Z < 1830)
    big = lambda ps: paint(n, 1, (cx / 5, cz / 5), [np.asarray(e) / 5 for e in ps])
    water = big(lakes) | big(wetland) & (nir2 < 1250)
    reed = big(wetland) & ~water
    kind = np.where(water, 1, np.where(reed, 2, 0)).astype('uint8')
    veg = np.clip((nir2 - red2) / (nir2 + red2 + 1), 0, .8) / .8
    pale = np.clip(red2 / 2200, .15, 1)
    tone = np.dstack([pale * (1 - .55 * veg), pale * (.92 - .30 * veg), pale * (.80 - .62 * veg)]) * .42
    tone[~known] = tone[known & (kind == 0)].mean(0)
    tone = tone[:n // 2 * 2, :n // 2 * 2].reshape(n // 2, 2, n // 2, 2, 3).mean((1, 3))
    tone = (np.sqrt(np.clip(tone, 0, 1)) * 255 // 8 * 8 + 4).astype('uint8')
    skyline = heights(-3200, 3200, -3200, 3200, 'canopy-far10.npy', step=5., how='max').astype(float) / 10
    eye = path[int(start + end) // 2]
    ang, d = np.radians(np.arange(720) / 2), np.arange(880, 3000, 5.)
    t = nd.map_coordinates(skyline, [(eye[1] - np.cos(ang)[:, None] * d + 3200) / 5, (eye[0] + np.sin(ang)[:, None] * d + 3200) / 5], order=0, mode='constant')
    e = (t - 1.6) / d
    k = e.argmax(1)
    horizon = [[round(float(max(e[q, k[q]], .002)) * 1000, 1), int(d[k[q]])] for q in range(720)]

    # ------------------------------------------------------------ what covers the ground
    def sown(asks, m=None):
        """Each ask is (how much, places) for an area, or (how much, places, width) for a strip along a line. Later ones go on top."""
        m = np.zeros((N, N)) if m is None else m
        for v, ps, *w in asks:
            at_ = distance(np.array(ps, float), gx, gz) < w[0] / 2 if w else poly([ps])
            m = np.where(at_, v, m)
        return nd.gaussian_filter(m, .7) if asks else m
    lawn = np.ones((N, N)) if not C.get('rough') else np.zeros((N, N))
    for v, ps in C.get('grass', []):
        lawn = np.where(poly(ps), v, lawn)
    # Long grass stands along the water where the mower does not reach: so wide by a drain, so wide by a lake.
    reach = C.get('long', 0)
    reach = reach if isinstance(reach, (tuple, list)) else (reach, reach)
    uneven = nd.gaussian_filter(rng.normal(size=(N, N)), 4)
    wide = np.where(ditch < wet + .4, reach[0], reach[1]) * np.clip(1 + uneven / uneven.std() * .22, .5, 1.6)
    long = smooth(wide + .5, np.maximum(.1, wide - .5), wet) * smooth(-.7, -.2, wet) * (wide > 0)
    long = sown(C.get('longs', []), long) * smooth(.4, -.6, bed) * smooth(1.45, 2.1, dpath) * smooth(5, 2.5, nd.gaussian_filter(chm, 1)) * smooth(.1, .6, pave)
    shrub, cover, pools = [sown(C.get(k, [])) for k in ('shrub', 'cover', 'pools')]
    long = long * (1 - .85 * smooth(.1, .5, shrub))
    if 'creep' in C:  # green creeper in drifts under the trees by the path, more of it toward the water
        drift = nd.gaussian_filter(rng.normal(size=(N, N)), 3.2)
        drift = smooth(-.3, .9, drift / drift.std() + smooth(34, 6, wet) * .8 - .5) * smooth(1.5, 2.3, dline) * smooth(12, 6, dline)
        cover = np.maximum(cover, C['creep'] * drift * smooth(.2, .9, wet))
    if C.get('mow'):  # the rest of the open ground is mown
        lawn = np.ones((N, N))
        for v, ps in C.get('grass', []):
            lawn = np.where(poly(ps), v, lawn)
    lawn = lawn * (1 - long) * smooth(.6, -.6, bed)
    lawn = lawn * smooth(3.4, 1.4, nd.gaussian_filter(chm, 1.5)) * smooth(.2, 1, wet) * np.maximum(smooth(1.2, 1.7, dpath), poly(C.get('unworn', [])))
    lawn = nd.gaussian_filter(lawn, 1)

    move = lambda e: [[round(float(x - cx), 2), round(float(z - cz), 2)] for x, z in e]
    low, high = -2, max(4, math.ceil(ground.max()) + 1)
    # Steps of a millimetre or two in height and of a hundredth in light are finer than anybody sees, and halve the size.
    h16 = np.clip(np.rint((ground - low) / (high - low) * 4095), 0, 4095).astype(int) * 16
    coarse = lambda a, n: np.minimum(cells(a * 255) // n * n + n // 2, 255).astype('uint8') * (a > .004)
    out = dict(
        name=name, start=start, end=end, lap=round(lap0, 1), sun=[round(az, 2), round(alt, 2)], range=[low, high],
        path=move(path), signs=[dict(s=s, side=k) for s, k in C.get('signs', [])],
        decks=[{**d, 'points': move(d['points'])} for d in decks],
        green=C.get('green', 0), rough=C.get('rough', 0), eye=[round(float(v), 1) for v in eye - [cx, cz]], centre=[cx, cz],
        **{k: C[k] for k in ('straw', 'mist', 'haze', 'bare', 'swans', 'birds', 'gold', 'turf', 'limbs', 'edge', 'puddles', 'light', 'dim') if k in C},
        # Buildings that a set draws by hand.
        own=[move(q) for _, q in C.get('own', [])],
        roads=[[k, move(e)] for k, _, _, e in roads if k in ('primary', 'secondary', 'tertiary', 'residential', 'unclassified')],
        blocks=[[h, move(q.exterior.coords)] for h, q in blocks], props=C.get('props', []), horizon=horizon,
        trees=whole(trees * [50, 50, 100, 1]), far=dict(trees=whole(outside), blocks=whole(np.array(far_blocks)), kind=png(cells(kind * 100)), tone=png(tone)),
        maps=dict(place=png(cells(dpath * 20), cells(chm * 10), cells(wet * 10 + 127.5)),
                  ground=png((h16 >> 8).astype('uint8'), (h16 & 240).astype('uint8'), coarse(sky, 4)),  # steps of a millimetre or two, which pack far smaller
                  sun=png(*[coarse(t, 5) for t in sun_t]),
                  kind=png(cells(lawn * 255), cells(bed * 8 + 128), cells(np.minimum(pave, 3.9) * 32 + 128)), cloth=png(cloth), sown=png(cells(long * 255), cells(shrub * 255), cells(cover * 255)), **(dict(pools=png(cells(pools * 255))) if pools.any() else {})))
    if side is not None:
        out['side'] = {**C.get('at_side', {}), 'path': move(side)}
    f = DATA / f'{name}.json'
    f.write_text(json.dumps(out, separators=(',', ':')))
    print(f'{name}: {f.stat().st_size // 1024} KB, {end - start:.0f} m, sun {az:.1f} {alt:.2f}, {len(trees)} trees, {len(outside)} far, '
          f'{len(blocks)}+{len(far_blocks)} blocks, ground {ground.min():.1f} to {ground.max():.1f}, reeds {(bed > 0).mean():.2f}, '
          f'water {(wet < 0).mean():.2f}, on the line: sky {np.percentile(sky[dline < 1], 50):.2f}, wet {np.percentile(wet[dline < 1], 2):.1f}')
    return dict(gx=gx, gz=gz, ground=ground, wet=wet, bed=bed, lawn=lawn, pave=pave, cloth=cloth, path=path, side=side, trees=trees, solid=solid, dpath=dpath, sun=sun_t[0], sky=sky, start=start, end=end)


if __name__ == '__main__':
    refs, gpx = Path(sys.argv[1]), Path(sys.argv[2])
    for n in sys.argv[3:] or STRETCHES:
        bake(n, refs, gpx)
