// Fabrique src/villes.txt : coordonnées de GeoNames (CC BY 4.0), noms,
// populations et départements de l'Insee. À relancer rarement.
//
// Dans un dossier vide, télécharger puis décompresser chaque paquet dans son
// sous-dossier (aucun n'est une dépendance de l'application) :
//   atc/  npm pack all-the-cities          (et y installer pbf@3)
//   eta/  npm pack @etalab/decoupage-administratif
//   cj/   npm pack cities.json
// Puis, depuis ce dossier : node <dépôt>/outils/villes/generer.cjs
const chemin=require('path');const ici=(p)=>chemin.resolve(process.cwd(),p);
const fs=require('fs');const cities=require(ici('atc/package/index.js'));
const D=ici('eta/package/data')+'/';const com=new Map(JSON.parse(fs.readFileSync(D+'communes.json')).filter(c=>c.type==='commune-actuelle').map(c=>[c.code,c]));
const reg=new Map(JSON.parse(fs.readFileSync(D+'regions.json')).map(r=>[r.code,r.nom]));const dep=new Map(JSON.parse(fs.readFileSync(D+'departements.json')).map(r=>[r.code,r.nom]));
const adm1=new Map(JSON.parse(fs.readFileSync('cj/package/admin1.json')).map(a=>[a.code,a.name]));
const pays=new Intl.DisplayNames('fr',{type:'region'});
const FR={Brussels:'Bruxelles',Antwerpen:'Anvers',Antwerp:'Anvers',Gent:'Gand',Brugge:'Bruges',Leuven:'Louvain',Mechelen:'Malines',Kortrijk:'Courtrai',Oostende:'Ostende','Zürich':'Zurich',Bern:'Berne',Basel:'Bâle',Luzern:'Lucerne',Biel:'Bienne',Algiers:'Alger',Marrakesh:'Marrakech',Fes:'Fès',Tangier:'Tanger','Meknès':'Meknès',Tunis:'Tunis',London:'Londres',Edinburgh:'Édimbourg',Barcelona:'Barcelone',Sevilla:'Séville',Seville:'Séville',Valencia:'Valence',Zaragoza:'Saragosse',Lisbon:'Lisbonne',Rome:'Rome',Milan:'Milan',Turin:'Turin',Naples:'Naples',Genoa:'Gênes',Florence:'Florence',Venice:'Venise',Munich:'Munich',Hamburg:'Hambourg','Köln':'Cologne',Frankfurt:'Francfort','Frankfurt am Main':'Francfort-sur-le-Main',Dresden:'Dresde','Nürnberg':'Nuremberg',Warsaw:'Varsovie',Vienna:'Vienne',Athens:'Athènes',Copenhagen:'Copenhague',Moscow:'Moscou',Beijing:'Pékin',Cairo:'Le Caire',Montréal:'Montréal','Québec':'Québec','The Hague':'La Haye',"N'Djamena":"N'Djamena"};
const PROCHE=new Set(['BE','CH','LU','MC','RE','GP','MQ','GF','YT','NC','PF','PM','BL','MF']);const MOYEN=new Set(['MA','DZ','TN','SN','CI','CM','ML','CD','CG','GN','BF','BJ','TG','GA','MG','NE','TD','HT','ES','IT','DE','PT','GB','NL','CA']);
const lignes=[],vus=new Set();let sans=0;
const FRP=new Set(['FR','RE','GP','MQ','GF','YT']);const n=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]/g,'');
const parNom=new Map();for(const i of com.values()){const k=i.departement+n(i.nom);parNom.set(k,i)}
const insee=c=>{if(!FRP.has(c.country))return null;const d=c.country==='FR'?(c.muni||'').slice(0,2):(c.muni||'').slice(0,3);return com.get(c.muniSub)||parNom.get(d+n(c.name))||parNom.get(d+n(c.name).replace(/^(la|le|les|l)/,''))};
const groupe=new Map();for(const c of cities){if(/^PPL(X|H|Q|W)$/.test(c.featureCode))continue;const i=insee(c);if(i)groupe.set(i.code,[...(groupe.get(i.code)||[]),c])}

for(const c of cities){
  if(/^PPL(X|H|Q|W)$/.test(c.featureCode))continue;
  const [lon,lat]=c.loc.coordinates;let nom=FR[c.name]||c.name,zone,p=pays.of(c.country),pop=c.population;
  const i=insee(c);
  if(c.country==='FR'||i){ if(!i){sans++;continue} if(vus.has(i.code))continue;
    // plusieurs lieux par commune : on garde celui qui porte le nom de la commune
    const memes=groupe.get(i.code);const bon=memes.find(x=>n(x.name)===n(i.nom))||memes.sort((a,b)=>b.population-a.population)[0];if(bon!==c)continue;
    vus.add(i.code);nom=i.nom;pop=i.population||pop;p='France';lignes.push([nom,dep.get(i.departement),reg.get(i.region),p,lat,lon,pop,i.departement]);continue}
  const seuil=PROCHE.has(c.country)?0:MOYEN.has(c.country)?20000:300000;if(pop<seuil)continue;
  if(PROCHE.has(c.country)&&c.country.length&&!['BE','CH','LU','MC'].includes(c.country))p={RE:'La Réunion',GP:'Guadeloupe',MQ:'Martinique',GF:'Guyane',YT:'Mayotte'}[c.country]||p;
  zone=adm1.get(c.country+'.'+c.adminCode)||'';lignes.push([nom,'',zone,p,lat,lon,pop,'']);
}
for(const [code,lat,lon] of [['75056',48.857,2.352],['69123',45.76,4.84],['13055',43.296,5.37]])if(!vus.has(code)){const i=com.get(code);vus.add(code);lignes.push([i.nom,'',reg.get(i.region),'France',lat,lon,i.population,i.departement])}
{const u=n;for(const c of JSON.parse(fs.readFileSync('cj/package/cities.json'))){if(!FRP.has(c.country))continue;const d=c.country==='FR'?c.admin2:{RE:'974',GP:'971',MQ:'972',GF:'973',YT:'976'}[c.country];const i=parNom.get(d+u(c.name));if(!i||vus.has(i.code)||(i.population||0)<1000)continue;vus.add(i.code);lignes.push([i.nom,'',reg.get(i.region),'France',+c.lat,+c.lng,i.population,i.departement])}}
lignes.sort((a,b)=>b[6]-a[6]);
const NF=new Set(lignes.filter(l=>l[3]==='France').map(l=>l[2]));
// nom|région ou zone|pays|département|lat|lon ; région/pays en index
const zones=[],pz=[],iz=new Map(),ip=new Map();const idx=(m,t,v)=>{if(!m.has(v)){m.set(v,t.length);t.push(v)}return m.get(v)};
const out=lignes.map(l=>[l[0],l[7],idx(iz,zones,l[2]),idx(ip,pz,l[3]),l[4].toFixed(2),l[5].toFixed(2)].join('|'));
fs.writeFileSync(chemin.join(__dirname,'../../src/villes.txt'),[zones.join('|'),pz.join('|'),...out].join('\n')+'\n');
console.log('villes',lignes.length,'France',lignes.filter(l=>l[3]==='France').length,'communes FR >2000 manquantes',[...com.values()].filter(c=>c.population>2000&&!vus.has(c.code)).length,'sans insee',sans);
