// Bundles the stretch into one HTML file. The result holds names and results, so dist/ stays out of git.
import {build} from 'esbuild'
import {readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync} from 'node:fs'
import {dirname, join} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
const here = dirname(fileURLToPath(import.meta.url)), at = (...p) => join(here, ...p)
const outdir = at('dist'); mkdirSync(outdir, {recursive: true})
await build({entryPoints: [at('tools/club.js')], bundle: true, platform: 'node', format: 'esm', outfile: at('dist/club.mjs'), nodePaths: [at('node_modules')], logLevel: 'warning'})
const club = (await import(pathToFileURL(at('dist/club.mjs')))).club(at('../../public/data/2026.csv'), 2026, '2026-10-14', [[at('../../public/data/2025.csv'), 2025]])
// Club moments for Pop. They come from the group's own chat, so the file stays out of git.
const asides = existsSync(at('private/story.json')) ? readFileSync(at('private/story.json'), 'utf8') : '{}'
if (process.argv.includes('--club')) { console.log(JSON.stringify(club, null, 1)); process.exit() }
// The narrator can be swapped by a private script with the same exports. --pop builds the made-up one that is in git.
const teller = process.argv.includes('--pop') || !existsSync(at('private/story.js')) ? null : at('private/story.js')
const embed = {name: 'embed', setup(b) {
  if (teller) b.onResolve({filter: /^\.\/story\.js$/}, () => ({path: teller}))
  b.onLoad({filter: /src\/textures\.js$/}, () => ({contents: 'export default ' + JSON.stringify(Object.fromEntries(readdirSync(at('textures')).map(f => [f.replace('.webp', ''), readFileSync(at('textures', f)).toString('base64')])))}))
  b.onLoad({filter: /src\/club\.js$/}, () => ({contents: 'export default ' + JSON.stringify(club)}))
  b.onLoad({filter: /src\/asides\.js$/}, () => ({contents: 'export default ' + asides}))
}}
const dev = process.argv.includes('--dev'), entry = dev ? 'dev' : 'main'
const js = (await build({entryPoints: [at('src', entry + '.js')], bundle: true, write: false, minify: !dev, format: dev ? 'iife' : 'esm', target: 'es2022', loader: {'.json': 'text', '.bin': 'binary', '.css': 'text', '.woff2': 'base64', '.svg': 'text'}, plugins: [embed], logLevel: 'warning'})).outputFiles[0].text.replaceAll('</script', '<\\/script')
const page = dev ? '<!DOCTYPE html><meta charset="utf-8"><style>body{margin:0}canvas{display:block}</style><canvas></canvas>' : readFileSync(at('src/index.html'), 'utf8')
writeFileSync(at('dist', dev ? 'dev.html' : 'index.html'), page.replace('<!-- script -->\n</body>\n</html>\n', '') + '\n<script' + (dev ? '' : ' type="module"') + '>' + js + '</script>\n' + (dev ? '' : '</body>\n</html>\n'))
console.log(entry, (js.length / 1e6).toFixed(2), 'MB')
