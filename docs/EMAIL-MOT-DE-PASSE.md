# Le code à 6 chiffres du « mot de passe oublié »

L'application demande un code reçu par e-mail. Par défaut, Supabase envoie
un lien et pas de code : il faut changer le modèle d'e-mail une fois, à la
main, dans la console.

## 1. Le modèle

Supabase → Authentication → Emails (modèles) → **Reset password**.

L'e-mail part dans la langue de l'application : elle est rangée dans le
compte (`langue`). Un compte qui n'en a pas reçoit le français.

Objet (une seule ligne) :

```
{{ $l := printf "%v" .Data.langue }}{{ if eq $l "en" }}{{ .Token }} is your Yatsai code{{ else if eq $l "es" }}{{ .Token }} es tu código de Yatsai{{ else if eq $l "pt" }}{{ .Token }} é o teu código Yatsai{{ else if eq $l "de" }}{{ .Token }} ist dein Yatsai-Code{{ else if eq $l "it" }}{{ .Token }} è il tuo codice Yatsai{{ else if eq $l "ar" }}{{ .Token }} هو رمز Yatsai الخاص بك{{ else }}{{ .Token }} est ton code Yatsai{{ end }}
```

Contenu (remplacer tout) :

```html
{{ $l := printf "%v" .Data.langue }}{{ if eq $l "en" }}
<div>
<h2>Your Yatsai code</h2>
<p>Type this code in the app to choose a new password:</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:6px" dir="ltr">{{ .Token }}</p>
<p>Didn't ask for this? Ignore this email, your password won't change.</p>
<p>Don't give this code to anyone. Yatsai will never ask you for it.</p>
</div>
{{ else if eq $l "es" }}
<div>
<h2>Tu código de Yatsai</h2>
<p>Escribe este código en la aplicación para elegir una nueva contraseña:</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:6px" dir="ltr">{{ .Token }}</p>
<p>¿No has pedido nada? Ignora este correo, tu contraseña no cambia.</p>
<p>No des este código a nadie. Yatsai nunca te lo pedirá.</p>
</div>
{{ else if eq $l "pt" }}
<div>
<h2>O teu código Yatsai</h2>
<p>Escreve este código na aplicação para escolher uma nova palavra-passe:</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:6px" dir="ltr">{{ .Token }}</p>
<p>Não pediste nada? Ignora este e-mail, a tua palavra-passe não muda.</p>
<p>Não dês este código a ninguém. O Yatsai nunca to vai pedir.</p>
</div>
{{ else if eq $l "de" }}
<div>
<h2>Dein Yatsai-Code</h2>
<p>Gib diesen Code in der App ein, um ein neues Passwort zu wählen:</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:6px" dir="ltr">{{ .Token }}</p>
<p>Nichts angefordert? Ignoriere diese E-Mail, dein Passwort bleibt gleich.</p>
<p>Gib diesen Code niemandem. Yatsai wird dich nie danach fragen.</p>
</div>
{{ else if eq $l "it" }}
<div>
<h2>Il tuo codice Yatsai</h2>
<p>Scrivi questo codice nell'app per scegliere una nuova password:</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:6px" dir="ltr">{{ .Token }}</p>
<p>Non hai chiesto nulla? Ignora questa e-mail, la tua password non cambia.</p>
<p>Non dare questo codice a nessuno. Yatsai non te lo chiederà mai.</p>
</div>
{{ else if eq $l "ar" }}
<div dir="rtl">
<h2>رمز Yatsai الخاص بك</h2>
<p>اكتب هذا الرمز في التطبيق لاختيار كلمة مرور جديدة:</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:6px" dir="ltr">{{ .Token }}</p>
<p>لم تطلب شيئًا؟ تجاهل هذه الرسالة، لن تتغير كلمة مرورك.</p>
<p>لا تعطِ هذا الرمز لأحد. لن يطلبه Yatsai منك أبدًا.</p>
</div>
{{ else }}
<div>
<h2>Ton code Yatsai</h2>
<p>Tape ce code dans l'application pour choisir un nouveau mot de passe :</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:6px" dir="ltr">{{ .Token }}</p>
<p>Tu n'as rien demandé ? Ignore cet e-mail, ton mot de passe ne change pas.</p>
<p>Ne donne ce code à personne. Yatsai ne te le demandera jamais.</p>
</div>
{{ end }}
```

Ne pas y laisser `{{ .ConfirmationURL }}` : le lien ne ramène pas dans
l'application, et l'ouvrir rend le code inutilisable.

## 2. La longueur du code

Authentication → Sign In / Providers → Email : longueur du code (OTP) à
**6**. L'écran accepte jusqu'à 8 chiffres, mais ses textes en annoncent 6.

## 3. L'envoi

Le service d'envoi inclus dans Supabase n'écrit qu'aux membres de l'équipe
du projet, et très peu par heure. Pour les autres inscrits, il faut un
service d'envoi (SMTP), par exemple Brevo : Authentication → Emails → SMTP.
