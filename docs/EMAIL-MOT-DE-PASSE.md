# Le code à 6 chiffres du « mot de passe oublié »

L'application demande un code reçu par e-mail. Par défaut, Supabase envoie
un lien et pas de code : il faut changer le modèle d'e-mail une fois, à la
main, dans la console.

## 1. Le modèle

Supabase → Authentication → Emails (modèles) → **Reset password**.

Objet :

```
{{ .Token }} est ton code Yatsai
```

Contenu (remplacer tout) :

```html
<h2>Ton code Yatsai</h2>
<p>Tape ce code dans l'application pour choisir un nouveau mot de passe :</p>
<p style="font-size:32px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p>
<p>Tu n'as rien demandé ? Ignore cet e-mail, ton mot de passe ne change pas.</p>
<p>Ne donne ce code à personne. Yatsai ne te le demandera jamais.</p>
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
