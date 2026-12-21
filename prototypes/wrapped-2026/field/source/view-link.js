// The walk sends the real camera, including the special bridge framing.
// Commands only come from the containing review page on this origin.
export function viewLink(command){
 if(window===parent||new URLSearchParams(location.search).get('survey')!=='1')return null
 document.documentElement.classList.add('survey')
 addEventListener('message',e=>{
  if(e.source!==parent||(e.origin!==location.origin&&!(location.protocol==='file:'&&e.origin==='null'))||e.data?.channel!=='herdsman')return
  command(e.data)
 })
 return pose=>parent.postMessage({channel:'lap',...pose},location.protocol==='file:'?'*':location.origin)
}
