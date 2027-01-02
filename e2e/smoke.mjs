// Test de fumée : l'app tourne-t-elle vraiment, de l'accueil au feed ?
// Voir e2e/README.md.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';

const BASE = 'http://127.0.0.1:4173';
const SHOT = process.env.SHOT_DIR ?? '.';
const res = [];
const ok = (n, c, d = '') => { res.push({ n, c, d }); console.log(`${c ? 'OK   ' : 'ECHEC'}  ${n}${d ? '  — ' + d : ''}`); };

const nav = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const ctx = await nav.newContext({ locale: 'fr-FR', viewport: { width: 420, height: 900 } });
const page = await ctx.newPage();
page.setDefaultTimeout(8000);

const erreurs = [];
page.on('console', m => { if (m.type() === 'error') erreurs.push(m.text()); });
const echecsReseau = [];
page.on('requestfailed', r => {
  // Chromium signale toute requête HEAD comme « interrompue » : sans corps
  // à lire, il coupe la lecture — même quand la réponse est arrivée et
  // qu'elle est bonne. Les comptages de Supabase passent par HEAD.
  if (r.method() === 'HEAD' && r.failure()?.errorText === 'net::ERR_ABORTED') return;
  // Idem pour la vidéo locale (blob:) qu'on quitte ou dont on change l'instant.
  if (r.url().startsWith('blob:') && r.failure()?.errorText === 'net::ERR_ABORTED') return;
  echecsReseau.push(`${r.url()} :: ${r.failure()?.errorText}`);
});
page.on('pageerror', e => erreurs.push('PAGEERROR: ' + e.message));

const clic = async (motif, attente = 700) => {
  const el = page.getByText(motif).first();
  if (!(await el.count())) return false;
  await el.evaluate(e => e.click());
  await page.waitForTimeout(attente);
  return true;
};

const bouton = async (nom, attente = 700, exact = true) => {
  await page.getByRole('button', { name: nom, exact }).first().evaluate(e => e.click());
  await page.waitForTimeout(attente);
};
const texte = () => page.locator('body').innerText();

// ── 1. Accueil, puis écran de connexion ──
await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.getByText('Je suis athlète').waitFor({ timeout: 10000 });
ok('Accueil : la promesse et les deux entrées', /On ne verra\s+que toi/.test(await texte())
   && await page.getByText('Je recrute').count() > 0);
await page.waitForTimeout(900);
await page.screenshot({ path: `${SHOT}/1-accueil.png` });
{
  // Le halo de l'intro doit être posé sur la vidéo, et bouger avec elle.
  const position = () => page.evaluate(() => {
    const h = document.querySelector('[data-halo-joueur] svg')?.getBoundingClientRect();
    return h ? [Math.round(h.x), Math.round(h.y)] : null;
  });
  const p1 = await position(); await page.waitForTimeout(900); const p2 = await position();
  ok('Accueil : le halo suit le joueur', !!p1 && !!p2 && String(p1) !== String(p2), `${p1} → ${p2}`);
}

await clic(/se connecter/i);
ok('Écran de connexion affiché', await page.locator('input[type="email"]').count() > 0);

// ── 2. « Mot de passe oublié » ──
await clic(/mot de passe oublié/i);
await page.fill('input[type="email"]', 'andreas@example.com');
await clic(/recevoir un code/i);
await page.fill('input[autocomplete="one-time-code"]', '000000');
await bouton('Continuer');
ok('Mot de passe oublié : un mauvais code est refusé', (await texte()).includes('Code incorrect ou expiré'));
await page.fill('input[autocomplete="one-time-code"]', '123456');
await bouton('Continuer');
ok('Mot de passe oublié : le bon code mène au nouveau mot de passe',
   (await page.locator('input[type="password"]').count()) === 2);
await page.locator('input[type="password"]').nth(0).fill('nouveau123');
await page.locator('input[type="password"]').nth(1).fill('nouveau123');
await clic(/enregistrer et entrer/i);
await page.waitForTimeout(800);
ok('Mot de passe oublié : on entre dans l\'application', await page.locator('nav button').count() === 5);
await page.evaluate(() => localStorage.clear());
await page.reload(); await page.waitForTimeout(3600);
await clic(/se connecter/i);

// ── 3. Connexion ──
await page.fill('input[type="email"]', 'andreas@example.com');
await page.fill('input[type="password"]', 'motdepasse123');
await page.click('button[type="submit"]');
await page.locator('nav button').first().waitFor({ timeout: 10000 });
await page.waitForTimeout(1500);
await clic(/plus tard/i, 400);            // écarter la bannière de saison

// ── 4. Le fil ──
// Une carte = un titre qui déplie les détails.
const cartes = () => page.locator('button[aria-expanded]').count();
const avant = await cartes();
ok('Première page limitée', avant > 0 && avant <= 25, `${avant} cartes au chargement`);
ok('Fil : nom et identité en une ligne', /Kylian Benga\n+Attaquant · 17 ans · Bordeaux/.test(await texte()));
await page.locator('button[aria-expanded]').first().evaluate(e => e.click());
await page.waitForTimeout(400);
{
  // Ce que `get_feed` doit rendre, vu depuis l'écran.
  const t = await texte();
  ok('Détails : adversaire et date du match', /Adversaire\s+\S+/.test(t) && /Date\s+\d+ \S+ \d{4}/.test(t));
}
await page.screenshot({ path: `${SHOT}/2-fil.png` });

const scroller = page.locator('div.overflow-y-auto').first();
for (let i = 0; i < 8; i++) {
  await scroller.evaluate(el => { el.scrollTop = el.scrollHeight; });
  await page.waitForTimeout(400);
}
const apres = await cartes();
ok('Défilement infini charge une page suivante', apres > avant, `${avant} → ${apres} cartes`);
ok('Ancien lien YouTube écarté du fil', !(await texte()).includes('Ancien lien YouTube')
   && await page.locator('iframe[src*="youtube"]').count() === 0);

// ── 5. La recherche en une phrase ──
await page.locator('nav button').nth(1).evaluate(e => e.click());
await page.waitForTimeout(1500);
ok('Compte annoncé comme « affichés », pas « trouvés »', /affich/i.test(await texte()),
   'la liste est paginée : annoncer un total qu\'on n\'a pas serait faux');
await bouton('Recruteurs autour de toi', 1200, false);
{
  const ecran = page.getByRole('dialog', { name: 'Recruteurs autour de toi' });
  const t = await ecran.innerText();
  ok('Autour de toi : du plus proche au plus loin', t.indexOf('Paul Etcheverry') > 0 && t.indexOf('Paul Etcheverry') < t.indexOf('Samira Kaci') && !t.includes('Marc Duval'));
  ok('Autour de toi : pas d\'agence pour un joueur de 17 ans', !t.includes('Lemaire'));
  await bouton('Partout', 900);
  ok('Carte : les recruteurs sont posés dessus', await ecran.getByRole('group', { name: 'Carte des recruteurs' }).getByRole('button', { name: /\d recruteurs autour de/ }).count() > 0);
  await bouton('50 km', 600);
  await bouton(/^Crée ton dossier/, 900);
  await page.locator('#mot').fill('Je cherche un club pour la saison prochaine.');
  await bouton('Enregistrer mon dossier', 900);
  ok('Mon dossier : créé sans choisir de recruteur', (await texte()).includes('Ton dossier est prêt'));
  await bouton('Voir les recruteurs', 900);
  ok('Mon dossier : prêt à envoyer', (await ecran.innerText()).includes('Prêt à envoyer, 3 vidéos'));
  await bouton('Envoyer mon dossier à Samira Kaci', 900);
  ok('Mon dossier : le message est déjà là', (await page.locator('#mot').inputValue()).startsWith('Je cherche un club'));
  await page.locator('#mot').fill('Mon point fort : ma vitesse.');
  await bouton('Envoyer mon dossier', 900);
  ok('Dossier envoyé', (await texte()).includes('Dossier envoyé'));
  await bouton('Continuer', 900);
  await ecran.getByRole('button', { name: 'Envoyé', exact: true }).evaluate(e => e.click());
  await page.waitForTimeout(900);
  const d = await page.getByRole('dialog', { name: 'Dossier' }).innerText();
  ok('Dossier : relu, avec son suivi', d.includes('ma vitesse') && /Lu\s+En attente/.test(d));
  await bouton('Retour'); await bouton('Retour');
}
await page.fill('textarea', 'Un milieu de moins de 20 ans à Nantes');
await page.waitForTimeout(1500);
{
  const t = await texte();
  ok('Phrase comprise et redite', /Je cherche Milieu, Jusqu'à 19 ans, Nantes/.test(t));
  ok('Phrase : le bon joueur, et lui seul', t.includes('Karim Benzaoui') && !t.includes('Kylian Benga'));
}
await page.screenshot({ path: `${SHOT}/3-recherche.png` });
await bouton('Filtres', 800, false);
{
  const annonce = await page.locator('button', { hasText: /^Voir / }).last().textContent().catch(() => '');
  ok('Filtres : le bouton annonce le résultat', /^Voir \d+/.test(annonce || ''), annonce || '(absent)');
  // « À partir de National » + sans club se cumulent ; l'un puis l'autre.
  await page.locator('button', { hasText: /^Voir / }).last().evaluate(e => e.click());
  await page.fill('textarea', '');
  await bouton('Filtres', 800, false);
  await page.getByRole('button', { name: 'Régional', exact: true }).evaluate(e => e.click());
  await page.waitForTimeout(1200);
  const seuil = await page.locator('main, body').first().innerText();
  await page.getByRole('button', { name: 'Sans club', exact: true }).evaluate(e => e.click());
  await page.waitForTimeout(1200);
  await page.locator('button', { hasText: /^Voir / }).last().evaluate(e => e.click());
  await page.waitForTimeout(500);
  const cumul = await texte();
  ok('Niveau « à partir de Régional » : National et Pro compris, Loisir exclu',
     seuil.includes('Karim Benzaoui') && seuil.includes('Sékou Traoré') && !seuil.includes('Yanis Haddad'));
  ok('« Sans club » se cumule avec le niveau',
     cumul.includes('Lucas Mendes') && !cumul.includes('Enzo Garnier') && !cumul.includes('Karim Benzaoui')
     && cumul.includes('À partir de Régional'));
}

// ── 6. Publier : trois étapes ──
await bouton('Filmer');
{
  const t = await texte();
  ok('Publier : durée et quota annoncés', /30 secondes au plus/.test(t) && /Encore 3 publications/.test(t));
  await page.locator('input[type=file]').first().setInputFiles(
    fileURLToPath(new URL('../src/demo/media/foot.mp4', import.meta.url)));
  await page.getByText('Touche-toi sur la vidéo').waitFor({ timeout: 10000 });
  const b = await page.locator('form video').boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  // On vérifie ici que l'analyse démarre ; sa justesse est mesurée par
  // suivi.test.mjs (elle prend une minute sans carte graphique).
  let vu = false;
  for (let i = 0; i < 40 && !vu; i++) {
    await page.waitForTimeout(500);
    vu = /Le halo te suit… ([3-9]|\d\d)\s?%/.test(await texte());
  }
  ok('Publier : un toucher lance le suivi', vu);
  await bouton('Arrêter le suivi', 400);
  await page.getByRole('button', { name: /^Continuer/ }).first().evaluate(e => e.click());
  await page.waitForTimeout(500);
  ok('Publier : dernière étape', (await texte()).includes('Raconte')
     && await page.getByRole('button', { name: 'Publier', exact: true }).count() === 1);
}

// ── 7. Messages et profil ──
await page.locator('nav button').nth(3).evaluate(e => e.click());
await page.waitForTimeout(1200);
ok('Messages : demandes et conversations sur un seul écran',
   /En attente de réponse[\s\S]*Conversations/.test(await texte()));
await page.locator('nav button').nth(4).evaluate(e => e.click());
await page.waitForTimeout(1500);
await clic(/plus tard/i, 400);
{
  const vignettes = await page.locator('[aria-label="Options de la vidéo"]').count();
  ok('Profil : galerie de vidéos', vignettes === 7, `${vignettes} vignettes sur 7`);
  const lignes = (await texte()).split('\n').map(l => l.trim());
  ok('Profil : aucune ligne qui commence par « · »', !lignes.some(l => l.startsWith('·')));
}
await page.screenshot({ path: `${SHOT}/4-profil.png` });
// Le code du club remplace le justificatif.
await bouton('Modifier', 800);
await page.getByLabel('Code du club').fill('demo-cent');
await page.getByText('FC Nantes').waitFor({ timeout: 5000 });
await page.getByRole('button', { name: /^Enregistrer/ }).evaluate(e => e.click());
await page.waitForTimeout(1200);
ok('Code du club : club et centre de formation confirmés',
   /FC Nantes[\s\S]*Centre de formation vérifié/.test(await texte()));

// ── 8. Un plantage : un écran de secours, et un rapport sans nom ──
{
  const c = await nav.newContext({ locale: 'fr-FR', viewport: { width: 420, height: 900 }, storageState: await ctx.storageState() });
  const p = await c.newPage();
  const rapports = [];
  p.on('request', r => { if (r.url().endsWith('/rpc/signaler_plantage')) rapports.push({ ...r.postDataJSON().p, auth: r.headers().authorization }); });
  // Une donnée que l'écran ne sait pas afficher fait planter tout React.
  await p.route('**/rpc/get_feed', async (route) => {
    const r = await route.fetch(); const lignes = await r.json();
    await route.fulfill({ response: r, json: lignes.map(l => ({ ...l, title: { casse: true }, author_name: { casse: true } })) });
  });
  await p.goto(BASE);
  await p.getByRole('button', { name: 'Relancer' }).waitFor({ timeout: 10000 }).catch(() => {});
  ok("Plantage : écran de secours au lieu d'un écran noir", await p.getByText('Yatsai a eu un problème.').count() === 1);
  await p.waitForTimeout(400);
  const r = rapports.find(x => x.genre === 'ecran');
  ok('Plantage : un rapport part, sans compte ni nom', !!r && !r.auth && r.ecran === 'fil' && r.pile.length > 20 && !/andreas|@example/i.test(JSON.stringify(r)),
     r && `${r.message.slice(0, 60)} — ${r.pile.split('\n')[0]}`);
  await p.unroute('**/rpc/get_feed');
  await p.getByRole('button', { name: 'Relancer' }).click();
  await p.locator('nav button').first().waitFor({ timeout: 10000 });
  ok("Plantage : « Relancer » ramène l'application", await p.locator('nav button').count() === 5);
  await c.close();
}

// ── 9. Moins de 15 ans : rien sans le code reçu par le parent ──
{
  const c = await nav.newContext({ locale: 'fr-FR', viewport: { width: 420, height: 900 }, storageState: await ctx.storageState() });
  const p = await c.newPage();
  p.on('pageerror', e => erreurs.push('PAGEERROR: ' + e.message));
  const naissance = `${new Date().getFullYear() - 13}-01-01`;
  await p.route('**/rpc/get_my_profile', async (route) => {
    const r = await route.fetch(); const profil = await r.json();
    await route.fulfill({ response: r, json: { ...profil, birthdate: naissance } });
  });
  const lire = () => p.locator('body').innerText();
  const code = p.getByLabel('Code reçu par ton parent');
  await p.goto(BASE);
  await p.getByLabel('Nom de ton parent').fill('Claire Martin');
  ok('Moins de 15 ans : le compte est bloqué', await p.locator('nav').count() === 0);
  await p.getByLabel('Son adresse e-mail').fill('demo@yatsai.app');
  await p.getByRole('button', { name: 'Envoyer le code' }).click();
  await p.getByRole('alert').waitFor();
  ok("Moins de 15 ans : une adresse refusée est expliquée, rien ne part", /ne peut pas être celle/.test(await lire()) && await code.count() === 0);
  await p.getByLabel('Son adresse e-mail').fill('claire@exemple.fr');
  await p.screenshot({ path: `${SHOT}/9-parent.png` });
  await p.getByRole('button', { name: 'Envoyer le code' }).click();
  await code.fill('000000');
  ok('Moins de 15 ans : code envoyé au parent, renvoi bloqué une minute', /claire@exemple\.fr/.test(await lire()) && await p.getByRole('button', { name: /Renvoyer un code dans \d+ s/ }).isDisabled());
  await p.getByRole('button', { name: 'Activer mon compte' }).click();
  await p.getByRole('alert').waitFor();
  ok('Moins de 15 ans : un mauvais code est refusé', /pas le bon code/.test(await lire()));
  await p.screenshot({ path: `${SHOT}/9-code.png` });
  await p.reload();
  await code.fill('123456');
  await p.getByRole('button', { name: 'Activer mon compte' }).click();
  await p.locator('nav button').first().waitFor({ timeout: 10000 }).catch(() => {});
  ok("Moins de 15 ans : le bon code ouvre l'application", await p.locator('nav button').count() === 5);
  await c.close();
}

// ── 10. Codes par e-mail : adresse du compte, et badge du recruteur ──
{
  const c = await nav.newContext({ locale: 'fr-FR', viewport: { width: 420, height: 900 }, storageState: await ctx.storageState() });
  const p = await c.newPage();
  p.setDefaultTimeout(8000);
  p.on('pageerror', e => erreurs.push('PAGEERROR: ' + e.message));
  let recruteur = false, badge = false;
  await p.route('**/rpc/get_my_profile', async (route) => {
    const r = await route.fetch(); const profil = await r.json();
    await route.fulfill({ response: r, json: recruteur ? { ...profil, is_recruiter: true, role: 'recruiter', structure: 'club', organization: 'Stade rennais', verified: badge, badge: badge ? 'pro' : null } : profil });
  });
  const lire = () => p.locator('body').innerText();
  const code = p.getByLabel('Code à 6 chiffres');
  const parametres = async () => {
    await p.goto(BASE);
    await p.locator('nav button').last().click();
    await p.getByRole('button', { name: 'Paramètres' }).click();
  };
  await parametres();
  await p.getByRole('button', { name: /^E-mail/ }).click();
  await p.getByLabel('Nouvelle adresse e-mail').fill('neuve@exemple.fr');
  await p.getByRole('button', { name: 'Recevoir un code' }).click();
  await code.waitFor();
  await parametres();
  await code.fill('000000');
  ok('Adresse du compte : le code attendu survit à un redémarrage', /neuve@exemple\.fr/.test(await lire()));
  await p.getByRole('button', { name: 'Confirmer', exact: true }).click();
  await p.getByRole('alert').waitFor();
  ok('Adresse du compte : un mauvais code ne change rien', /pas le bon code/.test(await lire()));
  await code.fill('123456');
  await p.getByRole('button', { name: 'Confirmer', exact: true }).click();
  await p.getByText('Adresse changée.').waitFor().catch(() => {});
  ok('Adresse du compte : le bon code la change', /E-mail\s+neuve@exemple\.fr/.test(await lire()));

  recruteur = true;
  await parametres();
  await p.getByRole('button', { name: /^Demander le badge/ }).click();
  await p.getByLabel('Ton adresse e-mail du club').fill('camille@gmail.com');
  await p.screenshot({ path: `${SHOT}/10-badge.png` });
  await p.getByRole('button', { name: 'Recevoir un code' }).click();
  await p.getByRole('alert').waitFor();
  ok('Badge : une adresse personnelle est refusée', /adresse personnelle/.test(await lire()) && await code.count() === 0);
  await p.getByLabel('Ton adresse e-mail du club').fill('camille@club-inconnu.fr');
  await p.getByRole('button', { name: 'Recevoir un code' }).click();
  await code.fill('123456');
  await p.screenshot({ path: `${SHOT}/10-code.png` });
  await p.getByRole('button', { name: 'Confirmer', exact: true }).click();
  await p.getByText('Demande de badge envoyée').waitFor().catch(() => {});
  ok('Badge : une adresse inconnue part en vérification', /En cours d'examen/.test(await lire()) && !/Club professionnel/.test(await lire()));
  await p.getByRole('button', { name: /^Demande de badge envoyée/ }).click();
  await p.getByLabel('Ton adresse e-mail du club').fill('camille@staderennais.fr');
  await p.getByRole('button', { name: 'Recevoir un code' }).click();
  await code.fill('123456');
  badge = true;
  await p.getByRole('button', { name: 'Confirmer', exact: true }).click();
  await p.getByText('Club professionnel').waitFor().catch(() => {});
  ok("Badge : l'adresse du club le donne tout de suite", /Ton badge vaut pour Stade rennais/.test(await lire()));
  await c.close();
}

// ── 11. Aucune erreur applicative ──
// Le proxy de cet environnement bloque tout hôte externe. On distingue donc
// les échecs réseau externes (attendus) des erreurs applicatives.
const externes = echecsReseau.filter(u => /youtube|ytimg|gstatic|googleapis|fonts/.test(u));
const internes = echecsReseau.filter(u => !/youtube|ytimg|gstatic|googleapis|fonts/.test(u));
console.log(`\n  ressources externes bloquées par le proxy : ${externes.length}`);
if (internes.length) internes.slice(0, 5).forEach(u => console.log('    INTERNE ' + u.slice(0, 110)));

const graves = erreurs.filter(e =>
  !/favicon|React DevTools|ERR_TUNNEL_CONNECTION_FAILED|ERR_CERT_AUTHORITY_INVALID|Failed to load resource|WebSocket/i.test(e));
ok('Aucune requête applicative en échec', internes.length === 0, internes.slice(0, 2).join(' | '));
ok('Aucune erreur JavaScript applicative', graves.length === 0, graves.slice(0, 3).join(' | '));

await nav.close();
const echecs = res.filter(r => !r.c).length;
console.log(`\n${res.length - echecs}/${res.length} vérifications passées`);
process.exit(echecs ? 1 : 0);
