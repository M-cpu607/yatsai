import { tr, LOCALE } from './langue.js'
import { supabase } from './supabase'

// Le code du club : un recruteur vérifié donne le même code à tous ses
// joueurs, et le joueur qui le saisit est « en centre de formation » ou
// « pro » dans ce club, sans justificatif. Les règles sont dans la base
// (migration code_du_club) ; ici, on les appelle.

export const LONGUEUR_CODE = 8
export const nettoyerCode = (texte) => (texte || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LONGUEUR_CODE)
export const afficherCode = (code) => (code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code)
export const STATUTS_CLUB = { centre: tr('Centre de formation'), pro: tr('Pro') }
// Une date sans heure se lit à midi : à minuit UTC, elle reculerait d'un
// jour sur un téléphone réglé à l'ouest de Greenwich.
export const dateLongue = (jour) => new Date(`${jour}T12:00:00`).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' })

// { club, statut, expire_le }, ou null si le code n'est pas valable.
export async function lireCode(code) {
  const { data, error } = await supabase.rpc('lire_code_club', { p_code: code })
  if (error) throw error
  return data
}
export const utiliserCode = (code) => supabase.rpc('utiliser_code_club', { p_code: code })
export const quitterClub = () => supabase.rpc('quitter_club')
export async function monClub() {
  const { data, error } = await supabase.rpc('mon_club')
  if (error) throw error
  return data
}

// Saisi à l'inscription, alors que le compte n'existe pas encore :
// l'application l'applique au premier chargement du profil.
let codeInscription = null
export function noterCodeInscription(code) { codeInscription = code }
export function prendreCodeInscription() {
  const c = codeInscription
  codeInscription = null
  return c
}
