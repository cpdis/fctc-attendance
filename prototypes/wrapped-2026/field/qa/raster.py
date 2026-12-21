"""Project two independent public sources onto the same 5 m grid. Keep the native Sentinel support at 10 m."""
from pathlib import Path
import numpy as np, json, base64
from osgeo import gdal,osr
from gpx import raw
out=Path(__file__).resolve().parents[1]/'source'
gdal.UseExceptions()
gdal.SetConfigOption('GDAL_DISABLE_READDIR_ON_OPEN','EMPTY_DIR')
gdal.SetConfigOption('GDAL_HTTP_TIMEOUT','45')
gdal.SetConfigOption('GDAL_HTTP_MAX_RETRY','2')
gdal.SetConfigOption('GDAL_NUM_THREADS','3')
base='https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/50/H/LK/2026/1/S2B_50HLK_20260105_0_L2A/'
tree='https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/310302322.tif'
west,north,step,width,height=-230,-1330,5,452,535
def sample(url,op):
    src=gdal.Open('/vsicurl/'+url)
    bounds=(115.79615+(west-2.5)/94380,-31.91933-(north-2.5+step*height)/111195,115.79615+(west-2.5+step*width)/94380,-31.91933-(north-2.5)/111195)
    ds=gdal.Warp('',src,format='MEM',width=width,height=height,dstSRS='EPSG:4326',outputBounds=bounds,resampleAlg=op,outputType=gdal.GDT_Float32)
    a=ds.ReadAsArray()
    print(url.split('/')[-1],a.shape,np.percentile(a,[0,1,5,50,98,100]),flush=True)
    return a
if __name__=='__main__':
    red=sample(base+'B04.tif','bilinear')
    nir=sample(base+'B08.tif','bilinear')
    heights=sample(tree,'q3')
    ndvi=(nir-red)/np.maximum(1,nir+red)
    # Dark near infrared and red returns indicate open water.
    # Separate sparse grass, reeds, scrub and elevated crowns in the renderer.
    wet=np.clip((1800-nir)/1250,0,1)*np.clip((1120-red)/580,0,1)
    veg=np.clip((ndvi-.07)/.52,0,1)*np.clip((nir-500)/1500,0,1)
    channel=lambda a:np.clip(np.rint(a*15),0,15).astype('uint8')
    pairs=np.stack((np.rint(np.clip(heights,0,30)),channel(veg)*16+channel(wet)),axis=-1).astype('uint8')
    code=base64.b64encode(pairs.tobytes()).decode()
    data=dict(west=west,north=north,step=step,width=width,height=height)
    (out/'survey.js').write_text('// Meta/WRI canopy and Copernicus Sentinel, see credits.txt\nexport const grid='+json.dumps(data)+'\nexport const bands=atob("'+code+'")\n')
    (out/'track.js').write_text('export const track = '+json.dumps(raw)+'\n')
