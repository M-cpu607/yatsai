// Depuis quand ce nom de domaine existe ? Un club qui disparaît laisse filer le
// sien : on le rachète pour quelques euros, et on reçoit le code du club.
// Seul le nom de domaine part au registre, jamais l'adresse. Certains pays
// (.de, .es, .it…) ne répondent pas : on ne sait pas, et on ne bloque pas.
const UN_AN = 365 * 24 * 3600 * 1000;

export async function domaineRecent(email: string, chercher: typeof fetch = fetch) {
  const morceaux = email.split("@")[1].toLowerCase().split(".");
  // pro.club.co.uk : pro.club.co.uk, puis club.co.uk, puis co.uk.
  for (let i = 0; i <= Math.min(morceaux.length - 2, 2); i++) {
    try {
      const r = await chercher(`https://rdap.org/domain/${morceaux.slice(i).join(".")}`, {
        headers: { Accept: "application/rdap+json" },
        signal: AbortSignal.timeout(4_000),
      });
      if (!r.ok) { await r.body?.cancel(); if (r.status === 404 || r.status === 400) continue; return false; }
      const { events } = await r.json();
      const date = Date.parse(events?.find((e: { eventAction?: string }) => e.eventAction === "registration")?.eventDate);
      return Date.now() - date < UN_AN;
    } catch (e) {
      console.error("registre :", (e as Error).name);
      return false;
    }
  }
  return false;
}
