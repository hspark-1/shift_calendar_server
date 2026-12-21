# 프로젝트 컨텍스트

## iOS App Store 1.5.0 최소 호환 4 (2026-12-21, ADR-0080)

- **Behavior change** 한국 App Store에 공개된 1.5.0(빌드 1)은 API 호환 4다. iOS 정책을 4로 올려 호환 3 이하에 필수 업데이트를 안내한다. Android 직접 배포 최소는 4, Android Play 최소는 2다. [채널 정책과 롤백](APP_VERSION_POLICY.md#ios-app-store-150-빌드-1-최소-호환-4-2026-12-21)

## Android 직접 배포 APK 1.5.0 (내부 빌드 13) (2026-12-20, ADR-0078)

- **Behavior change** 서버 배포 후 Android 직접 배포 채널의 최신 앱은 `1.5.0`(내부 빌드 13, 표시 빌드 1)이고 최소·최신 호환 번호는 4다. 호환 3 이하는 필수 업데이트 대상이다.
- 공식 APK 경로는 커밋 준비 시점에 404를 반환했다. APK 공개와 외부 전체 GET 검증을 먼저 하고 서버 정책을 배포한다. 스키마와 환경변수 변경은 없다. [APK 메타데이터·배포·롤백](APP_VERSION_POLICY.md#android-직접-배포-apk-150-내부-빌드-13-2026-12-20)

## 문의 답변 바로가기 (2026-12-20, ADR-0077)

- **Behavior change** 새 공식 답변 알림은 문의·답변 ID를 저장한다. `GET /api/v1/notifications?support_reply_action=1`은 유효한 대상이 있는 작성자 알림에 **답변 보기** 액션을 제공한다. 문의 상세의 선택 인자 `focus_reply_id`는 작성자에게 지정된 공식 답변을 반환한다. [응답 계약과 롤백](SUPPORT_BOARD_SERVER_GUIDE.md#알림에서-답변-바로가기)

## 문의 게시판 공식 답변 푸시 (2026-12-20, ADR-0076)

- **Behavior change** `POST /api/v1/support-board/admin/posts/:post_id/replies`에서 관리자가 다른 계정의 문의에 공식 답변을 새로 저장할 때마다 `SUPPORT_REPLY` 인앱 알림을 작성자에게 생성한다. 인앱 알림은 전체 푸시 설정과 독립적으로 저장되며 기존 목록과 미읽음 개수에 반영된다. 기기 푸시는 기존 전체 푸시 설정과 기기 권한에 따라 최신 활성 기기 한 대에 전달한다. [알림 목록 서버 작업 문서](SUPPORT_REPLY_NOTIFICATION_SERVER_PLAN.md) · [수신 조건과 운영](SUPPORT_BOARD_SERVER_GUIDE.md#공식-답변-알림)
- 작업 결과 보고서는 구현 커밋, 기존 알림·푸시 경로, PostgreSQL 통합과 알림 조회 검증을 바탕으로 반영 범위를 기록한다. Stage에서 푸시 ON·OFF와 실기기 수신을 인수할 때 사용한다. [작업 결과 보고서](SUPPORT_REPLY_NOTIFICATION_IMPLEMENTATION_REPORT.md)

## Android 직접 배포 APK 1.4.0 (내부 빌드11) (2026-12-14)

- Android APK 채널의 최신 대상은 1.4.0, 내부 번호 11, 표시 번호 1이다. 공개 APK를 출시 원본·manifest·단일 v2 서명과 대조했다.
- 공개 1.4.0의 실제 호환 번호가 3이므로 APK의 최소·최신은 3을 적용한다. iOS 최소 3, Play 최소 2다. Android 설정의 앱 업데이트는 더 높은 versionCode로 업데이트를 안내한다. 호환 4 강제 적용에는 호환 4 이상 출시본이 필요하다. [앱 업데이트 정책](APP_VERSION_POLICY.md#android-직접-배포-apk-140-내부-빌드11-2026-12-14).

## 카카오톡 친구·그룹 공유 초대

- 요청 흐름은 가입 완료 JWT → 초대 라우트와 입력 검증 → 초대 컨트롤러 → 초대 서비스와 PostgreSQL이다. 공유용 토큰은 발급 응답에서 제공하며 DB에는 SHA-256 해시만 저장한다. 발급·조회·웹 진입에는 친구 요청과 사용 이력이 생기지 않는다.
- **Behavior change** 유효한 공유 링크를 통한 그룹 가입은 비친구에게도 열린다. 지정 사용자 초대에는 기존 친구 조건을 적용한다. 그룹 행 잠금과 기존 정원을 공통 사용하고 친구 캘린더 ACL과 그룹 공개 룰은 기존 판정을 따른다. [상세 계약과 운영](INVITATION_LINKS_GUIDE.md).
- **Behavior change (ADR-0075)** 가입 완료 사용자가 유효한 친구 초대 링크를 열면 `POST /api/v1/invitations/resolve`가 등록된 초대자 전화번호의 끝 4자리를 선택 항목 `friend.phone_last4`로 반환한다. [상세 계약](INVITATION_LINKS_GUIDE.md#api-계약)
- [초대 설정](../src/config/invitations.ts)은 기존 환경 변수 유틸리티에 의존한다. `INVITATION_LINKS_ENABLED=true`인 API에 HTTPS origin·TTL·작업별 제한과 플랫폼 파일 값을 정의할 때 사용한다.
- [초대 라우트](../src/routes/invitationRoutes.ts)와 [컨트롤러](../src/controllers/invitationController.ts)는 Express와 `express-validator`를 사용한다. Flutter는 가입 완료 후 `POST /api/v1/invitations/resolve`에 본문으로 `invite_token`을 전달한다.
- [초대 서비스](../src/services/invitationService.ts)와 [공통 DB 접근](../src/services/invitationStore.ts)은 공유 링크 정책과 사용 이력·분당 한도를 담당한다. Sequelize와 기존 친구·그룹·사용자 모델을 사용한다. 친구 요청 또는 그룹 가입 시 결과와 차감을 같은 PostgreSQL transaction에 기록한다.
- [웹 라우트](../src/routes/invitationWebRoutes.ts)는 기존 앱 버전 정책과 관리자가 제공한 플랫폼 식별값에 의존한다. `GET /invite/{token}`과 `/.well-known` 연결 파일을 응답한다. [Nginx 예시](app_store_web/invitation-locations.conf.example)는 기존 HTTPS 가상 호스트에 경로를 연결하고 초대 URI 로그를 막는 데 사용한다.
- www 초대 웹은 같은 도메인의 `POST /invitation-status`를 통해 공개 `POST /api/v1/invitations/public-status`를 호출한다. 공개 응답은 초대 유형과 설정된 앱 스킴만 포함한다. 사용자 인증, 상세 조회, 친구 요청과 그룹 가입은 기존 앱 API의 책임이다. [공개 조회 계약](INVITATION_LINKS_GUIDE.md#공개-웹-조회)
- [증분 SQL](../migrations/add_invitation_links.sql)은 기존 `users`, `friend_requests`, `groups`, `group_members` 위에 링크·사용 이력·분당 한도와 그룹 폐기 트리거를 추가한다. DB 백업 후 수동으로 파일 전체를 실행한다. [OpenAPI](../src/openapi/invitationOpenApi.json)의 계약은 통합 Swagger에서 조회할 수 있다.
- [통합 테스트](../test/invitationIntegration.test.cjs)는 PostgreSQL 16 전용 임시 DB와 Express/JWT를 사용한다. 실행은 `npm run test:invitation-integration`이며 지정 포트 55439의 테스트 DB를 초기화한다.

## 휴대폰 인증·미완료 푸시 리뷰 후속 (2026-12-12, ADR-0069)

- 챌린지의 공통 인증 제한도 `phone_challenge_result`에 `source=auth_rate_limit`, `AUTH_RATE_LIMIT_EXCEEDED`, 응답 Retry-After, request_id를 남긴다. 인증 전이라 request_body는 null이며 번호/fingerprint를 만들지 않는다. 기존 서비스 결과는 `source=controller`; 제한량·응답은 변경하지 않는다.
- **Behavior change:** `PUT /devices/current`는 가입 완료 후 허용된다. 푸시 워커가 배치 수신자의 `profile_completed_at`을 조회하고 완료 이후 동기화(`last_seen_at`)한 기기만 사용한다. 미완료 계정·가입 전 등록 기기는 기존 저장 행이 있어도 미발송이며 사용자의 계정·프로필·구형 기기 행에 대한 삭제/재작성이나 신규 migration은 없다.

## 개인정보 보호형 휴대폰 챌린지 추적 (2026-12-12, ADR-0068)

- 기존 `API_PAYLOAD_LOG_ENABLED` 미들웨어는 Stage의 근무 타입 PUT JSON 5xx 전용이며 운영 휴대폰 POST 409/429에는 적용되지 않았다.
- 기존 challenge controller의 성공 및 실패(429 포함)는 Loki의 `event=phone_challenge_result`로 정제한 request_body/response_body를 기록한다. 동일 정규화 번호의 비밀키 기반 용도 분리 HMAC(`phone_fingerprint`) 및 key version, 목적/유효 여부, 성공 여부/앱 오류 코드/Retry-After만 포함한다. 원문 번호/E.164, 끝자리, UID, 사용자 ID, IP, key 원문, 인증번호·토큰·실제 응답 데이터는 포함하지 않는다. 기존 실패 context·level·error_code·http_status·request_id를 유지한다.
- 동일 키 버전 안에서 반복 요청을 상관관계 추적할 수 있으나 로그만으로 원문 번호는 복원되지 않는다. 권한 있는 확인 절차에서 알려진 번호와만 비교하며 전체 번호 사전이나 역조회 API를 도입하지 않는다.
- 신규 [phoneChallengeLogger.ts](../src/utils/phoneChallengeLogger.ts)는 기존 phone 정규화/키링, PhoneVerificationError에 의존하며 controller에서 호출한다. [phoneChallengeLogging.test.cjs](../test/phoneChallengeLogging.test.cjs)는 안전한 단위/컨트롤러 모의 검증. 로그 실패 또는 키 미사용 상태에서도 실제 응답을 바꾸지 않는다. 인증/DB/Rate Limiter/API 응답과 배포 환경설정은 유지한다. [조회 방법](FIREBASE_PHONE_AUTH_SERVER_GUIDE.md#2026-12-12-휴대폰-챌린지-개인정보-보호형-추적).

## Android 직접 배포 APK 1.3.1 (내부 빌드10) (2026-12-08)

- 공개 APK 전체 GET·로컬 원본과 바이트 단위 일치·manifest versionName1.3.1/versionCode10 및 기존 단일 서명을 검증했다. direct 최신 정책은 1.3.1/내부10/표시1/최신호환3으로 갱신한다. iOS/direct 최소3 및 Play 최소2를 유지하며 기존 호환3 앱은 선택 업데이트만 제공한다.
- 기존 schema 2, DB/env, API/스토어 정책 및 이전 APK 파일 변경 없음. [정책](APP_VERSION_POLICY.md#android-직접-배포-apk-131-내부-빌드10-2026-12-08) · [FE 출시 기록](../../shift_calendar/_docs/releases/1.3.1.md). 2026-12-08 02:44:50 KST Stage·운영 배포 완료, 두 환경의 세 채널 정책 및 health/readiness/cache ready 검증. [작업 기록](WORKLOG.md). ADR-0065/0067 유지.

## 1.3.0(1) 최소 API 호환 정책 (2026-12-07)

- **Behavior change**: iOS와 Android 직접 APK 최소3, Play Store(v1 ANDROID)는 최소2 유지. 한국 App Store 1.3.0 공개와 공식 APK 전체 GET/원본·서명 검증 후 사용자 요청으로 적용한다. 직접 APK 최신 1.3.0/내부9/표시1/최신호환3. 기존 DTO와 URL 규칙, DB/env 변경 없음. 2026-12-07 19:14 KST Stage·운영 배포 및 공개 정책/health/readiness 검증 완료. 당시 출시 기록이며 이후 APK 최신 메타데이터는 위 절을 우선한다.
- 호환2 이하의 iOS·direct 앱은 업데이트 대상이며 호환3 이상 허용. Play는 신규 앱 제공 후 별도 인상한다. [정책](APP_VERSION_POLICY.md#1301-최소-호환3-2026-12-07) · ADR-0067. 롤백은 endpoint를 유지하고 최소2 또는0 정상 응답으로 완화한다.

## Android 내부 versionCode와 표시용 빌드 번호 분리 (2026-12-06)

- Android direct schema 2 APK 정책의 선택 필드 `latest_release_build_number`는 화면 표시용이다. 양의 정수(1~2147483647), 생략/null이면 기존 versionCode로 표시; NONE은 생략/null만 허용한다. 기존 `latest_build_number`는 실제 versionCode로 계속 사용하며 URL/서명/설치 검증, 최소 API 호환 번호, iOS/Play v1은 유지한다.
- 예: 1.3.0(1)의 내부 번호가 9이면 `latest_version: "1.3.0"`, `latest_build_number: 9`, `latest_release_build_number: 1`, URL의 끝은 `ShiftMate-1.3.0-9-android.apk`다. 2026-12-06 20:26 KST Stage·운영에 선택 필드 계약을 배포했고 이후 사용자 요청으로 최신 공개8/표시8을 소스 정본에 등록하고 Stage/운영 배포를 완료했다(20:45 KST). 최소2 유지.
- [서버 버전 정책](APP_VERSION_POLICY.md#android-versioncode와-표시용-번호-분리) · [FE 출시 가이드](../../shift_calendar/_docs/APP_VERSION_POLICY.md#android-versioncode-관리) · ADR-0065.

## Android 직접 배포 APK 업데이트 계약 (2026-12-06)

- **Behavior change**: 로그인 없이 `GET /api/v1/app/version-policy?platform=ANDROID&update_channel=APK`를 요청할 때만 schema 2 APK/NONE 정책을 반환한다. `update_channel` 생략 시 기존 iOS/Android schema 1 DTO·Store URL·최소2를 유지한다. 잘못된 채널·플랫폼·조합·중복/배열/객체는 400이다.
- 정책 정본은 [appVersionPolicy.ts](../src/config/appVersionPolicy.ts)다. 기존 `app_version_policies`와 독립된 불변 `android_apk_version_policy`를 추가했다. 2026-12-06 Stage·운영에 v2 계약을 NONE/0으로 최초 배포했고, 사용자 요청으로 소스 정본을 **APK/최소2/최신호환2/실제 공개 빌드7**로 변경하고 Stage/운영 재배포를 완료했다(19:36 KST). 양 환경 실응답에서 세 채널 최소2를 확인했다. 최신 정책은 검증된 공개 빌드8/표시8/최소·최신호환2이며 Stage/운영 실제 응답을 확인했다. 기존 v1 최소2 유지. 호환0/1 앱은 차단, 2 이상 허용. 공개 파일 전체 GET·해시·크기·서명 확인 완료, 기존 QA 서명 유지. 환경변수 override와 DB/ORM/migration/seed 변경은 없다.
- Router(no-store 및 단일 query 검증) → validateRequestMiddleware → Controller(채널 분기) → Service(설정/DTO 검증) → 기존 success/error 응답. 시작 시 양 플랫폼 v1과 v2를 DB 연결 전에 검증하며 런타임 설정 오류는 503 `APP_VERSION_POLICY_UNAVAILABLE` 및 값 원문 없는 설정 필드명 로그로 처리한다. 200/400/503 모두 no-store와 request ID를 제공한다.
- APK 방식은 실제 versionName/versionCode/API 호환 번호/패키지/파일 바이트/전체 SHA-256/단일 signer 인증서 SHA-256을 필수 제공한다. URL은 정확한 `https://www.shiftmate.co.kr/download/ShiftMate-X.Y.Z-N-android.apk`만 허용하고 정책의 버전 및 빌드와 일치해야 한다. 동일 파일명 덮어쓰기와 redirect는 배포 절차에서 금지한다. 다운로드/서명 검증·사용자 승인 설치는 FE와 Android OS가 수행한다.
- 공식 APK를 먼저 공개하고 외부 **전체 GET**으로 확인한 뒤 정책 전체를 원자적으로 수정·배포한다. 서비스는 실제 파일/인증서를 조회하거나 디렉터리를 자동 스캔하지 않는다. 긴급 롤백은 v2 endpoint 유지 및 정상 NONE/0(또는 이전 허용 최소값)을 먼저 배포한다. 최소값 인상은 별도 호환 규격·출시 인수 후 승인한다. 정책은 서버 인증/인가를 대체하지 않는다.
- 별도 로컬 QA: Git 제외 `.vscode/app-version-policy-qa.cjs`와 VS Code `Debug local APK policy QA (no DB)` 구성으로 최소1/검증 빌드3에서 호환0·빌드6 실기기의 강제 화면을 확인한 뒤, 공개 빌드7 전체 GET·해시·서명 대조 후 현재 QA 정책을 빌드7/최소1로 갱신하여 실기기 업데이트 버튼 활성까지 확인했다. 이 서버는 제품 API/DB를 실행하지 않으며 운영 소스 정본을 바꾸지 않는다. [로컬 QA 실행/해제](APP_VERSION_POLICY.md#로컬-강제-업데이트-화면-qa-2026-12-06)
- [서버·FE 계약/메타데이터 검증/파일별 역할/릴리스 및 롤백](APP_VERSION_POLICY.md#android-직접-배포-채널-v2-2026-12-06) · [ADR-0063](DECISIONS.md#adr-0063-android-apk-직접-배포-채널의-버전-정책을-분리한다) · [WORKLOG](WORKLOG.md#2026-12-06)


## 익명 고객 지원 게시판 서버 (2026-11-30)

- `/api/v1/support-board`는 활성 로그인·가입 프로필 뒤에서 비공개 문의, 검토 후 공개, 공식 답변, 신고·차단을 제공한다. 기존 PostgreSQL의 계정·동작별 시간당 새 문의 10건, 추가 설명 100건을 별도로 적용한다.
- 계정 탈퇴 시 게시글의 작성자 FK를 `NULL`로 바꾸고 공개 글과 공개 답변은 익명으로 보존한다. 비공개 범위는 계속 적용한다. 기본 모드는 `OFF`다. [API·파일 역할·로컬 검증·운영 가이드](SUPPORT_BOARD_SERVER_GUIDE.md)
- `OPEN`에서 게시판 약관 버전과 URL 설정이 모두 비어 있으면 `builtin-v1`과 `https://www.shiftmate.co.kr/support-board-terms`를 제공한다(2026-12-07 공개 정적 페이지 검증 및 Stage·운영 배포 완료). 기존 `GET /api/v1/support-board/terms`는 호환·롤백용으로 유지하고 두 환경변수의 명시적 override를 보존한다. 앱은 기존 응답 구조로 첫 작성 전 동의를 받으며 주소만 변경하므로 기존 동의 기록은 유효하다. [정적 HTML·배포 순서](../../shift_calendar/_docs/app_store_web/DEPLOY_GUIDE.md#2026-12-06-문의-게시판-이용-규칙-신규-정적-페이지-배포-준비). [게시판 설정](SUPPORT_BOARD_SERVER_GUIDE.md#설정과-환경)
- **Behavior change** 게시글 작성·조회·응답에 `OTHER`가 추가된다. 게시판이 기존에 설치된 DB에는 카테고리 CHECK 확장 SQL을 먼저 적용한다. [배포 순서와 롤백](SUPPORT_BOARD_SERVER_GUIDE.md#배포와-롤백)
- 운영 CLI는 등록된 OS 사용자명과 DB 로그인 역할을 확인한다. UUID로 등록한 운영자는 활성 앱 계정이어야 하며 계정 삭제 시 등록이 정리된다. 등록 SQL은 전용 역할에 게시판 검토·답변 권한을 부여한다. [운영자 등록](SUPPORT_BOARD_SERVER_GUIDE.md#운영-cli)
- 앱은 `/api/v1/support-board/admin/access`에서 활성 운영자 등록을 확인한다. 관리 API마다 JWT의 UUID를 다시 확인하고, 목록·상세와 OPEN 모드의 공개 승인·공식 답변을 제공한다. 다른 기능의 인증과 권한은 기존 흐름을 따른다. [앱에서 게시판 운영](SUPPORT_BOARD_SERVER_GUIDE.md#앱에서-게시판-운영)

## 자동 출근 알람 서버 계약 (2026-11-24)

- `GET /api/v1/shift-types`, `POST /api/v1/shift-types`, `PUT /api/v1/shift-types/{shift_type_id}`는 알람 필드 4개를 평면으로 반환한다. 생성 시 누락 기본값은 OFF, 30분 전, 5분 간격, 최초 포함 1회다. 수정은 소유권을 확인한 `shift_types` 행의 잠금 아래 요청 값만 병합한다. 구버전 요청의 필드 생략과 OFF 전환은 기존 상세값을 보존한다. 시간 두 개를 `null`로 해제할 때도 알람 설정을 보존한다.
- `alarm_enabled`는 JSON boolean이다. `alarm_minutes_before`·`alarm_repeat_interval_minutes`는 각각 JSON 정수 1~1,440, `alarm_repeat_count`는 1~5다. OFF에서도 `(횟수 - 1) × 간격 < 선행 시간`을 적용한다. 문자열·소수·`null`·잘못된 조합은 400 `INVALID_SHIFT_ALARM_SETTINGS`다. [OpenAPI 알람 계약](../src/openapi/calendarOpenApi.json)
- `GET /api/v1/work-shifts?start_date=2026-12-01&end_date=2027-01-02&include_alarm_settings=true`는 인증·가입을 완료한 사용자의 실제 달력 날짜를 양끝 포함 33일까지 받는다. `work_shifts.schedule_id` → `shift_type_schedules` → `shift_types`를 PostgreSQL 한 쿼리로 읽어 해당 근무의 시작 시각, `shift_type_id`, `alarm_settings`를 반환한다. 빈 목록에도 `data.alarm_settings_version: 1`을 포함한다. 시작 시간이 `null`인 근무는 기기 예약에서 제외한다. 잘못된 옵션은 400 `VALIDATION_ERROR`, 날짜 오류·역전·범위 초과는 400 `INVALID_DATE_RANGE`다.
- 알람 포함 조회는 `Cache-Control: private, no-store`와 함께 조건부 요청에도 200 JSON을 반환한다. 일반 조회(옵션 생략 또는 `false`)는 월별 캐시·ETag/304를 사용한다. 친구·그룹·캘린더 조회는 기존 공개 근무표 DTO를 사용한다. 알람만 수정한 요청은 월별 캐시 무효화가 필요 없으며 시간까지 변경하면 기존 Outbox 경로를 따른다. 현재 앱 API 호환 번호와 환경 설정에서 동작한다.

### 파일과 실행 방법

| 파일 | 역할과 의존성 | 사용 예 |
| --- | --- | --- |
| [src/types/shiftAlarmSettings.ts](../src/types/shiftAlarmSettings.ts) | 모델·라우트·서비스가 쓰는 기본값과 입력 검증, 병합, 필드 추출을 정의한다. Sequelize `DatabaseError`로 해당 PostgreSQL CHECK 오류를 식별한다. | `resolveShiftAlarmSettings(input, locked_shift_type)` |
| [migrations/add_shift_type_alarm_settings.sql](../migrations/add_shift_type_alarm_settings.sql) | 기존 `public.shift_types`의 변경 권한과 DB의 `TEMP` 권한으로 컬럼과 CHECK를 추가한다. 두 트랜잭션에서 확장과 기존 행 검증을 수행하며 컬럼 타입·기본값·NOT NULL·CHECK 정의 불일치를 거절한다. | `psql -v ON_ERROR_STOP=1 -f migrations/add_shift_type_alarm_settings.sql` |
| [test/shiftAlarmIntegration.test.cjs](../test/shiftAlarmIntegration.test.cjs) | PostgreSQL 16 전용 DB, 기존 캐시 기반 fixture와 최종 DDL, 실제 Express·Swagger를 사용한다. | `npm run debug:group-db:up` 후 `npm run test:shift-alarm-integration` |

### Stage 인수와 복구

1. 대상 DB와 PostgreSQL 버전, `public.shift_types` 정의·행 수·잠금 상황을 확인하고 백업한다. 기존 타입·근무표 개수와 `work_shift_id → schedule_id → shift_type_id` 연결을 마이그레이션 전후로 비교한다. 서버 배포 전에 DB 소유 권한으로 위 증분 SQL을 수동 적용한다. 두 트랜잭션의 잠금 대기 한도는 각각 5초다. 첫 적용 직후 모든 행의 OFF 및 기본값과 `ck_shift_types_alarm_settings`의 `convalidated=true`를 확인한다. [PostgreSQL 16 ALTER TABLE](https://www.postgresql.org/docs/16/sql-altertable.html)
2. Stage API 이미지를 올린 뒤 구버전 앱의 알람 없는 PUT과 기본 ETag/304, 신규 앱의 타입 저장과 예약 조회를 인수한다. 대표 기간(하루·33일)의 PostgreSQL 쿼리 수와 응답 지연을 기본 조회와 비교하고 실제 기기 예약·취소를 확인한다. Stage 인수 후 운영 DB와 API에 같은 순서를 적용하고 앱 기능을 활성화한다.
3. 서버 복구는 추가 컬럼을 유지한 채 이전 이미지로 전환한다. 기기에 이미 예약된 알람은 앱에서 정리한다. 컬럼을 제거해야 하면 앱의 설정 쓰기를 중단하고 설정 백업과 삭제 승인을 받은 뒤 아래 SQL을 적용한다.

   ```sql
   BEGIN;
   SET LOCAL lock_timeout = '5s';
   ALTER TABLE public.shift_types
     DROP CONSTRAINT ck_shift_types_alarm_settings,
     DROP COLUMN alarm_enabled,
     DROP COLUMN alarm_minutes_before,
     DROP COLUMN alarm_repeat_interval_minutes,
     DROP COLUMN alarm_repeat_count;
   COMMIT;
   ```

## Firebase Phone Auth 서버 계약 (2026-11-21)

- **Behavior change / ADR-0052**: 앱 JWT는 유지하며 가입 완료는 SIGNUP 증명, 완료 회원의 변경 번호 저장은 PHONE_CHANGE 증명과 UUID Idempotency-Key가 필요하다. 완료 계정의 새 complete는409, 성공 영수증만 복구한다. 기존 완료 회원은 인증 시각 null이어도 업무/미변경 편집을 허용하며 OAuth 번호를 인증으로 backfill하지 않는다.
- **2026-11-21 재시도 보완**: challenge의 동일 key 복구도 취소/만료/소비·증명 기한·현재 목적/번호 점유를 User→challenge 잠금 안에서 재검사한다. 유효한 세션만200이며 취소400/만료410 등 확정 실패에서는 앱이 key를 폐기해 다음 시도를 새 세션으로 시작해야 한다. 일시적 응답 유실·503/429는 같은 key로 복구한다. 상세 오류는 서버 계약 가이드를 따른다.
- 개인정보 회귀의 컨트롤러 직접 호출도 Express headers를 제공하며, 탈퇴 진행 계정의 가입 사진 저장은409 ACCOUNT_DELETION_IN_PROGRESS·업로드0건·가입 미완료를 확인한다. 제품 인증 우회 없이 테스트 요청을 현행 계약에 맞춘다.
- 흐름: auth/validation → phone controller → PhoneVerificationService → Firebase Admin verifyIdToken(token,true) → User/challenge 잠금·전역 이벤트 claim → HMAC 저장 증명 → 기존 profile transaction의 User/소비/영수증 원자적 commit. 외부 Firebase/이미지 I/O 중 DB transaction을 열지 않는다. Redis 근무 캐시와 독립적인 PostgreSQL 공통 제한을 사용한다.
- `phone_verified_at`은 nullable 본인 응답 전용, 내부 단조 증가 generation은 raw DB 컬럼으로 관리하고 노출하지 않는다. 신규4테이블(세션·영수증·이벤트 hash·제한)을 additive migration으로 추가한다. 기본 challenge600초/auth freshness300초/skew5초/proof300초, 사용자/IP challenge10/30회·시간·exchange30/100회·10분, 최소24시간 보관이다.
- API는 전용 `PHONE_AUTH_FIREBASE_PROJECT_ID`/HMAC 키 파일/ADC를 push flag와 독립 검증한다. 모든 실제 API에서 Auth Emulator 설정을 거부한다. SDK13.10.0의 cert fetch argument-error도503으로 구분한다. 기존 auth DB 조회 장애를 JWT401로 오분류하지 않는다.
- 미완료 계정은 auth·health·앱 정책·아바타 조회를 이용할 수 있다. 기기 등록과 calendar/schedule/friend/group 업무 API, 일반 프로필 편집을 통한 미완료 계정의 전화번호 저장은 `PROFILE_SETUP_REQUIRED`로 차단한다. 친구 검색과 그룹 응답의 전화번호·인증 시각은 공개하지 않는다.
- 신규 파일별 **역할·의존성·사용 예**, API·오류·환경변수·키 회전·보관/탈퇴·정방향 migration·보호형 rollback·검증 재현과 Stage/개인정보/phone-only 계정 정리 인수는 [FIREBASE_PHONE_AUTH_SERVER_GUIDE.md](FIREBASE_PHONE_AUTH_SERVER_GUIDE.md)를 따른다. 아래 과거 프로필 완료 멱등/무증명 편집 설명보다 이 절이 우선한다.
- **문자 미수신 진단(2026-12-10)**: 서버 challenge 409 PHONE_ALREADY_EXISTS는 정규화 번호의 타인 `users.phone` 점유이며 현재 본인/미등록 번호는 허용한다. Flutter의 번호 확인 중→challenge 200 유효 DTO→인증번호 전송 중→Firebase SDK 준비/발송을 구분한다. 전송 중 발생하는 일반 안내를 409 로그만으로 동일 요청이나 중복 원인으로 확정하지 않는다. [진단 절차](FIREBASE_PHONE_AUTH_SERVER_GUIDE.md#문자-미수신-시-서버-중복과-sdk-오류-구분-2026-12-10).
- **서버 배포 완료(2026-11-21)**: develop→비공개 main 실제 병합 후 전체 CI·이미지 빌드·Stage/운영 배포를 완료했다. 환경별 project/ADC/Auth 조회·Phone provider/KR 제한/테스트 번호0개·HMAC 준비, 백업 후 additive migration을 확인했다. 양 환경 API/worker10개 healthy·readiness200·무인증 phone/가입401/no-store·실행 코드 해시 일치를 검증했다. 실제 SMS·실기기/개인정보·외부 phone-only 보관 인수는 후속이며 Flutter는 사용자 요청대로 수정하지 않았다. 앱 요청 key 처리 계약은 가이드의 앱 전달 절을 따른다. 인증 가능한 수정판으로 복구하며 인증 검사 해제로 rollback하지 않는다.

## 소셜 로그인 서버 변경·보존 문서 main 통합 완료 (2026-11-16)

인증 수정 d834bb8과 조사 문서3개 정리3d4dcfa, Apple 테스트 초기화 호환 보완e45292f를 origin/develop에 기록하고 deploy/main에 실제 merge/push했다. main 전체187 pass/0 fail/15 opt-in skip, 공개/main fixture의 Apple PostgreSQL 각9개, 자동 CI의 전체 통합 검증·이미지 빌드·Stage/운영 배포가 성공했다. 배포 후 두 환경 readiness HTTP200/success=true를 확인했다. SQL/env/수동 데이터 변경은 없으며 아래 과거 미배포·조사 상태보다 이 완료 결과를 우선한다. 세부 실행 정보는 비공개 WORKLOG에서 관리한다. Flutter 변경은 이번 서버 커밋/배포 범위에 포함하지 않았다.


## 소셜 로그인 탈퇴 직후 재가입·충돌 오류 (2026-11-16)

- **Behavior change / ADR-0051**: Google/Apple/Kakao/Naver의 기존 subject·이메일 또는 수집 번호에 연결된 계정이 탈퇴 진행 중이면 `409 ACCOUNT_DELETION_IN_PROGRESS`와 “회원 탈퇴가 진행 중입니다. 탈퇴 처리가 완료된 후 다시 가입해주세요.”를 반환한다. 네이버·카카오 code/token 경로 모두 적용하며 탈퇴 진행 안내 두 문장 사이에 줄바꿈을 포함한다. 기존 활성 계정의 공급자별 충돌 코드와 정상 재로그인·신규 가입 응답은 유지한다.
- Apple/Kakao는 최종 JWT 경계의 일반 Error 때문에 500이 되었으며 Apple은 authorization 저장까지 진행한 뒤 rollback했다. 공통 활성 상태 검사를 사용자 변경 전에 적용하고 Apple도 사용자 행 UPDATE lock으로 탈퇴 접수와 직렬화한다. 이메일/번호 중복보다 탈퇴 상태를 우선하며 네이버 사용자 unique 경합도 안전한409로 매핑한다. 사용자 외 unique 오류는 계정 충돌로 오분류하지 않는다.
- 새 `src/services/socialLoginError.ts`: 외부 API/DB I/O 없는 탈퇴 오류·활성 검사·Sequelize 사용자 unique 식별. User 타입/Sequelize에 의존하며 네 인증 서비스와 최종 `generateTokens()`가 사용하고 controller는 공급자 오류와 함께 처리한다. 사용 예: 사용자 조회 후 `assertLoginAllowed(user)`.
- 새 `test/socialLoginConflict.test.cjs`: 실제 service/controller/JWT 코드에 외부 인증·DB 경계만 대체하여 네 공급자·두 code 경로·중복 경쟁·저장 방지·안전한 응답/로그를 검증한다. 사용 예: `npm run build && node --test test/socialLoginConflict.test.cjs`. 실제 DB rollback은 기존 공급자별 integration 테스트가 담당한다. Apple integration은 현재 User 모델에 필요한 google_id를 자기 격리 fixture에 `IF NOT EXISTS`로 보완해 컬럼이 있는 기반 schema도 지원한다.
- 로그인 오류의 `error.code/message/request_id`는 유지하며 네이버는 기존 최상위 message도 제공한다. Google/Apple/Kakao의 구조화 인증 이벤트와 네이버 기존 오류 로그에 탈퇴 코드를 남긴다. Flutter를 읽기 전용 확인했으며 ApiException/기존 네이버 message 경로로 안내 가능하다. 앱 소스는 변경하지 않았다.
- 로컬 Stage 연결 실행은 API만 시작한다. 로컬 탈퇴 API 플래그를 켜면 같은 DB의 활성 Stage 탈퇴 worker가 처리한다. 이번에 Git 제외 `.env.stage.local`/`.env`의 `ACCOUNT_DELETION_ENABLED=true`, `ACCOUNT_DELETION_WORKER_ENABLED=false`를 반영하고 실행 중 API에서도 확인했다. Stage worker 활성·정상, DB 일치·실행 기본 폴링600000ms를 읽기 전용 확인했다. 외부 공급자·이미지 단계와 재시도로 완료 시간은 길어질 수 있다.
- DB schema/migration/env 키/worker 정책/도면·운영 배포는 변경하지 않는다. 코드·로컬 설정의 이전값으로 롤백하며 탈퇴로 물리 삭제된 데이터는 복원하지 않는다. 실제 소셜 계정의 탈퇴·재가입 인수는 자동 테스트와 별도다. 상세 검증 결과는 WORKLOG를 따른다.

## Google 전화번호 미수신 실계정 조사 (2026-11-14)

- 로컬 재현에서 access token 전달·OIDC 계정 일치·전화번호 scope 실제 grant를 확인했지만 People API는 HTTP200에 `phoneNumbers` 필드를 제공하지 않았다. 동일 token으로 PROFILE 지정/생략을 비교해도 번호0개였으므로 필터 제거·정규화 변경으로 해결되는 사례가 아니었다.
- 기존 저장 번호가 있던 재현은 그대로 보존·직렬화했고, 기존 번호도 없던 재현은 응답 phone=null이었다. 동의만으로 번호 반환을 보장할 수 없어 직접 입력 경로를 유지한다. 계정에 등록된 번호가 API에 제공되지 않은 구체적인 이유와 이전 TestFlight/가입 화면 실행값은 미확정이다.
- 제품 코드·수동 DB·콘솔 설정 변경 없는 조사다. 당시 관측·진단 BP 설정/정리 이력은 WORKLOG에 보존하며 현재 디버거 상태를 의미하지 않는다.

## 네이버·구글 함께 배포 완료 (2026-11-13)

두 공급자의 전화번호 처리·사진 신규 수집 중단을 같은 서버 이미지로 Stage/운영에 배포했다. develop→main 실제 병합·전체 테스트156개와 실제 DB29개·CI/실행 코드/계약/health를 확인했으며 신규 SQL/env는 없다. 당시 원본 checkout을 최신 develop 기준으로 정렬하고 별도 조사 문서3개를 보존했으며, 보존 문서는 2026-11-16 후속 정리 대상에 포함했다. 아래 과거 미배포 기록보다 이 결과가 우선하며 상세는 WORKLOG를 따른다.

## 네이버 전화번호 수집 구현 (2026-11-13)

- 아래 분석·계획의 후속 구현이다. `naverService.getNaverUserInfo()`는 사진을 추출하지 않고 네이버 API mobile을 기존 유틸로 하이픈 정규화한다. 미제공/공백/비문자열/지원하지 않는 형식은 null이다. 앱 body phone은 사용하지 않는다.
- 두 controller는 `completeNaverLogin()` 공통 transaction으로 연결한다. 신규/빈 번호만 저장하고 기존 번호·이름·사진/key·profile_completed_at을 보존한다. 기존 이메일 연결은 유지하되 이미 다른 naver_id가 있으면409다. subject/email advisory lock·기존 사용자 UPDATE lock·unique 충돌409로 동시 로그인/프로필 편집을 처리하며 템플릿/JWT refresh 저장 실패도 함께 rollback한다. 탈퇴 진행 계정은 변경/발급 전에409로 거절한다.
- **Behavior change**: 신규 네이버 사진 수집 중단·전화번호 저장, 안전한 중복409/인증401/장애503/내부500 응답. 기존 최상위 message와 성공 wrapper/JWT는 유지하며 request_id/중첩 error를 추가한다. 가입 성공 문구는 실제 신규 생성 여부로 결정한다. 번호가 있어도 가입 완료는 기존 `/auth/profile/complete`만 담당한다.
- Flutter 소스 확인: `User.fromJson`/생성 파서는 nullable phone·사진을 지원한다. `ProfileSetupPage.initState()`가 서버 번호를 미리 채우며 사진 null은 기본 아바타로 표시한다. SDK는 access_token만 전달하고 네이버 DataSource의 최상위 message → Exception → AuthNotifier → 로그인 dialog 경로도 호환된다. 따라서 필수 앱 소스/SDK 설정 변경은 없다. 오류 코드와 request_id를 보존하는 공통 ApiException 사용은 추후 개선이다. 이번에는 Flutter 소스를 변경하지 않았다.
- 파일 역할/의존성·사용 예·Stage 인수·롤백은 `_docs/OAUTH_API_GUIDE.md`의 '사진 동의 제거·휴대전화번호 추가'와 ADR-0048을 따른다. 새 파일은 네이버 OpenAPI·단위/격리 DB 테스트3개이며 새 패키지/DB migration/env/seed는 없다. `npm run test:naver-integration`은 전용127.0.0.1:55433 DB에서만 초기화를 허용한다. 도면의 DB/공개 관계는 변경하지 않는다.
- 배포 결과: 네이버 변경a680af5를 구글 포함 develop 전체와 함께 main에 실제 merge해 Stage/운영 배포를 완료했다. 양 환경 실행 코드/두 공급자 계약과 API·worker10개 health를 확인했다. SQL/env/사용자 데이터는 변경하지 않았다. 실제 소셜 계정·기존 동의/번호 수신·실기기 인수는 후속이며 검증/배포 기록은 WORKLOG를 따른다.

## Google·개인 일정1~5 develop 병합 배포 완료 (2026-11-13)

Google 소스3d61f36과 기존 개인 일정1~5 변경을 포함한 origin/develop 전체를 비공개 main에 실제 merge하고 Stage/운영 배포를 완료했다. 양 환경 DB는 기존 phone/unique와 events1~5/default1이 준비되어 이번 배포에서 SQL/env/사용자 데이터를 변경하지 않았다. 전체 테스트·자동 CI·readiness/Google 계약·API/worker10개 health를 확인했다. Flutter도 독립 검증한 전화번호 소스를 develop→main 실제 merge·push했으며 앱 재빌드/실기기 인수가 필요하다. 아래 이전 작업 당시 미배포 설명보다 이 결과가 우선한다. 상세는 WORKLOG를 따른다.

## 개발/배포 통합 정책 (2026-11-13)

제품 소스는 origin/develop을 정본으로 하고 deploy/main은 develop을 실제 merge로 통합한다. 선별 cherry-pick 배포를 기본으로 사용하지 않으며 비공개 배포 파일/secret은 main에만 보존한다. 병합 전체의 DB/env/호환성·충돌 해결·CI/health를 확인하고 이력은 force push로 변경하지 않는다. 상세는 DEPLOYMENT_GUIDE의 개발/배포 브랜치 병합 원칙을 따른다.

2026-12-06 사용자 재확인: 공개 develop→비공개 main 단방향 실제 merge를 필수로 하고 배포 전 최신 origin/develop의 ancestor 포함 및 merge 양쪽 parent를 확인한다. 명시적 부분 배포 요청 없이는 cherry-pick/패치 복사로 대체하지 않는다. 로컬 main은 최신 deploy/main으로 fast-forward한 뒤 병합하고, private 설정을 역병합/공개 푸시하지 않는다. [필수 병합 절차](DEPLOYMENT_GUIDE.md#개발배포-브랜치-병합-원칙-2026-11-13).

## Google 사진 수집 중단·선택 전화번호 (2026-11-13)

- **Behavior change / ADR-0049**: Google picture를 추출·신규 저장하지 않고 기존 사진/key·이메일·이름·번호·프로필 완료 상태는 보존한다. 아래 과거 Google 기본 프로필 전용 설명보다 이 절이 우선한다.
- Flutter 로그인 → 계정별 전화번호 선택 동의 → 기존 POST /auth/google/token의 id_token과 access_token? → ID Token 검증 → OIDC userinfo.sub 대조 → People API PROFILE phoneNumbers → 신규/빈 번호만 row lock/transaction 저장 → 기존 User.phone/가입 화면 미리 채움이다. 미제공·선택 권한 거부/취소·외부 조회 장애는 직접 입력, 다른 계정 token401·번호 충돌/탈퇴 진행409다.
- 전역 phone/DB/공개 규칙·가입 완료 정본은 유지하며 Google 제공 번호에만 국내01x/+82 변환을 적용한다. body phone을 신뢰하지 않고 OAuth token/원문 응답은 저장/로그에 남기지 않는다. 새 migration/env/패키지/파일은 없다.
- 파일 역할·의존성·사용 예·계약·서버 선배포/앱 재빌드·Stage 인수·롤백은 [GOOGLE_SIGN_IN_SERVER_GUIDE.md](GOOGLE_SIGN_IN_SERVER_GUIDE.md) 상단이다. 로컬 검증 결과와 실계정 미검증 한계는 WORKLOG를 따른다. 사용자 콘솔 캡처의 전화번호 범위는 비민감으로 표시되어 있다.


## 네이버 로그인 동의 항목 변경 계획 이력 (2026-11-13)

- 구현 전에는 네이버 `response.mobile`을 저장하지 않고 신규 프로필 사진을 수집했다. 사진 수집 중단, 신규/빈 전화번호만 보완, 두 로그인 경로의 공통 transaction과 중복409 처리를 계획했다.
- 후속 구현·검증·배포는 완료되었다. 현재 계약은 위 '네이버 전화번호 수집 구현', [OAUTH_API_GUIDE.md](OAUTH_API_GUIDE.md), ADR-0048을 따르고 계획 당시 조사/미검증 범위는 WORKLOG의 같은 날짜에 보존한다.
- 소셜 로그인 탈퇴 진행 오류의 현재 공통 정책은 ADR-0051을 우선한다. 이 기록은 별도 미구현 작업 목록이 아니다.

## Google 회원 탈퇴 iOS HTTP 400 보완 (2026-11-13)

- 제보된 `com.google.HTTPStatus: 400`은 Flutter의 서버 DELETE 이전 Google SDK disconnect 경로에서 그대로 전파될 수 있다. 서버 route/auth/controller/service와 인접 Flutter 코드를 직접 확인했고, 보관한 수정 전 실제 서비스에 동일 PlatformException을 주입해 원문 전파를 재현했다. 캡처만으로 Google 응답 body·실제 token 만료/폐기 여부는 확정하지 않는다.
- Flutter `google_login_service.dart`는 iOS disconnect 전 SDK lightweight authentication으로 세션 복원·필요 시 token 갱신 후 `User.google_id`와 account.id를 대조한다. 세션 부재/불일치 또는 원시 iOS400은 기존 다시 로그인 안내로 보내고 기타 SDK/예상 밖 탈퇴 오류의 원문 표시를 제거한다. 근거는 고정 google_sign_in7.2.0/google_sign_in_ios6.3.0과 설치된 GIDSignIn.m의 revoke/restore 코드다. 정책과 역할/사용 예·영향/롤백은 인접 Flutter PROJECT_CONTEXT·ADR-0080·WORKLOG에 기록했다.
- 서버의 JWT 최근 전체 로그인·confirmation 검증,202 비동기 접수·Apple/Kakao worker·DB/Redis 삭제는 변경하지 않는다. SDK 복원은 ShiftMate auth_time을 갱신하지 않는다. Google/Naver 사전 해제 실패 시 내부 삭제 정책 차이는 기존 PRIVACY_FE_CONTRACT_PROPOSAL의 미합의 영역이며 이번에 우회 정책을 추가하지 않았다.
- 검증: 수정 전 오류 주입 probe1개, 수정 범위4파일44개 및 인증 기능 전체111개 통과. 변경 Dart7개 분석 진단0건·format 변경0·범위 diff 검사 통과. 실계정 Google revoke·실기기/서버 탈퇴·운영 배포는 미검증이다. 서버 실행 코드 변경이 없어 서버 build/DB suite는 재실행하지 않았다.
- 운영 로그 후속(2026-11-13, 한국 시각): 사용자가 운영 앱이며 현재 미재현이라고 확인했다.00:54 전후에는 운영 API 전체에서 탈퇴 요청이 없고01:01~01:03의4건은 모두202였다. 읽기 전용 DB 조회 시 첫1건은 접수 약2.5초 뒤COMPLETED, 나머지3건은PENDING이었다. 별도01:02 Google 로그인500 두건과01:03 신규 로그인201도 관측했다. 당시 운영 generateTokens의 비ACTIVE 일반Error→Google 컨트롤러500 경로는 확인했으나, 당시 오류 로그가Error/code=null만 남겨 두건의 실제 원인/동일 계정 여부는 미확정이다. Google SDK400은 서버로 수집하지 않으며 기기 과거 로그는root 권한 부재로 수집하지 못했다. SDK400의 token 상태/응답 body와 실제 해결 여부는 여전히 미확정이며 이번 로그 조사에서는 실행 코드/운영 설정/사용자 데이터를 변경하지 않았다. 상세 검증/롤백은WORKLOG의 Google 탈퇴 간헐 오류 로그 확인을 따른다. 원시 로그/요청ID/접속 정보는 공개 문서에 기록하지 않는다. 이후 서버의 탈퇴 진행 오류 매핑은 ADR-0051로 보완했으며, 당시 두500의 원인을 소급 확정하지 않는다.

## 그룹 생성자 탈퇴 후 상세 파싱 오류 분석 (2026-11-12)

이 절의 Flutter 파싱·재현 결과는 2026-11-12 조사 당시 상태이며 현재 앱 배포 상태를 뜻하지 않는다.

- 최초 생성자 `groups.created_by_user_id`는 nullable 감사 값이다. 탈퇴 worker는 활성 OWNER를 다른 멤버에게 승계한 뒤 users를 삭제하며, FK `ON DELETE SET NULL`이 생성자 ID를 익명화한다(ADR-0025). 현재 OWNER는 활성 group_members.role로 판단한다.
- 서버 상세 DTO/서비스는 null을 반환하지만 Flutter `GroupDetail.fromJson`은 `as String`을 사용한다. 실제 Flutter 모델에 생성자 ID만 null인 응답을 넣어 타입 오류(209행)를 재현했다. Notifier가 오류를 보관하고 그룹 정보 화면이 비 ApiException 기본 문구를 표시한다. 목록·캘린더 모델은 생성자 ID를 파싱하지 않는다.
- 기존 그룹 프론트 가이드의 null 불허 표를 정정했다. 2026-11-16 인접 Flutter 소스에는 `String?`/`as String?`가 반영된 것을 읽기 전용 확인했다. 서버 OpenAPI nullable 누락은 남아 있으며 이번 문서 정리에서는 제품 코드·DB를 변경하지 않았다. 운영 응답/실기기 인수는 미수행이다. 상세 근거와 수정 계약은 [GROUP_FRONTEND_API_GUIDE.md](GROUP_FRONTEND_API_GUIDE.md) 5.4를 따른다.

## 그룹 비친구 멤버의 근무표 공개 (2026-11-12)

- **Behavior change**: `GET /api/v1/groups/{group_id}/calendar/range`는 같은 활성 그룹의 비친구·공개 설정 없는 멤버도 레벨0처럼 근무표를 제공한다. 본인은 `SELF`, 소유자→조회자 `can_view=false`는 `DENIED`, 나머지는 `VISIBLE`이다. 사용자 확인에 따라 명시적 차단은 친구 여부와 관계없이 유지한다.
- 개인 일정은 기존 `is_private=false AND 친구 관계 AND can_view=true AND friend_level>=visibility_level`을 유지한다. 그룹 가입으로 친구 관계/공개 설정을 생성하거나 레벨을 저장하지 않는다. 친구 전용 캘린더 API와 DB 공개 view는 변경하지 않는다.
- 흐름: groupRoutes 인증/기간 검증 → groupController → groupService 멤버 상태 → 활성 그룹·조회자/소유자 멤버십·차단 확인 후 work_shifts → 기존 개인 일정 view. 그룹 집계는 기존 3개 set-based query, Redis 미사용이다. 근무 쿼리도 활성 멤버십·그룹 삭제 여부를 직접 재확인한다.
- 계약·검증/배포·롤백은 [GROUP_API_GUIDE.md](GROUP_API_GUIDE.md), 프론트 상태 해석은 [GROUP_FRONTEND_API_GUIDE.md](GROUP_FRONTEND_API_GUIDE.md), 결정은 ADR-0047을 따른다. 신규 DB migration/env/seed와 응답 enum 추가는 없다. 아래 과거 그룹 근무표 친구 필수 설명보다 이 정책이 우선한다.
- 로컬 검증: strict build·관련 서비스/HTTP18개·실제 격리 PostgreSQL/HTTP11개·그룹20명/100일 통합8개 통과. 전체123개는93 pass/기존17 fail/13 skip이며 별도 변경 전 HEAD 사본과 실패 목록이 같아 신규 실패0개다. JSON/XML·diff 검사도 통과했다. 기능 커밋 [30add46](https://github.com/hspark-1/shift_calendar_server/commit/30add46)을 origin/develop에 push 완료했다.
- 배포: 이번 그룹 기능만 비공개 main에 선별 반영해 Stage/운영 배포를 완료했다. 배포용 전체131 pass/0 fail/14 skip·개인 일정/그룹 PostgreSQL10 pass·그룹20명/100일8 pass 및 기존 자동 CI·이미지 빌드·배포가 성공했다. 양 환경 readiness HTTP200/cache=ready·새 OpenAPI 정책·무인증 그룹 조회401을 확인했다. DB/env/사용자 데이터 변경은 없으며 실제 인증 사용자·Flutter 실기기 인수는 후속이다. 별도 개인 일정1~5/기존0 보정796f532는 이번 그룹 배포에 포함하지 않았다. 실행 식별자와 상세 결과는 비공개 문서에서 관리한다.

## 개인 일정 공개 레벨1~5 (2026-11-12)

- 사용자 기획: 친구 레벨0은 근무표만 본다. 개인 일정은1~5·기본1이며 private에도 같은 저장 범위를 적용한다. 근무표0/친구0~5·private/ACL은 유지한다. 아래 과거 개인 일정0~5 설명보다 이 정책을 우선한다.
- 흐름/변경: route → controller 기존400 매핑 → service 생성/수정 → Event 모델 min1/max5/default1 → DB CHECK/default. 새 증분 restrict_event_visibility_levels.sql은 기존0만1로 바꾸며 나머지 행 메타데이터/공개 view를 보존한다. 신규 final_schema·OpenAPI·정본 도면과 로컬 AGENTS DDL도 정합성을 맞췄다. 기능 커밋796f532를 origin/develop에 push 완료했으며 로컬 checkout은 기존 codex/private-events를 유지한다. Stage/Center 배포 및 DB 적용은 미수행이다.
- 파일 역할·의존성·사용 예·배포 순서/구형 앱 호환·테스트/안전 롤백은 [EVENT_VISIBILITY_GUIDE.md](EVENT_VISIBILITY_GUIDE.md)를 따른다. 새 SQL은 transaction/lock_timeout/preflight와 재실행을 지원한다. 새 가이드는 사용자 기획과 실제 route/service/model/DDL·테스트에 근거한 운영 적용 안내이며 기존 EVENT_EDIT_GUIDE/PRIVACY_GUIDE보다 레벨 범위에 우선한다.
- 로컬 검증: strict build·서비스/인증 HTTP12 pass·실제 전용 PostgreSQL/HTTP9 pass. 전체93 pass/기존17 fail/13 skip으로 변경 전 실패 이름과 동일하며 신규 실패0개다. 기존0→1과 DB 제약·레벨0 친구/그룹 근무만 조회를 확인했다. 전용 컨테이너/네트워크는 제거했다. Stage/운영 배포·운영 DB 적용/실기기는 수행하지 않았다. 롤백에서도 보정된1과 private/ACL을 보존한다.

## 개인 일정 전체 수정 (2026-11-12)

- PUT /api/v1/events/{event_id}는 title·memo/place·all_day·start/end·visibility_level·is_private 전체8개 필드를 받는다. 선택정보 null 삭제·엄격 boolean/정수/UTC 시간 검증을 route와 서비스에 적용한다.
- JWT 소유자·활성 조건의 단일 Sequelize UPDATE RETURNING으로 수정하고 전체 최신 DTO를 반환한다. owner/creator/created_at과 private 조회 필터는 보존한다. bulk 반환 timestamp의 camelCase 매핑은 수정 응답에서 fallback 처리한다. 타인/미존재/삭제 일정은 동일404다.
- DB migration/env 추가 없이 기존 GET/POST/DELETE와 호환된다. 마지막 성공 저장 정책이며 version/Undo는 없다. 본문을 기록하지 않는 구조화 실패 로그를 사용한다.
- 계약/파일 역할·의존성/사용 예·검증/배포·롤백 정본은 [EVENT_EDIT_GUIDE.md](EVENT_EDIT_GUIDE.md), 결정은 ADR-0045다. 새 test/eventEditing.test.cjs는 dist/Express/JWT 기반 서비스·HTTP 검증이고 기존 eventPrivacyIntegration에 실제 PostgreSQL/친구·그룹 공개 전환/삭제 경합을 추가했다.
- 기능 `744b106`을 공개 develop에 반영하고 Stage/운영 배포를 완료했다. 배포용 main 전체 131 pass/0 fail/14 skip, 개인 일정 PostgreSQL/HTTP 8 pass와 배포 CI·양 환경 readiness/실제 OpenAPI 반영을 확인했다. DB/env 변경은 없으며 Flutter 실기기 인수는 후속이다. PUT만 비활성화해 롤백하고 사용자 데이터·private 필터를 유지한다.

## 개인 일정 나만 보기 (2026-11-11)

- `events.is_private boolean NOT NULL DEFAULT false`는 레벨과 독립적인 소유자 전용 공개 설정이다. 요청 생략은 false이며 실제 boolean만 허용하고 잘못된 타입은 `400 INVALID_EVENT_PRIVACY`다. visibility_level 필수 0~5와 기존 시간/삭제 계약을 유지한다.
- 본인 목록·기간·날짜·그룹 본인 행은 private도 포함한다. 친구·그룹 타인 일정은 `is_private=false AND 친구 관계 AND can_view=true AND friend_level>=visibility_level`인 행만 DB 뷰에서 조회한다. 모든 일정 DTO에 is_private를 포함한다. 근무표 공개/캐시는 변경하지 않는다.
- Router → auth/validation → Controller → Service → events / 공개 view → DTO 흐름이며 개인 일정은 캐시하지 않는다. 그룹은 기존 3개 set-based query를 유지한다.
- **Behavior change**: private=true는 타인 전체 행을 차단한다. DB 증분 migration을 서버보다 먼저 적용하고 Stage/운영 인수 후 Flutter를 활성화한다. private 데이터가 있으면 필터 제거·컬럼 삭제로 롤백하지 않는다.
- 신규 파일 역할·의존성·사용 예·테스트·사전 점검·롤백은 [EVENT_PRIVACY_GUIDE.md](EVENT_PRIVACY_GUIDE.md), 결정은 ADR-0044를 따른다. 루트 `visibility_flow.drawio`는 현재 단일 캘린더 공개 흐름을 문서화한다. 공개 기능 커밋 `10cdc03` 반영 및 Stage/Center 서버 배포·DB 컬럼/뷰 사전 검사·외부 readiness 확인을 완료했다. 실제 인증 사용자별 실기기 인수와 Flutter 활성화는 후속 작업이다.


## 앱 API 호환 정책 (2026-11-08)

`GET /api/v1/app/version-policy?platform=IOS|ANDROID`를 로그인 없이 제공한다. 기존 v1 최소 호환 번호·스토어 URL·안내 문구는 `src/config/appVersionPolicy.ts`의 `app_version_policies`가 정본이며 2026-11-23에는 양 플랫폼 최소2였으며 2026-12-07 기준 IOS 최소3, ANDROID Store 최소2이다. 앱 호환 번호가 채널별 최소값보다 작으면 업데이트가 필요하다. env override는 지원하지 않는다. Router(query validation) → Controller(no-store/안전 오류) → Service(소스 설정 검증) 흐름이며 DB 변경은 없다. 값 0은 차단 비활성, 같은 호환 번호는 허용한다. 정책 변경은 소스 수정·검토 후 재실행 또는 재빌드·배포로 반영하고, 긴급 해제도 최소값 0의 정상 정책 endpoint를 유지한다. 신규 파일 역할·의존성·사용 예·롤백은 [APP_VERSION_POLICY.md](APP_VERSION_POLICY.md), 결정은 ADR-0041을 참조한다. 2026-11-23 사용자 즉시 적용 확정에 따라 develop→비공개 main 병합·CI·Stage/운영 배포를 완료했고, 양 환경 IOS/ANDROID 최소2·health/ready200을 확인했다. 상세 검증·롤백·실기기 인수 한계는 WORKLOG의 2026-11-23 항목을 따른다.

## 1. 프로젝트 목적 & 사용자 시나리오

### 목적

근무표 관리 및 캘린더 일정 공유를 위한 백엔드 API 서버입니다. 사용자는 자신의 근무표를 관리하고, 친구와 일정을 공유할 수 있습니다.

### 주요 기능

- 카카오 Flutter SDK Access Token 서버 검증 로그인
- 네이버 OAuth 로그인
- Apple 서버 검증형 로그인
- Google ID Token 서버 검증 로그인
- 근무 템플릿 관리 (3교대 등)
- 근무표 생성/수정/삭제
- 개인 일정(Event) 관리
- 친구 관계 및 일정 공유
- 그룹 멤버·초대 관리와 기존 친구 공개 규칙 기반 그룹 캘린더
- Push Worker 기반 Android/iOS 알림 전달

---

## 2. 아키텍처 한 장 요약

### Express 서버 구조

```
요청 흐름:
HTTP Request
  → Express App (src/index.ts)
  → Router (src/routes/*.ts)
  → Middleware (auth, validation)
  → Controller (src/controllers/*.ts)
  → Service (src/services/*.ts)
  → Model/DB (Sequelize ORM)
  → Response
```

### 월별 근무표 캐시 구조

```text
본인/친구 기간 조회
  → 친구 조회이면 friendship + can_view를 PostgreSQL에서 먼저 확인
  → 기간을 사용자 work_date 기준 YYYY-MM로 분할
  → 공유 Redis 월 snapshot + revision fence 조회
  → hit: 병합/기간 필터 후 응답
  → miss: PostgreSQL read-only repeatable-read DB 조회 → fence 확인 후 Redis 저장

근무표/근무 타입의 공개 필드 변경
  → PostgreSQL transaction
     ├─ 원본 데이터 변경
     ├─ work_shift_month_states revision 증가
     └─ work_shift_cache_outbox INSERT
  → commit 후 Redis best-effort 즉시 무효화
  → 색상별 cache worker가 Outbox를 멱등 재처리
```

- PostgreSQL만 원본이며 Redis 장애 시 기존 DB 조회로 fallback합니다.
- 캐시 단위는 `owner_user_id + YYYYMM`이고 개인 일정은 캐시하지 않습니다.
- 친구 권한은 캐시하지 않으므로 `can_view=false` 또는 친구 삭제가 다음 요청부터 즉시 적용됩니다.
- LevelDB는 읽기 전용 다중 컨테이너와 Blue/Green 공유 정합성에 맞지 않아 사용하지 않습니다.
- 시각화 정본은 [ShiftMate 근무표 캐시 전략 FigJam](https://www.figma.com/board/7U2SsaPGC6I670W7DQnEP1)입니다. 본인·친구 조회의 공통 월 snapshot 흐름과 PostgreSQL transaction·Outbox 기반 무효화 흐름을 각각 확인할 수 있습니다.

### 푸시 알림 구조

```text
친구/그룹/문의 답변 도메인 transaction
  → notifications 기록 + 계정 푸시 선호 ON인 경우 push_jobs 원자적 기록
  → Push Worker가 job claim 및 수신 선호 revision 확인
  → 수신자의 같은 환경 최신 활성 기기 한 대를 delivery로 고정
  → provider 호출 직전 최신 선호 재확인
  → FCM 전송 및 성공/재시도/종료 상태 기록
```

- `notifications`는 기존 인앱 알림 화면의 원본이며, push 전용 컬럼을 추가하지 않습니다.
- push 전달 상태와 기기 정보는 `push_jobs`, `push_deliveries`, `user_devices`에 분리합니다. `user_push_preferences`는 계정 단위 전체 ON/OFF와 disable revision을 보관합니다. 미설정 계정은 ON/revision 0입니다.
- API 서버는 FCM을 직접 호출하지 않으며, 기능 활성화 이후 같은 transaction에서 생성된 job만 worker가 처리합니다.
- 상세 계약과 운영 절차는 `_docs/PUSH_NOTIFICATION_GUIDE.md`를 따릅니다.

### Apple 로그인 구조

```text
Challenge 발급(state/nonce 원문은 앱, SHA-256 hash는 DB)
  → iOS native 또는 Android Web 인증
  → Android callback은 state 확인 후 고정 intent로만 303 전달
  → 로그인 완료 요청에서 challenge를 UPDATE ... RETURNING으로 1회 소비
  → Apple token endpoint code 교환(5초 timeout, 자동 재시도 없음)
  → JWKS RS256 + iss/aud/exp/iat/sub/nonce/email_verified 검증
  → User + 기본 템플릿 + OAuth authorization + ShiftMate JWT transaction
```

- 검증된 Apple subject가 사용자 식별 정본이고, 같은 이메일의 기존 계정은 자동 연결하지 않습니다.
- Apple refresh token은 계정 삭제 revoke를 위해 AES-256-GCM 암호화해 `oauth_authorizations`에 저장하며 앱 JWT `refresh_tokens`와 분리합니다.
- Apple 로그인은 feature flag 없이 항상 활성화되며 API 시작 전에 client/redirect, `.p8`, 암호화 키를 검증합니다.
- 상세 HTTP/DB/배포 계약은 `_docs/APPLE_SIGN_IN_SERVER_GUIDE.md`를 따릅니다.

### Google 로그인 구조

```text
Flutter google_sign_in
  → Google ID Token
  → POST /api/v1/auth/google/token
  → auth rate limit + express-validator
  → google-auth-library verifyIdToken(Web client audience 고정)
  → google_id 또는 lower(email) 정책
  → 신규 User + 기본 템플릿 + ShiftMate refresh token 단일 transaction
```

- 검증된 Google `sub`가 사용자 식별 정본이며, 요청 본문의 email/name/id는 받거나 신뢰하지 않습니다.
- `email_verified=true`인 유효 이메일만 허용하고, 같은 이메일의 기존 계정은 자동 연결하지 않습니다.
- 기존 Google 사용자의 저장 프로필은 claim 변경으로 자동 갱신하지 않습니다.
- Google 로그인은 feature flag 없이 항상 활성화되며 서버 시작 전에 Web OAuth Client ID를 검증합니다.
- API key·Web client secret·Google access token은 필요하지 않습니다. 상세 설정과 rollout은 `_docs/GOOGLE_SIGN_IN_SERVER_GUIDE.md`를 따릅니다.

### Kakao 로그인 구조

```text
Flutter Kakao SDK Access Token
  → POST /api/v1/auth/kakao/token
  → access_token_info의 app_id·회원번호 검증
  → user/me 회원번호 교차 검증
  → User + 기본 템플릿 + ShiftMate refresh token 단일 transaction
```

- `KAKAO_APP_ID`는 API 시작 전에 양의 숫자 문자열로 검증하며 Stage와 Production은 서로 다른 Kakao 앱을 사용합니다.
- token info와 user info는 각각 5초 timeout을 적용하고, 앱·회원번호 검증 전에는 DB에 접근하지 않습니다.
- **Behavior change (ADR-0070)** 카카오 신규 사용자 생성 시 프로필 이미지 URL 경로가 `default_profile.jpeg`로 끝나면 `users.profile_image_url`을 `null`로 저장하고 로그인 응답에도 `null`을 반환합니다. `img1.kakaocdn.net/thumb/` 썸네일 주소는 `fname`의 원본 URL 경로에도 같은 조건을 적용합니다. 기존 계정의 저장 사진은 보존합니다.
- 기존 이메일 계정의 `kakao_id`가 비어 있으면 자동 연결하지만 다른 Kakao ID가 있으면 `KAKAO_ACCOUNT_CONFLICT`로 거부합니다.
- `/auth/kakao` Web authorization-code 경로는 1차 배포의 7일 무사용 관찰 동안만 유지하는 deprecated endpoint입니다.
- Kakao Admin Key는 `KAKAO_ADMIN_KEY_FILE=/run/secrets/kakao_admin_key`로 탈퇴 worker에만 mount합니다.

### 회원 탈퇴 구조

#### 유휴 폴링과 감시 (2026-11-09)

- **Behavior change**: `ACCOUNT_DELETION_POLL_MS`의 기본값과 `.env.example`을 `600000`ms(10분)로 변경한다. 유휴·worker 비활성·루프 오류 후 대기에 적용하며 처리할 작업이 있으면 다음 배치를 바로 선점한다. 요청 접수 즉시 이용 중지되며 삭제 착수·예약 재시도는 다음 조회까지 추가로 약 10분 기다릴 수 있다. 실제 삭제 완료 시간을 1시간으로 보장하지 않는다.
- 성공 루프 heartbeat 감시는 탈퇴 worker 15분, 푸시 worker 5분이다. 독립 monitor timer 주기는 기존 5분이다. 긴 대기는 SIGTERM/SIGINT에서 취소하여 종료 타이머가 프로세스를 붙잡지 않는다. 시작 로그의 `poll_ms`로 적용값을 확인한다.
- 기존 환경변수 값은 새 기본값보다 우선한다. 적용 시 Stage/Production 각각의 실제 worker 환경에 `ACCOUNT_DELETION_POLL_MS=600000`을 설정하거나 기존 override를 제거하고 감시를 실행하는 API/ops와 worker를 새 이미지로 재생성한다. DB migration은 필요 없다. 구체적인 적용·검증·롤백은 `_docs/PRIVACY_OPERATIONS_RUNBOOK.md`를 따른다.
- 부하 감소는 반복 선점/heartbeat에 대한 것이다. 배포 Compose의 별도 Docker healthcheck는 기존 30초마다 DB/Redis를 확인하므로 전체 DB 접근이 10분 주기가 되지는 않는다.
- `test/accountDeletion.test.cjs`는 실제 컴파일된 worker 루프와 Node 타이머를 별도 프로세스에서 실행하고 DB/provider를 대체하여 기본값·override·활성/비활성·오류 대기·연속 배치·SIGTERM/SIGINT 종료를 검증한다. 사용 예: `npm run build && node --test test/accountDeletion.test.cjs`.

#### 그룹 감사자 탈퇴 정합성 (2026-11-08)

- **Behavior change**: `groups.deleted_at`, `group_members.removed_at`이 있으면 해당 감사자는 계정 탈퇴로 NULL이 될 수 있다. 시각 없이 감사자만 지정하는 입력은 계속 거절한다. 활성 판정은 기존처럼 시각 컬럼 기준이다.
- worker의 `purgeAccountData()`는 소유 그룹 승계/정리 후 사용자를 삭제한다. 다른 사용자의 삭제 그룹·제거 멤버 이력은 유지하며 감사자 FK만 `ON DELETE SET NULL`로 익명화한다. 삭제 시각을 지우거나 잔존 그룹을 삭제해 우회하지 않는다.
- **`migrations/fix_account_deletion_audit_constraints.sql` 역할**: 기존 탈퇴 FK와 충돌하는 두 CHECK만 단일 transaction으로 교체한다. 의존성은 탈퇴 FK migration이 적용된 PostgreSQL `groups`, `group_members`. 사용 예: 대상 DB/백업 확인·worker 중지 후 pgAdmin에서 파일 전체 실행. 재적용 가능하며 사용자 데이터·작업 상태를 변경하지 않는다.
- **`test/accountDeletionAuditIntegration.test.cjs` 역할**: 격리 PostgreSQL 16에서 구 CHECK 오류(23514)를 재현하고 migration 후 실제 worker 재개·감사 시각 보존·동일 이메일 신규 사용자/토큰 발급을 확인한다. 외부 provider/이미지 단계는 완료 checkpoint로 준비한다. 사용 예: `npm run test:account-deletion-audit-integration` (고정 격리 DB schema 초기화, 외부 S3 불필요).
- 운영 적용·재처리·롤백은 `_docs/PRIVACY_OPERATIONS_RUNBOOK.md`의 2026-11-08 절차를 따른다. `final_schema.sql`은 초기화 전용이며 운영 복구용이 아니다.


```text
인증 + 최근 재인증 + 명시적 확인
  → users=DELETION_PENDING + 내부 session 차단 + 삭제 요청 기록
  → 전용 worker가 Apple revoke / Kakao unlink를 멱등 처리
  → 관리 이미지 namespace의 원본·버전 삭제 및 checkpoint 저장
  → 그룹 OWNER 자동 승계 또는 1인 그룹 삭제
  → 사용자·콘텐츠·관계·알림/push snapshot 물리 삭제
  → Redis tombstone + 사용자 월 cache 제거
  → 최소 운영 기록만 남기고 사용자 식별자 제거
```

- 회원 탈퇴는 계정과 캘린더 사용자 콘텐츠를 물리 삭제합니다. 고객 지원 게시판은 작성자 연결을 비우고 게시글과 답변을 보존합니다. [게시판 서버 가이드](SUPPORT_BOARD_SERVER_GUIDE.md)
- 외부 HTTP와 Redis 작업을 DB transaction 안에서 실행하지 않고 PostgreSQL lease worker로 재시도합니다.
- Google/Naver는 현재 서버가 revoke 가능한 OAuth token을 보관하지 않으므로 클라이언트 연동 해제와 내부 데이터 삭제를 분리합니다.
- `DELETE /api/v1/auth/account`는 `confirmation=true`와 JWT `auth_time` 10분 조건을 확인한 뒤 `202`로 접수합니다. 접수 즉시 사용자를 `DELETION_PENDING`으로 바꾸고 Refresh Token·푸시 기기를 무효화합니다.
- `src/workers/accountDeletionWorker.ts`는 provider 해제 → 관리 이미지 원본/버전 purge → DB purge → Redis tombstone/purge 순서를 lease·backoff로 재시도합니다. Stage/Center에서는 `deploy/config/feature-flags.{stage,production}.env`가 API와 worker 플래그의 정본입니다. 환경변수 미설정 시 코드 기본값은 `false`이며 실제 활성 여부는 실행 컨테이너에서 확인합니다.
- 배포 검증은 `ACCOUNT_DELETION_ENABLED=true`와 `ACCOUNT_DELETION_WORKER_ENABLED=false` 조합을 거절합니다. 활성화 전에 탈퇴 migration, worker 전용 `kakao_admin_key` Docker secret, Apple secret과 Redis/DB 연결을 준비하고 Stage E2E를 먼저 통과해야 합니다.
- 구현·운영 정본은 `_docs/ACCOUNT_DELETION_SERVER_DESIGN.md`이며, Stage 실제 Apple/Kakao·Redis 장애 E2E 전에는 Production에서 활성화하지 않습니다.

#### 캐시 적용 요청과 key 공유 계약

- `GET /work-shifts` 기본 조회, `GET /calendar/range`, `GET /calendar/day`의 근무표는 로그인 사용자의 월 snapshot을 사용합니다.
- `GET /friends/:friend_user_id/calendar/range`의 근무표는 friendship과 `can_view`를 PostgreSQL에서 확인한 뒤 친구 소유자의 같은 월 snapshot을 사용합니다.
- snapshot key는 `{CACHE_KEY_PREFIX}:work-shifts:v1:{owner_user_id}:{YYYYMM}`입니다. 조회자 ID를 포함하지 않으므로 소유자 본인과 여러 친구의 조회가 같은 key를 재사용합니다.
- 캘린더 응답 중 `events`는 캐시 대상이 아니며 본인 일정은 `events`, 친구 일정은 `v_visible_events_for_friend`에서 매번 조회합니다.
- 인증 또는 날짜 validation이 먼저 실패한 `401`/`400` 요청은 캐시 서비스에 진입하지 않으므로 Redis key를 생성하지 않습니다.
- `DBSIZE`는 요청 횟수가 아니라 현재 key 수입니다. 이미 존재하는 소유자·월 snapshot의 재조회는 `DBSIZE`를 증가시키지 않습니다.

### Push Worker 알림 구조

```text
친구·그룹·문의 답변 도메인 transaction
  ├─ notifications INSERT (인앱 알림 원본)
  └─ push_enabled=true일 때 push_jobs INSERT (snapshot, preference_revision, TTL 1시간)
      → commit
      → Push Worker가 FOR UPDATE SKIP LOCKED + claim별 고유 lease로 claim
      → 계정 ON 및 revision 일치 확인
      → 수신자의 같은 환경 최신 활성 기기 한 대를 최초 1회 선택
      → push_deliveries에 선택을 고정
      → 최신 FCM token 재조회 및 markSending
      → provider 호출 직전 DB에서 계정 선호 일괄 재확인
      → Firebase Admin sendEach() → Android/iOS FCM
```

- API 서버는 FCM을 직접 호출하지 않으며 `notifications`가 항상 원본입니다.
- 대상 타입은 `FRIEND_REQUEST`, `FRIEND_ACCEPTED`, `FRIEND_REJECTED`, `GROUP_INVITATION`, `GROUP_INVITATION_ACCEPTED`, `GROUP_INVITATION_REJECTED`, `SUPPORT_REPLY`입니다.
- 선택 순서는 `last_seen_at DESC`, `target_updated_at DESC NULLS LAST`, `device_id ASC`이며 같은 job에서 다른 기기로 fallback하지 않습니다.
- 전달은 at-least-once입니다. FCM 성공 후 DB 반영 전 종료 시 중복될 수 있으므로 collapse ID와 클라이언트 `notification_id` 중복 제거를 함께 사용합니다.
- 원본 요청·초대가 응답/취소/만료되면 미전송 job을 취소합니다. `GET/PUT /api/v1/users/me/push-preferences`는 프로필 완료 활성 계정의 전체 FCM 선호를 관리합니다. OFF 전 및 OFF 중 알림은 다시 ON이어도 소급 발송하지 않습니다. 마지막 DB 확인과 provider 호출 사이의 경합 및 이미 제출된 FCM 메시지는 best-effort 한계입니다.

### 폴더 구조

```
src/
├── index.ts              # Express 앱 엔트리포인트
├── config/
│   ├── database.ts       # Sequelize 설정
│   ├── redis.ts          # 공유 Redis 연결, timeout, cache 상태
│   ├── appVersionPolicy.ts # 플랫폼별 최소 호환 번호·URL·문구의 소스 정본
│   ├── environment.ts    # 필수 환경변수 및 숫자 설정 검증
│   └── push.ts           # push worker 환경·재시도·TTL 설정
├── routes/               # 라우터 정의
│   ├── index.ts         # 라우터 통합
│   ├── authRoutes.ts    # 인증 관련 라우트
│   ├── deviceRoutes.ts  # 현재 설치 기기 등록/동기화
│   ├── calendarRoutes.ts # 캘린더/근무표 라우트
│   ├── deviceRoutes.ts  # 현재 설치 기기 idempotent 동기화
│   └── scheduleRoutes.ts # 스케줄 라우트 (레거시)
├── middlewares/
│   ├── auth.ts          # JWT 인증 미들웨어
│   ├── errorHandler.ts  # 에러 핸들러
│   ├── rateLimit.ts     # 인스턴스별 인증 요청 제한
│   ├── requestContext.ts # Request ID 생성/전파
│   └── validateRequest.ts # 인증 route validation 결과 공통 처리
├── controllers/         # 요청 처리 로직
│   ├── authController.ts
│   ├── calendarController.ts
│   ├── friendController.ts
│   └── scheduleController.ts
├── services/            # 비즈니스 로직
│   ├── authService.ts
│   ├── calendarService.ts
│   ├── deviceService.ts # 설치/FCM target 멱등 동기화
│   ├── friendService.ts
│   ├── notificationService.ts # 인앱 알림 + push job 원자적 생성
│   ├── firebasePushProvider.ts # FCM provider adapter
│   ├── kakaoService.ts
│   ├── googleService.ts # Google ID Token 검증, 계정 정책, 신규 transaction
│   ├── appleService.ts # challenge, code 교환, JWKS, authorization 암호화
│   └── shiftTemplateService.ts
├── workers/
│   ├── workShiftCacheWorker.ts # PostgreSQL Outbox 기반 Redis 무효화 worker
│   └── pushWorker.ts     # lease claim, 최신 기기 선택, FCM 전송 worker
├── utils/               # 공통 검증/정규화 유틸
│   ├── logger.ts        # 민감 오류 객체를 직렬화하지 않는 구조화 오류 로그
│   └── phone.ts         # 전화번호 저장 형식 검증 및 하이픈 정규화
├── models/              # Sequelize 모델
│   ├── User.ts
│   ├── UserDevice.ts
│   ├── PushJob.ts
│   ├── PushDelivery.ts
│   ├── Event.ts
│   ├── WorkShift.ts
│   ├── RefreshToken.ts
│   ├── OAuthLoginChallenge.ts
│   ├── OAuthAuthorization.ts
│   └── ... (템플릿 관련 모델들)
└── types/
    ├── express.d.ts     # Express Request 타입 확장
    └── workShift.ts     # DB/Redis 공통 근무표 API 모델

test/
├── workShiftMonthCacheService.test.cjs # 월 분할, key, ETag 단위 테스트
├── cacheIntegration.test.cjs           # PostgreSQL/Redis 통합 테스트
├── deploymentCacheRollout.test.cjs     # Redis/worker 배포·rollback 순서 정적 테스트
├── pushNotification.test.cjs           # 푸시 retry/migration/API/lease 계약 테스트
├── appleAuth.test.cjs                   # Apple crypto/JWKS/계약 단위·정적 테스트
├── appleAuthIntegration.test.cjs        # Apple DB transaction/atomic consume 통합 테스트
├── googleAuth.test.cjs                  # Google claim/계약/migration/CI 단위·정적 테스트
├── googleAuthIntegration.test.cjs       # Google DB transaction/동시성/rollback 통합 테스트
└── fixtures/
    ├── cacheIntegrationSchema.sql       # 캐시 격리 테스트 DB 초기화용 최소 schema
    └── googleAuthMigrationBaseSchema.sql # Google 격리 테스트 최소 기반 schema
```

#### `src/config/environment.ts`

- **파일 역할**: 서버 시작 전 필수 환경변수, JWT secret 분리, 숫자/boolean 운영 설정을 검증
- **의존성**: `dotenv`, Node.js `process.env`
- **사용 예**: 엔트리포인트에서 `validateEnvironment()`를 DB 연결 전에 호출하고, 서비스에서는 `getRequiredEnvironmentVariable("JWT_SECRET")`로 기본값 없는 필수 설정을 조회

#### 운영 공통 미들웨어/로거

- **`src/middlewares/requestContext.ts` 역할**: 유효한 `X-Request-ID`를 이어받거나 UUID를 생성하고 응답 헤더와 `req.request_id`로 전파
- **`src/middlewares/rateLimit.ts` 역할**: 로그인/OAuth/토큰 갱신 요청을 IP 기준으로 인스턴스별 제한
- **`src/middlewares/validateRequest.ts` 역할**: 인증 route의 `express-validator` 결과를 공통 400 응답으로 변환
- **`src/utils/logger.ts` 역할** — context, 요청 ID, 오류 이름·코드·HTTP 상태 등 기존 필드와 등록된 SQLSTATE의 고정 메시지를 기록한다. `summarizeError()`는 Sequelize의 `parent`, `original`, 최상위 오류 순서로 등록된 코드를 확인한다. 제약조건은 선택된 오류 객체에서 읽고 DDL과 일치하는 이름만 내보낸다. `getRequestLogUserId(req)`는 인증 미들웨어가 채운 `req.user.user_id`에서 로그용 UUID를 읽는다.
- **의존성**: Express Request/Response, Node.js `crypto`, 공통 환경변수 파서
- **사용 예**: 인증 컨트롤러에서 `logError("auth_login_failed", error, req.request_id)` 호출

#### 일반 프로필 편집·사진 교체 (2026-11-10)

- `POST /auth/profile`은 기존 JSON과 사진 단독/부분 필드 multipart를 지원한다. parser 뒤 공용 service에서 필드를 검증하고 인증 사용자만 수정한다. 직종은 trim 후 1~20자 자유 문자열이며 선택값 null/빈 문자열·공백은 삭제, 생략은 유지한다. 일반 편집의 완료 시각/boolean은 DB 상태를 보존한다. 파일+URL 동시 입력은 400이다.
- `src/services/profileMutationService.ts`는 가입/편집 allowlist·검증·계정 session lock·upload→DB→정리를 조정한다. `profileService`는 row lock·부분 저장과 내부 이미지 변경 transaction callback을 제공한다. 외부 storage I/O 동안 DB transaction은 열지 않는다.
- `src/services/profileImageCleanupService.ts`는 PostgreSQL 영속 큐와 현재 key·소유자·환경·storage fingerprint 검사를 담당한다. 업로드 전 새 key 작업을 선기록하고 commit에서 새 작업 취소·이전 소유 key 작업 예약을 원자화한다. commit 이후 삭제 실패는 200을 유지한다. 기존 탈퇴 worker는 기능 플래그와 무관하게 매 루프 재시도한다. 기본 재시도/유휴 폴링은 10분이며 worker 실행이 필요하다.
- **DB/배포**: `migrations/add_profile_edit_support.sql`로 기존 enum CHECK를 길이 CHECK로 바꾸고 `profile_image_cleanup_tasks`를 추가한 뒤 API/기존 worker를 함께 배포한다. 새 사진 컬럼·env·seed는 없다. 작업은 성공 시 삭제하며 탈퇴 후 남은 파일도 정리하도록 소유자 FK를 두지 않는다. 자유 직종 호환을 유지하는 서버로 복구하고 큐를 보존한다.
- **파일 역할/의존성/사용 예·오류·실기기 인수**: `_docs/PROFILE_EDIT_GUIDE.md` 및 ADR-0043. 검증은 `npm run test:private-profile-integration`으로 격리 PostgreSQL/로컬 S3 실제 SDK를 사용한다. Stage/운영 적용 완료는 별도 증거가 필요하다.

#### 가입 프로필 완료 모듈

- **`src/services/profileService.ts` 역할**: 이름·IANA timezone·전화번호·직종·소속을 정규화하고 가입 완료 또는 일반 편집을 row lock과 단일 transaction으로 처리하며 전화번호 unique 경쟁을 409로 매핑
- **`src/middlewares/profileImageUpload.ts` 역할**: multipart 메모리 parser에서 파일 1개·5MB를 제한하고 JPEG/PNG/WebP MIME과 magic/컨테이너 구조 일치를 검증
- **`src/services/profileImageStorageService.ts` 역할**: 원본 파일명 대신 `<storage_prefix>/profiles/{user_id}/{uuid}.{ext}` key로 비공개 S3 호환 저장소에 저장하고 서버 이미지 API URL을 반환하며 DB 실패 시 같은 key 삭제 지원
- **`src/openapi/profileAuthOpenApi.json` 역할**: `/auth/profile/complete`, 기존 `/auth/profile` 조회·편집과 JSON/multipart/오류 계약 정의
- **의존성**: profile completion DB expand migration, `multer`, `@aws-sdk/client-s3`, 공유 bucket/region, 환경별 `stage|center` prefix·IAM credential, 서버 API origin과 필요 시 AWS credential chain
- **사용 예**: DB와 storage를 먼저 준비한 뒤 `POST /api/v1/auth/profile/complete`에 JSON 또는 `profile_image` 파일 하나가 포함된 multipart 요청을 전송

#### 비공개 프로필 이미지 조회 모듈 (2026-11-08)

- 요청 흐름: `GET /api/v1/profile-images/:user_id` → JWT 활성 사용자 인증 → 대상 활성 사용자·현재 key 확인 → 현재 환경/소유자 key 검증 → S3 GetObject → 이미지 바이트 스트리밍. 기존 기본 아바타 검색 정책에 따라 활성 로그인 사용자에게 허용하며 캘린더 ACL과 분리한다.
- **`src/routes/profileImageRoutes.ts` 역할**: auth + UUID validation + 이미지 controller 연결. `src/routes/index.ts`에서 광역 calendar auth router보다 먼저 등록한다.
- **`src/controllers/profileImageController.ts` 역할**: ORM 대상 조회, 인증된 object 읽기, image MIME/5MB/10초/연결 종료 처리와 404/503 안전 응답. storage 서비스·User·Node stream에 의존한다. 사용 예는 위 GET API이며 Bearer 헤더가 필수다.
- **`src/utils/profileImageLocation.ts` 역할**: 관리 key 환경·소유자 검증, 이전 URL의 정확한 base/path 검증, 서버 URL 구성 및 Express JSON replacer. 본인·친구·그룹·과거 알림의 `profile_image_url`에도 같은 규칙을 적용하고 key는 응답에서 숨긴다. 외부 OAuth 사진은 유지한다.
- **`migrations/add_private_profile_images.sql` 역할**: nullable `users.profile_image_key`와 소유자/형식 CHECK를 기존 DB에 멱등 추가. API/worker 배포 전에 대상 DB 확인·백업 후 pgAdmin에서 전체 실행한다. 운영에 초기화 schema를 실행하지 않는다.
- **`src/scripts/profileImageBackfill.ts` 역할**: 신뢰한 이전 URL만 key+서버 주소로 전환. Sequelize와 같은 URL 검증 유틸에 의존한다. 사용 예: `node dist/scripts/profileImageBackfill.js --dry-run` 후 `--apply`. UUID 순 100행씩 읽고 원본 값이 동일한 행만 갱신하여 동시 업로드를 보존한다. 저장소 URL·자격증명은 출력하지 않는다.
- **`test/privateProfileImage.test.cjs`, `test/privateProfileImageIntegration.test.cjs` 역할**: URL/key/JSON 경계, 고정 격리 PostgreSQL + 로컬 S3 호환 HTTP 서버/실제 AWS SDK로 업로드→DB→인증된 HTTP 조회·오류·전환을 검증한다. `npm run test:private-profile-integration`은 명시된 로컬 테스트 DB만 초기화한다.
- **Behavior change**: 관리 이미지 주소는 우리 API로 바뀌며 앱 이미지 요청에도 Bearer 토큰이 필요하다. `users.profile_image_key`는 내부 정본, `profile_image_url`은 클라이언트 전달용 주소다. 일반 프로필 수정의 임의 URL 교체는 거절하고 기존 값 유지/제거만 허용한다. 관리 이미지의 캐시는 private/no-store다. Stage 적용과 Flutter 토큰/캐시 연동은 `_docs/PROFILE_COMPLETION_GUIDE.md`를 따른다.

#### 월별 근무표 캐시 모듈

- **`src/services/workShiftMonthCacheService.ts` 역할**: 월 분할, snapshot/lock/revision key, cache-aside, revision fence, ETag 생성
- **`src/services/workShiftCacheInvalidationService.ts` 역할**: 월 revision 증가와 Outbox 이벤트를 업무 transaction에 기록하고 commit 후 즉시 무효화
- **`src/workers/workShiftCacheWorker.ts` 역할**: `FOR UPDATE SKIP LOCKED` 방식 claim, 월별 이벤트 병합, Redis 재시도와 7일 완료 이벤트 정리
- **의존성**: PostgreSQL expand migration, 환경별 공유 Redis, `WORK_SHIFT_CACHE_ENABLED=true`
- **사용 예**: API는 `node dist/index.js`, worker는 `node dist/workers/workShiftCacheWorker.js`, worker health는 `--healthcheck`
- 캐시 flag가 `false`인 worker 본체는 Outbox를 claim하지 않고 대기하지만 health 명령은 PostgreSQL과 Redis를 모두 검사합니다. 활성화 시 API와 worker 컨테이너를 같은 `true` 환경으로 재생성합니다.

#### 개인 일정 삭제 설계 문서

- **`_docs/EVENT_DELETION_API_DESIGN.md` 역할**: `DELETE /api/v1/events/:event_id`의 UUID validation, 소유자 범위 원자적 soft delete, HTTP 오류, 조회 비노출, OpenAPI·테스트 기준을 정의하는 설계 정본
- **`src/openapi/calendarOpenApi.json` 역할**: 개인 일정 삭제의 Bearer 인증, UUID path, `200/400/401/404/500` 응답과 schema를 정의해 통합 Swagger에 병합
- **`test/eventDeletion.test.cjs` 역할**: 소유자·활성 조건의 단일 update, 영향 row 기반 not-found, route/controller/OpenAPI 오류 계약을 검증
- **`_docs/EVENT_DELETION_FRONTEND_API_GUIDE.md` 역할**: Flutter의 Dio 요청, AppError mapping, Riverpod 상태 갱신, 삭제 UX와 QA 체크리스트를 제공하는 프론트 전달 정본
- **의존성**: `events`의 `owner_user_id`, `deleted_at`, `deleted_by_user_id`, 본인 이벤트 조회와 `v_visible_events_for_friend`, 기존 JWT 인증·공통 응답 계약
- **사용 예**: Flutter가 삭제 성공 또는 `EVENT_NOT_FOUND`에서 로컬 일정을 제거하고, 서버 변경 시 route → controller → service → OpenAPI → 회귀 테스트 계약을 함께 대조

#### Apple 로그인 모듈

- **`src/services/appleService.ts` 역할**: 플랫폼별 challenge, Android callback allowlist, ES256 client secret, code 교환, JWKS 검증, 사용자/authorization transaction 처리
- **`src/models/OAuthLoginChallenge.ts` 역할**: raw credential 없이 일회성 state/nonce hash와 만료·소비 상태 매핑
- **`src/models/OAuthAuthorization.ts` 역할**: Apple subject/client 연결과 계정 삭제 revoke용 암호화 refresh token 매핑
- **`src/openapi/appleAuthOpenApi.json` 역할**: 3개 public endpoint와 Apple 오류 wrapper 계약
- **`migrations/stage_apple_auth_apply_pgadmin.sql` 역할**: Stage DB명·복원 백업·승인문구·PG16·기존 schema를 검증하고 Apple DDL과 strict postflight를 한 transaction으로 실행해 checksum/초기 0건 증거 출력
- **의존성**: PostgreSQL Apple add-only migration. 활성화 시에만 API 전용 `.p8` 선택적 override, 환경별 고정 AES key, Apple App/Services ID 설정
- **사용 예**: pgAdmin Stage 적용은 실행 파일의 세 승인값만 수정해 전체를 1회 실행하고, DB migration과 필수 Apple secret 설치 뒤 이미지를 배포합니다.

#### Google 로그인 모듈

- **`src/services/googleService.ts` 역할**: Google ID Token 검증, claim 정규화, 이메일 자동 연결 금지, provider subject advisory lock, 신규 사용자·기본 템플릿·refresh token transaction 처리
- **`src/openapi/googleAuthOpenApi.json` 역할**: `/auth/google/token`의 200/201 성공, validation/token/email/link/upstream/disabled 오류 계약
- **`migrations/google_auth_{preflight,postflight}.sql` 역할**: PostgreSQL 16/대상 DB/권한/충돌을 사전 감사하고 nullable `google_id`와 partial unique index를 strict 사후 검증
- **`migrations/stage_google_auth_apply_pgadmin.sql`, `center_google_auth_apply_pgadmin.sql` 역할**: 환경별 DB·백업·승인 guard와 DDL/postflight를 pgAdmin 단일 transaction으로 실행
- **의존성**: `google-auth-library`, Google Cloud Web application OAuth client ID, PostgreSQL add-only migration
- **사용 예**: DB를 먼저 적용하고 실제 `GOOGLE_SERVER_CLIENT_ID`를 설정한 Stage에 배포하여 실기기 E2E를 완료합니다.

#### Push Worker 모듈

- **`src/services/notificationService.ts` 역할**: 기존 인앱 알림을 항상 만들고 계정 선호 ON이면 제목·본문 snapshot 및 revision을 가진 push job을 도메인 transaction에 함께 기록
- **`src/services/deviceService.ts` 역할**: 인증 사용자 설치의 권한·FCM token·활성 상태를 환경별로 멱등 동기화
- **`src/workers/pushWorker.ts` 역할**: `FOR UPDATE SKIP LOCKED` lease claim, 선호와 revision 검사, 최신 활성 기기 고정 선택, FCM 전송·재시도·만료·정리
- **`src/models/UserPushPreference.ts`, `src/services/pushPreferenceService.ts`** — private Sequelize 모델 및 미설정 기본값, 탈퇴와 직렬화한 멱등 저장, worker의 DB 선호 조회. 사용 예 `getPushPreference(user_id, transaction)` 및 `setPushPreference(user_id, false)`.
- **`src/routes/pushPreferenceRoutes.ts`, `src/controllers/pushPreferenceController.ts`** — v1 공통 auth/profile gate 이후 본인 GET/PUT, strict boolean 검증 및 안전한 오류 응답. 사용 예 `PUT /api/v1/users/me/push-preferences`, JSON `{ "push_enabled": false }`.
- **`src/openapi/pushPreferenceOpenApi.json`** — `src/openapi.ts`에 합성되는 공개 API 정의. `/api-docs/openapi.json`에서 사용.
- **`migrations/add_user_push_preferences.sql`** — 기존 push migration 이후 적용할 expand SQL. 초기 DDL·schema.drawio와 일치하고 재실행 검증 포함. 대상 DB 백업 후 SQL 전체 실행.
- **`test/pushIntegration.test.cjs`, `test/fixtures/pushIntegrationBaseSchema.sql`** — 격리 DB의 기존 데이터에 두 push migration을 순서대로 적용하고 HTTP 계약, 계정 탈퇴, revision, worker 경합을 검증. `npm run test:push-integration`.
- **의존성**: PostgreSQL push migration 및 선호 expand migration, 환경별 Firebase service account, `PUSH_JOB_ENQUEUE_ENABLED`와 `PUSH_WORKER_ENABLED`
- **사용 예**: API는 `npm start`, worker는 `npm run start:push-worker`; 초기 배포에서는 두 flag를 모두 `false`로 유지합니다.

---

## 3. Express 백엔드 상세 문서

### 3.1 요청 처리 흐름

#### 표준 흐름

1. **Router** (`src/routes/*.ts`)
   - HTTP 메서드와 경로 정의
   - Validation 미들웨어 적용 (express-validator)
   - 인증 미들웨어 적용 (authMiddleware)

2. **Middleware**
   - **Validation**: `express-validator`로 요청 데이터 검증
   - **Auth**: `src/middlewares/auth.ts`에서 JWT 토큰 검증 및 사용자 정보 주입

3. **Controller** (`src/controllers/*.ts`)
   - 요청 파라미터 추출
   - Validation 결과 확인 (`validationResult`)
   - Service 호출
   - 응답 포맷팅 및 반환

4. **Service** (`src/services/*.ts`)
   - 비즈니스 로직 처리
   - DB 트랜잭션 관리 (필요 시)
   - Model을 통한 DB 접근

5. **Model/DB** (Sequelize ORM)
   - PostgreSQL 데이터베이스 접근
   - 모델 정의는 `src/models/*.ts`

#### 예시: 근무표 조회

```typescript
// 1. Router (src/routes/calendarRoutes.ts)
router.get("/work-shifts", [
  query("start_date").isISO8601(),
  query("end_date").isISO8601(),
], getWorkShifts);

// 2. Middleware (자동 적용)
router.use(authMiddleware); // 모든 라우트에 적용

// 3. Controller (src/controllers/calendarController.ts)
export async function getWorkShifts(req: AuthenticatedRequest, res: Response) {
  const user_id = req.user!.user_id; // authMiddleware에서 주입
  const { start_date, end_date } = req.query;
  const result = await calendarService.getWorkShifts(user_id, start_date, end_date);
  res.json({ success: true, data: result });
}

// 4. Service (src/services/calendarService.ts)
export async function getWorkShifts(user_id: string, start_date: string, end_date: string) {
  // DB 쿼리 로직
  return await WorkShift.findAll({ ... });
}
```

### 3.2 에러 처리 규칙

#### 에러 처리 위치

- **Controller**: `try-catch`로 Service 에러 캐치, HTTP 상태 코드 및 응답 포맷 결정
- **Global Error Handler**: `src/middlewares/errorHandler.ts`에서 최종 에러 처리

#### 에러 응답 포맷

```typescript
// 성공 응답
{
  success: true,
  data: { ... },
  message?: string
}

// 실패 응답
{
  success: false,
  message: string,
  error?: {
    code: string,  // 예: "VALIDATION_ERROR", "TEMPLATE_NOT_FOUND"
    message: string
  },
  errors?: Array<{ ... }>  // validation 에러 배열
}
```

#### 에러 타입

- **400 Bad Request**: Validation 에러, 잘못된 요청 파라미터
- **401 Unauthorized**: 인증 실패 (토큰 없음/만료/무효)
- **404 Not Found**: 리소스 없음
- **500 Internal Server Error**: 서버 내부 오류

#### 에러 처리 예시

```typescript
// Controller에서
try {
  const result = await calendarService.getWorkShifts(...);
  res.json({ success: true, data: result });
} catch (error: any) {
  if (error.message === "TEMPLATE_NOT_FOUND") {
    res.status(404).json({
      success: false,
      error: {
        code: "TEMPLATE_NOT_FOUND",
        message: "활성 템플릿을 찾을 수 없습니다."
      }
    });
    return;
  }
  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "서버 오류가 발생했습니다."
    }
  });
}
```

#### Global Error Handler

```typescript
// src/middlewares/errorHandler.ts
export function errorHandler(
  err: AppError,
  req: Request,
  res: Response,
  _next: NextFunction,
) {
  const status_code = err.status_code || 500;
  const message = err.message || "서버 내부 오류가 발생했습니다.";

  res.status(status_code).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === "development" && { stack: err.stack }),
  });
}
```

### 3.3 Validation 규칙

#### 사용 도구

- **express-validator**: 요청 데이터 검증
- **위치**: `src/routes/*.ts`에서 라우트 정의 시 미들웨어로 적용

#### Validation 적용 방식

```typescript
// 예시: src/routes/calendarRoutes.ts
import { body, query } from "express-validator";

router.post(
  "/work-shifts",
  [
    body("work_date")
      .isISO8601()
      .withMessage("유효한 날짜를 입력하세요. (YYYY-MM-DD)"),
    body("shift_type_code")
      .notEmpty()
      .withMessage("근무 타입 코드를 입력하세요."),
    body("note").optional().isString(),
  ],
  upsertWorkShift,
);
```

#### 인증 Route에서 Validation 결과 공통 처리

```typescript
// src/routes/authRoutes.ts
router.post(
  "/login",
  [body("email").isEmail(), body("password").isString().notEmpty()],
  validateRequestMiddleware,
  login,
);
```

- 인증 Route는 `validateRequestMiddleware`가 Controller 호출 전에 400으로 차단합니다.
- 오류 응답은 `type`, `field`, `location`, `message`만 포함하며 입력 원문은 반환하지 않습니다.
- 기존 비인증 Route는 각 Controller에서 `validationResult()`를 확인하는 현재 구조를 유지합니다.

#### 주요 Validation 규칙

- **날짜**: `isISO8601()` 또는 `isDate()` (YYYY-MM-DD 형식)
- **이메일**: `isEmail()`
- **필수값**: `notEmpty()`
- **배열**: `isArray({ min: 1, max: 100 })`
- **선택값**: `optional()`

### 3.4 인증/인가

#### 인증 방식

- **JWT (JSON Web Token)**: Access Token + Refresh Token
- **Access Token**: 7일 만료, Authorization 헤더에 `Bearer {token}` 형식
- **Refresh Token**: 30일 만료, DB에 해시값 저장 (SHA-256)

#### 인증 미들웨어

**위치**: `src/middlewares/auth.ts`

```typescript
export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  // 1. Authorization 헤더 확인
  const auth_header = req.headers.authorization;
  if (!auth_header || !auth_header.startsWith("Bearer ")) {
    return res
      .status(401)
      .json({ success: false, message: "인증 토큰이 필요합니다." });
  }

  // 2. JWT 검증
  const token = auth_header.split(" ")[1];
  const decoded = jwt.verify(token, process.env.JWT_SECRET) as JwtPayload;

  // 3. 사용자 조회 및 주입
  const user = await User.findByPk(decoded.user_id);
  if (!user) {
    return res
      .status(401)
      .json({ success: false, message: "유효하지 않은 사용자입니다." });
  }

  (req as AuthenticatedRequest).user = user;
  next();
}
```

#### 인증 적용 위치

- **라우트 레벨**: `router.use(authMiddleware)` - 모든 라우트에 적용
- **개별 라우트**: `router.get("/path", authMiddleware, handler)` - 특정 라우트만

#### 인증된 요청 타입

```typescript
// src/types/express.d.ts
declare global {
  namespace Express {
    interface Request {
      user?: User;
      request_id?: string;
    }
  }
}

// Controller에서 사용
interface AuthenticatedRequest extends Request {
  user?: User;
}

export async function handler(req: AuthenticatedRequest, res: Response) {
  const user_id = req.user!.user_id; // authMiddleware에서 주입됨
}
```

- `tsc`는 `include: ["src/**/*"]`로 이 선언 파일을 로드합니다.
- `ts-node`는 엔트리포인트에서 직접 import하지 않은 선언 파일을 기본적으로 생략하므로 `tsconfig.json`의 `ts-node.files=true`를 유지해야 합니다.
- 이 설정을 제거하면 `npm run dev`에서 `Request.request_id` 등의 전역 확장 타입이 없다는 컴파일 오류가 발생합니다.

#### Refresh Token 관리

- **생성**: 로그인/회원가입 시 `authService.generateTokens()` 호출
- **고유성**: Access/Refresh Token마다 무작위 `jti`를 포함해 같은 사용자의 같은 초 발급도 서로 다른 토큰으로 생성
- **갱신**: `POST /api/v1/auth/refresh` - 대상 `refresh_tokens` row를 `FOR UPDATE`로 잠그고 기존 토큰 무효화와 새 토큰 저장을 하나의 트랜잭션으로 처리
- **동시 갱신**: 동일 Refresh Token에 대한 동시 요청은 정확히 한 요청만 성공
- **무효화**: 로그아웃 시 `refresh_tokens.revoked_at` 설정
- **저장**: `refresh_tokens` 테이블에 SHA-256 해시값 저장

#### OAuth 인증

- **카카오 SDK 토큰 검증·로그인 transaction**: `src/services/kakaoService.ts`
  - WebView 방식: `POST /api/v1/auth/kakao` (authorization code)
  - SDK 방식: `POST /api/v1/auth/kakao/token` (access_token 직접 전송)
- **네이버 OAuth**: `src/services/naverService.ts`
  - WebView 방식: `POST /api/v1/auth/naver` (authorization code)
  - SDK 방식: `POST /api/v1/auth/naver/token` (access_token 직접 전송)
- **Google OIDC**: `src/services/googleService.ts`
  - `POST /api/v1/auth/google/token`에서 Google ID Token만 수신
  - `GOOGLE_SERVER_CLIENT_ID`를 audience 하나로 고정하고 검증된 `sub`를 `users.google_id`로 저장
  - 같은 검증 이메일의 기존 계정은 `409 ACCOUNT_LINK_REQUIRED`; 자동 연결 금지
  - 공개키/네트워크 장애 시 `503 GOOGLE_UPSTREAM_UNAVAILABLE`
- **Apple OAuth**: `src/services/appleService.ts`
  - Challenge: `POST /api/v1/auth/apple/challenge`
  - Android form callback: `POST /api/v1/auth/apple/callback`
  - 로그인 완료: `POST /api/v1/auth/apple`
  - token endpoint 결과의 검증된 `id_token`을 정본으로 사용하고 client 입력 이메일을 받지 않음
  - 같은 검증 이메일의 기존 계정과 충돌하면 `ACCOUNT_LINK_REQUIRED`; 자동 연결 금지
- **Apple 로그인**: `src/services/appleService.ts`
  - `POST /api/v1/auth/apple/challenge`에서 일회성 state/nonce를 발급
  - `POST /api/v1/auth/apple`에서 code 교환과 JWKS/claim 검증 후 ShiftMate JWT 발급
  - state/nonce는 hash만 저장하고 외부 refresh token은 AES-256-GCM 암호문으로 분리 저장
  - 항상 활성, 동일 이메일 기존 계정은 자동 연결하지 않음
- **Google 로그인**: `src/services/googleService.ts`
  - `POST /api/v1/auth/google/token`에서 공식 라이브러리로 ID Token의 서명·issuer·audience·만료·verified email 검증
  - 검증된 `sub`를 `users.google_id`로 저장하고 신규 가입 전체를 transaction으로 처리
  - 항상 활성, 동일 이메일 기존 계정은 자동 연결하지 않음

### 3.5 DB 접근 규칙

#### ORM

- **Sequelize**: PostgreSQL ORM
- **설정**: `src/config/database.ts`

#### Sequelize 설정

```typescript
export const sequelize = new Sequelize(db_name, db_user, db_password, {
  host: db_host,
  port: db_port,
  dialect: "postgres",
  logging: false, // 프로덕션에서는 false
  pool: {
    max: db_pool_max, // DB_POOL_MAX, 기본 10
    min: db_pool_min, // DB_POOL_MIN, 기본 0
    acquire: db_pool_acquire_ms, // DB_POOL_ACQUIRE_MS, 기본 30000
    idle: db_pool_idle_ms, // DB_POOL_IDLE_MS, 기본 10000
  },
  define: {
    timestamps: true, // createdAt, updatedAt 자동 생성
    underscored: true, // snake_case 컬럼명
  },
  dialectOptions: {
    ssl:
      process.env.DB_SSL === "true"
        ? { require: true, rejectUnauthorized: false }
        : false,
  },
});
```

#### 트랜잭션 사용

**위치**: `src/services/*.ts`에서 복수 작업 시 트랜잭션 사용

```typescript
// 예시: src/services/calendarService.ts
import { sequelize } from "../config/database";
import { Transaction } from "sequelize";

export async function batchUpsertWorkShifts(...) {
  const transaction = await sequelize.transaction();
  let is_committed = false;

  try {
    // 여러 DB 작업 수행
    await WorkShift.upsert(..., { transaction });
    await Event.create(..., { transaction });

    await transaction.commit();
    is_committed = true;
  } catch (error) {
    if (!is_committed) {
      await transaction.rollback();
    }
    throw error;
  }
}
```

#### N+1 방지 원칙

- **Include 사용**: Sequelize의 `include` 옵션으로 연관 데이터 한 번에 조회

```typescript
const work_shifts = await WorkShift.findAll({
  include: [
    {
      model: ShiftTypeSchedule,
      as: "schedule",
      include: [
        {
          model: ShiftType,
          as: "shift_type",
        },
      ],
    },
  ],
});
```

#### 마이그레이션 룰

- `migrations/`의 SQL은 배포 자동화 파일이 아니라 개발자가 직접 실행하고 실행 내역을 `WORKLOG.md`에 기록하기 위한 자료
- API 프로세스와 컨테이너는 migration 또는 `sequelize.sync()`를 실행하지 않음
- `DB_SYNC=true`가 설정되면 서버 시작을 거부
- 운영 DB 변경 순서: 백업 → 개발자 수동 SQL 1회 실행 → 결과 검증/기록 → API 인스턴스 실행
- `migrations/final_schema.sql`은 `DROP SCHEMA`가 포함된 로컬 초기화 전용이며 운영 DB에 실행 금지

#### 모델 정의 위치

- `src/models/*.ts`: Sequelize 모델 정의
- `src/models/index.ts`: 모델 export 통합

### 3.6 API 스펙

#### API 버전

- **Base URL**: `/api/v1`
- **정의 위치**: `src/routes/index.ts`

#### 응답 포맷

**성공 응답**:

```typescript
{
  success: true,
  data?: any,           // 응답 데이터
  message?: string      // 선택적 메시지
}
```

**실패 응답**:

```typescript
{
  success: false,
  message: string,
  error?: {
    code: string,
    message: string
  },
  errors?: Array<{ ... }>  // validation 에러
}
```

#### 주요 엔드포인트

**인증** (`/api/v1/auth`):

- `POST /kakao` - deprecated 카카오 Web 로그인(7일 무사용 관찰 후 제거)
- `POST /kakao/token` - 카카오 SDK Access Token 검증 로그인
- `POST /naver` - 네이버 OAuth 로그인 (WebView)
- `POST /naver/token` - 네이버 OAuth 로그인 (SDK)
- `POST /google/token` - Google ID Token 서버 검증 로그인
- `POST /apple/challenge` - Apple 일회성 state/nonce challenge 발급
- `POST /apple/callback` - Android/Web form_post를 고정 앱 intent로 303 전달
- `POST /apple` - Apple code 서버 교환·검증 후 ShiftMate JWT 발급
- `POST /refresh` - 토큰 갱신
- `POST /logout` - 로그아웃
- `POST /logout-all` - 모든 기기 로그아웃 (인증 필요)
- `GET /profile` - 내 정보 조회 (인증 필요)
- `POST /profile` - JSON/multipart 내 정보 부분 수정·사진 교체 (인증·rate limit 적용, 완료 상태 불변)
- `POST /profile/complete` - 가입 프로필 최초 완료, JSON 또는 이미지 multipart (인증·rate limit 적용)

**캘린더/근무표** (`/api/v1`):

- `GET /shift-types` - 근무 타입 정보 조회
- `GET /work-shifts?start_date=&end_date=` - 기간별 근무표 조회
- `POST /work-shifts` - 근무표 생성/수정
- `PUT /work-shifts/:work_shift_id` - 근무표 수정
- `DELETE /work-shifts/:work_shift_id` - 근무표 삭제
- `POST /work-shifts/batch` - 근무표 배치 생성/수정
- `GET /events?start_date=&end_date=` - 기간별 일정 조회
- `POST /events` - 개인 일정 생성
- `DELETE /events/:event_id` - 일정 삭제
- `GET /calendar/range?start_date=&end_date=` - 기간별 캘린더 데이터 (근무표 + 일정)

**캘린더 응답 계약**:

- `GET /calendar/range`, `GET /work-shifts` 기본 조회, `POST /work-shifts`, `PUT /work-shifts/:work_shift_id`, `POST /work-shifts/batch`의 근무표 응답은 동일한 `WorkShiftApiModel` 필드를 반환
- `WorkShiftApiModel`: `work_shift_id`, `work_date`, `shift_type_code`, `shift_type_name`, `shift_type_color`, `start_time`, `end_time`, `note`, `created_at`, `updated_at`
- `POST /work-shifts`, `POST /work-shifts/batch`는 `(owner_user_id, work_date)` 기준 upsert이며, 같은 날짜의 soft-deleted 근무표가 있으면 `deleted_at`, `deleted_by_user_id`를 `null`로 되돌려 재등록 데이터가 조회되도록 복구
- `shift_type_color` 응답 포맷은 `#AARRGGBB` 문자열 또는 값이 없을 때 `null`
- `GET /shift-types`, `POST /shift-types`, `PUT /shift-types/:shift_type_id`의 근무 타입 객체는 최종 렌더링 색상 `color`와 함께 기준 색상 `base_color`, 정수 농도 `color_intensity(0..100)`를 반환
- 신규 색상 설정은 불투명 기준 색상 `#FFRRGGBB`와 농도를 함께 전달하며, 서버가 불투명 흰색 `#FFFFFFFF` 기준으로 최종 `color`를 계산
- `base_color`와 `color_intensity` 중 하나만 전달하면 `INVALID_COLOR_METADATA`, 함께 전달한 `color`가 서버 계산값과 다르면 `COLOR_METADATA_MISMATCH`로 거절
- 구버전 클라이언트의 `color` 단독 쓰기는 `base_color=color`, `color_intensity=100`으로 저장하고, 레거시 DB 행 조회도 같은 기준으로 fallback
- 색상 메타데이터가 없는 수정 요청은 기존 세 값을 유지하며, `color:null` 단독 수정은 최종/기준 색상을 `null`, 농도를 `100`으로 갱신
- `start_time`, `end_time` 응답 포맷은 `HH:mm:ss` 문자열 또는 값이 없을 때 `null`
- 개인 캘린더의 `GET /events`, `POST /events`, `GET /calendar/day`, `GET /calendar/range` 이벤트 응답은 `EventApiModel` 필드를 반환
- `EventApiModel`: `event_id`, `title`, `memo`, `place`, `all_day`, `start_at`, `end_at`, `visibility_level`, `created_at`, `updated_at`
- `POST /events`는 `title`을 trim한 뒤 빈 문자열이면 `INVALID_TITLE`로 거절하고, `start_at`/`end_at`은 UTC `Z` ISO 문자열이며 `start_at < end_at`이어야 함
- `POST /events`의 `visibility_level`은 서버 정책상 0~5만 허용하고, `owner_user_id`와 `created_by_user_id`는 JWT 현재 사용자로 설정
- `DELETE /events/:event_id`는 UUID를 선검증한 뒤 JWT 현재 사용자가 소유한 활성 일정 1건을 단일 원자적 update로 soft delete하며, 미존재·타인 소유·이미 삭제된 일정은 모두 `404 EVENT_NOT_FOUND`로 처리
- 일정 삭제의 서버 설계는 `_docs/EVENT_DELETION_API_DESIGN.md`, Flutter 연동 계약은 `_docs/EVENT_DELETION_FRONTEND_API_GUIDE.md`를 정본으로 사용
- 개인 캘린더 조회는 JWT 현재 사용자 기준 `owner_user_id = current_user.user_id` 조건으로만 조회
- 친구 캘린더 조회는 `viewer_user_id`, `friend_user_id`, 친구 관계, `friend_level_settings` 공개 조건을 모두 확인한 뒤 동일한 근무표 필드 구조로 반환
- 이벤트 기간 조회는 `start_at < end_date + 1 day` AND `end_at > start_date` 겹침 조건으로 처리
- `/api` 응답은 기본적으로 `Cache-Control: private, no-store`, `Vary: Authorization` 헤더를 내려 인증 사용자별 응답 캐시 혼선을 방지
- `GET /work-shifts` 기본 조회는 월 revision 조합의 opaque `ETag`와 `Cache-Control: private, no-cache`를 반환하며 `If-None-Match` 일치 시 304
- `GET /calendar/range`, `GET /calendar/day`, 친구 캘린더 기간 조회의 근무표도 동일한 월 캐시를 사용하지만 이벤트가 섞인 응답은 `no-store` 유지

**친구/공유 캘린더** (`/api/v1`):

- `GET /friends` - 친구 목록 조회
- `GET /friends/:friend_user_id/calendar/range?start_date=&end_date=` - 친구가 공개한 읽기 전용 캘린더 기간 조회
- `PUT /friends/:friend_user_id/settings` - 친구별 공개 레벨 및 열람 허용 설정 변경
- `DELETE /friends/:friend_user_id` - 친구 삭제
- `POST /friend-requests` - 친구 요청 보내기
- `PUT /friend-requests/:request_id/respond` - 받은 친구 요청 수락/거절
- `GET /notifications` - 알림 목록 조회 및 조회된 알림 읽음 처리
- `GET /notifications/unread-count` - 미읽음 알림 개수 조회
- `PUT /devices/current` - 인증 사용자의 현재 설치 UUID·권한·FCM target 멱등 동기화

**친구 요청/알림 응답 계약**:

- `FRIEND_REQUEST` 알림은 `payload.request_id`로 `friend_requests.request_id`와 연결되며, `actions`에 `accept`/`reject` 버튼 정보를 포함
- `PUT /friend-requests/:request_id/respond` 성공 시 `friend_requests.status`를 `ACCEPTED` 또는 `REJECTED`로 변경
- 같은 트랜잭션에서 요청 수신자에게 있던 원본 `FRIEND_REQUEST` 알림을 처리 완료 상태로 갱신
  - 수락: `notification_type=FRIEND_REQUEST_ACCEPTED`, `title=친구 요청 수락`, `actions=[]`
  - 거절: `notification_type=FRIEND_REQUEST_REJECTED`, `title=친구 요청 거절`, `actions=[]`
- 응답 `data.notification`에는 갱신된 원본 알림을 포함하므로 프론트는 알림 목록을 재조회하지 않아도 해당 카드 UI를 즉시 교체할 수 있음
- 요청자에게는 기존처럼 `FRIEND_ACCEPTED` 또는 `FRIEND_REJECTED` 새 알림을 생성

#### Swagger/OpenAPI

- **그룹·기기·개인 일정 삭제·Apple·Google·Kakao 인증 API 구현됨**: `API_DOCS_ENABLED=true`일 때 `/api-docs`와 `/api-docs/openapi.json` 노출
- **범위 제한**: 현재 OpenAPI 3.0.3 문서는 그룹 P0/P1, `PUT /devices/current`, `DELETE /events/{event_id}`, Apple 로그인 3개 endpoint, Google token 로그인 endpoint와 관련 schema를 포함하며 기존 API 전체 문서는 아직 미포함

### 3.7 로깅/모니터링

#### 로깅 도구

- **morgan**: HTTP 요청 로깅
- **위치**: `src/index.ts`

#### 로깅 레벨

- **개발 환경**: `morgan("dev")` - 상세 로그
- **프로덕션**: 원격 주소/메서드/쿼리 없는 경로/상태/응답 크기/처리시간 + `request_id`, `user_id`
- **인스턴스 식별**: 서버 시작 로그와 루트 health에 `INSTANCE_NAME`, 미설정 시 `unknown` 기록

#### 에러 로깅

- **모든 Controller/Service/전역 Handler**: 오류 객체 원문 대신 민감 객체를 직렬화하지 않는 `logError()` 사용

```typescript
catch (error) {
  logError("auth_login_failed", error, req.request_id);
  res.status(500).json({ success: false, message: "서버 오류가 발생했습니다." });
}
```

#### Structured Logging

- 애플리케이션 오류 로그는 JSON 형식으로 `context`, `request_id`, `error_name`, `error_code`, `http_status` 등 허용된 필드와 등록된 DB 오류의 고정 `error_message`를 기록
- `X-Request-ID`가 영문/숫자/`_`/`-` 1~64자이면 이어받고, 아니면 UUID 신규 생성
- 모든 HTTP access log에 `request_id`와 `user_id`를 포함한다. `user_id`는 요청 처리가 끝났을 때 `req.user`의 DB UUID를 소문자로 기록한다. 인증 전 실패·공개 라우트 등 `req.user`가 없거나 값이 UUID 형식이 아니면 `null`을 기록한다. 요청 헤더·본문·쿼리·JWT 주장 값은 이 필드의 입력으로 사용하지 않는다.
- access log는 query string, request body, Authorization, referrer를 기록하지 않음
- 오류 객체 전체와 Axios config/request/response를 로그에 전달하지 않아 비밀번호, OAuth code, Access/Refresh Token 노출 방지

#### Grafana API 요청의 사용자 UUID (ADR-0072)

- Morgan 접근 로그는 기존 `request_id=…` 뒤에 `user_id=…`를 추가한다. `event=api_http_payload`에도 JSON `user_id`를 추가한다. 둘 다 Loki가 쿼리할 때 추출하는 필드로 사용한다.
- Grafana 운영 로그의 API 요청 검색에서 사용자 ID를 입력해 조회한다. 배포 전에 기록된 접근 로그나 인증 정보가 없는 요청은 사용자 UUID 없이 표시한다. 두 이벤트는 요청 ID로 대조한다.
- 원본 JSON 이벤트를 사용자별로 조회할 때는 아래 쿼리에 환경과 UUID를 지정한다.

```logql
{environment="production"} | json | event="api_http_payload" | user_id="<사용자 UUID>"
```

#### 로깅 위치

- **요청 로그**: morgan이 자동으로 HTTP 요청/응답 로깅
- **에러 로그**: 인증/전역 오류는 `logError()` 사용
- **비즈니스 로그**: Service에서 `console.log()` 사용 (예: "카카오 로그인 성공")
- **Apple 인증 로그**: `logAppleAuthEvent()`는 provider/platform/user/action/result/error_code/duration만 기록하고 code/token/raw state·nonce/email은 기록하지 않음
- **Google 인증 로그**: `logGoogleAuthEvent()`는 request_id/action/result/error_code/duration, 성공 시 내부 user_id/is_new_user만 기록하고 ID Token/email/sub/claim은 기록하지 않음
- **Kakao 인증 로그**: `logKakaoAuthEvent()`는 request_id/action/result/error_code/duration과 내부 user_id/is_new_user만 기록하며 Access Token/email/Kakao ID/App ID/외부 응답 원문은 받지 않음

#### Stage 근무 타입 수정 5xx 본문 로그

- `src/middlewares/shiftTypePayloadLog.ts`는 Express의 `res.json()`과 `finish`, 기존 알람 필드 검증기 및 `summarizeError()`를 사용한다. `src/routes/index.ts`에서 요청 ID 설정과 본문 파싱 이후, 프로필·인증 확인 전에 `PUT /api/v1/shift-types/:shift_type_id`에 등록한다. `updateShiftType`과 공통 오류 핸들러는 활성 요청에서만 내부 오류 요약을 저장한다.
- 완료된 JSON 5xx마다 stdout에 `event=api_payload`를 한 줄 기록한다. `request_id`, `method`, `route`, `status`, `request_body`, `response_body`, `error_context`, `error_message`를 포함하며 등록된 SQLSTATE에는 `db_sqlstate`와 허용된 경우 `db_constraint`를 추가한다. 예외를 분류할 수 없으면 `error_message`는 `null`이다.
- 시작·종료 시간은 `omitted`, `null`, `empty`, `provided` 중 하나로 기록한다. 전달된 알람 값은 각 필드의 타입·범위 검증을 거친다. 응답은 `success`와 알려진 공개 오류 코드·고정 문구를 허용한다. 시간 원값, 이름·코드, 토큰, 헤더, 사용자 식별자, PostgreSQL 원문·SQL·바인딩·스택과 응답의 데이터·검증 오류 배열은 제외한다.
- 정제한 본문별 UTF-8 JSON 상한은 2 KiB다. 크기 초과나 정제·직렬화 실패 시 해당 본문은 `null`이고 `request_body_omitted` 또는 `response_body_omitted`가 `true`다. 2xx·4xx, 파싱 단계 오류, 비JSON 응답과 응답 완료 전 연결 중단은 수집 범위에서 제외한다.
- 로컬 사용 예는 `npm run build && node --test test/shiftTypePayloadLog.test.cjs`다. 이 테스트는 실제 Express 앱과 로컬 HTTP, 모의 사용자·근무 타입 서비스 및 Sequelize 오류를 사용한다.
- Stage에 적용한 뒤 실행 중인 API의 플래그를 확인하고, 승인된 테스트 계정에서 대상 PUT의 5xx 응답을 받아 `X-Request-ID`로 아래 로그를 대조한다. Stage FK 재현은 전용 테스트 데이터로 안전하게 가능한 경우에만 수행한다. 테스트용 민감 문자열의 비노출과 집계 로그량·응답 지연을 확인한 뒤 운영 적용 범위와 보존 기간을 결정한다.

Grafana Explore에서 Loki를 선택하고 요청 시각을 포함하는 범위로 조회한다.

```logql
{environment="staging"} | json | event="api_payload" | request_id="<요청 ID>"
{environment="staging"} |= "<요청 ID>"
```

첫 쿼리는 본문 이벤트를 찾고 두 번째 쿼리는 Morgan 접근 로그와 기존 오류 로그를 함께 찾는다. `request_id`는 JSON 필드이며 Loki 스트림 라벨에는 추가하지 않는다. 수집을 중단하려면 Stage 플래그를 `false`로 적용하고 API 컨테이너를 재생성한다. 이미 수집한 이벤트에는 기존 Loki 보존 정책을 적용한다.

#### HTTP 요청·응답 원본 JSON 로그 (ADR-0071)

- [`src/middlewares/rawHttpPayloadLog.ts`](../src/middlewares/rawHttpPayloadLog.ts)는 Express 요청 ID와 JSON 파서의 `verify`, `ServerResponse.end` 및 `finish`, 기존 근무 알람 검증기를 사용한다. `src/index.ts`에서 요청 ID를 만든 뒤 CORS·본문 파서·인증보다 먼저 설치한다. 기능을 켜면 완료된 `/api/v1` 요청의 메서드, 라우트 템플릿, HTTP 상태, 처리 시간, 응답 형식과 확인 가능한 바이트 수를 `event=api_http_payload`로 stdout에 출력한다. 라우트를 확인하기 전에 요청이 끝나면 `route`는 `null`일 수 있다.
- 요청은 파싱 전 UTF-8 JSON, 응답은 Express가 최종 전송한 UTF-8 JSON을 각각 최대 2 KiB까지 검증한다. 허용한 스키마와 정확히 일치하는 본문은 공백과 키 순서를 포함해 문자열로 `request_body_raw`와 `response_body_raw`에 남긴다. 추가 필드, 중복 키, 파서가 재직렬화할 때 표현이 바뀌는 값, 유효하지 않은 JSON, 압축·초과 본문과 비JSON·스트림 본문은 `null`로 기록한다. HEAD·204·205·304의 응답 본문은 `null`, 바이트 수는 `0`이다. 응답 완료 전에 연결이 끊기면 이벤트를 남기지 않는다.
- `GET/PUT /api/v1/users/me/push-preferences`는 `push_enabled`로만 구성된 PUT 요청, `push_enabled`와 서버 시각으로 구성된 성공 응답 및 허용된 고정 오류를 기록한다. `PUT /api/v1/shift-types/:shift_type_id`는 알람 필드만 포함한 요청과 허용된 고정 오류를 기록한다. 그 외 라우트는 메타데이터만 기록한다. 인증 값, 이메일·전화번호, 자유 입력, 쿼리 및 동적 경로 값은 원본 로그에 포함하지 않는다. `api_payload`, `phone_challenge_result` 및 앱 오류는 같은 요청 ID로 조회한다.
- `DELETE /api/v1/shift-types/:shift_type_id`는 해당 타입의 시간표를 참조하는 활성 근무표가 있으면 `409 IN_USE`를 반환한다. 이 분기는 `api_http_payload`에 `level=info`, `expected_conflict=IN_USE`로 기록한다. 실제 삭제 실패의 500 로그는 `level=error`다. Grafana 운영 로그의 API Payload 로그 조회 패널은 `(method!="DELETE" or route!="/api/v1/shift-types/:shift_type_id" or status!="409")` 조건으로 이 응답을 제외한다. 기존 기록은 일반 접근 로그와 Loki에서 요청 ID로 조회할 수 있다. [ADR-0073](DECISIONS.md#adr-0073--사용-중인-근무-타입의-삭제-거절을-info로-기록한다)
- [`test/rawHttpPayloadLog.test.cjs`](../test/rawHttpPayloadLog.test.cjs)는 실제 Express 앱과 모의 사용자·서비스를 사용한다. `npm run build && node --test test/rawHttpPayloadLog.test.cjs`로 원본 문자열 일치와 제외 조건을 확인한다.
- `API_RAW_PAYLOAD_LOG_ENABLED` 기본값은 `false`다. 활성화하려면 해당 API 프로세스에 `true`를 주입하고 재시작한다. Stage와 Center에서는 해당 환경의 배포 feature flag 정본을 사용한다. 수집을 중단할 때는 값을 `false`로 적용하고 API를 재생성한다. Loki에 적재된 이벤트는 대상 환경의 보존 정책을 따른다.

Grafana Explore의 Stage Loki에서 응답 `X-Request-ID`와 요청 시간대를 확인한 뒤 조회한다.

```logql
{environment="staging"} | json | event="api_http_payload" | request_id="<요청 ID>"
```

### 3.8 환경변수 표

> 로컬·테스트에서는 `.env`와 프로세스 환경을 사용합니다. Stage·Center의 boolean feature flag 7개는 `deploy/config/feature-flags.{stage,production}.env`를 Git 정본으로 사용합니다.

#### 필수 환경변수

| 변수명                | 설명                       | 예시값                                     | 환경      |
| --------------------- | -------------------------- | ------------------------------------------ | --------- |
| `DB_HOST`             | PostgreSQL 호스트          | `localhost`                                | 모든 환경 |
| `DB_PORT`             | PostgreSQL 포트            | `5432`                                     | 모든 환경 |
| `DB_NAME`             | 데이터베이스 이름          | `shift_calendar`                           | 모든 환경 |
| `DB_USER`             | 데이터베이스 사용자        | `postgres`                                 | 모든 환경 |
| `DB_PASSWORD`         | 데이터베이스 비밀번호      | `password`                                 | 모든 환경 |
| `JWT_SECRET`          | JWT Access Token 서명 키   | `your-secret-key`                          | 모든 환경 |
| `JWT_REFRESH_SECRET`  | JWT Refresh Token 서명 키  | `your-refresh-secret`                      | 모든 환경 |
| `KAKAO_CLIENT_ID`     | deprecated Web 경로 Client ID | `your-kakao-client-id`                  | 1차 관찰 기간 |
| `KAKAO_CLIENT_SECRET` | deprecated Web 경로 Client Secret | `your-kakao-client-secret`          | 1차 관찰 기간 |
| `KAKAO_REDIRECT_URI`  | deprecated Web 경로 Redirect URI | `http://localhost:3000/test/callback.html` | 1차 관찰 기간 |
| `KAKAO_APP_ID`        | 허용할 카카오 앱의 숫자형 App ID | `123456`                              | API, 환경별 상이 |
| `KAKAO_ADMIN_KEY_FILE` | Kakao Admin Key Docker secret 경로 | `/run/secrets/kakao_admin_key`       | 탈퇴 worker 활성 시 |
| `NAVER_CLIENT_ID`     | 네이버 OAuth Client ID     | `your-naver-client-id`                     | 모든 환경 |
| `NAVER_CLIENT_SECRET` | 네이버 OAuth Client Secret | `your-naver-client-secret`                 | 모든 환경 |
| `PROFILE_IMAGE_STORAGE_BUCKET` | Stage·Center 공유 프로필 이미지 S3 호환 bucket | `shiftmate-profile-images` | API, 운영 환경 공통 |
| `PROFILE_IMAGE_STORAGE_REGION` | 공유 object storage region | `ap-northeast-2` | API, 운영 환경 공통 |
| `PROFILE_IMAGE_STORAGE_PREFIX` | 공유 bucket의 객체 환경 prefix | Stage `stage`, Center `center` | API, 환경별 필수 |
| `PROFILE_IMAGE_API_BASE_URL` | 이미지 API의 공개 HTTPS origin (경로 없음) | `https://api.example.com` | production API 필수, worker 불필요 |
| `PROFILE_IMAGE_PUBLIC_BASE_URL` | 기존 S3/CDN URL의 검증·전환용 이전 base | `https://legacy.example.com` | 선택, 앱 반환 주소 아님 |

#### 선택 환경변수

| 변수명                                | 설명                                     | 기본값                         |
| ------------------------------------- | ---------------------------------------- | ------------------------------ |
| `PORT`                                | 서버 포트                                | `3000`                         |
| `NODE_ENV`                            | `development`/`test`/`production`        | `development`                  |
| `DB_SSL`                              | DB SSL 사용 여부 (`true`/`false`)        | `false`                        |
| `DB_POOL_MAX`                         | 인스턴스당 DB 최대 연결 수               | `10`                           |
| `DB_POOL_MIN`                         | 인스턴스당 DB 최소 연결 수               | `0`                            |
| `DB_POOL_ACQUIRE_MS`                  | DB 연결 획득 제한시간                    | `30000`                        |
| `DB_POOL_IDLE_MS`                     | 유휴 DB 연결 유지시간                    | `10000`                        |
| `TRUST_PROXY_HOPS`                    | 신뢰할 Nginx 프록시 hop 수               | 개발 `0`, 운영 `1`             |
| `SHUTDOWN_TIMEOUT_MS`                 | graceful shutdown 최대 대기시간          | `10000`                        |
| `CORS_ALLOWED_ORIGINS`                | 쉼표로 구분한 정확한 허용 Origin 목록    | 환경별 기본 목록               |
| `INSTANCE_NAME`                       | health/log에서 식별할 컨테이너 이름      | `unknown`                      |
| `REQUEST_BODY_LIMIT`                  | JSON/form 요청 본문 최대 크기            | `100kb`                        |
| `API_RAW_PAYLOAD_LOG_ENABLED`         | API 메타데이터 및 허용된 원본 JSON 기록   | `false`                        |
| `AUTH_RATE_LIMIT_WINDOW_MS`           | 인증 요청 제한 구간                      | `60000`                        |
| `AUTH_RATE_LIMIT_MAX`                 | 구간당 인스턴스별 인증 요청 최대 횟수    | `10`                           |
| `PROFILE_IMAGE_STORAGE_ENDPOINT`      | S3 호환 endpoint, AWS S3는 생략          | 없음                           |
| `PROFILE_IMAGE_STORAGE_FORCE_PATH_STYLE` | S3 path-style 강제 여부                | `false`                        |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | static credential이 필요한 storage 자격 증명 | workload role 사용 시 생략 |
| `WORK_SHIFT_CACHE_ENABLED`            | 월별 근무표 Redis 캐시/worker 활성화     | `false`                        |
| `REDIS_URL`                           | 비밀번호 포함 환경별 Redis 내부 URL      | 캐시 활성 시 필수              |
| `CACHE_KEY_PREFIX`                    | Stage/Center 분리 Redis key prefix       | 캐시 활성 시 필수              |
| `WORK_SHIFT_CACHE_TTL_SECONDS`        | snapshot 기본 TTL                        | `86400`                        |
| `WORK_SHIFT_CACHE_TTL_JITTER_SECONDS` | TTL 최대 jitter                          | `3600`                         |
| `WORK_SHIFT_CACHE_LOCK_MS`            | stampede 방지 lock 만료                  | `5000`                         |
| `WORK_SHIFT_CACHE_WAIT_MS`            | lock 대기 요청의 최대 재조회 시간        | `500`                          |
| `REDIS_CONNECT_TIMEOUT_MS`            | Redis 연결 제한시간                      | `500`                          |
| `REDIS_COMMAND_TIMEOUT_MS`            | Redis 명령 제한시간                      | `100`                          |
| `CACHE_OUTBOX_POLL_MS`                | worker idle polling 간격                 | `1000`                         |
| `CACHE_OUTBOX_BATCH_SIZE`             | worker 1회 claim 최대 이벤트             | `100`                          |
| `GROUP_MEMBER_LIMIT`                  | 그룹 최대 활성 멤버                      | `20`                           |
| `GROUP_INVITATION_TTL_DAYS`           | 그룹 초대 만료 일수                      | `7`                            |
| `GROUP_CALENDAR_MAX_RANGE_DAYS`       | 그룹 캘린더 양 끝 포함 최대 일수         | `100`                          |
| `API_DOCS_ENABLED`                    | `/api-docs`와 원본 OpenAPI 노출          | `false`                        |
| `API_PAYLOAD_LOG_ENABLED`              | 근무 타입 수정의 JSON 5xx 본문 로그     | `false`, Stage만 `true`       |
| `PUSH_JOB_ENQUEUE_ENABLED`            | 신규 지원 알림의 push job 생성           | `false`                        |
| `PUSH_WORKER_ENABLED`                 | Push Worker claim/전송 활성화            | `false`                        |
| `PUSH_APP_ENVIRONMENT`                | 기기·자격 증명 환경 (`STAGE`/`PROD`)     | 환경별 필수                    |
| `GOOGLE_APPLICATION_CREDENTIALS`      | read-only Firebase service account 경로  | worker 활성 시 필수            |
| `FIREBASE_PROJECT_ID`                 | 환경별 Firebase project ID               | worker 활성 시 필수            |
| `PUSH_JOB_POLL_MS`                    | worker idle polling 간격                 | `1000`                         |
| `PUSH_JOB_BATCH_SIZE`                 | 1회 claim/sendEach 최대 job              | `20`                           |
| `PUSH_JOB_LEASE_SECONDS`              | 처리 lease                               | `120`                          |
| `PUSH_MAX_ATTEMPTS`                   | 최대 provider 시도 수                    | `6`                            |
| `PUSH_JOB_TTL_SECONDS`                | job·FCM TTL                              | `3600`                         |
| `PUSH_TERMINAL_RETENTION_DAYS`        | terminal job/delivery 보관일             | `30`                           |
| `ACCOUNT_DELETION_POLL_MS`            | 탈퇴 worker 유휴·오류 후 대기(밀리초)    | `600000` (10분)                |
| `APPLE_TEAM_ID`                       | Apple Developer Team ID                  | 활성 시 필수                   |
| `APPLE_KEY_ID`                        | Sign in with Apple key ID                | 활성 시 필수                   |
| `APPLE_IOS_CLIENT_ID`                 | iOS Bundle ID                            | `com.hspark.shiftmate`         |
| `APPLE_SERVICE_ID`                    | 환경별 Android/Web Services ID           | 활성 시 필수                   |
| `APPLE_REDIRECT_URI`                  | 환경별 exact HTTPS callback              | 활성 시 필수                   |
| `APPLE_PRIVATE_KEY_PATH`              | API 전용 `.p8` mount 경로                | `/run/secrets/apple_signin.p8` |
| `APPLE_TOKEN_ENCRYPTION_KEY`          | 32바이트 base64 AES-GCM 영속 키          | 활성 시 필수                   |
| `APPLE_CHALLENGE_TTL_SECONDS`         | state/nonce challenge TTL(60~600)        | `300`                          |
| `APPLE_JWKS_CACHE_SECONDS`            | Apple JWKS cache 상한(60~86400)          | `21600`                        |
| `GOOGLE_SERVER_CLIENT_ID`             | 서버 검증 audience인 Web OAuth Client ID | 활성 시 필수                   |

#### 환경별 차이

**로컬 개발**:

```env
NODE_ENV=development
DB_SSL=false
TRUST_PROXY_HOPS=0
```

**스테이징/프로덕션(현재 비공개 실행 환경 내부 Docker PostgreSQL 16)**:

```env
NODE_ENV=production
DB_SSL=false
TRUST_PROXY_HOPS=1
CORS_ALLOWED_ORIGINS=https://shift-calendar.co.kr
INSTANCE_NAME=shiftmate-api-1
REQUEST_BODY_LIMIT=100kb
AUTH_RATE_LIMIT_WINDOW_MS=60000
AUTH_RATE_LIMIT_MAX=10
```

`DB_SSL=true`는 PostgreSQL 접속 경로에 TLS가 실제로 구성된 경우에만 사용합니다. 현재 비공개 실행 환경 내부 Docker 네트워크의 PostgreSQL 16 연결은 `DB_SSL=false`가 기준입니다.

`JWT_SECRET`/`JWT_REFRESH_SECRET` 누락, 두 값의 동일 설정, 잘못된 숫자/boolean 환경변수, `DB_SYNC=true`는 서버 시작 전에 오류로 처리합니다. API는 Apple Team/Key/Client/redirect, `.p8` 읽기, 32바이트 encryption key와 Google `GOOGLE_SERVER_CLIENT_ID` 형식을 DB 연결 전에 항상 검증합니다. 공통 `validateEnvironment()`는 worker 전용 secret을 요구하지 않으며, push worker만 Firebase project/credential을, 회원 탈퇴 worker만 Kakao Admin Key를 별도 검증합니다. 회원 탈퇴 worker는 Apple revoke 때문에 `.p8`도 검증하지만 cache/push worker는 요구하지 않습니다. 필수 환경변수 누락 로그에는 secret 값 없이 key 이름과 `ENVIRONMENT_VALIDATION_ERROR`만 기록합니다.

---

## 4. 핵심 규칙

### 네이밍 컨벤션

- **변수명**: `snake_case` (예: `user_id`, `work_date`)
- **함수명**: `camelCase` (예: `getWorkShifts`, `upsertWorkShift`)
- **파일명**: `camelCase.ts` (예: `authController.ts`, `calendarService.ts`)

### 에러 처리

- 모든 에러는 Controller에서 캐치하여 적절한 HTTP 상태 코드와 응답 포맷 반환
- Service에서 비즈니스 로직 에러는 `throw new Error("ERROR_CODE")` 형식으로 던짐
- Global Error Handler는 최종 안전망 역할

### 로깅

- 인증/전역 에러는 `logError()`로 구조화해 기록
- 비즈니스 로직 로그는 `console.log()` 사용
- 프로덕션에서는 민감 정보 로깅 금지

### 환경변수

- `.env` 파일 사용 (git에 커밋하지 않음)
- `.env.example`은 비밀값 없이 필요한 키와 안전한 예시만 기록하고 Git에 포함
- 필수 환경변수와 운영 숫자/boolean 설정은 `src/config/environment.ts`에서 서버 시작 전에 검증

### 린트/포맷

- TypeScript 사용
- 린트 규칙은 `tsconfig.json` 및 프로젝트 설정에 따름

### 테스트 원칙

- `npm test`: TypeScript build 후 월 분할, 월 말일, cache key, ETag 단위 테스트 실행
- 그룹 migration·Stage wrapper 정적 테스트는 gitignore 대상인 운영 로컬 SQL 6개가 전부 있으면 실행하고, 전부 없으면 원격 체크아웃으로 판단해 명시적으로 skip하며 일부만 존재하면 실패
- `npm run test:integration`: PostgreSQL 16과 Redis 7.4를 대상으로 cache hit, 다월 병합, 빈 달, read-only repeatable-read, 손상 schema, TTL jitter, transaction rollback, 근무 타입 무효화, stampede lock, revision fence 경합, 친구 권한 재검사, ETag 304, Redis 장애 복구, Outbox 동시 claim/retry/정리를 검증
- `test/fixtures/cacheIntegrationSchema.sql`은 통합 테스트에 필요한 정본 컬럼·제약·공개 view만 구성하는 테스트 전용 파일이며, 실행 시 대상 DB의 `public` schema를 삭제하고 재생성
- 통합 테스트는 `RUN_CACHE_INTEGRATION=true`를 스크립트가 설정하며 CI 또는 폐기 가능한 전용 DB에서만 실행하고 운영/공유 개발 DB에는 실행 금지
- PostgreSQL/Redis 연결 정보와 캐시 환경변수를 제공한 뒤 `npm run test:integration`으로 사용
- `npm run test:apple-integration`: 고정 격리 PostgreSQL 16에서 신규 사용자 transaction, atomic consume/replay 경쟁, 이메일 자동 연결 금지, refresh token 누락 rollback, 기존 authorization 재로그인, Android 고정 callback을 검증
- `test/fixtures/appleAuthMigrationBaseSchema.sql`: Apple preflight/apply/postflight/rollback 실DB 검증용 최소 schema이며 운영 DB에서 실행 금지
- `npm run test:google-integration`: 고정 격리 PostgreSQL 16에서 Google migration, 신규 사용자 transaction, 기존 사용자 profile 불변, 이메일 자동 연결 금지, subject 동시 요청 단일 사용자 생성, rollback을 검증
- `test/fixtures/googleAuthMigrationBaseSchema.sql`: Google migration·로그인 통합 테스트용 최소 schema이며 실행 시 대상 `public` schema를 재생성하므로 운영/공유 개발 DB에서 실행 금지
- `npm run test:profile-integration`: 고정 격리 PostgreSQL 16에서 profile migration/backfill/down, 완료 멱등성·transaction rollback, JSON/multipart, MIME 불일치·5MB 제한, object 저장 실패·DB 실패 정리를 검증
- `test/fixtures/profileCompletionMigrationBaseSchema.sql`: 가입 프로필 migration 전 users 기반 schema와 backfill 대상/비대상 fixture이며 운영/공유 개발 DB에서 실행 금지
- `test/eventDeletion.test.cjs`: 개인 일정 삭제의 원자적 조건부 update, `EVENT_NOT_FOUND`, UUID route와 OpenAPI 계약을 DB 연결 없이 검증

---

## 5. 데이터/도메인 개요

### 주요 엔티티

#### User (사용자)

- `user_id` (UUID, PK)
- `email`, `name`, `profile_image_url`
- `phone`: nullable unique, `000-000-0000` 또는 `000-0000-0000` 형식만 저장
- `job_type`: nullable, trim 후 1~20자 자유 문자열(기존 직종 코드 포함)
- `workplace`: nullable, trim 기준 1~100자
- `profile_image_key`: 관리 이미지 객체 key 정본. 현재 환경/소유자 namespace를 검증하고 API 응답에서 숨김.
- `profile_completed_at`: 가입 프로필 최초 완료 시각. `null`이면 `requires_profile_setup=true`
- `kakao_id`, `apple_id`, `google_id`, `naver_id` (OAuth)
- `timezone`
- `account_status`: `ACTIVE | DELETION_PENDING`
- `deletion_requested_at`: 탈퇴 접수 시각. `ACTIVE`인 동안 `null`

#### OAuthLoginChallenge / OAuthAuthorization

- `oauth_login_challenges`: Apple `state`/`nonce` SHA-256 hash, 플랫폼별 client/redirect, 5분 만료와 원자적 소비 시각. raw credential은 저장하지 않습니다.
- `oauth_authorizations`: `user_id` FK, Apple provider subject/client unique, AES-256-GCM refresh token 암호문/IV/auth tag, revoke 상태를 저장합니다.
- Apple authorization은 앱 JWT `refresh_tokens`와 수명·용도가 다르며 서로 대체하지 않습니다.

#### AccountDeletionRequest / AccountDeletionProviderTask

- `account_deletion_requests`: 사용자 탈퇴 접수, worker lease, DB/Redis purge 진행 상태를 보관하고 완료 시 `user_id`를 제거합니다.
- `account_deletion_provider_tasks`: Apple revoke와 Kakao unlink의 공급자별 멱등 상태·재시도를 보관하며 token·이메일·provider subject는 저장하지 않습니다.
- 상세 컬럼, FK 변경, 삭제 순서와 rollout은 `_docs/ACCOUNT_DELETION_SERVER_DESIGN.md`가 정본입니다.

#### OAuthLoginChallenge / OAuthAuthorization

- `oauth_login_challenges`: Apple `state`/`nonce` SHA-256 hash, 플랫폼별 client/redirect, 5분 만료와 원자적 소비 시각. raw credential은 저장하지 않습니다.
- `oauth_authorizations`: `user_id` FK, Apple provider subject/client unique, AES-256-GCM refresh token 암호문/IV/auth tag, revoke 상태를 저장합니다.
- Apple authorization은 앱 JWT `refresh_tokens`와 수명·용도가 다르며 서로 대체하지 않습니다.

#### WorkShift (근무표)

- `work_shift_id` (UUID, PK)
- `owner_user_id` (FK → users)
- `work_date` (date)
- `schedule_id` (FK → shift_type_schedules)
- `visibility_level` (항상 0)
- `(owner_user_id, work_date)`는 unique이므로 같은 날짜 재등록은 신규 row 생성이 아니라 soft-deleted row의 `deleted_at`, `deleted_by_user_id`를 `null`로 복구

#### WorkShiftMonthState / WorkShiftCacheOutbox

- `work_shift_month_states`: 사용자·월별 단조 증가 revision과 원본 최종 변경 시각
- `work_shift_cache_outbox`: 원본 변경 transaction과 함께 저장되는 월 캐시 무효화 이벤트
- 배치 저장은 같은 월을 한 번만 증가시키고 근무 타입 표시값 변경은 실제 참조 중인 월만 증가
- worker는 60초 지난 claim을 회수하고 1~60초 지수 backoff로 재시도하며 처리 완료 이벤트는 7일 보관

#### Event (개인 일정)

- `event_id` (UUID, PK)
- `owner_user_id` (FK → users)
- `title`, `memo`, `place`
- `all_day`
- `start_at`, `end_at` (timestamptz)
- `visibility_level` (DB 제약은 0 이상, 일정 생성 API 정책은 0~5)
- 삭제는 `deleted_at`, `deleted_by_user_id`를 기록하는 soft delete이며 본인·친구·그룹 조회는 삭제 row를 반환하지 않음

#### Friendship / FriendLevelSetting (친구 및 공개 설정)

- `friendships`: 수락된 친구 관계를 `user_id_a < user_id_b` 규칙으로 1건 저장
- `friend_level_settings`: `owner_user_id -> friend_user_id` 방향의 캘린더 공개 설정
- 친구 캘린더 조회 조건:
  - 친구 관계가 존재해야 함
  - `friend_level_settings.owner_user_id = 캘린더 소유자`
  - `friend_level_settings.friend_user_id = 조회자`
  - `can_view = true`
  - 개인 일정은 `friend_level >= events.visibility_level` 추가 조건 적용
- 친구에게 공개되는 데이터 조회는 DB 뷰 `v_visible_events_for_friend`, `v_visible_work_shifts_for_friend` 기준으로 수행

#### Notification (알림)

- `notification_id` (UUID, PK)
- `user_id` (FK → users): 알림 수신자
- `notification_type`: 확장 가능한 문자열 타입
- `payload`: 관련 사용자/친구 요청 ID 등 JSON 데이터
- `actions`: 프론트 버튼/이동 동작을 표현하는 JSON 배열
- 친구 요청 수신 알림은 `FRIEND_REQUEST`로 생성하고, 수락/거절 처리 후 원본 알림을 `FRIEND_REQUEST_ACCEPTED` 또는 `FRIEND_REQUEST_REJECTED`로 갱신

#### UserDevice / PushJob / PushDelivery / UserPushPreference

- `user_devices`: 환경별 설치 UUID와 로그인 사용자, Android/iOS, 권한·활성 상태, FCM target, 앱 버전, 최신 활동 시각을 관리합니다. raw target은 API 응답과 로그에 노출하지 않습니다.
- `push_jobs`: `notifications.notification_id`당 최대 1건이며 수신자와 표시/data snapshot, `LATEST_ACTIVE`, TTL, retry/lease 상태와 `preference_revision`을 저장합니다. 기존 job revision은 0이고 과거 알림은 backfill하지 않습니다.
- `user_push_preferences`: `user_id` PK/FK(CASCADE), `push_enabled` boolean, `disable_revision` integer, `updated_at`. 행 없이 ON으로 읽으며 실제 ON→OFF에만 revision이 증가합니다. 로그아웃/OS 권한/친구 공개 설정과 독립적으로 유지합니다.
- `push_deliveries`: job에서 최초 선택한 기기 1대를 고정하고 provider message ID, target SHA-256 hash, 시도/오류/전송 시각을 기록합니다.
- Stage/Production은 DB, Firebase project, credential, `PUSH_APP_ENVIRONMENT`를 모두 분리합니다.

#### ShiftTemplate (근무 템플릿)

- `template_id` (UUID, PK)
- `owner_user_id` (FK → users)
- `name`

#### ShiftTemplateVersion (템플릿 버전)

- `template_version_id` (UUID, PK)
- `template_id` (FK → shift_templates)
- `version_no`, `effective_from`

#### ShiftType (근무 타입)

- `shift_type_id` (UUID, PK)
- `template_id` (FK → shift_templates)
- `code` (예: 'D', 'E', 'N', 'OFF')
- `name`, `color`, `sort_order`
- `color` API 입력/응답 표준은 `#AARRGGBB` 문자열
- `base_color`: 농도 적용 전 기준 색상. 신규 API 요청은 불투명 `#FFRRGGBB`
- `color_intensity`: 기준 색상 농도 정수 퍼센트 `0..100`, 기본값 `100`
- `alarm_enabled`, `alarm_minutes_before`, `alarm_repeat_interval_minutes`, `alarm_repeat_count`: 버전 공통 알람 설정. 기본값은 `false`, `30`, `5`, `1`
- 최종 `color` 계산은 각 RGB 채널에 `round(255 + (base - 255) × color_intensity / 100)` 적용

#### ShiftTypeSchedule (근무 시간표)

- `schedule_id` (UUID, PK)
- `shift_type_id` (FK → shift_types)
- `template_version_id` (FK → shift_template_versions)
- `start_time`, `end_time`
- `crosses_midnight`, `duration_minutes`
- **Behavior change (2026-11-30)** `PUT /api/v1/shift-types/:id`에서 시간을 해제하면 현재 버전의 기존 시간표 행과 `schedule_id`를 보존한다. 시작·종료 시각은 `null`, 자정 넘김은 `false`, 근무 시간은 `0`으로 저장한다. 삭제 처리된 근무표도 같은 시간표를 참조할 수 있다. 기존 시간표가 없는 경우에도 시간 없는 응답을 반환한다. [ADR-0055](DECISIONS.md#adr-0055-근무-시간-해제-시-시간표-참조-보존)

#### RefreshToken (리프레시 토큰)

- `token_id` (UUID, PK)
- `user_id` (FK → users)
- `token_hash` (SHA-256 해시)
- `device_info`, `expires_at`, `revoked_at`

### DTO/요청 형식

**근무표 생성 요청**:

```typescript
{
  work_date: "2024-01-15",
  shift_type_code: "D",
  note?: string
}
```

**근무표 배치 생성 요청**:

```typescript
{
  work_shifts: [
    { work_date: "2024-01-15", shift_type_code: "D", note: string },
    { work_date: "2024-01-16", shift_type_code: "E", note: string },
  ];
}
```

**개인 일정 생성 요청**:

```typescript
{
  title: "친구 약속",
  memo?: "저녁 식사",
  place?: "서울",
  all_day: false,
  start_at: "2026-07-07T10:00:00.000Z",
  end_at: "2026-07-07T11:00:00.000Z",
  visibility_level: 1
}
```

---

## 6. 로컬 실행 방법

### Docker PostgreSQL 초기화

로컬에서 Docker PostgreSQL을 사용할 때는 `migrations/final_schema.sql`을 실행해 최종 스키마를 생성합니다.

- **파일 역할**: `AGENTS.md`에 문서화된 shift_calendar 최종 PostgreSQL DDL을 실행 가능한 SQL로 정리한 로컬 초기화용 파일
- **의존성**: PostgreSQL 16, `pgcrypto` extension, `postgres` DB 사용자 권한
- **주의**: `DROP SCHEMA IF EXISTS public CASCADE`가 포함되어 있어 기존 `public` 스키마 데이터가 모두 삭제됩니다.

```bash
docker run --name shift-calendar-postgres \
  -e POSTGRES_DB=shift_calendar \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=postgres \
  -p 5432:5432 \
  -d postgres:16

docker exec -i shift-calendar-postgres \
  psql -U postgres -d shift_calendar < migrations/final_schema.sql
```

기존 DB에 전화번호 형식 제약만 추가할 때는 `migrations/enforce_users_phone_format.sql`을 적용합니다.

- **파일 역할**: 기존 `users.phone` 컬럼에 형식 CHECK 제약과 unique 인덱스를 보강
- **의존성**: `users.phone` 값이 null 또는 `000-000-0000`/`000-0000-0000` 형식이어야 함
- **사용 예**:

```bash
psql -U postgres -d shift_calendar -f migrations/enforce_users_phone_format.sql
```

기존 DB에 가입 프로필 완료 상태와 선택 근무 정보를 추가할 때는 `_docs/PROFILE_COMPLETION_GUIDE.md`를 따릅니다.

- **범용 파일 역할**: `profile_completion_preflight.sql` → `add_profile_completion_support.sql` → `profile_completion_postflight.sql` 순서로 PostgreSQL 16 기반 schema와 조건부 backfill을 검증
- **환경별 파일 역할**: `stage_profile_completion_apply_pgadmin.sql`, `center_profile_completion_apply_pgadmin.sql`이 대상 DB명·복원 시험 백업·승인문구·권한·동시 실행 잠금·사후 건수를 한 transaction에서 검증
- **롤백**: `rollback_profile_completion_support.sql`은 별도 승인을 받아 신규 제약 2개와 컬럼 3개만 제거하며 기존 phone 데이터·제약은 유지

기존 DB에 근무 타입 색상 기준값과 농도를 추가할 때는 두 단계 SQL을 순서대로 수동 적용합니다.

기존 DB에 월별 근무표 캐시 지원 테이블을 추가할 때는 DB 백업 후 다음 expand SQL을 서버 배포 전에 수동 적용합니다.

```bash
psql -U postgres -d shift_calendar \
  -f migrations/add_work_shift_month_cache_support.sql
```

- 기존 soft-deleted 행을 포함해 사용자·월 상태를 revision 1로 백필합니다.
- 이전 서버가 신규 테이블을 참조하지 않으므로 Blue/Green 롤백과 호환됩니다.
- 캐시/worker를 중단하기 전에는 두 테이블을 삭제하지 않습니다.

#### `migrations/add_shift_type_color_metadata.sql`

- **파일 역할**: 신규 서버 배포 전에 `shift_types.base_color`, `shift_types.color_intensity` nullable 컬럼을 확장하고 사전 색상 감사 결과를 출력
- **의존성**: 기존 `shift_types.color`가 PostgreSQL `text`이며, 대상 DB 백업과 감사 결과 확인이 선행되어야 함
- **사용 예**:

```bash
psql -U postgres -d shift_calendar \
  -f migrations/add_shift_type_color_metadata.sql
```

#### `migrations/backfill_shift_type_color_metadata.sql`

- **파일 역할**: 모든 API 인스턴스를 신규 dual-read/dual-write 서버로 교체한 뒤 레거시 행을 `base_color=color`, `color_intensity=100`으로 백필하고 기본값·NOT NULL·CHECK 제약을 적용
- **의존성**: expand SQL 적용, 신규 서버 API 검증, `color`/`base_color` 형식 및 농도 사전 감사 통과
- **사용 예**:

```bash
psql -U postgres -d shift_calendar \
  -f migrations/backfill_shift_type_color_metadata.sql
```

- 두 SQL은 운영 DB에서 `migrations/final_schema.sql` 대신 사용합니다.
- 확인되지 않은 과거 색상값이 있으면 backfill SQL이 예외로 중단되며 임의 변환하지 않습니다.
- 색상 메타데이터는 조회 필터·정렬·조인 조건이 아니므로 별도 인덱스를 만들지 않습니다.

### 필수 환경변수

`.env` 파일 생성:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=shift_calendar
DB_USER=postgres
DB_PASSWORD=postgres
DB_SSL=false
JWT_SECRET=your-jwt-secret
JWT_REFRESH_SECRET=your-refresh-secret
KAKAO_CLIENT_ID=your-kakao-client-id
KAKAO_CLIENT_SECRET=your-kakao-client-secret
KAKAO_REDIRECT_URI=http://localhost:3000/test/callback.html
KAKAO_APP_ID=123456
KAKAO_ADMIN_KEY_FILE=/run/secrets/kakao_admin_key
GOOGLE_SERVER_CLIENT_ID=replace-with-web-oauth-client-id.apps.googleusercontent.com
NODE_ENV=development
TRUST_PROXY_HOPS=0
```

### 실행 커맨드

```bash
# 개발 모드 (nodemon)
npm run dev

# 빌드
npm run build

# 프로덕션 실행
npm start

# Push Worker (빌드 후)
npm run start:push-worker

# Push Worker readiness (메시지 미전송)
node dist/workers/pushWorker.js --healthcheck
```

개발 실행은 `ts-node/register`를 사용하므로 `tsconfig.json`의 `ts-node.files=true`가 `src/types/express.d.ts` 로딩을 보장합니다.

### Stage 자원을 사용하는 로컬 API 디버깅 원칙

- `npm run dev:stage`: Git에서 제외된 `.env.stage.local`을 읽고 SSH 터널 연결 성공 후 nodemon으로 로컬 API를 실행한다. 기존 수동 터널이 같은 로컬 포트를 사용하면 먼저 종료한다. Ctrl+C/SIGTERM/nodemon 종료 시 이 명령이 만든 터널을 정리하며, 터널 유실을 감지하면 로컬 서버에도 종료 신호를 보낸다.
- `scripts/dev-stage.cjs` 역할: SSH control socket과 nodemon의 수명주기 관리. 의존성: `--env-file`을 지원하는 Node.js, OpenSSH, 설치된 nodemon/ts-node. 사용 예: `npm run dev:stage`. DB schema·배포·실제 서버 설정은 변경하지 않는다.
- 추가 설정: `STAGE_SSH_HOST`, `STAGE_SSH_USER`, `STAGE_SSH_KEY_PATH` 필수. `STAGE_SSH_PORT` 기본 22, `STAGE_DB_HOST` 기본 127.0.0.1, `STAGE_DB_PORT` 기본 5433. `DB_HOST=127.0.0.1`과 숫자 `DB_PORT`는 로컬 터널 입구이며 `STAGE_DB_*`는 SSH 서버가 연결할 DB 목적지다. 실제 접속 주소·키 경로는 `.env.stage.local`에만 둔다.
- VS Code에서 사용할 때 로컬 `.vscode/launch.json`은 npm의 `run dev:stage`, `autoAttachChildProcesses=true`, `killBehavior=polite`로 구성할 수 있다. `.vscode/`는 Git 제외 대상으로 유지한다.
- Stage DB를 사용하는 로컬 API도 시작 시 `PHONE_AUTH_FIREBASE_PROJECT_ID`와 `PHONE_VERIFICATION_HMAC_KEY_FILE`을 검사한다. `.env.stage.local`에 Stage 프로젝트 ID와 읽을 수 있는 로컬 Stage HMAC 키 파일 경로를 설정한다. ADC 파일을 사용한다면 `GOOGLE_APPLICATION_CREDENTIALS`에도 로컬 경로를 설정한다. 같은 DB를 쓰는 인스턴스끼리 Stage HMAC 키 집합을 공유해야 기존 인증 증명과 이벤트 재사용 차단이 호환된다. [번호 인증 설정과 키 회전](FIREBASE_PHONE_AUTH_SERVER_GUIDE.md#설정migration키-회전)
- nodemon에서 `server_start_failed`가 보이면 `environment_variable`에 기록된 설정을 확인한다. `.env.stage.local`을 수정한 뒤 VS Code 디버그 구성을 종료하고 다시 시작해 새 환경변수를 로드한다. `/health`와 `/api/v1/health/ready`의 HTTP 200으로 로컬 API와 Stage DB 연결을 각각 확인한다.

- 개발 PC에서 Stage PostgreSQL·Redis를 확인할 때는 외부 포트를 공개하지 않고 SSH local forwarding을 사용합니다.
- 기존 `.env`를 덮어쓰지 않고 gitignore 대상인 `.env.stage.local`에 터널의 `127.0.0.1` 포트와 Stage 접속 정보를 둔 뒤 `node --env-file=.env.stage.local -r ts-node/register src/index.ts`로 API만 실행합니다.
- Redis key 충돌을 막기 위해 `CACHE_KEY_PREFIX=shiftmate:stage-local:<개발자>`처럼 실제 Stage의 `shiftmate:stage`와 다른 prefix를 사용합니다.
- 로컬 API의 POST/PUT/DELETE는 실제 Stage DB를 변경할 수 있으므로 읽기 전용 DB 계정과 기존 Stage access token을 우선 사용합니다.
- **Stage DB를 바라보는 로컬 환경에서는 cache worker를 실행하지 않습니다.** 로컬 worker가 Stage Outbox를 claim하고 로컬 prefix만 무효화한 뒤 처리 완료로 표시하면 실제 Stage cache 무효화 이벤트가 유실될 수 있습니다.
- 컨테이너 IP 기반 SSH 터널은 Stage 컨테이너 재생성 후 IP를 다시 확인해야 합니다.

### Express Docker 이미지

#### 파일 역할

- **`Dockerfile`**: Node 22 Debian slim 멀티 스테이지 빌드로 TypeScript를 `dist/`에 컴파일하고, 최종 이미지에는 운영 의존성과 `dist/`만 포함
- **`.dockerignore`**: `.env*`, Git 메타데이터, 로컬 `node_modules`, `dist`, 문서, migration, 개발 테스트 파일을 빌드 컨텍스트에서 제외

#### 의존성

- Docker Buildx
- Intel N100 대상 플랫폼 `linux/amd64`
- 런타임 환경변수 파일
- 컨테이너에서 접근 가능한 PostgreSQL 주소

#### 사용 예

```bash
docker buildx build \
  --platform linux/amd64 \
  --load \
  -t shiftmate-api:1.0.0 \
  .

docker run --rm \
  --platform linux/amd64 \
  --name shiftmate-test \
  --env-file .env \
  -e INSTANCE_NAME=local-test \
  -p 3000:3000 \
  shiftmate-api:1.0.0

curl --fail http://127.0.0.1:3000/health
```

- `.env`의 `DB_HOST=localhost` 또는 `127.0.0.1`은 컨테이너 자신을 가리킵니다.
- Docker Desktop에서 호스트 PostgreSQL을 사용할 때는 `-e DB_HOST=host.docker.internal`을 추가합니다.
- 비공개 실행 환경에서는 PostgreSQL 컨테이너 서비스명 또는 실제 DB 주소를 사용합니다.
- 운영 실행에서는 `.env`의 `NODE_ENV=production`을 확인합니다. `--env-file` 값은 이미지의 기본 `NODE_ENV=production`보다 우선합니다.
- 최종 컨테이너는 `node` 사용자(UID/GID 1000), `node dist/index.js`, `STOPSIGNAL SIGTERM`으로 실행됩니다.
- Docker 내장 health check는 `PORT`의 루트 `/health`를 호출합니다.
- migration은 이미지에 포함하거나 컨테이너 시작 시 실행하지 않습니다.

### 공개 저장소 배포 경계

- **배포 저장소**: `hspark-1/shift_calendar_server-deploy`의 `main`
- **파일 역할**:
  - `.github/workflows/validate-main.yml`: main PR에서 build·단위/정적 계약, launcher/deploy Bash, sudoers, YAML과 문서 동기화를 검증하는 branch protection 필수 check
  - `.github/workflows/deploy-production.yml`: main push 자동 실행과 수동 재실행, unit/cache/push/회원 탈퇴/Apple/Google auth integration 검증, `linux/amd64` 이미지 빌드·GHCR push, self-hosted exact checkout과 launcher 호출
  - `.github/workflows/rollback-production.yml`: 기존 commit SHA 이미지를 Stage와 Center에 함께 재배포
  - `deploy/compose.production.yaml`: Blue/Green API 6개, cache/Push/회원 탈퇴 worker 각 2개, singleton Redis, Firebase secret과 API·탈퇴 worker용 Apple secret을 정의하며 main 배포마다 `/opt/shiftmate/compose.yaml`로 검증·원자 동기화되는 Center base Compose 정본
  - `deploy/compose.stage.yaml`: Stage API 3201, Redis, cache/Push/회원 탈퇴 worker, Firebase secret과 API·탈퇴 worker용 Apple secret을 정의하며 main 배포마다 `/opt/shiftmate-stage/compose.yaml`로 검증·원자 동기화되는 Stage base Compose 정본
  - `deploy/config/feature-flags.production.env`, `feature-flags.stage.env`는 비밀값 없는 7개 boolean flag의 환경별 Git 정본입니다. `deploy/shiftmate-deploy-launcher`, `deploy/shiftmate-deploy`와 두 Compose에 의존하며 main 배포마다 각 홈서버 project의 `feature-flags.env`로 검증·원자 동기화됩니다. 본문 로그의 초기 설정은 Stage `true`, Center `false`입니다.
  - `deploy/stage.deploy.env.example`: 홈서버 Stage API/cache worker/push worker/회원 탈퇴 worker/Redis 서비스명과 외부 health URL의 root 전용 설정 예시
  - `deploy/shiftmate-deploy`: 하나의 이미지 digest를 Stage API/세 worker에 먼저 적용한 뒤 Center 비활성 색상 API/세 worker에 배포하고, 전체 health 검사·Nginx 전환·통합 실패 복원 수행
  - `deploy/shiftmate-bootstrap`: 기존 운영 구성을 Blue/Green으로 전환하는 최초 1회용 스크립트
  - `deploy/nginx/shiftmate-upstream-{blue,green}.conf`: Center Blue/Green 포트를 `shiftmate_center_api_cluster`로 정의
  - `deploy/nginx/shiftmate-stage-upstream.conf`: 기존 Stage 3201을 `shiftmate_stage_api_cluster`로 정의하는 고정 snippet
  - `deploy/shiftmate-deploy-launcher`: root trust anchor. self-hosted exact checkout의 repository/workspace/commit/image SHA와 배포 엔진·두 base Compose·두 feature flag config의 tree mode/blob을 검증하고 root 임시 번들로 실행
  - `deploy/sudoers/github-runner-shiftmate`: `github-runner`가 root 소유 launcher만 비밀번호 없이 호출하도록 허용하며 저장소 스크립트 직접 sudo는 금지
  - `DEPLOY_README.md`: 저장소 루트에서 바로 확인하는 홈서버 CI/CD 실행 가이드로, 정본 `_docs/CI_CD_DEPLOYMENT_GUIDE.md`와 동일한 절차 유지
  - `_docs/CI_CD_DEPLOYMENT_GUIDE.md`: 홈서버 사전 구성, runner 설치, 최초 배포, 롤백 및 장애 대응 절차
- **의존성**: Private GitHub 저장소, GHCR, `shiftmate-production` label의 전용 self-hosted runner, Docker Compose, Nginx, 기존 운영 `.env`와 외부 Docker 네트워크, Stage 3201 서비스 및 실제 HTTPS health URL
- **캐시 배포 의존성**: Center/Stage 별도 Redis, Stage API/worker/Redis 서비스명, 환경별 `REDIS_URL`/`CACHE_KEY_PREFIX`, 사전 expand migration
- **Push 배포 의존성**: 환경별 Firebase project/service account, `/opt/shiftmate{,-stage}/secrets` root:root 700과 그 아래 `firebase.json` root:root 444, Stage Push Worker 서비스, push expand migration, 최초 비활성인 enqueue/worker flag
- **Apple 배포 의존성**: Apple add-only migration을 먼저 적용하고 Services ID/redirect/encryption key와 `apple_signin.p8`(`root:root 0444`)을 Stage/Center에 준비한 뒤 배포
- **사용 예**: 환경별 feature flag config를 변경한 commit을 main에 반영해 자동 배포를 시작합니다. self-hosted job은 같은 SHA를 checkout하고 launcher 검증 후 해당 commit의 배포 엔진, 두 base Compose와 두 flag config를 함께 적용합니다.
- **문서 동기화 규칙**: 배포 절차 변경 시 `DEPLOY_README.md`와 `_docs/CI_CD_DEPLOYMENT_GUIDE.md`를 함께 갱신하고 내용 일치를 검사
- **원칙**: 배포·롤백은 동일한 `shiftmate-deploy` 경로를 사용하고 Stage API/세 worker와 Center API 3개/세 worker는 같은 불변 GHCR digest를 실행하며 DB migration은 자동 실행하지 않음
- **Stage 복구 원칙**: 기존 Stage readiness 실패는 컨테이너 상태·최근 로그를 남기는 진단 신호이며 새 이미지 적용을 차단하지 않음. 새 Stage API readiness와 세 worker health는 적용 후 필수 gate로 유지하고 실패 시 이전 override를 복원
- **Compose profile 검증**: Center API 6개와 worker 6개는 모두 `blue` 또는 `green` profile에 속하므로 전체 구성 검사에는 두 profile을 명시
- **Runner 권한 계약**: sudoers는 `/usr/local/sbin/shiftmate-deploy-launcher`만 허용. launcher는 고정 repository/actor/workspace, exact source SHA, 배포 엔진·두 Compose·두 flag config의 Git tree mode/blob과 불변 GHCR commit 이미지를 거부 우선 방식으로 검증하고 root 임시 번들만 실행
- **배포 config 적용 계약** — main의 `deploy/compose.{production,stage}.yaml`과 `deploy/config/feature-flags.{production,stage}.env`를 root 소유 홈서버 Compose/`feature-flags.env`로 검증 후 원자 동기화합니다. flag config는 정확한 7개 key와 `true|false`만 허용하며, 탈퇴 API 활성·worker 비활성 조합은 거절합니다. 새 플래그는 비공개 `deploy/shiftmate-deploy`의 키 검사·중복 제거와 함께 반영해야 합니다. 최초 전환 시 `.env`의 동일 key line을 값 노출 없이 자동 제거하며, 전체 배포 실패 시 두 Compose·두 flag config·정리 전 `.env`를 함께 복원합니다. `.deploy.env`, secret 값과 DB는 자동 변경하지 않습니다.
- **Stage image 적용 계약**: 자동 동기화된 Stage base Compose에 root 관리 `compose.deploy.yaml`을 합성해 API/cache worker/push worker/회원 탈퇴 worker image만 불변 digest로 덮어씀
- **Firebase secret 계약**: service account JSON은 Git·이미지·`.env`에서 제외하고 Compose project의 `./secrets/firebase.json`을 Push Worker의 `/run/secrets/firebase.json`에만 read-only file bind mount하며 `/dev/null` fallback을 허용하지 않음. image는 non-root `node`로 실행되므로 호스트 secret 디렉터리 `0700`으로 탐색을 제한하고 파일은 container가 읽을 수 있는 `0444`로 고정
- **Apple secret 계약**: base Compose가 `.p8`을 API와 회원 탈퇴 worker의 `/run/secrets/apple_signin.p8`에 항상 mount합니다. cache/push worker에는 mount하지 않으며 AES key는 환경별 `.env` secret으로 관리합니다.
- **Google 설정 계약**: 서버에는 API key나 client secret을 두지 않고 `GOOGLE_SERVER_CLIENT_ID`에 Web OAuth Client ID를 필수 설정하며 iOS/Android client ID는 Flutter 플랫폼 설정에 사용합니다.
- **Nginx 라우팅 계약**: 운영 proxy는 `shiftmate_center_api_cluster`, Stage proxy는 `shiftmate_stage_api_cluster`만 참조하며 배포 스크립트는 Center active upstream만 교체하고 Stage 고정 upstream은 변경하지 않음
- 공개 저장소는 애플리케이션 코드, 범용 migration, 테스트와 API 계약만 관리합니다.
- 환경별 Compose, workflow, 호스트 경로, runner, upstream, secret 위치와 실제 인프라 식별자는 별도 비공개 구성에서 관리합니다.
- DB migration은 자동 실행하지 않고 백업과 대상 확인 후 개발자가 수동 실행합니다.

### DB 변경

- `migrations/` SQL은 개발자가 대상 DB와 롤백 방법을 확인한 뒤 직접 1회 실행
- 실행 전 DB 백업 필수
- 실행 파일, 목적, 결과, 테스트, 롤백 명령을 `WORKLOG.md`에 기록
- API 서버 시작 명령에는 DB 변경 명령을 포함하지 않음

### Swagger/Postman

- **Swagger**: `API_DOCS_ENABLED=true`일 때 그룹·기기·개인 일정 삭제·Apple·Google·Kakao·가입 프로필 API `/api-docs`, `/api-docs/openapi.json` 노출. 기존 API 전체 문서는 아직 미포함
- **가입 프로필 서버 가이드**: `_docs/PROFILE_COMPLETION_GUIDE.md`
- **Apple 로그인 서버 가이드**: `_docs/APPLE_SIGN_IN_SERVER_GUIDE.md`
- **Google 로그인 서버 가이드**: `_docs/GOOGLE_SIGN_IN_SERVER_GUIDE.md`
  - **파일 역할**: Google Cloud OAuth client 발급, 서버 환경변수, DB migration, 단계 활성화, E2E·롤백 절차를 운영자와 Flutter 개발자에게 제공
  - **의존성**: `POST /api/v1/auth/google/token`, Google Web/iOS/Android OAuth client, `users.google_id` add-only migration
  - **사용 예**: Stage 활성화 전 OAuth client와 `GOOGLE_SERVER_CLIENT_ID`를 준비하고 migration·실기기 검증 순서를 확인할 때 사용
- **Flutter 그룹 연동 가이드**: `_docs/GROUP_FRONTEND_API_GUIDE.md`
- **근무 타입 색상 API 가이드**: `_docs/SHIFT_TYPE_COLOR_API_GUIDE.md`
  - **파일 역할**: Flutter 프론트팀에 `color`, `base_color`, `color_intensity` 요청/응답, 레거시 fallback, 오류 코드, 미리보기 계산 및 연동 체크리스트 제공
  - **의존성**: 서버의 `GET/POST/PUT /shift-types` 계약과 `shift_types` 색상 메타데이터 migration
  - **사용 예**: 근무 타입 API 모델·요청 모델·색상 선택 화면을 구현하거나 연동 테스트할 때 기준 문서로 사용
- **테스트 페이지**:
  - `http://localhost:3000/test/kakao-login.html` (카카오 로그인 테스트)
  - `http://localhost:3000/test/naver-login.html` (네이버 로그인 테스트)
- **기존 수동 배포 가이드**: `_docs/DEPLOYMENT_GUIDE.md` 참고
- **GitHub Blue/Green 자동 배포 가이드**: `_docs/CI_CD_DEPLOYMENT_GUIDE.md` 참고

### API 엔드포인트

- **Base URL**: `http://localhost:3000/api/v1`
- **기존 호환 Health Check**: `GET /api/v1/health`
- **Liveness**: `GET /api/v1/health/live` - Express 프로세스 생존 확인
- **Readiness**: `GET /api/v1/health/ready` - PostgreSQL `SELECT 1`까지 성공해야 200, 실패 시 503
- **컨테이너 식별 Health Check**: `GET /health` - `{ "status": "ok", "instance": "<INSTANCE_NAME>" }`
- **사용자 검색**: `GET /users/search?query={email_or_phone}` (인증 필요)
  - 이메일 형식이면 `users.email`에서 검색
  - 전화번호 형식이면 `users.phone`에서 검색
  - 전화번호 검색어는 10~11자리 숫자 또는 `000-000-0000`/`000-0000-0000` 형식을 서버에서 저장 형식으로 정규화
  - 이메일/전화번호 형식이 아니면 `INVALID_QUERY`로 거절
  - 현재 DB 스키마상 `users.email`, `users.phone`은 unique이므로 검색 결과는 최대 1명

---

## 7. 자주 발생하는 함정/주의사항

### 1. DB 스키마 변경

- **주의**: 뷰가 의존하는 컬럼 변경 시 `alter`가 실패할 수 있음
- **해결**: 백업 후 개발자가 수동 DDL을 1회 실행하고 `WORKLOG.md`에 결과 기록
- **금지**: API 인스턴스 시작 시 migration/`sequelize.sync()` 실행

### 2. 트랜잭션 롤백

- 트랜잭션 사용 시 `try-catch`에서 반드시 `rollback()` 호출
- `is_committed` 플래그로 중복 롤백 방지

### 3. Validation 에러 처리

- `express-validator` 사용 시 Controller에서 `validationResult(req)` 확인 필수
- 에러 응답은 일관된 포맷 유지

### 4. 인증 미들웨어

- `req.user`는 `authMiddleware`에서만 주입됨
- 인증이 필요한 라우트는 반드시 `authMiddleware` 적용

### 5. Refresh Token 관리

- Refresh Token은 DB에 해시값으로 저장 (원본 저장 금지)
- Token마다 무작위 `jti` 포함
- Token Rotation은 row lock과 단일 트랜잭션으로 처리

### 6. 환경변수

- `JWT_SECRET`과 `JWT_REFRESH_SECRET`은 반드시 다른 값 사용
- `DB_SYNC=true`는 모든 환경에서 시작 거부
- 3개 인스턴스의 DB 최대 연결 수는 `3 × DB_POOL_MAX`로 계산

### 7. 다중 인스턴스 동시성

- 사용자 기본 템플릿 생성은 사용자별 PostgreSQL advisory transaction lock으로 직렬화
- 반대 방향을 포함한 친구 요청 생성은 정렬된 사용자 쌍 advisory transaction lock으로 직렬화
- 친구 요청 수락/거절은 `friend_requests` row lock으로 직렬화

### 8. 프록시 및 종료

- 운영 컨테이너 포트는 외부 공개하지 않고 Nginx만 접근할 수 있게 제한
- Express는 컨테이너 외부 Nginx 연결을 위해 `0.0.0.0:${PORT}`에 listen
- Nginx 1단 구성은 `TRUST_PROXY_HOPS=1` 사용
- `SIGTERM`/`SIGINT` 수신 시 HTTP 신규 연결을 중단하고 기존 요청 완료 후 Sequelize pool 종료
- OAuth 수동 테스트 페이지와 CSP 비활성화는 개발 환경에서만 사용

### 9. 운영 요청 보안

- `helmet` 적용
- JSON/form 본문은 `REQUEST_BODY_LIMIT`로 제한하며 초과 시 413
- 입력 검증 규칙은 각 route의 `express-validator`로 정의
- 인증 route는 `validateRequestMiddleware`가 Controller 진입 전에 validation 오류를 차단하고 입력 원문 없는 공통 400 응답 반환
- 운영 5xx 응답은 내부 오류 메시지와 stack을 노출하지 않음
- 로그인/회원가입/OAuth/토큰 갱신은 IP 기준 `AUTH_RATE_LIMIT_*` 제한 적용
- Express 제한은 인스턴스별이므로 3개 인스턴스 전체 공통 제한은 Nginx `limit_req`에서 추가
- 비밀번호, Authorization/OAuth code, Access/Refresh Token은 로그 필드로 기록하지 않음

### 10. 월별 근무표 캐시

- Redis는 외부 포트를 공개하지 않고 Stage와 Center가 서로 다른 인스턴스와 key prefix를 사용
- Redis snapshot 오류·timeout·연결 실패는 API 오류로 바꾸지 않고 PostgreSQL fallback
- Redis eviction은 `volatile-lru`를 사용해 TTL 없는 revision fence를 snapshot보다 우선 보존
- readiness HTTP 상태는 PostgreSQL 기준이며 응답 `cache` 필드로 `ready/degraded/disabled`를 구분
- Redis snapshot은 인증과 날짜 validation을 통과한 근무표 조회에서만 생성되며 `401`/`400` 응답은 생성하지 않음
- 본인과 친구 조회는 조회자별 key가 아니라 소유자·월 key를 공유하므로 요청마다 `DBSIZE`가 증가하지 않음
- cache worker가 unhealthy이거나 미처리 Outbox가 증가하면 캐시 flag를 끄고 DB 조회로 즉시 전환
- Stage DB를 공유하는 로컬 디버깅에서는 worker를 실행하지 않고 별도 cache prefix를 사용

### 11. 그룹 기능과 캘린더 aggregate

```text
P0/P1 그룹 요청
  → groupRoutes (authMiddleware + express-validator)
  → groupController (공통 success/error wrapper, 안전한 구조화 로그)
  → groupService (Sequelize transaction + group row 선잠금)
  → Group / GroupMember / GroupInvitation / Notification / PostgreSQL view
```

- 그룹은 별도 캘린더·일정·근무를 소유하지 않습니다. `group_members`는 구성과 역할만 나타냅니다.
- 그룹 가입은 친구 관계나 `friend_level_settings`를 만들거나 변경하지 않습니다.
- 본인 캘린더는 `SELF`, 다른 활성 멤버는 소유자→조회자 `can_view=false`일 때만 `DENIED`, 나머지는 `VISIBLE`입니다. 친구 관계/설정이 없어도 그룹 근무표를 열람합니다.
- `VISIBLE` 타인 이벤트는 기존 친구 관계·`can_view=true AND is_private=false AND friend_level >= visibility_level`, 근무는 활성 멤버십과 명시적 차단 조건으로 조회합니다.
- `DENIED` 멤버는 응답에 남지만 그 멤버의 row와 숨겨진 개수는 반환하지 않습니다.
- 그룹 캘린더는 멤버/접근 상태, visible work shifts, visible events를 최대 3개 set-based query로 조회합니다.
- owner별 월 Redis v1은 그룹 aggregate에서 사용하지 않습니다. Stage 측정으로 병목이 확인될 때만 multi-owner cache를 별도 설계합니다.
- 모든 기존 그룹 쓰기는 group row를 먼저 `FOR UPDATE`로 잠근 뒤 멤버 제한·역할·초대 상태를 재확인합니다.
- 비멤버와 삭제 그룹은 모두 `404 GROUP_NOT_FOUND`, 활성 멤버의 역할 부족만 `403 GROUP_PERMISSION_DENIED`입니다.
- `groups.updated_at`은 그룹 정보·가입·제거·나가기·역할·소유권 변경 시 갱신하고 초대 생성·취소만으로는 변경하지 않습니다.
- **Behavior change (2026-12-04)**: 취소된 초대의 수락/거절은 활성 그룹과 수신자 확인 후 기존 `409 GROUP_INVITATION_ALREADY_PROCESSED`를 유지하고 `취소된 그룹 초대입니다.`를 반환합니다. 회원 가입·결과 알림 생성은 수행하지 않습니다. 취소 transaction에서 이미 원본 알림의 상태·버튼을 갱신합니다. 앱은 받은 초대·알림 목록을 갱신하고 가입 화면으로 이동하지 않습니다.
- `group_api` 구조화 로그에서 controller가 처리하는 등록된 도메인 4xx는 `level=info`, `result=denied`, 예상하지 못한 오류(500)는 `level=error`, `result=error`로 기록합니다. `http_status`, `error_code`, 고정 공개 `error_message`, 검증된 경로의 `invitation_id`를 추가하며 확인된 그룹 ID만 기록합니다. DB 원문/토큰/입력 본문을 기록하지 않습니다. [ADR-0062](DECISIONS.md#adr-0062-그룹-초대-상태-충돌은-서버-장애와-분리한다)

#### 그룹 파일 역할·의존성·사용 예

- **`migrations/add_group_feature.sql`**
  - 역할: 기존 DB에 그룹 3개 테이블을 추가하고 preflight/postflight 감사를 출력하는 expand migration
  - 의존성: PostgreSQL 16, 기존 `users`, `pgcrypto`
  - 사용 예: DB 백업 후 `psql ... -f migrations/add_group_feature.sql`
- **`migrations/rollback_group_feature.sql`**
  - 역할: 데이터 건수를 출력하고 명시적 승인 변수 뒤에만 그룹 테이블을 역순 삭제
  - 의존성: 그룹 데이터 폐기 별도 승인과 DB 백업
  - 사용 예: `psql ... -v confirm_group_feature_drop=true -f migrations/rollback_group_feature.sql`
- **`migrations/stage_group_feature_preflight.sql`**
  - 역할: 기존 Stage DB 식별, PostgreSQL 16/write 가능 상태, 권한, 그룹 API 기반 relation·컬럼, 부분 적용·index 이름 충돌을 read-only 감사
  - 의존성: 실제 Stage DB 이름을 전달하는 `expected_database` psql 변수
  - 사용 예: 백업 전에 단독 실행하고 감사 출력을 보관
- **`migrations/stage_apply_group_feature.sql`**
  - 역할: Stage 승인·백업 식별자·정본 checksum과 advisory lock을 확인하고 preflight → `add_group_feature.sql` → strict postflight 실행
  - 의존성: 세 필수 psql 변수와 승인된 `add_group_feature.sql` SHA-256
  - 사용 예: Stage 백업/복원 확인 뒤 개발자가 1회 수동 실행
- **`migrations/stage_group_feature_postflight.sql`**
  - 역할: 27개 컬럼, 20개 제약, 11개 index와 partial/unique 속성, 필수 COMMENT, 선택적 초기 데이터 0건을 예외 기반으로 판정
  - 의존성: 적용 완료된 그룹 3개 테이블과 `expected_database`
  - 사용 예: apply wrapper 내부 자동 실행 또는 사후 read-only 재감사
- **`migrations/pgadmin_stage_add_group_feature.sql`**
  - 역할: psql meta-command 없이 Stage preflight, public schema 그룹 DDL, strict postflight를 단일 transaction으로 실행하는 pgAdmin Query Tool 전용 SQL
  - 의존성: 파일 상단에 입력하는 실제 Stage DB 이름, 복원 가능한 백업 식별자, 확인 문자열
  - 사용 예: 세 설정값을 변경하고 pgAdmin에서 전체 파일을 Execute(F5)
- **`migrations/pgadmin_center_add_group_feature.sql`**
  - 역할: Stage에서 검증한 동일 그룹 DDL을 Center 전용 DB명·백업 파일명·확인 문자열·advisory lock으로 보호하고 strict postflight 뒤에만 commit하는 pgAdmin Query Tool 전용 SQL
  - 의존성: PostgreSQL 16 Center primary/write 연결, 고정 DB명 `shiftmate_center`, 별도 복원 검증을 마친 pgAdmin Custom/`pg_dump -Fc` 백업 파일
  - 사용 예: `SELECT current_database();` 결과가 `shiftmate_center`인지 확인하고 백업 파일명 placeholder만 변경한 뒤 부분 선택 없이 Execute(F5)
- **`src/models/Group.ts`, `GroupMember.ts`, `GroupInvitation.ts`**
  - 역할: 최종 DDL의 그룹·멤버십 이력·초대 상태 Sequelize 매핑
  - 의존성: `src/config/database.ts`, 기존 `users`
  - 사용 예: `groupService` transaction에서 row lock·create/update
- **`src/types/group.ts`**
  - 역할: GroupSummary/Detail/Invitation/CalendarRange 공통 응답 타입
  - 의존성: 그룹 역할·초대 상태 union type
  - 사용 예: 서비스 반환 타입과 Flutter/OpenAPI 계약 대조
- **`src/utils/calendarSerialization.ts`**
  - 역할: DB date/time과 `#AARRGGBB`, UTC ISO 직렬화
  - 의존성: 없음
  - 사용 예: 개인/그룹 근무표가 같은 표시 형식을 사용
- **`src/services/groupService.ts`**
  - 역할: 그룹 transaction, 권한, 초대·알림, 3-query 캘린더 aggregate
  - 의존성: Sequelize 모델, 기존 visibility view, 환경변수
  - 사용 예: Controller 외부에서 actor ID와 검증된 DTO를 전달
- **`src/controllers/groupController.ts`, `src/routes/groupRoutes.ts`**
  - 역할: JWT actor, express-validator, HTTP wrapper/error code와 P0/P1 path
  - 의존성: `authMiddleware`, `groupService`
  - 사용 예: `/api/v1/groups`, `/api/v1/group-invitations/*`
- **`src/openapi.ts`, `src/openapi/groupOpenApi.json`**
  - 역할: `API_DOCS_ENABLED=true`일 때 그룹 OpenAPI 3.0.3 JSON과 Swagger UI 노출
  - 의존성: `swagger-ui-express`
  - 사용 예: Local/Stage `/api-docs`, `/api-docs/openapi.json`
- **`test/groupService.test.cjs`, `test/groupIntegration.test.cjs`**
  - 역할: 순수 규칙·OpenAPI·migration 정적 계약과 PostgreSQL 16 동시성/공개 회귀 검증
  - 의존성: build된 `dist`, 통합 테스트는 격리 PostgreSQL
  - 사용 예: `npm test`, `npm run test:group-integration`
- **`test/fixtures/groupDebug.compose.yml`**
  - 역할: 그룹 통합 테스트와 DebugMCP 검증 전용 PostgreSQL 16을 `127.0.0.1:55432`에 tmpfs로 기동
  - 의존성: Docker Compose, 고정 DB `shift_calendar_group_debug`, 로컬 전용 자격증명
  - 사용 예: `npm run debug:group-db:up`으로 기동하고 검증 후 `npm run debug:group-db:down`으로 제거
- **`_docs/GROUP_RUNTIME_VERIFICATION_CHECKLIST.md`**
  - 역할: migration, P0/P1 HTTP, transaction/lock, 공개 ACL, 3-query aggregate, 알림·로그·롤백의 실제 실행 판정과 디버거 시나리오
  - 의존성: 격리 PostgreSQL 16, VS Code/DebugMCP, 그룹 integration fixture
  - 사용 예: Local 증거와 Stage 증거를 분리해 항목별 `[x]` 및 실행 기록을 남김
- **`_docs/GROUP_FRONTEND_API_GUIDE.md`**
  - 역할: Flutter 프론트팀에 그룹 P0/P1 요청·응답 DTO, 화면별 호출 흐름, `owner_user_id`/`calendar_access` 상태 보존, 오류 UX와 Stage 인수 체크리스트 제공
  - 의존성: Stage 그룹 migration/API 배포, 기존 JWT refresh·공통 AppError·Dio 계층
  - 사용 예: 그룹 화면의 더미 datasource를 실제 API로 교체하고 DTO/domain state/widget 테스트를 작성할 때 기준 문서로 사용
- 서버 상세 endpoint·migration·역할은 `_docs/GROUP_API_GUIDE.md`, Flutter 연동은 `_docs/GROUP_FRONTEND_API_GUIDE.md`, 실제 동작 판정은 `_docs/GROUP_RUNTIME_VERIFICATION_CHECKLIST.md`, 설계 근거는 ADR-0021을 정본으로 사용합니다.

### 12. Apple·Google·Kakao 인증 모듈

- **`src/services/appleService.ts`**
  - 역할: Apple challenge, code 교환, JWKS/claim 검증, 외부 refresh token 암복호화
  - 의존성: PostgreSQL OAuth 보조 테이블, Node.js crypto, Apple 공개 endpoint
  - 사용 예: `authController`가 검증된 플랫폼과 credential을 전달
- **`src/services/googleService.ts`**
  - 역할: Google ID Token 검증과 공개 claim 정규화
  - 의존성: `google-auth-library`, 고정 server audience
  - 사용 예: `POST /api/v1/auth/google/token` 처리
- **`src/services/kakaoService.ts`**
  - 역할: Kakao Access Token의 App ID·회원번호 교차 검증과 사용자/템플릿/JWT 원자적 provisioning
  - 의존성: `KAKAO_APP_ID`, Kakao token info·user info API, PostgreSQL
  - 사용 예: `POST /api/v1/auth/kakao/token` 처리
- **`src/models/OAuthLoginChallenge.ts`, `src/models/OAuthAuthorization.ts`**
  - 역할: Apple 일회성 challenge hash와 암호화된 외부 authorization 저장
  - 의존성: `users`, Apple add-only migration
  - 사용 예: 로그인 transaction과 challenge atomic consume
- **`migrations/*apple_auth*`, `migrations/*google_auth*`**
  - 역할: 공개 가능한 범용 preflight/apply/postflight/제한적 rollback SQL
  - 의존성: PostgreSQL 16과 기존 `users`
  - 사용 예: 백업과 대상 확인 후 개발자가 수동 실행
- **`src/openapi/appleAuthOpenApi.json`, `src/openapi/googleAuthOpenApi.json`, `src/openapi/kakaoAuthOpenApi.json`**
  - 역할: 인증 endpoint와 공통 오류 응답 계약. Kakao 조각은 1차 배포 동안 deprecated Web 경로도 표시
  - 의존성: `src/openapi.ts`
- **`test/kakaoAuth.test.cjs`**
  - 역할: App ID·회원번호·upstream 오류·로그 비노출·OpenAPI·unlink secret 계약 단위/정적 회귀 검증
  - 의존성: TypeScript build 결과와 주입 가능한 Kakao HTTP/provider adapter
  - 사용 예: `npm test`
- **`test/kakaoAuthIntegration.test.cjs`, `test/fixtures/kakaoAuthIntegrationSchema.sql`**
  - 역할: Kakao 사용자 연결·동시 로그인·기본 템플릿·Refresh Token transaction과 rollback을 격리 PostgreSQL 16에서 검증
  - 의존성: `127.0.0.1:55432`의 고정 격리 DB와 명시적 schema reset 승인
  - 사용 예: `npm run debug:group-db:up && npm run test:kakao-integration`
- **`deploy/secrets/kakao_admin_key.example`**
  - 역할: Kakao Admin Key 파일의 한 줄 plain-text 형식을 보여주는 main 전용 placeholder
  - 의존성: 실제 credential을 차단하는 `.gitignore`; 운영 파일명은 확장자 없는 `kakao_admin_key`
  - 사용 예: 내용을 실제 Admin Key 원문으로 교체한 별도 파일을 환경별 홈서버 `secrets/`에 설치
  - 사용 예: `API_DOCS_ENABLED=true`인 개발 환경에서 확인
- **`test/appleAuth*.test.cjs`, `test/googleAuth*.test.cjs`**
  - 역할: crypto/claim/HTTP/transaction/migration 회귀 검증
  - 의존성: build된 `dist`, 통합 테스트는 격리 PostgreSQL
  - 사용 예: `npm test`, `npm run test:apple-integration`, `npm run test:google-integration`
- 실제 client ID, private key, 암호화 키와 환경별 인프라 식별값은 저장소에 기록하지 않고 `.env.example`에는 빈 값 또는 명시적 placeholder만 둡니다.

### 13. 회원 탈퇴 서버 설계

- **`_docs/ACCOUNT_DELETION_SERVER_DESIGN.md`**
  - 역할: 비동기 탈퇴 API, 최근 재인증, provider revoke/unlink, 그룹 OWNER 승계, FK 삭제 정책, PostgreSQL·Redis purge와 배포/테스트 계약의 정본
  - 의존성: 현재 인증 서비스, Apple OAuth authorization, 친구/그룹/알림/push/근무표 schema, Redis 월 cache
  - 사용 예: 별도 구현 작업에서 migration → model/service/worker → OpenAPI → 통합 테스트 순서의 승인 기준으로 사용
- 현재는 설계만 완료됐으며 `DELETE /api/v1/auth/account`, 삭제 worker와 DB 객체는 아직 존재하지 않습니다.

---

## 8. Express 작업 체크리스트

### 엔드포인트 추가 시

- [ ] `src/routes/*.ts`에 라우트 정의
- [ ] `express-validator`로 validation 미들웨어 추가
- [ ] 인증 필요 시 `authMiddleware` 적용
- [ ] `src/controllers/*.ts`에 컨트롤러 함수 작성
- [ ] `src/services/*.ts`에 비즈니스 로직 작성
- [ ] 에러 코드/응답 포맷 준수
- [ ] Swagger 업데이트 (구현 시)

### DB 변경 시

- [ ] 실행 SQL과 대상 환경 확인
- [ ] DB 백업
- [ ] 개발자가 SQL을 1회 수동 실행하고 결과 기록
- [ ] 롤백 SQL/복구 전략 확인
- [ ] 시드 데이터 업데이트 (필요 시)

### 배포 영향 시

- [ ] 환경변수 변경 사항 문서화
- [ ] Backwards compatibility 확인
- [ ] 수동 DB 변경 실행 순서와 기록 확인
- [ ] 롤백 계획 수립
- [ ] `3 × DB_POOL_MAX`와 PostgreSQL 연결 한도 확인
- [ ] liveness/readiness 및 SIGTERM 종료 확인
- [ ] 컨테이너별 고유 `INSTANCE_NAME` 확인
- [ ] Request ID, 본문 제한, 인증 rate limit 확인

### 고객지원·개인정보 HTML 전달 자료 (2026-10-18)

- `_docs/app_store_web/support.html`: 외부 자산 의존성 없는 고객지원 원본. 사용 예: 확정본 배포 시 Nginx `/support` 응답.
- `_docs/app_store_web/drafts/privacy.html`: 비공개 main에만 보관하는 운영 정책 미확정 개인정보 초안. 비공개 검토에만 사용하고 서버 공개 경로에 복사하지 않음.
- `_docs/app_store_web/locations.conf.example`: 기존 www.shiftmate.co.kr HTTPS server 블록에 병합할 Nginx location 예시. API proxy·upstream 변경 없음.
- `_docs/app_store_web/DEPLOY_GUIDE.md`: 파일·DNS/TLS·설정 확인, 확정본 배치, 응답/API 회귀 검증 및 백업 복구 절차. 의존성은 실제 홈서버 Nginx 설정과 최종 개인정보 운영 정책.
- 로컬 전달 준비만 완료했으며 실제 서버 적용·공개 HTTP/TLS 검증은 미수행. Express·Docker 이미지·DB 및 기존 배포 정책은 변경하지 않음.

### 개인정보 삭제·보관 운영 제어 (2026-10-18, 운영 적용 대기)

- 설계 정본: ADR-0036. 결과·신규 파일 역할/의존성/사용 예는 `_docs/PRIVACY_IMPLEMENTATION_REPORT.md`, 배포·migration·감시·재처리는 `_docs/PRIVACY_OPERATIONS_RUNBOOK.md`, FE 미합의 계약은 `_docs/PRIVACY_FE_CONTRACT_PROPOSAL.md`를 따릅니다.
- `account_deletion_requests.image_scope`는 서버 관리 bucket/prefix/fingerprint를, `images_purged_at`은 이미지 원본·버전 정리 완료를 저장합니다. 완료 시 scope를 제거합니다. 사용자 지정 URL은 삭제 경로로 사용하지 않습니다.
- `privacy_worker_heartbeats`는 탈퇴/푸시 worker의 성공 loop 시각, `account_deletion_operator_actions`는 root CLI 재처리 감사 기록이며 부모 요청 삭제 시 CASCADE입니다.
- `src/services/accountDeletionImageService.ts`는 S3 SDK 목록·버전 삭제, `src/utils/accountDataLock.ts`는 업로드·삭제·재처리 사용자 잠금을 담당합니다. DB_POOL_MAX는 2 이상이어야 합니다.
- `src/services/accountDeletionOperationsService.ts`, `src/scripts/accountDeletionOps.ts`는 집계/상세/운영 재시도, `src/scripts/privacyEvidence.ts`는 비밀값 제외 실제 설정 출력, `src/config/privacy.ts`는 승인된 30일 retention 검증을 담당합니다.
- `migrations/{privacy_deletion_preflight,add_privacy_deletion_controls,privacy_deletion_postflight,rollback_privacy_deletion_controls}.sql`은 기존 탈퇴 schema 위 additive 변경입니다. 구 worker 정지와 migration 후 API·두 worker를 교체합니다. 이미 삭제한 데이터는 코드 롤백으로 복원되지 않습니다.
- 기기 정리는 해제/마지막 변경 후 30일 경과한 unbound 비활성 행만 대상으로 하고 진행 중 push 참조를 보호합니다. 완료 탈퇴/종료 push 기록은 30일 경과 후 정리하며 두 retention env의 다른 값을 거부합니다. cleanup은 worker 시작 및 이후 24시간 주기입니다.
- 7일은 탈퇴 목표이며 30일 내 운영자 최종 조치 의무를 둡니다. `_docs/privacy_ops/`의 독립 호스트 timer·메일 예시는 실행 환경·SMTP 설정 후 운영자가 설치합니다. 실제 발송/홈서버 배포는 미수행입니다.
- `test/privacyDeletionIntegration.test.cjs`는 고정 격리 PostgreSQL과 S3 HTTP 테스트 서비스에 의존합니다. `npm run test:privacy-integration`으로 schema reset·스토리지·worker·ops·기기 정리를 검사합니다. `test/privacyMonitor.test.py`는 호스트 경보 반복·복구·민감값 배제를 검증합니다.
- `visibility_flow.drawio`는 현재 checkout에서 발견되지 않았습니다. 이번 변경은 공유 권한을 바꾸지 않으며 `schema.drawio`의 요청 checkpoint/감사/heartbeat 구조를 동기화했습니다.

### 브랜치별 변경 관리 (2026-10-18)

- 애플리케이션·테스트·범용 migration·공개 가능한 문서는 develop에 커밋합니다.
- 실제 배포 환경 식별자·경보 수신 설정과 CI/CD 설정은 비공개 main에서만 관리하고 develop을 병합합니다. main을 develop으로 역병합하지 않습니다.
- 비밀번호·개인키·토큰 원문은 어느 브랜치에도 커밋하지 않고 외부 secret 저장소를 사용합니다.
