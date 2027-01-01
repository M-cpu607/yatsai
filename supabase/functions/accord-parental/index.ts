// Envoie au parent le code qui active le compte d'un enfant de moins de 15 ans.
//
// Le code n'est jamais renvoyé au téléphone : l'enfant doit le demander à son
// parent, puis l'application le vérifie (fonction SQL valider_code_parental).
// Les limites d'envoi sont dans preparer_code_parental.
//
// Un secret, partagé avec alerte-moderation : BREVO_CLE_API.
import { createClient } from "npm:@supabase/supabase-js@2";
import { messageParent } from "./message.ts";

const EXPEDITEUR = { name: "Yatsai", email: "contact@yatsai.app" };
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const PAS_PARTI = "L'e-mail n'est pas parti. Réessaie dans un instant.";

// « refuse » : rien n'est parti. « incertain » : pas de réponse à temps, l'e-mail
// a pu partir ; on garde le code et l'envoi reste compté.
async function envoyer(email: string, m: ReturnType<typeof messageParent>) {
  const cle = (Deno.env.get("BREVO_CLE_API") ?? "").trim();
  if (!cle) { console.error("clé BREVO_CLE_API absente"); return "refuse"; }
  try {
    const r = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": cle, "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ sender: EXPEDITEUR, to: [{ email }], subject: m.sujet, htmlContent: m.html, textContent: m.texte }),
      signal: AbortSignal.timeout(10_000),
    });
    await r.body?.cancel();
    if (r.ok) return "parti";
    // Pas le corps de la réponse : il peut citer l'adresse du parent.
    console.error(`Brevo ${r.status}`);
    return "refuse";
  } catch (e) {
    console.error("Brevo injoignable :", (e as Error).name);
    return "incertain";
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "POST") return json({ erreur: "Méthode refusée" }, 405);
  try {
    const base = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false },
    });
    const { data: { user } } = await base.auth.getUser((req.headers.get("Authorization") ?? "").replace(/^Bearer /i, ""));
    if (!user) return json({ erreur: "Connexion requise." }, 401);

    const { nom, email, langue } = await req.json().catch(() => ({}));
    if (typeof nom !== "string" || typeof email !== "string") return json({ erreur: PAS_PARTI }, 400);

    const { data, error } = await base.rpc("preparer_code_parental", { p_enfant: user.id, p_nom: nom, p_email: email });
    // P0001 : un refus expliqué, écrit pour l'enfant.
    if (error?.code === "P0001") return json({ erreur: error.message });
    if (error) throw new Error(error.message);

    const resultat = await envoyer(email.trim().toLowerCase(), messageParent(langue, data));
    if (resultat === "refuse") {
      const { error: e } = await base.rpc("annuler_code_parental", { p_enfant: user.id });
      if (e) console.error("annuler_code_parental :", e.message);
    }
    return json(resultat === "parti" ? { envoye: true } : { erreur: PAS_PARTI });
  } catch (e) {
    console.error("accord-parental :", (e as Error).message);
    return json({ erreur: PAS_PARTI }, 500);
  }
});
