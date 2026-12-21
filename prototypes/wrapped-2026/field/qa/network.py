"""Rebuild the trail context with Shapely 2.1+ and the pinned Overture release.

Use the same local metres as the renderer. Positions on a side trail are
independent of the smoothed camera distance. Keep all measurements in GPX metres.
"""
from pathlib import Path
from park_sites import collect
import json,math,sys,csv
import subprocess
import numpy as np
import shapely as g
from shapely.ops import substring,nearest_points

qa=Path(__file__).resolve().parent
src=qa.parent/'source'
data=Path(sys.argv[1])
atlas=json.loads((qa/'atlas-data.json').read_text())
samples=np.array(json.loads((qa/'positions.json').read_text())['model'])
pins={i:(x,z) for i,s,x,z,*_ in json.loads((qa/'observations.json').read_text())}
track=g.LineString(samples[:,1:])
def pt(s):
    return np.array([np.interp(s,samples[:,0],a) for a in samples.T[1:]])
def side(s):
    a,b=pt(s+2)-pt(s-2)
    return np.array([-b,a])/math.hypot(a,b)
def parallel(a,b,d):
    return g.LineString([pt(s)+side(s)*d for s in np.linspace(a,b,int((b-a)/2)+1)])
def trace(pts):
    return g.LineString(pts)
def points(l):
    return np.round(g.get_coordinates(l),2).tolist()
def lines(l):
    return [x for x in g.get_parts(l) if x.geom_type in ('LinearRing','LineString') and x.length>.12]
def strips(l):
    return [points(x.simplify(.055)) for x in lines(l) if x.length>.42]
def shells(shape):
    out=[]
    for p in g.get_parts(shape.simplify(.075)):
        if p.geom_type=='Polygon' and p.area>.15:
            out.append([points(p.exterior)]+[points(r) for r in p.interiors])
    return out
def project(k):
    for f in json.loads((data/(k+'.geojson')).read_text())['features']:
        if f['properties']['class'] in ('drain','water','basin','lake','playground'):
            yield f['properties']['class'],g.transform(g.geometry.shape(f['geometry']),lambda a:(a-[115.79615,-31.91933])*[94380,-111195])
def join(items):
    return g.union_all(items,grid_size=.01)
zone=track.simplify(.5).buffer(229)
sites,publicLots=collect(data,zone,track)
near=track.simplify(.3).buffer(78)
close=track.simplify(.2).buffer(43)
roads=[(w,trace(l),n) for w,l,n in atlas['roads']]
walk=[(t,trace(l),n) for t,l,n in atlas['trails']]
# The route mesh already draws these paths. A GPS drift of even three
# metres would produce a second, parallel track if we painted them again.
run={5,16,17,18,36,104,172,173,174,177,188,234}
assert walk[234][2]=='Jon Sanders Drive Shared Path' and walk[19][0]=='paved' and len(walk)==308
paths=[]
for i,(t,l,n) in enumerate(walk):
    if i in run:continue
    if i==247:
        l=substring(l,0,l.project(g.Point(pt(6390))))
    if i in (8,19,35,97,98,99,105,122,131,140,169,175,178,191,246,247,249,250):
        xy=list(l.coords)
        for j in [0,-1]:
            p=g.Point(xy[j])
            if p.distance(track)<7.2:xy[j]=nearest_points(track,p)[0].coords[0]
        l=trace(xy)
    if i==191:
        # Field 2. The spur remains alongside the inner carriageway.
        l=trace([pt(5349),*l.coords[1:]])
    if i==8:l=trace([pt(645),*l.coords[1:]])
    if i==19:l=trace([pt(538),*l.coords[1:]])
    if i==178:l=trace([pt(4122),*l.coords[1:]])
    for part in lines(l.intersection(zone)):
        paths.append((i,t,part,n))
# The mapped road axes are retained. Where the shared path touches the
# kerb, join the shoulder to its outer edge rather than moving the GPX.
paved=[l.buffer(w/2,quad_segs=4) for w,l,n in roads if zone.intersects(l)]
arteries=join([l.buffer(w/2+.32) for w,l,n in roads if n=='Jon Sanders Drive'])
aprons=[]
for l in [parallel(6785,7262,1.54),parallel(5290,5347,1.53)]:
    # Fill between the near edge and its projection on the carriageway.
    last=None
    for a in l.segmentize(2).coords:
        b=nearest_points(arteries,g.Point(a))[0]
        if b.distance(g.Point(a))>12:
            last=None
            continue
        c=np.array(b.coords[0])
        d=c-np.array(a)
        c=c+d*.28/max(.01,np.linalg.norm(d))
        if last:aprons.append(g.Polygon([last[0],last[1],c,a]).buffer(0))
        last=(a,c)
# Pull the eastern path tight to the same road across its long straight.
for i,(num,t,l,n) in enumerate(paths):
    if num==191:
        coords=[l.coords[0]]
        for a in list(l.segmentize(6).coords)[1:-1]:
            b=nearest_points(arteries,g.Point(a))[0]
            if b.distance(g.Point(a))<12:
                delta=np.array(a)-b.coords[0]
                coords.append(np.array(b.coords[0])+delta*1.46/max(.05,np.linalg.norm(delta)))
            else:coords.append(a)
        paths[i]=(num,t,trace(coords+[l.coords[-1]]).simplify(.35),n)
# Parking aisles and perpendicular parking bays at Moondine Park, pin 22.
parks=[roads[i][1] for i in (725,726)]
lot=join([substring(parks[0],19,parks[0].length).buffer(7.5,cap_style='flat'),parks[1].buffer(7.5,cap_style='flat')])
# Exclude through paths from the car parks. The bays remain outside the trail.
extraLots=join(publicLots).difference(track.buffer(1.95))
street=join([*paved,*aprons,lot,extraLots]).intersection(zone)
# The median is mulch between the two carriageways. Do not extend across side junctions.
median=join([roads[i][1].buffer(10.9) for i in (943,922,912,801)]).intersection(
    join([roads[i][1].buffer(10.9) for i in (944,914,802)])).difference(street).intersection(zone)
# Keep the distinct lakes and islands. The large Herdsman outline also
# contains reeds and dry marsh, and is not a polygon of open water.
lakes=[];drains=[]
for kind,obj in project('water'):
    if not obj.intersects(zone):continue
    if kind=='drain':
        drains.append(obj)
        continue
    lakes.extend(p for p in g.get_parts(obj) if p.area<500000)
# Reconcile narrow channels and the close shore with observations 6, 12, 13, 20 and 23.
# Interpret the waterward limit of the bank. These widths are estimates.
def bank(a,b,start,limit):
    return g.Polygon([*parallel(a,b,start).coords,*reversed(parallel(a,b,limit).coords)]).buffer(0)
stream=trace([pt(4533)-side(4533)*31,pt(4533),pt(4533)+side(4533)*44,(1508.27,934.38)])
drains.append(stream)
water=join([*lakes,*[l.buffer(3.84) for l in drains],
    bank(7496,7778,-3.35,-39),bank(752,936,7.8,44),
    bank(1020,1210,-10,-17)]).intersection(zone)
# The causeway is a solid strip, except where it actually crosses a channel.
water=water.difference(street.buffer(.95)).difference(track.buffer(2.55))
sealed=[];earth=[]
for i,t,l,n in paths:
    hard=t in ('paved','paving_stones') or (t=='' and l.distance(street)<5)
    (sealed if hard else earth).append(l.buffer(1.26 if hard and (n or t=='paved') else .94,quad_segs=4))
# Add a suburban concrete footpath beyond the kerb where there is no
# mapped shared path. Stop before side streets and property corners.
homes=join([g.Polygon(r).buffer(.42) for r,*_ in atlas['blocks'] if near.intersects(g.Polygon(r))])
extra=[]
skip=join([street.buffer(1.4),track.buffer(3.6),homes,join(sealed+earth).buffer(1.35),water,median])
for w,l,n in roads:
    if not n or w<6 or w>7.5 or not near.intersects(l):continue
    for sign in [-1,1]:
        for path in lines(l.offset_curve(sign*(w/2+2.49)).intersection(near).difference(skip)):
            if path.length>10:extra.append(path.buffer(.83,cap_style='flat'))
walkways=join(sealed)
tracks=join(earth)
sidewalk=join(extra)
# Kerbs follow the union boundary so they never close a street across a junction.
kept=join([l.buffer(w/2+1.21) for w,l,n in roads if w>=6]+[lot.buffer(.4),extraLots.buffer(.4)])
edges=street.boundary.intersection(near).intersection(kept.union(join(aprons).buffer(.5)))
ramps=join([walkways,tracks,track.buffer(1.73)]).buffer(.47)
for shared in [parallel(6785,7262,1.58),parallel(5290,5347,1.53),next(l for i,t,l,n in paths if i==191)]:
    ramps=ramps.difference(shared.buffer(1.62))
kerbs=strips(edges.difference(ramps))
# Car spaces follow the kerb, never the running line or a junction.
poles=[];cars=[];marks=[];used=[];paint=[]
def pose(l,u,d):
    v=np.array(l.interpolate(u+.55).coords[0])-l.interpolate(u-.55).coords[0]
    v/=max(.001,np.linalg.norm(v))
    loc=np.array(l.interpolate(u).coords[0])+np.array([-v[1],v[0]])*d
    return g.Point(loc),math.atan2(v[1],v[0])
walls=join([walkways,tracks,sidewalk,homes,water])
for i,(w,l,n) in enumerate(roads):
    if not n or w<6 or not l.intersects(near):continue
    if n=='Jon Sanders Drive' and w>8 and l.length>46:
        for u in np.arange(4,l.length-3,9):
            p,a=pose(l,u,0)
            if near.contains(p):paint.append([round(p.x,2),round(p.y,2),round(a,4)])
    for u in np.arange(11,l.length-4,36 if w>7 else 49):
        for sign in ([1,-1] if int(u)%2 else [-1,1]):
            d=w/2+.66
            p,a=pose(l,u,sign*d)
            if not near.contains(p) or p.distance(track)<2.58 or p.distance(street)<.28 or walls.distance(p)<.24:continue
            if any(p.distance(q)<24 for q in used):continue
            poles.append([round(p.x,2),round(p.y,2),round(a,4),sign,int(w>7)])
            used.append(p);break
    if w>7.5 or l.length<28:continue
    for j,u in enumerate(np.arange(12,l.length-10,17.3)):
        if (i+j)%5==0:continue
        sign=1 if (i+j)%3 else -1
        p,a=pose(l,u,sign*(w/2-1.25))
        if not near.contains(p) or p.distance(track)<4.4 or not .9<p.distance(street.boundary)<1.49 or p.distance(walls)<1.14:continue
        if any(p.distance(q)<6 for q in used):continue
        if any(q.distance(p)<r/2+2.6 for h,(r,q,_) in enumerate(roads) if h!=i and abs(p.x-q.bounds[0])<q.length+9):continue
        cars.append([round(p.x,2),round(p.y,2),round(a+(math.pi if sign>0 else 0),4)])
        used.append(p)
for l in [substring(parks[0],19,parks[0].length),parks[1]]:
    for sign in [-1,1]:
        for j,u in enumerate(np.arange(2,l.length-1,2.65)):
            p,a=pose(l,u,sign*4.89)
            if p.distance(track)<4.7 or p.distance(walls)<1.5:continue
            a+=sign*math.pi/2
            marks.append([round(p.x,2),round(p.y,2),round(a,4)])
            if (j+int(sign))%5 in (1,3) or (p.x<1301 and p.y<1059) or any(p.distance(q)<2.56 for q in used):continue
            cars.append(marks[-1]);used.append(p)
# Fit bays inside each lot. Reject spaces over paths, roads or adjacent cars.
axes=join([road.buffer(w/2) for w,road,_ in roads if road.intersects(zone)])
for area in publicLots:
    outline=list(area.minimum_rotated_rectangle.exterior.coords)
    start,finish=max(zip(outline,outline[1:]),key=lambda p:math.dist(*p))
    size=math.dist(start,finish)
    axis=np.subtract(finish,start)/size
    normal=np.array([-axis[1],axis[0]])
    half=area.minimum_rotated_rectangle.area/(2*size)
    for sign in ([-1,1] if half>7.7 else [1]):
        for j,t in enumerate(np.arange(-size/2+2.4,size/2-2,2.75)):
            p=g.Point(np.add(area.centroid.coords[0],axis*t+normal*sign*(half-3.2)))
            if not area.contains(p) or p.distance(area.boundary)<2.25 or p.distance(track)<5 or p.distance(walls)<1.7 or p.distance(axes)<1.7:continue
            bay=[round(p.x,2),round(p.y,2),round(math.atan2(axis[1],axis[0])+sign*math.pi/2,4)]
            marks.append(bay)
            if (j+sign)%7 in (0,1,4) and all(p.distance(q)>2.65 for q in used):
                used.append(p);cars.append(bay)
print('Park sites',len(sites['play']),'courts',len(sites['courts']),'additional parking areas',len(publicLots))
def clipped(shape):return shells(shape.intersection(zone))
result=dict(asphalt=clipped(street),concrete=clipped(sidewalk),walk=clipped(walkways),earth=clipped(tracks),water=clipped(water),mulch=clipped(median),
 kerbs=kerbs,lights=poles,cars=cars,lanes=paint,bays=marks)
(src/'network.js').write_text('// Local metres. See qa/network.py and credits.txt.\nexport const network='+json.dumps(result,separators=(',',':'))+'\n')
print('3D corridor: roads',sum(l.intersects(zone) for _,l,_ in roads),'side paths',len(set(x[0] for x in paths)),'drains',len(drains),'lamps',len(poles),'cars',len(cars),'kerbs (m)',round(sum(trace(x).length for x in kerbs)))
# Measure *across* the trail, not the closest point around a bend. No
# intersection within the measured corridor is blank, never zero metres.
rawRoad=join(paved)
rawWater=join(lakes+[l.buffer(3.84) for l in drains[:-1]])
for q in (street,rawRoad,water,rawWater):g.prepare(q)
def distance(ray,obj):
    if not obj.intersects(ray):return ''
    return round(g.Point(ray.coords[0]).distance(obj.intersection(ray)),1)
rows=[];rays=[]
for s in list(range(0,7992,5))+[7991.674]:
    p=pt(s)
    for name,sign in [('left',-1),('right',1)]:
        direction=sign*side(s)
        ray=trace([p,p+200*direction])
        rows.append([s,name,*np.round(p,2),*[distance(ray,obj) for obj in (rawRoad,street,rawWater,water)]])
        rays.append([*p,*direction])
# Use the same mesh as the walk. Keep both estimates so each change is auditable.
rendered=json.loads(subprocess.check_output(['node',qa/'waterline.mjs'],input=json.dumps(rays),text=True))
with (qa/'offsets.csv').open('w',newline='') as f:
    out=csv.writer(f)
    out.writerow(['GPX_m','side','east_m','south_m','road_vector_m','road_model_m','water_vector_m','water_bank_m','water_model_m','ray_east','ray_south'])
    for row,value,ray in zip(rows,rendered,rays,strict=True):
        out.writerow([*row,value,round(ray[2],7),round(ray[3],7)])
# Replace the false shed from note 5 by location, not by archive index.
atlas['blocks']=[b for b in atlas['blocks'] if g.Polygon(b[0]).distance(g.Point(pins[5]))>10]
atlas['drains']=[points(l) for l in drains]
atlas['paths']=[points(p.exterior) for p in g.get_parts(sidewalk)]
atlas['hardscape']=result['asphalt']
atlas['banks']=result['water']
atlas['sites']=sites
(qa/'street-plan.json').write_text(json.dumps(atlas,separators=(',',':')))
# Bake samples of the actual rendered shore. At run time, the habitat grid
# decides which banks carry reeds and which have open views.
shore=[]
for row,value,ray in zip(rows,rendered,rays,strict=True):
    if value is None or not 2.7<=value<=74:continue
    p=np.array(ray[:2])+value*np.array(ray[2:])
    shore.append([row[0],1 if row[1]=='right' else -1,*np.round(p,2),*np.round(ray[2:],3)])
(src/'shore-data.js').write_text('export const banks='+json.dumps(shore,separators=(',',':'))+'\n')
