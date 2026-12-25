// The shapes and skins of what swims in src/dive.js. Forward is +z and up is +y. Fish are one unit long and take their size from the place they get, the rest are in metres.
// A part's number says what it does: 0 the body, painted by its skin; 1 the lower jaw, painted the same; 2 something with a colour of its own; 3 the same on the lower jaw; 4 and 5 a paddle, left and right.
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
const tooth = (S, x, y, z, h, r, bone, colour = [.82, .80, .72]) => { const was = S.bone; S.bone = bone; S.loft([[x, y, z, r, r], [x * .97, y + h, z - .01, r * .12, r * .12]], 4, colour, {caps: false, side: [0, 0, 1]}); S.bone = was }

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
/** Six metres, from the nose to the fork of the tail. */
function shark() {
  const S = new Solid(), B = [[-2.86, 0, .03, .08], [-2.72, 0, .15, .10], [-2.45, .01, .12, .15], [-1.95, .02, .23, .27], [-1.25, .03, .41, .47], [-.4, .02, .60, .66], [.4, 0, .68, .74], [1.05, 0, .65, .67], [1.4, .06, .575, .52], [1.62, .12, .53, .40], [1.9, .145, .45, .315], [2.3, .13, .34, .205], [2.62, .11, .21, .140], [2.84, .09, .10, .078], [2.93, .085, .03, .028]], MAW = [.060, .016, .015], INK = [.012, .013, .015]
  S.loft(B.map(([z, y, rx, ry]) => [0, y, z, rx, ry]), 26, NONE)
  S.bone = 1; S.loft([[0, -.26, 1.22, .40, .26], [0, -.25, 1.6, .40, .185], [0, -.235, 1.95, .32, .125], [0, -.215, 2.22, .20, .080], [0, -.20, 2.34, .08, .035]], 18, NONE)
  S.bone = 2; S.loft([[0, -.18, 1.35, .33, .09], [0, -.13, 1.8, .325, .085], [0, -.085, 2.15, .245, .06], [0, -.06, 2.34, .10, .02]], 14, MAW); S.bone = 3; S.loft([[0, -.17, 1.35, .36, .07], [0, -.15, 1.8, .335, .055], [0, -.15, 2.15, .22, .04], [0, -.16, 2.28, .08, .012]], 14, MAW)
  for (let i = 0; i < 25; i++) { const a = (i / 24 - .5) * 2.7, big = .062 + .03 * cos(a); tooth(S, .335 * sin(a), -.165 + .05 * cos(a), 1.80 + .54 * cos(a), -big, .024, 2); if (i % 2) tooth(S, .285 * sin(a), -.175, 1.79 + .49 * cos(a), big * .85, .018, 3) }
  S.bone = 2; const at = z => { let i = 0; while (B[i + 1][0] < z) i++; const [p, q] = [B[i], B[i + 1]], t = (z - p[0]) / (q[0] - p[0]); return [1, 2, 3].map(k => p[k] + (q[k] - p[k]) * t) }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) { const z = 1.36 - k * .13, [y0, rx, ry] = at(z); S.loft([-.44, -.25, 0, .25, .42].map((v, i) => [s * (rx * sqrt(1 - v * v) + .002), y0 + ry * v, z - .05 * v * v - .02 * i, i % 4 ? .008 : .003, .008]), 5, INK, {side: [0, 0, 1]}) }
    const [y, rx] = at(2.28); S.ball(s * (rx - .012), y + .055, 2.28, .030, .046, .046, INK, 5, 10); S.loft([[s * .115, -.005, 2.66, .02, .006], [s * .145, .006, 2.62, .02, .006]], 5, INK, {side: [0, 0, 1]})
    fin(S, [s * .32, -.20, .86], [s * 1.78, -.78, .02], .42, .045, .070); fin(S, [s * .24, -.36, -1.0], [s * .58, -.60, -1.36], .18, .03, .024)
  }
  fin(S, [0, .58, .20], [0, 1.38, -.46], .54, .045, .060); fin(S, [0, .22, -1.84], [0, .42, -2.10], .11, .02, .016); fin(S, [0, -.18, -1.93], [0, -.38, -2.17], .11, .02, .016); fin(S, [0, 0, -2.66], [0, 1.10, -3.36], .27, .030, .046); fin(S, [0, 0, -2.68], [0, -.90, -3.20], .25, .030, .042)
  return S.geometry()
}
/** A saltwater crocodile of four and a half metres. */
function crocodile() {
  const S = new Solid(), MAW = [.30, .16, .11], top = [[-2.7, 0, .012, .03], [-2.3, 0, .045, .11], [-1.75, 0, .10, .15], [-1.2, 0, .17, .18], [-.65, 0, .28, .22], [-.1, 0, .40, .26], [.35, 0, .38, .25], [.65, .01, .28, .21], [.88, .03, .25, .17], [1.0, .055, .250, .130], [1.10, .055, .215, .100], [1.24, .042, .165, .072], [1.41, .036, .138, .058], [1.54, .044, .146, .062], [1.62, .036, .080, .036]]
  S.loft(top.map(([z, y, rx, ry]) => [0, y, z, rx, ry]), 20, NONE); S.bone = 1; S.loft([[0, -.055, .80, .21, .11], [0, -.052, .99, .225, .082], [0, -.047, 1.12, .185, .062], [0, -.042, 1.33, .135, .046], [0, -.038, 1.50, .118, .040], [0, -.034, 1.59, .060, .024]], 14, NONE)
  S.bone = 2; S.loft([[0, -.02, .93, .18, .025], [0, -.012, 1.18, .165, .022], [0, -.010, 1.49, .108, .014]], 8, MAW); S.bone = 3; S.loft([[0, -.012, .93, .18, .02], [0, -.014, 1.18, .150, .016], [0, -.012, 1.49, .090, .012]], 8, MAW)
  const wide = z => { let i = 0; while (top[i + 1][0] < z) i++; const [p, q] = [top[i], top[i + 1]], t = (z - p[0]) / (q[0] - p[0]); return [1, 2, 3].map(k => p[k] + (q[k] - p[k]) * t) }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 13; k++) { const z = 1.05 + k * .043, [y, rx] = wide(z), h = .020 + .018 * Math.abs(sin(k * 1.9)); tooth(S, s * rx * .97, y - .028, z, -h * 1.25, .0085, 2); if (k % 2) tooth(S, s * rx * .86, -.03, z + .015, h, .0075, 3) }
    S.bone = 0; S.ball(s * .105, .168, .985, .052, .042, .062, NONE, 5, 9); S.bone = 2; S.ball(s * .139, .175, 1.0, .018, .019, .023, [.42, .34, .07], 4, 8); S.ball(s * .1535, .175, 1.002, .005, .015, .0045, [.01, .01, .01], 3, 6); S.bone = 0; S.ball(s * .032, .100, 1.54, .022, .014, .022, NONE, 3, 7)
    for (const [z, r, out, back] of [[.42, .075, .30, .05], [-.52, .11, .26, -.10]]) { S.loft([[s * out, -.08, z, r, r], [s * (out + .22), -.13, z + back * .6, r * .85, r * .8], [s * (out + .38), -.20, z - back, r * .6, r * .55], [s * (out + .42), -.245, z + .10, r * .55, r * .32]], 9, NONE, {side: [0, 0, 1]}); for (let t = -1; t <= 1; t++) S.loft([[s * (out + .42) + t * .035, -.25, z + .10, .020, .016], [s * (out + .43) + t * .075, -.262, z + .25, .007, .006]], 5, NONE) }
  }
  // The armour: rows of keeled plates down the back, that run together into one crest and then two along the tail.
  for (let z = .52; z > -2.55; z -= .092) { const [y, rx, ry] = wide(z), h = z < -1.3 ? .052 + .012 * sin(z * 9) : .020; for (const u of z > -.75 ? [.12, .36, .60, -.12, -.36, -.60] : z > -1.7 ? [.28, -.28] : [0]) S.loft([[rx * u, y + ry * sqrt(1 - u * u) - .012, z, .050, z < -.75 ? .013 : .026], [rx * u * 1.04, y + ry * sqrt(1 - u * u) + h * (1 - Math.abs(u) * .4), z - .040, .014, .005]], 6, NONE, {side: [0, 0, 1]}) }
  return S.geometry()
}
/** A branch that fell in years ago. */
function snag() { const S = new Solid(); S.loft([[-1.3, .02, .1, .085, .08], [-.6, .08, 0, .075, .07], [.1, .12, .08, .060, .058], [.8, .26, -.02, .040, .038], [1.3, .46, .06, .016, .015]], 9, NONE, {side: [0, 0, 1]}); S.loft([[-.1, .1, .06, .04, .04], [.2, .34, .38, .026, .026], [.34, .62, .62, .010, .010]], 7, NONE, {side: [0, 1, 0]}); S.loft([[.5, .2, .02, .028, .028], [.62, .34, -.34, .016, .016], [.86, .42, -.58, .006, .006]], 6, NONE, {side: [0, 1, 0]}); return S.geometry() }

// How each goes: how long it is and where its nose lies along z; how far it bends, how much of that at the head, how the bend grows toward the tail and how many waves are in it; and where the lower jaw hangs.
// `skin` paints it: it gets the place on the body as q, a number of its own as vS, and sets the colour a and how much it shines.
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
  crocodile: {most: 1, shape: crocodile, long: 4.32, nose: 1.62, bend: [.085, .02, 2.2, 3.9], jaw: [.0, .88],
    skin: 'float m=vnoise(q.xz*vec2(7.,5.))*.6+vnoise(q.xz*23.)*.4,scale=vnoise(q.zx*vec2(34.,42.))*.5+vnoise(q.zy*vec2(38.,44.))*.5;a=mix(vec3(.062,.064,.034),vec3(.175,.160,.085),smoothstep(.30,.70,m))*(.62+.76*scale);a=mix(a,vec3(.030,.030,.020),smoothstep(.25,.8,sin(q.z*7.3+1.))*smoothstep(.6,-.6,q.z)*.65);a=mix(a,vec3(.50,.45,.31)*(.8+.4*scale),smoothstep(-.035,-.12,q.y+.03*m)*step(abs(q.x),.42));gloss=.30;'},
  shark: {most: 1, shape: shark, long: 6, nose: 2.93, bend: [.060, .05, 2.3, 3.1], jaw: [-.14, 1.30],
    skin: `float line=-.13+.10*vnoise(vec2(q.z*1.7,3.))+.05*vnoise(q.zy*vec2(6.,9.))+.16*smoothstep(1.9,2.8,q.z)-.10*smoothstep(-1.2,-2.4,q.z),up=smoothstep(-.022,.022,q.y-line);if(abs(q.x)>.70)up=smoothstep(-.35,-.15,vN0.y)*.0+step(0.,vN0.y);
      a=mix(vec3(.60,.60,.56),mix(vec3(.105,.115,.120),vec3(.150,.160,.160),vnoise(q.zy*vec2(2.1,3.))),up);a*=.90+.2*vnoise(q.zy*31.);float scar=smoothstep(.012,.004,abs(q.y-.22-.35*(q.z-.9)))*step(abs(q.z-.95),.24)+smoothstep(.010,.003,abs(q.y-.12-.30*(q.z-.95)))*step(abs(q.z-1.0),.18);a=mix(a,vec3(.34,.34,.33),scar*.6);gloss=.30;`},
  snag: {most: 16, shape: snag, long: 1, nose: 0, bend: [0, 0, 1, 1], skin: 'float m=vnoise(q.xz*vec2(5.,28.))*.6+vnoise(q.xy*vec2(9.,40.))*.4;a=mix(vec3(.040,.030,.020),vec3(.115,.085,.052),m);a=mix(a,vec3(.060,.085,.026),smoothstep(.1,.8,vN0.y)*smoothstep(.35,.6,vnoise(q.xz*6.+vS*9.))*.8);'}
}
