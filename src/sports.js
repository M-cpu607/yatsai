// Liste volontairement limitée aux sports que l'IA embarquée (COCO-SSD) sait
// reconnaître à leur matériel/équipement visible. Les sports « au geste seul »
// (natation, athlétisme, boxe, MMA, golf…) ne sont pas proposés car l'IA ne
// peut pas les valider de façon fiable, et il n'y a plus d'override.
export const SPORTS = [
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

// « Simple » ou « Joueur » ne veut rien dire seul : on ajoute le sport.
export function posteLisible(x) {
  const sport = SPORTS.find(s => s.id === x?.sport)?.label;
  const poste = x?.position;
  if (!poste) return sport || null;
  return /^(simple|double|double mixte|joueur|centre)$/i.test(poste) && sport ? `${sport}, ${poste.toLowerCase()}` : poste;
}
