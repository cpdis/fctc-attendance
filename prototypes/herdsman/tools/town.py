"""Bake the real buildings round the lake into data/town.json: every one whose middle is within 450 m of the trail, with its outline, height,
roof and walls, and with fences, gardens, parked cars and what stands along the streets. Past 450 m tools/beyond.py draws them.

Outlines are Overture's (OpenStreetMap and Microsoft). How they look comes from looks.py, and where that is silent, from the satellite
picture of 12 October 2026. Everything stands on the ground of data/lap.json and data/world, so bake this again when those change.
Usage: python3 tools/town.py <references dir>
"""
import base64, json, math, os, pickle, sys, time, zlib
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from shapely import affinity, wkb
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.strtree import STRtree
import looks
from lake import DATA, KX, KZ, LAT, LON, features, heights, local, whole
import tiles

CACHE, REACH, WIDE, BLOCK = DATA / 'cache', 450, 3200, 160
SUNS = .5, 1.5, 3., 6.5  # heights of the sun, in degrees, at which each building knows how far down its walls the light comes: see `rise` in src/town.js
RELEASE = 'overturemaps-us-west-2/release/2026-12-16.0/'
# Where the runner is on each stretch, as metres along the Cup track, which sets the clock, and the middle of its square.
RUNS = dict(door=((28, 270), (-950, -575)), drain=((1000, 1236), (-1010, 240)), hill=((1592, 1935), (-1420, 490)),
            centre=((3470, 3706), (-600, 1600)), woods=((5970, 6470), (0, 0)), home=((7235, 7730), (-790, -530)))
RUNS_MIDS = [c for _, c in RUNS.values()]
UP = dict(hill=[(-1384, 389.5, 12.5)])  # places you look from that are higher than the path


def stands(name, step=20):
    """Everywhere you can stand on a stretch: the whole path as it is drawn, any side path, and the high places."""
    f = DATA / f'{name}.json'
    d = json.loads(f.read_text())
    (cx, cz), a, b = d.get('centre') or (0, 0), int(d['start']), int(d['end'])
    path = d['path'][a:b + 1]
    way = [path[i] for i in range(0, len(path), step)] + [path[-1]] + (d['side']['path'][::step] + d['side']['path'][-1:] if d.get('side') else [])
    return [(p[0] + cx, p[1] + cz, 2.5) for p in way] + UP.get(name, [])


def overture(kind, file):
    """Everything of one kind within 9 km, kept in a file because the source is remote."""
    f = CACHE / file
    if not f.exists():
        import pyarrow.compute as pc, pyarrow.fs as fs, pyarrow.parquet as pq
        s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY') or None)
        west, south, east, north, out = 115.735, -31.985, 115.90, -31.84, []
        for q in s3.get_file_info(fs.FileSelector(RELEASE + kind)):
            p = pq.ParquetFile(s3.open_input_file(q.path)); m = p.metadata
            at = {m.row_group(0).column(i).path_in_schema: i for i in range(m.num_columns)}
            edge = lambda g, k: m.row_group(g).column(at['bbox.' + k]).statistics
            hit = [g for g in range(m.num_row_groups) if edge(g, 'xmin').min < east and edge(g, 'xmax').max > west and edge(g, 'ymin').min < north and edge(g, 'ymax').max > south]
            if hit:
                t = p.read_row_groups(hit); b = t['bbox'].combine_chunks()
                out += t.filter(pc.and_(pc.and_(pc.greater(b.field('xmin'), west), pc.less(b.field('xmax'), east)), pc.and_(pc.greater(b.field('ymin'), south), pc.less(b.field('ymax'), north)))).to_pylist()
        CACHE.mkdir(exist_ok=True); pickle.dump(out, open(f, 'wb'))
    return pickle.load(open(f, 'rb'))


# ---------------------------------------------------------------- the lie of the land
class Ground:
    """Height of the ground above the lake, as src/place.js gives it: from the tiles where there are any, else from the coarse map. The inverse of tiles.py."""

    def __init__(self, lap):
        un = lambda b, kind: np.frombuffer(zlib.decompress(base64.b64decode(b)), kind)
        w, h = lap['coarseSize']; self.coarse = un(lap['coarse'], '<i2').reshape(h, w) / 100.
        self.have = un(lap['have'], 'u1').reshape(tiles.ROWS, tiles.COLS)
        files = sorted((DATA / 'world').glob('r_*.json')); W, n = tiles.R + 1, len(files)
        planes = [tiles.PLANES.index(k) for k in ('high', 'low', 'pave')]
        a = np.zeros((n * 3, W, W), int)
        for k, f in enumerate(files):
            raw = np.frombuffer(zlib.decompress(base64.b64decode(json.loads(f.read_text())[1])), 'u1').reshape(-1, W, W); a[k::n] = raw[planes]
        # Each cell was written less what its neighbours lead you to expect. Cells on one slant do not need each other, so they go together.
        p = np.zeros((n * 3, W + 1, W + 1), int)
        for d in range(2 * W - 1):
            j = np.arange(max(0, d - W + 1), min(W, d + 1)); i = d - j; l, u, c = p[:, j + 1, i], p[:, j, i + 1], p[:, j, i]
            p[:, j + 1, i + 1] = (a[:, j, i] + np.clip(l + u - c, np.minimum(l, u), np.maximum(l, u))) & 255
        y = (p[:n, 1:, 1:] * 256 + p[n:n * 2, 1:, 1:]) * tiles.FINE + tiles.DEEP
        self.fine = np.zeros((tiles.ROWS * tiles.T + 1, tiles.COLS * tiles.T + 1))
        self.pave = np.full(self.fine.shape, 4.)
        for k, f in enumerate(files):
            i, j = map(int, f.stem.split('_')[1:]); self.pave[j * tiles.R:(j + 1) * tiles.R + 1, i * tiles.R:(i + 1) * tiles.R + 1] = p[k + n * 2, 1:, 1:] / 32 - 4; self.fine[j * tiles.R:(j + 1) * tiles.R + 1, i * tiles.R:(i + 1) * tiles.R + 1] = y[k]

    def paved(self, x, z):
        """Metres to the nearest paving, negative on it. None where there are no tiles."""
        i, j = int(x - tiles.X0), int(z - tiles.Z0); return float(self.pave[j, i]) if 0 <= i < tiles.COLS * tiles.T and 0 <= j < tiles.ROWS * tiles.T and self.have[j // tiles.T, i // tiles.T] else None

    def __call__(self, x, z):
        x, z = np.atleast_1d(np.asarray(x, float)), np.atleast_1d(np.asarray(z, float))
        far = nd.map_coordinates(self.coarse, [(z - tiles.Z0) / 8 - .5, (x - tiles.X0) / 8 - .5], order=1, mode='nearest')
        i, j = ((x - tiles.X0) // tiles.T).astype(int), ((z - tiles.Z0) // tiles.T).astype(int); ok = (i >= 0) & (j >= 0) & (i < tiles.COLS) & (j < tiles.ROWS)
        ok[ok] = self.have[j[ok], i[ok]] > 0
        near = nd.map_coordinates(self.fine, [z - tiles.Z0 - .5, x - tiles.X0 - .5], order=1, mode='nearest')
        return np.where(ok, near, far)


def rectangles(q, most=4):
    """A house as a few overlapping rectangles in its own frame, the largest first. Returns the frame and [u0, v0, u1, v1] in metres."""
    r = np.array(q.minimum_rotated_rectangle.exterior.coords)
    e = np.diff(r[:3], axis=0)
    a = e[np.hypot(*e.T).argmax()]
    turn = math.atan2(a[1], a[0])
    c = q.centroid
    f = affinity.rotate(affinity.translate(q, -c.x, -c.y), -turn, origin=(0, 0), use_radians=True)
    x0, z0, x1, z1 = f.bounds
    n, m = max(2, round((x1 - x0) / .5)), max(2, round((z1 - z0) / .5))
    sx, sz = (x1 - x0) / n, (z1 - z0) / m
    im = Image.new('1', (n * 4, m * 4)); ImageDraw.Draw(im).polygon([((x - x0) / sx * 4, (z - z0) / sz * 4) for x, z in f.exterior.coords], fill=1)
    full = np.array(im).reshape(m, 4, n, 4).mean((1, 3)) > .5
    left, out = full.copy(), []
    for _ in range(most):
        s = np.pad(left.cumsum(0).cumsum(1), ((1, 0), (1, 0)))
        best = (0, None)
        for i in range(m):
            run = np.ones(n, bool)
            for j in range(i, m):
                run &= full[j]
                if not run.any():
                    break
                d = np.diff(np.r_[0, run.astype(int), 0]); lo, hi = np.where(d == 1)[0], np.where(d == -1)[0]
                gain = s[j + 1, hi] - s[i, hi] - s[j + 1, lo] + s[i, lo] + .001 * (hi - lo) * (j + 1 - i)
                k = gain.argmax()
                if gain[k] > best[0]:
                    best = (gain[k], (lo[k], i, hi[k], j + 1))
        gain, b = best
        if b is None or gain * sx * sz < (6 if out else 0) or (b[2] - b[0]) * sx < 2 or (b[3] - b[1]) * sz < 2:
            break
        out.append([x0 + b[0] * sx, z0 + b[1] * sz, x0 + b[2] * sx, z0 + b[3] * sz])
        left[b[1]:b[3], b[0]:b[2]] = False
    return (c.x, c.y, turn), out or [[x0, z0, x1, z1]]


class Dice:
    """The random numbers of src/place.js, so that a parked car keeps the place it always had."""

    def __init__(self, seed): self.a = int(seed) & 0xffffffff

    def __call__(self):
        m = lambda x, y: ((x & 0xffffffff) * (y & 0xffffffff)) & 0xffffffff
        self.a = a = (self.a + 0x6d2b79f5) & 0xffffffff
        t = m(a ^ a >> 15, 1 | a); t = ((t + m(t ^ t >> 7, 61 | t)) & 0xffffffff) ^ t
        return ((t ^ t >> 14) & 0xffffffff) / 4294967296


def main(refs):
    tick = lambda what, t=[time.time()]: (print(f'{time.time() - t[0]:5.1f} s', what, flush=True), t.__setitem__(0, time.time()))
    lap = json.loads((DATA / 'lap.json').read_text())
    ground = Ground(lap)
    path = np.frombuffer(zlib.decompress(base64.b64decode(lap['path'])), '<i2').reshape(2, -1).T / 16.
    trail = LineString(path[::3]); sides = [LineString(s['path']) for s in lap['sides']]; ways = unary_union([LineString(path), *sides])

    tick('ground')
    # ------------------------------------------------------------ outlines
    found = []
    lo, hi = path.min(0) - REACH - 300, path.max(0) + REACH + 300; west, east, north, south = LON + lo[0] / KX, LON + hi[0] / KX, LAT - lo[1] / KZ, LAT - hi[1] / KZ
    for r in overture('theme=buildings/type=building', 'buildings.pkl'):
        if not (west < r['bbox']['xmin'] < east and south < r['bbox']['ymin'] < north): continue
        g = wkb.loads(r['geometry'])
        for g in g.geoms if g.geom_type == 'MultiPolygon' else [g]:
            e = local(np.array(g.exterior.coords)[:, :2])
            if trail.distance(Point(*e[0])) > REACH + 200:
                continue
            q = Polygon(e).buffer(0)
            if q.geom_type != 'Polygon' or q.area < 14 or r.get('is_underground'):
                continue
            found.append(dict(q=q, mid=e.mean(0), h=r['height'], floors=r['num_floors'], cls=r['class'] or '', osm=any(s['dataset'] == 'OpenStreetMap' for s in r['sources'])))
    # The same building can come twice, once from each source.
    found.sort(key=lambda b: (not b['osm'], -b['q'].area))
    tree, keep = STRtree([b['q'] for b in found]), []
    gone = set()
    for i, b in enumerate(found):
        if i in gone:
            continue
        keep.append(b)
        gone |= {int(j) for j in tree.query(b['q']) if j > i and found[j]['q'].intersection(b['q']).area > .5 * found[j]['q'].area}
    found = keep
    for shape, parts, r in looks.MADE:
        q = Point(shape[0]).buffer(shape[1], 5) if np.ndim(shape[1]) == 0 else Polygon(shape)
        found.append(dict(q=q, mid=np.array([q.centroid.x, q.centroid.y]), h=None, floors=None, cls='', osm=True, made=(parts, r)))
    # The border with tools/beyond.py, and the few that src/sets draws itself, close up.
    own = [p for ps in looks.OWN.values() for p in ps]
    apart = [b for b in found if looks.near(own, *b['mid'])]
    found = [b for b in found if trail.distance(b['q'].centroid) <= REACH and not looks.near(own, *b['mid'])]
    print(len(found), 'buildings within', REACH, 'm,', len(apart), 'left to the sets')

    tick('outlines')
    # ------------------------------------------------------------ what each one looks like
    s2 = np.load(CACHE / 's2.npz')
    bands = [s2[k].astype(float) / 1e4 for k in ('B04', 'B03', 'B02', 'B08')]
    # The picture sits about 4 m off the outlines, found by which shift tells the known roofs apart best.
    look = lambda x, z: np.array([nd.map_coordinates(b, [[(z + 3 + 9000) / 10 - .5], [(x + 4 + 9000) / 10 - .5]], order=1)[0] for b in bands])
    feel = lambda c: np.array([math.log(c[:3].mean()), math.log(c[0] / c[2]), math.log(c[0] / c[1]), (c[3] - c[0]) / (c[3] + c[0])])
    pairs = ['KG', 'SW', 'OT', 'RB']
    known = [(k, feel(look(x, z))) for k, ps in looks.ROOFS.items() if k != 'F' for x, z in ps]
    X, G = np.array([c for _, c in known]), np.array([next(i for i, p in enumerate(pairs) if k in p) for k, _ in known])

    def learn(use):
        mean = np.array([X[use & (G == g)].mean(0) for g in range(4)])
        C = np.cov((X[use] - mean[G[use]]).T); return mean, np.linalg.inv(C + .15 * np.diag(np.diag(C)))
    tell = lambda x, m: int(np.einsum('gi,ij,gj->g', m[0] - x, m[1], m[0] - x).argmin())
    right = np.mean([tell(X[i], learn(np.arange(len(X)) != i)) == G[i] for i in range(len(X))])
    print(f'roofs from the picture: right kind {right:.0%} of the time, tried on the {len(X)} read by eye')
    model = learn(np.ones(len(X), bool))

    def guess(x, z):
        f = feel(look(x, z)); p = pairs[tell(f, model)]
        a, b = [np.mean([c[0] for k, c in known if k == q]) for q in p]
        return p[0] if abs(f[0] - a) < abs(f[0] - b) else p[1]
    streets = [LineString(e) for e in roads(refs)]; road = STRtree(streets)
    houses, blocks = [], []
    industrial = [box(-1063, -2060, 1608, -420), box(-1512, -1318, -1009, -1017), box(100, -420, 1608, 245)]
    works = lambda x, z: any(b.contains(Point(x, z)) for b in industrial)
    infra = [(r['class'], wkb.loads(r['geometry'])) for r in overture('theme=base/type=infrastructure', 'infra.pkl')]
    spots = lambda kind: [tuple(local([[g.x, g.y]])[0]) for c, g in infra if c == kind and g.geom_type == 'Point']
    panels = STRtree([Point(p) for p in spots('generator')])  # solar panels that somebody has put on the map
    for b in found:
        x, z = b['mid']; area = b['q'].area; rnd = (int(abs(x) * 7) * 31 + int(abs(z) * 13)) % 997 / 997
        b['q'] = b['q'].simplify(.35)
        if 'made' in b:
            blocks.append(dict(b, parts=b['made'][0], top=max(p[2] for p in b['made'][0]), roof=b['made'][1]))
            continue
        big, split, low, row = looks.near(looks.BIG, x, z), looks.near(looks.SPLITS, x, z), looks.near(looks.LOW, x, z), looks.near(looks.TERRACES, x, z)
        home = b['cls'] in ('house', 'residential', 'detached', 'terrace', 'semidetached_house', 'garage', 'carport', 'bungalow') or area < 520 and not works(x, z)
        if big or split or not (home or low or row) or area > 900 and not row:
            if big:
                pieces = [(b['q'], looks.BIG[big])]
            elif split:
                (px, pz), (nx, nz), first, second = looks.SPLITS[split]
                cut = Polygon([(px - nz * 300, pz + nx * 300), (px + nz * 300, pz - nx * 300), (px + nz * 300 + nx * 300, pz - nx * 300 + nz * 300), (px - nz * 300 + nx * 300, pz + nx * 300 + nz * 300)])
                pieces = [(b['q'].difference(cut), first), (b['q'].intersection(cut), second)]
            else:
                h = looks.top(x, z, area, b['h'], b['floors'])
                office = h > 9.5 or b['cls'] in ('office', 'commercial', 'apartments', 'hospital', 'hotel', 'retail', 'school', 'college') or not works(x, z)
                wall = ('pale', 'white', 'grey', 'cream', 'silver', 'red', 'tan', 'concrete', 'zinc')[int(rnd * 9)]
                near_ = streets[int(road.nearest(Point(x, z)))]; g = near_.interpolate(near_.project(Point(x, z)))
                side = round(math.degrees(math.atan2(g.x - x, z - g.y)) % 360)  # which way the street is
                if not office:  # a shed, with its own office behind windows toward the street
                    parts = [(0, 0, min(3.3, h), 'shed', wall if wall != 'cream' else 'pale', 'grey', h, 8 + 4 * rnd, side, 'shops'),
                             *([(0, 3.3, h, 'shed', wall if wall != 'cream' else 'pale', 'grey', h, 8 + 4 * rnd, side, 'rooms' if h > 6 and rnd * 7 % 1 < .5 else 'blank')] if h > 3.6 else [])]
                elif h < 6.5:
                    parts = [(0, 0, 3.4, 'shops', wall, 'black', 3.4, 4.4), (0, 3.4, h, 'blank' if h < 5.8 else 'ribbon', wall, 'black', h - 3.4, 4.4)] if works(x, z) else [(0, 0, h, 'rooms', wall, 'black', h, 3.6)]
                else:
                    parts = [(0, 0, 3.8, 'shops', wall, 'black', 3.8, 4.4), (0, 3.8, h, ('bands', 'ribbon', 'grid')[int(rnd * 29 % 3)], wall, 'black', 3.4, 3.6)]
                pieces = [(b['q'], parts)]
            for q, parts in pieces:
                q = max(q.geoms, key=lambda g: g.area) if q.geom_type == 'MultiPolygon' else q
                blocks.append(dict(b, q=q, parts=parts, top=max(p[2] for p in parts), roof=looks.roof(x, z) or ('W' if look(x, z)[:3].mean() > .33 else 'S' if look(x, z)[:3].mean() > .2 else 'G')))
            continue
        w = looks.near(looks.WALLS, x, z)
        r = looks.LOW[low][0] if low else looks.TERRACES[row][0] if row else looks.roof(x, z) or guess(x, z)
        area_ = next((e for e in looks.ESTATES if e[0] < x < e[1] and e[2] < z < e[3]), None)
        if w:
            wall, floors, extra = looks.WALLS[w]
        else:
            wall = looks.LOW[low][1] if low else looks.TERRACES[row][1] if row else area_[4] if area_ and area_[4] else (
                ('white', 'cream', 'grey', 'creambrick', 'beige', 'stone')[int(rnd * 6)] if r in 'KGSWF' else ('creambrick', 'tan', 'cream', 'facebrick', 'red', 'butter')[int(rnd * 6)])
            floors, extra = (2 if looks.two(x, z, area, b['h']) else 1) if not low else 1, ''
        solar = bool(looks.near(looks.SOLAR, x, z)) or bool(len(panels.query(b['q'].buffer(1), 'intersects')))
        b.update(r=r, wall=wall, floors=floors, extra=extra, brick=wall in looks.BRICKS, solar=solar, small=area < 60 or b['cls'] in ('garage', 'carport', 'shed'), top=2.7 * floors + min(3.2, .15 * math.sqrt(area)) + .3)
        houses.append(b)

    tick('looks')
    # ------------------------------------------------------------ the feet
    # A floor lies a little above the ground on its higher side, and the walls go down to the ground on its lower side.
    every = houses + blocks
    for b in every:
        rim = b['q'].exterior; p = np.array([rim.interpolate(s).coords[0] for s in np.arange(0, rim.length, 1.5)]); y = ground(p[:, 0], p[:, 1]); mid = float(ground(b['q'].centroid.x, b['q'].centroid.y)[0])
        b['base'] = max(mid, float(np.percentile(y, 80))) + (.12 if 'r' in b else 0); b['down'] = max(.45, b['base'] - float(y.min()) + .6)
    print('feet: walls go down', ', '.join(f"{np.percentile([b['down'] for b in every], q):.1f}" for q in (50, 90, 99, 100)), 'm at 50, 90, 99, 100%')

    tick('feet')
    # ------------------------------------------------------------ how far down the walls the low sun reaches
    leaf = heights(-WIDE, WIDE, -WIDE, WIDE, 'canopy-far10.npy', step=5., how='max').astype(float) / 10
    gx, gz = np.meshgrid(np.arange(1280) * 5 - WIDE + 2.5, np.arange(1280) * 5 - WIDE + 2.5)
    lie = ground(gx.ravel(), gz.ravel()).reshape(gx.shape)
    im = Image.new('F', (1280, 1280)); d = ImageDraw.Draw(im)
    for b in every + [dict(b, top=6) for b in apart]:
        d.polygon([((x + WIDE) / 5, (z + WIDE) / 5) for x, z in b['q'].exterior.coords], fill=b['top'])
    stands_ = lie + np.maximum(leaf * .85, np.array(im))

    def reach(M):
        """The height above which the sun shines on each place in M, for every height of the sun in SUNS. Bytes: quarter metres, from 4 m below the lake."""
        az = math.radians(96); V, t = (math.sin(az), -math.cos(az)), np.arange(25, 2600, 5.)[None]; M = np.asarray(M, float)
        q = [((M[:, k, None] + V[1 - k] * t + WIDE) / 5).astype(int).clip(0, 1279) for k in (1, 0)]; over = stands_[q[0], q[1]]
        return np.rint((np.array([np.clip(over - t * math.tan(math.radians(a)), -4, 59).max(1) for a in SUNS]).T + 4) * 4).astype(int)
    light = reach([[b['q'].centroid.x, b['q'].centroid.y] for b in every])
    word = lambda v: v - 65536 if v > 32767 else v
    two = lambda l: [int(l[0] | l[1] << 8), int(l[2] | l[3] << 8)]

    tick('light')
    # ------------------------------------------------------------ houses and blocks go out
    tones, roofs = list(looks.WALL_TONES), list(looks.ROOF_TONES)
    H, R, rows, tree_, drives = [], [], [], STRtree([b['q'] for b in every]), []
    fronts = ['blank', 'bands', 'fins', 'louvres', 'grid', 'shed', 'decks', 'screens', 'slats', 'shops', 'awning', 'open', 'ribbon', 'glass', 'rooms']
    f = CACHE / 'shapes.pkl'; cut_ = pickle.load(open(f, 'rb')) if f.exists() else {}; wants = [(b['q'], 1 if len(b['q'].exterior.coords) <= 5 else 5 if b['q'].area > 260 else 4) for b in houses]  # slow, so they are kept
    new = [w for w in wants if (w[0].wkb, w[1]) not in cut_]
    if new:
        with Pool(3) as pool:
            for i in range(0, len(new), 300): cut_.update(zip([(q.wkb, n) for q, n in new[i:i + 300]], pool.starmap(rectangles, new[i:i + 300], chunksize=8))); pickle.dump(cut_, open(f, 'wb'))
    shapes = [cut_[q.wkb, n] for q, n in wants]
    for k in sorted(range(len(houses)), key=lambda k: (int(houses[k]['mid'][0] // BLOCK), int(houses[k]['mid'][1] // BLOCK), k)):
        b = houses[k]; (x, z, turn), rects = shapes[k]
        p = Point(x, z); s = streets[int(road.nearest(p))]; g = s.interpolate(s.project(p))
        face = round((math.atan2(g.y - z, g.x - x) - turn) / (math.pi / 2)) % 4
        # The drive goes from that side to the kerb, unless another house or a long way lies between.
        r0 = rects[0]; out = (r0[2], r0[3], -r0[0], -r0[1])[face]; a = turn + face * math.pi / 2; line_ = LineString([(x + math.cos(a) * out, z + math.sin(a) * out), (x + math.cos(a) * 45, z + math.sin(a) * 45)])
        cut = s.intersection(line_); drive = 0 if cut.is_empty else min(Point(line_.coords[0]).distance(cut) - 2.8, 30)
        if drive < 2 or any(every[k2]['q'] is not b['q'] and every[k2]['q'].intersects(LineString([line_.interpolate(1), line_.interpolate(drive + 1)])) for k2 in tree_.query(line_)): drive = 0
        H.append([round(x * 10), round(z * 10), round(turn * 1000), round(b['base'] * 100), round(b['down'] * 100),
                  roofs.index(b['r']) | tones.index(b['wall']) << 4 | (b['floors'] - 1) << 9 | face << 10 | bool(b['small']) << 12 | ('balcony' in b['extra']) << 13 | ('posts' in b['extra']) << 14, b['brick'] | b['solar'] << 1 | int(drive) << 2, len(rects), *two(light[k])])
        main_ = (rects[0][2] - rects[0][0]) * (rects[0][3] - rects[0][1])
        for i, r in enumerate(rects):
            up = b['floors'] > 1 and (i == 0 or (r[2] - r[0]) * (r[3] - r[1]) > .45 * main_)
            R.append([*[round(v * 20) for v in r], int(up)])
    for k, b in enumerate(blocks):
        c = b['q'].centroid; ring = [(round((x - c.x) * 10), round((z - c.y) * 10)) for x, z in b['q'].exterior.coords[:-1]]
        if Polygon(ring).exterior.is_ccw: ring = ring[::-1]
        rows.append([round(c.x * 10), round(c.y * 10), round(b['base'] * 100), roofs.index(b['roof']), [v for p in ring for v in p],
                     [[round(p[0], 2), round(p[1], 2), round(p[2], 2), fronts.index(p[3]), tones.index(p[4]), tones.index(p[5]), round(p[6], 2), round(p[7], 1), *([p[8]] if len(p) > 8 else []), *([fronts.index(p[9])] if len(p) > 9 else [])] for p in b['parts']], round(b['down'] * 100), *two(light[len(houses) + k])])

    index = np.cumsum([0] + [h[7] for h in H]); doors, lies, mail = [], [], []
    for n, h in enumerate(H):  # the ground under each drive, every 2.5 m, in centimetres from the floor of the house
        way = door(h, [[v / 20 for v in r[:4]] + [r[4]] for r in R[index[n]:index[n + 1]]]); doors.append(way); drive = h[6] >> 2 & 63
        if not drive: continue
        m = math.ceil(drive / 2.5) + 1; u, v, nu, nv = way or (0, 0, 0, 0); c, s = math.cos(h[2] / 1000), math.sin(h[2] / 1000); q = [(u + nu * drive * k / (m - 1), v + nv * drive * k / (m - 1)) for k in range(m)]
        if way: mail += [(h[0] / 10 + a * c - b * s, h[1] / 10 + a * s + b * c) for o in (-3.7, 3.7) for a, b in [(u + nu * drive - nv * o, v + nv * drive + nu * o)]]  # where the letterbox may be
        # Where the floor lies high above the ground, the drive climbs to the door.
        lies += [[round(max(float(y) * 100 - h[3], min(float(y) * 100 - h[3] + 45, -14 - 30 * drive * k / (m - 1))))] for k, y in enumerate(ground([h[0] / 10 + a * c - b * s for a, b in q], [h[1] / 10 + a * s + b * c for a, b in q]))]

    # ------------------------------------------------------------ fences, plants and what stands along the streets
    fences = [[k, h, ps] for k, h, ps in looks.FENCES]
    for kind, g in infra:
        if kind in ('wall', 'fence') and g.geom_type == 'LineString':
            e = local(np.array(g.coords)[:, :2])
            # The pony paddock has post-and-rail fences, which belong to the last stretch.
            if trail.distance(Point(*e.mean(0))) < REACH and not (-725 < e[0, 0] < -500 and -600 < e[0, 1] < -300):
                fences.append(['render' if kind == 'wall' else 'mesh', 1.8, LineString(e).simplify(.5).coords])
    # Outlines and fences come from different hands, so a fence may run a little through a house, or a palm stand in one. The house wins.
    solid = unary_union([b['q'] for b in every + apart]); cut = []
    for kind, h, ps in fences:
        rest = LineString(ps).difference(solid.buffer(.12)); cut += [[kind, h, list(l.coords)] for l in getattr(rest, 'geoms', [rest]) if l.length > .8]
    fences, walls = cut, []

    def outside(x, z, off):
        p = Point(x, z)
        if solid.distance(p) >= off: return x, z
        ring = min((g.buffer(off, join_style=2).exterior for g in getattr(solid, 'geoms', [solid])), key=lambda r: r.distance(p)); q = ring.interpolate(ring.project(p)); return q.x, q.y
    for kind, h, ps in fences:  # in lengths of at most 9 m, with the ground at each end
        q = [tuple(map(float, ps[0]))]
        for a, b in zip(ps, list(ps)[1:]):
            n = max(1, math.ceil(math.dist(a, b) / 9)); q += [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(1, n + 1)]
        q = np.array(q); c = q.mean(0)
        walls.append([kind, h, [round(v, 1) for p in q for v in p.tolist()], [round(float(v), 2) for v in ground(q[:, 0], q[:, 1])], *two(reach([c])[0])])
    at = lambda x, z: [round(x, 1), round(z, 1), round(float(ground(x, z)[0]), 2)]
    plants = [[k, *at(*outside(x, z, 1.1)), h, *two(reach([(x, z)])[0])] for k, x, z, h in looks.PLANTS]
    lights = [[*at(x, z), a] for x, z, a in looks.LIGHTS]
    full = [b['q'].buffer(2.1, join_style=2) if b.get('extra') else b['q'] for b in every + apart]  # a balcony stands on columns out in front
    near_wall = STRtree(full)
    fence_lines = [LineString(ps) for _, _, ps in fences]; fence_tree = STRtree(fence_lines)
    kerbs = []
    for kind in ('bus_stop', 'street_cabinet', 'post_box'):
        for x, z in spots(kind):
            p = Point(x, z)
            if trail.distance(p) > REACH or ways.distance(p) < 2 or solid.distance(p) < .6: continue
            s = streets[int(road.nearest(p))]; g = s.interpolate(s.project(p)); d_ = p.distance(g)
            if d_ < 4.2 and d_ > .05: x, z = g.x + (x - g.x) / d_ * 4.4, g.y + (z - g.y) / d_ * 4.4  # off the road
            elif d_ <= .05: continue
            kerbs.append([kind, *at(x, z), round(math.degrees(math.atan2(g.x - x, z - g.y)) % 360)])

    tick('houses')
    # ------------------------------------------------------------ gardens
    # Shrubs and trees between the houses: every top in the 1 m survey of heights, and where that is empty but the picture of this October
    # is clearly green, a young tree or a bush. Reeds, lawns and paddocks are none of these, so only ground close to a building counts.
    chm = heights(tiles.X0, tiles.X0 + tiles.COLS * tiles.T + 64, tiles.Z0, tiles.Z0 + tiles.ROWS * tiles.T + 64, 'canopy-world.npy').astype(float) / 10
    ox, oz = tiles.X0, tiles.Z0; pic = lambda: Image.new('1', chm.shape[::-1])
    im = pic(); d = ImageDraw.Draw(im)
    for b in every + apart: d.polygon([(x - ox, z - oz) for x, z in b['q'].exterior.coords], fill=1)
    near_house = nd.distance_transform_edt(~np.array(im))
    im = pic(); d = ImageDraw.Draw(im)
    for e in roads(refs): d.line([(x - ox, z - oz) for x, z in e], fill=1, width=7)
    street = np.array(im); soft = nd.gaussian_filter(chm, .8)
    im = pic(); ImageDraw.Draw(im).line([(x - ox, z - oz) for x, z in path], fill=1); away = nd.distance_transform_edt(~np.array(im))
    # The trees of the lake itself come with the land.
    t = np.frombuffer(zlib.decompress(base64.b64decode(lap['trees'])), '<i2').reshape(5, -1) / 16.; im = np.zeros(chm.shape, bool); im[np.clip(t[1] - oz, 0, chm.shape[0] - 1).astype(int), np.clip(t[0] - ox, 0, chm.shape[1] - 1).astype(int)] = True
    planted = nd.distance_transform_edt(~im)
    free = ~street & (away > 9) & (away < REACH + 60) & (planted > 2.5)
    j, i = np.where((soft == nd.maximum_filter(soft, 5)) & (chm > 1.2) & (near_house > 1) & (near_house < 18) & free)
    garden = [(x + ox + .5, z + oz + .5, float(np.clip(chm[z, x] * 1.1, 1.4, 18)), 0) for z, x in zip(j, i)]
    taken = nd.distance_transform_edt(~(chm > 1.2)); rng = np.random.default_rng(3)
    B = [nd.map_coordinates(b, np.meshgrid((np.arange(oz + 5, oz + chm.shape[0], 10) + 3 + 9000) / 10 - .5, (np.arange(ox + 5, ox + chm.shape[1], 10) + 4 + 9000) / 10 - .5, indexing='ij'), order=1) for b in bands]; V = (B[3] - B[0]) / (B[3] + B[0])
    for m, n in zip(*np.where(V >= .25)):
        z, x, v = m * 10 + 5, n * 10 + 5, V[m, n]
        if not free[max(0, z - 5):z + 5, max(0, x - 5):x + 5].any() or near_house[min(z, chm.shape[0] - 1), min(x, chm.shape[1] - 1)] > 15: continue
        for _ in range(1 + (v > .29) + (v > .38)):
            for _ in range(8):  # a free spot in this square of the picture, against a wall rather than out on the lawn
                a, b = x + rng.uniform(-5, 5), z + rng.uniform(-5, 5); p = min(max(int(b), 2), chm.shape[0] - 3), min(max(int(a), 2), chm.shape[1] - 3)
                if .9 < near_house[p] < 7 and free[p] and taken[p] > 2.5:
                    garden.append((a + ox, b + oz, float(rng.uniform(1.4, 3.4) + 4.5 * max(0, v - .27) / .3), 0)); taken[p[0] - 2:p[0] + 3, p[1] - 2:p[1] + 3] = 0
                    break
    garden += [(x, z, h, k) for x, z, h, k in looks.GROWN]

    tick('gardens')
    # ------------------------------------------------------------ parked cars
    cars, boxes = [], []; rng = np.random.default_rng(7); trunk, post = STRtree([Point(g[:2]) for g in garden]), STRtree([Point(p) for p in mail]); wood = STRtree([Point(*p) for p in t[:2].T]); all_trees = [Point(*p) for p in t[:2].T]
    aisles = [(p, LineString(e)) for p, e in features(refs / 'maps', 'roads.geojson') if p.get('class') == 'service']; lots = [Polygon(local(np.array(wkb_.exterior.coords)[:, :2])) for c, wkb_ in infra if c == 'parking' and wkb_.geom_type == 'Polygon']
    lanes = [LineString(e) for e in roads(refs)]; lane_tree = STRtree(lanes); made = [looks_[:2] for looks_ in looks.CARS]

    def park(x, z, turn, kind, paint, *, always=False, lane=2.1, house=None):
        """Puts a car down if it stands clear of everything. `lane` is how far it must keep from the middle of any road."""
        q = affinity.translate(affinity.rotate(box(-2.45, -.98, 2.45, .98), turn, origin=(0, 0), use_radians=True), x, z); wide = q.buffer(.35)
        if trail.distance(q.centroid) > REACH or ways.distance(q) < (1.5 if always else 5): return False
        if any(full[k].distance(q) < .35 for k in near_wall.query(wide)) or any(fence_lines[k].distance(q) < .6 for k in fence_tree.query(q.buffer(.7))) or any(o.distance(q) < .5 for o in boxes if abs(o.centroid.x - x) < 9 and abs(o.centroid.y - z) < 9): return False
        if len(wood.query(q.buffer(.8), 'intersects')) or any(math.hypot(p[1] - x, p[2] - z) < 3 for p in plants + kerbs) or any(math.hypot(p[0] - x, p[1] - z) < 3 for p in lights): return False
        if not always and lane and any(lanes[k].distance(q) < lane for k in lane_tree.query(q.buffer(lane))): return False
        if len(post.query(q.buffer(.55), 'intersects')): return False
        for k in trunk.query(q.buffer(.9), 'intersects'): drop.add(int(k))  # a bush gives way: the survey does not see cars
        boxes.append(q); cars.append([round(x * 10), round(z * 10), round(turn * 1000), round(float(ground(x, z)[0]) * 100), kind, paint]); return True
    drop = set(); kinds = lambda v: 0 if v < .5 else 1 if v < .74 else 2 if v < .92 else 3
    for x, z, az, n, gap in looks.CARS:  # rows that were seen, side by side
        D, a = Dice(round(x * 3 + z)), math.radians(az)
        for i in range(n):
            if D() < .72:
                o = (i - (n - 1) / 2) * gap; turn = a - math.pi / 2 + (math.pi if D() < .3 else 0) + (D() - .5) * .05; paint, k = int(D() * 8), D()
                park(x + math.cos(a) * o, z + math.sin(a) * o, turn, 0 if k < .5 else 1 if k < .74 else 2, paint, always=True)
    seen_ = len(cars)
    for h in H:  # on the drives, beside or in front of the garage
        x, z, turn, face, drive = h[0] / 10, h[1] / 10, h[2] / 1000, h[5] >> 10 & 3, h[6] >> 2 & 63
        D = Dice(h[0] * 13 + h[1] * 79)
        if h[5] >> 12 & 1 or drive <= 5 or D() > .45: continue
        drives.append((h, D))
    for n, h in enumerate(H):
        D = next((d_ for h_, d_ in drives if h_ is h), None)
        if D is None: continue
        way = doors[n]
        if way is None: continue
        u, v, nu, nv = way; f, drive = min((h[6] >> 2 & 63) - 2.6, 3.2), 0; side = -1.3 if D() < .5 else 1.3; c, s, X, Z = math.cos(h[2] / 1000), math.sin(h[2] / 1000), h[0] / 10, h[1] / 10
        p = (u + nu * f - nv * side, v + nv * f + nu * side); park(X + p[0] * c - p[1] * s, Z + p[0] * s + p[1] * c, h[2] / 1000 + math.atan2(nv, nu) + (math.pi if D() < .55 else 0), kinds(D()), int(D() * 8), lane=2.6)
    on_drives = len(cars) - seen_
    for p, l in aisles:  # car parks: bays square to the aisle, mostly empty this early
        if p.get('subclass') != 'parking_aisle' or trail.distance(l) > REACH: continue
        lot = next((q for q in lots if q.buffer(2).contains(l.interpolate(.5, normalized=True))), None)
        for s in np.arange(4, l.length - 4, 2.7):
            a, b = l.interpolate(s - .5), l.interpolate(s + .5); w = math.atan2(b.y - a.y, b.x - a.x)
            for side in (-1, 1):
                D = Dice(int(a.x * 53 + a.y * 97 + side)); x, z = a.x - math.sin(w) * side * 5.6, a.y + math.cos(w) * side * 5.6
                busy = .32 if nd_noise(x * .05, z * .05) > .62 else .07
                if D() > busy or min((math.hypot(x - q[0], z - q[1]) for q in made), default=99) < 40 or lot is not None and not lot.buffer(.5).contains(Point(x, z)): continue
                if chm[min(max(int(z - oz), 0), chm.shape[0] - 1), min(max(int(x - ox), 0), chm.shape[1] - 1)] > 7: continue
                if (ground.paved(x, z) or 0) > .5: continue
                park(x, z, w + side * math.pi / 2 + (math.pi if D() < .3 else 0) + (D() - .5) * .04, kinds(D()), int(D() * 8), lane=2.6)
    in_lots = len(cars) - seen_ - on_drives
    for p, e in features(refs / 'maps', 'roads.geojson'):  # and here and there one at the kerb of a quiet street, on the left as they must
        if p.get('class') != 'residential': continue
        l = LineString(e)
        if l.length < 40 or trail.distance(l) > REACH: continue
        for s in np.arange(14, l.length - 14, 17):
            a, b = l.interpolate(s - .5), l.interpolate(s + .5); D = Dice(int(a.x * 31 + a.y * 17))
            if D() > .16: continue
            w = math.atan2(b.y - a.y, b.x - a.x) + (math.pi if D() < .5 else 0); x, z = a.x + math.sin(w) * 2.75, a.y - math.cos(w) * 2.75
            park(x, z, w + (D() - .5) * .03, kinds(D()), int(D() * 8), lane=1.55)
    print(f'{len(cars)} parked cars: {seen_} seen, {on_drives} on drives, {in_lots} in car parks, {len(cars) - seen_ - on_drives - in_lots} at the kerb')
    cars = [[*c, *l] for c, l in zip(cars, [[word(v) for v in two(l)] for l in reach([[c[0] / 10, c[1] / 10] for c in cars])])]
    garden = [g for k, g in enumerate(garden) if k not in drop]; gy = ground([g[0] for g in garden], [g[1] for g in garden])
    print(len(garden), 'garden trees and shrubs')
    order = sorted(range(len(garden)), key=lambda k: (garden[k][0] // tiles.T, garden[k][1] // tiles.T, garden[k][1]))
    tick('cars')
    col = lambda rows_: tiles.pack(np.array(rows_, int).T, '<i2')  # one column after another, which packs best
    out = dict(roofs=list(looks.ROOF_TONES.values()), metal=[k in looks.METAL for k in roofs], walls=list(looks.WALL_TONES.values()), names=tones, bricks=[tones.index(k) for k in looks.BRICKS], suns=SUNS,
               houses=col([[word(v) for v in h] for h in H]), rects=col(R), drives=col(lies), blocks=rows, fences=walls, lights=lights, kerbs=kerbs, plants=plants, cars=col(cars),
               gardens=col([[round(garden[k][0] * 10), round(garden[k][1] * 10), round(float(gy[k]) * 100), round(garden[k][2] * 10) | garden[k][3] << 8] for k in order]))
    f = DATA / 'town.json'
    f.write_text(json.dumps(out, separators=(',', ':'), default=float))
    print(f'{f.stat().st_size // 1024} KB, {len(houses)} houses, {len(rows)} blocks, {len(walls)} fences, {len(kerbs)} things at the kerb;', {k: len(json.dumps(v, default=float)) // 1024 for k, v in out.items() if len(json.dumps(v, default=float)) > 5000})


def nd_noise(x, z):
    """Smooth noise from 0 to 1, for which corner of a car park fills first."""
    h = lambda i, j: Dice(i * 7349 + j * 9151)(); i, j = math.floor(x), math.floor(z); u, v = x - i, z - j
    return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v


def door(h, rects):
    """Where the garage door of a house is and which way it looks, in the house's own frame. The same search as `house` in src/town.js."""
    face = h[5] >> 10 & 3; front = [(1, 0), (0, 1), (-1, 0), (0, -1)][face]
    for i, (a, b, d, e, up) in enumerate(rects):
        for u0, v0, u1, v1, nu, nv in ((d, b, d, e, 1, 0), (d, e, a, e, 0, 1), (a, e, a, b, -1, 0), (a, b, d, b, 0, -1)):
            if (nu, nv) != front: continue
            L = math.hypot(u1 - u0, v1 - v0); du, dv = (u1 - u0) / L, (v1 - v0) / L; free = [(0, L)]
            for j, (qa, qb, qd, qe, _) in enumerate(rects):
                if j == i: continue
                inside = qa < u0 + nu * .03 < qd if nu else qb < v0 + nv * .03 < qe; twin = j < i and abs(((qd if nu > 0 else qa) - u0) if nu else ((qe if nv > 0 else qb) - v0)) < .04
                if not inside and not twin: continue
                t0 = (qb - v0 if dv > 0 else v0 - qe) if nu else (qa - u0 if du > 0 else u0 - qd); t1 = t0 + (qe - qb if nu else qd - qa)
                free = [(x, y) for p, q in free for x, y in ((p, min(q, t0)), (max(p, t1), q)) if y - x > .3]
            for t0, t1 in free:
                if t1 - t0 > 6.4: return u0 + du * (t0 + 2.8), v0 + dv * (t0 + 2.8), nu, nv
    return None


def roads(refs):
    return [e for p, e in features(refs / 'maps', 'roads.geojson') if p.get('class') in ('residential', 'unclassified', 'tertiary', 'secondary', 'service', 'living_street')]


if __name__ == '__main__':
    main(Path(sys.argv[1]))
