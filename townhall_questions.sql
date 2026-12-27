-- ==============================================================================
-- TOWN HALL QUESTIONS & VOTES (SHARED USER -> ADMIN MODERATION) + REALTIME + RPC
-- Run this once in the Supabase SQL Editor.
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

-- All users can view submitted Town Hall questions
CREATE POLICY "Anyone can view townhall questions"
ON public.townhall_questions FOR SELECT
TO anon, authenticated
USING (true);

-- Only signed-in users can submit questions (votes_count starts at 0 and is toggled via RPC)
CREATE POLICY "Authenticated users can submit townhall questions"
ON public.townhall_questions FOR INSERT
TO authenticated
WITH CHECK (
    auth.uid() = author_id
    AND votes_count = 0
    AND char_length(trim(question)) BETWEEN 1 AND 500
);

-- Authors can remove their own questions, and admins can moderate/remove any question
CREATE POLICY "Authors and admins can delete townhall questions"
ON public.townhall_questions FOR DELETE
TO authenticated
USING (auth.uid() = author_id OR public.is_caller_admin());

DROP POLICY IF EXISTS "Users can view their own townhall question votes" ON public.townhall_question_votes;

-- Users can read only their own vote records (direct writes go through the RPC below)
CREATE POLICY "Users can view their own townhall question votes"
ON public.townhall_question_votes FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

-- Atomic RPC for authenticated members to upvote / un-upvote a question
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

-- Enable Realtime updates so Admin moderation and Community users stay in sync immediately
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
