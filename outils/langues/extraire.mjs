// Toutes les phrases à traduire : celles du code (tr('…')), celles que la base
// écrit en français, et les libellés des postes et niveaux.
//
//   node outils/langues/extraire.mjs            la liste
//   node outils/langues/extraire.mjs --manque   ce qui manque, par langue
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { PATRONS_SERVEUR, POSTES_PAR_SPORT, LANGUES } from '../../src/langue.js'
const R = createRequire(import.meta.url)
const { parse } = R('@babel/parser')
const traverse = R('@babel/traverse').default
const racine = new URL('../../', import.meta.url)

// Refus écrits par la base, sans variable.
export const SERVEUR = fs.readFileSync(new URL('./serveur.txt', import.meta.url), 'utf8').split('\n').filter((l) => l && !l.startsWith('#'))

export function phrasesDuCode() {
  const s = new Set()
  for (const f of fs.readdirSync(new URL('src/', racine)).filter((x) => /\.jsx?$/.test(x))) {
    const ast = parse(fs.readFileSync(new URL(`src/${f}`, racine), 'utf8'), { sourceType: 'module', plugins: ['jsx'] })
    traverse(ast, { CallExpression({ node }) { if (node.callee.name === 'tr' && node.arguments[0]?.type === 'StringLiteral') s.add(node.arguments[0].value.trim()) } })
  }
  // Libellés rangés dans des tableaux de la recherche.
  for (const x of ['Avant-centre', 'Attaquant', 'Gardien', 'Ailier', 'Latéral', 'Défenseur', 'Milieu', 'Meneur', 'Pivot', 'National et plus', 'Régional et plus', 'Départemental et plus']) s.add(x)
  return s
}
export function postes() {
  const s = new Set()
  for (const f of fs.readdirSync(new URL('supabase/migrations/', racine)).sort()) {
    const sql = fs.readFileSync(new URL(`supabase/migrations/${f}`, racine), 'utf8')
    for (const [bloc] of sql.matchAll(/insert into public\.positions[^;]*;/gi)) for (const m of bloc.matchAll(/\(\s*'([\w-]+)'\s*,\s*'([\w-]+)'\s*,\s*'((?:[^']|'')+)'/g)) s.add(m[3].replace(/''/g, "'"))
  }
  return s
}
export const toutes = () => new Set([...phrasesDuCode(), ...PATRONS_SERVEUR, ...SERVEUR, ...postes(), ...POSTES_PAR_SPORT])

if (process.argv[1]?.endsWith('extraire.mjs')) {
  const t = [...toutes()]
  if (!process.argv.includes('--manque')) console.log(t.join('\n'))
  else for (const { id } of LANGUES.slice(1)) {
    const f = new URL(`src/langues/${id}.json`, racine)
    const c = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}
    const m = t.filter((x) => !c[x]); console.log(`== ${id} : ${m.length}`); if (m.length < 200) console.log(m.join('\n'))
  }
}
