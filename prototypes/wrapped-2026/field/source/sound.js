import {southBridge} from './centreline.js'
// Original sounds, generated once on the listener's first tap. The same
// instrument accepts an OfflineAudioContext for the local film and tests.
const tau=Math.PI*2
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export function createMix(ctx,bridge){
 let seed=83481
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const noise=()=>random()*2-1
 // Relative to the original mix. Keep both calls at their recorded level.
 const windGain=10**(-9/20),stepGain=10**(-4/20)
 const hz=ctx.sampleRate
 function sample(seconds,fn){
  const buffer=ctx.createBuffer(1,Math.round(hz*seconds),hz)
  const a=buffer.getChannelData(0)
  for(let i=0;i<a.length;i++)a[i]=fn(i/hz)
  return buffer
 }
 const master=ctx.createGain()
 master.gain.value=0
 master.connect(ctx.destination)
 function play(buffer,when,gain,pan,rate=1,loop=false){
  const node=ctx.createBufferSource(),panner=ctx.createStereoPanner(),volume=ctx.createGain()
  node.buffer=buffer;node.loop=loop;node.playbackRate.value=rate
  volume.gain.value=gain;panner.pan.value=pan
  node.connect(panner).connect(volume).connect(master)
  node.start(when)
  return volume.gain
 }
 // Two independent wind beds. A low gust moves through the canopy,
 // accompanied by a finer, less regular dry leaf rattle.
 function wind(duration){
  let low=0,slow=0,high=0,puff=0
  return sample(duration,t=>{
   const n=noise()
   low+=.043*(n-low);slow+=.006*(low-slow);high+=.46*(n-high)
   puff+=.00022*(noise()-puff)
   const gust=.64+.22*Math.sin(tau*t/duration)+.1*Math.sin(6*tau*t/duration)+puff*4.2
   const seam=Math.min(1,t*6,(duration-t)*6)
   return seam*gust*(1.48*(low-slow)+(.08+.06*Math.sin(t*3.1))*(high-low))
  })
 }
 const air=[play(wind(6.9),0,0,-.79,1,true),play(wind(8.3),0,0,.79,1,true)]
 const rain=play(sample(3.6,t=>noise()*Math.min(1,t*9,(3.6-t)*9)),0,0,0,1,true)
 function foot(wood){
  const tone=1+noise()*.055
  let thud=0,sole=0,grit=0
  return sample(.35,t=>{
   const n=noise()
   thud+=.038*(n-thud);sole+=.36*(n-sole)
   const attack=Math.min(1,t*260),heel=Math.exp(-26*t)
   const toe=Math.max(0,1-Math.abs(t-.069)*19)**2
   if(random()<.012)grit=noise()
   grit*=.93
   const body=(3.7*thud+.53*sole)*(heel+.36*toe)
   const ring=Math.sin(tau*t*116*tone)*Math.exp(-18*t)
     +.42*Math.sin(tau*t*231*tone)*Math.exp(-24*t)
     +.21*Math.sin(tau*t*497*tone)*Math.exp(-49*t)
   const crunch=(.32*n+1.32*grit+.38*sole)*(heel+toe*.79)
   return attack*(body*.66+(wood?.56*ring:crunch))*.64
  })
 }
 const soil=Array.from({length:5},()=>foot(false)),wood=Array.from({length:5},()=>foot(true))
 // A short, slurred call and a more distant reply. The perch stays in
 // the same place when the listener turns around or runs past.
 function whistle(from,to,bend,duration){
  let phase=0
  return sample(duration,t=>{
   const u=t/duration
   phase+=tau*(from+(to-from)*u+bend*Math.sin(Math.PI*u)+17*Math.sin(t*120))/hz
   return Math.sin(Math.PI*u)**1.4*(Math.sin(phase)+.18*Math.sin(phase*2)+.032*noise())
  })
 }
 const notes=[whistle(1570,970,320,.164),whistle(920,1240,20,.112),
  whistle(1250,745,150,.256),whistle(2650,2170,465,.104),whistle(2080,2760,230,.123)]
 const phrases=[[[0,0],[.19,1],[.365,2]],[[0,3],[.135,4],[.34,3],[.49,3]]]
 let birdAt=.34,side=1,last=-1,stride=0,lastGain=-1,weatherAt=-1,call=0
 return {
  update({s,speed,weather,yaw,reading},time){
   const dt=last<0?0:clamp(time-last,0,.12)
   last=time
   const level=reading?.45:.76
   if(level!==lastGain){master.gain.setTargetAtTime(level,time,.08);lastGain=level}
   if(weatherAt!==weather){
    air.forEach(g=>g.setTargetAtTime(windGain*[.129,.19,.24][weather],time,.42))
    rain.setTargetAtTime(weather===2?.072:0,time,.36)
    weatherAt=weather
   }
   if(time>=birdAt){
    const kind=call++%2,perch=kind?bridge+49:bridge-6
    const along=perch-s+Math.round((s-bridge)/130)*130,across=kind?16:-11
    const pan=clamp(Math.sin(yaw-Math.atan2(-across,along)),-.94,.94)
    const gain=(.022+.068/(1+Math.hypot(across,along)*.025))*(weather===2?.44:1)
    const rate=1+noise()*.049
    for(const [delay,i] of phrases[kind])play(notes[i],time+delay,gain,pan,rate)
    birdAt=time+2.25+random()*3.74
   }
   if(speed<.35){stride=.81;return}
   // Fast compresses the journey. Keep the audible gait at human cadence.
   stride+=dt*Math.min(3.04,speed<1.42?speed/.79:1.8+(speed-1.42)*.54)
   if(stride<1)return
   stride-=1;side=-side
   const isDeck=Math.abs(s-bridge)<=9.27||Math.abs(s-southBridge)<6.73
   const steps=isDeck?wood:soil
   const volume=stepGain*(speed<2?.255:.36)*(speed>5?.64:1)
   play(steps[Math.floor(random()*steps.length)],time,volume,side*.14,.96+random()*.085)
  },
  quiet(){master.gain.setTargetAtTime(0,ctx.currentTime,.013);lastGain=-1}
 }
}

export function soundtrack(button,bridge){
 let ctx,mix,wanted=false,stop,ambient,pose,revision=0
 // A paused walk can still play the ambient track. Schedule occasional
 // calls from the audio clock without repainting the whole forest.
 function update(){
  if(wanted&&pose&&mix&&ctx.state==='running')mix.update(pose,ctx.currentTime)
 }
 function reflect(){
  const label=wanted?'Mute sound':'Enable sound'
  button.title=label
  button.setAttribute('aria-label',label)
  button.setAttribute('aria-pressed',String(wanted))
 }
 function off(){
  revision++
  wanted=false;reflect()
  clearInterval(ambient)
  if(!ctx)return
  mix?.quiet()
  clearTimeout(stop)
  stop=setTimeout(()=>{if(!wanted&&ctx.state==='running')ctx.suspend().catch(()=>{})},90)
 }
 button.onclick=async()=>{
  if(wanted){off();return}
  const request=++revision
  try{
   ctx??=new AudioContext()
   clearTimeout(stop)
   wanted=true;reflect()
   await ctx.resume()
   // A delayed resume must not start a second timer after another tap.
   if(request!==revision){
    if(!wanted&&ctx.state==='running')await ctx.suspend()
    return
   }
   mix??=createMix(ctx,bridge)
   update()
   ambient=setInterval(()=>{if(pose?.speed===0)update()},500)
   ctx.onstatechange=()=>{if(ctx.state!=='running'&&wanted)off()}
  }catch{
   if(request!==revision)return
   off()
   button.title='Sound unavailable in this browser'
  }
 }
 reflect()
 return {off,tick(data){pose=data;update()}}
}
