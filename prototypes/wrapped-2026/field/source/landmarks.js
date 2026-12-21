import {batch} from './fixture.js'
import {playgrounds} from './playgrounds.js'
import {furniture} from './furniture.js'

// Small landmarks from the field observations. These use a separate seed
// so adding a perch never relocates an established paperbark.
let seed=335
function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
const cream=0xdfd1ad
// The observed bare trees are a landmark from the causeway. Model the
// forked crown, curved black bills and pale backs on the high perches.
function perch(x,z,h){
 const {finish,ball,limb}=batch(x,z,'Ibis roost')
 function ibis([a,y,b]){
  const ink=0x292a25
  limb([a,y,b],[a+.03,y+.23,b],.013,.014,ink)
  limb([a+.1,y,b],[a+.1,y+.24,b],.013,.014,ink)
  ball(a,y+.29,b,.279,.123,.127,0xe6e3d7)
  ball(a-.212,y+.374,b,.08,.145,.08,cream)
  ball(a-.245,y+.51,b,.071,.09,.078,ink)
  limb([a-.26,y+.52,b],[a-.396,y+.489,b],.028,.022,ink)
  limb([a-.396,y+.489,b],[a-.488,y+.41,b],.022,.004,ink)
 }
 function fork(a,v,r,n){
  const b=a.map((k,i)=>k+v[i])
  limb(a,b,r,r*.68,n<2?0x76604f:0x837265)
  if(n===0)return
  const u=[v[0]*.77+random()-.5,v[1]*(.57+random()*.33),v[2]*.71+random()-.5]
  fork(b,u,r*.64,n-1)
  const theta=random()*6.283,size=(.65+random()*.5)*Math.hypot(...v)
  const off=[Math.sin(theta)*size*.58,size*(.08+.46*random()),Math.cos(theta)*size*.56]
  if(n===2&&random()<.27)ibis(b.map((q,i)=>q+off[i]*.5))
  fork(b,off,r*.48,n-1)
 }
 limb([0,-2,0],[.15,2,0],.49,.317)
 for(let j=0;j<3;j++)fork([.15,1.94,0],[Math.cos(2*j)*1.3,h*(.16+.041*j),Math.sin(2*j)*1.1],.21,6)
 finish()
}
export function landmarks(){
 playgrounds();furniture()
 for(const p of [[184,-28,16],[198,-33,11],[177,-36,13],[224,-44,12]])perch(...p)
}
