-- Run once in Supabase SQL Editor. Each account can access only its own row.
create table if not exists public.friday_sync (
  user_id uuid primary key references auth.users (id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default pg_catalog.now()
);

alter table public.friday_sync enable row level security;

drop policy if exists "Friday users manage their own sync row" on public.friday_sync;
create policy "Friday users manage their own sync row"
  on public.friday_sync
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.friday_sync to authenticated;

create or replace function public.set_friday_sync_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists friday_sync_updated_at on public.friday_sync;
create trigger friday_sync_updated_at
  before update on public.friday_sync
  for each row execute function public.set_friday_sync_updated_at();
