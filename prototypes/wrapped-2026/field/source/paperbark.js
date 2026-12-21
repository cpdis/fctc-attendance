import {fine} from './quality.js'
import {groundAt} from './banks.js'
import {sprays,foliage} from './sprays.js'
import {rind} from './rind.js'
import * as T from './three.module.js'
import {world,mobile,V,mix,material,place,surface,nearest} from './land.js'
import {local,fromPhoto} from './reference.js'

const tau=2*Math.PI,sin=Math.sin,cos=Math.cos
let seed=2148
const r=(a,b)=>mix(a,b,((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296))
const stock=()=>({v:[],uv:[],id:[],c:[]})
const dark=stock(),white=stock(),grain=stock(),twigs=stock(),sprigs=[]
function flush(mesh,mat,cast=true){
 const geo=new T.BufferGeometry()
 for(const [key,arr,n] of [['position',mesh.v,3],['color',mesh.c,3],['uv',mesh.uv,2]])geo.setAttribute(key,new T.Float32BufferAttribute(arr,n))
 geo.setIndex(mesh.id);geo.computeVertexNormals()
 mat.vertexColors=true;mat.side=T.DoubleSide
 return place(geo,mat,new V(),world,cast)
}
function branch(knots,radii,wash=1,pale=false,flakes=0){
 const mesh=pale?white:dark,curve=new T.CatmullRomCurve3(knots)
 const len=curve.getLength(),count=Math.max(8,Math.floor(len*6)),sides=flakes>35?21:9
 const {normals,binormals}=curve.computeFrenetFrames(count,false)
 const cs=curve.getSpacedPoints(count),shift=r(0,1)
 const ring=(t,angle,scale)=>{
  const i=Math.min(count-1,Math.floor(t*count)),f=t*count-i
  const k=t*(radii.length-1),a=Math.min(radii.length-2,Math.floor(k)),rad=mix(radii[a],radii[a+1],k-a)
  const depth=scale*(flakes>200?.84:1)*rad*(1+.065*sin(5*angle+7*t)+.038*sin(angle*8-t*2)+.055*sin(t*28+2*angle))
  const around=normals[i].clone().lerp(normals[i+1],f),across=binormals[i].clone().lerp(binormals[i+1],f)
  return cs[i].clone().lerp(cs[i+1],f).addScaledVector(around,cos(angle)*depth).addScaledVector(across,sin(angle)*depth)
 }
 for(let i=0;i<=count;i++){
  const t=i/count
  for(let k=0;k<=sides;k++){
   const a=k/sides*tau,idx=mesh.v.length/3,p=ring(t,a,r(.978,1.025))
   mesh.v.push(...p.toArray());mesh.uv.push(shift+k/sides*Math.min(1.4,radii[0]*4.6),t*len*.67)
   const amt=wash*(.77+.16*sin(3*a+4*t)+.12*cos(24*t+7*a))*r(.68,1.2)
   mesh.c.push(amt,amt*(pale?.99:.88),amt*(pale?.97:.82))
   if(i&&k<sides){let j=idx-sides-1;mesh.id.push(j,j+1,idx,idx,j+1,idx+1)}
  }
 }
 // Tear the outer layer into curling sheets. Darken the recessed side of
 // each fold. Interpolate along the trunk between its coarser mesh rings.
 for(let j=0;j<flakes;j++){
  const a=r(0,tau),row=Math.floor(r(0,count-3)),d=Math.floor(r(1,4)),w=r(.054,.228)
  const tint=wash*r(.29,1.25),lift=r(.041,.146),dir=r(-.33,.33),sx=r(.12,.86),sy=r(0,.6)
  const tears=Array.from({length:2*d+2},()=>r(.09,1.15))
  const segments=d*3+2
  for(let i=0;i<=segments;i++){
   const u=i/segments,t=(row+.37+u*d*(.59+.3*sin(j*11)))/count
   const width=w*Math.pow(Math.max(0,sin(Math.PI*u)),.57)
   const twist=.065*sin(j*2+u*5.5)+.018*cos(i*4+j)
   for(let e=0;e<3;e++){
    const idx=grain.v.length/3,side=e-1
    const ang=a+u*dir+twist+width*side*(.25+.61*tears[(i+e)%tears.length])
    const curl=lift*(1-u)**1.6*(e===2?1.48:e===1?.78:.12)
    const p=ring(t,ang,.991+curl+.02*sin(i+j)+.012*e)
    grain.v.push(...p.toArray());grain.uv.push(sx+.019*e,sy+u*.174)
    const tone=tint*(e===2?1.27:e===1?.75:.18)
    grain.c.push(tone,tone*.96,tone*.91)
    if(i&&e<2)grain.id.push(idx-3,idx-2,idx,idx,idx-2,idx+1)
   }
  }
 }
 return cs
}
// Small branchlets have a bent spine and taper toward the leaf sprays.
function shoot(p,dir,len,radius,depth,light){
 let a=p.clone(),end
 const bend=r(-.38,.38),bendZ=r(-.38,.38)
 for(let k=0;k<4;k++){
  let f=k/3
  if(k){a=a.clone().addScaledVector(dir,len/3);dir.add(new V(bend*.46,r(-.21,.15),bendZ*.49)).normalize()}
  const ax=new V().crossVectors(dir,new V(0,0,1)).normalize(),bz=new V().crossVectors(dir,ax)
  for(let i=0;i<=4;i++){
   const angle=i*tau/4,rad=radius*(1-f*.79),n=twigs.v.length/3
   const pt=a.clone().addScaledVector(ax,rad*cos(angle)).addScaledVector(bz,rad*sin(angle))
   twigs.v.push(...pt.toArray());twigs.uv.push(i/4,f)
   twigs.c.push(.62*light,.56*light,.48*light)
   if(k&&i<4&&(!mobile||depth>0))twigs.id.push(n-5,n-4,n,n,n-4,n+1)
  }
  if(k>0&&depth>0){
   const d=dir.clone().add(new V(r(-1.3,1.3),r(-.36,.83),r(-1.25,1.25))).normalize()
   shoot(a,d,len*r(.43,.72),radius*r(.35,.6),depth-1,light)
  }else if(k>1&&depth===0){
   const size=r(.83,1.74)*Math.min(len*1.15,1.25)
   const card=[a.clone(),size,light*r(.55,1.18),r(0,tau)]
   if(a.z>-6&&a.z<13&&a.x>-1.8&&a.x<3.1&&a.y<6.14)continue
   sprigs.push(card)
  }
 }
}
// Keep the projected branches in place. Where a trunk meets the lake,
// continue it below the water surface and widen the drowned foot.
const stemsAt=new Set(),stumps=[]
const farFork=new V(3.18,1.74,17.54)
function groundRoot(p,q,rad,light,pale){
 const low=Math.max(-1.31,groundAt(p.x,p.z)-.31)
 if(p.y<=low+.05)return
 const d=p.clone().sub(q)
 const toe=p.clone().addScaledVector(d,Math.min(.33,(p.y-low)/Math.max(.05,-d.y)))
 toe.y=low
 stumps.push([[toe,toe.clone().lerp(p,.66),p.clone().lerp(q,.104)],[rad*1.4,rad*1.12,rad*.99],light,pale])
}
const spans=[]
// x and y in the reference, distance from the start of the bridge, radius.
function anchor(data,brightness,pale,peels,leafCount=0){
 const path=data.map(([x,y,z])=>fromPhoto(x,y,z))
 const cs=branch(path,data.map(a=>a[3]),brightness,pale,peels)
 if(data[0][1]>=480&&data[0][1]>data[1][1])groundRoot(path[0],path[1],data[0][3],brightness,pale)
 if(leafCount)spans.push([cs,leafCount])
}
function skeleton(){
 anchor([[61,669,1.65,.34],[79,598,1.72,.277],[117,501,1.88,.249],[173,375,2.17,.229],[208,281,2.53,.207],[237,175,2.95,.19],[273,65,3.54,.178],[318,-53,4.1,.162]],.69,false,374)
 anchor([[181,350,2.35,.146],[217,302,3.62,.152],[264,258,5,.126],[336,202,6.8,.112],[372,141,7.9,.088],[407,42,9.4,.055],[485,-111,10.3,.025]],1.63,true,85,5)
 anchor([[188,369,2.19,.109],[215,318,3.55,.108],[281,290,5.5,.11],[338,274,7.2,.086],[384,245,8.27,.083],[420,235,9.6,.068],[472,211,10.36,.063],[535,195,10.7,.034],[598,181,11.9,.012]],1.84,true,76)
 anchor([[414,236,9.48,.058],[472,234,10.7,.048],[526,264,11.9,.035],[565,304,12.7,.018],[606,326,14,.003]],.95,false,5)
 anchor([[5,235,3,.104],[101,209,3.8,.088],[157,199,4.14,.085],[190,152,4.5,.066],[216,119,5,.045]],2.4,true,18,6)
 anchor([[607,574,4.5,.178],[585,482,4.9,.128],[561,380,5.28,.112],[531,267,5.83,.094],[515,177,6.34,.085],[526,30,6.72,.057],[477,-48,7,.028]],2.05,true,164,6)
 anchor([[572,549,5,.112],[553,490,5.1,.087],[519,411,5.7,.069],[511,363,6.17,.05],[470,293,6.8,.023]],2.8,true,92,2)
 anchor([[754,633,3.84,.277],[739,547,3.83,.191],[721,453,3.9,.176],[717,315,4.1,.167],[752,219,4.42,.143],[768,82,5.2,.132],[784,-60,6.8,.088]],1.12,true,170,8)
 anchor([[725,464,3.92,.095],[685,402,4.76,.09],[660,339,5.5,.05],[674,271,6,.034],[638,224,7,.012]],1.87,true,82,5)
 anchor([[725,391,3.9,.126],[665,314,5.4,.09],[594,283,6.4,.062],[546,231,7.8,.048],[472,166,8.91,.026]],1.04,false,8,6)
 // Fine dry limbs in the banks and the crown of the old leaning tree.
 anchor([[199,327,2.4,.091],[160,291,3.85,.08],[117,266,4.42,.06],[73,262,5.48,.037],[13,230,6.8,.019]],1.7,true,21)
 anchor([[609,504,6.5,.122],[670,469,7.7,.083],[728,445,8.1,.064],[788,447,9,.032]],1.45,true,17)
 anchor([[489,491,13.4,.096],[562,478,12.9,.085],[631,444,10.2,.062],[700,441,9.4,.029]],1.71,true,28)
 anchor([[440,247,9.8,.03],[474,258,10,.022],[487,281,10.1,.018],[515,304,10.1,.008]],.75,false,0)
 anchor([[400,233,9.3,.038],[433,223,9.5,.029],[466,224,9.6,.019],[508,258,9.7,.008]],1.14,false,0)
 // Far-bank silhouettes. Their bases stay outside the path as it turns west.
 anchor([[358,480,27,.33],[338,424,27.5,.29],[309,368,27.8,.25],[288,321,28,.22],[251,261,29,.157],[234,176,29.5,.11],[246,77,31,.054]],.84,false,36,9)
 anchor([[343,436,27.25,.174],[352,399,27.5,.141],[372,357,24,.092],[395,323,25.8,.071],[421,255,26.6,.052],[494,167,28,.027]],1.25,false,9,3)
 anchor([[342,435,27.25,.131],[317,380,27.75,.115],[281,346,24.8,.093],[240,324,25.8,.081],[185,279,27,.045]],1.43,true,27)
 anchor([[173,495,16,.247],[216,440,16.7,.225],[268,398,17.8,.164],[315,354,19.5,.15],[380,321,21,.13],[422,286,22,.075],[457,229,23,.046]],1.36,true,72,3)
 anchor([[433,492,21,.19],[437,424,21.2,.19],[435,356,21.3,.183],[430,292,22,.157],[439,215,25.4,.138],[442,65,26,.082]],.79,false,20,4)
}
// Fine, open sprays with small leaves let the sun through. There is no
// photograph in the renderer, even on distant branches.
function leaves(){
 const c=document.createElement('canvas');c.width=c.height=768
 const ctx=c.getContext('2d')
 function leaf(x,y,angle,len,n){
  let x1=x+cos(angle)*len,y1=y+sin(angle)*len
  ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo((x+x1)/2+r(-12,12),(y+y1)/2+r(-12,12),x1,y1)
  ctx.strokeStyle='rgba(52,43,34,.9)';ctx.lineWidth=.55+n*.63;ctx.stroke()
  if(n){
   for(let i=0;i<5;i++){
    const q=r(.28,.96),a=angle+r(-.91,.91)
    leaf(mix(x,x1,q),mix(y,y1,q),a+cos(a)*.21,len*r(.53,.78),n-1)
   }
  }else{
   for(let i=0;i<17;i++){
    const q=r(.08,1.16),u=mix(x,x1,q)+r(-8,8),v=mix(y,y1,q)+r(-8,8)
    let a=angle+r(-1.1,1.1)
    ctx.beginPath();ctx.ellipse(u,v,r(.76,1.72),r(3.6,8.6),a-Math.PI/2,0,tau)
    ctx.fillStyle='hsl('+r(62,106)+','+r(9,32)+'%,'+r(21,54)+'%)';ctx.fill()
   }
  }
 }
 for(let i=0;i<5;i++)leaf(380,410,r(0,tau),168,3)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return t
}
// Keep openings in the crown fixed in world space. Project a branch tip
// back to the measured view once at planting time to decide how much
// foliage to keep. The camera can then move freely through these gaps.
const eye=local(-.581,1.47,-3.482)
const inversePose=new T.Matrix4().makeRotationY(.16541)
const rel=new V()
function opening(p){
 const q=rel.subVectors(p,eye).applyMatrix4(inversePose)
 if(q.z<2.9||q.y<1.1)return 1
 const dist=.9935*q.z-.1138*q.y
 const x=384-646.406*q.x/dist,y=512-646.406*(.9935*q.y+.1138*q.z)/dist
 const gap=(a,b,w,h)=>Math.max(0,1-((x-a)/w)**2-((y-b)/h)**2)
 const depth=Math.max(Math.min(1,Math.max(.25,(q.z-5)/7)),gap(39,13,181,133))
 const prune=Math.max(.84*gap(334,360,159,142),.98*gap(643,348,162,163),
  .84*gap(488,285,157,103),.90*gap(54,25,185,132),.92*gap(82,354,112,137))
 return 1-prune*depth
}
function canopy(){
 const mat=new T.MeshLambertMaterial({map:leaves(),side:T.DoubleSide,alphaTest:.26,alphaToCoverage:true})
 foliage(mat)
 // Thin sprays along the verge break up the skyline and hide hard branch tips.
 for(let [x,y,z,w,h,n] of [[69,153,7,175,143,51],[114,92,12,78,61,29],[694,224,9,95,57,38],[731,102,7,61,148,40],[421,149,14,123,62,29],[98,464,6,84,44,29],[615,458,16,91,36,30],[232,442,15,59,37,19]]){
  for(let k=0;k<n;k++){
   const p=fromPhoto(x+r(-w,w),y+r(-h,h),z+r(-1.6,1.6))
   const leaf=[p,r(.46,1.62),r(.42,1.09),r(-1.16,1.16)]
   if(p.y>2.64||Math.abs(nearest(p.x,p.z)[1])>2.74)sprigs.push(leaf)
  }
 }
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(1,1),mat,sprigs.length)
 const pendant=sprays()
 const dummy=new T.Object3D()
 sprigs.forEach(([p,sz,k,ang],i)=>{
  // Thin the dense bank above the fork. Retain gaps between sprays.
  const thin=p.x<-1.68&&p.y<6.45&&p.z>-5&&p.z<13
  sz*=opening(p)
  if(i%7===0&&p.y>3.5)pendant.add(p,sz*.94,ang,k*.9)
  if(thin)sz*=.72
  dummy.position.copy(p)
  dummy.rotation.set(r(-.91,.91),ang,r(-2,2));dummy.scale.set(sz*1.2,sz,1);dummy.updateMatrix()
  mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,new T.Color().setRGB(k*.91,k,k*1.06))
 })
 mesh.castShadow=mesh.receiveShadow=true;world.add(mesh)
 return pendant
}
// Continue the traced trunks above the top of the reference frame.
// Use diverging forks and drooping tips to frame the eye-level crossing.
function overhang(crown){
 const limbs=[
  [[318,-53,4.1,.162],[366,-137,4.26,.148],[389,-216,4.61,.109],[430,-264,4.93,.085],[496,-281,5.24,.061],[612,-309,6,.015]],
  [[367,-137,4.26,.111],[350,-202,4.1,.084],[295,-302,4.3,.061],[234,-375,5,.046],[105,-416,5.44,.015]],
  [[316,-53,4.1,.104],[302,-126,3.5,.076],[228,-177,3.25,.054],[127,-232,2.74,.031],[47,-266,2.5,.008]],
  [[389,-216,4.61,.082],[472,-289,4.32,.068],[538,-398,4.17,.042],[555,-523,3.61,.018]],
  [[784,-60,6.8,.088],[773,-143,6.23,.08],[693,-220,5.92,.063],[609,-215,5.42,.046],[546,-269,5.29,.024]],
  [[721,453,3.9,.098],[745,407,4.16,.083],[756,370,4.96,.071],[796,332,5.3,.058],[817,303,6,.024]],
  [[237,175,2.95,.039],[188,152,3.29,.023],[158,144,3.62,.019],[114,164,3.92,.012]],
  [[420,235,9.6,.055],[396,216,9.9,.043],[408,186,10.31,.034],[391,155,11.1,.016]],
  [[526,264,11.9,.034],[515,256,11.35,.027],[503,222,11,.021],[481,211,10.79,.012]],
  [[561,380,5.28,.059],[583,348,5.52,.043],[600,302,6.03,.024],[623,269,6.75,.012]]
 ]
 for(const [i,knots] of limbs.entries()){
  const pts=knots.map(([x,y,z])=>fromPhoto(x,y,z))
  branch(pts,knots.map(k=>k[3]),i<3?.82:1.22,i===4||i===5,10)
  for(let j=1;j<pts.length;j++){
   const tall=i<5
   crown.fan(branch,pts[j],i*1.8+j*2.4,tall?r(1.35,2.15):r(.68,1.32),tall?2:1,r(.48,1.09),tall?.66:.2)
  }
 }
 // Fine sprays on the sunrise side. Keep the open view under the arch.
 for(const [x,y,z] of [[338,274,7.2],[477,209,10.4],[565,304,12.7],[335,202,6.8],[510,201,10.55],[157,199,4.14],[380,321,21],[525,177,6.34],[101,209,3.8]]){
  crown.fan(branch,fromPhoto(x,y,z),r(0,tau),r(.64,1.45),1,r(.74,1.31),.18)
 }
 // Reconnect the thin upright stems on the far bank to their neighbours.
 // Use a few bare forks in front of the canopy at the waterline.
 for(const [x,z,dx] of [[101,19,29],[176,22,-78],[220,22,-17],[292,28,-66],[362,31,-11],[394,31,12],[415,31,53],[545,19,-23],[637,18,-42],[700,17,-51]]){
  if(!stemsAt.has(x))continue
  const swing=dx>0?-1:1
  const fork=[[x+dx*.21,364,z+.69],[x+dx*.21+19*swing,322,z+.8],[x+dx*.21+53*swing,294,z+.9],[x+dx*.21+75*swing,275,z+.52]]
  const pts=fork.map(k=>fromPhoto(...k))
  branch(pts,[.062,.047,.034,.012],1.43,false)
  for(let k=2;k<4;k++)crown.fan(branch,pts[k],r(0,tau),r(1.16,2.27),1,r(.74,1.54),r(.47,1.2))
 }
 // Lateral branches in the window over the water. Small clusters of
 // leaves catch the morning light below the main crown.
 for(const knots of [
  [[159.62,364,22.69,.056],[143,374,22,.038],[101,392,21.8,.026],[69,414,21.4,.008]],
  [[359.69,364,31.69,.046],[389,345,30.6,.039],[399,315,29.9,.03],[414,296,29.1,.012]],
  [[359.69,364,31.69,.039],[346,353,30.5,.026],[348,338,30,.016],[356,311,29,.007]],
  [[435,356,21.3,.065],[467,365,23,.052],[491,399,23.5,.031],[524,410,23.6,.007]],
  [[531,267,5.83,.046],[562,261,6.42,.031],[583,251,6.85,.012],[619,216,7.3,.006]],
  [[745,407,4.16,.035],[681,385,5.37,.028],[663,370,5.91,.024],[639,365,6.73,.007]]
 ]){
  const [col]=knots[0]
  if(col===159.62&&!stemsAt.has(176)||col===359.69&&!stemsAt.has(362))continue
  const pts=knots.map(k=>fromPhoto(...k))
  branch(pts,knots.map(k=>k[3]),1.22,false)
  crown.fan(branch,pts[3],r(0,tau),r(.56,1.74),1,r(.94,1.56),.04)
 }
 // Fine sprays catching light in the gaps over the far landing.
 for(const [x,y,z,heading,length] of [
   [309,368,27.8,1.5,2.1],[372,357,24,2.1,1.46],[395,323,25.8,1.2,1.34],
   [435,356,21.3,2.8,1.83],[433,423,21.2,2.03,1.25],[240,324,25.8,1.12,1.47],
   [685,402,4.76,.26,.76],[562,478,12.9,2.76,1.18],[268,398,17.8,.21,1.19]
 ]){
  crown.fan(branch,fromPhoto(x,y,z),heading,length,1,r(1.62,2.4),.58)
 }
 // Trace the diagonal shadow across the planks back to a fork over
 // the wetland. This is one possible depth for the branch in photo 07.
 // It stays fixed in the world when the light or camera changes.
 const arm=[farFork,new V(2.48,1.55,18),new V(1.68,1.92,18.12),
  new V(.83,2.4,18),new V(.23,2.62,18.08),new V(-.54,3.21,18.21),
  new V(-.93,4.08,18.3)]
 branch(arm,[.098,.086,.079,.086,.067,.041,.009],1.28,false)
 branch([arm[2],new V(1.27,2.41,18.7),new V(1.16,2.9,19.2),new V(.74,3.17,19.4)],[.044,.035,.022,.005],1.14,false)
 crown.fan(branch,arm[5],-1.9,1.04,1,1.45,.72)
 crown.fan(branch,arm[6],.87,1.57,1,1.36,.63)
 crown.finish()
}
export function paperbarks(){
 skeleton()
 // Slender, sunlit stems against the far edge. Preserve the path through the fork.
 for(const [x,z,w,dx] of [[101,19,.13,29],[176,22,.17,-78],[220,22,.084,-17],[249,23,.08,-12],[292,28,.12,-66],[310,30,.09,-18],[327,30,.09,18],[362,31,.135,-11],[394,31,.11,12],[415,31,.15,53],[471,20,.13,52],[500,20,.17,71],[545,19,.13,-23],[637,18,.21,-42],[700,17,.113,-51]]){
  const a=fromPhoto(x,498,z)
  const [,d]=nearest(a.x,a.z)
  if(Math.abs(d)<1.7)continue
  stemsAt.add(x)
  anchor([[x,516,z,w*1.4],[x+dx*.15,424,z+.3,w],[x+dx*.21,364,z+.69,w*.87],[x+dx*.66,305,z+1,w*.76],[x+dx*.8,228,z+1.5,w*.6],[x+dx,135,z+1.7,w*.3]],r(.65,2),x%2===0,18,3)
 }
 // Additional trees occupy the two banks and the far edge of the channel.
 for(let i=0;i<114;i++){
  let z=r(-10,32),x=(i%2===0?-1:1)*r(4.8,21)
  if(i<36){z=r(19,38);x=r(-14,13)}
  if(x<0&&z>21&&i>36)continue
  const p=local(x,z>2&&z<17?-1.6:-.53,z)
  const [,d]=nearest(p.x,p.z)
  if(Math.abs(d)<3.45)continue
  const h=r(6.2,13.1),width=r(.075,.24),w=r(-3.2,3.2),knots=[]
  for(let j=0;j<6;j++){
   const a=j/5
   knots.push(p.clone().add(new V(w*a+r(-.33,.33),a*h,r(-.59,.56))))
  }
  // Keep the narrow band of reflected sky open between the two stems
  // at the far landing. These trees sit behind the measured silhouettes.
  if(i===5||i===11){
   const shift=i===5?[.56,.56,.08,-.08,0,0]:[-.53,-.52,-.11,0,0,0]
   knots.forEach((p,j)=>p.x+=shift[j])
  }
  if(i===21)knots[1].copy(farFork)
  const cs=branch(knots,[width*1.5,width,width*.72,width*.56,width*.35,.02],r(.78,2.44),r(0,1)>.45,6)
  groundRoot(knots[0],knots[1],width*1.5,1.21,true)
  spans.push([cs,5])
 }
 for(const [cs,n] of spans){
  for(let i=0;i<n;i++){
   const root=cs[Math.floor(r(.50,.99)*cs.length)],a=i*2.39+r(0,1.9)
   const d=new V(cos(a),r(.15,1.28),sin(a)).normalize()
   shoot(root,d,r(1.25,3.06),r(.027,.073),2,r(.42,1.18))
  }
 }
 // Continue the limbs visible only outside the portrait reference. Leave the
 // existing random sequence above intact so the approach keeps its layout.
 anchor([[-169,621,2.11,.285],[-142,500,2.27,.25],[-128,402,2.58,.206],[-94,303,2.88,.188],[-55,261,2.91,.155],[5,235,3,.107]],1.89,true,77)
 anchor([[-94,303,2.88,.128],[-139,214,3.16,.102],[-155,121,3.83,.071],[-211,19,3.99,.036],[-261,-22,4.55,.006]],1.76,true,53)
 anchor([[612,593,4.25,.159],[607,574,4.5,.158],[585,482,4.9,.122]],2.18,true,62)
 anchor([[609,504,6.5,.141],[622,533,6.37,.145],[640,574,6.44,.162]],1.45,true,22)
 anchor([[489,491,13.4,.084],[465,503,13.35,.111],[447,520,13.4,.131]],1.53,true,17)
 anchor([[442,204,11.72,.052],[472,211,10.36,.056],[520,206,10.53,.035],[547,224,11.19,.015],[601,237,11.8,.003]],.91,false,6)
 overhang(canopy())
 for(const base of stumps)branch(...base)
 flush(dark,rind(.44))
 flush(white,rind(.94))
 fine(flush(grain,surface('bark_willow_02',0xf6ede0,1.0)))
 flush(twigs,material(0x67584a))
}
