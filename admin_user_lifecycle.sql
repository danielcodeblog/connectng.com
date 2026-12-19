-- ==============================================================================
-- ADMIN USER LIFECYCLE: DEACTIVATE / REACTIVATE ACCOUNTS SAFELY
-- Run this in the Supabase SQL Editor to enable admin-driven deactivation.
-- ==============================================================================

-- 1. Ensure lifecycle columns exist on profiles and pitches
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'is_active') THEN
        ALTER TABLE public.profiles ADD COLUMN is_active BOOLEAN DEFAULT true;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'deactivated_at') THEN
        ALTER TABLE public.profiles ADD COLUMN deactivated_at TIMESTAMP WITH TIME ZONE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'deactivation_reason') THEN
        ALTER TABLE public.profiles ADD COLUMN deactivation_reason TEXT;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'pitches' AND column_name = 'is_active') THEN
        ALTER TABLE public.pitches ADD COLUMN is_active BOOLEAN DEFAULT true;
    END IF;
END $$;

-- 2. Secure RPC for Admins to deactivate/reactivate any non-self user atomically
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

-- 2b. Recursion-safe admin check helper for RLS policies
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

-- 3. Admin RLS update policies for profiles & pitches (strictly role = 'ADMIN')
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

NOTIFY pgrst, reload_schema;
