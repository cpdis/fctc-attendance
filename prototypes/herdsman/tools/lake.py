"""What the lake is baked from: the map, the recorded Cup track, tree heights and the satellite picture.

Places are metres east (x) and south (z) of the timber bridge on the eastern trail (-31.914825, 115.811812).
"""
import base64, io, json, math, re
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

DATA = Path(__file__).resolve().parents[1] / 'data'
LAT, LON = -31.914825, 115.811812
KX, KZ = 111320 * math.cos(math.radians(LAT)), 110860
CHM = ('https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/310302322.tif')
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))


def local(a):
    a = np.asarray(a, float)
    return np.c_[(a[:, 0] - LON) * KX, -(a[:, 1] - LAT) * KZ]


BORDER = 450


def beside(rings):
    """Which outlines have their middle within BORDER metres of the trail. Those are drawn by town.py, which asks the same question, and the others by beyond.py."""
    import zlib
    from shapely import distance, points
    from shapely.geometry import LineString, Polygon
    path = np.frombuffer(zlib.decompress(base64.b64decode(json.loads((DATA / 'lap.json').read_text())['path'])), '<i2').reshape(2, -1).T / 16
    return distance(LineString(path[::3]), points([Polygon(e).centroid.coords[0] for e in rings])) <= BORDER


def features(maps, name):
    for f in json.loads((maps / name).read_text())['features']:
        g = f['geometry']
        rings = {'LineString': [g['coordinates']], 'Polygon': g['coordinates'][:1],
                 'MultiPolygon': [p[0] for p in g['coordinates']]}.get(g['type'], [])
        for r in rings:
            yield f['properties'], local(np.array(r)[:, :2])


def cup(gpx):
    line = local([(float(b), float(a)) for a, b in re.findall(r'lat="([-\d.]+)" lon="([-\d.]+)"', gpx.read_text())])
    return line, np.r_[0, np.hypot(*np.diff(line, axis=0).T).cumsum()]


def heights(x0, x1, z0, z1, cache, step=1., how='average', kind='uint8', times=10):
    """Tree heights from the survey tile, kept in a file because the tile is remote."""
    cache = DATA / cache
    if not cache.exists():
        import rasterio
        from rasterio.windows import from_bounds
        r = 6378137
        X = lambda x: math.radians(LON + x / KX) * r
        Y = lambda z: r * math.asinh(math.tan(math.radians(LAT - z / KZ)))
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'), rasterio.open(CHM) as f:
            a = f.read(1, window=from_bounds(X(x0), Y(z1), X(x1), Y(z0), f.transform), boundless=True, fill_value=0,
                       out_shape=(int((z1 - z0) / step), int((x1 - x0) / step)), resampling=getattr(rasterio.enums.Resampling, how))
        np.save(cache, np.clip(np.rint(a * times), 0, 255).astype(kind))
    return np.load(cache)


# The satellite picture was fitted to the map by its shorelines. One pixel is 5 m.
SAT = (-1709.6, 5.008, -827.1, 4.985)


def satellite(refs, x, z):
    s = np.load(refs / 'terrain' / 'sat.npz')
    at = [(z - SAT[2]) / SAT[3], (x - SAT[0]) / SAT[1]]
    return [nd.map_coordinates(s[k].astype(float), at, order=1, mode='nearest') for k in ('nir', 'red')]


def png(*ch):
    b = io.BytesIO()
    Image.fromarray(np.dstack(ch) if len(ch) > 1 else ch[0]).save(b, 'PNG', optimize=True)
    return base64.b64encode(b.getvalue()).decode()


def paint(n, scale, centre, polygons, value=1, mode='1'):
    """Polygons in world metres, drawn on a square grid."""
    im = Image.new(mode, (n * scale, n * scale))
    d = ImageDraw.Draw(im)
    for p in polygons:
        p, v = p if isinstance(p, tuple) else (p, value)
        d.polygon([((x - centre[0] + n / 2) * scale, (z - centre[1] + n / 2) * scale) for x, z in p], fill=v)
    return np.array(im)


def whole(a, kind='<i2'):
    return base64.b64encode(np.rint(a).astype(kind).tobytes()).decode()
