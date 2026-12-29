// The shapes and skins of what swims in src/dive.js. Forward is +z and up is +y. Fish are one unit long and take their size from the place they get, the rest are in metres.
// A part's number says what it does: 0 the body, painted by its skin; 2 something with a colour of its own; 3 an eye with a painting of its own; 4 and 5 a paddle, left and right.
import * as THREE from 'three'
import {unzlibSync} from 'fflate'
import bin from '../data/beasts.bin'
import {Solid} from './solid.js'

const {sin, cos, sqrt, PI} = Math, NONE = [1, 1, 1], FIN = [1, 1, .4], FLESH = [1, .4, 1]
/** A fin, a flipper or a fluke, from the middle of its root to the middle of its tip: `wide` and `end` are half its length front to back at either end. The front edge bulges, the back edge is hollow. */
function fin(S, a, b, wide, end, thick, bone = 0, colour = NONE) {
  const n = 10, steps = 9, T = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...T), N = [T[1] / l, -T[0] / l], o = S.p.length / 3
  for (let k = 0; k <= steps; k++) {
    const t = k / steps, bow = sin(t * PI) * wide, tip = t > .8 ? sqrt(Math.max(0, 1 - ((t - .8) / .2) ** 2) * .97 + .03) : 1, front = a[2] + wide + (b[2] + end - a[2] - wide) * t + bow * .13, back = a[2] - wide + (b[2] - end - a[2] + wide) * t + bow * .24, c = front + (back - front) * .5, half = (front - back) / 2 * tip, h = thick * (1 - .82 * t) * tip
    for (let j = 0; j < n; j++) { const q = j / n * 2 * PI, z = cos(q), y = sin(q) * (1 + .35 * z) * h; S.p.push(a[0] + T[0] * t - N[0] * y, a[1] + T[1] * t - N[1] * y, c + z * half + (1 - tip) * -half * .2); S.c.push(...colour); S.b.push(bone) }
    if (k) for (let j = 0; j < n; j++) { const p = o + (k - 1) * n + j, r = o + (k - 1) * n + (j + 1) % n; S.i.push(p, r, r + n, p, r + n, p + n) }
  }
}

function fish({deep, wide, peak = .12, tail, back, under, eye = .042}) {
  const S = new Solid(), rows = [[.5, .10], [.46, .34], [.38, .64], [.26, .92], [peak, 1], [-.08, .86], [-.22, .58], [-.32, .36], [-.39, .30]]
  S.loft(rows.map(([z, k]) => [0, (1 - k) * -.004, z, wide * k ** .8, deep * k]), 10, NONE)
  for (const s of [-1, 1]) { fin(S, [0, s * .01, -.37], [0, s * tail, -.52], .035, .05, .006, 0, FIN); S.bone = 2; S.ball(s * wide * .62, deep * .16, .39, .010, eye * .46, eye * .46, [.006, .006, .008], 4, 8); S.bone = 0; fin(S, [s * wide * .8, -deep * .35, .22], [s * (wide * .8 + .07), -deep * .55, .10], .03, .02, .004, 0, FIN) }
  for (const [z0, z1, h, dir] of [[...back, 1], [...under, -1]]) fin(S, [0, dir * deep * .72, (z0 + z1) / 2], [0, dir * (deep * .8 + h), (z0 + z1) / 2 - .06], Math.abs(z0 - z1) / 2, Math.abs(z0 - z1) * .22, .006, 0, FIN)
  return S.geometry()
}
/** The cobbler, a catfish with the tail of an eel: one fin runs from its back round the end of it and forward again underneath. */
function cobbler() {
  const S = new Solid(); S.loft([[0, -.01, .50, .035, .018], [0, 0, .46, .075, .045], [0, .008, .36, .092, .070], [0, .010, .22, .080, .082], [0, .006, .05, .055, .070], [0, 0, -.12, .034, .050], [0, 0, -.30, .017, .030], [0, 0, -.44, .007, .014], [0, 0, -.5, .002, .004]], 12, NONE)
  S.loft([[0, .040, -.02, .004, .02], [0, .036, -.16, .004, .042], [0, .024, -.34, .003, .042], [0, 0, -.50, .003, .030], [0, -.004, -.55, .001, .004]], 6, NONE); S.loft([[0, -.040, -.02, .004, .02], [0, -.036, -.18, .004, .040], [0, -.022, -.36, .003, .036], [0, 0, -.52, .002, .012]], 6, NONE)
  fin(S, [0, .07, .20], [0, .15, .13], .035, .012, .006)
  for (const s of [-1, 1]) { fin(S, [s * .07, -.02, .26], [s * .17, -.05, .15], .035, .014, .006); S.bone = 2; S.ball(s * .066, .040, .40, .008, .010, .010, [.02, .02, .02], 4, 6); for (const [x, y, z] of [[.13, .03, .60], [.17, -.03, .55], [.10, -.07, .57], [.05, -.08, .56]]) S.loft([[s * .045, -.012, .48, .004, .004], [s * (x * .7), y * .6, (z + .49) / 2, .003, .003], [s * x, y, z, .001, .001]], 4, [.10, .08, .06]); S.bone = 0 }
  return S.geometry()
}
function snake() { const S = new Solid(), n = 44; S.loft(Array.from({length: n + 1}, (_, i) => { const u = i / n, r = i === 0 ? .004 : u < .02 ? .010 : u < .05 ? .0150 : u < .075 ? .0120 : .0185 * sin(PI * Math.min(1, (u - .04) / .96) ** .62) ** .5 + .0008; return [0, 0, .5 - u, r * 1.05, r * .9] }), 9, NONE); for (const s of [-1, 1]) { S.bone = 2; S.ball(s * .0115, .004, .468, .003, .0035, .004, [.03, .02, .02], 4, 5) } return S.geometry() }
/** The oblong turtle, whose neck is as long as its shell. */
const shellWide = z => .112 * Math.max(0, 1 - Math.abs((z + .008) / .176) ** 2.5) ** .46
function turtle() {
  const S = new Solid(), rows = 17, sides = 30, o = 0
  S.loft(Array.from({length: rows + 1}, (_, i) => { const z = -.183 + (1 - cos(i / rows * PI)) / 2 * .350, w = Math.max(.004, shellWide(z)); return [0, .012, z, w, w * .56 + .006 * (w > .02)] }), sides, NONE)
  // Flat underneath, domed on top, and the rim turned out a little like the brim of a hat.
  for (let k = o; k < S.p.length; k += 3) { const y = S.p[k + 1] - .012, w = Math.max(.004, shellWide(S.p[k + 2])), e = Math.abs(S.p[k]) / w, brim = Math.max(0, (e - .80) / .20); if (y < 0) S.p[k + 1] = .012 + y * .46; else S.p[k + 1] = .012 + y * (1 - .35 * brim) - .004 * brim; S.p[k] *= 1 + .07 * brim }
  // The neck, thick and wrinkled, and a flat head with a snout and two eyes that look forward and up.
  S.loft([[0, .004, .115, .040, .024], [0, .004, .150, .034, .024], [.003, .006, .20, .0265, .0235], [.007, .011, .26, .0245, .0225], [.010, .017, .315, .0245, .0215], [.011, .020, .340, .0275, .0205], [.011, .022, .358, .0325, .0205], [.011, .022, .378, .0320, .0190], [.011, .021, .398, .0255, .0160], [.011, .020, .413, .0165, .0120], [.011, .021, .423, .0090, .0080], [.011, .022, .428, .0030, .0030]], 16, FLESH)
  S.bone = 2; for (const s of [-1, 1]) { S.ball(.011 + s * .0190, .0315, .3975, .0072, .0072, .0072, [.42, .33, .07], 6, 10); S.ball(.011 + s * .0222, .0338, .4005, .0044, .0044, .0044, [.004, .004, .004], 5, 8); S.ball(.011 + s * .0035, .0275, .4265, .0012, .0012, .0012, [.01, .01, .01], 3, 5) }
  // Legs, each ending in a broad webbed foot with claws.
  for (const s of [-1, 1]) for (const [front, x, z, bend, long] of [[1, .078, .098, -.35, 1], [0, .070, -.112, -1.05, 1.12]]) {
    S.bone = (s < 0) === !!front ? 4 : 5; const dx = cos(bend) * s, dz = sin(bend), A = [s * x, .002, z], K = [A[0] + dx * .050 * long, -.004, A[2] + dz * .050 * long]; S.loft([[s * x * .55, .004, z * .9, .024, .020], [...A, .022, .017], [(A[0] + K[0]) / 2, -.002, (A[2] + K[2]) / 2, .019, .014], [...K, .0165, .0085]], 9, FLESH, {side: [0, 0, 1]})
    const at = S.p.length / 3, T = 7, N = 20; for (let i = 0; i <= T; i++) for (let j = 0; j <= N; j++) for (const top of [1, -1]) { const t = i / T, q = j / N, toe = Math.abs(cos(q * PI * 4)), a = (q - .5) * 1.75, r = t * (.050 + .013 * toe) * long, fx = cos(a) * r, fz = sin(a) * r, th = (.0062 * (1 - .75 * t)) * (.45 + .55 * toe) * (1 - Math.abs(q - .5) ** 6 * 40); S.p.push(K[0] + dx * (fx - .010) - dz * fz, K[1] + top * th - t * t * .006, K[2] + dz * (fx - .010) + dx * fz); S.c.push(...FLESH); S.b.push(S.bone) }
    const w = (N + 1) * 2; for (let i = 0; i < T; i++) for (let j = 0; j < N; j++) for (const k of [0, 1]) { const a = at + i * w + j * 2 + k, b = a + 2, c = a + w, d = c + 2; (k ? S.i.push(a, b, c, b, d, c) : S.i.push(a, c, b, b, c, d)) }
    for (let c = 0; c < 5; c++) { const a = (c / 4 - .5) * 1.70, r0 = .058 * long, r1 = .074 * long, P = r => [K[0] + dx * (cos(a) * r - .010) - dz * sin(a) * r, K[1] - .007 - (r - r0) * .25, K[2] + dz * (cos(a) * r - .010) + dx * sin(a) * r]; S.loft([[...P(r0), .0022, .0020], [...P((r0 + r1) / 2), .0015, .0014], [...P(r1), .0003, .0003]], 5, [1, .4, .2]) }
  }
  S.bone = 0; S.loft([[0, .002, -.165, .012, .009], [0, -.002, -.195, .006, .005], [0, -.006, -.214, .001, .001]], 7, FLESH); return S.geometry()
}
/** A mussel, standing in the silt with the end it breathes with. */
function mussel() { const S = new Solid(); S.loft([[0, 0, -.036, .002, .003], [0, 0, -.032, .008, .013], [0, .001, -.020, .013, .021], [0, .002, -.004, .0145, .024], [0, .001, .014, .012, .021], [0, 0, .028, .007, .014], [0, 0, .035, .001, .003]], 14, NONE); return S.geometry() }
// ---------------------------------------------------------------- the two big ones
/** Teeth, claws and the shark's black eye have one colour each. Its skin, the inside of its mouth, the crocodile's eye and the plates of its crest are painted below. */
const SOLE = {2: [.80, .77, .66], 3: [.045, .038, .028], 4: [.010, .010, .012]}
/** Both were sculpted beforehand by tools/beasts.py and packed small. `tone` holds how open the skin is, whether it is skin (1) or mouth (0), and whether it is a plate of the crest; `jaw` how far a point goes along when the mouth opens. */
function sculpted(which) {
  const all = unzlibSync(bin), D = new DataView(all.buffer, all.byteOffset), size = D.getUint32(0, true); let o = which ? 8 + size : 8; const n = D.getUint32(o, true), m = D.getUint32(o + 4, true); o += 8
  const run = k => { const a = new Float32Array(n); let v = 0; for (let i = 0; i < n; i++, o += 2) { const z = D.getUint16(o, true); v += z & 1 ? -(z + 1) / 2 : z / 2; a[i] = v / k } return a }, X = run(8000), Y = run(8000), Z = run(8000), A = run(511), B = run(511)
  const index = new Uint16Array(m * 3); for (let i = 0, top = 0; i < m * 3; i++, o += 2) { const d = D.getUint16(o, true); index[i] = top - d; if (!d) top++ } const byte = () => { const a = all.subarray(o, o + n); o += n; return a }, open = byte(), jaw = byte(), kind = byte()
  const p = new Float32Array(n * 3), q = new Float32Array(n * 3), tone = new Float32Array(n * 3), bone = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    let a = A[i], b = B[i]; const c = 1 - Math.abs(a) - Math.abs(b), k = kind[i], own = SOLE[k], l = open[i] / 255; if (c < 0) [a, b] = [(1 - Math.abs(b)) * (a < 0 ? -1 : 1), (1 - Math.abs(a)) * (b < 0 ? -1 : 1)]; const r = Math.hypot(a, b, c)
    p.set([X[i], Y[i], Z[i]], i * 3); q.set([a / r, b / r, c / r], i * 3); tone.set(own ? own.map(v => v * l) : [l, k === 1 ? 0 : 1, k === 6 ? 1 : 0], i * 3); bone[i] = own ? 2 : k === 5 ? 3 : 0
  }
  const g = new THREE.BufferGeometry(); for (const [k, a, w] of [['position', p, 3], ['normal', q, 3], ['tone', tone, 3], ['bone', bone, 1]]) g.setAttribute(k, new THREE.BufferAttribute(a, w)); g.setAttribute('jaw', new THREE.BufferAttribute(new Uint8Array(jaw), 1, true)); g.setIndex(new THREE.BufferAttribute(index, 1)); return g
}
/** A branch that fell in years ago: knotted, crooked, and torn off at the thick end. Its bark is painted by how far along it (x) and how far round it a place is, and that is kept in `tone`. */
function snag() {
  const S = new Solid(), rough = i => .5 + .5 * sin(i * 12.9898 + 4.1) * cos(i * 7.233)
  const limb = (path, sides, id) => {
    const from = S.p.length / 3, rows = [], n = path.length - 1; for (let i = 0; i <= n * 4; i++) { const t = i / 4, k = Math.min(n - 1, Math.floor(t)), f = t - k, a = path[Math.max(0, k - 1)], p = path[k], q = path[k + 1], b = path[Math.min(n, k + 2)], at = j => .5 * (2 * p[j] + (q[j] - a[j]) * f + (2 * a[j] - 5 * p[j] + 4 * q[j] - b[j]) * f * f + (3 * p[j] - a[j] - 3 * q[j] + b[j]) * f ** 3), knot = 1 + .16 * (rough(i + id * 31) - .5) + .22 * Math.max(0, sin(i * 1.7 + id * 2)) ** 9; rows.push([at(0), at(1) + .012 * (rough(i * 3 + id) - .5), at(2) + .02 * (rough(i * 5 + id) - .5), at(3) * knot, at(3) * knot * .93, [i / (n * 4), 1, 1]]) }
    S.loft(rows, sides, NONE, {side: id ? [0, 1, 0] : [0, 0, 1]}); return from
  }
  const o = limb([[-1.28, .02, .10, .088], [-.95, .055, .055, .080], [-.55, .085, .01, .074], [-.1, .11, .05, .064], [.3, .15, .08, .054], [.72, .25, -.01, .042], [1.05, .37, .03, .028], [1.36, .50, .09, .010]], 14, 0)
  for (let j = 0; j < 14; j++) { const k = (o + j) * 3; S.p[k] -= .015 + .17 * rough(j * 3 + 1) ** 2; S.p[k + 1] += .02 * (rough(j + 9) - .5) } // torn, not sawn
  limb([[-.12, .11, .05, .046], [.08, .22, .20, .034], [.20, .37, .42, .026], [.36, .60, .60, .008]], 9, 1); limb([[.48, .19, .04, .032], [.60, .30, -.16, .023], [.66, .38, -.36, .016], [.88, .44, -.60, .005]], 8, 2); limb([[.18, .36, .40, .017], [.12, .50, .52, .011], [.14, .68, .56, .003]], 6, 3); limb([[-.72, .09, .03, .034], [-.76, .19, .02, .028], [-.77, .23, .015, .022]], 9, 4); limb([[.95, .33, .0, .016], [1.05, .42, -.12, .010], [1.22, .47, -.22, .003]], 6, 5)
  return S.geometry()
}

/** What fish have in common: clear fins with rays in them, a ring of metal round the eye, the edge of the gill cover, and scales that catch the light one by one. */
const FISH = (y, r, iris, clear) => `if(vC.z<.5){float ray=.5+.5*sin((q.z*.8+abs(q.y))*330.);a=mix(${clear},${clear}*.45,ray*.7);gloss=.25;}else{float e=length(q.zy-vec2(.39,${y.toFixed(4)}));a=mix(a,${iris},ss(${(r * .86).toFixed(4)},${(r * .70).toFixed(4)},e));a*=1.-.45*ss(.010,.0,abs(length((q.zy-vec2(.36,0.))*vec2(1.,.62))-.115))*step(q.z,.33);
  vec2 k=vec2(q.z*46.,q.y*70.);k=vec2(k.x+k.y,k.x-k.y)*.5;vec2 f=abs(fract(k)-.5);float rim=ss(.30,.48,max(f.x,f.y))*step(e,9.)*step(q.z,.26)*ss(3.,1.2,distance(vP,cameraPosition));a*=1.-.30*rim;h=-.00035*rim;gloss*=.8+.7*hash1(floor(k)+vS);}`
// How each goes: how long it is and where its nose lies along z; how far it bends, how much of that at the head, how the bend grows toward the tail and how many waves are in it; and where the lower jaw hangs: y and z of its joint, and how far open it was modelled.
// `skin` paints it: it gets the place on the body as q, a number of its own as vS, and sets the colour a, how much it shines and how high it stands there, h, in metres.
export const BEASTS = {
  minnow: {most: 54, shape: () => fish({deep: .080, wide: .050, tail: .085, back: [-.10, -.22, .065], under: [-.08, -.22, .055]}), long: 1, nose: .5, bend: [.085, .12, 1.7, 5.6],
    skin: 'float up=ss(-.03,.045,q.y);a=mix(vec3(.50,.50,.41),vec3(.135,.118,.050),up);a=mix(a,vec3(.060,.048,.022),ss(.35,.8,sin(q.z*74.+vS*6.+2.*q.y))*ss(.40,.28,q.z)*ss(-.055,.01,q.y)*.6);a=mix(a,vec3(.36,.30,.13),ss(.012,.004,abs(q.y-.006))*.35);gloss=.95*(1.-up*.5);' + FISH(.0128, .042, 'vec3(.50,.47,.34)', 'vec3(.23,.23,.15)')},
  perch: {most: 24, shape: () => fish({deep: .165, wide: .070, peak: .16, tail: .10, back: [.18, -.22, .085], under: [-.04, -.24, .075], eye: .062}), long: 1, nose: .5, bend: [.060, .08, 1.9, 4.6],
    skin: 'float m=vnoise(q.zy*vec2(26.,34.)+vS*40.);a=mix(vec3(.300,.190,.072),vec3(.165,.135,.052),ss(-.09,.03,q.y));a=mix(a,vec3(.046,.040,.022),ss(.50,.78,m)*.8*ss(-.13,-.02,q.y));a=mix(a,vec3(.33,.27,.10),ss(.62,.80,vnoise(q.zy*vec2(41.,52.)+9.))*.35);a=mix(a,vec3(.02),ss(.030,.018,length(q.zy-vec2(-.36,0.))));gloss=.55;' + FISH(.0264, .062, 'vec3(.40,.31,.12)', 'vec3(.17,.125,.055)')},
  bream: {most: 92, shape: () => fish({deep: .330, wide: .070, peak: .20, tail: .15, back: [.17, -.27, .085], under: [-.10, -.26, .065], eye: .036}), long: 1, nose: .5, bend: [.055, .07, 1.9, 4.8],
    skin: 'float m=vnoise(q.zy*vec2(34.,46.)+vS*40.);a=mix(vec3(.52,.53,.45),vec3(.115,.112,.070),ss(-.02,.115,q.y));a*=.86+.28*m;a=mix(a,vec3(.10,.09,.05),ss(.4,.9,sin(q.y*190.))*.22);gloss=1.;' + FISH(.0200, .055, 'vec3(.46,.41,.20)', 'vec3(.12,.11,.07)')},
  nightfish: {most: 4, shape: () => fish({deep: .125, wide: .088, peak: .24, tail: .085, back: [.12, -.24, .060], under: [-.06, -.24, .050], eye: .040}), long: 1, nose: .5, bend: [.050, .06, 1.9, 4.6],
    skin: 'float m=vnoise(q.zy*vec2(19.,23.)+vS*40.)*.45+vnoise(q.zy*47.)*.3+vnoise(q.zy*113.)*.25;a=mix(vec3(.060,.040,.036),vec3(.180,.130,.090),ss(.22,.80,m));a=mix(a,vec3(.25,.19,.13),ss(-.03,-.10,q.y)*.6);gloss=.3;' + FISH(.02, .040, 'vec3(.30,.21,.10)', 'vec3(.12,.09,.06)')},
  cobbler: {most: 2, shape: cobbler, long: 1, nose: .5, bend: [.085, .10, 1.4, 6.2],
    skin: 'float m=vnoise(q.zx*vec2(17.,26.)+vS*40.)*.4+vnoise(q.zy*52.)*.35+vnoise(q.zx*131.)*.25;a=mix(vec3(.042,.034,.024),vec3(.145,.112,.070),ss(.22,.82,m));a=mix(a,vec3(.33,.28,.20),ss(-.02,-.065,q.y)*ss(-.1,.1,q.z));a=mix(a,vec3(.20,.165,.11),ss(.62,.80,vnoise(q.zy*vec2(120.,160.)))*.25);h=.0006*vnoise(q.zx*260.);gloss=.75;'},
  snake: {most: 2, shape: snake, long: 1, nose: .5, bend: [.070, .22, .8, 14],
    skin: `float s=.5-q.z,l=distance(vP,cameraPosition),fine=ss(2.6,.9,l),n=vnoise(vec2(s*31.,3.)),k=ss(-.35,.35,sin(s*165.+n*3.4)+.15+n*.9),side=ss(.012,-.006,q.y);
      a=mix(mix(vec3(.185,.140,.056),vec3(.235,.185,.080),side),vec3(.020,.021,.018),max(k*(.94-.25*side),ss(.07,.035,s)));a=mix(a,vec3(.40,.31,.13),ss(-.005,-.011,q.y));
      vec2 g=vec2(s*340.,atan(q.x,q.y)*5.1);g=vec2(g.x+g.y,g.x-g.y)*.5;vec2 f=abs(fract(g)-.5);float rim=ss(.26,.47,max(f.x,f.y))*fine;a*=(1.-.45*rim)*mix(1.,.80+.40*hash1(floor(g)),fine);h=-.0006*rim;gloss=.85;`},
  turtle: {most: 1, shape: turtle, long: .6, nose: .42, bend: [0, 0, 1, 1],
    skin: `float l=distance(vP,cameraPosition),fine=ss(3.2,1.,l);
      if(vC.y<.5){float warts=vnoise(q.zx*430.+q.y*300.),fold=sin(q.z*470.+4.*vnoise(q.xy*90.))*ss(.345,.30,q.z)*ss(.12,.15,q.z);a=mix(vec3(.052,.055,.036),vec3(.098,.100,.066),vnoise(q.zx*60.+q.y*70.)*.6+.4*warts);a=mix(a,vec3(.30,.285,.190),ss(.1,-.75,vN0.y)*.8);
        a*=1.-.30*fine*ss(.2,1.,fold);a*=1.-.75*ss(.0022,.0008,abs(q.y-.0165-.010*ss(.36,.33,q.z)))*step(.352,q.z)*step(.3,vC.z);h=(warts*.0007+fold*.0006)*fine;gloss=.35;if(vC.z<.5){a=vec3(.035,.030,.022);h=0.;gloss=.6;}}
      else{
        // The plates of the shell: five down the middle, four on each side, and a row of small ones round the rim.
        float X=abs(q.x),w=.112*pow(max(1e-4,1.-pow(abs(q.z+.008)/.176,2.5)),.46),u=X/w,z=(q.z+.168)/.064,mid=.034+.007*abs(fract(z)*2.-1.),top=ss(-.004,.004,q.y-.010),d=9.;
        float rim=q.y-.027;if(rim<0.){float t=atan(q.z+.008,X*1.5)*3.9;d=min(abs(fract(t)-.5)*.035,-rim);}else if(X<mid){d=min(min(fract(z),1.-fract(z))*.064,mid-X);}else{float c=z-.5;d=min(min(fract(c),1.-fract(c))*.064,min(X-mid,rim));}
        float seam=ss(.0021,.0006,d),rings=.5+.5*sin(d*1500.),m=vnoise(q.xz*70.)*.6+vnoise(q.xz*210.)*.4,weed=ss(.50,.74,vnoise(q.xz*23.+vS*7.)*.65+m*.35)*top;
        a=mix(vec3(.040,.030,.018),vec3(.105,.080,.045),m)*(1.+.35*ss(.0,.016,d));a*=1.-.18*rings*fine*ss(.02,.004,d);a=mix(a,vec3(.045,.072,.018),weed*.75);a*=1.-.70*seam;h=(-.0016*seam-.00035*rings*ss(.02,.004,d)+.0007*m+weed*.0009)*fine;gloss=.55*(1.-weed);
        float under=1.-top;vec2 g=vec2(abs(q.x),q.z);float line=ss(.0018,.0005,min(abs(g.x),abs(fract(q.z*15.+.3)-.5)/15.));a=mix(a,vec3(.42,.36,.215)*(.75+.4*m)*(1.-.55*line),under*ss(.99,.90,u));}`},
  crocodile: {most: 1, shape: () => sculpted(1), long: 4.5, nose: 1.9, bend: [.075, .02, 2.2, 3.9], jaw: [.02, 1.265, .24],
    skin: `float s=1.9-q.z,X=abs(q.x),l=distance(vP,cameraPosition),fine=ss(9.,3.,l),m=vnoise(q.zy*vec2(6.,9.))*.55+vnoise(q.zx*19.)*.30+vnoise(q.zy*43.)*.15,under=ss(.10,-.45,vN0.y)*ss(.02,-.10,q.y+(m-.5)*.16);
      vec3 w=abs(vN0);w/=w.x+w.y+w.z;vec3 A=vec3(1.),C=A;float head=ss(.74,.62,s),size=mix(46.,70.,head);if(fine>0.){A=cells(q.zy*vec2(size*.8,size)+vec2(0.,X*size*.5));C=cells(q.zx*vec2(size*.8,size));}
      float gap=mix(ss(.02,.22,A.x),ss(.02,.22,C.x),ss(.35,.65,w.y)),id=mix(A.y,C.y,step(.5,w.y));vec2 b=abs(fract(vec2(q.z*17.,q.x*24.))-.5);float plate=ss(.5,.40,max(b.x,b.y));gap=mix(gap,plate,under*(1.-head));gap=mix(1.,gap,fine);
      a=mix(vec3(.038,.040,.024),vec3(.132,.122,.066),ss(.28,.72,m))*mix(1.,.72+.56*id,fine);a=mix(a,vec3(.020,.020,.014),ss(.52,.86,vnoise(vec2(q.z*3.1,q.y*4.+7.))*.6+.4*vnoise(q.zy*11.))*.75*(1.-head*.6));a=mix(a,vec3(.018,.018,.013),ss(.35,.85,sin(s*8.6+m*1.6))*ss(2.0,2.7,s)*.7);
      a=mix(a,vec3(.400,.350,.205)*(.80+.40*m),under*.92);float cheek=head*ss(.035,-.03,q.y)*ss(.3,.7,w.x);a=mix(a,mix(vec3(.300,.262,.150),vec3(.060,.055,.032),ss(.50,.66,vnoise(q.zy*vec2(38.,52.)))),cheek*.75);
      float tip=ss(.16,.06,s);gap=mix(gap,1.,tip);a*=mix(mix(.62,.74,head),1.,gap)*mix(1.,.62,vC.z);a*=1.-.35*tip*fine*ss(.66,.80,vnoise(vec2(q.x*170.,q.y*170.)));h=(gap-1.)*mix(.0024,.0010,head)*(1.-vC.z);gloss=.10+.10*gap;
      if(vC.y<.5){float m=vnoise(q.xz*vec2(46.,13.))*.6+vnoise(q.xz*vec2(90.,120.))*.4;a=mix(vec3(.30,.150,.098),vec3(.44,.285,.180),m)*mix(1.,.30,ss(.42,.62,s));h=m*.0035;gloss=.22;}a*=vC.x;`,
    eye: 'vec2 e=vec2(q.z-1.455,q.y-.092);float r=length(e);a=mix(vec3(.300,.250,.055),vec3(.10,.085,.02),ss(.008,.019,r)+.5*vnoise(e*900.));a=mix(a,vec3(.004),ss(.0032,.0018,abs(e.x)+e.y*e.y*9.));a*=.35+.65*vC.x;gloss=1.6;'},
  shark: {most: 1, shape: () => sculpted(0), long: 6, nose: 3, bend: [.060, .04, 2.3, 3.1], jaw: [-.13, 2.23, .26],
    skin: `float s=3.-q.z,X=abs(q.x),rag=vnoise(vec2(q.z*2.3,3.))*.10+vnoise(q.zy*vec2(7.,11.))*.038+vnoise(q.zy*31.)*.010,line=mix(-.055,-.095,ss(.3,1.1,s))-.075*ss(1.4,2.4,s)-.08*exp(-pow((s-1.95)/.34,2.))+.10*ss(3.0,4.4,s)-.085+rag,up=ss(-.024,.020,q.y-line),fin=ss(.0,.05,X-mix(.505,.545,ss(1.5,2.0,s))*sqrt(max(0.,1.-q.y*q.y*3.6)))*step(1.4,s)*step(s,4.2);
      float top=ss(-.12,.02,vN0.y);up=mix(up,top,fin);if(s>5.05)up=max(up,ss(-.10,.02,abs(q.y-.05)-.10+rag));float m=vnoise(q.zy*vec2(1.7,3.4)+X)*.6+vnoise(q.zy*vec2(6.,11.))*.4;
      a=mix(vec3(.560,.560,.505)*(.86+.20*m),mix(vec3(.052,.058,.060),vec3(.142,.146,.138),m*.75+.25*vnoise(q.zy*vec2(3.,29.))),up);a=mix(a,a*1.55,ss(.72,.80,vnoise(vec2(q.z*2.1+q.y*9.,q.y*61.+X*17.)))*up*.35);a=mix(a,vec3(.030,.032,.034),fin*(1.-top)*ss(1.24,1.36,X+rag*.6));a*=.93+.14*vnoise(q.zy*47.+X*20.);
      float k=clamp(floor((s-1.255)/.088+.5),0.,4.),v=q.y+.05,d=s-1.255-k*.088-v*v;a*=1.-.72*ss(.012,.0,abs(d-.043))*ss(.30,.22,abs(q.y+.03))*step(.2,X)*step(1.24,s)*step(s,1.80);
      vec2 c=mat2(.93,.36,-.36,.93)*vec2(q.z-1.02,q.y-.21);float cut=ss(.0045,.001,abs(fract(c.y*17.+.18*sin(c.x*9.))-.5)/17.)*ss(.16,.10,abs(c.x+.02*sin(c.y*80.)))*step(abs(c.y),.085)*step(0.,q.x);a=mix(a,vec3(.30,.30,.29),cut*.8);
      float pore=ss(.70,.84,vnoise(vec2(q.z*150.,atan(q.x,q.y-.04)*26.)))*ss(.42,.30,s);a*=1.-.18*pore;h=vnoise(q.zy*vec2(120.,170.))*.0005-cut*.003-pore*.0008+vnoise(q.zy*vec2(5.,14.))*.003*ss(1.,2.,s);gloss=.42;
      if(vC.y<.5){a=mix(vec3(.30,.085,.070),vec3(.36,.15,.12),vnoise(q.xz*vec2(40.,14.)))*mix(1.,.35,ss(.62,.90,s));h=0.;gloss=.7;}a*=vC.x;`},
  snag: {most: 16, shape: snag, long: 1, nose: 0, bend: [0, 0, 1, 1],
    skin: `float t=atan(vN0.z,vN0.y)*1.6,l=distance(vP,cameraPosition),fine=ss(7.,1.5,l),along=q.x*3.2+q.z*2.1;vec2 k=vec2(along,t*3.);float r=vnoise(k*vec2(1.6,3.2))*.55+vnoise(k*vec2(4.,8.)+7.)*.30+vnoise(k*vec2(11.,19.))*.15,crack=ss(.44,.30,r),bare=ss(.60,.70,vnoise(vec2(q.x*2.3+vS*9.,t*.8)));
      a=mix(vec3(.060,.043,.027),vec3(.155,.118,.074),r);a=mix(a,vec3(.200,.160,.105)*(.75+.5*vnoise(k*vec2(1.2,26.))),bare*.8);a*=1.-.72*crack*(1.-bare);
      // Torn wood at the end, green slime on top, and the silt that has settled on whatever faces up.
      float torn=ss(-1.255,-1.30,q.x);a=mix(a,vec3(.215,.150,.080)*(.5+.8*vnoise(vec2(q.y*160.,q.z*160.))),torn);float up=ss(.15,.85,vN0.y),slime=up*ss(.38,.62,vnoise(q.xz*6.+vS*9.)+.25*(r-.5));a=mix(a,mix(vec3(.030,.048,.010),vec3(.085,.120,.028),r),slime*.85);a=mix(a,vec3(.150,.126,.078),up*ss(.55,.8,vnoise(q.xz*9.+3.))*.5);
      h=(r*.011-crack*.004*(1.-bare)+slime*.004)*fine*(1.-bare*.7);gloss=.12;`},
  mussel: {most: 40, shape: mussel, long: 1, nose: 0, bend: [0, 0, 1, 1], skin: `float r=length(vec2(q.y+.022,q.z+.012)),g=.5+.5*sin(r*1150.+vnoise(q.zy*90.)*2.);a=mix(vec3(.036,.032,.022),vec3(.105,.080,.042),g*.6+.4*vnoise(q.zy*120.));a=mix(a,vec3(.30,.29,.25),ss(.018,.004,r)*.7);a=mix(a,vec3(.060,.080,.026),ss(.5,.7,vnoise(q.zy*60.+vS*9.))*.5);h=-g*.0006;gloss=.35;`}
}
