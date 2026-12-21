"""Collect small features that the general land-use and roads layers miss."""
from pathlib import Path
import json,math
import numpy as np
import shapely as g

def collect(data,zone,track):
    def items(name):
        for f in json.loads((data/(name+'.geojson')).read_text())['features']:
            kind=f['properties'].get('class')
            if kind not in {'playground','pitch','parking','fence','gate','bridge','viewpoint','bench','artwork','information'}:continue
            geom=g.transform(g.geometry.shape(f['geometry']),lambda a:(a-[115.79615,-31.91933])*[94380,-111195])
            if geom.intersects(zone):yield kind,geom
    def xy(obj):
        return np.round(g.get_coordinates(obj),2).tolist()
    # The first two columns identify the nearest footprint in the pinned release.
    # Width, depth, yaw and elevation describe the fitted play surface in metres.
    fits=[
        (83,302,'Maurice Hamer Park',13.1,7.25,-1.15,.27),
        (391,1027,'Lakeside Road',16.7,10.4,0,.15),
        (1892,547,'Herdsman Lake East',18.2,12.4,.28,.2),
        (1857,-187,'Glendalough',14.2,8.7,-1.01,.28)]
    plays=[];courts=[]
    def site(title,x,z,dimensions,source):
        return dict(title=title,x=round(x,2),z=round(z,2),size=dimensions,source=source)
    for kind,shape in items('land_use'):
        if kind not in ('playground','pitch'):continue
        c=shape.centroid
        if kind=='pitch':
            assert shape.area>520
            courts.append(site('Floreat Waters' if c.x<0 else 'Waterway Court',c.x,c.y,
                         [32,15,-math.pi/2,.64 if c.x<0 else .2],xy(shape)))
            continue
        x,z,name,*size=min(fits,key=lambda f:c.distance(g.Point(f[:2])))
        assert c.distance(g.Point(x,z))<2
        # The GPX cuts a corner of the park. Preserve 2 m each side of the camera.
        dx,dz={'Maurice Hamer Park':(-.91,.4),'Lakeside Road':(1.86,1.08)}.get(name,(0,0))
        plays.append(site(name,c.x+dx,c.y+dz,size,xy(shape)))
    assert len({p['title'] for p in plays})==len(fits) and len(courts)==2
    # DBCA describes a play area and sheltered picnic ground west of the car park.
    # No footprint in this release. Estimate its location in the clearing.
    plays.append(site('Popeye Lake',467,-1105,[23,14,.23,.32],[]))
    fixtures=[];parking=[]
    for kind,geom in items('infrastructure'):
        if kind=='parking':
            if geom.geom_type=='Polygon' and geom.distance(track)<155 and not (1260<geom.centroid.x<1350):
                parking.append(geom)
            continue
        if kind=='bridge' and geom.length<50:continue
        if kind=='fence' and geom.centroid.x<700:continue
        fixtures.append([kind,xy(geom.simplify(.25))])
    locations=dict(play=plays,courts=courts,fixtures=fixtures)
    out=Path(__file__).resolve().parents[1]/'source'/'sites.js'
    out.write_text('// Generated from park_sites.py. Local metres east and south.\nexport const sites='+json.dumps(locations,separators=(',',':'))+'\n')
    return locations,parking
