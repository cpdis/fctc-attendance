import * as T from './three.module.js'
import {tex,world} from './land.js'

// One opaque material per spatial batch. Texture space is measured in metres
// except for glazing, where the full pane occupies the unit square.
export const SOLID=0,BRICK=1,RENDER=2,TILES=3,METAL=4,GLASS=5,SHUTTER=6,RAIL=7,SCREEN=8
export const finish=(kind,hex,gain=1)=>[kind,...new T.Color(hex).multiplyScalar(gain).toArray()]
export function cladding(){
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 const maps={brickwork:{value:tex('brick_wall_09')},stucco:{value:tex('grey_plaster_02')},
  interlock:{value:tex('clay_roof_tiles_02')},garden:{value:tex('leafy_grass')},reflection:{value:tex('dawn')}}
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,maps)
  shader.vertexShader='attribute float kind; varying vec3 materialUV,vSite;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   materialUV=vec3(uv,kind);vSite=position;
  `)
  shader.fragmentShader=`
  varying vec3 materialUV,vSite;
  uniform sampler2D brickwork,stucco,interlock,garden,reflection;
  float randomPane(float v){return fract(sin(v*127.1)*313.7);}
  float rib(float q,float thickness){
   float aa=clamp(fwidth(q)*.55,.008,.44);
   return 1.-smoothstep(thickness-aa,thickness+aa,abs(fract(q)-.5));
  }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=materialUV.xy;
   float k=materialUV.z;
   vec3 glassLight=vec3(0.);
   if(k>.5&&k<1.5){
    vec3 b=texture2D(brickwork,p/2.75).rgb;
    diffuseColor.rgb*=mix(vec3(1.),b*vec3(2.76,3.7,4.82),.96);
    diffuseColor.rgb*=.69+.31*smoothstep(0.,.59,p.y);
   }else if(k>1.5&&k<2.5){
    diffuseColor.rgb*=.52+1.39*texture2D(stucco,p*.38).ggg;
    diffuseColor.rgb*=.71+.29*smoothstep(0.,.47,p.y);
   }else if(k>2.5&&k<3.5){
    diffuseColor.rgb*=texture2D(interlock,p/4.46).rgb*vec3(1.86,2.01,2.45);
   }else if(k>3.5&&k<4.5){
    diffuseColor.rgb*=.89+.13*cos(p.x*82.)*(1.-smoothstep(.023,.12,fwidth(p.x)))-.23*rib(p.x*1.39,.045);
   }else if(k>4.5&&k<5.5){
    // Reflect the same dawn panorama used above the lake. Each opening
    // gets its own recessed backing, curtains or partially closed blinds.
    vec3 ray=normalize(vSite-cameraPosition);
    vec3 face=normalize(cross(dFdx(vSite),dFdy(vSite)));
    vec3 direction=reflect(ray,face);
    vec2 lookup=vec2(.5+atan(direction.z,direction.x)/6.283185,.515+asin(clamp(direction.y,-1.,1.))*.235);
    vec3 environment=texture2D(reflection,lookup).rgb;
    float seed=vColor.r;
    float fresnel=pow(max(0.,1.-abs(dot(face,ray))),3.);
    float tree=texture2D(garden,vec2(lookup.x*17.,lookup.y*4.3)).g;
    float mask=smoothstep(.493,.545,lookup.y+.037*tree);
    vec3 trees=mix(vec3(.012,.023,.021),vec3(.068,.093,.068),tree);
    vec3 sheen=mix(trees,environment*vec3(.56,.77,.95)+vec3(.04,.073,.092),mask);
    vec3 inside=mix(vec3(.012,.021,.022),vec3(.112,.082,.061),step(.91,seed));
    float blind=step(.40,seed)*step(1.-p.y,.1+.78*randomPane(seed));
    float folds=.73+.17*cos(p.x*62.)+.1*cos(p.x*89.);
    inside=mix(inside,vec3(.18,.152,.11)*(.84+.16*rib(p.y*35.,.19)),blind);
    if(seed<.4&&(p.x<.14||p.x>.88))inside=vec3(.12,.113,.097)*folds;
    float paneShadow=.42+.58*smoothstep(.0,.23,1.-p.y);
    glassLight=(inside+sheen*(.34+.77*fresnel))*paneShadow;
    float mullions=max(rib(p.x*(vColor.g>.5?3.:1.),.012),rib((p.y-.8)*.5+.5,.006));
    glassLight=mix(glassLight,vec3(.25,.244,.204)*vColor.b,mullions);
   }else if(k>5.5&&k<6.5){
    diffuseColor.rgb*=1.-.39*rib(p.y*8.,.11)-.32*rib(p.y*2.,.029);
   }else if(k>6.5&&k<8.5){
    float q=k<7.5?p.x*8.25:p.y*10.;
    if(fract(q)>.23&&fwidth(q)<.75)discard;
    if(fwidth(q)>=.75)diffuseColor.rgb*=.56;
   }
  `).replace('#include <opaque_fragment>',`
   if(materialUV.z>4.5&&materialUV.z<5.5)outgoingLight=glassLight;
   #include <opaque_fragment>
  `)
 }
 return mat
}

// Positions use the shared x/y/z origin, so one draw can contain a block
// of homes. Every quad has its own normal at the masonry and trim breaks.
export class Block{
 constructor(){
  this.pos=[];this.colors=[];this.pattern=[];this.uv=[];this.index=[]
 }
 vertex(p,f,u,v,tone=1){
  this.pos.push(p[0],p[1],p[2]);this.colors.push(f[1]*tone,f[2]*tone,f[3]*tone)
  this.pattern.push(f[0]);this.uv.push(u,v)
 }
 quad(a,b,c,d,f,w=1,h=1,u=0,v=0,top=1,base=1){
  const n=this.pos.length/3
  this.vertex(a,f,u,v,base);this.vertex(b,f,u+w,v,base)
  this.vertex(c,f,u+w,v+h,top);this.vertex(d,f,u,v+h,top)
  this.index.push(n,n+1,n+2,n,n+2,n+3)
 }
 mount(mat){
  if(!this.index.length)return
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
  // The material selector is an integer. Keep both it and RGB compact
  // for Safari, where the same buffers also live in graphics memory.
  g.setAttribute('color',new T.BufferAttribute(Uint8Array.from(this.colors,v=>Math.round(Math.min(1,v)*255)),3,true))
  g.setAttribute('kind',new T.Uint8BufferAttribute(this.pattern,1))
  g.setIndex(this.index);g.computeVertexNormals()
  const m=new T.Mesh(g,mat);m.name='Built edge'
  m.castShadow=m.receiveShadow=true;world.add(m)
 }
}

// Local horizontal axis follows the wall. Positive depth points outwards.
export function facade(batch,[x,z],[u,v],base,sign){
 const length=Math.hypot(u-x,v-z),dx=(u-x)/length,dz=(v-z)/length
 const at=(l,h,d=0)=>[x+l*dx+d*dz*sign,base+h,z+l*dz-d*dx*sign]
 function plane(a,b,y,t,d,paint,upper=1,lower=1){
  const glass=paint[0]===GLASS
  batch.quad(at(a,y,d),at(b,y,d),at(b,t,d),at(a,t,d),paint,glass?1:b-a,glass?1:t-y,glass?0:a,glass?0:y,upper,lower)
 }
 function box(a,b,y,t,inset,reach,paint){
  const p=at(a,y,reach),q=at(b,y,reach),r=at(b,t,reach),s=at(a,t,reach)
  const e=at(a,y,inset),f=at(b,y,inset),g=at(b,t,inset),h=at(a,t,inset)
  batch.quad(p,q,r,s,paint,b-a,t-y,a,y)
  batch.quad(e,p,s,h,paint,reach-inset,t-y,0,y)
  batch.quad(q,f,g,r,paint,reach-inset,t-y,0,y)
  batch.quad(s,r,g,h,paint,b-a,reach-inset)
  batch.quad(e,f,q,p,paint,b-a,reach-inset,0,0,.36,.36)
 }
 return {length,at,plane,box,quad:batch.quad.bind(batch),dx,dz}
}
