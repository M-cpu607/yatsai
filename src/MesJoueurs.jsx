import React, { useCallback, useEffect, useState } from 'react'
import { ChevronRight, Loader2, Share2, Users, X } from 'lucide-react'
import { supabase } from './supabase'
import { C } from './theme'
import { STATUTS_CLUB, afficherCode, dateLongue } from './codeClub'

// Côté recruteur : les deux codes du club, et les joueurs qui s'en sont
// servis. Un code commun finit par circuler : la liste sert à le voir, et
// « Changer le code » à y mettre fin.

const EXPLICATIONS = {
  centre: 'Pour les joueurs inscrits au centre de formation.',
  pro: 'Pour les joueurs sous contrat professionnel.',
}

export function BoutonMesJoueurs({ onClick }) {
  return (
    <button type="button" onClick={onClick} className="w-full rounded-2xl px-4 py-3.5 flex items-center gap-3 text-left" style={{ backgroundColor: C.surface }}>
      <Users size={19} strokeWidth={2} style={{ color: C.textDim }} />
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-bold" style={{ color: C.text }}>Mes joueurs</span>
        <span className="block text-[13px]" style={{ color: C.textDim }}>Les codes de ton club et ceux qui les utilisent</span>
      </span>
      <ChevronRight size={18} style={{ color: C.textDim }} />
    </button>
  )
}

function Bouton({ plein, occupe, onClick, children }) {
  return (
    <button type="button" onClick={onClick} disabled={occupe}
      className="flex-1 h-12 rounded-full text-sm font-bold flex items-center justify-center gap-2"
      style={{ backgroundColor: plein ? C.text : C.surface2, color: plein ? C.bg : C.text, opacity: occupe ? 0.5 : 1 }}>
      {children}
    </button>
  )
}

function CodeDuClub({ statut, club, actuel, onChange }) {
  const [confirme, setConfirme] = useState(false)
  const [occupe, setOccupe] = useState(false)
  const [message, setMessage] = useState('')

  const creer = async () => {
    setOccupe(true); setMessage('')
    const { data, error } = await supabase.rpc('creer_code_club', { p_statut: statut })
    setOccupe(false); setConfirme(false)
    if (error) setMessage(error.message || "Le code n'a pas été créé. Réessaie.")
    else onChange(data)
  }
  const partager = async () => {
    const texte = `Ton code ${club} sur Yatsai (${STATUTS_CLUB[statut]}) : ${afficherCode(actuel.code)}. Saisis-le à l'inscription, ou dans « Modifier mon profil ». Il est réservé aux joueurs du club.`
    if (navigator.share) {
      try { await navigator.share({ text: texte }); return }
      catch (e) { if (e?.name === 'AbortError') return }
    }
    try { await navigator.clipboard.writeText(texte); setMessage('Message copié.') }
    catch { setMessage('Recopie le code à la main.') }
  }

  return (
    <li className="rounded-2xl p-5" style={{ backgroundColor: C.surface }}>
      <h2 className="text-[15px] font-bold" style={{ color: C.text }}>{STATUTS_CLUB[statut]}</h2>
      <p className="text-sm mt-0.5" style={{ color: C.textDim }}>{EXPLICATIONS[statut]}</p>
      {actuel ? (
        <>
          <p className="etendu text-[28px] font-extrabold mt-4 select-text" style={{ color: C.text, letterSpacing: '0.06em', lineHeight: 1.1 }}>{afficherCode(actuel.code)}</p>
          <p className="text-[13px] mt-1.5" style={{ color: C.textDim }}>Valable jusqu'au {dateLongue(actuel.expire_le)}</p>
          {confirme ? (
            <>
              <p className="text-sm mt-4 leading-relaxed" style={{ color: C.text }}>
                L'ancien code ne marchera plus. Les joueurs déjà inscrits le restent.
              </p>
              <div className="flex gap-2 mt-3">
                <Bouton occupe={occupe} onClick={() => setConfirme(false)}>Annuler</Bouton>
                <Bouton plein occupe={occupe} onClick={creer}>{occupe && <Loader2 size={16} className="animate-spin" />}Changer</Bouton>
              </div>
            </>
          ) : (
            <div className="flex gap-2 mt-4">
              <Bouton onClick={() => { setMessage(''); setConfirme(true) }}>Changer le code</Bouton>
              <Bouton plein onClick={partager}><Share2 size={16} />Partager</Bouton>
            </div>
          )}
        </>
      ) : (
        <div className="flex mt-4"><Bouton plein occupe={occupe} onClick={creer}>{occupe && <Loader2 size={16} className="animate-spin" />}Créer le code</Bouton></div>
      )}
      {message && <p role="status" className="text-sm mt-3" style={{ color: C.textDim }}>{message}</p>}
    </li>
  )
}

function Joueur({ joueur, onOuvrir, onRetire }) {
  const [confirme, setConfirme] = useState(false)
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState('')
  const retirer = async () => {
    setOccupe(true); setErreur('')
    const { error } = await supabase.rpc('retirer_joueur_club', { p_joueur: joueur.id })
    setOccupe(false)
    if (error) setErreur(error.message || "Le joueur n'a pas été retiré. Réessaie.")
    else onRetire()
  }
  return (
    <li className="py-2">
      <div className="flex items-center gap-3">
        <button type="button" onClick={onOuvrir} className="flex-1 min-w-0 flex items-center gap-3 text-left min-h-[48px]">
          <span className="w-11 h-11 rounded-full overflow-hidden flex items-center justify-center flex-shrink-0 text-base font-bold" style={{ backgroundColor: C.surface2, color: C.textDim }}>
            {joueur.avatar_url ? <img src={joueur.avatar_url} alt="" className="w-full h-full object-cover" /> : (joueur.full_name || '?').charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0">
            <span className="block text-[15px] font-bold truncate" style={{ color: C.text }}>{joueur.full_name}</span>
            <span className="block text-[13px]" style={{ color: C.textDim }}>
              {STATUTS_CLUB[joueur.statut]}, depuis le {new Date(joueur.rejoint_le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}
            </span>
          </span>
        </button>
        {!confirme && <button type="button" onClick={() => setConfirme(true)} aria-label={`Retirer ${joueur.full_name}`} className="h-11 px-3 text-sm font-semibold flex-shrink-0" style={{ color: C.textDim }}>Retirer</button>}
      </div>
      {confirme && (
        <div className="mt-2 mb-2">
          <p className="text-sm" style={{ color: C.text }}>Ce joueur ne sera plus affiché comme membre de {joueur.club}.</p>
          <div className="flex gap-2 mt-3">
            <Bouton occupe={occupe} onClick={() => setConfirme(false)}>Annuler</Bouton>
            <Bouton plein occupe={occupe} onClick={retirer}>{occupe && <Loader2 size={16} className="animate-spin" />}Retirer du club</Bouton>
          </div>
        </div>
      )}
      {erreur && <p role="alert" className="text-sm font-semibold mt-2" style={{ color: C.red }}>{erreur}</p>}
    </li>
  )
}

export function MesJoueurs({ profil, onClose, onSelectProfile }) {
  const [effectif, setEffectif] = useState(null) // { codes, joueurs }
  const [erreur, setErreur] = useState(false)
  const charger = useCallback(async () => {
    setErreur(false)
    const { data, error } = await supabase.rpc('mon_effectif')
    if (error) { console.error('Mes joueurs :', error); setErreur(true) }
    else setEffectif(data)
  }, [])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial
  useEffect(() => { charger() }, [charger])

  const club = (profil?.organization || '').trim()
  const peutCreer = !!profil?.verified && !!club
  return (
    <div className="fixed inset-0 z-[70] flex flex-col" style={{ backgroundColor: C.bg, paddingTop: 'max(12px, env(safe-area-inset-top, 0px))' }}>
      <div className="flex items-center justify-between px-5 py-3">
        <button type="button" onClick={onClose} aria-label="Fermer mes joueurs" className="w-11 h-11 rounded-full flex items-center justify-center" style={{ backgroundColor: C.surface }}>
          <X size={20} style={{ color: C.text }} />
        </button>
        <h1 className="text-base font-bold" style={{ color: C.text }}>Mes joueurs</h1>
        <span className="w-11" />
      </div>
      <div className="flex-1 overflow-y-auto px-5 pt-4" style={{ paddingBottom: 'max(32px, env(safe-area-inset-bottom, 0px))' }}>
        {erreur ? (
          <>
            <p className="text-sm mb-3" style={{ color: C.textDim }}>Tes joueurs n'ont pas pu être chargés.</p>
            <button type="button" onClick={charger} className="h-11 px-5 rounded-full text-sm font-bold" style={{ backgroundColor: C.surface2, color: C.text }}>Réessayer</button>
          </>
        ) : !effectif ? (
          <div className="flex justify-center py-12"><Loader2 size={20} className="animate-spin" style={{ color: C.textDim }} /></div>
        ) : (
          <>
            {peutCreer ? (
              <>
                <p className="text-sm leading-relaxed mb-4" style={{ color: C.textDim }}>
                  Donne ce code à tes joueurs : leur profil affichera {club} et leur statut, sans justificatif. S'il circule trop, change-le.
                </p>
                <ul className="flex flex-col gap-3">
                  {Object.keys(STATUTS_CLUB).map(s => (
                    <CodeDuClub key={s} statut={s} club={club} actuel={effectif.codes[s]} onChange={setEffectif} />
                  ))}
                </ul>
              </>
            ) : (
              <div className="rounded-2xl p-5" style={{ backgroundColor: C.surface }}>
                <h2 className="text-[17px] font-bold" style={{ color: C.text }}>{profil?.verified ? 'Indique ton club' : "Fais d'abord vérifier ton compte"}</h2>
                <p className="text-sm mt-1 leading-relaxed" style={{ color: C.textDim }}>
                  {profil?.verified
                    ? 'Ajoute ton organisation dans ton profil pour créer les codes de ton club.'
                    : "Les codes confirment l'appartenance à un club : seul un recruteur vérifié peut en créer. La demande se fait dans Paramètres, « Compte vérifié »."}
                </p>
              </div>
            )}
            {(peutCreer || effectif.joueurs.length > 0) && (
              <>
                <h2 className="text-xl font-bold mt-9 mb-2" style={{ color: C.text }}>
                  Inscrits avec ton code{effectif.joueurs.length > 0 && <span className="ml-2" style={{ color: C.textDim }}>{effectif.joueurs.length}</span>}
                </h2>
                {effectif.joueurs.length === 0
                  ? <p className="text-sm" style={{ color: C.textDim }}>Personne pour l'instant. Tes joueurs apparaîtront ici dès qu'ils auront saisi le code.</p>
                  : <ul>{effectif.joueurs.map(j => (
                      <Joueur key={j.id} joueur={j} onOuvrir={() => onSelectProfile(j)}
                        onRetire={() => setEffectif(e => ({ ...e, joueurs: e.joueurs.filter(x => x.id !== j.id) }))} />
                    ))}</ul>}
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}
