import {edges} from './edges.js'
import {row} from './footprint.js'
export {paved,street} from './footprint.js'

// Notes 7, 16, 21 and 22 override incomplete trail surface tags.
// Both bridge decks remain independent of the surface underneath.
const pavedRanges=[[0,82],[444,536],[1871,2115],[3561,4125],[4634,5347],[6778,7266]]
for(let i=0;i<edges.cover.length;i++){
 const s=i*5
 if(pavedRanges.some(([lo,hi])=>s>=lo&&s<=hi))edges.cover[i][0]=1
 if(s>=4130&&s<=4625||s>=5355&&s<=6100)edges.cover[i][0]=0
}
export function removed(r){
 return r[0][0]>902&&r[0][0]<904&&Math.abs(r[0][1]+989.6)<1
}
export function openGrass(s,d){
 if(s>2164&&s<3110&&d> -15&&d<44||s>4180&&s<4470&&d>3&&d<45)return true
 if(s>7300&&s<7780&&d>3&&d<89)return true
 return d>0&&(s>186&&s<327||s>3120&&s<3450&&d>7||s>1926&&s<2075)
}
// Each row corresponds to five metres along the GPX. The second number
// measures nearby streets to the right or the nearest line of houses.
export function profile(s){
 return edges.cover[Math.min(edges.cover.length-1,Math.max(0,Math.round(s/5)))]
}
export function lawn(s,d,tree,wet){
 if(openGrass(s,d))return 1
 if(Math.abs(s-1862)<212||wet>.16||tree>5)return 0
 const [hard,gap]=profile(s)
 const street=d>0?Math.max(0,Math.min(1,(72-gap)/42)):0
 return Math.max(street,hard*.92)*(1-Math.max(0,tree-1)*.12)
}

// Restrict the mask to actual footprints. A broad bounding box around a
// block of flats would also clear trees in its internal garden.
const roofs=new Set()
for(const [ring] of edges.blocks){
 if(removed(ring))continue
 const z=ring.map(p=>p[1])
 for(let v=Math.floor(Math.min(...z));v<=Math.ceil(Math.max(...z));v++){
  const hits=[]
  for(let i=1;i<ring.length;i++){
   const [x,a]=ring[i-1],[u,b]=ring[i]
   if((a>v)!==(b>v))hits.push(x+(v-a)*(u-x)/(b-a))
  }
  hits.sort((a,b)=>a-b)
  for(let j=1;j<hits.length;j+=2)for(let x=Math.floor(hits[j-1]);x<=hits[j];x++)roofs.add(row(x,v))
 }
}
export const built=(x,z)=>roofs.has(row(x,z))
