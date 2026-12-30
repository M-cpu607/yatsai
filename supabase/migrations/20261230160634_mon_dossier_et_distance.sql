-- Distance : quand une ville n'a pas de coordonnées, la réponse est « on ne
-- sait pas ». least() ignore les valeurs vides et rendait 20 015 km, soit la
-- moitié du tour de la Terre. « strict » : une valeur vide, réponse vide.
create or replace function public.distance_km(lat1 real, lon1 real, lat2 real, lon2 real)
returns integer language sql immutable strict set search_path = ''
as $$
  select round(12742 * asin(least(1, sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lon2 - lon1) / 2), 2)))))::integer
$$;

-- Le dossier se prépare avant de choisir un recruteur, et resservira. Lui
-- seul le voit : le recruteur reçoit une copie, dans applications.
create table public.dossiers (
  athlete_id uuid primary key references public.profiles(id) on delete cascade,
  message text check (char_length(message) <= 1500),
  video_ids uuid[] not null default '{}' check (cardinality(video_ids) <= 3),
  updated_at timestamptz not null default now()
);
alter table public.dossiers enable row level security;
revoke all on public.dossiers from anon, authenticated;
grant select, insert, update, delete on public.dossiers to authenticated;
create policy "Mon dossier est à moi" on public.dossiers for all to authenticated
  using (athlete_id = (select auth.uid())) with check (athlete_id = (select auth.uid()));

-- Trois mois après, on peut renvoyer son dossier quelle qu'ait été la
-- réponse, y compris sans réponse : la saison et les vidéos ont changé.
create or replace function public.envoyer_dossier(p_recruteur uuid, p_message text default null, p_videos uuid[] default '{}')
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
    if coalesce(v_ancien.decided_at, v_ancien.created_at) > now() - interval '3 months' then
      raise exception 'Tu as déjà envoyé ton dossier à ce recruteur il y a moins de trois mois' using errcode = 'P0001';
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

create or replace function public.recruteurs_autour()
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
    select r.*, a.id as d_id, a.status as d_statut, a.viewed_at as d_lu, coalesce(a.decided_at, a.created_at) as d_le,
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
         l.d_id is not null and l.d_le < now() - interval '3 months'
    from liste l
   order by l.km nulls last, l.cherche desc, l.verified desc nulls last, l.created_at desc
   limit 200
$$;
