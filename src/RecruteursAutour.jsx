import { tr, minuscule } from './langue.js'
import { useEffect, useMemo, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { supabase } from './supabase'
import { C } from './theme'
import { Avatar } from './Avatar'
import { CarteRecruteurs } from './CarteRecruteurs'
import { ChampVille } from './ChampVille'
import { enColonnes } from './villes'
import { SPORTS } from './sports'
import { fonction } from './structures'
import { distanceLisible, etatDossier } from './dossier'
import { CarteMonDossier, EcranDossier } from './MonDossier'
import { Entete, Nom } from './Entete'

const RAYONS = [{ km: 25, nom: tr('25 km') }, { km: 50, nom: tr('50 km') }, { km: 100, nom: tr('100 km') }, { km: null, nom: tr('Partout') }]
const pastille = (active) => ({ backgroundColor: active ? C.text : C.surface, color: active ? C.bg : C.text })

const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1)
const ceQuIlCherche = (r) => [
  { M: tr('des hommes'), F: tr('des femmes'), O: tr('un autre genre') }[r.recruiting_gender],
  r.recruiting_age_min != null && r.recruiting_age_max != null && tr('{0} à {1} ans', r.recruiting_age_min, r.recruiting_age_max),
].filter(Boolean).join(', ')

function Ligne({ r, onProfil, onEnvoyer, onDossier }) {
  const envoye = r.dossier_id && !r.peut_renvoyer
  const etat = envoye && etatDossier({ status: r.dossier_statut, lu: r.dossier_lu })
  return (
    <li className="flex items-center gap-3.5 py-3">
      <button type="button" onClick={() => onProfil(r)} className="flex items-center gap-3.5 flex-1 min-w-0 text-start">
        <Avatar profile={r} size={50} />
        <span className="flex-1 min-w-0">
          <Nom profil={r} />
          <span className="block text-sm truncate" style={{ color: C.textDim }}>{r.organization || fonction(r)}</span>
          <span className="block text-sm truncate" style={{ color: C.text }}>
            {majuscule([distanceLisible(r.distance_km), r.city].filter(Boolean).join(' · ')) || tr('Ville non indiquée')}
          </span>
          {r.peut_renvoyer && <span className="block text-[13px]" style={{ color: C.textDim }}>{tr('Dernier dossier : {0}', etatDossier({ status: r.dossier_statut, lu: r.dossier_lu }).texte)}</span>}
          {!r.me_cherche && <span className="block text-[13px]" style={{ color: C.textDim }}>{tr('Cherche {0}', ceQuIlCherche(r))}</span>}
        </span>
      </button>
      {envoye ? (
        <button type="button" onClick={() => onDossier(r.dossier_id)} className="h-11 px-3 text-sm font-semibold flex-shrink-0" style={{ color: etat.fort ? C.green : C.textDim }}>{etat.texte}</button>
      ) : (
        <button type="button" onClick={() => onEnvoyer(r)} aria-label={tr('Envoyer mon dossier à {0}', r.full_name)}
          className="h-11 px-4 rounded-full text-sm font-bold flex-shrink-0" style={{ backgroundColor: C.text, color: C.bg }}>
          {r.peut_renvoyer ? tr('Renvoyer') : tr('Envoyer')}
        </button>
      )}
    </li>
  )
}

export function RecruteursAutour({ moi, dossier, onMonDossier, onEnregistrerDossier, onClose, onProfil, onDossier, onEnregistrerVille, onModifierProfil, onEnvoye }) {
  const [liste, setListe] = useState(null)
  const [erreur, setErreur] = useState(false)
  const [version, setVersion] = useState(0)
  const [rayonChoisi, setRayon] = useState(undefined)
  const [cible, setCible] = useState(null)
  const [groupe, setGroupe] = useState(null) // plusieurs recruteurs dans la même ville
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
  // Mémorisée : une nouvelle liste recadre la carte.
  const visibles = useMemo(() => (liste || []).filter((r) => rayon === null || (r.distance_km != null && r.distance_km <= rayon)), [liste, rayon])
  const affiches = groupe ? visibles.filter((r) => groupe.some((g) => g.id === r.id)) : visibles
  const sansVille = (liste || []).filter((r) => r.distance_km == null).length
  const sport = SPORTS.find((x) => x.id === moi.sport)?.label

  const enregistrerVille = async () => {
    setOccupe(true)
    const { error } = await onEnregistrerVille(enColonnes(ville))
    setOccupe(false)
    if (!error) { setChanger(false); setRayon(undefined) }
  }

  if (cible) {
    return <EcranDossier moi={moi} dossier={dossier} onEnregistrer={onEnregistrerDossier} recruteur={cible} onRetour={() => setCible(null)} onModifierProfil={onModifierProfil}
      onEnvoye={() => { setVersion((v) => v + 1); onEnvoye?.() }} />
  }
  return (
    <div className="fixed inset-0 z-[80] flex flex-col slide-in-right" role="dialog" aria-label={tr('Recruteurs autour de toi')} style={{ backgroundColor: C.bg }}>
      <Entete titre={tr('Recruteurs autour de toi')} onRetour={onClose} />
      <div className="flex-1 overflow-y-auto px-5 pb-12">
        {!situe || changer ? (
          <div className="pt-4">
            {!situe && <p className="text-[17px] leading-snug mb-6" style={{ color: C.text }}>{tr('Dis-nous où tu joues, et on te montre les recruteurs les plus proches.')}</p>}
            <ChampVille valeur={ville} onChange={setVille} />
            <p className="mt-2 text-sm leading-relaxed" style={{ color: C.textDim }}>
              {tr("Seule ta ville est enregistrée, jamais ta position exacte. Les recruteurs ne peuvent pas chercher les joueurs autour d'eux.")}
            </p>
            <button type="button" onClick={enregistrerVille} disabled={ville.lat == null || occupe}
              className="w-full h-14 mt-6 rounded-full text-base font-bold flex items-center justify-center gap-2"
              style={{ backgroundColor: C.text, color: C.bg, opacity: ville.lat == null || occupe ? 0.4 : 1 }}>
              {occupe && <Loader2 size={18} className="animate-spin" />}{' '}{tr('Voir les recruteurs')}
            </button>
          </div>
        ) : (<>
          <p className="flex items-center gap-2 text-[15px]" style={{ color: C.textDim }}>
            <span className="truncate">{[sport, tr('depuis {0}', moi.city_private)].filter(Boolean).join(', ')}</span>
            <button type="button" onClick={() => setChanger(true)} className="h-11 px-1 font-semibold flex-shrink-0" style={{ color: C.text }}>{tr('Changer')}</button>
          </p>
          <div className="mt-1 grid grid-cols-4 gap-2">
            {RAYONS.map((x) => (
              <button key={x.nom} type="button" aria-pressed={rayon === x.km} onClick={() => { setRayon(x.km); setGroupe(null) }}
                className="h-11 rounded-full text-sm font-semibold" style={pastille(rayon === x.km)}>{x.nom}</button>
            ))}
          </div>
          {liste === null ? <Loader2 size={22} className="animate-spin mx-auto mt-24" style={{ color: C.textDim }} /> : (<>
            <CarteMonDossier dossier={dossier} onClick={onMonDossier} className="mt-4" />
            <CarteRecruteurs moi={moi} liste={visibles} rayon={rayon} onChoisir={onProfil} onGroupe={setGroupe} />
            {erreur ? <p role="alert" className="mt-8 text-center text-[15px]" style={{ color: C.text }}>{tr("La liste n'a pas pu être chargée. Vérifie ta connexion et reviens sur cet écran.")}</p>
              : visibles.length === 0 ? (
                <p className="mt-8 text-center text-[15px] leading-relaxed" style={{ color: C.textDim }}>
                  {rayon === null || liste.length === 0
                    ? (sport ? tr('Pas encore de recruteur ici en {0}. Continue à publier : ils arrivent au fur et à mesure.', minuscule(sport)) : tr('Pas encore de recruteur ici. Continue à publier : ils arrivent au fur et à mesure.'))
                    : tr('Personne à moins de {0} km. Agrandis le cercle, ou choisis « Partout ».', rayon)}
                </p>
              ) : (<>
                <div className="mt-4 min-h-11 flex items-center justify-between gap-3">
                  <h2 className="text-[15px] font-semibold" style={{ color: C.text, fontStretch: '100%', letterSpacing: 0 }}>
                    {groupe ? tr('{0} recruteurs à {1}', affiches.length, affiches[0]?.city) : rayon === null
                      ? (visibles.length > 1 ? tr('{0} recruteurs', visibles.length) : tr('{0} recruteur', visibles.length))
                      : (visibles.length > 1 ? tr('{0} recruteurs à moins de {1} km', visibles.length, rayon) : tr('{0} recruteur à moins de {1} km', visibles.length, rayon))}
                  </h2>
                  {groupe && <button type="button" onClick={() => setGroupe(null)} className="h-11 px-1 text-[15px] font-semibold flex-shrink-0" style={{ color: C.text }}>{tr('Tout voir')}</button>}
                </div>
                <ul className="mt-1">
                  {affiches.map((r) => <Ligne key={r.id} r={r} onProfil={onProfil} onEnvoyer={setCible} onDossier={onDossier} />)}
                </ul>
              </>)}
            {rayon !== null && sansVille > 0 && (
              <button type="button" onClick={() => setRayon(null)} className="w-full h-12 mt-3 rounded-full text-sm font-semibold" style={{ backgroundColor: C.surface, color: C.text }}>
                {sansVille > 1 ? tr("{0} autres n'indiquent pas leur ville", sansVille) : tr("1 autre n'indique pas sa ville")}
              </button>
            )}
          </>)}
        </>)}
      </div>
    </div>
  )
}
