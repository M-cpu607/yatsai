// L'e-mail envoyé au parent, dans la langue de l'application de l'enfant.
// Le code vient après l'explication, et n'est jamais dans le sujet : il ne
// doit pas se lire sur un écran verrouillé, avant d'avoir compris à quoi il sert.
export type Demande = { code: string; prenom: string; age: number | null };

type Textes = {
  enfant: string; ans: (n: number) => string;
  sujet: (e: string) => string; titre: (e: string) => string; intro: string;
  implique: string; points: string[];
  accord: (e: string) => string; code: string; lire: string; refus: string;
};

const TEXTES: Record<string, Textes> = {
  fr: {
    enfant: "votre enfant", ans: (n) => `${n} ans`,
    sujet: (e) => `${e} a besoin de votre accord pour utiliser Yatsai`,
    titre: (e) => `${e} souhaite utiliser Yatsai`,
    intro: "Yatsai permet aux jeunes sportifs de publier de courtes vidéos de leurs actions (30 secondes au plus), pour se faire repérer par des clubs et des recruteurs. Avant 15 ans, l'inscription demande l'accord d'un parent.",
    implique: "Ce que cela implique",
    points: [
      "Ses vidéos et son profil (prénom, nom, sport, club, âge) sont visibles des autres membres.",
      "Des recruteurs peuvent lui écrire dans l'application. Aucun ne doit demander d'argent ni proposer de poursuivre la conversation ailleurs.",
      "Tout rendez-vous (essai, visite) se fait avec votre accord.",
      "Chacun peut signaler un contenu ou bloquer un compte ; nous traitons les signalements sous 24 heures.",
    ],
    accord: (e) => `Vous êtes d'accord ? Donnez ce code à ${e}. En le donnant, vous confirmez exercer l'autorité parentale et vous autorisez son inscription.`,
    code: "Code valable 7 jours",
    lire: "Les conditions d'utilisation et la politique de confidentialité se lisent dans l'application, sur l'écran où le code est demandé.",
    refus: "Vous n'êtes pas d'accord, ou vous ne connaissez pas cet enfant ? Ne donnez pas le code : le compte reste inactif. Pour le faire supprimer, ou pour retirer votre accord plus tard, répondez à cet e-mail.",
  },
  en: {
    enfant: "your child", ans: (n) => `age ${n}`,
    sujet: (e) => `${e} needs your consent to use Yatsai`,
    titre: (e) => `${e} would like to use Yatsai`,
    intro: "Yatsai lets young athletes post short videos of their actions (30 seconds at most) to be spotted by clubs and recruiters. Under 15, signing up requires a parent's consent.",
    implique: "What this means",
    points: [
      "Their videos and profile (first name, last name, sport, club, age) are visible to other members.",
      "Recruiters can write to them in the app. None should ask for money or suggest moving the conversation elsewhere.",
      "Any meeting (trial, visit) takes place with your agreement.",
      "Anyone can report content or block an account; we handle reports within 24 hours.",
    ],
    accord: (e) => `Do you agree? Give this code to ${e}. By giving it, you confirm that you have parental responsibility and you allow them to sign up.`,
    code: "Code valid for 7 days",
    lire: "The terms of use and privacy policy can be read in the app, on the screen that asks for the code.",
    refus: "You don't agree, or you don't know this child? Don't give out the code: the account stays inactive. To have it deleted, or to withdraw your consent later, reply to this email.",
  },
  es: {
    enfant: "su hijo o hija", ans: (n) => `${n} años`,
    sujet: (e) => `${e} necesita su permiso para usar Yatsai`,
    titre: (e) => `${e} quiere usar Yatsai`,
    intro: "Yatsai permite a los jóvenes deportistas publicar vídeos cortos de sus jugadas (30 segundos como máximo) para que los descubran clubes y reclutadores. Antes de los 15 años, el registro requiere el permiso de su padre, madre o tutor.",
    implique: "Lo que esto implica",
    points: [
      "Sus vídeos y su perfil (nombre, apellidos, deporte, club, edad) son visibles para los demás miembros.",
      "Los reclutadores pueden escribirle en la aplicación. Ninguno debe pedir dinero ni proponer seguir la conversación en otro lugar.",
      "Cualquier cita (prueba, visita) se hace con el acuerdo de usted.",
      "Cualquiera puede denunciar un contenido o bloquear una cuenta; tratamos las denuncias en menos de 24 horas.",
    ],
    accord: (e) => `¿Está de acuerdo? Dé este código a ${e}. Al darlo, confirma que ejerce la patria potestad o la tutela y autoriza su registro.`,
    code: "Código válido durante 7 días",
    lire: "Las condiciones de uso y la política de privacidad se pueden leer en la aplicación, en la pantalla donde se pide el código.",
    refus: "¿No está de acuerdo o no conoce a este menor? No dé el código: la cuenta seguirá inactiva. Para eliminarla, o para retirar su permiso más adelante, responda a este correo.",
  },
  pt: {
    enfant: "o seu filho ou a sua filha", ans: (n) => `${n} anos`,
    sujet: (e) => `${e} precisa da sua autorização para usar o Yatsai`,
    titre: (e) => `${e} quer usar o Yatsai`,
    intro: "O Yatsai permite aos jovens atletas publicar vídeos curtos das suas jogadas (30 segundos no máximo) para serem descobertos por clubes e recrutadores. Antes dos 15 anos, a inscrição exige a autorização do pai, mãe ou tutor.",
    implique: "O que isto implica",
    points: [
      "Os vídeos e o perfil (nome, apelido, desporto, clube, idade) são visíveis para os outros membros.",
      "Os recrutadores podem escrever-lhe na aplicação. Nenhum deve pedir dinheiro nem propor continuar a conversa noutro lugar.",
      "Qualquer encontro (prova, visita) faz-se com o seu acordo.",
      "Qualquer pessoa pode denunciar um conteúdo ou bloquear uma conta; tratamos as denúncias em menos de 24 horas.",
    ],
    accord: (e) => `Está de acordo? Transmita este código: só assim a conta de ${e} fica ativa. Ao fazê-lo, confirma que exerce as responsabilidades parentais e autoriza a inscrição.`,
    code: "Código válido durante 7 dias",
    lire: "As condições de utilização e a política de privacidade podem ser lidas na aplicação, no ecrã onde o código é pedido.",
    refus: "Não está de acordo, ou não conhece esta criança? Não dê o código: a conta fica inativa. Para a eliminar, ou para retirar a autorização mais tarde, responda a este e-mail.",
  },
  de: {
    enfant: "Ihr Kind", ans: (n) => `${n} Jahre`,
    sujet: (e) => `${e} braucht Ihre Zustimmung für Yatsai`,
    titre: (e) => `${e} möchte Yatsai nutzen`,
    intro: "Mit Yatsai können junge Sportler kurze Videos ihrer Aktionen posten (höchstens 30 Sekunden), um von Vereinen und Scouts entdeckt zu werden. Unter 15 Jahren ist dafür die Zustimmung eines Elternteils nötig.",
    implique: "Was das bedeutet",
    points: [
      "Videos und Profil (Vorname, Name, Sportart, Verein, Alter) sind für andere Mitglieder sichtbar.",
      "Scouts können Ihrem Kind in der App schreiben. Keiner darf Geld verlangen oder vorschlagen, woanders weiterzuschreiben.",
      "Jedes Treffen (Probetraining, Besuch) findet mit Ihrem Einverständnis statt.",
      "Jeder kann Inhalte melden oder ein Konto blockieren; wir bearbeiten Meldungen innerhalb von 24 Stunden.",
    ],
    accord: (e) => `Sind Sie einverstanden? Dann geben Sie diesen Code an ${e} weiter. Damit bestätigen Sie, dass Sie sorgeberechtigt sind, und erlauben die Anmeldung.`,
    code: "Code 7 Tage gültig",
    lire: "Die Nutzungsbedingungen und die Datenschutzerklärung können Sie in der App lesen, auf der Seite, die nach dem Code fragt.",
    refus: "Sie sind nicht einverstanden oder kennen dieses Kind nicht? Geben Sie den Code nicht weiter: Das Konto bleibt inaktiv. Um es löschen zu lassen oder Ihre Zustimmung später zu widerrufen, antworten Sie auf diese E-Mail.",
  },
  it: {
    enfant: "Suo figlio o Sua figlia", ans: (n) => `${n} anni`,
    sujet: (e) => `${e} ha bisogno del Suo consenso per usare Yatsai`,
    titre: (e) => `${e} vuole usare Yatsai`,
    intro: "Yatsai permette ai giovani atleti di pubblicare brevi video delle loro azioni (30 secondi al massimo) per farsi notare da società e talent scout. Sotto i 15 anni, la registrazione richiede il consenso di un genitore.",
    implique: "Cosa comporta",
    points: [
      "I video e il profilo (nome, cognome, sport, società, età) sono visibili agli altri membri.",
      "I talent scout possono scrivergli nell'app. Nessuno deve chiedere denaro né proporre di continuare la conversazione altrove.",
      "Ogni incontro (provino, visita) avviene con il Suo accordo.",
      "Chiunque può segnalare un contenuto o bloccare un account; trattiamo le segnalazioni entro 24 ore.",
    ],
    accord: (e) => `È d'accordo? Dia questo codice a ${e}. Dandolo, conferma di esercitare la responsabilità genitoriale e autorizza la registrazione.`,
    code: "Codice valido 7 giorni",
    lire: "Le condizioni d'uso e l'informativa sulla privacy si leggono nell'app, nella schermata che chiede il codice.",
    refus: "Non è d'accordo, o non conosce questo minore? Non dia il codice: l'account resta inattivo. Per farlo eliminare, o per ritirare il consenso in seguito, risponda a questa e-mail.",
  },
  ar: {
    enfant: "طفلكم", ans: (n) => `${n} ${n <= 10 ? "سنوات" : "سنة"}`,
    sujet: (e) => `موافقتكم مطلوبة ليستخدم ${e} تطبيق Yatsai`,
    titre: (e) => `يريد ${e} استخدام Yatsai`,
    intro: "يتيح Yatsai للرياضيين الشباب نشر فيديوهات قصيرة للقطاتهم (30 ثانية كحد أقصى) ليلاحظهم الأندية والكشّافون. قبل سن 15 سنة، يتطلب التسجيل موافقة أحد الوالدين.",
    implique: "ما يعنيه ذلك",
    points: [
      "الفيديوهات والملف (الاسم واللقب والرياضة والنادي والعمر) تظهر لبقية الأعضاء.",
      "يمكن للكشّافين المراسلة داخل التطبيق. لا يجوز لأي منهم طلب المال أو اقتراح متابعة المحادثة في مكان آخر.",
      "كل لقاء (تجربة أو زيارة) يتم بموافقتكم.",
      "يمكن لأي شخص الإبلاغ عن محتوى أو حظر حساب؛ نعالج البلاغات خلال 24 ساعة.",
    ],
    accord: (e) => `هل توافقون؟ أعطوا هذا الرمز إلى ${e}. بإعطائه، تؤكدون أنكم تمارسون السلطة الأبوية وتسمحون بالتسجيل.`,
    code: "الرمز صالح لمدة 7 أيام",
    lire: "يمكن قراءة شروط الاستخدام وسياسة الخصوصية داخل التطبيق، في الشاشة التي تطلب الرمز.",
    refus: "لا توافقون، أو لا تعرفون هذا الطفل؟ لا تعطوا الرمز: يبقى الحساب غير مفعّل. لحذفه، أو لسحب موافقتكم لاحقًا، أجيبوا على هذه الرسالة.",
  },
};

const echapper = (t: string) =>
  t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function messageParent(langue: unknown, d: Demande) {
  const l = typeof langue === "string" && Object.hasOwn(TEXTES, langue) ? langue : "fr";
  const t = TEXTES[l];
  const enfant = d.prenom || t.enfant;
  const debut = d.prenom || majuscule(t.enfant);
  const titre = t.titre(d.age === null ? debut : `${debut} (${t.ans(d.age)})`);
  const p = (texte: string, style = "") => `<p style="margin:0 0 16px;${style}">${echapper(texte)}</p>`;
  return {
    sujet: t.sujet(debut),
    texte: [titre, t.intro, [`${t.implique} :`, ...t.points.map((x) => `- ${x}`)].join("\n"),
      t.accord(enfant), `${d.code}\n${t.code}`, t.lire, t.refus].join("\n\n"),
    html: `<!doctype html><html lang="${l}" dir="${l === "ar" ? "rtl" : "ltr"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:#ffffff"><div style="max-width:520px;margin:0 auto;padding:32px 20px;color:#111318;font:16px/1.5 -apple-system,Segoe UI,Arial,sans-serif">
${p(titre, "font-size:22px;line-height:1.3;font-weight:700")}
${p(t.intro)}
${p(t.implique, "margin-bottom:8px;font-weight:700")}
<ul style="margin:0 0 24px;padding:0 20px">${t.points.map((x) => `<li style="margin-bottom:8px">${echapper(x)}</li>`).join("")}</ul>
${p(t.accord(enfant))}
<div style="margin:0 0 24px;padding:20px;border-radius:16px;background:#f1f2f4;text-align:center">
<div dir="ltr" style="font-size:34px;line-height:1.2;font-weight:700;letter-spacing:6px">${echapper(d.code)}</div>
<div style="margin-top:6px;font-size:14px;color:#5b616b">${echapper(t.code)}</div></div>
${p(t.lire, "font-size:14px;color:#5b616b")}
${p(t.refus, "font-size:14px;color:#5b616b")}
</div></body></html>`,
  };
}
