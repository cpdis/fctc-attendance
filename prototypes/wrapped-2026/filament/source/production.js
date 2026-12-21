import * as T from '../../field/source/three.module.js'
import {kit,label,art,pi,half,steel,chrome,light,dark,timber,worn,cream,wood,rand,finish} from './kit.js'

const metal=0xe9e6e1
function tank(k,x,z,r,h,motor){
 const {box,cyl,rod,hoop,ball,shade}=k
 const y=.415,top=y+h,side=x-r
 shade(x,z,3.46*r,3.52*r)
 cyl(x,y+h/2,z,r,h,metal,steel)
 for(const j of [y+.018,top-.027,top+.005])cyl(x,j,z,r+.009,.023,metal,chrome)
 ball(x,y,z,r,.179,r,metal,steel)
 ball(x,top,z,r,.214,r,metal,steel)
 cyl(x,top+.196,z,.54*r,.093,metal,steel)
 cyl(x,top+.246,z,.57*r,.029,metal,chrome)
 ball(x,top+.255,z,r*.55,.072,r*.55,metal,steel)
 for(let i=0;i<4;i++){
  const a=i*half+pi/4,u=x+.74*r*Math.cos(a),v=z+.74*r*Math.sin(a)
  cyl(u,.21,v,.042,.414,metal,steel)
  cyl(u,.026,v,.065,.031,dark)
  shade(u,v,.29,.29)
  cyl(x+.51*r*Math.cos(a),top+.234,z+.51*r*Math.sin(a),.022,.141,metal,chrome)
 }
 cyl(x,top+.346,z,.057,.06,metal,chrome)
 if(motor){
  cyl(x,top+.419,z,.136,.16,0x203b6e)
  box(x,top+.51,z,.243,.128,.325,0x254989)
  for(let i=0;i<6;i++)box(x,top+.551,z+.035*i,.246,.107,.014,0x1a376a)
  rod([x,top+.22,z+.23],[x,top+.491,z+.23],.034)
  box(x,top+.416,z+.23,.093,.085,.111,0x264268)
  box(side-.033,.75,z,.071,.34,.54,0x9a9f9c,steel)
  box(side-.078,.75,z,.022,.283,.473,dark)
  box(side-.096,.75,z,.026,.252,.444,metal,steel)
  rod([side-.16,.7,z-.244],[side-.16,.7,z+.244],.022,metal,chrome)
  for(const d of [-1,1])rod([side-.072,.7,z+d*.227],[side-.163,.7,z+d*.227],.019,metal,chrome)
 }else{
  rod([x,top+.25,z-.22],[x,top+.51,z-.24],.024,metal,steel)
  for(const height of [.64,top-.16])rod([x-r*.72,height,z+r*.54],[x-r*.83,height,z+r*.62],.03,metal,chrome)
  rod([x-r*.83,.62,z+r*.62],[x-r*.83,top-.16,z+r*.62],.012,0xdeb45d,chrome)
  cyl(side-.036,top-.23,z-.1,.095,.068,dark,undefined,0,half)
  cyl(side-.074,top-.23,z-.1,.079,.016,cream,undefined,0,half)
  rod([side-.089,top-.23,z-.1],[side-.089,top-.181,z-.13],.006)
 }
 box(side-.02,top-.244,z+.092,.017,.117,.148,0x766960,steel)
 for(let j=0;j<h/.09-2;j++)box(x-.89*r,top-.12-j*.09,z-.46*r,.014,.009,j%5===0?.069:.041,cream)
 rod([x,.24,z],[side-.26,.24,z],.031,metal,chrome)
 cyl(side-.042,.274,z,.032,.111,0x363836)
 box(side-.11,.35,z,.193,.025,.035,0x204c84)
 cyl(side-.276,.199,z,.038,.117,metal,chrome)
 cyl(side-.291,.071,z,.243,.135,0x1c1d1c)
 cyl(side-.291,.137,z,.248,.024,0x101712)
}
function sink(k){
 const {box,cyl,hoop,rod,shade}=k
 for(const [i,z] of [-.82,-1.73,-2.58].entries()){
  for(let j=0;j<3;j++)hoop(6.06-j*.039,1.72-j*.04,z,.378-j*.024,[0x467668,0x255d70,0x712733][i],undefined,0,half)
  rod([6.03,1.744,z-.36],[6,.904,z-.245],.019,[0x467668,0x255d70,0x712733][i])
 }
 box(5.73,.88,-1.56,.74,.094,1.73,metal,steel)
 box(5.734,.742,-1.36,.47,.26,.69,metal,steel)
 box(5.734,.931,-1.36,.43,.018,.6,0x2e3233)
 for(const x of [5.411,6.03])for(const z of [-.799,-2.328])cyl(x,.44,z,.027,.88,metal,steel)
 rod([6.01,.921,-1.41],[6.01,1.309,-1.41],.022,metal,chrome)
 rod([6.01,1.309,-1.41],[5.772,1.31,-1.41],.019,metal,chrome)
 shade(5.68,-1.56,1.42,2.97)
 for(let j=0;j<7;j++){
  const z=-4.57-.125*j
  cyl(5.446,1.988,z,.051,.168,cream)
  cyl(5.446,1.989,z,.053,.063,j%2?0x86aa2c:0xdcb147)
  cyl(5.446,2.094,z,.021,.049,cream)
  box(5.417,2.135,z,.1,.053,.049,0x274b82)
 }
 rod([5.43,2.116,-4.45],[5.43,2.116,-5.5],.018,metal,chrome)
 rod([5.43,.21,-5.5],[5.43,2.116,-5.5],.019,metal,chrome)
 for(const h of [2.93,3.013])rod([5.91,h,-.32],[5.91,h,-10.7],.03,0xafa9a1,steel)
 for(let i=0;i<43;i++)rod([5.914,2.93,-.38-i*.24],[5.914,3.023,-.38-i*.24],.012,metal,steel)
 for(const z of [-5.66,-7.49]){
  let from=[5.91,2.94,z]
  for(let i=1;i<67;i++){
   const p=[5.91-i*.003,2.94-i*.012,z+Math.sin(i*1.41)*.031]
   rod(from,p,.008);from=p
  }
 }
}

export function stool(k,x,z,c){
 const {box,rod,shade}=k
 box(x,.692,z,.332,.053,.327,c)
 box(x,.721,z,.087,.005,.022,0x252627)
 for(const a of [-1,1]){
  for(const b of [-1,1])rod([x+a*.142,.696,z+b*.142],[x+a*.215,.01,z+b*.215],.018,c)
  rod([x-.19,.246,z+a*.19],[x+.19,.246,z+a*.19],.012,c)
  rod([x+a*.19,.235,z-.19],[x+a*.19,.235,z+.19],.012,c)
 }
 shade(x,z,.86,.86)
}
const table={x:.176,y:1.058,z:-3.23}
export function production(){
 const k=kit('Brewery'),{box,rod,cyl,shade,ball,hoop}=k
 for(const [i,[z,r,h]] of [[-3.57,.641,1.32],[-5.08,.498,1.148],[-6.39,.539,1.239],[-7.85,.609,1.471],[-9.24,.45,.936]].entries()){
  tank(k,5.32,z,r,h,!i||i===3)
 }
 sink(k)
 const {x,y,z}=table
 for(const a of [-1,1])for(const b of [z-.092,z-1.731,z-3.38]){
  const u=x+a*.48
  box(u,.524,b,.087,.917,.087,wood,timber)
  cyl(u,.045,b,.042,.038,dark,undefined,0,half)
  box(u,.086,b,.054,.045,.068,0x8c8d82,steel)
  shade(u,b,.352,.355)
 }
 for(const a of [-1,1]){
  box(x+a*.476,.932,z-1.73,.091,.13,3.48,wood,timber)
  box(x+a*.476,.147,z-1.73,.063,.086,3.36,wood,timber)
 }
 for(let i=0;i<7;i++)box(x-.459+i*.153,y-.054,z-1.73,.151,.078,3.48,wood,timber)
 box(x,y-.006,z-1.925,1.098,.012,2.79,0x343239,worn)
 for(const a of [-1,1])box(x+a*.543,y-.138,z-1.925,.021,.277,2.79,0x343239,worn)
 shade(x,z-1.73,2.72,5.88)
 stool(k,x-.79,z-1.29,cream);stool(k,x+.77,z-1.79,dark);stool(k,x-.81,z-2.679,dark)
 stool(k,3.72,.377,dark);stool(k,4.13,.46,cream);stool(k,-2.63,3.942,dark)
 for(let i=0;i<3;i++){
  const u=x+.28+rand(-.082,.051),v=z-1.16-i*.171
  cyl(u,y+.081,v,.057,.161,i===1?0x431e18:0x652419)
  cyl(u,y+.165,v,.061,.014,0xaa2221)
  for(let j=-2;j<=2;j++)box(u+j*.02,y+.173,v,.011,.002,.076,cream)
 }
 for(const [u,v] of [[x-.314,z-1.22],[x+.17,z-2.79],[x-.116,z-2.69]]){
  cyl(u,y+.019,v,.047,.017,cream)
  cyl(u,y+.059,v,.006,.082,0xcdcdc2,chrome)
  ball(u,y+.124,v,.063,.074,.063,0xcc8e37,steel)
  hoop(u,y+.165,v,.052,cream,chrome,half)
 }
 for(let i=0;i<4;i++)cyl(x-.204,y+.009+i*.01,z-2,.127,.014,cream)
 k.done()
}
