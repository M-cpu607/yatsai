import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { C } from './theme'
import { tr, LOCALE } from './langue.js'

// Les plantages que les téléphones ont signalés (plantages.js), pour
// l'administrateur. Le même problème ne compte qu'une ligne.
const GENRES = { ecran: tr('Écran planté'), fermeture: tr('Fermeture brutale'), publication: tr('Publication ratée'), erreur: tr('Erreur') }
const date = (d) => new Date(d).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long' })

function Ligne({ p, onFait }) {
  const [copie, setCopie] = useState(false)
  const [erreur, setErreur] = useState(false)
  const copier = async () => {
    const texte = [`${p.genre} · ${p.ecran} · ${p.fois} fois`, `${p.appareil} · version ${p.version}`, p.message, p.pile].filter(Boolean).join('\n')
    try { await navigator.clipboard.writeText(texte); setCopie(true) } catch { setErreur(true) }
  }
  const regler = async () => {
    const { error } = await supabase.from('plantages').update({ regle_le: new Date().toISOString() }).eq('id', p.id)
    if (error) setErreur(true); else onFait()
  }
  return (
    <li className="rounded-2xl p-5" style={{ backgroundColor: C.surface }}>
      <h3 className="text-lg font-bold" style={{ color: C.text }}>{GENRES[p.genre] ?? p.genre}{p.fois > 1 && <span className="ms-2" style={{ color: C.gold }}>{tr('{0} fois', p.fois)}</span>}</h3>
      <p className="mt-1 text-sm" style={{ color: C.textDim }}>{[p.ecran, p.appareil, date(p.derniere_le)].filter(Boolean).join(' · ')}</p>
      {p.genre !== 'fermeture' && <p dir="ltr" className="mt-3 text-sm leading-relaxed break-words line-clamp-3" style={{ color: C.text }}>{p.message}</p>}
      {erreur && <p role="alert" className="text-sm font-semibold mt-3" style={{ color: C.red }}>{tr("Ça n'a pas marché. Réessaie.")}</p>}
      <div className="flex gap-2 mt-4">
        <button type="button" onClick={regler} className="flex-1 h-12 rounded-full text-sm font-bold" style={{ backgroundColor: C.surface2, color: C.text }}>{tr("C'est réglé")}</button>
        <button type="button" onClick={copier} className="flex-1 h-12 rounded-full text-sm font-bold" style={{ backgroundColor: C.text, color: C.bg }}>{copie ? tr('Copié') : tr('Copier le rapport')}</button>
      </div>
    </li>
  )
}

export function ListePlantages() {
  const [liste, setListe] = useState([])
  useEffect(() => {
    let annule = false
    supabase.from('plantages').select('*').is('regle_le', null).order('derniere_le', { ascending: false }).limit(30)
      .then(({ data, error }) => { if (error) console.error('Plantages :', error); else if (!annule) setListe(data) })
    return () => { annule = true }
  }, [])
  if (!liste.length) return null
  return (
    <section className="mt-10">
      <h2 className="text-xl font-bold mb-3" style={{ color: C.text }}>{tr('Plantages')}<span className="ms-2" style={{ color: C.gold }}>{liste.length}</span></h2>
      <p className="text-sm mb-4 leading-relaxed" style={{ color: C.textDim }}>{tr("Copie le rapport et envoie-le à la personne qui corrige l'application.")}</p>
      <ul className="flex flex-col gap-3">{liste.map((p) => <Ligne key={p.id} p={p} onFait={() => setListe((l) => l.filter((x) => x.id !== p.id))} />)}</ul>
    </section>
  )
}
