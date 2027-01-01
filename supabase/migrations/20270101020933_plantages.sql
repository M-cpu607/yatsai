-- Savoir quand l'application plante.
--
-- Chaque téléphone envoie un rapport sans nom ni compte (src/plantages.js).
-- Le même problème, dans la même version, ne fait qu'une ligne : on compte
-- les fois. Les nouveaux plantages s'ajoutent à l'e-mail de 9 h ou de 18 h,
-- une seule fois chacun.

create table public.plantages (
  id uuid primary key default gen_random_uuid(),
  empreinte text not null unique,
  genre text not null check (genre in ('ecran', 'erreur', 'publication', 'fermeture')),
  message text not null,
  pile text not null,
  ecran text not null,
  version text not null,
  appareil text not null,
  fois int not null default 1,
  premiere_le timestamptz not null default now(),
  derniere_le timestamptz not null default now(),
  regle_le timestamptz
);
comment on table public.plantages is 'Rapports de plantage anonymes, effacés 90 jours après le dernier. Le texte vient des téléphones : ne jamais lui faire confiance.';
alter table public.plantages enable row level security;
revoke all on public.plantages from anon, authenticated;
grant select, update (regle_le) on public.plantages to authenticated;
create policy "L'administrateur lit les plantages" on public.plantages for select to authenticated using ((select public.is_admin()));
create policy "L'administrateur les classe" on public.plantages for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Ouverte à tous : l'application peut planter avant la connexion. Au plus
-- cent problèmes nouveaux par jour, pour qu'un plaisantin ne noie pas la liste.
create function public.signaler_plantage(p jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_genre text := p->>'genre';
  v_message text := left(coalesce(p->>'message', ''), 400);
  v_pile text := left(coalesce(p->>'pile', ''), 2000);
  v_ecran text := left(coalesce(p->>'ecran', ''), 60);
  v_version text := left(coalesce(p->>'version', ''), 40);
  v_appareil text := left(coalesce(p->>'appareil', ''), 60);
  v_empreinte text;
begin
  if v_genre is null or v_genre not in ('ecran', 'erreur', 'publication', 'fermeture') then return; end if;
  v_empreinte := md5(jsonb_build_array(v_genre, v_version, v_message, split_part(v_pile, E'\n', 1),
    case when v_genre = 'fermeture' then v_ecran end)::text);
  update public.plantages set fois = fois + 1, derniere_le = now(), appareil = v_appareil where empreinte = v_empreinte;
  if found or (select count(*) from public.plantages where premiere_le > now() - interval '1 day') >= 100 then return; end if;
  insert into public.plantages (empreinte, genre, message, pile, ecran, version, appareil)
    values (v_empreinte, v_genre, v_message, v_pile, v_ecran, v_version, v_appareil)
    on conflict (empreinte) do update set fois = public.plantages.fois + 1, derniere_le = now();
end;
$$;
revoke execute on function public.signaler_plantage(jsonb) from public;
grant execute on function public.signaler_plantage(jsonb) to anon, authenticated;

create or replace function public.moderation_en_attente()
returns jsonb language sql stable security definer set search_path = '' as $$
  with s as (select * from public.signalements_en_attente()),
  v as (select created_at from public.videos where needs_review and masquee_le is null),
  c as (select distinct on (recruiter_id) created_at, status from public.certification_requests order by recruiter_id, created_at desc),
  n as (select count(*) as nb from public.profiles p where p.level_proof_status = 'pending'
         and not exists (select 1 from public.joueurs_club j where j.joueur_id = p.id)),
  -- Seulement ceux que le dernier e-mail n'annonçait pas.
  b as (select premiere_le from public.plantages where regle_le is null
         and premiere_le > (select envoyee_le from public.alertes_moderation))
  select jsonb_build_object(
    'signalements', (select count(*) from s),
    'urgents', (select coalesce(jsonb_agg(cible), '[]'::jsonb) from s where urgent),
    'videos', (select count(*) from v),
    'recruteurs', (select count(*) from c where status = 'pending'),
    'niveaux', (select nb from n),
    'plantages', (select count(*) from b),
    'total', (select count(*) from s) + (select count(*) from v) + (select count(*) from c where status = 'pending') + (select nb from n) + (select count(*) from b),
    'dernier', greatest((select max(dernier) from s), (select max(created_at) from v), (select max(created_at) from c where status = 'pending'), (select max(premiere_le) from b)))
$$;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    perform cron.schedule('menage-plantages', '47 3 * * *', $q$delete from public.plantages where derniere_le < now() - interval '90 days'$q$);
  end if;
end $$;
