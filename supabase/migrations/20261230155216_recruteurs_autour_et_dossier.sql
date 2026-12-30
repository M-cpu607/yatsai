-- « Recruteurs autour de toi » et le dossier de candidature.
--
-- La distance va de ville à ville. Le téléphone connaît les coordonnées du
-- centre de la ville choisie, jamais celles de la personne, et la base ne
-- rend qu'un nombre de kilomètres. Rien, si le recruteur masque sa ville.

alter table public.profiles
  add column ville_lat real check (ville_lat between -90 and 90),
  add column ville_lon real check (ville_lon between -180 and 180);
comment on column public.profiles.ville_lat is
  'Centre de la ville choisie (city_private), pas la position de la personne. Privé : lu par get_my_profile() seulement.';
comment on column public.profiles.ville_lon is 'Voir ville_lat.';

create function public.distance_km(lat1 real, lon1 real, lat2 real, lon2 real)
returns integer language sql immutable set search_path = ''
as $$
  select round(12742 * asin(least(1, sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lon2 - lon1) / 2), 2)))))::integer
$$;

-- ─── La candidature devient un dossier ─────────────────────────
-- Trois réponses : accepted « je veux te voir », later « continue, on en
-- reparle dans trois mois », refused « pas cette fois ». Avec un mot.
alter table public.applications
  add column reponse text check (char_length(reponse) <= 300),
  drop constraint applications_status_check,
  add constraint applications_status_check check (status in ('sent','viewed','responded','archived','accepted','later','refused'));

-- Le recruteur pouvait réécrire tout le dossier, jusqu'au message du joueur.
revoke update on public.applications from anon, authenticated;
grant update (status, reponse, viewed_at, decided_at) on public.applications to authenticated;

create function public.dossiers_par_jour() returns integer language sql immutable set search_path = '' as $$ select 5 $$;

-- Ce que le joueur n'a pas à décider : l'état du dossier, et les vidéos des
-- autres. Cinq dossiers par jour : on choisit à qui l'on écrit.
create function public.applications_preparer()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles where id = new.recruiter_id and is_recruiter) then
    raise exception 'Ce compte n''est pas un recruteur' using errcode = 'P0001';
  end if;
  if new.recruiter_id = any ((select public.ids_bloques())::uuid[]) then
    raise exception 'Ce recruteur ne peut pas recevoir ton dossier' using errcode = 'P0001';
  end if;
  if public.sans_accord_parental(new.athlete_id) then
    raise exception 'Il manque l''accord de ton parent' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('dossiers:' || new.athlete_id::text, 0));
  if (select count(*) from public.applications
       where athlete_id = new.athlete_id and created_at >= public.debut_du_jour_paris()) >= public.dossiers_par_jour() then
    raise exception 'Tu as envoyé tes 5 dossiers du jour. Reviens demain' using errcode = 'P0001';
  end if;
  new.status := 'sent'; new.reponse := null; new.viewed_at := null; new.decided_at := null; new.created_at := now();
  new.video_ids := array(
    select v.id from unnest(new.video_ids) with ordinality u(id, n) join public.videos v on v.id = u.id
     where v.user_id = new.athlete_id and v.video_url is not null order by u.n limit 3);
  return new;
end;
$$;
revoke execute on function public.applications_preparer() from public, anon, authenticated;
create trigger applications_a_preparer before insert on public.applications
  for each row execute function public.applications_preparer();

-- La réponse arrive aussi dans la conversation, avec les mots du recruteur.
create or replace function public.notify_on_application_decision()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.status is distinct from old.status and new.status in ('accepted', 'later', 'refused') then
    insert into public.messages (sender_id, receiver_id, content)
    values (new.recruiter_id, new.athlete_id, coalesce(nullif(btrim(new.reponse), ''), case new.status
      when 'accepted' then 'J''ai regardé ton dossier et j''aimerais te voir.'
      when 'later' then 'J''ai regardé ton dossier. Continue à travailler, on en reparle dans trois mois.'
      else 'Merci pour ton dossier. Ce ne sera pas pour cette fois.' end));
  end if;
  return new;
end;
$$;

-- ─── Envoyer ───────────────────────────────────────────────────
-- Un seul dossier par recruteur. Après une réponse négative ou « plus
-- tard », on peut en envoyer un nouveau au bout de trois mois.
create function public.envoyer_dossier(p_recruteur uuid, p_message text default null, p_videos uuid[] default '{}')
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_moi uuid := (select auth.uid());
  v_id uuid;
  v_ancien public.applications;
  v_texte text := nullif(btrim(p_message), '');
begin
  if v_moi is null or not exists (select 1 from public.profiles where id = v_moi and role = 'athlete') then
    raise exception 'Seul un joueur peut envoyer un dossier' using errcode = 'P0001';
  end if;
  select * into v_ancien from public.applications where athlete_id = v_moi and recruiter_id = p_recruteur for update;
  if found then
    if v_ancien.status not in ('later', 'refused') or v_ancien.decided_at is null
       or v_ancien.decided_at > now() - interval '3 months' then
      raise exception 'Tu as déjà envoyé ton dossier à ce recruteur' using errcode = 'P0001';
    end if;
    delete from public.applications where id = v_ancien.id;
  end if;
  insert into public.applications (athlete_id, recruiter_id, message, sport, video_ids)
  values (v_moi, p_recruteur, v_texte, (select sport from public.profiles where id = v_moi), coalesce(p_videos, '{}'))
  returning id into v_id;
  insert into public.messages (sender_id, receiver_id, content)
  values (v_moi, p_recruteur, 'Je t''envoie mon dossier.' || coalesce(E'\n\n' || v_texte, ''));
  return v_id;
end;
$$;
revoke execute on function public.envoyer_dossier(uuid, text, uuid[]) from public, anon;
grant execute on function public.envoyer_dossier(uuid, text, uuid[]) to authenticated;

-- ─── Ouvrir ────────────────────────────────────────────────────
-- Réservé aux deux intéressés. Rend les vidéos jointes même si le joueur a
-- un compte privé : il les a choisies pour ce recruteur. L'âge et la ville
-- masqués le restent. L'ouverture par le recruteur vaut accusé de lecture.
create function public.ouvrir_dossier(p_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_moi uuid := (select auth.uid());
  d public.applications;
  j public.profiles;
  r public.profiles;
begin
  select * into d from public.applications where id = p_id and v_moi in (athlete_id, recruiter_id);
  if not found or d.athlete_id = any ((select public.ids_bloques())::uuid[])
     or d.recruiter_id = any ((select public.ids_bloques())::uuid[]) then
    return null;
  end if;
  if v_moi = d.recruiter_id and d.viewed_at is null then
    update public.applications set viewed_at = now() where id = d.id returning * into d;
  end if;
  select * into j from public.profiles where id = d.athlete_id;
  select * into r from public.profiles where id = d.recruiter_id;
  return jsonb_build_object(
    'id', d.id, 'athlete_id', d.athlete_id, 'recruiter_id', d.recruiter_id, 'message', d.message, 'status', d.status,
    'reponse', d.reponse, 'created_at', d.created_at, 'viewed_at', d.viewed_at, 'decided_at', d.decided_at,
    'joueur', jsonb_build_object(
      'id', j.id, 'full_name', j.full_name, 'avatar_url', j.avatar_url, 'verified', j.verified, 'role', j.role, 'is_recruiter', false,
      'sport', j.sport, 'position', j.position, 'position_id', j.position_id, 'age', j.age, 'gender', j.gender,
      'nationality', j.nationality, 'club', j.club, 'has_club', j.has_club, 'level', j.level, 'level_proof_status', j.level_proof_status,
      'centre_formation', j.centre_formation, 'city', j.city, 'bio', j.bio, 'hide_age', j.hide_age, 'hide_location', j.hide_location,
      'messaging_pref', j.messaging_pref),
    'mineur', coalesce(j.birthdate > current_date - interval '18 years', true),
    'distance_km', case when not coalesce(j.hide_location, false) and not coalesce(r.hide_location, false)
                        then public.distance_km(j.ville_lat, j.ville_lon, r.ville_lat, r.ville_lon) end,
    'videos', coalesce((select jsonb_agg(jsonb_build_object(
        'id', v.id, 'title', v.title, 'video_url', v.video_url, 'thumbnail_url', v.thumbnail_url, 'sport', v.sport,
        'tracking_points', v.tracking_points, 'tracking_color', v.tracking_color, 'tracking_shape', v.tracking_shape,
        'tracking_size', v.tracking_size) order by u.n)
      from unnest(d.video_ids) with ordinality u(id, n) join public.videos v on v.id = u.id), '[]'::jsonb));
end;
$$;
revoke execute on function public.ouvrir_dossier(uuid) from public, anon;
grant execute on function public.ouvrir_dossier(uuid) to authenticated;

-- ─── Recruteurs autour de moi ──────────────────────────────────
-- Pour les joueurs seulement : l'inverse, « les joueurs autour de moi »,
-- donnerait à un adulte la liste des mineurs de son quartier.
-- N'apparaissent que les recruteurs à qui l'on a le droit d'écrire.
create function public.recruteurs_autour()
returns table (id uuid, full_name text, avatar_url text, organization text, structure text, sport text, verified boolean,
               is_recruiter boolean, role text, city text, distance_km integer, me_cherche boolean,
               recruiting_gender text, recruiting_levels text[], recruiting_age_min integer, recruiting_age_max integer,
               dossier_id uuid, dossier_statut text, dossier_lu boolean, peut_renvoyer boolean)
language sql stable security definer set search_path = ''
as $$
  with moi as (
    select p.*, extract(year from age(p.birthdate))::integer as ans
      from public.profiles p where p.id = (select auth.uid()) and p.role = 'athlete'
  ), liste as (
    select r.*, a.id as d_id, a.status as d_statut, a.viewed_at as d_lu, a.decided_at as d_le,
      case when not coalesce(r.hide_location, false)
           then public.distance_km(m.ville_lat, m.ville_lon, r.ville_lat, r.ville_lon) end as km,
      (coalesce(r.recruiting_gender, 'all') = 'all' or m.gender is null or r.recruiting_gender = m.gender)
        and (m.ans is null or (m.ans >= coalesce(r.recruiting_age_min, 0) and m.ans <= coalesce(r.recruiting_age_max, 200))) as cherche
    from moi m
    join public.profiles r on r.is_recruiter and r.id <> m.id and (m.sport is null or r.sport = m.sport)
    left join public.applications a on a.athlete_id = m.id and a.recruiter_id = r.id
    where not coalesce(r.is_private, false)
      and r.id <> all ((select public.ids_bloques())::uuid[])
      and not public.sans_accord_parental(m.id)
      and not public.agence_et_mineur(m.id, r.id)
      and not public.adulte_non_verifie_et_mineur(m.id, r.id)
      and not public.choix_refuse(m.id, r.id, true)
  )
  select l.id, l.full_name, l.avatar_url, l.organization, l.structure, l.sport, l.verified, l.is_recruiter, l.role, l.city, l.km, l.cherche,
         l.recruiting_gender, l.recruiting_levels, l.recruiting_age_min, l.recruiting_age_max,
         l.d_id, l.d_statut, l.d_lu is not null,
         coalesce(l.d_statut in ('later', 'refused') and l.d_le < now() - interval '3 months', false)
    from liste l
   order by l.km nulls last, l.cherche desc, l.verified desc nulls last, l.created_at desc
   limit 200
$$;
revoke execute on function public.recruteurs_autour() from public, anon;
grant execute on function public.recruteurs_autour() to authenticated;
