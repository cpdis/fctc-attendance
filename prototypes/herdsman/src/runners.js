// The rest of Wednesday's bunch. Real body shapes, moving on a captured stride.
import * as THREE from 'three'
import {clamp, floor, lap, lapNear, lerp, noise, offDeck, smooth, trail} from './world.js'
import {OUT, RUNNERS, U, material, sunAt} from './light.js'
import {Face, NB, SHEET, voice, Rig, at as bone, geometry, marks, paint} from './people.js'
import {Branches} from './branches.js'
import {Hop, space} from './hop.js'
import {Helmet} from './helmet.js'
import {Ears, ears} from './ears.js'
import {above} from './lap.js'
import {Act, EDGE, PLACES} from './upside.js'
import {Cast} from './cast.js'

// Each has their own way of running (see STYLE in people.js), and `pace` is how quick their steps are.
// Colours laid over the cloth and hair pictures: skin, top, trim, shorts, shoes, hair, socks.
export const LOOK = o => [o.skin ?? [.90, .82, .76], o.top, o.trim, o.shorts, o.shoes, o.hair, o.socks].flat()
const BLACK = [.050, .052, .058], PINK = [.62, .10, .18]
export const LOOKS = [
  {body: 'one', head: 'crop', style: {lean: 9, tilt: 8, chest: 16, arms: 1.2, elbow: 4}, pace: 1.02, top: BLACK, trim: PINK, shorts: [.040, .044, .056], shoes: [1.1, 1.1, 1.1], hair: [.16, .10, .065], socks: [.75, .75, .75]},
  {body: 'two', head: 'pony', style: {lean: 6, chest: 12, hips: 8, dip: 5, elbow: 9, cross: 24, tuck: 5}, pace: 1.05, top: [.34, .62, .62], trim: BLACK, shorts: [.035, .038, .05], shoes: [1.15, 1.1, .55], hair: [.27, .165, .085], socks: [.12, .12, .13]},
  {body: 'three', head: 'grey', style: {lean: 5, tilt: 5, chest: 11, arms: .98, elbow: -6, track: .05, tuck: 4}, pace: .97, top: [.78, .77, .74], trim: BLACK, shorts: [.055, .07, .11], shoes: [.5, .8, 1.2], hair: [.09, .065, .05], socks: [.8, .8, .8], skin: [.80, .70, .62]}
]
// Twelve ran that morning, so with you there are eleven others. The rest share the bodies above, in other colours and with their own habits.
const SHIRT = {black: {top: BLACK, trim: PINK}, pink: {top: [.62, .10, .18], trim: BLACK}, pale: {top: [.70, .69, .66], trim: PINK}, grey: {top: [.30, .34, .40], trim: BLACK}}
const PACK = [
  // look, then metres ahead of you (or behind), and to the right of the middle
  [LOOKS[0], 15, -.55], [LOOKS[1], 15.7, .50], [LOOKS[2], 19.5, -.10],
  [{...LOOKS[1], ...SHIRT.black, head: 'bun', style: {lean: 7, chest: 15, hips: 6, elbow: 2, cross: 20}, pace: 1.01, shorts: [.10, .12, .17], hair: [.085, .06, .045], skin: [.72, .60, .50], socks: [.8, .8, .8]}, 23.5, .55],
  [{...LOOKS[0], ...SHIRT.pale, head: 'mop', style: {lean: 5, tilt: 6, chest: 12, arms: 1.05, elbow: -4}, pace: .98, hair: [.33, .23, .125], shoes: [1.2, .5, .3]}, 24.3, -.50],
  [{...LOOKS[2], ...SHIRT.pink, head: 'dark', style: {lean: 8, chest: 17, arms: 1.15, tuck: 9}, pace: 1.03, hair: [.20, .14, .09], skin: [.90, .80, .73]}, 28, .10],
  [{...LOOKS[2], ...SHIRT.grey, head: 'cap', style: {lean: 4, tilt: 4, chest: 10, arms: .92, track: .06}, pace: .95, hair: [.30, .29, .28]}, 33, -.55],
  [{...LOOKS[1], ...SHIRT.pink, head: 'pixie', style: {lean: 6, chest: 13, hips: 9, dip: 6, elbow: 6}, pace: 1.04, hair: [.40, .28, .15], shorts: BLACK}, 33.8, .50],
  [{...LOOKS[0], ...SHIRT.grey, head: 'crop', style: {lean: 7, chest: 13, elbow: 8, cross: 22}, pace: 1, hair: [.07, .05, .04], skin: [.62, .48, .38]}, -4.2, -.78],
  [{...LOOKS[1], ...SHIRT.pale, head: 'low', style: {lean: 5, chest: 11, hips: 7, elbow: 3}, pace: 1.02, hair: [.16, .10, .07]}, -6.4, .72]
]
// The one who talks to you runs a few strides ahead, to the side, and turns round to wait when you stop.
/** How fast the legs go when the world goes by at `v` metres a second. Up to an easy run they go as fast as the ground, so the feet stand still on
 *  it. Where the way is quiet the world goes by faster than anybody runs. Then the legs keep on at an easy pace, with a longer stride. */
const EASY = 2.78, legsAt = v => v <= 3 ? v : lerp(3, EASY * (1.06 + .22 * (1 - Math.exp((3 - v) / 6))), smooth(3, 5, v))
/** Whole strides a second for a run at `v`, two steps each: about 168 steps a minute at an easy pace. */
const turnover = v => 1.40 + (v - 3) * .06
/** Where the trail is after `s` metres and which way it goes, without leaving anything behind to clean up. The lap is a ring: its end is its start. */
const HERE = {x: 0, z: 0, h: 0}, SEAM = 24, round = s => { const n = trail.length; return s >= 0 && s < n ? s : (s % n + n) % n }
function onWay(s) {
  const P = lap.path, n = P.length - 1, at = (s, k) => { const t = round(s), i = Math.min(t | 0, n - 1), a = P[i][k], b = P[i + 1][k]; return a + (b - a) * (t - i) }
  const last = Math.max(0, 1 - (n - round(s)) / SEAM); HERE.x = at(s, 0) + (P[0][0] - P[n][0]) * last; HERE.z = at(s, 1) + (P[0][1] - P[n][1]) * last // the two ends lie most of a metre apart
  HERE.h = Math.atan2(at(s + 2.5, 0) - at(s - 2.5, 0), at(s - 2.5, 1) - at(s + 2.5, 1)); return HERE
}
const BESIDE = 5.2 // metres ahead of you: close enough to talk
export const MATE = {body: 'lead', head: 'beard', style: {}, pace: 1, top: BLACK, trim: PINK, shorts: [.030, .033, .042], shoes: [1.2, .95, .85], hair: [.20, .13, .085], socks: [.10, .10, .11]}

/** What only some wear: a short beard, grey in the hair and a strap round the left wrist. Where they go is measured from the resting body. */
const NONE = new THREE.Vector2(), extras = look => { const m = marks(look.body); return {beard: new THREE.Vector4(...look.beard ?? [0, 0, 0], look.beard ? 1 : 0), strap: new THREE.Vector4(...look.watch ?? [0, 0, 0], look.watch ? 1 : 0), grey: look.grey ?? 0, plain: look.plain ? 1 : 0, club: look.club ? m.arm : NONE, headAt: m.head, wrist: m.wrist, along: m.along, iris: new THREE.Vector3(...look.eyes ?? EYES[look.head] ?? EYES.crop), ...paint(look.head)} }
const EYES = {beard: [.105, .070, .035], crop: [.12, .19, .24], mop: [.16, .17, .11], dark: [.060, .032, .016], cap: [.10, .16, .19], grey: [.13, .15, .15], bob: [.13, .17, .13], pony: [.11, .18, .25], bun: [.055, .030, .016], low: [.12, .10, .045], pixie: [.10, .16, .14]}
/** Puts another look on a figure, on another body where the look asks for one. */
export function recast(who, look) {
  const {mesh} = who; if (who.body !== look.body || who.head !== look.head) { who.body = look.body; who.head = look.head; who.rig = new Rig(look.body, look.style, look.head); mesh.material.uniforms.bones.value = who.rig.mats }
  wear(mesh, look)
}
/** Puts another look on a figure of the same body. */
export function wear(mesh, look) { const u = mesh.material.uniforms; u.tint.value = LOOK(look); for (const [k, v] of Object.entries(extras(look))) u[k].value = v; mesh.geometry = geometry(look.body, look.head); mesh.shaven = !look.beard; hang(mesh) }
/** Tells the cloth where the shirt and the shorts of this body end: down there they hang free. */
const hang = mesh => { const [a, b] = mesh.geometry.userData.hem, v = mesh.material.uniforms.loose.value; v.x = a; v.y = b }
const FEWER = .0045 // once a pixel is as wide as this, in metres, nobody can tell the figure with fewer corners from the whole one
/** The figure itself. From afar it goes without its whiskers and part of its hair, which nobody could see. */
export function figure(bones, look, tex) {
  const mesh = new THREE.Mesh(geometry(look.body, look.head), runnerMaterial(bones, look, tex)), at = new THREE.Vector3(); mesh.name = 'runner'; mesh.renderOrder = RUNNERS; mesh.frustumCulled = false; mesh.shaven = !look.beard; hang(mesh)
  mesh.onBeforeRender = (r, s, camera) => {
    const g = mesh.geometry, {solid, hair, all, card, few} = g.userData, d = at.setFromMatrixPosition(mesh.material.uniforms.bones.value[bone.Head]).distanceTo(camera.position), k = clamp(1.25 - d / 34, .34, 1)
    if (d * U.pix.value > FEWER) g.setDrawRange(few.from, few.solid + Math.floor(few.locks * k * clamp(1.5 - d / 16, .5, 1)) * few.lock); else g.setDrawRange(0, k < 1 ? solid + Math.floor((hair - solid) / card * k) * card : mesh.shaven ? hair : all)
  }
  return mesh
}
const runnerMaterial = (bones, look, tex) => material({uniforms: {bones: {value: bones}, tint: {value: LOOK(look)}, sheet: {value: tex.people}, mood: {value: new THREE.Vector3()}, gaze: {value: new THREE.Vector2()}, loose: {value: new THREE.Vector4()}, ...Object.fromEntries(Object.entries(extras(look)).map(([k, value]) => [k, {value}]))}, side: THREE.DoubleSide, alphaToCoverage: true,
  // Kinds of surface: 0 skin, 1 top, 2 trim, 3 shorts, 4 shoes, 5 hair, 6 socks, 7 face, 8 eye, 9 lash, 10 brow, 11 inside of the mouth, 12 teeth, 13 whiskers.
  vertex: /* glsl */`in vec4 bone,weight,open,blink,grin,jaw,way;in vec2 tone;uniform mat4 bones[${NB}];uniform float tint[21];uniform vec4 tile[14];uniform vec3 mood,steps;uniform vec4 loose;out vec3 vP,vN,vC,vD,vR,vT;out vec4 vO;out vec2 vUv,vK;flat out int vM;
  void main(){mat4 m=bones[int(bone.x)]*weight.x+bones[int(bone.y)]*weight.y+bones[int(bone.z)]*weight.z+bones[int(bone.w)]*weight.w;
    vR=position*1e-4;vM=int(tone.x+.5);vec3 free=vec3(0.);
    // The last hand of a shirt and of shorts hangs free: it stands off the body, its edge is not quite level, and it comes after the legs and the wind of running.
    if(vM==1||vM==3){float hem=vM==1?loose.x:loose.y,w=smoothstep(hem+(vM==1?.15:.11),hem,vR.y);if(w>0.){float turn=atan(vR.x,vR.z),beat=6.2832*loose.z,side=sign(vR.x),back=smoothstep(.2,-.8,normal.z);
      float out_=.009+.002*sin(turn*3.+loose.x*90.)+loose.w*(vM==1?back*(.008+.005*sin(beat*2.+turn)):.005+.005*sin(beat*2.+side));
      free=w*(vec3(normal.x,0.,normal.z)*out_+vec3(loose.w*.006*sin(beat+.8),.002*sin(turn*3.+loose.y*70.)+loose.w*.006*sin(beat*2.+1.9),vM==3?loose.w*side*.012*sin(beat+1.2):0.));}}
    vP=(m*vec4(vR+free+blink.xyz*steps.x*mood.x+grin.xyz*steps.y*mood.y+jaw.xyz*steps.z*mood.z,1.)).xyz;vN=mat3(m)*normal;vO=vec4(mat3(m)*open.xyz,open.w);vT=mat3(m)*way.xyz;int k=vM==7?0:vM==10||vM==9||vM==13?5:min(vM,6);vC=vec3(tint[k*3],tint[k*3+1],tint[k*3+2]);
    vD=vM==4?vec3(tint[18],tint[19],tint[20]):vM==7?vec3(tint[15],tint[16],tint[17]):vec3(tint[6],tint[7],tint[8]);vK=vec2(way.w,tone.y/255.);vec4 t=tile[vM];vUv=t.xy+uv*t.zw;gl_Position=projectionMatrix*(viewMatrix*vec4(vP,1.));}`,
  fragment: /* glsl */`in vec3 vP,vN,vC,vD,vR,vT;in vec4 vO;in vec2 vUv,vK;flat in int vM;uniform sampler2D sheet;uniform vec4 beard,strap;uniform float grey,plain;uniform vec2 club,gaze;uniform vec3 headAt,wrist,along,iris,mood;uniform vec4 loose;
  // Whether this point sees the sun past its own nose, brow, hair or cap: the sky it sees is a cone.
  float past(){return smoothstep(vO.w-.20,vO.w+.26,dot(normalize(vO.xyz),sun));}
  // A low sun turns skin to brass on a screen. An eye that is used to the light sees less of that.
  vec3 sunOnSkin(){float l=dot(sunCol,vec3(.3,.55,.15));return mix(vec3(l),sunCol,.50);}
  vec3 skinLight(vec3 c,vec3 n,vec3 v,float ao,float gloss,float thin){
    vec3 o=normalize(vO.xyz),m=normalize(n+o*.45);float sv=skyShare(vP,m,ao,0.),s=sunlight(vP,n),e=past(),nl=dot(n,sun);vec3 sc=sunOnSkin();
    // Light goes in and comes out a little further on, red furthest, so the edge of a shadow is soft and warm.
    vec3 w=vec3(.34,.13,.07),d=clamp((nl+w)/((1.+w)*(1.+w)),0.,1.);vec3 near=mix(vec3(1.),vec3(1.08,.97,.93),1.-ao);
    vec3 col=c*(lightOn(m,v,sv,ao,0.,0.)*near+sc*s*mix(vec3(e),pow(vec3(e),vec3(.55,.85,1.)),.8)*d*.145+lamps(vP,n,.15));
    col+=c*vec3(1.,.22,.08)*sc*s*thin*(pow(max(dot(-v,sun),0.),2.)*.16+max(-nl,0.)*.10);
    vec3 h=normalize(v+sun);float nh=max(dot(n,h),0.),fr=.03+.97*pow(max(1.-dot(v,h),0.),5.),nv=max(dot(n,v),0.);
    col+=sc*s*e*max(nl,0.)*fr*gloss*(1.2*pow(nh,14.)+3.2*pow(nh,70.));
    col+=skyBase(reflect(-v,n))*sv*gloss*(.018+.15*pow(max(1.-nv,0.),4.)*ao);return col;}
  void main(){vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.),v=normalize(cameraPosition-vP),col;float a=1.,ao=vK.y;
    if(vM==5||vM==13){ // hair
      vec4 t=texture(sheet,vUv);bool chin=vM==13;vec2 px=fwidth(vUv)*vec2(textureSize(sheet,0));a=clamp((t.a-(chin?.26:.38)*mix(1.,.45,smoothstep(1.2,5.,max(px.x,px.y))))/max(fwidth(t.a),.08)+.5,0.,1.);if(a<.08)discard;vec3 T=normalize(vT),N=normalize(vN);float own=fract(vK.x*7.3+t.g*3.1),r=t.r;
      vec3 c=(chin?beard.rgb:vC*.74)*(.52+.96*r)*(.88+.28*vK.x);ao=max(ao,.30);c=mix(c,vec3(.20,.188,.172)*(.55+.9*r),smoothstep(.12,-.12,own-grey*(chin?.55:.30+.5*smoothstep(.02,.075,abs(vR.x))))*.85*step(.01,grey));
      float s=sunlight(vP,N),e=past(),tl=dot(T,sun),sl=sqrt(max(1.-tl*tl,0.)),sv=skyShare(vP,N,ao,.2);vec3 sc=mix(vec3(dot(sunCol,vec3(.3,.55,.15))),sunCol,.75);
      float lit=mix(max(dot(N,sun)*.75+.25,0.),sl,.30)*(.25+.75*e);col=c*(lightOn(N,v,sv,ao,0.,0.)*1.05+sc*s*lit*.145+lamps(vP,N,.4));
      vec3 h=normalize(v+sun),T1=normalize(T+N*(-.10+.22*(r-.5))),T2=normalize(T+N*(.12+.30*(r-.5)));float a1=dot(T1,h),a2=dot(T2,h);vec3 shine=vec3(.013)*pow(sqrt(max(1.-a1*a1,0.)),90.)*2.4+c*pow(sqrt(max(1.-a2*a2,0.)),22.)*.20;
      col+=sc*s*shine*(.15+.85*e)*smoothstep(-.15,.35,dot(N,sun));vec3 up=normalize(v+vec3(0.,1.,0.));float a3=dot(T1,up);col+=horizon*sv*(vec3(.012)+c*.16)*pow(sqrt(max(1.-a3*a3,0.)),26.);
      col+=c*sc*s*pow(max(dot(-v,sun),0.),5.)*.30*(.3+.7*ao);
    }else if(vM==8){ // an eye: white, iris and pupil, wet all over
      vec2 d=vUv*2.-1.-gaze;float r=length(d),q=fwidth(r)+.012,g=atan(d.y,d.x),R=.485,P=.185+.05*smoothstep(.05,-.03,sun.y);float fibre=vnoise(vec2(g*11.+20.,r*7.))*.6+vnoise(vec2(g*27.+50.,r*4.))*.4;
      vec3 c=mix(vec3(.60,.545,.51),vec3(.55,.33,.28),smoothstep(.62,1.05,r)*.55),i=iris*(.24+.58*fibre)*(1.+.9*smoothstep(P+.16,P+.02,r));i=mix(i,iris*.18,smoothstep(R-.10,R,r));c=mix(i,c,smoothstep(R-q-.015,R+q+.015,r));c=mix(vec3(.004),c,smoothstep(P-q,P+q,r));
      float s=sunlight(vP,n),e=past(),sv=skyShare(vP,n,ao,0.);vec3 sc=sunOnSkin();col=c*(lightOn(n,v,sv,ao,0.,0.)+sc*s*e*max(dot(n,sun)*.8+.2,0.)*.34+lamps(vP,n,.3))*mix(.55,1.,smoothstep(.0,.6,ao));
      vec3 k=normalize(n-vec3(0.)+(r<R?normalize(vN)*.0:vec3(0.))),h=normalize(v+sun),b=reflect(-v,k);float fr=.03+.6*pow(clamp(1.-dot(k,v),0.,1.),5.);col+=skyBase(vec3(b.x,abs(b.y)+.05,b.z))*fr*smoothstep(.05,.5,ao)*sv*1.6+sc*s*e*(pow(max(dot(k,h),0.),420.)*2.2);
      col+=(zenith*.6+horizon)*pow(max(dot(k,normalize(v+vec3(0.,.55,0.))),0.),900.)*.30*sv;
    }else if(vM==9||vM==10){ // lashes and brows
      vec4 t=texture(sheet,vUv);a=vM==9?t.a*.95:smoothstep(.04,.62,t.a)*.92;if(a<.06)discard;vec3 c=vM==9?vec3(.018,.013,.011):mix(vC*.62,vec3(.10,.085,.075),.25+.35*grey);float s=sunlight(vP,n);col=c*(lightOn(n,v,skyShare(vP,n,max(ao,.5),0.),max(ao,.5),0.,0.)+sunOnSkin()*s*past()*max(dot(n,sun)*.7+.3,0.)*.34+lamps(vP,n,.3));
    }else if(vM==0||vM==7||vM==11||vM==12){
      vec4 t=texture(sheet,vUv);vec3 c=t.rgb*t.rgb*vC*.80;float gloss=.55,thin=0.;if(vM==0)ao*=1.-.45*smoothstep(loose.y-.07,loose.y+.01,vR.y)*step(abs(vR.x),.25)*step(vR.y,loose.y+.2);
      if(vM==11){c=vec3(.16,.036,.032);gloss=1.2;ao=max(ao,.34);}else if(vM==12){c=max(t.rgb*t.rgb,vec3(.55))*vec3(.80,.74,.65);gloss=.5;ao=max(ao,.52);}
      if(vM==7){
        vec3 r=vR-headAt;float close=smoothstep(.00115,.00030,length(fwidth(vR)));
        if(close>0.){float l=dot(t.rgb,vec3(.33));vec3 px=dFdx(vP),py=dFdy(vP),rx=cross(py,n),ry=cross(n,px);float det=dot(px,rx);vec3 gr=sign(det)*(dFdx(l)*rx+dFdy(l)*ry);if(abs(det)>1e-12)n=normalize(n-gr/abs(det)*.0035*close);}
        c=mix(vD*(.50+.25*vnoise(vR.xz*900.+vR.y*300.)),c,t.a);ao=mix(max(ao,.62),ao,t.a);gloss*=mix(.3,1.,t.a);float lip=smoothstep(.20,.34,t.r-t.g)*step(abs(r.x),.034)*step(abs(r.y+.037),.022);gloss+=lip*.9+.5*smoothstep(.022,.008,abs(r.x))*step(-.02,r.y);thin=.45*smoothstep(.066,.080,abs(r.x))*smoothstep(-.035,-.015,r.y)*smoothstep(.055,.035,r.y);
        if(beard.a>0.){ // the skin under a short beard: down from the ears along the jaw, round the mouth, and under the chin
          float s=abs(r.x)/.075,up=-.018-.022*smoothstep(.40,.68,s)+.080*smoothstep(.050,.018,r.z),m=smoothstep(up+.007,up-.007,r.y)*smoothstep(-.010,.006,r.y+mix(.052,.102,smoothstep(.010,.085,r.z)))*smoothstep(-.002,.016,r.z)*smoothstep(.80,1.2,length(vec2(r.x/.026,(r.y+.0365)/.0090)));c=mix(c,mix(beard.rgb,vec3(.16,.145,.125),grey*.5),m*.62);gloss*=1.-.7*m;}
      }
      if(vM==0&&strap.a>0.){vec3 r=vR-wrist;float l=dot(r,along);vec3 o=r-along*l;if(length(r)<.09){float d=dot(normalize(o),normalize(vec3(.8,.6,0.)-along*dot(vec3(.8,.6,0.),along))),w=mix(.0095,.0185,smoothstep(.72,.80,d));float m=smoothstep(w,w-.0015,abs(l-.030));c=mix(c,mix(strap.rgb,vec3(.012),smoothstep(.80,.84,d)*smoothstep(.0165,.0150,abs(l-.030))),m);gloss=mix(gloss,1.6,m*smoothstep(.78,.84,d));}}
      col=skinLight(c,n,v,ao*(vM==12?.8:1.),gloss,thin);
    }else{ // cloth and shoes
      vec4 t=texture(sheet,vUv);vec3 c=t.rgb*t.rgb;bool top=vM==1;
      if(top&&plain>0.)c=max(c,vec3(.40)*plain);c*=top?mix(vD,vC,t.a):vM==4?mix(vC,vD,smoothstep(.108,.113,vR.y)):vC; // the sock is part of the shoe's own mesh
      if(top&&club.x>0.){ // the club's singlet: cut away round the shoulder, black down the sides, and the name across the back
        float hole=length(vec2(max(club.x+.055-abs(vR.x),0.)/.148,(vR.y-club.y+.005)/.172));if(hole<1.)discard;c*=1.-.16*smoothstep(1.075,1.065,hole)*smoothstep(1.050,1.060,hole);
        float side=smoothstep(.034,.030,abs(vR.z-.004+.10*(vR.y-1.2)))*smoothstep(1.44,1.42,vR.y);c=mix(c,vec3(.030,.031,.036),side);
        vec2 m=vec2(.5-vR.x/.242,.5-(vR.y-1.262)/.121);float on=step(abs(m.x-.5),.491)*step(abs(m.y-.5),.42)*step(vR.z,.0);c=mix(c,vec3(.022,.022,.026),on*smoothstep(.12,.62,texture(sheet,MARK).r));}
      if(vM==1||vM==3){ // cloth hangs in soft folds, more of them low on the shirt
        float near=smoothstep(.012,.003,length(fwidth(vR))),low=top?mix(.45,1.,smoothstep(1.35,1.05,vR.y)):.8;if(near>0.){vec2 q=vec2(atan(vR.x,vR.z)*3.2+vR.y*2.,vR.y*11.+3.*sin(vR.x*9.));float e=.18,f=vnoise(q),fx=vnoise(q+vec2(e,0.))-f,fy=vnoise(q+vec2(0.,e))-f;vec3 t=normalize(cross(vec3(0.,1.,0.),n)+1e-4);n=normalize(n-(t*fx+cross(n,t)*fy)*1.5*near*low);c*=1.+(f-.5)*.16*near*low;}}
      if(vM==2&&vR.y>headAt.y){ // a cap: six panels with a double row of stitches, and rows round the peak
        vec3 r=vR-headAt-vec3(0.,.045,.0);float az=atan(r.x,r.z-.004),up=smoothstep(.0,.03,r.y),q=abs(fract(az*.9549+.5)-.5)/.9549*length(r.xz),near=smoothstep(.0016,.0004,length(fwidth(vR)));
        float seam=smoothstep(.0012,.0004,q)+.5*smoothstep(.0009,.0003,abs(q-.0042))*step(.4,fract((r.y+length(r.xz))*260.));c*=1.-.45*clamp(seam,0.,1.)*up*near;c*=1.+.22*near*(vnoise(vec2(az*420.,r.y*2600.))-.5);}
      col=shade(c,n,vP,ao,0.,.05);
    }
    ${OUT}outColor.a=a;}`.replace('MARK', () => { const [x, y, w, h] = SHEET.mark; return `vec2(${x}+m.x*${w},${y}+m.y*${h})` })})
// Soft shade under the feet: red, green, blue and how much of it, at `vUv` from the middle.
export const blot = shade => material({transparent: true, depthWrite: false, vertex: 'out vec2 vUv;void main(){vUv=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragment: `in vec2 vUv;void main(){outColor=vec4(${shade});}`})

/**
 * A head torch, for the part of the lap that is run before the sun is up. It is a spark you see when they look your way, and a pool of
 * light that goes along the ground ahead of them. The pool makes what is already there brighter, so the path shows through it.
 */
class Torch {
  constructor(scene, strength = 1) {
    const quad = Torch.geo ??= new THREE.PlaneGeometry(1, 1); this.at = new THREE.Vector3(); this.way = new THREE.Vector3(0, 0, 1); this.power = {value: 0}; this.strength = strength
    this.spark = new THREE.Mesh(quad, material({uniforms: {at: {value: this.at}, power: this.power}, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertex: 'uniform vec3 at;out vec2 vUv;void main(){vUv=uv*2.-1.;vec4 p=viewMatrix*vec4(at,1.);p.xy+=vUv*(.05+.022*-p.z);p.z+=.08;gl_Position=projectionMatrix*p;}',
      fragment: 'in vec2 vUv;uniform float power;void main(){float r=length(vUv);if(r>1.)discard;float a=exp(-r*r*60.)*1.3+pow(1.-r,3.)*.28;outColor=vec4(vec3(1.,.97,.90)*a*power,0.);}'}))
    this.pool = new THREE.Mesh(Torch.flat ??= new THREE.PlaneGeometry(1, 1, 1, 6).rotateX(-Math.PI / 2), material({uniforms: {power: {value: strength}}, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      vertex: 'out vec2 vUv;void main(){vUv=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragment: 'in vec2 vUv;uniform float power;void main(){float r=length(vUv);if(r>1.)discard;float a=1.-r*r;outColor=vec4(vec3(1.,.96,.86)*(a*a*.42+exp(-r*r*7.)*.16)*power,0.);}'}))
    for (const m of [this.spark, this.pool]) { m.frustumCulled = false; m.renderOrder = 6; scene.add(m) }
  }
  /** `at` is the lamp, `yaw` which way it points along the ground, `eye` whoever is looking, and `lit` how bright a place already is, 0 to 1. */
  shine(at, yaw, eye, lit) {
    this.at.copy(at); this.way.set(Math.sin(yaw), 0, Math.cos(yaw)); const d = 3.6, x = at.x + this.way.x * d, z = at.z + this.way.z * d, y = floor(x, z), near = floor(at.x + this.way.x * 1.6, at.z + this.way.z * 1.6), far = floor(at.x + this.way.x * 5.6, at.z + this.way.z * 5.6)
    this.pool.position.set(x, y + .035, z); this.pool.rotation.set(Math.atan2(near - far, 4), yaw, 0, 'YXZ'); this.pool.scale.set(2.3, 1, 5); this.pool.material.uniforms.power.value = this.strength * (1 - .9 * (lit?.(x, z) ?? 0))
    const look = eye ? AIM.copy(eye).sub(at).normalize().dot(this.way) : 0; this.power.value = smooth(.05, .95, look)
  }
  see(on) { this.pool.visible = on; this.spark.visible = on && this.power.value > .01 }
}
class Runner {
  constructor(look, tex, scene, phase, lane, gap) {
    this.body = look.body; this.head = look.head; this.face = new Face(phase * 97 + gap); this.phase = this.phase0 = phase; this.lane = lane; this.gap = gap; this.v = 0; this.yaw = null; this.look = this.out = this.clap = this.check = 0; this.time = phase * 7; this.legs = 0; this.at = this.duck = null; this.yield = this.over = 0; this.hop = new Hop(.86 + (phase * 7.3 + .4) % 1 * .3); this.root = new THREE.Matrix4(); this.up = null
    this.rig = new Rig(look.body, look.style, look.head); this.pace = look.pace; this.mesh = figure(this.rig.mats, look, tex); scene.add(this.mesh)
  }
  /** Puts the helmet on them, or takes it off. From afar nobody can see it. */
  suit(eye) {
    const near = this.mesh.visible && !!eye && Math.hypot(this.x - eye.x, this.z - eye.z) < 70, on = space.on && near, rabbit = ears.on && near && !on; if (rabbit && (this.ears ??= Ears.next(this.rig, this.body, this.head, this.mesh.parent))) this.ears.sit(this.phase, this.v); if (this.ears) this.ears.visible = rabbit; if (!on) { if (this.helmet) this.helmet.visible = false; return }
    this.helmet ??= new Helmet(this.rig, this.body, this.head, this.mesh.parent); this.helmet.visible = true; this.helmet.sit()
  }
  pose(dt, s, eye) {
    const {x, z, h} = onWay(s), line = this.line ?? this.way, fast = smooth(4, 9, this.v), v = this.legs, on = s + this.v * .1 * fast; let to_ = line.side(on) + this.out, low = line.drop(s)
    // When the way goes by fast they see a bend or a branch in good time, and take it as smoothly as they would at their own pace.
    if (fast) { for (const k of [-.06, .06, .13]) low = Math.max(low, line.drop(s + this.v * k)); to_ = this.at === null ? to_ : lerp(this.at, to_, 1 - Math.exp(-dt * lerp(30, 7, fast))); low = this.duck === null ? low : lerp(this.duck, low, 1 - Math.exp(-dt * lerp(30, 9, fast))) } this.at = to_; this.duck = low
    const side = to_, slope = (line.side(on + .4) - line.side(on - .4)) / .8 * (1 - .6 * fast), X = x + Math.cos(h) * side, Z = z + Math.sin(h) * side, ground = floor(X, Z); this.time += dt
    const run = smooth(1.7, 2.5, v), walk = smooth(.08, .55, v) * (1 - run), {clips} = this.rig
    // Runners keep their turnover and shorten the stride to slow down.
    const beat = lerp(clamp(v / clips.walk.stride / .95, .55, 1.05), turnover(v), run) * this.pace, reach = clamp(v / beat / lerp(clips.walk.stride, clips.run.stride, run), .35, 1.05)
    const {hop} = this; let high = 0, lope = 0
    if (space.on) { hop.step(dt, this.v, ground, t => above(s + this.v * t) - .1); const to = hop.n * .5 + .40 + (hop.air ? .325 + .175 * hop.k : .325 * hop.k); this.phase = Math.abs(to - this.phase) > 1 ? to : lerp(this.phase, to, 1 - Math.exp(-dt * 10)); high = Math.max(0, hop.h); low = Math.max(low, -hop.h * 1.3); lope = this.lope = lerp(this.lope ?? 0, hop.air ? Math.sin(Math.PI * hop.k) : 0, 1 - Math.exp(-dt * 7)); this.fall = hop.rise - hop.vy; this.high = high } else { this.phase += dt * beat * smooth(0, .12, v); if (this.high > 0) { this.fall += 9.8 * dt; high = this.high = Math.max(0, this.high - this.fall * dt); hop.rest() } }
    // They lean a little into a step to the side.
    this.tip = lerp(this.tip ?? 0, clamp((line.side(on + .6) - 2 * line.side(on) + line.side(on - .6)) / .36 * v * v * .06, -.12, .12), 1 - Math.exp(-dt * 6))
    // When you stop, they stop too and turn round: some to you, the others to whoever is next to them, and they look about as people do.
    this.x = X; this.z = Z; const pal = this.watch ?? (this.pal && !this.clap && noise(this.time * .09, this.phase0 * 31) > .42 ? this.pal : null), to = pal?.x !== undefined && Math.hypot(pal.x - X, pal.z - Z) > .3 ? pal : eye
    const wait = smooth(.5, .05, v), way = Math.PI - h - Math.atan(slope), face = to ? Math.atan2(to.x - X, to.z - Z) + (pal ? (pal.x + pal.z > X + Z ? .5 : -.5) : 0) : way, turn = a => Math.atan2(Math.sin(a), Math.cos(a)), want = way + turn(face - way) * wait
    this.yaw = this.yaw === null ? want : this.yaw + turn(want - this.yaw) * (1 - Math.exp(-dt * (3.2 + this.v * .5))); this.up = this.up === null ? ground : lerp(this.up, ground, 1 - Math.exp(-dt * (12 + this.v * 3)))
    const glad = pal && eye && noise(this.time * .23, this.phase0 * 17 + 5) > .6 ? Math.atan2(eye.x - X, eye.z - Z) : face; const chat = this.gap < 0 && this.pal?.x !== undefined && noise(this.time * .21, this.phase0 * 13 + 2) > .45 ? clamp(turn(Math.atan2(this.pal.x - X, this.pal.z - Z) - this.yaw), -.8, .8) : 0 // the two at the back are here to talk
    this.look = lerp(this.look, this.check > .3 ? 0 : wait > .5 ? clamp(turn(glad - this.yaw), -.9, .9) : chat, 1 - Math.exp(-dt * 4))
    this.rig.pose({t: this.phase, run, walk, reach: Math.min(1, reach), time: this.time, look: this.look, bend: this.rig.crouch(low * smooth(.05, .8, v)), tip: this.tip, lope, ahead: hop.n % 2 === 0, lean: lope * .10}); if (this.clap > .01) this.rig.clap(this.time * 1.9 + this.phase0, this.clap); if (this.check > .01) this.rig.check(smooth(0, 1, this.check)); { const c = this.mesh.material.uniforms.loose.value; c.z = this.phase % 1; c.w = run } this.rig.write(this.root.makeRotationY(this.yaw).setPosition(X, this.up + high, Z)); this.face.show(this.mesh, this.rig, dt, this.check > .5 ? null : eye, {glad: (wait * .7 + .12) * (1 - this.check), puff: smooth(1.5, 3, v), beat: this.phase, talk: this.talks && voice.on ? 1 : 0})
    this.suit(eye)
  }
}
const LAMP = new THREE.Vector3(), AIM = new THREE.Vector3(), PACE = 2.7 // metres a second when they run on without you
const OVER = -.55, PASSED = 3 // where the one beside you runs while a sign comes up on the right, and how close you are when they can stop caring, both in metres
/** The way of somebody who changes from line `a` to line `b` and back: `r.over` is how far across they are, 0 to 1. Halfway they duck for what hangs over either. */
const between = (r, a, b) => ({side: s => lerp(a.side(s), b.side(s), smooth(0, 1, r.over)), drop: s => Math.max(a.drop(s) * clamp(2 - 2 * r.over), b.drop(s) * clamp(2 * r.over))})
const SECOND = 4 // which of the bunch tries a handstand at the end: 24 metres ahead of you, so he is on the grass in good time
const RACE = 150, STAY = 4 // metres from the end where they start to race, and how many run in just ahead of you and see you home
/** Whoever runs with you, for src/sound.js: it wants to know whose feet are near. */
export const company = {list: []}, NOWHERE = new THREE.Vector3(1e6, 0, 1e6)
const LEFT = 190, GAIN = .18 // metres of a start they get on somebody who sleeps in, and how much slower than you they go until you have them: by then you have run a kilometre
export class Bunch {
  home = 1e9
  /** How many metres further ahead than usual they all are, but for the one beside you. */
  ahead = 0
  constructor(tex, scene, mate, limbs = null) {
    this.acts = []; this.targets = PLACES.map(({how}) => ({id: 'upside ' + how, how, person: true, name: '', tag: '', range: 26, most: 46, time: 2, after: '', at: () => this.acts.find(a => a.how === how)?.middle ?? NOWHERE, live: () => !!this.acts.find(a => a.how === how)?.shows})); this.seats = mate ? [...PACK, [MATE, BESIDE, .72]] : PACK; this.list = this.seats.map(([look, gap, lane], i) => Object.assign(new Runner(look, tex, scene, i * .37 % 1, lane, gap), {i}))
    this.list.forEach((r, i) => { r.pal = this.list[i ^ 1] ?? this.list[i - 1] })
    // Not everybody owns a head torch, and nobody needs eleven of them on a phone.
    for (const i of [0, 2, 5, 10]) if (this.list[i]) this.list[i].torch = new Torch(scene); this.torch = new Torch(scene, .6)
    this.cast_ = new Cast(scene); this.branches = new Branches(limbs); this.mine = this.branches.line(0, 1.78); this.ways(); this.me = 0; company.list = this.list; this.s = this.list.map(r => r.gap); this.roam = false
  }
  /** While you wander off on your own, they run on along the trail at their own pace, round and round. You meet them now and then, and they give way. */
  free(on) { if (this.roam === on) return; this.roam = on; this.huddle = null; this.ahead = 0; if (on) { this.lead = this.me; for (const r of this.list) r.gone = false } }
  /**
   * The one call the game makes for every picture. `how`: title (they stand about at `s`), run (with you, at `v` metres a second), side (they wait while you
   * are off at a detour), free (they go their own way) or finale (they are out of the picture). `way` is where you run, `yaw` where you look.
   */
  tell({dt, how, s, v, eye, yaw, way, mine = null}) {
    this.cast_.begin(); if (how === 'finale') { this.light(eye, way); this.cast_.end(); return } this.free(how === 'free')
    if (how === 'title') this.wait(dt, s, eye); else this.run(dt, s, v, eye, yaw); this.light(eye, way)
    for (const r of this.list) if (r.mesh.visible) this.cast_.add(r.rig, r.root, eye); this.own(dt, eye, way, mine); this.cast_.end()
  }
  /** Your own shadow: nobody sees your body, but it stands in the sun like anybody's. `mine`: how far along in your stride you are, and at how many metres a second. It comes and goes softly. */
  own(dt, eye, way, mine) {
    this.lit_ = lerp(this.lit_ ?? 0, mine && sunAt.alt > .25 ? 1 : 0, 1 - Math.exp(-dt * 5)); if (this.lit_ < .02 || !mine) return; const v = legsAt(mine.v), run = smooth(1.7, 2.5, v), y = floor(eye.x, eye.z)
    const rig = this.me_ ??= new Rig(PACK[0][0].body, PACK[0][0].style, PACK[0][0].head); rig.pose({t: mine.phase / 2, run, walk: smooth(.08, .55, v) * (1 - run), time: this.time_ = (this.time_ ?? 0) + dt, lope: mine.high ? .8 : 0}); rig.place(); this.root_ ??= new THREE.Matrix4(); this.cast_.add(rig, this.root_.makeRotationY(Math.PI - way).setPosition(eye.x, y + mine.high, eye.z), eye, 0, this.lit_)
  }
  /** Goes on with the lines past whatever is ahead. */
  update({position: p}) { const on = onWay(this.me); if (Math.hypot(on.x - p.x, on.z - p.z) < 340) this.branches.work(this.me) }
  /** Straight after a jump: the way is worked out before anybody sees it. */
  bring(x, z) { const s = lapNear(x, z); if (!this.roam) this.me = s; this.branches.finish(s) }
  /** They step out of the picture for the last scene. */
  show(on) { this.off = !on; for (const r of this.list) { r.gone = false; this.see(r, on) } }
  /** Whether one of them is between `p` and `a`. */
  blocks(p, a, who) {
    const dx = a.x - p.x, dz = a.z - p.z, D = Math.hypot(dx, dz) || 1
    return this.list.some(r => { if (!r.mesh.visible || r.x === undefined || who && r === this.acts.find(q => q.how === who)?.r) return false; const u = ((r.x - p.x) * dx + (r.z - p.z) * dz) / D; if (u < .3 || u > D - .3) return false; const off = Math.abs((r.x - p.x) * dz - (r.z - p.z) * dx) / D, y = p.y + (a.y - p.y) * u / D; return off < .34 && y < r.up + 1.9 })
  }
  see(r, on) { if (r.mesh.visible !== on) r.mesh.visible = on; if (!on && r.helmet) r.helmet.visible = false; if (!on && r.ears) r.ears.visible = false }
  /** Lights the torches while the sun is below the horizon. You carry one too: `me` is where your eyes are and `yaw` where you run. */
  light(me, yaw) {
    const dark = sunAt.alt < -.4 && !this.off
    for (const {torch, mesh, rig, yaw: way} of this.list) if (torch) { if (dark && mesh.visible) torch.shine(LAMP.set(0, .115, .115).add(rig.rest[bone.Head]).applyMatrix4(rig.mats[bone.Head]), way, me, this.lit); torch.see(dark && mesh.visible) }
    if (dark) this.torch.shine(me, Math.PI - yaw, null, this.lit); this.torch.power.value = 0; this.torch.see(dark)
  }
  /** Dresses whoever runs beside you, and the others we know the look of. Each of those names a place in the bunch: which of the figures it is,
   *  how many metres ahead of you, and how far to the right. */
  cast(mate, others = [], acts = []) {
    this.seats.forEach(([base, gap, lane], i) => { const r = this.list[i], o = base === MATE ? mate : others.find(o => o.pack[0] === i); if (o?.pack && base !== MATE) [, gap, lane] = o.pack; r.gap = gap; r.lane = lane; this.huddle = null; r.talks = base === MATE; r.roams = base === MATE && o?.roams; recast(r, {...base, ...o}) })
    // Two of them have something to do on the grass at the end. Another body has other measures, and whoever ran last time may be somebody else.
    for (const a of this.acts) a.leave('off'); this.acts = PLACES.filter(p => acts.includes(p.how)).map(p => new Act(this.list.find(r => p.how === 'head' ? r.talks : r.i === SECOND), p)); for (const r of this.list) r.act = this.acts.find(a => a.r === r) ?? null
    for (const t of this.targets) t.after = t.how !== 'head' && acts.includes('head') ? 'upside head' : ''; this.ways() // one at a time, and the headstand first
  }
  /** Each of them has a line of their own past the branches, posts and rails, by where they like to run and how tall they are. */
  ways() { for (const r of this.list) { r.way = this.branches.line(r.lane, r.rig.tall); if (r.talks) r.way = between(r, r.way, this.branches.line(OVER, r.rig.tall)); if (r.act) r.act.way = this.branches.line(EDGE, r.rig.tall) } }
  /** They have left without you, or not. Only one has waited at the door, and he keeps looking at his watch. */
  leave(on) { this.ahead = on ? LEFT : 0; this.kept_ = 0; this.huddle = null; for (const r of this.list) r.check = 0 }
  /** Whether the next sign stands on the right, so that whoever runs beside you is better off on the left: 0 or 1. */
  hides(me) { return !this.roam && this.signs?.find(g => g.s > me + PASSED)?.side > 0 ? 1 : 0 }
  /** Off to the finish: the narrator and those in front, once the end is near. The last few keep you company. */
  races(r, me) { return !this.roam && me > this.home - RACE && r.gap > 0 && r.i >= STAY }
  /** They hold a gap ahead of you or behind you, slow down when you stop, and never vanish round every bend. Two abreast, they drop into
   *  single file where the way is too narrow for both. Where there is a last scene, some race each other to it, and by the time you get
   *  there they are waiting for you. */
  run(dt, me, speed, eye, yaw) {
    const {roam} = this, n = trail.length; if (roam) { this.lead += PACE * dt; if (this.lead > n) { this.lead -= n; for (let i = 0; i < this.s.length; i++) this.s[i] -= n } me = this.lead; speed = PACE } else if (Math.abs(me - this.me) > n / 2) for (let i = 0; i < this.s.length; i++) this.s[i] += me - this.me // past the start again
    // They set off and pick up speed as you do, or you would run up their backs.
    const was = this.last ?? speed, more = speed - was, push = more * (more < 0 ? smooth(2.2, 4, was) : roam ? 0 : smooth(.1, 1.2, speed)); this.last = speed; this.me = me; if (this.off) return; this.ahead = Math.max(0, this.ahead - speed * GAIN * dt); if (speed > .3) this.huddle = null; const {list, s} = this, sx = Math.sin(yaw), sz = -Math.cos(yaw)
    // Where the picture opens up for speed everybody in it would get smaller. So those ahead come nearer by as much as it takes to keep the first of them the size they were. That is a trick of the lens and not of their legs.
    const nearer = roam ? 0 : 1 - (this.near ?? 1), more_ = nearer - (this.drawn ?? 0); this.drawn = nearer; if (more_) for (const r of list) if (r.gap > 0 && !r.act?.on && s[r.i] > me) s[r.i] = Math.max(Math.min(s[r.i], me + 2.4), s[r.i] - more_ * (r.talks ? BESIDE : PACK[0][1]))
    for (const a of this.acts) { const back = a.think(dt, roam ? null : me, eye); if (back !== undefined) { s[a.r.i] = back; a.r.v = speed + 3 } }
    for (const r of list) {
      // Those who are always behind you can't be passed on a path this wide. They come up from behind once you have the others, and nobody sees where from.
      if (r.gap < 0) { if (this.ahead > 0) { s[r.i] = me - 34; r.gone = true } else if (r.gone && !roam) { const p = onWay(s[r.i] = me - 34); if ((p.x - eye.x) * sx + (p.z - eye.z) * sz < -6) r.gone = false } }
      r.check = lerp(r.check, this.ahead && this.huddle != null && r.talks && ((this.kept_ += dt) - .8) % 6 < 2.9 ? 1 : 0, 1 - Math.exp(-dt * 5))
      if (r.act?.on) { const {act} = r, dx = act.x - eye.x, dz = act.z - eye.z, d = Math.hypot(dx, dz), seen = d < 130 && (d < 1.6 || dx * sx + dz * sz > -.6 - d * .1); if (roam) s[r.i] = me + r.gap; this.see(r, seen); act.play(dt, eye, seen, this.acts.find(a => a !== act && a.on)); continue }
      if (r.talks) r.over += clamp(this.hides(me) - r.over, -dt * .5, dt * .5)
      const i = r.i, gap = s[i] - me + (r.gap > 0 ? nearer * (r.talks ? BESIDE : PACK[0][1]) : 0), act = !roam && r.act?.state !== 'off' ? r.act : null, race = !act && this.races(r, me); let want
      // Those just ahead of you stop short of the corner, one pair on each side, and clap you in.
      if (push) r.v = push < 0 ? Math.max(0, r.v + push) : Math.max(r.v, Math.min(r.v + push, speed + 2)); const post = !race && !roam && r.gap > 0 && r.i < STAY ? this.home - 11 - 3.2 * (r.i >> 1) : 1e9, near = smooth(post - 16, post - 3, s[i]); r.out = near * (r.lane > 0 ? 1.25 : -1.25) + (roam || r.yield ? this.aside(r, eye, dt) : 0); r.clap = lerp(r.clap, s[i] > post - .6 ? 1 : 0, 1 - Math.exp(-dt * 2))
      const keep = r.gap + (r.roams ? 1.1 * Math.sin(r.time * .13) + .7 * Math.sin(r.time * .31 + 1) : 0) // some never settle
      if (act) want = act.want(me, speed, s[i])
      else if (s[i] > post - 9) want = s[i] < post ? Math.max(1.2, Math.min(speed + 1, (post - s[i]) * .8)) : 0
      else if (race) want = Math.max(speed, 2.6) + 2.2 + r.pace * .8 + (r.gap < 10 ? .5 : 0)
      else if (r.gap < 0) { const d = r.gap - gap; want = speed > .3 ? clamp(speed + d * .35, 0, speed + 3) : d > .6 ? 1.5 : 0 } // behind you: they never run up your back
      else if (this.ahead && !r.talks) want = speed > .3 ? Math.max(0, speed * (1 - GAIN) + (r.gap + this.ahead - gap) * .3) : 0
      else want = gap < r.gap * .55 ? Math.max(speed + 1.1, 3) : gap > r.gap * 1.9 ? 0 : speed > .3 ? Math.max(0, speed + (keep - gap) * .12) : gap < r.gap * 1.5 ? 2.6 : r.way.drop(s[i]) > .01 ? 1.6 : 0 // nobody stops halfway under a branch
      // Whoever is a little behind gives way where two would share the same bit of trail.
      if (want && !act) for (const o of list) { const d = s[o.i] - s[i]; if (o !== r && !o.act?.on && (d > 0 || d === 0 && o.i < i) && d < 1.9 && !o.gone) { const ahead = s[i] + 1.5, w = Math.abs(o.way.side(ahead) - r.way.side(ahead)); if (w < .62) { want = Math.min(want, Math.max(0, o.v - (1.9 - d) * .9)); break } } }
      if (this.huddle != null) want = 0; if (r.stuck) want = Math.min(want, 1)
      r.v = lerp(r.v, want, 1 - Math.exp(-dt * 1.6)); if (r.v < .15 && !want) r.v = 0; s[i] += r.v * dt; r.legs = r.v > 3 ? legsAt(r.v) : r.v
      if (!roam && s[i] > this.home - 6) r.gone = true // round the corner and through to the others
      // Nobody is posed or drawn where you can't see them.
      const {x, z} = onWay(s[i]), dx = x - eye.x, dz = z - eye.z, d = Math.hypot(dx, dz), seen = !r.gone && d < 130 && (d < 1.6 || (dx * sx + dz * sz) > -.6 - d * .1); this.see(r, seen)
      if (this.beat && r.legs > 2.4) { const d = this.beat[0] / 2 - r.phase + (r.phase0 - .5) * .05; r.phase += clamp((d - Math.round(d * 2) / 2) * 2, -.12, .12) * this.beat[1] * dt } // the longer you run well, the more they fall in step with you
      if (seen) r.pose(dt, s[i], eye); else { r.phase += dt * 1.4 * (r.v > 1); r.yaw = r.up = r.at = r.duck = null }
    }
  }
  /** Somebody comes the other way, or stands on the trail: each of them moves over to the free side, as far as the trail or the deck allows. */
  aside(r, eye, dt) {
    let to = 0; r.stuck = false; if (this.roam && r.x !== undefined && Math.hypot(eye.x - r.x, eye.z - r.z) < 12) {
      const {x, z, h} = onWay(this.s[r.i]), c = Math.cos(h), q = Math.sin(h), on = (eye.x - r.x) * q - (eye.z - r.z) * c, across = (eye.x - x) * c + (eye.z - z) * q, mine = r.way.side(this.s[r.i])
      if (on > -.8 && on < 10 && Math.abs(across) < 2) { const room = 1.05, want = across > mine + r.yield * .5 ? across - room : across + room; let u = clamp(want, -1.3, 1.3); if (Math.abs(u - across) < .7) u = clamp(across + (u > across ? -room : room), -1.3, 1.3); if (Math.abs(mine - across) < room) to = u - mine; if (offDeck(x + c * (mine + to), z + q * (mine + to), .35)) to *= .5; r.stuck = on < 2.2 && on > 0 && Math.abs(mine + r.yield - across) < .55 }
    }
    r.yield = lerp(r.yield, to, 1 - Math.exp(-dt * 2.6)); if (!to && Math.abs(r.yield) < .004) r.yield = 0; return r.yield
  }
  /** Puts them round you. `speed` is how fast you are going already, when you come out of the map card at a run. Before the start they
   *  stand about in a huddle instead. */
  place(me, eye, speed = 0, huddle = false) {
    if (huddle && this.huddle === me && !speed) return; this.huddle = huddle ? me : null; this.me = me; this.last = speed; this.drawn = 0; this.roam = false; for (const r of this.list) r.over = this.hides(me); const acts = new Map(this.acts.map(a => [a.r, huddle ? a.leave('off') : a.place(me)])); if (!this.branches.ready(me) || !this.branches.ready(me + 60)) this.branches.finish(me)
    if (!huddle) this.ahead = 0; const {ahead} = this
    this.s = this.list.map(r => { if (acts.get(r) !== undefined) return acts.get(r); if (ahead && !r.talks) return me + r.gap + ahead; let s = me + (huddle && r.gap > 6 ? 5 + (r.gap - 10) * .42 : r.gap); if (r.gap > 0) while (r.way.drop(s) > .01 && s < me + r.gap + 12) s += .5; return s })
    for (const r of this.list) { r.v = speed; r.legs = legsAt(speed); r.yaw = r.up = r.at = r.duck = null; r.out = r.clap = r.yield = 0; r.hop.rest(); r.stuck = false; r.x = undefined; r.gone = this.races(r, me) && me > this.home - RACE + 60; r.check = 0; const on = !this.off && !r.gone && (!ahead || r.talks); this.see(r, on); if (on) if (r.act?.on) r.act.play(.001, eye, on); else r.pose(.001, this.s[r.i], eye) }
  }
  /** Standing about before the start, behind the title. */
  wait(dt, me, eye) { this.place(me, eye, 0, true); for (const r of this.list) if (r.mesh.visible) r.pose(dt, this.s[r.i], eye) }
}
