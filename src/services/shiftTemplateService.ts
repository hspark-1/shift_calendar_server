import { Op, QueryTypes, Transaction } from "sequelize";
import { sequelize } from "../config/database";
import {
  ShiftTemplate,
  ShiftTemplateVersion,
  ShiftType,
  ShiftTypeSchedule,
  WorkShift,
} from "../models";
import {
  ChangedWorkShiftMonth,
  invalidateChangedWorkShiftMonths,
  recordWorkShiftMonthChanges,
} from "./workShiftCacheInvalidationService";
import {
  pickShiftAlarmSettings,
  resolveShiftAlarmSettings,
  ShiftAlarmSettings,
} from "../types/shiftAlarmSettings";

// 기본 근무 타입 정의
interface DefaultShiftTypeInfo {
  code: string;
  name: string;
  color: number;
  start_time: string | null;
  end_time: string | null;
  crosses_midnight: boolean;
  duration_minutes: number;
  sort_order: number;
}

// 기본 근무 타입 상세 정보
const DEFAULT_SHIFT_TYPES: DefaultShiftTypeInfo[] = [
  {
    code: "D",
    name: "데이",
    color: 0xfff5a623, // 밝은 오렌지/골드
    start_time: "06:30:00",
    end_time: "15:00:00",
    crosses_midnight: false,
    duration_minutes: 510, // 8시간 30분
    sort_order: 1,
  },
  {
    code: "E",
    name: "이브닝",
    color: 0xffe91e63, // 핑크/마젠타
    start_time: "14:30:00",
    end_time: "23:00:00",
    crosses_midnight: false,
    duration_minutes: 510, // 8시간 30분
    sort_order: 2,
  },
  {
    code: "N",
    name: "나이트",
    color: 0xff5856d6, // 인디고/보라
    start_time: "22:30:00",
    end_time: "07:00:00",
    crosses_midnight: true,
    duration_minutes: 510, // 8시간 30분
    sort_order: 3,
  },
  {
    code: "OFF",
    name: "오프",
    color: 0xff34c759, // 초록
    start_time: null,
    end_time: null,
    crosses_midnight: false,
    duration_minutes: 0,
    sort_order: 4,
  },
];

const DEFAULT_TEMPLATE_NAME = "기본 3교대";
const MAX_SHIFT_TYPES_PER_TEMPLATE = 10;

interface ShiftTypeColorInput {
  color?: number | string | null;
  base_color?: string | null;
  color_intensity?: number;
}

interface ResolvedShiftTypeColor {
  has_update: boolean;
  color: string | null;
  base_color: string | null;
  color_intensity: number;
}

/**
 * 숫자 색상 값을 16진수 문자열로 변환
 * @param color 숫자 색상 값 (예: 0xFFF5A623)
 * @returns 16진수 색상 문자열 (예: "#FFF5A623")
 */
function colorNumberToString(color: number): string {
  // 음수 처리: unsigned 32-bit로 변환
  const unsigned = color >>> 0;
  // 16진수로 변환하고 대문자로, 앞에 # 추가
  return `#${unsigned.toString(16).toUpperCase().padStart(8, "0")}`;
}

/**
 * 색상 값을 정규화된 16진수 문자열로 변환
 * - 숫자(number) → "#FFF5A623" 형식으로 변환
 * - 문자열(string) → 정규화 (# 제거 후 다시 추가, 대문자 변환, 8자리 패딩)
 * - null/undefined → null 반환
 * @param color 색상 값 (number | string | null | undefined)
 * @returns 정규화된 16진수 색상 문자열 (예: "#FFF5A623") 또는 null
 */
export function normalizeColor(
  color: number | string | null | undefined
): string | null {
  if (color === null || color === undefined) {
    return null;
  }

  // 숫자 타입인 경우
  if (typeof color === "number") {
    return colorNumberToString(color);
  }

  // 문자열 타입인 경우 정규화
  if (typeof color === "string") {
    // 공백 제거
    let normalized = color.trim().toUpperCase();

    // # 제거 (있으면)
    if (normalized.startsWith("#")) {
      normalized = normalized.slice(1);
    }

    // 빈 문자열이면 null 반환
    if (normalized.length === 0) {
      return null;
    }

    // 16진수 검증 (0-9, A-F만 허용)
    if (!/^[0-9A-F]+$/.test(normalized)) {
      throw new Error("INVALID_COLOR_FORMAT");
    }

    // 길이에 따라 처리
    // 6자리 (RGB) → 8자리 (ARGB)로 변환 (앞에 FF 추가)
    if (normalized.length === 6) {
      normalized = "FF" + normalized;
    }
    // 8자리 (ARGB) → 그대로 사용
    else if (normalized.length === 8) {
      // 그대로 사용
    }
    // 그 외 길이는 에러
    else {
      throw new Error("INVALID_COLOR_FORMAT");
    }

    return `#${normalized}`;
  }

  // 예상치 못한 타입
  throw new Error("INVALID_COLOR_TYPE");
}

function normalizeRequestedColor(
  color: number | string | null | undefined
): string | null {
  try {
    return normalizeColor(color);
  } catch (error: any) {
    if (
      error.message === "INVALID_COLOR_FORMAT" ||
      error.message === "INVALID_COLOR_TYPE"
    ) {
      throw new Error("INVALID_COLOR_FORMAT");
    }
    throw error;
  }
}

function normalizeBaseColor(base_color: string | null | undefined): string {
  if (
    typeof base_color !== "string" ||
    !/^#FF[0-9A-F]{6}$/i.test(base_color)
  ) {
    throw new Error("INVALID_BASE_COLOR_FORMAT");
  }

  return base_color.toUpperCase();
}

function validateColorIntensity(color_intensity: number | undefined): number {
  if (
    !Number.isInteger(color_intensity) ||
    color_intensity === undefined ||
    color_intensity < 0 ||
    color_intensity > 100
  ) {
    throw new Error("INVALID_COLOR_INTENSITY");
  }

  return color_intensity;
}

export function calculateColorFromMetadata(
  base_color: string,
  color_intensity: number
): string {
  const normalized_base_color = normalizeBaseColor(base_color);
  const normalized_color_intensity =
    validateColorIntensity(color_intensity);
  const red = Number.parseInt(normalized_base_color.slice(3, 5), 16);
  const green = Number.parseInt(normalized_base_color.slice(5, 7), 16);
  const blue = Number.parseInt(normalized_base_color.slice(7, 9), 16);

  const mix_channel = (channel: number) =>
    Math.round(
      255 + ((channel - 255) * normalized_color_intensity) / 100
    );
  const to_hex = (channel: number) =>
    channel.toString(16).toUpperCase().padStart(2, "0");

  return `#FF${to_hex(mix_channel(red))}${to_hex(
    mix_channel(green)
  )}${to_hex(mix_channel(blue))}`;
}

export function resolveShiftTypeColor(
  data: ShiftTypeColorInput
): ResolvedShiftTypeColor {
  const has_color = data.color !== undefined;
  const has_base_color = data.base_color !== undefined;
  const has_color_intensity = data.color_intensity !== undefined;

  if (has_base_color !== has_color_intensity) {
    throw new Error("INVALID_COLOR_METADATA");
  }

  if (has_base_color && has_color_intensity) {
    const base_color = normalizeBaseColor(data.base_color);
    const color_intensity = validateColorIntensity(data.color_intensity);
    const color = calculateColorFromMetadata(base_color, color_intensity);

    if (has_color) {
      const requested_color = normalizeRequestedColor(data.color);
      if (requested_color !== color) {
        throw new Error("COLOR_METADATA_MISMATCH");
      }
    }

    return {
      has_update: true,
      color,
      base_color,
      color_intensity,
    };
  }

  if (has_color) {
    const color = normalizeRequestedColor(data.color);
    return {
      has_update: true,
      color,
      base_color: color,
      color_intensity: 100,
    };
  }

  return {
    has_update: false,
    color: null,
    base_color: null,
    color_intensity: 100,
  };
}

function getShiftTypeColorMetadata(shift_type: ShiftType): {
  color: string | null;
  base_color: string | null;
  color_intensity: number;
} {
  const color = normalizeRequestedColor(shift_type.color);
  const base_color =
    shift_type.base_color === null || shift_type.base_color === undefined
      ? color
      : normalizeRequestedColor(shift_type.base_color);

  return {
    color,
    base_color,
    color_intensity:
      shift_type.base_color === null || shift_type.base_color === undefined
        ? 100
        : shift_type.color_intensity ?? 100,
  };
}

/**
 * 새 사용자를 위한 기본 근무 템플릿 생성
 * @param user_id 사용자 UUID
 * @param external_transaction 외부 트랜잭션 (선택)
 */
export async function createDefaultShiftTemplate(
  user_id: string,
  external_transaction?: Transaction
): Promise<{
  template: ShiftTemplate;
  version: ShiftTemplateVersion;
  shift_types: ShiftType[];
  schedules: ShiftTypeSchedule[];
}> {
  const executeInTransaction = async (transaction: Transaction) => {
    // 1. 기본 템플릿 생성
    const template = await ShiftTemplate.create(
      {
        owner_user_id: user_id,
        name: DEFAULT_TEMPLATE_NAME,
      },
      { transaction }
    );

    // 2. 템플릿 버전 생성 (버전 1)
    const version = await ShiftTemplateVersion.create(
      {
        template_id: template.template_id,
        version_no: 1,
        effective_from: new Date(),
        created_by_user_id: user_id,
      },
      { transaction }
    );

    // 3. 근무 타입들 생성
    const shift_types: ShiftType[] = [];
    for (const type_info of DEFAULT_SHIFT_TYPES) {
      const color = colorNumberToString(type_info.color);
      const shift_type = await ShiftType.create(
        {
          template_id: template.template_id,
          code: type_info.code,
          name: type_info.name,
          color,
          base_color: color,
          color_intensity: 100,
          sort_order: type_info.sort_order,
        },
        { transaction }
      );
      shift_types.push(shift_type);
    }

    // 4. 근무 시간표 생성 (버전에 연결)
    const schedules: ShiftTypeSchedule[] = [];
    for (let i = 0; i < shift_types.length; i++) {
      const shift_type = shift_types[i];
      const type_info = DEFAULT_SHIFT_TYPES[i];

      const schedule = await ShiftTypeSchedule.create(
        {
          shift_type_id: shift_type.shift_type_id,
          template_version_id: version.template_version_id,
          start_time: type_info.start_time,
          end_time: type_info.end_time,
          crosses_midnight: type_info.crosses_midnight,
          duration_minutes: type_info.duration_minutes,
        },
        { transaction }
      );
      schedules.push(schedule);
    }

    return { template, version, shift_types, schedules };
  };

  // 외부 트랜잭션이 있으면 사용, 없으면 새로 생성
  if (external_transaction) {
    return executeInTransaction(external_transaction);
  } else {
    return sequelize.transaction(executeInTransaction);
  }
}

/**
 * 사용자가 기본 템플릿을 가지고 있는지 확인
 * @param user_id 사용자 UUID
 */
export async function hasDefaultTemplate(
  user_id: string,
  transaction?: Transaction
): Promise<boolean> {
  const template = await ShiftTemplate.findOne({
    where: {
      owner_user_id: user_id,
      deleted_at: null,
    },
    transaction,
  });
  return template !== null;
}

/**
 * 신규 사용자인 경우에만 기본 템플릿 생성
 * @param user_id 사용자 UUID
 * @param external_transaction 외부 트랜잭션 (선택)
 */
export async function ensureDefaultTemplate(
  user_id: string,
  external_transaction?: Transaction
): Promise<void> {
  const executeInTransaction = async (transaction: Transaction) => {
    await sequelize.query(
      "SELECT pg_advisory_xact_lock(hashtext(:lock_key))",
      {
        replacements: {
          lock_key: `shiftmate:default-template:${user_id}`,
        },
        type: QueryTypes.SELECT,
        transaction,
      }
    );

    const has_template = await hasDefaultTemplate(user_id, transaction);
    if (!has_template) {
      await createDefaultShiftTemplate(user_id, transaction);
      console.log(`기본 근무 템플릿 생성 완료: user_id=${user_id}`);
    }
  };

  if (external_transaction) {
    await executeInTransaction(external_transaction);
    return;
  }

  await sequelize.transaction(executeInTransaction);
}

/**
 * 시간 계산 유틸리티 함수
 */
function calculateTimeInfo(
  start_time: string | null,
  end_time: string | null
): {
  crosses_midnight: boolean;
  duration_minutes: number;
} {
  if (!start_time || !end_time) {
    return {
      crosses_midnight: false,
      duration_minutes: 0,
    };
  }

  // HH:mm:ss 형식 파싱
  const [start_hours, start_minutes] = start_time.split(":").map(Number);
  const [end_hours, end_minutes] = end_time.split(":").map(Number);

  const start_total_minutes = start_hours * 60 + start_minutes;
  const end_total_minutes = end_hours * 60 + end_minutes;

  const crosses_midnight = start_total_minutes > end_total_minutes;
  const duration_minutes = crosses_midnight
    ? 24 * 60 - start_total_minutes + end_total_minutes
    : end_total_minutes - start_total_minutes;

  return {
    crosses_midnight,
    duration_minutes,
  };
}

/**
 * 현재 사용자의 활성 템플릿 조회
 */
export async function getCurrentTemplate(user_id: string): Promise<{
  template_id: string;
  template_name: string;
  owner_user_id: string;
  created_at: Date;
  current_version: {
    template_version_id: string;
    version_no: number;
    effective_from: Date;
    created_at: Date;
  } | null;
}> {
  const template = await ShiftTemplate.findOne({
    where: {
      owner_user_id: user_id,
      deleted_at: null,
    },
  });

  if (!template) {
    throw new Error("TEMPLATE_NOT_FOUND");
  }

  // 최신 버전 조회
  const latest_version = await ShiftTemplateVersion.findOne({
    where: {
      template_id: template.template_id,
    },
    order: [["effective_from", "DESC"]],
  });

  return {
    template_id: template.template_id,
    template_name: template.name,
    owner_user_id: template.owner_user_id,
    created_at: template.created_at!,
    current_version: latest_version
      ? {
          template_version_id: latest_version.template_version_id,
          version_no: latest_version.version_no,
          effective_from: latest_version.effective_from,
          created_at: latest_version.created_at!,
        }
      : null,
  };
}

/**
 * 템플릿 이름 변경
 */
export async function updateTemplateName(
  user_id: string,
  name: string
): Promise<ShiftTemplate> {
  const template = await ShiftTemplate.findOne({
    where: {
      owner_user_id: user_id,
      deleted_at: null,
    },
  });

  if (!template) {
    throw new Error("TEMPLATE_NOT_FOUND");
  }

  // 이름 중복 체크 (같은 사용자의 다른 템플릿과)
  const existing = await ShiftTemplate.findOne({
    where: {
      owner_user_id: user_id,
      name: name,
      deleted_at: null,
      template_id: { [Op.ne]: template.template_id },
    },
  });

  if (existing) {
    throw new Error("DUPLICATE_NAME");
  }

  template.name = name;
  await template.save();

  return template;
}

/**
 * 현재 활성 버전 조회
 */
async function getCurrentVersion(
  template_id: string,
  transaction?: Transaction,
): Promise<ShiftTemplateVersion> {
  const version = await ShiftTemplateVersion.findOne({
    where: {
      template_id: template_id,
    },
    order: [["effective_from", "DESC"]],
    transaction,
  });

  if (!version) {
    throw new Error("TEMPLATE_NOT_FOUND");
  }

  return version;
}

/**
 * 근무 타입 추가
 */
export async function createShiftType(
  user_id: string,
  data: {
    code: string;
    name: string;
    color?: number | string | null;
    base_color?: string | null;
    color_intensity?: number;
    start_time?: string | null;
    end_time?: string | null;
    sort_order?: number | null;
  } & Partial<ShiftAlarmSettings>,
): Promise<ShiftAlarmSettings & {
  shift_type_id: string;
  code: string;
  name: string;
  color: string | null;
  base_color: string | null;
  color_intensity: number;
  sort_order: number | null;
  start_time: string | null;
  end_time: string | null;
  crosses_midnight: boolean;
  duration_minutes: number;
  created_at: Date;
}> {
  return sequelize.transaction(async (transaction) => {
    const color_metadata = resolveShiftTypeColor(data);
    const alarm_settings = resolveShiftAlarmSettings(data);

    // 1. 현재 사용자의 활성 템플릿 조회
    const template = await ShiftTemplate.findOne({
      where: {
        owner_user_id: user_id,
        deleted_at: null,
      },
      transaction,
    });

    if (!template) {
      throw new Error("TEMPLATE_NOT_FOUND");
    }

    // 2. 현재 템플릿의 shift_types 개수 확인 (최대 10개 제한)
    const current_count = await ShiftType.count({
      where: {
        template_id: template.template_id,
        deleted_at: null,
      },
      transaction,
    });

    if (current_count >= MAX_SHIFT_TYPES_PER_TEMPLATE) {
      throw new Error("MAX_SHIFT_TYPES_EXCEEDED");
    }

    // 3. sort_order 결정 (기본값: 기존 최대값 + 1)
    let sort_order = data.sort_order;
    if (sort_order === null || sort_order === undefined) {
      const max_sort = await ShiftType.max("sort_order", {
        where: {
          template_id: template.template_id,
          deleted_at: null,
        },
        transaction,
      });
      sort_order = (max_sort as number | null) ?? 0;
      sort_order += 1;
    }

    // 4. 근무 타입 생성
    const shift_type = await ShiftType.create(
      {
        template_id: template.template_id,
        code: data.code,
        name: data.name,
        color: color_metadata.color,
        base_color: color_metadata.base_color,
        color_intensity: color_metadata.color_intensity,
        sort_order: sort_order,
        ...alarm_settings,
      },
      { transaction }
    );

    // 5. 스케줄 생성 (시간 정보가 없어도 기본 스케줄 생성)
    // work_shift 생성 시 schedule_id가 필요하므로 항상 스케줄을 생성해야 함
    let start_time: string | null = null;
    let end_time: string | null = null;
    let crosses_midnight = false;
    let duration_minutes = 0;

    if (data.start_time && data.end_time) {
      start_time = data.start_time;
      end_time = data.end_time;

      const time_info = calculateTimeInfo(start_time, end_time);
      crosses_midnight = time_info.crosses_midnight;
      duration_minutes = time_info.duration_minutes;
    }

    // 현재 활성 버전 조회
    const current_version = await getCurrentVersion(
      template.template_id,
      transaction,
    );

    // 스케줄 생성 (시간 정보가 없어도 기본값으로 생성)
    await ShiftTypeSchedule.create(
      {
        shift_type_id: shift_type.shift_type_id,
        template_version_id: current_version.template_version_id,
        start_time: start_time,
        end_time: end_time,
        crosses_midnight: crosses_midnight,
        duration_minutes: duration_minutes,
      },
      { transaction }
    );

    const saved_color_metadata = getShiftTypeColorMetadata(shift_type);

    return {
      ...pickShiftAlarmSettings(shift_type),
      shift_type_id: shift_type.shift_type_id,
      code: shift_type.code,
      name: shift_type.name,
      color: saved_color_metadata.color,
      base_color: saved_color_metadata.base_color,
      color_intensity: saved_color_metadata.color_intensity,
      sort_order: shift_type.sort_order ?? null,
      start_time: start_time,
      end_time: end_time,
      crosses_midnight: crosses_midnight,
      duration_minutes: duration_minutes,
      created_at: shift_type.created_at!,
    };
  });
}

/**
 * 근무 타입 수정
 */
export async function updateShiftType(
  user_id: string,
  shift_type_id: string,
  data: {
    code?: string;
    name?: string;
    color?: number | string | null;
    base_color?: string | null;
    color_intensity?: number;
    start_time?: string | null;
    end_time?: string | null;
    sort_order?: number | null;
  } & Partial<ShiftAlarmSettings>,
): Promise<ShiftAlarmSettings & {
  shift_type_id: string;
  code: string;
  name: string;
  color: string | null;
  base_color: string | null;
  color_intensity: number;
  sort_order: number | null;
  start_time: string | null;
  end_time: string | null;
  crosses_midnight: boolean;
  duration_minutes: number;
  updated_at: Date;
}> {
  let changed_months: ChangedWorkShiftMonth[] = [];
  const result = await sequelize.transaction(async (transaction) => {
    const color_metadata = resolveShiftTypeColor(data);

    // 1. 근무 타입 조회 및 소유권 확인
    const shift_type = await ShiftType.findOne({
      where: {
        shift_type_id: shift_type_id,
        deleted_at: null,
      },
      include: [
        {
          model: ShiftTemplate,
          as: "template",
          required: true,
        },
      ],
      transaction,
      lock: { level: transaction.LOCK.UPDATE, of: ShiftType },
    });

    if (!shift_type) {
      throw new Error("SHIFT_TYPE_NOT_FOUND");
    }

    const template = (shift_type as any).template as ShiftTemplate;
    if (template.owner_user_id !== user_id) {
      throw new Error("FORBIDDEN");
    }

    // 2. shift_types 업데이트
    if (data.code !== undefined) {
      shift_type.code = data.code;
    }
    if (data.name !== undefined) {
      shift_type.name = data.name;
    }
    if (color_metadata.has_update) {
      shift_type.color = color_metadata.color;
      shift_type.base_color = color_metadata.base_color;
      shift_type.color_intensity = color_metadata.color_intensity;
    }
    if (data.sort_order !== undefined) {
      shift_type.sort_order = data.sort_order;
    }
    shift_type.set(resolveShiftAlarmSettings(data, shift_type));
    await shift_type.save({ transaction });

    // 3. 시간 관련 처리
    let start_time: string | null = null;
    let end_time: string | null = null;
    let crosses_midnight = false;
    let duration_minutes = 0;

    const current_version = await getCurrentVersion(
      template.template_id,
      transaction,
    );

    // 기존 스케줄 조회
    const existing_schedule = await ShiftTypeSchedule.findOne({
      where: {
        shift_type_id: shift_type_id,
        template_version_id: current_version.template_version_id,
      },
      transaction,
    });

    if (data.start_time !== undefined && data.end_time !== undefined) {
      // 시간이 모두 제공된 경우
      if (data.start_time && data.end_time) {
        start_time = data.start_time;
        end_time = data.end_time;

        const time_info = calculateTimeInfo(start_time, end_time);
        crosses_midnight = time_info.crosses_midnight;
        duration_minutes = time_info.duration_minutes;

        // 기존 스케줄이 있으면 UPDATE, 없으면 INSERT
        if (existing_schedule) {
          existing_schedule.start_time = start_time;
          existing_schedule.end_time = end_time;
          existing_schedule.crosses_midnight = crosses_midnight;
          existing_schedule.duration_minutes = duration_minutes;
          await existing_schedule.save({ transaction });
        } else {
          await ShiftTypeSchedule.create(
            {
              shift_type_id: shift_type_id,
              template_version_id: current_version.template_version_id,
              start_time: start_time,
              end_time: end_time,
              crosses_midnight: crosses_midnight,
              duration_minutes: duration_minutes,
            },
            { transaction }
          );
        }
      } else {
        // start_time 또는 end_time이 null인 경우
        if (existing_schedule) {
          // work_shifts에서 사용 중인지 확인
          const in_use = await WorkShift.findOne({
            where: {
              schedule_id: existing_schedule.schedule_id,
              deleted_at: null,
            },
            transaction,
          });

          if (in_use) {
            // 사용 중이면 시간 정보만 null로 업데이트 (스케줄은 유지)
            existing_schedule.start_time = null;
            existing_schedule.end_time = null;
            existing_schedule.crosses_midnight = false;
            existing_schedule.duration_minutes = 0;
            await existing_schedule.save({ transaction });
            start_time = null;
            end_time = null;
            crosses_midnight = false;
            duration_minutes = 0;
          } else {
            // 사용 중이 아니면 스케줄 삭제
            await existing_schedule.destroy({ transaction });
            start_time = null;
            end_time = null;
            crosses_midnight = false;
            duration_minutes = 0;
          }
        } else {
          // 스케줄이 없으면 null로 설정
          start_time = null;
          end_time = null;
          crosses_midnight = false;
          duration_minutes = 0;
        }
      }
    } else {
      // 시간 정보가 제공되지 않은 경우: 기존 값 유지
      if (existing_schedule) {
        start_time = existing_schedule.start_time ?? null;
        end_time = existing_schedule.end_time ?? null;
        crosses_midnight = existing_schedule.crosses_midnight;
        duration_minutes = existing_schedule.duration_minutes;
      }
    }

    const changes_cached_fields =
      data.code !== undefined ||
      data.name !== undefined ||
      data.color !== undefined ||
      data.base_color !== undefined ||
      data.color_intensity !== undefined ||
      data.start_time !== undefined ||
      data.end_time !== undefined;

    if (changes_cached_fields) {
      const affected_months = await sequelize.query<{ year_month: string }>(
        `
        SELECT DISTINCT to_char(date_trunc('month', ws.work_date), 'YYYY-MM') AS year_month
        FROM work_shifts ws
        JOIN shift_type_schedules sts ON sts.schedule_id = ws.schedule_id
        WHERE sts.shift_type_id = :shift_type_id
          AND ws.owner_user_id = :owner_user_id
          AND ws.deleted_at IS NULL
        ORDER BY year_month
        `,
        {
          replacements: { shift_type_id, owner_user_id: user_id },
          type: QueryTypes.SELECT,
          transaction,
        },
      );
      changed_months = await recordWorkShiftMonthChanges(
        user_id,
        affected_months.map((row) => row.year_month),
        transaction,
      );
    }

    const saved_color_metadata = getShiftTypeColorMetadata(shift_type);

    return {
      ...pickShiftAlarmSettings(shift_type),
      shift_type_id: shift_type.shift_type_id,
      code: shift_type.code,
      name: shift_type.name,
      color: saved_color_metadata.color,
      base_color: saved_color_metadata.base_color,
      color_intensity: saved_color_metadata.color_intensity,
      sort_order: shift_type.sort_order ?? null,
      start_time: start_time,
      end_time: end_time,
      crosses_midnight: crosses_midnight,
      duration_minutes: duration_minutes,
      updated_at: new Date(), // 실제로는 shift_type.updated_at을 사용해야 하지만 모델에 없음
    };
  });
  await invalidateChangedWorkShiftMonths(user_id, changed_months);
  return result;
}

/**
 * 근무 타입 삭제 (Soft Delete)
 */
export async function deleteShiftType(
  user_id: string,
  shift_type_id: string
): Promise<{
  shift_type_id: string;
  deleted_at: Date;
}> {
  return sequelize.transaction(async (transaction) => {
    // 1. 근무 타입 조회 및 소유권 확인
    const shift_type = await ShiftType.findOne({
      where: {
        shift_type_id: shift_type_id,
        deleted_at: null,
      },
      include: [
        {
          model: ShiftTemplate,
          as: "template",
          required: true,
        },
      ],
      transaction,
    });

    if (!shift_type) {
      throw new Error("SHIFT_TYPE_NOT_FOUND");
    }

    const template = (shift_type as any).template as ShiftTemplate;
    if (template.owner_user_id !== user_id) {
      throw new Error("FORBIDDEN");
    }

    // 2. work_shifts에서 사용 중인지 확인
    // shift_type_id에 연결된 schedule_id들을 찾아서 work_shifts에서 사용 중인지 확인
    const schedules = await ShiftTypeSchedule.findAll({
      where: {
        shift_type_id: shift_type_id,
      },
      attributes: ["schedule_id"],
      transaction,
    });

    const schedule_ids = schedules.map((s) => s.schedule_id);

    if (schedule_ids.length > 0) {
      const in_use = await WorkShift.findOne({
        where: {
          schedule_id: {
            [Op.in]: schedule_ids,
          },
          deleted_at: null,
        },
        transaction,
      });

      if (in_use) {
        throw new Error("IN_USE");
      }
    }

    // 3. Soft Delete
    shift_type.deleted_at = new Date();
    await shift_type.save({ transaction });

    return {
      shift_type_id: shift_type.shift_type_id,
      deleted_at: shift_type.deleted_at,
    };
  });
}
