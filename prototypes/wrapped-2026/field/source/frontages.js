import {paving} from './grounds.js'
import {finish,RENDER,GLASS,SHUTTER,RAIL,SCREEN,SOLID,METAL} from './building-kit.js'

const cream=finish(SOLID,0xefe5cd,.84)
const sill=finish(RENDER,0xd6c6ac,.72),dark=finish(SOLID,0x202522)
const rail=finish(RAIL,0x253e37),green=finish(SOLID,0x26433f)
const stone=finish(RENDER,0xc2b393,.61),wood=finish(SCREEN,0x805038,.7)
const cladding=finish(METAL,0x959892,.84),slats=finish(SHUTTER,0x625d54)
const copper=finish(SOLID,0xaa8053),spandrel=finish(SOLID,0x171e1c)
const paint=[finish(SOLID,0x2a4848),finish(SOLID,0x313735),finish(SOLID,0x8c4930)]
const noise=n=>{const f=Math.sin(n*63.083+792.33)*14342.84;return f-Math.floor(f)}

// The outer leaf of the wall stops at every opening. Its returns and the
// window sills are actual geometry, so their depth reads as you pass.
function windowBay(face,a,b,y,t,r,frame,close){
 const {at,quad,plane,box}=face
 const back=-.154,w=b-a,h=t-y
 plane(a,b,y,t,back,frame)
 const trim=close?.072:.096
 plane(a+trim,b-trim,y+trim,t-trim,back+.012,[GLASS,r,w>2.45?1:0,frame===cream?.97:.14])
 if(!close)return
 quad(at(a,y),at(a,t),at(a,t,back),at(a,y,back),sill,.15,h)
 quad(at(b,y,back),at(b,t,back),at(b,t),at(b,y),sill,.15,h)
 quad(at(a,t),at(b,t),at(b,t,back),at(a,t,back),dark)
 if(y<.4)box(a-.08,b+.08,y-.08,y,back,.24,sill)
 else box(a-.08,b+.08,y-.092,y,back,.105,sill)
 if(w>1.24)box((a+b)*.5-.025,(a+b)*.5+.025,y,t,back,-.082,frame)
}
function balcony(face,a,b,y,t,trim,wall,close,seed){
 const {plane,box,at,quad}=face
 const out=close?1.57:1.32
 box(a-.1,b+.1,y-.19,y+.02,-.16,out,sill)
 box(a-.12,b+.12,y-.04,y+.05,out-.08,out+.045,trim)
 // Side supports tie each group of balconies back to the brickwork.
 box(a-.07,a+.18,y,t-.14,-.08,out-.05,wall)
 if(close)box(b-.115,b+.06,y,t-.14,0,out-.07,wall)
 // Fit a lintel and a deeper return to the outer edge of each bay.
 box(a-.13,b+.13,t-.18,t-.048,0,out+.13,trim)
 box(a-.14,b+.14,t-.051,t+.04,out-.01,out+.16,green)
 const hand=y+1.03
 box(a,b,hand-.075,hand,out-.115,out+.012,green)
 plane(a,b,y+.12,hand-.06,out-.04,rail)
 if(close){
  box(a,b,y+.1,y+.145,out-.09,out,green)
  for(let i=1;i<=2;i++){
   const x=a+i*(b-a)/3
   box(x-.023,x+.023,y,hand,out-.08,out,green)
  }
  quad(at(b,y+.1,.03),at(b,y+.1,out),at(b,hand,out),at(b,hand,.03),rail,out,1)
  box(b-.045,b+.025,hand-.07,hand,0,out,green)
  if(seed>.73)plane(b-.92,b,y+.05,t-.26,out+.035,wood)
 }
}
// Window and door spacing is solved independently for every wall. Narrow
// returns, foundation courses and party walls remain uninterrupted.
export function residential(face,info){
 const {length:l,plane,box}=face
 const {wall,trim,apt,levels,high,seed,detail,route,garage}=info
 const close=detail===2,step=high/levels
 const bays=Math.max(1,Math.round(l/(apt?3.63:3.87))),span=l/bays
 plane(0,l,-2,.13,0,stone,.63,.19)
 if(l<1.8){plane(0,l,.13,high,0,wall,.57,.83);return}
 const framing=apt||seed>.45?cream:dark
 const frontBay=Math.min(bays-1,Math.floor(bays*noise(seed+3)))
 for(let level=0;level<levels;level++){
  const y=level*step,t=y+step,lo=y+(level===0?.13:0)
  let start=0
  for(let i=0;i<bays;i++){
   const left=i*span,right=left+span,center=left+span*.5,r=noise(i+level*72+seed*9)
   const porch=route&&((apt&&i%3!==1&&l>3.2)||(!apt&&bays>2&&i===frontBay&&levels===2))
   const car=garage&&level===0&&i===0&&span>2.9
   const entry=!car&&level===0&&i===frontBay&&route
   if(!apt&&!entry&&!car&&r>.84&&!porch)continue
   const width=car?span-.32:entry&&!porch?1.24:porch?span*.71:span*(apt?.56:(r<.3?.4:.54))
   const a=center-width/2,b=a+width
   const bottom=entry||car||porch?lo+.06:y+Math.min(1.02,step*.32)
   const top=t-Math.max(.4,step*.19)
   // Continuous running bond either side of the reveals.
   if(a>start)plane(start,a,lo,t,0,wall,.59,level?.97:.79)
   if(bottom>lo)plane(a,b,lo,bottom,0,wall,.94,.82)
   plane(a,b,top,t,0,wall,.49,.88)
   start=b
   if(entry||car)paving(face.at(center,0,0),face.at(center,0,car?5.4:3.6),car?2.32:1.49)
   if(car){
    plane(a,b,bottom,top,0,slats)
    box(a-.04,b+.04,top,top+.15,0,.26,trim)
   }else if(entry&&!porch){
    plane(a,b,bottom,top,0,paint[Math.floor(seed*3)])
    box(a-.064,a+.027,bottom,top,0,.056,framing)
    box(b-.027,b+.064,bottom,top,0,.056,framing)
    box(a-.06,b+.06,top-.07,top,.0,.09,framing)
    plane(a+.07,a+.34,bottom+.09,top-.12,.026,[GLASS,.12,0,.2])
    box(a-.25,b+.25,bottom-.47,bottom,-.04,.96,stone)
    box(a-.36,b+.36,top-.01,top+.13,-.03,1.08,trim)
    if(close){
     // A recessed sill, shadow lines and a porch lamp set the scale
     // even at the small detached buildings close to the path.
     box(a-.31,b+.31,bottom-.63,bottom-.15,.91,1.33,sill)
     box(a+.355,a+.387,bottom,top,0,.037,framing)
     for(let j=1;j<6;j++){
      const y=bottom+(top-bottom)*j/6
      plane(a+.39,b-.025,y,y+.015,.009,spandrel)
     }
     for(const y of [.84,1.13])box(b-.18,b-.14,bottom+y,bottom+y+.04,.0,.076,copper)
     box(b-.177,b-.143,bottom+.78,bottom+1.23,.069,.116,copper)
     if(b+.46<l){
      box(b+.19,b+.34,top-.64,top-.34,.0,.116,dark)
      box(b+.20,b+.33,top-.56,top-.43,.109,.13,sill)
     }
     box(a-.22,a-.16,top-.46,top,.0,.104,trim)
     box(b+.16,b+.22,top-.31,top,.0,.104,trim)
    }
   }else windowBay(face,a,b,bottom,top,r,framing,close)
   if(detail&&porch){
    if(level>0)balcony(face,left+.15,right-.15,y,t,trim,wall,close,r)
    else{
     box(left+.04,right-.04,-.035,.16,-.12,1.64,stone)
     box(left+.12,left+.31,.12,t,1.21,1.45,wall)
     box(right-.28,right-.11,.12,t,1.21,1.45,wall)
     if(levels===1)box(left,right,t-.43,t-.32,.04,1.62,trim)
    }
   }else if(close&&!car&&!entry&&r<.33){
    box(a-.09,b+.09,top+.02,top+.095,0,.56,trim)
   }
  }
  if(start<l)plane(start,l,lo,t,0,wall,.6,.87)
  if(detail&&level)box(0,l,y-.075,y+.052,0,.078,trim)
 }
 if(detail){
  box(.13,.21,-.3,high,.028,.112,trim)
  if(close&&l>7&&seed<.4&&!garage){
   // Compressor on a side bay. Keep its bracket below the sill.
   box(l-.99,l-.28,.27,.78,0,.4,cream)
   box(l-.92,l-.51,.31,.724,.4,.424,slats)
   box(l-1.04,l-.23,.18,.27,0,.45,dark)
  }
 }
}
export function commercial(face,{high,wall,trim,seed,detail}){
 const {length:l,box,plane}=face
 const bays=Math.max(1,Math.round(l/6.3)),span=l/bays
 const parapet=Math.min(1.25,high*.23)
 plane(0,l,-2,high,0,wall,.96,.59)
 if(l>3)for(let i=0;i<bays;i++){
  const a=i*span,b=a+span
  if(detail)box(a,a+.27,-.26,high,0,.18,stone)
  if(seed>.55&&high<10&&i%3===1){
   const h=Math.min(4.45,high-parapet-.25)
   plane(a+.63,b-.52,0,h,.035,slats)
   box(a+.56,b-.43,h,h+.18,.0,.6,trim)
  }else{
   const floors=Math.max(1,Math.round(high/3.9))
   for(let j=0;j<floors;j++){
    const y=j*(high-parapet)/floors
    const top=y+(high-parapet)/floors-.28
    plane(a+.42,b-.24,y+.58,top,.06,dark)
    plane(a+.5,b-.32,y+.65,top-.075,.075,[GLASS,noise(i+j*8),1,.22])
    if(detail)box(a+.4,b-.22,top,top+.085,.0,j===0?1.1:.42,trim)
   }
  }
 }
 plane(0,l,high-parapet,high,.09,cladding)
 box(0,l,high-parapet-.19,high-parapet,.0,.26,trim)
}
