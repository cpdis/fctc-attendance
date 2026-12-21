import {atlas} from './locator.js'
import {track} from './track.js'

// Draw the static map once. Only the arrow moves as the camera turns.
export function minimap(jump,wake){
 const mini=document.createElement('button')
 const options=new URLSearchParams(location.search)
 const variant=['dial','line','lake'].find(v=>v===options.get('mini'))||'line'
 mini.setAttribute('aria-expanded','false');mini.id='mini';mini.className='map-'+variant;mini.setAttribute('aria-label','Enlarge route map')
 const route=track.map(([,x,z])=>[x,z])
 const line=pts=>pts.map(([x,z])=>[Math.round(x),Math.round(z)].join(',')).join(' ')
 const water=atlas.lakes.map(l=>'<polygon points="'+line(l)+'"/>').join('')
 const roads=atlas.roads.map(l=>'<polyline points="'+line(l)+'"/>').join('')
 const asset='<svg viewBox="-495 -1600 3200 3200" aria-hidden="true"><g class="base"><g fill="#317779">'+water+'</g><g fill="none" stroke="#abb092" stroke-width="25">'+roads+'</g></g>'+
 '<polyline class="rim" points="'+line(route)+'"/><polyline class="trail" points="'+line(route)+'"/>'+
 '<path class="north" d="M-256 -1070l56 -188 56 188-56 -39z"/><g class="dot"><circle r="220"/><path d="M0 -204 157 133 0 65 -157 133Z"/></g></svg>'
 mini.innerHTML=asset
 document.getElementById('hud').append(mini)
 const arrow=mini.querySelector('.dot')
 let expanded=false
 function expand(on){
  if(on===expanded)return
  expanded=on
  mini.classList.toggle('large',on)
  mini.setAttribute('aria-expanded',on)
  mini.setAttribute('aria-label',on?'Choose a point on the trail or close the map':'Enlarge route map')
 }
 mini.onclick=e=>{
  if(!mini.classList.contains('large'))return expand(true)
  if(e.detail){
   const rect=mini.querySelector('svg').getBoundingClientRect()
   const x=(e.clientX-rect.left)*3200/rect.width-495,z=(e.clientY-rect.top)*3200/rect.height-1600
   let least=181,best
   for(let i=1;i<track.length;i++){
    const [m,u,v]=track[i-1],[n,a,b]=track[i],dx=a-u,dz=b-v
    const f=Math.min(1,Math.max(0,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz||1)))
    const d=Math.hypot(x-u-dx*f,z-v-dz*f)
    if(d<least){least=d;best=m+f*(n-m)}
   }
   if(best!==undefined){jump(best);wake()}
  }
  expand(false)
 }
 addEventListener('pointerdown',e=>{if(!mini.contains(e.target))expand(false)})
 addEventListener('keydown',e=>{if(e.key==='Escape')expand(false)})
 return (p,dir,show=true)=>{
  if(!show){expand(false);return}
  arrow.setAttribute('transform','translate('+p.x+' '+p.z+') rotate('+Math.atan2(dir.x,-dir.z)*180/Math.PI+')')
 }
}
