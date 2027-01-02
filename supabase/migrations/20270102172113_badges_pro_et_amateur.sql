-- Deux badges : 'pro' (doré) pour un club professionnel, 'amateur' (bleu) pour
-- un club amateur ou semi-professionnel, une fédération, une université. Les
-- deux disent que le compte n'est pas un faux, et ouvrent les mêmes droits :
-- `verified` reste ce que toutes les règles lisent, `badge` n'est que sa couleur.

alter table public.profiles add column badge text check (badge in ('pro', 'amateur'));
grant select (badge) on public.profiles to anon, authenticated;

alter table public.domaines_clubs add column niveau text not null default 'amateur' check (niveau in ('pro', 'amateur'));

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
      new.badge := old.badge;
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
  -- Pas de couleur sans badge, pas de badge sans couleur.
  new.badge := case when new.verified then coalesce(new.badge, 'amateur') end;
  return new;
end;
$$;

-- Les comptes déjà vérifiés l'ont été à la main, avec un badge doré.
update public.profiles set badge = 'pro' where verified;

-- Une ligne : domaine | p (club professionnel) ou f (fédération) | nom | autre nom…
-- Ne retire rien : on peut la rejouer après chaque mise à jour du fichier.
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
    set cles = (select array_agg(distinct c) from unnest(d.cles || excluded.cles) c), niveau = excluded.niveau;
  get diagnostics v_n = row_count;
  return v_n;
end $$;

-- Sans réponse du registre, on ne sait pas : null, et non plus « pas récent ».
alter table public.codes_email alter column domaine_recent drop not null, alter column domaine_recent drop default;
alter table public.emails_club alter column domaine_recent drop not null, alter column domaine_recent drop default;

create or replace function public.valider_email_club(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_moi public.profiles;
  v_code jsonb;
  v_club public.domaines_clubs;
  v_recent boolean;
  v_change boolean := false;
begin
  select * into v_moi from public.profiles where id = (select auth.uid()) for update;
  if v_moi.id is null then
    raise exception using errcode = 'P0001', message = 'Connexion requise.';
  end if;
  if not v_moi.is_recruiter or coalesce(v_moi.structure, '') not in ('club', 'federation') then
    raise exception using errcode = 'P0001', message = 'Le badge est réservé aux clubs et aux fédérations';
  end if;
  -- Avant valider_code_email, qui efface le code.
  select domaine_recent into v_recent from public.codes_email where compte = v_moi.id and usage = 'club';
  v_code := public.valider_code_email(v_moi.id, 'club', p_code);
  if v_code ? 'erreur' then return v_code; end if;
  begin
    insert into public.emails_club (recruteur_id, email, domaine_recent) values (v_moi.id, v_code->>'email', v_recent)
    on conflict (recruteur_id) do update set email = excluded.email, domaine_recent = excluded.domaine_recent, confirme_le = now();
  exception when unique_violation then
    return jsonb_build_object('erreur', 'Cette adresse sert déjà pour un autre compte.');
  end;
  if v_moi.verified then return jsonb_build_object('verifie', true); end if;

  v_club := public.club_de_l_adresse(v_code->>'email');
  if v_club.domaine is null
    -- Un club professionnel ne laisse pas filer son nom de domaine ; un petit
    -- club, si. Pour lui, registre en panne veut dire : un humain regarde.
    or coalesce(v_recent, v_club.niveau <> 'pro')
    or not coalesce(v_moi.birthdate <= current_date - interval '18 years', false)
    or public.est_suspendu(v_moi.id)
    -- Badge déjà refusé ou retiré : c'est à un humain de revenir dessus.
    or exists (select 1 from public.certification_requests where recruiter_id = v_moi.id and status = 'rejected')
  then
    insert into public.certification_requests (recruiter_id, status) values (v_moi.id, 'pending')
    on conflict (recruiter_id) where status = 'pending' do nothing;
    return jsonb_build_object('verifie', false);
  end if;

  -- Le badge vaut pour le club de l'adresse, pas pour celui qu'on a tapé.
  if not coalesce(public.cle_club(v_moi.organization) = any (v_club.cles), false) then
    update public.profiles set organization = v_club.club, structure = v_club.structure where id = v_moi.id;
    v_change := true;
  end if;
  update public.certification_requests set status = 'approved', decided_at = now(), admin_notes = 'e-mail du club'
   where recruiter_id = v_moi.id and status = 'pending';
  if not found then
    insert into public.certification_requests (recruiter_id, status, decided_at, admin_notes)
    values (v_moi.id, 'approved', now(), 'e-mail du club');
  end if;
  perform public.appliquer_badge(v_moi.id, true);
  update public.profiles set badge = v_club.niveau where id = v_moi.id;
  return jsonb_build_object('verifie', true) || case when v_change then jsonb_build_object('club', v_club.club) else '{}' end;
end $$;

-- La décision de la modération, avec la couleur : 'pro', 'amateur', ou null
-- pour refuser ou retirer. decider_certification reste pour les applications
-- pas encore mises à jour : elle donne le badge amateur.
create function public.decider_badge(p_demande uuid, p_badge text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_badge not in ('pro', 'amateur') then
    raise exception 'Badge inconnu';
  end if;
  perform public.decider_certification(p_demande, p_badge is not null); -- refuse qui n'est pas administrateur
  update public.profiles set badge = p_badge
   where p_badge is not null and id = (select recruiter_id from public.certification_requests where id = p_demande);
end $$;
revoke execute on function public.decider_badge(uuid, text) from public, anon;
grant execute on function public.decider_badge(uuid, text) to authenticated;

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
