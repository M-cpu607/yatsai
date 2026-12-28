-- Le badge « vérifié » et les droits d'administrateur ne se prennent pas,
-- ils se donnent.
--
-- La police profiles_update laisse chacun modifier sa propre ligne, et les
-- droits d'écriture portent sur toute la table : un compte pouvait donc
-- écrire is_admin = true ou verified = true sur lui-même. Et is_admin()
-- ouvre ensuite la modification des profils, vidéos et commentaires des
-- autres.
--
--   is_admin  ne se change plus que depuis Supabase.
--   verified  se donne depuis Supabase, ou par l'administrateur avec
--             decider_certification().

create function public.profiles_proteger_droits()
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
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_proteger_droits_trg
  before insert or update on public.profiles
  for each row execute function public.profiles_proteger_droits();

-- ─── Demandes de certification ───────────────────────────────────────
-- On ne dépose qu'une demande en attente, sans réponse déjà écrite.
drop policy certification_requests_insert on public.certification_requests;
create policy certification_requests_insert on public.certification_requests
  for insert to authenticated
  with check (
    (select auth.uid()) = recruiter_id
    and status = 'pending' and decided_at is null and admin_notes is null
  );

-- L'unicité portait sur (recruteur, statut) : un deuxième refus échouait.
-- Seule la demande EN ATTENTE doit être unique.
alter table public.certification_requests
  drop constraint certification_requests_recruiter_id_status_key;
create unique index certification_requests_une_en_attente
  on public.certification_requests (recruiter_id) where status = 'pending';

-- ─── L'écran « Comptes à vérifier » ──────────────────────────────────
-- L'administrateur ouvre les justificatifs ; ils restent invisibles aux
-- autres.
create policy "Level proofs admin read" on storage.objects
  for select to authenticated
  using (bucket_id = 'level-proofs' and (select public.is_admin()));

-- Tout ce qui attend une décision. L'adresse e-mail en fait partie : une
-- adresse au nom du club est le premier indice.
create function public.file_de_verification()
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
            'organization', p.organization, 'sport', p.sport, 'city', p.city, 'is_recruiter', p.is_recruiter,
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
    )
  );
end;
$$;

-- Accepter donne le badge, refuser l'enlève. Rappelable : on peut changer
-- d'avis, ou retirer le badge plus tard.
create function public.decider_certification(p_demande uuid, p_accepter boolean)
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
  update public.profiles set verified = p_accepter where id = v_recruteur;
end;
$$;

-- p_preuve est le document que l'administrateur a eu sous les yeux : si le
-- joueur l'a remplacé entre-temps, la décision ne vaut pas pour le nouveau.
create function public.decider_preuve(p_joueur uuid, p_preuve text, p_accepter boolean)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Réservé à l''administrateur' using errcode = '42501';
  end if;
  update public.profiles
     set level_proof_status = case when p_accepter then 'approved' else 'rejected' end
   where id = p_joueur
     and level_proof_url is not distinct from p_preuve
     and (level = 'pro' or centre_formation)
     -- Sans document, on ne peut que refuser.
     and (not p_accepter or level_proof_url is not null);
  if not found then
    raise exception 'Le joueur a changé son dossier : recharge la liste';
  end if;
end;
$$;

revoke execute on function public.file_de_verification() from public, anon;
revoke execute on function public.decider_certification(uuid, boolean) from public, anon;
revoke execute on function public.decider_preuve(uuid, text, boolean) from public, anon;
grant execute on function public.file_de_verification() to authenticated;
grant execute on function public.decider_certification(uuid, boolean) to authenticated;
grant execute on function public.decider_preuve(uuid, text, boolean) to authenticated;
