// node --test e2e/sports.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { SPORTS, posteLisible } from '../src/sports.js'
import { comprendreRecherche } from '../src/comprendreRecherche.js'
import { chercherOrganisations, cleNom, lireListe } from '../src/organisations.js'

const sql = fs.readdirSync(new URL('../supabase/migrations/', import.meta.url)).sort()
  .map((f) => fs.readFileSync(new URL(`../supabase/migrations/${f}`, import.meta.url), 'utf8')).join('\n')
const fichier = (s) => fs.readFileSync(new URL(`../src/organisations/${s}.txt`, import.meta.url), 'utf8')

test("l'application et la base ont les mêmes sports", () => {
  const base = [...sql.matchAll(/insert into public\.sports [^;]*;/g)].flatMap((b) => [...b[0].matchAll(/^\s*\('([\w-]+)',/gm)].map((m) => m[1]))
  const retires = new Set([...sql.matchAll(/delete from public\.sports where id = '([\w-]+)';/g)].map((m) => m[1]))
  assert.deepEqual([...new Set(base)].filter((id) => !retires.has(id)).sort(), SPORTS.map((s) => s.id).sort())
  assert.equal(new Set(SPORTS.map((s) => s.label)).size, SPORTS.length)
})

test('chaque sport se retrouve par son nom et ses mots', () => {
  for (const s of SPORTS) for (const mot of [s.label, ...s.mots]) assert.equal(comprendreRecherche(mot).filtres.sport, s.id, mot)
})

test('un poste obscur porte le nom de son sport', () => {
  assert.equal(posteLisible({ sport: 'foot', position: 'Avant-centre' }), 'Avant-centre')
  assert.equal(posteLisible({ sport: 'patinage', position: 'Vitesse' }), 'Patinage, vitesse')
  assert.equal(posteLisible({ sport: 'kickboxing', position: 'K-1' }), 'K-1')
  assert.equal(posteLisible({ sport: 'judo' }), 'Judo')
})

test('chercher un club', () => {
  const l = lireListe('Racing Club|AR\nParis Saint-Germain|FR||PSG\nRacing Club de France|FR\nFédération française|FR|f\nFC København|DK\nCREPS de Bordeaux|FR|a\n')
  const n = (...a) => chercherOrganisations(l, ...a).map((o) => o.nom)
  assert.deepEqual(n('psg'), ['Paris Saint-Germain'])
  assert.deepEqual(n('saint germain'), ['Paris Saint-Germain'])
  assert.deepEqual(n('racing', { pays: 'France' }), ['Racing Club de France', 'Racing Club'])
  assert.deepEqual(n('kobenhavn'), ['FC København'])
  assert.deepEqual(n('fr', { structure: 'federation' }), ['Fédération française'])
  assert.deepEqual(n('creps', { structure: 'federation' }), ['CREPS de Bordeaux'])
  assert.deepEqual(n('p'), [])
  assert.equal(cleNom('A.S. Saint-Étienne'), 'as saint etienne')
})

test('les listes livrées sont propres', () => {
  for (const s of [...SPORTS.map((x) => x.id), 'omnisports']) {
    for (const l of fichier(s).split('\n').filter(Boolean)) {
      assert.match(l, /^[^|]{2,80}(\|([A-Z]{2})?(\|[fa]?(\|[\p{Lu}\d ]+)?)?)?$/u, `${s} : ${l}`)
    }
  }
  const foot = lireListe(fichier('foot'))
  for (const [q, attendu] of [['psg', 'Paris Saint-Germain'], ['real madrid', 'Real Madrid'], ['asse', 'Saint-Étienne'], ['wydad', 'Wydad'], ['boca juniors', 'Boca Juniors']]) {
    assert.ok(chercherOrganisations(foot, q).some((o) => o.nom.includes(attendu)), q)
  }
})
