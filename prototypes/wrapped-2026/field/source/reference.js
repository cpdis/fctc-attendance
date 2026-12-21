import * as T from './three.module.js'
import {point,V,mix,smooth,bridge,world,material,place,surface} from './land.js'

// Hand-measured from image 007. Fit the lens to the front and rear rail posts.
// The coordinate system below has +x to the runner's right, +z along the deck.
export const entrance=bridge-9.27,matchAt=entrance-3.482
const at=point(bridge),angle=-.01081,up=new V(0,1,0)
export function local(x,y,z){
 return new V(-x,y,z-9.27).applyAxisAngle(up,angle).add(at)
}
// Convert a surveyed pixel to a ray. Only the distance along the bridge
// is estimated. Nearby views 028 and 040 help separate overlapping trees.
export function fromPhoto(x,y,z){
 const a=.1546,p=.11405,f=646.406,ca=Math.cos(a),sa=Math.sin(a),cp=Math.cos(p),sp=Math.sin(p)
 const u=(x-384)/f,v=(512-y)/f
 const ratio=(z+3.482)/(ca*(cp+v*sp)-u*sa)
 return local(-.581+ratio*(u*ca+sa*(cp+v*sp)),1.47+ratio*(v*cp-sp),z)
}
export function framing(camera,s,dir,yaw,pitch){
 const transition=1-smooth(0,13,Math.abs(s-matchAt))
 const blend=1-smooth(1.6,7.8,Math.abs(s-matchAt))
 // The camera passes the bollard on the same side as the photographer.
 camera.position.lerp(local(-.581,1.47,s-entrance),blend)
 dir.lerp(new V(0,0,1).applyAxisAngle(up,angle-.1546),transition).normalize()
 dir.applyAxisAngle(up,yaw)
 dir.y=Math.tan(pitch-transition*.06205)
 camera.lookAt(camera.position.clone().add(dir))
}
export function bollard(){
 const body=new T.BoxGeometry(.127,.816,.13,4,6,4),p=body.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i)
  if(Math.abs(x)>.06&&Math.abs(z)>.06){p.setX(i,x*.9);p.setZ(i,z*.9)}
 }
 const mat=surface('weathered_planks',0xdedbd5,.85)
 mat.color.setRGB(3.5,4.76,4.2)
 const uv=body.attributes.uv;for(let k=0;k<uv.count;k++)uv.setXY(k,.31+.12*uv.getX(k),.6*uv.getY(k))
 const peg=place(body,mat,local(.016,.390,-1.48));peg.rotation.y=.21
 const contact=new T.MeshBasicMaterial({color:0x392516,transparent:true,opacity:.62,depthWrite:false})
 const footprint=place(new T.BoxGeometry(.151,.004,.16),contact,local(.016,-.025,-1.48),world,false)
 footprint.rotation.y=.21

}
