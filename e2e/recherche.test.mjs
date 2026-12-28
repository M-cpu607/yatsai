// node --test e2e/recherche.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { comprendreRecherche } from '../src/comprendreRecherche.js'

// Les intitulés réels de la table `positions`.
const P = (t) => t.split(' | ').map(x => { const [id, label] = x.split('='); return { id, label } })
const postesParSport = {
  basket: P('meneur=Meneur | arriere=Arrière | ailier=Ailier | ailier_fort=Ailier fort | pivot=Pivot'),
  cricket: P('gardien_guichet=Gardien de guichet'),
  foot: P('gardien=Gardien de but | lateral_droit=Latéral droit | lateral_gauche=Latéral gauche | defenseur_central=Défenseur central | milieu_defensif=Milieu défensif | milieu_central=Milieu central | milieu_offensif=Milieu offensif | ailier_droit=Ailier droit | ailier_gauche=Ailier gauche | attaquant=Attaquant | avant_centre=Avant-centre'),
  hand: P('gardien=Gardien de but | ailier_gauche=Ailier gauche | pivot=Pivot'),
  rugby: P("demi_melee=Demi de mêlée | demi_ouverture=Demi d'ouverture | ailier=Ailier"),
  volley: P('attaquant_recepteur=Attaquant-réceptionneur | libero=Libéro'),
}
const lire = (t) => comprendreRecherche(t, { postesParSport })
const cas = [
  ['un attaquant de moins de 18 ans à Bordeaux', { positionIds: ['attaquant', 'avant_centre'], sport: 'foot', ageMin: 10, ageMax: 17, city: 'Bordeaux' }, ''],
  ['Je cherche une gardienne à lyon', { positionIds: ['gardien'], sport: 'foot', gender: 'F', city: 'Lyon' }, ''],
  ['ailier droit U19', { positionIds: ['ailier_droit'], sport: 'foot', ageMin: 10, ageMax: 18 }, ''],
  ['meneur basket entre 16 et 20 ans', { positionIds: ['meneur'], sport: 'basket', ageMin: 16, ageMax: 20 }, ''],
  ['pivot de hand semi-pro', { positionIds: ['pivot'], sport: 'hand', niveauMin: 'national' }, ''],
  ['joueuse de tennis 17 ans', { sport: 'tennis', gender: 'F', ageMin: 17, ageMax: 17 }, ''],
  ['attaquant rapide à Aix-en-Provence', { positionIds: ['attaquant', 'avant_centre'], sport: 'foot', city: 'Aix-en-Provence' }, 'rapide'],
  ['défenseur près de Saint-Étienne', { positionIds: ['defenseur_central'], sport: 'foot', city: 'Saint-Étienne' }, ''],
  ['un milieu à Rennes', { positionIds: ['milieu_defensif', 'milieu_central', 'milieu_offensif'], sport: 'foot', city: 'Rennes' }, ''],
  ['milieu défensif', { positionIds: ['milieu_defensif'], sport: 'foot' }, ''],
  ['latérale gauche', { positionIds: ['lateral_gauche'], sport: 'foot' }, ''],
  ['ailier fort de basket', { positionIds: ['ailier_fort'], sport: 'basket' }, ''],
  ['demi de mêlée U21', { positionIds: ['demi_melee'], sport: 'rugby', ageMin: 10, ageMax: 20 }, ''],
  ['attaquant volley', { positionIds: ['attaquant_recepteur'], sport: 'volley' }, ''],
  ['football américain amateur', { sport: 'football-us' }, 'amateur'],
  ['plus de 20 ans, sans club', { ageMin: 21, ageMax: 100, sansClub: true }, ''],
  ['un gardien niveau régional sans club', { positionIds: ['gardien'], sport: 'foot', niveauMin: 'regional', sansClub: true }, ''],
  ['une joueuse de tennis en national ou plus', { sport: 'tennis', gender: 'F', niveauMin: 'national' }, ''],
  ['ailier gauche R1 de moins de 20 ans', { positionIds: ['ailier_gauche'], sport: 'foot', niveauMin: 'regional', ageMin: 10, ageMax: 19 }, ''],
  ['meneur en centre de formation à Rennes', { positionIds: ['meneur'], sport: 'basket', centreFormation: true, city: 'Rennes' }, ''],
  ['attaquant pro', { positionIds: ['attaquant', 'avant_centre'], sport: 'foot', niveauMin: 'pro' }, ''],
  ['au moins départemental, sans club', { niveauMin: 'departemental', sansClub: true }, ''],
]
for (const [phrase, attendu, reste] of cas) {
  test(phrase, () => { const r = lire(phrase); assert.deepEqual(r.filtres, attendu); assert.equal(r.reste, reste) })
}
for (const nom of ['Kylian Benga', 'AS Bordeaux U', 'Handrick', 'Stade Rennais', '', 'Marie Defoot']) {
  test(`un nom n'est pas une description : « ${nom} »`, () => assert.equal(lire(nom).aCompris, false))
}
