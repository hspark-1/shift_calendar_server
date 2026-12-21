export type AppPlatform = "IOS" | "ANDROID";

export interface AppVersionPolicySettings {
  readonly minimum_compatibility_version: number;
  readonly update_url: string | null;
  readonly message: string;
}

interface AndroidApkPolicyBaseSettings {
  readonly minimum_compatibility_version: number;
  readonly message: string;
}

export type AndroidApkVersionPolicySettings = AndroidApkPolicyBaseSettings & (
  | {
      readonly update_method: "APK";
      readonly latest_compatibility_version: number;
      readonly latest_version: string;
      // 실제 Android versionCode를 유지한다. 별도 표시 번호는 선택이다.
      readonly latest_build_number: number;
      readonly latest_release_build_number?: number | null;
      readonly update_url: string;
      readonly apk_size_bytes: number;
      readonly apk_sha256: string;
      readonly apk_package_name: "com.hspark.shiftmate";
      readonly apk_signing_certificate_sha256: string;
    }
  | {
      readonly update_method: "NONE";
      readonly minimum_compatibility_version: 0;
      readonly latest_compatibility_version: null;
      readonly latest_version: null;
      readonly latest_build_number: null;
      readonly latest_release_build_number?: null;
      readonly update_url: null;
      readonly apk_size_bytes: null;
      readonly apk_sha256: null;
      readonly apk_package_name: null;
      readonly apk_signing_certificate_sha256: null;
    }
);

const update_message = "안정적인 서비스 이용을 위해 최신 앱으로 업데이트해 주세요.";

// 정책 변경은 이 파일에서 검토하고 서버 재실행/재배포로 반영합니다.
// 0: 차단 비활성. 스토어 채널은 설치 가능한 출시본에 맞춰 별도로 변경한다.
export const app_version_policies: Readonly<Record<AppPlatform, AppVersionPolicySettings>> = Object.freeze({
  IOS: Object.freeze({
    minimum_compatibility_version: 4,
    update_url: "https://apps.apple.com/kr/app/id6831957246",
    message: update_message,
  }),
  ANDROID: Object.freeze({
    minimum_compatibility_version: 2,
    update_url: "https://play.google.com/store/apps/details?id=com.hspark.shiftmate",
    message: update_message,
  }),
});

// 직접 배포 채널 전용. 공개 APK 전체 검증을 마친 뒤 이 정책을 배포한다.
export const android_apk_version_policy: AndroidApkVersionPolicySettings = Object.freeze({
  minimum_compatibility_version: 4,
  latest_compatibility_version: 4,
  latest_version: "1.5.0",
  latest_build_number: 13,
  latest_release_build_number: 1,
  update_method: "APK",
  update_url: "https://www.shiftmate.co.kr/download/ShiftMate-1.5.0-13-android.apk",
  apk_size_bytes: 66463194,
  apk_sha256: "669d3f25577b42247e49e63ba86d0fbf23438800f5e73aba4775b386dde14f4a",
  apk_package_name: "com.hspark.shiftmate",
  apk_signing_certificate_sha256: "7a037ff5fa6ba80c20f4af898af745d5fd7c4b6870f19ab2a0a936032b23dfa4",
  message: update_message,
});
