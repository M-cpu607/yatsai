import { tr } from './langue.js'
import { useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { C } from './theme'
import { STRUCTURES, structure } from './structures'

// « Pour qui recrutes-tu ? » — à l'inscription et dans « Modifier ».
// `actuelle` est la réponse déjà enregistrée : une agence ne la change plus.
export function ChoixStructure({ valeur, onChange, actuelle }) {
  const [replie, setReplie] = useState(!!actuelle)
  if (actuelle === 'agence') return (
    <p className="text-[15px] leading-relaxed" style={{ color: C.text }}>
      {structure('agence').nom}
      <span className="block text-[13px]" style={{ color: C.textDim }}>{tr('Ce choix ne se modifie plus.')}</span>
    </p>
  )
  if (replie) return (
    <div className="px-4 py-3 rounded-xl flex items-center justify-between gap-3" style={{ backgroundColor: C.surface }}>
      <span className="text-base" style={{ color: C.text }}>{structure(actuelle).nom}</span>
      <button type="button" onClick={() => setReplie(false)} className="py-2 text-sm font-semibold" style={{ color: C.textDim }}>{tr('Changer')}</button>
    </div>
  )
  return (
    <div>
      <div role="radiogroup" aria-label={tr('Pour qui recrutes-tu ?')} className="flex flex-col gap-2">
        {STRUCTURES.map(s => {
          const choisi = valeur === s.id
          return (
            <button key={s.id} type="button" role="radio" aria-checked={choisi} onClick={() => onChange(s.id)}
              className="w-full px-4 py-3 rounded-xl text-start flex items-center gap-3"
              style={{ backgroundColor: choisi ? C.surface2 : C.surface }}>
              <span className="flex-1 min-w-0">
                <span className="block text-[15px] font-semibold" style={{ color: C.text }}>{s.nom}</span>
                <span className="block text-[13px]" style={{ color: C.textDim }}>{s.detail}</span>
              </span>
              {choisi && <CheckCircle2 size={20} strokeWidth={2.3} className="flex-shrink-0" style={{ color: C.text }} />}
            </button>
          )
        })}
      </div>
      {valeur === 'agence' && (
        <p role="status" className="text-[13px] mt-2 leading-relaxed" style={{ color: C.textDim }}>
          {tr("Pour protéger les mineurs, une agence ne peut pas échanger avec les joueurs de moins de 18 ans. Elle n'a pas non plus de badge vérifié. Ce choix ne se modifie plus ensuite.")}
        </p>
      )}
    </div>
  )
}
