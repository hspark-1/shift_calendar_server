# 문의 답변 알림 작업 결과 보고서

2026-12-20 · 서버 구현 커밋 `61e9854` · 로컬 `develop`

앱의 **게시판 관리**에서 관리자가 다른 계정의 문의에 공식 답변을 새로 등록할 때마다 문의 작성자의 알림 탭에 `SUPPORT_REPLY`가 1건 추가된다. 작성자가 전체 푸시를 끄거나 수신 가능한 기기가 없어도 알림 목록과 미읽음 배지에서 확인할 수 있다. Stage·운영 배포와 실기기 수신은 확인 대기 상태다.

## 반영 내용

| 구분 | 결과 |
| --- | --- |
| 적용 경로 | `POST /api/v1/support-board/admin/posts/:post_id/replies`. 로그인, 프로필 완료, 앱 운영 권한 및 게시판 `OPEN` 조건을 적용한다. 공개 답변(`BOARD`)과 작성자 전용 답변(`OWNER_ONLY`) 모두 `support_posts.author_user_id`를 수신자로 사용한다. |
| 저장 단위 | 답변 저장, 문의의 `ANSWERED` 상태 전환, 감사 기록, 미읽음 알림, 적재 조건을 충족한 `push_jobs`를 같은 PostgreSQL 트랜잭션에서 처리한다. 저장 과정에 오류가 나면 해당 트랜잭션 전체를 롤백한다. |
| 중복 및 제외 | 같은 `Idempotency-Key`로 같은 답변을 재요청하면 기존 답변 ID를 반환하고 이미 저장된 알림과 발송 작업을 유지한다. 운영자 본인의 문의, 문의 작성자의 추가 설명, 운영 CLI 답변은 알림 생성 대상에서 제외된다. CLI 공식 답변은 문의 상세에서 확인한다. |
| 알림 목록과 배지 | `GET /api/v1/notifications`에 수신자 본인의 알림이 최신순으로 표시된다. 신규 행은 `GET /api/v1/notifications/unread-count`에 반영되며, 목록 조회가 시작한 비동기 읽음 갱신이 끝나면 미읽음 수가 줄어든다. |
| 기기 푸시 | `PUSH_JOB_ENQUEUE_ENABLED`와 작성자의 전체 푸시가 모두 켜져 있으면 동일한 `notification_id`로 발송 작업을 적재한다. Push Worker가 계정 선호를 다시 확인하고 수신 자격을 충족하는 최신 활성 기기 한 대를 선택한다. 발송 결과와 관계없이 인앱 알림을 조회할 수 있다. |

알림 탭과 기기 푸시의 제목은 **문의에 답변이 등록됐어요**, 본문은 **문의 게시판의 ‘내 문의’에서 확인해 주세요.**다. 인앱 `payload`는 `{}`, `actions`는 `[]`다. 푸시는 알림 식별자·타입과 `NOTIFICATIONS` 이동 정보를 사용한다. 문의 제목과 답변 본문은 기존 문의 상세에서 권한에 따라 볼 수 있다. 로컬 Flutter 소스는 `SUPPORT_REPLY`를 일반 알림으로 해석한다. [저장 및 조회 계약](SUPPORT_REPLY_NOTIFICATION_SERVER_PLAN.md) · [운영 가이드](SUPPORT_BOARD_SERVER_GUIDE.md#공식-답변-알림)

## 검증 결과

| 범위 | 결과 |
| --- | --- |
| TypeScript 빌드 | `npm run build` 통과. |
| 게시판 통합 테스트 | 격리 PostgreSQL 16에서 `npm run test:support-board-integration` 10건 통과. 공개·작성자 전용 답변, 운영 권한, 동일 키 동시 재요청, 본인 문의·추가 설명 제외, 전체 푸시 OFF, 모의 발송기의 수신자와 문구를 검증했다. [테스트](../test/supportBoardIntegration.test.cjs) |
| 알림 목록 보강 검증 | 같은 격리 DB와 실제 Express HTTP 경로에서 푸시 ON, 전체 푸시 OFF, 활성 기기 없음, 서버 적재 OFF 계정에 각각 답변했다. 각 계정에서 `SUPPORT_REPLY` 목록 1건과 미읽음 1건, 목록 조회 이후 미읽음 0건, 재조회 시 기존 항목 표시를 확인했다. 전체 푸시 OFF와 서버 적재 OFF에서는 발송 작업 0건, 활성 기기가 없는 경우 `NO_TARGET`, 모의 FCM 일시 실패에서는 `RETRY`를 확인했다. 운영자·제3자 응답은 목록과 미읽음이 0건이었고, 미인증 요청은 두 경로 모두 401이었다. |
| 전체 서버 회귀 | `npm test` 185건 통과, 20건 건너뜀, 3건 실패. 실패는 Apple Stage SQL과 운영 Compose 파일 부재, Apple 운영 가이드 문구 불일치로, 변경 전 공개 `develop`에서도 같은 3건이 실패한 기록이 있다. [기존 커밋 검증](WORKLOG.md#2026-12-20-기존-변경사항-커밋-검증) |

## 배포 및 인수

- 공식 답변 알림은 적용된 게시판·알림·푸시 스키마와 기존 Push Worker를 사용한다. 이 기능의 신규 DB 마이그레이션과 환경변수는 없다. 관측한 로컬 원격 추적 브랜치 기준으로 `61e9854`는 `origin/develop`과 `deploy/main`에 포함되기 전이다. [배포 정책](DECISIONS.md#adr-0050-공개-develop을-비공개-main에-실제-병합해-배포한다)
- Stage에서는 전체 푸시 OFF 계정으로 새 답변을 받은 뒤 알림 탭과 미읽음 배지를 확인한다. ON 계정에서는 실제 기기의 고정 문구, 푸시 탭 후 알림 화면 이동, 알림 목록의 동일 항목을 확인한다. 로컬 발송 검증에는 모의 발송기를 사용했다.
- 배포 후 문제가 발생하면 직전 검증 API 이미지로 복구한다. 이미 저장된 알림은 기존 목록에서 조회할 수 있고 대기 중인 발송 작업에는 기존 Worker 정책이 적용된다. [푸시 운영 가이드](PUSH_NOTIFICATION_GUIDE.md)

## 변경 파일

| 파일 | 역할·의존성·사용 예 |
| --- | --- |
| [게시판 운영 서비스](../src/services/supportBoardOperationsService.ts) | `sendOfficialSupportReply()`가 작성자와 운영자 UUID를 비교하고 기존 알림 서비스를 호출한다. 공식 답변의 저장 범위나 재요청 응답을 확인할 때 사용한다. |
| [알림 서비스](../src/services/notificationService.ts) | `createNotificationWithPushJob()`가 `SUPPORT_REPLY`를 기존 알림·발송 경로로 처리한다. 계정 푸시 설정과 발송 작업의 연결을 확인할 때 사용한다. |
| [OpenAPI](../src/openapi/supportBoardOpenApi.json) · [게시판 통합 테스트](../test/supportBoardIntegration.test.cjs) | 관리자 답변의 알림 계약과 PostgreSQL·Express·모의 발송기 검증을 제공한다. API 연동과 회귀 확인에 사용한다. |
