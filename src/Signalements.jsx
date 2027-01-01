import { tr, trServeur, LOCALE } from './langue.js'
import React, { useCallback, useEffect, useState } from 'react'
import { Loader2, Play } from 'lucide-react'
import { supabase } from './supabase'
import { C } from './theme'
import { Avatar } from './Avatar'
import { effacerFichiers } from './stockageVideos'

// Les signalements, triés par la base : urgents d'abord, un seul dossier par
// contenu. Une vidéo ou un commentaire signalé par trois comptes fiables est
// déjà caché quand il arrive ici ; un compte n'est suspendu que d'ici.

const MOTIFS = { spam: tr('Spam'), harassment: tr('Harcèlement ou menaces'), inappropriate: tr('Contenu inapproprié'), violence: tr('Violence'), fake: tr('Faux compte'), other: tr('Autre') }
const QUOI = { video: tr('Vidéo'), comment: tr('Commentaire'), message: tr('Message privé'), user: tr('Compte') }
const RETIRER = { video: tr('Retirer la vidéo'), comment: tr('Retirer le commentaire'), message: tr('Retirer le message') }
const date = (d) => new Date(d).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long' })

function Bouton({ ton, occupe, onClick, children }) {
  const fond = { plein: C.text, rouge: C.red, doux: C.surface2 }[ton]
  return (
    <button type="button" onClick={onClick} disabled={occupe} className="flex-1 min-h-12 px-3 rounded-full text-sm font-bold leading-tight"
      style={{ backgroundColor: fond, color: ton === 'plein' ? C.bg : C.text, opacity: occupe ? 0.5 : 1 }}>{children}</button>
  )
}

function Dossier({ s, onProfil, onLire, onFait }) {
  const [confirmer, setConfirmer] = useState(null) // null | 'retirer' | 'suspendre'
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState('')
  const decider = async (action) => {
    setOccupe(true); setErreur('')
    const { data, error } = await supabase.rpc('decider_signalement', { p_type: s.type, p_cible: s.cible, p_action: action })
    setOccupe(false)
    if (error) { setErreur(trServeur(error.message) || tr("La décision n'a pas été enregistrée. Réessaie.")); return }
    if (data?.fichiers) effacerFichiers(...data.fichiers)
    onFait()
  }
  return (
    <li className="rounded-2xl p-5" style={{ backgroundColor: C.surface }}>
      <p className="text-sm font-semibold" style={{ color: s.urgent ? C.gold : C.textDim }}>
        {s.urgent && `${tr('Urgent')} · `}{QUOI[s.type]} · {s.nb > 1 ? tr('{0} personnes, depuis le {1}', s.nb, date(s.depuis)) : tr('1 personne, depuis le {0}', date(s.depuis))}
      </p>
      <h3 className="mt-1 text-lg font-bold leading-snug" style={{ color: C.text }}>{s.motifs.map((m) => MOTIFS[m] || m).join(', ')}</h3>
      {s.details.map((d, i) => <p key={i} dir="auto" className="mt-2 text-sm leading-relaxed break-words" style={{ color: C.textDim }}>« {d} »</p>)}

      {s.video && (
        <button type="button" onClick={() => onLire({ ...s.video, profiles: s.auteur })} aria-label={tr('Regarder {0}', s.video.title || tr('la vidéo'))}
          className="mt-4 w-full flex items-center gap-4 text-start">
          <span className="relative w-20 h-28 flex-shrink-0 rounded-xl overflow-hidden flex items-center justify-center" style={{ backgroundColor: C.surface2 }}>
            {s.video.thumbnail_url && <img src={s.video.thumbnail_url} alt="" className="absolute inset-0 w-full h-full object-cover" />}
            <span className="relative w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: 'rgba(7,8,12,0.6)' }}><Play size={17} fill={C.text} style={{ color: C.text }} /></span>
          </span>
          <span className="min-w-0 text-[15px] font-semibold break-words" style={{ color: C.text }}>{s.video.title || tr('Sans titre')}</span>
        </button>
      )}
      {s.texte && <blockquote className="mt-4 p-4 rounded-xl text-[15px] leading-relaxed whitespace-pre-wrap break-words" style={{ backgroundColor: C.bg, color: C.text }}>{s.texte}</blockquote>}

      <button type="button" onClick={() => onProfil(s.auteur)} className="mt-4 w-full min-h-11 flex items-center gap-3 text-start">
        <Avatar profile={s.auteur} size={36} />
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold truncate" style={{ color: C.text }}>{s.auteur.full_name}</span>
          <span className="block text-[13px]" style={{ color: C.textDim }}>
            {s.suspendu ? tr('Compte déjà suspendu') : s.deja ? tr('Déjà sanctionné {0} fois', s.deja) : tr('Jamais sanctionné')}
          </span>
        </span>
      </button>

      {s.cachee && !confirmer && <p className="mt-3 text-sm" style={{ color: C.textDim }}>{tr('Caché automatiquement en attendant ta décision.')}</p>}
      {erreur && <p role="alert" className="mt-3 text-sm font-semibold" style={{ color: C.red }}>{erreur}</p>}
      {confirmer ? (
        <>
          <p className="mt-4 text-sm leading-relaxed" style={{ color: C.text }}>
            {confirmer === 'retirer' ? tr('Le contenu sera supprimé définitivement.')
              : [tr('{0} ne pourra plus se connecter et son profil disparaîtra.', s.auteur.full_name), s.type !== 'user' && tr('Ce contenu sera supprimé.'), tr('Tu pourras réactiver le compte.')].filter(Boolean).join(' ')}
          </p>
          <div className="mt-3 flex gap-2">
            <Bouton ton="doux" occupe={occupe} onClick={() => setConfirmer(null)}>{tr('Annuler')}</Bouton>
            <Bouton ton="rouge" occupe={occupe} onClick={() => decider(confirmer)}>{confirmer === 'retirer' ? tr('Supprimer') : tr('Suspendre')}</Bouton>
          </div>
        </>
      ) : (
        <div className="mt-4 flex flex-col gap-2">
          <div className="flex gap-2">
            <Bouton ton="doux" occupe={occupe} onClick={() => decider('garder')}>{s.cachee ? tr('Remettre en ligne') : tr('Rien à signaler')}</Bouton>
            {s.type !== 'user' && <Bouton ton="plein" occupe={occupe} onClick={() => setConfirmer('retirer')}>{RETIRER[s.type]}</Bouton>}
            {s.type === 'user' && !s.admin && <Bouton ton="plein" occupe={occupe} onClick={() => setConfirmer('suspendre')}>{tr('Suspendre')}</Bouton>}
          </div>
          {s.type !== 'user' && !s.admin && !s.suspendu && (
            <button type="button" disabled={occupe} onClick={() => setConfirmer('suspendre')} className="h-11 text-sm font-semibold" style={{ color: C.red }}>{tr('Suspendre le compte')}</button>
          )}
        </div>
      )}
    </li>
  )
}

export async function nombreDeSignalements() {
  const { data, error } = await supabase.rpc('file_des_signalements')
  if (error) throw error
  return data.total
}

export function Signalements({ onProfil, onLire }) {
  const [file, setFile] = useState(null)
  const [erreur, setErreur] = useState('')

  const charger = useCallback(async () => {
    const { data, error } = await supabase.rpc('file_des_signalements')
    if (error) { console.error('Signalements :', error); setErreur(tr("Les signalements n'ont pas pu être chargés.")) } else { setErreur(''); setFile(data) }
  }, [])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial
  useEffect(() => { charger() }, [charger])

  const reactiver = async (id) => {
    const { error } = await supabase.rpc('suspendre_compte', { p_profil: id, p_suspendre: false })
    if (error) setErreur(trServeur(error.message)); else charger()
  }

  return (
    <section className="mb-10">
      <h2 className="text-xl font-bold mb-3" style={{ color: C.text }}>
        {tr('Signalements')}{file?.total > 0 && <span className="ms-2" style={{ color: C.gold }}>{file.total}</span>}
      </h2>
      {erreur && (
        <p role="alert" className="text-sm mb-3" style={{ color: C.textDim }}>
          {erreur} <button type="button" onClick={charger} className="min-h-11 font-semibold underline underline-offset-2" style={{ color: C.text }}>{tr('Réessayer')}</button>
        </p>
      )}
      {!file ? !erreur && <Loader2 size={20} className="animate-spin" style={{ color: C.textDim }} />
        : file.total === 0 ? <p className="text-sm" style={{ color: C.textDim }}>{tr('Aucun signalement.')}</p> : (
          <ul className="flex flex-col gap-3">
            {file.liste.map((s) => <Dossier key={`${s.type}-${s.cible}`} s={s} onProfil={onProfil} onLire={onLire} onFait={charger} />)}
          </ul>
        )}
      {file?.suspendus.length > 0 && (
        <div className="mt-6">
          <h3 className="text-[15px] font-semibold mb-1" style={{ color: C.text }}>{tr('Comptes suspendus')}</h3>
          {file.suspendus.map((p) => (
            <div key={p.id} className="flex items-center gap-3 py-2">
              <Avatar profile={p} size={36} />
              <span className="flex-1 min-w-0 text-[15px] truncate" style={{ color: C.text }}>{p.full_name}</span>
              <button type="button" onClick={() => reactiver(p.id)} className="h-11 px-4 rounded-full text-sm font-semibold" style={{ backgroundColor: C.surface2, color: C.text }}>{tr('Réactiver')}</button>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
