# Test de fumée navigateur

Vérifie que l'application tourne réellement — de l'écran de connexion
jusqu'au défilement du feed — **sans toucher au vrai Supabase**.

Utile pour deux choses :

- valider une modification du feed sans consommer votre quota de bande
  passante ni polluer la base ;
- travailler sur l'interface quand le projet Supabase est en pause, ou
  depuis un réseau qui bloque `*.supabase.co`.

## Lancer

```bash
npm i -D playwright && npx playwright install chromium   # une seule fois

node e2e/fake-supabase.mjs &                             # faux backend, port 8901
printf 'VITE_SUPABASE_URL=http://127.0.0.1:8901\nVITE_SUPABASE_ANON_KEY=faux\n' > .env.local
npm run build && npx vite preview --port 4173 &
node e2e/smoke.mjs
rm .env.local                                            # revenir au vrai backend
```

`CHROME_PATH` permet de désigner un Chromium déjà installé,
`SHOT_DIR` le dossier où déposer les captures.

## Ce qui est vérifié

1. L'accueil montre la promesse et les deux entrées, et son halo suit le
   joueur de la vidéo.
2. Connexion, et écran « mot de passe oublié ».
3. Le fil : une ligne d'identité, les détails (adversaire, date) en
   touchant le titre, pagination par curseur (20 → 60), ancien lien YouTube
   écarté.
4. La recherche : une phrase est comprise, redite, et ramène le bon joueur ;
   le panneau de filtres annonce le nombre de résultats ; le niveau se lit
   « à partir de » et se cumule avec « sans club ».
5. La publication en trois étapes : durée et quota annoncés, un toucher
   lance le suivi, le formulaire final s'affiche.
6. Messages (demandes et conversations ensemble) et profil.
7. Un plantage provoqué : écran de secours, rapport sans compte ni nom, et
   « Relancer » qui ramène l'application.
8. Aucune requête applicative en échec, aucune erreur JavaScript.

## Tests sans navigateur

```bash
node --test e2e/recherche.test.mjs   # phrases de recherche → filtres
node --test e2e/suivi.test.mjs       # le halo suit-il le bon joueur ?
```

Le second rejoue cinq actions dont la position exacte du joueur est connue
(scènes 3D de `outils/scenes`), avec les détections du vrai modèle. Des
vidéos réelles donneront des résultats différents : à mesurer sur téléphone.

Les échecs réseau vers Google Fonts sont comptés à
part : ce sont des hôtes externes, et ils échouent normalement derrière
un proxy restrictif sans que l'application soit en cause.

## Le faux backend

`fake-supabase.mjs` implémente le strict nécessaire :

| Route | Rôle |
|---|---|
| `POST /auth/v1/token` · `/signup` | renvoie une session valide, quel que soit le mot de passe |
| `GET /auth/v1/user` | l'utilisateur de cette session |
| `POST /rest/v1/rpc/get_feed` | 60 vidéos, **pagination par curseur incluse** |
| `GET /rest/v1/profiles` | un profil d'athlète complet |
| `GET /rest/v1/videos` | les vidéos d'un profil (`user_id=eq.…`) ; sept pour le profil connecté |
| `HEAD` sur toute table | un comptage : total dans `Content-Range`, sans corps, comme PostgREST |
| `GET /media/*` | miniatures et fichiers vidéo du fil |

Le curseur est réellement honoré (`p_cursor_id` positionne le départ) —
sans quoi le test de défilement infini ne prouverait rien.

Le fil contient un ancien lien YouTube, sans fichier, que l'application doit
écarter.

`FAUX_ROLE=recruteur node e2e/fake-supabase.mjs` fait du compte connecté un
recruteur (organisation, critères de recrutement) : c'est le mode qui sert à
vérifier à l'œil le bouton « Faire une proposition » et la carte « Ce que je
recherche ». Le test de fumée, lui, tourne en mode athlète.

`FAUX_CONDITIONS=0` donne un compte qui n'a pas accepté les conditions
d'utilisation : l'application doit alors afficher l'écran d'acceptation
avant tout le reste. `accepter_conditions` les marque acceptées (en
mémoire : relancer le faux backend pour recommencer).

`FAUX_ADMIN=1` donne un compte administrateur : l'écran de modération se
remplit de demandes.

`FAUX_AGE=12` donne un compte de 12 ans sans accord parental : écran où
l'on désigne le parent, puis où l'on tape son code. Le faux code est
toujours `123456` ; il débloque le compte (en mémoire lui aussi).

Les données et les réponses vivent dans `faux-supabase-coeur.mjs`, sans
serveur ; `fake-supabase.mjs` ne fait que les exposer en HTTP.

## La version de démonstration

`npm run build:demo` produit, dans `dist-demo/`, une application qui tourne
seule dans le navigateur, sans aucun serveur : `src/demo/installation.js`
intercepte chaque appel à Supabase et y répond avec ce même faux Supabase.
Un bandeau « Démo, données fictives » le rappelle à l'écran. La version
normale n'en contient rien : `vite.config.js` remplace ce module par un
module vide hors du mode `demo`.

Les cinq séquences animées viennent de `src/demo/media` (scènes 3D de
`outils/scenes`). `?role=recruteur` ouvre le compte recruteur, `?accueil`
le premier écran.

`npm run build:presentation` ajoute la page pour investisseurs
(`outils/presentation`) : les deux téléphones côte à côte, dans
`dist-demo/index.html` ; l'application y devient `app.html`.