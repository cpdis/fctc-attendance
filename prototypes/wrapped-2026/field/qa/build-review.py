from pathlib import Path
import csv,json,base64,math,re
qa=Path(__file__).resolve().parent
root=qa.parent
source=root/'review-app'
read=lambda f: (source/f).read_text()
page=read('index.html')
with (qa/'offsets.csv').open() as f:
    sides=list(csv.DictReader(f))
def values(row):
    return [float(row[i]) if row[i] else None for i in ('road_model_m','water_model_m')]
sections=[]
for left,right in zip(sides[::2],sides[1::2]):
    assert left['GPX_m']==right['GPX_m'] and (left['side'],right['side'])==('left','right')
    angle=math.atan2(float(right['ray_south']),float(right['ray_east']))
    sections.append([float(left['GPX_m']),float(left['east_m']),float(left['south_m']),*values(left),*values(right),round(angle,6)])
script='\n'.join([read('map.js'),read('offsets.js'),read('notes.js')]).replace('OFFSET_DATA',json.dumps(sections,separators=(',',':')))
loc=json.loads((qa/'positions.json').read_text())['model']
photos=[]
for k,url in json.loads((qa/'google-links.json').read_text()).items():
    zoom,m=map(int,k.split('-'))
    assert url.startswith('https://www.google.com/maps/embed?pb=') and 'key=' not in url
    d,lon,lat=[float(re.search('!'+s+'d([^!]+)',url)[1]) for s in '123']
    assert abs(d-441*2**(19-zoom))<3
    x,z=round((lon-115.79615)*94380,3),round((-31.91933-lat)*111195,3)
    assert math.dist((x,z),loc[m//2][1:])<.3
    photos.append(dict(s=m,c=[x,z],zoom=zoom,url=url))
script=script.replace('ATLAS_DATA',(qa/'street-plan.json').read_text()).replace('SATELLITE_DATA',json.dumps(photos)).replace('ROUTE_DATA',json.dumps(loc[::2]+[loc[-1]]))
survey=(root/'source/survey.js').read_text().split('atob("')[1].split('"')[0]
script=script.replace('COVER_GRID',survey)
logo='image/jpeg;base64,'+base64.b64encode((root/'source/fctc-logo.jpg').read_bytes()).decode()
css=read('style.css').replace('data:LOGO','data:'+logo).replace("url('","url('source/").replace("url('source/data:","url('data:")
page=page.replace('FIELD_STYLE',css).replace('FIELD_SCRIPT',script.replace('</script','<\\/script')).replace('WALK_URL','index.html')
(root/'field.html').write_text(page)
print(len(photos),'verified satellite centres.',len(page),'characters.')
