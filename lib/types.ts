export type Role = "customer" | "admin";
export type StockStatus = "in_stock" | "low_stock" | "out_of_stock" | "on_order";
export type Topic = "promocoes" | "novidades" | "avisos";

export interface Profile {
  id: string;
  username: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  role: Role;
  is_primary_admin: boolean;
  created_at: string;
}

export interface StoreSettings {
  store_name: string;
  tagline: string | null;
  whatsapp_number: string | null;
  whatsapp_link: string | null;
  instagram_handle: string | null;
  address: string | null;
  address_reference: string | null;
  city: string | null;
  opening_hours: string | null;
  contact_email: string | null;
  about: string | null;
  logo_url: string | null;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  icon: string;
  sort_order: number;
}

export interface ProductImage {
  id: string;
  url: string;
  storage_path: string | null;
  alt: string | null;
  sort_order: number;
}

export interface Spec {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  model: string | null;
  category_id: string | null;
  description: string | null;
  price: number;
  compare_at_price: number | null;
  stock_status: StockStatus;
  specs: Spec[];
  additional_info: string | null;
  featured: boolean;
  active: boolean;
  created_at: string;
  updated_at: string;
  category?: Pick<Category, "id" | "slug" | "name" | "icon"> | null;
  images?: ProductImage[];
}

export interface NotificationRow {
  id: string;
  title: string;
  body: string;
  image_url: string | null;
  link_url: string;
  topic: Topic;
  created_at: string;
  schedule?: ScheduleRow | null;
}

export interface ScheduleRow {
  notification_id: string;
  schedule_type: "once" | "daily" | "weekly" | "interval";
  start_date: string;
  send_time: string;
  weekdays: number[] | null;
  interval_days: number | null;
  end_date: string | null;
  timezone: string;
  status: "scheduled" | "paused" | "completed" | "cancelled";
  next_run_at: string | null;
  last_run_at: string | null;
  run_count: number;
}

export interface Dispatch {
  id: string;
  notification_id: string | null;
  title: string;
  body: string;
  image_url: string | null;
  link_url: string | null;
  topic: Topic;
  sent_at: string;
  recipients: number;
  delivered: number;
  failed: number;
}

export type ActionResult<T = undefined> =
  | { ok: true; message?: string; data?: T }
  | { ok: false; error: string; fields?: Record<string, string> };
