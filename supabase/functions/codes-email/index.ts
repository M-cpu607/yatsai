// Les codes envoyés par e-mail à une personne connectée :
//   { usage: "club", email }     prouver son adresse de club (badge vérifié)
//   { usage: "adresse", email }  prouver sa nouvelle adresse de compte
//   { code }                     changer l'adresse du compte, code à l'appui
// Le code de club se vérifie en base (valider_email_club). L'adresse du
// compte, elle, ne se change qu'avec la clé de service : c'est donc ici.
// Les limites d'envoi sont dans noter_envoi_code.
//
// Un secret, partagé avec accord-parental : BREVO_CLE_API.
import { createClient } from "npm:@supabase/supabase-js@2";
import { messageCode } from "./message.ts";
import { domaineRecent } from "./registre.ts";

const EXPEDITEUR = { name: "Yatsai", email: "contact@yatsai.app" };
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const PAS_PARTI = "L'e-mail n'est pas parti. Réessaie dans un instant.";
const PAS_CHANGEE = "L'adresse n'a pas été changée. Réessaie.";

// « refuse » : rien n'est parti. « incertain » : pas de réponse à temps, l'e-mail
// a pu partir ; on garde le code et l'envoi reste compté.
async function envoyer(email: string, m: ReturnType<typeof messageCode>) {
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
    // Pas le corps de la réponse : il peut citer l'adresse.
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
  let echec = PAS_PARTI;
  try {
    const base = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false },
    });
    const { data: { user } } = await base.auth.getUser((req.headers.get("Authorization") ?? "").replace(/^Bearer /i, ""));
    if (!user) return json({ erreur: "Connexion requise." }, 401);
    const { usage, email, code, langue } = await req.json().catch(() => ({}));

    if (typeof code === "string") {
      echec = PAS_CHANGEE;
      const { data, error } = await base.rpc("valider_code_email", { p_compte: user.id, p_usage: "adresse", p_code: code });
      if (error) throw new Error(error.message);
      if (data.erreur) return json({ erreur: data.erreur });
      const { error: refus } = await base.auth.admin.updateUserById(user.id, { email: data.email, email_confirm: true });
      if (refus) {
        console.error("updateUserById :", refus.code ?? refus.status);
        return json({ erreur: refus.code === "email_exists" ? "Cette adresse sert déjà pour un compte Yatsai." : PAS_CHANGEE });
      }
      // L'adresse est changée ; l'ancienne est prévenue, pour qu'un vol de
      // compte ne passe pas inaperçu.
      if (user.email) await envoyer(user.email, messageCode(langue, "change"));
      return json({ email: data.email });
    }

    if (typeof email !== "string" || (usage !== "club" && usage !== "adresse")) return json({ erreur: PAS_PARTI }, 400);
    const { data, error } = await base.rpc("preparer_code_email", { p_compte: user.id, p_usage: usage, p_email: email });
    // P0001 : un refus expliqué, écrit pour la personne.
    if (error?.code === "P0001") return json({ erreur: error.message });
    if (error) throw new Error(error.message);
    const adresse = email.trim().toLowerCase();
    // Avant d'envoyer : le code ne doit pas pouvoir servir avant la réponse.
    if (usage === "club") {
      const { error: e } = await base.rpc("noter_domaine_recent", { p_compte: user.id, p_recent: await domaineRecent(adresse) });
      if (e) throw new Error(e.message);
    }
    const resultat = await envoyer(adresse, messageCode(langue, usage, data.code));
    if (resultat === "refuse") {
      const { error: e } = await base.rpc("annuler_code_email", { p_compte: user.id, p_usage: usage });
      if (e) console.error("annuler_code_email :", e.message);
    }
    return json(resultat === "parti" ? { envoye: true } : { erreur: PAS_PARTI });
  } catch (e) {
    console.error("codes-email :", (e as Error).message);
    return json({ erreur: echec }, 500);
  }
});
