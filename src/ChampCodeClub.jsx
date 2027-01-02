import { tr } from './langue.js'
import React, { useEffect, useRef, useState } from 'react'
import { BadgeCheck, Loader2 } from 'lucide-react'
import { C } from './theme'
import { LONGUEUR_CODE, STATUTS_CLUB, afficherCode, dateLongue, lireCode, nettoyerCode } from './codeClub'

// Le club confirmé par un code.
export function CarteClub({ club, statut, expireLe, action, onAction }) {
  return (
    <div className="rounded-2xl ps-4 pe-1.5 py-3 flex items-center gap-3" style={{ backgroundColor: C.surface }}>
      <BadgeCheck size={22} fill={C.text} stroke={C.bg} strokeWidth={2.4} className="flex-shrink-0" />
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-bold leading-tight break-words" style={{ color: C.text }}>{club}</span>
        <span className="block text-[13px] mt-0.5" style={{ color: C.textDim }}>
          {tr("{0}, jusqu'au {1}", STATUTS_CLUB[statut], dateLongue(expireLe))}
        </span>
      </span>
      <button type="button" onClick={onAction} className="h-11 px-3 text-sm font-semibold flex-shrink-0" style={{ color: C.red }}>{action}</button>
    </div>
  )
}

// Le champ se vérifie tout seul dès que le code est complet : le joueur voit
// le nom de son club avant de valider quoi que ce soit.
// `trouve` : { code, club, statut, expire_le } ou null.
export function ChampCodeClub({ trouve, onTrouve }) {
  const [saisie, setSaisie] = useState('')
  const [etat, setEtat] = useState(null) // null | 'cherche' | 'inconnu' | 'panne'
  const dernier = useRef('')
  useEffect(() => () => { dernier.current = null }, [])

  const verifier = async (code) => {
    dernier.current = code
    if (code.length < LONGUEUR_CODE) { setEtat(null); return }
    setEtat('cherche')
    let r = null, panne = false
    try { r = await lireCode(code) } catch { panne = true }
    if (dernier.current !== code) return // le joueur a continué à taper
    setEtat(panne ? 'panne' : r ? null : 'inconnu')
    if (r) { setSaisie(''); onTrouve({ ...r, code }) }
  }

  if (trouve) return <CarteClub club={trouve.club} statut={trouve.statut} expireLe={trouve.expire_le} action={tr('Retirer')} onAction={() => onTrouve(null)} />

  return (
    <div>
      <div className="relative">
        <input type="text" value={afficherCode(saisie)} aria-label={tr('Code du club')} placeholder={tr('8 lettres et chiffres')}
          autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false}
          onChange={(e) => { const c = nettoyerCode(e.target.value); setSaisie(c); verifier(c) }}
          className={`w-full h-14 px-4 rounded-2xl outline-none ${saisie ? 'text-lg font-bold' : 'text-base'}`}
          style={{ backgroundColor: C.surface, color: C.text, letterSpacing: saisie ? '0.12em' : 'normal' }} />
        {etat === 'cherche' && <Loader2 size={18} className="animate-spin absolute end-4 top-[19px]" style={{ color: C.textDim }} />}
      </div>
      <p role="status" className="text-[13px] mt-2 leading-relaxed" style={{ color: etat === 'inconnu' || etat === 'panne' ? C.red : C.textDim }}>
        {etat === 'inconnu' ? tr("Ce code n'est pas valable. Demande le code actuel à ton club.")
          : etat === 'panne' ? <>{tr("Le code n'a pas pu être vérifié. {0}", <button type="button" onClick={() => verifier(saisie)} className="font-bold underline">{tr('Réessayer')}</button>)}</>
          : tr('Ton club le donne aux joueurs de son centre de formation et à ses pros.')}
      </p>
    </div>
  )
}
