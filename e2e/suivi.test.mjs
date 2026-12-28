// node --test e2e/suivi.test.mjs
// Cinq actions où la position exacte du joueur est connue (outils/scenes) ;
// les détections (e2e/suivi/*.json) ont été relevées par le vrai COCO-SSD.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { suivre } from '../src/suivi.js'

const lire = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url)))
export function mesurer(sport, t0) {
  const images = lire(`./suivi/${sport}.json`), exact = lire(`../src/demo/media/${sport}.json`)
  const vrai = (t) => exact[Math.min(exact.length - 1, Math.round(t * 15))]
  const trajet = suivre(images, [{ t: t0, x: vrai(t0).x, y: vrai(t0).y + 0.02 }], 16 / 9)
  // Écarts en pixels, sur une vidéo affichée en 390 px de large.
  const e = trajet.map(p => { const v = vrai(p.t); return Math.hypot((p.x - v.x) * 390, (p.y - v.y) * 693) })
  return { couvert: trajet.length / images.length, bon: e.filter(x => x < 30).length / images.length }
}
for (const sport of ['foot', 'basket', 'rugby', 'hand', 'tennis']) {
  test(`${sport} : un seul toucher suit le bon joueur`, () => {
    const r = [0, 0.8, 1.6, 2.4, 3.2, 4, 4.8, 5.6].map(t => mesurer(sport, t))
    const bon = r.reduce((a, x) => a + x.bon, 0) / r.length
    console.log(`  ${sport.padEnd(7)} bon joueur ${(bon * 100).toFixed(0)} % · détail ${r.map(x => (x.bon * 100).toFixed(0)).join(' ')} · couvert ${(r.reduce((a, x) => a + x.couvert, 0) / r.length * 100).toFixed(0)} %`)
    assert.ok(bon > 0.75, `${bon}`)
  })
}

test('un second toucher corrige la fin', () => {
  const images = lire('./suivi/foot.json'), exact = lire('../src/demo/media/foot.json')
  const vrai = (t) => exact[Math.min(exact.length - 1, Math.round(t * 15))]
  const touche = (t) => ({ t, x: vrai(t).x, y: vrai(t).y + 0.02 })
  const bons = (tr) => tr.filter(p => { const v = vrai(p.t); return Math.hypot((p.x - v.x) * 390, (p.y - v.y) * 693) < 30 }).length / images.length
  const un = bons(suivre(images, [touche(0)], 16 / 9)), deux = bons(suivre(images, [touche(0), touche(3)], 16 / 9))
  console.log(`  un toucher ${(un * 100).toFixed(0)} %, corrigé ${(deux * 100).toFixed(0)} %`)
  // Au départ de l'action, un seul toucher se trompe de joueur : c'est le cas à corriger.
  assert.ok(un < 0.5 && deux > 0.8)
})
test('personne à cet endroit : pas de halo inventé', () => {
  assert.deepEqual(suivre([{ t: 0, dets: [] }, { t: 0.1, dets: [] }], [{ t: 0, x: 0.5, y: 0.5 }], 16 / 9), [])
})
