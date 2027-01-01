// Envoie l'e-mail « quelque chose attend ta décision » aux administrateurs.
//
// Appelée par la base (fonction SQL alerter_moderation) avec un jeton qui ne
// sert qu'une fois : sans lui, rien ne part. C'est pour cela que la
// vérification du JWT est désactivée.
//
// Un secret, à saisir dans Supabase → Edge Functions → Secrets :
//   BREVO_CLE_API   clé API Brevo (commence par « xkeysib- », pas la clé SMTP)
import { createClient } from "npm:@supabase/supabase-js@2";
import { message } from "./message.ts";

const EXPEDITEUR = { name: "Yatsai", email: "contact@yatsai.app" };
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const json = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { "Content-Type": "application/json" } });

async function envoyer(destinataires: string[], m: ReturnType<typeof message>) {
  const cle = (Deno.env.get("BREVO_CLE_API") ?? "").trim();
  if (!cle) return "clé BREVO_CLE_API absente";
  if (!destinataires.length) return "aucun administrateur";
  try {
    const r = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": cle, "Content-Type": "application/json", Accept: "application/json" },
      // Un envoi par personne : aucun administrateur ne voit l'adresse d'un autre.
      body: JSON.stringify({
        sender: EXPEDITEUR, subject: m.sujet, htmlContent: m.html, textContent: m.texte,
        messageVersions: destinataires.map((email) => ({ to: [{ email }] })),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const corps = await r.text();
    return r.ok ? null : `Brevo ${r.status} : ${corps}`;
  } catch (e) {
    return `Brevo injoignable : ${(e as Error).message}`;
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "POST attendu" }, 405);
  const { jeton } = await req.json().catch(() => ({}));
  if (typeof jeton !== "string" || !UUID.test(jeton)) return json({ error: "Refusé" }, 403);

  const base = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
  const { data: attente, error } = await base.rpc("prendre_alerte", { p_jeton: jeton });
  if (error) { console.error("prendre_alerte", error.message); return json({ error: "Base" }, 500); }
  if (!attente) return json({ error: "Refusé" }, 403);

  const erreur = await envoyer(attente.destinataires, message(attente));
  const fin = await base.rpc("finir_alerte", { p_urgents: attente.urgents, p_erreur: erreur, p_essai: attente.essai });
  if (fin.error) console.error("finir_alerte", fin.error.message);
  if (erreur) { console.error(erreur); return json({ envoyee: false }, 502); }
  return json({ envoyee: true });
});
