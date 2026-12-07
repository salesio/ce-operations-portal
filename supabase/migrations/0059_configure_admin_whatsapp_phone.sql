-- Migration 0059: Configure Super Admin WhatsApp Phone (+258845942760) & Real-Time Department Notification Preferences

-- 1. Update Super Admin user (Salésio Machava) with WhatsApp phone +258845942760
UPDATE public.users
SET
  phone = '+258845942760',
  updated_at = timezone('utc', now())
WHERE id = '9691d45a-e613-4fa3-8cb5-43955f39aa66'
   OR lower(email) = 'admin@embaixadadecristo.org';

-- 2. Upsert Admin WhatsApp Notification Preference for all departments
INSERT INTO public.notification_preferences (
  user_id,
  module_key,
  category,
  in_app_enabled,
  email_enabled,
  sms_enabled,
  whatsapp_enabled,
  push_enabled,
  urgent_only,
  digest_frequency,
  metadata
)
SELECT
  id,
  'all',
  'admin_whatsapp',
  true,
  true,
  false,
  true,
  true,
  false,
  'instant',
  jsonb_build_object(
    'admin_whatsapp_phone', '+258845942760',
    'all_departments', true,
    'media_schedules', true
  )
FROM public.users
WHERE id = '9691d45a-e613-4fa3-8cb5-43955f39aa66'
   OR lower(email) = 'admin@embaixadadecristo.org'
ON CONFLICT (user_id, module_key)
DO UPDATE SET
  whatsapp_enabled = true,
  in_app_enabled = true,
  push_enabled = true,
  digest_frequency = 'instant',
  metadata = COALESCE(public.notification_preferences.metadata, '{}'::jsonb) || jsonb_build_object(
    'admin_whatsapp_phone', '+258845942760',
    'all_departments', true,
    'media_schedules', true
  ),
  updated_at = timezone('utc', now());
