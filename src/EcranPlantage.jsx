import { Component } from 'react'
import { tr } from './langue.js'
import { signaler } from './plantages'
import { C } from './theme'

// À la place d'un écran noir : dire ce qui se passe, et de quoi repartir.
export function Secours() {
  return (
    <div role="alert" className="fixed inset-0 flex flex-col justify-center px-8" style={{ backgroundColor: C.bg }}>
      <h1 className="text-3xl font-extrabold leading-tight" style={{ color: C.text }}>{tr('Yatsai a eu un problème.')}</h1>
      <p className="mt-3 text-base leading-relaxed" style={{ color: C.textDim }}>{tr("Nous sommes prévenus. Relance l'application pour continuer.")}</p>
      <button type="button" onClick={() => window.location.reload()} className="mt-8 h-14 rounded-full text-base font-bold"
        style={{ backgroundColor: C.text, color: C.bg }}>{tr('Relancer')}</button>
    </div>
  )
}

export class EcranPlantage extends Component {
  state = { plante: false }
  static getDerivedStateFromError() { return { plante: true } }
  componentDidCatch(e, info) {
    signaler('ecran', e, info?.componentStack?.trim().split('\n').slice(0, 6).join('\n'))
  }
  render() { return this.state.plante ? <Secours /> : this.props.children }
}
