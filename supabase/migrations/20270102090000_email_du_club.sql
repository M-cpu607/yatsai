-- PAS ENCORE EN PRODUCTION : attend une confirmation dans Supabase.
-- Codes envoyés par e-mail : prouver son adresse de club, et changer
-- l'adresse de son compte. Les e-mails partent de la fonction Edge codes-email.

-- ── Ce que tous les codes partagent ──
alter table public.envois_code_parental rename to envois_codes;
alter table public.envois_codes rename column enfant to compte;
alter index public.envois_code_parental_date rename to envois_codes_date;

create function public.tirer_code()
returns text language sql volatile set search_path = '' as $$
  -- gen_random_uuid vient du générateur sûr ; octets 0-5, sans bits fixes.
  select lpad((((get_byte(a, 0)::bigint << 40) + (get_byte(a, 1)::bigint << 32) + (get_byte(a, 2)::bigint << 24)
    + (get_byte(a, 3)::bigint << 16) + (get_byte(a, 4)::bigint << 8) + get_byte(a, 5)::bigint) % 1000000)::text, 6, '0')
    from (select uuid_send(gen_random_uuid()) as a) x
$$;
revoke execute on function public.tirer_code() from public, anon, authenticated;

-- Compte l'envoi, ou refuse s'il y en a trop.
create function public.noter_envoi_code(p_compte uuid, p_email text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_hachee text := encode(sha256(convert_to(public.adresse_normale(p_email), 'utf8')), 'hex');
begin
  -- Un envoi à la fois, pour que les limites tiennent même en rafale.
  perform pg_advisory_xact_lock(hashtext('code_parental'));
  delete from public.envois_codes where envoye_le < now() - interval '2 days';
  if exists (select 1 from public.envois_codes where compte = p_compte and envoye_le > now() - interval '60 seconds') then
    raise exception using errcode = 'P0001', message = 'Un code vient de partir. Attends une minute avant d''en demander un autre.';
  end if;
  if (select count(*) from public.envois_codes where compte = p_compte and envoye_le > now() - interval '1 day') >= 5
     or (select count(*) from public.envois_codes where adresse_hachee = v_hachee and envoye_le > now() - interval '1 day') >= 3 then
    raise exception using errcode = 'P0001', message = 'Trop de codes demandés aujourd''hui. Réessaie demain.';
  end if;
  -- Brevo gratuit : 300 e-mails par jour, partagés avec les mots de passe.
  if (select count(*) from public.envois_codes where envoye_le > now() - interval '1 day') >= 150 then
    raise exception using errcode = 'P0001', message = 'Trop de demandes en ce moment. Réessaie demain.';
  end if;
  insert into public.envois_codes (compte, adresse_hachee) values (p_compte, v_hachee);
end $$;
revoke execute on function public.noter_envoi_code(uuid, text) from public, anon, authenticated;

create or replace function public.preparer_code_parental(p_enfant uuid, p_nom text, p_email text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_nom text := btrim(regexp_replace(coalesce(p_nom, ''), '\s+', ' ', 'g'));
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_normale text := public.adresse_normale(v_email);
  v_code text := public.tirer_code();
  v_profil record;
begin
  if not public.sans_accord_parental(p_enfant) then
    raise exception using errcode = 'P0001', message = 'Ce compte n''a pas besoin d''accord parental.';
  end if;
  if length(v_nom) not between 2 and 120 then
    raise exception using errcode = 'P0001', message = 'Indique le nom de ton parent.';
  end if;
  if not public.adresse_valide(v_email) then
    raise exception using errcode = 'P0001', message = 'Cette adresse e-mail n''est pas valide.';
  end if;

  -- Son adresse à lui, celle d'un autre mineur inscrit, ou une adresse qui a
  -- déjà servi pour cinq enfants : un seul message, pour ne rien révéler.
  if exists (select 1 from auth.users u where u.id = p_enfant and public.adresse_normale(u.email) = v_normale)
     or exists (select 1 from auth.users u join public.profiles p on p.id = u.id
                 where u.email in (v_email, v_normale) and p.birthdate > current_date - interval '18 years')
     or (select count(*) from public.parental_consents c
          where public.adresse_normale(c.parent_email) = v_normale and c.granted_at is not null) >= 5 then
    raise exception using errcode = 'P0001', message = 'Cette adresse ne peut pas être celle de ton parent. Indique la sienne.';
  end if;

  perform public.noter_envoi_code(p_enfant, v_email);
  insert into public.parental_consents as c
      (child_id, parent_name, parent_email, code_hache, code_expire_le, code_essais, code_envoye_le)
    values (p_enfant, v_nom, v_email, public.hacher_code_parental(p_enfant, v_code), now() + interval '7 days', 0, now())
  on conflict (child_id) do update
    set parent_name = excluded.parent_name, parent_email = excluded.parent_email, requested_at = now(),
        code_hache = excluded.code_hache, code_expire_le = excluded.code_expire_le,
        code_essais = 0, code_envoye_le = now();

  select split_part(btrim(p.full_name), ' ', 1) as prenom,
         extract(year from age(current_date, p.birthdate))::int as age
    into v_profil from public.profiles p where p.id = p_enfant;
  return jsonb_build_object(
    'code', v_code,
    -- Des lettres seulement : ce prénom part dans l'e-mail d'un inconnu.
    'prenom', left(regexp_replace(coalesce(v_profil.prenom, ''), '[^[:alpha:]''’-]', '', 'g'), 30),
    'age', v_profil.age);
end $$;

create or replace function public.annuler_code_parental(p_enfant uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.envois_codes where id = (select max(id) from public.envois_codes where compte = p_enfant);
  update public.parental_consents
     set code_hache = null, code_expire_le = null, code_envoye_le = null
   where child_id = p_enfant and granted_at is null;
end $$;

create function public.adresse_valide(p_email text)
returns boolean language sql immutable set search_path = '' as $$
  select length(p_email) <= 254 and p_email ~ '^[^@\s<>",;]+@[^@\s<>",;]+\.[^@\s<>",;]+$'
$$;
revoke execute on function public.adresse_valide(text) from public, anon, authenticated;

-- ── Les clubs dont on connaît l'adresse ──
-- « Football Club de Nantes » et « FC Nantes » : même club.
create function public.cle_club(p_nom text)
returns text language plpgsql immutable set search_path = '' as $$
declare
  k text := ' ' || regexp_replace(public.search_key(coalesce(p_nom, '')), '[^a-z0-9]+', ' ', 'g') || ' ';
begin
  k := replace(replace(replace(k, ' football club ', ' fc '), ' athletic club ', ' ac '), ' racing club ', ' rc ');
  k := replace(replace(replace(k, ' association sportive ', ' as '), ' union sportive ', ' us '), ' sporting club ', ' sc ');
  k := regexp_replace(k, '\m(de|du|des|d|la|le|les|l|et)\M', ' ', 'g');
  return btrim(regexp_replace(k, ' +', ' ', 'g'));
end $$;
revoke execute on function public.cle_club(text) from public, anon, authenticated;

create table public.domaines_clubs (
  domaine text primary key check (domaine ~ '^[a-z0-9.-]+\.[a-z]{2,}$'),
  club text not null,
  cles text[] not null check (cardinality(cles) > 0)
);
alter table public.domaines_clubs enable row level security;
revoke all on public.domaines_clubs from anon, authenticated;

-- Fabriqué par outils/organisations/domaines.py : vus sur le site du club.
insert into public.domaines_clubs (domaine, club, cles)
select d, split_part(n, '|', 1), (select array_agg(distinct public.cle_club(x)) from unnest(string_to_array(n, '|')) x)
  from (values
    ('abrugby.fr', 'Aviron Bayonnais|Aviron bayonnais rugby pro'),
    ('ac-ajaccio.corsica', 'Athletic club ajaccien'),
    ('ada-basket.com', 'Abeille des Aydes Blois Basket'),
    ('agen-rugby.com', 'SU Agen|Sporting Union Agen Lot-et-Garonne'),
    ('alljurabasket.fr', 'ALL Jura Basket'),
    ('alm-evreux-basket.com', 'ALM Évreux Basket'),
    ('amiensfootball.com', 'Amiens SC'),
    ('angers-sco.fr', 'Angers SCO'),
    ('aragodesete.fr', 'Arago de Sète'),
    ('asbh.net', 'AS Béziers Hérault|Association sportive de Béziers Hérault'),
    ('ascannesvolley.com', 'Association sportive de Cannes Volley-Ball|Association sportive de Cannes'),
    ('asm-rugby.com', 'ASM Clermont Auvergne'),
    ('asmonaco.basketball', 'Association sportive de Monaco'),
    ('asmonaco.com', 'AS Monaco|AS Monaco FC'),
    ('asmonacobasket.mc', 'AS Monaco Basket|Association sportive de Monaco'),
    ('asse.fr', 'AS Saint-Étienne|ASSE'),
    ('basket-landes.com', 'Basket Landes'),
    ('bcmbasket.com', 'BCM Gravelines-Dunkerque|Basket Club Maritime Gravelines Dunkerque Grand Littoral'),
    ('beziers-angels.com', 'Béziers Volley'),
    ('blma.fr', 'Basket Lattes Montpellier Agglomération'),
    ('bo-pb.com', 'Biarritz olympique Pays basque'),
    ('cabrive-rugby.com', 'CA Brive|Club athlétique Brive Corrèze Limousin'),
    ('cesson-handball.com', 'Cesson Rennes Métropole Handball'),
    ('challans-basket.com', 'Vendée Challans Basket'),
    ('champagne-basket.fr', 'Champagne Basket'),
    ('cholet-basket.com', 'Cholet Basket'),
    ('chorale-roanne.com', 'Chorale Roanne Basket'),
    ('clermontfoot.com', 'Clermont Foot 63'),
    ('colomiers-rugby.com', 'Colomiers Rugby'),
    ('cthb.fr', 'Chambray Touraine Handball'),
    ('cvb52.com', 'Chaumont Volley-Ball 52'),
    ('dfco.fr', 'Dijon FCO'),
    ('dijon-metropole-handball.com', 'Dijon Métropole Handball'),
    ('elan-bearnais.fr', 'Élan béarnais Pau-Lacq-Orthez'),
    ('elanchalon.com', 'Élan sportif chalonnais'),
    ('esbf.fr', 'ES Besançon Féminin'),
    ('essm-basket.fr', 'ESSM Le Portel|Étoile sportive Saint-Michel Le Portel Côte d''Opale'),
    ('estac.fr', 'ES Troyes AC|ESTAC'),
    ('fc-annecy.fr', 'Football Club d''Annecy'),
    ('fcgrugby.com', 'FC Grenoble Rugby|Football Club de Grenoble|Football Club de Grenoble rugby'),
    ('fclorient.bzh', 'FC Lorient'),
    ('fcmetz.com', 'FC Metz'),
    ('fcnantes.com', 'Football Club de Nantes'),
    ('fcsochaux.fr', 'Football Club Sochaux-Montbéliard'),
    ('fenix-toulouse.fr', 'Fenix Toulouse Handball'),
    ('gf38.fr', 'Grenoble Foot 38'),
    ('girondins.com', 'Girondins de Bordeaux'),
    ('hac-foot.com', 'Le Havre AC'),
    ('hac.football', 'Le Havre AC'),
    ('hand-ivry.org', 'US Ivry Handball|Union sportive d''Ivry Handball'),
    ('handball-plandecuques.fr', 'Handball Plan-de-Cuques'),
    ('hbc-st-amand.com', 'Saint-Amand Handball'),
    ('hbcnantes.com', 'Handball Club de Nantes'),
    ('htv-basket.fr', 'Hyères Toulon Var Basket'),
    ('issyparishand.fr', 'Paris 92'),
    ('istreshandball.com', 'Istres Provence Handball'),
    ('jdadijon.com', 'JDA Dijon|Jeanne d''Arc Dijon Bourgogne|Jeanne d''Arc Dijon Handball'),
    ('jlbourg-basket.com', 'JL Bourg Basket'),
    ('ldlcasvel.com', 'LDLC ASVEL|ASVEL Lyon-Villeurbanne|LDLC ASVEL Féminin'),
    ('lecannetvolley.fr', 'Virtus Le Cannet'),
    ('lemansfc.fr', 'Le Mans Football Club'),
    ('lh-handball.fr', 'Limoges Handball'),
    ('losc.fr', 'Lille OSC|LOSC'),
    ('lourugby.fr', 'LOU Rugby|Lyon olympique universitaire|Lyon olympique universitaire rugby'),
    ('metz-handball.com', 'Metz Handball'),
    ('metz-handball.fr', 'Metz Handball'),
    ('mhscfoot.com', 'Montpellier Hérault SC'),
    ('mhscvolley.com', 'Montpellier HSC Volley'),
    ('montpellier-rugby.com', 'Montpellier Hérault Rugby'),
    ('montpellierhandball.com', 'Montpellier Handball'),
    ('msb.fr', 'Le Mans Sarthe Basket'),
    ('nanterre92.com', 'Nanterre 92'),
    ('narbonnevolley.com', 'Narbonne Volley'),
    ('neptunesvolley.com', 'Neptunes de Nantes Volley-ball'),
    ('nicevolleyball.fr', 'Nice Volley-Ball'),
    ('nissarugby.fr', 'Nissa Rugby'),
    ('ogcnice.com', 'OGC Nice'),
    ('ogcnicehandball.com', 'OGC Nice Côte d''Azur Handball'),
    ('ol.fr', 'Olympique lyonnais|OL'),
    ('om.fr', 'Olympique de Marseille|OM'),
    ('orleansloiretbasket.fr', 'Orléans Loiret Basket'),
    ('orleansloiretfoot.com', 'US Orléans|Union sportive Orléans Loiret football'),
    ('oyonnaxrugby.com', 'Oyonnax Rugby'),
    ('paris13atletico.fr', 'Paris 13 Atletico'),
    ('paris92.fr', 'Paris 92'),
    ('parisbasketball.com', 'Paris Basketball'),
    ('parisfc.fr', 'Paris FC'),
    ('parisvolley.com', 'Paris Volley'),
    ('parisvolley.fr', 'Paris Volley'),
    ('pauc-handball.com', 'Pays d''Aix Université Club handball'),
    ('pb86.fr', 'Poitiers Basket 86'),
    ('pontault-handball.com', 'Pontault-Combault Handball'),
    ('provencerugby.com', 'Provence Rugby'),
    ('psg.fr', 'Paris Saint-Germain|Paris Saint-Germain FC|Paris Saint-Germain Handball|Centre de formation du Paris Saint-Germain|PSG'),
    ('qrm.fr', 'Quevilly-Rouen Métropole|Union sportive Quevilly-Rouen Métropole'),
    ('racing92.fr', 'Racing 92|Racing 92 Women'),
    ('rclens.fr', 'RC Lens'),
    ('rcnarbonnais.fr', 'Racing Club Narbonnais'),
    ('rcstrasbourg.eu', 'RC Strasbourg Alsace|RC Strasbourg'),
    ('rcstrasbourgalsace.fr', 'RC Strasbourg Alsace|RC Strasbourg'),
    ('rctoulon.com', 'Rugby club toulonnais'),
    ('redstar.fr', 'Red Star FC'),
    ('rodezaveyronfootball.com', 'Rodez Aveyron Football'),
    ('rouenmetrobasket.com', 'Rouen Métropole Basket'),
    ('rugbyclubvannes.bzh', 'Rugby club vannetais'),
    ('sa-hb.com', 'Sélestat Alsace Handball'),
    ('sah-ph.fr', 'Saint-Amand Handball'),
    ('saint-chamond-basket.com', 'Saint-Chamond Basket'),
    ('saxvcharente.fr', 'Soyaux Angoulême XV Charente'),
    ('sb29.bzh', 'Stade brestois 29'),
    ('sc-bastia.corsica', 'SC Bastia'),
    ('section-paloise.com', 'Section paloise'),
    ('sharks-antibes.com', 'Olympique d''Antibes Juan-les-Pins'),
    ('sigstrasbourg.fr', 'SIG Strasbourg'),
    ('smcaen.fr', 'Stade Malherbe Caen'),
    ('spacerstoulouse.fr', 'Spacer''s Toulouse|Spacer''s Toulouse Volley'),
    ('sqbb.fr', 'Saint-Quentin Basket-Ball'),
    ('srvhb.com', 'Saint-Raphaël Var Handball'),
    ('stade-de-reims.com', 'Stade de Reims'),
    ('stade-lavallois.com', 'Stade Lavallois MFC'),
    ('stade.com', 'Stade français Paris|Stade français Paris rugby'),
    ('stade.fr', 'Stade français Paris rugby|Stade français Paris'),
    ('stademontoisrugby.fr', 'Stade montois rugby'),
    ('staderochelais.com', 'Stade rochelais|Stade rochelais Basket'),
    ('stadetoulousain.fr', 'Stade toulousain'),
    ('tangobourgesbasket.com', 'Tango Bourges Basket'),
    ('teamchambe.com', 'Chambéry Savoie Handball|Chambéry Savoie Mont Blanc Handball'),
    ('tmvhandball.fr', 'Toulon Métropole Var Handball'),
    ('toulousefc.com', 'Toulouse FC'),
    ('tourcoing-volley.com', 'Tourcoing Lille Métropole Volley|Tourcoing Lille Métropole Volley-Ball'),
    ('toursvolleyball.com', 'Tours Volley-Ball'),
    ('tremblayhandball.com', 'Tremblay Handball'),
    ('ubbrugby.com', 'Union Bordeaux Bègles'),
    ('usap.fr', 'USA Perpignan|USAP'),
    ('usbco.com', 'US Boulogne CO'),
    ('usc-concarneau.com', 'Union sportive concarnoise'),
    ('uschb.fr', 'US Créteil Handball|Union sportive de Créteil handball'),
    ('usdk.fr', 'Dunkerque Handball Grand Littoral'),
    ('usdrugby-landes.fr', 'US Dax Rugby Landes'),
    ('usonneversrugby.com', 'USON Nevers Rugby'),
    ('va-fc.com', 'Valenciennes FC'),
    ('vnvb.fr', 'Vandœuvre Nancy Volley-Ball'),
    ('volleymulhousealsace.fr', 'Volley Mulhouse Alsace'),
    ('vrdr.fr', 'Valence Romans Drôme Rugby')
  ) v(d, n);

-- Le club dont cette adresse porte la fin (« @stade.psg.fr » compte aussi).
create function public.club_de_l_adresse(p_email text)
returns public.domaines_clubs language sql stable security definer set search_path = '' as $$
  select d from public.domaines_clubs d, (select split_part(lower(p_email), '@', 2) as dom) e
   where e.dom = d.domaine or right(e.dom, length(d.domaine) + 1) = '.' || d.domaine
   order by length(d.domaine) desc limit 1
$$;
revoke execute on function public.club_de_l_adresse(text) from public, anon, authenticated;

-- Une boîte que n'importe qui peut ouvrir ne prouve rien.
create function public.adresse_personnelle(p_email text)
returns boolean language sql immutable set search_path = '' as $$
  select split_part(lower(p_email), '@', 2) ~ ('^((gmail|googlemail|yahoo|ymail|rocketmail|hotmail|outlook|live|msn|icloud|me|mac|aol|gmx|web|'
    || 'proton|protonmail|pm|tutanota|tuta|zoho|yandex|mail|email|inbox|fastmail|hey|duck|mailo|laposte|orange|wanadoo|free|sfr|neuf|'
    || 'cegetel|club-internet|numericable|bbox|aliceadsl|libero|virgilio|tiscali|alice|tin|terra|telefonica|sapo|t-online|freenet|arcor|'
    || 'bluewin|skynet|telenet|btinternet|sky|comcast|verizon|att|qq|163|126|naver|rediffmail|uol|bol|ig|maktoob|menara)'
    || '\.(com|co|fr|es|it|de|pt|be|ch|eu|net|org|me|mc|lu|at|nl|uk|ie|ca|ru|ma|cn|in|br|ar|mx|com?\.[a-z]{2}|dz|tn|sn|ci|one|com\.[a-z]{2}))$')
$$;
revoke execute on function public.adresse_personnelle(text) from public, anon, authenticated;

-- ── Codes en cours, et adresses de club prouvées ──
create table public.codes_email (
  compte uuid not null references public.profiles(id) on delete cascade,
  usage text not null check (usage in ('club', 'adresse')),
  email text not null,
  code_hache text not null,
  expire_le timestamptz not null,
  essais smallint not null default 0,
  envoye_le timestamptz not null default now(),
  primary key (compte, usage)
);
alter table public.codes_email enable row level security;
revoke all on public.codes_email from anon, authenticated;

create table public.emails_club (
  recruteur_id uuid primary key references public.profiles(id) on delete cascade,
  email text not null,
  confirme_le timestamptz not null default now()
);
-- Une adresse de club ne prouve l'identité que d'une personne.
create unique index emails_club_adresse on public.emails_club (public.adresse_normale(email));
alter table public.emails_club enable row level security;
revoke all on public.emails_club from anon, authenticated;

-- Appelée par la fonction Edge codes-email, seule à voir le code.
create function public.preparer_code_email(p_compte uuid, p_usage text, p_email text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_code text := public.tirer_code();
  v_moi public.profiles;
begin
  select * into v_moi from public.profiles where id = p_compte;
  if v_moi.id is null then
    raise exception using errcode = 'P0001', message = 'Connexion requise.';
  end if;
  if not public.adresse_valide(v_email) then
    raise exception using errcode = 'P0001', message = 'Cette adresse e-mail n''est pas valide.';
  end if;
  if p_usage = 'club' then
    if not v_moi.is_recruiter or coalesce(v_moi.structure, '') not in ('club', 'federation') then
      raise exception using errcode = 'P0001', message = 'Le badge est réservé aux clubs et aux fédérations';
    end if;
    if coalesce(btrim(v_moi.organization), '') = '' then
      raise exception using errcode = 'P0001', message = 'Indique d''abord ton club, dans « Modifier mon profil ».';
    end if;
    if public.adresse_personnelle(v_email) then
      raise exception using errcode = 'P0001', message = 'C''est une adresse personnelle. Il faut celle que ton club t''a donnée.';
    end if;
    if exists (select 1 from public.emails_club e where public.adresse_normale(e.email) = public.adresse_normale(v_email) and e.recruteur_id <> p_compte) then
      raise exception using errcode = 'P0001', message = 'Cette adresse sert déjà pour un autre compte.';
    end if;
  elsif exists (select 1 from auth.users u where u.email = v_email) then
    raise exception using errcode = 'P0001', message = 'Cette adresse sert déjà pour un compte Yatsai.';
  end if;

  perform public.noter_envoi_code(p_compte, v_email);
  insert into public.codes_email (compte, usage, email, code_hache, expire_le)
    values (p_compte, p_usage, v_email, public.hacher_code_parental(p_compte, v_code), now() + interval '1 hour')
  on conflict (compte, usage) do update
    set email = excluded.email, code_hache = excluded.code_hache, expire_le = excluded.expire_le, essais = 0, envoye_le = now();
  return jsonb_build_object('code', v_code);
end $$;
revoke execute on function public.preparer_code_email(uuid, text, text) from public, anon, authenticated;
grant execute on function public.preparer_code_email(uuid, text, text) to service_role;

create function public.annuler_code_email(p_compte uuid, p_usage text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.envois_codes where id = (select max(id) from public.envois_codes where compte = p_compte);
  delete from public.codes_email where compte = p_compte and usage = p_usage;
end $$;
revoke execute on function public.annuler_code_email(uuid, text) from public, anon, authenticated;
grant execute on function public.annuler_code_email(uuid, text) to service_role;

-- { email } si le code est bon (il ne resservira pas), sinon { erreur } : une
-- exception annulerait aussi le comptage des essais.
create function public.valider_code_email(p_compte uuid, p_usage text, p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v public.codes_email;
begin
  select * into v from public.codes_email where compte = p_compte and usage = p_usage for update;
  if v.compte is null or v.expire_le < now() then
    return jsonb_build_object('erreur', 'Ce code n''est plus valable. Demandes-en un nouveau.');
  end if;
  if v.essais >= 5 then
    return jsonb_build_object('erreur', 'Trop d''essais. Demande un nouveau code.');
  end if;
  if v.code_hache <> public.hacher_code_parental(p_compte, coalesce(p_code, '')) then
    update public.codes_email set essais = essais + 1 where compte = p_compte and usage = p_usage;
    return jsonb_build_object('erreur', case when v.essais = 4
      then 'Trop d''essais. Demande un nouveau code.' else 'Ce n''est pas le bon code. Regarde bien l''e-mail.' end);
  end if;
  delete from public.codes_email where compte = p_compte and usage = p_usage;
  return jsonb_build_object('email', v.email);
end $$;
revoke execute on function public.valider_code_email(uuid, text, text) from public, anon, authenticated;
grant execute on function public.valider_code_email(uuid, text, text) to service_role;

-- Où j'en suis : revenir de sa boîte mail peut avoir fermé l'application.
create function public.mes_codes_email()
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'email_club', (select email from public.emails_club where recruteur_id = (select auth.uid())),
    'en_cours', (select coalesce(jsonb_object_agg(usage, jsonb_build_object('email', email,
        'secondes', extract(epoch from now() - envoye_le)::int)), '{}'::jsonb)
      from public.codes_email where compte = (select auth.uid()) and expire_le > now()))
$$;
revoke execute on function public.mes_codes_email() from public, anon;
grant execute on function public.mes_codes_email() to authenticated;

-- ── Le badge ──
create function public.appliquer_badge(p_recruteur uuid, p_oui boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set verified = p_oui where id = p_recruteur;
  update public.profiles p
     set level_proof_status = case when p_oui then 'approved' else 'pending' end
    from public.joueurs_club j join public.profiles r on r.id = j.recruteur_id
   where p.id = j.joueur_id and j.recruteur_id = p_recruteur
     and (not p_oui or j.club = r.organization);
end $$;
revoke execute on function public.appliquer_badge(uuid, boolean) from public, anon, authenticated;

create or replace function public.decider_certification(p_demande uuid, p_accepter boolean)
returns void language plpgsql security definer set search_path = '' as $$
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
  if p_accepter and not exists (
    select 1 from public.profiles where id = v_recruteur and structure in ('club', 'federation')
  ) then
    raise exception 'Le badge est réservé aux clubs et aux fédérations';
  end if;
  perform public.appliquer_badge(v_recruteur, p_accepter);
end $$;

-- L'adresse est prouvée. Le badge suit tout seul si elle est celle du club
-- inscrit sur le profil ; sinon une demande part à la modération. Le badge
-- ouvre l'échange avec des mineurs : au moindre doute, un humain décide.
create function public.valider_email_club(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_moi public.profiles;
  v_code jsonb;
  v_sur boolean;
begin
  select * into v_moi from public.profiles where id = (select auth.uid()) for update;
  if v_moi.id is null then
    raise exception using errcode = 'P0001', message = 'Connexion requise.';
  end if;
  if not v_moi.is_recruiter or coalesce(v_moi.structure, '') not in ('club', 'federation') then
    raise exception using errcode = 'P0001', message = 'Le badge est réservé aux clubs et aux fédérations';
  end if;
  v_code := public.valider_code_email(v_moi.id, 'club', p_code);
  if v_code ? 'erreur' then return v_code; end if;
  begin
    insert into public.emails_club (recruteur_id, email) values (v_moi.id, v_code->>'email')
    on conflict (recruteur_id) do update set email = excluded.email, confirme_le = now();
  exception when unique_violation then
    return jsonb_build_object('erreur', 'Cette adresse sert déjà pour un autre compte.');
  end;
  if v_moi.verified then return jsonb_build_object('verifie', true); end if;

  v_sur := coalesce(public.cle_club(v_moi.organization) = any ((public.club_de_l_adresse(v_code->>'email')).cles), false)
    and coalesce(v_moi.birthdate <= current_date - interval '18 years', false)
    and not public.est_suspendu(v_moi.id)
    -- Badge déjà refusé ou retiré : c'est à un humain de revenir dessus.
    and not exists (select 1 from public.certification_requests where recruiter_id = v_moi.id and status = 'rejected');
  if v_sur then
    update public.certification_requests set status = 'approved', decided_at = now(), admin_notes = 'e-mail du club'
     where recruiter_id = v_moi.id and status = 'pending';
    if not found then
      insert into public.certification_requests (recruiter_id, status, decided_at, admin_notes)
      values (v_moi.id, 'approved', now(), 'e-mail du club');
    end if;
    perform public.appliquer_badge(v_moi.id, true);
  else
    insert into public.certification_requests (recruiter_id, status) values (v_moi.id, 'pending')
    on conflict (recruiter_id) where status = 'pending' do nothing;
  end if;
  return jsonb_build_object('verifie', v_sur);
end $$;
revoke execute on function public.valider_email_club(text) from public, anon;
grant execute on function public.valider_email_club(text) to authenticated;

-- La modération voit l'adresse de club prouvée, et ce qu'on en sait.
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
          'email_club', e.email, 'club_connu', (public.club_de_l_adresse(e.email)).club,
          'profil', jsonb_build_object('id', p.id, 'full_name', p.full_name, 'avatar_url', p.avatar_url,
            'organization', p.organization, 'structure', p.structure, 'sport', p.sport, 'city', p.city, 'is_recruiter', p.is_recruiter,
            'verified', coalesce(p.verified, false))) as d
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
