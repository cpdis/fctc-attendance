// Inside the warehouse, seen from the lane, the doorway and a few metres in. The room is one unit of the shed: its size comes from the
// shed's real outline, and what stands where comes from the club's own videos and photograph. The door is in the east wall, the tanks
// stand along the north wall, the high windows are in the west wall, and a floor of boxes hangs over the south side.
import * as THREE from 'three'
import {data, random, smooth} from '../world.js'
import {OUT, material} from '../light.js'
import {Kit, VERTEX} from './kit.js'

// The room in map metres. Heights here and below count from the lane outside.
const W = -954, E = -943.2, N = -763.3, S = -754.75, BACK = -751.5, RIDGE = -948.7, LOFT = 2.5
export const DOOR = [-758.5, -754.9], HIGH = 3.55
const roof = x => x > RIDGE ? 3.82 + (E - x) / (E - RIDGE) * 1.75 : 4.0 + (x - W) / (RIDGE - W) * 1.57
// What things are made of in here.
const MATT = 0, CORR = 1, BLOCK = 2, FOIL = 3, FLOOR = 4, STEELY = 5, ENAMEL = 6, GLOW = 7, SKY = 9
const WHITE = [.74, .72, .67], BLACK = [.020, .020, .021], IRON = [.050, .046, .043], ZINC = [.33, .34, .35], PALE = [.72, .72, .70], MINT = [.40, .64, .50], YELLOW = [.78, .60, .03], ORANGE = [.80, .30, .02], RED = [.55, .055, .030], WOOD = [.42, .25, .12], CARTON = [.40, .27, .16], TUB = [.022, .023, .025], SLATE = [.17, .185, .20]
/** The lamps: where, how strong, and their colour. Two round ones hang from the roof, and a work lamp glows orange over the keg shelves. */
const LAMPS = [[-945.3, 4.05, -756.9, 1.25, [1, .80, .56]], [-950.6, 4.55, -758.2, 1.3, [1, .80, .56]], [-947.6, 4.75, -761.0, .75, [1, .80, .56]], [-953.4, 3.15, -759.4, .85, [1, .52, .16]]]

/** The floor's own light, worked out once: how much of each lamp and of the doorway every hand's breadth of it sees past the things that stand there. */
function floorLight(things) {
  const nx = 135, nz = 146, px = new Uint8Array(nx * nz * 4), doors = [-758, -756.7, -755.4].map(z => [E + .5, 2.2, z])
  const pass = (x, z, [lx, ly, lz]) => {
    let k = 1; const dx = lx - x, dz = lz - z
    for (const {c, r, w = 0, d = 0, lo, hi} of things) { // a round thing, or a box half `w` by `d`; the light goes over it, or under it
      const t0 = lo / ly, t1 = Math.min(1, hi / ly), ax = x + dx * t0 - c[0], az = z + dz * t0 - c[1], bx = dx * (t1 - t0), bz = dz * (t1 - t0), far = r ?? Math.hypot(w, d); let best = 1e9
      const t = Math.min(1, Math.max(0, -(ax * bx + az * bz) / (bx * bx + bz * bz + 1e-6))), near = Math.hypot(ax + bx * t, az + bz * t); if (near > far + .5) continue
      if (r) best = near - r; else for (let i = 0; i <= 6; i++) { const u = Math.abs(ax + bx * i / 6) - w, v = Math.abs(az + bz * i / 6) - d; best = Math.min(best, Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(0, Math.max(u, v))) }
      const soft = .035 + .16 * (t0 + (t1 - t0) * t); k *= smooth(-soft, soft, best); if (k < .01) return 0
    } return k
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = W + (i + .5) / nx * (E - W), z = N + (j + .5) / nz * (BACK - N), o = (j * nx + i) * 4, under = z > S ? .2 : 1, lamp = [0, 0, 0, 0]
    LAMPS.forEach((l, n) => { const d = (l[0] - x) ** 2 + l[1] ** 2 + (l[2] - z) ** 2; lamp[n] = l[3] * (.12 + .88 * l[1] / Math.sqrt(d)) / (1 + .16 * d) * (.22 + .78 * pass(x, z, l)) * under })
    let sky = 0; for (const l of doors) { const d = (l[0] - x) ** 2 + l[1] ** 2 + (l[2] - z) ** 2; sky += 4.2 * (l[1] / Math.sqrt(d)) * ((l[0] - x) / Math.sqrt(d)) / (3.14 * d + 4) * (.1 + .9 * pass(x, z, l)) }
    let touch = 1; for (const {c, r, w = 0, d = 0, lo} of things) if (lo < .12) { const e = r ? Math.hypot(x - c[0], z - c[1]) - r : Math.hypot(Math.max(Math.abs(x - c[0]) - w, 0), Math.max(Math.abs(z - c[1]) - d, 0)); touch *= 1 - .62 * Math.exp(-Math.max(e, 0) / .10) }
    touch *= 1 - .4 * Math.exp(-(z - N) / .25); touch *= 1 - .4 * Math.exp(-(x - W) / .25); if (z < DOOR[0]) touch *= 1 - .4 * Math.exp(-(E - x) / .25)
    px[o] = Math.min(255, (lamp[0] + lamp[1] + lamp[2]) * 255); px[o + 1] = Math.min(255, sky * 255); px[o + 2] = touch * 255; px[o + 3] = Math.min(255, lamp[3] * 255)
  }
  const t = new THREE.DataTexture(px, nx, nz, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t
}

const vec = a => `vec3(${a.map(v => v.toFixed(3)).join()})`
/** Paint, steel and foil under lamps. Everything is lit straight from the lamps and the doorway; steel and foil show the room again. */
const roomMaterial = (things, floor, corner) => material({
  side: THREE.DoubleSide, alphaToCoverage: true, uniforms: {tFloor: {value: floor}, corner: {value: corner}, power: {value: data.sun[1] < 0 ? .52 : .62}}, vertex: VERTEX,
  fragment: /* glsl */`in vec3 vP,vN,vC;in vec2 vU;in float vA;flat in float vK;uniform sampler2D tFloor;uniform vec3 corner;uniform float power;
  // From here on places are measured from the north-west corner of the room: x to the door, z to the south.
  const vec3 SIZE=vec3(${(E - W).toFixed(2)},4.7,${(S - N).toFixed(2)});const float D0=${(DOOR[0] - N).toFixed(2)},D1=${(DOOR[1] - N).toFixed(2)};
  const vec4 LAMP[4]=vec4[4](${LAMPS.map(l => `vec4(${[l[0] - W, l[1], l[2] - N, l[3]].map(v => v.toFixed(3)).join()})`).join()});const vec3 HUE[4]=vec3[4](${LAMPS.map(l => vec(l[4])).join()});
  float fine(float x,float pitch){return smoothstep(.45,.18,fwidth(x)/pitch);}
  vec3 outside(){return horizon*.62+zenith*.10;}
  vec3 lampsAt(vec3 q,vec3 n){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec3 d=LAMP[i].xyz-q;float l=dot(d,d);c+=HUE[i]*LAMP[i].w*(.16+.84*max(0.,dot(n,d)/sqrt(l)))/(1.+.16*l);}return c*power;}
  vec3 doorAt(vec3 q,vec3 n){vec3 d=vec3(SIZE.x+.4,2.,(D0+D1)*.5)-q;float l=dot(d,d),r=sqrt(l);return outside()*12.*max(0.,dot(n,d)/r*.86+.14)*max(0.,d.x/r)/(3.14*l+12.);}
  /** What a polished thing at q sees along d: the walls with the light on them, the bright doorway, the lamps. */
  vec3 roomAt(vec3 q,vec3 d){
    vec3 s=vec3(d.x>0.?1.:-1.,d.y>0.?1.:-1.,d.z>0.?1.:-1.),t=(SIZE*(s*.5+.5)-q)/(s*max(abs(d),vec3(1e-4)));float k=min(t.x,min(t.y,t.z));vec3 h=q+d*max(k,0.),n=k==t.x?vec3(-s.x,0,0):k==t.y?vec3(0,-s.y,0):vec3(0,0,-s.z);
    float tone=k==t.y?(s.y>0.?.16:.34):.62;if(k==t.z&&h.y<.0+1.6)tone*=.55;vec3 c=tone*(lampsAt(h,n)+doorAt(h,n)+vec3(.05,.042,.034)*power);
    if(k==t.x&&s.x>0.)c=mix(c,outside()*mix(.55,1.1,smoothstep(1.,3.,h.y)),smoothstep(D0-.12,D0+.12,h.z)*smoothstep(D1+.12,D1-.12,h.z)*smoothstep(3.7,3.4,h.y));
    for(int i=0;i<4;i++){vec3 l=normalize(LAMP[i].xyz-q);c+=HUE[i]*power*LAMP[i].w*4.*pow(max(dot(l,d),0.),420.);}return c;}
  void main(){if(vP.y<clipY||vA<.08)discard;
    vec3 X=dFdx(vP),Y=dFdy(vP),g=normalize(cross(X,Y)),v=normalize(cameraPosition-vP);if(dot(g,v)<0.)g=-g;vec3 n=normalize(vN);if(dot(n,g)<0.)n=-n;
    vec3 q=vP-corner,a=vC;float k=vK,near=smoothstep(14.,3.,distance(vP,cameraPosition));
    vec2 ux=dFdx(vU),uy=dFdy(vU);vec3 T=X*uy.y-Y*ux.y,B=Y*ux.x-X*uy.x;T/=max(length(T),1e-6);B/=max(length(B),1e-6);
    float small=texture(tNoise,vU*.9+vP.xz*.21).r,big=texture(tNoise,vU*.11+vP.xz*.013).a,ao=abs(n.y)<.6?mix(.62,1.,smoothstep(0.,.8,q.y)):n.y<0.?.8:1.,dim=q.y<${(LOFT + .1).toFixed(1)}?mix(1.,.34,smoothstep(-.1,1.6,q.z-SIZE.z)):1.;vec3 col;
    if(k>6.5&&k<7.5)col=a*(max(a.r,a.g)>1.2?1.:power*1.6);
    else if(k>8.5)col=a*horizon*1.15;
    else if(k>3.5&&k<4.5){ // old concrete: swept, but stained wherever something has stood or dripped
      vec4 L=texture(tFloor,q.xz/vec2(SIZE.x,${(BACK - N).toFixed(2)}));vec2 p=q.xz;vec4 A=texture(tNoise,p*.21+.13),F=texture(tNoise,p*.83),G=texture(tNoise,vec2(p.x*.60-p.y*.22,p.y*1.5+p.x*.3)+.4);
      float spill=smoothstep(.56,.78,A.a*.7+F.r*.3)*.30,dots=0.;for(int i=0;i<2;i++){vec2 s=p*(i==0?2.3:5.1)+float(i)*3.7,c=floor(s);float h=hash1(c),r=.05+.11*fract(h*17.3);dots=max(dots,step(.52,fract(h*5.7))*smoothstep(r,r*.55,length(s-c-vec2(.25+.5*h,.25+.5*fract(h*9.1)))+(F.g-.5)*.07)*.42*near);}
      a=mix(vec3(.40,.375,.335),vec3(.33,.31,.285),A.r*.6+A.a*.5)*(.86+.22*F.b+.14*(texture(tNoise,p*4.1).r-.5)*near);a=mix(a,a*vec3(.42,.42,.44),clamp(spill+dots,0.,.75));
      // Sawn joints every few metres.
      vec2 j=abs(fract(p/vec2(5.4,4.3)+vec2(0.,.02))-.5)*vec2(5.4,4.3);a*=1.-.35*smoothstep(.010,.003,min(2.7-j.x,2.15-j.y))*near;
      col=a*((L.r*vec3(1.,.80,.56)+L.a*vec3(1.,.52,.16)+vec3(.05,.042,.034))*power+L.g*outside()*1.5)*L.b;
      vec3 m=normalize(vec3((F.r-.5)*.05,1.,(F.g-.5)*.05)),r=reflect(-v,m);float f=pow(clamp(1.-dot(m,v),0.,1.),4.);col+=roomAt(q,r)*(.018+.36*f)*L.b*(1.-.5*spill);}
    else if(k>2.5&&k<3.5){ // foil under the roof, crumpled, held up by a wire net
      // Each square of the net holds a soft pillow that hangs its own way, with a few long folds and fine creases over it.
      vec2 p=vU,net=fract(p/vec2(.6,.3)),cell=floor(p/vec2(.6,.3)),e=vec2(.03,0.);
      vec2 tilt=vec2(hash1(cell+2.),hash1(cell+9.))-.5,sag=(net-.5)*vec2(.42,.34)*(.4+1.2*hash1(cell+3.))+tilt*.30;
      vec2 a1=p*vec2(1.7,4.6)+vnoise(p*1.3)*1.6,a2=p*vec2(9.,6.)+4.;float c0=vnoise(a1),c1=abs(vnoise(a2)-.5);
      vec2 fold=vec2(vnoise(a1+e*3.)-c0,vnoise(a1+e.yx*5.)-c0)*2.6+vec2(abs(vnoise(a2+e*7.)-.5)-c1,abs(vnoise(a2+e.yx*5.)-.5)-c1)*1.5*near;
      n=normalize(n+T*(sag.x+fold.x)+B*(sag.y+fold.y));
      vec3 r=reflect(-v,n);float up=r.y*.5+.5;col=mix(vec3(.135,.118,.096),vec3(.042,.040,.037),up)*power*1.6+doorAt(q,normalize(r+n*.4))*1.1;
      for(int i=0;i<4;i++){vec3 d=LAMP[i].xyz-q;float l=dot(d,d);d/=sqrt(l);float t=max(dot(r,d),0.);col+=HUE[i]*LAMP[i].w*power*(pow(t,5.)*.42+pow(t,40.)*.65)/(1.+.13*l);}
      col*=.80+.35*small;vec2 w=min(net,1.-net)*vec2(.6,.3);float line=smoothstep(.0045,.002,min(w.x,w.y))*smoothstep(.02,.006,max(fwidth(p.x),fwidth(p.y)));col*=1.-.55*line;}
    else{
      if(k>.5&&k<1.5){float p=.0762,f=fine(vU.x,p),s=vU.x/p*6.2832;n=normalize(n+T*cos(s)*.44*f);a*=mix(.95,.90+.11*sin(s),f)*(.90+.18*big);a*=1.-.16*smoothstep(.5,.0,q.y);}
      else if(k>1.5&&k<2.5){vec2 p=vec2(.40,.20);float row=floor(vU.y/p.y);vec2 c=fract(vec2(vU.x/p.x+.5*mod(row,2.),vU.y/p.y));float f=min(fine(vU.y,p.y),1.);a*=1.-.16*f*max(smoothstep(.03,.0,min(c.x,1.-c.x)),smoothstep(.06,.0,min(c.y,1.-c.y)));a*=.92+.12*big;}
      else if(k<.5)a*=.88+.24*mix(.5,small,near);
      vec3 E=lampsAt(q,n)+doorAt(q,n)+vec3(.05,.042,.034)*power;
      if(k>4.5&&k<5.5){float s=texture(tNoise,vec2(vU.x*.3,vP.y*5.)).r-.5;vec3 m=normalize(n+vec3(0.,s*.10,0.)),r=reflect(-v,m);col=a*(roomAt(q,r)*.80+roomAt(q,normalize(r+vec3(0.,.35,0.)))*.22+E*.10);}
      else{col=a*E;if(k>5.5){float f=pow(clamp(1.-dot(n,v),0.,1.),5.);col+=roomAt(q,reflect(-v,n))*(.035+.6*f);}}
      col*=ao*dim;}
    ${OUT}outColor.a=min(1.,vA*1.05);}`
})

// ---------------------------------------------------------------- the things
/** Everything that stands in the room is put here, so that it can throw a shadow on the floor as well. */
class Things {
  constructor(y) { this.K = new Kit(); this.K.map(y); this.y = y; this.list = [] }
  round(x, z, r, lo, hi) { this.list.push({c: [x, z], r, lo, hi}) }
  block(x0, z0, x1, z1, lo, hi) { this.list.push({c: [(x0 + x1) / 2, (z0 + z1) / 2], w: Math.abs(x1 - x0) / 2, d: Math.abs(z1 - z0) / 2, lo, hi}) }
  box(x0, y0, z0, x1, y1, z1, tone, kind = MATT, top = tone, topKind = kind) { this.K.box(x0, y0, z0, x1, y1, z1, tone, kind, top, topKind); this.block(x0, z0, x1, z1, y0, y1); return this }
  /** A round thing turned on a wheel: heights and radii from the foot up. */
  turned(x, z, rows, tone, {sides = 24, kind = MATT, shade = true} = {}) {
    this.K.sheet(rows.map(([y, r]) => Array.from({length: sides}, (_, j) => { const a = -j / sides * 6.2832; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r] })), i => [rows[i][2] ?? tone, rows[i][3] ?? kind], {ring: true})
    if (shade) this.round(x, z, Math.max(...rows.map(r => r[1])), rows[0][0], rows.at(-1)[0]); return this
  }
  /** A flexible tub with two handles, right way up or upside down. */
  tub(x, z, y, r, h, tone, {down = false, full, turn = .4} = {}) {
    const p = down ? [[y + .02, r], [y, r * 1.05], [y + .025, r * 1.05], [y + .04, r], [y + h * .5, r * .9], [y + h - .015, r * .80], [y + h, r * .74], [y + h, .005]] : [[y, .005], [y, r * .74], [y + .02, r * .79], [y + h * .5, r * .9], [y + h - .03, r], [y + h - .03, r * 1.05], [y + h, r * 1.05], [y + h, r * .97], [y + h * .5, r * .86], [y + (full ?? .05), r * .8], [y + (full ?? .05), .005]]
    this.turned(x, z, p, tone, {kind: ENAMEL}); for (const s of [0, Math.PI]) { const a = turn + s, c = Math.cos(a), q = Math.sin(a), e = down ? y + .02 : y + h - .02, d = down ? 1 : 1; this.K.tube([[-.09, 0], [-.07, .05 * d], [0, .075 * d], [.07, .05 * d], [.09, 0]].map(([u, w]) => [x + c * (r * 1.04 + w * .5) - q * u, e + (down ? w * .2 : w), z + q * (r * 1.04 + w * .5) + c * u]), .011, tone, {sides: 6, kind: ENAMEL}) } return this
  }
  keg(x, z, y = 0, h = .56, r = .108) { return this.turned(x, z, [[y, r * .92, BLACK, MATT], [y + .02, r * 1.06, BLACK, MATT], [y + .09, r * 1.06, BLACK, MATT], [y + .10, r], [y + h * .5, r * 1.01], [y + h - .10, r, BLACK, MATT], [y + h - .09, r * 1.06, BLACK, MATT], [y + h - .01, r * 1.06, BLACK, MATT], [y + h, r * .92, BLACK, MATT], [y + h - .05, r * .8], [y + h - .05, .02]], [.80, .79, .76], {sides: 14, kind: STEELY, shade: y < .05}) }
  /** A tall gas bottle: shoulder, neck and valve. */
  bottle(x, z, h, r, tone, y = 0) { this.turned(x, z, [[y, r * .94], [y + .03, r], [y + h - r * 1.5, r], [y + h - r * .9, r * .86], [y + h - r * .4, r * .52], [y + h - r * .2, r * .3], [y + h, r * .28]], tone, {sides: 18, kind: ENAMEL}); this.K.box(x - .018, y + h, z - .018, x + .018, y + h + .09, z + .018, [.40, .30, .13], STEELY); this.K.tube([[x - .05, y + h + .05, z], [x + .02, y + h + .05, z]], .014, [.40, .30, .13], {sides: 6, kind: STEELY}); return this }
  /** A tank on legs with a dished top, a hatch in front, and sometimes a motor to stir it. */
  tank(x, z, r, h, {motor = false, tower = false} = {}) {
    const K = this.K, ST = [.86, .84, .80], f = h > 2.3 ? .34 : .52; for (let i = 0; i < 4; i++) { const a = i * 1.5708 + .785; K.tube([[x + Math.cos(a) * r * .86, 0, z + Math.sin(a) * r * .86], [x + Math.cos(a) * r * .86, f + .25, z + Math.sin(a) * r * .86]], .024, ST, {sides: 7, kind: STEELY}) }
    this.turned(x, z, [[f - .10, .05], [f, r * .72], [f + .06, r * .96], [f + .10, r], [f + .34, r], [f + .345, r * 1.012], [f + .375, r * 1.012], [f + .38, r], [h - .36, r], [h - .355, r * 1.012], [h - .325, r * 1.012], [h - .32, r], [h - .15, r], [h - .08, r * .93], [h - .02, r * .70], [h + .015, r * .36], [h + .02, .10], [h + .13, .10], [h + .13, .13], [h + .16, .13], [h + .16, .01]], ST, {sides: 34, kind: STEELY})
    // The hatch, a gauge, a column of slots to read the level by, and pipework.
    K.tube([[x + r * .1, f + .42, z + r * .96], [x + r * .1, f + .42, z + r + .05]], .17, ST, {sides: 20, kind: STEELY}); K.tube([[x + r * .1 - .2, f + .42, z + r + .055], [x + r * .1 + .2, f + .42, z + r + .055]], .014, ST, {sides: 6, kind: STEELY}); K.tube([[x + r * .62, f + .95, z + r * .8], [x + r * .66, f + .95, z + r * .86]], .042, [.8, .8, .78], {sides: 14, kind: ENAMEL})
    for (let i = 0; i < 9; i++) K.box(x - r * .52 - .035, h - .82 + i * .055, z + r * .86, x - r * .52 + .035, h - .80 + i * .055, z + r * .88, BLACK); K.tube([[x + r * .5, h - .04, z], [x + r * .5, h + .22, z], [x + r * .9, h + .25, z - .1], [x + r * 1.05, h - .5, z - .16], [x + r * 1.05, .6, z - .16]], .019, ST, {sides: 7, kind: STEELY})
    if (motor) { K.box(x - .09, h + .16, z - .09, x + .09, h + .30, z + .09, [.05, .09, .26], ENAMEL); K.tube([[x - .07, h + .36, z], [x + .20, h + .36, z]], .078, [.028, .055, .21], {sides: 14, kind: ENAMEL}); K.tube([[x + .20, h + .36, z], [x + .25, h + .36, z]], .062, [.02, .035, .13], {sides: 14, kind: ENAMEL}); K.tube([[x - .24, h + .02, z + .1], [x - .24, h + .44, z + .1]], .024, BLACK, {sides: 7}) }
    if (tower) { K.tube([[x, h + .16, z], [x, h + .62, z]], .115, [.52, .54, .53], {sides: 16, kind: ENAMEL}); K.tube([[x, h + .60, z], [x, h + .69, z]], .135, [.03, .05, .22], {sides: 16, kind: ENAMEL}) } return this
  }
  freezer(x0, z0, x1, z1, h = .88) { // a white chest with a lid, a dark gap under it and a grip
    this.box(x0, .05, z0, x1, h - .10, z1, PALE, ENAMEL); this.K.box(x0 + .015, h - .10, z0 + .015, x1 - .015, h - .085, z1 - .015, [.12, .12, .12]); this.K.box(x0 - .008, h - .085, z0 - .008, x1 + .008, h, z1 + .008, PALE, ENAMEL); this.K.box(x0 + .03, 0, z0 + .03, x1 - .03, .05, z1 - .03, BLACK)
    const m = (x0 + x1) / 2; for (const z of [z0 - .03, z1 + .03]) this.K.box(m - .13, h - .075, z - .02, m + .13, h - .03, z + .02, [.62, .62, .60], ENAMEL); this.K.box(x1 + .009, h - .30, z0 + .10, x1 + .012, h - .15, z0 + .20, [.75, .62, .30]); return this
  }
  rack(x0, z0, x1, z1, levels, tone, post = tone, wood = WOOD) { for (const x of [x0, x1]) for (const z of [z0, z1]) this.K.box(x - .025, 0, z - .025, x + .025, levels.at(-1) + .08, z + .025, post); for (const y of levels) { this.K.box(x0, y - .05, z0 - .02, x1, y, z0 + .02, tone); this.K.box(x0, y - .05, z1 - .02, x1, y, z1 + .02, tone); this.K.box(x0 - .02, y - .05, z0, x0 + .02, y, z1, tone); this.K.box(x1 - .02, y - .05, z0, x1 + .02, y, z1, tone); this.K.box(x0, y, z0, x1, y + .018, z1, wood); this.block(x0, z0, x1, z1, y - .05, y) } return this }
  bench(x0, z0, x1, z1, h) { this.box(x0, h - .045, z0, x1, h, z1, WOOD); for (const x of [x0 + .06, x1 - .06]) for (const z of [z0 + .06, z1 - .06]) this.box(x - .035, 0, z - .035, x + .035, h - .045, z + .035, WOOD); this.K.box(x0 + .05, h - .16, z0 + .02, x1 - .05, h - .05, z0 + .05, WOOD); this.K.box(x0 + .05, h - .16, z1 - .05, x1 - .05, h - .05, z1 - .02, WOOD); return this }
}
/** A milk crate: red, open lattice. */
export function milkCrate(K, x, z, turn, y, tone, kind) { const o = K.o[1]; K.at(x, z, turn, o); const w = .165, h = .28; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { for (const [u, v] of [[0, .05], [.115, .14], [.225, .28]]) a ? K.box(a * w - .007, y + u, -w, a * w + .007, y + v, w, tone, kind) : K.box(-w, y + u, b * w - .007, w, y + v, b * w + .007, tone, kind); for (let i = -3; i <= 3; i++) a ? K.box(a * w - .005, y, i * .046 - .006, a * w + .005, y + h, i * .046 + .006, tone, kind) : K.box(i * .046 - .006, y, b * w - .005, i * .046 + .006, y + h, b * w + .005, tone, kind) } K.box(-w, y, -w, w, y + .012, w, tone.map(v => v * .7), kind); K.map(o) }

function shell(T) {
  const {K} = T, quad = (a, b, c, d, tone, kind) => K.face([a, b, c, d], tone, kind), deep = [.05, .045, .04]
  K.put([W, .012, N], [0, 1, 0], WHITE, 0, 0, FLOOR); const o = K.p.length / 3 - 1; for (const [x, z] of [[E + .1, N], [E + .1, BACK], [W, BACK]]) K.put([x, .012, z], [0, 1, 0], WHITE, 0, 0, FLOOR); K.i.push(o, o + 1, o + 2, o, o + 2, o + 3)
  // North wall, sheeted right up into the gable. West wall of white blocks with a band of windows under the roof.
  K.face([[W, 0, N], [E, 0, N], [E, roof(E), N], [RIDGE, roof(RIDGE), N], [W, roof(W), N]], WHITE, CORR)
  K.wall([W, N], [W, BACK], 0, 4, [.76, .75, .71], BLOCK, [[3.6, 6.3, 3.02, 3.66]]); quad([W - .05, 3.02, N + 3.6], [W - .05, 3.02, N + 6.3], [W - .05, 3.66, N + 6.3], [W - .05, 3.66, N + 3.6], [1, 1, 1], SKY); for (const z of [3.6, 4.5, 5.4, 6.3]) K.box(W - .04, 3.0, N + z - .025, W + .03, 3.68, N + z + .025, deep); for (const y of [3.0, 3.64]) K.box(W - .04, y, N + 3.6, W + .03, y + .045, N + 6.3, deep)
  // East wall: sheeted from the corner to the door, then the opening with its beam.
  quad([E, 0, N], [E, 0, DOOR[0] - .35], [E, 3.8, DOOR[0] - .35], [E, 3.8, N], WHITE, CORR); K.box(E - .16, HIGH - .02, DOOR[0] - .35, E + .02, 3.80, S, [.10, .075, .055])
  // The dark frame beside the opening, with mesh across it.
  for (const z of [DOOR[0] - .34, DOOR[0] - .02]) K.box(E - .06, 0, z - .025, E + .02, HIGH, z + .025, IRON); for (const y of [.02, 1.35, 2.55]) K.box(E - .06, y, DOOR[0] - .34, E + .02, y + .05, DOOR[0], IRON); for (let y = .1; y < 2.5; y += .09) K.tube([[E - .02, y, DOOR[0] - .33], [E - .02, y, DOOR[0]]], .003, IRON, {sides: 3, caps: false}); quad([E + .01, 2.6, DOOR[0] - .34], [E + .01, 2.6, DOOR[0]], [E + .01, HIGH, DOOR[0]], [E + .01, HIGH, DOOR[0] - .34], [.34, .33, .31], MATT)
  // South: a white sheeted wall beside the door with a dark way through it, then the front of the upper floor and the shade underneath.
  K.wall([E, S], [-945.1, S], 0, 3.82, [.66, .67, .66], CORR, [[.75, 1.6, 0, 2.05]]); K.face([[-945.1, 0, S], [-945.1, 3.82, S], [-945.1, 3.82, BACK], [-945.1, 0, BACK]], [.5, .5, .49], CORR); for (const x of [E + .03, E - 1.9]) quad([x, 0, S], [x, 0, BACK], [x, 3.8, BACK], [x, 3.8, S], [.06, .055, .05]); quad([E, 0, S + 1.3], [E - 1.9, 0, S + 1.3], [E - 1.9, 3.8, S + 1.3], [E, 3.8, S + 1.3], [.03, .028, .026]); quad([E, 2.3, S], [E - 1.9, 2.3, S], [E - 1.9, 2.3, S + 1.3], [E, 2.3, S + 1.3], [.03, .028, .026]); quad([E + .04, 0, DOOR[1] - .02], [E + .04, 0, S], [E + .04, HIGH, S], [E + .04, HIGH, DOOR[1] - .02], [.30, .29, .27]); quad([E + .05, 0, DOOR[0] - .36], [E + .05, 0, DOOR[0]], [E + .05, 2.6, DOOR[0]], [E + .05, 2.6, DOOR[0] - .36], [.16, .165, .17], CORR); for (const x of [E - .73, E - 1.62]) K.box(x - .025, 0, S - .03, x + .025, 2.08, S + .05, IRON); K.box(E - 1.64, 2.05, S - .03, E - .71, 2.1, S + .05, IRON)
  K.face([[-945.1, LOFT, S], [W, LOFT, S], [W, roof(W), S], [RIDGE, roof(RIDGE), S], [-945.1, roof(-945.1), S]], WHITE, CORR); K.face([[E, 3.8, S], [-945.1, 3.8, S], [-945.1, roof(-945.1), S]], WHITE, CORR); K.box(W, LOFT - .22, S - .05, -945.05, LOFT + .02, S + .06, IRON)
  quad([W, LOFT, S], [-945.1, LOFT, S], [-945.1, LOFT, BACK], [W, LOFT, BACK], [.13, .085, .05]); for (let x = W + .4; x < -945.2; x += .6) K.box(x - .025, LOFT - .16, S, x + .025, LOFT, BACK, [.10, .07, .045]); K.face([[W, 0, BACK], [-945.1, 0, BACK], [-945.1, LOFT, BACK], [W, LOFT, BACK]], [.56, .55, .52], CORR)
  // Foil under the roof, and the dark steel below it: long beams the way of the lane, and lattice trusses across.
  const M = 9, hang = (x0, x1) => { for (let i = 0; i < M; i++) { const a = x0 + (x1 - x0) * i / M, b = x0 + (x1 - x0) * (i + 1) / M, o = K.p.length / 3, n = [roof(a) - roof(b), a - b, 0].map(v => v / Math.hypot(roof(a) - roof(b), a - b)); for (const [x, z] of [[a, N], [b, N], [b, S + .02], [a, S + .02]]) K.put([x, roof(x), z], [n[0] * Math.sign(n[1]) * -1, -Math.abs(n[1]), 0], WHITE, z - N, x - W, FOIL); K.i.push(o, o + 1, o + 2, o, o + 2, o + 3) } }; hang(W, RIDGE); hang(RIDGE, E)
  for (const x of [E - .14, -944.6, -946.0, -947.4, RIDGE, -950.0, -951.4, -952.8, W + .12]) { const y = roof(x) - .03; K.box(x - .035, y - .20, N, x + .035, y, S, [.055, .050, .046]); K.box(x - .075, y - .20, N, x + .075, y - .185, S, [.085, .078, .070]) }
  for (const z of [DOOR[0] - .22, S - .12]) { const top = x => roof(x) - .24, low = x => roof(x) - .72; for (const h of [top, low]) K.tube([W + .1, RIDGE, E - .12].map(x => [x, h(x), z]), .038, IRON, {sides: 4}); let was = null, up = true; for (let x = W + .1; x <= E - .1; x += .48) { const p = [x, (up ? top : low)(x), z]; if (was) K.tube([was, p], .011, IRON, {sides: 4, caps: false}); was = p; up = !up } }
  for (const [a, b] of [[[E - .3, S], [RIDGE, DOOR[0] - .2]], [[RIDGE, S], [E - .3, DOOR[0] - .2]], [[E - .3, N], [RIDGE, DOOR[0] - .3]], [[RIDGE, N], [E - .3, DOOR[0] - .3]], [[W + .3, S], [RIDGE, DOOR[0] - .2]], [[RIDGE, S], [W + .3, DOOR[0] - .2]]]) K.tube([[a[0], roof(a[0]) - .3, a[1]], [b[0], roof(b[0]) - .3, b[1]]], .016, IRON, {sides: 5, caps: false})
  for (const [x, z] of [[E - .16, DOOR[0] - .45], [-947.2, N + .12], [W + .12, DOOR[0] - .22], [-945.1, S - .02], [-949.4, S - .02]]) T.box(x - .075, 0, z - .075, x + .075, z === S - .02 ? LOFT : roof(x) - .2, z + .075, IRON)
  // A grey tray for cables along the walls, held out on arms.
  const tray = (a, b, y) => { const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(...d), ox = -d[1] / l * .09, oz = d[0] / l * .09; for (const s of [-1, 1]) K.face([[a[0] + ox * s, y, a[1] + oz * s], [b[0] + ox * s, y, b[1] + oz * s], [b[0] + ox * s, y + .07, b[1] + oz * s], [a[0] + ox * s, y + .07, a[1] + oz * s]], ZINC); K.face([[a[0] - ox, y, a[1] - oz], [b[0] - ox, y, b[1] - oz], [b[0] + ox, y, b[1] + oz], [a[0] + ox, y, a[1] + oz]], ZINC) }
  tray([W + .3, N + .42], [E - .2, N + .42], 2.86); tray([W + .16, N + .42], [W + .16, S - .1], 2.52); for (let x = W + 1; x < E; x += 1.5) K.box(x - .015, 2.82, N, x + .015, 2.86, N + .5, ZINC)
  // Leads hang from the tray in curls, and a yellow hose down from the roof.
  for (const x of [-948.9, -950.9]) K.tube(Array.from({length: 90}, (_, i) => [x + Math.cos(i * .9) * .03, 2.84 - i * .0125, N + .46 + Math.sin(i * .9) * .03]), .006, BLACK, {sides: 3, caps: false}); K.tube([[-947.3, 4.4, -757.6], [-947.2, 2.6, -757.5], [-947.25, 2.15, -757.5]], .012, [.75, .33, .04], {sides: 5}); K.box(-947.31, 2.0, -757.55, -947.19, 2.16, -757.45, [.8, .8, .78], ENAMEL)
}
function furnish(T) {
  const {K} = T, R = random(23), low = (x0, z0, x1, z1, y0, y1, t, k) => T.box(x0, y0, z0, x1, y1, z1, t, k)
  // The tanks along the north wall.
  T.tank(-945.95, -762.45, .50, 2.12, {motor: true}); T.tank(-948.15, -762.5, .46, 2.0); T.tank(-950.0, -762.5, .44, 1.78, {tower: true}); T.tank(-951.65, -762.35, .62, 2.45); T.tank(-953.25, -762.7, .40, 1.62)
  for (const [x, z] of [[-951.05, -761.55], [-951.35, -761.4], [-952.2, -761.5]]) T.keg(x, z)
  for (const [x, z, r, h, t] of [[-947.2, -761.8, .15, .30, PALE], [-947.05, -762.2, .15, .30, PALE], [-949.1, -761.7, .15, .28, PALE], [-949.35, -762.1, .14, .26, PALE], [-950.85, -761.9, .15, .3, PALE]]) T.tub(x, z, 0, r, h, t); T.tub(-948.35, -761.4, 0, .33, .24, TUB); T.tub(-946.9, -761.3, 0, .30, .22, TUB)
  // A yellow trestle and a white stool between them, and red hose on the floor.
  for (const s of [-1, 1]) { const z = -761.35 + s * .22; for (const e of [-1, 1]) K.tube([[-948.75 + e * .10, .78, z], [-948.75 + e * .30, 0, z + s * .02]], .019, YELLOW, {sides: 5, kind: ENAMEL}); for (const y of [.28, .52]) K.tube([[-948.75 - .30 + y * .24, y, z], [-948.75 + .30 - y * .24, y, z]], .014, YELLOW, {sides: 5, kind: ENAMEL}) } T.box(-949.05, .76, -761.6, -948.45, .80, -761.1, YELLOW, ENAMEL); T.tub(-948.72, -761.35, .8, .10, .18, PALE)
  T.box(-950.75, .44, -761.55, -950.42, .47, -761.22, PALE, ENAMEL); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) K.tube([[-950.585 + a * .13, .45, -761.385 + b * .13], [-950.585 + a * .18, 0, -761.385 + b * .18]], .016, PALE, {sides: 5, kind: ENAMEL})
  K.tube(Array.from({length: 40}, (_, i) => [-949.75 + Math.cos(i * .32) * (.34 + .02 * Math.sin(i)), .022 + i * .0006, -761.2 + Math.sin(i * .32) * (.20 + .02 * Math.cos(i * 1.3))]), .016, [.34, .03, .05], {sides: 5, kind: ENAMEL}); K.tube(Array.from({length: 26}, (_, i) => [-948.75 + Math.sin(i * .5) * .03, 2.2 - .75 * Math.sin(i / 25 * 3.14) * .9, N + .04 + i * .0], []).map(([x, y, z], i) => [x + (i / 25 - .5) * .28, y, z]), .012, [.30, .04, .05], {sides: 5, kind: ENAMEL})
  // Hoses in coils in the corner, blue jugs under them.
  for (const [x, t] of [[-944.75, [.10, .22, .14]], [-944.15, [.30, .035, .045]]]) for (let k = 0; k < 4; k++) K.tube(Array.from({length: 25}, (_, i) => [x + Math.cos(i * .2618) * (.15 + k * .012), 1.95 + Math.sin(i * .2618) * (.21 + k * .014), N + .05 + k * .02]), .012, t, {sides: 5, caps: false, kind: ENAMEL}); for (const x of [-944.7, -944.4, -944.1]) T.box(x - .12, 0, N + .15, x + .12, .42, N + .42, [.02, .06, .28], ENAMEL)
  // Along the east wall: a steel table, a hand basin, shelf, soap, and the control panel with its lights.
  T.box(E - .55, .86, N + .55, E - .03, .90, N + 1.55, [.74, .73, .70], STEELY); for (const z of [N + .6, N + 1.5]) K.tube([[E - .5, 0, z], [E - .5, .88, z]], .018, [.7, .7, .7], {sides: 6, kind: STEELY}); T.box(E - .5, .25, N + .6, E - .05, .27, N + 1.5, [.6, .6, .6], STEELY); T.box(E - .45, .27, N + .7, E - .1, .62, N + 1.05, TUB, ENAMEL)
  T.box(E - .42, .76, N + 1.75, E - .02, .90, N + 2.25, [.76, .75, .72], STEELY); K.tube([[E - .06, .9, N + 2], [E - .06, 1.12, N + 2], [E - .20, 1.14, N + 2], [E - .22, 1.05, N + 2]], .012, [.8, .8, .8], {sides: 6, kind: STEELY}); for (const z of [N + 1.78, N + 2.06, N + 2.34]) T.keg(E - .22, z, 0, .58, .112)
  K.box(E - .20, 1.60, N + 1.0, E, 1.625, N + 2.55, [.30, .29, .27]); for (let i = 0; i < 9; i++) { const z = N + 1.1 + i * .165, h = .07 + R() * .09; T.turned(E - .10, z, [[1.625, .045], [1.625 + h, .045], [1.625 + h, .005]], [[.72, .70, .62], [.62, .58, .48], [.30, .28, .24]][i % 3], {sides: 10, kind: ENAMEL, shade: false}) }
  for (const z of [N + 1.85, N + 2.12]) K.box(E - .11, 1.18, z - .055, E, 1.42, z + .055, PALE, ENAMEL); K.tube(Array.from({length: 40}, (_, i) => [E - .05 - (i % 3) * .012, 1.42 + Math.cos(i * .48) * .15, N + 2.42 + Math.sin(i * .48) * .14]), .010, BLACK, {sides: 4, caps: false}); K.tube([[E - .04, 1.65, N + 2.68], [E - .05, 1.2, N + 2.72], [E - .05, .8, N + 2.66]], .013, [.05, .13, .06], {sides: 5}); K.tube([[E - .04, .55, N + 1.6], [E - .04, .55, N + 4.3]], .022, [.3, .3, .3], {sides: 6, kind: STEELY}); K.tube([[E - .04, .72, N + 2.6], [E - .04, 1.08, N + 2.8], [E - .04, 1.08, N + 4.3]], .014, ZINC, {sides: 5})
  const p0 = N + 3.05, p1 = N + 3.93; T.box(E - .24, 1.28, p0, E - .01, 2.44, p1, [.40, .41, .39], ENAMEL); K.box(E - .246, 1.31, p0 + .03, E - .24, 2.41, p1 - .03, [.44, .45, .43], ENAMEL)
  // Rows of dials, switches and lamps, as they stood that morning.
  const dial = (y, z, t, k, w = .05, h = .05) => K.box(E - .262, y - h / 2, z - w / 2, E - .246, y + h / 2, z + w / 2, t, k), HOT = [1.25, .035, .018], GO = [.05, 1.1, .14], OFF = [.02, .02, .02]
  ;[[2.28, [HOT, HOT, HOT, 0, 0]], [2.10, [0, 0, 0, 0, 0], 1], [2.02, [HOT, HOT, 0, HOT, HOT]], [1.92, [0, 0, 0, GO, 0], 1], [1.76, [HOT, 0, 0, 0, 0]], [1.64, [0, 0, HOT, 0, GO], 1], [1.48, [HOT, 0, 0, 0, 0], 1]].forEach(([y, row, tiny]) => row.forEach((c, i) => { const z = p0 + .14 + i * .15; dial(y, z, OFF, MATT, tiny ? .028 : .075, tiny ? .028 : .072); if (c) K.box(E - .268, y - (tiny ? .013 : .016), z - (tiny ? .013 : .028), E - .262, y + (tiny ? .013 : .016), z + (tiny ? .013 : .028), c, GLOW) }))
  K.tube([[E - .30, .30, DOOR[0] - .62], [E - .30, 2.1, DOOR[0] - .62]], .028, [.75, .75, .74], {sides: 10, kind: STEELY}); K.box(E - .345, 1.55, DOOR[0] - .665, E - .255, 1.95, DOOR[0] - .575, BLACK, ENAMEL)
  // The big fan on its arm over the way in.
  { const c = [E - .62, 3.02, DOOR[0] + .28], ax = [-.93, -.22, .30], l = Math.hypot(...ax), n = ax.map(v => v / l), u = [n[2], 0, -n[0]].map(v => v / Math.hypot(n[0], n[2])), w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], at = (r, a, d) => [0, 1, 2].map(i => c[i] + (u[i] * Math.cos(a) + w[i] * Math.sin(a)) * r + n[i] * d)
    for (const [r, d, t] of [[.40, 0, .010], [.40, -.09, .007], [.30, .035, .004], [.20, .05, .004], [.30, -.12, .004], [.10, .055, .005]]) K.tube(Array.from({length: 33}, (_, i) => at(r, i * .19635, d)), t, [.30, .30, .30], {sides: 4, caps: false}); for (let i = 0; i < 44; i++) { const a = i * .1428; K.tube([at(.09, a, .055), at(.28, a, .04), at(.40, a, 0)], .0026, [.34, .34, .34], {sides: 3, caps: false}) }
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; K.face([at(.05, a - .3, -.045), at(.36, a - .20, -.07), at(.37, a + .32, -.025), at(.05, a + .5, -.02)], [.10, .10, .10], ENAMEL) } K.tube([at(0, 0, -.22), at(0, 0, .05)], .065, BLACK, {sides: 12, kind: ENAMEL}); K.tube([at(0, 0, -.16), [E - .28, 2.62, DOOR[0] + .12], [E - .20, 2.60, DOOR[0] - .38]], .024, BLACK, {sides: 7}); K.box(E - .24, 2.54, DOOR[0] - .42, E - .12, 2.62, DOOR[0] + .30, IRON); K.tube([[E - .5, 2.8, DOOR[0] + .26], [E - .46, 1.4, DOOR[0] + .22]], .004, ZINC, {sides: 3, caps: false}) }
  // Three tall gas bottles stand just inside the jamb, and a small one out on the step.
  for (const [i, h] of [1.50, 1.56, 1.52].entries()) T.bottle(E - .36, DOOR[0] + .02 + i * .245, h, .112, SLATE); T.bottle(E + .30, DOOR[0] + .80, .60, .075, [.13, .14, .15]); K.tube([[E - .36, 1.02, DOOR[0] - .3], [E - .50, 1.0, DOOR[0] + .02], [E - .50, 1.0, DOOR[0] + .52], [E - .36, 1.0, DOOR[0] + .62]], .006, ZINC, {sides: 4})
  // Stacked tubs on a dolly, a yellow one beside it.
  T.box(-945.18, .10, -760.0, -944.62, .13, -759.44, WOOD); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) K.tube([[-944.9 + a * .22, .045, -759.72 + b * .22 - .02], [-944.9 + a * .22, .045, -759.72 + b * .22 + .02]], .045, BLACK, {sides: 10}); for (const [y, h, r, t] of [[.13, .46, .27, [.20, .215, .23]], [.24, .42, .275, TUB], [.31, .42, .28, TUB], [.38, .42, .285, TUB]]) T.tub(-944.9, -759.72, y, r, h, t, {turn: .8}); K.tube([[-944.9, .80, -759.70], [-944.86, 1.02, -759.69]], .27, TUB, {sides: 24, kind: ENAMEL}); K.tube(Array.from({length: 25}, (_, i) => [-944.9 + Math.cos(i * .2618) * .28, .86 + Math.cos(i * .2618 + .4) * .045, -759.72 + Math.sin(i * .2618) * .28]), .017, YELLOW, {sides: 6, caps: false, kind: ENAMEL}); T.tub(-943.95, -759.18, 0, .23, .34, YELLOW, {full: .22, turn: 1.2}); for (let i = 0; i < 5; i++) K.tube([[-944.05 + i * .045, .24, -759.28 + (i % 3) * .07], [-943.98 + i * .03, .31, -759.18 + (i % 2) * .07], [-943.90 + i * .02, .25, -759.12]], .02, [.03, .10, .20], {sides: 5, kind: ENAMEL})
  // Freezers back to back, with a black tap stand let in between them.
  T.freezer(-949.55, -757.94, -947.95, -757.12); T.freezer(-949.55, -757.08, -947.95, -756.26); T.freezer(-951.75, -757.94, -949.62, -757.12); T.freezer(-951.75, -757.08, -950.20, -756.26, .84); T.box(-950.14, 0, -756.95, -949.62, .92, -756.28, [.030, .030, .032], ENAMEL)
  K.box(-950.04, .92, -756.86, -949.72, .935, -756.4, [.5, .5, .5], STEELY); K.tube([[-949.88, .92, -756.6], [-949.88, 1.36, -756.6]], .038, [.8, .8, .8], {sides: 14, kind: STEELY}); K.tube([[-949.88, 1.36, -756.6], [-949.88, 1.40, -756.6]], .044, [.8, .8, .8], {sides: 14, kind: STEELY}); for (const dz of [-.07, .07]) { K.tube([[-949.88, 1.28, -756.6], [-949.78, 1.28, -756.6 + dz], [-949.77, 1.20, -756.6 + dz]], .013, [.8, .8, .8], {sides: 7, kind: STEELY}); K.tube([[-949.79, 1.29, -756.6 + dz], [-949.76, 1.42, -756.6 + dz]], .014, BLACK, {sides: 7, kind: ENAMEL}) }
  // Mint tubs dry upside down on a dark mat, with a black bin and the red crate nearer the door.
  K.box(-947.85, .012, -758.2, -946.62, .02, -756.2, [.075, .062, .070]); for (const [i, [x, z]] of [[-947.5, -757.85], [-946.95, -757.72], [-947.48, -757.25], [-946.93, -757.12], [-947.5, -756.65], [-946.96, -756.52]].entries()) T.tub(x, z, .02, .255, .40, MINT.map(v => v * (.92 + i % 3 * .06)), {down: true, turn: i * 1.3})
  { const q = (y, w) => [[-w, -w * .8], [w, -w * .8], [w, w * .8], [-w, w * .8]].map(([a, b]) => { const c = Math.cos(.5), s = Math.sin(.5); return [-946.0 + a * c + b * s, y, -756.55 - a * s + b * c] }), rows = [q(0, .15), q(.44, .21), q(.46, .23), q(.46, .20), q(.05, .14)]; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) K.face([rows[j][i], rows[j][(i + 1) % 4], rows[j + 1][(i + 1) % 4], rows[j + 1][i]], TUB, ENAMEL); K.face(rows[4], TUB); T.round(-946.0, -756.55, .2, 0, .45) }
  milkCrate(K, -944.55, -755.75, .35, .012, RED, ENAMEL); T.block(-944.72, -755.92, -944.38, -755.58, 0, .28); K.box(E - .95, .012, -755.75, E - .15, .024, DOOR[1] - .02, [.040, .038, .042])
  // The step ladder, orange, with a tub under it.
  { const x = -947.35, z = -760.55, L = (a, b, y) => [x + a, y, z + b]; for (const s of [-1, 1]) { K.box(...[x - .02], 0, z + s * .25 - .012, x + .02, .02, z + s * .25 + .012, BLACK); K.tube([L(.42, s * .27, 0), L(.05, s * .19, 1.62)], .026, ORANGE, {sides: 4, kind: ENAMEL}); K.tube([L(-.40, s * .27, 0), L(.0, s * .18, 1.60)], .019, ORANGE, {sides: 4, kind: ENAMEL}) } for (const y of [.30, .60, .90, 1.2]) { const t = y / 1.62; K.box(x + .42 - .37 * t - .07, y - .012, z - .27 + .08 * t, x + .42 - .37 * t + .04, y + .012, z + .27 - .08 * t, [.55, .20, .02], ENAMEL) } K.box(x - .07, 1.60, z - .21, x + .12, 1.65, z + .21, ORANGE, ENAMEL); for (const y of [.35, .95]) K.tube([L(-.40 + .4 * y / 1.6, -.25, y), L(-.40 + .4 * y / 1.6, .25, y)], .012, ORANGE, {sides: 4, kind: ENAMEL}); T.block(x - .42, z - .28, x - .36, z + .28, 0, 1.0); T.block(x + .1, z - .25, x + .36, z + .25, .3, 1.2) } T.tub(-947.95, -760.75, 0, .30, .34, TUB, {full: .24})
  // West end: keg shelves, benches, orange racking with a pink cloth thrown over it.
  T.rack(-953.85, -761.45, -953.25, -759.75, [.12, .82, 1.5, 2.2], ZINC, ZINC, [.2, .14, .09]); for (const y of [.138, .838, 1.518]) for (let i = 0; i < 6; i++) for (const x of [-953.7, -953.42]) if (R() < .9) T.keg(x, -761.28 + i * .27, y, .55, .105); T.box(-952.95, 0, -760.2, -952.55, .75, -759.8, BLACK, ENAMEL)
  T.bench(-953.9, -759.35, -953.25, -757.65, .92); T.tub(-953.5, -758.4, 0, .24, .36, YELLOW); T.bench(-952.75, -759.25, -951.95, -758.5, .86); T.box(-952.6, .86, -759.1, -952.2, 1.0, -758.7, [.42, .36, .46]); T.box(-953.7, .92, -758.9, -953.45, 1.06, -758.5, BLACK)
  T.rack(-953.85, -756.6, -953.25, -755.1, [.15, .85, 1.45, 1.95], [.80, .13, .02], [.80, .13, .02], [.22, .15, .1]); for (const [y, n] of [[.168, 4], [.868, 3], [1.468, 3]]) for (let i = 0; i < n; i++) T.keg(-953.55, -756.4 + i * .3, y); K.sheet(Array.from({length: 7}, (_, j) => Array.from({length: 9}, (_, i) => [-953.20 + Math.sin(i * 1.7 + j * .3) * .025 * (j / 3 + .3), 2.0 - j * .27, -755.95 + i * .10])), () => [[.50, .17, .27], MATT])
  // Under the upper floor: a tower of white buckets, a black cart with taps, cartons, and a white board leaning.
  for (const [x, z, n] of [[-948.5, -755.05, 5], [-948.85, -754.85, 4]]) for (let i = 0; i < n; i++) T.tub(x, z, i * .30, .145, .31, PALE); T.box(-947.0, .08, -755.15, -946.35, .95, -754.6, [.032, .032, .034], ENAMEL); K.tube([[-946.7, .95, -754.85], [-946.7, 1.3, -754.85], [-946.45, 1.32, -754.85]], .03, [.8, .8, .8], {sides: 10, kind: STEELY}); K.face([[-946.1, .02, -755.25], [-945.45, .02, -755.1], [-945.45, .92, -754.86], [-946.1, .92, -754.95]], [.70, .74, .80], ENAMEL)
  for (const [x, z, w, d, h, t, y = 0] of [[-948.0, -753.6, .5, .4, .5, CARTON], [-948.0, -753.6, .42, .36, .35, [.62, .60, .56], .5], [-950.6, -752.2, .8, .5, .7, [.50, .05, .05]], [-951.7, -752.3, .7, .6, 1.1, CARTON], [-952.8, -752.4, .9, .6, 1.5, [.30, .28, .26]], [-949.6, -752.1, .6, .5, .9, CARTON], [-950.6, -752.2, .7, .5, .5, CARTON, .7], [-951.9, -754.0, .6, .5, .8, BLACK], [-950.8, -754.2, .5, .4, .45, CARTON]]) low(x - w / 2, z - d / 2, x + w / 2, z + d / 2, y, y + h, t)
  // A black stair winds up to the boxes.
  { const c = [-946.35, -753.3], r = .74, n = 13, rise = LOFT / n; K.tube([[c[0], 0, c[1]], [c[0], 3.45, c[1]]], .055, BLACK, {sides: 12, kind: ENAMEL}); const rail = []; for (let i = 0; i < n; i++) { const a = 1.9 + i * .46, b = a + .52, y = (i + 1) * rise, p = (q, s) => [c[0] + Math.cos(q) * s, y, c[1] + Math.sin(q) * s]; K.face([p(a, .05), p(a, r), p(b, r), p(b, .05)], [.035, .033, .032]); K.face([p(a, .05), p(a, r), p(a, r).map((v, k) => k === 1 ? v - .045 : v), p(a, .05).map((v, k) => k === 1 ? v - .045 : v)], BLACK); const o = p(a + .1, r); K.tube([o, [o[0], y + .9, o[2]]], .009, BLACK, {sides: 4}); rail.push([o[0], y + .9, o[2]]); if (i % 2) { const e = p(a + .1, r), s = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => [e[0] + Math.cos(k * .9) * .035 * (1 - k * .06), y + .25 + k * .055, e[2] + Math.sin(k * .9) * .035]); K.tube(s, .005, BLACK, {sides: 3, caps: false}) } } K.tube(rail, .017, BLACK, {sides: 6}); T.round(c[0], c[1], .06, 0, 2.5) }
  // By the south jamb: timber shelves, buckets and a broom.
  T.rack(E - .46, S - .42, E - .10, S - .08, [.10, .48, .86, 1.24], WOOD, WOOD); for (const [y, t] of [[.5, [.03, .10, .40]], [.88, [.6, .3, .05]], [.12, YELLOW]]) K.box(E - .42, y, S - .38, E - .18, y + .16, S - .14, t, ENAMEL); T.tub(E - .72, S - .26, 0, .14, .28, YELLOW); T.tub(E - 1.75, S - .22, 0, .15, .3, TUB); K.tube([[E - 1.75, .02, S - .3], [E - 1.2, 1.35, S - .04]], .011, [.4, .3, .2], {sides: 5})
  // The lamps themselves.
  for (const [x, y, z, , t] of LAMPS.slice(0, 3)) { T.turned(x, z, [[y, .005], [y, .15]], t.map(v => v * 4.2), {sides: 22, kind: GLOW, shade: false}); T.turned(x, z, [[y - .012, .15], [y - .012, .19], [y + .03, .20], [y + .08, .12], [y + .16, .07], [y + .16, .01]], BLACK, {sides: 22, kind: ENAMEL, shade: false}); K.tube([[x, y + .16, z], [x, roof(x) - .1, z]], .006, BLACK, {sides: 3, caps: false}) } K.box(W + .02, 3.05, -759.6, W + .10, 3.28, -759.2, [6, 3.3, 1.1], GLOW)
}
/** `y` is the height of the lane outside. */
export function inside({here, y}) {
  const T = new Things(y); shell(T); furnish(T)
  const mesh = new THREE.Mesh(T.K.geometry(), roomMaterial(T.list, floorLight(T.list), new THREE.Vector3(W - data.centre[0], y, N - data.centre[1]))); here.add(mesh); return mesh
}
