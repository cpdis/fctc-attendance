"""Bundle one self-contained Wednesday lap. No reference photos enter the build."""
import base64
import csv
from datetime import datetime
from decimal import Decimal
import json
from pathlib import Path
import subprocess

out = Path(__file__).resolve().parent
field = out.parent / 'field'
src = field / 'source'
repo = out.parents[2]

def data(path, mime):
    return 'data:' + mime + ';base64,' + base64.b64encode(path.read_bytes()).decode()

def summary():
    with (repo/'public/data/2026.csv').open(encoding='utf-8-sig') as f:
        rows = csv.reader(f)
        columns = next(r for r in rows if r[0]=='Date')
        plus = columns.index("+1's")
        roster = {n.removesuffix(' 👑'):dict(runs=0,km=Decimal(0),wed=0) for n in columns[5:plus]}
        runs = visits = guests = 0
        distance = Decimal(0)
        for r in rows:
            if not r[4] or Decimal(r[4])<=0:
                continue
            d = datetime.strptime(r[0]+'-2026','%a, %d-%b-%Y')
            if d > datetime(2026,12,14):
                continue
            runs += 1
            k = Decimal(r[4])
            guests += int(r[plus] or 0)
            count = int(r[plus] or 0)
            for member,v in zip(roster.values(),r[5:plus]):
                if v != 'x':
                    continue
                member['runs'] += 1
                member['wed'] += int(d.weekday()==2 and r[1].removesuffix(' 👑')=='Filament')
                member['km'] += k
                count += 1
            distance += k*count
            visits += count
    active = {n:v for n,v in roster.items() if v['runs']}
    markers = json.loads((src/'year.js').read_text().split('export const year=')[1])
    for i,(n,y) in enumerate(markers.items(),1):
        assert all(float(v)==y[key] for key,v in active[n].items())
        active[n]['marker']=i
    assert all(bool(v['wed']) == bool(v.get('marker')) for v in active.values())
    assert (runs,visits,guests,distance,len(active),len(markers)) == (155,1283,46,Decimal('13221.07'),31,29)
    print(runs,'runs,',visits,'visits,',guests,'guest visits,',distance,'km,',len(active),'runners,',len(markers),'markers')
    return dict(runs=runs,visits=visits,km=distance,guests=guests,people=active)

season = summary()
js = subprocess.check_output([repo/'node_modules/.bin/esbuild',src/'main.js','--bundle','--minify',
        '--define:WITH_FILAMENT=true','--format=esm','--target=es2022','--legal-comments=inline']).decode()
# Use exactly the same licensed textures as the standard lake build.
maps = {p.stem:data(p,'image/webp') for p in sorted((field/'encoded').glob('*.webp'))}
maps['fctcLogo']=data(src/'fctc-logo.jpg','image/jpeg')
css = (src/'lettering.css').read_text() + (src/'style.css').read_text() + (out/'source/club.css').read_text()
css = css.replace('fctc-logo.jpg',maps['fctcLogo'])
for font in ['mono','anton','archivo']:
    css = css.replace(font+'.woff2',data(src/(font+'.woff2'),'font/woff2'))
html = (src/'index.html').read_text().replace('<link rel="stylesheet" href="lettering.css"><link rel="stylesheet" href="style.css">','<style>'+css+'</style>')
html = html.replace('the full running trail at Herdsman Lake','the route from Filament Coffee around Herdsman Lake and back')
html = html.replace('Following the Herdsman trail…','Opening the blue doors…')
html = html.replace('<script type="module" src="main.js"></script>',(out/'source/club.html').read_text()+'<script type="module">window.localMaps='+json.dumps(maps)+';window.season='+json.dumps(season,default=float)+';\n'+js.replace('</script',r'<\/script')+'</script>\n<!--\n'+(field/'credits.txt').read_text().replace('--','- -')+'-->')
(out/'index.html').write_text(html)
print('Portable preview',len(html),'bytes')
