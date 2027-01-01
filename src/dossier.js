// Le dossier d'un joueur, et ce que le recruteur en a dit.
import { tr } from './langue.js'
import { libelleNiveau } from './niveaux'

export const VIDEOS_MAX = 3
export const MESSAGE_MAX = 1500

// `mineur` : on rappelle d'en parler aux parents avant de se déplacer.
export const REPONSES = [
  { id: 'accepted', bouton: tr('Je veux te voir'),
    texte: (mineur) => tr("J'ai regardé ton dossier et j'aimerais te voir jouer.") + ' ' + (mineur ? tr('Parles-en à tes parents, puis dis-moi quand tu es disponible.') : tr('Dis-moi quand tu es disponible.')) },
  { id: 'later', bouton: tr('Pas tout de suite'),
    texte: () => tr("J'ai regardé ton dossier. Continue à travailler et renvoie-le-moi dans trois mois.") },
  { id: 'refused', bouton: tr('Pas cette fois'),
    texte: () => tr('Merci pour ton dossier. Ce ne sera pas pour cette fois, je te souhaite une belle saison.') },
]

// Où en est un dossier, en deux mots. `fort` : la bonne nouvelle.
export function etatDossier({ status, viewed_at, lu }) {
  if (status === 'accepted') return { texte: tr('Veut te voir'), fort: true }
  if (status === 'later') return { texte: tr('Dans 3 mois') }
  if (status === 'refused') return { texte: tr('Pas cette fois') }
  return { texte: viewed_at || lu ? tr('Lu') : tr('Envoyé') }
}

// Ce qui manque au dossier, dans l'ordre où un recruteur le cherche.
export function manques(profil, nbVideos) {
  return [
    !nbVideos && tr('une vidéo'), !profil?.sport && tr('ton sport'), !profil?.position_id && !profil?.position && tr('ton poste'),
    !libelleNiveau(profil?.level) && tr('ton niveau'), !profil?.city_private && tr('ta ville'), !profil?.bio && tr('quelques mots sur toi'),
  ].filter(Boolean)
}

export const distanceLisible = (km) => (km == null ? null : km < 1 ? tr('dans ta ville') : tr('à {0} km', km))
