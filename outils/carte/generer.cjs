// Fabrique src/carte.txt, le fond de carte de « Recruteurs autour de toi »,
// à partir de Natural Earth (domaine public). À relancer rarement.
//
// Dans un dossier vide (ce ne sont pas des dépendances de l'application) :
//   npm i world-atlas@2 topojson-client@3 topojson-simplify@3
// Puis, depuis ce dossier : node <dépôt>/outils/carte/generer.cjs
//
// Une ligne par pays : x0,y0,x1,y1|tracé SVG. Unité : 1/200 de degré, en
// projection de Mercator (x vers l'est, y vers le sud), voir src/carte.js.
const fs = require('fs'), chemin = require('path')
const ici = (p) => require(chemin.resolve(process.cwd(), 'node_modules', p))
const { feature } = ici('topojson-client'), { presimplify } = ici('topojson-simplify')
const monde = ici('world-atlas/countries-10m.json')

const U = 200, MAX = 83
const X = (lon) => Math.round(lon * U)
const Y = (lat) => { const l = Math.max(-MAX, Math.min(MAX, lat)) * Math.PI / 180; return Math.round(-Math.log(Math.tan(Math.PI / 4 + l / 2)) * 180 / Math.PI * U) }

// Beaucoup de détail en Europe, une silhouette ailleurs. On simplifie par
// frontière commune : deux voisins gardent exactement le même tracé.
const FIN = 0.0002, GROS = 0.06
const enEurope = ([lon, lat]) => lon > -11 && lon < 32 && lat > 34.5 && lat < 61
const outremer = ([lon, lat]) => [[-61.5, 15.5, 1.5], [55.5, -21.1, 1], [45.1, -12.8, 0.5], [-53, 4, 3], [-15.6, 28.3, 3], [-17, 32.7, 1], [-28, 38.5, 4]].some(([a, b, r]) => Math.abs(lon - a) < r && Math.abs(lat - b) < r)
const t = presimplify(monde)
t.arcs = t.arcs.map((arc) => {
  const seuil = arc.some((p) => enEurope(p) || outremer(p)) ? FIN : GROS
  return arc.filter((p, i) => i === 0 || i === arc.length - 1 || p[2] >= seuil)
})
const lignes = []
for (const { geometry: g } of feature(t, t.objects.countries).features) {
  if (!g) continue
  let d = '', boite = [Infinity, Infinity, -Infinity, -Infinity]
  for (const poly of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) for (const anneau of poly) {
    const pts = []
    for (const [lon, lat] of anneau) { const p = [X(lon), Y(lat)]; const q = pts.at(-1); if (!q || q[0] !== p[0] || q[1] !== p[1]) pts.push(p) }
    if (pts.length > 1 && pts[0].join() === pts.at(-1).join()) pts.pop()
    if (pts.length < 3) continue
    const aire = Math.abs(pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1] }, 0)) / 2
    if (aire < (enEurope(anneau[0]) || outremer(anneau[0]) ? 6 : 900)) continue // îlots
    for (const [x, y] of pts) boite = [Math.min(boite[0], x), Math.min(boite[1], y), Math.max(boite[2], x), Math.max(boite[3], y)]
    const n = (v) => (v < 0 ? `${v}` : ` ${v}`)
    d += `M${pts[0][0]}${n(pts[0][1])}l` + pts.slice(1).map((p, i) => n(p[0] - pts[i][0]) + n(p[1] - pts[i][1])).join('').trim() + 'z'
  }
  if (d) lignes.push(`${boite.join()}|${d}`)
}
const sortie = chemin.join(__dirname, '../../src/carte.txt')
fs.writeFileSync(sortie, lignes.join('\n') + '\n')
console.log(lignes.length, 'pays,', Math.round(fs.statSync(sortie).size / 1024), 'Ko,', Math.round(require('zlib').gzipSync(fs.readFileSync(sortie)).length / 1024), 'Ko compressé')
