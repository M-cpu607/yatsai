import { tr, trServeur, LANGUE } from './langue.js'
import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { supabase } from './supabase'
import { C } from './theme'
import { emailValide } from './accordParental'

// Prouver une adresse e-mail : on la tape, un code y arrive, on tape le code.
// Sert à l'adresse de club d'un recruteur et au changement d'adresse du
// compte. L'e-mail part de la fonction Edge codes-email.

const DELAI_RENVOI = 60
const champ = 'w-full px-4 py-3 rounded-xl text-base outline-none'
const styleChamp = { backgroundColor: C.bg, color: C.text }

// enCours : { email, secondes } si un code attend déjà.
// valider(code) rend { erreur } ou le résultat, transmis à onValide.
// children : ce qu'on dit avant d'envoyer le code.
export function CodeEmail({ usage, libelle, enCours, valider, onValide, children }) {
  const [email, setEmail] = useState(enCours?.email ?? '')
  const [envoyeA, setEnvoyeA] = useState(enCours?.email ?? null)
  const [code, setCode] = useState('')
  const [attente, setAttente] = useState(enCours ? Math.max(0, DELAI_RENVOI - enCours.secondes) : 0)
  const [occupe, setOccupe] = useState(null) // 'envoi' | 'code'
  const [retour, setRetour] = useState(null) // { ok, texte }

  useEffect(() => {
    if (attente <= 0) return
    const t = setTimeout(() => setAttente((n) => n - 1), 1000)
    return () => clearTimeout(t)
  }, [attente])

  const envoyer = async (e) => {
    e?.preventDefault()
    const adresse = email.trim().toLowerCase()
    setOccupe('envoi'); setRetour(null)
    const { data, error } = await supabase.functions.invoke('codes-email', { body: { usage, email: adresse, langue: LANGUE } })
    setOccupe(null)
    if (!data?.envoye) {
      if (error) console.error('Envoi du code :', error)
      setRetour({ texte: trServeur(data?.erreur) || tr("L'e-mail n'est pas parti. Réessaie dans un instant.") }); return
    }
    if (envoyeA) setRetour({ ok: true, texte: tr("Nouveau code envoyé. L'ancien ne marche plus.") })
    setEnvoyeA(adresse); setCode(''); setAttente(DELAI_RENVOI)
  }
  const verifier = async (e) => {
    e.preventDefault()
    setOccupe('code'); setRetour(null)
    const r = await valider(code)
    setOccupe(null)
    if (r.erreur) setRetour({ texte: trServeur(r.erreur) || tr('Réessaie dans un instant.') })
    else onValide(r)
  }

  const pret = envoyeA ? code.length === 6 : emailValide(email)
  const message = retour && (
    <p role={retour.ok ? 'status' : 'alert'} className="text-sm font-semibold" style={{ color: retour.ok ? C.green : C.red }}>{retour.texte}</p>
  )
  const bouton = (texte) => (
    <button type="submit" disabled={!!occupe || !pret}
      className="w-full h-12 rounded-full text-sm font-bold flex items-center justify-center gap-2"
      style={{ backgroundColor: C.text, color: C.bg, opacity: occupe || !pret ? 0.45 : 1 }}>
      {(envoyeA ? occupe === 'code' : occupe) && <Loader2 size={16} className="animate-spin" />}{texte}
    </button>
  )

  if (!envoyeA) return (
    <form onSubmit={envoyer} noValidate className="space-y-3">
      {children}
      <input type="email" inputMode="email" autoCapitalize="none" autoCorrect="off" autoComplete="off" value={email} maxLength={254}
        onChange={(e) => { setEmail(e.target.value); setRetour(null) }} aria-label={libelle} placeholder={libelle} className={champ} style={styleChamp} />
      {message}
      {bouton(tr('Recevoir un code'))}
    </form>
  )
  return (
    <form onSubmit={verifier} className="space-y-3">
      <p className="text-sm leading-relaxed" style={{ color: C.textDim }}>
        {tr('Un code à 6 chiffres est parti à {0}. Regarde aussi dans les indésirables.', <strong dir="ltr" className="break-words" style={{ color: C.text }}>{envoyeA}</strong>)}
      </p>
      <input type="text" inputMode="numeric" autoComplete="one-time-code" aria-label={tr('Code à 6 chiffres')} placeholder="000000"
        value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setRetour(null) }}
        className="code w-full h-14 rounded-xl text-center text-2xl font-bold outline-none"
        style={{ ...styleChamp, letterSpacing: '0.3em', fontVariantNumeric: 'tabular-nums' }} />
      {message}
      {bouton(tr('Confirmer'))}
      <div className="flex flex-wrap justify-center gap-x-4">
        <button type="button" onClick={() => envoyer()} disabled={!!occupe || attente > 0} className="h-11 text-sm font-semibold"
          style={{ color: attente > 0 ? C.textMute : C.text }}>
          {attente > 0 ? tr('Renvoyer un code dans {0} s', attente) : tr('Renvoyer un code')}
        </button>
        <button type="button" onClick={() => { setEnvoyeA(null); setRetour(null) }} disabled={!!occupe} className="h-11 text-sm" style={{ color: C.textDim }}>{tr("Changer d'adresse")}</button>
      </div>
    </form>
  )
}
