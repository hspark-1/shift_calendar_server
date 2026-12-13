import {
  getBooleanEnvironmentVariable,
  getPositiveIntegerEnvironmentVariable,
  getRequiredEnvironmentVariable,
} from "./environment";

export type InvitationType = "FRIEND_INVITE" | "GROUP_INVITE";
export type InvitationOperation = "issue" | "resolve" | "accept" | "friend_request";

export const invitation_token_pattern = /^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/;

export function isInvitationEnabled(): boolean {
  return getBooleanEnvironmentVariable("INVITATION_LINKS_ENABLED", false);
}

export function getInvitationPublicOrigin(): string {
  const origin = getRequiredEnvironmentVariable("INVITATION_PUBLIC_ORIGIN");
  const url = new URL(origin);
  if (url.protocol !== "https:" || (origin !== url.origin && origin !== `${url.origin}/`)) {
    throw new Error("INVITATION_PUBLIC_ORIGIN에는 HTTPS origin을 지정해야 합니다.");
  }
  return url.origin;
}

function getBoundedInteger(name: string, fallback: number, max: number): number {
  const value = getPositiveIntegerEnvironmentVariable(name, fallback);
  if (value > max) throw new Error(`${name}은(는) ${max} 이하여야 합니다.`);
  return value;
}

export function getInvitationPolicy(type: InvitationType) {
  const prefix = type === "FRIEND_INVITE" ? "FRIEND_LINK" : "GROUP_LINK";
  return {
    ttl_days: getBoundedInteger(`${prefix}_TTL_DAYS`, type === "FRIEND_INVITE" ? 30 : 7, 365),
    max_uses: getBoundedInteger(`${prefix}_MAX_USES`, 30, 10000),
  };
}

const rate_limits: Record<InvitationOperation, number> = {
  issue: 10,
  resolve: 60,
  accept: 20,
  friend_request: 20,
};

export function getInvitationRateLimit(operation: InvitationOperation): number {
  return getBoundedInteger(`INVITATION_${operation.toUpperCase()}_LIMIT_PER_MINUTE`, rate_limits[operation], 10000);
}

function optionalPattern(name: string, pattern: RegExp): string | undefined {
  const value = process.env[name]?.trim();
  if (value && !pattern.test(value)) throw new Error(`${name} 형식이 올바르지 않습니다.`);
  return value || undefined;
}

export function getInvitationWebSettings() {
  return {
    app_scheme: optionalPattern("INVITATION_KAKAO_LINK_SCHEME", /^kakao[a-f0-9]{32}$/),
    ios_app_id: optionalPattern("INVITATION_IOS_APP_ID", /^[A-Z0-9]{10}\.[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/),
    android_package_name: optionalPattern("INVITATION_ANDROID_PACKAGE_NAME", /^[A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z][A-Za-z0-9_]*)+$/),
    android_cert_sha256: optionalPattern("INVITATION_ANDROID_CERT_SHA256", /^(?:[A-Fa-f0-9]{64}|(?:[A-Fa-f0-9]{2}:){31}[A-Fa-f0-9]{2})$/),
  };
}

export function validateInvitationConfiguration(): void {
  if (!isInvitationEnabled()) return;
  getInvitationPublicOrigin();
  getInvitationPolicy("FRIEND_INVITE");
  getInvitationPolicy("GROUP_INVITE");
  for (const operation of Object.keys(rate_limits) as InvitationOperation[]) {
    getInvitationRateLimit(operation);
  }
  const { android_package_name, android_cert_sha256 } = getInvitationWebSettings();
  if (Boolean(android_package_name) !== Boolean(android_cert_sha256)) {
    throw new Error("Android App Links에는 패키지명과 서명 인증서가 모두 필요합니다.");
  }
}
