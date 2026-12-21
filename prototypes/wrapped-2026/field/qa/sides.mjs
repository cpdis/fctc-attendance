import {track} from '../source/track.js'
import {sample,vegetation,water} from '../source/habitat.js'
import {writeFile} from 'node:fs/promises'
const length=track.at(-1)[0],table=[]
function cross(s,sign){
 const k=track.findIndex(p=>p[0]>s),a=track[k-1],b=track[k]
 const dx=b[1]-a[1],dz=b[2]-a[2],l=Math.hypot(dx,dz),t=(s-a[0])/(b[0]-a[0])
 const rows=[]
 for(const d of [5,10,15,20,25,30]){
  const x=a[1]+dx*t-sign*d*dz/l,z=a[2]+dz*t+sign*d*dx/l
  rows.push([sample(x,z),vegetation(x,z),water(x,z)])
 }
 return rows
}
for(let s=0;s<length;s+=5)table.push([s,cross(s,-1),cross(s,1)])
for(let s=0;s<length;s+=250){
 const row=[s]
 for(let side of [1,2]){
  const cells=table.filter(r=>r[0]>=s&&r[0]<s+250).flatMap(r=>r[side])
  for(const test of [r=>r[0]>=4,r=>r[1]>.45&&r[0]<4,r=>r[2]>.52])row.push(Math.round(cells.filter(test).length*100/cells.length))
 }
 console.log(...row)
}
await writeFile(new URL('transects.json',import.meta.url),JSON.stringify(table,(_,v)=>typeof v==='number'?+v.toFixed(2):v))
