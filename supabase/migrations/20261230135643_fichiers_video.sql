-- Les miniatures (JPEG) étaient refusées par l'espace « videos », qui
-- n'acceptait que des vidéos : aucune n'a jamais été enregistrée.
update storage.buckets
   set allowed_mime_types = array_append(allowed_mime_types, 'image/jpeg')
 where id = 'videos' and not ('image/jpeg' = any (allowed_mime_types));

-- Une vidéo retirée par la modération disparaissait de l'application, mais
-- son fichier restait accessible par son lien.
create policy "Videos admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'videos' and (select public.is_admin()));
