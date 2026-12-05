-- Studio Calendario - schema completo para um projeto Supabase novo.
-- Execute todo este arquivo em SQL Editor > New query.

create extension if not exists "pgcrypto";

create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  color text not null default '#7568e8',
  initials text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete cascade,
  title text not null,
  scheduled_date date not null,
  scheduled_time time not null default '12:00',
  channel text not null default 'Instagram',
  format text not null default 'Imagem',
  status text not null default 'brainstorm'
    check (status in ('brainstorm', 'esboco', 'lineart', 'finalizacao', 'revisao', 'aprovado')),
  caption text not null default '',
  priority text not null default 'media'
    check (priority in ('baixa', 'media', 'alta')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.versions (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  number integer not null check (number > 0),
  label text not null,
  note text not null default '',
  preview_path text,
  preview_url text,
  created_at timestamptz not null default now(),
  unique(post_id, number),
  check (preview_path is not null or preview_url is not null)
);

create index if not exists clients_user_id_idx on public.clients(user_id);
create index if not exists posts_user_date_idx on public.posts(user_id, scheduled_date);
create index if not exists posts_client_id_idx on public.posts(client_id);
create index if not exists versions_post_id_idx on public.versions(post_id);

create or replace function public.set_updated_at()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists posts_set_updated_at on public.posts;
create trigger posts_set_updated_at
before update on public.posts
for each row execute function public.set_updated_at();

alter table public.clients enable row level security;
alter table public.posts enable row level security;
alter table public.versions enable row level security;

drop policy if exists "clients_owner_all" on public.clients;
create policy "clients_owner_all" on public.clients
for all to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "posts_owner_all" on public.posts;
create policy "posts_owner_all" on public.posts
for all to authenticated
using ((select auth.uid()) = user_id)
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.clients c
    where c.id = client_id and c.user_id = (select auth.uid())
  )
);

drop policy if exists "versions_owner_select" on public.versions;
create policy "versions_owner_select" on public.versions
for select to authenticated
using (exists (
  select 1 from public.posts p
  where p.id = post_id and p.user_id = (select auth.uid())
));

drop policy if exists "versions_owner_insert" on public.versions;
create policy "versions_owner_insert" on public.versions
for insert to authenticated
with check (exists (
  select 1 from public.posts p
  where p.id = post_id and p.user_id = (select auth.uid())
));

drop policy if exists "versions_owner_update" on public.versions;
create policy "versions_owner_update" on public.versions
for update to authenticated
using (exists (
  select 1 from public.posts p
  where p.id = post_id and p.user_id = (select auth.uid())
));

drop policy if exists "versions_owner_delete" on public.versions;
create policy "versions_owner_delete" on public.versions
for delete to authenticated
using (exists (
  select 1 from public.posts p
  where p.id = post_id and p.user_id = (select auth.uid())
));

-- Bucket privado. O backend cria links assinados de uma hora para os previews.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'previews', 'previews', false, 8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- As politicas abaixo permitem uma futura migracao para upload direto autenticado.
-- O primeiro diretorio do arquivo deve ser o UUID do usuario.
drop policy if exists "preview_owner_select" on storage.objects;
create policy "preview_owner_select" on storage.objects
for select to authenticated
using (bucket_id = 'previews' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "preview_owner_insert" on storage.objects;
create policy "preview_owner_insert" on storage.objects
for insert to authenticated
with check (bucket_id = 'previews' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "preview_owner_update" on storage.objects;
create policy "preview_owner_update" on storage.objects
for update to authenticated
using (bucket_id = 'previews' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "preview_owner_delete" on storage.objects;
create policy "preview_owner_delete" on storage.objects
for delete to authenticated
using (bucket_id = 'previews' and (storage.foldername(name))[1] = (select auth.uid())::text);
