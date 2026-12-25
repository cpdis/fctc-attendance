// The pictures the page paints for itself, as textures. They are painted in a worker while the lettering is read and the ground is fetched, so the page
// has them when it comes to building with them. A browser that cannot draw in a worker paints them here.
import * as THREE from 'three'
import {PICTURES, photo} from './paint.js'
import textures from './textures.js'
import work from './painter.text.js'

// How each is laid on: does it repeat upward too, how sharp at a slant, and is it in colours as a screen has them.
const HOW = {atlas: [null, 4, true], lawn: [false, 4], rough: [false, 4], long: [false, 4], above: [true, 8], floor: [true, 4], track: [true, 6]}
let under = null
/** Starts on them. Ask as early as you can. Each name gives a promise of its texture. */
export function pictures(size) {
  if (under?.size === size) return under.out
  const out = {}, done = {}, left = new Set(Object.keys(PICTURES)); for (const name of left) out[name] = new Promise(r => { done[name] = r }); under = {size, out}
  const have = (name, {px, w, h, ...more}) => {
    if (!left.delete(name)) return; const [up, slant, colour] = HOW[name], t = new THREE.DataTexture(px, w, h, THREE.RGBAFormat); Object.assign(t.userData, more); if (up !== null) { t.wrapS = THREE.RepeatWrapping; t.wrapT = up ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping }
    if (colour) t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = slant; t.needsUpdate = true; done[name](t)
  }
  const here = async () => { const q = {size, litter: await photo(textures.litter), sand: await photo(textures.sand)}; for (const name of [...left]) { have(name, PICTURES[name](q)); await new Promise(r => setTimeout(r, 0)) } }
  try {
    if (typeof OffscreenCanvas === 'undefined') throw 0; const w = new Worker(URL.createObjectURL(new Blob([work], {type: 'text/javascript'}))), end = () => { w.terminate(); here() }
    w.onerror = end; w.onmessage = ({data: {name, p, lost}}) => { if (lost) return end(); have(name, p); if (!left.size) w.terminate() }; w.postMessage({size, litter: textures.litter, sand: textures.sand})
  } catch { here() }
  return out
}
