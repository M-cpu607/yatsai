// Accord parental, côté enfant : compte inactif tant que le code reçu par
// son parent n'est pas saisi ici. L'e-mail part de la fonction Edge
// accord-parental ; le code n'arrive jamais sur ce téléphone.
import { tr, trServeur, LANGUE } from './langue.js'
import { useEffect, useState } from 'react'
import { Loader2, ShieldCheck } from 'lucide-react'
import { supabase } from './supabase'
import { C } from './theme'
import { ModaleDocument } from './EcranConditions'
import { emailValide, prendreParentInscription } from './accordParental'

const DELAI_RENVOI = 60

const champ = 'w-full h-14 px-4 rounded-2xl text-base outline-none'
const styleChamp = { backgroundColor: C.surface, color: C.text, border: `1px solid ${C.border}` }

// Renvoie le message d'erreur, ou null si l'e-mail est parti.
async function envoyerCode(nom, email) {
  const { data, error } = await supabase.functions.invoke('accord-parental', {
    body: { nom: nom.trim(), email: email.trim(), langue: LANGUE },
  })
  if (data?.envoye) return null
  if (error) console.error('Envoi du code au parent :', error)
  return trServeur(data?.erreur) || tr("L'e-mail n'est pas parti. Réessaie dans un instant.")
}

export function EcranAttenteAccord({ onAccorde, onDeconnexion }) {
  const [demande, setDemande] = useState(null)      // { parent_name, parent_email }, une fois le code envoyé
  const [chargement, setChargement] = useState(true)
  const [edition, setEdition] = useState(false)
  const [nom, setNom] = useState('')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [attente, setAttente] = useState(0)
  const [enCours, setEnCours] = useState(null)      // 'envoi' | 'code'
  const [erreur, setErreur] = useState(null)
  const [info, setInfo] = useState(null)
  const [doc, setDoc] = useState(null)

  useEffect(() => {
    if (attente <= 0) return
    const t = setTimeout(() => setAttente(n => n - 1), 1000)
    return () => clearTimeout(t)
  }, [attente])

  // Relit à qui le code a été envoyé : le serveur fait foi.
  const relire = async () => {
    const { data, error } = await supabase.rpc('mon_accord_parental')
    if (error) { console.error('Lecture de la demande d\'accord :', error); return }
    const d = data?.[0]
    if (d) { setNom(d.parent_name); setEmail(d.parent_email) }
    const envoye = d && d.secondes !== null
    setDemande(envoye ? d : null)
    setAttente(envoye ? Math.max(0, DELAI_RENVOI - d.secondes) : 0)
  }

  // À l'ouverture : si le parent a été désigné à l'inscription, le code part
  // de lui-même ; sinon on reprend la demande qui existe déjà.
  useEffect(() => {
    ;(async () => {
      const parent = prendreParentInscription()
      const err = parent && await envoyerCode(parent.nom, parent.email)
      await relire()
      if (err) { setErreur(err); setNom(parent.nom); setEmail(parent.email) }
      setChargement(false)
    })()
  }, [])

  const envoyer = async (e) => {
    e?.preventDefault()
    const renvoi = !formulaire
    setEnCours('envoi'); setErreur(null); setInfo(null)
    const err = await envoyerCode(nom, email)
    if (err) setErreur(err)
    else {
      await relire()
      setCode(''); setEdition(false)
      if (renvoi) setInfo(tr("Nouveau code envoyé. L'ancien ne marche plus."))
    }
    setEnCours(null)
  }

  const valider = async (e) => {
    e.preventDefault()
    setEnCours('code'); setErreur(null); setInfo(null)
    const { data, error } = await supabase.rpc('valider_code_parental', { p_code: code })
    if (data?.ok) {
      const { data: aJour } = await supabase.rpc('get_my_profile')
      if (aJour?.parental_consent_at) { onAccorde(aJour); return }
    }
    if (error) console.error('Vérification du code :', error)
    setErreur(trServeur(data?.erreur) || tr('Réessaie dans un instant.'))
    setEnCours(null)
  }

  if (chargement) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: C.bg }}>
        <Loader2 size={22} className="animate-spin" style={{ color: C.textDim }} />
      </div>
    )
  }

  const formulaire = !demande || edition
  const pret = formulaire ? nom.trim().length >= 2 && emailValide(email) : code.length === 6
  const lienDoc = (url, titre, texte) => (
    <button type="button" onClick={() => setDoc({ url, titre })} className="underline" style={{ color: C.text }}>{texte}</button>
  )
  const bouton = (texte) => (
    <button type="submit" disabled={!!enCours || !pret}
      className="w-full h-14 rounded-full text-base font-bold flex items-center justify-center gap-2"
      style={{ backgroundColor: C.text, color: C.bg, opacity: enCours || !pret ? 0.4 : 1 }}>
      {(enCours === 'code' || (formulaire && enCours)) && <Loader2 size={16} className="animate-spin" />}
      {texte}
    </button>
  )

  return (
    <div className="min-h-screen flex flex-col px-5 pt-16 pb-10" style={{ backgroundColor: C.bg }}>
      <div className="w-12 h-12 rounded-full flex items-center justify-center mb-5"
        style={{ backgroundColor: C.surface, border: `1px solid ${C.border}` }}>
        <ShieldCheck size={20} style={{ color: C.text }} />
      </div>

      {formulaire ? (
        <form onSubmit={envoyer} className="flex flex-col gap-3">
          <h1 className="text-2xl font-extrabold" style={{ color: C.text }}>{tr("L'accord d'un parent")}</h1>
          <p className="text-[15px] leading-relaxed mb-3" style={{ color: C.textDim }}>
            {tr('Tu as moins de 15 ans : pour activer ton compte, un parent doit donner son accord.')}{' '}
            {tr('On lui envoie un code par e-mail. Il te le donne, tu le tapes ici.')}
          </p>
          <input value={nom} onChange={(e) => setNom(e.target.value)} placeholder={tr('Nom de ton parent')}
            aria-label={tr('Nom de ton parent')} maxLength={120} className={champ} style={styleChamp} />
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={tr('Son adresse e-mail')}
            aria-label={tr('Son adresse e-mail')} autoCapitalize="none" autoComplete="off" className={champ} style={styleChamp} />
          {erreur && <p role="alert" className="text-sm font-semibold" style={{ color: C.red }}>{erreur}</p>}
          {bouton(tr('Envoyer le code'))}
          {demande && (
            <button type="button" onClick={() => { setNom(demande.parent_name); setEmail(demande.parent_email); setErreur(null); setEdition(false) }}
              className="h-11 text-sm font-semibold" style={{ color: C.textDim }}>{tr('Annuler')}</button>
          )}
        </form>
      ) : (
        <form onSubmit={valider} className="flex flex-col gap-3">
          <h1 className="text-2xl font-extrabold" style={{ color: C.text }}>{tr('Demande le code à ton parent')}</h1>
          <p className="text-[15px] leading-relaxed mb-3" style={{ color: C.textDim }}>
            {tr('Un e-mail avec un code à 6 chiffres est parti à {0}. Dis-lui de regarder aussi dans les indésirables.', <strong dir="ltr" className="break-words" style={{ color: C.text }}>{demande.parent_email}</strong>)}
          </p>
          <input type="text" inputMode="numeric" autoComplete="off" aria-label={tr('Code reçu par ton parent')}
            value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setErreur(null) }}
            placeholder="000000"
            className="code w-full h-16 rounded-2xl text-center text-[28px] font-bold outline-none"
            style={{ backgroundColor: C.surface, color: C.text, letterSpacing: '0.3em', fontVariantNumeric: 'tabular-nums' }} />
          {erreur && <p role="alert" className="text-sm font-semibold text-center" style={{ color: C.red }}>{erreur}</p>}
          {info && <p role="status" className="text-sm text-center" style={{ color: C.textDim }}>{info}</p>}
          {bouton(tr('Activer mon compte'))}
          <button type="button" onClick={() => envoyer()} disabled={!!enCours || attente > 0}
            className="h-11 text-sm font-semibold" style={{ color: attente > 0 ? C.textMute : C.text }}>
            {attente > 0 ? tr('Renvoyer un code dans {0} s', attente) : tr('Renvoyer un code')}
          </button>
          <button type="button" onClick={() => { setErreur(null); setInfo(null); setEdition(true) }}
            className="h-11 text-sm" style={{ color: C.textDim }}>{tr("Changer d'adresse")}</button>
        </form>
      )}

      <div className="mt-auto pt-8 text-center">
        <p className="text-[13px] leading-relaxed mb-3" style={{ color: C.textDim }}>
          {tr('À lire avec ton parent : {0} et {1}.', lienDoc('/conditions.html', tr("Conditions d'utilisation"), tr("conditions d'utilisation")), lienDoc('/privacy.html', tr('Confidentialité'), tr('politique de confidentialité')))}
        </p>
        <button onClick={onDeconnexion} className="h-11 px-4 text-sm font-semibold" style={{ color: C.textDim }}>
          {tr('Se déconnecter')}
        </button>
      </div>
      {doc && <ModaleDocument url={doc.url} titre={doc.titre} onClose={() => setDoc(null)} />}
    </div>
  )
}
