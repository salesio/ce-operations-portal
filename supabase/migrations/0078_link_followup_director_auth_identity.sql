-- Repair only the Auth identity link for the already-assigned Follow-up Director.
-- No role or permission grants are changed by this migration.
BEGIN;

WITH exact_director_match AS (
  SELECT u.id AS user_id, (array_agg(DISTINCT a.id))[1] AS auth_user_id
  FROM public.users u
  JOIN auth.users a ON lower(a.email) = lower(u.email)
  WHERE lower(u.email) = lower('oliveiradleslie@gmail.com')
    AND u.id IN (
      SELECT g.followup_director_id
      FROM public.cell_groups g
      WHERE lower(g.followup_director_email) = lower('oliveiradleslie@gmail.com')
    )
  GROUP BY u.id
  HAVING count(DISTINCT a.id) = 1
)
UPDATE public.users u
SET auth_user_id = match.auth_user_id,
    updated_at = now()
FROM exact_director_match match
WHERE u.id = match.user_id
  AND (u.auth_user_id IS NULL OR u.auth_user_id = match.auth_user_id);

NOTIFY pgrst, 'reload schema';
COMMIT;
