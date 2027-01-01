// En premier : dans la version de démonstration, ce module remplace le
// réseau avant que le client Supabase ne soit créé. Vide sinon.
import 'yatsai-demo'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/archivo/wdth.css'
import './index.css'
import { chargerLangue } from './langue'
import { installer, signaler } from './plantages'

// Avant tout le reste : un plantage au démarrage doit se savoir aussi.
installer()

// ─── Nettoyage des service workers (TOUTES plateformes) ───────────
// Le service worker (PWA) a été retiré du build : il provoquait des écrans
// blancs (un cache périmé servait une coquille d'app cassée). On désinscrit
// donc tout SW déjà présent et on vide ses caches, à chaque démarrage, pour
// guérir les installations qui en avaient un.
async function killServiceWorkers() {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations()
      await Promise.all(regs.map(r => r.unregister()))
    }
  } catch {}
  try {
    if (window.caches?.keys) {
      const keys = await caches.keys()
      await Promise.all(keys.map(k => caches.delete(k)))
    }
  } catch {}
}
killServiceWorkers()

// ─── Intégration native (Capacitor) ──────────────────────────────
// Ce bloc ne s'exécute que dans l'app iOS/Android empaquetée.
// Sur le web classique, Capacitor.isNativePlatform() = false → ignoré.
async function initNative() {
  try {
    const { Capacitor } = await import('@capacitor/core')
    if (!Capacitor?.isNativePlatform?.()) return

    // Dans l'app native, on désactive le service worker (cache PWA) :
    // c'est une cause fréquente d'écran blanc (une version vide périmée est
    // servie depuis le cache). L'app native embarque déjà tout son code.
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations()
        await Promise.all(regs.map(r => r.unregister()))
      }
    } catch {}

    // Barre de statut : texte clair sur fond sombre Yatsai
    try {
      const { StatusBar, Style } = await import('@capacitor/status-bar')
      await StatusBar.setStyle({ style: Style.Dark }) // Dark = contenu clair
      if (Capacitor.getPlatform() === 'android') {
        await StatusBar.setBackgroundColor({ color: '#07080C' })
      }
    } catch {}

    // Masque le splash une fois l'app prête
    try {
      const { SplashScreen } = await import('@capacitor/splash-screen')
      await SplashScreen.hide()
    } catch {}
  } catch {
    // @capacitor/core absent en pur web : on ignore silencieusement
  }
}
initNative()

// Le lien d'accord parental (/?accord=<jeton>) ouvre une page publique, sans
// compte : le parent n'a pas à installer l'application.
const jetonAccord = new URLSearchParams(window.location.search).get('accord')

// La langue d'abord : les écrans lisent leurs textes dès leur chargement.
const racine = createRoot(document.getElementById('root'))
chargerLangue().then(() => import('./EcranPlantage.jsx')).then(async ({ EcranPlantage, Secours }) => {
  try {
    const [{ default: App }, { PageAccordParental }] = await Promise.all([import('./App.jsx'), import('./EcranAccordParental.jsx')])
    racine.render(
      <StrictMode>
        <EcranPlantage>
          {jetonAccord ? <PageAccordParental jeton={jetonAccord} /> : <App />}
        </EcranPlantage>
      </StrictMode>,
    )
  } catch (e) {
    signaler('ecran', e)
    racine.render(<Secours />)
  }
})
