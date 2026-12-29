// Grant's Easter egg hunt. For whoever explores, twelve foil eggs lie about the lake: ten on land, one on the bottom by the crocodile and one in the
// temple of the lost city. Nobody points at them. They glint, a tap takes one, and the ones you have stay with you.
import * as THREE from 'three'
import {OUT, material} from './light.js'
import {random} from './place.js'

/** Where they are: what the watch calls the place, the point each stands on in metres, how far it leans, and its two colours. tools/eggs.mjs checks that there is something under every one. */
export const EGGS = [
  ['trail', 'Beside the trail', [-1075.72, .525, 197.24], .16, 'gold', 'pink'],
  ['van', 'On the roof of the van', [-943.32, 7.165, -740.72], .05, 'pink', 'gold'],
  ['mound', 'Top of the mound', [-1384.4, 12.50, 395.4], .30, 'blue', 'silver'],
  ['slide', 'On the slide', [-1395.43, 1.205, 802.48], .22, 'red', 'gold'],
  ['boardwalk', 'End of the boardwalk', [-573.32, .662, 1506.42], .10, 'green', 'gold'],
  ['shelter', 'In the shelter', [-614.72, .69, 1650.5], .12, 'purple', 'silver'],
  ['sign', 'Behind Grant’s sign', [-559.85, .395, 1625.0], .24, 'gold', 'blue'],
  ['bridge', 'On the timber bridge', [1.21, 1.78, 5.3], .06, 'red', 'silver'],
  ['hide', 'On the shelf in the hide', [-132.94, 1.773, -105.72], .10, 'blue', 'gold'],
  ['pony', 'Next to the pony', [-718.2, 2.235, -413.82], .06, 'pink', 'green'],
  ['crocodile', 'Beside the crocodile', null, .34, 'green', 'pink'],
  ['temple', 'In the temple', null, .12, 'gold', 'purple']
].map(([id, name, at, lean, a, b], i) => ({id, name, at: at && new THREE.Vector3(...at), lean, tones: [a, b], turn: i * 2.399, seed: i + 1}))
const FOIL = {gold: [.83, .55, .13], pink: [.86, .13, .33], blue: [.07, .25, .80], silver: [.78, .79, .80], red: [.80, .05, .05], green: [.12, .58, .16], purple: [.38, .10, .66]}
/** The same colours for the map. */
export const FOILS = Object.fromEntries(Object.entries(FOIL).map(([k, c]) => [k, `rgb(${c.map(v => Math.round(255 * v ** .45)).join()})`]))
const REACH = 9, TAKE = .75, HIGH = .15, WIDE = .054 // from how far a hand gets hold of one in metres, how long that takes, how tall one is, and half its width

/** The ones you have. They are kept from one visit to the next. */
export class Hunt {
  constructor(store) { this.store = store; let had = []; try { had = JSON.parse(store.get('lap-eggs') ?? '[]') } catch { /* nothing that can be read */ } this.got = new Set(Array.isArray(had) ? had.filter(id => EGGS.some(e => e.id === id)) : []) }
  get count() { return this.got.size }
  get all() { return EGGS.length }
  get done() { return this.count === this.all }
  /** Takes one. False if you had it already. */
  take(id) { if (this.got.has(id) || !EGGS.some(e => e.id === id)) return false; this.got.add(id); this.store.set('lap-eggs', JSON.stringify([...this.got])); return true }
  /** What the map says about it. */
  get line() { const wet = EGGS.filter(e => !e.at && !this.got.has(e.id)).length; return !this.count ? '' : this.done ? 'You have all twelve of Grant’s eggs.' : `Grant’s eggs: ${this.count} of ${this.all}.${wet === this.all - this.count ? ` The last ${wet === 1 ? 'one is' : 'two are'} under water.` : ' The map shows where to look.'}` }
}

/** One egg of foil: wider below than above, with a foot pressed flat so that it stands. */
export function eggShape(round = 22, rows = 16) {
  const pos = [], nor = [], index = [], r = t => WIDE * Math.sin(t) * (1 - .17 * Math.cos(t)), y = t => HIGH / 2 - HIGH / 2 * Math.cos(t)
  for (let j = 0; j <= rows; j++) { const t = Math.PI * (1 - j / rows), d = .01, a = Math.max(.001, t - d), b = Math.min(3.1406, t + d), nx = -(y(b) - y(a)), ny = r(b) - r(a), l = Math.hypot(nx, ny), h = Math.max(.004, HIGH - y(t)); for (let i = 0; i < round; i++) { const q = i / round * Math.PI * 2; pos.push(Math.sin(q) * r(t), h, Math.cos(q) * r(t)); nor.push(Math.sin(q) * -nx / l, ny / l, Math.cos(q) * -nx / l); if (j) { const A = (j - 1) * round + i, B = (j - 1) * round + (i + 1) % round; index.push(A, B, A + round, B, B + round, A + round) } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(index); return g
}
const MOVE = `in vec4 iA,iB;vec3 stand(vec3 p){float c=cos(iB.y),s=sin(iB.y);p=vec3(p.x,p.y*c-p.z*s,p.y*s+p.z*c);c=cos(iB.x);s=sin(iB.x);return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);}`
/** One card that turns to you, for the glint, and one flat on the ground, for the shade. */
function cards() { const g = new THREE.BufferGeometry(), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1].flatMap(k => q.flatMap(([x, y]) => [x, y, k])), 3)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); return g }
/** So many eggs in two draws: the foil itself, and round each its bit of shade and its glint. `water` brings the light of under water. */
export class Nest {
  constructor(n, water = null) {
    const from = g => { const o = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) if (k !== 'uv') o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); return o }, at = (g, k, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a }
    const egg = from(eggShape()), card = from(cards()); this.iA = at(egg, 'iA', 4); this.iB = at(egg, 'iB', 4); this.c1 = at(egg, 'c1', 3); this.c2 = at(egg, 'c2', 3); card.setAttribute('iA', this.iA); card.setAttribute('iB', this.iB)
    this.mesh = new THREE.Mesh(egg, foil(water)); this.glint = new THREE.Mesh(card, gleam()); this.mesh.name = this.glint.name = 'eggs'; this.glint.renderOrder = 6; for (const m of [this.mesh, this.glint]) m.frustumCulled = false
  }
  /** Puts one somewhere: `size` 0 is nowhere, and `lit` how much it glints. */
  set(i, x, y, z, size, turn, lean, lit, seed) { this.iA.array.set([x, y, z, size], i * 4); this.iB.array.set([turn, lean, lit, seed], i * 4); this.iA.needsUpdate = this.iB.needsUpdate = true }
  paint(i, [a, b]) { this.c1.array.set(FOIL[a], i * 3); this.c2.array.set(FOIL[b], i * 3); this.c1.needsUpdate = this.c2.needsUpdate = true }
  show(on) { this.mesh.visible = this.glint.visible = on }
}
const foil = water => material({
  vertex: MOVE + 'in vec3 c1,c2;out vec3 vP,vN,vQ;flat out vec3 vA,vB;flat out vec2 vT;void main(){vQ=position;vP=stand(position)*iA.w+iA.xyz;vN=stand(normal);vA=c1;vB=c2;vT=vec2(iB.w,iB.x);gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}',
  fragment: /* glsl */`in vec3 vP,vN,vQ;flat in vec3 vA,vB;flat in vec2 vT;${water?.head ?? ''}
  vec3 h3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}
  void main(){float l=distance(cameraPosition,vP),fine=smoothstep(11.,2.5,l);vec3 q=vQ*vec3(1.,.70,1.)*74.;q+=vec3(vnoise(vQ.yz*31.+vT.x),vnoise(vQ.zx*31.-vT.x),vnoise(vQ.xy*31.+9.))*2.6+vT.x*7.;vec3 I=floor(q),f=q-I;
    // Foil that has been pressed on by hand: small flat faces, each turned its own way, with a crease where two meet.
    vec3 best=vec3(0.);float d1=9.,d2=9.;for(int k=0;k<27;k++){vec3 o=vec3(float(k%3)-1.,float((k/3)%3)-1.,float(k/9)-1.),h=h3(I+o),r=o+h*.9-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;best=h;}else d2=min(d2,d);}
    float gap_=sqrt(d2)-sqrt(d1),crease=smoothstep(.13,.0,gap_)*fine;vec3 tilt=(best-.5)*mix(.30,.66,fine);tilt*=.45+.75*smoothstep(.02,.40,gap_);
    // What is printed on it: bands, zigzags or dots, one kind to each egg.
    float a=atan(vQ.x,vQ.z)/6.2831853,y=vQ.y/${HIGH.toFixed(3)},kind=mod(vT.x,3.),e=fwidth(y)*1.2+.004,ink;
    if(kind<.5){float z=abs(fract(a*9.)-.5)*.16;ink=smoothstep(e,-e,abs(abs(y-.47+z-.04)-.14)-.030);ink=max(ink,smoothstep(e,-e,abs(y-.47)-.020));}
    else if(kind<1.5){vec2 g=vec2(a*10.,y*6.2);g.x+=.5*mod(floor(g.y),2.);g=fract(g)-.5;g.x*=mix(1.,.6,abs(y-.45)*2.);float k=length(g*vec2(1.,.92));ink=smoothstep(.30+e*5.,.30-e*5.,k)*step(.10,y)*step(y,.90);}
    else{float b=abs(fract(y*4.2+.05*sin(a*37.7))-.5);ink=smoothstep(.17+e*4.,.17-e*4.,b);}
    vec3 tone=mix(vA,vB,ink),n=normalize(normalize(vN)+tilt),v=normalize(cameraPosition-vP),r=reflect(-v,n);float under=smoothstep(.0,.035,vQ.y),f0=pow(1.-max(dot(n,v),0.),4.);tone=mix(tone,vec3(1.),f0*.5);tone*=1.-.30*crease;
    ${water ? `vec3 b=beam();vec3 round=mix(murk(r,vP.y)*2.6,daylight()*vec3(.55,.70,.45)*exp(LOSS*min(vP.y,0.)*.42),smoothstep(.2,.9,r.y));vec3 col=lightUnder(tone*.35,n,vP,1.)+tone*round*(.35+.65*under)+tone*sunIn()*sunny()*exp(LOSS*min(vP.y,0.)*.5)*pow(max(dot(r,b),0.),40.)*2.;${water.end}` : `
    // It shows the sky above the trees, the trees, and the ground it stands on.
    float open=skyVis(vP),az=atan(r.x,r.z),top=(1.-open)*.8+.10+.10*vnoise(vec2(az*5.,3.))+.06*vnoise(vec2(az*17.,8.));vec3 sky=skyBase(normalize(vec3(r.x,abs(r.y)+.02,r.z)))*mix(.55,1.,open),wood=horizon*vec3(.13,.15,.09)*(.5+open),land=(bounce+horizon*.16)*vec3(.55,.50,.34)*(.35+.65*open);
    vec3 round=mix(mix(land,wood,smoothstep(-.16,.02,r.y)),sky,smoothstep(top-.10,top+.10,r.y));round+=sunCol*(pow(max(dot(r,sun),0.),260.)*9.+pow(max(dot(r,sun),0.),18.)*.30)*sunlight(vP,normalize(vN));
    vec3 col=shade(tone*.30,n,vP,.45+.55*under,0.,.3)+tone*round*1.15*(.30+.70*under);vec4 h=hazeAt(vP);col=mix(col,h.rgb,h.a*.6);${OUT}`}}`
})
/** Under each one the bit of dark that shows it stands on something, and over it a glint that comes and goes. The same card does both: dark is alpha without light, and light has no alpha. */
const gleam = () => material({
  transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  vertex: /* glsl */`in vec4 iA,iB;out vec2 vC;flat out float vL;void main(){vC=position.xy;if(position.z>.5){vL=-min(1.,iA.w*1.4)*iB.z;vec3 p=iA.xyz+vec3(position.x*.098,.004,position.y*.098)+sin(iB.y)*vec3(sin(iB.x),0.,cos(iB.x))*.03;gl_Position=projectionMatrix*(viewMatrix*vec4(p,1.));return;}
    vec3 c=iA.xyz+vec3(0.,${(HIGH * .70).toFixed(3)}*iA.w,0.),v=cameraPosition-c;float l=length(v);v/=l;
    // It turns up for a moment, as foil does when you move your head, more often the nearer you are.
    float t=fract(time*.36+iB.w*.37+dot(cameraPosition.xz,vec2(.17,.11)));vL=iB.z*iA.w*(.30+smoothstep(.0,.10,t)*smoothstep(.42,.10,t))*(1.-smoothstep(62.,84.,l));
    float size=max(.17,l*pix*11.)*step(.001,vL);vec3 X=normalize(cross(vec3(0.,1.,0.),v)),Y=cross(v,X);vec3 p=c+v*.075+(X*position.x+Y*position.y)*size;gl_Position=projectionMatrix*(viewMatrix*vec4(p,1.));}`,
  fragment: /* glsl */`in vec2 vC;flat in float vL;void main(){vec2 a=abs(vC);float r=length(vC);if(r>1.||vL==0.)discard;if(vL<0.){float k=smoothstep(1.,.25,r);outColor=vec4(0.,0.,0.,-vL*.62*k*k);return;}
    float ray=exp(-a.x*26.)*pow(max(1.-a.y,0.),3.)+exp(-a.y*26.)*pow(max(1.-a.x,0.),3.),core=exp(-r*r*90.);float k=(ray*.75+core*1.2)*(1.-r*r)*vL;outColor=vec4(vec3(1.,.95,.84)*min(k,1.),0.);}`
})

/** All the eggs of the lake, on land as part of the scene, and the two under water as part of that one. */
export function eggs(stage) {
  const land = EGGS.filter(e => e.at), nest = new Nest(land.length), taking = new Map(); let had = new Set(), on = false; stage.scene.add(nest.mesh, nest.glint); nest.show(false)
  land.forEach((e, i) => { nest.paint(i, e.tones) })
  const place = (nest, i, e, at, eye, dt) => {
    const t = taking.get(e.id); if (t === undefined) return nest.set(i, at.x, at.y, at.z, had.has(e.id) ? 0 : 1, e.turn, e.lean, 1, e.seed)
    // Taken: up it hops, turns once, and comes to your hand.
    const k = Math.min(1, t / TAKE), up = Math.min(1, k / .45), to = Math.max(0, (k - .45) / .55), hop = Math.sin(up * Math.PI / 2) * .22, ease = to * to * (3 - 2 * to), q = 1 - ease * .9; nest.set(i, at.x + (eye.x - at.x) * ease * .85, at.y + hop + (eye.y - .45 - at.y) * ease * .85, at.z + (eye.z - at.z) * ease * .85, k >= 1 ? 0 : q, e.turn + k * 7, e.lean * (1 - up), 0, e.seed); if (k >= 1) taking.delete(e.id); else taking.set(e.id, t + dt)
  }
  const out = {
    list: EGGS, nest,
    /** Which ones there still are to find, and whether anybody is looking: only somebody who explores is. */
    look(got, free) { if (free !== on) taking.clear(); had = got; on = free },
    /** What can be seen from here, nearest first: those within `far` metres, on land or, for somebody who swims, under water. */
    near(p, far = REACH) { if (!on) return []; const wet = stage.dive?.on ? stage.dive.eggs ?? [] : land; return wet.filter(e => e.at && !had.has(e.id) && e.at.distanceTo(p) < far).sort((a, b) => a.at.distanceTo(p) - b.at.distanceTo(p)) },
    take(e) { taking.set(e.id, 0) },
    draw: place,
    update(camera, dt) { const p = camera.position; if (!on) { if (nest.mesh.visible) nest.show(false); return } let any = false; land.forEach((e, i) => { const near = Math.abs(e.at.x - p.x) < 90 && Math.abs(e.at.z - p.z) < 90 && (!had.has(e.id) || taking.has(e.id)); any ||= near; place(nest, i, e, e.at, p, near ? dt : 0) }); if (any !== nest.mesh.visible) nest.show(any) }
  }
  return out
}
