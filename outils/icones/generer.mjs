// Dessine l'icône et l'écran de lancement, puis remplace toutes les tailles
// demandées par iOS et Android. À relancer si le logo change :
//   node outils/icones/generer.mjs        (demande playwright)
import { chromium } from 'playwright'
import { execSync } from 'node:child_process'
import { writeFileSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const RACINE = process.env.RACINE ?? fileURLToPath(new URL('../../', import.meta.url))
const CONTOUR = 'M50 2.5a46 15.5 0 1 0 0 31a46 15.5 0 1 0 0-31Z M50 5.2a40.5 10.8 0 1 1 0 21.6a40.5 10.8 0 1 1 0-21.6Z'
const DEFS = `<defs>
  <linearGradient id="h" x1="0" y1="0" x2="1" y2="0.35"><stop offset="0" stop-color="#F5C04A"/><stop offset=".38" stop-color="#FFF6DC"/><stop offset=".62" stop-color="#FFFFFF"/><stop offset="1" stop-color="#A9D8FF"/></linearGradient>
  <linearGradient id="c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#C9D3E2"/></linearGradient>
  <radialGradient id="f" gradientUnits="userSpaceOnUse" cx="50" cy="26" r="72"><stop offset="0" stop-color="#232838"/><stop offset=".5" stop-color="#10131C"/><stop offset="1" stop-color="#07080C"/></radialGradient>
  <filter id="b" x="-60%" y="-160%" width="220%" height="420%"><feGaussianBlur stdDeviation="5"/></filter></defs>`
const halo = (x, y, l, lueur = 0.8) => `<g transform="translate(${x} ${y}) rotate(-8) scale(${l / 100}) translate(-50 -18)">
  <path d="${CONTOUR}" fill-rule="evenodd" fill="#FFDB7A" opacity="${lueur}" filter="url(#b)"/><path d="${CONTOUR}" fill-rule="evenodd" fill="url(#h)"/></g>`
// Le « ı » de Yatsaı sous son halo : on y lit aussi quelqu'un.
const signe = (k = 1) => `<g transform="translate(50 50) scale(${k}) translate(-50 -50)"><rect x="39.5" y="43" width="21" height="38" rx="5.5" fill="url(#c)"/>${halo(50, 27, 50)}</g>`
const svg = (contenu, fond) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">${DEFS}${fond ? `<rect x="-200" y="-200" width="500" height="500" fill="${fond}"/>` : ''}${contenu}</svg>`

const DESSINS = {
  icone: svg(signe(), 'url(#f)'),
  premier: svg(signe(0.62)),               // Android rogne un tiers de cette image
  arriere: svg('', '#10131C'),
  lancement: svg(halo(50, 50, 26), '#07080C'),
}
writeFileSync(`${RACINE}public/favicon.svg`, svg(`<clipPath id="r"><rect width="100" height="100" rx="23"/></clipPath><g clip-path="url(#r)"><rect width="100" height="100" fill="url(#f)"/>${signe()}</g>`))
writeFileSync(`${RACINE}assets/logo.svg`, DESSINS.icone)
writeFileSync(`${RACINE}assets/splash.svg`, DESSINS.lancement)

const nav = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {})
const page = await nav.newPage()
const cibles = execSync('git ls-files ios android', { cwd: RACINE }).toString().split('\n')
  .filter(f => f.endsWith('.png') && /AppIcon|Splash\.imageset|splash\.png|ic_launcher/.test(f)).map(f => RACINE + f)
cibles.push(`${RACINE}public/apple-touch-icon.png`)
for (const f of cibles) {
  let l = 180, h = 180
  if (!f.includes('apple-touch')) { const o = readFileSync(f); l = o.readUInt32BE(16); h = o.readUInt32BE(20) }
  const quoi = /splash/i.test(f) ? 'lancement' : f.includes('foreground') ? 'premier' : f.includes('background') ? 'arriere' : 'icone'
  const rond = f.includes('round')
  await page.setViewportSize({ width: l, height: h })
  await page.setContent(`<style>*{margin:0}body{background:${quoi === 'premier' || rond ? 'transparent' : '#07080C'}}svg{display:block;width:${l}px;height:${h}px;${rond ? 'border-radius:50%' : ''}}</style>${
    quoi === 'lancement' ? DESSINS.lancement.replace('xMidYMid slice', 'xMidYMid meet').replace('<svg ', '<svg style="overflow:visible" ') : DESSINS[quoi]}`)
  await page.screenshot({ path: f, omitBackground: quoi === 'premier' || rond })
}
await nav.close()
console.log(`${cibles.length} images`)
