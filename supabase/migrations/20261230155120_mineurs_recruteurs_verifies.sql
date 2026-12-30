-- Moins de 18 ans : seul un recruteur vérifié peut échanger avec eux.
--
--   recruteur sans badge   aucun échange, dans un sens comme dans l'autre
--   observateur            peut répondre à un mineur, pas lui écrire en premier
--   agence                 jamais (déjà en place, voir clubs_et_agences)
--
-- Entre joueurs, rien ne change.

create function public.adulte_non_verifie_et_mineur(p_de uuid, p_vers uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles g join public.profiles j
      on (g.id = p_de and j.id = p_vers) or (g.id = p_vers and j.id = p_de)
    where not coalesce(j.is_recruiter, false)
      and (j.birthdate > current_date - interval '18 years'
           or (j.birthdate is null and j.role is distinct from 'observer'))
      and case
        when g.is_recruiter then not coalesce(g.verified, false)
        when g.role = 'observer' then g.id = p_de and not exists (
          select 1 from public.messages m where m.sender_id = j.id and m.receiver_id = g.id)
        else false end
  )
$$;
revoke execute on function public.adulte_non_verifie_et_mineur(uuid, uuid) from public, anon, authenticated;

-- La fonction garde son nom : six déclencheurs l'appellent déjà.
create or replace function public.refuser_agence_mineur()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v jsonb := to_jsonb(new);
  v_de uuid := coalesce(v->>'sender_id', v->>'recruiter_id')::uuid;
  v_vers uuid[] := case when tg_table_name = 'notes'
                        then array(select jsonb_array_elements_text(v->'shared_with')::uuid)
                        else array[coalesce(v->>'receiver_id', v->>'athlete_id')::uuid] end;
begin
  if exists (select 1 from unnest(v_vers) x where public.agence_et_mineur(v_de, x)) then
    raise exception 'Une agence et un joueur de moins de 18 ans ne peuvent pas échanger sur Yatsai' using errcode = 'P0001';
  end if;
  if exists (select 1 from unnest(v_vers) x where public.adulte_non_verifie_et_mineur(v_de, x)) then
    raise exception 'Seul un recruteur vérifié peut échanger avec un joueur de moins de 18 ans' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create or replace function public.contact_refuse(p_autre uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select case
    when public.agence_et_mineur((select auth.uid()), p_autre) then 'agence'
    when public.adulte_non_verifie_et_mineur((select auth.uid()), p_autre) then 'verification'
    when public.choix_refuse((select auth.uid()), p_autre) then 'choix'
  end
$$;
