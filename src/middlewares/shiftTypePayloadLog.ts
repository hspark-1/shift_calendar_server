import type { NextFunction, Request, Response } from "express";
import { shift_alarm_field_validators } from "../types/shiftAlarmSettings";
import { summarizeError, type ErrorSummary } from "../utils/logger";

type ErrorContext = "calendar_update_shift_type_failed" | "unhandled_request_error";
type RequestErrorSummary = ErrorSummary & { error_context: ErrorContext | null };
type LogBody = Record<string, unknown>;
type BodySnapshot = { body: LogBody | null; omitted: boolean };

const active_requests = new WeakMap<Request, RequestErrorSummary>();
const body_byte_limit = 2 * 1024;
const public_error_messages = new Map<string, string>([
  ["INTERNAL_SERVER_ERROR", "서버 오류가 발생했습니다."],
  ["PHONE_VERIFICATION_UNAVAILABLE", "인증 정보를 확인할 수 없습니다. 잠시 후 다시 시도해주세요."],
]);
const unhandled_error_message = "서버 내부 오류가 발생했습니다.";

export const shift_type_update_path = "/shift-types/:shift_type_id";

function readOwnField(body: unknown, field: string): unknown {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    return undefined;
  }
  return Object.getOwnPropertyDescriptor(body, field)?.value;
}

function getTimePresence(value: unknown): string {
  if (value === undefined) return "omitted";
  if (value === null) return "null";
  if (value === "") return "empty";
  return "provided";
}

function sanitizeRequestBody(body: unknown): LogBody {
  const sanitized: LogBody = {
    start_time: getTimePresence(readOwnField(body, "start_time")),
    end_time: getTimePresence(readOwnField(body, "end_time")),
  };

  for (const [field, validate] of Object.entries(shift_alarm_field_validators)) {
    const value = readOwnField(body, field);
    if (validate(value)) sanitized[field] = value;
  }
  return sanitized;
}

function sanitizeResponseBody(body: unknown): LogBody {
  const sanitized: LogBody = {};
  const success = readOwnField(body, "success");
  if (typeof success === "boolean") sanitized.success = success;

  const error = readOwnField(body, "error");
  const code = readOwnField(error, "code");
  const public_message =
    typeof code === "string" ? public_error_messages.get(code) : undefined;
  if (public_message !== undefined) {
    sanitized.error = {
      code,
      ...(readOwnField(error, "message") === public_message && {
        message: public_message,
      }),
    };
  }

  if (readOwnField(body, "message") === unhandled_error_message) {
    sanitized.message = unhandled_error_message;
  }
  return sanitized;
}

function snapshotBody(body: unknown, sanitize: (body: unknown) => LogBody): BodySnapshot {
  try {
    const sanitized = sanitize(body);
    if (Buffer.byteLength(JSON.stringify(sanitized)) <= body_byte_limit) {
      return { body: sanitized, omitted: false };
    }
  } catch {
    // 본문 정제나 직렬화 실패는 로그의 해당 필드에만 영향을 준다.
  }
  return { body: null, omitted: true };
}

export function captureApiPayloadError(
  req: Request,
  error_context: ErrorContext,
  error: unknown,
): void {
  if (!active_requests.has(req)) return;
  active_requests.set(req, { error_context, ...summarizeError(error) });
}

export function logShiftTypePayload(req: Request, res: Response, next: NextFunction): void {
  if (process.env.API_PAYLOAD_LOG_ENABLED !== "true") {
    next();
    return;
  }

  const request = snapshotBody(req.body, sanitizeRequestBody);
  let response: BodySnapshot | undefined;
  active_requests.set(req, { error_context: null, error_message: null });

  const original_json = res.json;
  res.json = function (this: Response, ...args: Parameters<Response["json"]>) {
    response = snapshotBody(args[0], sanitizeResponseBody);
    return original_json.apply(this, args);
  };

  res.once("finish", () => {
    const status = res.statusCode;
    const error_summary = active_requests.get(req);
    active_requests.delete(req);

    if (status < 500 || status >= 600 || response === undefined) return;
    const content_type = res.getHeader("Content-Type");
    if (typeof content_type !== "string" || !/^application\/(?:[\w.-]+\+)?json(?:\s*;|$)/i.test(content_type)) {
      return;
    }

    try {
      console.log(JSON.stringify({
        level: "error",
        event: "api_payload",
        request_id: req.request_id ?? null,
        method: req.method,
        route: `/api/v1${shift_type_update_path}`,
        status,
        request_body: request.body,
        response_body: response.body,
        ...(request.omitted && { request_body_omitted: true }),
        ...(response.omitted && { response_body_omitted: true }),
        ...error_summary,
      }));
    } catch {
      // 응답 완료 후 로그 출력 오류가 요청 처리에 영향을 주지 않도록 한다.
    }
  });

  next();
}
