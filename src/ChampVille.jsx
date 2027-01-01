import { tr, pays } from './langue.js'
import { useEffect, useId, useRef, useState } from 'react'
import { Loader2, LocateFixed, MapPin } from 'lucide-react'
import { C } from './theme'
import { chargerVilles, chercherVilles, enChamps, reconnaitreVille, villeLaPlusProche } from './villes'

const sousTitre = (v) => (v.pays === 'France' ? [v.departement, v.region].filter(Boolean).join(' · ') : v.pays)

// Un seul champ à la place de Pays, Région et Ville. On choisit dans une
// liste : c'est ce qui permet de calculer une distance.
// `valeur` : { city, region, country, lat, lon }.
export function ChampVille({ valeur, onChange, libelle = tr('Ta ville'), fond = C.surface }) {
  const id = useId()
  const bloc = useRef(null)
  const [villes, setVilles] = useState(null)
  const [ouvert, setOuvert] = useState(false)
  const [localise, setLocalise] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => {
    let annule = false
    chargerVilles().then((v) => { if (!annule) setVilles(v) }, () => {})
    return () => { annule = true }
  }, [])

  const choisir = (v) => { onChange(enChamps(v)); setOuvert(false); setMessage('') }
  const suggestions = ouvert && villes ? chercherVilles(villes, valeur.city) : []

  const localiser = async () => {
    setLocalise(true); setMessage('')
    try {
      const { Geolocation } = await import('@capacitor/geolocation')
      const [{ coords }, liste] = await Promise.all([
        Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 }), chargerVilles()])
      const v = villeLaPlusProche(liste, coords.latitude, coords.longitude)
      if (v) choisir(v)
      else setMessage(tr("Aucune ville reconnue près d'ici. Écris la tienne."))
    } catch {
      setMessage(tr("Ta position n'est pas disponible. Écris ta ville."))
    }
    setLocalise(false)
  }

  const quitter = () => setTimeout(() => {
    setOuvert(false)
    if (valeur.lat == null && villes) {
      const v = reconnaitreVille(villes, valeur)
      if (v) onChange(enChamps(v))
    }
  }, 180)

  const choisie = valeur.city && valeur.lat != null
  return (
    <div ref={bloc} style={{ scrollMarginTop: 12 }}>
      <label htmlFor={id} className="block text-[13px] font-semibold mb-2" style={{ color: C.textDim }}>{libelle}</label>
      <div className="relative">
        <MapPin size={17} strokeWidth={2.1} className="absolute start-4 top-1/2 -translate-y-1/2" style={{ color: C.textDim }} />
        <input id={id} type="text" value={valeur.city} maxLength={60} autoComplete="off" placeholder={tr('Écris ta ville')} role="combobox"
          aria-expanded={suggestions.length > 0} aria-controls={`${id}-l`}
          // Le clavier et le bouton du bas cachaient les propositions.
          onFocus={() => { setOuvert(true); setTimeout(() => bloc.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 250) }} onBlur={quitter}
          onChange={(e) => { onChange({ city: e.target.value, region: '', country: '', lat: null, lon: null }); setOuvert(true); setMessage('') }}
          className="w-full h-12 ps-11 pe-4 rounded-xl text-base outline-none" style={{ backgroundColor: fond, color: C.text }} />
      </div>
      {suggestions.length > 0 && (
        <ul id={`${id}-l`} role="listbox" className="mt-1.5 rounded-xl overflow-hidden" style={{ backgroundColor: C.surface2 }}>
          {suggestions.map((v) => (
            <li key={`${v.nom}${v.lat}${v.lon}`} role="option" aria-selected="false">
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => choisir(v)}
                className="w-full min-h-12 px-4 py-2 flex items-center justify-between gap-3 text-start">
                <span className="text-[15px] font-semibold" style={{ color: C.text }}>{v.nom}</span>
                <span className="text-[13px] text-end" style={{ color: C.textDim }}>{sousTitre(v)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-1 flex items-center justify-between gap-3 min-h-11">
        <p role="status" className="text-[13px] leading-snug" style={{ color: C.textDim }}>
          {message || (choisie ? [valeur.region, pays(valeur.country)].filter(Boolean).join(', ')
            : valeur.city.trim().length > 1 && !ouvert ? tr('Choisis dans la liste. Un village absent ? Prends la ville la plus proche.') : '')}
        </p>
        <button type="button" onClick={localiser} disabled={localise}
          className="h-11 flex-shrink-0 flex items-center gap-1.5 text-[13px] font-semibold" style={{ color: C.text }}>
          {localise ? <Loader2 size={15} className="animate-spin" /> : <LocateFixed size={15} strokeWidth={2.2} />}{' '}{tr('Utiliser ma position')}
        </button>
      </div>
    </div>
  )
}
