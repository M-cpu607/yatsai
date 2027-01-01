-- Vérifier que les e-mails d'alerte partent, même quand rien n'attend :
-- après la saisie de la clé Brevo, et à chaque changement de clé.
-- À lancer depuis Supabase : select public.essayer_alerte();
alter table public.alertes_moderation add column essai boolean not null default false;

create function public.essayer_alerte()
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_jeton uuid := gen_random_uuid();
begin
  update public.alertes_moderation set jeton = v_jeton, demandee_le = now(), essai = true, erreur = null where unique_ligne;
  perform net.http_post(
    url := 'https://uvsxteuhqqfgbmdgabfo.supabase.co/functions/v1/alerte-moderation',
    body := jsonb_build_object('jeton', v_jeton),
    headers := '{"Content-Type": "application/json"}'::jsonb,
    timeout_milliseconds := 15000);
end;
$$;

create or replace function public.prendre_alerte(p_jeton uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  e jsonb;
  v_essai boolean;
begin
  select essai into v_essai from public.alertes_moderation where jeton = p_jeton and demandee_le > now() - interval '10 minutes' for update;
  if not found then return null; end if;
  update public.alertes_moderation set jeton = null, essai = false where unique_ligne;
  e := public.moderation_en_attente() || jsonb_build_object('essai', v_essai);
  if (e->>'total')::int = 0 and not v_essai then return null; end if;
  return e || jsonb_build_object('destinataires', (select coalesce(jsonb_agg(u.email), '[]'::jsonb)
    from public.profiles p join auth.users u on u.id = p.id where p.is_admin and u.email is not null));
end;
$$;

-- Un essai ne compte pas comme une alerte : la prochaine part à son heure.
create or replace function public.finir_alerte(p_urgents uuid[], p_erreur text default null, p_essai boolean default false)
returns void language sql security definer set search_path = '' as $$
  update public.alertes_moderation set
    erreur = left(p_erreur, 300),
    envoyee_le = case when p_erreur is null and not p_essai then now() else envoyee_le end,
    urgents = case when p_erreur is null and not p_essai then p_urgents else urgents end
  where unique_ligne
$$;
drop function public.finir_alerte(uuid[], text);

revoke execute on function public.essayer_alerte(), public.finir_alerte(uuid[], text, boolean) from public, anon, authenticated;
grant execute on function public.finir_alerte(uuid[], text, boolean) to service_role;
