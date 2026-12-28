-- Le code du club : un recruteur vérifié donne à ses joueurs un code commun,
-- et le joueur qui le saisit est « en centre de formation » ou « pro » dans
-- CE club, sans justificatif.
--
--   * Un code par recruteur et par statut. En créer un nouveau annule
--     l'ancien, sans toucher aux joueurs déjà entrés.
--   * Il n'est valable que si le recruteur est toujours vérifié pour le club
--     inscrit dans le code.
--   * Code et statut s'arrêtent le 30 juin : chaque saison se reconfirme.
--   * Tant que le statut tient au code, le club et le niveau du joueur ne se
--     modifient plus à la main.

create table public.codes_club (
  id uuid primary key default gen_random_uuid(),
  recruteur_id uuid not null references public.profiles(id) on delete cascade,
  statut text not null check (statut in ('centre', 'pro')),
  club text not null,
  code text not null unique,
  actif boolean not null default true,
  cree_le timestamptz not null default now(),
  expire_le date not null
);
create unique index codes_club_un_actif on public.codes_club (recruteur_id, statut) where actif;

create table public.joueurs_club (
  joueur_id uuid primary key references public.profiles(id) on delete cascade,
  recruteur_id uuid references public.profiles(id) on delete set null,
  statut text not null check (statut in ('centre', 'pro')),
  club text not null,
  rejoint_le timestamptz not null default now(),
  expire_le date not null
);
create index joueurs_club_recruteur on public.joueurs_club (recruteur_id);

-- Tout passe par les fonctions ci-dessous.
alter table public.codes_club enable row level security;
alter table public.joueurs_club enable row level security;
revoke all on public.codes_club, public.joueurs_club from anon, authenticated;

-- ─── Fonctions internes ──────────────────────────────────────────────
-- Le code tel qu'il est rangé : sans tiret ni espace, en majuscules.
create function public.normaliser_code_club(p_code text)
returns text language sql immutable set search_path = ''
as $$ select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) $$;

create function public.code_club_valable(p_code text)
returns public.codes_club
language sql stable security definer set search_path = ''
as $$
  select c from public.codes_club c
    join public.profiles r on r.id = c.recruteur_id
   where c.code = public.normaliser_code_club(p_code)
     and c.actif and c.expire_le >= current_date
     and r.is_recruiter and r.verified
     and r.organization = c.club
$$;

create function public.est_joueur_club(p_joueur uuid)
returns text language sql stable security definer set search_path = ''
as $$ select statut from public.joueurs_club where joueur_id = p_joueur and p_joueur = (select auth.uid()) $$;

create function public.sortir_du_club(p_joueur uuid, p_effacer_club boolean)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v public.joueurs_club;
begin
  delete from public.joueurs_club where joueur_id = p_joueur returning * into v;
  if v.joueur_id is null then return; end if;
  update public.profiles set
    centre_formation = false,
    level = case when level = 'pro' then null else level end,
    level_proof_status = 'none',
    club = case when p_effacer_club then null else club end
  where id = p_joueur;
end;
$$;

create function public.expirer_codes_club()
returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform public.sortir_du_club(joueur_id, false) from public.joueurs_club where expire_le < current_date;
  update public.codes_club set actif = false where actif and expire_le < current_date;
end;
$$;

-- ─── Côté recruteur ──────────────────────────────────────────────────
create function public.mon_effectif()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'codes', (select coalesce(jsonb_object_agg(c.statut, jsonb_build_object('code', c.code, 'expire_le', c.expire_le)), '{}'::jsonb)
                from public.codes_club c join public.profiles r on r.id = c.recruteur_id
               where c.recruteur_id = (select auth.uid()) and c.actif and c.expire_le >= current_date
                 and r.verified and r.organization = c.club),
    'joueurs', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'full_name', p.full_name,
                  'avatar_url', p.avatar_url, 'sport', p.sport, 'club', j.club, 'statut', j.statut,
                  'rejoint_le', j.rejoint_le) order by j.rejoint_le desc), '[]'::jsonb)
                from public.joueurs_club j join public.profiles p on p.id = j.joueur_id
               where j.recruteur_id = (select auth.uid())))
$$;

create function public.creer_code_club(p_statut text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_moi public.profiles;
  -- Sans 0/O, 1/I/L : le code se recopie à la main. 31^8 possibilités :
  -- le deviner n'est pas réaliste.
  v_lettres constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  v_hasard bytea := extensions.gen_random_bytes(8);
  v_code text := '';
begin
  select * into v_moi from public.profiles where id = (select auth.uid()) for update;
  if v_moi.id is null or not v_moi.is_recruiter or not coalesce(v_moi.verified, false)
     or coalesce(btrim(v_moi.organization), '') = '' then
    raise exception 'Seul un recruteur vérifié peut créer un code' using errcode = '42501';
  end if;
  for i in 0..7 loop
    v_code := v_code || substr(v_lettres, 1 + get_byte(v_hasard, i) % 31, 1);
  end loop;
  update public.codes_club set actif = false where recruteur_id = v_moi.id and statut = p_statut and actif;
  insert into public.codes_club (recruteur_id, statut, club, code, expire_le)
  values (v_moi.id, p_statut, v_moi.organization, v_code,
    -- Dès juin, on prépare la saison suivante.
    make_date(extract(year from current_date)::int + case when extract(month from current_date) >= 6 then 1 else 0 end, 6, 30));
  return public.mon_effectif();
end;
$$;

create function public.retirer_joueur_club(p_joueur uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.joueurs_club where joueur_id = p_joueur and recruteur_id = (select auth.uid())) then
    raise exception 'Ce joueur n''est pas dans ton effectif' using errcode = '42501';
  end if;
  perform public.sortir_du_club(p_joueur, true);
end;
$$;

-- ─── Côté joueur ─────────────────────────────────────────────────────
-- Ce que vaut un code, avant même d'avoir un compte : le club et le statut,
-- rien sur le recruteur.
create function public.lire_code_club(p_code text)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('club', c.club, 'statut', c.statut, 'expire_le', c.expire_le)
    from public.code_club_valable(p_code) c where c.id is not null
$$;

create function public.mon_club()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('club', club, 'statut', statut, 'expire_le', expire_le)
    from public.joueurs_club where joueur_id = (select auth.uid())
$$;

create function public.utiliser_code_club(p_code text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_code public.codes_club;
begin
  if not exists (select 1 from public.profiles where id = (select auth.uid()) and not is_recruiter and role = 'athlete') then
    raise exception 'Ce code est réservé aux joueurs' using errcode = '42501';
  end if;
  v_code := public.code_club_valable(p_code);
  if v_code.id is null then
    raise exception 'Ce code n''est pas valable. Demande le code actuel à ton club.';
  end if;
  insert into public.joueurs_club (joueur_id, recruteur_id, statut, club, expire_le)
  values ((select auth.uid()), v_code.recruteur_id, v_code.statut, v_code.club, v_code.expire_le)
  on conflict (joueur_id) do update set recruteur_id = excluded.recruteur_id, statut = excluded.statut,
    club = excluded.club, expire_le = excluded.expire_le, rejoint_le = now();
  update public.profiles set
    club = v_code.club, has_club = true,
    centre_formation = (v_code.statut = 'centre'),
    -- Un code « centre » ne prouve pas un contrat pro.
    level = case when v_code.statut = 'pro' then 'pro' when level = 'pro' then null else level end,
    level_proof_url = null, level_proof_status = 'approved'
  where id = (select auth.uid());
  return public.mon_club();
end;
$$;

create function public.quitter_club()
returns void language sql security definer set search_path = ''
as $$ select public.sortir_du_club((select auth.uid()), false) $$;

-- ─── Verrou ──────────────────────────────────────────────────────────
-- Passe avant profiles_niveau_et_preuve_trg (ordre alphabétique).
create function public.profiles_club_par_code()
returns trigger language plpgsql set search_path = ''
as $$
declare
  v_statut text;
begin
  if current_user not in ('authenticated', 'anon') then return new; end if;
  v_statut := public.est_joueur_club(new.id);
  if v_statut is not null then
    new.club := old.club;
    new.has_club := old.has_club;
    new.centre_formation := old.centre_formation;
    new.level_proof_status := old.level_proof_status;
    new.level_proof_url := old.level_proof_url;
    if v_statut = 'pro' or new.level = 'pro' then new.level := old.level; end if;
  elsif old.level_proof_status = 'approved' and new.level_proof_status = 'approved'
        and new.club is distinct from old.club then
    -- Un justificatif validé pour un club ne vaut pas pour un autre.
    new.level_proof_status := 'pending';
  end if;
  return new;
end;
$$;
create trigger profiles_club_par_code_trg before update on public.profiles
  for each row execute function public.profiles_club_par_code();

-- Le badge vaut pour une organisation : en changer le retire. Sinon un
-- recruteur vérifié pour un petit club deviendrait « PSG » et en donnerait
-- les codes.
create or replace function public.profiles_proteger_droits()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Les fonctions SECURITY DEFINER et Supabase agissent sous un autre rôle.
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.is_admin := false;
      new.verified := false;
    else
      new.is_admin := old.is_admin;
      new.verified := old.verified;
      if old.verified and old.is_recruiter
         and (new.organization is distinct from old.organization or not new.is_recruiter) then
        new.verified := false;
      end if;
    end if;
  end if;
  return new;
end;
$$;

-- ─── Modération ──────────────────────────────────────────────────────
-- Retirer le badge suspend les joueurs entrés par ce recruteur (plus personne
-- ne voit leur statut) ; le rendre les rétablit.
create or replace function public.decider_certification(p_demande uuid, p_accepter boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_recruteur uuid;
begin
  if not public.is_admin() then
    raise exception 'Réservé à l''administrateur' using errcode = '42501';
  end if;
  update public.certification_requests
     set status = case when p_accepter then 'approved' else 'rejected' end, decided_at = now()
   where id = p_demande
  returning recruiter_id into v_recruteur;
  if v_recruteur is null then
    raise exception 'Demande introuvable';
  end if;
  update public.profiles set verified = p_accepter where id = v_recruteur;
  update public.profiles p
     set level_proof_status = case when p_accepter then 'approved' else 'pending' end
    from public.joueurs_club j join public.profiles r on r.id = j.recruteur_id
   where p.id = j.joueur_id and j.recruteur_id = v_recruteur
     and (not p_accepter or j.club = r.organization);
end;
$$;

-- Les joueurs suspendus n'ont pas de document à examiner.
create or replace function public.file_de_verification()
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Réservé à l''administrateur' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'demandes', (
      select coalesce(jsonb_agg(d order by (d->>'status') <> 'pending', d->>'created_at'), '[]'::jsonb)
      from (
        select distinct on (c.recruiter_id) jsonb_build_object(
          'id', c.id, 'status', c.status, 'created_at', c.created_at, 'motivation', c.motivation,
          'email', u.email, 'inscrit_le', p.created_at,
          'profil', jsonb_build_object('id', p.id, 'full_name', p.full_name, 'avatar_url', p.avatar_url,
            'organization', p.organization, 'sport', p.sport, 'city', p.city, 'is_recruiter', p.is_recruiter,
            'verified', coalesce(p.verified, false))) as d
        from public.certification_requests c
        join public.profiles p on p.id = c.recruiter_id
        left join auth.users u on u.id = p.id
        order by c.recruiter_id, c.created_at desc
      ) x
    ),
    'preuves', (
      select coalesce(jsonb_agg(jsonb_build_object(
          'preuve', p.level_proof_url, 'level', p.level, 'centre_formation', p.centre_formation,
          'profil', jsonb_build_object('id', p.id, 'full_name', p.full_name, 'avatar_url', p.avatar_url,
            'club', p.club, 'sport', p.sport, 'city', p.city)) order by p.created_at), '[]'::jsonb)
      from public.profiles p
      where p.level_proof_status = 'pending'
        and not exists (select 1 from public.joueurs_club j where j.joueur_id = p.id)
    )
  );
end;
$$;

-- ─── Droits ──────────────────────────────────────────────────────────
revoke execute on function public.code_club_valable(text), public.sortir_du_club(uuid, boolean),
  public.expirer_codes_club() from public, anon, authenticated;
revoke execute on function public.est_joueur_club(uuid) from public, anon;
revoke execute on function public.mon_effectif(), public.creer_code_club(text), public.retirer_joueur_club(uuid),
  public.mon_club(), public.utiliser_code_club(text), public.quitter_club() from public, anon;
grant execute on function public.est_joueur_club(uuid), public.mon_effectif(), public.creer_code_club(text),
  public.retirer_joueur_club(uuid), public.mon_club(), public.utiliser_code_club(text), public.quitter_club() to authenticated;
grant execute on function public.lire_code_club(text) to anon, authenticated;

-- ─── Fin de saison ───────────────────────────────────────────────────
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('expirer-codes-club', '17 3 * * *', 'select public.expirer_codes_club()');
  end if;
end $$;
