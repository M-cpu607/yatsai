-- Plus d'esport : Yatsai est fait pour le sport de terrain.
-- Ses trois postes partent avec lui. Si une vidéo ou un profil s'en servait,
-- la clé étrangère refuserait la suppression.
delete from public.sports where id = 'esport';
