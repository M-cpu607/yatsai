import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { execSync } from 'node:child_process'

// « 2027-01-01 fc1f594 » : de quoi retrouver le code exact d'un téléphone.
const version = (() => {
  try { return execSync('git log -1 --format="%cs %h"', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() } catch { return '' }
})()

// https://vite.dev/config/
// NB : le service worker (vite-plugin-pwa) a été retiré. Dans une app native
// Capacitor il n'apporte rien et a causé des écrans blancs (un cache périmé
// servait une coquille d'app cassée). Le nettoyage de tout SW existant est fait
// au démarrage dans main.jsx.
export default defineConfig(({ mode }) => ({
  define: { __VERSION_YATSAI__: JSON.stringify(version) },
  // Les noms et les lignes restent lisibles : un rapport de plantage dit alors
  // où regarder. L'application est livrée entière, sa taille à l'écran compte peu.
  build: { rolldownOptions: { output: { minify: { compress: true, mangle: false, codegen: { removeWhitespace: false } } } } },
  server: {
    host: true,   // écoute sur toutes les interfaces (live reload réseau local)
    port: 5173,
  },
  resolve: {
    alias: {
      // On n'utilise que MoveNet (pas BlazePose) -> on neutralise @mediapipe/pose
      // qui casse le bundle ESM.
      '@mediapipe/pose': fileURLToPath(new URL('./src/mp-pose-shim.js', import.meta.url)),
      // `npm run build:demo` : l'application tourne seule, sur des données
      // fictives (src/demo/installation.js). Sinon, un module vide.
      'yatsai-demo': fileURLToPath(new URL(
        mode === 'demo' ? './src/demo/installation.js' : './src/demo/inactive.js', import.meta.url)),
    },
  },
  plugins: [
    react(),
  ],
}))
