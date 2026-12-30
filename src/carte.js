// Le fond de carte : des tracés de pays embarqués dans l'application, donc
// aucune image à télécharger et aucun service de cartes qui saurait où l'on
// regarde. Fabriqué par outils/carte/generer.cjs (Natural Earth).
//
// Unité : 1/200 de degré, projection de Mercator. x va vers l'est, y vers
// le sud. Une vue, c'est un centre et une largeur : { x, y, l }.
const U = 200
let chargement = null
export function chargerCarte() {
  chargement ??= import('./carte.txt?raw').then(({ default: texte }) => texte.trimEnd().split('\n').map((ligne) => {
    const i = ligne.indexOf('|')
    return { boite: ligne.slice(0, i).split(',').map(Number), d: ligne.slice(i + 1) }
  })).catch((e) => { chargement = null; throw e })
  return chargement
}

export const projeter = (lat, lon) => {
  const l = Math.max(-83, Math.min(83, lat)) * Math.PI / 180
  return { x: lon * U, y: -Math.log(Math.tan(Math.PI / 4 + l / 2)) * 180 / Math.PI * U }
}
// Des kilomètres au sol, à cette latitude, en unités de la carte.
export const kmEnUnites = (km, lat) => (km / (111.32 * Math.cos(lat * Math.PI / 180))) * U

export const L_MIN = 60, L_MAX = 24000
const O = projeter(59, -11), S = projeter(35, 30)
export const EUROPE = { x: (O.x + S.x) / 2, y: (O.y + S.y) / 2, l: S.x - O.x }
export const borner = (v) => {
  const haut = projeter(75, 0).y, bas = projeter(-56, 0).y
  return { x: Math.max(-36000, Math.min(36000, v.x)), y: Math.max(haut, Math.min(bas, v.y)), l: Math.max(L_MIN, Math.min(L_MAX, v.l)) }
}

// Une vue qui contient tous ces points, avec de la place autour des photos.
// `r` : la carte est haute de r fois sa largeur.
export function cadrer(points, r, minimum = 400) {
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y)
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
  return borner({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, l: Math.max(minimum, (x1 - x0) * 1.45, ((y1 - y0) * 1.6) / r) })
}
const dansEurope = (p) => p.x > O.x && p.x < S.x && p.y > O.y && p.y < S.y
// « Partout » : l'Europe entière si tout le monde y est, sinon ce qu'il faut.
export const vueLarge = (points, r) => (points.every(dansEurope) ? EUROPE : cadrer(points, r, EUROPE.l))

// Les photos qui se chevaucheraient ne font qu'un groupe.
export function regrouper(gens, vue, largeurPx, ecart = 42) {
  const k = largeurPx / vue.l, groupes = []
  for (const g of gens) {
    const proche = groupes.find((x) => Math.hypot(x.p.x - g.p.x, x.p.y - g.p.y) * k < ecart)
    if (proche) proche.gens.push(g.r)
    else groupes.push({ p: g.p, gens: [g.r] })
  }
  return groupes
}
