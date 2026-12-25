// The branch drain with its blue footbridge, the Wildlife Centre, its car park and shelter, and the boardwalk through the flooded paperbarks.
// Shapes, sizes and colours are read by eye from the club's photographs and from the street. Places come from the map.
import * as THREE from 'three'
import {decks, floor, height, lap, lerp, noise, onDeck, random, reeds, sides, smooth, trail, trees, wet} from '../world.js'
import {material, OUT} from '../light.js'
import {Timber, flatDepth, timberMaterial} from '../bridge.js'
import {Solid, solidMaterial} from '../solid.js'
import {Batch, geometry} from '../forest.js'
import {meshes} from '../grow.js'
import {Beds, blades, clump, shades} from '../plants.js'

/** The boardwalk, as a detour from the trail. */
let side = null
const V = (x, y, z) => new THREE.Vector3(x, y, z), rad = Math.PI / 180
const PLAIN = 0, BOARDS = 1, IRON = 2, GLASS = 3, PAINT = 4, STONE = 5

/** Flat faces with a colour and a kind of surface each, so that everything built here is drawn in one go. */
class Built {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.k = []; this.i = [] }
  /** A flat outline. The first side runs along the surface: boards stand across it and iron ribs run away from it. */
  face(pts, tone, kind = PLAIN) {
    const P = pts.map(p => V(...p)), x = P[1].clone().sub(P[0]).normalize(), n = x.clone().cross(P[P.length - 1].clone().sub(P[0])).normalize(), y = n.clone().cross(x), o = this.p.length / 3, q = V(0, 0, 0)
    for (const p of P) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(...tone); q.copy(p).sub(P[0]); this.u.push(q.dot(x), q.dot(y)); this.k.push(kind) }
    for (let i = 2; i < P.length; i++) this.i.push(o, o + i - 1, o + i); return this
  }
  /** A box on a frame `at(a, y, b)`, from one corner to the other. */
  box(at, a0, a1, y0, y1, b0, b1, tone, kind = PLAIN, top = PLAIN) {
    const q = (a, b, c, d, k) => this.face([a, b, c, d].map(e => at(...e)), tone, k)
    q([a0, y0, b1], [a1, y0, b1], [a1, y1, b1], [a0, y1, b1], kind); q([a1, y0, b0], [a0, y0, b0], [a0, y1, b0], [a1, y1, b0], kind); q([a1, y0, b1], [a1, y0, b0], [a1, y1, b0], [a1, y1, b1], kind); q([a0, y0, b0], [a0, y0, b1], [a0, y1, b1], [a0, y1, b0], kind)
    q([a0, y1, b1], [a1, y1, b1], [a1, y1, b0], [a0, y1, b0], top); q([a0, y0, b0], [a1, y0, b0], [a1, y0, b1], [a0, y0, b1], top); return this
  }
  /** A round bar between two points. */
  bar(a, b, r0, r1, tone, sides = 8) {
    const A = V(...a), B = V(...b), t = B.clone().sub(A).normalize(), u = (Math.abs(t.y) > .9 ? V(1, 0, 0) : V(0, 1, 0)).cross(t).normalize(), w = t.clone().cross(u), o = this.p.length / 3
    for (const [e, r] of [[A, r0], [B, r1]]) for (let i = 0; i < sides; i++) { const g = i / sides * Math.PI * 2, n = u.clone().multiplyScalar(Math.cos(g)).addScaledVector(w, Math.sin(g)); this.p.push(e.x + n.x * r, e.y + n.y * r, e.z + n.z * r); this.n.push(n.x, n.y, n.z); this.c.push(...tone); this.u.push(0, 0); this.k.push(PLAIN) }
    for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; this.i.push(o + i, o + j, o + j + sides, o + i, o + j + sides, o + i + sides) }
    const c = this.p.length / 3; this.p.push(B.x, B.y, B.z); this.n.push(t.x, t.y, t.z); this.c.push(...tone); this.u.push(0, 0); this.k.push(PLAIN); for (let i = 0; i < sides; i++) this.i.push(c, o + sides + i, o + sides + (i + 1) % sides); return this
  }
  /** A roof that slopes on all four sides, with its gutter and ridge caps. */
  hip(at, a0, a1, b0, b1, eaves, ridge, tone, trim) {
    const m = (b0 + b1) / 2, h = Math.min((b1 - b0) / 2, (a1 - a0) / 2), r0 = [a0 + h, ridge, m], r1 = [a1 - h, ridge, m], A = [a0, eaves, b0], B = [a1, eaves, b0], C = [a1, eaves, b1], D = [a0, eaves, b1], f = q => q.map(e => at(...e))
    this.face(f([D, C, r1, r0]), tone, IRON).face(f([B, A, r0, r1]), tone, IRON).face(f([C, B, r1]), tone, IRON).face(f([A, D, r0]), tone, IRON)
    const lid = tone.map(v => v * .86); for (const [p, q] of [[A, r0], [D, r0], [B, r1], [C, r1], [r0, r1]]) if (Math.hypot(p[0] - q[0], p[2] - q[2]) > .1) this.bar(at(p[0], p[1] + .02, p[2]), at(q[0], q[1] + .02, q[2]), .075, .075, lid, 6)
    const t = .06; for (const [x0, x1, z0, z1] of [[a0 - t, a1 + t, b1, b1 + t], [a0 - t, a1 + t, b0 - t, b0], [a0 - t, a0, b0, b1], [a1, a1 + t, b0, b1]]) this.box(at, x0, x1, eaves - .2, eaves + .03, z0, z1, trim)
    return this
  }
  /** A window or a glass door on a wall that faces +b or -b (or ±a when `turn` is set), in a thin frame. */
  glass(at, a0, a1, y0, y1, b, out, trim, panes = 1, turn = false) {
    const T = turn ? (a, y, q) => at(q, y, a) : at, e = out * .03; this.box(T, a0 - .06, a1 + .06, y0 - .06, y1 + .06, Math.min(b, b + e), Math.max(b, b + e), trim)
    for (let i = 0; i < panes; i++) { const l = lerp(a0, a1, i / panes) + .03, r = lerp(a0, a1, (i + 1) / panes) - .03, z = b + e * 1.4, q = [[l, y0, z], [r, y0, z], [r, y1, z], [l, y1, z]]; this.face((out > 0) !== turn ? q.map(v => T(...v)) : [q[1], q[0], q[3], q[2]].map(v => T(...v)), [.02, .022, .022], GLASS) } return this
  }
  geometry() { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', this.p, 3], ['normal', this.n, 3], ['tone', this.c, 3], ['uv', this.u, 2], ['kind', this.k, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(this.i); return g }
}
const builtMaterial = () => material({
  side: THREE.DoubleSide, vertex: 'in vec3 tone;in float kind;out vec3 vP,vN,vC;out vec2 vUv;flat out float vK;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=mat3(modelMatrix)*normal;vC=tone;vUv=uv;vK=kind;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
  fragment: /* glsl */`in vec3 vP,vN,vC;in vec2 vUv;flat in float vK;void main(){if(vP.y<clipY)discard;
    vec3 n=normalize(vN),a=vC,v=cameraPosition-vP;if(dot(n,v)<0.)n=-n;float gloss=.10,w=max(fwidth(vUv.x),1e-4);
    vec3 X=dFdx(vP)*dFdy(vUv.y)-dFdy(vP)*dFdx(vUv.y);X/=max(length(X),1e-6);if(dFdx(vUv.x)*dFdy(vUv.y)-dFdy(vUv.x)*dFdx(vUv.y)<0.)X=-X; // along the surface
    float grime=texture(tNoise,vec2(vUv.x*.21,vUv.y*.05)+vP.xz*.013).a;
    if(vK<.5)a*=.9+.2*vnoise(vP.xz*31.+vP.y*23.);
    else if(vK<1.5){ // boards on end, with a dark gap between them that closes before it is finer than a pixel
      float u=vUv.x/.15,f=fract(u),fine=smoothstep(.5,.16,w/.15);a*=(1.+(hash1(vec2(floor(u),7.))-.5)*.5*fine)*(.75+.5*grime);a*=mix(.86,smoothstep(.0,.09,f)*smoothstep(1.,.91,f)*.8+.2,fine);
      a*=.85+.3*mix(.5,texture(tNoise,vec2(vUv.x*2.1,vUv.y*.11)).b,fine);gloss=.05;}
    else if(vK<2.5){ // ribbed iron: square ribs, streaked by rain
      float u=vUv.x/.19,f=fract(u),fine=smoothstep(.55,.2,w/.19),rise=smoothstep(.0,.10,f)-smoothstep(.26,.36,f),slope=(smoothstep(.0,.05,f)*smoothstep(.12,.07,f)-smoothstep(.26,.31,f)*smoothstep(.38,.33,f));
      a*=mix(1.,.90+.18*rise,fine)*(.78+.44*grime);n=normalize(n-X*slope*.75*fine);gloss=.06;}
    else if(vK<3.5){vec3 d=normalize(-v),r=reflect(d,n);float fr=.05+.95*pow(max(1.-abs(dot(d,n)),0.),5.);float lawn=smoothstep(.0,-.12,r.y),sky=smoothstep(.10,.26,r.y+(texture(tNoise,r.xz*.7+r.y).a-.5)*.3); // it shows the trees across the lawn, and sky only above them
      vec3 seen=mix(mix(vec3(.030,.038,.024),vec3(.07,.09,.03),lawn)*(horizon+.4),skyBase(vec3(r.x,abs(r.y),r.z)),sky),col=mix(a*(.35+.65*skyVis(vP)),seen,clamp(fr+.22,0.,1.));${OUT}return;}
    else if(vK<4.5){float worn=texture(tNoise,vP.xz*.9).b*.6+texture(tNoise,vP.xz*.23).r*.4;a=mix(vec3(.075),a,smoothstep(.22,.42,worn));}
    else a*=.72+.5*texture(tNoise,vP.xz*.31+vP.y*.4).g*1.1;
    vec3 col=shade(a,n,vP,1.,0.,gloss);${OUT}}`
})
/** Railings and wire that would be far too many bars to build. How much of each pixel they cover is worked out, so they thin to a haze and never sparkle. */
const barsMaterial = () => material({
  side: THREE.DoubleSide, alphaToCoverage: true, vertex: 'in vec3 tone;in float kind;out vec3 vP,vN,vC;out vec2 vUv;flat out float vK;void main(){vP=position;vN=normal;vC=tone;vUv=uv;vK=kind;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
  fragment: /* glsl */`in vec3 vP,vN,vC;in vec2 vUv;flat in float vK;
    float bars(float u,float pitch,float r,float side,out float off){float f=(fract(u/pitch)-.5)*pitch,w=max(fwidth(u),1e-4),h=min(r/side,pitch*.5);off=clamp(f/h,-1.,1.);return mix(clamp((h-abs(f))/w+.5,0.,1.),min(1.,2.*h/pitch),smoothstep(.35,.8,w/pitch));}
    void main(){if(vP.y<clipY)discard;vec3 n=normalize(vN),d=normalize(cameraPosition-vP);if(dot(n,d)<0.)n=-n;float o,p,a;
      vec3 up=vec3(0.,1.,0.),along=normalize(cross(up,n));float side=max(.12,sqrt(1.-pow(dot(d,along),2.)/max(1e-4,1.-d.y*d.y)));
      if(vK<.5){a=bars(vUv.x,.108,.0085,side,o);n=normalize(n*sqrt(max(.0,1.-o*o))+along*o);}
      else{float b;a=bars(vUv.x+vUv.y,.075,.0019,.75,o);b=bars(vUv.x-vUv.y,.075,.0019,.75,p);a=a+b-a*b;}
      a+=(hash1(gl_FragCoord.xy)-.5)*.16*step(.02,a);if(a<.06)discard;vec3 col=shade(vC,n,vP,1.,0.,.3);col=hazed(col,vP);outColor=vec4(film(col),clamp(a,0.,1.));}`
})
/** Green weed that floats in from the edges and gathers along the boards. */
const weedMaterial = () => material({
  alphaToCoverage: true, vertex: 'out vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
  fragment: /* glsl */`in vec3 vP;void main(){vec2 p=vP.xz;float w=texture(tPlace,mapUV(vP)).b*25.5-12.75;if(w>.25)discard;
    float big=texture(tNoise,p*.019+.13).a*.62+texture(tNoise,p*.083).r*.38,fine=texture(tNoise,p*.71).b,s=big+(fine-.5)*.16+.17*smoothstep(-2.6,-.4,w)-.60,k=max(fwidth(s),.012),a=clamp(s/k+.5,0.,1.);if(a<.08)discard;
    vec3 c=mix(vec3(.060,.085,.018),vec3(.150,.185,.045),fine*.7+texture(tNoise,p*3.1).g*.45);vec3 col=shade(c,vec3(0.,1.,0.),vP,1.,.15,.12);col=hazed(col,vP);outColor=vec4(film(col),a);}`
})

// ---------------------------------------------------------------- the boards
/** A line moved sideways, with its corners mitred. +1 is the right-hand side as you walk along it. */
const beside = (P, off) => P.map((p, i) => {
  const d = [[i - 1, i], [i, i + 1]].filter(([a, b]) => a >= 0 && b < P.length).map(([a, b]) => { const x = P[b][0] - P[a][0], z = P[b][1] - P[a][1], l = Math.hypot(x, z); return [-z / l, x / l] }), n = d.reduce((s, e) => [s[0] + e[0], s[1] + e[1]], [0, 0]), l = Math.hypot(...n), k = l / d.length
  return [p[0] + n[0] / l * off / k, p[1] + n[1] / l * off / k]
})
/** Posts that lean out, a wide top rail to rest your arms on, a middle rail inside, and a low kerb along the edge. `cut` leaves room at each end for a way through. */
function railing(T, P, hand, y, half, cut = [0, 0]) {
  const at = off => beside(P, hand * off), foot = at(half + .06), top = at(half + .20), rest = at(half + .17), mid = at(half + .055), kerb = at(half - .07), last = P.length - 2
  for (let i = 0; i <= last; i++) {
    const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]), t0 = i ? 0 : cut[0] / l, t1 = i < last ? 1 : 1 - cut[1] / l, n = Math.max(1, Math.round(l * (t1 - t0) / 1.95)), on = (L, t) => [lerp(L[i][0], L[i + 1][0], t), lerp(L[i][1], L[i + 1][1], t)], u = [P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]].map(v => v / l), rail = (L, a, b, h, w, k, tone) => { const p = on(L, a), q = on(L, b); T.beam([p[0], h, p[1]], [q[0], h, q[1]], w, k, [0, 1, 0], tone) }
    for (let j = i && !(cut[0] && i === 0) ? 1 : 0; j <= n; j++) { const t = lerp(t0, t1, j / n), a = on(foot, t), b = on(top, t); T.beam([a[0], y - .34, a[1]], [b[0], y + 1.03, b[1]], .095, .095, [u[0], 0, u[1]], .9) }
    const m = Math.max(1, Math.round(n / 2)); for (let j = 0; j < m; j++) { const a = lerp(t0, t1, j / m), b = lerp(t0, t1, (j + 1) / m); rail(rest, a, b, y + 1.055, .145, .042, 1.12); rail(mid, a, b, y + .56, .04, .12, 1); rail(kerb, a, b, y + .05, .085, .085, .95) }
  }
}
function boards(T, P, width, y, skip = 0) {
  const L = beside(P, -width / 2), R = beside(P, width / 2), A = beside(P, -width * .36), B = beside(P, width * .36), Q = random(17)
  for (let i = 0; i < P.length - 1; i++) {
    const l = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]), n = Math.round((l - (i ? 0 : skip)) / .146), mix = (E, t) => [lerp(E[i][0], E[i + 1][0], t), lerp(E[i][1], E[i + 1][1], t)]
    for (let j = 0; j < n; j++) { const t = lerp(i ? 0 : skip / l, 1, (j + .5) / n), a = mix(L, t), b = mix(R, t), h = y - .02 + (Q() - .5) * .006, e = (Q() - .5) * .03; T.beam([lerp(a[0], b[0], -.01 + e), h, lerp(a[1], b[1], -.01 + e)], [lerp(a[0], b[0], 1.01 + e), h + (Q() - .5) * .006, lerp(a[1], b[1], 1.01 + e)], .137, .04) }
    for (const E of [A, P, B]) T.beam([E[i][0], y - .14, E[i][1]], [E[i + 1][0], y - .14, E[i + 1][1]], .07, .19, [0, 1, 0], .5)
    const m = Math.max(1, Math.round(l / 3.6)); for (let j = 0; j < m; j++) { const t = (j + .5) / m, a = mix(A, t), b = mix(B, t); T.beam([lerp(a[0], b[0], -.14), y - .3, lerp(a[1], b[1], -.14)], [lerp(a[0], b[0], 1.14), y - .3, lerp(a[1], b[1], 1.14)], .09, .14, [0, 1, 0], .5); for (const [x, z] of [a, b]) if (height(x, z) < y - .3) T.post(x, z, -1.1, y - .28, .085, .55) }
  }
}

/** A clipped hedge between the trail and the drive: the leaves of the trees, packed into a low bank. */
function hedge(forest, tex, here, shade, from, to, off) {
  const R = random(77), sk = {kind: 2, seed: 77, wood: [], dead: [], centre: [0, -.4, 0], tips: Array.from({length: 120}, () => { const a = R() * Math.PI, y = Math.sin(a) * (1.0 + R() * .35), z = Math.cos(a) * 1.05, k = .82 + R() * .2; return {p: [(R() - .5) * 3.4, .25 + y * k, z * k], d: [(R() - .5) * .6, Math.sin(a) * .8 + .15, Math.cos(a)]} })}
  const g = geometry(meshes(sk, tex.atlas.userData.cut).leaf), n = Math.ceil((to - from) / 1.35), sets = [forest.materials.leaves, forest.materials.dl].map(m => new Batch(g, m, n))
  for (let i = 0; i < n; i++) { const s = from + i * 1.35, [x, z] = trail.at(s), h = trail.heading(s), X = x + Math.cos(h) * off, Z = z + Math.sin(h) * off; for (const b of sets) b.push(X, height(X, Z) - .12, Z, Math.PI / 2 - h + (i % 2) * Math.PI, .70 + R() * .10, .45 + R() * .5, 1) }
  sets.forEach((b, k) => { b.flush(); (k ? shade : here).add(b.mesh) })
}

/** Bulrushes close to the boards, where a sparse bed would show the mud between its stems. The deck looks down on the solid heart of each bed, so tips stand on that too. */
function rushes(P, here) {
  const R = random(31), front = [], heart = [], taken = new Set(), spots = []; P.slice(1).forEach((p, i) => { const q = P[i], l = Math.hypot(p[0] - q[0], p[1] - q[1]); for (let s = 0; s < l; s += .5) spots.push([lerp(q[0], p[0], s / l), lerp(q[1], p[1], s / l)]) })
  for (let i = 0; i < 40000; i++) {
    const [a, b] = spots[Math.floor(R() * spots.length)], g = R() * 6.283, d = 1.4 + R() * 27, x = a + Math.cos(g) * d, z = b + Math.sin(g) * d, r = reeds(x, z), k = Math.round(x * 1.25) + ',' + Math.round(z * 1.25)
    if (r < -.7 || taken.has(k) || onDeck(x, z, .55, .6)) continue; taken.add(k); if (noise(x * .3, z * .3) < (r < 3 ? .24 : .1)) continue
    const t = R(), up = smooth(3.4, 7.5, r); if (r < 4) front.push([x, Math.max(-.3, height(x, z)) - .05, z, R() * 6.283, (.62 + R() * .46) * (r < 0 ? .8 : 1), t]); else heart.push([x, lerp(0, 1.15, up) + noise(x * .21, z * .21) * .5 * up, z, R() * 6.283, .75 + R() * .4, t])
  }
  const look = wide => blades(shades([.03, .03, .014], [.13, .155, .05], [.30, .235, .10]), wide, 23, 34); return [new Beds(clump(24, 2.05, .42, .0075, 9, .12), look(.0075), front, here, 34, 2.8), new Beds(clump(13, 1.25, .62, .010, 10, .22), look(.010), heart, here, 34, 1.8)]
}

// ---------------------------------------------------------------- things to spot
/** A great egret, standing 0.95 m. The neck and head are apart from the body, so that it can lean out and look. */
function egretShape() {
  const W = [.78, .78, .74], K = [.022, .021, .02], body = new Solid(), neck = new Solid()
  body.loft([[0, .455, -.31, .012, .006], [0, .47, -.20, .055, .035], [0, .52, -.04, .088, .078], [0, .575, .10, .062, .062], [0, .61, .165, .034, .036]], 14, W); for (const s of [-1, 1]) { body.loft([[s * .035, .47, -.27, .012, .02], [s * .068, .52, -.10, .03, .07], [s * .06, .56, .06, .022, .05]], 9, W.map(v => v * .94)); body.loft([[s * .032, .50, -.02, .013, .013], [s * .034, .26, -.035, .0075, .0075], [s * .034, .245, -.035, .010, .010], [s * .034, .0, .0, .006, .006]], 6, K); body.loft([[s * .034, .004, -.03, .004, .004], [s * .034, .004, .075, .003, .003]], 5, K) }
  neck.loft([[0, 0, 0, .040, .040], [0, .055, .050, .031, .033], [0, .125, .062, .024, .026], [0, .20, .022, .020, .021], [0, .265, -.018, .018, .019], [0, .325, -.004, .017, .018], [0, .365, .035, .020, .019], [0, .372, .075, .019, .0175], [0, .366, .105, .011, .011]], 11, W)
  neck.loft([[0, .367, .098, .0095, .010], [0, .360, .150, .007, .0075], [0, .350, .225, .0018, .002]], 8, [.78, .46, .05]); for (const s of [-1, 1]) neck.ball(s * .017, .377, .083, .003, .004, .004, K, 4, 6)
  return [body.geometry(), neck.geometry()]
}
/** A male musk duck: low and dark, with a leathery lobe under the bill and a stiff fan of a tail. */
function muskDuckShape() {
  const S = new Solid(), B = [.040, .035, .030], D = [.020, .019, .018], G = [.055, .056, .055]
  S.loft([[0, .02, -.31, .035, .02], [0, .035, -.22, .105, .055], [0, .05, -.05, .150, .085], [0, .05, .10, .125, .08], [0, .075, .19, .078, .065], [0, .135, .235, .058, .055], [0, .175, .255, .050, .045]], 16, B); S.ball(0, .188, .268, .053, .050, .066, D)
  S.loft([[0, .188, .315, .036, .030], [0, .176, .355, .029, .019], [0, .168, .390, .020, .010]], 10, G); S.loft([[0, .160, .335, .010, .016], [0, .125, .340, .016, .027], [0, .088, .338, .012, .018]], 9, G, {side: [1, 0, 0]})
  for (let i = -4; i <= 4; i++) S.loft([[i * .009, .04, -.27, .008, .004], [i * .026, .085 - Math.abs(i) * .004, -.44, .007, .003]], 5, D); for (const s of [-1, 1]) S.ball(s * .045, .205, .285, .004, .005, .006, [.10, .08, .06], 4, 6)
  return S.geometry()
}
/** A tawny frogmouth by day: bolt upright, eyes shut, sure that it is a broken branch. */
function frogmouthShape() {
  const S = new Solid(), g = k => [.135 * k, .122 * k, .108 * k], R = random(5)
  S.loft([[0, -.20, -.075, .026, .010, g(.7)], [0, -.10, -.062, .042, .022, g(1)], [0, -.01, -.03, .066, .050, g(.62)], [0, .07, 0, .082, .072, g(1.1)], [0, .15, .012, .086, .077, g(.72)], [0, .22, .012, .078, .072, g(1.15)], [0, .28, .016, .080, .074, g(.8)], [0, .335, .028, .082, .074, g(1.05)], [0, .378, .036, .060, .058, g(.7)], [0, .400, .042, .024, .030, g(.9)]], 14, g(1), {side: [1, 0, 0]})
  for (const s of [-1, 1]) S.loft([[s * .058, .24, -.005, .020, .040, g(.6)], [s * .076, .12, -.015, .022, .052, g(1.2)], [s * .062, -.02, -.045, .018, .036, g(.55)], [s * .03, -.13, -.07, .008, .014, g(.8)]], 9, g(.8), {side: [1, 0, 0]})
  S.loft([[0, .325, .070, .062, .026, g(.62)], [0, .352, .118, .046, .019, g(.95)], [0, .380, .150, .014, .008, g(.5)]], 10, g(.7)); for (let i = 0; i < 9; i++) { const x = (i - 4) * .010; S.loft([[x, .368, .085, .0035, .003], [x * 1.7, .415 + R() * .022, .100 + R() * .02, .001, .001]], 4, g(.6 + R() * .9)) }
  for (const s of [-1, 1]) S.loft([[s * .030, .366, .079, .003, .002], [s * .052, .358, .060, .003, .002]], 5, g(.12)); return S.geometry()
}
/** Feathers that pass for bark: grey, with dark streaks running down and pale flecks between them. */
const barky = () => solidMaterial(.03, {
  vertex: 'in vec3 tone;out vec3 vP,vN,vC,vO;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=mat3(modelMatrix)*normal;vC=tone;vO=position;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
  fragment: `in vec3 vP,vN,vC,vO;void main(){float a=atan(vO.x,vO.z)*1.9,s=texture(tNoise,vec2(a*1.6+vO.y*.6,vO.y*1.1)).b,f=texture(tNoise,vec2(a*3.1,vO.y*5.)).g;vec3 c=vC*mix(.38,1.35,smoothstep(.30,.62,s))*(.75+.5*f);c=mix(c,vec3(.36,.34,.31),smoothstep(.68,.82,f)*.55);vec3 col=shade(c,normalize(vN),vP,1.,0.,.03);${OUT}}`
})
/** Turns the trees along the way round so that no limb lies across it at the height of a person. One that is in the way however it stands is left out. */
function makeWay(forest) {
  const way = new Map(); for (let s = 0; s <= side.length; s += .4) { const [x, z] = side.at(s), y = floor(x, z); for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) way.set(Math.round(x * 2.5) + i + ',' + (Math.round(z * 2.5) + j), y) }
  const blocked = (t, rot) => { const c = Math.cos(rot), q = Math.sin(rot), k = t.s; let hits = 0; for (const w of forest.geos[t.k].wood) for (let i = 1; i < w.pts.length; i++) for (const f of [0, .5]) { const a = w.pts[i - 1], b = w.pts[i], g = n => lerp(a.p[n], b.p[n], f) * k, y = way.get(Math.round((g(0) * c + g(2) * q + t.x) * 2.5) + ',' + Math.round((-g(0) * q + g(2) * c + t.z) * 2.5)); if (y !== undefined && g(1) + t.y > y - .2 && g(1) + t.y < y + 1.95) hits++ } return hits }
  forest.trees = forest.trees.filter(t => { if (t.path > 6.5) return true; for (let i = 0; i < 9; i++) { const rot = t.rot + i * .698; if (!blocked(t, rot)) { t.rot = rot; return true } } return false })
}
/** A thick, nearly level limb a few metres from the way round, at a height where you can see what sits on it. */
function perch(forest) {
  let best = null, score = 1e9; const P = Array.from({length: 110}, (_, i) => side.at(i))
  for (const t of forest.trees) {
    let near = 1e9; for (const [x, z] of P) near = Math.min(near, Math.hypot(t.x - x, t.z - z)); if (near > 11) continue
    const c = Math.cos(t.rot), q = Math.sin(t.rot), k = t.s
    for (const w of forest.geos[t.k].wood) for (let i = 2; i < w.pts.length - 1; i++) {
      const {p, r} = w.pts[i], b = w.pts[i + 1].p, y = p[1] * k + t.y; if (r * k < .028 || r * k > .13 || y < 2.3 || y > 4.6) continue
      const l = Math.hypot(b[0] - p[0], b[1] - p[1], b[2] - p[2]), up = Math.abs(b[1] - p[1]) / l; if (up > .72) continue
      const x = (p[0] * c + p[2] * q) * k + t.x, z = (-p[0] * q + p[2] * c) * k + t.z; let d = 1e9, at = 0; P.forEach(([a, e], j) => { const h = Math.hypot(a - x, e - z); if (h < d) { d = h; at = j } }); if (d < 2) continue
      const s = up * 5 + Math.abs(d - 4) * .55 + Math.abs(y - 3.2) * .6 + Math.abs(r * k - .06) * 8 + (at < 25 ? 2 : 0); if (s < score) { score = s; const face = P[Math.max(0, at - 5)]; best = {p: V(x, y + r * k * .8, z), turn: Math.atan2(face[0] - x, face[1] - z)} }
    }
  }
  return best
}
/** Shallow water beside the boards, with nothing between it and you while you come up to it. */
function shallows(from, to) {
  let best = null, score = 1e9; const list = trees().filter(t => Math.abs(t.x + 550) < 60 && Math.abs(t.z - 1490) < 80), clear = (a, b, c, d) => { let k = 0; const l = Math.hypot(c - a, d - b); for (const t of list) { const u = Math.min(1, Math.max(0, ((t.x - a) * (c - a) + (t.z - b) * (d - b)) / l / l)); k += smooth(.5 + t.h * .24, .4, Math.hypot(t.x - a - (c - a) * u, t.z - b - (d - b) * u)) } return k }
  for (let s = from; s < to; s++) { const [x, z] = side.at(s), h = side.heading(s); for (const e of [-1, 1]) for (let d = 3.5; d < 8; d += .5) {
    const X = x + Math.cos(h) * d * e, Z = z + Math.sin(h) * d * e, w = wet(X, Z); if (w > -.3 || w < -5) continue
    const k = Math.abs(d - 4.8) * .5 + Math.abs(w + 1.1) * .4 + [-9, -5, 0].reduce((q, b) => q + clear(...side.at(s + b), X, Z), 0) * 2; if (k < score) { score = k; best = {p: V(X, 0, Z), turn: Math.atan2(x - X, z - Z), s} } } }
  return best
}

export default async function dress({here, shade, tex, forest, mirror, walls, step}) {
  side = sides.find(s => s.kind === 'boardwalk'); if (forest) makeWay(forest); const w = (x, z) => [x, z], B = new Built(), D = new Built()
  /** A frame that sits on the map: metres along, height above the ground there, metres across. At 0 degrees `a` is east and `b` is south. */
  const frame = (x, z, turn = 0, y = null) => { const [X, Z] = w(x, z), c = Math.cos(turn * rad), s = Math.sin(turn * rad), g = y ?? height(X, Z); return (a, h, b) => [X + a * c - b * s, g + h, Z + a * s + b * c] }
  const add = (g, m, cast = true, seen = true) => { const o = new THREE.Mesh(g, m); if (seen) o.layers.enable(mirror); here.add(o); if (cast) { shade.add(new THREE.Mesh(g, flatDepth())); walls.fill(g) } return o }
  // Timber that stands in water is cut off at the surface when the water is what is looking.
  const wood = tint => { const m = timberMaterial(tex, tint); m.uniforms.clipY = {value: 0}; m.fragmentShader = m.fragmentShader.replace('void main(){', 'void main(){if(vP.y<clipY)discard;').replace('a*=mix(.35,1.,smoothstep(.07,.15,ed)*smoothstep(.93,.85,ed));', 'a*=mix(mix(.35,1.,smoothstep(.07,.15,ed)*smoothstep(.93,.85,ed)),.84,smoothstep(.10,.42,fwidth(vUv.x)*9.));'); return m } // far off, the dark edge of each board melts into its colour

  // ------------------------------------------------ the boardwalk
  const T = new Timber(), [walk, spur] = decks.filter(d => d.kind === 'boards'), P = walk.points, half = walk.width / 2, J = P.findIndex(p => Math.hypot(p[0] - spur.points[0][0], p[1] - spur.points[0][1]) < .1)
  boards(T, P, walk.width, walk.y); boards(T, spur.points, spur.width, spur.y, half)
  railing(T, P, 1, walk.y, half); railing(T, P.slice(0, J + 1), -1, walk.y, half, [0, half + .1]); railing(T, P.slice(J), -1, walk.y, half, [half + .1, 0])
  for (const s of [-1, 1]) railing(T, spur.points, s, spur.y, half, [half + .12, 0]); { const E = spur.points[1], F = spur.points[0], l = Math.hypot(E[0] - F[0], E[1] - F[1]), n = [-(E[1] - F[1]) / l, (E[0] - F[0]) / l]; railing(T, [[E[0] - n[0] * half, E[1] - n[1] * half], [E[0] + n[0] * half, E[1] + n[1] * half]], -1, spur.y, 0) }
  add(T.geometry(), wood([.63, .65, .67]))

  await step()
  // ------------------------------------------------ the blue footbridge
  const blue = decks.find(d => d.kind === 'blue'), [P0, P1] = blue.points, len = Math.hypot(P1[0] - P0[0], P1[1] - P0[1]), navy = [.012, .020, .046], C = new Timber(), way = Math.atan2(P1[1] - P0[1], P1[0] - P0[0]) / rad, over = frame(P0[0], P0[1], way, blue.y), e = blue.width / 2 + .03
  for (let a = .07, R = random(4); a < len; a += .145) { const h = -.02 + (R() - .5) * .004; C.beam(over(a, h, -e + .02), over(a, h, e - .02), .138, .04) } add(C.geometry(), wood([1.0, 1.06, 1.10]))
  for (const s of [-1, 1]) {
    const b = s * (e + .05); B.box(over, -.12, len + .12, -.36, -.03, b - .05, b + .05, navy).box(over, 0, len, .07, .11, b - .02, b + .02, navy).bar(over(-.05, 1.19, b), over(len + .05, 1.19, b), .032, .032, navy)
    const n = 6; for (let i = 0; i <= n; i++) { const a = lerp(.03, len - .03, i / n); B.box(over, a - .027, a + .027, -.2, 1.17, b - .027, b + .027, navy) } D.face([over(0, .11, b), over(len, .11, b), over(len, 1.17, b), over(0, 1.17, b)], navy, 0)
  }
  for (const a of [-.16, len + .16]) B.box(over, a - .28, a + .28, -1.5, -.14, -e - .12, e + .12, [.30, .29, .26], STONE)
  // Three round posts keep cars off the bridge, and a tilted board tells you about the lake.
  const pine = new Timber(), stub = (x, z, h = .75, r = .085, tone = 1) => { const [X, Z] = w(x, z), y = height(X, Z); pine.post(X, Z, y - .3, y + h, r, tone * (.9 + .2 * noise(X * 3, Z * 3))) }
  for (const x of [-711.6, -710.1, -708.6]) stub(x, 1651.9)
  { const f = frame(-707.0, 1651.0, 8); for (const a of [-.42, .42]) B.box(f, a - .03, a + .03, 0, .82, -.03, .03, [.10, .12, .09]); const q = (a0, a1, t0, t1, tone, o = 0) => { const r = (a, t) => f(a, lerp(.76, 1.12, t) + o, lerp(.27, -.27, t)); B.face([r(a0, t0), r(a1, t0), r(a1, t1), r(a0, t1)], tone) }; q(-.55, .55, 0, 1, [.09, .13, .10]); q(-.51, .51, .06, .78, [.46, .47, .38], .006); q(-.51, .51, .80, .95, [.05, .10, .075], .006); q(-.47, -.08, .12, .72, [.13, .22, .24], .010); q(-.40, -.2, .3, .56, [.10, .17, .07], .013); for (let i = 0; i < 5; i++) q(-.02, .45 - (i % 2) * .08, .64 - i * .11, .67 - i * .11, [.13, .13, .12], .010) }
  const bin = (x, z, turn, lid) => { const f = frame(x, z, turn), g = [.022, .055, .030]; B.box(f, -.27, .27, .08, .98, -.30, .30, g).box(f, -.30, .30, .98, 1.06, -.35, .33, lid).box(f, -.22, .22, 0, .1, .16, .3, [.02, .02, .02]) }
  bin(-726.6, 1651, 60, [.022, .055, .030])

  // ------------------------------------------------ the Discovery Centre
  const olive = [.235, .245, .135], trim = [.045, .062, .045], wall = [.052, .029, .022], post = [.15, .18, .145]
  { const f = frame(-649.1, 1545.1, 2.4, height(...w(-649.1, 1553)) + .08), H = 7.4, W1 = 9.35, deck = [.16, .135, .11]
    B.hip(f, -17.1, -.6, -6.9, 6.9, 3.0, 5.9, olive, trim).hip(f, -2.4, 17.1, -H, H, 3.25, 6.85, olive, trim)
    B.box(f, -17, 17, -.6, .06, -6.6, 7.2, deck) // the floor runs out under the veranda
    B.box(f, -W1, -1.6, 0, 3.0, -6.1, 4.2, wall, BOARDS).box(f, -1.6, 16.4, 0, 3.25, -6.6, 4.6, wall, BOARDS)
    for (let a = -16.8; a < 17; a += 2.82) B.box(f, a - .06, a + .06, 0, a < -2 ? 2.95 : 3.2, a < -2 ? 6.68 : 7.12, a < -2 ? 6.8 : 7.24, post); for (const b of [-6.6, -3.3, 0, 3.4]) B.box(f, -16.86, -16.74, 0, 2.95, b - .06, b + .06, post)
    for (const [a0, a1, h] of [[-16.8, -2, 2.8], [-2, 17, 3.05]]) B.box(f, a0, a1, h, h + .18, a0 < -10 ? 6.70 : 7.14, a0 < -10 ? 6.78 : 7.22, post)
    B.glass(f, -1.3, 1.3, .08, 2.35, 4.6, 1, trim, 2); for (const [a0, a1, n] of [[-7.8, -5.6, 2], [3.4, 6.4, 3], [8, 11, 3], [12.6, 15, 2]]) B.glass(f, a0, a1, .95, 2.25, a0 < -2 ? 4.2 : 4.6, 1, trim, n)
    for (const [b0, b1] of [[-4.6, -2.2], [.2, 2.6]]) B.glass(f, b0, b1, .95, 2.25, -W1, -1, trim, 2, true); for (const [b0, b1] of [[-4.6, -2], [0, 2.4]]) B.glass(f, b0, b1, .95, 2.25, 16.4, 1, trim, 2, true); for (const a of [-7, 1, 5, 9, 13]) B.glass(f, a, a + 1.9, 1, 2.25, a < -2 ? -6.1 : -6.6, -1, trim, 2)
    for (const [a, y] of [[-10, 5.62], [6, 6.52], [11, 6.52]]) B.bar(f(a, y - .5, 1.4), f(a, y + .18, 1.4), .15, .15, [.42, .43, .42], 10).bar(f(a, y + .18, 1.4), f(a, y + .42, 1.4), .24, .20, [.42, .43, .42], 10)
    for (const a of [-13.4, -11.4]) B.box(f, a - .8, a + .8, .42, .47, 3.2, 3.62, [.20, .15, .11]).box(f, a - .7, a - .62, .06, .42, 3.25, 3.57, post).box(f, a + .62, a + .7, .06, .42, 3.25, 3.57, post) }
  // A block of stone on two steps, and the flagpole, bare this early.
  { const f = frame(-638.9, 1556.4, 2), s = [.36, .31, .23]; B.box(f, -1.2, 1.2, -.1, .16, -.9, .9, s, STONE, STONE).box(f, -.9, .9, .16, .32, -.65, .65, s.map(v => v * .94), STONE, STONE).box(f, -.62, .62, .32, 1.32, -.36, .36, s.map(v => v * 1.06), STONE, STONE)
    const g = frame(-644.4, 1556, 0); B.bar(g(0, -.1, 0), g(0, 7.9, 0), .055, .032, [.62, .62, .60]).bar(g(0, 7.88, 0), g(0, 8.0, 0), .06, .05, [.62, .62, .60]) }

  // ------------------------------------------------ the low office beyond the lawn
  { const f = frame(-626.8, 1587.4, 0, height(...w(-628, 1595)) + .06), a0 = -11.1, a1 = 8.1, b0 = -5.8, b1 = 5.8
    B.hip(f, a0, a1, b0, b1, 2.75, 5.0, olive, trim).hip(f, a1 - 2.2, 11.1, b0, .75, 2.7, 3.95, olive, trim).box(f, a0 + .4, 10.8, -.6, .04, b0 + .3, b1 - .2, [.2, .18, .16])
    B.box(f, a0 + .8, a1 - .7, 0, 2.75, b0 + .7, b1 - 2.1, wall, BOARDS).box(f, a1 - .8, 10.5, 0, 2.7, b0 + .6, .1, wall, BOARDS)
    for (let a = a0 + .15; a < a1; a += 3.17) B.box(f, a - .055, a + .055, 0, 2.7, b1 - .3, b1 - .19, post); B.box(f, a0 + .15, a1 - .1, 2.52, 2.7, b1 - .28, b1 - .21, post)
    B.glass(f, -1, .8, .06, 2.2, b1 - 2.1, 1, trim, 2); for (const a of [-9, -5, 3]) B.glass(f, a, a + 2.4, .95, 2.15, b1 - 2.1, 1, trim, 2)
    for (const a of [-8.6, -4.2, 0, 4]) B.glass(f, a, a + 1.8, 1, 2.15, b0 + .7, -1, trim, 2); B.glass(f, -3.8, -1.6, 1, 2.1, 10.5, 1, trim, 2, true); for (const [b, d] of [[-3.6, -1.6], [.2, 2.4]]) B.glass(f, b, d, 1, 2.15, a0 + .8, -1, trim, 2, true) }

  // ------------------------------------------------ the shelter on the lawn, south of the trail
  { const f = frame(-613, 1651, 12), cream = [.58, .47, .32], h = 2.3, k = 2.05, iron = [.225, .146, .090], steel = [.085, .064, .050]
    B.hip(f, -2.75, 2.75, -2.75, 2.75, h, 3.95, iron, steel).box(f, -2.45, 2.45, -.5, .05, -2.45, 2.45, [.19, .085, .06])
    for (const a of [-k, k]) for (const b of [-k, k]) B.box(f, a - .22, a + .22, 0, .98, b - .22, b + .22, cream).box(f, a - .26, a + .26, .98, 1.04, b - .26, b + .26, cream.map(v => v * 1.08)).box(f, a - .05, a + .05, 1.04, h, b - .05, b + .05, steel)
    B.box(f, -k - .1, -k + .1, 0, .80, -k, k, cream).box(f, -k, k, 0, .80, k - .1, k + .1, cream).box(f, -k - .14, -k + .14, .80, .86, -k, k, cream.map(v => v * 1.08)).box(f, -k, k, .80, .86, k - .14, k + .14, cream.map(v => v * 1.08))
    B.box(f, -k + .15, -k + .5, .42, .47, -k + .3, k - .3, [.17, .12, .085]).box(f, -k + .5, k - .3, .42, .47, k - .5, k - .15, [.17, .12, .085]); for (const q of [-1.3, 0, 1.3]) B.box(f, -k + .2, -k + .45, .05, .42, q - .04, q + .04, steel).box(f, q - .04, q + .04, .05, .42, k - .45, k - .2, steel) }

  await step()
  // ------------------------------------------------ the car park
  const white = [.52, .52, .50], yellow = [.55, .38, .06], line = (x0, z0, x1, z1, wide = .09, tone = white) => { // paint follows the ground, a metre at a time
    const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l)), a = -(z1 - z0) / l * wide / 2, b = (x1 - x0) / l * wide / 2, q = (t, s) => { const [X, Z] = w(lerp(x0, x1, t) + a * s, lerp(z0, z1, t) + b * s); return [X, height(X, Z) + .03, Z] }
    for (let i = 0; i < n; i++) B.face([q(i / n, 1), q((i + 1) / n, 1), q((i + 1) / n, -1), q(i / n, -1)], tone, PAINT) }
  const bays = (x0, z0, x1, z1, deep, gap) => { // along the outer kerb, with the stops set in from it
    const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / 2.65), ux = (x1 - x0) / l, uz = (z1 - z0) / l, nx = -uz * deep, nz = ux * deep, s = l / n
    for (let i = 0; i <= n; i++) line(x0 + ux * i * s + nx * .06, z0 + uz * i * s + nz * .06, x0 + ux * i * s + nx, z0 + uz * i * s + nz)
    for (let i = 0; i < n; i++) { const x = x0 + ux * (i + .5) * s + nx * .12, z = z0 + uz * (i + .5) * s + nz * .12; if (!gap(x, z)) B.box(frame(x, z, Math.atan2(uz, ux) / rad), -.85, .85, 0, .11, -.08, .08, [.42, .41, .38], STONE, STONE) } }
  const across = (x, z) => { const [X, Z] = w(x, z); for (let i = 0; i < 60; i++) { const [a, b] = side.at(i); if (Math.hypot(a - X, b - Z) < 1.9) return true } return false }
  bays(-667.4, 1604.2, -655.6, 1599.2, 5, across); bays(-654.2, 1599, -641, 1600.8, 5, across); bays(-677, 1613.6, -668.4, 1604.3, 5, across); bays(-638.4, 1602.6, -633.2, 1610.4, 5, across)
  // The bay by the path is painted blue, for whoever needs the shortest way in.
  { const f = frame(-651.1, 1602.2, 8), q = (a0, a1, b0, b1, t) => B.face([[a0, .032, b1], [a1, .032, b1], [a1, .032, b0], [a0, .032, b0]].map(v => { const p = f(...v), y = height(p[0], p[2]); return [p[0], y + v[1], p[2]] }), t, PAINT); q(-.75, .75, -.75, .75, [.02, .09, .30]) }
  const arrow = (x, z, turn) => { const c = Math.cos(turn * rad), s = Math.sin(turn * rad), p = (a, b) => [x + a * c - b * s, z + a * s + b * c]; line(...p(-1.2, 0), ...p(.4, 0), .14); for (const k of [-1, 1]) line(...p(1.0, 0), ...p(.25, .42 * k), .15) }
  arrow(-646.5, 1609.6, 184); arrow(-663.5, 1611.6, 148); arrow(-674.5, 1622.6, 128); arrow(-635.4, 1617.6, 252); { const t = [[-642.4, 1610.4], [-637.2, 1609.4], [-638.4, 1614.6]]; t.forEach((p, i) => line(...p, ...t[(i + 1) % 3], .1)); for (const k of [.25, .5, .75]) line(lerp(t[0][0], t[1][0], k), lerp(t[0][1], t[1][1], k), lerp(t[0][0], t[2][0], k), lerp(t[0][1], t[2][1], k), .1) }
  for (let i = 0; i < 7; i++) line(-688.4 + i * 1.0, 1634.6 - i * 1.78, -687.2 + i * 1.0, 1636.4 - i * 1.78, .1, yellow); line(-688.6, 1634.2, -681.6, 1621.7, .1, yellow)
  // Low round posts keep the cars off the grass.
  const row = (list, gap = 1.7) => list.slice(1).forEach(([x, z], i) => { const [a, b] = list[i], l = Math.hypot(x - a, z - b); for (let s = 0; s < l; s += gap) { const X = lerp(a, x, s / l), Z = lerp(b, z, s / l); if (!across(X, Z)) stub(X, Z, .55, .075, .9) } })
  row([[-669.2, 1602.6], [-656.8, 1597.3], [-655, 1596.8]]); row([[-651, 1596.9], [-639.6, 1598.9], [-631.6, 1609.6], [-629.4, 1616]]); row([[-651.4, 1595.4], [-648.9, 1579], [-648.5, 1572]], 2.4); bin(-639.4, 1597, 12, [.30, .05, .04]); bin(-638.6, 1597.2, 12, [.42, .33, .04])
  add(pine.geometry(), wood([.72, .66, .56]))

  // ------------------------------------------------ the phone mast on the island
  { const grey = [.40, .385, .36], pale = [.54, .53, .50], m = frame(-653, 1631, 15); B.box(m, -.9, .9, -.2, .22, -.9, .9, [.50, .49, .46], STONE, STONE).bar(m(0, .2, 0), m(0, 9, 0), .34, .28, grey, 14).bar(m(0, 9, 0), m(0, 18.4, 0), .28, .20, grey, 14)
    for (const [y, r, n, h] of [[17.1, .62, 6, 2.3], [14.4, .55, 6, 1.9], [12, .5, 3, 1.4]]) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + y, c = Math.cos(a), s = Math.sin(a), q = (x, u, z) => m(c * (r + z) - s * x, y + u, s * (r + z) + c * x); B.box(q, -.15, .15, -h / 2, h / 2, 0, .12, pale).bar(m(0, y + h * .3, 0), q(0, h * .3, 0), .03, .03, grey, 5).bar(m(0, y - h * .3, 0), q(0, -h * .3, 0), .03, .03, grey, 5) }
    B.box(m, -.16, .16, .3, 16, .30, .40, [.12, .12, .12])
    const hut = frame(-658.2, 1629.2, 20), tan = [.185, .175, .115]; B.box(hut, -3.35, 3.35, -.1, 2.95, -1.5, 1.5, tan, IRON).hip(hut, -3.5, 3.5, -1.65, 1.65, 2.95, 3.3, tan.map(v => v * .95), trim).box(hut, 1.2, 2.2, .1, 2.15, -1.55, -1.5, tan.map(v => v * .7)).box(frame(-662.2, 1624.1, 20), -.55, .55, 0, 2.1, -.5, .5, [.27, .32, .25])
    const F = [[-651.5, 1621.5], [-661.5, 1620.5], [-669, 1626.5], [-667, 1633], [-652, 1634], [-649.5, 1630], [-651.5, 1621.5]]; F.slice(1).forEach((q, i) => { const p = F[i], [ax, az] = w(...p), [bx, bz] = w(...q), l = Math.hypot(bx - ax, bz - az), n = Math.round(l / 2.7), y0 = height(ax, az), y1 = height(bx, bz), z = [.34, .35, .36]
      for (let j = 0; j < n; j++) { const t = j / n, x = lerp(ax, bx, t), Z = lerp(az, bz, t), y = lerp(y0, y1, t); B.bar([x, y - .1, Z], [x, y + 2.12, Z], .028, .028, z, 6) } B.bar([ax, y0 + 2.08, az], [bx, y1 + 2.08, bz], .02, .02, z, 5); D.face([[ax, y0 + .04, az], [bx, y1 + .04, bz], [bx, y1 + 2.08, bz], [ax, y0 + 2.08, az]], z, 1) }) }
  // Red and white hoops keep cars off the path where it crosses the drive.
  for (const [x, z, turn] of [[-697.9, 1657.7, 82], [-705.6, 1651.9, 82]]) { const f = frame(x, z, turn), p = [[-.22, 0], [-.22, .22], [-.22, .44], [-.22, .66], [-.12, .82], [.12, .82], [.22, .66], [.22, .44], [.22, .22], [.22, 0]]; p.slice(1).forEach(([a, y], i) => B.bar(f(p[i][0], p[i][1], 0), f(a, y, 0), .032, .032, i % 2 ? [.55, .54, .52] : [.42, .03, .025], 8)) }

  const beds = rushes(P.slice(3, 16), here)
  const gate = lap.stops.find(s => s.id === 'centre').lap; if (forest) hedge(forest, tex, here, shade, gate + 142, gate + 190, -3.05); await step()
  add(B.geometry(), builtMaterial()); walls.fill(add(D.geometry(), barsMaterial(), false).geometry)
  const weed = new THREE.PlaneGeometry(150, 125, 1, 1); weed.rotateX(-Math.PI / 2); const W = add(weed, weedMaterial(), false, false); W.position.set(-515, .012, 1502)

  await step()
  // ------------------------------------------------ things to spot
  const float = {uniforms: {clipY: {value: 0}}}, feather = solidMaterial(.1, float), targets = []
  const [eb, en] = egretShape(), wade = shallows(222, side.length - 6) ?? {p: V(-560, 0, 1520), turn: 0}, egret = new THREE.Group(), neck = new THREE.Mesh(en, feather); egret.add(new THREE.Mesh(eb, feather), neck); neck.position.set(0, .595, .15); egret.position.copy(wade.p).setY(-.10); for (const m of egret.children) m.layers.enable(mirror); here.add(egret)
  targets.push({id: 'egret', name: 'Great egret', at: () => egret.position.clone().setY(.6), range: 16, live: () => true})
  const duck = new THREE.Mesh(muskDuckShape(), solidMaterial(.2, float)); duck.layers.enable(mirror); here.add(duck); let under = false, gaze = null
  targets.push({id: 'muskduck', name: 'Musk duck', at: () => duck.position, range: 26, live: () => !under})
  const roost = forest ? perch(forest) : null; if (roost) {
    const bird = new THREE.Mesh(frogmouthShape(), barky()); bird.position.copy(roost.p); bird.rotation.set(-.10, roost.turn, .06, 'YXZ'); bird.scale.setScalar(1.12); here.add(bird)
    const eyes = new Solid(); for (const s of [-1, 1]) eyes.ball(s * .044, .362, .072, .010, .007, .008, [.85, .42, .04], 5, 8).ball(s * .046, .362, .078, .0045, .0055, .004, [.01, .01, .01], 4, 6); gaze = new THREE.Mesh(eyes.geometry(), solidMaterial(.7)); bird.add(gaze)
    targets.push({id: 'frogmouth', name: 'Tawny frogmouth', at: () => roost.p, range: 11, live: () => true})
  }
  let alert = 0, lid = 0
  return {
    targets, perch: roost, wade,
    update(t, dt, from) {
      for (const b of beds) b.update(from.x, from.z)
      // The egret hunts with its neck out, and stands tall when somebody comes close.
      const d = from.distanceTo(egret.position), k = 1 - Math.exp(-dt * 2.2); alert += (smooth(8, 4.5, d) - alert) * k; const hunt = smooth(.1, .5, Math.sin(t * .23)) * (1 - alert); neck.rotation.set(.12 + hunt * .62 - alert * .10, Math.sin(t * .31) * .35 * (1 - hunt), 0); neck.scale.setScalar(1).y = 1 + alert * .16 - hunt * .05; egret.rotation.y = wade.turn + 1.1 + Math.sin(t * .05) * .3
      // The musk duck idles round the open pool. It slips under without a splash and comes up somewhere else.
      const c = t % 34, dive = smooth(20, 21.2, c) - smooth(27, 28, c), a = t * .055 + Math.floor((t + 10) / 34) * 1.9, x = -528.8 + Math.cos(a) * 4.6, z = 1468.6 + Math.sin(a) * 2.1; under = dive > .5
      duck.position.set(x, -.018 + Math.sin(t * 1.7) * .005 - dive * .42, z); duck.rotation.set(dive * .8, Math.atan2(-Math.sin(a) * 4.6, Math.cos(a) * 2.1), 0, 'YXZ'); duck.visible = dive < .98
      if (gaze) { const n = from.distanceTo(roost.p); lid += (smooth(7, 4.5, n) * smooth(.35, .5, noise(t * .4, 2)) - lid) * (1 - Math.exp(-dt * 5)); gaze.visible = lid > .06; gaze.scale.y = Math.max(.05, lid); gaze.position.y = .362 * (1 - gaze.scale.y) }
    }
  }
}
