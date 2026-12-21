import {Vector3} from './three.module.js'
import {track} from './track.js'
export const start=0,end=track.at(-1)[0],bridge=1862.52,southBridge=3554.35
const stations=track.filter(p=>p[0]<1840||p[0]>1873)
stations.push([1841.15,-.944,-21.127,11.97],[1853.3,.30,-8.9,12.05],[1871.8,.10,9.6,12.08])
stations.sort((a,b)=>a[0]-b[0])
const mix=(a,b,t)=>a+(b-a)*t
const clip=(v,a,b)=>Math.max(a,Math.min(b,v))
function smooth(a,b,s){const t=clip((s-a)/(b-a),0,1);return t*t*(3-2*t)}
// Extrapolate the approach bearings so the view stays level at both ends.
// GPS altitude has isolated excursions from 8 to 19 m along the lake edge.
// Bound and filter these rather than building steep hills on the flat path.
const raw=[],axis=[],pad=45
let k=1
for(let s=-pad-24;s<=Math.ceil(end)+pad+24;s++){
 while(k<stations.length-1&&stations[k][0]<s)k++
 const a=stations[k-1],b=stations[k],t=(s-a[0])/(b[0]-a[0])
 const elevation=h=>h<11||h>15?12.7:clip(h,11.78,13.37)
 raw.push(new Vector3(mix(a[1],b[1],t),mix(elevation(a[3]),elevation(b[3]),t)-12.06,mix(a[2],b[2],t)))
}
for(let i=24;i<raw.length-24;i++){
 const p=new Vector3(),s=i-24-pad
 for(let j=-10;j<=10;j++)p.addScaledVector(raw[i+j],(11-Math.abs(j))/121)
 const blend=smooth(225,278,Math.abs(s-bridge))
 let h=0
 for(let j=-24;j<=24;j++)h+=raw[i+j].y*(25-Math.abs(j))/625
 p.y=mix(p.y,h,blend)
 if(Math.abs(s-bridge)<18)p.lerp(new Vector3(.3-(s-1853.3)*.2/18.5,.012,s-bridge+.35),1-smooth(9.3,18,Math.abs(s-bridge)))
 // The second span runs east after the tight turn by the Discovery Centre.
 if(Math.abs(s-southBridge)<14){
  const u=s-southBridge
  const deck=new Vector3(758.9+u,.072,1157.95-u*.02238)
  // Soften the 90-degree turn without continuing the deck backwards.
  if(u< -6.7)deck.set(752.2+(u+6.7)*.08,.072,1158.1+(u+6.7))
  p.lerp(deck,1-smooth(5.4,12.9,Math.abs(u)))
 }
 axis.push(p)
}
export function point(s){
 const t=clip(s+pad,0,axis.length-1.001),i=Math.floor(t)
 return axis[i].clone().lerp(axis[i+1],t-i)
}
export function tangent(s,l=1){const d=point(s+l).sub(point(s-l));d.y=0;return d.normalize()}
export function offset(s,d,h=0){const t=tangent(s);return point(s).add(new Vector3(-t.z*d,h,t.x*d))}
export function altitude(s){return axis[clip(Math.round(s)+pad,0,axis.length-1)].y}
// Cache candidates for a terrain cell. The triangle inequality bounds which
// samples could beat the closest sample at its centre anywhere in the cell.
const cells=new Map(),step=16
function candidates(x,z){
 const a=Math.floor(x/step),b=Math.floor(z/step),key=a+b*1000
 if(cells.has(key))return cells.get(key)
 const u=(a+.5)*step,v=(b+.5)*step,near=[]
 let best=Infinity
 for(let i=1;i<axis.length-1;i+=6){
  const d=(axis[i].x-u)**2+(axis[i].z-v)**2
  if(d<best)best=d
 }
 const limit=(Math.sqrt(best)+step*1.415+4)**2
 for(let i=1;i<axis.length-1;i+=6){
  if((axis[i].x-u)**2+(axis[i].z-v)**2<=limit)near.push(i)
 }
 cells.set(key,near)
 return near
}
export function nearest(x,z){
 let best=Infinity,k=1
 const group=candidates(x,z)
 for(let i=0;i<group.length;i++){
  const j=group[i],p=axis[j],r=(p.x-x)**2+(p.z-z)**2
  if(r<best){best=r;k=j}
 }
 let index=k
 for(let j=Math.max(1,k-6);j<=Math.min(axis.length-2,k+6);j++){
  const p=axis[j],r=(p.x-x)**2+(p.z-z)**2
  if(r<best){best=r;index=j}
 }
 const p=axis[index],a=axis[index-1],b=axis[index+1]
 return [index-pad,Math.sqrt(best)*((b.x-a.x)*(z-p.z)-(b.z-a.z)*(x-p.x)>0?1:-1)]
}
