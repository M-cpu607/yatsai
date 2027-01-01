import { tr } from './langue.js'
import { useEffect, useId, useRef, useState } from 'react'
import { Building2 } from 'lucide-react'
import { C } from './theme'
import { chargerOrganisations, chercherOrganisations, nomPays } from './organisations'

// Le nom d'un club ou d'une fédération, avec des propositions du monde
// entier. On peut toujours écrire un nom absent de la liste. Une agence
// écrit le sien : il n'existe pas de liste ouverte des agences.
export function ChampOrganisation({ valeur, onChange, sport, structure = 'club', pays = '', placeholder, libelle = tr('Nom du club'), requis }) {
  const id = useId()
  const bloc = useRef(null)
  const fermeture = useRef(0)
  const [liste, setListe] = useState([])
  const [ouvert, setOuvert] = useState(false)
  const ouvrir = () => { clearTimeout(fermeture.current); setOuvert(true) }
  const propose = structure !== 'agence'
  useEffect(() => {
    if (!propose) return
    let annule = false
    chargerOrganisations(sport).then((l) => { if (!annule) setListe(l) }, () => {})
    return () => { annule = true }
  }, [sport, propose])
  const suggestions = ouvert && propose ? chercherOrganisations(liste, valeur, { structure, pays }) : []
  const inconnu = ouvert && propose && liste.length > 0 && valeur.trim().length > 2 && !suggestions.length
  return (
    <div ref={bloc} style={{ scrollMarginTop: 48 }}>
      <div className="relative">
        <Building2 size={17} strokeWidth={2.1} className="absolute start-4 top-1/2 -translate-y-1/2" style={{ color: C.textDim }} />
        <input type="text" value={valeur} required={requis} maxLength={80} autoComplete="off" placeholder={placeholder} aria-label={libelle}
          role={propose ? 'combobox' : undefined} aria-expanded={propose ? suggestions.length > 0 : undefined} aria-controls={propose ? id : undefined}
          onFocus={() => { ouvrir(); if (propose) setTimeout(() => bloc.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 250) }}
          onBlur={() => { fermeture.current = setTimeout(() => setOuvert(false), 180) }}
          onChange={(e) => { onChange(e.target.value); ouvrir() }}
          className="w-full h-12 ps-11 pe-4 rounded-xl text-base outline-none" style={{ backgroundColor: C.surface, color: C.text }} />
      </div>
      {suggestions.length > 0 && (
        <ul id={id} role="listbox" className="mt-1.5 rounded-xl overflow-hidden" style={{ backgroundColor: C.surface2 }}>
          {suggestions.map((o) => (
            <li key={`${o.nom}${o.pays}`} role="option" aria-selected="false">
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { onChange(o.nom.slice(0, 80)); setOuvert(false) }}
                className="w-full min-h-12 px-4 py-2 flex items-center justify-between gap-3 text-start">
                <span className="text-[15px] font-semibold" style={{ color: C.text }}>{o.nom}</span>
                <span className="text-[13px] text-end flex-shrink-0" style={{ color: C.textDim, maxWidth: '40%' }}>{nomPays(o.pays)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {inconnu && (
        <p role="status" className="text-[13px] mt-2" style={{ color: C.textDim }}>{tr("Pas dans la liste ? Écris son nom, c'est suffisant.")}</p>
      )}
    </div>
  )
}
