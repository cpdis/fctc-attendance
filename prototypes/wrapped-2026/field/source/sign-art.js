const params=new URLSearchParams(location.search)
export const design=['jarrah','mix','fly'].includes(params.get('sign'))?params.get('sign'):'jarrah'
export const clubPink='#d75b77'
export const display={jarrah:'Park',mix:'Park',fly:'FlyMedium'}
// Keep the original JPEG and its aspect ratio. The white artwork prints
// over the panel using screen blending. Black leaves the wood unchanged.
const insignia=new Image()
// Repeat one small layer instead of painting 35,000 flecks on every visit.
function makeEnamel(){
 const tile=document.createElement('canvas')
 tile.width=256;tile.height=300
 const ctx=tile.getContext('2d')
 let seed=98
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let i=0;i<2188;i++){
  const size=rand()*2.6
  ctx.fillStyle=rand()>.5?'#f1dab014':'#21130c16'
  ctx.fillRect(rand()*tile.width,rand()*tile.height,size,size)
 }
 return tile
}
const enamel=makeEnamel()
export async function loadFaces(){
 insignia.src=window.localMaps?.fctcLogo||'fctc-logo.jpg'
 const fonts=['Park','ParkWide','FlyMedium','FlyWide','FlyCondensed','FlyExtraWide','ParkNarrow','Display','Body','Mono']
 await Promise.all([insignia.decode(),...fonts.map(n=>document.fonts.load('32px '+n).catch(()=>[]))])
}
export function artwork(r,version=design){
 const c=document.createElement('canvas');c.width=1024;c.height=1200
 const ctx=c.getContext('2d')
 const cream='#fff4df',wood='#39241e'
 const fill=(color,x=0,y=0,w=1024,h=1200)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
 const label=(t,x,y,size,font,color,align='left',max=880)=>{
  ctx.textAlign=align;ctx.fillStyle=color;ctx.font=size+'px '+font+',Park,Display'
  ctx.fillText(t,x,y,max)
 }
 const number=String(r.id).padStart(2,'0')
 const year=r.runs+(r.runs===1?' RUN':' RUNS')
 const dist=Math.round(r.km).toLocaleString('en-AU')+' KM'
 const wed=r.wed+(r.wed===1?' WEDNESDAY':' WEDNESDAYS')
 const name=r.label.toUpperCase()
 const face=display[version]
 const full=version==='fly',detail=version!=='jarrah'
 const digits=detail?'FlyMedium':face
 fill(wood)
 ctx.strokeStyle=cream;ctx.lineWidth=7;ctx.beginPath();ctx.roundRect(23,23,978,1154,31);ctx.stroke()
 ctx.save()
 ctx.globalCompositeOperation='screen'
 ctx.imageSmoothingQuality='high'
 ctx.drawImage(insignia,47,36,274,274*insignia.naturalHeight/insignia.naturalWidth)
 ctx.restore()
 label('HERDSMAN',348,191,full?85:92,full?'FlyWide':'ParkWide',cream,'left',602)
 label('L A K E     /     2 0 2 6',352,277,54,'Body',cream,'left',594)
 fill(cream,65,375,894,6)
 label(name,58,666,full?268:298,face,cream,'left',902)
 label(wed,74,785,detail?84:90,detail?'FlyCondensed':'ParkNarrow',cream)
 fill(cream,64,845,895,6)
 label(number,77,1100,detail?210:224,detail?'FlyExtraWide':'ParkWide',clubPink,'left',343)
 label(year,941,977,detail?85:92,digits,cream,'right',503)
 label(dist,941,1093,detail?85:92,digits,cream,'right',505)
 fill(ctx.createPattern(enamel,'repeat'))
 return c
}
