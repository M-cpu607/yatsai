-- Le niveau devient le championnat dans lequel on joue.
--
-- Avant, six choix mélangeaient trois questions : l'âge (« amateur
-- senior »), le statut (« pro », « jeune pro ») et la situation (« sans
-- club »). Un joueur de 25 ans en Régional et sans club ne pouvait donner
-- qu'une des trois réponses.
--
-- Maintenant :
--   level             loisir < departemental < regional < national < pro
--   has_club          existait déjà : false = sans club
--   centre_formation  nouveau
--
-- Les anciennes valeurs ne sont PAS converties : « amateur » ne dit pas si
-- l'on joue en départemental ou en national. L'application repose la
-- question aux profils concernés.

alter table public.profiles add column centre_formation boolean not null default false;
-- `profiles` se lit colonne par colonne (voir la migration de
-- confidentialité) : une colonne neuve est invisible tant qu'on ne l'accorde
-- pas. Celle-ci s'affiche sur le profil, à côté du niveau.
grant select (centre_formation) on public.profiles to anon, authenticated;

alter table public.profiles drop constraint profiles_level_check;
update public.profiles set level = null
 where level is not null
   and level not in ('loisir', 'departemental', 'regional', 'national', 'pro');
alter table public.profiles add constraint profiles_level_check
  check (level is null or level in ('loisir', 'departemental', 'regional', 'national', 'pro'));

comment on column public.profiles.level is
  'Championnat, déclaré par le joueur : loisir < departemental < regional < national < pro. « pro » n''est montré qu''avec level_proof_status = approved.';
comment on column public.profiles.centre_formation is
  'En centre de formation. Montré seulement avec level_proof_status = approved.';
comment on column public.profiles.recruiting_levels is
  'Critères d''un recruteur : au plus un niveau, qui se lit « à partir de », puis éventuellement sans_club et centre_formation. Vide = tout le monde.';

update public.profiles set recruiting_levels = '{}'
 where recruiting_levels && array['amateur', 'young_pro', 'senior_amateur', 'senior_semi_pro', 'senior_pro', 'no_club'];

-- ─── La preuve ne se valide pas soi-même ─────────────────────────────
-- Un athlète peut modifier sa propre ligne : rien ne l'empêchait d'y écrire
-- level_proof_status = 'approved'. Or c'est ce mot qui fait afficher « Pro »
-- aux recruteurs. Désormais, depuis l'application, le statut ne peut que
-- (re)passer en attente ; la validation se fait depuis Supabase.
create function public.profiles_niveau_et_preuve()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  affirme_plus boolean;
begin
  -- Une version de l'application installée avant ce changement envoie encore
  -- les anciens niveaux. Les refuser ferait échouer toute l'inscription : on
  -- les met de côté, et la question sera reposée.
  if new.level in ('amateur', 'young_pro', 'senior_amateur', 'senior_semi_pro', 'senior_pro', 'no_club') then
    new.level := null;
  end if;

  if not (coalesce(new.level = 'pro', false) or new.centre_formation) then
    new.level_proof_status := 'none';
  elsif current_user in ('authenticated', 'anon')
        and new.level_proof_status = 'approved' then
    if tg_op = 'INSERT' then
      new.level_proof_status := 'pending';
    else
      -- Une preuve validée ne vaut que pour ce qu'elle prouvait : ajouter
      -- « Pro » ou « centre de formation », ou changer de document, demande
      -- une nouvelle vérification.
      affirme_plus :=
        (coalesce(new.level = 'pro', false) and old.level is distinct from 'pro')
        or (new.centre_formation and not old.centre_formation);
      if old.level_proof_status is distinct from 'approved'
         or affirme_plus
         or new.level_proof_url is distinct from old.level_proof_url then
        new.level_proof_status := 'pending';
      end if;
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_niveau_et_preuve_trg
  before insert or update on public.profiles
  for each row execute function public.profiles_niveau_et_preuve();

-- ─── Inscription ─────────────────────────────────────────────────────
-- Identique à la version précédente, plus centre_formation.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path to 'public', 'pg_temp'
as $function$
begin
  insert into public.profiles (
    id, full_name, username, is_recruiter, role,
    gender, age_private, birthdate, nationality, sport, position, position_id, club, organization,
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

-- ─── Recherche ───────────────────────────────────────────────────────
-- Deux critères de plus. Ajouter un paramètre change la signature : sans le
-- DROP, l'ancienne fonction resterait à côté et PostgREST ne saurait plus
-- laquelle appeler. Les nouveaux paramètres ont une valeur par défaut, donc
-- une application pas encore mise à jour continue de chercher.
drop function public.search_athletes(text,text,text,integer,integer,integer,integer,text,text,text,text,text[],text,boolean);
create function public.search_athletes(
  p_query text default null,
  p_sport text default null,
  p_gender text default null,
  p_age_min integer default 14,
  p_age_max integer default 40,
  p_limit integer default 20,
  p_offset integer default 0,
  p_country text default null,
  p_region text default null,
  p_city text default null,
  p_nationality text default null,
  p_levels text[] default null,
  p_position_id text default null,
  p_include_recruiters boolean default false,
  p_sans_club boolean default false,
  p_centre_formation boolean default false
)
returns table(
  id uuid, full_name text, username text, avatar_url text, verified boolean,
  sport text, "position" text, position_id text, club text, organization text,
  is_recruiter boolean, role text, age integer, gender text,
  country text, region text, city text, nationality text, level text,
  followers_count integer, videos_count integer, match_source text, has_club boolean
)
language sql stable security definer
set search_path to ''
as $function$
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
$function$;

revoke execute on function public.search_athletes(text,text,text,integer,integer,integer,integer,text,text,text,text,text[],text,boolean,boolean,boolean) from public;
grant execute on function public.search_athletes(text,text,text,integer,integer,integer,integer,text,text,text,text,text[],text,boolean,boolean,boolean)
  to anon, authenticated, service_role;

comment on function public.search_athletes is
  'Recherche de profils : texte (nom, club, titre et description de vidéo) et filtres structurés, tous appliqués AVANT la pagination. Exclut les profils privés. p_levels liste les niveaux acceptés ; p_sans_club et p_centre_formation s''y ajoutent. p_include_recruiters élargit aux recruteurs et observateurs.';
