// A small server for looking at the page here: the page in dist/ with the ground from data/world beside it.
//   node tools/serve.mjs [port]
import {createServer} from 'node:http'
import {createReadStream, existsSync, statSync} from 'node:fs'
import {dirname, extname, join, normalize} from 'node:path'
import {fileURLToPath} from 'node:url'
const root = join(dirname(fileURLToPath(import.meta.url)), '..'), TYPES = {'.html': 'text/html', '.json': 'application/json', '.js': 'text/javascript', '.webp': 'image/webp', '.jpg': 'image/jpeg'}
export function serve(port = 0, page = null) {
  return new Promise(done => { const s = createServer((q, r) => {
    const path = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, ''), file = path.includes('/world/') ? join(root, 'data', 'world', path.split('/world/')[1]) : path === '/' && page ? page : join(root, 'dist', path === '/' ? 'index.html' : path)
    if (!existsSync(file) || !statSync(file).isFile()) { r.writeHead(404); r.end(); return } r.writeHead(200, {'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store'}); createReadStream(file).pipe(r)
  }); s.listen(port, '127.0.0.1', () => done({url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close()})) })
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const {url} = await serve(+(process.argv[2] ?? 8080)); console.log(url) }
