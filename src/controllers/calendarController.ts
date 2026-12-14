import { Request, Response } from "express";
import { validationResult } from "express-validator";
import { User } from "../models";
import * as calendarService from "../services/calendarService";
import * as shiftTemplateService from "../services/shiftTemplateService";
import { logError } from "../utils/logger";
import { captureApiPayloadError } from "../middlewares/shiftTypePayloadLog";
import { createWorkShiftEtag } from "../services/workShiftMonthCacheService";
import {
  invalid_shift_alarm_settings,
  isShiftAlarmSettingsError,
  pickShiftAlarmSettings,
  shift_alarm_field_validators,
} from "../types/shiftAlarmSettings";

// Express Request에 user 속성 추가 타입
interface AuthenticatedRequest extends Request {
  user?: User;
}

function getValidationErrorPath(error: any): string {
  return typeof error.path === "string" ? error.path : error.param || "";
}

function getCreateEventValidationError(errors: any[]): {
  code: string;
  message: string;
} {
  const error_paths = new Set(
    errors.map((error) => getValidationErrorPath(error)),
  );

  if (error_paths.has("title")) {
    return {
      code: "INVALID_TITLE",
      message: "제목을 입력해주세요.",
    };
  }

  if (error_paths.has("start_at") || error_paths.has("end_at")) {
    return {
      code: "INVALID_EVENT_TIME",
      message: "일정 시간이 올바르지 않습니다.",
    };
  }

  if (error_paths.has("visibility_level")) {
    return {
      code: "INVALID_VISIBILITY_LEVEL",
      message: "공개 레벨이 올바르지 않습니다.",
    };
  }

  if (error_paths.has("is_private")) {
    return {
      code: "INVALID_EVENT_PRIVACY",
      message: "공개 범위가 올바르지 않습니다.",
    };
  }

  return {
    code: "VALIDATION_ERROR",
    message: "입력값 검증에 실패했습니다.",
  };
}

function getShiftTypeValidationError(errors: any[]): {
  code: string;
  message: string;
} {
  const error_paths = new Set(
    errors.map((error) => getValidationErrorPath(error)),
  );

  if (error_paths.has("base_color")) {
    return {
      code: "INVALID_BASE_COLOR_FORMAT",
      message:
        "기준 색상 형식이 올바르지 않습니다. #FFRRGGBB 형식을 사용하세요.",
    };
  }

  if (error_paths.has("color_intensity")) {
    return {
      code: "INVALID_COLOR_INTENSITY",
      message: "색상 농도는 0 이상 100 이하의 정수여야 합니다.",
    };
  }

  if (error_paths.has("color")) {
    return {
      code: "INVALID_COLOR_FORMAT",
      message: "색상 형식이 올바르지 않습니다. #AARRGGBB 형식을 사용하세요.",
    };
  }

  if (Object.keys(shift_alarm_field_validators).some((field) => error_paths.has(field))) {
    return invalid_shift_alarm_settings;
  }

  return {
    code: "VALIDATION_ERROR",
    message: "입력값 검증에 실패했습니다.",
  };
}

function sendShiftTypeWriteError(res: Response, error: Error): boolean {
  if (isShiftAlarmSettingsError(error)) {
    res.status(400).json({ success: false, error: invalid_shift_alarm_settings });
    return true;
  }

  const error_code = error.message;
  const error_messages: Record<string, string> = {
    INVALID_COLOR_FORMAT:
      "색상 형식이 올바르지 않습니다. #AARRGGBB 형식을 사용하세요.",
    INVALID_BASE_COLOR_FORMAT:
      "기준 색상 형식이 올바르지 않습니다. #FFRRGGBB 형식을 사용하세요.",
    INVALID_COLOR_INTENSITY: "색상 농도는 0 이상 100 이하의 정수여야 합니다.",
    INVALID_COLOR_METADATA:
      "base_color와 color_intensity는 함께 전달해야 합니다.",
    COLOR_METADATA_MISMATCH:
      "전달된 color가 기준 색상과 농도로 계산한 결과와 일치하지 않습니다.",
  };
  const message = error_messages[error_code];

  if (!message) {
    return false;
  }

  res.status(400).json({
    success: false,
    error: {
      code: error_code,
      message,
    },
  });
  return true;
}

function isValidWorkShiftAlarmRange(start_date: string, end_date: string): boolean {
  const start = new Date(`${start_date}T00:00:00.000Z`);
  const end = new Date(`${end_date}T00:00:00.000Z`);
  const milliseconds_per_day = 24 * 60 * 60 * 1000;
  const max_inclusive_days = 33;

  return Number.isFinite(start.getTime()) && Number.isFinite(end.getTime()) &&
    start.getUTCFullYear() > 0 && end.getUTCFullYear() > 0 &&
    start.toISOString().slice(0, 10) === start_date &&
    end.toISOString().slice(0, 10) === end_date &&
    end.getTime() - start.getTime() < max_inclusive_days * milliseconds_per_day;
}

/**
 * 근무 타입 정보 조회
 * GET /api/v1/shift-types
 */
export async function getShiftTypes(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  try {
    const user_id = req.user!.user_id;

    const result = await calendarService.getShiftTypes(user_id);
    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    logError("calendar_get_shift_types_failed", error, req.request_id);
    if (error.message === "TEMPLATE_NOT_FOUND") {
      res.status(404).json({
        success: false,
        error: {
          code: "TEMPLATE_NOT_FOUND",
          message: "활성 템플릿을 찾을 수 없습니다.",
        },
      });
      return;
    }
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "서버 오류가 발생했습니다.",
      },
    });
  }
}

/**
 * 기간별 근무표 조회
 * GET /api/v1/work-shifts?start_date=&end_date=
 */
export async function getWorkShifts(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  try {
    const user_id = req.user!.user_id;
    const { start_date, end_date, include_alarm_settings } = req.query;

    if (include_alarm_settings !== undefined &&
        include_alarm_settings !== "true" && include_alarm_settings !== "false") {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "include_alarm_settings는 true 또는 false여야 합니다.",
        },
      });
      return;
    }

    if (!start_date || !end_date) {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "start_date와 end_date가 필요합니다.",
        },
      });
      return;
    }

    if (typeof start_date !== "string" || typeof end_date !== "string") {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "날짜 형식이 올바르지 않습니다.",
        },
      });
      return;
    }

    // 날짜 형식 검증 (YYYY-MM-DD)
    const date_regex = /^\d{4}-\d{2}-\d{2}$/;
    if (!date_regex.test(start_date) || !date_regex.test(end_date)) {
      res.status(400).json({
        success: false,
        error: {
          code: "INVALID_DATE_RANGE",
          message: "날짜 범위가 유효하지 않습니다. (YYYY-MM-DD 형식 필요)",
        },
      });
      return;
    }

    if (start_date > end_date) {
      res.status(400).json({
        success: false,
        error: {
          code: "INVALID_DATE_RANGE",
          message: "시작 날짜가 종료 날짜보다 늦을 수 없습니다.",
        },
      });
      return;
    }

    if (include_alarm_settings === "true") {
      if (!isValidWorkShiftAlarmRange(start_date, end_date)) {
        res.status(400).json({
          success: false,
          error: {
            code: "INVALID_DATE_RANGE",
            message: "실제 달력 날짜를 사용하고 양끝을 포함해 최대 33일을 조회하세요.",
          },
        });
        return;
      }

      const data = await calendarService.getWorkShiftAlarmSnapshot(user_id, start_date, end_date);
      res.setHeader("Cache-Control", "private, no-store");
      // res.json()/res.send()는 Express의 자동 ETag와 조건부 304 처리를 거친다.
      res.status(200).type("json").end(JSON.stringify({ success: true, data }));
      return;
    }

    const result = await calendarService.getWorkShiftsWithCacheMetadata(
      user_id,
      start_date,
      end_date,
    );
    const etag = createWorkShiftEtag(
      user_id,
      start_date,
      end_date,
      result.revisions,
    );
    res.setHeader("Cache-Control", "private, no-cache");
    res.setHeader("ETag", etag);
    if (req.headers["if-none-match"] === etag) {
      res.status(304).end();
      return;
    }

    res.json({
      success: true,
      data: {
        work_shifts: result.work_shifts,
      },
    });
  } catch (error: any) {
    logError("calendar_get_work_shifts_failed", error, req.request_id);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "서버 오류가 발생했습니다.",
      },
    });
  }
}

/**
 * 특정 날짜의 일정 조회 (근무표 + 개인 일정)
 * GET /api/v1/calendar/day?date=
 */
export async function getDaySchedule(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  try {
    const user_id = req.user!.user_id;
    const { date } = req.query;

    if (!date || typeof date !== "string") {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "date 파라미터가 필요합니다.",
        },
      });
      return;
    }

    // 날짜 형식 검증 (YYYY-MM-DD)
    const date_regex = /^\d{4}-\d{2}-\d{2}$/;
    if (!date_regex.test(date)) {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "날짜 형식이 올바르지 않습니다. (YYYY-MM-DD 형식 필요)",
        },
      });
      return;
    }

    const result = await calendarService.getDaySchedule(user_id, date);

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    logError("calendar_get_day_schedule_failed", error, req.request_id);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "서버 오류가 발생했습니다.",
      },
    });
  }
}

/**
 * 기간별 일정 조회
 * GET /api/v1/events?start_date=&end_date=
 */
export async function getEvents(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  try {
    const user_id = req.user!.user_id;
    const { start_date, end_date } = req.query;

    if (!start_date || !end_date) {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "start_date와 end_date가 필요합니다.",
        },
      });
      return;
    }

    if (typeof start_date !== "string" || typeof end_date !== "string") {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "날짜 형식이 올바르지 않습니다.",
        },
      });
      return;
    }

    // 날짜 형식 검증 (YYYY-MM-DD)
    const date_regex = /^\d{4}-\d{2}-\d{2}$/;
    if (!date_regex.test(start_date) || !date_regex.test(end_date)) {
      res.status(400).json({
        success: false,
        error: {
          code: "INVALID_DATE_RANGE",
          message: "날짜 범위가 유효하지 않습니다. (YYYY-MM-DD 형식 필요)",
        },
      });
      return;
    }

    if (start_date > end_date) {
      res.status(400).json({
        success: false,
        error: {
          code: "INVALID_DATE_RANGE",
          message: "시작 날짜가 종료 날짜보다 늦을 수 없습니다.",
        },
      });
      return;
    }

    const events = await calendarService.getEvents(
      user_id,
      start_date,
      end_date,
    );

    res.json({
      success: true,
      data: {
        events,
      },
    });
  } catch (error: any) {
    logError("calendar_get_events_failed", error, req.request_id);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "서버 오류가 발생했습니다.",
      },
    });
  }
}

/**
 * 개인 일정 생성
 * POST /api/v1/events
 */
export async function createEvent(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const validation_error = getCreateEventValidationError(errors.array());
      res.status(400).json({
        success: false,
        error: validation_error,
      });
      return;
    }

    const user_id = req.user!.user_id;
    const event = await calendarService.createEvent(user_id, req.body);

    res.status(201).json({
      success: true,
      data: event,
      message: "일정이 생성되었습니다.",
    });
  } catch (error: any) {
    logError("calendar_create_event_failed", error, req.request_id);

    if (error.message === "INVALID_EVENT_PRIVACY") {
      res.status(400).json({
        success: false,
        error: {
          code: "INVALID_EVENT_PRIVACY",
          message: "공개 범위가 올바르지 않습니다.",
        },
      });
      return;
    }

    if (error.message === "INVALID_TITLE") {
      res.status(400).json({
        success: false,
        error: {
          code: "INVALID_TITLE",
          message: "제목을 입력해주세요.",
        },
      });
      return;
    }

    if (error.message === "INVALID_EVENT_TIME") {
      res.status(400).json({
        success: false,
        error: {
          code: "INVALID_EVENT_TIME",
          message: "일정 시간이 올바르지 않습니다.",
        },
      });
      return;
    }

    if (error.message === "INVALID_VISIBILITY_LEVEL") {
      res.status(400).json({
        success: false,
        error: {
          code: "INVALID_VISIBILITY_LEVEL",
          message: "공개 레벨이 올바르지 않습니다.",
        },
      });
      return;
    }

    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "서버 오류가 발생했습니다.",
      },
    });
  }
}

/** 개인 일정 전체 편집. 타인/미존재/삭제 행은 동일한 404다. */
export async function updateEvent(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const validation_error = errors.array().some(error => getValidationErrorPath(error) === "event_id")
        ? { code: "INVALID_EVENT_ID", message: "일정 ID가 올바르지 않습니다." }
        : getCreateEventValidationError(errors.array());
      res.status(400).json({ success: false, error: validation_error });
      return;
    }
    const event = await calendarService.updateEvent(req.user!.user_id, req.params.event_id, req.body);
    res.json({ success: true, data: event, message: "일정이 수정되었습니다." });
  } catch (error: any) {
    const messages: Record<string, string> = {
      INVALID_EVENT_ID: "일정 ID가 올바르지 않습니다.",
      INVALID_TITLE: "제목을 입력해주세요.",
      INVALID_EVENT_TIME: "일정 시간이 올바르지 않습니다.",
      INVALID_VISIBILITY_LEVEL: "공개 레벨이 올바르지 않습니다.",
      INVALID_EVENT_PRIVACY: "공개 범위가 올바르지 않습니다.",
      VALIDATION_ERROR: "입력값 검증에 실패했습니다.",
      EVENT_NOT_FOUND: "일정을 찾을 수 없습니다.",
    };
    const code = error instanceof Error ? error.message : "";
    if (messages[code]) {
      res.status(code === "EVENT_NOT_FOUND" ? 404 : 400).json({ success: false, error: { code, message: messages[code] } });
      return;
    }
    // 일정 본문/DB 오류의 입력값이 로그에 남지 않도록 안전한 오류만 기록한다.
    logError("calendar_update_event_failed", new Error("EVENT_UPDATE_FAILED"), req.request_id);
    res.status(500).json({ success: false, error: { code: "INTERNAL_SERVER_ERROR", message: "서버 오류가 발생했습니다." } });
  }
}

/**
 * 일정 삭제 (soft delete)
 * DELETE /api/v1/events/:event_id
 */
export async function deleteEvent(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({
        success: false,
        error: {
          code: "INVALID_EVENT_ID",
          message: "일정 ID가 올바르지 않습니다.",
        },
      });
      return;
    }

    const user_id = req.user!.user_id;
    const { event_id } = req.params;

    await calendarService.deleteEvent(user_id, event_id);

    res.json({
      success: true,
      data: {
        event_id,
      },
      message: "일정이 삭제되었습니다.",
    });
  } catch (error: any) {
    if (error.message === "EVENT_NOT_FOUND") {
      res.status(404).json({
        success: false,
        error: {
          code: "EVENT_NOT_FOUND",
          message: "일정을 찾을 수 없습니다.",
        },
      });
      return;
    }
    logError("calendar_delete_event_failed", error, req.request_id);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "서버 오류가 발생했습니다.",
      },
    });
  }
}

/**
 * 기간별 캘린더 데이터 조회 (근무표 + 일정)
 * GET /api/v1/calendar/range?start_date=&end_date=
 */
export async function getCalendarRange(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  try {
    const user_id = req.user!.user_id;
    const { start_date, end_date } = req.query;

    if (!start_date || !end_date) {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "start_date와 end_date가 필요합니다.",
        },
      });
      return;
    }

    if (typeof start_date !== "string" || typeof end_date !== "string") {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "날짜 형식이 올바르지 않습니다.",
        },
      });
      return;
    }

    // 날짜 형식 검증 (YYYY-MM-DD)
    const date_regex = /^\d{4}-\d{2}-\d{2}$/;
    if (!date_regex.test(start_date) || !date_regex.test(end_date)) {
      res.status(400).json({
        success: false,
        error: {
          code: "INVALID_DATE_RANGE",
          message: "날짜 범위가 유효하지 않습니다. (YYYY-MM-DD 형식 필요)",
        },
      });
      return;
    }

    if (start_date > end_date) {
      res.status(400).json({
        success: false,
        error: {
          code: "INVALID_DATE_RANGE",
          message: "시작 날짜가 종료 날짜보다 늦을 수 없습니다.",
        },
      });
      return;
    }

    const result = await calendarService.getCalendarRange(
      user_id,
      start_date,
      end_date,
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    logError("calendar_get_range_failed", error, req.request_id);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "서버 오류가 발생했습니다.",
      },
    });
  }
}

/**
 * 근무표 생성/수정 (UPSERT)
 * POST /api/v1/work-shifts
 */
export async function upsertWorkShift(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "요청 파라미터 오류",
          details: errors.array(),
        },
      });
      return;
    }

    const user_id = req.user!.user_id;
    const { work_date, shift_type_code, note } = req.body;

    if (!work_date || !shift_type_code) {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "work_date와 shift_type_code가 필요합니다.",
        },
      });
      return;
    }

    const work_shift = await calendarService.upsertWorkShift(
      user_id,
      work_date,
      shift_type_code,
      note,
    );

    const work_shift_with_details =
      await calendarService.getWorkShiftApiModelById(
        user_id,
        work_shift.work_shift_id,
      );

    if (!work_shift_with_details) {
      res.status(404).json({
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "근무표를 찾을 수 없습니다.",
        },
      });
      return;
    }

    res.json({
      success: true,
      data: work_shift_with_details,
    });
  } catch (error: any) {
    logError("calendar_upsert_work_shift_failed", error, req.request_id);
    if (error.message === "SHIFT_TYPE_NOT_FOUND") {
      res.status(404).json({
        success: false,
        error: {
          code: "SHIFT_TYPE_NOT_FOUND",
          message: "근무 타입을 찾을 수 없습니다.",
        },
      });
      return;
    }
    if (error.message === "TEMPLATE_NOT_FOUND") {
      res.status(404).json({
        success: false,
        error: {
          code: "TEMPLATE_NOT_FOUND",
          message: "활성 템플릿을 찾을 수 없습니다.",
        },
      });
      return;
    }
    if (error.message === "SCHEDULE_NOT_FOUND") {
      res.status(404).json({
        success: false,
        error: {
          code: "SCHEDULE_NOT_FOUND",
          message: "근무 시간표를 찾을 수 없습니다.",
        },
      });
      return;
    }
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "서버 오류가 발생했습니다.",
      },
    });
  }
}

/**
 * 근무표 수정
 * PUT /api/v1/work-shifts/:work_shift_id
 */
export async function updateWorkShift(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "요청 파라미터 오류",
          details: errors.array(),
        },
      });
      return;
    }

    const user_id = req.user!.user_id;
    const { work_shift_id } = req.params;
    const { shift_type_code, note } = req.body;

    const work_shift = await calendarService.updateWorkShift(
      user_id,
      work_shift_id,
      shift_type_code,
      note,
    );

    const work_shift_with_details =
      await calendarService.getWorkShiftApiModelById(
        user_id,
        work_shift.work_shift_id,
      );

    if (!work_shift_with_details) {
      res.status(404).json({
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "근무표를 찾을 수 없습니다.",
        },
      });
      return;
    }

    res.json({
      success: true,
      data: work_shift_with_details,
    });
  } catch (error: any) {
    logError("calendar_update_work_shift_failed", error, req.request_id);
    if (error.message === "WORK_SHIFT_NOT_FOUND") {
      res.status(404).json({
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "근무표를 찾을 수 없습니다.",
        },
      });
      return;
    }
    if (error.message === "SHIFT_TYPE_NOT_FOUND") {
      res.status(404).json({
        success: false,
        error: {
          code: "SHIFT_TYPE_NOT_FOUND",
          message: "근무 타입을 찾을 수 없습니다.",
        },
      });
      return;
    }
    if (error.message === "TEMPLATE_NOT_FOUND") {
      res.status(404).json({
        success: false,
        error: {
          code: "TEMPLATE_NOT_FOUND",
          message: "활성 템플릿을 찾을 수 없습니다.",
        },
      });
      return;
    }
    if (error.message === "SCHEDULE_NOT_FOUND") {
      res.status(404).json({
        success: false,
        error: {
          code: "SCHEDULE_NOT_FOUND",
          message: "근무 시간표를 찾을 수 없습니다.",
        },
      });
      return;
    }
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "서버 오류가 발생했습니다.",
      },
    });
  }
}

/**
 * 근무표 삭제 (soft delete)
 * DELETE /api/v1/work-shifts/:work_shift_id
 */
export async function deleteWorkShift(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  try {
    const user_id = req.user!.user_id;
    const { work_shift_id } = req.params;

    await calendarService.deleteWorkShift(user_id, work_shift_id);

    res.json({
      success: true,
      data: {
        work_shift_id,
      },
    });
  } catch (error: any) {
    logError("calendar_delete_work_shift_failed", error, req.request_id);
    if (error.message === "WORK_SHIFT_NOT_FOUND") {
      res.status(404).json({
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "근무표를 찾을 수 없습니다.",
        },
      });
      return;
    }
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "서버 오류가 발생했습니다.",
      },
    });
  }
}

/**
 * 근무표 배치 생성/수정 (UPSERT)
 * POST /api/v1/work-shifts/batch
 */
export async function batchUpsertWorkShifts(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  try {
    const user_id = req.user!.user_id;
    const { work_shifts } = req.body;

    // 1. 요청 데이터 검증
    if (!Array.isArray(work_shifts) || work_shifts.length === 0) {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "work_shifts 배열이 필요합니다.",
        },
      });
      return;
    }

    if (work_shifts.length > 100) {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "최대 100개의 근무 일정만 한 번에 저장할 수 있습니다.",
        },
      });
      return;
    }

    // 2. 각 항목 검증
    const date_regex = /^\d{4}-\d{2}-\d{2}$/;
    for (const ws of work_shifts) {
      if (!ws.work_date || !ws.shift_type_code) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "work_date와 shift_type_code는 필수입니다.",
          },
        });
        return;
      }

      // 날짜 형식 검증
      if (!date_regex.test(ws.work_date)) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "날짜 형식이 올바르지 않습니다. (YYYY-MM-DD)",
          },
        });
        return;
      }

      // shift_type_code 타입 검증
      if (typeof ws.shift_type_code !== "string") {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "shift_type_code는 문자열이어야 합니다.",
          },
        });
        return;
      }
    }

    // 3. 서비스 호출
    const saved_work_shifts = await calendarService.batchUpsertWorkShifts(
      user_id,
      work_shifts,
    );

    // 4. 성공 응답
    res.json({
      success: true,
      data: {
        work_shifts: saved_work_shifts,
      },
    });
  } catch (error: any) {
    logError("calendar_batch_upsert_work_shifts_failed", error, req.request_id);

    // 중복 날짜 에러
    if (error.message === "DUPLICATE_DATE") {
      res.status(400).json({
        success: false,
        error: {
          code: "DUPLICATE_DATE",
          message: "요청에 중복된 날짜가 포함되어 있습니다.",
          details: {
            duplicate_dates: error.duplicate_dates || [],
          },
        },
      });
      return;
    }

    // 유효하지 않은 shift_type_code
    if (error.message === "INVALID_SHIFT_TYPE") {
      res.status(400).json({
        success: false,
        error: {
          code: "INVALID_SHIFT_TYPE",
          message: "유효하지 않은 근무 타입 코드입니다.",
          details: {
            invalid_codes: [error.invalid_code],
            work_date: error.work_date,
          },
        },
      });
      return;
    }

    // 템플릿 없음
    if (error.message === "TEMPLATE_NOT_FOUND") {
      res.status(404).json({
        success: false,
        error: {
          code: "TEMPLATE_NOT_FOUND",
          message: "활성 템플릿을 찾을 수 없습니다.",
        },
      });
      return;
    }

    // 스케줄 없음
    if (error.message === "SCHEDULE_NOT_FOUND") {
      res.status(404).json({
        success: false,
        error: {
          code: "SCHEDULE_NOT_FOUND",
          message: "근무 시간표를 찾을 수 없습니다.",
          details: {
            work_date: error.work_date,
          },
        },
      });
      return;
    }

    // 템플릿 버전 없음
    if (error.message === "TEMPLATE_VERSION_NOT_FOUND") {
      res.status(404).json({
        success: false,
        error: {
          code: "TEMPLATE_VERSION_NOT_FOUND",
          message: "템플릿 버전을 찾을 수 없습니다.",
          details: {
            work_date: error.work_date,
          },
        },
      });
      return;
    }

    // 해당 날짜에 유효한 버전 없음
    if (error.message === "NO_VALID_VERSION_FOR_DATE") {
      res.status(400).json({
        success: false,
        error: {
          code: "NO_VALID_VERSION_FOR_DATE",
          message: "해당 날짜에 유효한 템플릿 버전이 없습니다.",
          details: {
            work_date: error.work_date,
            earliest_version_date: error.earliest_version_date,
          },
        },
      });
      return;
    }

    // DB 제약 위반 (UNIQUE 제약 - 하루에 2개 이상)
    if (error.name === "SequelizeUniqueConstraintError") {
      const work_shifts_data = req.body.work_shifts || [];
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "하루에 하나의 근무만 설정할 수 있습니다.",
          details: {
            conflicting_dates: Array.isArray(work_shifts_data)
              ? work_shifts_data.map((ws: any) => ws.work_date)
              : [],
          },
        },
      });
      return;
    }

    // 기타 에러
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: error.message || "서버 오류가 발생했습니다.",
      },
    });
  }
}

/**
 * 현재 사용자의 활성 템플릿 조회
 * GET /api/v1/shift-templates/current
 */
export async function getCurrentTemplate(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  try {
    const user_id = req.user!.user_id;

    const result = await shiftTemplateService.getCurrentTemplate(user_id);

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    logError("calendar_get_current_template_failed", error, req.request_id);
    if (error.message === "TEMPLATE_NOT_FOUND") {
      res.status(404).json({
        success: false,
        error: {
          code: "TEMPLATE_NOT_FOUND",
          message: "활성 템플릿을 찾을 수 없습니다.",
        },
      });
      return;
    }
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "서버 오류가 발생했습니다.",
      },
    });
  }
}

/**
 * 템플릿 이름 변경
 * PUT /api/v1/shift-templates/current
 */
export async function updateCurrentTemplate(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "입력값 검증에 실패했습니다.",
        },
        errors: errors.array(),
      });
      return;
    }

    const user_id = req.user!.user_id;
    const { name } = req.body;

    const result = await shiftTemplateService.updateTemplateName(user_id, name);

    res.json({
      success: true,
      data: {
        template_id: result.template_id,
        template_name: result.name,
        updated_at: result.created_at, // 모델에 updated_at이 없어서 created_at 사용
      },
    });
  } catch (error: any) {
    logError("calendar_update_current_template_failed", error, req.request_id);
    if (error.message === "TEMPLATE_NOT_FOUND") {
      res.status(404).json({
        success: false,
        error: {
          code: "TEMPLATE_NOT_FOUND",
          message: "활성 템플릿을 찾을 수 없습니다.",
        },
      });
      return;
    }
    if (error.message === "DUPLICATE_NAME") {
      res.status(400).json({
        success: false,
        error: {
          code: "DUPLICATE_NAME",
          message: "이미 사용 중인 템플릿 이름입니다.",
        },
      });
      return;
    }
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "서버 오류가 발생했습니다.",
      },
    });
  }
}

/**
 * 근무 타입 추가
 * POST /api/v1/shift-types
 */
export async function createShiftType(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const validation_error = getShiftTypeValidationError(errors.array());
      res.status(400).json({
        success: false,
        error: validation_error,
        errors: errors.array(),
      });
      return;
    }

    const user_id = req.user!.user_id;
    const {
      code,
      name,
      color,
      base_color,
      color_intensity,
      start_time,
      end_time,
      sort_order,
    } = req.body;

    const result = await shiftTemplateService.createShiftType(user_id, {
      ...pickShiftAlarmSettings(req.body),
      code,
      name,
      color,
      base_color,
      color_intensity,
      start_time: start_time ?? null,
      end_time: end_time ?? null,
      sort_order: sort_order ?? null,
    });

    res.status(201).json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    logError("calendar_create_shift_type_failed", error, req.request_id);
    if (error.message === "TEMPLATE_NOT_FOUND") {
      res.status(404).json({
        success: false,
        error: {
          code: "TEMPLATE_NOT_FOUND",
          message: "활성 템플릿을 찾을 수 없습니다.",
        },
      });
      return;
    }
    if (error.message === "MAX_SHIFT_TYPES_EXCEEDED") {
      res.status(400).json({
        success: false,
        error: {
          code: "MAX_SHIFT_TYPES_EXCEEDED",
          message: "근무 타입은 템플릿당 최대 10개까지 추가할 수 있습니다.",
        },
      });
      return;
    }
    if (sendShiftTypeWriteError(res, error)) {
      return;
    }
    // DB unique constraint 위반 (마이그레이션 미적용 시 발생 가능)
    if (error.name === "SequelizeUniqueConstraintError") {
      res.status(400).json({
        success: false,
        error: {
          code: "DUPLICATE_CODE",
          message: "이미 동일한 코드의 근무 타입이 존재합니다.",
        },
      });
      return;
    }
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "서버 오류가 발생했습니다.",
      },
    });
  }
}

/**
 * 근무 타입 수정
 * PUT /api/v1/shift-types/:shift_type_id
 */
export async function updateShiftType(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      const validation_error = getShiftTypeValidationError(errors.array());
      res.status(400).json({
        success: false,
        error: validation_error,
        errors: errors.array(),
      });
      return;
    }

    const user_id = req.user!.user_id;
    const { shift_type_id } = req.params;
    const {
      code,
      name,
      color,
      base_color,
      color_intensity,
      start_time,
      end_time,
      sort_order,
    } = req.body;

    const result = await shiftTemplateService.updateShiftType(
      user_id,
      shift_type_id,
      {
        ...pickShiftAlarmSettings(req.body),
        code: code !== undefined ? code : undefined,
        name,
        color: color !== undefined ? color : undefined,
        base_color: base_color !== undefined ? base_color : undefined,
        color_intensity:
          color_intensity !== undefined ? color_intensity : undefined,
        start_time: start_time !== undefined ? start_time : undefined,
        end_time: end_time !== undefined ? end_time : undefined,
        sort_order: sort_order !== undefined ? sort_order : undefined,
      },
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    const context = "calendar_update_shift_type_failed";
    logError(context, error, req.request_id);
    captureApiPayloadError(req, context, error);
    if (error.message === "SHIFT_TYPE_NOT_FOUND") {
      res.status(404).json({
        success: false,
        error: {
          code: "SHIFT_TYPE_NOT_FOUND",
          message: "근무 타입을 찾을 수 없습니다.",
        },
      });
      return;
    }
    if (error.message === "FORBIDDEN") {
      res.status(403).json({
        success: false,
        error: {
          code: "FORBIDDEN",
          message: "다른 사용자의 근무 타입을 수정할 수 없습니다.",
        },
      });
      return;
    }
    if (sendShiftTypeWriteError(res, error)) {
      return;
    }
    if (error.message === "TEMPLATE_NOT_FOUND") {
      res.status(404).json({
        success: false,
        error: {
          code: "TEMPLATE_NOT_FOUND",
          message: "활성 템플릿을 찾을 수 없습니다.",
        },
      });
      return;
    }
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "서버 오류가 발생했습니다.",
      },
    });
  }
}

/**
 * 근무 타입 삭제
 * DELETE /api/v1/shift-types/:shift_type_id
 */
export async function deleteShiftType(
  req: AuthenticatedRequest,
  res: Response,
): Promise<void> {
  try {
    const user_id = req.user!.user_id;
    const { shift_type_id } = req.params;

    const result = await shiftTemplateService.deleteShiftType(
      user_id,
      shift_type_id,
    );

    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    if (error.message === "IN_USE") {
      res.locals.shift_type_in_use = true;
      res.status(409).json({
        success: false,
        error: {
          code: "IN_USE",
          message: "해당 근무 타입이 사용 중이어서 삭제할 수 없습니다.",
        },
      });
      return;
    }
    logError("calendar_delete_shift_type_failed", error, req.request_id);
    if (error.message === "SHIFT_TYPE_NOT_FOUND") {
      res.status(404).json({
        success: false,
        error: {
          code: "SHIFT_TYPE_NOT_FOUND",
          message: "근무 타입을 찾을 수 없습니다.",
        },
      });
      return;
    }
    if (error.message === "FORBIDDEN") {
      res.status(403).json({
        success: false,
        error: {
          code: "FORBIDDEN",
          message: "다른 사용자의 근무 타입을 삭제할 수 없습니다.",
        },
      });
      return;
    }
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "서버 오류가 발생했습니다.",
      },
    });
  }
}
