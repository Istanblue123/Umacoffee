-- Uma Kopi: skema database Supabase. Jalankan sekali di SQL Editor.
create table if not exists public.docs (
  col text not null, id text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (col, id)
);
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  role text not null default 'viewer' check (role in ('owner','contributor','viewer'))
);
create or replace function public.myrole() returns text
language sql stable security definer set search_path = public as
$$ select coalesce((select role from public.profiles where id = auth.uid()), 'anon') $$;

alter table public.docs enable row level security;
alter table public.profiles enable row level security;

drop policy if exists docs_read_public on public.docs;
drop policy if exists docs_read_private on public.docs;
drop policy if exists docs_ins on public.docs;
drop policy if exists docs_upd on public.docs;
drop policy if exists docs_del on public.docs;
drop policy if exists prof_self on public.profiles;
drop policy if exists prof_owner on public.profiles;

-- Siapa saja (termasuk buyer tanpa login) boleh MEMBACA data publik katalog.
create policy docs_read_public on public.docs for select
  using (col in ('farmers','batches','meta'));
-- Data internal hanya untuk akun owner dan contributor.
create policy docs_read_private on public.docs for select to authenticated
  using (col in ('pfarmers','fin','pay','admins','log') and public.myrole() in ('owner','contributor'));
-- Menulis: owner dan contributor. Daftar admin hanya owner. Log hanya bisa ditambah (tidak bisa diubah/dihapus) oleh contributor.
create policy docs_ins on public.docs for insert to authenticated
  with check (public.myrole() in ('owner','contributor') and (col <> 'admins' or public.myrole() = 'owner'));
create policy docs_upd on public.docs for update to authenticated
  using (public.myrole() in ('owner','contributor') and (col not in ('admins','log') or public.myrole() = 'owner'))
  with check (public.myrole() in ('owner','contributor') and (col not in ('admins','log') or public.myrole() = 'owner'));
create policy docs_del on public.docs for delete to authenticated
  using (public.myrole() in ('owner','contributor') and (col not in ('admins','log') or public.myrole() = 'owner'));

create policy prof_self on public.profiles for select to authenticated using (id = auth.uid());
create policy prof_owner on public.profiles for all to authenticated
  using (public.myrole() = 'owner') with check (public.myrole() = 'owner');

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as
$$ begin insert into public.profiles (id, email, role) values (new.id, lower(new.email), 'viewer') on conflict do nothing; return new; end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
insert into public.profiles (id, email, role) select id, lower(email), 'viewer' from auth.users on conflict do nothing;

-- Pembaruan langsung antar perangkat.
do $$ begin alter publication supabase_realtime add table public.docs; exception when duplicate_object then null; end $$;
