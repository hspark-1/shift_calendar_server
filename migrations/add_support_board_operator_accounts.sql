-- Apply after add_support_board.sql using the database owner.
BEGIN;
SET LOCAL lock_timeout = '5s';

ALTER TABLE public.support_board_operators
  ADD COLUMN operator_user_id uuid,
  ADD CONSTRAINT uq_support_board_operator_user UNIQUE (operator_user_id),
  ADD CONSTRAINT fk_support_board_operator_user
    FOREIGN KEY (operator_user_id) REFERENCES public.users(user_id) ON DELETE CASCADE;

COMMENT ON COLUMN public.support_board_operators.operator_user_id IS
  'Assigned app account. Its deletion removes the operator registration; the separate operator_id remains in audit events.';

-- The operator login never needs UPDATE access to public.users.
CREATE FUNCTION public.support_lock_active_post_author(target_post_id uuid)
RETURNS uuid
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, pg_temp
AS $function$
  SELECT u.user_id
  FROM public.support_posts p
  JOIN public.users u ON u.user_id = p.author_user_id
  WHERE p.post_id = target_post_id AND u.account_status = 'ACTIVE'
  FOR UPDATE OF u
$function$;

REVOKE ALL ON FUNCTION public.support_lock_active_post_author(uuid) FROM PUBLIC;

COMMIT;
