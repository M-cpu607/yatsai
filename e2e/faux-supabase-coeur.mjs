// Cœur du faux Supabase : données et réponses, sans serveur.
//
// Utilisé de deux façons :
//   - par e2e/fake-supabase.mjs, qui l'expose en HTTP pour les tests ;
//   - par la version de démonstration (src/demo/installation.js), qui
//     l'appelle directement dans le navigateur à la place du réseau.
//
// Le contrat suivi ici est celui des fonctions réelles. Quand `get_feed`
// ou `search_athletes` changent de colonnes, ce fichier doit suivre,
// sinon le test de fumée valide une application qui ne correspond plus
// à sa base.
//
// Options :
//   origine     adresse du faux serveur (pour les fichiers du fil)
//   video(i, sport), miniature(i, sport)   adresse des fichiers du fil
//   conditions  false : conditions d'utilisation non acceptées
//   age         âge du compte connecté (ex. 12 : sans accord parental)
//   role        'recruteur' : le compte connecté est un recruteur
//   structure   'club' (défaut), 'federation', 'agence' ou 'aucune' (pas encore répondu)
//   points(sport) tracé du halo pour les vidéos du fil
//   ville       false : le joueur connecté n'a pas encore choisi sa ville dans la liste
//   quota       publications restantes aujourd'hui (défaut 3)
export function creerFauxSupabase(options = {}) {
  const origine = options.origine ?? 'http://127.0.0.1:8901';
  const video = options.video ?? ((i) => `${origine}/media/video-${i}.mp4`);
  const miniature = options.miniature ?? ((i) => `${origine}/media/miniature-${i}.svg`);

  const USER_ID = '11111111-1111-4111-8111-111111111111';
  // Une ligne du fil est un ancien lien YouTube, sans fichier : l'application
  // doit l'écarter. C'est la forme qu'ont encore les vidéos publiées avant le
  // retrait de YouTube.
  const INDEX_ANCIEN_YOUTUBE = 2;

  // ── Référentiels ───────────────────────────────────────────────────
  // Les mêmes identifiants que la base réelle, en plus court.
  const POSITIONS = [
    { sport_id: 'foot', id: 'gardien', label: 'Gardien de but', sort_order: 1 },
    { sport_id: 'foot', id: 'defenseur_central', label: 'Défenseur central', sort_order: 4 },
    { sport_id: 'foot', id: 'milieu_central', label: 'Milieu central', sort_order: 6 },
    { sport_id: 'foot', id: 'ailier_droit', label: 'Ailier droit', sort_order: 8 },
    { sport_id: 'foot', id: 'milieu_defensif', label: 'Milieu défensif', sort_order: 7 },
    { sport_id: 'foot', id: 'lateral_gauche', label: 'Latéral gauche', sort_order: 5 },
    { sport_id: 'foot', id: 'attaquant', label: 'Attaquant', sort_order: 10 },
    { sport_id: 'foot', id: 'avant_centre', label: 'Avant-centre', sort_order: 11 },
    { sport_id: 'hand', id: 'demi_centre', label: 'Demi-centre', sort_order: 1 },
    { sport_id: 'hand', id: 'pivot', label: 'Pivot', sort_order: 2 },
    { sport_id: 'basket', id: 'meneur', label: 'Meneur', sort_order: 1 },
    { sport_id: 'basket', id: 'ailier', label: 'Ailier', sort_order: 3 },
    { sport_id: 'basket', id: 'pivot', label: 'Pivot', sort_order: 5 },
    { sport_id: 'rugby', id: 'pilier', label: 'Pilier', sort_order: 1 },
    { sport_id: 'rugby', id: 'demi_melee', label: 'Demi de mêlée', sort_order: 6 },
    { sport_id: 'tennis', id: 'simple', label: 'Simple', sort_order: 1 },
    { sport_id: 'tennis', id: 'double', label: 'Double', sort_order: 2 },
  ];

  const AGE_CATEGORIES = [
    ['u13', 'U13'], ['u15', 'U15'], ['u17', 'U17'], ['u19', 'U19'],
    ['u21', 'U21'], ['senior', 'Senior'], ['veteran', 'Vétéran'],
  ].map(([id, label], i) => ({ id, label, sort_order: i + 1 }));

  const SEASONS = Array.from({ length: 6 }, (_, i) => {
    const a = 2022 + i;
    return { id: `${a}-${a + 1}`, label: `${a}-${a + 1}`, starts_on: `${a}-09-01`, sort_order: i };
  });

  const COMPETITION_LEVELS = [
    ['loisir', 'Loisir / non compétitif'], ['district', 'District'],
    ['departemental', 'Départemental'], ['regional', 'Régional'],
    ['inter_regional', 'Inter-régional'], ['national_3', 'National — 3e échelon'],
    ['national_2', 'National — 2e échelon'], ['national_1', 'National — 1er échelon'],
    ['professionnel', 'Professionnel'], ['international', 'International'],
  ].map(([id, label], i) => ({ id, label, rank: i + 1 }));

  const SPORTS_TABLE = [
    { id: 'foot', label: 'Football', icon: '⚽', has_jersey_number: true },
    { id: 'basket', label: 'Basketball', icon: '🏀', has_jersey_number: true },
    { id: 'rugby', label: 'Rugby', icon: '🏉', has_jersey_number: true },
    { id: 'tennis', label: 'Tennis', icon: '🎾', has_jersey_number: false },
    { id: 'hand', label: 'Handball', icon: '🤾', has_jersey_number: true },
  ];

  // ── Les athlètes ───────────────────────────────────────────────────
  // Des personnes inventées. nom, genre, âge, sport, poste, club, ville,
  // région, niveau, vérifié, en centre de formation.
  const uuid = (n) => `00000000-0000-7000-8000-${String(n).padStart(12, '0')}`;
  const athletes = [
    ['Kylian Benga', 'M', 17, 'foot', 'attaquant', 'AS Bordeaux U19', 'Bordeaux', 'Nouvelle-Aquitaine', 'national', 1, 1],
    ['Aminata Diallo', 'F', 16, 'basket', 'meneur', 'Rennes Avenir', 'Rennes', 'Bretagne', 'regional', 1, 0],
    ['Tom Le Goff', 'M', 18, 'rugby', 'demi_melee', 'RC Vannes Espoirs', 'Vannes', 'Bretagne', 'national', 0, 1],
    ['Inès Morel', 'F', 17, 'hand', 'demi_centre', 'Handball Clermont', 'Clermont-Ferrand', 'Auvergne-Rhône-Alpes', 'regional', 0, 0],
    ['Hugo Pereira', 'M', 16, 'tennis', 'simple', 'TC Lyon Sud', 'Lyon', 'Auvergne-Rhône-Alpes', 'departemental', 0, 0],
    ['Sofia Lambert', 'F', 17, 'foot', 'gardien', 'Stade Rennes Féminin', 'Rennes', 'Bretagne', 'national', 1, 1],
    ['Karim Benzaoui', 'M', 19, 'foot', 'milieu_central', 'FC Nantes Nord', 'Nantes', 'Pays de la Loire', 'national', 1, 0],
    ['Noah Kouassi', 'M', 17, 'basket', 'ailier', 'Lyon Basket Jeunes', 'Lyon', 'Auvergne-Rhône-Alpes', 'regional', 0, 0],
    ['Lucas Mendes', 'M', 18, 'foot', 'avant_centre', null, 'Marseille', "Provence-Alpes-Côte d'Azur", 'regional', 0, 0],
    ['Jade Rousseau', 'F', 16, 'foot', 'milieu_defensif', 'Bordeaux Caudéran', 'Bordeaux', 'Nouvelle-Aquitaine', 'departemental', 0, 0],
    ['Sékou Traoré', 'M', 20, 'basket', 'pivot', 'Paris Est Basket', 'Paris', 'Île-de-France', 'pro', 1, 0],
    ['Léa Fontaine', 'F', 18, 'hand', 'pivot', 'Brest Handball Jeunes', 'Brest', 'Bretagne', 'national', 0, 1],
    ['Enzo Garnier', 'M', 16, 'foot', 'lateral_gauche', null, 'Toulouse', 'Occitanie', 'departemental', 0, 0],
    ['Malik Sané', 'M', 17, 'foot', 'ailier_droit', 'Paris 19 FC', 'Paris', 'Île-de-France', 'regional', 0, 0],
    ['Clara Vidal', 'F', 19, 'tennis', 'simple', 'TC Montpellier', 'Montpellier', 'Occitanie', 'national', 1, 0],
    ['Yanis Haddad', 'M', 18, 'rugby', 'pilier', 'Stade Toulousain Amateur', 'Toulouse', 'Occitanie', 'loisir', 0, 0],
  ].map(([full_name, gender, age, sport, position_id, club, city, region, level, v, centre], i) => ({
    id: uuid(900 + i), full_name, username: 'joueur' + i, avatar_url: null, banner_url: null, verified: !!v,
    sport, position_id, position: POSITIONS.find(p => p.sport_id === sport && p.id === position_id).label,
    club, organization: null, is_recruiter: false, role: 'athlete', age, gender, country: 'France', region, city,
    nationality: 'Française', level, has_club: !!club, centre_formation: !!centre,
    level_proof_status: level === 'pro' || centre ? 'approved' : 'none', messaging_pref: full_name === 'Clara Vidal' ? 'none' : 'all',
    bio: i % 3 ? null : 'Travailleur, bon des deux côtés. Disponible pour un essai pendant les vacances.',
    followers_count: 3000 - i * 137, following_count: 40 + i, videos_count: 3 + (i % 5), match_source: null,
  }));
  const VILLES = { Nantes: [47.22, -1.55], Bordeaux: [44.84, -0.58], Lyon: [45.75, 4.85], Mérignac: [44.84, -0.65], Talence: [44.81, -0.59],
    Arcachon: [44.66, -1.17], Libourne: [44.92, -0.24], Bergerac: [44.85, 0.48] };
  const recruteurs = [
    ['Marc Duval', 'Centre de formation Atlantique', 'Nantes', 'club'],
    ['Nadia Ferrand', 'Académie Sud-Ouest', 'Bordeaux', 'club'],
    ['Hugo Lemaire', 'Lemaire Sport Conseil', 'Lyon', 'agence'],
    ['Samira Kaci', 'Girondins Académie', 'Mérignac', 'club'],
    ['Paul Etcheverry', 'Pôle espoirs de Talence', 'Talence', 'federation'],
    ['Lucie Garat', 'Stade Arcachonnais', 'Arcachon', 'club'],
    ['Idriss Fall', 'Football Club Libournais', 'Libourne', 'club'],
    ['Anne Le Bihan', 'US Bergerac', 'Bergerac', 'club'],
  ].map(([full_name, organization, city, structure], i) => ({
    ville: VILLES[city],
    id: uuid(700 + i), full_name, organization, structure, messaging_pref: 'all', city, region: null, country: 'France', username: 'recruteur' + i, avatar_url: null, banner_url: null,
    verified: structure !== 'agence', badge: structure === 'agence' ? null : i % 2 ? 'amateur' : 'pro', is_recruiter: true, role: 'recruiter', sport: 'foot', position: null, position_id: null, club: null,
    age: null, gender: null, nationality: null, level: null, followers_count: 120, following_count: 60, videos_count: 0,
    recruiting_gender: 'all', recruiting_age_min: 15, recruiting_age_max: 18, recruiting_levels: ['regional', 'centre_formation'], match_source: null,
  }));

  // ── À vérifier par l'administrateur ────────────────────────────────
  const demandes = [
    { ...recruteurs[1], id: uuid(702), full_name: 'Sonia Marchetti', organization: 'FC Rennes Sud', city: 'Rennes', verified: false, badge: null },
    recruteurs[0],
  ].map((p, i) => ({
    id: uuid(600 + i), status: i ? 'approved' : 'pending', created_at: '2026-12-20T10:00:00Z', inscrit_le: '2026-12-18T09:00:00Z',
    email: i ? 'm.duval@exemple.fr' : 'sonia.m@exemple.fr', email_club: i ? null : 's.marchetti@fcrennessud.exemple', club_connu: null, club_ajoute: false,
    motivation: i ? null : 'Je suis responsable du recrutement U15 à U19. Vous pouvez joindre le secrétariat du club pour confirmer.',
    profil: { id: p.id, full_name: p.full_name, avatar_url: null, organization: p.organization, structure: p.structure, sport: p.sport, city: p.city, is_recruiter: true, verified: p.verified, badge: p.badge },
  }));
  const preuves = [athletes[10], athletes[11]].map((a, i) => ({
    statut: 'pending', preuve: `${a.id}/1.pdf`, level: a.level, centre_formation: !!i,
    profil: { id: a.id, full_name: a.full_name, avatar_url: null, club: a.club, sport: a.sport, city: a.city },
  }));

  // ── Le fil ─────────────────────────────────────────────────────────
  // Toutes les colonnes que `get_feed` rend réellement. En omettre une
  // ferait passer le test alors que l'application manquerait la donnée.
  const TITRES = {
    foot: ['Débordement et centre en retrait', 'Récupération et relance', 'Appel dans le dos de la défense', 'Une-deux à la surface'],
    basket: ['Drive main gauche', 'Contre-attaque en solo', 'Lecture du pick and roll'],
    rugby: ['Sortie de mêlée rapide', 'Percée plein axe', 'Relais au large'],
    hand: ['Un contre un et tir en appui', 'Montée de balle', 'Feinte et passe au pivot'],
    tennis: ['Échange du fond de court', 'Coup droit long de ligne', 'Défense puis contre'],
  };
  // Le fil commence par un tour des sports, pour montrer leur variété.
  const ORDRE = [0, 3, 1, 2, 5, 4, 6, 7, 9, 11, 8, 15, 13, 10, 12, 14];
  const points = options.points ?? (() => null);

  const feed = Array.from({ length: 60 }, (_, i) => {
    const a = athletes[ORDRE[i % ORDRE.length]];
    const ancien = i === INDEX_ANCIEN_YOUTUBE;
    const niveauAdv = COMPETITION_LEVELS[2 + ((i * 3) % 6)];
    const pts = ancien ? null : points(a.sport);
    return {
      id: uuid(i),
      user_id: a.id,
      title: ancien ? 'Ancien lien YouTube' : TITRES[a.sport][Math.floor(i / 3) % TITRES[a.sport].length],
      description: 'Demi-finale régionale, deuxième mi-temps.',
      sport: a.sport, position: a.position, position_id: a.position_id,
      level: null,
      video_type: i % 4 === 3 ? 'training' : 'match',
      youtube_url: ancien ? 'https://youtube.com/shorts/9O2sPKYRbKo' : null,
      video_url: ancien ? null : video(i, a.sport),
      thumbnail_url: ancien ? null : miniature(i, a.sport),
      duration_seconds: 6 + (i % 24),
      views: 3100 - i * 37, likes_count: 214 - i * 3, comments_count: 18 - (i % 15), saves_count: 9, shares_count: 1 + (i % 9),
      created_at: new Date(Date.now() - i * 3600_000).toISOString(),
      championship: null, age_category: null, age_category_id: null, season: null, season_id: null,
      opponent_level: niveauAdv.label, opponent_level_id: niveauAdv.id,
      match_date: new Date(Date.now() - (i + 3) * 86_400_000).toISOString().slice(0, 10),
      jersey_number: null, city: a.city, region: a.region, country: a.country,
      tracking_points: pts, tracking_color: pts ? '#FFDB7A' : null, tracking_shape: pts ? 'circle' : null, tracking_size: pts ? 1 : null,
      needs_review: false,
      author_id: a.id, author_name: a.full_name, author_username: a.username, author_avatar: null, author_verified: a.verified,
      author_club: a.club, author_age: a.age, author_gender: a.gender, author_level: a.level, author_is_recruiter: false,
      viewer_liked: i % 7 === 1, viewer_saved: false,
    };
  });

  const session = {
    access_token: 'faux-jeton-acces', token_type: 'bearer', expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'faux-refresh',
    user: {
      id: USER_ID, aud: 'authenticated', role: 'authenticated',
      email: 'andreas@example.com', email_confirmed_at: new Date().toISOString(),
      created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
      app_metadata: { provider: 'email' },
      user_metadata: { full_name: 'Andreas Faure', is_recruiter: false },
    },
  };

  // Le profil complet, tel que `get_my_profile()` le rend : colonnes
  // privées comprises, puisque c'est celui de l'appelant.
  const profil = {
    id: USER_ID, username: 'andreas', full_name: 'Andreas Faure', avatar_url: null,
    banner_url: null, is_recruiter: false, verified: options.verifie !== false, sport: 'foot',
    position: 'Attaquant', position_id: 'attaquant', club: 'AS Bordeaux U19',
    birthdate: `${new Date().getFullYear() - 17}-01-12`, phone: '0600000000',
    age: 17, age_private: 17, gender: 'M',
    country: 'France', region: 'Nouvelle-Aquitaine', city: 'Bordeaux',
    country_private: 'France', region_private: 'Nouvelle-Aquitaine', city_private: 'Bordeaux',
    ville_lat: options.ville === false ? null : 44.84, ville_lon: options.ville === false ? null : -0.58,
    nationality: 'Française', bio: 'Attaquant U19.',
    followers_count: 48, following_count: 12, videos_count: 7,
    created_at: new Date().toISOString(), is_admin: !!options.admin, level: options.niveau === false ? null : 'national', centre_formation: false,
    role: 'athlete', is_private: false, hide_age: false, hide_location: false,
    messaging_pref: 'all', social_links: null, level_proof_status: 'none',
    has_club: true, season_start_month: 9,
    // Conditions d'utilisation acceptées dans la version en vigueur.
    // conditions: false simule un compte qui ne les a pas acceptées.
    terms_version: options.conditions === false ? null : '2026-09-28',
  };

  // age: 12 : le compte connecté a 12 ans et pas d'accord parental.
  // L'accord se donne par les routes rpc ci-dessous, en mémoire.
  if (options.age) {
    const d = new Date(); d.setFullYear(d.getFullYear() - Number(options.age)); d.setDate(d.getDate() - 1);
    Object.assign(profil, { birthdate: d.toISOString().slice(0, 10), age: Number(options.age), parental_consent_at: null });
  }
  // Le code du parent est toujours 123456.
  let demandeAccord = null;
  const codesEmail = {};

  // role: 'recruteur' : le compte connecté devient un recruteur, pour tester
  // les écrans qui lui sont propres (proposition, critères de recrutement).
  if (options.role === 'recruteur') {
    Object.assign(profil, {
      is_recruiter: true, role: 'recruiter', full_name: 'Camille Laurent',
      organization: 'Académie des Lices', structure: options.structure === 'aucune' ? null : options.structure ?? 'club', position: null, position_id: null, club: null,
      level: null, city: 'Rennes', city_private: 'Rennes', region: 'Bretagne', region_private: 'Bretagne',
      country: 'France', country_private: 'France', nationality: 'Française',
      recruiting_gender: 'all', recruiting_age_min: 15, recruiting_age_max: 18,
      recruiting_levels: ['regional', 'centre_formation'], bio: null,
    });
    if (profil.structure === 'agence') profil.verified = false;
    session.user.user_metadata.is_recruiter = true;
  }

  // ── Tables ─────────────────────────────────────────────────────────
  // Assez pour que messages, sélection et demandes se remplissent, et que
  // les ajouts et retraits se voient jusqu'au rechargement.
  const recruteurConnecte = options.role === 'recruteur';
  const ilYa = (minutes) => new Date(Date.now() - minutes * 60_000).toISOString();
  const [autre1, autre2, autre3] = recruteurConnecte ? [athletes[0], athletes[5], athletes[6]] : [recruteurs[0], recruteurs[1], athletes[9]];
  const msg = (n, de, a, content, minutes, read = true) => ({ id: uuid(5000 + n), sender_id: de, receiver_id: a, content, read, created_at: ilYa(minutes), video_id: null });
  const tables = {
    // Deux plantages signalés par des téléphones, pour l'écran de modération.
    plantages: [
      { id: uuid(7901), genre: 'fermeture', message: 'Fermeture brutale', pile: '', ecran: 'publier, vidéo en préparation', version: '2027-01-01 abc1234', appareil: 'iPhone, iOS 18.5', fois: 3, derniere_le: ilYa(5), regle_le: null },
      { id: uuid(7902), genre: 'ecran', message: 'TypeError : video.profiles is null', pile: 'at VideoCard (App.js:5120:14)', ecran: 'fil', version: '2027-01-01 abc1234', appareil: 'Android 15', fois: 1, derniere_le: ilYa(30), regle_le: null },
    ],
    certification_requests: [],
    messages: recruteurConnecte ? [
      msg(1, USER_ID, autre1.id, 'Bonjour Kylian, belle action samedi. Tu es disponible mercredi ?', 95),
      msg(2, autre1.id, USER_ID, 'Bonjour ! Oui, après 16 h. Mon père peut venir ?', 12, false),
      msg(3, USER_ID, autre2.id, 'Bonjour Sofia, on organise une détection en janvier.', 1500),
      msg(4, autre2.id, USER_ID, 'Merci beaucoup, je serai là.', 1440),
    ] : [
      msg(1, autre1.id, USER_ID, 'Bonjour, ton appel de balle à la 63e est très bon. On peut en parler ?', 14, false),
      msg(2, autre2.id, USER_ID, 'Merci pour ta vidéo, je la montre au staff.', 1500),
      msg(3, USER_ID, autre3.id, 'Bien joué hier !', 3000),
    ],
    proposals: recruteurConnecte ? [] : [
      { id: uuid(6001), recruiter_id: autre2.id, athlete_id: USER_ID, message: "On aimerait te voir à l'entraînement une semaine en janvier.", sport: 'foot', video_ids: [], status: 'sent', created_at: ilYa(180), viewed_at: null, decided_at: null },
    ],
    shortlist: recruteurConnecte ? [
      [0, 'essai_en_cours'], [5, 'en_attente'], [6, 'en_attente'], [1, 'en_attente'],
    ].map(([n, status]) => ({ recruiter_id: USER_ID, athlete_id: athletes[n].id, status, created_at: ilYa(4000 + n) })) : [],
    applications: recruteurConnecte ? [
      { id: uuid(6101), athlete_id: athletes[8].id, recruiter_id: USER_ID, message: 'Bonjour, je suis avant-centre et je cherche un club pour la saison prochaine. Mon point fort : les appels en profondeur.', sport: 'foot', video_ids: [], status: 'sent', created_at: ilYa(40), viewed_at: null, decided_at: null, reponse: null },
      { id: uuid(6102), athlete_id: athletes[12].id, recruiter_id: USER_ID, message: 'Je suis disponible pendant les vacances de février.', sport: 'foot', video_ids: [], status: 'later', created_at: ilYa(9000), viewed_at: ilYa(8000), decided_at: ilYa(7900), reponse: 'Continue à travailler et renvoie-le-moi dans trois mois.' },
    ] : [], dossiers: [], appointments: [], comments: [], notifications: [], follows: [], blocked_users: [], likes: [], saved_videos: [],
  };
  const personnes = () => [profil, ...athletes, ...recruteurs];
  const FIN_SAISON = `${new Date().getFullYear() + (new Date().getMonth() >= 5 ? 1 : 0)}-06-30`;
  const lireCodeClub = (code) => ({
    DEMOCENT: { club: 'FC Nantes', statut: 'centre', expire_le: FIN_SAISON },
    DEMOPR99: { club: 'LOSC Lille', statut: 'pro', expire_le: FIN_SAISON },
  })[code] ?? null;
  let clubConfirme = null;
  let suspendus = [];
  const auteurDe = (a) => ({ id: a.id, full_name: a.full_name, avatar_url: null, sport: a.sport, is_recruiter: !!a.is_recruiter, role: a.role, verified: !!a.verified });
  let signales = profil.is_admin ? [
    { type: 'video', nb: 4, motifs: ['violence'], details: ['Il frappe un joueur au sol.'], urgent: true, deja: 1, a: athletes[3], cachee: true, video: feed.find((v) => v.video_url) },
    { type: 'message', nb: 1, motifs: ['harassment'], details: [], urgent: true, deja: 0, a: recruteurs[1], texte: 'Donne-moi ton numéro, on se parle ailleurs.' },
    { type: 'user', nb: 1, motifs: ['fake'], details: ['Ce club n\'existe pas.'], urgent: false, deja: 0, a: recruteurs[2] },
  ].map(({ a, ...s }, i) => ({ ...s, cible: uuid(8800 + i), depuis: ilYa(3000 + i * 2000), admin: false, suspendu: false, auteur: auteurDe(a) })) : [];
  let enRevue = feed.filter((v) => v.video_url).slice(0, 2).map((v, i) => {
    const a = athletes.find((x) => x.id === v.user_id) ?? athletes[0];
    return { ...v, needs_review: true, profiles: { id: a.id, full_name: a.full_name, avatar_url: null, sport: a.sport, videos_count: i ? 4 : 0 } };
  });
  const effectif = { codes: {}, joueurs: athletes.slice(0, 2).map((a, i) => ({ id: a.id, full_name: a.full_name, avatar_url: null,
    sport: a.sport, club: 'Académie des Lices', statut: i ? 'pro' : 'centre', rejoint_le: ilYa(3000 + i * 9000) })) };
  // Filtres PostgREST : eq, in, is, neq, et `or=(a.eq.x,b.eq.y)`.
  const passe = (ligne, champ, expr) => {
    const [op, ...r] = expr.split('.'); const v = r.join('.');
    const x = ligne[champ];
    if (op === 'eq') return String(x) === v;
    if (op === 'neq') return String(x) !== v;
    if (op === 'in') return v.replace(/[()"]/g, '').split(',').includes(String(x));
    if (op === 'is') return v === 'null' ? x == null : String(x) === v;
    return true;
  };
  const filtrer = (lignes, u) => {
    for (const [champ, expr] of u.searchParams) {
      if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(champ)) continue;
      if (champ === 'or') {
        const groupes = expr.slice(1, -1).match(/and\([^)]*\)|[^,]+/g) || [];
        const cond = (l, t) => { const [c, ...r] = t.split('.'); return passe(l, c, r.join('.')); };
        lignes = lignes.filter(l => groupes.some(g => g.startsWith('and(') ? g.slice(4, -1).split(',').every(t => cond(l, t)) : cond(l, g)));
      } else if (!champ.includes('.') && !expr.startsWith('not.')) lignes = lignes.filter(l => passe(l, champ, expr));
    }
    const ordre = u.searchParams.get('order');
    if (ordre) { const [c, sens] = ordre.split('.'); lignes = [...lignes].sort((a, b) => (a[c] < b[c] ? -1 : 1) * (sens === 'desc' ? -1 : 1)); }
    return lignes;
  };

  const sansAccents = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

  // Rend { code, data } pour une réponse JSON, ou { code, type, brut }
  // pour un fichier.
  // `objet` : l'appelant attend une ligne seule (`.single()`), pas une liste.
  function repondre(methode, u, corps = '', objet = false) {
    const envoyer = (code, data) => ({ code, data });
    if (methode === 'OPTIONS') return envoyer(200, {});

    // ── Fichiers du fil ──
    // Miniature : un simple rectangle. Vidéo : une réponse vide — le test
    // vérifie l'affichage des cartes, pas la lecture.
    if (u.pathname.startsWith('/media/miniature-')) {
      return { code: 200, type: 'image/svg+xml', brut: '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="16"><rect width="9" height="16" fill="#16213A"/></svg>' };
    }
    if (u.pathname.startsWith('/media/video-')) return { code: 200, type: 'video/mp4', brut: '' };

    // ── Auth ──
    if (u.pathname.startsWith('/auth/v1/token')) return envoyer(200, session);
    if (u.pathname === '/auth/v1/signup') return envoyer(200, session);
    if (u.pathname === '/auth/v1/user') return envoyer(200, session.user);
    if (u.pathname === '/auth/v1/logout') return envoyer(204, {});
    if (u.pathname === '/auth/v1/recover') return envoyer(200, {});
    // Le code reçu par e-mail : 123456 est toujours le bon.
    if (u.pathname === '/auth/v1/verify') {
      return JSON.parse(corps || '{}').token === '123456' ? envoyer(200, session)
        : envoyer(403, { code: 403, error_code: 'otp_expired', msg: 'Token has expired or is invalid' });
    }

    // ── Fonctions ──
    if (u.pathname === '/rest/v1/rpc/get_feed') {
      const p = corps ? JSON.parse(corps) : {};
      const limite = p.p_limit ?? 20;
      let debut = 0;
      if (p.p_cursor_id) {
        const i = feed.findIndex((x) => x.id === p.p_cursor_id);
        debut = i >= 0 ? i + 1 : 0;
      }
      return envoyer(200, feed.slice(debut, debut + limite));
    }

    // Renvoie un OBJET, pas un tableau : la fonction réelle a pour type
    // de retour `public.profiles`, et supabase-js le rend tel quel.
    if (u.pathname === '/rest/v1/rpc/get_my_profile') return envoyer(200, profil);

    if (u.pathname === '/rest/v1/rpc/search_athletes') {
      const p = corps ? JSON.parse(corps) : {};
      const q = sansAccents(p.p_query);
      let r = [...athletes, ...(p.p_include_recruiters ? recruteurs : [])].filter((a) => {
        if (p.p_sport && a.sport !== p.p_sport) return false;
        if (p.p_gender && a.gender !== p.p_gender) return false;
        if (a.age != null && (a.age < (p.p_age_min ?? 0) || a.age > (p.p_age_max ?? 200))) return false;
        if (p.p_city && !sansAccents(a.city).includes(sansAccents(p.p_city))) return false;
        if (p.p_levels?.length && !(p.p_levels.includes(a.level) && (a.level !== 'pro' || a.level_proof_status === 'approved'))) return false;
        if (p.p_sans_club && a.has_club !== false) return false;
        if (p.p_centre_formation && !(a.centre_formation && a.level_proof_status === 'approved')) return false;
        if (p.p_position_id && a.position_id !== p.p_position_id) return false;
        if (q && !(sansAccents(a.full_name).includes(q) || sansAccents(a.club || a.organization).includes(q))) return false;
        return true;
      });
      r = r.map((a) => ({ ...a, match_source: q ? 'nom' : null }));
      const debut = p.p_offset ?? 0;
      return envoyer(200, r.slice(debut, debut + (p.p_limit ?? 20)));
    }

    if (u.pathname.startsWith('/rest/v1/rpc/increment_video_views')) return envoyer(200, null);
    if (u.pathname === '/functions/v1/accord-parental') {
      const b = JSON.parse(corps || '{}');
      if (b.email === 'demo@yatsai.app') return envoyer(200, { erreur: 'Cette adresse ne peut pas être celle de ton parent. Indique la sienne.' });
      demandeAccord = { parent_name: b.nom, parent_email: b.email, envoye: Date.now() };
      return envoyer(200, { envoye: true });
    }
    // Codes par e-mail : 123456 est toujours le bon. Une adresse en
    // @staderennais.fr donne le badge, les autres partent en vérification.
    if (u.pathname === '/functions/v1/codes-email') {
      const b = JSON.parse(corps || '{}');
      if (b.code !== undefined) {
        if (b.code !== '123456' || !codesEmail.adresse) return envoyer(200, { erreur: "Ce n'est pas le bon code. Regarde bien l'e-mail." });
        session.user.email = codesEmail.adresse.email; delete codesEmail.adresse;
        return envoyer(200, { email: session.user.email });
      }
      if (b.usage === 'club' && /@(gmail|hotmail|yahoo|orange|icloud|outlook)\./.test(b.email)) return envoyer(200, { erreur: "C'est une adresse personnelle. Il faut celle que ton club t'a donnée." });
      codesEmail[b.usage] = { email: b.email, envoye: Date.now() };
      return envoyer(200, { envoye: true });
    }
    if (u.pathname === '/rest/v1/rpc/mes_codes_email') {
      return envoyer(200, { email_club: null, en_cours: Object.fromEntries(Object.entries(codesEmail).map(([k, c]) => [k, { email: c.email, secondes: Math.floor((Date.now() - c.envoye) / 1000) }])) });
    }
    if (u.pathname === '/rest/v1/rpc/valider_email_club') {
      if (JSON.parse(corps || '{}').p_code !== '123456' || !codesEmail.club) return envoyer(200, { erreur: "Ce n'est pas le bon code. Regarde bien l'e-mail." });
      const verifie = codesEmail.club.email.endsWith('@staderennais.fr');
      delete codesEmail.club;
      const club = verifie && !/rennais/i.test(profil.organization) ? 'Stade rennais' : undefined;
      if (club) profil.organization = club;
      if (verifie) Object.assign(profil, { verified: true, badge: 'pro' });
      return envoyer(200, { verifie, club });
    }
    if (u.pathname === '/rest/v1/rpc/mon_accord_parental') {
      if (!demandeAccord) return envoyer(200, []);
      const { envoye, ...d } = demandeAccord;
      return envoyer(200, [{ ...d, secondes: Math.floor((Date.now() - envoye) / 1000) }]);
    }
    if (u.pathname === '/rest/v1/rpc/valider_code_parental') {
      if (JSON.parse(corps || '{}').p_code !== '123456') return envoyer(200, { erreur: "Ce n'est pas le bon code. Vérifie avec ton parent." });
      profil.parental_consent_at = new Date().toISOString();
      return envoyer(200, { ok: true });
    }
    // Codes de club. DEMOCENT et DEMOPR99 sont toujours valables.
    if (u.pathname === '/rest/v1/rpc/lire_code_club') return envoyer(200, lireCodeClub(JSON.parse(corps || '{}').p_code));
    if (u.pathname === '/rest/v1/rpc/mon_club') return envoyer(200, clubConfirme);
    if (u.pathname === '/rest/v1/rpc/utiliser_code_club') {
      const c = lireCodeClub(JSON.parse(corps || '{}').p_code);
      if (!c) return envoyer(400, { message: "Ce code n'est pas valable. Demande le code actuel à ton club." });
      clubConfirme = c;
      Object.assign(profil, { club: c.club, has_club: true, centre_formation: c.statut === 'centre', level_proof_status: 'approved',
        level: c.statut === 'pro' ? 'pro' : profil.level === 'pro' ? null : profil.level });
      return envoyer(200, c);
    }
    if (u.pathname === '/rest/v1/rpc/quitter_club') {
      clubConfirme = null;
      Object.assign(profil, { centre_formation: false, level_proof_status: 'none', level: profil.level === 'pro' ? null : profil.level });
      return envoyer(204, null);
    }
    if (u.pathname === '/rest/v1/rpc/recruteurs_autour') {
      if (profil.role !== 'athlete') return envoyer(200, []);
      const rad = Math.PI / 180;
      const km = ([la, lo]) => (profil.ville_lat == null ? null : Math.round(12742 * Math.asin(Math.sqrt(
        Math.sin((la - profil.ville_lat) * rad / 2) ** 2 + Math.cos(la * rad) * Math.cos(profil.ville_lat * rad) * Math.sin((lo - profil.ville_lon) * rad / 2) ** 2))));
      return envoyer(200, recruteurs.filter((r) => r.structure !== 'agence' || profil.age >= 18).map((r) => {
        const d = tables.applications.find((a) => a.recruiter_id === r.id);
        return { ...r, ville_lat: r.ville[0], ville_lon: r.ville[1], distance_km: km(r.ville), me_cherche: true, dossier_id: d?.id ?? null, dossier_statut: d?.status ?? null, dossier_lu: !!d?.viewed_at, peut_renvoyer: false };
      }).sort((a, b) => a.distance_km - b.distance_km));
    }
    if (u.pathname === '/rest/v1/rpc/envoyer_dossier') {
      const p = JSON.parse(corps || '{}');
      if (tables.applications.length >= 5) return envoyer(400, { code: 'P0001', message: 'Tu as envoyé tes 5 dossiers du jour. Reviens demain' });
      const d = { id: uuid(6200 + tables.applications.length), athlete_id: USER_ID, recruiter_id: p.p_recruteur, message: p.p_message?.trim() || null, sport: 'foot',
        video_ids: p.p_videos || [], status: 'sent', created_at: new Date().toISOString(), viewed_at: null, decided_at: null, reponse: null };
      tables.applications.push(d);
      tables.messages.push({ ...msg(100 + tables.messages.length, USER_ID, p.p_recruteur, `Je t'envoie mon dossier.${d.message ? `\n\n${d.message}` : ''}`, 0) });
      return envoyer(200, d.id);
    }
    if (u.pathname === '/rest/v1/rpc/ouvrir_dossier') {
      const d = tables.applications.find((a) => a.id === JSON.parse(corps || '{}').p_id);
      if (!d) return envoyer(200, null);
      if (d.recruiter_id === USER_ID) d.viewed_at ??= new Date().toISOString();
      const joueur = personnes().find((p) => p.id === d.athlete_id);
      const siennes = feed.filter((v) => v.video_url && (d.athlete_id === USER_ID ? v.sport === 'foot' : v.user_id === d.athlete_id));
      return envoyer(200, { ...d, joueur, mineur: (joueur.age ?? 0) < 18, distance_km: d.athlete_id === USER_ID ? null : 640,
        videos: d.video_ids.length ? d.video_ids.map((id) => feed.find((v) => v.id === id)).filter(Boolean) : siennes.slice(0, 3) });
    }
    if (u.pathname === '/rest/v1/rpc/contact_refuse') {
      const autre = JSON.parse(corps || '{}').p_autre;
      const agence = (p) => p?.structure === 'agence';
      const mineur = (p) => !!p && !p.is_recruiter && (p.age ?? 0) < 18;
      const lui = [...recruteurs, ...athletes].find((p) => p.id === autre);
      if ((agence(profil) && mineur(lui)) || (agence(lui) && mineur(profil))) return envoyer(200, 'agence');
      const sansBadge = (p) => !!p?.is_recruiter && !p.verified;
      if ((sansBadge(profil) && mineur(lui)) || (sansBadge(lui) && mineur(profil))) return envoyer(200, 'verification');
      return envoyer(200, lui && lui.messaging_pref !== 'all' ? 'choix' : null);
    }
    if (u.pathname === '/rest/v1/rpc/mon_effectif') return envoyer(200, effectif);
    if (u.pathname === '/rest/v1/rpc/creer_code_club') {
      const s = JSON.parse(corps || '{}').p_statut;
      effectif.codes[s] = { code: effectif.codes[s] ? 'R4TWP8HC' : 'K7QF29MX', expire_le: FIN_SAISON };
      return envoyer(200, effectif);
    }
    if (u.pathname === '/rest/v1/rpc/retirer_joueur_club') {
      effectif.joueurs = effectif.joueurs.filter((j) => j.id !== JSON.parse(corps || '{}').p_joueur);
      return envoyer(204, null);
    }
    // Vérification des comptes et des preuves, réservée à l'administrateur.
    if (u.pathname === '/rest/v1/rpc/file_de_verification') {
      if (!profil.is_admin) return envoyer(403, { message: "Réservé à l'administrateur" });
      return envoyer(200, { demandes, preuves: preuves.filter((p) => p.statut === 'pending') });
    }
    if (u.pathname === '/rest/v1/rpc/decider_badge') {
      const b = JSON.parse(corps || '{}');
      const d = demandes.find((x) => x.id === b.p_demande);
      d.status = b.p_badge ? 'approved' : 'rejected';
      Object.assign(d.profil, { verified: !!b.p_badge, badge: b.p_badge });
      const r = recruteurs.find((x) => x.id === d.profil.id);
      if (r) Object.assign(r, { verified: !!b.p_badge, badge: b.p_badge });
      return envoyer(204, null);
    }
    if (u.pathname === '/rest/v1/rpc/file_des_signalements') return envoyer(200, { total: signales.length, liste: signales, suspendus });
    if (u.pathname === '/rest/v1/rpc/decider_signalement') {
      const b = JSON.parse(corps || '{}');
      const s = signales.find((x) => x.cible === b.p_cible);
      signales = signales.filter((x) => x !== s);
      if (b.p_action === 'suspendre') suspendus.push({ ...s.auteur, depuis: ilYa(0) });
      return envoyer(200, {});
    }
    if (u.pathname === '/rest/v1/rpc/suspendre_compte') {
      suspendus = suspendus.filter((p) => p.id !== JSON.parse(corps || '{}').p_profil);
      return envoyer(204, null);
    }
    if (u.pathname === '/rest/v1/rpc/decider_video') {
      enRevue = enRevue.filter((v) => v.id !== JSON.parse(corps || '{}').p_video);
      return envoyer(204, null);
    }
    if (u.pathname === '/rest/v1/rpc/decider_preuve') {
      const b = JSON.parse(corps || '{}');
      preuves.find((x) => x.profil.id === b.p_joueur).statut = b.p_badge ? 'approved' : 'rejected';
      return envoyer(204, null);
    }
    if (u.pathname === '/storage/v1/object/sign/level-proofs') {
      const { paths = [] } = JSON.parse(corps || '{}');
      return envoyer(200, paths.map((path) => ({ path, error: null, signedURL: `/object/sign/level-proofs/${path}?token=faux` })));
    }
    if (u.pathname === '/rest/v1/rpc/accepter_conditions') {
      profil.terms_version = '2026-09-28';
      return envoyer(200, null);
    }
    // Publications restantes aujourd'hui. quota: 0 simule un quota épuisé.
    if (u.pathname === '/rest/v1/rpc/signaler_plantage') return envoyer(204, null);
    if (u.pathname === '/rest/v1/rpc/publications_restantes_aujourdhui') {
      return envoyer(200, options.quota ?? 3);
    }

    // ── Référentiels ──
    if (u.pathname === '/rest/v1/positions') return envoyer(200, POSITIONS);
    if (u.pathname === '/rest/v1/age_categories') return envoyer(200, AGE_CATEGORIES);
    if (u.pathname === '/rest/v1/seasons') return envoyer(200, SEASONS);
    if (u.pathname === '/rest/v1/competition_levels') return envoyer(200, COMPETITION_LEVELS);
    if (u.pathname === '/rest/v1/sports') return envoyer(200, SPORTS_TABLE);

    // ── Tables ──
    const uneOuListe = (lignes) => envoyer(200, objet ? (lignes[0] ?? null) : lignes);
    if (u.pathname === '/rest/v1/profiles') {
      if (methode === 'PATCH') { Object.assign(profil, JSON.parse(corps || '{}')); return uneOuListe([profil]); }
      return uneOuListe(filtrer(personnes(), u));
    }
    // Vidéos d'un profil (galerie) : les lignes du fil qui ont un fichier.
    // Le profil connecté en reçoit sept, pour que sa galerie ne soit pas vide.
    if (u.pathname === '/rest/v1/videos') {
      // Comme la base : la première vidéo d'un compte attend l'administrateur.
      if (methode === 'POST') return envoyer(201, { needs_review: !!options.attente || JSON.parse(corps).needs_review });
      if (u.searchParams.has('needs_review')) return envoyer(200, profil.is_admin ? enRevue : []);
      const auteur = (u.searchParams.get('user_id') || '').replace(/^eq\./, '');
      const avecFichier = feed.filter(v => v.video_url);
      const lignes = auteur === USER_ID
        ? avecFichier.filter(v => v.sport === 'foot').slice(0, 7).map((v, i) => ({ ...v, user_id: USER_ID, needs_review: !!options.attente && i === 0 }))
        : auteur ? avecFichier.filter(v => v.user_id === auteur) : avecFichier;
      return envoyer(200, lignes);
    }
    const nomTable = u.pathname.replace('/rest/v1/', '');
    if (nomTable === 'plantages' && !profil.is_admin) return envoyer(200, []);
    if (tables[nomTable]) {
      const t = tables[nomTable];
      if (methode === 'POST') {
        if (u.searchParams.has('on_conflict')) t.length = 0; // une ligne par personne
        const neuves = [JSON.parse(corps || '[]')].flat().map((l, i) => ({ id: uuid(8000 + t.length + i), created_at: new Date().toISOString(), read: false, ...(nomTable === 'certification_requests' ? { status: 'pending' } : {}), ...l }));
        t.push(...neuves); return uneOuListe(neuves);
      }
      const visees = filtrer(t, u);
      if (methode === 'PATCH') { visees.forEach(l => Object.assign(l, JSON.parse(corps || '{}'))); return uneOuListe(visees); }
      if (methode === 'DELETE') { tables[nomTable] = t.filter(l => !visees.includes(l)); return uneOuListe(visees); }
      return uneOuListe(visees);
    }
    if (u.pathname.startsWith('/rest/v1/')) return envoyer(200, []);
    if (u.pathname === '/functions/v1/stockage-videos') return envoyer(200, { actif: false });

    return envoyer(404, { message: 'non gere par le mock' });
  }

  return { repondre, session, profil, USER_ID };
}
