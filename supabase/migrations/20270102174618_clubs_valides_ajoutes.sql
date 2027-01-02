-- Valider un recruteur à la main ajoute son club à la liste : ses collègues,
-- avec la même fin d'adresse, ont ensuite le badge tout de suite.

-- La demande qui a fait entrer le club ; null s'il vient du fichier. Le compte
-- peut être effacé, le club reste.
alter table public.domaines_clubs add column ajoute_par uuid references public.certification_requests(id) on delete set null;
create index domaines_clubs_ajoute_par on public.domaines_clubs (ajoute_par) where ajoute_par is not null;

-- p_badge : 'pro', 'amateur', ou null pour refuser ou retirer.
-- p_ajouter_club : son club est-il dans la liste grâce à cette demande ?
-- Retirer le badge retire aussi le club : un faux club ne reste pas connu.
create function public.decider_badge(p_demande uuid, p_badge text, p_ajouter_club boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_badge not in ('pro', 'amateur') then
    raise exception 'Badge inconnu';
  end if;
  perform public.decider_certification(p_demande, p_badge is not null); -- refuse qui n'est pas administrateur
  update public.profiles set badge = p_badge
   where p_badge is not null and id = (select recruiter_id from public.certification_requests where id = p_demande);

  if p_badge is null or p_ajouter_club is not true then
    delete from public.domaines_clubs where ajoute_par = p_demande;
    return;
  end if;
  insert into public.domaines_clubs as d (domaine, club, cles, structure, niveau, ajoute_par)
  select split_part(lower(e.email), '@', 2), trim(p.organization), array[public.cle_club(p.organization)], p.structure, p_badge, p_demande
    from public.certification_requests c
    join public.profiles p on p.id = c.recruiter_id
    join public.emails_club e on e.recruteur_id = p.id
    cross join lateral (select (public.club_de_l_adresse(e.email)).*) connu
   where c.id = p_demande and trim(coalesce(p.organization, '')) <> ''
     and not public.adresse_personnelle(e.email)
     and split_part(lower(e.email), '@', 2) ~ '^[a-z0-9.-]+\.[a-z]{2,}$' -- la règle de la table
     and (connu.domaine is null or connu.ajoute_par = p_demande)
  on conflict (domaine) do update set club = excluded.club, cles = excluded.cles, structure = excluded.structure, niveau = excluded.niveau
   where d.ajoute_par = excluded.ajoute_par;
end $$;
revoke execute on function public.decider_badge(uuid, text, boolean) from public, anon;
grant execute on function public.decider_badge(uuid, text, boolean) to authenticated;

-- L'application d'avant : la liste ne bouge que si le badge est retiré.
create or replace function public.decider_badge(p_demande uuid, p_badge text)
returns void language sql security definer set search_path = '' as $$
  select public.decider_badge(p_demande, p_badge, exists (select 1 from public.domaines_clubs where ajoute_par = p_demande))
$$;

-- Un club du fichier n'appartient plus à la demande qui l'avait ajouté.
create or replace function public.importer_domaines_clubs(p_texte text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_n integer;
begin
  insert into public.domaines_clubs as d (domaine, club, cles, structure, niveau)
  select l[1], l[3], (select array_agg(distinct public.cle_club(x)) from unnest(l[3:]) x),
         case when l[2] = 'f' then 'federation' else 'club' end, case when l[2] = 'p' then 'pro' else 'amateur' end
    from (select string_to_array(ligne, '|') as l from string_to_table(p_texte, E'\n') ligne where ligne <> '') x
  on conflict (domaine) do update
    set cles = (select array_agg(distinct c) from unnest(d.cles || excluded.cles) c), niveau = excluded.niveau, ajoute_par = null;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- La modération sait si le club est là grâce à cette demande.
create or replace function public.file_de_verification()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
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
          'email_club', e.email, 'domaine_recent', coalesce(e.domaine_recent, false), 'club_connu', (public.club_de_l_adresse(e.email)).club,
          'club_ajoute', exists (select 1 from public.domaines_clubs x where x.ajoute_par = c.id),
          'profil', jsonb_build_object('id', p.id, 'full_name', p.full_name, 'avatar_url', p.avatar_url,
            'organization', p.organization, 'structure', p.structure, 'sport', p.sport, 'city', p.city, 'is_recruiter', p.is_recruiter,
            'verified', coalesce(p.verified, false), 'badge', p.badge)) as d
        from public.certification_requests c
        join public.profiles p on p.id = c.recruiter_id
        left join auth.users u on u.id = p.id
        left join public.emails_club e on e.recruteur_id = p.id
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
end $$;
