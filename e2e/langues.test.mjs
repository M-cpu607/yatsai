// node --test e2e/langues.test.mjs
// Une phrase ajoutée dans l'application doit exister dans toutes les langues.
// Il en manque ? node outils/langues/extraire.mjs --manque
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { LANGUES, langueDuTelephone, PATRONS_SERVEUR } from '../src/langue.js'
import { toutes } from '../outils/langues/extraire.mjs'
import { comprendreRecherche } from '../src/comprendreRecherche.js'

const phrases = [...toutes()]
const variables = (x) => [...new Set(x.match(/\{\d+\}/g) || [])].sort().join()
const P = (t) => t.split(' | ').map((x) => { const [id, label] = x.split('='); return { id, label } })
const postesParSport = {
  basket: P('meneur=Meneur | pivot=Pivot'),
  foot: P('gardien=Gardien de but | attaquant=Attaquant | avant_centre=Avant-centre'),
  hand: P('gardien=Gardien de but | pivot=Pivot'),
}
// Un bouton cité dans une phrase porte le même nom que le bouton lui-même.
const CITATIONS = phrases.flatMap((p) => [...p.matchAll(/« ([^»{]+) »/g)].map((m) => [p, m[1]])).filter(([, b]) => phrases.includes(b))
CITATIONS.push(['Écris SUPPRIMER', 'SUPPRIMER'])

test('le téléphone choisit la langue, l\'anglais pour les autres', () => {
  assert.equal(langueDuTelephone(['pt-BR', 'en-US']), 'pt')
  assert.equal(langueDuTelephone(['ja-JP', 'es-MX']), 'es')
  assert.equal(langueDuTelephone(['ja-JP']), 'en')
  assert.equal(langueDuTelephone(undefined), 'en')
})

for (const { id, nom } of LANGUES.filter((l) => l.id !== 'fr')) {
  const c = JSON.parse(fs.readFileSync(new URL(`../src/langues/${id}.json`, import.meta.url), 'utf8'))
  test(`${nom} : aucune phrase ne manque`, () => assert.deepEqual(phrases.filter((p) => !c[p]?.trim()), []))
  test(`${nom} : aucune phrase en trop`, () => { const s = new Set(phrases); assert.deepEqual(Object.keys(c).filter((k) => !s.has(k)), []) })
  test(`${nom} : les variables sont toutes là`, () => assert.deepEqual(Object.entries(c).filter(([k, v]) => variables(k) !== variables(v)), []))
  test(`${nom} : les phrases de la base sont traduites`, () => assert.deepEqual([...PATRONS_SERVEUR].filter((p) => c[p] === p), []))
  test(`${nom} : les boutons cités portent leur nom`, () => {
    assert.ok(CITATIONS.length > 8)
    assert.deepEqual(CITATIONS.filter(([phrase, bouton]) => !c[phrase].includes(c[bouton])).map(([phrase, bouton]) => `${c[phrase]} ≠ ${c[bouton]}`), [])
  })
  test(`${nom} : les exemples de recherche sont compris`, () => {
    const lire = (t) => comprendreRecherche(c[t], { postesParSport, langue: id })
    const a = lire('Un attaquant de moins de 18 ans')
    assert.deepEqual([a.filtres.positionIds, a.filtres.ageMax, a.reste], [['attaquant', 'avant_centre'], 17, ''], c['Un attaquant de moins de 18 ans'])
    const b = lire('Une gardienne à Rennes')
    assert.deepEqual([b.filtres.positionIds, b.filtres.gender, b.filtres.city, b.reste], [['gardien'], 'F', 'Rennes', ''])
    const m = lire('Un meneur de basket')
    assert.deepEqual([m.filtres.sport, m.filtres.positionIds, m.reste], ['basket', ['meneur'], ''])
  })
}
