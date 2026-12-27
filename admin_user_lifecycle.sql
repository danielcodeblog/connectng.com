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

-- 4. Allow verified admin plan updates exclusively via public.admin_set_user_plan()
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

-- 5. Secure RPC for Admins to update a user's subscription plan (free / pro)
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

-- 6. Admin RLS policies for viewing transactions & managing reports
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

-- 7. Secure RPC for Admins to update a user's role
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

-- 8. Secure RPC for Admins to refund a subscription transaction and downgrade seat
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

-- 8b. Secure RPC for Admins to restore (undo) a refunded subscription transaction and reinstate seat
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

-- 9. Secure RPC for Admins to resolve/delete a report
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

-- 10. Secure RPC for Admins to delete a non-self user profile and associated data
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

-- 11. Staff & Delegated Feature Access (RBAC)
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

-- Helper: true if caller is a full ADMIN OR an active staff member with required_perm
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

-- Helper: returns the authenticated caller's own admin / staff access descriptor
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

-- RLS policies on public.admin_staff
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

-- Extend read/write RLS for delegated staff permissions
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

-- Allow staff with 'reports' permission to resolve reports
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

        IF NOT public.has_admin_permission('reports') THEN
            RAISE EXCEPTION 'Forbidden: reports moderation permission required';
        END IF;
    END IF;

    DELETE FROM public.reports WHERE id = target_report_id;

    RETURN jsonb_build_object(
        'success', true,
        'report_id', target_report_id
    );
END;
$$;

-- Allow staff with 'users' permission to deactivate/reactivate non-admin accounts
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
    target_role TEXT;
    clean_reason TEXT;
    now_ts TIMESTAMP WITH TIME ZONE := timezone('utc'::text, now());
BEGIN
    IF auth.role() <> 'service_role' THEN
        IF auth.uid() IS NULL THEN
            RAISE EXCEPTION 'Unauthorized: authentication required';
        END IF;

        IF NOT public.has_admin_permission('users') THEN
            RAISE EXCEPTION 'Forbidden: user management permission required';
        END IF;

        IF auth.uid() = target_user_id AND set_active = false THEN
            RAISE EXCEPTION 'Cannot deactivate your own account';
        END IF;

        SELECT UPPER(COALESCE(role, '')) INTO target_role
        FROM public.profiles
        WHERE id = target_user_id;

        IF target_role = 'ADMIN' AND NOT public.is_caller_admin() THEN
            RAISE EXCEPTION 'Forbidden: only full administrators can modify admin accounts';
        END IF;
    END IF;

    IF set_active THEN
        clean_reason := NULL;
    ELSE
        clean_reason := LEFT(COALESCE(NULLIF(BTRIM(reason), ''), 'Deactivated by staff'), 500);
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

-- Staff Management RPCs (strictly full ADMIN only)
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

NOTIFY pgrst, reload_schema;
