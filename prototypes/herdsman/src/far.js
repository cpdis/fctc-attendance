// What stands beyond the near ground: the rest of the lake and its reeds, the real hills, trees, houses, power poles and city. All of it is built
// once in world metres and stays put while you move, cut into blocks so that what is behind you costs nothing. Nothing here is worked out while you
// run: which things are near enough to look better is settled by distance, in the programs of the graphics chip.
import * as THREE from 'three'
import {COLS, ROWS, SHADOWS, T, X0, Z0, exists, noise, random, trail, trees} from './world.js'
import {TONE} from './turf.js'
import {FAR_OFF, FINISH, LOW_SUN, NEAR, OUT, PIXEL_ALONE, U, material} from './light.js'
import {B, MIDDLE, NEARER, SECTORS, atlas, block, columns, drop, known, lie, tones, unfold} from './beyond.js'

/** The part. It gives back `ground(x, z)`, the height of land anywhere with the earth's curve taken off, and what each piece of it is, for counting. */
export async function far(stage) {
  await unfold(); const {scene, mirror} = stage, own = {}; shades()
  const add = (name, list) => { own[name] = list; for (const m of list) { m.matrixAutoUpdate = false; m.layers.enable(mirror); m.name = name; m.renderOrder = FAR_OFF[name]; scene.add(m) } }
  add('land', land()); await stage.step(); add('crowns', crowns(stage.forest)); add('walls', walls()); add('poles', [poles()])
  return {own, ground: (x, z) => lie(x, z) - drop(x, z)}
}
const sphere = (g, p, pick, more = 0) => { const b = new THREE.Box3(), v = new THREE.Vector3(); pick(i => b.expandByPoint(v.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]))); g.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += more; return g }

// ---------------------------------------------------------------- the lie of the land
/** A coarse picture of the whole lake, for whatever is too far off for the maps that roll along with you: reeds, how much sky and how much sun the trees leave open, and how high the ground is. See farMap in src/light.js. */
function shades() {
  const S = 8, w = COLS * T / S, h = ROWS * T / S, px = new Uint8Array(w * h * 4), leaf = new Float32Array(w * h), crown = new Float32Array(w * h), y = new Float32Array(w * h), {az, alt} = SHADOWS, dx = Math.sin(az * Math.PI / 180), dz = -Math.cos(az * Math.PI / 180), rise = Math.tan(alt * Math.PI / 180) * S
  for (const t of trees()) { const r = Math.max(4, t.h * .38), i0 = (t.x - X0) / S - .5, j0 = (t.z - Z0) / S - .5, n = Math.ceil(r / S + .5); for (let j = Math.round(j0) - n; j <= Math.round(j0) + n; j++) for (let i = Math.round(i0) - n; i <= Math.round(i0) + n; i++) if (i >= 0 && j >= 0 && i < w && j < h) { const c = Math.max(0, Math.min(1, (r + S / 2 - Math.hypot(i - i0, j - j0) * S) / S)) * Math.min(1, r / S), k = j * w + i; leaf[k] += c; if (c > .2) crown[k] = Math.max(crown[k], t.h) } }
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) y[k] = lie(X0 + (i + .5) * S, Z0 + (j + .5) * S)
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k++) {
    let thick = leaf[k] * .5; for (let q = 1; q < 13; q++) { const a = Math.round(i + dx * q), b = Math.round(j + dz * q); if (a < 0 || b < 0 || a >= w || b >= h) break; const m = b * w + a, up = y[k] + rise * q - y[m]; if (up < crown[m] * .95) thick += leaf[m] * (up < crown[m] * .3 ? .55 : 1) }
    px[k * 4] = known(X0 + (i + .5) * S, Z0 + (j + .5) * S) === 2 ? 255 : 0; px[k * 4 + 1] = 255 * Math.exp(-leaf[k] * .9); px[k * 4 + 2] = 255 * Math.exp(-thick * .8); px[k * 4 + 3] = Math.max(0, Math.min(255, y[k] * 10))
  }
  const t = new THREE.DataTexture(px, w, h, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; U.tFar.value = t; U.farBox.value.set(X0, Z0, COLS * T, ROWS * T)
}
const G = 16, K = 256, GX = MIDDLE[0] - K / 2 * G, GZ = MIDDLE[1] - K / 2 * G // squares of land, how many along each side, and the corner they begin at
/** Bare ground out to 9 km from real heights, coloured by a satellite picture taken two days before this run, with the lake and its reed beds. */
function land() {
  const n = K + 1, q = new Uint8Array(n * n), X = new Float32Array(n * n), Z = new Float32Array(n * n), Y = new Float32Array(n * n), shore = new Uint8Array(n * n)
  const share = (x, z, d, what) => { let c = 0; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (known(x + a * d, z + b * d) === what) c++; return c }
  const top = (x, z) => 1.42 + noise(x * .05, z * .05) * .36
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    let x = GX + i * G, z = GZ + j * G; const w = share(x, z, 8, 1), r = share(x, z, 8, 2), kind = q[k] = w > 4 ? 1 : r > 4 ? 2 : 0
    // A corner that lies by a shore moves onto it, so that shores run as they do on the finer map instead of in steps of 16 m.
    if ((w || r) && w < 9 && r < 9) { const f = (x, z) => share(x, z, 5, w ? 1 : 2) / 9 - .5, s = f(x, z), gx = f(x + 8, z) - f(x - 8, z), gz = f(x, z + 8) - f(x, z - 8), l = Math.hypot(gx, gz); if (l > .15) { const m = Math.max(-7.5, Math.min(7.5, -s / (l * l) * 16)); x += gx / l * m * Math.min(1, l * 2); z += gz / l * m * Math.min(1, l * 2); shore[k] = w ? 2 : 1 } }
    X[k] = x; Z[k] = z; Y[k] = shore[k] === 2 ? -.05 : shore[k] ? Math.max(lie(x, z), .3) : kind === 1 ? -.8 : kind === 2 ? top(x, z) : Math.max(lie(x, z), .3) // clear of the water, or the two would flicker
  }
  // Fewer, larger pieces where the land is flat and no shore runs, and more where it bends, joined without gaps (the method is known as RTIN). `need` is how badly each corner is wanted.
  const need = new Float32Array(n * n), way = Array.from({length: Math.ceil(trail.length / 60)}, (_, i) => trail.at(i * 60)), want = k => { const i = k % n, j = k / n | 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const m = k + b * n + a; if ((!a || !b) && i + a >= 0 && i + a < n && j + b >= 0 && j + b < n && q[m] !== q[k]) return true } return shore[k] > 0 }
  const slack = (x, z) => { let d = 1e9; for (const p of way) d = Math.min(d, Math.hypot(p[0] - x, p[1] - z)); return .15 + Math.max(0, d - 150) * .0008 }
  const loose = new Float32Array(33 * 33); for (let j = 0; j < 33; j++) for (let i = 0; i < 33; i++) loose[j * 33 + i] = slack(GX + i * 8 * G, GZ + j * 8 * G)
  const HALVES = K * K * 2 - 2
  for (let t = HALVES - 1; t >= 0; t--) { // every triangle of every size, the smallest first, so that a corner is wanted as badly as any that hangs on it
    let id = t + 2, ax = 0, ay = 0, bx = 0, by = 0, cx = 0, cy = 0; if (id & 1) bx = by = cx = K; else ax = ay = cy = K
    while ((id >>= 1) > 1) { const mx = ax + bx >> 1, my = ay + by >> 1; if (id & 1) { bx = ax; by = ay; ax = cx; ay = cy } else { ax = bx; ay = by; bx = cx; by = cy } cx = mx; cy = my }
    const mx = ax + bx >> 1, my = ay + by >> 1, m = my * n + mx; let e = need[m]; if (e < 9) e = !(mx & 7) && !(my & 7) || want(m) ? 9 : Math.max(e, Math.abs((Y[ay * n + ax] + Y[by * n + bx]) / 2 - Y[m]) / loose[(my >> 3) * 33 + (mx >> 3)])
    if (t < HALVES - K * K) e = Math.max(e, need[(ay + cy >> 1) * n + (ax + cx >> 1)], need[(by + cy >> 1) * n + (bx + cx >> 1)]); need[m] = e
  }
  const p = [], nor = [], reed = [], ids = new Int32Array(n * n).fill(-1), S = 3, cells = Array.from({length: S * S + SECTORS / 2}, () => [])
  const put = (x, y, z, wild, bed) => { const e = 30, nx = wild ? (noise(x * .1, z * .1) - .5) * .3 : (lie(x - e, z) - lie(x + e, z)) / (2 * e), nz = wild ? (noise(x * .1 + 9, z * .1) - .5) * .3 : (lie(x, z - e) - lie(x, z + e)) / (2 * e), l = Math.hypot(nx, 1, nz); p.push(x, y - drop(x, z), z); nor.push(nx / l, 1 / l, nz / l); reed.push(bed); return p.length / 3 - 1 }
  const id = (i, j) => { const k = j * n + i; if (ids[k] < 0) ids[k] = put(X[k], Y[k], Z[k], q[k] > 0 || shore[k] > 0, q[k] === 2 || shore[k] === 1 ? 1 : 0); return ids[k] }
  const lay = (ax, ay, bx, by, cx, cy) => { const mx = ax + bx >> 1, my = ay + by >> 1; if (Math.abs(ax - cx) + Math.abs(ay - cy) > 1 && need[my * n + mx] > 1) { lay(cx, cy, ax, ay, mx, my); lay(bx, by, cx, cy, mx, my) } else cells[Math.min(S - 1, (ay + by + cy) / 3 / K * S | 0) * S + Math.min(S - 1, (ax + bx + cx) / 3 / K * S | 0)].push(id(ax, ay), id(bx, by), id(cx, cy)) }
  lay(0, 0, K, K, K, 0); lay(K, K, 0, 0, 0, K); const flip = c => { for (let i = 0; i < c.length; i += 3) { const [a, b, d] = [c[i] * 3, c[i + 1] * 3, c[i + 2] * 3]; if ((p[b + 2] - p[a + 2]) * (p[d] - p[a]) < (p[b] - p[a]) * (p[d + 2] - p[a + 2])) { c[i + 1] = d / 3; c[i + 2] = b / 3 } } return c } // all face up
  // Farther out the land is laid in rings, wider and wider apart, so a hill 2 km off has as much shape as it needs. They begin a little inside the square and below it.
  const RINGS = 24, TURNS = 192, first = p.length / 3, half = K / 2 * G - 20
  for (let k = 0; k <= RINGS; k++) for (let t = 0; t < TURNS; t++) { const a = (t + .5) / TURNS * Math.PI * 2, s = Math.sin(a), c = -Math.cos(a), sq = half / Math.max(Math.abs(s), Math.abs(c)), f = k / RINGS, r = sq * (1 - f) ** 3 + (1 - (1 - f) ** 3) * half * (9100 / half) ** f, x = MIDDLE[0] + s * r, z = MIDDLE[1] + c * r, w = known(x, z) === 1; put(x, w ? Math.min(-.8, lie(x, z)) : lie(x, z) - (k ? 0 : .5), z, false, 0) }
  for (let k = 0; k < RINGS; k++) for (let t = 0; t < TURNS; t++) { const u = (t + 1) % TURNS, a = first + k * TURNS + t, b = first + k * TURNS + u; cells[S * S + (t * SECTORS / 2 / TURNS | 0)].push(a, b, a + TURNS, b, b + TURNS, a + TURNS) }
  const at = new THREE.Float32BufferAttribute(p, 3), no = new THREE.Float32BufferAttribute(nor, 3), be = new THREE.Float32BufferAttribute(reed, 1), mat = landMaterial()
  return cells.filter(c => c.length).map(flip).map(c => { const g = new THREE.BufferGeometry(); g.setAttribute('position', at); g.setAttribute('normal', no); g.setAttribute('bed', be); g.setIndex(c); return new THREE.Mesh(sphere(g, p, each => c.forEach(each)), mat) })
}
const SHEEN = '.88' // how light grass is from above, all in all: see `sheen` in src/ground.js
const landMaterial = () => material({
  lit: true, uniforms: {tNear: {value: tones.near}, tWide: {value: tones.far}, tLaid: {value: tones.laid}},
  // Where the near ground gives way speck by speck this land already lies whole behind it, a little lower, so that no speck looks through to nothing.
  vertex: `in float bed;out vec3 vP,vN;out float vR;void main(){vP=position;float in_=smoothstep(${NEAR[1] + 6}.,${NEAR[0] - 8}.,distance(vP.xz,cameraPosition.xz));vP.y=max(vP.y-in_*(.3+bed*.8),min(vP.y,.16));vN=normal;vR=bed;gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}`,
  fragment: `in vec3 vP,vN;in float vR;uniform sampler2D tNear,tWide,tLaid;${TONE}${PIXEL_ALONE}${LOW_SUN}void main(){vec2 low=lowSun(),g=vP.xz;if(distance(g,cameraPosition.xz)<${NEAR[0] - 10}.)discard;corner(vP);float l=length(vP-cameraPosition),near=smoothstep(420.,120.,l);vec4 M=texture(tNoise,g*.013),N=texture(tNoise,g*.21);
    vec2 q=(g-vec2(${B.lake[0]}.,${B.lake[1]}.))/vec2(${B.lake[2] * 5}.,${B.lake[3] * 5}.),e=min(q,1.-q);vec3 t=texture(tWide,(g+${B.r}.)/${B.r * 2}.).rgb;t=mix(t,texture(tNear,q).rgb,smoothstep(0.,.05,min(e.x,e.y)));t*=t*.5;
    // Up close the beds match the reeds that stand there. From above they look mauve-brown where the bulrush is dry and green where the sedge grows. Farther off the picture says how pale.
    vec4 F=farMap(g);float r=smoothstep(.35,.65,max(F.r,vR*.5)),dry=smoothstep(-.03,.06,(t.r-t.g)/(t.r+t.g)),tuft=mix(.5,N.b*.6+N.r*.4,near),away=smoothstep(230.,700.,l);vec3 s=reedTone(M.a+(dry-.5)*.6*away)*mix(.62,.30+.95*tuft,near)*mix(1.,.6+7.*dot(t,vec3(.33)),away)*mix(.3,1.,smoothstep(.2,1.2,vP.y));
    
    // The near ground has its own idea of the colours: this year's grass, litter under trees, what is mown and what is laid. The land begins with those and has the picture's own by half a kilometre.
    vec4 L=texture(tLaid,(g-farBox.xy)/farBox.zw);vec3 u=turfTone(dryAt(g,12.,L.r),.5,mix(.5,N.g,.7))*${SHEEN};if(bare>0.){vec4 V=texture(tNoise,g*.0287+.37),W=texture(tNoise,g*.10625);float up=smoothstep(1.,3.,vP.y)*bare*(1.-L.r);u=mix(u,turfTone(1.,.5,N.g)*${SHEEN}*1.1,up*smoothstep(.30,.62,V.a*.5+W.r*.25+V.g*.25)*.9);u=mix(u,vec3(.34,.28,.20),up*smoothstep(.50,.62,V.r*.55+W.r*.3+W.g*.15)*.35);}u=mix(u,vec3(.085,.068,.048),smoothstep(.65,.25,F.g)*(1.-L.r));u=mix(mix(u,vec3(.36,.30,.21),L.g),vec3(.17,.165,.15),L.b);
    t=mix(t*1.3*mix(1.,(.8+.4*N.g)*(.86+.3*M.r),near),u,smoothstep(650.,240.,l)*step(0.,min(g.x-farBox.x,min(g.y-farBox.y,min(farBox.x+farBox.z-g.x,farBox.y+farBox.w-g.y)))));vec3 a=mix(t,s,r);vec3 col=shadeFast(a,normalize(normalize(vN)+vec3(N.r-.5,0.,N.g-.5)*.8*near),vP,mix(low.x,1.,r),vBase*mix(1.,standing(cameraPosition-vP,.85),r)*mix(low.y,1.,r),.02);${FINISH}}`
})

// ---------------------------------------------------------------- trees past the edge of the lake's own
const CLOSE = 4 // tiles past the last of the lake's own. As far as that the forest draws the trees with its own pictures, and past it each is a crown
/** One crown for every real tree, always turned to face you. They are a few pixels tall and solid to the ground, so none hangs in the air. */
function crowns(forest) {
  const [X, Z, H, W, L] = columns('trees'), R = random(77), cells = Array.from({length: SECTORS}, () => []), close = [], near = new Uint8Array(COLS * ROWS)
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) if (exists(i, j)) for (let b = Math.max(0, j - CLOSE); b <= Math.min(ROWS - 1, j + CLOSE); b++) for (let a = Math.max(0, i - CLOSE); a <= Math.min(COLS - 1, i + CLOSE); a++) near[b * COLS + a] = 1
  for (let k = 0; k < X.length; k++) {
    const x = X[k] / 2, z = Z[k] / 2, s = R(), i = Math.floor((x - X0) / T), j = Math.floor((z - Z0) / T), h = H[k] / 8; if (exists(i, j)) continue // the forest has it already
    if (forest?.add && i >= 0 && j >= 0 && i < COLS && j < ROWS && near[j * COLS + i]) { close.push({x, z, y: lie(x, z) - drop(x, z), h: Math.min(h, 17), kind: h > 10.5 ? s < .6 ? 1 : 0 : s < (h > 6 ? .55 : .3) ? 0 : s < (h > 6 ? .85 : .5) ? 1 : 2}); continue } // only the small ones are round
    cells[block(x, z) >> 1].push([x, lie(x, z) - drop(x, z) - .5, z, h + .5, W[k] / 8, L[k] / 31, s])
  }
  if (close.length) forest.add(close)
  const quad = new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3), mat = material({
    lit: true, side: THREE.DoubleSide, alphaToCoverage: true, uniforms: {map: {value: atlas()}},
    vertex: `in vec4 iA;in vec3 iB;out vec3 vP;out vec2 vUv;out vec4 vH;flat out vec3 vTo,vC;void main(){vec2 to=normalize(cameraPosition.xz-iA.xz);float k=floor(iB.z*7.999),r=iB.z*31.;
      vP=iA.xyz+vec3(to.y*position.x*iB.x*.62,position.y*iA.w*1.08,-to.x*position.x*iB.x*.62);vUv=vec2((k+.5+position.x*(fract(r)<.5?-.46:.46))/8.,position.y);vTo=vec3(to.x,0.,to.y);
      vC=mix(vec3(.030,.033,.019),vec3(.029,.043,.019),iB.y)*(.7+.6*fract(r*3.7));vH=hazeAt(vec3(vP.x,max(vP.y,4.),vP.z));gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}`,
    fragment: `in vec3 vP;in vec2 vUv;in vec4 vH;flat in vec3 vTo,vC;uniform sampler2D map;void main(){vec4 t=texture(map,vUv);if(t.a<.1)discard;t.rgb/=t.a;vec2 e=t.rg*2.-1.;vec3 n=normalize(vec3(vTo.z,0.,-vTo.x)*e.x+vec3(0.,e.y,0.)+vTo*sqrt(max(0.,1.-dot(e,e))));
      vec3 col=vC*(.45+1.1*t.b)*lightOn(n,vTo,mix(.35,1.,t.b),t.b,smoothstep(.12,.7,vUv.y)*.7,.25);outColor=vec4(film(mix(col,vH.rgb,vH.a)),t.a);}`
  })
  return cells.filter(c => c.length).map(c => {
    c.sort((p, q) => Math.hypot(p[0] - MIDDLE[0], p[2] - MIDDLE[1]) - Math.hypot(q[0] - MIDDLE[0], q[2] - MIDDLE[1])); const g = new THREE.InstancedBufferGeometry(), a = new Float32Array(c.length * 4), b = new Float32Array(c.length * 3), p = new Float32Array(c.length * 3)
    c.forEach((t, i) => { a.set(t.slice(0, 4), i * 4); b.set(t.slice(4), i * 3); p.set(t.slice(0, 3), i * 3) }); g.setAttribute('position', quad); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(b, 3))
    g.instanceCount = c.length; return new THREE.Mesh(sphere(g, p, each => c.forEach((_, i) => each(i)), 25), mat)
  })
}

// ---------------------------------------------------------------- walls and roofs
/** Faces in blocks. One that looks away from everywhere you can be is left out, which is most of the backs of houses. */
class Walls {
  constructor() {
    this.parts = Array.from({length: SECTORS * 2}, () => ({p: [], n: [], c: [], w: [], i: []})); const way = Array.from({length: Math.ceil(trail.length / 80)}, (_, i) => trail.at(i * 80)), A = this.A = 360
    // How far the trail reaches in each direction, and with it everywhere you can be, which is within some 450 m of it.
    this.reach = Float32Array.from({length: A}, (_, k) => { const a = k / A * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return way.reduce((m, p) => Math.max(m, p[0] * c + p[1] * s), -1e9) + 470 })
  }
  at(x, z) { this.x = x; this.z = z; return this.part = this.parts[block(x, z)] }
  /** A face that is always wanted. */
  both(q, col, kind, foot) { this.all = true; this.face(q, col, kind, foot); this.all = false }
  face(q, col, kind, foot) { // u runs along a wall, and y is counted from its foot
    const a = q[0], b = q[1], d = q[q.length - 1], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let mx = uy * vz - uz * vy, my = uz * vx - ux * vz, mz = ux * vy - uy * vx; const l = Math.hypot(mx, my, mz) || 1; mx /= l; my /= l; mz /= l
    // Outward is away from the middle of the house, or up. You are at most some 15 m above the lake, and never see a flat roof higher than that.
    const flat = Math.hypot(mx, mz), s = Math.abs(my) > .5 ? Math.sign(my) : Math.sign(mx * ((a[0] + b[0]) / 2 - this.x) + mz * ((a[2] + b[2]) / 2 - this.z)) || 1; mx *= s; my *= s; mz *= s
    if (this.all) { if (Math.abs(my) < .5 && mx * (this.x - MIDDLE[0]) + mz * (this.z - MIDDLE[1]) > 0) { mx *= -1; mz *= -1 } } else if (flat < .05 ? a[1] > 16 : flat * this.reach[Math.round((Math.atan2(mz, mx) / 6.283185 + 1) * this.A) % this.A] + my * 16 < mx * a[0] + my * a[1] + mz * a[2]) return
    const {p, n, c, w, i} = this.part, o = p.length / 3, ul = Math.hypot(ux, uz) || 1
    for (const v of q) { p.push(v[0], v[1], v[2]); n.push(mx * 127, my * 127, mz * 127, kind); c.push(Math.sqrt(col[0]) * 255, Math.sqrt(col[1]) * 255, Math.sqrt(col[2]) * 255, 0); w.push(((v[0] - a[0]) * ux + (v[2] - a[2]) * uz) / ul, v[1] - foot) } for (let k = 2; k < q.length; k++) i.push(o, o + k - 1, o + k)
  }
  build() {
    const m = material({
      side: THREE.DoubleSide, vertex: 'in vec4 tone,turn;in vec2 wall;out vec3 vP,vN,vC,vW;void main(){vP=position;vN=turn.xyz;vC=tone.rgb*tone.rgb;vW=vec3(wall,turn.w*127.);gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}',
      fragment: `in vec3 vP,vN,vC,vW;void main(){vec3 v=normalize(cameraPosition-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;float px=pix*distance(vP,cameraPosition),k=floor(vW.z+.5);vec3 a=vC,col;float g=.04;
        // The sun is so low that the next house and its trees keep it off all but the tops of ordinary houses.
        float s=farLit(vP)*(vW.y<0.?.3:mix(.3,1.,smoothstep(1.5,mix(9.,6.,smoothstep(.02,.11,sun.y)),vW.y)));
        // Windows are drawn where they can be seen, and thin out to the right shade of grey where they cannot.
        if(k>.5&&k<1.5)a=mix(vec3(.055,.062,.034),a*.82,smoothstep(-.3,2.6,vW.y)); // hedges, fences and the next house stand before the foot of a house
        if(k>.5){float fine=smoothstep(1.6,.5,px),row,cut;
          if(k<1.5){row=step(.9,mod(vW.y,2.7))*step(mod(vW.y,2.7),2.1);cut=mix(.28,row*step(.52,fract(vW.x*.23+.1)),fine);a=mix(a,vec3(.06,.07,.085),cut*.8);}
          else if(k<2.5){row=smoothstep(.0,.25,sin(vW.y*1.963));cut=mix(.45,row*(.6+.4*step(.3,fract(vW.x*.31))),smoothstep(2.6,.9,px));a=mix(a,vec3(.07,.085,.105),cut*.85);g=.3;}
          else{row=step(.35,fract(vW.y*.27));cut=mix(.72,row*step(.12,fract(vW.x*.33)),smoothstep(2.4,.8,px));a=mix(a*.7,vec3(.035,.05,.07),cut);g=.9;}}
        vec3 r=reflect(-v,n);r.y=abs(r.y)+.03;col=a*lightOn(n,v,1.,1.,s,0.);if(k>1.5&&abs(n.y)<.5){float f=(.10+.75*pow(clamp(1.-dot(n,v),0.,1.),4.))*g;vec3 s=skyBase(normalize(r));col=mix(col,s*vec3(.80,.92,1.),f+(k>2.5?.22:.04));col+=sunCol*pow(max(dot(normalize(r),sun),0.),60.)*g*.5;}${OUT}}`
    })
    return this.parts.filter(q => q.i.length).map(({p, n, c, w, i}) => {
      const g = new THREE.BufferGeometry(), at = new Float32Array(p); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('turn', new THREE.BufferAttribute(new Int8Array(n), 4, true)); g.setAttribute('tone', new THREE.BufferAttribute(new Uint8Array(c), 4, true)); g.setAttribute('wall', new THREE.BufferAttribute(new Float32Array(w), 2))
      g.setIndex(new THREE.BufferAttribute(at.length > 196605 ? new Uint32Array(i) : new Uint16Array(i), 1)); return new THREE.Mesh(sphere(g, at, each => { for (let k = 0; k < at.length / 3; k++) each(k) }), m)
    })
  }
}
function walls() { const W = new Walls(); homes(W); city(W); return W.build() }
/** Every house, shed and block past the streets nearby that shows from somewhere round the lake: real outline, real place, roof colour from the satellite. */
function homes(W) {
  const [X, Z, WI, DE, A, H, RGB, K] = columns('homes')
  for (let i = 0; i < X.length; i++) {
    const x = X[i] / 2, z = Z[i] / 2, w = WI[i] / 10, d = DE[i] / 10, a = A[i] / 255 * Math.PI, h = H[i] / 8, kind = K[i] & 3, white = K[i] >> 2 & 1, roof = [RGB[i] >> 10, RGB[i] >> 5 & 31, RGB[i] & 31].map(v => (v / 31) ** 2 * .62), R = random(X[i] * 7 + Z[i] * 13 + 90000)
    const warm = roof[0] / Math.max(.01, roof[2]), dark = roof[0] + roof[1] + roof[2] < .42, t = .86 + R() * .28, wall = (white ? [.66, .65, .62] : kind ? [.47, .46, .43] : warm > 1.65 ? [.40, .31, .215] : dark ? [.52, .49, .43] : [.46, .42, .36]).map(v => v * t)
    const C = Math.cos(a), S = Math.sin(a), y = lie(x, z) - drop(x, z), foot = y - 1.5, top = y + h, at = (u, v, h) => [x + u * C - v * S, h, z + u * S + v * C], P = w / 2, Q = d / 2, q = [[-P, -Q], [P, -Q], [P, Q], [-P, Q]]; W.at(x, z)
    if (!kind && Math.hypot(x - MIDDLE[0], z - MIDDLE[1]) > NEARER) { // a house well over a kilometre off is one wall from its leftmost corner to its rightmost, and the slope of roof above it
      const l = Math.hypot(x - MIDDLE[0], z - MIDDLE[1]), ox = (z - MIDDLE[1]) / l, oz = (MIDDLE[0] - x) / l, side = p => p[0] * ox + p[2] * oz, up = top + Q * .46, r = Math.max(.2, P - Q), pick = (k, y) => q.map(([u, v]) => at(u * k, v * k, y)).sort((a, b) => side(a) - side(b)), c = pick(1, 0), ridge = [at(-r, 0, up), at(r, 0, up)].sort((a, b) => side(a) - side(b)), A = c[0], E = c[3], e = 1 + .5 / P, g = pick(e, top - .1)
      W.both([[A[0], foot, A[2]], [E[0], foot, E[2]], [E[0], top, E[2]], [A[0], top, A[2]]], wall, 1, foot + 1.5); W.both([g[0], g[3], ridge[1], ridge[0]], roof, 0, foot + 1.5); continue
    }
    q.forEach(([u, v], i) => { const [s, t] = q[(i + 1) % 4]; W.face([at(u, v, foot), at(s, t, foot), at(s, t, top), at(u, v, top)], wall, kind === 2 ? 2 : 1, foot + 1.5) })
    if (kind) W.face(q.map(([u, v]) => at(u, v, top)), roof, 0, foot + 1.5)
    else { const up = top + Q * .46, r = Math.max(.2, P - Q), e = .5, I = at(-r, 0, up), J = at(r, 0, up), [A, B, E, F] = q.map(([u, v]) => at(u + Math.sign(u) * e, v + Math.sign(v) * e, top - .1)); W.face([A, I, J, B], roof, 0, foot + 1.5); W.face([E, J, I, F], roof, 0, foot + 1.5); W.face([B, J, E], roof, 0, foot + 1.5); W.face([F, I, A], roof, 0, foot + 1.5) }
  }
}
/** The city: each tall building from its own outline, with its own height and top. */
function city(W) {
  const COL = [[.30, .34, .38], [.42, .40, .37], [.50, .48, .45]]
  for (const [kind, y0, y1, ring] of B.city) {
    const n = ring.length / 2, x0 = ring[0], z0 = ring[1], y = lie(x0, z0) - drop(x0, z0), top = k => y + (y1[k] ?? y1), P = Array.from({length: n}, (_, k) => [ring[k * 2], ring[k * 2 + 1]]), R = random(x0 * 31 + z0), t = .8 + R() * .4, col = COL[kind].map(v => v * t); W.at(P.reduce((s, p) => s + p[0], 0) / n, P.reduce((s, p) => s + p[1], 0) / n)
    P.forEach(([x, z], k) => { const j = (k + 1) % n, [u, w] = P[j]; W.face([[x, y + y0, z], [u, y + y0, w], [u, top(j), w], [x, top(k), z]], col, kind ? 2 : 3, y) })
    if (!Array.isArray(y1) && y + y1 > 16) continue // nobody sees that roof
    for (const t of THREE.ShapeUtils.triangulateShape(P.map(q => new THREE.Vector2(...q)), [])) W.face(t.map(k => [P[k][0], top(k), P[k][1]]), [.30, .30, .30], 0, 0)
  }
}

/** Power poles with their arms, and masts. Never drawn thinner than most of a pixel: past that they fade instead. */
function poles() {
  const p = [], e = [], idx = [], [X, Z, H] = columns('poles'), all = Array.from(X, (x, i) => [x / 2, Z[i] / 2, H[i]])
  const line = (x0, y0, z0, x1, y1, z1, w0, w1) => { const o = p.length / 3, up = Math.abs(y1 - y0) > Math.hypot(x1 - x0, z1 - z0) ? 1 : 0; for (const [x, y, z, w] of [[x0, y0, z0, w0], [x1, y1, z1, w1]]) for (const s of [-1, 1]) { p.push(x, y, z); e.push(s, w / 2, up) } idx.push(o, o + 1, o + 3, o, o + 3, o + 2) }
  for (const [x, z, h] of all) {
    const y = lie(x, z) - drop(x, z); if (h > 30) { line(x, y, z, x, y + h, z, 2.2, .7); line(x, y + h * .84, z, x, y + h * .95, z, 2.6, 2.6); continue }
    if (h > 25) { for (const [a, b, u, v] of [[0, .7, 5, 5], [.7, .86, 5, 17], [.86, 1, 17, 17]]) line(x, y + h * a, z, x, y + h * b, z, u, v); continue } // a water tower: a bowl on a shaft
    let best = 1e9, dx = 1, dz = 0; for (const [u, v] of all) { const d = Math.hypot(u - x, v - z); if (d > 1 && d < best) { best = d; dx = (u - x) / d; dz = (v - z) / d } }
    line(x, y, z, x, y + h, z, .62, .34); for (const [k, w] of [[.80, 2.3], [.88, 1.9], [.96, 1.5]]) line(x - dz * w, y + h * k, z + dx * w, x + dz * w, y + h * k, z - dx * w, .2, .2)
  }
  for (const [x, z, foot, long] of B.masts) { const y = lie(x, z) - drop(x, z) + foot; line(x, y, z, x, y + long, z, 3, 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('wide', new THREE.Float32BufferAttribute(e, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, material({
    lit: true, side: THREE.DoubleSide, alphaToCoverage: true, vertex: `in vec3 wide;out vec3 vP;out vec4 vH;out float vA;void main(){vP=position;vec3 to=cameraPosition-vP;float d=length(to),w=max(wide.y,d*pix*.55);vec3 r=normalize(vec3(to.z,0.,-to.x));vP+=(wide.z>.5?r:vec3(0.,1.,0.))*wide.x*w;vA=clamp(wide.y/w,0.,1.);vH=hazeAt(vP);gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}`,
    fragment: `in vec3 vP;in vec4 vH;in float vA;void main(){if(vA<.08)discard;vec3 col=vec3(.17,.165,.155)*(horizon*.6+zenith*.4+sunCol*.10);outColor=vec4(film(mix(col,vH.rgb,vH.a)),vA);}`
  })); m.frustumCulled = false; return m
}
