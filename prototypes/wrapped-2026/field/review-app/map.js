const atlas=ATLAS_DATA
const satellite=SATELLITE_DATA
const route=ROUTE_DATA
const $=name=>document.getElementById(name)
const board=$('board'),layer=$('layer')
const ctx=layer.getContext('2d'),paper=$('base').getContext('2d')
const km=s=>(s/1000).toFixed(2)+' km'
const round=n=>Math.round(n*1e5)/1e5
const geo=({x,z})=>[115.79615+x/94380,-31.91933-z/111195]
let W,H,scale,center,ratio,pose,pending,key='',loadingTimer,visibleFrame,queued
let mode='sat',action='note',locked=true,level=17,zoom=1.5
let notes=[],draft=null,pointer,restoreFocus
const point=(x,z)=>[W/2+(x-center[0])*scale,H/2+(z-center[1])*scale]
const invert=(x,y)=>({x:center[0]+(x-W/2)/scale,z:center[1]+(y-H/2)/scale})
function nearestRoute(x,z){
 let best=Infinity,metres=0
 for(let i=1;i<route.length;i++){
  const [s,u,v]=route[i-1],[m,a,b]=route[i],dx=a-u,dz=b-v
  const f=Math.min(1,Math.max(0,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1)))
  const d=Math.hypot(u+dx*f-x,v+dz*f-z)
  if(d<best){best=d;metres=s+(m-s)*f}
 }
 return metres
}
function stroke(c,list,color,w,fill=false){
 c.beginPath()
 for(const [x,z] of list)c.lineTo(x,z)
 if(fill){c.fillStyle=color;c.fill();return}
 c.strokeStyle=color;c.lineWidth=w;c.stroke()
}
// Cache the street plan. Repainting a camera arrow never repaints the city.
const plan=document.createElement('canvas')
plan.width=3020;plan.height=3300
function prepare(){
 const c=plan.getContext('2d')
 c.fillStyle='#ede6d4';c.fillRect(0,0,plan.width,plan.height);c.translate(550,1650)
 const tint={park:'#bacb99',grass:'#bdd19f',pitch:'#a5c485',school:'#ead8b9',industrial:'#d5cec7',commercial:'#dfd2c2',residential:'#e3dccb'}
 for(const [use,line] of atlas.zones)stroke(c,line,tint[use],0,true)
 for(const [,line] of atlas.waters)stroke(c,line,'#80bbbf',0,true)
 // Paint observed canopy and wetland cover beneath the streets.
 // A mapped lake boundary includes large vegetated marshes.
 const cover=atob('COVER_GRID')
 for(let i=0;i<cover.length;i+=2){
  const x=-230+(i/2%452)*5,z=-1330+Math.floor(i/904)*5
  const crown=cover.charCodeAt(i),low=cover.charCodeAt(i+1)>>4
  if(low>6){
   c.fillStyle='rgba(151,177,114,'+(.26+.48*low/15)+')'
   c.fillRect(x-2.5,z-2.5,5.1,5.1)
  }
  if(crown>=3){
   c.fillStyle=crown>9?'#456e56ae':'#6384558c'
   c.beginPath()
   c.arc(x+Math.sin(i)*1.6,z+Math.sin(x+i)*1.3,Math.min(5.8,1.78+crown*.22),0,Math.PI*2)
   c.fill()
  }
 }
 // The plan shows the same fitted sites as the ground and equipment.
 for(const site of [...atlas.sites.play,...atlas.sites.courts]){
  const {x,z,size:[w,d,angle]}=site
  c.save();c.translate(x,z);c.rotate(-angle)
  c.fillStyle=atlas.sites.play.includes(site)?'#edce98':'#4f967f'
  c.fillRect(-w/2,-d/2,w,d)
  c.strokeStyle='#946b4f';c.lineWidth=.7;c.strokeRect(-w/2,-d/2,w,d)
  c.restore()
 }
 for(const l of atlas.drains)stroke(c,l,'#80bbbf',6)
 for(const rings of atlas.banks)stroke(c,rings[0],'#80bbbf',0,true)
 for(const [ring] of atlas.blocks){stroke(c,ring,'#b6a89b',0,true);stroke(c,ring,'#a09387',.65)}
 c.lineCap='round';c.lineJoin='round'
 for(const [color,pad] of [['#bfb4a1',2],['#fffcf3',0]])for(const [w,line] of atlas.roads)stroke(c,line,color,w+pad)
 for(const l of atlas.paths)stroke(c,l,'#b3a799',0,true)
 for(const rings of atlas.hardscape)if(rings.length===1)stroke(c,rings[0],'#fffcf3',0,true)
 c.setLineDash([4,2])
 for(const [,line] of atlas.trails)stroke(c,line,'#908767',1.15)
 c.setLineDash([])
 for(const [kind,line] of atlas.sites.fixtures){
  if(kind==='bridge'||kind==='fence')stroke(c,line,'#775d46',kind==='bridge'?2.4:.8)
  else if(kind==='viewpoint'||kind==='bench'){
   const [x,z]=line[0];c.fillStyle='#493a2e';c.fillRect(x-1.7,z-1.3,3.4,2.6)
  }
 }
}
prepare()
const words=[]
for(const [,line,name] of atlas.roads){
 if(!name)continue
 let last=line[0]
 for(const p of line){
  const x=p[0]-last[0],z=p[1]-last[1]
  if(Math.hypot(x,z)<48)continue
  words.push([name,(last[0]+p[0])/2,(last[1]+p[1])/2,Math.atan2(z,x)+(x<0?Math.PI:0)])
  last=p
 }
}
function streetPlan(){
 if(!center)return
 const c=paper,k=scale
 c.fillStyle='#ede6d4';c.fillRect(0,0,W,H)
 c.drawImage(plan,...point(-550,-1650),plan.width*k,plan.height*k)
 c.textAlign='center';c.textBaseline='middle'
 const used=[]
 const label=(name,u,v,r,size,color,back)=>{
  const [x,y]=point(u,v)
  if(x<20||y<18||x>W-20||y>H-13||used.some(([a,b,n])=>Math.hypot(x-a,y-b)<(n===name?265:104)))return
  used.push([x,y,name])
  c.save();c.translate(x,y);c.rotate(r);c.font='650 '+size+'px Body,sans-serif'
  c.strokeStyle=back;c.lineWidth=3;c.strokeText(name,0,0);c.fillStyle=color;c.fillText(name,0,0);c.restore()
 }
 if(k<.55){
  label('Herdsman Lake',950,80,0,15,'#1d565d','#acd3cc')
  for(const [name,u,v,r] of [['Jon Sanders Dr',1475,-920,.67],['Lakeside Rd',197,859,.1],['Moondine Dr',1531,1052,-.43]]){
   const road=words.filter(([s])=>s===name.replace(' Dr',' Drive').replace(' Rd',' Road')).sort((a,b)=>Math.hypot(a[1]-u,a[2]-v)-Math.hypot(b[1]-u,b[2]-v))[0]
   if(road)label(name,road[1],road[2],road[3],11,'#604e3b','#fff9ea')
  }
 }else for(const args of words)label(...args,12,'#574838','#fff9ed')
}
function routeOverlay(){
 if(!pose||!center)return
 const c=ctx
 c.clearRect(0,0,W,H)
 c.lineCap='round';c.lineJoin='round'
 c.beginPath()
 for(const [,u,v] of route)c.lineTo(...point(u,v))
 const compact=mode==='all'
 c.lineWidth=compact?5:6;c.strokeStyle='#301a22cd';c.stroke()
 c.lineWidth=compact?2.8:3.5;c.strokeStyle='#ff81a2';c.stroke()
 offsets(c)
 const [x,y]=point(pose.x,pose.z)
 c.save();c.translate(x,y);c.rotate(pose.heading)
 const size=compact?31:68
 c.beginPath();c.moveTo(0,0);c.arc(0,0,size,-Math.PI/2-pose.fov/2,-Math.PI/2+pose.fov/2);c.closePath()
 c.fillStyle='#71e9e58f';c.fill();c.strokeStyle='#164d51b0';c.lineWidth=1.2;c.stroke()
 c.beginPath();c.arc(0,0,13,0,2*Math.PI);c.fillStyle='#251d1a';c.fill();c.strokeStyle='white';c.lineWidth=2;c.stroke()
 c.beginPath();c.moveTo(0,-11);c.lineTo(7,6);c.lineTo(0,3);c.lineTo(-7,6);c.closePath();c.fillStyle='#ff92af';c.fill();c.restore()
 const unit=[5,10,20,30,50,100,200,500].find(m=>m*scale>42)||500
 c.save();c.translate(14,mode==='sat'?H-57:H-31)
 c.fillStyle='#211b18d9';c.fillRect(0,-19,unit*scale+14,25);c.fillStyle='#fff6e5'
 c.font='11px Mono,monospace';c.fillText(unit+' m',7,-5);c.fillRect(7,0,unit*scale,2);c.restore()
}
function pinNodes(){
 $('pins').replaceChildren()
 for(const entry of [...notes.filter(n=>!n.archived&&n.id!==draft?.id),...(draft?[draft]:[])]){
  const [x,y]=point(entry.x,entry.z)
  if(x<0||x>W||y<0||y>H)continue
  const button=document.createElement('button')
  button.textContent=entry.number||'+'
  button.style.left=x+'px';button.style.top=y+'px'
  button.classList.toggle('selected',entry===draft)
  button.title=entry.text||'New note'
  button.disabled=!!draft;button.style.opacity='1';button.style.pointerEvents=draft?'none':'auto'
  button.onclick=()=>edit(entry)
  $('pins').append(button)
 }
}
function recenter(pos,k){
 center=pos;scale=k
 streetPlan();routeOverlay();pinNodes()
}
function clearFrame(){
 clearTimeout(loadingTimer)
 pending=null;key='';queued=null;visibleFrame=null
 $('frames').replaceChildren();board.classList.remove('satellite')
 $('credit').hidden=false;$('loading').hidden=true
}
function frame(tile){
 const factor=Math.min(1,W/(level===18?396:332),H/(level===18?436:350))
 const k=256*2**level/360/94380*factor
 const el=document.createElement('iframe')
 el.title='Google Maps satellite view';el.referrerPolicy='no-referrer'
 el.style.cssText='width:'+W/factor+'px;height:'+H/factor+'px;transform-origin:0 0;transform:scale('+factor+');opacity:0;pointer-events:none'
 el.tabIndex=-1
 const entry={tile,el,k,ready:false}
 el.onload=()=>{
  entry.ready=true
  if(entry===pending)present(entry)
 }
 el.onerror=()=>{
  if(pending===entry){setMode('plan');notice('Satellite unavailable. Showing the street map.')}
 }
 el.src=tile.url;$('frames').append(el)
 return entry
}
function present(entry){
 clearTimeout(loadingTimer)
 // Swap centre, scale and imagery together. Never leave a route drawn
 // against a different tile while the next live embed is loading.
 if(visibleFrame!==entry)visibleFrame?.el.remove()
 visibleFrame=entry;pending=null
 recenter(entry.tile.c,entry.k)
 $('loading').hidden=true;$('credit').hidden=true
 entry.el.style.opacity='1';entry.el.style.pointerEvents='auto'
 board.classList.add('satellite')
}
function aerial(){
 const candidates=satellite.filter(t=>t.zoom===level)
 const tile=candidates.reduce((a,b)=>Math.abs(pose.s-a.s)<=Math.abs(pose.s-b.s)?a:b)
 const i=candidates.indexOf(tile)
 if(tile.url!==key){
  clearTimeout(loadingTimer)
  pending?.el.remove();pending=null
  key=tile.url
  if(visibleFrame?.tile===tile)return
  if(queued?.tile!==tile){queued?.el.remove();queued=null}
  pending=queued||frame(tile);queued=null
  const [x,y]=center?point(pose.x,pose.z):[-1,-1]
  if(!visibleFrame||x<8||y<38||x>W-8||y>H-38){
   visibleFrame?.el.remove();visibleFrame=null
   board.classList.remove('satellite');$('credit').hidden=false
   recenter(tile.c,pending.k)
  }
  if(pending.ready)present(pending)
  else{
   $('loading').hidden=!visibleFrame
   loadingTimer=setTimeout(pending.el.onerror,12000)
  }
 }
 // Only one upcoming view, and only during forward movement. Scrubs and
 // paused notes make no requests for views the reviewer may never visit.
 if(pose.playing&&!pending&&!queued&&pose.s>=tile.s&&candidates[i+1])queued=frame(candidates[i+1])
}
function mapping(force=false){
 if(!pose||!W||!H)return
 const sat=mode==='sat'
 $('plus').disabled=sat?(level>=18):zoom>=4&&mode!=='all'
 $('minus').disabled=mode==='all'
 if(sat){aerial();routeOverlay();return}
 if(mode==='all'){
  if(force)recenter([955,9],Math.min((W-85)/2100,(H-64)/2480))
 }else if(force||locked&&(Math.abs(pose.x-center[0])*scale>W*.205||Math.abs(pose.z-center[1])*scale>H*.205)){
  recenter([pose.x,pose.z],zoom)
 }
 routeOverlay()
}
function follow(on){
 locked=on;$('follow').setAttribute('aria-pressed',String(on&&mode!=='all'))
}
function setMode(next){
 clearFrame();mode=next
 for(const m of ['sat','plan','all'])$(m).setAttribute('aria-pressed',String(mode===m))
 follow(true);mapping(true)
}
for(const m of ['sat','plan','all'])$(m).onclick=()=>setMode(m)
$('follow').onclick=()=>setMode(mode==='all'?'plan':mode)
function magnify(delta){
 if(mode==='sat'){
  if(delta<0&&level===17)return setMode('all')
  level=delta>0?18:17;setMode('sat')
 }else if(mode==='all'){zoom=1;setMode('plan')}
 else{
  zoom=Math.max(.25,Math.min(4,zoom*2**delta))
  if(zoom<=.25)return setMode('all')
  recenter(center,zoom);mapping()
 }
}
$('plus').onclick=()=>magnify(1);$('minus').onclick=()=>magnify(-1)
function size(){
 W=board.clientWidth;H=board.clientHeight;ratio=Math.min(devicePixelRatio,2)
 for(const c of [ctx,paper]){
  c.canvas.width=W*ratio;c.canvas.height=H*ratio;c.setTransform(ratio,0,0,ratio,0,0)
 }
 if(mode==='sat')clearFrame()
 mapping(true)
}
new ResizeObserver(size).observe(board)
function setAction(which){
 $('seek').disabled=!!draft
 action=which
 for(const n of ['note','seek'])$(n).setAttribute('aria-pressed',String(which===n))
 $('hint').textContent=draft?'Tap the map to move this pin':action==='seek'?'Choose a spot to move the walker':'Tap the map to drop a pin'
}
$('note').onclick=()=>setAction('note')
$('seek').onclick=()=>{if(!draft)setAction('seek')}
layer.onpointerdown=e=>{
 if(!pose||!e.isPrimary||e.button!==0)return
 layer.setPointerCapture(e.pointerId)
 pointer={x:e.clientX,y:e.clientY,old:center.slice(),moved:false}
}
layer.onpointermove=e=>{
 if(!pointer||!e.isPrimary)return
 const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y
 if(!pointer.moved&&Math.hypot(dx,dy)<6)return
 pointer.moved=true
 if(mode==='plan'){
  follow(false);recenter([pointer.old[0]-dx/scale,pointer.old[1]-dy/scale],scale)
 }
}
layer.onpointercancel=()=>pointer=null
layer.onpointerup=e=>{
 if(!pointer||!e.isPrimary)return
 const moved=pointer.moved;pointer=null
 if(moved)return
 const r=layer.getBoundingClientRect()
 place(invert(e.clientX-r.left,e.clientY-r.top))
}
layer.onkeydown=e=>{if(e.key==='Enter')place(invert(W/2,H/2))}
function place(pin){
 if(!pose)return
 if(draft){
  draft.x=pin.x;draft.z=pin.z;pinNodes();describe();return
 }
 if(action==='seek'){
  send({action:'seek',s:nearestRoute(pin.x,pin.z)})
  follow(true);return
 }
 edit(null,pin)
}
