-- Migration 0073: Sanitize auth.users raw_user_meta_data to prevent bloated JWT tokens (HTTP 431)
--
-- GoTrue/Supabase Auth embeds raw_user_meta_data directly into JWT access tokens.
-- When avatar_url is stored as an inlined base64 data:image URL inside raw_user_meta_data,
-- the JWT token exceeds standard HTTP header limits (> 20-30KB).
-- Proxies (Caddy/Envoy/Nginx) reject all authenticated API requests with:
--   431 Request Header Fields Too Large
-- which breaks API calls for users whose profiles had base64 avatars in auth.users metadata.
--
-- Avatars belong in public.users.avatar_url, which is indexed and fetched on demand.

-- 1. Ensure avatars stored in auth.users are preserved in public.users before stripping
UPDATE public.users u
SET avatar_url = au.raw_user_meta_data->>'avatar_url'
FROM auth.users au
WHERE (u.auth_user_id = au.id OR lower(u.email) = lower(au.email))
  AND au.raw_user_meta_data->>'avatar_url' LIKE 'data:image%'
  AND (u.avatar_url IS NULL OR u.avatar_url = '');

-- 2. Strip avatar_url from raw_user_meta_data across auth.users
UPDATE auth.users
SET raw_user_meta_data = raw_user_meta_data - 'avatar_url'
WHERE raw_user_meta_data->>'avatar_url' LIKE 'data:image%';

NOTIFY pgrst, 'reload schema';
