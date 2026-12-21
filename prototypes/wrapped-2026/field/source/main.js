import {landmarks} from './landmarks.js'
import {roadside} from './roadside.js'
import {minimap} from './minimap.js'
import {viewLink} from './view-link.js'
import {skyline} from './skyline.js'
import {corridor} from './corridor.js'
import {showVegetation,staticRange} from './visibility.js'
import {itinerary,move} from './pace.js'
import {soundtrack} from './sound.js'
import {pixelLimit,light} from './quality.js'
import {morning,sunDir} from './daybreak.js'
import {woodland} from "./woodland.js"
import {debris} from "./debris.js"
import {understory} from "./scrub.js"
import {daylight} from './soil.js'
import {loadFaces,design,display} from './sign-art.js'
import {meet,trailLine} from './stories.js'
import {banks} from './banks.js'
import {framing,matchAt,bollard} from './reference.js'
import {paperbarks} from './paperbark.js'
import {haze} from './haze.js'
import * as T from './three.module.js'
import {mobile as isMobile,V,world,point,tangent,buildLand,finishLoading,bridge,start,end,clamp,smooth,mix} from './land.js'
import {grow,trailSpray} from './trees.js'
import {phase,breeze} from './sprays.js'
import {markers,crossing,runners,faces} from './crossing.js'
import {atmosphere,moveHorizon} from './sky.js'
import {scatter} from './litter.js'
const $=id=>document.getElementById(id)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const trailSpeed=itinerary(start,end,bridge,tangent,new URLSearchParams(location.search).get('pace'))
const audio=soundtrack($('sound'),bridge)
const canvas=$('lake')
let renderer
try{
 renderer=new T.WebGLRenderer({canvas,antialias:false})
}catch(e){$('status').textContent='Enable WebGL 2 in this browser to view the crossing.';throw e}
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05
// Soften the last metres of the directional shadow before its moving
// texture boundary. The camera can no longer see a hard band switch on.
T.ShaderChunk.lights_fragment_begin=T.ShaderChunk.lights_fragment_begin.replace(
 'directionalLightShadow.shadowIntensity,',
 'directionalLightShadow.shadowIntensity * (1.0 - smoothstep(19., 33., length(vViewPosition))),')
const camera=new T.PerspectiveCamera(66,1,.055,335)
camera.layers.enable(1)
function resize(){
 camera.aspect=innerWidth/innerHeight
 camera.fov=innerWidth<innerHeight?76.7635:clamp(75-camera.aspect*8,53,68)
 camera.updateProjectionMatrix()
 renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(pixelLimit/(innerWidth*innerHeight))))
 renderer.setSize(innerWidth,innerHeight,false)
}
resize();addEventListener('resize',resize)
const hemi=new T.HemisphereLight(0xc1d7ff,0xe8d3b5,2.05)
const sun=new T.DirectionalLight(0xffdda0,morning.power)
world.add(hemi,sun,sun.target)
sun.castShadow=true;sun.shadow.mapSize.setScalar(light?1024:isMobile?1536:3072)
Object.assign(sun.shadow.camera,{left:-35,right:35,top:35,bottom:-35,near:1,far:155})
sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00012;sun.shadow.normalBias=.039;sun.shadow.radius=isMobile?2.35:3.88
// Anchor the shadow grid on the approved bridge view. When the light
// follows the runner, move in whole texels to keep bark and leaf edges still.
const shadowAnchor=point(bridge)
const shadowX=new V().crossVectors(sun.up,sunDir).normalize()
const shadowY=new V().crossVectors(sunDir,shadowX)
const texel=(sun.shadow.camera.right-sun.shadow.camera.left)/sun.shadow.mapSize.x
function positionSun(at,eye){
 const delta=(eye||point(at)).clone().sub(shadowAnchor)
 for(const axis of [shadowX,shadowY]){
  const d=delta.dot(axis)
  delta.addScaledVector(axis,Math.round(d/texel)*texel-d)
 }
 sun.target.position.copy(shadowAnchor).add(delta)
 sun.position.copy(sun.target.position).addScaledVector(sunDir,75)
}
world.fog=new T.FogExp2(0xd2ccab,.0081)
// In clear weather blend disappearing foliage into the surveyed tree
// line. Retain the warmer reflected mist at the reference crossing.
const morningMist=new T.Color(0xd2ccab),distantMist=new T.Color(0x778b79)
const grey=atmosphere()
const paint=haze(renderer,camera,sun,grey,isMobile)
const progress=$('status')
const type=loadFaces().then(()=>true,()=>false)
document.body.style.setProperty('--display',display[design]+',Display')
// The warehouse build adds two unmeasured legs outside the GPX interval.
// The ordinary lap bundle omits this module and retains its original bounds.
const club=typeof WITH_FILAMENT!=='undefined'&&WITH_FILAMENT?(await import('../../filament/source/visit.js')).buildClub():null
const lake=buildLand()
const first=club?.first??start,lastStop=club?.last??end
const outside=at=>at<(club?.join??start)||at>=end
const speedAt=(at,pace,story)=>club&&outside(at)?club.speed(at,pace):trailSpeed(at,pace,story)
skyline(club?.replace);roadside(club?.leaveEmpty);landmarks()
const showTiles=staticRange(world)
// Give Safari a paint opportunity between the two dense parts of the scene.
const breathe=()=>new Promise(resolve=>setTimeout(resolve,0))
await breathe()
grow();crossing();scatter()
progress.textContent='Growing the paperbarks…'
await breathe()
paperbarks();bollard();banks();const scrubStock=understory();debris()
progress.textContent='Planting the lake edge…'
await breathe()
const rotateVerge=corridor(woodland(trailSpray),scrubStock,club?.clearance)
progress.textContent='Lighting the bridge…'
await breathe()
try{
 if(!await type)throw Error('Scene artwork unavailable')
}catch(e){progress.textContent='A scene asset failed to load. Reload this page.';throw e}
markers()
club?.create()
try{await finishLoading()}
catch(e){progress.textContent='A scene texture failed to load. Reload this page.';throw e}
// Weather variants use a fixed dawn sun. The study has no network dependency.
let weather=0
const rainGeometry=new T.BufferGeometry(),drops=[]
for(let k=0;k<1700;k++){let x=Math.random()*24-12,y=Math.random()*15-4,z=Math.random()*24-12;drops.push(x,y,z,x-.016,y-.16,z+.005)}
rainGeometry.setAttribute('position',new T.Float32BufferAttribute(drops,3))
const rain=new T.LineSegments(rainGeometry,new T.LineBasicMaterial({color:0xc7dce0,transparent:true,opacity:.36}));rain.visible=false;world.add(rain)
function changeWeather(){
 weather=(weather+1)%3
 weatherLabel()
 hemi.intensity=[2.05,2.35,1.90][weather];sun.intensity=[morning.power,.8,.48][weather]
 hemi.color.setHex([0xc1d7ff,0xe2e9ef,0xc1cdd8][weather])
 world.fog.color.setHex([0xd2ccab,0xc9d5d5,0xa7b0ac][weather]);world.fog.density=[.0081,.021,.032][weather]
 grey.value=[0,.75,1][weather]
 daylight.value=1-grey.value;rain.visible=weather===2;breeze.value=[1,1.9,3][weather]
}
function weatherLabel(){
 const button=$('weather'),name=['Dawn','Cloud','Rain'][weather]
 button.querySelector('span').textContent=name
 button.setAttribute('aria-label','Simulated weather, '+name+'. Change weather')
}
weatherLabel()
$('weather').onclick=changeWeather
let s=first,rate=3.35,playing=false,clock=0,velocity=0,last=0,active=null,yaw=0,pitch=0,targetYaw=0,targetPitch=0
let paceChosen=false,arrival=0
let shadowAt=-200,quiet=false,drag=null
const scrub=$('scrub')
if(club){scrub.min=first;scrub.max=lastStop}
const mapPose=viewLink(cmd=>{
 if(cmd.action==='seek'&&Number.isFinite(cmd.s)){
  jump(clamp(cmd.s,club?.join??start,end))
  if(Number.isFinite(cmd.yaw))yaw=targetYaw=cmd.yaw
  if(Number.isFinite(cmd.pitch))pitch=targetPitch=clamp(cmd.pitch,-1.1,1.05)
 }
 if(cmd.action==='pause'){play(false);targetYaw=yaw;targetPitch=pitch}
 if(cmd.action==='toggle')play(!playing)
 wake()
})
const locate=mapPose?null:minimap(at=>jump(Math.max(club?.join??0,at)),wake)
const direction=new V()
const stops=[{s:950,t:'West'},{s:matchAt,t:'Bridge'},{s:3552,t:'South'},{s:5630,t:'Inner trail'},{s:7280,t:'North'}]
const jumpButtons=stops.map(({s:at,t})=>{
 const el=document.createElement('button')
 el.textContent=t;el.style.left=100*(at-first)/(lastStop-first)+'%';el.onclick=()=>jump(at)
 $('jumps').append(el);return el
})
function locationName(at){
 const sections=[[60,'Lake entrance'],[220,'Popeye Lake'],[680,'Northern shore'],[1400,'Western lakes'],[1815,'Western trail'],[1891,'Western bridge'],[2010,'Lakeside bend'],[2180,'Lakeside Road'],[2875,'Maurice Hamer Park'],[2960,'Lakeside Road'],[3510,'Southern shore'],[3590,'South crossing'],[4300,'Discovery Centre'],[5020,'Moondine Park'],[5370,'Glendalough'],[6180,'Eastern inner trail'],[6300,'Balgay'],[6410,'Eastern inner trail'],[6820,'Baumea'],[7315,'Northern verge'],[7520,'Pony club'],[end-.05,'Return trail']]
 return sections.find(([limit])=>at<limit)?.[1]||'Lap complete'
}
function play(on){
 if(on&&lost)return
 if(on){club?.clear();if(s>=lastStop)jump(first)}
 playing=on
 if(on){if(active)close()}else velocity=0
 $('play').setAttribute('aria-label',on?'Pause':'Play')
 $('play').querySelector('path').setAttribute('d',on?'M5 4h5v16H5zM14 4h5v16h-5z':'M6 3v18l15-9z')
}
function jump(at,r=null){
 club?.clear()
 storyStarted=false;previous=null
 play(false);close();s=at>=lastStop-.001?lastStop:at
 yaw=targetYaw=pitch=targetPitch=0
 if(r)story(r)
}
function focus(id){$(id).focus({preventScroll:true})}
function close(){
 if($('story').contains(document.activeElement))focus('next')
 active=null;arrival=0;$('story').hidden=true;targetYaw=targetPitch=0
}
function revealStory(){
 $('story').hidden=false
 if(!quiet)focus('close')
}
function story(r,approaching=false){
 if(quiet)hide()
 play(false);active=r
 arrival=approaching&&!reduced.matches?.27:0
 $('story').hidden=arrival>0
 const reveal=r.id===8&&storyStarted
 previous=r;storyStarted=r.id===7
 if(storyStarted)mode='apart'
 meet(r,reveal?mode:null)
 faceMarker(r)
 if(!arrival)revealStory()
}
function faceMarker(r,blend=1){
 const d=r.focus.clone().sub(point(s)).setY(0).normalize(),t=tangent(s)
 const wide=innerWidth>740||innerHeight<=560
 targetYaw=(Math.atan2(t.z*d.x-t.x*d.z,t.dot(d))+(wide?.24:0))*blend
 targetPitch=(wide?-.003:-.308)*blend
}
addEventListener('resize',()=>{if(active)faceMarker(active)})
$('close').onclick=close
$('play').onclick=()=>play(!playing)
$('reset').onclick=()=>jump(first)
// Use the same stop for jumps and playback. A range input can round a
// restored position by half a millimetre, so allow one millimetre here.
function markerStop(r){return r.at-3.4}
function ahead(r){return markerStop(r)>s+.001}
function next(){
 if(toFinish())return jump(lastStop)
 const r=runners.find(ahead)||runners[0]
 jump(markerStop(r),r)
}
$('next').onclick=next
scrub.oninput=()=>{jump(+scrub.value);wake()}
const speeds=[...document.querySelectorAll('[data-rate]')]
speeds.forEach(btn=>btn.setAttribute('aria-pressed',btn.classList.contains('on')))
function setPace(btn){
 rate=+btn.dataset.rate
 for(const el of speeds){
  el.classList.toggle('on',el===btn)
  el.setAttribute('aria-pressed',el===btn)
 }
}
speeds.forEach(btn=>btn.onclick=()=>{paceChosen=true;setPace(btn);play(true)})
function hide(){
 quiet=!quiet;$('hud').hidden=quiet;$('restore').hidden=!quiet
 focus(quiet?'restore':active?'close':'clean')
}
$('clean').onclick=$('restore').onclick=hide
window.addEventListener('keydown',e=>{
 if(lost||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]'))return
 if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();play(!playing)}
 if(e.key==='Escape'){if(quiet)hide();else close()}
 if(e.key==='h')hide()
 if(e.key==='n')next()
 // Preserve millimetre precision for gestures and saved poses. The default
 // range step is too small to travel the route with a keyboard.
 const steps={ArrowRight:5,ArrowLeft:-5,ArrowUp:5,ArrowDown:-5,PageUp:100,PageDown:-100}
 if(e.target===scrub&&(e.key==='Home'||e.key==='End')){
  e.preventDefault();jump(e.key==='Home'?first:lastStop)
 }else if(e.target===scrub&&Object.hasOwn(steps,e.key)){
  e.preventDefault()
  jump(clamp(s+steps[e.key],first,lastStop))
 }else if(e.key==='ArrowRight'||e.key==='ArrowLeft')jump(clamp(s+steps[e.key],first,lastStop))
})
canvas.onpointerdown=e=>{
 if(lost||drag||!e.isPrimary||e.button!==0)return
 canvas.setPointerCapture(e.pointerId)
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,a:targetYaw,b:targetPitch,moved:false}
}
canvas.onpointermove=e=>{
 if(e.pointerId!==drag?.id)return
 if(Math.hypot(drag.x-e.clientX,drag.y-e.clientY)>=6)drag.moved=true
 targetYaw=drag.a+(drag.x-e.clientX)*.004
 targetPitch=clamp(drag.b+(e.clientY-drag.y)*.003,-1.1,1.05)
}
canvas.onpointerup=e=>{
 if(e.pointerId!==drag?.id)return
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 const tap=!drag.moved&&e.button===0&&Math.hypot(dx,dy)<6
 if(tap){targetYaw=drag.a;targetPitch=drag.b}
 drag=null
 if(tap){
  const hit=new T.Raycaster();hit.setFromCamera({x:e.clientX/innerWidth*2-1,y:1-2*e.clientY/innerHeight},camera)
  // A missed tap on the board must not restart an eight-kilometre trip.
  if(club&&s>=lastStop){if(!club.tap(hit)&&quiet)hide();return}
  const r=runners.find(r=>Math.abs(s-r.at)<32&&hit.intersectObject(r.group).length)
  if(r)jump(markerStop(r),r);else if(active)close();else if(quiet)hide();else play(!playing)
 }
}
canvas.onlostpointercapture=canvas.onpointercancel=e=>{if(e.pointerId===drag?.id)drag=null}
canvas.ondblclick=()=>{targetYaw=targetPitch=0}
// Only movement, unfinished camera easing and new input need a frame.
// Browsers retain the composited canvas while the visitor reads a marker.
let scheduled=null,lost=renderer.getContext().isContextLost()
function wake(){
 if(scheduled===null&&!document.hidden&&!lost)scheduled=requestAnimationFrame(render)
}
function background(){
 if(scheduled!==null)cancelAnimationFrame(scheduled)
 scheduled=null;last=0;drag=null
 play(false);audio.off()
}
document.addEventListener('visibilitychange',()=>document.hidden?background():wake())
addEventListener('pageshow',wake)
addEventListener('resize',wake)
function freeze(){
 lost=true; background()
 $('load').hidden=false
 $('hud').hidden=true
 $('restore').hidden=true
 progress.textContent='Graphics paused. Reload if the scene does not return.'
}
if(lost)freeze()
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();freeze()})
canvas.addEventListener('webglcontextrestored',()=>{
 lost=false
 renderer.shadowMap.autoUpdate=false
 renderer.shadowMap.needsUpdate=true
 lake.userData.invalidate?.()
 resize();wake()
})
// Controls update the camera synchronously. Coalesce their events at the
// next paint. Pointer movement over a resting canvas alone should do nothing.
function wakeForInput(e){
 // Filtering the list only changes HTML. A row jump explicitly wakes the lake.
 if(!e.target.closest?.('dialog'))wake()
}
for(const event of ['click','input','keydown','dblclick','pointerup'])addEventListener(event,wakeForInput)
canvas.addEventListener('pointermove',()=>{if(drag)wake()})
addEventListener('pagehide',background)
function advance(dt){
 const nextAt=!mapPose&&runners.find(ahead)
 const stop=nextAt?markerStop(nextAt):lastStop
 const step=move(dt,s,velocity,stop,at=>speedAt(at,rate,storyStarted))
 s=step.s;velocity=step.velocity
 if(step.arrived){
  play(false)
  if(nextAt)story(nextAt,true)
  return
 }
 if(!drag){
  targetYaw*=Math.exp(-dt*1.45);targetPitch*=Math.exp(-dt*1.65)
  if(nextAt&&stop-s<8&&!reduced.matches)faceMarker(nextAt,1-smooth(.3,8,stop-s))
 }
}
function toFinish(){return club&&!ahead(runners.at(-1))&&s<lastStop}
let wrapped='Next marker',storyStarted=false,previous=null,mode='apart'
function follow(choice){
 mode=choice
 // Preserve an explicit pace. A direct visit otherwise takes the guided crossing.
 if(!paceChosen)setPace(speeds[reduced.matches?1:2])
 play(true)
}
$('firstRun').onclick=()=>follow('first')
$('apart').onclick=()=>follow('apart')
function setText(id,text){
 const node=$(id)
 if(node.textContent!==text)node.textContent=text
}
let lastUI
function sync(){
 const key=[s,active?.id,storyStarted,previous?.id,mode,club?.viewKey()].join()
 if(lastUI===key)return
 lastUI=key
 const line=storyStarted&&!active?trailLine(s,mode):
  !active&&previous&&s>previous.at+6&&s<Math.min(previous.at+216,end-4)?
   (previous.id===8?'{{nextClue}}':
   previous.label+' and '+previous.next+' both made the '+previous.distance.toFixed(2)+' km run on '+previous.date+'.'):''
 const caption=$('narration')
 if(caption.textContent!==line){
  caption.textContent=line;caption.hidden=!line
  if(line&&!reduced.matches)caption.animate([{opacity:0,translate:'0 6px'},{opacity:1,translate:'0 0'}],{duration:320})
 }
 const again=!ahead(runners.at(-1))
 const label=toFinish()?'Club year':again?'First marker':'Next marker'
 if(wrapped!==label){
  wrapped=label
  $('next').title=label
  $('next').firstChild.nodeValue=$('next').title+' '
  $('next').querySelector('span').textContent=label==='First marker'?'↺':'→'
 }
 scrub.value=s;scrub.style.setProperty('--pos',100*(s-first)/(lastStop-first)+'%')
 const location=active?'Marker '+String(active.id).padStart(2,'0'):locationName(s)
 const name=club?club.sync(s,location,setText):location
 setText('loc',name)
 if(!club||!outside(s))setText('chain',(club?'GPX ':'')+(s/1000).toFixed(2))
 const labelText=club&&outside(s)?name:Math.round(s)+' metres on the lake track'
 if(scrub.getAttribute('aria-valuetext')!==labelText)scrub.setAttribute('aria-valuetext',labelText)
 jumpButtons.forEach((b,i)=>b.classList.toggle('here',Math.abs(s-stops[i].s)<9))
}

function render(ms){
 scheduled=null
 if(document.hidden||lost)return
 const dt=last?Math.min(.14,(ms-last)/1000):.016;last=ms;clock+=dt;phase.value=clock
 if(arrival>0){
  arrival=Math.max(0,arrival-dt)
  if(!arrival&&active)revealStory()
 }
 if(playing)advance(dt)
 sync()
 const turn=reduced.matches?1:1-Math.exp(-dt*8)
 yaw=mix(yaw,targetYaw,turn);pitch=mix(pitch,targetPitch,turn)
 const leg=club&&outside(s)?club.camera(s):null
 const p=leg?.p??point(s)
 camera.position.copy(p);camera.position.y+=1.62
 const t=leg?.dir??tangent(s+1.5,7)
 framing(camera,s,t,yaw,pitch-.052+(leg?.pitch||0))
 club?.lightAt(p,s,lake,rain,weather)
 camera.getWorldDirection(direction)
 if(locate)locate(camera.position,direction,!leg&&!active&&!quiet)
 if(mapPose)mapPose({s,playing,yaw,pitch,name:locationName(s),x:camera.position.x,z:camera.position.z,
  heading:Math.atan2(direction.x,-direction.z),fov:2*Math.atan(Math.tan(camera.fov*Math.PI/360)*camera.aspect)})
 audio.tick({s,speed:velocity,weather:weather===2&&!rain.visible?1:weather,yaw:Math.atan2(t.x,t.z),reading:!!active})
 // Keep one shadow projection across the entire deck. Re-centering the
 // map halfway through a shaft makes stationary edges move over the boards.
 const focus=Math.abs(s-bridge)<24?bridge:s+7
 if(Math.abs(focus-shadowAt)>7||focus===bridge&&shadowAt!==bridge||leg&&sun.target.position.distanceTo(p)>5){
  shadowAt=focus
  positionSun(focus,leg?p:null)
  renderer.shadowMap.needsUpdate=true
 }
 lake.material.uniforms.time.value+=dt*.28*breeze.value
 if(rain.visible){
  rain.position.copy(camera.position)
  const pts=rainGeometry.attributes.position
  for(let k=0;k<pts.count;k+=2){let y=pts.getY(k)-dt*9;if(y< -3)y+=14;pts.setY(k,y);pts.setY(k+1,y-.16)}
  pts.needsUpdate=true
 }
 if(!weather)world.fog.color.lerpColors(morningMist,distantMist,smooth(88,180,Math.abs(s-bridge)))
 moveHorizon(clamp(s,start,end))
 // The final lake metres face the same cluster as the return. Start using
 // camera distance early so the first sign cannot pop in at the GPX seam.
 faces(s,club&&(leg||s>end-198)?camera.position:null)
 rotateVerge(clamp(s,start,end))
 const turning=Math.abs(targetYaw-yaw)+Math.abs(targetPitch-pitch)>.00015
 lake.userData.settled=!playing&&!turning&&arrival<=0
 showTiles(camera)
 showVegetation(camera,sun,lake.position.y);paint(world)
 if(!$('load').hidden){$('load').hidden=true;$('hud').hidden=quiet;$('restore').hidden=!quiet}
 if(!lake.userData.settled)wake()
 else last=0
}
// Opening another saved viewpoint in the same tab can change only the
// fragment. Apply its camera pose even when the animation loop has stopped.
function viewpoint(){
 const marker=runners.find(r=>'#runner'+r.id===location.hash)
 if(marker)jump(markerStop(marker),marker)

 const pos=location.hash.match(/^#m([0-9.]+)$/)
 if(pos&&Number.isFinite(+pos[1])){
  jump(clamp(+pos[1],club?.join??start,end))
  // Optional review angle in degrees to the right of the direction of travel.
  // Play eases back to the trail in the same way as a manual pan.
  const turn=new URLSearchParams(location.search).get('look')
  if(turn&&Number.isFinite(+turn)){
   yaw=targetYaw=-clamp(+turn,-180,180)*Math.PI/180
   pitch=targetPitch=.074
  }
 }
 club?.inspect(location.hash,jump)
 if(location.hash==='#bridge')jump(matchAt)
 if(location.hash==='#start'&&!club)jump(start)

 if(location.hash==='#inlet'){
  jump(1802.2)
  const direction=tangent(s+1.5,7)
  yaw=targetYaw=.204-Math.atan2(direction.x,direction.z)
  pitch=targetPitch=.114
 }
 if(location.hash==='#shore'){
  jump(1922)
  // Show the lake even on a portrait phone. Travel eases back to the path.
  yaw=targetYaw=.34
 }
 if(location.hash==='#bend')jump(1952)
 if(location.hash==='#deck')jump(1858)
 if(location.hash==='#exit')jump(1868)
 if(location.hash==='#overhead')pitch=targetPitch=.486
 if(location.hash==='#{{firstHash}}')jump(markerStop(runners[6]),runners[6])
 if(location.hash==='#{{secondHash}}')jump(markerStop(runners[7]),runners[7])
}
club?.connect(jump,id=>{const r=runners[id-1];jump(markerStop(r),r)},wake,play)
addEventListener('hashchange',()=>{if(location.hash)viewpoint();else jump(first);wake()})
viewpoint()
render(0)
