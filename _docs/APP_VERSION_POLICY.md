# 앱 API 호환 버전과 강제 업데이트

## iOS App Store 1.5.0 (빌드 1) 최소 호환 4 (2026-12-21)

한국 App Store에서 2026-12-21 18:55:43 KST에 공개된 iOS 1.5.0을 확인했다. iOS 출시본은 빌드 1, API 호환 번호 4다. 직접 배포 APK 1.5.0(내부 빌드 13)과 함께 호환 4를 적용하는 출시 범위에 맞춰 iOS 정책의 최소값도 4로 올린다. [한국 App Store 공개 정보](https://itunes.apple.com/lookup?id=6831957246&country=kr) · [FE 출시 기록](../../shift_calendar/_docs/releases/1.5.0.md)

**Behavior change** iOS 1.4.0처럼 호환 번호가 3 이하인 앱은 App Store 필수 업데이트를 안내받는다. 채널별 최소 호환 번호는 iOS 4, Android 직접 배포 4, Android Play 2다. iOS 응답은 기존 schema 1과 한국 App Store URL을 사용한다. 롤백은 iOS 최소값을 3으로 복원해 배포한다. [결정 기록](DECISIONS.md#adr-0080--ios-app-store-150에도-최소-호환-번호-4를-적용한다)

## Android 직접 배포 APK 1.5.0 (내부 빌드 13) (2026-12-20)

아래 표는 12월 20일 Android 직접 배포 정책을 준비할 때의 채널별 값이다.

| 채널 또는 항목 | 정책 값 |
|---|---|
| Android 직접 배포 최소·최신 호환 번호 | 4 / 4 |
| Android APK 버전 / 내부 번호 / 표시 번호 | 1.5.0 / 13 / 1 |
| iOS App Store 최소 / Android Play 최소 | 3 / 2 |
| APK URL | `https://www.shiftmate.co.kr/download/ShiftMate-1.5.0-13-android.apk` |
| APK 크기 | 66,463,194바이트 |
| APK SHA-256 | `669d3f25577b42247e49e63ba86d0fbf23438800f5e73aba4775b386dde14f4a` |
| APK 패키지 | `com.hspark.shiftmate` |
| APK signer SHA-256 | `7a037ff5fa6ba80c20f4af898af745d5fd7c4b6870f19ab2a0a936032b23dfa4` |

**Behavior change** 배포 후 직접 배포 정책을 조회하는 앱은 호환 번호가 3 이하면 빌드 13으로 필수 업데이트를 안내한다. 호환 번호 4 이상은 앱에 진입할 수 있다. 앱은 설치된 `versionCode`와 대상의 내부 번호를 비교한다. 당시 한국 App Store에는 1.4.0이 제공 중이었다. 현재 iOS 정책은 위 절을 따른다. [FE 출시 기록](../../shift_calendar/_docs/releases/1.5.0.md)

로컬 출시 APK의 크기·SHA-256·manifest·ZIP CRC와 단일 v2 서명을 검증했다. 공식 APK URL은 준비 시점에 HTTP 404였다. **서버 정책 배포 전** APK를 공식 URL에 공개하고 외부 전체 GET으로 원본의 바이트·크기·해시·서명을 대조한다. 이어 공개 `develop`을 비공개 `main`에 병합하고 Stage 및 운영에서 채널별 정책 응답·health/readiness와 구형 직접 설치 앱의 업데이트 흐름을 확인한다. 이번 변경에는 API 스키마, DB migration, 환경변수 변경이 없다. [배포 원칙](DEPLOYMENT_GUIDE.md)

다운로드와 설치가 정상이고 강제 업데이트만 풀어야 하면 APK 최신 정보는 두고 직접 배포의 최소값을 3으로 복구한다. 파일 제공이나 설치가 실패하면 직전 정상 이미지 또는 빌드 11·최소 3 정책으로 복구한다. [작업 기록](WORKLOG.md#2026-12-20-앱-150-빌드-13-서버-배포-준비)

## Android 직접 배포 APK 1.4.0 (내부 빌드11) (2026-12-14)

Android 설정의 앱 업데이트에서 1.4.0을 내려받을 수 있도록 공개 APK를 최신 대상으로 등록한다. 공개 전체 GET과 로컬 출시 원본의 바이트 일치, ZIP CRC, 패키지와 내부 빌드 번호, 이전 APK와 동일한 단일 v2 서명을 확인했다. [FE 출시 기록](../../shift_calendar/_docs/releases/1.4.0.md).

| 채널/항목 | 값 |
|---|---|
| iOS 최소 / Android Play 최소 | 3 / 2 |
| Android direct 최소 / 최신 호환 | 3 / 3 |
| APK 버전 / 내부 번호 / 표시 번호 | 1.4.0 / 11 / 1 |
| APK URL | `https://www.shiftmate.co.kr/download/ShiftMate-1.4.0-11-android.apk` |
| APK 크기 | 66167950 |
| APK SHA-256 | `c97e7f1f59132a7deda8ab7deb4ac7e5ca5d23bbde1f1296f28c84369e914cb9` |
| APK 패키지 | `com.hspark.shiftmate` |
| APK signer SHA-256 | `7a037ff5fa6ba80c20f4af898af745d5fd7c4b6870f19ab2a0a936032b23dfa4` |

공개 1.4.0 앱은 호환 번호 3으로 빌드됐다. 최소 4는 현재 최신 앱을 업데이트 화면에 가두므로, 호환 4 이상의 신규 앱이 해당 채널에 공개된 뒤 적용할 수 있다. 호환 3인 기존 Android 빌드 10은 설정에서 빌드 11로 업데이트할 수 있다. 긴급 롤백은 직전 빌드 10 정책을 복구한다. [검증 기록](WORKLOG.md).

## Android 직접 배포 APK 1.3.1 (내부 빌드10) (2026-12-08)

사용자 요청에 따라 최신 APK를 갱신한다. 공식 URL의 HEAD200 및 전체 GET 파일을 로컬 APK와 바이트 단위 대조하고 ZIP CRC, manifest, 단일 v2 서명을 재검증했다. 실제 versionCode10과 표시 번호1은 기존 계약대로 분리한다. 기존 API 호환 번호 및 iOS/Play 정책은 유지한다. **2026-12-08 02:44:50 KST Stage·운영 배포 완료**. 양 환경의 실제 정책 응답과 전체 APK 메타데이터/health/readiness/cache ready를 검증했다.

| 채널/항목 | 값 |
|---|---|
| iOS 최소 | 3 |
| Android Store(v1) 최소 | 2 |
| Android direct 최소/최신 호환 | 3 / 3 |
| APK 버전 / 내부 번호 / 표시 번호 | 1.3.1 / 10 / 1 |
| APK URL | `https://www.shiftmate.co.kr/download/ShiftMate-1.3.1-10-android.apk` |
| APK 크기 | 65954710 |
| APK SHA-256 | `087bf2750a99d8387bad7422db2624f863fe585d9dfc33f1363340b7b406dcc3` |
| APK 패키지 | `com.hspark.shiftmate` |
| APK signer SHA-256 | `7a037ff5fa6ba80c20f4af898af745d5fd7c4b6870f19ab2a0a936032b23dfa4` |

기존 호환3의 빌드9 앱은 계속 이용할 수 있고 설정에서 상위 versionCode10 업데이트를 확인할 수 있다. DB/env/계약 변경 없음. 문제 시 기존 v2 APK9 정책으로 복구하고 필요 시 최소값을 완화한다. [FE 출시 기록](../../shift_calendar/_docs/releases/1.3.1.md) · [배포 상태](WORKLOG.md).

## 1.3.0(1) 최소 호환3 (2026-12-07)

사용자 요청에 따라 한국 App Store 1.3.0 공개(lookup 캐시 무효화 재조회), Android 공식 APK 전체 GET·원본 일치·manifest/단일 signer 검증을 확인하고 iOS와 직접 APK의 최소값을3으로 인상한다. Play Store는 이번 출시 대상이 아니고 제공이 확인되지 않아 최소2를 유지한다. **2026-12-07 19:14 KST Stage·운영 배포 완료**: 세 채널 실제 정책 200/no-store/request ID, APK 전체 출시 메타데이터와 health/readiness/cache ready를 검증했다.

| 채널/항목 | 값 |
|---|---|
| iOS 최소 | 3 |
| Android Store(v1) 최소 | 2 |
| Android direct 최소/최신 호환 | 3 / 3 |
| APK 표시 버전 / 내부 번호 / 표시 번호 | 1.3.0 / 9 / 1 |
| APK URL | `https://www.shiftmate.co.kr/download/ShiftMate-1.3.0-9-android.apk` |
| APK 크기 | 65594098 |
| APK SHA-256 | `728492a7d42f2d76c56844251100c77eabd92d7ec7b6efac995cbf775f2cbb8f` |
| APK 패키지 | `com.hspark.shiftmate` |
| APK signer SHA-256 | `7a037ff5fa6ba80c20f4af898af745d5fd7c4b6870f19ab2a0a936032b23dfa4` |

**Behavior change**: iOS/direct 호환2 이하 업데이트 필수, 호환3 이상 허용. 기존8 파일·서명·스토어 URL/스키마 유지, DB/env 변화 없음. 긴급 해제는 endpoint 삭제 대신 최소2 또는0의 정상 응답으로 복구한다. 아래 12-06 정책은 과거 출시 기록이다. [FE 1.3.0 출시 증빙](../../shift_calendar/_docs/releases/1.3.0.md).

## Android versionCode와 표시용 번호 분리

기존 v2 APK의 `latest_build_number`는 Android 실제 versionCode 및 URL 파일명용으로 유지한다. 화면 표시 전용 `latest_release_build_number`는 선택 필드(1~2147483647)로 추가한다. APK에서 생략/null이면 응답에서 생략하고 FE는 내부 번호를 표시한다. NONE은 생략/null만 허용하며 정상 응답은 기존과 동일하다. 기존 v1 응답에 추가하지 않는다.

실제 2026-12-07 출시: 1.3.0(1)의 내부 번호 9이며 `latest_version: "1.3.0"`, `latest_build_number: 9`, `latest_release_build_number: 1`, URL `https://www.shiftmate.co.kr/download/ShiftMate-1.3.0-9-android.apk`. 실제 값은 FE 출시 메타데이터와 대조하고 공개 APK 검증 후 기존 정책 나머지 필드와 함께 갱신한다. 2026-12-06 사용자 승인 공개8 정책은 실제 번호8/표시 번호8을 함께 제공하며 최소2를 유지한다(Stage/운영 배포 완료). 표시 번호만으로 강제 업데이트하지 않는다. [FE 발급 가이드](../../shift_calendar/_docs/APP_VERSION_POLICY.md#android-versioncode-관리).

파일 역할: 기존 `src/config/appVersionPolicy.ts`의 선택 필드 타입, `src/services/appVersionPolicyService.ts`의 표시 번호 검증/응답 투영, `src/openapi/appVersionPolicyOpenApi.json` 선택 스키마, `test/appVersionPolicy.test.cjs`의 구/신 계약 테스트를 사용한다. 별도 저장소, DB, env, 엔드포인트는 필요 없다. 롤백 시 해당 선택 필드만 생략하면 기존 표시로 복귀한다. 2026-12-06 20:26 KST Stage·운영 배포를 완료했다. 당시 기존 빌드7 및 최소2 응답은 그대로였으며 Stage OpenAPI의 선택 필드 계약을 확인했다.

## Android 직접 배포 채널 v2 (2026-12-06)

**당시 상태: 2026-12-06 20:45 KST Stage/운영 최신 공개 빌드8/표시8/최신호환2 배포 완료. 세 채널 최소2.** 기존 iOS/Android v1 최소2/Store URL 유지, 양 환경의 no-store/request ID 및 readiness·Stage OpenAPI를 실제 검증했다. 최초 배포와 실제 APK 활성화는 구분한다. 이후 최신 정책은 문서 상단 최신 출시 절을 우선한다.

### 공개 API 계약

| 요청 | HTTP | 응답 |
|---|---|---|
| `GET /api/v1/app/version-policy?platform=IOS` | 200 | schema 1, 최소2, `https://apps.apple.com/kr/app/id6831957246` |
| `GET /api/v1/app/version-policy?platform=ANDROID` | 200 | schema 1, 최소2, `https://play.google.com/store/apps/details?id=com.hspark.shiftmate` |
| `GET /api/v1/app/version-policy?platform=ANDROID&update_channel=APK` | 200 | schema 2, 독립 APK/NONE 정책 |
| `GET /api/v1/app/version-policy?platform=IOS&update_channel=APK` 또는 잘못된 query | 400 | `VALIDATION_ERROR` |
| 선택 정책 설정 오류 | 503 | `APP_VERSION_POLICY_UNAVAILABLE` |

`platform`은 필수 단일 문자열 IOS/ANDROID, `update_channel`은 생략 또는 ANDROID의 정확한 단일 문자열 APK만 허용한다. 빈 값/대소문자 불일치/중복/배열/객체는 400. 기존 v1 응답에는 v2 필드를 추가하지 않는다. 200/400/503에 `Cache-Control: no-store`, `X-Request-ID`가 있다. 오류에는 기존 `success:false`, `error:{code,message}`, `request_id`를 반환한다. 400의 기존 `errors`에는 입력 원문이 없다. 503 안내는 `업데이트 정보를 확인하지 못했습니다.`이며 로그에는 안전한 설정 필드명(`ANDROID.APK.<field>`)·오류 코드·request ID를 남긴다. 인증/JWT 갱신·개인 정보·DB 접근은 없다.

### 공개 빌드8 최신 정책 (2026-12-06 사용자 승인)

세 채널의 최소 API 호환 번호를 모두 2로 유지/설정한다. APK 직접 배포 채널의 최신 소스 정본 및 양 환경의 실제 검증 응답값은 다음과 같다. 호환0/1인 v2 게이트 앱은 강제 업데이트 화면으로 이동하고 호환2 이상은 허용한다. 호환2인 앱은 더 높은 빌드가 있을 때 설정에서 선택 업데이트를 확인한다. 기존 Store 및 iOS의 v1 응답은 변경하지 않는다.

| 정책 항목 | 값 |
|---|---|
| `update_method` | APK |
| `minimum_compatibility_version` / `latest_compatibility_version` | 2 / 2 |
| `latest_version` / `latest_build_number` / `latest_release_build_number` | 1.2.0 / 8 / 8 |
| `update_url` | `https://www.shiftmate.co.kr/download/ShiftMate-1.2.0-8-android.apk` |
| `apk_size_bytes` | 65577782 |
| `apk_sha256` | `0507793ce44045a5b54e679cd97d5e8eb7e9596f2e6c1260c26dcb538a3bd554` |
| `apk_package_name` | com.hspark.shiftmate |
| `apk_signing_certificate_sha256` | `7a037ff5fa6ba80c20f4af898af745d5fd7c4b6870f19ab2a0a936032b23dfa4` |

공개 파일 전체 HTTPS GET·원본 비교, 크기·SHA-256·manifest·단일 인증서 검증을 재수행했다. 현재 공개 빌드8은 기존 빌드7과 동일한 QA 서명의 실제 Direct Release 산출물이며 내부 번호8/표시 번호8/FE 호환2 증빙을 확인했다. 기존 빌드7 파일은 변경하지 않는다. 사용자 승인 정책 적용은 기존 키를 유지하는 범위이며 정식 배포 키 전환은 별도 인수 사항이다. 호환 번호 비교는 build-number 비교와 독립이며 앱의 차단 게이트를 서버 인증/인가로 대체하지 않는다.

### 초기 비활성 및 긴급 복원 응답

최초 배포 당시 신규 채널의 실제 응답(롤백 시 정상 복원 목표):

```json
{
  "success": true,
  "data": {
    "schema_version": 2,
    "platform": "ANDROID",
    "minimum_compatibility_version": 0,
    "latest_compatibility_version": null,
    "latest_version": null,
    "latest_build_number": null,
    "update_method": "NONE",
    "update_url": null,
    "apk_size_bytes": null,
    "apk_sha256": null,
    "apk_package_name": null,
    "apk_signing_certificate_sha256": null,
    "message": "현재 제공되는 업데이트가 없습니다."
  }
}
```

### v2 필드 검증

기존 필드는 모두 필수 존재한다. APK일 때 기존 메타데이터는 전부 non-null, NONE일 때 기존 APK 메타데이터는 모두 null이다. 신규 `latest_release_build_number`만 선택이다.

| 필드 | APK | NONE |
|---|---|---|
| `schema_version` | 정수 2 | 정수 2 |
| `platform` | ANDROID | ANDROID |
| `minimum_compatibility_version` | 정수 0~2147483647 | 0 |
| `latest_compatibility_version` | 최소값 이상, 정수 0~2147483647 | null |
| `latest_version` | 실제 versionName, X.Y.Z (각 숫자 0 또는 leading zero 없는 양의 정수) | null |
| `latest_build_number` | 실제 versionCode 정수 1~2147483647 | null |
| `latest_release_build_number` | 선택 표시 번호 정수 1~2147483647, 생략/null이면 기존 표시 | 생략/null |
| `update_method` | APK | NONE |
| `update_url` | 정확한 `https://www.shiftmate.co.kr/download/ShiftMate-X.Y.Z-N-android.apk` | null |
| `apk_size_bytes` | 정수 1~536870912 (512 MiB) | null |
| `apk_sha256` | 최종 서명 APK 전체 SHA-256, 소문자 hex 64자리, 콜론 없음 | null |
| `apk_package_name` | `com.hspark.shiftmate` | null |
| `apk_signing_certificate_sha256` | 실제 단일 signer 인증서 SHA-256, 소문자 hex 64자리, 콜론 없음 | null |
| `message` | trim 후 1~300자 | 동일 |

URL은 검증된 표시 버전과 빌드로 생성한 문자열과 완전히 일치해야 한다. 다른 host/HTTP/port(443 포함)/userinfo/query/fragment/인코딩/여분 경로/공백은 거절한다. URL redirect와 실제 파일의 일치 여부는 출시 검증에서 확인한다(서비스는 네트워크로 URL을 요청하지 않음). 파일명, 버전, 빌드, 실제 메타데이터를 함께 변경한다. 표시 버전/빌드 증가로 호환 번호가 자동 증가하지 않고, 호환 번호가 바뀌는 것은 실제 새 API 규격 지원 때만 가능하다. 이전보다 높은 versionCode 검사는 출시 인수에서 이전 아티팩트와 대조한다. 정적 서비스는 배포 이력을 저장하지 않는다.

실제 출시 메타데이터를 담은 APK 응답은 [OpenAPI directApk 예시](../src/openapi/appVersionPolicyOpenApi.json)에서 확인할 수 있다. 앱의 호환 번호가 최소값 이상이면 앱에 진입할 수 있고, 설정에서 더 높은 내부 빌드를 선택 업데이트로 안내할 수 있다.

### 정책 정본 및 흐름

`src/config/appVersionPolicy.ts`에 있는 기존 `app_version_policies`(v1)과 불변 `android_apk_version_policy`(v2)를 독립 관리한다. APK/NONE discriminated union으로 타입을 분리하고 `createAndroidApkVersionPolicy(settings)`가 모든 필드와 교차 조건을 검사한다. `validateAppVersionPolicyConfiguration()`은 양 플랫폼 v1 및 v2를 DB 연결/listen 전에 검증한다. 설정 불일치는 API 시작 실패로 처리한다.

```text
Router (no-store, platform/update_channel 단일값 검증)
 → validateRequestMiddleware
 → AppVersionPolicyController (채널 선택)
 → getAppVersionPolicy(platform) / getAndroidApkVersionPolicy()
 → appVersionPolicy.ts (불변 소스 설정)
 → 기존 success/error DTO
```

`APP_UPDATE_*`·추가 env override·DB/migration/seed 없음. 동일 서버 이미지의 정책은 동일하므로 Stage APK 실험은 별도 격리 QA 인스턴스/검토된 빌드에서 수행한다. 실제 운영 이미지에 테스트값을 넣지 않는다. 기존 v1 router mount, 서버 시작 검증 호출, OpenAPI 병합은 그대로 재사용한다.

### FE 연계 및 릴리스 인수

- 직접 배포 Android 빌드4 이상에서만 v2를 요청한다. iOS/Play/빌드3은 기존 v1을 유지한다. 구서버 v1 fallback은 FE에서 처리하되 Play URL을 APK 설치원으로 사용하지 않는다. 채널별 정책 캐시를 분리하고 최신 정책을 재확인한 뒤 다운로드한다.
- APK가 없는 초기 계약을 먼저 배포한다. build4 수동 설치 후 격리 QA에서 실제 동일 서명 build5(호환2)를 대상으로 선택 업데이트와 별도 필수 업데이트 테스트를 한다. 실제 정식 배포 서명 전환 및 사용자 데이터 보존 인수는 FE/운영 별도 승인 사항이다. Debug 인증서는 QA 전용이다.
- 출시 담당자는 완전한 단일 APK(분할 APK/AAB 제외)의 manifest package/versionName/versionCode, FE 증빙 호환 번호, 이전 릴리스 대비 증가 build-number, 기존 설치 앱과 호환되는 단일 signer를 확인한다. `apksigner verify --verbose --print-certs <APK>`, SHA-256 및 정확한 바이트 수를 최종 산출물에서 추출·대조한다. 해시 검증만으로 서명 검증을 대체하지 않는다.
- 기존 www Nginx 다운로드 경로를 재사용한다. 운영 담당자가 현재 vhost 설정/파일 실제 경로·권한·root 관리, GET/HEAD만 허용, 심볼릭 링크 차단, autoindex off, 정확한 파일명/MIME/attachment/no-store/nosniff 및 TLS를 확인한다. 업로드 완료 후 해시 검증하고 새 파일명으로 원자적으로 공개하며, 기존 파일을 덮어쓰거나 redirect하지 않는다. 서명키/keystore/비밀값을 APK 또는 웹 디렉터리에 두지 않는다.
- 외부에서 HEAD 200·MIME `application/vnd.android.package-archive`·크기·파일명·헤더를 확인하고 **전체 GET** 다운로드로 SHA-256/길이/서명/패키지/빌드를 원본과 대조한다. HEAD만으로 해시 검증 완료가 아니다. 제한 외 파일/디렉터리 목록 거부 및 기존 지원/개인정보 페이지·Stage/운영 API health도 확인한다.
- 파일 공개 인수 후 소스의 `android_apk_version_policy` 객체 한 건 전체를 바꿔 검토·테스트·빌드·배포한다. 기존 최소값을 유지하거나 최초 검증된 2 이하부터 활성화한다. 프록시 query 전달 및 200/400/503 no-store, 실제 정책 및 앱 사용자 승인 설치/데이터 유지·iOS/Play 회귀를 검증한다. 기존 파일 보존/정책 변경·롤백 결과를 기록한다. legacy 지원 종료·최소값 인상은 별도 승인이다.

2026-12-06 읽기 전용 외부 확인: 기존 QA 빌드2 공식 URL HEAD 200, 65,327,462 bytes, 정확한 APK MIME/attachment, no-store/nosniff, redirect 없음. 다운로드 디렉터리 HEAD 404, 지원·개인정보 페이지와 Stage/운영 API health 모두 200. 이는 기존 공개 경로 확인이며 신규 APK의 파일/해시/서명 또는 현재 서버 내부 Nginx 설정·권한과 v2 프록시 동작까지 확인한 것은 아니다. 이 최초 확인 이후 QA 빌드7의 실제 파일 전체 GET/해시/서명 대조 및 로컬 정책 테스트를 수행했다. 최초 Stage/운영에는 v2 계약을 NONE/0으로 배포했고 이후 사용자 승인으로 공개 빌드7/최소2 활성화 배포를 완료했다. 정식 서명 인수와 실제 사용자 설치는 별도다.

### 로컬 강제 업데이트 화면 QA (2026-12-06)

현재 개발 PC의 Git 제외 파일 `.vscode/app-version-policy-qa.cjs`는 기존 정책 코드·Express·ts-node에만 의존하는 정책 전용 테스트 서버다. 최초 빌드3/최소1로 화면을 검증한 뒤 사용자 공개 빌드7의 전체 GET 및 서명을 대조하여 현재 설정을 빌드7/최소1/최신호환2로 갱신했다. 로컬 QA 설정은 운영용 소스의 `android_apk_version_policy`와 독립이며 운영 정책을 덮어쓰지 않는다. `.vscode/launch.json`의 **Debug local APK policy QA (no DB)** 또는 서버 프로젝트 루트의 `node .vscode/app-version-policy-qa.cjs`로 실행한다. 같은 3000 포트의 정상 API 서버와 동시에 실행하지 않는다. 이 QA 서버는 정책 경로만 제공하며 DB/사용자 API는 실행하지 않는다.

- 로컬 기준 변경: QA 파일의 `qa_settings.minimum_compatibility_version` 수정 후 QA 서버 재시작. 1이면 호환0 차단, 0이면 차단 비활성. 등록된 APK의 실제 호환2보다 최소값을 높일 수 없다.
- 앱은 Debug 직접 배포 로컬 호환0 구성으로 실행한다. 홈→복귀/재실행에서 정책을 다시 조회한다.
- 최초 빌드3 정책에서 빌드6 기기에 강제 화면과 업데이트 버튼 비활성을 확인했다. 공개 빌드7 정책으로 갱신·재시작 후 실기기에서 최신 v1.2.0(7)·62.5 MB 및 업데이트 버튼 활성까지 확인했다. 실제 기기 다운로드/설치는 사용자 승인 테스트로 남겼다. APK는 파일명만으로 자동 선택하지 않으며 새 파일 공개 후 정책 메타데이터도 함께 갱신해야 한다.
- 테스트 종료: QA 최소0으로 재시작 또는 정상 API 서버의 v2 NONE/0을 앱에서 재조회하여 차단 캐시를 해제한다. QA 실행을 중단하고 정상 서버 실행 구성을 사용한다. 파일은 현재 PC 로컬용이며 공개/자동 배포 정본이 아니다.

### v2 롤백

1. 문제가 있는 APK 채널만 최소값을 이전 허용값 또는 정상 NONE/0으로 바꾸고 재빌드·배포한다. v2 응답 200을 먼저 확인하고 차단 캐시 해제를 인수한다. endpoint 제거 또는 schema 1로만 회귀하면 이미 차단된 앱이 풀리지 않을 수 있다.
2. 새 다운로드 광고 중지가 필요하면 NONE 전환 후 문제 파일만 격리한다. 과거 파일을 같은 이름으로 바꾸지 않고 기존 지원/개인정보/API를 유지한다.
3. 더 높은 빌드가 이미 설치된 기기는 강제 다운그레이드/데이터 삭제 대신 같은 신뢰 서명과 더 높은 빌드의 수정 APK로 복구한다. 실제 API 호환성 변경과 최소값을 함께 검토한다.

**Behavior change**: 직접 배포 채널을 명시한 Android만 schema 2를 받는다. legacy 응답/인증·DB·일정은 변경하지 않는다. 결정은 [ADR-0063](DECISIONS.md#adr-0063-android-apk-직접-배포-채널의-버전-정책을-분리한다), 로컬 시험과 배포 현황은 [WORKLOG](WORKLOG.md#2026-12-06)를 참조한다.

## 목적과 버전 구분 (기존 v1 이력)

2026-11-08 사용자 요청: 서버 배포로 구버전 앱과 호환되지 않을 때 앱 이용을 차단하고 업데이트로 안내한다. 판정 기준은 App Store 출시 여부가 아닌 별도 API 호환 번호다.

| 값 | 2026-11-23 확인값 | 변경 시점 |
|---|---|---|
| `AppConstants.api_compatibility_version` | `2` | 앱이 새로운 서버 호환 규격을 지원하도록 구현했을 때 코드와 함께 증가 |
| 사용자에게 표시하는 앱 버전 | `1.1.0` | 스토어 새 버전 출시 |
| iOS 빌드 번호 | `9` (인접 Flutter 소스 기준) | 새 제출용 바이너리 생성 |
| 서버 최소 호환 번호 | 소스 정본 `2` (IOS/ANDROID) | 소스 수정·검토 후 서버 재실행/재배포 |

`앱 호환 번호 < 서버 최소 호환 번호`이면 필수 업데이트다. 같은 값은 허용한다. 서버값 `0`은 차단 비활성이다. 빌드 번호만 올려도 API 호환 번호가 자동으로 증가하지 않는다.

## 2026-11-23 서버 최소 호환 번호 2 적용

사용자 배포 요청으로 iOS·Android 최소값을 1→2로 변경한다. 인접 Flutter의 `AppConstants`에서 Release 호환 번호2·표시 버전1.1.0, pubspec에서 빌드9를 직접 확인했다. 이는 스토어 공개 완료의 증거와는 구분한다. 한국 스토어1.0 조회와 구앱 차단 영향을 안내한 뒤 사용자가 “지금 Stage·운영 모두 2로 배포”를 확정해 이번에는 스토어 공개 대기 없이 진행한다. **Behavior change**: 정책 게이트가 있는 호환1 앱은 업데이트 화면을 표시하고 호환2 이상은 허용한다. API 경로/DTO·스토어 URL·DB/env는 유지한다. Stage/운영 배포와 자동 CI가 성공했고 양 환경 IOS/ANDROID 최소2·정책200/no-store·health/ready200을 확인했다. 스토어 공개·실기기 업데이트 이동 인수는 별도이며 상세는 WORKLOG의 이번 작업을 따른다. 아래 최초 배포/과거 최소값 설명은 당시 이력이며 현재 정책은 이 절과 소스 정본을 우선한다.

## 흐름과 상태 수명

```text
CupertinoApp.builder → AppUpdateGate (Navigator 전체를 감쌈)
  → AppUpdateController.check()
  → AppUpdateRepository → 공개 Dio GET /app/version-policy?platform=IOS
  → AppUpdatePolicy 검증/비교
      ├─ 지원: 기존 로그인/캘린더/현재 route 표시
      └─ 미지원: 전체 업데이트 화면, 스토어 이동·다시 확인만 제공
```

- 앱 시작과 foreground 복귀 시 확인하며 동시에 발생한 확인은 같은 Future를 공유한다. 상시 서버 polling은 하지 않으므로 계속 foreground인 앱의 다음 검사는 복귀/재실행 시점이다.
- 최초 확인 중에는 기존 Navigator 자식 진입을 보류한다. 확인 후 이미 열린 상세·다이얼로그도 게이트 뒤로 숨기며 우회 가능한 닫기/나중에 버튼은 없다. 기존 route 상태는 유지한다.
- 정책/비교 결과는 앱 전체 domain state로 `StateNotifierProvider`에 유지하며 `autoDispose`는 사용하지 않는다. `ProviderScope` 종료 시 notifier가 dispose되고 뒤늦은 응답은 상태를 바꾸지 않는다. 화면의 스토어 열기 상태·실패 메시지는 위젯 UI state다.
- 정책 요청은 public endpoint로 인증·토큰 갱신을 하지 않는다. 5초 제한·timeout 취소·redirect 금지·no-cache 요청을 적용한다. Dio 오류는 기존 `ApiException` 매핑을 거친다.
- 정상 정책은 SharedPreferences에 API base URL+플랫폼별로 저장한다. 서버가 최소값을 낮추거나 `0`을 반환하면 저장된 차단도 해제한다.
- 조회/파싱 실패 시 이미 알고 있는 차단 정책은 유지한다. 캐시도 없는 최초 조회 실패(미배포 404 포함)는 앱을 허용한다. 따라서 이 게이트는 서버의 인증/인가나 구 API 차단을 대체하지 않으며 오프라인 최초 사용의 강제 차단을 보장하지 않는다. 캐시 저장 장애가 현재 수신한 차단 정책을 무효화하지는 않는다.
- 업데이트는 `url_launcher 6.3.2`의 externalApplication으로 연다. 6.3.3은 Dart 3.11을 요구해 현재 3.10.4와 호환되지 않으므로 6.3.2를 고정했다. 열기 실패는 차단 화면 안에서 재시도를 안내한다.

## 서버 기존 v1 계약

`GET /api/v1/app/version-policy?platform=IOS` (`IOS` 또는 `ANDROID`, 인증 없음).

```json
{
  "success": true,
  "data": {
    "schema_version": 1,
    "platform": "IOS",
    "minimum_compatibility_version": 2,
    "update_url": "https://apps.apple.com/kr/app/id6831957246",
    "message": "안정적인 서비스 이용을 위해 최신 앱으로 업데이트해 주세요."
  }
}
```

- `schema_version=1`, 일치하는 플랫폼, 0~2147483647 정수와 최대 300자 메시지를 검증한다. 최소값이 양수면 스토어 주소가 필수다.
- 스토어 주소는 HTTPS, credential/fragment/비표준 port 금지. iOS는 `apps.apple.com`의 확인된 ID `6831957246`, Android는 `play.google.com/store/apps/details?id=com.hspark.shiftmate`만 허용하며 `id`가 중복되면 거절한다. App ID를 바꿀 때는 양쪽 검증 코드도 함께 변경한다.
- 잘못된 query는 400 `VALIDATION_ERROR`, 잘못된 운영 설정은 안전한 503 `APP_VERSION_POLICY_UNAVAILABLE`이다. 서버는 no-store 응답·request ID·설정 필드명만 담은 구조화 오류 로그를 사용하며 DB를 읽거나 쓰지 않는다.
- 서버 구현은 기존 main 작업 보존을 위해 `develop` 기반 `codex/app-compatibility-policy` 분리 작업 트리에 준비했다. 실제 배포/운영 env 변경/DB 변경은 수행하지 않았다.

## 서버 소스 설정 (기존 v1 정본)

기존 v1 정책은 `src/config/appVersionPolicy.ts`의 `app_version_policies`에서 수정한다. 신규 v2는 위 독립 설정을 사용한다. env override와 환경별 자동 분기는 없으며 같은 이미지의 정책은 동일하다.

```typescript
IOS: {
  minimum_compatibility_version: 2,
  update_url: "https://apps.apple.com/kr/app/id6831957246",
  message: "안정적인 서비스 이용을 위해 최신 앱으로 업데이트해 주세요.",
},
ANDROID: {
  minimum_compatibility_version: 2,
  update_url: "https://play.google.com/store/apps/details?id=com.hspark.shiftmate",
  message: "안정적인 서비스 이용을 위해 최신 앱으로 업데이트해 주세요.",
},
```

- 파일 역할: 플랫폼별 타입·불변 설정. 의존성 없음. 사용 예: `minimum_compatibility_version`을 수정한 뒤 `npm run build`와 정책 회귀를 실행한다.
- service는 `createAppVersionPolicy(platform, settings)`로 정수 0~2147483647, 해당 앱의 HTTPS store URL과 300자 이하 문구를 검증한다. 양수 최소값에는 URL이 필수이며 0일 때 null을 허용한다.
- API 시작은 `validateAppVersionPolicyConfiguration()`으로 양 플랫폼을 검증한다. 오류는 `APP_VERSION_POLICY_CONFIGURATION_ERROR`와 `configuration_field`만 구조화 로그로 남기며 설정 원문을 노출하지 않는다.
- `APP_UPDATE_*` env는 더 이상 읽지 않는다. 예전 파일에 값이 남아 있어도 소스 정책을 바꿀 수 없으며 `.env.example`에서도 키를 제거했다.
- 소스 변경은 ts-node 로컬 서버 재시작 또는 새 빌드·이미지 배포로 반영한다. DB migration은 없다. 현재 코드의 최소값 2는 앱 내부 번호 1을 차단하고 2 이상을 허용한다.
- **Behavior change**: 향후 이 코드를 배포하면 기존 배포값 0 대신 소스값 1과 Android Play URL이 제공된다. 이번 소스 전환은 실제 배포를 수행하지 않는다. Android 링크의 실제 스토어 제공 여부와 실기기 동작은 별도 확인 대상이다.

## 적용 순서·영향·롤백

1. 소스 정본의 최소값을 검토하고(최초 비활성 배포는 `0`), 새 이미지를 배포한 뒤 Stage/운영 공개 GET 200을 확인한다.
2. 게이트가 포함된 이번 앱(스토어 1.0.0, 빌드 2, 호환 번호 1)을 테스트하고 배포한다. 기존 빌드 1처럼 이 기능이 없는 앱에는 사후 차단을 소급 적용할 수 없다.
3. 추후 호환되지 않는 서버 변경이 필요하면 해당 규격을 지원하는 앱의 내부 번호를 예컨대 `2`로 올리고 새 스토어 버전을 먼저 출시한다.
4. 대한민국 스토어에서 사용자가 실제 새 앱을 받을 수 있음을 확인한 뒤 서버 최소값을 `2`로 올린다. `1` 차단·`2` 허용·업데이트 이동·스토어 복귀를 확인한다. 새 앱이 제공되기 전에 최소값을 올리지 않는다.
5. 긴급 완화는 소스 최소값을 이전 허용값 또는 `0`으로 낮추고 재빌드·배포한다. 앱의 ‘다시 확인’/복귀에서 200 정책을 받으면 차단이 풀린다.

**Behavior change**: 앱 최초 진입에 최대 5초 정책 확인이 추가되고 미지원 호환 번호는 현재 route 전체에서 이용이 차단된다. 로그아웃·DB 삭제는 하지 않는다. 서버 롤백 시에는 먼저 `0` 응답으로 차단을 해제하고 API를 유지한다. 차단 캐시가 있는 상태에서 endpoint부터 제거하면 404에도 차단이 유지된다. 앱 코드 롤백은 builder의 게이트 연결·신규 feature·public API 항목·상수·의존성을 되돌리고 기존 코드 변경은 보존한다.

## 신규 파일 역할·의존성·사용 예

| 파일 | 역할 / 의존성 / 사용 예 |
|---|---|
| `lib/features/app_update/domain/app_update_policy.dart` | Dart 순수 DTO/도메인·URL/스키마 검증·정수 비교. 예: `requiresUpdate(AppConstants.api_compatibility_version)`. |
| `lib/features/app_update/data/app_update_repository.dart` | Dio·SharedPreferences 의존 조회/환경별 캐시. 예: `fetchPolicy()`, `readCachedPolicy()`. |
| `lib/features/app_update/application/app_update_controller.dart` | Riverpod 상태·중복 합치기·캐시/실패 정책. 예: 시작/복귀 `check()`. |
| `lib/features/app_update/presentation/app_update_gate.dart` | Cupertino·AppTheme·url_launcher 의존 전체 화면 게이트. 예: `CupertinoApp.builder`에서 Navigator 감싸기. |
| `test/features/app_update/app_update_test.dart` | 가짜 HTTP/저장소/launcher로 정수 비교·계약·실패·회귀·중첩 화면 차단 검증. 예: `flutter test --dart-define=KAKAO_NATIVE_APP_KEY_STAGE=test-key test/features/app_update`. |
| `_docs/APP_VERSION_POLICY.md` | FE/BE 계약·설정·배포 및 롤백 기준. 예: 최소 호환 번호 인상 전 순서 점검. |

서버의 신규 service/controller/route/OpenAPI/test 파일 역할은 같은 서버 문서 정본에 기록한다. 실제 기기 Store 이동·정책 endpoint 배포와 최종 IPA 검증 결과는 WORKLOG와 출시 체크리스트에 기록한다.


## 서버 신규 파일 역할·의존성·사용 예

| 파일 | 역할 / 의존성 / 사용 예 |
|---|---|
| `src/config/appVersionPolicy.ts` | v1 플랫폼별 및 v2 APK/NONE 불변 타입·정본. 외부 의존성 없음. 실제 APK 출시 인수 후 `android_apk_version_policy` 전체를 변경한다. |
| `src/services/appVersionPolicyService.ts` | 소스 설정·플랫폼/URL 및 APK 필드 검증·DTO. DB 의존 없음. 예: `getAppVersionPolicy("IOS")`, `getAndroidApkVersionPolicy()`, API 시작 시 `validateAppVersionPolicyConfiguration()`. |
| `src/controllers/appVersionPolicyController.ts` | Express 채널 분기·응답·구조화 오류·request ID. 예: 공개 GET handler. |
| `src/routes/appVersionPolicyRoutes.ts` | no-store 설정, express-validator 및 원본 query 단일값 검증, Controller 연결. 예: 기존 v1 router에 mount. |
| `src/openapi/appVersionPolicyOpenApi.json` | 공개 요청·v1/v2 oneOf 및 APK/NONE 필수/nullable 스키마·200/400/503 예시와 헤더. 예: openapi.ts가 기존 Swagger에 합침. |
| `test/appVersionPolicy.test.cjs` | Node test와 실제 로컬 Express HTTP로 기존 v1 및 v2 NONE/APK 전환·query·설정/URL/해시/크기/버전 경계·오류 비노출·시작 실패·DB 미접근·Swagger 검사. 예: 빌드 후 `node --test test/appVersionPolicy.test.cjs`. |

서버 요청은 Router → query validateRequestMiddleware → Controller → 소스 설정 Service 순서다. query 오류는 400 VALIDATION_ERROR, 서비스 설정 오류는 503 APP_VERSION_POLICY_UNAVAILABLE이며 기존 logError가 configuration_field·코드·request ID만 기록한다. API 시작 시 설정을 검증한다. strict TypeScript build와 신규 5개+기존 선택 회귀를 합친 23개 테스트 통과. 전체 npm test 및 실제 운영 배포·스토어 E2E는 수행하지 않았다.

## env 방식의 초기 전달 검토 기록 (ADR-0041 이전, 역사 기록)

- 준비된 커밋 `90ece07`을 기준으로 검토한다. develop에 해당 커밋이 포함되는 fast-forward 방식으로 반영하여 패치를 중복 적용하지 않는다.
- Android의 중복 package `id`를 거절하고, OpenAPI에 400/503 JSON 오류 DTO와 `Cache-Control`/`X-Request-ID` 헤더를 명시했다. 유효한 기존 URL과 성공 DTO는 유지한다.
- 실제 `src/index.ts` 앱 HTTP 테스트는 인증 토큰 없이 양 플랫폼 기본값 0, JSON/no-store/request ID, 최소값 2→0 복원 및 배열·객체 query 거절을 확인한다. DB query 호출은 테스트에서 실패하도록 대체하여 DB 비의존을 확인한다.
- 별도 API 자식 프로세스 테스트는 잘못된 정책을 DB 연결·listen 전에 종료하고 오류 로그에 설정값을 노출하지 않는지 검증한다. 생성된 Swagger JSON의 공개 접근·오류 schema·헤더 계약도 확인한다.
- 검증 결과: strict TypeScript build 및 정책 9개+기존 선택 회귀 18개, 총 27개 통과. 전체 테스트와 배포 E2E는 별도다.
- 검증 명령: `npm run build` 후 `node --test test/appVersionPolicy.test.cjs test/environmentValidation.test.cjs test/googleAuth.test.cjs test/pushNotification.test.cjs`.
- 초기 env 기반 배포값은 iOS/Android 모두 0이었다. 현재 소스 정본은 1이며 다음 배포 때 적용된다. 실제 환경값과 공개 API 수용 결과는 비공개 배포 문서에서 별도 기록한다. 전체 `npm test`, 실기기 로그인·캘린더·친구·그룹 회귀 및 Store 이동/복귀 검증을 이 선택 테스트의 결과로 간주하지 않는다.
- 배포 수용 기준: 무인증 IOS/ANDROID 200 + schema_version=1 + 최소값 0, 잘못된 platform 400 VALIDATION_ERROR, JSON/no-store/request ID. Stage에서만 최소값 2로 앱 호환 번호 1의 차단·Store 이동·복귀·재확인을 확인하고 0 복원 뒤 해제한다. 운영에서 차단 테스트를 하지 않는다.
- 긴급 해제는 최소값 0을 적용한 새 API 프로세스/컨테이너의 200 응답을 확인한 뒤 앱 재확인/복귀로 해제한다. **endpoint 제거만으로 롤백하지 않는다.** 차단 캐시는 404/503에도 유지될 수 있다.
