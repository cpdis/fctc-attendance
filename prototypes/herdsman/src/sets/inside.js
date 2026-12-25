// Inside the warehouse, seen from the lane, the doorway and the floor of the room. What stands there is made in room.js. The light on it was
// worked out beforehand by tools/room.py, once for the start before dawn with the lamps on and once for daylight through the open door:
// on flat pieces it is a picture, on small and round things it hangs on their corners. Steel, foil and gloss paint show the room again,
// from a picture of it taken in the middle of the floor.
import * as THREE from 'three'
import {unzlibSync} from 'fflate'
import packed from '../../data/room.bin'
import {OUT, material} from '../light.js'
import {VERTEX} from './kit.js'
import {BACK, DOOR, E, HIGH, N, S, W, room} from './room.js'
export {DOOR, HIGH}

/** The light as tools/room.py packed it, for the lamps before dawn and for the day. Gives each corner of `K` its place in the picture of the light, or its own light at both hours. */
function light(K) {
  const bin = unzlibSync(packed), cut = 2 + bin[0] + bin[1] * 256, h = JSON.parse(new TextDecoder().decode(bin.subarray(2, cut))), n = K.p.length / 3, out = new Uint16Array(n * 4), noon = new Uint8Array(n * 4), rect = new Uint16Array(bin.slice(cut, cut + h.pieces * 12).buffer), flat = new Uint8Array(n)
  const steps = (at, count) => { const a = new Uint8Array(count * 3); for (let c = 0; c < 3; c++) for (let i = 0, v = 0; i < count; i++) a[i * 3 + c] = v = v + bin[at + c * count + i] & 255; return a }
  for (let m = 0; m < h.pieces; m++) {
    const [k, x, y, w, t, turn] = rect.subarray(m * 6, m * 6 + 6), [o, c] = K.f[k], P = i => K.p.slice((o + i) * 3, (o + i) * 3 + 3), a = P(0), less = p => p.map((v, i) => v - a[i]), dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], x3 = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], unit = p => p.map(v => v / Math.hypot(...p))
    const e = less(P(1)), u = unit(e), v = x3(unit(x3(e, less(P(2)))), u), s = [], r = []; for (let i = 0; i < c; i++) { const q = less(P(i)); s.push(dot(q, u)); r.push(dot(q, v)); flat[o + i] = 1 }
    const s0 = Math.min(...s), s1 = Math.max(...s), r0 = Math.min(...r), r1 = Math.max(...r); for (let i = 0; i < c; i++) { const p = (s[i] - s0) / (s1 - s0) * w, q = (r[i] - r0) / (r1 - r0) * t, j = (o + i) * 4; out[j] = (x + 1 + (turn ? q : p)) / h.size[0] * 65535; out[j + 1] = (y + 1 + (turn ? p : q)) / h.size[1] * 65535; out[j + 3] = 65535 }
  }
  const at = cut + h.pieces * 12, own = [0, 1].map(d => steps(at + d * h.corners * 3, h.corners)), cells = h.grid[0] * h.grid[1] * h.grid[2]
  let i = 0; for (let k = 0; k < n; k++) if (!flat[k]) { for (let c = 0; c < 3; c++) { out[k * 4 + c] = own[0][i * 3 + c] * 257; noon[k * 4 + c] = own[1][i * 3 + c] } i++ } if (i !== h.corners) throw new Error('The room has changed: run tools/room.mjs and tools/room.py again')
  const ways = [0, 1].map(d => { const way = steps(at + h.corners * 6 + d * cells * 3, cells), four = new Uint8Array(cells * 4); for (let k = 0; k < cells; k++) { four[k * 4] = way[k * 3]; four[k * 4 + 1] = way[k * 3 + 1]; four[k * 4 + 2] = way[k * 3 + 2] } const t = new THREE.Data3DTexture(four, ...h.grid); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t })
  return {lit: new THREE.BufferAttribute(out, 4, true), noon: new THREE.BufferAttribute(noon, 4, true), ways, most: h.most, tall: h.tall}
}

const roomMaterial = ({tex, corner, tall}) => material({
  side: THREE.DoubleSide, alphaToCoverage: true,
  uniforms: {tLit: {value: null}, tSeen: {value: null}, tWay: {value: null}, day: {value: 0}, tSlab: {value: tex['room-floor']}, tFoil: {value: tex.foil_n}, tSign: {value: tex.signs ?? null}, signs: {value: tex.signs ? 1 : 0}, corner: {value: corner}, most: {value: 1}, lens: {value: 1}, pane: {value: new THREE.Vector3()}},
  vertex: VERTEX.replace('in vec4 skin;', 'in vec4 skin,lit;in vec4 noon;uniform float day;out vec4 vL;').replace('vC=tone;', 'vC=tone;vL=lit.w<.5&&day>.5?vec4(noon.rgb,0.):lit;'),
  fragment: /* glsl */`in vec3 vP,vR,vN,vC;in vec2 vU;in float vA;flat in float vK;in vec4 vL;uniform sampler2D tLit,tSeen,tSlab,tFoil,tSign;uniform highp sampler3D tWay;uniform vec3 corner;uniform float most,signs,lens;uniform vec3 pane;
  // From here on places are measured from the north-west corner of the room: x to the door, z to the south.
  const vec3 SIZE=vec3(${(E - W).toFixed(2)},4.75,${(BACK - N).toFixed(2)});const vec3 EYE=vec3(5.3,1.45,3.75);
  float fine(float x,float pitch){return smoothstep(.45,.18,fwidth(x)/pitch);}
  /** The room along d from q, as it was seen from the middle of the floor. \`blur\` is how many times the picture is halved. */
  vec3 seen(vec3 q,vec3 d,float blur){
    vec3 s=vec3(d.x>0.?1.:-1.,d.y>0.?1.:-1.,d.z>0.?1.:-1.),t=(SIZE*vec3(1.,1.,${((S - N) / (BACK - N)).toFixed(4)})*(s*.5+.5)-q)/(s*max(abs(d),vec3(1e-4)));vec3 e=normalize(q+d*max(.05,min(t.x,min(t.y,t.z)))-EYE);
    vec3 c=textureLod(tSeen,vec2(atan(e.z,e.x)/6.28319,.5-asin(clamp(e.y,-1.,1.))/3.14159),blur).rgb;return c*c*6.;}
  void main(){if(vP.y<clipY||vA<.08)discard;
    vec3 X=dFdx(vR),Y=dFdy(vR),g=normalize(cross(X,Y)),v=normalize(-vR);if(dot(g,v)<0.)g=-g;vec3 n=normalize(vN);if(dot(n,g)<0.)n=-n;
    vec3 q=vP-corner,a=vC,f=n;float k=vK,near=smoothstep(14.,3.,distance(vP,cameraPosition));
    vec3 E=vL.w>.5?texture(tLit,vL.xy).rgb:vL.rgb;E*=E*most;
    vec3 way=texture(tWay,vec3(q.x/SIZE.x,q.y/${tall.toFixed(2)},q.z/SIZE.z)).xyz*2.-1.;
    vec2 ux=dFdx(vU),uy=dFdy(vU);vec3 T=X*uy.y-Y*ux.y,B=Y*ux.x-X*uy.x;T/=max(length(T),1e-6);B/=max(length(B),1e-6);
    float small=texture(tNoise,vU*.9+vP.xz*.21).r,big=texture(tNoise,vU*.11+vP.xz*.013).a;vec3 col;
    #define TURN clamp((max(.1,1.+2.*dot(way,n))+.4)/(max(.1,1.+2.*dot(way,f))+.4),.4,2.)
    if(k>9.5)col=vec3(1.,.82,.60)*lens;
    else if(k>8.5)col=pane*(.86+.22*big+.05*small);
    else if(k>7.5){a=signs>.5?texture(tSign,vU,-.6).rgb:a;a*=signs>.5?a:vec3(1.);col=a*E;}
    else if(k>6.5)col=a;
    else if(k>3.5&&k<4.5){ // the slab: swept, but marked wherever something has stood or dripped, and worn to a dull shine
      vec2 p=q.xz;vec4 M=texture(tSlab,p/vec2(SIZE.x+.1,SIZE.z));float m=M.g*M.g,grit=texture(tNoise,p*3.7).r-.5,fleck=texture(tNoise,p*11.3).g-.5;
      a=mix(vec3(.60,.585,.555),vec3(.57,.58,.575),big)*m*(1.+(.16*grit+.13*fleck)*near);
      n=normalize(vec3((texture(tNoise,p*.71).r-.5)*.035,1.,(texture(tNoise,p*.71+.5).r-.5)*.035)+vec3(grit,0.,fleck)*.03*near);
      col=a*E;float fr=pow(clamp(1.-dot(n,v),0.,1.),5.),dull=smoothstep(.75,.25,m);col+=seen(q,reflect(-v,n),mix(3.4,4.6,dull))*(.030+.55*fr)*mix(1.,.45,dull);}
    else if(k>2.5&&k<3.5){ // foil under the roof: crinkled, and sagging between the wires of a net
      vec2 p=vec2(q.x,q.z),cell=vec2(.30,.15),net=fract(p/cell),id=floor(p/cell);vec4 F=texture(tFoil,p/vec2(1.63,1.31)),G=texture(tFoil,p/vec2(4.7,3.9)+.37);
      vec2 sag=(net-.5)*vec2(.20,.16)*(.3+1.4*hash1(id+3.))+(vec2(hash1(id+2.),hash1(id+9.))-.5)*.16,crinkle=(F.rg-.5)*mix(.16,.27,near)+(G.rg-.5)*.85;vec3 tx=normalize(vec3(1.,-f.x/min(-.2,f.y),0.)),tz=vec3(0.,0.,1.);n=normalize(f+tx*(sag.x+crinkle.x)+tz*(sag.y+crinkle.y));
      vec3 r=reflect(-v,n);r.y=min(r.y,.12);col=seen(q,normalize(r),mix(4.6,3.5,near))*vec3(.70,.72,.75)+E*TURN*vec3(.13,.13,.128);col*=.74+.42*F.b;
      vec2 w=min(net,1.-net)*cell;float px=max(fwidth(p.x),fwidth(p.y)),line=smoothstep(.0013+px*.6,.0004,min(w.x,w.y))*min(1.,.0024/px);col=mix(col,E*vec3(.40,.39,.37)*TURN,line*.7);col*=1.-.30*smoothstep(.016,.003,min(w.x,w.y))*(1.-line)*near;}
    else{
      if(k>.5&&k<1.5){ // painted sheet in small waves, screwed on in rows, one sheet lapping the next
        float p=.0762,s=vU.x/p*6.2832,on=fine(vU.x,p),lap=fract(vU.x/.762);n=normalize(n+T*cos(s)*.62*on);a*=mix(.93,.86+.14*sin(s),on)*(.94+.10*big);a*=1.-.22*smoothstep(.010,.003,abs(lap-.5)*.762)*fine(vU.x,.03);
        vec2 c=vec2(abs(fract(vU.x/(p*2.)-.125)-.5)*p*2.,abs(fract(vU.y/1.15+.3)-.5)*1.15);c=vec2(p-c.x,.575-c.y);a*=1.-.45*smoothstep(.009,.005,length(c))*near;a*=1.-.20*smoothstep(.35,.0,q.y+.2*(small-.5));}
      else if(k>1.5&&k<2.5){ // blocks laid in long low courses and painted over many times
        vec2 p=vec2(.39,.10);float row=floor(vU.y/p.y);vec2 c=fract(vec2(vU.x/p.x+.5*mod(row,2.),vU.y/p.y)),d=min(c,1.-c)*p;float on=min(fine(vU.y,p.y),1.),dip=smoothstep(.009,.002,d.y)+.5*smoothstep(.009,.002,d.x);n=normalize(n+B*(smoothstep(.012,.0,c.y*p.y)-smoothstep(.012,.0,(1.-c.y)*p.y))*.7*on+(T*(small-.5)+B*(texture(tNoise,vU*1.7).b-.5))*.16*near);a*=1.-.10*min(dip,1.)*on;a*=.95+.08*big;}
      else if(k<.5)a*=.88+.24*mix(.5,small,near);
      E*=TURN;
      if(k>4.5&&k<5.5){ // brushed steel smears what it shows upwards and downwards
        float s=texture(tNoise,vec2((q.x+q.z)*.23,q.y*9.)).r-.5;vec3 m=normalize(n+vec3(0.,s*.022*near,0.)),r=reflect(-v,m),c=vec3(0.);for(int i=0;i<5;i++)c+=seen(q,normalize(r+vec3(0.,(float(i)-2.)*.26,0.)),2.8)*(i==2?.30:i==0||i==4?.13:.22);
        float fr=pow(clamp(1.-dot(n,v),0.,1.),5.);col=a*(c*.70+E*.07)*(1.+.10*s*near)+c*fr*.30;}
      else{col=a*E;if(k>5.5){float fr=pow(clamp(1.-dot(n,v),0.,1.),5.);col+=seen(q,reflect(-v,n),2.6)*(.045+.60*fr);}else if(k>.5){float fr=pow(clamp(1.-dot(n,v),0.,1.),5.);col+=seen(q,reflect(-v,n),4.4)*(.02+.22*fr);}}}
    ${OUT}outColor.a=min(1.,vA*1.05);}`
})
/**
 * `y` is the height of the lane outside. Both hours are on the graphics chip from the start, and `day(on)` goes from one to the other in no time:
 * the sets do it while you are out on the lap.
 */
export function inside({here, y, tex, renderer}) {
  const {K} = room(y), {lit, noon, ways, most, tall} = light(K), g = K.geometry(); g.setAttribute('lit', lit); g.setAttribute('noon', noon)
  const mesh = new THREE.Mesh(g, roomMaterial({tex, tall, corner: new THREE.Vector3(W, y, N)})), u = mesh.material.uniforms, hours = ['dawn', 'day'].map((k, i) => ({tLit: tex['room-' + k], tSeen: tex['seen-' + k], tWay: ways[i], most: most[i], lens: [5.5, .55][i], day: i})), PANE = [[.085, .11, .20], [.88, 1.02, 1.25]]
  for (const h of hours) for (const t of [h.tLit, h.tSeen, h.tWay]) renderer.initTexture(t); mesh.day = on => { for (const k in hours[0]) u[k].value = hours[+on][k]; u.pane.value.set(...PANE[+on]) }; mesh.day(false); here.add(mesh); return mesh
}
