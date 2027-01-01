import { tr } from './langue.js'
import React, { useRef } from 'react'
import { CircleCheck, Upload, FileCheck2 } from 'lucide-react'
import { C } from './theme'
import { NIVEAUX } from './niveaux'

// Les écrans du niveau, partagés par l'inscription, l'éditeur de profil et
// la recherche : la question est la même partout, elle se dessine une fois.

function Carte({ actif, titre, description, preuve, onClick }) {
  return (
    <button type="button" aria-pressed={actif} onClick={onClick}
      className="w-full min-h-[56px] flex items-center gap-3 px-4 py-2.5 rounded-2xl text-start"
      style={{ backgroundColor: actif ? C.text : C.surface, color: actif ? C.bg : C.text }}>
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-bold leading-tight">{titre}</span>
        <span className="block text-[13px] mt-0.5" style={{ color: actif ? 'rgba(7,8,12,0.66)' : C.textDim }}>{description}</span>
      </span>
      {actif ? <CircleCheck size={19} strokeWidth={2.2} className="flex-shrink-0" />
        : preuve && <span className="text-[13px] flex-shrink-0" style={{ color: C.textMute }}>{tr('Preuve demandée')}</span>}
    </button>
  )
}

// Côté athlète. `parCode` : un code de club dit déjà s'il est en centre ou
// pro ; il ne reste que le championnat à indiquer.
export function ChoixNiveau({ level, centreFormation, onLevel, onCentreFormation, parCode = false }) {
  return (
    <div>
      <div className="flex flex-col gap-1.5" role="group" aria-label={tr('Niveau')}>
        {NIVEAUX.filter(n => !parCode || n.id !== 'pro').map(n => (
          <Carte key={n.id} actif={level === n.id} titre={n.label} description={n.desc}
            preuve={n.id === 'pro'} onClick={() => onLevel(n.id)} />
        ))}
      </div>
      {!parCode && (
        <div className="mt-4">
          <Carte actif={centreFormation} titre={tr('Centre de formation')} preuve
            description={tr("J'y suis inscrit cette saison")} onClick={() => onCentreFormation(!centreFormation)} />
        </div>
      )}
    </div>
  )
}

// Le justificatif. `statut` : celui de la preuve déjà envoyée, si elle vaut
// toujours pour ce qui est choisi à l'écran.
export function PreuveNiveau({ fichier, onFichier, onErreur, statut = 'none' }) {
  const champ = useRef(null)
  const etat = { approved: tr('Preuve validée'), pending: tr('Preuve en cours de vérification'),
    rejected: tr('Preuve refusée : joins-en une autre') }[statut]
  return (
    <div>
      <p className="text-[13px] leading-relaxed mb-3" style={{ color: C.textDim }}>
        {tr("Pas de code du club ? Joins un contrat, une licence ou une attestation, en PDF ou en photo (10 Mo maximum). Les recruteurs ne verront cette information qu'une fois la preuve validée. Le document reste privé.")}
      </p>
      {etat && !fichier && (
        <p className="flex items-center gap-2 text-sm font-semibold mb-3" style={{ color: statut === 'rejected' ? C.red : C.text }}>
          <FileCheck2 size={17} /> {etat}
        </p>
      )}
      <input ref={champ} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          if (f.size > 10 * 1024 * 1024) { onErreur(tr('Le fichier dépasse 10 Mo.')); return }
          onErreur('')
          onFichier(f)
        }} />
      {fichier ? (
        <div className="rounded-2xl ps-4 pe-1.5 h-14 flex items-center gap-3" style={{ backgroundColor: C.surface }}>
          <FileCheck2 size={18} className="flex-shrink-0" style={{ color: C.textDim }} />
          <span className="flex-1 min-w-0 text-sm font-semibold truncate" style={{ color: C.text }}>{fichier.name}</span>
          <button type="button" onClick={() => onFichier(null)} className="h-11 px-3 text-sm font-semibold" style={{ color: C.red }}>{tr('Retirer')}</button>
        </div>
      ) : (
        <button type="button" onClick={() => champ.current?.click()}
          className="w-full h-12 rounded-full flex items-center justify-center gap-2 text-sm font-semibold"
          style={{ backgroundColor: C.surface2, color: C.text }}>
          <Upload size={16} /> {etat ? tr('Remplacer la preuve') : tr('Joindre la preuve')}
        </button>
      )}
    </div>
  )
}

// Côté recruteur : un seuil, puis deux situations qui s'y ajoutent.
// « Loisir » n'est pas proposé : à partir de Loisir, c'est tout le monde.
export function ChoixNiveauRecherche({ niveauMin, sansClub, centreFormation, onChange }) {
  const pastille = (cle, actif, texte, champs) => (
    <button key={cle} type="button" aria-pressed={actif} onClick={() => onChange(champs)}
      className="h-11 px-4 rounded-full text-sm font-semibold"
      style={{ backgroundColor: actif ? C.text : 'transparent', color: actif ? C.bg : C.textDim, border: `1px solid ${actif ? C.text : C.border}` }}>
      {texte}
    </button>
  )
  return (
    <div className="flex flex-col gap-6">
      <div role="group" aria-label={tr('Niveau minimum')}>
        <span className="block text-[13px] font-semibold mb-2" style={{ color: C.textDim }}>{tr('Niveau, à partir de')}</span>
        <div className="flex flex-wrap gap-2">
          {pastille('tous', !niveauMin, tr('Tous'), { niveauMin: null })}
          {NIVEAUX.slice(1).map(n => pastille(n.id, niveauMin === n.id, n.label, { niveauMin: n.id }))}
        </div>
      </div>
      <div role="group" aria-label={tr('Situation')}>
        <span className="block text-[13px] font-semibold mb-2" style={{ color: C.textDim }}>{tr('Situation')}</span>
        <div className="flex flex-wrap gap-2">
          {pastille('sans-club', sansClub, tr('Sans club'), { sansClub: !sansClub })}
          {pastille('centre', centreFormation, tr('En centre de formation'), { centreFormation: !centreFormation })}
        </div>
        <p className="text-[13px] mt-3 leading-relaxed" style={{ color: C.textDim }}>
          {tr('Le niveau est déclaré par le joueur. « Pro » et « En centre de formation » sont confirmés par le club ou sur justificatif.')}
        </p>
      </div>
    </div>
  )
}
