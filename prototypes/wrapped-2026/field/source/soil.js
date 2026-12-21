import {gardens} from './grounds.js'
import {street} from './streets.js'
// One world-space layer of bark chips crosses the edge of the path. Keeping
// these coordinates independent of path normals prevents a visible seam on bends.
import {shade} from './shade.js'
import * as T from './three.module.js'
export const daylight={value:1}
const groundCode=`
 uniform sampler2D chips, chipsN, grass, gritMap, ambient, road, gardens;
 uniform float sunlight;
 varying vec3 site;
 float band(float a,float b,float n){return 1.-smoothstep(a,b,n);}
 float field(vec2 p){
  vec2 f=fract(p),h=f*f*(3.-2.*f);
  vec4 n=dot(floor(p),vec2(17.,59.))+vec4(0.,17.,59.,76.);
  vec4 w=fract(sin(n*0.0143+mod(n,17.91)*32.)*2136.814);
  return mix(mix(w.x,w.y,h.x),mix(w.z,w.w,h.x),h.y);
 }
`
export function soil(tex,trail){
 const mat=new T.MeshStandardMaterial({map:tex('ground_grey'),normalMap:tex('ground_grey_n',true),
  roughness:1.,vertexColors:true,side:trail?T.DoubleSide:T.FrontSide})
 mat.customProgramCacheKey=()=>trail?'footpath':'forest'
 // Request shader-only images before the one-shot first render.
 const maps={gardens:{value:gardens},road:{value:street},ambient:{value:shade},chips:{value:tex('wood_chips')},chipsN:{value:tex('wood_chips_n',true)},
    grass:{value:tex('leafy_grass')},gritMap:{value:tex('grass_path_3')},sunlight:daylight}
 mat.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,maps)
  sh.vertexShader='varying vec3 site;\n'+sh.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   site=position;
  `)
  sh.fragmentShader=groundCode+sh.fragmentShader.replace('#include <map_fragment>','').replace('#include <color_fragment>',`
    vec2 p=site.xz;
    vec2 tile=p*.641;
    float mottling=field(p*.93);
    float tint=field(p*.39);
    vec3 mulch=texture2D(chips,tile).rgb;
    vec3 bark=mix(mulch,vec3(dot(mulch,vec3(.24,.67,.09))),.65)*vec3(2.42,2.22,2.22);
    float textureMean=texture2D(chips,p*.195+vec2(.5,.23)).g;
    bark*=.65+2.15*textureMean+.59*mottling;
    float east=band(3.,10.,abs(p.y+10.));
    float under=band(2.,8.,abs(p.x))*east;
    float bank=band(1.8,3.4,abs(p.y+8.9));
    float patchiness=field(p*.45)*.6+field(p*1.44)*.31+.09*mottling;
    float cover=smoothstep(.31,.78,patchiness+textureMean*.52);
    cover*=1.-under*bank;
    vec3 moss=texture2D(grass,p*.46).rgb*vec3(.23,.51,.155);
    vec3 duff=mix(bark,moss,cover*.9);
    duff*=1.-.59*band(-.85,-.24,site.y);
    vec3 curl=texture2D(chipsN,tile).xyz*2.-1.;
    float left=smoothstep(-.1,1.,p.x);
    duff*=mix(vec3(1.),mix(vec3(1.33,1.14,1.04),vec3(1.52,1.66,1.86),left),under);
    // Low light across the patch beyond the right rail.
    float spot=exp(-2.4*pow(abs(p.y+8.07-.064*p.x),2.))*smoothstep(1.46,2.3,-p.x);
    duff*=1.+sunlight*spot*vec3(6.6,4.38,2.02)*(.58+curl.y);
    float ao=texture2D(ambient,(p+vec2(120.,104.))*(6./2048.)).r;
    duff*=ao;
    vec3 grain=curl;
    diffuseColor.rgb=duff;
    ${trail?`
    // Two worn channels diverge at the bollard. The left lane is wider.
    float s=vColor.g;
    float x=vColor.r;
    float approach=band(3.,9.,abs(s+1.));
    float pocket=length(vec2(x-.016,s+1.48));
    float width=mix(1.35+.118*sin(s*.73)+.058*sin(1.89*s),.939-.108*sign(x),approach);
    float edge=abs(x)-width;
    float ridge=band(.04,.20,abs(x-.017+.01*cos(s*3.)))*band(.61,1.65,abs(s+1.5));
    float dust=field(p*4.5)*.078+field(p*14.)*.045+textureMean*.38;
    float erosion=.195*(mottling-.5)+.115*(field(p*3.1)-.5)+dust-.09+(mulch.r-.115)*.46;
    float litter=smoothstep(-.20,.21,edge+erosion);
    litter=max(litter,approach*ridge*.84);
    litter=max(litter,approach*band(.015,.14,-s)*(.3+textureMean*2.));
    float wear=band(-.49,.15,edge+erosion*.76)*(1.-ridge);
    vec2 gravel=mat2(.46,.89,-.89,.46)*p*.52;
    vec3 base=texture2D(map,gravel).rgb;
    vec3 grit=texture2D(map,p*1.27).rgb;
    vec3 sand=mix(base,grit,.38);
    vec3 flecks=texture2D(gritMap,p*.63).rgb;
    sand*=clamp(.69+flecks.g*2.5,.60,1.5);
    sand*=.84+.22*mottling+.28*(field(p*11.52)-.5);
    grain=texture2D(normalMap,gravel).rgb*2.-1.;
    grain.xy=mat2(.46,-.89,.89,.46)*grain.xy;
    grain.xy+=.58*(texture2D(normalMap,p*1.27).xy*2.-1.);
    grain.xy*=.89;
    grain=normalize(mix(grain,curl,litter));
    // Scale irregularity from coarse clearing to fine gravel independently.
    float dryBits=texture2D(gritMap,vec2(p.y*.31,p.x*.34)).r;
    sand*=.87+clamp(dryBits*1.11,.01,.57);
    vec3 dirt=sand*mix(vec3(1.58,1.24,.94),vec3(3.12,2.78,2.57),approach);
    dirt*=mix(.54+.17*mottling,1.025,wear)*(.79+.32*tint+.2*(mottling-.36));
    dirt*=1.-.31*ridge;
    dirt*=mix(1.,.74+.64*field(p*.72),1.-approach);
    // Road data identifies sealed segments. Mix the two materials across
    // uncertain junctions and cut a clean edge against the shorter grass.
    float hard=vColor.b;
    vec3 pathTar=vec3(.126,.117,.111)*(.8+.27*mottling+.22*field(p*23.));
    pathTar*=.96+.34*smoothstep(1.21,1.27,abs(x));
    float seam=smoothstep(1.286,1.336,abs(x)+.027*mottling);
    vec3 turf=texture2D(grass,p*.38).rgb*vec3(.48,.81,.29);
    float adjacent=texture2D(road,(p+vec2(300.5,1500.5))/vec2(2520.,3000.)).r;
    vec3 pavedTrail=mix(pathTar,mix(turf,pathTar,smoothstep(.12,.45,adjacent)),seam);
    diffuseColor.rgb=mix(mix(dirt,duff,litter),pavedTrail,hard);
    grain.xy*=1.-hard*.77;
    // This narrow patch of raking light follows the ground. Small clods
    // interrupt its edge. It fades to zero in the rain preset.
    float beam=band(.138,.347,abs(x-.302-.104*(-s-1.5))+.043*(field(p*14.)-.5));
    float glint=clamp(.42+grain.y*3.02+grain.x*.65+flecks.g*1.37,0.,1.15);
    float lit=beam*band(.87,1.82,abs(s+1.19))*sunlight*.87;
    diffuseColor.rgb+=lit*vec3(1.31,.763,.14)*glint*(1.-.62*litter);
    diffuseColor.rgb*=1.-band(.04,.168,pocket)*.91;
    diffuseColor.rgb*=1.-.29*beam*(1.-glint);
    diffuseColor.rgb*=1.-band(.005,.12,abs(s))*approach*.51;
    diffuseColor.rgb*=1.-(1.-ao)*(1.-litter)*.7;
    `:`diffuseColor.rgb*=.58+.60*vColor.g;
    vec2 network=texture2D(road,(p+vec2(300.5,1500.5))/vec2(2520.,3000.)).rg;
    float roadway=network.r;
    float outer=smoothstep(200.,320.,length(p));
    vec3 grassTint=mix(vec3(1.26,1.03,.86),vec3(.79,1.06,.83),vColor.r);
    diffuseColor.rgb*=mix(vec3(1.),grassTint,outer);
    vec3 verge=texture2D(grass,p*.38).rgb*vec3(.48,.81,.29);
    diffuseColor.rgb=mix(diffuseColor.rgb,verge*(.79+.37*tint),max(0.,vColor.b));
    diffuseColor.rgb=mix(diffuseColor.rgb,mulch*vec3(1.04,.82,.57),smoothstep(.03,.66,-vColor.b));
    vec2 yard=texture2D(gardens,(p+vec2(401.,1537.))/3072.).rg;
    float paving=smoothstep(.19,.66,yard.g);
    vec3 slab=texture2D(map,p*.31).rgb*vec3(1.4,1.23,1.07);
    diffuseColor.rgb=mix(diffuseColor.rgb,slab,paving);
    vec3 tar=vec3(.086,.085,.081)*(.77+.36*textureMean+.28*field(p*10.));
    float edgeAA=clamp(fwidth(roadway)*.58,.024,.159);
    float trail=network.y;
    float sandway=smoothstep(.184,.258,trail)*(1.-smoothstep(.452,.47,trail));
    float concrete=smoothstep(.693,.826,trail);
    diffuseColor.rgb=mix(diffuseColor.rgb,slab*vec3(1.96,1.54,1.16),sandway);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.38,.34,.294)*(.84+.27*textureMean+.14*field(p*11.)),concrete);
    diffuseColor.rgb=mix(diffuseColor.rgb,tar,smoothstep(.5-edgeAA,.5+edgeAA,roadway));
    grain.xy*=1.-.71*concrete;
    float quarry=length((p-vec2(141.,-102.))/vec2(17.,20.));
    float soilFace=(1.-smoothstep(.87,1.31,quarry))*smoothstep(.07,.71,site.y);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.37,.198,.092)*(.73+.63*textureMean+.35*field(p*3.)),soilFace);
    diffuseColor.rgb*=1.-.82*smoothstep(.04,.93,yard.r);
    grain.xy*=1.-.86*max(paving,roadway);`}
  `).replace('#include <normal_fragment_maps>',`
    normal=normalize(tbn*grain);
  `).replace('#include <opaque_fragment>',`
    ${trail?`
    // The low tree on the left shades the dry path before the deck.
    // Weaken direct light there without darkening the overcast sky fill.
    float openBank=smoothstep(-.06,.78,vColor.r);
    float entranceLight=band(.0,4.,abs(vColor.g+1.16));
    vec3 beamLight=reflectedLight.directDiffuse+reflectedLight.directSpecular;
    outgoingLight+=entranceLight*sunlight*(1.-openBank)*reflectedLight.indirectDiffuse*vec3(.19,.26,.25);
    outgoingLight-=beamLight*entranceLight*sunlight*mix(.69,.43,openBank);
    `:''}
    #include <opaque_fragment>
  `)
 }
 return mat
}
