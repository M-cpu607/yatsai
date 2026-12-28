// Premier écran, avant connexion. Il montre l'idée au lieu de l'expliquer :
// une action, plusieurs joueurs, et le halo qui dit lequel regarder.
import { useEffect, useRef, useState } from 'react'
import { C } from './theme'
import { Halo, Logo } from './Halo'
import points from './intro-points.json'

const ETAPES = [
  { titre: 'Filme', texte: '30 secondes de jeu, pas plus.' },
  { titre: 'Touche-toi', texte: 'Le halo te suit tout seul.' },
  { titre: 'Sois repéré', texte: 'Les recruteurs savent qui regarder.' },
]

// Position de la tête du joueur à l'instant t (points réguliers, en boucle).
function positionA(t) {
  const n = points.length, pas = points[1].t - points[0].t
  const f = (t / pas) % n, i = Math.floor(f), k = f - i
  const a = points[i], b = points[(i + 1) % n]
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }
}

export default function Accueil({ onStart }) {
  const video = useRef(null)
  const halo = useRef(null)
  const [pret, setPret] = useState(false)

  useEffect(() => {
    let raf
    const suivre = () => {
      const v = video.current, h = halo.current
      if (v?.videoWidth && h) {
        // La vidéo remplit l'écran (« cover ») : mêmes calculs pour le halo.
        const e = Math.max(v.clientWidth / v.videoWidth, v.clientHeight / v.videoHeight)
        const L = v.videoWidth * e, H = v.videoHeight * e
        const p = positionA(v.currentTime)
        h.style.transform = `translate(${(v.clientWidth - L) / 2 + p.x * L}px, ${(v.clientHeight - H) / 2 + p.y * H}px) translate(-50%, -190%) rotate(-6deg)`
      }
      raf = requestAnimationFrame(suivre)
    }
    raf = requestAnimationFrame(suivre)
    video.current?.play?.().catch(() => {})
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <main className="relative overflow-hidden flex flex-col" style={{ minHeight: '100dvh', backgroundColor: C.bg }}>
      <div className="absolute inset-x-0 top-0" style={{ height: '72dvh' }} aria-hidden="true">
        <video ref={video} src={`${import.meta.env.BASE_URL}intro.mp4`} poster={`${import.meta.env.BASE_URL}intro.jpg`}
          autoPlay loop muted playsInline preload="auto" onLoadedData={() => setPret(true)}
          className="absolute inset-0 w-full h-full object-cover" />
        <div ref={halo} className="absolute left-0 top-0" style={{ opacity: pret ? 1 : 0, transition: 'opacity .8s ease .5s' }}>
          <Halo size={58} vivant />
        </div>
        <div className="absolute inset-0"
          style={{ background: `linear-gradient(180deg, rgba(7,8,12,0.55) 0%, rgba(7,8,12,0) 24%, rgba(7,8,12,0) 52%, ${C.bg} 100%)` }} />
      </div>

      <div className="relative flex items-center justify-between px-5"
        style={{ paddingTop: 'max(28px, calc(env(safe-area-inset-top, 0px) + 12px))' }}>
        <Logo size={27} vivant />
        <button onClick={() => onStart('login')} className="h-11 px-4 rounded-full text-sm font-semibold"
          style={{ color: C.text, backgroundColor: 'rgba(7,8,12,0.45)', backdropFilter: 'blur(14px)' }}>
          Se connecter
        </button>
      </div>

      <div className="relative mt-auto px-5 pt-[50dvh] w-full max-w-lg mx-auto"
        style={{ paddingBottom: 'max(24px, calc(env(safe-area-inset-bottom, 0px) + 12px))' }}>
        <h1 className="font-extrabold" style={{ fontSize: 'clamp(34px, 10.4vw, 52px)', lineHeight: 1, color: C.text }}>
          On ne verra<br />que toi.
        </h1>

        <ol className="grid grid-cols-3 gap-4 mt-6 mb-7">
          {ETAPES.map((e, i) => (
            <li key={e.titre}>
              <div className="etendu text-[13px] font-bold" style={{ color: C.text }}>
                <span style={{ color: C.gold }}>{i + 1}</span>&ensp;{e.titre}
              </div>
              <p className="text-xs leading-snug mt-1" style={{ color: C.textDim }}>{e.texte}</p>
            </li>
          ))}
        </ol>

        <button onClick={() => onStart('signup', 'athlete')}
          className="gold-tap w-full h-14 rounded-full font-bold text-base"
          style={{ backgroundColor: C.text, color: C.bg }}>
          Je suis athlète
        </button>
        <button onClick={() => onStart('signup', 'recruiter')}
          className="gold-tap w-full h-14 mt-2.5 rounded-full font-bold text-base"
          style={{ backgroundColor: 'rgba(255,255,255,0.09)', color: C.text }}>
          Je recrute
        </button>
      </div>
    </main>
  )
}
