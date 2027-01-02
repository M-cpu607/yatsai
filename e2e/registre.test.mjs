// node --test e2e/registre.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { domaineRecent } from '../supabase/functions/codes-email/registre.ts'

const il_y_a = (jours) => new Date(Date.now() - jours * 864e5).toISOString()
const registre = (domaines, vus = []) => async (url) => {
  const d = url.split('/').pop(); vus.push(d)
  return d in domaines ? Response.json({ events: [{ eventAction: 'expiration', eventDate: il_y_a(-300) }, { eventAction: 'registration', eventDate: domaines[d] }] }) : new Response('', { status: 404 })
}

test('un domaine de moins d\'un an est signalé', async () => {
  assert.equal(await domaineRecent('a@club.com', registre({ 'club.com': il_y_a(20) })), true)
  assert.equal(await domaineRecent('a@club.com', registre({ 'club.com': il_y_a(4000) })), false)
})
test('un sous-domaine remonte au domaine, sans donner l\'adresse', async () => {
  const vus = []
  assert.equal(await domaineRecent('camille@Pro.Club.co.uk', registre({ 'club.co.uk': il_y_a(5), 'co.uk': il_y_a(9000) }, vus)), true)
  assert.deepEqual(vus, ['pro.club.co.uk', 'club.co.uk'])
})
test('pays sans registre : pas récent ; registre en panne ou sans date : on ne sait pas', async () => {
  assert.equal(await domaineRecent('a@club.de', registre({})), false)
  assert.equal(await domaineRecent('a@club.de', async () => { throw new Error('délai') }), null)
  assert.equal(await domaineRecent('a@club.de', async () => new Response('', { status: 429 })), null)
  assert.equal(await domaineRecent('a@club.de', async () => Response.json({})), null)
})

test('la liste des clubs du monde est bien formée', () => {
  const lignes = fs.readFileSync(new URL('../outils/organisations/domaines-du-monde.txt', import.meta.url), 'utf8').trimEnd().split('\n').map((l) => l.split('|'))
  assert.ok(lignes.length > 10000)
  assert.equal(new Set(lignes.map((l) => l[0])).size, lignes.length)
  for (const [d, genre, ...noms] of lignes) {
    assert.match(d, /^[a-z0-9.-]+\.[a-z]{2,}$|^[a-z0-9.-]+\.xn--[a-z0-9-]+$/)
    assert.ok(['', 'f', 'p'].includes(genre))
    assert.ok(noms.length && noms.every((n) => n.length > 1 && n.length <= 80))
    assert.ok(!/^(gmail|yahoo|hotmail|outlook|orange|free|facebook|wixsite|google)\.|(^|\.)edu$/.test(d), d)
  }
})
