// Sample the final triangles, including the shaped bridge channels and
// marsh. The source polygons alone cannot explain these cuts in the land.
import {terrain,meshHeight} from '../source/terrain.js'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const tiles=new Map()
terrain(geo=>{
 const [a,b,n]=geo.userData.grid
 tiles.set(a+1000*b,{n,pos:geo.attributes.position.array})
})
const lake=Number(readFileSync(new URL('../source/land.js',import.meta.url),'utf8').match(/lake\.position\.set\(900,([-.\d]+),0\)/)[1])
assert(Number.isFinite(lake))
const height=(x,z)=>meshHeight(tiles,x,z)
function shore([x,z,dx,dz]){
 const at=d=>height(x+dx*d,z+dz*d)-lake
 if(at(0)<=0)return 0
 for(let i=1;i<=2000;i++){
  if(at(i/10)>0)continue
  let a=(i-1)/10,b=i/10
  for(let j=0;j<8;j++){
   const m=(a+b)/2
   if(at(m)>0)a=m
   else b=m
  }
  return Math.round(5*(a+b))/10
 }
 return null
}
const rays=JSON.parse(readFileSync(0,'utf8'))
process.stdout.write(JSON.stringify(rays.map(shore)))
