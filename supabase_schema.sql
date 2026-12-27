-- Storage Buckets Setup
-- Run these in the Supabase SQL Editor

-- Create buckets if they don't exist
-- Note: insert into storage.buckets only works if you have permissions
-- Usually done via the UI, but here is the SQL for reference

INSERT INTO storage.buckets (id, name, public, allowed_mime_types) 
VALUES ('avatars', 'avatars', true, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
ON CONFLICT (id) DO UPDATE SET allowed_mime_types = EXCLUDED.allowed_mime_types;

INSERT INTO storage.buckets (id, name, public, allowed_mime_types) 
VALUES ('images', 'images', true, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
ON CONFLICT (id) DO UPDATE SET allowed_mime_types = EXCLUDED.allowed_mime_types;

INSERT INTO storage.buckets (id, name, public, allowed_mime_types) 
VALUES ('videos', 'videos', true, ARRAY['video/mp4', 'video/webm', 'video/quicktime'])
ON CONFLICT (id) DO UPDATE SET allowed_mime_types = EXCLUDED.allowed_mime_types;

-- RLS Policies for Storage

-- Avatars bucket policies
DROP POLICY IF EXISTS "Public Access" ON storage.objects;
CREATE POLICY "Public Access" ON storage.objects FOR SELECT USING (bucket_id = 'avatars');
DROP POLICY IF EXISTS "Authenticated Upload" ON storage.objects;
CREATE POLICY "Authenticated Upload" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'avatars' AND auth.role() = 'authenticated' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "Owner Update" ON storage.objects;
CREATE POLICY "Owner Update" ON storage.objects FOR UPDATE USING (bucket_id = 'avatars' AND auth.uid() = (storage.foldername(name))[1]::uuid);
DROP POLICY IF EXISTS "Owner Delete" ON storage.objects;
CREATE POLICY "Owner Delete" ON storage.objects FOR DELETE USING (bucket_id = 'avatars' AND auth.uid() = (storage.foldername(name))[1]::uuid);

-- Images bucket policies (for community posts)
DROP POLICY IF EXISTS "Public Access Images" ON storage.objects;
CREATE POLICY "Public Access Images" ON storage.objects FOR SELECT USING (bucket_id = 'images');
DROP POLICY IF EXISTS "Authenticated Upload Images" ON storage.objects;
CREATE POLICY "Authenticated Upload Images" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'images' AND auth.role() = 'authenticated' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "Owner Update Images" ON storage.objects;
CREATE POLICY "Owner Update Images" ON storage.objects FOR UPDATE USING (bucket_id = 'images' AND auth.uid() = (storage.foldername(name))[1]::uuid);
DROP POLICY IF EXISTS "Owner Delete Images" ON storage.objects;
CREATE POLICY "Owner Delete Images" ON storage.objects FOR DELETE USING (bucket_id = 'images' AND auth.uid() = (storage.foldername(name))[1]::uuid);

-- Videos bucket policies
DROP POLICY IF EXISTS "Public Access Videos" ON storage.objects;
CREATE POLICY "Public Access Videos" ON storage.objects FOR SELECT USING (bucket_id = 'videos');
DROP POLICY IF EXISTS "Authenticated Upload Videos" ON storage.objects;
CREATE POLICY "Authenticated Upload Videos" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'videos' AND auth.role() = 'authenticated' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "Owner Delete Videos" ON storage.objects;
CREATE POLICY "Owner Delete Videos" ON storage.objects FOR DELETE USING (bucket_id = 'videos' AND auth.uid() = (storage.foldername(name))[1]::uuid);

-- Profiles Table
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    full_name TEXT,
    avatar_url TEXT,
    banner_url TEXT,
    title TEXT,
    role TEXT DEFAULT 'MEMBER',
    plan TEXT DEFAULT 'free',
    bio TEXT,
    location TEXT,
    age INTEGER,
    website TEXT,
    email TEXT,
    encryption_public_key TEXT,
    read_receipts_enabled BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    last_seen TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS for profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Profile Policies
DROP POLICY IF EXISTS "Profiles are viewable by everyone" ON public.profiles;
DROP POLICY IF EXISTS "Profiles are viewable by authenticated users" ON public.profiles;
CREATE POLICY "Profiles are viewable by authenticated users"
    ON public.profiles FOR SELECT
    TO authenticated
    USING (true);

-- Ensure profile columns referenced by public_profiles exist on pre-existing tables
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS banner_url TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS bio TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS website TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL;

-- Non-PII public profile projection (excludes email, age, billing_cycle, subscription_end_date, deactivation_reason)
CREATE OR REPLACE VIEW public.public_profiles AS
SELECT id, full_name, avatar_url, banner_url, title, role, bio, location, website, created_at
FROM public.profiles;
GRANT SELECT ON public.public_profiles TO anon, authenticated;

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- Ensure billing/subscription columns exist on profiles
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='subscription_tier') THEN
        ALTER TABLE public.profiles ADD COLUMN subscription_tier TEXT DEFAULT 'free';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='subscription_status') THEN
        ALTER TABLE public.profiles ADD COLUMN subscription_status TEXT DEFAULT 'inactive';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='billing_cycle') THEN
        ALTER TABLE public.profiles ADD COLUMN billing_cycle TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='subscription_end_date') THEN
        ALTER TABLE public.profiles ADD COLUMN subscription_end_date TIMESTAMP WITH TIME ZONE;
    END IF;
END $$;

-- Subscription transactions (read-only to owner; writes restricted to service_role)
CREATE TABLE IF NOT EXISTS public.subscription_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    currency TEXT DEFAULT 'USD',
    reference TEXT UNIQUE,
    status TEXT NOT NULL,
    tier TEXT NOT NULL,
    billing_cycle TEXT NOT NULL,
    provider TEXT DEFAULT 'Paystack',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.subscription_transactions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view their own transactions" ON public.subscription_transactions;
CREATE POLICY "Users can view their own transactions"
    ON public.subscription_transactions FOR SELECT
    USING (auth.uid() = user_id);

-- Trigger to prevent client-side privilege escalation or billing tampering on INSERT and UPDATE
CREATE OR REPLACE FUNCTION public.protect_profile_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF auth.role() IN ('authenticated', 'anon') THEN
        IF TG_OP = 'INSERT' THEN
            IF UPPER(COALESCE(NEW.role, '')) NOT IN ('MEMBER', 'FOUNDER', 'INVESTOR') THEN
                NEW.role := 'MEMBER';
            ELSE
                NEW.role := UPPER(NEW.role);
            END IF;
            NEW.plan := 'free';
            NEW.subscription_tier := 'free';
            NEW.subscription_status := 'inactive';
            NEW.billing_cycle := NULL;
            NEW.subscription_end_date := NULL;
        ELSIF TG_OP = 'UPDATE' THEN
            IF NOT (
                current_setting('app.allow_admin_plan_rpc', true) = 'true'
                AND public.is_caller_admin()
            ) THEN
                NEW.role := OLD.role;
                NEW.plan := OLD.plan;
                NEW.subscription_tier := OLD.subscription_tier;
                NEW.subscription_status := OLD.subscription_status;
                NEW.billing_cycle := OLD.billing_cycle;
                NEW.subscription_end_date := OLD.subscription_end_date;
            END IF;
        END IF;
    END IF;

    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_profile_security ON public.profiles;
CREATE TRIGGER enforce_profile_security
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.protect_profile_fields();

-- Profile Follow Feature
CREATE TABLE IF NOT EXISTS public.follows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    follower_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    following_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(follower_id, following_id)
);

-- Enable RLS
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;

-- Policies
CREATE POLICY "Follows are viewable by everyone" 
ON public.follows FOR SELECT 
USING (true);

CREATE POLICY "Users can follow others" 
ON public.follows FOR INSERT 
WITH CHECK (auth.uid() = follower_id);

CREATE POLICY "Users can unfollow" 
ON public.follows FOR DELETE 
USING (auth.uid() = follower_id);

-- Community Posts
CREATE TABLE IF NOT EXISTS public.community_posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    content TEXT NOT NULL,
    image_url TEXT,
    tags TEXT[] DEFAULT '{}',
    likes INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cm_posts_author ON public.community_posts(author_id);
CREATE INDEX IF NOT EXISTS idx_cm_posts_created ON public.community_posts(created_at DESC);

-- Community Comments
CREATE TABLE IF NOT EXISTS public.community_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID REFERENCES public.community_posts(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_cm_comments_post ON public.community_comments(post_id);

-- Community Likes
CREATE TABLE IF NOT EXISTS public.community_likes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID REFERENCES public.community_posts(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(post_id, user_id)
);

-- Community Likes Trigger
CREATE OR REPLACE FUNCTION public.handle_community_like()
RETURNS TRIGGER AS $$
BEGIN
    IF (TG_OP = 'INSERT') THEN
        UPDATE public.community_posts 
        SET likes = likes + 1 
        WHERE id = NEW.post_id;
        RETURN NEW;
    ELSIF (TG_OP = 'DELETE') THEN
        UPDATE public.community_posts 
        SET likes = GREATEST(0, likes - 1) 
        WHERE id = OLD.post_id;
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_community_like
    AFTER INSERT OR DELETE ON public.community_likes
    FOR EACH ROW EXECUTE FUNCTION public.handle_community_like();

-- Enable RLS for community tables
ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_likes ENABLE ROW LEVEL SECURITY;

-- Community Policies
CREATE POLICY "Posts are viewable by everyone" ON public.community_posts FOR SELECT USING (true);
CREATE POLICY "Authenticated users can create posts" ON public.community_posts FOR INSERT WITH CHECK (auth.uid() = author_id);
CREATE POLICY "Authors can delete their posts" ON public.community_posts FOR DELETE USING (auth.uid() = author_id);

CREATE POLICY "Comments are viewable by everyone" ON public.community_comments FOR SELECT USING (true);
CREATE POLICY "Authenticated users can comment" ON public.community_comments FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Likes are viewable by everyone" ON public.community_likes FOR SELECT USING (true);
CREATE POLICY "Authenticated users can like" ON public.community_likes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can unlike" ON public.community_likes FOR DELETE USING (auth.uid() = user_id);

-- Startups Table
CREATE TABLE IF NOT EXISTS public.startups (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    name TEXT NOT NULL,
    one_liner TEXT,
    description TEXT,
    industry TEXT,
    funding_stage TEXT,
    ask_amount NUMERIC,
    valuation_cap NUMERIC,
    image_url TEXT,
    video_url TEXT,
    tags TEXT[] DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Add columns if they are missing (in case the table already existed)
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='startups' AND column_name='image_url') THEN
        ALTER TABLE public.startups ADD COLUMN image_url TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='startups' AND column_name='video_url') THEN
        ALTER TABLE public.startups ADD COLUMN video_url TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='startups' AND column_name='one_liner') THEN
        ALTER TABLE public.startups ADD COLUMN one_liner TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='startups' AND column_name='description') THEN
        ALTER TABLE public.startups ADD COLUMN description TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='startups' AND column_name='industry') THEN
        ALTER TABLE public.startups ADD COLUMN industry TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='startups' AND column_name='funding_stage') THEN
        ALTER TABLE public.startups ADD COLUMN funding_stage TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='startups' AND column_name='ask_amount') THEN
        ALTER TABLE public.startups ADD COLUMN ask_amount NUMERIC;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='startups' AND column_name='valuation_cap') THEN
        ALTER TABLE public.startups ADD COLUMN valuation_cap NUMERIC;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='startups' AND column_name='website_url') THEN
        ALTER TABLE public.startups ADD COLUMN website_url TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='startups' AND column_name='social_media_url') THEN
        ALTER TABLE public.startups ADD COLUMN social_media_url TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='startups' AND column_name='wins') THEN
        ALTER TABLE public.startups ADD COLUMN wins TEXT[] DEFAULT '{}';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='startups' AND column_name='tags') THEN
        ALTER TABLE public.startups ADD COLUMN tags TEXT[] DEFAULT '{}';
    END IF;
END $$;

-- Force schema cache reload for Supabase API
NOTIFY pgrst, reload_schema;

-- Enable RLS for startups
ALTER TABLE public.startups ENABLE ROW LEVEL SECURITY;

-- Startup Policies
CREATE POLICY "Startups are viewable by everyone" ON public.startups FOR SELECT USING (true);
CREATE POLICY "Users can insert their own startup" ON public.startups FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can update their own startup" ON public.startups FOR UPDATE USING (auth.uid() = id);

-- Reports Table
CREATE TABLE IF NOT EXISTS public.reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    reported_profile_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    target_type TEXT DEFAULT 'user',
    target_id UUID,
    target_content TEXT,
    reason TEXT NOT NULL,
    severity TEXT DEFAULT 'medium',
    status TEXT DEFAULT 'pending',
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Ensure all columns exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='reports' AND column_name='target_type') THEN
        ALTER TABLE public.reports ADD COLUMN target_type TEXT DEFAULT 'user';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='reports' AND column_name='target_id') THEN
        ALTER TABLE public.reports ADD COLUMN target_id UUID;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='reports' AND column_name='target_content') THEN
        ALTER TABLE public.reports ADD COLUMN target_content TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='reports' AND column_name='severity') THEN
        ALTER TABLE public.reports ADD COLUMN severity TEXT DEFAULT 'medium';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='reports' AND column_name='status') THEN
        ALTER TABLE public.reports ADD COLUMN status TEXT DEFAULT 'pending';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='reports' AND column_name='notes') THEN
        ALTER TABLE public.reports ADD COLUMN notes TEXT;
    END IF;
    ALTER TABLE public.reports ALTER COLUMN reported_profile_id DROP NOT NULL;
END $$;

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can insert their own reports" ON public.reports FOR INSERT WITH CHECK (auth.uid() = reporter_id);

-- Swipes Table
CREATE TABLE IF NOT EXISTS public.swipes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    startup_id UUID REFERENCES public.startups(id) ON DELETE CASCADE NOT NULL,
    direction TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(user_id, startup_id)
);

CREATE INDEX IF NOT EXISTS idx_swipes_user ON public.swipes(user_id);
CREATE INDEX IF NOT EXISTS idx_swipes_startup ON public.swipes(startup_id);

-- Startup Metrics Table
CREATE TABLE IF NOT EXISTS public.startup_metrics (
    startup_id UUID REFERENCES public.startups(id) ON DELETE CASCADE PRIMARY KEY,
    likes INTEGER DEFAULT 0,
    views INTEGER DEFAULT 0,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Swipe Metrics Trigger
CREATE OR REPLACE FUNCTION public.handle_swipe_metric()
RETURNS TRIGGER AS $$
BEGIN
    IF (NEW.direction = 'right') THEN
        INSERT INTO public.startup_metrics (startup_id, likes)
        VALUES (NEW.startup_id, 1)
        ON CONFLICT (startup_id)
        DO UPDATE SET 
            likes = public.startup_metrics.likes + 1,
            updated_at = timezone('utc'::text, now());
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_swipe_metric
    AFTER INSERT ON public.swipes
    FOR EACH ROW EXECUTE FUNCTION public.handle_swipe_metric();

ALTER TABLE public.swipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.startup_metrics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert their own swipes" ON public.swipes FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can view their own swipes" ON public.swipes FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Metrics are viewable by everyone" ON public.startup_metrics FOR SELECT USING (true);

-- Chats Table
CREATE TABLE IF NOT EXISTS public.chats (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    startup_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    investor_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(startup_id, investor_id)
);

CREATE INDEX IF NOT EXISTS idx_chats_startup ON public.chats(startup_id);
CREATE INDEX IF NOT EXISTS idx_chats_investor ON public.chats(investor_id);
CREATE INDEX IF NOT EXISTS idx_chats_updated_at ON public.chats(updated_at DESC);

ALTER TABLE public.chats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view their chats" ON public.chats FOR SELECT USING (auth.uid() = investor_id OR auth.uid() = startup_id);
CREATE POLICY "Users can insert chats" ON public.chats FOR INSERT WITH CHECK (auth.uid() = investor_id OR auth.uid() = startup_id);
CREATE POLICY "Users can update chats" ON public.chats FOR UPDATE USING (auth.uid() = investor_id OR auth.uid() = startup_id);

-- Messages Table
CREATE TABLE IF NOT EXISTS public.messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    chat_id UUID REFERENCES public.chats(id) ON DELETE CASCADE NOT NULL,
    sender_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    content TEXT NOT NULL,
    type TEXT DEFAULT 'text',
    status TEXT DEFAULT 'sent',
    file_name TEXT,
    file_size TEXT,
    duration NUMERIC,
    reactions JSONB DEFAULT '[]',
    delivered_at TIMESTAMP WITH TIME ZONE,
    read_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Essential Performance Indexes for Large Scale (100k+ users)
CREATE INDEX IF NOT EXISTS idx_messages_chat_id ON public.messages(chat_id);
CREATE INDEX IF NOT EXISTS idx_messages_created_at ON public.messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_sender_id ON public.messages(sender_id);
CREATE INDEX IF NOT EXISTS idx_messages_chat_unread ON public.messages(chat_id, sender_id, status) WHERE status <> 'read';

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view messages in their chats" ON public.messages FOR SELECT USING (
    chat_id IN (SELECT id FROM public.chats WHERE investor_id = auth.uid() OR startup_id = auth.uid())
);
CREATE POLICY "Users can insert messages in their chats" ON public.messages FOR INSERT WITH CHECK (
    auth.uid() = sender_id AND 
    EXISTS (
        SELECT 1 FROM public.chats 
        WHERE id = messages.chat_id AND (investor_id = auth.uid() OR startup_id = auth.uid())
    )
);
CREATE POLICY "Participants can update message status and receipts" ON public.messages FOR UPDATE USING (
    EXISTS (
        SELECT 1 FROM public.chats
        WHERE id = messages.chat_id AND (investor_id = auth.uid() OR startup_id = auth.uid())
    )
) WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.chats
        WHERE id = messages.chat_id AND (investor_id = auth.uid() OR startup_id = auth.uid())
    )
);
DROP POLICY IF EXISTS "Senders can delete their unread messages" ON public.messages;
CREATE POLICY "Senders can delete their unread messages" ON public.messages FOR DELETE USING (
    auth.uid() = sender_id AND
    COALESCE(status, 'sent') <> 'read' AND
    read_at IS NULL AND
    NOT EXISTS (
        SELECT 1 FROM public.message_read_receipts r
        WHERE r.message_id = messages.id
    )
);

CREATE OR REPLACE FUNCTION public.delete_unread_message(p_message_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_uid UUID := auth.uid();
    v_msg RECORD;
    v_has_receipt BOOLEAN := FALSE;
BEGIN
    IF v_uid IS NULL THEN
        RETURN jsonb_build_object('deleted', false, 'reason', 'unauthorized');
    END IF;

    SELECT id, chat_id, sender_id, status, read_at
    INTO v_msg
    FROM public.messages
    WHERE id = p_message_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('deleted', false, 'reason', 'not_found');
    END IF;

    IF v_msg.sender_id IS DISTINCT FROM v_uid THEN
        RETURN jsonb_build_object('deleted', false, 'reason', 'forbidden');
    END IF;

    SELECT EXISTS (
        SELECT 1 FROM public.message_read_receipts r
        WHERE r.message_id = p_message_id AND r.reader_id IS DISTINCT FROM v_uid
    ) INTO v_has_receipt;

    IF COALESCE(v_msg.status, 'sent') = 'read' OR v_msg.read_at IS NOT NULL OR v_has_receipt THEN
        RETURN jsonb_build_object('deleted', false, 'reason', 'already_read', 'read_at', v_msg.read_at);
    END IF;

    DELETE FROM public.messages
    WHERE id = p_message_id
      AND sender_id = v_uid
      AND COALESCE(status, 'sent') <> 'read'
      AND read_at IS NULL;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('deleted', false, 'reason', 'already_read');
    END IF;

    RETURN jsonb_build_object('deleted', true, 'chat_id', v_msg.chat_id, 'message_id', p_message_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.delete_unread_message(UUID) TO authenticated;

-- Relational Read Receipts Table
CREATE TABLE IF NOT EXISTS public.message_read_receipts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    message_id UUID REFERENCES public.messages(id) ON DELETE CASCADE NOT NULL,
    chat_id UUID REFERENCES public.chats(id) ON DELETE CASCADE NOT NULL,
    reader_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    read_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE(message_id, reader_id)
);

CREATE INDEX IF NOT EXISTS idx_read_receipts_chat_reader ON public.message_read_receipts(chat_id, reader_id);
CREATE INDEX IF NOT EXISTS idx_read_receipts_message ON public.message_read_receipts(message_id);

ALTER TABLE public.message_read_receipts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Chat participants can view read receipts" ON public.message_read_receipts FOR SELECT USING (
    EXISTS (
        SELECT 1 FROM public.chats
        WHERE id = message_read_receipts.chat_id AND (investor_id = auth.uid() OR startup_id = auth.uid())
    )
);
CREATE POLICY "Recipients can insert their own read receipts" ON public.message_read_receipts FOR INSERT WITH CHECK (
    auth.uid() = reader_id AND
    EXISTS (
        SELECT 1 FROM public.chats
        WHERE id = message_read_receipts.chat_id AND (investor_id = auth.uid() OR startup_id = auth.uid())
    )
);
CREATE POLICY "Recipients can update their own read receipts" ON public.message_read_receipts FOR UPDATE USING (auth.uid() = reader_id) WITH CHECK (auth.uid() = reader_id);

-- Realtime Publication & Triggers for Chats / Messages / Read Receipts
ALTER TABLE public.chats REPLICA IDENTITY FULL;
ALTER TABLE public.messages REPLICA IDENTITY FULL;
ALTER TABLE public.message_read_receipts REPLICA IDENTITY FULL;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
        IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'chats') THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.chats;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'messages') THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
        END IF;
        IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'message_read_receipts') THEN
            ALTER PUBLICATION supabase_realtime ADD TABLE public.message_read_receipts;
        END IF;
    END IF;
END $$;

-- Meetings Table
CREATE TABLE IF NOT EXISTS public.meetings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    startup_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    investor_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE, -- Track meeting creator
    title TEXT,
    guest_name TEXT,
    guest_email TEXT,
    guest_avatar TEXT,
    start_time TIMESTAMP WITH TIME ZONE,
    end_time TIMESTAMP WITH TIME ZONE,
    duration INTEGER,
    type TEXT,
    status TEXT DEFAULT 'pending',
    meeting_link TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='meetings' AND column_name='startup_id') THEN
        ALTER TABLE public.meetings ADD COLUMN startup_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='meetings' AND column_name='investor_id') THEN
        ALTER TABLE public.meetings ADD COLUMN investor_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='meetings' AND column_name='user_id') THEN
        ALTER TABLE public.meetings ADD COLUMN user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_meetings_startup ON public.meetings(startup_id);
CREATE INDEX IF NOT EXISTS idx_meetings_investor ON public.meetings(investor_id);
CREATE INDEX IF NOT EXISTS idx_meetings_start_time ON public.meetings(start_time);

ALTER TABLE public.meetings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view their meetings" ON public.meetings;
CREATE POLICY "Users can view their meetings" ON public.meetings FOR SELECT USING (auth.uid() = investor_id OR auth.uid() = startup_id OR auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert meetings" ON public.meetings;
CREATE POLICY "Users can insert meetings" ON public.meetings FOR INSERT WITH CHECK (auth.uid() = startup_id OR auth.uid() = investor_id OR auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can update their meetings" ON public.meetings;
CREATE POLICY "Users can update their meetings" ON public.meetings FOR UPDATE USING (auth.uid() = investor_id OR auth.uid() = startup_id OR auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can delete their meetings" ON public.meetings;
CREATE POLICY "Users can delete their meetings" ON public.meetings FOR DELETE USING (auth.uid() = investor_id OR auth.uid() = startup_id OR auth.uid() = user_id);

-- Pitches Table (for multi-pitch management per founder)
CREATE TABLE IF NOT EXISTS public.pitches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    name TEXT NOT NULL,
    one_liner TEXT,
    description TEXT,
    industry TEXT,
    funding_stage TEXT,
    ask_amount NUMERIC,
    valuation_cap NUMERIC,
    website_url TEXT,
    social_media_url TEXT,
    wins TEXT[] DEFAULT '{}',
    image_url TEXT,
    video_url TEXT,
    tags TEXT[] DEFAULT '{}',
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='pitches' AND column_name='valuation_cap') THEN
        ALTER TABLE public.pitches ADD COLUMN valuation_cap NUMERIC DEFAULT 0;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='pitches' AND column_name='website_url') THEN
        ALTER TABLE public.pitches ADD COLUMN website_url TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='pitches' AND column_name='social_media_url') THEN
        ALTER TABLE public.pitches ADD COLUMN social_media_url TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='pitches' AND column_name='wins') THEN
        ALTER TABLE public.pitches ADD COLUMN wins TEXT[] DEFAULT '{}';
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_pitches_user_id ON public.pitches(user_id);

ALTER TABLE public.pitches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Pitches are viewable by everyone" ON public.pitches FOR SELECT USING (true);
CREATE POLICY "Users can insert their own pitches" ON public.pitches FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update their own pitches" ON public.pitches FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete their own pitches" ON public.pitches FOR DELETE USING (auth.uid() = user_id);

-- Community Topics Table (for community discussion topics)
CREATE TABLE IF NOT EXISTS public.community_topics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT UNIQUE NOT NULL,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    post_count INTEGER DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_community_topics_name ON public.community_topics(name);

ALTER TABLE public.community_topics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Topics are viewable by everyone" ON public.community_topics FOR SELECT USING (true);
CREATE POLICY "Authenticated users can create topics" ON public.community_topics FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "Topic creators can delete topics" ON public.community_topics FOR DELETE USING (auth.uid() = created_by);

-- Topic column on community posts
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='community_posts' AND column_name='topic') THEN
        ALTER TABLE public.community_posts ADD COLUMN topic TEXT;
        CREATE INDEX IF NOT EXISTS idx_cm_posts_topic ON public.community_posts(topic);
    END IF;
END $$;

-- ==============================================================================
-- ACCOUNT DEACTIVATION & SECURE DELETION MIGRATION
-- Run this in Supabase SQL Editor to enable full Deactivation and Cascading Deletion
-- ==============================================================================

-- 1. Ensure Profile Deactivation Columns Exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='is_active') THEN
        ALTER TABLE public.profiles ADD COLUMN is_active BOOLEAN DEFAULT true;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='deactivated_at') THEN
        ALTER TABLE public.profiles ADD COLUMN deactivated_at TIMESTAMP WITH TIME ZONE;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='deactivation_reason') THEN
        ALTER TABLE public.profiles ADD COLUMN deactivation_reason TEXT;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='profiles' AND column_name='age') THEN
        ALTER TABLE public.profiles ADD COLUMN age INTEGER;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='pitches' AND column_name='is_active') THEN
        ALTER TABLE public.pitches ADD COLUMN is_active BOOLEAN DEFAULT true;
    END IF;
END $$;

-- 2. Ensure RLS Policies Allow Profile Updates & Deletion
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile" 
ON public.profiles FOR UPDATE 
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can delete their own profile" ON public.profiles;
CREATE POLICY "Users can delete their own profile" 
ON public.profiles FOR DELETE 
USING (auth.uid() = id);

-- 3. Stored Procedure for Cascading Self-Deletion (Strictly caller-authorized)
CREATE OR REPLACE FUNCTION public.delete_user_account(user_id_to_delete UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Only the account owner (or backend service_role) may invoke deletion
    IF auth.role() <> 'service_role' AND (auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM user_id_to_delete) THEN
        RAISE EXCEPTION 'Unauthorized: cannot delete another user account';
    END IF;

    -- Delete all user data in foreign key order
    DELETE FROM public.community_comments WHERE user_id = user_id_to_delete;
    DELETE FROM public.community_posts WHERE author_id = user_id_to_delete;
    DELETE FROM public.meetings WHERE user_id = user_id_to_delete OR startup_id = user_id_to_delete OR investor_id = user_id_to_delete;
    DELETE FROM public.swipes WHERE user_id = user_id_to_delete OR startup_id = user_id_to_delete;
    DELETE FROM public.pitches WHERE user_id = user_id_to_delete;
    DELETE FROM public.startup_metrics WHERE startup_id = user_id_to_delete;
    DELETE FROM public.startups WHERE id = user_id_to_delete;
    DELETE FROM public.message_read_receipts WHERE reader_id = user_id_to_delete;
    DELETE FROM public.messages WHERE sender_id = user_id_to_delete;
    DELETE FROM public.chats WHERE startup_id = user_id_to_delete OR investor_id = user_id_to_delete;
    DELETE FROM public.reports WHERE reporter_id = user_id_to_delete OR reported_profile_id = user_id_to_delete;
    DELETE FROM public.subscription_transactions WHERE user_id = user_id_to_delete;
    DELETE FROM public.profiles WHERE id = user_id_to_delete;

    RETURN TRUE;
EXCEPTION
    WHEN OTHERS THEN
        RAISE NOTICE 'Error in delete_user_account: %', SQLERRM;
        RETURN FALSE;
END;
$$;

-- Restrict execution permissions
REVOKE ALL ON FUNCTION public.delete_user_account(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delete_user_account(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_user_account(UUID) TO service_role;

-- ==============================================================================
-- BLOGS TABLE & ADMIN EXCLUSIVE ACCESS (RLS)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.blogs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    slug TEXT UNIQUE,
    company TEXT DEFAULT 'CONNECTUP',
    excerpt TEXT NOT NULL,
    content TEXT NOT NULL,
    category TEXT DEFAULT 'Ecosystem & Market',
    badge TEXT DEFAULT 'DISPATCH',
    author TEXT DEFAULT 'ConnectUp Editorial',
    author_role TEXT DEFAULT 'Editorial Lead',
    author_avatar TEXT,
    date TEXT DEFAULT to_char(now(), 'Mon DD, YYYY'),
    read_time TEXT DEFAULT '5 min read',
    image TEXT NOT NULL,
    featured BOOLEAN DEFAULT false,
    published BOOLEAN DEFAULT true,
    views TEXT DEFAULT '1.2k',
    views_count INTEGER DEFAULT 120,
    takeaways TEXT[] DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_blogs_created_at ON public.blogs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_blogs_published ON public.blogs(published);
CREATE INDEX IF NOT EXISTS idx_blogs_category ON public.blogs(category);
CREATE INDEX IF NOT EXISTS idx_blogs_featured ON public.blogs(featured);

CREATE OR REPLACE FUNCTION public.handle_blogs_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_blogs_updated_at ON public.blogs;
CREATE TRIGGER trg_blogs_updated_at
    BEFORE UPDATE ON public.blogs
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_blogs_updated_at();

ALTER TABLE public.blogs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view published blogs" ON public.blogs;
DROP POLICY IF EXISTS "Admins can view all blogs" ON public.blogs;
DROP POLICY IF EXISTS "Admins can insert blogs" ON public.blogs;
DROP POLICY IF EXISTS "Admins can update blogs" ON public.blogs;
DROP POLICY IF EXISTS "Admins can delete blogs" ON public.blogs;

CREATE POLICY "Public can view published blogs"
ON public.blogs FOR SELECT
USING (published = true);

CREATE POLICY "Admins can view all blogs"
ON public.blogs FOR SELECT
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles 
        WHERE profiles.id = auth.uid() 
        AND profiles.role = 'ADMIN'
    )
);

CREATE POLICY "Admins can insert blogs"
ON public.blogs FOR INSERT
TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.profiles 
        WHERE profiles.id = auth.uid() 
        AND profiles.role = 'ADMIN'
    )
);

CREATE POLICY "Admins can update blogs"
ON public.blogs FOR UPDATE
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles 
        WHERE profiles.id = auth.uid() 
        AND profiles.role = 'ADMIN'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.profiles 
        WHERE profiles.id = auth.uid() 
        AND profiles.role = 'ADMIN'
    )
);

CREATE POLICY "Admins can delete blogs"
ON public.blogs FOR DELETE
TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.profiles 
        WHERE profiles.id = auth.uid() 
        AND profiles.role = 'ADMIN'
    )
);

-- ==============================================================================
-- ADMIN USER LIFECYCLE RPC & RLS
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.admin_set_user_active(
    target_user_id UUID,
    set_active BOOLEAN,
    reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    caller_role TEXT;
    clean_reason TEXT;
    now_ts TIMESTAMP WITH TIME ZONE := timezone('utc'::text, now());
BEGIN
    IF auth.role() <> 'service_role' THEN
        IF auth.uid() IS NULL THEN
            RAISE EXCEPTION 'Unauthorized: authentication required';
        END IF;

        SELECT UPPER(COALESCE(role, '')) INTO caller_role
        FROM public.profiles
        WHERE id = auth.uid();

        IF caller_role <> 'ADMIN' THEN
            RAISE EXCEPTION 'Forbidden: administrator privileges required';
        END IF;

        IF auth.uid() = target_user_id AND set_active = false THEN
            RAISE EXCEPTION 'Cannot deactivate your own administrator account';
        END IF;
    END IF;

    IF set_active THEN
        clean_reason := NULL;
    ELSE
        clean_reason := LEFT(COALESCE(NULLIF(BTRIM(reason), ''), 'Deactivated by administrator'), 500);
    END IF;

    UPDATE public.profiles
    SET
        is_active = set_active,
        deactivated_at = CASE WHEN set_active THEN NULL ELSE now_ts END,
        deactivation_reason = clean_reason,
        updated_at = now_ts
    WHERE id = target_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'User profile not found';
    END IF;

    UPDATE public.pitches
    SET
        is_active = set_active,
        updated_at = now_ts
    WHERE user_id = target_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'user_id', target_user_id,
        'is_active', set_active,
        'deactivated_at', CASE WHEN set_active THEN NULL ELSE now_ts END,
        'deactivation_reason', clean_reason
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_user_active(UUID, BOOLEAN, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_user_active(UUID, BOOLEAN, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_user_active(UUID, BOOLEAN, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.is_caller_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = auth.uid()
        AND UPPER(COALESCE(p.role, '')) = 'ADMIN'
    );
$$;

REVOKE ALL ON FUNCTION public.is_caller_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_caller_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_caller_admin() TO service_role;

DROP POLICY IF EXISTS "Admins can update profiles" ON public.profiles;
CREATE POLICY "Admins can update profiles"
ON public.profiles FOR UPDATE
TO authenticated
USING (public.is_caller_admin())
WITH CHECK (public.is_caller_admin());

DROP POLICY IF EXISTS "Admins can update pitches" ON public.pitches;
CREATE POLICY "Admins can update pitches"
ON public.pitches FOR UPDATE
TO authenticated
USING (public.is_caller_admin())
WITH CHECK (public.is_caller_admin());

CREATE OR REPLACE FUNCTION public.admin_set_user_plan(
    target_user_id UUID,
    target_plan TEXT,
    target_billing_cycle TEXT DEFAULT 'yearly',
    record_transaction BOOLEAN DEFAULT false
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    clean_plan TEXT := LOWER(BTRIM(COALESCE(target_plan, '')));
    clean_cycle TEXT := LOWER(BTRIM(COALESCE(target_billing_cycle, 'yearly')));
    now_ts TIMESTAMP WITH TIME ZONE := timezone('utc'::text, now());
    end_ts TIMESTAMP WITH TIME ZONE := NULL;
    tx_amount NUMERIC(12,2) := 0;
    tx_ref TEXT := NULL;
BEGIN
    IF auth.role() <> 'service_role' THEN
        IF auth.uid() IS NULL THEN
            RAISE EXCEPTION 'Unauthorized: authentication required';
        END IF;

        IF NOT public.is_caller_admin() THEN
            RAISE EXCEPTION 'Forbidden: administrator privileges required';
        END IF;
    END IF;

    IF clean_plan NOT IN ('free', 'pro') THEN
        RAISE EXCEPTION 'Invalid plan: must be free or pro';
    END IF;

    IF clean_plan = 'pro' THEN
        IF clean_cycle NOT IN ('monthly', 'yearly', 'trial') THEN
            clean_cycle := 'yearly';
        END IF;
        end_ts := CASE
            WHEN clean_cycle = 'monthly' THEN now_ts + INTERVAL '1 month'
            WHEN clean_cycle = 'trial' THEN now_ts + INTERVAL '7 days'
            ELSE now_ts + INTERVAL '1 year'
        END;
        tx_amount := CASE
            WHEN clean_cycle = 'monthly' THEN 5
            WHEN clean_cycle = 'trial' THEN 0
            ELSE 29
        END;
    ELSE
        clean_cycle := NULL;
        end_ts := NULL;
    END IF;

    PERFORM set_config('app.allow_admin_plan_rpc', 'true', true);

    UPDATE public.profiles
    SET
        plan = clean_plan,
        subscription_tier = clean_plan,
        subscription_status = CASE WHEN clean_plan = 'pro' THEN 'active' ELSE 'inactive' END,
        billing_cycle = clean_cycle,
        subscription_end_date = end_ts,
        updated_at = now_ts
    WHERE id = target_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'User profile not found';
    END IF;

    IF clean_plan = 'pro' AND record_transaction THEN
        tx_ref := 'admin_grant_' || target_user_id::text || '_' || floor(EXTRACT(EPOCH FROM now_ts) * 1000)::bigint::text;
        INSERT INTO public.subscription_transactions (
            user_id,
            amount,
            currency,
            reference,
            status,
            tier,
            billing_cycle,
            provider,
            created_at
        ) VALUES (
            target_user_id,
            tx_amount,
            'USD',
            tx_ref,
            'completed',
            'pro',
            clean_cycle,
            'Manual Grant',
            now_ts
        );
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'user_id', target_user_id,
        'plan', clean_plan,
        'subscription_tier', clean_plan,
        'subscription_status', CASE WHEN clean_plan = 'pro' THEN 'active' ELSE 'inactive' END,
        'billing_cycle', clean_cycle,
        'subscription_end_date', end_ts,
        'reference', tx_ref
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_user_plan(UUID, TEXT, TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_user_plan(UUID, TEXT, TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_user_plan(UUID, TEXT, TEXT, BOOLEAN) TO service_role;

DROP POLICY IF EXISTS "Admins can view all transactions" ON public.subscription_transactions;
CREATE POLICY "Admins can view all transactions"
ON public.subscription_transactions FOR SELECT
TO authenticated
USING (public.is_caller_admin());

DROP POLICY IF EXISTS "Admins can view all reports" ON public.reports;
CREATE POLICY "Admins can view all reports"
ON public.reports FOR SELECT
TO authenticated
USING (public.is_caller_admin());

DROP POLICY IF EXISTS "Admins can delete reports" ON public.reports;
CREATE POLICY "Admins can delete reports"
ON public.reports FOR DELETE
TO authenticated
USING (public.is_caller_admin());

CREATE OR REPLACE FUNCTION public.admin_set_user_role(
    target_user_id UUID,
    target_role TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    clean_role TEXT := UPPER(BTRIM(COALESCE(target_role, '')));
    now_ts TIMESTAMP WITH TIME ZONE := timezone('utc'::text, now());
BEGIN
    IF auth.role() <> 'service_role' THEN
        IF auth.uid() IS NULL THEN
            RAISE EXCEPTION 'Unauthorized: authentication required';
        END IF;

        IF NOT public.is_caller_admin() THEN
            RAISE EXCEPTION 'Forbidden: administrator privileges required';
        END IF;

        IF auth.uid() = target_user_id AND clean_role <> 'ADMIN' THEN
            RAISE EXCEPTION 'Cannot remove your own administrator role';
        END IF;
    END IF;

    IF clean_role NOT IN ('FOUNDER', 'INVESTOR', 'ADMIN', 'MEMBER') THEN
        RAISE EXCEPTION 'Invalid role: must be FOUNDER, INVESTOR, ADMIN, or MEMBER';
    END IF;

    PERFORM set_config('app.allow_admin_plan_rpc', 'true', true);

    UPDATE public.profiles
    SET role = clean_role, updated_at = now_ts
    WHERE id = target_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'User profile not found';
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'user_id', target_user_id,
        'role', clean_role
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_user_role(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_user_role(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_user_role(UUID, TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_refund_subscription(
    target_transaction_id UUID,
    target_user_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    tx_user_id UUID;
    now_ts TIMESTAMP WITH TIME ZONE := timezone('utc'::text, now());
BEGIN
    IF auth.role() <> 'service_role' THEN
        IF auth.uid() IS NULL THEN
            RAISE EXCEPTION 'Unauthorized: authentication required';
        END IF;

        IF NOT public.is_caller_admin() THEN
            RAISE EXCEPTION 'Forbidden: administrator privileges required';
        END IF;
    END IF;

    UPDATE public.subscription_transactions
    SET status = 'refunded'
    WHERE id = target_transaction_id
    RETURNING user_id INTO tx_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Transaction not found';
    END IF;

    tx_user_id := COALESCE(tx_user_id, target_user_id);

    IF tx_user_id IS NOT NULL THEN
        PERFORM set_config('app.allow_admin_plan_rpc', 'true', true);
        UPDATE public.profiles
        SET
            plan = 'free',
            subscription_tier = 'free',
            subscription_status = 'inactive',
            billing_cycle = NULL,
            subscription_end_date = NULL,
            updated_at = now_ts
        WHERE id = tx_user_id;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'transaction_id', target_transaction_id,
        'user_id', tx_user_id,
        'status', 'refunded'
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_refund_subscription(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_refund_subscription(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_refund_subscription(UUID, UUID) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_restore_refunded_subscription(
    target_transaction_id UUID,
    target_user_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    tx_user_id UUID;
    tx_status TEXT;
    tx_tier TEXT;
    tx_cycle TEXT;
    restored_plan TEXT;
    restored_end TIMESTAMP WITH TIME ZONE;
    now_ts TIMESTAMP WITH TIME ZONE := timezone('utc'::text, now());
BEGIN
    IF auth.role() <> 'service_role' THEN
        IF auth.uid() IS NULL THEN
            RAISE EXCEPTION 'Unauthorized: authentication required';
        END IF;

        IF NOT public.is_caller_admin() THEN
            RAISE EXCEPTION 'Forbidden: administrator privileges required';
        END IF;
    END IF;

    SELECT user_id, LOWER(COALESCE(status, '')), LOWER(COALESCE(tier, 'pro')), LOWER(COALESCE(billing_cycle, 'monthly'))
    INTO tx_user_id, tx_status, tx_tier, tx_cycle
    FROM public.subscription_transactions
    WHERE id = target_transaction_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Transaction not found';
    END IF;

    IF tx_status <> 'refunded' THEN
        RAISE EXCEPTION 'Only refunded transactions can be restored';
    END IF;

    UPDATE public.subscription_transactions
    SET status = 'completed'
    WHERE id = target_transaction_id;

    tx_user_id := COALESCE(tx_user_id, target_user_id);
    restored_plan := CASE WHEN tx_tier IN ('free', 'starter') THEN tx_tier ELSE 'pro' END;
    restored_end := CASE
        WHEN tx_cycle = 'yearly' THEN now_ts + interval '1 year'
        WHEN tx_cycle = 'trial' THEN now_ts + interval '7 days'
        ELSE now_ts + interval '1 month'
    END;

    IF tx_user_id IS NOT NULL THEN
        PERFORM set_config('app.allow_admin_plan_rpc', 'true', true);
        UPDATE public.profiles
        SET
            plan = restored_plan,
            subscription_tier = restored_plan,
            subscription_status = 'active',
            billing_cycle = tx_cycle,
            subscription_end_date = restored_end,
            updated_at = now_ts
        WHERE id = tx_user_id;
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'transaction_id', target_transaction_id,
        'user_id', tx_user_id,
        'status', 'completed',
        'plan', restored_plan,
        'billing_cycle', tx_cycle,
        'subscription_end_date', restored_end
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_restore_refunded_subscription(UUID, UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_restore_refunded_subscription(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_restore_refunded_subscription(UUID, UUID) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_resolve_report(
    target_report_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF auth.role() <> 'service_role' THEN
        IF auth.uid() IS NULL THEN
            RAISE EXCEPTION 'Unauthorized: authentication required';
        END IF;

        IF NOT public.is_caller_admin() THEN
            RAISE EXCEPTION 'Forbidden: administrator privileges required';
        END IF;
    END IF;

    DELETE FROM public.reports WHERE id = target_report_id;

    RETURN jsonb_build_object(
        'success', true,
        'report_id', target_report_id
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_resolve_report(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_resolve_report(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_resolve_report(UUID) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_delete_user(
    target_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF auth.role() <> 'service_role' THEN
        IF auth.uid() IS NULL THEN
            RAISE EXCEPTION 'Unauthorized: authentication required';
        END IF;

        IF NOT public.is_caller_admin() THEN
            RAISE EXCEPTION 'Forbidden: administrator privileges required';
        END IF;

        IF auth.uid() = target_user_id THEN
            RAISE EXCEPTION 'Cannot delete your own administrator account';
        END IF;
    END IF;

    DELETE FROM public.community_comments WHERE user_id = target_user_id;
    DELETE FROM public.community_posts WHERE author_id = target_user_id;
    DELETE FROM public.meetings WHERE user_id = target_user_id OR startup_id = target_user_id OR investor_id = target_user_id;
    DELETE FROM public.swipes WHERE user_id = target_user_id OR startup_id = target_user_id;
    DELETE FROM public.pitches WHERE user_id = target_user_id;
    DELETE FROM public.startup_metrics WHERE startup_id = target_user_id;
    DELETE FROM public.startups WHERE id = target_user_id;
    DELETE FROM public.message_read_receipts WHERE reader_id = target_user_id;
    DELETE FROM public.messages WHERE sender_id = target_user_id;
    DELETE FROM public.chats WHERE startup_id = target_user_id OR investor_id = target_user_id;
    DELETE FROM public.reports WHERE reporter_id = target_user_id OR reported_profile_id = target_user_id;
    DELETE FROM public.subscription_transactions WHERE user_id = target_user_id;
    DELETE FROM public.profiles WHERE id = target_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'user_id', target_user_id
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_user(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(UUID) TO service_role;

-- Staff & Delegated Feature Access (RBAC)
CREATE TABLE IF NOT EXISTS public.admin_staff (
    user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
    title TEXT NOT NULL DEFAULT 'Staff Member',
    permissions TEXT[] NOT NULL DEFAULT ARRAY['dashboards']::TEXT[],
    is_active BOOLEAN NOT NULL DEFAULT true,
    notes TEXT,
    assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.admin_staff ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_admin_permission(required_perm TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT public.is_caller_admin() OR EXISTS (
        SELECT 1
        FROM public.admin_staff s
        WHERE s.user_id = auth.uid()
          AND s.is_active = true
          AND LOWER(BTRIM(COALESCE(required_perm, ''))) = ANY (s.permissions)
    );
$$;

REVOKE ALL ON FUNCTION public.has_admin_permission(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_admin_permission(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_admin_permission(TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.get_my_admin_access()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    caller_id UUID := auth.uid();
    caller_is_admin BOOLEAN := false;
    staff_row RECORD;
BEGIN
    IF caller_id IS NULL THEN
        RETURN jsonb_build_object(
            'is_admin', false,
            'is_staff', false,
            'staff_title', NULL,
            'permissions', '[]'::jsonb
        );
    END IF;

    SELECT EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = caller_id AND UPPER(COALESCE(p.role, '')) = 'ADMIN'
    ) INTO caller_is_admin;

    IF caller_is_admin THEN
        RETURN jsonb_build_object(
            'is_admin', true,
            'is_staff', false,
            'staff_title', 'Administrator',
            'permissions', jsonb_build_array('dashboards','users','subscriptions','reports','townhall','blogs','staff','logs','settings')
        );
    END IF;

    SELECT s.title, s.permissions, s.is_active
    INTO staff_row
    FROM public.admin_staff s
    WHERE s.user_id = caller_id AND s.is_active = true;

    IF FOUND THEN
        RETURN jsonb_build_object(
            'is_admin', false,
            'is_staff', true,
            'staff_title', COALESCE(NULLIF(BTRIM(staff_row.title), ''), 'Staff Member'),
            'permissions', to_jsonb(COALESCE(staff_row.permissions, ARRAY[]::TEXT[]))
        );
    END IF;

    RETURN jsonb_build_object(
        'is_admin', false,
        'is_staff', false,
        'staff_title', NULL,
        'permissions', '[]'::jsonb
    );
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_admin_access() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_admin_access() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_admin_access() TO service_role;

DROP POLICY IF EXISTS "Users can view own staff access" ON public.admin_staff;
CREATE POLICY "Users can view own staff access"
ON public.admin_staff FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can manage all staff" ON public.admin_staff;
CREATE POLICY "Admins can manage all staff"
ON public.admin_staff FOR ALL
TO authenticated
USING (public.is_caller_admin())
WITH CHECK (public.is_caller_admin());

DROP POLICY IF EXISTS "Admins can view all transactions" ON public.subscription_transactions;
CREATE POLICY "Admins can view all transactions"
ON public.subscription_transactions FOR SELECT
TO authenticated
USING (public.has_admin_permission('subscriptions'));

DROP POLICY IF EXISTS "Admins can view all reports" ON public.reports;
CREATE POLICY "Admins can view all reports"
ON public.reports FOR SELECT
TO authenticated
USING (public.has_admin_permission('reports'));

DROP POLICY IF EXISTS "Admins can delete reports" ON public.reports;
CREATE POLICY "Admins can delete reports"
ON public.reports FOR DELETE
TO authenticated
USING (public.has_admin_permission('reports'));

CREATE OR REPLACE FUNCTION public.admin_upsert_staff(
    target_user_id UUID,
    staff_title TEXT,
    staff_permissions TEXT[],
    staff_notes TEXT DEFAULT NULL,
    staff_active BOOLEAN DEFAULT true
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    allowed_perms CONSTANT TEXT[] := ARRAY['dashboards','users','subscriptions','reports','townhall','blogs','logs','settings'];
    clean_perms TEXT[];
    clean_title TEXT := LEFT(COALESCE(NULLIF(BTRIM(staff_title), ''), 'Staff Member'), 80);
    clean_notes TEXT := NULLIF(LEFT(BTRIM(COALESCE(staff_notes, '')), 500), '');
    now_ts TIMESTAMP WITH TIME ZONE := timezone('utc'::text, now());
BEGIN
    IF auth.role() <> 'service_role' THEN
        IF auth.uid() IS NULL THEN
            RAISE EXCEPTION 'Unauthorized: authentication required';
        END IF;

        IF NOT public.is_caller_admin() THEN
            RAISE EXCEPTION 'Forbidden: administrator privileges required to manage staff';
        END IF;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = target_user_id) THEN
        RAISE EXCEPTION 'Target user profile not found';
    END IF;

    SELECT COALESCE(ARRAY_AGG(DISTINCT LOWER(BTRIM(p))), ARRAY[]::TEXT[])
    INTO clean_perms
    FROM unnest(COALESCE(staff_permissions, ARRAY[]::TEXT[])) AS p
    WHERE LOWER(BTRIM(p)) = ANY (allowed_perms);

    IF array_length(clean_perms, 1) IS NULL THEN
        RAISE EXCEPTION 'Select at least one valid feature permission for this staff member';
    END IF;

    INSERT INTO public.admin_staff (
        user_id, title, permissions, is_active, notes, assigned_by, created_at, updated_at
    ) VALUES (
        target_user_id, clean_title, clean_perms, COALESCE(staff_active, true), clean_notes, auth.uid(), now_ts, now_ts
    )
    ON CONFLICT (user_id) DO UPDATE SET
        title = EXCLUDED.title,
        permissions = EXCLUDED.permissions,
        is_active = EXCLUDED.is_active,
        notes = EXCLUDED.notes,
        assigned_by = EXCLUDED.assigned_by,
        updated_at = now_ts;

    RETURN jsonb_build_object(
        'success', true,
        'user_id', target_user_id,
        'title', clean_title,
        'permissions', to_jsonb(clean_perms),
        'is_active', COALESCE(staff_active, true),
        'notes', clean_notes,
        'updated_at', now_ts
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_upsert_staff(UUID, TEXT, TEXT[], TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_upsert_staff(UUID, TEXT, TEXT[], TEXT, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_upsert_staff(UUID, TEXT, TEXT[], TEXT, BOOLEAN) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_set_staff_active(
    target_user_id UUID,
    set_active BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    now_ts TIMESTAMP WITH TIME ZONE := timezone('utc'::text, now());
BEGIN
    IF auth.role() <> 'service_role' THEN
        IF auth.uid() IS NULL THEN
            RAISE EXCEPTION 'Unauthorized: authentication required';
        END IF;

        IF NOT public.is_caller_admin() THEN
            RAISE EXCEPTION 'Forbidden: administrator privileges required to manage staff';
        END IF;
    END IF;

    UPDATE public.admin_staff
    SET is_active = set_active, updated_at = now_ts
    WHERE user_id = target_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Staff record not found';
    END IF;

    RETURN jsonb_build_object(
        'success', true,
        'user_id', target_user_id,
        'is_active', set_active
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_staff_active(UUID, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_set_staff_active(UUID, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_staff_active(UUID, BOOLEAN) TO service_role;

CREATE OR REPLACE FUNCTION public.admin_remove_staff(
    target_user_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF auth.role() <> 'service_role' THEN
        IF auth.uid() IS NULL THEN
            RAISE EXCEPTION 'Unauthorized: authentication required';
        END IF;

        IF NOT public.is_caller_admin() THEN
            RAISE EXCEPTION 'Forbidden: administrator privileges required to manage staff';
        END IF;
    END IF;

    DELETE FROM public.admin_staff WHERE user_id = target_user_id;

    RETURN jsonb_build_object(
        'success', true,
        'user_id', target_user_id
    );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_remove_staff(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_remove_staff(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_remove_staff(UUID) TO service_role;

-- ==============================================================================
-- TOWN HALL BOARDS (SHARED ADMIN -> USER SESSIONS) + REALTIME + RSVP RPC
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.townhall_boards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    episode_tag TEXT NOT NULL DEFAULT 'Town Hall Session',
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    date TEXT NOT NULL DEFAULT 'TBD',
    time TEXT NOT NULL DEFAULT '5:00 PM UTC',
    rsvp_count INTEGER NOT NULL DEFAULT 0 CHECK (rsvp_count >= 0),
    image_url TEXT,
    status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'live', 'completed')),
    meeting_link TEXT,
    speakers TEXT,
    is_active_stage BOOLEAN NOT NULL DEFAULT false,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_townhall_boards_created_at ON public.townhall_boards(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_townhall_boards_status ON public.townhall_boards(status);
CREATE INDEX IF NOT EXISTS idx_townhall_boards_active_stage ON public.townhall_boards(is_active_stage);

CREATE OR REPLACE FUNCTION public.handle_townhall_boards_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_townhall_boards_updated_at ON public.townhall_boards;
CREATE TRIGGER trg_townhall_boards_updated_at
    BEFORE UPDATE ON public.townhall_boards
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_townhall_boards_updated_at();

ALTER TABLE public.townhall_boards ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view townhall boards" ON public.townhall_boards;
DROP POLICY IF EXISTS "Admins can insert townhall boards" ON public.townhall_boards;
DROP POLICY IF EXISTS "Admins can update townhall boards" ON public.townhall_boards;
DROP POLICY IF EXISTS "Admins can delete townhall boards" ON public.townhall_boards;

CREATE POLICY "Anyone can view townhall boards"
ON public.townhall_boards FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Admins can insert townhall boards"
ON public.townhall_boards FOR INSERT
TO authenticated
WITH CHECK (public.is_caller_admin());

CREATE POLICY "Admins can update townhall boards"
ON public.townhall_boards FOR UPDATE
TO authenticated
USING (public.is_caller_admin())
WITH CHECK (public.is_caller_admin());

CREATE POLICY "Admins can delete townhall boards"
ON public.townhall_boards FOR DELETE
TO authenticated
USING (public.is_caller_admin());

CREATE OR REPLACE FUNCTION public.toggle_townhall_board_rsvp(
    target_board_id UUID,
    is_attending BOOLEAN
)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    new_count INTEGER;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: authentication required';
    END IF;

    UPDATE public.townhall_boards
    SET rsvp_count = GREATEST(0, rsvp_count + CASE WHEN is_attending THEN 1 ELSE -1 END)
    WHERE id = target_board_id
    RETURNING rsvp_count INTO new_count;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Town Hall session not found';
    END IF;

    RETURN new_count;
END;
$$;

REVOKE ALL ON FUNCTION public.toggle_townhall_board_rsvp(UUID, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.toggle_townhall_board_rsvp(UUID, BOOLEAN) TO authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_townhall_board_rsvp(UUID, BOOLEAN) TO service_role;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = 'townhall_boards'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.townhall_boards;
    END IF;
EXCEPTION
    WHEN undefined_object THEN
        NULL;
END $$;

NOTIFY pgrst, 'reload schema';






-- ==============================================================================
-- TOWN HALL QUESTIONS & VOTES (SHARED USER -> ADMIN MODERATION) + REALTIME + RPC
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.townhall_questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    board_id UUID REFERENCES public.townhall_boards(id) ON DELETE SET NULL,
    topic TEXT NOT NULL DEFAULT 'General' CHECK (topic IN ('Fundraising', 'Product', 'GTM', 'Hiring', 'Strategy', 'General')),
    author_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    author_name TEXT NOT NULL CHECK (char_length(trim(author_name)) BETWEEN 1 AND 120),
    author_title TEXT,
    author_avatar TEXT CHECK (author_avatar IS NULL OR author_avatar ~* '^https?://'),
    question TEXT NOT NULL CHECK (char_length(trim(question)) BETWEEN 1 AND 500),
    votes_count INTEGER NOT NULL DEFAULT 0 CHECK (votes_count >= 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_townhall_questions_created_at ON public.townhall_questions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_townhall_questions_board_id ON public.townhall_questions(board_id);
CREATE INDEX IF NOT EXISTS idx_townhall_questions_votes_count ON public.townhall_questions(votes_count DESC);

CREATE TABLE IF NOT EXISTS public.townhall_question_votes (
    question_id UUID NOT NULL REFERENCES public.townhall_questions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    PRIMARY KEY (question_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_townhall_question_votes_user_id ON public.townhall_question_votes(user_id);

ALTER TABLE public.townhall_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.townhall_question_votes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view townhall questions" ON public.townhall_questions;
DROP POLICY IF EXISTS "Authenticated users can submit townhall questions" ON public.townhall_questions;
DROP POLICY IF EXISTS "Authors and admins can delete townhall questions" ON public.townhall_questions;

CREATE POLICY "Anyone can view townhall questions"
ON public.townhall_questions FOR SELECT
TO anon, authenticated
USING (true);

CREATE POLICY "Authenticated users can submit townhall questions"
ON public.townhall_questions FOR INSERT
TO authenticated
WITH CHECK (
    auth.uid() = author_id
    AND votes_count = 0
    AND char_length(trim(question)) BETWEEN 1 AND 500
);

CREATE POLICY "Authors and admins can delete townhall questions"
ON public.townhall_questions FOR DELETE
TO authenticated
USING (auth.uid() = author_id OR public.is_caller_admin());

DROP POLICY IF EXISTS "Users can view their own townhall question votes" ON public.townhall_question_votes;

CREATE POLICY "Users can view their own townhall question votes"
ON public.townhall_question_votes FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.toggle_townhall_question_vote(
    target_question_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    caller_id UUID;
    did_vote BOOLEAN;
    new_count INTEGER;
BEGIN
    caller_id := auth.uid();
    IF caller_id IS NULL THEN
        RAISE EXCEPTION 'Unauthorized: authentication required';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.townhall_questions WHERE id = target_question_id) THEN
        RAISE EXCEPTION 'Question not found';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.townhall_question_votes
        WHERE question_id = target_question_id
          AND user_id = caller_id
    ) THEN
        DELETE FROM public.townhall_question_votes
        WHERE question_id = target_question_id
          AND user_id = caller_id;
        did_vote := false;
    ELSE
        INSERT INTO public.townhall_question_votes (question_id, user_id)
        VALUES (target_question_id, caller_id)
        ON CONFLICT (question_id, user_id) DO NOTHING;
        did_vote := true;
    END IF;

    SELECT COUNT(*)::INTEGER
    INTO new_count
    FROM public.townhall_question_votes
    WHERE question_id = target_question_id;

    UPDATE public.townhall_questions
    SET votes_count = new_count
    WHERE id = target_question_id;

    RETURN jsonb_build_object(
        'votes', new_count,
        'has_voted', did_vote
    );
END;
$$;

REVOKE ALL ON FUNCTION public.toggle_townhall_question_vote(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.toggle_townhall_question_vote(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.toggle_townhall_question_vote(UUID) TO service_role;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = 'townhall_questions'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.townhall_questions;
    END IF;
EXCEPTION
    WHEN undefined_object THEN
        NULL;
END $$;

NOTIFY pgrst, 'reload schema';
