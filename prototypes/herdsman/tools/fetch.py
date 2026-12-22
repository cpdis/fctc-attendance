"""Fetch the large open downloads that beyond.py reads, into data/cache (which is not kept in git).

Usage: python3 tools/fetch.py [ground] [colour] [map]    (all three if none is named; the map takes several minutes)

ground   Copernicus GLO-30 surface heights, every 30 m out to 9 km
colour   Sentinel-2 reflectances on 12 October 2026 (blue, green, red, near infrared), every 10 m out to 9 km
map      Overture Maps buildings and infrastructure (OpenStreetMap, Microsoft and others)
"""
import math, os, pickle, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np

CACHE = Path(__file__).resolve().parent.parent / 'data' / 'cache'
LAT, LON, R = -31.914825, 115.811812, 9000  # the timber bridge, and how far out to go
KX, KZ = 111320 * math.cos(math.radians(LAT)), 110860
DEM = 'https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_S32_00_E115_00_DEM/Copernicus_DSM_COG_10_S32_00_E115_00_DEM.tif'
S2 = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/50/H/LK/2026/10/S2B_50HLK_20261012_0_L2A/'
OVERTURE, BOX = 'overturemaps-us-west-2/release/2026-12-16.0/', (115.735, -31.985, 115.90, -31.84)


def ground():
    import rasterio
    from rasterio.windows import from_bounds
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'), rasterio.open(DEM) as f:
        part = from_bounds(LON - R / KX, LAT - R / KZ, LON + R / KX, LAT + R / KZ, f.transform)
        a = f.read(1, window=part, out_shape=(600, 600), resampling=rasterio.enums.Resampling.bilinear).astype(float)
    np.save(CACHE / 'ground30.npy', a)


def colour():
    import rasterio
    from rasterio.warp import transform
    from rasterio.windows import from_bounds
    from scipy import ndimage as nd
    at, out = np.arange(-R + 5, R, 10.), {}
    X, Z = np.meshgrid(at, at)
    u, v = (X + R) / (2 * R), (Z + R) / (2 * R)
    share = ((1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v)
    corner = [(x, z) for z in (-R, R) for x in (-R, R)]
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR'):
        for band in ('B02', 'B03', 'B04', 'B08'):
            with rasterio.open(S2 + band + '.tif') as f:
                e, n = transform('EPSG:4326', f.crs, [LON + x / KX for x, _ in corner], [LAT - z / KZ for _, z in corner])
                part = from_bounds(min(e) - 50, min(n) - 50, max(e) + 50, max(n) + 50, f.transform).round_offsets().round_lengths()
                a, back = f.read(1, window=part).astype('float32'), ~f.window_transform(part)
            # Over 18 km the picture's own grid is as good as straight, so its four corners place every point between them.
            c = [back * p for p in zip(e, n)]
            col, row = (sum(s * p[k] for s, p in zip(share, c)) for k in (0, 1))
            out[band] = nd.map_coordinates(a, [row - .5, col - .5], order=1, mode='nearest').astype('uint16')
    np.savez_compressed(CACHE / 's2.npz', **out)


def overture():
    import pyarrow.compute as pc, pyarrow.fs as fs, pyarrow.parquet as pq
    s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ.get('HTTPS_PROXY') or None)
    x0, y0, x1, y1 = BOX

    def hit(path):
        """Which parts of a file touch the box, from the ranges written at its end."""
        m = pq.ParquetFile(s3.open_input_file(path)).metadata
        names = [m.row_group(0).column(i).path_in_schema for i in range(m.num_columns)]
        ix = {k: names.index('bbox.' + k) for k in ('xmin', 'xmax', 'ymin', 'ymax')}
        st = lambda g, k: m.row_group(g).column(ix[k]).statistics
        return path, [g for g in range(m.num_row_groups) if st(g, 'xmin').min < x1 and st(g, 'xmax').max > x0 and st(g, 'ymin').min < y1 and st(g, 'ymax').max > y0]

    for theme, name, cols in (
            ('theme=buildings/type=building', 'buildings', ['id', 'geometry', 'bbox', 'height', 'num_floors', 'class', 'subtype', 'names', 'roof_shape', 'roof_color', 'facade_color', 'facade_material', 'roof_material', 'sources']),
            ('theme=base/type=infrastructure', 'infra', ['id', 'geometry', 'bbox', 'height', 'class', 'subtype', 'names', 'source_tags'])):
        files, out = [f.path for f in s3.get_file_info(fs.FileSelector(OVERTURE + theme)) if f.size], []
        with ThreadPoolExecutor(24) as pool:
            hits = [h for h in pool.map(hit, files) if h[1]]
        for path, groups in hits:
            a = pq.ParquetFile(s3.open_input_file(path)).read_row_groups(groups, columns=cols)
            b = a['bbox'].combine_chunks()
            out += a.filter(pc.and_(pc.and_(pc.greater(b.field('xmin'), x0), pc.less(b.field('xmax'), x1)),
                                    pc.and_(pc.greater(b.field('ymin'), y0), pc.less(b.field('ymax'), y1)))).to_pylist()
        pickle.dump(out, open(CACHE / f'{name}.pkl', 'wb'))
        print(name, len(out))


if __name__ == '__main__':
    CACHE.mkdir(parents=True, exist_ok=True)
    for name, get in (('ground', ground), ('colour', colour), ('map', overture)):
        if not sys.argv[1:] or name in sys.argv[1:]:
            get()
