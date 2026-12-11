import { getPhoneKeys, phoneDigest } from "../config/phoneVerification";
import { PhoneVerificationError } from "../services/phoneVerificationError";
import { normalizeKoreanMobile } from "./phone";

type ChallengeRequestSummary = {
  purpose: "SIGNUP" | "PHONE_CHANGE" | null;
  valid_phone: boolean;
  phone_fingerprint: string | null;
  phone_fingerprint_key_version: string | null;
};

function summarizeChallengeRequest(body: unknown): ChallengeRequestSummary {
  const input = body && typeof body === "object" && !Array.isArray(body)
    ? body as Record<string, unknown>
    : {};
  const phone = normalizeKoreanMobile(input.phone);
  const purpose = input.purpose === "SIGNUP" || input.purpose === "PHONE_CHANGE"
    ? input.purpose
    : null;
  const summary: ChallengeRequestSummary = {
    purpose, valid_phone: phone !== null,
    phone_fingerprint: null, phone_fingerprint_key_version: null,
  };
  if (phone) {
    try {
      // Use a dedicated keyed digest (not a plain hash) of the normalized number.
      // No raw number, suffix, token, identity or request body is emitted.
      const key_version = getPhoneKeys().current;
      summary.phone_fingerprint = phoneDigest("challenge-observability", phone.e164, key_version);
      summary.phone_fingerprint_key_version = key_version;
    } catch {
      // Missing/unavailable diagnostic metadata must not alter the API result.
    }
  }
  return summary;
}

export function logPhoneChallengeResult(
  request_id: string | undefined,
  body: unknown,
  error?: PhoneVerificationError,
  source: "controller" | "auth_rate_limit" = "controller",
): void {
  try {
    const status = error?.status_code ?? 200;
    const event = {
      level: error ? "error" : "info",
      event: "phone_challenge_result",
      source,
      context: error ? "phone_challenge_failed" : "phone_challenge_succeeded",
      request_id: request_id ?? null,
      method: "POST",
      route: "/api/v1/auth/phone/challenges",
      http_status: status,
      ...(error && {
        error_name: error.name,
        error_code: error.code,
        environment_variable: null,
      }),
      request_body: source === "controller" ? summarizeChallengeRequest(body) : null,
      // Do not log the original result, including challenge ID and returned phone.
      response_body: error ? {
        success: false,
        error: {
          code: error.code,
          ...(error.retry_after_seconds !== undefined && {
            retry_after_seconds: error.retry_after_seconds,
          }),
        },
      } : { success: true },
    };
    if (error) console.error(JSON.stringify(event));
    else console.log(JSON.stringify(event));
  } catch {
    // Observability is best-effort and cannot change authentication outcomes.
  }
}
