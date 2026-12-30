-- « Qui peut m'écrire » était enregistré, mais rien ne le lisait : le réglage
-- ne bloquait personne. Il vaut maintenant pour les messages, les
-- propositions, les essais et les candidatures.
--
--   all         tout le monde
--   recruiters  les recruteurs seulement
--   followers   ceux qui me suivent (n'est plus proposé, mais respecté)
--   none        personne
--
-- Dans tous les cas, quelqu'un à qui j'ai écrit peut me répondre.

create function public.choix_refuse(p_de uuid, p_vers uuid, p_candidature boolean default false)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles v
    where v.id = p_vers and v.messaging_pref <> 'all'
      and not case v.messaging_pref
        when 'recruiters' then coalesce((select d.is_recruiter from public.profiles d where d.id = p_de), false)
        -- Une candidature vient par nature de quelqu'un qu'on ne connaît pas.
        when 'followers' then p_candidature or exists (
          select 1 from public.follows f where f.follower_id = p_de and f.following_id = p_vers)
        else false end
      and not exists (select 1 from public.messages m where m.sender_id = p_vers and m.receiver_id = p_de)
      and not exists (select 1 from public.proposals x where x.recruiter_id = p_vers and x.athlete_id = p_de)
      and not exists (select 1 from public.appointments r where r.recruiter_id = p_vers and r.athlete_id = p_de)
      -- Une candidature acceptée par ce filtre ouvre l'échange des deux côtés.
      and not exists (select 1 from public.applications c
        where (c.athlete_id = p_vers and c.recruiter_id = p_de)
           or (c.athlete_id = p_de and c.recruiter_id = p_vers))
  )
$$;
revoke execute on function public.choix_refuse(uuid, uuid, boolean) from public, anon, authenticated;

-- Pour l'écran : pourquoi ne puis-je pas écrire à cette personne ?
-- 'agence', 'choix', ou null si rien ne s'y oppose.
create function public.contact_refuse(p_autre uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select case
    when public.agence_et_mineur((select auth.uid()), p_autre) then 'agence'
    when public.choix_refuse((select auth.uid()), p_autre) then 'choix'
  end
$$;
revoke execute on function public.contact_refuse(uuid) from public, anon;
grant execute on function public.contact_refuse(uuid) to authenticated;

create function public.respecter_choix_contact()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v jsonb := to_jsonb(new);
  v_candidature boolean := tg_table_name = 'applications';
  v_de uuid := (case when v_candidature then v->>'athlete_id' else coalesce(v->>'sender_id', v->>'recruiter_id') end)::uuid;
  v_vers uuid := (case when v_candidature then v->>'recruiter_id' else coalesce(v->>'receiver_id', v->>'athlete_id') end)::uuid;
begin
  if public.choix_refuse(v_de, v_vers, v_candidature) then
    raise exception 'Cette personne n''accepte pas de nouveaux messages' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke execute on function public.respecter_choix_contact() from public, anon, authenticated;

create trigger messages_choix_contact before insert or update of sender_id, receiver_id on public.messages
  for each row execute function public.respecter_choix_contact();
create trigger proposals_choix_contact before insert or update of recruiter_id, athlete_id on public.proposals
  for each row execute function public.respecter_choix_contact();
create trigger appointments_choix_contact before insert or update of recruiter_id, athlete_id on public.appointments
  for each row execute function public.respecter_choix_contact();
create trigger applications_choix_contact before insert or update of recruiter_id, athlete_id on public.applications
  for each row execute function public.respecter_choix_contact();
