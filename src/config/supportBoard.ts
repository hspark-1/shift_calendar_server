import { default_support_terms_route, default_support_terms_version } from "./defaultSupportBoardTerms";
import {
  EnvironmentValidationError, getPositiveIntegerEnvironmentVariable,
  getRequiredEnvironmentVariable, validateProfileImageApiEnvironment,
} from "./environment";

export type SupportBoardMode = "OFF" | "READ_ONLY" | "OPEN";
export const support_terms_version_pattern = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/;

export function getSupportBoardMode(): SupportBoardMode {
  const mode = process.env.SUPPORT_BOARD_MODE?.trim() || "OFF";
  if (mode === "OFF" || mode === "READ_ONLY" || mode === "OPEN") return mode;
  throw new EnvironmentValidationError("SUPPORT_BOARD_MODE", "OFF, READ_ONLY, OPEN 중 하나가 필요합니다.");
}

export function getSupportTerms(): { version: string; url: string } | null {
  const version = process.env.SUPPORT_BOARD_TERMS_VERSION?.trim();
  const url = process.env.SUPPORT_BOARD_TERMS_URL?.trim();
  if (!version && !url) {
    if (getSupportBoardMode() !== "OPEN") return null;
    const api_origin = getRequiredEnvironmentVariable("PROFILE_IMAGE_API_BASE_URL");
    validateProfileImageApiEnvironment();
    return {
      version: default_support_terms_version,
      url: new URL(`/api/v1${default_support_terms_route}`, api_origin).href,
    };
  }
  if (!version || !support_terms_version_pattern.test(version)) {
    throw new EnvironmentValidationError("SUPPORT_BOARD_TERMS_VERSION", "1~64자의 약관 버전이 필요합니다.");
  }
  const parsed_url = url ? URL.parse(url) : null;
  if (!url || !parsed_url || parsed_url.protocol !== "https:" || parsed_url.username || parsed_url.password) {
    throw new EnvironmentValidationError("SUPPORT_BOARD_TERMS_URL", "HTTPS 약관 주소가 필요합니다.");
  }
  return { version, url };
}

const rate_settings = {
  CREATE_POST: ["SUPPORT_BOARD_POST_LIMIT_PER_HOUR", 10],
  ADD_REPLY: ["SUPPORT_BOARD_REPLY_LIMIT_PER_HOUR", 100],
  REPORT: ["SUPPORT_BOARD_REPORT_LIMIT_PER_HOUR", 30],
  READ: ["SUPPORT_BOARD_READ_LIMIT_PER_HOUR", 1200],
} as const;

export type SupportBoardOperation = keyof typeof rate_settings;

export function getSupportBoardLimit(operation: SupportBoardOperation): number {
  const [name, default_value] = rate_settings[operation];
  const limit = getPositiveIntegerEnvironmentVariable(name, default_value);
  if (limit > 1000000) {
    throw new EnvironmentValidationError(name, "시간당 한도는 1000000 이하여야 합니다.");
  }
  return limit;
}

export function getSupportBoardFilterTerms(): string[] {
  return (process.env.SUPPORT_BOARD_FILTER_TERMS ?? "")
    .split(",")
    .map((term) => term.normalize("NFKC").trim().toLowerCase())
    .filter(Boolean);
}

export function validateSupportBoardConfiguration(): void {
  if (getSupportBoardMode() === "OFF") return;
  getSupportTerms();
  getSupportBoardLimit("CREATE_POST");
  getSupportBoardLimit("ADD_REPLY");
  getSupportBoardLimit("REPORT");
  getSupportBoardLimit("READ");
}
