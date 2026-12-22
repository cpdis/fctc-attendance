"""Bake the first stretch: ground, water, canopy, light and tree positions, in metres.

Origin is the timber bridge on the eastern trail (-31.914825, 115.811812). +x is east, +z is south.
Inputs: the recorded Cup track, map layers (Overture/OSM) and Meta/WRI canopy heights.
Usage: python3 tools/bake.py <maps dir> <cup gpx>
"""
import base64, io, json, math, re, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.interpolate import splev, splprep
from shapely.geometry import LineString, Point, Polygon, shape

MAPS, CUP = Path(sys.argv[1]), Path(sys.argv[2])
OUT = Path(__file__).resolve().parents[1] / 'data'
LAT, LON = -31.914825, 115.811812
KX, KZ = 111320 * math.cos(math.radians(LAT)), 110860
HALF = 260
N = HALF * 2
rng = np.random.default_rng(1410)


def local(a):
    a = np.asarray(a, float)
    return np.c_[(a[:, 0] - LON) * KX, -(a[:, 1] - LAT) * KZ]


def features(name):
    for f in json.loads((MAPS / name).read_text())['features']:
        g = f['geometry']
        rings = {'LineString': [g['coordinates']], 'Polygon': g['coordinates'][:1],
                 'MultiPolygon': [p[0] for p in g['coordinates']]}.get(g['type'], [])
        for r in rings:
            yield f['properties'], local(np.array(r)[:, :2])


def canopy():
    """1 m canopy heights. Cached because the source tile is remote."""
    cache = OUT / 'canopy.npy'
    if not cache.exists():
        import rasterio
        from rasterio.windows import from_bounds
        url = ('https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/'
               'alsgedi_global_v6_float/chm/310302322.tif')
        r, c = 6378137, math.cos(math.radians(LAT))
        cx, cy = math.radians(LON) * r, r * math.asinh(math.tan(math.radians(LAT)))
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'), rasterio.open(url) as f:
            w = from_bounds(cx - HALF / c, cy - HALF / c, cx + HALF / c, cy + HALF / c, f.transform)
            np.save(cache, f.read(1, window=w, out_shape=(N, N),
                                  resampling=rasterio.enums.Resampling.average))
    return np.load(cache).astype(float)


# ---------------------------------------------------------------- path
cup = local([(float(b), float(a)) for a, b in
             re.findall(r'lat="([-\d.]+)" lon="([-\d.]+)"', CUP.read_text())])
near = np.where((np.abs(cup) < 300).all(1))[0]
run = cup[near[0]:near[-1] + 1]
# The deck is straight. The recorded track holds 270 degrees across it.
BRIDGE = dict(x0=16.5, x1=-6.5, z=3.9, width=2.7)
on = (run[:, 0] < 19) & (run[:, 0] > -7.5) & (np.abs(run[:, 1] - 3.9) < 6)
run[on, 1] = BRIDGE['z']
# Past the deck the trail swings right around a leaning trunk, as in the photographs.
last_on = np.where(on)[0][-1]
after = np.where((run[:, 0] < -4) & (run[:, 1] > -8) & (run[:, 1] < 3.9) & (np.arange(len(run)) > last_on))[0]
run = np.vstack([run[:last_on + 1], [[-9.2, 3.5], [-11.4, 1.4], [-12.8, -2], [-14, -5.6]], run[after[-1] + 1:]])
tck, _ = splprep(run.T, s=len(run) * .18)
fine = np.array(splev(np.linspace(0, 1, 6000), tck)).T
deck = (fine[:, 0] < 17.5) & (fine[:, 0] > -7) & (np.abs(fine[:, 1] - 3.9) < 6)
fine[deck, 1] += (BRIDGE['z'] - fine[deck, 1]) * .97
seg = np.r_[0, np.hypot(*np.diff(fine, axis=0).T).cumsum()]
at = lambda s: np.c_[np.interp(s, seg, fine[:, 0]), np.interp(s, seg, fine[:, 1])]
first = seg[np.hypot(*(fine - [118, 166]).T).argmin()]
last = seg[np.hypot(*(fine - [-92, -204]).T).argmin()]
print(f'stretch length {last - first:.0f} m')
path = at(np.arange(first - 70, last + 70, 1.0))
bridge_s = float(seg[np.hypot(*(fine - [5, 3.9]).T).argmin()] - first)

hide = next(e for p, e in features('roads.geojson')
            if p.get('class') == 'footway' and np.hypot(*(e - [-132, -107]).T).min() < 3)
hide = hide if np.hypot(*(hide[-1] - [-132, -107])) < 4 else hide[::-1]
join = path[np.hypot(*(path - hide[0]).T).argmin()]
hide = np.vstack([join, hide[1:]])
hl = np.r_[0, np.hypot(*np.diff(hide, axis=0).T).cumsum()]
htck, hu = splprep(hide.T, s=1, k=min(3, len(hide) - 1))
hide = np.array(splev(np.linspace(0, 1, int(hl[-1]) + 1), htck)).T
print('hide path', hl[-1], hide[0], hide[-1])

# ---------------------------------------------------------------- grids
gx, gz = np.meshgrid(np.arange(N) - HALF + .5, np.arange(N) - HALF + .5)


def distance(line):
    """Exact distance to a polyline, near it, in metres."""
    a, b = line[:-1], line[1:]
    d = np.full((N, N), 99.)
    for (ax, az), (bx, bz) in zip(a, b):
        i0, i1 = np.clip([int(min(ax, bx) + HALF - 16), int(max(ax, bx) + HALF + 16)], 0, N)
        j0, j1 = np.clip([int(min(az, bz) + HALF - 16), int(max(az, bz) + HALF + 16)], 0, N)
        if i0 >= i1 or j0 >= j1:
            continue
        x, z = gx[j0:j1, i0:i1] - ax, gz[j0:j1, i0:i1] - az
        dx, dz = bx - ax, bz - az
        t = np.clip((x * dx + z * dz) / max(1e-9, dx * dx + dz * dz), 0, 1)
        d[j0:j1, i0:i1] = np.minimum(d[j0:j1, i0:i1], np.hypot(x - t * dx, z - t * dz))
    return d


dpath = np.minimum(distance(path), distance(hide) + .45)

water = np.zeros((N * 2, N * 2), bool)
from PIL import ImageDraw
mask = Image.new('1', (N * 2, N * 2))
draw = ImageDraw.Draw(mask)
for p, e in features('water.geojson'):
    if p.get('class') in ('lake', 'water', 'pond', 'wetland') and len(e) > 3:
        draw.polygon([((x + HALF) * 2, (z + HALF) * 2) for x, z in e], fill=1)
water = np.array(mask)
wob = nd.gaussian_filter(rng.normal(size=water.shape), 7) * 55
sdf = (nd.distance_transform_edt(~water) - nd.distance_transform_edt(water)) / 2
sdf = nd.gaussian_filter(sdf, 3) + wob * .35
sdf = sdf[::2, ::2]
# Stop the lake where the tree belt stands on dry ground.
chm = canopy()

# A shallow creek passes under the deck and reaches the lake to the south-west.
creek = np.array([[34, -58], [22, -34], [11, -14], [5.5, 4], [1, 22], [-4, 42], [-6, 62], [-17, 80], [-30, 92]], float)
ck, _ = splprep(creek.T, s=0)
creek = np.array(splev(np.linspace(0, 1, 160), ck)).T
dcreek = distance(creek) - (2.4 + .9 * np.sin(gx * .31) * np.sin(gz * .23))
wet = np.minimum(sdf, dcreek)

# ---------------------------------------------------------------- ground
bumps = nd.gaussian_filter(rng.normal(size=(N, N)), 5) * 3.2 + nd.gaussian_filter(rng.normal(size=(N, N)), 1.6) * .22
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
bank = -.75 + 1.25 * smooth(-3.5, 3.2, wet) + .35 * smooth(3, 40, wet)
ground = bank + bumps * smooth(0, 6, wet) * .8
trail = .56 + .1 * np.sin(gx * .021) * np.cos(gz * .017)
keep = smooth(1.5, 5.5, dpath)
over_deck = (gx < 15) & (gx > -5.2) & (np.abs(gz - 3.9) < 5)
flat = np.where(over_deck, ground, trail - .05 * smooth(0, 1.4, dpath))
ground = np.where(over_deck, ground, flat * (1 - keep) + ground * keep)
ground = nd.gaussian_filter(ground, .7)

# ---------------------------------------------------------------- roads and buildings
from PIL import ImageDraw as ID
roads = [e for p, e in features('roads.geojson')
         if p.get('class') in ('secondary', 'tertiary', 'residential', 'primary', 'unclassified', 'service')
         and (np.abs(e) < 330).all(1).any()]
main_roads = [(p.get('class'), e) for p, e in features('roads.geojson')
              if p.get('class') in ('secondary', 'tertiary', 'residential', 'primary', 'unclassified')
              and (np.abs(e) < 330).all(1).any()]
blocks = []
for p, e in features('footprints.geojson'):
    c = e.mean(0)
    if np.hypot(*c) < 420 and Polygon(e).is_valid and Polygon(e).area > 90:
        blocks.append((float(p.get('height') or 7.5 + (abs(int(c[0] * 7)) % 3)), Polygon(e).simplify(.6)))

# ---------------------------------------------------------------- sun, 14 October 2026
def sun(minute):
    import datetime as D
    t = D.datetime(2026, 10, 14) + D.timedelta(hours=-8, minutes=minute)
    d = (t - D.datetime(2000, 1, 1, 12)).total_seconds() / 86400
    g = math.radians(357.529 + .98560028 * d)
    l = math.radians(280.459 + .98564736 * d + 1.915 * math.sin(g) + .02 * math.sin(2 * g))
    e = math.radians(23.439)
    ra, dec = math.atan2(math.cos(e) * math.sin(l), math.cos(l)), math.asin(math.sin(e) * math.sin(l))
    h = math.radians((280.46062 + 360.98564737 * d + LON) % 360) - ra
    a = math.radians(LAT)
    alt = math.asin(math.sin(a) * math.sin(dec) + math.cos(a) * math.cos(dec) * math.cos(h))
    az = math.atan2(-math.sin(h), math.tan(dec) * math.cos(a) - math.sin(a) * math.cos(h))
    return math.degrees(az) % 360, math.degrees(alt)


# 5:30 start, 6:15 per km, the bridge is about 6.7 km from Filament's door.
clock = 330 + 6.7 * 6.25
az, alt = sun(clock)
rise = next(m / 4 for m in range(1200, 1500) if sun(m / 4)[1] > -.83)
print(f'bridge at {int(clock // 60)}:{int(clock % 60):02d}, sun azimuth {az:.1f}, altitude {alt:.1f}, '
      f'sunrise {int(rise // 60)}:{int(rise % 60):02d}')
S = np.array([math.sin(math.radians(az)) * math.cos(math.radians(alt)), math.sin(math.radians(alt)),
              -math.cos(math.radians(az)) * math.cos(math.radians(alt))])

# ---------------------------------------------------------------- light through the canopy
top = nd.gaussian_filter(np.minimum(chm, 17), 1.2)
top *= smooth(1.2, 2.6, dpath) * .35 + .65
solid = np.zeros((N, N))
im = Image.new('F', (N, N)); d = ID.Draw(im)
for h, poly in blocks:
    d.polygon([(x + HALF, z + HALF) for x, z in poly.exterior.coords], fill=h)
solid = np.array(im)


def density(y, t):
    """Leaf and stem density per metre at height y under canopy top t."""
    rel = y / np.maximum(t, .5)
    crown = np.clip((rel - .4) / .2, 0, 1) * np.clip((1.02 - rel) / .12, 0, 1)
    return np.where(t > 2.5, .008 + .15 * crown, 0)


def march(y0, v, steps, dt):
    tr = np.zeros((N, N)); hit = np.zeros((N, N), bool)
    jj, ii = np.mgrid[0:N, 0:N].astype(float)
    for k in range(steps):
        s = (k + .5) * dt
        x, z, y = ii + v[0] * s, jj + v[2] * s, y0 + v[1] * s
        t = nd.map_coordinates(top, [z, x], order=1, mode='constant')
        b = nd.map_coordinates(solid, [z, x], order=0, mode='constant')
        tr += density(y, t) * dt
        hit |= b > y
    return np.exp(-tr) * ~hit


sun_t = [march(y, S, 90, 2.) for y in (.8, 4., 8.)]
dirs = [(a, e) for e, n in ((18, 6), (40, 6), (68, 4)) for a in np.arange(n) * 360 / n + e]
sky = np.zeros((N, N)); weight = 0
for a, e in dirs:
    v = np.array([math.cos(math.radians(a)) * math.cos(math.radians(e)), math.sin(math.radians(e)),
                  math.sin(math.radians(a)) * math.cos(math.radians(e))])
    w = math.sin(math.radians(e)) * math.cos(math.radians(e)) * (1 if e < 60 else 1.2)
    sky += w * march(.4, v, int(17 / v[1] / 1.4) + 1, 1.4); weight += w
sky /= weight
print('sky seen from the trail', np.percentile(sky[dpath < 1], [5, 50, 95]).round(2),
      'sun', [np.percentile(t[dpath < 1], [5, 50, 95]).round(2).tolist() for t in sun_t])

# ---------------------------------------------------------------- trees
trees = []
cells = {}


def free(x, z, r):
    c = int(x // 4), int(z // 4)
    for i in range(c[0] - 2, c[0] + 3):
        for j in range(c[1] - 2, c[1] + 3):
            for q in cells.get((i, j), ()):
                if (q[0] - x) ** 2 + (q[1] - z) ** 2 < max(r, q[2] * .8) ** 2:
                    return False
    return True


def add(x, z, h, kind, r):
    trees.append((x, z, h, kind))
    cells.setdefault((int(x // 4), int(z // 4)), []).append((x, z, r))


# The trees that frame the deck are placed by hand from the photographs, in the scene code.
HAND = [(15.6, 6.1), (11, 7.6), (10.9, .1), (9.9, -.7), (-7.6, .7)]
for h in HAND:
    cells.setdefault((int(h[0] // 4), int(h[1] // 4)), []).append((*h, 2.4))
for _ in range(400000):
    x, z = rng.uniform(-HALF + 1, HALF - 1, 2)
    i, j = int(x + HALF), int(z + HALF)
    h, p, w = top[j, i], dpath[j, i], wet[j, i]
    if h < 2.6 or p < 1.75 or w < .15 or solid[j, i] > 0:
        continue
    if p < 2.6 and rng.random() < .55:
        continue
    r = 2.3 if p < 14 else 3.1 if p < 36 else 4.6
    # Trunks stay clear of the approach and the deck itself.
    if abs(z - 3.9) < 2.6 and -8 < x < 21:
        continue
    if not free(x, z, r):
        continue
    tall = h > 13 or (h > 11 and rng.random() < .25)
    add(x, z, min(17, max(3.2, chm[j, i] * rng.uniform(.82, 1.08))), 1 if tall and rng.random() < .55 else 0, r)
trees = np.array(trees)
print(len(trees), 'trees,', int(trees[:, 3].sum()), 'gums;',
      int((nd.map_coordinates(dpath, [trees[:, 1] + HALF, trees[:, 0] + HALF], order=1) < 20).sum()), 'within 20 m')

# ---------------------------------------------------------------- write
q = lambda a, lo, hi: np.clip(np.rint((a - lo) / (hi - lo) * 255), 0, 255).astype('uint8')
h16 = np.clip(np.rint((ground + 2) / 6 * 65535), 0, 65535).astype(int)


def png(*ch):
    b = io.BytesIO(); Image.fromarray(np.dstack(ch)).save(b, 'PNG', optimize=True)
    return base64.b64encode(b.getvalue()).decode()


out = dict(
    half=HALF, clock=round(clock, 2), sun=[round(az, 2), round(alt, 2)], sunrise=rise,
    start=70, end=round(float(last - first) + 70, 1), bridgeAt=round(bridge_s + 70, 1), bridge=BRIDGE,
    path=[[round(float(v), 2) for v in p] for p in path], hide=[[round(float(v), 2) for v in p] for p in hide],
    creek=[[round(float(v), 1) for v in p] for p in creek[::4]],
    roads=[[c, [[round(float(v), 1) for v in p] for p in e]] for c, e in main_roads],
    blocks=[[h, [[round(v, 1) for v in p] for p in poly.exterior.coords]] for h, poly in blocks],
    trees=base64.b64encode(np.rint(trees * [50, 50, 100, 1]).astype('<i2').tobytes()).decode(),
    maps=dict(place=png(q(dpath, 0, 12.75), q(chm, 0, 25.5), q(wet, -12.75, 12.75)),
              ground=png((h16 >> 8).astype('uint8'), (h16 & 255).astype('uint8'), q(sky, 0, 1)),
              sun=png(*[q(t, 0, 1) for t in sun_t])))
(OUT / 'stretch.json').write_text(json.dumps(out, separators=(',', ':')))
print('stretch.json', (OUT / 'stretch.json').stat().st_size // 1024, 'KB')

# ---------------------------------------------------------------- horizon, seen from the lake shore
def horizon():
    cache = OUT / 'canopy-far.npy'
    R = 3200
    if not cache.exists():
        import rasterio
        from rasterio.windows import from_bounds
        url = ('https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/'
               'alsgedi_global_v6_float/chm/310302322.tif')
        r, c = 6378137, math.cos(math.radians(LAT))
        cx, cy = math.radians(LON) * r, r * math.asinh(math.tan(math.radians(LAT)))
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'), rasterio.open(url) as f:
            w = from_bounds(cx - R / c, cy - R / c, cx + R / c, cy + R / c, f.transform)
            np.save(cache, f.read(1, window=w, out_shape=(1280, 1280), boundless=True, fill_value=0,
                                  resampling=rasterio.enums.Resampling.max))
    h = np.load(cache).astype(float)
    a = np.radians(np.arange(720) / 2)
    d = np.arange(250, 3000, 5.)
    x, z = -30 + np.sin(a)[:, None] * d, -30 - np.cos(a)[:, None] * d
    t = nd.map_coordinates(h, [(z + R) / 5, (x + R) / 5], order=0, mode='constant')
    e = (t - 1.6) / d
    k = e.argmax(1)
    return [[round(float(e[i, k[i]]) * 1000, 1), int(d[k[i]])] for i in range(720)]


out['horizon'] = horizon()
(OUT / 'stretch.json').write_text(json.dumps(out, separators=(',', ':')))
print('horizon milliradians', np.percentile([v[0] for v in out['horizon']], [5, 50, 95]))
