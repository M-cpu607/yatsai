// Le dossier d'un joueur, et ce que le recruteur en a dit.
import { libelleNiveau } from './niveaux'

export const VIDEOS_MAX = 3
export const MESSAGE_MAX = 1500

// `mineur` : on rappelle d'en parler aux parents avant de se déplacer.
export const REPONSES = [
  { id: 'accepted', bouton: 'Je veux te voir',
    texte: (mineur) => `J'ai regardé ton dossier et j'aimerais te voir jouer.${mineur ? ' Parles-en à tes parents, puis dis-moi quand tu es disponible.' : ' Dis-moi quand tu es disponible.'}` },
  { id: 'later', bouton: 'Pas tout de suite',
    texte: () => "J'ai regardé ton dossier. Continue à travailler et renvoie-le-moi dans trois mois." },
  { id: 'refused', bouton: 'Pas cette fois',
    texte: () => "Merci pour ton dossier. Ce ne sera pas pour cette fois, je te souhaite une belle saison." },
]

// Où en est un dossier, en deux mots. `fort` : la bonne nouvelle.
export function etatDossier({ status, viewed_at, lu }) {
  if (status === 'accepted') return { texte: 'Veut te voir', fort: true }
  if (status === 'later') return { texte: 'Dans 3 mois' }
  if (status === 'refused') return { texte: 'Pas cette fois' }
  return { texte: viewed_at || lu ? 'Lu' : 'Envoyé' }
}

// Ce qui manque au dossier, dans l'ordre où un recruteur le cherche.
export function manques(profil, nbVideos) {
  return [
    !nbVideos && 'une vidéo', !profil?.sport && 'ton sport', !profil?.position_id && !profil?.position && 'ton poste',
    !libelleNiveau(profil?.level) && 'ton niveau', !profil?.city_private && 'ta ville', !profil?.bio && 'quelques mots sur toi',
  ].filter(Boolean)
}

export const distanceLisible = (km) => (km == null ? null : km < 1 ? 'dans ta ville' : `à ${km} km`)
