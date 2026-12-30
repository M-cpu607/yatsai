import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, BadgeCheck, Check, Loader2, Play } from 'lucide-react'
import { supabase } from './supabase'
import { C } from './theme'
import { Avatar } from './Avatar'
import { Halo } from './Halo'
import { ChampVille } from './ChampVille'
import { enColonnes } from './villes'
import { posteLisible, SPORTS } from './sports'
import { fonction } from './structures'
import { libelleNiveau } from './niveaux'
import { MESSAGE_MAX, VIDEOS_MAX, distanceLisible, etatDossier, manques } from './dossier'

const RAYONS = [{ km: 25, nom: '25 km' }, { km: 50, nom: '50 km' }, { km: 100, nom: '100 km' }, { km: null, nom: 'Partout' }]
const haut = { paddingTop: 'max(16px, calc(env(safe-area-inset-top, 0px) + 8px))' }
const pastille = (active) => ({ backgroundColor: active ? C.text : C.surface, color: active ? C.bg : C.text })

export function Entete({ titre, onRetour }) {
  return (
    <div className="px-5 pb-3 flex items-center gap-3" style={haut}>
      <button type="button" onClick={onRetour} aria-label="Retour" className="w-11 h-11 -ml-1 rounded-full flex items-center justify-center flex-shrink-0"
        style={{ backgroundColor: C.surface, color: C.text }}><ArrowLeft size={18} strokeWidth={2.2} /></button>
      <h1 className="text-xl font-extrabold leading-tight" style={{ color: C.text }}>{titre}</h1>
    </div>
  )
}

export function Nom({ profil, taille = 'text-base' }) {
  return (
    <span className="flex items-center gap-1.5 min-w-0">
      <span className={`${taille} font-semibold truncate`} style={{ color: C.text }}>{profil?.full_name || 'Utilisateur'}</span>
      {profil?.verified && <BadgeCheck aria-label="Vérifié" size={15} fill={C.gold} stroke={C.bg} strokeWidth={2.5} className="flex-shrink-0" />}
    </span>
  )
}

// Moi au centre, les recruteurs autour. La distance est juste, la direction
// non : on ne connaît que des villes, et on ne prétend pas le contraire.
function Radar({ moi, liste, rayon, onChoisir }) {
  const portee = rayon ?? Math.max(50, ...liste.map((r) => r.distance_km ?? 0))
  const visibles = liste.filter((r) => r.distance_km != null).slice(0, 10)
  // Racine carrée : sinon, tous les proches se superposent au centre.
  const place = (km) => 21 + 25 * Math.sqrt(Math.min(1, km / portee))
  const anneaux = [portee / 4, portee]
  return (
    <div className="relative mx-auto mt-5" style={{ width: 'min(100%, 340px)', aspectRatio: '1' }}>
      <div className="absolute inset-0 rounded-full radar-balayage" aria-hidden="true" />
      {anneaux.map((km) => (
        <div key={km} aria-hidden="true" className="absolute rounded-full" style={{ inset: `${50 - place(km)}%`, border: `1px solid ${C.ring}` }}>
          <span className="absolute left-1/2 -translate-x-1/2 -top-2.5 px-2 text-[13px] whitespace-nowrap" style={{ color: C.textDim, backgroundColor: C.bg }}>{Math.round(km)} km</span>
        </div>
      ))}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <Halo size={64} vivant style={{ position: 'absolute', left: '50%', top: -20, transform: 'translateX(-50%)' }} />
        <Avatar profile={moi} size={52} />
      </div>
      {visibles.map((r, i) => {
        const angle = (i * 137.5 + 35) * Math.PI / 180, d = place(r.distance_km)
        return (
          <button key={r.id} type="button" onClick={() => onChoisir(r)} aria-label={`${r.full_name}, ${distanceLisible(r.distance_km)}`}
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full fade-in"
            style={{ left: `${50 + d * Math.cos(angle)}%`, top: `${50 + d * Math.sin(angle)}%`, boxShadow: `0 0 0 3px ${C.bg}` }}>
            <Avatar profile={r} size={44} />
          </button>
        )
      })}
    </div>
  )
}

const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1)
const ceQuIlCherche = (r) => [
  { M: 'des hommes', F: 'des femmes', O: 'un autre genre' }[r.recruiting_gender],
  r.recruiting_age_min != null && r.recruiting_age_max != null && `${r.recruiting_age_min} à ${r.recruiting_age_max} ans`,
].filter(Boolean).join(', ')

function Ligne({ r, onProfil, onEnvoyer, onDossier }) {
  const envoye = r.dossier_id && !r.peut_renvoyer
  const etat = envoye && etatDossier({ status: r.dossier_statut, lu: r.dossier_lu })
  return (
    <li className="flex items-center gap-3.5 py-3">
      <button type="button" onClick={() => onProfil(r)} className="flex items-center gap-3.5 flex-1 min-w-0 text-left">
        <Avatar profile={r} size={50} />
        <span className="flex-1 min-w-0">
          <Nom profil={r} />
          <span className="block text-sm truncate" style={{ color: C.textDim }}>{r.organization || fonction(r)}</span>
          <span className="block text-sm truncate" style={{ color: C.text }}>
            {majuscule([distanceLisible(r.distance_km), r.city].filter(Boolean).join(' · ')) || 'Ville non indiquée'}
          </span>
          {!r.me_cherche && <span className="block text-[13px]" style={{ color: C.textDim }}>Cherche {ceQuIlCherche(r)}</span>}
        </span>
      </button>
      {envoye ? (
        <button type="button" onClick={() => onDossier(r.dossier_id)} className="h-11 px-3 text-sm font-semibold flex-shrink-0" style={{ color: etat.fort ? C.green : C.textDim }}>{etat.texte}</button>
      ) : (
        <button type="button" onClick={() => onEnvoyer(r)} aria-label={`Envoyer mon dossier à ${r.full_name}`}
          className="h-11 px-4 rounded-full text-sm font-bold flex-shrink-0" style={{ backgroundColor: C.text, color: C.bg }}>
          {r.peut_renvoyer ? 'Renvoyer' : 'Envoyer'}
        </button>
      )}
    </li>
  )
}

export function RecruteursAutour({ moi, onClose, onProfil, onDossier, onEnregistrerVille, onModifierProfil, onEnvoye }) {
  const [liste, setListe] = useState(null)
  const [erreur, setErreur] = useState(false)
  const [version, setVersion] = useState(0)
  const [rayonChoisi, setRayon] = useState(undefined)
  const [cible, setCible] = useState(null)
  const [changer, setChanger] = useState(false)
  const [ville, setVille] = useState({ city: moi.city_private || '', region: moi.region_private || '', country: moi.country_private || '', lat: moi.ville_lat, lon: moi.ville_lon })
  const [occupe, setOccupe] = useState(false)
  const situe = moi.ville_lat != null

  useEffect(() => {
    let annule = false
    supabase.rpc('recruteurs_autour').then(({ data, error }) => {
      if (annule) return
      setErreur(!!error); setListe(data || [])
    })
    return () => { annule = true }
  }, [version, moi.ville_lat, moi.ville_lon])

  // Le plus petit cercle qui contient quelqu'un, tant qu'on n'a rien choisi.
  const rayon = useMemo(() => {
    if (rayonChoisi !== undefined) return rayonChoisi
    const pres = Math.min(Infinity, ...(liste || []).map((r) => r.distance_km ?? Infinity))
    return pres <= 50 ? 50 : pres <= 100 ? 100 : null
  }, [rayonChoisi, liste])
  const visibles = (liste || []).filter((r) => rayon === null || (r.distance_km != null && r.distance_km <= rayon))
  const sansVille = (liste || []).filter((r) => r.distance_km == null).length
  const sport = SPORTS.find((x) => x.id === moi.sport)?.label

  const enregistrerVille = async () => {
    setOccupe(true)
    const { error } = await onEnregistrerVille(enColonnes(ville))
    setOccupe(false)
    if (!error) { setChanger(false); setRayon(undefined) }
  }

  if (cible) {
    return <EnvoiDossier moi={moi} recruteur={cible} onRetour={() => setCible(null)} onModifierProfil={onModifierProfil}
      onEnvoye={() => { setVersion((v) => v + 1); onEnvoye?.() }} />
  }
  const s = visibles.length > 1 ? 's' : ''
  return (
    <div className="fixed inset-0 z-[80] flex flex-col slide-in-right" role="dialog" aria-label="Recruteurs autour de toi" style={{ backgroundColor: C.bg }}>
      <Entete titre="Recruteurs autour de toi" onRetour={onClose} />
      <div className="flex-1 overflow-y-auto px-5 pb-12">
        {!situe || changer ? (
          <div className="pt-4">
            {!situe && <p className="text-[17px] leading-snug mb-6" style={{ color: C.text }}>Dis-nous où tu joues, et on te montre les recruteurs les plus proches.</p>}
            <ChampVille valeur={ville} onChange={setVille} />
            <p className="mt-2 text-sm leading-relaxed" style={{ color: C.textDim }}>
              Seule ta ville est enregistrée, jamais ta position exacte. Les recruteurs ne peuvent pas chercher les joueurs autour d'eux.
            </p>
            <button type="button" onClick={enregistrerVille} disabled={ville.lat == null || occupe}
              className="w-full h-14 mt-6 rounded-full text-base font-bold flex items-center justify-center gap-2"
              style={{ backgroundColor: C.text, color: C.bg, opacity: ville.lat == null || occupe ? 0.4 : 1 }}>
              {occupe && <Loader2 size={18} className="animate-spin" />} Voir les recruteurs
            </button>
          </div>
        ) : (<>
          <p className="flex items-center gap-2 text-[15px]" style={{ color: C.textDim }}>
            <span className="truncate">{[sport, `depuis ${moi.city_private}`].filter(Boolean).join(', ')}</span>
            <button type="button" onClick={() => setChanger(true)} className="h-11 px-1 font-semibold flex-shrink-0" style={{ color: C.text }}>Changer</button>
          </p>
          <div className="mt-1 grid grid-cols-4 gap-2">
            {RAYONS.map((x) => (
              <button key={x.nom} type="button" aria-pressed={rayon === x.km} onClick={() => setRayon(x.km)}
                className="h-11 rounded-full text-sm font-semibold" style={pastille(rayon === x.km)}>{x.nom}</button>
            ))}
          </div>
          {liste === null ? <Loader2 size={22} className="animate-spin mx-auto mt-24" style={{ color: C.textDim }} /> : (<>
            <Radar moi={moi} liste={visibles} rayon={rayon} onChoisir={onProfil} />
            {erreur ? <p role="alert" className="mt-8 text-center text-[15px]" style={{ color: C.text }}>La liste n'a pas pu être chargée. Vérifie ta connexion et reviens sur cet écran.</p>
              : visibles.length === 0 ? (
                <p className="mt-8 text-center text-[15px] leading-relaxed" style={{ color: C.textDim }}>
                  {rayon === null || liste.length === 0
                    ? `Pas encore de recruteur ${sport ? `en ${sport.toLowerCase()} ` : ''}ici. Continue à publier : ils arrivent au fur et à mesure.`
                    : `Personne à moins de ${rayon} km. Agrandis le cercle, ou choisis « Partout ».`}
                </p>
              ) : (<>
                <h2 className="mt-7 text-[15px] font-semibold" style={{ color: C.text, fontStretch: '100%', letterSpacing: 0 }}>
                  {visibles.length} recruteur{s}{rayon === null ? '' : ` à moins de ${rayon} km`}
                </h2>
                <ul className="mt-1">
                  {visibles.map((r) => <Ligne key={r.id} r={r} onProfil={onProfil} onEnvoyer={setCible} onDossier={onDossier} />)}
                </ul>
              </>)}
            {rayon !== null && sansVille > 0 && (
              <button type="button" onClick={() => setRayon(null)} className="w-full h-12 mt-3 rounded-full text-sm font-semibold" style={{ backgroundColor: C.surface, color: C.text }}>
                {sansVille > 1 ? `${sansVille} autres n'indiquent pas leur ville` : "1 autre n'indique pas sa ville"}
              </button>
            )}
          </>)}
        </>)}
      </div>
    </div>
  )
}

// ─── Envoyer mon dossier ───────────────────────────────────────────
// Le dossier se remplit tout seul avec le profil. Il reste à choisir ses
// vidéos et à écrire un mot, qu'on retrouve pour le recruteur suivant.
const CLE_MESSAGE = 'yatsai_dossier_message'
const AMORCES = ['Mon point fort : ', 'Je suis disponible ', 'Je cherche un club pour ']

function EnvoiDossier({ moi, recruteur, onRetour, onModifierProfil, onEnvoye }) {
  const [videos, setVideos] = useState(null)
  const [choix, setChoix] = useState([])
  const [message, setMessage] = useState(() => { try { return localStorage.getItem(CLE_MESSAGE) || '' } catch { return '' } })
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState('')
  const [fait, setFait] = useState(false)

  useEffect(() => {
    let annule = false
    supabase.from('videos').select('id, title, video_url, thumbnail_url').eq('user_id', moi.id).not('video_url', 'is', null)
      .order('created_at', { ascending: false }).limit(30)
      .then(({ data }) => {
        if (annule) return
        setVideos(data || [])
        setChoix((data || []).slice(0, VIDEOS_MAX).map((v) => v.id))
      })
    return () => { annule = true }
  }, [moi.id])

  const basculer = (id) => setChoix((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length < VIDEOS_MAX ? [...c, id] : c))
  const envoyer = async () => {
    setOccupe(true); setErreur('')
    const { error } = await supabase.rpc('envoyer_dossier', { p_recruteur: recruteur.id, p_message: message, p_videos: choix })
    setOccupe(false)
    if (error) { setErreur(error.code === 'P0001' ? `${error.message}.` : "Ton dossier n'est pas parti. Vérifie ta connexion et réessaie."); return }
    try { localStorage.setItem(CLE_MESSAGE, message) } catch { /* sans mémoire : tant pis */ }
    setFait(true); onEnvoye()
  }

  if (fait) {
    return (
      <div className="fixed inset-0 z-[80] flex flex-col items-center justify-center px-8 text-center fade-in" style={{ backgroundColor: C.bg }}>
        <Halo size={110} vivant className="mb-9" />
        <h1 className="text-[28px] font-extrabold leading-tight" style={{ color: C.text }}>Dossier envoyé</h1>
        <p className="text-[15px] mt-3 max-w-[32ch] leading-relaxed" style={{ color: C.textDim }}>
          Dans Messages, tu verras quand {recruteur.full_name} l'aura lu, puis sa réponse.
        </p>
        <button type="button" onClick={onRetour} className="w-full h-14 mt-10 rounded-full text-base font-bold" style={{ backgroundColor: C.text, color: C.bg }}>Continuer</button>
      </div>
    )
  }
  const absents = videos ? manques(moi, videos.length) : []
  const faits = [posteLisible(moi), moi.age && !moi.hide_age && `${moi.age} ans`, libelleNiveau(moi.level), moi.club, !moi.hide_location && moi.city_private].filter(Boolean)
  return (
    <div className="fixed inset-0 z-[80] flex flex-col slide-in-right" role="dialog" aria-label="Ton dossier" style={{ backgroundColor: C.bg }}>
      <Entete titre={`Ton dossier pour ${recruteur.full_name}`} onRetour={onRetour} />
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
            Il manque {absents.join(', ')}.{' '}
            <button type="button" onClick={onModifierProfil} className="font-semibold underline underline-offset-2" style={{ color: C.text }}>Compléter mon profil</button>
          </p>
        )}

        <h2 className="mt-7 mb-3 flex justify-between text-[15px] font-semibold" style={{ color: C.text, fontStretch: '100%', letterSpacing: 0 }}>
          Tes vidéos <span className="font-normal" style={{ color: C.textDim }}>{choix.length} sur {VIDEOS_MAX}</span>
        </h2>
        {videos === null ? <Loader2 size={20} className="animate-spin" style={{ color: C.textDim }} />
          : videos.length === 0 ? <p className="text-sm leading-relaxed" style={{ color: C.textDim }}>Tu n'as pas encore publié de vidéo. Tu peux envoyer ton dossier sans, mais le recruteur ne te verra pas jouer.</p>
            : (
              <div className="flex gap-2.5 overflow-x-auto scrollbar-none -mx-5 px-5">
                {videos.map((v) => {
                  const n = choix.indexOf(v.id) + 1
                  return (
                    <button key={v.id} type="button" onClick={() => basculer(v.id)} aria-pressed={n > 0} aria-label={v.title || 'Vidéo'}
                      className="relative w-[104px] flex-shrink-0 rounded-xl overflow-hidden" style={{ aspectRatio: '9/14', backgroundColor: C.surface, opacity: n || choix.length < VIDEOS_MAX ? 1 : 0.4 }}>
                      {v.thumbnail_url ? <img src={v.thumbnail_url} alt="" loading="lazy" className="w-full h-full object-cover" style={{ opacity: n ? 1 : 0.6 }} /> : <Play size={20} className="mx-auto" style={{ color: C.textDim }} />}
                      <span className="absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center"
                        style={{ backgroundColor: n ? C.text : 'rgba(7,8,12,0.55)', color: C.bg, border: n ? 'none' : `1.5px solid ${C.text}` }}>{n > 0 && <Check size={14} strokeWidth={3} />}</span>
                    </button>
                  )
                })}
              </div>
            )}

        <label htmlFor="mot" className="block mt-7 mb-3 text-[15px] font-semibold" style={{ color: C.text }}>Ton message</label>
        <textarea id="mot" value={message} onChange={(e) => setMessage(e.target.value)} rows={5} maxLength={MESSAGE_MAX}
          placeholder="Présente-toi en deux ou trois phrases." className="w-full px-4 py-3 rounded-2xl text-base leading-snug outline-none resize-none"
          style={{ backgroundColor: C.surface, color: C.text }} />
        <div className="mt-2 flex flex-wrap gap-2">
          {AMORCES.filter((a) => !message.includes(a.trim())).map((a) => (
            <button key={a} type="button" onClick={() => { setMessage((m) => (m.trim() ? `${m.trimEnd()}\n` : '') + a); document.getElementById('mot')?.focus() }}
              className="h-11 px-4 rounded-full text-sm" style={{ border: `1px solid ${C.ring}`, color: C.text }}>{a.trim()}…</button>
          ))}
        </div>
      </div>
      <div className="px-5 pt-3" style={{ paddingBottom: 'max(20px, calc(env(safe-area-inset-bottom, 0px) + 8px))' }}>
        {erreur && <p role="alert" className="text-sm font-semibold mb-3 text-center" style={{ color: C.red }}>{erreur}</p>}
        <button type="button" onClick={envoyer} disabled={occupe || videos === null} className="w-full h-14 rounded-full text-base font-bold flex items-center justify-center gap-2"
          style={{ backgroundColor: C.text, color: C.bg, opacity: occupe || videos === null ? 0.5 : 1 }}>
          {occupe && <Loader2 size={18} className="animate-spin" />} Envoyer mon dossier
        </button>
      </div>
    </div>
  )
}
