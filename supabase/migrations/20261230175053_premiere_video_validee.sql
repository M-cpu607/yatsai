-- La première vidéo d'un compte attend une validation avant d'être visible.
--
-- La règle vit ici, pas dans l'application : `needs_review` ne se retire que
-- par l'administrateur, et une vidéo en attente n'est lue que par son auteur
-- et par lui. Dès qu'une vidéo est validée, les suivantes passent seules.
-- Un joueur confirmé par le code de son club n'attend pas.

update public.videos set needs_review = false where needs_review is null;
alter table public.videos alter column needs_review set default false, alter column needs_review set not null;
create index if not exists videos_en_attente_idx on public.videos (created_at) where needs_review;

-- Un fichier hébergé ailleurs pourrait changer après la validation.
create or replace function public.adresse_video_permise(p_url text, p_auteur uuid)
returns boolean language sql immutable set search_path = '' as $$
  select p_url ~ ('^https://(uvsxteuhqqfgbmdgabfo\.supabase\.co|pub-83af8f707539484d8b2a509e4120cfb4\.r2\.dev|([a-z0-9-]+\.)?yatsai\.app)/([a-z0-9/_-]+/)?'
                  || p_auteur::text || '/[A-Za-z0-9_.-]+$')
$$;
revoke execute on function public.adresse_video_permise(text, uuid) from public, anon, authenticated;

create or replace function public.videos_garde_revue()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or public.is_admin() then return new; end if;
  if tg_op = 'UPDATE' then
    new.needs_review := old.needs_review;
    if new.video_url is distinct from old.video_url or new.thumbnail_url is distinct from old.thumbnail_url
       or new.youtube_url is distinct from old.youtube_url or new.user_id is distinct from old.user_id then
      raise exception 'Le fichier d''une vidéo publiée ne change pas : publie une nouvelle vidéo.' using errcode = 'P0001';
    end if;
    return new;
  end if;
  if not coalesce(public.adresse_video_permise(new.video_url, new.user_id), new.video_url is null)
     or not coalesce(public.adresse_video_permise(new.thumbnail_url, new.user_id), true) then
    raise exception 'Cette vidéo n''a pas été envoyée par l''application. Réessaie.' using errcode = 'P0001';
  end if;
  new.needs_review := coalesce(new.needs_review, false) or not (
    exists (select 1 from public.joueurs_club where joueur_id = new.user_id)
    or exists (select 1 from public.videos where user_id = new.user_id and not needs_review));
  return new;
end;
$$;
drop trigger if exists videos_garde_revue_trg on public.videos;
create trigger videos_garde_revue_trg
  before insert or update of needs_review, video_url, thumbnail_url, youtube_url, user_id on public.videos
  for each row execute function public.videos_garde_revue();

drop policy videos_select on public.videos;
create policy videos_select on public.videos for select using (
  ((not author_is_private) or user_id = (select auth.uid())
    or exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.following_id = videos.user_id)
    or (needs_review and (select public.is_admin())))
  and (user_id <> all ((select public.ids_bloques())::uuid[]))
  and (not needs_review or user_id = (select auth.uid()) or (select public.is_admin()))
);

-- Ancien stockage : un fichier déjà publié ne se remplace pas non plus.
create or replace function public.fichier_deja_publie(p_nom text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.videos where user_id = (select auth.uid())
    and (right(video_url, length(p_nom) + 1) = '/' || p_nom or right(thumbnail_url, length(p_nom) + 1) = '/' || p_nom))
$$;
revoke execute on function public.fichier_deja_publie(text) from public, anon;
grant execute on function public.fichier_deja_publie(text) to authenticated;
drop policy if exists "Videos owner update" on storage.objects;
drop policy if exists "Videos owner insert" on storage.objects;
create policy "Videos owner insert" on storage.objects for insert to authenticated with check (
  bucket_id = 'videos' and (storage.foldername(name))[1] = (select auth.uid())::text and not public.fichier_deja_publie(name));

-- La décision. Une fonction, car l'administrateur ne lit plus la vidéo d'un
-- compte privé une fois validée : un simple UPDATE serait refusé par la RLS.
create or replace function public.decider_video(p_video uuid, p_accepter boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Réservé à l''administrateur' using errcode = '42501';
  end if;
  if p_accepter then
    update public.videos set needs_review = false where id = p_video and needs_review;
  else
    delete from public.videos where id = p_video and needs_review;
  end if;
  if not found then
    raise exception 'Cette vidéo n''est plus en attente. Rafraîchis la page.' using errcode = 'P0001';
  end if;
end;
$$;
revoke execute on function public.decider_video(uuid, boolean) from public, anon;
grant execute on function public.decider_video(uuid, boolean) to authenticated;

-- Le nombre de vidéos d'un profil ne compte que celles qu'on peut voir.
create or replace function public.sync_profile_videos_count()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_ecart integer := (case when tg_op <> 'DELETE' and not new.needs_review then 1 else 0 end)
                   - (case when tg_op <> 'INSERT' and not old.needs_review then 1 else 0 end);
begin
  if v_ecart <> 0 then
    update public.profiles set videos_count = greatest(videos_count + v_ecart, 0)
     where id = case when tg_op = 'DELETE' then old.user_id else new.user_id end;
  end if;
  return null;
end $$;
drop trigger if exists trg_profile_videos_count on public.videos;
create trigger trg_profile_videos_count
  after insert or delete or update of needs_review on public.videos
  for each row execute function public.sync_profile_videos_count();

create or replace function public.reconcile_counters()
returns void language sql security definer set search_path = '' as $$
  with v as (
    update public.videos v set
      likes_count    = (select count(*) from public.likes        l where l.video_id = v.id),
      comments_count = (select count(*) from public.comments     c where c.video_id = v.id),
      saves_count    = (select count(*) from public.saved_videos s where s.video_id = v.id)
    returning 1
  )
  update public.profiles p set
    followers_count = (select count(*) from public.follows f where f.following_id = p.id),
    following_count = (select count(*) from public.follows f where f.follower_id  = p.id),
    videos_count    = (select count(*) from public.videos  vv where vv.user_id    = p.id and not vv.needs_review);
$$;

-- Les abonnés sont prévenus quand la vidéo devient visible, et l'auteur de la décision.
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('comment', 'video_published', 'message', 'follow', 'like', 'video_acceptee', 'video_refusee'));

create or replace function public.notify_on_video_published()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_nom text;
begin
  if new.needs_review or (tg_op = 'UPDATE' and not old.needs_review) then return null; end if;
  select full_name into v_nom from public.profiles where id = new.user_id;
  insert into public.notifications (user_id, actor_id, type, target_type, target_id, body)
  select f.follower_id, new.user_id, 'video_published', 'video', new.id,
         coalesce(v_nom, 'Un utilisateur') || ' a publié une nouvelle vidéo : « ' || coalesce(new.title, '…') || ' »'
    from public.follows f where f.following_id = new.user_id;
  if tg_op = 'UPDATE' then
    insert into public.notifications (user_id, type, target_type, target_id, body)
    values (new.user_id, 'video_acceptee', 'video', new.id, 'Ta vidéo « ' || coalesce(new.title, '…') || ' » est en ligne.');
  end if;
  return null;
end $$;
drop trigger if exists on_video_insert on public.videos;
create trigger on_video_insert after insert or update of needs_review on public.videos
  for each row execute function public.notify_on_video_published();

create or replace function public.notify_on_video_refusee()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.needs_review and public.is_admin() and old.user_id <> (select auth.uid()) then
    insert into public.notifications (user_id, type, body)
    values (old.user_id, 'video_refusee', 'Ta vidéo « ' || coalesce(old.title, '…')
            || ' » n''a pas été acceptée : elle ne respecte pas les règles de Yatsai. Tu peux en publier une autre.');
  end if;
  return null;
end $$;
drop trigger if exists on_video_refusee on public.videos;
create trigger on_video_refusee after delete on public.videos
  for each row execute function public.notify_on_video_refusee();

revoke execute on function public.videos_garde_revue(), public.sync_profile_videos_count(), public.notify_on_video_published(),
  public.notify_on_video_refusee(), public.reconcile_counters() from public, anon, authenticated;

-- Fil, recherche et dossier : mêmes fonctions, sans les vidéos en attente.
CREATE OR REPLACE FUNCTION public.get_feed(p_limit integer DEFAULT 20, p_cursor_created_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_cursor_id uuid DEFAULT NULL::uuid, p_sport text DEFAULT NULL::text)
 RETURNS TABLE(id uuid, user_id uuid, title text, description text, sport text, "position" text, position_id text, level text, video_type text, youtube_url text, video_url text, thumbnail_url text, duration_seconds numeric, views integer, likes_count integer, comments_count integer, saves_count integer, shares_count integer, created_at timestamp with time zone, championship text, age_category text, age_category_id text, season text, season_id text, opponent_level text, opponent_level_id text, match_date date, jersey_number smallint, city text, region text, country text, tracking_points jsonb, tracking_color text, tracking_shape text, tracking_size real, needs_review boolean, author_id uuid, author_name text, author_username text, author_avatar text, author_verified boolean, author_club text, author_age integer, author_gender text, author_level text, author_is_recruiter boolean, viewer_liked boolean, viewer_saved boolean)
 LANGUAGE sql
 STABLE
AS $function$
  select
    v.id, v.user_id, v.title, v.description,
    v.sport, v."position", v.position_id, v."level", v.video_type,
    v.youtube_url, v.video_url, v.thumbnail_url, v.duration_seconds,
    v.views, v.likes_count, v.comments_count, v.saves_count, v.shares_count,
    v.created_at,
    v.championship, v.age_category, v.age_category_id,
    v.season, v.season_id,
    v.opponent_level, v.opponent_level_id,
    v.match_date, v.jersey_number,
    v.city, v.region, v.country,
    v.tracking_points, v.tracking_color, v.tracking_shape, v.tracking_size,
    v.needs_review,
    p.id, p.full_name, p.username, p.avatar_url, p.verified, p.club,
    p.age, p.gender, p."level", p.is_recruiter,
    l.user_id is not null,
    s.user_id is not null
  from public.videos v
  join public.profiles p on p.id = v.user_id
  left join public.likes        l on l.video_id = v.id and l.user_id = (select auth.uid())
  left join public.saved_videos s on s.video_id = v.id and s.user_id = (select auth.uid())
  -- Toujours présent => toujours une condition d'index. Un
  -- `or p_cursor is null` retomberait en parcours séquentiel : mesuré
  -- 50,91 ms contre 0,25 ms sur 200 000 vidéos.
  where (v.created_at, v.id) < (
          coalesce(p_cursor_created_at, 'infinity'::timestamptz),
          coalesce(p_cursor_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)
        )
    and (p_sport is null or v.sport = p_sport)
    -- La RLS laisse l'auteur et l'administrateur lire une vidéo en attente ;
    -- dans le fil, elle semblerait déjà publiée.
    and not v.needs_review
  order by v.created_at desc, v.id desc
  limit least(greatest(p_limit, 1), 50);
$function$
;

CREATE OR REPLACE FUNCTION public.search_athletes(p_query text DEFAULT NULL::text, p_sport text DEFAULT NULL::text, p_gender text DEFAULT NULL::text, p_age_min integer DEFAULT 14, p_age_max integer DEFAULT 40, p_limit integer DEFAULT 20, p_offset integer DEFAULT 0, p_country text DEFAULT NULL::text, p_region text DEFAULT NULL::text, p_city text DEFAULT NULL::text, p_nationality text DEFAULT NULL::text, p_levels text[] DEFAULT NULL::text[], p_position_id text DEFAULT NULL::text, p_include_recruiters boolean DEFAULT false, p_sans_club boolean DEFAULT false, p_centre_formation boolean DEFAULT false)
 RETURNS TABLE(id uuid, full_name text, username text, avatar_url text, verified boolean, sport text, "position" text, position_id text, club text, organization text, is_recruiter boolean, role text, age integer, gender text, country text, region text, city text, nationality text, level text, followers_count integer, videos_count integer, match_source text, has_club boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with correspondances as (
    select p.id as athlete_id, 0 as rang
      from public.profiles p
     where p_query is null or p_query = ''
    union all
    select p.id, 1
      from public.profiles p
     where p_query is not null and p_query <> ''
       and public.search_key(p.full_name) like '%' || public.search_key(p_query) || '%'
    union all
    select p.id, 2
      from public.profiles p
     where p_query is not null and p_query <> ''
       and p.club is not null
       and public.search_key(p.club) like '%' || public.search_key(p_query) || '%'
    union all
    select v.user_id,
           case when public.search_key(coalesce(v.title, ''))
                     like '%' || public.search_key(p_query) || '%'
                then 3
                else 4
           end
      from public.videos v
     where p_query is not null and p_query <> ''
       and v.user_id is not null
       and not v.needs_review
       and public.search_key(coalesce(v.title, '') || ' ' || coalesce(v.description, ''))
           like '%' || public.search_key(p_query) || '%'
  ),
  meilleure as (
    select athlete_id, min(rang) as rang
      from correspondances
     group by athlete_id
  )
  select
    p.id, p.full_name, p.username, p.avatar_url, p.verified,
    p.sport, p."position", p.position_id, p.club, p.organization,
    p.is_recruiter, p."role",
    case when p.birthdate is not null
         then extract(year from age(p.birthdate))::integer
         else p.age end as age,
    p.gender, p.country, p.region, p.city, p.nationality,
    p."level", p.followers_count, p.videos_count,
    case c.rang
      when 1 then 'nom'
      when 2 then 'club'
      when 3 then 'video_titre'
      when 4 then 'video_description'
      else null
    end as match_source,
    p.has_club
  from meilleure c
  join public.profiles p on p.id = c.athlete_id
  where
    (p_include_recruiters or p.is_recruiter = false)
    -- SECURITY DEFINER contourne la RLS : profils privés, comptes bloqués et
    -- enfants sans accord parental s'excluent donc ici.
    and not coalesce(p.is_private, false)
    and p.id <> all ((select public.ids_bloques())::uuid[])
    and not coalesce(p.birthdate > (current_date - interval '15 years') and p.parental_consent_at is null, false)
    and (p_sport  is null or p.sport  = p_sport)
    and (p_gender is null or p.gender = p_gender)
    and (
      p.birthdate is null
      or p.birthdate between (current_date - make_interval(years => p_age_max + 1))
                         and (current_date - make_interval(years => p_age_min))
    )
    and (p_country     is null or p_country     = '' or public.search_key(coalesce(p.country, ''))     like '%' || public.search_key(p_country) || '%')
    and (p_region      is null or p_region      = '' or public.search_key(coalesce(p.region, ''))      like '%' || public.search_key(p_region) || '%')
    and (p_city        is null or p_city        = '' or public.search_key(coalesce(p.city, ''))        like '%' || public.search_key(p_city) || '%')
    and (p_nationality is null or p_nationality = '' or public.search_key(coalesce(p.nationality, '')) like '%' || public.search_key(p_nationality) || '%')
    -- « Pro » et « centre de formation » ne comptent qu'une fois prouvés :
    -- le filtre ne doit pas dire plus que ce que le profil affiche.
    and (p_levels is null or cardinality(p_levels) = 0
         or (p."level" = any (p_levels)
             and (p."level" <> 'pro' or p.level_proof_status = 'approved')))
    and (not coalesce(p_sans_club, false) or p.has_club is false)
    and (not coalesce(p_centre_formation, false)
         or (p.centre_formation and p.level_proof_status = 'approved'))
    and (p_position_id is null or p_position_id = '' or p.position_id = p_position_id)
  order by c.rang, p.followers_count desc, p.id
  limit least(greatest(p_limit, 1), 50)
  offset greatest(p_offset, 0);
$function$
;

-- Le recruteur sait qu'une vidéo arrive ; le joueur voit toutes les siennes.
CREATE OR REPLACE FUNCTION public.ouvrir_dossier(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
      from unnest(d.video_ids) with ordinality u(id, n) join public.videos v on v.id = u.id
      where not v.needs_review or v_moi = d.athlete_id), '[]'::jsonb),
    'videos_en_attente', (select count(*) from public.videos v where v.id = any (d.video_ids) and v.needs_review));
end;
$function$
;
