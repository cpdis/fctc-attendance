import {batch} from './fixture.js'
import {sites} from './sites.js'
import {nearest} from './centreline.js'
import {groundAt} from './banks.js'
import {shade} from './grounds.js'

const timber=0x89644b,light=0xb28a64,rail=0xb5aba0,iron=0x42554f,green=0x4c665e
function seat(x,z,angle,h,picnic=false){
 const {box,finish}=batch(x,z,'Park seat',angle,h)
 for(const k of [-1,1]){
  box(k*.74,.19,0,.076,.61,.36,iron)
  if(!picnic)box(k*.74,.67,.235,.061,.51,.073,iron)
 }
 for(let j=-2;j<=2;j++)box(0,.503,j*.1,2,.048,.087,timber)
 if(picnic){
  box(0,.83,.61,2,.085,.76,light)
  for(const k of [-1,1])box(k*.66,.385,.61,.1,.816,.11,iron)
 }else for(let j=0;j<3;j++)box(0,.66+.111*j,.236,2,.092,.046,light)
 shade([x-.62,0,z],[x+.62,0,z],1.24);finish()
}
function shelter(x,z,yaw,hide){
 const level=Math.max(groundAt(x,z),.15)+.18
 const {limb,box,finish}=batch(x,z,hide?'Bird hide':'Picnic shelter',yaw,level)
 for(const u of [-2.36,2.36])for(const v of [-1.41,1.41])box(u,.42,v,.144,4.12,.144,iron)
 for(const side of [-1,1]){
  box(side*1.43,2.74,0,2.95,.118,3.91,green,-side*.22)
  box(side*2.8,2.423,0,.12,.2,3.94,iron)
  box(0,2.387,1.43*side,5.6,.183,.14,timber)
  if(hide){
   // Viewing slots face the lake. Keep the landward entrance open.
   for(let j=0;j<13;j++){
    const y=.12+j*.174
    box(2.36*side,y,0,.12,.168,2.72,j%2?timber:light)
    if(j<6||j>9)box(0,y,1.4,4.67,.167,.087,timber)
    box(side*1.54,y,-1.4,1.51,.167,.087,timber)
   }
   limb([side*2.32,1.75,-1.43],[side*1.63,2.38,-1.43],.075,.075,iron)
  }
 }
 box(0,-.081,0,5.22,.178,3.48,hide?timber:rail)
 finish();seat(x,z,yaw,level,!hide)
}
// Preserve bends in the secondary trails. Decks stay above the lake and
// posts follow the ground. Omit any rail which would cross the runner.
function line(points,deck,base=.28){
 for(let i=1;i<points.length;i++){
  const [x,z]=points[i-1],[u,v]=points[i]
  const len=Math.hypot(u-x,v-z),yaw=Math.atan2(z-v,u-x),steps=Math.ceil(len/(deck?2.6:3.45))
  if(len<.1)continue
  const {box,limb,finish}=batch(x,z,deck?'Boardwalk':'Paddock rails',yaw,0)
  let last=null
  for(let j=0;j<=steps;j++){
   const t=j/steps,X=x+t*(u-x),Z=z+t*(v-z),at=t*len
   if(Math.abs(nearest(X,Z)[1])<(deck?1.85:4.3)){last=null;continue}
   const h=deck?base:groundAt(X,Z),spacing=deck?.963:0
   const sides=deck?[-1,1]:[1]
   for(const k of sides){
    box(at,h+(deck?-.38:.46),k*spacing,.114,deck?2.93:1.55,.118,deck?iron:light)
    if(last){
     for(const height of [.53,1.08]){
      limb([last.at,last.h+height,k*spacing],[at,h+height,k*spacing],.054,.054,deck?rail:timber)
     }
    }
   }
   if(last&&deck){
    const count=Math.ceil((at-last.at)/.24)
    const step=(at-last.at)/count
    for(let k=0;k<count;k++)box(last.at+step*(k+.5),h-.05,0,step-.009,.11,2.01,k%3?timber:0x967255)
   }
   last={h,at}
  }
  finish()
 }
}
function sign(x,z,yaw){
 const {box,finish}=batch(x,z,'Park information',yaw)
 for(const k of [-1,1])box(.76*k,.94,0,.123,2.67,.13,timber)
 box(0,1.46,0,1.59,1.13,.095,green)
 box(0,1.37,.057,1.24,.784,.026,0xcfceb2)
 box(0,2.05,0,1.99,.11,.34,timber)
 finish()
}
function island(x,z){
 const {ball,box,limb,finish}=batch(x,z,'Sculpture island',.34,.19)
 const stone=0xbeb8a9
 ball(0,-.74,0,4.3,.86,3.62,0x71654e)
 box(0,.19,0,2.1,.31,1.85,stone);box(0,.79,0,1.58,1.03,1.56,stone)
 box(0,1.39,0,1.88,.18,1.78,stone)
 for(const j of [-1,0,1]){
  const h=j?1.57:2.71
  limb([j*.64,1.48,0],[j*.52,1.48+h*.78,0],.39,.24,stone)
  ball(j*.52,1.48+.89*h,0,.201,.238,.196,stone)
  if(j)limb([0,3.46,0],[j*1.18,3.29,0],.144,.09,stone)
 }
 finish()
}
export function furniture(){
 for(const [kind,points] of sites.fixtures){
  const [[x,z]]=points
  if(kind==='bridge')line(points,true,.78)
  if(kind==='fence')line(points,false)
  if(kind==='gate'&&Math.abs(nearest(x,z)[1])>5){
   const {box,limb,finish}=batch(x,z,'Paddock gate',x<800?Math.PI/2:1.13)
   for(const end of [-1,1])box(end*1.79,.59,0,.14,1.64,.14,timber)
   for(let j=0;j<5;j++)box(0,.23+.22*j,0,3.54,.04,.04,rail)
   limb([-1.75,.22,0],[1.75,1.12,0],.033,.033,rail)
   finish()
  }
  if(kind==='artwork')island(x,z)
  if(kind==='information')sign(x,z,-.69)
  if(kind==='viewpoint'){
   if(x>1300)shelter(x,z,-.91,true)
   else if(x<700)line([[621,-812],[x,z]],true,.11)
   else if(x<800){
    line([[744.73,-816.72],[x,z],[726,-810]],true,.24)
    const {box,finish}=batch(728,-810,'Boardwalk',0,.24)
    box(0,-.067,0,4.41,.13,3.6,timber)
    for(const k of [-1,1])box(1.83*k,-.92,1,.16,1.85,.16,iron)
    finish()
   }
   else if(x<910)line([[914,1016],[x,z]],true,.78)
   else line([[x-2.25,z],[x+2.25,z]],true,.78)
  }
  if(kind==='bench')seat(x,z,Math.PI,x>700?.24:groundAt(x,z))
 }
 shelter(491,-1104,.32,false)
 seat(72,306,-1.15,groundAt(72,306))
 seat(410,-920,-1.57,groundAt(410,-920))
}
