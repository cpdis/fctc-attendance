from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics as pm
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
from pypdf import PdfReader
import json, math, datetime
root=Path(__file__).resolve().parent
pdf=root/'FCTC-Herdsman-shot-list.pdf'
src=root.parent/'field/source'
track=json.loads((src/'track.js').read_text().split(' = ')[1].rstrip().rstrip(';'))
assert datetime.date(2026,12,23).weekday()==2
assert len(track)==230 and abs(track[-1][0]-7991.674)<.01
family='/System/Library/Fonts/Avenir Next.ttc'
for font,i in [('body',5),('bold',0),('demi',2),('heavy',8)]:
    pm.registerFont(TTFont(font,family,subfontIndex=i))
pm.registerFont(TTFont('din','/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf'))
W,H=480,965
c=canvas.Canvas(str(pdf),pagesize=(W,H),pageCompression=1)
c.setTitle('Herdsman Lake | Wednesday shot list | 23 December 2026')
c.setAuthor('FCTC')
black='#142521'; milk='#FFFCF3'; mid='#455B54'; light='#C9D2CA'; pink='#FF82AC'; berry='#AB2458'
def box(x,y,w,h,col):
    c.setFillColor(HexColor(col));c.rect(x,H-y-h,w,h,stroke=0,fill=1)
def line(x,y,x1,y1,col,w=1):
    c.setStrokeColor(HexColor(col));c.setLineWidth(w);c.line(x,H-y,x1,H-y1)
def circle(x,y,r,col):
    c.setFillColor(HexColor(col));c.circle(x,H-y,r,stroke=0,fill=1)
def text(x,y,s,font,size,col,align='left',limit=None):
    width=pm.stringWidth(s,font,size)
    if limit is not None and width>limit:print('line too long:',s,width,limit)
    if align=='center': x-=width/2
    if align=='right': x-=width
    assert x>=0 and x+width<=W and 0<y<H,(s,x,width)
    c.setFillColor(HexColor(col));c.setFont(font,size);c.drawString(x,H-y,s)
def station(s):
    for a,b in zip(track,track[1:]):
        if a[0]<=s<=b[0]:
            k=(s-a[0])/(b[0]-a[0])
            return tuple(a[i]+k*(b[i]-a[i]) for i in (1,2))
    raise ValueError(s)
def mapxy(x,z):
    return 317+x*.065,103+z*.065
def mapstation(s):
    return mapxy(*station(s))
def poly(pts,col,weight):
    c.setStrokeColor(HexColor(col));c.setLineWidth(weight)
    p=c.beginPath();p.moveTo(pts[0][0],H-pts[0][1])
    for x,y in pts[1:]:p.lineTo(x,H-y)
    c.drawPath(p,fill=0,stroke=1)
def marker(n,x,y,r,primary,under):
    circle(x,y,r+1.7,under)
    bg=pink if primary else milk if under==black else black
    circle(x,y,r,bg)
    text(x,y+.39*r,str(n),'heavy',1.07*r,black if bg!=black else milk,'center')
def wrap(s,x,y,limit,size):
    lines=['']
    for word in s.split():
        full=(lines[-1]+' '+word).strip()
        if pm.stringWidth(full,'body',size)>limit: lines.append(word)
        else:lines[-1]=full
    assert len(lines)<=2,lines
    for k,line1 in enumerate(lines):text(x,y+k*18.5,line1,'body',size,black,limit=limit)
rows=[
('Filament Coffee','START','From the blue doors, face down the lane towards Jon Sanders Drive. Include both sides of the lane.'),
('Northern reeds','0.5 KM','Face along the path. Show how much of the lake the reeds hide and where the grass starts.'),
('Western bridge','1.9 KM','Film 20–30 seconds, walking onto the deck and out to the bend. Keep both rails and trees in view.'),
('Maurice Hamer Park','2.2 KM','From the path, angle right to get the playground, the path edge and the trees in one photo.'),
('Southern channel','3.6 KM','Stand just before the crossing. Show the surface, both edges and where the path goes next.'),
('Eastern timber crossing','4.5 KM','Take a photo on the approach. From the far end, look back to show where timber meets the path.'),
('Inner trail fork','5.3 KM','Show both paths before the split. Take a second photo looking down the trail the group takes.'),
('The turn back to Filament','RETURN','Show where you leave the lake path. Once safely across Jon Sanders Drive, face the blue doors.')]
primary={3,7,8}
box(0,0,W,H,milk);box(0,0,W,201,black)
text(21,30,'FCTC WRAPPED   /   WED 23 DEC 2026','bold',13.3,pink)
text(19,83,'HERDSMAN LAKE','din',51,milk,limit=278)
text(21,112,'Wednesday shot list','bold',21.5,milk)
text(21,144,'Pick one stop or split the lap.','body',16,milk)
text(21,166,'Prioritise 3, 7 and 8.','bold',16,pink)
c.setLineJoin(1);c.setLineCap(1)
poly([mapxy(536,-1250),mapxy(555,-1200),mapxy(586,-1170),mapstation(96)]+[mapxy(r[1],r[2]) for r in track if r[0]>96]+[mapstation(96)],milk,2.5)
for s in (1220,2890,3970,6180):
    x,y=mapstation(s);x0,y0=mapstation(s-50);x1,y1=mapstation(s+50)
    angle=math.atan2(y1-y0,x1-x0)
    def at(u,v):return x+u*math.cos(angle)-v*math.sin(angle),y+u*math.sin(angle)+v*math.cos(angle)
    poly([at(-4,-4),at(2,0),at(-4,4)],pink,2.6)
text(378,100,'RUN','bold',10.6,milk,'center')
text(378,114,'ORDER','bold',10.6,milk,'center')
for i,(s,x,y) in enumerate([(None,323,17),(460,333,53),(1862,302,94),(2243,310,130),(3554,366,185),(4533,427,168),(5339,454,120),(7991,382,18)],1):
    a,b=mapxy(536,-1250) if s is None else mapstation(s)
    line(x,y,a,b,pink if i in primary else milk,1.25);circle(a,b,2.4,pink if i in primary else milk)
    marker(i,x,y,9.9,i in primary,black)
text(22,223,'Run anticlockwise. Distances are approximate from the lake.','demi',14.3,mid,limit=440)
for i,(title,dist,desc) in enumerate(rows,1):
    top=236+(i-1)*77
    line(22,top,458,top,light,.85)
    marker(i,36,top+22,14,i in primary,milk)
    text(61,top+26,title,'bold',18.2,black,limit=303)
    text(458,top+25,dist,'bold',13,berry if i in primary else mid,'right')
    wrap(desc,61,top+47,399,15.35)
box(0,854,W,111,black)
text(22,881,'1× lens   /   Landscape   /   Eye level   /   Hold steady','bold',15.8,pink,limit=440)
text(22,904,'Keep clear of traffic. Leave faces and plates out of frame.','body',15.1,milk,limit=440)
text(22,925,'Send Colin the originals with the stop number and direction.','body',15.1,milk,limit=440)
text(22,946,'A quick photo works if you can’t film the bridge.','body',15.1,milk,limit=440)
c.showPage();c.save()
reader=PdfReader(pdf)
assert len(reader.pages)==1
t=reader.pages[0].extract_text()
assert all(x[0] in t for x in rows)
print('Checked 8 shot headings, 1 page, 230 GPX points and weekday')
