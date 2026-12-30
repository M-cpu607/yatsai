// Version de démonstration : l'application tourne seule dans le navigateur,
// sans serveur. Chaque appel à Supabase est intercepté et reçoit la réponse
// du faux Supabase des tests (e2e/faux-supabase-coeur.mjs), avec ses
// données fictives.
//
// Ce module n'entre que dans `npm run build:demo` : la version normale
// importe ./inactive.js à sa place (voir vite.config.js). Il doit être
// importé avant tout le reste, puisque le client Supabase retient `fetch`
// dès sa création.
import { creerFauxSupabase } from '../../e2e/faux-supabase-coeur.mjs'

const ORIGINE = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '')

// Cinq séquences animées, une par sport, avec leur vignette et le tracé
// exact du joueur (outils/scenes). Le halo de la démo est donc le vrai,
// dessiné par l'application, pas incrusté dans l'image.
const videos = import.meta.glob('./media/*.mp4', { eager: true, query: '?url', import: 'default' })
const images = import.meta.glob('./media/*.jpg', { eager: true, query: '?url', import: 'default' })
const traces = import.meta.glob('./media/*.json', { eager: true, import: 'default' })
const absolu = (chemin) => new URL(chemin, document.baseURI).href
// Réglages : ?role=recruteur, ?accueil — ou #role=recruteur, quand la page
// qui nous affiche ne transmet pas les « ? ».
const params = new URLSearchParams(window.location.search + '&' + window.location.hash.slice(1))

// La page de présentation affiche deux téléphones côte à côte. Même
// adresse, donc même stockage : sans cloison, le joueur deviendrait
// recruteur. Chaque rôle range ses affaires à part.
const cloison = `demo-${params.get('role') || 'joueur'}:`
for (const nom of ['getItem', 'setItem', 'removeItem']) {
  const original = Storage.prototype[nom]
  Storage.prototype[nom] = function (cle, ...reste) { return original.call(this, cloison + cle, ...reste) }
}
try { window.BroadcastChannel = undefined } catch { /* non modifiable : sans gravité */ }

const faux = creerFauxSupabase({
  origine: ORIGINE,
  role: params.get('role') || undefined,          // ?role=recruteur
  attente: params.has('attente'),                 // ?attente : première vidéo, pas encore validée
  admin: params.has('admin'),                     // ?admin : l'écran de modération
  verifie: !params.has('nonverifie'),             // ?nonverifie : le compte n'a pas le badge
  structure: params.get('structure') || undefined, // ?structure=agence
  ville: !params.has('sansville'),                 // ?sansville : la ville n'est pas dans la liste
  niveau: !params.has('sansniveau'),              // ?sansniveau : le profil n'a pas encore répondu
  video: (i, sport) => absolu(videos[`./media/${sport}.mp4`]),
  miniature: (i, sport) => absolu(images[`./media/${sport}.jpg`]),
  points: (sport) => traces[`./media/${sport}.json`],
})

// Déjà connecté : la démonstration s'ouvre sur le fil. Avec `accueil`, elle
// s'ouvre sur le premier écran. N'importe quel e-mail et mot de passe
// connectent.
try {
  const cle = `sb-${new URL(ORIGINE).hostname.split('.')[0]}-auth-token`
  if (params.has('accueil')) localStorage.removeItem(cle)
  else localStorage.setItem(cle, JSON.stringify(faux.session))
} catch { /* stockage indisponible : on passera par l'écran de connexion */ }

const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const fetchOriginal = window.fetch.bind(window)

window.fetch = async (entree, init = {}) => {
  const url = typeof entree === 'string' ? entree : (entree?.url ?? String(entree))
  if (!ORIGINE || !url.startsWith(ORIGINE)) return fetchOriginal(entree, init)
  const u = new URL(url)
  const methode = (init.method || entree?.method || 'GET').toUpperCase()
  const corps = typeof init.body === 'string' ? init.body : ''
  await pause(90) // une latence réaliste, sinon les états de chargement clignotent

  // Envoi de fichiers (vidéo, miniature, avatar) : accepté, rien n'est gardé.
  if (u.pathname.startsWith('/storage/v1/') && !u.pathname.includes('/object/sign/')) {
    return new Response(JSON.stringify({ Key: 'videos/demo', Id: 'demo' }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }
  const accept = new Headers(init.headers || entree?.headers).get('accept') || ''
  const r = faux.repondre(methode, u, corps, accept.includes('pgrst.object'))
  if (r.brut !== undefined) return new Response(r.brut, { status: r.code, headers: { 'Content-Type': r.type } })
  const total = Array.isArray(r.data) ? r.data.length : 0
  const entetes = { 'Content-Type': 'application/json', 'Content-Range': `0-${Math.max(total - 1, 0)}/${total}` }
  if (methode === 'HEAD' || r.code === 204) return new Response(null, { status: r.code === 204 ? 204 : r.code, headers: entetes })
  return new Response(JSON.stringify(r.data), { status: r.code, headers: entetes })
}

// Le temps réel (WebSocket) n'a pas de serveur en démonstration : la
// connexion reste en attente, sans erreur ni tentatives répétées.
const WebSocketOriginal = window.WebSocket
const hoteDemo = ORIGINE ? new URL(ORIGINE).host : null
window.WebSocket = function (url, protocoles) {
  if (hoteDemo && String(url).includes(hoteDemo)) {
    return { readyState: 0, url: String(url), protocol: '', binaryType: 'blob', bufferedAmount: 0,
      send() {}, close() {}, addEventListener() {}, removeEventListener() {} }
  }
  return new WebSocketOriginal(url, protocoles)
}
Object.assign(window.WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 })

// Un bandeau discret rappelle que les données sont fictives.
const poserBandeau = () => {
  const b = document.createElement('div')
  b.textContent = 'Démo, données fictives'
  b.setAttribute('aria-hidden', 'true')
  Object.assign(b.style, {
    position: 'fixed', left: '50%', transform: 'translateX(-50%)', top: 'calc(env(safe-area-inset-top, 0px) + 9px)',
    zIndex: '9999', pointerEvents: 'none', font: "500 11px 'Archivo Variable', system-ui, sans-serif",
    color: 'rgba(255,255,255,0.62)', whiteSpace: 'nowrap',
  })
  document.body.appendChild(b)
}
// Dans la page de présentation, c'est elle qui le dit.
if (window.parent !== window) { /* rien */ } else if (document.body) poserBandeau()
else document.addEventListener('DOMContentLoaded', poserBandeau)
