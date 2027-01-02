import { tr, trServeur, LOCALE } from './langue.js'
import React, { useCallback, useEffect, useState } from 'react'
import { FileText, Loader2 } from 'lucide-react'
import { supabase } from './supabase'
import { C } from './theme'
import { Coche } from './Badge'
import { libelleNiveau } from './niveaux'
import { structure } from './structures'

// Ce qui attend l'administrateur : les recruteurs qui demandent le badge, et
// les justificatifs des joueurs « Pro » ou en centre de formation. Tout passe
// par des fonctions que la base refuse aux autres comptes.

const DUREE_LIEN = 3600 // secondes : le lien vers un document privé expire
const date = (d) => new Date(d).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' })
const estImage = (chemin) => /\.(jpe?g|png|webp)$/i.test(chemin || '')

export async function chargerFile() {
  const { data, error } = await supabase.rpc('file_de_verification')
  if (error) throw error
  return data
}
export async function nombreVideosEnAttente() {
  const { count } = await supabase.from('videos').select('id', { count: 'exact', head: true }).eq('needs_review', true).is('masquee_le', null)
  return count || 0
}
export const nombreEnAttente = (file) =>
  file.demandes.filter(d => d.status === 'pending').length + file.preuves.length

function Bouton({ plein, occupe, onClick, children }) {
  return (
    <button type="button" onClick={onClick} disabled={occupe}
      className="flex-1 h-12 rounded-full text-sm font-bold flex items-center justify-center gap-2"
      style={{ backgroundColor: plein ? C.text : C.surface2, color: plein ? C.bg : C.text, opacity: occupe ? 0.5 : 1 }}>
      {children}
    </button>
  )
}

// Une décision à prendre, puis son résultat — réversible tant que l'écran
// est ouvert, pour rattraper un doigt qui glisse. `choix` : les façons de dire
// oui, chacune avec sa valeur. `option` : un réglage qui part avec la décision,
// donc inutile une fois qu'elle est prise.
function Dossier({ nom, sous, onNom, children, option, choix, refuser, texteAccepte, texteRefuse, bloque, decider }) {
  const [etat, setEtat] = useState(null) // null | false (refusé) | la valeur acceptée
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState('')
  const envoyer = async (valeur) => {
    setOccupe(true); setErreur('')
    const { error } = await decider(valeur)
    setOccupe(false)
    if (error) setErreur(trServeur(error.message) || tr("La décision n'a pas été enregistrée. Réessaie."))
    else setEtat(valeur)
  }
  return (
    <li className="rounded-2xl p-5" style={{ backgroundColor: C.surface }}>
      <button type="button" onClick={onNom} className="text-start block w-full">
        <span className="etendu text-lg font-bold flex items-center gap-1.5" style={{ color: C.text }}>
          {nom}
          {typeof etat === 'string' && <Coche niveau={etat} size={18} />}
        </span>
        <span className="block text-sm mt-0.5" style={{ color: C.textDim }}>{sous}</span>
      </button>
      {children}
      {etat === null && option}
      {erreur && <p role="alert" className="text-sm font-semibold mt-3" style={{ color: C.red }}>{erreur}</p>}
      {etat === null ? (
        <div className="flex gap-2 mt-4">
          <Bouton occupe={occupe} onClick={() => envoyer(false)}>{refuser}</Bouton>
          {choix.map(({ valeur, texte }) => (
            <Bouton key={texte} plein={valeur === true} occupe={occupe || bloque} onClick={() => envoyer(valeur)}>
              {typeof valeur === 'string' && <Coche niveau={valeur} size={17} />}{texte}
            </Bouton>
          ))}
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 mt-4" role="status">
          <span className="text-sm font-semibold" style={{ color: C.text }}>{etat ? texteAccepte : texteRefuse}</span>
          {!(bloque && !etat) && (
            <button type="button" disabled={occupe} onClick={() => (choix.length > 1 ? setEtat(null) : envoyer(!etat))} className="h-11 px-3 text-sm font-semibold"
              style={{ color: C.textDim, opacity: occupe ? 0.5 : 1 }}>{tr("Changer d'avis")}</button>
          )}
        </div>
      )}
    </li>
  )
}

function Fait({ nom, children }) {
  return (
    <div className="flex gap-3 text-sm">
      <dt className="w-24 flex-shrink-0" style={{ color: C.textDim }}>{nom}</dt>
      <dd className="min-w-0 break-words" style={{ color: C.text }}>{children}</dd>
    </div>
  )
}

function Titre({ children, n }) {
  return (
    <h2 className="text-xl font-bold mb-3" style={{ color: C.text }}>
      {children}{n > 0 && <span className="ms-2" style={{ color: C.gold }}>{n}</span>}
    </h2>
  )
}

// Son adresse de club est prouvée, et la liste ne la connaît pas encore.
const estUnClub = (d) => ['club', 'federation'].includes(d.profil.structure)
const peutAjouter = (d) => !!d.email_club && !d.club_connu && estUnClub(d) && !!d.profil.organization?.trim()

// Un badge déjà donné : on en change la couleur, on le retire, on le rend.
function BadgeDonne({ demande, onNom }) {
  const [badge, setBadge] = useState(demande.profil.badge || 'amateur') // 'pro' | 'amateur' | null (retiré)
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState(false)
  const changer = async (valeur) => {
    if (valeur === badge) return
    setOccupe(true); setErreur(false)
    const { error } = await supabase.rpc('decider_badge', { p_demande: demande.id, p_badge: valeur, p_ajouter_club: !!demande.club_ajoute })
    setOccupe(false)
    if (error) { console.error('Badge :', error); setErreur(true) } else setBadge(valeur)
  }
  return (
    <li className="py-3">
      <button type="button" onClick={onNom} className="block w-full text-start">
        <span className="flex items-center gap-1.5 text-[15px] font-semibold" style={{ color: C.text }}>
          <span className="truncate">{demande.profil.full_name}</span>
          {badge && <Coche niveau={badge} />}
        </span>
        <span className="block text-[13px] truncate" style={{ color: C.textDim }}>{demande.profil.organization}</span>
      </button>
      <div role="radiogroup" aria-label={tr('Badge de {0}', demande.profil.full_name)} className="flex gap-2 mt-2">
        {[['amateur', tr('Amateur')], ['pro', tr('Pro')], [null, tr('Sans badge')]].map(([valeur, texte]) => (
          <button key={texte} type="button" role="radio" aria-checked={badge === valeur} disabled={occupe} onClick={() => changer(valeur)}
            className="flex-1 h-11 rounded-full text-sm font-semibold flex items-center justify-center gap-1.5"
            style={{ backgroundColor: badge === valeur ? C.text : C.surface, color: badge === valeur ? C.bg : C.text, opacity: occupe ? 0.5 : 1 }}>{texte}</button>
        ))}
      </div>
      {erreur && <p role="alert" className="text-sm font-semibold mt-2" style={{ color: C.red }}>{tr('Pas enregistré, réessaie.')}</p>}
    </li>
  )
}

export function FileDeVerification({ onSelectProfile, sports }) {
  const [file, setFile] = useState(null)
  const [liens, setLiens] = useState({}) // chemin du document → lien temporaire
  const [erreur, setErreur] = useState(false)
  const [sansClub, setSansClub] = useState({}) // id de demande → true : ne pas ajouter son club à la liste

  const charger = useCallback(async () => {
    setErreur(false)
    try {
      const f = await chargerFile()
      setFile(f)
      const chemins = f.preuves.map(p => p.preuve).filter(Boolean)
      if (!chemins.length) return
      const { data } = await supabase.storage.from('level-proofs').createSignedUrls(chemins, DUREE_LIEN)
      setLiens(Object.fromEntries((data || []).filter(l => l.signedUrl).map(l => [l.path, l.signedUrl])))
    } catch (e) {
      console.error('File de vérification :', e)
      setErreur(true)
    }
  }, [])
  // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial
  useEffect(() => { charger() }, [charger])

  if (erreur) return (
    <div className="mb-10">
      <p className="text-sm mb-3" style={{ color: C.textDim }}>{tr("Les demandes n'ont pas pu être chargées.")}</p>
      <button type="button" onClick={charger} className="h-11 px-5 rounded-full text-sm font-bold" style={{ backgroundColor: C.surface2, color: C.text }}>{tr('Réessayer')}</button>
    </div>
  )
  if (!file) return <div className="flex justify-center py-12"><Loader2 size={22} className="animate-spin" style={{ color: C.textDim }} /></div>

  const sport = (id) => sports.find(s => s.id === id)?.label
  const enAttente = file.demandes.filter(d => d.status === 'pending')
  const verifies = file.demandes.filter(d => d.status === 'approved' && d.profil.verified)

  return (
    <>
      <section className="mb-10">
        <Titre n={enAttente.length}>{tr('Comptes à vérifier')}</Titre>
        {enAttente.length === 0 ? <p className="text-sm" style={{ color: C.textDim }}>{tr('Aucune demande.')}</p> : (
          <>
            <p className="text-sm mb-4 leading-relaxed" style={{ color: C.textDim }}>
              {tr("Avant de donner un badge : appelle l'organisation au numéro de son site officiel, et demande si la personne y travaille. « Pro » est réservé aux clubs professionnels, « Amateur » vaut pour tous les autres, semi-professionnels compris.")}
            </p>
            <ul className="flex flex-col gap-3">
              {enAttente.map(d => (
                <Dossier key={d.id} nom={d.profil.full_name} sous={d.profil.organization || tr('Aucune organisation indiquée')}
                  onNom={() => onSelectProfile?.(d.profil)}
                  refuser={tr('Refuser')} choix={[{ valeur: 'amateur', texte: tr('Amateur') }, { valeur: 'pro', texte: tr('Pro') }]} bloque={!estUnClub(d)} texteAccepte={tr('Badge donné')} texteRefuse={tr('Demande refusée')}
                  decider={(badge) => supabase.rpc('decider_badge', { p_demande: d.id, p_badge: badge || null, p_ajouter_club: peutAjouter(d) && !sansClub[d.id] })}
                  option={peutAjouter(d) && (
                    <label className="mt-4 flex items-start gap-3 cursor-pointer">
                      <input type="checkbox" checked={!sansClub[d.id]} onChange={(e) => setSansClub(s => ({ ...s, [d.id]: !e.target.checked }))}
                        className="mt-0.5 w-5 h-5 flex-shrink-0" style={{ accentColor: C.text }} />
                      <span className="text-sm leading-snug" style={{ color: C.text }}>
                        {tr('Ajouter {0} à la liste des clubs', <strong dir="ltr" className="break-all">@{d.email_club.split('@')[1]}</strong>)}
                        <span className="block mt-1" style={{ color: C.textDim }}>
                          {tr("Ses collègues auront le badge tout de suite. Décoche si cette adresse est aussi celle d'une mairie, d'une école ou d'une entreprise.")}
                        </span>
                      </span>
                    </label>
                  )}>
                  {d.motivation && <p dir="auto" className="text-[15px] leading-relaxed mt-4 whitespace-pre-wrap break-words" style={{ color: C.text }}>{d.motivation}</p>}
                  <dl className="mt-4 flex flex-col gap-1.5">
                    <Fait nom={tr('Recrute pour')}>{structure(d.profil.structure)?.nom || tr('Pas encore indiqué. À choisir dans « Modifier le profil » avant de pouvoir être vérifié.')}</Fait>
                    {d.email_club && (
                      <Fait nom={tr('E-mail du club')}>
                        <strong dir="ltr">{d.email_club}</strong>
                        <span className="block" style={{ color: C.textDim }}>
                          {d.domaine_recent ? tr("Adresse confirmée par code, mais ce nom de domaine existe depuis moins d'un an. Appelle le club avant de vérifier.") : d.club_connu ? tr('Adresse confirmée par code. Cette fin est celle de : {0}.', d.club_connu) : tr("Adresse confirmée par code. Vérifie que la fin est celle du site officiel du club.")}
                        </span>
                      </Fait>
                    )}
                    {d.email && <Fait nom={tr('E-mail')}><span dir="ltr">{d.email}</span></Fait>}
                    {(d.profil.city || d.profil.sport) && <Fait nom={tr('Où')}>{[sport(d.profil.sport), d.profil.city].filter(Boolean).join(' · ')}</Fait>}
                    <Fait nom={tr('Inscription')}>{date(d.inscrit_le)}</Fait>
                    <Fait nom={tr('Demande')}>{date(d.created_at)}</Fait>
                  </dl>
                </Dossier>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="mb-10">
        <Titre n={file.preuves.length}>{tr('Preuves de niveau')}</Titre>
        {file.preuves.length === 0 ? <p className="text-sm" style={{ color: C.textDim }}>{tr('Aucun document à contrôler.')}</p> : (
          <ul className="flex flex-col gap-3">
            {file.preuves.map(p => {
              const lien = liens[p.preuve]
              const affirme = [p.level === 'pro' && tr('Pro'), p.centre_formation && tr('Centre de formation')].filter(Boolean).join(` ${tr('et')} `)
              return (
                <Dossier key={p.profil.id} nom={p.profil.full_name}
                  sous={[sport(p.profil.sport), p.profil.club || tr('Sans club'), p.profil.city].filter(Boolean).join(' · ')}
                  onNom={() => onSelectProfile?.(p.profil)}
                  refuser={tr('Refuser')} choix={[{ valeur: true, texte: tr('Valider') }]} bloque={!p.preuve}
                  texteAccepte={tr('Preuve validée')} texteRefuse={tr('Preuve refusée')}
                  decider={(oui) => supabase.rpc('decider_preuve', { p_joueur: p.profil.id, p_preuve: p.preuve, p_accepter: oui })}>
                  <dl className="mt-4 flex flex-col gap-1.5">
                    <Fait nom={tr('À prouver')}>{affirme}</Fait>
                    {p.level && p.level !== 'pro' && <Fait nom={tr('Championnat')}>{libelleNiveau(p.level)}</Fait>}
                  </dl>
                  {lien && estImage(p.preuve) && (
                    <img src={lien} alt={tr('Document envoyé par le joueur')} className="mt-4 w-full rounded-xl object-contain" style={{ maxHeight: 320, backgroundColor: C.bg }} />
                  )}
                  {lien ? (
                    <a href={lien} target="_blank" rel="noopener noreferrer"
                      className="mt-3 h-12 rounded-full flex items-center justify-center gap-2 text-sm font-semibold"
                      style={{ border: `1px solid ${C.ring}`, color: C.text }}>
                      <FileText size={16} />{' '}{tr('Ouvrir le document')}
                    </a>
                  ) : (
                    <p className="text-sm mt-4" style={{ color: C.textDim }}>
                      {p.preuve ? tr("Le document ne s'ouvre pas.") : tr("Le document n'est pas arrivé. Refuse, pour que le joueur en envoie un autre.")}
                    </p>
                  )}
                </Dossier>
              )
            })}
          </ul>
        )}
      </section>

      {verifies.length > 0 && (
        <section className="mb-10">
          <Titre>{tr('Comptes vérifiés')}</Titre>
          <ul>
            {verifies.map(d => <BadgeDonne key={d.id} demande={d} onNom={() => onSelectProfile?.(d.profil)} />)}
          </ul>
        </section>
      )}
    </>
  )
}
