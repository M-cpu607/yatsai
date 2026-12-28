// Après `npm run build:demo` : l'application devient app.html, et la page de
// présentation prend sa place en index.html.
import { copyFileSync, renameSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const racine = fileURLToPath(new URL('../../', import.meta.url))
const sortie = `${racine}dist-demo/`
renameSync(`${sortie}index.html`, `${sortie}app.html`)
copyFileSync(`${racine}outils/presentation/index.html`, `${sortie}index.html`)
mkdirSync(`${sortie}media`, { recursive: true })
for (const f of ['rugby.mp4', 'rugby.jpg', 'rugby.json']) copyFileSync(`${racine}src/demo/media/${f}`, `${sortie}media/${f}`)
