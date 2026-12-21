import math,xml.etree.ElementTree as E,json
from pathlib import Path
def great(lon,lat,x,y):
    a=math.sin(math.radians((lat-y)/2))**2+math.cos(math.radians(lat))*math.cos(math.radians(y))*math.sin(math.radians((lon-x)/2))**2
    return 12742000*math.asin(math.sqrt(a))
nodes=E.parse(next((Path.home()/'Downloads').glob('Herdsman Loop*.gpx'))).findall('.//{*}trkpt')
s=0; raw=[]
for i,row in enumerate(nodes):
    lon,lat=map(float,[row.attrib['lon'],row.attrib['lat']])
    if i:s+=great(lon,lat,x,y)
    x,y=lon,lat
    raw.append([round(s,3),round((lon-115.79615)*94380,3),round((-31.91933-lat)*111195,3),float(row.findtext('{*}ele'))])
def at(n):
    for a,b in zip(raw,raw[1:]):
        if a[0]<=n<=b[0]:
            f=(n-a[0])/(b[0]-a[0])
            return [round(u+(v-u)*f,4) for u,v in zip(a,b)]
if __name__=='__main__':
    print(len(raw),s,raw[0],raw[-1], [r for r in raw if 1790<r[0]<1900])
    for i in range(0,7980,400): print(at(i))
    print('range',[(min(v),max(v)) for v in zip(*raw)])
