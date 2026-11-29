import { Router } from "express";
import { body, param, query } from "express-validator";
import {
  getShiftTypes,
  getWorkShifts,
  getDaySchedule,
  getEvents,
  createEvent,
  updateEvent,
  deleteEvent,
  getCalendarRange,
  upsertWorkShift,
  updateWorkShift,
  deleteWorkShift,
  batchUpsertWorkShifts,
  getCurrentTemplate,
  updateCurrentTemplate,
  createShiftType,
  updateShiftType,
  deleteShiftType,
} from "../controllers/calendarController";
import { authMiddleware } from "../middlewares/auth";
import { shift_type_update_path } from "../middlewares/shiftTypePayloadLog";
import { invalid_shift_alarm_settings, shift_alarm_field_validators } from "../types/shiftAlarmSettings";

const router = Router();

function validateShiftAlarmSettings() {
  return Object.entries(shift_alarm_field_validators).map(([field, validate]) =>
    body(field).optional().custom(validate).withMessage(invalid_shift_alarm_settings.message),
  );
}

const utc_iso_datetime_pattern =
  /^(\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d)(?:\.(\d{1,3}))?Z$/;

function isUtcIsoDateTime(value: unknown): boolean {
  if (typeof value !== "string") {
    return false;
  }

  const match = value.match(utc_iso_datetime_pattern);
  if (!match) {
    return false;
  }

  const parsed_date = new Date(value);
  if (Number.isNaN(parsed_date.getTime())) {
    return false;
  }

  const milliseconds = (match[2] ?? "000").padEnd(3, "0");
  return parsed_date.toISOString() === `${match[1]}.${milliseconds}Z`;
}

// 모든 라우트에 인증 미들웨어 적용
router.use(authMiddleware);

// 템플릿 관련
router.get("/shift-templates/current", getCurrentTemplate);
router.put(
  "/shift-templates/current",
  [
    body("name")
      .notEmpty()
      .withMessage("템플릿 이름을 입력하세요.")
      .isString()
      .withMessage("템플릿 이름은 문자열이어야 합니다."),
  ],
  updateCurrentTemplate
);

// 근무 타입 정보 조회
router.get("/shift-types", getShiftTypes);

// 기간별 근무표 조회
router.get(
  "/work-shifts",
  [
    query("start_date")
      .isISO8601()
      .withMessage("유효한 시작 날짜를 입력하세요. (YYYY-MM-DD)"),
    query("end_date")
      .isISO8601()
      .withMessage("유효한 종료 날짜를 입력하세요. (YYYY-MM-DD)"),
  ],
  getWorkShifts
);

// 특정 날짜의 일정 조회
router.get(
  "/calendar/day",
  [
    query("date")
      .isISO8601()
      .withMessage("유효한 날짜를 입력하세요. (YYYY-MM-DD)"),
  ],
  getDaySchedule
);

// 기간별 일정 조회
router.get(
  "/events",
  [
    query("start_date")
      .isISO8601()
      .withMessage("유효한 시작 날짜를 입력하세요. (YYYY-MM-DD)"),
    query("end_date")
      .isISO8601()
      .withMessage("유효한 종료 날짜를 입력하세요. (YYYY-MM-DD)"),
  ],
  getEvents
);

// 개인 일정 생성
router.post(
  "/events",
  [
    body("title")
      .custom((value) => typeof value === "string" && value.trim().length > 0)
      .withMessage("제목을 입력해주세요."),
    body("all_day")
      .isBoolean()
      .withMessage("종일 여부가 올바르지 않습니다.")
      .toBoolean(),
    body("start_at")
      .custom((value) => isUtcIsoDateTime(value))
      .withMessage("일정 시간이 올바르지 않습니다."),
    body("end_at")
      .custom((value, { req }) => {
        if (!isUtcIsoDateTime(value) || !isUtcIsoDateTime(req.body.start_at)) {
          return false;
        }

        return new Date(req.body.start_at) < new Date(value);
      })
      .withMessage("일정 시간이 올바르지 않습니다."),
    body("visibility_level")
      .isInt({ min: 1, max: 5 })
      .withMessage("공개 레벨이 올바르지 않습니다.")
      .toInt(),
    body("is_private")
      .optional()
      .custom((value) => typeof value === "boolean")
      .withMessage("공개 범위가 올바르지 않습니다."),
    body("memo").optional({ nullable: true }).isString(),
    body("place").optional({ nullable: true }).isString(),
  ],
  createEvent
);

// 개인 일정 전체 편집: 선택정보 null은 기존 값 삭제를 뜻한다.
router.put(
  "/events/:event_id",
  [
    param("event_id").isUUID().withMessage("일정 ID가 올바르지 않습니다."),
    body("title").custom(value => typeof value === "string" && value.trim().length > 0),
    body("all_day").custom(value => typeof value === "boolean"),
    body("start_at").custom(isUtcIsoDateTime),
    body("end_at").custom((value, { req }) => isUtcIsoDateTime(value) &&
      isUtcIsoDateTime(req.body.start_at) && new Date(req.body.start_at) < new Date(value)),
    body("visibility_level").custom(value => Number.isInteger(value) && value >= 1 && value <= 5),
    body("is_private").custom(value => typeof value === "boolean"),
    body("memo").custom(value => value === null || typeof value === "string"),
    body("place").custom(value => value === null || typeof value === "string"),
  ],
  updateEvent,
);

// 일정 삭제
router.delete(
  "/events/:event_id",
  [
    param("event_id")
      .isUUID()
      .withMessage("일정 ID가 올바르지 않습니다."),
  ],
  deleteEvent
);

// 기간별 캘린더 데이터 조회 (근무표 + 일정)
router.get(
  "/calendar/range",
  [
    query("start_date")
      .isISO8601()
      .withMessage("유효한 시작 날짜를 입력하세요. (YYYY-MM-DD)"),
    query("end_date")
      .isISO8601()
      .withMessage("유효한 종료 날짜를 입력하세요. (YYYY-MM-DD)"),
  ],
  getCalendarRange
);

// 근무표 생성/수정 (UPSERT)
router.post(
  "/work-shifts",
  [
    body("work_date")
      .isISO8601()
      .withMessage("유효한 날짜를 입력하세요. (YYYY-MM-DD)"),
    body("shift_type_code")
      .notEmpty()
      .withMessage("근무 타입 코드를 입력하세요."),
    body("note").optional().isString(),
  ],
  upsertWorkShift
);

// 근무표 수정
router.put(
  "/work-shifts/:work_shift_id",
  [
    body("shift_type_code").optional().notEmpty(),
    body("note").optional().isString(),
  ],
  updateWorkShift
);

// 근무표 삭제
router.delete("/work-shifts/:work_shift_id", deleteWorkShift);

// 근무표 배치 생성/수정 (UPSERT)
router.post(
  "/work-shifts/batch",
  [
    body("work_shifts")
      .isArray({ min: 1, max: 100 })
      .withMessage("work_shifts는 1개 이상 100개 이하의 배열이어야 합니다."),
    body("work_shifts.*.work_date")
      .isISO8601()
      .withMessage("유효한 날짜를 입력하세요. (YYYY-MM-DD)"),
    body("work_shifts.*.shift_type_code")
      .notEmpty()
      .withMessage("근무 타입 코드를 입력하세요."),
    body("work_shifts.*.note").optional().isString(),
  ],
  batchUpsertWorkShifts
);

// 근무 타입 관리
router.post(
  "/shift-types",
  [
    ...validateShiftAlarmSettings(),
    body("code")
      .notEmpty()
      .withMessage("근무 타입 코드를 입력하세요.")
      .isString()
      .withMessage("근무 타입 코드는 문자열이어야 합니다."),
    body("name")
      .notEmpty()
      .withMessage("근무 타입 이름을 입력하세요.")
      .isString()
      .withMessage("근무 타입 이름은 문자열이어야 합니다."),
    body("color")
      .optional({ nullable: true })
      .matches(/^#[0-9A-Fa-f]{8}$/)
      .withMessage("색상은 #AARRGGBB 형식이어야 합니다."),
    body("base_color")
      .optional()
      .matches(/^#FF[0-9A-F]{6}$/i)
      .withMessage("기준 색상은 #FFRRGGBB 형식이어야 합니다."),
    body("color_intensity")
      .optional()
      .custom((value) => Number.isInteger(value) && value >= 0 && value <= 100)
      .withMessage("색상 농도는 0 이상 100 이하의 정수여야 합니다."),
    body("start_time")
      .optional({ nullable: true, checkFalsy: true })
      .custom((value) => {
        if (value === null || value === undefined || value === "") {
          return true;
        }
        return /^([0-1][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/.test(value);
      })
      .withMessage("시작 시간은 HH:mm:ss 형식이거나 null이어야 합니다."),
    body("end_time")
      .optional({ nullable: true, checkFalsy: true })
      .custom((value) => {
        if (value === null || value === undefined || value === "") {
          return true;
        }
        return /^([0-1][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/.test(value);
      })
      .withMessage("종료 시간은 HH:mm:ss 형식이거나 null이어야 합니다."),
    body("sort_order")
      .optional()
      .isInt({ min: 0 })
      .withMessage("정렬 순서는 0 이상의 정수여야 합니다."),
  ],
  createShiftType
);

router.put(
  shift_type_update_path,
  [
    ...validateShiftAlarmSettings(),
    body("code")
      .optional()
      .notEmpty()
      .withMessage("근무 타입 코드를 입력하세요.")
      .isString()
      .withMessage("근무 타입 코드는 문자열이어야 합니다."),
    body("name")
      .optional()
      .notEmpty()
      .withMessage("근무 타입 이름을 입력하세요.")
      .isString()
      .withMessage("근무 타입 이름은 문자열이어야 합니다."),
    body("color")
      .optional({ nullable: true })
      .matches(/^#[0-9A-Fa-f]{8}$/)
      .withMessage("색상은 #AARRGGBB 형식이어야 합니다."),
    body("base_color")
      .optional()
      .matches(/^#FF[0-9A-F]{6}$/i)
      .withMessage("기준 색상은 #FFRRGGBB 형식이어야 합니다."),
    body("color_intensity")
      .optional()
      .custom((value) => Number.isInteger(value) && value >= 0 && value <= 100)
      .withMessage("색상 농도는 0 이상 100 이하의 정수여야 합니다."),
    body("start_time")
      .optional({ nullable: true, checkFalsy: true })
      .custom((value) => {
        if (value === null || value === undefined || value === "") {
          return true;
        }
        return /^([0-1][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/.test(value);
      })
      .withMessage("시작 시간은 HH:mm:ss 형식이거나 null이어야 합니다."),
    body("end_time")
      .optional({ nullable: true, checkFalsy: true })
      .custom((value) => {
        if (value === null || value === undefined || value === "") {
          return true;
        }
        return /^([0-1][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/.test(value);
      })
      .withMessage("종료 시간은 HH:mm:ss 형식이거나 null이어야 합니다."),
    body("sort_order")
      .optional()
      .isInt({ min: 0 })
      .withMessage("정렬 순서는 0 이상의 정수여야 합니다."),
  ],
  updateShiftType
);

router.delete("/shift-types/:shift_type_id", deleteShiftType);

export default router;
