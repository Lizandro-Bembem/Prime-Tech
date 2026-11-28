-- Para remover/substituir arquivos pela API do Storage, o Supabase exige também
-- permissão de SELECT em storage.objects (não basta a de DELETE).
create policy "storage: admins leem imagens da loja" on storage.objects
  for select to authenticated
  using (bucket_id in ('product-images', 'notification-images', 'branding', 'trade-photos') and public.is_admin());

create policy "storage: cliente lê as próprias fotos de permuta" on storage.objects
  for select to authenticated
  using (bucket_id = 'trade-photos' and (storage.foldername(name))[1] = auth.uid()::text);
