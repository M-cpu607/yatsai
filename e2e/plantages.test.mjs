// node --test e2e/plantages.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { nettoyer, estNormal, decrireAppareil, rapport } from '../src/plantages.js'
import { message } from '../supabase/functions/alerte-moderation/message.ts'

test('un rapport ne désigne personne', () => {
  const t = nettoyer('Refus pour lea.martin@exemple.fr (11111111-1111-4111-8111-111111111111), tél. 06 12 34 56 78, https://x.supabase.co/rest/v1/profiles?id=eq.3 eyJhbGci.eyJzdWIi.abc')
  for (const secret of ['lea', '1111', '06 12', 'supabase', 'eq.3', 'eyJ']) assert.ok(!t.includes(secret), `${secret} dans : ${t}`)
  assert.equal(nettoyer('at FeedView (capacitor://localhost/assets/App-Bx1.js:5120:14)'), 'at FeedView (App-Bx1.js:5120:14)')
})

test('une coupure de réseau n\'est pas un plantage', () => {
  for (const m of ['Load failed', 'Failed to fetch', 'TypeError: Failed to fetch', 'ResizeObserver loop completed with undelivered notifications.']) assert.ok(estNormal(new Error(m)), m)
  assert.ok(estNormal(Object.assign(new Error('x'), { name: 'AbortError' })))
  for (const m of ["undefined is not an object (evaluating 'a.b')", 'Failed to fetch dynamically imported module: App.js']) assert.ok(!estNormal(new TypeError(m)), m)
  assert.ok(!estNormal(undefined))
})

test('le téléphone est décrit sans son modèle', () => {
  assert.equal(decrireAppareil('Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15'), 'iPhone, iOS 18.5')
  assert.equal(decrireAppareil('Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36'), 'Android 15')
})

test('le rapport dit où regarder', () => {
  const chrome = Object.assign(new TypeError('a.b is null'), { stack: 'TypeError: a.b is null\n    at FeedView (http://x/assets/App.js:5:2)\n    at f (http://x/assets/App.js:9:1)' })
  const safari = Object.assign(new TypeError('a.b is null'), { stack: 'FeedView@capacitor://localhost/assets/App.js:5:2\nf@capacitor://localhost/assets/App.js:9:1' })
  assert.equal(rapport('erreur', chrome, 'fil').message, 'TypeError : a.b is null')
  assert.equal(rapport('erreur', chrome, 'fil').pile, 'at FeedView (App.js:5:2)\nat f (App.js:9:1)')
  assert.equal(rapport('erreur', safari, 'fil').pile, 'FeedView@App.js:5:2\nf@App.js:9:1')
  assert.equal(rapport('erreur', null, 'fil').message, 'Erreur sans message')
})

test("l'e-mail annonce les plantages", () => {
  const rien = { signalements: 0, urgents: [], videos: 0, recruteurs: 0, niveaux: 0 }
  assert.equal(message({ ...rien, plantages: 2 }).sujet, 'Yatsai a planté : 2 nouveaux plantages')
  assert.equal(message({ ...rien, videos: 1, plantages: 1 }).sujet, 'Modération : 1 vidéo à vérifier, 1 nouveau plantage')
  assert.equal(message({ ...rien, videos: 1 }).sujet, 'Modération : 1 vidéo à vérifier')
})
