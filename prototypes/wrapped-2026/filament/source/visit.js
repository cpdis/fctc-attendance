import {end,world} from '../../field/source/land.js'
import {plant} from '../../field/source/grounds.js'
import {network} from '../../field/source/network.js'
import {at,venue,origin} from './kit.js'
import {yard} from './front.js'
import {production} from './production.js'
import {shed} from './shed.js'
import {board,directory} from './results.js'
import {fitSurface,stops,first,last,join,clearance,pose,speed,placeName} from './route.js'

const $=id=>document.getElementById(id)
const final=s=>s>=last
const views={
 front:[[-26.9,1.62,-4.38],[-15.3,2.88,-4.68]],
 entry:[[-1.31,1.62,4.04],[.11,1.85,-.26]],
 rear:[[.86,1.62,-8.88],[.43,1.76,-1.02]],
 stair:[[2.6,1.62,-1.2],[-2.71,2.02,-5.65]],
 tanks:[[-1.44,1.62,-1.03],[3.13,2.03,-6.17]],
 mezz:[[-3.34,4.16,-4.29],[2.63,1.58,-4.8]],
 loading:[[10.71,1.62,2.3],[-10.31,1.52,2.16]]
}
export function buildClub(){
 let selected,inspection,here,year
 const controls=$('club-controls'),warehouse=$('warehouse')
 const title=document.querySelector('h1')
 document.querySelector('nav').before(controls)
 document.querySelector('.above').insertAdjacentHTML('beforeend','<span id="sectionLabel" hidden></span>')
 network.kerbs.push([[500,-1208],[516,-1215.3]],[[527,-1220.7],[533,-1223.35]],
  [[543,-1227.9],[554,-1231.9],[567,-1236],[621,-1237]],
  [[562,-1226],[568,-1227.6],[625,-1228.7]])
 network.lights.push([532,-1223.27,-.43,-1,0],[564,-1226,-.18,1,0],[605,-1237,0,-1,0])
 for(const [i,[x,z]] of [[522,-1207],[537,-1213.4],[559,-1211],[565,-1209],[581,-1204],[606,-1202],[621,-1199],[614,-1224],[524,-1198],[532,-1203]].entries()){
  plant([x,0,z],6.6+(i%4)*.9,(i*.371+.71)%1,true)
 }
 // Match a long white 4WD on the street side of the red brick wall.
 network.cars.push([531.21,-1245.87,0,0xf9f5e7,true],[524.89,-1245.61,0,0x16191c,false])
 return {
  first,last,join,stops,pose,speed,placeName,clearance,
  // Keep the two parking bays that straddle the approach empty.
  leaveEmpty:(x,z)=>z>-1140&&z<-1100&&clearance(x,z,3.4),
  viewKey:()=>inspection?location.hash:'',
  replace:ring=>Math.abs(ring[0][0]-549.4)<.1&&Math.abs(ring[0][1]+1304.8)<.1,
  create(){
   fitSurface(world)
   yard();shed();production()
   selected=board()
  },
  connect(jump,marker,wake,play){
   year=directory($,id=>{marker(id);wake()})
   warehouse.onclick=()=>{
    if(!final(here)){jump(last);wake()}
    else{play(false);year()}
   }
  },
  tap(ray){
   if(!final(here)||!ray.intersectObject(selected,true).length)return false
   year();return true
  },
  inspect(hash,jump){
   const key=hash.slice(1)
   if(Object.hasOwn(stops,key))jump(stops[key])
   if(key==='start')jump(join)
   if(Object.hasOwn(views,key)){
    jump(first)
    inspection=views[key]
   }
  },
  clear(){
   inspection=null
   if($('results').open)$('results').close()
  },
  sync(s,location,setText){
   here=s
   const off=s<join||s>=end,arrived=final(s)
   const hidden=!arrived&&s>first+.01
   if(controls.hidden!==hidden)controls.hidden=hidden
   if(controls.hasAttribute('data-arrived')!==arrived){
    controls.toggleAttribute('data-arrived',arrived)
    warehouse.firstChild.nodeValue=arrived?'All runners ':'Club year '
   }
   if($('sectionLabel').hidden===off){
    title.textContent=off?'Filament Coffee':'Herdsman Lake'
    document.documentElement.classList.toggle('filament',off)
    $('chain').parentElement.hidden=off
    $('sectionLabel').hidden=!off
   }
   if(off){
    setText('sectionLabel',arrived?'14 DEC 2026':inspection||s<=first+.01?'OSBORNE PARK':s<join?'TO THE LAKE':'FROM THE LAKE')
    return inspection?'9 Pearson Way':placeName(s)
   }
   return location
  },
  camera(s){
   if(inspection){
    const [eye,target]=inspection.map(v=>at(...v)),dir=target.sub(eye)
    const pitch=Math.atan2(dir.y,Math.hypot(dir.x,dir.z))+.052
    eye.y-=1.62;dir.y=0
    return {p:eye,dir:dir.normalize(),pitch}
   }
   return pose(s,innerWidth/innerHeight)
  },
  lightAt(p,s,lake,rain,weather){
   const dist=Math.hypot(p.x-origin.x,p.z-origin.z)
   venue.visible=dist<216
   lake.visible=dist>53
   rain.visible=weather===2&&(p.x>origin.x||dist>13)
  }
 }
}
