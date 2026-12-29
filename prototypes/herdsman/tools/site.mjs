// Lays the built page out for a website, at an address of its own: everything Vercel (or any other host for plain files) needs, in dist/site.
//   node build.mjs && node tools/site.mjs [--at=/2026wrapped] [--from=https://fctc.fun] [--open]
// Unless you say --open it asks search engines to stay away. What comes out holds names, results and bought typefaces: keep it in a private repository, never in this one.
import {createHash} from 'node:crypto'
import {cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
const root = fileURLToPath(new URL('..', import.meta.url)), option = (name, other) => process.argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? other
const at = '/' + option('at', '/2026wrapped').replace(/^\/+|\/+$/g, ''), from = option('from', 'https://fctc.fun').replace(/\/$/, ''), open = process.argv.includes('--open'), out = join(root, 'dist/site'), home = join(out, 'public', at)
rmSync(out, {recursive: true, force: true}); mkdirSync(join(home, 'world'), {recursive: true})

const tiles = readdirSync(join(root, 'data/world')).filter(f => /^r_-?\d+_-?\d+\.json$/.test(f)).sort(), sum = createHash('sha256')
for (const f of tiles) { const b = readFileSync(join(root, 'data/world', f)); sum.update(f).update(b); writeFileSync(join(home, 'world', f), b) }
const tag = '?v=' + sum.digest('hex').slice(0, 10), birds = readdirSync(join(root, 'data/world')).filter(f => /^b_\w+\.json$/.test(f)).sort(), sung = createHash('sha256') // a tag of their own, so that a new song does not make anybody fetch the ground again
for (const f of birds) { const b = readFileSync(join(root, 'data/world', f)); sung.update(f).update(b); writeFileSync(join(home, 'world', f), b) }

// The picture that a chat shows beside the link, and the icon on a phone's home screen. Both are private like the title's still: tools/card.mjs makes them.
const extra = ['card.jpg', 'icon.png'].filter(f => existsSync(join(root, 'private', f))); for (const f of extra) cpSync(join(root, 'private', f), join(home, f))
const card = extra.includes('card.jpg') && 'card.jpg?v=' + createHash('sha256').update(readFileSync(join(home, 'card.jpg'))).digest('hex').slice(0, 8) // chats keep a picture by its address, so a new one needs a new address
const page = readFileSync(join(root, 'dist/index.html'), 'utf8'), title = page.match(/<title>(.*?)<\/title>/)[1], about = 'Herdsman Lake at half past five in the morning. Eight kilometres then a cold brew.', head = [
  `<base href="${at}/">`, `<script>var TILES='${tag}',SONGS='?v=${sung.digest('hex').slice(0, 10)}'</script>`, `<meta name="description" content="${about}">`, `<link rel="canonical" href="${from}${at}">`, open ? '' : '<meta name="robots" content="noindex">',
  `<meta property="og:title" content="${title}">`, `<meta property="og:description" content="${about}">`, '<meta property="og:type" content="website">', `<meta property="og:url" content="${from}${at}">`,
  card ? `<meta property="og:image" content="${from}${at}/${card}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Runners from behind on a path between two stretches of Herdsman Lake, just before sunrise"><meta property="og:site_name" content="FCTC"><meta name="twitter:card" content="summary_large_image">` : '',
  '<link rel="icon" type="image/svg+xml" href="/favicon.svg">', extra.includes('icon.png') ? '<link rel="apple-touch-icon" href="icon.png">' : '',
  '<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent"><meta name="apple-mobile-web-app-title" content="The Lap">'].filter(Boolean).join('\n')
const search = /<meta name="claude:search"[^>]*>\n?/; if (!search.test(page)) throw new Error('src/index.html has changed: there is no place for the head of the site')
writeFileSync(join(home, 'index.html'), page.replace(search, () => head + '\n'))

// A page for each runner, only so that a chat shows their own sign beside the link. Whoever opens it goes on to the lap, in front of that sign: tools/cards.mjs, src/send.js.
const cards = existsSync(join(root, 'private/cards/list.json')) ? JSON.parse(readFileSync(join(root, 'private/cards/list.json'), 'utf8')) : [], safe = t => t.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
for (const {id, name, runs, km} of cards) {
  const b = readFileSync(join(root, 'private/cards', id + '.jpg')), v = createHash('sha256').update(b).digest('hex').slice(0, 8), what = safe(`${name}’s sign`), says = `${runs} run${runs === 1 ? '' : 's'}, ${km.toLocaleString('en-AU')} km. Their sign stands beside Herdsman Lake, on the Wednesday lap.`; mkdirSync(join(home, id)); writeFileSync(join(home, id, 'card.jpg'), b)
  writeFileSync(join(home, id, 'index.html'), `<!DOCTYPE html><html lang="en-AU"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${what}</title><meta name="robots" content="noindex"><meta name="description" content="${says}">
<meta property="og:title" content="${what}"><meta property="og:description" content="${says}"><meta property="og:type" content="website"><meta property="og:url" content="${from}${at}/${id}"><meta property="og:site_name" content="FCTC"><meta property="og:image" content="${from}${at}/${id}/card.jpg?v=${v}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1000"><meta property="og:image:height" content="525"><meta property="og:image:alt" content="${what}, a timber board beside the path"><meta name="twitter:card" content="summary_large_image">
<style>html{background:#11140f;color:#f0e6d0;font:18px sans-serif}a{color:inherit}</style><script>location.replace('${at}#${id}')</script><meta http-equiv="refresh" content="1;url=${at}#${id}"></head><body><p><a href="${at}#${id}">${what}</a></p></body></html>\n`)
}

const always = [{key: 'X-Content-Type-Options', value: 'nosniff'}, ...open ? [] : [{key: 'X-Robots-Tag', value: 'noindex'}]]
writeFileSync(join(out, 'vercel.json'), JSON.stringify({$schema: 'https://openapi.vercel.sh/vercel.json', framework: null, buildCommand: null, installCommand: null, outputDirectory: 'public',
  headers: [{source: '/(.*)', headers: always}, {source: `${at}/world/(.*)`, headers: [{key: 'Cache-Control', value: 'public, max-age=31536000, immutable'}]}],
  redirects: [{source: '/', destination: from + at, permanent: false}]}, null, 2) + '\n')
writeFileSync(join(out, 'README.md'), `# ${title}\n\nThe finished page, as it stands at ${from}${at}. Nothing here is written by hand: it comes from \`prototypes/herdsman\` in fctc-attendance, by \`node build.mjs && node tools/site.mjs --open\`.\nIt holds names, results and bought typefaces, so this repository stays private.\n`)
console.log(`${out}: ${from}${at}, ${open ? 'open to search engines' : 'not for search engines'}, ${tiles.length} squares of ground ${tag}, ${birds.length} kinds of bird, ${cards.length} signs to send, ${extra.length ? 'with ' + extra.join(' and ') : 'without a picture for the link: node tools/card.mjs'}`)
