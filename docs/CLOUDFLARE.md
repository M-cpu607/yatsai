# Mettre les vidéos sur Cloudflare

L'application est prête. Tant que les quatre valeurs de l'étape 5 ne sont pas
saisies, les vidéos continuent d'aller sur Supabase. Les noms des boutons
peuvent changer un peu d'une version à l'autre du site de Cloudflare.

**Ne colle jamais les clés dans une conversation, un e-mail ou le code.**

## 1. Le compte
Crée un compte sur cloudflare.com, puis ouvre **R2 Object Storage**. Une carte
bancaire est demandée. Les 10 premiers Go sont gratuits chaque mois.

## 2. L'espace de stockage
**Create bucket** :
- nom : `yatsai-videos`
- emplacement : **Specify jurisdiction → European Union**. Ce choix ne peut
  plus être changé ensuite.

## 3. Les réglages de l'espace (onglet Settings)
- **Public Development URL → Enable** : donne une adresse en `https://pub-….r2.dev`.
  Elle suffit pour le test, pas pour le grand public (débit limité).
- **CORS policy → Add**, colle ceci à la place du texte affiché :

```json
[
  {
    "AllowedOrigins": ["*"],
    "AllowedMethods": ["GET", "HEAD", "PUT"],
    "AllowedHeaders": ["content-type", "cache-control"],
    "MaxAgeSeconds": 3600
  }
]
```

`*` ne permet à personne d'envoyer un fichier : il faut toujours une adresse
d'envoi signée, que seule l'application donne à une personne connectée.

- Copie l'adresse **S3 API** affichée en haut. Elle finit par `/yatsai-videos`
  et contient `.eu.`.

## 4. La clé d'accès
Page R2 → **Manage API tokens → Create API token** :
- droits : **Object Read & Write**
- uniquement l'espace `yatsai-videos`

La clé secrète ne s'affiche qu'une fois : garde la page ouverte pour l'étape 5.

## 5. Les quatre valeurs dans Supabase
Supabase → **Edge Functions → Secrets** :

| Nom | Valeur |
|---|---|
| `R2_ADRESSE` | l'adresse S3 API de l'étape 3 |
| `R2_CLE` | Access Key ID |
| `R2_CLE_SECRETE` | Secret Access Key |
| `VIDEOS_DOMAINE` | l'adresse `https://pub-….r2.dev` |

## 6. Vérifier
Publie une vidéo depuis l'application : elle doit apparaître dans l'espace
`yatsai-videos`, avec sa miniature.

## 7. Avant le grand public : ton domaine
Ajoute le domaine à Cloudflare (offre gratuite) et remplace, chez le vendeur du
domaine, les serveurs DNS par ceux que Cloudflare affiche. Puis, dans l'espace :
**Settings → Custom Domains → Add** `videos.ton-domaine.fr`, et mets cette
adresse dans `VIDEOS_DOMAINE`. Les vidéos déjà publiées gardent l'ancienne
adresse : il faut aussi mettre à jour `videos.video_url` et
`videos.thumbnail_url`, puis désactiver l'adresse `r2.dev`.
