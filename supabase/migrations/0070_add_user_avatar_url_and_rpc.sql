-- Migration 0070: Cross-device persistent user profile avatars in public.users
-- Adds public.users.avatar_url and SECURITY DEFINER RPCs (set_user_avatar / get_user_avatar)
-- so profile pictures sync across all browsers and mobile devices immediately upon login.

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS avatar_url text;

CREATE OR REPLACE FUNCTION public.set_user_avatar(
  p_user_id uuid DEFAULT NULL,
  p_email text DEFAULT NULL,
  p_avatar_url text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text := lower(trim(coalesce(p_email, '')));
  v_updated integer := 0;
BEGIN
  UPDATE public.users
  SET
    avatar_url = nullif(coalesce(p_avatar_url, ''), ''),
    metadata = jsonb_set(coalesce(metadata, '{}'::jsonb), '{avatar_url}', to_jsonb(coalesce(p_avatar_url, '')), true),
    updated_at = now()
  WHERE (p_user_id IS NOT NULL AND (id = p_user_id OR auth_user_id = p_user_id))
     OR (v_email <> '' AND lower(email) = v_email);

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN jsonb_build_object('ok', v_updated > 0, 'updated', v_updated);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_user_avatar(
  p_user_id uuid DEFAULT NULL,
  p_email text DEFAULT NULL
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email text := lower(trim(coalesce(p_email, '')));
  v_avatar text := '';
BEGIN
  SELECT coalesce(nullif(avatar_url, ''), nullif(metadata->>'avatar_url', ''), '')
  INTO v_avatar
  FROM public.users
  WHERE (p_user_id IS NOT NULL AND (id = p_user_id OR auth_user_id = p_user_id))
     OR (v_email <> '' AND lower(email) = v_email)
  ORDER BY updated_at DESC NULLS LAST
  LIMIT 1;

  RETURN coalesce(v_avatar, '');
END;
$$;

GRANT EXECUTE ON FUNCTION public.set_user_avatar(uuid, text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_user_avatar(uuid, text) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
