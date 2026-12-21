import * as T from './three.module.js'
// Store sky occlusion in terrain space. Dapple and contact shade stay put
// when the runner rotates the camera. Values are linear light transmission.
const size=2048,unit=6
const transmission=new Uint8Array(size*size).fill(255)
export const shade=new T.DataTexture(transmission,size,size,T.RedFormat)
shade.magFilter=T.LinearFilter;shade.minFilter=T.LinearMipMapLinearFilter
shade.generateMipmaps=true;shade.needsUpdate=true
export function occlude(x,z,r,strength){
 const u=(x+120)*unit,v=(z+104)*unit,radius=r*unit
 for(let j=Math.max(0,Math.floor(v-radius));j<Math.min(size,v+radius);j++){
  for(let i=Math.max(0,Math.floor(u-radius));i<Math.min(size,u+radius);i++){
   const d=((i+.5-u)**2+(j+.5-v)**2)/(radius*radius)
   if(d>=1)continue
   const k=j*size+i
   transmission[k]=Math.max(21,transmission[k]*(1-strength*(1-d)**2))
  }
 }
}
