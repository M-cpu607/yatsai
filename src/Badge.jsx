import { tr } from './langue.js'
import { useEffect, useState } from 'react'
import { BadgeCheck } from 'lucide-react'
import { C } from './theme'
import { supabase } from './supabase'

// Deux badges. Doré : un club professionnel. Bleu : un club amateur ou
// semi-professionnel, une fédération. Les deux disent « pas un faux compte ».
export const COULEUR_BADGE = { pro: C.gold, amateur: C.bleu }

export const nomBadge = (niveau, structure) => (niveau === 'pro' ? tr('Club professionnel')
  : structure === 'federation' ? tr('Fédération') : structure === 'club' ? tr('Club amateur') : tr('Compte vérifié'))

export const Coche = ({ niveau, size = 15, ...reste }) => (
  <BadgeCheck size={size} fill={COULEUR_BADGE[niveau] || C.bleu} stroke={C.bg} strokeWidth={2.4} className="flex-shrink-0" {...reste} />
)

// Le fil, la carte et la recherche disent qu'un compte est vérifié, pas de
// quelle couleur. On le demande une fois par compte, tous ensemble.
const connus = new Map()
let attente = null
function demander(id) {
  if (!connus.has(id)) {
    attente ??= { ids: [], reponse: new Promise(r => setTimeout(r, 20)).then(async () => {
      const { ids } = attente
      attente = null
      const { data, error } = await supabase.from('profiles').select('id, badge').in('id', ids)
      if (error) { console.error('Badges :', error); ids.forEach(i => connus.delete(i)) }
      return new Map((data || []).map(p => [p.id, p.badge]))
    }) }
    attente.ids.push(id)
    connus.set(id, attente.reponse.then(m => m.get(id) || 'amateur'))
  }
  return connus.get(id)
}

export function Badge({ profil, ...reste }) {
  const aDemander = profil?.verified && profil.badge === undefined ? profil.id : null
  const [lu, setLu] = useState({})
  useEffect(() => {
    if (!aDemander) return
    let annule = false
    demander(aDemander).then(niveau => { if (!annule) setLu({ id: aDemander, niveau }) })
    return () => { annule = true }
  }, [aDemander])
  if (!profil?.verified) return null
  const niveau = aDemander ? (lu.id === aDemander ? lu.niveau : null) : (profil.badge || 'amateur')
  // La place est tenue le temps de la réponse : le nom ne bouge pas.
  return <Coche niveau={niveau} role="img" aria-label={nomBadge(niveau, profil.structure)} style={{ visibility: niveau ? 'visible' : 'hidden' }} {...reste} />
}
