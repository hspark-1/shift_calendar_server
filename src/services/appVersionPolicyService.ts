import {
  android_apk_version_policy,
  app_version_policies,
  type AndroidApkVersionPolicySettings,
  type AppPlatform,
  type AppVersionPolicySettings,
} from "../config/appVersionPolicy";
export type { AppPlatform } from "../config/appVersionPolicy";

export interface AppVersionPolicy {
  schema_version: 1;
  platform: AppPlatform;
  minimum_compatibility_version: number;
  update_url: string | null;
  message: string;
}

export type AndroidApkVersionPolicy = AndroidApkVersionPolicySettings & {
  schema_version: 2;
  platform: "ANDROID";
};

export class AppVersionPolicyConfigurationError extends Error {
  readonly code = "APP_VERSION_POLICY_CONFIGURATION_ERROR";
  constructor(readonly configuration_field: string) {
    super(`앱 호환 정책 설정을 확인해 주세요: ${configuration_field}`);
    this.name = "AppVersionPolicyConfigurationError";
  }
}

function isValidStoreUrl(value: string, platform: AppPlatform): boolean {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port || url.hash) return false;
    if (platform === "IOS") {
      return url.hostname === "apps.apple.com" && !url.search &&
        /^\/(?:[a-z]{2}\/)?app\/(?:[^/]+\/)?id6831957246\/?$/.test(url.pathname);
    }
    return url.hostname === "play.google.com" && url.pathname === "/store/apps/details" &&
      url.searchParams.getAll("id").length === 1 &&
      url.searchParams.get("id") === "com.hspark.shiftmate";
  } catch {
    return false;
  }
}

export function createAppVersionPolicy(platform: AppPlatform, settings: AppVersionPolicySettings): AppVersionPolicy {
  const minimum = settings.minimum_compatibility_version;
  if (!Number.isInteger(minimum) || minimum < 0 || minimum > 2147483647) {
    throw new AppVersionPolicyConfigurationError(`${platform}.minimum_compatibility_version`);
  }
  if (settings.update_url !== null && typeof settings.update_url !== "string") {
    throw new AppVersionPolicyConfigurationError(`${platform}.update_url`);
  }
  const update_url = settings.update_url?.trim() ?? null;
  if ((update_url !== null && !isValidStoreUrl(update_url, platform)) || (minimum > 0 && !update_url)) {
    throw new AppVersionPolicyConfigurationError(`${platform}.update_url`);
  }
  if (typeof settings.message !== "string" || !settings.message.trim() || settings.message.trim().length > 300) {
    throw new AppVersionPolicyConfigurationError(`${platform}.message`);
  }
  return {
    schema_version: 1,
    platform,
    minimum_compatibility_version: minimum,
    update_url,
    message: settings.message.trim(),
  };
}

export function getAppVersionPolicy(platform: AppPlatform): AppVersionPolicy {
  return createAppVersionPolicy(platform, app_version_policies[platform]);
}

const max_compatibility_version = 2147483647;
const max_apk_size_bytes = 536870912;
const apk_version_pattern = /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/;
const sha256_pattern = /^[0-9a-f]{64}$/;
const apk_metadata_fields = [
  "latest_compatibility_version",
  "latest_version",
  "latest_build_number",
  "update_url",
  "apk_size_bytes",
  "apk_sha256",
  "apk_package_name",
  "apk_signing_certificate_sha256",
] as const;

function isIntegerInRange(value: unknown, minimum: number, maximum: number): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= minimum && value <= maximum;
}

function invalidApkConfiguration(field: keyof AndroidApkVersionPolicySettings): never {
  throw new AppVersionPolicyConfigurationError(`ANDROID.APK.${field}`);
}

export function createAndroidApkVersionPolicy(settings: AndroidApkVersionPolicySettings): AndroidApkVersionPolicy {
  if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
    throw new AppVersionPolicyConfigurationError("ANDROID.APK");
  }
  const minimum = settings.minimum_compatibility_version;
  if (!isIntegerInRange(minimum, 0, max_compatibility_version)) {
    invalidApkConfiguration("minimum_compatibility_version");
  }
  if (typeof settings.message !== "string" || !settings.message.trim() || settings.message.trim().length > 300) {
    invalidApkConfiguration("message");
  }

  const common_policy = {
    schema_version: 2 as const,
    platform: "ANDROID" as const,
    message: settings.message.trim(),
  };
  if (settings.update_method === "NONE") {
    if (minimum !== 0) invalidApkConfiguration("minimum_compatibility_version");
    if (settings.latest_release_build_number != null) invalidApkConfiguration("latest_release_build_number");
    for (const field of apk_metadata_fields) {
      if (settings[field] !== null) invalidApkConfiguration(field);
    }
    return {
      ...common_policy,
      minimum_compatibility_version: 0,
      latest_compatibility_version: null,
      latest_version: null,
      latest_build_number: null,
      update_method: "NONE",
      update_url: null,
      apk_size_bytes: null,
      apk_sha256: null,
      apk_package_name: null,
      apk_signing_certificate_sha256: null,
    };
  }
  if (settings.update_method !== "APK") invalidApkConfiguration("update_method");
  if (!isIntegerInRange(settings.latest_compatibility_version, minimum, max_compatibility_version)) {
    invalidApkConfiguration("latest_compatibility_version");
  }
  if (typeof settings.latest_version !== "string" || !apk_version_pattern.test(settings.latest_version)) {
    invalidApkConfiguration("latest_version");
  }
  if (!isIntegerInRange(settings.latest_build_number, 1, max_compatibility_version)) {
    invalidApkConfiguration("latest_build_number");
  }
  const release_build = settings.latest_release_build_number;
  if (release_build != null && !isIntegerInRange(release_build, 1, max_compatibility_version)) {
    invalidApkConfiguration("latest_release_build_number");
  }
  // 문자열 완전 일치로 URL 정규화(포트, 경로, 인코딩 등)에 의한 차이를 허용하지 않는다.
  const expected_url = `https://www.shiftmate.co.kr/download/ShiftMate-${settings.latest_version}-${settings.latest_build_number}-android.apk`;
  if (settings.update_url !== expected_url) invalidApkConfiguration("update_url");
  if (!isIntegerInRange(settings.apk_size_bytes, 1, max_apk_size_bytes)) {
    invalidApkConfiguration("apk_size_bytes");
  }
  if (typeof settings.apk_sha256 !== "string" || !sha256_pattern.test(settings.apk_sha256)) {
    invalidApkConfiguration("apk_sha256");
  }
  if (settings.apk_package_name !== "com.hspark.shiftmate") invalidApkConfiguration("apk_package_name");
  if (typeof settings.apk_signing_certificate_sha256 !== "string" || !sha256_pattern.test(settings.apk_signing_certificate_sha256)) {
    invalidApkConfiguration("apk_signing_certificate_sha256");
  }

  // 설정 객체 전체를 노출하지 않고 계약의 필드만 반환한다.
  return {
    ...common_policy,
    minimum_compatibility_version: settings.minimum_compatibility_version,
    latest_compatibility_version: settings.latest_compatibility_version,
    latest_version: settings.latest_version,
    latest_build_number: settings.latest_build_number,
    ...(release_build != null ? { latest_release_build_number: release_build } : {}),
    update_url: settings.update_url,
    apk_size_bytes: settings.apk_size_bytes,
    apk_sha256: settings.apk_sha256,
    apk_package_name: settings.apk_package_name,
    apk_signing_certificate_sha256: settings.apk_signing_certificate_sha256,
    update_method: "APK",
  };
}

export function getAndroidApkVersionPolicy(): AndroidApkVersionPolicy {
  return createAndroidApkVersionPolicy(android_apk_version_policy);
}

export function validateAppVersionPolicyConfiguration(): void {
  getAppVersionPolicy("IOS");
  getAppVersionPolicy("ANDROID");
  getAndroidApkVersionPolicy();
}
