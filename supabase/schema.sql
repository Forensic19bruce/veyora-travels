-- VEYORA TRAVELS initial Supabase schema
-- Run ONCE in the intended Veyora Supabase project after reviewing this file.
-- This is an initial bootstrap script, not an idempotent migration; do not rerun blindly.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  country text not null default 'Kenya',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  provider text not null,
  country text not null,
  category text not null check (category in ('employment','scholarship','study','training','other')),
  summary text not null,
  source_url text not null,
  deadline date,
  verification_status text not null default 'pending_verification' check (verification_status in ('verified','pending_verification','expired')),
  status text not null default 'draft' check (status in ('draft','published','closed')),
  last_checked_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  opportunity_id uuid references public.opportunities(id) on delete set null,
  reference_code text not null unique default ('VEY-' || upper(substr(encode(gen_random_bytes(6),'hex'),1,10))),
  status text not null default 'submitted' check (status in ('submitted','under_review','awaiting_customer','completed','withdrawn')),
  customer_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, opportunity_id)
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  application_id uuid references public.applications(id) on delete set null,
  file_name text not null,
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('application/pdf','image/jpeg','image/png')),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 5242880),
  created_at timestamptz not null default now()
);

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  name text not null,
  email text not null,
  topic text not null,
  message text not null check (char_length(message) between 10 and 5000),
  created_at timestamptz not null default now()
);

create index if not exists opportunities_public_idx on public.opportunities(status, verification_status, created_at desc);
create index if not exists applications_user_idx on public.applications(user_id, created_at desc);
create index if not exists documents_user_idx on public.documents(user_id, created_at desc);
create index if not exists applications_opportunity_id_idx on public.applications(opportunity_id);
create index if not exists contact_messages_user_id_idx on public.contact_messages(user_id);
create index if not exists documents_application_id_idx on public.documents(application_id);
create index if not exists opportunities_created_by_idx on public.opportunities(created_by);

alter table public.profiles enable row level security;
alter table public.opportunities enable row level security;
alter table public.applications enable row level security;
alter table public.documents enable row level security;
alter table public.contact_messages enable row level security;

-- Profiles: customers can only view and update their own profile. No role field exists here.
create policy "profiles_select_own" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "profiles_update_own" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Admin authorization uses trusted app_metadata JWT claim, never user-editable user_metadata.
create policy "opportunities_read_published_or_admin" on public.opportunities for select to anon, authenticated using (status = 'published' or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "opportunities_admin_insert" on public.opportunities for insert to authenticated with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "opportunities_admin_update" on public.opportunities for update to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin') with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "opportunities_admin_delete" on public.opportunities for delete to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

grant select on public.opportunities to anon, authenticated;
grant insert, update, delete on public.opportunities to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert on public.applications to authenticated;
grant update(status) on public.applications to authenticated;
grant select, insert, delete on public.documents to authenticated;
grant insert on public.contact_messages to authenticated;
grant select on public.contact_messages to authenticated;

create policy "applications_select_owner_or_admin" on public.applications for select to authenticated using ((select auth.uid()) = user_id or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "applications_insert_owner" on public.applications for insert to authenticated with check ((select auth.uid()) = user_id and status = 'submitted' and (opportunity_id is null or exists (select 1 from public.opportunities o where o.id = opportunity_id and o.status = 'published' and o.verification_status <> 'expired' and (o.deadline is null or o.deadline >= current_date))));
create policy "applications_update_admin_or_withdraw_owner" on public.applications for update to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin' or ((select auth.uid()) = user_id and status = 'submitted')) with check (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin' or ((select auth.uid()) = user_id and status = 'withdrawn'));

create policy "documents_select_owner_or_admin" on public.documents for select to authenticated using ((select auth.uid()) = user_id or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');
create policy "documents_insert_owner" on public.documents for insert to authenticated with check ((select auth.uid()) = user_id and (application_id is null or exists (select 1 from public.applications a where a.id = application_id and a.user_id = (select auth.uid()))));
create policy "documents_delete_owner_or_admin" on public.documents for delete to authenticated using ((select auth.uid()) = user_id or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

create policy "contact_insert_authenticated_own" on public.contact_messages for insert to authenticated with check ((select auth.uid()) is not null and user_id = (select auth.uid()));
create policy "contact_read_admin" on public.contact_messages for select to authenticated using (((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin');

-- Private document bucket. Apply a 5 MB limit and MIME allow-list.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('customer-documents','customer-documents',false,5242880,array['application/pdf','image/jpeg','image/png'])
on conflict (id) do update set public=false, file_size_limit=5242880, allowed_mime_types=array['application/pdf','image/jpeg','image/png'];

create policy "customer_documents_upload_own_folder" on storage.objects for insert to authenticated with check (bucket_id = 'customer-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "customer_documents_read_own_folder" on storage.objects for select to authenticated using (bucket_id = 'customer-documents' and ((storage.foldername(name))[1] = (select auth.uid())::text or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));
create policy "customer_documents_delete_own_folder" on storage.objects for delete to authenticated using (bucket_id = 'customer-documents' and ((storage.foldername(name))[1] = (select auth.uid())::text or ((select auth.jwt()) -> 'app_metadata' ->> 'role') = 'admin'));


-- Public contact endpoint abuse controls. Only the Edge Function's service role can access this table.
create table if not exists public.contact_rate_limits (
  id uuid primary key default gen_random_uuid(),
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists contact_rate_limits_ip_time_idx on public.contact_rate_limits(ip_hash, created_at desc);
alter table public.contact_rate_limits enable row level security;
revoke all on public.contact_rate_limits from anon, authenticated;
grant all on public.contact_rate_limits to service_role;
create policy "contact_rate_limits_service_role_only" on public.contact_rate_limits for all to service_role using (true) with check (true);

-- Customers may withdraw only their own still-submitted application. Admins may update status.
revoke update on public.applications from authenticated;
grant update(status) on public.applications to authenticated;
