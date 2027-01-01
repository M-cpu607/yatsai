// La langue de l'application.
//
// Le français est écrit dans le code : tr('Publier'). Les autres langues sont
// des catalogues, src/langues/<code>.json, où la phrase française sert de clé.
// Une phrase absente s'affiche en français plutôt que de planter, et un test
// (e2e/langues.test.mjs) vérifie qu'il n'en manque aucune.
//
// La langue est celle du téléphone, sauf si la personne en a choisi une dans
// Paramètres. Elle est chargée avant le reste de l'application (main.jsx) :
// en changer recharge donc l'écran.
import { createElement, Fragment } from 'react'

export const LANGUES = [
  { id: 'fr', nom: 'Français' }, { id: 'en', nom: 'English' }, { id: 'es', nom: 'Español' }, { id: 'pt', nom: 'Português' },
  { id: 'de', nom: 'Deutsch' }, { id: 'it', nom: 'Italiano' }, { id: 'ar', nom: 'العربية' },
]
const CLE = 'yatsai-langue'
const connue = (x) => LANGUES.some((l) => l.id === x)

// Le premier choix du téléphone que l'on parle ; l'anglais pour tous les autres.
export function langueDuTelephone(liste) {
  for (const l of liste || []) { const id = String(l).toLowerCase().split('-')[0]; if (connue(id)) return id }
  return 'en'
}
function lireChoix() {
  try {
    const demande = new URLSearchParams(window.location.search).get('langue')
    if (connue(demande)) return demande
    const x = localStorage.getItem(CLE)
    return connue(x) ? x : null
  } catch { return null }
}
const navigateur = typeof window !== 'undefined' && typeof document !== 'undefined'
export const choixLangue = navigateur ? lireChoix() : null
// Dans les tests (hors navigateur), le français.
export const LANGUE = navigateur ? choixLangue ?? langueDuTelephone(navigator.languages ?? [navigator.language]) : 'fr'

// L'arabe se lit de droite à gauche : les écrans se retournent d'eux-mêmes
// (classes start/end de Tailwind), sauf ce qui se calcule en pixels.
export const DROITE_A_GAUCHE = LANGUE === 'ar'

// La région du téléphone règle l'ordre des dates : « en-US » et « en-GB »
// n'écrivent pas le 3 avril pareil.
const regionale = navigateur ? (navigator.languages ?? []).find((l) => l.toLowerCase().startsWith(`${LANGUE}-`)) : null
// Chiffres arabes occidentaux partout : ceux des âges et des maillots.
export const LOCALE = LANGUE === 'ar' ? `${regionale ?? 'ar'}-u-nu-latn` : regionale ?? { fr: 'fr-FR', en: 'en-GB', es: 'es-ES', pt: 'pt-PT', de: 'de-DE', it: 'it-IT' }[LANGUE]

let catalogue = {}
let patrons = null
const fichiers = import.meta.env ? import.meta.glob('./langues/*.json', { import: 'default' }) : {}
export async function chargerLangue() {
  if (navigateur) {
    document.documentElement.lang = LANGUE
    document.documentElement.dir = DROITE_A_GAUCHE ? 'rtl' : 'ltr'
  }
  if (LANGUE === 'fr') return
  try { catalogue = await fichiers[`./langues/${LANGUE}.json`]() } catch (e) { console.error('Langue :', e) }
}
// null : revenir à la langue du téléphone.
export function choisirLangue(id) {
  try { if (id) localStorage.setItem(CLE, id); else localStorage.removeItem(CLE) } catch { /* le choix ne sera pas retenu */ }
  const url = new URL(window.location.href)
  url.searchParams.delete('langue')
  if (url.href === window.location.href) window.location.reload()
  else window.location.replace(url)
}

// tr('{0} ans', 17). Un argument peut être un élément React : on rend alors
// une liste de morceaux, sinon une chaîne.
export function tr(phrase, ...args) {
  if (typeof phrase !== 'string') return phrase
  const nue = phrase.trim()
  const t = phrase.replace(nue, () => catalogue[nue] ?? nue)
  if (!args.length) return t
  const morceaux = t.split(/\{(\d+)\}/)
  const element = args.some((a) => typeof a === 'object' && a !== null)
  const valeurs = morceaux.map((m, i) => (i % 2 ? args[m] : m))
  if (!element) return valeurs.map((v) => (v == null || v === false ? '' : v)).join('')
  return valeurs.map((v, i) => createElement(Fragment, { key: i }, v))
}

// Un même mot n'est pas le même poste partout : « Arrière » est un « guard »
// au basket, un « full-back » au rugby. Les exceptions ont pour clé sport|poste.
export const POSTES_PAR_SPORT = ['basket|Arrière', 'basket|Ailier', 'basket|Pivot', 'hand|Pivot', 'hand|Ailier gauche', 'hand|Ailier droit', 'rugby|Ailier', 'rugby|Arrière', 'rugby|Centre', 'hockey|Centre']
export const poste = (sport, nom) => catalogue[`${sport}|${nom}`] ?? tr(nom)

// Ce que la base écrit en français (refus, notifications, messages
// automatiques) : la phrase exacte, ou l'un des patrons « {0} a aimé… ».
const echapper = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
export function trServeur(texte) {
  if (!texte || LANGUE === 'fr' || typeof texte !== 'string') return texte
  if (texte.includes('\n\n')) return texte.split('\n\n').map(trServeur).join('\n\n')
  const nu = texte.trim().replace(/\.$/, '')
  const exact = catalogue[texte.trim()] ?? catalogue[nu] ?? catalogue[`${nu}.`]
  if (exact) return exact
  patrons ??= Object.keys(catalogue).filter((k) => /\{0\}/.test(k) && PATRONS_SERVEUR.has(k))
    .map((k) => [new RegExp(`^${k.split(/\{\d+\}/).map(echapper).join('(.+?)')}$`, 's'), k])
  for (const [r, k] of patrons) { const m = texte.trim().match(r); if (m) return tr(k, ...m.slice(1)) }
  return texte
}
export const PATRONS_SERVEUR = new Set([
  '{0} a commenté ta vidéo « {1} »', '{0} a aimé ta vidéo « {1} »', "{0} s'est abonné à toi",
  '{0} a publié une nouvelle vidéo : « {1} »', 'Ta vidéo « {0} » est en ligne.', 'Ta vidéo « {0} » est de nouveau en ligne.',
  "Ta vidéo « {0} » n'a pas été acceptée : elle ne respecte pas les règles de Yatsai. Tu peux en publier une autre.",
  'Ta vidéo « {0} » a été retirée : elle ne respecte pas les règles de Yatsai.',
  "Ta vidéo « {0} » a été signalée. Elle est cachée le temps qu'on la regarde.",
  "{0} a déclaré t'avoir signé. Confirme ou refuse depuis cette conversation.", '{0} a confirmé sa signature.',
  '{0} a refusé la déclaration de signature.', 'Message : « {0} »', 'Raison : « {0} »', 'Regarde cette vidéo : "{0}"',
  'Limite atteinte : {0} vidéos par jour. Tu pourras publier à nouveau demain.', 'Une vidéo dure 30 secondes au plus (celle-ci : {0} s).',
  "Le sport « {0} » n'utilise pas de numéro de maillot",
])

export const nVideos = (n) => (n > 1 ? tr('{0} vidéos', n) : tr('{0} vidéo', n))
// Au milieu d'une phrase, l'allemand garde la majuscule des noms.
export const minuscule = (x) => (LANGUE === 'de' ? x : x.toLocaleLowerCase(LOCALE))

// Les pays sont enregistrés en français dans les profils (« Espagne »), pour
// que tout le monde cherche dans la même liste. On les traduit à l'écran.
const noms = (l) => { try { return new Intl.DisplayNames([l], { type: 'region' }) } catch { return null } }
const simple = (x) => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}]+/gu, ' ').trim()
let codes = null
function tableDesPays() {
  if (codes) return codes
  const fr = noms('fr'), ici = noms(LANGUE), en = noms('en')
  codes = { parNom: new Map(), fr, ici }
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
  for (const a of A) for (const b of A) {
    const c = a + b
    let nom
    try { nom = fr?.of(c) } catch { continue }
    if (!nom || nom === c || /^(ZZ|EU|EZ|UN|XA|XB|QO)$/.test(c)) continue
    for (const x of [en?.of(c), ici?.of(c), nom]) if (x) { const k = simple(x); if (!codes.parNom.has(k)) codes.parNom.set(k, c) }
  }
  return codes
}
export function pays(nomFrancais) {
  if (!nomFrancais || LANGUE === 'fr') return nomFrancais
  const t = tableDesPays(), c = t.parNom.get(simple(nomFrancais))
  return (c && t.ici?.of(c)) || nomFrancais
}
// « Spain », « Spanien » → « Espagne ». Inconnu : tel quel.
export function paysEnFrancais(saisie) {
  if (!saisie || LANGUE === 'fr') return saisie
  const t = tableDesPays(), c = t.parNom.get(simple(saisie))
  return (c && t.fr?.of(c)) || saisie
}
