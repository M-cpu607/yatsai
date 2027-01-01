// Les clubs, fédérations et centres de formation du monde entier.
//
// Un fichier par sport (src/organisations/*.txt), fabriqué par
// outils/organisations à partir de Wikidata. Ils voyagent avec
// l'application et ne sont chargés que pour le sport choisi : chercher son
// club n'envoie rien. La liste aide à écrire le nom, elle n'oblige à rien :
// un club absent s'écrit à la main.
//
// Une ligne : nom | pays (code ISO) | genre | sigles
//   genre : vide = club, f = fédération, a = académie ou centre de formation
// De la plus connue à la moins connue.
// (Hors de Vite, dans les tests, il n'y a pas de fichiers à charger.)
const fichiers = import.meta.env ? import.meta.glob('./organisations/*.txt', { query: '?raw', import: 'default' }) : {}

const LETTRES = { ø: 'o', ł: 'l', đ: 'd', ß: 'ss', œ: 'oe', æ: 'ae', ı: 'i', þ: 'th', ð: 'd' }
export const cleNom = (x) => (x ?? '').toString().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[øłđßœæıþð]/g, (l) => LETTRES[l]).replace(/(\p{L})\.(?=\p{L}\b)/gu, '$1').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

export function lireListe(texte) {
  return texte.split('\n').filter(Boolean).map((l) => {
    const [nom, pays = '', genre = '', sigles = ''] = l.split('|')
    return { nom, pays, genre, cle: ` ${cleNom(nom)}`, sigles: sigles ? cleNom(sigles).split(' ') : [] }
  })
}

const listes = {}
const lire = (sport) => (listes[sport] ??= (fichiers[`./organisations/${sport}.txt`]?.() ?? Promise.resolve(''))
  .then(lireListe).catch((e) => { delete listes[sport]; throw e }))
// Les clubs omnisports et les comités olympiques servent à tous les sports.
export const chargerOrganisations = (sport) => Promise.all([sport ? lire(sport) : [], lire('omnisports')]).then((l) => l.flat())

const noms = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['fr'], { type: 'region' }) : null
export const nomPays = (code) => { try { return code ? noms?.of(code) ?? code : '' } catch { return code } }

// `structure` : un joueur ou un club ne voit pas les fédérations, une
// fédération ne voit qu'elles et les centres. `pays` : son pays, en toutes
// lettres, pour que le « Racing » du bout de la rue passe avant les autres.
export function chercherOrganisations(liste, saisie, { structure = 'club', pays = '', max = 6 } = {}) {
  const k = cleNom(saisie)
  if (k.length < 2) return []
  const mots = k.split(' ').map((m) => ` ${m}`)
  const rangs = [[], [], [], []]
  for (const o of liste) {
    if (structure === 'federation' ? !o.genre : o.genre === 'f') continue
    const exact = o.sigles.includes(k) || o.cle === ` ${k}`
    if (!exact && !mots.every((m) => o.cle.includes(m))) continue
    const ici = !!pays && nomPays(o.pays) === pays
    rangs[(exact ? 0 : o.cle.startsWith(` ${k}`) ? 1 : 2) + (ici || exact ? 0 : 1)].push(o)
  }
  const vus = new Set()
  return rangs.flat().filter((o) => { const c = `${o.cle}|${o.pays}`; return !vus.has(c) && vus.add(c) }).slice(0, max)
}
