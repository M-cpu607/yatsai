// Suivre UN joueur dans une vidéo, à partir d'un seul toucher.
//
// Entrée : les personnes détectées image par image (par COCO-SSD, sur le
// téléphone), chacune avec sa boîte et quelques couleurs. Sortie : le trajet
// de sa tête, du début à la fin.
//
// Prendre à chaque image « la tête la plus proche » saute sur un autre
// joueur au premier croisement. Ici on garde plusieurs hypothèses en
// parallèle, notées sur la trajectoire, la taille et les couleurs, et on ne
// tranche qu'après avoir tout vu : un croisement se comprend souvent après
// coup. Fonctions pures, sans navigateur : voir e2e/suivi.test.mjs.

const FAISCEAU = 80              // hypothèses gardées à chaque image
const MANQUES_MAX = 14           // images d'affilée où l'on accepte de ne pas le voir
// Réglés sur trois sports, vérifiés sur deux autres (handball, tennis).
export const POIDS = { ecart: 18.7, couleur: 14, taille: 6.4, confiance: 0.8, manque: 2.8, porte: 0.38, fixe: 0.05, elan: 0.6 }

// Tête d'une boîte [x, y, l, h] en fractions de l'image.
export const tete = (b) => ({ x: b[0] + b[2] / 2, y: b[1] + b[3] * 0.08 })

// Couleurs d'un joueur : maillot, short, jambes. pixels = getImageData().data,
// boite = [x, y, l, h] en pixels.
export function couleurs(pixels, largeur, hauteur, [bx, by, bl, bh]) {
  const f = []
  for (const [y0, y1] of [[0.2, 0.45], [0.5, 0.62], [0.7, 0.95]]) {
    let r = 0, v = 0, b = 0, n = 0
    for (let y = by + bh * y0; y < by + bh * y1; y += 2) {
      for (let x = bx + bl * 0.35; x < bx + bl * 0.65; x += 2) {
        if (x < 0 || y < 0 || x >= largeur || y >= hauteur) continue
        const k = ((y | 0) * largeur + (x | 0)) * 4
        r += pixels[k]; v += pixels[k + 1]; b += pixels[k + 2]; n++
      }
    }
    f.push(...[r, v, b].map(q => q / (n || 1) / 255))
  }
  return f
}

const distCouleur = (a, b) => {
  let s = 0
  for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2
  return Math.sqrt(s / a.length)
}

// images : [{ t, dets: [{ b, s, f }] }] · depart : indice de l'image touchée ·
// ou : { x, y } · sens : +1 vers la fin, -1 vers le début · ratio : hauteur /
// largeur de la vidéo. Rend [{ i, x, y, vu }] ou null si personne n'est là.
export function suivreSens(images, depart, ou, sens, ratio) {
  // Qui a-t-on touché ? La tête la plus proche du doigt, mesurée en hauteurs
  // de joueur ; on regarde aussi les images voisines, au cas où la détection
  // l'aurait manqué juste à cet instant.
  let i0 = depart, d0 = null, meilleur = Infinity
  for (const k of [0, 1, -1, 2, -2, 3, -3]) {
    for (const d of images[depart + k]?.dets || []) {
      const c = tete(d.b), [x, y, l, h] = d.b
      const dedans = ou.x > x - l * 0.2 && ou.x < x + l * 1.2 && ou.y > y - h * 0.15 && ou.y < y + h * 1.05
      const e = Math.hypot(c.x - ou.x, (c.y - ou.y) * ratio) / (h * ratio) + Math.abs(k) * 0.07 + (dedans ? 0 : 0.35)
      if (e < meilleur) { meilleur = e; d0 = d; i0 = depart + k }
    }
  }
  if (meilleur > 1.1) return null
  if (!d0) return null

  const c0 = tete(d0.b)
  let hyps = [{ x: c0.x, y: c0.y, vx: 0, vy: 0, h: d0.b[3], f: d0.f, f0: d0.f, cout: 0, manques: 0, n: 1, i: i0, vu: true, avant: null }]
  for (let i = i0 + sens; i >= 0 && i < images.length; i += sens) {
    const suite = []
    for (const p of hyps) {
      // Sans l'avoir vu, on prolonge son élan, de moins en moins.
      const amorti = 0.82 ** p.manques
      const px = p.x + p.vx * amorti, py = p.y + p.vy * amorti
      if (p.manques < MANQUES_MAX) {
        suite.push({ ...p, x: px, y: py, manques: p.manques + 1, cout: p.cout + POIDS.manque, i, vu: false, avant: p, cle: `m${p.cle || ''}` })
      }
      images[i].dets.forEach((d, k) => {
        const c = tete(d.b), hauteur = Math.max(d.b[3], p.h) * ratio
        const e = Math.hypot(c.x - px, (c.y - py) * ratio) / hauteur
        const porte = POIDS.porte + 0.16 * p.manques
        if (e > porte) return
        const couleur = (1 - POIDS.fixe) * distCouleur(d.f, p.f) + POIDS.fixe * distCouleur(d.f, p.f0)
        const taille = Math.abs(Math.log(d.b[3] / p.h)) / (1 + 0.3 * p.manques)
        const cout = p.cout + POIDS.ecart * (e / (1 + 0.45 * p.manques)) ** 2 * 4
          + POIDS.couleur * couleur ** 2 * 6 + POIDS.taille * taille ** 2 * 2 + POIDS.confiance * -Math.log(Math.max(d.s, 0.05))
        const pas = p.manques + 1, a = p.n < 3 ? 0.7 : POIDS.elan
        suite.push({
          x: c.x, y: c.y, h: p.h * 0.7 + d.b[3] * 0.3,
          vx: p.vx * (1 - a) + ((c.x - p.x) / pas + p.vx * (pas - 1) / pas) * a,
          vy: p.vy * (1 - a) + ((c.y - p.y) / pas + p.vy * (pas - 1) / pas) * a,
          f: p.f.map((v, q) => v * 0.85 + d.f[q] * 0.15), f0: p.f0,
          cout, manques: 0, n: p.n + 1, i, vu: true, avant: p, cle: `${k}`,
        })
      })
    }
    // Deux hypothèses arrivées au même endroit : la moins coûteuse suffit.
    suite.sort((a, b) => a.cout - b.cout)
    const vues = new Map(), garde = []
    for (const h of suite) {
      const cle = h.vu ? h.cle : `m${Math.round(h.x * 60)},${Math.round(h.y * 60)}`
      const n = vues.get(cle) || 0
      if (n >= 4) continue
      vues.set(cle, n + 1)
      garde.push(h)
      if (garde.length >= FAISCEAU) break
    }
    if (!garde.length) break
    hyps = garde
  }
  const trajet = []
  for (let h = hyps[0]; h; h = h.avant) trajet.push({ i: h.i, x: h.x, y: h.y, vu: h.vu })
  trajet.reverse()
  // Perdu jusqu'au bout : on n'invente pas de position.
  while (trajet.length && !trajet[trajet.length - 1].vu) trajet.pop()
  // Entre deux images où il est vu, une ligne droite vaut mieux que l'élan.
  for (let a = 0; a < trajet.length; a++) {
    if (trajet[a].vu) continue
    let b = a
    while (!trajet[b].vu) b++
    const p = trajet[a - 1], q = trajet[b]
    for (let k = a; k < b; k++) {
      const u = (k - a + 1) / (b - a + 1)
      trajet[k].x = p.x + (q.x - p.x) * u
      trajet[k].y = p.y + (q.y - p.y) * u
    }
    a = b
  }
  return trajet
}

// touches : [{ t, x, y }], un ou plusieurs touchers. Entre deux touchers, on
// part des deux côtés et on change de trajet là où ils se rejoignent.
export function suivre(images, touches, ratio) {
  if (!images.length || !touches.length) return []
  const indice = (t) => images.reduce((m, im, i) => (Math.abs(im.t - t) < Math.abs(images[m].t - t) ? i : m), 0)
  const ancres = touches.map(p => ({ ...p, i: indice(p.t) })).sort((a, b) => a.i - b.i)
  const sorties = new Map()
  const poser = (tr) => { for (const p of tr || []) sorties.set(p.i, p) }
  poser(suivreSens(images, ancres[0].i, ancres[0], -1, ratio))
  ancres.forEach((a, k) => {
    const av = suivreSens(images, a.i, a, 1, ratio) || []
    const suivante = ancres[k + 1]
    if (!suivante) { poser(av); return }
    const ar = new Map((suivreSens(images, suivante.i, suivante, -1, ratio) || []).map(p => [p.i, p]))
    const entre = av.filter(p => p.i <= suivante.i)
    let coupe = suivante.i, dm = Infinity
    for (const p of entre) {
      const q = ar.get(p.i)
      if (q) { const d = Math.hypot(p.x - q.x, p.y - q.y); if (d <= dm) { dm = d; coupe = p.i } }
    }
    poser(entre.filter(p => p.i <= coupe))
    poser([...ar.values()].filter(p => p.i > coupe && p.i <= suivante.i))
  })
  return [...sorties.values()].sort((a, b) => a.i - b.i).map(p => ({ t: images[p.i].t, x: p.x, y: p.y }))
}
