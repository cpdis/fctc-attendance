// A box of parts for the things people build: walls, posts, kerbs, wires, cars. Everything made with one kit ends up in one mesh.
import * as THREE from 'three'
import {height, random} from '../world.js'
import {OUT, material} from '../light.js'

// What a surface is made of. The shader draws the pattern in real metres and lets it fade before it gets finer than the pixels.
export const PLAIN = 0, RIBS = 1, BRICK = 2, SLATS = 3, PAINTED = 4, GLASS = 5, LIT = 6, LITRIBS = 7, LEAF = 8, PAINT = 9, STONE = 10, SHINY = 11, SPRAY = 12, RENDER = 13, TRIM = 14, BULB = 15, WOOD = 16, POLE = 17

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
/** A line with points no farther apart than `step`, each with the way across it, to the right. */
export function even(line, step = 1.6) {
  const out = []
  line.forEach((p, i) => { if (!i) return out.push([...p]); const a = line[i - 1], n = Math.max(1, Math.ceil(Math.hypot(p[0] - a[0], p[1] - a[1]) / step)); for (let k = 1; k <= n; k++) out.push([a[0] + (p[0] - a[0]) * k / n, a[1] + (p[1] - a[1]) * k / n]) })
  return out.map((p, i) => { const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return {x: p[0], z: p[1], rx: -(b[1] - a[1]) / l, rz: (b[0] - a[0]) / l} })
}
export const aside = (line, off) => even(line, 1e9).map(p => [p.x + p.rx * off, p.z + p.rz * off])
/** Height of the ground at a place. */
export const land = height
/** Whether the lamps in the lane and the street burn: 1 before sunrise, 0 by day. What is made of BULB glows with it. */
export const bulbs = {value: 1}

export class Kit {
  constructor() { this.p = []; this.n = []; this.c = []; this.s = []; this.i = []; this.f = []; this.map(0) } // `f` holds the first corner of each flat piece and how many it has
  /** From here on, x and z are places on the real map and y counts up from `y`. */
  map(y) { this.o = [0, y, 0]; this.cos = 1; this.sin = 0; return this }
  /** From here on, everything is measured from one place on the map, turned like rotation.y. */
  at(x, z, turn = 0, y = land(x, z)) { this.o = [x, y, z]; this.cos = Math.cos(turn); this.sin = Math.sin(turn); return this }
  /** For something that moves and is placed later. */
  loose() { this.o = [0, 0, 0]; this.cos = 1; this.sin = 0; return this }
  put(p, n, tone, u, v, kind, thin = 0) {
    const {cos: c, sin: s, o} = this; this.p.push(p[0] * c + p[2] * s + o[0], p[1] + o[1], -p[0] * s + p[2] * c + o[2]); this.n.push(n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c)
    this.c.push(tone[0], tone[1], tone[2]); this.s.push(u, v, kind, thin); return this.p.length / 3 - 1
  }
  /** A flat piece with three or more corners. Upright pieces take their pattern from the height, so courses line up round a corner. */
  face(q, tone, kind = PLAIN) {
    const n = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))), up = Math.abs(n[1]) < .72, l = Math.hypot(n[0], n[2]) || 1, t = [n[2] / l, -n[0] / l], o = this.p.length / 3; this.f.push([o, q.length])
    const flat = Math.abs(n[0]) > Math.abs(n[2]); for (const p of q) up ? this.put(p, n, tone, p[0] * t[0] + p[2] * t[1], p[1], kind) : this.put(p, n, tone, flat ? p[2] : p[0], flat ? p[0] : p[2], kind)
    for (let k = 2; k < q.length; k++) this.i.push(o, o + k - 1, o + k); return this
  }
  box(x0, y0, z0, x1, y1, z1, tone, kind = PLAIN, top = tone, topKind = kind === BRICK || kind === RIBS || kind === SLATS ? PLAIN : kind) {
    const f = (...q) => this.face(q, tone, kind)
    f([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]); f([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); f([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]); f([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0])
    this.face([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], top, topKind); return this.face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], tone, topKind)
  }
  /** An upright wall between two places, with openings given as [from, to, low, high]. */
  wall([ax, az], [bx, bz], y0, y1, tone, kind = PLAIN, holes = []) {
    const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, cut = (list, a, b) => [...new Set([a, b, ...list.filter(v => v > a && v < b)])].sort((p, q) => p - q)
    const us = cut(holes.flatMap(h => [h[0], h[1]]), 0, L), vs = cut(holes.flatMap(h => [h[2], h[3]]), y0, y1), at = (u, v) => [ax + ux * u, v, az + uz * u]
    for (let i = 1; i < us.length; i++) for (let j = 1; j < vs.length; j++) { const u = (us[i] + us[i - 1]) / 2, v = (vs[j] + vs[j - 1]) / 2; if (holes.some(h => u > h[0] && u < h[1] && v > h[2] && v < h[3])) continue; this.face([at(us[i - 1], vs[j - 1]), at(us[i], vs[j - 1]), at(us[i], vs[j]), at(us[i - 1], vs[j])], tone, kind) }
    return this
  }
  /** Rows of points with rounded shading across them. `paint(row, column)` names each patch. */
  sheet(rows, paint, {ring = false, thin = 0} = {}) {
    const R = rows.length, C = rows[0].length, N = rows.map((r, i) => r.map((_, j) => {
      const a = rows[Math.max(0, i - 1)][j], b = rows[Math.min(R - 1, i + 1)][j], c = ring ? r[(j + C - 1) % C] : r[Math.max(0, j - 1)], d = ring ? r[(j + 1) % C] : r[Math.min(C - 1, j + 1)]; return unit(cross(sub(d, c), sub(b, a)))
    }))
    for (let i = 0; i < R - 1; i++) for (let j = 0; j < (ring ? C : C - 1); j++) {
      const k = (j + 1) % C, [tone, kind = PLAIN] = paint(i, j) ?? []; if (!tone) continue; const o = this.p.length / 3
      for (const [r, c, u, v] of [[i, j, 0, 0], [i, k, 1, 0], [i + 1, k, 1, 1], [i + 1, j, 0, 1]]) this.put(rows[r][c], N[r][c], tone, j + u, i + v, kind, thin); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3)
    }
    return this
  }
  /** A round pipe, pole or wire. Drawn no thinner than most of a pixel: from there on it fades instead. */
  tube(points, r, tone, {sides = 6, kind = PLAIN, caps = true} = {}) {
    const n = points.length, rad = k => typeof r === 'number' ? r : r[Math.min(k, r.length - 1)]; let side = null
    const rows = points.map((p, k) => {
      const t = unit(sub(points[Math.min(n - 1, k + 1)], points[Math.max(0, k - 1)])), s = side ?? (Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0]), d = s[0] * t[0] + s[1] * t[1] + s[2] * t[2], a = side = unit([s[0] - t[0] * d, s[1] - t[1] * d, s[2] - t[2] * d]), b = cross(t, a)
      return Array.from({length: sides}, (_, j) => { const w = j / sides * 6.2832, c = Math.cos(w) * rad(k), q = Math.sin(w) * rad(k); return {at: [p[0] + a[0] * c + b[0] * q, p[1] + a[1] * c + b[1] * q, p[2] + a[2] * c + b[2] * q], n: [a[0] * Math.cos(w) + b[0] * Math.sin(w), a[1] * Math.cos(w) + b[1] * Math.sin(w), a[2] * Math.cos(w) + b[2] * Math.sin(w)]} })
    }), o = this.p.length / 3; let l = 0
    rows.forEach((row, k) => { if (k) l += Math.hypot(...sub(points[k], points[k - 1])); row.forEach((q, j) => this.put(q.at, q.n, tone, j / sides * rad(k) * 6.28, l, kind, rad(k) < .09 ? rad(k) : 0)) })
    for (let k = 0; k < n - 1; k++) for (let j = 0; j < sides; j++) { const a = o + k * sides + j, b = o + k * sides + (j + 1) % sides; this.i.push(a, b, b + sides, a, b + sides, a + sides) }
    if (caps) for (const k of [0, n - 1]) if (rad(k) > .02) this.face(rows[k].map(q => q.at), tone, kind); return this
  }
  post(x, z, y0, y1, r, tone, more) { return this.tube([[x, y0, z], [x, y1, z]], r, tone, more) }
  /** A cable that hangs between two points. */
  wire(a, b, sag, r = .011, tone = [.02, .02, .022]) { return this.tube(Array.from({length: 15}, (_, k) => { const t = k / 14; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t] }), r, tone, {sides: 3, caps: false}) }
  /** A strip that lies on the ground, from `a` to `b` metres to the right of a line on the map. `dash` is [on, off]. */
  strip(line, a, b, lift, tone, kind = PLAIN, dash) {
    const pts = even(line, dash ? .75 : 1.2), n = Math.max(1, Math.ceil(Math.abs(b - a) / 1.2)); let l = 0, was = null; this.map(0)
    pts.forEach((p, i) => {
      if (i) l += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z); const on = !dash || l % (dash[0] + dash[1]) < dash[0]
      const row = Array.from({length: n + 1}, (_, k) => { const o = a + (b - a) * k / n, x = p.x + p.rx * o, z = p.z + p.rz * o; return [x, land(x, z) + lift, z, o] })
      if (was && on) for (let k = 0; k < n; k++) { const o = this.p.length / 3; for (const [r, q, v] of [[was, k, l - 1], [was, k + 1, l - 1], [row, k + 1, l], [row, k, l]]) this.put(r[q], [0, 1, 0], tone, r[q][3], v, kind); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3) }
      was = row
    }); return this
  }
  /** Concrete along the edge of a road: `wide` metres to the right of the line, `high` above the road. */
  kerb(line, wide = .16, high = .12, tone = [.33, .32, .29], slope = .03) {
    const rows = even(line, 1.4).map(p => [[-.24, .012], [0, .015], [slope, high - .015], [slope + .02, high], [wide, high], [wide + .02, -.1]].map(([o, y]) => [p.x + p.rx * o, land(p.x, p.z) + y, p.z + p.rz * o])); this.map(0)
    for (let j = 0; j < 5; j++) this.sheet(rows.map(r => [r[j], r[j + 1]]), () => [j ? tone : tone.map(v => v * .72), STONE]); return this
  }
  /** Sprays of leaves round a core, for a shrub, a cypress or a clipped bush. `shape(t)` is the half width at height t from 0 to 1. */
  bush(x, z, tall, shape, tone, {seed = 1, sprays = 260, leaf = .16, up = .6, y = 0, dark = .28} = {}) {
    const R = random(seed), core = Array.from({length: 7}, (_, k) => { const t = k / 6 * .93; return Array.from({length: 9}, (_, j) => { const a = j / 9 * 6.283, r = shape(t) * .74 * (.85 + R() * .25); return [x + Math.cos(a) * r, y + t * tall, z + Math.sin(a) * r] }) })
    this.sheet(core, () => [tone.map(v => v * dark), LEAF], {ring: true})
    for (let k = 0; k < sprays; k++) {
      const t = R(), a = R() * 6.283, r = shape(t) * (.60 + R() * .34), c = Math.cos(a), s = Math.sin(a), p = [x + c * r, y + t * tall, z + s * r], d = unit([c * (1 - up) + (R() - .5) * .6, up * (.35 + t) + (R() - .4) * .5, s * (1 - up) + (R() - .5) * .6]), w = unit(cross(d, [c + (R() - .5) * .9, .5 + (R() - .5) * .6, s + (R() - .5) * .9])), L = leaf * (.7 + R() * .6), b = L * .34, n = unit([c * .75, .55 + t * .6, s * .75]), q = tone.map(v => v * (.84 + R() * .32) * (.6 + .5 * t)), o = this.p.length / 3
      for (const [f, g] of [[0, -1], [0, 1], [1, 1], [1, -1]]) this.put([p[0] + d[0] * L * f + w[0] * b * g, p[1] + d[1] * L * f + w[1] * b * g, p[2] + d[2] * L * f + w[2] * b * g], n, q, g, f, SPRAY); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3)
    }
    return this
  }
  geometry() {
    const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['tone', this.c, 3], ['skin', this.s, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(this.i); return g
  }
  get empty() { return !this.i.length }
}

// vR is the way from the eye: places far from the origin are too coarse for how fast something changes from one pixel to the next.
export const VERTEX = /* glsl */`in vec3 tone;in vec4 skin;out vec3 vP,vR,vN,vC;out vec2 vU;out float vA;flat out float vK;
void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=mat3(modelMatrix)*normal;vA=1.;if(skin.w>0.){float w=max(skin.w,distance(vP,cameraPosition)*pix*.6);vP+=vN*(w-skin.w);vA=skin.w/w;}
 vR=vP-cameraPosition;vC=tone;vU=skin.xy;vK=skin.z;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`
export const kitMaterial = (more = {}) => material({
  side: THREE.DoubleSide, alphaToCoverage: true, vertex: VERTEX, uniforms: {bulbs},
  fragment: /* glsl */`in vec3 vP,vR,vN,vC;uniform float bulbs;in vec2 vU;in float vA;flat in float vK;
  float fine(float x,float pitch){return smoothstep(.45,.18,fwidth(x)/pitch);}
  void main(){if(vP.y<clipY||vA<.08)discard;
    vec3 X=dFdx(vR),Y=dFdy(vR),g=normalize(cross(X,Y)),v=normalize(-vR);if(dot(g,v)<0.)g=-g;vec3 n=normalize(vN);if(dot(n,g)<0.)n=-n;
    float d=distance(vP,cameraPosition),near=smoothstep(22.,5.,d),k=vK,gloss=.05,ao=1.,thru=0.,cover=1.;vec3 a=vC;
    // Which way u and v run across the surface.
    vec2 ux=dFdx(vU),uy=dFdy(vU);vec3 T=X*uy.y-Y*ux.y,B=Y*ux.x-X*uy.x;T/=max(length(T),1e-6);B/=max(length(B),1e-6);
    float big=texture(tNoise,(vU+vP.xz*.13)*.11).a,small=texture(tNoise,vU*.9+vP.xz*.21).r;
    if(k<.5)a*=.86+.28*mix(.5,small,near);
    else if(k<1.5||k>6.5&&k<7.5){float p=.0762,f=fine(vU.x,p),q=vU.x/p*6.2832,lap=hash1(vec2(floor(vU.x/.762),3.)),run=vnoise(vec2(vU.x*7.,vU.y*.35));
      n=normalize(n+T*cos(q)*.75*f);a*=mix(.88,.72+.30*sin(q),f)*(.88+.16*lap)*(.80+.34*run);a=mix(a,a*vec3(.78,.70,.62),smoothstep(.62,.9,big+.2*run)*.5);gloss=.22;}
    else if(k<2.5||k>3.5&&k<4.5){vec2 p=vec2(.24,.086);float row=floor(vU.y/p.y);vec2 q=vec2(vU.x/p.x+.5*mod(row,2.),vU.y/p.y),c=fract(q);float f=min(fine(vU.y,p.y),1.),h=hash1(vec2(floor(q.x),row)),
      wx=fwidth(vU.x)/p.x*.6,wy=fwidth(vU.y)/p.y*.6, // joints thinner than a pixel fade into the wall instead of crawling
      m=max(smoothstep(.055+wx,.02-wx,min(c.x,1.-c.x))*.04/(.04+wx),smoothstep((k<3.?.10:.13)+wy,.05-wy,min(c.y,1.-c.y))*.08/(.08+wy))*f;vec3 one=a*(k<3.?mix(1.,.80+.40*h,f):mix(1.,.93+.12*h,f));
      a=mix(one,k<3.?vec3(.33,.285,.225):a*.72,m*(k<3.?.72:.55));if(k<3.)a=mix(a,vec3(.46,.41,.37),smoothstep(.60,.86,big*.7+small*.35)*.34);a*=.84+.30*big;n=normalize(n+B*(smoothstep(.13,.02,c.y)-smoothstep(.87,.98,c.y))*.35*f);a*=.82+.18*smoothstep(.0,.5,vU.y);}
    else if(k<3.5){float p=.086,f=fine(vU.y,p),q=vU.y/p*6.2832;n=normalize(n+B*cos(q)*.7*f);a*=mix(.88,.74+.28*sin(q),f)*(.82+.3*big);gloss=.18;}
    else if(k>7.5&&k<8.5){thru=.55;ao=.55+.45*clamp(vU.y,0.,1.);a*=.8+.4*small;}
    else if(k>8.5&&k<9.5){float wear=smoothstep(.30,.62,texture(tNoise,vP.xz*.83).r*.6+texture(tNoise,vP.xz*.21).g*.5);a=mix(vec3(.115,.115,.12),a,.42+.58*wear);}
    else if(k>9.5&&k<10.5){a*=.78+.26*small+.20*big;}
    else if(k>10.5&&k<11.5)gloss=.8;
    else if(k>12.5&&k<13.5){ // render, put on with a round sweep of the trowel
      vec2 c=floor(vU*vec2(2.1,2.6)),f=fract(vU*vec2(2.1,2.6))-.5+(vec2(hash1(c),hash1(c+7.))-.5)*.5;float r=length(f*vec2(1.,.8)),way=hash1(c+3.)*6.283,h=sin(r*84.+way)*smoothstep(.10,.24,r)*smoothstep(.55,.36,r)*smoothstep(.15,.75,dot(f,vec2(cos(way),sin(way)))/max(r,.05))*smoothstep(.42,.62,texture(tNoise,vU*.37).r)*fine(vU.y,.045)*near;n=normalize(n+(T*f.x+B*f.y)/max(r,.05)*h*.26);n=normalize(n+(T*(small-.5)+B*(texture(tNoise,vU*1.3+.4).b-.5))*.10*near);
      a*=(.86+.24*big+.10*(small-.5))*(1.+.05*h);a=mix(a,a*vec3(.62,.60,.60),smoothstep(.42,.0,vU.y+small*.2)*.7);a=mix(a,vec3(.42,.33,.28),smoothstep(.70,.80,texture(tNoise,vec2(vU.x*1.3,vU.y*.22)).r)*.09);}
    else if(k>15.5){ // weathered timber: the grain runs along sawn pieces, and up the round ones
      vec2 q=k<16.5?vU:vU.yx;float g=texture(tNoise,vec2(q.x*.19,q.y*5.7)+vP.xz*.017).b,split=texture(tNoise,vec2(q.x*.13+.3,q.y*2.9)).r;a*=(.80+.40*big)*mix(1.,.62+.74*g,.25+.75*near);a*=1.-.55*smoothstep(.62,.72,split)*near;gloss=.04;}
    else if(k>14.5){if(bulbs>.5){k=6.;a*=bulbs;}else{a=mix(vec3(.30,.30,.28),a/max(a.r,.001),.15);gloss=.8;}}
    else if(k>13.5){ // sheets with flat pans and a narrow rib between them, dusty, and rusting from the foot
      float p=.19,f=fine(vU.x,p*.6),q=fract(vU.x/p),e=smoothstep(.02,.09,q)*smoothstep(.34,.27,q),side=(smoothstep(.0,.05,q)*smoothstep(.11,.06,q)-smoothstep(.25,.30,q)*smoothstep(.36,.31,q));n=normalize(n-T*side*1.1*f);
      float run=vnoise(vec2(vU.x*9.,vU.y*.5)),panel=hash1(vec2(floor(vU.x/.76),5.));a*=(.86+.10*panel+.16*big)*(.90+.16*run)*mix(1.,1.-.10*e-.22*abs(side),f);a=mix(a,vec3(.36,.34,.31),smoothstep(.55,.9,run)*.10);a=mix(a,vec3(.135,.062,.030),smoothstep(.20,.02,vU.y+small*.14)*.75);gloss=.2;}
    else if(k>11.5){ // a twig with leaves on both sides, cut out of a flat card; from far off it closes up
      vec2 q=vec2(abs(vU.x),vU.y);float s=(q.y-q.x*.42)*7.,f=fwidth(s),e=.92*sqrt(max(0.,sin(3.0*min(1.,q.y*.94+.08)))),w=abs(fract(s)-.5)*2.,leaf=smoothstep(.12,-.12,w-1.02*sqrt(max(0.,1.-q.x/max(e,.01))));
      cover=mix(max(leaf,smoothstep(.10,.05,q.x)*step(q.y,.9)),step(q.x,e*.8),smoothstep(.35,.9,f));if(cover<.3)discard;thru=.5;a*=.72+.5*q.x+.25*q.y;ao=.8;}
    vec3 col;
    if(k>5.5&&k<7.5)col=a*mix(1.,.86+.3*texture(tNoise,vP.xz*.23+vP.y*.2).a,step(max(a.r,a.g),1.2));
    else{col=shade(a,n,vP,ao,thru,gloss);
      if(k>4.5&&k<5.5||k>10.5&&k<11.5){vec3 r=reflect(-v,n);r.y=abs(r.y)*.9+.04;float fr=(k<6.?.06:.03)+.8*pow(clamp(1.-dot(n,v),0.,1.),4.);col+=skyBase(normalize(r))*fr*mix(.25,1.,skyVis(vP+vec3(0.,1.5,0.)));}}
    ${OUT}outColor.a=min(1.,vA*1.05)*cover;}`, ...more
})
/** Paint and patches lie on the road, so they are drawn a touch nearer than it. */
export const paintMaterial = () => kitMaterial({polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6, alphaToCoverage: false})

/** Lights that move, or are too small for src/lamps.js, glowing in damp air. Each is [x, y, z, r, g, b, size], in metres on the map. */
export function glows(list) {
  const p = [], c = [], s = [], i = []; list.forEach(([x, y, z, r, g, b, size], k) => { for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x, y, z); c.push(r, g, b); s.push(u, v, size) } i.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3) })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map(() => 0), 3)); g.setAttribute('tone', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('corner', new THREE.Float32BufferAttribute(s, 3)); g.setIndex(i)
  const m = new THREE.Mesh(g, material({
    uniforms: {power: {value: 1}}, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, side: THREE.DoubleSide,
    vertex: `in vec3 tone,corner;uniform float power;out vec3 vC;out vec2 vQ;void main(){vec4 c=viewMatrix*modelMatrix*vec4(position,1.);float d=length(c.xyz),w=max(corner.z,d*pix*3.);c.xyz*=1.-min(.35,d*.02)/d;c.xy+=corner.xy*w;vC=tone*(corner.z/w)*power;vQ=corner.xy;gl_Position=projectionMatrix*c;}`,
    fragment: `in vec3 vC;in vec2 vQ;void main(){float r=length(vQ);if(r>1.||reflecting>.5)discard;float g=pow(1.-r,3.)*.55+exp(-r*r*70.);outColor=vec4(1.-exp(-vC*g*exposure*.5),1.);}`
  })); m.renderOrder = 5; return m
}
