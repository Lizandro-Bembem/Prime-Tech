-- =====================================================================
-- Prime Tech — esquema principal
-- Usuários, administradores, produtos, categorias, imagens, carrinhos,
-- notificações, agendamentos, preferências, inscrições push, permutas.
-- =====================================================================

create extension if not exists unaccent with schema extensions;

-- ---------- Tipos ----------
create type public.user_role as enum ('customer', 'admin');
create type public.stock_status as enum ('in_stock', 'low_stock', 'out_of_stock', 'on_order');
create type public.schedule_type as enum ('once', 'daily', 'weekly', 'interval');
create type public.notification_status as enum ('scheduled', 'paused', 'completed', 'cancelled');
create type public.notification_topic as enum ('promocoes', 'novidades', 'avisos');
create type public.trade_status as enum ('new', 'contacted', 'closed');

-- ---------- Utilitário: updated_at ----------
create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- =====================================================================
-- PERFIS (usuários e administradores)
-- =====================================================================
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  full_name text,
  email text,
  phone text,
  role public.user_role not null default 'customer',
  is_primary_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[a-z0-9_.]{3,30}$'),
  constraint profiles_full_name_len check (full_name is null or char_length(full_name) <= 120),
  constraint profiles_phone_format check (phone is null or phone ~ '^[0-9]{10,15}$'),
  constraint profiles_primary_is_admin check (not is_primary_admin or role = 'admin')
);
create unique index profiles_username_key on public.profiles (lower(username));
create unique index profiles_email_key on public.profiles (lower(email));
-- No máximo UM administrador principal
create unique index profiles_single_primary on public.profiles (is_primary_admin) where is_primary_admin;
create index profiles_role_idx on public.profiles (role);

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Cria o perfil automaticamente quando um usuário é criado no Supabase Auth.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_username text;
  v_phone text;
begin
  v_username := lower(coalesce(new.raw_user_meta_data ->> 'username', ''));
  if v_username !~ '^[a-z0-9_.]{3,30}$'
     or exists (select 1 from public.profiles p where lower(p.username) = v_username) then
    v_username := left(regexp_replace(lower(split_part(coalesce(new.email, 'cliente'), '@', 1)), '[^a-z0-9_.]', '', 'g'), 20);
    if char_length(v_username) < 3 then v_username := 'cliente'; end if;
    v_username := v_username || '_' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;

  v_phone := regexp_replace(coalesce(new.raw_user_meta_data ->> 'phone', ''), '[^0-9]', '', 'g');
  if v_phone !~ '^[0-9]{10,15}$' then v_phone := null; end if;

  insert into public.profiles (id, username, full_name, email, phone)
  values (
    new.id,
    v_username,
    nullif(left(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 120), ''),
    new.email,
    v_phone
  );

  insert into public.notification_preferences (user_id) values (new.id)
  on conflict do nothing;

  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Mantém o e-mail do perfil sincronizado com o Auth.
create or replace function public.handle_user_email_change()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = new.email where id = new.id;
  end if;
  return new;
end $$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.handle_user_email_change();

-- Impede que clientes (anon/authenticated) alterem papéis ou e-mail diretamente.
-- Mudanças de privilégio só acontecem pelo backend (service_role).
create or replace function public.protect_profile_privileges()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') then
    if new.role is distinct from old.role
       or new.is_primary_admin is distinct from old.is_primary_admin
       or new.email is distinct from old.email
       or new.id is distinct from old.id then
      raise exception 'Alteração de privilégios não permitida' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;

create trigger profiles_protect_privileges before update on public.profiles
  for each row execute function public.protect_profile_privileges();

-- Garante que a plataforma nunca fique sem administrador
-- e que o administrador principal não perca o acesso.
create or replace function public.ensure_admin_remains()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.is_primary_admin and new.role <> 'admin' then
    raise exception 'O administrador principal não pode perder o acesso administrativo' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.profiles where role = 'admin') then
    raise exception 'A plataforma precisa ter pelo menos um administrador' using errcode = 'P0001';
  end if;
  return null;
end $$;

create constraint trigger profiles_ensure_admin_remains
  after update of role or delete on public.profiles
  deferrable initially immediate
  for each row
  when (old.role = 'admin')
  execute function public.ensure_admin_remains();

-- Funções auxiliares de permissão (usadas pelo RLS)
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_primary_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and is_primary_admin);
$$;

-- =====================================================================
-- CONFIGURAÇÕES DA LOJA (linha única, editável no painel)
-- =====================================================================
create table public.store_settings (
  id smallint primary key default 1 check (id = 1),
  store_name text not null default 'Prime Tech',
  tagline text,
  whatsapp_number text check (whatsapp_number is null or whatsapp_number ~ '^[0-9]{10,15}$'),
  whatsapp_link text,
  instagram_handle text,
  address text,
  address_reference text,
  city text,
  opening_hours text,
  contact_email text,
  about text,
  logo_url text,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);
create trigger store_settings_touch before update on public.store_settings
  for each row execute function public.touch_updated_at();

-- Dados reais publicados no Instagram oficial (@primetech.ssa).
-- Número de WhatsApp, horário e e-mail ficam em branco para o administrador preencher.
insert into public.store_settings
  (id, store_name, tagline, whatsapp_link, instagram_handle, address, address_reference, city, about)
values (
  1,
  'Prime Tech',
  'Acessórios • Tecnologia',
  'https://wa.me/message/WTMZX7RGGERII1',
  'primetech.ssa',
  'Av. Engenheiro Raymundo Carlos Nery – Cajazeiras X',
  'Rótula da Feirinha, em cima da Eita Bixo',
  'Salvador – BA',
  'Qualidade + preço justo. Proteja e personalize seu celular. Atendimento local e pedidos pelo WhatsApp.'
);

-- =====================================================================
-- CATÁLOGO
-- =====================================================================
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 2 and 60),
  description text,
  icon text not null default 'box',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

insert into public.categories (slug, name, icon, sort_order, description) values
  ('celulares',       'Celulares',        'phone',     1, 'Smartphones lacrados com garantia.'),
  ('fones-de-ouvido', 'Fones de ouvido',  'headphones',2, 'Fones com fio, bluetooth e headsets.'),
  ('caixas-de-som',   'Caixas de som',    'speaker',   3, 'Caixas de som bluetooth e portáteis.'),
  ('carregadores',    'Carregadores',     'charger',   4, 'Carregadores, fontes, cabos e power banks.'),
  ('smartwatches',    'Smartwatches',     'watch',     5, 'Relógios inteligentes e pulseiras.'),
  ('acessorios',      'Acessórios',       'case',      6, 'Capas, películas e acessórios para celular.'),
  ('outros',          'Outros',           'box',       7, 'Outros equipamentos tecnológicos.');

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 140),
  name text not null check (char_length(name) between 2 and 120),
  brand text check (brand is null or char_length(brand) <= 60),
  model text check (model is null or char_length(model) <= 80),
  category_id uuid references public.categories (id) on delete set null,
  description text check (description is null or char_length(description) <= 5000),
  price numeric(10, 2) not null check (price >= 0),
  compare_at_price numeric(10, 2) check (compare_at_price is null or compare_at_price >= 0),
  stock_status public.stock_status not null default 'in_stock',
  specs jsonb not null default '[]'::jsonb check (jsonb_typeof(specs) = 'array'),
  additional_info text check (additional_info is null or char_length(additional_info) <= 3000),
  featured boolean not null default false,
  active boolean not null default true,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_idx on public.products (category_id);
create index products_featured_idx on public.products (featured) where featured;
create index products_created_idx on public.products (created_at desc);
create index products_price_idx on public.products (price);
create trigger products_touch before update on public.products
  for each row execute function public.touch_updated_at();

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  storage_path text,
  url text not null,
  alt text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, sort_order);

-- Busca por nome, marca, modelo ou categoria (sem acentos, sem diferenciar maiúsculas).
-- SECURITY INVOKER: respeita o RLS de quem chama.
create or replace function public.search_products(
  p_query text default null,
  p_category text default null,
  p_only_available boolean default false
)
returns setof public.products
language sql stable security invoker set search_path = '' as $$
  select p.*
  from public.products p
  left join public.categories c on c.id = p.category_id
  where (p_category is null or p_category = '' or c.slug = p_category)
    and (not p_only_available or p.stock_status in ('in_stock', 'low_stock', 'on_order'))
    and (
      p_query is null or btrim(p_query) = ''
      or extensions.unaccent(lower(concat_ws(' ', p.name, p.brand, p.model, c.name)))
         like '%' || extensions.unaccent(lower(btrim(p_query))) || '%'
    );
$$;

-- =====================================================================
-- CARRINHO
-- =====================================================================
create table public.cart_items (
  user_id uuid not null references public.profiles (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  quantity int not null check (quantity between 1 and 99),
  updated_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create trigger cart_items_touch before update on public.cart_items
  for each row execute function public.touch_updated_at();

-- =====================================================================
-- NOTIFICAÇÕES, AGENDAMENTOS E HISTÓRICO
-- =====================================================================
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 80),
  body text not null check (char_length(body) between 2 and 300),
  image_url text,
  link_url text not null default '/notificacoes' check (link_url ~ '^/'),
  topic public.notification_topic not null default 'promocoes',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger notifications_touch before update on public.notifications
  for each row execute function public.touch_updated_at();

create table public.notification_schedules (
  notification_id uuid primary key references public.notifications (id) on delete cascade,
  schedule_type public.schedule_type not null,
  start_date date not null,
  send_time time not null,
  weekdays smallint[] check (weekdays is null or weekdays <@ array[0,1,2,3,4,5,6]::smallint[]),
  interval_days int check (interval_days is null or interval_days between 1 and 365),
  end_date date,
  timezone text not null default 'America/Bahia',
  status public.notification_status not null default 'scheduled',
  next_run_at timestamptz,
  last_run_at timestamptz,
  run_count int not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now(),
  constraint schedules_weekly_needs_days check (schedule_type <> 'weekly' or cardinality(weekdays) > 0),
  constraint schedules_interval_needs_days check (schedule_type <> 'interval' or interval_days is not null),
  constraint schedules_end_after_start check (end_date is null or end_date >= start_date)
);
create index notification_schedules_due_idx on public.notification_schedules (next_run_at)
  where status = 'scheduled';
create trigger notification_schedules_touch before update on public.notification_schedules
  for each row execute function public.touch_updated_at();

-- Histórico de envios (visível para os clientes na página de notificações)
create table public.notification_dispatches (
  id uuid primary key default gen_random_uuid(),
  notification_id uuid references public.notifications (id) on delete set null,
  title text not null,
  body text not null,
  image_url text,
  link_url text,
  topic public.notification_topic not null,
  sent_at timestamptz not null default now(),
  recipients int not null default 0,
  delivered int not null default 0,
  failed int not null default 0
);
create index notification_dispatches_sent_idx on public.notification_dispatches (sent_at desc);

-- Inscrições Web Push por dispositivo (podem ser anônimas)
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_id uuid references public.profiles (id) on delete set null,
  topics public.notification_topic[] not null default array['promocoes','novidades','avisos']::public.notification_topic[],
  user_agent text,
  failure_count int not null default 0,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- Preferências de notificação por conta
create table public.notification_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  push_enabled boolean not null default true,
  topics public.notification_topic[] not null default array['promocoes','novidades','avisos']::public.notification_topic[],
  updated_at timestamptz not null default now()
);
create trigger notification_preferences_touch before update on public.notification_preferences
  for each row execute function public.touch_updated_at();

-- Reserva notificações vencidas para envio (evita envio duplicado em execuções concorrentes).
create or replace function public.claim_due_notifications(p_limit int default 20)
returns setof public.notification_schedules
language sql volatile security definer set search_path = '' as $$
  update public.notification_schedules s
     set locked_until = now() + interval '5 minutes'
   where s.notification_id in (
     select notification_id from public.notification_schedules
      where status = 'scheduled'
        and next_run_at is not null
        and next_run_at <= now()
        and (locked_until is null or locked_until < now())
      order by next_run_at
      limit p_limit
      for update skip locked
   )
  returning s.*;
$$;

-- Destinatários de um tópico, respeitando as preferências da conta.
create or replace function public.push_targets(p_topic public.notification_topic)
returns table (id uuid, endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.endpoint, s.p256dh, s.auth
    from public.push_subscriptions s
    left join public.notification_preferences np on np.user_id = s.user_id
   where p_topic = any (s.topics)
     and (s.user_id is null or np.user_id is null or (np.push_enabled and p_topic = any (np.topics)));
$$;

-- =====================================================================
-- PERMUTAS
-- =====================================================================
create table public.trade_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null,
  name text not null check (char_length(name) between 2 and 120),
  phone text check (phone is null or phone ~ '^[0-9]{10,15}$'),
  product text not null check (char_length(product) between 2 and 120),
  brand_model text not null check (char_length(brand_model) between 2 and 120),
  condition text not null check (condition in ('novo', 'seminovo', 'bom', 'regular', 'com_defeito')),
  description text check (description is null or char_length(description) <= 2000),
  desired_product text check (desired_product is null or char_length(desired_product) <= 160),
  photo_urls text[] not null default '{}' check (cardinality(photo_urls) <= 5),
  status public.trade_status not null default 'new',
  created_at timestamptz not null default now()
);
create index trade_requests_created_idx on public.trade_requests (created_at desc);

-- =====================================================================
-- AUDITORIA ADMINISTRATIVA
-- =====================================================================
create table public.admin_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  target_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index admin_audit_log_created_idx on public.admin_audit_log (created_at desc);
