import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Heart, MessageCircle, Bookmark, Share2, Volume2, VolumeX,
  Plus, Search, User, BadgeCheck,
  ChevronDown, ChevronUp, RotateCcw, Camera, X, ArrowLeft,
  Play, Pause, MapPin as PinIcon, Trash2, CheckCircle2, ArrowDown,
  Briefcase, Star, NotebookPen,
  Mail, Edit3, Save, Loader2, Send, SlidersHorizontal,
  Eye, Flag, MoreVertical, AlertTriangle,
  Mic, MicOff, Bell, Video, Users, Settings, Lock,
  Folder, FolderOpen, Upload, FileCheck2,
  Calendar,
  // Remplacent les emoji des pastilles : un emoji change de dessin, de
  // couleur et de taille selon l'appareil, et aucun n'est alignable avec
  // le texte. Ceux-ci sont monochromes et suivent la couleur du libellé.
  Trophy, Target, CircleSlash,
  Hourglass, CircleCheck, CircleX, Ban, Tag, FileText, Shield,
} from 'lucide-react';
import { supabase } from './supabase';
import { suivre, couleurs } from './suivi';
import { C } from './theme';
import { Halo, Logo } from './Halo';
import Accueil from './Accueil';
import { comprendreRecherche } from './comprendreRecherche';
import { VERSION_CONDITIONS, conditionsAJour, aUneAcceptationEnAttente,
         enregistrerAcceptationEnAttente } from './conditions';
import { EcranConditions } from './EcranConditions';
import { sansAccordParental } from './accordParental';
import { EcranAttenteAccord } from './EcranAccordParental';
import { compresserVideo } from './compressionVideo';
import { useReferentiels, normaliserPoste } from './referentiels';
import Auth from './Auth';

// ─── PALETTE ───────────────────────────────────────────────────────

const FontStyles = () => (
  <style>{`
    .font-mono { font-family: inherit; font-stretch: 115%; }
    /* Labels de section : nouvelle classe douce qui remplace 'font-semibold uppercase' */
    .label-soft { font-weight: 600; font-size: 12px; letter-spacing: 0; text-transform: none; }
    body { margin: 0; background: ${C.bg}; }
    /* Retour au toucher : l'élément s'affaisse. Avant, un halo doré débordait
       de chaque bouton à chaque appui — beaucoup de doré pour rien. */
    .gold-tap:active { opacity: 0.72; }
    /* Pulsation d'enregistrement (micro en écoute) : rouge, comme un point REC. */
    @keyframes recPulse { 0% { box-shadow: 0 0 0 0 rgba(255,90,95,0.45); } 100% { box-shadow: 0 0 0 10px rgba(255,90,95,0); } }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
    .fade-in { animation: fadeIn 0.3s ease-out both; }
    @keyframes heartPop { 0% { transform: scale(1); } 50% { transform: scale(1.4); } 100% { transform: scale(1); } }
    .heart-pop { animation: heartPop 0.4s ease-out; }
    @keyframes slideInRight { from { transform: translateX(100%); opacity: 0.6; } to { transform: translateX(0); opacity: 1; } }
    .slide-in-right { animation: slideInRight 0.28s cubic-bezier(0.22, 1, 0.36, 1) both; }
    /* Trois points qui sautent (essai en cours) */
    @keyframes dotJump { 0%, 80%, 100% { transform: translateY(0); opacity: 0.5; } 40% { transform: translateY(-4px); opacity: 1; } }
    .dot-jump > span { display: inline-block; width: 4px; height: 4px; margin: 0 1px; border-radius: 50%; background: currentColor; animation: dotJump 1.2s infinite ease-in-out both; }
    .dot-jump > span:nth-child(1) { animation-delay: -0.32s; }
    .dot-jump > span:nth-child(2) { animation-delay: -0.16s; }
    .dot-jump > span:nth-child(3) { animation-delay: 0s; }
    /* Le halo flotte au-dessus du joueur : un souffle, pas un rebond. */
    @keyframes haloFlotte { 0%, 100% { transform: translateY(0) rotate(-6deg); } 50% { transform: translateY(-3px) rotate(-3deg); } }
    .halo-flotte { animation: haloFlotte 2.6s ease-in-out infinite; }
    @keyframes monte { from { transform: translateY(24px); opacity: 0; } to { transform: none; opacity: 1; } }
    .monte { animation: monte 0.32s cubic-bezier(0.22, 1, 0.36, 1) both; }
    input[type="range"] { -webkit-appearance: none; appearance: none; background: transparent; width: 100%; }
    input[type="range"]::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 18px; height: 18px; border-radius: 50%; background: ${C.gold}; cursor: pointer; margin-top: -7px; }
    input[type="range"]::-webkit-slider-runnable-track { height: 4px; background: rgba(255,255,255,0.12); border-radius: 2px; }
    button { -webkit-tap-highlight-color: transparent; }
    .scrollbar-none::-webkit-scrollbar { display: none; }
    .scrollbar-none { scrollbar-width: none; }
  `}</style>
);


// Liste volontairement limitée aux sports que l'IA embarquée (COCO-SSD) sait
// reconnaître à leur matériel/équipement visible. Les sports « au geste seul »
// (natation, athlétisme, boxe, MMA, golf…) ne sont pas proposés car l'IA ne
// peut pas les valider de façon fiable, et il n'y a plus d'override.
const SPORTS = [
  { id: 'foot', label: 'Football', icon: '⚽' },
  { id: 'basket', label: 'Basketball', icon: '🏀' },
  { id: 'rugby', label: 'Rugby', icon: '🏉' },
  { id: 'hand', label: 'Handball', icon: '🤾' },
  { id: 'volley', label: 'Volleyball', icon: '🏐' },
  { id: 'football-us', label: 'Football américain', icon: '🏈' },
  { id: 'tennis', label: 'Tennis', icon: '🎾' },
  { id: 'baseball', label: 'Baseball', icon: '⚾' },
  { id: 'cyclo', label: 'Cyclisme', icon: '🚴' },
  { id: 'skate', label: 'Skateboard', icon: '🛹' },
  { id: 'surf', label: 'Surf', icon: '🏄' },
  { id: 'ski', label: 'Ski', icon: '⛷️' },
  { id: 'snow', label: 'Snowboard', icon: '🏂' },
  { id: 'ultimate', label: 'Ultimate', icon: '🥏' },
  { id: 'kite', label: 'Kitesurf', icon: '🪁' },
];

// ─── Libellé de champ ─────────────────────────────────────────────
function LibelleChamp({ children, optionnel }) {
  return (
    <span className="flex items-baseline justify-between text-[13px] font-semibold mb-2" style={{ color: C.textDim }}>
      <span>{children}</span>
      {optionnel && <span className="font-normal" style={{ color: C.textMute }}>facultatif</span>}
    </span>
  );
}

function ChampSelect({ label, icon, optionnel, value, onChange, options, placeholder = 'Indifférent', disabled, compact }) {
  return (
    <div>
      {label && (
        <LibelleChamp icon={icon} optionnel={optionnel} compact={compact}>{label}</LibelleChamp>
      )}
      <select
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value || null)}
        disabled={disabled}
        className={compact
          ? 'w-full px-2.5 py-2 rounded-lg text-xs outline-none'
          : 'w-full px-4 py-3 rounded-xl text-sm outline-none'}
        style={{
          backgroundColor: compact ? C.bg : C.surface,
          color: disabled ? C.textMute : C.text,
          border: `1px solid ${C.border}`,
          opacity: disabled ? 0.6 : 1,
        }}>
        <option value="">{placeholder}</option>
        {options.map(o => (
          <option key={o.id} value={o.id}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}

// ─── COLONNES DE PROFIL LISIBLES PAR LES AUTRES ──────────────────
// La base n'accorde plus la lecture de `profiles` colonne par colonne :
// date de naissance, téléphone, pièce justificative de niveau et état
// interne ne sortent plus. Conséquence directe : un `select('*')` sur
// `profiles` est désormais REFUSÉ, il faut énumérer.
//
// Pour lire son PROPRE profil en entier — colonnes privées comprises —
// on passe par la fonction `get_my_profile()`, qui ne peut renvoyer que
// la ligne de l'appelant.
//
// Cette liste doit rester alignée sur les droits accordés par la
// migration `profils_rls_prive_et_droits_par_colonne`.
const COLONNES_PROFIL_PUBLIC = [
  'id', 'username', 'full_name', 'age', 'sport', 'position', 'position_id',
  'club', 'bio', 'avatar_url', 'banner_url', 'is_recruiter', 'organization',
  'verified', 'created_at', 'city', 'region', 'country', 'gender',
  'nationality', 'level', 'has_club', 'recruiting_gender', 'recruiting_levels',
  'recruiting_age_min', 'recruiting_age_max', 'is_private', 'hide_age',
  'hide_location', 'messaging_pref', 'social_links', 'level_proof_status',
  'role', 'season_start_month', 'followers_count', 'following_count',
  'videos_count',
].join(', ');

// ─── RÔLES UTILISATEUR ───────────────────────────────────────────
// 3 rôles : athlete (publie des vidéos), recruiter (recrute, peut signer)
// et observer (parents, coachs, fans : peut juste enregistrer des vidéos).
function getUserRole(profile) {
  if (!profile) return 'athlete';
  if (profile.role) return profile.role;
  // Fallback pour les profils legacy qui n'ont que is_recruiter
  return profile.is_recruiter ? 'recruiter' : 'athlete';
}
function isAthleteRole(profile) { return getUserRole(profile) === 'athlete'; }
function isRecruiterRole(profile) { return getUserRole(profile) === 'recruiter'; }
function isObserverRole(profile) { return getUserRole(profile) === 'observer'; }
// Peut enregistrer (bookmark) des vidéos : recruteur + observateur
function canBookmarkVideos(profile) {
  const r = getUserRole(profile);
  return r === 'recruiter' || r === 'observer';
}

// ─── PERMISSIONS NATIVES (onboarding iOS/Android) ────────────────
// Chaque fonction déclenche la vraie boîte de dialogue native du téléphone.
// Sur le web classique, elles ne font rien (ou utilisent l'API web).
async function isNativeApp() {
  try {
    const { Capacitor } = await import('@capacitor/core');
    return !!Capacitor?.isNativePlatform?.();
  } catch { return false; }
}

async function requestNotificationsPermission() {
  try {
    const { PushNotifications } = await import('@capacitor/push-notifications');
    const res = await PushNotifications.requestPermissions();
    if (res.receive === 'granted') { try { await PushNotifications.register(); } catch {} }
    return res.receive === 'granted';
  } catch (e) { console.warn('Notifications:', e?.message); return false; }
}

async function requestCameraMicPermission() {
  // En WKWebView/Android WebView, getUserMedia déclenche les dialogues natifs
  // caméra + micro (les textes viennent de l'Info.plist sur iOS).
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    stream.getTracks().forEach(t => t.stop()); // on coupe tout de suite, c'était juste pour l'autorisation
    return true;
  } catch (e) { console.warn('Caméra/Micro:', e?.message); return false; }
}

async function requestContactsPermission() {
  // Le plugin natif @capacitor-community/contacts n'est pas encore compatible
  // Capacitor 8 (conflit de version qui cassait tout le build iOS). En attendant
  // une version à jour, on utilise l'API web Contact Picker si elle est dispo,
  // sinon on ignore proprement.
  try {
    if (typeof navigator !== 'undefined' && navigator.contacts?.select) {
      await navigator.contacts.select(['name'], { multiple: false });
      return true;
    }
  } catch (e) { console.warn('Contacts:', e?.message); }
  return false;
}

async function requestLocationPermission() {
  try {
    const { Geolocation } = await import('@capacitor/geolocation');
    const res = await Geolocation.requestPermissions();
    return res?.location === 'granted' || res?.coarseLocation === 'granted';
  } catch (e) { console.warn('Localisation:', e?.message); return false; }
}

const ONBOARD_FLAG = 'yatsai_permissions_onboarded';

function PermissionsOnboarding({ onDone }) {
  const STEPS = [
    { key: 'notifs',   icon: Bell,    title: 'Notifications',  desc: 'Être prévenu des likes, messages, abonnés et opportunités.', run: requestNotificationsPermission },
    { key: 'camera',   icon: Camera,  title: 'Caméra & micro', desc: 'Filmer et publier tes performances directement depuis l\'app.', run: requestCameraMicPermission },
    { key: 'contacts', icon: Users,   title: 'Contacts',        desc: 'Retrouver facilement tes amis déjà présents sur Yatsai.', run: requestContactsPermission },
    { key: 'location', icon: PinIcon, title: 'Localisation',    desc: 'Te proposer des athlètes et recruteurs proches de toi.', run: requestLocationPermission },
  ];
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);
  const step = STEPS[i];
  const isLast = i === STEPS.length - 1;

  const finish = () => { try { localStorage.setItem(ONBOARD_FLAG, '1'); } catch {} onDone?.(); };
  const next = () => { if (isLast) finish(); else setI(n => n + 1); };

  const allow = async () => {
    setBusy(true);
    try { await step.run(); } catch {}
    setBusy(false);
    next();
  };

  const Icon = step.icon;
  return (
    <div className="fixed inset-0 z-[200] flex flex-col" style={{ backgroundColor: C.bg }}>
      {/* Progression */}
      <div className="px-6 pt-14 flex gap-1.5">
        {STEPS.map((s, idx) => (
          <div key={s.key} className="flex-1 h-1 rounded-full"
            style={{ backgroundColor: idx <= i ? C.gold : C.border }} />
        ))}
      </div>

      <div className="flex-1 flex flex-col items-center justify-center px-8 text-center">
        <div className="w-24 h-24 rounded-3xl flex items-center justify-center mb-7"
          style={{ backgroundColor: C.goldSoft, border: `1px solid ${C.borderGold}` }}>
          <Icon size={42} style={{ color: C.textDim }} strokeWidth={2} />
        </div>
        <h1 className="text-2xl font-extrabold mb-3" style={{ color: C.text }}>
          {step.title}
        </h1>
        <p className="text-base max-w-sm leading-relaxed" style={{ color: C.textDim }}>
          {step.desc}
        </p>
      </div>

      <div className="px-6 pb-10 flex flex-col gap-3">
        <button onClick={allow} disabled={busy}
          className="w-full py-4 rounded-2xl font-extrabold text-base flex items-center justify-center gap-2"
          style={{ backgroundColor: C.text, color: C.bg, opacity: busy ? 0.6 : 1 }}>
          {busy ? <Loader2 size={18} className="animate-spin" /> : null}
          Autoriser
        </button>
        <button onClick={next}
          className="w-full py-3 text-sm font-semibold" style={{ color: C.textDim }}>
          Plus tard
        </button>
      </div>
    </div>
  );
}


// La liste des postes par sport vivait ici en dur, en double avec une
// copie dans Auth.jsx dont le commentaire demandait qu'elle « reste en
// phase ». Elle ne l'était plus : 12 sports sur 20, et des libellés
// divergents (« Gardien » contre « Gardien de but », « Crawl » contre
// « Nage libre »). Les deux copies étaient par ailleurs mortes — plus
// personne ne les lisait. La table `positions` fait désormais foi ;
// voir `src/referentiels.js`.

// Niveaux qui nécessitent une preuve avant affichage sur le profil
const LEVELS_REQUIRING_PROOF = ['young_pro', 'senior_pro'];
function levelRequiresProof(level) {
  return LEVELS_REQUIRING_PROOF.includes(level);
}
// Le niveau est affichable si soit il ne nécessite pas de preuve,
// soit la preuve est approuvée.
function isLevelDisplayable(profile) {
  if (!profile?.level) return false;
  if (!levelRequiresProof(profile.level)) return true;
  return profile.level_proof_status === 'approved';
}





// ─── MicButton (dictée vocale via Web Speech API) ────────────────
// Capture la voix de l'utilisateur et appelle onTranscript avec le texte
function MicButton({ onTranscript, lang = 'fr-FR', size = 38, title = 'Dictée vocale' }) {
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(true);
  const recognitionRef = useRef(null);

  useEffect(() => {
    const SpeechRecognition = typeof window !== 'undefined'
      && (window.SpeechRecognition || window.webkitSpeechRecognition);
    if (!SpeechRecognition) { setSupported(false); return; }
    const rec = new SpeechRecognition();
    rec.lang = lang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.continuous = false;
    rec.onresult = (e) => {
      const text = Array.from(e.results).map(r => r[0].transcript).join(' ').trim();
      if (text) onTranscript(text);
    };
    rec.onerror = (e) => { console.warn('SpeechRecognition error:', e.error); setListening(false); };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    return () => { try { rec.abort(); } catch {} };
  }, [lang, onTranscript]);

  const toggle = () => {
    const rec = recognitionRef.current;
    if (!rec) return;
    if (listening) { try { rec.stop(); } catch {} return; }
    try {
      rec.start();
      setListening(true);
    } catch (e) {
      console.warn('SpeechRecognition start failed:', e);
    }
  };

  if (!supported) return null;

  return (
    <button onClick={toggle} type="button" title={title}
      aria-label={listening ? 'Arrêter la dictée' : 'Démarrer la dictée'}
      className="rounded-full flex items-center justify-center gold-tap"
      style={{
        width: size, height: size,
        backgroundColor: listening ? C.red : C.surface,
        border: `1px solid ${listening ? C.red : C.border}`,
        color: C.text,
        animation: listening ? 'recPulse 1s ease-out infinite' : 'none',
      }}>
      {listening ? <MicOff size={size * 0.45} strokeWidth={2.4} /> : <Mic size={size * 0.45} strokeWidth={2.4} />}
    </button>
  );
}

// ─── Avatar (image OU initiales) ─────────────────────────────────
function Avatar({ profile, size = 48, ringColor, ringWidth = 2, className = '' }) {
  const url = profile?.avatar_url;
  const initial = (profile?.full_name || '?').charAt(0).toUpperCase();
  const fontSize = Math.round(size * 0.4);
  const style = {
    width: size, height: size,
    borderRadius: '50%',
    background: url ? C.surface2 : 'linear-gradient(145deg, #323848 0%, #171A23 70%)',
    color: C.text,
    fontWeight: 700,
    fontStretch: '122%',
    fontSize,
    border: ringColor ? `${ringWidth}px solid ${ringColor}` : 'none',
    overflow: 'hidden',
    flexShrink: 0,
  };
  if (url) {
    return (
      <div style={style} className={`flex items-center justify-center ${className}`}>
        <img src={url} alt={profile?.full_name || 'avatar'}
          loading="lazy" decoding="async"
          className="w-full h-full object-cover"
          onError={(e) => { e.currentTarget.style.display = 'none'; }} />
      </div>
    );
  }
  return (
    <div style={style} className={`flex items-center justify-center ${className}`}>
      {initial}
    </div>
  );
}

function IconButton({ icon: Icon, label, onClick, active, count }) {
  // L'icône respire directement sur la vidéo. Actif = icône pleine ; le cœur
  // aimé passe au rouge.
  const activeColor = Icon === Heart ? C.red : C.text;
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-1 gold-tap min-w-[44px]" aria-label={label}>
      <Icon size={28} strokeWidth={1.9}
        fill={active ? activeColor : 'transparent'}
        style={{ color: active ? activeColor : C.text, filter: 'drop-shadow(0 1px 4px rgba(0,0,0,0.6))' }}
        className={active && Icon === Heart ? 'heart-pop' : ''} />
      {count !== undefined && (
        <span className="text-xs font-semibold" style={{ color: C.text, textShadow: '0 1px 3px rgba(0,0,0,0.7)' }}>
          {count}
        </span>
      )}
    </button>
  );
}


// « Simple » ou « Joueur » ne veut rien dire seul : on ajoute le sport.
function posteLisible(x) {
  const sport = SPORTS.find(s => s.id === x?.sport)?.label;
  const poste = x?.position;
  if (!poste) return sport || null;
  return /^(simple|double|double mixte|joueur|centre)$/i.test(poste) && sport ? `${sport}, ${poste.toLowerCase()}` : poste;
}

// ─── Helper formatage compteurs ──────────────────────────────────
function formatCount(n) {
  if (!n) return '0';
  if (n >= 1000000) return (n / 1000000).toFixed(1).replace('.0', '') + 'M';
  if (n >= 1000) return (n / 1000).toFixed(1).replace('.0', '') + 'K';
  return String(n);
}

// ─── Helper âge calculé depuis date de naissance ────────────────
// Retourne l'âge calendaire (mis à jour automatiquement chaque année).
function computeAge(birthdate) {
  if (!birthdate) return null;
  const bd = new Date(birthdate);
  if (isNaN(bd.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - bd.getFullYear();
  const hasHadBirthday = (now.getMonth() > bd.getMonth()) ||
    (now.getMonth() === bd.getMonth() && now.getDate() >= bd.getDate());
  if (!hasHadBirthday) age -= 1;
  return age >= 0 ? age : null;
}

// Retourne la saison sportive courante au format "2025/2026"
// (basée sur le mois de début configuré : 8 = août, 9 = septembre)
function currentSeasonLabel(seasonStartMonth = 9) {
  const now = new Date();
  const m = now.getMonth() + 1;
  const y = now.getFullYear();
  const startYear = m >= seasonStartMonth ? y : y - 1;
  return `${startYear}/${startYear + 1}`;
}

// True si on est dans la fenêtre où l'utilisateur devrait penser à
// mettre à jour son club / saison / championnat (1er août → 15 septembre).
function isSeasonReminderWindow() {
  const now = new Date();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  return (m === 8) || (m === 9 && d <= 15);
}

// ─── Source vidéo ─────────────────────────────────────────────────
// Yatsai ne lit plus que les vidéos filmées ou importées dans l'app. Les
// liens YouTube ont été retirés : dans l'application iOS, YouTube refuse
// de jouer ses vidéos intégrées (« erreur 153 ») faute d'adresse https, et
// le contournement exigeait une page relais hébergée à part. Une vidéo
// sans fichier (un ancien lien YouTube) n'est simplement plus affichée.
function isUploadedVideo(data) {
  return !!data?.video_url;
}

function getVideoThumb(data) {
  return data?.thumbnail_url || null;
}

// Durée d'un fichier vidéo local, en secondes, lue dans ses métadonnées.
// Indépendante de l'extraction de la miniature : si celle-ci échoue, la durée
// reste indispensable — la base refuse une vidéo sans durée.
function lireDureeVideo(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.muted = true;
    let fini = false;
    const fin = (d) => {
      if (fini) return;
      fini = true;
      try { URL.revokeObjectURL(url); } catch { /* déjà libérée */ }
      resolve(d);
    };
    v.onloadedmetadata = () => {
      if (Number.isFinite(v.duration) && v.duration > 0) return fin(v.duration);
      // Certains fichiers — ceux qu'enregistre un navigateur, notamment —
      // n'annoncent pas leur durée : elle vaut Infinity. Demander une
      // position très lointaine oblige le lecteur à la calculer.
      v.ondurationchange = () => {
        if (Number.isFinite(v.duration) && v.duration > 0) fin(v.duration);
      };
      v.currentTime = Number.MAX_SAFE_INTEGER;
    };
    v.onerror = () => fin(null);
    setTimeout(() => fin(null), 8000);
    v.src = url;
  });
}

// Durée maximale d'une vidéo, en secondes. La base tolère 31 s une fois
// arrondi (un téléphone qui filme 30 s produit souvent 30,03 s).
const DUREE_MAX_VIDEO_S = 30;

// Extrait une frame d'un fichier vidéo local et retourne une image + un blob JPEG
async function extractFrameFromVideoFile(file, atTime = 0.5) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = 'anonymous';
    video.src = url;

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      try { URL.revokeObjectURL(url); } catch {}
    };

    video.onloadedmetadata = () => {
      // Position cible : milieu de la vidéo ou atTime (sec), borné
      const target = Math.min(Math.max(atTime, 0), Math.max(0.1, (video.duration || 1) - 0.1));
      const seek = () => {
        const canvas = document.createElement('canvas');
        const w = video.videoWidth || 640;
        const h = video.videoHeight || 360;
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d');
        try {
          ctx.drawImage(video, 0, 0, w, h);
        } catch (e) {
          cleanup(); reject(e); return;
        }
        canvas.toBlob((blob) => {
          if (!blob) { cleanup(); reject(new Error('toBlob a échoué')); return; }
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          const img = new Image();
          img.onload = () => {
            cleanup();
            resolve({ blob, dataUrl, img, width: w, height: h, duration: video.duration });
          };
          img.onerror = (e) => { cleanup(); reject(e); };
          img.src = dataUrl;
        }, 'image/jpeg', 0.82);
      };
      // Sur certains navigateurs il faut "play" + pause pour récupérer une frame
      video.onseeked = () => { seek(); video.onseeked = null; };
      try {
        video.currentTime = target;
      } catch {
        seek();
      }
    };
    video.onerror = (e) => { cleanup(); reject(e); };
  });
}

// ─── COMPOSANT pour afficher les vraies vidéos Supabase ──────────
// ─── Flèche de suivi du joueur (marquée manuellement par l'athlète) ───
// points = [{ t: secondes, x: 0..1, y: 0..1 }] en fraction du cadre vidéo.
// On interpole linéairement la position entre deux points marqués.
// Lissage CENTRÉ (moyenne mobile symétrique) : réduit le tremblement sans
// introduire de retard directionnel (contrairement à un EMA), car il utilise
// autant de points avant qu'après. La détection étant hors-ligne, on a les deux.
function smoothCentered(pts, win = 1, moveThresh = 0.05) {
  if (!pts || pts.length <= 2) return pts ? pts.slice() : [];
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)], next = pts[Math.min(pts.length - 1, i + 1)];
    // Mouvement local ample (course, SAUT, ACCROUPISSEMENT, changement de côté)
    // → on garde la position BRUTE pour ne pas gommer un vrai déplacement rapide.
    // Sinon (quasi-immobile) → on lisse le tremblement de la détection.
    if (Math.hypot(next.x - prev.x, next.y - prev.y) > moveThresh) {
      out.push({ t: pts[i].t, x: pts[i].x, y: pts[i].y });
      continue;
    }
    let sx = 0, sy = 0, n = 0;
    const lo = Math.max(0, i - win), hi = Math.min(pts.length - 1, i + win);
    for (let j = lo; j <= hi; j++) { sx += pts[j].x; sy += pts[j].y; n++; }
    out.push({ t: pts[i].t, x: sx / n, y: sy / n });
  }
  return out;
}

// Position AFFICHÉE de la flèche : anticipation adaptative + lissage One-Euro.
// Comme les points sont déjà enregistrés, on lit la position FUTURE (t + avance) :
// l'avance vaut ~la constante de temps du filtre (grande à basse vitesse / au
// démarrage d'une accélération, petite à grande vitesse), avec un léger surplus
// d'anticipation. Résultat : la flèche reste pile sur la tête, sans retard ni
// dépassement, que tu accélères, recules ou changes de côté.
// Avance fixe (s) qui compense le retard du lissage. Mesuré sur cinq tracés
// exacts : 0,03 s laisse moins de 2 px d'écart ; à 0,11 s, le marqueur
// courait 9 px devant le joueur, jusqu'à 20.
const TRACK_LEAD = 0.03;
function trackedDisplayPoint(pts, t, fx, fy, now) {
  // Avance CONSTANTE (pas adaptative) : on lit la position future, ce qui anticipe
  // et compense le retard du filtre, mais comme l'avance ne varie pas, la cible ne
  // saute jamais → mouvement parfaitement lisse. Le One-Euro assure la fluidité.
  const pred = interpTrackingPoint(pts, t + TRACK_LEAD);
  if (!pred) return null;
  return { x: fx.filter(pred.x, now), y: fy.filter(pred.y, now) };
}

// Filtre "One-Euro" : lissage ADAPTATIF à la vitesse. Au repos (vitesse faible)
// il lisse fort → supprime le tremblement. En mouvement rapide il lisse très peu
// → quasi aucun retard. Idéal pour coller la flèche à la tête sans saccade.
function createOneEuroFilter(minCutoff = 1.0, beta = 8, dCutoff = 1) {
  let xPrev = null, dxPrev = 0, tPrev = 0;
  const alpha = (cutoff, dt) => { const tau = 1 / (2 * Math.PI * cutoff); return 1 / (1 + tau / dt); };
  return {
    reset() { xPrev = null; dxPrev = 0; },
    filter(x, t) {
      if (xPrev === null || !(t > tPrev)) { xPrev = x; tPrev = t; dxPrev = 0; return x; }
      const dt = Math.max(1e-3, t - tPrev);
      const dx = (x - xPrev) / dt;
      const dxHat = dxPrev + alpha(dCutoff, dt) * (dx - dxPrev);
      const cutoff = minCutoff + beta * Math.abs(dxHat);
      const xHat = xPrev + alpha(cutoff, dt) * (x - xPrev);
      xPrev = xHat; dxPrev = dxHat; tPrev = t;
      return xHat;
    },
  };
}

// Interpolation Catmull-Rom : courbe LISSE passant par tous les points (continuité
// de vitesse aux jonctions → plus d'à-coups). Repli linéaire si trop peu de points.
function interpTrackingPoint(pts, t) {
  if (!pts || pts.length === 0) return null;
  if (pts.length === 1 || t <= pts[0].t) return { x: pts[0].x, y: pts[0].y };
  const last = pts[pts.length - 1];
  if (t >= last.t) return { x: last.x, y: last.y };
  let i = 0;
  for (; i < pts.length - 1; i++) { if (t >= pts[i].t && t <= pts[i + 1].t) break; }
  const p1 = pts[i], p2 = pts[i + 1];
  const p0 = pts[i - 1] || p1;
  const p3 = pts[i + 2] || p2;
  let f = (t - p1.t) / ((p2.t - p1.t) || 1);
  if (f < 0) f = 0; else if (f > 1) f = 1;
  const f2 = f * f, f3 = f2 * f;
  // Catmull-Rom uniforme
  const cr = (a, b, c, d) =>
    0.5 * (2 * b + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f2 + (-a + 3 * b - 3 * c + d) * f3);
  return { x: cr(p0.x, p1.x, p2.x, p3.x), y: cr(p0.y, p1.y, p2.y, p3.y) };
}

// Le halo au-dessus du joueur : suit currentTime en interpolant entre les
// points relevés à la publication. Conteneur parent `relative`.
// Les vidéos d'avant portent une forme (flèche, cercle) et une couleur : on
// ne les lit plus, tout le monde a le même halo — c'est ce qui le rend
// reconnaissable.
const LARGEUR_HALO = 0.115;   // part de la largeur affichée de la vidéo
const tailleHalo = (largeurVideo, echelle = 1) =>
  Math.round(Math.min(92, Math.max(34, largeurVideo * LARGEUR_HALO)) * (echelle > 0 ? echelle : 1));

function HaloJoueur({ size }) {
  return <div className="halo-flotte"><Halo size={size} vivant /></div>;
}

function VideoTrackingArrow({ videoRef, points, sizeScale = 1 }) {
  const arrowRef = useRef(null);
  const [largeur, setLargeur] = useState(390);
  const sorted = useMemo(
    () => (Array.isArray(points)
      ? points.filter(p => p && typeof p.t === 'number').slice().sort((a, b) => a.t - b.t)
      : []),
    [points]
  );
  useEffect(() => {
    if (sorted.length === 0) return;
    let raf, derniere = 0;
    const fx = createOneEuroFilter(), fy = createOneEuroFilter();
    const loop = () => {
      const v = videoRef.current, el = arrowRef.current;
      if (v && el && v.videoWidth && v.videoHeight) {
        const cw = v.clientWidth, ch = v.clientHeight;
        const scale = echelleVideo(v);
        const dW = v.videoWidth * scale, dH = v.videoHeight * scale;
        const oX = (cw - dW) / 2, oY = (ch - dH) / 2;
        if (Math.abs(dW - derniere) > 4) { derniere = dW; setLargeur(dW); }
        const disp = trackedDisplayPoint(sorted, v.currentTime || 0, fx, fy, performance.now() / 1000);
        if (disp) {
          el.style.display = 'block';
          el.style.left = `${oX + disp.x * dW}px`;
          el.style.top = `${oY + disp.y * dH}px`;
        } else {
          el.style.display = 'none';
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [sorted, videoRef]);

  if (sorted.length === 0) return null;
  return (
    <div ref={arrowRef} data-halo className="absolute pointer-events-none"
      style={{ display: 'none', transform: 'translate(-50%, -190%)', zIndex: 6 }}>
      <HaloJoueur size={tailleHalo(largeur, sizeScale)} />
    </div>
  );
}

// Échelle d'affichage d'une vidéo dans son cadre, selon qu'elle le remplit
// (« cover ») ou qu'elle y tient entière (« contain »).
function echelleVideo(v) {
  const x = v.clientWidth / v.videoWidth, y = v.clientHeight / v.videoHeight;
  return v.style.objectFit === 'cover' ? Math.max(x, y) : Math.min(x, y);
}

// Lecteur plein écran « paysage » maison (affiche la flèche de suivi, contrairement
// au lecteur natif d'iOS). S'oriente selon le téléphone :
//  - téléphone tenu en portrait : la vidéo est pivotée pour remplir en paysage
//    (l'utilisateur tourne son téléphone pour la voir à l'endroit) ;
//  - téléphone tourné (l'app passe en paysage) : affichage plein écran normal.
function LandscapePlayerOverlay({ src, poster, points, color, shape, sizeScale, startTime = 0, muted: initialMuted = false, onClose }) {
  const vidRef = useRef(null);
  const [muted, setMuted] = useState(initialMuted);
  const [paused, setPaused] = useState(false);
  const [portrait, setPortrait] = useState(true);

  useEffect(() => {
    const update = () => setPortrait(window.innerHeight >= window.innerWidth);
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  useEffect(() => {
    const v = vidRef.current;
    if (!v) return;
    v.muted = muted;
    try { if (startTime) v.currentTime = startTime; } catch {}
    v.play().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const togglePlay = () => {
    const v = vidRef.current;
    if (!v) return;
    if (v.paused) v.play().catch(() => {}); else v.pause();
  };
  const toggleMute = () => {
    const v = vidRef.current;
    const next = !muted;
    if (v) v.muted = next;
    setMuted(next);
  };

  // Scène contenant vidéo + flèche : pivotée à 90° si le téléphone est en portrait.
  const stageStyle = portrait
    ? { position: 'absolute', top: '50%', left: '50%', width: '100vh', height: '100vw',
        transform: 'translate(-50%, -50%) rotate(90deg)' }
    : { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' };

  return (
    <div className="fixed inset-0 z-[80]" style={{ backgroundColor: '#000' }}>
      <div style={stageStyle}>
        <video ref={vidRef} src={src} poster={poster || undefined}
          playsInline loop onClick={togglePlay}
          onPlay={() => setPaused(false)} onPause={() => setPaused(true)}
          className="absolute inset-0 w-full h-full"
          style={{ objectFit: 'contain', backgroundColor: '#000' }} />
        {/* La flèche est DANS la scène : elle pivote avec la vidéo et reste correcte
            une fois le téléphone tourné. */}
        <VideoTrackingArrow videoRef={vidRef} points={points} color={color} shape={shape} sizeScale={sizeScale} />
      </div>

      {/* Icône lecture quand en pause (repère écran) */}
      {paused && (
        <button onClick={togglePlay} aria-label="Lecture"
          className="absolute inset-0 flex items-center justify-center" style={{ zIndex: 5 }}>
          <div className="w-20 h-20 rounded-full flex items-center justify-center"
            style={{ backgroundColor: 'rgba(255,255,255,0.92)' }}>
            <Play size={32} fill={C.bg} stroke={C.bg} className="ml-1" />
          </div>
        </button>
      )}

      {/* Boutons (repère écran, toujours accessibles) */}
      <button onClick={onClose} aria-label="Fermer"
        className="absolute top-4 left-4 w-11 h-11 rounded-full flex items-center justify-center"
        style={{ zIndex: 10, backgroundColor: 'rgba(7,8,12,0.7)', backdropFilter: 'blur(10px)',
                 border: '1px solid rgba(255,255,255,0.2)' }}>
        <X size={22} style={{ color: '#fff' }} />
      </button>
      <button onClick={toggleMute} aria-label={muted ? 'Activer le son' : 'Couper le son'}
        className="absolute top-4 right-4 w-11 h-11 rounded-full flex items-center justify-center"
        style={{ zIndex: 10, backgroundColor: 'rgba(7,8,12,0.7)', backdropFilter: 'blur(10px)',
                 border: '1px solid rgba(255,255,255,0.2)' }}>
        {muted ? <VolumeX size={20} style={{ color: '#fff' }} /> : <Volume2 size={20} style={{ color: '#fff' }} />}
      </button>
      {portrait && (
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap"
          style={{ zIndex: 10, backgroundColor: 'rgba(7,8,12,0.7)', color: '#fff', backdropFilter: 'blur(10px)' }}>
          ↻ Tourne ton téléphone
        </div>
      )}
    </div>
  );
}

// Icône bascule plein écran / ajusté : un petit carré surmonté
// d'une flèche courbée dans le sens des aiguilles d'une montre.
function FitToggleIcon({ size = 18, color = '#fff' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
      stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true">
      {/* Cadre carré (l'écran de la vidéo) */}
      <rect x="6" y="10" width="12" height="10" rx="2.5" />
      {/* Flèche courbée au-dessus, sens des aiguilles d'une montre */}
      <path d="M7 6.8A6.4 6.4 0 0 1 17 6.6" />
      <polyline points="17 3.2 17 6.9 13.3 6.9" />
    </svg>
  );
}

function SupabaseVideoCard({ data, muted, onToggleMute, engagement, onLike, onOpenComments, onOpenShare,
                             isRecruiter, canBookmark, shortlistStatus, onAddShortlist, isOwnVideo, onSelectProfile,
                             onView, isSaved, onToggleSave, onContact }) {
  const viewedRef = useRef(false); // garantit 1 vue comptée par affichage de carte
  const markViewed = () => {
    if (viewedRef.current) return;
    viewedRef.current = true;
    onView?.(data.id);
  };
  const thumbnailUrl = getVideoThumb(data);

  const videoRef = useRef(null);
  const wrapRef = useRef(null);
  const isUpload = !!data.video_url;
  const [isPaused, setIsPaused] = useState(false);
  const [fsOpen, setFsOpen] = useState(false);   // lecteur plein écran paysage ouvert ?
  const [fsStart, setFsStart] = useState(0);      // instant de reprise en plein écran
  // Une vidéo verticale remplit l'écran ; une vidéo horizontale y tient
  // entière, et propose le plein écran.
  const [paysage, setPaysage] = useState(null);
  const [details, setDetails] = useState(false);

  // Lecture / pause automatique selon la visibilité (façon TikTok)
  useEffect(() => {
    if (!isUpload) return;
    const el = wrapRef.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      const e = entries[0];
      const v = videoRef.current;
      if (!v) return;
      if (e.isIntersecting && e.intersectionRatio >= 0.6) {
        v.play().then(() => setIsPaused(false)).catch(() => {});
        markViewed();
      } else {
        v.pause();
        try { v.currentTime = 0; } catch {}
      }
    }, { threshold: [0, 0.6, 1] });
    io.observe(el);
    return () => io.disconnect();
  }, [isUpload]);

  // Synchronise le son avec l'état global (muet par défaut)
  useEffect(() => {
    if (videoRef.current) videoRef.current.muted = muted;
  }, [muted]);

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) { v.play().catch(() => {}); setIsPaused(false); }
    else { v.pause(); setIsPaused(true); }
  };

  // Plein écran paysage : on ouvre notre lecteur maison (qui affiche la flèche de
  // suivi, contrairement au lecteur natif d'iOS). On mémorise l'instant courant
  // pour reprendre au même endroit, et on met la vidéo du feed en pause.
  const openFullscreen = () => {
    const v = videoRef.current;
    setFsStart(v?.currentTime || 0);
    v?.pause();
    setFsOpen(true);
  };
  const closeFullscreen = () => {
    setFsOpen(false);
    setTimeout(() => { videoRef.current?.play().catch(() => {}); }, 0);
  };

  const auteur = data.profiles || {};
  const authorName = auteur.full_name || 'Athlète';
  const age = computeAge(auteur.birthdate) ?? auteur.age;
  const stats = engagement || { likes: 0, comments: 0, shares: 0, likedByMe: false };
  const isShortlisted = !!shortlistStatus;
  // Une ligne sous le nom : tout ce qu'il faut pour situer le joueur.
  const identite = [posteLisible(data), age ? `${age} ans` : null, data.city || auteur.club].filter(Boolean).join(' · ');
  // Le contexte de l'action, montré seulement si on le demande.
  const contexte = [
    ['Sport', SPORTS.find(x => x.id === data.sport)?.label],
    ['Type', VIDEO_TYPE_LABELS[data.video_type]?.label],
    ['Club', auteur.club],
    ['Date', data.match_date ? new Date(data.match_date + 'T00:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : null],
    ['Adversaire', data.opponent_level],
  ].filter(([, v]) => v);

  return (
    <div className="relative h-screen snap-start flex flex-col"
      style={{ backgroundColor: '#000' }}>

      {/* Zone vidéo — lecture INTÉGRÉE dans la carte (façon TikTok, sans agrandissement) */}
      <div ref={wrapRef} className="relative flex-1 w-full overflow-hidden">
        {isUpload ? (
          <>
            {/* Vidéo uploadée : lecture auto en plein cadre, tap pour pause/lecture */}
            <video
              ref={videoRef}
              src={data.video_url}
              poster={thumbnailUrl || undefined}
              loop muted playsInline preload="metadata"
              onClick={togglePlay}
              onLoadedMetadata={(e) => setPaysage(e.currentTarget.videoWidth > e.currentTarget.videoHeight)}
              className="absolute inset-0 w-full h-full"
              style={{ objectFit: paysage === false ? 'cover' : 'contain', backgroundColor: '#000' }} />
            {/* Icône play affichée uniquement quand l'utilisateur a mis en pause */}
            {isPaused && (
              <button onClick={togglePlay} aria-label="Lecture"
                className="absolute inset-0 flex items-center justify-center">
                <div className="w-20 h-20 rounded-full flex items-center justify-center"
                  style={{ backgroundColor: 'rgba(255,255,255,0.92)' }}>
                  <Play size={32} fill={C.bg} stroke={C.bg} className="ml-1" />
                </div>
              </button>
            )}
          </>
        ) : (
          // Pas de fichier vidéo — un ancien lien YouTube. Le fil les écarte
          // déjà ; cette branche n'est qu'un filet de sécurité.
          <div className="absolute inset-0 flex items-center justify-center"
            style={{ backgroundColor: C.surface }}>
            <span className="text-sm" style={{ color: C.textDim }}>Vidéo indisponible</span>
          </div>
        )}

        {/* Overlay gradient (laisse passer les clics vers la vidéo) */}
        <div className="absolute inset-0 pointer-events-none"
          style={{ background: 'linear-gradient(to top, rgba(7,8,12,0.92) 0%, rgba(7,8,12,0.55) 22%, transparent 46%, transparent 82%, rgba(7,8,12,0.5) 100%)' }} />

        {/* Flèche de suivi du joueur (si l'athlète l'a marquée à la publication) */}
        {isUpload && <VideoTrackingArrow videoRef={videoRef} points={data.tracking_points} color={data.tracking_color} shape={data.tracking_shape} sizeScale={data.tracking_size} />}

        {/* Son, et plein écran pour les vidéos horizontales */}
        {isUpload && (
          <div className="absolute right-4 z-10 flex flex-col gap-2" style={{ top: 'max(104px, calc(env(safe-area-inset-top, 0px) + 72px))' }}>
            <button onClick={(e) => { e.stopPropagation(); onToggleMute?.(); }}
              aria-label={muted ? 'Activer le son' : 'Couper le son'}
              className="w-11 h-11 rounded-full flex items-center justify-center"
              style={{ backgroundColor: 'rgba(7,8,12,0.4)', backdropFilter: 'blur(14px)', color: C.text }}>
              {muted ? <VolumeX size={18} strokeWidth={2} /> : <Volume2 size={18} strokeWidth={2} />}
            </button>
            {paysage && (
              <button onClick={(e) => { e.stopPropagation(); openFullscreen(); }}
                aria-label="Plein écran paysage"
                className="w-11 h-11 rounded-full flex items-center justify-center"
                style={{ backgroundColor: 'rgba(7,8,12,0.4)', backdropFilter: 'blur(14px)' }}>
                <FitToggleIcon size={18} color={C.text} />
              </button>
            )}
          </div>
        )}
      </div>

      {/* À droite : ce qu'on peut faire de cette vidéo */}
      <div className="absolute right-3 z-10 flex flex-col gap-4" style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 116px)' }}>
        <IconButton icon={Heart} label="J'aime" active={stats.likedByMe}
          onClick={(e) => { e?.stopPropagation?.(); onLike?.(data.id); }}
          count={formatCount(stats.likes)} />
        <IconButton icon={MessageCircle} label="Commentaires"
          onClick={(e) => { e?.stopPropagation?.(); onOpenComments?.(data); }}
          count={formatCount(stats.comments)} />
        <IconButton icon={Share2} label="Partager"
          onClick={(e) => { e?.stopPropagation?.(); onOpenShare?.(data); }} />
        {/* Garder : un seul geste. Pour un recruteur c'est sa sélection,
            pour les autres une vidéo mise de côté. */}
        {isRecruiter && !isOwnVideo ? (
          <IconButton icon={Bookmark} label={isShortlisted ? 'Dans ma sélection' : 'Ajouter à ma sélection'} active={isShortlisted}
            onClick={(e) => { e?.stopPropagation?.(); onAddShortlist?.(data); }} />
        ) : canBookmark && !isOwnVideo ? (
          <IconButton icon={Bookmark} label="Enregistrer" active={isSaved}
            onClick={(e) => { e?.stopPropagation?.(); onToggleSave?.(data.id); }} />
        ) : null}
      </div>

      {/* En bas : qui, en deux lignes. Le reste se déplie. */}
      <div className="absolute left-5 right-20 z-10 fade-in" style={{ bottom: 'calc(env(safe-area-inset-bottom, 0px) + 116px)' }}>
        <button onClick={(e) => { e.stopPropagation(); if (data.profiles) onSelectProfile?.(data.profiles); }}
          aria-label={`Voir le profil de ${authorName}`} className="flex items-center gap-3 text-left max-w-full">
          <Avatar profile={auteur} size={46} />
          <span className="min-w-0">
            <span className="flex items-center gap-1.5">
              <span className="etendu text-[19px] font-extrabold leading-tight truncate" style={{ color: C.text }}>{authorName}</span>
              {auteur.verified && <BadgeCheck size={17} fill={C.gold} stroke={C.bg} strokeWidth={2.4} className="flex-shrink-0" />}
            </span>
            {identite && <span className="block text-sm truncate" style={{ color: 'rgba(255,255,255,0.82)' }}>{identite}</span>}
          </span>
        </button>

        <button onClick={(e) => { e.stopPropagation(); setDetails(d => !d); }} aria-expanded={details}
          className="mt-3 flex items-center gap-1.5 text-left max-w-full text-sm" style={{ color: C.text }}>
          <span className="truncate">{data.title}</span>
          <ChevronDown size={16} strokeWidth={2.2} className="flex-shrink-0"
            style={{ color: C.textDim, transform: details ? 'none' : 'rotate(180deg)', transition: 'transform .2s ease' }} />
        </button>
        {details && (
          <div className="mt-2 rounded-xl p-3.5 fade-in" style={{ backgroundColor: 'rgba(7,8,12,0.55)', backdropFilter: 'blur(18px)' }}>
            {data.description && <p className="text-[13px] leading-snug mb-2.5 line-clamp-3" style={{ color: C.text }}>{data.description}</p>}
            <dl className="grid gap-x-4 gap-y-1 text-[13px]" style={{ gridTemplateColumns: 'auto 1fr' }}>
              {contexte.map(([nom, valeur]) => (
                <React.Fragment key={nom}>
                  <dt style={{ color: C.textDim }}>{nom}</dt>
                  <dd className="truncate" style={{ color: C.text }}>{valeur}</dd>
                </React.Fragment>
              ))}
            </dl>
          </div>
        )}

        {isRecruiter && !isOwnVideo && onContact && (
          <button onClick={(e) => { e.stopPropagation(); onContact(data.profiles); }}
            className="gold-tap mt-4 h-11 px-5 rounded-full text-sm font-bold inline-flex items-center gap-2"
            style={{ backgroundColor: C.text, color: C.bg }}>
            <MessageCircle size={16} strokeWidth={2.3} /> Contacter
          </button>
        )}
      </div>

      {/* Lecteur plein écran paysage maison (affiche la flèche de suivi) */}
      {fsOpen && isUpload && (
        <LandscapePlayerOverlay
          src={data.video_url}
          poster={thumbnailUrl}
          points={data.tracking_points}
          color={data.tracking_color}
          shape={data.tracking_shape}
          sizeScale={data.tracking_size}
          startTime={fsStart}
          muted={muted}
          onClose={closeFullscreen}
        />
      )}
    </div>
  );
}

// ─── LECTEUR VIDÉO en overlay ─────────────────────────────────────
function LecteurVideo({ video, onClose }) {
  const isUpload = !!video.video_url;
  const vidRef = useRef(null);

  return (
    // Au-dessus de la recherche (z-70) et des profils (z-90), d'où on le
    // lance : en z-60, une vidéo ouverte depuis la recherche s'affichait
    // derrière elle.
    <div className="fixed inset-0 z-[92] flex flex-col"
      style={{ backgroundColor: '#000' }}>

      {/* Header avec bouton fermer */}
      <div className="flex items-center justify-between px-4 py-3"
        style={{ backgroundColor: C.bg }}>
        <button onClick={onClose}
          className="w-10 h-10 rounded-full flex items-center justify-center"
          style={{ backgroundColor: C.surface }}>
          <X size={20} style={{ color: C.text }} />
        </button>
        <div className="text-sm font-semibold truncate flex-1 mx-3 text-center" style={{ color: C.text }}>
          {video.title}
        </div>
        <div className="w-10" />
      </div>

      {/* Lecteur */}
      <div className="flex-1 flex items-center justify-center relative">
        {isUpload ? (
          <video
            ref={vidRef}
            src={video.video_url}
            poster={video.thumbnail_url || undefined}
            controls
            autoPlay
            playsInline
            className="w-full h-full"
            style={{ backgroundColor: '#000', objectFit: 'contain' }}
          />
        ) : (
          <div style={{ color: C.textDim }}>Vidéo introuvable</div>
        )}
        {/* Flèche de suivi du joueur */}
        {isUpload && <VideoTrackingArrow videoRef={vidRef} points={video.tracking_points} color={video.tracking_color} shape={video.tracking_shape} sizeScale={video.tracking_size} />}
      </div>
    </div>
  );
}

// ─── COMMENTAIRES MODAL ─────────────────────────────────────────
function CommentsModal({ video, currentUserId, onClose, onAdd, onDelete, onReport }) {
  const [comments, setComments] = useState([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);

  useEffect(() => {
    let cancel = false;
    (async () => {
      const { data, error } = await supabase
        .from('comments')
        .select('*, profiles!comments_user_id_fkey(id, full_name, is_recruiter, avatar_url, level, sport)')
        .eq('video_id', video.id)
        .order('created_at', { ascending: false });
      if (cancel) return;
      if (error) console.error('Erreur chargement commentaires:', error);
      setComments(data || []);
      setLoading(false);
    })();
    return () => { cancel = true; };
  }, [video.id]);

  // Realtime : si un profil change (nom, avatar, niveau…), patcher les commentaires affichés
  useEffect(() => {
    const channel = supabase
      .channel(`comments-profiles-${video.id}`)
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles' },
        (payload) => {
          const updated = payload.new;
          if (!updated?.id) return;
          setComments(prev => prev.map(c =>
            c.profiles?.id === updated.id
              ? { ...c, profiles: { ...c.profiles, ...updated } }
              : c
          ));
        })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [video.id]);

  const handlePost = async () => {
    if (!draft.trim() || posting) return;
    setPosting(true);
    const newComment = await onAdd(video.id, draft);
    setPosting(false);
    if (newComment) {
      setComments(prev => [newComment, ...prev]);
      setDraft('');
    }
  };

  const handleDelete = async (commentId) => {
    const ok = await onDelete(video.id, commentId);
    if (ok) setComments(prev => prev.filter(c => c.id !== commentId));
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
      onClick={onClose}>
      <div className="w-full rounded-t-2xl flex flex-col"
        style={{ backgroundColor: C.bg, height: '75dvh', border: `1px solid ${C.border}` }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b"
          style={{ borderColor: C.border }}>
          <div>
            <div className="text-base font-extrabold" style={{ color: C.text }}>Commentaires</div>
            <div className="text-[11px]" style={{ color: C.textDim }}>{comments.length} commentaire{comments.length > 1 ? 's' : ''}</div>
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-full flex items-center justify-center"
            style={{ backgroundColor: C.surface }}>
            <X size={16} style={{ color: C.text }} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 size={20} className="animate-spin" style={{ color: C.textDim }} />
            </div>
          ) : comments.length === 0 ? (
            <div className="text-center py-12">
              <MessageCircle size={32} style={{ color: C.textMute }} className="mx-auto mb-2" />
              <p className="text-sm" style={{ color: C.textDim }}>Aucun commentaire pour l'instant</p>
              <p className="text-xs mt-1" style={{ color: C.textMute }}>Sois le premier à réagir !</p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {comments.map(c => {
                const isMine = c.user_id === currentUserId;
                const author = c.profiles?.full_name || 'Utilisateur';
                return (
                  <div key={c.id} className="flex gap-2.5">
                    <Avatar profile={c.profiles} size={36} />
                    <div className="flex-1 min-w-0">
                      <div className="rounded-xl px-3 py-2"
                        style={{ backgroundColor: C.surface }}>
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span className="text-xs font-bold" style={{ color: C.text }}>{author}</span>
                          {c.profiles?.is_recruiter && (
                            <span className="px-1.5 py-0.5 rounded-full text-[11px] font-semibold"
                              style={{ backgroundColor: C.surface2, color: C.textDim }}>Recruteur</span>
                          )}
                        </div>
                        <p className="text-sm leading-relaxed" style={{ color: C.text }}>{c.body}</p>
                      </div>
                      <div className="flex items-center gap-3 mt-1 px-1">
                        <span className="text-[11px]" style={{ color: C.textMute }}>
                          {new Date(c.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        </span>
                        {isMine ? (
                          <button onClick={() => handleDelete(c.id)}
                            className="text-[11px]" style={{ color: C.red }}>
                            Supprimer
                          </button>
                        ) : (
                          <button onClick={() => onReport?.('comment', c.id, c.body)}
                            className="text-[11px] inline-flex items-center gap-1" style={{ color: C.textDim }}>
                            <Flag size={10} /> Signaler
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t flex gap-2" style={{ borderColor: C.border }}>
          <input type="text" value={draft} onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handlePost(); }}
            placeholder="Ajouter un commentaire…" maxLength={500} disabled={posting}
            className="flex-1 px-3.5 py-2.5 rounded-xl text-sm outline-none"
            style={{ backgroundColor: C.surface, color: C.text }} />
          <button onClick={handlePost} disabled={!draft.trim() || posting}
            className="w-11 h-11 rounded-full flex items-center justify-center"
            style={{
              backgroundColor: draft.trim() && !posting ? C.text : C.surface,
              color: draft.trim() && !posting ? C.bg : 'rgba(7,8,12,0.4)',
            }}>
            {posting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} strokeWidth={2.4} />}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── PARTAGE MODAL ──────────────────────────────────────────────
function ShareModal({ video, currentUserId, onClose, onShare, isOwnVideo, onReport }) {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sentTo, setSentTo] = useState(new Set());
  const [copyState, setCopyState] = useState('idle'); // 'idle' | 'success' | 'failed'

  useEffect(() => {
    let cancel = false;
    (async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, is_recruiter, avatar_url')
        .neq('id', currentUserId)
        .order('full_name');
      if (cancel) return;
      if (error) console.error('Erreur chargement contacts:', error);
      setContacts(data || []);
      setLoading(false);
    })();
    return () => { cancel = true; };
  }, [currentUserId]);

  // Fallback de copie compatible iframe / contexte non sécurisé
  const copyToClipboardFallback = (text) => {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '0';
      ta.style.left = '0';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      console.error('Fallback copy failed:', e);
      return false;
    }
  };

  const handleNativeShare = async () => {
    // Lien partageable : l'URL publique de la vidéo
    const url = video.video_url;
    const title = video.title;
    const text = `Regarde cette vidéo sur Yatsai : ${title}`;

    // 1) Web Share API (mobile principalement)
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        await onShare(video.id, 'external', null);
        return;
      } catch (e) {
        if (e.name === 'AbortError') return; // user a annulé
        console.warn('Web Share échec, fallback clipboard:', e);
      }
    }

    // 2) Clipboard API moderne (HTTPS / localhost)
    let copied = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(url);
        copied = true;
      } catch (e) {
        console.warn('Clipboard API échec:', e);
      }
    }

    // 3) Fallback execCommand (vieux navigateurs, iframes restreints)
    if (!copied) copied = copyToClipboardFallback(url);

    if (copied) {
      await onShare(video.id, 'external', null);
      setCopyState('success');
      setTimeout(() => setCopyState('idle'), 2500);
    } else {
      setCopyState('failed');
    }
  };

  const sendToContact = async (contactId) => {
    if (sentTo.has(contactId)) return;
    const { error } = await supabase.from('messages').insert({
      sender_id: currentUserId,
      receiver_id: contactId,
      content: `Regarde cette vidéo : "${video.title}"`,
      video_id: video.id,
    });
    if (error) { console.error('Erreur envoi message:', error); return; }
    await onShare(video.id, 'internal', contactId);
    setSentTo(prev => new Set(prev).add(contactId));
  };

  const filtered = contacts.filter(c =>
    !search || (c.full_name || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-[70] flex items-end" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
      onClick={onClose}>
      <div className="w-full rounded-t-2xl flex flex-col"
        style={{ backgroundColor: C.bg, height: '75dvh', border: `1px solid ${C.border}` }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b"
          style={{ borderColor: C.border }}>
          <div className="text-base font-extrabold" style={{ color: C.text }}>Partager</div>
          <button onClick={onClose} className="w-9 h-9 rounded-full flex items-center justify-center"
            style={{ backgroundColor: C.surface }}>
            <X size={16} style={{ color: C.text }} />
          </button>
        </div>

        <div className="px-4 pt-3 pb-2">
          <button onClick={handleNativeShare}
            className="w-full py-3 rounded-xl flex items-center justify-center gap-2 font-semibold text-sm transition-colors"
            style={{
              backgroundColor: copyState === 'success' ? C.green : copyState === 'failed' ? C.red : C.gold,
              color: copyState === 'idle' ? C.bg : C.text,
            }}>
            <Share2 size={16} strokeWidth={2.4} />
            {copyState === 'success' ? 'Lien copié'
              : copyState === 'failed' ? 'Copie bloquée'
              : (typeof navigator !== 'undefined' && navigator.share ? 'Partager via…' : 'Copier le lien')}
          </button>

          {copyState === 'failed' && (
            <div className="mt-2 fade-in">
              <p className="text-[11px] mb-1.5" style={{ color: C.textDim }}>
                Sélectionne et copie le lien manuellement :
              </p>
              <input type="text" readOnly value={video.video_url || ''}
                onFocus={(e) => e.target.select()}
                className="w-full px-3 py-2 rounded-lg text-xs outline-none font-mono"
                style={{ backgroundColor: C.surface, color: C.textDim, border: `1px solid ${C.borderGold}` }} />
            </div>
          )}
        </div>

        {/* Signaler — déplacé ici depuis la colonne d'actions, où il occupait
            une place permanente pour une action rare. La feuille de partage
            regroupe déjà ce qui n'est pas de l'engagement. */}
        {!isOwnVideo && onReport && (
          <div className="px-4 pt-1 pb-2">
            <button onClick={() => { onClose?.(); onReport('video', video.id, video.title); }}
              className="w-full py-2.5 rounded-xl flex items-center justify-center gap-2 text-xs font-semibold"
              style={{ backgroundColor: 'transparent', color: C.textDim, border: `1px solid ${C.border}` }}>
              <Flag size={13} strokeWidth={2.2} />
              Signaler cette vidéo
            </button>
          </div>
        )}

        <div className="px-4 mt-2">
          <div className="text-[13px] font-semibold mb-2" style={{ color: C.textDim }}>
            Envoyer à un contact
          </div>
          <div className="relative mb-2">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: C.textMute }} />
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher…"
              className="w-full pl-9 pr-3 py-2 rounded-lg text-sm outline-none"
              style={{ backgroundColor: C.surface, color: C.text }} />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-4">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 size={20} className="animate-spin" style={{ color: C.textDim }} />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-8 text-sm" style={{ color: C.textDim }}>
              Aucun contact trouvé
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              {filtered.map(c => {
                const sent = sentTo.has(c.id);
                return (
                  <button key={c.id} onClick={() => sendToContact(c.id)} disabled={sent}
                    className="flex items-center gap-3 p-2 rounded-lg text-left"
                    style={{ backgroundColor: C.surface, opacity: sent ? 0.6 : 1 }}>
                    <Avatar profile={c} size={40} />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold truncate" style={{ color: C.text }}>
                        {c.full_name || 'Utilisateur'}
                      </div>
                      {c.is_recruiter && (
                        <div className="text-[11px]" style={{ color: C.textDim }}>Recruteur</div>
                      )}
                    </div>
                    <span className="text-xs font-bold" style={{ color: sent ? C.green : C.gold }}>
                      {sent ? 'Envoyé' : 'Envoyer'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


function FeedView({ videos, onView,
                    engagement, currentUserId, isRecruiter, canBookmark, dbShortlist,
                    onLike, onAddComment, onDeleteComment, onShare,
                    onAddToShortlist, onSelectProfile, onContact, onReport,
                    onOpenNotifications, notifUnreadCount,
                    savedVideoIds, onToggleSaveVideo,
                    onChargerSuite, feedTermine,
                    nouvellesVideos, onRechargerFeed }) {
  const [muted, setMuted] = useState(true);      // son global du feed (muet par défaut)
  const [commentsVideo, setCommentsVideo] = useState(null);
  const [shareVideo, setShareVideo] = useState(null);

  // Charge la page suivante quand la dernière vidéo entre dans l'écran.
  // Un observateur plutôt qu'un gestionnaire de défilement : le fil défile
  // par à-coups (scroll-snap) et un handler se déclencherait en rafale.
  const sentinelleRef = useRef(null);
  // `onChargerSuite` est recréée à chaque rendu du parent ; la mettre en
  // dépendance ferait défaire et refaire l'observateur à chaque rendu. On
  // garde la dernière version dans une référence, et l'observateur ne se
  // reconstruit que lorsque la liste change vraiment.
  const chargerSuiteRef = useRef(onChargerSuite);
  // Mise à jour après le rendu, pas pendant : écrire dans une référence
  // au fil du rendu rend celui-ci impur.
  useEffect(() => { chargerSuiteRef.current = onChargerSuite; });
  useEffect(() => {
    const cible = sentinelleRef.current;
    if (!cible || feedTermine) return;
    const obs = new IntersectionObserver(
      (entrees) => { if (entrees.some(e => e.isIntersecting)) chargerSuiteRef.current?.(); },
      { rootMargin: '600px' },   // anticiper, pour que le fil ne se vide jamais
    );
    obs.observe(cible);
    return () => obs.disconnect();
  }, [feedTermine, videos.length]);

  const isEmpty = !videos || videos.length === 0;

  return (
    <>
      {/* En haut : le nom, et la cloche. La recherche a son onglet. */}
      <div className="fixed left-0 right-0 top-0 z-20 px-5 flex items-center justify-between pointer-events-none"
        style={{ paddingTop: 'max(44px, calc(env(safe-area-inset-top, 0px) + 10px))' }}>
        <Logo size={23} />
        <button onClick={onOpenNotifications} aria-label="Notifications"
          className="pointer-events-auto w-11 h-11 -mr-1 rounded-full flex items-center justify-center relative"
          style={{ backgroundColor: 'rgba(7,8,12,0.4)', backdropFilter: 'blur(14px)' }}>
          <Bell size={19} style={{ color: C.text }} strokeWidth={2} />
          {notifUnreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 rounded-full text-[11px] font-bold flex items-center justify-center px-1"
              style={{ backgroundColor: C.red, color: C.text }}>
              {notifUnreadCount > 9 ? '9+' : notifUnreadCount}
            </span>
          )}
        </button>
      </div>

      {isEmpty ? (
        <div className="flex flex-col items-center justify-center px-6"
          style={{ backgroundColor: C.bg, height: '100dvh' }}>
          <Halo size={96} vivant className="mb-7" />
          <h2 className="text-xl font-extrabold mb-2 text-center" style={{ color: C.text }}>
            Aucune vidéo encore
          </h2>
          <p className="text-sm text-center" style={{ color: C.textDim }}>
            Le fil se remplit dès la première publication.
          </p>
        </div>
      ) : (
        <div className="overflow-y-auto snap-y snap-mandatory scrollbar-none"
          style={{ height: '100dvh', backgroundColor: '#000' }}>
          {videos.map(v => {
            const slStatus = dbShortlist?.get(v.user_id)?.status;
            return (
              <SupabaseVideoCard key={v.id} data={v}
                muted={muted} onToggleMute={() => setMuted(m => !m)}
                engagement={engagement?.[v.id]}
                onLike={onLike}
                onOpenComments={setCommentsVideo}
                onOpenShare={setShareVideo}
                isRecruiter={isRecruiter}
                canBookmark={canBookmark}
                shortlistStatus={slStatus}
                onAddShortlist={(vid) => onAddToShortlist?.(vid)}
                isOwnVideo={v.user_id === currentUserId}
                onSelectProfile={onSelectProfile}
                onContact={onContact}
                onView={onView}
                isSaved={savedVideoIds?.has(v.id)}
                onToggleSave={onToggleSaveVideo} />
            );
          })}

          {/* Repère de fin de liste : c'est son entrée à l'écran qui
              déclenche le chargement de la page suivante. */}
          {!feedTermine && (
            <div ref={sentinelleRef} className="flex items-center justify-center py-6"
              style={{ backgroundColor: '#000' }}>
              <Loader2 size={18} className="animate-spin" style={{ color: 'rgba(255,255,255,0.4)' }} />
            </div>
          )}
          {feedTermine && videos.length > 0 && (
            <div className="text-center text-[11px] py-6" style={{ color: 'rgba(255,255,255,0.35)' }}>
              Tu as tout vu.
            </div>
          )}
        </div>
      )}

      {/* Nouvelles vidéos publiées pendant la lecture. Auparavant, chaque
          publication rechargeait tout le catalogue chez tout le monde ;
          on propose désormais, au lieu d'imposer. */}
      {nouvellesVideos > 0 && (
        <button onClick={() => { onRechargerFeed?.(); window.scrollTo?.({ top: 0 }); }}
          className="fixed top-24 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-full text-xs font-bold shadow-lg"
          style={{ backgroundColor: 'rgba(255,255,255,0.94)', color: C.bg }}>
          ↑ {nouvellesVideos} nouvelle{nouvellesVideos > 1 ? 's' : ''} vidéo{nouvellesVideos > 1 ? 's' : ''}
        </button>
      )}

      {/* Plus d'overlay plein écran : la vidéo se lit directement dans chaque carte */}

      {commentsVideo && (
        <CommentsModal video={commentsVideo} currentUserId={currentUserId}
          onClose={() => setCommentsVideo(null)}
          onAdd={onAddComment} onDelete={onDeleteComment} onReport={onReport} />
      )}

      {shareVideo && (
        <ShareModal video={shareVideo} currentUserId={currentUserId}
          onClose={() => setShareVideo(null)}
          onShare={onShare}
          isOwnVideo={shareVideo.user_id === currentUserId}
          onReport={onReport} />
      )}
    </>
  );
}

// Cache du modèle de détection de personnes COCO-SSD (lazy load) — sert au suivi
// automatique de la tête du joueur.
let _cocoPromise = null;
function loadCocoOnce() {
  if (_cocoPromise) return _cocoPromise;
  _cocoPromise = (async () => {
    const tf = await import('@tensorflow/tfjs');
    try { await tf.setBackend('webgl'); } catch {}
    await tf.ready();
    const cocoSsd = await import('@tensorflow-models/coco-ssd');
    // Le modèle est livré avec l'app (public/modele) : le halo marche sans réseau.
    return await cocoSsd.load({ base: 'lite_mobilenet_v2', modelUrl: new URL(`${import.meta.env.BASE_URL}modele/model.json`, document.baseURI).href });
  })();
  _cocoPromise.catch(() => { _cocoPromise = null; }); // un échec ne condamne pas les essais suivants
  return _cocoPromise;
}

// Place une vidéo à un instant précis et attend que la frame soit prête.
function seekVideoTo(v, t) {
  return new Promise((resolve) => {
    const target = Math.max(0, Math.min(t, (v.duration || 0) - 0.001));
    if (Math.abs((v.currentTime || 0) - target) < 0.001) { resolve(); return; }
    const onSeeked = () => { v.removeEventListener('seeked', onSeeked); resolve(); };
    v.addEventListener('seeked', onSeeked);
    try { v.currentTime = target; } catch { v.removeEventListener('seeked', onSeeked); resolve(); }
  });
}


// ═══ PUBLISH (avec tracker conservé) ══════════════════════════════
// ─── PUBLISH (vidéo filmée ou importée) ──────────────────────────
// Éditeur de flèche de suivi (avant publication) : l'athlète met la vidéo en
// pause et tape sur sa tête à plusieurs moments. La flèche suit en interpolant.
// Extrait un patch (modèle) centré sur (cx,cy) dans une frame en niveaux de gris.
function extractTemplate(frame, cx, cy, tw, th) {
  const { rgba, w, h } = frame;
  const out = new Float32Array(tw * th * 3);
  const x0 = cx - (tw >> 1), y0 = cy - (th >> 1);
  let o = 0;
  for (let j = 0; j < th; j++) {
    const sy = Math.min(h - 1, Math.max(0, y0 + j));
    for (let i = 0; i < tw; i++) {
      const sx = Math.min(w - 1, Math.max(0, x0 + i));
      const p = (sy * w + sx) * 4;
      out[o++] = rgba[p]; out[o++] = rgba[p + 1]; out[o++] = rgba[p + 2];
    }
  }
  return out;
}

// Cherche le modèle autour de (cx,cy) dans un rayon R (SAD, sortie anticipée).
function matchTemplate(frame, tmpl, tw, th, cx, cy, R) {
  const { rgba, w, h } = frame;
  let best = Infinity, bx = cx, by = cy;
  const hw = tw >> 1, hh = th >> 1;
  for (let dy = -R; dy <= R; dy++) {
    const ncy = cy + dy;
    if (ncy - hh < 0 || ncy + hh >= h) continue;
    for (let dx = -R; dx <= R; dx++) {
      const ncx = cx + dx;
      if (ncx - hw < 0 || ncx + hw >= w) continue;
      let sad = 0, ti = 0;
      for (let j = 0; j < th && sad < best; j++) {
        let p = ((ncy - hh + j) * w + (ncx - hw)) * 4;
        for (let i = 0; i < tw; i++) {
          let d = rgba[p] - tmpl[ti]; sad += d < 0 ? -d : d;
          d = rgba[p + 1] - tmpl[ti + 1]; sad += d < 0 ? -d : d;
          d = rgba[p + 2] - tmpl[ti + 2]; sad += d < 0 ? -d : d;
          p += 4; ti += 3;
        }
      }
      if (sad < best) { best = sad; bx = ncx; by = ncy; }
    }
  }
  return { x: bx, y: by, score: best / (tw * th * 3) };
}

// Éditeur de flèche avec SUIVI AUTOMATIQUE : un clic sur la tête du joueur, la
// vidéo joue et la flèche suit le joueur (analyse d'image image par image).
function PlayerTrackingEditor({ src, points, onChange }) {
  const vref = useRef(null);
  const arrowRef = useRef(null);
  const canvasRef = useRef(null);
  const pointsRef = useRef(points || []);
  const trackRef = useRef({ active: false });
  const [tracking, setTracking] = useState(false);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef({ active: false, lastRecT: -1 });
  const [cur, setCur] = useState(0);
  const [format, setFormat] = useState(16 / 9);          // largeur / hauteur de la vidéo
  const [largeurVue, setLargeurVue] = useState(300);     // largeur affichée, pour la taille du halo
  const [dur, setDur] = useState(0);
  const [warn, setWarn] = useState('');
  const [analyzing, setAnalyzing] = useState(false);   // analyse IA de la tête en cours
  const [progress, setProgress] = useState(0);
  const analyzeRef = useRef(false);
  const imagesRef = useRef([]);     // personnes vues image par image : analysées une seule fois
  const touchesRef = useRef([]);    // endroits où l'athlète s'est touché
  const manuelRef = useRef([]);     // trajet guidé au doigt, prioritaire
  useEffect(() => { imagesRef.current = []; touchesRef.current = []; manuelRef.current = []; }, [src]);

  const AW = 300;          // largeur d'analyse (plus fin = meilleur suivi)
  const TW = 30, TH = 30;  // taille du modèle (couleur)
  const SEARCH = 24;       // rayon de recherche
  const ADAPT = 26;        // seuil d'adaptation du modèle (score SAD par px)

  // Garde pointsRef synchro quand on n'édite pas (ni glissement, ni suivi auto)
  useEffect(() => {
    if (!trackRef.current.active && !dragRef.current.dragging) pointsRef.current = (points || []).slice();
  }, [points]);

  // Aperçu temps réel de la flèche — lit pointsRef (ref) : la boucle ne redémarre
  // jamais (aucune saccade). Pendant le glissement, c'est le doigt qui pilote.
  useEffect(() => {
    let raf;
    const fx = createOneEuroFilter(), fy = createOneEuroFilter();
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (dragRef.current.dragging) { fx.reset(); fy.reset(); return; } // le doigt pilote directement
      const v = vref.current, el = arrowRef.current;
      if (v && el && v.videoWidth && v.videoHeight) {
        const cw = v.clientWidth, ch = v.clientHeight;
        const scale = Math.min(cw / v.videoWidth, ch / v.videoHeight);
        const dW = v.videoWidth * scale, dH = v.videoHeight * scale;
        const oX = (cw - dW) / 2, oY = (ch - dH) / 2;
        const disp = trackedDisplayPoint(pointsRef.current, v.currentTime || 0, fx, fy, performance.now() / 1000);
        if (disp) {
          el.style.display = 'block';
          el.style.left = `${oX + disp.x * dW}px`;
          el.style.top = `${oY + disp.y * dH}px`;
        } else el.style.display = 'none';
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Capture la frame courante en niveaux de gris (null si pas prêt, 'tainted' si CORS)
  const grabFrame = () => {
    const v = vref.current, c = canvasRef.current;
    if (!v || !c || !v.videoWidth) return null;
    const ah = Math.max(1, Math.round(AW * v.videoHeight / v.videoWidth));
    if (c.width !== AW) { c.width = AW; c.height = ah; }
    const ctx = c.getContext('2d', { willReadFrequently: true });
    try {
      ctx.drawImage(v, 0, 0, AW, ah);
      const rgba = ctx.getImageData(0, 0, AW, ah).data;
      return { rgba, w: AW, h: ah };
    } catch { return 'tainted'; }
  };

  const stopTrack = () => {
    const st = trackRef.current;
    st.active = false;
    if (st.raf) cancelAnimationFrame(st.raf);
    const v = vref.current; if (v) v.pause();
    setTracking(false);
  };

  const pushPoint = (t, x, y) => {
    pointsRef.current = [...pointsRef.current, { t, x, y }];
    onChange(pointsRef.current.slice());
  };

  // Démarre le suivi auto à partir du point (fraction fx,fy) et du temps courant
  const startTrack = (fx, fy) => {
    const v = vref.current; if (!v || !v.videoWidth) return;
    const frame = grabFrame();
    if (frame === 'tainted') {
      setWarn('Le suivi automatique ne marche pas sur cette vidéo : glisse ton doigt pour te suivre.');
      const t = v.currentTime || 0;
      pointsRef.current = [...pointsRef.current.filter(p => Math.abs(p.t - t) > 0.25), { t, x: fx, y: fy }].sort((a, b) => a.t - b.t);
      onChange(pointsRef.current.slice());
      return;
    }
    if (!frame) return;
    setWarn('');
    const cx = Math.round(fx * frame.w), cy = Math.round(fy * frame.h);
    const tmpl = extractTemplate(frame, cx, cy, TW, TH);
    const t0 = v.currentTime || 0;
    pointsRef.current = [...pointsRef.current.filter(p => p.t < t0 - 0.01), { t: t0, x: fx, y: fy }].sort((a, b) => a.t - b.t);
    onChange(pointsRef.current.slice());
    trackRef.current = { active: true, template: tmpl, lastX: cx, lastY: cy, lastRecT: t0, raf: 0 };
    setTracking(true);
    v.play().catch(() => {});
    const loop = () => {
      const st = trackRef.current;
      if (!st.active) return;
      const f = grabFrame();
      if (f && f !== 'tainted') {
        const m = matchTemplate(f, st.template, TW, TH, st.lastX, st.lastY, SEARCH);
        if (m) {
          st.lastX = m.x; st.lastY = m.y;
          // Modèle adaptatif : suit l'évolution d'apparence du joueur quand la
          // correspondance est bonne (sinon on garde le modèle pour éviter la dérive).
          if (m.score < ADAPT) {
            const np = extractTemplate(f, m.x, m.y, TW, TH);
            const tp = st.template;
            for (let k = 0; k < tp.length; k++) tp[k] = tp[k] * 0.85 + np[k] * 0.15;
          }
          const t = v.currentTime || 0;
          if (t - st.lastRecT >= 0.1) {
            st.lastRecT = t;
            pushPoint(t, m.x / f.w, m.y / f.h);
          }
        }
      }
      if (v.paused || v.ended || (v.duration && v.currentTime >= v.duration - 0.05)) { stopTrack(); return; }
      st.raf = requestAnimationFrame(loop);
    };
    trackRef.current.raf = requestAnimationFrame(loop);
  };

  // Position du doigt -> fraction (x,y) dans le cadre vidéo
  const pointerToFrac = (e) => {
    const v = vref.current; if (!v || !v.videoWidth) return null;
    const rect = v.getBoundingClientRect();
    const cw = rect.width, ch = rect.height;
    const scale = Math.min(cw / v.videoWidth, ch / v.videoHeight);
    const dW = v.videoWidth * scale, dH = v.videoHeight * scale;
    const oX = (cw - dW) / 2, oY = (ch - dH) / 2;
    const px = e.clientX - rect.left - oX, py = e.clientY - rect.top - oY;
    return { fx: Math.max(0, Math.min(1, px / dW)), fy: Math.max(0, Math.min(1, py / dH)) };
  };

  // ── SUIVI AU DOIGT : on maintient et on glisse le long du joueur, la vidéo
  //    joue et la flèche suit le doigt en enregistrant le trajet. ──
  // pointerdown : on attend de savoir si c'est un simple TAP (-> suivi auto
  // mains libres, façon FIFA) ou un GLISSEMENT (-> placement manuel).
  const onDragStart = (e) => {
    const v = vref.current; if (!v || !v.videoWidth) return;
    const fr = pointerToFrac(e); if (!fr) return;
    if (trackRef.current.active) stopTrack();
    if (analyzeRef.current) { analyzeRef.current = false; setAnalyzing(false); }
    e.preventDefault();
    try { e.currentTarget.setPointerCapture?.(e.pointerId); } catch {}
    dragRef.current = { pending: true, dragging: false, downFx: fr.fx, downFy: fr.fy, downX: e.clientX, downY: e.clientY, downT: v.currentTime || 0, lastRecT: -1 };
    setWarn('');
  };
  const onDragMove = (e) => {
    const dr = dragRef.current;
    if (!dr.pending && !dr.dragging) return;
    // bascule en glissement dès qu'on bouge assez (sinon ça reste un tap)
    if (dr.pending && (Math.abs(e.clientX - dr.downX) > 8 || Math.abs(e.clientY - dr.downY) > 8)) {
      dr.pending = false; dr.dragging = true;
      setDragging(true);
      manuelRef.current = [];
      const v = vref.current; v.play().catch(() => {});
    }
    if (!dr.dragging) return;
    const fr = pointerToFrac(e); if (!fr) return;
    const v = vref.current; const t = v.currentTime || 0;
    // La flèche suit le doigt INSTANTANÉMENT (DOM direct, 60 fps → fluide)
    const el = arrowRef.current;
    if (el && v.videoWidth) {
      const cw = v.clientWidth, ch = v.clientHeight;
      const scale = Math.min(cw / v.videoWidth, ch / v.videoHeight);
      const dW = v.videoWidth * scale, dH = v.videoHeight * scale;
      const oX = (cw - dW) / 2, oY = (ch - dH) / 2;
      el.style.display = 'block';
      el.style.left = `${oX + fr.fx * dW}px`;
      el.style.top = `${oY + fr.fy * dH}px`;
    }
    if (dr.lastRecT < 0 || t - dr.lastRecT >= 0.05) {
      dr.lastRecT = t;
      manuelRef.current = [...manuelRef.current.filter(p => Math.abs(p.t - t) > 0.04), { t, x: fr.fx, y: fr.fy }].sort((a, b) => a.t - b.t);
      pointsRef.current = [...pointsRef.current.filter(p => Math.abs(p.t - t) > 0.04), { t, x: fr.fx, y: fr.fy }].sort((a, b) => a.t - b.t);
      if (dr.lastSyncT === undefined || t - dr.lastSyncT >= 0.25) { dr.lastSyncT = t; onChange(pointsRef.current.slice()); }
    }
  };
  const onDragEnd = () => {
    const dr = dragRef.current;
    if (dr.dragging) {
      dr.dragging = false;
      setDragging(false);
      onChange(pointsRef.current.slice());   // sync final du trajet manuel
      const v = vref.current; if (v) v.pause();
      return;
    }
    if (dr.pending) {
      dr.pending = false;
      // SIMPLE TAP → détection IA + suivi automatique de la TÊTE à partir d'ici
      runHeadTrack(dr.downT || 0, dr.downFx, dr.downFy);
    }
  };

  useEffect(() => () => { analyzeRef.current = false; }, []);
  const cancelAnalyze = () => { analyzeRef.current = false; imagesRef.current = []; setAnalyzing(false); };

  // Trajet complet : le suivi automatique, sauf là où le doigt a guidé.
  const composer = () => {
    const v = vref.current;
    const m = manuelRef.current;
    const auto = smoothCentered(suivre(imagesRef.current, touchesRef.current, v.videoHeight / v.videoWidth), 1);
    const [de, a] = m.length ? [m[0].t, m[m.length - 1].t] : [Infinity, -Infinity];
    pointsRef.current = [...auto.filter(p => p.t < de || p.t > a), ...m].sort((p, q) => p.t - q.t);
    onChange(pointsRef.current.slice());
    return auto.length;
  };

  // ── SUIVI AUTOMATIQUE (IA, sur le téléphone) ──
  // Le premier toucher lance l'analyse de toute la vidéo ; les suivants la
  // réutilisent et corrigent le trajet aussitôt. La méthode est dans suivi.js.
  const runHeadTrack = async (startT, fx, fy) => {
    const v = vref.current; if (!v || !v.videoWidth) return;
    if (trackRef.current.active) stopTrack();
    try { v.pause(); } catch { /* déjà arrêtée */ }
    setWarn('');
    const introuvable = 'On ne te voit pas bien ici. Choisis un autre moment et touche-toi de nouveau.';
    const touche = { t: startT, x: fx, y: fy };
    const avant = touchesRef.current;
    touchesRef.current = [...avant.filter(p => Math.abs(p.t - startT) > 0.3), touche];
    const total = v.duration || 0, pas = 0.1;
    if (imagesRef.current.complete) {
      if (!composer()) { touchesRef.current = avant; composer(); setWarn(introuvable); }
      return;
    }

    // Un nouveau toucher remplace l'analyse en cours : chacune a son jeton.
    const jeton = {};
    const active = () => analyzeRef.current === jeton;
    setAnalyzing(true); setProgress(0); analyzeRef.current = jeton;
    let model;
    try { model = await loadCocoOnce(); }
    catch {
      if (!active()) return;
      analyzeRef.current = false; setAnalyzing(false);
      startTrack(fx, fy);   // repli sur le suivi par image
      return;
    }
    if (!active() || !vref.current) return;

    const c = canvasRef.current;
    const CW = 480, CH = Math.max(1, Math.round(CW * v.videoHeight / v.videoWidth));
    c.width = CW; c.height = CH;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    const images = [];
    imagesRef.current = images;
    try {
      for (let t = 0; t < total - 0.02 && active(); t += pas) {
        await seekVideoTo(v, t + 0.0005);
        if (!active()) break;
        ctx.drawImage(v, 0, 0, CW, CH);
        const { data } = ctx.getImageData(0, 0, CW, CH);
        const dets = await model.detect(c, 20, 0.15);
        if (!active()) break;
        images.push({
          t,
          dets: dets.filter(d => d.class === 'person').map(({ bbox: [x, y, l, h], score }) => ({
            b: [x / CW, y / CH, l / CW, h / CH], s: score, f: couleurs(data, CW, CH, [x, y, l, h]),
          })),
        });
        setProgress(t / total);
        if (t >= startT + pas && images.length % 5 === 0) composer();   // le halo apparaît pendant l'analyse
      }
    } catch (e) {
      console.error('Suivi automatique:', e);
      if (!active()) return;
      analyzeRef.current = false; setAnalyzing(false); imagesRef.current = []; touchesRef.current = [];
      setWarn('Le suivi automatique ne marche pas sur cette vidéo : glisse ton doigt pour te suivre.');
      return;
    }
    if (!active() || !vref.current) return;
    analyzeRef.current = false;
    setAnalyzing(false);
    images.complete = true;
    if (!composer()) { touchesRef.current = []; setWarn(introuvable); }
    try { await seekVideoTo(v, startT); } catch { /* l'aperçu reste où il est */ }
  };

  const suivi = (points || []).length > 0;
  const enCours = tracking || dragging || analyzing;
  const lireOuArreter = () => {
    const v = vref.current; if (!v) return;
    if (analyzing) cancelAnalyze();
    else if (tracking) stopTrack();
    else if (v.paused) v.play().catch(() => {});
    else v.pause();
  };

  return (
    <div>
      <canvas ref={canvasRef} style={{ display: 'none' }} />
      <div className="relative rounded-2xl overflow-hidden mx-auto"
        style={{ aspectRatio: String(format), maxHeight: '54dvh', maxWidth: '100%', backgroundColor: '#000' }}>
        <video ref={vref} src={src} playsInline muted loop={!enCours} preload="metadata" crossOrigin="anonymous"
          onTimeUpdate={(e) => setCur(e.target.currentTime || 0)}
          onLoadedMetadata={(e) => {
            const v = e.target;
            setDur(v.duration || 0);
            if (v.videoWidth) setFormat(v.videoWidth / v.videoHeight);
            requestAnimationFrame(() => setLargeurVue(v.clientWidth || 300));
          }}
          className="absolute inset-0 w-full h-full object-contain" />
        {/* Toucher : le halo suit tout seul. Glisser : on le guide du doigt. */}
        <div className="absolute inset-0" style={{ touchAction: 'none', zIndex: 4, cursor: 'crosshair' }}
          onPointerDown={onDragStart} onPointerMove={onDragMove}
          onPointerUp={onDragEnd} onPointerCancel={onDragEnd} />
        <div ref={arrowRef} className="absolute pointer-events-none"
          style={{ display: 'none', transform: 'translate(-50%, -190%)', zIndex: 6 }}>
          <HaloJoueur size={tailleHalo(largeurVue)} />
        </div>
        {!suivi && !enCours && (
          <div className="absolute inset-x-0 bottom-4 flex justify-center pointer-events-none" style={{ zIndex: 5 }}>
            <span className="h-11 px-5 rounded-full text-[15px] font-bold inline-flex items-center"
              style={{ backgroundColor: C.text, color: C.bg }}>Touche-toi sur la vidéo</span>
          </div>
        )}
        {analyzing && (
          <div className="absolute inset-x-0 bottom-0 pointer-events-none" style={{ zIndex: 5, height: 4, backgroundColor: 'rgba(255,255,255,0.2)' }}>
            <div className="h-full" style={{ width: `${Math.round(progress * 100)}%`, backgroundColor: C.gold, transition: 'width .2s linear' }} />
          </div>
        )}
      </div>

      <div className="flex items-center gap-3 mt-3">
        <button type="button" onClick={lireOuArreter} aria-label={enCours ? 'Arrêter le suivi' : 'Lire ou mettre en pause'}
          className="w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: C.surface2, color: C.text }}>
          {enCours ? <Pause size={17} /> : <Play size={17} fill={C.text} />}
        </button>
        <input type="range" min={0} max={dur || 0} step={0.05} value={cur} aria-label="Position dans la vidéo"
          onChange={(e) => { const v = vref.current; const val = Number(e.target.value); if (v) { v.currentTime = val; } setCur(val); }}
          className="flex-1" />
        {suivi && !enCours && (
          <button type="button" onClick={() => { stopTrack(); pointsRef.current = []; touchesRef.current = []; manuelRef.current = []; onChange([]); }}
            className="h-11 px-3 text-sm font-semibold flex-shrink-0" style={{ color: C.textDim }}>
            Refaire
          </button>
        )}
      </div>
      <p className="text-sm mt-2 min-h-[2.6em] leading-snug" style={{ color: warn ? C.text : C.textDim }} aria-live="polite">
        {warn || (analyzing ? `Le halo te suit… ${Math.round(progress * 100)} %`
          : dragging ? 'Garde ton doigt sur toi, puis relâche.'
            : tracking ? 'Le halo te suit…'
              : suivi ? 'Relis la vidéo. S\'il te perd, mets en pause à cet endroit et touche-toi de nouveau.'
                : 'Choisis un moment où l\'on te voit bien.')}
      </p>
    </div>
  );
}

// ─── Bloc repliable du formulaire de publication ──────────────────
function BlocPublication({ titre, resume, defautOuvert = false, children }) {
  const [ouvert, setOuvert] = useState(defautOuvert);
  return (
    <section className="rounded-2xl" style={{ backgroundColor: C.surface }}>
      <button type="button" onClick={() => setOuvert(o => !o)} aria-expanded={ouvert}
        className="w-full px-4 py-4 flex items-center justify-between gap-3 text-left">
        <span className="min-w-0">
          <span className="block text-[15px] font-semibold" style={{ color: C.text }}>{titre}</span>
          {resume && <span className="block text-[13px] mt-0.5" style={{ color: C.textDim }}>{resume}</span>}
        </span>
        <ChevronDown size={18} strokeWidth={2.2} className="flex-shrink-0"
          style={{ color: C.textDim, transform: ouvert ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease' }} />
      </button>
      {ouvert && <div className="px-4 pb-5 pt-1 space-y-4">{children}</div>}
    </section>
  );
}

function PublishView({ userProfile, setTab }) {
  // Publications restantes aujourd'hui. C'est la base qui en fixe le nombre
  // et qui fait respecter la limite ; l'application l'annonce, et évite
  // d'envoyer un fichier qui serait refusé ensuite.
  const [restantes, setRestantes] = useState(null);
  const rafraichirQuota = useCallback(async () => {
    const { data, error } = await supabase.rpc('publications_restantes_aujourdhui');
    if (!error && typeof data === 'number') setRestantes(data);
  }, []);
  useEffect(() => {
    let vivant = true;
    supabase.rpc('publications_restantes_aujourdhui').then(({ data, error }) => {
      if (vivant && !error && typeof data === 'number') setRestantes(data);
    });
    return () => { vivant = false; };
  }, []);
  const quotaEpuise = restantes === 0;

  // Upload direct
  const [videoFile, setVideoFile] = useState(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState(null);
  const [thumbDataUrl, setThumbDataUrl] = useState(null);
  const [thumbImg, setThumbImg] = useState(null);   // HTMLImageElement (pour l'IA)
  const [thumbBlob, setThumbBlob] = useState(null); // Blob JPEG (pour Storage)
  const [videoDuration, setVideoDuration] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0); // 0..100
  const [trackingPoints, setTrackingPoints] = useState([]);  // [{ t, x, y }]
  const fileInputRef = useRef(null);
  const captureInputRef = useRef(null);
  // Compression lancée dès le choix de la vidéo, pendant que la personne
  // remplit le formulaire : à la publication, elle est souvent déjà finie.
  const [compression, setCompression] = useState(null); // { fichier, etat, progression, resultat }
  const compressionRef = useRef(null);                   // { fichier, promesse, controleur }

  const [title, setTitle] = useState('');
  const [sport, setSport] = useState(userProfile?.sport || 'foot');
  const [positionId, setPositionId] = useState(null);
  const [description, setDescription] = useState('');
  const [videoType, setVideoType] = useState('match'); // 'match' | 'training'
  const [matchDate, setMatchDate] = useState('');
  const [opponentLevelId, setOpponentLevelId] = useState(null);
  const refs = useReferentiels();
  // Un poste n'a de sens que pour son sport : après un changement de
  // sport, le choix précédent cesse d'être valide et la clé étrangère
  // (sport, poste) rejetterait l'insertion. Plutôt que de le remettre à
  // zéro dans un effet, on ne le retient que s'il figure toujours dans
  // la liste du sport courant.
  const postesDuSport = refs.postesParSport[sport] ?? [];
  const posteChoisi = postesDuSport.some(o => o.id === positionId) ? positionId : null;
  // 1 Filmer · 2 Halo · 3 Raconter. La première étape dure tant qu'aucune
  // vidéo n'est choisie.
  const [etape, setEtape] = useState(2);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  // Analyse IA

  // Nettoyage URL.createObjectURL au démontage
  useEffect(() => () => {
    if (videoPreviewUrl) { try { URL.revokeObjectURL(videoPreviewUrl); } catch {} }
  }, [videoPreviewUrl]);

  // Valide = on sait en extraire un identifiant, rien de moins.

  // 80 Mo : la limite du compartiment de stockage, pour le fichier ENVOYÉ.
  // Une vidéo plus lourde (4K…) est acceptée si le téléphone sait la
  // compresser, ce qui la ramène à 7 ou 8 Mo.
  const MAX_VIDEO_BYTES = 80 * 1024 * 1024;
  const MAX_VIDEO_ORIGINALE = 600 * 1024 * 1024;
  const peutCompresser = typeof VideoEncoder !== 'undefined';

  const lancerCompression = (file) => {
    compressionRef.current?.controleur.abort();
    const controleur = new AbortController();
    const memeFichier = (c) => c && c.fichier === file;
    setCompression({ fichier: file, etat: 'en_cours', progression: 0, resultat: null });
    const promesse = compresserVideo(file, {
      signal: controleur.signal,
      onProgression: (p) => setCompression(c => (memeFichier(c) ? { ...c, progression: p } : c)),
    }).then((resultat) => {
      if (!controleur.signal.aborted) {
        setCompression(c => (memeFichier(c) ? { ...c, etat: 'fini', resultat } : c));
      }
      return resultat;
    });
    compressionRef.current = { fichier: file, promesse, controleur };
  };

  const arreterCompression = () => {
    compressionRef.current?.controleur.abort();
    compressionRef.current = null;
    setCompression(null);
  };
  // Quitter l'écran arrête une compression en cours.
  useEffect(() => () => { compressionRef.current?.controleur.abort(); }, []);

  const onPickFile = async (file) => {
    setError('');
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      setError('Le fichier sélectionné n\'est pas une vidéo.');
      return;
    }
    const limite = peutCompresser ? MAX_VIDEO_ORIGINALE : MAX_VIDEO_BYTES;
    if (file.size > limite) {
      setError(`Vidéo trop lourde (${(file.size / (1024 * 1024)).toFixed(0)} Mo, ${Math.round(limite / (1024 * 1024))} Mo au plus). Filme en 1080p plutôt qu'en 4K : Réglages → Appareil photo → Enregistrement vidéo.`);
      return;
    }
    // La durée d'abord : inutile d'aller plus loin avec une vidéo trop longue.
    const duree = await lireDureeVideo(file);
    if (duree == null) {
      setError('Impossible de lire la durée de cette vidéo. Essaie avec une autre.');
      return;
    }
    if (duree > DUREE_MAX_VIDEO_S + 0.9) {
      setError(`Une vidéo dure ${DUREE_MAX_VIDEO_S} secondes au plus. Celle-ci en dure ${Math.round(duree)} : coupe-la dans Photos (Modifier), puis choisis-la à nouveau.`);
      return;
    }
    // Reset preview précédente
    if (videoPreviewUrl) { try { URL.revokeObjectURL(videoPreviewUrl); } catch {} }
    setEtape(2);
    setTrackingPoints([]);
    setVideoFile(file);
    setVideoPreviewUrl(URL.createObjectURL(file));
    lancerCompression(file);
    setThumbDataUrl(null);
    setThumbImg(null);
    setThumbBlob(null);
    setVideoDuration(duree);

    // Extrait une frame pour la miniature + l'IA
    try {
      const frame = await extractFrameFromVideoFile(file, 0.5);
      setThumbDataUrl(frame.dataUrl);
      setThumbImg(frame.img);
      setThumbBlob(frame.blob);
    } catch (e) {
      console.warn('Extraction frame impossible:', e);
      // On laisse l'upload se faire quand même, sans miniature
    }
  };

  const clearUpload = () => {
    if (videoPreviewUrl) { try { URL.revokeObjectURL(videoPreviewUrl); } catch {} }
    arreterCompression();
    setVideoFile(null);
    setVideoPreviewUrl(null);
    setThumbDataUrl(null);
    setThumbImg(null);
    setThumbBlob(null);
    setVideoDuration(null);
    setUploadProgress(0);
    setTrackingPoints([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (captureInputRef.current) captureInputRef.current.value = '';
  };

  const uploadToStorage = async (fichier) => {
    if (!fichier || !userProfile?.id) return null;
    const stamp = Date.now();
    const ext = (fichier.name.split('.').pop() || 'mp4').toLowerCase();
    const safeExt = ['mp4', 'mov', 'webm', 'm4v', 'mkv'].includes(ext) ? ext : 'mp4';
    const basePath = `${userProfile.id}/${stamp}`;
    const videoPath = `${basePath}.${safeExt}`;
    const thumbPath = `${basePath}.jpg`;

    setUploadProgress(5);
    // 1) Upload vidéo
    const { error: upErr } = await supabase.storage
      .from('videos')
      .upload(videoPath, fichier, { cacheControl: '3600', upsert: false, contentType: fichier.type });
    if (upErr) { setError('Upload vidéo : ' + upErr.message); return null; }
    setUploadProgress(70);

    // 2) Upload miniature si dispo
    let thumbPublicUrl = null;
    if (thumbBlob) {
      const { error: thErr } = await supabase.storage
        .from('videos')
        .upload(thumbPath, thumbBlob, { cacheControl: '3600', upsert: false, contentType: 'image/jpeg' });
      if (!thErr) {
        const { data: thPub } = supabase.storage.from('videos').getPublicUrl(thumbPath);
        thumbPublicUrl = thPub?.publicUrl || null;
      }
    }
    setUploadProgress(90);

    const { data: vPub } = supabase.storage.from('videos').getPublicUrl(videoPath);
    setUploadProgress(100);
    return {
      video_url: vPub?.publicUrl || null,
      thumbnail_url: thumbPublicUrl,
      chemins: thumbPublicUrl ? [videoPath, thumbPath] : [videoPath],
    };
  };

  const insertVideoRow = async (extra = {}) => {
    const row = {
      user_id: userProfile.id,
      title: title.trim(),
      sport,
      position_id: posteChoisi,
      description: description.trim() || null,
      video_type: videoType,
      video_url: extra.video_url ?? null,
      thumbnail_url: extra.thumbnail_url ?? null,
      duration_seconds: extra.duration_seconds ?? null,
      needs_review: extra.needs_review || false,
      match_date: matchDate || null,
      opponent_level_id: opponentLevelId || null,
      // Le lieu vient du profil : inutile de le redemander à chaque vidéo.
      city: userProfile?.city || null,
      region: userProfile?.region || null,
      country: userProfile?.country || null,
      // Un seul marqueur, le halo : la forme et la couleur sont fixes.
      tracking_points: trackingPoints.length ? trackingPoints : null,
      tracking_color: trackingPoints.length ? C.gold : null,
      tracking_shape: trackingPoints.length ? 'circle' : null,
      tracking_size: trackingPoints.length ? 1 : null,
    };
    const { error: insertError } = await supabase.from('videos').insert(row);
    if (insertError) {
      // P0001 : un refus des règles de publication (durée, quota du jour),
      // dont le message est écrit pour être montré tel quel.
      setError(insertError.code === 'P0001' ? insertError.message : 'Erreur : ' + insertError.message);
      return false;
    }
    return true;
  };

  // Upload + insertion en base (appelé après validation IA, ou via l'override).
  // needsReview = true quand l'utilisateur force la publication malgré le refus IA.
  const doPublish = async (needsReview = false) => {
    setLoading(true);
    // La version compressée si elle existe ; sinon l'original.
    let aEnvoyer = videoFile;
    if (compressionRef.current?.fichier === videoFile) {
      const compressee = await compressionRef.current.promesse;
      if (compressee) aEnvoyer = compressee;
    }
    if (aEnvoyer.size > MAX_VIDEO_BYTES) {
      setError(`Cette vidéo pèse ${(aEnvoyer.size / (1024 * 1024)).toFixed(0)} Mo et n'a pas pu être allégée sur ce téléphone (80 Mo au plus). Filme en 1080p plutôt qu'en 4K : Réglages → Appareil photo → Enregistrement vidéo.`);
      setLoading(false);
      return;
    }
    const uploaded = await uploadToStorage(aEnvoyer);
    if (!uploaded || !uploaded.video_url) { setLoading(false); return; }
    const extra = {
      video_url: uploaded.video_url,
      thumbnail_url: uploaded.thumbnail_url,
      duration_seconds: videoDuration ? Math.round(videoDuration) : null,
      needs_review: needsReview,
    };
    const ok = await insertVideoRow(extra);
    setLoading(false);
    if (!ok) {
      // La base a refusé la vidéo : on ne laisse pas le fichier envoyé
      // occuper le stockage pour rien.
      supabase.storage.from('videos').remove(uploaded.chemins).catch(() => {});
      return;
    }
    rafraichirQuota();
    setSuccess(true);
    setTimeout(() => {
      setSuccess(false);
      setTitle(''); setPositionId(null); setDescription('');
      setMatchDate(''); setOpponentLevelId(null);
      clearUpload();
      setTab('feed');
    }, 2200);
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    setError('');

    if (!title.trim()) {
      setError('Donne un titre à ta vidéo.');
      return;
    }
    if (!videoFile) {
      setError('Sélectionne ou filme une vidéo avant de publier.');
      return;
    }
    if (quotaEpuise) {
      setError('Tu as publié le maximum de vidéos pour aujourd\'hui. Tu pourras publier à nouveau demain.');
      return;
    }

    setLoading(true);
    // Publication DIRECTE : plus de pré-filtre IA (trop de faux refus pour trop
    // peu de bénéfice à ce stade). La modération se fait via les signalements
    // communautaires + revue admin.
    await doPublish();
  };

  const lourde = compression?.etat === 'en_cours' && videoFile?.size > 10 * 1024 * 1024;
  const libelleEnvoi = !loading ? (quotaEpuise ? 'Reviens demain' : 'Publier')
    : uploadProgress > 0 && uploadProgress < 100 ? `Envoi ${uploadProgress} %`
      : lourde ? `Préparation ${Math.round((compression.progression || 0) * 100)} %` : 'Publication…';

  if (success) {
    return (
      <div className="flex flex-col items-center justify-center px-6 text-center" style={{ height: '100dvh', backgroundColor: C.bg }}>
        <Halo size={120} vivant className="mb-9" />
        <h1 className="text-[32px] font-extrabold leading-none" style={{ color: C.text }}>C'est en ligne</h1>
        <p className="text-base mt-3" style={{ color: C.textDim }}>Les recruteurs peuvent te voir.</p>
      </div>
    );
  }

  const numero = !videoFile ? 1 : etape;
  const champ = { backgroundColor: C.surface, color: C.text };
  const classeChamp = 'w-full h-14 px-4 rounded-xl text-base outline-none';

  return (
    <div className="pb-36 overflow-y-auto" style={{ height: '100dvh', backgroundColor: C.bg, paddingTop: 'max(52px, calc(env(safe-area-inset-top, 0px) + 16px))' }}>
      <input ref={fileInputRef} type="file" accept="video/*" className="hidden"
        onChange={(e) => onPickFile(e.target.files?.[0])} />
      <input ref={captureInputRef} type="file" accept="video/*" capture="environment" className="hidden"
        onChange={(e) => onPickFile(e.target.files?.[0])} />

      <form onSubmit={handlePublish} className="px-5 max-w-lg mx-auto flex flex-col" style={{ minHeight: 'calc(100% - 8px)' }}>
        <div className="flex items-center justify-between h-11 mb-4">
          <ol className="flex gap-1.5" aria-label={`Étape ${numero} sur 3`}>
            {[1, 2, 3].map(n => (
              <li key={n} className="h-1.5 rounded-full" style={{ width: n === numero ? 34 : 14, backgroundColor: n <= numero ? C.gold : C.surface2, transition: 'width .3s ease' }} />
            ))}
          </ol>
          {videoFile && !loading && (
            <button type="button" onClick={etape === 3 ? () => setEtape(2) : clearUpload}
              className="h-11 px-2 -mr-2 text-sm font-semibold" style={{ color: C.textDim }}>
              {etape === 3 ? 'Retour' : 'Changer de vidéo'}
            </button>
          )}
        </div>

        {numero === 1 && (
          <div className="flex-1 flex flex-col">
            <h1 className="text-[32px] font-extrabold leading-none" style={{ color: C.text }}>Ta meilleure action</h1>
            <p className="text-base mt-3" style={{ color: C.textDim }}>
              30 secondes au plus.
              {restantes != null && !quotaEpuise && ` Encore ${restantes} publication${restantes > 1 ? 's' : ''} aujourd'hui.`}
              {quotaEpuise && " Tu as publié tes vidéos du jour : reviens demain."}
            </p>
            <div className="flex-1 flex items-center justify-center py-12"><Halo size={150} vivant /></div>
            <button type="button" disabled={quotaEpuise} onClick={() => captureInputRef.current?.click()}
              className="gold-tap w-full h-14 rounded-full text-base font-bold flex items-center justify-center gap-2.5"
              style={{ backgroundColor: C.text, color: C.bg, opacity: quotaEpuise ? 0.4 : 1 }}>
              <Camera size={19} strokeWidth={2.2} /> Filmer
            </button>
            <button type="button" disabled={quotaEpuise} onClick={() => fileInputRef.current?.click()}
              className="gold-tap w-full h-14 mt-2.5 rounded-full text-base font-bold"
              style={{ backgroundColor: C.surface, color: C.text, opacity: quotaEpuise ? 0.4 : 1 }}>
              Choisir dans mes vidéos
            </button>
          </div>
        )}

        {numero === 2 && (
          <div className="flex-1 flex flex-col">
            <h1 className="text-[32px] font-extrabold leading-none mb-5" style={{ color: C.text }}>
              {trackingPoints.length ? 'On ne voit que toi' : 'C\'est lequel, toi\u00a0?'}
            </h1>
            <PlayerTrackingEditor src={videoPreviewUrl} points={trackingPoints} onChange={setTrackingPoints} />
            <button type="button" onClick={() => setEtape(3)}
              className="gold-tap w-full h-14 mt-auto rounded-full text-base font-bold"
              style={trackingPoints.length ? { backgroundColor: C.text, color: C.bg } : { backgroundColor: C.surface, color: C.text }}>
              {trackingPoints.length ? 'Continuer' : 'Continuer sans halo'}
            </button>
          </div>
        )}

        {numero === 3 && (
          <div className="flex-1 flex flex-col gap-5">
            <div className="flex items-center gap-4">
              {thumbDataUrl && <img src={thumbDataUrl} alt="" className="w-16 h-20 rounded-xl object-cover flex-shrink-0" />}
              <div className="min-w-0">
                <h1 className="text-[28px] font-extrabold leading-none" style={{ color: C.text }}>Raconte</h1>
                <p className="text-sm mt-2" style={{ color: C.textDim }}>
                  {videoDuration ? `${Math.round(videoDuration)} s` : ''}
                  {trackingPoints.length ? ' · halo activé' : ' · sans halo'}
                  {lourde ? ` · préparation ${Math.round((compression.progression || 0) * 100)} %`
                    : compression?.resultat ? ` · allégée à ${(compression.resultat.size / 1048576).toFixed(1).replace('.', ',')} Mo` : ''}
                </p>
              </div>
            </div>

            <label className="block">
              <LibelleChamp>Titre</LibelleChamp>
              <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={80}
                placeholder="But du gauche en demi-finale" className={classeChamp} style={champ} />
            </label>

            <div className="flex gap-2" role="group" aria-label="Type de vidéo">
              {[{ id: 'match', label: 'Match' }, { id: 'training', label: 'Entraînement' }].map(o => (
                <button key={o.id} type="button" aria-pressed={videoType === o.id} onClick={() => setVideoType(o.id)}
                  className="h-12 flex-1 rounded-full text-[15px] font-semibold" style={styleChoix(videoType === o.id)}>{o.label}</button>
              ))}
            </div>

            <label className="block">
              <LibelleChamp>Sport</LibelleChamp>
              <select value={sport} onChange={(e) => setSport(e.target.value)} className={classeChamp} style={champ}>
                {SPORTS.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}
              </select>
            </label>

            <BlocPublication titre="Ajouter des détails" resume="Poste, adversaire, date : ce que regarde un recruteur.">
              {postesDuSport.length > 0 && (
                <ChampSelect label="Poste" value={posteChoisi} onChange={setPositionId} options={postesDuSport} placeholder="Choisir un poste" />
              )}
              <ChampSelect label="Niveau de l'adversaire" value={opponentLevelId} onChange={setOpponentLevelId}
                options={refs.niveauxCompetition} placeholder="Choisir un niveau" />
              <label className="block">
                <LibelleChamp>Date du match</LibelleChamp>
                <input type="date" value={matchDate} max={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => setMatchDate(e.target.value)} className={classeChamp} style={{ ...champ, backgroundColor: C.surface2 }} />
              </label>
              <label className="block">
                <LibelleChamp>Quelques mots</LibelleChamp>
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={300}
                  className="w-full px-4 py-3 rounded-xl text-base outline-none resize-none" style={{ ...champ, backgroundColor: C.surface2 }} />
              </label>
            </BlocPublication>

            <button type="submit" disabled={loading || quotaEpuise}
              className="gold-tap w-full h-14 mt-auto rounded-full text-base font-bold flex items-center justify-center gap-2"
              style={{ backgroundColor: C.gold, color: C.bg, opacity: (loading || quotaEpuise) ? 0.6 : 1 }}>
              {loading && <Loader2 size={18} className="animate-spin" />}{libelleEnvoi}
            </button>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-4 px-4 py-3 rounded-xl text-sm" style={{ backgroundColor: 'rgba(255,90,95,0.14)', color: '#FFB3B5' }}>{error}</p>
        )}
      </form>
    </div>
  );
}

// ═══ NOTIFICATIONS PANEL ════════════════════════════════════════════
function NotificationsPanel({ notifications: allNotifs, onClose, onMarkAllRead, onDelete,
                                onSelectProfile, currentUserId }) {
  useEffect(() => {
    // Auto-mark all as read when opened
    onMarkAllRead?.();
  }, []);

  // Respecte les réglages de notifications (Paramètres). Un type désactivé
  // n'est plus affiché ici → les toggles ont un effet réel.
  const pref = (k) => { try { const v = localStorage.getItem('pref_' + k); return v === null ? true : v === '1'; } catch { return true; } };
  const TYPE_PREF = { like: 'notif_likes', comment: 'notif_comments', message: 'notif_messages', follow: 'notif_follows' };
  const notifications = (allNotifs || []).filter(n => {
    const prefKey = TYPE_PREF[n.type];
    return prefKey ? pref(prefKey) : true; // types sans réglage (ex : video_published) toujours affichés
  });

  const ICONS = {
    comment: MessageCircle,
    video_published: Video,
    message: Mail,
    follow: Plus,
    like: Heart,
  };

  return (
    <div className="fixed inset-0 z-[88] flex items-start justify-end fade-in"
      style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
      onClick={onClose}>
      <div className="w-full rounded-l-2xl flex flex-col slide-in-right"
        style={{
          backgroundColor: C.bg, maxWidth: 420, height: '100dvh',
          borderLeft: `1px solid ${C.border}`,
        }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b"
          style={{ borderColor: C.border }}>
          <div className="flex items-center gap-2">
            <Bell size={16} style={{ color: C.textDim }} />
            <div className="text-base font-extrabold" style={{ color: C.text }}>Notifications</div>
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-full flex items-center justify-center"
            style={{ backgroundColor: C.surface }}>
            <X size={16} style={{ color: C.text }} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <Bell size={36} style={{ color: C.textMute }} className="mx-auto mb-3" />
              <h3 className="text-base font-bold mb-1" style={{ color: C.text }}>Aucune notification</h3>
              <p className="text-xs" style={{ color: C.textDim }}>
                Tu seras prévenu·e quand quelqu'un commente, te suit, ou publie une vidéo.
              </p>
            </div>
          ) : (
            <div className="flex flex-col">
              {notifications.map(n => {
                const isMessage = n.type === 'message';
                return (
                  <div key={n.id} className="px-4 py-3 flex items-start gap-3"
                    style={{
                      borderBottom: `1px solid ${C.border}`,
                      backgroundColor: n.read ? 'transparent' : 'rgba(255,219,122,0.04)',
                    }}>
                    <button onClick={() => n.actor && onSelectProfile?.(n.actor)} className="flex-shrink-0">
                      <Avatar profile={n.actor} size={40} ringColor={n.read ? C.border : C.red} ringWidth={1.5} />
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start gap-1.5">
                        {(() => { const I = ICONS[n.type] || Bell; return <I size={15} strokeWidth={2.2} className="flex-shrink-0" style={{ color: C.textDim }} />; })()}
                        <p className="text-xs leading-relaxed flex-1" style={{ color: C.text }}>
                          {n.body}
                        </p>
                      </div>
                      <div className="text-[11px] mt-1.5" style={{ color: C.textMute }}>
                        {timeAgo(n.created_at)}
                      </div>
                    </div>
                    <button onClick={() => onDelete(n.id)} aria-label="Supprimer"
                      className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 opacity-50"
                      style={{ color: C.textMute }}>
                      <X size={13} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Un résultat de recherche : une ligne par personne. Le nom, puis de quoi
// la situer. Avant : une grille de grands carrés dont l'essentiel de la
// surface montrait une initiale.
function ProfileCard({ profile, onSelect, onToggleShortlist, shortlistStatus }) {
  const garde = !!shortlistStatus;
  const age = profile.hide_age ? null : (computeAge(profile.birthdate) ?? profile.age);
  const l1 = profile.is_recruiter ? ['Recruteur', profile.organization]
    : [posteLisible(profile), age ? `${age} ans` : null];
  const l2 = profile.is_recruiter ? [lieuCourt(profile)] : [profile.club, lieuCourt(profile)?.split(',')[0]];
  const ligne = (parts) => parts.filter(Boolean).join(' · ');
  return (
    <li className="flex items-center gap-1 fade-in">
      <button onClick={onSelect} className="flex-1 min-w-0 flex items-center gap-3.5 py-3 text-left active:opacity-70">
        <Avatar profile={profile} size={58} />
        <span className="min-w-0">
          <span className="flex items-center gap-1.5">
            <span className="etendu text-[16px] font-bold truncate" style={{ color: C.text }}>{profile.full_name || 'Utilisateur'}</span>
            {profile.verified && <BadgeCheck size={15} fill={C.gold} stroke={C.bg} strokeWidth={2.5} className="flex-shrink-0" />}
          </span>
          <span className="block text-sm truncate mt-0.5" style={{ color: C.text }}>{ligne(l1)}</span>
          <span className="block text-[13px] truncate" style={{ color: C.textDim }}>{ligne(l2)}</span>
        </span>
      </button>
      {onToggleShortlist && (
        <button onClick={onToggleShortlist} aria-label={garde ? 'Retirer de ma sélection' : 'Ajouter à ma sélection'}
          aria-pressed={garde} className="w-11 h-11 flex items-center justify-center flex-shrink-0 active:opacity-70">
          <Bookmark size={21} strokeWidth={1.9} fill={garde ? C.text : 'transparent'} style={{ color: garde ? C.text : C.textDim }} />
        </button>
      )}
    </li>
  );
}


// ═══ RECHERCHE ═════════════════════════════════════════════════════
// Un seul champ : on y écrit un nom, ou qui l'on cherche, comme on le
// dirait (« un attaquant de moins de 18 ans à Bordeaux »). La phrase est
// comprise sur le téléphone (src/comprendreRecherche.js), affichée telle
// que comprise, puis envoyée au serveur sous forme de critères.
const EXEMPLES_RECHERCHE = [
  'Un attaquant de moins de 18 ans',
  'Une gardienne à Rennes',
  'Un meneur de basket',
];
const FILTRES_VIDES = { sport: null, positionId: null, levels: [], ageMin: 14, ageMax: 35, city: '', country: '', gender: null };
const TAILLE_PAGE_PROFILS = 20;

function SearchView({ currentUserId, onSelectProfile, athletesOnly,
                      dbShortlist, onAddToShortlist, onRemoveFromShortlist }) {
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState(FILTRES_VIDES);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const refs = useReferentiels();
  const postesDuSport = useMemo(
    () => (filters.sport ? (refs.postesParSport[filters.sport] ?? []) : []),
    [filters.sport, refs.postesParSport]);
  // Le poste dépend du sport : on ne retient l'ancien choix que tant qu'il
  // appartient à la liste du sport sélectionné.
  const posteFiltre = postesDuSport.some(o => o.id === filters.positionId) ? filters.positionId : null;
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pageProfils, setPageProfils] = useState(0);
  const [finProfils, setFinProfils] = useState(false);
  const [ignore, setIgnore] = useState('');   // mots de la phrase sans résultat

  const phrase = query.trim();
  const lu = useMemo(() => comprendreRecherche(phrase, { postesParSport: refs.postesParSport }), [phrase, refs.postesParSport]);
  // Sous trois caractères, l'index de texte ne peut pas servir : on attend.
  const texteUtilisable = phrase.length === 0 || phrase.length >= 3;

  // Ce que dit la phrase l'emporte sur les filtres du panneau.
  const criteres = useMemo(() => {
    const c = { ...filters, positionIds: posteFiltre ? [posteFiltre] : [null], ...lu.filtres };
    if (lu.filtres.sport && !lu.filtres.positionIds) c.positionIds = [null];
    return c;
  }, [filters, posteFiltre, lu]);

  useEffect(() => {
    if (!texteUtilisable) return;
    let annule = false;
    // Délai de grâce : sans lui, chaque frappe lancerait une requête.
    const minuteur = setTimeout(async () => {
      setLoading(true);
      // Tous les critères sont appliqués par le serveur AVANT la pagination.
      // Un mot large (« un milieu ») couvre plusieurs postes : un appel par
      // poste, puis on réunit.
      const chercher = async (texte) => {
        const reponses = await Promise.all(criteres.positionIds.map(poste => supabase.rpc('search_athletes', {
          p_query: texte || null,
          p_sport: criteres.sport || null,
          p_gender: criteres.gender || null,
          p_age_min: criteres.ageMin,
          p_age_max: criteres.ageMax,
          p_limit: TAILLE_PAGE_PROFILS,
          p_offset: pageProfils * TAILLE_PAGE_PROFILS,
          p_country: criteres.country || null,
          p_region: null,
          p_city: criteres.city || null,
          p_nationality: null,
          p_levels: criteres.levels.length ? criteres.levels : null,
          p_position_id: poste || null,
          // Le recruteur ne cherche que des athlètes ; les autres trouvent
          // aussi les recruteurs, sauf quand leur phrase décrit un joueur.
          p_include_recruiters: !athletesOnly && !lu.aCompris,
        })));
        for (const { error } of reponses) if (error) console.error('Erreur recherche de profils:', error);
        return { lignes: reponses.flatMap(r => r.data || []), fini: reponses.every(r => (r.data || []).length < TAILLE_PAGE_PROFILS) };
      };
      let res = await chercher(lu.aCompris ? lu.reste : phrase);
      let oublie = '';
      if (lu.reste && pageProfils === 0 && res.lignes.length === 0) {
        res = await chercher('');
        oublie = lu.reste;
      }
      if (annule) return;
      const page = res.lignes.filter(p => p.id !== currentUserId);
      if (pageProfils === 0) setIgnore(oublie);
      setProfiles(prev => (pageProfils === 0 ? page : [...prev, ...page]));
      setFinProfils(res.fini || !!oublie);
      setLoading(false);
    }, 300);
    return () => { annule = true; clearTimeout(minuteur); };
  }, [phrase, lu, criteres, texteUtilisable, pageProfils, athletesOnly, currentUserId]);

  // Toute modification repart de la première page.
  useEffect(() => { setPageProfils(0); }, [phrase, filters, athletesOnly]);

  const maj = (champs) => setFilters(f => ({ ...f, ...champs }));
  const resetFilters = () => setFilters(FILTRES_VIDES);
  const toggleLevel = (id) => maj({ levels: filters.levels.includes(id) ? filters.levels.filter(l => l !== id) : [...filters.levels, id] });

  // Filtres du panneau, retirables d'un geste. Ceux que la phrase remplace
  // n'apparaissent pas deux fois.
  const pastilles = [];
  const sp = SPORTS.find(x => x.id === filters.sport);
  if (sp && !lu.filtres.sport) pastilles.push({ cle: 'sport', texte: sp.label, retirer: () => maj({ sport: null, positionId: null }) });
  const poste = postesDuSport.find(o => o.id === posteFiltre);
  if (poste && !lu.filtres.positionIds) pastilles.push({ cle: 'poste', texte: poste.label, retirer: () => maj({ positionId: null }) });
  if (!lu.filtres.levels) for (const lv of filters.levels) pastilles.push({ cle: `niveau-${lv}`, texte: LEVEL_LABELS[lv]?.label || lv, retirer: () => toggleLevel(lv) });
  if (lu.filtres.ageMin == null && (filters.ageMin !== FILTRES_VIDES.ageMin || filters.ageMax !== FILTRES_VIDES.ageMax)) {
    pastilles.push({ cle: 'age', texte: `${filters.ageMin} à ${filters.ageMax} ans`, retirer: () => maj({ ageMin: FILTRES_VIDES.ageMin, ageMax: FILTRES_VIDES.ageMax }) });
  }
  if (filters.city.trim() && !lu.filtres.city) pastilles.push({ cle: 'ville', texte: filters.city.trim(), retirer: () => maj({ city: '' }) });
  if (filters.country.trim()) pastilles.push({ cle: 'pays', texte: filters.country.trim(), retirer: () => maj({ country: '' }) });
  if (filters.gender && !lu.filtres.gender) pastilles.push({ cle: 'genre', texte: GENRES_RECHERCHES[filters.gender], retirer: () => maj({ gender: null }) });

  const nomSport = lu.filtres.sport && SPORTS.find(x => x.id === lu.filtres.sport)?.label;
  const compris = [...lu.compris, nomSport].filter(Boolean);
  const labelKind = athletesOnly || lu.aCompris ? 'athlète' : 'profil';
  const pluriel = profiles.length > 1 ? 's' : '';
  const champ = { backgroundColor: C.surface, color: C.text };

  return (
    <div className="pb-36 overflow-y-auto" style={{ height: '100dvh', backgroundColor: C.bg, paddingTop: 'max(52px, calc(env(safe-area-inset-top, 0px) + 16px))' }}>
      <div className="px-5">
        <h1 className="text-[32px] font-extrabold leading-none mb-5" style={{ color: C.text }}>
          {athletesOnly ? 'Qui cherches-tu ?' : 'Rechercher'}
        </h1>

        <div className="rounded-2xl p-2 pl-4" style={{ backgroundColor: C.surface }}>
          <textarea value={query} onChange={(e) => setQuery(e.target.value.replace(/\n/g, ' '))} rows={2}
            aria-label="Décris qui tu cherches"
            placeholder={athletesOnly ? 'Décris le joueur, comme tu le dirais à voix haute' : 'Un nom, un club, ou qui tu cherches'}
            className="recherche w-full pt-2.5 pr-2 bg-transparent text-[17px] leading-snug outline-none resize-none"
            style={{ color: C.text }} />
          <div className="flex items-center justify-end gap-1.5">
            {query && (
              <button onClick={() => setQuery('')} aria-label="Effacer"
                className="w-11 h-11 rounded-full flex items-center justify-center" style={{ color: C.textDim }}>
                <X size={19} />
              </button>
            )}
            <button onClick={() => setFiltersOpen(true)} aria-label={`Filtres${pastilles.length ? `, ${pastilles.length} actif${pastilles.length > 1 ? 's' : ''}` : ''}`}
              className="h-11 px-4 rounded-full flex items-center gap-2 text-sm font-semibold"
              style={{ backgroundColor: C.surface2, color: C.text }}>
              <SlidersHorizontal size={16} strokeWidth={2.1} /> Filtres
            </button>
            <MicButton onTranscript={(text) => setQuery(text)} size={44} title="Dicter ma recherche" />
          </div>
        </div>

        {/* Ce que l'application a compris de la phrase */}
        {lu.aCompris && (
          <p className="mt-4 text-sm leading-relaxed" style={{ color: C.textDim }} aria-live="polite">
            Je cherche{' '}
            {compris.map((c, i) => (
              <React.Fragment key={c}>
                {i > 0 && ', '}<strong className="font-semibold" style={{ color: C.gold }}>{c}</strong>
              </React.Fragment>
            ))}
            {ignore && <>. Rien pour « {ignore} » : voici les plus proches.</>}
          </p>
        )}

        {athletesOnly && !phrase && pastilles.length === 0 && (
          <ul className="mt-4 flex flex-col items-start gap-2">
            {EXEMPLES_RECHERCHE.map(ex => (
              <li key={ex}>
                <button onClick={() => setQuery(ex)} className="h-11 px-4 rounded-full text-sm active:opacity-70"
                  style={{ border: `1px solid rgba(255,255,255,0.16)`, color: C.text }}>
                  {ex}
                </button>
              </li>
            ))}
          </ul>
        )}

        {pastilles.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {pastilles.map(pa => (
              <button key={pa.cle} onClick={pa.retirer} aria-label={`Retirer le filtre ${pa.texte}`}
                className="h-9 pl-3.5 pr-2.5 rounded-full text-[13px] font-semibold inline-flex items-center gap-1.5"
                style={{ backgroundColor: C.surface2, color: C.text }}>
                {pa.texte} <X size={13} strokeWidth={2.4} style={{ color: C.textDim }} />
              </button>
            ))}
          </div>
        )}

        <p className="mt-6 mb-1 text-[13px]" style={{ color: C.textDim }}>
          {/* « affichés », pas « trouvés » : la liste est paginée, le compte à
              l'écran n'est pas le total. */}
          {!texteUtilisable ? 'Encore une lettre ou deux…'
            : loading && profiles.length === 0 ? 'Recherche…'
              : `${profiles.length}${finProfils ? '' : '+'} ${labelKind}${pluriel} affiché${pluriel}`}
        </p>

        {texteUtilisable && !loading && profiles.length === 0 ? (
          <div className="py-10">
            <p className="text-base font-semibold" style={{ color: C.text }}>Personne ne correspond pour l'instant.</p>
            <p className="text-sm mt-1" style={{ color: C.textDim }}>Enlève un critère : une ville, un âge ou un niveau.</p>
            {(phrase || pastilles.length > 0) && (
              <button onClick={() => { setQuery(''); resetFilters(); }} className="h-11 mt-4 px-5 rounded-full text-sm font-bold"
                style={{ backgroundColor: C.surface2, color: C.text }}>
                Tout effacer
              </button>
            )}
          </div>
        ) : (
          <ul style={{ opacity: loading ? 0.5 : 1, transition: 'opacity .2s ease' }}>
            {profiles.map(p => {
              const status = dbShortlist?.get(p.id)?.status;
              return (
                <ProfileCard key={p.id} profile={p}
                  onSelect={() => onSelectProfile?.(p)}
                  shortlistStatus={status}
                  onToggleShortlist={onAddToShortlist && !p.is_recruiter
                    ? () => (status ? onRemoveFromShortlist?.(p.id) : onAddToShortlist?.(p.id))
                    : undefined} />
              );
            })}
          </ul>
        )}
        {!finProfils && profiles.length > 0 && (
          <button onClick={() => setPageProfils(n => n + 1)} disabled={loading}
            className="w-full h-12 mt-4 rounded-full text-sm font-semibold"
            style={{ backgroundColor: C.surface, color: C.text, opacity: loading ? 0.5 : 1 }}>
            {loading ? 'Recherche…' : 'Voir plus'}
          </button>
        )}
      </div>

      {filtersOpen && createPortal(
        <div className="fixed inset-0 z-[90] flex items-end fade-in"
          style={{ backgroundColor: 'rgba(0,0,0,0.6)' }} onClick={() => setFiltersOpen(false)}>
          <div className="w-full rounded-t-2xl flex flex-col monte" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Filtres"
            style={{ backgroundColor: C.surface, maxHeight: '88dvh' }}>
            <div className="flex items-center justify-between px-5 pt-5 pb-3">
              <h2 className="text-xl font-extrabold" style={{ color: C.text }}>Filtres</h2>
              <div className="flex items-center gap-1">
                {pastilles.length > 0 && (
                  <button onClick={resetFilters} className="h-11 px-3 text-sm font-semibold" style={{ color: C.textDim }}>Tout effacer</button>
                )}
                <button onClick={() => setFiltersOpen(false)} aria-label="Fermer les filtres"
                  className="w-11 h-11 rounded-full flex items-center justify-center" style={{ backgroundColor: C.surface2 }}>
                  <X size={18} style={{ color: C.text }} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 pb-5 flex flex-col gap-6">
              <div>
                <LibelleChamp>Sport</LibelleChamp>
                <div className="flex gap-2 overflow-x-auto scrollbar-none -mx-5 px-5">
                  {SPORTS.map(x => {
                    const active = filters.sport === x.id;
                    return (
                      <button key={x.id} aria-pressed={active}
                        onClick={() => maj({ sport: active ? null : x.id, positionId: null })}
                        className="h-11 px-4 rounded-full text-sm font-semibold flex-shrink-0 whitespace-nowrap"
                        style={styleChoix(active)}>
                        {x.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {filters.sport && postesDuSport.length > 0 && (
                <ChampSelect label="Poste" value={posteFiltre} onChange={(id) => maj({ positionId: id })}
                  options={postesDuSport} placeholder="Tous les postes" />
              )}

              <div>
                <LibelleChamp>Âge</LibelleChamp>
                <div className="flex items-center gap-3 text-sm" style={{ color: C.textDim }}>
                  <span>De</span>
                  <input type="number" inputMode="numeric" min={10} max={100} value={filters.ageMin} aria-label="Âge minimum"
                    onChange={(e) => maj({ ageMin: Number(e.target.value) || 10 })}
                    className="w-20 h-12 rounded-xl text-base text-center outline-none" style={{ ...champ, backgroundColor: C.surface2 }} />
                  <span>à</span>
                  <input type="number" inputMode="numeric" min={10} max={100} value={filters.ageMax} aria-label="Âge maximum"
                    onChange={(e) => maj({ ageMax: Number(e.target.value) || 100 })}
                    className="w-20 h-12 rounded-xl text-base text-center outline-none" style={{ ...champ, backgroundColor: C.surface2 }} />
                  <span>ans</span>
                </div>
              </div>

              <div>
                <LibelleChamp>Niveau</LibelleChamp>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(LEVEL_LABELS).map(([id, lv]) => (
                    <button key={id} aria-pressed={filters.levels.includes(id)} onClick={() => toggleLevel(id)}
                      className="h-11 px-4 rounded-full text-sm font-semibold" style={styleChoix(filters.levels.includes(id))}>
                      {lv.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[{ libelle: 'Ville', champ: 'city', exemple: 'Rennes' }, { libelle: 'Pays', champ: 'country', exemple: 'France' }].map(ch => (
                  <label key={ch.champ} className="block min-w-0">
                    <LibelleChamp>{ch.libelle}</LibelleChamp>
                    <input type="text" value={filters[ch.champ]} placeholder={ch.exemple}
                      onChange={(e) => maj({ [ch.champ]: e.target.value })}
                      className="w-full h-12 px-4 rounded-xl text-base outline-none" style={{ ...champ, backgroundColor: C.surface2 }} />
                  </label>
                ))}
              </div>

              <div>
                <LibelleChamp>Genre</LibelleChamp>
                <div className="flex gap-2">
                  {[{ id: null, label: 'Tous' }, { id: 'M', label: 'Hommes' }, { id: 'F', label: 'Femmes' }].map(g => {
                    const active = (filters.gender ?? null) === g.id;
                    return (
                      <button key={String(g.id)} aria-pressed={active} onClick={() => maj({ gender: g.id })}
                        className="h-11 px-4 rounded-full text-sm font-semibold" style={styleChoix(active)}>{g.label}</button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="px-5 pt-3" style={{ paddingBottom: 'max(24px, calc(env(safe-area-inset-bottom, 0px) + 12px))' }}>
              <button onClick={() => setFiltersOpen(false)} className="w-full h-14 rounded-full text-base font-bold"
                style={{ backgroundColor: C.text, color: C.bg }}>
                {loading ? 'Voir les résultats' : `Voir ${profiles.length}${finProfils ? '' : '+'} ${labelKind}${pluriel}`}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

// Côté recruteur : la même recherche, limitée aux athlètes.
function DiscoveryView(props) {
  return <SearchView {...props} athletesOnly />;
}

// — Le ScoutChatbot (mock NLP) a été retiré : il ciblait des données fictives —
// ═══ MESSAGES ══════════════════════════════════════════════════════
// ─── Helper formatage temps relatif ──────────────────────────
function timeAgo(iso) {
  if (!iso) return '';
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return 'maintenant';
  if (diff < 3600) return `${Math.floor(diff / 60)}min`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}j`;
  return new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
}

// ─── NEW CONVERSATION MODAL ─────────────────────────────────────
function NewConversationModal({ currentUserId, onClose, onSelect, onSelectProfile }) {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancel = false;
    (async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, is_recruiter, organization, sport, avatar_url, banner_url')
        .neq('id', currentUserId)
        .order('full_name');
      if (cancel) return;
      if (error) console.error('Erreur chargement contacts:', error);
      setUsers(data || []);
      setLoading(false);
    })();
    return () => { cancel = true; };
  }, [currentUserId]);

  const filtered = users.filter(u =>
    !search || (u.full_name || '').toLowerCase().includes(search.toLowerCase())
      || (u.organization || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-[80] flex items-end" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
      onClick={onClose}>
      <div className="w-full rounded-t-2xl flex flex-col"
        style={{ backgroundColor: C.bg, height: '80dvh', border: `1px solid ${C.border}` }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: C.border }}>
          <div className="text-base font-extrabold" style={{ color: C.text }}>Nouvelle conversation</div>
          <button onClick={onClose} className="w-9 h-9 rounded-full flex items-center justify-center"
            style={{ backgroundColor: C.surface }}>
            <X size={16} style={{ color: C.text }} />
          </button>
        </div>

        <div className="px-4 py-3 border-b" style={{ borderColor: C.border }}>
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: C.textMute }} />
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un utilisateur…"
              className="w-full pl-9 pr-3 py-2 rounded-lg text-sm outline-none"
              style={{ backgroundColor: C.surface, color: C.text }} />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 size={20} className="animate-spin" style={{ color: C.textDim }} />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-8 text-sm" style={{ color: C.textDim }}>
              Aucun utilisateur trouvé
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              {filtered.map(u => (
                <div key={u.id}
                  className="flex items-center gap-3 p-2.5 rounded-lg"
                  style={{ backgroundColor: C.surface }}>
                  {/* Tap sur l'utilisateur → voir son profil complet (avec bannière) */}
                  <button onClick={() => onSelectProfile?.(u)}
                    className="flex items-center gap-3 flex-1 min-w-0 text-left">
                    <Avatar profile={u} size={44} />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold truncate" style={{ color: C.text }}>
                        {u.full_name || 'Utilisateur'}
                      </div>
                      <div className="text-[11px] truncate" style={{ color: C.textDim }}>
                        {u.is_recruiter ? `${u.organization || 'Recruteur'}` : 'Athlète'}
                      </div>
                    </div>
                  </button>
                  {/* Bouton message direct */}
                  <button onClick={() => onSelect(u)}
                    aria-label="Envoyer un message"
                    className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: C.surface, color: C.text }}>
                    <Send size={16} strokeWidth={2.2} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── CANDIDATURE MODAL (athlète) ────────────────────────────────
function CandidatureModal({ currentUser, onClose, onLoadAlreadyApplied, onSend }) {
  const [message, setMessage] = useState('');
  const [recruiters, setRecruiters] = useState([]);
  const [alreadyApplied, setAlreadyApplied] = useState(new Set());
  const [selected, setSelected] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  // Vidéos jointes à la candidature
  const [myVideos, setMyVideos] = useState([]);
  const [attachedVideoIds, setAttachedVideoIds] = useState(new Set());
  const [videoPickerOpen, setVideoPickerOpen] = useState(false);

  // Charger MES vidéos (athlète)
  useEffect(() => {
    if (!currentUser?.id) return;
    let cancel = false;
    (async () => {
      const { data, error } = await supabase
        .from('videos')
        .select('id, title, video_url, thumbnail_url, sport, video_type, created_at')
        .eq('user_id', currentUser.id)
        .not('video_url', 'is', null)
        .order('created_at', { ascending: false });
      if (cancel) return;
      if (error) console.error('Erreur chargement mes vidéos:', error);
      setMyVideos(data || []);
    })();
    return () => { cancel = true; };
  }, [currentUser?.id]);

  const toggleVideo = (id) => setAttachedVideoIds(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const removeVideo = (id) => setAttachedVideoIds(prev => {
    const next = new Set(prev); next.delete(id); return next;
  });

  // Charger les recruteurs filtrés par sport de l'athlète + ceux déjà contactés
  useEffect(() => {
    if (!currentUser?.id) return;
    let cancel = false;
    setLoading(true);
    (async () => {
      const sport = currentUser.sport;
      let q = supabase.from('profiles')
        .select('id, full_name, organization, sport, country, region, city, avatar_url, verified, is_recruiter, recruiting_gender, recruiting_levels, recruiting_age_min, recruiting_age_max')
        .eq('is_recruiter', true);
      if (sport) q = q.eq('sport', sport);
      const [recRes, applied] = await Promise.all([
        q.order('created_at', { ascending: false }),
        onLoadAlreadyApplied(currentUser.id),
      ]);
      if (cancel) return;
      if (recRes.error) console.error('Erreur recruteurs:', recRes.error);
      setRecruiters(recRes.data || []);
      setAlreadyApplied(applied);
      setLoading(false);
    })();
    return () => { cancel = true; };
  }, [currentUser?.id]);

  // Seulement les recruteurs que ton profil peut intéresser : ton sport
  // (demandé au serveur), et leur genre et tranche d'âge s'ils en ont précisé.
  const filtered = recruiters.filter(r => {
    if (currentUser?.gender && r.recruiting_gender && r.recruiting_gender !== 'all'
      && r.recruiting_gender !== currentUser.gender) return false;
    if (currentUser?.age != null && r.recruiting_age_min != null && r.recruiting_age_max != null
      && (currentUser.age < r.recruiting_age_min || currentUser.age > r.recruiting_age_max)) return false;
    return true;
  });

  const eligible = filtered.filter(r => !alreadyApplied.has(r.id));

  const toggle = (id) => setSelected(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const toggleAll = () => {
    if (selected.size === eligible.length) setSelected(new Set());
    else setSelected(new Set(eligible.map(r => r.id)));
  };

  const handleSend = async () => {
    if (selected.size === 0) { setError('Sélectionne au moins un recruteur'); return; }
    setError(''); setSubmitting(true);
    const res = await onSend(Array.from(selected), message, Array.from(attachedVideoIds));
    setSubmitting(false);
    if (res.error) { setError(res.error); return; }
    setResult(res);
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-end" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
      onClick={onClose}>
      <div className="w-full rounded-t-2xl flex flex-col"
        style={{ backgroundColor: C.bg, height: '92dvh', border: `1px solid ${C.border}` }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: C.border }}>
          <div className="flex items-center gap-2">
            <div className="text-base font-extrabold" style={{ color: C.text }}>Me présenter</div>
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-full flex items-center justify-center"
            style={{ backgroundColor: C.surface }}>
            <X size={16} style={{ color: C.text }} />
          </button>
        </div>

        {result ? (
          <div className="flex-1 px-6 py-12 text-center flex flex-col items-center justify-center">
            <CheckCircle2 size={56} style={{ color: C.green }} className="mb-3" />
            <h3 className="text-xl font-extrabold mb-1" style={{ color: C.text }}>
              {result.sent} candidature{result.sent > 1 ? 's' : ''} envoyée{result.sent > 1 ? 's' : ''}
            </h3>
            {result.skipped > 0 && (
              <p className="text-xs mt-2" style={{ color: C.textDim }}>
                {result.skipped} recruteur{result.skipped > 1 ? 's' : ''} déjà contacté{result.skipped > 1 ? 's' : ''} précédemment.
              </p>
            )}
            <button onClick={onClose}
              className="mt-6 px-6 py-2.5 rounded-xl text-sm font-bold"
              style={{ backgroundColor: C.text, color: C.bg }}>
              Fermer
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-4 py-3">
              {/* Liste des recruteurs */}
              <div className="flex items-center justify-between mb-2">
                <div className="text-[11px] font-semibold" style={{ color: C.textDim }}>
                  À qui ?
                </div>
                {eligible.length > 0 && (
                  <button onClick={toggleAll} className="text-[11px] font-bold" style={{ color: C.textDim }}>
                    {selected.size === eligible.length ? 'Tout désélectionner' : 'Tout sélectionner'}
                  </button>
                )}
              </div>

              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 size={20} className="animate-spin" style={{ color: C.textDim }} />
                </div>
              ) : filtered.length === 0 ? (
                <div className="rounded-xl py-10 px-6 text-center"
                  style={{ backgroundColor: C.surface }}>
                  <Briefcase size={28} style={{ color: C.textMute }} className="mx-auto mb-2" />
                  <p className="text-xs" style={{ color: C.textDim }}>
                    Aucun recruteur de ton sport ne cherche ton profil pour l'instant.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-1.5 mb-4">
                  {filtered.map(r => {
                    const isApplied = alreadyApplied.has(r.id);
                    const isSel = selected.has(r.id);
                    const loc = [r.city, r.region, r.country].filter(Boolean).join(', ');
                    return (
                      <button key={r.id} onClick={() => !isApplied && toggle(r.id)}
                        disabled={isApplied}
                        className="flex items-center gap-3 p-2.5 rounded-xl text-left"
                        style={{
                          backgroundColor: isSel ? C.surface2 : C.surface,
                          opacity: isApplied ? 0.5 : 1,
                        }}>
                        <Avatar profile={r} size={40} ringWidth={1.5} />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold truncate flex items-center gap-1" style={{ color: C.text }}>
                            {r.full_name || 'Recruteur'}
                            {r.verified && <BadgeCheck size={11} fill={C.gold} stroke={C.bg} strokeWidth={2.5} />}
                          </div>
                          <div className="text-[11px] truncate" style={{ color: C.textDim }}>
                            {r.organization || 'Recruteur'}
                          </div>
                          {loc && (
                            <div className="text-[11px] truncate" style={{ color: C.textMute }}><PinIcon size={10} strokeWidth={2.4} className="inline align-[-1px] mr-1" />{loc}</div>
                          )}
                        </div>
                        {isApplied ? (
                          <span className="text-[11px] font-bold flex-shrink-0" style={{ color: C.textMute }}>Déjà contacté</span>
                        ) : (
                          <div className="w-5 h-5 rounded flex items-center justify-center flex-shrink-0"
                            style={{
                              backgroundColor: isSel ? C.text : 'transparent',
                              border: `1.5px solid ${isSel ? C.text : C.textMute}`,
                            }}>
                            {isSel && <CheckCircle2 size={12} fill={C.bg} stroke={C.bg} strokeWidth={3} />}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Message */}
              <div className="text-[13px] font-semibold mb-2" style={{ color: C.textDim }}>
                Ton message
              </div>
              <textarea value={message} onChange={(e) => setMessage(e.target.value)}
                rows={4} maxLength={1500}
                placeholder="Présente-toi, parle de tes objectifs, tes disponibilités…"
                className="w-full px-3 py-2.5 rounded-xl text-sm outline-none resize-none"
                style={{ backgroundColor: C.surface, color: C.text }} />
              <div className="text-[11px] mt-1 text-right" style={{ color: C.textMute }}>
                {message.length}/1500
              </div>

              {/* Vidéos jointes à la candidature */}
              <div className="text-[11px] font-semibold mt-4 mb-2" style={{ color: C.textDim }}>
                Tes vidéos{attachedVideoIds.size > 0 ? ` (${attachedVideoIds.size})` : ''}
              </div>

              {/* Affichage des vidéos déjà sélectionnées */}
              {attachedVideoIds.size > 0 && (
                <div className="flex flex-col gap-1.5 mb-2">
                  {Array.from(attachedVideoIds).map(id => {
                    const v = myVideos.find(x => x.id === id);
                    if (!v) return null;
                    const thumb = getVideoThumb(v);
                    return (
                      <div key={id} className="flex items-center gap-2 px-2 py-1.5 rounded-lg"
                        style={{ backgroundColor: C.surface, border: `1px solid ${C.borderGold}` }}>
                        <div className="w-10 h-10 rounded-md overflow-hidden flex-shrink-0"
                          style={{ backgroundColor: '#000' }}>
                          {thumb ? <img loading="lazy" decoding="async" src={thumb} alt="" className="w-full h-full object-cover" />
                            : <div className="w-full h-full flex items-center justify-center"><Play size={12} style={{ color: C.textDim }} /></div>}
                        </div>
                        <div className="flex-1 min-w-0 text-xs font-semibold truncate" style={{ color: C.text }}>
                          {v.title || 'Vidéo'}
                        </div>
                        <button onClick={() => removeVideo(id)}
                          className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                          style={{ backgroundColor: C.surface2 }}>
                          <X size={11} style={{ color: C.textDim }} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Bouton + Ajouter une vidéo */}
              <button onClick={() => setVideoPickerOpen(o => !o)}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold"
                style={{
                  backgroundColor: C.surface,
                  color: C.textDim,
                  
                }}>
                <Plus size={14} strokeWidth={2.6} />
                {videoPickerOpen ? 'Fermer la sélection' : 'Ajouter une vidéo'}
              </button>

              {/* Sélecteur de vidéos (déroulé) */}
              {videoPickerOpen && (
                <div className="mt-2 rounded-xl p-2 fade-in"
                  style={{ backgroundColor: C.bg, border: `1px solid ${C.border}` }}>
                  {myVideos.length === 0 ? (
                    <div className="py-6 text-center">
                      <Camera size={24} style={{ color: C.textMute }} className="mx-auto mb-1.5" />
                      <p className="text-[11px]" style={{ color: C.textDim }}>
                        Tu n'as encore publié aucune vidéo.<br />
                        Publie une vidéo avec le bouton + pour pouvoir la joindre.
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1">
                      {myVideos.map(v => {
                        const checked = attachedVideoIds.has(v.id);
                        const thumb = getVideoThumb(v);
                        const vsport = SPORTS.find(s => s.id === v.sport);
                        return (
                          <button key={v.id} onClick={() => toggleVideo(v.id)}
                            className="flex items-center gap-2.5 p-2 rounded-lg text-left"
                            style={{
                              backgroundColor: checked ? C.goldSoft : 'transparent',
                              border: `1px solid ${checked ? C.text : 'transparent'}`,
                            }}>
                            <div className="w-12 h-12 rounded-md overflow-hidden flex-shrink-0"
                              style={{ backgroundColor: '#000' }}>
                              {thumb ? <img loading="lazy" decoding="async" src={thumb} alt="" className="w-full h-full object-cover" />
                                : <div className="w-full h-full flex items-center justify-center"><Play size={14} style={{ color: C.textDim }} /></div>}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-xs font-semibold truncate" style={{ color: C.text }}>
                                {v.title || 'Vidéo'}
                              </div>
                              {vsport && (
                                <div className="text-[11px] truncate" style={{ color: C.textDim }}>
                                  {vsport.icon} {vsport.label}
                                </div>
                              )}
                            </div>
                            <div className="w-5 h-5 rounded flex items-center justify-center flex-shrink-0"
                              style={{
                                backgroundColor: checked ? C.text : 'transparent',
                                border: `1.5px solid ${checked ? C.gold : C.textMute}`,
                              }}>
                              {checked && <CheckCircle2 size={12} fill={C.bg} stroke={C.bg} strokeWidth={3} />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {error && (
                <div className="mt-3 px-3 py-2 rounded-lg text-xs"
                  style={{ backgroundColor: 'rgba(255,90,95,0.12)', color: C.red, border: `1px solid ${C.red}` }}>
                  {error}
                </div>
              )}
            </div>

            <div className="px-4 py-3 border-t" style={{ borderColor: C.border }}>
              <button onClick={handleSend} disabled={submitting || selected.size === 0}
                className="w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
                style={{
                  backgroundColor: submitting || selected.size === 0 ? 'rgba(255,255,255,0.35)' : C.gold,
                  color: C.bg,
                }}>
                {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={14} />}
                {submitting
                  ? 'Envoi…'
                  : `Envoyer à ${selected.size} recruteur${selected.size > 1 ? 's' : ''}`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// Modal recruteur → athlète : rédiger et envoyer une proposition.
function ProposalModal({ athlete, onClose, onSend }) {
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const sport = SPORTS.find(s => s.id === athlete?.sport);

  const submit = async () => {
    if (loading) return;
    setLoading(true); setError('');
    const res = await onSend(athlete.id, message);
    setLoading(false);
    if (res?.error) { setError(res.error); return; }
    setDone(true);
    setTimeout(onClose, 1300);
  };

  return (
    <div className="fixed inset-0 z-[92] flex items-end" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }} onClick={onClose}>
      <div className="w-full rounded-t-2xl" style={{ backgroundColor: C.bg, border: '1px solid ' + C.border }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: C.border }}>
          <div className="text-base font-extrabold" style={{ color: C.text }}>Proposer un essai</div>
          <button onClick={onClose} className="w-9 h-9 rounded-full flex items-center justify-center"
            style={{ backgroundColor: C.surface }}>
            <X size={16} style={{ color: C.text }} />
          </button>
        </div>
        <div className="px-4 py-4 space-y-3">
          {done ? (
            <div className="py-8 text-center">
              <CheckCircle2 size={40} style={{ color: C.green }} className="mx-auto mb-2" />
              <div className="text-sm font-bold" style={{ color: C.text }}>
                Proposition envoyée à {athlete?.full_name || "l'athlète"} !
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <Avatar profile={athlete} size={44} />
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate" style={{ color: C.text }}>{athlete?.full_name || 'Athlète'}</div>
                  <div className="text-[11px] truncate" style={{ color: C.textDim }}>
                    {sport ? `${sport.icon} ${sport.label}` : ''}{athlete?.position ? ` · ${athlete.position}` : ''}
                  </div>
                </div>
              </div>
              <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={5}
                placeholder="Présente ton club / ton projet et ce que tu proposes à cet athlète…"
                className="w-full rounded-xl px-3 py-2.5 text-sm resize-none"
                style={{ backgroundColor: C.surface, color: C.text, border: '1px solid ' + C.border, outline: 'none' }} />
              {error && (
                <div className="text-xs px-3 py-2 rounded-lg"
                  style={{ backgroundColor: 'rgba(255,90,95,0.12)', color: C.red, border: '1px solid ' + C.red }}>{error}</div>
              )}
              <button onClick={submit} disabled={loading || !message.trim()}
                className="w-full py-3 rounded-xl text-sm font-extrabold flex items-center justify-center gap-2"
                style={{ background: `linear-gradient(135deg, ${C.gold} 0%, ${C.goldDeep} 100%)`, color: C.bg, opacity: (loading || !message.trim()) ? 0.6 : 1 }}>
                {loading ? <Loader2 size={16} className="animate-spin" /> : null} Envoyer
              </button>
              <p className="text-[11px] text-center" style={{ color: C.textDim }}>
                L'athlète recevra ta proposition dans sa messagerie et pourra l'accepter ou la refuser.
              </p>
            </>
          )}
        </div>
        <div style={{ height: 'env(safe-area-inset-bottom)' }} />
      </div>
    </div>
  );
}

// Modal recruteur → athlète : proposer un essai (date, heure, lieu, note).
function AppointmentModal({ athlete, onClose, onCreate }) {
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [location, setLocation] = useState('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const sport = SPORTS.find(s => s.id === athlete?.sport);
  const todayStr = new Date().toISOString().slice(0, 10);

  const submit = async () => {
    if (loading) return;
    if (!date || !time) { setError('Choisis une date et une heure.'); return; }
    const dt = new Date(`${date}T${time}`);
    if (isNaN(dt.getTime())) { setError('Date ou heure invalide.'); return; }
    setLoading(true); setError('');
    const res = await onCreate(athlete.id, dt.toISOString(), location, note);
    setLoading(false);
    if (res?.error) { setError(res.error); return; }
    setDone(true);
    setTimeout(onClose, 1300);
  };

  const inputStyle = { backgroundColor: C.surface, color: C.text, border: '1px solid ' + C.border, outline: 'none' };

  return (
    <div className="fixed inset-0 z-[92] flex items-end" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }} onClick={onClose}>
      <div className="w-full rounded-t-2xl" style={{ backgroundColor: C.bg, border: '1px solid ' + C.border }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: C.border }}>
          <div className="text-base font-extrabold" style={{ color: C.text }}>Fixer un essai</div>
          <button onClick={onClose} className="w-9 h-9 rounded-full flex items-center justify-center"
            style={{ backgroundColor: C.surface }}>
            <X size={16} style={{ color: C.text }} />
          </button>
        </div>
        <div className="px-4 py-4 space-y-3">
          {done ? (
            <div className="py-8 text-center">
              <CheckCircle2 size={40} style={{ color: C.green }} className="mx-auto mb-2" />
              <div className="text-sm font-bold" style={{ color: C.text }}>
                Essai proposé à {athlete?.full_name || "l'athlète"} !
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <Avatar profile={athlete} size={44} />
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate" style={{ color: C.text }}>{athlete?.full_name || 'Athlète'}</div>
                  <div className="text-[11px] truncate" style={{ color: C.textDim }}>
                    {sport ? `${sport.icon} ${sport.label}` : ''}{athlete?.position ? ` · ${athlete.position}` : ''}
                  </div>
                </div>
              </div>
              <div className="flex gap-2">
                <div className="flex-1">
                  <label className="text-[11px] font-semibold block mb-1" style={{ color: C.textDim }}>Date</label>
                  <input type="date" value={date} min={todayStr} onChange={(e) => setDate(e.target.value)}
                    className="w-full rounded-xl px-3 py-2.5 text-sm" style={inputStyle} />
                </div>
                <div className="flex-1">
                  <label className="text-[11px] font-semibold block mb-1" style={{ color: C.textDim }}>Heure</label>
                  <input type="time" value={time} onChange={(e) => setTime(e.target.value)}
                    className="w-full rounded-xl px-3 py-2.5 text-sm" style={inputStyle} />
                </div>
              </div>
              <div>
                <label className="text-[11px] font-semibold block mb-1" style={{ color: C.textDim }}>Lieu</label>
                <input type="text" value={location} onChange={(e) => setLocation(e.target.value)}
                  placeholder="Ex : Stade Léo-Lagrange, terrain n°2…"
                  className="w-full rounded-xl px-3 py-2.5 text-sm" style={inputStyle} />
              </div>
              <div>
                <label className="text-[11px] font-semibold block mb-1" style={{ color: C.textDim }}>Note (facultatif)</label>
                <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2}
                  placeholder="Crampons, arriver 15 min avant…"
                  className="w-full rounded-xl px-3 py-2.5 text-sm resize-none" style={inputStyle} />
              </div>
              {error && (
                <div className="text-xs px-3 py-2 rounded-lg"
                  style={{ backgroundColor: 'rgba(255,90,95,0.12)', color: C.red, border: '1px solid ' + C.red }}>{error}</div>
              )}
              <button onClick={submit} disabled={loading}
                className="w-full py-3 rounded-xl text-sm font-extrabold flex items-center justify-center gap-2"
                style={{ background: `linear-gradient(135deg, ${C.gold} 0%, ${C.goldDeep} 100%)`, color: C.bg, opacity: loading ? 0.6 : 1 }}>
                {loading ? <Loader2 size={16} className="animate-spin" /> : null} Envoyer l'invitation
              </button>
              <p className="text-[11px] text-center" style={{ color: C.textDim }}>
                L'athlète recevra l'invitation et pourra la confirmer ou la décliner. Le rendez-vous s'ajoutera à ton emploi du temps.
              </p>
            </>
          )}
        </div>
        <div style={{ height: 'env(safe-area-inset-bottom)' }} />
      </div>
    </div>
  );
}

function AppointmentCard({ item, isRecruiterViewer, onDecide, onSelectProfile, onOpenChat }) {
  const p = item.otherProfile;
  const status = item.status || 'proposed';
  const dt = new Date(item.starts_at);
  const quand = dt.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const heure = dt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const isPast = dt.getTime() < Date.now();
  const [label, couleur] = {
    accepted: ['Confirmé', C.green], declined: ['Décliné', C.textDim], cancelled: ['Annulé', C.textDim],
  }[status] || ['En attente', C.gold];
  return (
    <div className="rounded-2xl p-4 fade-in" style={{ backgroundColor: C.surface }}>
      <div className="flex items-center gap-3">
        <button onClick={() => p && onSelectProfile?.(p)} className="flex-shrink-0" aria-label="Voir le profil">
          <Avatar profile={p} size={46} />
        </button>
        <button onClick={() => p && onOpenChat?.(p)} className="flex-1 min-w-0 text-left" aria-label="Ouvrir la conversation">
          <span className="block text-base font-semibold truncate" style={{ color: C.text }}>{p?.full_name || 'Utilisateur'}</span>
          <span className="block text-[13px]" style={{ color: C.textDim }}>Essai{isPast ? ' passé' : ''}</span>
        </button>
        <span className="text-[13px] font-semibold flex-shrink-0" style={{ color: couleur }}>{label}</span>
      </div>
      <p className="etendu mt-3.5 text-lg font-bold leading-tight first-letter:uppercase" style={{ color: C.text }}>{quand}, {heure}</p>
      {(item.location || item.note) && (
        <p className="mt-1 text-[15px] leading-snug" style={{ color: C.textDim }}>{[item.location, item.note].filter(Boolean).join(' · ')}</p>
      )}
      {!isRecruiterViewer && status === 'proposed' && onDecide && (
        <BoutonsReponse oui="J'y serai" non="Décliner" onOui={() => onDecide(item.id, 'accepted')} onNon={() => onDecide(item.id, 'declined')} />
      )}
      {isRecruiterViewer && (status === 'proposed' || status === 'accepted') && !isPast && onDecide && (
        <button onClick={() => onDecide(item.id, 'cancelled')} className="h-11 mt-2 text-sm font-semibold" style={{ color: C.textDim }}>
          Annuler l'essai
        </button>
      )}
    </div>
  );
}

function DecisionBadge({ status }) {
  const [label, couleur] = {
    accepted: ['Acceptée', C.green], refused: ['Refusée', C.textDim],
  }[status] || ['En attente', C.gold];
  return <span className="text-[13px] font-semibold flex-shrink-0" style={{ color: couleur }}>{label}</span>;
}

// Accepter ou refuser : mêmes boutons pour une demande ou un essai.
function BoutonsReponse({ oui, non, onOui, onNon }) {
  return (
    <div className="mt-4 flex gap-2">
      <button onClick={onOui} className="gold-tap flex-1 h-12 rounded-full text-[15px] font-bold" style={{ backgroundColor: C.text, color: C.bg }}>{oui}</button>
      <button onClick={onNon} className="gold-tap flex-1 h-12 rounded-full text-[15px] font-semibold" style={{ backgroundColor: C.surface2, color: C.text }}>{non}</button>
    </div>
  );
}

function RequestCard({ item, isRecruiterViewer, kind, onDecide, onSelectProfile, onOpenChat }) {
  const p = item.otherProfile;
  const status = item.status || 'sent';
  const nVid = Array.isArray(item.video_ids) ? item.video_ids.length : 0;
  const canDecide = (kind === 'application' ? isRecruiterViewer : !isRecruiterViewer) && status === 'sent' && !!onDecide;
  const qui = p?.is_recruiter ? (p.organization || 'Recruteur')
    : [posteLisible(p || item), !p?.hide_location && p?.city].filter(Boolean).join(' · ');
  return (
    <div className="rounded-2xl p-4 fade-in" style={{ backgroundColor: C.surface }}>
      <div className="flex items-center gap-3">
        <button onClick={() => p && onSelectProfile?.(p)} className="flex-shrink-0" aria-label="Voir le profil">
          <Avatar profile={p} size={46} />
        </button>
        <button onClick={() => p && onOpenChat?.(p)} className="flex-1 min-w-0 text-left" aria-label="Ouvrir la conversation">
          <span className="flex items-center gap-1.5">
            <span className="text-base font-semibold truncate" style={{ color: C.text }}>{p?.full_name || 'Utilisateur'}</span>
            {p?.verified && <BadgeCheck size={14} fill={C.gold} stroke={C.bg} strokeWidth={2.5} className="flex-shrink-0" />}
          </span>
          <span className="block text-[13px] truncate" style={{ color: C.textDim }}>{qui}</span>
        </button>
        {canDecide ? <span className="text-xs flex-shrink-0" style={{ color: C.textDim }}>{timeAgo(item.created_at)}</span> : <DecisionBadge status={status} />}
      </div>
      {item.message && <p className="mt-3.5 text-[15px] leading-snug whitespace-pre-wrap" style={{ color: C.text }}>{item.message}</p>}
      {nVid > 0 && <p className="mt-2 text-[13px]" style={{ color: C.textDim }}>{nVid} vidéo{nVid > 1 ? 's' : ''} jointe{nVid > 1 ? 's' : ''}</p>}
      {canDecide && <BoutonsReponse oui="Accepter" non="Refuser" onOui={() => onDecide(item.id, 'accepted')} onNon={() => onDecide(item.id, 'refused')} />}
    </div>
  );
}

function MessagesView({ conversations, currentUserId, onOpenChat, onNewConversation, onSelectProfile,
                        isRecruiter, isAthlete, onOpenCandidature, applications = [], onDecideApplication,
                        proposals = [], onDecideProposal, appointments = [], onDecideAppointment }) {
  // Avant : quatre onglets (Messages, Candidatures, Propositions, Essais) à
  // ouvrir un par un pour savoir s'il s'y passait quelque chose. Tout tient
  // dans une liste : ce qui attend une réponse d'abord, puis les échanges.
  const demandes = [
    ...applications.map(x => ({ genre: 'application', x, attente: (x.status || 'sent') === 'sent' })),
    ...proposals.map(x => ({ genre: 'proposal', x, attente: (x.status || 'sent') === 'sent' })),
    ...appointments.map(x => ({ genre: 'appointment', x, attente: (x.status || 'proposed') === 'proposed' })),
  ].sort((a, b) => new Date(b.x.created_at || 0) - new Date(a.x.created_at || 0));
  const enAttente = demandes.filter(d => d.attente);
  const traitees = demandes.filter(d => !d.attente);
  const [voirTraitees, setVoirTraitees] = useState(false);
  const carteDemande = ({ genre, x }) => genre === 'appointment' ? (
    <AppointmentCard key={`rdv-${x.id}`} item={x} isRecruiterViewer={isRecruiter}
      onDecide={onDecideAppointment} onSelectProfile={onSelectProfile}
      onOpenChat={(prof) => onOpenChat({ otherProfile: prof })} />
  ) : (
    <RequestCard key={`${genre}-${x.id}`} item={x} isRecruiterViewer={isRecruiter} kind={genre}
      onDecide={genre === 'application' ? onDecideApplication : onDecideProposal} onSelectProfile={onSelectProfile}
      onOpenChat={(prof) => onOpenChat({ otherProfile: prof })} />
  );

  // Statut de la demande liée à un interlocuteur, affiché à droite de l'échange. On privilégie
  // une décision (acceptée/refusée) sur « en attente », puis le plus récent.
  const requestStatusFor = (otherId) => {
    const rel = [...applications, ...proposals].filter(r => r.otherProfile?.id === otherId);
    if (rel.length === 0) return null;
    rel.sort((a, b) => {
      const da = (a.status && a.status !== 'sent') ? 1 : 0;
      const db = (b.status && b.status !== 'sent') ? 1 : 0;
      if (da !== db) return db - da;
      return new Date(b.created_at || 0) - new Date(a.created_at || 0);
    });
    return rel[0].status || 'sent';
  };

  const vide = conversations.length === 0 && demandes.length === 0;
  const titreSection = (t) => <h2 className="text-[13px] font-semibold mt-7 mb-2" style={{ color: C.textDim, fontStretch: '100%', letterSpacing: 0 }}>{t}</h2>;

  return (
    <div className="pb-36 px-5 overflow-y-auto" style={{ height: '100dvh', backgroundColor: C.bg, paddingTop: 'max(52px, calc(env(safe-area-inset-top, 0px) + 16px))' }}>
      <div className="flex items-center justify-between">
        <h1 className="text-[32px] font-extrabold leading-none" style={{ color: C.text }}>Messages</h1>
        <button onClick={onNewConversation} aria-label="Nouvelle conversation"
          className="w-11 h-11 rounded-full flex items-center justify-center" style={{ backgroundColor: C.surface, color: C.text }}>
          <Edit3 size={18} strokeWidth={2.1} />
        </button>
      </div>

      {vide && (
        <div className="flex flex-col items-center text-center pt-24">
          <Halo size={84} vivant className="mb-7" />
          <p className="etendu text-lg font-bold" style={{ color: C.text }}>
            {isRecruiter ? 'Contacte un athlète' : 'Personne ne t\'a encore écrit'}
          </p>
          <p className="text-sm mt-1.5 max-w-[30ch]" style={{ color: C.textDim }}>
            {isRecruiter ? 'Ouvre un profil et touche « Contacter ». Vos échanges arriveront ici.'
              : isAthlete ? 'Une vidéo de plus, c\'est une chance de plus. Tu peux aussi faire le premier pas.'
                : 'Ouvre un profil et écris-lui.'}
          </p>
        </div>
      )}

      {isAthlete && (
        <button onClick={onOpenCandidature}
          className={`w-full h-14 rounded-full text-[15px] font-bold flex items-center justify-center gap-2 ${vide ? 'mt-7' : 'mt-6'}`}
          style={{ backgroundColor: vide ? C.text : C.surface, color: vide ? C.bg : C.text }}>
          <Send size={17} strokeWidth={2.2} /> Me présenter à un recruteur
        </button>
      )}

      {enAttente.length > 0 && (<>
        {titreSection('En attente de réponse')}
        <div className="flex flex-col gap-2">{enAttente.map(carteDemande)}</div>
      </>)}

      {conversations.length > 0 && (<>
        {demandes.length > 0 ? titreSection('Conversations') : <div className="h-4" />}
        <ul>
          {conversations.map(c => {
            const lastFromMe = c.lastMessage.sender_id === currentUserId;
            const preview = (lastFromMe ? 'Toi : ' : '') + (c.lastMessage.content || '');
            const reqStatus = requestStatusFor(c.otherId);
            const nonLu = c.unreadCount > 0;
            return (
              <li key={c.otherId} className="flex items-center gap-3.5 fade-in">
                <button onClick={() => onSelectProfile?.(c.otherProfile)} className="flex-shrink-0"
                  aria-label={`Voir le profil de ${c.otherProfile.full_name || 'cette personne'}`}>
                  <Avatar profile={c.otherProfile} size={54} />
                </button>
                <button onClick={() => onOpenChat(c)} className="flex-1 min-w-0 text-left py-3.5">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="text-base font-semibold truncate" style={{ color: C.text }}>{c.otherProfile.full_name || 'Utilisateur'}</span>
                    <span className="text-xs flex-shrink-0" style={{ color: C.textDim }}>{timeAgo(c.lastMessage.created_at)}</span>
                  </span>
                  <span className="flex items-center justify-between gap-2 mt-0.5">
                    <span className="text-sm truncate" style={{ color: nonLu ? C.text : C.textDim, fontWeight: nonLu ? 600 : 400 }}>{preview}</span>
                    {nonLu ? (
                      <span className="min-w-[22px] h-[22px] px-1.5 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                        style={{ backgroundColor: C.gold, color: C.bg }}>{c.unreadCount}</span>
                    ) : reqStatus ? <DecisionBadge status={reqStatus} /> : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </>)}

      {traitees.length > 0 && (
        <div className="mt-6">
          <button onClick={() => setVoirTraitees(v => !v)} aria-expanded={voirTraitees}
            className="h-11 flex items-center gap-1.5 text-sm font-semibold" style={{ color: C.textDim }}>
            Demandes terminées ({traitees.length})
            <ChevronDown size={16} style={{ transform: voirTraitees ? 'rotate(180deg)' : 'none' }} />
          </button>
          {voirTraitees && <div className="flex flex-col gap-2 mt-1">{traitees.map(carteDemande)}</div>}
        </div>
      )}
    </div>
  );
}

// Bandeau d'action en haut de la conversation (accepter/refuser une candidature,
// proposition ou un essai en attente, directement depuis le chat).
function ActionBanner({ title, subtitle, onAccept, onRefuse, acceptLabel, refuseLabel }) {
  return (
    <div className="rounded-2xl p-4" style={{ backgroundColor: C.surface }}>
      <div className="text-[15px] font-semibold" style={{ color: C.text }}>{title}</div>
      {subtitle && <div className="text-sm mt-0.5 line-clamp-2" style={{ color: C.textDim }}>{subtitle}</div>}
      <BoutonsReponse oui={acceptLabel} non={refuseLabel} onOui={onAccept} onNon={onRefuse} />
    </div>
  );
}

function ChatView({ otherProfile: otherProfileProp, currentUserId, onBack, onSendMessage, onMarkRead, onSelectProfile,
                    onLoadPendingSigning, onRespondToSigning, onDeleteMessage, onReport,
                    viewerIsRecruiter, onProposeTrial,
                    applications = [], proposals = [], appointments = [],
                    onDecideApplication, onDecideProposal, onDecideAppointment }) {
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [pendingSign, setPendingSign] = useState(null);
  const [signResponseOpen, setSignResponseOpen] = useState(null); // 'confirm' | 'refuse' | null
  const [signReply, setSignReply] = useState('');
  const [signSubmitting, setSignSubmitting] = useState(false);
  const [selectedMsgId, setSelectedMsgId] = useState(null); // message sélectionné pour menu actions
  const [deletingMsgId, setDeletingMsgId] = useState(null);
  // Copie locale du profil de l'interlocuteur, patchée en Realtime si modifié.
  // On expose `otherProfile` (live) sous le même nom pour ne pas avoir à
  // réécrire le reste du composant.
  const [liveOther, setLiveOther] = useState(otherProfileProp);
  useEffect(() => { setLiveOther(otherProfileProp); }, [otherProfileProp?.id]);
  useEffect(() => {
    if (!otherProfileProp?.id) return;
    const channel = supabase
      .channel(`chat-other-profile-${otherProfileProp.id}`)
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles',
          filter: `id=eq.${otherProfileProp.id}` },
        (payload) => {
          if (payload.new) setLiveOther(prev => ({ ...prev, ...payload.new }));
        })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [otherProfileProp?.id]);
  const otherProfile = liveOther || otherProfileProp;
  const scrollRef = useRef(null);

  const handleDeleteMessage = async (msgId) => {
    setDeletingMsgId(msgId);
    const { error } = await onDeleteMessage(msgId);
    setDeletingMsgId(null);
    if (!error) {
      setMessages(prev => prev.filter(m => m.id !== msgId));
      setSelectedMsgId(null);
    }
  };

  // Charger la demande de signature pending (si l'autre est recruteur qui m'a déclaré signé)
  useEffect(() => {
    if (!otherProfile?.id || !currentUserId || !onLoadPendingSigning) return;
    let cancel = false;
    (async () => {
      const c = await onLoadPendingSigning(otherProfile.id);
      if (!cancel) setPendingSign(c);
    })();
    return () => { cancel = true; };
  }, [otherProfile?.id, currentUserId]);

  // Realtime sur signing_confirmations pour rafraîchir l'encart
  useEffect(() => {
    if (!otherProfile?.id || !currentUserId) return;
    const channel = supabase
      .channel(`signing-${currentUserId}-${otherProfile.id}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'signing_confirmations' },
        async () => {
          if (onLoadPendingSigning) {
            const c = await onLoadPendingSigning(otherProfile.id);
            setPendingSign(c);
          }
        })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [otherProfile?.id, currentUserId]);

  // L'athlète peut répondre uniquement si la demande lui est destinée (= pending et il est l'athlete_id)
  const canRespond = pendingSign && pendingSign.status === 'pending'
                     && pendingSign.athlete_id === currentUserId;

  const handleRespond = async (accepted) => {
    if (!pendingSign) return;
    setSignSubmitting(true);
    const { error } = await onRespondToSigning(pendingSign.id, accepted, signReply);
    setSignSubmitting(false);
    if (!error) {
      setPendingSign(null);
      setSignResponseOpen(null);
      setSignReply('');
    }
  };

  // Charger l'historique
  useEffect(() => {
    if (!otherProfile?.id || !currentUserId) return;
    let cancel = false;
    setLoading(true);
    (async () => {
      const { data, error } = await supabase
        .from('messages')
        .select('id, sender_id, receiver_id, content, read, created_at, video_id')
        .or(`and(sender_id.eq.${currentUserId},receiver_id.eq.${otherProfile.id}),and(sender_id.eq.${otherProfile.id},receiver_id.eq.${currentUserId})`)
        .order('created_at', { ascending: true });
      if (cancel) return;
      if (error) console.error('Erreur chargement messages:', error);
      setMessages(data || []);
      setLoading(false);
      // Marquer comme lu
      onMarkRead?.(otherProfile.id);
    })();
    return () => { cancel = true; };
  }, [otherProfile?.id, currentUserId]);

  // Realtime : nouveaux messages dans cette conversation
  useEffect(() => {
    if (!otherProfile?.id || !currentUserId) return;
    const channel = supabase
      .channel(`chat-${currentUserId}-${otherProfile.id}`)
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          const m = payload.new;
          const isThisChat =
            (m.sender_id === currentUserId && m.receiver_id === otherProfile.id) ||
            (m.sender_id === otherProfile.id && m.receiver_id === currentUserId);
          if (!isThisChat) return;
          setMessages(prev => prev.find(x => x.id === m.id) ? prev : [...prev, m]);
          if (m.receiver_id === currentUserId) onMarkRead?.(otherProfile.id);
        })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [otherProfile?.id, currentUserId]);

  // Scroll en bas à chaque nouveau message
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages.length]);

  if (!otherProfile) return null;

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setDraft('');
    const sent = await onSendMessage(otherProfile.id, text);
    setSending(false);
    if (sent) {
      setMessages(prev => prev.find(x => x.id === sent.id) ? prev : [...prev, sent]);
    } else {
      setDraft(text); // restore on failure
    }
  };

  const subtitle = otherProfile.is_recruiter
    ? (otherProfile.organization || 'Recruteur')
    : (() => {
        const sp = SPORTS.find(s => s.id === otherProfile.sport);
        return posteLisible(otherProfile) || sp?.label || 'Athlète';
      })();

  // Éléments EN ATTENTE avec cet interlocuteur → actions directes dans le chat.
  const pendingApp = viewerIsRecruiter
    ? applications.find(a => a.athlete_id === otherProfile.id && (a.status || 'sent') === 'sent') : null;
  const pendingProp = !viewerIsRecruiter
    ? proposals.find(p => p.recruiter_id === otherProfile.id && (p.status || 'sent') === 'sent') : null;
  const pendingAppts = !viewerIsRecruiter
    ? appointments.filter(a => a.recruiter_id === otherProfile.id && (a.status || 'proposed') === 'proposed') : [];
  const apptLabel = (a) => {
    const d = new Date(a.starts_at);
    return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long' }) + ' à '
      + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
      + (a.location ? ' · ' + a.location : '');
  };

  return (
    <div className="flex flex-col fade-in" style={{ height: '100dvh', backgroundColor: C.bg }}>
      <div className="px-4 pt-3 pb-3 flex items-center gap-3" style={{ borderBottom: `1px solid ${C.border}` }}>
        <button onClick={onBack}
          className="w-9 h-9 rounded-full flex items-center justify-center"
          style={{ backgroundColor: C.surface, color: C.text }}>
          <ArrowLeft size={17} strokeWidth={2.2} />
        </button>
        <button onClick={() => onSelectProfile?.(otherProfile)}
          className="flex items-center gap-3 flex-1 min-w-0 text-left">
          <Avatar profile={otherProfile} size={40} />
          <div className="flex-1 min-w-0">
            <div className="text-sm font-bold truncate flex items-center gap-1.5" style={{ color: C.text }}>
              {otherProfile.full_name || 'Utilisateur'}
              {otherProfile.is_recruiter && (
                <span className="px-1.5 py-0.5 rounded-full text-[11px] font-semibold"
                  style={{ backgroundColor: C.surface2, color: C.textDim }}>Recruteur</span>
              )}
            </div>
            <div className="text-[11px]" style={{ color: C.textDim }}>{subtitle}</div>
          </div>
        </button>
        {/* Recruteur ↔ athlète : proposer un essai (Phase 3) */}
        {viewerIsRecruiter && onProposeTrial
          && (otherProfile.role ? otherProfile.role === 'athlete' : !otherProfile.is_recruiter) && (
          <button onClick={() => onProposeTrial(otherProfile)} aria-label="Proposer un essai"
            className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: C.surface, color: C.text }}>
            <Calendar size={16} strokeWidth={2.2} />
          </button>
        )}
      </div>

      {/* Bandeaux d'action : décider d'une candidature / proposition / essai en attente */}
      {(pendingApp || pendingProp || pendingAppts.length > 0) && (
        <div className="px-4 pt-3 flex flex-col gap-2">
          {pendingApp && (
            <ActionBanner title="Candidature reçue" subtitle={pendingApp.message}
              acceptLabel="Accepter" refuseLabel="Refuser"
              onAccept={() => onDecideApplication?.(pendingApp.id, 'accepted')}
              onRefuse={() => onDecideApplication?.(pendingApp.id, 'refused')} />
          )}
          {pendingProp && (
            <ActionBanner title="Proposition reçue" subtitle={pendingProp.message}
              acceptLabel="Accepter" refuseLabel="Refuser"
              onAccept={() => onDecideProposal?.(pendingProp.id, 'accepted')}
              onRefuse={() => onDecideProposal?.(pendingProp.id, 'refused')} />
          )}
          {pendingAppts.map(appt => (
            <ActionBanner key={appt.id} title="Essai proposé" subtitle={apptLabel(appt)}
              acceptLabel="Confirmer" refuseLabel="Décliner"
              onAccept={() => onDecideAppointment?.(appt.id, 'accepted')}
              onRefuse={() => onDecideAppointment?.(appt.id, 'declined')} />
          ))}
        </div>
      )}

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-2">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 size={20} className="animate-spin" style={{ color: C.textDim }} />
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center mt-12">
            <MessageCircle size={32} style={{ color: C.textMute }} className="mx-auto mb-2" />
            <p className="text-xs" style={{ color: C.textDim }}>Démarrez la conversation.</p>
          </div>
        ) : messages.map((m) => {
          const me = m.sender_id === currentUserId;
          const time = new Date(m.created_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
          const selected = selectedMsgId === m.id;
          const deleting = deletingMsgId === m.id;
          return (
            <div key={m.id} className={`flex ${me ? 'justify-end' : 'justify-start'}`}>
              <div className="max-w-[80%] flex flex-col" style={{ alignItems: me ? 'flex-end' : 'flex-start' }}>
                <button onClick={() => setSelectedMsgId(prev => prev === m.id ? null : m.id)}
                  className="px-4 py-2.5 rounded-2xl text-[15px] leading-snug whitespace-pre-wrap break-words text-left"
                  style={{
                    backgroundColor: me ? C.text : C.surface,
                    color: me ? C.bg : C.text,
                    borderBottomRightRadius: me ? 6 : undefined,
                    borderBottomLeftRadius: !me ? 6 : undefined,
                    border: me ? 'none' : `1px solid ${C.border}`,
                    opacity: deleting ? 0.5 : 1,
                    cursor: 'pointer',
                  }}>
                  {m.content}
                </button>
                <span className="text-[11px] mt-0.5 px-1"
                  style={{ color: C.textMute }}>
                  {time}
                </span>

                {/* Menu actions sur message : Supprimer (les miens) / Signaler (reçus) */}
                {selected && (
                  <div className="mt-1.5 fade-in rounded-xl overflow-hidden flex"
                    style={{ backgroundColor: C.surface }}>
                    {me ? (
                      <button onClick={() => handleDeleteMessage(m.id)} disabled={deleting}
                        className="px-3 py-1.5 text-[11px] font-semibold flex items-center gap-1.5"
                        style={{ color: C.red }}>
                        {deleting ? <Loader2 size={11} className="animate-spin" /> : <Trash2 size={11} />}
                        {deleting ? 'Suppression…' : 'Supprimer'}
                      </button>
                    ) : (
                      <button onClick={() => { setSelectedMsgId(null); onReport?.('message', m.id, m.content); }}
                        className="px-3 py-1.5 text-[11px] font-semibold flex items-center gap-1.5"
                        style={{ color: C.red }}>
                        <Flag size={11} />
                        Signaler
                      </button>
                    )}
                    <button onClick={() => setSelectedMsgId(null)}
                      className="px-3 py-1.5 text-[11px] font-semibold"
                      style={{ color: C.textDim, borderLeft: `1px solid ${C.border}` }}>
                      Annuler
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Encart confirmation de signature */}
      {canRespond && (
        <div className="px-3 pt-3 fade-in">
          <div className="rounded-xl p-3"
            style={{ backgroundColor: 'rgba(255,219,122,0.1)', border: `1px solid ${C.borderGold}` }}>
            <div className="flex items-start gap-2">
              <Trophy size={15} strokeWidth={2.2} style={{ color: C.textDim }} />
              <div className="flex-1 min-w-0">
                <div className="text-xs font-extrabold mb-1" style={{ color: C.text }}>
                  Demande de confirmation de signature
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: C.textDim }}>
                  Ce recruteur déclare t'avoir signé. <strong style={{ color: C.text }}>Confirme</strong> ou{' '}
                  <strong style={{ color: C.text }}>refuse</strong> pour éviter les fausses déclarations.
                </p>
                {pendingSign?.recruiter_message && (
                  <div className="mt-2 px-2 py-1.5 rounded text-[11px] italic"
                    style={{ backgroundColor: C.surface, color: C.text }}>
                    « {pendingSign.recruiter_message} »
                  </div>
                )}
              </div>
            </div>

            {signResponseOpen ? (
              <div className="mt-3 fade-in">
                <textarea value={signReply} onChange={(e) => setSignReply(e.target.value)}
                  rows={2} maxLength={500}
                  placeholder={signResponseOpen === 'confirm'
                    ? 'Ajoute un message (facultatif)…'
                    : 'Précise la raison du refus (facultatif)…'}
                  className="w-full px-2.5 py-2 rounded-lg text-[12px] outline-none resize-none"
                  style={{ backgroundColor: C.surface, color: C.text }} />
                <div className="flex gap-2 mt-2">
                  <button onClick={() => { setSignResponseOpen(null); setSignReply(''); }}
                    className="flex-1 py-2 rounded-lg text-xs font-semibold"
                    style={{ color: C.textDim, border: `1px solid ${C.border}` }}>
                    Annuler
                  </button>
                  <button onClick={() => handleRespond(signResponseOpen === 'confirm')}
                    disabled={signSubmitting}
                    className="flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1"
                    style={{
                      backgroundColor: signResponseOpen === 'confirm' ? C.green : C.red,
                      color: C.text,
                    }}>
                    {signSubmitting ? <Loader2 size={12} className="animate-spin" />
                      : signResponseOpen === 'confirm' ? <><CheckCircle2 size={12} /> Confirmer</>
                      : <><X size={12} /> Refuser</>}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2 mt-3">
                <button onClick={() => setSignResponseOpen('refuse')}
                  className="flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1"
                  style={{ backgroundColor: 'transparent', color: C.red, border: `1px solid ${C.red}` }}>
                  <X size={12} /> Refuser
                </button>
                <button onClick={() => setSignResponseOpen('confirm')}
                  className="flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1"
                  style={{ backgroundColor: C.green, color: C.text }}>
                  <CheckCircle2 size={12} /> Confirmer
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="px-3 py-3 flex gap-2 items-center" style={{ borderTop: `1px solid ${C.border}` }}>
        <input type="text" value={draft} onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') send(); }}
          placeholder="Écrire un message…" disabled={sending}
          className="flex-1 px-3.5 py-2.5 rounded-xl text-sm outline-none"
          style={{ backgroundColor: C.surface, color: C.text }} />
        <MicButton size={44} title="Dictée vocale"
          onTranscript={(text) => setDraft(prev => prev ? `${prev} ${text}` : text)} />
        <button onClick={send} disabled={!draft.trim() || sending}
          className="w-11 h-11 rounded-full flex items-center justify-center"
          style={{
            backgroundColor: draft.trim() && !sending ? C.text : C.surface,
            color: draft.trim() && !sending ? C.bg : C.textMute,
          }}>
          {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} strokeWidth={2.4} />}
        </button>
      </div>
    </div>
  );
}


// ─── SHORTLIST SUPABASE (recruteur) ─────────────────────────────
const SHORTLIST_TABS = [
  { id: 'en_attente', label: 'Repérés' },
  { id: 'essai_en_cours', label: "À l'essai" },
  { id: 'essai_termine', label: 'Essai terminé' },
  { id: 'signe', label: 'Signés' },
];

// ─── SIGN REQUEST MODAL (recruteur déclare une signature) ────────
function SignRequestModal({ athlete, onClose, onConfirm }) {
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    setError(''); setSubmitting(true);
    const { error: err } = await onConfirm(athlete.id, message);
    setSubmitting(false);
    if (err) setError(err); else onClose();
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-end" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
      onClick={onClose}>
      <div className="w-full rounded-t-2xl flex flex-col"
        style={{ backgroundColor: C.bg, maxHeight: '80dvh', border: `1px solid ${C.border}` }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: C.border }}>
          <div className="flex items-center gap-2">
            <Trophy size={15} strokeWidth={2.2} style={{ color: C.textDim }} />
            <div className="text-base font-extrabold" style={{ color: C.text }}>Déclarer la signature</div>
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-full flex items-center justify-center"
            style={{ backgroundColor: C.surface }}>
            <X size={16} style={{ color: C.text }} />
          </button>
        </div>

        <div className="px-4 py-4 flex-1 overflow-y-auto">
          <div className="rounded-xl p-3 mb-4 flex items-start gap-2"
            style={{ backgroundColor: 'rgba(255,219,122,0.08)', border: `1px solid ${C.borderGold}` }}>
            <AlertTriangle size={14} style={{ color: C.textDim }} className="mt-0.5 flex-shrink-0" />
            <p className="text-[11px] leading-relaxed" style={{ color: C.textDim }}>
              <strong style={{ color: C.text }}>{athlete?.full_name || 'Ce joueur'}</strong> recevra une demande de
              confirmation. Le statut <strong style={{ color: C.textDim }}>« Signé »</strong> ne sera officiel
              qu'après sa validation.
            </p>
          </div>

          <label className="text-xs font-semibold mb-2 block" style={{ color: C.textDim }}>
            Message (conditions, club, durée…) — facultatif
          </label>
          <textarea value={message} onChange={(e) => setMessage(e.target.value)}
            rows={4} maxLength={1000}
            placeholder="Ex : Contrat 2 ans avec ton club, à compter de juillet 2026…"
            className="w-full px-3 py-2.5 rounded-xl text-sm outline-none resize-none"
            style={{ backgroundColor: C.surface, color: C.text }} />
          <div className="text-[11px] mt-1 text-right" style={{ color: C.textMute }}>
            {message.length}/1000
          </div>

          {error && (
            <div className="mt-3 px-3 py-2 rounded-lg text-xs"
              style={{ backgroundColor: 'rgba(255,90,95,0.12)', color: C.red, border: `1px solid ${C.red}` }}>
              {error}
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t" style={{ borderColor: C.border }}>
          <button onClick={handleSubmit} disabled={submitting}
            className="w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
            style={{
              backgroundColor: submitting ? 'rgba(34,197,94,0.4)' : C.green,
              color: C.text,
            }}>
            {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={14} />}
            {submitting ? 'Envoi…' : 'Envoyer la demande'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ShortlistView({ dbShortlist, onUpdateStatus, onRemove, onSelectProfile, onRequestSign, onOpenNotes }) {
  const [activeTab, setActiveTab] = useState('en_attente');
  const [profiles, setProfiles] = useState({});
  const [loading, setLoading] = useState(false);

  const athleteIds = useMemo(() => Array.from(dbShortlist.keys()), [dbShortlist]);

  // Charger les profils des athlètes shortlistés
  useEffect(() => {
    if (athleteIds.length === 0) { setProfiles({}); return; }
    let cancel = false;
    setLoading(true);
    (async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, sport, position, club, age, avatar_url, verified')
        .in('id', athleteIds);
      if (cancel) return;
      if (error) console.error('Erreur chargement profils shortlist:', error);
      const map = {};
      for (const p of data || []) map[p.id] = p;
      setProfiles(map);
      setLoading(false);
    })();
    return () => { cancel = true; };
  }, [athleteIds.join(',')]);

  // Compteurs par statut (l'onglet "signe" englobe signe + signe_pending)
  const counts = useMemo(() => {
    const c = { en_attente: 0, essai_en_cours: 0, essai_termine: 0, signe: 0 };
    for (const { status } of dbShortlist.values()) {
      if (status === 'signe_pending') c.signe++;
      else if (c[status] !== undefined) c[status]++;
    }
    return c;
  }, [dbShortlist]);

  // Athlètes filtrés par onglet actif
  // L'onglet "signe" affiche signe + signe_pending
  const filteredAthletes = useMemo(() => {
    return athleteIds
      .filter(id => {
        const s = dbShortlist.get(id)?.status;
        if (activeTab === 'signe') return s === 'signe' || s === 'signe_pending';
        return s === activeTab;
      })
      .map(id => profiles[id])
      .filter(Boolean);
  }, [activeTab, athleteIds, profiles, dbShortlist]);

  const entete = (
    <h1 className="px-5 text-[32px] font-extrabold leading-none mb-5" style={{ color: C.text }}>Ma sélection</h1>
  );
  if (athleteIds.length === 0) {
    return (
      <div className="pb-36" style={{ height: '100dvh', backgroundColor: C.bg, paddingTop: 'max(52px, calc(env(safe-area-inset-top, 0px) + 16px))' }}>
        {entete}
        <div className="flex flex-col items-center text-center pt-20 px-5">
          <Halo size={84} vivant className="mb-7" />
          <p className="etendu text-lg font-bold" style={{ color: C.text }}>Garde ceux qui te plaisent</p>
          <p className="text-sm mt-1.5 max-w-[30ch]" style={{ color: C.textDim }}>
            Touche le signet sur une vidéo ou un profil : tu les retrouveras ici, de l'essai à la signature.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-36 overflow-y-auto" style={{ height: '100dvh', backgroundColor: C.bg, paddingTop: 'max(52px, calc(env(safe-area-inset-top, 0px) + 16px))' }}>
      {entete}

      {/* Où en est chacun */}
      <div className="px-5 mb-3 flex gap-2 overflow-x-auto scrollbar-none">
        {SHORTLIST_TABS.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)} aria-pressed={activeTab === tab.id}
            className="h-11 px-4 rounded-full text-sm font-semibold whitespace-nowrap flex-shrink-0" style={styleChoix(activeTab === tab.id)}>
            {tab.label}{counts[tab.id] > 0 && <span className="ml-1.5" style={{ opacity: 0.6 }}>{counts[tab.id]}</span>}
          </button>
        ))}
      </div>

      {/* Liste des athlètes */}
      <div className="px-5">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 size={20} className="animate-spin" style={{ color: C.textDim }} />
          </div>
        ) : filteredAthletes.length === 0 ? (
          <p className="py-8 text-sm" style={{ color: C.textDim }}>Personne à cette étape.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {filteredAthletes.map(athlete => {
              const actualStatus = dbShortlist.get(athlete.id)?.status;
              return (
                <ShortlistDbRow key={athlete.id} athlete={athlete}
                  currentStatus={activeTab}
                  actualStatus={actualStatus}
                  onUpdateStatus={onUpdateStatus}
                  onRemove={onRemove}
                  onSelectProfile={onSelectProfile}
                  onRequestSign={onRequestSign}
                  onOpenNotes={onOpenNotes} />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}


// Modal de partage de note avec d'autres users
function NoteShareModal({ noteId, currentSharedWith, currentUserId, onClose, onUpdate }) {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(new Set(currentSharedWith || []));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancel = false;
    (async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, is_recruiter, organization, sport, avatar_url')
        .neq('id', currentUserId)
        .order('full_name');
      if (cancel) return;
      if (error) console.error('Erreur chargement users:', error);
      setUsers(data || []);
      setLoading(false);
    })();
    return () => { cancel = true; };
  }, [currentUserId]);

  const toggle = (id) => setSelected(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const handleSave = async () => {
    setSaving(true);
    const { error } = await onUpdate(noteId, Array.from(selected));
    setSaving(false);
    if (!error) onClose();
  };

  const filtered = users.filter(u =>
    !search || (u.full_name || '').toLowerCase().includes(search.toLowerCase())
      || (u.organization || '').toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="fixed inset-0 z-[100] flex items-end" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
      onClick={onClose}>
      <div className="w-full rounded-t-2xl flex flex-col"
        style={{ backgroundColor: C.bg, height: '85dvh', border: `1px solid ${C.border}` }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: C.border }}>
          <div className="flex items-center gap-2">
            <Share2 size={16} style={{ color: C.textDim }} />
            <div className="text-base font-extrabold" style={{ color: C.text }}>Partager cette note</div>
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-full flex items-center justify-center"
            style={{ backgroundColor: C.surface }}>
            <X size={16} style={{ color: C.text }} />
          </button>
        </div>

        <div className="px-4 py-3 border-b" style={{ borderColor: C.border }}>
          <div className="rounded-lg p-2.5 flex items-start gap-2 mb-3"
            style={{ backgroundColor: C.goldSoft, border: `1px solid ${C.borderGold}` }}>
            <AlertTriangle size={12} style={{ color: C.textDim }} className="mt-0.5 flex-shrink-0" />
            <p className="text-[11px] leading-relaxed" style={{ color: C.textDim }}>
              Les utilisateurs sélectionnés pourront <strong style={{ color: C.text }}>lire ET modifier</strong> cette note.
              Idéal pour collaborer entre recruteurs sur un même joueur.
            </p>
          </div>
          <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un utilisateur…"
            className="w-full px-3 py-2 rounded-lg text-sm outline-none"
            style={{ backgroundColor: C.surface, color: C.text }} />
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 size={20} className="animate-spin" style={{ color: C.textDim }} />
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-center text-sm py-8" style={{ color: C.textDim }}>Aucun utilisateur trouvé</p>
          ) : (
            <div className="flex flex-col gap-1.5">
              {filtered.map(u => {
                const isSel = selected.has(u.id);
                return (
                  <button key={u.id} onClick={() => toggle(u.id)}
                    className="flex items-center gap-3 p-2.5 rounded-xl text-left"
                    style={{
                      backgroundColor: isSel ? C.surface2 : C.surface,
                      border: `1px solid ${isSel ? C.text : C.border}`,
                    }}>
                    <Avatar profile={u} size={40} ringWidth={1.5} />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold truncate" style={{ color: C.text }}>
                        {u.full_name || 'Utilisateur'}
                      </div>
                      <div className="text-[11px] truncate" style={{ color: C.textDim }}>
                        {u.is_recruiter ? `${u.organization || 'Recruteur'}` : 'Athlète'}
                      </div>
                    </div>
                    <div className="w-5 h-5 rounded flex items-center justify-center flex-shrink-0"
                      style={{
                        backgroundColor: isSel ? C.text : 'transparent',
                        border: `1.5px solid ${isSel ? C.gold : C.textMute}`,
                      }}>
                      {isSel && <CheckCircle2 size={12} fill={C.bg} stroke={C.bg} strokeWidth={3} />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t" style={{ borderColor: C.border }}>
          <button onClick={handleSave} disabled={saving}
            className="w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
            style={{ backgroundColor: saving ? 'rgba(255,255,255,0.35)' : C.gold, color: C.bg }}>
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Share2 size={14} />}
            {saving ? 'Sauvegarde…' : `Partager avec ${selected.size} utilisateur${selected.size > 1 ? 's' : ''}`}
          </button>
        </div>
      </div>
    </div>
  );
}

// Overlay plein écran pour éditer la note d'un athlète
function AthleteNotesEditor({ athlete, currentUserId, onClose, onLoad, onSave, onUpdateShare }) {
  const [note, setNote] = useState(null); // { id, body } existant ou null
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modifie, setModifie] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => {
    if (!athlete?.id || !currentUserId) return;
    let cancel = false;
    (async () => {
      const n = await onLoad(athlete.id);
      if (cancel) return;
      setNote(n);
      // D'anciennes notes ont été mises en forme (HTML) : on en garde le texte.
      const brut = n?.body || '';
      setBody(/<[a-z][^>]*>/i.test(brut)
        ? new DOMParser().parseFromString(brut.replace(/<\/(p|h[1-6]|li|div|tr)>|<br\s*\/?>/gi, '$&\n'), 'text/html').body.textContent.trim()
        : brut);
      setLoading(false);
    })();
    return () => { cancel = true; };
  }, [athlete?.id, currentUserId]);

  const handleSave = async () => {
    setSaving(true);
    const res = await onSave(athlete.id, body, note?.id);
    setSaving(false);
    if (res?.data) { setNote(res.data); setModifie(false); }
  };

  return (
    <div className="fixed inset-0 z-[95] flex flex-col px-5" style={{ backgroundColor: C.bg, paddingTop: 'max(20px, calc(env(safe-area-inset-top, 0px) + 12px))' }}>
      <div className="flex items-center justify-between gap-2">
        <button onClick={onClose} aria-label="Retour" className="w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0" style={{ backgroundColor: C.surface }}>
          <ArrowLeft size={18} style={{ color: C.text }} />
        </button>
        {note?.id && note.recruiter_id === currentUserId && (
          <button onClick={() => setShareOpen(true)} className="h-11 px-4 rounded-full text-sm font-semibold" style={{ backgroundColor: C.surface, color: C.text }}>
            {note.shared_with?.length > 0 ? `Partagée avec ${note.shared_with.length}` : 'Partager'}
          </button>
        )}
      </div>
      <h1 className="text-[28px] font-extrabold leading-none mt-6" style={{ color: C.text }}>{athlete?.full_name || 'Athlète'}</h1>
      <p className="text-sm mt-2 mb-4" style={{ color: C.textDim }}>
        {note?.shared_with?.length > 0 ? 'Visible par toi et les personnes choisies.' : 'Tes notes. Toi seul peux les lire.'}
      </p>

      {shareOpen && note?.id && (
        <NoteShareModal
          noteId={note.id}
          currentSharedWith={note.shared_with || []}
          currentUserId={currentUserId}
          onClose={() => setShareOpen(false)}
          onUpdate={async (noteId, sharedWith) => {
            const res = await onUpdateShare(noteId, sharedWith);
            if (!res.error) setNote(prev => prev ? { ...prev, shared_with: sharedWith } : prev);
            return res;
          }}
        />
      )}

      {loading ? (
        <div className="flex-1 flex items-center justify-center"><Loader2 size={20} className="animate-spin" style={{ color: C.textDim }} /></div>
      ) : (
        <textarea value={body} onChange={(e) => { setBody(e.target.value); setModifie(true); }} aria-label="Mes notes"
          placeholder="Ses points forts, ce qu'il doit travailler, ce que tu as vu sur le terrain"
          className="flex-1 w-full p-4 rounded-2xl text-base leading-relaxed outline-none resize-none" style={{ backgroundColor: C.surface, color: C.text }} />
      )}
      <div className="py-4">
        <button onClick={handleSave} disabled={saving || !modifie} className="w-full h-14 rounded-full text-base font-bold flex items-center justify-center gap-2"
          style={{ backgroundColor: modifie ? C.text : C.surface, color: modifie ? C.bg : C.textDim }}>
          {saving && <Loader2 size={18} className="animate-spin" />}{saving ? 'Enregistrement…' : modifie ? 'Enregistrer' : note ? 'Enregistré' : 'Écris ta première note'}
        </button>
      </div>
    </div>
  );
}

function ShortlistDbRow({ athlete, currentStatus, actualStatus, onUpdateStatus, onRemove,
                          onSelectProfile, onRequestSign, onOpenNotes }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const sport = SPORTS.find(s => s.id === athlete.sport);
  const isPendingSign = actualStatus === 'signe_pending';
  // Empêche de revenir à un onglet identique. Le statut "signé" est spécial : on propose
  // "Demander la signature" plutôt que UPDATE direct.
  const otherStatuses = SHORTLIST_TABS.filter(t => t.id !== currentStatus);

  return (
    <div className="rounded-xl overflow-hidden relative"
      style={{ backgroundColor: C.surface }}>
      <div className="flex items-center gap-3 p-3">
        <button onClick={() => onSelectProfile?.(athlete)} className="flex-shrink-0">
          <Avatar profile={athlete} size={48} />
        </button>

        <button onClick={() => onSelectProfile?.(athlete)} className="flex-1 min-w-0 text-left">
          <div className="flex items-center gap-1 flex-wrap">
            <div className="font-semibold text-sm truncate" style={{ color: C.text }}>
              {athlete.full_name || 'Athlète'}
            </div>
            {athlete.verified && <BadgeCheck size={12} fill={C.gold} stroke={C.bg} strokeWidth={2.5} />}
            {isPendingSign && (
              <span className="px-1.5 py-0.5 rounded text-[11px] font-bold font-mono inline-flex items-center gap-1"
                style={{ backgroundColor: C.surface2, color: C.textDim }}>
                <Hourglass size={8} strokeWidth={2.6} /> EN ATTENTE
              </span>
            )}
          </div>
          <div className="text-xs truncate" style={{ color: C.textDim }}>
            {athlete.position || sport?.label || 'Sport'}
            {athlete.club && ` · ${athlete.club}`}
          </div>
        </button>

        {onOpenNotes && (
          <button onClick={() => onOpenNotes(athlete)} aria-label="Notes"
            className="w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ backgroundColor: C.surface2, color: C.text }}>
            <NotebookPen size={14} strokeWidth={2.2} />
          </button>
        )}

        <button onClick={() => setMenuOpen(o => !o)}
          className="w-11 h-11 rounded-full flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: C.surface2, color: C.text }}>
          <ChevronDown size={16} strokeWidth={2.4}
            style={{ transform: menuOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
        </button>
      </div>

      {menuOpen && (
        <div className="px-3 pb-3 fade-in">
          <div className="rounded-lg p-2 flex flex-col gap-1"
            style={{ backgroundColor: C.bg, border: `1px solid ${C.border}` }}>
            <div className="text-[11px] font-semibold mb-1 px-1"
              style={{ color: C.textDim }}>
              Changer le statut
            </div>
            {otherStatuses.map(t => {
              // Statut "signe" : on passe par le workflow de confirmation
              const isSign = t.id === 'signe';
              const disabled = isSign && isPendingSign;
              return (
                <button key={t.id} disabled={disabled}
                  onClick={() => {
                    setMenuOpen(false);
                    if (isSign) onRequestSign?.(athlete);
                    else onUpdateStatus(athlete.id, t.id);
                  }}
                  className="flex items-center gap-2 px-2 py-2 rounded text-left text-sm"
                  style={{ color: C.text, backgroundColor: 'transparent', opacity: disabled ? 0.5 : 1 }}>
                  <span style={{ color: C.text }} className="font-semibold">{t.label}</span>
                  {isSign && (
                    <span className="ml-auto text-[11px] font-mono" style={{ color: C.textMute }}>
                      {disabled ? 'demande déjà envoyée' : 'demande la confirmation'}
                    </span>
                  )}
                </button>
              );
            })}
            <div className="h-px my-1" style={{ backgroundColor: C.border }} />
            {confirmRemove ? (
              <div className="flex gap-1.5 px-1 py-1">
                <button onClick={() => { onRemove(athlete.id); setMenuOpen(false); }}
                  className="flex-1 py-2 rounded text-xs font-bold"
                  style={{ backgroundColor: C.red, color: C.text }}>
                  Confirmer suppression
                </button>
                <button onClick={() => setConfirmRemove(false)}
                  className="px-3 py-2 rounded text-xs"
                  style={{ color: C.textDim, border: `1px solid ${C.border}` }}>
                  Annuler
                </button>
              </div>
            ) : (
              <button onClick={() => setConfirmRemove(true)}
                className="flex items-center gap-2 px-2 py-2 rounded text-left text-sm"
                style={{ color: C.red }}>
                <Trash2 size={14} />
                <span className="font-semibold">Retirer de ma sélection</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ═══ SIGNED POSTS — Modal upload + Galerie ══════════════════════════
function SignedPostModal({ currentUserId, onClose, onCreate, onLoadSignedAthletes }) {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [caption, setCaption] = useState('');
  const [taggedAthleteId, setTaggedAthleteId] = useState('');
  const [athletes, setAthletes] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    let cancel = false;
    (async () => {
      const list = await onLoadSignedAthletes(currentUserId);
      if (!cancel) setAthletes(list);
    })();
    return () => { cancel = true; };
  }, [currentUserId]);

  const handlePick = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
  };

  const handleSubmit = async () => {
    if (!file) { setError('Choisis une photo'); return; }
    setError(''); setSubmitting(true);
    const { error: err } = await onCreate(file, caption, taggedAthleteId || null);
    setSubmitting(false);
    if (err) setError(err); else onClose();
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-end" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
      onClick={onClose}>
      <div className="w-full rounded-t-2xl flex flex-col"
        style={{ backgroundColor: C.bg, maxHeight: '90dvh', border: `1px solid ${C.border}` }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: C.border }}>
          <div className="flex items-center gap-2">
            <Trophy size={15} strokeWidth={2.2} style={{ color: C.textDim }} />
            <div className="text-base font-extrabold" style={{ color: C.text }}>Publier une photo</div>
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-full flex items-center justify-center"
            style={{ backgroundColor: C.surface }}>
            <X size={16} style={{ color: C.text }} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {/* Preview / Upload */}
          <button type="button" onClick={() => fileInputRef.current?.click()}
            className="w-full rounded-xl overflow-hidden relative"
            style={{ aspectRatio: '4/3', backgroundColor: C.surface, border: `1px dashed ${C.border}` }}>
            {previewUrl ? (
              <>
                <img loading="lazy" decoding="async" src={previewUrl} alt="Aperçu" className="w-full h-full object-cover" />
                <div className="absolute top-2 right-2 px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1"
                  style={{ backgroundColor: 'rgba(7,8,12,0.85)', color: C.textDim, backdropFilter: 'blur(10px)' }}>
                  <Camera size={11} /> Changer
                </div>
              </>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center gap-2">
                <Camera size={28} style={{ color: C.textDim }} />
                <span className="text-sm font-semibold" style={{ color: C.text }}>Ajouter une photo</span>
                <span className="text-[11px]" style={{ color: C.textDim }}>JPG, PNG, WebP — max 10 Mo</span>
              </div>
            )}
            <input ref={fileInputRef} type="file" accept="image/*" hidden onChange={handlePick} />
          </button>

          {/* Tag athlète signé */}
          <div>
            <label className="text-xs font-semibold mb-2 block" style={{ color: C.textDim }}>
              <Tag size={11} strokeWidth={2.4} className="inline align-[-1px] mr-1" />Tag un joueur signé (facultatif)
            </label>
            {athletes.length === 0 ? (
              <p className="text-[11px]" style={{ color: C.textMute }}>
                Aucun joueur signé pour le moment. Tu pourras tagger après une signature confirmée.
              </p>
            ) : (
              <select value={taggedAthleteId} onChange={(e) => setTaggedAthleteId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                style={{ backgroundColor: C.surface, color: C.text }}>
                <option value="">— Aucun tag —</option>
                {athletes.map(a => (
                  <option key={a.id} value={a.id}>
                    {a.full_name || 'Athlète'}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Caption */}
          <div>
            <label className="text-xs font-semibold mb-2 block" style={{ color: C.textDim }}>
              Légende (facultatif)
            </label>
            <textarea value={caption} onChange={(e) => setCaption(e.target.value)}
              rows={3} maxLength={500}
              placeholder="Ex : Signature officielle avec [Nom], saison 2026/27 !"
              className="w-full px-3 py-2.5 rounded-xl text-sm outline-none resize-none"
              style={{ backgroundColor: C.surface, color: C.text }} />
            <div className="text-[11px] mt-1 text-right" style={{ color: C.textMute }}>{caption.length}/500</div>
          </div>

          {error && (
            <div className="px-3 py-2 rounded-lg text-xs"
              style={{ backgroundColor: 'rgba(255,90,95,0.12)', color: C.red, border: `1px solid ${C.red}` }}>
              {error}
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t" style={{ borderColor: C.border }}>
          <button onClick={handleSubmit} disabled={submitting || !file}
            className="w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
            style={{
              backgroundColor: submitting || !file ? 'rgba(255,255,255,0.35)' : C.gold,
              color: C.bg,
            }}>
            {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={14} />}
            {submitting ? 'Publication…' : 'Publier'}
          </button>
        </div>
      </div>
    </div>
  );
}

// Galerie des publications signed_posts d'un recruteur
function SignedPostsGallery({ recruiterId, currentUserId, onLoad, onDelete, onAdd, onSelectAthlete }) {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reloadKey, setReloadKey] = useState(0);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [previewPost, setPreviewPost] = useState(null); // photo affichée en fullscreen
  const isOwn = recruiterId === currentUserId;

  useEffect(() => {
    if (!recruiterId) return;
    let cancel = false;
    setLoading(true);
    (async () => {
      const list = await onLoad(recruiterId);
      if (!cancel) { setPosts(list); setLoading(false); }
    })();
    return () => { cancel = true; };
  }, [recruiterId, reloadKey]);

  const handleDelete = async (postId) => {
    const { error } = await onDelete(postId);
    if (!error) {
      setPosts(prev => prev.filter(p => p.id !== postId));
      setConfirmDeleteId(null);
    }
  };

  if (!recruiterId || (!isOwn && (loading || posts.length === 0))) return null;

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold" style={{ color: C.text }}>
          Signatures
          {posts.length > 0 && <span className="font-normal ml-1.5" style={{ color: C.textDim }}>{posts.length}</span>}
        </h3>
        {isOwn && onAdd && (
          <button onClick={() => onAdd(() => setReloadKey(k => k + 1))}
            className="px-3 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1"
            style={{ backgroundColor: 'transparent', color: C.text, border: `1px solid ${C.border}` }}>
            <Plus size={11} strokeWidth={2.6} /> Publier
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 size={18} className="animate-spin" style={{ color: C.textDim }} />
        </div>
      ) : posts.length === 0 ? (
        <p className="text-sm" style={{ color: C.textDim }}>Annonce ici les athlètes que tu signes.</p>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {posts.map(p => (
            <div key={p.id} className="rounded-xl overflow-hidden relative fade-in"
              style={{ backgroundColor: C.surface }}>
              <button onClick={() => setPreviewPost(p)}
                aria-label="Afficher la photo en grand"
                className="relative block w-full"
                style={{ aspectRatio: '1', backgroundColor: '#000' }}>
                <img loading="lazy" decoding="async" src={p.image_url} alt={p.caption || ''} className="w-full h-full object-cover"
                  onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                {isOwn && (
                  <span role="button" tabIndex={0}
                    onClick={(e) => { e.stopPropagation(); setConfirmDeleteId(p.id); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.stopPropagation(); setConfirmDeleteId(p.id); } }}
                    aria-label="Supprimer"
                    className="absolute top-2 right-2 w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
                    style={{ backgroundColor: 'rgba(7,8,12,0.7)', backdropFilter: 'blur(10px)' }}>
                    <Trash2 size={12} style={{ color: C.red }} />
                  </span>
                )}
              </button>
              <div className="p-2">
                {p.athlete && (
                  <button onClick={() => onSelectAthlete?.(p.athlete)}
                    className="flex items-center gap-1.5 text-[11px] font-semibold mb-1 text-left"
                    style={{ color: C.textDim }}>
                    <Tag size={10} strokeWidth={2.4} className="inline align-[-1px] mr-1" />{p.athlete.full_name || 'Athlète'}
                  </button>
                )}
                {p.caption && (
                  <p className="text-[11px] line-clamp-2" style={{ color: C.text }}>{p.caption}</p>
                )}
                <div className="text-[11px] mt-1 flex items-center gap-1" style={{ color: C.textDim }}>
                  <Calendar size={10} strokeWidth={2.4} />
                  <span>Signé le {new Date(p.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}</span>
                </div>
              </div>

              {confirmDeleteId === p.id && (
                <div className="absolute inset-0 z-10 flex items-center justify-center p-3"
                  style={{ backgroundColor: 'rgba(7,8,12,0.92)', backdropFilter: 'blur(4px)' }}>
                  <div className="text-center">
                    <p className="text-xs font-semibold mb-2" style={{ color: C.text }}>Supprimer cette publication ?</p>
                    <div className="flex gap-2 justify-center">
                      <button onClick={() => setConfirmDeleteId(null)}
                        className="px-3 py-1.5 rounded-lg text-[11px] font-bold"
                        style={{ color: C.textDim, border: `1px solid ${C.border}` }}>
                        Annuler
                      </button>
                      <button onClick={() => handleDelete(p.id)}
                        className="px-3 py-1.5 rounded-lg text-[11px] font-bold"
                        style={{ backgroundColor: C.red, color: C.text }}>
                        Supprimer
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Fullscreen preview de la photo cliquée */}
      {previewPost && (
        <div className="fixed inset-0 z-[95] flex flex-col fade-in"
          style={{ backgroundColor: 'rgba(0,0,0,0.95)' }}
          onClick={() => setPreviewPost(null)}>
          <div className="flex items-center justify-between px-4 py-3">
            <div className="text-sm font-semibold truncate" style={{ color: C.text }}>
              {previewPost.athlete?.full_name ? <><Tag size={12} strokeWidth={2.4} className="inline align-[-1px] mr-1" />{previewPost.athlete.full_name}</> : 'Signature'}
            </div>
            <button onClick={() => setPreviewPost(null)} aria-label="Fermer"
              className="w-10 h-10 rounded-full flex items-center justify-center"
              style={{ backgroundColor: 'rgba(255,255,255,0.1)' }}>
              <X size={18} style={{ color: C.text }} />
            </button>
          </div>
          <div className="flex-1 flex items-center justify-center p-4 overflow-hidden"
            onClick={(e) => e.stopPropagation()}>
            <img loading="lazy" decoding="async" src={previewPost.image_url} alt={previewPost.caption || ''}
              className="max-w-full max-h-full object-contain rounded-lg"
              style={{ boxShadow: '0 12px 48px rgba(0,0,0,0.5)' }} />
          </div>
          {previewPost.caption && (
            <div className="px-6 py-4 text-center text-sm" style={{ color: C.text }}
              onClick={(e) => e.stopPropagation()}>
              {previewPost.caption}
            </div>
          )}
          <div className="px-6 pb-6 text-center text-[11px]" style={{ color: C.textDim }}>
            <Calendar size={11} strokeWidth={2.4} className="inline align-[-1px] mr-1" />Signé le {new Date(previewPost.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Labels niveau ────────────────────────────────────────────────
// Couleurs travaillées pour un rendu chaleureux (palette pastel + accents),
// pas le look "console / code" que donnait l'ancienne version mono.
const LEVEL_LABELS = {
  amateur:         { label: 'Amateur' },
  young_pro:       { label: 'Jeune pro' },
  senior_amateur:  { label: 'Amateur senior' },
  senior_semi_pro: { label: 'Semi-pro' },
  senior_pro:      { label: 'Pro' },
  no_club:         { label: 'Sans club' },
};



// ─── Labels type vidéo ────────────────────────────────────────────
const VIDEO_TYPE_LABELS = {
  match:    { label: 'Match' },
  training: { label: 'Entraînement' },
};


// Banner : rappel saisonnier en août/septembre pour mettre à jour le championnat
function shouldShowSeasonReminder(userProfile) {
  if (!userProfile) return false;
  if (userProfile.is_recruiter) return false; // athlètes uniquement
  const now = new Date();
  const month = now.getMonth(); // 0=Janvier, 7=Août, 8=Septembre
  if (month !== 7 && month !== 8) return false;
  // Pas déjà dismissé cette année ?
  if (userProfile.season_reminder_dismissed_at) {
    const lastDismiss = new Date(userProfile.season_reminder_dismissed_at);
    if (lastDismiss.getFullYear() === now.getFullYear()) return false;
  }
  return true;
}

function SeasonReminderBanner({ onEdit, onDismiss }) {
  return (
    <div className="fixed top-0 left-0 right-0 z-[76] px-3 pt-3 fade-in pointer-events-none">
      <div className="rounded-xl p-3 flex items-start gap-2.5 pointer-events-auto"
        style={{
          backgroundColor: C.surface,
          backdropFilter: 'blur(10px)',
          border: `1px solid ${C.borderGold}`,
          boxShadow: '0 4px 20px rgba(0,0,0,0.4)',
        }}>
        <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: C.goldSoft }}>
          <Trophy size={15} strokeWidth={2.2} style={{ color: C.textDim }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-xs font-extrabold mb-0.5" style={{ color: C.text }}>
            Nouvelle saison !
          </div>
          <p className="text-[11px] leading-relaxed mb-2" style={{ color: C.textDim }}>
            Pense à <strong style={{ color: C.text }}>mettre à jour ton championnat</strong> dans
            ta bio + dans les titres et descriptions de tes vidéos pour que les recruteurs te trouvent.
          </p>
          <div className="flex gap-2">
            <button onClick={onDismiss}
              className="px-3 py-1.5 rounded-lg text-[11px] font-semibold"
              style={{ color: C.textDim, border: `1px solid ${C.border}` }}>
              Plus tard
            </button>
            <button onClick={onEdit}
              className="flex-1 px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1"
              style={{ backgroundColor: C.text, color: C.bg }}>
              <Edit3 size={11} strokeWidth={2.6} />
              Modifier mon profil
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}


// ═══ PERMISSIONS ONBOARDING MODAL ═══════════════════════════════════
// ═══ SETTINGS VIEW (modale plein écran) ═════════════════════════════
// ─── Section CERTIFICATION (recruteurs) ──────────────────────────
function CertificationSection({ userProfile }) {
  const [request, setRequest] = useState(null); // { id, status, created_at } ou null
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [motivation, setMotivation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null); // { type, text }

  useEffect(() => {
    if (!userProfile?.id) return;
    let cancel = false;
    (async () => {
      const { data, error } = await supabase
        .from('certification_requests')
        .select('id, status, created_at, decided_at')
        .eq('recruiter_id', userProfile.id)
        .order('created_at', { ascending: false })
        .limit(1).maybeSingle();
      if (cancel) return;
      if (error) console.error('Erreur cert:', error);
      setRequest(data);
      setLoading(false);
    })();
    return () => { cancel = true; };
  }, [userProfile?.id]);

  const submit = async () => {
    setFeedback(null); setSubmitting(true);
    const { data, error } = await supabase.from('certification_requests')
      .insert({ recruiter_id: userProfile.id, motivation: motivation.trim() || null })
      .select().single();
    setSubmitting(false);
    if (error) {
      if (error.code === '23505') {
        setFeedback({ type: 'err', text: 'Tu as déjà une demande en cours.' });
      } else {
        setFeedback({ type: 'err', text: error.message });
      }
      return;
    }
    setRequest(data);
    setFeedback({ type: 'ok', text: 'Demande envoyée. Notre équipe va te recontacter sous 7 jours.' });
    setOpen(false);
    setMotivation('');
  };

  if (loading) return null;

  const isVerified = !!userProfile.verified;
  const hasPending = request && request.status === 'pending';

  return (
    <div className="rounded-xl overflow-hidden" style={{ backgroundColor: C.surface, border: `1px solid ${C.borderGold}` }}>
      <div className="px-4 pt-3 pb-2 text-xs font-semibold" style={{ color: C.textDim }}>
        Compte vérifié
      </div>

      {isVerified ? (
        <div className="px-4 pb-4 flex items-center gap-2.5">
          <BadgeCheck size={20} fill={C.gold} stroke={C.bg} strokeWidth={2.5} />
          <div className="text-sm" style={{ color: C.text }}>
            Ton compte est <strong style={{ color: C.textDim }}>certifié</strong>. Un badge officiel apparaît sur ton profil.
          </div>
        </div>
      ) : hasPending ? (
        <div className="px-4 pb-4">
          <div className="flex items-center gap-2 mb-1">
            <Loader2 size={14} style={{ color: C.textDim }} />
            <span className="text-sm font-semibold" style={{ color: C.text }}>Demande en cours d'examen</span>
          </div>
          <p className="text-[11px]" style={{ color: C.textDim }}>
            Envoyée le {new Date(request.created_at).toLocaleDateString('fr-FR')}. Notre équipe te recontactera sous 7 jours.
          </p>
        </div>
      ) : open ? (
        <div className="px-4 pb-4 space-y-3">
          <div className="rounded-lg p-2.5 flex items-start gap-2"
            style={{ backgroundColor: C.goldSoft, border: `1px solid ${C.borderGold}` }}>
            <AlertTriangle size={12} style={{ color: C.textDim }} className="mt-0.5 flex-shrink-0" />
            <p className="text-[11px] leading-relaxed" style={{ color: C.textDim }}>
              La certification confirme ton identité de recruteur officiel et rassure les athlètes. Notre équipe vérifie ton profil, ton organisation et tes références.
            </p>
          </div>
          <textarea value={motivation} onChange={(e) => setMotivation(e.target.value)}
            rows={4} maxLength={1000}
            placeholder="Présente ton organisation, ton poste, et pourquoi tu demandes la certification (facultatif mais recommandé)…"
            className="w-full px-3 py-2.5 rounded-lg text-sm outline-none resize-none"
            style={{ backgroundColor: C.bg, color: C.text, border: `1px solid ${C.border}` }} />
          {feedback && (
            <div className="text-xs px-3 py-2 rounded-lg"
              style={{
                backgroundColor: feedback.type === 'ok' ? 'rgba(34,197,94,0.12)' : 'rgba(255,90,95,0.12)',
                color: feedback.type === 'ok' ? C.green : C.red,
              }}>
              {feedback.text}
            </div>
          )}
          <div className="flex gap-2">
            <button onClick={() => { setOpen(false); setMotivation(''); setFeedback(null); }}
              className="flex-1 py-2 rounded-lg text-xs font-semibold"
              style={{ color: C.textDim, border: `1px solid ${C.border}` }}>
              Annuler
            </button>
            <button onClick={submit} disabled={submitting}
              className="flex-1 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5"
              style={{ backgroundColor: submitting ? 'rgba(255,255,255,0.35)' : C.gold, color: C.bg }}>
              {submitting && <Loader2 size={12} className="animate-spin" />}
              Envoyer la demande
            </button>
          </div>
        </div>
      ) : (
        <div className="px-4 pb-4">
          <p className="text-[11px] mb-3" style={{ color: C.textDim }}>
            {request && request.status === 'rejected'
              ? 'Ta dernière demande a été refusée. Tu peux en refaire une.'
              : 'Demande un badge officiel pour rassurer les athlètes sur ton identité.'}
          </p>
          <button onClick={() => setOpen(true)}
            className="w-full py-2.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5"
            style={{ backgroundColor: C.text, color: C.bg }}>
            <BadgeCheck size={13} />
            Demander la certification
          </button>
          {feedback && (
            <div className="mt-2 text-xs px-3 py-2 rounded-lg"
              style={{
                backgroundColor: feedback.type === 'ok' ? 'rgba(34,197,94,0.12)' : 'rgba(255,90,95,0.12)',
                color: feedback.type === 'ok' ? C.green : C.red,
              }}>
              {feedback.text}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── ÉCRAN DE MODÉRATION (admin) : vidéos forcées « à vérifier » ───
function ModerationView({ onClose, onSelectProfile, onPlayVideo }) {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.from('videos')
      .select('*, profiles!videos_user_id_fkey(id, full_name, avatar_url, sport)')
      .eq('needs_review', true)
      .order('created_at', { ascending: false });
    if (error) console.error('Modération:', error);
    setVideos(data || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const approve = async (id) => {
    setBusyId(id);
    const { error } = await supabase.from('videos').update({ needs_review: false }).eq('id', id);
    setBusyId(null);
    if (!error) setVideos(prev => prev.filter(v => v.id !== id));
  };
  const remove = async (id) => {
    setBusyId(id);
    const { error } = await supabase.from('videos').delete().eq('id', id);
    setBusyId(null);
    if (!error) setVideos(prev => prev.filter(v => v.id !== id));
  };

  return (
    <div className="fixed inset-0 z-[70] flex flex-col" style={{ backgroundColor: C.bg }}>
      <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: C.border }}>
        <button onClick={onClose} className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: C.surface }}>
          <X size={20} style={{ color: C.text }} />
        </button>
        <div className="text-sm font-bold" style={{ color: C.text }}>Modération</div>
        <button onClick={load} aria-label="Rafraîchir" className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: C.surface }}>
          <RotateCcw size={16} style={{ color: C.text }} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        {loading ? (
          <div className="flex justify-center py-12"><Loader2 size={20} className="animate-spin" style={{ color: C.textDim }} /></div>
        ) : videos.length === 0 ? (
          <div className="text-center py-16">
                        <p className="text-sm" style={{ color: C.textDim }}>Aucune vidéo à vérifier. Tout est propre !</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-[11px]" style={{ color: C.textMute }}>
              Ces vidéos ont été publiées via « publier quand même » (l'IA les avait refusées). Vérifie et valide ou supprime.
            </p>
            {videos.map(v => {
              const thumb = getVideoThumb(v);
              return (
                <div key={v.id} className="rounded-xl overflow-hidden" style={{ backgroundColor: C.surface }}>
                  <button onClick={() => onPlayVideo?.(v)} className="relative w-full" style={{ aspectRatio: '16/9', backgroundColor: '#000' }}>
                    {thumb ? <img loading="lazy" decoding="async" src={thumb} alt={v.title} className="w-full h-full object-cover" />
                      : <div className="w-full h-full flex items-center justify-center"><Play size={24} style={{ color: C.textDim }} /></div>}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-12 h-12 rounded-full flex items-center justify-center" style={{ backgroundColor: 'rgba(255,219,122,0.9)' }}>
                        <Play size={20} fill={C.bg} stroke={C.bg} />
                      </div>
                    </div>
                  </button>
                  <div className="p-3">
                    <div className="text-sm font-bold" style={{ color: C.text }}>{v.title}</div>
                    <button onClick={() => v.profiles && onSelectProfile?.(v.profiles)} className="text-[11px] mt-0.5" style={{ color: C.textDim }}>
                      par {v.profiles?.full_name || 'Utilisateur'} · {SPORTS.find(s => s.id === v.sport)?.label || v.sport || '—'}
                    </button>
                    {v.description && <p className="text-[11px] mt-1 line-clamp-2" style={{ color: C.textMute }}>{v.description}</p>}
                    <div className="grid grid-cols-2 gap-2 mt-2">
                      <button onClick={() => approve(v.id)} disabled={busyId === v.id}
                        className="py-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5"
                        style={{ backgroundColor: C.green, color: '#fff', opacity: busyId === v.id ? 0.6 : 1 }}>
                        {busyId === v.id ? <Loader2 size={12} className="animate-spin" /> : null} C'est du sport
                      </button>
                      <button onClick={() => remove(v.id)} disabled={busyId === v.id}
                        className="py-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5"
                        style={{ backgroundColor: C.red, color: '#fff', opacity: busyId === v.id ? 0.6 : 1 }}>
                        {busyId === v.id ? <Loader2 size={12} className="animate-spin" /> : null} Supprimer
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// Comptes que j'ai bloqués, avec de quoi les débloquer. Chargé à l'ouverture
// seulement : la plupart des gens n'ouvriront jamais cette liste.
function ComptesBloques({ currentUserId, onUnblock }) {
  const [ouvert, setOuvert] = useState(false);
  const [liste, setListe] = useState(null);      // null = pas encore chargée
  const [enCours, setEnCours] = useState(null);  // id en cours de déblocage

  const ouvrir = async () => {
    const suivant = !ouvert;
    setOuvert(suivant);
    if (!suivant || !currentUserId) return;
    const { data, error } = await supabase.from('blocked_users')
      .select('blocked_id, created_at, profil:profiles!blocked_users_blocked_id_fkey(id, full_name, avatar_url, username)')
      .eq('blocker_id', currentUserId)
      .order('created_at', { ascending: false });
    if (error) console.error('Erreur chargement blocages:', error);
    setListe((data || []).filter(r => r.profil));
  };

  const debloquer = async (id) => {
    setEnCours(id);
    const ok = await onUnblock?.(id);
    setEnCours(null);
    if (ok) setListe(prev => (prev || []).filter(r => r.blocked_id !== id));
  };

  return (
    <div>
      <button type="button" onClick={ouvrir}
        className="w-full flex items-center gap-3 px-4 py-3 text-left">
        <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: C.surface2 }}>
          <Ban size={16} style={{ color: C.text }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold" style={{ color: C.text }}>Comptes bloqués</div>
          {liste && (
            <div className="text-[11px]" style={{ color: C.textDim }}>
              {liste.length === 0 ? 'Aucun' : `${liste.length} compte${liste.length > 1 ? 's' : ''}`}
            </div>
          )}
        </div>
        {ouvert ? <ChevronUp size={16} style={{ color: C.textDim }} /> : <ChevronDown size={16} style={{ color: C.textDim }} />}
      </button>
      {ouvert && (
        <div className="px-4 pb-3">
          {liste === null ? (
            <div className="flex justify-center py-3"><Loader2 size={16} className="animate-spin" style={{ color: C.textDim }} /></div>
          ) : liste.length === 0 ? (
            <p className="text-xs py-2" style={{ color: C.textDim }}>
              Tu n'as bloqué personne. Pour bloquer un compte : sur son profil, bouton ⋯ puis « Bloquer ce compte ».
            </p>
          ) : liste.map(r => (
            <div key={r.blocked_id} className="flex items-center gap-3 py-2">
              <Avatar profile={r.profil} size={36} />
              <div className="flex-1 min-w-0 text-sm font-semibold truncate" style={{ color: C.text }}>
                {r.profil.full_name || r.profil.username || 'Utilisateur'}
              </div>
              <button onClick={() => debloquer(r.blocked_id)} disabled={enCours === r.blocked_id}
                className="px-3 py-1.5 rounded-full text-xs font-bold"
                style={{ color: C.text, border: `1px solid ${C.border}`, opacity: enCours === r.blocked_id ? 0.6 : 1 }}>
                Débloquer
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SettingsView({ userProfile, userEmail, onClose, onLogout, onOpenModeration, onUnblock }) {
  // Sections togglables
  const [section, setSection] = useState(null); // 'password' | 'delete' | null

  // Changement de mot de passe
  const [newPwd, setNewPwd] = useState('');
  const [newPwdConfirm, setNewPwdConfirm] = useState('');
  const [pwdBusy, setPwdBusy] = useState(false);
  const [pwdMsg, setPwdMsg] = useState(null); // { type: 'ok'|'err', text }

  const handlePasswordChange = async () => {
    setPwdMsg(null);
    if (newPwd.length < 6) { setPwdMsg({ type: 'err', text: 'Au moins 6 caractères' }); return; }
    if (newPwd !== newPwdConfirm) { setPwdMsg({ type: 'err', text: 'Les mots de passe ne correspondent pas' }); return; }
    setPwdBusy(true);
    const { error } = await supabase.auth.updateUser({ password: newPwd });
    setPwdBusy(false);
    if (error) { setPwdMsg({ type: 'err', text: error.message }); return; }
    setPwdMsg({ type: 'ok', text: 'Mot de passe mis à jour' });
    setNewPwd(''); setNewPwdConfirm('');
  };

  // Suppression compte
  const [confirmText, setConfirmText] = useState('');
  const [delBusy, setDelBusy] = useState(false);
  const [delError, setDelError] = useState('');
  const canDelete = confirmText.trim().toUpperCase() === 'SUPPRIMER';

  const handleAccountDelete = async () => {
    if (!canDelete) return;
    setDelError(''); setDelBusy(true);
    const { data, error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
    if (error || data?.error) {
      setDelBusy(false);
      setDelError(error?.message || data?.error || 'Erreur lors de la suppression');
      return;
    }
    await supabase.auth.signOut();
    setDelBusy(false);
  };

  // Toggles notifications (locaux, MVP — préférences UI)
  const readPref = (k, def) => {
    try { const v = localStorage.getItem('pref_' + k); return v === null ? def : v === '1'; }
    catch { return def; }
  };
  const writePref = (k, v) => { try { localStorage.setItem('pref_' + k, v ? '1' : '0'); } catch {} };

  const [notifLikes, setNotifLikes] = useState(() => readPref('notif_likes', true));
  const [notifComments, setNotifComments] = useState(() => readPref('notif_comments', true));
  const [notifMessages, setNotifMessages] = useState(() => readPref('notif_messages', true));
  const [notifFollows, setNotifFollows] = useState(() => readPref('notif_follows', true));
  useEffect(() => writePref('notif_likes', notifLikes), [notifLikes]);
  useEffect(() => writePref('notif_comments', notifComments), [notifComments]);
  useEffect(() => writePref('notif_messages', notifMessages), [notifMessages]);
  useEffect(() => writePref('notif_follows', notifFollows), [notifFollows]);

  // ─── CONFIDENTIALITÉ (sauvegardée en DB) ─────────────────────
  const [isPrivate, setIsPrivate] = useState(!!userProfile?.is_private);
  const [hideAge, setHideAge] = useState(!!userProfile?.hide_age);
  const [hideLocation, setHideLocation] = useState(!!userProfile?.hide_location);
  const [messagingPref, setMessagingPref] = useState(userProfile?.messaging_pref || 'all');
  const [privacyBusy, setPrivacyBusy] = useState(false);
  const [privacyMsg, setPrivacyMsg] = useState(null);

  const updatePrivacy = async (updates) => {
    if (!userProfile?.id) return;
    setPrivacyBusy(true); setPrivacyMsg(null);
    const { error } = await supabase.from('profiles')
      .update(updates).eq('id', userProfile.id);
    setPrivacyBusy(false);
    if (error) {
      setPrivacyMsg({ type: 'err', text: error.message });
      // Rollback local
      if ('is_private' in updates) setIsPrivate(!updates.is_private);
      if ('hide_age' in updates) setHideAge(!updates.hide_age);
      if ('hide_location' in updates) setHideLocation(!updates.hide_location);
    } else {
      setPrivacyMsg({ type: 'ok', text: 'Enregistré' });
      setTimeout(() => setPrivacyMsg(null), 2000);
    }
  };

  // ─── EXPORT DE MES DONNÉES (RGPD) ───────────────────────────
  const [exportBusy, setExportBusy] = useState(false);
  const handleExport = async () => {
    if (!userProfile?.id) return;
    setExportBusy(true);
    try {
      const [profile, videos, messages, applications, follows, shortlist] = await Promise.all([
        supabase.rpc('get_my_profile'),
        supabase.from('videos').select('*').eq('user_id', userProfile.id),
        // Messages : seulement ceux dont je suis l'auteur (mes données)
        supabase.from('messages').select('id, receiver_id, content, created_at').eq('sender_id', userProfile.id),
        supabase.from('applications').select('*').eq('athlete_id', userProfile.id),
        supabase.from('follows').select('*').eq('follower_id', userProfile.id),
        supabase.from('shortlist').select('*').eq('recruiter_id', userProfile.id),
      ]);
      const payload = {
        exported_at: new Date().toISOString(),
        user_id: userProfile.id,
        email: userEmail,
        profile: profile.data,
        videos: videos.data || [],
        messages_sent: messages.data || [],
        applications_sent: applications.data || [],
        following: follows.data || [],
        my_shortlist: shortlist.data || [],
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `yatsai-export-${userProfile.id.slice(0, 8)}-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a); a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error('Export error:', e);
      alert('Erreur lors de l\'export : ' + (e.message || e));
    } finally {
      setExportBusy(false);
    }
  };

  const Toggle = ({ on, onChange }) => (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)}
      className="rounded-full relative flex-shrink-0"
      style={{
        width: 44, height: 26,
        backgroundColor: on ? C.gold : C.surface2,
        transition: 'background-color 0.25s ease',
      }}>
      <span className="absolute rounded-full"
        style={{
          top: 3, left: 3, width: 20, height: 20,
          backgroundColor: on ? C.bg : C.text,
          transform: on ? 'translateX(18px)' : 'translateX(0)',
          transition: 'transform 0.25s cubic-bezier(0.22, 1, 0.36, 1)',
          boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
        }} />
    </button>
  );

  const Row = ({ icon: Icon, title, subtitle, right, onClick, danger }) => {
    // Si la row contient un Toggle (right cliquable), on utilise un <div>
    // pour éviter les boutons imbriqués (warnings React). Sinon, on garde un <button>.
    const Wrapper = onClick ? 'button' : 'div';
    return (
      <Wrapper
        {...(onClick ? { onClick, type: 'button' } : {})}
        className="w-full flex items-center gap-3 px-4 py-3 text-left transition-colors"
        style={{
          backgroundColor: 'transparent',
          cursor: onClick ? 'pointer' : 'default',
          border: 'none',
        }}>
        <div className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: danger ? 'rgba(255,90,95,0.12)' : C.surface2,
                   color: danger ? C.red : C.text }}>
          <Icon size={16} strokeWidth={2.2} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold" style={{ color: danger ? C.red : C.text }}>{title}</div>
          {subtitle && <div className="text-[11px]" style={{ color: C.textDim }}>{subtitle}</div>}
        </div>
        {right}
      </Wrapper>
    );
  };

  return (
    <div className="fixed inset-0 z-[88] overflow-y-auto" style={{ backgroundColor: C.bg }}>
      {/* Header */}
      <div className="sticky top-0 z-10 px-4 py-3 flex items-center gap-3"
        style={{ backgroundColor: C.bg, borderBottom: `1px solid ${C.border}` }}>
        <button onClick={onClose}
          className="w-10 h-10 rounded-full flex items-center justify-center"
          style={{ backgroundColor: C.surface }}>
          <ArrowLeft size={18} style={{ color: C.text }} />
        </button>
        <h1 className="text-xl font-extrabold" style={{ color: C.text }}>Paramètres</h1>
      </div>

      <div className="px-4 py-4 space-y-5 pb-32">
        {/* Modération — admin uniquement */}
        {userProfile?.is_admin && (
          <button onClick={onOpenModeration}
            className="w-full rounded-xl px-4 py-3 flex items-center gap-3 text-left"
            style={{ backgroundColor: C.goldSoft, border: `1px solid ${C.borderGold}` }}>
            <Shield size={17} strokeWidth={2.2} style={{ color: C.textDim }} />
            <div className="flex-1">
              <div className="text-sm font-bold" style={{ color: C.text }}>Modération</div>
              <div className="text-[11px]" style={{ color: C.textDim }}>Vidéos « à vérifier » (publiées malgré l'IA)</div>
            </div>
            <ChevronDown size={14} style={{ color: C.textDim, transform: 'rotate(-90deg)' }} />
          </button>
        )}

        {/* Compte */}
        <div className="rounded-2xl overflow-hidden" style={{ backgroundColor: C.surface }}>
          <div className="px-4 pt-3 pb-2 text-[13px] font-semibold" style={{ color: C.textDim }}>Compte</div>
          <Row icon={Mail} title="Email" subtitle={userEmail} />
          <div className="h-px mx-4" style={{ backgroundColor: C.border }} />
          <Row icon={Lock} title="Changer le mot de passe"
            onClick={() => setSection(section === 'password' ? null : 'password')}
            right={<ChevronDown size={14} style={{
              color: C.textDim,
              transform: section === 'password' ? 'rotate(180deg)' : 'none',
              transition: 'transform 0.2s',
            }} />} />

          {section === 'password' && (
            <div className="px-4 pb-4 pt-1 fade-in space-y-2">
              <input type="password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)}
                placeholder="Nouveau mot de passe (6 caractères min)" minLength={6}
                className="w-full px-3 py-2.5 rounded-lg text-sm outline-none"
                style={{ backgroundColor: C.bg, color: C.text, border: `1px solid ${C.border}` }} />
              <input type="password" value={newPwdConfirm} onChange={(e) => setNewPwdConfirm(e.target.value)}
                placeholder="Confirmer le mot de passe"
                className="w-full px-3 py-2.5 rounded-lg text-sm outline-none"
                style={{ backgroundColor: C.bg, color: C.text, border: `1px solid ${C.border}` }} />
              <button onClick={handlePasswordChange} disabled={pwdBusy || !newPwd}
                className="w-full py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2"
                style={{ backgroundColor: C.text, color: C.bg, opacity: pwdBusy || !newPwd ? 0.6 : 1 }}>
                {pwdBusy && <Loader2 size={14} className="animate-spin" />}
                Mettre à jour
              </button>
              {pwdMsg && (
                <div className="text-xs px-3 py-2 rounded-lg"
                  style={{
                    backgroundColor: pwdMsg.type === 'ok' ? 'rgba(34,197,94,0.12)' : 'rgba(255,90,95,0.12)',
                    color: pwdMsg.type === 'ok' ? C.green : C.red,
                  }}>
                  {pwdMsg.text}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Confidentialité */}
        <div className="rounded-2xl overflow-hidden" style={{ backgroundColor: C.surface }}>
          <div className="px-4 pt-3 pb-2 flex items-center justify-between">
            <span className="text-[13px] font-semibold" style={{ color: C.textDim }}>Confidentialité</span>
            {privacyMsg && (
              <span className="text-[11px] font-semibold"
                style={{ color: privacyMsg.type === 'ok' ? C.green : C.red }}>
                {privacyMsg.text}
              </span>
            )}
          </div>
          <Row icon={Lock} title="Compte privé"
            subtitle="Tes vidéos et abonnés ne sont visibles que par tes abonnés"
            right={<Toggle on={isPrivate} onChange={(v) => { setIsPrivate(v); updatePrivacy({ is_private: v }); }} />} />
          <div className="h-px mx-4" style={{ backgroundColor: C.border }} />
          <Row icon={Eye} title="Masquer mon âge"
            right={<Toggle on={hideAge} onChange={(v) => { setHideAge(v); updatePrivacy({ hide_age: v }); }} />} />
          <div className="h-px mx-4" style={{ backgroundColor: C.border }} />
          <Row icon={Eye} title="Masquer ma localisation"
            right={<Toggle on={hideLocation} onChange={(v) => { setHideLocation(v); updatePrivacy({ hide_location: v }); }} />} />
          <div className="h-px mx-4" style={{ backgroundColor: C.border }} />
          <div className="px-4 py-3">
            <div className="text-sm font-semibold mb-2" style={{ color: C.text }}>Qui peut me contacter</div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'all', label: 'Tout le monde' },
                { id: 'followers', label: 'Mes abonnés' },
                { id: 'recruiters', label: 'Recruteurs' },
                { id: 'none', label: 'Personne' },
              ].map(opt => {
                const active = messagingPref === opt.id;
                return (
                  <button key={opt.id}
                    onClick={() => { setMessagingPref(opt.id); updatePrivacy({ messaging_pref: opt.id }); }}
                    disabled={privacyBusy}
                    className="py-2 rounded-lg text-xs font-semibold"
                    style={{
                      backgroundColor: active ? C.text : C.surface2,
                      color: active ? C.bg : C.text,
                      
                    }}>
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="h-px mx-4" style={{ backgroundColor: C.border }} />
          <ComptesBloques currentUserId={userProfile?.id} onUnblock={onUnblock} />
        </div>

        {/* Notifications */}
        <div className="rounded-2xl overflow-hidden" style={{ backgroundColor: C.surface }}>
          <div className="px-4 pt-3 pb-2 text-[13px] font-semibold" style={{ color: C.textDim }}>Notifications</div>
          {/* Likes & commentaires : athlètes uniquement (eux seuls publient des vidéos) */}
          {isAthleteRole(userProfile) && (
            <>
              <Row icon={Heart} title="Likes sur mes vidéos"
                right={<Toggle on={notifLikes} onChange={setNotifLikes} />} />
              <div className="h-px mx-4" style={{ backgroundColor: C.border }} />
              <Row icon={MessageCircle} title="Nouveaux commentaires"
                right={<Toggle on={notifComments} onChange={setNotifComments} />} />
              <div className="h-px mx-4" style={{ backgroundColor: C.border }} />
            </>
          )}
          <Row icon={Send} title="Messages privés"
            right={<Toggle on={notifMessages} onChange={setNotifMessages} />} />
          <div className="h-px mx-4" style={{ backgroundColor: C.border }} />
          <Row icon={Users} title="Nouveaux abonnés"
            right={<Toggle on={notifFollows} onChange={setNotifFollows} />} />
        </div>

        {/* Données RGPD */}
        <div className="rounded-2xl overflow-hidden" style={{ backgroundColor: C.surface }}>
          <div className="px-4 pt-3 pb-2 text-[13px] font-semibold" style={{ color: C.textDim }}>Mes données</div>
          <Row icon={ArrowDown} title="Télécharger mes données"
            subtitle="Un fichier avec ton profil, tes vidéos et tes messages"
            onClick={exportBusy ? null : handleExport}
            right={exportBusy ? <Loader2 size={14} className="animate-spin" style={{ color: C.textDim }} />
              : <ChevronDown size={14} style={{ color: C.textDim, transform: 'rotate(-90deg)' }} />} />
        </div>

        {/* Certification (recruteurs uniquement) */}
        {userProfile?.is_recruiter && (
          <CertificationSection userProfile={userProfile} />
        )}

        {/* Zone danger */}
        <div className="rounded-xl overflow-hidden" style={{ backgroundColor: C.surface, border: `1px solid rgba(255,90,95,0.3)` }}>
          <div className="px-4 pt-3 pb-2 text-xs font-semibold" style={{ color: C.red }}>Compte</div>
          <Row icon={ArrowLeft} title="Se déconnecter" subtitle="Tu pourras te reconnecter à tout moment"
            onClick={onLogout} danger
            right={<ChevronDown size={14} style={{ color: C.red, transform: 'rotate(-90deg)' }} />} />
          <div className="h-px mx-4" style={{ backgroundColor: C.border }} />
          <Row icon={Trash2} title="Supprimer mon compte"
            subtitle="Toutes tes données seront effacées définitivement"
            onClick={() => setSection(section === 'delete' ? null : 'delete')} danger
            right={<ChevronDown size={14} style={{
              color: C.red,
              transform: section === 'delete' ? 'rotate(180deg)' : 'none',
              transition: 'transform 0.2s',
            }} />} />

          {section === 'delete' && (
            <div className="px-4 pb-4 pt-1 fade-in space-y-2">
              <div className="rounded-lg p-2.5 flex items-start gap-2"
                style={{ backgroundColor: 'rgba(255,90,95,0.08)', border: `1px solid ${C.red}` }}>
                <AlertTriangle size={12} style={{ color: C.red }} className="mt-0.5 flex-shrink-0" />
                <p className="text-[11px] leading-relaxed" style={{ color: C.textDim }}>
                  Cette action est <strong style={{ color: C.red }}>irréversible</strong>. Tes vidéos, messages,
                  commentaires, shortlists et candidatures seront définitivement supprimés.
                </p>
              </div>
              <p className="text-[11px]" style={{ color: C.textDim }}>
                Tape <strong style={{ color: C.text }}>SUPPRIMER</strong> pour confirmer :
              </p>
              <input type="text" value={confirmText} onChange={(e) => setConfirmText(e.target.value)}
                placeholder="SUPPRIMER"
                className="w-full px-3 py-2.5 rounded-lg text-sm outline-none"
                style={{ backgroundColor: C.bg, color: C.text, border: `1px solid ${C.border}` }} />
              <button onClick={handleAccountDelete} disabled={!canDelete || delBusy}
                className="w-full py-2.5 rounded-lg text-sm font-bold flex items-center justify-center gap-2"
                style={{
                  backgroundColor: canDelete && !delBusy ? C.red : 'rgba(255,90,95,0.3)',
                  color: C.text,
                }}>
                {delBusy ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                {delBusy ? 'Suppression…' : 'Supprimer définitivement mon compte'}
              </button>
              {delError && (
                <div className="text-xs px-3 py-2 rounded-lg"
                  style={{ backgroundColor: 'rgba(255,90,95,0.12)', color: C.red }}>
                  {delError}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function PermissionsModal({ onFinish }) {
  // 'idle' | 'requesting' | 'granted' | 'denied' | 'unsupported'
  const [status, setStatus] = useState({
    notifications: 'idle',
    contacts: 'idle',
    microphone: 'idle',
    camera: 'idle',
    location: 'idle',
  });
  const [busy, setBusy] = useState(false);

  // Au montage, lire l'état actuel des permissions (si l'API existe)
  useEffect(() => {
    const initStatuses = async () => {
      const next = { ...status };

      // Notifications (API standard)
      if (typeof Notification !== 'undefined') {
        if (Notification.permission === 'granted') next.notifications = 'granted';
        else if (Notification.permission === 'denied') next.notifications = 'denied';
      } else {
        next.notifications = 'unsupported';
      }

      // Permissions API pour mic/camera/géoloc
      if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
        try {
          const mic = await navigator.permissions.query({ name: 'microphone' });
          if (mic.state === 'granted') next.microphone = 'granted';
          else if (mic.state === 'denied') next.microphone = 'denied';
        } catch {}
        try {
          const cam = await navigator.permissions.query({ name: 'camera' });
          if (cam.state === 'granted') next.camera = 'granted';
          else if (cam.state === 'denied') next.camera = 'denied';
        } catch {}
        try {
          const geo = await navigator.permissions.query({ name: 'geolocation' });
          if (geo.state === 'granted') next.location = 'granted';
          else if (geo.state === 'denied') next.location = 'denied';
        } catch {}
      }

      // Contacts : non supporté sur web standard
      if (typeof navigator !== 'undefined' && 'contacts' in navigator && 'ContactsManager' in window) {
        // Chrome Android uniquement
      } else {
        next.contacts = 'unsupported';
      }

      setStatus(next);
    };
    initStatuses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateOne = (key, value) => setStatus(prev => ({ ...prev, [key]: value }));

  const requestNotifications = async () => {
    updateOne('notifications', 'requesting');
    // App native (iOS/Android) : vraie demande de permission via le plugin push
    try {
      const granted = await requestNotificationsPermission();
      if (granted) { updateOne('notifications', 'granted'); return; }
    } catch {}
    // Repli navigateur web
    if (typeof Notification !== 'undefined') {
      try {
        const result = await Notification.requestPermission();
        updateOne('notifications', result === 'granted' ? 'granted' : 'denied');
        return;
      } catch {}
    }
    updateOne('notifications', 'denied');
  };

  const requestMicrophone = async () => {
    updateOne('microphone', 'requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach(t => t.stop()); // Stop immédiatement
      updateOne('microphone', 'granted');
    } catch {
      updateOne('microphone', 'denied');
    }
  };

  const requestCamera = async () => {
    updateOne('camera', 'requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach(t => t.stop());
      updateOne('camera', 'granted');
    } catch {
      updateOne('camera', 'denied');
    }
  };

  const requestLocation = async () => {
    if (!navigator.geolocation) return updateOne('location', 'unsupported');
    updateOne('location', 'requesting');
    try {
      await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject,
          { timeout: 10000, maximumAge: 60000 });
      });
      updateOne('location', 'granted');
    } catch {
      updateOne('location', 'denied');
    }
  };

  const requestContacts = async () => {
    updateOne('contacts', 'requesting');
    // API expérimentale Chrome Android
    if (typeof navigator !== 'undefined' && 'contacts' in navigator && navigator.contacts?.select) {
      try {
        await navigator.contacts.select(['name'], { multiple: false });
        updateOne('contacts', 'granted');
        return;
      } catch {
        updateOne('contacts', 'denied');
        return;
      }
    }
    // Pas supporté en web : on marque comme "préparé pour mobile"
    updateOne('contacts', 'unsupported');
  };

  const handleFinish = async () => {
    setBusy(true);
    await onFinish();
    setBusy(false);
  };

  const items = [
    {
      key: 'notifications', icon: Bell, title: 'Notifications',
      desc: 'Sois alerté des messages, likes et nouvelles offres de recruteurs.',
      onClick: requestNotifications,
    },
    {
      key: 'contacts', icon: Users, title: 'Accès aux contacts',
      desc: 'Retrouve plus facilement tes amis déjà sur Yatsai.',
      onClick: requestContacts,
    },
    {
      key: 'microphone', icon: Mic, title: 'Microphone',
      desc: 'Recherche vocale et messages audio.',
      onClick: requestMicrophone,
    },
    {
      key: 'camera', icon: Video, title: 'Caméra',
      desc: 'Pour filmer et publier tes performances directement depuis l\'app.',
      onClick: requestCamera,
    },
    {
      key: 'location', icon: PinIcon, title: 'Localisation',
      desc: 'Trouve les athlètes et recruteurs proches de toi.',
      onClick: requestLocation,
    },
  ];

  const StatusBadge = ({ s }) => {
    if (s === 'granted') return (
      <span className="text-[11px] font-mono font-bold px-2 py-1 rounded-md"
        style={{ backgroundColor: 'rgba(34,197,94,0.15)', color: C.green }}>
        Autorisé
      </span>
    );
    if (s === 'denied') return (
      <span className="text-[11px] font-mono font-bold px-2 py-1 rounded-md"
        style={{ backgroundColor: 'rgba(255,90,95,0.15)', color: C.red }}>
        Refusé
      </span>
    );
    if (s === 'requesting') return (
      <Loader2 size={14} className="animate-spin" style={{ color: C.textDim }} />
    );
    if (s === 'unsupported') return (
      <span className="text-[11px] font-mono px-2 py-1 rounded-md"
        style={{ backgroundColor: C.surface2, color: C.textMute }}>
        APP MOBILE
      </span>
    );
    return null;
  };

  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto"
      style={{ backgroundColor: C.bg }}>
      <div className="min-h-screen flex flex-col px-4 py-8 max-w-md mx-auto">
        <div className="text-center mb-6">
          <div className="text-3xl font-extrabold mb-2" style={{ color: C.text }}>
            Bienvenue sur <span style={{ color: C.textDim }}>Yatsai</span>
          </div>
          <p className="text-sm" style={{ color: C.textDim }}>
            Quelques autorisations pour profiter pleinement de l'app.
          </p>
        </div>

        <div className="flex flex-col gap-2 mb-6">
          {items.map(it => {
            const s = status[it.key];
            const Icon = it.icon;
            const disabled = s === 'granted' || s === 'requesting' || s === 'unsupported';
            return (
              <button key={it.key} onClick={it.onClick} disabled={disabled}
                className="flex items-center gap-3 p-3.5 rounded-xl text-left fade-in"
                style={{
                  backgroundColor: C.surface,
                  border: `1px solid ${s === 'granted' ? C.green : s === 'denied' ? 'rgba(255,90,95,0.3)' : C.border}`,
                  opacity: disabled && s !== 'granted' ? 0.7 : 1,
                }}>
                <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: C.surface2, color: C.textDim }}>
                  <Icon size={18} strokeWidth={2.2} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold mb-0.5" style={{ color: C.text }}>{it.title}</div>
                  <div className="text-[11px] leading-relaxed" style={{ color: C.textDim }}>{it.desc}</div>
                </div>
                <div className="flex-shrink-0">
                  <StatusBadge s={s} />
                </div>
              </button>
            );
          })}
        </div>

        <div className="rounded-xl p-3 mb-6 flex items-start gap-2"
          style={{ backgroundColor: C.goldSoft, border: `1px solid ${C.borderGold}` }}>
          <AlertTriangle size={13} style={{ color: C.textDim }} className="mt-0.5 flex-shrink-0" />
          <p className="text-[11px] leading-relaxed" style={{ color: C.textDim }}>
            Tu peux modifier ces choix à tout moment dans les paramètres de ton navigateur.
            Si tu refuses, certaines fonctionnalités (vocal, photo, géolocalisation) ne marcheront pas.
          </p>
        </div>

        <button onClick={handleFinish} disabled={busy}
          className="w-full py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 mt-auto"
          style={{ backgroundColor: C.text, color: C.bg, opacity: busy ? 0.6 : 1 }}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : null}
          Continuer vers l'app
        </button>
        <button onClick={handleFinish} disabled={busy}
          className="text-xs mt-3 mb-4"
          style={{ color: C.textMute }}>
          Plus tard
        </button>
      </div>
    </div>
  );
}

// ═══ FOLLOWS LIST MODAL ═════════════════════════════════════════════
function FollowsListModal({ userId, kind, currentUserId, myFollowing,
                             onClose, onLoadList, onSelectProfile, onFollow, onUnfollow }) {
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!userId) return;
    let cancel = false;
    setLoading(true);
    (async () => {
      const list = await onLoadList(userId, kind);
      if (cancel) return;
      setProfiles(list);
      setLoading(false);
    })();
    return () => { cancel = true; };
  }, [userId, kind]);

  // Realtime : patcher la liste si un des profils affichés est modifié
  useEffect(() => {
    const channel = supabase
      .channel(`follows-list-${userId}-${kind}`)
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles' },
        (payload) => {
          const updated = payload.new;
          if (!updated?.id) return;
          setProfiles(prev => prev.map(p => p.id === updated.id ? { ...p, ...updated } : p));
        })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userId, kind]);

  return (
    <div className="fixed inset-0 z-[95] flex items-end" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
      onClick={onClose}>
      <div className="w-full rounded-t-2xl flex flex-col"
        style={{ backgroundColor: C.bg, height: '80dvh', border: `1px solid ${C.border}` }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: C.border }}>
          <div className="text-base font-extrabold" style={{ color: C.text }}>
            {kind === 'followers' ? 'Abonnés' : 'Abonnements'}
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-full flex items-center justify-center"
            style={{ backgroundColor: C.surface }}>
            <X size={16} style={{ color: C.text }} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 size={20} className="animate-spin" style={{ color: C.textDim }} />
            </div>
          ) : profiles.length === 0 ? (
            <div className="text-center py-12">
              <User size={32} style={{ color: C.textMute }} className="mx-auto mb-2" />
              <p className="text-sm" style={{ color: C.textDim }}>
                {kind === 'followers' ? 'Aucun abonné' : 'Aucun abonnement'}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {profiles.map(p => {
                const isMe = p.id === currentUserId;
                const isFollowed = myFollowing.has(p.id);
                return (
                  <div key={p.id} className="flex items-center gap-3 p-2.5 rounded-xl"
                    style={{ backgroundColor: C.surface }}>
                    <button onClick={() => { onSelectProfile(p); onClose(); }}
                      className="flex items-center gap-3 flex-1 min-w-0 text-left">
                      <Avatar profile={p} size={44} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold truncate flex items-center gap-1.5" style={{ color: C.text }}>
                          {p.full_name || 'Utilisateur'}
                          {p.verified && <BadgeCheck size={12} fill={C.gold} stroke={C.bg} strokeWidth={2.5} />}
                        </div>
                        <div className="text-[11px] truncate" style={{ color: C.textDim }}>
                          {p.is_recruiter ? `${p.organization || 'Recruteur'}` : 'Athlète'}
                        </div>
                      </div>
                    </button>
                    {!isMe && (
                      <button onClick={() => isFollowed ? onUnfollow(p.id) : onFollow(p.id)}
                        className="px-3 py-1.5 rounded-full text-xs font-bold flex-shrink-0"
                        style={{
                          backgroundColor: isFollowed ? 'transparent' : C.gold,
                          color: isFollowed ? C.gold : C.bg,
                          border: `1.5px solid ${C.gold}`,
                        }}>
                        {isFollowed ? 'Suivi' : 'Suivre'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ═══ REPORT MODAL ═══════════════════════════════════════════════════
const REPORT_REASONS = [
  { id: 'spam',          label: 'Spam ou contenu commercial',    icon: '📢' },
  { id: 'harassment',    label: 'Harcèlement ou menaces',        icon: '😠' },
  { id: 'inappropriate', label: 'Contenu inapproprié',           icon: '🚫' },
  { id: 'violence',      label: 'Violence ou contenu choquant',  icon: '⚠️' },
  { id: 'fake',          label: 'Faux compte / usurpation',      icon: '🎭' },
  { id: 'other',         label: 'Autre',                         icon: '📝' },
];

function ReportModal({ targetType, targetId, targetLabel, onClose, onSubmit }) {
  const [reason, setReason] = useState(null);
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    if (!reason) { setError('Choisis un motif'); return; }
    setError(''); setSubmitting(true);
    const { error: err } = await onSubmit({ targetType, targetId, reason, description: description.trim() || null });
    setSubmitting(false);
    if (err) {
      // Si déjà signalé (UNIQUE constraint), message clair
      if (err.includes('duplicate') || err.includes('unique')) {
        setError('Tu as déjà signalé ce contenu.');
      } else {
        setError(err);
      }
      return;
    }
    setDone(true);
    setTimeout(onClose, 1800);
  };

  const titleText = targetType === 'user' ? 'Signaler ce compte'
    : targetType === 'message' ? 'Signaler ce message'
    : targetType === 'comment' ? 'Signaler ce commentaire'
    : 'Signaler cette vidéo';

  return (
    <div className="fixed inset-0 z-[95] flex items-end" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
      onClick={onClose}>
      <div className="w-full rounded-t-2xl flex flex-col"
        style={{ backgroundColor: C.bg, maxHeight: '85dvh', border: `1px solid ${C.border}` }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: C.border }}>
          <div className="flex items-center gap-2">
            <Flag size={16} style={{ color: C.red }} />
            <div className="text-base font-extrabold" style={{ color: C.text }}>{titleText}</div>
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-full flex items-center justify-center"
            style={{ backgroundColor: C.surface }}>
            <X size={16} style={{ color: C.text }} />
          </button>
        </div>

        {done ? (
          <div className="px-6 py-12 text-center">
            <CheckCircle2 size={48} style={{ color: C.green }} className="mx-auto mb-3" />
            <h3 className="text-lg font-extrabold mb-1" style={{ color: C.text }}>Signalement envoyé</h3>
            <p className="text-sm" style={{ color: C.textDim }}>
              Notre équipe va examiner ton signalement.
            </p>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-4 py-4">
              {targetLabel && (
                <div className="text-xs mb-3" style={{ color: C.textDim }}>
                  Cible : <span style={{ color: C.text }}>{targetLabel}</span>
                </div>
              )}

              <div className="text-[13px] font-semibold mb-2" style={{ color: C.textDim }}>
                Motif du signalement
              </div>
              <div className="flex flex-col gap-1.5 mb-4">
                {REPORT_REASONS.map(r => {
                  const active = reason === r.id;
                  return (
                    <button key={r.id} onClick={() => setReason(r.id)}
                      className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-sm"
                      style={{
                        backgroundColor: active ? C.text : C.surface,
                        color: active ? C.bg : C.text,
                        border: `1px solid ${active ? C.text : C.border}`,
                      }}>
                      <span className="text-base">{r.icon}</span>
                      <span className="flex-1 font-medium">{r.label}</span>
                      {active && <CheckCircle2 size={14} fill={C.gold} stroke={C.bg} />}
                    </button>
                  );
                })}
              </div>

              <div className="text-[13px] font-semibold mb-2" style={{ color: C.textDim }}>
                Détails (facultatif)
              </div>
              <textarea value={description} onChange={(e) => setDescription(e.target.value)}
                rows={3} maxLength={1000}
                placeholder="Décris ce qui pose problème…"
                className="w-full px-3 py-2.5 rounded-xl text-sm outline-none resize-none"
                style={{ backgroundColor: C.surface, color: C.text }} />
              <div className="text-[11px] mt-1 text-right" style={{ color: C.textMute }}>
                {description.length}/1000
              </div>

              {error && (
                <div className="mt-3 px-3 py-2 rounded-lg text-xs"
                  style={{ backgroundColor: 'rgba(255,90,95,0.12)', color: C.red, border: `1px solid ${C.red}` }}>
                  {error}
                </div>
              )}

              <div className="mt-4 flex items-start gap-2 px-3 py-2 rounded-lg"
                style={{ backgroundColor: 'rgba(255,219,122,0.08)', border: `1px solid ${C.borderGold}` }}>
                <AlertTriangle size={12} style={{ color: C.textDim }} className="mt-0.5 flex-shrink-0" />
                <p className="text-[11px] leading-relaxed" style={{ color: C.textDim }}>
                  Les signalements abusifs peuvent entraîner des restrictions sur ton compte.
                </p>
              </div>
            </div>

            <div className="px-4 py-3 border-t" style={{ borderColor: C.border }}>
              <button onClick={handleSubmit} disabled={!reason || submitting}
                className="w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
                style={{
                  backgroundColor: !reason || submitting ? 'rgba(255,90,95,0.4)' : C.red,
                  color: C.text,
                }}>
                {submitting ? <Loader2 size={16} className="animate-spin" /> : <Flag size={14} />}
                {submitting ? 'Envoi…' : 'Envoyer le signalement'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ═══ SIGNED ATHLETES LIST MODAL ═════════════════════════════════════
// Liste des athlètes signés (status='signe') par un recruteur
function SignedAthletesListModal({ recruiterId, onClose, onLoadSignedAthletes, onSelectProfile }) {
  const [profiles, setProfiles] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!recruiterId) return;
    let cancel = false;
    setLoading(true);
    (async () => {
      const list = await onLoadSignedAthletes(recruiterId);
      if (!cancel) {
        setProfiles(list);
        setLoading(false);
      }
    })();
    return () => { cancel = true; };
  }, [recruiterId]);

  return (
    <div className="fixed inset-0 z-[95] flex items-end" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
      onClick={onClose}>
      <div className="w-full rounded-t-2xl flex flex-col"
        style={{ backgroundColor: C.bg, height: '80dvh', border: `1px solid ${C.border}` }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: C.border }}>
          <div className="flex items-center gap-2">
            <Trophy size={15} strokeWidth={2.2} style={{ color: C.textDim }} />
            <div className="text-base font-extrabold" style={{ color: C.text }}>Athlètes signés</div>
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-full flex items-center justify-center"
            style={{ backgroundColor: C.surface }}>
            <X size={16} style={{ color: C.text }} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 size={20} className="animate-spin" style={{ color: C.textDim }} />
            </div>
          ) : profiles.length === 0 ? (
            <div className="text-center py-12">
              <Star size={32} style={{ color: C.textMute }} className="mx-auto mb-2" />
              <p className="text-sm" style={{ color: C.textDim }}>Aucun athlète signé pour le moment</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {profiles.map(p => (
                <button key={p.id} onClick={() => { onSelectProfile(p); onClose(); }}
                  className="flex items-center gap-3 p-2.5 rounded-xl text-left"
                  style={{ backgroundColor: C.surface, border: `1px solid ${C.borderGold}` }}>
                  <Avatar profile={p} size={44} ringWidth={1.5} />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold truncate flex items-center gap-1.5" style={{ color: C.text }}>
                      {p.full_name || 'Athlète'}
                      {p.verified && <BadgeCheck size={12} fill={C.gold} stroke={C.bg} strokeWidth={2.5} />}
                    </div>
                    <div className="text-[11px] truncate" style={{ color: C.textDim }}>
                      {SPORTS.find(s => s.id === p.sport)?.label || p.sport || 'Sport'}
                    </div>
                  </div>
                  <span className="text-[11px] font-mono font-bold flex-shrink-0 px-2 py-1 rounded-md"
                    style={{ backgroundColor: 'rgba(34,197,94,0.15)', color: C.green }}>
                    Signé
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ═══ USER PROFILE VIEW (Supabase) ═══════════════════════════════════
// Overlay qui affiche un vrai profil utilisateur (athlète ou recruteur)
// avec ses vidéos publiées + boutons Contacter / Shortlist.
function UserProfileView({ profile: profileProp, currentUserId, isViewerRecruiter, shortlistStatus,
                           isFollowing, onFollow, onUnfollow, onLoadFollowCounts, onShowFollowList,
                           onClose, onContact, onAddToShortlist, onRemoveFromShortlist, onPlayVideo,
                           onReport, onLoadSignedPosts, onSelectProfile, onLoadSignedCount,
                           onShowSignedAthletes, onDeleteVideo, onPropose, proposalStatus,
                           onBlock, onUnblock }) {
  const [videos, setVideos] = useState([]);
  // Rangé avec l'id du profil concerné : au changement de profil, l'ancienne
  // valeur ne vaut plus rien, sans qu'un effet ait à la remettre à zéro.
  const [blocage, setBlocage] = useState(null);            // { id, bloque }
  const [confirmBlocage, setConfirmBlocage] = useState(false);
  const [blocageEnCours, setBlocageEnCours] = useState(false);
  const [loading, setLoading] = useState(true);
  const [counts, setCounts] = useState({ followers: 0, following: 0 });
  const [signedCount, setSignedCount] = useState(0);
  const [playingVideo, setPlayingVideo] = useState(null); // vidéo en lecture depuis le profil visité
  const [menuOuvert, setMenuOuvert] = useState(false);     // menu « ⋯ » : partager, signaler
  const [partageOuvert, setPartageOuvert] = useState(false);
  // Copie live du profil visité — patchée en temps réel via Realtime
  const [liveProfile, setLiveProfile] = useState(profileProp);
  // Se resynchronise dès que le profil reçu change (y compris quand openProfile
  // remplace l'objet partiel par le profil COMPLET avec le même id → bannière, bio…).
  useEffect(() => {
    if (!profileProp) return;
    setLiveProfile(prev =>
      (prev && prev.id === profileProp.id) ? { ...prev, ...profileProp } : profileProp
    );
  }, [profileProp]);
  useEffect(() => {
    if (!profileProp?.id) return;
    const channel = supabase
      .channel(`user-profile-${profileProp.id}`)
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles',
          filter: `id=eq.${profileProp.id}` },
        (payload) => {
          if (payload.new) setLiveProfile(prev => ({ ...prev, ...payload.new }));
        })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [profileProp?.id]);
  const profile = liveProfile || profileProp;

  useEffect(() => {
    if (!profile?.id) return;
    let cancel = false;
    setLoading(true);
    (async () => {
      const isRecruiter = !!profile.is_recruiter;
      const [vRes, c, sc] = await Promise.all([
        // Pas de vidéos pour les recruteurs (ils ne peuvent pas publier)
        isRecruiter
          ? Promise.resolve({ data: [] })
          : supabase.from('videos').select('*').eq('user_id', profile.id).not('video_url', 'is', null).order('created_at', { ascending: false }),
        onLoadFollowCounts ? onLoadFollowCounts(profile.id) : Promise.resolve({ followers: 0, following: 0 }),
        isRecruiter && onLoadSignedCount ? onLoadSignedCount(profile.id) : Promise.resolve(0),
      ]);
      if (cancel) return;
      if (vRes.error) console.error('Erreur chargement vidéos profil:', vRes.error);
      setVideos(vRes.data || []);
      setCounts(c);
      setSignedCount(sc);
      setLoading(false);
    })();
    return () => { cancel = true; };
  }, [profile?.id, isFollowing, blocage]); // recharge quand follow ou blocage change

  // Realtime : mettre à jour le compteur signés si une signing est confirmée
  useEffect(() => {
    if (!profile?.is_recruiter || !onLoadSignedCount) return;
    const channel = supabase
      .channel(`signed-count-${profile.id}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'shortlist',
          filter: `recruiter_id=eq.${profile.id}` },
        async () => {
          const sc = await onLoadSignedCount(profile.id);
          setSignedCount(sc);
        })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [profile?.id, profile?.is_recruiter]);

  // Realtime : recharger les compteurs followers/following en temps réel
  useEffect(() => {
    if (!profile?.id || !onLoadFollowCounts) return;
    const reload = async () => {
      const c = await onLoadFollowCounts(profile.id);
      setCounts(c);
    };
    const channel = supabase
      .channel(`follow-counts-${profile.id}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'follows',
          filter: `following_id=eq.${profile.id}` }, reload)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'follows',
          filter: `follower_id=eq.${profile.id}` }, reload)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [profile?.id]);

  // Ai-je bloqué ce compte ? La RLS ne montre que ses propres blocages :
  // qu'il m'ait bloqué, lui, reste invisible — c'est voulu.
  useEffect(() => {
    if (!profile?.id || !currentUserId || profile.id === currentUserId) return;
    let cancel = false;
    supabase.from('blocked_users').select('blocked_id')
      .eq('blocker_id', currentUserId).eq('blocked_id', profile.id).maybeSingle()
      .then(({ data }) => { if (!cancel) setBlocage({ id: profile.id, bloque: !!data }); });
    return () => { cancel = true; };
  }, [profile?.id, currentUserId]);
  const bloque = !!profile && blocage?.id === profile.id && blocage.bloque;

  const basculerBlocage = async () => {
    setBlocageEnCours(true);
    const ok = bloque ? await onUnblock?.(profile.id) : await onBlock?.(profile.id);
    setBlocageEnCours(false);
    setConfirmBlocage(false);
    if (ok) setBlocage({ id: profile.id, bloque: !bloque });
  };

  if (!profile) return null;
  const isOwn = profile.id === currentUserId;
  const isShortlisted = !!shortlistStatus;
  const STATUS_LABELS = {
    en_attente: 'Dans ma sélection',
    essai_en_cours: 'Essai en cours',
    essai_termine: 'Essai terminé',
    signe: 'Signé',
  };
  const canShortlist = isViewerRecruiter && !profile.is_recruiter && !isOwn;
  const canPropose = isViewerRecruiter && !profile.is_recruiter && !isObserverRole(profile) && !isOwn;

  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto slide-in-right"
      style={{ backgroundColor: C.bg }}>
      {/* Sans couverture, la bande ne réserve que la place des boutons fixes */}
      <BanniereProfil bannerUrl={profile.banner_url} hauteurSansImage={112} />

      {/* Bouton retour fixe en haut à gauche */}
      <button onClick={onClose}
        className="fixed top-12 left-4 z-[91] w-11 h-11 rounded-full flex items-center justify-center"
        style={{ backgroundColor: 'rgba(7,8,12,0.7)', backdropFilter: 'blur(10px)', border: `1px solid ${C.border}` }}>
        <ArrowLeft size={18} style={{ color: C.text }} />
      </button>

      {/* En haut à droite : Shortlist (recruteur regardant un athlète) et le
          menu « ⋯ » qui range partage et signalement. Le drapeau de
          signalement flottait seul au milieu du profil. */}
      {!isOwn && (
        <div className="fixed top-12 right-4 z-[91] flex items-center gap-2">
          {canShortlist && !bloque && (
            <button onClick={() => isShortlisted ? onRemoveFromShortlist?.(profile.id) : onAddToShortlist?.(profile.id)}
              className="px-4 h-11 rounded-full flex items-center gap-2"
              style={{
                backgroundColor: isShortlisted ? C.text : 'rgba(7,8,12,0.7)',
                backdropFilter: 'blur(10px)',
                border: `1px solid ${isShortlisted ? C.text : C.border}`,
                color: isShortlisted ? C.bg : C.text,
              }}>
              <Bookmark size={16} fill={isShortlisted ? C.bg : 'transparent'} strokeWidth={2.2} />
              <span className="text-sm font-semibold">
                {isShortlisted ? STATUS_LABELS[shortlistStatus] : 'Garder'}
              </span>
            </button>
          )}
          <button onClick={() => setMenuOuvert(true)} aria-label="Plus d'options"
            className="w-11 h-11 rounded-full flex items-center justify-center"
            style={{ backgroundColor: 'rgba(7,8,12,0.7)', backdropFilter: 'blur(10px)',
                     border: `1px solid ${C.border}`, color: C.text }}>
            <MoreVertical size={16} strokeWidth={2.4} />
          </button>
        </div>
      )}

      {/* Portail : ce profil est animé à l'ouverture, ce qui ferait de lui le
          repère des positions « fixed » de ses enfants. */}
      {menuOuvert && createPortal(
        <div className="fixed inset-0 z-[96] flex items-end fade-in"
          style={{ backgroundColor: 'rgba(0,0,0,0.55)' }} onClick={() => setMenuOuvert(false)}>
          <div className="w-full rounded-t-2xl p-4 pb-8" onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: C.surface, borderTop: `1px solid ${C.border}` }}>
            {PARTAGE_PROFIL_ACTIF && (
              <button onClick={() => { setMenuOuvert(false); setPartageOuvert(true); }}
                className="w-full flex items-center gap-3 py-3 text-sm font-semibold"
                style={{ color: C.text, borderBottom: `1px solid ${C.border}` }}>
                <Share2 size={16} strokeWidth={2.2} /> Partager ce profil
              </button>
            )}
            <button onClick={() => { setMenuOuvert(false); if (bloque) basculerBlocage(); else setConfirmBlocage(true); }}
              className="w-full flex items-center gap-3 py-3 text-sm font-semibold"
              style={{ color: C.text, borderBottom: `1px solid ${C.border}` }}>
              <Ban size={16} strokeWidth={2.2} /> {bloque ? 'Débloquer ce compte' : 'Bloquer ce compte'}
            </button>
            <button onClick={() => { setMenuOuvert(false); onReport?.('user', profile.id, profile.full_name); }}
              className="w-full flex items-center gap-3 py-3 text-sm font-semibold"
              style={{ color: C.red }}>
              <Flag size={16} strokeWidth={2.2} /> Signaler ce profil
            </button>
          </div>
        </div>,
        document.body,
      )}
      {confirmBlocage && createPortal(
        <div className="fixed inset-0 z-[96] flex items-end fade-in"
          style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}
          onClick={() => !blocageEnCours && setConfirmBlocage(false)}>
          <div className="w-full rounded-t-2xl p-5 pb-8" onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: C.surface, borderTop: `1px solid ${C.border}` }}>
            <p className="text-base font-extrabold mb-2" style={{ color: C.text }}>
              Bloquer {profile.full_name || 'ce compte'} ?
            </p>
            <p className="text-sm leading-relaxed mb-5" style={{ color: C.textDim }}>
              Ce compte ne pourra plus te suivre ni t'écrire, et vous ne verrez plus
              vos vidéos, commentaires et messages respectifs. Il n'en sera pas prévenu.
              Tu peux le débloquer à tout moment depuis Paramètres.
            </p>
            <button onClick={basculerBlocage} disabled={blocageEnCours}
              className="w-full py-3.5 rounded-xl text-sm font-extrabold mb-2 flex items-center justify-center gap-2"
              style={{ backgroundColor: C.red, color: '#fff', opacity: blocageEnCours ? 0.6 : 1 }}>
              {blocageEnCours ? <Loader2 size={16} className="animate-spin" /> : <Ban size={16} strokeWidth={2.4} />}
              Bloquer
            </button>
            <button onClick={() => setConfirmBlocage(false)} disabled={blocageEnCours}
              className="w-full py-3 rounded-xl text-sm font-semibold"
              style={{ color: C.text, border: `1px solid ${C.border}` }}>
              Annuler
            </button>
          </div>
        </div>,
        document.body,
      )}
      {partageOuvert && createPortal(
        <ShareProfileModal userProfile={profile} autrui onClose={() => setPartageOuvert(false)} />,
        document.body,
      )}

      {/* Ligne avatar + actions */}
      <div className="relative px-5 flex items-end justify-between" style={{ marginTop: profile.banner_url ? -48 : 0 }}>
        <AvatarProfil profile={profile} />

        {!isOwn && !bloque && (
          <button onClick={() => isFollowing ? onUnfollow?.(profile.id) : onFollow?.(profile.id)}
            className="px-5 h-11 rounded-full text-sm font-semibold"
            style={{ backgroundColor: isFollowing ? 'transparent' : C.surface, color: C.text, border: `1px solid ${isFollowing ? 'rgba(255,255,255,0.18)' : 'transparent'}` }}>
            {isFollowing ? 'Suivi' : 'Suivre'}
          </button>
        )}
      </div>

      <IdentiteProfil profile={profile} />

      <div className="px-5">
        {/* Sur le profil d'un athlète, ses abonnements n'aident pas à le
            recruter : on n'affiche que ses abonnés et ses vidéos. */}
        <CompteursProfil items={profile.is_recruiter ? [
          { n: counts.following, un: 'abonnement', plusieurs: 'abonnements', onClick: () => onShowFollowList?.(profile.id, 'following') },
          { n: counts.followers, un: 'abonné', plusieurs: 'abonnés', onClick: () => onShowFollowList?.(profile.id, 'followers') },
          { n: signedCount, un: 'signé', plusieurs: 'signés', onClick: () => onShowSignedAthletes?.(profile.id) },
        ] : [
          { n: counts.followers, un: 'abonné', plusieurs: 'abonnés', onClick: () => onShowFollowList?.(profile.id, 'followers') },
          { n: videos.length, un: 'vidéo', plusieurs: 'vidéos' },
        ]} />
      </div>

      {/* L'action de l'écran : entrer en contact */}
      {!isOwn && !bloque && (
        <div className="px-5 mt-6 flex gap-2.5">
          <button onClick={onContact} className="gold-tap flex-1 h-14 rounded-full text-base font-bold flex items-center justify-center gap-2"
            style={{ backgroundColor: C.text, color: C.bg }}>
            <MessageCircle size={18} strokeWidth={2.3} /> {profile.is_recruiter ? 'Écrire' : 'Contacter'}
          </button>
          {canPropose && !proposalStatus && (
            <button onClick={() => onPropose?.(profile)} className="gold-tap flex-1 h-14 rounded-full text-base font-bold"
              style={{ backgroundColor: C.surface, color: C.text }}>
              Proposer un essai
            </button>
          )}
        </div>
      )}
      {canPropose && !bloque && proposalStatus && (
        <p className="px-5 mt-3 text-sm" style={{ color: proposalStatus === 'accepted' ? C.green : C.textDim }}>
          {proposalStatus === 'accepted' ? 'Proposition acceptée' : proposalStatus === 'refused' ? 'Proposition refusée' : 'Proposition envoyée, en attente de réponse'}
        </p>
      )}

      {/* Liens externes — recruteurs uniquement (les athlètes n'en affichent pas) */}
      {profile.is_recruiter && profile.social_links && Object.keys(profile.social_links).length > 0 && (
        <div className="px-4 mt-3">
          <SocialLinksDisplay links={profile.social_links} />
        </div>
      )}

      <div className="h-4" />

      {/* Critères de recrutement (recruteurs visités uniquement) */}
      {profile.is_recruiter && (
        <div className="px-4">
          <CarteCriteres profile={profile} />
        </div>
      )}

      {/* Galerie signatures (uniquement si recruteur) */}
      {profile.is_recruiter && (
        <div className="px-4 mb-6">
          <SignedPostsGallery
            recruiterId={profile.id}
            currentUserId={currentUserId}
            onLoad={onLoadSignedPosts}
            onDelete={() => Promise.resolve({})}
            onAdd={null}
            onSelectAthlete={onSelectProfile} />
        </div>
      )}

      {bloque && (
        <div className="px-5 pb-32">
          <div className="rounded-2xl p-5 text-center"
            style={{ backgroundColor: C.surface }}>
            <Ban size={22} strokeWidth={2.2} className="mx-auto mb-2" style={{ color: C.textDim }} />
            <p className="text-sm font-bold mb-1" style={{ color: C.text }}>Tu as bloqué ce compte</p>
            <p className="text-xs mb-4" style={{ color: C.textDim }}>
              Ses vidéos et ses messages ne te sont plus montrés.
            </p>
            <button onClick={basculerBlocage} disabled={blocageEnCours}
              className="px-5 py-2.5 rounded-full text-sm font-bold"
              style={{ color: C.text, border: `1px solid ${C.border}`, opacity: blocageEnCours ? 0.6 : 1 }}>
              Débloquer
            </button>
          </div>
        </div>
      )}

      {/* Liste des vidéos (athlètes uniquement — recruteurs et observateurs ne publient pas) */}
      <div className="px-5 pb-32"
        style={{ display: (profile.is_recruiter || isObserverRole(profile) || bloque) ? 'none' : undefined }}>
        <GalerieVideos videos={videos} loading={loading} onPlay={setPlayingVideo}
          onDelete={isOwn ? onDeleteVideo : null}
          vide="Aucune vidéo publiée pour l'instant." />
      </div>

      {playingVideo && (
        <LecteurVideo video={playingVideo} onClose={() => setPlayingVideo(null)} />
      )}
    </div>
  );
}


// ─── Helper : upload image vers Supabase Storage ────────────────
// Redimensionne + compresse une image côté client avant upload.
// Évite d'envoyer des photos de 5 Mo : on borne la largeur et on ré-encode en JPEG.
// maxW : largeur max (avatars ~512, bannières ~1280). quality : 0..1.
async function compressImage(file, maxW, quality = 0.82) {
  // Les GIF/SVG ne sont pas re-compressés (animation / vectoriel)
  if (!file.type.startsWith('image/') || /gif|svg/.test(file.type)) return file;
  try {
    const dataUrl = await new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result);
      fr.onerror = reject;
      fr.readAsDataURL(file);
    });
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = dataUrl;
    });
    const scale = Math.min(1, maxW / (img.width || maxW));
    // Si déjà petite ET légère (<300 Ko), on garde l'original
    if (scale >= 1 && file.size < 300 * 1024) return file;
    const w = Math.round((img.width || maxW) * scale);
    const h = Math.round((img.height || maxW) * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob) return file;
    // Si la compression n'a rien gagné, on garde l'original
    if (blob.size >= file.size) return file;
    return new File([blob], (file.name || 'image').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file; // en cas d'échec, on retombe sur le fichier original
  }
}

async function uploadImage(file, bucket, userId) {
  if (!file || !userId) return { error: 'Fichier ou utilisateur manquant' };
  // Compression adaptée au type de visuel
  const maxW = bucket === 'banners' ? 1280 : 512;
  const compressed = await compressImage(file, maxW, 0.82);
  const ext = (compressed.name.split('.').pop() || 'jpg').toLowerCase();
  const path = `${userId}/${Date.now()}.${ext}`;
  const { error: upErr } = await supabase.storage.from(bucket)
    .upload(path, compressed, { cacheControl: '3600', upsert: false, contentType: compressed.type });
  if (upErr) return { error: upErr.message };
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return { url: data.publicUrl, path };
}

// ═══ PROFIL EDITOR (modale) ═════════════════════════════════════
// Affichage des liens externes (réseaux sociaux + apps fitness)
function SocialLinksDisplay({ links }) {
  if (!links || Object.keys(links).length === 0) return null;
  const items = SOCIAL_LINK_PLATFORMS.filter(p => links[p.key] && String(links[p.key]).trim());
  if (items.length === 0) return null;
  return (
    <div className="rounded-xl p-3 mb-4" style={{ backgroundColor: C.surface }}>
      <div className="text-[11px] font-mono tracking-widest mb-2" style={{ color: C.textDim }}>Liens</div>
      <div className="flex flex-wrap gap-2">
        {items.map(p => {
          const url = String(links[p.key]).trim();
          const href = /^https?:\/\//i.test(url) ? url : 'https://' + url;
          return (
            <a key={p.key} href={href} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
              style={{ backgroundColor: C.bg, color: C.text, border: `1px solid ${C.border}` }}>
              <span className="text-base">{p.icon}</span>
              <span>{p.label}</span>
            </a>
          );
        })}
      </div>
    </div>
  );
}

// ─── PARTAGE PROFIL (QR + lien) ──────────────────────────────────
// Modal simple : QR code + lien copiable (sans partage via réseaux sociaux).
// Le partage de profil produit un lien vers le site (yatsai.app/u/…). Tant
// que l'application n'existe que sur téléphone, sans site, ce lien ne mène
// nulle part : les boutons sont masqués. Passer à true le jour où le site
// existe.
const PARTAGE_PROFIL_ACTIF = false;

function ShareProfileModal({ userProfile, onClose, autrui = false }) {
  const profileUrl = `https://yatsai.app/u/${userProfile?.id || ''}`;
  const [copied, setCopied] = useState(false);
  const [QRComp, setQRComp] = useState(null);

  useEffect(() => {
    let cancel = false;
    import('qrcode.react').then(mod => {
      if (!cancel) setQRComp(() => mod.QRCodeSVG || mod.default);
    });
    return () => { cancel = true; };
  }, []);

  const copyLink = async () => {
    try { await navigator.clipboard.writeText(profileUrl); }
    catch {
      const ta = document.createElement('textarea');
      ta.value = profileUrl;
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch {}
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-end" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
      onClick={onClose}>
      <div className="w-full rounded-t-2xl flex flex-col"
        style={{ backgroundColor: C.bg, maxHeight: '90dvh', border: `1px solid ${C.border}` }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: C.border }}>
          <div className="flex items-center gap-2">
            <Share2 size={16} style={{ color: C.textDim }} />
            <div className="text-base font-extrabold" style={{ color: C.text }}>
              {autrui ? 'Partager ce profil' : 'Partager mon compte'}
            </div>
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-full flex items-center justify-center"
            style={{ backgroundColor: C.surface }}>
            <X size={16} style={{ color: C.text }} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-5">
          {/* QR Code */}
          <div className="rounded-xl p-5 flex flex-col items-center"
            style={{ backgroundColor: '#FFFFFF' }}>
            {QRComp ? (
              <QRComp value={profileUrl} size={220} bgColor="#FFFFFF" fgColor="#080F20" level="M" />
            ) : (
              <div className="w-[220px] h-[220px] flex items-center justify-center">
                <Loader2 size={20} className="animate-spin" style={{ color: C.bg }} />
              </div>
            )}
            <p className="text-xs mt-3 text-center font-semibold" style={{ color: C.bg }}>
              {autrui ? 'Scanne pour ouvrir ce profil' : 'Scanne pour ouvrir mon profil'}
            </p>
          </div>

          {/* Lien à copier */}
          <div>
            <div className="text-[11px] font-mono tracking-widest mb-2" style={{ color: C.textDim }}>
              LIEN DE MON PROFIL
            </div>
            <div className="flex gap-2">
              <input type="text" readOnly value={profileUrl}
                onFocus={(e) => e.target.select()}
                className="flex-1 px-3 py-2.5 rounded-lg text-xs outline-none font-mono"
                style={{ backgroundColor: C.surface, color: C.textDim, border: `1px solid ${C.borderGold}` }} />
              <button onClick={copyLink}
                className="px-4 py-2.5 rounded-lg text-xs font-bold flex items-center gap-1"
                style={{ backgroundColor: copied ? C.green : C.gold, color: C.bg }}>
                {copied ? 'Copié' : 'Copier'}
              </button>
            </div>
            {!autrui && (
              <p className="text-[11px] mt-2" style={{ color: C.textMute }}>
                Tu peux coller ce lien dans ta bio Instagram, TikTok, ton message WhatsApp, etc.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Définitions des liens externes ────────────────────────────
const SOCIAL_LINK_PLATFORMS = [
  { key: 'linkedin',  label: 'LinkedIn',          icon: 'in', placeholder: 'https://linkedin.com/in/…' },
  { key: 'youtube',   label: 'YouTube',           icon: '▶',  placeholder: 'https://youtube.com/@…' },
  { key: 'instagram', label: 'Instagram',         icon: '📷', placeholder: 'https://instagram.com/…' },
  { key: 'tiktok',    label: 'TikTok',            icon: '🎵', placeholder: 'https://tiktok.com/@…' },
  { key: 'x',         label: 'X (Twitter)',       icon: '𝕏',  placeholder: 'https://x.com/…' },
  { key: 'facebook',  label: 'Facebook',          icon: 'ⓕ',  placeholder: 'https://facebook.com/…' },
  { key: 'snapchat',  label: 'Snapchat',          icon: '👻', placeholder: 'snap username ou lien' },
  { key: 'whatsapp',  label: 'WhatsApp',          icon: '💬', placeholder: 'https://wa.me/336…' },
  { key: 'telegram',  label: 'Telegram',          icon: '✈️', placeholder: 'https://t.me/…' },
  { key: 'twitch',    label: 'Twitch',            icon: '🎮', placeholder: 'https://twitch.tv/…' },
  { key: 'strava',    label: 'Strava',            icon: '🏃', placeholder: 'https://strava.com/athletes/…' },
  { key: 'nike',      label: 'Nike Training',     icon: '✔️', placeholder: 'Lien partagé Nike' },
  { key: 'freeletics',label: 'Freeletics',        icon: '🔥', placeholder: 'Lien partagé Freeletics' },
  { key: 'adidas',    label: 'Adidas Running',    icon: '🏅', placeholder: 'Lien partagé Adidas Running' },
  { key: 'fiton',     label: 'FitOn',             icon: '💪', placeholder: 'Lien partagé FitOn' },
];

// ─── Rappel "début de saison" inline dans le profil (août → 15 septembre)
function ProfileSeasonReminder({ userProfile, onEdit }) {
  if (!userProfile) return null;
  // N'apparaît que dans la fenêtre temporelle ET si season_start_month n'a pas
  // été défini par l'utilisateur (valeur par défaut = null après refonte).
  if (!isSeasonReminderWindow()) return null;
  if (userProfile.season_start_month) return null;
  const season = currentSeasonLabel(9);
  return (
    <div className="mx-4 mb-3 rounded-xl p-3 flex items-start gap-2 fade-in"
      style={{ backgroundColor: 'rgba(255,219,122,0.1)', border: `1px solid ${C.borderGold}` }}>
      <Calendar size={15} strokeWidth={2.2} className="flex-shrink-0" style={{ color: C.textDim }} />
      <div className="flex-1 min-w-0">
        <div className="text-xs font-extrabold mb-0.5" style={{ color: C.text }}>
          Saison {season} : pense à confirmer ta rentrée
        </div>
        <p className="text-[11px] leading-relaxed" style={{ color: C.textDim }}>
          Précise ton <strong style={{ color: C.text }}>club actuel</strong>,
          ta <strong style={{ color: C.text }}>localisation</strong> et le
          <strong style={{ color: C.text }}> mois de début</strong> de ta saison pour
          que les catégories d'âge soient à jour.
        </p>
        <button onClick={onEdit}
          className="mt-2 px-3 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5"
          style={{ backgroundColor: C.text, color: C.bg }}>
          <Edit3 size={11} strokeWidth={2.6} />
          Mettre à jour
        </button>
      </div>
    </div>
  );
}

// ─── Section sécurité du compte (changement email / mot de passe) ──
function AccountSecuritySection() {
  const [currentEmail, setCurrentEmail] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [emailStatus, setEmailStatus] = useState(null); // 'idle' | 'pending' | 'sent' | 'error'
  const [emailMsg, setEmailMsg] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwStatus, setPwStatus] = useState(null);
  const [pwMsg, setPwMsg] = useState('');

  useEffect(() => {
    let cancel = false;
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (!cancel) setCurrentEmail(data?.user?.email || '');
    })();
    return () => { cancel = true; };
  }, []);

  const handleChangeEmail = async () => {
    setEmailStatus('pending'); setEmailMsg('');
    if (!newEmail.trim() || !newEmail.includes('@')) {
      setEmailStatus('error'); setEmailMsg('Email invalide'); return;
    }
    const { error } = await supabase.auth.updateUser({ email: newEmail.trim() });
    if (error) {
      setEmailStatus('error'); setEmailMsg(error.message); return;
    }
    setEmailStatus('sent');
    setEmailMsg('Vérifie ta boîte mail (nouvelle ET ancienne adresse) pour confirmer.');
    setNewEmail('');
  };

  const handleChangePassword = async () => {
    setPwStatus('pending'); setPwMsg('');
    if (newPassword.length < 6) {
      setPwStatus('error'); setPwMsg('6 caractères minimum'); return;
    }
    if (newPassword !== confirmPassword) {
      setPwStatus('error'); setPwMsg('Les mots de passe ne correspondent pas'); return;
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      setPwStatus('error'); setPwMsg(error.message); return;
    }
    setPwStatus('sent');
    setPwMsg('Mot de passe mis à jour');
    setNewPassword(''); setConfirmPassword('');
  };

  return (
    <div className="space-y-3">
      {/* Email actuel */}
      <div>
        <label className="text-[11px] font-semibold mb-1.5 block" style={{ color: C.textDim }}>
          Email actuel
        </label>
        <input type="email" value={currentEmail} readOnly disabled
          className="w-full px-3 py-2.5 rounded-lg text-xs outline-none cursor-not-allowed"
          style={{ backgroundColor: 'rgba(18,20,27,0.6)', color: C.textDim, border: `1px solid ${C.border}` }} />
      </div>

      {/* Changement email */}
      <div>
        <label className="text-[11px] font-semibold mb-1.5 block" style={{ color: C.textDim }}>
          Changer mon email
        </label>
        <div className="flex gap-2">
          <input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)}
            placeholder="nouveau@email.com"
            className="flex-1 px-3 py-2.5 rounded-lg text-xs outline-none"
            style={{ backgroundColor: C.surface, color: C.text }} />
          <button onClick={handleChangeEmail} disabled={emailStatus === 'pending' || !newEmail.trim()}
            className="px-3 py-2.5 rounded-lg text-xs font-bold"
            style={{
              backgroundColor: C.surface2, color: C.text,
              opacity: emailStatus === 'pending' || !newEmail.trim() ? 0.5 : 1,
            }}>
            {emailStatus === 'pending' ? '...' : 'Changer'}
          </button>
        </div>
        {emailMsg && (
          <p className="text-[11px] mt-1"
            style={{ color: emailStatus === 'error' ? C.red : C.green }}>{emailMsg}</p>
        )}
      </div>

      {/* Changement mot de passe */}
      <div>
        <label className="text-[11px] font-semibold mb-1.5 block" style={{ color: C.textDim }}>
          Nouveau mot de passe
        </label>
        <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)}
          placeholder="Min. 6 caractères"
          className="w-full px-3 py-2.5 rounded-lg text-xs outline-none mb-2"
          style={{ backgroundColor: C.surface, color: C.text }} />
        <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Confirmer le nouveau mot de passe"
          className="w-full px-3 py-2.5 rounded-lg text-xs outline-none"
          style={{ backgroundColor: C.surface, color: C.text }} />
        <button onClick={handleChangePassword} disabled={pwStatus === 'pending' || !newPassword || !confirmPassword}
          className="w-full mt-2 py-2.5 rounded-lg text-xs font-bold"
          style={{
            backgroundColor: C.surface2, color: C.text,
            opacity: pwStatus === 'pending' || !newPassword ? 0.5 : 1,
          }}>
          {pwStatus === 'pending' ? '...' : 'Changer le mot de passe'}
        </button>
        {pwMsg && (
          <p className="text-[11px] mt-1"
            style={{ color: pwStatus === 'error' ? C.red : C.green }}>{pwMsg}</p>
        )}
      </div>
    </div>
  );
}

// ─── Choix sélectionnables ────────────────────────────────────────
// Un choix coché se voit au premier coup d'œil : plein et blanc. Non coché :
// un simple contour gris. Avant, coché et non coché ne différaient que d'une
// teinte dorée — six niveaux cochés ou aucun, on ne voyait pas la différence.
const styleChoix = (actif) => ({
  backgroundColor: actif ? C.text : 'transparent',
  color: actif ? C.bg : C.textDim,
  border: `1px solid ${actif ? C.text : C.border}`,
});
// Variante pour les choix qui portent une description : un fond blanc la
// rendrait illisible, on éclaircit le fond et on souligne le contour.
const styleCarteChoix = (actif) => ({
  backgroundColor: actif ? C.surface2 : 'transparent',
  color: C.text,
  border: `1.5px solid ${actif ? C.text : C.border}`,
});

function ProfileEditor({ userProfile, isRecruiter, onClose, onSave }) {
  // Rôle réel (3 valeurs) pour adapter les champs affichés
  const editorRole = getUserRole(userProfile);
  const isObserverEditor = editorRole === 'observer';
  const isAthleteEditor = editorRole === 'athlete';
  // Champs NON modifiables après inscription : full_name, birthdate
  const fullName = userProfile?.full_name || ''; // lecture seule
  const birthdate = userProfile?.birthdate || ''; // lecture seule
  const computedAge = computeAge(birthdate);
  // Champs modifiables
  // sport : défini à l'inscription, non modifiable après coup
  const refs = useReferentiels();
  const postesDuSport = refs.postesParSport[userProfile?.sport] ?? [];
  // Les profils créés avant les référentiels portent un poste en texte
  // libre. On tente de le rattacher au référentiel par son libellé : la
  // plupart correspondent, et le profil devient alors filtrable sans que
  // son propriétaire ait rien à faire.
  const posteRattache = useMemo(() => {
    if (userProfile?.position_id) return userProfile.position_id;
    const libelle = normaliserPoste(userProfile?.position);
    if (!libelle) return null;
    return postesDuSport.find(o => normaliserPoste(o.label) === libelle)?.id ?? null;
  }, [userProfile?.position_id, userProfile?.position, postesDuSport]);
  const [positionId, setPositionId] = useState(null);
  // `posteRattache` n'est connu qu'une fois les référentiels chargés ;
  // tant que l'utilisateur n'a rien choisi, c'est lui qui s'affiche.
  const [posteTouche, setPosteTouche] = useState(false);
  const posteCourant = posteTouche ? positionId : posteRattache;
  // Texte libre qu'aucun poste du référentiel ne recouvre : on le montre
  // plutôt que de le faire disparaître en silence.
  const posteHeriteNonRattache = (!posteRattache && userProfile?.position) ? userProfile.position : null;
  const [club, setClub] = useState(userProfile?.club || '');
  const [organization, setOrganization] = useState(userProfile?.organization || '');
  const [bio, setBio] = useState(userProfile?.bio || '');
  const [country, setCountry] = useState(userProfile?.country || '');
  const [region, setRegion] = useState(userProfile?.region || '');
  const [city, setCity] = useState(userProfile?.city || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [username, setUsername] = useState(userProfile?.username || '');
  const [seasonStartMonth, setSeasonStartMonth] = useState(userProfile?.season_start_month || 9);
  // genre et nationalité : définis à l'inscription, non modifiables après coup
  const [hasClubLocal, setHasClubLocal] = useState(
    userProfile?.has_club === true ? true : userProfile?.has_club === false ? false : null
  );
  const [level, setLevel] = useState(userProfile?.level || '');
  // Preuve de niveau (pour young_pro / senior_pro)
  const [levelProofFile, setLevelProofFile] = useState(null);
  const initialProofStatus = userProfile?.level_proof_status || 'none';
  const initialLevel = userProfile?.level || '';
  const proofInputRef = useRef(null);
  // Recruteur — critères de recrutement
  const [recruitingGender, setRecruitingGender] = useState(userProfile?.recruiting_gender || 'all');
  const [recruitingLevels, setRecruitingLevels] = useState(userProfile?.recruiting_levels || []);
  const [recruitingAgeMin, setRecruitingAgeMin] = useState(userProfile?.recruiting_age_min ?? '');
  const [recruitingAgeMax, setRecruitingAgeMax] = useState(userProfile?.recruiting_age_max ?? '');
  const [avatarUrl, setAvatarUrl] = useState(userProfile?.avatar_url || null);
  const [bannerUrl, setBannerUrl] = useState(userProfile?.banner_url || null);
  // Liens externes (réseaux sociaux + apps fitness)
  const [socialLinks, setSocialLinks] = useState(userProfile?.social_links || {});
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const avatarInputRef = useRef(null);
  const bannerInputRef = useRef(null);

  const handlePickAvatar = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(''); setUploadingAvatar(true);
    const { url, error: err } = await uploadImage(file, 'avatars', userProfile.id);
    setUploadingAvatar(false);
    if (err) { setError('Avatar : ' + err); return; }
    setAvatarUrl(url);
  };

  const handlePickBanner = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(''); setUploadingBanner(true);
    const { url, error: err } = await uploadImage(file, 'banners', userProfile.id);
    setUploadingBanner(false);
    if (err) { setError('Bannière : ' + err); return; }
    setBannerUrl(url);
  };

  const handleSave = async () => {
    setError(''); setSaving(true);
    const updates = {
      // full_name et birthdate sont volontairement omis (non modifiables).
      // L'âge est recalculé en cache à partir de birthdate. Il part dans
      // `age_private` : la colonne `age` est générée par la base, qui la
      // masque quand « masquer mon âge » est actif.
      age_private: computedAge,
      // sport non modifiable (défini à l'inscription)
      // Le poste est un identifiant de référentiel ; le libellé texte est
      // rempli par le trigger profiles_sync_position_label. On n'envoie
      // `position` que pour effacer un ancien texte libre dont
      // l'utilisateur vient explicitement de vider la liste.
      position_id: posteCourant || null,
      ...((posteTouche && !positionId) ? { position: null } : {}),
      club: isRecruiter ? null : (club.trim() || null),
      organization: isRecruiter ? (organization.trim() || null) : null,
      bio: bio.trim() || null,
      // Même principe que l'âge : la localisation saisie va dans les
      // colonnes sources, et la base publie une version masquée quand
      // « masquer ma localisation » est actif.
      country_private: country.trim() || null,
      region_private: region.trim() || null,
      city_private: city.trim() || null,
      phone: phone.trim() || null,
      username: username.trim() || null,
      season_start_month: seasonStartMonth,
      avatar_url: avatarUrl,
      banner_url: bannerUrl,
      social_links: socialLinks,
    };
    if (!isRecruiter) {
      // genre et nationalité non modifiables (définis à l'inscription)
      updates.has_club = hasClubLocal === true ? true : hasClubLocal === false ? false : null;
      // Cohérence : si pas en club -> level=no_club, sinon le niveau choisi
      updates.club = (hasClubLocal === true && club.trim()) ? club.trim() : null;
      // Le niveau est conservé tel que choisi par l'athlète, qu'il soit en club ou non.
      updates.level = level || null;
      // ─── Gestion preuve niveau ───
      const newNeedsProof = levelRequiresProof(level);
      if (!newNeedsProof) {
        // Niveau qui ne nécessite pas de preuve → statut neutralisé
        updates.level_proof_status = 'none';
      } else if (levelProofFile) {
        // Nouvelle preuve fournie → on l'uploade et on passe en pending
        try {
          const ext = (levelProofFile.name.split('.').pop() || 'jpg').toLowerCase();
          const safeExt = ['jpg', 'jpeg', 'png', 'webp', 'pdf'].includes(ext) ? ext : 'jpg';
          const path = `${userProfile.id}/${Date.now()}.${safeExt}`;
          const { error: upErr } = await supabase.storage
            .from('level-proofs')
            .upload(path, levelProofFile, { cacheControl: '3600', upsert: false, contentType: levelProofFile.type });
          if (upErr) {
            setError('Upload preuve : ' + upErr.message);
            setSaving(false);
            return;
          }
          updates.level_proof_url = path;
          updates.level_proof_status = 'pending';
        } catch (e) {
          setError('Erreur preuve : ' + (e?.message || 'inconnue'));
          setSaving(false);
          return;
        }
      } else if (level !== initialLevel) {
        // L'athlète a changé pour un niveau exigeant une preuve sans en fournir une
        setError(`Joins une preuve pour le niveau ${LEVEL_LABELS[level]?.label || level}.`);
        setSaving(false);
        return;
      }
      // Sinon : niveau inchangé et preuve déjà présente → on n'écrase rien
    } else {
      // Recruteur : critères de recrutement (genre/nationalité non modifiables)
      updates.recruiting_gender = recruitingGender || null;
      updates.recruiting_levels = recruitingLevels || [];
      updates.recruiting_age_min = recruitingAgeMin === '' ? null : Number(recruitingAgeMin);
      updates.recruiting_age_max = recruitingAgeMax === '' ? null : Number(recruitingAgeMax);
    }
    const { error: err } = await onSave(updates);
    setSaving(false);
    if (err) setError(err); else onClose();
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end" style={{ backgroundColor: 'rgba(0,0,0,0.6)' }}
      onClick={onClose}>
      <div className="w-full rounded-t-2xl flex flex-col"
        style={{ backgroundColor: C.bg, height: '90dvh', border: `1px solid ${C.border}` }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b"
          style={{ borderColor: C.border }}>
          <div className="text-base font-extrabold" style={{ color: C.text }}>Modifier mon profil</div>
          <button onClick={onClose} className="w-9 h-9 rounded-full flex items-center justify-center"
            style={{ backgroundColor: C.surface }}>
            <X size={16} style={{ color: C.text }} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {/* Bannière + Avatar (zone hero) */}
          <div>
            <div className="relative rounded-xl overflow-hidden"
              style={{ height: 120, backgroundColor: C.surface2 }}>
              {bannerUrl ? (
                <img loading="lazy" decoding="async" src={bannerUrl} alt="Bannière" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center"
                  style={{ background: `linear-gradient(135deg, ${C.surface} 0%, ${C.surface2} 100%)` }}>
                  <span className="text-xs" style={{ color: C.textMute }}>Aucune bannière</span>
                </div>
              )}
              {/* Boutons changer / supprimer bannière */}
              <div className="absolute top-2 right-2 flex gap-1">
                <button type="button" onClick={() => bannerInputRef.current?.click()} disabled={uploadingBanner}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1"
                  style={{ backgroundColor: 'rgba(7,8,12,0.85)', color: C.textDim, backdropFilter: 'blur(10px)' }}>
                  {uploadingBanner ? <Loader2 size={11} className="animate-spin" /> : <Camera size={11} />}
                  {bannerUrl ? 'Changer' : 'Ajouter'}
                </button>
                {bannerUrl && (
                  <button type="button" onClick={() => setBannerUrl(null)}
                    className="w-7 h-7 rounded-lg flex items-center justify-center"
                    style={{ backgroundColor: 'rgba(7,8,12,0.85)', color: C.red }}>
                    <X size={12} />
                  </button>
                )}
              </div>
              <input ref={bannerInputRef} type="file" accept="image/*" hidden onChange={handlePickBanner} />
            </div>

            {/* Avatar EN DEHORS du wrapper qui clippe — chevauche par marge négative */}
            <div className="px-4 pb-2" style={{ marginTop: -40 }}>
              <div className="relative inline-block">
                <div className="w-20 h-20 rounded-full overflow-hidden"
                  style={{ backgroundColor: C.surface, border: `3px solid ${C.bg}` }}>
                  {avatarUrl ? (
                    <img loading="lazy" decoding="async" src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-2xl font-extrabold"
                      style={{ color: C.textDim }}>
                      {(fullName || '?').charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <button type="button" onClick={() => avatarInputRef.current?.click()} disabled={uploadingAvatar}
                  aria-label="Changer la photo de profil"
                  className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full flex items-center justify-center"
                  style={{ backgroundColor: C.text, color: C.bg, border: `2px solid ${C.bg}` }}>
                  {uploadingAvatar ? <Loader2 size={11} className="animate-spin" /> : <Camera size={12} strokeWidth={2.6} />}
                </button>
                <input ref={avatarInputRef} type="file" accept="image/*" hidden onChange={handlePickAvatar} />
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold mb-2 block" style={{ color: C.textDim }}>
              Nom complet <span style={{ color: C.textDim }}>· non modifiable</span>
            </label>
            <input type="text" value={fullName} readOnly disabled
              className="w-full px-4 py-3 rounded-xl text-sm outline-none cursor-not-allowed"
              style={{ backgroundColor: 'rgba(18,20,27,0.6)', color: C.textDim, border: `1px solid ${C.border}` }} />
          </div>

          <div>
            <label className="text-xs font-semibold mb-2 block" style={{ color: C.textDim }}>
              Date de naissance <span style={{ color: C.textDim }}>· non modifiable</span>
            </label>
            <input type="date" value={birthdate} readOnly disabled
              className="w-full px-4 py-3 rounded-xl text-sm outline-none cursor-not-allowed"
              style={{ backgroundColor: 'rgba(18,20,27,0.6)', color: C.textDim, border: `1px solid ${C.border}`, colorScheme: 'dark' }} />
            {computedAge !== null && (
              <p className="text-[11px] mt-1.5" style={{ color: C.textDim }}>
                Âge actuel : {computedAge} ans (mis à jour automatiquement)
              </p>
            )}
          </div>

          {/* Téléphone (modifiable) */}
          <div>
            <label className="text-xs font-semibold mb-2 block" style={{ color: C.textDim }}>Téléphone</label>
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)}
              placeholder="+33 6 12 34 56 78" maxLength={20}
              className="w-full px-4 py-3 rounded-xl text-sm outline-none"
              style={{ backgroundColor: C.surface, color: C.text }} />
          </div>

          {/* Nom d'utilisateur (modifiable) */}
          <div>
            <label className="text-xs font-semibold mb-2 block" style={{ color: C.textDim }}>Nom d'utilisateur</label>
            <input type="text" value={username} onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
              placeholder="ton_pseudo" maxLength={30}
              className="w-full px-4 py-3 rounded-xl text-sm outline-none"
              style={{ backgroundColor: C.surface, color: C.text }} />
            <p className="text-[11px] mt-1" style={{ color: C.textMute }}>
              Lettres minuscules, chiffres et _ uniquement
            </p>
          </div>

          {/* Début de saison sportive — athlètes uniquement (catégories d'âge U17/U18…) */}
          {isAthleteEditor && (
            <div>
              <LibelleChamp icon={Calendar}>Début de la saison sportive</LibelleChamp>
              <select value={seasonStartMonth} onChange={(e) => setSeasonStartMonth(Number(e.target.value))}
                className="w-full px-4 py-3 rounded-xl text-sm outline-none"
                style={{ backgroundColor: C.surface, color: C.text }}>
                <option value={8}>Août</option>
                <option value={9}>Septembre</option>
              </select>
              <p className="text-[11px] mt-1" style={{ color: C.textMute }}>
                Sert à calculer ta catégorie d'âge (U17, U18…) par rapport à la saison
              </p>
            </div>
          )}

          {/* Sport : défini à l'inscription, non modifiable ici */}

          {/* Poste sur le terrain — athlètes uniquement */}
          {isAthleteEditor && (
            <div>
              <ChampSelect
                label="Poste sur le terrain"
                value={posteCourant}
                onChange={(id) => { setPosteTouche(true); setPositionId(id); }}
                options={postesDuSport}
                placeholder={postesDuSport.length ? 'Choisir un poste' : 'Aucun poste pour ce sport'}
                disabled={!postesDuSport.length} />
              {posteHeriteNonRattache && !posteTouche && (
                <p className="text-[11px] mt-1" style={{ color: C.textMute }}>
                  Poste actuellement enregistré : « {posteHeriteNonRattache} ». Il ne fait
                  partie d'aucune liste officielle, donc les recruteurs ne te trouvent pas
                  en filtrant par poste. Choisis l'équivalent ci-dessus pour y remédier.
                </p>
              )}
            </div>
          )}

          {isRecruiter ? (
            <>
              {/* Genre et nationalité : définis à l'inscription, non modifiables ici */}

              <div>
                <label className="text-xs font-semibold mb-2 block" style={{ color: C.textDim }}>Organisation</label>
                <input type="text" value={organization} onChange={(e) => setOrganization(e.target.value)}
                  placeholder="Ex : Paris Saint-Germain" maxLength={80}
                  className="w-full px-4 py-3 rounded-xl text-sm outline-none"
                  style={{ backgroundColor: C.surface, color: C.text }} />
              </div>

              {/* Critères de recrutement */}
              <div className="pt-2">
                <div className="text-base font-extrabold flex items-center gap-2" style={{ color: C.text }}>
                  <Target size={16} strokeWidth={2.4} /> Ce que je recherche
                </div>
                <p className="text-xs mt-0.5" style={{ color: C.textDim }}>
                  Affiché sur ton profil, et utilisé pour te proposer des athlètes.
                </p>
              </div>

              <div>
                <label className="text-xs font-semibold mb-2 block" style={{ color: C.textDim }}>
                  Genre
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: 'all', label: 'Tous' },
                    { id: 'M',   label: 'Hommes' },
                    { id: 'F',   label: 'Femmes' },
                    { id: 'O',   label: 'Autre' },
                  ].map(opt => {
                    const active = recruitingGender === opt.id;
                    return (
                      <button key={opt.id} type="button" onClick={() => setRecruitingGender(opt.id)}
                        aria-pressed={active}
                        className="py-2.5 rounded-xl text-xs font-semibold"
                        style={styleChoix(active)}>
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold mb-2 block" style={{ color: C.textDim }}>
                  Niveaux
                  <span className="font-normal ml-1.5" style={{ color: C.textMute }}>plusieurs possibles</span>
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'amateur',         label: 'Amateur' },
                    { id: 'young_pro',       label: 'Young Pro' },
                    { id: 'senior_amateur',  label: 'Senior Am.' },
                    { id: 'senior_semi_pro', label: 'Semi-Pro' },
                    { id: 'senior_pro',      label: 'Pro' },
                    { id: 'no_club',         label: 'Sans club' },
                  ].map(lv => {
                    const active = recruitingLevels.includes(lv.id);
                    return (
                      <button key={lv.id} type="button"
                        onClick={() => setRecruitingLevels(prev =>
                          active ? prev.filter(x => x !== lv.id) : [...prev, lv.id]
                        )}
                        aria-pressed={active}
                        className="px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1"
                        style={styleChoix(active)}>
                        {active && <CircleCheck size={12} strokeWidth={2.6} />}
                        {lv.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold mb-2 block" style={{ color: C.textDim }}>
                  Âge
                </label>
                {/* « De 15 à 18 ans » : deux cases nues « 15 » et « 18 » ne
                    disaient pas laquelle était le minimum. */}
                <div className="flex items-center gap-2 text-sm" style={{ color: C.textDim }}>
                  <span>De</span>
                  <input type="number" inputMode="numeric" value={recruitingAgeMin}
                    onChange={(e) => setRecruitingAgeMin(e.target.value)}
                    placeholder="15" min={10} max={100} aria-label="Âge minimum"
                    className="w-20 px-3 py-3 rounded-xl text-sm text-center outline-none"
                    style={{ backgroundColor: C.surface, color: C.text }} />
                  <span>à</span>
                  <input type="number" inputMode="numeric" value={recruitingAgeMax}
                    onChange={(e) => setRecruitingAgeMax(e.target.value)}
                    placeholder="18" min={10} max={100} aria-label="Âge maximum"
                    className="w-20 px-3 py-3 rounded-xl text-sm text-center outline-none"
                    style={{ backgroundColor: C.surface, color: C.text }} />
                  <span>ans</span>
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Genre et nationalité : définis à l'inscription, non modifiables ici */}

              {/* Club + niveau — athlètes uniquement (pas les observateurs) */}
              {isAthleteEditor && (<>
              {/* Inscrit en club ? */}
              <div>
                <label className="text-xs font-semibold mb-2 block" style={{ color: C.textDim }}>
                  Inscrit en club ?
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" onClick={() => setHasClubLocal(true)}
                    className="py-2.5 rounded-xl text-xs font-semibold"
                    aria-pressed={hasClubLocal === true}
                    style={styleChoix(hasClubLocal === true)}>
                    Oui
                  </button>
                  <button type="button" onClick={() => { setHasClubLocal(false); setClub(''); setLevel(''); }}
                    className="py-2.5 rounded-xl text-xs font-semibold"
                    aria-pressed={hasClubLocal === false}
                    style={styleChoix(hasClubLocal === false)}>
                    Non
                  </button>
                </div>
              </div>

              {/* Si en club : nom du club */}
              {hasClubLocal === true && (
                <div>
                  <label className="text-xs font-semibold mb-2 block" style={{ color: C.textDim }}>
                    Nom du club / structure
                  </label>
                  <input type="text" value={club} onChange={(e) => setClub(e.target.value)}
                    placeholder="Ex : OL Centre Formation" maxLength={80}
                    className="w-full px-4 py-3 rounded-xl text-sm outline-none"
                    style={{ backgroundColor: C.surface, color: C.text }} />
                </div>
              )}

              {/* Si pas en club : badge "Sans club" */}
              {hasClubLocal === false && (
                <div className="rounded-xl px-3 py-2.5 flex items-start gap-2"
                  style={{ backgroundColor: C.surface }}>
                  <CircleSlash size={15} strokeWidth={2.2} className="flex-shrink-0 mt-0.5" style={{ color: C.textDim }} />
                  <p className="text-[11px]" style={{ color: C.textDim }}>
                    Tu seras affiché comme <strong style={{ color: C.text }}>« sans club »</strong>.
                    Indique quand même ton niveau ci-dessous — les recruteurs peuvent te repérer pour te proposer une structure adaptée.
                  </p>
                </div>
              )}

              {/* NIVEAU — toujours visible (avec ou sans club) */}
              {hasClubLocal !== null && (
                <div>
                  <label className="text-xs font-semibold mb-2 block" style={{ color: C.textDim }}>Niveau</label>
                  <div className="flex flex-col gap-1.5">
                    {[
                      { id: 'amateur',         label: 'Amateur',         desc: 'Joueur de loisir' },
                      { id: 'young_pro',       label: 'Young Pro',       desc: 'Espoir / centre de formation' },
                      { id: 'senior_amateur',  label: 'Senior Amateur',  desc: 'Adulte non rémunéré' },
                      { id: 'senior_semi_pro', label: 'Senior Semi-Pro', desc: 'Compensé sans contrat' },
                      { id: 'senior_pro',      label: 'Senior Pro',      desc: 'Contrat professionnel' },
                    ].map(lv => {
                      const active = level === lv.id;
                      const IconeNiveau = LEVEL_LABELS[lv.id]?.Icon;
                      return (
                        <button key={lv.id} type="button"
                          onClick={() => { setLevel(lv.id); if (!levelRequiresProof(lv.id)) setLevelProofFile(null); }}
                          aria-pressed={active}
                          className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-sm"
                          style={styleCarteChoix(active)}>
                          {IconeNiveau && <IconeNiveau size={15} strokeWidth={2.2} style={{ color: C.textDim }} />}
                          <div className="flex-1 min-w-0">
                            <div className="font-bold">{lv.label}</div>
                            <div className="text-[11px]" style={{ color: C.textMute }}>{lv.desc}</div>
                          </div>
                          {active && <CircleCheck size={16} strokeWidth={2.4} style={{ color: C.text }} />}
                          {levelRequiresProof(lv.id) && (
                            <span className="text-[11px] px-1.5 py-0.5 rounded font-bold"
                              style={{ backgroundColor: C.surface2, color: C.textDim }}>
                              Preuve
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* PREUVE DE NIVEAU — affichée pour young_pro / senior_pro */}
              {levelRequiresProof(level) && (
                <div>
                  <label className="text-xs font-semibold mb-2 block" style={{ color: C.textDim }}>
                    Preuve de niveau
                  </label>
                  {/* État actuel si on avait déjà un proof identique */}
                  {!levelProofFile && level === initialLevel && initialProofStatus !== 'none' && (
                    <div className="rounded-xl p-3 mb-2 flex items-center gap-2.5"
                      style={{ backgroundColor: C.surface }}>
                      <FileCheck2 size={16}
                        style={{ color: initialProofStatus === 'approved' ? C.green : C.gold, flexShrink: 0 }} />
                      <div className="flex-1 min-w-0 text-xs" style={{ color: C.text }}>
                        {initialProofStatus === 'approved' && 'Preuve validée'}
                        {initialProofStatus === 'pending' && 'Preuve en cours de vérification…'}
                        {initialProofStatus === 'rejected' && 'Preuve refusée — joins-en une nouvelle.'}
                      </div>
                    </div>
                  )}
                  <p className="text-[11px] mb-2" style={{ color: C.textMute }}>
                    Pour afficher ce niveau, joins un document qui le justifie
                    (contrat, licence, attestation du club…). PDF ou image (max 10 Mo).
                  </p>
                  <input ref={proofInputRef} type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      if (f.size > 10 * 1024 * 1024) {
                        setError('Le fichier dépasse 10 Mo.');
                        return;
                      }
                      setError('');
                      setLevelProofFile(f);
                    }} />
                  {!levelProofFile ? (
                    <button type="button" onClick={() => proofInputRef.current?.click()}
                      className="w-full py-2.5 rounded-xl flex items-center justify-center gap-2 text-xs font-semibold"
                      style={{ backgroundColor: C.surface, color: C.textDim, border: `1.5px dashed ${C.borderGold}` }}>
                      <Upload size={14} />
                      {initialProofStatus === 'none' ? 'Joindre la preuve' : 'Remplacer la preuve'}
                    </button>
                  ) : (
                    <div className="rounded-xl p-3 flex items-center gap-2.5"
                      style={{ backgroundColor: C.surface, border: `1px solid ${C.borderGold}` }}>
                      <FileCheck2 size={16} style={{ color: C.textDim, flexShrink: 0 }} />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold truncate" style={{ color: C.text }}>{levelProofFile.name}</div>
                        <div className="text-[11px]" style={{ color: C.textDim }}>
                          {(levelProofFile.size / 1024 / 1024).toFixed(2)} Mo · En attente après enregistrement
                        </div>
                      </div>
                      <button type="button"
                        onClick={() => { setLevelProofFile(null); if (proofInputRef.current) proofInputRef.current.value = ''; }}
                        className="px-2 py-1 rounded text-[11px] font-bold"
                        style={{ color: C.red, border: `1px solid ${C.red}` }}>
                        Retirer
                      </button>
                    </div>
                  )}
                </div>
              )}
              </>)}
            </>
          )}

          <div>
            <label className="text-xs font-semibold mb-2 block" style={{ color: C.textDim }}>Bio</label>
            <textarea value={bio} onChange={(e) => setBio(e.target.value)}
              rows={4} maxLength={300}
              placeholder="Quelques mots sur toi…"
              className="w-full px-4 py-3 rounded-xl text-sm outline-none resize-none"
              style={{ backgroundColor: C.surface, color: C.text }} />
            <div className="text-[11px] mt-1 text-right" style={{ color: C.textMute }}>{bio.length}/300</div>
          </div>

          {/* Localisation */}
          <div>
            <LibelleChamp icon={PinIcon}>
              Localisation
              <span className="text-[11px] font-normal ml-1.5" style={{ color: C.textMute }}>pour le matching recruteurs</span>
            </LibelleChamp>
            {/* Un libellé au-dessus de chaque case : une fois remplies,
                « espagne / madrid / madrid » ne disaient plus laquelle était
                la région et laquelle la ville. */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { libelle: 'Pays', valeur: country, maj: setCountry, exemple: 'France' },
                { libelle: 'Région', valeur: region, maj: setRegion, exemple: 'Île-de-France' },
                { libelle: 'Ville', valeur: city, maj: setCity, exemple: 'Paris' },
              ].map(ch => (
                <label key={ch.libelle} className="block min-w-0">
                  <span className="text-[11px] font-semibold mb-1 block" style={{ color: C.textMute }}>{ch.libelle}</span>
                  <input type="text" value={ch.valeur} onChange={(e) => ch.maj(e.target.value)}
                    placeholder={ch.exemple} maxLength={60}
                    className="w-full px-3 py-3 rounded-xl text-sm outline-none"
                    style={{ backgroundColor: C.surface, color: C.text }} />
                </label>
              ))}
            </div>
          </div>

          {/* ─── Section Compte (changement email / mot de passe) ─── */}
          <div className="rounded-xl p-3 mt-4"
            style={{ backgroundColor: C.surface }}>
            <div className="text-sm font-bold flex items-center gap-1.5 mb-3" style={{ color: C.text }}>
              <Lock size={14} strokeWidth={2.4} style={{ color: C.textDim }} /> Compte
            </div>
            <AccountSecuritySection />
          </div>

          {error && (
            <div className="px-3 py-2 rounded-lg text-xs"
              style={{ backgroundColor: 'rgba(255,90,95,0.12)', color: C.red, border: `1px solid ${C.red}` }}>
              {error}
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t" style={{ borderColor: C.border }}>
          <button onClick={handleSave} disabled={saving}
            className="w-full py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2"
            style={{
              backgroundColor: saving ? 'rgba(255,255,255,0.35)' : C.gold,
              color: C.bg,
            }}>
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ═══ PROFIL VIEWS (athlète & recruteur) ═════════════════════════════
// ─── Card vidéo "ma vidéo" avec bouton de suppression ──────────────
// Vignette de la galerie d'un profil : verticale, sans titre ni rond de
// lecture, avec les vues pour seule information. Le titre se lit en
// ouvrant la vidéo. Le menu (supprimer, modifier la flèche) monte du bas
// de l'écran : une vignette au tiers de la largeur est trop étroite pour
// l'accueillir.
function OwnVideoThumb({ video, onPlay, onDelete, onEditTracking }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const thumb = getVideoThumb(video);
  const uploaded = isUploadedVideo(video);

  const fermer = () => { setMenuOpen(false); setConfirm(false); };
  const handleDelete = async () => {
    setDeleting(true);
    await onDelete(video.id);
    setDeleting(false);
    fermer();
  };

  return (
    <div className="relative fade-in rounded-xl overflow-hidden"
      style={{ aspectRatio: '9 / 16', backgroundColor: C.surface2, opacity: deleting ? 0.5 : 1 }}>
      <button onClick={() => onPlay(video)} aria-label={video.title || 'Lire la vidéo'}
        className="absolute inset-0 w-full h-full">
        {thumb ? (
          <img loading="lazy" decoding="async" src={thumb} alt="" className="w-full h-full object-cover" />
        ) : uploaded ? (
          <video src={`${video.video_url}#t=0.1`} preload="metadata" muted playsInline
            className="w-full h-full object-cover pointer-events-none" />
        ) : null}
        <div className="absolute inset-x-0 bottom-0 h-1/3 pointer-events-none"
          style={{ background: 'linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.55) 100%)' }} />
        <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 text-[11px] font-bold"
          style={{ color: '#fff', textShadow: '0 1px 2px rgba(0,0,0,0.6)' }}>
          <Play size={11} fill="#fff" strokeWidth={0} /> {formatCount(video.views || 0)}
        </div>
        {video.tracking_points?.length > 0 && <Halo size={26} className="absolute" style={{ top: 9, left: 9, transform: 'rotate(-6deg)' }} />}
      </button>

      {onDelete && (
        <button onClick={(e) => { e.stopPropagation(); setMenuOpen(true); }}
          aria-label="Options de la vidéo"
          className="absolute top-1 right-1 w-7 h-7 rounded-full flex items-center justify-center"
          style={{ backgroundColor: 'rgba(7,8,12,0.55)', backdropFilter: 'blur(6px)' }}>
          <MoreVertical size={13} style={{ color: C.text }} />
        </button>
      )}

      {/* Portail vers <body> : la vignette est animée à l'apparition, et un
          élément animé devient le repère des positions « fixed » de ses
          enfants — sans portail, le panneau restait coincé dans la vignette. */}
      {menuOpen && createPortal(
        <div className="fixed inset-0 z-[95] flex items-end fade-in"
          style={{ backgroundColor: 'rgba(0,0,0,0.55)' }} onClick={fermer}>
          <div className="w-full rounded-t-2xl p-4 pb-8" onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: C.surface, borderTop: `1px solid ${C.border}` }}>
            <div className="text-sm font-bold truncate mb-3" style={{ color: C.text }}>
              {video.title || 'Vidéo'}
            </div>
            {confirm ? (
              <>
                <p className="text-sm mb-4" style={{ color: C.textDim }}>
                  Supprimer cette vidéo ? C'est définitif.
                </p>
                <div className="flex gap-2">
                  <button onClick={() => setConfirm(false)}
                    className="flex-1 py-3 rounded-xl text-sm font-semibold"
                    style={{ color: C.text, border: `1px solid ${C.border}` }}>
                    Annuler
                  </button>
                  <button onClick={handleDelete} disabled={deleting}
                    className="flex-1 py-3 rounded-xl text-sm font-bold flex items-center justify-center"
                    style={{ backgroundColor: C.red, color: C.text }}>
                    {deleting ? <Loader2 size={16} className="animate-spin" /> : 'Supprimer'}
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-col">
                {onEditTracking && uploaded && (
                  <button onClick={() => { fermer(); onEditTracking(video); }}
                    className="flex items-center gap-3 py-3 text-sm font-semibold"
                    style={{ color: C.text, borderBottom: `1px solid ${C.border}` }}>
                    <Target size={16} strokeWidth={2.2} /> Mon halo
                  </button>
                )}
                <button onClick={() => setConfirm(true)}
                  className="flex items-center gap-3 py-3 text-sm font-semibold"
                  style={{ color: C.red }}>
                  <Trash2 size={16} strokeWidth={2.2} /> Supprimer la vidéo
                </button>
              </div>
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

// Galerie d'un profil : trois colonnes serrées, comme sur les réseaux
// vidéo. Un titre neutre, et un état vide d'une ligne.
function GalerieVideos({ videos, loading = false, vide, onPlay, onDelete, onEditTracking }) {
  return (
    <section className="mt-8">
      <h2 className="sr-only">Vidéos</h2>
      {loading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 size={20} className="animate-spin" style={{ color: C.textMute }} />
        </div>
      ) : videos.length === 0 ? (
        <p className="text-sm py-3" style={{ color: C.textDim }}>{vide}</p>
      ) : (
        <div className="grid grid-cols-3 gap-1.5">
          {videos.map(v => (
            <OwnVideoThumb key={v.id} video={v} onPlay={onPlay} onDelete={onDelete}
              onEditTracking={onEditTracking} />
          ))}
        </div>
      )}
    </section>
  );
}

// Poser ou refaire le halo sur une vidéo déjà publiée.
function TrackingEditorModal({ video, onClose, onSaved }) {
  const [points, setPoints] = useState(Array.isArray(video.tracking_points) ? video.tracking_points : []);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async () => {
    setSaving(true); setError('');
    const pose = points.length > 0;
    const champs = {
      tracking_points: pose ? points : null, tracking_color: pose ? C.gold : null,
      tracking_shape: pose ? 'circle' : null, tracking_size: pose ? 1 : null,
    };
    const { data, error: err } = await supabase.from('videos').update(champs).eq('id', video.id).select('id');
    setSaving(false);
    if (err) { setError(err.message); return; }
    if (!data || data.length === 0) { setError('Modification refusée (autorisation manquante).'); return; }
    onSaved?.(video.id, champs);
  };

  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto" style={{ backgroundColor: C.bg, paddingTop: 'max(52px, calc(env(safe-area-inset-top, 0px) + 16px))' }}>
      <div className="px-5 pb-10 max-w-lg mx-auto">
        <div className="flex items-center justify-between mb-5">
          <h1 className="text-[28px] font-extrabold leading-none" style={{ color: C.text }}>Mon halo</h1>
          <button onClick={onClose} aria-label="Fermer" className="w-11 h-11 rounded-full flex items-center justify-center" style={{ backgroundColor: C.surface }}>
            <X size={19} style={{ color: C.text }} />
          </button>
        </div>
        <PlayerTrackingEditor src={video.video_url} points={points} onChange={setPoints} />
        {error && <p role="alert" className="mb-3 px-4 py-3 rounded-xl text-sm" style={{ backgroundColor: 'rgba(255,90,95,0.14)', color: '#FFB3B5' }}>{error}</p>}
        <button onClick={handleSave} disabled={saving} className="w-full h-14 mt-4 rounded-full text-base font-bold flex items-center justify-center gap-2"
          style={{ backgroundColor: C.text, color: C.bg, opacity: saving ? 0.6 : 1 }}>
          {saving && <Loader2 size={18} className="animate-spin" />}{saving ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </div>
    </div>
  );
}

// Le haut d'un profil : la bannière choisie, sinon un faisceau de lumière.
function BanniereProfil({ bannerUrl, hauteurSansImage = 92, children }) {
  return (
    <div className="relative" style={{ height: bannerUrl ? 180 : hauteurSansImage }}>
      {bannerUrl
        ? <img loading="lazy" decoding="async" src={bannerUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />
        : <div className="absolute inset-x-0 top-0 pointer-events-none" style={{ height: 320,
            background: 'radial-gradient(90% 100% at 22% 0%, rgba(255,219,122,0.16) 0%, rgba(169,216,255,0.06) 46%, transparent 72%)' }} />}
      {bannerUrl && <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, rgba(7,8,12,0.35) 0%, transparent 40%, ${C.bg} 100%)` }} />}
      {children}
    </div>
  );
}

function AvatarProfil({ profile, size = 96 }) {
  return <Avatar profile={profile} size={size} className="fade-in" />;
}

const normaliserTexte = (x) => (x ?? '').toString().trim().toLowerCase();

// Le lieu en une expression courte — « Madrid, Espagne » — sans répéter le
// club ni lui-même. Avant : un club « bezo » puis « bezo · paca · france ».
function lieuCourt(profile, { ignorerMasquage = false } = {}) {
  if (!profile || (profile.hide_location && !ignorerMasquage)) return null;
  const dejaDits = new Set([normaliserTexte(profile.club), normaliserTexte(profile.organization)]);
  const retenus = [];
  for (const x of [profile.city, profile.region, profile.country]) {
    const n = normaliserTexte(x);
    if (!n || dejaDits.has(n)) continue;
    dejaDits.add(n);
    retenus.push(x.toString().trim());
  }
  // Ville et pays suffisent ; la région ne sert que si l'un des deux manque.
  if (retenus.length > 2) retenus.splice(1, retenus.length - 2);
  return retenus.join(', ') || null;
}

// Une seule ligne sous le nom. Les parties vides disparaissent avec leur
// séparateur : un poste manquant laissait « · bezo ».
function LigneIdentite({ parts }) {
  const visibles = parts.map(x => (x ?? '').toString().trim()).filter(Boolean);
  if (!visibles.length) return null;
  return (
    <div className="text-[15px] mt-2.5 leading-snug" style={{ color: C.textDim }}>
      {visibles.join(' · ')}
    </div>
  );
}

function PastilleProfil({ children }) {
  return (
    <span className="inline-flex items-center h-7 px-3 rounded-full text-[13px] font-medium" style={{ backgroundColor: C.surface2, color: C.text }}>
      {children}
    </span>
  );
}

// Nom, pastilles (rôle ou âge · nationalité · niveau · sport) et ligne
// d'identité. `vuParSoi` : on voit son propre âge et son propre lieu même
// quand on les masque aux autres.
function IdentiteProfil({ profile, vuParSoi = false, extraPastilles = null }) {
  if (!profile) return null;
  const observateur = isObserverRole(profile);
  const recruteur = !!profile.is_recruiter && !observateur;
  const athlete = !recruteur && !observateur;
  const sport = athlete ? SPORTS.find(s => s.id === profile.sport) : null;
  const age = (vuParSoi || !profile.hide_age) ? (computeAge(profile.birthdate) ?? profile.age) : null;
  const lieu = lieuCourt(profile, { ignorerMasquage: vuParSoi });
  // Un athlète se lit comme une fiche : trois faits, en grand.
  const faits = athlete ? [
    [age ? `${age}` : null, 'ans'],
    [profile.position || sport?.label, profile.position ? sport?.label : 'sport'],
    [isLevelDisplayable(profile) ? LEVEL_LABELS[profile.level]?.label : null, 'niveau'],
  ].filter(([v]) => v) : [];
  return (
    <div className="px-5 mt-5 fade-in">
      <div className="flex items-start gap-2">
        <h1 className="text-[34px] font-extrabold" style={{ color: C.text, lineHeight: 1 }}>{profile.full_name || 'Utilisateur'}</h1>
        {profile.verified && <BadgeCheck aria-label="Vérifié" size={24} fill={C.gold} stroke={C.bg} strokeWidth={2.3} className="flex-shrink-0 mt-1" />}
      </div>

      <LigneIdentite parts={athlete ? [profile.club, lieu]
        : recruteur ? ['Recruteur', profile.organization, lieu] : [lieu]} />

      {faits.length > 0 && (
        <dl className="mt-6 flex gap-7">
          {faits.map(([valeur, nom]) => (
            <div key={nom} className="min-w-0">
              <dd className="etendu text-lg font-bold leading-tight" style={{ color: C.text }}>{valeur}</dd>
              <dt className="text-[13px] mt-0.5" style={{ color: C.textDim }}>{nom}</dt>
            </div>
          ))}
        </dl>
      )}
      {extraPastilles && <div className="flex flex-wrap gap-2 mt-4 empty:hidden">{extraPastilles}</div>}
    </div>
  );
}

// ─── « Ce que je recherche » ───────────────────────────────────────
// Les critères d'un recruteur, dits en une phrase et toujours visibles.
// Ils étaient cachés dans un panneau doré à déplier, « 🎯 Critères de
// recrutement », que personne n'ouvrait.
const GENRES_RECHERCHES = { all: 'Hommes et femmes', M: 'Hommes', F: 'Femmes', O: 'Autres' };

function trancheAge(min, max) {
  const a = min === '' || min == null ? null : Number(min);
  const b = max === '' || max == null ? null : Number(max);
  if (a != null && b != null) return a === b ? `${a} ans` : `${a} à ${b} ans`;
  if (a != null) return `dès ${a} ans`;
  if (b != null) return `jusqu'à ${b} ans`;
  return null;
}

function CarteCriteres({ profile }) {
  const genre = GENRES_RECHERCHES[profile?.recruiting_gender] || null;
  const age = trancheAge(profile?.recruiting_age_min, profile?.recruiting_age_max);
  const niveaux = (profile?.recruiting_levels || []).map(lv => LEVEL_LABELS[lv]?.label).filter(Boolean);
  if (!genre && !age && niveaux.length === 0) return null;
  return (
    <div className="rounded-2xl px-5 py-4 mb-4" style={{ backgroundColor: C.surface }}>
      <div className="text-[13px] font-semibold" style={{ color: C.textDim }}>Recherche</div>
      <div className="text-[17px] font-semibold mt-1 leading-snug" style={{ color: C.text }}>
        {[genre, age, niveaux.join(', ')].filter(Boolean).join(' · ')}
      </div>
    </div>
  );
}

// Compteurs d'un profil. Un compteur à zéro n'apprend rien : il disparaît.
// Et « 1 Vidéos » redevient « 1 vidéo ».
function CompteursProfil({ items }) {
  const visibles = items.filter(i => i && i.n > 0);
  if (!visibles.length) return null;
  return (
    <div className="flex items-center gap-x-5 gap-y-2 mt-5 text-[15px] flex-wrap">
      {visibles.map(i => {
        const contenu = (
          <>
            <strong style={{ color: C.text }}>{formatCount(i.n)}</strong>
            <span className="ml-1" style={{ color: C.textDim }}>{i.n > 1 ? i.plusieurs : i.un}</span>
          </>
        );
        return i.onClick
          ? <button key={i.un} onClick={i.onClick} className="active:opacity-60">{contenu}</button>
          : <span key={i.un}>{contenu}</span>;
      })}
    </div>
  );
}

function EditableAvatar({ userProfile, onUpdateProfile, size = 88 }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const handlePick = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !userProfile?.id) return;
    setUploading(true);
    const { url, error } = await uploadImage(file, 'avatars', userProfile.id);
    if (!error && url) { await onUpdateProfile?.({ avatar_url: url }); }
    setUploading(false);
    if (inputRef.current) inputRef.current.value = '';
  };
  return (
    <div className="relative fade-in" style={{ width: size, height: size }}>
      <div className="rounded-full overflow-hidden"
        style={{ width: size, height: size, backgroundColor: C.surface2, border: `3px solid ${C.bg}` }}>
        {userProfile?.avatar_url ? (
          <img loading="lazy" decoding="async" src={userProfile.avatar_url} alt="" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-3xl font-extrabold" style={{ color: C.text }}>
            {userProfile?.full_name?.charAt(0)?.toUpperCase() || '?'}
          </div>
        )}
      </div>
      {/* Bouton + (ajouter / changer la photo) */}
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handlePick} />
      <button onClick={() => inputRef.current?.click()} disabled={uploading}
        aria-label="Ajouter ou changer la photo de profil"
        className="absolute bottom-0 right-0 rounded-full flex items-center justify-center active:opacity-70"
        style={{ width: 28, height: 28, backgroundColor: C.text, color: C.bg, border: `3px solid ${C.bg}` }}>
        {uploading ? <Loader2 size={14} className="animate-spin" /> : <Plus size={16} strokeWidth={3} />}
      </button>
    </div>
  );
}

function ProfileView({ userProfile, userEmail, onLogout, onEdit, onShowFollowList, onLoadFollowCounts,
                       onDeleteVideo, onOpenSettings, onShareProfile, onUpdateProfile }) {
  const [counts, setCounts] = useState({ followers: 0, following: 0 });
  const [myVideos, setMyVideos] = useState([]);
  const [playingVideo, setPlayingVideo] = useState(null);
  const [trackingEditVideo, setTrackingEditVideo] = useState(null); // édition flèche depuis le profil

  // Realtime : recharger les compteurs followers/following en temps réel
  useEffect(() => {
    if (!userProfile?.id || !onLoadFollowCounts) return;
    const reload = async () => {
      const c = await onLoadFollowCounts(userProfile.id);
      setCounts(c);
    };
    const channel = supabase
      .channel(`my-follow-counts-${userProfile.id}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'follows',
          filter: `following_id=eq.${userProfile.id}` }, reload)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'follows',
          filter: `follower_id=eq.${userProfile.id}` }, reload)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userProfile?.id]);

  useEffect(() => {
    if (!userProfile?.id) return;
    let cancel = false;
    (async () => {
      const [c, vRes] = await Promise.all([
        onLoadFollowCounts ? onLoadFollowCounts(userProfile.id) : Promise.resolve({ followers: 0, following: 0 }),
        supabase.from('videos').select('*').eq('user_id', userProfile.id)
          .not('video_url', 'is', null)
          .order('created_at', { ascending: false }),
      ]);
      if (cancel) return;
      setCounts(c);
      setMyVideos(vRes.data || []);
    })();
    return () => { cancel = true; };
  }, [userProfile?.id]);

  const videosCount = myVideos.length;

  return (
    <div className="pb-32 overflow-y-auto" style={{ height: '100dvh', backgroundColor: C.bg }}>
      <BanniereProfil bannerUrl={userProfile?.banner_url}>
        {/* Icône Partager en haut à droite */}
        {onShareProfile && (
          <button onClick={onShareProfile} aria-label="Partager mon compte"
            className="absolute top-3 right-3 w-10 h-10 rounded-full flex items-center justify-center active:opacity-70"
            style={{ backgroundColor: 'rgba(7,8,12,0.55)', backdropFilter: 'blur(8px)',
                     border: `1px solid ${C.border}`, color: C.text }}>
            <Share2 size={16} strokeWidth={2.4} />
          </button>
        )}
      </BanniereProfil>

      {/* Rappel saison sportive (août → 15 sept, si non configuré) */}
      <ProfileSeasonReminder userProfile={userProfile} onEdit={onEdit} />

      {/* Ligne avatar + actions */}
      <div className="relative px-5 flex items-end justify-between" style={{ marginTop: userProfile?.banner_url ? -48 : 0 }}>
        <EditableAvatar userProfile={userProfile} onUpdateProfile={onUpdateProfile} />
        <div className="flex items-center gap-2 mb-1">
          {onOpenSettings && (
            <button onClick={onOpenSettings} aria-label="Paramètres"
              className="w-11 h-11 rounded-full flex items-center justify-center active:opacity-70"
              style={{ backgroundColor: C.surface, color: C.text }}>
              <Settings size={18} strokeWidth={2} />
            </button>
          )}
          <button onClick={onEdit}
            className="px-5 h-11 rounded-full text-sm font-semibold"
            style={{ backgroundColor: C.surface, color: C.text }}>
            Modifier
          </button>
        </div>
      </div>

      <IdentiteProfil profile={userProfile} vuParSoi extraPastilles={<>
        {/* Preuve de niveau en attente / refusée : visible de soi seul */}
        {userProfile?.level && levelRequiresProof(userProfile.level) && userProfile?.level_proof_status === 'pending' && (
          <PastilleProfil icon={Hourglass}>Preuve en vérification</PastilleProfil>
        )}
        {userProfile?.level && levelRequiresProof(userProfile.level) && userProfile?.level_proof_status === 'rejected' && (
          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1"
            style={{ backgroundColor: 'rgba(255,90,95,0.15)', color: C.red }}>
            <CircleX size={10} strokeWidth={2.4} /> Preuve refusée
          </span>
        )}
      </>} />

      <div className="px-5">
        <CompteursProfil items={[
          { n: counts.following, un: 'abonnement', plusieurs: 'abonnements', onClick: () => onShowFollowList?.(userProfile.id, 'following') },
          { n: counts.followers, un: 'abonné', plusieurs: 'abonnés', onClick: () => onShowFollowList?.(userProfile.id, 'followers') },
          { n: videosCount, un: 'vidéo', plusieurs: 'vidéos' },
        ]} />
      </div>

      <div className="px-5 mb-6">
        <GalerieVideos videos={myVideos} onPlay={setPlayingVideo} onDelete={onDeleteVideo}
          onEditTracking={setTrackingEditVideo}
          vide="Ta première vidéo apparaîtra ici. Touche + pour filmer." />
      </div>

      {playingVideo && (
        <LecteurVideo video={playingVideo} onClose={() => setPlayingVideo(null)} />
      )}

      {/* Édition de la flèche de suivi sur une vidéo déjà publiée */}
      {trackingEditVideo && (
        <TrackingEditorModal
          video={trackingEditVideo}
          onClose={() => setTrackingEditVideo(null)}
          onSaved={(id, champs) => {
            setMyVideos(prev => prev.map(v => v.id === id ? { ...v, ...champs } : v));
            setTrackingEditVideo(null);
          }}
        />
      )}
    </div>
  );
}

// Section vidéos sauvegardées (recruteur favoris)
function SavedVideosSection({ currentUserId, onLoad, onPlay, onUnsave }) {
  const [vids, setVids] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!currentUserId) return;
    let cancel = false;
    setLoading(true);
    (async () => {
      const list = await onLoad(currentUserId);
      if (!cancel) { setVids(list); setLoading(false); }
    })();
    return () => { cancel = true; };
  }, [currentUserId]);

  // Bloque le scroll du body quand le modal est ouvert
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  const count = vids.length;
  // Aperçu : prend jusqu'à 3 miniatures pour le dossier
  const previews = vids.slice(0, 3).map(v => getVideoThumb(v)).filter(Boolean);

  if (loading || count === 0) return null;

  return (
    <div className="mb-6">
      <h3 className="text-sm font-bold mb-2" style={{ color: C.text }}>
        Vidéos enregistrées
        {!loading && count > 0 && <span className="font-normal ml-1.5" style={{ color: C.textDim }}>{count}</span>}
      </h3>

      {/* Carte "dossier" cliquable */}
      <button
        onClick={() => !loading && setOpen(true)}
        disabled={loading}
        className="w-full rounded-xl p-4 flex items-center gap-3 text-left active:opacity-80 transition-opacity"
        style={{
          backgroundColor: C.surface,
          border: `1px solid ${C.border}`,
          opacity: loading ? 0.6 : 1,
        }}
      >
        {/* Icône dossier + aperçu miniatures */}
        <div className="relative w-14 h-14 rounded-lg flex items-center justify-center shrink-0"
          style={{ backgroundColor: C.surface2 }}>
          {previews.length > 0 ? (
            <div className="grid grid-cols-2 gap-0.5 w-full h-full p-1 overflow-hidden rounded">
              {previews.slice(0, 4).map((p, i) => (
                <img loading="lazy" decoding="async" key={i} src={p} alt="" className="w-full h-full object-cover rounded-sm" />
              ))}
              {previews.length < 4 && Array.from({ length: 4 - previews.length }).map((_, i) => (
                <div key={`ph-${i}`} className="w-full h-full rounded-sm"
                  style={{ backgroundColor: 'rgba(255,219,122,0.08)' }} />
              ))}
            </div>
          ) : (
            <Folder size={24} style={{ color: C.textDim }} />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="text-sm font-bold truncate" style={{ color: C.text }}>
            Mes vidéos enregistrées
          </div>
          <div className="text-xs" style={{ color: C.textDim }}>
            {loading
              ? 'Chargement…'
              : count === 0
                ? "Aucune vidéo · touche le signet d'une vidéo du fil"
                : `${count} vidéo${count > 1 ? 's' : ''} · Cliquer pour ouvrir`}
          </div>
        </div>

        <ChevronDown size={18} style={{ color: C.textDim, transform: 'rotate(-90deg)' }} />
      </button>

      {/* Page pleine d'ouverture du dossier */}
      {open && (
        <div
          className="fixed inset-0 z-[80] flex flex-col fade-in"
          style={{
            backgroundColor: C.bg,
            paddingTop: 'env(safe-area-inset-top)',
            paddingBottom: 'env(safe-area-inset-bottom)',
          }}
        >
          {/* Header de la page */}
          <div className="flex items-center gap-3 px-4 py-3 shrink-0"
            style={{ borderBottom: `1px solid ${C.border}`, backgroundColor: C.bg }}>
            <button
              onClick={() => setOpen(false)}
              aria-label="Retour"
              className="w-10 h-10 rounded-full flex items-center justify-center active:opacity-70"
              style={{ backgroundColor: C.surface }}
            >
              <ArrowLeft size={18} style={{ color: C.text }} />
            </button>
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <FolderOpen size={20} style={{ color: C.textDim }} className="shrink-0" />
              <div className="min-w-0">
                <div className="text-base font-extrabold truncate" style={{ color: C.text }}>
                  Mes vidéos enregistrées
                </div>
                <div className="text-[11px]" style={{ color: C.textDim }}>
                  {count} vidéo{count > 1 ? 's' : ''}
                </div>
              </div>
            </div>
          </div>

          {/* Contenu scrollable plein écran */}
          <div className="flex-1 overflow-y-auto p-3">
            {count === 0 ? (
              <div className="rounded-xl py-12 px-6 text-center mt-6"
                style={{ backgroundColor: C.surface }}>
                <Bookmark size={32} style={{ color: C.textMute }} className="mx-auto mb-3" />
                <p className="text-sm font-bold mb-1" style={{ color: C.text }}>
                  Aucune vidéo enregistrée
                </p>
                <p className="text-xs" style={{ color: C.textDim }}>
                  Touche le signet d'une vidéo du fil pour l'ajouter ici.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {vids.map(v => {
                  const thumb = getVideoThumb(v);
                  const uploaded = isUploadedVideo(v);
                  return (
                    <div key={v.id} className="rounded-xl overflow-hidden fade-in relative"
                      style={{ backgroundColor: C.surface }}>
                      <button
                        onClick={() => { setOpen(false); onPlay?.(v); }}
                        className="relative w-full text-left"
                        style={{ aspectRatio: '1', backgroundColor: '#000' }}
                      >
                        {thumb
                          ? <img loading="lazy" decoding="async" src={thumb} alt={v.title} className="w-full h-full object-cover" />
                          : uploaded
                            ? <video src={`${v.video_url}#t=0.1`} preload="metadata" muted playsInline
                                className="w-full h-full object-cover pointer-events-none" />
                            : null}
                        <div className="absolute inset-0 flex items-center justify-center"
                          style={{ background: 'linear-gradient(180deg, transparent 50%, rgba(0,0,0,0.6) 100%)' }}>
                          <div className="w-10 h-10 rounded-full flex items-center justify-center"
                            style={{ backgroundColor: 'rgba(255,255,255,0.92)' }}>
                            <Play size={16} fill={C.bg} stroke={C.bg} />
                          </div>
                        </div>
                      </button>
                      <button
                        onClick={() => {
                          onUnsave?.(v.id);
                          setVids(prev => prev.filter(x => x.id !== v.id));
                        }}
                        aria-label="Retirer des favoris"
                        className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full flex items-center justify-center"
                        style={{ backgroundColor: 'rgba(7,8,12,0.7)', backdropFilter: 'blur(6px)' }}
                      >
                        <Bookmark size={13} fill={C.text} stroke={C.text} />
                      </button>
                      <div className="p-2">
                        <div className="text-xs font-bold truncate" style={{ color: C.text }}>{v.title}</div>
                        <div className="text-[11px] truncate" style={{ color: C.textDim }}>
                          par {v.profiles?.full_name || 'Athlète'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── PROFIL OBSERVATEUR (page minimaliste, vidéos enregistrées privées) ──
function ObserverProfileView({ userProfile, onEdit, onShowFollowList, onLoadFollowCounts,
                                onOpenSettings, onShareProfile, onUpdateProfile,
                                onLoadSavedVideos, onToggleSaveVideo, onPlayVideo }) {
  const [counts, setCounts] = useState({ followers: 0, following: 0 });

  // Realtime : recharger les compteurs followers/following en temps réel
  useEffect(() => {
    if (!userProfile?.id || !onLoadFollowCounts) return;
    const reload = async () => {
      const c = await onLoadFollowCounts(userProfile.id);
      setCounts(c);
    };
    const channel = supabase
      .channel(`observer-follow-counts-${userProfile.id}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'follows',
          filter: `following_id=eq.${userProfile.id}` }, reload)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'follows',
          filter: `follower_id=eq.${userProfile.id}` }, reload)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userProfile?.id]);

  useEffect(() => {
    if (!userProfile?.id || !onLoadFollowCounts) return;
    let cancel = false;
    (async () => {
      const c = await onLoadFollowCounts(userProfile.id);
      if (!cancel) setCounts(c);
    })();
    return () => { cancel = true; };
  }, [userProfile?.id]);

  return (
    <div className="pb-32 overflow-y-auto" style={{ height: '100dvh', backgroundColor: C.bg }}>
      <BanniereProfil bannerUrl={userProfile?.banner_url}>
        {onShareProfile && (
          <button onClick={onShareProfile} aria-label="Partager mon compte"
            className="absolute top-3 right-3 w-10 h-10 rounded-full flex items-center justify-center active:opacity-70"
            style={{ backgroundColor: 'rgba(7,8,12,0.55)', backdropFilter: 'blur(8px)',
                     border: `1px solid ${C.border}`, color: C.text }}>
            <Share2 size={16} strokeWidth={2.4} />
          </button>
        )}
      </BanniereProfil>

      {/* Rappel saison sportive (août → 15 sept, si non configuré) */}
      <ProfileSeasonReminder userProfile={userProfile} onEdit={onEdit} />

      {/* Ligne avatar + actions */}
      <div className="relative px-5 flex items-end justify-between" style={{ marginTop: userProfile?.banner_url ? -48 : 0 }}>
        <EditableAvatar userProfile={userProfile} onUpdateProfile={onUpdateProfile} />
        <div className="flex items-center gap-2 mb-1">
          {onOpenSettings && (
            <button onClick={onOpenSettings} aria-label="Paramètres"
              className="w-11 h-11 rounded-full flex items-center justify-center active:opacity-70"
              style={{ backgroundColor: C.surface, color: C.text }}>
              <Settings size={18} strokeWidth={2} />
            </button>
          )}
          {onEdit && (
            <button onClick={onEdit}
              className="px-4 h-10 rounded-full text-sm font-extrabold flex items-center gap-1.5"
              style={{ backgroundColor: 'transparent', color: C.text, border: `1.5px solid ${C.border}` }}>
              <Edit3 size={14} strokeWidth={2.4} />
              Modifier
            </button>
          )}
        </div>
      </div>

      <IdentiteProfil profile={userProfile} vuParSoi />

      <div className="px-5">
        <CompteursProfil items={[
          { n: counts.following, un: 'abonnement', plusieurs: 'abonnements', onClick: () => onShowFollowList?.(userProfile.id, 'following') },
          { n: counts.followers, un: 'abonné', plusieurs: 'abonnés', onClick: () => onShowFollowList?.(userProfile.id, 'followers') },
        ]} />
      </div>

      <div className="px-4 mt-6">
        {/* Vidéos enregistrées — privées, visibles uniquement par soi-même */}
        {onLoadSavedVideos && (
          <SavedVideosSection currentUserId={userProfile?.id}
            onLoad={onLoadSavedVideos}
            onPlay={(v) => onPlayVideo?.(v)}
            onUnsave={onToggleSaveVideo} />
        )}

        <div className="rounded-xl p-3 mt-4 flex items-start gap-2.5"
          style={{ backgroundColor: C.surface }}>
          <Lock size={14} style={{ color: C.textDim }} className="mt-0.5 flex-shrink-0" />
          <p className="text-[11px] leading-relaxed" style={{ color: C.textDim }}>
            En tant qu'observateur, ton dossier de vidéos enregistrées est <strong style={{ color: C.text }}>privé</strong>.
            Personne d'autre que toi ne peut le voir.
          </p>
        </div>
      </div>
    </div>
  );
}

function RecruiterProfileView({ userProfile, userEmail, onLogout, onEdit, onShowFollowList, onLoadFollowCounts,
                                onLoadSignedPosts, onDeleteSignedPost, onOpenSignedPostModal, onSelectProfile,
                                onLoadSignedCount, onShowSignedAthletes, onOpenSettings,
                                onShareProfile, onLoadSavedVideos, onToggleSaveVideo, onPlayVideo }) {
  const [counts, setCounts] = useState({ followers: 0, following: 0 });
  const [signedCount, setSignedCount] = useState(0);

  // Realtime : recharger les compteurs followers/following en temps réel
  useEffect(() => {
    if (!userProfile?.id || !onLoadFollowCounts) return;
    const reload = async () => {
      const c = await onLoadFollowCounts(userProfile.id);
      setCounts(c);
    };
    const channel = supabase
      .channel(`recruiter-follow-counts-${userProfile.id}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'follows',
          filter: `following_id=eq.${userProfile.id}` }, reload)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'follows',
          filter: `follower_id=eq.${userProfile.id}` }, reload)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userProfile?.id]);

  useEffect(() => {
    if (!userProfile?.id) return;
    let cancel = false;
    (async () => {
      const [c, sc] = await Promise.all([
        onLoadFollowCounts ? onLoadFollowCounts(userProfile.id) : Promise.resolve({ followers: 0, following: 0 }),
        onLoadSignedCount ? onLoadSignedCount(userProfile.id) : Promise.resolve(0),
      ]);
      if (cancel) return;
      setCounts(c);
      setSignedCount(sc);
    })();
    return () => { cancel = true; };
  }, [userProfile?.id]);

  // Realtime : refresh le compteur quand un joueur confirme une signature
  useEffect(() => {
    if (!userProfile?.id || !onLoadSignedCount) return;
    const channel = supabase
      .channel(`my-signed-count-${userProfile.id}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'shortlist',
          filter: `recruiter_id=eq.${userProfile.id}` },
        async () => {
          const sc = await onLoadSignedCount(userProfile.id);
          setSignedCount(sc);
        })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userProfile?.id]);

  return (
    <div className="pb-32 overflow-y-auto" style={{ height: '100dvh', backgroundColor: C.bg }}>
      <BanniereProfil bannerUrl={userProfile?.banner_url}>
        {onShareProfile && (
          <button onClick={onShareProfile} aria-label="Partager mon compte"
            className="absolute top-3 right-3 w-10 h-10 rounded-full flex items-center justify-center active:opacity-70"
            style={{ backgroundColor: 'rgba(7,8,12,0.55)', backdropFilter: 'blur(8px)',
                     border: `1px solid ${C.border}`, color: C.text }}>
            <Share2 size={16} strokeWidth={2.4} />
          </button>
        )}
      </BanniereProfil>

      {/* Rappel saison sportive (août → 15 sept, si non configuré) */}
      <ProfileSeasonReminder userProfile={userProfile} onEdit={onEdit} />

      {/* Ligne avatar + actions */}
      <div className="relative px-5 flex items-end justify-between" style={{ marginTop: userProfile?.banner_url ? -48 : 0 }}>
        <AvatarProfil profile={userProfile} />
        <div className="flex items-center gap-2 mb-1">
          {onOpenSettings && (
            <button onClick={onOpenSettings} aria-label="Paramètres"
              className="w-11 h-11 rounded-full flex items-center justify-center active:opacity-70"
              style={{ backgroundColor: C.surface, color: C.text }}>
              <Settings size={18} strokeWidth={2} />
            </button>
          )}
          <button onClick={onEdit}
            className="px-5 h-11 rounded-full text-sm font-semibold"
            style={{ backgroundColor: C.surface, color: C.text }}>
            Modifier
          </button>
        </div>
      </div>

      <IdentiteProfil profile={userProfile} vuParSoi />

      <div className="px-5">
        <CompteursProfil items={[
          { n: counts.following, un: 'abonnement', plusieurs: 'abonnements', onClick: () => onShowFollowList?.(userProfile.id, 'following') },
          { n: counts.followers, un: 'abonné', plusieurs: 'abonnés', onClick: () => onShowFollowList?.(userProfile.id, 'followers') },
          { n: signedCount, un: 'signé', plusieurs: 'signés', onClick: () => onShowSignedAthletes?.(userProfile.id) },
        ]} />
      </div>

      <div className="px-5 mt-6">

      <CarteCriteres profile={userProfile} />

      {/* Liens externes (recruteurs uniquement) */}
      <SocialLinksDisplay links={userProfile?.social_links} />

      {/* Vidéos mises de côté : affichées seulement s'il y en a */}
      {onLoadSavedVideos && (
        <SavedVideosSection currentUserId={userProfile?.id}
          onLoad={onLoadSavedVideos}
          onPlay={(v) => onPlayVideo?.(v)}
          onUnsave={onToggleSaveVideo} />
      )}

      {/* Galerie signatures */}
      <div className="mb-6">
        <SignedPostsGallery
          recruiterId={userProfile?.id}
          currentUserId={userProfile?.id}
          onLoad={onLoadSignedPosts}
          onDelete={onDeleteSignedPost}
          onAdd={onOpenSignedPostModal}
          onSelectAthlete={onSelectProfile} />
      </div>

      </div>{/* fin px-4 */}
    </div>
  );
}

// La barre flotte au-dessus de l'écran. L'onglet actif porte le halo : le
// même signe que sur les vidéos, « c'est ici qu'il faut regarder ».
function BottomNav({ tab, setTab, mode }) {
  const recherche = mode === 'recruiter' ? 'discover' : 'search';
  const items = [
    { id: 'feed', icon: Play, label: 'Fil' },
    { id: recherche, icon: Search, label: 'Chercher' },
    mode === 'recruiter' ? { id: 'shortlist', icon: Bookmark, label: 'Sélection' }
      : mode === 'observer' ? null
        : { id: 'publish', icon: Plus, label: 'Filmer' },
    { id: 'messages', icon: MessageCircle, label: 'Messages' },
    { id: 'profile', icon: User, label: 'Profil' },
  ].filter(Boolean);

  return (
    <nav className="fixed left-3 right-3 z-40 max-w-md mx-auto h-[68px] px-1.5 rounded-full flex items-center justify-around"
      style={{
        bottom: 'max(14px, calc(env(safe-area-inset-bottom, 0px) - 6px))',
        backgroundColor: 'rgba(24,27,36,0.78)',
        backdropFilter: 'blur(24px) saturate(1.5)', WebkitBackdropFilter: 'blur(24px) saturate(1.5)',
        boxShadow: '0 10px 34px rgba(0,0,0,0.5)',
      }}>
      {items.map(item => {
        const active = tab === item.id;
        if (item.id === 'publish') {
          return (
            <button key={item.id} onClick={() => setTab(item.id)} aria-label="Filmer" aria-current={active ? 'page' : undefined}
              className="gold-tap w-[54px] h-[54px] rounded-full flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: C.text }}>
              <Plus size={26} strokeWidth={2.4} style={{ color: C.bg }} />
            </button>
          );
        }
        return (
          <button key={item.id} onClick={() => setTab(item.id)} aria-current={active ? 'page' : undefined}
            className="gold-tap relative flex-1 h-full flex flex-col items-center justify-center gap-1">
            {active && <Halo size={27} className="absolute" style={{ top: 6, left: '50%', transform: 'translateX(-50%) rotate(-6deg)' }} />}
            <item.icon size={21} strokeWidth={active ? 2.3 : 1.9} style={{ color: active ? C.text : C.textDim, marginTop: 6 }} />
            <span className="text-[11px] leading-none" style={{ color: active ? C.text : C.textDim, fontWeight: active ? 650 : 500 }}>
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

// Une page du fil sert les champs de l'auteur à plat (author_name…) alors
// que les écrans lisent `v.profiles.full_name`. On reconstitue la forme
// attendue plutôt que de toucher aux dix endroits qui la lisent.
const adapterLigneFeed = (r) => ({
  ...r,
  profiles: {
    id: r.author_id,
    full_name: r.author_name,
    username: r.author_username,
    avatar_url: r.author_avatar,
    verified: r.author_verified,
    club: r.author_club,
    age: r.author_age,
    gender: r.author_gender,
    level: r.author_level,
    is_recruiter: r.author_is_recruiter,
  },
});

// L'engagement vient désormais du fil lui-même : `get_feed` rend les
// quatre compteurs, maintenus par trigger, et le fait que l'appelant ait
// aimé la vidéo.
const engagementDepuisFeed = (lignes) => {
  const m = {};
  for (const r of lignes) {
    m[r.id] = {
      likes: r.likes_count ?? 0,
      comments: r.comments_count ?? 0,
      shares: r.shares_count ?? 0,
      likedByMe: !!r.viewer_liked,
    };
  }
  return m;
};

const TAILLE_PAGE_FEED = 20;

// ═══ APP ═══════════════════════════════════════════════════════════
export default function App() {
// ─── AUTHENTIFICATION SUPABASE ─────────────────────────────────
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  // Vrai quand la personne arrive par un lien « mot de passe oublié ».
  // L'état initial lit l'adresse : `onAuthStateChange` finit par émettre
  // PASSWORD_RECOVERY, mais `getSession()` peut répondre avant lui, et
  // l'application s'afficherait alors une fraction de seconde.
  const [recuperationMdp, setRecuperationMdp] = useState(
    () => typeof window !== 'undefined' && /(^|[#&?])type=recovery(&|$)/.test(window.location.hash + window.location.search)
  );
  // Écran de lancement Yatsai : durée minimale ~3 s (même si la session
  // se charge plus vite), pour une intro de marque propre.
  const [splashMinElapsed, setSplashMinElapsed] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSplashMinElapsed(true), 1600);
    return () => clearTimeout(t);
  }, []);
  const [landingDone, setLandingDone] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState('signup'); // 'signup' | 'login'
  const [authRole, setAuthRole] = useState('athlete');
  const [permsOnboard, setPermsOnboard] = useState(false); // écran d'autorisations (mobile, 1ère fois)
  const [userProfile, setUserProfile] = useState(null);
  const [videos, setVideos] = useState([]);

  // ─── ENGAGEMENT (compteurs de likes / commentaires / partages) ─
  // { [videoId]: { likes, comments, shares, likedByMe } }
  // Déclaré ici, et non plus bas : `chargerFeed` le remplit, et une
  // constante utilisée avant sa déclaration empêche React Compiler
  // d'optimiser le composant.
  const [engagement, setEngagement] = useState({});

  // ─── FIL : chargement page par page ──────────────────────────
  // Avant, cette fonction demandait TOUTES les vidéos, sans limite, avec
  // toutes leurs colonnes et un comptage de likes par vidéo. À trois
  // mille vidéos, chaque ouverture de l'application aurait téléchargé les
  // trois mille. `get_feed` en rend vingt, par curseur.
  //
  // Curseur et fin de fil vivent dans des références, pas dans des états :
  // `chargerFeed` doit garder la même identité d'un rendu à l'autre, sans
  // quoi l'observateur qui la déclenche se défait et se refait sans cesse.
  // `feedTermine` a en plus un état, parce que l'affichage en dépend.
  const feedCurseurRef = useRef(null);
  const feedTermineRef = useRef(false);
  const feedEnCoursRef = useRef(false);
  const [feedTermine, setFeedTermine] = useState(false);
  const [feedNouvelles, setFeedNouvelles] = useState(0);  // publiées depuis l'ouverture

  const chargerFeed = useCallback(async ({ reprise = false } = {}) => {
    // Garde par référence et non par état : deux passages rapprochés du
    // bas de page liraient la même valeur périmée et lanceraient deux
    // fois la même requête.
    if (feedEnCoursRef.current) return;
    if (!reprise && feedTermineRef.current) return;
    feedEnCoursRef.current = true;

    const curseur = reprise ? null : feedCurseurRef.current;
    const { data, error } = await supabase.rpc('get_feed', {
      p_limit: TAILLE_PAGE_FEED,
      p_cursor_created_at: curseur?.created_at ?? null,
      p_cursor_id: curseur?.id ?? null,
      p_sport: null,
    });

    feedEnCoursRef.current = false;
    if (error) { console.error('Erreur chargement du fil:', error); return; }

    const lignes = data || [];
    // Un ancien lien YouTube n'a pas de fichier : on l'écarte. Le curseur et
    // la détection de fin restent calculés sur la page brute, sans quoi une
    // page composée uniquement de liens YouTube arrêterait le défilement.
    const page = lignes.filter(r => r.video_url).map(adapterLigneFeed);
    setEngagement(prev => ({ ...prev, ...engagementDepuisFeed(lignes) }));

    if (reprise) {
      setVideos(page);
      setFeedNouvelles(0);
    } else {
      // Dédoublonnage : une vidéo publiée pendant la lecture décale la
      // pagination et peut faire réapparaître une ligne déjà en mémoire.
      setVideos(prev => {
        const vus = new Set(prev.map(v => v.id));
        return [...prev, ...page.filter(v => !vus.has(v.id))];
      });
    }

    const derniere = lignes[lignes.length - 1];
    feedCurseurRef.current = derniere
      ? { created_at: derniere.created_at, id: derniere.id }
      : (reprise ? null : feedCurseurRef.current);

    const fini = lignes.length < TAILLE_PAGE_FEED;
    feedTermineRef.current = fini;
    setFeedTermine(fini);
  }, []);

  useEffect(() => {
    chargerFeed({ reprise: true });
    // Realtime. Auparavant, chaque publication déclenchait chez TOUTES les
    // personnes connectées un rechargement complet du catalogue : deux
    // cents applications ouvertes, deux cents requêtes lourdes au même
    // instant. `BACKEND.md` §4 l'interdisait d'ailleurs noir sur blanc.
    // On se contente désormais de compter, et de proposer.
    const channel = supabase
      .channel('videos-feed-realtime')
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'videos' },
        () => setFeedNouvelles(n => n + 1))
      .on('postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'videos' },
        (payload) => {
          // Retrait local : inutile de redemander la page entière.
          const id = payload.old?.id;
          if (id) setVideos(prev => prev.filter(v => v.id !== id));
        })
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'videos' },
        (payload) => {
          // Patch local d'une vidéo modifiée (ex : flèche de suivi) sans tout recharger.
          const u = payload.new;
          if (!u?.id) return;
          setVideos(prev => prev.map(v =>
            v.id === u.id ? { ...v, ...u, profiles: v.profiles, likes: v.likes } : v
          ));
        })
      // L'abonnement aux modifications de `profiles`, toutes lignes
      // confondues, a été retiré : il réveillait chaque appareil connecté
      // à chaque changement de profil de qui que ce soit, pour rafraîchir
      // un avatar. Le nom et l'avatar se mettent à jour au prochain
      // chargement du fil, ce qui est un prix très inférieur.
      .subscribe();
    return () => { supabase.removeChannel(channel); };
    // `chargerFeed` est stabilisée par useCallback : la citer ici ne
    // provoque aucun réabonnement.
  }, [chargerFeed]);

  const loadProfile = async (userId) => {
    // `get_my_profile()` plutôt qu'un select : elle seule donne accès aux
    // colonnes privées (date de naissance, téléphone), dont le formulaire
    // de profil a besoin. Elle ne peut renvoyer que la ligne de l'appelant.
    const { data, error } = await supabase.rpc('get_my_profile');
    if (error) {
      console.error('Erreur chargement profil:', error);
      return;
    }
    // Auto-sync de l'âge en cache si birthdate existe (l'âge change chaque année)
    if (data?.birthdate) {
      const liveAge = computeAge(data.birthdate);
      if (liveAge !== null && liveAge !== data.age) {
        supabase.from('profiles').update({ age_private: liveAge }).eq('id', userId)
          .then(({ error: upErr }) => {
            if (upErr) console.warn('Auto-sync âge échec:', upErr.message);
          });
        // Miroir immédiat en mémoire, en respectant « masquer mon âge » :
        // c'est ce que renverra la colonne générée au prochain chargement.
        data.age = data.hide_age ? null : liveAge;
      }
    }
    // Conditions cochées à l'inscription : on les enregistre AVANT d'afficher
    // le profil, sans quoi l'écran d'acceptation surgirait un instant.
    if (data && !conditionsAJour(data) && aUneAcceptationEnAttente()) {
      if (await enregistrerAcceptationEnAttente()) data.terms_version = VERSION_CONDITIONS;
    }
    setUserProfile(data);
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthLoading(false);
      if (session) loadProfile(session.user.id);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // Un lien « mot de passe oublié » ouvre une session de récupération
      // comme n'importe quelle connexion. Sans cette interception, la
      // personne se retrouverait simplement connectée, et l'écran qui lui
      // permet de choisir un nouveau mot de passe ne s'afficherait jamais.
      if (event === 'PASSWORD_RECOVERY') setRecuperationMdp(true);
      setSession(session);
      if (session) loadProfile(session.user.id);
      else setUserProfile(null);
    });

    return () => subscription.unsubscribe();
  }, []);
  // Onboarding des permissions natives : à la 1ère ouverture sur mobile, une fois connecté
  useEffect(() => {
    if (!session) return;
    let cancel = false;
    (async () => {
      const native = await isNativeApp();
      let done = false;
      try { done = localStorage.getItem(ONBOARD_FLAG) === '1'; } catch {}
      if (!cancel && native && !done) setPermsOnboard(true);
    })();
    return () => { cancel = true; };
  }, [session]);

  const [mode, setMode] = useState('athlete');
  // Synchroniser le mode avec le rôle du profil Supabase (3 valeurs possibles)
  useEffect(() => {
    if (userProfile) {
      setMode(getUserRole(userProfile)); // 'athlete' | 'recruiter' | 'observer'
    }
  }, [userProfile]);
  const [tab, setTab] = useState('feed');
  const [activeChat, setActiveChat] = useState(null);

  // ─── SHORTLIST SUPABASE (recruteurs uniquement) ────────────────
  // Map<athleteUuid, { status, created_at }>
  const [dbShortlist, setDbShortlist] = useState(new Map());

  const loadDbShortlist = async (recruiterId) => {
    const { data, error } = await supabase
      .from('shortlist')
      .select('athlete_id, status, created_at')
      .eq('recruiter_id', recruiterId);
    if (error) { console.error('Erreur chargement shortlist:', error); return; }
    const map = new Map();
    for (const row of data) map.set(row.athlete_id, { status: row.status, created_at: row.created_at });
    setDbShortlist(map);
  };

  const addToDbShortlist = async (athleteId) => {
    if (!userProfile?.id) return;
    const { error } = await supabase.from('shortlist').insert({
      recruiter_id: userProfile.id, athlete_id: athleteId, status: 'en_attente',
    });
    if (error) { console.error('Erreur ajout shortlist:', error); return; }
    setDbShortlist(prev => new Map(prev).set(athleteId, { status: 'en_attente', created_at: new Date().toISOString() }));
  };

  const updateDbShortlistStatus = async (athleteId, status) => {
    if (!userProfile?.id) return;
    const { error } = await supabase.from('shortlist')
      .update({ status })
      .eq('recruiter_id', userProfile.id).eq('athlete_id', athleteId);
    if (error) { console.error('Erreur update statut:', error); return; }
    setDbShortlist(prev => {
      const next = new Map(prev);
      const cur = next.get(athleteId);
      if (cur) next.set(athleteId, { ...cur, status });
      return next;
    });
  };

  const removeFromDbShortlist = async (athleteId) => {
    if (!userProfile?.id) return;
    const { error } = await supabase.from('shortlist')
      .delete().eq('recruiter_id', userProfile.id).eq('athlete_id', athleteId);
    if (error) { console.error('Erreur suppression shortlist:', error); return; }
    setDbShortlist(prev => { const next = new Map(prev); next.delete(athleteId); return next; });
  };

  // Charge la shortlist quand un recruteur se connecte
  useEffect(() => {
    if (userProfile?.is_recruiter && userProfile?.id) {
      loadDbShortlist(userProfile.id);
    } else {
      setDbShortlist(new Map());
    }
  }, [userProfile?.id, userProfile?.is_recruiter]);

  // Realtime : rafraîchir la shortlist quand un statut change (ex: confirmation de signature par l'athlète)
  useEffect(() => {
    if (!userProfile?.is_recruiter || !userProfile?.id) return;
    const channel = supabase
      .channel(`shortlist-${userProfile.id}`)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'shortlist',
          filter: `recruiter_id=eq.${userProfile.id}` },
        () => loadDbShortlist(userProfile.id))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userProfile?.id, userProfile?.is_recruiter]);

  // Ce bloc chargeait l'engagement par quatre requêtes — toutes les lignes
  // de `likes`, `comments`, `shares`, plus « mes likes » — pour les compter
  // en JavaScript, et recommençait à chaque changement de la liste des
  // vidéos. Il écrasait de surcroît tout l'état, ce qui aurait effacé
  // l'engagement des pages déjà chargées.
  //
  // `get_feed` rend les quatre compteurs, maintenus par trigger, et
  // `viewer_liked`. L'engagement est donc rempli au fil des pages, dans
  // `chargerFeed`, sans une seule requête supplémentaire.

  // ─── ACTIONS LIKE / COMMENT / SHARE ──────────────────────────
  const toggleLike = async (videoId) => {
    if (!userProfile?.id) return;
    const cur = engagement[videoId];
    const wasLiked = cur?.likedByMe;
    // Optimistic update
    setEngagement(prev => ({
      ...prev,
      [videoId]: {
        ...prev[videoId],
        likedByMe: !wasLiked,
        likes: (prev[videoId]?.likes || 0) + (wasLiked ? -1 : 1),
      },
    }));
    if (wasLiked) {
      const { error } = await supabase.from('likes')
        .delete().eq('user_id', userProfile.id).eq('video_id', videoId);
      if (error) console.error('Erreur unlike:', error);
    } else {
      const { error } = await supabase.from('likes')
        .insert({ user_id: userProfile.id, video_id: videoId });
      if (error) console.error('Erreur like:', error);
    }
  };

  const addComment = async (videoId, body) => {
    if (!userProfile?.id || !body.trim()) return null;
    const { data, error } = await supabase.from('comments')
      .insert({ user_id: userProfile.id, video_id: videoId, body: body.trim() })
      .select('*, profiles!comments_user_id_fkey(full_name)')
      .single();
    if (error) { console.error('Erreur commentaire:', error); return null; }
    setEngagement(prev => ({
      ...prev,
      [videoId]: { ...prev[videoId], comments: (prev[videoId]?.comments || 0) + 1 },
    }));
    return data;
  };

  const deleteComment = async (videoId, commentId) => {
    const { error } = await supabase.from('comments').delete().eq('id', commentId);
    if (error) { console.error('Erreur suppression commentaire:', error); return false; }
    setEngagement(prev => ({
      ...prev,
      [videoId]: { ...prev[videoId], comments: Math.max(0, (prev[videoId]?.comments || 0) - 1) },
    }));
    return true;
  };

  // ─── PROFIL : mise à jour ────────────────────────────────────
  const updateProfile = async (updates) => {
    if (!userProfile?.id) return { error: 'Non connecté' };
    // `.select()` sans argument demanderait toutes les colonnes, ce que la
    // base refuse désormais. On relit par `get_my_profile()`, qui rend en
    // prime les colonnes privées et les colonnes générées (ville et âge
    // masqués) recalculées après l'écriture.
    const { error } = await supabase.from('profiles')
      .update(updates).eq('id', userProfile.id);
    if (error) { console.error('Erreur update profil:', error); return { error: error.message }; }
    const { data, error: relecture } = await supabase.rpc('get_my_profile');
    if (relecture) { console.error('Erreur relecture profil:', relecture); return { error: relecture.message }; }
    setUserProfile(data);
    return { data };
  };

  // ─── MESSAGES : conversations groupées + envoi + realtime ─────
  // conversations: [{ otherId, otherProfile, lastMessage, unreadCount }]
  const [conversations, setConversations] = useState([]);

  const loadConversations = async (currentUserId) => {
    if (!currentUserId) return;
    const { data, error } = await supabase
      .from('messages')
      .select('id, sender_id, receiver_id, content, read, created_at, video_id')
      .or(`sender_id.eq.${currentUserId},receiver_id.eq.${currentUserId}`)
      .order('created_at', { ascending: false });
    if (error) { console.error('Erreur chargement messages:', error); return; }

    // Groupe par interlocuteur
    const byOther = new Map();
    for (const m of data || []) {
      const otherId = m.sender_id === currentUserId ? m.receiver_id : m.sender_id;
      if (!otherId) continue;
      if (!byOther.has(otherId)) {
        byOther.set(otherId, { otherId, lastMessage: m, unreadCount: 0 });
      }
      const conv = byOther.get(otherId);
      // Compter les non-lus reçus
      if (m.receiver_id === currentUserId && !m.read) conv.unreadCount++;
    }

    const otherIds = Array.from(byOther.keys());
    if (otherIds.length === 0) { setConversations([]); return; }

    const { data: profs, error: pErr } = await supabase
      .from('profiles')
      .select('id, full_name, is_recruiter, role, organization, sport, avatar_url, level, verified')
      .in('id', otherIds);
    if (pErr) { console.error('Erreur chargement profils messages:', pErr); return; }

    const profileMap = new Map();
    for (const p of profs || []) profileMap.set(p.id, p);

    const list = Array.from(byOther.values())
      .map(c => ({ ...c, otherProfile: profileMap.get(c.otherId) }))
      .filter(c => c.otherProfile)
      .sort((a, b) => new Date(b.lastMessage.created_at) - new Date(a.lastMessage.created_at));
    setConversations(list);
  };

  // Charger les conversations quand l'utilisateur change
  useEffect(() => {
    if (userProfile?.id) loadConversations(userProfile.id);
    else setConversations([]);
  }, [userProfile?.id]);

  // Realtime : recharger conversations à chaque nouveau message me concernant
  useEffect(() => {
    if (!userProfile?.id) return;
    const channel = supabase
      .channel('messages-feed-' + userProfile.id)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'messages',
          filter: `receiver_id=eq.${userProfile.id}` },
        () => loadConversations(userProfile.id))
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'messages',
          filter: `sender_id=eq.${userProfile.id}` },
        () => loadConversations(userProfile.id))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userProfile?.id]);

  // Realtime : patcher les profils embarqués dans les conversations
  // dès qu'un utilisateur modifie son profil (nom, avatar, niveau…).
  useEffect(() => {
    if (!userProfile?.id) return;
    const channel = supabase
      .channel(`conversations-profiles-${userProfile.id}`)
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles' },
        (payload) => {
          const updated = payload.new;
          if (!updated?.id) return;
          setConversations(prev => prev.map(c =>
            c.otherId === updated.id
              ? { ...c, otherProfile: { ...c.otherProfile, ...updated } }
              : c
          ));
        })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userProfile?.id]);

  // ─── Candidatures (applications) : athlète → recruteur ────────────
  // L'athlète voit « Candidatures envoyées » (avec statut), le recruteur voit
  // « Candidatures reçues » (avec Accepter / Refuser).
  const [applications, setApplications] = useState([]);
  const loadApplications = async (profile) => {
    if (!profile?.id) return;
    const role = getUserRole(profile);
    if (role !== 'athlete' && role !== 'recruiter') { setApplications([]); return; }
    const meCol = role === 'recruiter' ? 'recruiter_id' : 'athlete_id';
    const otherCol = role === 'recruiter' ? 'athlete_id' : 'recruiter_id';
    const { data, error } = await supabase.from('applications')
      .select('*').eq(meCol, profile.id).order('created_at', { ascending: false });
    if (error) { console.error('Erreur chargement candidatures:', error); return; }
    const rows = data || [];
    const otherIds = Array.from(new Set(rows.map(r => r[otherCol]).filter(Boolean)));
    const profMap = new Map();
    if (otherIds.length) {
      const { data: profs } = await supabase.from('profiles')
        .select('id, full_name, avatar_url, sport, level, organization, is_recruiter, role, verified, city, position, age, hide_location')
        .in('id', otherIds);
      for (const p of profs || []) profMap.set(p.id, p);
    }
    setApplications(rows.map(r => ({ ...r, otherProfile: profMap.get(r[otherCol]) || null })));
  };
  useEffect(() => {
    if (userProfile?.id) loadApplications(userProfile);
    else setApplications([]);
  }, [userProfile?.id, userProfile?.role]);
  // Realtime : recharge à chaque changement de candidature me concernant
  useEffect(() => {
    if (!userProfile?.id) return;
    const role = getUserRole(userProfile);
    if (role !== 'athlete' && role !== 'recruiter') return;
    const col = role === 'recruiter' ? 'recruiter_id' : 'athlete_id';
    const channel = supabase
      .channel('applications-' + userProfile.id)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'applications', filter: `${col}=eq.${userProfile.id}` },
        () => loadApplications(userProfile))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userProfile?.id, userProfile?.role]);

  // Recruteur : accepte / refuse une candidature reçue
  const decideApplication = async (appId, status) => {
    const { data, error } = await supabase.from('applications')
      .update({ status, decided_at: new Date().toISOString() }).eq('id', appId).select();
    if (error || !data || data.length === 0) {
      console.error('Erreur décision candidature:', error);
      alert("La décision n'a pas pu être enregistrée. Réessaie dans un instant.");
      return;
    }
    setApplications(prev => prev.map(a => a.id === appId ? { ...a, ...data[0] } : a));
  };

  // ─── Propositions (proposals) : recruteur → athlète ───────────────
  // Le recruteur voit « Propositions envoyées » (statut), l'athlète voit
  // « Propositions reçues » (Accepter / Refuser).
  const [proposals, setProposals] = useState([]);
  const loadProposals = async (profile) => {
    if (!profile?.id) return;
    const role = getUserRole(profile);
    if (role !== 'athlete' && role !== 'recruiter') { setProposals([]); return; }
    const meCol = role === 'recruiter' ? 'recruiter_id' : 'athlete_id';
    const otherCol = role === 'recruiter' ? 'athlete_id' : 'recruiter_id';
    const { data, error } = await supabase.from('proposals')
      .select('*').eq(meCol, profile.id).order('created_at', { ascending: false });
    if (error) { console.error('Erreur chargement propositions:', error); return; }
    const rows = data || [];
    const otherIds = Array.from(new Set(rows.map(r => r[otherCol]).filter(Boolean)));
    const profMap = new Map();
    if (otherIds.length) {
      const { data: profs } = await supabase.from('profiles')
        .select('id, full_name, avatar_url, sport, level, organization, is_recruiter, role, verified, city, position, age, hide_location')
        .in('id', otherIds);
      for (const p of profs || []) profMap.set(p.id, p);
    }
    setProposals(rows.map(r => ({ ...r, otherProfile: profMap.get(r[otherCol]) || null })));
  };
  useEffect(() => {
    if (userProfile?.id) loadProposals(userProfile);
    else setProposals([]);
  }, [userProfile?.id, userProfile?.role]);
  useEffect(() => {
    if (!userProfile?.id) return;
    const role = getUserRole(userProfile);
    if (role !== 'athlete' && role !== 'recruiter') return;
    const col = role === 'recruiter' ? 'recruiter_id' : 'athlete_id';
    const channel = supabase
      .channel('proposals-' + userProfile.id)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'proposals', filter: `${col}=eq.${userProfile.id}` },
        () => loadProposals(userProfile))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userProfile?.id, userProfile?.role]);

  // Recruteur : statut de MA proposition par athlète (pour le profil visité)
  const proposalStatusByAthlete = useMemo(() => {
    const m = new Map();
    if (getUserRole(userProfile) === 'recruiter') {
      for (const p of proposals) m.set(p.athlete_id, p.status || 'sent');
    }
    return m;
  }, [proposals, userProfile?.role]);

  // Recruteur : cible de la proposition en cours (ouvre le modal)
  const [proposeTarget, setProposeTarget] = useState(null);
  const sendProposal = async (athleteId, message) => {
    if (!userProfile?.id || !athleteId) return { error: 'Données manquantes' };
    const { error } = await supabase.from('proposals').insert({
      recruiter_id: userProfile.id, athlete_id: athleteId,
      message: (message || '').trim() || null, sport: userProfile.sport || null,
    });
    if (error) {
      if (error.code === '23505') return { error: 'Tu as déjà fait une proposition à cet athlète.' };
      return { error: error.message };
    }
    loadProposals(userProfile);
    return { ok: true };
  };
  const decideProposal = async (propId, status) => {
    const { data, error } = await supabase.from('proposals')
      .update({ status, decided_at: new Date().toISOString() }).eq('id', propId).select();
    if (error || !data || data.length === 0) {
      console.error('Erreur décision proposition:', error);
      alert("La décision n'a pas pu être enregistrée. Réessaie dans un instant.");
      return;
    }
    setProposals(prev => prev.map(p => p.id === propId ? { ...p, ...data[0] } : p));
  };

  // ─── Essais (appointments) : recruteur propose, athlète confirme ──
  // Recruteur : « Emploi du temps ». Athlète : « Essais » (Confirmer / Décliner).
  const [appointments, setAppointments] = useState([]);
  const loadAppointments = async (profile) => {
    if (!profile?.id) return;
    const role = getUserRole(profile);
    if (role !== 'athlete' && role !== 'recruiter') { setAppointments([]); return; }
    const meCol = role === 'recruiter' ? 'recruiter_id' : 'athlete_id';
    const otherCol = role === 'recruiter' ? 'athlete_id' : 'recruiter_id';
    const { data, error } = await supabase.from('appointments')
      .select('*').eq(meCol, profile.id).order('starts_at', { ascending: true });
    if (error) { console.error('Erreur chargement essais:', error); return; }
    const rows = data || [];
    const otherIds = Array.from(new Set(rows.map(r => r[otherCol]).filter(Boolean)));
    const profMap = new Map();
    if (otherIds.length) {
      const { data: profs } = await supabase.from('profiles')
        .select('id, full_name, avatar_url, sport, level, organization, is_recruiter, role, verified, city, position')
        .in('id', otherIds);
      for (const p of profs || []) profMap.set(p.id, p);
    }
    setAppointments(rows.map(r => ({ ...r, otherProfile: profMap.get(r[otherCol]) || null })));
  };
  useEffect(() => {
    if (userProfile?.id) loadAppointments(userProfile);
    else setAppointments([]);
  }, [userProfile?.id, userProfile?.role]);
  useEffect(() => {
    if (!userProfile?.id) return;
    const role = getUserRole(userProfile);
    if (role !== 'athlete' && role !== 'recruiter') return;
    const col = role === 'recruiter' ? 'recruiter_id' : 'athlete_id';
    const channel = supabase
      .channel('appointments-' + userProfile.id)
      .on('postgres_changes',
        { event: '*', schema: 'public', table: 'appointments', filter: `${col}=eq.${userProfile.id}` },
        () => loadAppointments(userProfile))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userProfile?.id, userProfile?.role]);

  const [trialTarget, setTrialTarget] = useState(null); // athlète ciblé par un essai
  const createAppointment = async (athleteId, startsAtISO, location, note) => {
    if (!userProfile?.id || !athleteId || !startsAtISO) return { error: 'Données manquantes' };
    const { error } = await supabase.from('appointments').insert({
      recruiter_id: userProfile.id, athlete_id: athleteId, starts_at: startsAtISO,
      location: (location || '').trim() || null, note: (note || '').trim() || null,
    });
    if (error) return { error: error.message };
    loadAppointments(userProfile);
    return { ok: true };
  };
  const decideAppointment = async (apptId, status) => {
    const { data, error } = await supabase.from('appointments')
      .update({ status, decided_at: new Date().toISOString() }).eq('id', apptId).select();
    if (error || !data || data.length === 0) {
      console.error('Erreur décision essai:', error);
      alert("La décision n'a pas pu être enregistrée. Réessaie dans un instant.");
      return;
    }
    setAppointments(prev => prev.map(a => a.id === apptId ? { ...a, ...data[0] } : a));
  };

  const sendMessage = async (receiverId, content, videoId = null) => {
    if (!userProfile?.id || !content.trim()) return null;
    const payload = {
      sender_id: userProfile.id,
      receiver_id: receiverId,
      content: content.trim(),
    };
    if (videoId) payload.video_id = videoId;
    const { data, error } = await supabase.from('messages')
      .insert(payload).select().single();
    if (error) { console.error('Erreur envoi message:', error); return null; }
    return data;
  };

  // ─── NOTES sur athlètes (recruteurs uniquement) ────────────
  const loadAthleteNote = async (athleteId) => {
    if (!userProfile?.id) return null;
    // Charge la note où je suis recruiter OU où je suis dans shared_with
    const { data, error } = await supabase
      .from('notes')
      .select('id, body, recruiter_id, shared_with, created_at, updated_at')
      .eq('athlete_id', athleteId)
      .or(`recruiter_id.eq.${userProfile.id},shared_with.cs.{${userProfile.id}}`)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) { console.error('Erreur loadAthleteNote:', error); return null; }
    return data;
  };

  // Mettre à jour le partage d'une note (le owner uniquement)
  const updateNoteShare = async (noteId, sharedWithArr) => {
    if (!userProfile?.id) return { error: 'Non connecté' };
    const { error } = await supabase.from('notes')
      .update({ shared_with: sharedWithArr })
      .eq('id', noteId);
    if (error) { console.error('Erreur updateNoteShare:', error); return { error: error.message }; }
    return {};
  };

  const saveAthleteNote = async (athleteId, body, existingId) => {
    if (!userProfile?.id) return { error: 'Non connecté' };
    if (existingId) {
      const { data, error } = await supabase.from('notes')
        .update({ body, updated_at: new Date().toISOString() })
        .eq('id', existingId)
        .select().single();
      if (error) { console.error('Erreur saveAthleteNote update:', error); return { error: error.message }; }
      return { data };
    } else {
      const { data, error } = await supabase.from('notes')
        .insert({ recruiter_id: userProfile.id, athlete_id: athleteId, body })
        .select().single();
      if (error) { console.error('Erreur saveAthleteNote insert:', error); return { error: error.message }; }
      return { data };
    }
  };

  // ─── VIDÉOS SAUVEGARDÉES (bookmark / favoris) ────────────────
  const [savedVideoIds, setSavedVideoIds] = useState(new Set());

  const loadSavedVideoIds = async (uid) => {
    if (!uid) return;
    const { data, error } = await supabase
      .from('saved_videos').select('video_id').eq('user_id', uid);
    if (error) { console.error('Erreur load saved videos:', error); return; }
    setSavedVideoIds(new Set((data || []).map(r => r.video_id)));
  };

  useEffect(() => {
    if (userProfile?.id) loadSavedVideoIds(userProfile.id);
    else setSavedVideoIds(new Set());
  }, [userProfile?.id]);

  const toggleSaveVideo = async (videoId) => {
    if (!userProfile?.id) return;
    const isSaved = savedVideoIds.has(videoId);
    // Optimistic
    setSavedVideoIds(prev => {
      const next = new Set(prev);
      if (isSaved) next.delete(videoId); else next.add(videoId);
      return next;
    });
    if (isSaved) {
      const { error } = await supabase.from('saved_videos').delete()
        .eq('user_id', userProfile.id).eq('video_id', videoId);
      if (error) {
        console.error('Erreur unsave:', error);
        setSavedVideoIds(prev => new Set(prev).add(videoId));
      }
    } else {
      const { error } = await supabase.from('saved_videos')
        .insert({ user_id: userProfile.id, video_id: videoId });
      if (error) {
        console.error('Erreur save:', error);
        setSavedVideoIds(prev => { const n = new Set(prev); n.delete(videoId); return n; });
      }
    }
  };

  const loadSavedVideos = async (uid) => {
    if (!uid) return [];
    const { data, error } = await supabase
      .from('saved_videos')
      .select(`
        video_id, created_at,
        video:videos!saved_videos_video_id_fkey(id, title, description, video_url, thumbnail_url, sport, position, video_type, user_id,
          profiles!videos_user_id_fkey(id, full_name, avatar_url))
      `)
      .eq('user_id', uid)
      .order('created_at', { ascending: false });
    if (error) { console.error('Erreur loadSavedVideos:', error); return []; }
    // Un ancien lien YouTube enregistré n'a pas de fichier : il ne s'affiche plus.
    return (data || []).map(r => r.video).filter(v => v?.video_url);
  };

  // Mise à jour des liens externes (réseaux sociaux + apps fitness)
  const updateSocialLinks = async (newLinks) => {
    if (!userProfile?.id) return { error: 'Non connecté' };
    const { data, error } = await supabase.from('profiles')
      .update({ social_links: newLinks })
      .eq('id', userProfile.id)
      .select().single();
    if (error) { console.error('Erreur updateSocialLinks:', error); return { error: error.message }; }
    setUserProfile(data);
    return { data };
  };

  const deleteVideo = async (videoId) => {
    if (!userProfile?.id) return { error: 'Non connecté' };
    // 1) Récupère les URLs Storage avant suppression pour pouvoir nettoyer le bucket
    const { data: vRow } = await supabase.from('videos')
      .select('video_url, thumbnail_url, user_id')
      .eq('id', videoId).maybeSingle();

    const { error } = await supabase.from('videos').delete().eq('id', videoId);
    if (error) { console.error('Erreur deleteVideo:', error); return { error: error.message }; }

    // 2) Si la vidéo était uploadée, on supprime aussi les fichiers du bucket "videos"
    if (vRow?.video_url || vRow?.thumbnail_url) {
      const pathsToRemove = [];
      const extractPath = (url) => {
        try {
          // public URL = .../storage/v1/object/public/videos/<path>
          const m = url?.match(/\/storage\/v1\/object\/public\/videos\/(.+)$/);
          return m ? decodeURIComponent(m[1]) : null;
        } catch { return null; }
      };
      const vp = extractPath(vRow.video_url);
      const tp = extractPath(vRow.thumbnail_url);
      if (vp) pathsToRemove.push(vp);
      if (tp) pathsToRemove.push(tp);
      if (pathsToRemove.length > 0) {
        const { error: rmErr } = await supabase.storage.from('videos').remove(pathsToRemove);
        if (rmErr) console.warn('Nettoyage Storage videos:', rmErr.message);
      }
    }

    // Optimistic local removal
    setVideos(prev => prev.filter(v => v.id !== videoId));
    return {};
  };

  const deleteMessage = async (messageId) => {
    if (!userProfile?.id) return { error: 'Non connecté' };
    const { error } = await supabase.from('messages').delete().eq('id', messageId);
    if (error) { console.error('Erreur deleteMessage:', error); return { error: error.message }; }
    return {};
  };

  const markConversationAsRead = async (otherId) => {
    if (!userProfile?.id) return;
    const { error } = await supabase.from('messages')
      .update({ read: true })
      .eq('receiver_id', userProfile.id)
      .eq('sender_id', otherId)
      .eq('read', false);
    if (error) { console.error('Erreur mark read:', error); return; }
    // Optimistic local update
    setConversations(prev => prev.map(c => c.otherId === otherId ? { ...c, unreadCount: 0 } : c));
  };

  // ─── NOTIFICATIONS ──────────────────────────────────────────
  const [notifications, setNotifications] = useState([]);
  const [notifUnread, setNotifUnread] = useState(0);

  const loadNotifications = async (userId) => {
    if (!userId) return;
    const { data, error } = await supabase
      .from('notifications')
      .select('*, actor:profiles!notifications_actor_id_fkey(id, full_name, avatar_url)')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);
    if (error) { console.error('Erreur loadNotifications:', error); return; }
    setNotifications(data || []);
    setNotifUnread((data || []).filter(n => !n.read).length);
  };

  useEffect(() => {
    if (userProfile?.id) loadNotifications(userProfile.id);
    else { setNotifications([]); setNotifUnread(0); }
  }, [userProfile?.id]);

  // Realtime sur notifications
  useEffect(() => {
    if (!userProfile?.id) return;
    const channel = supabase
      .channel('notifications-' + userProfile.id)
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications',
          filter: `user_id=eq.${userProfile.id}` },
        (payload) => {
          setNotifications(prev => [payload.new, ...prev].slice(0, 50));
          if (!payload.new.read) setNotifUnread(c => c + 1);
        })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [userProfile?.id]);

  const markAllNotificationsRead = async () => {
    if (!userProfile?.id || notifUnread === 0) return;
    const { error } = await supabase.from('notifications')
      .update({ read: true })
      .eq('user_id', userProfile.id)
      .eq('read', false);
    if (error) { console.error('Erreur markAllNotificationsRead:', error); return; }
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    setNotifUnread(0);
  };

  const deleteNotification = async (id) => {
    const { error } = await supabase.from('notifications').delete().eq('id', id);
    if (error) { console.error('Erreur deleteNotification:', error); return; }
    setNotifications(prev => prev.filter(n => n.id !== id));
    setNotifUnread(prev => {
      const removed = notifications.find(n => n.id === id);
      return removed && !removed.read ? Math.max(0, prev - 1) : prev;
    });
  };

  // ─── SIGNED POSTS (photos avec joueurs signés) ─────────────
  const loadSignedPosts = async (recruiterId) => {
    if (!recruiterId) return [];
    const { data, error } = await supabase
      .from('signed_posts')
      .select('*, athlete:profiles!signed_posts_athlete_id_fkey(id, full_name, avatar_url, sport)')
      .eq('recruiter_id', recruiterId)
      .order('created_at', { ascending: false });
    if (error) { console.error('Erreur loadSignedPosts:', error); return []; }
    return data || [];
  };

  const createSignedPost = async (file, caption, athleteId) => {
    if (!userProfile?.id || !file) return { error: 'Données manquantes' };
    const { url, error: upErr } = await uploadImage(file, 'signed-posts', userProfile.id);
    if (upErr) return { error: upErr };
    const { data, error: insErr } = await supabase.from('signed_posts').insert({
      recruiter_id: userProfile.id,
      athlete_id: athleteId || null,
      image_url: url,
      caption: caption?.trim() || null,
    }).select().single();
    if (insErr) { console.error('Erreur création signed post:', insErr); return { error: insErr.message }; }
    return { data };
  };

  const deleteSignedPost = async (postId) => {
    const { error } = await supabase.from('signed_posts').delete().eq('id', postId);
    if (error) { console.error('Erreur suppression signed post:', error); return { error: error.message }; }
    return {};
  };

  // Liste des athlètes signés (pour le select dans la modal)
  const loadSignedAthletes = async (recruiterId) => {
    if (!recruiterId) return [];
    const { data, error } = await supabase
      .from('shortlist')
      .select('athlete_id, athlete:profiles!shortlist_athlete_id_fkey(id, full_name, avatar_url, sport)')
      .eq('recruiter_id', recruiterId)
      .eq('status', 'signe');
    if (error) { console.error('Erreur loadSignedAthletes:', error); return []; }
    return (data || []).map(r => r.athlete).filter(Boolean);
  };

  // ─── CANDIDATURES (athlète → recruteurs) ────────────────────
  // Renvoie le set des recruteurs déjà contactés (pour griser dans la modale)
  const loadMyApplications = async (athleteId) => {
    if (!athleteId) return new Set();
    const { data, error } = await supabase
      .from('applications').select('recruiter_id').eq('athlete_id', athleteId);
    if (error) { console.error('Erreur loadMyApplications:', error); return new Set(); }
    return new Set((data || []).map(r => r.recruiter_id));
  };

  // Envoi groupé de candidatures + message dans la conversation
  // videoIds : tableau de uuids de vidéos à joindre (optionnel)
  const sendApplications = async (recruiterIds, messageText, videoIds = []) => {
    if (!userProfile?.id || recruiterIds.length === 0) return { error: 'Données manquantes' };
    const trimmed = (messageText || '').trim();
    const playerName = userProfile.full_name || 'Un athlète';

    // Pré-charger les vidéos jointes pour construire les URLs dans le message
    let attachedVideos = [];
    if (videoIds.length > 0) {
      const { data } = await supabase.from('videos')
        .select('id, title, video_url').in('id', videoIds);
      attachedVideos = data || [];
    }
    const videosBlock = attachedVideos.length === 0 ? '' :
      `\n\nVidéos jointes :\n` + attachedVideos.map(v => `• ${v.title || 'Vidéo'} — ${v.video_url}`).join('\n');

    let sent = 0; let skipped = 0; const errors = [];
    for (const rid of recruiterIds) {
      const { error: aErr } = await supabase.from('applications').insert({
        athlete_id: userProfile.id,
        recruiter_id: rid,
        message: trimmed || null,
        sport: userProfile.sport || null,
        video_ids: videoIds,
      });
      if (aErr) {
        if (aErr.code === '23505' || aErr.message?.includes('unique')) { skipped++; continue; }
        errors.push(aErr.message); continue;
      }
      // Message visible dans la conversation (inclut les liens vidéos si présents)
      const body = `${playerName} se présente\n\n${trimmed || '(sans message)'}${videosBlock}`;
      await supabase.from('messages').insert({
        sender_id: userProfile.id, receiver_id: rid, content: body,
      });
      sent++;
    }
    return { sent, skipped, errors };
  };

  // ─── Signatures (workflow anti-fraude) ──────────────────────
  // Map<athleteId, { id, status, recruiter_message }> des demandes pending
  // créées par moi (recruteur) — pour griser le statut Signé pendant l'attente
  const [pendingSignings, setPendingSignings] = useState(new Map());

  const loadMyPendingSignings = async (recruiterId) => {
    if (!recruiterId) return;
    const { data, error } = await supabase
      .from('signing_confirmations')
      .select('id, athlete_id, status, recruiter_message')
      .eq('recruiter_id', recruiterId)
      .eq('status', 'pending');
    if (error) { console.error('Erreur loadMyPendingSignings:', error); return; }
    const m = new Map();
    for (const r of data || []) m.set(r.athlete_id, r);
    setPendingSignings(m);
  };

  useEffect(() => {
    if (userProfile?.is_recruiter && userProfile?.id) loadMyPendingSignings(userProfile.id);
    else setPendingSignings(new Map());
  }, [userProfile?.id, userProfile?.is_recruiter]);

  // Recruteur demande une confirmation de signature
  const requestSigningConfirmation = async (athleteId, message) => {
    if (!userProfile?.id) return { error: 'Non connecté' };
    // 1. Créer la demande
    const { data: conf, error: insErr } = await supabase
      .from('signing_confirmations')
      .insert({
        recruiter_id: userProfile.id,
        athlete_id: athleteId,
        recruiter_message: message?.trim() || null,
      })
      .select().single();
    if (insErr) { console.error('Erreur création signing:', insErr); return { error: insErr.message }; }

    // 2. Passer le statut shortlist à signe_pending
    await supabase.from('shortlist')
      .update({ status: 'signe_pending' })
      .eq('recruiter_id', userProfile.id).eq('athlete_id', athleteId);
    setDbShortlist(prev => {
      const next = new Map(prev);
      const cur = next.get(athleteId);
      if (cur) next.set(athleteId, { ...cur, status: 'signe_pending' });
      return next;
    });

    // 3. Envoyer un message au joueur
    const recruiterName = userProfile.full_name || 'Un recruteur';
    const body = `${recruiterName} a déclaré t'avoir signé. Confirme ou refuse depuis cette conversation.`
      + (message?.trim() ? `\n\nMessage : « ${message.trim()} »` : '');
    await supabase.from('messages').insert({
      sender_id: userProfile.id,
      receiver_id: athleteId,
      content: body,
    });

    setPendingSignings(prev => new Map(prev).set(athleteId, conf));
    return { data: conf };
  };

  // Athlete confirme ou refuse une signature
  const respondToSigning = async (confirmationId, accepted, reply) => {
    if (!userProfile?.id) return { error: 'Non connecté' };
    const newStatus = accepted ? 'confirmed' : 'refused';

    const { data: conf, error: upErr } = await supabase
      .from('signing_confirmations')
      .update({
        status: newStatus,
        athlete_reply: reply?.trim() || null,
        decided_at: new Date().toISOString(),
      })
      .eq('id', confirmationId)
      .eq('athlete_id', userProfile.id)
      .select().single();
    if (upErr) { console.error('Erreur respondToSigning:', upErr); return { error: upErr.message }; }

    // Le trigger SQL sync_shortlist_on_signing_decision met à jour shortlist.status
    // automatiquement côté serveur (l'athlète n'a pas les droits RLS pour le faire).

    // Envoyer un message de retour au recruteur
    const playerName = userProfile.full_name || 'Le joueur';
    const body = accepted
      ? `${playerName} a confirmé sa signature.` + (reply?.trim() ? `\n\n« ${reply.trim()} »` : '')
      : `${playerName} a refusé la déclaration de signature.` + (reply?.trim() ? `\n\nRaison : « ${reply.trim()} »` : '');
    await supabase.from('messages').insert({
      sender_id: userProfile.id,
      receiver_id: conf.recruiter_id,
      content: body,
    });

    return { data: conf };
  };

  // Compte les joueurs signés (status = 'signe') d'un recruteur
  const loadSignedCount = async (recruiterId) => {
    if (!recruiterId) return 0;
    const { count, error } = await supabase
      .from('shortlist')
      .select('athlete_id', { count: 'exact', head: true })
      .eq('recruiter_id', recruiterId)
      .eq('status', 'signe');
    if (error) { console.error('Erreur loadSignedCount:', error); return 0; }
    return count || 0;
  };

  // Charge la signing pending entre l'utilisateur courant et un autre user (peu importe le sens)
  const loadPendingSigningWith = async (otherUserId) => {
    if (!userProfile?.id || !otherUserId) return null;
    const { data, error } = await supabase
      .from('signing_confirmations')
      .select('*')
      .or(`and(recruiter_id.eq.${userProfile.id},athlete_id.eq.${otherUserId}),and(recruiter_id.eq.${otherUserId},athlete_id.eq.${userProfile.id})`)
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) { console.error('Erreur loadPendingSigningWith:', error); return null; }
    return data;
  };

  // ─── SIGNALEMENTS ──────────────────────────────────────────
  const submitReport = async ({ targetType, targetId, reason, description }) => {
    if (!userProfile?.id) return { error: 'Non connecté' };
    const { error } = await supabase.from('reports').insert({
      reporter_id: userProfile.id,
      target_type: targetType,
      target_id: targetId,
      reason,
      description,
    });
    if (error) { console.error('Erreur signalement:', error); return { error: error.message }; }
    return {};
  };

  // ─── ABONNEMENTS (follows) ──────────────────────────────────
  // Set des userIds que l'utilisateur courant suit
  const [myFollowing, setMyFollowing] = useState(new Set());

  // ─── ALGORITHME DE FEED (placé après myFollowing pour éviter ReferenceError) ──

  const scoredVideos = useMemo(() => {
    if (!Array.isArray(videos) || videos.length === 0) return [];
    const now = Date.now();
    const userSport = userProfile?.sport;
    return videos
      .map(v => {
        const createdAt = v.created_at ? new Date(v.created_at).getTime() : now;
        const ageDays = Math.max(0, (now - createdAt) / (1000 * 60 * 60 * 24));
        const recency = Math.exp(-ageDays / 21);
        // `likes_count` vient de `get_feed` ; l'ancienne forme
        // `likes:[{count}]` était celle du select agrégé, disparu avec lui.
        const likesCount = v.likes_count ?? v.likes?.[0]?.count ?? 0;
        const likesScore = Math.log(1 + likesCount);
        let prefScore = 0;
        if (userSport && v.sport === userSport) prefScore += 0.3;
        if (v.user_id && myFollowing?.has(v.user_id)) prefScore += 0.6;
        const score = recency * 1.0 + likesScore * 0.35 + prefScore;
        return { ...v, _likesCount: likesCount, _ageDays: ageDays, _score: score };
      })
      .sort((a, b) => b._score - a._score);
  }, [videos, userProfile?.sport, myFollowing]);

  const feedVideos = scoredVideos;

  const loadMyFollowing = async (currentId) => {
    if (!currentId) return;
    const { data, error } = await supabase
      .from('follows').select('following_id').eq('follower_id', currentId);
    if (error) { console.error('Erreur chargement following:', error); return; }
    setMyFollowing(new Set((data || []).map(r => r.following_id)));
  };

  useEffect(() => {
    if (userProfile?.id) loadMyFollowing(userProfile.id);
    else setMyFollowing(new Set());
  }, [userProfile?.id]);

  const followUser = async (userId) => {
    if (!userProfile?.id || userId === userProfile.id) return;
    // Optimistic
    setMyFollowing(prev => new Set(prev).add(userId));
    const { error } = await supabase.from('follows')
      .insert({ follower_id: userProfile.id, following_id: userId });
    if (error) {
      console.error('Erreur follow:', error);
      setMyFollowing(prev => { const n = new Set(prev); n.delete(userId); return n; });
    }
  };

  const unfollowUser = async (userId) => {
    if (!userProfile?.id) return;
    setMyFollowing(prev => { const n = new Set(prev); n.delete(userId); return n; });
    const { error } = await supabase.from('follows')
      .delete().eq('follower_id', userProfile.id).eq('following_id', userId);
    if (error) {
      console.error('Erreur unfollow:', error);
      setMyFollowing(prev => new Set(prev).add(userId));
    }
  };

  // ─── BLOCAGE ────────────────────────────────────────────────
  // C'est le serveur qui fait respecter le blocage (RLS : vidéos,
  // commentaires, messages, abonnements). Ici, on retire tout de suite ce
  // qui est déjà à l'écran, sans attendre le prochain chargement.
  const bloquerUtilisateur = async (userId) => {
    if (!userProfile?.id || !userId || userId === userProfile.id) return false;
    const { error } = await supabase.from('blocked_users')
      .insert({ blocker_id: userProfile.id, blocked_id: userId });
    // 23505 : déjà bloqué — le résultat voulu est atteint.
    if (error && error.code !== '23505') { console.error('Erreur blocage:', error); return false; }
    setMyFollowing(prev => { const n = new Set(prev); n.delete(userId); return n; });
    setVideos(prev => prev.filter(v => v.user_id !== userId));
    setDbShortlist(prev => {
      if (!prev.has(userId)) return prev;
      const n = new Map(prev); n.delete(userId); return n;
    });
    setConversations(prev => prev.filter(c => c.otherId !== userId));
    return true;
  };

  const debloquerUtilisateur = async (userId) => {
    if (!userProfile?.id || !userId) return false;
    const { error } = await supabase.from('blocked_users')
      .delete().eq('blocker_id', userProfile.id).eq('blocked_id', userId);
    if (error) { console.error('Erreur déblocage:', error); return false; }
    return true;
  };

  // Compteurs (followers + following) pour un user donné
  const loadFollowCounts = async (userId) => {
    if (!userId) return { followers: 0, following: 0 };
    const [followersRes, followingRes] = await Promise.all([
      supabase.from('follows').select('follower_id', { count: 'exact', head: true }).eq('following_id', userId),
      supabase.from('follows').select('following_id', { count: 'exact', head: true }).eq('follower_id', userId),
    ]);
    return { followers: followersRes.count || 0, following: followingRes.count || 0 };
  };

  // Liste des followers ou following d'un user
  const loadFollowList = async (userId, kind) => {
    // kind: 'followers' (qui suit userId) | 'following' (que userId suit)
    const col = kind === 'followers' ? 'follower_id' : 'following_id';
    const filterCol = kind === 'followers' ? 'following_id' : 'follower_id';
    const { data, error } = await supabase
      .from('follows').select(col).eq(filterCol, userId);
    if (error) { console.error('Erreur loadFollowList:', error); return []; }
    const ids = (data || []).map(r => r[col]).filter(Boolean);
    if (ids.length === 0) return [];
    const { data: profs, error: pErr } = await supabase
      .from('profiles').select('id, full_name, is_recruiter, organization, sport, verified').in('id', ids);
    if (pErr) { console.error('Erreur chargement profils:', pErr); return []; }
    return profs || [];
  };

  const recordShare = async (videoId, channel = 'external', sharedWithId = null) => {
    if (!userProfile?.id) return;
    const { error } = await supabase.from('shares').insert({
      user_id: userProfile.id, video_id: videoId, channel, shared_with_id: sharedWithId,
    });
    if (error) { console.error('Erreur partage:', error); return; }
    setEngagement(prev => ({
      ...prev,
      [videoId]: { ...prev[videoId], shares: (prev[videoId]?.shares || 0) + 1 },
    }));
  };

  // Profile editor modal
  const [profileEditorOpen, setProfileEditorOpen] = useState(false);
  // New conversation modal
  const [newConvOpen, setNewConvOpen] = useState(false);
  // Profil utilisateur ouvert (overlay)
  const [selectedProfile, setSelectedProfile] = useState(null);
  const openProfile = async (profile) => {
    if (!profile?.id) return;
    // Affichage immédiat avec ce qu'on a déjà…
    setSelectedProfile(profile);
    // …puis on complète avec le profil COMPLET (bannière, bio, localisation, etc.)
    // quel que soit l'endroit d'où on l'ouvre (feed, partage, messagerie…).
    try {
      const { data } = await supabase.from('profiles').select(COLONNES_PROFIL_PUBLIC).eq('id', profile.id).single();
      if (data) setSelectedProfile(prev => (prev && prev.id === data.id ? data : prev));
    } catch {}
  };

  // FollowsListModal state : { userId, kind: 'followers'|'following' }
  const [followsList, setFollowsList] = useState(null);
  const showFollowList = (userId, kind) => setFollowsList({ userId, kind });

  // ReportModal state : { targetType, targetId, targetLabel }
  const [reportTarget, setReportTarget] = useState(null);
  const openReport = (targetType, targetId, targetLabel) =>
    setReportTarget({ targetType, targetId, targetLabel });

  // SignRequestModal state : athlete profile
  const [signRequestAthlete, setSignRequestAthlete] = useState(null);
  const openSignRequest = (athlete) => setSignRequestAthlete(athlete);

  // CandidatureModal state
  const [candidatureOpen, setCandidatureOpen] = useState(false);

  // SignedPostModal state : { onAfterCreate?: () => void }
  const [signedPostOpen, setSignedPostOpen] = useState(null);
  const openSignedPostModal = (onAfterCreate) => setSignedPostOpen({ onAfterCreate });

  // Modal liste des athlètes signés d'un recruteur
  const [signedListRecruiterId, setSignedListRecruiterId] = useState(null);
  const showSignedAthletes = (recruiterId) => setSignedListRecruiterId(recruiterId);

  // Notes athlète (éditeur Word-like)
  const [notesAthlete, setNotesAthlete] = useState(null);
  const openAthleteNotes = (athlete) => setNotesAthlete(athlete);

  // Modal Partage profil (QR + réseaux sociaux)
  const [shareProfileOpen, setShareProfileOpen] = useState(false);

  // SettingsView state
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [moderationOpen, setModerationOpen] = useState(false);

  // Search overlay sur le feed (loupe en haut à gauche)
  const [searchPlayingVideo, setSearchPlayingVideo] = useState(null);
  // Notifications panel
  const [notifPanelOpen, setNotifPanelOpen] = useState(false);

  const openChatWithProfile = (profile) => {
    setActiveChat({ otherProfile: profile });
    setNewConvOpen(false);
  };

  const handleAddToShortlistFromVideo = (video) => {
    if (!video.user_id) return;
    if (video.user_id === userProfile?.id) return;
    if (dbShortlist.has(video.user_id)) return;
    addToDbShortlist(video.user_id);
  };

  // Comptage des vues : une seule fois par vidéo et par session (anti-gonflage).
  const viewedVideosRef = useRef(new Set());
  const registerVideoView = (videoId) => {
    if (!videoId || viewedVideosRef.current.has(videoId)) return;
    viewedVideosRef.current.add(videoId);
    supabase.rpc('increment_video_views', { p_id: videoId }).then(({ error }) => {
      if (error) console.warn('increment_video_views:', error.message);
    });
  };

  const feedProps = {
    videos: feedVideos,
    onChargerSuite: chargerFeed,
    feedTermine,
    nouvellesVideos: feedNouvelles,
    onRechargerFeed: () => chargerFeed({ reprise: true }),
    onView: registerVideoView,
    engagement,
    currentUserId: userProfile?.id,
    isRecruiter: userProfile?.is_recruiter,
    canBookmark: canBookmarkVideos(userProfile),
    dbShortlist,
    onLike: toggleLike,
    onAddComment: addComment,
    onDeleteComment: deleteComment,
    onShare: recordShare,
    onAddToShortlist: handleAddToShortlistFromVideo,
    onSelectProfile: openProfile,
    onContact: (p) => { if (p) { setActiveChat({ otherProfile: p }); setTab('messages'); } },
    onReport: openReport,
    savedVideoIds,
    onToggleSaveVideo: toggleSaveVideo,
    onOpenNotifications: () => setNotifPanelOpen(true),
    notifUnreadCount: notifUnread,
  };

  const handleLogout = async () => { await supabase.auth.signOut(); };

  const messagesProps = {
    conversations,
    currentUserId: userProfile?.id,
    onOpenChat: (c) => setActiveChat({ otherProfile: c.otherProfile }),
    onNewConversation: () => setNewConvOpen(true),
    onSelectProfile: openProfile,
    isRecruiter: !!userProfile?.is_recruiter,
    isAthlete: isAthleteRole(userProfile),
    onOpenCandidature: () => setCandidatureOpen(true),
    applications,
    onDecideApplication: decideApplication,
    proposals,
    onDecideProposal: decideProposal,
    appointments,
    onDecideAppointment: decideAppointment,
  };

  const renderScreen = () => {
    if (mode === 'recruiter') {
      switch (tab) {
        case 'feed':      return <FeedView {...feedProps} />;
        case 'discover':  return <DiscoveryView currentUserId={userProfile?.id}
                                  onSelectProfile={openProfile}
                                  dbShortlist={dbShortlist}
                                  onAddToShortlist={addToDbShortlist}
                                  onRemoveFromShortlist={removeFromDbShortlist} />;
        case 'shortlist': return <ShortlistView dbShortlist={dbShortlist}
                                  onUpdateStatus={updateDbShortlistStatus}
                                  onRemove={removeFromDbShortlist}
                                  onSelectProfile={openProfile}
                                  onRequestSign={openSignRequest}
                                  onOpenNotes={openAthleteNotes} />;
        case 'messages':  return <MessagesView {...messagesProps} />;
        case 'profile':   return <RecruiterProfileView userProfile={userProfile} userEmail={session?.user?.email}
                                  onLogout={handleLogout} onEdit={() => setProfileEditorOpen(true)}
                                  onShowFollowList={showFollowList} onLoadFollowCounts={loadFollowCounts}
                                  onLoadSignedPosts={loadSignedPosts}
                                  onDeleteSignedPost={deleteSignedPost}
                                  onOpenSignedPostModal={openSignedPostModal}
                                  onSelectProfile={openProfile}
                                  onLoadSignedCount={loadSignedCount}
                                  onShowSignedAthletes={showSignedAthletes}
                                  onOpenSettings={() => setSettingsOpen(true)}
                                  onShareProfile={PARTAGE_PROFIL_ACTIF ? () => setShareProfileOpen(true) : null}
                                  onLoadSavedVideos={loadSavedVideos}
                                  onToggleSaveVideo={toggleSaveVideo}
                                  onPlayVideo={(v) => setSearchPlayingVideo(v)} />;
        default: return null;
      }
    }
    // Branche observateur : pas de publish, pas de shortlist, pas de vidéos publiées
    if (mode === 'observer') {
      switch (tab) {
        case 'feed':     return <FeedView {...feedProps} />;
        case 'search':   return <SearchView currentUserId={userProfile?.id} onSelectProfile={openProfile} onPlayVideo={(v) => setSearchPlayingVideo(v)} />;
        case 'messages': return <MessagesView {...messagesProps} />;
        case 'profile':  return <ObserverProfileView userProfile={userProfile}
                                  onEdit={() => setProfileEditorOpen(true)}
                                  onShowFollowList={showFollowList} onLoadFollowCounts={loadFollowCounts}
                                  onOpenSettings={() => setSettingsOpen(true)}
                                  onShareProfile={PARTAGE_PROFIL_ACTIF ? () => setShareProfileOpen(true) : null}
                                  onUpdateProfile={updateProfile}
                                  onLoadSavedVideos={loadSavedVideos}
                                  onToggleSaveVideo={toggleSaveVideo}
                                  onPlayVideo={(v) => setSearchPlayingVideo(v)} />;
        default: return null;
      }
    }
    switch (tab) {
      case 'feed':     return <FeedView {...feedProps} />;
      case 'search':   return <SearchView currentUserId={userProfile?.id} onSelectProfile={openProfile} onPlayVideo={(v) => setSearchPlayingVideo(v)} />;
      case 'publish':   return <PublishView userProfile={userProfile} setTab={setTab} />;
      case 'messages': return <MessagesView {...messagesProps} />;
      case 'profile':   return <ProfileView userProfile={userProfile} userEmail={session?.user?.email}
                                onLogout={handleLogout} onEdit={() => setProfileEditorOpen(true)}
                                onShowFollowList={showFollowList} onLoadFollowCounts={loadFollowCounts}
                                onDeleteVideo={deleteVideo}
                                onOpenSettings={() => setSettingsOpen(true)}
                                onShareProfile={PARTAGE_PROFIL_ACTIF ? () => setShareProfileOpen(true) : null}
                                onUpdateProfile={updateProfile} />;
      default: return null;
    }
  };
// Écran de lancement Yatsai — affiché pendant le chargement de la session
// ET au moins 3 secondes (intro de marque).
  if (authLoading || !splashMinElapsed) {
    return (
      <div className="flex items-center justify-center" style={{ height: '100dvh', backgroundColor: C.bg }}>
        <div className="fade-in"><Logo size={52} vivant /></div>
      </div>
    );
  }

  // Arrivée par un lien de réinitialisation : cet écran passe avant tout
  // le reste, y compris avant l'application elle-même — la session est
  // ouverte, mais tant que le mot de passe n'est pas choisi il n'y a rien
  // d'autre à faire.
  if (recuperationMdp) {
    return <Auth initialMode="reset" onPasswordReset={() => setRecuperationMdp(false)} />;
  }

  // Pas connecté → Landing page puis écran d'authentification
  if (!session) {
    if (!landingDone) {
      return <Accueil onStart={(mode, role) => { setLandingDone(true); setAuthInitialMode(mode); setAuthRole(role); }} />;
    }
    return <Auth initialMode={authInitialMode} initialRole={authRole} onRetour={() => setLandingDone(false)} />;
  }

  // Conditions d'utilisation non acceptées dans leur version en vigueur :
  // rien d'autre n'est accessible tant que ce n'est pas fait.
  if (userProfile && !conditionsAJour(userProfile)) {
    return (
      <EcranConditions
        onAcceptees={() => setUserProfile(p => (p ? { ...p, terms_version: VERSION_CONDITIONS } : p))}
        onDeconnexion={handleLogout} />
    );
  }

  // Moins de 15 ans sans accord parental : compte inactif, écran d'attente.
  // Le serveur l'impose de son côté (publication, messages, recherche).
  if (userProfile && sansAccordParental(userProfile)) {
    return (
      <EcranAttenteAccord
        profil={userProfile}
        onAccorde={(profil) => setUserProfile(profil)}
        onDeconnexion={handleLogout} />
    );
  }

  return (
    <div className="relative" style={{ backgroundColor: C.bg, minHeight: '100dvh' }}>
      <FontStyles />
      {/* Écran d'autorisations natif (mobile, première ouverture) */}
      {permsOnboard && <PermissionsOnboarding onDone={() => setPermsOnboard(false)} />}
      {renderScreen()}
      <BottomNav tab={tab} setTab={setTab} mode={mode} />

      {activeChat?.otherProfile && (
        <div className="fixed inset-0 z-[60]" style={{ backgroundColor: C.bg }}>
          <ChatView
            otherProfile={activeChat.otherProfile}
            currentUserId={userProfile?.id}
            onBack={() => { setActiveChat(null); loadConversations(userProfile?.id); }}
            onSendMessage={sendMessage}
            onMarkRead={markConversationAsRead}
            onSelectProfile={openProfile}
            onLoadPendingSigning={loadPendingSigningWith}
            onRespondToSigning={respondToSigning}
            onDeleteMessage={deleteMessage}
            onReport={openReport}
            viewerIsRecruiter={!!userProfile?.is_recruiter}
            onProposeTrial={(athlete) => setTrialTarget(athlete)}
            applications={applications}
            proposals={proposals}
            appointments={appointments}
            onDecideApplication={decideApplication}
            onDecideProposal={decideProposal}
            onDecideAppointment={decideAppointment}
          />
        </div>
      )}

      {trialTarget && (
        <AppointmentModal
          athlete={trialTarget}
          onClose={() => setTrialTarget(null)}
          onCreate={createAppointment}
        />
      )}

      {selectedProfile && (
        <UserProfileView
          profile={selectedProfile}
          currentUserId={userProfile?.id}
          isViewerRecruiter={!!userProfile?.is_recruiter}
          shortlistStatus={dbShortlist.get(selectedProfile.id)?.status}
          isFollowing={myFollowing.has(selectedProfile.id)}
          onFollow={followUser}
          onUnfollow={unfollowUser}
          onLoadFollowCounts={loadFollowCounts}
          onShowFollowList={showFollowList}
          onClose={() => setSelectedProfile(null)}
          onContact={() => {
            setActiveChat({ otherProfile: selectedProfile });
            setSelectedProfile(null);
            setTab('messages');
          }}
          onAddToShortlist={addToDbShortlist}
          onRemoveFromShortlist={removeFromDbShortlist}
          onPlayVideo={() => {}}
          onReport={openReport}
          onLoadSignedPosts={loadSignedPosts}
          onSelectProfile={openProfile}
          onLoadSignedCount={loadSignedCount}
          onShowSignedAthletes={showSignedAthletes}
          onDeleteVideo={deleteVideo}
          onPropose={(p) => setProposeTarget(p)}
          proposalStatus={proposalStatusByAthlete.get(selectedProfile.id)}
          onBlock={bloquerUtilisateur}
          onUnblock={debloquerUtilisateur}
        />
      )}

      {proposeTarget && (
        <ProposalModal
          athlete={proposeTarget}
          onClose={() => setProposeTarget(null)}
          onSend={sendProposal}
        />
      )}

      {settingsOpen && (
        <SettingsView
          userProfile={userProfile}
          userEmail={session?.user?.email}
          onClose={() => setSettingsOpen(false)}
          onLogout={async () => { await handleLogout(); setSettingsOpen(false); }}
          onOpenModeration={() => setModerationOpen(true)}
          onUnblock={debloquerUtilisateur}
        />
      )}

      {moderationOpen && (
        <ModerationView
          onClose={() => setModerationOpen(false)}
          onSelectProfile={openProfile}
          onPlayVideo={(v) => setSearchPlayingVideo(v)}
        />
      )}

      {signedListRecruiterId && (
        <SignedAthletesListModal
          recruiterId={signedListRecruiterId}
          onClose={() => setSignedListRecruiterId(null)}
          onLoadSignedAthletes={loadSignedAthletes}
          onSelectProfile={openProfile}
        />
      )}

      {notesAthlete && (
        <AthleteNotesEditor
          athlete={notesAthlete}
          currentUserId={userProfile?.id}
          onClose={() => setNotesAthlete(null)}
          onLoad={loadAthleteNote}
          onSave={saveAthleteNote}
          onUpdateShare={updateNoteShare}
        />
      )}

      {shareProfileOpen && (
        <ShareProfileModal userProfile={userProfile} onClose={() => setShareProfileOpen(false)} />
      )}

      {followsList && (
        <FollowsListModal
          userId={followsList.userId}
          kind={followsList.kind}
          currentUserId={userProfile?.id}
          myFollowing={myFollowing}
          onClose={() => setFollowsList(null)}
          onLoadList={loadFollowList}
          onSelectProfile={openProfile}
          onFollow={followUser}
          onUnfollow={unfollowUser}
        />
      )}

      {reportTarget && (
        <ReportModal
          targetType={reportTarget.targetType}
          targetId={reportTarget.targetId}
          targetLabel={reportTarget.targetLabel}
          onClose={() => setReportTarget(null)}
          onSubmit={submitReport}
        />
      )}

      {signRequestAthlete && (
        <SignRequestModal
          athlete={signRequestAthlete}
          onClose={() => setSignRequestAthlete(null)}
          onConfirm={requestSigningConfirmation}
        />
      )}

      {candidatureOpen && (
        <CandidatureModal
          currentUser={userProfile}
          onClose={() => setCandidatureOpen(false)}
          onLoadAlreadyApplied={loadMyApplications}
          onSend={sendApplications}
        />
      )}

      {signedPostOpen && (
        <SignedPostModal
          currentUserId={userProfile?.id}
          onLoadSignedAthletes={loadSignedAthletes}
          onClose={() => setSignedPostOpen(null)}
          onCreate={async (file, caption, athleteId) => {
            const res = await createSignedPost(file, caption, athleteId);
            if (!res.error) signedPostOpen.onAfterCreate?.();
            return res;
          }}
        />
      )}

      {/* Onboarding permissions : à la 1ère connexion d'un user qui ne l'a pas encore vu */}
      {userProfile && userProfile.permissions_asked === false && (
        <PermissionsModal
          onFinish={async () => {
            await supabase.from('profiles')
              .update({ permissions_asked: true })
              .eq('id', userProfile.id);
            setUserProfile(prev => prev ? { ...prev, permissions_asked: true } : prev);
          }}
        />
      )}

      {/* Rappel saisonnier (août/septembre) — championnat à mettre à jour.
          Restreint à l'écran Profil. Il était auparavant en `fixed top-0`
          par-dessus TOUS les écrans, deux mois durant jusqu'à ce qu'on le
          ferme : sur le fil, il mangeait le sixième haut de l'image avant
          même la première vidéo. Il reste là où son action a un sens —
          l'écran depuis lequel on modifie justement son profil. */}
      {userProfile && tab === 'profile' && shouldShowSeasonReminder(userProfile) && (
        <SeasonReminderBanner
          onEdit={async () => {
            const now = new Date().toISOString();
            await supabase.from('profiles')
              .update({ season_reminder_dismissed_at: now })
              .eq('id', userProfile.id);
            setUserProfile(prev => prev ? { ...prev, season_reminder_dismissed_at: now } : prev);
            setProfileEditorOpen(true);
          }}
          onDismiss={async () => {
            const now = new Date().toISOString();
            await supabase.from('profiles')
              .update({ season_reminder_dismissed_at: now })
              .eq('id', userProfile.id);
            setUserProfile(prev => prev ? { ...prev, season_reminder_dismissed_at: now } : prev);
          }}
        />
      )}

      {/* La loupe du fil ouvre le même écran de recherche que l'onglet
          Recherche (Découvrir pour un recruteur). Elle ouvrait auparavant
          un second écran, FeedSearchInline, qui refaisait tout à sa façon :
          150 vidéos et des profils téléchargés, puis filtrés sur le
          téléphone, avec ses propres filtres. */}

      {/* Lecteur vidéo overlay — déclenché depuis la recherche du feed */}
      {searchPlayingVideo && (
        <LecteurVideo video={searchPlayingVideo} onClose={() => setSearchPlayingVideo(null)} />
      )}

      {notifPanelOpen && (
        <NotificationsPanel
          notifications={notifications}
          currentUserId={userProfile?.id}
          onClose={() => setNotifPanelOpen(false)}
          onMarkAllRead={markAllNotificationsRead}
          onDelete={deleteNotification}
          onSelectProfile={openProfile}
        />
      )}

      {profileEditorOpen && (
        <ProfileEditor
          userProfile={userProfile}
          isRecruiter={!!userProfile?.is_recruiter}
          onClose={() => setProfileEditorOpen(false)}
          onSave={updateProfile}
        />
      )}

      {newConvOpen && (
        <NewConversationModal
          currentUserId={userProfile?.id}
          onClose={() => setNewConvOpen(false)}
          onSelect={openChatWithProfile}
          onSelectProfile={(u) => { setNewConvOpen(false); openProfile(u); }}
        />
      )}
    </div>
  );
}
