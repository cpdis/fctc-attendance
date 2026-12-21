import * as T from './three.module.js'
import {sunDir,morning} from './daybreak.js'

// Integrate morning light along each visible ray, up to the nearest surface.
// Reuse the trees' depth in the sun's shadow map. The view is still an actual
// 3D camera when the runner turns away from the light, or walks under a limb.
export function haze(renderer,camera,sun,grey,mobile){
 // Preserve the bright lake and sunlit leaf edges until the final exposure.
 // The smaller mip levels serve as a soft, angular lens filter.
 const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
 const buffer=new T.WebGLRenderTarget(1,1,{
  samples:mobile?0:4,depthTexture:new T.DepthTexture(1,1),
  type:hdr?T.HalfFloatType:T.UnsignedByteType,
  colorSpace:hdr?T.LinearSRGBColorSpace:T.SRGBColorSpace,
  minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true
 })
 const post=new T.Scene(),screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const uniforms={
  atmosphere:{value:morning.air},diffusion:{value:morning.diffusion},
  frame:{value:buffer.texture},depth:{value:buffer.depthTexture},shadows:{value:null},
  back:{value:camera.projectionMatrixInverse},eye:{value:camera.matrixWorld},
  fromSun:{value:sun.shadow.matrix},light:{value:sunDir},overcast:grey
 }
 const material=new T.ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,
  vertexShader:`varying vec2 coords;
  void main(){coords=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
   uniform sampler2D frame, depth;
   uniform highp sampler2DShadow shadows;
   uniform mat4 back,eye,fromSun;
   uniform vec3 light;
   uniform float overcast,atmosphere,diffusion;
   varying vec2 coords;
   // Reconstruct view space from depth. Short opposite pairs of taps
   // distinguish a crevice or a stem touching soil from a smooth slope.
   vec3 between(vec2 uv){
     vec4 p=back*vec4(uv*2.-1.,texture2D(depth,uv).r*2.-1.,1.);
     return p.xyz/p.w;
   }
   float contact(vec3 p,vec2 pixel){
    float occlusion=0.;
    const int rays=${mobile?4:7};
    float dist=-p.z;
    float span=clamp(.082/(dist*pixel.y),5.,34.);
    for(int i=0;i<rays;i++){
     float t=(.53+float(i))/float(rays);
     float a=2.4*float(i);
     vec2 dp=vec2(sin(a),cos(a))*pixel*(1.65+t*t*span);
     vec3 da=between(coords+dp)-p;
     vec3 db=between(coords-dp)-p;
     float len=length(da)+length(db);
     float crease=1.+dot(normalize(da),normalize(db));
     float close=1.-smoothstep(.07,.69,len);
     occlusion+=close*max(0.,crease-.06)*smoothstep(.0,.44,(da.z+db.z)/max(len,.00001));
    }
    return 1.-min(.65,1.03*occlusion/float(rays));
   }
   void main(){
    vec3 color=texture2D(frame,coords).rgb;
    vec4 local=back*vec4(coords*2.-1.,texture2D(depth,coords).x*2.-1.,1.);
    vec3 ray=mat3(eye)*local.xyz;
    float reach=min(39.,length(ray)/local.w);
    vec3 dir=normalize(ray);
    vec3 origin=(fromSun*eye[3]).xyz;
    vec3 beam=mat3(fromSun)*dir;
    vec2 pixel=1./vec2(textureSize(frame,0));
    if(reach<16.)color*=mix(contact(local.xyz/local.w,pixel),1.,smoothstep(10.,16.,reach));
    // Integrate only the part of the visible line of sight reached by
    // sunlight. The tree's depth gates the scattering behind each trunk.
    float air=0.;
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
    float dotSun=clamp(dot(dir,light),0.,1.);
    float forwardLight=pow(dotSun,14.);
    float veil=1.-overcast;
    if(veil>.01&&dotSun>.57){
     const int steps=${mobile?13:26};
     float stepLength=reach/float(steps);
     for(int i=0;i<steps;i++){
      float d=(float(i)+.12+.76*jitter)*stepLength;
      vec3 sampleAt=origin+beam*d;
      float height=eye[3].y+d*dir.y;
      float mist=1.-smoothstep(1.74,8.2,height);
      float visible=texture(shadows,sampleAt);
      air+=visible*(.36+mist*.64)*exp(-d*.019);
     }
     air*=stepLength;
    }
    vec3 warm=vec3(1.,.613,.28);
    float phase=.00059*forwardLight+.0051*pow(dotSun,26.)+.0105*pow(dotSun,214.);
    // Clear air above the lake, stronger shafts where cool air sits
    // between the landing and the near trees.
    float trees=1.-smoothstep(.27,.95,dot(color,vec3(.3,.58,.12)));
    float path=1.-smoothstep(.065,.29,-dir.y);
    color+=warm*air*phase*veil*atmosphere*(.24+.8*trees)*(.36+.73*path);
    // A broader scattering lobe lights the banks obliquely. The sun
    // still has to reach the air between each tree and the observer.
    float oblique=pow(dotSun,5.)*(1.-forwardLight);
    color+=vec3(1.,.51,.16)*oblique*air*.0065*veil*atmosphere*trees*path;
    float corner=dot(coords-.5,coords-.5);
    vec2 tap=pixel*.84;
    vec3 soft=(texture2D(frame,coords+tap).rgb+texture2D(frame,coords-tap).rgb
      +texture2D(frame,coords+vec2(tap.x,-tap.y)).rgb+texture2D(frame,coords-vec2(tap.x,-tap.y)).rgb)*.25;
    color+=clamp(soft-texture2D(frame,coords).rgb,vec3(-.18),vec3(.19))*.31;

    // Optical diffusion comes from actual scene luminance. No bloom in
    // front of a closed canopy when a branch fully covers the gap.
    float radius=clamp(log2(1./(pixel.y*960.))-.23,-1.,1.);
    vec3 bleed=vec3(0.);
    float glint=0.;
    for(int i=0;i<4;i++){
     vec3 level=textureLod(frame,coords,1.8+float(i)*1.39+radius).rgb;
     float lum=dot(level,vec3(.27,.64,.09));
     bleed+=min(level,vec3(2.))*smoothstep(.17,.95,lum);
     glint+=max(lum-.57,0.)*(.31+.47*float(i));
    }
    color+=bleed*diffusion*(.006+veil*.032*forwardLight)*vec3(1.,.7,.37);
    // A glint spreads over both sides of a thin silhouette. Its source
    // is visible HDR radiance and its falloff follows the lens angle.
    float low=1.-smoothstep(.01,.089,abs(dir.y+.015));
    float transmission=veil*diffusion*forwardLight*smoothstep(3.,15.,reach);
    color+=vec3(1.,.67,.35)*min(glint,4.)*transmission*(.015+.165*low);
    // A wet, warm veil when looking into the low light under the canopy.
    float backlit=pow(dotSun,21.)*min(1.,reach*.052)*veil;
    color*=1.-backlit*vec3(0.,.046,.083);
    // Preserve cool fill on the underside of the crown.
    color*=mix(vec3(1.),vec3(.89,.996,1.12),smoothstep(.16,.6,dir.y)*veil);
    color=pow(max(color,vec3(.0002)),vec3(1.25,1.24,1.22))*(1.54-.48*corner);
    color+=vec3(.008,.013,.022)*(1.-smoothstep(.04,.48,color.g))*.24;
    float fleck=fract(sin(dot(gl_FragCoord.xy,vec2(12.982,44.297)))*23231.);
    color*=.963+.074*fleck;
    // A soft roll-off keeps the bark and bright gravel readable.
    color=min(color,vec3(.55))+.45*(1.-exp(-max(color-.55,vec3(0.))/.45));
    color=mix(vec3(dot(color,vec3(.2126,.7152,.0722))),color,1.10);
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
   }
  `
 })
 post.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
 const size=new T.Vector2()
 return world=>{
  renderer.getDrawingBufferSize(size)
  if(buffer.width!==size.x||buffer.height!==size.y){
   buffer.setSize(size.x,size.y)
   uniforms.depth.value=buffer.depthTexture
  }
  renderer.setRenderTarget(buffer)
  renderer.render(world,camera)
  renderer.setRenderTarget(null)
  if(!sun.shadow.map?.depthTexture)return
  uniforms.shadows.value=sun.shadow.map.depthTexture
  renderer.render(post,screen)
 }
}
