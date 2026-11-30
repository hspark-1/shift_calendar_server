-- Run as the DBA in the target database after add_support_board_operator_accounts.sql.
-- Replace the three values below. The dedicated PostgreSQL LOGIN role must already exist.
DO $registration$
DECLARE
  account_uuid constant uuid := '00000000-0000-0000-0000-000000000000';
  os_login constant text := 'os_login_name';
  operator_db_login constant text := 'shiftmate_support_ops';
BEGIN
  IF account_uuid = '00000000-0000-0000-0000-000000000000' OR os_login = 'os_login_name' OR btrim(os_login) = '' THEN
    RAISE EXCEPTION 'Set account_uuid and the CLI OS username before registering an operator';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_roles
    WHERE rolname::text = operator_db_login AND rolcanlogin
      AND NOT (rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls)
  ) THEN
    RAISE EXCEPTION 'Use an existing unprivileged PostgreSQL LOGIN role dedicated to support CLI';
  END IF;

  IF pg_catalog.has_any_column_privilege(operator_db_login, 'public.users', 'INSERT,UPDATE')
    OR pg_catalog.has_table_privilege(operator_db_login, 'public.users', 'DELETE,TRUNCATE,TRIGGER')
    OR pg_catalog.has_any_column_privilege(operator_db_login, 'public.support_board_operators', 'INSERT,UPDATE')
    OR pg_catalog.has_table_privilege(operator_db_login, 'public.support_board_operators', 'DELETE,TRUNCATE,TRIGGER')
    OR pg_catalog.has_any_column_privilege(operator_db_login, 'public.support_moderation_actions', 'UPDATE')
    OR pg_catalog.has_table_privilege(operator_db_login, 'public.support_moderation_actions', 'DELETE,TRUNCATE,TRIGGER') THEN
    RAISE EXCEPTION 'The selected role already has user, operator roster, or audit write access';
  END IF;

  PERFORM 1 FROM public.users WHERE user_id = account_uuid AND account_status = 'ACTIVE' FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The selected UUID must belong to an active app account';
  END IF;

  INSERT INTO public.support_board_operators AS registration
    (operator_id, operator_user_id, os_username, db_role, enabled)
  VALUES (pg_catalog.gen_random_uuid()::text, account_uuid, os_login, operator_db_login::name, true)
  ON CONFLICT (os_username, db_role) DO UPDATE
  SET operator_user_id = EXCLUDED.operator_user_id, enabled = true
  WHERE registration.operator_user_id IS NULL OR registration.operator_user_id = EXCLUDED.operator_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The OS username and database role are already registered to another app account';
  END IF;

  EXECUTE format('GRANT USAGE ON SCHEMA public TO %I', operator_db_login);
  EXECUTE format('GRANT SELECT (user_id, account_status) ON public.users TO %I', operator_db_login);
  EXECUTE format(
    'GRANT SELECT (operator_id, operator_user_id, os_username, db_role, enabled) ON public.support_board_operators TO %I',
    operator_db_login
  );
  EXECUTE format(
    'GRANT EXECUTE ON FUNCTION public.support_lock_active_post_author(uuid) TO %I',
    operator_db_login
  );
  EXECUTE format(
    'GRANT SELECT (post_id, author_user_id, category, title, body, publication_status, workflow_status, created_at, published_at),
       UPDATE (publication_status, workflow_status, published_at, updated_at) ON public.support_posts TO %I',
    operator_db_login
  );
  EXECUTE format(
    'GRANT SELECT (reply_id, post_id, author_kind, audience, body, created_at, hidden_at),
       INSERT (post_id, author_kind, operator_id, audience, body), UPDATE (hidden_at) ON public.support_replies TO %I',
    operator_db_login
  );
  EXECUTE format(
    'GRANT SELECT (report_id, post_id, reply_id, target, reason, created_at, status),
       UPDATE (status, resolved_at) ON public.support_reports TO %I',
    operator_db_login
  );
  EXECUTE format(
    'GRANT SELECT (user_id, restriction_id, expires_at), INSERT (user_id, expires_at),
       UPDATE (expires_at), DELETE ON public.support_write_restrictions TO %I',
    operator_db_login
  );
  EXECUTE format(
    'GRANT INSERT (operator_id, object_id, action, reason_code) ON public.support_moderation_actions TO %I',
    operator_db_login
  );
END;
$registration$;
