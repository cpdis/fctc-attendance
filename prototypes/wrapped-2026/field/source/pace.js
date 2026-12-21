import {southBridge} from './centreline.js'
// The deck stays on the same metre scale in every mode. The three trials
// vary time, never the camera path. Rates and distance are in m/s and m.
export const tours={
 linger:{open:31,story:19,bridge:5.4,turn:0.87},
 flow:{open:49,story:28,bridge:10.8,turn:1.12},
 swift:{open:55,story:36,bridge:17,turn:1.46}
}
export function itinerary(start,end,bridge,tangent,style){
 const preset=tours[Object.hasOwn(tours,style)?style:'flow']
 const speeds=new Float32Array(Math.ceil(end-start)+1)
 // Work backwards from the next turn. Leave enough trail before a bend
 // to slow down even when a long straight has reached the speed limit.
 for(let i=speeds.length-1;i>=0;i--){
  const s=start+i
  const curve=tangent(s-3,7).angleTo(tangent(s+3,7))/6
  const deck=Math.abs(s-bridge+2)<16||Math.abs(s-southBridge)<12?preset.bridge:Infinity
  const turn=preset.turn/Math.max(.005,curve)
  const braking=i===speeds.length-1?Infinity:Math.sqrt(speeds[i+1]**2+49)
  speeds[i]=Math.min(preset.open,turn,deck,braking)
 }
 return (s,rate,story)=>{
  const i=Math.min(speeds.length-2,Math.max(0,Math.floor(s-start)))
  const limit=speeds[i]+(speeds[i+1]-speeds[i])*(s-start-i)
  return Math.min(rate,limit,story?preset.story:Infinity)
 }
}

export function move(dt,s,velocity,stop,limit){
 // Integrate small intervals even when a frame takes longer than usual.
 // The near limit gives the marker time to enter view at jogging speed.
 for(let left=dt;left>0;left-=1/90){
  const t=Math.min(left,1/90),gap=stop-s
  const desired=Math.min(limit(s),Math.sqrt(Math.max(0,gap)*49),2.15+gap*1.26)
  const accel=desired>velocity?(desired<=3.35?6:26):Math.max(28,velocity*4.2)
  const next=velocity+Math.sign(desired-velocity)*Math.min(accel*t,Math.abs(desired-velocity))
  const distance=(velocity+next)*.5*t
  if(distance>=gap-.002)return {s:stop,velocity:0,arrived:true}
  s+=distance
  velocity=next
 }
 return {s,velocity,arrived:false}
}
