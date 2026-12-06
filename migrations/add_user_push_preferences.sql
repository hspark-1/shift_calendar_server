-- Apply after add_push_notification_support.sql. Existing users and jobs retain revision 0.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL search_path = pg_catalog, public;

DO $migration$
BEGIN
  IF to_regclass('public.users') IS NULL
    OR to_regclass('public.user_devices') IS NULL
    OR to_regclass('public.push_jobs') IS NULL
    OR to_regclass('public.push_deliveries') IS NULL THEN
    RAISE EXCEPTION 'Apply the existing push schema before user push preferences';
  END IF;
END;
$migration$;

CREATE TABLE IF NOT EXISTS public.user_push_preferences (
  user_id uuid PRIMARY KEY,
  push_enabled boolean NOT NULL DEFAULT true,
  disable_revision integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_user_push_preferences_user
    FOREIGN KEY (user_id) REFERENCES public.users(user_id) ON DELETE CASCADE,
  CONSTRAINT ck_user_push_preferences_revision CHECK (disable_revision >= 0)
);

ALTER TABLE public.push_jobs
  ADD COLUMN IF NOT EXISTS preference_revision integer NOT NULL DEFAULT 0;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.push_jobs'::regclass
      AND conname = 'ck_push_jobs_preference_revision'
  ) THEN
    ALTER TABLE public.push_jobs ADD CONSTRAINT ck_push_jobs_preference_revision
      CHECK (preference_revision >= 0);
  END IF;

  -- Reject incompatible preexisting columns or constraints on reapplication.
  IF EXISTS (
    SELECT 1 FROM (VALUES
      ('user_push_preferences', 'user_id', 'uuid', NULL::text),
      ('user_push_preferences', 'push_enabled', 'boolean', 'true'),
      ('user_push_preferences', 'disable_revision', 'integer', '0'),
      ('user_push_preferences', 'updated_at', 'timestamp with time zone', 'now()'),
      ('push_jobs', 'preference_revision', 'integer', '0')
    ) AS expected(table_name, column_name, data_type, column_default)
    LEFT JOIN information_schema.columns AS actual
      ON actual.table_schema = 'public'
      AND actual.table_name = expected.table_name
      AND actual.column_name = expected.column_name
    WHERE actual.column_name IS NULL OR actual.data_type <> expected.data_type
      OR actual.is_nullable <> 'NO'
      OR actual.column_default IS DISTINCT FROM expected.column_default
  ) OR EXISTS (
    SELECT 1 FROM (VALUES
      ('user_push_preferences', 'user_push_preferences_pkey', 'PRIMARY KEY (user_id)'),
      ('user_push_preferences', 'fk_user_push_preferences_user', 'FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE'),
      ('user_push_preferences', 'ck_user_push_preferences_revision', 'CHECK ((disable_revision >= 0))'),
      ('push_jobs', 'ck_push_jobs_preference_revision', 'CHECK ((preference_revision >= 0))')
    ) AS expected(table_name, constraint_name, definition)
    LEFT JOIN pg_constraint AS actual
      ON actual.conrelid = to_regclass('public.' || expected.table_name)
      AND actual.conname = expected.constraint_name
    WHERE actual.oid IS NULL OR NOT actual.convalidated
      OR pg_get_constraintdef(actual.oid) <> expected.definition
  ) THEN
    RAISE EXCEPTION 'Unexpected push preference schema';
  END IF;
END;
$migration$;

COMMENT ON TABLE public.user_push_preferences IS '계정별 전체 FCM 수신 선호. 행이 없으면 ON, OS 권한과 독립';
COMMENT ON COLUMN public.user_push_preferences.disable_revision IS '실제 ON에서 OFF로 전환할 때만 증가하는 취소 revision';
COMMENT ON COLUMN public.push_jobs.preference_revision IS 'enqueue 시점의 수신자 disable_revision. 불일치하면 전송하지 않음';
COMMIT;
