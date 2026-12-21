"""Rebuild the sampled canopy strip with NumPy and GDAL. This is a build tool only."""
from pathlib import Path
import json
import math
import numpy as np
from osgeo import gdal

# Meta and WRI, High Resolution Canopy Height Map, CC BY 4.0.
# https://datasets.wri.org/datasets/meta-tree-canopy-height
BASE = 'https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/'
source = Path(__file__).resolve().parent.parent/'source'
route = json.loads((source/'track.js').read_text().split('=')[1])
gdal.UseExceptions()
gdal.SetConfigOption('GDAL_DISABLE_READDIR_ON_OPEN','EMPTY_DIR')
gdal.SetConfigOption('GDAL_HTTP_TIMEOUT','25')
grid = gdal.Open('/vsicurl/'+BASE+'chm/310302322.tif')
ax, dx, _, ay, _, dy = grid.GetGeoTransform()

def pixel(x,z):
    # Invert the local east/south projection used to build track.js.
    lat, lon = math.radians(-31.91933-z/111195), math.radians(115.79615+x/94380)
    return (int((6378137*lon-ax)/dx),int((6378137*math.asinh(math.tan(lat))-ay)/dy))

def centre(m):
    a = next(i for i,v in enumerate(route) if v[0]>m)-1
    b,c = route[a:a+2]
    return np.array(b[1:3])+(np.array(c[1:3])-b[1:3])*(m-b[0])/(c[0]-b[0])

def left(m,d):
    v = centre(m+6)-centre(m-6)
    return centre(m)+np.array([v[1],-v[0]])*d/np.linalg.norm(v)

x0,y0 = pixel(-85,10)
x1,y1 = pixel(24,212)
a = grid.GetRasterBand(1).ReadAsArray(x0,y0,x1-x0,y1-y0)
def sample(m,d):
    i,j = pixel(*left(m,d))
    assert x0<=i<x1 and y0<=j<y1
    return int(a[j-y0,i-x0])

# Each band covers 4 m across the shore and a 5 m stretch along the route.
# Retain a robust upper height, not an inferred inventory of tree trunks.
rows=[]
for m in range(1892,2065,4):
    bands=[int(np.percentile([sample(m+t,d) for t in range(-2,3)
                              for d in range(start,start+4)],75)) for start in (3,7,11)]
    rows.append([m,*bands])
header='// Meta and WRI, CC BY 4.0. See credits.txt and qa/canopy.py.\n// GPX metres, then canopy height at 3–6, 7–10 and 11–14 m left.\n'
(source/'heights.js').write_text(header+'export const heights=[\n '+',\n '.join(map(json.dumps,rows))+'\n]\n')
print(len(rows),'cross sections')

# A second patch surrounds the outlet beside the 1.80 km viewpoint.
# A canopy cell can inform the broad mass of the trees, never a stem survey.
x0,y0=pixel(0,-55)
x1,y1=pixel(196,100)
a=grid.GetRasterBand(1).ReadAsArray(x0,y0,x1-x0,y1-y0)
def sample_site(x,z):
    i,j=pixel(x,z)
    return int(a[j-y0,i-x0])
patch=[]
for z in range(-48,93,5):
    patch.append([int(np.percentile([sample_site(x+u,z+v) for u in range(-2,3)
                        for v in range(-2,3)],75)) for x in range(10,191,5)])
header='// Estimated canopy heights in metres. Meta and WRI, CC BY 4.0. See credits.txt.\n// Grid starts at x=10, z=-48. Both axes use 5 m spacing.\n'
(source/'channel-grid.js').write_text(header+'export const grid=[\n '+',\n '.join(map(json.dumps,patch))+'\n]\n')
print(len(patch)*len(patch[0]),'outlet cells')
