// A bare viewer for checking the scene against photographs.
import * as THREE from 'three'
window.THREE = THREE
import {createScene} from './scene.js'
import {looks} from './story.js'
window.looks = looks
const canvas = document.querySelector('canvas')
window.ready = createScene(canvas).then(async w => { await w.show(new URLSearchParams(location.search).get('stretch') || window.stretch || 'woods'); window.world = w; w.signs.forEach(g => g.set(null)); window.look = (x, y, z, yaw, pitch = 0, fov = 62) => { w.camera.fov = fov; w.camera.position.set(x, y, z); w.aim(yaw * Math.PI / 180, pitch * Math.PI / 180); w.settle(); return w.stats() } })
// Same place at the end of the day, when the photographs were taken.
window.evening = (az, alt) => { const r = Math.PI / 180, U = world.U; U.sun.value.set(Math.sin(az * r) * Math.cos(alt * r), Math.sin(alt * r), -Math.cos(az * r) * Math.cos(alt * r)); U.sunMap.value = 0 }
window.mirror = () => { const {renderer, target} = world, w = target.width, h = target.height, c = new Float32Array(w * h * 4); renderer.readRenderTargetPixels(target, 0, 0, w, h, c); const k = document.createElement('canvas'); k.width = w; k.height = h; const g = k.getContext('2d'), im = g.createImageData(w, h); for (let i = 0; i < c.length; i++) im.data[i] = Math.min(255, c[i] * 255); g.putImageData(im, 0, 0); return k.toDataURL('image/jpeg') }
window.count = () => { const o = {}; world.scene.traverse(m => { if (!m.isMesh || !m.visible) return; const g = m.geometry, n = g.isInstancedBufferGeometry ? 'plants' : 'fixed'; o[n] = (o[n] ?? 0) + Math.min(g.index?.count ?? g.attributes.position.count, g.drawRange.count) / 3 * (g.instanceCount ?? 1) }); return o }
window.sunOnly = () => { for (const k of ['zenith', 'horizon', 'glow']) world.U[k].value.set(0, 0, 0) }
window.only = k => { world.forest.trees = world.forest.trees.filter(t => t.k === k).slice(0, 1).map(t => ({...t, x: 34, z: -8, y: 1, h: 9.6, s: 1, rot: 0})) }
