-- Prévenir par e-mail quand quelque chose attend une décision.
--
-- Un e-mail groupé à 9 h et à 18 h, seulement s'il y a quelque chose à voir.
-- Un signalement urgent part sans attendre, au plus un e-mail par heure.
-- L'e-mail donne des nombres, jamais un nom ni un contenu.
--
-- La base décide du moment et appelle la fonction `alerte-moderation`, qui
-- seule connaît la clé d'envoi. Le jeton joint sert une fois : appeler la
-- fonction de l'extérieur ne déclenche rien.

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;
  end if;
end $$;

create table public.alertes_moderation (
  unique_ligne boolean primary key default true check (unique_ligne),
  envoyee_le timestamptz not null default 'epoch',
  demandee_le timestamptz not null default 'epoch',
  jeton uuid,
  urgents uuid[] not null default '{}',
  erreur text
);
insert into public.alertes_moderation default values;
alter table public.alertes_moderation enable row level security;
revoke all on public.alertes_moderation from anon, authenticated;
comment on table public.alertes_moderation is 'Une seule ligne : la dernière alerte. Aucune règle RLS, volontairement.';

-- Un dossier par contenu signalé. La file et l'alerte lisent la même règle
-- d'urgence.
create function public.signalements_en_attente()
returns table (type text, cible uuid, auteur_id uuid, nb bigint, depuis timestamptz, dernier timestamptz,
               motifs text[], details text[], urgent boolean)
language sql stable security definer set search_path = '' as $$
  with g as (
    select r.target_type::text as type, r.target_id as cible, r.auteur_id, count(*) as nb,
           min(r.created_at) as depuis, max(r.created_at) as dernier,
           array_agg(distinct r.reason::text) as motifs,
           (array_agg(r.description::text order by r.created_at) filter (where btrim(r.description) <> ''))[1:3] as details,
           bool_or(p.birthdate > current_date - interval '18 years') as mineur_signale
      from public.reports r join public.profiles p on p.id = r.reporter_id
     where r.status = 'pending' and r.auteur_id = public.auteur_du_contenu(r.target_type, r.target_id)
     group by 1, 2, 3
  )
  select g.type, g.cible, g.auteur_id, g.nb, g.depuis, g.dernier, g.motifs, g.details,
         g.nb >= 3 or (g.motifs && array['harassment', 'violence', 'inappropriate']
                       and coalesce(g.mineur_signale or a.birthdate > current_date - interval '18 years', false))
    from g join public.profiles a on a.id = g.auteur_id
$$;

create or replace function public.file_des_signalements()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Réservé à l''administrateur' using errcode = '42501';
  end if;
  return (
    with t as (
      select s.*, a.full_name, a.avatar_url, a.sport, a.is_recruiter, a.role, a.verified, coalesce(a.is_admin, false) as admin
        from public.signalements_en_attente() s join public.profiles a on a.id = s.auteur_id
    ), page as (select * from t order by urgent desc, nb desc, depuis limit 50)
    select jsonb_build_object(
      'total', (select count(*) from t),
      'liste', coalesce((select jsonb_agg(jsonb_build_object(
          'type', x.type, 'cible', x.cible, 'nb', x.nb, 'depuis', x.depuis, 'motifs', x.motifs, 'details', coalesce(x.details, '{}'),
          'urgent', x.urgent, 'admin', x.admin, 'suspendu', public.est_suspendu(x.auteur_id),
          'deja', (select count(distinct d.target_id) from public.reports d where d.auteur_id = x.auteur_id and d.status = 'action_taken'),
          'auteur', jsonb_build_object('id', x.auteur_id, 'full_name', x.full_name, 'avatar_url', x.avatar_url, 'sport', x.sport,
                                       'is_recruiter', x.is_recruiter, 'role', x.role, 'verified', x.verified),
          'cachee', case x.type when 'video' then (select needs_review from public.videos where id = x.cible)
                                when 'comment' then (select masque from public.comments where id = x.cible) else false end,
          'video', case when x.type = 'video' then (select jsonb_build_object('id', v.id, 'user_id', v.user_id, 'title', v.title,
                'description', v.description, 'video_url', v.video_url, 'thumbnail_url', v.thumbnail_url, 'sport', v.sport)
              from public.videos v where v.id = x.cible) end,
          'texte', case x.type when 'comment' then (select body from public.comments where id = x.cible)
                               when 'message' then (select content from public.messages where id = x.cible) end)
        order by x.urgent desc, x.nb desc, x.depuis) from page x), '[]'::jsonb),
      'suspendus', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'full_name', p.full_name, 'avatar_url', p.avatar_url, 'depuis', s.depuis)
          order by s.depuis desc) from (select * from public.comptes_suspendus order by depuis desc limit 50) s
          join public.profiles p on p.id = s.profile_id), '[]'::jsonb))
  );
end;
$$;

create function public.moderation_en_attente()
returns jsonb language sql stable security definer set search_path = '' as $$
  with s as (select * from public.signalements_en_attente()),
  v as (select created_at from public.videos where needs_review and masquee_le is null),
  c as (select distinct on (recruiter_id) created_at, status from public.certification_requests order by recruiter_id, created_at desc),
  n as (select count(*) as nb from public.profiles p where p.level_proof_status = 'pending'
         and not exists (select 1 from public.joueurs_club j where j.joueur_id = p.id))
  select jsonb_build_object(
    'signalements', (select count(*) from s),
    'urgents', (select coalesce(jsonb_agg(cible), '[]'::jsonb) from s where urgent),
    'videos', (select count(*) from v),
    'recruteurs', (select count(*) from c where status = 'pending'),
    'niveaux', (select nb from n),
    'total', (select count(*) from s) + (select count(*) from v) + (select count(*) from c where status = 'pending') + (select nb from n),
    'dernier', greatest((select max(dernier) from s), (select max(created_at) from v), (select max(created_at) from c where status = 'pending')))
$$;

-- Appelée toutes les dix minutes. `p_maintenant` ne sert qu'aux essais.
create function public.alerter_moderation(p_maintenant timestamptz default now())
returns text language plpgsql security definer set search_path = '' as $$
declare
  a public.alertes_moderation;
  e jsonb := public.moderation_en_attente();
  v_local timestamp := p_maintenant at time zone 'Europe/Paris';
  v_creneau timestamptz := date_trunc('hour', v_local) at time zone 'Europe/Paris';
  v_heure int := extract(hour from v_local);
  v_motif text;
begin
  select * into a from public.alertes_moderation for update;
  -- On oublie les urgences traitées : signalé de nouveau, un contenu realerte.
  update public.alertes_moderation set urgents = array(select unnest(a.urgents) intersect
    select u::uuid from jsonb_array_elements_text(e->'urgents') u);
  if (e->>'total')::int = 0 or a.envoyee_le > p_maintenant - interval '1 hour'
     or a.demandee_le > p_maintenant - interval '15 minutes' then
    return null;
  end if;
  v_motif := case
    when exists (select 1 from jsonb_array_elements_text(e->'urgents') u where u::uuid <> all (a.urgents)) then 'urgent'
    when v_heure = 9 and a.envoyee_le < v_creneau then 'matin'
    when v_heure = 18 and a.envoyee_le < v_creneau and (e->>'dernier')::timestamptz > a.envoyee_le then 'soir'
  end;
  if v_motif is null then return null; end if;
  update public.alertes_moderation set jeton = gen_random_uuid(), demandee_le = p_maintenant returning * into a;
  perform net.http_post(
    url := 'https://uvsxteuhqqfgbmdgabfo.supabase.co/functions/v1/alerte-moderation',
    body := jsonb_build_object('jeton', a.jeton),
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 15000);
  return v_motif;
end;
$$;

-- Ce qui suit n'est appelé que par la fonction `alerte-moderation`.
create function public.prendre_alerte(p_jeton uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e jsonb;
begin
  update public.alertes_moderation set jeton = null where jeton = p_jeton and demandee_le > now() - interval '10 minutes';
  if not found then return null; end if;
  e := public.moderation_en_attente();
  if (e->>'total')::int = 0 then return null; end if;
  return e || jsonb_build_object('destinataires', (select coalesce(jsonb_agg(u.email), '[]'::jsonb)
    from public.profiles p join auth.users u on u.id = p.id where p.is_admin and u.email is not null));
end;
$$;

create function public.finir_alerte(p_urgents uuid[], p_erreur text default null)
returns void language sql security definer set search_path = '' as $$
  update public.alertes_moderation set
    erreur = left(p_erreur, 300),
    envoyee_le = case when p_erreur is null then now() else envoyee_le end,
    urgents = case when p_erreur is null then p_urgents else urgents end
$$;

revoke execute on function public.signalements_en_attente(), public.moderation_en_attente(), public.alerter_moderation(timestamptz),
  public.prendre_alerte(uuid), public.finir_alerte(uuid[], text) from public, anon, authenticated;
grant execute on function public.prendre_alerte(uuid), public.finir_alerte(uuid[], text) to service_role;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    perform cron.schedule('alerter-moderation', '*/10 * * * *', 'select public.alerter_moderation()');
    perform cron.schedule('menage-historique-cron', '41 3 * * *',
      $q$delete from cron.job_run_details where end_time < now() - interval '7 days'$q$);
  end if;
end $$;
