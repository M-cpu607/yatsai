-- La carte pose chaque recruteur sur sa ville. Ce sont les coordonnées du
-- centre de la ville qu'il affiche déjà ; rien s'il la masque.
drop function public.recruteurs_autour();
create function public.recruteurs_autour()
returns table (id uuid, full_name text, avatar_url text, organization text, structure text, sport text, verified boolean,
               is_recruiter boolean, role text, city text, distance_km integer, me_cherche boolean,
               recruiting_gender text, recruiting_levels text[], recruiting_age_min integer, recruiting_age_max integer,
               dossier_id uuid, dossier_statut text, dossier_lu boolean, peut_renvoyer boolean,
               ville_lat real, ville_lon real)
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
         l.d_id is not null and l.d_le < now() - interval '3 months',
         case when l.km is not null then l.ville_lat end, case when l.km is not null then l.ville_lon end
    from liste l
   order by l.km nulls last, l.cherche desc, l.verified desc nulls last, l.created_at desc
   limit 200
$$;
revoke execute on function public.recruteurs_autour() from public, anon;
grant execute on function public.recruteurs_autour() to authenticated;
