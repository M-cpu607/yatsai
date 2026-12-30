import { useEffect, useState } from 'react'
import { Loader2, Play } from 'lucide-react'
import { supabase } from './supabase'
import { C } from './theme'
import { Avatar } from './Avatar'
import { Entete, Nom } from './Entete'
import { posteLisible, SPORTS } from './sports'
import { centreFormationVisible, niveauVisible } from './niveaux'
import { REPONSES, etatDossier } from './dossier'

const jour = (d) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })

// Le même écran des deux côtés : le recruteur lit et répond, le joueur
// relit ce qu'il a envoyé et voit où ça en est.
export function DossierOuvert({ id, moiId, onClose, onLire, onProfil, onEcrire, onProposerEssai, onRepondre }) {
  const [d, setD] = useState(undefined)
  const [choix, setChoix] = useState(null)
  const [texte, setTexte] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState('')
  useEffect(() => {
    let annule = false
    supabase.rpc('ouvrir_dossier', { p_id: id }).then(({ data, error }) => { if (!annule) setD(error ? null : data) })
    return () => { annule = true }
  }, [id])

  if (!d) {
    return (
      <div className="fixed inset-0 z-[80] slide-in-right" style={{ backgroundColor: C.bg }}>
        <Entete titre="Dossier" onRetour={onClose} />
        {d === undefined ? <Loader2 size={22} className="animate-spin mx-auto mt-24" style={{ color: C.textDim }} />
          : <p className="px-5 mt-10 text-center text-[15px]" style={{ color: C.textDim }}>Ce dossier n'est plus disponible.</p>}
      </div>
    )
  }
  const j = d.joueur
  const recruteur = moiId === d.recruiter_id
  const repondu = REPONSES.some((r) => r.id === d.status)
  const niveau = niveauVisible(j)
  const sport = SPORTS.find((s) => s.id === j.sport)?.label
  const faits = [
    [j.age, 'ans'], [posteLisible(j), j.position ? sport : 'sport'], [niveau?.label, niveau?.verifie ? 'niveau vérifié' : 'niveau déclaré'],
  ].filter(([v]) => v)
  const lignes = [
    ['Club', j.club || (j.has_club === false ? 'Sans club' : null)],
    ['Formation', centreFormationVisible(j) && 'Centre de formation, vérifié'],
    ['Ville', j.city && [j.city, recruteur && d.distance_km != null && (d.distance_km < 1 ? 'ta ville' : `à ${d.distance_km} km de toi`)].filter(Boolean).join(', ')],
    ['Nationalité', j.nationality],
  ].filter(([, v]) => v)

  const choisir = (r) => { setChoix(r.id); setTexte(r.texte(d.mineur)); setErreur('') }
  const repondre = async () => {
    setOccupe(true); setErreur('')
    const ok = await onRepondre(d.id, choix, texte.trim())
    setOccupe(false)
    if (!ok) { setErreur("Ta réponse n'est pas partie. Réessaie dans un instant."); return }
    setD({ ...d, status: choix, reponse: texte.trim() || null, decided_at: new Date().toISOString() }); setChoix(null)
  }

  const etat = etatDossier(d)
  return (
    <div className="fixed inset-0 z-[80] flex flex-col slide-in-right" role="dialog" aria-label="Dossier" style={{ backgroundColor: C.bg }}>
      <Entete titre={recruteur ? 'Dossier reçu' : 'Dossier envoyé'} onRetour={onClose} />
      <div className="flex-1 overflow-y-auto px-5 pb-8">
        {!recruteur && (
          <ol className="grid grid-cols-3 gap-2 pt-2 pb-6" aria-label="Où en est ton dossier">
            {[['Envoyé', d.created_at], ['Lu', d.viewed_at], [repondu ? etat.texte : 'Réponse', repondu && d.decided_at]].map(([nom, le]) => (
              <li key={nom} className="pt-2.5" style={{ borderTop: `3px solid ${le ? C.text : C.surface2}` }}>
                <span className="block text-sm font-semibold" style={{ color: le ? C.text : C.textDim }}>{nom}</span>
                <span className="block text-[13px]" style={{ color: C.textDim }}>{le ? jour(le) : 'En attente'}</span>
              </li>
            ))}
          </ol>
        )}
        <button type="button" onClick={() => recruteur && onProfil(j)} className="w-full flex items-center gap-4 pt-2 text-left">
          <Avatar profile={j} size={72} />
          <span className="min-w-0"><Nom profil={j} taille="text-[22px] !font-extrabold" />
            {recruteur && <span className="block text-sm mt-0.5" style={{ color: C.textDim }}>Voir le profil complet</span>}</span>
        </button>
        <dl className="mt-6 flex flex-wrap gap-x-7 gap-y-4">
          {faits.map(([v, nom]) => (
            <div key={nom} className="min-w-0"><dd className="etendu text-lg font-bold leading-tight" style={{ color: C.text }}>{v}</dd>
              <dt className="text-[13px] mt-0.5" style={{ color: C.textDim }}>{nom}</dt></div>
          ))}
        </dl>

        {d.videos.length > 0 && (
          <div className="mt-7 grid grid-cols-3 gap-2.5">
            {d.videos.map((v) => (
              <button key={v.id} type="button" onClick={() => onLire(v)} aria-label={`Lire ${v.title || 'la vidéo'}`}
                className="relative rounded-xl overflow-hidden" style={{ aspectRatio: '9/14', backgroundColor: C.surface }}>
                {v.thumbnail_url && <img src={v.thumbnail_url} alt="" className="w-full h-full object-cover" />}
                <span className="absolute inset-0 flex items-center justify-center"><span className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: 'rgba(7,8,12,0.6)' }}><Play size={17} fill={C.text} style={{ color: C.text }} /></span></span>
              </button>
            ))}
          </div>
        )}
        {d.videos_en_attente > 0 && (
          <p className="mt-4 text-sm" style={{ color: C.textDim }}>
            {d.videos_en_attente > 1 ? `${d.videos_en_attente} vidéos sont en cours de vérification.` : 'Une vidéo est en cours de vérification.'} Reviens bientôt.
          </p>
        )}
        {d.message && <p className="mt-7 text-[17px] leading-relaxed whitespace-pre-wrap break-words" style={{ color: C.text }}>{d.message}</p>}
        {j.bio && j.bio !== d.message && <p className="mt-4 text-[15px] leading-relaxed whitespace-pre-wrap break-words" style={{ color: C.textDim }}>{j.bio}</p>}
        {lignes.length > 0 && (
          <dl className="mt-7">
            {lignes.map(([nom, v]) => (
              <div key={nom} className="py-3 flex justify-between gap-5 text-[15px]" style={{ borderTop: `1px solid ${C.border}` }}>
                <dt style={{ color: C.textDim }}>{nom}</dt><dd className="text-right" style={{ color: C.text }}>{v}</dd></div>
            ))}
          </dl>
        )}
        {repondu && (
          <div className="mt-7 rounded-2xl p-4" style={{ backgroundColor: C.surface }}>
            <p className="text-[13px] font-semibold" style={{ color: C.textDim }}>{recruteur ? 'Ta réponse' : 'Sa réponse'}, le {jour(d.decided_at)}</p>
            <p className="mt-1.5 text-[15px] leading-relaxed" style={{ color: C.text }}>{d.reponse || REPONSES.find((r) => r.id === d.status).bouton}</p>
          </div>
        )}
      </div>

      {(recruteur || repondu) && (
        <div className="px-5 pt-4" style={{ backgroundColor: C.surface, paddingBottom: 'max(20px, calc(env(safe-area-inset-bottom, 0px) + 8px))' }}>
          {repondu ? (
            <div className="flex gap-2">
              <button type="button" onClick={() => onEcrire(recruteur ? j : { id: d.recruiter_id })} className="flex-1 h-14 rounded-full text-base font-bold" style={{ backgroundColor: C.text, color: C.bg }}>Écrire</button>
              {recruteur && d.status === 'accepted' && <button type="button" onClick={() => onProposerEssai(j)} className="flex-1 h-14 rounded-full text-base font-semibold" style={{ backgroundColor: C.surface2, color: C.text }}>Fixer un essai</button>}
            </div>
          ) : choix ? (<>
            <label htmlFor="reponse" className="block text-[15px] font-semibold mb-2" style={{ color: C.text }}>{REPONSES.find((r) => r.id === choix).bouton}</label>
            <textarea id="reponse" value={texte} onChange={(e) => setTexte(e.target.value)} rows={3} maxLength={300}
              className="w-full px-4 py-3 rounded-2xl text-base leading-snug outline-none resize-none" style={{ backgroundColor: C.surface2, color: C.text }} />
            {erreur && <p role="alert" className="text-sm font-semibold mt-2" style={{ color: C.red }}>{erreur}</p>}
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => setChoix(null)} className="h-14 px-6 rounded-full text-base font-semibold" style={{ backgroundColor: C.surface2, color: C.text }}>Retour</button>
              <button type="button" onClick={repondre} disabled={occupe} className="flex-1 h-14 rounded-full text-base font-bold flex items-center justify-center gap-2" style={{ backgroundColor: C.text, color: C.bg, opacity: occupe ? 0.5 : 1 }}>
                {occupe && <Loader2 size={18} className="animate-spin" />} Envoyer ma réponse</button>
            </div>
          </>) : (<>
            <button type="button" onClick={() => choisir(REPONSES[0])} className="w-full h-14 rounded-full text-base font-bold" style={{ backgroundColor: C.text, color: C.bg }}>{REPONSES[0].bouton}</button>
            <div className="mt-2 flex gap-2">
              {REPONSES.slice(1).map((r) => (
                <button key={r.id} type="button" onClick={() => choisir(r)} className="flex-1 h-12 rounded-full text-[15px] font-semibold" style={{ backgroundColor: C.surface2, color: C.text }}>{r.bouton}</button>
              ))}
            </div>
          </>)}
        </div>
      )}
    </div>
  )
}
