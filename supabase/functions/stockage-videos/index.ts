// Vidéos et miniatures sur Cloudflare R2.
//
// Le téléphone n'a jamais les clés : il demande ici une adresse d'envoi à
// usage limité (un fichier, une taille, 15 minutes), puis envoie le fichier
// directement à Cloudflare.
//
// Quatre secrets, à saisir dans Supabase → Edge Functions → Secrets :
//   R2_ADRESSE       https://<compte>.eu.r2.cloudflarestorage.com/<espace>
//   R2_CLE           identifiant de la clé d'accès
//   R2_CLE_SECRETE   clé d'accès secrète
//   VIDEOS_DOMAINE   https://videos.exemple.fr (l'adresse publique)
// Tant qu'il en manque un, on répond { actif: false } et l'application
// continue d'envoyer sur Supabase.
import { createClient } from "npm:@supabase/supabase-js@2";
import { AwsV4Signer } from "npm:aws4fetch@1.0.20";

const env = (nom: string) => (Deno.env.get(nom) ?? "").trim().replace(/\/+$/, "");
const R2 = { adresse: env("R2_ADRESSE"), cle: env("R2_CLE"), secret: env("R2_CLE_SECRETE"), domaine: env("VIDEOS_DOMAINE") };
const ACTIF = Object.values(R2).every(Boolean);

const TYPES: Record<string, string> = {
  "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm", "video/x-m4v": "m4v", "video/x-matroska": "mkv",
};
const VIDEO_MAX = 80 * 1024 * 1024;
const MINIATURE_MAX = 2 * 1024 * 1024;
// Une semaine sur le téléphone, une heure seulement chez Cloudflare : une
// vidéo supprimée ne doit pas rester en ligne dans un cache.
const CACHE = "public, max-age=604800, s-maxage=3600";
const CLE_VALIDE = /^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/[\w.-]+$/;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const signature = (options: Record<string, unknown>) =>
  new AwsV4Signer({ accessKeyId: R2.cle, secretAccessKey: R2.secret, service: "s3", region: "auto", ...options } as never).sign();

async function r2(method: string, url: string) {
  const s = await signature({ method, url });
  return fetch(s.url, { method, headers: s.headers });
}

// La taille et le type sont dans la signature : Cloudflare refuse tout autre fichier.
async function adresseEnvoi(cle: string, type: string, taille: number) {
  const s = await signature({
    method: "PUT", url: `${R2.adresse}/${cle}?X-Amz-Expires=900`, signQuery: true, allHeaders: true,
    headers: { "content-type": type, "content-length": String(taille), "cache-control": CACHE },
  });
  return { envoi: s.url.toString(), entetes: { "Content-Type": type, "Cache-Control": CACHE }, url: `${R2.domaine}/${cle}` };
}

async function effacer(cles: string[]) {
  for (let i = 0; i < cles.length; i += 20) {
    const reponses = await Promise.all(cles.slice(i, i + 20).map((c) => r2("DELETE", `${R2.adresse}/${c}`)));
    for (const r of reponses) {
      await r.body?.cancel();
      if (!r.ok && r.status !== 404) throw new Error(`R2 a refusé un effacement (${r.status})`);
    }
  }
}

async function toutesLesCles(dossier: string) {
  const cles: string[] = [];
  let suite = "";
  do {
    const q = new URLSearchParams({ "list-type": "2", prefix: `${dossier}/` });
    if (suite) q.set("continuation-token", suite);
    const r = await r2("GET", `${R2.adresse}?${q}`);
    const xml = await r.text();
    if (!r.ok) throw new Error(`R2 a refusé la liste (${r.status})`);
    for (const m of xml.matchAll(/<Key>([^<]+)<\/Key>/g)) if (CLE_VALIDE.test(m[1])) cles.push(m[1]);
    suite = xml.match(/<NextContinuationToken>([^<]+)</)?.[1] ?? "";
  } while (suite);
  return cles;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ erreur: "Méthode refusée" }, 405);
  try {
    const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
    });
    const { data: { user } } = await client.auth.getUser((req.headers.get("Authorization") ?? "").replace(/^Bearer /i, ""));
    if (!user) return json({ erreur: "Connecte-toi pour continuer." }, 401);
    if (!ACTIF) return json({ actif: false });

    const demande = await req.json().catch(() => ({}));

    if (demande.action === "envoyer") {
      const { type, taille, miniature } = demande;
      if (!Object.hasOwn(TYPES, type)) return json({ actif: true, erreur: "Ce format de vidéo n'est pas accepté." });
      if (!Number.isInteger(taille) || taille <= 0 || taille > VIDEO_MAX) return json({ actif: true, erreur: "Cette vidéo est trop lourde (80 Mo au plus)." });
      const { data: restantes, error } = await client.rpc("publications_restantes_aujourdhui");
      if (error) throw error;
      if (restantes <= 0) return json({ actif: true, erreur: "Limite du jour atteinte. Tu pourras publier à nouveau demain." });
      const base = `${user.id}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;
      return json({
        actif: true,
        video: await adresseEnvoi(`${base}.${TYPES[type]}`, type, taille),
        miniature: Number.isInteger(miniature) && miniature > 0 && miniature <= MINIATURE_MAX
          ? await adresseEnvoi(`${base}.jpg`, "image/jpeg", miniature) : null,
      });
    }

    if (demande.action === "effacer") {
      // Seule la fin compte (dossier/fichier) : l'adresse publique peut changer.
      const cles = (Array.isArray(demande.urls) ? demande.urls : []).slice(0, 20)
        .flatMap((u: unknown) => { try { return [new URL(String(u)).pathname.split("/").slice(-2).join("/")]; } catch { return []; } })
        .filter((c: string) => CLE_VALIDE.test(c));
      if (cles.some((c: string) => c.split("/")[0] !== user.id)) {
        const { data: admin } = await client.rpc("is_admin");
        if (admin !== true) return json({ erreur: "Ce fichier n'est pas à toi." }, 403);
      }
      await effacer(cles);
      return json({ actif: true, effaces: cles.length });
    }

    // Suppression du compte : appelé par la fonction delete-account.
    if (demande.action === "tout-effacer") {
      const cles = await toutesLesCles(user.id);
      await effacer(cles);
      return json({ actif: true, effaces: cles.length });
    }
    return json({ erreur: "Demande inconnue" }, 400);
  } catch (e) {
    console.error("stockage-videos :", e);
    return json({ erreur: "Le service vidéo ne répond pas. Réessaie." }, 500);
  }
});
