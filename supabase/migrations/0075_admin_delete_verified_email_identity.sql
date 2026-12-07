-- Login can recover a portal profile by email when its stored auth_user_id is
-- stale. Keep deletion secure by accepting that identity only when Supabase
-- confirms the caller's email and it matches the administrator profile.

BEGIN;

CREATE OR REPLACE FUNCTION public.admin_delete_user(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions
AS $$
DECLARE
  v_caller_uid uuid;
  v_public_user_id uuid;
  v_auth_user_id uuid;
  v_deleted_count integer := 0;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'A user ID is required.' USING ERRCODE = '22023';
  END IF;

  v_caller_uid := auth.uid();
  IF v_caller_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication is required to delete a user.' USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.users u
    LEFT JOIN public.roles r ON r.id = u.role_id
    WHERE (
        u.auth_user_id = v_caller_uid
        OR u.id = v_caller_uid
        OR EXISTS (
          SELECT 1
          FROM auth.users caller_auth
          WHERE caller_auth.id = v_caller_uid
            AND caller_auth.email_confirmed_at IS NOT NULL
            AND lower(caller_auth.email) = lower(u.email)
        )
      )
      AND (
        regexp_replace(lower(coalesce(r.name, '')), '[^a-z0-9]+', '_', 'g') IN ('super_admin', 'main_pastor', 'national_admin', 'church_admin')
        OR lower(coalesce(r.display_name, '')) IN ('super admin', 'main pastor', 'national admin', 'church admin', 'administrador')
        OR regexp_replace(lower(coalesce(u.metadata->>'role_name', u.metadata->>'role', '')), '[^a-z0-9]+', '_', 'g') IN ('super_admin', 'main_pastor', 'national_admin', 'church_admin')
      )
  ) THEN
    RAISE EXCEPTION 'Only administrators can delete users.' USING ERRCODE = '42501';
  END IF;

  SELECT u.id, u.auth_user_id
    INTO v_public_user_id, v_auth_user_id
  FROM public.users u
  WHERE u.id = p_user_id OR u.auth_user_id = p_user_id
  ORDER BY (u.id = p_user_id) DESC
  LIMIT 1
  FOR UPDATE;

  IF v_public_user_id IS NULL THEN
    RAISE EXCEPTION 'The requested user profile was not found.' USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM public.cell_user_assignments
  WHERE user_id = v_public_user_id OR user_id = v_auth_user_id;

  DELETE FROM public.users WHERE id = v_public_user_id;
  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
  IF v_deleted_count <> 1 THEN
    RAISE EXCEPTION 'The user profile was not deleted.' USING ERRCODE = 'P0001';
  END IF;

  IF v_auth_user_id IS NOT NULL THEN
    DELETE FROM auth.users WHERE id = v_auth_user_id;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'deleted_user_id', v_public_user_id,
    'auth_user_deleted', v_auth_user_id IS NOT NULL
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_user(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(uuid) TO authenticated;

COMMIT;

NOTIFY pgrst, 'reload schema';
