// The trail, the ground, the inside of the reed beds, and water.
import * as THREE from 'three'
import {HALF, clamp, data, height, lerp, noise, pathDistance, paving, random, reeds, smooth} from './world.js'
import {CORNER, FINISH, OUT, PIXEL, material} from './light.js'
import {TILE, TONE} from './turf.js'

/** One square of bark litter, 2.6 m wide, painted once: strips of paperbark and gum leaves lying over the litter photograph. */
const FLOOR = 2.6
export function floorTexture(photo, size = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', {willReadFrequently: true}), R = random(61), m = size / FLOOR, times = 2
  for (let j = 0; j < times; j++) for (let i = 0; i < times; i++) g.drawImage(photo, i * size / times, j * size / times, size / times, size / times)
  const im = g.getImageData(0, 0, size, size), d = im.data; for (let k = 0; k < d.length; k += 4) { let q = [0, 1, 2].map(i => (d[k + i] / 255) ** 2); const l = (q[0] + q[1] + q[2]) / 3; q = q.map((v, i) => (l + (v - l) * .8) * [2.45, 2.7, 3][i] * .82); for (let i = 0; i < 3; i++) d[k + i] = Math.min(255, Math.sqrt(q[i]) * 255) } g.putImageData(im, 0, 0)
  const css = (q, k = 1, a = 1) => `rgba(${q.map(v => Math.round(Math.min(1, Math.sqrt(Math.max(0, v * k))) * 255)).join()},${a})`, mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t))
  const strip = (x, y, a, L, W, bend, col, papery) => { // tapered and curled, darker beneath
    const wrap = Math.max(L, W) + 6; for (const ox of [0, size]) for (const oy of [0, size]) {
      const X = x - ox * Math.sign(x - size / 2) * 1, Y = y - oy * Math.sign(y - size / 2) * 1; if (X < -wrap || Y < -wrap || X > size + wrap || Y > size + wrap) continue
      g.save(); g.translate(X, Y); g.rotate(a); const path = o => { g.beginPath(); g.moveTo(-L / 2, o); g.quadraticCurveTo(0, bend - W + o, L / 2, o); g.quadraticCurveTo(0, bend + W + o, -L / 2, o); g.closePath() }
      g.fillStyle = 'rgba(12,9,6,.42)'; path(W * .35 + 1.4); g.fill(); g.fillStyle = css(col); path(0); g.fill()
      g.strokeStyle = css(col, papery ? 1.35 : 1.7, .55); g.lineWidth = Math.max(.7, W * .22); g.beginPath(); g.moveTo(-L * .42, -W * .1); g.quadraticCurveTo(0, bend - W * .45, L * .42, -W * .1); g.stroke()
      g.restore()
    }
  }
  for (let i = 0; i < 1500; i++) { const old = R() < .55, t = R(); if (old) strip(R() * size, R() * size, R() * 6.283, m * (.05 + R() * R() * .22), m * (.006 + R() * .012), (R() - .5) * m * .04, mix3([.26, .22, .17], [.50, .45, .38], t), true); else strip(R() * size, R() * size, R() * 6.283, m * (.05 + R() * .08), m * (.004 + R() * .005), (R() - .5) * m * .03, mix3([.13, .085, .055], [.32, .23, .15], t), false) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t
}
/** The crushed limestone of the trail: a coarse and a fine copy of the same photograph laid together, with the clouds taken out of it, so that only the grain is left. */
export function trackTexture(photo, size = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d', {willReadFrequently: true}), N = 4; g.drawImage(photo, 0, 0, size, size); g.globalAlpha = .45; g.translate(size * .3, size * .3)
  for (let j = -2; j < N; j++) for (let i = -2; i < N; i++) { g.save(); g.translate(i * size / N, j * size / N); g.transform(0, 1, 1, 0, 0, 0); g.drawImage(photo, 0, 0, size / N, size / N); g.restore() }
  const im = g.getImageData(0, 0, size, size), d = im.data, B = 32, W = size / B, low = new Float32Array(W * W); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) low[(y / B | 0) * W + (x / B | 0)] += d[(y * size + x) * 4 + 1] / (B * B); const mean = low.reduce((s, v) => s + v) / low.length
  const soft = (x, y) => { const u = x / B - .5, v = y / B - .5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, at = (i, j) => low[(j + W) % W * W + (i + W) % W]; return lerp(lerp(at(i, j), at(i + 1, j), a), lerp(at(i, j + 1), at(i + 1, j + 1), a), b) }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const k = (y * size + x) * 4, f = lerp(1, mean / soft(x, y), .85), q = [0, 1, 2].map(i => (d[k + i] * f / 255) ** 2), l = (q[0] + q[1] + q[2]) * .33; for (let i = 0; i < 3; i++) d[k + i] = Math.min(255, Math.sqrt(lerp(l, q[i], .4)) * 255) } g.putImageData(im, 0, 0)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 6; return t
}
function groundMaterial(tex) {
  const u = {sand: {value: tex.track}, sand_n: {value: tex.sand_n}, floor_: {value: tex.floor}, litter_n: {value: tex.litter_n}, above: {value: tex.above}}
  return material({
    uniforms: u,
    lit: true, vertex: `out vec3 vP,vN;${CORNER}void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vN=normal;
      // Long grass too far off for its blades still stands as high as it is.
      vP.y+=texture(tCover,mapUV(vP)).a*uv.x*.42*smoothstep(24.,60.,distance(vP.xz,cameraPosition.xz));corner(vP);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fragment: /* glsl */`in vec3 vP,vN;${PIXEL}uniform sampler2D sand,sand_n,floor_,litter_n,above;${TONE}
    vec3 sq(vec3 c){return c*c;}
    void main(){if(vP.y<clipY)discard;
      vec2 p=vP.xz;float l=length(vP-cameraPosition),near=smoothstep(26.,5.,l);
      vec4 cov=texture(tCover,mapUV(vP)),place=texture(tPlace,mapUV(vP));float d=place.r*12.75,crown=place.g*25.5;
      vec4 N=texture(tNoise,p*.10625),M=texture(tNoise,p*.0287+.37);float n=N.r,n2=texture(tNoise,p*.394).g,big=M.a;
      // Grass and stones from above, laid twice: once at their own size, and once turned and three times as large, for tussocks that still show where blades no longer do.
      vec4 T=texture(above,p*${(1 / TILE).toFixed(4)}),T2=texture(above,mat2(.82,.57,-.57,.82)*p*.243+.37);float sheen=T.r*T.r*2.*mix(1.,T2.r*T2.r*2.,.42),high=mix(T.b,T2.b,.35)-.47,stone=T.a;
      // What people have laid or planted: mown grass, reeds, and paving with a kerb.
      vec4 K=texture(tKind,mapUV(vP));float lawn=K.r,bed=(K.g*255.-128.)/8.,pv=K.b*7.96875-4.,laid=smoothstep(.04,-.04,pv+(n2-.5)*.09+high*.10*near);
      float dryness=dryAt(p,min(d,pv+1.3),lawn);
      // The edge of the path. Blades that lie high reach in over it, stones lie in the hollows between them, so there is no one line where it ends.
      float edge=d+(n-.5)*.50+(n2-.5)*.24,path=smoothstep(-.10,.42,(1.36-edge)/.5+(stone-.45)*.35*near-high*.75);if(vP.x<deck.x-.35&&vP.x>deck.y+.35&&abs(vP.z-deck.z)<2.2)path=0.;path*=(1.-laid)*(1.-lawn);
      float worn=smoothstep(1.05,.25,abs(d-.12)+(n-.5)*.5);
      // Two wheel-wide lines are worn paler by feet and bikes. Litter collects between and beside them.
      vec3 s0=sq(texture(sand,p*.41).rgb),s=mix(s0,dot(s0,vec3(.35,.45,.2))*vec3(1.66,1.42,1.00),turf*.92)*mix(mix(vec3(.90,.80,.70),vec3(1.02,.98,.90),turf),vec3(1.22,1.18,1.06),worn)*mix(.82+.36*big,.93+.14*big,turf);
      // Loose grit, and here and there a bigger stone.
      s*=(1.+(stone-.42)*mix(.75,.35,worn)*near)*(1.+(T2.a-.42)*.30*near)*(.90+.20*n2);
      // The painted litter is laid twice, turned, so its repeat does not show.
      vec2 q=mat2(.79,.61,-.61,.79)*p*.71;vec3 lit=sq(mix(texture(floor_,p/2.6).rgb,texture(floor_,q/2.6+.31).rgb,smoothstep(.40,.60,M.r)));lit=mix(lit,lit*vec3(1.08,.96,.86),big)*(.67+.73*n);lit=mix(dot(lit,vec3(.33))*vec3(1.16,1.,.80),lit,.55);
      // Bark mulch: chips and strips lying every way, dark in the hollows between them, with dust and fine stuff where it has rotted down.
      vec3 chips=lit*vec3(.98,.80,.63)*mix(1.,.50+1.05*stone,.55*near)*(.72+.60*n2)*mix(1.18,.82,smoothstep(.35,.65,M.g));lit*=mix(1.,T2.r*T2.r*2.,.30);
      // The shoulder: trodden earth and flattened grass, with stones kicked out of the path. Litter lies only where there are trees to drop it.
      float shed=mix(1.,smoothstep(2.,7.5,crown)*smoothstep(1.2,2.4,d+(n2-.5)*1.2),turf);
      vec3 earth=mix(dot(s0,vec3(.35,.45,.2))*vec3(1.02,.80,.55)*(.70+.5*n2),turfTone(.92,T.g,.35)*sheen*.95,smoothstep(.30,.62,T.b*.6+n*.4+.06));earth=mix(earth,vec3(.46,.42,.35)*(.5+stone),step(.80,stone)*step(.45,T2.a)*near*smoothstep(2.4,1.3,d));
      float drop=smoothstep(.30,.62,shed*(.45+.75*n2)+(T2.b-.47)*.5);lit=mix(earth,lit,mix(1.,drop,turf));
      vec3 g=turfTone(dryness,T.g,mix(.5,n2,.7))*sheen;
      float fall=smoothstep(.62,.80,N.b*.55+M.g*.55)*.55*shed;
      float grown=max(cov.r*(1.-(1.-turf)*.55*smoothstep(.44,.66,M.g*.45+N.g*.55)),lawn);grown=smoothstep(.34,.66,grown+high*.8+(n2-.5)*.25);
      vec3 a=mix(mix(lit,g,grown),mix(s,lit,fall*(1.-worn*.75)),path);
      float mud=cov.g*(1.-path);a=mix(a,mix(vec3(.050,.046,.037)*(.6+.8*n2)*(.75+.5*T2.b),turfTone(.75,T.g,n2)*.42,smoothstep(.42,.66,T.b*.5+n*.3+N.g*.3)*.8),mud*.9);
      a*=1.-.55*cov.b*(1.-path*.6);
      // Open, sandy land dries off in patches as summer comes, and where it is steep the sand slides through.
      if(bare>0.){float up=smoothstep(1.,3.,vP.y)*bare*(1.-lawn),steep=smoothstep(.90,.74,normalize(vN).y+(n-.5)*.12),t=M.r*.55+n*.3+N.g*.15-high*.30;vec3 grit=vec3(dot(s0,vec3(.33)))*vec3(1.30,1.08,.76)*1.15*(1.+(stone-.42)*.35*near);
        a=mix(a,turfTone(1.,T.g,n2)*sheen*1.1,up*(1.-path)*(1.-cov.b*.6)*smoothstep(.30,.62,big*.5+N.r*.25+M.g*.25-high*.3)*.9);
        a=mix(a,grit*mix(.72,1.,n2),up*max(path,smoothstep(.50,.62,t+steep*.10)*(.35+.60*steep)));}
      a=mix(a,vec3(.050,.045,.028)*(.6+.8*n2),smoothstep(-.8,.5,bed));
      // Long grass seen from above, or from too far off for its blades.
      if(cov.a>.02){vec3 q=turfTone(dryness*.9,T2.g,mix(M.g,N.g,.4))*mix(1.,T2.r*T2.r*2.,.7)*(.62+.5*n2);a=mix(a,mix(q*.62,q*1.05,smoothstep(12.,45.,l)),smoothstep(.1,.7,cov.a)*(1.-path));}
      float seal=0.,brown=0.,soft=0.;if(laid>0.){float c=floor(texelFetch(tKind,ivec2(mapUV(vP)*vec2(textureSize(tKind,0))),0).a*255./64.+.5),old=fract(texelFetch(tKind,ivec2(mapUV(vP)*vec2(textureSize(tKind,0))),0).a*255./32.),grain=mix(1.,.45+1.25*stone,near*.8+.1);vec3 q;
        // Sun and tyres take the black off asphalt, and the lake path is laid with red stone that has gone a dull brown. Sand and leaves gather along the sides.
        float line=abs(M.g-.5+(n2-.5)*.035+(T2.b-.47)*.05+(T.b-.47)*.012),crack=smoothstep(.0075,.0015,line)*smoothstep(.62,.80,M.r+n*.25)*near,side_=smoothstep(-.42,.0,pv+(n-.5)*.34+(n2-.5)*.2)*(.55+.45*stone);vec3 dust=dot(s0,vec3(.35,.45,.2))*vec3(1.10,.94,.70);
        if(c<.5){q=mix(vec3(.128,.118,.101),vec3(.190,.188,.160),clamp(old*2.,0.,1.))*(.80+.40*big)*grain;q=mix(q,vec3(.034),crack*.7);q=mix(q,dust*.75,side_*.40);}
        else if(c<1.5){q=mix(vec3(.186,.106,.076),vec3(.252,.158,.117),clamp(big*1.3-.2+(n-.5)*.4,0.,1.))*grain;q=mix(q,vec3(.050,.034,.028),crack*.75);q=mix(q,dust*vec3(.80,.66,.55),side_*.55);brown=step(.1,old);q=mix(q,vec3(.112,.080,.068)*(.80+.34*big)*grain,brown);} // some streets are laid with red-brown bitumen
        else if(c<2.5)q=vec3(.40,.385,.35)*(.72+.2*n2+.3*big)*mix(1.,grain,.3);
        else if(c<3.5)q=vec3(.60,.55,.46)*(.8+.25*n2+.2*n);
        else{q=chips;soft=1.;}
        // A pale kerb along the edge of anything sealed.
        if(c<.5||brown>.5){float k=smoothstep(-.17,-.14,pv)*step(pv,.06)*step(old,mix(.1,2.,brown));q=mix(q,vec3(.36,.35,.32)*(.75+.4*n2),k);seal=.16;}
        a=mix(a,q,laid);mud*=1.-laid;}
      vec3 m=mix(texture(litter_n,p*.62).xyz,texture(sand_n,p*.41).xyz,path)*2.-1.;
      vec3 nn=normalize(normalize(vN)+vec3(m.x,0.,m.y)*mix(mix(.95,.45,grown),.5,path)*(.25+.75*near)+vec3(n2-.5,0.,n-.5)*.07*path*near);if(laid>0.)nn=normalize(mix(nn,normalize(vN)+vec3(n2-.5,0.,n-.5)*.10*near,laid*mix(.85,.25,soft)));
      float pool=wetness>0.?smoothstep(.42,.56,place.a*(.55+.9*wetness)+(n-.5)*.5-(1.-wetness)*.25)*(1.-laid):0.;a*=1.-.45*smoothstep(0.,.5,pool);
      float lit_=sunlight4(vP,vec3(0.,1.,0.),vBase,smoothstep(40.,30.,l));vec3 col=shadeFast(a,nn,vP,1.-.35*cov.b,lit_,mix(max(.02,seal*laid),.35,mud));
      col+=a*throughGrass(normalize(cameraPosition-vP),lit_)*(1.-vHaze.a)*max(grown,smoothstep(.1,.7,cov.a))*(1.-path)*(1.-laid);
      // Water under trees mirrors the crowns, and the sky where there are holes in them: the gaps are found where the look up passes 8 m.
      if(pool>.01){vec3 v=normalize(cameraPosition-vP),w=normalize(vec3((n2-.5)*.012,1.,(n-.5)*.012)),r=reflect(-v,w);r.y=abs(r.y);vec2 o=p+r.xz/max(r.y,.1)*8.;float f=.03+.97*pow(clamp(1.-dot(w,v),0.,1.),4.);col=mix(col,mix(col*.55,mix(horizon*vec3(.036,.038,.024)*(.6+.9*M.g),skyBase(r),smoothstep(-.10,.14,texture(tNoise,o*.031).b*.65+texture(tNoise,o*.12).g*.35-mix(.80,.30,vSky)-.25*smoothstep(.3,.1,r.y))),f),pool);}
      ${FINISH}}`
  })
}
function patch(x0, z0, w, step, drop, rise = 1) {
  const n = Math.round(w / step), p = [], idx = []
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = x0 + i * step, z = z0 + j * step; p.push(x, height(x, z) - drop, z) }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2) }
  const nor = []
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = x0 + i * step, z = z0 + j * step, e = step * .6, a = height(x - e, z) - height(x + e, z), b = height(x, z - e) - height(x, z + e), v = new THREE.Vector3(a, 2 * e, b).normalize(); nor.push(v.x, v.y, v.z) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2).fill(rise), 2)); g.setIndex(idx); return g
}
/** The ground in squares of 4 m, cut in four again and again where a runner comes near, where the land bends, and along anything paved. A square beside smaller ones takes in their corners along its sides, so there is no crack. */
export function ground(tex, scene, mirror) {
  const mat = groundMaterial(tex), N = HALF * 4, T = 160, Q = HALF / 2, off = new Float32Array(Q * Q).fill(999), corner = new Uint8Array((N + 1) * (N + 1)), tiles = Array.from({length: Math.ceil(N / T) ** 2}, () => []) // counted in half metres
  for (const way of [data.path, data.side?.path ?? []]) for (let s = 0; s < way.length; s += 3) { const [x, z] = way[s], i0 = Math.floor((x + HALF) / 4), j0 = Math.floor((z + HALF) / 4); for (let j = Math.max(0, j0 - 30); j < Math.min(Q, j0 + 31); j++) for (let i = Math.max(0, i0 - 30); i < Math.min(Q, i0 + 31); i++) off[j * Q + i] = Math.min(off[j * Q + i], Math.hypot(i * 4 + 2 - HALF - x, j * 4 + 2 - HALF - z)) }
  const H = (i, j) => height(i / 2 - HALF, j / 2 - HALF), bend = (i, j, w) => { const h = w / 2, a = H(i, j), b = H(i + w, j), c = H(i, j + w), d = H(i + w, j + w); return Math.max(Math.abs(H(i + h, j + h) - (a + b + c + d) / 4), Math.abs(H(i + h, j) - (a + b) / 2), Math.abs(H(i, j + h) - (a + c) / 2), Math.abs(H(i + w, j + h) - (b + d) / 2), Math.abs(H(i + h, j + w) - (c + d) / 2)) }
  const cut = (i, j, w) => {
    const x = (i + w / 2) / 2 - HALF, z = (j + w / 2) / 2 - HALF, d = off[clamp(j >> 3, 0, Q - 1) * Q + clamp(i >> 3, 0, Q - 1)]
    if (w > 1 && (w === 2 ? pathDistance(x, z) < 4.2 : d < (w === 4 ? 9 : 24) || Math.abs(paving(x, z)) < (w === 4 ? 1.6 : 3) && d < 34 || bend(i, j, w) > .03 + Math.min(d, 200) * .003)) { const h = w / 2; cut(i, j, h); cut(i + h, j, h); cut(i, j + h, h); cut(i + h, j + h, h); return }
    tiles[Math.floor(j / T) * Math.ceil(N / T) + Math.floor(i / T)].push([i, j, w]); for (const [a, b] of [[0, 0], [w, 0], [0, w], [w, w]]) corner[(j + b) * (N + 1) + i + a] = 1
  }
  for (let j = 0; j < N; j += 8) for (let i = 0; i < N; i += 8) cut(i, j, 8)
  for (const list of tiles) {
    const p = [], nor = [], idx = [], own = new Map(), at = (i, j) => {
      const k = j * 2000 + i; if (own.has(k)) return own.get(k); const x = i / 2 - HALF, z = j / 2 - HALF, e = pathDistance(x, z) < 9 ? .4 : 1, v = new THREE.Vector3(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize()
      p.push(x, height(x, z), z); nor.push(v.x, v.y, v.z); own.set(k, p.length / 3 - 1); return p.length / 3 - 1
    }
    for (const [i, j, w] of list) {
      const r = []; for (const [a, b, da, db] of [[0, 0, 0, 1], [0, w, 1, 0], [w, w, 0, -1], [w, 0, -1, 0]]) for (let k = 0; k < w; k++) { const u = i + a + da * k, v = j + b + db * k; if (!k || corner[v * (N + 1) + u]) r.push(at(u, v)) }
      if (r.length === 4) idx.push(r[0], r[1], r[3], r[3], r[1], r[2]); else { const c = at(i + w / 2, j + w / 2); r.forEach((q, k) => idx.push(c, q, r[(k + 1) % r.length])) }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2).fill(1), 2)); g.setIndex(idx); scene.add(new THREE.Mesh(g, mat))
  }
  const still = new THREE.Mesh(patch(-HALF, -HALF, HALF * 2, 8, .16, .7), mat); still.layers.set(mirror); scene.add(still) // the lake mirrors a plain copy
  return mat
}

/** The inside of the reed beds: a solid block a little lower than the reeds that stand singly in front of it and stick out of its top. */
export function reedBed(scene, mirror) {
  const p = [], n = [], idx = [], B = 4, M = HALF * 2 / B, own = new Map(), at = (x, z) => reeds(clamp(x, 1 - HALF, HALF - 1), clamp(z, 1 - HALF, HALF - 1)), top = (i, j) => {
    const k = j * 999 + i; if (own.has(k)) return own.get(k); const x = -HALF + i * B, z = -HALF + j * B, a = .6 + noise(x * .21, z * .21) * .9
    p.push(x, lerp(-.3, 1.12 + a * .42, smooth(1.4, 5, at(x, z))), z); n.push((noise(x * .4, z * .4) - .5) * .6, 1, (noise(x * .4 + 9, z * .4) - .5) * .6); own.set(k, p.length / 3 - 1); return p.length / 3 - 1
  }
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { let most = -99; for (const a of [0, 1]) for (const b of [0, 1]) most = Math.max(most, at(-HALF + (i + a) * B, -HALF + (j + b) * B)); if (most < 1.4) continue; const a = top(i, j), b = top(i + 1, j), d = top(i, j + 1), e = top(i + 1, j + 1); idx.push(a, d, b, b, d, e) }
  if (!idx.length) return
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(idx)
  const m = new THREE.Mesh(g, material({lit: true, vertex: `out vec3 vP,vN;${CORNER}void main(){vP=position;vN=normal;corner(vP);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fragment: `in vec3 vP,vN;${PIXEL}void main(){if(vP.y<clipY)discard;vec2 p=vP.xz;float near=smoothstep(260.,40.,length(vP-cameraPosition));vec4 M=texture(tNoise,p*.013),N=texture(tNoise,p*.21);
      float tuft=mix(.5,N.b*.6+N.r*.4,near);vec3 a=reedTone(M.a)*mix(.62,.30+.95*tuft,near)*mix(.25,1.,smoothstep(.5,1.25,vP.y));vec3 col=shadeFast(a,normalize(normalize(vN)+vec3(N.r-.5,0.,N.g-.5)*.8*near),vP,1.,vBase*standing(cameraPosition-vP,.85),.02);${FINISH}}`}))
  m.layers.enable(mirror); scene.add(m)
}

// ---------------------------------------------------------------- water
export function water(scene) {
  const g = new THREE.PlaneGeometry(2800, 2800); g.rotateX(-Math.PI / 2)
  const u = {mirror: {value: null}, mirrorOn: {value: 0}, screen: {value: new THREE.Vector2(1, 1)}}
  const m = new THREE.Mesh(g, material({
    uniforms: u, transparent: true, depthWrite: true, vertex: 'out vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
    fragment: /* glsl */`in vec3 vP;uniform sampler2D mirror;uniform float mirrorOn;uniform vec2 screen;
    vec2 wave(vec2 p,float t){float e=.0136;vec2 q=p*.125+vec2(t,t*.6)*.125;float a=texture(tNoise,q).a;return vec2(a-texture(tNoise,q+vec2(e,0.)).a,a-texture(tNoise,q+vec2(0.,e)).a)*9.;}
    void main(){
      vec3 v=normalize(cameraPosition-vP);float l=length(cameraPosition-vP),w=mix(texture(tPlace,mapUV(vP)).b*25.5-12.75,-9.,beyond(vP)),open=smoothstep(-1.5,-9.,w);
      vec2 r=(wave(vP.xz*.9,time*.12)*.55+wave(vP.xz*vec2(3.6,2.9),-time*.21)*.45)*mix(.05,.13,open)*mix(1.,.45,smoothstep(20.,150.,l));
      vec3 n=normalize(vec3(r.x,1.,r.y));float f=.02+.98*pow(clamp(1.-dot(n,v),0.,1.),5.);
      vec3 rd=reflect(-v,n);rd.y=abs(rd.y);vec3 sky=skyBase(rd)*mix(1.,skyVis(vP+vec3(0.,.3,0.)),.85*(1.-open));
      if(mirrorOn>0.){vec2 q=gl_FragCoord.xy/screen+r*vec2(.10,.34);sky=mix(sky,texture(mirror,clamp(q,.002,.998)).rgb,mirrorOn);}
      float depth=smoothstep(.9,-1.6,w);vec3 body=mix(vec3(.040,.038,.027),vec3(.013,.014,.010),depth)*(.25+skyVis(vP+vec3(0.,.5,0.))*1.6);
      vec3 col=mix(body,sky,clamp(f*1.05,0.,1.));
      vec3 hv=normalize(v+sun);col+=sunCol*sunlight(vP,vec3(0,1,0))*pow(max(dot(n,hv),0.),420.)*.8;
      ${OUT}outColor.a=mix(.86,1.,depth);}`
  }))
  m.position.y = 0; m.frustumCulled = false; scene.add(m); return {mesh: m, uniforms: u}
}
