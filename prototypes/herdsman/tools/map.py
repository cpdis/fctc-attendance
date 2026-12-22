"""The map card between stretches: shapes to draw the lake by hand from, small enough to send with the page.

Open water, reeds, roads, roofs and trees come from the map and the satellite picture, and the lap from the recorded Cup track with the
way out of the door and back. Places are whole metres from the timber bridge.
Usage: python3 tools/map.py <references dir> <cup gpx>
"""
import json, math, sys
from pathlib import Path
import numpy as np
from rasterio import Affine
from rasterio.features import shapes
from scipy import ndimage as nd
from shapely.geometry import shape
from lake import DATA, cup, features, heights, paint, satellite, whole
from stretches import APPROACH, JOIN, WALK

BOX, STEP = (-1760, 620, -960, 1960), 5
STRIDE = 10  # metres between points along the lap


def outlines(mask, smallest, loose):
    """Rings round the painted part, biggest first, holes as rings of their own."""
    t = Affine(STEP, 0, BOX[0], 0, STEP, BOX[2])
    rings = []
    for g, v in shapes(mask.astype('uint8'), mask=mask, transform=t):
        p = shape(g).simplify(loose)
        for r in [p.exterior, *p.interiors]:
            c = np.rint(np.array(r.coords)).astype(int)
            if len(c) > 3 and abs(np.dot(c[:-1, 0], c[1:, 1]) - np.dot(c[1:, 0], c[:-1, 1])) / 2 > smallest:
                rings.append(c)
    return sorted(rings, key=lambda c: -np.ptp(c, axis=0).prod())


def bake(refs, gpx):
    maps = refs / 'maps'
    x0, x1, z0, z1 = BOX
    w, h = (x1 - x0) // STEP, (z1 - z0) // STEP
    gx, gz = np.meshgrid(np.arange(w) * STEP + x0 + STEP / 2, np.arange(h) * STEP + z0 + STEP / 2)
    n = max(w, h)
    centre = (x0 / STEP + n / 2, z0 / STEP + n / 2)
    fill = lambda ps: paint(n, 1, centre, [np.asarray(p) / STEP for p in ps]).astype(bool)[:h, :w]
    named = lambda p: (p.get('names') or {}).get('primary') if isinstance(p.get('names'), dict) else p.get('names')

    lakes, wetland = [], []
    for p, e in features(maps, 'water.geojson'):
        k = p.get('class')
        if named(p) == 'Herdsman Lake' and np.ptp(e[:, 0]) > 1000:
            wetland.append(e)
        elif k in ('lake', 'pond', 'basin') or k == 'water' and named(p) != 'Herdsman Lake':
            lakes.append(e)
    nir, _ = satellite(refs, gx, gz)
    wild = fill(wetland)
    open_ = fill(lakes) | wild & (nd.gaussian_filter(nir, 1.6) < 1250)
    open_ = nd.gaussian_filter(open_.astype(float), 1.3) > .5
    reed = wild & ~open_

    # Roads as the map draws them, joined up where they can be.
    roads = []
    for p, e in features(maps, 'roads.geojson'):
        k = {'motorway': 2, 'primary': 2, 'secondary': 1, 'tertiary': 1, 'residential': 0}.get(p.get('class'))
        if k is None or not ((e[:, 0] > x0) & (e[:, 0] < x1) & (e[:, 1] > z0) & (e[:, 1] < z1)).any():
            continue
        from shapely.geometry import LineString
        c = np.rint(np.array(LineString(e).simplify(5).coords)).astype(int)
        roads.append([k, *c.ravel().tolist()])

    roofs = []
    for p, e in features(maps, 'footprints.geojson'):
        x, z = e.mean(0)
        if x0 < x < x1 and z0 < z < z1 and np.ptp(e, axis=0).prod() > 90:
            roofs.append([x, z, min(60, math.sqrt(np.ptp(e, axis=0).prod()))])
    far = heights(-3200, 3200, -3200, 3200, 'canopy-far10.npy', step=5., how='max').astype(float) / 10
    rng = np.random.default_rng(7)
    top = np.argwhere((far > 7) & (far == nd.maximum_filter(far, 7)))
    X, Z = top[:, 1] * 5 - 3200 + 2.5, top[:, 0] * 5 - 3200 + 2.5
    m = (X > x0) & (X < x1) & (Z > z0) & (Z < z1)
    trees = np.c_[X[m], Z[m], far[top[m, 0], top[m, 1]]]
    trees = trees[rng.permutation(len(trees))[:1100]]

    track, S = cup(gpx)
    at = lambda s: np.c_[np.interp(s, S, track[:, 0]), np.interp(s, S, track[:, 1])]
    way = np.array(APPROACH)
    q = np.r_[0, np.hypot(*np.diff(way, axis=0).T).cumsum()]
    walk = lambda s: np.c_[np.interp(s, q / q[-1] * WALK, way[:, 0]), np.interp(s, q / q[-1] * WALK, way[:, 1])]
    join = S[-1] - JOIN + WALK  # the Cup line closes here, a little short of where the way back to the door begins
    total = join + JOIN + WALK

    def place(m):
        return walk(np.minimum(m, WALK)) * (m <= WALK)[:, None] + at(np.clip(m + JOIN - WALK, 0, S[-1])) * ((m > WALK) & (m <= join))[:, None] \
            + at(np.clip(m - join, 0, JOIN)) * ((m > join) & (m <= join + JOIN))[:, None] + walk(np.clip(total - m, 0, WALK)) * (m > join + JOIN)[:, None]
    lap = place(np.arange(0, total, STRIDE))
    line = nd.gaussian_filter1d(lap, 1.2, axis=0, mode='nearest')
    line[0], line[-1] = lap[0], lap[-1]

    out = dict(box=BOX, stride=STRIDE, total=round(float(total)), lap=whole(line),
               water=[whole(r) for r in outlines(open_, 500, 6)], reeds=[whole(r) for r in outlines(reed, 1500, 8)],
               roads=[whole(np.array(r)) for r in roads], roofs=whole(np.array(roofs)), trees=whole(trees))
    f = DATA / 'map.json'
    f.write_text(json.dumps(out, separators=(',', ':')))
    print(f'map: {f.stat().st_size // 1024} KB, lap {total:.0f} m, {len(out["water"])} waters, {len(out["reeds"])} reed beds, {len(roads)} roads, {len(roofs)} roofs, {len(trees)} trees')


if __name__ == '__main__':
    bake(Path(sys.argv[1]), Path(sys.argv[2]))
