import {kit,art,label,dark} from './kit.js'
const pink='#f98098',paper='#fff4dd',ink='#181d21'
const {runs,visits,km,people,guests}=window.season
const decimal=n=>n.toLocaleString('en-AU',{minimumFractionDigits:2,maximumFractionDigits:2})
const stats=[[String(runs),'CLUB RUNS'],[visits.toLocaleString('en-AU'),'VISITS'],[decimal(km),'KM']]
export function board(){
 const k=kit('Overhead board'),{box,rod,sign}=k
 for(const x of [-1.31,1.31])rod([x,3.27,-5.73],[x,5.53,-5.73],.017)
 box(0,2.683,-5.73,3.27,1.223,.107,dark,undefined,.11)
 sign(0,2.683,-5.67,3.206,1.164,art(1536,560,(g,w,h)=>{
  g.fillStyle=ink;g.fillRect(0,0,w,h)
  label(g,'FCTC   /   2026',56,101,73,pink,'Display',520,'left')
  label(g,'TO 14 DEC',w-51,99,44,paper,'Mono',420,'right')
  g.fillStyle='#b2aa91';g.fillRect(56,138,w-112,3)
  stats.forEach(([n,t],i)=>{
   const x=[231,662,1184][i]
   g.fillStyle='#252b30';g.fillRect(x-(i===2?278:181),178,i===2?556:362,225)
   label(g,n,x,372,178,paper,'Display',i===2?530:348)
   g.fillStyle='#1d1a18';g.fillRect(x-(i===2?278:181),284,i===2?556:362,3)
   label(g,t,x,484,47,pink,'Mono')
  })
 }),0,.11)
 return k.done()
}
export function directory($,jumpTo){
 const search=$('search'),dialog=$('results'),list=$('rows')
 const viewport=window.visualViewport
 function fit(){
  if(!dialog.open)return
  // A pinch reduces CSS pixels without reducing the available screen.
  // Retain the full layout so zooming and panning can reach the totals.
  const {clientHeight,clientWidth}=document.documentElement
  const height=viewport?Math.min(clientHeight,viewport.height*viewport.scale):clientHeight
  const raised=height<clientHeight-12
  dialog.classList.toggle('raised',raised)
  // Safari leaves the layout viewport tall when its keyboard opens.
  // The short-window CSS alone would leave only a table heading visible.
  const compact=raised?height<560:height<390&&(clientWidth<530||height<300)
  dialog.classList.toggle('compact',compact)
  dialog.style.setProperty('--available',height-14+'px')
  dialog.style.setProperty('--body',height-21+'px')
  const top=viewport?.scale===1?viewport.offsetTop:0
  dialog.style.setProperty('--top',top+7+'px')
 }
 viewport?.addEventListener('resize',fit)
 viewport?.addEventListener('scroll',fit)
 addEventListener('resize',fit)
 const entries=Object.entries(people).sort(([a],[b])=>a.localeCompare(b))
 const show=()=>{
  const q=search.value.trim().toLowerCase()
  list.replaceChildren()
  const found=entries.filter(([name])=>name.toLowerCase().includes(q))
  for(const [name,p] of found){
   const tr=document.createElement('tr')
   for(const text of [name,p.runs,decimal(p.km),p.wed]){
    const td=tr.insertCell()
    if(text===name&&p.marker){
     const b=document.createElement('button')
     b.textContent=name+' ↗︎';b.setAttribute('aria-label','Visit '+name+' at marker '+p.marker)
     b.onclick=()=>{dialog.close();jumpTo(p.marker)}
     td.append(b)
    }else td.textContent=text
   }
   list.append(tr)
  }
  $('count').textContent=found.length===entries.length?entries.length+' runners':found.length+' of '+entries.length
  $('empty').hidden=!!found.length
  $('scroll').scrollTop=0
 }
 $('summary').innerHTML=stats.map(([v,l])=>'<div>'+v+'<small>'+l+'</small></div>').join('')
 $('guest').textContent='Visits and kilometres include '+guests+' guest visits.'
 search.oninput=show
 $('dismiss').onclick=()=>dialog.close()
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()})
 dialog.addEventListener('close',()=>{
  if(document.activeElement===document.body&&!$('club-controls').hidden&&!$('hud').hidden)$('warehouse').focus({preventScroll:true})
 })
 return ()=>{
  search.value='';show()
  if(!$('hud').hidden)$('warehouse').focus({preventScroll:true})
  dialog.showModal();fit();$('dismiss').focus({preventScroll:true})
 }
}
