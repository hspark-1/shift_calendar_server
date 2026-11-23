import { DatabaseError } from "sequelize";

export interface ShiftAlarmSettings {
  alarm_enabled: boolean;
  alarm_minutes_before: number;
  alarm_repeat_interval_minutes: number;
  alarm_repeat_count: number;
}

export const default_shift_alarm_settings: Readonly<ShiftAlarmSettings> = {
  alarm_enabled: false,
  alarm_minutes_before: 30,
  alarm_repeat_interval_minutes: 5,
  alarm_repeat_count: 1,
};

function isIntegerInRange(value: unknown, max: number): boolean {
  return typeof value === "number" &&
    Number.isInteger(value) && value >= 1 && value <= max;
}

export const shift_alarm_field_validators = {
  alarm_enabled: (value: unknown) => typeof value === "boolean",
  alarm_minutes_before: (value: unknown) => isIntegerInRange(value, 1440),
  alarm_repeat_interval_minutes: (value: unknown) => isIntegerInRange(value, 1440),
  alarm_repeat_count: (value: unknown) => isIntegerInRange(value, 5),
} satisfies Record<keyof ShiftAlarmSettings, (value: unknown) => boolean>;

export const invalid_shift_alarm_settings = {
  code: "INVALID_SHIFT_ALARM_SETTINGS",
  message: "알람 설정 범위를 확인하세요. 모든 알람은 근무 시작 전에 울려야 합니다.",
};

class ShiftAlarmSettingsError extends Error {
  constructor() {
    super(invalid_shift_alarm_settings.code);
  }
}

export function isShiftAlarmSettingsError(error: unknown): boolean {
  return error instanceof ShiftAlarmSettingsError || (
    error instanceof DatabaseError &&
    "code" in error.parent && error.parent.code === "23514" &&
    "constraint" in error.parent && error.parent.constraint === "ck_shift_types_alarm_settings"
  );
}

export function pickShiftAlarmSettings(source: ShiftAlarmSettings): ShiftAlarmSettings;
export function pickShiftAlarmSettings(
  source: Partial<ShiftAlarmSettings>,
): Partial<ShiftAlarmSettings>;
export function pickShiftAlarmSettings(
  source: Partial<ShiftAlarmSettings>,
): Partial<ShiftAlarmSettings> {
  return {
    alarm_enabled: source.alarm_enabled,
    alarm_minutes_before: source.alarm_minutes_before,
    alarm_repeat_interval_minutes: source.alarm_repeat_interval_minutes,
    alarm_repeat_count: source.alarm_repeat_count,
  };
}

export function resolveShiftAlarmSettings(
  input: Partial<ShiftAlarmSettings>,
  current: ShiftAlarmSettings = default_shift_alarm_settings,
): ShiftAlarmSettings {
  const {
    alarm_enabled = current.alarm_enabled,
    alarm_minutes_before = current.alarm_minutes_before,
    alarm_repeat_interval_minutes = current.alarm_repeat_interval_minutes,
    alarm_repeat_count = current.alarm_repeat_count,
  } = input;
  const settings = {
    alarm_enabled,
    alarm_minutes_before,
    alarm_repeat_interval_minutes,
    alarm_repeat_count,
  };

  const valid_fields = Object.entries(shift_alarm_field_validators).every(([field, validate]) =>
    validate(settings[field as keyof ShiftAlarmSettings]),
  );
  if (!valid_fields || (alarm_repeat_count - 1) * alarm_repeat_interval_minutes >= alarm_minutes_before) {
    throw new ShiftAlarmSettingsError();
  }

  return settings;
}
