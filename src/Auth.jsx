import React, { useState, useRef } from 'react'
import { supabase } from './supabase'
import { C } from './theme'
import { Logo } from './Halo'
import { useReferentiels } from './referentiels'
import { noterAcceptationInscription } from './conditions'
import { CaseConditions } from './EcranConditions'
import { AGE_SANS_ACCORD, emailValide, noterParentInscription } from './accordParental'
import { Loader2, X, Mail, Lock, User as UserIcon, Building2, Calendar, MapPin, Flag, Trophy, Upload, FileCheck2 } from 'lucide-react'

// Les postes viennent de la table `positions` (voir src/referentiels.js).
// La liste était auparavant codée en dur ici, en double avec App.jsx, avec
// la consigne de « rester en phase » — ce qu'elle n'était plus. Une seule
// source, celle que la base fait respecter.
const LEVELS_REQUIRING_PROOF = ['young_pro', 'senior_pro']


// Liste compacte des sports (alignée avec SPORTS dans App.jsx)
const SPORTS = [
  { id: 'foot', label: 'Football', icon: '⚽' },
  { id: 'basket', label: 'Basketball', icon: '🏀' },
  { id: 'athle', label: 'Athlétisme', icon: '🏃' },
  { id: 'nat', label: 'Natation', icon: '🏊' },
  { id: 'tennis', label: 'Tennis', icon: '🎾' },
  { id: 'rugby', label: 'Rugby', icon: '🏉' },
  { id: 'hand', label: 'Handball', icon: '🤾' },
  { id: 'box', label: 'Boxe', icon: '🥊' },
  { id: 'mma', label: 'MMA', icon: '🥋' },
  { id: 'volley', label: 'Volleyball', icon: '🏐' },
  { id: 'badminton', label: 'Badminton', icon: '🏸' },
  { id: 'pingpong', label: 'Tennis de table', icon: '🏓' },
  { id: 'karting', label: 'Karting', icon: '🏎️' },
  { id: 'golf', label: 'Golf', icon: '⛳' },
  { id: 'cyclo', label: 'Cyclisme', icon: '🚴' },
  { id: 'esport', label: 'Esport', icon: '🎮' },
  { id: 'cricket', label: 'Cricket', icon: '🏏' },
  { id: 'football-us', label: 'Football américain', icon: '🏈' },
  { id: 'baseball', label: 'Baseball', icon: '⚾' },
  { id: 'hockey', label: 'Hockey sur glace', icon: '🏒' },
]

// ─── UI helpers (DÉFINIS HORS du composant pour rester stables) ──
// Sinon React les recrée à chaque render → unmount/remount + perte de focus.
function Section({ title, hint, children }) {
  return (
    <div className="mt-1">
      <div className="text-sm font-bold mb-1" style={{ color: C.text, letterSpacing: '-0.01em' }}>
        {title}
      </div>
      {hint && (
        <div className="text-[13px] mb-2" style={{ color: C.textMute }}>
          {hint}
        </div>
      )}
      {!hint && <div className="mb-2" />}
      {children}
    </div>
  )
}

// ─── MOT DE PASSE OUBLIÉ ─────────────────────────────────────────
// Deux écrans, volontairement séparés du grand formulaire : ils ne
// partagent aucun de ses états (rôle, sport, étapes) et les y mêler
// aurait rendu les deux illisibles.

function CadreAuth({ sousTitre, onRetour, children }) {
  return (
    <div className="flex flex-col items-center px-5 pb-10"
      style={{ minHeight: '100dvh', backgroundColor: C.bg, paddingTop: 'max(28px, calc(env(safe-area-inset-top, 0px) + 12px))' }}>
      <div className="w-full max-w-sm h-11 flex items-center justify-between">
        <Logo size={25} />
        {onRetour && (
          <button type="button" onClick={onRetour} aria-label="Fermer"
            className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center" style={{ color: C.textDim }}>
            <X size={21} />
          </button>
        )}
      </div>
      <h1 className="w-full max-w-sm text-[32px] font-extrabold leading-none mt-9 mb-7" style={{ color: C.text }}>{sousTitre}</h1>
      <div className="w-full max-w-sm flex flex-col gap-3">{children}</div>
    </div>
  )
}

function Alerte({ type, children }) {
  const rouge = type === 'err'
  return (
    <div className="text-xs px-3 py-2 rounded-lg"
      style={{
        backgroundColor: rouge ? 'rgba(255,90,95,0.1)' : 'rgba(255,219,122,0.1)',
        color: rouge ? C.red : C.gold,
        border: `1px solid ${rouge ? C.red : C.borderGold}`,
      }}>
      {children}
    </div>
  )
}

// Écran 1 : demander le lien de réinitialisation.
function MotDePasseOublie({ emailInitial, onRetour }) {
  const [email, setEmail] = useState(emailInitial || '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [envoye, setEnvoye] = useState(false)

  const envoyer = async (e) => {
    e.preventDefault()
    setError(null); setLoading(true)
    // `redirectTo` doit figurer dans la liste des URL autorisées du projet
    // Supabase (Authentication → URL Configuration), sinon le lien reçu
    // ramène vers l'URL du site par défaut.
    const { error: err } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}${window.location.pathname}`,
    })
    setLoading(false)
    if (err) { setError(err.message); return }
    setEnvoye(true)
  }

  if (envoye) {
    return (
      <CadreAuth sousTitre="Vérifie ta boîte mail">
        <Alerte type="ok">
          Si un compte existe pour <strong>{email.trim()}</strong>, un lien de
          réinitialisation vient d'être envoyé. Il est valable une heure.
        </Alerte>
        <p className="text-xs" style={{ color: C.textMute }}>
          Rien reçu au bout de quelques minutes ? Regarde dans les courriers
          indésirables, et vérifie l'adresse saisie.
        </p>
        <button type="button" onClick={onRetour}
          className="w-full h-14 rounded-full font-bold text-base mt-2"
          style={{ backgroundColor: 'transparent', color: C.text, border: '1px solid transparent' }}>
          ← Retour à la connexion
        </button>
      </CadreAuth>
    )
  }

  return (
    <CadreAuth sousTitre="Mot de passe oublié">
      <form onSubmit={envoyer} className="flex flex-col gap-3">
        <p className="text-xs" style={{ color: C.textDim }}>
          Saisis l'adresse de ton compte. Tu recevras un lien pour choisir un
          nouveau mot de passe.
        </p>
        <div className="relative">
          <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2"
            style={{ color: C.textDim }} />
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="ton@email.com" required autoFocus
            className="w-full pl-10 pr-3 py-3 rounded-xl text-base outline-none"
            style={{ backgroundColor: C.surface, color: C.text, border: '1px solid transparent' }} />
        </div>
        {error && <Alerte type="err">{error}</Alerte>}
        <button type="submit" disabled={loading || !email.trim()}
          className="w-full h-14 rounded-full font-bold text-base flex items-center justify-center gap-2"
          style={{ backgroundColor: C.text, color: C.bg, opacity: loading || !email.trim() ? 0.5 : 1 }}>
          {loading ? <Loader2 size={16} className="animate-spin" /> : null}
          Envoyer le lien
        </button>
        <button type="button" onClick={onRetour} className="text-xs mt-1" style={{ color: C.textDim }}>
          ← Retour à la connexion
        </button>
      </form>
    </CadreAuth>
  )
}

// Écran 2 : choisir le nouveau mot de passe, après avoir suivi le lien.
// Supabase a déjà ouvert une session de récupération à ce stade ; c'est
// elle qui autorise `updateUser`.
function NouveauMotDePasse({ onTermine }) {
  const [motDePasse, setMotDePasse] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const tropCourt = motDePasse.length > 0 && motDePasse.length < 6
  const different = confirmation.length > 0 && motDePasse !== confirmation
  const pret = motDePasse.length >= 6 && motDePasse === confirmation

  const enregistrer = async (e) => {
    e.preventDefault()
    setError(null); setLoading(true)
    const { error: err } = await supabase.auth.updateUser({ password: motDePasse })
    setLoading(false)
    if (err) { setError(err.message); return }
    // Le lien de récupération laisse ses jetons dans l'adresse : les effacer
    // évite que le simple fait de recharger la page relance cet écran.
    try {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    } catch { /* navigateur sans history API : sans conséquence */ }
    onTermine?.()
  }

  return (
    <CadreAuth sousTitre="Choisis un nouveau mot de passe">
      <form onSubmit={enregistrer} className="flex flex-col gap-3">
        <div className="relative">
          <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: C.textDim }} />
          <input type="password" value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)}
            placeholder="Nouveau mot de passe (6 caractères min)" required minLength={6} autoFocus
            className="w-full pl-10 pr-3 py-3 rounded-xl text-base outline-none"
            style={{ backgroundColor: C.surface, color: C.text, border: '1px solid transparent' }} />
        </div>
        <div className="relative">
          <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2" style={{ color: C.textDim }} />
          <input type="password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)}
            placeholder="Confirme le mot de passe" required
            className="w-full pl-10 pr-3 py-3 rounded-xl text-base outline-none"
            style={{ backgroundColor: C.surface, color: C.text, border: '1px solid transparent' }} />
        </div>
        {tropCourt && <Alerte type="err">Six caractères au minimum.</Alerte>}
        {different && <Alerte type="err">Les deux saisies ne correspondent pas.</Alerte>}
        {error && <Alerte type="err">{error}</Alerte>}
        <button type="submit" disabled={loading || !pret}
          className="w-full h-14 rounded-full font-bold text-base flex items-center justify-center gap-2"
          style={{ backgroundColor: C.text, color: C.bg, opacity: loading || !pret ? 0.5 : 1 }}>
          {loading ? <Loader2 size={16} className="animate-spin" /> : null}
          Enregistrer et entrer
        </button>
      </form>
    </CadreAuth>
  )
}

const LEVELS = [
  { id: 'amateur',         label: 'Amateur',         desc: 'Joueur de loisir',                 icon: '🌱' },
  { id: 'young_pro',       label: 'Young Pro',       desc: 'Centre de formation / espoir pro', icon: '🚀' },
  { id: 'senior_amateur',  label: 'Senior Amateur',  desc: 'Adulte non rémunéré',              icon: '⭐' },
  { id: 'senior_semi_pro', label: 'Senior Semi-Pro', desc: 'Compensé sans contrat pro',        icon: '⭐⭐' },
  { id: 'senior_pro',      label: 'Senior Pro',      desc: 'Contrat professionnel',            icon: '⭐⭐⭐' },
]

export default function Auth({ initialMode = 'login', initialRole = 'athlete', onPasswordReset, onRetour }) {
  const refs = useReferentiels()
  const [mode, setMode] = useState(
    ['signup', 'forgot', 'reset'].includes(initialMode) ? initialMode : 'login')
  const [role, setRole] = useState(initialRole || 'athlete')
  // Champs communs
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  // Athlète
  const [gender, setGender] = useState(null)        // 'M' | 'F' | 'O'
  const [birthdate, setBirthdate] = useState('')    // YYYY-MM-DD, non modifiable après inscription
  const [nationality, setNationality] = useState('')
  const [sport, setSport] = useState('')
  const [positionId, setPositionId] = useState('')  // identifiant du poste dans la table `positions`
  const [hasClub, setHasClub] = useState(null)      // true | false
  const [club, setClub] = useState('')
  const [level, setLevel] = useState('')
  const [levelProofFile, setLevelProofFile] = useState(null) // preuve pour young_pro / senior_pro
  const proofInputRef = useRef(null)
  // Recruteur
  const [organization, setOrganization] = useState('')
  const [recruitingGender, setRecruitingGender] = useState('all')   // 'all' | 'M' | 'F' | 'O'
  const [recruitingLevels, setRecruitingLevels] = useState([])      // array de levels
  const [recruitingAgeMin, setRecruitingAgeMin] = useState('')
  const [recruitingAgeMax, setRecruitingAgeMax] = useState('')
  // Commun
  const [country, setCountry] = useState('')
  const [region, setRegion] = useState('')
  const [city, setCity] = useState('')
  const [conditionsAcceptees, setConditionsAcceptees] = useState(false)
  // Moins de 15 ans : le parent qui devra donner son accord.
  const [parentNom, setParentNom] = useState('')
  const [parentEmail, setParentEmail] = useState('')
  // Les observateurs ne donnent pas leur date de naissance : ils attestent.
  const [au15ans, setAu15ans] = useState(false)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [message, setMessage] = useState(null)

  // Multi-étapes en mode inscription : 0 = profil, 1 = pratique, 2 = localisation + identifiants
  const [signupStep, setSignupStep] = useState(0)
  // Total dynamique : observateur a 2 étapes, athlète/recruteur en ont 3

  const isAthlete = role === 'athlete'
  const isRecruiter = role === 'recruiter'
  const isObserver = role === 'observer'

  // Calcul de l'âge à partir de la date de naissance (auto, change chaque année)
  const computeAgeFromBirthdate = (bd) => {
    if (!bd) return null
    const d = new Date(bd)
    if (isNaN(d.getTime())) return null
    const now = new Date()
    let a = now.getFullYear() - d.getFullYear()
    const hadBirthday = (now.getMonth() > d.getMonth()) ||
      (now.getMonth() === d.getMonth() && now.getDate() >= d.getDate())
    if (!hadBirthday) a -= 1
    return a >= 0 ? a : null
  }
  const computedAge = computeAgeFromBirthdate(birthdate)
  const estMineur = !isObserver && computedAge !== null && computedAge >= 10 && computedAge < AGE_SANS_ACCORD
  const parentOk = !estMineur || (parentNom.trim().length >= 2 && emailValide(parentEmail))
  const ageOk = computedAge !== null && computedAge >= 10 && computedAge <= 100
  // Pour la date max autorisée à l'input (= aujourd'hui - 10 ans, prudence)
  const maxBirthdate = (() => {
    const d = new Date()
    d.setFullYear(d.getFullYear() - 10)
    return d.toISOString().split('T')[0]
  })()

  // Validation côté athlète
  // - Niveau requis dans tous les cas.
  // - Si en club : nom du club requis aussi.
  // - Si young_pro/senior_pro : preuve obligatoire avant de soumettre.
  const needsProof = LEVELS_REQUIRING_PROOF.includes(level)
  const athleteReady = isAthlete && fullName.trim() && gender && ageOk && parentOk && hasClub !== null
    && level
    && (hasClub === false || club.trim())
    && (!needsProof || !!levelProofFile)
  const recruiterReady = isRecruiter && fullName.trim() && organization.trim()
    && gender && ageOk && parentOk && sport && recruitingGender
    && recruitingLevels.length > 0
    && recruitingAgeMin !== '' && recruitingAgeMax !== ''
    && Number(recruitingAgeMin) <= Number(recruitingAgeMax)
  // Observateur : juste un nom (date de naissance et genre non demandés)
  const observerReady = isObserver && fullName.trim() && au15ans
  const baseReady = email.trim() && password.length >= 6

  // Validation par étape (inscription)
  // Pour les observateurs : pas besoin de genre/date naissance — uniquement nom.
  const step0Ready = isObserver
    ? (role && fullName.trim() && au15ans)
    : (role && fullName.trim() && gender && ageOk && parentOk)
  const step1Ready = isAthlete
    ? (sport && hasClub !== null && level && (hasClub === false || club.trim())
        && (!needsProof || !!levelProofFile))
    : (organization.trim() && sport && recruitingGender
        && recruitingLevels.length > 0
        && recruitingAgeMin !== '' && recruitingAgeMax !== ''
        && Number(recruitingAgeMin) <= Number(recruitingAgeMax))
  const step2Ready = baseReady // localisation optionnelle

  // L'observateur n'a que 2 étapes : Profil → Identifiants (skip "pratique").
  const STEP_LABELS = isObserver
    ? ['Profil', 'Identifiants']
    : ['Profil', isAthlete ? 'Ta pratique' : 'Ton activité', 'Finalisation']
  const stepReady = isObserver
    ? [step0Ready, step2Ready]
    : [step0Ready, step1Ready, step2Ready]

  const canSubmit = mode === 'login'
    ? baseReady
    : baseReady && conditionsAcceptees && (athleteReady || recruiterReady || observerReady)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError(null); setMessage(null); setLoading(true)

    try {
      if (mode === 'signup') {
        // Pour les athlètes : on conserve le niveau choisi par l'athlète,
        // que ce soit avec ou sans club. Le statut "sans club" est dérivé
        // du champ `club` vide côté UI.
        const effectiveLevel = isAthlete ? (level || null) : null
        const metadata = {
          full_name: fullName.trim(),
          is_recruiter: isRecruiter,
          role, // 'athlete' | 'recruiter' | 'observer'
        }
        if (isAthlete) {
          metadata.gender = gender
          metadata.birthdate = birthdate || null
          metadata.age = computedAge !== null ? String(computedAge) : null
          metadata.nationality = nationality.trim() || null
          metadata.sport = sport || null
          // handle_new_user lit position_id ; le libellé texte est rempli
          // ensuite par le trigger profiles_sync_position_label.
          metadata.position_id = positionId || null
          metadata.has_club = hasClub === true ? 'true' : 'false'
          metadata.club = (hasClub === true && club.trim()) ? club.trim() : null
          metadata.level = effectiveLevel
        }
        if (isRecruiter) {
          metadata.gender = gender
          metadata.birthdate = birthdate || null
          metadata.age = computedAge !== null ? String(computedAge) : null
          metadata.nationality = nationality.trim() || null
          metadata.sport = sport || null
          metadata.organization = organization.trim() || null
          metadata.recruiting_gender = recruitingGender
          metadata.recruiting_levels = recruitingLevels.join(',')
          metadata.recruiting_age_min = recruitingAgeMin !== '' ? String(Number(recruitingAgeMin)) : null
          metadata.recruiting_age_max = recruitingAgeMax !== '' ? String(Number(recruitingAgeMax)) : null
        }
        if (country.trim()) metadata.country = country.trim()
        if (region.trim())  metadata.region  = region.trim()
        if (city.trim())    metadata.city    = city.trim()

        // Enregistrée par l'application dès que le profil existe (voir
        // src/conditions.js) : ici, le compte n'est pas encore créé.
        noterAcceptationInscription()
        if (estMineur) noterParentInscription(parentNom, parentEmail)
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: metadata },
        })
        if (error) throw error

        // Fallback : si le trigger n'a pas pu remplir (anciens projets), on UPDATE.
        if (data.user?.id) {
          const profileUpdate = {
            full_name: fullName.trim(),
            is_recruiter: isRecruiter,
            role, // 'athlete' | 'recruiter' | 'observer'
            // Les colonnes `country`, `region`, `city` et `age` sont GÉNÉRÉES
            // par la base : elle y publie une version masquée quand la
            // personne active « masquer ma localisation » ou « masquer mon
            // âge ». C'est donc dans les colonnes sources qu'on écrit.
            country_private: country.trim() || null,
            region_private: region.trim() || null,
            city_private: city.trim() || null,
          }
          if (isAthlete) {
            profileUpdate.gender = gender
            profileUpdate.birthdate = birthdate || null
            profileUpdate.age_private = computedAge // cache, mais source de vérité = birthdate
            profileUpdate.nationality = nationality.trim() || null
            profileUpdate.sport = sport || null
            profileUpdate.position_id = positionId || null
            profileUpdate.has_club = hasClub
            profileUpdate.club = (hasClub === true && club.trim()) ? club.trim() : null
            profileUpdate.level = effectiveLevel
            // Statut de la preuve : 'none' par défaut, 'pending' si preuve attachée
            // pour un niveau qui en exige une.
            if (needsProof) {
              profileUpdate.level_proof_status = 'pending'
            } else {
              profileUpdate.level_proof_status = 'none'
            }
          } else if (isRecruiter) {
            profileUpdate.gender = gender
            profileUpdate.birthdate = birthdate || null
            profileUpdate.age_private = computedAge
            profileUpdate.nationality = nationality.trim() || null
            profileUpdate.sport = sport || null
            profileUpdate.organization = organization.trim() || null
            profileUpdate.recruiting_gender = recruitingGender
            profileUpdate.recruiting_levels = recruitingLevels
            profileUpdate.recruiting_age_min = recruitingAgeMin !== '' ? Number(recruitingAgeMin) : null
            profileUpdate.recruiting_age_max = recruitingAgeMax !== '' ? Number(recruitingAgeMax) : null
          }
          // Observateur : on n'écrit que le nom + email + localisation (déjà inclus ci-dessus).
          // Pas de sport, pas de niveau, pas de critères de recrutement.
          await supabase.from('profiles').update(profileUpdate).eq('id', data.user.id)

          // Upload de la preuve de niveau si fournie (young_pro / senior_pro)
          if (isAthlete && needsProof && levelProofFile) {
            try {
              const ext = (levelProofFile.name.split('.').pop() || 'jpg').toLowerCase()
              const safeExt = ['jpg', 'jpeg', 'png', 'webp', 'pdf'].includes(ext) ? ext : 'jpg'
              const path = `${data.user.id}/${Date.now()}.${safeExt}`
              const { error: upErr } = await supabase.storage
                .from('level-proofs')
                .upload(path, levelProofFile, { cacheControl: '3600', upsert: false, contentType: levelProofFile.type })
              if (!upErr) {
                // On stocke le path interne (le bucket est privé, on lira via signed URL si besoin)
                await supabase.from('profiles')
                  .update({ level_proof_url: path, level_proof_status: 'pending' })
                  .eq('id', data.user.id)
              } else {
                console.warn('Upload preuve niveau échec :', upErr.message)
              }
            } catch (e) {
              console.warn('Erreur preuve niveau :', e)
            }
          }
        }

        // Le trigger DB `handle_new_user` crée déjà le profil COMPLET à partir
        // des metadata (role, birthdate, sport, niveau…). L'utilisateur est donc
        // auto-connecté avec un profil correct : on le laisse entrer directement
        // dans l'app, sans le forcer à se reconnecter.
        setMessage('Compte créé ! Bienvenue')
        // (la session active déclenche le rendu de l'app principale dans App.jsx)
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // Les deux écrans de mot de passe n'ont rien à voir avec le formulaire
  // d'inscription : on sort avant de le construire.
  if (mode === 'reset') {
    return <NouveauMotDePasse onTermine={onPasswordReset} />
  }
  if (mode === 'forgot') {
    return <MotDePasseOublie emailInitial={email} onRetour={() => { setMode('login'); setError(null) }} />
  }

  // Moins de 15 ans : qui devra donner l'accord. Le compte sera créé, mais
  // restera inactif jusqu'à la confirmation du parent.
  const blocParent = estMineur && (
    <Section title="L'accord d'un parent"
      hint="Tu as moins de 15 ans : ton compte sera activé quand ce parent aura donné son accord. Tu pourras lui envoyer le lien juste après l'inscription.">
      <div className="space-y-2">
        <input type="text" value={parentNom} onChange={(e) => setParentNom(e.target.value)}
          placeholder="Nom de ton parent" maxLength={120}
          className="w-full px-3.5 py-3 rounded-xl text-base outline-none"
          style={{ backgroundColor: C.surface, color: C.text, border: '1px solid transparent' }} />
        <input type="email" value={parentEmail} onChange={(e) => setParentEmail(e.target.value)}
          placeholder="Son adresse e-mail"
          className="w-full px-3.5 py-3 rounded-xl text-base outline-none"
          style={{ backgroundColor: C.surface, color: C.text, border: '1px solid transparent' }} />
      </div>
    </Section>
  )

  return (
    <CadreAuth onRetour={onRetour} sousTitre={mode === 'login' ? 'Content de te revoir'
      : signupStep === STEP_LABELS.length - 1 ? 'Dernière étape'
        : signupStep > 0 ? (isAthlete ? 'Ton sport' : 'Ce que tu cherches') : 'Qui es-tu\u00a0?'}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {mode === 'signup' && (
          <ol className="flex gap-1.5 -mt-2 mb-2" aria-label={`Étape ${signupStep + 1} sur ${STEP_LABELS.length}`}>
            {STEP_LABELS.map((l, n) => (
              <li key={l} className="h-1.5 rounded-full" style={{ width: n === signupStep ? 34 : 14, backgroundColor: n <= signupStep ? C.gold : C.surface2, transition: 'width .3s ease' }} />
            ))}
          </ol>
        )}

        {/* ========== Contenu des étapes (inscription) ========== */}
        {mode === 'signup' && (
          <>
            {/* Étape 0 : rôle + nom (visibles uniquement à l'étape 0) */}
            {signupStep === 0 && (
              <>
                <Section title="Je suis">
              <div className="grid grid-cols-2 gap-2">
                {[{ id: 'athlete', label: 'Athlète' }, { id: 'recruiter', label: 'Recruteur' }].map(o => (
                  <button key={o.id} type="button" aria-pressed={role === o.id} onClick={() => setRole(o.id)}
                    className="h-14 rounded-full text-base font-bold transition-colors"
                    style={{ backgroundColor: role === o.id ? C.text : C.surface, color: role === o.id ? C.bg : C.text }}>
                    {o.label}
                  </button>
                ))}
              </div>
            </Section>

                {/* Nom */}
                <Section title="Ton nom">
                  <div className="relative">
                    <UserIcon size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2"
                      style={{ color: C.textDim }} />
                    <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ton nom complet" required maxLength={80}
                      className="w-full pl-10 pr-3 py-3 rounded-xl text-base outline-none"
                      style={{ backgroundColor: C.surface, color: C.text, border: '1px solid transparent' }} />
                  </div>
                </Section>
                {isObserver && (
                  <label className="flex items-start gap-3 cursor-pointer select-none">
                    <input type="checkbox" checked={au15ans} onChange={(e) => setAu15ans(e.target.checked)}
                      className="mt-0.5 w-5 h-5 flex-shrink-0" style={{ accentColor: C.gold }} />
                    <span className="text-xs leading-relaxed" style={{ color: C.textDim }}>
                      J'ai 15 ans ou plus. En dessous, inscris-toi comme athlète : un parent
                      devra donner son accord.
                    </span>
                  </label>
                )}
              </>
            )}

            {/* ===== ATHLÈTE — ÉTAPE 0 (identité) ===== */}
            {isAthlete && signupStep === 0 && (
              <>
                {/* Genre */}
                <Section title="Genre">
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'M', label: 'Homme' },
                      { id: 'F', label: 'Femme' },
                      { id: 'O', label: 'Autre' },
                    ].map(opt => {
                      const active = gender === opt.id
                      return (
                        <button key={opt.id} type="button" onClick={() => setGender(opt.id)}
                          className="h-12 rounded-full text-sm font-semibold"
                          style={{
                            backgroundColor: active ? C.text : C.surface,
                            color: active ? C.bg : C.text,
                            border: 'none',
                          }}>
                          {opt.label}
                        </button>
                      )
                    })}
                  </div>
                </Section>

                {/* Date de naissance (non modifiable après inscription) */}
                <Section title="Ta date de naissance"
                  hint="Elle ne pourra plus être changée.">
                  <div className="relative">
                    <Calendar size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      style={{ color: C.textDim }} />
                    <input type="date" value={birthdate}
                      onChange={(e) => setBirthdate(e.target.value)}
                      required
                      max={maxBirthdate}
                      min="1925-01-01"
                      className="w-full pl-10 pr-3 py-3 rounded-xl text-base outline-none"
                      style={{ backgroundColor: C.surface, color: C.text, border: '1px solid transparent', colorScheme: 'dark' }} />
                  </div>
                  {birthdate && (
                    <p className="text-[13px] mt-1.5"
                      style={{ color: ageOk ? C.gold : C.red }}>
                      {ageOk
                        ? `Âge actuel : ${computedAge} ans`
                        : `Âge invalide (doit être entre 10 et 100 ans)`}
                    </p>
                  )}
                </Section>
                {blocParent}

                {/* Nationalité */}
                <Section title="Ta nationalité">
                  <div className="relative">
                    <Flag size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2"
                      style={{ color: C.textDim }} />
                    <input type="text" value={nationality} onChange={(e) => setNationality(e.target.value)}
                      placeholder="Ex : Française, Sénégalaise…" maxLength={60}
                      className="w-full pl-10 pr-3 py-3 rounded-xl text-base outline-none"
                      style={{ backgroundColor: C.surface, color: C.text, border: '1px solid transparent' }} />
                  </div>
                </Section>
              </>
            )}

            {/* ===== ATHLÈTE — ÉTAPE 1 (pratique sportive) ===== */}
            {isAthlete && signupStep === 1 && (
              <>
                {/* Sport */}
                <Section title="Ton sport principal">
                  <select value={sport} onChange={(e) => { setSport(e.target.value); setPositionId('') }}
                    className="w-full px-3 py-3 rounded-xl text-base outline-none"
                    style={{ backgroundColor: C.surface, color: C.text, border: '1px solid transparent' }}>
                    <option value="">— Choisir un sport —</option>
                    {SPORTS.map(s => (
                      <option key={s.id} value={s.id}>{s.icon} {s.label}</option>
                    ))}
                  </select>
                </Section>

                {/* Poste — liste fermée, issue de la table `positions` */}
                {sport && (() => {
                  const postes = refs.postesParSport[sport] ?? []
                  if (postes.length === 0) return null   // sport sans poste : on ne demande rien
                  return (
                    <Section title="Ton poste / ta spécialité (optionnel)">
                      <select value={positionId} onChange={(e) => setPositionId(e.target.value)}
                        className="w-full px-3 py-3 rounded-xl text-base outline-none"
                        style={{ backgroundColor: C.surface, color: C.text, border: '1px solid transparent' }}>
                        <option value="">— Choisir un poste —</option>
                        {postes.map(p => (
                          <option key={p.id} value={p.id}>{p.label}</option>
                        ))}
                      </select>
                      <p className="text-xs mt-1.5" style={{ color: C.textMute }}>
                        C'est ce qui permet aux recruteurs de te trouver en filtrant par poste.
                      </p>
                    </Section>
                  )
                })()}

                {/* Inscrit en club ? */}
                <Section title="Es-tu inscrit en club ?">
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => { setHasClub(true) }}
                      className="py-3 rounded-xl text-sm font-semibold"
                      style={{
                        backgroundColor: hasClub === true ? C.text : C.surface,
                        color: hasClub === true ? C.gold : C.text,
                        border: `1px solid ${hasClub === true ? C.gold : C.border}`,
                      }}>
                      Oui
                    </button>
                    <button type="button" onClick={() => { setHasClub(false); setClub(''); setLevel('') }}
                      className="py-3 rounded-xl text-sm font-semibold"
                      style={{
                        backgroundColor: hasClub === false ? C.text : C.surface,
                        color: hasClub === false ? C.gold : C.text,
                        border: `1px solid ${hasClub === false ? C.gold : C.border}`,
                      }}>
                      Non
                    </button>
                  </div>
                </Section>

                {/* Si en club : nom du club */}
                {hasClub === true && (
                  <Section title="Nom de ton club">
                    <div className="relative">
                      <Building2 size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2"
                        style={{ color: C.textDim }} />
                      <input type="text" value={club} onChange={(e) => setClub(e.target.value)}
                        placeholder="Ex : OL Centre Formation" maxLength={80}
                        className="w-full pl-10 pr-3 py-3 rounded-xl text-base outline-none"
                        style={{ backgroundColor: C.surface, color: C.text, border: '1px solid transparent' }} />
                    </div>
                  </Section>
                )}

                {/* Si pas en club : message d'info */}
                {hasClub === false && (
                  <div className="rounded-xl px-3 py-2.5 flex items-start gap-2"
                    style={{ backgroundColor: C.goldSoft, border: `1px solid ${C.borderGold}` }}>
                    <Trophy size={14} style={{ color: C.textDim }} className="mt-0.5 flex-shrink-0" />
                    <p className="text-[13px]" style={{ color: C.textDim }}>
                      Tu seras affiché comme <strong style={{ color: C.text }}>« sans club »</strong>.
                      Indique quand même ton niveau ci-dessous : les recruteurs pourront te repérer pour te proposer une structure adaptée.
                    </p>
                  </div>
                )}

                {/* NIVEAU — toujours requis, avec ou sans club */}
                {hasClub !== null && (
                  <Section title="Quel est ton niveau ?">
                    <div className="flex flex-col gap-1.5">
                      {LEVELS.map(lv => {
                        const active = level === lv.id
                        return (
                          <button key={lv.id} type="button"
                            onClick={() => { setLevel(lv.id); if (!LEVELS_REQUIRING_PROOF.includes(lv.id)) setLevelProofFile(null) }}
                            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-sm"
                            style={{
                              backgroundColor: active ? C.text : C.surface,
                              color: active ? C.bg : C.text,
                              border: 'none',
                            }}>
                            <span>{lv.icon}</span>
                            <div className="flex-1 min-w-0">
                              <div className="font-bold">{lv.label}</div>
                              <div className="text-xs" style={{ color: C.textMute }}>{lv.desc}</div>
                            </div>
                            {LEVELS_REQUIRING_PROOF.includes(lv.id) && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded font-bold"
                                style={{ backgroundColor: 'rgba(255,219,122,0.15)', color: C.textDim, border: `1px solid ${C.borderGold}` }}>
                                Preuve requise
                              </span>
                            )}
                          </button>
                        )
                      })}
                    </div>
                  </Section>
                )}

                {/* PREUVE DE NIVEAU — affichée uniquement si young_pro / senior_pro choisi */}
                {needsProof && (
                  <Section title="Preuve de ton niveau">
                    <p className="text-[13px] mb-2" style={{ color: C.textMute }}>
                      Pour afficher le niveau <strong style={{ color: C.textDim }}>{LEVELS.find(l => l.id === level)?.label}</strong> sur ton profil,
                      joins un document qui le justifie (contrat, licence, attestation du club…). PDF ou image (max 10 Mo).
                    </p>
                    <input ref={proofInputRef} type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (!f) return
                        if (f.size > 10 * 1024 * 1024) {
                          setError('Le fichier dépasse 10 Mo.')
                          return
                        }
                        setError(null)
                        setLevelProofFile(f)
                      }} />
                    {!levelProofFile ? (
                      <button type="button" onClick={() => proofInputRef.current?.click()}
                        className="w-full py-3 rounded-xl flex items-center justify-center gap-2 text-sm font-semibold"
                        style={{ backgroundColor: C.surface, color: C.textDim, border: `1.5px dashed ${C.borderGold}` }}>
                        <Upload size={15} />
                        Joindre la preuve
                      </button>
                    ) : (
                      <div className="rounded-xl p-3 flex items-center gap-2.5"
                        style={{ backgroundColor: C.surface, border: `1px solid ${C.borderGold}` }}>
                        <FileCheck2 size={18} style={{ color: C.textDim, flexShrink: 0 }} />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-bold truncate" style={{ color: C.text }}>{levelProofFile.name}</div>
                          <div className="text-xs" style={{ color: C.textDim }}>
                            {(levelProofFile.size / 1024 / 1024).toFixed(2)} Mo · En attente de vérification
                          </div>
                        </div>
                        <button type="button"
                          onClick={() => { setLevelProofFile(null); if (proofInputRef.current) proofInputRef.current.value = '' }}
                          className="px-2 py-1 rounded text-xs font-bold"
                          style={{ color: C.red, border: `1px solid ${C.red}` }}>
                          Retirer
                        </button>
                      </div>
                    )}
                  </Section>
                )}
              </>
            )}

            {/* ===== RECRUTEUR ===== */}
            {/* ===== RECRUTEUR — ÉTAPE 0 (identité) ===== */}
            {isRecruiter && signupStep === 0 && (
              <>
                {/* Identité recruteur */}
                <Section title="Genre">
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'M', label: 'Homme' },
                      { id: 'F', label: 'Femme' },
                      { id: 'O', label: 'Autre' },
                    ].map(opt => {
                      const active = gender === opt.id
                      return (
                        <button key={opt.id} type="button" onClick={() => setGender(opt.id)}
                          className="h-12 rounded-full text-sm font-semibold"
                          style={{
                            backgroundColor: active ? C.text : C.surface,
                            color: active ? C.bg : C.text,
                            border: 'none',
                          }}>
                          {opt.label}
                        </button>
                      )
                    })}
                  </div>
                </Section>

                <Section title="Ta date de naissance"
                  hint="Elle ne pourra plus être changée.">
                  <div className="relative">
                    <Calendar size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      style={{ color: C.textDim }} />
                    <input type="date" value={birthdate}
                      onChange={(e) => setBirthdate(e.target.value)}
                      required
                      max={maxBirthdate}
                      min="1925-01-01"
                      className="w-full pl-10 pr-3 py-3 rounded-xl text-base outline-none"
                      style={{ backgroundColor: C.surface, color: C.text, border: '1px solid transparent', colorScheme: 'dark' }} />
                  </div>
                  {birthdate && (
                    <p className="text-[13px] mt-1.5"
                      style={{ color: ageOk ? C.gold : C.red }}>
                      {ageOk
                        ? `Âge actuel : ${computedAge} ans`
                        : `Âge invalide (doit être entre 10 et 100 ans)`}
                    </p>
                  )}
                </Section>
                {blocParent}

                <Section title="Ta nationalité">
                  <div className="relative">
                    <Flag size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2"
                      style={{ color: C.textDim }} />
                    <input type="text" value={nationality} onChange={(e) => setNationality(e.target.value)}
                      placeholder="Ex : Française, Sénégalaise…" maxLength={60}
                      className="w-full pl-10 pr-3 py-3 rounded-xl text-base outline-none"
                      style={{ backgroundColor: C.surface, color: C.text, border: '1px solid transparent' }} />
                  </div>
                </Section>
              </>
            )}

            {/* ===== RECRUTEUR — ÉTAPE 1 (activité) ===== */}
            {isRecruiter && signupStep === 1 && (
              <>
                <Section title="Pour quelle organisation ?">
                  <div className="relative">
                    <Building2 size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2"
                      style={{ color: C.textDim }} />
                    <input type="text" value={organization} onChange={(e) => setOrganization(e.target.value)}
                      placeholder="Ex : Paris Saint-Germain, OL…" required maxLength={80}
                      className="w-full pl-10 pr-3 py-3 rounded-xl text-base outline-none"
                      style={{ backgroundColor: C.surface, color: C.text, border: '1px solid transparent' }} />
                  </div>
                </Section>

                <Section title="Ton sport principal">
                  <select value={sport} onChange={(e) => setSport(e.target.value)}
                    className="w-full px-3 py-3 rounded-xl text-base outline-none"
                    style={{ backgroundColor: C.surface, color: C.text, border: '1px solid transparent' }}>
                    <option value="">— Choisir un sport —</option>
                    {SPORTS.map(s => (
                      <option key={s.id} value={s.id}>{s.icon} {s.label}</option>
                    ))}
                  </select>
                </Section>

                {/* Critères de recrutement */}
                <div className="rounded-xl p-3 mt-2 flex items-start gap-2"
                  style={{ backgroundColor: C.goldSoft, border: `1px solid ${C.borderGold}` }}>
                  <Trophy size={14} style={{ color: C.textDim }} className="mt-0.5 flex-shrink-0" />
                  <p className="text-[13px]" style={{ color: C.textDim }}>
                    <strong style={{ color: C.text }}>Tes critères de recrutement</strong> : tu seras affiché aux athlètes correspondants et tu pourras filtrer tes recherches.
                  </p>
                </div>

                <Section title="Athlètes recherchés (genre)">
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { id: 'all', label: 'Tous' },
                      { id: 'M',   label: 'Hommes' },
                      { id: 'F',   label: 'Femmes' },
                      { id: 'O',   label: 'Autre' },
                    ].map(opt => {
                      const active = recruitingGender === opt.id
                      return (
                        <button key={opt.id} type="button" onClick={() => setRecruitingGender(opt.id)}
                          className="h-12 rounded-full text-sm font-semibold"
                          style={{
                            backgroundColor: active ? C.text : C.surface,
                            color: active ? C.bg : C.text,
                            border: 'none',
                          }}>
                          {opt.label}
                        </button>
                      )
                    })}
                  </div>
                </Section>

                <Section title="Niveaux recherchés">
                  <div className="flex flex-wrap gap-1.5">
                    {LEVELS.map(lv => {
                      const active = recruitingLevels.includes(lv.id)
                      return (
                        <button key={lv.id} type="button"
                          onClick={() => setRecruitingLevels(prev =>
                            active ? prev.filter(x => x !== lv.id) : [...prev, lv.id]
                          )}
                          className="px-3 py-2 rounded-full text-xs font-semibold"
                          style={{
                            backgroundColor: active ? C.text : C.surface,
                            color: active ? C.bg : C.text,
                            border: 'none',
                          }}>
                          {lv.icon} {lv.label}
                        </button>
                      )
                    })}
                    {/* Option « Tous » en dernier : sélectionne tous les niveaux d'un coup */}
                    {(() => {
                      const allIds = LEVELS.map(l => l.id)
                      const allActive = allIds.every(id => recruitingLevels.includes(id))
                      return (
                        <button type="button"
                          onClick={() => setRecruitingLevels(allActive ? [] : allIds)}
                          className="px-3 py-2 rounded-full text-xs font-semibold"
                          style={{
                            backgroundColor: allActive ? C.gold : C.surface,
                            color: allActive ? C.bg : C.text,
                            border: 'none',
                          }}>
                          Tous
                        </button>
                      )
                    })()}
                  </div>
                </Section>

                <Section title="Tranche d'âge ciblée">
                  <div className="grid grid-cols-2 gap-2">
                    <input type="number" value={recruitingAgeMin}
                      onChange={(e) => setRecruitingAgeMin(e.target.value)}
                      placeholder="Âge min" min={10} max={100}
                      className="px-3 py-3 rounded-xl text-base outline-none"
                      style={{ backgroundColor: C.surface, color: C.text, border: '1px solid transparent' }} />
                    <input type="number" value={recruitingAgeMax}
                      onChange={(e) => setRecruitingAgeMax(e.target.value)}
                      placeholder="Âge max" min={10} max={100}
                      className="px-3 py-3 rounded-xl text-base outline-none"
                      style={{ backgroundColor: C.surface, color: C.text, border: '1px solid transparent' }} />
                  </div>
                  {recruitingAgeMin !== '' && recruitingAgeMax !== ''
                    && Number(recruitingAgeMin) > Number(recruitingAgeMax) && (
                    <p className="text-xs mt-1" style={{ color: C.red }}>
                      L'âge min doit être inférieur ou égal à l'âge max
                    </p>
                  )}
                </Section>
              </>
            )}

            {/* ===== Localisation (athlètes + recruteurs) — demandée dès l'étape 1 (Profil) ===== */}
            {!isObserver && signupStep === 0 && (
              <Section title="Où es-tu basé ?" hint="Pour que l'on te trouve près de chez toi.">
                <div className="grid grid-cols-3 gap-2">
                  <input type="text" value={country} onChange={(e) => setCountry(e.target.value)}
                    placeholder="Pays" maxLength={60}
                    className="px-3 py-3 rounded-xl text-base outline-none"
                    style={{ backgroundColor: C.surface, color: C.text, border: '1px solid transparent' }} />
                  <input type="text" value={region} onChange={(e) => setRegion(e.target.value)}
                    placeholder="Région" maxLength={60}
                    className="px-3 py-3 rounded-xl text-base outline-none"
                    style={{ backgroundColor: C.surface, color: C.text, border: '1px solid transparent' }} />
                  <input type="text" value={city} onChange={(e) => setCity(e.target.value)}
                    placeholder="Ville" maxLength={60}
                    className="px-3 py-3 rounded-xl text-base outline-none"
                    style={{ backgroundColor: C.surface, color: C.text, border: '1px solid transparent' }} />
                </div>
              </Section>
            )}
          </>
        )}

        {/* Email + password — visibles en login OU à la dernière étape de l'inscription */}
        {(mode === 'login' || signupStep === STEP_LABELS.length - 1) && (
          <Section title={mode === 'signup' ? 'Tes identifiants' : ''}>
            <div className="flex flex-col gap-2">
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2"
                  style={{ color: C.textDim }} />
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="ton@email.com" required
                  className="w-full pl-10 pr-3 py-3 rounded-xl text-base outline-none"
                  style={{ backgroundColor: C.surface, color: C.text, border: '1px solid transparent' }} />
              </div>

              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2"
                  style={{ color: C.textDim }} />
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mot de passe (6 caractères min)" required minLength={6}
                  className="w-full pl-10 pr-3 py-3 rounded-xl text-base outline-none"
                  style={{ backgroundColor: C.surface, color: C.text, border: '1px solid transparent' }} />
              </div>
            </div>
          </Section>
        )}

        {mode === 'signup' && signupStep === STEP_LABELS.length - 1 && (
          <CaseConditions coche={conditionsAcceptees} onChange={setConditionsAcceptees} />
        )}

        {error && (
          <div className="text-xs px-3 py-2 rounded-lg"
            style={{ backgroundColor: 'rgba(255,90,95,0.1)', color: C.red, border: `1px solid ${C.red}` }}>
            {error}
          </div>
        )}

        {message && (
          <div className="text-xs px-3 py-2 rounded-lg"
            style={{ backgroundColor: 'rgba(255,219,122,0.1)', color: C.textDim, border: `1px solid ${C.borderGold}` }}>
            {message}
          </div>
        )}

        {/* Navigation des étapes (inscription) */}
        {mode === 'signup' ? (
          <div className="flex items-center gap-2 mt-2">
            {signupStep > 0 && (
              <button type="button"
                onClick={() => { setError(null); setSignupStep(s => Math.max(0, s - 1)) }}
                className="h-14 px-6 rounded-full text-sm font-semibold"
                style={{ backgroundColor: 'transparent', color: C.text, border: '1px solid transparent' }}>
                Retour
              </button>
            )}
            {signupStep < STEP_LABELS.length - 1 ? (
              <button type="button"
                disabled={!stepReady[signupStep]}
                onClick={() => { setError(null); setSignupStep(s => Math.min(STEP_LABELS.length - 1, s + 1)) }}
                className="flex-1 h-14 rounded-full font-bold text-base flex items-center justify-center gap-2"
                style={{
                  backgroundColor: C.text, color: C.bg,
                  opacity: stepReady[signupStep] ? 1 : 0.5,
                }}>
                Continuer
              </button>
            ) : (
              <button type="submit" disabled={loading || !canSubmit}
                className="flex-1 h-14 rounded-full font-bold text-base flex items-center justify-center gap-2"
                style={{
                  backgroundColor: C.text, color: C.bg,
                  opacity: loading || !canSubmit ? 0.5 : 1,
                }}>
                {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                Créer mon compte
              </button>
            )}
          </div>
        ) : (
          <button type="submit" disabled={loading || !canSubmit}
            className="w-full h-14 rounded-full font-bold text-base flex items-center justify-center gap-2 mt-2"
            style={{ backgroundColor: C.text, color: C.bg,
                     opacity: loading || !canSubmit ? 0.5 : 1 }}>
            {loading ? <Loader2 size={16} className="animate-spin" /> : null}
            Se connecter
          </button>
        )}

        {mode === 'login' && (
          <button type="button" onClick={() => { setMode('forgot'); setError(null); setMessage(null) }}
            className="text-xs mt-2" style={{ color: C.textDim }}>
            Mot de passe oublié ?
          </button>
        )}

        <button type="button" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(null); setMessage(null); setSignupStep(0) }}
          className="text-xs mt-2 mb-8"
          style={{ color: C.textDim }}>
          {mode === 'login' ? "Pas encore de compte ? S'inscrire" : 'Déjà un compte ? Se connecter'}
        </button>
      </form>
    </CadreAuth>
  )
}
