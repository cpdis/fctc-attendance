from pathlib import Path
import json
qa=Path(__file__).resolve().parent
read=lambda name:json.loads((qa/(name+'.json')).read_text())
positions,rows,maps,notes=map(read,('positions','transects','maps','stops'))
assert len(rows)==1599 and len(notes)==len(maps)==len(positions['sites'])==18
def classify(samples):
    if samples[0]>=4:return 0
    if samples[2]>.52:return 1
    if samples[1]>.45:return 2
    return 3
for site in positions['sites']:
    site['title'],site['notes']=notes[site['id']]
    site['url']=maps[site['id']]
    assert site['url'].startswith('https://www.google.com/maps/embed?pb=') and 'key=' not in site['url']
    site['hash']=site['id'] if site['id'] in ['inlet','deck','shore'] else 'm'+str(site['s'])
    site['zoom']=19 if site['ppm']>2 else 17
positions['strip']=[''.join(str(classify(values)) for _,left,right in rows for values in (left if side==0 else right)) for side in range(2)]
page=(qa/'compare.template').read_text()
(qa.parent/'compare.html').write_text(page.replace('POSITIONS',json.dumps(positions,separators=(',',':'),ensure_ascii=False)))
