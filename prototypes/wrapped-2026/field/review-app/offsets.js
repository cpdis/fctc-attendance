// A transect is perpendicular to travel. Turning the camera changes the
// field of view, never the meaning of left and right in this readout.
const sections=OFFSET_DATA
let distances=new URLSearchParams(location.search).get('gaps')==='1'
const button=$('gaps'),panel=$('offsets')
function toggleDistances(on){
 distances=on
 button.setAttribute('aria-pressed',String(on))
 panel.hidden=!on
 mapping()
}
button.onclick=()=>toggleDistances(!distances)
function offsets(c){
 if(!distances)return
 // The GPX ends with a shorter interval. Snap to the nearer of its two samples.
 const last=sections.length-1
 const i=pose.s>=(sections[last][0]+sections[last-1][0])/2?last:Math.round(pose.s/5)
 const [s,e,n,leftRoad,leftWater,rightRoad,rightWater,angle]=sections[i]
 const [x,y]=point(e,n)
 const fmt=v=>v===null?'—':v.toFixed(1)
 const info='L  '+fmt(leftRoad)+' / '+fmt(leftWater)+'    R  '+fmt(rightRoad)+' / '+fmt(rightWater)
 if($('reading').textContent!==info)$('reading').textContent=info
 panel.title='At '+Math.round(s)+' m along the route. Left and right follow travel. A dash means no modelled edge within 200 m.'
 if(mode==='all')return
 c.save();c.translate(x,y);c.rotate(angle)
 for(const [sign,road,water] of [[-1,leftRoad,leftWater],[1,rightRoad,rightWater]]){
  const end=sign*scale*Math.max(road||0,water||0)
  if(!end)continue
  c.beginPath();c.moveTo(0,0);c.lineTo(end,0)
  c.strokeStyle='#211b19cd';c.lineWidth=3;c.stroke()
  c.setLineDash([5,4]);c.strokeStyle='#fff4df';c.lineWidth=1.6;c.stroke();c.setLineDash([])
  for(const [m,colour] of [[road,'#ffc589'],[water,'#80e8f1']]){
   if(m===null)continue
   c.beginPath();c.arc(m*sign*scale,0,4.7,0,Math.PI*2)
   c.strokeStyle='#231d1b';c.lineWidth=2.5;c.stroke();c.fillStyle=colour;c.fill()
  }
 }
 c.restore()
}
