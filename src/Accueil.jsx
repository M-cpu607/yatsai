// Premier écran, avant connexion. Il montre l'idée au lieu de l'expliquer :
// une action, plusieurs joueurs, et le halo qui dit lequel regarder.
//
// À l'ouverture, le halo du logo s'envole, le stade s'allume, et le halo se
// pose sur un joueur. Une onde part alors de ses pieds et change le terrain :
// le sport change, la personne qu'on regarde reste la même. La vidéo et la
// position du joueur sont calculées par outils/scenes/rendre-ouverture.mjs.
import { tr } from './langue.js'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { C } from './theme'
import { Halo, Logo } from './Halo'
import { TAILLE_LOGO, calme } from './reglagesOuverture'
import scene from './intro-points.json'

const ETAPES = [
  { titre: tr('Filme'), texte: tr('30 secondes de jeu, pas plus.') },
  { titre: tr('Touche-toi'), texte: tr('Le halo te suit tout seul.') },
  { titre: tr('Sois repéré'), texte: tr('Les recruteurs savent qui regarder.') },
]
const TAILLE_ENTETE = 27
const TAILLE_HALO = 58
const VOL = 850 // ms : le halo va du logo au joueur

// Où est la tête du joueur à l'instant t (points réguliers, en boucle).
function positionA(t) {
  const p = scene.points, f = (t / scene.pas) % p.length, i = Math.floor(f), k = f - i
  const a = p[i], b = p[(i + 1) % p.length]
  return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k }
}
// 1 quand une onde part, puis retombe : le halo bat avec le terrain.
const battement = (t) => {
  const depuis = t - scene.onde
  return depuis < 0 ? 0 : Math.exp(-5 * (depuis % scene.rythme))
}

// L'envol ne se joue qu'une fois par lancement, pas en revenant de
// l'inscription.
let dejaVue = false

export default function Accueil({ onStart }) {
  const cadre = useRef(null), video = useRef(null), halo = useRef(null), entete = useRef(null)
  const [ouverture] = useState(() => !dejaVue && !calme() && !!Element.prototype.animate)

  // Le logo quitte le centre de l'écran pour l'en-tête ; le halo, lui, part
  // du « i ». On mesure les deux avant la première image.
  const depart = useRef(null)
  useLayoutEffect(() => {
    dejaVue = true
    if (!ouverture) return
    const mot = entete.current, point = mot.querySelector('[data-halo]')
    const k = TAILLE_LOGO / TAILLE_ENTETE, r = mot.getBoundingClientRect()
    const x = innerWidth / 2 - (r.left + r.width / 2), y = innerHeight / 2 - (r.top + r.height / 2)
    const pose = `translate(${x}px, ${y}px) scale(${k})`
    mot.style.transform = pose
    const p = point.getBoundingClientRect(), c = cadre.current.getBoundingClientRect()
    mot.style.transform = ''
    depart.current = { x: p.left + p.width / 2 - c.left, y: p.top + p.height / 2 - c.top, taille: (TAILLE_ENTETE * 0.6 * k) / TAILLE_HALO }
    const anims = [
      mot.animate([{ transform: pose }, { transform: 'none' }], { duration: 760, delay: 120, easing: 'cubic-bezier(.65,0,.1,1)', fill: 'backwards' }),
      point.animate([{ opacity: 0 }, { opacity: 0, offset: 0.8 }, { opacity: 1 }], { duration: 1700, fill: 'backwards' }),
    ]
    return () => anims.forEach(a => a.cancel())
  }, [ouverture])

  useEffect(() => {
    const v = video.current
    let raf, debut = null, avance = ouverture ? 0 : 1
    const suivre = (maintenant) => {
      raf = requestAnimationFrame(suivre)
      const h = halo.current
      if (!v || !h) return
      debut ??= maintenant
      // Le vol se cale sur la vidéo : le halo arrive quand la première onde
      // part. Si elle ne démarre pas (mode économie d'énergie), il se pose
      // quand même.
      const temps = v.currentTime > 0 ? (v.currentTime - scene.onde) * 1000 + VOL : maintenant - debut - 700
      avance = Math.max(avance, Math.min(1, temps / VOL))
      const l = v.videoWidth || 720, m = v.videoHeight || 1280
      const e = Math.max(v.clientWidth / l, v.clientHeight / m)
      const p = positionA(v.currentTime), taille = 1 + 0.32 * battement(v.currentTime)
      let x = (v.clientWidth - l * e) / 2 + p.x * l * e
      // Cadrée sur le bas, pour que le ballon reste au-dessus du titre — sauf
      // si la tête devait sortir par le haut (petits écrans, tablettes).
      const H = v.clientHeight, trop = m * e - H
      const bas = trop > 1 ? Math.min(1, Math.max(0, (0.41 * m * e - 0.31 * H) / trop)) : 0.5
      v.style.objectPosition = `50% ${bas * 100}%`
      let y = -trop * bas + p.y * m * e - 20
      let s = taille
      if (avance < 1 && depart.current) {
        const d = depart.current, k = avance * avance * (3 - 2 * avance)
        x = d.x + (x - d.x) * k
        // Il monte d'abord, puis tombe sur le joueur.
        y = d.y + (y - d.y) * k - Math.sin(Math.PI * Math.sqrt(avance)) * 150
        s = d.taille + (taille - d.taille) * k + 0.5 * Math.sin(Math.PI * avance)
      }
      h.style.opacity = 1
      h.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(-6deg) scale(${s})`
    }
    raf = requestAnimationFrame(suivre)
    v?.play?.().catch(() => {})
    return () => cancelAnimationFrame(raf)
  }, [ouverture])

  const entre = (ms) => (ouverture ? { animation: `entree .7s cubic-bezier(.2,.8,.2,1) ${ms}ms backwards` } : undefined)

  return (
    <main ref={cadre} className="relative overflow-hidden flex flex-col" style={{ minHeight: '100dvh', backgroundColor: C.bg }}>
      <div className="absolute inset-x-0 top-0" style={{ height: '72dvh' }} aria-hidden="true">
        <video ref={video} src={`${import.meta.env.BASE_URL}intro.mp4`} poster={`${import.meta.env.BASE_URL}intro.jpg`}
          autoPlay loop muted playsInline preload="auto" className="absolute inset-0 w-full h-full object-cover" />
        {/* Le noir d'avant l'allumage : les projecteurs prennent en deux temps. */}
        <div className="absolute inset-0" style={{ backgroundColor: C.bg, opacity: 0, animation: ouverture ? 'allumage 1.05s linear backwards' : 'none' }} />
        <div className="absolute inset-0"
          style={{ background: `linear-gradient(180deg, rgba(7,8,12,0.5) 0%, rgba(7,8,12,0) 22%, rgba(7,8,12,0) 58%, ${C.bg} 100%)` }} />
      </div>
      <div ref={halo} data-halo-joueur="" className="absolute left-0 top-0 pointer-events-none" style={{ opacity: 0, willChange: 'transform' }}>
        <Halo size={TAILLE_HALO} vivant />
      </div>

      <div className="relative flex items-center justify-between px-5"
        style={{ paddingTop: 'max(28px, calc(env(safe-area-inset-top, 0px) + 12px))' }}>
        <span ref={entete} className="inline-flex"><Logo size={TAILLE_ENTETE} vivant /></span>
        <button onClick={() => onStart('login')} className="h-11 px-4 rounded-full text-sm font-semibold"
          style={{ color: C.text, backgroundColor: 'rgba(7,8,12,0.45)', backdropFilter: 'blur(14px)', ...entre(900) }}>
          {tr('Se connecter')}
        </button>
      </div>

      <div className="relative mt-auto px-5 w-full max-w-lg mx-auto"
        style={{ paddingBottom: 'max(24px, calc(env(safe-area-inset-bottom, 0px) + 12px))' }}>
        <h1 className="font-extrabold" style={{ fontSize: 'clamp(34px, 10.4vw, 52px)', lineHeight: 1, color: C.text }}>
          <span className="block" style={entre(850)}>{tr('On ne verra')}</span>
          <span className="block" style={entre(950)}>{tr('que toi.')}</span>
        </h1>

        <ol className="grid grid-cols-3 gap-4 mt-6 mb-7" style={entre(1100)}>
          {ETAPES.map((e, i) => (
            <li key={e.titre}>
              <div className="etendu text-[13px] font-bold" style={{ color: C.text }}>
                <span style={{ color: C.gold }}>{i + 1}</span>&ensp;{e.titre}
              </div>
              <p className="text-xs leading-snug mt-1 [@media(max-height:700px)]:hidden" style={{ color: C.textDim }}>{e.texte}</p>
            </li>
          ))}
        </ol>

        <div style={entre(1200)}>
          <button onClick={() => onStart('signup', 'athlete')}
            className="gold-tap w-full h-14 rounded-full font-bold text-base"
            style={{ backgroundColor: C.text, color: C.bg }}>
            {tr('Je suis athlète')}
          </button>
          <button onClick={() => onStart('signup', 'recruiter')}
            className="gold-tap w-full h-14 mt-2.5 rounded-full font-bold text-base"
            style={{ backgroundColor: 'rgba(255,255,255,0.09)', color: C.text }}>
            {tr('Je recrute')}
          </button>
        </div>
      </div>
    </main>
  )
}
