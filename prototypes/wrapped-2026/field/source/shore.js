import {offset,nearest} from './land.js'
import {groundAt} from './banks.js'
import {occlude} from './shade.js'
import {heights} from './heights.js'
import {Color} from './three.module.js'

// The measured bands describe crowns. An overhanging canopy can reach several
// metres beyond the root. Seat the stems on the modelled waterline instead
// of interpreting a high pixel as a trunk. Preserve the opening between groves.
const choice=new URLSearchParams(location.search).get('bank')
const tier=choice==='open'?0:choice==='groves'?1:2
export function lakeEdge(forms,bark,leaves,place){
 // Local seed for each cross section keeps the same trees in all three trials.
 function stand(s,d,height,rank){
  if(rank>tier)return
  const root=offset(s,-d)
  const [,bank]=nearest(root.x,root.z)
  if(bank> -3.4)return
  // Below the rushes, root the tree in the shallows. Keep its base submerged.
  root.y=Math.max(-1.26,groundAt(root.x,root.z)-.06)
  const k=Math.floor(s*13.41)
  const [stem,crown]=forms[k%forms.length][0]
  if(!crown.boundingBox)crown.computeBoundingBox()
  const sy=(height+.25)/crown.boundingBox.max.y
  const sx=Math.min(sy*(.79+.1*(k%4)),(-bank-1.95)/4.95)
  const angle=2.398*k
  const grey=.85+.12*(k%5)
  place(stem,bark,root,angle,sx,sy,new Color().setScalar(grey),true)
  place(crown,leaves,root,angle,sx,sy,new Color().setRGB(.66,.74,.77).multiplyScalar(.78+.09*(k%6)),true)
  occlude(root.x,root.z,1.52*sx,.74)
  occlude(root.x,root.z,3.2*sx,.36)
 }
 for(const [s,edge,middle,outer] of heights){
  if(s<1912||s>2052||Math.max(middle,outer)<6)continue
  const rank=s%12===0?0:s%8===0?1:2
  const stagger=Math.sin(s*7.4)
  stand(s+.93*stagger,7.45+stagger,Math.max(middle,outer*.96)+.58*stagger,rank)
  if(edge>=3&&s<1950&&s%12===8)
   stand(s+1.7,4.6+.46*stagger,Math.max(4.7,middle*.85),1)
 }
 // The densest option tests a second row of trunks by the rushes.
 stand(1932.3,3.94,6.9,2)
 stand(1946.1,4.2,6.3,2)
 stand(2019.2,4.85,7.4,2)
 // The runner remembers a few closer paperbarks. These two outlying
 // stems are interpretations, separate from the height samples.
 stand(1954.5,5.1,5.6,1)
 stand(1989.2,6,5.1,1)
}
