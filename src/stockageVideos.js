import { tr } from './langue.js'
import { supabase } from './supabase'
import { signaler } from './plantages'

// Où vont les vidéos : chez Cloudflare R2 si la fonction `stockage-videos` a
// ses clés, sinon sur Supabase comme avant. La bascule se fait donc sans
// nouvelle version de l'application, et les anciennes adresses restent
// valables : chaque vidéo garde la sienne dans `videos.video_url`.

const TYPES = { mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', m4v: 'video/x-m4v', mkv: 'video/x-matroska' }
const SUPABASE = /\/storage\/v1\/object\/public\/videos\/(.+)$/
const COUPE = tr("L'envoi a été coupé. Vérifie ta connexion et réessaie.")

// Une vidéo qui ne part pas décourage vite : on veut le savoir, sauf si le
// téléphone n'a simplement plus de réseau.
function echec(etape, e) {
  console.error(`${etape} :`, e)
  if (navigator.onLine) signaler('publication', { message: `${etape} : ${e?.context?.status ?? ''} ${e?.message ?? e}` })
}

function deposer({ envoi, entetes }, fichier, onProgression) {
  return new Promise((resoudre, rejeter) => {
    const x = new XMLHttpRequest() // fetch ne donne pas l'avancement d'un envoi
    x.open('PUT', envoi)
    Object.entries(entetes).forEach(([nom, valeur]) => x.setRequestHeader(nom, valeur))
    x.upload.onprogress = (e) => { if (e.lengthComputable) onProgression?.(e.loaded / e.total) }
    x.onload = () => (x.status < 300 ? resoudre() : rejeter(new Error(`Envoi refusé (${x.status})`)))
    x.onerror = () => rejeter(new Error('Envoi coupé'))
    x.send(fichier)
  })
}

async function surSupabase({ fichier, type, extension, miniature, userId, onProgression }) {
  const espace = supabase.storage.from('videos')
  const base = `${userId}/${Date.now()}`
  const chemin = `${base}.${extension}`
  onProgression(0.05)
  const { error } = await espace.upload(chemin, fichier, { cacheControl: '604800', upsert: false, contentType: type })
  if (error) { echec('Envoi vidéo', error); return { erreur: COUPE } }
  onProgression(0.9)
  let mini = null
  if (miniature) {
    const { error: e } = await espace.upload(`${base}.jpg`, miniature, { cacheControl: '604800', upsert: false, contentType: 'image/jpeg' })
    if (e) console.warn('Miniature :', e.message)
    else mini = espace.getPublicUrl(`${base}.jpg`).data.publicUrl
  }
  return { video_url: espace.getPublicUrl(chemin).data.publicUrl, thumbnail_url: mini }
}

// Rend { video_url, thumbnail_url } ou { erreur }. onProgression reçoit 0 à 1.
export async function envoyerVideo({ fichier, miniature, userId, onProgression = () => {} }) {
  const nom = (fichier.name.split('.').pop() || '').toLowerCase()
  const extension = TYPES[nom] ? nom : 'mp4'
  const type = Object.values(TYPES).includes(fichier.type) ? fichier.type : TYPES[extension]

  const { data, error } = await supabase.functions.invoke('stockage-videos', {
    body: { action: 'envoyer', type, taille: fichier.size, miniature: miniature?.size ?? 0 },
  })
  if (error) { echec('Autorisation', error); return { erreur: COUPE } }
  if (!data.actif) return surSupabase({ fichier, type, extension, miniature, userId, onProgression })
  if (data.erreur) return { erreur: data.erreur }

  try {
    await deposer(data.video, fichier, (p) => onProgression(p * 0.95))
  } catch (e) { echec('Envoi vidéo', e); return { erreur: COUPE } }
  let mini = null
  if (data.miniature) {
    // Sans miniature, la vidéo reste publiable : on n'arrête pas tout.
    try { await deposer(data.miniature, miniature); mini = data.miniature.url } catch (e) { console.warn('Miniature :', e) }
  }
  return { video_url: data.video.url, thumbnail_url: mini }
}

// Efface les fichiers d'une vidéo, où qu'ils soient. Sans effet visible en
// cas d'échec : la vidéo a déjà disparu de l'application.
export async function effacerFichiers(...adresses) {
  const urls = adresses.filter(Boolean)
  const anciens = urls.map(u => u.match(SUPABASE)?.[1]).filter(Boolean).map(decodeURIComponent)
  const autres = urls.filter(u => !SUPABASE.test(u))
  const [a, b] = await Promise.all([
    anciens.length ? supabase.storage.from('videos').remove(anciens) : {},
    autres.length ? supabase.functions.invoke('stockage-videos', { body: { action: 'effacer', urls: autres } }) : {},
  ])
  if (a.error || b.error) console.warn('Fichiers vidéo non effacés :', a.error || b.error)
}
