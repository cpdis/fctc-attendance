"""Render a local proof page with direct links to the actual route and runner poses."""
from pathlib import Path
import json,html,math

qa=Path(__file__).resolve().parent
root=qa.parent
seasons=json.loads((root/'source/year.js').read_text().split('export const year=')[1])
notes=json.loads((qa/'stops.json').read_text())
sites=json.loads((qa/'sites.json').read_text())
tiles=[]
for k,m,*_ in sites:
    title,caption=notes[k]
    link=k if k in ('inlet','deck','shore') else 'm'+str(m)
    tiles.append(f'''<article id="{k}"><a href="index.html#{link}"><img alt="{title} in the 3D scene" src="eye-{k}.jpg" width="1100" height="642" loading="lazy"><small>{m/1000:.2f} km</small><h3>{title} ↗</h3></a><a class="map" href="field.html#m{m}">Review this stretch</a></article>''')
people=[]
for i,(name,r) in enumerate(seasons.items(),1):
    people.append(f'''<a href="index.html#runner{i}"><small>{i:02}</small><strong>{html.escape(name)}</strong><span>{(i-.5)*7.991674/29:.2f} km ↗</span></a>''')
page="""<!doctype html><html lang="en-AU"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>One lap, 29 stories · FCTC Wrapped 2026</title>
<style>
@font-face{font-family:Display;src:local("Parkly-Regular"),local("Parkly Regular"),url(source/anton.woff2)}
@font-face{font-family:Body;src:url(source/archivo.woff2);font-weight:100 900}
@font-face{font-family:Mono;src:url(source/mono.woff2)}
:root{--pink:#f693a9;--cream:#fff5e3;--line:#54423a}*{box-sizing:border-box}body{margin:0;background:#1d1714;color:var(--cream);font:17px/1.48 Body,sans-serif}
main,header,footer{width:min(1110px,92%);margin:auto}
header,footer{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:22px 0}
a{color:var(--pink);text-underline-offset:4px}a:hover{color:var(--cream)}
small,header,footer{font:13px/1.38 Mono,monospace;text-transform:uppercase}
header strong,small{color:var(--pink)}header a{font-weight:400}
h1,h2,h3{font:clamp(50px,8vw,98px)/1.05 Display,sans-serif;letter-spacing:.005em;text-transform:uppercase;margin:0}
h2{font-size:clamp(36px,5vw,58px)}
h3{color:var(--cream);font-size:clamp(24px,2.5vw,34px);margin:5px 0 10px}
.intro{position:relative;isolation:isolate;display:flex;align-items:end;min-height:490px;padding:4%;overflow:hidden;background:#35241c}
.intro img,.intro:before{inset:0;height:100%;width:100%;position:absolute;object-fit:cover;z-index:-2}
.intro:before{content:'';background:linear-gradient(85deg,#120f0cec 0%,#150f0cba 32%,transparent 80%);z-index:-1}
.intro p{max-width:390px;margin:14px 0 20px}
.start{display:inline-block;color:#1c1511;background:var(--pink);font-weight:750;padding:13px 20px;text-decoration:none;margin-right:18px}
.start:hover{background:var(--cream);color:#1c1511}
section{padding:38px 0;border-bottom:1px solid var(--line)}
section p{max-width:72ch;color:#decebe;margin:12px 0 20px}
.grid,.people{display:grid;grid-template-columns:repeat(3,1fr);gap:30px 18px}
article img{display:block;width:100%;height:auto;margin-bottom:14px}
article a:first-child{text-decoration:none;display:block}
article a:hover h3{color:var(--pink)}.map{font-size:15px}
.people{gap:0 28px}.people a{padding:12px 0;display:flex;align-items:center;gap:14px;border-bottom:1px solid var(--line);text-decoration:none}
.people a strong{color:var(--cream);font-size:20px}.people a span{color:#decbb9;font:13px Mono;margin-left:auto}
footer{color:#d7c5b6;padding:28px 0 50px}
@media(max-width:820px){.grid,.people{grid-template-columns:repeat(2,1fr)}.intro{min-height:426px}.intro p{max-width:330px}}
@media(max-width:550px){.intro{min-height:408px;padding:20px 15px}.intro:before{background:linear-gradient(0deg,#120f0c 0%,#120f0cb8 58%,transparent)}.grid,.people{grid-template-columns:1fr}h1{font-size:54px}header,footer{font-size:11px}.intro a{font-size:15px}.start{padding:12px 14px}section{padding:30px 0}article img{margin-bottom:9px}}
</style>
<header><strong>FCTC · Wrapped 2026</strong><a href="field.html#m5630">Field notes ↗</a></header>
<main>
<div class="intro"><img src="eye-inner.jpg" alt=""><div><h1>One lap<br>29 stories</h1>
<p>Follow 7.99 km around Herdsman Lake. Each timber marker introduces someone who ran a Wednesday at Filament.</p>
<a class="start" href="index.html">Start the lap ↗</a><a href="#runners">Find a runner</a></div></div>
<section><h2>Along the trail</h2><p>Choose a view to start there. Fast takes about five minutes before stops. Press Play to leave a marker or stay to explore a runner’s year.</p>
<div class="grid">TILES</div></section>
<section id="runners"><h2>The Wednesday crew</h2><p>Every pair of neighbours on the trail shared at least one Wednesday at Filament. The final clue leads back to the first runner.</p>
<div class="people">PEOPLE</div></section>
<section><h2>About this lap</h2><p>The scene follows the recorded GPX. It starts and ends near Jon Sanders Drive. The coffee warehouse and its approaches are still to come.</p>
<p>Open Field notes to compare the walk against satellite imagery and mark changes. Tree positions, reeds, water levels, buildings and the south bridge rails are estimates. The weather control previews three conditions at dawn.</p>
<a href="field.html#m1858">Check the western bridge ↗</a></section></main>
<footer><span>Year to 14 December 2026</span><a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></footer></html>"""
page=page.replace('TILES','\n'.join(tiles)).replace('PEOPLE','\n'.join(people))

views=json.loads((qa/'buildings/after/poses.json').read_text())
assert views==json.loads((qa/'buildings/before/poses.json').read_text())
def compare(k,m,yaw):
    look=round(-yaw*180/math.pi,4)
    def shot(v,label):
        link=f'qa/buildings/{v}/{k}.jpg'
        return f'<a href="{link}"><small>{label}</small><img class="proof" loading="lazy" src="{link}" alt="{m} m, {label}" width="1190" height="688"></a>'
    return f'''<div class="pair"><p><a href="index.html?look={look}#m{m}">{m/1000:.3f} km · Walk here ↗</a> &nbsp; <a href="field.html?map=streets&amp;look={look}#m{m}">Mark this view ↗</a></p>
    {shot('before','Before')}{shot('after','Now')}</div>'''
architecture="""<section id="architecture"><small>20 December 2026 · Walk update</small>
<h2>From the trail</h2>
<p>Look towards the flats near Moondine Park. Press Play to turn back towards the trail. Tap the outline to see the whole loop, then tap a stretch to jump there.</p>
<p><a class="start" href="index.html?look=76#m4908">Open the walk ↗</a> <a href="field.html?look=76#m4908">Mark this view ↗</a></p>
<div class="proofrow lead"><a href="buildings.jpg"><img class="proof" src="buildings.jpg" alt="Three views, matched before and after"></a>
<a href="safari-buildings.jpg"><img src="safari-buildings.jpg" class="proof" alt="Private lap in Safari on a simulated iPhone 17 Pro"></a></div>
<p>Each side uses the same distance, camera angle and light. The 519 building outlines come from the map. Storeys, finishes, gardens and openings include estimates.</p>
<div class="grid"><a href="index.html?look=76#m4908">Moondine flats · 4.91 km ↗</a><a href="index.html?look=46.41#m3751">Houses · 3.75 km ↗</a>
<a href="index.html?look=67.61#m6970">Commercial strip · 6.97 km ↗</a></div>
<details><summary>See the walk and Field Notes on desktop</summary>
<p>Both links open at 4.908 km, looking 76 degrees to the right.</p>
<a href="index.html?look=76#m4908"><img class="proof" src="desktop-buildings.jpg" alt="Transparent route in the regular lap"></a>
<p>Use Field Notes to mark a change.</p>
<a href="field.html?map=streets&amp;look=76#m4908"><img class="proof" src="desktop-field.jpg" alt="The same angle and the footprint map"></a></details>
<details><summary>Compare all 14 views</summary>""" + ''.join(compare(*row) for row in sorted(views,key=lambda row:row[1]))+"""</details>
</section>"""
page=page.replace('</style>','''summary{cursor:pointer;color:var(--pink);font-weight:650;padding:22px 0}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:8px 12px;margin:14px 0 32px}
.pair p{grid-column:1/-1;margin:0}.pair img{height:auto}.pair a{text-decoration:none}
main .proofrow.lead{grid-template-columns:2.34fr 1fr}
@media(max-width:550px){.pair,main .proofrow.lead{grid-template-columns:1fr}}
</style>''')

proof="""<section id="proof"><h2>Walk and mark changes</h2>
<p><a class="start" href="/field.html#m4790">Open private field notes ↗</a>
<a href="checks.txt">Test log</a></p>
<p>Use the private link to share notes between devices. Local file previews save separately in the browser.</p>
<a href="field.html?map=streets#m4790"><img class="proof" alt="Street map and walk at Moondine Park" src="review-1320-streets-start.jpg"></a>
<p>Place a pin beside the trail. Choose a category, describe the change and save. Open Notes to see that view again.</p>
<div class="proofrow"><a href="example-note.jpg"><img class="proof" src="example-note.jpg" alt="A sample note in a disposable journal"></a><a href="safari-streets.jpg"><img class="proof" src="safari-streets.jpg" alt="Moondine flats in Field Notes on a simulated iPhone 17 Pro"></a></div>
</section>
<section id="options"><h2>Route outline</h2><p>The outline is the default. Try any of the three maps below. Tap the map to enlarge it. Select a point on the route to jump there.</p>
<div class="grid">
<a href="index.html?mini=lake#m4790"><img class="proof" src="mini-lake.jpg" alt="Lake map"><h3>01 · Lake ↗</h3></a>
<a href="index.html?mini=dial#m4790"><img class="proof" src="mini-dial.jpg" alt="Compass map"><h3>02 · Compass ↗</h3></a>
<a href="index.html#m4790"><img class="proof" src="mini-line.jpg" alt="Route outline"><h3>03 · Outline (default) ↗</h3></a></div><p><a href="mini-expanded.jpg">See the expanded outline on a phone ↗</a></p></section>
<section id="streets"><h2>Along the suburban edge</h2><p>The previous lap is on the left. The new views on the right use mapped roads, path surfaces, lawns and building heights where available.</p><a href="streets.jpg"><img class="proof" src="streets.jpg" alt="Six comparisons of earlier and revised streets and verges"></a></section>"""
page=page.replace('<main>', '<main>'+architecture+proof).replace('</style>', '.proof{display:block;width:100%}.proofrow{display:grid;grid-template-columns:3fr 1fr;gap:16px}@media(max-width:550px){.proofrow{grid-template-columns:1fr}.proofrow a:last-child{max-width:320px}}</style>')
# Preserve the camera pose at note creation. The target pin can sit off the route.
captions=[
    'Closer trees on the Glendalough bank', 'Shared path beside Jon Sanders Drive',
    'Trees at the inner trail entrance', 'Kerb and mulched verge beside the path',
    'Trees replace the misplaced shed', 'Water close to the left edge',
    'Sealed entrance', 'Denser cover near the start', 'Cut grass on the right',
    'Timber footbridge on the side trail', 'Fork to the left', 'Floreat Lake on the right',
    'Channel on the left', 'Bare roost trees and ibis', 'Dirt mound to the right',
    'Sealed section after the western crossing', 'Thinner grove on the right',
    'Playground beside the loop', 'Playing field behind the trees', 'Southern channel',
    'Sealed path past the Discovery Centre', 'Car park and dirt fork', 'Eastern timber crossing']
base='/'
observations=json.loads((qa/'observations.json').read_text())
entries=[]
for i,s,x,z,yaw,pitch in sorted(observations,key=lambda row:row[1]):
    link=f'{base}field.html?gaps=1&amp;look={-math.degrees(yaw):.2f}#m{round(s)}'
    extra=f' · <a href="{base}lap.html#m4518">Approach the bridge ↗</a>' if i==23 else ''
    images=''
    for folder,label in [('before','Before'),('after','Updated')]:
        shot=f'qa/context/{folder}/note{i}.jpg'
        images+=f'<a href="{shot}"><small>{label}</small><img class="proof" src="{shot}" alt="{label}, note {i}" width="1024" height="572" loading="lazy"></a>'
    entries.append(f'<div class="observation" id="pin-{i}"><p><small>#{i:02} · {s/1000:.2f} km</small><br><a href="{link}">{captions[i-1]} ↗</a>{extra}</p>{images}</div>')
context=f'''<section id="streets-update">
<small>20 December 2026 · 23 field notes</small>
<h2>The two sides of the trail</h2>
<p>Compare the same camera moves through the trees at 5.58 km and along the western shore at 2.79 km. Watch the far canopy and the skyline above the roofs.</p>
<video controls muted playsinline preload="metadata" class="proof" width="1232" height="420" src="motion.mp4"></video>
<p><a class="start" href="{base}field.html?gaps=1#m6930">Check the verge ↗</a> <a href="{base}lap.html?look=34#m4109">See the car park ↗</a> · <a href="{base}lap.html#m2810">Western skyline ↗</a></p>
<details open><summary>Roads, paths and water</summary>
<a href="streets-update.jpg"><img class="proof" src="streets-update.jpg" alt="The suburban verge, parking bays and the return shore, before and after"></a>
<a href="water-update.jpg"><img class="proof" loading="lazy" src="water-update.jpg" alt="The western skyline, bridge and southern channel, before and after"></a></details>
<details><summary>Compare all 23 notes in route order</summary>
<p>Each pair uses the camera position and angle from the original note. Some pins point behind the walker or away from the path. Select a title to return near the same view on the private map. Select an image to enlarge it.</p>
{''.join(entries)}</details>
<details><summary>How to read Gaps · 1,600 points along the lap</summary>
<p>Read road first, then water, in metres from the trail centre. Left and right follow the run. A dash means the line misses that mapped edge within 200 m. Zero includes water directly below a bridge.</p>
<p>At 6.93 km the right road edge moved from 7.0 m to 1.5 m. At 7.52 km the left bank moved from 29.9 m to 3.3 m. The intended bank lies 3.4 m away. Gaps reports the point where the 3D ground meets the water. These estimates use the GPX, Overture geometry and field notes. The live satellite view lets you check them. Parked cars and lamps represent the streetscape. Seasonal water and vegetation may differ.</p>
<p><a href="qa/offsets.csv">Compare original and modelled gaps every 5 m (CSV) ↗</a> · <a href="checks.txt">Checks ↗</a></p>
<div class="proofrow"><a href="gaps-desktop.jpg"><img class="proof" loading="lazy" src="gaps-desktop.jpg" alt="Desktop distance readout"></a><a href="safari-verge.jpg"><img class="proof" loading="lazy" src="safari-verge.jpg" alt="Field notes in the iPhone simulator"></a></div></details>
</section>'''
page=page.replace('<main>','<main>'+context).replace('</style>','''#streets-update .proof{height:auto}
.observation{display:grid;grid-template-columns:1fr 1fr;gap:8px 12px;margin-bottom:28px}
.observation p{grid-column:1/-1;margin-bottom:0}
.observation a{min-width:0;text-decoration:none}
#streets-update details{border-top:1px solid var(--line)}
@media(max-width:550px){.observation{grid-template-columns:1fr}}
</style>''')

# Keep the field study newest first. Views far from the path can be hidden
# by canopy, so pair eye-level comparisons with overhead renders.
parks=qa/'parks'
poses=json.loads((parks/'after/poses.json').read_text())
assert poses==json.loads((parks/'before/poses.json').read_text())
views={'hamer':'Maurice Hamer Park approach','reverse':'Looking back from Lakeside Road',
 'close':'Maurice Hamer Park playground','shore':'Northern shore, looking across the reeds',
 'rushes':'Grassed verge and reeds','causeway':'Causeway between the lakes','popeye':'Popeye Lake clearing',
 'southern':'Lakeside playground','east':'Trees between the trail and the eastern playground',
 'far':'Looking across to Glendalough','court':'Floreat Waters tennis court','olive':'Boardwalk approach',
 'hide':'Balgay spur','baumea':'Baumea spur','paddock':'Pony club field','jetty':'Popeye Lake jetty',
 'start':'Entrance parking','carpark':'Lakeside Road parking','green':'Southern bank',
 'wood':'Inner trail','pole':'Return car park','statue':'Island on the western lake',
 'discovery':'Discovery Centre turn','bend':'Halcyon Way bend','forward':'Facing the direction of travel'}
plans={'hamer':'Maurice Hamer Park','popeye':'Popeye Lake','southern':'Lakeside Road','east':'Herdsman Lake East',
 'far':'Glendalough','shore':'Northern shoreline','court':'Floreat Waters tennis court','southcourt':'Waterway Court',
 'boardwalk':'Olive Seymour Boardwalk','hide':'Balgay hide','baumea':'Baumea hide',
 'pony':'Pony club paddock','lookout':'Lookout jetty','statue':'Island sculpture'}
def compared(id,s,look):
    link=f'{base}field.html?look={look}#m{s}'
    images=''
    for version,title in [('before','Before'),('after','Updated')]:
        file=f'qa/parks/{version}/{id}.jpg'
        images+=f'<a href="{file}"><small>{title}</small><img loading="lazy" src="{file}" alt="{title}, {views[id]}" width="1016" height="558"></a>'
    return f'<div class="parkPair"><p><small>{s/1000:.2f} km</small><br><a href="{link}">{views[id]} ↗</a></p>{images}</div>'
tiles=''.join(f'<a href="qa/parks/plan-{id}.jpg"><img loading="lazy" src="qa/parks/plan-{id}.jpg" alt="{v}" width="1200" height="840">{v}</a>' for id,v in plans.items())
parkSection=f'''<section id="park-update"><small>20 December 2026 · Lap review</small>
<h2>Along the water’s edge</h2>
<p>Look right as you reach Maurice Hamer Park. The swings stand between the path and Lakeside Road. At 460 m, look left to see how much water shows through the reeds.</p>
<p><a class="start" href="{base}field.html?look=45#m2243">Visit the playground ↗</a> <a href="{base}field.html?look=-94#m460">Check the reeds ↗</a></p>
<a href="parks-update.jpg"><img src="parks-update.jpg" alt="Two views from the same camera before and after the changes"></a>
<details open><summary>14 overhead views of the model</summary>
<p>Some landmarks are behind trees or across the road. These elevated cameras show their location in the scene. Select a view to enlarge it.</p>
<div class="grid">{tiles}</div></details>
<details><summary>25 views from the trail, before and after</summary>
<p>Each pair uses one camera position. Select the title to open the same stretch and direction in Field Notes. The map shows the original GPX. Some bends cut across the visible trail.</p>
{''.join(compared(*p) for p in sorted(poses,key=lambda v:v[1]))}</details>
<details><summary>Safari on a simulated iPhone 17 Pro</summary>
<div class="grid"><a href="safari-hamer.jpg"><img loading="lazy" src="safari-hamer.jpg" alt="Maurice Hamer Park on a phone">Maurice Hamer Park</a><a href="safari-shoreline.jpg"><img loading="lazy" src="safari-shoreline.jpg" alt="The reeds at the northern shore on a phone">Northern shore</a></div></details>
<details><summary>What the model can tell us</summary>
<p>We checked all 37 satellite overview positions. Four play areas use mapped footprints. The <a href="https://exploreparks.dbca.wa.gov.au/site/popeye-lake">Popeye Lake playground</a> uses an estimated position west of the car park. Equipment designs, shelter shapes and seasonal reed heights are estimates.</p>
<p>Gaps measures distance to the edge, even if plants hide the water. The canopy and wetland grids guide the planting. Known dense sections have extra cover. Lookouts and bridge decks have breaks in the planting.</p>
<p><a href="checks.txt">Read the checks ↗</a> · <a href="qa/offsets.csv">Review the 3,200 measurements ↗</a></p>
</details></section>'''
page=page.replace('<main>','<main>'+parkSection).replace('</style>','''#park-update img{display:block;width:100%;height:auto}
#park-update details{border-top:1px solid var(--line)}
#park-update .grid{margin-bottom:28px}
#park-update .grid a,#park-update .parkPair a{min-width:0;text-decoration:none}
#park-update .grid img{margin-bottom:8px}
.parkPair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:28px}
.parkPair p{grid-column:1/-1;margin-bottom:0}
@media(max-width:550px){.parkPair{grid-template-columns:1fr}}
</style>''')

(root/'review.html').write_text(page)
