import { getSupportBoardFilterTerms, getSupportBoardMode } from "../config/supportBoard";

export const support_categories = ["BUG_REPORT", "USAGE_QUESTION", "FEATURE_REQUEST", "OTHER"] as const;
export const support_audiences = ["PRIVATE", "BOARD"] as const;
export const support_report_targets = ["POST", "AUTHOR", "OFFICIAL_REPLY"] as const;
export const support_report_reasons = ["SPAM", "ABUSE", "PERSONAL_INFORMATION", "OTHER"] as const;
export const support_moderation_reasons = ["REVIEWED", ...support_report_reasons] as const;

export type SupportCategory = typeof support_categories[number];
export type SupportAudience = typeof support_audiences[number];
export type SupportReportTarget = typeof support_report_targets[number];
export type SupportReportReason = typeof support_report_reasons[number];
export type SupportModerationReason = typeof support_moderation_reasons[number];

export const support_uuid_pattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

export class SupportBoardError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly retry_after?: number,
  ) {
    super(message);
    this.name = "SupportBoardError";
  }
}

export function supportPostNotFound(): SupportBoardError {
  return new SupportBoardError(404, "SUPPORT_POST_NOT_FOUND", "문의를 찾을 수 없습니다.");
}

export function supportAuthorUnavailable(): SupportBoardError {
  return new SupportBoardError(409, "SUPPORT_AUTHOR_UNAVAILABLE", "이 문의의 작성자에게 해당 동작을 할 수 없습니다.");
}

export function requireSupportBoardMode(write = false): void {
  const mode = getSupportBoardMode();
  if (mode === "OFF") {
    throw new SupportBoardError(503, "SUPPORT_BOARD_DISABLED", "현재 게시판을 이용할 수 없습니다.");
  }
  if (write && mode === "READ_ONLY") {
    throw new SupportBoardError(503, "SUPPORT_BOARD_READ_ONLY", "현재 문의와 답변을 보낼 수 없습니다.");
  }
}

export function validateSupportText(value: unknown, maximum: number): value is string {
  if (typeof value !== "string" || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u.test(value)) return false;
  const length = Array.from(value.trim()).length;
  return length >= 1 && length <= maximum && !/[\uD800-\uDFFF]/u.test(value);
}

const content_signals = [
  /[\w.%+-]+@[\w.-]+\.[a-z]{2,}/i,
  /(?:^|\D)(?:\+?82[\s-]?(?:0)?|0)1[016789][\s().-]*\d{3,4}[\s().-]*\d{4}(?!\d)/,
  /(?:^|\D)\d{6}[- ]?[1-8]\d{6}(?!\d)/,
  /\beyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\b/i,
  /\b(?:authorization|bearer|access[_ -]?token|refresh[_ -]?token|api[_ -]?key|password)[\s:=]+[\w./+=-]{8,}/i,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/i,
];

export function validatePublicSupportContent(...parts: string[]): void {
  const content = parts.join("\n").normalize("NFKC").toLowerCase();
  const blocked = content_signals.some((signal) => signal.test(content)) ||
    getSupportBoardFilterTerms().some((term) => content.includes(term));
  if (blocked) {
    throw new SupportBoardError(409, "SUPPORT_CONTENT_REVIEW_REQUIRED", "개인정보나 공개 제한 내용을 확인해 주세요.");
  }
}

interface SupportCursor {
  at: string;
  id: string;
}

export function encodeSupportCursor(scope: string, at: string, id: string): string {
  return Buffer.from(JSON.stringify([scope, at, id])).toString("base64url");
}

export function decodeSupportCursor(cursor: string | undefined, scope: string): SupportCursor | null {
  if (cursor === undefined) return null;
  try {
    if (!/^[a-zA-Z0-9_-]{1,512}$/.test(cursor)) throw new Error();
    const decoded: unknown = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
    if (!Array.isArray(decoded) || decoded.length !== 3) throw new Error();
    const [cursor_scope, at, id] = decoded;
    if (cursor_scope !== scope || typeof at !== "string" || typeof id !== "string" ||
        !/^(?!0000)\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/.test(at) ||
        !support_uuid_pattern.test(id) || new Date(at).toISOString().slice(0, 23) !== at.slice(0, 23) ||
        encodeSupportCursor(scope, at, id) !== cursor) {
      throw new Error();
    }
    return { at, id };
  } catch {
    throw new SupportBoardError(400, "VALIDATION_ERROR", "페이지 커서가 올바르지 않습니다.");
  }
}
