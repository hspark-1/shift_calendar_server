-- 기존 DB에 적용하는 증분 SQL. psql -v ON_ERROR_STOP=1 -f 로 실행한다.
BEGIN;
SET LOCAL lock_timeout = '5s';

CREATE TEMP TABLE shift_type_alarm_settings_expected (
  alarm_enabled boolean NOT NULL DEFAULT false,
  alarm_minutes_before integer NOT NULL DEFAULT 30,
  alarm_repeat_interval_minutes integer NOT NULL DEFAULT 5,
  alarm_repeat_count integer NOT NULL DEFAULT 1,
  CONSTRAINT ck_shift_types_alarm_settings CHECK (
    alarm_minutes_before BETWEEN 1 AND 1440
    AND alarm_repeat_interval_minutes BETWEEN 1 AND 1440
    AND alarm_repeat_count BETWEEN 1 AND 5
    AND (alarm_repeat_count::bigint - 1) * alarm_repeat_interval_minutes < alarm_minutes_before
  )
) ON COMMIT DROP;

ALTER TABLE public.shift_types
  ADD COLUMN IF NOT EXISTS alarm_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS alarm_minutes_before integer NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS alarm_repeat_interval_minutes integer NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS alarm_repeat_count integer NOT NULL DEFAULT 1;

DO $migration$
DECLARE
  target_table regclass := 'public.shift_types'::regclass;
  expected_table regclass := 'pg_temp.shift_type_alarm_settings_expected'::regclass;
  mismatched_column text;
  expected_check text;
  actual_check record;
BEGIN
  SELECT expected.attname INTO mismatched_column
  FROM pg_attribute expected
  JOIN pg_attrdef expected_default
    ON expected_default.adrelid = expected.attrelid AND expected_default.adnum = expected.attnum
  LEFT JOIN pg_attribute actual
    ON actual.attrelid = target_table AND actual.attname = expected.attname AND NOT actual.attisdropped
  LEFT JOIN pg_attrdef actual_default
    ON actual_default.adrelid = actual.attrelid AND actual_default.adnum = actual.attnum
  WHERE expected.attrelid = expected_table AND expected.attnum > 0
    AND (
      ROW(actual.atttypid, actual.atttypmod, actual.attnotnull, actual.attgenerated, actual.attidentity)
        IS DISTINCT FROM
      ROW(expected.atttypid, expected.atttypmod, expected.attnotnull, expected.attgenerated, expected.attidentity)
      OR pg_get_expr(actual_default.adbin, actual_default.adrelid)
        IS DISTINCT FROM pg_get_expr(expected_default.adbin, expected_default.adrelid)
    )
  LIMIT 1;

  IF mismatched_column IS NOT NULL THEN
    RAISE EXCEPTION 'shift_types.% has an unexpected definition', mismatched_column;
  END IF;

  -- BETWEEN을 풀어 쓴 CHECK도 괄호 차이 없이 같은 정의로 비교한다.
  SELECT pg_get_expr(conbin, conrelid, true) INTO STRICT expected_check
  FROM pg_constraint
  WHERE conrelid = expected_table AND conname = 'ck_shift_types_alarm_settings';

  SELECT contype, connoinherit, pg_get_expr(conbin, conrelid, true) AS expression INTO actual_check
  FROM pg_constraint
  WHERE conrelid = target_table AND conname = 'ck_shift_types_alarm_settings';

  IF NOT FOUND THEN
    EXECUTE format(
      'ALTER TABLE public.shift_types ADD CONSTRAINT ck_shift_types_alarm_settings CHECK (%s) NOT VALID',
      expected_check
    );
  ELSIF actual_check.contype <> 'c' OR actual_check.connoinherit OR
        actual_check.expression IS DISTINCT FROM expected_check THEN
    RAISE EXCEPTION 'ck_shift_types_alarm_settings has an unexpected definition';
  END IF;
END;
$migration$;

COMMENT ON COLUMN public.shift_types.alarm_enabled IS '근무 시작 전 기기 알람 사용 여부';
COMMENT ON COLUMN public.shift_types.alarm_minutes_before IS '첫 알람이 울리는 근무 시작 전 분. 1~1440';
COMMENT ON COLUMN public.shift_types.alarm_repeat_interval_minutes IS '알람 사이 간격(분). 1~1440';
COMMENT ON COLUMN public.shift_types.alarm_repeat_count IS '첫 알람을 포함한 총 알람 횟수. 1~5';
COMMIT;

-- 컬럼 추가에서 획득한 배타 잠금을 해제한 뒤 기존 데이터의 CHECK를 검사한다.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public.shift_types VALIDATE CONSTRAINT ck_shift_types_alarm_settings;
COMMIT;
