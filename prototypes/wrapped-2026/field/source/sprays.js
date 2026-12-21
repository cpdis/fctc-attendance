import * as T from './three.module.js'
import {sunDir} from './daybreak.js'
import {mix,V,world,nearest,point,mobile} from './land.js'
import {daylight} from './soil.js'

export const phase={value:0}, breeze={value:1}
let seed=871
const r=(a,b)=>mix(a,b,(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const sin=Math.sin,cos=Math.cos
// A weeping branchlet. Alternate leaves along fine curved stems and give
// each leaf a folded blade. The top centre attaches to a real twig in 3D.
function feather(){
 const c=document.createElement('canvas');c.width=c.height=768
 const ctx=c.getContext('2d')
 function branch(x,y,dx,dy,bend,width,level){
  const pt=t=>[x+dx*t+bend*t*(1-t),y+dy*t*t*.53+dy*t*.47]
  ctx.beginPath();ctx.moveTo(x,y)
  for(let i=1;i<=12;i++)ctx.lineTo(...pt(i/12))
  ctx.lineWidth=width;ctx.strokeStyle=level?'#655339':'#797043';ctx.stroke()
  if(level){
   for(let i=0;i<6;i++){
    const t=.1+i*.165+r(-.031,.029),side=i%2?-1:1
    const [a,b]=pt(t)
    const amp=level===2?1:.51
    branch(a,b,(1-t*.51)*amp*side*r(66,194)+dx*.19,r(99,210)*amp,side*r(34,113)*amp,width*.46,level-1)
   }
   return
  }
  const hue=r(57,101),base=r(28,53)
  for(let j=0;j<12;j++){
   const t=(j+r(0,1))/12,[a,b]=pt(t)
   const side=j%2?1:-1,lean=side*r(.1,1.06)+dx*.004
   const len=r(24,66),w=r(1.04,3.85),h=base+r(-13,11)
   ctx.save();ctx.translate(a,b);ctx.rotate(-lean)
   ctx.beginPath();ctx.moveTo(0,0)
   ctx.bezierCurveTo(1.2*w,len*.31,-w,len*.54,-w*.46,len)
   ctx.bezierCurveTo(-2*w,len*.78,-w,len*.24,0,0)
   ctx.fillStyle='hsl('+hue+',25%,'+h+'%)';ctx.fill()
   ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(-2*w,len*.35,-w*.46,len)
   ctx.quadraticCurveTo(-3*w,len*.58,0,0);ctx.fillStyle='hsl('+hue+',26%,'+(h*.64)+'%)';ctx.fill()
   ctx.restore()
  }
 }
 for(const k of [-1,.45])branch(384,1,k*159,k<0?238:319,k*119,4,2)
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return t
}

// Light through leaf tips is strongest when looking into the morning sun.
// Wind moves the ends of the fronds. The stem stays welded to the branch.
export function foliage(mat,fall=false){
 mat.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{seconds:phase,wind:breeze,morning:daylight,sunRay:{value:sunDir}})
  sh.vertexShader='uniform float seconds,wind;varying vec3 site;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   site=(instanceMatrix*vec4(position,1.)).xyz;
   float amount=${fall?'pow(1.-uv.y,1.7)':'uv.y'};
   transformed.x+=.021*amount*wind*(sin(.74*site.z+seconds*1.75)+.37*sin(site.x*2.+seconds*2.6));
  `)
  sh.fragmentShader='uniform float morning;uniform vec3 sunRay;varying vec3 site;\n'+sh.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 dir=normalize(site-cameraPosition);
   float light=pow(max(dot(dir,sunRay),0.),8.);
   float speckle=smoothstep(-.4,1.4,sin(site.x*5.-site.z*2.)+sin(site.y*6.+site.x));
   float penumbra=smoothstep(1.8,4.6,site.y)*(1.-smoothstep(4.6,8.5,site.y));
   float bank=smoothstep(7.,15.,site.z)*(1.-smoothstep(29.,37.,site.z));
   float pierced=bank*penumbra*(.1+speckle*2.5)*light;
   float warm=morning*(.035+light*(.37+speckle*2.1)+speckle*penumbra*.46+pierced);
   outgoingLight+=vec3(1.26,.72,.29)*diffuseColor.rgb*warm*smoothstep(.035,.32,diffuseColor.g);
   // Indirect skylight on exposed leaf edges. Where a low shaft grazes
   // a branch, warm transmission competes with the blue overhead light.
   float sky=smoothstep(3.,8.9,site.y)*smoothstep(1.,4.,site.x);
   float sunward=smoothstep(2.,6.,-site.x)*penumbra*pow(light,.45);
   outgoingLight+=morning*diffuseColor.rgb*(.48*sky*vec3(.51,.72,1.07)+sunward*vec3(.64,.35,.09));
   #include <opaque_fragment>
  `)
 }
 mat.customProgramCacheKey=()=>fall?'weeping':'crown'
 return mat
}

export function sprays(){
 const boughs=[],dummy=new T.Object3D()
 const add=(p,size,angle,light,spread=1)=>{
  if(p.y<size+3.75){
   const [s,d]=nearest(p.x,p.z)
   if(p.y-size<point(s).y+2.72&&Math.abs(d)<2+size)return
  }
  dummy.position.copy(p)
  dummy.scale.set(size*spread,size,size)
  dummy.rotation.set(r(-.56,.56),angle,r(-.58,.58),'YXZ')
  dummy.updateMatrix()
  const hue=r(.67,.96)
  boughs.push([dummy.matrix.clone(),new T.Color().setRGB(hue*light,light,light*r(.65,.96))])
 }
 const finish=()=>{
  const g=new T.PlaneGeometry(1,1,2,3).translate(0,-.5,0)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++)p.setZ(i,p.getX(i)**2*.71-p.getY(i)**2*.28)
  g.computeVertexNormals()
  const mat=foliage(new T.MeshLambertMaterial({map:feather(),side:T.DoubleSide,alphaTest:.255}),true)
  const group=new T.InstancedMesh(g,mat,boughs.length)
  boughs.forEach(([m,c],i)=>{group.setMatrixAt(i,m);group.setColorAt(i,c)})
  group.receiveShadow=true;world.add(group)
 }
 // Extend the tips of the crown in fans of woody twigs, then let gravity
 // take over. The branch callback gives both parts the same centre line.
 function fan(limb,src,ang,reach,depth,brightness,tilt){
  const path=[src],dir=new V(cos(ang),tilt,sin(ang)).normalize()
  for(let j=1;j<=4;j++){
   dir.add(new V(r(-.18,.18),r(-.34,.15),r(-.18,.18))).normalize()
   path.push(path[j-1].clone().addScaledVector(dir,reach/4))
  }
  const w=reach*(depth===2?.019:.012)
  limb(path,[w,w*.77,w*.56,w*.28,.0018],.7,false)
  for(let j=1;j<=4;j++){
   if(depth){
    fan(limb,path[j],ang+(j%2?-1:1)*r(.32,1.35),reach*r(.41,.76),depth-1,brightness,r(-.38,1.02))
   }else if(!mobile||j!==2){
    add(path[j],r(.38,1.26)*Math.min(reach*1.63,1.42),r(0,6.28),brightness*r(.46,1.28),r(.64,1.38))
   }
  }
 }
 return {add,fan,finish}
}
