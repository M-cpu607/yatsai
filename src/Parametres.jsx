import { tr, LOCALE, DROITE_A_GAUCHE, LANGUES, choixLangue, choisirLangue } from './langue.js'
import { useEffect, useState } from 'react'
import { ArrowLeft, BadgeCheck, ChevronDown, ChevronRight, Loader2, Shield } from 'lucide-react'
import { supabase } from './supabase'
import { C } from './theme'
import { ModaleDocument } from './EcranConditions'
import { VERSION } from './plantages'
import { chargerFile, nombreEnAttente, nombreVideosEnAttente } from './FileDeVerification'
import { nombreDeSignalements } from './Signalements'
import { BoutonMesJoueurs } from './MesJoueurs'

// Les paramètres ne contiennent que ce qui a un effet réel. Ce qui décrit la
// personne (photo, club, ville…) est dans « Modifier mon profil ».

function Groupe({ titre, a, children }) {
  return (
    <section>
      {titre && (
        <h2 className="px-1 mb-2 flex items-center justify-between text-[13px] font-semibold" style={{ color: C.textDim }}>
          {titre}{a}
        </h2>
      )}
      <div className="rounded-2xl overflow-hidden" style={{ backgroundColor: C.surface }}>{children}</div>
    </section>
  )
}

function Ligne({ titre, detail, droite, onClick, rouge, ...props }) {
  const Balise = onClick ? 'button' : 'div'
  return (
    <Balise {...(onClick ? { type: 'button', onClick } : {})} {...props}
      className="w-full min-h-[52px] flex items-center gap-3 px-4 py-3 text-start">
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-semibold" style={{ color: rouge ? C.red : C.text }}>{titre}</span>
        {detail && <span className="block text-[13px] leading-snug mt-0.5 break-words" style={{ color: C.textDim }}>{detail}</span>}
      </span>
      {droite}
    </Balise>
  )
}

const Fleche = ({ ouvert }) => (ouvert === undefined
  ? <ChevronRight size={18} className="flex-shrink-0" style={{ color: C.textDim }} />
  : <ChevronDown size={18} className="flex-shrink-0" style={{ color: C.textDim, transform: ouvert ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />)

function Interrupteur({ titre, detail, actif, onChange }) {
  return (
    <Ligne titre={titre} detail={detail} role="switch" aria-checked={actif} onClick={() => onChange(!actif)}
      droite={(
        <span className="rounded-full relative flex-shrink-0" aria-hidden="true"
          style={{ width: 48, height: 28, backgroundColor: actif ? C.text : C.surface2, transition: 'background-color 0.2s' }}>
          <span className="absolute rounded-full" style={{
            top: 3, insetInlineStart: 3, width: 22, height: 22, backgroundColor: actif ? C.bg : C.textDim,
            transform: actif ? `translateX(${DROITE_A_GAUCHE ? -20 : 20}px)` : 'none', transition: 'transform 0.2s',
          }} />
        </span>
      )} />
  )
}

function Bouton({ rouge, occupe, disabled, onClick, children }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled || occupe}
      className="w-full h-12 rounded-full text-sm font-bold flex items-center justify-center gap-2"
      style={{ backgroundColor: rouge ? C.red : C.text, color: rouge ? '#fff' : C.bg, opacity: disabled || occupe ? 0.45 : 1 }}>
      {occupe && <Loader2 size={16} className="animate-spin" />}{children}
    </button>
  )
}

const champ = {
  className: 'w-full px-4 py-3 rounded-xl text-base outline-none',
  style: { backgroundColor: C.bg, color: C.text },
}

function Retour({ ok, children }) {
  if (!children) return null
  return <p role={ok ? 'status' : 'alert'} className="text-sm font-semibold" style={{ color: ok ? C.green : C.red }}>{children}</p>
}

// Le nombre de dossiers en attente se voit dès les réglages : une demande est
// déjà restée sans réponse parce que rien ne la signalait.
function BoutonModeration({ onClick }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    let annule = false
    Promise.all([chargerFile(), nombreVideosEnAttente(), nombreDeSignalements()]).then(([f, v, s]) => { if (!annule) setN(nombreEnAttente(f) + v + s) }).catch(() => { /* le détail s'affiche dans l'écran */ })
    return () => { annule = true }
  }, [])
  return (
    <button type="button" onClick={onClick} className="w-full rounded-2xl px-4 py-3.5 flex items-center gap-3 text-start" style={{ backgroundColor: C.surface }}>
      <Shield size={19} strokeWidth={2} style={{ color: C.textDim }} />
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-bold" style={{ color: C.text }}>{tr('Modération')}</span>
        <span className="block text-[13px]" style={{ color: C.textDim }}>{tr('Signalements, comptes, vidéos')}</span>
      </span>
      {n > 0 && <span className="text-sm font-bold" style={{ color: C.gold }}>{tr('{0} en attente', n)}</span>}
      <ChevronRight size={18} style={{ color: C.textDim }} />
    </button>
  )
}

function CompteVerifie({ profil }) {
  const [demande, setDemande] = useState(undefined) // undefined : pas encore lue
  const [ouvert, setOuvert] = useState(false)
  const [texte, setTexte] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState('')

  useEffect(() => {
    let annule = false
    supabase.from('certification_requests').select('id, status, created_at')
      .eq('recruiter_id', profil.id).order('created_at', { ascending: false }).limit(1).maybeSingle()
      .then(({ data, error }) => {
        if (error) console.error('Demande de badge :', error)
        if (!annule) setDemande(data ?? null)
      })
    return () => { annule = true }
  }, [profil.id])

  const envoyer = async () => {
    setErreur(''); setOccupe(true)
    const { data, error } = await supabase.from('certification_requests')
      .insert({ recruiter_id: profil.id, motivation: texte.trim() || null })
      .select('id, status, created_at').single()
    setOccupe(false)
    if (error) { setErreur(error.code === '23505' ? tr('Tu as déjà une demande en cours.') : tr("La demande n'est pas partie. Réessaie.")); return }
    setDemande(data); setOuvert(false)
  }

  if (demande === undefined) return null
  const badge = <BadgeCheck size={20} fill={C.gold} stroke={C.bg} strokeWidth={2.5} className="flex-shrink-0" />
  if (profil.verified) return <Groupe><Ligne titre={tr('Compte vérifié')} detail={tr('Ton badge vaut pour {0}.', profil.organization)} droite={badge} /></Groupe>
  if (profil.structure === 'agence') return <Groupe><Ligne titre={tr('Badge vérifié')} detail={tr("Réservé aux clubs et aux fédérations pour l'instant.")} /></Groupe>
  if (!profil.structure) return (
    <Groupe><Ligne titre={tr('Badge vérifié')} detail={tr("Indique d'abord si tu recrutes pour un club, une fédération ou une agence : sur ton profil, touche « Modifier ».")} /></Groupe>
  )
  if (demande?.status === 'pending') return (
    <Groupe><Ligne titre={tr('Demande de badge envoyée')} detail={tr("Le {0}. En cours d'examen.", new Date(demande.created_at).toLocaleDateString(LOCALE))} /></Groupe>
  )
  return (
    <Groupe>
      <Ligne titre={tr('Demander le badge vérifié')} aria-expanded={ouvert} onClick={() => setOuvert(o => !o)} droite={<Fleche ouvert={ouvert} />}
        detail={demande?.status === 'rejected' ? tr('Ta dernière demande a été refusée. Tu peux en refaire une.') : tr('Il rassure les joueurs, et permet de créer les codes de ton club.')} />
      {ouvert && (
        <div className="px-4 pb-4 space-y-3 fade-in">
          <textarea {...champ} className={`${champ.className} resize-none`} rows={3} maxLength={1000} value={texte} onChange={(e) => setTexte(e.target.value)}
            aria-label={tr('Ton poste et qui appeler')} placeholder={tr('Ton poste, et qui appeler au club pour confirmer')} />
          <Retour>{erreur}</Retour>
          <Bouton occupe={occupe} onClick={envoyer}>{tr('Envoyer la demande')}</Bouton>
        </div>
      )}
    </Groupe>
  )
}

const CONTACT = [
  { id: 'all', nom: tr('Tout le monde') },
  { id: 'recruiters', nom: tr('Recruteurs') },
  { id: 'followers', nom: tr('Mes abonnés') },
  { id: 'none', nom: tr('Personne') },
]

function Confidentialite({ profil, onSave, comptesBloques }) {
  const [reglages, setReglages] = useState({
    is_private: !!profil.is_private, hide_age: !!profil.hide_age, hide_location: !!profil.hide_location,
    messaging_pref: profil.messaging_pref || 'all',
  })
  const [erreur, setErreur] = useState(false)
  const joueur = !profil.is_recruiter && profil.role !== 'observer'

  const changer = async (cle, valeur) => {
    const avant = reglages[cle]
    setReglages(r => ({ ...r, [cle]: valeur })); setErreur(false)
    const { error } = await onSave({ [cle]: valeur })
    if (error) { setReglages(r => ({ ...r, [cle]: avant })); setErreur(true) }
  }

  // Un recruteur caché serait introuvable pour les joueurs : on ne le propose
  // pas. « Mes abonnés » n'arrête personne, puisqu'il suffit de s'abonner :
  // il ne reste visible que pour qui l'avait déjà choisi.
  const choix = CONTACT.filter(c => c.id === (profil.messaging_pref || 'all')
    || (c.id !== 'followers' && !(c.id === 'recruiters' && profil.is_recruiter)))
  return (
    <Groupe titre={tr('Confidentialité')} a={erreur && <span role="alert" style={{ color: C.red }}>{tr('Pas enregistré, réessaie')}</span>}>
      <div className="px-4 pt-3.5 pb-3">
        <div className="text-[15px] font-semibold" style={{ color: C.text }}>{tr("Qui peut m'écrire")}</div>
        <div className="text-[13px] mt-0.5" style={{ color: C.textDim }}>{tr('Ceux à qui tu as déjà écrit peuvent toujours te répondre.')}</div>
        <div role="radiogroup" aria-label={tr("Qui peut m'écrire")} className="flex flex-wrap gap-2 mt-3">
          {choix.map(c => {
            const actif = reglages.messaging_pref === c.id
            return (
              <button key={c.id} type="button" role="radio" aria-checked={actif} onClick={() => changer('messaging_pref', c.id)}
                className="flex-1 whitespace-nowrap h-11 px-2 rounded-full text-sm font-semibold"
                style={{ backgroundColor: actif ? C.text : C.surface2, color: actif ? C.bg : C.text }}>{c.nom}</button>
            )
          })}
        </div>
      </div>
      {joueur && <Interrupteur titre={tr('Masquer mon âge')} actif={reglages.hide_age} onChange={(v) => changer('hide_age', v)} />}
      <Interrupteur titre={tr('Masquer ma ville')} actif={reglages.hide_location} onChange={(v) => changer('hide_location', v)} />
      {(joueur || profil.is_private) && (
        <Interrupteur titre={tr('Compte privé')} detail={tr('Tu disparais de la recherche. Seuls ceux qui te suivent déjà voient ton profil et tes vidéos.')}
          actif={reglages.is_private} onChange={(v) => changer('is_private', v)} />
      )}
      {comptesBloques}
    </Groupe>
  )
}

function MotDePasse() {
  const [ouvert, setOuvert] = useState(false)
  const [mdp, setMdp] = useState('')
  const [encore, setEncore] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [retour, setRetour] = useState(null) // { ok, texte }

  const changer = async () => {
    if (mdp.length < 6) { setRetour({ texte: tr('Il faut au moins 6 caractères.') }); return }
    if (mdp !== encore) { setRetour({ texte: tr('Les deux mots de passe sont différents.') }); return }
    setOccupe(true); setRetour(null)
    const { error } = await supabase.auth.updateUser({ password: mdp })
    setOccupe(false)
    if (error) {
      setRetour({ texte: error.code === 'same_password' ? tr("C'est déjà ton mot de passe actuel.")
        : error.code === 'weak_password' ? tr('Ce mot de passe est trop facile à deviner.') : tr("Le mot de passe n'a pas été changé. Réessaie.") })
      return
    }
    setMdp(''); setEncore(''); setRetour({ ok: true, texte: tr('Mot de passe changé.') })
  }
  return (
    <>
      <Ligne titre={tr('Changer mon mot de passe')} aria-expanded={ouvert} onClick={() => { setOuvert(o => !o); setRetour(null) }} droite={<Fleche ouvert={ouvert} />} />
      {ouvert && (
        <div className="px-4 pb-4 space-y-3 fade-in">
          <input {...champ} type="password" autoComplete="new-password" value={mdp} onChange={(e) => setMdp(e.target.value)} aria-label={tr('Nouveau mot de passe')} placeholder={tr('Nouveau mot de passe')} />
          <input {...champ} type="password" autoComplete="new-password" value={encore} onChange={(e) => setEncore(e.target.value)} aria-label={tr('Le même, encore une fois')} placeholder={tr('Le même, encore une fois')} />
          <Retour ok={retour?.ok}>{retour?.texte}</Retour>
          <Bouton occupe={occupe} disabled={!mdp || !encore} onClick={changer}>{tr('Changer')}</Bouton>
        </div>
      )}
    </>
  )
}

// Un droit garanti par la loi (RGPD). En deux touchers : iOS n'ouvre la
// feuille de partage qu'en réponse directe à un toucher, pas après un
// chargement. Un simple lien de téléchargement ne fait rien dans l'app.
function MesDonnees({ profil, email }) {
  const [etat, setEtat] = useState('repos') // 'repos' | 'occupe' | 'erreur' | File
  const preparer = async () => {
    setEtat('occupe')
    try {
      const lire = async (requete) => { const { data, error } = await requete; if (error) throw error; return data }
      const de = (table, colonne, colonnes = '*') => lire(supabase.from(table).select(colonnes).eq(colonne, profil.id))
      const [profile, videos, messages_sent, applications_sent, following, my_shortlist, dossier] = await Promise.all([
        lire(supabase.rpc('get_my_profile')), de('videos', 'user_id'),
        de('messages', 'sender_id', 'id, receiver_id, content, created_at'), // les miens seulement
        de('applications', 'athlete_id'), de('follows', 'follower_id'), de('shortlist', 'recruiter_id'), de('dossiers', 'athlete_id'),
      ])
      const contenu = JSON.stringify({ exported_at: new Date().toISOString(), user_id: profil.id, email, profile, videos, messages_sent, applications_sent, dossier, following, my_shortlist }, null, 2)
      const nom = `yatsai-mes-donnees-${new Date().toISOString().slice(0, 10)}`
      const json = new File([contenu], `${nom}.json`, { type: 'application/json' })
      const partageable = !navigator.canShare || navigator.canShare({ files: [json] })
      setEtat(partageable ? json : new File([contenu], `${nom}.txt`, { type: 'text/plain' }))
    } catch (e) { console.error('Export :', e); setEtat('erreur') }
  }
  const enregistrer = async () => {
    if (navigator.canShare?.({ files: [etat] })) {
      try { await navigator.share({ files: [etat] }); setEtat('repos') }
      catch (e) { if (e.name !== 'AbortError') setEtat('erreur') } // AbortError : la personne a refermé la feuille
      return
    }
    const url = URL.createObjectURL(etat)
    const a = Object.assign(document.createElement('a'), { href: url, download: etat.name })
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setEtat('repos')
  }
  if (etat instanceof File) return <Ligne titre={tr('Ton fichier est prêt')} detail={tr("Touche ici pour l'enregistrer")} onClick={enregistrer} droite={<Fleche />} />
  return (
    <Ligne titre={tr('Télécharger mes données')} onClick={etat === 'occupe' ? undefined : preparer}
      detail={etat === 'erreur' ? tr("Ça n'a pas marché. Touche pour réessayer.") : null}
      droite={etat === 'occupe' ? <Loader2 size={18} className="animate-spin" style={{ color: C.textDim }} /> : <Fleche />} />
  )
}

function SupprimerCompte() {
  const [ouvert, setOuvert] = useState(false)
  const [mot, setMot] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState('')
  const supprimer = async () => {
    setErreur(''); setOccupe(true)
    const { data, error } = await supabase.functions.invoke('delete-account', { method: 'POST' })
    if (error || data?.error) {
      console.error('Suppression du compte :', error || data.error)
      setOccupe(false); setErreur(tr("Le compte n'a pas été supprimé. Réessaie.")); return
    }
    await supabase.auth.signOut()
  }
  return (
    <>
      <Ligne titre={tr('Supprimer mon compte')} rouge aria-expanded={ouvert} onClick={() => setOuvert(o => !o)} droite={<Fleche ouvert={ouvert} />} />
      {ouvert && (
        <div className="px-4 pb-4 space-y-3 fade-in">
          <p className="text-sm leading-relaxed" style={{ color: C.textDim }}>
            {tr("Ton profil, tes vidéos et tes messages seront effacés. C'est définitif. Pour confirmer, écris SUPPRIMER.")}
          </p>
          <input {...champ} type="text" autoCapitalize="characters" autoCorrect="off" value={mot} onChange={(e) => setMot(e.target.value)} aria-label={tr('Écris SUPPRIMER')} placeholder={tr('SUPPRIMER')} />
          <Retour>{erreur}</Retour>
          <Bouton rouge occupe={occupe} disabled={mot.trim().toUpperCase() !== tr('SUPPRIMER')} onClick={supprimer}>{tr('Supprimer définitivement')}</Bouton>
        </div>
      )}
    </>
  )
}

// Chacun sa langue : celle du téléphone, ou une autre. Chaque langue est
// écrite dans la sienne, pour que l'on s'y retrouve même après une erreur.
function ChoixLangue() {
  return (
    <label className="min-h-14 px-4 py-2 flex items-center justify-between flex-wrap gap-x-3 gap-y-2">
      <span className="text-[15px] font-semibold" style={{ color: C.text }}>{tr("Langue de l'application")}</span>
      <select value={choixLangue ?? ''} onChange={(e) => choisirLangue(e.target.value || null)} aria-label={tr("Langue de l'application")}
        className="h-11 max-w-full rounded-full px-4 text-base outline-none" style={{ backgroundColor: C.surface2, color: C.text }}>
        <option value="">{tr('Celle du téléphone')}</option>
        {LANGUES.map((l) => <option key={l.id} value={l.id}>{l.nom}</option>)}
      </select>
    </label>
  )
}

export function Parametres({ profil, email, comptesBloques, onClose, onSave, onDeconnexion, onOuvrirModeration, onOuvrirMesJoueurs }) {
  const [doc, setDoc] = useState(null)
  return (
    <div className="fixed inset-0 z-[88] overflow-y-auto" style={{ backgroundColor: C.bg }}>
      <div className="sticky top-0 z-10 px-4 py-3 flex items-center gap-3" style={{ backgroundColor: C.bg }}>
        <button type="button" onClick={onClose} aria-label={tr('Retour')} className="w-11 h-11 rounded-full flex items-center justify-center" style={{ backgroundColor: C.surface }}>
          <ArrowLeft size={18} style={{ color: C.text }} />
        </button>
        <h1 className="text-xl font-extrabold" style={{ color: C.text }}>{tr('Paramètres')}</h1>
      </div>

      <div className="px-4 py-4 space-y-7 pb-32">
        {(profil.is_admin || profil.is_recruiter) && (
          <div className="space-y-3">
            {profil.is_admin && <BoutonModeration onClick={onOuvrirModeration} />}
            {profil.is_recruiter && profil.structure !== 'agence' && <BoutonMesJoueurs onClick={onOuvrirMesJoueurs} />}
            {profil.is_recruiter && <CompteVerifie profil={profil} />}
          </div>
        )}
        <Confidentialite profil={profil} onSave={onSave} comptesBloques={comptesBloques} />
        <Groupe titre={tr('Langue')}>
          <ChoixLangue />
        </Groupe>
        <Groupe titre={tr('Compte')}>
          <Ligne titre={tr('E-mail')} detail={email} />
          <MotDePasse />
          <MesDonnees profil={profil} email={email} />
        </Groupe>
        <Groupe titre={tr('À lire')}>
          <Ligne titre={tr("Conditions d'utilisation")} onClick={() => setDoc({ url: '/conditions.html', titre: tr("Conditions d'utilisation") })} droite={<Fleche />} />
          <Ligne titre={tr('Politique de confidentialité')} onClick={() => setDoc({ url: '/privacy.html', titre: tr('Confidentialité') })} droite={<Fleche />} />
        </Groupe>
        <Groupe>
          <Ligne titre={tr('Se déconnecter')} onClick={onDeconnexion} />
          <SupprimerCompte />
        </Groupe>
        {VERSION && <p className="text-center text-[13px]" style={{ color: C.textDim }}>{tr('Version {0}', VERSION)}</p>}
      </div>
      {doc && <ModaleDocument url={doc.url} titre={doc.titre} onClose={() => setDoc(null)} />}
    </div>
  )
}
