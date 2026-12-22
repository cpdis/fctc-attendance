// The rest of Wednesday's bunch. Real body shapes, moving on a captured stride.
import * as THREE from 'three'
import {clamp, floor, lerp, smooth, trail} from './world.js'
import {material, OUT} from './light.js'
import {NB, Rig, geometry} from './people.js'
import {Branches} from './branches.js'

// Each has their own way of running (see STYLE in people.js), and `pace` is how quick their steps are.
// Colours laid over the cloth and hair pictures: skin, top, trim, shorts, shoes, hair, socks.
const LOOK = o => [o.skin ?? [.90, .82, .76], o.top, o.trim, o.shorts, o.shoes, o.hair, o.socks].flat()
const BLACK = [.050, .052, .058], PINK = [.62, .10, .18]
const LOOKS = [
  {body: 'one', style: {lean: 9, tilt: 8, chest: 16, arms: 1.2, elbow: 4}, pace: 1.02, top: BLACK, trim: PINK, shorts: [.040, .044, .056], shoes: [1.1, 1.1, 1.1], hair: [.16, .10, .065], socks: [.75, .75, .75]},
  {body: 'two', style: {lean: 6, chest: 12, hips: 8, dip: 5, elbow: 9, cross: 24, tuck: 5}, pace: 1.05, top: [.34, .62, .62], trim: BLACK, shorts: [.035, .038, .05], shoes: [1.15, 1.1, .55], hair: [.34, .21, .11], socks: [.12, .12, .13]},
  {body: 'three', style: {lean: 5, tilt: 5, chest: 11, arms: .98, elbow: -6, track: .05, tuck: 4}, pace: .97, top: [.78, .77, .74], trim: BLACK, shorts: [.055, .07, .11], shoes: [.5, .8, 1.2], hair: [.09, .065, .05], socks: [.8, .8, .8], skin: [.80, .70, .62]}
]
// The one who talks to you runs a few strides ahead, to the side, and turns round to wait when you stop.
const MATE = {body: 'lead', style: {}, pace: 1, top: BLACK, trim: PINK, shorts: [.030, .033, .042], shoes: [1.2, .95, .85], hair: [.20, .13, .085], socks: [.10, .10, .11]}

const runnerMaterial = (bones, look, tex) => material({uniforms: {bones: {value: bones}, tint: {value: LOOK(look)}, sheet: {value: tex.people}}, side: THREE.DoubleSide, alphaToCoverage: true,
  vertex: /* glsl */`in vec4 bone,weight;in vec2 tone;uniform mat4 bones[${NB}];uniform float tint[21];out vec3 vP,vN,vC,vD;out vec2 vUv,vK;
  void main(){mat4 m=bones[int(bone.x)]*weight.x+bones[int(bone.y)]*weight.y+bones[int(bone.z)]*weight.z+bones[int(bone.w)]*weight.w;
    vP=(m*vec4(position*1e-4,1.)).xyz;vN=mat3(m)*normal;int k=int(tone.x+.5);vC=vec3(tint[k*3],tint[k*3+1],tint[k*3+2]);vD=vec3(tint[6],tint[7],tint[8]);vK=vec2(tone.x,tone.y/255.);vUv=uv;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fragment: /* glsl */`in vec3 vP,vN,vC,vD;in vec2 vUv,vK;uniform sampler2D sheet;
  void main(){if(vP.y<clipY)discard;vec4 t=texture(sheet,vUv);float a=1.;vec3 c=t.rgb*t.rgb;bool hair=abs(vK.x-5.)<.5,top=abs(vK.x-1.)<.5;
    if(hair){a=clamp((t.a-.35)/max(fwidth(t.a),.05)+.5,0.,1.);if(a<.1)discard;}
    c*=top?mix(vD,vC,t.a):vC;vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.);
    vec3 col=shade(c,n,vP,vK.y,vK.x<.5?.10:0.,hair?.28:vK.x<.5?.12:.05);${OUT}outColor.a=a;}`})
// Soft shade under the feet.
const BLOT = {}, blot = () => material({transparent: true, depthWrite: false, vertex: 'out vec2 vUv;void main(){vUv=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragment: 'in vec2 vUv;void main(){float r=length(vUv)*2.;outColor=vec4(0.,0.,0.,.5*pow(max(0.,1.-r),1.5));}'})

class Runner {
  constructor(look, tex, scene, phase, lane, gap) {
    this.phase = phase; this.lane = lane; this.gap = gap; this.v = 0; this.yaw = null; this.look = 0; this.time = phase * 7; this.root = new THREE.Matrix4(); this.up = null
    this.rig = new Rig(look.body, look.style); this.pace = look.pace; this.drift = 0; this.mesh = new THREE.Mesh(geometry(look.body), runnerMaterial(this.rig.mats, look, tex)); this.mesh.frustumCulled = false; scene.add(this.mesh)
    this.blot = new THREE.Mesh(BLOT.geo ??= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), BLOT.mat ??= blot()); this.blot.renderOrder = 2; scene.add(this.blot)
  }
  pose(dt, s, eye) {
    const h = trail.heading(s), [x, z] = trail.at(s), side = this.way.side(s), slope = (this.way.side(s + .4) - this.way.side(s - .4)) / .8, X = x + Math.cos(h) * side, Z = z + Math.sin(h) * side, v = this.v, ground = floor(X, Z); this.time += dt
    const run = smooth(1.7, 2.5, v), walk = smooth(.08, .55, v) * (1 - run), {clips} = this.rig
    // Runners keep their turnover and shorten the stride to slow down.
    const beat = lerp(clamp(v / clips.walk.stride / .95, .55, 1.05), 1.36 + (v - 3) * .06, run) * this.pace, reach = clamp(v / beat / lerp(clips.walk.stride, clips.run.stride, run), .35, 1.05)
    this.phase += dt * beat * smooth(0, .12, v)
    // They lean a little into a step to the side.
    this.tip = lerp(this.tip ?? 0, clamp((this.way.side(s + .6) - 2 * side + this.way.side(s - .6)) / .36 * v * v * .06, -.12, .12), 1 - Math.exp(-dt * 6))
    // When you stop, they turn to face you.
    const wait = smooth(.5, .05, v), way = Math.PI - h - Math.atan(slope), face = eye ? Math.atan2(eye.x - X, eye.z - Z) : way, turn = a => Math.atan2(Math.sin(a), Math.cos(a)), want = way + turn(face - way) * wait
    this.yaw = this.yaw === null ? want : this.yaw + turn(want - this.yaw) * (1 - Math.exp(-dt * 3.2)); this.up = this.up === null ? ground : lerp(this.up, ground, 1 - Math.exp(-dt * 12))
    this.look = lerp(this.look, wait > .5 ? clamp(turn(face - this.yaw), -.9, .9) : 0, 1 - Math.exp(-dt * 4))
    this.rig.pose({t: this.phase, run, walk, reach: Math.min(1, reach), time: this.time, look: this.look, bend: this.rig.crouch(this.way.drop(s) * smooth(.05, .8, v)), tip: this.tip}); this.rig.write(this.root.makeRotationY(this.yaw).setPosition(X, this.up, Z))
    this.blot.position.set(X, ground + .02, Z); this.blot.rotation.y = this.yaw; this.blot.scale.set(.75, 1, lerp(.7, 1.15, run))
  }
}
const RACE = 330 // metres from the end where they start to race
export class Bunch {
  home = 1e9
  constructor(tex, scene, mate) { this.list = LOOKS.map((l, i) => new Runner(l, tex, scene, i * .37, [-.55, .5, -.15][i], [15, 17.5, 23][i])); if (mate) this.list.push(new Runner(MATE, tex, scene, .2, .72, 5)) }
  /** They step out of the picture for the last scene. */
  show(on) { for (const r of this.list) this.see(r, on); this.off = !on }
  see(r, on) { if (r.mesh.visible !== on) r.mesh.visible = r.blot.visible = on }
  /** Each of them picks a line past the branches of this stretch. */
  learn(limbs) { const b = new Branches(limbs); this.mine = b.line(0, 1.78); for (const r of this.list) r.way = b.line(r.lane, r.rig.tall) }
  /** They hold a gap ahead of you, slow down when you stop, and never vanish round every bend. Where there is a last scene, they race
   *  each other to it: once `home` is a few hundred metres off they are away, and by the time you get there they are waiting for you. */
  update(dt, me, speed, limit, eye) {
    if (this.off) return
    this.list.forEach((r, i) => {
      const gap = this.s[i] - me, race = me > this.home - RACE, want = race ? Math.max(speed, 2.6) + 2.7 + r.pace * .8 : this.s[i] >= limit ? 0 : gap < r.gap * .55 ? Math.max(speed + 1.1, 3) : gap > r.gap * 1.9 ? 0 : speed > .3 ? Math.max(0, speed + (r.gap - gap) * .12) : gap < r.gap * 1.5 ? 2.6 : r.way.drop(this.s[i]) > .01 ? 1.6 : 0 // nobody stops halfway under a branch
      if (race) this.see(r, r.mesh.visible && gap < 95 && this.s[i] < this.home - 30)
      r.v = lerp(r.v, want, 1 - Math.exp(-dt * 1.6)); if (r.v < .15 && !want) r.v = 0; this.s[i] += r.v * dt; r.pose(dt, this.s[i], eye)
    })
  }
  place(me, eye) { if (!this.off) for (const r of this.list) this.see(r, me < this.home - RACE + 60)
    this.s = this.list.map(r => { let s = me + r.gap; while (r.way.drop(s) > .01 && s < me + r.gap + 12) s += .5; return s }); this.list.forEach((r, i) => { r.v = 0; r.yaw = null; r.up = null; r.pose(.001, this.s[i], eye) }) }
}
