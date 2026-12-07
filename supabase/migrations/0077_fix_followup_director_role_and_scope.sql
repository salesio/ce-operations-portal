-- Create the distinct group follow-up director role and repair this group assignment.
BEGIN;
INSERT INTO public.roles (id, name, display_name, level, default_scope, is_system_role, status, metadata)
VALUES ('fe947228-39a1-4d1a-a483-750070fb3c26', 'cell_group_followup_director', 'Cell Group Follow-up Director', 2, 'cell_group', true, 'Active', '{"scope":"cell_group"}'::jsonb)
ON CONFLICT (id) DO UPDATE SET name=EXCLUDED.name, display_name=EXCLUDED.display_name, level=EXCLUDED.level, default_scope=EXCLUDED.default_scope, is_system_role=EXCLUDED.is_system_role, status=EXCLUDED.status, metadata=EXCLUDED.metadata, updated_at=now();

CREATE OR REPLACE FUNCTION public.admin_provision_user(p_email text, p_password text DEFAULT NULL::text, p_full_name text DEFAULT ''::text, p_role_name text DEFAULT 'Cell Leader'::text, p_church_id uuid DEFAULT NULL::uuid, p_cell_group_id uuid DEFAULT NULL::uuid, p_cell_id uuid DEFAULT NULL::uuid, p_assigned_cells jsonb DEFAULT '[]'::jsonb, p_assigned_cell_groups jsonb DEFAULT '[]'::jsonb, p_department_permissions jsonb DEFAULT '["cellReports"]'::jsonb, p_status text DEFAULT 'Active'::text, p_cannot_create_classes boolean DEFAULT false, p_can_view_all_churches boolean DEFAULT false, p_user_id uuid DEFAULT NULL::uuid, p_phone text DEFAULT NULL::text, p_tratamento text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'extensions'
AS $function$
DECLARE
  v_user_id uuid;
  v_auth_user_id uuid;
  v_email text;
  v_role_id uuid;
  v_role_lookup text;
  v_church_name text := '';
  v_cell_group_name text := '';
  v_cell_name text := '';
  v_assigned_cells text[] := ARRAY[]::text[];
  v_assigned_cell_groups text[] := ARRAY[]::text[];
  v_dept_perms text[] := ARRAY[]::text[];
  v_meta jsonb;
  v_now timestamptz := now();
  v_identity_id uuid;
BEGIN
  v_email := lower(trim(p_email));
  IF v_email IS NULL OR v_email = '' THEN
    RAISE EXCEPTION 'Email is required for user provisioning';
  END IF;

  -- 1. Resolve Application User ID (v_user_id) and Auth User ID (v_auth_user_id)
  -- Always prioritize existing records by email first so new client UUIDs never collide with users_email_key
  SELECT id, auth_user_id INTO v_user_id, v_auth_user_id
  FROM public.users
  WHERE lower(email) = v_email
  LIMIT 1;

  IF v_auth_user_id IS NULL THEN
    SELECT id INTO v_auth_user_id FROM auth.users WHERE lower(email) = v_email LIMIT 1;
  END IF;

  IF v_user_id IS NULL AND p_user_id IS NOT NULL THEN
    SELECT id, auth_user_id INTO v_user_id, v_auth_user_id
    FROM public.users
    WHERE id = p_user_id OR auth_user_id = p_user_id
    LIMIT 1;
    IF v_user_id IS NULL THEN
      v_user_id := p_user_id;
    END IF;
    IF v_auth_user_id IS NULL THEN
      SELECT id INTO v_auth_user_id FROM auth.users WHERE id = p_user_id LIMIT 1;
    END IF;
  END IF;

  IF v_auth_user_id IS NULL THEN
    v_auth_user_id := COALESCE(v_user_id, extensions.gen_random_uuid());
  END IF;

  IF v_user_id IS NULL THEN
    v_user_id := v_auth_user_id;
  END IF;

  -- 2. Resolve Role ID from public.roles (including PT/EN aliases)
  v_role_lookup := CASE lower(trim(coalesce(p_role_name, '')))
    WHEN 'cell assistant' THEN 'assistant_cell_leader'
    WHEN 'assistant cell leader' THEN 'assistant_cell_leader'
    WHEN 'assistente de célula' THEN 'assistant_cell_leader'
    WHEN 'assistente de celula' THEN 'assistant_cell_leader'
    WHEN 'cell follow-up head' THEN 'assistant_cell_leader'
    WHEN 'cell follow up head' THEN 'assistant_cell_leader'
    WHEN 'cell leader' THEN 'cell_leader'
    WHEN 'líder de célula' THEN 'cell_leader'
    WHEN 'lider de celula' THEN 'cell_leader'
    WHEN 'cell group leader' THEN 'cell_group_leader'
    WHEN 'cell group assistant' THEN 'cell_group_leader'
    WHEN 'cell group follow-up director' THEN 'cell_group_followup_director'
    ELSE lower(replace(trim(coalesce(p_role_name, '')), ' ', '_'))
  END;

  SELECT id INTO v_role_id
  FROM public.roles
  WHERE lower(name) = v_role_lookup
     OR lower(display_name) = lower(trim(coalesce(p_role_name, '')))
  ORDER BY level DESC
  LIMIT 1;

  IF v_role_id IS NULL THEN
    SELECT id INTO v_role_id
    FROM public.roles
    WHERE lower(display_name) LIKE '%' || lower(trim(coalesce(p_role_name, ''))) || '%'
       OR lower(name) LIKE '%' || v_role_lookup || '%'
    LIMIT 1;
  END IF;

  -- 3. Resolve church, cell group, and cell display names
  IF p_church_id IS NOT NULL THEN
    SELECT coalesce(church_name, public_name, '') INTO v_church_name FROM public.churches WHERE id = p_church_id LIMIT 1;
  END IF;
  IF p_cell_group_id IS NOT NULL THEN
    SELECT coalesce(group_name, name, '') INTO v_cell_group_name FROM public.cell_groups WHERE id = p_cell_group_id LIMIT 1;
  END IF;
  IF p_cell_id IS NOT NULL THEN
    SELECT coalesce(cell_name, name, '') INTO v_cell_name FROM public.cells WHERE id = p_cell_id LIMIT 1;
  END IF;

  -- 4. Cast jsonb arrays to text[] safely
  IF p_assigned_cells IS NOT NULL AND jsonb_typeof(p_assigned_cells) = 'array' THEN
    SELECT coalesce(array_agg(x), ARRAY[]::text[]) INTO v_assigned_cells
    FROM jsonb_array_elements_text(p_assigned_cells) AS x;
  END IF;
  IF p_assigned_cell_groups IS NOT NULL AND jsonb_typeof(p_assigned_cell_groups) = 'array' THEN
    SELECT coalesce(array_agg(x), ARRAY[]::text[]) INTO v_assigned_cell_groups
    FROM jsonb_array_elements_text(p_assigned_cell_groups) AS x;
  END IF;
  IF p_department_permissions IS NOT NULL AND jsonb_typeof(p_department_permissions) = 'array' THEN
    SELECT coalesce(array_agg(x), ARRAY[]::text[]) INTO v_dept_perms
    FROM jsonb_array_elements_text(p_department_permissions) AS x;
  END IF;

  -- 5. Create or update auth.users with GoTrue-compliant non-null strings & bcrypt cost 10
  IF EXISTS (SELECT 1 FROM auth.users WHERE id = v_auth_user_id OR lower(email) = v_email) THEN
    SELECT id INTO v_auth_user_id FROM auth.users WHERE id = v_auth_user_id OR lower(email) = v_email LIMIT 1;

    IF p_password IS NOT NULL AND length(trim(p_password)) >= 6 THEN
      UPDATE auth.users
      SET
        email = v_email,
        encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)),
        email_confirmed_at = coalesce(email_confirmed_at, v_now),
        confirmation_token = coalesce(confirmation_token, ''),
        recovery_token = coalesce(recovery_token, ''),
        email_change_token_new = coalesce(email_change_token_new, ''),
        email_change = coalesce(email_change, ''),
        reauthentication_token = coalesce(reauthentication_token, ''),
        email_change_token_current = coalesce(email_change_token_current, ''),
        phone_change = coalesce(phone_change, ''),
        phone_change_token = coalesce(phone_change_token, ''),
        email_change_confirm_status = coalesce(email_change_confirm_status, 0),
        raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object(
          'full_name', p_full_name,
          'name', p_full_name,
          'role', p_role_name,
          'email_verified', true
        ),
        updated_at = v_now
      WHERE id = v_auth_user_id;
    ELSE
      UPDATE auth.users
      SET
        email = v_email,
        confirmation_token = coalesce(confirmation_token, ''),
        recovery_token = coalesce(recovery_token, ''),
        email_change_token_new = coalesce(email_change_token_new, ''),
        email_change = coalesce(email_change, ''),
        reauthentication_token = coalesce(reauthentication_token, ''),
        email_change_token_current = coalesce(email_change_token_current, ''),
        phone_change = coalesce(phone_change, ''),
        phone_change_token = coalesce(phone_change_token, ''),
        email_change_confirm_status = coalesce(email_change_confirm_status, 0),
        raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object(
          'full_name', p_full_name,
          'name', p_full_name,
          'role', p_role_name,
          'email_verified', true
        ),
        updated_at = v_now
      WHERE id = v_auth_user_id;
    END IF;
  ELSE
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      invited_at, confirmation_token, confirmation_sent_at, recovery_token, recovery_sent_at,
      email_change_token_new, email_change, email_change_sent_at, last_sign_in_at,
      raw_app_meta_data, raw_user_meta_data, is_super_admin, created_at, updated_at,
      phone, phone_confirmed_at, phone_change, phone_change_token, phone_change_sent_at,
      email_change_token_current, email_change_confirm_status, banned_until,
      reauthentication_token, reauthentication_sent_at, is_sso_user, deleted_at, is_anonymous
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      v_auth_user_id,
      'authenticated',
      'authenticated',
      v_email,
      extensions.crypt(CASE WHEN p_password IS NOT NULL AND length(trim(p_password)) >= 6 THEN p_password ELSE 'Welcome123!' END, extensions.gen_salt('bf', 10)),
      v_now,
      NULL, '', NULL, '', NULL, '', '', NULL, NULL,
      jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
      jsonb_build_object('full_name', p_full_name, 'name', p_full_name, 'role', p_role_name, 'email_verified', true),
      NULL, v_now, v_now, NULL, NULL, '', '', NULL, '', 0, NULL, '', NULL, false, NULL, false
    );
  END IF;

  -- 6. Upsert identity in auth.identities
  SELECT id INTO v_identity_id FROM auth.identities WHERE user_id = v_auth_user_id AND provider = 'email' LIMIT 1;
  IF v_identity_id IS NOT NULL THEN
    UPDATE auth.identities
    SET
      identity_data = jsonb_build_object('sub', v_auth_user_id::text, 'email', v_email, 'email_verified', true, 'phone_verified', false),
      last_sign_in_at = v_now,
      updated_at = v_now
    WHERE id = v_identity_id;
  ELSE
    INSERT INTO auth.identities (
      id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
    ) VALUES (
      extensions.gen_random_uuid(),
      v_auth_user_id,
      jsonb_build_object('sub', v_auth_user_id::text, 'email', v_email, 'email_verified', true, 'phone_verified', false),
      'email',
      v_auth_user_id::text,
      v_now,
      v_now,
      v_now
    );
  END IF;

  -- 7. Construct metadata for public.users
  v_meta := jsonb_build_object(
    'display_name', p_full_name,
    'role_name', p_role_name,
    'church_name', v_church_name,
    'cell_group_id', p_cell_group_id,
    'cell_group_name', v_cell_group_name,
    'cell_id', p_cell_id,
    'cell_name', v_cell_name,
    'assigned_cells', to_jsonb(v_assigned_cells),
    'assigned_cell_groups', to_jsonb(v_assigned_cell_groups),
    'department_permissions', p_department_permissions,
    'cannot_create_classes', p_cannot_create_classes,
    'can_view_all_churches', p_can_view_all_churches,
    'has_dashboard_access', true,
    'permissions', '[]'::jsonb,
    'demo_password_hint', 'demo',
    'avatar_url', '',
    'notes', '',
    'created_by_name', '',
    'department_name', ''
  ) || CASE WHEN p_tratamento IS NOT NULL AND trim(p_tratamento) <> '' THEN jsonb_build_object('tratamento', trim(p_tratamento), 'title', trim(p_tratamento)) ELSE '{}'::jsonb END;

  -- 8. Upsert public.users
  INSERT INTO public.users (
    id, auth_user_id, full_name, email, phone, role_id, church_id, cell_group_id, cell_id,
    assigned_cells, assigned_cell_groups, department_permissions, status, metadata, created_at, updated_at
  ) VALUES (
    v_user_id, v_auth_user_id, p_full_name, v_email, nullif(trim(coalesce(p_phone, '')), ''), v_role_id, p_church_id, p_cell_group_id, p_cell_id,
    v_assigned_cells, v_assigned_cell_groups, v_dept_perms, p_status, v_meta, v_now, v_now
  )
  ON CONFLICT (id) DO UPDATE
  SET
    auth_user_id = v_auth_user_id,
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email,
    phone = COALESCE(EXCLUDED.phone, public.users.phone),
    role_id = COALESCE(EXCLUDED.role_id, public.users.role_id),
    church_id = EXCLUDED.church_id,
    cell_group_id = EXCLUDED.cell_group_id,
    cell_id = EXCLUDED.cell_id,
    assigned_cells = EXCLUDED.assigned_cells,
    assigned_cell_groups = EXCLUDED.assigned_cell_groups,
    department_permissions = EXCLUDED.department_permissions,
    status = EXCLUDED.status,
    metadata = COALESCE(public.users.metadata, '{}'::jsonb) || EXCLUDED.metadata,
    updated_at = v_now;

  RETURN jsonb_build_object(
    'ok', true,
    'user_id', v_user_id,
    'auth_user_id', v_auth_user_id,
    'email', v_email,
    'role_id', v_role_id,
    'role_name', p_role_name,
    'status', p_status
  );
END;
$function$;
UPDATE public.users
SET role_id='fe947228-39a1-4d1a-a483-750070fb3c26',
    department_permissions=ARRAY['cellPortal']::text[],
    metadata=coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
      'role_name', 'Cell Group Follow-up Director', 'role_id', 'fe947228-39a1-4d1a-a483-750070fb3c26',
      'department_permissions', jsonb_build_array('cellPortal'),
      'permissions', jsonb_build_array('cell_portal.view', 'cell_portal.edit', 'cell_portal.view_members', 'cell_portal.view_member_profile', 'cell_portal.view_soul_winning', 'cell_portal.view_programs', 'cell_portal.view_charts')
    ), updated_at=now()
WHERE lower(email)=lower('oliveiradleslie@gmail.com')
AND id IN (SELECT followup_director_id FROM public.cell_groups WHERE lower(followup_director_email)=lower('oliveiradleslie@gmail.com'));

NOTIFY pgrst, 'reload schema';
COMMIT;
