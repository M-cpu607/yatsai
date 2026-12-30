// Les villes : nom, région, pays et coordonnées du centre.
//
// `villes.txt` est fabriqué par outils/villes/generer.cjs. Il voyage avec
// l'application : ni la recherche d'une ville, ni « Utiliser ma position »
// n'envoient quoi que ce soit. Il n'est chargé que lorsqu'on en a besoin.
//
// Première ligne : les régions ; deuxième : les pays ; puis une ville par
// ligne, de la plus peuplée à la moins peuplée :
//   nom | département | n° de région | n° de pays | latitude | longitude

let chargement = null
export function chargerVilles() {
  chargement ??= import('./villes.txt?raw').then(({ default: texte }) => {
    const [regions, pays, ...lignes] = texte.trimEnd().split('\n')
    const R = regions.split('|'), P = pays.split('|')
    return lignes.map((l) => {
      const [nom, departement, r, p, lat, lon] = l.split('|')
      return { nom, departement, region: R[r], pays: P[p], lat: Number(lat), lon: Number(lon), cle: cleVille(nom) }
    })
  }).catch((e) => { chargement = null; throw e })
  return chargement
}

// « St-Étienne », « saint etienne » et « Saint-Étienne » sont la même ville.
export const cleVille = (x) => (x ?? '').toString().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/œ/g, 'oe').replace(/[^a-z0-9]+/g, ' ').trim()
  .replace(/\bst\b/g, 'saint').replace(/\bste\b/g, 'sainte')

export function chercherVilles(villes, saisie, max = 5) {
  const k = cleVille(saisie)
  if (k.length < 2) return []
  const exactes = [], debuts = []
  for (const v of villes) {
    if (v.cle === k) exactes.push(v)
    else if (debuts.length < max && (v.cle.startsWith(k) || (k.length > 3 && v.cle.includes(' ' + k)))) debuts.push(v)
  }
  return [...exactes, ...debuts].slice(0, max)
}

// Une ville déjà écrite à la main dans un profil : on la reconnaît seulement
// s'il n'y a pas de doute (il y a deux Saint-Denis).
export function reconnaitreVille(villes, { city, region, country }) {
  const k = cleVille(city)
  if (!k) return null
  let c = villes.filter((v) => v.cle === k)
  const garder = (test) => { if (c.length > 1) { const t = c.filter(test); if (t.length) c = t } }
  if (country) garder((v) => cleVille(v.pays) === cleVille(country))
  if (region) garder((v) => cleVille(v.region) === cleVille(region))
  return c.length === 1 ? c[0] : null
}

const rad = Math.PI / 180
export function villeLaPlusProche(villes, lat, lon) {
  let mieux = null, d = Infinity
  for (const v of villes) {
    const x = (v.lon - lon) * Math.cos(lat * rad), y = v.lat - lat
    const e = x * x + y * y
    if (e < d) { d = e; mieux = v }
  }
  // Au-delà d'une centaine de kilomètres, mieux vaut ne rien dire.
  return d < 1 ? mieux : null
}

export const enChamps = (v) => ({ city: v.nom, region: v.region, country: v.pays, lat: v.lat, lon: v.lon })
// Les colonnes sources du profil : la base publie une version masquée quand
// « Masquer ma ville » est actif. Les coordonnées, elles, restent privées.
export const enColonnes = (c) => ({
  city_private: c.city?.trim() || null, region_private: c.region?.trim() || null, country_private: c.country?.trim() || null,
  ville_lat: c.lat ?? null, ville_lon: c.lon ?? null,
})
