import { useEffect, useState } from 'react'
import { supabase } from './supabase'

// Pour qui recrute-t-on ? Les conséquences sont dans la base (migration
// clubs_et_agences) : une agence n'a ni badge, ni code de club, ni échange
// avec un joueur de moins de 18 ans.
export const STRUCTURES = [
  { id: 'club', nom: 'Un club', detail: 'Club, académie, centre de formation', exemple: 'Ex : Paris Saint-Germain' },
  { id: 'federation', nom: 'Une fédération', detail: 'Fédération, pôle espoirs, CREPS, INSEP', exemple: 'Ex : CREPS de Bordeaux' },
  { id: 'agence', nom: 'Une agence, ou à ton compte', detail: 'Agent, agence de joueurs, recruteur indépendant', exemple: "Nom de l'agence, ou le tien" },
]
export const structure = (id) => STRUCTURES.find(s => s.id === id)
export const fonction = (profil) => (profil?.structure === 'agence' ? 'Agence' : 'Recruteur')

const REFUS = {
  agence: 'Une agence et un joueur de moins de 18 ans ne peuvent pas échanger sur Yatsai.',
  choix: "Cette personne n'accepte pas de nouveaux messages.",
}

// Pourquoi je ne peux pas écrire à cette personne : une phrase, '' si rien ne
// s'y oppose, null en attendant la réponse. Seule la base sait (l'âge des
// joueurs n'est pas lisible par tous) ; on ne la dérange que si un des deux
// est une agence, ou si l'autre a restreint « Qui peut m'écrire ».
export function useRefusContact(maStructure, autre) {
  const concerne = !!autre?.id && (maStructure === 'agence' || autre.structure === 'agence'
    || (autre.is_recruiter && autre.structure === undefined) || autre.messaging_pref !== 'all')
  const [reponse, setReponse] = useState(null) // { id, refus }
  useEffect(() => {
    if (!concerne) return
    let annule = false
    supabase.rpc('contact_refuse', { p_autre: autre.id }).then(({ data, error }) => {
      // Sans réponse, on laisse écrire : la base refusera s'il le faut.
      if (!annule) setReponse({ id: autre.id, refus: error ? '' : REFUS[data] ?? '' })
    })
    return () => { annule = true }
  }, [concerne, autre?.id])
  if (!concerne) return ''
  return reponse?.id === autre.id ? reponse.refus : null
}
