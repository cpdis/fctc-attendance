import * as T from './three.module.js'
import {light,mobile} from './quality.js'

// Distance in metres to actual vertices. Only the last few metres of each
// layer dissolve. This keeps a thicket from materialising in a single frame.
const layers=[]
const bands={
 bank:mobile?[68,112]:[105,165],
 grass: mobile?[14,24]:[21,34],
 reeds: mobile?[26,45]:[41,65],
 shrubs: mobile?[31,57]:[51,82],
 litter: mobile?[9,16]:[19,36],
 grove: light?[73,114]:mobile?[104,161]:[141,209],
 woods: light?[77,121]:mobile?[108,163]:[140,209]
}
const configured=new WeakSet()
export function falloff(material,kind){
 if(configured.has(material))return
 configured.add(material)
 const [near,far]=bands[kind]
 const tree=kind==='woods'||kind==='grove'||kind==='bank'
 const previous=material.onBeforeCompile
 const key=material.customProgramCacheKey()
 material.customProgramCacheKey=()=>key+'-range-'+kind
 material.onBeforeCompile=function(sh,renderer){
  previous.call(this,sh,renderer)
  sh.vertexShader='varying float fadeRange;\n'+sh.vertexShader.replace('#include <project_vertex>',`
   #include <project_vertex>
   fadeRange=length(mvPosition.xyz);
  `)
  // The distant shape is already established in the same world position.
  // Fade twigs through leaf alpha and fog. A screen-door discard on an
  // entire tree made it look like a cloud of floating black particles.
  if(tree&&!material.alphaTest){
   // Dissolve the remaining distant trunks into the atmospheric colour.
   // Keep the bark solid instead of revealing pinholes through the stems.
   sh.fragmentShader='varying float fadeRange;\n'+sh.fragmentShader.replace('#include <fog_fragment>',`
    #include <fog_fragment>
    #ifdef USE_FOG
     gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,smoothstep(${near}.0,${far}.0,fadeRange));
    #endif
   `)
   return
  }
  if(tree&&material.map&&material.alphaTest>0){
   sh.fragmentShader='varying float fadeRange;\n'+sh.fragmentShader.replace('#include <alphatest_fragment>',`
    diffuseColor.a*=1.-smoothstep(${near}.0,${far}.0,fadeRange);
    #include <alphatest_fragment>
   `)
   return
  }
  // The threshold stays fixed in screen space, including at a standstill.
  // Preserve depth writing and the alpha test on individual leaves.
  sh.fragmentShader='varying float fadeRange;\n'+sh.fragmentShader.replace('#include <clipping_planes_fragment>',`
   #include <clipping_planes_fragment>
   if(fadeRange>${near}.0){
    float coverage=1.-smoothstep(${near}.0,${far}.0,fadeRange);
    vec3 seed=fract(vec3(gl_FragCoord.xyx)*vec3(.1031,.1030,.0973));
    seed+=dot(seed,seed.yzx+33.33);
    float threshold=fract((seed.x+seed.y)*seed.z);
    if(coverage<=threshold)discard;
   }
  `)
 }
}
// An unseen tree can still throw a shadow or appear in the reflection.
// Use the actual shadow camera. Reflect the bounds across the flat lake
// to check the mirror without touching its cached projection.
const view=new T.Frustum(),projection=new T.Matrix4(),reflected=new T.Sphere()
const lightView=new T.Frustum()
function cameras(camera,sun){
 camera.updateMatrixWorld()
 view.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
 sun.updateMatrixWorld();sun.target.updateMatrixWorld();sun.shadow.updateMatrices(sun)
 const lamp=sun.shadow.camera
 lightView.setFromProjectionMatrix(projection.multiplyMatrices(lamp.projectionMatrix,lamp.matrixWorldInverse))
}
function inFrame(bounds,cast,lakeY){
 if(view.intersectsSphere(bounds)||cast&&lightView.intersectsSphere(bounds))return true
 reflected.copy(bounds)
 reflected.center.y=2*lakeY-bounds.center.y
 return view.intersectsSphere(reflected)
}
// Keep a stable source for each instance. Repack the visible prefix only
// when membership changes. The GPU skips distant instances even though
// their neighbours share a draw call. Half a metre covers leaf motion.
function forestBatch(mesh,far){
 const transforms=mesh.instanceMatrix.array.slice()
 const colors=mesh.instanceColor.array.slice()
 const sphere=mesh.geometry.boundingSphere
 const matrix=new T.Matrix4()
 const members=Array.from({length:mesh.count},(_,i)=>{
  matrix.fromArray(transforms,i*16)
  const bounds=sphere.clone().applyMatrix4(matrix)
  bounds.radius+=.5
  return {bounds,limit2:(bounds.radius+far+2)**2,active:true}
 })
 return (position,lakeY)=>{
  let changed=false
  for(const item of members){
   const active=item.bounds.center.distanceToSquared(position)<item.limit2&&inFrame(item.bounds,mesh.castShadow,lakeY)
   if(active!==item.active){item.active=active;changed=true}
  }
  if(!changed)return
  mesh.count=0
  mesh.boundingSphere.makeEmpty()
  for(let i=0;i<members.length;i++){
   if(!members[i].active)continue
   const j=mesh.count++
   mesh.instanceMatrix.array.set(transforms.subarray(i*16,i*16+16),j*16)
   mesh.instanceColor.array.set(colors.subarray(i*3,i*3+3),j*3)
   mesh.boundingSphere.union(members[i].bounds)
  }
  // The unoccupied tail can be much larger than the visible forest.
  // Include the whole active prefix if an earlier update was culled.
  if(mesh.count)for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){
   attr.clearUpdateRanges()
   attr.addUpdateRange(0,mesh.count*attr.itemSize)
   attr.needsUpdate=true
  }
 }
}
export function register(mesh,kind){
 falloff(mesh.material,kind)
 // These are baked world coordinates or instances under an identity parent.
 // A conservative sphere keeps even a wind-bent tip in range until it fades.
 const target=mesh.isInstancedMesh?mesh:mesh.geometry
 if(!target.boundingSphere)target.computeBoundingSphere()
 const sphere=target.boundingSphere,far=bands[kind][1]
 const limit=sphere.radius+far+1
 const compact=(kind==='grove'||kind==='woods'||mesh.name==='Bank vegetation')&&mesh.geometry.attributes.position.count>4?forestBatch(mesh,far):null
 layers.push({mesh,centre:sphere.center.clone(),limit2:limit*limit,compact})
}
// Water's oblique clipping plane can include tiles kilometres behind the
// ordinary far plane. Bound both views by the far corner of the main frustum.
// Only static world-space tiles participate. Leave moving batches untouched.
export function staticRange(world){
 const tiles=[]
 for(const mesh of world.children){
  if(!mesh.geometry?.userData.grid&&!['Built edge','Roadside','Kerbs'].includes(mesh.name))continue
  if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere()
  tiles.push([mesh,mesh.geometry.boundingSphere])
 }
 const here=new T.Vector3(Infinity,0,0)
 let limit=0
 return camera=>{
  const m=camera.projectionMatrix.elements
  const far=camera.far*Math.hypot(1,1/m[0],1/m[5])
  if(limit===far&&here.distanceToSquared(camera.position)<144)return
  limit=far
  here.copy(camera.position)
  for(const [mesh,{center,radius}] of tiles){
   const x=center.x-here.x,z=center.z-here.z
   mesh.visible=x*x+z*z<(far+radius+12)**2
  }
 }
}
export function showVegetation(camera,sun,lakeY){
 cameras(camera,sun)
 for(const {mesh,centre,limit2,compact} of layers){
  mesh.visible=centre.distanceToSquared(camera.position)<limit2
  if(mesh.visible&&compact){
   compact(camera.position,lakeY)
   mesh.visible=mesh.count>0
  }
 }
}
