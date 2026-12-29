// What a body takes from the ground it runs over: the dark under each shoe, and once the sun is up the long shadow of somebody running, legs, arms and all.
// Yours too. All of them are one stroke. What each needs is a row of a small table that is written anew for every picture.
import * as THREE from 'three'
import {material, sunAt} from './light.js'
import {SHADOWS, clamp, floor, smooth} from './world.js'
import {at as bone} from './people.js'

const RAD = Math.PI / 180, ax = -Math.sin(SHADOWS.az * RAD), az = Math.cos(SHADOWS.az * RAD), tan = Math.tan(SHADOWS.alt * RAD), TO_SUN = Math.sin(SHADOWS.alt * RAD) // the way the shadows of the trees lie, too
const MOST = 14, W = 22, STEPS = 9, LONG = 20, FAR = 46 // how many bodies, numbers for each, pieces along a shadow, and metres: the longest shadow, and from where on nobody can see one
const LIMBS = [['LeftUpLeg', 'LeftLeg', .078], ['RightUpLeg', 'RightLeg', .078], ['LeftLeg', 'LeftFoot', .052], ['RightLeg', 'RightFoot', .052], ['LeftFoot', 'LeftToe', .042], ['RightFoot', 'RightToe', .042], ['Hips', 'Spine2', .150], ['Neck', 'Head', .062],
  ['LeftArm', 'LeftForeArm', .046], ['RightArm', 'RightForeArm', .046], ['LeftForeArm', 'LeftHand', .036], ['RightForeArm', 'RightHand', .036]]
const COLOUR = {transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8}

export class Cast {
  constructor(scene) {
    const p = [], idx = []; for (let j = 0; j <= STEPS; j++) p.push(-1, 0, j / STEPS, 1, 0, j / STEPS); for (let j = 0; j < STEPS; j++) { const a = j * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3) }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.instanceCount = 0
    this.n = 0; this.table = new THREE.DataTexture(new Float32Array(W * MOST * 4), W, MOST, THREE.RGBAFormat, THREE.FloatType); this.table.needsUpdate = true
    this.mesh = new THREE.Mesh(g, material({...COLOUR, side: THREE.DoubleSide, lit: true, uniforms: {table: {value: this.table}},
      vertex: /* glsl */`uniform highp sampler2D table;out vec3 vP,vDim;out vec2 vQ;flat out int vRow;flat out float vSun;
        void main(){vRow=gl_InstanceID>>1;vSun=float(gl_InstanceID&1);vec4 at=texelFetch(table,ivec2(0,vRow),0),k=texelFetch(table,ivec2(3,vRow),0);if(vSun<.5&&at.w<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}vP=at.xyz;vQ=vec2(0.);vDim=vec3(1.);
          if(vSun<.5){vQ=vec2(position.x,position.z*2.-1.)*.8;vP+=vec3(vQ.x,.012,vQ.y);}
          else{vec2 away=-normalize(shSun.xz);float t=position.z,a=-.45+(k.z+.45)*t*sqrt(t);int i=int(position.z*${STEPS}.+.5);vec4 h=texelFetch(table,ivec2(${4 + LIMBS.length}+i/2,vRow),0);vec2 y=(i&1)==0?h.xy:h.zw;
            // The strip is only as wide as the body in it, with room for the soft edge.
            vec4 e=texelFetch(table,ivec2(${W - 1},vRow),0);vQ=vec2(mix(e.x,e.y,position.x*.5+.5),a);vP=vec3(at.x+away.x*a-away.y*vQ.x,mix(y.x,y.y,vQ.x/1.9+.5)+.014,at.z+away.y*a+away.x*vQ.x);
            // How much of the light there comes straight from the sun: that share is what a body can take away. The ground is rough, so a low sun finds more of it than a flat floor would show.
            vec3 n=normalize(vec3(sun.x*.10,1.,sun.z*.10)),v=normalize(cameraPosition-vP);float sv=skyShare(vP,n,1.,0.);vec3 c0=lightOn(n,v,sv,1.,0.,0.),c1=lightOn(n,v,sv,1.,1.,0.);vDim=(c1-c0)/max(c0,vec3(1e-4))*(1.-hazeAt(vP).a)*k.w;}
          gl_Position=k.z<=0.&&vSun>.5?vec4(2.,2.,2.,1.):projectionMatrix*(viewMatrix*vec4(vP,1.));}`,
      fragment: /* glsl */`uniform highp sampler2D table;in vec3 vP,vDim;in vec2 vQ;flat in int vRow;flat in float vSun;
        float seg(vec2 p,vec4 s){vec2 a=p-s.xy,b=s.zw-s.xy;return length(a-b*clamp(dot(a,b)/max(dot(b,b),1e-6),0.,1.));}
        void main(){
          if(vSun<.5){vec4 k=texelFetch(table,ivec2(3,vRow),0);float e=max(0.,1.-length(vQ)/.66),body=.40*e*sqrt(e)*texelFetch(table,ivec2(0,vRow),0).w,dark=1.-body;
            for(int i=0;i<2;i++){float h=i==0?k.x:k.y,d=max(seg(vQ,texelFetch(table,ivec2(1+i,vRow),0))-.026,0.)/(.045+h*.7);dark*=1.-.66*exp(-d*d)*smoothstep(.20,.0,h);}
            if(dark>.995)discard;outColor=vec4(vec3(dark),1.);return;}
          // The farther up the body, the farther its shadow lies from it and the softer it is, as wide as the sun is.
          float high=vQ.y*shSun.y/length(shSun.xz),soft=.008+.0047*max(high,0.)/shSun.y+fwidth(vQ.x)*.6,d=1e3;vec2 p=vec2(vQ.x,high);
          ${LIMBS.map(([, , r], i) => `d=min(d,seg(p,texelFetch(table,ivec2(${4 + i},vRow),0))-${r.toFixed(3)});`).join('')}{vec4 s=texelFetch(table,ivec2(11,vRow),0);d=min(d,length(p-s.zw-vec2(0.,.075))-(high<.7?.09:.105));}
          float cover=smoothstep(soft,-soft,d)*smoothstep(${LONG}.,${LONG * .6}.,vQ.y);if(cover<.01)discard;
          float s=sunlight4(vP,vec3(0.,1.,0.),farSun(vP),1.);vec3 k=mix(vDim,vec3(dot(vDim,vec3(.3,.6,.1))),.45)*s;outColor=vec4(pow((1.+k*(1.-cover))/(1.+k),vec3(.55)),1.);}`}))
    this.mesh.name = 'cast'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; scene.add(this.mesh)
  }
  /** Before the bodies of a new picture. */
  begin() { this.n = 0 }
  /** One body: its skeleton as it was just posed, the matrix it stands by, the one who looks, how much of its dark is under it, and how much of its shadow shows. */
  add(rig, root, eye, under = 1, much = 1) {
    if (this.n >= MOST) return; const o = this.n++ * W * 4, t = this.table.image.data, m = root.elements, X = m[12], Z = m[14], y = floor(X, Z), {pos, sway, up} = rig, d = Math.hypot(X - eye.x, Z - eye.z)
    const at = b => { const p = pos[bone[b]], u = p.x + sway.x, v = p.y + up, w = p.z + sway.z; return [m[0] * u + m[4] * v + m[8] * w, m[1] * u + m[5] * v + m[9] * w + m[13] - y, m[2] * u + m[6] * v + m[10] * w] }
    const head = at('Head'), touch = head[1] < .6 ? [['LeftForeArm', 'LeftHand'], ['RightForeArm', 'RightHand']] : [['LeftFoot', 'LeftToe'], ['RightFoot', 'RightToe']], low = []
    touch.forEach(([a, b], i) => { const p = at(a), q = at(b); t.set([p[0], p[2], q[0], q[2]], o + 4 + i * 4); low.push(Math.max(0, Math.min(p[1] - .075, q[1] - .025))) })
    const lit = much * smooth(.25, 1.3, sunAt.alt) * smooth(FAR, FAR * .7, d), long = lit > .01 ? Math.min(LONG, 2 / tan + .5) : 0
    t.set([X, y, Z, under * (1 - .5 * clamp(m[13] - y))], o); if (!under) low.fill(9); t.set([low[0], low[1], long, lit], o + 12); if (!long) return
    let x0 = 0, x1 = 0; const f = v => [-az * v[0] + ax * v[2], v[1] + (ax * v[0] + az * v[2]) * tan]
    LIMBS.forEach(([a, b, r], i) => { const p = f(at(a)), q = f(at(b)); t.set([...p, ...q], o + 16 + i * 4); r = Math.max(r, .11); x0 = Math.min(x0, p[0] - r, q[0] - r); x1 = Math.max(x1, p[0] + r, q[0] + r) })
    const soft = .03 + .0047 * 2 / TO_SUN + d * .001; t.set([Math.max(-.95, x0 - soft), Math.min(.95, x1 + soft)], o + (W - 1) * 4)
    for (let i = 0; i <= STEPS; i++) { const k = i / STEPS, a = -.45 + (long + .45) * k * Math.sqrt(k), x = X + ax * a, z = Z + az * a; for (const j of [0, 1]) t[o + (4 + LIMBS.length) * 4 + i * 2 + j] = floor(x - az * .95 * (j ? 1 : -1), z + ax * .95 * (j ? 1 : -1)) }
  }
  end() { const {geometry} = this.mesh; geometry.instanceCount = this.n * 2; if (this.n) this.table.needsUpdate = true }
}
