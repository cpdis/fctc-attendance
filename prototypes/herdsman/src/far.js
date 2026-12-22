// What stands beyond the maps: the rest of the lake and its reeds, the streets round it, and the city on the skyline.
import * as THREE from 'three'
import {HALF, clamp, data, height, lerp, noise, pixels, random, reeds, smooth} from './world.js'
import {CORNER, FINISH, PIXEL, material, OUT} from './light.js'

const REACH = 1400
const buffer = (p, n, more, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); for (const [k, a, s] of more) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); g.setIndex(idx); return g }
const bytes = b => Uint8Array.from(atob(b), c => c.charCodeAt(0)), whole = b => new Int16Array(bytes(b).buffer)

/** Trees past the edge of the maps, as pictures only. */
export function farTrees() {
  const raw = whole(data.far.trees), R = random(77), out = []
  for (let i = 0; i < raw.length; i += 4) { const x = raw[i] / 10, z = raw[i + 1] / 10, h = raw[i + 2] / 100, kind = raw[i + 3], k = kind === 1 ? 8 + Math.floor(R() * 3) : kind === 2 ? 11 + Math.floor(R() * 3) : Math.floor(R() * 8); out.push({x, z, y: .4, h, k, rot: R() * 6.283, s: h / 9.6, tint: R() * (kind === 2 ? .45 : 1), near: Math.hypot(x, z) < 620}) }
  return out
}
/** The satellite picture gives the far ground its colours, and the map says what is water and what is reeds. */
export async function farLand(scene, mirror) {
  const n = REACH * 2 / 5, [kind, tone] = await Promise.all([pixels(data.far.kind), pixels(data.far.tone)]), N = n / 2, STEP = 16, K = Math.floor(REACH * 2 / STEP)
  const at = (x, z) => { const i = clamp((x + REACH) / 5 | 0, 0, n - 1), j = clamp((z + REACH) / 5 | 0, 0, n - 1); return kind[(j * n + i) * 4] / 100 }
  const p = [], q = [], nor = [], c = [], reed = [], idx = [], ids = new Int32Array((K + 1) * (K + 1)).fill(-1)
  const point = (i, j) => {
    const k = j * (K + 1) + i; if (ids[k] >= 0) return ids[k]
    const x = -REACH + i * STEP, z = -REACH + j * STEP; let water = 0, bed = 0; for (const a of [-5, 0, 5]) for (const b of [-5, 0, 5]) { const t = at(x + a, z + b); if (t > 1.5) bed++; else if (t > .5) water++ }
    const m = clamp((z + REACH) / 10 | 0, 0, N - 1) * N + clamp((x + REACH) / 10 | 0, 0, N - 1)
    p.push(x, water > 4 ? -.8 : bed > 4 ? 1.55 + noise(x * .05, z * .05) * .5 : .7, z); nor.push((noise(x * .1, z * .1) - .5) * .3, 1, (noise(x * .1 + 9, z * .1) - .5) * .3); c.push(...[0, 1, 2].map(i => (tone[m * 4 + i] / 255) ** 2)); reed.push(bed / 9)
    return ids[k] = p.length / 3 - 1
  }
  for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) {
    const x = -REACH + (i + .5) * STEP, z = -REACH + (j + .5) * STEP; if (Math.max(Math.abs(x), Math.abs(z)) < HALF - STEP * .5 || Math.hypot(x, z) > REACH) continue
    const a = point(i, j), b = point(i + 1, j), d = point(i, j + 1), e = point(i + 1, j + 1); idx.push(a, d, b, b, d, e)
  }
  // Inside the maps the same reed beds stand as one solid block behind the reeds that are drawn singly.
  const land = p.length / 3, B = 4, M = HALF * 2 / B, own = new Map(), top = (i, j) => { const k = j * 999 + i; if (own.has(k)) return own.get(k); const x = -HALF + i * B, z = -HALF + j * B, d = reeds(clamp(x, 1 - HALF, HALF - 1), clamp(z, 1 - HALF, HALF - 1)); p.push(x, lerp(-.2, 1.5 + noise(x * .21, z * .21) * .55, smooth(3.4, 7.5, d)), z); nor.push((noise(x * .4, z * .4) - .5) * .5, 1, (noise(x * .4 + 9, z * .4) - .5) * .5); c.push(.16, .14, .07); reed.push(1); own.set(k, p.length / 3 - 1); return p.length / 3 - 1 }
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { let most = -9; for (const a of [0, 1]) for (const b of [0, 1]) most = Math.max(most, reeds(clamp(-HALF + (i + a) * B, 1 - HALF, HALF - 1), clamp(-HALF + (j + b) * B, 1 - HALF, HALF - 1))); if (most < 3.4) continue; const a = top(i, j), b = top(i + 1, j), d = top(i, j + 1), e = top(i + 1, j + 1); idx.push(a, d, b, b, d, e) }
  const m = new THREE.Mesh(buffer(p, nor, [['tone', c, 3], ['bed', reed, 1]], idx), material({
    lit: true, vertex: `in vec3 tone;in float bed;out vec3 vP,vN,vC;out float vR;${CORNER}void main(){vP=position;vN=normal;vC=tone;vR=bed;corner(vP);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fragment: `in vec3 vP,vN,vC;in float vR;${PIXEL}void main(){if(vP.y<clipY)discard;vec2 p=vP.xz;float l=length(vP-cameraPosition),near=smoothstep(320.,60.,l);vec4 M=texture(tNoise,p*.013),N=texture(tNoise,p*.21);
      float r=smoothstep(.35,.65,vR),tuft=mix(.5,N.b*.6+N.r*.4,near);vec3 s=mix(vec3(.115,.135,.050),vec3(.265,.215,.110),clamp(straw*.85+(M.a-.5)*.9,0.,1.))*mix(.80,.42+1.05*tuft,near);
      vec3 a=mix(vC*(.8+.4*N.g)*mix(1.,.86+.3*M.r,near),s,r);vec3 col=shadeFast(a,normalize(normalize(vN)+vec3(N.r-.5,0.,N.g-.5)*.8*near),vP,1.,vBase,.02);${FINISH}}`
  })); m.frustumCulled = false; m.layers.enable(mirror); scene.add(m)
}
/** Houses and sheds out there: walls, and a hipped roof on the small ones. */
export function farTown(scene) {
  const raw = whole(data.far.blocks), R = random(5), p = [], n = [], c = [], idx = []; if (!raw.length) return
  const face = (q, col) => { const o = p.length / 3, u = q[1].map((v, i) => v - q[0][i]), w = q[2].map((v, i) => v - q[0][i]), m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...m) || 1; for (const v of q) { p.push(...v); n.push(...m.map(a => a / l)); c.push(...col) } for (let i = 2; i < q.length; i++) idx.push(o, o + i - 1, o + i) }
  for (let i = 0; i < raw.length; i += 6) {
    let [x, z, w, d, a, h] = [raw[i] / 10, raw[i + 1] / 10, raw[i + 2] / 10, raw[i + 3] / 10, raw[i + 4] / 1000, raw[i + 5] / 10]; if (d > w) [w, d, a] = [d, w, a + Math.PI / 2]
    const small = w * d < 520, C = Math.cos(a), S = Math.sin(a), at = (u, y, v) => [x + u * C - v * S, y, z + u * S + v * C], t = R(), wall = t < .4 ? [.46, .42, .35] : t < .7 ? [.36, .24, .17] : [.50, .49, .47], q = R(), roof = small ? q < .45 ? [.26, .12, .075] : q < .75 ? [.17, .165, .16] : [.33, .33, .33] : [.42, .43, .44], y = .5, H = small ? 2.7 + (h > 6.5 ? 2.6 : 0) : Math.max(4.5, h), e = small ? .6 : 0, W = w / 2, D = d / 2
    for (const [u0, v0, u1, v1] of [[-W, -D, W, -D], [W, -D, W, D], [W, D, -W, D], [-W, D, -W, -D]]) face([at(u0, y, v0), at(u1, y, v1), at(u1, y + H, v1), at(u0, y + H, v0)], wall)
    const A = at(-W - e, y + H, -D - e), B = at(W + e, y + H, -D - e), E = at(W + e, y + H, D + e), F = at(-W - e, y + H, D + e)
    if (small) { const up = y + H + D * .44, r = Math.max(0, W - D), P = at(-r, up, 0), Q = at(r, up, 0); face([A, P, Q, B], roof); face([E, Q, P, F], roof); face([B, Q, E], roof); face([F, P, A], roof) } else face([A, F, E, B], roof)
  }
  const m = new THREE.Mesh(buffer(p, n, [['tone', c, 3]], idx), material({
    side: THREE.DoubleSide, vertex: 'in vec3 tone;out vec3 vP,vN,vC;void main(){vP=position;vN=normal;vC=tone;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
    fragment: `in vec3 vP,vN,vC;void main(){vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.);vec3 a=vC;if(abs(n.y)<.3){float u=dot(vP.xz,vec2(-n.z,n.x));a=mix(a,vec3(.05,.06,.07),step(.62,fract(u*.24))*step(1.4,vP.y)*step(fract(vP.y*.36),.42)*.85);}vec3 col=shade(a,n,vP,1.,0.,.04);${OUT}}`
  })); scene.add(m)
}
// The city, 7 km to the south-east. Places and heights of its tallest towers, metres from the timber bridge.
const TOWERS = [[4196, 4310, 249, 42], [3926, 4478, 244, 40], [4262, 4377, 214, 38], [3582, 4377, 163, 44], [4035, 4420, 162, 40], [4120, 4250, 146, 46], [3860, 4560, 171, 40], [4330, 4460, 140, 44], [3990, 4290, 132, 50], [4080, 4590, 128, 46], [4420, 4330, 118, 48], [3740, 4460, 116, 50], [4210, 4540, 108, 52], [3660, 4300, 96, 60], [4500, 4480, 92, 60], [3820, 4330, 88, 64], [4560, 4260, 80, 60], [3500, 4460, 78, 66]]
export function city(scene, mirror) {
  const p = [], n = [], idx = [], [cx, cz] = data.centre ?? [0, 0], [ex, ez] = data.eye, D = 1080
  for (const [x, z, h, w] of TOWERS) { const dx = x - cx - ex, dz = z - cz - ez, d = Math.hypot(dx, dz), k = D / d, ux = dx / d, uz = dz / d, W = w * k / 2, top = 1.7 + (h + 8) * k, X = ex + ux * D, Z = ez + uz * D, o = p.length / 3; for (const [s, y] of [[-1, 0], [1, 0], [1, top], [-1, top]]) { p.push(X - uz * W * s, y, Z + ux * W * s); n.push(-ux, 0, -uz) } idx.push(o, o + 1, o + 2, o, o + 2, o + 3) }
  const m = new THREE.Mesh(buffer(p, n, [], idx), material({side: THREE.DoubleSide, vertex: 'out vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
    fragment: `in vec3 vP;void main(){vec3 d=normalize(vP-cameraPosition),s=skyBase(vec3(d.x,max(d.y,.012),d.z));outColor=vec4(film(mix(s*vec3(.50,.56,.66),s,.34)),1.);}`})); m.layers.enable(mirror); m.frustumCulled = false; scene.add(m)
}
