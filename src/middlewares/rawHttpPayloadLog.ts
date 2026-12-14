import type { RequestHandler, Request, Response } from "express";
import type { IncomingMessage, ServerResponse } from "node:http";
import { performance } from "node:perf_hooks";
import { shift_alarm_field_validators } from "../types/shiftAlarmSettings";
import { getRequestLogUserId } from "../utils/logger";
import { shift_type_update_path } from "./shiftTypePayloadLog";

type JsonObject = Record<string, unknown>;
type Validator = (body: unknown, request_id?: string) => boolean;

const body_byte_limit = 2 * 1024;
const push_preference_path = "/api/v1/users/me/push-preferences";
const shift_type_template = `/api/v1${shift_type_update_path}`;
const shift_type_path = /^\/api\/v1\/shift-types\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\/?$/i;
const api_mounts = new Set(["/api/v1", "/api/v1/auth", "/api/v1/schedules", "/api/v1/support-board"]);
const json_media_type = /^application\/(?:[a-z0-9._+-]+\+)?json$/i;

const request_snapshots = new WeakMap<IncomingMessage, {
  validate: Validator;
  raw: string | null;
}>();

function isObject(body: unknown): body is JsonObject {
  return body !== null && typeof body === "object" && !Array.isArray(body);
}

function hasExactKeys(body: JsonObject, ...keys: string[]): boolean {
  return Object.keys(body).length === keys.length && keys.every((key) => Object.hasOwn(body, key));
}

function isShiftAlarmUpdate(body: unknown): boolean {
  return isObject(body) && Object.entries(body).every(([key, value]) =>
    Object.hasOwn(shift_alarm_field_validators, key) &&
    shift_alarm_field_validators[key as keyof typeof shift_alarm_field_validators](value),
  );
}

function isPushPreferenceUpdate(body: unknown): boolean {
  return isObject(body) && hasExactKeys(body, "push_enabled") &&
    typeof body.push_enabled === "boolean";
}

const public_errors = new Map<string, string>([
  ["UNAUTHORIZED", "로그인이 필요합니다."],
  ["ACCOUNT_DELETION_IN_PROGRESS", "회원 탈퇴가 처리 중입니다."],
  ["PROFILE_SETUP_REQUIRED", "가입 프로필을 먼저 완료해주세요."],
  ["VALIDATION_ERROR", "입력값 검증에 실패했습니다."],
  ["PHONE_VERIFICATION_UNAVAILABLE", "인증 정보를 확인할 수 없습니다. 잠시 후 다시 시도해주세요."],
  ["PUSH_PREFERENCES_UNAVAILABLE", "푸시 알림 수신 설정을 처리할 수 없습니다. 잠시 후 다시 시도해주세요."],
  ["INTERNAL_SERVER_ERROR", "서버 오류가 발생했습니다."],
]);

function isPublicError(body: unknown, request_id?: string): boolean {
  if (!isObject(body) || !Object.hasOwn(body, "success") || body.success !== false) return false;
  const { error, message } = body;
  let public_message = "서버 내부 오류가 발생했습니다.";
  if (error !== undefined) {
    if (!isObject(error) || !hasExactKeys(error, "code", "message") || typeof error.code !== "string") return false;
    const expected_message = public_errors.get(error.code);
    if (!expected_message || error.message !== expected_message) return false;
    public_message = expected_message;
  } else if (message !== public_message) {
    return false;
  }
  return Object.entries(body).every(([key, value]) =>
    key === "success" || key === "error" ||
    (key === "message" && value === public_message) ||
    (key === "request_id" && value === request_id),
  );
}

function isPushPreferenceResponse(body: unknown, request_id?: string): boolean {
  if (!isObject(body) || body.success !== true) return isPublicError(body, request_id);
  const { data } = body;
  if (!hasExactKeys(body, "success", "data") || !isObject(data) || !hasExactKeys(data, "push_enabled", "updated_at") ||
      typeof data.push_enabled !== "boolean") return false;
  const { updated_at } = data;
  return updated_at === null || (typeof updated_at === "string" &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(updated_at));
}

function snapshotBody(body: Buffer, validate: Validator, request_id?: string): string | null {
  if (body.length === 0 || body.length > body_byte_limit) return null;
  const raw = body.toString("utf8");
  const parsed: unknown = JSON.parse(raw);
  if (!validate(parsed, request_id)) return null;

  // Reject duplicate keys and alternate encodings of values that the parser discards.
  const compact = raw.replace(/"(?:[^"\\]|\\.)*"|[\t\n\r ]+/g, (token) =>
    token.startsWith('"') ? token : "",
  );
  return compact === JSON.stringify(parsed) ? raw : null;
}

// body-parser supplies the buffer before JSON parsing or mutations by validators.
export function captureRawJsonRequest(
  req: IncomingMessage, _res: ServerResponse, body: Buffer, encoding: string,
): void {
  const snapshot = request_snapshots.get(req);
  if (!snapshot || (encoding !== "utf-8" && encoding !== "utf8") ||
      !isIdentityEncoding(req.headers["content-encoding"])) return;
  try {
    snapshot.raw = snapshotBody(body, snapshot.validate);
  } catch {
    // The existing parser owns the error response for invalid JSON.
  }
}

function isIdentityEncoding(encoding: unknown): boolean {
  return encoding === undefined || (typeof encoding === "string" && encoding.toLowerCase() === "identity");
}

function classifyContentType(header: unknown): string | null {
  if (typeof header !== "string") return null;
  const type = header.split(";", 1)[0].trim().toLowerCase();
  if (json_media_type.test(type)) return "application/json";
  if (type === "application/x-www-form-urlencoded" || type === "multipart/form-data" ||
      type === "application/octet-stream" || type === "image/jpeg" ||
      type === "image/png" || type === "image/webp" || type === "text/plain" || type === "text/html") return type;
  return "other";
}

function getKnownRoute(req: Request): string | null {
  const base_url = req.baseUrl.toLowerCase();
  const route_path: unknown = req.route?.path;
  return api_mounts.has(base_url) && typeof route_path === "string"
    ? base_url + (route_path === "/" ? "" : route_path)
    : null;
}

export const logRawHttpPayload: RequestHandler = (req, res, next) => {
  const path = req.path.toLowerCase();
  if (!/^\/api\/v1(?:\/|$)/.test(path)) {
    next();
    return;
  }
  const is_push_preference = (req.method === "GET" || req.method === "PUT") &&
    (path === push_preference_path || path === `${push_preference_path}/`);
  const is_shift_update = req.method === "PUT" && shift_type_path.test(path);
  const payload_route = is_push_preference ? push_preference_path : is_shift_update ? shift_type_template : null;
  const validate_response = is_push_preference ? isPushPreferenceResponse : is_shift_update ? isPublicError : null;
  const started_at = performance.now();
  let response_body_raw: string | null = null;

  if (req.method === "PUT" && payload_route !== null) {
    request_snapshots.set(req, { validate: is_shift_update ? isShiftAlarmUpdate : isPushPreferenceUpdate, raw: null });
  }

  if (validate_response) {
    const end = res.end;
    res.end = function (this: Response, ...args: [chunk?: unknown, encoding?: BufferEncoding | (() => void), callback?: () => void]) {
      // Express has already serialized JSON and applied its no-body status rules.
      try {
        const [chunk, encoding] = args;
        if (!this.headersSent && !this.writableEnded && classifyContentType(this.getHeader("Content-Type")) === "application/json" &&
            isIdentityEncoding(this.getHeader("Content-Encoding"))) {
          if (Buffer.isBuffer(chunk)) {
            response_body_raw = snapshotBody(chunk, validate_response, req.request_id);
          } else if (typeof chunk === "string" && (typeof encoding !== "string" || encoding === "utf8" || encoding === "utf-8") &&
                     Buffer.byteLength(chunk, "utf8") <= body_byte_limit) {
            response_body_raw = snapshotBody(Buffer.from(chunk, "utf8"), validate_response, req.request_id);
          }
        }
      } catch {
        // Diagnostics must preserve res.end's return value and failures.
      }
      return Reflect.apply(end, this, args) as Response;
    };
  }

  res.once("finish", () => {
    try {
      const status = res.statusCode;
      const shift_type_in_use = status === 409 && res.locals.shift_type_in_use === true;
      const content_length = res.getHeader("Content-Length");
      const size = content_length === undefined ? NaN : Number(content_length);
      const has_no_response_body = req.method === "HEAD" || status === 204 || status === 205 || status === 304;
      console.log(JSON.stringify({
        level: status >= 500 ? "error" : status >= 400 && !shift_type_in_use ? "warn" : "info",
        event: "api_http_payload",
        request_id: req.request_id ?? null,
        user_id: getRequestLogUserId(req),
        method: req.method,
        route: payload_route ?? getKnownRoute(req),
        status,
        ...(shift_type_in_use && { expected_conflict: "IN_USE" }),
        duration_ms: Math.round((performance.now() - started_at) * 100) / 100,
        request_body_raw: request_snapshots.get(req)?.raw ?? null,
        response_body_raw: has_no_response_body ? null : response_body_raw,
        response_content_type: classifyContentType(res.getHeader("Content-Type")),
        response_bytes: has_no_response_body ? 0 : Number.isSafeInteger(size) && size >= 0 ? size : null,
      }));
    } catch {
      // Logging is best effort after the HTTP response finishes.
    } finally {
      request_snapshots.delete(req);
    }
  });

  next();
};
