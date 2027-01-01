// Tous les sports de Yatsai : ceux où l'on recrute, c'est-à-dire où existent
// des clubs qui recrutent, des centres de formation, des sélections ou des
// bourses universitaires. Une seule liste pour toute l'application ; la base
// a la même (table `sports`), et refuse ce qu'elle ne connaît pas. Un test
// compare les deux (e2e/sports.test.mjs).
//
// `mots` : ce qu'on peut écrire dans la recherche, en plus du nom.
export const FAMILLES = [
  { nom: 'Sports collectifs', sports: [
    { id: 'foot', label: 'Football', mots: ['foot', 'footballeur', 'footballeuse', 'soccer'] },
    { id: 'basket', label: 'Basketball', mots: ['basket', 'basketteur', 'basketteuse'] },
    { id: 'rugby', label: 'Rugby', mots: ['rugby a xv', 'rugby a sept', 'rugby a 7', 'rugbyman', 'rugbywoman'] },
    { id: 'hand', label: 'Handball', mots: ['hand', 'handballeur', 'handballeuse'] },
    { id: 'volley', label: 'Volleyball', mots: ['volley', 'volleyeur', 'volleyeuse'] },
    { id: 'futsal', label: 'Futsal', mots: ['foot en salle', 'football en salle'] },
    { id: 'beach-volley', label: 'Beach-volley', mots: ['beach volleyball', 'volley de plage'] },
    { id: 'rugby-13', label: 'Rugby à XIII', mots: ['rugby a 13', 'treiziste', 'rugby league'] },
    { id: 'football-us', label: 'Football américain', mots: ['foot americain', 'foot us', 'nfl', 'flag football'] },
    { id: 'baseball', label: 'Baseball', mots: [] },
    { id: 'softball', label: 'Softball', mots: [] },
    { id: 'hockey', label: 'Hockey sur glace', mots: ['hockey', 'hockeyeur', 'hockeyeuse', 'nhl'] },
    { id: 'hockey-gazon', label: 'Hockey sur gazon', mots: [] },
    { id: 'rink-hockey', label: 'Rink-hockey', mots: ['hockey sur patins', 'roller hockey'] },
    { id: 'floorball', label: 'Floorball', mots: ['unihockey'] },
    { id: 'water-polo', label: 'Water-polo', mots: ['poloiste'] },
    { id: 'cricket', label: 'Cricket', mots: [] },
    { id: 'crosse', label: 'Crosse', mots: ['lacrosse'] },
    { id: 'netball', label: 'Netball', mots: [] },
    { id: 'foot-aus', label: 'Football australien', mots: ['foot australien', 'footy', 'afl'] },
    { id: 'gaelique', label: 'Sports gaéliques', mots: ['football gaelique', 'hurling', 'camogie'] },
    { id: 'kabaddi', label: 'Kabaddi', mots: [] },
  ] },
  { nom: 'Raquette', sports: [
    { id: 'tennis', label: 'Tennis', mots: ['tennisman', 'tenniswoman'] },
    { id: 'padel', label: 'Padel', mots: [] },
    { id: 'badminton', label: 'Badminton', mots: [] },
    { id: 'pingpong', label: 'Tennis de table', mots: ['ping pong', 'pongiste'] },
    { id: 'squash', label: 'Squash', mots: [] },
  ] },
  { nom: 'Athlétisme, endurance et gym', sports: [
    { id: 'athle', label: 'Athlétisme', mots: ['athle', 'course a pied'] },
    { id: 'triathlon', label: 'Triathlon', mots: ['triathlete'] },
    { id: 'cyclo', label: 'Cyclisme', mots: ['cycliste', 'velo', 'bmx', 'vtt'] },
    { id: 'gym', label: 'Gymnastique', mots: ['gym', 'gymnaste', 'grs'] },
    { id: 'haltero', label: 'Haltérophilie', mots: ['haltero', 'halterophile'] },
    { id: 'escalade', label: 'Escalade', mots: [] },
  ] },
  { nom: 'Sports nautiques', sports: [
    { id: 'nat', label: 'Natation', mots: ['nageur', 'nageuse', 'plongeon', 'natation artistique'] },
    { id: 'aviron', label: 'Aviron', mots: ['rameur', 'rameuse'] },
    { id: 'canoe', label: 'Canoë-kayak', mots: ['canoe', 'kayak', 'kayakiste'] },
    { id: 'voile', label: 'Voile', mots: ['planche a voile', 'kitesurf', 'kitefoil', 'kite'] },
    { id: 'surf', label: 'Surf', mots: ['surfeur', 'surfeuse'] },
  ] },
  { nom: 'Combat', sports: [
    { id: 'box', label: 'Boxe', mots: ['boxeur', 'boxeuse', 'boxe anglaise'] },
    { id: 'mma', label: 'MMA', mots: ['arts martiaux mixtes'] },
    { id: 'kickboxing', label: 'Kick-boxing et muay-thaï', mots: ['kick boxing', 'kickboxing', 'muay thai', 'boxe thai', 'boxe thailandaise', 'boxe francaise', 'savate'] },
    { id: 'judo', label: 'Judo', mots: ['judoka'] },
    { id: 'karate', label: 'Karaté', mots: ['karateka'] },
    { id: 'taekwondo', label: 'Taekwondo', mots: [] },
    { id: 'lutte', label: 'Lutte', mots: ['lutteur', 'lutteuse'] },
    { id: 'escrime', label: 'Escrime', mots: ['escrimeur', 'escrimeuse'] },
    { id: 'sumo', label: 'Sumo', mots: [] },
  ] },
  { nom: 'Neige et glace', sports: [
    { id: 'ski', label: 'Ski', mots: ['skieur', 'skieuse', 'ski alpin', 'ski de fond'] },
    { id: 'snow', label: 'Snowboard', mots: ['snow', 'snowboardeur', 'snowboardeuse'] },
    { id: 'biathlon', label: 'Biathlon', mots: ['biathlete'] },
    { id: 'patinage', label: 'Patinage', mots: ['patineur', 'patineuse', 'short track'] },
    { id: 'bobsleigh', label: 'Bobsleigh, luge et skeleton', mots: ['bobsleigh', 'bob', 'luge', 'skeleton'] },
    { id: 'curling', label: 'Curling', mots: [] },
  ] },
  { nom: 'Adresse et équitation', sports: [
    { id: 'golf', label: 'Golf', mots: ['golfeur', 'golfeuse'] },
    { id: 'equitation', label: 'Équitation', mots: ['cavalier', 'cavaliere', 'jockey'] },
    { id: 'tir', label: 'Tir sportif', mots: ['tir'] },
    { id: 'tir-arc', label: "Tir à l'arc", mots: ['archer', 'archere'] },
  ] },
  { nom: 'Pilotage, glisse urbaine et esport', sports: [
    { id: 'karting', label: 'Karting et automobile', mots: ['karting', 'kart', 'sport auto', 'sport automobile'] },
    { id: 'moto', label: 'Moto', mots: ['motocross', 'motard'] },
    { id: 'skate', label: 'Skateboard', mots: ['skate', 'skateur', 'skateuse'] },
    { id: 'esport', label: 'Esport', mots: ['e sport', 'jeu video', 'gamer'] },
  ] },
];
export const SPORTS = FAMILLES.flatMap(f => f.sports);
export const nomSport = (id) => SPORTS.find(s => s.id === id)?.label ?? null;

// Des postes que tout le monde comprend sans le nom du sport. Ailleurs, on
// l'ajoute : « Vitesse » ou « Défenseur » seuls ne veulent rien dire.
const POSTE_SEUL = new Set(['foot', 'basket', 'rugby', 'hand', 'volley', 'athle', 'nat', 'cyclo', 'football-us', 'baseball', 'cricket', 'kickboxing', 'bobsleigh']);
export function posteLisible(x) {
  const sport = nomSport(x?.sport);
  const poste = x?.position;
  if (!poste) return sport;
  if (!sport || (POSTE_SEUL.has(x.sport) && !/^centre$/i.test(poste))) return poste;
  return `${sport}, ${/^.[a-zà-ÿ]/.test(poste) ? poste[0].toLowerCase() + poste.slice(1) : poste}`;
}
