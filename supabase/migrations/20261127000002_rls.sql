-- =====================================================================
-- Prime Tech — Row Level Security
-- Regra geral: leitura pública só do que é público (catálogo, configurações,
-- histórico de notificações). Cada usuário acessa apenas os próprios dados.
-- Escritas administrativas exigem is_admin(). Mudanças de privilégio só via
-- backend (service_role), que ignora RLS e é usado apenas no servidor.
-- =====================================================================

alter table public.profiles                 enable row level security;
alter table public.store_settings           enable row level security;
alter table public.categories               enable row level security;
alter table public.products                 enable row level security;
alter table public.product_images           enable row level security;
alter table public.cart_items               enable row level security;
alter table public.notifications            enable row level security;
alter table public.notification_schedules   enable row level security;
alter table public.notification_dispatches  enable row level security;
alter table public.push_subscriptions       enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.trade_requests           enable row level security;
alter table public.admin_audit_log          enable row level security;

-- ---------- profiles ----------
create policy "profiles: ler o próprio perfil" on public.profiles
  for select to authenticated using (id = auth.uid());
create policy "profiles: admins leem todos" on public.profiles
  for select to authenticated using (public.is_admin());
create policy "profiles: atualizar o próprio perfil" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Só estas colunas podem ser alteradas pelo próprio usuário.
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (username, full_name, phone) on public.profiles to authenticated;

-- ---------- store_settings ----------
create policy "settings: leitura pública" on public.store_settings
  for select to anon, authenticated using (true);
create policy "settings: admins editam" on public.store_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
revoke insert, delete on public.store_settings from anon, authenticated;

-- ---------- categories ----------
create policy "categories: leitura pública" on public.categories
  for select to anon, authenticated using (true);
create policy "categories: admins inserem" on public.categories
  for insert to authenticated with check (public.is_admin());
create policy "categories: admins editam" on public.categories
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "categories: admins excluem" on public.categories
  for delete to authenticated using (public.is_admin());

-- ---------- products ----------
create policy "products: leitura pública dos ativos" on public.products
  for select to anon, authenticated using (active or public.is_admin());
create policy "products: admins inserem" on public.products
  for insert to authenticated with check (public.is_admin());
create policy "products: admins editam" on public.products
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "products: admins excluem" on public.products
  for delete to authenticated using (public.is_admin());

-- ---------- product_images ----------
create policy "images: leitura pública" on public.product_images
  for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id));
create policy "images: admins inserem" on public.product_images
  for insert to authenticated with check (public.is_admin());
create policy "images: admins editam" on public.product_images
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "images: admins excluem" on public.product_images
  for delete to authenticated using (public.is_admin());

-- ---------- cart_items ----------
create policy "cart: dono lê" on public.cart_items
  for select to authenticated using (user_id = auth.uid());
create policy "cart: dono insere" on public.cart_items
  for insert to authenticated with check (user_id = auth.uid());
create policy "cart: dono altera" on public.cart_items
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "cart: dono remove" on public.cart_items
  for delete to authenticated using (user_id = auth.uid());
revoke all on public.cart_items from anon;

-- ---------- notifications / schedules (somente administradores) ----------
create policy "notifications: admins" on public.notifications
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "schedules: admins" on public.notification_schedules
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.notifications, public.notification_schedules from anon;

-- ---------- notification_dispatches (histórico público, escrita só backend) ----------
create policy "dispatches: leitura pública" on public.notification_dispatches
  for select to anon, authenticated using (true);
create policy "dispatches: admins excluem" on public.notification_dispatches
  for delete to authenticated using (public.is_admin());
revoke insert, update on public.notification_dispatches from anon, authenticated;

-- ---------- push_subscriptions (somente backend; dono pode ver os seus) ----------
create policy "push: dono lê" on public.push_subscriptions
  for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on public.push_subscriptions from anon, authenticated;
revoke all on public.push_subscriptions from anon;

-- ---------- notification_preferences ----------
create policy "prefs: dono lê" on public.notification_preferences
  for select to authenticated using (user_id = auth.uid());
create policy "prefs: dono insere" on public.notification_preferences
  for insert to authenticated with check (user_id = auth.uid());
create policy "prefs: dono altera" on public.notification_preferences
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.notification_preferences from anon;

-- ---------- trade_requests (criação via backend validado) ----------
create policy "trades: dono lê" on public.trade_requests
  for select to authenticated using (user_id = auth.uid());
create policy "trades: admins leem" on public.trade_requests
  for select to authenticated using (public.is_admin());
create policy "trades: admins atualizam" on public.trade_requests
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "trades: admins excluem" on public.trade_requests
  for delete to authenticated using (public.is_admin());
revoke insert on public.trade_requests from anon, authenticated;
revoke all on public.trade_requests from anon;

-- ---------- admin_audit_log ----------
create policy "audit: admins leem" on public.admin_audit_log
  for select to authenticated using (public.is_admin());
revoke insert, update, delete on public.admin_audit_log from anon, authenticated;
revoke all on public.admin_audit_log from anon;

-- ---------- Funções internas: nunca expostas ao cliente ----------
revoke execute on function public.claim_due_notifications(int) from public, anon, authenticated;
revoke execute on function public.push_targets(public.notification_topic) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.handle_user_email_change() from public, anon, authenticated;
revoke execute on function public.ensure_admin_remains() from public, anon, authenticated;
grant execute on function public.claim_due_notifications(int) to service_role;
grant execute on function public.push_targets(public.notification_topic) to service_role;
