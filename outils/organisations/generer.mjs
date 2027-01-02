// Fabrique src/organisations/<sport>.txt à partir de la récolte
// (collecter.py). Données : Wikidata, CC0.
import fs from 'node:fs'
import path from 'node:path'
import { cleNom } from '../../src/organisations.js'

const { orgs, pays } = JSON.parse(fs.readFileSync(path.join(process.argv[2], 'brut.json'), 'utf8'))
const sigles = fs.existsSync(path.join(process.argv[2], 'sigles.json')) ? JSON.parse(fs.readFileSync(path.join(process.argv[2], 'sigles.json'), 'utf8')) : {}
const sortie = new URL('../../src/organisations/', import.meta.url).pathname
fs.mkdirSync(sortie, { recursive: true })

// Une équipe réserve, de jeunes ou nationale n'est pas un endroit où l'on
// s'inscrit : on choisit le club, ou la fédération.
const EQUIPE = /\b(II|III|IV|U-?\d\d|Sub-?\d\d|Under-\d\d|Reserves?|réserve|Reserves and Academy|B team|équipe (nationale|olympique|réserve|de \S+ (masculine|féminine))|national .*team|sélection nationale|dissous|disparu)\b|^(équipe|Équipe) (d['’]|de |des |du )|^(Liste|Saison|List of)\b|\b(19|20)\d\d[-–/]/i
const SELECTION = /^(Sele[cç][aãcç]|Selecci|Nationalm|Equipo (Nacional|Ol[ií]mpico|de Reservas|Ideal|de la )|Nazionale |Reprezent|Landslag)|Fußballnationalmannschaft/i
// « (féminines) », « (basketball) »… : la même maison, une autre section.
const SECTION = /\s*\((?!Oder\))[^()]*(f[ée]m|masc|wom|\bmen|vrouw|mannen|gemengd|dames|heren|ball?\b|ball |balon|бол|футз|клуб|piłka|koszyk|hokej|hockey|rugby|sport|futsal|omni|σφαίρ|ファーム|football|żużel|club|team|équipe|athlét|tennis)[^()]*\)\s*$/iu
// L'esport n'est pas proposé. « Esports » est aussi le mot catalan pour sports.
const ESPORT = /\bgaming\b|sports? électroniques|(?<!d['’])\be-?sports\b/i
const ISO = { Q756617: 'DK', Q29999: 'NL', Q55: 'NL', Q26: 'GB', Q25: 'GB', Q22: 'GB' }
const parSport = {}
const rejets = { sansNom: 0, equipe: 0, sansPays: 0, doublon: 0 }
for (const o of orgs.sort((a, b) => b.liens - a.liens || (a.nom ?? '').localeCompare(b.nom ?? ''))) {
  const nom = (o.nom ?? '').replace(/[|\n]/g, ' ').replace(/\s+/g, ' ').replace(SECTION, '').trim()
  if (!nom || /^Q\d+$/.test(nom) || nom.length < 2 || nom.length > 80) { rejets.sansNom++; continue }
  if (EQUIPE.test(nom) || SELECTION.test(nom) || ESPORT.test(nom)) { rejets.equipe++; continue }
  const code = o.pays.map((p) => pays[p]).find(Boolean) ?? o.pays.map((p) => ISO[p]).find(Boolean) ?? ''
  const genre = o.genres.includes('f') ? 'f' : o.genres.includes('a') ? 'a' : ''
  // Un pays qui n'existe plus (URSS, RDA) : le club non plus, ou il en a un autre.
  if (!code && o.pays.length) { rejets.sansPays++; continue }
  for (const s of o.sports) {
    const liste = (parSport[s] ??= new Map())
    const cle = `${cleNom(nom)}|${code}`
    if (liste.has(cle)) { rejets.doublon++; continue }
    liste.set(cle, [nom[0].toUpperCase() + nom.slice(1), code, genre, (sigles[o.id] ?? []).join(' ')].join('|').replace(/\|+$/, ''))
  }
}
for (const nom of fs.readFileSync(new URL('./centres-publics-france.txt', import.meta.url), 'utf8').split('\n').filter((l) => l && !l.startsWith('#'))) {
  parSport.omnisports.set(nom, `${nom}|FR|a`)
}
let total = 0, octets = 0
const codes = new Set()
for (const f of fs.readdirSync(sortie)) fs.unlinkSync(path.join(sortie, f))
for (const [s, liste] of Object.entries(parSport)) {
  const texte = [...liste.values()].join('\n') + '\n'
  for (const l of liste.values()) codes.add(l.split('|')[1])
  fs.writeFileSync(path.join(sortie, `${s}.txt`), texte)
  total += liste.size; octets += Buffer.byteLength(texte)
}
console.log(Object.entries(parSport).map(([s, l]) => `${s} ${l.size}`).join(' · '))
console.log({ total, mo: (octets / 1e6).toFixed(1), pays: codes.size, ...rejets })
