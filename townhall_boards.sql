-- ==============================================================================
-- TOWN HALL BOARDS (SHARED ADMIN -> USER SESSIONS) + REALTIME + RSVP RPC
-- Run this once in the Supabase SQL Editor.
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

-- All users (authenticated or public preview) can read published Town Hall boards
CREATE POLICY "Anyone can view townhall boards"
ON public.townhall_boards FOR SELECT
TO anon, authenticated
USING (true);

-- Only admins can create, edit, or delete Town Hall boards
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

-- Safe RPC for authenticated members to toggle RSVP count without direct UPDATE access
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

-- Enable Realtime updates so users see newly published sessions immediately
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
