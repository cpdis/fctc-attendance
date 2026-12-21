const categories=['Vegetation','Grass','Path surface','Houses','Road','Water','Other']
const offline=location.protocol==='file:',cacheKey='fctc-field-2026'
const view=$('view')
let kind,noticeTimer,saving=false,backend=false,opened=null
function send(data){
 view.contentWindow.postMessage({channel:'herdsman',...data},offline?'*':location.origin)
}
function notice(text,revert){
 clearTimeout(noticeTimer)
 $('message').firstElementChild.textContent=text
 $('undo').hidden=!revert;$('undo').onclick=revert||null
 $('message').hidden=false
 noticeTimer=setTimeout(()=>$('message').hidden=true,revert?9000:3600)
}
function selectedKind(value){
 kind=value
 for(const btn of $('kinds').children)btn.setAttribute('aria-pressed',String(btn.textContent===kind))
}
for(const category of categories){
 const b=document.createElement('button')
 b.type='button';b.textContent=category;b.onclick=()=>selectedKind(category)
 $('kinds').append(b)
}
function describe(){
 const loc=geo(draft)
 const dx=draft.x-draft.pose.x,dz=draft.z-draft.pose.z
 const angle=Math.atan2(dx,-dz)-draft.pose.heading
 const distance=Math.round(Math.hypot(dx,dz))
 const side=distance<3?'At your feet':Math.abs(Math.sin(angle))<.42?Math.cos(angle)>0?'Ahead':'Behind':Math.sin(angle)>0?'Right of view':'Left of view'
 $('tag').textContent=(draft.number?'#'+draft.number+' · ':'')+km(draft.pose.s)+' · '+side+(distance>=3?' · '+distance+' m':'')
 $('info').classList.remove('error')
 $('info').textContent=round(loc[1])+'°, '+round(loc[0])+'°'
}
function openPanel(which){
 if($('panel').hidden)restoreFocus=document.activeElement
 $('panel').hidden=false;$('records').hidden=which!=='records';$('editor').hidden=which!=='editor'
 $('panel').scrollTop=0;$('info').textContent=''
}
function closePanel(){
 if(saving)return
 $('panel').hidden=true;draft=null;opened=null
 setAction(action);pinNodes()
 if(restoreFocus?.isConnected)restoreFocus.focus({preventScroll:true})
}
$('close').onclick=$('cancel').onclick=closePanel
function edit(entry,pin){
 if(draft||!pose||saving)return
 send({action:'pause'})
 if(entry){
  opened=entry;draft={...entry}
  send({action:'seek',...entry.pose})
  follow(true)
 }else{
  const {s,x,z,yaw,pitch,heading}=pose
  draft={...pin,id:crypto.randomUUID(),version:0,text:'',kind:'Other',archived:false,pose:{s,x,z,yaw,pitch,heading}}
 }
 openPanel('editor')
 $('title').textContent=entry?'Note '+entry.number:'New note'
 $('archive').hidden=!entry
 $('text').value=draft.text
 selectedKind(draft.kind)
 describe();pinNodes();setAction('note')
 if(matchMedia('(pointer:fine)').matches)$('text').focus({preventScroll:true})
}
function displayList(){
 openPanel('records')
 $('tag').textContent='Herdsman Lake · 2026'
 $('title').textContent='Field notes'
 const list=$('entries')
 list.replaceChildren()
 const sorted=notes.filter(n=>!n.archived).sort((a,b)=>a.pose.s-b.pose.s)
 $('export').disabled=sorted.length===0
 if(!sorted.length){
  const p=document.createElement('p')
  p.textContent='Choose Add note, then tap anywhere on the map. Your pin and camera angle stay together.'
  list.append(p)
 }
 for(const n of sorted){
  const b=document.createElement('button'),small=document.createElement('small')
  small.textContent='#'+n.number+' · '+km(n.pose.s)+' · '+n.kind
  b.append(small,document.createTextNode(n.text))
  b.onclick=()=>edit(n);list.append(b)
 }
 $('status').textContent=offline?'This browser only':backend?'Saved on Mac':'Could not sync'
}
$('list').onclick=async()=>{
 if(draft)return notice('Save or cancel this note first.')
 if(!$('records').hidden&&!$('panel').hidden)return closePanel()
 send({action:'pause'})
 displayList();await refresh()
}
function update(rows){
 const changed=rows.length!==notes.length||rows.some((n,i)=>n.id!==notes[i].id||n.version!==notes[i].version)
 notes=rows;backend=true
 $('count').textContent=notes.filter(n=>!n.archived).length
 if(!draft&&!$('panel').hidden&&changed)displayList()
 else if(!draft)$('status').textContent=offline?'This browser only':'Saved on Mac'
 if(center)pinNodes()
}
async function refresh(){
 if(saving)return
 try{
  if(offline)return update(JSON.parse(localStorage.getItem(cacheKey)||'[]'))
  const res=await fetch('/field-notes',{cache:'no-store'})
  if(!res.ok)throw Error()
  const rows=await res.json()
  if(!saving)update(rows)
 }catch{
  backend=false;$('status').textContent='Could not sync'
  notice('Cannot load saved notes. Check the connection before editing.')
 }
}
async function storeNote(entry){
 if(saving)return
 saving=true;$('save').disabled=true;$('archive').disabled=true
 try{
  let saved
  if(offline){
   const rows=JSON.parse(localStorage.getItem(cacheKey)||'[]')
   if((rows.find(n=>n.id===entry.id)?.version||0)!==entry.version)throw Error('conflict')
   saved={...entry,version:entry.version+1,number:entry.number||rows.length+1}
   const updated=[...rows.filter(n=>n.id!==entry.id),saved]
   localStorage.setItem(cacheKey,JSON.stringify(updated))
   update(updated)
  }else{
   const r=await fetch('/field-notes',{method:'POST',headers:{'Content-Type':'application/json','X-Field-Notes':'1'},body:JSON.stringify(entry)})
   if(r.status===409)throw Error('conflict')
   if(!r.ok)throw Error()
   update(await r.json());saved=notes.find(n=>n.id===entry.id)
  }
  saving=false
  closePanel()
  if(saved.archived)notice('Note removed',()=>storeNote({...saved,archived:false}))
  else notice(offline?'Saved in this browser':'Note '+saved.number+' saved on your Mac')
 }catch(e){
  const error=e.message==='conflict'?'This note changed on another device. Copy your text and reopen the note.':'Could not save. Check the connection and try again.'
  if(draft){$('info').classList.add('error');$('info').textContent=error}
  else notice(error)
 }finally{
  saving=false;$('save').disabled=false;$('archive').disabled=false
 }
}
$('editor').onsubmit=e=>{
 e.preventDefault()
 const text=$('text').value.trim()
 if(!text){$('info').classList.add('error');$('info').textContent='Describe what should change.';return}
 storeNote({...draft,kind,text})
}
$('archive').onclick=()=>{if(opened)storeNote({...opened,archived:true})}
$('export').onclick=()=>{
 const data={type:'FeatureCollection',features:notes.filter(n=>!n.archived).map(({x,z,...n})=>({
  type:'Feature',id:n.id,geometry:{type:'Point',coordinates:geo({x,z})},
  properties:{...n,observer:geo(n.pose),metres:n.pose.s,viewDegrees:(n.pose.heading*180/Math.PI+360)%360}
 }))}
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/geo+json'}))
 const a=document.createElement('a');a.href=url;a.download='herdsman-field-notes.geojson';a.click()
 setTimeout(()=>URL.revokeObjectURL(url),20000)
}
addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!$('panel').hidden){closePanel();return}
 if(e.code==='Space'&&!e.repeat&&$('panel').hidden&&e.target.tagName!=='BUTTON'){e.preventDefault();send({action:'toggle'})}
})
addEventListener('message',e=>{
 if(e.source!==view.contentWindow||(e.origin!==location.origin&&!(location.protocol==='file:'&&e.origin==='null'))||e.data?.channel!=='lap')return
 const first=!pose
 pose=e.data
 if(first)size()
 $('place').textContent=pose.name;$('viewTag').textContent=pose.name
 $('dist').textContent=km(pose.s)
 $('run').href='WALK_URL#m'+Math.round(pose.s)
 mapping(first)
 if(draft&&opened&&Math.abs(pose.s-opened.pose.s)<.01){
  const [x,y]=point(draft.x,draft.z)
  if(x<12||x>W-12||y<45||y>H-38){
   setMode('plan');follow(false);recenter([draft.x,draft.z],zoom)
  }
 }
})
const params=new URLSearchParams(location.search)
if(params.get('map')==='streets')mode='plan'
if(params.get('map')==='lap')mode='all'
const initial=/^#m[0-9.]+$/.test(location.hash)?location.hash:'#m0'
// A comparison link can turn towards a facade on first load. The normal
// pose stream still owns the bearing, the map fan and saved annotations.
const look=Number(params.get('look'))
view.src='WALK_URL?survey=1'+(Number.isFinite(look)&&look?'&look='+look:'')+initial
addEventListener('hashchange',()=>{if(/^#m[0-9.]+$/.test(location.hash)&&!draft)send({action:'seek',s:Number(location.hash.slice(2))})})
addEventListener('focus',()=>{if(!draft)refresh()})
setAction('note');setMode(mode);toggleDistances(distances);refresh()
