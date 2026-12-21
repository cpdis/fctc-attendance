import {growth,crownHeight} from './cover.js'
// Coarse cover guides the shape of the marsh. Water depth is an estimate.
// Keep the drain open and retain the ground next to the path and bridge.
const ramp=(a,b,x)=>Math.min(1,Math.max(0,(x-a)/(b-a)))
export function underTrees(x,z,bank,bed){
 if(bank> -9.5||x< -85||x>190||z< -95||z>275)return bed
 const channel=ramp(3.3,6.9,Math.abs(z+2+.95*Math.sin(x*.13)))
 const shoulder=ramp(9.5,14,-bank)
 const wet=Math.max(growth(x,z),ramp(2,6,crownHeight(x,z)))
 const hummock=.105*Math.sin(x*.44+z*.62)+.075*Math.cos(z*.34-x*.73)+.051*Math.sin(z*1.95)
 const margin=.068*Math.sin(x*.16-z*.2)+.09*Math.sin(z*.08)
 const rootBed=-.845+hummock+margin
 return Math.max(bed,-2.5+(rootBed+2.5)*channel*shoulder*ramp(.12,.68,wet))
}
