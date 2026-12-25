// Thins the meshes that tools/people.py sends in, keeping texture and shading attributes in step.
import {MeshoptEncoder as E, MeshoptSimplifier as S} from 'meshoptimizer'
// Triangles that share corners go next to each other, which is quicker to draw and packs smaller.
const inOrder = i => { const o = new Uint32Array(i), [remap, n] = E.reorderMesh(o, true, true), back = new Uint32Array(n); remap.forEach((to, from) => { if (to < n) back[to] = from }); return Array.from(o, v => back[v]) }
let s = ''; for await (const c of process.stdin) s += c
await S.ready; await E.ready; S.useExperimentalFeatures = true
console.log(JSON.stringify(JSON.parse(s).map(({p, a, i, n, lock}) => {
  const idx = new Uint32Array(i); if (!n || n * 3 >= idx.length) return inOrder(idx)
  const [out] = S.simplifyWithAttributes(idx, new Float32Array(p), 3, new Float32Array(a), 5, [1.2, 1.2, .25, .25, .25], null, n * 3, .05, lock ? ['LockBorder'] : []); return inOrder(out)
})))
