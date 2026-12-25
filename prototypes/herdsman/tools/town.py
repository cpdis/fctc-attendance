"""Bake the real buildings round the lake into data/town.json: outlines, heights, roofs, walls, and which of them show from where.

Outlines are Overture's (OpenStreetMap and Microsoft). How they look comes from looks.py, and where that is silent, from the satellite
picture of 12 October 2026. Ground heights are Copernicus GLO-30. Usage: python3 tools/town.py <references dir> <cup gpx>
"""
import json, math, os, pickle, sys
from pathlib import Path
import numpy as np
from scipy import ndimage as nd
from shapely import affinity, wkb
from shapely.geometry import LineString, Point, Polygon, box
from shapely.strtree import STRtree
import looks
from lake import DATA, features, heights, lifted, local, smooth, sun, whole
from stretches.common import clock, lap_at

CACHE, REACH, WIDE = DATA / 'cache', 1450, 3200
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
    """Height of dry land above the lake. The survey sees roofs and trees, so the low parts of each neighbourhood stand for the ground."""
    STEP, X0, Z0, NX, NZ = 50, -3000, -2400, 105, 115

    def __init__(self):
        g = np.load(CACHE / 'ground30.npy')
        low = nd.gaussian_filter(nd.percentile_filter(g, 20, size=5), 1.2) - 5.5
        x, z = np.meshgrid(self.X0 + np.arange(self.NX) * self.STEP, self.Z0 + np.arange(self.NZ) * self.STEP)
        self.a = np.clip(nd.map_coordinates(low, [(z + 9000) / 30 - .5, (x + 9000) / 30 - .5], order=1) - 1.2, .7, 25)

    def __call__(self, x, z):
        return nd.map_coordinates(self.a, [(np.atleast_1d(z) - self.Z0) / self.STEP, (np.atleast_1d(x) - self.X0) / self.STEP], order=1, mode='nearest')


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
    from PIL import Image, ImageDraw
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


def main(refs, gpx):
    ground = Ground()
    eyes = {n: stands(n) for n in RUNS}

    # ------------------------------------------------------------ outlines
    found = []
    lines = STRtree([LineString([p[:2] for p in ps]) for ps in eyes.values()])
    for r in overture('theme=buildings/type=building', 'buildings.pkl'):
        g = wkb.loads(r['geometry'])
        for g in g.geoms if g.geom_type == 'MultiPolygon' else [g]:
            e = local(np.array(g.exterior.coords)[:, :2])
            if abs(e[0, 0]) > 3100 or not -2400 < e[0, 1] < 3300:
                continue
            q = Polygon(e).buffer(0)
            if q.geom_type != 'Polygon' or q.area < 14 or r.get('is_underground'):
                continue
            if min(q.distance(l) for l in lines.geometries) < REACH:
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
    print(len(found), 'buildings in reach')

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
    for b in found:
        x, z = b['mid']; area = b['q'].area; rnd = (int(abs(x) * 7) * 31 + int(abs(z) * 13)) % 997 / 997
        b['base'] = float(ground(x, z)[0]); b['q'] = b['q'].simplify(.35)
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
        b.update(r=r, wall=wall, floors=floors, extra=extra, brick=wall in looks.BRICKS, solar=bool(looks.near(looks.SOLAR, x, z)), small=area < 60 or b['cls'] in ('garage', 'carport', 'shed'), top=2.7 * floors + min(3.2, .15 * math.sqrt(area)) + .3)
        houses.append(b)

    # ------------------------------------------------------------ which of them show, and where the low sun reaches
    leaf = heights(-WIDE, WIDE, -WIDE, WIDE, 'canopy-far10.npy', step=5., how='max').astype(float) / 10
    gx, gz = np.meshgrid(np.arange(1280) * 5 - WIDE + 2.5, np.arange(1280) * 5 - WIDE + 2.5)
    lie = ground(gx.ravel(), gz.ravel()).reshape(gx.shape)
    from PIL import Image, ImageDraw
    im = Image.new('F', (1280, 1280)); d = ImageDraw.Draw(im); every = houses + blocks
    for b in every:
        d.polygon([((x + WIDE) / 5, (z + WIDE) / 5) for x, z in b['q'].exterior.coords], fill=b['top'])
    built = np.array(im)
    # Leaves let a good deal through, so a tree hides less than its full height.
    # Within 60 m you look past the trunks as you go by, so only walls count there.
    front, close = lie + np.maximum(np.where(leaf > 2, leaf * .72, 0), built), lie + built
    seen, dim = {}, {}
    mids = np.array([[b['q'].centroid.x, b['q'].centroid.y] for b in every]); size = np.array([math.sqrt(b['q'].area) / 2 for b in every]); tops = np.array([b['base'] + b['top'] for b in every])
    # A long building must not hide its own middle, so the look stops short by its full half length.
    long = np.array([max(math.hypot(x - m[0], z - m[1]) for x, z in b['q'].exterior.coords) for b, m in zip(every, mids)])
    line = [LineString([p[:2] for p in ps]) for ps in eyes.values()]
    near = np.array([[b['q'].distance(l) for b in every] for l in line]).min(0)
    for n, ps in eyes.items():
        dry = ground([p[0] for p in ps], [p[1] for p in ps]); up = np.full(len(every), -9.)
        for (x, z, y), g in zip(ps, dry):
            if y < 5:
                y = max(y, float(g) + 1.0)
            D = mids - [x, z]; L = np.hypot(*D.T); ok = np.where((L < REACH) & (L > 8) & ((tops - y) / L > up))[0]
            for o in (-.7, 0, .7):
                T = mids[ok] + np.c_[-D[ok, 1], D[ok, 0]] / L[ok, None] * size[ok, None] * o - [x, z]
                t = np.arange(6, REACH, 5.)[None]; reach = L[ok, None] - long[ok, None] - 5
                u = T / np.hypot(*T.T)[:, None]
                j, i = ((z + u[:, 1:] * t + WIDE) / 5).astype(int).clip(0, 1279), ((x + u[:, :1] * t + WIDE) / 5).astype(int).clip(0, 1279)
                e = np.where(t < reach, (np.where(t < 60, close[j, i], front[j, i]) - y) / t, -1).max(1)
                up[ok] = np.maximum(up[ok], (tops[ok] - y) / L[ok] - np.maximum(e, -.05))
        seen[n] = np.array([k for k in np.where(up > -.0012)[0] if not looks.near(looks.OWN.get(n, []), *every[k]['mid'])])
        (a, b), _ = RUNS[n]
        az, alt = sun(clock(lap_at((a + b) / 2))); alt = lifted(alt)
        if n == 'drain': az, alt = 97.6, .62
        V, t = (math.sin(math.radians(az)), -math.cos(math.radians(az))), np.arange(25, 2600, 5.)[None]
        M = mids[seen[n]]; q = [((M[:, 1:] + V[1] * t + WIDE) / 5).astype(int).clip(0, 1279), ((M[:, :1] + V[0] * t + WIDE) / 5).astype(int).clip(0, 1279)]
        dim[n] = np.clip((lie + np.maximum(leaf * .85, built))[q[0], q[1]] - t * math.tan(math.radians(alt)), -4, 59).max(1) if alt > 0 else np.full(len(M), 59.)
        print(f'{n}: {len(seen[n])} show, sun {az:.1f} {alt:.2f}, light from {np.median(dim[n]):.1f} m up')

    # ------------------------------------------------------------ out it goes
    used = sorted(set(np.concatenate(list(seen.values())).tolist())); order = {k: i for i, k in enumerate(used)}
    tones, roofs = list(looks.WALL_TONES), list(looks.ROOF_TONES)
    flat, rows, tree_ = [], [], STRtree([b['q'] for b in every])
    fronts = ['blank', 'bands', 'fins', 'louvres', 'grid', 'shed', 'decks', 'screens', 'slats', 'shops', 'awning', 'open', 'ribbon', 'glass', 'rooms']
    for k in used:
        b = every[k]
        if k < len(houses):
            (x, z, turn), rects = rectangles(b['q'], 1 if len(b['q'].exterior.coords) <= 5 else 5 if b['q'].area > 260 else 4)
            p = Point(x, z); s = streets[int(road.nearest(p))]; g = s.interpolate(s.project(p))
            face = round((math.atan2(g.y - z, g.x - x) - turn) / (math.pi / 2)) % 4
            # The drive goes from that side to the kerb, unless another house or a long way lies between.
            r0 = rects[0]; reach = (r0[2], r0[3], -r0[0], -r0[1])[face]; a = turn + face * math.pi / 2; line_ = LineString([(x + math.cos(a) * reach, z + math.sin(a) * reach), (x + math.cos(a) * 45, z + math.sin(a) * 45)])
            cut = s.intersection(line_); drive = 0 if cut.is_empty else min(Point(line_.coords[0]).distance(cut) - 2.8, 30)
            if drive < 2 or any(every[k2]['q'] is not b['q'] and every[k2]['q'].intersects(LineString([line_.interpolate(1), line_.interpolate(drive + 1)])) for k2 in tree_.query(line_)): drive = 0
            flat += [round(x * 10), round(z * 10), round(turn * 1000), round(b['base'] * 10),
                     roofs.index(b['r']) | tones.index(b['wall']) << 4 | (b['floors'] - 1) << 9 | face << 10 | bool(b['small']) << 12 | ('balcony' in b['extra']) << 13 | ('posts' in b['extra']) << 14, b['brick'] | b['solar'] << 1 | int(drive) << 2, len(rects)]
            main_ = (rects[0][2] - rects[0][0]) * (rects[0][3] - rects[0][1])
            for i, r in enumerate(rects):
                up = b['floors'] > 1 and (i == 0 or (r[2] - r[0]) * (r[3] - r[1]) > .45 * main_)
                flat += [*[round(v * 20) for v in r], int(up)]
        else:
            c = b['q'].centroid; ring = [(round((x - c.x) * 10), round((z - c.y) * 10)) for x, z in b['q'].exterior.coords[:-1]]
            if Polygon(ring).exterior.is_ccw: ring = ring[::-1]
            rows.append([round(c.x * 10), round(c.y * 10), round(b['base'] * 10), roofs.index(b['roof']), [v for p in ring for v in p],
                         [[p[0], p[1], p[2], fronts.index(p[3]), tones.index(p[4]), tones.index(p[5]), p[6], p[7], *([p[8]] if len(p) > 8 else []), *([fronts.index(p[9])] if len(p) > 9 else [])] for p in b['parts']]])
    walls = [[k, h, [round(v, 1) for p in ps for v in p]] for k, h, ps in looks.FENCES]
    for r in overture('theme=base/type=infrastructure', 'infra.pkl'):
        if r['class'] in ('wall', 'fence'):
            g = wkb.loads(r['geometry'])
            e = local(np.array(g.coords)[:, :2]) if g.geom_type == 'LineString' else None
            # The pony paddock has post-and-rail fences, which belong to the last stretch.
            if e is not None and -1700 < e[:, 0].min() and e[:, 0].max() < 1200 and -800 < e[:, 1].min() and e[:, 1].max() < 1900 and not (-725 < e[0, 0] < -500 and -600 < e[0, 1] < -300):
                walls.append(['render' if r['class'] == 'wall' else 'mesh', 1.8, [round(float(v), 1) for v in LineString(e).simplify(.5).coords for v in v]])
    # ------------------------------------------------------------ gardens
    # Shrubs and trees between the houses: every top in the 1 m survey of heights, and where that is empty but the picture of this October
    # is clearly green, a young tree or a bush. Reeds, lawns and paddocks are none of these, so only ground close to a building counts.
    chm = heights(-1760, 300, -900, 1920, 'canopy-lake.npy').astype(float) / 10
    im = Image.new('1', chm.shape[::-1]); d = ImageDraw.Draw(im)
    for b in every:
        d.polygon([(x + 1760, z + 900) for x, z in b['q'].exterior.coords], fill=1)
    near_house = nd.distance_transform_edt(~np.array(im))
    im = Image.new('1', chm.shape[::-1]); d = ImageDraw.Draw(im)
    for e in roads(refs):
        d.line([(x + 1760, z + 900) for x, z in e], fill=1, width=7)
    street = np.array(im); soft = nd.gaussian_filter(chm, .8)
    j, i = np.where((soft == nd.maximum_filter(soft, 5)) & (chm > 1.2) & (near_house > 1) & (near_house < 18) & ~street)
    garden = [(x - 1760 + .5, z - 900 + .5, float(np.clip(chm[z, x] * 1.1, 1.4, 18)), 0) for z, x in zip(j, i)]
    taken = nd.distance_transform_edt(~(chm > 1.2)); rng = np.random.default_rng(3)
    for z in range(-895, 1915, 10):
        for x in range(-1755, 295, 10):
            c = look(x, z); v = (c[3] - c[0]) / (c[3] + c[0])
            if v < .25: continue
            for _ in range(1 + (v > .29) + (v > .38)):
                for _ in range(8):  # a free spot in this square of the picture, against a wall rather than out on the lawn
                    a, b = x + rng.uniform(-5, 5), z + rng.uniform(-5, 5); p = int(b + 900), int(a + 1760)
                    if .9 < near_house[p] < 7 and not street[p] and taken[p] > 2.5:
                        garden.append((a, b, float(rng.uniform(1.4, 3.4) + 4.5 * max(0, v - .27) / .3), 0)); taken[p[0] - 2:p[0] + 3, p[1] - 2:p[1] + 3] = 0
                        break
    garden += [(x, z, h, k) for x, z, h, k in looks.GROWN]
    garden = [g for g in garden if min(line_.distance(Point(g[:2])) for line_ in line) > 9 and min(math.hypot(g[0] - e[0], g[1] - e[1]) for e in RUNS_MIDS) < 640]
    print(len(garden), 'garden trees and shrubs')
    out = dict(roofs=list(looks.ROOF_TONES.values()), metal=[k in looks.METAL for k in roofs], walls=list(looks.WALL_TONES.values()), names=tones,
               houses=whole(np.array(flat)), blocks=rows, fences=walls, lights=looks.LIGHTS, plants=looks.PLANTS, cars=looks.CARS, bricks=[tones.index(k) for k in looks.BRICKS],
               gardens=whole(np.array([[round(x * 10), round(z * 10), round(h * 10) | k << 8] for x, z, h, k in garden]).ravel()),
               lie=dict(x=Ground.X0, z=Ground.Z0, step=Ground.STEP, nx=Ground.NX, h=whole(np.clip(ground.a * 10, 0, 255), 'u1')),
               seen={n: [whole([order[k] for k in v], '<u2'), whole(np.clip(np.hypot(*(mids[v] - RUNS[n][1]).T) / 8, 0, 255), 'u1'), whole((dim[n] + 4) * 4, 'u1')] for n, v in seen.items()})
    f = DATA / 'town.json'
    f.write_text(json.dumps(out, separators=(',', ':')))
    print(f'{f.stat().st_size // 1024} KB, {sum(k < len(houses) for k in used)} houses, {len(rows)} blocks, {len(walls)} fences')
    return every, seen, near


def roads(refs):
    return [e for p, e in features(refs / 'maps', 'roads.geojson') if p.get('class') in ('residential', 'unclassified', 'tertiary', 'secondary', 'service', 'living_street')]


if __name__ == '__main__':
    main(Path(sys.argv[1]), sys.argv[2])
