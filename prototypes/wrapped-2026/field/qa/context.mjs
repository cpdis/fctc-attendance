import {PMTiles} from '../../../../../projects/cup-2026/node_modules/pmtiles/dist/esm/index.js'
import {VectorTile} from '../../../../../projects/cup-2026/node_modules/@mapbox/vector-tile/index.js'
import Protobuf from '../../../../../projects/cup-2026/node_modules/pbf/index.js'
import {readFile,writeFile} from 'node:fs/promises'
import {nearest} from '../source/centreline.js'
const base=new URL('../../../../../projects/cup-2026/public/basemap.pmtiles',import.meta.url)
const bytes=await readFile(base)
const tiles=new PMTiles({getKey:()=>base.href,getBytes:async(offset,length)=>({data:bytes.buffer.slice(bytes.byteOffset+offset,bytes.byteOffset+offset+length)})})
const X=lon=>Math.floor((lon+180)/360*32768)
const Y=lat=>Math.floor((1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*32768)
const space=([x,y])=>[Math.round((x-115.79615)*943800)/10,Math.round((-31.91933-y)*1111950)/10]
const roads=[],structures=[]
for(let i=X(115.7938);i<=X(115.8178);i++)for(let j=Y(-31.9074);j<=Y(-31.9313);j++){
 const data=await tiles.getZxy(15,i,j)
 const tile=new VectorTile(new Protobuf(new Uint8Array(data.data)))
 for(const [id,layer] of Object.entries(tile.layers)){

  if(!['roads','buildings'].includes(id))continue
  for(let k=0;k<layer.length;k++){
   const feature=layer.feature(k),{geometry:g,properties:p}=feature.toGeoJSON(i,j,15)
   for(const each of (g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[])){
    const line=each.map(space)
    const d=line.map(([x,z])=>nearest(x,z))
    if(d.every(([s,y])=>Math.abs(y)>128))continue
    roads.push([p,line])
   }
   for(const each of (g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[])){
    const line=each[0].map(space)
    const [s,d]=nearest(...line[0])
    if(Math.abs(d)<116)structures.push([p,line])
   }
  }
 }
}
// Exclude road labels and private attributes. Keep only geometry that
// affects the verge, the two bridge spans and distant roof silhouettes.
const local=roads.filter(([p])=>['primary','primary_link','residential','unclassified','secondary'].includes(p.kind_detail))
const streets=local.map(([p,line])=>[p.kind_detail==='primary'?7.7:6.2,line])
const blocks=structures.map(([,ring])=>ring)
const bridges=roads.filter(([p])=>p.name==='Herdsman Loop Trail'&&p.is_bridge).map(([,line])=>line)
console.log(streets.length,'roads',blocks.length,'buildings',bridges)
const data={streets,blocks,bridges}
await writeFile(new URL('../source/edges.js',import.meta.url),'// © OpenStreetMap contributors via Protomaps. See credits.txt.\nexport const edges='+JSON.stringify(data)+'\n')
