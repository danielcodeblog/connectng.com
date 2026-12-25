
-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  email text,
  full_name text,
  title text,
  avatar_url text,
  banner_url text,
  location text,
  role text,
  plan text default 'free',
  updated_at timestamp with time zone
);
alter table public.profiles add column if not exists banner_url text;
alter table public.profiles enable row level security;
drop policy if exists "Public profiles are viewable by everyone" on public.profiles;
drop policy if exists "Authenticated users can view profiles" on public.profiles;
create policy "Authenticated users can view profiles" on public.profiles for select to authenticated using (true);
drop policy if exists "Users can insert their own profile" on public.profiles;
create policy "Users can insert their own profile" on public.profiles for insert with check ((select auth.uid()) = id);
drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile" on public.profiles for update using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create or replace function public.protect_profile_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.role() in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      if upper(coalesce(new.role, '')) not in ('MEMBER', 'FOUNDER', 'INVESTOR') then
        new.role := 'MEMBER';
      else
        new.role := upper(new.role);
      end if;
      new.plan := 'free';
      new.subscription_tier := 'Free';
      new.subscription_status := 'inactive';
      new.billing_cycle := null;
      new.subscription_end_date := null;
    elsif tg_op = 'UPDATE' then
      new.role := old.role;
      new.plan := old.plan;
      new.subscription_tier := old.subscription_tier;
      new.subscription_status := old.subscription_status;
      new.billing_cycle := old.billing_cycle;
      new.subscription_end_date := old.subscription_end_date;
    end if;
  end if;
  new.updated_at = timezone('utc'::text, now());
  return new;
end;
$$;

drop trigger if exists enforce_profile_security on public.profiles;
create trigger enforce_profile_security
  before insert or update on public.profiles
  for each row execute function public.protect_profile_fields();

-- 2. COMMUNITY POSTS
create table if not exists public.community_posts (
  id uuid default gen_random_uuid() primary key,
  content text not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Idempotent Column Additions
do $$
begin
  if not exists (select 1 from information_schema.columns where table_name = 'profiles' and column_name = 'plan') then
    alter table public.profiles add column plan text default 'free';
  end if;

  -- Normalize existing plan data and sync with subscription fields
  update public.profiles set 
    plan = 'free',
    subscription_tier = 'Free',
    subscription_status = 'inactive'
  where plan is null or plan not in ('pro', 'free');

  -- Ensure subscription columns exist
  if not exists (select 1 from information_schema.columns where table_name = 'profiles' and column_name = 'subscription_tier') then
    alter table public.profiles add column subscription_tier text default 'Free';
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'profiles' and column_name = 'subscription_status') then
    alter table public.profiles add column subscription_status text default 'inactive';
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'profiles' and column_name = 'subscription_end_date') then
    alter table public.profiles add column subscription_end_date timestamp with time zone;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'profiles' and column_name = 'billing_cycle') then
    alter table public.profiles add column billing_cycle text;
  end if;

  -- Create subscription_transactions table
  create table if not exists public.subscription_transactions (
    id uuid default gen_random_uuid() primary key,
    user_id uuid references auth.users(id) on delete cascade not null,
    amount decimal(12,2) not null,
    currency text default 'USD',
    reference text unique,
    status text not null, -- 'completed', 'pending', 'failed'
    tier text not null, -- 'pro'
    billing_cycle text not null, -- 'monthly', 'yearly'
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
  );
  if not exists (select 1 from information_schema.columns where table_name = 'subscription_transactions' and column_name = 'reference') then
    alter table public.subscription_transactions add column reference text unique;
  end if;
  alter table public.subscription_transactions enable row level security;
  
  if not exists (
    select 1 from pg_policies where tablename = 'subscription_transactions' and policyname = 'Users can view their own transactions'
  ) then
    create policy "Users can view their own transactions" on public.subscription_transactions
      for select using (auth.uid() = user_id);
  end if;

  if (exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'community_posts')) then
    if not exists (select 1 from information_schema.columns where table_name = 'community_posts' and column_name = 'quoted_post_id') then
      alter table public.community_posts add column quoted_post_id uuid references public.community_posts(id) on delete set null;
    end if;
    if not exists (select 1 from information_schema.columns where table_name = 'community_posts' and column_name = 'reposts') then
      alter table public.community_posts add column reposts int default 0;
    end if;
  end if;

  -- Add author_id (Standardizing on this to match Typescript interface)
  if not exists (select 1 from information_schema.columns where table_name = 'community_posts' and column_name = 'author_id') then
    alter table public.community_posts add column author_id uuid references auth.users(id) on delete cascade;
  end if;

  -- Add user_id (Backwards compatibility)
  if not exists (select 1 from information_schema.columns where table_name = 'community_posts' and column_name = 'user_id') then
    alter table public.community_posts add column user_id uuid references auth.users(id) on delete cascade;
  end if;
  
  if not exists (select 1 from information_schema.columns where table_name = 'community_posts' and column_name = 'image_url') then
    alter table public.community_posts add column image_url text;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'community_posts' and column_name = 'tags') then
    alter table public.community_posts add column tags text[];
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'community_posts' and column_name = 'likes') then
    alter table public.community_posts add column likes int default 0;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'community_posts' and column_name = 'comments_count') then
    alter table public.community_posts add column comments_count int default 0;
  end if;
end $$;

-- RLS for Posts
alter table public.community_posts enable row level security;
drop policy if exists "Everyone can view community posts" on public.community_posts;
create policy "Everyone can view community posts" on public.community_posts for select using (true);

drop policy if exists "Authenticated users can create posts" on public.community_posts;
create policy "Authenticated users can create posts" on public.community_posts for insert with check ((select auth.uid()) = author_id OR (select auth.uid()) = user_id);

drop policy if exists "Users can update their own posts" on public.community_posts;
create policy "Users can update their own posts" on public.community_posts for update using ((select auth.uid()) = author_id OR (select auth.uid()) = user_id);

drop policy if exists "Users can delete their own posts" on public.community_posts;
create policy "Users can delete their own posts" on public.community_posts for delete using ((select auth.uid()) = author_id OR (select auth.uid()) = user_id);

-- 3. FOLLOWS
create table if not exists public.follows (
  id uuid default gen_random_uuid() primary key,
  follower_id uuid references auth.users(id) on delete cascade not null,
  following_id uuid references auth.users(id) on delete cascade not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(follower_id, following_id)
);

-- RLS for Follows
alter table public.follows enable row level security;
drop policy if exists "Everyone can see follows" on public.follows;
create policy "Everyone can see follows" on public.follows for select using (true);

drop policy if exists "Users can follow others" on public.follows;
create policy "Users can follow others" on public.follows for insert with check (auth.uid() = follower_id);

drop policy if exists "Users can unfollow" on public.follows;
create policy "Users can unfollow" on public.follows for delete using (auth.uid() = follower_id);

-- 4. MEETINGS
create table if not exists public.meetings (
  id uuid default gen_random_uuid() primary key,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

do $$
begin
  if not exists (select 1 from information_schema.columns where table_name = 'meetings' and column_name = 'user_id') then
    alter table public.meetings add column user_id uuid references auth.users(id) on delete cascade;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'meetings' and column_name = 'investor_id') then
    alter table public.meetings add column investor_id uuid references auth.users(id) on delete cascade;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'meetings' and column_name = 'startup_id') then
    alter table public.meetings add column startup_id uuid references auth.users(id) on delete cascade;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'meetings' and column_name = 'title') then
    alter table public.meetings add column title text;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'meetings' and column_name = 'guest_name') then
    alter table public.meetings add column guest_name text;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'meetings' and column_name = 'guest_email') then
    alter table public.meetings add column guest_email text;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'meetings' and column_name = 'guest_avatar') then
    alter table public.meetings add column guest_avatar text;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'meetings' and column_name = 'start_time') then
    alter table public.meetings add column start_time timestamp with time zone;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'meetings' and column_name = 'end_time') then
    alter table public.meetings add column end_time timestamp with time zone;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'meetings' and column_name = 'duration') then
    alter table public.meetings add column duration int default 30;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'meetings' and column_name = 'type') then
    alter table public.meetings add column type text;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'meetings' and column_name = 'status') then
    alter table public.meetings add column status text default 'confirmed';
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'meetings' and column_name = 'meeting_link') then
    alter table public.meetings add column meeting_link text;
  end if;
end $$;

alter table public.meetings enable row level security;
drop policy if exists "Users can view their own meetings" on public.meetings;
create policy "Users can view their own meetings" on public.meetings for select using ((select auth.uid()) = user_id OR (select auth.uid()) = investor_id OR (select auth.uid()) = startup_id);
drop policy if exists "Users can insert their own meetings" on public.meetings;
create policy "Users can insert their own meetings" on public.meetings for insert with check ((select auth.uid()) = user_id OR (select auth.uid()) = investor_id OR (select auth.uid()) = startup_id);
drop policy if exists "Users can update their own meetings" on public.meetings;
create policy "Users can update their own meetings" on public.meetings for update using ((select auth.uid()) = user_id OR (select auth.uid()) = investor_id OR (select auth.uid()) = startup_id);
drop policy if exists "Users can delete their own meetings" on public.meetings;
create policy "Users can delete their own meetings" on public.meetings for delete using ((select auth.uid()) = user_id OR (select auth.uid()) = investor_id OR (select auth.uid()) = startup_id);

-- 5. REPORTS
create table if not exists public.reports (
  id uuid default gen_random_uuid() primary key,
  reporter_id uuid references auth.users(id) on delete cascade not null,
  reported_profile_id uuid references auth.users(id) on delete cascade,
  target_type text default 'user',
  target_id uuid,
  target_content text,
  reason text not null,
  severity text default 'medium',
  status text default 'pending',
  notes text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

do $$
begin
  if not exists (select 1 from information_schema.columns where table_name = 'reports' and column_name = 'target_type') then
    alter table public.reports add column target_type text default 'user';
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'reports' and column_name = 'target_id') then
    alter table public.reports add column target_id uuid;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'reports' and column_name = 'target_content') then
    alter table public.reports add column target_content text;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'reports' and column_name = 'severity') then
    alter table public.reports add column severity text default 'medium';
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'reports' and column_name = 'status') then
    alter table public.reports add column status text default 'pending';
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'reports' and column_name = 'notes') then
    alter table public.reports add column notes text;
  end if;
  
  -- Make reported_profile_id nullable if it's a post report
  alter table public.reports alter column reported_profile_id drop not null;
end $$;

alter table public.reports enable row level security;
drop policy if exists "Users can insert their own reports" on public.reports;
create policy "Users can insert their own reports" on public.reports for insert with check ((select auth.uid()) = reporter_id);

-- 6. CHATS & MESSAGES
create table if not exists public.chats (
  id uuid default gen_random_uuid() primary key,
  startup_id uuid references auth.users(id),
  investor_id uuid references auth.users(id),
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);
alter table public.chats enable row level security;
drop policy if exists "Users can view their chats" on public.chats;
create policy "Users can view their chats" on public.chats for select using ((select auth.uid()) = startup_id OR (select auth.uid()) = investor_id);
drop policy if exists "Users can insert chats" on public.chats;
create policy "Users can insert chats" on public.chats for insert with check ((select auth.uid()) = startup_id OR (select auth.uid()) = investor_id);
drop policy if exists "Users can update chats" on public.chats;
create policy "Users can update chats" on public.chats for update using ((select auth.uid()) = startup_id OR (select auth.uid()) = investor_id);

create table if not exists public.messages (
  id uuid default gen_random_uuid() primary key,
  chat_id uuid references public.chats(id) on delete cascade,
  sender_id uuid references auth.users(id),
  content text,
  type text default 'text',
  file_name text,
  file_size text,
  duration int,
  reactions jsonb default '[]'::jsonb,
  delivered_at timestamp with time zone,
  read_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

do $$
begin
  if not exists (select 1 from information_schema.columns where table_name = 'messages' and column_name = 'status') then
    alter table public.messages add column status text default 'sent';
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'messages' and column_name = 'delivered_at') then
    alter table public.messages add column delivered_at timestamp with time zone;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'messages' and column_name = 'read_at') then
    alter table public.messages add column read_at timestamp with time zone;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'profiles' and column_name = 'read_receipts_enabled') then
    alter table public.profiles add column read_receipts_enabled boolean not null default true;
  end if;
end $$;

create table if not exists public.message_read_receipts (
  id uuid default gen_random_uuid() primary key,
  message_id uuid references public.messages(id) on delete cascade not null,
  chat_id uuid references public.chats(id) on delete cascade not null,
  reader_id uuid references auth.users(id) on delete cascade not null,
  read_at timestamp with time zone default timezone('utc'::text, now()) not null,
  unique(message_id, reader_id)
);

-- Add performance indexes for large scale
create index if not exists idx_messages_chat_id on public.messages(chat_id);
create index if not exists idx_messages_created_at on public.messages(created_at desc);
create index if not exists idx_messages_sender_id on public.messages(sender_id);
create index if not exists idx_read_receipts_chat_reader on public.message_read_receipts(chat_id, reader_id);
create index if not exists idx_chats_startup on public.chats(startup_id);
create index if not exists idx_chats_investor on public.chats(investor_id);
create index if not exists idx_chats_updated_at on public.chats(updated_at desc);
create index if not exists idx_meetings_user_id on public.meetings(user_id);
create index if not exists idx_community_posts_author on public.community_posts(author_id);
create index if not exists idx_community_posts_created on public.community_posts(created_at desc);

alter table public.messages enable row level security;
drop policy if exists "Users can view messages in their chats" on public.messages;
create policy "Users can view messages in their chats" on public.messages for select using (
  exists (select 1 from public.chats where id = messages.chat_id and (startup_id = (select auth.uid()) or investor_id = (select auth.uid())))
);
drop policy if exists "Users can insert messages in their chats" on public.messages;
create policy "Users can insert messages in their chats" on public.messages for insert with check (
  (select auth.uid()) = sender_id and
  exists (select 1 from public.chats where id = messages.chat_id and (startup_id = (select auth.uid()) or investor_id = (select auth.uid())))
);
drop policy if exists "Participants can update message status and receipts" on public.messages;
create policy "Participants can update message status and receipts" on public.messages for update using (
  exists (select 1 from public.chats where id = messages.chat_id and (startup_id = (select auth.uid()) or investor_id = (select auth.uid())))
);

alter table public.message_read_receipts enable row level security;
drop policy if exists "Chat participants can view read receipts" on public.message_read_receipts;
create policy "Chat participants can view read receipts" on public.message_read_receipts for select using (
  exists (select 1 from public.chats where id = message_read_receipts.chat_id and (startup_id = (select auth.uid()) or investor_id = (select auth.uid())))
);
drop policy if exists "Recipients can insert their own read receipts" on public.message_read_receipts;
create policy "Recipients can insert their own read receipts" on public.message_read_receipts for insert with check (
  (select auth.uid()) = reader_id and
  exists (select 1 from public.chats where id = message_read_receipts.chat_id and (startup_id = (select auth.uid()) or investor_id = (select auth.uid())))
);

alter table public.chats replica identity full;
alter table public.messages replica identity full;
alter table public.message_read_receipts replica identity full;

-- STORAGE BUCKETS
insert into storage.buckets (id, name, public) values ('images', 'images', true) ON CONFLICT DO NOTHING;
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true) ON CONFLICT DO NOTHING;
insert into storage.buckets (id, name, public) values ('videos', 'videos', true) ON CONFLICT DO NOTHING;
drop policy if exists "Public Access" on storage.objects;
create policy "Public Access" on storage.objects for select using ( bucket_id in ('images', 'avatars', 'videos') );
drop policy if exists "Auth Upload" on storage.objects;
create policy "Auth Upload" on storage.objects for insert with check (
  bucket_id in ('images', 'avatars', 'videos')
  and auth.role() = 'authenticated'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- 7. PITCH EDIT & MULTI-PITCH SCHEMA
create table if not exists public.pitches (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  one_liner text,
  description text,
  industry text,
  funding_stage text,
  ask_amount numeric default 0,
  valuation_cap numeric default 0,
  website_url text,
  social_media_url text,
  wins text[] default '{}',
  image_url text,
  video_url text,
  tags text[] default '{}',
  is_active boolean default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

do $$
begin
  if not exists (select 1 from information_schema.columns where table_name = 'pitches' and column_name = 'valuation_cap') then
    alter table public.pitches add column valuation_cap numeric default 0;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'pitches' and column_name = 'website_url') then
    alter table public.pitches add column website_url text;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'pitches' and column_name = 'social_media_url') then
    alter table public.pitches add column social_media_url text;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'pitches' and column_name = 'wins') then
    alter table public.pitches add column wins text[] default '{}';
  end if;

  -- Ensure startups table also has these columns
  if exists (select 1 from information_schema.tables where table_name = 'startups') then
    if not exists (select 1 from information_schema.columns where table_name = 'startups' and column_name = 'valuation_cap') then
      alter table public.startups add column valuation_cap numeric default 0;
    end if;
    if not exists (select 1 from information_schema.columns where table_name = 'startups' and column_name = 'website_url') then
      alter table public.startups add column website_url text;
    end if;
    if not exists (select 1 from information_schema.columns where table_name = 'startups' and column_name = 'social_media_url') then
      alter table public.startups add column social_media_url text;
    end if;
    if not exists (select 1 from information_schema.columns where table_name = 'startups' and column_name = 'wins') then
      alter table public.startups add column wins text[] default '{}';
    end if;
  end if;
end $$;

alter table public.pitches enable row level security;
drop policy if exists "Pitches are viewable by everyone" on public.pitches;
create policy "Pitches are viewable by everyone" on public.pitches for select using (true);
drop policy if exists "Users can insert their own pitches" on public.pitches;
create policy "Users can insert their own pitches" on public.pitches for insert with check (auth.uid() = user_id);
drop policy if exists "Users can update their own pitches" on public.pitches;
create policy "Users can update their own pitches" on public.pitches for update using (auth.uid() = user_id);
drop policy if exists "Users can delete their own pitches" on public.pitches;
create policy "Users can delete their own pitches" on public.pitches for delete using (auth.uid() = user_id);

-- Reload Schema Cache
NOTIFY pgrst, 'reload config';
NOTIFY pgrst, 'reload schema';
