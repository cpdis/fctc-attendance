// A repeatable clock test. Time spent reading a sign is separate.
import {end,start,bridge,tangent} from '../source/centreline.js'
import {itinerary,move} from '../source/pace.js'
import {year} from '../source/year.js'
import assert from 'node:assert/strict'
const count=Object.keys(year).length
const speed=itinerary(start,end,bridge,tangent,'flow')
let s=start,frames=0
for(let i=0;i<=count;i++){
 const stop=i===count?end:(i+.5)*end/count-3.4
 let velocity=0
 while(s<stop){
  assert(++frames<60000)
  const step=move(1/30,s,velocity,stop,at=>speed(at,55,i===7))
  velocity=step.velocity
  assert(step.s>=s&&step.s<=stop)
  s=step.s
 }
 assert.equal(s,stop)
}
console.log('Simulated Fast at 30 Hz.',count,'stops.',(frames/30).toFixed(2),'s of movement.',(frames/30+count*6).toFixed(2),'s with 6 seconds at each marker.')
