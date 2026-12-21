import * as T from './three.module.js'

// Three local studies of the same crossing. +Z follows the span, +X is the
// lake side. These are visual fits to photo 07, not astronomical bearings.
const studies={
 clear: {x:.045,y:.142,power:10.25,air:.58,glint:5.5,diffusion:.43},
 dawn:  {x:.072,y:.125,power:11.3,air:1.32,glint:11.5,diffusion:1.08},
 mist:  {x:.088,y:.155,power:11.7,air:1.86,glint:13.8,diffusion:1.33}
}
const mode=new URLSearchParams(location.search).get('light')
export const morning=Object.hasOwn(studies,mode)?studies[mode]:studies.dawn
export const sunDir=new T.Vector3(morning.x,morning.y,1).normalize()

// Add a broken line of reflected sunlight on the lake itself. Its horizontal
// spread comes from the water roughness. Occluding trees and rails hide it
// through normal depth testing, including when the runner turns to the side.
export function morningWater(lake,daylight){
 lake.material.onBeforeCompile=sh=>{
  sh.uniforms.daylight=daylight
  sh.uniforms.spark={value:morning.glint}
  sh.fragmentShader='uniform float daylight,spark;\n'+sh.fragmentShader
   .replace('reflectionSample + specularLight','reflectionSample + specularLight*.24*daylight')
   .replace('#include <fog_fragment>',`
    #include <fog_fragment>
    vec3 incident=-eyeDirection;
    float azimuth=dot(normalize(incident.xz),normalize(sunDirection.xz));
    float slope=abs(incident.y+sunDirection.y);
    float shimmer=clamp(.7+2.4*surfaceNormal.x+2.06*surfaceNormal.z,.055,1.93);
    float lane=pow(max(azimuth,0.),338.)*exp(-slope*slope*26.);
    float distant=smoothstep(5.,22.,distance);
    vec3 reflection=vec3(1.,.75,.45)*spark*lane*shimmer*distant;
    // Break the reflected sun where a trunk or its shadow crosses
    // the light path. A clear reflection stays bright between trees.
    float opening=smoothstep(.12,.9,dot(reflectionSample,vec3(.2126,.7152,.0722)));
    gl_FragColor.rgb+=daylight*reflection*(.09+.91*opening)*(.16+.84*getShadowMask());
   `)
 }
}
