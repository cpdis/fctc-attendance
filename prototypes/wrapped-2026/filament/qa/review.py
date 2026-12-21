"""Create a private phone guide from renders. Include source images only in local review.html."""
import base64
import json
from pathlib import Path

root=Path(__file__).resolve().parents[1]
views=root/'frames'
fit=json.loads((root/'qa/fit.json').read_text())
style="""
@font-face{font-family:Head;src:url(ASSETanton.woff2)}
@font-face{font-family:Body;src:url(ASSETarchivo.woff2);font-weight:100 900}
@font-face{font-family:Mono;src:url(ASSETmono.woff2)}
*{box-sizing:border-box}html{background:#191b1a;color:#faf4e6}
body{margin:auto;padding:0 4.5vw 50px;max-width:1220px;font:17px/1.45 Body, sans-serif}
a{color:inherit;text-underline-offset:.2em}a:hover,a:focus,em{color:#ff9bb1}
header,footer{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;border-bottom:1px solid #706b62;padding:20px 0 15px}
header,small,footer,.tag{font:13px/1.4 Mono,monospace;text-transform:uppercase;letter-spacing:.03em}
small,.tag{color:#ff9bb1}
h1,h2,h3{font:400 clamp(41px,6.8vw,87px)/1.05 Head,Impact,sans-serif;text-transform:uppercase;margin:.48em 0 .24em;letter-spacing:.003em}
h2{font-size:clamp(30px,4vw,54px)}h3{font-size:clamp(18px,3vw,33px)}
p{max-width:62ch;margin:0 0 15px}nav{display:flex;flex-wrap:wrap;gap:12px 24px;align-items:center;margin:17px 0 28px;font-weight:650;font-size:16px}
nav a:first-child{color:#1a1514;background:#fc90aa;padding:10px 16px;text-decoration:none;border-radius:3px}
nav a:first-child:hover{background:#ffc0cc}
section{margin:34px 0;padding-top:12px;border-top:1px solid #706b62}
.pairs,.mapping{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}
.pairs a{text-decoration:none;display:block}

img,svg{display:block;width:100%;height:auto}

.pairs a:hover img{outline:2px solid #ff9bb1}

.pairs{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 24px;margin-top:18px}
.pairs small{display:block;margin:10px 0}
.mapping{grid-template-columns:minmax(0,1fr) minmax(0,1.17fr);align-items:start;gap:28px;margin-top:22px}
.mapping svg{background:#242423}
.mapping p{margin:10px 0 20px}
dl{display:grid;grid-template-columns:28px 1fr;gap:12px 7px;align-items:baseline}
dt{height:0;border-top:4px solid}dd{margin:0}
figure{margin:0}.compare{display:grid;grid-template-columns:1fr 1.58fr;gap:12px;align-items:center;background:#111413}
.compare img{object-fit:contain;height:min(36vw,400px)}
figcaption{font:14px/1.4 Mono;margin:10px 0 22px;color:#e2d6c2}
footer{border-top:1px solid #706b62;border-bottom:0}
@media(max-width:700px){body{font-size:16px}nav{gap:14px;font-size:14px}.pairs,.mapping{grid-template-columns:1fr;gap:12px}.compare{grid-template-columns:1fr 1.45fr;gap:5px}.compare img{height:43vw}header,footer{font-size:11px}h1{margin-top:28px}h3{font-size:clamp(14px,4.7vw,24px)}}
"""
def jpeg(name):
    return 'data:image/jpeg;base64,'+base64.b64encode((views/(name+'.jpg')).read_bytes()).decode()

def guide(local):
    fonts='../field/source/' if local else ''
    scene='index.html' if local else 'filament.html'
    original='../field/index.html' if local else 'lap.html'
    def render(name):
        return 'frames/'+name+'.jpg' if local else jpeg(name)
    html=f'''<!doctype html><html lang="en-AU"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,">
<title>At the blue doors · FCTC Wrapped 2026</title><style>{style.replace('ASSET',fonts)}</style>
<header><span class="tag">FCTC &nbsp; / &nbsp; Wrapped 2026</span><span>20 Dec 2026 &nbsp; · &nbsp; Filament Coffee</span></header>
<h1>Back at the blue doors</h1>
<p>Start in the lane at 9 Pearson Way. Press <b>Play</b> to follow the Wednesday route around Herdsman Lake. Press it again after each runner.</p>
<nav><a href="{scene}#lane">Start in the lane ↗︎</a><a href="{scene}#return">Run back to Filament</a><a href="{original}">Full GPX</a></nav>
<div class="finish pairs"><a href="{scene}#finish"><img alt="Overhead board inside Filament" src="{render('finish')}"><small>Open the board ↗︎</small></a><a href="{scene}#finish"><img alt="Overhead board on a phone" style="max-width:300px;margin:auto" src="{render('phone-finish')}"></a></div>
<h2>Find a runner</h2>
<p>Tap the overhead board or choose <b>All runners</b>. Search the 31 names. An arrow opens the runner’s marker on the lake path.</p>
<p>Through 14 December, the club recorded 155 runs, 1,283 visits and 13,221.07 km. The totals include 46 guest visits. The 29 markers represent runners who joined at least one Wednesday at Filament.</p>'''
    if local:
        html+='<section><small>Technical review &nbsp; / &nbsp; 20 December</small><h2>One finish board</h2>'
        html+='<p>Check the current build first. The earlier comparison used three displays. The runner list now fits short windows and a phone keyboard.</p>'
        html+='<p>Claude Fable 5.2 and Gemini Neon approved round 5. All 51 regression checks passed. The 12-view test used 18% fewer draw calls. Physical iPhone performance still needs a check.</p>'
        html+='<nav><a href="checks.txt">Test results ↗︎</a><a href="reviews/README.md">Changes by round</a><a href="reviews/before/index.html#finish">Earlier build</a>'
        reports=sorted((root/'reviews/reports').glob('??-*.md'), reverse=True)
        for report in reports:
            number,name=report.stem.split('-',1)
            verdict='Approved' if report.read_text().startswith('APPROVE') else 'Changes'
            if report.name=='02-claude.md': verdict='Partial review'
            html+=f'<a href="reviews/reports/{report.name}">{name.title()} · Round {int(number)} · {verdict}</a>'
        html+='</nav>'
        if all((views/f'keyboard-{mode}.jpg').exists() for mode in ['current','previous']):
            html+='<h3>Searching with the keyboard open</h3><p>Chrome simulated a 395 px visible area on an 844 px page. Four rows now fit above the keyboard.</p><div class="pairs">'
            for mode,label in [('current','Current'),('previous','Before the keyboard fix')]:
                src=f'frames/keyboard-{mode}.jpg'
                html+=f'<a href="{src}"><small>{label}</small><img src="{src}" alt="{label} with the keyboard open"></a>'
            html+='</div>'
        if all((views/f'landscape-{mode}.jpg').exists() for mode in ['current','previous']):
            html+='<p>With 124 px left in landscape, the search moves beside the list. The first result stays in view.</p><div class="pairs">'
            for mode,label in [('current','Current'),('previous','Before the landscape fix')]:
                src=f'frames/landscape-{mode}.jpg'
                html+=f'<a href="{src}"><small>{label}</small><img src="{src}" alt="{label} in landscape"></a>'
            html+='</div>'
        for key,label in [('phone-finish','Board'),('phone-results','Runner list')]:
            old=root/'reviews/before/frames'/f'{key}.jpg'
            if not old.exists(): continue
            html+='<div class="pairs">'
            for caption,src in [('Current',render(key)),('Before review',old.relative_to(root))]:
                html+=f'<a href="{src}"><small>{caption} · {label}</small><img style="max-width:320px;margin:auto" src="{src}" alt="{caption} {label} on a phone"></a>'
            html+='</div>'
        html+='</section><h2>Runner list</h2>'
        html+=f'''<div class="pairs"><a href="frames/results.jpg"><img alt="Full list and search on desktop" src="frames/results.jpg"></a><a href="frames/phone-results.jpg"><img alt="Phone list" style="width:63%;max-width:300px;margin:auto" src="frames/phone-results.jpg"></a></div>'''
    html+='''<section><small>01 &nbsp; / &nbsp; The approach</small><h2>From the lane to the lake</h2>
<p>Both directions follow the line you marked across Jon Sanders Drive. The outward leg meets the track at GPX metre 96, before the first runner. The original lap retains every GPX metre.</p>'''
    if local:
        def xy(p):
            x,_,z=p
            return f'{-711.107886+1.92787906*x-.03899005*z:.1f},{3048.19219+.03899005*x+1.92787906*z:.1f}'
        def line(points,colour,width,dash='none'):
            return f'<polyline points="{" ".join(map(xy,points))}" fill="none" stroke="{colour}" stroke-width="{width}" stroke-linecap="round" stroke-dasharray="{dash}"/>'
        track=fit['trail']
        u,v=xy(track[96]).split(',')
        html+=f'''<div class="mapping"><svg viewBox="210 505 465 625" role="img" aria-label="Camera route over Colin’s annotation">
<image href="refs/route.jpg" width="778" height="1280"/>
{line(track[:97],'#ffdf90',4,'9 6')}{line(track[96:],'#66ffe1',5)}
{line(fit['away'],'#66ffe1',5)}{line(fit['back'],'#0b1922',6,'1 11')}{line(fit['back'],'#fff',4,'1 11')}
<circle cx="{u}" cy="{v}" r="8" fill="#191b1a" stroke="#66ffe1" stroke-width="4"/></svg>
<div><small>Map registration &nbsp; / &nbsp; Approximate</small><h2>96 m join</h2>
<dl><dt style="color:#ed2429"></dt><dd>Colin’s original pen line</dd><dt style="color:#66ffe1"></dt><dd>Departure and turn onto the GPX</dd>
<dt style="border-top-style:dotted"></dt><dd>Return from the last GPX point</dd><dt style="color:#ffdf90;border-top-style:dashed"></dt><dd>First 96 m of the reference track</dd></dl>
<p>The circle marks the join. The warehouse legs use modelled distances. They add no kilometres to the attendance totals.</p>
<a href="refs/route.jpg">Open the original map</a> · <a href="checks.txt">Test results</a></div></div>'''
    html+='<div class="pairs">'
    shots=[('lane','Outside the doors'),('pearson','Pearson Way'),('crossing','Jon Sanders Drive'),('verge','Through the car park'),('turn','Turn towards the path'),('entrance','Join the GPX'),('return','Leave the GPX'),('approach','Back towards the road'),('doors','Through the doors'),('inside','The long table')]
    for key,label in shots:
        if not local and key not in ('lane','crossing','entrance','doors'):continue
        html+=f'<a href="{scene}#{key}"><img src="{render(key)}" alt="{label}"><small>{label} ↗︎</small></a>'
    html+='</div><p>The crossing and the building dimensions are estimates. Use this preview to review the scene.</p></section>'
    if local:
        html+='''<section><small>02 &nbsp; / &nbsp; Local references</small><h2>Nine views of Filament</h2>
<p>The source photos stay on this Mac. Open any render to look around. The photos and model show different times and camera angles.</p>'''
        for i,key,label in [(1,'lane','Wednesday meeting point'),(2,'loading','Pallets and bins in the lane'),(4,'loading','Pale brick, red wall and the lane exit'),(9,'front','Street frontage'),(7,'entry','Blue sliding doors'),(6,'stair','Spiral stair and mezzanine'),(5,'mezz','Production floor from above'),(8,'tanks','Stainless tanks and workbench'),(3,'rear','Looking back towards the entrance')]:
            photo=f'refs/{i}-Photo-{i}.jpg'
            html+=f'''<figure><div class="compare"><a href="{photo}"><img src="{photo}" alt="Original photograph {i}"></a><a href="{scene}#{key}"><img src="{render(key)}" alt="{label}"></a></div><figcaption>Photo {i} &nbsp; / &nbsp; {label} ↗︎</figcaption></figure>'''
        html+='</section>'
        if (views/'safari-board.jpg').exists() and (views/'safari-board.jpg').stat().st_mtime > (root/'index.html').stat().st_mtime:
            html+='''<section><small>03 &nbsp; / &nbsp; Safari on iOS 26.5</small><h2>iPhone 17 Pro simulator</h2><div class="pairs">'''
            for k in ['lane','board','guide']:
                if not (views/('safari-'+k+'.jpg')).exists(): continue
                html+=f'<a href="frames/safari-{k}.jpg"><img src="frames/safari-{k}.jpg" style="width:78%;max-width:360px;margin:auto" alt="Safari {k}"></a>'
            html+='</div></section>'
    return html+f'<footer><a href="{scene}">Wednesday route ↗︎</a><a href="{original}">Original 7.99 km GPX ↗︎</a></footer></html>'

private=guide(False)
assert 'refs/' not in private and 'frames/' not in private
(root/'guide.html').write_text(private)
(root/'review.html').write_text(guide(True))
