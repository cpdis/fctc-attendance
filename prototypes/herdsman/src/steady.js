// Keeps fine detail still. Needles and twigs are thinner than a pixel, so a single picture catches some and misses others, and a run
// of such pictures sizzles. Each frame is therefore taken a fraction of a pixel off the last and laid over what earlier frames saw
// at the same spot in the world, found again from its depth. Anything that no longer fits what is there now is let go.
import * as THREE from 'three'

const SPOTS = Array.from({length: 8}, (_, i) => [2, 3].map(b => { let f = 1, r = 0, n = i + 1; while (n) { f /= b; r += f * (n % b); n = Math.floor(n / b) } return r - .5 }))
/** For each of them, how much the nine dots round a dot count toward its middle. */
const NEAR = SPOTS.map(([x, y]) => { const w = Array.from({length: 9}, (_, k) => Math.exp(-2.2 * ((k % 3 - 1 - x) ** 2 + (Math.floor(k / 3) - 1 - y) ** 2))), all = w.reduce((a, b) => a + b); return new Float32Array(w.map(v => v / all)) })
const VERTEX = 'precision highp float;in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}'
const GATHER = /* glsl */`precision highp float;uniform sampler2D now,deep,past;uniform mat4 back;uniform vec2 size,old,full;uniform float fresh,near[9];out vec4 o;
vec3 yc(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
vec3 rgb(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
// Five looks that stand in for a sixteen-point filter, so that what is remembered stays sharp.
vec3 recall(vec2 uv){
  vec2 p=uv*old,c=floor(p-.5)+.5,f=p-c,f2=f*f,f3=f2*f,w0=f2-.5*(f3+f),w1=1.5*f3-2.5*f2+1.,w3=.5*(f3-f2),w2=1.-w0-w1-w3,w=w1+w2,most=(old-.5)/full,m=min((c+w2/w)/full,most),a=(c-1.)/full,b=min((c+2.)/full,most);
  vec4 s=vec4(texture(past,vec2(m.x,a.y)).rgb,1.)*w.x*w0.y+vec4(texture(past,vec2(a.x,m.y)).rgb,1.)*w0.x*w.y+vec4(texture(past,m).rgb,1.)*w.x*w.y+vec4(texture(past,vec2(b.x,m.y)).rgb,1.)*w3.x*w.y+vec4(texture(past,vec2(m.x,b.y)).rgb,1.)*w.x*w3.y;
  return max(s.rgb/s.a,0.);
}
void main(){
  ivec2 q=ivec2(gl_FragCoord.xy),top=ivec2(size)-1;if(fresh>.5){o=vec4(texelFetch(now,q,0).rgb,1.);return;}
  vec3 sum=vec3(0.),sq=vec3(0.),mid=vec3(0.);float d=1.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ivec2 k=clamp(q+ivec2(i,j),ivec2(0),top);vec3 a=yc(texelFetch(now,k,0).rgb);sum+=a;sq+=a*a;mid+=a*near[j*3+i+4];if((i==0)==(j==0))d=min(d,texelFetch(deep,k,0).r);}
  vec2 uv=gl_FragCoord.xy/size;vec4 w=back*vec4(uv*2.-1.,d*2.-1.,1.);vec2 was=w.xy/w.w*.5+.5;
  if(w.w<=0.||was!=clamp(was,0.,1.)){o=vec4(rgb(mid),1.);return;}
  vec3 mean=sum/9.,dev=sqrt(max(sq/9.-mean*mean,0.))*1.25+.004,h=yc(recall(was)),r=h-mean;vec3 u=abs(r)/dev;float far=max(u.x,max(u.y,u.z));if(far>1.)h=mean+r/far;
  o=vec4(rgb(mix(h,mid,mix(.09,.2,clamp(far-1.,0.,1.)))),1.);
}`
// The picture may be smaller than the screen: it lies in one corner of what was set aside for it, and is laid over the whole screen here.
const SHOW = /* glsl */`precision highp float;uniform sampler2D past;uniform vec2 size,full,screen;out vec4 o;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec2 q=gl_FragCoord.xy*size/screen;
  vec3 c,n,s,e,w;
  if(size==screen){ivec2 i=ivec2(gl_FragCoord.xy),m=ivec2(size)-1;
    #define R(x,y) texelFetch(past,clamp(i+ivec2(x,y),ivec2(0),m),0).rgb
    c=R(0,0);n=R(0,1);s=R(0,-1);e=R(1,0);w=R(-1,0);
  }else{
    #define T(x,y) texture(past,clamp(q+vec2(x,y),vec2(.5),size-.5)/full).rgb
    c=T(0,0);n=T(0,1);s=T(0,-1);e=T(1,0);w=T(-1,0);
  }
  vec3 lo=min(c,min(min(n,s),min(e,w))),hi=max(c,max(max(n,s),max(e,w)));
  o=vec4(clamp(c+(c*4.-n-s-e-w)*.08,lo,hi)+(hash(gl_FragCoord.xy)-.5)*.004,1.);}`

export class Steady {
  constructor(renderer) {
    this.r = renderer; this.i = 0; this.fresh = true; this.on = true; this.was = new THREE.Matrix4(); this.vp = new THREE.Matrix4(); this.scene = new THREE.Scene(); this.cam = new THREE.Camera()
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.tri = new THREE.Mesh(g); this.tri.frustumCulled = false; this.scene.add(this.tri)
    const make = (fragmentShader, u) => new THREE.RawShaderMaterial({glslVersion: THREE.GLSL3, vertexShader: VERTEX, fragmentShader, uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, {value}])), depthTest: false, depthWrite: false})
    const size = this.size = new THREE.Vector2(1, 1), old = this.old = new THREE.Vector2(1, 1), full = this.full = new THREE.Vector2(1, 1); this.sharp = 1; this.gather = make(GATHER, {now: null, deep: null, past: null, back: new THREE.Matrix4(), size, old, full, near: NEAR[0], fresh: 1}); this.show = make(SHOW, {past: null, size, full, screen: full})
  }
  resize(w, h) {
    if (this.shot && this.full.x === w && this.full.y === h) return
    for (const t of [this.shot, ...this.kept ?? []]) t?.dispose(); this.shot?.depthTexture.dispose(); this.full.set(w, h); this.fresh = true
    this.shot = new THREE.WebGLRenderTarget(w, h, {samples: 4, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType)})
    this.kept = [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, {type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter})); for (const t of [this.shot, ...this.kept]) this.r.initRenderTarget(t); this.ease(this.sharp); this.old.copy(this.size)
  }
  /** Paints fewer dots, or more again, without making anything anew: the frames before are still used, for they are looked up by place. */
  ease(sharp) {
    this.sharp = sharp; const w = Math.max(2, Math.round(this.full.x * sharp)), h = Math.max(2, Math.round(this.full.y * sharp)); this.size.set(w, h); if (!this.shot) return
    for (const t of [this.shot, ...this.kept]) { t.width = w; t.height = h; t.viewport.set(0, 0, w, h); t.scissor.set(0, 0, w, h); t.scissorTest = true } // `width` is also how much of the four samples is put together
  }
  pass(material, target) { this.tri.material = material; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam) }
  /** Some old graphics drivers cannot hand over depth. If nothing arrived on screen, draw plainly from now on. */
  check() { const gl = this.r.getContext(), px = new Uint8Array(4), {x, y} = this.full; let lit = gl.getError() ? 0 : false; if (lit === false) for (let i = 1; i < 6; i++) for (let j = 1; j < 6; j++) { gl.readPixels(x * i / 6 | 0, y * j / 6 | 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); lit ||= px[0] + px[1] + px[2] > 6 } this.on = !!lit; return this.on }
  /** The colour along the top edge of the picture just painted, as three numbers from 0 to 255. It is asked for in one frame and fetched in a later one, so that nothing waits for it: null until then. */
  brow() {
    const gl = this.r.getContext(), {x, y} = this.full, n = x * 4
    if (this.asked) {
      if (gl.clientWaitSync(this.asked, 0, 0) === gl.TIMEOUT_EXPIRED) return null; gl.deleteSync(this.asked); this.asked = null
      const px = new Uint8Array(this.wide), sum = [0, 0, 0]; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.strip); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null)
      for (let i = 0; i < px.length; i++) if (i % 4 < 3) sum[i % 4] += px[i]; return sum.map(v => v * 4 / px.length)
    }
    this.strip ??= gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.strip); if (this.wide !== n) gl.bufferData(gl.PIXEL_PACK_BUFFER, this.wide = n, gl.STREAM_READ)
    gl.readPixels(0, y - 1, x, 1, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this.asked = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); return null
  }
  render(scene, camera) {
    if (!this.on) { this.r.setRenderTarget(null); this.r.render(scene, camera); return }
    const {r, size, gather, show} = this, [x, y] = SPOTS[this.i = (this.i + 1) % SPOTS.length], P = camera.projectionMatrix.elements, a = P[8], b = P[9], u = gather.uniforms
    this.vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); u.back.value.copy(this.vp).invert().premultiply(this.was); this.was.copy(this.vp)
    P[8] -= x * 2 / size.x; P[9] -= y * 2 / size.y; r.setRenderTarget(this.shot); r.clear(); r.render(scene, camera); P[8] = a; P[9] = b
    const [to, from] = this.kept; u.now.value = this.shot.texture; u.deep.value = this.shot.depthTexture; u.past.value = from.texture; u.near.value = NEAR[this.i]; u.fresh.value = this.fresh ? 1 : 0; this.fresh = false
    this.pass(gather, to); this.old.copy(size); show.uniforms.past.value = to.texture; this.pass(show, null); this.kept.reverse()
  }
}
