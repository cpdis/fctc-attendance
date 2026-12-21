import {year} from './year.js'
const $=id=>document.getElementById(id)
const choices=['Story','Year','Wednesdays']
const details={
 Runner7:{
  story:'{{opening}}',
  year:'{{firstYear}}',
  lake:'{{firstLake}}'
 },
 Runner8:{
  story:'{{answer}}',
  year:'{{secondYear}}',
  lake:'{{secondLake}}'
 }
}
const format=x=>x.toLocaleString('en-AU',{minimumFractionDigits:2})
// Count only the first runner’s starts when showing the shared weeks.
const overlap=[...year.Runner8.weeks].filter((_,i)=>year.Runner7.weeks[i]==='1')
const shared=overlap.filter(x=>x==='1').length
const link=$('overlap')
const marks=document.createElement('div')
marks.setAttribute('aria-hidden','true')
for(const present of overlap){
 const tick=document.createElement('i')
 if(present==='0')tick.className='missing'
 marks.append(tick)
}
const caption=document.createElement('strong')
caption.textContent=shared+' of '+overlap.length+' Wednesdays'
const missing=document.createElement('span')
missing.textContent='Missed 30 Sep'
link.append(marks,caption,missing)
let person,memory
function panel(n){
 const r=year[person],copy=details[person]||r
 $('clues').hidden=n!==0||person!=='Runner7'
 link.hidden=n!==0||person!=='Runner8'
 const el=$('pageText'),graph=$('graph')
 const tabs=[...$('chapters').children]
 tabs.forEach((button,i)=>button.setAttribute('aria-pressed',n===i))
 graph.replaceChildren()
 graph.className=['intro','calendar','wed'][n]
 graph.removeAttribute('aria-label')
 if(n)graph.setAttribute('role',n===1?'group':'img')
 else graph.removeAttribute('role')
 $('numbers').textContent=[r.runs+(r.runs===1?' run':' runs')+' · '+format(r.km)+' km',r.runs+(r.runs===1?' run':' runs')+' · '+r.venues+(r.venues===1?' meeting place':' meeting places'),r.wed+' of 46 · '+format(r.lakeKm)+' km'][n]
 const reveal=memory==='first'?'{{revealFirst}}':
  '{{revealApart}}'
 el.textContent=[memory?reveal:copy.story,copy.year,copy.lake][n]
 if(n===1){
  graph.setAttribute('aria-label','January to December. Runs by month, '+r.monthly.join(', '))
  graph.innerHTML=r.monthly.map((count,i)=>'<button aria-label="'+r.months[i][0]+', '+count+' runs" aria-pressed="false"><small>'+count+'</small><i style="height:'+count*2.2+'px"></i><small>'+'JFMAMJJASOND'[i]+'</small></button>').join('')
 }
 if(n===1)Array.from(graph.children).forEach((btn,i)=>{
  btn.onclick=()=>{
   const selected=btn.getAttribute('aria-pressed')!=='true'
   for(const b of graph.children)b.setAttribute('aria-pressed','false')
   btn.setAttribute('aria-pressed',selected)
   const [month,km,day,venue,longest]=r.months[i]
   if(selected&&!r.monthly[i]){
    el.textContent='No FCTC starts in '+month+'.'
    return
   }
   el.textContent=selected&&r.monthly[i]===1?month+' brought one run of '+format(km)+' km from '+venue+' on '+day+' '+month+'.':selected?month+' brought '+r.monthly[i]+' runs and '+format(km)+' km. The longest was '+format(longest)+' km from '+venue+' on '+day+' '+month+'.':copy.year
  }
 })
 if(n===2){
  graph.setAttribute('aria-label',r.wed+' of '+r.weeks.length+' Filament Wednesdays, in order. Pink marks a start.')
  graph.innerHTML=r.weeks.split('').map(m=>'<i class="'+(m==='1'?'att':'')+'"></i>').join('')
 }
 $('story').scrollTop=0
}
choices.forEach((title,i)=>{
 const b=document.createElement('button')
 b.textContent=title;b.onclick=()=>panel(i)
 $('chapters').append(b)
})
export function meet(r,choice){
 memory=choice
 person=r.label
 $('runner').textContent=person
 $('stopNumber').textContent=String(r.id).padStart(2,'0')+' / '+Object.keys(year).length
 panel(0)
}
export function trailLine(s,mode){
 if(s<1794||s>2058)return ''
 if(mode==='first'){
  if(s<1899)return '{{firstClue}}'
  if(s<1989)return '{{distanceClue}}'
  return '{{sharedClue}}'
 }
 if(s<1899)return '{{gapClue}}'
 if(s<1989)return '{{missedClue}}'
 return '{{returnClue}}'
}
