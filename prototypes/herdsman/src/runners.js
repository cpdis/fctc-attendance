// The rest of Wednesday's bunch. Real body shapes, moving on a captured stride.
import * as THREE from 'three'
import {clamp, data, floor, lerp, noise, smooth, trail} from './world.js'
import {material, OUT} from './light.js'
import {NB, Rig, at as bone, geometry, marks} from './people.js'
import {Branches} from './branches.js'

// Each has their own way of running (see STYLE in people.js), and `pace` is how quick their steps are.
// Colours laid over the cloth and hair pictures: skin, top, trim, shorts, shoes, hair, socks.
export const LOOK = o => [o.skin ?? [.90, .82, .76], o.top, o.trim, o.shorts, o.shoes, o.hair, o.socks].flat()
const BLACK = [.050, .052, .058], PINK = [.62, .10, .18]
export const LOOKS = [
  {body: 'one', style: {lean: 9, tilt: 8, chest: 16, arms: 1.2, elbow: 4}, pace: 1.02, top: BLACK, trim: PINK, shorts: [.040, .044, .056], shoes: [1.1, 1.1, 1.1], hair: [.16, .10, .065], socks: [.75, .75, .75]},
  {body: 'two', style: {lean: 6, chest: 12, hips: 8, dip: 5, elbow: 9, cross: 24, tuck: 5}, pace: 1.05, top: [.34, .62, .62], trim: BLACK, shorts: [.035, .038, .05], shoes: [1.15, 1.1, .55], hair: [.34, .21, .11], socks: [.12, .12, .13]},
  {body: 'three', style: {lean: 5, tilt: 5, chest: 11, arms: .98, elbow: -6, track: .05, tuck: 4}, pace: .97, top: [.78, .77, .74], trim: BLACK, shorts: [.055, .07, .11], shoes: [.5, .8, 1.2], hair: [.09, .065, .05], socks: [.8, .8, .8], skin: [.80, .70, .62]}
]
// Twelve ran that morning, so with you there are eleven others. The rest share the bodies above, in other colours and with their own habits.
const SHIRT = {black: {top: BLACK, trim: PINK}, pink: {top: [.62, .10, .18], trim: BLACK}, pale: {top: [.70, .69, .66], trim: PINK}, grey: {top: [.30, .34, .40], trim: BLACK}}
const PACK = [
  // look, then metres ahead of you (or behind), and to the right of the middle
  [LOOKS[0], 15, -.55], [LOOKS[1], 15.7, .50], [LOOKS[2], 19.5, -.10],
  [{...LOOKS[1], ...SHIRT.black, style: {lean: 7, chest: 15, hips: 6, elbow: 2, cross: 20}, pace: 1.01, shorts: [.10, .12, .17], hair: [.085, .06, .045], skin: [.72, .60, .50], socks: [.8, .8, .8]}, 23.5, .55],
  [{...LOOKS[0], ...SHIRT.pale, style: {lean: 5, tilt: 6, chest: 12, arms: 1.05, elbow: -4}, pace: .98, hair: [.42, .30, .17], shoes: [1.2, .5, .3]}, 24.3, -.50],
  [{...LOOKS[2], ...SHIRT.pink, style: {lean: 8, chest: 17, arms: 1.15, tuck: 9}, pace: 1.03, hair: [.20, .14, .09], skin: [.90, .80, .73]}, 28, .10],
  [{...LOOKS[2], ...SHIRT.grey, style: {lean: 4, tilt: 4, chest: 10, arms: .92, track: .06}, pace: .95, hair: [.30, .29, .28]}, 33, -.55],
  [{...LOOKS[1], ...SHIRT.pink, style: {lean: 6, chest: 13, hips: 9, dip: 6, elbow: 6}, pace: 1.04, hair: [.50, .36, .20], shorts: BLACK}, 33.8, .50],
  [{...LOOKS[0], ...SHIRT.grey, style: {lean: 7, chest: 13, elbow: 8, cross: 22}, pace: 1, hair: [.07, .05, .04], skin: [.62, .48, .38]}, -4.2, -.78],
  [{...LOOKS[1], ...SHIRT.pale, style: {lean: 5, chest: 11, hips: 7, elbow: 3}, pace: 1.02, hair: [.16, .10, .07]}, -6.4, .72]
]
// The one who talks to you runs a few strides ahead, to the side, and turns round to wait when you stop.
const BESIDE = 5.2 // metres ahead of you: close enough to talk
export const MATE = {body: 'lead', style: {}, pace: 1, top: BLACK, trim: PINK, shorts: [.030, .033, .042], shoes: [1.2, .95, .85], hair: [.20, .13, .085], socks: [.10, .10, .11]}

/** What only some wear: a short beard, grey in the hair and a strap round the left wrist. Where they go is measured from the resting body. */
const NONE = new THREE.Vector2(), extras = look => { const m = marks(look.body); return {beard: new THREE.Vector4(...look.beard ?? [0, 0, 0], look.beard ? 1 : 0), strap: new THREE.Vector4(...look.watch ?? [0, 0, 0], look.watch ? 1 : 0), grey: look.grey ?? 0, plain: look.plain ? 1 : 0, club: look.club ? m.arm : NONE, headAt: m.head, wrist: m.wrist, along: m.along} }
/** Puts another look on a figure, on another body where the look asks for one. */
export function recast(who, look) {
  const {mesh} = who; if (who.body !== look.body) { who.body = look.body; who.rig = new Rig(look.body, look.style); mesh.material.uniforms.bones.value = who.rig.mats; mesh.geometry.dispose(); mesh.geometry = geometry(look.body, look.mane); mesh.hair = look.mane ?? look.body }
  wear(mesh, look)
}
/** Puts another look on a figure of the same body. */
export function wear(mesh, look) { const u = mesh.material.uniforms; u.tint.value = LOOK(look); for (const [k, v] of Object.entries(extras(look))) u[k].value = v; if ((mesh.hair ?? look.body) !== (look.mane ?? look.body)) mesh.geometry = geometry(look.body, look.mane); mesh.hair = look.mane ?? look.body }
export const runnerMaterial = (bones, look, tex) => material({uniforms: {bones: {value: bones}, tint: {value: LOOK(look)}, sheet: {value: tex.people}, ...Object.fromEntries(Object.entries(extras(look)).map(([k, value]) => [k, {value}]))}, side: THREE.DoubleSide, alphaToCoverage: true,
  vertex: /* glsl */`in vec4 bone,weight;in vec2 tone;uniform mat4 bones[${NB}];uniform float tint[21];out vec3 vP,vN,vC,vD,vR;out vec2 vUv,vK;
  void main(){mat4 m=bones[int(bone.x)]*weight.x+bones[int(bone.y)]*weight.y+bones[int(bone.z)]*weight.z+bones[int(bone.w)]*weight.w;
    vP=(m*vec4(position*1e-4,1.)).xyz;vN=mat3(m)*normal;int k=int(tone.x+.5);vC=vec3(tint[k*3],tint[k*3+1],tint[k*3+2]);vD=k==4?vec3(tint[18],tint[19],tint[20]):vec3(tint[6],tint[7],tint[8]);vK=vec2(tone.x,tone.y/255.);vUv=uv;vR=position*1e-4;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fragment: /* glsl */`in vec3 vP,vN,vC,vD,vR;in vec2 vUv,vK;uniform sampler2D sheet;uniform vec4 beard,strap;uniform float grey,plain;uniform vec2 club;uniform vec3 headAt,wrist,along;
  void main(){if(vP.y<clipY)discard;vec4 t=texture(sheet,vUv);float a=1.;vec3 c=t.rgb*t.rgb;bool hair=abs(vK.x-5.)<.5,top=abs(vK.x-1.)<.5;
    if(hair){bool brow=vUv.x<.4;a=brow?smoothstep(.05,.75,t.a):clamp((t.a-.35)/max(fwidth(t.a),.05)+.5,0.,1.);if(a<.1)discard;if(brow)c*=2.6;}
    if(top&&plain>0.)c=max(c,vec3(.40)*plain);c*=top?mix(vD,vC,t.a):abs(vK.x-4.)<.5?mix(vC,vD,smoothstep(.108,.113,vR.y)):vC; // the sock is part of the shoe's own mesh
    if(top&&club.x>0.){ // the club's singlet: cut away round the shoulder, black down the sides, and the name across the back
      float hole=length(vec2(max(club.x+.055-abs(vR.x),0.)/.148,(vR.y-club.y+.005)/.172));if(hole<1.)discard;c*=1.-.16*smoothstep(1.075,1.065,hole)*smoothstep(1.050,1.060,hole);
      float side=smoothstep(.034,.030,abs(vR.z-.004+.10*(vR.y-1.2)))*smoothstep(1.44,1.42,vR.y);c=mix(c,vec3(.030,.031,.036),side);
      vec2 m=vec2(.5-vR.x/.242,.5-(vR.y-1.262)/.121);float on=step(abs(m.x-.5),.491)*step(abs(m.y-.5),.42)*step(vR.z,.0);c=mix(c,vec3(.022,.022,.026),on*smoothstep(.12,.62,texture(sheet,vec2(m.x*.5,.8+m.y*.2)).r));}
    float gloss=hair?.28:vK.x<.5?.12:.05;
    if(hair&&grey>0.){float strand=vnoise(vec2(vR.x*420.+vR.z*330.,vR.y*46.+vR.z*60.))*.6+vnoise(vec2(vR.z*510.-vR.x*260.,vR.y*70.))*.4;strand=mix(strand,.53,smoothstep(.25,.9,length(fwidth(vR))*420.));c=mix(c,vec3(.19,.178,.16)*(.3+1.1*t.r),grey*smoothstep(.42,.72,strand)*(.45+.55*smoothstep(.02,.075,abs(vR.x))));}
    if(vK.x<.5&&beard.a>0.){ // a short beard: down from the ears along the jaw, round the mouth, and under the chin
      vec3 r=vR-headAt;float s=abs(r.x)/.075,strand=mix(vnoise(vec2(r.x*900.+r.z*640.,r.y*260.))*.6+vnoise(vec2(r.z*980.-r.x*420.,r.y*330.))*.4,.55,smoothstep(.25,.9,length(fwidth(vR))*620.)),rough=(strand-.5)*.014,up=-.013-.024*smoothstep(.40,.68,s)+.085*smoothstep(.048,.020,r.z);
      float m=smoothstep(up+.004,up-.005,r.y+rough)*smoothstep(-.012,.004,r.y+rough+mix(.050,.098,smoothstep(.010,.085,r.z)))*smoothstep(.004,.014,r.z+rough)*smoothstep(.72,1.15,length(vec2(r.x/.026,(r.y+.0365)/.0085)));
      vec3 w=mix(beard.rgb,vec3(.23,.205,.175),grey*smoothstep(.40,.66,strand+.16*smoothstep(-.05,-.09,r.y)));c=mix(c,w*(.6+.8*strand),m*(.66+.30*smoothstep(.25,.6,strand)));gloss*=1.-.7*m;}
    if(vK.x<.5&&strap.a>0.){vec3 r=vR-wrist;float l=dot(r,along);vec3 o=r-along*l;if(length(r)<.09){float d=dot(normalize(o),normalize(vec3(.8,.6,0.)-along*dot(vec3(.8,.6,0.),along))),w=mix(.0095,.0185,smoothstep(.72,.80,d));float m=smoothstep(w,w-.0015,abs(l-.030));c=mix(c,mix(strap.rgb,vec3(.012),smoothstep(.80,.84,d)*smoothstep(.0165,.0150,abs(l-.030))),m);gloss=mix(gloss,.6,m*smoothstep(.78,.84,d));}}
    vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.);
    vec3 col=shade(c,n,vP,vK.y,vK.x<.5?.10:0.,gloss);${OUT}outColor.a=a;}`})
// Soft shade under the feet.
const BLOT = {}, blot = () => material({transparent: true, depthWrite: false, vertex: 'out vec2 vUv;void main(){vUv=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragment: 'in vec2 vUv;void main(){float r=length(vUv)*2.;outColor=vec4(0.,0.,0.,.5*pow(max(0.,1.-r),1.5));}'})

/**
 * A head torch, for the part of the lap that is run before the sun is up. It is a spark you see when they look your way, and a pool of
 * light that goes along the ground ahead of them. The pool makes what is already there brighter, so the path shows through it.
 */
class Torch {
  constructor(scene, strength = 1) {
    const quad = Torch.geo ??= new THREE.PlaneGeometry(1, 1); this.at = new THREE.Vector3(); this.way = new THREE.Vector3(0, 0, 1); this.power = {value: 0}
    this.spark = new THREE.Mesh(quad, material({uniforms: {at: {value: this.at}, power: this.power}, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertex: 'uniform vec3 at;out vec2 vUv;void main(){vUv=uv*2.-1.;vec4 p=viewMatrix*vec4(at,1.);p.xy+=vUv*(.05+.022*-p.z);p.z+=.08;gl_Position=projectionMatrix*p;}',
      fragment: 'in vec2 vUv;uniform float power;void main(){float r=length(vUv);if(r>1.)discard;float a=exp(-r*r*60.)*1.3+pow(1.-r,3.)*.28;outColor=vec4(vec3(1.,.97,.90)*a*power,0.);}'}))
    this.pool = new THREE.Mesh(Torch.flat ??= new THREE.PlaneGeometry(1, 1, 1, 6).rotateX(-Math.PI / 2), material({uniforms: {power: {value: strength}}, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertex: 'out vec2 vUv;void main(){vUv=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragment: 'in vec2 vUv;uniform float power;void main(){float r=length(vUv);if(r>1.)discard;float a=1.-r*r;outColor=vec4(vec3(1.,.96,.86)*(a*a*.42+exp(-r*r*7.)*.16)*power,0.);}'}))
    for (const m of [this.spark, this.pool]) { m.frustumCulled = false; m.renderOrder = 6; scene.add(m) }
  }
  /** `at` is the lamp, `yaw` which way it points along the ground, and `eye` whoever is looking. */
  shine(at, yaw, eye) {
    this.at.copy(at); this.way.set(Math.sin(yaw), 0, Math.cos(yaw)); const d = 3.6, x = at.x + this.way.x * d, z = at.z + this.way.z * d, y = floor(x, z), near = floor(at.x + this.way.x * 1.6, at.z + this.way.z * 1.6), far = floor(at.x + this.way.x * 5.6, at.z + this.way.z * 5.6)
    this.pool.position.set(x, y + .035, z); this.pool.rotation.set(Math.atan2(near - far, 4), yaw, 0, 'YXZ'); this.pool.scale.set(2.3, 1, 5)
    const look = eye ? eye.clone().sub(at).normalize().dot(this.way) : 0; this.power.value = smooth(.05, .95, look)
  }
  see(on) { this.pool.visible = on; this.spark.visible = on && this.power.value > .01 }
}
class Runner {
  constructor(look, tex, scene, phase, lane, gap) {
    this.body = look.body; this.phase = this.phase0 = phase; this.lane = lane; this.gap = gap; this.v = 0; this.yaw = null; this.look = this.out = this.clap = 0; this.time = phase * 7; this.root = new THREE.Matrix4(); this.up = null
    this.rig = new Rig(look.body, look.style); this.pace = look.pace; this.drift = 0; this.mesh = new THREE.Mesh(geometry(look.body), runnerMaterial(this.rig.mats, look, tex)); this.mesh.frustumCulled = false; scene.add(this.mesh)
    this.blot = new THREE.Mesh(BLOT.geo ??= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), BLOT.mat ??= blot()); this.blot.renderOrder = 2; scene.add(this.blot)
  }
  pose(dt, s, eye) {
    const h = trail.heading(s), [x, z] = trail.at(s), side = this.way.side(s) + this.out, slope = (this.way.side(s + .4) - this.way.side(s - .4)) / .8, X = x + Math.cos(h) * side, Z = z + Math.sin(h) * side, v = this.v, ground = floor(X, Z); this.time += dt
    const run = smooth(1.7, 2.5, v), walk = smooth(.08, .55, v) * (1 - run), {clips} = this.rig
    // Runners keep their turnover and shorten the stride to slow down.
    const beat = lerp(clamp(v / clips.walk.stride / .95, .55, 1.05), 1.36 + (v - 3) * .06, run) * this.pace, reach = clamp(v / beat / lerp(clips.walk.stride, clips.run.stride, run), .35, 1.05)
    this.phase += dt * beat * smooth(0, .12, v)
    // They lean a little into a step to the side.
    this.tip = lerp(this.tip ?? 0, clamp((this.way.side(s + .6) - 2 * side + this.way.side(s - .6)) / .36 * v * v * .06, -.12, .12), 1 - Math.exp(-dt * 6))
    // When you stop, they stop too and turn round: some to you, the others to whoever is next to them, and they look about as people do.
    this.x = X; this.z = Z; const pal = this.pal && !this.clap && noise(this.time * .09, this.phase0 * 31) > .42 ? this.pal : null, to = pal?.x !== undefined && Math.hypot(pal.x - X, pal.z - Z) > .3 ? pal : eye
    const wait = smooth(.5, .05, v), way = Math.PI - h - Math.atan(slope), face = to ? Math.atan2(to.x - X, to.z - Z) + (pal ? (pal.x + pal.z > X + Z ? .5 : -.5) : 0) : way, turn = a => Math.atan2(Math.sin(a), Math.cos(a)), want = way + turn(face - way) * wait
    this.yaw = this.yaw === null ? want : this.yaw + turn(want - this.yaw) * (1 - Math.exp(-dt * 3.2)); this.up = this.up === null ? ground : lerp(this.up, ground, 1 - Math.exp(-dt * 12))
    const glad = pal && eye && noise(this.time * .23, this.phase0 * 17 + 5) > .6 ? Math.atan2(eye.x - X, eye.z - Z) : face; const chat = this.gap < 0 && this.pal?.x !== undefined && noise(this.time * .21, this.phase0 * 13 + 2) > .45 ? clamp(turn(Math.atan2(this.pal.x - X, this.pal.z - Z) - this.yaw), -.8, .8) : 0 // the two at the back are here to talk
    this.look = lerp(this.look, wait > .5 ? clamp(turn(glad - this.yaw), -.9, .9) : chat, 1 - Math.exp(-dt * 4))
    this.rig.pose({t: this.phase, run, walk, reach: Math.min(1, reach), time: this.time, look: this.look, bend: this.rig.crouch(this.way.drop(s) * smooth(.05, .8, v)), tip: this.tip}); if (this.clap > .01) this.rig.clap(this.time * 1.9 + this.phase0, this.clap); this.rig.write(this.root.makeRotationY(this.yaw).setPosition(X, this.up, Z))
    this.blot.position.set(X, ground + .02, Z); this.blot.rotation.y = this.yaw; this.blot.scale.set(.75, 1, lerp(.7, 1.15, run))
  }
}
const LAMP = new THREE.Vector3()
const RACE = 150, STAY = 4 // metres from the end where they start to race, and how many run in just ahead of you and see you home
export class Bunch {
  home = 1e9
  constructor(tex, scene, mate) {
    this.seats = mate ? [...PACK, [MATE, BESIDE, .72]] : PACK; this.list = this.seats.map(([look, gap, lane], i) => Object.assign(new Runner(look, tex, scene, i * .37 % 1, lane, gap), {i}))
    this.list.forEach((r, i) => { r.pal = this.list[i ^ 1] ?? this.list[i - 1] })
    // Not everybody owns a head torch, and nobody needs eleven of them on a phone.
    for (const i of [0, 2, 5, 10]) if (this.list[i]) this.list[i].torch = new Torch(scene); this.torch = new Torch(scene, .6)
  }
  /** They step out of the picture for the last scene. */
  show(on) { this.off = !on; for (const r of this.list) { r.gone = false; this.see(r, on) } }
  /** Whether one of them is between `p` and `a`. */
  blocks(p, a) {
    const dx = a.x - p.x, dz = a.z - p.z, D = Math.hypot(dx, dz) || 1
    return this.list.some(r => { if (!r.mesh.visible || r.x === undefined) return false; const u = ((r.x - p.x) * dx + (r.z - p.z) * dz) / D; if (u < .3 || u > D - .3) return false; const off = Math.abs((r.x - p.x) * dz - (r.z - p.z) * dx) / D, y = p.y + (a.y - p.y) * u / D; return off < .34 && y < r.up + 1.9 })
  }
  see(r, on) { if (r.mesh.visible !== on) r.mesh.visible = r.blot.visible = on }
  /** Lights the torches while the sun is below the horizon. You carry one too: `me` is where your eyes are and `yaw` where you run. */
  light(me, yaw) {
    const dark = data.sun[1] < -.4 && !this.off
    for (const {torch, mesh, rig, yaw: way} of this.list) if (torch) { if (dark && mesh.visible) torch.shine(LAMP.set(0, .115, .115).add(rig.rest[bone.Head]).applyMatrix4(rig.mats[bone.Head]), way, me); torch.see(dark && mesh.visible) }
    if (dark) this.torch.shine(me, Math.PI - yaw); this.torch.power.value = 0; this.torch.see(dark)
  }
  /** Dresses whoever runs beside you, and the others we know the look of. Each of those names a place in the bunch: which of the figures it is,
   *  how many metres ahead of you, and how far to the right. */
  cast(mate, others = []) {
    this.seats.forEach(([base, gap, lane], i) => { const r = this.list[i], o = base === MATE ? mate : others.find(o => o.pack[0] === i); if (o?.pack && base !== MATE) [, gap, lane] = o.pack; r.gap = gap; r.lane = lane; r.roams = base === MATE && o?.roams; recast(r, {...base, ...o}) }); this.ways()
  }
  /** Each of them picks a line past the branches, posts and rails of this stretch. */
  learn(limbs, built) { this.branches = new Branches(limbs, built); this.lines = new Map(); this.mine = this.branches.line(0, 1.78); this.ways() }
  ways() { const {branches: b, lines} = this; if (b) for (const r of this.list) { const k = r.lane + ' ' + r.rig.tall.toFixed(2); if (!lines.has(k)) lines.set(k, b.line(r.lane, r.rig.tall)); r.way = lines.get(k) } }
  /** Off to the finish: the narrator and those in front, once the end is near. The last few keep you company. */
  races(r, me) { return me > this.home - RACE && r.gap > 0 && r.i >= STAY }
  /** They hold a gap ahead of you or behind you, slow down when you stop, and never vanish round every bend. Two abreast, they drop into
   *  single file where the way is too narrow for both. Where there is a last scene, some race each other to it, and by the time you get
   *  there they are waiting for you. `aside` is true while you are off on a side path. */
  update(dt, me, speed, limit, eye, yaw = 0, aside = false) {
    if (this.off) return; if (speed > .3) this.huddle = null; const {list, s} = this, sx = Math.sin(yaw), sz = -Math.cos(yaw)
    for (const r of list) {
      const i = r.i, gap = s[i] - me, race = this.races(r, me); let want
      // Those just ahead of you stop short of the corner, one pair on each side, and clap you in.
      const post = !race && r.gap > 0 && r.i < STAY ? this.home - 11 - 3.2 * (r.i >> 1) : 1e9, near = smooth(post - 16, post - 3, s[i]); r.out = near * (r.lane > 0 ? 1.25 : -1.25); r.clap = lerp(r.clap, s[i] > post - .6 ? 1 : 0, 1 - Math.exp(-dt * 2))
      const keep = r.gap + (r.roams ? 1.1 * Math.sin(r.time * .13) + .7 * Math.sin(r.time * .31 + 1) : 0) // some never settle
      if (s[i] > post - 9) want = s[i] < post ? Math.max(1.2, Math.min(speed + 1, (post - s[i]) * .8)) : 0
      else if (race) want = Math.max(speed, 2.6) + 2.2 + r.pace * .8 + (r.gap < 10 ? .5 : 0)
      else if (r.gap < 0) { const d = r.gap - gap; want = speed > .3 ? Math.max(0, speed + d * .35) : d > .6 ? 1.5 : 0 } // behind you: they never run up your back
      else want = s[i] >= limit ? 0 : gap < r.gap * .55 ? Math.max(speed + 1.1, 3) : gap > r.gap * 1.9 ? 0 : speed > .3 ? Math.max(0, speed + (keep - gap) * .12) : gap < r.gap * 1.5 ? 2.6 : r.way.drop(s[i]) > .01 ? 1.6 : 0 // nobody stops halfway under a branch
      // Whoever is a little behind gives way where two would share the same bit of trail.
      if (want) for (const o of list) { const d = s[o.i] - s[i]; if (o !== r && (d > 0 || d === 0 && o.i < i) && d < 1.9 && !o.gone) { const ahead = s[i] + 1.5, w = Math.abs(o.way.side(ahead) - r.way.side(ahead)); if (w < .62) { want = Math.min(want, Math.max(0, o.v - (1.9 - d) * .9)); break } } }
      if (this.huddle != null) want = 0
      r.v = lerp(r.v, want, 1 - Math.exp(-dt * 1.6)); if (r.v < .15 && !want) r.v = 0; s[i] += r.v * dt
      if (s[i] > this.home - 6) r.gone = true // round the corner and through to the others
      // Nobody is posed or drawn where you can't see them.
      const [x, z] = trail.at(s[i]), dx = eye ? x - eye.x : 0, dz = eye ? z - eye.z : 1, d = Math.hypot(dx, dz), seen = !r.gone && s[i] >= 0 && s[i] <= trail.length && d < 130 && (!eye || d < 1.6 || (dx * sx + dz * sz) > -.6 - d * .1); this.see(r, seen)
      if (seen) r.pose(dt, s[i], eye); else { r.phase += dt * 1.4 * (r.v > 1); r.yaw = r.up = null }
    }
  }
  /** Puts them round you. `speed` is how fast you are going already, when you come out of the map card at a run. Before the start they
   *  stand about in a huddle instead. */
  place(me, eye, speed = 0, huddle = false) {
    if (huddle && this.huddle === me && !speed) return; this.huddle = huddle ? me : null
    this.s = this.list.map(r => { let s = me + (huddle && r.gap > 6 ? 5 + (r.gap - 10) * .42 : r.gap); if (r.gap > 0) while (r.way.drop(s) > .01 && s < me + r.gap + 12) s += .5; return s })
    for (const r of this.list) { r.v = speed; r.yaw = r.up = null; r.out = r.clap = 0; r.x = undefined; r.gone = this.races(r, me) && me > this.home - RACE + 60; const on = !this.off && !r.gone && this.s[r.i] >= 0; this.see(r, on); if (on) r.pose(.001, this.s[r.i], eye) }
  }
  /** Standing about before the start, behind the title. */
  wait(dt, me, eye) { this.place(me, eye, 0, true); for (const r of this.list) if (r.mesh.visible) r.pose(dt, this.s[r.i], eye) }
}
