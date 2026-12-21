"""Rebuild coarse vegetation masks from public rasters, independent of the Google comparison."""
from osgeo import gdal,osr
from pathlib import Path
import numpy as np
import math,json
gdal.UseExceptions()
gdal.SetConfigOption('GDAL_DISABLE_READDIR_ON_OPEN','EMPTY_DIR')
gdal.SetConfigOption('GDAL_HTTP_TIMEOUT','24')
base='https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/50/H/LK/2026/1/S2B_50HLK_20260105_0_L2A/'
wri='https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/310302322.tif'
def geo(x,z):
    return 115.79615+x/94380,-31.91933-z/111195
def window(url):
    ds=gdal.Open('/vsicurl/'+url)
    wgs=osr.SpatialReference()
    wgs.ImportFromEPSG(4326)
    wgs.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    transform=osr.CoordinateTransformation(wgs,ds.GetSpatialRef())
    inv=gdal.InvGeoTransform(ds.GetGeoTransform())
    def cell(x,z):
        pos=transform.TransformPoint(*geo(x,z))
        return tuple(map(math.floor,gdal.ApplyGeoTransform(inv,*pos[:2])))
    u,v=cell(-199,-169)
    w,h=cell(260,330)
    array=ds.GetRasterBand(1).ReadAsArray(u,v,w-u,h-v)
    def read(x,z,r=0):
        i,j=cell(x,z)
        box=array[j-v-r:j-v+r+1,i-u-r:i-u+r+1]
        assert box.size==(2*r+1)**2
        return float(np.percentile(box,75))
    return read
red,nir,tree=map(window,[base+'B04.tif',base+'B08.tif',wri])
rows=[]
for z in range(-130,281,10):
    line=[]
    for x in range(-140,211,10):
        a,b=nir(x,z),red(x,z)
        # Broad vegetation likelihood only. Mixed cells cannot distinguish
        # reeds from low scrub, or standing water beneath a tree.
        ndvi=(a-b)/max(1,a+b)
        mass=np.clip((a-580)/1650,0,1)*np.clip((ndvi-.06)/.26,0,1)
        line.append([round(tree(x,z,5)),round(10*mass)])
    rows.append(line)
out=Path(__file__).resolve().parent.parent/'source/cover-grid.js'
out.write_text('// WRI height (m), Sentinel-2 vegetation score (0–10). See credits.txt.\nexport const cover='+json.dumps(rows,separators=(',',':'))+'\n')
print(len(rows)*len(line),'cells')
for j,line in enumerate(rows):
    if j in [8,12,15,17,19,21]: print(j*10-130,''.join('X' if h>6 else 't' if h>=4 else 'v' if v>4 else '.' for h,v in line))
