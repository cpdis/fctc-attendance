// The phone and laptop share a path and sun. Change the cost of drawing
// distant silhouettes, reflections and fine detail, independent of speed.
const detail=new URLSearchParams(location.search).get('detail')
const defaults=matchMedia('(pointer: coarse)').matches?'balanced':'full'
export const quality=['full','balanced','light'].includes(detail)?detail:defaults
export const light=quality==='light', mobile=quality!=='full'
export const pixelLimit=light?440000:mobile?880000:2190000
document.documentElement.dataset.detail=quality

// Layer 0 is visible in the lake. The eye also sees layer 1. Keep small
// plants, paper flakes and fallen leaves out of the second woodland pass.
export function fine(mesh){
 if(mobile)mesh.layers.set(1)
 return mesh
}
export function reflect(lake){
 if(!mobile)return
 const render=lake.onBeforeRender
 let last=-Infinity,lastWeather,lastAspect
 lake.userData.invalidate=()=>{last=-Infinity}
 const pose=Array(16).fill(0)
 lake.onBeforeRender=function(renderer,world,camera,...rest){
  const time=performance.now(),elements=camera.matrixWorld.elements
  const sky=world.fog.density
  const moved=elements.some((x,i)=>Math.abs(x-pose[i])>.0008)
  // Keep the original projection with the original reflection until refreshed.
  // Wave normals continue to animate even when the camera is stationary.
  // A paused jump or a resize may only get one frame.
  if(lastWeather===sky&&lastAspect===camera.aspect&&!(moved&&lake.userData.settled)&&time-last<(moved?(light?62:32):190))return
  lastAspect=camera.aspect
  last=time;lastWeather=sky
  for(let i=0;i<16;i++)pose[i]=elements[i]
  render.call(lake,renderer,world,camera,...rest)
 }
}
