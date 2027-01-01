// Le texte de l'alerte : des nombres, jamais un nom ni un contenu signalé.
export type Attente = {
  signalements: number; urgents: string[]; videos: number; recruteurs: number; niveaux: number;
  plantages?: number; essai?: boolean;
};

const n = (nb: number, un: string, plusieurs: string) => `${nb} ${nb > 1 ? plusieurs : un}`;

export function message(a: Attente) {
  const lignes = [
    a.signalements && n(a.signalements, "signalement", "signalements"),
    a.videos && n(a.videos, "vidéo à vérifier", "vidéos à vérifier"),
    a.recruteurs && n(a.recruteurs, "recruteur à vérifier", "recruteurs à vérifier"),
    a.niveaux && n(a.niveaux, "niveau à vérifier", "niveaux à vérifier"),
    a.plantages && n(a.plantages, "nouveau plantage", "nouveaux plantages"),
  ].filter(Boolean) as string[];
  const urgents = a.urgents.length;
  const quePlantages = !!a.plantages && lignes.length === 1;
  const sujet = a.essai ? "Essai : tes alertes Yatsai fonctionnent" : urgents
    ? `Urgent : ${n(urgents, "signalement à regarder", "signalements à regarder")}`
    : `${quePlantages ? "Yatsai a planté" : "Modération"} : ${lignes.join(", ")}`;
  const intro = a.essai ? "C'est un essai : les e-mails d'alerte arrivent bien. Tu en recevras un quand quelque chose attendra ta décision." : urgents
    ? `${n(urgents, "signalement urgent attend", "signalements urgents attendent")} ta décision.`
    : quePlantages ? "L'application a planté chez quelqu'un. Le rapport est prêt à copier."
    : "Voici ce qui attend ta décision.";
  const suite = "Ouvre Yatsai, puis Paramètres, Modération.";
  return {
    sujet,
    texte: [intro, "", ...lignes.map((l) => `- ${l}`), "", suite].join("\n"),
    html: `<!doctype html><html lang="fr"><body style="margin:0;padding:32px 20px;background:#ffffff;color:#111318;font:16px/1.5 -apple-system,Segoe UI,Arial,sans-serif">
<p style="margin:0 0 16px;font-size:20px;font-weight:700">${intro}</p>
<ul style="margin:0 0 20px;padding-left:20px">${lignes.map((l) => `<li>${l}</li>`).join("")}</ul>
<p style="margin:0">${suite}</p></body></html>`,
  };
}
