import {soundtrack} from '../../field/source/sound.js'
import assert from 'node:assert/strict'
// Simulate two slow starts. A user can tap off and on again while the
// browser is waiting for an audio device. No real sound plays in this test.
let ctx
const pending=[],timers=new Set()
const gain={setTargetAtTime(){},setValueAtTime(){}}
const node=()=>({gain,pan:{},playbackRate:{},connect(next){return next},start(){}})
globalThis.AudioContext=class{
 constructor(){ctx=this;this.sampleRate=8000;this.currentTime=0;this.state='suspended'}
 resume(){return new Promise(resolve=>pending.push(()=>{this.state='running';resolve()}))}
 async suspend(){this.state='suspended'}
 createBuffer(_,n){return {getChannelData:()=>new Float32Array(n)}}
 createGain(){return node()}
 createStereoPanner(){return node()}
 createBufferSource(){return node()}
}
globalThis.setInterval=fn=>{timers.add(fn);return fn}
globalThis.clearInterval=fn=>timers.delete(fn)
const button={setAttribute(k,v){this[k]=v}}
const audio=soundtrack(button,1862.52)
const a=button.onclick()
audio.off()
const b=button.onclick()
pending[0]();pending[1]()
await Promise.all([a,b])
const enabled=button['aria-pressed'],running=timers.size
audio.off()
await new Promise(resolve=>setTimeout(resolve,155))
console.log('sound enabled',enabled,'timers',running,'after mute',timers.size,ctx.state)
assert.equal(enabled,'true')
assert.equal(running,1)
assert.equal(timers.size,0)
assert.equal(ctx.state,'suspended')
const c=button.onclick()
audio.off()
await new Promise(resolve=>setTimeout(resolve,140))
pending[2]()
await c
await new Promise(resolve=>setTimeout(resolve,120))
assert.equal(ctx.state,'suspended')
assert.equal(timers.size,0)
console.log('PASS cancelled resume stays muted')
