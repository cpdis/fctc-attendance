// The shapes and skins of what swims in src/dive.js. Forward is +z and up is +y. Fish are one unit long and take their size from the place they get, the rest are in metres.
// A part's number says what it does: 0 the body, painted by its skin; 2 something with a colour of its own; 3 an eye with a painting of its own; 4 and 5 a paddle, left and right.
import * as THREE from 'three'
import {unzlibSync} from 'fflate'
import bin from '../data/beasts.bin'
import {Solid} from './solid.js'

const {sin, cos, sqrt, PI} = Math, NONE = [1, 1, 1]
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
  for (const s of [-1, 1]) { fin(S, [0, s * .01, -.37], [0, s * tail, -.52], .035, .05, .006); S.bone = 2; S.ball(s * wide * .62, deep * .16, .39, .012, eye * .8, eye * .8, [.02, .02, .02], 4, 7); S.bone = 0; fin(S, [s * wide * .8, -deep * .35, .22], [s * (wide * .8 + .07), -deep * .55, .10], .03, .02, .004) }
  for (const [z0, z1, h, dir] of [[...back, 1], [...under, -1]]) fin(S, [0, dir * deep * .72, (z0 + z1) / 2], [0, dir * (deep * .8 + h), (z0 + z1) / 2 - .06], Math.abs(z0 - z1) / 2, Math.abs(z0 - z1) * .22, .006)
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
function turtle() {
  const S = new Solid(), K = [.056, .056, .040]; S.loft([[0, 0, -.165, .03, .012], [0, .012, -.14, .085, .034], [0, .020, -.05, .108, .052], [0, .020, .05, .098, .050], [0, .012, .13, .062, .032], [0, .004, .155, .03, .014]], 18, NONE); S.bone = 2
  S.loft([[0, 0, .13, .030, .022], [.004, .004, .20, .023, .019], [.010, .012, .28, .021, .017], [.012, .020, .335, .020, .016], [.012, .022, .36, .030, .018], [.012, .020, .395, .026, .014], [.012, .018, .418, .010, .006]], 11, K); for (const s of [-1, 1]) S.ball(.012 + s * .019, .031, .390, .006, .006, .006, [.55, .45, .12], 4, 6)
  for (const s of [-1, 1]) { fin(S, [s * .070, 0, .095], [s * .185, -.012, .060], .024, .026, .012, s < 0 ? 4 : 5, K); fin(S, [s * .065, 0, -.105], [s * .165, -.012, -.180], .028, .032, .012, s < 0 ? 5 : 4, K) } S.loft([[0, 0, -.16, .012, .008], [0, -.004, -.20, .002, .002]], 5, K); return S.geometry()
}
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
/** A branch that fell in years ago. */
function snag() { const S = new Solid(); S.loft([[-1.3, .02, .1, .085, .08], [-.6, .08, 0, .075, .07], [.1, .12, .08, .060, .058], [.8, .26, -.02, .040, .038], [1.3, .46, .06, .016, .015]], 9, NONE, {side: [0, 0, 1]}); S.loft([[-.1, .1, .06, .04, .04], [.2, .34, .38, .026, .026], [.34, .62, .62, .010, .010]], 7, NONE, {side: [0, 1, 0]}); S.loft([[.5, .2, .02, .028, .028], [.62, .34, -.34, .016, .016], [.86, .42, -.58, .006, .006]], 6, NONE, {side: [0, 1, 0]}); return S.geometry() }

// How each goes: how long it is and where its nose lies along z; how far it bends, how much of that at the head, how the bend grows toward the tail and how many waves are in it; and where the lower jaw hangs: y and z of its joint, and how far open it was modelled.
// `skin` paints it: it gets the place on the body as q, a number of its own as vS, and sets the colour a, how much it shines and how high it stands there, h, in metres.
export const BEASTS = {
  minnow: {most: 54, shape: () => fish({deep: .080, wide: .050, tail: .085, back: [-.10, -.22, .065], under: [-.08, -.22, .055]}), long: 1, nose: .5, bend: [.085, .12, 1.7, 5.6],
    skin: 'float up=smoothstep(-.03,.045,q.y);a=mix(vec3(.60,.60,.50),vec3(.150,.135,.060),up);a=mix(a,vec3(.070,.055,.025),smoothstep(.35,.8,sin(q.z*74.+vS*6.))*smoothstep(.40,.28,q.z)*smoothstep(-.055,.01,q.y)*.55);a=mix(a,vec3(.10,.09,.05),step(q.z,-.41)*.6);gloss=.85*(1.-up*.6);'},
  perch: {most: 24, shape: () => fish({deep: .165, wide: .070, peak: .16, tail: .10, back: [.18, -.22, .085], under: [-.04, -.24, .075], eye: .062}), long: 1, nose: .5, bend: [.060, .08, 1.9, 4.6],
    skin: 'float m=vnoise(q.zy*vec2(26.,34.)+vS*40.);a=mix(vec3(.46,.235,.055),vec3(.235,.185,.060),smoothstep(-.09,.03,q.y));a=mix(a,vec3(.060,.050,.028),smoothstep(.52,.80,m)*.8*smoothstep(-.13,-.02,q.y));a=mix(a,vec3(.045,.030,.022),smoothstep(.15,.19,abs(q.y))*.8);a=mix(a,vec3(.02),smoothstep(.030,.018,length(q.zy-vec2(-.36,0.))));gloss=.45;'},
  nightfish: {most: 4, shape: () => fish({deep: .125, wide: .088, peak: .24, tail: .085, back: [.12, -.24, .060], under: [-.06, -.24, .050], eye: .040}), long: 1, nose: .5, bend: [.050, .06, 1.9, 4.6],
    skin: 'float m=vnoise(q.zy*vec2(19.,23.)+vS*40.)*.45+vnoise(q.zy*47.)*.3+vnoise(q.zy*113.)*.25;a=mix(vec3(.075,.050,.046),vec3(.190,.140,.100),smoothstep(.22,.80,m));a=mix(a,vec3(.26,.20,.14),smoothstep(-.03,-.10,q.y)*.6);gloss=.25;'},
  cobbler: {most: 2, shape: cobbler, long: 1, nose: .5, bend: [.085, .10, 1.4, 6.2],
    skin: 'float m=vnoise(q.zx*vec2(17.,26.)+vS*40.)*.4+vnoise(q.zy*52.)*.35+vnoise(q.zx*131.)*.25;a=mix(vec3(.056,.046,.033),vec3(.155,.122,.078),smoothstep(.22,.82,m));a=mix(a,vec3(.33,.28,.20),smoothstep(-.02,-.065,q.y)*smoothstep(-.1,.1,q.z));gloss=.35;'},
  snake: {most: 2, shape: snake, long: 1, nose: .5, bend: [.070, .22, .8, 14],
    skin: 'float s=.5-q.z,k=smoothstep(-.25,.25,sin(s*190.)+.52);a=mix(vec3(.230,.165,.050),vec3(.026,.026,.026),max(k,smoothstep(.06,.03,s)));a=mix(a,vec3(.42,.31,.11),smoothstep(-.004,-.011,q.y));a*=.85+.3*vnoise(vec2(s*620.,atan(q.x,q.y)*7.));gloss=.6;'},
  turtle: {most: 1, shape: turtle, long: .6, nose: .42, bend: [0, 0, 1, 1],
    skin: 'float c=smoothstep(.030,.004,abs(q.x))+smoothstep(.006,.0,abs(abs(q.x)-.060)-.002);vec2 g=abs(fract(q.zx*vec2(14.,1.))-.5);float seam=smoothstep(.46,.49,g.x);a=vec3(.052,.040,.026)*(1.-.45*seam)*(.8+.5*vnoise(q.xz*90.));a=mix(a,vec3(.42,.36,.20),smoothstep(.004,-.006,q.y));gloss=.30+c*0.;'},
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
    skin: `float s=3.-q.z,X=abs(q.x),rag=vnoise(vec2(q.z*2.3,3.))*.10+vnoise(q.zy*vec2(9.,13.))*.050+vnoise(q.zy*31.)*.022,line=mix(-.055,-.095,ss(.3,1.1,s))-.075*ss(1.4,2.4,s)-.08*exp(-pow((s-1.95)/.34,2.))+.10*ss(3.0,4.4,s)-.085+rag,up=ss(-.010,.010,q.y-line),fin=ss(.0,.05,X-mix(.505,.545,ss(1.5,2.0,s))*sqrt(max(0.,1.-q.y*q.y*3.6)))*step(1.4,s)*step(s,4.2);
      float top=ss(-.12,.02,vN0.y);up=mix(up,top,fin);if(s>5.05)up=max(up,ss(-.10,.02,abs(q.y-.05)-.10+rag));float m=vnoise(q.zy*vec2(1.7,3.4)+X)*.6+vnoise(q.zy*vec2(6.,11.))*.4;
      a=mix(vec3(.560,.560,.515)*(.90+.16*m),mix(vec3(.066,.074,.078),vec3(.128,.136,.134),m),up);a=mix(a,vec3(.030,.032,.034),fin*(1.-top)*ss(1.24,1.36,X+rag*.6));a*=.93+.14*vnoise(q.zy*47.+X*20.);
      float k=clamp(floor((s-1.255)/.088+.5),0.,4.),v=q.y+.05,d=s-1.255-k*.088-v*v;a*=1.-.72*ss(.012,.0,abs(d-.043))*ss(.30,.22,abs(q.y+.03))*step(.2,X)*step(1.24,s)*step(s,1.80);
      vec2 c=mat2(.93,.36,-.36,.93)*vec2(q.z-1.02,q.y-.21);float cut=ss(.0045,.001,abs(fract(c.y*17.+.18*sin(c.x*9.))-.5)/17.)*ss(.16,.10,abs(c.x+.02*sin(c.y*80.)))*step(abs(c.y),.085)*step(0.,q.x);a=mix(a,vec3(.30,.30,.29),cut*.8);
      float pore=ss(.70,.84,vnoise(vec2(q.z*150.,atan(q.x,q.y-.04)*26.)))*ss(.42,.30,s);a*=1.-.18*pore;h=vnoise(q.zy*vec2(120.,170.))*.0005-cut*.003-pore*.0008+vnoise(q.zy*vec2(5.,14.))*.003*ss(1.,2.,s);gloss=.42;
      if(vC.y<.5){a=mix(vec3(.30,.085,.070),vec3(.36,.15,.12),vnoise(q.xz*vec2(40.,14.)))*mix(1.,.35,ss(.62,.90,s));h=0.;gloss=.7;}a*=vC.x;`},
  snag: {most: 16, shape: snag, long: 1, nose: 0, bend: [0, 0, 1, 1], skin: 'float m=vnoise(q.xz*vec2(5.,28.))*.6+vnoise(q.xy*vec2(9.,40.))*.4;a=mix(vec3(.040,.030,.020),vec3(.115,.085,.052),m);a=mix(a,vec3(.060,.085,.026),smoothstep(.1,.8,vN0.y)*smoothstep(.35,.6,vnoise(q.xz*6.+vS*9.))*.8);'}
}
