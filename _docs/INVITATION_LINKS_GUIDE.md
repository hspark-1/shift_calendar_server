# 카카오톡 친구·그룹 공유 초대

친구는 초대 정보를 앱에서 확인하고 요청 버튼을 누르면 기존 요청·알림을 사용한다. 상대방의 수락은 기존 API가 처리한다. 그룹은 사용자 확인 후 활성 `MEMBER`로 가입한다. 링크 발급, 앱 조회, 카카오 메시지 미리보기, 웹 방문에는 사용 이력이 생기지 않는다.

## API 계약

아래 경로는 `/api/v1` 기준이다. 신규 초대 API는 Bearer JWT와 가입 프로필 완료가 필요하며 `success/data/request_id` 또는 `success/error/request_id`를 반환한다. 초대 URL의 경로 토큰을 SDK에서 추출한 뒤 JSON 본문으로 보낸다. 예제의 값은 형식 설명용이다. [경로별 OpenAPI](../src/openapi/invitationOpenApi.json).

| 메서드·경로 | 요청 | 결과 |
|---|---|---|
| `POST /invitations` | `{"invite_type":"FRIEND_INVITE"}` 또는 그룹 유형과 `group_id` | `201`. `invitation_id`, `invite_type`, `invite_token`, `invite_url`, `inviter_name`, `group_name`, `expires_at` |
| `POST /invitations/resolve` | `{"invite_token":"<발급된 토큰>"}` | `200`. 친구는 대상 ID·이름·사진 및 관계 상태, 그룹은 ID·이름·발급자 이름·활성 인원수 및 참여 상태 |
| `POST /friend-requests` | 기존 `addressee_user_id`·선택 `message`와 선택 `invite_token` | `201`. 기존 친구 요청 DTO. 대상과 토큰의 초대자 ID가 같아야 한다. |
| `POST /invitations/accept` | `{"invite_token":"<발급된 토큰>"}` | `200`. `JOINED`, `ALREADY_MEMBER`, 또는 `DIRECT_INVITATION_PENDING` |
| `DELETE /invitations/{invitation_id}` | 발급자의 Bearer JWT | `200`. `invitation_id`, `revoked_at`. 재시도에서 첫 폐기 시각을 돌려준다. |

- 친구 조회의 `CAN_REQUEST`만 새 요청으로 연결한다. `INCOMING_PENDING`, `OUTGOING_PENDING`에는 `data.request_id`가 오므로 기존 친구 요청 화면에 사용한다. `SELF`와 `ALREADY_FRIENDS`는 별도 상태다. 관리 프로필 이미지 URL이 반환되면 기존 이미지 API처럼 인증 헤더를 첨부한다.
- 유효한 친구 초대 상세는 초대자에게 등록된 전화번호가 있으면 `friend.phone_last4`를 네 자리 문자열로 반환한다. 맨 앞이 0인 끝자리도 문자열로 보존한다. 가입 완료 게이트와 기존 `private, no-store` 응답 정책을 적용한다. 초대 발급·공개 웹·그룹 초대 상세에서는 이 필드를 제공하지 않는다. [ADR-0075](DECISIONS.md#adr-0075--친구-초대-상세에-초대자-전화번호-끝-4자리만-제공한다)
- 그룹에서 `DIRECT_INVITATION_PENDING`을 받으면 `direct_invitation_id`를 기존 `PUT /group-invitations/{id}/respond`로 연결한다. `JOINED`·`ALREADY_MEMBER`에서만 그룹 캘린더로 이동한다. 현재 구조에서는 사용자 참여 확인이 가입 단계다. 로그인·가입 절차 동안의 토큰 보관과 복원은 앱이 담당한다.
- 만료·폐기는 `410`, 잘못된 대상이나 발급 권한 부족은 `403`, 미존재 또는 비활성 발급자는 `404`다. 링크 한도 초과·재사용 및 기존 그룹 정원 초과는 `409`, 사용자별 요청 제한은 `429`와 `Retry-After`를 사용한다. 기존 친구 요청의 본인·대기·친구 충돌 코드는 보존한다.
- **Behavior change** 공유 링크에 한해 친구 관계가 없는 사용자도 그룹에 직접 가입할 수 있다. 발급과 수락 시 발급자의 활성 `OWNER`·`ADMIN` 권한을 확인한다. 지정 사용자 초대에는 기존 친구 조건을 적용한다. 새 멤버의 근무표와 개인 일정 공개는 기존 그룹 공개 조건을 따른다. [공개 규칙](GROUP_API_GUIDE.md#그룹-레벨0-기본-열람-2026-11-12-behavior-change).

## DB와 운영

환경별 DB 백업과 대상 확인 후 `migrations/add_invitation_links.sql` 전체를 수동 적용한다. 기존 데이터에 대한 seed나 backfill은 필요 없다. API 시작 시 기능이 켜져 있으면 마이그레이션 테이블을 확인한다. Stage와 운영은 서로 다른 DB·공개 origin을 사용한다.

| 환경 설정 | 기본값 또는 값의 출처 |
|---|---|
| `INVITATION_LINKS_ENABLED`, `INVITATION_PUBLIC_ORIGIN` | 기본 `false`. 활성화 시 환경별 초대 HTTPS origin 필수 |
| `FRIEND_LINK_TTL_DAYS`, `FRIEND_LINK_MAX_USES` | 30일, 30회 |
| `GROUP_LINK_TTL_DAYS`, `GROUP_LINK_MAX_USES` | 7일, 30회. 그룹 정원은 기존 `GROUP_MEMBER_LIMIT` 적용 |
| `INVITATION_ISSUE_LIMIT_PER_MINUTE`, `INVITATION_RESOLVE_LIMIT_PER_MINUTE` | 인증 사용자 기준 10회, 60회 |
| `INVITATION_ACCEPT_LIMIT_PER_MINUTE`, `INVITATION_FRIEND_REQUEST_LIMIT_PER_MINUTE` | 인증 사용자 기준 각 20회 |
| `INVITATION_KAKAO_LINK_SCHEME` | 환경별 Kakao 앱 스킴. 지정하면 모바일 웹에서 “ShiftMate 앱 열기” 버튼을 제공 |
| `INVITATION_ANDROID_PACKAGE_NAME`, `INVITATION_ANDROID_CERT_SHA256` | 실제 APK manifest의 패키지명과 동일 APK의 서명 인증서 SHA-256. 연동 시 둘 다 지정 |
| `INVITATION_IOS_APP_ID` | 실제 서명 앱 entitlement에 해당하는 `<App ID Prefix>.<Bundle ID>` |

그룹 쓰기는 기존 그룹 행을 잠근다. 친구 요청은 기존 사용자 쌍 잠금을 사용한다. 둘 다 실제 결과 행과 사용 이력·누적 횟수를 같은 트랜잭션에서 커밋한다. 그룹 삭제·발급 권한 회수 시 DB 트리거가 링크를 폐기해 권한이 복원돼도 과거 링크는 다시 열리지 않는다. 발급자가 탈퇴 처리 중이면 조회·수락을 차단하고 물리 삭제 FK가 링크·관련 이력·한도 행을 정리한다. 수신자가 탈퇴해 이력이 삭제되어도 누적 사용은 보존한다.

## 웹과 플랫폼 연결

- 공개 `GET /invite/{token}`은 링크 유효 여부를 확인한 뒤 공통 설치·실행 안내를 제공한다. 만료·폐기·미존재는 같은 웹 안내를 표시한다. iOS와 Android 설치 대상은 기존 앱 버전 정책을 사용한다. 카카오 인앱 브라우저에서 앱 열기가 제한되면 외부 브라우저로 열거나, 설치 후 초대 메시지를 다시 연다.
- 기존 HTTPS 가상 호스트에 [Nginx location 예시](app_store_web/invitation-locations.conf.example)를 병합한다. 실제 환경의 upstream을 연결하고 `nginx -t`로 검증한다. 프록시·CDN이 초대 경로의 원문이나 Referer, API JSON 본문을 기록하지 않는지 확인한다.
- 같은 origin의 `/.well-known/assetlinks.json` 및 `/.well-known/apple-app-site-association`가 HTTPS에서 리다이렉트 없이 `200 application/json`을 반환해야 한다. 설정이 없는 플랫폼에는 `404`를 반환한다. Android 릴리스 manifest의 `autoVerify`와 `/invite/` 경로, iOS 릴리스의 Associated Domains·경로 수신 및 실제 배포용 서명에서 검증한다. [Android 연결 규격](https://developer.android.com/training/app-links/configure-assetlinks) · [Apple 연결 규격](https://developer.apple.com/documentation/xcode/supporting-associated-domains).
- Flutter는 친구·그룹 템플릿에서 동적 토큰을 전달하고 하나의 초대 수신 처리를 사용한다. 템플릿 ID와 운영 도메인 연결은 공유 쪽에서 관리한다. 링크 진입 로그에는 카카오 미리보기나 자동 방문도 포함될 수 있다. 공유 성공은 별도 웹훅으로 집계할 수 있다. [카카오 공유 Flutter 문서](https://developers.kakao.com/docs/ko/kakaotalk-share/flutter-link).

## 공개 웹 조회

- `POST /api/v1/invitations/public-status`에 `{"invite_token":"<발급된 토큰>"}`을 보낸다. 유효하면 `200`과 `data.invite_type`, 설정된 경우 `data.app_scheme`을 반환한다. 초대자 이름, 사용자·그룹 ID, 토큰과 사용 이력은 응답에 포함하지 않는다.
- 토큰 형식 오류는 `400 VALIDATION_ERROR`, 조회할 수 없는 링크는 `404 INVITATION_NOT_FOUND`, 기능을 끄면 `404 INVITATIONS_DISABLED`다. 브라우저는 토큰을 API URL 대신 JSON 본문으로 보낸다.
- www의 정확한 `/invitation-status` 경로를 API에 연결한다. Origin 확인, 1 KiB 본문 제한, IP 기준 요청 제한과 `no-store`를 적용한다. [OpenAPI](../src/openapi/invitationOpenApi.json)

## 검증과 롤백

`npm run test:invitation-integration`은 포트 55439의 폐기 가능한 PostgreSQL 16 전용 DB를 초기화하고 증분 migration 재적용, 실제 JWT HTTP, 요청·가입·차감 경쟁 조건, 접근 로그 마스킹을 검증한다. 앱 배포 전 Stage에서 비로그인·가입 완료 및 iOS·서명 APK 양쪽 실기기를 인수한다.

서버는 `context=invitation_api`에서 확인한 발급·조회·웹 진입·친구 요청·그룹 가입·폐기를 출력한다. `request_id`와 `invitation_id`를 조회 필드로 사용한다. 초대 기반 친구 성립은 `invitation_redemptions.friend_request_id`로 연결된 친구 요청의 `ACCEPTED`를 기준으로 집계할 수 있다.

장애 시 `INVITATION_LINKS_ENABLED=false`로 API와 웹 노출을 중단하고 필요하면 이전 이미지나 Nginx 설정을 복구한다. 증분 테이블과 이미 생성된 친구 요청·그룹 멤버십은 보존한다. [서버 배포 원칙](DEPLOYMENT_GUIDE.md).
