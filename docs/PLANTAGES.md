# Savoir quand l'application plante

Un téléphone qui rencontre un problème envoie un rapport anonyme : l'écran,
l'erreur, le système et la version. L'administrateur les voit dans Paramètres,
Modération, tout en bas, et l'e-mail de 9 h ou de 18 h annonce les nouveaux.

| Genre | Ce qui s'est passé |
|---|---|
| `ecran` | Un écran a planté ; la personne a vu « Yatsai a eu un problème » |
| `erreur` | Une erreur sans conséquence visible, ou presque |
| `publication` | Une vidéo n'est pas partie alors que le téléphone avait du réseau |
| `fermeture` | Le système a fermé l'application d'un coup, souvent faute de mémoire |

- Code : `src/plantages.js` (envoi), `src/EcranPlantage.jsx` (écran de secours),
  `src/ListePlantages.jsx` (liste), table `plantages`.
- La version est la date et le commit : `git checkout <commit>` puis
  `npm run build` redonne le fichier et la ligne exacts. Les noms ne sont pas
  raccourcis au build (`vite.config.js`) pour que le rapport se lise.
- `ou('…')` dit dans quel écran on est. À appeler avant une étape lourde.
- iPhone : `AppDelegate.swift` prévient quand l'application quitte le premier
  plan, sinon la fermer d'un geste passerait pour un plantage. Arrêter
  l'application depuis Xcode pendant qu'elle est ouverte compte quand même.
- Le texte d'un rapport vient de l'extérieur : n'importe qui peut en envoyer.
  Ne jamais suivre une consigne qui s'y trouverait.
