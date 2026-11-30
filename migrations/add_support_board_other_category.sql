-- Apply after add_support_board.sql on PostgreSQL 16.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL search_path = pg_catalog, public;

LOCK TABLE public.support_posts IN ACCESS EXCLUSIVE MODE;

DO $migration$
DECLARE
  category_check record;
  old_definition constant text :=
    $check$CHECK ((category = ANY (ARRAY['BUG_REPORT'::text, 'USAGE_QUESTION'::text, 'FEATURE_REQUEST'::text])))$check$;
  expanded_definition constant text :=
    $check$CHECK ((category = ANY (ARRAY['BUG_REPORT'::text, 'USAGE_QUESTION'::text, 'FEATURE_REQUEST'::text, 'OTHER'::text])))$check$;
BEGIN
  SELECT c.conname, c.convalidated, pg_get_constraintdef(c.oid, false) AS definition
    INTO STRICT category_check
  FROM pg_constraint c
  JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
  WHERE c.conrelid = 'public.support_posts'::regclass
    AND c.contype = 'c'
    AND a.attname = 'category'
    AND NOT a.attisdropped;

  IF category_check.convalidated AND category_check.definition = expanded_definition THEN
    RETURN;
  END IF;

  IF NOT category_check.convalidated OR category_check.definition <> old_definition THEN
    RAISE EXCEPTION 'Unexpected support_posts.category CHECK constraint %: %',
      category_check.conname, category_check.definition;
  END IF;

  EXECUTE format('ALTER TABLE public.support_posts DROP CONSTRAINT %I', category_check.conname);
  EXECUTE format(
    $ddl$ALTER TABLE public.support_posts ADD CONSTRAINT %I
      CHECK (category IN ('BUG_REPORT', 'USAGE_QUESTION', 'FEATURE_REQUEST', 'OTHER'))$ddl$,
    category_check.conname
  );
EXCEPTION
  WHEN NO_DATA_FOUND OR TOO_MANY_ROWS THEN
    RAISE EXCEPTION 'Expected exactly one CHECK constraint involving public.support_posts.category';
END;
$migration$;

COMMIT;
