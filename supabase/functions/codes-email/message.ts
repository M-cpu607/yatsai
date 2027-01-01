// Les trois e-mails de cette fonction, dans la langue de l'application.
// « club » et « adresse » portent un code ; « change » prévient l'ancienne
// adresse. Rien de ce que la personne a tapé n'y figure : ces e-mails peuvent
// arriver chez quelqu'un d'autre.
export type Genre = "club" | "adresse" | "change";
type Mail = { sujet: string; texte: string; fin: string };
type Textes = Record<Genre, Mail> & { valable: string };

const TEXTES: Record<string, Textes> = {
  fr: {
    valable: "Code valable 1 heure",
    club: {
      sujet: "Confirme ton adresse de club sur Yatsai",
      texte: "Tape ce code dans l'application Yatsai pour confirmer que cette adresse de club est la tienne.",
      fin: "Tu n'as rien demandé ? Ignore cet e-mail, et ne donne ce code à personne.",
    },
    adresse: {
      sujet: "Ta nouvelle adresse e-mail sur Yatsai",
      texte: "Tape ce code dans l'application Yatsai pour utiliser cette adresse avec ton compte.",
      fin: "Tu n'as rien demandé ? Ignore cet e-mail, et ne donne ce code à personne.",
    },
    change: {
      sujet: "L'adresse e-mail de ton compte Yatsai a changé",
      texte: "Ton compte Yatsai n'utilise plus cette adresse. Pour te connecter, sers-toi de la nouvelle.",
      fin: "Ce n'est pas toi ? Réponds vite à cet e-mail, on t'aidera à récupérer ton compte.",
    },
  },
  en: {
    valable: "Code valid for 1 hour",
    club: {
      sujet: "Confirm your club email on Yatsai",
      texte: "Enter this code in the Yatsai app to confirm that this club address is yours.",
      fin: "Didn't ask for this? Ignore this email, and don't give the code to anyone.",
    },
    adresse: {
      sujet: "Your new email address on Yatsai",
      texte: "Enter this code in the Yatsai app to use this address with your account.",
      fin: "Didn't ask for this? Ignore this email, and don't give the code to anyone.",
    },
    change: {
      sujet: "The email address of your Yatsai account has changed",
      texte: "Your Yatsai account no longer uses this address. Use the new one to log in.",
      fin: "Wasn't it you? Reply to this email quickly and we'll help you get your account back.",
    },
  },
  es: {
    valable: "Código válido durante 1 hora",
    club: {
      sujet: "Confirma tu correo del club en Yatsai",
      texte: "Escribe este código en la aplicación Yatsai para confirmar que esta dirección del club es tuya.",
      fin: "¿No has pedido nada? Ignora este correo y no des el código a nadie.",
    },
    adresse: {
      sujet: "Tu nueva dirección de correo en Yatsai",
      texte: "Escribe este código en la aplicación Yatsai para usar esta dirección con tu cuenta.",
      fin: "¿No has pedido nada? Ignora este correo y no des el código a nadie.",
    },
    change: {
      sujet: "La dirección de correo de tu cuenta de Yatsai ha cambiado",
      texte: "Tu cuenta de Yatsai ya no usa esta dirección. Para iniciar sesión, usa la nueva.",
      fin: "¿No has sido tú? Responde cuanto antes a este correo y te ayudaremos a recuperar tu cuenta.",
    },
  },
  pt: {
    valable: "Código válido durante 1 hora",
    club: {
      sujet: "Confirma o teu e-mail do clube no Yatsai",
      texte: "Escreve este código na aplicação Yatsai para confirmar que este endereço do clube é teu.",
      fin: "Não pediste nada? Ignora este e-mail e não dês o código a ninguém.",
    },
    adresse: {
      sujet: "O teu novo endereço de e-mail no Yatsai",
      texte: "Escreve este código na aplicação Yatsai para usar este endereço com a tua conta.",
      fin: "Não pediste nada? Ignora este e-mail e não dês o código a ninguém.",
    },
    change: {
      sujet: "O endereço de e-mail da tua conta Yatsai mudou",
      texte: "A tua conta Yatsai já não usa este endereço. Para entrares, usa o novo.",
      fin: "Não foste tu? Responde depressa a este e-mail e ajudamos-te a recuperar a conta.",
    },
  },
  de: {
    valable: "Code 1 Stunde gültig",
    club: {
      sujet: "Bestätige deine Vereinsadresse auf Yatsai",
      texte: "Gib diesen Code in der Yatsai-App ein, um zu bestätigen, dass diese Vereinsadresse dir gehört.",
      fin: "Du hast nichts angefordert? Ignoriere diese E-Mail und gib den Code niemandem.",
    },
    adresse: {
      sujet: "Deine neue E-Mail-Adresse auf Yatsai",
      texte: "Gib diesen Code in der Yatsai-App ein, um diese Adresse mit deinem Konto zu nutzen.",
      fin: "Du hast nichts angefordert? Ignoriere diese E-Mail und gib den Code niemandem.",
    },
    change: {
      sujet: "Die E-Mail-Adresse deines Yatsai-Kontos wurde geändert",
      texte: "Dein Yatsai-Konto nutzt diese Adresse nicht mehr. Melde dich mit der neuen an.",
      fin: "Das warst nicht du? Antworte schnell auf diese E-Mail, wir helfen dir, dein Konto zurückzubekommen.",
    },
  },
  it: {
    valable: "Codice valido 1 ora",
    club: {
      sujet: "Conferma la tua e-mail della società su Yatsai",
      texte: "Inserisci questo codice nell'app Yatsai per confermare che questo indirizzo della società è tuo.",
      fin: "Non hai chiesto nulla? Ignora questa e-mail e non dare il codice a nessuno.",
    },
    adresse: {
      sujet: "Il tuo nuovo indirizzo e-mail su Yatsai",
      texte: "Inserisci questo codice nell'app Yatsai per usare questo indirizzo con il tuo account.",
      fin: "Non hai chiesto nulla? Ignora questa e-mail e non dare il codice a nessuno.",
    },
    change: {
      sujet: "L'indirizzo e-mail del tuo account Yatsai è cambiato",
      texte: "Il tuo account Yatsai non usa più questo indirizzo. Per accedere, usa quello nuovo.",
      fin: "Non sei stato tu? Rispondi subito a questa e-mail: ti aiuteremo a recuperare l'account.",
    },
  },
  ar: {
    valable: "الرمز صالح لمدة ساعة واحدة",
    club: {
      sujet: "أكّد بريد ناديك على Yatsai",
      texte: "اكتب هذا الرمز في تطبيق Yatsai لتأكيد أن عنوان النادي هذا لك.",
      fin: "لم تطلب شيئًا؟ تجاهل هذه الرسالة، ولا تعطِ الرمز لأي شخص.",
    },
    adresse: {
      sujet: "بريدك الإلكتروني الجديد على Yatsai",
      texte: "اكتب هذا الرمز في تطبيق Yatsai لاستخدام هذا العنوان مع حسابك.",
      fin: "لم تطلب شيئًا؟ تجاهل هذه الرسالة، ولا تعطِ الرمز لأي شخص.",
    },
    change: {
      sujet: "تغيّر البريد الإلكتروني لحسابك على Yatsai",
      texte: "لم يعد حسابك على Yatsai يستخدم هذا العنوان. لتسجيل الدخول، استخدم العنوان الجديد.",
      fin: "لست أنت من فعل ذلك؟ أجب على هذه الرسالة بسرعة وسنساعدك على استعادة حسابك.",
    },
  },
};

const echapper = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function messageCode(langue: unknown, genre: Genre, code = "") {
  const l = typeof langue === "string" && Object.hasOwn(TEXTES, langue) ? langue : "fr";
  const { valable } = TEXTES[l], m = TEXTES[l][genre];
  const p = (texte: string, style = "") => `<p style="margin:0 0 24px;${style}">${echapper(texte)}</p>`;
  return {
    sujet: m.sujet,
    texte: [m.texte, ...(code ? [`${code}\n${valable}`] : []), m.fin].join("\n\n"),
    html: `<!doctype html><html lang="${l}" dir="${l === "ar" ? "rtl" : "ltr"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:#ffffff"><div style="max-width:520px;margin:0 auto;padding:32px 20px;color:#111318;font:16px/1.5 -apple-system,Segoe UI,Arial,sans-serif">
${p(m.sujet, "margin-bottom:16px;font-size:22px;line-height:1.3;font-weight:700")}
${p(m.texte)}
${code ? `<div style="margin:0 0 24px;padding:20px;border-radius:16px;background:#f1f2f4;text-align:center">
<div dir="ltr" style="font-size:34px;line-height:1.2;font-weight:700;letter-spacing:6px">${echapper(code)}</div>
<div style="margin-top:6px;font-size:14px;color:#5b616b">${echapper(valable)}</div></div>` : ""}
${p(m.fin, "font-size:14px;color:#5b616b")}
</div></body></html>`,
  };
}
