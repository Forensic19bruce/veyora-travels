-- VEYORA additive feature upgrade. Review and apply in Supabase SQL Editor.
-- Does not alter or replace existing public website pages or existing rows.

-- Expand document metadata and accepted file types. Keep private bucket and 5 MB cap.
alter table public.documents add column if not exists category text;
alter table public.documents add column if not exists review_status text not null default 'uploaded';
alter table public.documents add column if not exists admin_note text;
alter table public.documents add column if not exists reviewed_at timestamptz;
alter table public.documents add column if not exists reviewed_by uuid references auth.users(id);
alter table public.documents drop constraint if exists documents_review_status_check;
alter table public.documents add constraint documents_review_status_check check (review_status in ('uploaded','verified','rejected','needs_replacement'));
alter table public.documents drop constraint if exists documents_mime_type_check;
alter table public.documents add constraint documents_mime_type_check
  check (mime_type in ('application/pdf','image/jpeg','image/png','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document'));
update storage.buckets set public=false, file_size_limit=5242880,
  allowed_mime_types=array['application/pdf','image/jpeg','image/png','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document']
where id='customer-documents';

-- Additive opportunity details and configurable Veyora review fee (minor currency units).
alter table public.opportunities add column if not exists description text;
alter table public.opportunities add column if not exists eligibility text;
alter table public.opportunities add column if not exists qualifications text;
alter table public.opportunities add column if not exists benefits text;
alter table public.opportunities add column if not exists funding_details text;
alter table public.opportunities add column if not exists required_documents text[] not null default '{}';
alter table public.opportunities add column if not exists application_instructions text;
alter table public.opportunities add column if not exists review_fee_amount integer not null default 0 check (review_fee_amount >= 0);
alter table public.opportunities add column if not exists review_fee_currency text not null default 'KES';
alter table public.opportunities add column if not exists featured boolean not null default false;

-- Preserve existing statuses while adding the requested customer journey states.
alter table public.applications drop constraint if exists applications_status_check;
alter table public.applications add column if not exists payment_status text not null default 'not_required';
alter table public.applications add column if not exists review_fee_amount integer not null default 0 check (review_fee_amount >= 0);
alter table public.applications add column if not exists review_fee_currency text not null default 'KES';
alter table public.applications add column if not exists admin_notes text;
alter table public.applications add column if not exists assigned_to uuid references auth.users(id);
alter table public.applications add column if not exists client_consent_at timestamptz;
alter table public.applications add constraint applications_status_check check (status in (
  'draft','payment_pending','paid_awaiting_review','under_review','documents_required',
  'approved_for_next_stage','forwarded_to_partner','under_external_review','successful',
  'unsuccessful','completed','submitted','awaiting_customer','withdrawn'
));
alter table public.applications drop constraint if exists applications_payment_status_check;
alter table public.applications add constraint applications_payment_status_check check (payment_status in ('not_required','pending','paid','failed','refunded'));

-- Provider-neutral payment ledger. No application can be marked paid by the browser.
create table if not exists public.application_payments (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('mpesa','card','other')),
  provider_reference text unique,
  amount integer not null check (amount > 0),
  currency text not null default 'KES',
  status text not null default 'pending' check (status in ('pending','verified','failed','reversed')),
  provider_payload jsonb,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.application_payments enable row level security;
revoke all on public.application_payments from anon, authenticated;
grant select on public.application_payments to authenticated;
-- No INSERT/UPDATE/DELETE grants are given to browser clients; provider callbacks must use a trusted server context.
drop policy if exists "payment_read_owner_or_admin" on public.application_payments;
create policy "payment_read_owner_or_admin" on public.application_payments for select to authenticated
  using (user_id=(select auth.uid()) or ((select auth.jwt())->'app_metadata'->>'role')='admin');

-- Application review queue is strictly paid-only. Payment confirmation is service-role/provider callback work.
create index if not exists applications_review_queue_idx on public.applications(payment_status,status,created_at desc);
create index if not exists application_payments_application_idx on public.application_payments(application_id,created_at desc);
create index if not exists documents_application_review_idx on public.documents(application_id,review_status,created_at desc);

-- Admin-only document review metadata updates; clients cannot alter review decisions.
drop policy if exists "documents_admin_review_update" on public.documents;
create policy "documents_admin_review_update" on public.documents for update to authenticated
  using (((select auth.jwt())->'app_metadata'->>'role')='admin')
  with check (((select auth.jwt())->'app_metadata'->>'role')='admin');
grant update (review_status,admin_note,reviewed_at,reviewed_by) on public.documents to authenticated;

-- IMPORTANT: do not configure any payment provider callback to trust browser-submitted payment status.
-- Only a verified provider callback using a server-side secret may update payment ledger and application status.

-- Expand directory taxonomy while retaining all existing category values.
alter table public.opportunities drop constraint if exists opportunities_category_check;
alter table public.opportunities add constraint opportunities_category_check check (category in (
  'employment','scholarship','study','training','internship','fellowship','exchange',
  'tourism','volunteer','conference','other'
));

-- Customer application submission: snapshot the exact fee configured on the published opportunity.
-- Customers may create only pending-fee or zero-fee applications; payment fields cannot be updated by them.
drop policy if exists "applications_insert_owner" on public.applications;
create policy "applications_insert_owner" on public.applications
for insert to authenticated
with check (
  user_id = (select auth.uid())
  and client_consent_at is not null
  and exists (
    select 1 from public.opportunities o
    where o.id = opportunity_id
      and o.status = 'published'
      and o.verification_status <> 'expired'
      and (o.deadline is null or o.deadline >= current_date)
      and review_fee_amount = coalesce(o.review_fee_amount,0)
      and review_fee_currency = coalesce(o.review_fee_currency,'KES')
      and (
        (coalesce(o.review_fee_amount,0) > 0 and status = 'payment_pending' and payment_status = 'pending')
        or (coalesce(o.review_fee_amount,0) = 0 and status = 'paid_awaiting_review' and payment_status = 'not_required')
      )
  )
);

-- Allow customers to withdraw only their own not-yet-reviewed applications.
drop policy if exists "applications_update_admin_or_withdraw_owner" on public.applications;
create policy "applications_update_admin_or_withdraw_owner" on public.applications
for update to authenticated
using (
  ((select auth.jwt())->'app_metadata'->>'role')='admin'
  or ((select auth.uid())=user_id and status in ('submitted','payment_pending'))
)
with check (
  ((select auth.jwt())->'app_metadata'->>'role')='admin'
  or ((select auth.uid())=user_id and status='withdrawn')
);

-- Auditable application status timeline. This supports in-portal notifications without
-- exposing email/SMS provider credentials or pretending outbound notifications are configured.
create table if not exists public.application_status_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  old_status text,
  new_status text not null,
  changed_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
alter table public.application_status_events enable row level security;
revoke all on public.application_status_events from anon, authenticated;
grant select on public.application_status_events to authenticated;
drop policy if exists "application_status_events_read_owner_admin" on public.application_status_events;
create policy "application_status_events_read_owner_admin" on public.application_status_events
for select to authenticated using (
  user_id=(select auth.uid()) or ((select auth.jwt())->'app_metadata'->>'role')='admin'
);

create or replace function public.record_application_status_event()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if new.status is distinct from old.status then
    insert into public.application_status_events(application_id,user_id,old_status,new_status,changed_by)
    values(new.id,new.user_id,old.status,new.status,auth.uid());
  end if;
  return new;
end;
$$;
drop trigger if exists applications_status_event_trigger on public.applications;
create trigger applications_status_event_trigger
after update of status on public.applications
for each row execute function public.record_application_status_event();
revoke all on function public.record_application_status_event() from public, anon, authenticated;
