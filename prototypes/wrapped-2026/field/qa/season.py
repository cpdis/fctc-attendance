"""Build only the public, dated attendance facts the marker panels use."""
from pathlib import Path
from datetime import datetime
from decimal import Decimal
from calendar import month_name
import csv,json

root=Path(__file__).resolve().parents[1]
rows=list(csv.reader((root.parents[2]/'public/data/2026.csv').open(encoding='utf-8-sig')))
heading=next(i for i,v in enumerate(rows) if v[0]=='Date')
columns=rows[heading]
guests=columns.index("+1's")
people=columns[5:guests]
events=[]
for row in rows[heading+1:]:
    if not row[4] or Decimal(row[4])<=0:continue
    d=datetime.strptime(row[0]+'-2026','%a, %d-%b-%Y')
    if d>datetime(2026,12,14):continue
    names={name for name,v in zip(people,row[5:guests]) if v=='x'}
    events.append(dict(date=d,venue=row[1].replace(' 👑',''),kind=row[2],km=Decimal(row[4]),names=names,guest=int(row[guests] or '0')))
weds=[e for e in events if e['date'].weekday()==2 and e['venue']=='Filament']
# Stable marker positions in the 14 December export. Check every
# adjacent pair against a shared Wednesday before using the results.
order=[people[i] for i in [25,9,11,4,13,30,10,26,0,6,1,5,19,18,21,7,24,14,3,17,8,23,15,29,27,2,16,22,28]]
copy_file=root/'stories.json'
stories=json.loads(copy_file.read_text()) if copy_file.exists() else {}
if stories and list(stories) != [n.removesuffix(' 👑') for n in order]:
    raise ValueError('The private story order no longer matches the saved season.')
assert len(order)==len(set(order))==29 and set(order)==set.union(*(e['names'] for e in weds))
def km(items):
    return float(sum((v['km'] for v in items),Decimal(0)))
def day(e):
    return e['date'].strftime('%-d %B')
def label(name):
    return name.replace(' 👑','')
year={}
for i,name in enumerate(order):
    other=order[(i+1)%len(order)]
    outings=[e for e in events if name in e['names']]
    starts=[e for e in weds if name in e['names']]
    shared=[e for e in starts if other in e['names']]
    assert shared
    best=max(outings,key=lambda e:e['km'])
    months=[]
    monthly=[]
    for j in range(1,13):
        selected=[e for e in outings if e['date'].month==j]
        high=max(selected,key=lambda e:e['km']) if selected else None
        monthly.append(len(selected))
        months.append([month_name[j],km(selected),high['date'].day if high else 0,high['venue'] if high else '',float(high['km']) if high else 0])
    year[label(name)]=dict(runs=len(outings),km=km(outings),wed=len(starts),weeks=''.join('1' if name in e['names'] else '0' for e in weds),
       monthly=monthly,months=months,venues=len(set(v['venue'] for v in outings)),lakeKm=km(starts),story=stories.get(label(name),
           f"{label(name)} and {label(other)} both made the {shared[0]['km']:.2f} km run on {day(shared[0])}."),
       year=f"The longest run was {best['km']:.2f} km from {best['venue']} on {day(best)}. Select a month to see the detail.",
       lake=(f"On {day(starts[0])}, {label(name)} covered {starts[0]['km']:.2f} km at Filament." if len(starts)==1 else f"From {day(starts[0])} to {day(starts[-1])}. The longest Wednesday here was {max(e['km'] for e in starts):.2f} km."),
       shared=len(shared),next=label(other),date=day(shared[0]),distance=float(shared[0]['km']))
totals=[len(events),sum(len(e['names'])+e['guest'] for e in events),round(sum(e['km']*(len(e['names'])+e['guest']) for e in events),2)]
assert totals==[155,1283,Decimal('13221.07')] and len(weds)==46,totals
assert year[label(order[6])]['wed']==40 and year[label(order[6])]['shared']==39 and year[label(order[7])]['wed']==45
print('Verified',len(year),'markers and links.',len(weds),'Wednesdays.',totals, 'club totals.')
(root/'source/year.js').write_text('// 14 December 2026 snapshot. Regenerate with qa/season.py.\nexport const year='+json.dumps(year,ensure_ascii=False,indent=1)+'\n')
