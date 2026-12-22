// Thins the meshes that tools/people.py sends in, keeping texture and shading attributes in step.
import {MeshoptSimplifier as S} from 'meshoptimizer'
let s = ''; for await (const c of process.stdin) s += c
await S.ready; S.useExperimentalFeatures = true
console.log(JSON.stringify(JSON.parse(s).map(({p, a, i, n}) => {
  const idx = new Uint32Array(i); if (!n || n * 3 >= idx.length) return i
  const [out] = S.simplifyWithAttributes(idx, new Float32Array(p), 3, new Float32Array(a), 5, [1.2, 1.2, .25, .25, .25], null, n * 3, .05, []); return [...out]
})))
