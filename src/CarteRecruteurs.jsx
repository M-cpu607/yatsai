import { tr } from './langue.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { LocateFixed, Minus, Plus } from 'lucide-react'
import { C } from './theme'
import { Avatar } from './Avatar'
import { Halo } from './Halo'
import { distanceLisible } from './dossier'
import { chargerVilles } from './villes'
import { borner, cadrer, chargerCarte, kmEnUnites, projeter, regrouper, vueLarge } from './carte'

const HAUT = 1.02 // hauteur de la carte pour une largeur de 1
const calme = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Moi, et les recruteurs posés sur leur ville. On la déplace au doigt, on
// l'agrandit à deux doigts ; changer de rayon la recadre.
export function CarteRecruteurs({ moi, liste, rayon, onChoisir, onGroupe }) {
  const cadre = useRef(null)
  const [pays, setPays] = useState([])
  const [villes, setVilles] = useState([])
  const [px, setPx] = useState(350)
  const ici = useMemo(() => projeter(moi.ville_lat, moi.ville_lon), [moi.ville_lat, moi.ville_lon])
  const gens = useMemo(() => liste.filter((r) => r.ville_lat != null).map((r) => ({ r, p: projeter(r.ville_lat, r.ville_lon) })), [liste])
  const cible = useMemo(() => (rayon
    ? { ...ici, l: kmEnUnites(rayon, moi.ville_lat) * 2.3 }
    : vueLarge([ici, ...gens.map((g) => g.p)], HAUT)), [rayon, ici, gens, moi.ville_lat])
  const [vue, setVue] = useState(cible)
  const vueRef = useRef(vue)
  const anim = useRef(0)
  const poser = (v) => { vueRef.current = borner(v); setVue(vueRef.current) }

  useEffect(() => {
    let annule = false
    chargerCarte().then((x) => { if (!annule) setPays(x) }).catch(() => {})
    chargerVilles().then((v) => { if (!annule) setVilles(v.slice(0, 9000)) }).catch(() => {})
    const mesure = new ResizeObserver(([e]) => setPx(e.contentRect.width || 350))
    mesure.observe(cadre.current)
    return () => { annule = true; mesure.disconnect(); cancelAnimationFrame(anim.current) }
  }, [])

  const aller = (v) => {
    cancelAnimationFrame(anim.current)
    if (calme()) { poser(v); return }
    const de = vueRef.current, debut = performance.now()
    const pas = (t) => {
      const a = Math.min(1, Math.max(0, (t - debut) / 480)), e = 1 - (1 - a) ** 3
      poser({ x: de.x + (v.x - de.x) * e, y: de.y + (v.y - de.y) * e, l: de.l * (v.l / de.l) ** e })
      if (a < 1) anim.current = requestAnimationFrame(pas)
    }
    anim.current = requestAnimationFrame(pas)
  }
  useEffect(() => { aller(cible) }, [cible])

  // ── Doigts ──
  const doigts = useRef(new Map())
  const glisse = useRef(false)
  const point = (e) => { const b = cadre.current.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top } }
  const etat = () => {
    const [a, b = a] = [...doigts.current.values()]
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }
  }
  const poserDoigt = (e) => {
    if (doigts.current.size === 0) glisse.current = false
    cancelAnimationFrame(anim.current); doigts.current.set(e.pointerId, point(e))
  }
  const bouger = (e) => {
    if (!doigts.current.has(e.pointerId)) return
    const avant = etat(), p = point(e), ancien = doigts.current.get(e.pointerId)
    // Un doigt qui tremble n'est pas un doigt qui glisse.
    if (!glisse.current && Math.hypot(p.x - ancien.x, p.y - ancien.y) < 6) return
    if (!glisse.current) { glisse.current = true; try { cadre.current.setPointerCapture(e.pointerId) } catch { /* déjà relâché */ } }
    doigts.current.set(e.pointerId, p)
    const apres = etat(), v = vueRef.current
    const l = avant.d && apres.d ? borner({ ...v, l: v.l * avant.d / apres.d }).l : v.l
    const h = px * HAUT
    // Le point de la carte sous les doigts reste sous les doigts.
    const sx = v.x + (avant.x - px / 2) * v.l / px, sy = v.y + (avant.y - h / 2) * v.l / px
    poser({ x: sx - (apres.x - px / 2) * l / px, y: sy - (apres.y - h / 2) * l / px, l })
  }
  const lever = (e) => { doigts.current.delete(e.pointerId) }

  // ── Dessin ──
  const h = vue.l * HAUT, x0 = vue.x - vue.l / 2, y0 = vue.y - h / 2
  const lieu = (p) => ({ left: `${((p.x - x0) / vue.l) * 100}%`, top: `${((p.y - y0) / h) * 100}%` })
  const dedans = (p, marge = 0.06) => p.x > x0 - vue.l * marge && p.x < x0 + vue.l * (1 + marge) && p.y > y0 - h * marge && p.y < y0 + h * (1 + marge)
  const visibles = pays.filter(({ boite: b }) => b[2] > x0 && b[0] < x0 + vue.l && b[3] > y0 && b[1] < y0 + h)
  const k = px / vue.l
  // Dans ma ville ou tout près : posé à côté de moi, pas par-dessus.
  const groupes = regrouper(gens.filter((g) => dedans(g.p)).map((g) => (
    Math.hypot(g.p.x - ici.x, g.p.y - ici.y) * k < 40 ? { r: g.r, p: { x: ici.x + 40 / k, y: ici.y + 14 / k } } : g)), vue, px)
  // Les plus grandes villes de la vue, là où il reste de la place.
  const noms = []
  const pris = [ici, ...groupes.map((g) => g.p)].map((p) => ({ x: p.x, y: p.y, w: 30, h: 34 }))
  pris.push({ x: x0 + vue.l - 32 / k, y: y0 + h - 84 / k, w: 26, h: 80 }) // les boutons
  for (const v of villes) {
    if (noms.length >= 9) break
    const p = (v.p ??= projeter(v.lat, v.lon)), w = v.nom.length * 3.6 + 10
    if (!dedans(p, -0.05) || Math.min(p.x - x0, x0 + vue.l - p.x) * k < w || pris.some((q) => Math.abs(q.x - p.x) * k < q.w + w && Math.abs(q.y - p.y) * k < q.h + 12)) continue
    noms.push(v); pris.push({ x: p.x, y: p.y, w, h: 12 })
  }
  const bouge = Math.abs(vue.l / cible.l - 1) > 0.03 || Math.hypot(vue.x - cible.x, vue.y - cible.y) > vue.l * 0.03
  const ouvrir = (g) => {
    if (g.gens.length === 1) { onChoisir(g.gens[0]); return }
    const lieux = g.gens.map((r) => projeter(r.ville_lat, r.ville_lon))
    const etendue = Math.max(...lieux.map((p) => Math.hypot(p.x - lieux[0].x, p.y - lieux[0].y)))
    if (etendue > 4) aller(cadrer(lieux, HAUT, etendue * 2)) // plusieurs villes : on s'approche
    else onGroupe(g.gens)
  }
  const bouton = 'w-11 h-11 rounded-full flex items-center justify-center'
  const verre = { backgroundColor: 'rgba(7,8,12,0.78)', color: C.text }
  return (
    <div ref={cadre} role="group" aria-label={tr('Carte des recruteurs')} onPointerDown={poserDoigt} onPointerMove={bouger} onPointerUp={lever} onPointerCancel={lever}
      className="relative mt-4 rounded-2xl overflow-hidden select-none" style={{ aspectRatio: `1 / ${HAUT}`, backgroundColor: C.bgDeep, touchAction: 'none', border: `1px solid ${C.border}` }}>
      <svg aria-hidden="true" viewBox={`${x0} ${y0} ${vue.l} ${h}`} preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
        {visibles.map((p) => <path key={p.boite.join()} d={p.d} fill={C.surface2} stroke={C.bgDeep} strokeWidth="1.2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />)}
        {rayon && <circle cx={ici.x} cy={ici.y} r={kmEnUnites(rayon, moi.ville_lat)} fill={C.gold} fillOpacity="0.06" stroke={C.gold} strokeOpacity="0.55" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />}
      </svg>
      {noms.map((v) => (
        <span key={`${v.nom}${v.lat}`} aria-hidden="true" className="absolute flex flex-col items-center -translate-x-1/2 -translate-y-[3px] pointer-events-none text-[12px] leading-none whitespace-nowrap" style={{ ...lieu(v.p), color: C.textDim }}>
          <i className="w-1 h-1 mb-1 rounded-full" style={{ backgroundColor: C.textMute }} />{v.nom}
        </span>
      ))}
      {dedans(ici) && (
        <div className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none" style={lieu(ici)}>
          <Halo size={46} vivant style={{ position: 'absolute', left: '50%', top: -15, transform: 'translateX(-50%)' }} />
          <Avatar profile={moi} size={36} />
        </div>
      )}
      {groupes.map((g) => {
        const [r] = g.gens, n = g.gens.length
        return (
          <button key={r.id} type="button" onClick={() => { if (!glisse.current) ouvrir(g) }}
            aria-label={n === 1 ? [r.full_name, r.city, distanceLisible(r.distance_km)].filter(Boolean).join(', ') : tr('{0} recruteurs autour de {1}', n, r.city)}
            className="absolute w-11 h-11 -ml-[22px] -mt-[22px] flex items-center justify-center" style={lieu(g.p)}>
            <span className="rounded-full" style={{ boxShadow: `0 0 0 2px ${C.text}, 0 4px 14px rgba(0,0,0,0.5)` }}><Avatar profile={r} size={36} /></span>
            {n > 1 && <span className="absolute top-0 right-0 min-w-5 h-5 px-1 rounded-full flex items-center justify-center text-[12px] font-bold" style={{ backgroundColor: C.text, color: C.bg }}>{n}</span>}
          </button>
        )
      })}
      <div className="absolute right-2.5 bottom-2.5 flex flex-col gap-2" onPointerDown={(e) => { e.stopPropagation(); glisse.current = false }}>
        {bouge && <button type="button" onClick={() => aller(cible)} aria-label={tr('Recentrer la carte')} className={bouton} style={verre}><LocateFixed size={18} /></button>}
        <button type="button" onClick={() => aller(borner({ ...vueRef.current, l: vueRef.current.l / 2 }))} aria-label={tr('Agrandir')} className={bouton} style={verre}><Plus size={18} /></button>
        <button type="button" onClick={() => aller(borner({ ...vueRef.current, l: vueRef.current.l * 2 }))} aria-label={tr('Réduire')} className={bouton} style={verre}><Minus size={18} /></button>
      </div>
    </div>
  )
}
