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

// Puis-je échanger avec cette personne ? L'âge des joueurs n'est pas
// lisible par tous : seule la base sait répondre, et on ne la dérange que si
// l'un des deux est une agence. Rend true, false, ou null en attendant.
export function useContactInterdit(maStructure, autre) {
  const concerne = !!autre?.id && (maStructure === 'agence' || autre.structure === 'agence'
    || (autre.is_recruiter && autre.structure === undefined))
  const [reponse, setReponse] = useState(null) // { id, interdit }
  useEffect(() => {
    if (!concerne) return
    let annule = false
    supabase.rpc('contact_interdit', { p_autre: autre.id }).then(({ data, error }) => {
      // Sans réponse, on laisse écrire : la base refusera s'il le faut.
      if (!annule) setReponse({ id: autre.id, interdit: !error && data === true })
    })
    return () => { annule = true }
  }, [concerne, autre?.id])
  if (!concerne) return false
  return reponse?.id === autre.id ? reponse.interdit : null
}
export const TEXTE_INTERDIT = 'Une agence et un joueur de moins de 18 ans ne peuvent pas échanger sur Yatsai.'
