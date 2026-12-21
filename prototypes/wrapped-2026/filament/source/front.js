import {limewash,art,kit,label,half,pi,rand,steel,chrome,worn,light,brick,timber,dark,cream,wood,asphalt} from './kit.js'

export function crate(k,x,z,y=0,c=0x23313d){
 const {box,shade}=k
 for(const d of [-1,1]){
  for(const h of [.025,.082,.273,.304]){
   box(x,y+h,z+d*.17,.36,.021,.017,c)
   box(x+d*.17,y+h,z,.017,.021,.36,c)
  }
  for(let i=-3;i<=3;i++){
   box(x+i*.055,y+.16,z+d*.17,.012,.29,.012,c)
   box(x+d*.17,y+.16,z+i*.055,.012,.29,.012,c)
  }
 }
 box(x,y+.306,z,.33,.015,.33,c)
 if(!y)shade(x,z,.66,.63)
}

export function yard(){
 const k=kit('Loading lane'),{box,cyl,rod,ball,hoop,sheet,sign,shade}=k
 // The front and opposite wall use the mapped corners of blocks 71 and 75.
 sheet(-5.7,-.022,2.35,49,4.85,0x999596,asphalt,-half,0,10,1)
 sheet(-21.8,-.029,-6,13.2,15.5,0xa7a39b,asphalt,-half,0,3.3,4)
 sheet(-5,-.012,4.12,44,.78,0xaaa49b,worn,-half,0,14,.27)
 sheet(3,-.019,1.1,3.14,2.04,0x737377,asphalt,-half,0,.57,.44)
 box(2.22,-.008,2.24,.38,.02,.42,dark)
 for(let i=-5;i<=5;i++)box(2.22,.005,2.24+i*.036,.39,.011,.014,0x9c8e78,steel)
 box(-15.3,3.18,-5.56,.19,6.36,11.21,0x7b7974)
 sheet(-15.402,1.47,-5.56,11.21,3.07,0xaf674e,brick,0,-half,3.4,1.1)
 for(let i=0;i<129;i++)box(-15.43,4.65,-i*.087,rand(.028,.057),3.33,.044,0x5e6160,steel)
 box(-15.477,3,-5.56,.12,.054,11.22,0xb7ada1,steel)
 box(-15.466,6.36,-5.56,.08,.043,11.24,0x914e39)
 sign(-15.48,6.02,-1.15,1.98,.25,art(768,96,g=>{
  g.fillStyle='#83817e';g.fillRect(0,0,768,96);label(g,'9 PEARSON WAY',384,78,85,'#fff9ea','Body',718)
 }),-half)
 const bright=art(512,320,g=>{
  g.fillStyle='#ffa38b';g.fillRect(0,0,512,320)
  label(g,'BRIGHT',15,100,96,'#241e23','Display',260,'left')
  label(g,'SIDE',15,197,96,'#241e23','Display',153,'left')
  g.fillStyle='#ff607c';g.beginPath();g.arc(240,193,58,pi,2*pi);g.fill()
  g.strokeStyle='#211b21';g.lineWidth=19;g.lineCap='round'
  g.beginPath();g.moveTo(239,262);g.lineTo(445,231);g.lineTo(365,201);g.moveTo(445,231);g.lineTo(387,287);g.stroke()
 })
 sign(-15.42,1.7,-1.54,.99,.613,bright,-half)
 sign(-15.427,1.54,-.566,.76,.956,art(512,640,g=>{
  g.fillStyle='#fcf2e5';g.fillRect(0,0,512,640)
  g.beginPath();g.ellipse(256,277,190,238,0,0,2*pi);g.fillStyle='#86b6cc';g.fill()
  g.beginPath();g.ellipse(256,277,190,238,0,0,pi);g.fillStyle='#df637f';g.fill()
  g.beginPath();g.ellipse(256,274,132,163,0,0,2*pi);g.fillStyle='#f7ebd5';g.fill()
  label(g,'FILAMENT COFFEE',256,139,70,'#112939','Display',442)
  label(g,'BREWED',256,273,50);label(g,'FRESH',256,332,52)
  label(g,'COLD BREW',256,472,63,'#fff9e6');label(g,'SERVED HERE',256,599,63)
 }),-half)
 for(const z of [-.42,-.86,-10.43]){
  rod([-15.43,2.52,z],[-15.56,2.44,z],.057,cream)
  ball(-15.55,2.41,z,.046,.046,.046,dark)
 }
 for(const z of [-1.54,-10.25]){
  box(-15.433,2.19,z,.033,.24,.38,cream)
  box(-15.454,2.24,z,.012,.078,.35,0x234465)
 }
 // Gutter, deep ribs, sliding leaves and narrow bank of alternating vents.
 for(const [a,b] of [[-15.2,-1.83],[1.83,18.8]]){
  box((a+b)/2,2,-.057,b-a,4.06,.11,0x6486a0)
  for(let x=a;x<b;x+=.16){
   box(x,2,.016,.058,4,.044,0x678da8)
   for(const y of [.24,1.83,3.82])ball(x,y,.042,.008,.008,.008,0x9da3aa,steel)
  }
  box((a+b)/2,.028,.06,b-a,.055,.061,0x82523d)
 }
 for(const x of [-1.88,1.88])box(x,2.01,.051,.085,4.02,.068,0x354b59)
 box(1.92,1.04,.094,.041,.29,.052,0xa19d97,steel)
 for(let i=0;i<48;i++){
  const x=-14.89+i*.709
  box(x,4.52,-.1,.699,.62,.055,i%5?0x89969b:0x393f42,steel)
  box(x-.35,4.52,-.051,.036,.73,.057,cream,steel)
  if(i%5===0)for(let j=0;j<7;j++)box(x,4.263+j*.087,-.044,.67,.09,.033,0xb8b6a6,steel,-.37)
 }
 for(const [y,w,h,c] of [[4,.16,.085,dark],[4.065,.095,.066,0x9b7b6a],[4.18,.29,.16,0xc2c5bc],[4.88,.21,.17,0xd8d8d0]]){
  box(1.8,y,0,34,w===.29?.13:h,w,c,steel)
 }
 rod([-15,4.62,0],[-15,4.62,1.61],.028,0x733f27)
 rod([-15,4.1,0],[-15,4.62,1.12],.027,0x733f27)
 box(-15,4.68,1.54,.17,.14,.21,dark)
 sign(7.6,1.86,.075,.7,.44,bright)
 for(const x of [-1.57,7.55]){
  box(x,3.88,.205,.39,.089,.24,dark)
  box(x,3.826,.205,.34,.02,.22,cream,light)
 }
 limewash(sheet(6.52,2.87,4.46,23.2,5.94,0xffeccb,brick,0,pi,7.45,2.18).material)
 box(-5.12,2.94,5.79,.12,6,2.74,0xc0b9ad)
 box(-10.13,.677,4.51,10.12,1.54,.23,0x87432c,worn)
 for(let i=0;i<65;i++)box(-15.07+i*.155,1.7,4.51,.029,.77,.037,dark)
 for(let i=0;i<6;i++)box(-14.97+i*1.92,1.06,4.51,.23,2.27,.27,0xc2694c)
 box(-10.13,1.95,4.51,10.08,.039,.04,dark)
 for(const x of [5.85,7.27,10.1,11.4,12.7]){
  for(const d of [-.48,0,.48])box(x+d,.56,4.142,.1,1.18,.127,wood,timber,.31)
  for(let i=0;i<7;i++)box(x,.11+.151*i,3.91+i*.048,1.11,.117,.044,0xb4916a,timber,.31)
 }
 for(const x of [5.86,6.49,8.78]){
  box(x,.5,.45,.56,.91,.6,0x395142)
  box(x,.977,.45,.603,.078,.66,0x1a2a26)
  for(const s of [-1,1])cyl(x+s*.28,.081,.24,.094,.067,dark,undefined,0,half)
  shade(x,.47,.96,1.04,-.012)
 }
 for(const x of [-2.47,-2.91,-3.35]){
  cyl(x,.67,.29,.182,1.19,0xc3bdb4)
  ball(x,1.256,.29,.18,.103,.18,cream)
  cyl(x,1.382,.29,.099,.17,0x9f9788,steel)
  rod([x,1.38,.29],[x,1.54,.13],.018,0xc6bca3,chrome)
 }
 rod([-3.5,1.54,.13],[-2.21,1.54,.13],.019,cream,chrome)
 hoop(-3.355,1.557,.169,.061,0xff1f2b)
 for(const x of [-3.63,-2.15]){
  cyl(x,.48,.644,.062,1,x< -3?0xeaa722:dark)
  cyl(x,.94,.644,.065,.025,cream)
 }
 box(0,-.012,.32,1.54,.025,.65,0x2b2927)
 for(let i=0;i<3;i++)crate(k,2.29+i*.44,.38,0,i===2?0x814636:0x253544)
 crate(k,1.87,3.58)
 box(1.87,.337,3.58,.399,.029,.35,cream)
 for(let i=0;i<32;i++)ball(1.87+rand(-.14,.14),.378,3.58+rand(-.13,.13),.026,.025,.024,[0xea7158,0xd7d682,0xffaa59][i%3])
 for(let i=0;i<5;i++)rod([1.77,.39,3.48+i*.027],[1.94,.468,3.48+i*.031],.024,0xe7ca4e)
 // Keep the end of the lane closed, behind the rear loading bay.
 box(18.34,2.46,2.17,.2,5.2,5.1,0x837f77,worn)
 box(18.17,1.17,2,.08,2.4,1.26,dark)
 k.done()
}
