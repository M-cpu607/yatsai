// Quand l'application plante, un rapport part tout seul : l'écran ouvert,
// l'erreur, le système et la version. Jamais de nom, de compte ni de contenu.
//
// Le rapport est gardé sur le téléphone jusqu'à ce qu'il soit parti : un
// plantage hors connexion, ou dès l'ouverture, n'est pas perdu.
//
// Ce module n'importe rien de l'application : il doit marcher quand elle ne
// marche plus.
import { Capacitor } from '@capacitor/core'

/* global __VERSION_YATSAI__ */
export const VERSION = typeof __VERSION_YATSAI__ === 'undefined' ? '' : __VERSION_YATSAI__

const FILE = 'yatsai-plantages' // rapports à envoyer
const OUVERTE = 'yatsai-ouverte' // présente tant que l'application est à l'écran
const MAX_PAR_LANCEMENT = 5
const MAX_EN_ATTENTE = 10

const lire = (cle) => { try { return JSON.parse(localStorage.getItem(cle)) } catch { return null } }
const ecrire = (cle, x) => { try { if (x == null) localStorage.removeItem(cle); else localStorage.setItem(cle, JSON.stringify(x)) } catch { /* stockage plein ou refusé */ } }

// Ce qui pourrait désigner quelqu'un, ou changer d'une fois à l'autre.
export const nettoyer = (texte) => String(texte ?? '')
  .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '<e-mail>')
  .replace(/eyJ[\w-]+(\.[\w-]+)*/g, '<jeton>')
  .replace(/[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}/gi, '<id>')
  .replace(/\?[^\s:)]*/g, '')
  .replace(/(?:https?|capacitor|blob|file):\/\/[^\s/)]*\/(?:assets\/)?/g, '')
  .replace(/\+?\d(?:[ .]?\d){6,}/g, '<n>')

// Une connexion coupée, une lecture interrompue : la vie normale.
const NORMAL = /^(\w*Error: )?(Load failed|Failed to fetch|NetworkError\b.*|The (network connection was lost|Internet connection appears to be offline|request timed out)\.?|ResizeObserver loop.*|Script error\.?|The operation was aborted\.?.*|signal is aborted.*|The play\(\) request was interrupted.*)$/i
export const estNormal = (e) => ['AbortError', 'NotAllowedError'].includes(e?.name) || NORMAL.test(String(e?.message ?? e ?? ''))

export function decrireAppareil(ua) {
  const ios = ua.match(/(iPhone|iPad).*? OS (\d+(?:_\d+)?)/)
  if (ios) return `${ios[1]}, iOS ${ios[2].replace('_', '.')}`
  const android = ua.match(/Android (\d+)/)
  return android ? `Android ${android[1]}` : 'Navigateur'
}

export function rapport(genre, e, lieu, suite = '') {
  const message = nettoyer(e?.message ?? e).slice(0, 300) || 'Erreur sans message'
  const lignes = nettoyer(e?.stack).split('\n').map((l) => l.trim()).filter(Boolean)
  // Chrome répète le message en tête ; Safari commence par les fonctions.
  const debut = lignes.findIndex((l) => /^at |@|:\d+:\d+/.test(l))
  const pile = [...(debut < 0 ? [] : lignes.slice(debut, debut + 12)), nettoyer(suite).trim()].filter(Boolean).join('\n').slice(0, 2000)
  const nom = e?.name && e.name !== 'Error' ? `${e.name} : ` : ''
  return { genre, message: nom + message, pile, ecran: lieu, version: VERSION, appareil: decrireAppareil(typeof navigator === 'undefined' ? '' : navigator.userAgent) }
}

let lieu = 'ouverture'
let installe = false
const dejaVus = new Set()

async function envoyer() {
  const url = import.meta.env.VITE_SUPABASE_URL, cle = import.meta.env.VITE_SUPABASE_ANON_KEY
  for (const r of lire(FILE) ?? []) {
    try {
      const reponse = await fetch(`${url}/rest/v1/rpc/signaler_plantage`, {
        method: 'POST', keepalive: true, body: JSON.stringify({ p: r }),
        headers: { 'Content-Type': 'application/json', apikey: cle, ...(cle?.startsWith('eyJ') && { Authorization: `Bearer ${cle}` }) },
      })
      if (reponse.status >= 500) return
    } catch { return } // hors connexion : au prochain lancement
    ecrire(FILE, (lire(FILE) ?? []).filter((x) => JSON.stringify(x) !== JSON.stringify(r)))
  }
}

// genre : 'ecran' (l'application a disparu), 'erreur', 'publication', 'fermeture'.
export function signaler(genre, e, suite) {
  try {
    if (!installe || (genre !== 'ecran' && estNormal(e))) return
    const r = rapport(genre, e, lieu, suite)
    const cle = r.message + r.pile.split('\n')[0]
    if (dejaVus.has(cle) || dejaVus.size >= MAX_PAR_LANCEMENT) return
    dejaVus.add(cle)
    ecrire(FILE, [...(lire(FILE) ?? []), r].slice(-MAX_EN_ATTENTE))
    envoyer()
  } catch { /* un rapport perdu ne doit rien casser */ }
}

const marquer = () => ecrire(OUVERTE, { lieu, version: VERSION })

// L'écran où l'on se trouve, pour savoir où chercher.
export function ou(ecran) {
  lieu = ecran
  if (installe && lire(OUVERTE)) marquer()
}

export function installer() {
  if (import.meta.env.DEV || installe) return
  installe = true
  window.addEventListener('error', (e) => { if (e.error || e.message) signaler('erreur', e.error ?? e.message) })
  window.addEventListener('unhandledrejection', (e) => signaler('erreur', e.reason))
  window.addEventListener('online', envoyer)

  // Sur téléphone, le système peut fermer l'application d'un coup, souvent par
  // manque de mémoire : aucune erreur n'est levée. On le voit au lancement
  // suivant, si elle n'avait pas quitté l'écran avant de disparaître.
  if (Capacitor.isNativePlatform()) {
    const avant = lire(OUVERTE)
    if (avant) {
      const r = { ...rapport('fermeture', 'Fermeture brutale', avant.lieu), version: avant.version }
      ecrire(FILE, [...(lire(FILE) ?? []), r].slice(-MAX_EN_ATTENTE))
    }
    const quitter = () => ecrire(OUVERTE, null)
    document.addEventListener('visibilitychange', () => (document.hidden ? quitter() : marquer()))
    window.addEventListener('pagehide', quitter)
    // iPhone : balayer l'application vers le haut la ferme avant que la page
    // ne se sache cachée. AppDelegate.swift prévient plus tôt.
    window.addEventListener('yatsaiInactif', quitter)
    window.addEventListener('yatsaiActif', marquer)
    if (!document.hidden) marquer()
  }
  envoyer()
}
