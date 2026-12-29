// The trail, the ground, the inside of the reed beds, and water.
import * as THREE from 'three'
import {lay} from './world.js'
import {CORNER, FINISH, HAND_OVER, LAST, LOW_SUN, OUT, PIXEL, material} from './light.js'
import {TILE, TONE} from './turf.js'

const RINGS = 5, INNER = 3, N = 48, FINE = .002, DEEP = -4 // rings of ground, the squares from the middle of a ring to its edge, and how heights are written: see src/place.js
/** `inner` is for the squares that lie wholly on this side of the hand-over. They never leave a dot out, and a chip that knows so can put off painting them until it knows what stands in front. */
function groundMaterial(tex, inner = false) {
  const u = {rings: {value: Array.from({length: RINGS}, () => new THREE.Vector4())}, sand: {value: tex.track}, sand_n: {value: tex.sand_n}, floor_: {value: tex.floor}, litter_n: {value: tex.litter_n}, above: {value: tex.above}}
  return material({
    uniforms: u,
    // The corners of the ground lie in rings round you, each twice as coarse as the one inside it, and take their height from the map. iG says
    // which square of which ring this is. Toward its outer edge a ring settles onto the coarser one, so nothing jumps as you move.
    lit: true, vertex: `uniform vec4 rings[${RINGS}];in vec3 iG;out vec3 vP,vN;${CORNER}
      float landOf(ivec2 c){vec4 t=texelFetch(tLand,c&(CELLS-1),0);return (t.r*65280.+t.g*255.)*${FINE}+${DEEP.toFixed(1)};}
      float landAt(vec2 p){vec2 q=p-.5,f=fract(q);ivec2 c=ivec2(floor(q));return mix(mix(landOf(c),landOf(c+ivec2(1,0)),f.x),mix(landOf(c+ivec2(0,1)),landOf(c+1),f.x),f.y);}
      void main(){vec4 r=rings[int(iG.z)];float w=r.z;vec2 g=position.xz+iG.xy,p=r.xy+g*w,odd=mod(g,2.);vP=vec3(p.x,landAt(p),p.y);
        vec2 a=abs(p-cameraPosition.xz)/w;float ease=smoothstep(${(N * .78).toFixed(1)},${(N * .94).toFixed(1)},max(a.x,a.y));
        if(ease>0.&&odd.x+odd.y>0.){vec2 e=vec2(odd.x,-odd.y)*w;if(odd.x*odd.y<.5)e=odd*w;vP.y=mix(vP.y,(landAt(p-e)+landAt(p+e))*.5,ease);}
        float e=max(.7,w);vN=normalize(vec3(landAt(p-vec2(e,0.))-landAt(p+vec2(e,0.)),2.*e,landAt(p-vec2(0.,e))-landAt(p+vec2(0.,e))));vP.y-=uv.y;
        // Long grass too far off for its blades still stands as high as it is.
        vP.y+=texture(tCover,mapUV(vP)).a*uv.x*.42*smoothstep(24.,60.,distance(vP.xz,cameraPosition.xz));corner(vP);gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}`,
    fragment: /* glsl */`in vec3 vP,vN;${PIXEL}${HAND_OVER}${LOW_SUN}uniform sampler2D sand,sand_n,floor_,litter_n,above;${TONE}
    vec3 sq(vec3 c){return c*c;}
    void main(){${inner ? '' : 'if(handOver(vP)>.5)discard;'}
      // Everything is laid from above, and would smear down the upright face of the dirt mound, so there it slides along with height.
      vec2 p=vP.xz,hill=clamp((vec2(92.,48.)-abs(p-vec2(-1385.,376.)))/8.,0.,1.);p.y-=.9*hill.x*hill.y*max(vP.y-1.,0.);float l=length(vP-cameraPosition),near=smoothstep(26.,5.,l);
      vec4 cov=texture(tCover,mapUV(vP)),place=texture(tPlace,mapUV(vP));float d=place.r*12.75,crown=place.g*25.5;
      vec4 N=texture(tNoise,p*.10625),M=texture(tNoise,p*.0287+.37);float n=N.r,n2=texture(tNoise,p*.394).g,big=M.a;
      // Grass and stones from above, laid twice: once at their own size, and once turned and three times as large, for tussocks that still show where blades no longer do.
      vec4 T=texture(above,p*${(1 / TILE).toFixed(4)}),T2=texture(above,mat2(.82,.57,-.57,.82)*p*.243+.37);float sheen=T.r*T.r*2.*mix(1.,T2.r*T2.r*2.,.42),high=mix(T.b,T2.b,.35)-.47,stone=T.a;
      // What people have laid or planted: mown grass, reeds, and paving with a kerb.
      vec4 K=texture(tKind,mapUV(vP));float lawn=K.r,bed=(K.g*255.-128.)/8.,pv=K.b*7.96875-4.,laid=smoothstep(.04,-.04,pv+(n2-.5)*.09+high*.10*near);
      // The edge of the path. Blades that lie high reach in over it, stones lie in the hollows between them, so there is no one line where it ends.
      float edge=d+(n-.5)*.50+(n2-.5)*.24,path=smoothstep(-.10,.42,(1.36-edge)/.5+(stone-.45)*.35*near-high*.75);if(vP.x<deck.x-.35&&vP.x>deck.y+.35&&abs(vP.z-deck.z)<2.2)path=0.;path*=(1.-laid)*(1.-lawn);
      float worn=smoothstep(.58,.12,abs(d-.50-.16*(M.g-.5))+(n-.5)*.34)*mix(1.,.55+.6*big,turf);
      // Two wheel-wide lines are worn paler by feet and bikes. Litter collects between and beside them.
      vec3 chips=vec3(0.),a=vec3(0.);float mud=0.,grown=max(cov.r*(1.-(1.-turf)*.55*smoothstep(.44,.66,M.g*.45+N.g*.55)),lawn);grown=smoothstep(.34,.66,grown+high*.8+(n2-.5)*.25);
      // Round the car park bark and dead leaves lie thick right up to the seal, and between them the pale sand shows.
      // What lies in the four squares of a metre round this spot is asked once, for this and for the seam between two kinds of paving.
      bool litter=K.a>.1025&&pv>-2.;vec4 four=vec4(0.);if(litter||laid>0.&&d<4.)for(int k=0;k<4;k++)four[k]=texelFetch(tKind,cellOf(p+vec2(k&1,k>>1)-.5),0).a*255.;
      float strewn=0.;if(litter){vec2 f=fract(p-.5);for(int k=0;k<4;k++){vec2 o=vec2(k&1,k>>1),w=mix(1.-f,f,o);strewn+=w.x*w.y*step(abs(four[k]-254.),.5);}}
      // Only what shows is worked out: no earth under a road or the red path, no sand and litter under a lawn, no grass on a path. Bark mulch is paving too, but made of the same litter.
      float cl=texelFetch(tKind,cellOf(p),0).a*255.;vec2 gx=dFdx(p),gy=dFdy(p);bool mulch=laid>0.&&cl>223.&&cl<253.,open=laid<1.||mulch,soil=mulch||open&&(grown<1.||path>0.||strewn+(n2-.5)*.3>.05);
      vec3 s0=soil||laid>0.||bare>0.?sq(textureGrad(sand,p*.41,gx*.41,gy*.41).rgb):vec3(0.);
      if(open){vec3 s=vec3(0.),lit=vec3(0.),under=vec3(0.),g=vec3(0.);float fall=0.,dryness=path<1.?dryAt(p,min(d,pv+1.3),lawn,gx,gy):0.;
      if(soil){
      s=mix(s0,dot(s0,vec3(.35,.45,.2))*vec3(1.66,1.42,1.00),turf*.92)*mix(mix(vec3(.90,.80,.70),vec3(1.02,.98,.90),turf),vec3(1.18,1.13,1.02),worn)*mix(.82+.36*big,.93+.14*big,turf);
      // Loose grit, and here and there a bigger stone.
      s*=(1.+(stone-.42)*mix(.75,.35,worn)*near)*(1.+(T2.a-.42)*.30*near)*(.90+.20*n2);
      // The painted litter is laid twice, turned, so its repeat does not show.
      mat2 R=mat2(.79,.61,-.61,.79)*(.71/2.6);lit=sq(mix(textureGrad(floor_,p/2.6,gx/2.6,gy/2.6).rgb,textureGrad(floor_,R*p+.31,R*gx,R*gy).rgb,smoothstep(.40,.60,M.r)));lit=mix(lit,lit*vec3(1.08,.96,.86),big)*(.67+.73*n);lit=mix(dot(lit,vec3(.33))*vec3(1.16,1.,.80),lit,.55);
      // Bark mulch: chips and strips lying every way, dark in the hollows between them, with dust and fine stuff where it has rotted down.
      chips=lit*vec3(.98,.80,.63)*mix(1.,.50+1.05*stone,.55*near)*(.72+.60*n2)*mix(1.18,.82,smoothstep(.35,.65,M.g));lit*=mix(1.,T2.r*T2.r*2.,.30);
      // The shoulder: trodden earth and flattened grass, with stones kicked out of the path. Litter lies only where there are trees to drop it.
      float shed=mix(1.,smoothstep(2.,7.5,crown)*smoothstep(1.2,2.4,d+(n2-.5)*1.2),turf);
      under=mix(mix(lit,chips,.35),vec3(.40,.365,.30)*(.62+.34*n2+.22*big)*mix(1.,.75+.55*stone,near),smoothstep(.535,.66,M.r*.42+N.r*.30+n2*.28-(stone-.45)*.30*near-high*.25*near+.03));
      vec3 earth=mix(dot(s0,vec3(.35,.45,.2))*vec3(1.02,.80,.55)*(.70+.5*n2),turfTone(.92,T.g,.35)*sheen*.95,smoothstep(.30,.62,T.b*.6+n*.4+.06));earth=mix(earth,vec3(.46,.42,.35)*(.5+stone),step(.80,stone)*step(.45,T2.a)*near*smoothstep(2.4,1.3,d));
      // Beside the sandy path the bare part of the shoulder is the same pale stone, trodden out over the grass.
      earth=mix(earth,s*vec3(.80,.76,.68),.75*turf*smoothstep(2.6,1.2,d));
      float drop=smoothstep(.30,.62,shed*(.45+.75*n2)+(T2.b-.47)*.5);lit=mix(earth,lit,mix(1.,drop,turf));fall=smoothstep(.62,.80,N.b*.55+M.g*.55)*.55*shed;}
      // Blade against blade shows at your feet. Farther off the eye takes a lawn as one even nap.
      if(path<1.&&grown>0.){float even=max(.55*smoothstep(5.,30.,l),.18*lawn);g=turfTone(dryness,mix(T.g,.5,even),mix(.5,n2,.7*(1.-even)))*mix(sheen,1.,even);}
      a=mix(mix(lit,g,grown),mix(s,lit,fall*(1.-worn*.75)),path);
      a=mix(a,under,smoothstep(.05,.55,strewn+(n2-.5)*.3));
      mud=cov.g*(1.-path);a=mix(a,mix(vec3(.050,.046,.037)*(.6+.8*n2)*(.75+.5*T2.b),turfTone(.75,T.g,n2)*.42,smoothstep(.42,.66,T.b*.5+n*.3+N.g*.3)*.8),mud*.9);
      a*=1.-.55*cov.b*(1.-path*.6);
      // Open, sandy land dries off in patches as summer comes, and where it is steep the sand slides through.
      if(bare>0.){float up=smoothstep(1.,3.,vP.y)*bare*(1.-lawn),steep=smoothstep(.90,.74,normalize(vN).y+(n-.5)*.12),t=M.r*.55+n*.3+N.g*.15-high*.30;vec3 grit=vec3(dot(s0,vec3(.33)))*vec3(1.30,1.08,.76)*1.15*(1.+(stone-.42)*.35*near);
        a=mix(a,turfTone(1.,T.g,n2)*sheen*1.1,up*(1.-path)*(1.-cov.b*.6)*smoothstep(.30,.62,big*.5+N.r*.25+M.g*.25-high*.3)*.9);
        a=mix(a,grit*mix(.72,1.,n2),up*max(path,smoothstep(.50,.62,t+steep*.10)*(.35+.60*steep)));}
      a=mix(a,vec3(.050,.045,.028)*(.6+.8*n2),smoothstep(-.8,.5,bed));
      // Long grass seen from above, or from too far off for its blades.
      if(cov.a>.02){vec3 q=turfTone(dryness*.9,T2.g,mix(M.g,N.g,.4))*mix(1.,T2.r*T2.r*2.,.7)*(.62+.5*n2);a=mix(a,mix(q*.62,q*1.05,smoothstep(12.,45.,l)),smoothstep(.1,.7,cov.a)*(1.-path));}}
      float seal=0.,brown=0.,soft=0.;if(laid>0.){float seam=0.;if(abs(cl-254.)<.5)cl=26.;
        // Two kinds of paving side by side are only known by the metre, so where the red path lies against John Sanders Drive or a street of red-brown bitumen the seam is drawn by how far the middle of the path is.
        if(d<4.){float red=0.,road=0.;for(int k=0;k<4;k++){float o=four[k];if(abs(o-64.)<1.)red=1.;else if(abs(o-4.)<1.||abs(o-72.)<1.){road=1.;cl=o;}}if(abs(cl-72.)<1.&&d<2.05)red=1.;if(red>.5){seam=road;if(d<1.72||road<.5)cl=64.;}}
        float drive=step(abs(cl-4.),.5),c=floor(cl/64.+.5),old=fract(cl/32.),grain=mix(1.,.45+1.25*stone,near*.8+.1);vec3 q;
        // Sun and tyres take the black off asphalt, and the lake path is laid with red stone that has gone a dull brown. Sand and leaves gather along the sides.
        float line=abs(M.g-.5+(n2-.5)*.035+(T2.b-.47)*.05+(T.b-.47)*.012),crack=smoothstep(.0075,.0015,line)*smoothstep(.62,.80,M.r+n*.25)*near,side_=smoothstep(-.42,.0,pv+(n-.5)*.34+(n2-.5)*.2)*(.55+.45*stone);vec3 dust=dot(s0,vec3(.35,.45,.2))*vec3(1.10,.94,.70);
        if(c<.5){grain=mix(1.,grain,.70);float bleached=max(clamp(1.-abs(K.a*255.-26.)*.5,0.,1.),step(.001,strewn));q=mix(mix(vec3(.128,.118,.101),vec3(.190,.188,.160),clamp(old*2.,0.,1.)),vec3(.340,.318,.272),bleached)*(.80+.40*big)*mix(grain,1.,.35*bleached);q=mix(q,vec3(.034),crack*.7);q=mix(q,dust*.75,side_*.40);}
        else if(c<1.5){grain=mix(1.,grain,.62);q=mix(vec3(.186,.106,.076),vec3(.262,.166,.124),clamp((big*.6+M.r*.55)*1.5-.35+(n-.5)*.4,0.,1.))*grain;q=mix(q,vec3(.050,.034,.028),crack*.75);q=mix(q,dust*vec3(.80,.66,.55),side_*.55);brown=step(.1,old);q=mix(q,mix(vec3(.112,.080,.068),vec3(.215,.158,.134),step(.4,old))*(.80+.34*big)*grain,brown);} // some streets are laid with red-brown bitumen, and one car park, which has faded
        else if(c<2.5)q=vec3(.40,.385,.35)*(.72+.2*n2+.3*big)*mix(1.,grain,.3);
        else if(c<3.5){q=vec3(.70,.64,.54)*(.84+.16*n2+.16*big)*mix(1.,(.30+1.96*dot(s0,vec3(.333)))*(.86+.30*T2.b),near*.8+.2);soft=.8;}
        else{q=chips;soft=1.;}
        // Both have a concrete kerb against the path. John Sanders Drive has a white line along it too, and dashes between the lanes.
        float kerb=max(seam*smoothstep(1.70,1.73,d)*smoothstep(2.03,2.0,d),0.);if(drive>.5){q=mix(q,vec3(.60,.60,.57)*(.7+.4*n2),.85*smoothstep(.03,.0,min(abs(d-2.5),abs(d-5.75)+step(.28,fract((p.x*.6+p.y*.8)/12.)))-.05)*step(d,12.)*smoothstep(.2,.5,n+n2*.6+.1));}q=mix(q,vec3(.345,.33,.29)*(.72+.4*n2),kerb);if(kerb>.5)seal=.16;
        // A pale kerb along the edge of anything sealed.
        if(c<.5||brown>.5){float k=smoothstep(-.17,-.14,pv)*step(pv,.06)*step(old,mix(.13,.4,brown));q=mix(q,vec3(.36,.35,.32)*(.75+.4*n2),k);seal=.16;}
        a=mix(a,q,laid);mud*=1.-laid;}
      vec3 m=vec3(0.,0.,1.);if(l<40.)m=mix(m,mix(path<1.?textureGrad(litter_n,p*.62,gx*.62,gy*.62).xyz:vec3(0.),path>0.?textureGrad(sand_n,p*.41,gx*.41,gy*.41).xyz:vec3(0.),path)*2.-1.,smoothstep(40.,27.,l));
      // Where the single blades end a lawn still has its nap: tufts and trodden places from half a metre to some metres across, that lie this way and that.
      float field=lawn*(1.-path)*(1.-laid)*smoothstep(2.,14.,l)*(1.-smoothstep(95.,170.,l)),nap=.58*(2.*N.g-1.)+.42*(2.*M.r-1.);a*=(1.+field*.15*nap)*(1.+clamp(.28*high,-.075,.075)*lawn*(1.-path)*(1.-laid)*smoothstep(38.,18.,l))*mix(vec3(1.),mix(vec3(1.10,1.02,.90),vec3(.92,1.02,1.02),smoothstep(-.35,.35,nap)),field*.8);
      vec3 nn=normalize(normalize(vN)+vec3(m.x,0.,m.y)*mix(mix(mix(.95,.45,grown),.16,lawn),.5,path)*(.25+.75*near)+vec3(n2-.5,0.,n-.5)*.07*path*near+vec3(N.g-.5,0.,M.r-.5)*.09*field);if(laid>0.)nn=normalize(mix(nn,normalize(vN)+vec3(n2-.5,0.,n-.5)*.10*near,laid*mix(.85,.25,soft)));
      float pool=wetness>0.?smoothstep(.42,.56,place.a*(.55+.9*wetness)+(n-.5)*.5-(1.-wetness)*.25)*(1.-laid)*(1.-path):0.;a*=1.-.45*smoothstep(0.,.5,pool);
      vec2 low=lowSun();float lit_=sunlightG(vP,vBase,smoothstep(40.,30.,l),l);vec3 col=shadeFast(a,nn,vP,(1.-.35*cov.b)*low.x,lit_*low.y,mix(max(.02,seal*laid),.35,mud));
      col+=a*throughGrass(normalize(cameraPosition-vP),lit_)*(1.-vHaze.a)*max(grown,smoothstep(.1,.7,cov.a))*(1.-path)*(1.-laid);
      // Grass stands up. A sun that only grazes the ground still meets every blade square on, so sunlit lawn glows while the sun is low, most when you look down the light,
      // and every tuft throws a shadow some metres long: streaks that run away from the sun.
      {float gr=max(grown,smoothstep(.1,.7,cov.a))*(1.-path)*(1.-laid),lowK=smoothstep(.21,.06,sun.y);if(gr>.01&&lowK>0.&&sunCol.r>0.&&lit_>.003){vec3 e=normalize(cameraPosition-vP);vec2 sd=normalize(sun.xz);
        float rk=texture(tNoise,vec2(dot(p,sd)*.012,dot(p,vec2(-sd.y,sd.x))*.19)).r,rake=mix(1.,smoothstep(.28,.60,rk)*1.3,.6*smoothstep(3.,12.,l));
        col+=a*mix(vec3(dot(sunCol,vec3(.3,.55,.15))),sunCol,.7)*lit_*.058*(.35+.65*max(dot(normalize(e.xz),sd),0.))*rake*lowK*gr*(1.-vHaze.a);}}
      // Looked at along the ground, grass shows the tops of its blades, wet with dew, and they hold the sky that stands low behind them.
      float dew=max(grown,smoothstep(.1,.7,cov.a))*(1.-path)*(1.-laid)*smoothstep(8.,30.,l);if(dew>.01){vec3 e=normalize(vP-cameraPosition);float k=1.-max(-e.y,0.);col+=a*(horizon+glow*warm()*pow(max(dot(normalize(e.xz),normalize(sun.xz))*.5+.5,0.),4.))*k*k*k*(.45+.25*nap*field)*dew*vSky*(1.-vHaze.a);}
      // Water under trees mirrors the crowns, and the sky where there are holes in them: the gaps are found where the look up passes 8 m.
      if(pool>.01){vec3 v=normalize(cameraPosition-vP),w=normalize(vec3((n2-.5)*.012,1.,(n-.5)*.012)),r=reflect(-v,w);r.y=abs(r.y);vec2 o=p+r.xz/max(r.y,.1)*8.;float f=.03+.97*pow(clamp(1.-dot(w,v),0.,1.),4.);col=mix(col,mix(col*.55,mix(horizon*vec3(.036,.038,.024)*(.6+.9*M.g),skyBase(r),smoothstep(-.10,.14,texture(tNoise,o*.031).b*.65+texture(tNoise,o*.12).g*.35-mix(.80,.30,vSky)-.25*smoothstep(.3,.1,r.y))),f),pool);}
      ${FINISH}}`
  })
}
/** The bare ground, always round you, in two strokes: the same small square of it many times over, and the seams between one ring and the next. Give it to
 *  the scene once, call `follow` every frame, and `lists` when the view has turned: it leaves out the squares that are out of sight. */
export function groundRings(tex, scene, mirror) {
  const mat = groundMaterial(tex), solid = groundMaterial(tex, true), U = mat.uniforms.rings.value, C = 8, H = N / 2; solid.uniforms.rings = mat.uniforms.rings
  const shape = (cells, most, rise = 1, down = 0, look = mat) => {
    const p = [], uv = [], idx = [], at = new Map(), corner = (x, z) => { const k = x * 512 + z; if (!at.has(k)) { at.set(k, p.length / 3); p.push(x, 0, z); uv.push(rise, down) } return at.get(k) }
    for (const [x, z] of cells) { const a = corner(x, z), b = corner(x, z + 1), c = corner(x + 1, z), d = corner(x + 1, z + 1); idx.push(a, b, c, c, b, d) }
    const g = new THREE.InstancedBufferGeometry(), where = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3); where.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('iG', where); g.setIndex(idx); g.instanceCount = 0
    const m = new THREE.Mesh(g, look); m.name = 'ground'; m.matrixAutoUpdate = m.frustumCulled = false; m.renderOrder = LAST; scene.add(m); return {m, g, where, put(...q) { where.array.set(q, g.instanceCount++ * 3) }}
  }
  const box = (x0, z0, x1, z1) => { const out = []; for (let z = z0; z < z1; z++) for (let x = x0; x < x1; x++) out.push([x, z]); return out }
  // Where a ring begins it has one row more than the finer one inside it may leave open: that one stands up to a square off its middle.
  const all = [], squares = shape(box(0, 0, C, C), RINGS * (2 * N / C) ** 2), inside = shape(box(0, 0, C, C), RINGS * (2 * N / C) ** 2, 1, 0, solid), seams = shape([...box(-H, -H, H, 1 - H), ...box(-H, 1 - H, 1 - H, H)], RINGS); for (let r = 1; r < RINGS; r++) seams.put(0, 0, r)
  for (let r = 0; r < RINGS; r++) { const from = all.length; for (let j = -N; j < N; j += C) for (let i = -N; i < N; i += C) if (!r || i < -H || i >= H || j < -H || j >= H) all.push([i, j, r]); const mid = q => Math.hypot(q[0] + C / 2, q[1] + C / 2); all.push(...all.splice(from).sort((a, b) => mid(a) - mid(b))) }
  const still = shape(box(-30, -30, 30, 30), 1, .7, .16); still.put(0, 0, RINGS - 1); still.m.layers.set(mirror) // the lake mirrors a plain copy
  return {material: mat, follow(x, z) { for (let r = 0; r < RINGS; r++) { const w = .5 * 2 ** r, two = w * 2; U[r].set(Math.floor(x / two) * two, Math.floor(z / two) * two, w, 0) } },
    /** `planes` are the left, the right and the near side of the view. */
    lists(planes) {
      squares.g.instanceCount = inside.g.instanceCount = 0; for (const q of all) { const w = .5 * 2 ** q[2], x = U[q[2]].x + (q[0] + C / 2) * w, z = U[q[2]].y + (q[1] + C / 2) * w, r = -Math.hypot(C * w * .71 + 2 * w, 2.5), y = lay(x, z); let out = false; for (const p of planes) if (p.normal.x * x + p.normal.y * y + p.normal.z * z + p.constant < r) { out = true; break } if (!out) (q[2] < INNER ? inside : squares).put(q[0], q[1], q[2]) }
      for (const s of [inside, squares]) { s.where.clearUpdateRanges(); s.where.addUpdateRange(0, s.g.instanceCount * 3); s.where.needsUpdate = true }
    }}
}

// ---------------------------------------------------------------- water
export function water(scene) {
  // Small squares under your feet and larger ones farther out. As two triangles of six kilometres each the lake was a hand too high or too low, depending on the way
  // you looked, because a graphics chip rounds the corners it cuts off: the water jumped over the shore and back.
  const half = [3, 9, 24, 64, 170, 450, 1200, 3200], line = [...half.map(v => -v).reverse(), ...half], n = line.length, g = new THREE.PlaneGeometry(1, 1, n - 1, n - 1), at = g.attributes.position
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) at.setXYZ(j * n + i, line[i], 0, line[j])
  const u = {mirror: {value: null}, mirrorOn: {value: 0}, screen: {value: new THREE.Vector2(1, 1)}}
  const m = new THREE.Mesh(g, material({
    uniforms: u, transparent: true, depthWrite: true, vertex: 'out vec3 vP;void main(){vP=position+vec3(cameraPosition.x,0.,cameraPosition.z);gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}',
    fragment: /* glsl */`in vec3 vP;uniform sampler2D mirror;uniform float mirrorOn;uniform vec2 screen;
    vec2 wave(vec2 p,float t){float e=.0136;vec2 q=p*.125+vec2(t,t*.6)*.125;float a=texture(tNoise,q).a;return vec2(a-texture(tNoise,q+vec2(e,0.)).a,a-texture(tNoise,q+vec2(0.,e)).a)*9.;}
    // One dot of the mirror is some five wide on the screen. Read as it is, a patch of sky between dark trees has steps like a staircase, so it is drawn with round corners,
    // and bright and dark are mixed as the eye does it.
    vec3 soft(vec2 q){vec3 c=texture(mirror,q).rgb;return c/(1.+max(c.r,max(c.g,c.b)));}
    vec3 mirrored(vec2 q){vec2 s=vec2(textureSize(mirror,0)),t=q*s-.5,i=floor(t),f=t-i,g=1.-f,w0=g*g*g/6.,w3=f*f*f/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,a=w0+w1,b=1.-a,h=(i-.5+w1/a)/s,k=(i+1.5+w3/b)/s;
      vec3 c=a.y*(a.x*soft(h)+b.x*soft(vec2(k.x,h.y)))+b.y*(a.x*soft(vec2(h.x,k.y))+b.x*soft(k));return c/max(1.-max(c.r,max(c.g,c.b)),.02);}
    void main(){
      vec3 v=normalize(cameraPosition-vP);float l=length(cameraPosition-vP),b=beyond(vP),w=mix(texture(tPlace,mapUV(vP)).b*25.5-12.75,-9.,b),open=smoothstep(-1.5,-9.,w);
      // How much sky this place sees. On the water that comes down to two looks at most, so it is asked once here and not three times through skyVis.
      float sv=b<1.?texture(tLand,mapUV(vP)).b:1.;if(b>0.)sv=mix(sv,mix(.34,1.,farMap(vP.xz).g),b);
      vec2 r=(wave(vP.xz*.9,time*.12)*.55+wave(vP.xz*vec2(3.6,2.9),-time*.21)*.45)*mix(.05,.13,open)*mix(1.,.45,smoothstep(20.,150.,l));
      vec3 n=normalize(vec3(r.x,1.,r.y));float f=.02+.98*pow(clamp(1.-dot(n,v),0.,1.),5.);
      vec3 rd=reflect(-v,n);rd.y=abs(rd.y);vec3 sky=vec3(0.);if(mirrorOn<1.)sky=skyBase(rd)*mix(1.,sv,.85*(1.-open));
      // Close by a ripple is many dots wide, and may not throw the mirror farther than half its own width on the screen, or the picture in it is torn into teeth.
      if(mirrorOn>0.){float fw=length(fwidth(vP.xz)),calm=mix(min(1.,.0039/max(fw,1e-4)),1.,smoothstep(15.,40.,l));vec2 q=gl_FragCoord.xy/screen+r*vec2(.10,.34)*calm;sky=mix(sky,mirrored(clamp(q,.002,.998)),mirrorOn);}
      float depth=smoothstep(.9,-1.6,w);vec3 body=mix(vec3(.040,.038,.027),vec3(.013,.014,.010),depth)*(.25+sv*1.6);
      vec3 col=mix(body,sky,clamp(f*1.05,0.,1.));
      float glint=pow(max(dot(n,normalize(v+sun)),0.),420.)*.8;if(glint>.0004&&sunCol.r>0.)col+=sunCol*sunlight(vP,vec3(0,1,0))*glint;
      ${OUT}outColor.a=mix(.86,1.,depth);}`
  }))
  m.position.y = 0; m.frustumCulled = false; scene.add(m); return {mesh: m, uniforms: u}
}
