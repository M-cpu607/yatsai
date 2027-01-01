import { tr, trServeur, nVideos } from './langue.js'
import { useEffect, useState } from 'react'
import { Check, ChevronRight, Loader2, Play } from 'lucide-react'
import { supabase } from './supabase'
import { C } from './theme'
import { Avatar } from './Avatar'
import { Halo } from './Halo'
import { Entete, Nom } from './Entete'
import { posteLisible } from './sports'
import { libelleNiveau } from './niveaux'
import { MESSAGE_MAX, VIDEOS_MAX, manques } from './dossier'

// ─── Mon dossier ───────────────────────────────────────────────────
// On le prépare une fois : trois vidéos et un mot, le reste vient du profil.
// Le même écran sert à le créer (sans recruteur) et à l'envoyer.
const AMORCES = [tr('Mon point fort : '), tr('Je suis disponible '), tr('Je cherche un club pour ')]

export function CarteMonDossier({ dossier, onClick, className = '' }) {
  if (dossier === undefined) return null
  const n = dossier?.video_ids?.length || 0
  return (
    <button type="button" onClick={onClick} className={`w-full rounded-2xl px-5 py-4 flex items-center gap-3 text-start ${className}`} style={{ backgroundColor: C.surface }}>
      <span className="flex-1 min-w-0">
        <span className="block text-base font-semibold leading-snug" style={{ color: C.text }}>{dossier ? tr('Mon dossier') : tr('Crée ton dossier')}</span>
        <span className="block text-sm mt-0.5" style={{ color: C.textDim }}>
          {dossier ? (n ? tr('Prêt à envoyer, {0}', nVideos(n)) : tr('Prêt à envoyer, sans vidéo')) : tr('Tes meilleures vidéos et un mot, prêts à envoyer aux recruteurs.')}
        </span>
      </span>
      <ChevronRight size={20} className="flex-shrink-0" style={{ color: C.textDim }} />
    </button>
  )
}

export function EcranDossier({ moi, dossier, recruteur, onEnregistrer, onRetour, onModifierProfil, onEnvoye, onChoisirRecruteur }) {
  const [videos, setVideos] = useState(null)
  const [choix, setChoix] = useState([])
  const [message, setMessage] = useState(dossier?.message || '')
  const [modifie, setModifie] = useState(false)
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState('')
  const [fait, setFait] = useState(false)

  useEffect(() => {
    let annule = false
    supabase.from('videos').select('id, title, video_url, thumbnail_url, needs_review').eq('user_id', moi.id).not('video_url', 'is', null)
      .order('created_at', { ascending: false }).limit(30)
      .then(({ data }) => {
        if (annule) return
        const v = data || []
        setVideos(v)
        // Un dossier déjà fait garde ses vidéos, sauf celles supprimées depuis.
        setChoix(dossier ? dossier.video_ids.filter((id) => v.some((x) => x.id === id)) : v.slice(0, VIDEOS_MAX).map((x) => x.id))
      })
    return () => { annule = true }
  }, [moi.id])

  const ecrire = (x) => { setMessage(x); setModifie(true) }
  const basculer = (id) => {
    setModifie(true)
    setChoix((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length < VIDEOS_MAX ? [...c, id] : c))
  }
  const enregistrer = () => onEnregistrer({ message: message.trim() || null, video_ids: choix })
  // Revenir en arrière ne fait pas perdre ce qu'on vient d'écrire.
  const retour = () => { if (modifie && videos) enregistrer(); onRetour() }
  const envoyer = async () => {
    setOccupe(true); setErreur('')
    if (!recruteur) {
      const ok = await enregistrer()
      setOccupe(false)
      if (ok) setFait(true)
      else setErreur(tr("Ton dossier n'est pas enregistré. Vérifie ta connexion et réessaie."))
      return
    }
    const { error } = await supabase.rpc('envoyer_dossier', { p_recruteur: recruteur.id, p_message: message, p_videos: choix })
    setOccupe(false)
    if (error) { setErreur(error.code === 'P0001' ? `${trServeur(error.message)}.` : tr("Ton dossier n'est pas parti. Vérifie ta connexion et réessaie.")); return }
    enregistrer() // le suivant repartira de celui-ci
    setFait(true); onEnvoye()
  }

  if (fait) {
    return (
      <div className="fixed inset-0 z-[80] flex flex-col items-center justify-center px-8 text-center fade-in" style={{ backgroundColor: C.bg }}>
        <Halo size={110} vivant className="mb-9" />
        <h1 className="text-[28px] font-extrabold leading-tight" style={{ color: C.text }}>{recruteur ? tr('Dossier envoyé') : tr('Ton dossier est prêt')}</h1>
        <p className="text-[15px] mt-3 max-w-[32ch] leading-relaxed" style={{ color: C.textDim }}>
          {recruteur ? tr("Dans Messages, tu verras quand {0} l'aura lu, puis sa réponse.", recruteur.full_name) : tr("Personne ne le voit tant que tu ne l'envoies pas. Choisis maintenant à qui.")}
        </p>
        <button type="button" onClick={recruteur ? onRetour : onChoisirRecruteur} className="w-full h-14 mt-10 rounded-full text-base font-bold" style={{ backgroundColor: C.text, color: C.bg }}>{recruteur ? tr('Continuer') : tr('Voir les recruteurs')}</button>
        {!recruteur && <button type="button" onClick={onRetour} className="w-full h-12 mt-2 text-[15px] font-semibold" style={{ color: C.textDim }}>{tr('Plus tard')}</button>}
      </div>
    )
  }
  const absents = videos ? manques(moi, videos.length) : []
  const faits = [posteLisible(moi), moi.age && !moi.hide_age && tr('{0} ans', moi.age), libelleNiveau(moi.level), moi.club, !moi.hide_location && moi.city_private].filter(Boolean)
  return (
    <div className="fixed inset-0 z-[80] flex flex-col slide-in-right" role="dialog" aria-label={recruteur ? tr('Ton dossier') : tr('Mon dossier')} style={{ backgroundColor: C.bg }}>
      <Entete titre={recruteur ? tr('Ton dossier pour {0}', recruteur.full_name) : tr('Mon dossier')} onRetour={retour} />
      <div className="flex-1 overflow-y-auto px-5 pb-8">
        <div className="flex items-center gap-3.5 pt-2">
          <Avatar profile={moi} size={56} />
          <div className="flex-1 min-w-0">
            <Nom profil={moi} taille="text-lg" />
            <p className="text-sm leading-snug" style={{ color: C.textDim }}>{faits.join(' · ')}</p>
          </div>
        </div>
        {absents.length > 0 && (
          <p className="mt-3 text-sm leading-relaxed" style={{ color: C.textDim }}>
            {tr('Il manque {0}. {1}', absents.join(', '), <button type="button" onClick={onModifierProfil} className="font-semibold underline underline-offset-2" style={{ color: C.text }}>{tr('Compléter mon profil')}</button>)}
          </p>
        )}

        <h2 className="mt-7 mb-3 flex justify-between text-[15px] font-semibold" style={{ color: C.text, fontStretch: '100%', letterSpacing: 0 }}>
          {tr('Tes vidéos {0}', <span className="font-normal" style={{ color: C.textDim }}>{tr('{0} sur {1}', choix.length, VIDEOS_MAX)}</span>)}
        </h2>
        {videos === null ? <Loader2 size={20} className="animate-spin" style={{ color: C.textDim }} />
          : videos.length === 0 ? <p className="text-sm leading-relaxed" style={{ color: C.textDim }}>{tr("Tu n'as pas encore publié de vidéo. Tu peux faire ton dossier sans, mais le recruteur ne te verra pas jouer.")}</p>
            : (
              <div className="flex gap-2.5 overflow-x-auto scrollbar-none -mx-5 px-5">
                {videos.map((v) => {
                  const n = choix.indexOf(v.id) + 1
                  return (
                    <button key={v.id} type="button" onClick={() => basculer(v.id)} aria-pressed={n > 0} aria-label={v.title || tr('Vidéo')}
                      className="relative w-[104px] flex-shrink-0 rounded-xl overflow-hidden" style={{ aspectRatio: '9/14', backgroundColor: C.surface, opacity: n || choix.length < VIDEOS_MAX ? 1 : 0.4 }}>
                      {v.thumbnail_url ? <img src={v.thumbnail_url} alt="" loading="lazy" className="w-full h-full object-cover" style={{ opacity: n ? 1 : 0.6 }} /> : <Play size={20} className="mx-auto" style={{ color: C.textDim }} />}
                      <span className="absolute top-2 end-2 w-6 h-6 rounded-full flex items-center justify-center"
                        style={{ backgroundColor: n ? C.text : 'rgba(7,8,12,0.55)', color: C.bg, border: n ? 'none' : `1.5px solid ${C.text}` }}>{n > 0 && <Check size={14} strokeWidth={3} />}</span>
                      {v.needs_review && <span className="absolute inset-x-0 bottom-0 py-1.5 text-[11px] font-bold text-center" style={{ backgroundColor: 'rgba(7,8,12,0.75)', color: C.text }}>{tr('En attente')}</span>}
                    </button>
                  )
                })}
              </div>
            )}
        {videos?.some((v) => v.needs_review && choix.includes(v.id)) && (
          <p className="mt-3 text-sm leading-relaxed" style={{ color: C.textDim }}>{tr("« En attente » : on vérifie cette vidéo. Le recruteur la verra dès qu'elle sera en ligne.")}</p>
        )}

        <label htmlFor="mot" className="block mt-7 mb-3 text-[15px] font-semibold" style={{ color: C.text }}>{tr('Ton message')}</label>
        <textarea id="mot" value={message} onChange={(e) => ecrire(e.target.value)} rows={5} maxLength={MESSAGE_MAX}
          placeholder={tr('Présente-toi en deux ou trois phrases.')} className="w-full px-4 py-3 rounded-2xl text-base leading-snug outline-none resize-none"
          style={{ backgroundColor: C.surface, color: C.text }} />
        <div className="mt-2 flex flex-wrap gap-2">
          {AMORCES.filter((a) => !message.includes(a.trim())).map((a) => (
            <button key={a} type="button" onClick={() => { ecrire((message.trim() ? `${message.trimEnd()}\n` : '') + a); document.getElementById('mot')?.focus() }}
              className="h-11 px-4 rounded-full text-sm" style={{ border: `1px solid ${C.ring}`, color: C.text }}>{a.replace(' :', '').trim()}…</button>
          ))}
        </div>
      </div>
      <div className="px-5 pt-3" style={{ paddingBottom: 'max(20px, calc(env(safe-area-inset-bottom, 0px) + 8px))' }}>
        {erreur && <p role="alert" className="text-sm font-semibold mb-3 text-center" style={{ color: C.red }}>{erreur}</p>}
        <button type="button" onClick={envoyer} disabled={occupe || videos === null} className="w-full h-14 rounded-full text-base font-bold flex items-center justify-center gap-2"
          style={{ backgroundColor: C.text, color: C.bg, opacity: occupe || videos === null ? 0.5 : 1 }}>
          {occupe && <Loader2 size={18} className="animate-spin" />} {recruteur ? tr('Envoyer mon dossier') : tr('Enregistrer mon dossier')}
        </button>
      </div>
    </div>
  )
}
