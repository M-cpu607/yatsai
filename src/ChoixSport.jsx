import { FAMILLES } from './sports'

// Le contenu d'une liste « Sport », rangé par famille : soixante lignes à la
// suite ne se parcourent pas.
export function OptionsSport() {
  return FAMILLES.map(f => (
    <optgroup key={f.nom} label={f.nom}>
      {f.sports.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
    </optgroup>
  ))
}
