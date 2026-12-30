create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  username text unique,
  bio text not null default '',
  avatar_path text,
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (
    username is null or username ~ '^[A-Za-z0-9_]{3,30}$'
  ),
  constraint profiles_bio_length check (char_length(bio) <= 500)
);
alter table public.profiles
  drop constraint if exists profiles_avatar_owner;
alter table public.profiles
  add constraint profiles_avatar_owner check (
    avatar_path is null or avatar_path like id::text || '/%'
  );

create table if not exists public.creative_entries (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles (id) on delete cascade,
  entry_type text not null check (entry_type in ('artwork', 'project')),
  title text not null check (char_length(trim(title)) between 2 and 100),
  description text not null default '' check (char_length(description) <= 4000),
  category text not null default 'Arts visuels' check (
    category in (
      'Dessin', 'Danse', 'Musique', 'Graphisme', 'Motion design',
      'Photographie', 'Audiovisuel', 'Mode', 'Événementiel', 'Collaboration',
      'Autre'
    )
  ),
  media_path text,
  media_type text check (
    media_type is null or media_type in (
      'image/jpeg', 'image/png', 'image/webp', 'image/gif',
      'audio/mpeg', 'audio/mp4', 'video/mp4', 'video/webm'
    )
  ),
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint creative_entries_media_owner check (
    media_path is null or media_path like creator_id::text || '/%'
  )
);
alter table public.creative_entries
  add column if not exists media_type text check (
    media_type is null or media_type in (
      'image/jpeg', 'image/png', 'image/webp', 'image/gif',
      'audio/mpeg', 'audio/mp4', 'video/mp4', 'video/webm'
    )
  );

create table if not exists public.favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  entry_id uuid not null references public.creative_entries (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, entry_id)
);

create table if not exists public.collaboration_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  entry_id uuid not null references public.creative_entries (id) on delete cascade,
  message text not null check (char_length(trim(message)) between 2 and 2000),
  status text not null default 'pending' check (
    status in ('pending', 'accepted', 'declined')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint collaboration_cannot_target_self check (requester_id <> owner_id)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  request_id uuid references public.collaboration_requests (id) on delete cascade,
  type text not null check (type in ('collaboration')),
  message text not null check (char_length(message) <= 500),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create table if not exists public.tape_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.tape_talents (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles (id) on delete set null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  display_name text not null check (char_length(trim(display_name)) between 2 and 100),
  discipline text not null,
  biography text not null default '',
  skills text[] not null default '{}',
  achievements text[] not null default '{}',
  photo_path text,
  portfolio_url text,
  social_links jsonb not null default '{}'::jsonb,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tape_projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text not null check (char_length(trim(title)) between 2 and 140),
  excerpt text not null default '',
  concept text not null default '',
  objectives text[] not null default '{}',
  discipline text not null,
  status text not null default 'upcoming'
    check (status in ('in_progress', 'upcoming', 'completed')),
  artists text[] not null default '{}',
  milestones jsonb not null default '[]'::jsonb,
  media_paths text[] not null default '{}',
  results text not null default '',
  participation_open boolean not null default false,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tape_articles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text not null check (char_length(trim(title)) between 2 and 160),
  category text not null,
  excerpt text not null default '',
  content text not null default '',
  media_paths text[] not null default '{}',
  related_url text,
  is_published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.tape_talent_applications (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 100),
  email text not null check (char_length(email) <= 254),
  discipline text not null check (char_length(trim(discipline)) between 2 and 100),
  biography text not null default '' check (char_length(biography) <= 3000),
  portfolio_url text,
  social_links jsonb not null default '{}'::jsonb,
  status text not null default 'pending'
    check (status in ('pending', 'contacted', 'accepted', 'declined')),
  created_at timestamptz not null default now()
);

create table if not exists public.tape_creative_submissions (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 100),
  email text not null check (char_length(email) <= 254),
  title text not null check (char_length(trim(title)) between 2 and 140),
  discipline text not null check (char_length(trim(discipline)) between 2 and 100),
  description text not null default '' check (char_length(description) <= 3000),
  media_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.tape_collaboration_intents (
  id uuid primary key default gen_random_uuid(),
  talent_id uuid not null references public.tape_talents (id) on delete cascade,
  requester_name text not null check (char_length(trim(requester_name)) between 2 and 100),
  requester_email text not null check (char_length(requester_email) <= 254),
  message text not null check (char_length(trim(message)) between 10 and 3000),
  status text not null default 'pending'
    check (status in ('pending', 'contacted', 'closed')),
  created_at timestamptz not null default now()
);

create or replace function public.is_tape_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.tape_admins
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_tape_admin() from public;
grant execute on function public.is_tape_admin() to authenticated;

create index if not exists creative_entries_public_feed
  on public.creative_entries (created_at desc)
  where status = 'published';
create index if not exists creative_entries_creator_date
  on public.creative_entries (creator_id, created_at desc);
create index if not exists collaboration_requests_owner_date
  on public.collaboration_requests (owner_id, created_at desc);
create index if not exists notifications_inbox
  on public.notifications (user_id, created_at desc);
create index if not exists tape_talents_public_feed
  on public.tape_talents (created_at desc) where is_published;
create index if not exists tape_projects_public_feed
  on public.tape_projects (status, created_at desc) where is_published;
create index if not exists tape_articles_public_feed
  on public.tape_articles (published_at desc) where is_published;
create index if not exists tape_applications_inbox
  on public.tape_talent_applications (created_at desc);
create index if not exists tape_collaboration_inbox
  on public.tape_collaboration_intents (talent_id, created_at desc);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, username)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      ''
    ),
    case
      when coalesce(new.raw_user_meta_data ->> 'username', '') ~ '^[A-Za-z0-9_]{3,30}$'
        then new.raw_user_meta_data ->> 'username'
      else null
    end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create or replace function public.notify_collaboration_request()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, actor_id, request_id, type, message)
  values (
    new.owner_id,
    new.requester_id,
    new.id,
    'collaboration',
    'Une nouvelle demande de collaboration vous attend.'
  );
  return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
before update on public.profiles
for each row execute function public.touch_updated_at();

drop trigger if exists creative_entries_touch_updated_at on public.creative_entries;
create trigger creative_entries_touch_updated_at
before update on public.creative_entries
for each row execute function public.touch_updated_at();

drop trigger if exists collaboration_requests_touch_updated_at on public.collaboration_requests;
create trigger collaboration_requests_touch_updated_at
before update on public.collaboration_requests
for each row execute function public.touch_updated_at();

drop trigger if exists tape_talents_touch_updated_at on public.tape_talents;
create trigger tape_talents_touch_updated_at
before update on public.tape_talents
for each row execute function public.touch_updated_at();

drop trigger if exists tape_projects_touch_updated_at on public.tape_projects;
create trigger tape_projects_touch_updated_at
before update on public.tape_projects
for each row execute function public.touch_updated_at();

drop trigger if exists tape_articles_touch_updated_at on public.tape_articles;
create trigger tape_articles_touch_updated_at
before update on public.tape_articles
for each row execute function public.touch_updated_at();

drop trigger if exists create_profile_after_signup on auth.users;
create trigger create_profile_after_signup
after insert on auth.users
for each row execute function public.create_profile_for_new_user();

drop trigger if exists collaboration_request_notification on public.collaboration_requests;
create trigger collaboration_request_notification
after insert on public.collaboration_requests
for each row execute function public.notify_collaboration_request();

alter table public.profiles enable row level security;
alter table public.creative_entries enable row level security;
alter table public.favorites enable row level security;
alter table public.collaboration_requests enable row level security;
alter table public.notifications enable row level security;
alter table public.tape_admins enable row level security;
alter table public.tape_talents enable row level security;
alter table public.tape_projects enable row level security;
alter table public.tape_articles enable row level security;
alter table public.tape_talent_applications enable row level security;
alter table public.tape_creative_submissions enable row level security;
alter table public.tape_collaboration_intents enable row level security;

drop policy if exists "Public profiles and own profile are visible" on public.profiles;
create policy "Public profiles and own profile are visible"
on public.profiles for select to anon, authenticated
using (is_public or id = (select auth.uid()));

drop policy if exists "Users create their own profile" on public.profiles;
create policy "Users create their own profile"
on public.profiles for insert to authenticated
with check (id = (select auth.uid()));

drop policy if exists "Users update their own profile" on public.profiles;
create policy "Users update their own profile"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

drop policy if exists "Published creations and own drafts are visible" on public.creative_entries;
create policy "Published creations and own drafts are visible"
on public.creative_entries for select to anon, authenticated
using (status = 'published' or creator_id = (select auth.uid()));

drop policy if exists "Creators add their own creations" on public.creative_entries;
create policy "Creators add their own creations"
on public.creative_entries for insert to authenticated
with check (creator_id = (select auth.uid()));

drop policy if exists "Creators update their own creations" on public.creative_entries;
create policy "Creators update their own creations"
on public.creative_entries for update to authenticated
using (creator_id = (select auth.uid()))
with check (creator_id = (select auth.uid()));

drop policy if exists "Creators delete their own creations" on public.creative_entries;
create policy "Creators delete their own creations"
on public.creative_entries for delete to authenticated
using (creator_id = (select auth.uid()));

drop policy if exists "Users view their own favorites" on public.favorites;
create policy "Users view their own favorites"
on public.favorites for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "Users favorite published creations" on public.favorites;
create policy "Users favorite published creations"
on public.favorites for insert to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.creative_entries
    where id = entry_id and status = 'published'
  )
);

drop policy if exists "Users remove their own favorites" on public.favorites;
create policy "Users remove their own favorites"
on public.favorites for delete to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "Participants view collaboration requests" on public.collaboration_requests;
create policy "Participants view collaboration requests"
on public.collaboration_requests for select to authenticated
using (
  requester_id = (select auth.uid()) or owner_id = (select auth.uid())
);

drop policy if exists "Members request collaborations for published creations" on public.collaboration_requests;
create policy "Members request collaborations for published creations"
on public.collaboration_requests for insert to authenticated
with check (
  requester_id = (select auth.uid())
  and requester_id <> owner_id
  and exists (
    select 1 from public.creative_entries
    where id = entry_id and creator_id = owner_id and status = 'published'
  )
);

drop policy if exists "Creation owners update collaboration status" on public.collaboration_requests;
create policy "Creation owners update collaboration status"
on public.collaboration_requests for update to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

drop policy if exists "Members view their own notifications" on public.notifications;
create policy "Members view their own notifications"
on public.notifications for select to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "Members mark their own notifications as read" on public.notifications;
create policy "Members mark their own notifications as read"
on public.notifications for update to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists "Public and administrator talent directory" on public.tape_talents;
create policy "Public and administrator talent directory"
on public.tape_talents for select to anon, authenticated
using (is_published or (select public.is_tape_admin()));

drop policy if exists "Administrators manage talents" on public.tape_talents;
create policy "Administrators manage talents"
on public.tape_talents for all to authenticated
using ((select public.is_tape_admin()))
with check ((select public.is_tape_admin()));

drop policy if exists "Public and administrator projects" on public.tape_projects;
create policy "Public and administrator projects"
on public.tape_projects for select to anon, authenticated
using (is_published or (select public.is_tape_admin()));

drop policy if exists "Administrators manage projects" on public.tape_projects;
create policy "Administrators manage projects"
on public.tape_projects for all to authenticated
using ((select public.is_tape_admin()))
with check ((select public.is_tape_admin()));

drop policy if exists "Public and administrator articles" on public.tape_articles;
create policy "Public and administrator articles"
on public.tape_articles for select to anon, authenticated
using (is_published or (select public.is_tape_admin()));

drop policy if exists "Administrators manage articles" on public.tape_articles;
create policy "Administrators manage articles"
on public.tape_articles for all to authenticated
using ((select public.is_tape_admin()))
with check ((select public.is_tape_admin()));

drop policy if exists "Administrators manage all creative entries" on public.creative_entries;
create policy "Administrators manage all creative entries"
on public.creative_entries for all to authenticated
using ((select public.is_tape_admin()))
with check ((select public.is_tape_admin()));

drop policy if exists "Anyone submits a talent application" on public.tape_talent_applications;
create policy "Anyone submits a talent application"
on public.tape_talent_applications for insert to anon, authenticated
with check (status = 'pending');

drop policy if exists "Administrators review talent applications" on public.tape_talent_applications;
create policy "Administrators review talent applications"
on public.tape_talent_applications for select to authenticated
using ((select public.is_tape_admin()));

drop policy if exists "Administrators update talent applications" on public.tape_talent_applications;
create policy "Administrators update talent applications"
on public.tape_talent_applications for update to authenticated
using ((select public.is_tape_admin()))
with check ((select public.is_tape_admin()));

drop policy if exists "Administrators delete talent applications" on public.tape_talent_applications;
create policy "Administrators delete talent applications"
on public.tape_talent_applications for delete to authenticated
using ((select public.is_tape_admin()));

drop policy if exists "Anyone submits a creative proposal" on public.tape_creative_submissions;
create policy "Anyone submits a creative proposal"
on public.tape_creative_submissions for insert to anon, authenticated
with check (true);

drop policy if exists "Administrators review creative proposals" on public.tape_creative_submissions;
create policy "Administrators review creative proposals"
on public.tape_creative_submissions for select to authenticated
using ((select public.is_tape_admin()));

drop policy if exists "Administrators delete creative proposals" on public.tape_creative_submissions;
create policy "Administrators delete creative proposals"
on public.tape_creative_submissions for delete to authenticated
using ((select public.is_tape_admin()));

drop policy if exists "Anyone submits a talent collaboration proposal" on public.tape_collaboration_intents;
create policy "Anyone submits a talent collaboration proposal"
on public.tape_collaboration_intents for insert to anon, authenticated
with check (
  status = 'pending'
  and exists (
    select 1 from public.tape_talents
    where id = talent_id and is_published
  )
);

drop policy if exists "Administrators manage talent collaboration proposals" on public.tape_collaboration_intents;
create policy "Administrators manage talent collaboration proposals"
on public.tape_collaboration_intents for all to authenticated
using ((select public.is_tape_admin()))
with check ((select public.is_tape_admin()));

grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.creative_entries to anon, authenticated;
grant insert (id, display_name, username) on public.profiles to authenticated;
grant update (display_name, username, bio, avatar_path, is_public)
  on public.profiles to authenticated;
grant insert (creator_id, entry_type, title, description, category, media_path, media_type, status)
  on public.creative_entries to authenticated;
grant update (title, description, category, media_path, media_type, status)
  on public.creative_entries to authenticated;
grant delete on public.creative_entries to authenticated;
grant select, delete on public.favorites to authenticated;
grant insert (user_id, entry_id) on public.favorites to authenticated;
grant select on public.collaboration_requests to authenticated;
grant insert (requester_id, owner_id, entry_id, message)
  on public.collaboration_requests to authenticated;
grant update (status) on public.collaboration_requests to authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant select on public.tape_talents, public.tape_projects, public.tape_articles
  to anon, authenticated;
grant insert, update, delete on public.tape_talents, public.tape_projects, public.tape_articles
  to authenticated;
grant insert (name, email, discipline, biography, portfolio_url, social_links)
  on public.tape_talent_applications to anon, authenticated;
grant select, update, delete on public.tape_talent_applications to authenticated;
grant insert (name, email, title, discipline, description, media_url)
  on public.tape_creative_submissions to anon, authenticated;
grant select, delete on public.tape_creative_submissions to authenticated;
grant insert (talent_id, requester_name, requester_email, message)
  on public.tape_collaboration_intents to anon, authenticated;
grant select, update, delete on public.tape_collaboration_intents to authenticated;
grant select, insert, update, delete on public.creative_entries to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tap-avatars',
  'tap-avatars',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tap-creations',
  'tap-creations',
  false,
  20971520,
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/gif',
    'audio/mpeg', 'audio/mp4', 'video/mp4', 'video/webm'
  ]
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tap-site-media',
  'tap-site-media',
  true,
  20971520,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4', 'video/webm']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public reads TAPÉ CRÉER site media" on storage.objects;
create policy "Public reads TAPÉ CRÉER site media"
on storage.objects for select to anon, authenticated
using (bucket_id = 'tap-site-media');

drop policy if exists "Administrators upload TAPÉ CRÉER site media" on storage.objects;
create policy "Administrators upload TAPÉ CRÉER site media"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'tap-site-media'
  and (select public.is_tape_admin())
);

drop policy if exists "Administrators update TAPÉ CRÉER site media" on storage.objects;
create policy "Administrators update TAPÉ CRÉER site media"
on storage.objects for update to authenticated
using (
  bucket_id = 'tap-site-media'
  and (select public.is_tape_admin())
)
with check (
  bucket_id = 'tap-site-media'
  and (select public.is_tape_admin())
);

drop policy if exists "Administrators delete TAPÉ CRÉER site media" on storage.objects;
create policy "Administrators delete TAPÉ CRÉER site media"
on storage.objects for delete to authenticated
using (
  bucket_id = 'tap-site-media'
  and (select public.is_tape_admin())
);

drop policy if exists "Read own and public profile portraits" on storage.objects;
create policy "Read own and public profile portraits"
on storage.objects for select to anon, authenticated
using (
  bucket_id = 'tap-avatars'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or exists (
      select 1 from public.profiles
      where profiles.avatar_path = storage.objects.name
        and profiles.is_public
    )
  )
);

drop policy if exists "Members upload their own portrait" on storage.objects;
create policy "Members upload their own portrait"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'tap-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Members update their own portrait" on storage.objects;
create policy "Members update their own portrait"
on storage.objects for update to authenticated
using (
  bucket_id = 'tap-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'tap-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Members delete their own portrait" on storage.objects;
create policy "Members delete their own portrait"
on storage.objects for delete to authenticated
using (
  bucket_id = 'tap-avatars'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Read own and published creation media" on storage.objects;
create policy "Read own and published creation media"
on storage.objects for select to anon, authenticated
using (
  bucket_id = 'tap-creations'
  and (
    (storage.foldername(name))[1] = (select auth.uid())::text
    or exists (
      select 1 from public.creative_entries
      where creative_entries.media_path = storage.objects.name
        and creative_entries.status = 'published'
    )
  )
);

drop policy if exists "Members upload creation media in their own folder" on storage.objects;
create policy "Members upload creation media in their own folder"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'tap-creations'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Members update creation media in their own folder" on storage.objects;
create policy "Members update creation media in their own folder"
on storage.objects for update to authenticated
using (
  bucket_id = 'tap-creations'
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'tap-creations'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Members delete creation media in their own folder" on storage.objects;
create policy "Members delete creation media in their own folder"
on storage.objects for delete to authenticated
using (
  bucket_id = 'tap-creations'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

drop policy if exists "Administrators manage TAPÉ CRÉER creation media" on storage.objects;
create policy "Administrators manage TAPÉ CRÉER creation media"
on storage.objects for all to authenticated
using (
  bucket_id = 'tap-creations'
  and (select public.is_tape_admin())
)
with check (
  bucket_id = 'tap-creations'
  and (select public.is_tape_admin())
);
