// L'ouverture de l'application, en un seul mouvement : le halo de l'écran de
// lancement se pose sur le « i » du logo, puis s'envole vers le joueur.
//
//   Lancement   : le logo, pendant que la session se charge.
//   Accueil     : (Accueil.jsx) la suite, pour qui n'est pas connecté.
import { useLayoutEffect, useRef } from 'react'
import { C } from './theme'
import { Logo } from './Halo'
import { TAILLE_LOGO, calme } from './reglagesOuverture'

export function Lancement() {
  const cadre = useRef(null)
  useLayoutEffect(() => {
    const mot = cadre.current?.querySelector('[data-mot]'), halo = cadre.current?.querySelector('[data-halo]')
    if (!mot?.animate || !halo || calme()) return
    // Départ : le halo au centre de l'écran, à la taille où l'écran de
    // lancement du téléphone vient de le laisser (26 % du grand côté).
    const r = halo.getBoundingClientRect(), base = halo.style.transform
    const x = innerWidth / 2 - (r.left + r.width / 2), y = innerHeight / 2 - (r.top + r.height / 2)
    const k = 0.26 * Math.max(innerWidth, innerHeight) / (halo.clientWidth || 31)
    halo.animate([
      { transform: `translate(${x}px, ${y}px) ${base} scale(${k})`, easing: 'cubic-bezier(.3,0,.1,1)' },
      { transform: `translate(0, -26px) ${base} scale(1.25)`, offset: 0.62, easing: 'cubic-bezier(.5,0,.8,.4)' },
      { transform: `translate(0, 2px) ${base} scale(1)`, offset: 0.8, easing: 'ease-out' },
      { transform: `translate(0, -3px) ${base} scale(1)`, offset: 0.9, easing: 'ease-in-out' },
      { transform: base },
    ], { duration: 1050, delay: 120, fill: 'backwards' })
    const lettres = [...mot.querySelectorAll('[data-lettre]')]
    lettres.forEach((l, i) => l.animate(
      [{ opacity: 0, transform: 'translateY(.42em)' }, { opacity: 1, transform: 'none' }],
      { duration: 520, delay: 330 + i * 55, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }))
  }, [])
  return (
    <div ref={cadre} className="flex items-center justify-center" style={{ height: '100dvh', backgroundColor: C.bg }}>
      <Logo size={TAILLE_LOGO} vivant />
    </div>
  )
}
