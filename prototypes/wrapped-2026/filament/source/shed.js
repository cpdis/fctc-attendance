import * as T from '../../field/source/three.module.js'
import {limewash,art,kit,label,half,pi,rand,steel,chrome,foil,light,brick,worn,timber,dark,cream,wood,finish} from './kit.js'
import {mobile} from '../../field/source/quality.js'
import {crate} from './front.js'

function roof(k){
 const {rod,box,sheet,cyl,ball}=k
 for(const sign of [-1,1]){
  const angle=.219*sign,drop=sign<0?.63:0
  // Model the sags in the insulation between each pair of purlins.
  const g=new T.PlaneGeometry(6.56,11.5,mobile?18:24,mobile?33:44)
  const p=g.attributes.position,uv=g.attributes.uv
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getY(i)
   const cell=Math.sin(6*pi*(x+3.28)/6.56)*Math.sin(11*pi*z/11.5)
   p.setZ(i,.05*cell*cell+rand(-.02,.02))
   uv.setXY(i,x*.55,z*.55)
  }
  g.computeVertexNormals()
  const surface=new T.Mesh(g,foil)
  surface.position.set(3.18*sign,5.74-drop,-5.54)
  surface.rotation.set(half,0,-angle,'ZXY')
  surface.receiveShadow=true;k.group.add(surface)
  // This surface is the only roof. The low-poly sheet still blocks sunlight.
  surface.castShadow=true
  for(let i=0;i<=12;i++){
   const x=sign*i*.53,y=6.435-.222*Math.abs(x)-drop
   box(x,y-.11,-5.56,i%3===0?.144:.013,i%3===0?.21:.018,11.43,dark)
  }
  for(let i=0;i<22;i++){
   const z=-i*.526
   rod([0,6.32-drop,z],[6.32*sign,4.92-drop,z],.009,0x4c4a46)
  }
  for(const z of [-.19,-5.95,-10.95]){
   rod([0,6.17-drop,z],[6.36*sign,4.75-drop,z],.073)
   rod([0,4.31,z],[sign*6.36,4.31,z],.054)
   for(let j=0;j<6;j++){
    const x=sign*j*1.05,y=6.04-Math.abs(x)*.222-drop
    rod([x,4.31,z],[x+sign*.52,y,z],.031)
    rod([x+sign*.52,y,z],[x+sign*1.05,4.31,z],.031)
   }
  }
 }
 box(0,6.04,-5.55,.084,.81,11.3,0xa8b6be,steel)
 for(const x of [0,-3.87]){
  for(const y of [4.21,4.83])box(x,y,-5.55,.087,.087,11.23,dark)
  for(let i=0;i<12;i++){
   rod([x,4.22,-.92*i],[x,4.83,-.92*i-.46],.028)
   rod([x,4.83,-.92*i-.46],[x,4.22,-.92*i-.92],.028)
   rod([x+(i%2?.039:-.041),4.17,-.92*i],[x+(i%2?-.041:.039),4.21,-.92*i-.92],.012,x?0xc35420:0xd49d37)
  }
 }
 for(const x of [-2.38,2.73])for(const z of [-2.03,-5.91,-9.45]){
  rod([x,5.6,z],[x,4.19,z],.01)
  cyl(x,4.175,z,.23,.062,dark)
  cyl(x,4.14,z,.202,.014,cream,light)
  cyl(x,4.26,z,.086,.147,dark)
 }
 rod([.04,4.19,-5.8],[.07,2.38,-5.81],.012,0xe8b138)
 box(.07,2.32,-5.81,.069,.12,.065,cream)
 for(let i=0;i<12;i++){
  const x=(i-5.5)*1.062
  for(const z of [-11.09,-.05]){
   const h=6.58-Math.abs(x)*.222-(x<0?.63:0)
   box(x,(4.63+h)/2,z,1.067,Math.max(.11,h-4.63),.15,0x9a9d99)
  }
 }
}

function mezzanine(k){
 const {rod,box,cyl,ball,hoop,sign,shade}=k
 box(-4.96,2.65,-5.52,2.82,.17,10.96,0xc7c5b8)
 box(-3.54,3.13,-5.52,.116,1.16,10.95,cream)
 for(let i=0;i<137;i++)cyl(-3.49,3.13,-.085-i*.08,.027,1.16,0xe0e1dc)
 for(const z of [-.22,-3.73,-7.3,-10.86]){
  box(-3.74,2.12,z,.116,4.24,.116,dark)
  shade(-3.72,z,.74,.74)
 }
 for(let i=0;i<16;i++)box(-4.96,2.505,-.32-i*.693,2.86,.133,.077,dark)
 for(let i=0;i<24;i++){
  const z=-.51-i*.433
  if(i<8){
   cyl(-4.1,4.06,z,.159,.702,0xd8d8d0,steel)
   for(const y of [3.74,4.424])cyl(-4.1,y,z,.164,.05,dark)
  }else{
   const n=Math.floor(rand(2,6))
   for(let j=0;j<n;j++){
    box(-4,3.77+j*.123,z,.57,.118,.42,j%2?0xb49368:0xa78861)
    box(-3.704,3.77+j*.123,z,.018,.119,.026,0xf1d7a2)
   }
  }
 }
 // A continuous rail winds around the same axis as the steel treads.
 const x=-4.78,z=-1.86
 cyl(x,1.88,z,.072,3.76,dark)
 const step=(i,r,h=0)=>[x+r*Math.cos(i*.365),i*.177+h,z+r*Math.sin(i*.365)]
 for(let i=1;i<=15;i++){
  box(...step(i,.483),.912,.056,.281,dark,undefined,0,-i*.365)
  rod(step(i,.908),step(i,.908,.91),.019)
  if(i>1)rod(step(i-1,.908,.91),step(i,.908,.91),.037)
 }
 shade(x,z,2.6,2.3)
 for(let i=0;i<15;i++){
  const z=rand(-7.25,-5.37),n=rand(7,24)
  let a=[-3.31,3.74,z]
  for(let j=0;j<n;j++){
   const b=[-3.38+.044*Math.sin(i+j),3.73-j*.075,z+.058*Math.cos(j)]
   rod(a,b,.007,0x536323)
   ball(b[0],b[1],b[2]+(j%2?.054:-.054),.024,.079,.059,j%3?0x607439:0x95a258)
   a=b
  }
 }
 const dial=art(256,256,(g,w,h)=>{
  g.fillStyle='#faf3db';g.beginPath();g.arc(128,128,125,0,pi*2);g.fill()
  g.translate(128,128)
  for(let i=0;i<60;i++){
   g.fillStyle='#37342b';g.fillRect(-1,-119,2,i%5===0?13:5)
   g.rotate(pi/30)
  }
  for(const [a,len] of [[pi/2,91],[pi*1.039,63]]){
   g.save();g.rotate(a);g.fillRect(-3,-len,6,len+10);g.restore()
  }
 })
 hoop(-3.39,3.22,-3.37,.286,0xb69757,chrome,0,half)
 const face=sign(-3.373,3.22,-3.37,.575,.575,dial,half)
 face.material.alphaTest=.4
}

function stock(k){
 const {box,rod,cyl,ball,shade}=k
 for(let j=0;j<3;j++){
  const x=-3+j*2.5
  for(const d of [-1,1])box(x+d*1.19,1.39,-9.68,.083,2.79,.083,0x404853)
  for(const y of [.176,1.57]){
   box(x,y,-10.13,2.44,.147,1.05,0xb96a30)
   box(x,y,-9.585,2.44,.121,.043,0xde4a19)
   for(let a=0;a<3;a++){
    const u=x-.77+a*.77,n=Math.floor(rand(5,12))
    if(j===0&&y>1){
     for(let ii=0;ii<6;ii++)for(let b=0;b<6;b++)cyl(u-.285+b*.109,1.76+.205*ii,-9.89,.054,.198,0xc9cfcd,steel)
    }else if(j===2&&a===0){
     box(u,y+.61,-10.14,.72,1.07,.9,0x929791,steel)
     box(u,y+.615,-9.68,.727,.025,.04,dark)
    }else for(let i=0;i<n;i++){
     box(u,y+.14+i*.091,-10.06+rand(-.043,.038),.734,.083,.764,i%3?0xa38056:0x98704b)
     for(const d of [-1,1])box(u+d*.205,y+.14+i*.091,-9.631,.019,.093,.018,0xcfb06b)
    }
   }
  }
  shade(x,-9.99,3,1.71)
 }
 for(let i=0;i<9;i++){
  const x=-3.61+.27*i
  cyl(x,.38,-8.73,.132,.674,0xe2ded2,steel)
  for(const y of [.058,.707])cyl(x,y,-8.73,.135,.071,dark)
 }
 for(let i=0;i<4;i++)for(let j=0;j<i+1;j++){
  const x=-3.23+.05*(i%2),z=-4.04-i*.394
  cyl(x,.181+j*.337,z,.169,.342,cream)
  for(const d of [0,.041])cyl(x,.315+j*.337+d,z,.18,.023,0xf2f0e9)
  if(!j)shade(x,z,.76,.7)
 }
 for(let i=0;i<2;i++){
  const z=-1.91-i*.696
  box(-2.36,.506,z,.667,.936,.668,0x323232)
  box(-2.015,.49,z,.034,.861,.62,0xb2b5b2,steel)
  box(-1.981,.823,z,.052,.058,.45,dark)
  box(-2.36,.985,z,.73,.074,.697,dark)
  shade(-2.36,z,1.12,1.15)
  if(i){
   for(let j=0;j<5;j++)box(-2.37,1.045+j*.046,z,.43,.041,.364,0x191a20)
  }else{
   cyl(-2.38,1.22,z,.059,.405,cream,chrome)
   rod([-2.38,1.39,z],[-2.23,1.39,z],.042,cream,chrome)
   cyl(-2.225,1.465,z,.02,.19,dark)
   box(-2.18,1.038,z,.23,.021,.37,0x959794,steel)
  }
 }
 crate(k,-3.11,-3.23)
 for(let i=0;i<4;i++)box(-2.27,.02+.525*i,-.391,.645,.05,.359,wood,timber)
 for(const x of [-2.56,-1.97])box(x,.834,-.391,.044,1.75,.356,wood,timber)
}

export function shed(){
 const k=kit('Insulated roof and mezzanine'),{box,rod,sheet,shade}=k
 // Stained concrete and the visible threshold share the same floor height.
 sheet(0,0,-5.56,12.79,11.2,0xf5eee5,worn,-half,0,3.72,3.1)
 const stains=art(1024,1024,(g,w,h)=>{
  for(let i=0;i<530;i++){
   const x=rand(0,w),y=rand(0,h),r=rand(.19,6)
   g.fillStyle='rgba(28,25,19,'+rand(.04,.24)+')'
   for(let j=0;j<13;j++){
    g.beginPath();g.ellipse(x+rand(-r,r),y+rand(-r,r),r*rand(.05,.71),r*rand(.12,1),rand(0,3),0,2*pi);g.fill()
   }
  }
 })
 sheet(0,.001,-5.56,12.79,11.2,0xffffff,new T.MeshBasicMaterial({map:stains,transparent:true,depthWrite:false}),-half,0,2,2)
 for(const d of [-1,1]){
  box(d*6.32,2.4,-5.54,.18,5.12,11.3,0xd1cfc5)
  for(let i=0;i<138;i++)k.cyl(d*6.249,2.4,-i*.081,.04,5.11,0xd7d6cd)
  box(d*9.73,2.62,-5.56,6.65,5.59,10.77,0x9a9991)
  for(const z of [-.11,-5.93,-10.98])box(d*6.145,2.32,z,.115,4.69,.145,dark)
  shade(d*6.16,-5.63,2.42,18)
 }
 box(0,2.46,-11.16,30.44,5.59,.21,0xd7d5cf)
 limewash(sheet(0,2.46,-11.043,12.57,5.19,0xffffff,brick,0,0,3.4,1.72).material)
 for(let i=0;i<3;i++){
  box(-2.83+i*1.34,3.986,-10.972,1.36,1.064,.11,dark)
  box(-2.83+i*1.34,3.986,-10.901,1.261,.954,.06,0xdededa,light)
 }
 for(const s of [-1,1]){
  box(s*4.06,2,-.166,4.42,4,.116,0xbfc1bf)
  for(let j=0;j<54;j++)box(s*(1.89+j*.082),2,-.236,.033,4,.027,0xcacbc8)
 }
 roof(k);mezzanine(k);stock(k);k.done()
}
