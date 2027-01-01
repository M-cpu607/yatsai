import { tr } from './langue.js'
// Le niveau d'un athlète : une seule question, « dans quel championnat
// joues-tu ? », et cinq réponses qui se suivent de la plus basse à la plus
// haute. L'ordre du tableau EST l'ordre des niveaux : c'est lui qui permet à
// un recruteur de demander « à partir de Régional ».
//
// Deux choses qui étaient mélangées au niveau n'en sont pas, et se
// demandent à part : être sans club (`has_club`) et être en centre de
// formation (`centre_formation`).
//
// Les identifiants sont ceux que la base accepte (contrainte
// `profiles_level_check`).
export const NIVEAUX = [
  { id: 'loisir', label: tr('Loisir'), desc: tr('Je joue pour le plaisir') },
  { id: 'departemental', label: tr('Départemental'), desc: tr('Championnat de mon département ou district') },
  { id: 'regional', label: tr('Régional'), desc: tr('Championnat de ma région ou province') },
  { id: 'national', label: tr('National'), desc: tr('Championnat national de mon pays') },
  { id: 'pro', label: tr('Pro'), desc: tr("J'ai un contrat professionnel") },
]

export const libelleNiveau = (id) => NIVEAUX.find(n => n.id === id)?.label ?? null

// « À partir de Régional » → régional, national, pro. Sans niveau demandé :
// null, c'est-à-dire tout le monde, y compris ceux qui n'ont rien indiqué.
export function niveauxAPartirDe(id) {
  const i = NIVEAUX.findIndex(n => n.id === id)
  return i < 0 ? null : NIVEAUX.slice(i).map(n => n.id)
}

// Au-dessus de « Pro » il n'y a rien : « à partir de Pro » ne veut rien dire.
export const libelleAPartirDe = (id) => (id === 'pro' ? tr('Pro') : tr('À partir de {0}', libelleNiveau(id)))

// ─── Preuve ───────────────────────────────────────────────────────
// Deux affirmations seulement demandent un justificatif, parce que ce sont
// les deux qui changent la décision d'un recruteur. Le reste est déclaré par
// le joueur, et l'application le dit.
export const exigePreuve = ({ level, centre_formation } = {}) => level === 'pro' || !!centre_formation

const prouve = (profil) => profil?.level_proof_status === 'approved'

// Ce que les autres voient du niveau, et s'il est vérifié.
export function niveauVisible(profil) {
  const label = libelleNiveau(profil?.level)
  if (!label) return null
  if (profil.level !== 'pro') return { label, verifie: false }
  return prouve(profil) ? { label, verifie: true } : null
}
export const centreFormationVisible = (profil) => !!profil?.centre_formation && prouve(profil)

// ─── Critères d'un recruteur ──────────────────────────────────────
// Rangés dans la colonne `recruiting_levels` : au plus un niveau, qui se lit
// « à partir de », puis les deux situations. Exemple : regional, sans_club.
export function lireCriteres(liste) {
  const l = liste || []
  return {
    niveauMin: NIVEAUX.find(n => l.includes(n.id))?.id ?? null,
    sansClub: l.includes('sans_club'),
    centreFormation: l.includes('centre_formation'),
  }
}
export const ecrireCriteres = ({ niveauMin, sansClub, centreFormation }) =>
  [niveauMin, sansClub && 'sans_club', centreFormation && 'centre_formation'].filter(Boolean)

export function libellesCriteres(liste) {
  const { niveauMin, sansClub, centreFormation } = lireCriteres(liste)
  return [niveauMin && libelleAPartirDe(niveauMin), sansClub && tr('Sans club'),
    centreFormation && tr('En centre de formation')].filter(Boolean)
}
