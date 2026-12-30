-- Les signalements arrivaient dans la base sans que personne ne les voie.
--
-- Désormais : une file triée (urgent d'abord, un seul dossier par contenu même
-- signalé cent fois), un contenu caché d'office quand trois comptes fiables le
-- signalent, et la suspension d'un compte, toujours décidée par un humain.

alter table public.reports
  add column auteur_id uuid references public.profiles(id) on delete cascade,
  add column decided_at timestamptz;
create index reports_en_attente_idx on public.reports (target_type, target_id) where status = 'pending';
create index reports_auteur_idx on public.reports (auteur_id) where status = 'action_taken';
alter table public.videos add column masquee_le timestamptz;
alter table public.comments add column masque boolean not null default false;

create table public.comptes_suspendus (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  depuis timestamptz not null default now(),
  etait_prive boolean not null
);
alter table public.comptes_suspendus enable row level security;
revoke all on public.comptes_suspendus from anon, authenticated;
comment on table public.comptes_suspendus is 'Lue et écrite seulement par les fonctions de modération : aucune règle RLS, volontairement.';

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in ('comment', 'video_published',
  'message', 'follow', 'like', 'video_acceptee', 'video_refusee', 'video_masquee', 'signalement'));

create function public.est_suspendu(p_profil uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.comptes_suspendus where profile_id = p_profil)
$$;
grant execute on function public.est_suspendu(uuid) to anon, authenticated;

create function public.auteur_du_contenu(p_type text, p_cible uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select case p_type
    when 'video' then (select user_id from public.videos where id = p_cible)
    when 'comment' then (select user_id from public.comments where id = p_cible)
    when 'message' then (select sender_id from public.messages where id = p_cible)
    when 'user' then (select id from public.profiles where id = p_cible) end
$$;
revoke execute on function public.auteur_du_contenu(text, uuid) from public, anon, authenticated;
update public.reports set auteur_id = public.auteur_du_contenu(target_type, target_id);

-- ── Un compte suspendu n'écrit plus rien ───────────────────────────
-- Sa session peut durer encore une heure ; ce déclencheur couvre ce délai, y
-- compris pour ce qui passe par une fonction.
create function public.refuser_suspendu()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public.est_suspendu((select auth.uid())) then
    raise exception 'Ton compte est suspendu. Pour en parler : contact@yatsai.app' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
do $$
declare t text;
begin
  foreach t in array array['videos', 'comments', 'messages', 'follows', 'likes', 'shares', 'applications', 'appointments', 'proposals', 'reports'] loop
    execute format('create trigger aa_refuser_suspendu before insert on public.%I for each row execute function public.refuser_suspendu()', t);
  end loop;
end $$;
create trigger aa_refuser_suspendu before update on public.profiles
  for each row when (old.id = auth.uid()) execute function public.refuser_suspendu();

-- Un compte suspendu devient privé : la recherche, le fil et la carte
-- l'écartent déjà. Restent ses abonnés, écartés ici.
drop policy videos_select on public.videos;
create policy videos_select on public.videos for select using (
  ((not author_is_private) or user_id = (select auth.uid())
    or (exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.following_id = videos.user_id)
        and not public.est_suspendu(user_id))
    or (needs_review and (select public.is_admin())))
  and (user_id <> all ((select public.ids_bloques())::uuid[]))
  and (not needs_review or user_id = (select auth.uid()) or (select public.is_admin()))
);
drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles for select using (
  (not coalesce(is_private, false)) or id = (select auth.uid()) or (select public.is_admin())
  or (exists (select 1 from public.follows f where f.follower_id = (select auth.uid()) and f.following_id = profiles.id)
      and not public.est_suspendu(id))
);
drop policy comments_select on public.comments;
create policy comments_select on public.comments for select using (
  (user_id <> all ((select public.ids_bloques())::uuid[]))
  and (not masque or user_id = (select auth.uid()))
  and not public.est_suspendu(user_id)
);
-- `masque` ne se pose pas depuis l'application.
revoke insert, update on public.comments from anon, authenticated;
grant insert (id, video_id, user_id, body) on public.comments to authenticated;

-- ── Recevoir un signalement ────────────────────────────────────────
create function public.reports_preparer()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.status := 'pending'; new.created_at := now(); new.decided_at := null;
  new.auteur_id := public.auteur_du_contenu(new.target_type, new.target_id);
  if new.auteur_id is null then
    raise exception 'Ce contenu n''existe plus' using errcode = 'P0001';
  end if;
  if new.auteur_id = new.reporter_id then
    raise exception 'Tu ne peux pas te signaler toi-même' using errcode = 'P0001';
  end if;
  if new.target_type = 'message' and not exists (
       select 1 from public.messages where id = new.target_id and receiver_id = new.reporter_id) then
    raise exception 'Seule la personne qui a reçu un message peut le signaler' using errcode = 'P0001';
  end if;
  if (select count(*) from public.reports where reporter_id = new.reporter_id and created_at > now() - interval '1 day') >= 20 then
    raise exception 'Tu as fait beaucoup de signalements aujourd''hui. Reviens demain' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger reports_preparer_trg before insert on public.reports
  for each row execute function public.reports_preparer();

-- Trois comptes fiables : le contenu est caché en attendant une décision. Ne
-- comptent ni les comptes de moins d'un jour, ni ceux dont les signalements
-- sont régulièrement rejetés. Un contenu déjà jugé correct n'est plus caché.
-- Un message ou un compte n'est jamais sanctionné d'office.
create function public.reports_masquer()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_titre text;
begin
  if new.target_type not in ('video', 'comment')
     or exists (select 1 from public.reports where target_type = new.target_type and target_id = new.target_id and status = 'dismissed') then
    return null;
  end if;
  if (select count(*) from public.reports r join public.profiles p on p.id = r.reporter_id
       where r.target_type = new.target_type and r.target_id = new.target_id and r.status = 'pending'
         and p.created_at < now() - interval '1 day' and not public.est_suspendu(p.id)
         and (select count(*) filter (where x.status = 'dismissed') < 5
                  or count(*) filter (where x.status = 'dismissed') <= count(*) filter (where x.status = 'action_taken')
                from public.reports x where x.reporter_id = p.id)) < 3 then
    return null;
  end if;
  if new.target_type = 'comment' then
    update public.comments set masque = true where id = new.target_id;
  else
    update public.videos set needs_review = true, masquee_le = now()
     where id = new.target_id and not needs_review returning title into v_titre;
    if found then
      insert into public.notifications (user_id, type, target_type, target_id, body)
      values (new.auteur_id, 'video_masquee', 'video', new.target_id,
              'Ta vidéo « ' || coalesce(v_titre, '…') || ' » a été signalée. Elle est cachée le temps qu''on la regarde.');
    end if;
  end if;
  return null;
end;
$$;
create trigger reports_masquer_trg after insert on public.reports
  for each row execute function public.reports_masquer();

-- Le masquage part d'un signalement, donc d'un autre déclencheur : seule cette
-- voie peut remettre une vidéo en attente.
create or replace function public.videos_garde_revue()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null or public.is_admin() then return new; end if;
  if tg_op = 'UPDATE' then
    if pg_trigger_depth() < 2 then
      new.needs_review := old.needs_review;
      new.masquee_le := old.masquee_le;
    end if;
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
  new.masquee_le := null;
  new.needs_review := coalesce(new.needs_review, false) or not (
    exists (select 1 from public.joueurs_club where joueur_id = new.user_id)
    or exists (select 1 from public.videos where user_id = new.user_id and not needs_review));
  return new;
end;
$$;
drop trigger videos_garde_revue_trg on public.videos;
create trigger videos_garde_revue_trg
  before insert or update of needs_review, masquee_le, video_url, thumbnail_url, youtube_url, user_id on public.videos
  for each row execute function public.videos_garde_revue();

-- Une vidéo remise en ligne n'est pas une nouvelle vidéo.
create or replace function public.notify_on_video_published()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_nom text;
begin
  if new.needs_review or (tg_op = 'UPDATE' and not old.needs_review) then return null; end if;
  if tg_op = 'UPDATE' then
    insert into public.notifications (user_id, type, target_type, target_id, body)
    values (new.user_id, 'video_acceptee', 'video', new.id, 'Ta vidéo « ' || coalesce(new.title, '…')
            || case when old.masquee_le is null then ' » est en ligne.' else ' » est de nouveau en ligne.' end);
    if old.masquee_le is not null then return null; end if;
  end if;
  select full_name into v_nom from public.profiles where id = new.user_id;
  insert into public.notifications (user_id, actor_id, type, target_type, target_id, body)
  select f.follower_id, new.user_id, 'video_published', 'video', new.id,
         coalesce(v_nom, 'Un utilisateur') || ' a publié une nouvelle vidéo : « ' || coalesce(new.title, '…') || ' »'
    from public.follows f where f.following_id = new.user_id;
  return null;
end $$;

-- ── La file ────────────────────────────────────────────────────────
create function public.file_des_signalements()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then
    raise exception 'Réservé à l''administrateur' using errcode = '42501';
  end if;
  return (
    with g as (
      select r.target_type as type, r.target_id as cible, r.auteur_id, count(*) as nb, min(r.created_at) as depuis,
             array_agg(distinct r.reason) as motifs,
             (array_agg(r.description order by r.created_at) filter (where btrim(r.description) <> ''))[1:3] as details,
             bool_or(p.birthdate > current_date - interval '18 years') as mineur_signale
        from public.reports r join public.profiles p on p.id = r.reporter_id
       where r.status = 'pending' and r.auteur_id = public.auteur_du_contenu(r.target_type, r.target_id)
       group by 1, 2, 3
    ), t as (
      select g.*, a.full_name, a.avatar_url, a.sport, a.is_recruiter, a.role, a.verified, coalesce(a.is_admin, false) as admin,
             g.nb >= 3 or (g.motifs && array['harassment', 'violence', 'inappropriate']
                           and (g.mineur_signale or coalesce(a.birthdate > current_date - interval '18 years', false))) as urgent
        from g join public.profiles a on a.id = g.auteur_id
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

-- ── Décider ────────────────────────────────────────────────────────
create function public.suspendre_compte(p_profil uuid, p_suspendre boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_prive boolean;
begin
  if not public.is_admin() then
    raise exception 'Réservé à l''administrateur' using errcode = '42501';
  end if;
  if p_suspendre then
    if (select coalesce(is_admin, false) from public.profiles where id = p_profil) then
      raise exception 'Un compte administrateur ne se suspend pas' using errcode = 'P0001';
    end if;
    insert into public.comptes_suspendus (profile_id, etait_prive)
    select id, coalesce(is_private, false) from public.profiles where id = p_profil
    on conflict do nothing;
    update public.profiles set is_private = true where id = p_profil;
    update auth.users set banned_until = now() + interval '100 years' where id = p_profil;
  else
    delete from public.comptes_suspendus where profile_id = p_profil returning etait_prive into v_prive;
    if not found then return; end if;
    update public.profiles set is_private = v_prive where id = p_profil;
    update auth.users set banned_until = null where id = p_profil;
  end if;
end;
$$;

-- p_action : 'garder', 'retirer' ou 'suspendre' (retire aussi le contenu).
-- Rend les fichiers à effacer.
create function public.decider_signalement(p_type text, p_cible uuid, p_action text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_auteur uuid := public.auteur_du_contenu(p_type, p_cible);
  v_video public.videos;
  v_signaleurs uuid[];
begin
  if not public.is_admin() then
    raise exception 'Réservé à l''administrateur' using errcode = '42501';
  end if;
  if p_action not in ('garder', 'retirer', 'suspendre') or (p_action = 'retirer' and p_type = 'user') then
    raise exception 'Action inconnue' using errcode = 'P0001';
  end if;
  if v_auteur is null then
    raise exception 'Ce contenu n''existe plus. Rafraîchis la page.' using errcode = 'P0001';
  end if;
  if p_action = 'suspendre' then perform public.suspendre_compte(v_auteur, true); end if;

  with faits as (
    update public.reports set status = case when p_action = 'garder' then 'dismissed' else 'action_taken' end, decided_at = now()
     where status = 'pending' and target_type = p_type and target_id = p_cible returning reporter_id
  ) select array_agg(reporter_id) into v_signaleurs from faits;
  if v_signaleurs is null then
    raise exception 'Ce signalement est déjà traité. Rafraîchis la page.' using errcode = 'P0001';
  end if;

  if p_type = 'video' then
    select * into v_video from public.videos where id = p_cible;
    if p_action = 'garder' then
      if v_video.masquee_le is not null then
        update public.videos set needs_review = false, masquee_le = null where id = p_cible;
      end if;
    else
      -- Une vidéo en attente prévient déjà son auteur quand elle est refusée.
      if not v_video.needs_review and v_auteur <> (select auth.uid()) then
        insert into public.notifications (user_id, type, body)
        values (v_auteur, 'video_refusee', 'Ta vidéo « ' || coalesce(v_video.title, '…') || ' » a été retirée : elle ne respecte pas les règles de Yatsai.');
      end if;
      delete from public.videos where id = p_cible;
    end if;
  elsif p_type = 'comment' then
    if p_action = 'garder' then update public.comments set masque = false where id = p_cible;
    else delete from public.comments where id = p_cible; end if;
  elsif p_type = 'message' and p_action <> 'garder' then
    delete from public.messages where id = p_cible;
  end if;

  insert into public.notifications (user_id, type, body)
  select u, 'signalement', case when p_action = 'garder'
      then 'On a regardé ton signalement. Ce contenu respecte les règles, il reste en ligne.'
      else 'Merci pour ton signalement. On a agi.' end
    from unnest(v_signaleurs) u where not public.est_suspendu(u);

  return case when p_type = 'video' and p_action <> 'garder'
    then jsonb_build_object('fichiers', jsonb_build_array(v_video.video_url, v_video.thumbnail_url)) else '{}'::jsonb end;
end;
$$;

revoke execute on function public.file_des_signalements(), public.suspendre_compte(uuid, boolean),
  public.decider_signalement(text, uuid, text) from public, anon;
grant execute on function public.file_des_signalements(), public.suspendre_compte(uuid, boolean),
  public.decider_signalement(text, uuid, text) to authenticated;
revoke execute on function public.refuser_suspendu(), public.reports_preparer(), public.reports_masquer(),
  public.videos_garde_revue(), public.notify_on_video_published() from public, anon, authenticated;
