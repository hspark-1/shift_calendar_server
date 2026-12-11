import type { Request } from "express";

const log_user_uuid_pattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function getRequestLogUserId(req: Pick<Request, "user">): string | null {
  const user_id = req.user?.user_id;
  if (typeof user_id !== "string" || user_id.length !== 36 || !log_user_uuid_pattern.test(user_id)) {
    return null;
  }
  return user_id.toLowerCase();
}

interface ErrorLike {
  name?: unknown;
  code?: unknown;
  status?: unknown;
  status_code?: unknown;
  environment_variable?: unknown;
  configuration_field?: unknown;
  parent?: unknown;
  original?: unknown;
  constraint?: unknown;
  response?: {
    status?: unknown;
  };
}

const db_error_messages = new Map<string, string>([
  ["23502", "Not-null constraint violated"],
  ["23503", "Foreign key constraint violated"],
  ["23505", "Unique constraint violated"],
  ["23514", "Check constraint violated"],
  ["23P01", "Exclusion constraint violated"],
]);

const db_constraint_sqlstates = new Map<string, string>([
  ["fk_work_shifts_schedule", "23503"],
  ["fk_shift_schedules_type", "23503"],
  ["fk_shift_schedules_version", "23503"],
  ["uq_shift_schedules", "23505"],
  ["ck_shift_types_alarm_settings", "23514"],
]);

export interface ErrorSummary {
  error_message: string | null;
  db_sqlstate?: string;
  db_constraint?: string;
}

function asErrorLike(error: unknown): ErrorLike | undefined {
  return typeof error === "object" && error !== null
    ? (error as ErrorLike)
    : undefined;
}

export function summarizeError(error: unknown): ErrorSummary {
  try {
    const error_like = asErrorLike(error);
    for (const candidate of [error_like?.parent, error_like?.original, error_like]) {
      const db_error = asErrorLike(candidate);
      const db_sqlstate = db_error?.code;
      if (typeof db_sqlstate !== "string") continue;
      const error_message = db_error_messages.get(db_sqlstate);
      if (error_message === undefined) continue;

      const db_constraint = db_error?.constraint;
      return {
        error_message,
        db_sqlstate,
        ...(typeof db_constraint === "string" &&
          db_constraint_sqlstates.get(db_constraint) === db_sqlstate && { db_constraint }),
      };
    }
  } catch {
    // 진단 정보 조회 실패가 오류 응답을 막지 않도록 한다.
  }
  return { error_message: null };
}

export function logError(
  context: string,
  error: unknown,
  request_id?: string
): void {
  try {
    const error_like = asErrorLike(error);
    const error_name =
      error instanceof Error
        ? error.name
        : typeof error_like?.name === "string"
          ? error_like.name
          : "UnknownError";
    const error_code =
      typeof error_like?.code === "string" ? error_like.code : undefined;
    const http_status_candidates = [
      error_like?.status_code,
      error_like?.status,
      error_like?.response?.status,
    ];
    const http_status = http_status_candidates.find(
      (candidate): candidate is number => typeof candidate === "number"
    );
    const environment_variable =
      typeof error_like?.environment_variable === "string"
        ? error_like.environment_variable
        : undefined;
    const configuration_field =
      typeof error_like?.configuration_field === "string"
        ? error_like.configuration_field
        : undefined;
    const { error_message } = summarizeError(error);

    console.error(
      JSON.stringify({
        level: "error",
        context,
        request_id: request_id ?? null,
        error_name,
        error_code: error_code ?? null,
        environment_variable: environment_variable ?? null,
        ...(configuration_field === undefined ? {} : { configuration_field }),
        http_status: http_status ?? null,
        ...(error_message === null ? {} : { error_message }),
      })
    );
  } catch {
    // 로그 출력이 실패해도 호출자의 오류 처리 흐름을 유지한다.
  }
}

export interface AppleAuthLogEvent {
  request_id?: string;
  platform?: "ios" | "android";
  user_id?: string;
  action: "challenge" | "callback" | "login";
  result: "success" | "denied" | "error";
  error_code?: string;
  duration_ms: number;
}

export function logAppleAuthEvent(event: AppleAuthLogEvent): void {
  const output = {
    level: event.result === "error" ? "error" : "info",
    context: "apple_auth",
    request_id: event.request_id ?? null,
    provider: "APPLE",
    platform: event.platform ?? null,
    user_id: event.user_id ?? null,
    action: event.action,
    result: event.result,
    error_code: event.error_code ?? null,
    duration_ms: event.duration_ms,
  };

  if (event.result === "error") {
    console.error(JSON.stringify(output));
    return;
  }
  console.log(JSON.stringify(output));
}

export interface GoogleAuthLogEvent {
  request_id?: string;
  user_id?: string;
  result: "success" | "denied" | "error";
  error_code?: string;
  duration_ms: number;
  is_new_user?: boolean;
}

export function logGoogleAuthEvent(event: GoogleAuthLogEvent): void {
  const output = {
    level: event.result === "error" ? "error" : "info",
    context: "google_auth",
    request_id: event.request_id ?? null,
    provider: "GOOGLE",
    user_id: event.user_id ?? null,
    action: "google_login",
    result: event.result,
    error_code: event.error_code ?? null,
    duration_ms: event.duration_ms,
    is_new_user: event.is_new_user ?? null,
  };

  if (event.result === "error") {
    console.error(JSON.stringify(output));
    return;
  }
  console.log(JSON.stringify(output));
}

export interface KakaoAuthLogEvent {
  request_id?: string;
  user_id?: string;
  action: "token_login" | "legacy_route_access";
  result: "success" | "denied" | "error";
  error_code?: string;
  duration_ms: number;
  is_new_user?: boolean;
}

export function logKakaoAuthEvent(event: KakaoAuthLogEvent): void {
  const output = {
    level: event.result === "error" ? "error" : "info",
    context: "kakao_auth",
    request_id: event.request_id ?? null,
    provider: "KAKAO",
    user_id: event.user_id ?? null,
    action: event.action,
    result: event.result,
    error_code: event.error_code ?? null,
    duration_ms: event.duration_ms,
    is_new_user: event.is_new_user ?? null,
  };

  if (event.result === "error") {
    console.error(JSON.stringify(output));
    return;
  }
  console.log(JSON.stringify(output));
}

export interface GroupLogEvent {
  request_id?: string;
  actor_user_id: string;
  group_id?: string;
  invitation_id?: string;
  action: string;
  result: "success" | "denied" | "error";
  http_status: number;
  error_code?: string;
  error_message?: string;
  duration_ms: number;
  range_days?: number;
  member_count?: number;
  row_count?: number;
  response_bytes?: number;
}

export function logGroupEvent(event: GroupLogEvent): void {
  const output = {
    level: event.result === "error" ? "error" : "info",
    context: "group_api",
    request_id: event.request_id ?? null,
    actor_user_id: event.actor_user_id,
    group_id: event.group_id ?? null,
    invitation_id: event.invitation_id ?? null,
    action: event.action,
    result: event.result,
    http_status: event.http_status,
    error_code: event.error_code ?? null,
    error_message: event.error_message ?? null,
    duration_ms: event.duration_ms,
    range_days: event.range_days ?? null,
    member_count: event.member_count ?? null,
    row_count: event.row_count ?? null,
    response_bytes: event.response_bytes ?? null,
  };

  if (event.result === "error") {
    console.error(JSON.stringify(output));
    return;
  }
  console.log(JSON.stringify(output));
}
