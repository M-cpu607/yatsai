// Suppression définitive du compte, demandée depuis les paramètres.
//
// Les fichiers d'abord, le compte ensuite : une fois le compte supprimé,
// plus personne ne pourrait redemander l'effacement des fichiers. Si une
// étape échoue, on s'arrête et la personne peut recommencer.
import { createClient } from "npm:@supabase/supabase-js@2";

const URL_SUPABASE = Deno.env.get("SUPABASE_URL")!;
const CLE_PUBLIQUE = Deno.env.get("SUPABASE_ANON_KEY")!;
const CLE_SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
// Dans chacun, les fichiers d'une personne sont dans un dossier à son identifiant.
const ESPACES = ["videos", "avatars", "banners", "level-proofs", "signed-posts"];

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const autorisation = req.headers.get("Authorization") ?? "";
    const admin = createClient(URL_SUPABASE, CLE_SERVICE);
    const { data: { user } } = await admin.auth.getUser(autorisation.replace(/^Bearer /i, ""));
    if (!user) return json({ error: "User not found" }, 401);

    const r = await fetch(`${URL_SUPABASE}/functions/v1/stockage-videos`, {
      method: "POST",
      headers: { Authorization: autorisation, apikey: CLE_PUBLIQUE, "Content-Type": "application/json" },
      body: JSON.stringify({ action: "tout-effacer" }),
    });
    await r.body?.cancel();
    if (!r.ok) throw new Error(`stockage-videos a répondu ${r.status}`);

    for (const espace of ESPACES) {
      const dossier = admin.storage.from(espace);
      for (let tour = 0; tour < 50; tour++) {
        const { data, error } = await dossier.list(user.id, { limit: 100 });
        if (error) throw error;
        if (!data.length) break;
        const { data: effaces, error: refus } = await dossier.remove(data.map((f) => `${user.id}/${f.name}`));
        if (refus) throw refus;
        if (!effaces.length) throw new Error(`Rien n'a été effacé dans ${espace}`);
      }
    }

    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw error;
    return json({ ok: true, deleted: user.id });
  } catch (e) {
    console.error("delete-account :", e);
    return json({ error: "La suppression a échoué" }, 500);
  }
});
