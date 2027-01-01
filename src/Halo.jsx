// Le halo : l'anneau de lumière qui désigne le joueur. C'est à la fois le
// marqueur posé sur les vidéos, le point du « i » du logo, et le repère de
// l'onglet actif. Un seul dessin, partout.
import { tr } from './langue.js'
import { useId } from 'react'
import { C } from './theme'

// L'anneau est vu légèrement de dessus : plus épais devant que derrière,
// d'où la découpe intérieure décalée vers le haut.
const CONTOUR = 'M50 2.5a46 15.5 0 1 0 0 31a46 15.5 0 1 0 0-31Z M50 5.2a40.5 10.8 0 1 1 0 21.6a40.5 10.8 0 1 1 0-21.6Z'

export function Halo({ size = 48, vivant = false, className = '', style, ...reste }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg width={size} height={size * 0.36} viewBox="0 0 100 36" aria-hidden="true"
      className={className} style={{ display: 'block', overflow: 'visible', ...style }} {...reste}>
      <defs>
        <linearGradient id={`h${id}`} x1="0" y1="0" x2="1" y2="0.35">
          <stop offset="0" stopColor={C.goldDeep} />
          <stop offset="0.38" stopColor="#FFF6DC" />
          <stop offset="0.62" stopColor="#FFFFFF" />
          <stop offset="1" stopColor={C.glace} />
          {vivant && (
            <animateTransform attributeName="gradientTransform" type="rotate"
              from="0 0.5 0.5" to="360 0.5 0.5" dur="5s" repeatCount="indefinite" />
          )}
        </linearGradient>
      </defs>
      <path d={CONTOUR} fillRule="evenodd" fill={C.gold} opacity="0.75"
        style={{ filter: `blur(${size > 60 ? 7 : 5}px)` }} />
      <path d={CONTOUR} fillRule="evenodd" fill={`url(#h${id})`} />
    </svg>
  )
}

// Yatsai, avec le halo à la place du point du « i ».
export function Logo({ size = 26, vivant = false, className = '' }) {
  return (
    <span role="img" aria-label={tr('Yatsai')} dir="ltr" data-mot className={`etendu inline-flex select-none ${className}`}
      style={{ fontSize: size, fontWeight: 800, lineHeight: 1, letterSpacing: '-0.035em', color: C.text }}>
      {/* Une lettre par élément : l'ouverture les fait monter une à une. */}
      {[.../* fr */ 'Yatsa'].map((l, i) => <span key={i} aria-hidden="true" data-lettre className="inline-block">{l}</span>)}
      <span aria-hidden="true" className="relative" style={{ marginLeft: '0.02em' }}>
        <span data-lettre className="inline-block">{'\u0131'}</span>
        <Halo size={size * 0.6} vivant={vivant} data-halo=""
          style={{ position: 'absolute', left: '50%', top: '-0.02em', transform: 'translateX(-50%) rotate(-8deg)' }} />
      </span>
    </span>
  )
}
