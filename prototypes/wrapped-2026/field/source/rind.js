import {surface,tex} from './land.js'
import {daylight} from './soil.js'

// The pale sheets split along the fibres. Use the separate scans for the
// exposed wood, the relief of the outer skin and the breaks across the grain.
export function rind(paleness){
 const mat=surface('bark_willow_02',0xffffff,1.53)
 // Request shader-only images before the one-shot first render.
 const maps={
   gum:{value:tex('bark_bluegum')},cracks:{value:tex('eucalyptus_bark')},
   pale:{value:paleness},morning:daylight
  }
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,maps)
  shader.vertexShader='varying vec3 bole; varying float ash; uniform float pale;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   bole=position;ash=pale;
   #ifdef USE_INSTANCING
    ash+=.47*sin(dot(instanceMatrix[3].xz,vec2(1.87,2.43)));
    bole=(instanceMatrix*vec4(position,1.)).xyz;
   #endif
  `)
  shader.fragmentShader=`
   varying vec3 bole; varying float ash;
   uniform sampler2D gum,cracks;
   uniform float morning;
  `+shader.fragmentShader.replace('#include <map_fragment>',`
   vec2 st=vMapUv;
   vec3 fibres=texture2D(map,st).rgb;
   vec3 inner=texture2D(gum,st*vec2(.83,.49)+.055*bole.xz).rgb;
   float seam=texture2D(cracks,st*vec2(1.72,1.16)+inner.r*.34).g;
   float ridges=texture2D(map,st*vec2(.53,.29)+.08*bole.xz+.39).g;
   float dry=smoothstep(-.25,1.65,bole.y);
   float band=inner.g*1.54+fibres.g*.225+ridges*.34+seam;
   float threshold=.345-.075*ash-.022*dry+.018*sin(dot(bole,vec3(.7,2.63,1.6)));
   float exposure=clamp(.22+ash*.73,0.,1.);
   float sheet=smoothstep(threshold,threshold+.052,band);
   float lip=smoothstep(threshold+.01,threshold+.023,band)*(1.-smoothstep(threshold+.023,threshold+.034,band));
   vec3 heart=mix(vec3(inner.g),inner,.51)*vec3(1.02,.86,.76);
   vec3 paper=mix(vec3(fibres.g),fibres,.26)*mix(vec3(.87,.78,.73),vec3(1.15,1.08,1.),exposure);
   vec3 bark=mix(heart,paper,sheet)+vec3(.07,.054,.028)*lip;
   bark=mix(bark,vec3(fibres.g)*vec3(.96,.84,.72),.12+.16*exposure);
   bark*=mix(.56,1.,dry)*clamp(.38+3.14*ridges,.55,1.43);
   diffuseColor.rgb*=bark;
  `).replace('#include <opaque_fragment>',`
   // The high, weathered half of the leaning trunk faces an opening.
   float rake=smoothstep(1.7,4.42,bole.y)*(1.-smoothstep(4.42,7.,bole.y));
   float gap=(1.-smoothstep(1.5,5.,abs(bole.z+6.)))*(1.-smoothstep(2.,3.9,abs(bole.x)));
   float edge=dot(normal,normalize(mat3(viewMatrix)*vec3(1.,.13,.29)));
   outgoingLight+=diffuseColor.rgb*vec3(.62,.65,.76)*rake*gap*morning*(.35+max(edge,0.));
   float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
   outgoingLight+=diffuseColor.rgb*rim*morning*vec3(.58,.43,.25)*sheet;
   float farSide=smoothstep(4.,13.,bole.z)*(1.-smoothstep(24.,36.,bole.z));
   float keySide=smoothstep(1.,6.,-bole.x)*smoothstep(-6.,5.,bole.z)*(1.-smoothstep(15.,34.,bole.z));
   float gold=morning*rim*smoothstep(.22,1.7,bole.y)*(farSide+keySide*2.9);
   outgoingLight+=vec3(.91,.46,.16)*gold*(.07+.6*diffuseColor.rgb);
   // Bounce from the sunlit sedges under the east-facing branches.
   float grass=keySide*(1.-smoothstep(1.4,5.,bole.y));
   outgoingLight+=diffuseColor.rgb*vec3(.46,.25,.09)*morning*grass;
   #include <opaque_fragment>
  `)
 }
 return mat
}
