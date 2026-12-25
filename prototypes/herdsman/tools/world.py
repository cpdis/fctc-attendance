"""Bake the whole lake into one world: ground, water, reeds, trees, light and the line of the run, in the tiles of tools/tiles.py.

Six places round the lap were baked first, each on its own and with great care (tools/bake.py, woods.py, stretches/): they are the measure of quality.
Here the whole lake is worked out in one go, on one grid of 1 m cells, by the same rules, and those six are laid into it: whole where only their own
paths run, and growing into the new ground over 50 m round that, so there is no edge to find. What stands and lies along the rest of the way comes from
survey.py, the maps, tree heights and the satellite pictures. Light is worked out last, for everything at once, from the one direction in place.js.

Usage: python3 tools/world.py <references dir> <cup gpx> [land] [light] [trees] [write]    (all four stages if none is named; each keeps its result in data/cache)
"""
import base64, io, json, math, re, sys, time
from multiprocessing import Pool
from pathlib import Path
import cv2
import numpy as np
from PIL import Image
from scipy.interpolate import splev, splprep
from scipy.spatial import cKDTree
import looks, tiles as Q
from beyond import lie
from lake import DATA, cup, features, heights, satellite, smooth
from stretches import ASPHALT, CONCRETE, JOIN, RED, SAND, STRETCHES, WALK
from stretches.woods import PLACE as WOODS
try:
    import survey
except ImportError:
    survey = None

ORDER = ['door', 'drain', 'hill', 'centre', 'woods', 'home']
W, H, X0, Z0, T = Q.COLS * Q.T + 1, Q.ROWS * Q.T + 1, Q.X0, Q.Z0, Q.T
SHADOWS = 96, 6.5  # compass bearing and height of the sun for everything that is baked: the same numbers as in src/place.js
CACHE = DATA / 'cache'
gx, gz = np.meshgrid((X0 + .5 + np.arange(W)).astype('float32'), (Z0 + .5 + np.arange(H)).astype('float32'))
PLACES = {**STRETCHES, 'woods': WOODS}
WIDTH = dict(primary=7.6, secondary=7.4, tertiary=7, residential=6.6, unclassified=6.8, service=5, cycleway=2.6, unknown=5)


# ---------------------------------------------------------------- small tools, all on the whole grid
f32 = lambda a: np.asarray(a, 'float32')
soft = lambda a, s: cv2.GaussianBlur(f32(a), (0, 0), s, borderType=cv2.BORDER_REPLICATE)
to = lambda a, b, x: f32(smooth(a, b, x))
away = lambda m: cv2.distanceTransform((~m).astype('uint8'), cv2.DIST_L2, cv2.DIST_MASK_PRECISE)  # metres to the nearest cell of a mask
inout = lambda m: away(m) - away(~m)
dots = lambda e: np.rint((np.asarray(e, float) - [X0 + .5, Z0 + .5]) * 16).astype('int32').reshape(-1, 1, 2)
at = lambda g, x, z: g[np.clip((np.asarray(z) - Z0).astype(int), 0, H - 1), np.clip((np.asarray(x) - X0).astype(int), 0, W - 1)]
even = lambda a: np.c_[tuple(np.interp(np.linspace(0, 1, max(2, int(round(length(a)[-1])) + 1)), length(a) / length(a)[-1], a[:, k]) for k in (0, 1))]


def length(line):
    return np.r_[0, np.hypot(*np.diff(np.asarray(line, float), axis=0).T).cumsum()]


def fill(polygons, value=1, out=None):
    out = np.zeros((H, W), 'uint8' if value == 1 else 'float32') if out is None else out
    for e in polygons:
        if len(e) > 2:
            cv2.fillPoly(out, [dots(e)], value, cv2.LINE_8, 4)
    return out.astype(bool) if out.dtype == np.uint8 else out


def distance(lines, reach=16., none=99.):
    """Metres to the nearest of some lines, worked out near them only."""
    d = np.full((H, W), none, 'float32')
    for line in lines:
        line = np.asarray(line, float)
        for (ax, az), (bx, bz) in zip(line[:-1], line[1:]):
            i0, i1 = max(0, int(min(ax, bx) - X0 - reach)), min(W, int(max(ax, bx) - X0 + reach) + 1)
            j0, j1 = max(0, int(min(az, bz) - Z0 - reach)), min(H, int(max(az, bz) - Z0 + reach) + 1)
            if i0 >= i1 or j0 >= j1:
                continue
            x, z, dx, dz = gx[j0:j1, i0:i1] - ax, gz[j0:j1, i0:i1] - az, bx - ax, bz - az
            t = np.clip((x * dx + z * dz) / max(1e-9, dx * dx + dz * dz), 0, 1)
            d[j0:j1, i0:i1] = np.minimum(d[j0:j1, i0:i1], np.hypot(x - t * dx, z - t * dz))
    return d


def noise(seed, s):
    """Uneven ground that never repeats: soft noise with a spread of 1."""
    a = soft(np.random.default_rng(seed).standard_normal((H, W), 'float32'), s)
    return a / a.std()


def sample(g, step, corner, how=cv2.INTER_LINEAR):
    """A coarse picture of the land, read at every cell of the grid. `corner` is where its first square begins."""
    return cv2.remap(f32(g), (gx - corner[0]) / step - .5, (gz - corner[1]) / step - .5, how, borderMode=cv2.BORDER_REPLICATE)


def timed(what, t=[time.time()]):
    print(f'{time.time() - t[0]:5.1f} s  {what}', flush=True); t[0] = time.time()


named = lambda p: (p.get('names') or {}).get('primary') if isinstance(p.get('names'), dict) else p.get('names')
png = lambda b: np.asarray(Image.open(io.BytesIO(base64.b64decode(b))))
OLD = {n: json.loads((DATA / f'{n}.json').read_text()) for n in ORDER}


# ---------------------------------------------------------------- the line of the run
PARTS = [np.array(OLD[n]['path']) + OLD[n]['centre'] for n in ORDER]


def draft():
    """The line that survey.py counts its metres along: the old paths, joined by the coarse line of the map card."""
    m = np.frombuffer(base64.b64decode(json.loads((DATA / 'map.json').read_text())['lap']), 'int16').reshape(-1, 2).astype(float); out = []
    for p in PARTS:
        if out:
            i, j = (np.hypot(*(m - q).T).argmin() for q in (out[-1], p[0])); out += list(even(np.vstack([out[-1:], m[i + 2:j - 1], p[:1]]))[1:-1])
        out += list(p)
    return np.array(out)


class Survey:
    """What survey.py says, moved from the metres of the first draft onto the line as it is now."""
    def __init__(self, path):
        self.old, self.path = draft(), path
        self.go = [(lambda g: g / np.hypot(*g.T)[:, None])(np.gradient(cv2.blur(f32(p), (1, 5)), axis=0)) for p in (self.old, path)]
        tree, self.tree = cKDTree(path), cKDTree(self.old); near = tree.query(self.old)[1].astype(float); k = np.arange(len(near)); n = len(near); ok = abs(near - k * len(path) / n) < 90  # the first and the last street are one
        self.now = np.maximum.accumulate(np.interp(k, k[ok], near[ok]))

    def s(self, metres):
        return float(np.interp(metres, np.arange(len(self.now)), self.now))

    def move(self, q, s=None):
        """A place beside the old line, at the same distance beside the new one."""
        q = np.asarray(q, float); i = self.tree.query(q)[1] if s is None else int(round(s)); d = q - self.old[i]; a = self.go[0][i]; j = int(round(self.now[i])); b = self.go[1][j]
        t, l = d @ a, d @ [-a[1], a[0]]; return (self.path[j] + b * t + np.array([-b[1], b[0]]) * l).round(2).tolist()

    way = property(lambda self: [(self.s(a), self.s(b), w) for a, b, w in survey.WAY])
    sides = property(lambda self: [(self.s(a), self.s(b), 1 if side == 'right' else -1, w) for a, b, side, w in survey.SIDES])
    nature = property(lambda self: [(self.s(a), n) for a, n in survey.NATURE])
    flood = property(lambda self: [(self.s(f['s'][0]), self.s(f['s'][1]), 1 if f['side'] == 'right' else -1, f['near'], f['far']) for f in survey.FLOOD])

    def things(self):
        out = []
        for t in survey.THINGS:
            t = {**t, 's': round(self.s(t['s']))}
            for k in ('at',):
                if t.get(k):
                    t[k] = self.move(t[k])
            if t.get('path'):
                t['path'] = [self.move(q) for q in t['path']]
            if 's1' in t:
                t['s1'] = round(self.s(t['s1']))
            out.append(t)
        return out


def lap(refs, gpx):
    """One point a metre from the warehouse door round the lake and back to it, and where on it each of the old places begins."""
    track, S = cup(gpx); first = draft(); count = cKDTree(first)
    on = lambda s: np.c_[np.interp(s, S, track[:, 0]), np.interp(s, S, track[:, 1])]
    pieces, sealed = [], []
    for p, e in features(refs / 'maps', 'roads.geojson'):  # the paths of the map that somebody on foot may be on
        if p.get('class') in ('footway', 'cycleway', 'path', 'track') and abs(e).max() < 2600:
            for a, b in zip(e[:-1], e[1:]):
                pieces.append([*a, *b]); sealed.append(p['class'] == 'cycleway' and "'paved'" in str(p.get('road_surface')))
    A, sealed = np.array(pieces), np.array(sealed); D = A[:, 2:] - A[:, :2]; L = np.hypot(*D.T) + 1e-9
    path, stops = [], []
    for n, p in zip(ORDER, PARTS):
        if path:
            a, b = path[-1], p[0]
            sa, sb = (S[np.hypot(*(track - q).T).argmin()] for q in (a, b))
            s = np.arange(sa + 6, sb - 5, 4.); line = on(s); go = np.gradient(line, axis=0); go /= np.hypot(*go.T)[:, None]
            # The recording wanders by a few metres under trees. Where the map has a path that runs the same way close by, the run is on that: on the
            # sealed one where the survey saw a sealed path, and not on it where the way is a track through the trees beside it.
            move, sure = np.zeros_like(line), np.zeros(len(line))
            for k, q in enumerate(line):
                t = np.clip(((q - A[:, :2]) * D).sum(1) / L ** 2, 0, 1); off = A[:, :2] + D * t[:, None] - q; d = np.hypot(*off.T)
                d = np.where(abs((D * go[k]).sum(1)) / L > .82, d, 99)
                if survey:
                    i = count.query(q)[1]; what = next((w['surface'] for a_, b_, w in survey.WAY if a_ <= i <= b_), None)
                    d = np.where(sealed == ('asphalt' in what), d, 99) if what else d
                m = d.argmin()
                if d[m] < 9:
                    move[k], sure[k] = off[m], smooth(9, 6, d[m])
            g = lambda v: cv2.GaussianBlur(f32(v).reshape(-1, 1), (0, 0), 3, borderType=cv2.BORDER_REPLICATE).ravel()
            w = g(sure); line = line + np.c_[g(move[:, 0] * sure), g(move[:, 1] * sure)] / np.maximum(w, .15)[:, None] * np.minimum(1, w / .15)[:, None]
            before, after = np.array(path[-13::3]), p[:13:3]
            pts = np.vstack([before, line, after]); wt = np.r_[np.full(len(before), 60.), np.ones(len(line)), np.full(len(after), 60.)]
            tck, u = splprep(pts.T, w=wt, s=len(line) * .5)
            fine = np.array(splev(np.linspace(u[len(before) - 1], u[-len(after)], 9000), tck)).T
            fine = fine + (a - fine[0]) * np.linspace(1, 0, 9000)[:, None] ** 8 + (b - fine[-1]) * np.linspace(0, 1, 9000)[:, None] ** 8
            path += list(even(fine)[1:-1])
        stops.append(dict(id=n, lap=len(path), start=OLD[n]['start'], end=OLD[n]['end'], length=len(p) - 1))
        path += list(p)
    return np.array(path), stops


# ---------------------------------------------------------------- how the country is along the lap
NATURE = dict(straw=.35, mist=.6, haze=.0011, bare=0, turf=1, gold=0, green=.3, rough=1, puddles=0, limbs=.2, edge=0, mix=(.7, .2), wide=1.25)
# What bake.py also asks for, by place: long grass by a drain and by a lake, metres between trunks near the path, further off and beyond, creeper under the trees.
MORE = dict(long=(0, 0), apart=(2.3, 3.1, 4.6), domes=45, creep=0, main=5.9)


def table(stops, total, seen):
    """The old places' own numbers where they are, and the survey's between them."""
    rows, held = [], []
    for st in stops:
        C = PLACES[st['id']]; row = {**NATURE, **MORE, **{k: C[k] for k in (*NATURE, *MORE) if k in C}}
        if not isinstance(row['long'], tuple):
            row['long'] = (row['long'],) * 2
        row['limbs'] = C.get('limbs', .2 if C.get('turf', 1) else 1); row['main'] = 5.9 if st['id'] == 'drain' else 4.6
        if st['id'] == 'home':  # the last street is the first one
            rows += [(st['lap'] + 40, row), (st['lap'] + 420, row), (st['lap'] + 560, rows[0][1]), (total, rows[0][1])]; held.append((st['lap'] - 10, total))
        else:
            rows += [(st['lap'] + max(0, st['start'] - 40) * (st['id'] != 'door'), row), (st['lap'] + st['end'] + 30, row)]; held.append((rows[-2][0] - 40, rows[-1][0] + 40))
    if seen:
        between = [r for r in seen.nature if not any(a < r[0] < b for a, b in held)]
        for s, n in between:
            near = min(rows[:0] or rows, key=lambda r: abs(r[0] - s))[1]; here = [w for a, b, _, w in seen.sides if a - 1 <= s <= b + 1]; row = {**near, **n}
            kinds = [w['trees']['kinds'] for w in here if w['trees']['kinds']] or [dict(paperbark=.5, gum=.3, round=.2)]
            row['mix'] = tuple(np.mean([k.get(q, 0) for k in kinds]) for q in ('paperbark', 'gum')); way = [w for a, b, w in seen.way if a - 1 <= s <= b + 1]
            row['wide'] = way[0]['width'] / 2 if way and way[0]['surface'] == 'limestone' else 1.25
            row['limbs'] = max([.1] + [{'closed': .9, 'loose': .45}.get(w['trees']['density'], .1) * (1 if w['under'] in ('litter', 'weeds') else .5) for w in here])
            row['edge'] = .55; row['creep'] = .8 * any(w['under'] == 'weeds' for w in here); row['long'] = (1.6, .5); row['domes'] = 45; row['apart'] = (2.6, 3.3, 4.6); rows.append((s, row))
    return sorted(rows, key=lambda r: r[0])


def along(rows, key, s, part=None):
    v = [r[1][key] if part is None else r[1][key][part] for r in rows]
    return np.interp(s, [r[0] for r in rows], v)


# ---------------------------------------------------------------- the land
def land(refs, gpx):
    path, stops = lap(refs, gpx); total = len(path) - 1; seen = Survey(path) if survey else None
    print(total, 'm,', [(s['id'], s['lap']) for s in stops], 'steps', np.hypot(*np.diff(path, axis=0).T).min().round(3), np.hypot(*np.diff(path, axis=0).T).max().round(3))
    rows = table(stops, total, seen)
    maps = refs / 'maps'; inside = lambda e, r=60: (e[:, 0].max() > X0 - r) & (e[:, 0].min() < X0 + W + r) & (e[:, 1].max() > Z0 - r) & (e[:, 1].min() < Z0 + H + r)
    sides = [np.array(OLD[n]['side']['path']) + OLD[n]['centre'] for n in ORDER if 'side' in OLD[n]]
    narrow = [C.get('side_narrow', .45) for C in (PLACES['hill'], PLACES['centre'], WOODS)]
    # Which part of the lap each place belongs to, softened so that nothing changes along a line.
    cell = 8; cw, ch = W // cell + 2, H // cell + 2; u, v = np.meshgrid(X0 + (np.arange(cw) + .5) * cell, Z0 + (np.arange(ch) + .5) * cell)
    whose = cKDTree(path[::4]).query(np.c_[u.ravel(), v.ravel()])[1].reshape(ch, cw) * 4
    near = lambda key, part=None: sample(soft(along(rows, key, whose, part), 4), cell, (X0, Z0))
    dmain = distance([path], 40); wide = near('wide')
    dline = dmain.copy()
    for e, k in zip(sides, narrow):
        dline = np.minimum(dline, distance([e]) + k)
    for way in PLACES['hill'].get('trods', []):
        dline = np.minimum(dline, distance([way]) + 1.35 + PLACES['hill']['wide'] - 1.25)
    beside = dmain < 39.5; bj, bi = np.nonzero(beside); bx, bz = gx[bj, bi], gz[bj, bi]; k = cKDTree(path).query(np.c_[bx, bz])[1]; go = np.gradient(path, axis=0)
    bs, bside = k, np.sign((bz - path[k, 1]) * go[k, 0] - (bx - path[k, 0]) * go[k, 1])  # metres round, and 1 on the right or -1 on the left
    names = seen.sides if seen else []
    glide = lambda v: cv2.GaussianBlur(f32(v), (0, 0), sigmaX=7, sigmaY=.01, borderType=cv2.BORDER_REPLICATE)
    lay_ = lambda v: (lambda g: (g.__setitem__((bj, bi), v[(bside > 0).astype(int), bs]), g)[1])(np.zeros((H, W), 'float32'))

    def told(key, share=False):
        """One of the survey's numbers at every place beside the way, passing gently from one part to the next. `share`: how sure it is that there is one."""
        v, some = np.zeros((2, total + 1), 'float32'), np.zeros((2, total + 1), 'float32')
        for s0, s1, side, w in names:
            q = key(w) if callable(key) else w[key]
            if q is not None:
                v[int(side > 0), int(s0):int(s1) + 1], some[int(side > 0), int(s0):int(s1) + 1] = q, 1
        some_ = glide(some); return lay_(some_ if share else glide(v * some) / np.maximum(some_, 1e-3))
    said = to(38, 22, dmain) * told(lambda w: 1, True)

    def patches(share, grain):
        """Drifts that cover about such a share of the ground."""
        t = np.interp(np.clip(share, 0, 1), [0, .05, .1, .2, .3, .4, .5, .6, .7, .8, .9, .95, 1], [9, 1.64, 1.28, .84, .52, .25, 0, -.25, -.52, -.84, -1.28, -1.64, -9]); return to(-.3, .3, grain - t)
    timed('the way through')

    # ------------------------------------------------------------ what the satellite sees
    s2 = np.load(CACHE / 's2.npz'); b = {k: sample(s2[k] / 1e4, 10, (-9000, -9000)) for k in ('B03', 'B04', 'B08')}
    green = (b['B08'] - b['B04']) / (b['B08'] + b['B04'] + .01)
    chm = f32(np.load(DATA / 'canopy-world.npy')[32:32 + H, 32:32 + W]) / 10 if (DATA / 'canopy-world.npy').exists() else f32(heights(-2080, 800, -1312, 2080, 'canopy-world.npy')[32:32 + H, 32:32 + W]) / 10
    allof = lambda k: [q for C in PLACES.values() for q in C.get(k, [])]
    chm = np.where(fill(allof('clear')), np.minimum(chm, .5), chm)
    lush = to(.24, .36, b['B08']) * to(.5, .66, green)  # mown or grazed grass: nothing else round the lake is as bright

    # ------------------------------------------------------------ water and reeds
    lakes, wetland, drains = [], [], []
    for p, e in features(maps, 'water.geojson'):
        k = p.get('class')
        if not inside(e):
            continue
        if named(p) == 'Herdsman Lake' and np.ptp(e[:, 0]) > 1000:
            wetland.append(e)
        elif k in ('lake', 'pond', 'basin') or k == 'water' and named(p) != 'Herdsman Lake' and len(e) > 3:
            lakes.append(e)
        elif k == 'drain':
            drains.append((named(p), e))
    lake, wild = fill(lakes) & ~fill(allof('dry')), fill(wetland)
    older = (1250 - soft(satellite(refs, gx, gz)[0], 1.5)) / 300
    newer = np.minimum((.075 - soft(b['B08'], 4)) / .02, (b['B03'] * 1.15 - b['B08']) / .02)  # open water on 12 October 2026, for the middle of the lake
    far = to(140, 320, cv2.resize(f32(cKDTree(path[::4]).query(np.c_[u.ravel(), v.ravel()])[0].reshape(ch, cw)), None, fx=cell, fy=cell)[:H, :W])
    open_ = lake | wild & (np.clip(older, -2, 2) * (1 - far) + np.clip(newer, -2, 2) * far > 0) | fill(allof('flood'))
    wob, fine = noise(11, 3.5), noise(12, 1.6); swamp = np.zeros((H, W), bool)
    for s0, s1, side, n0, n1 in seen.flood if seen else []:
        ends = np.minimum(bs - s0, s1 - bs); d = dmain[bj, bi] + wob[bj, bi] * .8; m = (bside == side) & (d > n0 + 1.2 + 4 * to(9, 0, ends)) & (d < n1 * to(-2, 14, ends)); swamp[bj[m], bi[m]] = True
    swamp &= ~lake; open_ |= swamp
    wet = soft(inout(open_), 2) + wob * .22
    wet = np.where(swamp, np.maximum(wet, -2.6), wet)
    ditch = np.full((H, W), 99., 'float32')
    for who, e in drains:
        w, shift = {'Herdsman Main Drain': (near('main'), 0), 'Flynn Street Branch Drain': (3.7, 3.7)}.get(who, (2.2, 0))
        if who is None and e[:, 1].mean() > 200:
            continue
        ditch = np.minimum(ditch, distance([e + [shift, 0]], 50, 60) - w - .6 * np.sin(gx * .13) * np.sin(gz * .17))
    wet = np.minimum(wet, ditch)
    meadow = fill([e for n in ('hill', 'woods') for e in PLACES[n].get('meadow', [])]) | wild & (soft(lush, 5) > .45)
    marsh = wild & ~lake & (wet > -.4) & (dline > 3) & ~meadow
    # Bulrush and sedge stand in the shallows along the lakes in clumps, with open lawn between them, as in the photographs. The map has none of it.
    none = told(lambda w: float(w['reeds'] is None)) * told(lambda w: 1, True)
    clumps, ashore = noise(17, 9) + .35 * noise(18, 30), ~lake & ~wild
    fringe = (lake & (away(ashore) < 4.5) | ashore & (away(lake) < 2.2)) & (clumps > .55) & (dline > 3.4) & (ditch > 6) & (none < .5)
    wet, marsh = np.where(fringe, np.clip(wet, 0, .3), wet), marsh | fringe
    # Reeds that the survey saw between the way and the water.
    shore, wavy = away(open_), noise(19, 5); d = dmain + wavy * 1.1
    reeds, water, sure_, lap_ = told('reeds'), told('water'), told('reeds', True), told('water', True)
    seenreeds = (sure_ + wavy * .22 > .55) & (d > reeds) & (d < np.where(lap_ > .5, np.maximum(water + 3, reeds + 4), reeds + 12)) & (wet > -1.5) & (ditch > 1.5) & (dline > 3.4) & (np.minimum(shore, away(marsh)) < 26)
    marsh &= ~((none > .5) & (dmain < 30) & ~swamp)  # and where it says that the lawn runs straight into the lake
    wet, marsh = np.where(seenreeds, np.clip(wet, 0, .3), wet), marsh | seenreeds
    marsh = cv2.morphologyEx(marsh.astype('uint8'), cv2.MORPH_OPEN, np.ones((5, 5), 'uint8')).astype(bool)
    bed = -soft(inout(marsh), 1.2) + wob * .1
    bed = np.where(wet < -.3, np.minimum(bed, -.5), bed)
    wet = np.where(bed > 0, np.minimum(wet, .3), np.where(meadow, np.minimum(wet, 1.15), wet))
    bridges = [([[16.5, 3.9], [-6.5, 3.9]], 2.7)] + [((np.array(d['points']) + OLD[n]['centre']).tolist(), d['width']) for n in ORDER for d in OLD[n].get('decks', []) if not d.get('over')]
    under = np.zeros((H, W), bool)
    for p, w in bridges:
        p = np.array(p, float); p[0] += (p[1] - p[0]) / np.hypot(*(p[1] - p[0])) * 1.6; p[-1] -= (p[-1] - p[-2]) / np.hypot(*(p[-1] - p[-2])) * 1.6
        under |= distance([p]) < w / 2 + 3
    dry = np.where(under, 99, dline)
    wet = wet + (np.maximum(wet, 1.7) - wet) * to(2.6, .3, dry - wide)
    timed('water')

    # ------------------------------------------------------------ the ground
    hills = soft(sample(lie(np.load(CACHE / 'ground30.npy').astype(float)) - .7, 30, (-9000, -9000), cv2.INTER_CUBIC), 14)
    shore = soft(np.minimum(away(~(wet > 0)), 200), 6)
    door = to(260, 0, np.maximum(abs(gx + 950) - 200, abs(gz + 575) - 200)) * to(-430, -560, gz)  # the street and the car park stand as high as they did
    hills = np.maximum(hills * to(4, 110, shore), 4.5 * to(3, 70, shore) * door)
    base = -.75 + 1.25 * to(-3.5, 3.2, wet) + .35 * to(3, 40, wet) + hills
    base = np.where(bed > 0, base + (.04 - base) * to(0, 1.5, bed), base)
    base = base + (soft(base, 3.5) - base) * to(4, 14, shore)  # a swamp well away from open water has a gentle edge, not a bank
    dpath = np.maximum(0, dline - (wide - 1.25))
    keep = to(1.5, 5.5, dpath)
    level = np.where(under, base, np.maximum(base, .56) - .05 * to(0, 1.4, dpath))
    close = to(38, 24, dmain)  # small lumps only where somebody runs past them: they are what costs most to send
    bumps = noise(13, 5) * .18 + fine * .039 * close
    ground = level * (1 - keep) + (base + bumps * to(0, 6, wet) * to(1, -1, bed) * .8) * keep

    # ------------------------------------------------------------ roads and other paving
    pave, cloth = np.full((H, W), 9., 'float32'), np.zeros((H, W), 'uint8')

    def lay(d, c):
        nonlocal pave, cloth
        cloth = np.where((d < pave) & (d < 3.9) & ((d < .2) | (pave > .2)) | (d < 0), c, cloth).astype('uint8'); pave = np.minimum(pave, d)
    drawn, byhand = np.zeros((H, W), bool), distance([q if w else [*q, q[0]] for n in ('door', 'home') for _, q, *w in PLACES[n]['pave']], 30)  # these two squares have their roads drawn by hand
    for n in ('door', 'home'):
        (x, z), r = OLD[n]['centre'], 258
        drawn |= (abs(gx - x) < r) & (abs(gz - z) < r)
    def rest(q, keep):
        """What is left of a path of the map where it is not the lap itself, led on to the lap at the ends that were cut."""
        out = []
        for a, b in np.flatnonzero(np.diff(np.r_[0, keep.astype(int), 0])).reshape(-1, 2):
            if b - a > 4:
                r = q[a:b]; to_ = lambda end, back: path[cKDTree(path).query(end + (end - back) / max(.1, np.hypot(*(end - back))) * 7)[1]][None]
                out.append(np.vstack([to_(r[0], r[3]) if a else r[:0], r, to_(r[-1], r[-4]) if b < len(q) else r[:0]]))
        return out
    roads = {}
    for p, e in features(maps, 'roads.geojson'):
        k, how = p.get('class'), str(p.get('road_surface'))
        if k in WIDTH and inside(e) and (k != 'cycleway' or "'paved'" in how) and 'unpaved' not in how and ('gravel' not in how or "'paved'" in how):
            part = re.search(r"'paved', 'between': \[([\d.]+), ([\d.]+)\]", how)
            if k == 'cycleway' and part and len(e) > 1:  # sealed for a part of its length
                q = even(e); e = q[int(float(part[1]) * len(q)):int(float(part[2]) * len(q)) + 1]
                if len(e) < 2:
                    continue
            if k == 'cycleway' and (abs(e.mean(0) - [-1420, 490]) < 260).all():
                continue
            if k == 'cycleway' and seen and len(e) > 1:  # where this is the way itself, it is laid below as the survey saw it
                q = even(e); d, k_ = cKDTree(path).query(q); own_ = (d < 6.5) & np.any([(k_ >= a) & (k_ <= b_) for a, b_, w in seen.way if 'asphalt' in w['surface']], 0); cut = np.flatnonzero(np.diff(np.r_[0, own_.astype(int), 0])).reshape(-1, 2); keep_ = np.ones(len(q), bool)
                for a, b_ in cut:
                    if b_ - a > 14:
                        keep_[a + 2 * (a > 0):b_ - 2 * (b_ < len(q))] = False
                roads.setdefault((k, True), []).extend(rest(q, keep_)); continue
            q = even(e) if len(e) > 1 else e; mine = at(drawn, *q.T)
            if k in ('primary', 'cycleway') or not mine.any() or at(byhand, *q[mine].T).mean() < 15:  # the squares have this one already
                roads.setdefault((k, True), []).append(e)
            else:
                roads.setdefault((k, False), []).append(e)
    paved = [(path[int(s0):int(s1) + 1], w) for s0, s1, w in seen.way if 'asphalt' in w['surface'] and w['line']] if seen else []
    sealed = np.min([distance([q]) - w['width'] / 2 for q, w in paved] or [np.full((H, W), 99.)], 0)
    for k in ('cycleway', 'unknown', 'service', 'unclassified', 'residential', 'tertiary', 'secondary', 'primary'):
        d = np.minimum(np.where(drawn & (byhand < 8), 99, distance(roads.get((k, True), []), 14)), distance(roads.get((k, False), []), 14)) - WIDTH[k] / 2
        d = d if k == 'cycleway' else np.maximum(d, 1.7 - sealed)  # there is always a strip of verge between a road and the way
        lay(d, RED if k == 'cycleway' else ASPHALT if k in ('primary', 'secondary', 'service') else 12)
    for s0, s1, w in seen.way if seen else []:
        if 'asphalt' in w['surface'] and not any(a + 30 < (s0 + s1) / 2 < b for a, b in [(stops[2]['lap'] + 400, stops[2]['lap'] + 420)]):
            lay(distance([path[int(s0):int(s1) + 1]]) - w['width'] / 2, RED if 'red' in w['surface'] else 20)
    for q in ([(-1096, -645.3), (-1083.4, -650.1)], [(-1094, -632.4), (-1081.8, -637.4)]):  # where the hand-drawn drive joins the map's
        lay(distance([q]) - 3.6, ASPHALT)
    for n in ORDER:
        if n == 'home':
            continue
        for c, shape, *w in PLACES[n].get('pave', []) + ([q for q in PLACES['home'].get('pave', []) if q not in PLACES['door']['pave']] if n == 'door' else []):
            if w:
                lay(distance([shape]) - w[0] / 2, c)
            else:
                lay(distance([[*shape, shape[0]]]) * np.where(fill([shape]), -1, 1), c)
        for q in PLACES[n].get('islands', []):
            pave = np.maximum(pave, distance([[*q, q[0]]]) * np.where(fill([q]), 1, -1))
    timed('ground and paving')

    # ------------------------------------------------------------ buildings
    blocks, own = [], [(h, q) for n in ('door', 'centre') for h, q in PLACES[n].get('own', [])]
    import shapely
    from shapely.geometry import Polygon
    mine = shapely.union_all([Polygon(q) for _, q in own])
    for p, e in features(maps, 'footprints.geojson'):
        if len(e) < 4 or not inside(e, 0) or not Polygon(e).is_valid or Polygon(e).area < 24 or Polygon(e).intersects(mine):
            continue
        blocks.append((looks.top(*e.mean(0), Polygon(e).area, p.get('height')), e))
    solid = np.zeros((H, W), 'float32')
    for h, e in blocks + own:
        cv2.fillPoly(solid, [dots(e)], float(h), cv2.LINE_8, 4)

    # ------------------------------------------------------------ what covers the ground
    asks = lambda k: [q for C in PLACES.values() for q in C.get(k, [])]

    def sown(list_, m=None):
        m = np.zeros((H, W), 'float32') if m is None else m
        for v, ps, *w in list_:
            m = np.where(distance([ps]) < w[0] / 2 if w else fill([ps]), v, m)
        return soft(m, .7)
    parks = fill([e for p, e in features(maps, 'land_use.geojson') if p.get('class') in ('park', 'grass', 'pitch', 'playground') and inside(e)])
    reserve = fill([e for p, e in features(maps, 'land_use.geojson') if p.get('class') == 'nature_reserve' and inside(e)])
    reach = [near('long', 0), near('long', 1)]; uneven = noise(14, 4)
    wide_ = np.where(ditch < wet + .4, *reach) * np.clip(1 + uneven * .22, .5, 1.6)
    long = to(0, 1, (wide_ + .5 - wet) / np.maximum(1, wide_ + .5 - np.maximum(.1, wide_ - .5))) * to(-.7, -.2, wet) * (wide_ > .02) * to(150, 60, away(dmain < 30))
    long = long * to(.4, -.6, bed) * to(1.45, 2.1, dpath) * to(5, 2.5, soft(chm, 1)) * to(.1, .6, pave)
    shrub, cover = sown(asks('shrub')), sown(asks('cover')); long = long * (1 - .85 * to(.1, .5, shrub))
    drift = noise(15, 3.2)
    drift = to(-.3, .9, drift + to(34, 6, wet) * .8 - .5) * to(1.5, 2.3, dline) * to(12, 6, dline)
    cover = np.maximum(cover, near('creep') * drift * to(.2, .9, wet))
    # Gardens, parks and verges are mown. Inside the reserve only what is bright in the picture is.
    sure = to(14, 34, np.minimum(away(open_), away(pave < 0)))  # a square of the picture is 10 m wide: beside water and roads it cannot tell
    lawn = np.maximum(soft(lush, 3), np.where(reserve & ~parks, 0, np.where(parks, .88, 1.) * np.where(reserve, 1 - sure, 1)))
    # Beside the way the survey knows better than the picture: how much is mown, where grass is let grow, shrubs, and what lies right along the edge.
    if seen:
        g1, g2 = noise(21, 5), noise(22, 3); dirt = told(lambda w: 0. if any(k in w['verge'][0] for k in ('mown', 'grass', 'green')) and 'dirt' not in w['verge'][0] else 1.)
        verge = told(lambda w: w['verge'][1]); in_verge = to(.6, -.4, dmain - wide - verge); mown = told(lambda w: 1. if 'mown' in w['verge'][0] else 0)
        tall = patches(told('long'), g1 + .35 * g2) * (1 - in_verge * np.maximum(mown, dirt)); bushes = patches(told('shrubs'), g2 + .5 * noise(23, 9)) * (1 - in_verge)
        free = to(1.45, 2.1, dpath) * to(.1, .6, pave) * to(-.6, -.1, wet) * to(.4, -.6, bed)
        long = long + (np.maximum(long, tall * free * (1 - .8 * bushes)) - long) * said
        shrub = np.maximum(shrub, bushes * free * .8 * said * to(2.2, 3.4, dmain)); cover = np.maximum(cover, patches(.62 * told(lambda w: float(w['under'] == 'weeds')), g1) * free * said * .85)
        cut_ = patches(told('lawn'), noise(24, 7)) * (1 - told(lambda w: float(w['under'] in ('litter', 'weeds', 'shrubs', 'bare sand'))) * to(1, 4, soft(chm, 2)))
        lawn = lawn + (cut_ * (1 - in_verge) + in_verge * np.maximum(cut_ * (1 - .6 * dirt), mown) - lawn) * said
    lawn = lawn * (1 - long) * (1 - .7 * to(.3, .7, shrub)) * to(.6, -.6, bed) * np.maximum(to(3.4, 1.4, soft(chm, 1.5)), said * told(lambda w: float(w['under'] == 'mown grass')) * .75) * to(.2, 1, wet) * to(1.2, 1.7, dpath)
    lawn = soft(lawn, 1)

    # ------------------------------------------------------------ the six old places, laid in
    out = dict(ground=ground, wet=wet, bed=bed, lawn=lawn, long=long, shrub=shrub, cover=cover); pool = np.zeros((H, W), 'float32')
    left = np.ones((H, W), 'float32'); whole = np.zeros((H, W), 'uint8'); summed = {k: np.zeros((H, W), 'float32') for k in (*out, 'pool')}
    every, ragged = [path, *sides], noise(16, 14)
    for n in ORDER:
        o = OLD[n]; cx, cz = o['centre']; i0, j0 = cx - 260 - X0, cz - 260 - Z0; w = np.s_[j0:j0 + 520, i0:i0 + 520]
        own_ = np.vstack([np.array(o['path']) + o['centre']] + ([np.array(o['side']['path']) + o['centre']] if 'side' in o else []))
        strange = np.vstack([e[cKDTree(own_).query(e)[0] > 3] for e in every])  # what runs here that it knew nothing of
        x, z = gx[w], gz[w]; far_ = cKDTree(strange).query(np.c_[x[::4, ::4].ravel(), z[::4, ::4].ravel()], distance_upper_bound=99)[0]
        far_ = cv2.resize(f32(np.minimum(far_, 99).reshape(130, 130)), (520, 520))
        k = to(9, 58, far_) * to(8, 58, 260 - np.maximum(abs(x - cx), abs(z - cz)) + ragged[w] * 11) * to(1, 7, 260 - np.maximum(abs(x - cx), abs(z - cz))) * left[w]
        left[w] = left[w] - k; whole[w] = np.where(k > .5, ORDER.index(n) + 1, whole[w])
        M = {q: png(o['maps'][q]).astype('float32') for q in o['maps']}; lo, hi = o['range']
        y = (M['ground'][..., 0] * 256 + M['ground'][..., 1]) / 65535 * (hi - lo) + lo
        if n != 'door':  # these were baked flat, but away from the lake the land climbs. Along their own paths they stay as they were.
            mid = np.vstack([(np.array(o['path']) + o['centre'])[int(max(0, o['start'] - 25)):int(o['end']) + 25]] + ([np.array(o['side']['path']) + o['centre']] if 'side' in o else []))
            f = 1 if n == 'home' else to(15, 120, cv2.resize(f32(cKDTree(mid).query(np.c_[x[::4, ::4].ravel(), z[::4, ::4].ravel()])[0].reshape(130, 130)), (520, 520)))
            y = y + hills[w] * to(0, 3, wet[w]) * to(-1, 1, M['place'][..., 2] / 10 - 12.75) * f
        got = dict(ground=y, wet=M['place'][..., 2] / 10 - 12.75, bed=M['kind'][..., 1] / 8 - 16, lawn=M['kind'][..., 0] / 255, long=M['sown'][..., 0] / 255,
                   shrub=M['sown'][..., 1] / 255, cover=M['sown'][..., 2] / 255, pool=M['pools'] / 255 if 'pools' in M else 0)
        if n == 'home':  # it had bare ground where nobody looked: the streets behind are as green as they are
            f = to(70, 34, f32(cv2.resize(f32(np.minimum(cKDTree(own_).query(np.c_[x[::4, ::4].ravel(), z[::4, ::4].ravel()])[0], 200).reshape(130, 130)), (520, 520)))); got['lawn'] = got['lawn'] * f + lawn[w] * (1 - f)
        for q, a in got.items():
            summed[q][w] += a * k
    out['pool'] = pool
    for q in summed:
        out[q] = f32(np.clip(out[q], -12.8, 12.8) if q == 'wet' else np.clip(out[q], -16, 15.9) if q == 'bed' else out[q]) * left + summed[q]
    # The other footpaths of the map, for whoever goes their own way: pavements along the streets, tracks in the reserve. They fade out where an old place
    # begins, for it knows better, and where there is water or reed. One that keeps close to the lap for a while is the lap itself, and is there already.
    laid, green, walks, tracks = cKDTree(np.vstack(every)), reserve | parks, [], []
    for p, e in features(maps, 'roads.geojson'):
        k, how = p.get('class'), str(p.get('road_surface'))
        if k in ('footway', 'path', 'track') and len(e) > 1 and p.get('subclass') != 'crosswalk' and inside(e, 0):
            q = even(e); same = laid.query(q)[0] < 7; keep_ = np.ones(len(q), bool)
            for a, b_ in np.flatnonzero(np.diff(np.r_[0, same.astype(int), 0])).reshape(-1, 2):
                keep_[a:b_] = b_ - a < 17
            hard = "'paved'" in how or p.get('subclass') == 'sidewalk' or k == 'footway' and 'paved' not in how and at(green, *q.T).mean() < .5
            (walks if hard else tracks).extend(rest(q, keep_))
    gone = (1 - left) * 4 + to(1.4, .4, out['wet']) * 5 + to(-.4, .3, out['bed']) * 5; walk, track = distance(walks) + gone, distance(tracks) + .4 + gone
    lay(np.where((pave < .3) | (solid > 0), 99, walk - .8), CONCRETE); dpath = np.minimum(dpath, track); tracks = np.minimum(walk, track)
    for q in ('long', 'shrub', 'cover'):
        out[q] = out[q] * to(.6, 1.9, tracks)
    # Sand does not run on beside a sealed path. Roads are flat, with a kerb where the street has one.
    flat = to(1.2, -.4, pave) * left
    out['ground'] = out['ground'] * (1 - flat) + soft(base, 4) * flat
    smoothed = soft(out['ground'], .7)
    out['ground'] = out['ground'] * (1 - left) + smoothed * left
    dpath = np.where((pave > -.8) & (pave < 2.4), np.maximum(dpath, 1.9), dpath)
    timed('the old places')
    top = soft(np.minimum(chm, 17), 1.2) * (to(1.2, 2.6, dline) * .35 + .65)
    np.savez(CACHE / 'world-land.npz', path=path, stops=json.dumps(stops), rows=json.dumps(rows), dline=dline, dmain=dmain, dpath=f32(dpath), tracks=f32(tracks), chm=f32(chm), top=top, pave=f32(pave), cloth=cloth, solid=solid, left=left, whole=whole, ditch=f32(ditch),
             reserve=reserve, parks=parks, swamp=swamp, wild=wild, lush=lush, **{k: f32(v) for k, v in out.items()})
    timed('kept')
    on = dmain < 1
    print('on the line: wet from', out['wet'][on & ~under].min().round(2), 'ground from', out['ground'][on & ~under].min().round(2), 'to', out['ground'][on].max().round(2), 'reeds', (bed[on] > 0).sum())


# ---------------------------------------------------------------- light
def march(g0, scene, y0, v, steps, dt, at=None, cell=1.):
    """How much light comes from one direction, through leaves and past walls and hills: as in bake.py. For the whole picture, or only for the cells `at`."""
    ground, top, solid = scene; tr, hit = np.zeros_like(g0), np.zeros(g0.shape, bool); h, w = ground.shape

    def see(a, x, z, how=cv2.INTER_LINEAR, edge=cv2.BORDER_CONSTANT):
        if at is not None:
            return cv2.remap(a, at[0] + f32(x), at[1] + f32(z), how, borderMode=edge)
        return cv2.warpAffine(a, np.float32([[1, 0, x], [0, 1, z]]), (w, h), flags=how | cv2.WARP_INVERSE_MAP, borderMode=edge)
    for k in range(steps):
        s = (k + .5) * dt; x, z = v[0] * s / cell, v[2] * s / cell
        y = see(ground, x, z, edge=cv2.BORDER_REPLICATE); np.subtract(g0, y, y); y += y0 + v[1] * s
        t = see(top, x, z); rel = y / np.maximum(t, .5)
        crown = np.clip((rel - .4) / .2, 0, 1) * np.clip((1.02 - rel) / .12, 0, 1)
        tr += np.where(t > 2.5, .008 + .15 * crown, 0) * f32(dt)
        hit |= (see(solid, round(x), round(z), cv2.INTER_NEAREST) > y) | (y < -.05)
    return np.exp(-tr) * ~hit


SCENE = []


def ray(job):
    """One direction of light, for each metre beside the trail and for every second metre elsewhere."""
    _, y, v, steps, dt, _ = job; scene, half, g0, spots = SCENE
    return march(g0, scene, y, v, steps, dt, spots), march(half[0], half, y, v, steps, dt, None, 2.)


def light():
    """Sunlight at three heights, and how much of the sky shows, for everything at once."""
    D = np.load(CACHE / 'world-land.npz'); az, alt = (math.radians(v) for v in SHADOWS); ground, top, solid = D['ground'], D['top'], D['solid']
    # Only what lies round the places where somebody can be, and in full only what lies beside the trail.
    ok = around(D)[1]; j, i = np.nonzero(ok); box = np.s_[max(0, j.min() - 8) // 2 * 2:(j.max() + 9) // 2 * 2, max(0, i.min() - 8) // 2 * 2:min(W - 1, i.max() + 190) // 2 * 2]; full = ground.shape
    scene = [a[box].copy() for a in (ground, top, solid)]; h, w = scene[0].shape
    half = [cv2.resize(a, (w // 2, h // 2), interpolation=cv2.INTER_AREA if n < 2 else cv2.INTER_NEAREST) for n, a in enumerate(scene)]
    beside = D['dmain'][box] < 50; j, i = np.nonzero(beside); n = -(-len(j) // 1000) * 1000; j, i = (f32(np.resize(a, n)).reshape(1000, -1) for a in (j, i))
    g0 = scene[0][j.astype(int), i.astype(int)]; SCENE[:] = scene, half, g0, (i, j)  # the workers are copies of this process, so they have it already
    print(f'{n / 1e6:.2f} M cells beside the trail, {h * w / 4e6:.2f} M others')
    V = [math.sin(az) * math.cos(alt), math.sin(alt), -math.cos(az) * math.cos(alt)]
    jobs = [('sun', y, V, 90, 2., 1.) for y in (.8, 4., 8.)]
    for e, m in ((18, 6), (40, 6), (68, 4)):
        for q in np.arange(m) * 360 / m + e:
            v = [math.cos(math.radians(q)) * math.cos(math.radians(e)), math.sin(math.radians(e)), math.sin(math.radians(q)) * math.cos(math.radians(e))]
            jobs.append(('sky', .4, v, int(17 / v[1] / 1.4) + 1, 1.4, v[1] * math.cos(math.radians(e)) * (1 if e < 60 else 1.2)))
    out, sky, weight = {}, 0, 0; cv2.setNumThreads(1)

    def join(a, b):
        b = cv2.resize(b, (w, h), interpolation=cv2.INTER_LINEAR); t = to(48, 40, D['dmain'][box]); f = b.copy(); f[j.astype(int), i.astype(int)] = a
        return b + (f - b) * t
    with Pool(4) as pool:
        for k, (job, (a, b)) in enumerate(zip(jobs, pool.imap(ray, jobs))):
            if job[0] == 'sun':
                out[f'sun{k}'] = soft(join(a, b), .6)
            else:
                sky = sky + join(a, b) * job[5]; weight += job[5]
    j, i = nearest_free(scene[2])
    out['sky'] = (sky / weight)[j, i]  # the outside of a wall sees what the ground in front of it sees
    whole_ = {k: np.ones(full, 'float32') for k in out}
    for k in out:
        whole_[k][box] = out[k]
    timed('sun and sky'); np.savez(CACHE / 'world-light.npz', **whole_)


def nearest_free(solid):
    """For each cell the nearest one without a building."""
    from scipy import ndimage as nd
    return nd.distance_transform_edt(solid > 0, return_distances=False, return_indices=True)


# ---------------------------------------------------------------- trees
def trees(refs):
    """Every tree of the lake: x, z, height, kind. The old places keep theirs, and the rest stand where the tree survey saw leaves."""
    D = {k: v for k, v in np.load(CACHE / 'world-land.npz').items() if k in ('path', 'rows', 'stops', 'dline', 'dmain', 'chm', 'top', 'pave', 'solid', 'whole', 'wet', 'bed', 'wild', 'left', 'reserve', 'lawn', 'swamp', 'tracks')}
    path, rows, whole, chm, dline, wet, bed = D['path'], json.loads(str(D['rows'])), D['whole'], D['chm'], D['dline'], D['wet'], D['bed']
    rng = np.random.default_rng(1410); seen, out = {}, []

    def free(x, z, r):
        c, d = int(x // 4), int(z // 4)
        return not any((q[0] - x) ** 2 + (q[1] - z) ** 2 < max(r, q[2] * .8) ** 2 for i in range(c - 2, c + 3) for j in range(d - 2, d + 3) for q in seen.get((i, j), ()))

    def add(x, z, h, kind, r):
        out.append((x, z, h, kind)); seen.setdefault((int(x // 4), int(z // 4)), []).append((x, z, r))
    sides = [np.array(OLD[n]['side']['path']) + OLD[n]['centre'] for n in ORDER if 'side' in OLD[n]]
    decks = [(np.array([[16.5, 3.9], [-6.5, 3.9]]), 1.35)] + [(np.array(d['points']) + OLD[n]['centre'], d['width'] / 2) for n in ORDER for d in OLD[n].get('decks', [])]
    lines = [(cKDTree(path), 1.97)] + [(cKDTree(even(s)), 1.92) for s in sides] + [(cKDTree(even(p) if len(p) > 1 else p), w + .45) for p, w in decks]

    def clear(x, z):
        """Moves a trunk off the way, or gives it up if there is no room."""
        for _ in range(4):
            moved = False
            for tree, r in lines:
                d, k = tree.query((x, z))
                if d < r:
                    q = tree.data[k]; f = (r + .03) / max(d, .05); x, z = q[0] + (x - q[0]) * f, q[1] + (z - q[1]) * f; moved = True
            if not moved:
                return x, z
        return None
    lost = 0
    for n in ORDER:
        o = OLD[n]; t = np.frombuffer(base64.b64decode(o['trees']), '<i2').reshape(-1, 4) / [50, 50, 100, 1]
        for x, z, h, k in t:
            x, z = x + o['centre'][0], z + o['centre'][1]
            if at(whole, x, z) != ORDER.index(n) + 1:
                continue
            q = clear(x, z) if at(dline, x, z) < 4 or n in ('centre', 'woods') else (x, z)
            if q is None or at(D['solid'], *q) > 0 or at(D['pave'], *q) < .1 or not free(*q, .8):
                lost += 1; continue
            add(*q, h, int(k), 2.3)
    kept = len(out); seen_ = Survey(path) if survey else None
    for t in seen_.things() if seen_ else []:  # the single trees that people know
        if t['kind'] == 'tree' and not t.get('dead') and whole_at(whole, t['at']) == 0:
            tall = re.findall(r'([\d.]+) m\b', t['note']); h = min(17, max(float(v) for v in tall)) if tall else 7
            kind = 1 if 'gum' in t['note'] else 0 if 'paperbark' in t['note'] else 3 if h > 6 else 2; q = clear(*t['at'])
            if q and at(D['solid'], *q) == 0:
                add(*q, h, kind, 5.)
    lapof = cKDTree(path[::4]); wood = cv2.blur(f32(chm > 2.5), (25, 25)); area = D['have'] if 'have' in D else around(D)[1]
    # How thick the trunks stand: as in the old places near the path, thinner where nobody looks closely, and one to a crown in the streets.
    ok = area & (D['top'] > 2.4) & (dline > 1.95) & (D['tracks'] > 1.6) & (D['solid'] == 0) & (D['pave'] > .5) & (whole == 0) & ((wet > .15) | (chm > 3.5) & ((wet > -.6) | D['swamp']))
    j, i = np.nonzero(ok); pick = rng.random(len(j)) < .8; j, i = j[pick], i[pick]; order = rng.permutation(len(j)); j, i = j[order], i[order]
    x, z = X0 + i + rng.random(len(i)), Z0 + j + rng.random(len(j)); odds = rng.random((len(i), 4)); away_, near = lapof.query(np.c_[x, z]); s = near * 4
    gum, paper, domes = along(rows, 'mix', s, 1), along(rows, 'mix', s, 0), along(rows, 'domes', s); ap = [along(rows, 'apart', s, k) for k in range(3)]
    if seen_:  # beside the way the survey says what they are, and how far off the first of them stand
        k = cKDTree(path).query(np.c_[x, z])[1]; go = np.gradient(path, axis=0); right = ((z - path[k, 1]) * go[k, 0] - (x - path[k, 0]) * go[k, 1] > 0).astype(int); A = np.zeros((5, 2, len(path)))
        for s0, s1, side, w in seen_.sides:
            c = np.s_[:, int(side > 0), int(s0):int(s1) + 1]; t = w['trees']; kinds = t['kinds']; A[c] = np.array([1, kinds.get('gum', 0), kinds.get('paperbark', 0), t['from_'] or 0, t['density'] == 'none'])[:, None]
        A = np.array([[np.convolve(np.pad(q, 6, mode='edge'), np.ones(13) / 13, 'valid') for q in a] for a in A]); have_, g_, p_, from_, none_ = A[:, right, k]; f = have_ * smooth(75, 45, dline[j, i])
        gum, paper, domes = gum + (g_ - gum) * f, paper + (p_ - paper) * f, np.where(f > .5, 70, domes); ban = (f > .5) & ((dline[j, i] < from_ - .4) | (none_ > .5) & (dline[j, i] < 14))
    else:
        ban = np.zeros(len(j), bool)
    p, h = dline[j, i], chm[j, i]; inside = D['reserve'][j, i]; W_, B_, L_ = wet[j, i], bed[j, i], wood[j, i]
    # The survey blurs crowns together. The highest leaf near by is about where the trunk is, so those come first in thin stands.
    peak = chm >= cv2.dilate(chm, np.ones((5, 5), 'uint8')) - .15
    first = np.argsort(~peak[j, i], kind='stable')
    r = np.where(p < 14, ap[0], np.where(p < 36, ap[1], np.where(p < 80, ap[2], np.where(inside, np.maximum(ap[2], 5.6), 7.2)))) * np.where(away_ > 260, 1.35, 1)
    for q in first:
        if ban[q] or p[q] < 2.6 and odds[q, 0] < .55 or not free(x[q], z[q], r[q]):
            continue
        g, o1, o2 = gum[q], odds[q, 1], odds[q, 2]
        if not inside[q] and away_[q] > 60:  # street trees and gardens: gums, and round trees of every sort
            g = .45
        if inside[q] and W_[q] < 11 and p[q] > 40:  # paperbarks stand nearest to the water
            g, o2 = g * .35, o2 * .5
        k = 1 if o1 < g * (2.2 if h[q] > 11 else 1 if h[q] > 7 else .3) else 0 if o2 < paper[q] / max(.01, 1 - g) else 2
        if (B_[q] > 0 or W_[q] < .6) and L_[q] > .5:
            k = 0
        if k == 0 and (L_[q] < .3 or p[q] > domes[q] or not inside[q] and away_[q] > 60):
            k = 2
        if k == 2 and h[q] > 5.5 and o2 > .62:
            k = 3
        y = min(17 if away_[q] < 260 else 22, max(2.6, h[q] * (.82 + .26 * odds[q, 3])))
        if k > 1 and y * .48 + 1.2 > p[q]:
            if y < 4.2:
                continue
            k = 1
        spot = clear(x[q], z[q]) if p[q] < 4 else (x[q], z[q])
        if spot:
            add(*spot, y, k, r[q])
    out = np.array(out); np.save(CACHE / 'world-trees.npy', out)
    timed(f'{len(out)} trees, {kept} of them from the old places, which lost {lost}; kinds {np.bincount(out[:, 3].astype(int))}')


def whole_at(whole, q):
    return at(whole, *q)


def around(D):
    """Where somebody can be, and what they can see from there up close: the trail, the reserve and the parks beside it, and 260 m round them."""
    walk = (D['dmain'] < 30) | D['reserve']
    d = cv2.resize(f32(walk), None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA) > .3
    d = away(d) * 4 < 262
    m = cv2.resize(d.astype('uint8'), (W, H), interpolation=cv2.INTER_NEAREST).astype(bool)
    have = m[:-1, :-1].reshape(Q.ROWS, T, Q.COLS, T).any((1, 3))
    return have, np.pad(have.repeat(T, 0).repeat(T, 1), ((0, 1), (0, 1)), mode='edge')


# ---------------------------------------------------------------- signs, and everything written down
def signs(D, stops, trees, things):
    """Where the 32 wooden name signs stand: about every 250 m, on a verge with room, where the old ones stood if that fits."""
    path, dline, wet, pave, solid = D['path'], D['dline'], D['wet'], D['pave'], D['solid']; go = np.gradient(path, axis=0); go /= np.hypot(*go.T)[:, None]
    trunks = cKDTree(trees[:, :2]); old = {}
    lap_ = {s['id']: s for s in stops}
    for n in ORDER:
        for g in OLD[n]['signs']:
            old[int(g['s'] + lap_[n]['lap']), g['side']] = 1
    fence = [cKDTree(even(np.array(t['path'], float))) for t in things if len(t.get('path') or []) > 1 and any(w in t['kind'] for w in ('fence', 'wall', 'rail', 'hedge', 'bollard', 'pole'))]
    posts = [t['at'] for t in things if t.get('at')]; posts = cKDTree(np.array(posts, float)) if posts else None
    first, last = 128, lap_['home']['lap'] + 532; want = np.linspace(first, last, 32); out = []; tree8 = cKDTree(path)

    def room(s, side):
        """How good a spot is: 0 is no good at all."""
        q = path[s]; n = np.array([-go[s][1], go[s][0]]) * side; score = 1.
        for d in np.arange(1.4, 3.3, .3):
            for a in (-1.2, 0, 1.2):
                p = q + n * d + go[s] * a
                if at(wet, *p) < .7 or at(pave, *p) < .15 or at(solid, *p) > 0 or at(dline, *p) < 1.15:
                    return 0
        p = q + n * 2.35
        if tree8.query(p)[0] < 1.9 or trunks.query(p)[0] < 1.3 or any(f.query(p)[0] < 1.1 for f in fence) or posts is not None and posts.query(p)[0] < 2:
            return 0
        score += .5 * (trunks.query(q + n * 2.35 - go[s] * 6)[0] > 2.5) + .3 * min(1, at(wet, *(q + n * 3.5)) / 3)  # seen from some way off
        a, b = go[max(0, s - 14)], go[min(len(path) - 1, s + 2)]; return score - abs(a[0] * b[1] - a[1] * b[0])  # not round a corner
    for k, t in enumerate(want):
        best = (-1e9, None)
        for s in range(int(max(first if not k else out[-1]['s'] + 150, t - 70)), int(min(t + 70, last + 12)) + 1):
            for side in (1, -1):
                r = room(s, side)
                if r:
                    v = r * .6 - abs(s - t) / 45 + 1.4 * ((s, side) in old)
                    if v > best[0]:
                        best = (v, dict(s=int(s), side=side))
        if best[1] is None:
            print('no room for a sign near', t); best = (0, dict(s=int(t), side=1))
        g = best[1]; g['stop'] = [x['id'] for x in stops if x['lap'] <= g['s']][-1]; out.append(g)
    gaps = np.diff([g['s'] for g in out]); print('signs', [(g['s'], g['side']) for g in out], 'gaps', gaps.min(), 'to', gaps.max(), sum((g['s'], g['side']) in old for g in out), 'old spots')
    return out


def write(refs):
    D = dict(np.load(CACHE / 'world-land.npz')); L = np.load(CACHE / 'world-light.npz'); trees = np.load(CACHE / 'world-trees.npy')
    path, stops, rows = D['path'], json.loads(str(D['stops'])), json.loads(str(D['rows'])); total = len(path) - 1
    have, area = around(D); need = cv2.dilate(area.astype('uint8'), np.ones((3, 3), 'uint8')).astype(bool)
    close = D['dmain'] < 45; walk = away((D['dmain'] < 30) | D['reserve']) < 40
    byte = lambda a, step=1: np.clip(np.rint(np.asarray(a) / step) * step, 0, 255).astype('uint8')

    def by(a, *steps, calm=0.):
        """Finer steps near the trail than where people may only wander, and coarser still past the last lawn, where nobody can stand."""
        b = soft(a, calm) if calm else a
        return np.where(close, byte(a, steps[0]), np.where(walk, byte(b, steps[1]), byte(b, steps[2])))
    P = dict(dist=byte(D['dpath'] * 20), crown=by(D['chm'] * 10, 4, 8, 15, calm=.9), wet=byte(D['wet'] * 10 + 127.5), pool=by(D['pool'] * 255, 5, 15, 15), sky=by(L['sky'] * 255, 5, 10, 15, calm=1.2),
             lawn=by(D['lawn'] * 255, 5, 15, 17, calm=1.), bed=byte(D['bed'] * 8 + 128), pave=byte(np.minimum(D['pave'], 3.9) * 32 + 128, 2), cloth=D['cloth'],
             long=by(D['long'] * 255, 5, 15, 17, calm=1.), shrub=by(D['shrub'] * 255, 5, 15, 17), sprout=by(D['cover'] * 255, 5, 15, 17, calm=1.))
    for n in range(3):
        P[f'sun{n}'] = by(L[f'sun{n}'] * 255, 7.5, 15, 25.5, calm=1.5)
    P['cloth'] = np.where(D['pave'] < 3.9, P['cloth'], 0)
    y = D['ground']; y = np.where(close | walk, np.rint(y / .004) * .004, np.rint(soft(y, 1.5) / .01) * .01)
    y = np.where((D['wet'] < -4) & (y < -.5), -.75, y); P['high'], P['low'] = Q.split(y)
    for k in P:
        P[k] = np.where(need, P[k], 0).astype('uint8')
    P['have'] = have
    from collections import Counter
    import zlib
    sizes = Counter()
    for k in Q.PLANES:
        sizes[k] = len(zlib.compress(Q.smaller(P[k]).tobytes(), 6)) // 1000
    print('KB by plane', dict(sizes), 'tiles', have.sum()); timed('planes')
    out = DATA / 'world.new'; Q.write(out, P)

    # ------------------------------------------------------------ the list of everything
    ground = D['ground']; tile = lambda t: (((t[:, 1] - Z0) // T) * Q.COLS + (t[:, 0] - X0) // T).astype(int)
    trees = np.c_[np.rint(trees[:, :2] * 16) / 16, trees[:, 2:]]; trees = trees[(trees[:, 0] < X0 + W - 2) & (trees[:, 1] < Z0 + H - 2)]; trees = trees[have[((trees[:, 1] - Z0) // T).astype(int), ((trees[:, 0] - X0) // T).astype(int)]]
    trees = trees[np.lexsort((trees[:, 0], tile(trees)))]
    foot = cv2.remap(f32(ground), f32(trees[:, 0] - X0 - .5)[None], f32(trees[:, 1] - Z0 - .5)[None], cv2.INTER_LINEAR)[0]
    packed = np.rint(np.c_[trees[:, 0] * 16, trees[:, 1] * 16, foot * 100, trees[:, 2] * 100, trees[:, 3]])
    marks = np.unique(np.r_[np.arange(0, total + 1, 50), total]); nature = []
    for s in marks:
        r = dict(s=int(s))
        for k in ('straw', 'mist', 'haze', 'bare', 'turf', 'gold', 'green', 'rough', 'puddles', 'limbs', 'edge', 'wide'):
            r[k] = round(float(along(rows, k, s)), 5 if k == 'haze' else 3)
        r['mix'] = [round(float(along(rows, 'mix', s, j)), 3) for j in (0, 1)]; nature.append(r)
    things = made(path)
    sides, decks, birds = [], [], []
    for st in stops:
        o = OLD[st['id']]; c = np.array(o['centre'])
        decks += [{**e, 'points': (np.array(e['points']) + c).round(2).tolist()} for e in o.get('decks', [])]
        if o.get('side'):
            sides.append({**o['side'], 'stop': st['id'], 'path': (np.array(o['side']['path']) + c).round(2).tolist()})
        birds += [[b[0], b[1] + st['lap'], *b[2:]] for b in o.get('birds', [])]
    wild = D['wild'] & (D['bed'] > 0); low = cv2.blur(f32(ground), (8, 8))[4::8, 4::8][:H // 8, :W // 8]
    kind = np.where(D['wet'] < 0, 1, np.where(D['bed'] > 0, 2, 0))[4::8, 4::8][:H // 8, :W // 8]
    lap_ = {'x0': X0, 'z0': Z0, 'path': Q.pack(np.rint(path * 16).T, 'int16'), 'stops': stops, 'signs': signs(D, stops, trees, things), 'sides': sides, 'decks': decks, 'bridge': OLD['woods']['bridge'], 'birds': birds,
            'props': OLD['door']['props'], 'nature': nature, 'things': things, 'trees': Q.pack(packed.T, 'int16'), 'coarse': Q.pack(np.rint(low * 20) * 5, 'int16'), 'kinds': Q.pack(kind, 'uint8'), 'coarseSize': list(low.shape[::-1]), 'have': Q.pack(have, 'uint8')}
    text = json.dumps(lap_, separators=(',', ':')); (DATA / 'lap.new').write_text(text)
    print(total, 'm,', len(trees), 'trees, lap.json', len(text) // 1000, 'KB', {k: len(json.dumps(v)) // 1000 for k, v in lap_.items() if len(json.dumps(v)) > 4000}); timed('written')
    check(D, L, trees, stops, path, lap_, have)


def made(path):
    """The real things beside the way that the survey found. Its living trees are in the list of trees."""
    return [t for t in Survey(path).things() if t['kind'] != 'tree' or t.get('dead')] if survey else []


def check(D, L, trees, stops, path, lap_, have):
    """What must be true everywhere, or the bake is no good."""
    bad = [k for k in ('ground', 'wet', 'bed', 'lawn', 'long', 'shrub', 'cover', 'pool', 'dpath', 'pave') if not np.isfinite(D[k]).all()] + [k for k in L if not np.isfinite(L[k]).all()]
    x, z = path.T; on = at(D['dpath'], x, z); y = at(D['ground'], x, z); sides = [np.array(s['path']) for s in lap_['sides']]
    d = cKDTree(path).query(trees[:, :2])[0]; near_ = np.vstack(sides); e = cKDTree(near_).query(trees[:, :2])[0]
    step = np.abs(np.diff(y)); jump = np.maximum(np.abs(np.diff(D['ground'], axis=0))[:, :-1], np.abs(np.diff(D['ground'], axis=1))[:-1]); dry = (D['wet'][:-1, :-1] > .5) & cv2.dilate(have.repeat(T, 0).repeat(T, 1).astype('uint8'), np.ones((3, 3), 'uint8')).astype(bool)
    print('not a number:', bad, '| on the trail: distance up to', on.max().round(2), 'where', np.argwhere(on > 1.0).ravel()[:12], '| lowest', y.min().round(2), 'at', int(y.argmin()), '| wettest', at(D['wet'], x, z).min().round(2), 'at', int(at(D['wet'], x, z).argmin()),
          '| steepest', step.max().round(2), 'at', int(step.argmax()), '| trees from the trail', d.min().round(2), 'from detours', e.min().round(2), '| ground jumps over .4 m in', int((jump[dry] > .4).sum() if dry.shape == jump.shape else -1), 'cells')


if __name__ == '__main__':
    refs, gpx = Path(sys.argv[1]), Path(sys.argv[2])
    todo = sys.argv[3:] or ['land', 'light', 'trees', 'write']
    for name in todo:
        dict(land=lambda: land(refs, gpx), light=lambda: light(), trees=lambda: trees(refs), write=lambda: write(refs))[name]()
