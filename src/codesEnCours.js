import { LANGUE } from './langue.js'
import { supabase } from './supabase'

// Les codes en cours : aller lire son e-mail a pu fermer l'application.
export async function mesCodes() {
  const { data, error } = await supabase.rpc('mes_codes_email')
  if (error) console.error('Codes en cours :', error)
  return data?.en_cours ?? {}
}

// Changer l'adresse du compte. Rend { email } ou { erreur }.
export async function changerAdresse(code) {
  const { data, error } = await supabase.functions.invoke('codes-email', { body: { code, langue: LANGUE } })
  if (error) console.error("Changement d'adresse :", error)
  if (data?.email) await supabase.auth.refreshSession()
  return data ?? { erreur: "L'adresse n'a pas été changée. Réessaie." }
}
