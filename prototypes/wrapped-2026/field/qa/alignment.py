"""Compare at the same distance on the recorded route, independently of map imagery."""
from pathlib import Path
from math import dist
from statistics import median
import json,re
from gpx import raw,at,great

qa=Path(__file__).parent
read=lambda name:json.loads((qa/(name+'.json')).read_text())
pos,links,rows=map(read,('positions','maps','transects'))
assert [p[:3] for p in raw]==pos['raw']
assert len(rows)==1599 and all(m==i*5 and len(left)==len(right)==6 for i,(m,left,right) in enumerate(rows))
assert all(len(v)==3 and v[0]>=0 and 0<=v[1]<=1 and 0<=v[2]<=1 for _,l,r in rows for v in l+r)
assert len(pos['sites'])==len(links)==18
for site in pos['sites']:
    link=links[site['id']]
    lat,lon=[float(re.search('!'+i+'d([^!]+)',link)[1]) for i in ('3','2')]
    assert great(lon,lat,site['lon'],site['lat'])<.3,site['id']
    assert 440<float(re.search('!1d([^!]+)',link)[1])<442 and 3.9<site['ppm']<4
gaps=sorted((dist((x,z),at(m)[1:3]),m) for m,x,z in pos['model'])
print(len(raw),'GPX points,',raw[-1][0],'m. Endpoint separation %.2f m.'%dist(raw[0][1:3],raw[-1][1:3]))
print(len(rows),'stations,',12*len(rows),'sample locations. 18 map centres and zoom checks PASS.')
print('Model offset from GPX at the same route distance,',len(gaps),'samples.')
print('Median %.2f m. 95th percentile %.2f m. Peak %.2f m at %.1f m.'%(median(a for a,_ in gaps),gaps[int(.95*len(gaps))][0],*gaps[-1]))
print('These are offsets from the GPX. They do not measure real trail accuracy.')
