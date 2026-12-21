import {artwork} from './sign-art.js'
import {year} from './year.js'
import * as T from './three.module.js'
import {V,R,mobile,world,bridge,southBridge,end,point,offset,tangent,material,surface,place} from './land.js'
const pi=Math.PI
const timber=surface('weathered_planks',0xe9dcd0,.65), oak=surface('weathered_planks',0xad9981,.86)
timber.color.setRGB(5.37,5.88,6.11)
oak.color.setRGB(3.12,3.22,3.42)
timber.roughness=.92
// Reduce the glare at grazing angles from the weathered plank tops.
// Leave the sign timber untouched.
const boards=timber.clone()
boards.onBeforeCompile=sh=>{
 sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`
  vec3 direct=reflectedLight.directDiffuse;
  outgoingLight-=.14*reflectedLight.directSpecular+vec3(.05,.055,.18)*direct;
  outgoingLight+=.16*reflectedLight.indirectDiffuse;
  #include <opaque_fragment>
 `)
}
const iron=material(0x4c4a41,{roughness:.56,metalness:.67})
const posts=surface('weathered_planks',0xc6bdb7,.92)
const rail=surface('weathered_planks',0xfff4e3,.48)
rail.color.setRGB(5.31,5.1,4.76)
rail.roughness=.87
const parts=new Map()
// Map one strip from a real plank texture onto each timber. The narrow face
// runs across the grain. Batch matching pieces to keep the deck inexpensive.
function beam(parent,w,h,l,x,y,z,mat,along='z',tilt=0){
 const g=new T.BoxGeometry(w,h,l);
 const p=g.attributes.position,uv=g.attributes.uv
 const a=R(.006,.04)+Math.floor(R(0,8))/9,b=R(0,1)
 for(let k=0;k<p.count;k++){
  const xx=p.getX(k),yy=p.getY(k),zz=p.getZ(k)
  const v=along==='x'?xx:along==='y'?yy:zz
  const u=along==='x'?yy+zz:along==='y'?xx+zz:xx+yy
  uv.setXY(k,a+.03+u*.21,b+v*.43)
 }
 g.rotateX(tilt);g.translate(x,y,z)
 if(!parts.has(parent))parts.set(parent,new Map())
 const group=parts.get(parent)
 if(!group.has(mat))group.set(mat,[])
 group.get(mat).push(g)
}
function bake(){
 for(let [group,objects] of parts)for(let [mat,geos] of objects){
  const merged=new T.BufferGeometry();let index=[],n=0
  for(let g of geos){for(let k of g.index.array)index.push(k+n);n+=g.attributes.position.count}
  for(let typ of ['position','normal','uv']){
   const arrays=geos.map(g=>g.attributes[typ].array),arr=new Float32Array(arrays.reduce((n,a)=>n+a.length,0))
   let start=0;for(let a of arrays){arr.set(a,start);start+=a.length}
   merged.setAttribute(typ,new T.BufferAttribute(arr,typ==='uv'?2:3))
  }
  // The thin planks receive the rails' shadows. Suppress self-shadow
  // bands between adjacent boards under very low grazing sunlight.
  merged.setIndex(index);place(merged,mat,new V(),group,mat!==boards)
 }
 parts.clear()
}
function studs(group,items,r){
 const geo=new T.CylinderGeometry(r,r*1.16,.012,6),bolts=new T.InstancedMesh(geo,iron,items.length),dummy=new T.Object3D()
 items.forEach(([x,y,z,a=0,b=0],i)=>{dummy.position.set(x,y,z);dummy.rotation.set(a,0,b);dummy.updateMatrix();bolts.setMatrixAt(i,dummy.matrix)})
 bolts.receiveShadow=true;group.add(bolts)
}
// The south channel has a much shorter, eastbound deck. Its rail
// dimensions are an estimate until we have an eye-level reference.
function southernSpan(){
 const g=new T.Group()
 g.position.copy(point(southBridge));g.rotation.y=pi/2+.02238;world.add(g)
 const bolts=[]
 for(let i=0;i<88;i++)beam(g,2.87,.105,.147,0,-.051,(i-43.5)*.153,boards,'x')
 for(const side of [-1,1]){
  const x=side*1.34
  beam(g,.18,.26,13.46,x,-.15,0,oak)
  beam(g,.12,.094,13.46,x,1,0,rail)
  for(const y of [.27,.65])beam(g,.048,.066,13.42,x-.04*side,y,0,iron)
  for(let i=0;i<=8;i++){
   const z=(i-4)*1.66
   beam(g,.13,1.28,.13,x,.35,z,posts,'y')
   if(i%2)beam(g,.22,1.99,.22,.86*x,-1.16,z,oak,'y')
   for(const y of [.27,.65,.91])bolts.push([x-side*.07,y,z,0,pi/2])
  }
 }
 studs(g,bolts,.013)
}
// Additional timber crossings reported in pins 10 and 23. The first
// carries the side path. The second sits directly on the camera route.
function timberSpan(a,b,w){
 const g=new T.Group(),length=a.distanceTo(b),n=Math.ceil(length/.161)
 g.position.copy(a).lerp(b,.5);g.rotation.y=Math.atan2(b.x-a.x,b.z-a.z)
 world.add(g)
 for(let i=0;i<n;i++)beam(g,w,.126,length/n-.004,0,-.065,(i+.5)*length/n-length*.5,boards,'x')
 for(const sign of [-1,1]){
  const x=sign*(w/2-.109)
  beam(g,.185,.364,length,x,-.28,0,oak)
  beam(g,.128,.083,length,x,1.02,0,rail)
  for(const y of [.33,.68])beam(g,.056,.066,length,x-sign*.03,y,0,iron)
  const bays=Math.ceil(length/1.8)
  for(let i=0;i<=bays;i++){
   const z=(i/bays-.5)*(length-.12)
   beam(g,.118,1.33,.118,x,.376,z,posts,'y')
   if(i%2===1)beam(g,.223,2.3,.224,x*.91,-1.28,z,oak,'y')
  }
 }
}
export function crossing(){
 const g=new T.Group();g.position.copy(point(bridge));g.rotation.y=-.01081;world.add(g)
 const half=9.27,planks=122,pitch=half*2/planks,bolts=[]
 for(let i=0;i<planks;i++){
  let z=-half+(i+.5)*pitch
  beam(g,2.71,.089,pitch-.006,0,-.045+R(-.002,.002),z,boards,'x')
  for(let side of [-1,1])for(let f of [-.037,.037])bolts.push([side*.94,0,z+f])
 }
 for(let side of [-1,1]){
  const x=side*1.27
  beam(g,.16,.3,18.45,.91*side,-.228,0,oak)
  beam(g,.15,.105,18.54,x,.952,0,rail)
  beam(g,.127,.028,18.54,x,1.014,0,rail)
  beam(g,.046,.074,18.54,x-side*.075,.55,0,oak)
  beam(g,.054,.084,18.54,x-side*.06,.057,0,oak)
  for(let i=0;i<=10;i++){
   const z=-9.18+i*1.836
   beam(g,.109,1.29,.125,x,-.35+1.29/2,z,posts,'y')
   beam(g,.014,.226,.104,x-side*.085,.13,z,iron,'y')
   for(let y of [.065,.19,.55,.98])bolts.push([x-side*(y===.55?.112:.093),y,z,0,pi/2])
   if(i%2===1){
    beam(g,.26,2.1,.28,x* .81,-1.17,z,oak,'y')
    if(side===1)beam(g,2.65,.21,.32,0,-.422,z,oak,'x')
   }
  }
 }
 studs(g,bolts,.012)
 southernSpan()
 timberSpan(point(4527.4),point(4538.6),2.86)
 timberSpan(new V(360.65,.236,-776.9),new V(347.3,.236,-772.9),2.56)
 bake()
}
const roster=Object.entries(year)
export const runners=roster.map(([label,r],i)=>({label,id:i+1,at:(i+.5)*end/roster.length,...r}))
// Keep only the closest sign faces decoded. A full set of 29 canvases and
// their GPU mip levels alone would use over 300 MB on a phone.
// GPX stations stop being a distance proxy on the two access legs.
export function faces(s,eye=null){
 for(const r of runners){
  const gap=eye?eye.distanceTo(r.focus):Math.abs(s-r.at)
  r.group.visible=gap<146
  if(gap<170&&!r.paint.map){
   const map=new T.CanvasTexture(artwork(r))
   map.colorSpace=T.SRGBColorSpace;map.anisotropy=mobile?2:8
   r.paint.map=r.paint.emissiveMap=map;r.paint.needsUpdate=true
  }else if(gap>198&&r.paint.map){
   const map=r.paint.map
   r.paint.map=r.paint.emissiveMap=null
   map.dispose()
   // Release the canvas backing store before allocating the next sign.
   map.image.width=map.image.height=1
  }
 }
}
export function markers(){
 for(const r of runners){
  // The northern kerb touches the trail. Keep the marker on the
  // planted side at the same GPX distance, clear of traffic.
  const g=new T.Group(),p=offset(r.at,r.at>6785&&r.at<7262?-2.02:2.02)
  const facing=point(r.at-2.75).sub(p)
  g.position.copy(p);g.rotation.y=Math.atan2(facing.x,facing.z);world.add(g)
  for(const side of [-1,1]){
   beam(g,.108,2.48,.12,.403*side,.83,-.052,oak,'y')
   beam(g,.12,.055,.135,.403*side,2.084,-.052,iron)
  }
  for(let j=0;j<8;j++)beam(g,1.026,.144,.08,0,.949+j*.147,.043,timber,'x')
  beam(g,.93,1.09,.026,0,1.46,.091,iron,'y')
  r.paint=material(0xffffff,{roughness:.73,emissive:0xffffff,emissiveIntensity:.21})
  place(new T.PlaneGeometry(.919,1.076),r.paint,new V(0,1.46,.106),g,false)
  const hardware=[];for(let x of [-.414,.414])for(let y of [.969,1.95])hardware.push([x,y,.111,pi/2])
  studs(g,hardware,.014)
  r.focus=p.clone().add(new V(0,1.4,0));r.group=g
 }
 bake()
}
