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
  verification: {
    moi: 'Pour échanger avec un joueur de moins de 18 ans, il faut un compte de recruteur vérifié. Demande le badge dans tes paramètres.',
    lui: "Ce compte n'est pas encore vérifié. Avant 18 ans, on n'échange qu'avec des recruteurs vérifiés.",
    observateur: 'Ce joueur a moins de 18 ans : tu pourras lui répondre, pas lui écrire en premier.',
  },
  choix: "Cette personne n'accepte pas de nouveaux messages.",
}

// Pourquoi je ne peux pas écrire à cette personne : une phrase, '' si rien ne
// s'y oppose, null en attendant la réponse. Seule la base sait (l'âge des
// joueurs n'est pas lisible par tous) ; on ne la dérange que si l'un des deux
// est une agence, un recruteur sans badge ou un observateur, ou si l'autre a
// restreint « Qui peut m'écrire ».
export function useRefusContact(moi, autre) {
  const aVerifier = (p) => !!p && (p.structure === 'agence' || (p.is_recruiter && (!p.verified || p.structure === undefined)))
  const concerne = !!autre?.id && (aVerifier(moi) || aVerifier(autre) || moi?.role === 'observer' || autre.messaging_pref !== 'all')
  const [reponse, setReponse] = useState(null) // { id, code }
  useEffect(() => {
    if (!concerne) return
    let annule = false
    supabase.rpc('contact_refuse', { p_autre: autre.id }).then(({ data, error }) => {
      // Sans réponse, on laisse écrire : la base refusera s'il le faut.
      if (!annule) setReponse({ id: autre.id, code: error ? null : data })
    })
    return () => { annule = true }
  }, [concerne, autre?.id])
  if (!concerne) return ''
  if (reponse?.id !== autre.id) return null
  if (reponse.code !== 'verification') return REFUS[reponse.code] ?? ''
  return REFUS.verification[moi?.is_recruiter ? 'moi' : autre.is_recruiter ? 'lui' : 'observateur']
}
