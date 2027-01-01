-- Accord parental par code à 6 chiffres.
--
-- Avant : l'enfant transmettait un lien vers une page web. Il pouvait donc
-- l'ouvrir lui-même, et il fallait un site. Maintenant : la fonction Edge
-- accord-parental envoie un code à l'adresse du parent, qui le donne à son
-- enfant s'il est d'accord. Le code n'est jamais renvoyé au téléphone.

drop function public.infos_accord_parental(uuid);
drop function public.confirmer_accord_parental(uuid, text);
drop function public.demander_accord_parental(text, text);
drop function public.mon_accord_parental();

alter table public.parental_consents
  drop column token,
  add column code_hache text,
  add column code_expire_le timestamptz,
  add column code_essais smallint not null default 0,
  -- Vide tant qu'aucun e-mail n'est parti.
  add column code_envoye_le timestamptz;

revoke all on public.parental_consents from anon, authenticated;

-- Compteur d'envois. Pas d'adresse en clair, pas de lien vers le compte :
-- supprimer puis recréer un compte ne remet pas les limites à zéro.
create table public.envois_code_parental (
  id bigint generated always as identity primary key,
  enfant uuid not null,
  adresse_hachee text not null,
  envoye_le timestamptz not null default now()
);
create index envois_code_parental_date on public.envois_code_parental (envoye_le);
alter table public.envois_code_parental enable row level security;
revoke all on public.envois_code_parental from anon, authenticated;

-- « Prenom.Nom+test@gmail.com » et « prenomnom@gmail.com » : même boîte.
create function public.adresse_normale(p_email text)
returns text language sql immutable set search_path = '' as $$
  select case when d in ('gmail.com', 'googlemail.com') then replace(n, '.', '') || '@gmail.com' else n || '@' || d end
    from (select split_part(split_part(lower(btrim(p_email)), '@', 1), '+', 1) as n,
                 split_part(lower(btrim(p_email)), '@', 2) as d) x
$$;
revoke execute on function public.adresse_normale(text) from public, anon, authenticated;
create index parental_consents_adresse on public.parental_consents (public.adresse_normale(parent_email));

create function public.hacher_code_parental(p_enfant uuid, p_code text)
returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_code || ':' || p_enfant::text, 'utf8')), 'hex')
$$;
revoke execute on function public.hacher_code_parental(uuid, text) from public, anon, authenticated;

-- Appelée par la fonction Edge accord-parental, seule à voir le code.
create function public.preparer_code_parental(p_enfant uuid, p_nom text, p_email text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_nom text := btrim(regexp_replace(coalesce(p_nom, ''), '\s+', ' ', 'g'));
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_normale text := public.adresse_normale(v_email);
  v_hachee text := encode(sha256(convert_to(v_normale, 'utf8')), 'hex');
  v_alea bytea := uuid_send(gen_random_uuid());
  v_code text;
  v_profil record;
begin
  if not public.sans_accord_parental(p_enfant) then
    raise exception using errcode = 'P0001', message = 'Ce compte n''a pas besoin d''accord parental.';
  end if;
  if length(v_nom) not between 2 and 120 then
    raise exception using errcode = 'P0001', message = 'Indique le nom de ton parent.';
  end if;
  if length(v_email) > 254 or v_email !~ '^[^@\s<>",;]+@[^@\s<>",;]+\.[^@\s<>",;]+$' then
    raise exception using errcode = 'P0001', message = 'Cette adresse e-mail n''est pas valide.';
  end if;

  -- Son adresse à lui, celle d'un autre mineur inscrit, ou une adresse qui a
  -- déjà servi pour cinq enfants : un seul message, pour ne rien révéler.
  if exists (select 1 from auth.users u where u.id = p_enfant and public.adresse_normale(u.email) = v_normale)
     or exists (select 1 from auth.users u join public.profiles p on p.id = u.id
                 where u.email in (v_email, v_normale) and p.birthdate > current_date - interval '18 years')
     or (select count(*) from public.parental_consents c
          where public.adresse_normale(c.parent_email) = v_normale and c.granted_at is not null) >= 5 then
    raise exception using errcode = 'P0001', message = 'Cette adresse ne peut pas être celle de ton parent. Indique la sienne.';
  end if;

  -- Un envoi à la fois, pour que les limites tiennent même en rafale.
  perform pg_advisory_xact_lock(hashtext('code_parental'));
  delete from public.envois_code_parental where envoye_le < now() - interval '2 days';
  if exists (select 1 from public.envois_code_parental
              where enfant = p_enfant and envoye_le > now() - interval '60 seconds') then
    raise exception using errcode = 'P0001', message = 'Un code vient de partir. Attends une minute avant d''en demander un autre.';
  end if;
  if (select count(*) from public.envois_code_parental
       where enfant = p_enfant and envoye_le > now() - interval '1 day') >= 5
     or (select count(*) from public.envois_code_parental
          where adresse_hachee = v_hachee and envoye_le > now() - interval '1 day') >= 3 then
    raise exception using errcode = 'P0001', message = 'Trop de codes demandés aujourd''hui. Réessaie demain.';
  end if;
  -- Brevo gratuit : 300 e-mails par jour, partagés avec les mots de passe.
  if (select count(*) from public.envois_code_parental where envoye_le > now() - interval '1 day') >= 150 then
    raise exception using errcode = 'P0001', message = 'Trop de demandes en ce moment. Réessaie demain.';
  end if;

  -- gen_random_uuid vient du générateur sûr ; octets 0-5, sans bits fixes.
  v_code := lpad((((get_byte(v_alea, 0)::bigint << 40) + (get_byte(v_alea, 1)::bigint << 32)
    + (get_byte(v_alea, 2)::bigint << 24) + (get_byte(v_alea, 3)::bigint << 16)
    + (get_byte(v_alea, 4)::bigint << 8) + get_byte(v_alea, 5)::bigint) % 1000000)::text, 6, '0');

  insert into public.parental_consents as c
      (child_id, parent_name, parent_email, code_hache, code_expire_le, code_essais, code_envoye_le)
    values (p_enfant, v_nom, v_email, public.hacher_code_parental(p_enfant, v_code), now() + interval '7 days', 0, now())
  on conflict (child_id) do update
    set parent_name = excluded.parent_name, parent_email = excluded.parent_email, requested_at = now(),
        code_hache = excluded.code_hache, code_expire_le = excluded.code_expire_le,
        code_essais = 0, code_envoye_le = now();
  insert into public.envois_code_parental (enfant, adresse_hachee) values (p_enfant, v_hachee);

  select split_part(btrim(p.full_name), ' ', 1) as prenom,
         extract(year from age(current_date, p.birthdate))::int as age
    into v_profil from public.profiles p where p.id = p_enfant;
  return jsonb_build_object(
    'code', v_code,
    -- Des lettres seulement : ce prénom part dans l'e-mail d'un inconnu.
    'prenom', left(regexp_replace(coalesce(v_profil.prenom, ''), '[^[:alpha:]''’-]', '', 'g'), 30),
    'age', v_profil.age);
end $$;
revoke execute on function public.preparer_code_parental(uuid, text, text) from public, anon, authenticated;
grant execute on function public.preparer_code_parental(uuid, text, text) to service_role;

-- L'e-mail a été refusé : il ne compte pas, et l'enfant peut réessayer.
create function public.annuler_code_parental(p_enfant uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.envois_code_parental
   where id = (select max(id) from public.envois_code_parental where enfant = p_enfant);
  update public.parental_consents
     set code_hache = null, code_expire_le = null, code_envoye_le = null
   where child_id = p_enfant and granted_at is null;
end $$;
revoke execute on function public.annuler_code_parental(uuid) from public, anon, authenticated;
grant execute on function public.annuler_code_parental(uuid) to service_role;

-- À qui le code a été envoyé, et depuis combien de temps.
create function public.mon_accord_parental()
returns table (parent_name text, parent_email text, secondes integer)
language sql stable security definer set search_path = '' as $$
  select c.parent_name, c.parent_email, extract(epoch from now() - c.code_envoye_le)::int
    from public.parental_consents c
   where c.child_id = auth.uid()
$$;
revoke execute on function public.mon_accord_parental() from public, anon;
grant execute on function public.mon_accord_parental() to authenticated;

-- Renvoie { erreur } au lieu de lever une exception : une exception
-- annulerait aussi le comptage des essais.
create function public.valider_code_parental(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v public.parental_consents;
begin
  if auth.uid() is null then
    raise exception using errcode = 'P0001', message = 'Connexion requise.';
  end if;
  if not public.sans_accord_parental(auth.uid()) then return jsonb_build_object('ok', true); end if;
  select * into v from public.parental_consents where child_id = auth.uid() for update;
  if v.code_hache is null or v.code_expire_le < now() then
    return jsonb_build_object('erreur', 'Ce code n''est plus valable. Demandes-en un nouveau.');
  end if;
  if v.code_essais >= 5 then
    return jsonb_build_object('erreur', 'Trop d''essais. Demande un nouveau code.');
  end if;
  if v.code_hache <> public.hacher_code_parental(auth.uid(), coalesce(p_code, '')) then
    update public.parental_consents set code_essais = code_essais + 1 where child_id = auth.uid();
    return jsonb_build_object('erreur', case when v.code_essais = 4
      then 'Trop d''essais. Demande un nouveau code.'
      else 'Ce n''est pas le bon code. Vérifie avec ton parent.' end);
  end if;
  update public.parental_consents
     set granted_at = now(), granted_by_name = parent_name,
         code_hache = null, code_expire_le = null, code_essais = 0
   where child_id = auth.uid();
  update public.profiles set parental_consent_at = now() where id = auth.uid();
  return jsonb_build_object('ok', true);
end $$;
revoke execute on function public.valider_code_parental(text) from public, anon;
grant execute on function public.valider_code_parental(text) to authenticated;
