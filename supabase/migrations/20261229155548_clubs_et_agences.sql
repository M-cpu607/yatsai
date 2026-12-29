-- Clubs, fédérations et agences ne sont pas la même chose.
--
--   club        club, académie, centre de formation
--   federation  fédération, pôle espoirs, CREPS, INSEP
--   agence      agent, agence, recruteur à son compte
--   null        n'a pas encore répondu (comptes créés avant cette question)
--
-- Une agence n'a ni badge vérifié ni code de club, et aucun échange privé
-- avec un joueur de moins de 18 ans, dans un sens comme dans l'autre.

alter table public.profiles add column structure text
  check (structure in ('club', 'federation', 'agence'));
grant select (structure) on public.profiles to anon, authenticated;

-- ─── Inscription ─────────────────────────────────────────────────────
-- Identique à la version précédente, plus structure.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $function$
begin
  insert into public.profiles (
    id, full_name, username, is_recruiter, role,
    gender, age_private, birthdate, nationality, sport, position, position_id, club, organization, structure,
    level, has_club, centre_formation, country_private, region_private, city_private,
    recruiting_gender, recruiting_levels, recruiting_age_min, recruiting_age_max
  )
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', 'Nouvel utilisateur'),
    coalesce(new.raw_user_meta_data->>'username', 'user_' || substr(new.id::text, 1, 8)),
    coalesce((new.raw_user_meta_data->>'is_recruiter')::boolean, false),
    coalesce(new.raw_user_meta_data->>'role',
             case when (new.raw_user_meta_data->>'is_recruiter')::boolean then 'recruiter' else 'athlete' end),
    new.raw_user_meta_data->>'gender',
    nullif(new.raw_user_meta_data->>'age', '')::int,
    nullif(new.raw_user_meta_data->>'birthdate', '')::date,
    new.raw_user_meta_data->>'nationality',
    new.raw_user_meta_data->>'sport',
    new.raw_user_meta_data->>'position',
    nullif(new.raw_user_meta_data->>'position_id', ''),
    new.raw_user_meta_data->>'club',
    new.raw_user_meta_data->>'organization',
    -- Une valeur inconnue ne doit pas faire échouer l'inscription.
    case when new.raw_user_meta_data->>'structure' in ('club', 'federation', 'agence')
         then new.raw_user_meta_data->>'structure' end,
    new.raw_user_meta_data->>'level',
    nullif(new.raw_user_meta_data->>'has_club', '')::boolean,
    coalesce(nullif(new.raw_user_meta_data->>'centre_formation', '')::boolean, false),
    new.raw_user_meta_data->>'country',
    new.raw_user_meta_data->>'region',
    new.raw_user_meta_data->>'city',
    new.raw_user_meta_data->>'recruiting_gender',
    -- string_to_array('', ',') rend {} : aucun critère = tout le monde.
    coalesce(string_to_array(new.raw_user_meta_data->>'recruiting_levels', ','), '{}'::text[]),
    nullif(new.raw_user_meta_data->>'recruiting_age_min', '')::int,
    nullif(new.raw_user_meta_data->>'recruiting_age_max', '')::int
  );
  return new;
end;
$function$;

-- ─── Badge ───────────────────────────────────────────────────────────
-- Changer de structure retire le badge, comme changer d'organisation.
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
      -- Sans ce verrou, une agence deviendrait « club » d'un geste et
      -- retrouverait l'accès aux mineurs.
      if old.structure = 'agence' then
        new.structure := old.structure;
      end if;
      if old.verified and old.is_recruiter
         and (new.organization is distinct from old.organization
              or new.structure is distinct from old.structure or not new.is_recruiter) then
        new.verified := false;
      end if;
    end if;
  end if;
  return new;
end;
$$;

drop policy certification_requests_insert on public.certification_requests;
create policy certification_requests_insert on public.certification_requests
  for insert to authenticated
  with check (
    (select auth.uid()) = recruiter_id
    and status = 'pending' and decided_at is null and admin_notes is null
    and exists (select 1 from public.profiles p
                 where p.id = recruiter_id and p.structure in ('club', 'federation'))
  );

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
  if p_accepter and not exists (
    select 1 from public.profiles where id = v_recruteur and structure in ('club', 'federation')
  ) then
    raise exception 'Le badge est réservé aux clubs et aux fédérations';
  end if;
  update public.profiles set verified = p_accepter where id = v_recruteur;
  update public.profiles p
     set level_proof_status = case when p_accepter then 'approved' else 'pending' end
    from public.joueurs_club j join public.profiles r on r.id = j.recruteur_id
   where p.id = j.joueur_id and j.recruteur_id = v_recruteur
     and (not p_accepter or j.club = r.organization);
end;
$$;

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
            'organization', p.organization, 'structure', p.structure, 'sport', p.sport, 'city', p.city, 'is_recruiter', p.is_recruiter,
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

-- ─── Codes de club ───────────────────────────────────────────────────
create or replace function public.code_club_valable(p_code text)
returns public.codes_club
language sql stable security definer set search_path = ''
as $$
  select c from public.codes_club c
    join public.profiles r on r.id = c.recruteur_id
   where c.code = public.normaliser_code_club(p_code)
     and c.actif and c.expire_le >= current_date
     and r.is_recruiter and r.verified and r.structure in ('club', 'federation')
     and r.organization = c.club
$$;

create or replace function public.mon_effectif()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'codes', (select coalesce(jsonb_object_agg(c.statut, jsonb_build_object('code', c.code, 'expire_le', c.expire_le)), '{}'::jsonb)
                from public.codes_club c join public.profiles r on r.id = c.recruteur_id
               where c.recruteur_id = (select auth.uid()) and c.actif and c.expire_le >= current_date
                 and r.verified and r.structure in ('club', 'federation') and r.organization = c.club),
    'joueurs', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'full_name', p.full_name,
                  'avatar_url', p.avatar_url, 'sport', p.sport, 'club', j.club, 'statut', j.statut,
                  'rejoint_le', j.rejoint_le) order by j.rejoint_le desc), '[]'::jsonb)
                from public.joueurs_club j join public.profiles p on p.id = j.joueur_id
               where j.recruteur_id = (select auth.uid())))
$$;

create or replace function public.creer_code_club(p_statut text)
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
  if coalesce(v_moi.structure, '') not in ('club', 'federation') then
    raise exception 'Les codes sont réservés aux clubs et aux fédérations' using errcode = '42501';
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

-- ─── Agences et mineurs ──────────────────────────────────────────────
-- Vrai si l'un est une agence et l'autre une personne de moins de 18 ans.
-- Joueur sans date de naissance : on protège. Un observateur (parent,
-- coach) n'en donne pas toujours : il n'est retenu que si on le sait mineur.
create function public.agence_et_mineur(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles g join public.profiles j
      on (g.id = p_a and j.id = p_b) or (g.id = p_b and j.id = p_a)
    where g.structure = 'agence'
      and not coalesce(j.is_recruiter, false)
      and (j.birthdate > current_date - interval '18 years'
           or (j.birthdate is null and j.role is distinct from 'observer'))
  )
$$;
revoke execute on function public.agence_et_mineur(uuid, uuid) from public, anon, authenticated;

-- Pour l'écran : puis-je échanger avec cette personne ?
create function public.contact_interdit(p_autre uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select public.agence_et_mineur((select auth.uid()), p_autre) $$;
revoke execute on function public.contact_interdit(uuid) from public, anon;
grant execute on function public.contact_interdit(uuid) to authenticated;

-- Tous les chemins par lesquels l'un peut s'adresser à l'autre. Le
-- déclencheur couvre aussi la modification : on ne détourne pas un
-- rendez-vous vers quelqu'un d'autre après coup.
create function public.refuser_agence_mineur()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v jsonb := to_jsonb(new);
  v_de uuid := coalesce(v->>'sender_id', v->>'recruiter_id')::uuid;
  v_vers uuid[] := case when tg_table_name = 'notes'
                        then array(select jsonb_array_elements_text(v->'shared_with')::uuid)
                        else array[coalesce(v->>'receiver_id', v->>'athlete_id')::uuid] end;
begin
  if exists (select 1 from unnest(v_vers) x where public.agence_et_mineur(v_de, x)) then
    raise exception 'Une agence et un joueur de moins de 18 ans ne peuvent pas échanger sur Yatsai' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.refuser_agence_mineur() from public, anon, authenticated;

create trigger messages_agence_mineur before insert or update of sender_id, receiver_id on public.messages
  for each row execute function public.refuser_agence_mineur();
create trigger proposals_agence_mineur before insert or update of recruiter_id, athlete_id on public.proposals
  for each row execute function public.refuser_agence_mineur();
create trigger appointments_agence_mineur before insert or update of recruiter_id, athlete_id on public.appointments
  for each row execute function public.refuser_agence_mineur();
create trigger applications_agence_mineur before insert or update of recruiter_id, athlete_id on public.applications
  for each row execute function public.refuser_agence_mineur();
create trigger signing_confirmations_agence_mineur before insert or update of recruiter_id, athlete_id on public.signing_confirmations
  for each row execute function public.refuser_agence_mineur();
create trigger notes_agence_mineur before insert or update of recruiter_id, shared_with on public.notes
  for each row execute function public.refuser_agence_mineur();
