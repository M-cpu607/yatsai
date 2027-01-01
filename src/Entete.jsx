import { tr } from './langue.js'
import { ArrowLeft, BadgeCheck } from 'lucide-react'
import { C } from './theme'

const haut = { paddingTop: 'max(16px, calc(env(safe-area-inset-top, 0px) + 8px))' }

export function Entete({ titre, onRetour }) {
  return (
    <div className="px-5 pb-3 flex items-center gap-3" style={haut}>
      <button type="button" onClick={onRetour} aria-label={tr('Retour')} className="w-11 h-11 -ms-1 rounded-full flex items-center justify-center flex-shrink-0"
        style={{ backgroundColor: C.surface, color: C.text }}><ArrowLeft size={18} strokeWidth={2.2} /></button>
      <h1 className="text-xl font-extrabold leading-tight" style={{ color: C.text }}>{titre}</h1>
    </div>
  )
}

export function Nom({ profil, taille = 'text-base' }) {
  return (
    <span className="flex items-center gap-1.5 min-w-0">
      <span className={`${taille} font-semibold truncate`} style={{ color: C.text }}>{profil?.full_name || tr('Utilisateur')}</span>
      {profil?.verified && <BadgeCheck aria-label={tr('Vérifié')} size={15} fill={C.gold} stroke={C.bg} strokeWidth={2.5} className="flex-shrink-0" />}
    </span>
  )
}
