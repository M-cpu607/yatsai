// Ce que partagent l'écran de lancement et l'accueil : le logo passe de l'un
// à l'autre sans changer de taille ni de place.
export const TAILLE_LOGO = 52
export const calme = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
