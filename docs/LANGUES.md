# Les langues

Français, anglais, espagnol, portugais, allemand, italien, arabe. L'application
s'ouvre dans la langue du téléphone, en anglais si on ne la parle pas ; chacun
peut en choisir une autre dans Paramètres.

## Comment ça marche

- Le français est écrit dans le code : `tr('Publier')`, `tr('{0} ans', 17)`.
- Chaque langue est un fichier `src/langues/<code>.json` : phrase française →
  traduction. Phrase absente : le français s'affiche.
- La base garde tout en français (postes, niveaux, pays, notifications) ;
  la traduction se fait à l'affichage (`trServeur`, `poste`, `pays`). Une
  phrase ajoutée dans une migration va aussi dans `outils/langues/serveur.txt`.
- La recherche comprend une phrase dans chaque langue : `src/rechercheLangues.js`.
- L'arabe se lit de droite à gauche : écrire `ms-`, `me-`, `start-`, `end-`,
  `text-start` et jamais `ml-`, `mr-`, `left-`, `right-`, `text-left`.
- iPhone : les demandes d'autorisation sont dans `ios/App/App/InfoPlist.xcstrings`,
  et la liste des langues dans `Info.plist` (`CFBundleLocalizations`). Sans cette
  liste, iOS annonce tous les téléphones en anglais.

## Ajouter une phrase

L'écrire avec `tr()`, puis :

```bash
node outils/langues/extraire.mjs --manque   # ce qui manque, par langue
node --test e2e/langues.test.mjs            # rien d'oublié, variables et boutons justes
```

Pour voir une langue sans changer son téléphone : `?langue=ar` à la fin de
l'adresse.

## Ajouter une langue

`LANGUES` et `LOCALE` dans `src/langue.js`, son fichier, son lexique de
recherche, et les deux fichiers de l'iPhone.

## Ce qui reste en français

- Les conditions d'utilisation et la politique de confidentialité, jusqu'à leur
  relecture juridique. À traduire avant d'ouvrir dans un autre pays.
- Ce que les gens écrivent : titres, messages, présentations.

Les traductions n'ont pas été relues par des personnes dont c'est la langue.
