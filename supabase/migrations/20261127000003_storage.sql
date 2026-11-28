-- =====================================================================
-- Prime Tech — Storage (imagens)
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('product-images',      'product-images',      true, 5242880, array['image/jpeg','image/png','image/webp','image/avif']),
  ('notification-images', 'notification-images', true, 2097152, array['image/jpeg','image/png','image/webp']),
  ('branding',            'branding',            true, 2097152, array['image/png','image/webp','image/svg+xml','image/jpeg']),
  ('trade-photos',        'trade-photos',        true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

-- Imagens administrativas: somente administradores enviam, alteram ou removem.
create policy "storage: admins enviam imagens da loja" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('product-images', 'notification-images', 'branding') and public.is_admin());
create policy "storage: admins alteram imagens da loja" on storage.objects
  for update to authenticated
  using (bucket_id in ('product-images', 'notification-images', 'branding') and public.is_admin());
create policy "storage: admins removem imagens da loja" on storage.objects
  for delete to authenticated
  using (bucket_id in ('product-images', 'notification-images', 'branding', 'trade-photos') and public.is_admin());

-- Fotos de permuta: usuário autenticado envia apenas para a própria pasta (<uid>/arquivo).
create policy "storage: cliente envia fotos de permuta" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'trade-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "storage: cliente remove as próprias fotos de permuta" on storage.objects
  for delete to authenticated
  using (bucket_id = 'trade-photos' and (storage.foldername(name))[1] = auth.uid()::text);
