-- PINK ORDER: chạy toàn bộ script này trong Supabase SQL Editor.
-- Tắt đăng ký công khai (Authentication > Settings) và tự tạo tài khoản admin trong Dashboard.

create extension if not exists pgcrypto;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  main_text text not null,
  sub_text text default '',
  ink_color text not null,
  mix_color text not null default 'Không mix màu',
  trim boolean not null default false,
  paper_color text not null,
  due_date date not null,
  notes text default '',
  created_at timestamptz not null default now(),
  completed boolean not null default false,
  main_word_count integer not null default 0,
  main_price integer not null default 0,
  trim_price integer not null default 0,
  rush_price integer not null default 0,
  total_price integer not null default 0
);

create table if not exists public.shop_settings (
  id integer primary key check (id = 1),
  qr_url text,
  updated_at timestamptz not null default now()
);
insert into public.shop_settings (id) values (1) on conflict (id) do nothing;

-- Giá được tính lại ở database, không tin giá do trình duyệt gửi lên.
create or replace function public.calculate_order_price()
returns trigger
language plpgsql
as $$
declare
  words integer;
  base_price integer;
  trim_fee integer;
  rush_fee integer := 0;
  days_left integer;
  hours_left numeric;
  deadline timestamptz;
begin
  words := case
    when length(trim(coalesce(new.main_text,''))) = 0 then 0
    else cardinality(regexp_split_to_array(trim(new.main_text), E'\\s+'))
  end;

  if words = 1 then base_price := 9000;
  elsif words = 2 then base_price := 25000;
  elsif words = 3 then base_price := 30000;
  elsif words > 3 then base_price := 30000 + (words - 3) * 4000;
  else base_price := 0;
  end if;

  trim_fee := case when new.trim then 5000 else 0 end;
  days_left := new.due_date - (now() at time zone 'Asia/Ho_Chi_Minh')::date;

  if days_left < 0 then
    raise exception 'Ngày hoàn không được ở quá khứ';
  elsif days_left = 0 then
    deadline := (new.due_date + 1)::timestamp at time zone 'Asia/Ho_Chi_Minh';
    hours_left := extract(epoch from (deadline - now())) / 3600.0;
    if hours_left >= 18 then rush_fee := 20000;
    elsif hours_left >= 12 then rush_fee := 22000;
    elsif hours_left >= 6 then rush_fee := 25000;
    elsif hours_left >= 4 then rush_fee := 27000;
    else rush_fee := 30000;
    end if;
  elsif days_left = 1 then rush_fee := 15000;
  elsif days_left = 2 then rush_fee := 10000;
  elsif days_left = 3 then rush_fee := 8000;
  elsif days_left = 4 then rush_fee := 5000;
  elsif days_left = 5 then rush_fee := 3000;
  elsif days_left = 6 then rush_fee := 2000;
  else rush_fee := 0;
  end if;

  new.main_word_count := words;
  new.main_price := base_price;
  new.trim_price := trim_fee;
  new.rush_price := rush_fee;
  new.total_price := base_price + trim_fee + rush_fee;
  return new;
end;
$$;

drop trigger if exists trg_calculate_order_price on public.orders;
create trigger trg_calculate_order_price
before insert on public.orders
for each row execute function public.calculate_order_price();

alter table public.orders enable row level security;
alter table public.shop_settings enable row level security;

-- Khách chỉ được gửi đơn; không có quyền đọc danh sách đơn.
drop policy if exists "Public can submit orders" on public.orders;
create policy "Public can submit orders" on public.orders
for insert to anon, authenticated with check (
  length(trim(customer_name)) > 0 and length(trim(main_text)) > 0
);

-- Tài khoản đã đăng nhập (admin) được xem và cập nhật đơn.
drop policy if exists "Admin can read orders" on public.orders;
create policy "Admin can read orders" on public.orders
for select to authenticated using (true);
drop policy if exists "Admin can update orders" on public.orders;
create policy "Admin can update orders" on public.orders
for update to authenticated using (true) with check (true);

-- QR có thể được đọc công khai; chỉ admin đã đăng nhập được cập nhật.
drop policy if exists "Public can read shop settings" on public.shop_settings;
create policy "Public can read shop settings" on public.shop_settings
for select to anon, authenticated using (true);
drop policy if exists "Admin can update shop settings" on public.shop_settings;
create policy "Admin can update shop settings" on public.shop_settings
for update to authenticated using (true) with check (true);
drop policy if exists "Admin can insert shop settings" on public.shop_settings;
create policy "Admin can insert shop settings" on public.shop_settings
for insert to authenticated with check (true);

-- Tạo bucket ảnh QR. Ảnh được công khai để khách xem, upload chỉ dành cho admin.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('shop-assets','shop-assets',true,5242880,array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set public=true, file_size_limit=5242880;

drop policy if exists "Public can view shop assets" on storage.objects;
create policy "Public can view shop assets" on storage.objects
for select to anon, authenticated using (bucket_id = 'shop-assets');
drop policy if exists "Admin can upload shop assets" on storage.objects;
create policy "Admin can upload shop assets" on storage.objects
for insert to authenticated with check (bucket_id = 'shop-assets');
drop policy if exists "Admin can update shop assets" on storage.objects;
create policy "Admin can update shop assets" on storage.objects
for update to authenticated using (bucket_id = 'shop-assets') with check (bucket_id = 'shop-assets');
drop policy if exists "Admin can delete shop assets" on storage.objects;
create policy "Admin can delete shop assets" on storage.objects
for delete to authenticated using (bucket_id = 'shop-assets');
