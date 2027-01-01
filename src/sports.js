import { tr, minuscule, poste as trPoste } from './langue.js'
// Tous les sports de Yatsai : ceux où l'on recrute, c'est-à-dire où existent
// des clubs qui recrutent, des centres de formation, des sélections ou des
// bourses universitaires. Une seule liste pour toute l'application ; la base
// a la même (table `sports`), et refuse ce qu'elle ne connaît pas. Un test
// compare les deux (e2e/sports.test.mjs).
//
// `mots` : ce qu'on peut écrire dans la recherche, en plus du nom.
export const FAMILLES = [
  { nom: tr('Sports collectifs'), sports: [
    { id: 'foot', label: tr('Football'), mots: ['foot', 'footballeur', 'footballeuse', 'soccer'] },
    { id: 'basket', label: tr('Basketball'), mots: ['basket', 'basketteur', 'basketteuse'] },
    { id: 'rugby', label: tr('Rugby'), mots: ['rugby a xv', 'rugby a sept', 'rugby a 7', 'rugbyman', 'rugbywoman'] },
    { id: 'hand', label: tr('Handball'), mots: ['hand', 'handballeur', 'handballeuse'] },
    { id: 'volley', label: tr('Volleyball'), mots: ['volley', 'volleyeur', 'volleyeuse'] },
    { id: 'futsal', label: tr('Futsal'), mots: ['foot en salle', 'football en salle'] },
    { id: 'beach-volley', label: tr('Beach-volley'), mots: ['beach volleyball', 'volley de plage'] },
    { id: 'rugby-13', label: tr('Rugby à XIII'), mots: ['rugby a 13', 'treiziste', 'rugby league'] },
    { id: 'football-us', label: tr('Football américain'), mots: ['foot americain', 'foot us', 'nfl', 'flag football'] },
    { id: 'baseball', label: tr('Baseball'), mots: [] },
    { id: 'softball', label: tr('Softball'), mots: [] },
    { id: 'hockey', label: tr('Hockey sur glace'), mots: ['hockey', 'hockeyeur', 'hockeyeuse', 'nhl'] },
    { id: 'hockey-gazon', label: tr('Hockey sur gazon'), mots: [] },
    { id: 'rink-hockey', label: tr('Rink-hockey'), mots: ['hockey sur patins', 'roller hockey'] },
    { id: 'floorball', label: tr('Floorball'), mots: ['unihockey'] },
    { id: 'water-polo', label: tr('Water-polo'), mots: ['poloiste'] },
    { id: 'cricket', label: tr('Cricket'), mots: [] },
    { id: 'crosse', label: tr('Crosse'), mots: ['lacrosse'] },
    { id: 'netball', label: tr('Netball'), mots: [] },
    { id: 'foot-aus', label: tr('Football australien'), mots: ['foot australien', 'footy', 'afl'] },
    { id: 'gaelique', label: tr('Sports gaéliques'), mots: ['football gaelique', 'hurling', 'camogie'] },
    { id: 'kabaddi', label: tr('Kabaddi'), mots: [] },
  ] },
  { nom: tr('Raquette'), sports: [
    { id: 'tennis', label: tr('Tennis'), mots: ['tennisman', 'tenniswoman'] },
    { id: 'padel', label: tr('Padel'), mots: [] },
    { id: 'badminton', label: tr('Badminton'), mots: [] },
    { id: 'pingpong', label: tr('Tennis de table'), mots: ['ping pong', 'pongiste'] },
    { id: 'squash', label: tr('Squash'), mots: [] },
  ] },
  { nom: tr('Athlétisme, endurance et gym'), sports: [
    { id: 'athle', label: tr('Athlétisme'), mots: ['athle', 'course a pied'] },
    { id: 'triathlon', label: tr('Triathlon'), mots: ['triathlete'] },
    { id: 'cyclo', label: tr('Cyclisme'), mots: ['cycliste', 'velo', 'bmx', 'vtt'] },
    { id: 'gym', label: tr('Gymnastique'), mots: ['gym', 'gymnaste', 'grs'] },
    { id: 'haltero', label: tr('Haltérophilie'), mots: ['haltero', 'halterophile'] },
    { id: 'escalade', label: tr('Escalade'), mots: [] },
  ] },
  { nom: tr('Sports nautiques'), sports: [
    { id: 'nat', label: tr('Natation'), mots: ['nageur', 'nageuse', 'plongeon', 'natation artistique'] },
    { id: 'aviron', label: tr('Aviron'), mots: ['rameur', 'rameuse'] },
    { id: 'canoe', label: tr('Canoë-kayak'), mots: ['canoe', 'kayak', 'kayakiste'] },
    { id: 'voile', label: tr('Voile'), mots: ['planche a voile', 'kitesurf', 'kitefoil', 'kite'] },
    { id: 'surf', label: tr('Surf'), mots: ['surfeur', 'surfeuse'] },
  ] },
  { nom: tr('Combat'), sports: [
    { id: 'box', label: tr('Boxe'), mots: ['boxeur', 'boxeuse', 'boxe anglaise'] },
    { id: 'mma', label: tr('MMA'), mots: ['arts martiaux mixtes'] },
    { id: 'kickboxing', label: tr('Kick-boxing et muay-thaï'), mots: ['kick boxing', 'kickboxing', 'muay thai', 'boxe thai', 'boxe thailandaise', 'boxe francaise', 'savate'] },
    { id: 'judo', label: tr('Judo'), mots: ['judoka'] },
    { id: 'karate', label: tr('Karaté'), mots: ['karateka'] },
    { id: 'taekwondo', label: tr('Taekwondo'), mots: [] },
    { id: 'lutte', label: tr('Lutte'), mots: ['lutteur', 'lutteuse'] },
    { id: 'escrime', label: tr('Escrime'), mots: ['escrimeur', 'escrimeuse'] },
    { id: 'sumo', label: tr('Sumo'), mots: [] },
  ] },
  { nom: tr('Neige et glace'), sports: [
    { id: 'ski', label: tr('Ski'), mots: ['skieur', 'skieuse', 'ski alpin', 'ski de fond'] },
    { id: 'snow', label: tr('Snowboard'), mots: ['snow', 'snowboardeur', 'snowboardeuse'] },
    { id: 'biathlon', label: tr('Biathlon'), mots: ['biathlete'] },
    { id: 'patinage', label: tr('Patinage'), mots: ['patineur', 'patineuse', 'short track'] },
    { id: 'bobsleigh', label: tr('Bobsleigh, luge et skeleton'), mots: ['bobsleigh', 'bob', 'luge', 'skeleton'] },
    { id: 'curling', label: tr('Curling'), mots: [] },
  ] },
  { nom: tr('Adresse et équitation'), sports: [
    { id: 'golf', label: tr('Golf'), mots: ['golfeur', 'golfeuse'] },
    { id: 'equitation', label: tr('Équitation'), mots: ['cavalier', 'cavaliere', 'jockey'] },
    { id: 'tir', label: tr('Tir sportif'), mots: ['tir'] },
    { id: 'tir-arc', label: tr("Tir à l'arc"), mots: ['archer', 'archere'] },
  ] },
  { nom: tr('Pilotage, glisse urbaine et esport'), sports: [
    { id: 'karting', label: tr('Karting et automobile'), mots: ['karting', 'kart', 'sport auto', 'sport automobile'] },
    { id: 'moto', label: tr('Moto'), mots: ['motocross', 'motard'] },
    { id: 'skate', label: tr('Skateboard'), mots: ['skate', 'skateur', 'skateuse'] },
    { id: 'esport', label: tr('Esport'), mots: ['e sport', 'jeu video', 'gamer'] },
  ] },
];
export const SPORTS = FAMILLES.flatMap(f => f.sports);
export const nomSport = (id) => SPORTS.find(s => s.id === id)?.label ?? null;

// Des postes que tout le monde comprend sans le nom du sport. Ailleurs, on
// l'ajoute : « Vitesse » ou « Défenseur » seuls ne veulent rien dire.
const POSTE_SEUL = new Set(['foot', 'basket', 'rugby', 'hand', 'volley', 'athle', 'nat', 'cyclo', 'football-us', 'baseball', 'cricket', 'kickboxing', 'bobsleigh']);
export function posteLisible(x) {
  const sport = nomSport(x?.sport);
  const poste = x?.position && trPoste(x.sport, x.position);
  if (!poste) return sport;
  if (!sport || (POSTE_SEUL.has(x.sport) && !/^centre$/i.test(x.position))) return poste;
  return `${sport}, ${/^.\p{Ll}/u.test(poste) ? minuscule(poste[0]) + poste.slice(1) : poste}`;
}
