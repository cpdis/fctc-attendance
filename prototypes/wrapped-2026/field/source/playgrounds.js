import * as T from './three.module.js'
import {batch} from './fixture.js'
import {sites} from './sites.js'
import {world,tex} from './land.js'
import {shade} from './grounds.js'

const timber=0x8b6142,steel=0x496461,red=0xc2462e,yellow=0xe8a72b,rope=0x3a4443,blue=0x406e8d
function surface(site,court){
 const {x,z,size:[w,d,angle,h]}=site
 const g=new T.PlaneGeometry(w,d).rotateX(-Math.PI/2)
 const uv=g.attributes.uv
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/4,uv.getY(i)*d/4)
 const m=new T.Mesh(g,new T.MeshStandardMaterial({color:court?0x487767:0xffe6bd,
  roughness:.98,map:court?null:tex('ground_grey')}))
 m.position.set(x,h+.034,z);m.rotation.y=angle;m.receiveShadow=true
 m.name=site.title+' surface';world.add(m)
}
function yard(site){
 const {title,x,z,size:[w,d,a,h]}=site
 const {box,limb,ball,finish}=batch(x,z,'Playground',a,h+.04)
 const main=title==='Maurice Hamer Park',east=title==='Herdsman Lake East'
 const west=title==='Popeye Lake',south=title==='Lakeside Road'
 const posts=west?blue:south?steel:0x34605b
 const roof=main?0xcc412c:east?0x508b96:west?0xd79a2d:0x974938
 surface(site,false)
 for(const k of [-1,1]){
  box(0,0,k*d/2,w+.18,.21,.13,timber)
  box(k*w/2,0,0,.16,.21,d,timber)
 }
 // Posts run through the raised platform. Stairs and slide have open ends.
 function tower(cx,cz){
  for(const i of [-1,1])for(const j of [-1,1]){
   limb([cx+i*.94,-.12,cz+j*.89],[cx+i*.94,3.22,cz+j*.89],.08,.074,posts)
   ball(cx+i*.94,3.2,cz+j*.89,.091,.09,.093,yellow)
  }
  for(let i=-5;i<=5;i++)box(cx+.181*i,1.28,cz,.17,.126,1.97,timber)
  for(const k of [-1,1]){
   box(cx+.6*k,3.43,cz,1.38,.102,2.49,roof,-k*.44)
   for(let j=-7;j<=7;j++)box(cx+.6*k,3.49,cz+j*.16,1.38,.025,.042,roof,-k*.44)
   box(cx,2.22,cz+.9*k,1.92,.078,.074,posts)
   for(let j=-5;j<=5;j++)box(cx+.16*j,1.79,cz+.9*k,.039,.84,.038,j%2?yellow:posts)
   limb([cx-1,2.1,cz+k*.47],[cx-2.47,.92,cz+k*.47],.042,.042,steel)
   limb([cx-2.44,-.1,cz+k*.47],[cx-2.44,.94,cz+k*.47],.044,.044,steel)
  }
  for(let i=0;i<7;i++)box(cx-1.1-.21*i,1.22-.181*i,cz,.217,.095,.98,timber)
  // Smooth tangents at the top and runout of the moulded slide.
  for(let i=0;i<15;i++){
   const level=t=>1.304-1.074*t*t*(3-2*t)
   const y=level(i/15),v=level((i+1)/15),len=Math.hypot(.205,y-v)+.018
   const u=cx+.963+.205*(i+.5),b=Math.atan2(v-y,.205)
   box(u,(y+v)/2,cz,len,.08,.77,main?red:yellow,b)
   for(const k of [-1,1])box(u,(y+v)/2+.088,cz+k*.383,len,.216,.073,main?0xb73621:0xd18623,b)
  }
  for(const j of [-1,1])box(cx+3.7,.11,cz+j*.29,.073,.23,.064,posts)
 }
 function swings(u,v){
  for(const x of [u-1.86,u+1.86]){
   for(const k of [-1,1])limb([x,-.06,v+1.38*k],[x,2.57,v],.077,.064,steel)
   box(x,.81,v,.07,.076,1.85,steel)
  }
  limb([u-2.04,2.57,v],[u+2.04,2.57,v],.075,.075,yellow)
  for(const x of [u-.84,u+.84]){
   for(const k of [-1,1])limb([x+k*.23,.49,v],[x+k*.36,2.54,v],.016,.016,rope)
   box(x,.485,v,.55,.062,.29,0x252924)
  }
 }
 tower(main?.55:0,west?1:.1)
 swings(main?-4.01:-w/2+2.36,main?.54:-.48)
 if(west||east){
  const cx=w/2-2.15,cz=1.3
  limb([cx,0,cz],[cx,3.25,cz],.097,.071,steel)
  // A climbing net with three rings, tied to the central mast.
  const around=(i,f)=>[cx+Math.sin(i*Math.PI/4)*1.94*f,3.16*(1-f),cz+Math.cos(i*Math.PI/4)*1.94*f]
  for(let i=0;i<8;i++){
   limb(around(i,1),around(i,0),.028,.026,red)
   for(const f of [.27,.52,.77])limb(around(i,f),around(i+1,f),.023,.024,rope)
  }
  for(let j=-3;j<=3;j++)box(j*.83,.21,-3+Math.sin(j)*.44,.39,.44,.37,[red,steel,yellow,blue][Math.abs(j)])
 }else{
  for(let j=0;j<4;j++)ball(-3.85+j*.93,.04,-1.97,.37,.32,.38,0xa88466)
 }
 shade([x-site.c*3,0,z+site.s*3],[x+site.c*3,0,z-site.s*3],3)
 finish().userData.site=title
}
function court(site){
 surface(site,true)
 const {x,z,size:[w,d,a,h]}=site
 const {box,finish}=batch(x,z,'Tennis court',a,h+.05)
 const white=0xe1e1cf
 for(const k of [-1,1]){
  for(const v of [5.49,4.12])box(0,0,k*v,23.77,.018,.06,white)
  box(k*11.89,0,0,.073,.018,11,white)
  box(k*6.4,0,0,.062,.018,8.24,white)
  box(0,.5,k*6.12,.11,1,.1,steel)
  for(let i=-6;i<=6;i++)box(i*2.65,1.45,k*d/2,.076,2.94,.074,steel)
  for(let j=-2;j<=2;j++)box(k*w/2,1.45,j*2.51,.075,2.94,.074,steel)
  box(0,2.9,k*d/2,w,.057,.057,steel)
  box(k*w/2,2.9,0,.057,.057,d,steel)
 }
 box(0,0,0,12.8,.018,.06,white)
 box(0,.96,0,.06,.08,12.34,white)
 for(let i=0;i<10;i++)box(0,.12+i*.086,0,.022,.025,12.25,rope)
 finish()
}
export function playgrounds(){
 sites.play.forEach(yard)
 sites.courts.forEach(court)
}
