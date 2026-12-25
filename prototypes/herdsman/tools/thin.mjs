// Writes data/fewer.bin: which corners of each body and head are enough from a few metres off. Run it again after tools/people.py.
//   node tools/thin.mjs
import {MeshoptEncoder as E, MeshoptSimplifier as S} from 'meshoptimizer'
import {unzlibSync, zlibSync} from 'fflate'
import {readFileSync, writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const at = f => fileURLToPath(new URL('../data/' + f, import.meta.url)), bin = readFileSync(at('people.bin')), n = bin.readUInt32LE(0), meta = JSON.parse(bin.subarray(4, 4 + n)), z = unzlibSync(bin.subarray(4 + n)), out = new ArrayBuffer(meta.size); let i = 0
for (const [o, type, n, k, c, step, mode] of meta.blobs) { // the same as in src/people.js
  const A = new [Int8Array, Uint8Array, Int16Array, Uint16Array][type](out, o, n * k * c), all = n * k, wide = A.BYTES_PER_ELEMENT
  for (let x = 0; x < c; x++, i += all * wide) for (let r = 0, s = i; r < k; r++) for (let j = 0; j < n; j++, s++) A[(j * k + r) * c + x] = wide === 2 ? z[s] | z[s + all] << 8 : z[s]
  if (mode === 1) { const row = k * c; for (let e = c; e < A.length; e++) if (k === 1 || e % row >= c) A[e] += A[e - c] }
  if (mode === 2) { let newest = 0; for (let e = 0; e < A.length; e++) { const back = A[e]; A[e] = newest - back; if (!back) newest++ } }
  if (step > 1) for (let e = 0; e < A.length; e++) A[e] *= step
}
await S.ready; await E.ready; const sizes = {}, parts = []; let total = 0
for (const [kind, list] of [['people', meta.people], ['heads', meta.heads]]) for (const [name, m] of Object.entries(list)) {
  const v = m.verts, P = Float32Array.from(new Int16Array(out, m.position, v * 3), q => q * 1e-4), N = new Int8Array(out, m.normal, v * 4), T = new Uint8Array(out, m.tone, v * 2), I = Uint32Array.from(new Uint16Array(out, m.indices, m.index)), A = new Float32Array(v * 4); for (let j = 0; j < v; j++) { for (let c = 0; c < 3; c++) A[j * 4 + c] = N[j * 4 + c] / 127; A[j * 4 + 3] = T[j * 2] }
  const [small, off] = S.simplifyWithAttributes(I, P, 3, A, 4, [.3, .3, .3, 1], null, Math.round(m.index * (kind === 'people' ? .30 : .24) / 3) * 3, .02, ['LockBorder']); sizes[name] = small.length; console.log(kind, name, m.index / 3, '->', small.length / 3, 'off by', (off * 1000).toFixed(1), 'thousandths'); parts.push(Uint16Array.from(small)); total += small.length
}
// Kept as differences between neighbours, low bytes and high bytes apart, which packs best.
const all = new Uint16Array(total); let o = 0; for (const p of parts) { all.set(p, o); o += p.length } const d = new Uint8Array(total * 2); for (let k = 0, was = 0; k < total; k++) { const e = all[k] - was & 65535; was = all[k]; d[k] = e & 255; d[k + total] = e >> 8 }
const head = Buffer.from(JSON.stringify(sizes)), first = Buffer.alloc(4); first.writeUInt32LE(head.length); const file = Buffer.concat([first, head, zlibSync(d, {level: 9})]); writeFileSync(at('fewer.bin'), file); console.log(file.length, 'bytes')
