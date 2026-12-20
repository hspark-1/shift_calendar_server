# 문의 답변 알림 서버 작업 문서

2026-12-20

앱의 게시판 관리에서 관리자가 다른 사용자의 문의에 공식 답변을 새로 등록하면, 작성자의 **알림 탭에 답변 알림 1건**을 저장한다. 작성자가 전체 푸시를 끄거나 수신 가능한 기기가 없어도 알림 탭에서 확인할 수 있다. 기기 푸시는 기존 발송 조건을 충족할 때 전달한다.

## 서버 처리 흐름

```mermaid
flowchart TD
  A[관리자 공식 답변 등록] --> B[인증·프로필·운영 권한·게시판 OPEN 확인]
  B --> C[답변 신규 저장 및 처리 상태·감사 기록]
  C --> D{답변자와 문의 작성자가 다른 계정인가?}
  D -->|예| E[작성자의 notifications에 미읽음 SUPPORT_REPLY 저장]
  D -->|아니요| F[트랜잭션 커밋]
  E --> G{서버 적재와 계정 전체 푸시가 켜져 있는가?}
  G -->|예| H[push_jobs 적재]
  G -->|아니요| F
  H --> F
  F --> I[저장된 알림은 목록과 미읽음 개수에서 조회]
  F --> J[적재된 푸시는 기존 Worker가 처리]
```

| 상황 | 알림 탭 | 기기 푸시 |
| --- | --- | --- |
| 다른 계정의 문의에 새 공식 답변 등록 | 작성자에게 1건 추가 | 기존 수신 조건에 따라 발송 |
| 작성자의 전체 푸시 OFF | 작성자에게 1건 추가 | 발송 없음 |
| 서버 푸시 적재 OFF, 기기 권한 OFF 또는 활성 기기 없음 | 작성자에게 1건 추가 | 발송 조건 미충족 |
| FCM 전달 실패 | 작성자 목록에서 계속 조회 | 기존 재시도·종료 정책 적용 |
| 관리자 본인의 문의에 답변, 작성자의 추가 설명, 같은 답변 요청 재시도 | 신규 항목 없음 | 신규 발송 없음 |

공개 답변과 작성자 전용 답변에 같은 규칙을 적용한다. 수신자는 서버가 `support_posts.author_user_id`에서 읽는다. 운영 CLI의 답변은 문의 상세에 표시된다. 향후 사용자 답글을 열 때에는 신규 답글 등록 경로에 같은 수신자 판정과 알림 저장을 연결하고 작성자와 답글 작성자가 같은 계정인 경우를 검증한다.

## 저장과 조회 계약

- `POST /api/v1/support-board/admin/posts/:post_id/replies`에서 답변·처리 상태·감사·인앱 알림과 발송 조건을 충족한 대기 작업을 같은 트랜잭션에 기록한다. 트랜잭션 실패 시 함께 롤백한다. 권한과 글 상태가 유효한 상태에서 같은 `Idempotency-Key`와 답변 내용·공개 범위로 재시도하면 저장된 답변 ID를 반환한다.
- `notifications`에는 `user_id`를 문의 작성자로, `notification_type`을 `SUPPORT_REPLY`로 저장한다. 생성 시 `is_read=false`, `read_at=null`이다. 제목은 `문의에 답변이 등록됐어요`, 본문은 `문의 게시판의 ‘내 문의’에서 확인해 주세요.`다. 과거 알림의 `payload`는 `{}`이며, 신규 공식 답변은 대상 ID를 저장한다. `actions`는 `[]`로 저장하고 지원 앱의 조회 응답에서 버튼을 구성한다. 알림 문구는 고정되어 있어 문의 제목과 답변 본문은 상세 권한으로 보호된다. [바로가기 계약](SUPPORT_BOARD_SERVER_GUIDE.md#알림에서-답변-바로가기)
- `GET /api/v1/notifications?page=1&limit=20`은 로그인한 계정의 목록을 `data.notifications`에 최신순으로 반환한다. 각 행의 `notification_id`, `notification_type`, `title`, `body`, `payload`, `actions`, `is_read`, `read_at`, `created_at`을 기존 응답 형식으로 내려준다. 목록 조회는 반환한 항목을 기존 방식으로 읽음 처리하며, DB 갱신은 비동기로 수행한다. 앱은 알림 탭에 진입하거나 새로고침할 때 이 목록을 표시한다.
- `GET /api/v1/notifications/unread-count`는 같은 계정의 `is_read=false` 행을 `data.unread_count`에 포함한다. 읽기 전에는 배지에 반영되고 목록 조회의 DB 갱신이 완료되면 개수가 줄어든다. 작성자 외 계정은 공개 문의 여부와 관계없이 이 행을 목록이나 미읽음 개수로 조회할 수 없다.
- `push_jobs`는 같은 `notification_id`를 참조한다. 발송 여부와 상태는 Worker가 관리한다. 알림 목록과 미읽음 조회는 `notifications`를 읽으므로 푸시 수신, 발송 결과, 기기 토큰에 의존하지 않는다.

## 작업 지점

| 파일 | 역할과 사용 |
| --- | --- |
| [`supportBoardOperationsService.ts`](../src/services/supportBoardOperationsService.ts) | `sendOfficialSupportReply()`가 새 답변 저장 뒤 운영자와 작성자 UUID를 비교한다. |
| [`notificationService.ts`](../src/services/notificationService.ts) | `createNotificationWithPushJob()`가 `notifications`를 먼저 저장하고 기존 설정에 따라 `push_jobs`를 생성한다. |
| [`friendRoutes.ts`](../src/routes/friendRoutes.ts), [`friendController.ts`](../src/controllers/friendController.ts), [`friendService.ts`](../src/services/friendService.ts) | 기존 JWT 인증과 본인 계정 범위로 알림 목록·미읽음 API를 제공한다. |
| [`supportBoardOpenApi.json`](../src/openapi/supportBoardOpenApi.json), [`supportBoardIntegration.test.cjs`](../test/supportBoardIntegration.test.cjs) | 공식 답변의 알림 생성 계약과 저장·발송 통합 테스트를 확인한다. |

현재 서버 소스가 저장과 목록 노출을 모두 처리한다. 기존 `notifications`와 `push_jobs`, 알림 조회 API를 사용하므로 기존 푸시 인프라가 적용된 환경에는 API 서버 배포로 반영할 수 있다. 기존 Flutter 앱은 `SUPPORT_REPLY`를 일반 알림으로 표시한다.

## 검증과 배포 인수

- 로컬 PostgreSQL 16과 실제 Express HTTP 경로에서 전체 푸시를 끈 작성자에게 답변한 뒤 미읽음 1건, 목록의 `SUPPORT_REPLY` 1건, 목록 조회 후 미읽음 0건, 해당 발송 작업 0건을 확인했다. 답변자와 다른 계정의 목록·미읽음은 0건이었고 미인증 목록 요청은 401이었다. 목록을 다시 조회해 읽은 알림도 표시되는 것을 확인했다.
- 푸시가 켜진 작성자에게도 같은 항목이 보이는지 확인한다. 동시 재요청은 같은 답변으로 끝나고 신규 목록 행이 늘지 않아야 한다. 본인 문의·추가 설명은 목록과 미읽음에 새 행을 만들지 않아야 한다.
- Stage 앱에서는 푸시 OFF 상태로 답변을 받은 뒤 알림 탭을 직접 열어 항목을 확인한다. ON 상태에서는 기기 푸시와 알림 탭에서 같은 안내가 보이는지 확인한다. 장애 시 이전 API 이미지로 복구한다. 이미 저장된 알림은 기존 목록에서 조회되며, 대기 작업은 기존 Worker 정책을 따른다.
