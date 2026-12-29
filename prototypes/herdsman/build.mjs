// Bundles the lake into one HTML file. The result holds names and results, so dist/ stays out of git.
import {build, transform} from 'esbuild'
import {readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync} from 'node:fs'
import {basename, dirname, join, resolve} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
const here = dirname(fileURLToPath(import.meta.url)), at = (...p) => join(here, ...p)
const outdir = at('dist'); mkdirSync(outdir, {recursive: true})
await build({entryPoints: [at('tools/club.js')], bundle: true, platform: 'node', format: 'esm', outfile: at('dist/club.mjs'), nodePaths: [at('node_modules')], logLevel: 'warning'})
const club = (await import(pathToFileURL(at('dist/club.mjs')))).club(at('../../public/data/2026.csv'), 2026, '2026-10-14', [[at('../../public/data/2025.csv'), 2025]])
// What to call somebody in the page: src/story.js has the same rule.
const callOf = n => n.replace(/[^\p{L}\p{N} .'’-]/gu, '').trim() || n
// Club moments for Pop. They come from the group's own chat, so the file stays out of git.
const asides = existsSync(at('private/story.json')) ? readFileSync(at('private/story.json'), 'utf8') : '{}'
if (process.argv.includes('--club')) { console.log(JSON.stringify(club, null, 1)); process.exit() }
// The narrator can be swapped by a private script with the same exports. --pop builds the made-up one that is in git.
const teller = process.argv.includes('--pop') || !existsSync(at('private/story.js')) ? null : at('private/story.js')
// Anyone can read the source of the finished page. The private script has words of its own, so of the asides the page gets only what
// is left to use: who comes early, and the results on the signs. Pop's lines and the notes stay behind.
const told = !teller ? asides : JSON.stringify((({early, people = {}}) => ({early, people: Object.fromEntries(Object.entries(people).filter(([, p]) => p.results).map(([n, {results}]) => [n, {results}]))}))(JSON.parse(asides)))
const dev = process.argv.includes('--dev'), entry = dev ? 'dev' : 'main'
// Pictures and maps are most of the page. In the real one each goes in a script of its own, ahead of the program, so that the page
// can count them in as they arrive. `loaded.page` in src/progress.js hears of it.
const parts = [], part = (name, text) => { parts.push([name, text]); return `loaded.part[${JSON.stringify(name)}]` }
// The signs on the buildings carry real business names, so their picture is private too. Without it the boards are blank: see src/sets/signs.js.
const pictures = [...readdirSync(at('textures')).map(f => at('textures', f)), at('private/signs.webp')].filter(f => existsSync(f))
const embed = {name: 'embed', setup(b) {
  if (!dev) {
    b.onLoad({filter: /data\/\w+\.json$/}, a => ({contents: 'export default ' + part(basename(a.path), readFileSync(a.path, 'utf8'))}))
    b.onLoad({filter: /data\/\w+\.bin$/}, a => ({contents: `export default Uint8Array.from(atob(${part(basename(a.path), readFileSync(a.path).toString('base64'))}),c=>c.charCodeAt(0))`}))
    b.onLoad({filter: /src\/textures\.js$/}, () => ({contents: `export default {${pictures.map(f => `${JSON.stringify(basename(f, '.webp'))}:${part(basename(f), readFileSync(f).toString('base64'))}`).join()}}`}))
  }
  if (teller) b.onResolve({filter: /^\.\/story\.js$/}, () => ({path: teller}))
  b.onLoad({filter: /src\/textures\.js$/}, () => ({contents: 'export default ' + JSON.stringify(Object.fromEntries(pictures.map(f => [basename(f, '.webp'), readFileSync(f).toString('base64')])))}))
  // A worker travels inside the page as text: it has to work from a single file too.
  b.onResolve({filter: /\w+\.text\.js$/}, a => ({path: basename(a.path, '.text.js'), namespace: 'worker'}))
  b.onLoad({filter: /.*/, namespace: 'worker'}, async a => ({contents: 'export default ' + JSON.stringify((await build({entryPoints: [at('src', a.path + '.js')], bundle: true, write: false, minify: !dev, format: 'iife', target: 'es2022', logLevel: 'warning'})).outputFiles[0].text)}))
  b.onLoad({filter: /src\/club\.js$/}, () => ({contents: 'export default ' + JSON.stringify(club)}))
  b.onLoad({filter: /src\/asides\.js$/}, () => ({contents: 'export default ' + told}))
}}
const js = (await build({entryPoints: [at('src', entry + '.js')], bundle: true, write: false, minify: !dev, format: dev ? 'iife' : 'esm', target: 'es2022', loader: {'.json': 'text', '.bin': 'binary', '.css': 'text', '.woff2': 'base64', '.svg': 'text', '.webp': 'dataurl'}, plugins: [embed], logLevel: 'warning'})).outputFiles[0].text.replaceAll('</script', '<\\/script')
if (dev) writeFileSync(at('dist/dev.html'), `<!DOCTYPE html><meta charset="utf-8"><style>body{margin:0}canvas{display:block}</style><canvas></canvas>\n<script>${js}</script>\n`)
else {
  const quote = t => "'" + t.replace(/[\\'\n\r]/g, c => ({'\n': '\\n', '\r': '\\r'}[c] ?? '\\' + c)).replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--') + "'"
  // The names go in as buttons, so there is something to choose from while the rest is still on its way. main.js takes the choice over.
  const face = (family, weight, file) => `@font-face{font-family:"${family}";font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${readFileSync(resolve(at('node_modules/@fontsource'), file)).toString('base64')}) format("woff2")}`
  // For the tenth of a second before a typeface is ready its place is held by Arial, stretched to run as wide and stand as high, so that nothing moves when it comes.
  // In percent: size, ascent, descent, over a line of English set in both.
  const holds = {'National Park': [103.4, 99.6, 29], 'Parkly': [71.2, 133.4, 35.1], 'Parkly W': [87.2, 108.9, 28.7], 'Flyrail C': [72.6, 128.1, 37.2], 'Flyrail': [91.8, 101.3, 29.4], 'Flyrail W': [110.9, 83.9, 24.3]}
  const hold = family => { const [size, up, down] = holds[family]; return `@font-face{font-family:"${family} hold";src:local("Arial"),local("Roboto"),local("Liberation Sans");size-adjust:${size}%;ascent-override:${up}%;descent-override:${down}%;line-gap-override:0%}` }
  const fonts = hold('National Park') + face('National Park', 500, 'national-park/files/national-park-latin-500-normal.woff2') + face('National Park', 700, 'national-park/files/national-park-latin-700-normal.woff2') + face('Reenie Beanie', 400, 'reenie-beanie/files/reenie-beanie-latin-400-normal.woff2')
  // Two bought typefaces for the lettering, whose files may not be passed on. Without them --sign and --rail in src/style.css stay on National Park.
  const bought = {'Parkly C': 'Parkly-CondensedSoft', Parkly: 'Parkly-Soft', 'Parkly W': 'Parkly-WideSoft', 'Parkly XW': 'Parkly-ExtraWideSoft', 'Flyrail C': 'Flyrail-Condensed', Flyrail: 'Flyrail-Medium', 'Flyrail W': 'Flyrail-Wide'}, extra = Object.entries(bought).filter(([, f]) => existsSync(at('private/fonts', f + '.woff2')))
  const lettering = extra.length === Object.keys(bought).length ? extra.map(([family, f]) => face(family, '100 900', at('private/fonts', f + '.woff2'))).join('') + ['Parkly', 'Parkly W', 'Flyrail', 'Flyrail C', 'Flyrail W'].map(hold).join('') + `:root{${Object.entries({sign: 'Parkly', 'sign-w': 'Parkly W', rail: 'Flyrail', 'rail-c': 'Flyrail C', 'rail-w': 'Flyrail W'}).map(([k, f]) => `--${k}:"${f}","${f} hold","National Park",sans-serif`).join(';')};--caps:uppercase;--track:.035em}` : ''
  // What you see before the lake is up: the first picture of it, for a wide window and for a phone. The boards in it carry real names, so it is private as well.
  const stills = ['desk', 'phone', 'side'].map(n => at('private', `still-${n}.webp`)), still = stills.every(f => existsSync(f)) ? stills.map((f, i) => ['', '@media (max-width:819px) and (min-height:501px){', '@media (max-height:500px) and (orientation:landscape){'][i] + `#still{background-image:url(data:image/webp;base64,${readFileSync(f).toString('base64')})}` + (i ? '}' : '')).join('') : ''
  const names = club.people.map(p => `<button type="button" role="radio" aria-checked="false" onclick="loaded.pick=this.textContent;for(const b of this.parentNode.children)b.setAttribute('aria-checked',b===this)">${callOf(p.name)}</button>`).join('')
  const css = (await transform(readFileSync(at('src/style.css'), 'utf8'), {loader: 'css', minify: true})).code
  const bar = (await build({stdin: {contents: "import {bar} from './progress.js'; window.loaded = bar()", resolveDir: at('src')}, bundle: true, write: false, minify: true, format: 'iife', target: 'es2020', logLevel: 'warning'})).outputFiles[0].text.trim()
  const page = readFileSync(at('src/index.html'), 'utf8').replace('/* style */', () => css + still + fonts + lettering).replace('/* progress */', () => bar).replace('<!-- names -->', () => names), all = parts.reduce((s, p) => s + p[1].length, page.length + js.length); let sent = page.length
  parts.sort(([a], [b]) => a < b ? -1 : 1) // files are read in any order: the same source has to give the same page
  const tags = parts.map(([name, text]) => { sent += text.length; return `<script>loaded.part[${JSON.stringify(name)}]=${quote(text)};loaded.page(${sent},${all})</script>` }).join('\n')
  writeFileSync(at('dist/index.html'), page.replace('<!-- script -->', () => `${tags}\n<script type="module">${js}</script>`))
}
console.log(entry, ((parts.reduce((s, p) => s + p[1].length, js.length)) / 1e6).toFixed(2), 'MB, of which the program', (js.length / 1e6).toFixed(2))
