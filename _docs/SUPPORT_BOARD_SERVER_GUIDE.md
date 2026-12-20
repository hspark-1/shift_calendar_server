# 익명 고객 지원 게시판 서버

`/api/v1/support-board`는 가입 프로필을 완료한 활성 계정에 연결된다. 본인과 운영자는 비공개 문의를 처리한다. 계정이 삭제되면 작성자 FK를 비우고 이미 공개된 글과 공개 답변을 익명으로 계속 제공한다. 비공개·대기·숨김·철회 글은 기존 접근 조건을 적용한다.

## 요청과 PostgreSQL

```text
Request context → JWT·활성 계정·가입 프로필 → 기능 모드·입력 검증
  → Controller → Service → Sequelize (바인딩된 SQL) → PostgreSQL
```

- `GET /capabilities`는 모드와 약관의 `{version, url, accepted}` 또는 `null`을 제공한다. `OPEN`에서 외부 약관 설정을 둘 다 비우면 `https://www.shiftmate.co.kr/support-board-terms`와 기존 버전 `builtin-v1`을 제공한다(2026-12-07 공개 정적 페이지 검증 및 Stage·운영 배포 완료). `GET /api/v1/support-board/terms`의 내장 HTML은 기존 링크 호환·롤백을 위해 로그인 없이 계속 읽을 수 있다. 앱은 첫 작성 전에 현재 버전의 동의를 받는다.
- 게시글 분류는 `BUG_REPORT`, `USAGE_QUESTION`, `FEATURE_REQUEST`, `OTHER`다. `OTHER`는 문의 작성, 공개·내 문의 목록 필터와 목록·상세 응답에서 사용한다.
- 조회 기본 페이지는 20건, 최대 50건이다. 커서는 정렬의 PostgreSQL 마이크로초와 UUID를 담고 조회 범위·분류를 확인한다.
- `POST /posts`와 `POST /posts/:post_id/replies`는 UUID 형식 `Idempotency-Key`가 필요하다. 최초 응답과 요청 해시는 24시간 영수증에서 복구한다. 새 요청은 계정을 잠근 뒤 약관·쓰기 제한과 요청의 상태를 확인하고 카운터, 데이터, 영수증을 같이 커밋한다. 작성 요청은 계정당 UTC 정시부터 한 시간 단위로 새 문의 10건, 추가 설명 100건을 각각 계산한다. 실패하여 롤백되거나 영수증을 재사용하면 횟수가 늘지 않는다. 한도를 넘으면 429와 다음 구간까지의 `Retry-After`를 반환한다.
- 공개 목록은 `published_at DESC, post_id DESC`, 내 문의는 `created_at DESC, post_id DESC`로 정렬한다. 답변·목록의 공개 조건을 DB에서 적용한 후 페이지를 만든다. 공개 응답에는 작성자 ID, 문의 진행 상태, 비공개 답변 본문·시각·건수가 포함되지 않는다.
- `support_posts.author_user_id`는 nullable FK `ON DELETE SET NULL`이다. 추가 설명은 게시글을 통해 작성자와 연결한다. 탈퇴 트랜잭션은 계정에 연결된 신고·차단·동의·영수증·한도·제한을 FK로 정리한다. 작성자와 경쟁하는 승인·답변·계정 단위 신고·차단은 대상 계정을 먼저 잠근다. 공개 글과 공개 답변의 내용 신고는 탈퇴 뒤에도 가능하다. 계정 단위 차단은 탈퇴 시 삭제된다.
- 익명 표시와 별도로 공개 요청·승인·공개 답변에 이메일, 한국 휴대폰·주민등록번호 패턴, 토큰·비밀키 패턴과 운영자가 설정한 필터 용어를 검사한다. 탐지된 내용은 409 `SUPPORT_CONTENT_REVIEW_REQUIRED`로 응답한다. 접수된 공개 요청은 운영 승인을 거쳐야 한다.
- 성공은 `success, data, request_id`, 실패는 `success, error.code, error.message, request_id`를 반환한다. 검증 오류에는 필드 오류 배열을 포함할 수 있다. 게시판 오류 로그는 요청 ID와 오류 코드를 사용한다.

## 설정과 환경

| 설정 | 기본값 | 적용 기준 |
| --- | --- | --- |
| `SUPPORT_BOARD_MODE` | `OFF` | `OFF`는 인증된 기능 확인을 제공한다. `READ_ONLY`는 조회·신고·차단·작성자 철회를 허용한다. `OPEN`은 새 문의·추가 설명·공개 승인·공식 답변을 활성화한다. 긴급 운용 숨김은 모든 모드에서 가능하다. |
| `SUPPORT_BOARD_TERMS_VERSION`, `SUPPORT_BOARD_TERMS_URL` | 공란 | 둘 다 공란이면 `OPEN`에서 기본 `builtin-v1`과 www 정적 URL이 적용된다. 명시적 override(외부 문서/이전 API 링크)는 버전과 HTTPS 주소를 같이 설정한다. |
| `SUPPORT_BOARD_POST_LIMIT_PER_HOUR`, `SUPPORT_BOARD_REPLY_LIMIT_PER_HOUR` | `10`, `100` | 계정·동작별 시간당 한도다. |
| `SUPPORT_BOARD_REPORT_LIMIT_PER_HOUR`, `SUPPORT_BOARD_READ_LIMIT_PER_HOUR` | `30`, `1200` | 신고·조회는 독립된 카운터다. |
| `SUPPORT_BOARD_FILTER_TERMS` | 공란 | Stage에서 운영자가 확인한 쉼표 구분 공개 제한 용어를 적용한다. |
| `SUPPORT_BOARD_REPORT_RETENTION_DAYS`, `SUPPORT_BOARD_AUDIT_RETENTION_DAYS` | 공란 | 필요한 경우 운영이 확정한 기간을 양의 정수 일수로 `prune` 실행 환경에 설정한다. 종료된 신고와 운영 이력에 적용한다. |

## 앱에서 게시판 운영

등록한 계정으로 평소처럼 로그인한 뒤 설정 → 문의 게시판 → 게시판 관리로 들어간다. 서버는 로그인 토큰의 사용자 UUID를 `public.support_board_operators.operator_user_id`와 대조한다. 사용자가 활성 상태이고 등록 행의 `enabled`가 참이면 접근할 수 있다. 기존 UUID 등록 행을 사용하고 앱은 기존 API 접속 설정으로 동작한다.

아래 경로는 `/api/v1/support-board` 기준이다. 모든 관리 요청은 JWT·활성 계정·가입 프로필·게시판 운영 등록을 확인한다. `/admin/access`는 로그인한 일반 계정에도 자기 권한을 boolean으로 돌려준다. 관리 응답은 `private, no-store`이며 운영자·작성자의 식별값은 응답에서 제외한다.

| 경로 | 동작 |
| --- | --- |
| `GET /admin/access` | 현재 계정에 메뉴를 표시할지 `can_manage`로 응답한다. |
| `GET /admin/posts?scope=queue` | 활성 작성자의 처리 대기 문의를 최신 접수순으로 읽는다. `scope=all`은 처리 여부와 무관한 목록을 제공한다. 기본 20건, 최대 50건이며 범위별 커서를 사용한다. |
| `GET /admin/posts/:post_id` | 제목·본문·상태와 숨겨지지 않은 최근 답변 100개를 읽는다. 작성자가 비활성이거나 글이 철회되면 상세를 닫는다. |
| `POST /admin/posts/:post_id/approve` | 공개 대기 문의에 개인정보 검사를 적용하고 승인한다. 이미 공개된 문의는 같은 결과로 응답한다. |
| `POST /admin/posts/:post_id/replies` | `body`, `audience` 및 UUID 형식 `Idempotency-Key`를 받는다. `OWNER_ONLY`는 작성자만 읽을 수 있다. `BOARD`는 이미 공개된 글에서 공개 내용을 검증하고 게시한다. 같은 요청은 기존 답변 ID를 반환한다. |

승인과 답변은 `OPEN`에서만 가능하다. 쓰기 시 운영자와 작성자 행을 UUID 순서로 잠그고 요청자의 상태와 운영 권한을 다시 확인한다. 상태 변경과 감사 이벤트는 같은 트랜잭션에서 기록한다. 단계적으로 적용할 때 기존 등록 SQL → API 배포 → Flutter 빌드 순서를 따른다. 기존 API DB 역할이 테이블 소유자이면 기존 권한을 사용한다. 전용 API 역할에 컬럼별로 권한을 관리한다면 명부의 `operator_id`, `operator_user_id`, `enabled` 조회와 게시글 공개·공식 답변·감사 기록에 필요한 권한을 배포 전 확인한다.

권한을 회수할 때 DB 관리자가 해당 등록의 `enabled`를 `false`로 변경한다. 운영 API를 되돌릴 때 이전 API 이미지와 확장 스키마를 사용한다. 이전 API의 권한 확인 경로가 404를 반환하면 앱에서 관리 메뉴를 숨긴다.

### 공식 답변 알림

앱의 **게시판 관리**에서 관리자 계정이 다른 작성자의 문의에 새 공식 답변을 등록하면 공개 범위와 관계없이 작성자에게 `SUPPORT_REPLY` 인앱 알림을 생성한다. 작성자의 추가 설명과 관리자가 본인 문의에 단 답변은 알림 생성에서 제외한다. 같은 `Idempotency-Key`로 재시도하면 저장된 답변을 반환한다.

답변·처리 상태·감사·인앱 알림·푸시 작업은 같은 PostgreSQL 트랜잭션을 사용한다. `PUSH_JOB_ENQUEUE_ENABLED`가 켜져 있고 작성자가 전체 푸시를 허용하면 기존 `push_jobs`에 기록한다. Worker는 기존 기기 선택과 발송 전 선호 확인을 적용한다. 알림에는 고정된 한국어 안내를 표시하고, 탭하면 기존 알림 화면을 연다. 운영 CLI에서 등록한 답변은 문의 상세에서 확인할 수 있다. 인앱 알림은 계정 푸시 설정과 별개로 `GET /api/v1/notifications` 목록과 미읽음 개수에 반영된다. [알림 목록 서버 작업 문서](SUPPORT_REPLY_NOTIFICATION_SERVER_PLAN.md) · [푸시 환경과 기기 조건](PUSH_NOTIFICATION_GUIDE.md)

### 알림에서 답변 바로가기

새 `SUPPORT_REPLY`의 인앱 `payload`에는 문의 `post_id`와 공식 `reply_id`를 저장한다. `GET /api/v1/notifications?support_reply_action=1`에서 두 UUID가 유효한 작성자 알림에만 `navigate` 액션 **답변 보기**와 고정 경로 `/support-board/reply`를 반환한다. 지원 표시가 없거나 대상이 없는 과거 알림은 기존 안내 문구와 빈 액션으로 표시된다. 기기 푸시는 기존 알림 탭으로 이동한다.

`GET /api/v1/support-board/posts/:post_id?focus_reply_id=<UUID>`은 작성자가 읽을 수 있는 문의에서 지정 공식 답변을 `focused_reply`에 반환한다. 숨김, 다른 문의의 답변, 작성자 추가 설명, 찾을 수 없는 답변은 `null`을 반환한다. 문의가 철회됐거나 작성자 계정이 아니면 404로 처리한다. 조회는 읽기 전용 모드에서도 가능하다. 이전 API로 복구하면 알림 목록에서 버튼이 사라지고, 이미 연 바로가기는 일반 대화를 표시한다.

## 운영 CLI

`node dist/scripts/supportBoardOps.js <command>`는 통제된 운영 환경에서 실행한다. 등록된 OS 사용자명(`id -un`)과 현재 PostgreSQL 로그인 역할을 확인한다. UUID로 등록한 운영자는 연결된 앱 계정도 `ACTIVE`여야 한다. 기존 OS·DB 역할 등록은 계속 사용할 수 있다. CLI 실행 환경의 게시판 모드는 해당 배포의 API와 맞춘다.

운영자 한 명을 지정하는 순서다.

1. DBA가 대상 DB에 [운영자 계정 마이그레이션](../migrations/add_support_board_operator_accounts.sql)을 적용한다.
2. [운영자 등록 SQL](../migrations/register_support_board_operator.sql)의 `account_uuid`, `os_login`, `operator_db_login`을 입력하고 DBA로 전체 실행한다. `account_uuid`는 기존 활성 `users.user_id`이고, `operator_db_login`은 해당 환경에서 운영 CLI가 사용하는 기존 전용 `LOGIN` 역할이다.
3. 새 서버 빌드의 CLI를 해당 OS 사용자와 `DB_USER` 역할로 실행해 `queue`를 확인한다. 검토·공개 승인·답변·신고 처리와 쓰기 제한에 필요한 테이블·컬럼 권한이 등록 SQL에 포함돼 있다.

운영 역할은 `users`에서 UUID와 계정 상태를 읽는다. 작성자 잠금은 게시글의 활성 작성자 행만 다루는 DB 함수로 실행하며, 실행 권한은 등록 시 운영 역할에 부여한다. 탈퇴가 시작된 운영자 계정은 CLI 인증에서 제외되고, 계정 삭제 시 등록 행이 제거된다. 감사에는 별도로 생성한 운영자 ID가 남는다. [PostgreSQL 행 잠금과 권한](https://www.postgresql.org/docs/16/sql-select.html) · [PostgreSQL 함수 실행 권한](https://www.postgresql.org/docs/16/sql-createfunction.html#SQL-CREATEFUNCTION-SECURITY)

운영자 접근을 회수할 때 DBA는 등록을 비활성화하고, 전용 DB 로그인에 직접 부여한 권한도 회수한다. DB 로그인과 권한은 환경별로 관리한다.

```text
queue
inspect POST_ID
review POST_ID REVIEWED
approve POST_ID REVIEWED
reply POST_ID OWNER_ONLY
reply POST_ID BOARD
close POST_ID REVIEWED
hide-post POST_ID PERSONAL_INFORMATION
hide-reply POST_ID REPLY_ID ABUSE
resolve-report REPORT_ID RESOLVED ABUSE
resolve-report REPORT_ID DISMISSED REVIEWED
restrict POST_ID HOURS SPAM
unrestrict POST_ID REVIEWED
prune
```

`reply`는 본문을 표준 입력으로 받아 명령 인수에 남기지 않는다. `queue`에 문의·신고 대기 건수와 가장 오래된 항목 시각이 포함된다. `inspect`는 승인·신고 검토를 위한 본문을 출력하므로 그 출력을 공용 로그 수집 경로와 분리한다. 쓰기 작업과 사유 코드 감사는 한 트랜잭션으로 기록한다. 작성자 연결을 가진 UUID는 운영 기본 출력과 감사 이력에서 제외한다.

`prune`은 만료된 영수증·카운터·쓰기 제한을 한 번에 테이블당 1,000건까지 정리한다. 보관 설정을 제공하면 처리된 신고와 감사 이력도 지운다. 등록 SQL은 게시판 검토 역할을 준비한다. `prune`은 해당 삭제 권한을 가진 유지관리 역할로 운영 스케줄러에서 실행한다. 문의·답변은 제품의 게시물 보존 정책을 적용한다.

## 파일과 사용 예

| 파일 | 역할·의존성·사용 예 |
| --- | --- |
| [증분 SQL](../migrations/add_support_board.sql), [초기화 DDL](../migrations/final_schema.sql) | PostgreSQL 16용 게시판 테이블, 부분 인덱스, FK와 공개 범위 불변 트리거. 운영 데이터가 있는 DB에는 증분 SQL을 적용한다. |
| [기타 유형 증분 SQL](../migrations/add_support_board_other_category.sql) | PostgreSQL 16의 `public.support_posts.category` CHECK를 네 유형으로 확장한다. `add_support_board.sql` 적용이 선행된다. 대상 DB에서 파일 전체를 실행한다. |
| [운영자 계정 마이그레이션](../migrations/add_support_board_operator_accounts.sql) | 운영자 UUID FK·고유 제약과 작성자 행 잠금 함수를 추가한다. 기존 게시판 스키마와 DB 소유 권한이 필요하다. 새 운영 CLI를 실행하기 전에 적용한다. |
| [운영자 등록 SQL](../migrations/register_support_board_operator.sql) | 활성 앱 UUID 한 개를 실제 OS 사용자·전용 DB 로그인에 연결하고 게시판 검토 권한을 부여한다. 운영자 계정 마이그레이션과 기존 전용 `LOGIN` 역할이 필요하다. 상단 세 값을 바꿔 DBA로 실행한다. |
| [설정](../src/config/supportBoard.ts), [.env 예시](../.env.example) | 모드, 약관, DB 시간 한도의 검증과 기본값을 정의한다. 로컬 인수에서 `SUPPORT_BOARD_MODE=OPEN`을 사용한다. |
| [기본 이용규칙](../src/config/defaultSupportBoardTerms.ts) | www 공개 URL, 내장 버전 및 호환 한국어 HTML·API 경로를 정의한다. 기본 문구가 바뀌면 [정적 HTML](../../shift_calendar/_docs/app_store_web/support-board-terms.html)과 내장 HTML·동의 버전을 함께 갱신한다. 예를 들어 이전 경로 `GET /api/v1/support-board/terms`로도 열람한다. |
| [URL 설정 테스트](../test/supportBoardConfig.test.cjs) | 빌드된 supportBoard 설정, Node test/assert에 의존한다. `npm run build && node --test test/supportBoardConfig.test.cjs`로 기본 www URL·API origin 독립·override·기존 모드 및 검증을 DB 없이 확인한다. |
| [라우터](../src/routes/supportBoardRoutes.ts), [컨트롤러](../src/controllers/supportBoardController.ts) | JWT·프로필 게이트에 이어 입력과 HTTP 응답을 처리한다. Flutter가 `GET /posts?scope=mine`으로 문의를 조회한다. |
| [업무 서비스](../src/services/supportBoardService.ts), [DB 접근](../src/services/supportBoardStore.ts), [정책](../src/services/supportBoardPolicy.ts) | Sequelize 트랜잭션, DB 열람 조건, 페이지·시간 한도·공개 내용·오류를 구현한다. 예를 들어 계정 잠금 안에서 요청 영수증을 확인하고 문의를 생성한다. |
| [운영 서비스](../src/services/supportBoardOperationsService.ts), [CLI](../src/scripts/supportBoardOps.ts) | 운영자 권한 확인과 검토·신고·감사·만료 정리를 처리한다. 예를 들어 `queue`로 대기열을 조회한다. |
| [OpenAPI](../src/openapi/supportBoardOpenApi.json), [통합 테스트](../test/supportBoardIntegration.test.cjs) | `/api-docs/openapi.json`에 병합되는 Flutter 계약과 고정 루프백 PostgreSQL 16 검증을 제공한다. `npm run test:support-board-integration`은 격리 DB의 스키마를 재생성한다. |

격리 DB에서 통합 테스트를 실행하는 예시다.

```bash
docker run --detach --rm --name shiftmate-support-board-pg16 \
  --publish 127.0.0.1:55435:5432 --tmpfs /var/lib/postgresql/data \
  -e POSTGRES_DB=shift_calendar_support_test -e POSTGRES_USER=support_test \
  -e POSTGRES_PASSWORD=support_test_local_only postgres:16
docker exec shiftmate-support-board-pg16 pg_isready -U support_test -d shift_calendar_support_test
npm run test:support-board-integration
docker stop shiftmate-support-board-pg16
```

## 배포와 롤백

2026-12-06 주소 이전: [FE 웹 배포 가이드](../../shift_calendar/_docs/app_store_web/DEPLOY_GUIDE.md#2026-12-06-문의-게시판-이용-규칙-신규-정적-페이지-배포-준비)의 HTML을 www에 배치하고 외부 GET200·SHA-256 및 기존 페이지 회귀를 확인한 뒤 서버를 Stage → 운영 순으로 배포한다. 활성 계정의 capabilities에서 `builtin-v1` 및 새 URL·기존 동의 `accepted: true`를 확인한다. 외부 설정이 이미 명시되어 있으면 같은 내용/버전인지 확인하고 두 설정을 함께 전환한다. 운영 문제 시 `SUPPORT_BOARD_TERMS_VERSION=builtin-v1`과 해당 환경의 기존 API HTML HTTPS 주소를 `SUPPORT_BOARD_TERMS_URL`에 지정해 먼저 링크만 복구한다. 기본 API origin과 프로필 이미지 설정, 게시판 모드·DB는 변경하지 않는다. 구 앱이 서버 URL을 읽으므로 FE 재빌드는 필요하지 않다.

로컬과 Stage에서 증분 적용, 구 서버·탈퇴 워커 호환, 운영자 권한, 약관 동의, 두 사용자와 운영자의 공개·비공개 범위, 동시 작성과 탈퇴를 검증한다. 게시판을 처음 적용하는 DB에는 백업과 대상 DB를 확인한 뒤 `add_support_board.sql`, `add_support_board_other_category.sql`, `add_support_board_operator_accounts.sql` 순서로 실행하고 `OFF` 상태로 새 서버를 배포한다. 공개 게시물 보존 방식과 본문 내 개인정보 처리 기준은 출시 단계에서 스토어 계정 삭제 안내와 대조한다. [Apple 계정 삭제 안내](https://developer.apple.com/help/app-review/guideline-reference/5-1-1-account-deletion/) · [Google Play 사용자 데이터 정책](https://support.google.com/googleplay/android-developer/answer/10144311?hl=ko)

게시판이 이미 설치된 Stage DB에는 `add_support_board_other_category.sql`을 먼저 실행한다. SQL은 5초 잠금 대기 상한 아래 `public.support_posts.category`에 걸린 CHECK의 이름과 정의를 조회하고, 검증된 기존 세 유형 제약을 같은 이름으로 교체한다. 네 유형 제약이 적용된 DB에서 다시 실행하면 그대로 완료한다. 예상과 다른 제약 상태에서는 오류를 반환하므로 대상 스키마를 확인한다. [PostgreSQL 제약 정의 조회](https://www.postgresql.org/docs/16/functions-info.html#FUNCTIONS-INFO-CATALOG-TABLE)

Stage API를 적용한 뒤 Flutter에서 기타 글의 공개·비공개 작성과 승인 전후 목록·상세, 기존 분류의 조회·작성을 인수한다. 이전 API 이미지가 필요한 경우 확장 스키마와 저장된 `OTHER` 행을 유지한다.

신규 작성 장애는 `READ_ONLY`, 공개 범위 문제는 `OFF`로 완화한다. 이전 서버 이미지로 복구할 때 증분 스키마와 문의 데이터는 보존하고 기존 탈퇴 FK 동작을 확인한다. 복원된 백업에서는 이미 삭제된 계정의 작성자 연결 제거를 재적용한다.
