## merge test

## 2026-12-21 카카오톡 초대 웹 조회 복구

- [DONE] (BE) 웹에서 초대 종류를 확인하는 공개 상태 API를 추가했다.
  - 목적 — www 웹 안내에서 유효한 공유 링크를 확인할 수 있게 한다.
  - 변경과 영향 — 기존 공개 메타데이터 조회를 `POST /api/v1/invitations/public-status`에 연결했다. 조회는 사용 이력을 만들지 않으며 응답은 초대 유형과 선택 앱 스킴을 제공한다. [공개 조회 계약](INVITATION_LINKS_GUIDE.md#공개-웹-조회) · [ADR-0079](DECISIONS.md#adr-0079--초대-웹에는-유형만-반환하는-공개-상태-조회를-제공한다)
  - 검증 — 격리 PostgreSQL 16의 초대 HTTP 통합 테스트 10건을 통과했다. 두 유형 공개 조회 및 무차감, 만료·폐기, 토큰 비노출과 로그인한 계정의 실제 친구 요청·그룹 가입을 확인했다.
  - 롤백 — www 프록시와 이전 안내를 복구한 다음 직전 API 이미지를 적용한다. 새 DB migration은 없다.
- [TODO] (Release/Infra) 운영 www 프록시와 HTML을 관리자 권한으로 적용하고 모바일 카카오톡에서 신규 메시지 두 종류를 검증한다.

# 작업 일지

## 2026-12-21 iOS 1.5.0 최소 호환 번호 4 적용

- [DONE] (BE/Release) iOS 1.5.0 최소 호환 번호 4 정책을 준비했다.
  - 목적 — 같은 1.5.0 출시 범위인 iOS에도 호환 4를 적용한다. 한국 App Store의 공개 시각은 12월 21일 18:55:43 KST이며 이전 배포 후 Stage·운영 응답에서 iOS 최소 3을 확인했다.
  - 변경과 영향 — iOS 최소 4 및 OpenAPI 예시를 반영했다. 호환 3 이하는 App Store 필수 업데이트를 안내받는다. Android APK 최소 4, Play 최소 2다. [정책과 롤백](APP_VERSION_POLICY.md#ios-app-store-150-빌드-1-최소-호환-4-2026-12-21)
  - 검증 — Node 22 TypeScript 빌드와 앱 버전 정책 테스트 20건을 통과했다. 실제 HTTP에서 세 채널의 최소값, 기존 응답 계약, iOS 최소 3 완화를 검증했다.
  - 롤백 — iOS 최소값을 3으로 복원해 배포한다.
- [TODO] (Release) 비공개 `main`에 병합하고 두 환경의 iOS 응답과 health/readiness를 확인한다.

## 2026-12-20 앱 1.5.0 빌드 13 서버 배포 준비

- [DONE] (BE/Release) Android 직접 배포 1.5.0 빌드 13의 서버 정책을 준비했다.
  - 목적 — 빌드 13을 제공하고 호환 3 이하의 직접 설치 앱이 업데이트하도록 안내한다.
  - 변경과 영향 — 직접 배포 최소·최신 호환 번호 4, 내부 빌드 13, 표시 빌드 1과 APK 메타데이터를 정본 및 OpenAPI에 반영했다. iOS 최소 3과 Play 최소 2를 적용한다. 이 변경을 위한 DB migration이나 환경변수 추가는 없다. [정책과 파일 정보](APP_VERSION_POLICY.md#android-직접-배포-apk-150-내부-빌드-13-2026-12-20)
  - 테스트 — 로컬 APK의 66,463,194바이트·SHA-256·manifest·ZIP CRC와 기존 배포와 동일한 단일 v2 서명을 확인했다. FE 실행 기록에서 빌드 13의 호환 4를 확인했다. TypeScript 빌드와 정책 테스트 20건을 통과했다. 전체 회귀는 185건 통과, 20건 건너뜀, 3건 실패다. 변경 전 `fb44671`에서도 Apple Stage SQL과 운영 Compose 부재, Apple 운영 가이드 문구 불일치로 같은 3건이 실패했다.
  - 롤백 — 다운로드와 설치에 문제가 없다면 직접 배포 최소값을 3으로 완화한다. 파일이나 설치에 문제가 있으면 직전 정상 서버 이미지 또는 빌드 11·최소 3 정책을 복구한다. [ADR-0078](DECISIONS.md#adr-0078--android-직접-배포-150-빌드-13의-최소-호환-번호를-4로-올린다)
- [TODO] (Release) 공식 APK 공개와 외부 전체 GET 검증을 마친 뒤 서버를 배포한다.
  - 공식 APK URL은 준비 시점에 404였다. 한국 App Store 조회 결과는 1.4.0이었다.
  - 공개 APK의 크기·해시·서명을 로컬 원본과 대조한 뒤 `develop`을 공개 푸시하고 비공개 `main`에 실제 병합한다. Stage와 운영의 정책 응답·health/readiness 및 기존 직접 설치 앱의 필수 업데이트를 확인한다. [배포 절차](DEPLOYMENT_GUIDE.md#개발배포-브랜치-병합-원칙-2026-11-13)

## 2026-12-20 문의 답변 바로가기 서버 배포 준비

- [DONE] (BE/Release) 문의 답변 바로가기의 서버 변경을 검증했다.
  - 목적 — 알림을 만든 공식 답변으로 이동하는 서버 계약을 Stage와 운영에 반영한다.
  - 변경과 영향 — 기존 알림 목록의 지원 표시, 문의 작성자 전용 대상 답변 조회, OpenAPI를 검토했다. 기존 알림 저장소를 사용한다. [서버 계약](SUPPORT_BOARD_SERVER_GUIDE.md#알림에서-답변-바로가기)
  - 검증 — TypeScript 빌드와 격리 PostgreSQL 16 통합 10건을 통과했다. 지원하는 앱의 목록 액션, 긴 문의의 목표 답변, 구버전 응답, 숨김·철회·타 계정 접근과 푸시 데이터 범위를 확인했다.
  - 롤백 — 직전 서버 이미지로 복구하면 알림 목록의 새 버튼 노출을 중단할 수 있다.
  - 다음 — 비공개 병합본의 회귀와 자동 배포를 확인한 뒤 Stage 신규 앱에서 답변 이동과 뒤로가기를 인수한다.

## 2026-12-20 문의 답변 알림 바로가기 구현

- [DONE] (BE) 문의 답변 알림에 **답변 보기**와 작성자 전용 답변 조회를 추가했다.
  - 목적 — 알림에서 페이지를 순회하지 않고 해당 공식 답변을 열 수 있게 한다.
  - 변경과 영향 — 신규 `SUPPORT_REPLY`에 두 대상 ID를 저장하고 지원 앱의 목록 응답에서 버튼을 구성한다. 문의 상세는 `focus_reply_id`로 작성자에게만 해당 답변을 제공한다. [서버 계약](SUPPORT_BOARD_SERVER_GUIDE.md#알림에서-답변-바로가기)
  - 검증 — TypeScript 빌드와 PostgreSQL 16 게시판 통합 10건을 통과했다. 구버전·신규 알림 목록, 긴 대화의 정확한 답변 조회, 읽기 전용, 숨김·철회·타 계정 제외와 푸시 데이터 범위를 확인했다. 전체 회귀는 185건 통과, 20건 생략, 기존 Apple 배포 파일·가이드 관련 3건 실패다.
  - 롤백 — 이번 서버 변경을 되돌리면 새 액션의 응답 생성을 중단한다. 저장된 알림과 기존 푸시 작업은 기존 서버에서 처리한다.
  - 다음 — Stage에서 이전 앱 및 새 앱으로 교차 버전 인수를 수행한다.

## 2026-12-20 문의 답변 알림 작업 결과 보고서

- [DONE] (BE/문서) 문의 답변 알림 작업 결과 보고서를 작성했다.
  - 목적 — 서버 구현 완료 범위, 검증 결과와 Stage 인수 항목을 전달한다.
  - 변경과 영향 — `61e9854`의 저장·조회·발송 결과, 전체 회귀 결과, 배포와 롤백 범위를 문서에 기록했다. [작업 결과 보고서](SUPPORT_REPLY_NOTIFICATION_IMPLEMENTATION_REPORT.md) · [프로젝트 컨텍스트](PROJECT_CONTEXT.md#문의-게시판-공식-답변-푸시-2026-12-20-adr-0076)
  - 파일 역할·의존성·사용 예 — 보고서는 관리자 답변 API, 기존 알림·푸시 경로와 통합 테스트 결과를 참조한다. Stage에서 알림 탭 표시와 기기 푸시를 인수할 때 확인 기준으로 사용한다.
  - 테스트 — TypeScript 빌드와 격리 PostgreSQL 16 게시판 통합 10건 및 알림 목록 보강 HTTP 검증을 통과했다. 전체 회귀는 185건 통과, 20건 건너뜀, 공개 `develop`에서도 확인된 Apple 관련 3건 실패다.
  - 롤백 — 신규 보고서와 프로젝트 컨텍스트의 연결 항목을 되돌린다.
  - 다음 — Stage에서 실제 앱 알림 탭과 기기 알림 수신·이동을 확인한다.

## 2026-12-20 기존 변경사항 커밋 검증

- [DONE] (BE) 친구 초대 상세와 문의 답변 알림의 기존 변경을 기능별로 정리했다.
  - 목적과 변경 — 두 기능을 독립적으로 검토하고 되돌릴 수 있도록 각각의 서버 코드·OpenAPI·문서·테스트를 별도 커밋으로 묶었다. [초대 계약](INVITATION_LINKS_GUIDE.md#api-계약) · [답변 알림 계약](SUPPORT_BOARD_SERVER_GUIDE.md#공식-답변-알림)
  - 검증 — TypeScript 빌드와 PostgreSQL 16 통합 테스트에서 초대 9건, 문의 게시판 10건이 통과했다. 전체 회귀는 185건 통과, 20건 건너뜀, 3건 실패였다. 공개 `develop`의 변경 전 커밋에서도 Apple Stage SQL·운영 Compose 파일 부재와 Apple 운영 가이드 문구 불일치로 같은 3건이 실패했다.
  - 영향과 롤백 — 적용 범위는 두 기능의 서버 API·문서·테스트다. 필요 시 해당 기능의 커밋을 개별적으로 되돌린다.

## 2026-12-20 문의 답변 알림 목록 서버 작업 문서

- [DONE] (BE/문서) 문의 답변 알림의 목록 저장과 조회 계약을 문서화했다.
  - 목적 — 기기 푸시 수신과 관계없이 작성자가 알림 탭에서 답변 알림을 확인할 수 있게 한다.
  - 변경과 영향 — 공식 답변 트랜잭션, 알림 목록·미읽음 API, 발송 설정, 배포 인수 절차를 정리했다. [서버 작업 문서](SUPPORT_REPLY_NOTIFICATION_SERVER_PLAN.md)
  - 파일 역할·의존성·사용 예 — 서버 작업 문서는 게시판 운영 서비스와 기존 알림 서비스를 연결하는 계약이다. Stage에서 전체 푸시 OFF인 작성자의 미읽음과 목록 표시를 확인할 때 사용한다.
  - 테스트 — 격리 PostgreSQL 16에서 실제 HTTP 요청으로 전체 푸시 OFF일 때 작성자의 목록 1건·미읽음 1건·발송 작업 0건, 목록 조회 후 미읽음 0건, 타 계정과 미인증 요청의 접근 제한을 확인했다. 기존 서버 소스로 확인한 결과다.
  - 롤백 — 서버 작업 문서와 이번 문서 연결 변경을 되돌린다.

## 2026-12-20 문의 게시판 공식 답변 푸시

- [DONE] (BE) 앱 관리자 공식 답변에 작성자 알림을 연결했다.
  - 목적 — 문의 작성자가 다른 관리자의 새 공식 답변을 확인할 수 있게 한다.
  - 변경과 영향 — 작성자와 답변 운영자 계정이 다를 때만 같은 트랜잭션에 알림과 대기 작업을 기록한다. 알림은 고정 문구로 표시하고 기존 전체 푸시 설정을 적용한다. 앱 관리 API와 알림 허용 타입에 적용했다. [공식 답변 알림](SUPPORT_BOARD_SERVER_GUIDE.md#공식-답변-알림)
  - 테스트 — TypeScript 빌드와 격리 PostgreSQL 16 게시판 통합 10건을 통과했다. 모의 발송기로 공개·비공개 답변, 본인 문의, 작성자 추가 설명, 동시 재시도, 전체 푸시 OFF와 푸시 데이터 범위를 확인했다. 전체 서버 회귀는 185건 통과·20건 건너뜀·Apple 인증 검증 3건 실패다. 별도 운영 파일 2개가 없는 점과 Apple 가이드의 기존 문구 불일치를 확인했다.
  - 롤백 — 이번 서버 코드와 API 명세 변경을 되돌린다. 이미 적재된 작업에는 기존 worker의 전달 정책이 적용된다.
  - 다음 — Stage와 운영 배포, 실제 기기 발송 확인을 인수한다.

## 2026-12-15 친구 초대 전화번호 끝 4자리

- [DONE] (BE) 인증된 친구 초대 상세 응답에 초대자 전화번호 끝 4자리만 추가했다.
  - 목적과 변경 — 초대한 계정을 쉽게 확인할 수 있도록 가입 완료 후 유효한 친구 초대 링크를 조회할 때만 PostgreSQL에서 끝 4자리를 선택해 `friend.phone_last4`로 반환한다. 등록 번호가 없는 계정은 항목을 생략한다. [ADR-0075](DECISIONS.md#adr-0075--친구-초대-상세에-초대자-전화번호-끝-4자리만-제공한다)
  - 영향 범위 — 초대 상세 서비스, OpenAPI와 초대 HTTP 통합 테스트. 기존 DB 컬럼을 사용한다.
  - 테스트 — TypeScript 빌드와 전용 PostgreSQL 16에서 인증·가입 게이트, 앞자리 0 보존, 등록 번호가 없는 경우, 공개 웹과 그룹 초대 제외를 포함한 9건을 통과했다. 검증용 계정은 로컬 테스트 컨테이너에서만 생성했다.
  - 롤백 — 초대 상세의 필드와 OpenAPI 변경을 되돌린다. Flutter는 필드가 없으면 번호 줄을 표시하지 않는다.

## 2026-12-15 카카오톡 초대 서버 병합 및 배포

- [DONE] (BE) 공유 초대 서버를 현재 develop에 병합했다.
  - 목적 및 변경 — 기존 앱 계약을 보존하며 Stage에서 친구·그룹 초대를 연동할 수 있게 했다. 초대 커밋과 develop의 근무 타입 삭제 로깅 변경을 함께 반영하고 ADR-0074에 초대 정책을 기록했다.
  - 영향 범위 — 초대 API·웹, 기존 친구·그룹 서비스의 초대 연동, 근무 타입 삭제 로그, 범용 DB 증분 SQL과 관련 문서다.
  - 검증 — 비공개 배포 설정과 APK 1.4.0 정책을 보존한 임시 병합본에서 TypeScript 빌드, 전체 회귀 247건 통과·20건 생략, PostgreSQL 16 초대 통합 9건 통과, npm 감사 높음·치명적 0건을 확인했다.
- [TODO] (Release) 공개 develop을 비공개 main에 병합하고 Stage와 운영 배포를 인수한다.
  - 환경 — Stage DB migration과 환경변수는 운영자가 적용한다. 운영은 초대 기능을 비활성 상태로 배포한다.
  - 검증 및 롤백 — Stage 초대 설정과 DB 권한, 두 환경의 health와 앱 업데이트 정책을 확인한다. 이상 시 직전 검증 이미지로 복구하고 증분 DB 객체와 사용 데이터를 보존한다.

## 2026-12-14 근무 타입 삭제의 사용 중 응답 분류

- [DONE] (BE/Observability) 사용 중인 근무 타입의 삭제 거절을 운영 오류에서 구분했다.
  - 목적 — 활성 근무표를 보호하기 위한 `409 IN_USE`를 장애 조사에서 구분한다.
  - 변경과 영향 — 삭제 컨트롤러는 `IN_USE`에 기존 409 응답을 반환하고, 완료 이벤트는 `INFO`와 `expected_conflict=IN_USE`를 기록한다. 해당 분기의 앱 오류 로그를 생략하며 실제 500은 기존 앱 오류와 HTTP 오류 로그를 기록한다. [컨트롤러](../src/controllers/calendarController.ts), [HTTP 완료 이벤트](../src/middlewares/rawHttpPayloadLog.ts), [ADR-0073](DECISIONS.md#adr-0073--사용-중인-근무-타입의-삭제-거절을-info로-기록한다)
  - 검증 — TypeScript 빌드와 로컬 HTTP 로깅 테스트 13건을 통과했다. 운영 Grafana의 API Payload 로그 조회 패널 수정본을 저장하고, 제보된 409는 표시되지 않고 근무 타입 조회 200은 표시되는 것을 확인했다. [테스트](../test/rawHttpPayloadLog.test.cjs)
  - 롤백 — 서버 변경은 이번 로깅 및 회귀 테스트 diff를 되돌린다. Grafana의 API Payload 로그 조회 쿼리에서 추가한 메서드·경로·상태 필터를 제거한다.
  - 다음 — 서버 변경은 배포 후 운영 로그에 반영된다. 이미 저장된 앱 오류는 Loki 보존 정책을 따른다.
- [TODO] (BE/Observability) API 요청과 앱 로그의 오류 분류를 공통화한다.
  - 문제 — 현재 컨트롤러의 `res.locals.shift_type_in_use`, HTTP 완료 미들웨어의 예외 조건, Grafana의 메서드·경로·상태 필터에 같은 업무 규칙이 흩어져 있다. 정상적인 업무 거절이 추가될수록 라우트별 조건도 늘어난다.
  - 개선 방향 — 컨트롤러가 타입이 지정된 공통 응답 메타데이터로 공개 오류 코드와 업무 결과를 전달하고, 공유 정책이 앱 로그와 HTTP 완료 이벤트의 수준을 결정하는 방안을 검토한다. 명시적으로 분류된 업무 거절은 `INFO`, 나머지 `4xx`는 기존 `WARN`, `5xx`는 `ERROR`로 처리한다. 분류 기준은 서버가 설정한 값만 사용한다.
  - 시작 범위 — `409 IN_USE`를 첫 전환 사례로 사용한다. Grafana는 공통 구조화 분류 필드로 조회하도록 전환하고 기존 로그를 조회하는 동안 현재 필터를 호환 조건으로 검토한다. [ADR-0073](DECISIONS.md#adr-0073--사용-중인-근무-타입의-삭제-거절을-info로-기록한다)
  - 완료 기준 — 기존 HTTP 상태·응답 본문을 보존한다. `IN_USE`의 `INFO`, 다른 `409`와 인증·입력 오류의 기존 `WARN`, 실제 `500`의 `ERROR`, 배포 전후 로그의 Grafana 조회를 확인한다. 추가 사례에서 HTTP 미들웨어나 대시보드에 라우트별 예외를 추가할 필요가 없는지도 검증한다.

## 2026-12-14 Android 직접 배포 APK 1.4.0 (내부 빌드11)

- [DONE] (BE) 공개된 1.4.0 APK를 직접 배포 정책에 등록했다.
  - 목적 및 변경 — Android 앱 설정에서 빌드 10에서 11로 업데이트할 수 있도록 최신 대상과 파일 메타데이터를 갱신했다. 앱 출시본의 호환 번호가 3이므로 Android 직접 배포의 최소·최신은 3/3이다. iOS 1.4.0의 App Store 공개를 확인했으며 iOS 최소 3과 Play 최소 2를 적용한다.
  - 검증 — 공개 APK 전체 GET이 로컬 출시 원본과 바이트 단위로 같았다. 66,167,950바이트, SHA-256, 패키지·버전·내부 번호, 이전 공개본과 동일한 단일 v2 서명과 ZIP CRC를 확인했다. TypeScript 빌드와 앱 정책 테스트 20건을 통과했다.
  - 영향 및 롤백 — Android APK 채널의 최신 출시 메타데이터 변경이다. 장애 시 빌드 10 정책을 다시 적용한다. [정책 문서](APP_VERSION_POLICY.md#android-직접-배포-apk-140-내부-빌드11-2026-12-14).
- [TODO] (Release) Stage·운영에 반영해 세 채널 정책과 readiness를 인수한다. 최소 호환 4는 호환 4인 출시본 공개 뒤 재검토한다.

## 2026-12-14 카카오톡 친구·그룹 초대 서버 작업 계획

- [DONE] (BE/설계) 기획서 v1.0을 서버 코드·DDL·도면과 대조해 구현 범위와 순서를 정리했다.
  - 목적 — 전화번호 없이 친구를 요청하고, 개인·단체 채팅방에서 공유한 한 개의 링크로 여러 사용자가 그룹에 참여하도록 한다.
  - 변경 및 검증 — 아래 계획에 API 계약 초안, DB 및 운영 영향, 검증·롤백 조건을 기록했다. `develop`의 서버 소스와 `migrations/final_schema.sql`, `schema.drawio`, `visibility_flow.drawio`를 확인했다. 제품 코드·DB·배포 설정은 적용 전이다.
  - 롤백 — 이 작업 일지 항목을 되돌리면 된다.

### [DONE] (BE/Web) 친구·그룹 초대 링크 구현

- 목적 및 변경 — 발급·조회·그룹 참여·폐기와 기존 친구 요청 연동을 구현했다. 친구 요청은 수신자가 명시적으로 보내며, DB에는 링크 원문이 저장되지 않는다. 공유 링크로만 비친구 그룹 가입을 허용하고 기존 지정 초대·그룹 정원·캘린더 공개 정책을 적용한다.
- 영향 범위 — 증분 SQL 1개, 신규 API와 공개 웹 3개 경로, 기존 친구 요청·그룹 가입 서비스, OpenAPI·환경 예시·DB 도면. 기능 플래그 기본값은 `false`다. [서버 가이드](INVITATION_LINKS_GUIDE.md) · [ADR-0074](DECISIONS.md#adr-0074--공유-초대-링크와-지정-사용자-초대의-권한-경계).
- 검증 — TypeScript 빌드, 폐기 가능한 PostgreSQL 16의 실제 HTTP 통합 9건, 로컬 Nginx 구문 검사 통과. 증분 SQL 2회 적용, 친구 요청·알림 롤백, 다인 참여 및 경합, 사용량·정원, 권한 회수·탈퇴, 로그 마스킹과 양 플랫폼 연결 파일의 직접 응답을 확인했다. 공개 develop 전체 회귀는 184건 통과·20건 건너뜀·3건 실패였다. Apple Stage migration 파일·운영 Compose 파일·Portal 가이드 관련 실패 3건은 별도 변경 전 HEAD에서 동일하게 재현됐다.
- 롤백 — `INVITATION_LINKS_ENABLED=false`로 노출을 중단하고, 필요 시 이전 이미지와 Nginx 설정을 복원한다. 증분 테이블과 기존에 생성된 친구 요청·그룹 멤버십은 보존한다.

- [TODO] (Release) 운영 도메인 확정 후 Stage·운영 DB migration과 Nginx 연결을 적용한다. 출시 서명·플랫폼 파일·카카오 메시지에서의 iOS/Android 실행과 설치 경로를 실제 기기에서 인수한다. 이 작업에서 운영 설정이나 콘솔은 변경하지 않았다.

아래는 구현 전 검토 기록이다. 실제 API·운영 계약은 위 서버 가이드를 따른다.

#### 1. 구현 전에 확정할 정책

| 항목 | 현재 서버에서 확인한 사실 | 구현안 |
|---|---|---|
| 비친구 그룹 가입 | 지정 사용자 초대는 발급·수락 모두 친구 관계를 확인한다. 발급 권한은 현재 `OWNER`·`ADMIN`이다. | 기획의 단체방 사용 사례를 위해 유효한 **공유 링크에서만** 비친구 직접 가입을 허용하는 안을 우선 검토한다. 승인되면 가입 후 기존 그룹 공개 규칙에 따라 비친구 간 근무표가 보일 수 있다. 개인 일정에는 기존 친구·레벨·비공개 규칙을 적용한다. 지정 사용자 초대에는 기존 조건을 적용한다. |
| 그룹 사전 승인·표시 | 그룹에는 가입 승인 요청, 그룹 이미지 및 소개 필드가 없다. 기존 지정 초대는 초대받은 사람의 수락으로 가입된다. | 1차는 사용자 참여 확인 후 `MEMBER` 가입을 기준으로 한다. 관리자 승인이나 그룹 이미지·소개가 필수로 확정되면 스키마와 별도 흐름을 산정한다. |
| 친구 요청 차단 | `can_view=false`는 캘린더 열람 제한이다. 확인한 친구 요청 경로에는 사용자 차단 검사나 일반 사용자 차단 모델이 없다. 게시판 차단은 게시판 도메인에 속한다. | 기획의 차단 예외에는 적용할 별도 정책과 데이터 출처가 필요하다. 기존 캘린더 ACL과 게시판 차단의 의미를 보존한다. |
| 링크 수명과 한도 | 기존 그룹 상한은 `GROUP_MEMBER_LIMIT` 기본 20명이다. 기존 지정 초대 TTL은 기본 7일이다. | 기획의 초기값인 친구 30일·30회, 그룹 7일·30회를 링크별 기본값 후보로 둔다. 그룹 정원은 기존 설정을 그대로 사용한다. |
| 반복 클릭 및 기존 대기 초대 | 친구 요청은 양방향 중복 대기를 막고, 그룹 지정 초대는 그룹·수신자별 활성 대기 1건을 보장한다. | 같은 링크로 요청·가입이 이미 완료된 경우 현재 상태를 돌려준다. 멤버 제거 후에는 같은 링크로 재가입을 허용하지 않는 안을 검토한다. 같은 그룹에 수락 가능한 지정 초대가 있다면 기존 수락 흐름을 우선 연결하고 공유 링크는 차감하지 않는 안을 검토한다. |

관련 근거 [친구 서비스](../src/services/friendService.ts#L355), [그룹 권한·상한](../src/services/groupService.ts#L153), [지정 초대 수락](../src/services/groupService.ts#L989), [그룹 모델](../src/models/Group.ts), [그룹 캘린더 공개 정책](GROUP_API_GUIDE.md#그룹-레벨0-기본-열람-2026-11-12-behavior-change), [DDL](../migrations/final_schema.sql).

#### 2. 공통 API와 증분 DB 설계

API는 JWT 및 가입 프로필 완료 게이트 뒤에 등록하고 `express-validator`로 본문·UUID·토큰 형식을 검증한다. 신규 응답은 기존 `success/data` 또는 `success/error`와 `request_id` 계약을 따른다. 웹 공개 경로 `/invite/{token}`은 초대를 여는 진입점으로 유지한다. 아래 API 초안에서는 Express·프록시 접근 로그에 경로가 남는 점을 고려해 조회·수락의 토큰을 JSON 본문에 담는다.

| API 초안 | 동작과 응답 |
|---|---|
| `POST /api/v1/invitations` | `invite_type`과 그룹일 때 `group_id`를 받는다. 발급 권한을 확인하고 `201`에 `invitation_id`, `invite_type`, `invite_token`, `invite_url`, `expires_at`, 템플릿용 초대자·그룹 이름을 반환한다. 원문 토큰은 발급 응답에서 제공한다. |
| `POST /api/v1/invitations/resolve` | `{ "invite_token": "…" }`으로 조회한다. 친구는 `addressee_user_id`, 이름, 기존 인증 방식으로 내려받는 사진 URL, 본인·친구·수신 대기·발신 대기·요청 가능 상태를 반환한다. 그룹은 ID·이름·초대자 이름·활성 인원수·가입 상태를 반환한다. 조회나 카카오 링크 미리보기는 사용량을 차감하지 않는다. |
| `POST /api/v1/friend-requests` | 기존 `addressee_user_id`·`message` 계약에 `invite_token`을 선택적으로 추가한다. 토큰의 유형과 초대자 ID가 요청 대상과 일치해야 한다. 기존 친구 요청·수락·알림 및 토큰 없는 호출의 상태 코드와 응답을 유지한다. |
| `POST /api/v1/invitations/accept` | `{ "invite_token": "…" }`으로 그룹 참여를 확인한다. 승인된 정책과 현재 권한을 적용한다. 신규 참여와 이미 참여한 상태를 구분해 그룹 ID와 현재 상태를 반환한다. |
| `DELETE /api/v1/invitations/:invitation_id` | 발급자만 링크를 폐기하는 안을 기본으로 한다. 재호출에도 같은 폐기 상태를 반환한다. 그룹 `OWNER`의 타인 링크 개별 폐기 권한은 정책 확정 항목이다. |

- 조회 결과에는 화면에 필요한 정보만 포함한다. 비회원 웹에도 쓸 수 있는 공통 안내와 별도로, 인증 API만 프로필·그룹 정보를 반환한다. 가입 전 그룹 멤버 목록, 개인 일정, 근무표, 전화번호·이메일은 반환 범위에서 제외한다.
- 새 오류 계약은 미존재 `404`, 만료·폐기 `410`, 권한 상실·대상 불일치 `403`, 링크 사용량 초과 `409`, 요청 한도 `429`와 `Retry-After`를 기준으로 한다. 그룹 정원은 기존 `GROUP_MEMBER_LIMIT_REACHED`를 사용한다. 기존 친구 오류와 그룹 권한·삭제 오류를 우선 재사용하며 정확한 응답 및 오류 우선순위는 OpenAPI에 고정한다.
- 증분 migration으로 `invitations`와 `invitation_redemptions`를 추가한다. UUID·`timestamptz`를 사용한다. 링크는 32바이트 난수의 URL-safe 토큰으로 발급하고 SHA-256 해시만 저장한다. 토큰 해시 UNIQUE, 유형과 `group_id` 조합 CHECK, `0 <= used_count <= max_uses`, `(invitation_id, redeemed_by_user_id)` UNIQUE와 FK·정리용 인덱스를 둔다. 친구 관계 성립 지표를 계산할 때는 사용 이력과 실제 `friend_requests.request_id`를 연결해 발급·요청·수락을 구분한다.
- 신규 모듈은 라우트에서 인증·검증, 컨트롤러에서 응답·오류 매핑, 서비스에서 초대 정책·트랜잭션, Sequelize 모델에서 저장 구조를 담당한다. `src/routes/index.ts`, `src/models/index.ts`, `src/openapi.ts`, 친구 API 문서와 `final_schema.sql`·DB 도면을 함께 갱신한다. URL origin·TTL·한도·활성화 설정은 기존 시작 시 환경검증을 사용하고 Stage·운영 발급 도메인과 데이터 저장소를 분리한다.

관련 근거 [기존 친구 라우트](../src/routes/friendRoutes.ts#L97), [인증 라우터 등록](../src/routes/index.ts), [가입 완료 게이트](../src/middlewares/profileSetup.ts), [Swagger 구성](../src/openapi.ts).

#### 3. 도메인 연동과 동시성 검증

- **친구** — `sendFriendRequest`의 기존 트랜잭션이 초대 검증·차감과 연결되게 한다. 정렬된 사용자 쌍 advisory lock, 양방향 대기 검사, 친구 요청 및 알림·푸시 작업 저장을 재사용한다. 신규 `PENDING` 생성과 첫 사용 이력·카운터 갱신은 모두 함께 커밋한다. 친구 관계는 기존 수락 DB 트리거에서 생성된다.
- **그룹** — 기존 지정 초대 수락과 공유 링크 수락이 동일한 그룹 행 잠금·활성 멤버 UNIQUE·정원 확인·멤버 추가 로직을 사용하도록 한다. 참여 직전 링크와 발급자의 활성 계정·현재 `OWNER` 또는 `ADMIN` 역할·그룹 상태를 다시 읽는다. 그룹 행과 링크 행 경합을 직렬화하고 그룹 가입·사용 이력·카운터를 한 트랜잭션으로 커밋한다. 실패와 중복 재시도에는 추가 차감이 없다. 서로 다른 링크가 마지막 한 자리를 놓고 경합해도 한 명만 가입해야 한다.
- **무효화·탈퇴** — 그룹 삭제나 발급 권한 상실 시 대상 링크를 폐기하는 경로를 기존 서비스에 연결하고 조회·수락 시 현재 권한도 확인한다. 계정이 `DELETION_PENDING`이 되는 시점부터 발급자의 링크 사용을 막고 물리 삭제 시 사용자와 연결된 이력·링크를 개인정보 정책에 맞춰 정리한다. 사용자가 탈퇴해 이력이 제거되더라도 이미 사용한 링크 한도는 복구하지 않는 안을 검토한다. 탈퇴 워커의 소유 그룹 승계·삭제와 신규 수락의 잠금 경합, 신규 FK가 워커를 차단하지 않는지 검증한다.

관련 근거 [친구 요청 트랜잭션](../src/services/friendService.ts#L355), [그룹 트랜잭션](../src/services/groupService.ts#L1019), [탈퇴 상태 전환 및 삭제](../src/services/accountDeletionService.ts), [일정 공개 흐름](../visibility_flow.drawio).

#### 4. 공개 웹·관측과 앱 인수

- `/invite/{token}`은 공통 앱 열기·설치 안내와 필요 시 최소한의 링크 유효 상태만 제공한다. iOS App Store와 Android APK 설치 안내를 연결하며 설치 후 카카오 메시지를 다시 누르도록 안내한다. 최신 APK는 기존 `GET /api/v1/app/version-policy?platform=ANDROID&update_channel=APK` 또는 같은 출시 정본에서 얻고 `/download/`의 APK 제공 경로를 재사용한다. 실제 `/download` 페이지 유무와 Nginx 경로 우선순위는 Stage 배포 전에 확인한다. 카카오 템플릿 이미지 두 장은 개인정보가 없는 정적 파일로 `/assets/kakao/`에서 제공한다. [APK 정책](APP_VERSION_POLICY.md#android-직접-배포-채널-v2-2026-12-06), [APK URL·서명 정본](../src/config/appVersionPolicy.ts#L61).
- 카카오 콘솔에서 Android 자체 HTTPS 스토어 URL 등록과 실제 버튼 동작을 확인한다. 미설치 단말의 자체 APK 안내 전환이 성립하지 않으면 모바일 웹 링크를 사용하고 Android App Links와 웹의 앱 열기 버튼으로 연결하는 경로를 실기기로 검증한다. iOS Universal Links와 Android App Links에 필요한 `.well-known` JSON을 HTTPS에서 리다이렉트 없이 제공한다. 실제 APK 서명 인증서·패키지명, iOS Team ID·Bundle ID는 출시 산출물과 대조한다. [카카오 템플릿 링크 설정](https://developers.kakao.com/docs/ko/message-template/custom), [Android 도메인 연결](https://developer.android.com/training/app-links/configure-assetlinks), [Apple Associated Domains](https://developer.apple.com/documentation/xcode/supporting-associated-domains).
- 초대 페이지는 `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex`를 적용하고 외부 추적 스크립트를 배제한다. 발급·조회·수락에는 여러 인스턴스에서 공유하는 요청 제한을 적용한다. Express·Nginx 접근/오류 로그와 Loki에 토큰이 포함된 URL·본문·오류 세부가 들어가지 않도록 확인한다. 새 요청 검증이나 JSON 파싱 오류에도 입력값을 그대로 반환하거나 기록하지 않도록 한다. [Express 접근 로그](../src/index.ts#L120), [공통 본문 로그](PROJECT_CONTEXT.md#http-요청응답-원본-json-로그-adr-0071).
- Grafana에는 토큰 없이 `request_id`, `invitation_id`, 유형, 작업 결과·오류 코드로 발급·웹 진입·조회·친구 요청·친구 수락·그룹 가입을 집계한다. 첫 배포는 서버가 직접 확인한 이벤트를 기준으로 하고, 실제 카카오 공유 완료 집계가 필요해지면 별도 웹훅의 인증·멱등·응답시간을 검증한다. [카카오 공유 Flutter 가이드](https://developers.kakao.com/docs/ko/kakaotalk-share/flutter-link), [카카오 공유 웹훅](https://developers.kakao.com/docs/ko/kakaotalk-share/callback).

#### 5. 검증과 배포 순서

1. **병렬 착수 가능** — 그룹 정책·API 초안 합의와 카카오 콘솔·서명 APK 실기기 링크 검증을 진행한다. Flutter에 요청·응답, 가입 완료 후 `resolve` 재호출, 설치 후 메시지 재클릭 계약을 인계한다.
2. **서버 구현 및 테스트** — 증분 SQL과 공통 API → 친구·그룹 연동 → 탈퇴·권한 회수 → 웹·로그 순으로 구현한다. 격리 PostgreSQL과 실제 Express/JWT에서 만료·폐기·대상 변조·본인·중복·탈퇴·권한 상실·그룹 삭제·동시 마지막 자리·알림 실패 롤백·환경 간 토큰 거절을 확인한다. 기존 전화번호 친구 요청, 지정 초대, 공개 ACL을 회귀 검증하고 빌드·전체 테스트·OpenAPI를 확인한다.
3. **Stage → 운영** — DB 백업 후 증분 SQL을 수동 적용하고 API·웹을 신규 앱보다 먼저 배포한다. Stage에서 구버전 앱, App Store·서명 APK 설치, 단체방 다인 가입, 가입 완료 후 초대 복원, 실제 로그 비노출을 인수한다. 운영 배포는 `origin/develop`을 `deploy/main`에 실제 Git merge하는 절차를 따른다. CI, readiness 및 신규·기존 API를 확인한 뒤 노출을 연다. [배포 가이드](DEPLOYMENT_GUIDE.md#개발배포-브랜치-병합-원칙-2026-11-13).
4. **롤백** — 초대 기능을 끄고 필요 시 직전 검증 이미지와 웹 설정을 복구한다. 이미 만들어진 친구 요청·그룹 멤버십과 증분 테이블은 보존한다. SQL 제거는 데이터 보존·계정 탈퇴 영향과 별도로 검토한다. 확정된 설계는 ADR에, 검증 결과와 배포 인수는 이 작업 항목에 기록한다.

## 2026-12-14 카카오 CDN 기본 프로필 이미지 제외

- [DONE] (BE/Auth) 카카오 CDN 썸네일의 원본 이미지 경로에 기존 `default_profile.jpeg` 규칙을 적용했다.
  - 목적 — 카카오 기본 이미지 주소가 `fname`으로 감싸져 있어도 앱의 기본 아바타가 표시되게 한다.
  - 변경 및 영향 범위 — 신규 가입에서 `img1.kakaocdn.net/thumb/` 주소의 `fname`을 URL로 파싱해 원본 경로가 `default_profile.jpeg`로 끝나면 DB와 로그인 응답에 `null`을 사용한다. 다른 확장자의 URL과 기존 계정의 사진은 보존한다. [가입 서비스](../src/services/kakaoService.ts), [ADR-0070](DECISIONS.md#adr-0070--카카오-기본-프로필-이미지를-신규-계정에-저장하지-않는다)
  - 검증 — 변경 전 같은 썸네일 주소가 응답에 남는 현상을 재현했다. 변경 후 타입스크립트 빌드, 인증·이미지 단위 테스트 44건, 격리 PostgreSQL 16 및 로컬 HTTP 카카오 통합 테스트 7건을 통과했다. 회귀 사례 추가로 늘어난 요청 수에 맞춰 통합 테스트 프로세스의 인증 요청 한도를 설정했다. [카카오 통합 테스트](../test/kakaoAuthIntegration.test.cjs)
  - 롤백 — `fname` 판별과 해당 테스트·문서 변경을 되돌린다. DB 마이그레이션은 필요 없다.

## 2026-12-12 Grafana API 요청의 사용자 UUID 검색

- [DONE] (BE/Observability) 인증된 요청자의 사용자 UUID를 기록하는 제품 변경을 검증했다.
  - 목적 — 요청 ID를 모르는 경우에도 사용자별 API 요청 이력을 찾는다.
  - 변경 및 영향 범위 — `src/index.ts`, `src/middlewares/rawHttpPayloadLog.ts`, `src/utils/logger.ts`에서 인증된 `req.user`의 UUID를 접근 로그와 HTTP 본문 이벤트에 기록한다. 인증되지 않았거나 UUID가 없으면 `null`을 기록한다. 접근 로그의 기존 필드는 보존한다.
  - 검증 — TypeScript 빌드와 로컬 HTTP 로깅 회귀 16건 통과. 인증된 DB 사용자 UUID, 인증 실패, 비정상 UUID, 헤더·쿼리의 외부 식별값 제외를 확인했다.
  - 롤백 — 로깅 변경을 되돌릴 수 있다. Stage·Center 배포와 Grafana 열·필터 검증은 비공개 운영 기록에서 추적한다. [ADR-0072](DECISIONS.md#adr-0072--api-요청-로그에-인증된-요청자의-사용자-uuid를-기록한다)

## 2026-12-12 Stage·Center HTTP 원본 로그 배포

- [DONE] (BE/Release 준비) Stage·Center 배포용 제품 변경을 검증했다.
  - 목적 — 두 환경에서 허용된 요청·응답 원본을 요청 ID로 조회한다.
  - 변경 및 영향 범위 — 공개 develop에 미들웨어·테스트·문서를 반영한다. 두 환경의 활성화 설정과 배포 검증은 비공개 배포 기록에서 관리한다.
  - 검증·롤백 — 아래 HTTP 원본 수집 테스트 결과와 기능 플래그 중단 절차를 따른다.

## 2026-12-12 HTTP 요청·응답 원본 수집

- [DONE] (BE/Observability) 공통 미들웨어에서 요청·응답의 원본을 요청 ID로 대조할 수 있도록 구현했다.
  - 목적 — Grafana에서 허용된 HTTP 본문의 실제 전송 내용을 확인한다.
  - 변경 및 영향 범위 — 기본 비활성인 `API_RAW_PAYLOAD_LOG_ENABLED`를 추가했다. 활성화 시 `/api/v1` 완료 메타데이터와 푸시 수신 설정·근무 타입 수정의 허용된 UTF-8 본문을 `api_http_payload`로 출력한다. 본문별 상한은 2 KiB다. 기존 API 응답과 DB 스키마는 유지한다.
  - 파일 — [공통 미들웨어](../src/middlewares/rawHttpPayloadLog.ts), [Express 등록](../src/index.ts), [환경 검증](../src/config/environment.ts), [.env 예시](../.env.example), [회귀 테스트](../test/rawHttpPayloadLog.test.cjs), [기록 범위와 조회 방법](PROJECT_CONTEXT.md#http-요청응답-원본-json-로그-adr-0071), [ADR-0071](DECISIONS.md#adr-0071--허용된-http-본문의-원본을-요청-id와-함께-기록한다).
  - 검증 — TypeScript 빌드, 테스트 파일 문법 및 `git diff --check` 통과. 로컬 HTTP 신규 5건이 통과했다. 동시 요청의 원본 문자열, 인증 경로 제외, 중복 키·크기·압축·파싱 오류, 바이너리·스트림·304·HEAD, 기본 비활성과 로그 실패 시 정상 응답을 확인했다. `npm test`는 183 통과·19 건너뜀·3 실패였으며 Apple Stage SQL·운영 Compose·Portal 가이드 관련 실패 3건은 변경 전 HEAD에서도 재현됐다.
  - 롤백 — `API_RAW_PAYLOAD_LOG_ENABLED=false`를 적용하고 API를 재생성한다. 이전 이벤트에는 Loki 보존 정책이 적용된다.
  - 다음 — Stage·운영 활성화 및 Grafana 적재 확인은 이번 로컬 구현에 포함하지 않았다.

## 2026-12-12 휴대폰 인증·푸시·카카오 가입 통합 배포

- [DONE] (BE/Release 준비) 인증 변경과 가입 완료 이후 푸시 등록 정책을 정리한다.
  - 목적 및 영향 범위 — 전화 인증 로그와 푸시 대상 정책, 카카오 신규 사진 저장 변경을 함께 반영한다. 기존 전화 인증 통합 테스트에 가입 전 기기 등록 거절과 가입 후 등록 성공을 추가했다.
  - 의존성 — 배포 전 npm 감사에서 발견한 항목을 해결하기 위해 기존 버전 범위 안에서 잠금 파일을 갱신하고 `brace-expansion`과 개발 도구 `nodemon`의 `minimatch` 보안 버전을 지정했다. 갱신 후 감사에서 치명적·높음 0건을 확인했다.
  - 확인 — 격리 PostgreSQL 전화 인증 통합 21건 통과. 새 의존성 및 병합된 배포 기준의 검증과 배포 결과는 비공개 배포 작업 일지에 기록한다.
  - 롤백 — 배포 가이드의 이전 검증 이미지 복구 절차를 따른다.

## 2026-12-12 카카오 신규 가입 기본 프로필 이미지 제외

- [DONE] (BE/Auth) 신규 카카오 계정의 기본 프로필 이미지 URL 저장을 제외한다.
  - 목적 및 변경 — 카카오가 제공하는 기본 이미지의 파일명이 `default_profile.jpeg`로 끝나면 사용자 생성 시 `profile_image_url`에 `null`을 저장한다. 판별에는 URL 경로를 사용한다.
  - 영향 범위 — `kakaoService.ts`의 신규 사용자 생성, `kakaoAuthIntegration.test.cjs`, OAuth 가이드·프로젝트 컨텍스트·ADR-0070. 정상 프로필 이미지와 기존 계정의 저장 사진을 보존한다.
  - 검증 — TypeScript 빌드, 카카오 단위 10건과 격리 PostgreSQL 통합 7건 통과. SDK 응답과 DB 저장값, 레거시 프로필 필드의 URL, 쿼리·프래그먼트, 다른 파일명과 확장자, 기존 계정 연결·재로그인 확인.
  - 롤백 — 이번 카카오 가입 로직과 테스트 및 문서 변경을 되돌린다.

## 2026-12-12 가입 중단 리뷰 후속

- [DONE] (BE/Auth/Push) 공통 인증 429 상세 집계와 미완료 가입 푸시 대상 제외를 반영했다.
  - 목적/변경: 챌린지의 공통 IP 제한 429를 Controller 제한과 구분하되 인증 전 입력은 전혀 기록하지 않는다. 미완료 계정의 기기 등록을 막고 워커가 가입 완료 이후 동기화한 기기만 선택한다. 레거시 기기는 행을 지우지 않아도 선택되지 않으며 다른 기기에서 가입을 끝내도 자동으로 재활성화되지 않는다.
  - 파일/영향: rateLimit/authRoutes/phoneChallengeLogger, deviceRoutes/index/deviceOpenApi, pushWorker, 기존 전화·푸시 테스트 및 문서. 챌린지 제한 계산/응답, 일반 로그아웃, DB 스키마·env·기존 계정/프로필은 그대로다. 기기 등록 요청의 미완료 400은 Behavior change.
  - 검증: TypeScript 빌드 성공, 전화 인증·공통 429 HTTP·기존 payload·푸시 단위/HTTP 회귀 23건 통과. 새 임시 PostgreSQL 16에서 푸시 통합 19건 통과(미완료 400 및 발송 0, 다른 기기에서 완료한 상태의 이전 등록 발송 0, 완료 후 재동기화 및 발송 성공). 임시 컨테이너 제거.
  - 롤백/다음: 이번 route/middleware/logger/worker/test/OpenAPI/문서 diff만 되돌린다. 데이터 복구나 migration 롤백 불필요. Stage의 실제 Loki·FCM, API와 워커 배포 인수는 별도이며 운영은 미변경.

## 2026-12-12 휴대폰 인증 요청 개인정보 보호형 추적

- [DONE] (BE/Auth/Observability) 운영 409·429 재현 및 기존 payload 로그 범위를 대조하고, 번호 원문 없이 같은 번호의 인증 챌린지 결과를 상관관계 추적할 수 있도록 개선했다.
  - 목적/변경: 이전 `API_PAYLOAD_LOG_ENABLED`는 Stage 근무타입 PUT JSON5xx 전용이며 Center 전화 인증과 4xx는 범위 밖이었다. challenge controller의 200/오류에서 `phone_challenge_result` 구조화 이벤트 출력: 기존 실패 context·레벨·error_code·request_id·http_status 유지, 정제된 목적/번호 유효 여부/번호 fingerprint와 키 버전, 결과 성공 여부/안전한 오류 코드/Retry-After. 별도 목적 HMAC 사용, 원문 번호·마스킹 끝자리·계정 식별자·토큰·키/SDK/SQL/메시지/원문 body는 기록하지 않는다. 키 조회 실패는 null, 과거 실패의 번호 원문을 소급 복원하지 않는다. controller 전 거절 및 verify 로그는 기존 방식 유지.
  - 파일/영향: 신규 `src/utils/phoneChallengeLogger.ts`(정규화 및 기존 키링·PhoneVerificationError의 allowlist 요약), `test/phoneChallengeLogging.test.cjs`(로컬 모의 로깅+controller 계약), phoneVerificationController.ts, PROJECT_CONTEXT/DECISIONS ADR-0068/FIREBASE_PHONE_AUTH_SERVER_GUIDE/WORKLOG. 데이터·API/DB·Rate Limiter·인증 조건/env/기존 payload 수집 정책 변경 없음.
  - 테스트: strict TypeScript build, 전화 인증·새 추적·기존 payload 로거 테스트 16 pass/0 fail. 정규화 표기/별도 번호 구분, 키 오류 시 원문 fallback 없음, controller의 200/409/429 및 exchange 응답 계약·실제 오류, PII/토큰/키·원문 응답 비노출, 429 재시도 시간과 기존 PUT 5xx 이력 확인. 로컬 모의/HTTP 검증이며 운영 인증/DB/콘솔/설정 변경 미수행. 전체 공개 develop `npm test`는 177 pass/19 skip/3 fail(Apple 비공개 Stage pgAdmin SQL·운영 compose 파일 미포함 및 공개 가이드 문구 불일치). 세 실패는 변경 파일과 무관하며 HEAD 파일 목록·가이드 및 기존 WORKLOG의 Stage payload 로거 기록와 대조했다. 비공개 구성 보완/Apple 정책은 이번 범위 밖으로 수정하지 않는다.
  - 롤백/다음: 이번 controller/logger/test 및 문서 diff만 되돌리고 기존 변경은 유지한다. 로그 자체는 Loki 보존 정책을 따른다. Stage에서 로그 필드·보존 여부 및 운영 배포 후 request_id/동일 번호 fingerprint 확인. 이번에는 배포/commit/push 하지 않았다.

## 2026-12-10

### [DONE] 휴대폰 번호 인증 전송 실패와 서버 번호 중복 응답 구분 조사

- 목적 — 사용자가 보고한 인증번호 전송 중의 일반 오류와 제공된 challenge 409 세 건이 동일 원인인지 구분한다.
- 확인/변경 — `assertPhoneAvailable`은 정규화한 `users.phone`의 다른 user_id 점유에만 409를 반환한다. 본인·미등록 번호는 허용하며 기존 OAuth/미인증 번호도 unique 정책을 유지한다. 현재 Flutter 코드 및 develop HEAD의 checking/sending 전환과 오류 변환, 기존 화면/상태 테스트를 확인했다. 유효 challenge 200 후에만 sending과 SDK 준비/발송을 시작하므로 전송 중 일반 오류는 별도 SDK 단계일 수 있다. 과거 Stage 실기기 internal-error와 당시 Spark 기록은 확인했지만 현재 운영 설정·실제 실패 요청 및 SDK code는 미확정이다.
- 영향/파일 — 제품 코드/API/DB/env 정책은 그대로 유지. `test/phoneVerification.test.cjs`에 신규·본인·다른 계정 점유 및 정규화/거절 전 write 0 추가 회귀, PROJECT_CONTEXT와 FIREBASE_PHONE_AUTH_SERVER_GUIDE에 문제 분류 절차 기록. ADR 변경 없음.
- 테스트 — strict TypeScript build, 전화번호/검증 단위 7/7 성공. PostgreSQL Docker socket 접근 및 콘솔 UI 접근 권한 제한으로 실제 DB/콘솔/실문자 재현은 실행하지 않았다. 제공된 IP·시각만으로 실제 이용자나 전화번호를 식별하지 않았다.
- 롤백/다음 — 이번 테스트/문서 추가만 되돌리면 된다. 정확한 실패 시각·OS·앱 버전으로 200/409 접근 로그 대조, 해당 환경 Firebase 결제·SMS 설정과 실기기 SDK 오류 code 확인이 후속이다. 중복 제약·인증 절차/운영 데이터/결제·설정·배포는 변경하지 않았다.

## 2026-12-08

### [DONE] Android 직접 배포 APK 1.3.1 내부 빌드10 등록 및 Stage·운영 배포

- 목적 — 사용자가 신규 APK를 앱에서 내려받을 수 있도록 최신 APK 정책을 갱신한다.
- 변경·영향 — Android direct 최신 versionName1.3.1/versionCode10/표시1 및 공개 APK 메타데이터만 교체한다. iOS/Play, API 최소/최신 호환 번호, DB/env, 기존 파일은 유지한다.
- 사전 검증 — 공식 HTTPS HEAD 200·전체 GET 원본과 byte-for-byte 일치, 크기 65,954,710 bytes, SHA-256 및 단일 v2 signer, manifest와 ZIP CRC 확인 완료.
- 테스트/배포 — strict TypeScript build 및 정책 회귀 20/20, private main npm ci/전체 237 pass·0 fail·17 skip. 공개 develop `42bd052` push 후 private main에 실제 merge(두 parent 및 origin/develop ancestor 확인, 전체 diff 5파일, 비공개 설정/workflow/DB/env/package 유지). 자동 CI validate/build/deploy 모두 성공, 2026-12-08 02:44:50 KST Stage·운영 배포 완료. 이전 의존성 감사 결과 23건(중간13/높음8/심각2) 동일, 잠금 파일 변경 없음.
- 배포 인수 — 두 환경 모두 실제 APK v2 HTTP200/no-store/request ID/1.3.1·내부10·표시1·최소/최신호환3 및 전체 메타데이터 일치. IOS/ANDROID Store v1 최소3/2와 기존 URL 유지, IOS+APK400/no-store/request ID, health/live/ready200·cache ready. 공식 APK HEAD200/파일명/크기/MIME/no-store/nosniff 재확인. CI 및 병합 식별자는 비공개 배포 기록을 따른다.
- 다음 — 실제 기기 내려받기·설치는 사용자 인수 사항이며 iOS/Play 신규 출시는 이번 범위가 아니다.
- 롤백 — 정상 v2 정책을 유지하고 검증된 이전 APK9 정책으로 복귀한다.

## 2026-12-07

### [DONE] iOS·Android 직접 배포 1.3.0(1) 최소 호환3 적용 및 배포

- 목적 — 사용자 요청에 따라 호환2 이하 앱을 업데이트로 안내한다. 실제 한국 App Store 1.3.0 공개 및 Android APK9/표시1 공식 전체 GET·원본 일치·단일 서명 검증 완료, Play Store는 이번 출시 대상 아님(최소2 유지).
- 변경·영향 — `src/config/appVersionPolicy.ts`, 정책 테스트·OpenAPI·PROJECT_CONTEXT/APP_VERSION_POLICY/ADR-0067에 실제 출시 메타데이터와 최소3(iOS/direct)·Play 최소2 반영. DB/env 변경 없음.
- 검증 — 공개 APK9 크기 65,594,098 bytes·SHA-256 `728492a7d42f2d76c56844251100c77eabd92d7ec7b6efac995cbf775f2cbb8f` 및 단일 signer, package/versionCode9/versionName1.3.0, v2 서명 일치. 한국 App Store lookup 캐시 무효화 재조회에서 1.3.0 확인. strict TypeScript build 및 정책 회귀 통과. develop 전체 테스트의 기존 비공개 전용 Apple 파일/Portal 문구 관련 3건 실패는 이전 기록과 동일하며 private main에서 재검증 예정.
- 배포·검증 — 공개 develop `7e542d6` 커밋·푸시 후 비공개 main에 실제 merge(양쪽 parent 및 origin/develop ancestor 확인), 변경 7파일만 포함. 이전 private workflow/deploy 설정·DB migration·env·의존성 정본 보존. main `npm ci`/strict build/전체 237 pass·0 fail·17 skip, 자동 CI validate/build(격리 PostgreSQL/Redis 등 통합)/deploy 모두 성공. 2026-12-07 19:14 KST Stage·운영 배포 완료. 양 환경 공개 API 세 채널 HTTP200/no-store/request ID, iOS3·Play2·APK 최소/최신3 및 실제9/표시1·모든 메타데이터 일치. invalid platform400/no-store/request ID, health/live/ready200, cache ready. 의존성 audit 기존 잠금 파일 기준 23건(중간13/높음8/심각2), 이번 정책은 패키지 변경 없음; 별도 의존성 개선 필요.
- 다음 — Play 배포 확인 후 해당 채널 최소값을 별도 검토. 실제 사용자의 실기기 업데이트 및 설치 데이터 유지 인수는 별도이며 서버 정책 배포는 완료.
- 롤백 — 정상 정책 endpoint를 유지하고 최소값2 또는0으로 완화하여 재배포한다.


### [DONE] 문의 게시판 이용 규칙 www URL 전환 Stage·운영 배포

- 목적 — 기존 iOS 1.2.0(2) 앱과 호환되는 이용 규칙 링크 전환을 완료한다. 푸시 설정은 이전 배포에서 이미 양 환경 적용 완료.
- 변경·영향 — 공개 develop `c4bbb98` 커밋·푸시 후 비공개 main에 실제 merge하고 2026-12-07 00:45:24 KST Stage·운영 배포 완료. 기존 `builtin-v1` 및 내용·동의 기록·내장 HTML API·명시적 URL override를 유지하고 기본 URL만 `https://www.shiftmate.co.kr/support-board-terms`로 전환했다. DB migration/env·API 호환 번호 변경 없음.
- 검증 — 공개 정적 페이지 GET200 및 FE 정본 byte-for-byte/SHA-256 일치(`f009c8a153d56c8b5017baf9877bc2f69e1aaf459c0c359aeab312dfddfdfcb6`), 기존 양 환경 API 이용 규칙 본문 일치, 개인정보/고객지원 GET200. 실제 1.2.0(2) IPA 해시·버전, 릴리스 소스의 동적 HTTPS URI 처리 및 양 환경 실제 업데이트 정책 v1/최소2 확인. strict TypeScript build, 설정 3/3, 격리 PostgreSQL 16 게시판 통합 9/9, main 전체 235 pass/0 fail/19 skip, 자동 CI validate/build/deploy 성공.
- 배포 인수 — Stage 전용 임시 계정에서 구 API URL로 동의한 후 신 API의 capabilities에서 동일 버전 accepted=true와 새 URL을 확인했다. 기존 내장 HTML GET200, 푸시 설정 GET 기본 ON/null 확인 및 임시 계정 정리. Stage·운영 API 전체 런타임 설정 OPEN/새 URL·동일 신 이미지, API/worker healthy, 공개 readiness/cache ready·OpenAPI/기존 HTML GET200(동일 해시)·iOS v1 최소2·푸시 경로 보존.
- 롤백/다음 — 필요 시 기존 API 이용 규칙 URL을 동일 버전 override하거나 이전 서버 이미지로 복구한다. 비공개 CI·main merge·image 식별자는 배포 저장소 작업 기록을 따른다. 실제 1.2.0(2) 실기기 전체 기능·브라우저 상호작용 인수는 별도.

## 2026-12-06

### [DONE] 계정 전체 푸시 수신 설정 Stage·운영 배포

- 목적 — 로컬 구현의 실제 DB/API/worker 배포를 완료하고 Flutter 설정 조회 오류를 해결한다.
- 변경·영향 — Stage 로컬 API 디버거에서 인증 성공 뒤 PostgreSQL `42P01` 및 HTTP 503을 확인했다. 증분 migration 누락이 원인이었다. 공개 develop `c9329f7`을 push하고 비공개 main에 실제 merge했다. 두 환경 DB 백업의 archive 목록 및 전체 읽기 검증 후 기적용 Stage migration을 멱등 재확인하고 운영 DB를 확장했다. Stage 기존 OFF 설정 1건과 운영 기존 push job 37건(revision 0)을 보존했다. 전환 동안 구 push worker를 중지했고 기존 producer의 enqueue는 유지했다. 신규 DB 원본/revision gate를 적용한 API와 worker 전체를 같은 배포 이미지로 교체하고 원래 플래그를 확인했다.
- 검증 — main 전체 테스트 232 pass/0 fail/19 skip. 자동 CI validate/build/deploy 성공(푸시 PostgreSQL 통합 포함). Stage 실제 API 임시 전용 계정으로 GET 기본 ON/null, PUT OFF, 동일 OFF 멱등, GET OFF, PUT ON, revision 1 유지, 기존 device 등록 HTTP 200 및 계정 선호 독립, strict boolean 400·인증 누락 401·no-store 확인 후 임시 계정과 선호/기기 제거 완료. 양 환경 공개 health/readiness 200 및 cache ready, OpenAPI 신규 GET/PUT 200, 인증 없는 설정 GET 401. Stage API+3 worker, 운영 API 3개+3 worker 동일 불변 이미지/모두 healthy. Stage OFF 1건·운영 기존 37 job rev0 보존 재확인.
- 롤백/다음 — 선호/revision은 보존하고, 구 worker로 복원할 때 전송을 중지한다. 실제 Android/iOS FCM/APNs 수신 및 Flutter 출시 인수는 별도이며 운영 배포는 완료했다. 기존 문의 게시판 미커밋 변경을 보존했다. 비공개 이미지/백업/CI 식별자는 배포 저장소의 기록을 따른다.

### [DONE] 계정 전체 푸시 수신 설정 서버 구현 및 로컬 검증

- 목적 — 전체 푸시 OFF 계정의 FCM 발송을 차단하고 인앱 알림·미읽음과 기기 자체 OS 권한을 유지한다.
- 변경·영향 — `user_push_preferences`와 `push_jobs.preference_revision`을 expand migration으로 추가하고 본인 `GET/PUT /api/v1/users/me/push-preferences`를 제공한다. 기본 ON, 엄격한 boolean, 반복 멱등, 탈퇴와 쓰기 직렬화, enqueue·prepare·markSending·최종 provider 경계에서 revision, lease 검사와 차단 terminal 처리. API/worker 기존 기기·payload 계약 유지, 운영용 신규 env 없음. [ADR-0066](DECISIONS.md#adr-0066-계정-전체-푸시-선호와-disable-revision으로-미전송-job을-제어한다).
- 파일 — [증분 migration](../migrations/add_user_push_preferences.sql), final_schema.sql/schema.drawio, `src/models/{UserPushPreference,PushJob,index}.ts`, `src/services/{pushPreferenceService,notificationService}.ts`, `src/routes/{pushPreferenceRoutes,index}.ts`, `src/controllers/pushPreferenceController.ts`, `src/index.ts`, `src/workers/pushWorker.ts`, [OpenAPI fragment](../src/openapi/pushPreferenceOpenApi.json) 및 합성, 푸시 테스트·fixture, PROJECT_CONTEXT·DECISIONS·[서버 가이드](PUSH_NOTIFICATION_GUIDE.md#계정-단위-전체-푸시-수신-설정). 신규 파일 역할/의존성/사용 예는 가이드에 기록했다.
- 검증 — strict TypeScript build, 푸시 단위/정적 6/6, 일회성 격리 PostgreSQL 16 푸시 통합 18/18(기존 job rev0·재실행·최종 DDL, 실제 HTTP auth/profile/탈퇴/validation/503/no-store, 6종 알림·다기기·OS 권한, OFF provider 호출 0 및 ON 이전 작업 미발송, 실제 친구/그룹/탈퇴 purge, 동시 PUT 및 지연 commit/lease/최종 gate), 그룹 통합 9/9, 지원 게시판 통합 9/9. `npm test` 173 pass/3 fail/19 skip(기존 Apple 공개 브랜치의 운영 전용 파일 부재 2건과 Portal 문구 기대값 1건). 별도 탈퇴 감사 통합의 기존 오류 메시지 assertion 1건 실패(`SocialLoginError.code`는 일치, 기존 assertion은 message 문자열을 검사). 해당 기존 경로와 테스트는 이번 변경 범위 밖이며 HEAD와 동일함을 확인했다. 푸시 구현 자체의 신규 실패 0. `git diff --check` 및 도면 XML 검증.
- 롤백/다음 — Stage/운영 백업 후 증분 migration → producer/worker 모두 신버전 전환(혼합 버전 시 enqueue/worker 중지) → Stage 실제 GET/PUT·기기 인수 → 운영 전환 및 프론트 UI 활성화 순서. 롤백 중에도 설정·revision을 보존하고 구 worker가 설정을 무시하지 않게 발송을 정지한다. 이번에는 전용 격리 DB만 변경했고 Stage/운영 DDL·배포·실제 FCM/APNs·실기기 인수는 미수행이다. 기존 문의 게시판 미커밋 변경을 보존했다.

### [DONE] 문의 게시판 이용 규칙 www 호스트 이전 (소스 및 배포 준비)

- 목적 — 이용 규칙을 개인정보처리방침·고객지원과 동일한 www 호스트로 안내한다.
- 변경·영향 — `OPEN`의 기본 URL을 `https://www.shiftmate.co.kr/support-board-terms`로 변경했다. 이미지 API origin 의존성만 제거하고 기존 `builtin-v1` 규칙 본문·동의, 명시적 환경변수 override, 기존 API HTML 경로, 모드·API 인증/DB·운영 설정은 보존한다.
- 파일 — `src/config/{defaultSupportBoardTerms,supportBoard}.ts`, `.env.example`, `src/openapi/supportBoardOpenApi.json`, `test/supportBoardConfig.test.cjs`(역할/사용 예는 [서버 가이드](SUPPORT_BOARD_SERVER_GUIDE.md#파일과-사용-예)), `test/supportBoardIntegration.test.cjs`, PROJECT_CONTEXT·DECISIONS. [FE 정적 HTML](../../shift_calendar/_docs/app_store_web/support-board-terms.html).
- 검증 — TypeScript build 성공·설정 테스트 3/3·전용 임시 PostgreSQL 16 통합 테스트 9/9(컨테이너 정리), 기존 내장 HTML GET200/동의 버전 동일 URL 변경 후 accepted true·문의/추가 설명 확인. FE 위젯 16/16·정적 분석0. 공개 현재 API HTML은 소스와 byte 단위 일치, www 신규 경로는 아직 404(기존 고객지원·개인정보200). 신규 HTML 본문 동일·모바일/큰 글씨 QA 완료.
- 롤백/다음 — 서버 배포 전 [정적 HTML 배포 가이드](../../shift_calendar/_docs/app_store_web/DEPLOY_GUIDE.md#2026-12-06-문의-게시판-이용-규칙-신규-정적-페이지-배포-준비)에 따라 공개 파일부터 검증한다. 이후 서버 링크 전환; 기존 API URL을 같은 버전으로 override하거나 변경 소스를 원복하여 링크를 복구한다. 운영·배포/푸시/DB 데이터 변경 없음.

### [DONE] 최신 Android APK 1.2.0(8) 등록 및 실제 develop→main 병합 배포

- 목적 — 공개된 APK 최신 빌드를 8로 올리고, 사용자 요청대로 공개 develop 전체를 비공개 main에 실제 merge 후 Stage/운영에 배포한다.
- 변경·영향 — 소스 `c896042`를 공개 develop에 push. 실제 APK versionName1.2.0/versionCode8/표시8/최소·최신호환2, 기존 iOS/Play 정책 유지. main merge 충돌 6개를 최신 제품 코드와 기존 비공개 기록을 보존하여 해결했고 두 부모 및 develop ancestor를 확인했다. 미배포 그룹 초대 취소 개선 `caecf12`도 정상 병합에 포함. private workflow/deploy/migration/package는 이전 main과 동일, DB/env/키/기존 APK 파일 교체 없음.
- 사전 검증 — 공개 HEAD200/no-store/nosniff/MIME, 전체 GET 원본 byte-for-byte 65,577,782 bytes, SHA-256 `0507793ce44045a5b54e679cd97d5e8eb7e9596f2e6c1260c26dcb538a3bd554`, 단일 signer `7a037ff5fa6ba80c20f4af898af745d5fd7c4b6870f19ab2a0a936032b23dfa4`, manifest/FE 호환2·표시8 확인.
- 테스트·배포 — strict build 및 관련 정책/그룹 30/30, 실제 main 전체 233 pass/0 fail/17 skip, 격리 PostgreSQL 그룹 통합 9/9(전용 컨테이너 정리). 자동 CI validate/build/deploy success, 2026-12-06 20:45:44 KST Stage→운영 성공. 비공개 실행 식별자와 병합 상세는 배포 저장소 기록을 따른다.
- 외부 인수 — 양 환경 APK v2 200/최소2/최신호환2/version1.2.0/build8/display8/실제 전체 메타데이터 일치, IOS/ANDROID v1 최소2/기존 Store URL, IOS+APK400/no-store/request ID, liveness/readiness200/cache ready. Stage OpenAPI에서 APK 표시 번호 및 그룹 취소 초대 409 계약 반영 확인.
- 롤백/다음 — 문제 시 기존 v2 endpoint 유지 및 최소0/NONE 정상 응답으로 먼저 완화하거나 검증 빌드7 정책/호환 이미지로 복원한다. 실제 사용자 기기 설치·데이터 유지 및 정식 서명 전환은 별도다. 그룹 초대 실계정·로그 모니터링 인수는 후속이다.

### [DONE] 공개 develop → 비공개 main 실제 병합 배포 원칙 재확인

- 목적 — 사용자가 공개 개발 이력과 비공개 배포 자료 분리 목적을 명확히 하고 앞으로 실제 merge로 배포하도록 요청했다.
- 변경·영향 — 기존 ADR-0050/배포 가이드 원칙을 재확인하고 로컬 `AGENTS.md`(Git 제외)에 cherry-pick/선별 패치 배포 금지, 최신 main fast-forward→develop 실제 merge 및 ancestor·두 parent 확인, private 역병합/공개 푸시 금지를 명시했다. [DEPLOYMENT_GUIDE](DEPLOYMENT_GUIDE.md#개발배포-브랜치-병합-원칙-2026-11-13), PROJECT_CONTEXT, DECISIONS 동기화. 제품 코드·DB/env 변경 없음.
- 검증 — 개발 브랜치 전환 및 문서 diff 검사, 기존 ADR·공개/비공개 경계와 일치 확인. 제품 소스 수정이 없어 빌드/DB 테스트를 실행하지 않았다.
- 롤백/다음 — 문서/AGENTS의 이번 문구만 복원 가능. 기존 분기된 이력은 다음 사용자 승인 배포에서 미배포 변경·충돌을 검토한 실제 merge로 통합한다. 이번에는 원격 병합·푸시·재배포를 수행하지 않았다.

### [DONE] Android 선택 표시 빌드 번호 계약 커밋·푸시·Stage/운영 배포

- 목적 — 사용자 요청으로 새 표시용 빌드 번호 계약과 관련 문서를 커밋·푸시하고 Stage 및 운영에 배포한다.
- 변경·영향 — 서버 코드/테스트/문서 8파일, `latest_release_build_number` 선택 필드(생략/null fallback), 내부 versionCode·URL/서명 계약은 그대로. 공개 develop `4a1de67` fast-forward push; 비공개 main에는 이번 표시 번호 변경만 선별 반영. 별도 기존 그룹 변경은 이번 배포 제외. 공개 빌드7/세 채널 최소2·DB/env·iOS/Play 유지.
- 검증·배포 — strict build, 정책 20/20, 비공개 main 전체 230 pass/0 fail/19 skip. 자동 CI validate/build/deploy 모두 success, 2026-12-06 20:25:59 KST Stage→운영 성공. 비공개 배포 식별자는 해당 저장소의 기록에서 관리한다.
- 외부 인수 — 양 환경 실제 v1 IOS/ANDROID 최소2/기존 Store URL 및 APK v2 최소2/빌드7/기존 메타데이터 정확히 유지, IOS+APK 400 및 no-store/request ID 확인. liveness/readiness 200/cache=ready. Stage OpenAPI에서 APK 선택 번호/정수 범위/NONE null/v1 미추가를 확인했다. 기존 빌드7 설정은 선택 번호를 생략하므로 실제 응답도 동일하다.
- 롤백/다음 — 선택 필드를 생략하면 기존 표시로 돌아가며 필요 시 이전 이미지로 복원한다. 실제 신규 APK 및 표시 번호 등록/실기기 설치는 별도 출시 인수에서 진행한다.

### [DONE] Android APK 표시용 빌드 번호 계약 분리

- 목적 — 실제 versionCode는 연속 증가시키고 표시용 빌드 번호는 버전별로 초기화할 수 있도록 FE ADR-0130과 신규 선택 필드를 연계한다.
- 변경/영향 — 기존 `src/config/appVersionPolicy.ts`의 APK/NONE 선택 필드 타입, 서비스의 유효성·응답 투영, OpenAPI·정책 테스트와 [서버 정책](APP_VERSION_POLICY.md#android-versioncode와-표시용-번호-분리), ADR-0065를 반영했다. 최신 표시 번호 `latest_release_build_number`가 생략/null이면 기존 응답 그대로, 실제 번호·URL·서명 계약 및 iOS/Play v1 유지. 기존 공개 빌드7/최신·최소 호환2, DB/env 및 운영 정책 미변경.
- 검증 — strict TypeScript build 성공, 정책 20/20 통과(가상 실제 versionCode8/표시1 HTTP, 구 v1/7 APK/NONE, 잘못된 표시 번호 및 OpenAPI). 전체 서버 테스트 169 pass/19 skip/3 fail: 기존 public develop HEAD에 비공개 Apple migration·production compose 파일이 없고 기존 Apple 가이드가 Portal 문구를 포함하지 않는 것을 직접 확인. 관련 파일/테스트는 이번 변경 없음.
- 롤백/다음 — 표시 필드를 생략하면 기존 DTO로 복귀한다. 기존 APK URL과 최소 호환 정책은 유지한다. 실제 신버전 APK 검증 및 별도 출시 승인 후 서버를 배포하며 이번에는 운영 배포/신규 번호 발급/기기 설치 없음.

### [DONE] Android APK 최소 호환2 활성화 및 Stage·운영 배포

- 목적 — 사용자 요청으로 Stage/운영 세 채널 모두 최소 API 호환 번호2를 적용한다.
- 변경·영향 — iOS/Play 기존 최소2 및 Store URL 유지. APK 채널 NONE/0→APK/최소2/최신호환2/공개 1.2.0 빌드7. 불변 소스 정본·정책 테스트·ADR-0064를 반영했다. v2 호환0/1 앱은 강제 업데이트 게이트, 2 이상은 허용된다. 이번 사용자가 승인한 공개 APK는 기존 QA signer 유지, 정식 키 전환·파일 교체·DB/env/일반 API 변경 없음.
- 사전 검증 — manifest 1.2.0+7/com.hspark.shiftmate 및 FE 호환2; 공개 HEAD200/no-store/nosniff/MIME/정확한 파일명·전체 GET 65,577,782 bytes, 원본 byte-for-byte 일치, SHA-256 `0b20c41b918aca465d170631069278563647a278201224fb7f1d0d84d48e0f34`/단일 signer `7a037ff5fa6ba80c20f4af898af745d5fd7c4b6870f19ab2a0a936032b23dfa4` 재대조.
- 검증·배포 — strict build, 정책 19/19, 비공개 main 전체 229 pass/0 fail/19 skip. 자동 CI validate/build/deploy success, 2026-12-06 19:36:06 KST Stage→운영 전환 및 검증 성공. 상세 비공개 배포 식별자는 배포 저장소 기록을 따른다.
- 외부 인수 — Stage·운영 IOS/ANDROID v1 200/최소2/기존 Store URL, APK v2 200/최소2/최신호환2/빌드7/공개 URL·크기/해시/서명 전부 정확히 일치, IOS+APK 400, no-store/request ID. 양 환경 liveness/readiness 200/cache=ready, Stage OpenAPI v2 유지.
- 롤백/다음 — 문제 시 정상 v2 NONE/0 또는 이전 허용값으로 먼저 완화하고 차단 캐시를 해제한다. 이후 정식 서명·실제 사용자 데이터 보존 설치와 향후 최신 빌드의 별도 인수를 기록한다. 공개 develop 원격 push는 수행하지 않았다.

### [DONE] Android APK 채널 Stage·운영 배포

- 목적 — 사용자 요청으로 iOS 회귀 검증을 완료한 APK 정책 v2 계약을 기존 비공개 main 자동 배포로 Stage와 운영에 적용한다.
- 변경·영향 — 최신 비공개 main에 기능 `08ace92`의 실행 코드·테스트와 정책 문서 10개 파일을 선별 반영했다. 기존 v1 최소2, 신규 APK 소스 정본 NONE/0 유지. 빌드7 로컬 QA 구성·별도 그룹 초대 변경·DB/env/배포 workflow는 배포 대상에서 제외했다.
- 테스트 및 배포 — 비공개 배포 후보 strict build, 전체 회귀 229 pass/0 fail/19 skip. 자동 CI validate/build/deploy 모두 success. 2026-12-06 19:20:05 KST Stage→운영 배포·검증 단계 성공. 상세 실행 식별자와 비공개 배포 커밋은 배포 저장소 기록을 따른다.
- 외부 인수 — Stage·운영 모두 iOS/Android v1 HTTP200/schema1/최소2/기존 Store URL 정확히 일치, 명시 APK 채널 HTTP200/schema2/NONE/최소0/all metadata null, IOS+APK 400 VALIDATION_ERROR, no-store 및 request ID 검증. liveness/readiness 200 및 cache=ready. Stage OpenAPI에서 공개 query 및 APK/NONE 스키마 확인.
- 롤백 — v2 사용자가 있을 때는 먼저 정상 NONE/0 또는 이전 허용값을 제공해 차단 캐시를 해제한다. 필요 시 기존 자동 이미지 롤백 절차를 사용한다. 기존 iOS/Store 정책은 유지한다.
- 다음 — 운영 APK 광고는 비활성이다. QA 빌드7은 운영 최신 정책에 등록하지 않았다. 실제 사용자 배포는 검증된 상위 APK·서명 인수 및 별도 활성화 승인 후 진행한다. 원격 공개 develop push는 이번 작업에 포함하지 않는다.

### [DONE] Android APK 업데이트 변경의 iOS 회귀 확인

- 목적 — Android 직접 배포 정책·공통 Flutter 업데이트 코드 변경이 기존 iOS 앱을 차단하거나 스토어/버전/설정 흐름에 영향을 주는지 확인한다.
- 근거 — 서버 v1 IOS 설정·필드·Store URL 최소2 유지, v2 Android 채널만 분기. FE `isDirectApkChannel`은 Android+direct flavor 조건이고 iOS는 기존 query/캐시 키/스토어 UI 및 설정 버전 행을 사용한다. iOS 네이티브·pubspec/pubspec.lock·공용 호환 상수 변경 없음, iOS 실행 구성은 이름만 변경. 단 별도 QA 서버는 정책 전용이므로 iOS Debug 로컬 전체 API 테스트에는 사용하지 않는다.
- 검증 — 로컬·Stage·운영 공개 iOS GET 모두 200/no-store/schema1/최소2/App Store ID 6831957246, 로컬 IOS+APK 400. 서버 strict build 및 정책 19/19, 현재 인접 Flutter 업데이트/설정/상수 회귀 37/37 통과(App Store 요청·캐시/차단/복귀 검증 포함). 기본 `flutter build ios --simulator --debug --no-codesign` 호출은 Flutter 엔진 다중 아키텍처 unpack 오류로 실패(출력상 framework에 두 arch 존재). 실제 booted iOS 시뮬레이터 ARM64 지정 `xcodebuild -workspace Runner.xcworkspace -scheme Runner -configuration Debug -sdk iphonesimulator -destination <booted simulator> ARCHS=arm64 ONLY_ACTIVE_ARCH=YES CODE_SIGNING_ALLOWED=NO build` 성공. 결과 bundle 1.2.0(2)/com.hspark.shiftmate 확인. iOS 앱 소스·네이티브·환경·서버 정책을 수정하지 않았다.
- 영향/롤백 — 현재 검증 범위에서 iOS 기능 회귀 없음. 빌드7 로컬 APK QA 서버는 그대로 유지하며 정상 서버와 포트 충돌하지 않도록 한다. 검증용 빌드만 생성, iOS 설치·실기기 App Store 이동 및 배포 미수행.


### [DONE] 공개 빌드7 로컬 APK 업데이트 정책 활성화

- 목적 — 빌드7 공개 후에도 실기기 빌드6에서 새 버전 없음이 표시되는 문제를 해결한다. 원인은 실제 로컬 응답이 여전히 빌드3을 반환하기 때문이다.
- 변경·영향 — Git 제외 `.vscode/app-version-policy-qa.cjs`의 실제 공개 APK 메타데이터를 빌드7로 교체하고 QA 서버만 재실행했다. 최소1/호환2 유지. 제품 소스 NONE/0, 기존 v1, DB 및 운영 API/공개 파일은 변경하지 않았다.
- 검증 — 공개 HTTPS HEAD 200, 정확한 MIME·attachment·no-store·nosniff; 외부 전체 GET 65,577,782 bytes, 로컬 원본과 byte-for-byte 일치, SHA-256 `0b20c41b918aca465d170631069278563647a278201224fb7f1d0d84d48e0f34`, apksigner 단일 signer `7a037ff5fa6ba80c20f4af898af745d5fd7c4b6870f19ab2a0a936032b23dfa4` 일치, manifest 1.2.0+7/com.hspark.shiftmate 확인. FE 전달 정책과 실제 LAN HTTP200 응답 전체 일치. JS 문법·diff 확인. 실기기 빌드6을 홈→복귀하여 강제 화면의 최신 v1.2.0(7)·62.5 MB와 파란 업데이트 활성 버튼을 직접 확인했다.
- 롤백 — QA 설정 최소0으로 재시작 후 정상 응답을 제공하여 차단 캐시를 해제한다. 정상 서버와 동시에 같은 포트를 사용하지 않는다. 운영 정책은 변경되지 않았다.
- 다음 — 사용자 업데이트 버튼으로 다운로드·검증 및 Android 시스템 설치 승인을 확인한다. 이번에는 다운로드 버튼을 누르거나 설치하지 않았으며 빌드6·기기 데이터와 앱 실행 상태를 보존했다. 빌드7은 Release이므로 설치 후 앱의 기존 설정에 따라 운영 API로 연결한다.

### [DONE] 로컬 APK 화면 QA 설정 재실행 보존 및 실기기 강제 화면 확인

- 목적 — 이전 실행 세션의 임시 정책이 서버 종료와 함께 사라져 앱의 정책 확인이 실패한 상황을 해결한다.
- 근거 — 최초 로컬 3000번 포트 미수신/HTTP 연결 실패, 제품 소스 정본 NONE/0이었다. FE의 direct debug local update test v0 실행 구성은 로컬 API와 호환 번호0을 사용한다.
- 변경·영향 — 현재 PC의 Git 제외 `.vscode/app-version-policy-qa.cjs`에 실제 검증 빌드3/최소1 설정을 보존했다. 기존 ts-node/Express·정책 config/service/router/requestContext를 사용한 독립 QA 실행 파일로 DB·일반 앱 API를 실행하지 않는다. `.vscode/launch.json`에 `Debug local APK policy QA (no DB)` 추가. 사용 예: `node .vscode/app-version-policy-qa.cjs` 또는 해당 VS Code 실행 구성. 정상 서버와 동일 3000번 포트를 동시에 사용하지 않는다. 제품 정책/소스·운영·DB는 변경하지 않았다.
- 검증 — JS 문법·Git 제외·diff 검사, 실제 로컬/LAN HTTP v2 APK 최소1/빌드3 및 기존 v1 IOS/ANDROID 최소2 200, 잘못된 IOS+APK 400/no-store/request ID 확인. 연결 기기 manifest versionCode6/versionName1.2.0을 확인하고 홈→앱 복귀만 수행했다. 실제 화면 캡처에서 '업데이트가 필요해요', 현재 v1.2.0(6), '설치 가능한 새 버전이 아직 제공되지 않았어요.' 및 업데이트 버튼 비활성을 확인했다. 앱 삭제/설치·기기 데이터 변경·운영 배포는 없었다.
- 롤백 — QA 설정의 `minimum_compatibility_version`을 0으로 낮춰 QA 서버 재시작 후 앱이 200 정책을 다시 받게 하거나 정상 서버의 NONE/0을 재조회해 차단 캐시를 해제한다. 이후 QA 서버를 중단하고 필요하면 로컬 실행 파일/launch 항목만 제거한다. 실행 설정과 서버 자체는 개발 PC에만 존재한다.
- 다음 — 강제 화면 인수 완료. 빌드3<6이므로 설치 버튼 비활성은 정상이고 설치 QA는 실제 상위 빌드7 이상 별도 인수 대상이다.

### [DONE] Android 빌드6 로컬 강제 업데이트 정책 QA 적용

- 목적 — 직접 배포 Debug 앱 빌드6/시험 호환0에서 강제 업데이트 화면을 확인한다. 사용자가 신규 빌드7 대신 기존 빌드3 공식 APK를 대상으로 양수 최소값 적용을 요청했다.
- 확인 — 최초 로컬 HTTP는 기존 Android schema1/최소2/Play URL, 직접 채널 schema2/NONE/최소0이었다. FE 산출물의 aapt 실제 최대 versionCode는6이다.
- 변경/영향 — **로컬 실행 프로세스에만 한시 적용**: debug-live로 정책 서비스 프레임의 실행 프로세스를 확인하고 기존 설정 모듈의 불변 QA 객체를 교체했다. 제품 소스 및 운영 정책은 NONE/0 유지. v2 APK 최소1/최신호환2/versionName1.2.0/versionCode3, 기존 공식 URL 및 실제 파일 메타데이터를 사용한다. 기존 v1·DB·앱 설치/데이터·공개 파일은 그대로다. 이번 중단점만 제거하고 사용자 디버깅 세션은 재개했다.
- 검증 — 공식 HTTPS HEAD 200/정확한 MIME·attachment·no-store·nosniff, 전체 GET 65,327,446 bytes 및 로컬 파일 byte-for-byte 일치, SHA-256 `f99ec44f3bc3a145033c5f2352173311114eb839309d6aa9d9fcf70606cb5879`, apksigner 단일 인증서 SHA-256 `7a037ff5fa6ba80c20f4af898af745d5fd7c4b6870f19ab2a0a936032b23dfa4`, manifest 1.2.0+3/패키지 com.hspark.shiftmate 확인. 기존 서비스 설정 검증 통과. 실제 로컬 HTTP에서 v1 IOS/ANDROID 최소2 및 v2 APK 최소1/빌드3 200, no-store 및 request ID 확인.
- 롤백 — 프로세스 재시작 시 소스 정본 NONE/0으로 자동 복원되며 앱의 재조회 시 차단이 해제된다. 운영 또는 원격 배포 변경 없음.
- 다음 — 호환0 앱에서 정책 재조회 및 강제 화면 표시를 인수한다. 빌드3은 현재 설치된 빌드6보다 낮아 FE의 상위 빌드 검사상 앱 내부 다운로드/설치 불가하며 실제 설치 QA에는 호환1 이상/동일 서명 빌드7 이상이 필요하다. 다운그레이드 보호를 해제하거나 실제 버전 메타데이터를 허위로 표시하지 않는다.

### [DONE] Android 직접 배포 APK 업데이트 정책(v2) 서버 구현

- 목적 — 프론트 요청서(2026-12-06)에 맞춰 기존 앱의 v1 Store 응답은 유지하고 Android 직접 배포용 무인증 APK 정책 조회 계약을 추가한다.
- 변경·영향 — **Behavior change**: `platform=ANDROID&update_channel=APK`만 schema 2(독립 APK/NONE)를 반환한다. 초기 불변 소스 설정은 NONE/최소0/메타데이터 null이다. 기존 v1 IOS/ANDROID 최소2와 Store URL은 그대로다. query 중복·배열·객체/조합 검증, APK 전체 필수 필드/URL·버전·빌드/호환번호/크기/해시 경계, API 시작 검증, 안전한 503과 200/400/503 no-store/request ID를 적용했다. DB/ORM/migration/seed/env/인증/일정 수정은 없다. [ADR-0063](DECISIONS.md#adr-0063-android-apk-직접-배포-채널의-버전-정책을-분리한다)
- 파일 — [소스 설정](../src/config/appVersionPolicy.ts), [서비스](../src/services/appVersionPolicyService.ts), [라우트](../src/routes/appVersionPolicyRoutes.ts), [컨트롤러](../src/controllers/appVersionPolicyController.ts), [OpenAPI](../src/openapi/appVersionPolicyOpenApi.json), [정책 테스트](../test/appVersionPolicy.test.cjs), [서버·FE 계약/출시 인수](APP_VERSION_POLICY.md#android-직접-배포-채널-v2-2026-12-06), PROJECT_CONTEXT, DECISIONS, WORKLOG. 기존 mount·start 검증 및 Swagger 병합을 재사용한다.
- 테스트 — `npm run build` strict TypeScript 통과. 정책 테스트 19건 전부 통과(기존 10·신규 9). 실제 격리 로컬 Express HTTP에서 v1 DTO 정확히 일치, v2 NONE→가상 APK(최소2/호환2/빌드5)→최소0 APK→NONE/0, query 오류, 안전 로그·시작 실패, env 무시·DB 호출 0, 생성 OpenAPI 계약을 검증했다. 신규 값은 테스트에서만 주입했으며 실제 APK가 아니다. 전체 `npm test` 168 pass/3 fail/19 skip; 변경 전 HEAD의 추적 파일 임시 사본에서도 Apple 배포용 SQL/Compose 누락 및 Apple 운영 가이드 기대 문구 불일치 3건이 동일하게 실패(157 pass/3 fail/21 skip, 로컬 비추적 그룹 migration 자료 유무로 2건 skip 차이). 신규 실패 0건. 프로젝트에 독립 lint 스크립트/설정은 없으며 strict TypeScript, test JavaScript 문법, OpenAPI JSON 파싱, `git diff --check` 통과.
- 공개 경로 확인 — 기존 QA 빌드2 공식 HTTPS HEAD 200(65,327,462 bytes·APK MIME·정확한 attachment·no-store·nosniff·redirect 없음), 다운로드 디렉터리 404, 지원/개인정보·Stage/운영 API health 200. 읽기 전용 확인이며 Nginx 설정·파일권한/새 APK 및 전체 외부 GET·서명 대조를 완료한 것은 아니다.
- 롤백 — v2 클라이언트 사용 전에는 변경 커밋 복원 가능. 사용 후는 endpoint를 유지하고 v2 최소값 완화 또는 NONE/0 200을 먼저 제공해서 캐시 차단을 해제한다. 기존 Store 정책·사용자 데이터·공개 웹 경로를 유지한다.
- 다음 — Stage/운영 v2 미배포, APK 미활성. 빌드4/5 실제 아티팩트 및 정식 서명 인수, 서버의 내부 Nginx 설정/권한과 새 파일 전체 GET 검증, 격리 Stage 정책 전환 및 FE 실기기 데이터 유지 설치, 출시 승인 필요. 원격 push·배포 및 호환 최소값 인상은 수행하지 않는다.

### [DONE] 그룹 초대 응답 개선 변경사항 커밋 전 검증

- 목적 — 2026-12-04에 완료한 그룹 초대 지연 응답 및 로그 분류 변경사항을 develop 브랜치의 단일 커밋으로 정리한다.
- 변경·영향 — 기존 controller/service/logger, OpenAPI, 그룹 테스트 및 관련 문서를 함께 커밋 대상으로 확인했다. 추가 기능 변경, DB migration, 환경변수 변경은 없다.
- 테스트 — `npm run build`, `node --test test/groupService.test.cjs` 10건 통과, `git diff --check` 통과. PostgreSQL 통합 및 전체 회귀 결과는 2026-12-04 검증 기록을 참조한다.
- 롤백 — 해당 커밋을 revert하여 변경 전 상태로 되돌린다.
- 다음 — 원격 push 및 배포는 이번 작업 범위에 포함하지 않는다.

## 2026-12-04

### [DONE] 취소된 그룹 초대의 지연 응답과 로그 분류 개선

- 목적 — 초대 취소 후 알림 화면에서 뒤늦게 수락/거절하더라도 서버 장애로 기록되지 않고 현재 상태에 맞는 안내를 반환한다.
- 확인 — 기존 취소 transaction은 `CANCELED`와 원본 알림의 버튼 제거를 저장한다. 응답 transaction은 이미 처리된 초대를 409로 거절하지만 controller가 이를 error 레벨로 분류한다. 운영 당시 요청의 실제 원인은 로그 원문을 확인하지 않아 확정하지 않는다.
- 변경·영향 — **Behavior change**: 취소된 초대의 지연 수락/거절은 기존 `409 GROUP_INVITATION_ALREADY_PROCESSED`와 `취소된 그룹 초대입니다.`를 반환한다. controller에서 매핑한 도메인 4xx는 info/denied, 500은 error/error로 기록하고 `http_status`, `error_code`, 고정 공개 `error_message`, 검증된 `invitation_id`를 추가했다. 그룹 잠금, 권한, DB·응답 구조, 기존 취소 transaction은 유지한다. Flutter의 기존 코드 처리(받은 초대 새로고침·PENDING 버튼 제한)를 활용하며 Flutter 소스는 수정하지 않았다. [ADR-0062](DECISIONS.md#adr-0062-그룹-초대-상태-충돌은-서버-장애와-분리한다)
- 파일 — [그룹 서비스](../src/services/groupService.ts), [controller](../src/controllers/groupController.ts), [logger](../src/utils/logger.ts), [OpenAPI](../src/openapi/groupOpenApi.json), [서버 가이드](GROUP_API_GUIDE.md#초대와-알림), [Flutter 가이드](GROUP_FRONTEND_API_GUIDE.md#67-초대-수락거절), [검증 체크리스트](GROUP_RUNTIME_VERIFICATION_CHECKLIST.md).
- 테스트 — 수정 전 모의 DB/실제 HTTP 테스트에서 취소 시 일반 처리 완료 안내를 반환함을 재현했다. 변경 후 strict TypeScript 빌드, 그룹 단위/HTTP 10건, 격리 PostgreSQL 16/실제 HTTP 통합 9건 통과. 알림 조회→취소→지연 수락/거절→원본 알림 재조회, 신규 멤버/결과 알림 미생성, 취소 시각 보존, PENDING 목록 제외, 두 409의 info/denied 로그 및 실제 예외의 500/error 로그·민감 정보 비노출을 검증했다. 전용 DB 컨테이너/네트워크는 제거했다. 전체 회귀 159 pass/19 skip/3 fail(Apple 배포·문서 관련 기존 실패 3건은 별도 변경 전 HEAD 사본에서 동일하게 재현; 이번 작업 범위 밖). [HTTP 회귀](../test/groupService.test.cjs) · [PostgreSQL 통합](../test/groupIntegration.test.cjs)
- 롤백 — service/controller/logger와 OpenAPI·테스트·문서의 변경을 함께 되돌려 서버를 재배포한다. 데이터 복구나 migration은 필요하지 않다. 이전 이미지에서는 도메인 409가 다시 error로 기록된다.
- 다음 — Stage/운영 배포 및 두 계정 실기기 인수는 미수행. 앱의 알림 목록 갱신 UX와 Grafana 5xx 경보를 확인한다.

## 2026-11-30

### [TODO] 앱 게시판 관리 배포

- 목적 — 활성 계정 UUID의 문의 조회·공개 승인·공식 답변 기능을 Stage와 Center에 적용한다.
- 사전 점검 — Stage와 Center에서 API 역할로 읽기 전용 조회를 실행했다. 각 환경에서 활성 운영자 1건과 승인·답변 권한을 확인했으며 게시판은 `OPEN`이다. 적용된 스키마와 UUID 등록을 재사용한다.

### [DONE] 앱에서 고객 지원 게시판 운영

- 목적 — 기존 로그인 계정의 UUID로 게시판 운영 권한을 확인하고 앱에서 문의 조회·공개 승인·공식 답변을 제공한다.
- 변경·영향 — 기존 DB 운영자 등록을 재사용하는 관리 API를 추가했다. 등록 계정은 기존 Flutter 고객 지원에서 관리 화면을 열고, 처리 대기·전체 문의와 상세를 확인한다. OPEN에서 공개 승인과 작성자 전용·공개 공식 답변을 제공한다. 일반 게시판과 앱 인증 계약은 기존 경로를 따른다.
- 파일 — [서버 라우터](../src/routes/supportBoardRoutes.ts)에서 `GET /admin/access`로 현재 역할을 확인한다. [운영 서비스](../src/services/supportBoardOperationsService.ts)는 JWT가 확인한 UUID, 기존 게시판 테이블과 Sequelize 트랜잭션을 사용한다. [OpenAPI](../src/openapi/supportBoardOpenApi.json)와 [운영 가이드](SUPPORT_BOARD_SERVER_GUIDE.md#앱에서-게시판-운영)에 경로와 모드를 기록했다.
- 검증 — 격리 PostgreSQL 16 통합 9건 통과. 미등록 계정 거부, 권한 회수, 읽기 전용, 승인 전후 공개 범위, 공식 답변 공개 범위·중복 재시도, 기존 운영 CLI를 검증했다. 공개 develop 전체 회귀는 158건 통과, 19건 건너뜀, Apple 배포 관련 3건 실패이며 마지막 3건은 변경 전 HEAD에서 재현했다. [통합 테스트](../test/supportBoardIntegration.test.cjs)
- 롤백 — 승인을 잠시 중단하려면 `READ_ONLY`, 운영자 권한을 회수하려면 등록의 `enabled=false`를 사용한다. 이전 서버 이미지로 돌아갈 때 기존 UUID 등록과 문의 데이터를 보존한다.
- 다음 — Stage에서 실제 등록 계정과 일반 계정으로 인수 후 서버와 앱을 Center에 적용한다.

### [DONE] 고객 지원 운영자 UUID 등록과 CLI 권한

- 목적 — 기존 활성 계정 UUID로 운영자를 등록하고 전용 PostgreSQL 역할로 운영 명령을 실행할 수 있게 한다.
- 변경과 영향 — 운영자 UUID FK와 작성자 행 잠금 함수를 추가했다. DBA용 등록 SQL은 계정 한 개를 OS 사용자·DB 로그인에 연결하고 게시판 검토에 필요한 권한을 부여한다. 사용자 탈퇴가 시작되면 해당 UUID의 CLI 인증을 차단하고 삭제 시 등록을 정리한다. [운영자 마이그레이션](../migrations/add_support_board_operator_accounts.sql) · [등록 SQL](../migrations/register_support_board_operator.sql) · [ADR-0060](DECISIONS.md#adr-0060-게시판-운영자를-활성-계정-uuid에-연결한다)
- 검증 — PostgreSQL 16 통합 테스트 8개와 비공개 배포 구성을 합친 전체 회귀 220개 통과. 실제 전용 로그인으로 대기열·검토·공개 승인·답변·신고·접근 제한을 검증했고, 사용자 이메일 조회·사용자 수정·운영자 명부 수정·감사 삭제는 권한 오류였다. 재등록과 탈퇴 시 등록 해제도 확인했다.
- 롤백 — 운영자 접근 회수는 DBA가 등록을 비활성화하고 해당 DB 로그인 권한을 회수한다. API 이미지 복구 시 확장 스키마를 보존하고 운영 명령은 최신 CLI 또는 이전 DBA 운영 경로를 사용한다.
- 다음 — 대상 환경에 마이그레이션 적용 후 DBA가 실제 UUID·OS 사용자·전용 로그인으로 등록한다.

### [DONE] 고객 지원 게시글 기타 유형 추가

- 목적 — Flutter의 게시판 분류·문의 작성에서 보내는 `OTHER`를 기존 게시글 API와 PostgreSQL에 추가한다.
- 변경과 영향 — 작성·공개/내 문의 필터·응답과 OpenAPI에 `OTHER`를 추가했다. 실제 CHECK 제약의 이름과 정의를 확인해 같은 이름으로 확장한다. 초기화 DDL에 기존 게시판 SQL과 확장 SQL을 순서대로 포함했다. [증분 SQL](../migrations/add_support_board_other_category.sql) · [ADR-0059](DECISIONS.md#adr-0059-게시글-분류에-기타를-추가한다)
- 검증 — PostgreSQL 16 통합 테스트 7개 통과. 기존 데이터 보존·새 DB 초기화·예상 외 제약 거절·재적용, 기타 공개 전후 및 비공개 노출, 전체와 분류 필터, 커서 분리, 기존 세 유형과 OpenAPI 계약을 확인했다. 이전 API 빌드로 확장 DB의 기존 필터와 기타 글 목록·상세를 읽었다. Stage PostgreSQL 16.14에서 기존 `support_posts_category_check`의 세 유형 정의를 읽기 전용으로 확인했다. [통합 테스트](../test/supportBoardIntegration.test.cjs)
- 롤백 — 확장 스키마와 기타 글을 보존한다. `READ_ONLY` 또는 `OFF`로 완화한 뒤 필요하면 이전 API 이미지로 복구한다.
- 다음 — Stage 증분 SQL 적용 → API 배포 → Flutter에서 기타 조회·작성 인수. 기존 main 자동 배포는 Center도 갱신한다. [배포 순서](SUPPORT_BOARD_SERVER_GUIDE.md#배포와-롤백)

### [DONE] 게시판 기본 이용규칙 제공

- 목적 — Stage와 Center가 게시판용 약관 버전과 URL을 별도로 설정하지 않고 `OPEN`으로 실행할 수 있게 한다.
- 변경과 영향 — `OPEN`에서 두 약관 환경변수가 비어 있으면 기존 공개 API origin의 `/api/v1/support-board/terms`와 `builtin-v1`을 제공한다. 앱은 기존 동의 절차를 사용한다. [서버 가이드](SUPPORT_BOARD_SERVER_GUIDE.md#설정과-환경) · [ADR-0058](DECISIONS.md#adr-0058-게시판의-기본-이용규칙을-서버에-포함한다)
- 검증 — TypeScript 빌드와 PostgreSQL 16 통합 테스트 6개 통과. 기본 설정의 시작 검사, 로그인 없는 규칙 열람, 동의 전 거절, 동의 후 새 문의·추가 설명 접수와 외부 설정의 유효성 검증을 확인했다.
- 롤백 — `SUPPORT_BOARD_MODE=OFF`를 적용하거나, 이전 서버 이미지가 요구하는 외부 약관 버전과 HTTPS 주소를 다시 설정한다.

### [DONE] 익명 고객 지원 게시판 서버 구현

- 목적 — 로그인 사용자의 문의 접수와 검토 후 공개를 지원한다. 탈퇴 시 작성자 연결을 해제하고 공개 글을 보존한다.
- 변경과 영향 — `/api/v1/support-board`, PostgreSQL 증분 스키마, 운영 CLI와 OpenAPI를 추가했다. UTC 시간 구간당 새 문의 10건과 추가 설명 100건을 각각 집계한다. 게시판은 기본 `OFF`다. [서버 가이드](SUPPORT_BOARD_SERVER_GUIDE.md) · [ADR-0057](DECISIONS.md#adr-0057-게시판-데이터는-postgresql에-저장하고-탈퇴-시-작성자-연결을-제거한다)
- 검증 — PostgreSQL 16 통합 5개 통과. 초기화·증분·중복 적용 거절, 접근 범위, 동시 작성·동일 키 재시도, 구 탈퇴 함수의 사용자 삭제, CLI 권한과 정리, 경로·본문 비노출을 확인했다. 전체 회귀는 158개 통과, 19개 건너뜀, Apple 배포·문서 계약 3개 실패다. 변경 전 HEAD에서도 같은 3개 실패를 재현했다. [통합 테스트](../test/supportBoardIntegration.test.cjs)
- 롤백 — `READ_ONLY` 또는 `OFF` 모드를 적용하고 필요하면 이전 API 이미지를 배포한다. 증분 스키마와 문의 데이터는 보존한다.
- 다음 — Stage에서 약관·운영 권한·두 계정 인수를 진행한다. 공개 글 보존의 스토어 적용 여부와 개인정보 처리·보관 기준은 출시 전에 확인한다.

### [DONE] 본문 로그 변경 Stage·Center 배포

- 목적 — 사용자 요청에 따라 검증한 서버 이미지를 기존 자동 배포로 Stage와 Center에 적용한다.
- 변경과 영향 — 공개 develop 커밋 `78b01f8`을 비공개 main에 병합하고 자동 배포를 완료했다. Stage API와 Center Blue API 3개에 같은 이미지를 적용했다. 본문 로그 플래그는 Stage `true`, Center `false`다.
- 검증 — Actions의 validate·build·deploy가 성공했다. 양 환경의 외부 health와 readiness가 200이고 Redis는 ready다. 대상 PUT의 무인증 요청은 401이며 응답 헤더와 JSON의 요청 ID가 일치했다. Stage에서 해당 ID의 Loki 접근 로그 1건과 본문 이벤트 0건을 확인했다.
- 롤백 — 이미지 복구에는 기존 통합 롤백 경로를 사용한다. Stage 본문 수집만 중단하려면 Stage 플래그를 `false`로 적용한다.

### [DONE] 근무 타입 수정 5xx 본문 로그 구현

- 목적 — Grafana에서 근무 타입 수정 실패의 정제된 입력·응답·내부 오류를 요청 ID로 대조한다.
- 변경과 영향 — JSON 파싱 후 대상 PUT에 수집을 등록한다. 응답이 JSON 5xx로 완료되면 본문별 2 KiB 상한을 적용해 한 줄을 출력한다. 컨트롤러와 공통 핸들러는 등록된 SQLSTATE의 오류 요약을 같은 요청에 저장한다. 앱 응답 계약과 DB 스키마는 그대로 적용한다. [수집 미들웨어](../src/middlewares/shiftTypePayloadLog.ts), [ADR-0056](DECISIONS.md#adr-0056-근무-타입-수정의-json-5xx-본문을-stage에서-기록)
- 배포 변경 — 플래그는 기본 `false`, Stage `true`, Center `false`다. 비공개 배포 스크립트의 키 검증과 환경 파일 정리, 두 배포 가이드 변경을 `deploy/main` 기준 임시 사본에 반영했다.
- 테스트 — 실제 Express HTTP 경로에서 Sequelize FK 오류와 공통 오류, 동시 요청의 로그 대조, 허용 필드, 민감 값 제외, 503, 2xx·4xx·파싱 오류·비대상·플래그 OFF·비JSON·연결 중단, 2 KiB 상한과 출력 오류를 확인했다. 비공개 배포 구성을 합친 사본에서 220개 통과, 18개 건너뜀이다. 공개 develop 전체 테스트에서 158개 통과, 18개 건너뜀, 기존 Apple 배포 파일·문서 검사 3개 실패다. 배포 플래그의 누락·중복·잘못된 값 거부와 `.env` 중복 제거도 확인했다. [HTTP 테스트](../test/shiftTypePayloadLog.test.cjs), [Stage 검증과 조회](PROJECT_CONTEXT.md#stage-근무-타입-수정-5xx-본문-로그)
- 롤백 — Stage의 `API_PAYLOAD_LOG_ENABLED`를 `false`로 적용하고 API 컨테이너를 재생성한다. 기존 이벤트는 Loki 보존 정책을 따른다.

### [TODO] Stage 실제 5xx 본문 로그 인수

- Stage 배포와 401 접근 로그의 Loki 수집을 확인했다. 배포 직후 확인한 Stage API 로그에서 실제 본문 이벤트는 0건이었다.
- 승인된 Stage 테스트 데이터에서 안전하게 발생한 5xx의 응답 `X-Request-ID`로 Loki 본문·오류·접근 로그를 대조한다. 집계 로그량, 처리 지연, 민감 값 비노출을 검증하고 운영 적용 범위와 보존 기간을 결정한다.

### [DONE] 모든 근무 배정 삭제 후 시간 해제 500 수정

- 목적 — 근무 타입의 시간을 해제할 때 삭제 처리된 근무표의 `schedule_id` 참조를 유지하고 500을 해결한다.
- 변경과 영향 — 현재 버전의 기존 시간표 행을 유지하고 시작·종료 시각을 `null`, 자정 넘김을 `false`, 근무 시간을 `0`으로 갱신한다. 시간 해제에 필요한 DB 쓰기는 근무 타입 수정 트랜잭션에서 수행하며 활성 근무표의 월별 캐시 갱신은 기존 경로를 사용한다. DB 마이그레이션은 필요하지 않다. [서비스](../src/services/shiftTemplateService.ts#L854), [ADR-0055](DECISIONS.md#adr-0055-근무-시간-해제-시-시간표-참조-보존)
- 검증 — 새 통합 테스트는 수정 전 실제 HTTP 500을 재현했고 수정 후 시간 해제·재설정 모두 200을 확인했다. 시간 필드 초기화, 알람 설정, 삭제된 배정 3건의 `schedule_id` 참조와 삭제 시각도 검증했다. PostgreSQL 16 HTTP 통합 5건, PostgreSQL 16·Redis 7.4 캐시 통합 23건, TypeScript 빌드와 `git diff --check`를 통과했다. [통합 테스트](../test/shiftAlarmIntegration.test.cjs#L386)
- 롤백 — 서비스·테스트·문서의 이번 변경을 함께 되돌린다. 데이터 복구 SQL은 필요하지 않으며 이전 서버로 전환하면 이 재현 조건에서 500이 다시 발생할 수 있다.
- 배포 — 사용자 확인을 받아 공개 `develop`에 수정과 회귀 테스트를 반영한다. 비공개 `main`에 병합하고 기존 Stage·운영 자동 배포로 반영 상태를 확인한다.

### [TODO] Stage SSH 터널 로컬 디버그 실행 복구

- 목적 — VS Code Stage 디버그 구성에서 API가 시작되지 않는 원인을 재현하고 해결한다.
- 원인 — 번호 인증 도입 이후 API는 PostgreSQL 연결 전에 `PHONE_AUTH_FIREBASE_PROJECT_ID`와 `PHONE_VERIFICATION_HMAC_KEY_FILE`을 검사한다. 기존 `.env.stage.local`에 두 값이 빠져 있었고 ADC 경로도 읽을 수 없는 파일을 가리켰다. [서버 시작 순서](../src/index.ts#L160), [번호 인증 환경 검증](../src/config/phoneVerification.ts#L53)
- 변경과 영향 — Git에서 제외된 `.env.stage.local`에 확인된 Stage 프로젝트와 기존 로컬 Stage ADC 파일 경로를 설정했다. 로컬 설정 파일을 소유자만 읽고 쓸 수 있게 했으며 [프로젝트 컨텍스트](PROJECT_CONTEXT.md#stage-자원을-사용하는-로컬-api-디버깅-원칙)에 키 설정과 검증 절차를 기록했다.
- 검증 — ADC 파일 가독성과 프로젝트 일치, 기존 SSH 터널을 통한 PostgreSQL 연결과 API 시작 시 검사하는 컬럼·테이블을 읽기 전용으로 확인했다. 동일 Node 진입점을 다시 실행해 남은 시작 오류가 `PHONE_VERIFICATION_HMAC_KEY_FILE`임을 확인했다. `npm run build`와 `git diff --check`를 통과했다.
- 대기 — 현재 SSH 계정에는 Stage 키 파일 읽기 권한이 없다. 로컬에 설치된 동일 Stage HMAC 키 파일 경로를 설정한 뒤 VS Code 디버그 구성과 두 health endpoint를 검증한다.
- 롤백 — `.env.stage.local`의 이번 두 설정을 이전 상태로 되돌리고 프로젝트 문서의 추가 항목을 제거한다.

### [DONE] 근무 타입 수정 500의 외래 키 경로 정적 분석

- 목적 — 앱 오류 상세에서 확인한 `PUT /api/v1/shift-types/:id`의 `SequelizeForeignKeyConstraintError` 발생 경로를 서버 코드와 스키마에서 확인한다.
- 결과와 영향 — 근무표 삭제는 `deleted_at`을 기록하고 `schedule_id`를 보존한다. 시간 해제 요청에서 현재 버전 시간표가 삭제된 근무표에만 연결되어 있으면, 서비스는 활성 근무표가 없다고 판단해 시간표 행을 물리 삭제한다. PostgreSQL의 `fk_work_shifts_schedule`이 이를 `23503`으로 거절한다. 이 경로에서는 먼저 저장한 타입 필드도 같은 트랜잭션에서 롤백되며 응답은 500 `INTERNAL_SERVER_ERROR`다. [근무표 삭제](../src/services/calendarService.ts#L698), [시간 해제 분기](../src/services/shiftTemplateService.ts#L824), [외래 키](../migrations/final_schema.sql#L388), [오류 응답](../src/controllers/calendarController.ts#L1421)
- 정적 검증 — 로컬 `develop`, `origin/develop`, `deploy/main` 참조의 시간 해제 분기와 DDL을 비교하고, 설치된 Sequelize의 PostgreSQL `23503` 변환 및 트랜잭션 롤백을 확인했다.
- 롤백 — 이 작업 일지 항목만 되돌린다.
- 로그 확인 — 사용자 제공 PostgreSQL 로그의 오류·상세·SQL을 프로세스 ID와 `schedule_id`로 대조했다. 모든 오류가 동일한 시간표에 대한 물리 `DELETE` 20건이며 `work_shifts`의 참조가 남아 `fk_work_shifts_schedule`이 거절했다. SQL은 근무 타입 시간 해제 분기의 `existing_schedule.destroy()`와 일치한다. 제공 로그에는 HTTP 요청 ID와 참조 행의 `deleted_at`이 없어 개별 요청과의 일대일 대조 및 참조 행의 삭제 상태 확인은 남아 있다. 서버 로거는 Sequelize의 `parent.code`와 `parent.constraint`를 기록하지 않는다. [시간표 삭제 코드](../src/services/shiftTemplateService.ts#L854), [로거](../src/utils/logger.ts#L18)
- 라이브 검증 — 사용자 세션의 시간 분기에서 요청의 시작·종료 값이 모두 `null`이고 현재 버전 시간표가 존재함을 확인했다. 물리 삭제 직전에 `in_use`가 `null`이었다. 컨트롤러에서 해당 `DELETE`의 `parent.code=23503`, `parent.constraint=fk_work_shifts_schedule`, 응답 완료 후 HTTP 500을 확인했다. 진단 중 추가한 중단점 두 곳을 제거하고 원래 중단점을 둔 채 세션을 재개했다.
- 수정 방향 — 시간 지정 해제 시 기존 시간표 행과 `schedule_id`를 유지하고, 시작·종료 시각을 `null`, 자정 넘김을 `false`, 분 단위 시간을 `0`으로 갱신한다. 참조하는 근무표의 상태에 관계없이 기존 시간표 갱신 경로를 사용하면 참조 관계와 캐시 처리 흐름을 보존할 수 있다. 회귀 검증 대상은 모든 배정 삭제 후 시간 해제 200과 `schedule_id` 보존, 활성 배정이 있는 경우 시간 해제와 캐시 갱신, 시간 재설정이다. 구현은 이번 진단에 포함하지 않았다.

## 2026-11-24

### [DONE] 자동 출근 알람 백엔드·DB 구현

- 목적 — 근무 타입 알람 설정을 저장하고 기기에 각 근무일의 실제 시작 시각과 설정을 제공한다.
- 변경과 영향 — 계획서와 Flutter 인계안의 선행·간격 최대 1,440분, 최초 포함 최대 5회, 양끝 포함 조회 최대 33일을 적용했다. `shift_types`에 기본값과 CHECK를 추가하고 기존 타입 GET·POST·PUT에서 검증·저장한다. 부분 수정은 타입 행을 잠근 뒤 병합한다. 본인 예약 조회는 PostgreSQL 한 쿼리, `no-store`, 조건부 요청에도 200을 사용한다. 일반·친구·그룹 응답과 공유 Redis는 기존 근무표 형식을 사용한다.
- 파일 — `src/types/shiftAlarmSettings.ts`, `src/services/{calendarService,shiftTemplateService}.ts`, `src/controllers/calendarController.ts`, `src/routes/calendarRoutes.ts`, `src/models/ShiftType.ts`, `src/types/workShift.ts`, [증분 SQL](../migrations/add_shift_type_alarm_settings.sql), `migrations/final_schema.sql`, [OpenAPI](../src/openapi/calendarOpenApi.json), 두 drawio와 테스트를 갱신했다. 파일의 역할·의존성·사용 예, Stage 인수 및 결정은 프로젝트 컨텍스트와 ADR-0054에 기록했다. [프로젝트 컨텍스트](PROJECT_CONTEXT.md#자동-출근-알람-서버-계약-2026-11-24), [ADR](DECISIONS.md#adr-0054-근무-타입별-출근-알람-설정과-본인-예약용-근무표-조회)
- 테스트 — PostgreSQL 16·Redis 7.4에서 신규 알람 4개와 캐시 23개·그룹 8개·일정 공개 11개·Apple 9개·Google 16개·Kakao 6개를 통과했다. 마이그레이션 전후 ID·연결, OFF 기본값과 정의 불일치, 동시 부분 수정, 중복 코드·버전별 시작 시각, 조건부 조회·공유 비노출, 실제 Redis snapshot 보존, Swagger를 확인했다. 공개 develop의 `npm test`는 153 통과, 17 실패, 17 건너뜀이다. 비공개 배포 파일 누락과 기존 문서 검사의 실패 17개는 변경 전과 동일하다. 비공개 배포 브랜치의 로컬 임시 사본에 변경을 적용한 `npm test`는 214 통과, 0 실패, 18 건너뜀이다. TypeScript와 JSON·XML·diff 검사도 통과했다.
- 롤백 — 서버는 설정 컬럼을 유지하고 이전 이미지로 복구한다. 컬럼 삭제는 별도 승인·백업 절차를 따르며 격리 DB에서 삭제 후 기존 근무 연결 보존을 확인했다. 기기에 예약된 알람은 앱에서 정리한다.
- 다음 — Stage 백업·증분 SQL 적용·이미지 전환 후 구버전과 신규 앱 응답, 조회 지연, 기기 예약·취소를 인수한다. 운영 반영은 Stage 인수 후 진행한다.

## 2026-11-23

### [DONE] 최소 앱 API 호환 버전 2 적용 및 서버 배포

- 목적: 사용자 요청에 따라 서버가 허용하는 최소 API 호환 번호를 2로 올리고 Stage/운영에 배포한다.
- 변경/영향: 소스 정본의 iOS·Android 최소값 1→2, 정책 문서·검증 기대값을 갱신한다. 호환 번호 1인 게이트 지원 앱은 업데이트 화면으로 전환되고 2 이상은 허용된다. DB migration/env 변경은 없다.
- 파일: `src/config/appVersionPolicy.ts`, `test/appVersionPolicy.test.cjs`, `_docs/APP_VERSION_POLICY.md`, `_docs/PROJECT_CONTEXT.md`, `_docs/DECISIONS.md`, `_docs/WORKLOG.md`.
- 테스트: 정책 회귀·TypeScript build·배포 병합본 전체 테스트·의존성 감사·자동 CI와 양 환경 공개 정책/health/ready를 확인한다.
- 롤백: 최소값을 직전 허용값 1(긴급 해제는 0)로 낮춘 이미지를 재배포하고 정책 endpoint의 정상200을 유지한다. endpoint를 제거하지 않는다.
- 다음: 최신 원격 상태·배포 workflow·정책 테스트를 확인한 뒤 소스 변경과 실제 main 병합을 수행한다. 실제 배포 식별자는 비공개 main에만 기록한다.
- 사전 확인: 인접 Flutter Release API 호환2·앱1.1.0+9를 직접 확인했다. 한국 Apple lookup은2026-11-23 조회에서 스토어1.0/출시2026-11-19를 반환하여 호환2 앱 공개를 확인하지 못했다. 사용자에게 기존 호환1 차단 영향을 알리고 즉시 운영 적용/Stage만 적용/출시 후 적용 시점을 확인 중이다. 사용자 답변 전 운영 배포를 시작하지 않는다.
- 진행: 양 플랫폼 소스 최소값2와 정책 회귀 기대값·관련 문서/ADR-0053을 반영했다. 최초 HTTP 회귀는 sandbox의 localhost listen EPERM으로 차단되어 권한 있는 실행으로 재검증한다. DB/운영 환경을 변경하지 않았다.
- 사전 검증 완료: strict TypeScript build·정책 HTTP 회귀10 pass, 비공개 main 실제 병합본 전체214 pass/0 fail/17 opt-in skip, diff 검사 통과. 의존성 감사 상세와 비공개 배포 식별자는 비공개 WORKLOG에 기록한다. 제품 의존성/lockfile은 이번 변경 전 배포본과 동일하다.
- 대기/현재 상태: 호환2 대응 앱의 스토어 공개가 확인되지 않아 적용 시점에 대한 사용자 답변을 기다린다. 변경은 로컬 develop 커밋과 비공개 main 기반 로컬 병합본으로 준비했으며 원격 push·CI 배포·운영 정책 변경은 아직 수행하지 않았다.
- 사용자 확정: 기존 호환1 차단과 한국 스토어1.0 조회 결과를 안내한 뒤 사용자가 “지금 Stage·운영 모두 2로 배포”를 선택했다. 이 지시에 따라 두 환경을 즉시 배포하며 스토어 공개 대기 조건의 이번 예외를 명시한다. 기존 의존성 감사 결과는 별도 알려드렸고 의존성 변경은 이번 최소 버전 배포 범위에 포함하지 않는다.
- 완료: 변경을 origin/develop에 push하고 비공개 deploy/main에 실제 merge/push했다. 자동 CI의 전체 단위·DB/Redis·인증·Firebase Emulator·프로필/탈퇴·개인정보·모니터 검증과 이미지 빌드·Stage/운영 배포가 모두 성공했다.
- 사후 검증: 양 환경의 무인증 IOS/ANDROID 정책4건 모두HTTP200/schema1/minimum2, no-store/request-id를 확인했다. health/ready4건 모두HTTP200/success=true, 잘못된 플랫폼은 양쪽400 VALIDATION_ERROR였다. DB migration/env/사용자 데이터·Flutter 파일은 변경하지 않았다. 실기기 업데이트 화면·스토어 이동 인수는 별도다.
- 기록/잔여: 실제 workflow/이미지/활성 색상·감사 결과는 비공개 WORKLOG에 보존한다. 기존 의존성 취약점은 이번 배포에서 수정하지 않았다. 이 완료 문서는[skip ci]로 병합해 실행 이미지가 바뀌지 않도록 한다. 위 대기 기록은 승인 전 이력이며 현재 상태는 배포 완료다.

## 2026-11-21

### [DONE] 탈퇴 후 가입 사진 차단 회귀의 요청 fixture 갱신

- 목적/근거: main 배포 CI에서 직접 호출한 completeProfile 테스트의 headers 누락이 TypeError/500을 만들었고 기대 오류도 변경 전401이었다. Express 요청의 headers와 현재 탈퇴 진행409 계약을 fixture에 반영한다.
- 변경/영향: 개인정보 통합 테스트에 headers를 제공하고 HTTP409·ACCOUNT_DELETION_IN_PROGRESS 및 업로드 없음·가입 미완료를 검증한다. 제품 코드·운영 데이터·인증 검사는 변경하지 않는다.
- 검증: 실제 격리 PostgreSQL16/S3 emulator(moto5.1.17)의 개인정보 통합13 pass/0 fail. 컨트롤러 직접 호출409·해당 계정 S3 객체0개·profile_completed_at null을 확인했다. CJS 구문·diff 검사 통과. main 병합 후 전체 배포 CI를 재개한다.
- 롤백: 이 테스트/문서 변경만 revert한다.


### [DONE] 취소·만료 challenge의 멱등 재시도 거절 보완

- 목적/근거: 앱 연동 검토에서 기존 요청 키로 취소/만료된 challenge를 재요청하면200이 반환되어 SDK 발송 또는 만료 오류 반복으로 이어지는 문제가 재현되었다.
- 변경/영향: 기존 challenge 응답 복구 전에 활성·만료·소비·현재 가입 상태/목적을 검사하고 복구 불가 오류를 명시한다. 정상 동일 요청의 ID/기한은 유지한다. 앱의 키 폐기 계약도 대조한다.
- 검증: 응답 유실 후 만료·새 세션 교체·소비·가입 상태 변경·정상 멱등 복구를 단위/실제 PostgreSQL·HTTP 회귀로 확인한다.
- 롤백: 신규 인증 자료/기한은 보존하고 수정판으로 복구한다. 취소된 세션을 되살리거나 인증을 면제하지 않는다.
- 다음: 수정·검증·문서 갱신 후 진행 중인 비공개 main 병합/배포에 반영한다.
- 결과: 수정 전 회귀에서 취소된 요청이 정상 응답되어 Missing expected rejection을 확인했다. 기존 key를 찾을 때 challenge UPDATE lock을 추가하고 fingerprint 확인 뒤 활성/만료·소비·proof 기한·현재 목적·번호 점유를 재검사한다. 새 migration/키/기한 변경은 없다. 정상 ID/원래 기한과 프로필 저장 영수증 재시도는 유지한다.
- 검증: strict build·실제 SDK RSA 포함 단위6 pass, 실제 PostgreSQL/Express 통합21 pass(기존19+새 HTTP 취소/만료→오류→새 key 재시작 및 목적/소비/기한/번호 경합2개). 계약 가이드·PROJECT_CONTEXT·OpenAPI에 확정 실패/일시 실패의 앱 key 처리 계약을 추가했다. 운영 DB에 이 회귀를 실행하지 않았다.
- 범위: 앱의 _sendFailed가 key를 유지하는 별도 문제도 코드로 확인했다. 서버의 오류 응답만으로 앱 내부 key를 폐기할 수는 없으며 사용자는 서버만 수정하고 앱 수정 사항을 전달하도록 범위를 확정했다. Flutter 제품 코드는 변경하지 않으며 계약 가이드의 앱 전달 절에 오류별 key 폐기·유지 및 회귀 요청을 정리한다.

### [DONE] develop 푸시·main 병합 및 Firebase 번호 인증 배포

- 목적: 사용자 요청에 따라 검증한 번호 인증 구현을 공개 develop에 푸시하고 비공개 main에 실제 병합해 배포한다.
- 변경/영향: API·기존 worker의 신규 DB schema/환경·secret mount·CI 검증을 먼저 준비한다. 실제 환경별 Firebase project/ADC 권한과 additive migration 상태를 확인하고 배포 중 기존 데이터를 보존한다.
- 검증: 병합본 build/회귀·CI·환경별 DB 사전/사후 검사·API/worker readiness·무인증/증명 누락 거절을 확인한다. 실문자/앱 인수는 수행 여부를 구분한다.
- 롤백: 기존 서비스/이미지 상태와 DB 백업을 확보하고 신규 데이터/영수증을 보존한 forward recovery를 우선한다. 인증 검사를 해제하지 않는다. 상세 배포 식별자·운영 정보는 비공개 main 문서에만 남긴다.
- 다음: 원격 최신 상태·배포 topology와 설정 준비를 확인한다.

- 완료: 번호 인증 구현·취소/만료 재시도 수정·앱 인계·탈퇴 사진 차단 테스트 보완을 origin/develop에 push하고 비공개 deploy/main에 실제 병합/푸시했다. 전체 CI의 단위214·캐시/공급자/프로필/탈퇴·개인정보 통합·phone PostgreSQL21·공식 Auth Emulator2·배포 preflight/monitor 검증과 이미지 빌드·Stage/운영 배포가 성공했다.
- 배포 검증: 두 환경 API/worker10개가 동일한 새 이미지로 healthy이며, 외부 health/ready 모두200/success=true, 무인증 phone challenge/verify·profile complete는401/no-store였다. 실제 컨테이너에서 핵심 compiled 코드3개 해시·Firebase project/ADC·HMAC 환경 검증·신규 schema 준비를 확인했다. 운영 사용자를 생성하거나 실제 SMS를 보내지 않았다.
- DB/복구: 서버 내 DB 백업을 검증하고 환경별 설정/secret 준비·additive migration을 적용했다. 기존 phone/완료 이력의 backfill·seed·destructive 초기화는 없다. 인증 정책/영수증·신규 데이터는 보존하고 수정판으로 복구한다. 실제 운영 식별자·환경·백업 위치는 비공개 WORKLOG에만 기록한다.
- 앱/한계: 사용자 확정에 따라 Flutter 파일은 변경하지 않았다. 앱의 만료/취소 등 확정 오류 시 challenge 요청 key 폐기, 일시적503/429/응답 유실 시 유지 계약과 회귀6개를 FIREBASE_PHONE_AUTH_SERVER_GUIDE.md의 앱 전달 절에 기록했다. 실제 SMS·iOS/Android 실기기 인수·개인정보/외부 phone-only 보관 정책 인수는 자동 테스트/서버 배포 완료와 구분한다.
- 정리: 이번 후속 로컬 검증 전용 PostgreSQL3개/Redis·S3 emulator를 종료했다. 완료 문서는 공개 develop→비공개 main에 [skip ci]로 병합해 불필요한 재배포를 생략한다. 아래 최초 구현 당시 미배포 기록보다 이 완료 결과를 우선한다.

### [DONE] Firebase Phone Auth 증명과 프로필 저장 원자성 구현

- 목적: 앱 JWT를 유지하며 Firebase 번호 인증 결과를 일회성 PostgreSQL 증명으로 교환하고 가입 완료/번호 변경에 적용한다.
- 변경/영향: phone challenge/verify, Firebase Admin 검증, 분산 제한, 영수증·키 회전·만료 정리, 기존 JSON/multipart 프로필·미완료 업무 접근·본인 응답·OpenAPI를 수정한다. 캘린더 ACL/Redis 근무 캐시는 유지한다.
- 검증: 관련 코드를 직접 확인하고 build, 단위/HTTP 회귀, 격리 PostgreSQL 통합 테스트를 실행한다. Stage 실문자/콘솔/배포는 로컬 검증과 구분한다.
- 롤백: 신규 additive migration과 데이터를 보존하고 인증 가능한 수정판으로 복구한다. 인증 검사를 해제하거나 기존 phone/index/완료 시각을 삭제하지 않는다.
- 구현: `/auth/phone/challenges`·`/auth/phone/verify`, API 전용 named Admin/ADC·checkRevoked·project/provider/번호/auth_time 검증, 전역 이벤트 HMAC/키 회전 alias, 재현 가능한 proof·동일 key 복구, User→challenge 잠금·소비/프로필/영수증 원자성을 구현했다. 기존 JSON/multipart·선택값/사진 정리·전화 unique409를 유지하며 가입/변경 번호에 증명·key를 강제한다. 미완료 업무 gate와 가입 중 push/아바타 허용, 본인 nullable phone_verified_at, 프로필/공통 auth DB 장애503을 반영했다.
- DB/설정: users에 nullable 인증 시각과 내부 단조 증가 generation, 신규 세션·영수증·이벤트 hash·공통 제한4테이블/인덱스/CHECK를 additive migration으로 추가했다. 기존 번호/완료 backfill·seed는 없다. generation은 오래된 세션 정리 후에도 증가하고 외부에 노출하지 않는다. API schema 사전 검사/독립 project·secret 환경검증, worker 만료 정리/health·탈퇴 cascade를 반영했다. 키 교체·복구 기간과 보호형 rollback을 문서화했다.
- 파일/계약: 신규 `_docs/FIREBASE_PHONE_AUTH_SERVER_GUIDE.md`에 모든 신규 파일의 역할/의존성/사용 예·확정 API/시각/한도·오류·재현/운영 인수를 기록했다. PROJECT_CONTEXT·ADR-0052·기존 가입/편집/개인정보 문서·두 drawio·OpenAPI·.env.example·기존 schema fixture를 최신화했다. 모바일 ADR-0088과 서버 ADR-0052는 서로 다른 저장소 번호다. Git ignore된 새 migration2개를 명시적으로 변경 목록에 포함했으며 private 배포 파일/실제 secret은 추가하지 않았다.
- 검증(신규): strict TypeScript build·번호 인증 단위5 pass, 실제 PostgreSQL16/Express/S3 mock 통합19 pass, 공식 Auth Emulator(firebase-tools15.37.0)/실제 Admin+PostgreSQL2 pass. token refresh 동일 이벤트·교차 계정/세션 경합·재검사·키 회전·proof 취소/만료·번호 unique·User/영수증 rollback·commit 후 응답 복구/재업로드 없음·분산 제한/DB 장애·미완료 업무/푸시·정리/generation·보호형 migration 철회를 확인했다. 실제 SDK RSA 서명/aud/iss/exp와 cert fetch 장애503도 외부 I/O만 대체해 검증했다.
- 검증(기존 실제 DB): 이미지21/가입8/Google16/Apple9/Kakao6/Naver13/그룹8/푸시7/근무 캐시23/탈퇴1, 총112 pass. 가입8개는 기존 private migration4개를 읽기 전용 추출한 임시 사본에서 실행했고 공개 저장소에 복사하지 않았다. Naver 동시 편집 회귀는 완료 계정의 proof 기반 변경으로 갱신했다. push/cache 공개 fixture의 기존 google_id 누락을 현행 User 모델에 맞춰 보완했고 실제 실패 SQL에서 원인을 확인했다. 탈퇴 통합은 localhost55900 빈 S3 HTTP fixture를 준비한 후 통과했다.
- 전체 회귀: 최종 `npm test` 152 pass/17 fail/16 opt-in skip. 변경 전 HEAD를 별도 임시 사본에서 실행한145 pass/17 fail/16 skip과 실패 이름17개가 모두 같으며 신규 실패0개다. 실패는 공개 checkout의 비공개 배포 SQL/Compose/CI 파일 누락·Apple 운영 문서 정적 계약이며 이 목표와 무관한 배포 파일을 변경하지 않았다. 별도 lint script/설정은 없으며 변경 CJS 구문·OpenAPI JSON/병합 참조·drawio XML·git diff --check를 통과했다.
- 조사/설정 경계: 설치 firebase-admin13.10.0 소스에서 cert fetch 오류가 auth/argument-error로 래핑되는 사실을 확인해, 알려진 token 오류만400이고 나머지는503으로 닫도록 보완했다. Firebase token 실패를 앱 JWT401로 반환하지 않는다. Emulator는 unsigned token/가상 번호이며 실문자·운영 cert/ADC/IAM 인수와 구분한다. 테스트 이외에 실제 Firebase/Stage/운영 DB·console·secret·배포/Flutter를 변경하지 않았다.
- 롤백/다음: 인증 해제/SENS fallback 없이 인증 가능한 수정판으로 복구한다. 사용 이력이 있으면 신규 SQL 철회도 거절한다. Stage 실제 project/IAM·프록시/APM·iOS/Android 앱 확인·실문자·쿼터/결제·운영 테스트 번호 제거, 개인정보 고지/동의·Firebase phone-only 보관/정리 책임/기간과 대응 앱 제공→강제 서버 배포는 미수행 인수로 남긴다. 출시 전 계약 가이드의 체크리스트를 완료해야 한다. 이번에 만든 DB3개/Redis·전용 네트워크·Emulator/S3 fixture·임시 소스/CLI를 정리했다. 로컬 커밋만 생성하며 push/배포는 수행하지 않는다.

## 2026-11-16

### [DONE] Apple 통합 fixture의 Google 컬럼 중복 초기화 보완

- 목적/근거: main 병합 CI가 Apple before hook의 `column "google_id" of relation "users" already exists`로 중단되었다. 공개 기반 fixture에는 해당 컬럼이 없고 private 기반 fixture에는 이미 있어 동일 초기화 SQL이 충돌했다.
- 변경/영향: Apple 테스트의 격리 users 컬럼 보완을 `ADD COLUMN IF NOT EXISTS`로 변경한다. 제품 인증 코드·DB migration·운영 데이터·fixture 정본은 변경하지 않는다.
- 검증: 컬럼이 없는 공개 fixture와 있는 main fixture 각각에서 실제 PostgreSQL Apple 통합9개를 실행하고, main 전체 회귀·자동 CI를 재확인한다.
- 공개 사전 결과: 전용 PostgreSQL16에서 Apple 통합9 pass/0 fail, CJS 구문·diff 검사 통과. main fixture/전체 CI는 다음 병합에서 확인한다. 원래 실패는 원격 CI before hook 로그와 양쪽 fixture DDL을 대조해 확인했으며 임시 제품 로그나 BP는 추가하지 않았다.
- 완료: 공개 e45292f를 main에 실제 병합한 뒤 컬럼 없는 공개 fixture9개·컬럼 있는 main fixture9개가 모두 통과했다. main 전체187 pass/0 fail/15 opt-in skip과 자동 CI의 전체 통합 검증·배포가 성공했다. 전용 PostgreSQL/네트워크·검증용 의존성 symlink는 제거했다.
- 롤백: 테스트의 조건부 초기화와 이 문서 추가분만 revert한다.


### [DONE] 보존된 조사 문서 정리 및 develop→main 병합·푸시

- 목적: 사용자가 요청한 남은 Markdown 기록을 함께 보관하고 검증한 서버 인증 변경을 배포 main에 통합한다.
- 변경/범위: 그룹 생성자 nullable 계약, Google 전화번호·탈퇴 조사, 네이버 구현 전 계획의 이력/현재 상태를 구분해 기존 세 문서를 정리한다. 공개 origin/develop에 기록한 뒤 비공개 deploy/main에 실제 merge하며 private 배포 파일은 보존한다.
- 검증: 문서·코드/계약의 일치, 공개 제외 정보, 양쪽 최신 ref·병합 충돌, 병합본 build/회귀 및 자동 CI 상태를 확인한다. main push는 기존 Stage/운영 자동 배포를 시작한다.
- 롤백: 문서 커밋을 revert하고 제품 복구가 필요하면 private main에서 병합의 첫 parent를 기준으로 revert한다. DB migration/env/수동 데이터 변경은 없다.
- 완료: 조사 문서3개를 [3d4dcfa](https://github.com/hspark-1/shift_calendar_server/commit/3d4dcfa73146736a74413e647ed603a084b7d985)로 origin/develop에 push하고 인증 수정·CI 보완까지 비공개 main에 실제 merge/push했다. WORKLOG 충돌은 양쪽 조사/배포 이력을 모두 보존했다. 자동 CI의 검사·이미지 빌드·Stage/운영 배포가 성공했으며 두 환경 readiness HTTP200/success=true를 확인했다. 실제 실행 식별자는 비공개 WORKLOG에 기록한다.

### [DONE] 서버 소셜 로그인 오류 처리 변경 정리·커밋·develop 푸시

- 목적: 사용자 요청에 따라 검증한 서버 인증 변경을 문서·계약·테스트와 함께 공개 개발 브랜치에 기록한다.
- 범위: 네 공급자의 탈퇴 진행409·중복 충돌 분류·Apple 사용자 잠금·공통 토큰 발급 방어와 관련 회귀/ADR/API 문서만 포함한다. 별도 Flutter 소스·기존 그룹/이전 조사 문서·Git 제외 env/배포 파일은 포함하지 않는다.
- 검증: 최신 origin/develop과 fast-forward 가능 여부, 대상 diff·공개 제외 파일, TypeScript build 및 인증 회귀를 확인한다. 줄바꿈이 추가된 사용자 안내를 수용하도록 회귀의 문구 검사만 보완한다.
- 롤백: 생성한 인증 변경 커밋을 revert한다. DB migration/데이터 변경은 없으며 민감 로컬 설정과 기존 미커밋 작업은 유지한다.
- 결과: 서버 인증 변경 [d834bb8](https://github.com/hspark-1/shift_calendar_server/commit/d834bb85cae12de5102afcedd3e301b2df06823f)을 `origin/develop`에 fast-forward 푸시했다. `npm run build`와 인증 회귀 84개가 통과했다. DB migration·배포는 수행하지 않았다.

### [DONE] 네이버 탈퇴 후 SDK 재가입 반복 실패 원인 수정·실계정 해결 확인

- 목적/실제 증거: 사용자 탈퇴 성공 직후 재가입의 Flutter BP에서 SDK error·Access Token 없음·-1005/네이버 token endpoint를 확인했다. 이번 요청은 서버 로그인 호출 이전에 실패했다. 네이버 공식 issue6/SDK5.2.0 릴리스의 재로그인 수정과 현재 설치5.1.0을 대조했다.
- 변경/영향: 인접 Flutter에 공식3.0.4 원본 호출 소스를 보존한 소규모 path 호환 패키지를 구성해 iOS SDK5.2.1을 고정했다. 공식 plugin4.0.0의 Flutter>=3.44 요구 때문에 현재Flutter3.38.5 전체 업그레이드를 피한 범위다. 앱은 기존iOS15를 유지한다. 앱 pub/Pod lock·출처/라이선스·역할·사용 예·롤백은 Flutter PROJECT_CONTEXT/ADR-0085/WORKLOG와 vendor README에 기록했다. 서버 코드/DB/worker/외부 연결 해제 정책은 추가 변경하지 않았다.
- 검증/결과: 이전 lock과 공식 archive hash 일치·호출 소스21개 원본 동일, 인증125개·analyze error/warning0(기존26 naming info), 실제 Debug iOS build·포함 SDK5.2.1을 확인했다. 같은 iPhone에서 새 debug local 앱을 실행한 뒤 사용자가 “해결됐음”을 확인했다. 진단 BP0개·양쪽 세션 running을 확인했다. 다른 기기·반복 횟수/Release·스토어 배포 인수는 별도다.
- 롤백: 앱의 기존 hosted3.0.4 및 lock/Nid5.1.0으로 복구·pub get/pod install/전체 재빌드 후 호환 폴더를 제거한다. 이전 결함이 재발할 수 있다. 사용자 데이터·기존 미커밋 작업·스토어 산출물은 보존하며 커밋/푸시/배포는 하지 않았다.

### [DONE] 네이버 탈퇴 후 재가입 캡처의 SDK 오류 경계 확인·Flutter 수정

- 목적/근거: 사용자 후속 캡처는 nid.naver.com/oauth2.0/token에서 NSURLErrorDomain -1005가 발생한 것으로 앞선 서버409 응답과 다른 경계다. 실제 설치 플러그인의 iOS requestLogin 실패→errorMessage→Flutter service→Provider→오류 다이얼로그 원문 전달을 확인했다. 네트워크 유실 이유·탈퇴와의 인과관계는 미확정이다.
- 변경/영향: 인접 Flutter NaverLoginService의 로그인 SDK 오류만 ApiException으로 매핑해 네트워크/취소/토큰 미수신/일반 실패를 구분하고 진단 원문 표시를 제거했다. 기존 네이버 service/페이지 테스트와 Flutter PROJECT_CONTEXT/ADR-0084/WORKLOG를 최신화했다. 서버 코드·DB·SDK/lock·탈퇴 worker/연결 해제 정책은 추가 변경하지 않았다.
- 검증: 수정 전 실제 서비스 원문 전달 probe1개, 새 회귀의 수정 전 실패7개 확인 후 인증 전체124개 통과, 최종 서비스/MethodChannel/로그인 다이얼로그 회귀28개 통과·변경 Dart3개 분석 진단0·format/diff 확인. 실제 네트워크 유실 해결·기기 적용/실계정 재가입 성공은 미검증이다. 상세 파일/자료 역할·사용 예와 디버거 한계는 Flutter WORKLOG를 따른다.
- 롤백: 이번 Flutter 네이버 서비스·테스트·문서 추가분과 이 기록만 되돌린다. 기존 서버/앱 미커밋 작업·배포 산출물과 사용자 데이터는 보존한다. 커밋/배포는 하지 않았다.

### [DONE] 소셜 로그인 탈퇴 직후 재가입·기존 계정 충돌 디버깅 및 오류 처리

- 목적: Google/Apple/Naver/Kakao의 탈퇴 처리 중 재로그인과 기존 식별자 충돌을 추적하고 앱에서 구분 가능한 오류 응답·로그로 처리한다.
- 변경/영향: origin/develop과 동일한 현재 개발 checkout에서 관련 인증 서비스·controller·계약·회귀 테스트만 수정한다. 기존 문서 미커밋 변경은 보존한다. 탈퇴 worker와 DB 삭제 정책은 실제 흐름 확인 후 필요 범위만 판단한다.
- 검증: DebugMCP로 재현 경로·오류 타입·응답 매핑을 확인하고 공급자별 테스트 및 TypeScript build를 실행한다. 실계정 재현과 격리 테스트 결과는 구분하고 credential/개인정보 원문을 로그에 남기지 않는다.
- 롤백: 이번 인증 코드·계약·문서 변경분만 되돌린다. DB 데이터·운영 설정·배포는 변경하지 않는다.
- 원인/변경: Apple/Kakao는 비ACTIVE 사용자에 대한 최종 generateTokens의 일반 Error를 공급자 오류로 인식하지 않아500으로 응답했다. Apple은 템플릿/authorization 처리 뒤에 거절했다. 공통 SocialLoginError/활성 검사로 사용자 변경 전에409 ACCOUNT_DELETION_IN_PROGRESS와 탈퇴 완료 후 재가입 안내를 반환하고 최종 JWT 경계도 보강했다. Apple 사용자 UPDATE lock을 추가했다. 네 공급자의 subject/이메일·Google/Naver 번호 충돌에서 탈퇴 상태를 구분한다. 네이버 사용자 unique 경쟁은 안전한409로 변환하고 카카오의 사용자 외 unique 오류 오분류를 제거했다. 활성 기존 회원·공급자별 기존 충돌 코드·삭제 후 신규 가입 계약은 유지한다.
- 파일/문서: src/services/socialLoginError.ts(신규)·authService·네 OAuth service·authController, Apple/Kakao OpenAPI, test/socialLoginConflict.test.cjs(신규)·accountDeletion·Apple/Kakao integration. PROJECT_CONTEXT/OAUTH_API_GUIDE에 역할·의존성·사용 예·Behavior change·롤백을 기록하고 DECISIONS ADR-0051을 추가했다. DB migration/새 env 키/worker 정책/공개 도면 변경은 없다. 기존 그룹 문서와 이전 Google 조사 기록은 보존했다.
- 디버거: 별도 Node 재현 세션에서 실제 공통 guard의 account_status=DELETION_PENDING, code=ACCOUNT_DELETION_IN_PROGRESS, HTTP409를 관측했다. controller 복귀 후 HTTP409/동일 error_code/저장0건/request_id 존재를 확인했다. DebugMCP 초기 npm 부모 세션/비동기 프레임 전환 실패 후 대상 테스트 세션 상태를 다시 조회해 검사했다. 토큰/번호/이메일 원문을 검사·출력하지 않았다. 진단 BP·추가 launch 설정은 제거하고 기존 Google/응답 BP를 import로 이동한89/191행에 복원했다. 사용자 Stage 디버그 세션은 실행 상태로 유지했다.
- 테스트: strict TypeScript build·관련 단위/경계 회귀84개 통과(새 공통31개 포함). 고정 격리 PostgreSQL16에서 Apple9/Kakao6/Google16/Naver13, 총44개 통과. Apple integration의 기존 기반 fixture에 현재 User 모델 google_id가 없어 처음 실패했으며 해당 테스트 준비에만 컬럼을 보완한 뒤9개 모두 통과했다. 공급자 외부 API는 모의이며 실제 provider 계정/실기기 탈퇴·재가입은 미수행이다. 실제 DB 저장/rollback과 HTTP 응답 검증은 수행했다.
- 전체 회귀: 최종 npm test는147 pass/17 fail/14 skip이다. 수정 전 HEAD를 별도 임시 checkout에서 실행한 결과에도 같은17개 실패가 있었고 신규 실패0개임을 이름별 비교했다. 실패는 공개 개발 checkout의 비공개 배포 파일 누락/배포 파일 집합·Apple 운영 문서 정적 검증이며 인증 수정과 무관한 파일을 변경하지 않았다. 최초 sandbox localhost listen EPERM은 권한 있는 재실행으로 구분했다. 별도 lint script/설정은 없으며 CJS 구문 검사·OpenAPI 파싱/관련 HTTP 계약·git diff --check를 통과했다.
- 로컬 탈퇴 활성화(추가 요청): Git 제외 .env.stage.local/.env에 ACCOUNT_DELETION_ENABLED=true, ACCOUNT_DELETION_WORKER_ENABLED=false를 설정했다. 로컬 npm run dev:stage는 API만 시작하며 요청이 같은 Stage DB에 들어가면 활성 Stage 탈퇴 worker가 처리한다. 실제 Stage worker healthy/활성·DB 및 캐시 prefix 일치, worker 실행 코드 기본 폴링600000ms와 override 없음, 실행 중 로컬 Node의 두 플래그 true/false를 읽기 전용 검사했다. 로컬 worker를 시작하지 않았다. 로컬 API health200, 로컬 OpenAPI는 현재 설정상404이며 계약은 격리 HTTP에서 확인했다. 운영/Stage 설정·DB 수동 SQL·배포는 변경하지 않았다. 삭제 접수202와 삭제 완료는 다르며 외부 작업/재시도에 따라 추가 시간이 걸린다.
- 정리/롤백: 이번에 만든 두 격리 PostgreSQL 컨테이너와 전용 자원을 제거했다. 로컬 활성화를 되돌리려면 두 Git 제외 env에서 API 플래그를 이전 미설정(false 기본값) 상태로 되돌리고 API를 재시작한다. worker는 계속 false로 유지한다. 제품 변경은 이번 diff만 되돌리며 이미 탈퇴로 물리 삭제된 데이터는 코드 롤백으로 복원되지 않는다. 커밋/푸시/배포는 수행하지 않았다.

## 2026-11-14

아래 항목의 진행 중·미검증·중단점 상태는 각 조사 시점의 기록이다. 최종 관측 결과는 같은 날짜 상단의 완료 항목을 따르며 현재 실행 세션 상태를 뜻하지 않는다.

### [DONE] 등록된 Google 번호와 PROFILE API 응답 차이 확인

- 목적: 사용자가 계정 전화번호 등록을 확인했으므로, 실제 재현 token의 grant와 People API의 PROFILE 제한/기본 source 응답을 같은 요청에서 비교한다.
- 변경/영향: 원본 응답 수신 직후 BP에서 일회성 token으로 Google 읽기 전용 조회만 수행하는 진단을 준비한다. 추가 scope를 요청하거나 제품 조회 정책/DB/콘솔 설정을 변경하지 않는다. 토큰·번호 원문은 저장/로그에 남기지 않는다.
- 검증/진행: 현재 디버그 서버는 실행 중이며 요청 stack에 멈춰 있지 않아 이번 계정 token은 확인할 수 없다. `googleService.ts:265`에 진단 BP를 추가해 다음 로그인에서 원본 phoneNumbers 유무·실제 phone scope·source별 반환 여부를 비교한다. 사용자가 직접 설정한88행/Controller190행 BP는 보존한다. 계정에 번호가 등록되었다는 사실과 PROFILE API에 번호가 반환된다는 사실을 구분한다.
- 롤백: 이번265행 BP와 일시적인 진단 메모리만 제거한다. 비교 결과 전에는 source 필터를 결함으로 단정하지 않는다.
- 실계정 비교 결과: 이번 요청의 OIDC 계정 일치=true이며 PROFILE 응답은HTTP200/필드 resourceName·etag만 존재/phoneNumbers 없음이었다. 동일 token의 OAuth2Client.getTokenInfo에서 실제 user.phonenumbers.read grant=true를 확인했다. 같은 token·personFields=phoneNumbers로 sources를 생략한 별도 읽기 요청도HTTP200/필드 resourceName·etag만 존재/번호0개였다. 따라서 이번 계정에서 source 제한 제거만으로 번호를 받을 수 없으며 배열 검사/정규화가 존재하는 번호를 버린 경우가 아니다. 최종 저장 사용자/직렬화 phone도 없었다.
- 검증/한계: 초기 비교 진단 실패 후 실제 controller 실행 scope의 HTTP client로15초 상한 요청을 재실행해 비교를 완료했다. source 생략 요청은 진단에서만 수행했고 제품의 PROFILE 정책/요청 scope를 변경하지 않았다. Google 계정에 번호가 등록되어 있다는 사용자 확인과 API가 반환하는 프로필 번호의 차이는 남아 있으며 등록 용도/프로필 반영/Google 제공 정책 중 구체적인 원인은 단정하지 않는다. 반복해서 같은 parser BP를 확인하는 대신 계정의 프로필 번호 제공 상태를 확인할 후속 단계다.
- 정리: 이번에 추가한265행/임시183행 BP와 boolean·필드명·개수만 보관한 임시 진단 메모리를 제거했다. 사용자가 설정한 googleService88행/authController190행 BP는 유지했고 서버 실행을 재개했다. 토큰/번호 원문 출력·저장, 제품 코드/수동 SQL/콘솔 변경·배포는 없다. 추가 제품 회귀 테스트 대신 실계정 API 비교로 검증했다.

### [DONE] Google 전화번호 두 번째 실계정 응답 확인

- 목적: 사용자의 재확인 요청에 따라 이번 로그인에서 Google 번호·저장 번호·응답 번호 존재 여부를 구분한다.
- 변경/영향: 기존 디버그 세션의 BP로 값 존재 여부만 확인한다. 제품 코드/수동 DB/콘솔 설정은 변경하지 않는다.
- 검증: People 응답과 정규화 결과·transaction 완료 User/직렬화 결과를 관측하고 이번 진단 BP를 정리한다. 토큰/전화번호 원문은 출력하지 않는다.
- 롤백: 이번 문서 기록을 되돌리고 진단 BP를 제거한다.
- 결과: `getPhoneForIdentity:265`에서 HTTP200/계정 일치=true/phoneNumbers 필드 존재=false/번호 개수0/정규화 번호 존재=false, `completeLogin:282`에서 phone===null=true를 관측했다. `authController:183`에서는 신규 회원=false/transaction 완료 User.phone 존재=false/직렬화 phone 존재=false였다. 앞선 재현의 기존 번호 보유 결과와 구분한다. 이번에는 Google이 번호를 반환하지 않았고 기존 번호도 없어 응답이 null이다.
- 한계/정리: 이번 token의 실제 grant는 재조회하지 않았으며 최초 재현에서 확인한 grant와 혼동하지 않는다. Flutter 응답 BP는 관측되지 않아 앱 화면의 실제 실행값은 확정하지 않는다. 이번 서버/Flutter BP를 모두 제거하고 실행 중 세션은 유지했다. 제품 수정/수동 SQL/콘솔 변경/배포·추가 회귀 테스트는 수행하지 않았다. 실제 BP/API 응답으로 재확인했다.

### [DONE] Google 전화번호 재확인 BP 준비

- 목적: 사용자 요청에 따라 새 로그인에서 Google 번호 반환 여부를 다시 확인한다.
- 변경/영향: 기존 로컬 서버/Flutter 세션에 진단 BP만 설정한다. 제품 코드/DB/콘솔 설정은 변경하지 않는다.
- 검증: Google 응답/외부 오류/선택 token 누락·저장 결과와 Flutter 응답 지점의 BP 목록 및 실행 세션을 확인한다. 실제 재확인 결과는 로그인 후 별도로 기록한다.
- 롤백: 이번 진단 BP만 제거한다. 토큰/전화번호 원문은 문서/로그에 남기지 않는다.
- 완료: 서버 `googleService.ts:265`(People 응답/정규화 판단), `:268`(HTTP 오류), `:235`(선택 token 누락 시에만)와 `authController.ts:183`(저장·직렬화 결과), Flutter `auth_remote_datasource.dart:109`(서버 응답)에 BP를 설정했다. 서버4개/Flutter1개 목록과 양쪽 로컬 세션 실행 상태를 확인했다. 로그인 재현은 아직이며 BP/문서 작업만 수행해 제품 테스트는 추가 실행하지 않았다.

### [DONE] Google 전화번호 동의 후 화면 미반영 원인 조사

- 목적: 실제 앱·토큰 전달·서버 Google API 조회/번호 저장·화면 초기화 중 누락 단계를 증거로 구분한다.
- 변경/영향: 우선 코드·배포본·안전한 기존 로그와 로컬 디버거로 조사한다. 사용자 토큰/전화번호 원문은 기록하지 않고 기존 미커밋 작업을 보존한다. 이번 요청은 원인 파악이며 운영 코드/DB/콘솔 설정을 임의 변경하지 않는다.
- 검증: 실제 SDK/Repository/DataSource/User 파서/가입 화면과 GoogleService의 optional 실패/정규화·저장 흐름, 기존 테스트/공식 People API 계약을 대조한다. 실제 실패 시각/환경/화면은 사용자 확인을 요청했다.
- 롤백: 이번 조사 문서/임시 재현만 제거한다.
- 사용자 확인: 로그인 오류가 아니라 TestFlight/스토어 앱의 가입 화면 번호 자동 채움 누락이다. 같은 Google 계정으로 디버그 앱 재현에 동의했다.
- 중간 증거: 실제 Google 프로젝트 콘솔에서 People API 활성화, 최근30일 GetPerson 요청5건/오류0%를 확인했다. 이 집계만으로 제보 요청의 응답 내용은 확정하지 않는다. Stage/운영 실행 코드 모두 Google phone 처리 포함·API/worker10개 동일 이미지/healthy다. 보존된 최근48시간 로그에는 Stage Google 인증0건/운영 성공1건이며 해당 계정은 현재 조회되지 않았다. phone 조회 단계/성공·미제공·HTTP 오류는 현재 인증 로그에 기록되지 않는다.
- 코드/회귀: Flutter SDK 선택 access token→Repository→DataSource body→서버 User.phone→User 생성 파서→AuthNotifier→가입 화면 controller 흐름을 직접 읽었다. 서버 Google 단위16개/Flutter 관련83개 통과. Google 외부 응답·SDK는 테스트에서 대체되므로 실계정 원인 증명과 구분한다. 선택 SDK 오류와 서버 Axios 오류는 번호 null로 계속하며 정상 응답도 미제공/지원 외 형식/여러 번호 선택 불가면 null이다.
- 진행: Flutter 로그인 응답 지점에 한정한 중단점을 설정하고 연결된 iPhone 디버그 세션을 시작했다. 토큰/번호 원문 없이 access token 전달 여부·HTTP 응답 user.phone 존재 여부를 검사해 앱/서버 경계를 먼저 확정한다. 실제 재현 결과 전에는 원인을 단정하지 않는다.
- 실행 준비 이력: 최초 iPhone 실행 요청은300초 timeout·앱 미실행으로 실제 로그인에 도달하지 못했고 해당 디버그 세션은 종료했다. 기기는 유선 연결/페어링/개발자 모드 활성화 상태였다. 사용자가 로컬 연결을 준비한 뒤 BP 설정을 요청했다.
- 실계정 결과: 사용자 로컬 재현의 서버 BP에서 선택 access token 수신=true, OIDC userinfo.sub와 ID Token 계정 일치=true를 확인했다. People API는HTTP200이지만 응답에 `phoneNumbers` 필드가 없고 번호 개수0개였다. 정규화 단계에서 번호를 버린 경우와 구분된다. 같은 일회성 token을 공식 OAuth2Client.getTokenInfo로 조회한 결과 `user.phonenumbers.read` 실제 grant=true였다. 토큰/번호/계정 식별 원문은 출력·저장하지 않았다.
- 결론/한계: 이번 재현의 신규 번호 미수신 원인은 Google PROFILE 데이터의 전화번호 미제공이다. 동의·scope grant·정상 HTTP 응답은 번호 데이터 존재를 보장하지 않는다. Google 계정이 왜 이 필드를 제공하지 않는지(계정 프로필/번호 용도 등)는 이번 응답만으로 확정하지 않는다. 테스트 계정에는 기존 저장 번호가 있어 transaction 완료 User.phone과 직렬화 phone은 존재했다. Google 수신 번호와 기존 DB 번호를 혼동하지 않는다. TestFlight 당시 요청 응답·가입 화면 미리 채움의 실제 실행값은 이번 로컬 재현과 별개이며 Flutter 응답 BP는 관측되지 않았다.
- 정리/영향: 진단용 메모리에는 실제 권한 여부 boolean만 잠시 두고 즉시 삭제했다. 읽기 전용 localhost health 요청으로 비동기 권한 조회 완료를 확인했고HTTP200이었다. 이번에 만든 서버/Flutter BP를 모두 제거하고 사용자의 서버/앱 세션은 실행 상태로 유지했다. 제품 코드/DB 수동 SQL/콘솔 설정/배포는 변경하지 않았다. 사용자 로그인 자체의 기존 인증 transaction은 정상 진행했다. 추가 수정·테스트 대신 실제 BP/API 응답으로 원인을 확인했으며 원래 회귀 결과는 위 기록을 따른다.

### [DONE] 로컬 Google 전화번호 확인용 BP 준비

- 목적: 사용자 재현 시 Google 토큰 전달·People API 번호 반환·정규화·저장 응답·Flutter 수신 경계를 확인한다.
- 변경/영향: 기존 로컬 디버그 세션에 BP만 설정한다. 제품 코드/DB/콘솔 설정을 변경하거나 앱을 다시 실행하지 않는다. 로그·문서에 토큰/번호 원문을 남기지 않는다.
- 검증: 실제 소스 행과 BP 목록·연결된 디버그 세션을 확인한다. BP 준비 완료와 실계정 수신 검증 완료는 구분한다.
- 롤백: 이번 Google 진단 BP만 제거하며 기존 다른 BP/세션을 보존한다.
- 완료: 서버 `googleService.ts:235`(선택 token 유무), `:265`(People 응답), `:268`(외부 HTTP 오류), `:282`(정규화 결과)와 `authController.ts:183`(transaction 완료 사용자 phone)에 BP를 설정했다. Flutter `auth_remote_datasource.dart:109`에 서버 응답 BP를 설정하고 이전 조사에서 중복 생성한 동일 행 BP·불필요한 Repository BP를 정리했다.
- 검증/다음: 서버 BP5개와 Flutter BP1개 목록을 확인했다. 로컬 서버 Node 디버그 세션과 iPhone `ShiftMate (debug local)` 세션 모두 실행 중이며 사용자 로그인 재현을 기다린다. 실제 token/People phone/저장·화면 반영은 아직 미검증이다. BP 설정·문서만 변경했으므로 제품 회귀 테스트를 추가 실행하지 않았다.

## 2026-11-13

### [DONE] 네이버·구글 변경을 함께 병합 배포하고 로컬 상태 정리

- 목적: 사용자 요청에 따라 누락된 네이버 전화번호/사진 변경을 커밋·푸시하고 기존 구글 변경과 함께 develop→main 실제 병합으로 배포한다.
- 변경/영향: 네이버 서비스·두 인증 경로·OpenAPI·관련 테스트/문서와 CI 통합 검증을 반영한다. 이미 배포된 구글 소스가 최신 develop과 동일한지 확인한다. 별도 그룹/이전 Flutter UI 작업은 보존한다.
- 검증: 두 공급자 단위/실DB 통합·병합 main 전체 회귀·자동 CI·Stage/운영 readiness/두 공급자 OpenAPI/실행 코드를 확인한다. 기존 phone 컬럼/unique를 사용하므로 신규 SQL/env는 없다.
- 상태 정리: 기존 checkout이 origin/develop보다2커밋 뒤여서 이미 커밋된 구글 코드도 수정으로 표시되고 있다. 전체 미커밋 스냅샷/현재 ref와 index 상태를 보존한 뒤 작업 파일을 바꾸지 않고 최신 develop 기준으로 정렬한다.
- 롤백: 직전 호환 이미지로 복구하고 사용자 전화번호/기존 사진·기타 미커밋 작업을 유지한다. 배포 식별자/실제 인프라는 비공개 기록에 남긴다.

- 완료: 네이버 소스a680af5를 origin/develop에 push하고 구글 기능이 포함된 develop 전체를 main에 실제 merge해 Stage/운영 배포를 완료했다. 이번에는 두 공급자의 전화번호 저장/사진 신규 수집 중단이 같은 이미지에 포함된다. 신규 SQL/env/사용자 데이터 변경은 없다.
- 최종 검증: 병합 main156 pass/0 fail/15 opt-in skip, 실제 전용 PostgreSQL 네이버13/구글16 pass, 배포 정적 검사 통과. 자동 CI의 두 공급자 통합 검증·기존 회귀·이미지 빌드·배포가 모두 성공했다. 양 환경 readiness HTTP200, 두 네이버 경로/구글 OpenAPI·실제 validation400, 실행 파일의 두 공급자 phone/사진 제외/네이버 공통 transaction과 API·worker10개 동일 이미지/healthy를 확인했다. 실제 소셜 계정/토큰은 사용하지 않았다. 배포 식별자/이미지/환경별 기록은 비공개 WORKLOG에 남긴다.
- 로컬 상태: 최초22개 수정/신규 파일과 이전 ref·patch·해시를 저장하고 staged 작업 없음 확인 후 HEAD/index만 최신 develop으로 정렬했다. 작업 파일 해시22개는 모두 동일했으며 네이버/구글 src·test·package.json 미커밋 변경0개다. 별도 그룹 가이드/기존 조사 기록인3개 문서 변경은 보존했다.
- 사용자 인수: 최신 앱에서 Google/Naver 신규/기존 로그인, 전화번호 제공/미제공·동의 거부와 기존 번호/사진 보존을 확인한다. Google 선택 동의는 수정된 Flutter 재빌드가 필요하며 이번 서버 배포는 앱 스토어 업로드가 아니다.

### [DONE] 네이버 전화번호 수집 적용 및 Flutter 연동 확인

- 목적: 승인된 네이버 동의 항목 변경 계획을 구현하고 Flutter 적용 필요 사항을 실제 코드로 확인한다.
- 변경/영향: 네이버 사진 수집 제거, mobile 정규화·신규/빈 번호만 저장, 두 로그인 경로 공통 transaction을 적용했다. 기존 번호·사진/key·이름·가입 완료 정본은 보존한다. 번호 충돌409/다른 네이버 계정 덮어쓰기409/탈퇴 진행409 및 안전한 인증401/외부503/내부500·최상위 message 호환을 반영했다. 사용자·템플릿·세션은 원자적으로 저장하고 subject/email/행 잠금으로 경합을 처리한다. DB migration/env/seed·공개 규칙/도면 변경은 없다.
- 파일: src/services/naverService.ts·src/controllers/authController.ts·src/openapi.ts·신규 src/openapi/naverAuthOpenApi.json·신규 test/naverAuth.test.cjs·신규 test/naverAuthIntegration.test.cjs·기존 test/profileCompletion.test.cjs·package.json과 OAuth/PROJECT_CONTEXT/DECISIONS(ADR-0048)/WORKLOG. 새 파일 역할/의존성/사용 예는 OAUTH_API_GUIDE에 기록했다. 기존 미커밋 변경과 작업 중 관측된 다른 Google 문서 변경은 보존했다.
- 테스트: strict TypeScript build 성공. 네이버 단위16개 포함 관련 Google/Kakao/프로필 회귀45 pass/0 fail/1 skip(공개 checkout의 비공개 배포 SQL 미포함). 전용 임시 PostgreSQL16·실제 Express HTTP/실제 DDL 통합13 pass/0 fail: 두 경로 신규 번호/사진 null·요청 body phone 무시·누락 입력·기존 프로필 보존·중복409·동일 회원/번호 경합·프로필 편집 경합·탈퇴 진행·템플릿/세션 rollback·오류 비노출·실제 OpenAPI·validation400을 확인했다. 네이버 외부 API만 mock이며 실제 계정 인증은 수행하지 않았다. 별도 lint script/설정이 없어 build·CJS 구문·문서 diff로 확인한다.
- Flutter 결과: SDK/Repository/DataSource/User 생성 파서/가입 화면/Provider/로그인 dialog를 직접 읽었다. 서버 phone 미리 채움·사진 null 기본 아바타·미완료 화면 분기·최상위 오류 문구가 이미 지원되어 필수 수정은 없다. 네이버 DataSource는 공통 ApiException 대신 메시지만 보존하므로 code/request_id 분기는 후속 개선이다. 앱 소스/SDK/문서를 수정하지 않았다. 기존 네이버 SDK/Repository/Provider/프로필 화면52 pass와 DataSource 기존18개+임시 서버 응답 계약2개20 pass, 합계72 pass/0 fail. 임시 probe는 /private/tmp/shiftmate_naver_flutter_contract_test.dart이며 nullable 사진/phone·requires_profile_setup·409 한국어 메시지를 실제 DataSource로 검증했다.
- 롤백: 이번 네이버 관련 코드/문서 추가분을 되돌리고 이미 저장된 전화번호·사진은 유지한다.
- 결과/다음: 로컬 구현·회귀·Flutter 호환 확인 완료. CJS 구문·OpenAPI JSON·git diff --check를 통과했고 이번 작업 전용 임시 PostgreSQL 컨테이너/볼륨을 제거했다. 운영/Stage DB·설정은 변경하지 않았다. 실제 네이버 동의 설정/기존 사용자 mobile 제공·재동의·실기기 인수는 서버 배포 후 필요하다. 커밋/푸시·운영 배포는 수행하지 않았다.

### [DONE] Google 로그인 커밋·푸시와 develop 병합 배포

- 목적: 사용자 요청에 따라 검증한 Google 변경을 커밋/푸시하고, develop을 비공개 main에 실제 병합한 뒤 서버를 배포한다. 이후 배포도 선별 cherry-pick 대신 develop→main 병합을 기본으로 한다.
- 변경/영향: Google 관련 변경과 의존 관계만 확인해 커밋하고 기존 다른 미커밋 작업은 보존한다. 공개 develop의 민감정보 제외·배포용 main의 비공개 설정을 유지한다. Flutter 변경도 관련 범위만 커밋/푸시한다.
- 검증: 원격/병합 이력과 전체 배포 대상 차이·운영 DB 기존 제약을 읽기 전용 확인하고, 병합 결과 테스트/CI·Stage/운영 readiness·OpenAPI를 확인한다. Google 자체에는 신규 migration이 없으나 병합에 따라오는 기존 변경의 DB 영향은 별도로 확인한다.
- 롤백: 검증된 직전 서버 이미지/배포 커밋으로 복구하며 사용자 phone/기존 사진과 기존 미커밋 작업을 보존한다.
- 사전 확인: 원격 최신 상태·전체 병합 차이를 확인했다. Stage/운영에 읽기 전용으로 phone 컬럼/unique·events1~5 CHECK/default1·레벨0/범위 밖0건을 확인해 이번 병합에는 신규 SQL 실행이 필요 없다. Google 변경만 별도 작업 트리에 구성하고 다른 네이버/그룹 미커밋 변경은 제외했다. 검증 뒤 develop을 main에 실제 merge하며 실행 식별자/로그는 비공개 배포 기록에서 관리한다.

- 완료: 서버 Google 소스3d61f36을 origin/develop에 push하고 해당 develop 전체를 비공개 main에 실제 merge했다. 병합 parent/ancestor를 확인했으며 기존 개인 일정1~5 코드도 포함했다. 비공개 배포 설정·스토리지 보완과 기존 기록을 보존했고 강제 push/cherry-pick은 하지 않았다.
- 최종 검증: 병합 main 전체140 pass/0 fail/14 opt-in skip, 실제 격리 PostgreSQL Google16/개인 일정11 pass와 배포 정적 검사 통과. 자동 CI의 전체 통합 검사·이미지 빌드·Stage/운영 배포가 성공했다. 양 환경 readiness HTTP200·선택 access_token/phone OpenAPI·실제 access_token validation400과 API/worker10개 동일 이미지/healthy를 확인했다. 배포 자체는 SQL/env/사용자 데이터를 변경하지 않았다. 실행 식별자/이미지/환경별 기록은 비공개 WORKLOG에서 관리한다.
- Flutter: 다른 미커밋 UI/iOS 탈퇴 변경을 제외한 독립 소스를850e45d로 origin/develop에 push한 뒤 dff95c1로 origin/main에 실제 merge했다. 원격 기준 인증105 pass/0 fail·변경 Dart7개 분석0건/포맷변경0·diff 검사 통과다. 이전117개는 다른 로컬 작업이 함께 있는 원본 작업 트리 결과이며 구분한다. 앱 스토어 업로드/설치·실계정 Google 동의/번호 수신은 수행하지 않았다.
- 사용자 테스트: 별도 SQL 실행 없이 최신 Flutter 소스를 재빌드/설치한 뒤 Google 신규 로그인·번호 제공/미제공·동의 취소·기존 번호/사진 보존·가입 완료·로그아웃/탈퇴를 확인한다. 기존 앱 바이너리에는 새 권한 요청이 없으므로 서버 배포만으로 새 전화번호 연동이 생기지는 않는다.

### [DONE] Google 사진 수집 중단·전화번호 선택 동의 연동

- 목적: 승인된 Google 동의 범위에 맞춰 사진을 신규 수집하지 않고 전화번호를 가입 정보에 제공한다.
- 변경/영향: Google 로그인 API의 선택 access_token·동일 계정 검증·People API 조회·신규/빈 번호 저장과 Flutter SDK/전송/가입 미리 채움을 구현한다. 번호 미제공/동의 거부는 기존 직접 입력으로 진행한다. 기존 미커밋 작업과 기존 번호·사진·가입 완료 상태를 보존한다.
- 변경 결과: 기존 Google endpoint의 선택 access_token·서버 userinfo.sub 대조/People API PROFILE phoneNumbers·국내01x/+82 정규화·신규/빈 번호만 원자 저장·전화번호 중복/탈퇴 진행409를 구현했다. picture는 읽지 않고 신규 사진은 null이다. 기존 번호/사진/key/프로필 완료·구형 ID Token 전용 앱을 보존하며 body phone은 무시한다. OAuth token은 저장/로그하지 않는다.
- 파일: src/services/googleService.ts·src/routes/authRoutes.ts·src/controllers/authController.ts·src/openapi/googleAuthOpenApi.json·test/googleAuth.test.cjs·test/googleAuthIntegration.test.cjs·기존 Google fixture와 GOOGLE_SIGN_IN_SERVER_GUIDE/OAUTH_API_GUIDE/PROJECT_CONTEXT/DECISIONS(ADR-0049)/WORKLOG. 기존 controller/문서의 네이버 등 미커밋 변경은 보존했다. 신규 영구 파일/패키지/env/운영 migration은 없다.
- 서버 검증: strict TypeScript build 통과. Google16개 포함 인증/프로필 단위·계약49 pass/0 fail/기존 비공개 배포 SQL1 skip. 새 폐기용 PostgreSQL16에서 실제 Express HTTP·신규/기존 번호·기존 이미지/key·완료 상태 보존·token 계정 불일치401·선택 token validation400·조회 실패 직접 입력·중복409·동일 번호 경합·신규/기존 갱신 rollback·탈퇴 진행409 등16 pass/0 fail. Google 외부 API만 mock이며 실제 Google 계정은 사용하지 않았다.
- Flutter 검증: 인접 프로젝트 SDK/Repository/DataSource와 기존 관련 테스트·가입 위젯을 직접 수정했다. 선택 동의 실패 fallback·앱 JWT 저장/실패 정리·phone 파싱·가입 미리 채움/사진 null·로그아웃/탈퇴 포함 인증 전체117 pass/0 fail. Dart7개 analyze 진단0·format 변경0·범위 diff 공백 검사 통과. 문서/ADR-0081/WORKLOG도 갱신했다.
- 검증 중 보완: 서버 확장 HTTP 테스트가 기존 인증 제한10회를 넘겨429가 된 것을 실제 rateLimit 코드와 응답으로 확인하고 테스트 프로세스만200회로 설정했다. Flutter 신규 아바타 검증은 화면 전체 같은 아이콘2개를 세던 테스트를 실제 아바타 하위로 제한해 해결했다. 운영 rate limit·제품 UI는 변경하지 않았다. 최종 OpenAPI JSON·CJS 구문·문서 diff를 확인한다.
- 롤백: 이번 Google 코드/문서 변경만 복구하며 이미 저장한 phone과 기존 이미지는 유지한다.
- 결과/다음: 서버와 Flutter 로컬 구현·회귀·문서화를 완료했다. 사용자의 콘솔 화면에서는 phone scope가 비민감 범위에 등록되어 있음을 확인했으며 People API 활성화/실계정 동의·번호 수신·실기기/배포는 미검증이다. 서버 선배포 후 앱 재빌드/설치와 Stage iOS/Android 인수가 필요하다. 운영 DB/사용자 데이터/설정·커밋/푸시/배포는 수행하지 않았다. 상세 사용 예·배포/롤백은 Google 서버 가이드 상단을 따른다.

### [DONE] Google 소셜 로그인 수집 정보와 콘솔 확인 경로 조사

- 목적: 문서·실제 코드의 Google 제공 정보와 개발자 콘솔 설정 확인 범위를 구분한다.
- 변경/영향범위: 읽기 전용 조사 후 Google 서버 가이드와 이 작업 일지만 보완한다. 제품 코드·DB·OAuth 설정은 변경하지 않는다.
- 확인: 서버 Google 가이드·ADR-0024·서비스와 인접 Flutter Google 가이드·SDK 호출을 대조하고 Google 공식 문서에서 Data Access 경로를 확인한다.
- 결과: 검증된 sub/email/name/picture의 신규 저장과 email_verified 검증, 기존 프로필 자동 갱신 없음·Google 전화번호 수집 없음·앱 추가 권한 요청 없음을 코드로 확인했다. 콘솔 실제 등록 목록은 미조회이며 기본 OIDC 정책과 구분해 가이드에 명시했다.
- 파일: `_docs/GOOGLE_SIGN_IN_SERVER_GUIDE.md`, `_docs/WORKLOG.md`. 기존 Google 가이드의 수집 항목·확인 경로만 보완하며 설계/정책 변경이 없어 ADR 추가는 없다.
- 테스트: 서버 서비스/route/controller·인접 Flutter SDK 호출과 가이드·ADR-0024·schema.drawio/공개 흐름을 대조했다. Google 공식 문서의 Data Access 경로와 OIDC claim 의미를 확인했다. 문서 diff 공백 검사를 수행하며 제품 코드 변경이 없어 build/실행 테스트는 하지 않는다.
- 롤백: 이번 조사로 추가한 문서 문단만 제거한다.

### [DONE] 네이버 로그인 동의 항목 변경 분석 및 계획

- 후속: 아래는 구현 전 조사 이력이다. 이후 같은 날짜의 네이버 구현·네이버/Google 병합 배포로 완료했으며 현재 계약은 ADR-0048과 OAUTH_API_GUIDE를 따른다.

- 목적: 프로필 사진 동의 제거·전화번호 동의 추가에 맞춰 서버 변경 가능 여부와 구현 범위를 확인한다.
- 변경/영향: 네이버 두 로그인 경로, 사용자 저장·프로필 완료·전화번호 제약과 공식 API 문서를 조사한다. 이번 범위는 분석/계획 및 문서 기록이며 제품 코드·DB·배포는 변경하지 않는다.
- 파일: 기존 `_docs/WORKLOG.md`, `_docs/PROJECT_CONTEXT.md`에 결과를 기록한다. 기존 미커밋 변경은 보존한다.
- 결과: 사진 누락은 현재도 허용되며 mobile은 타입 선언만 있고 실제 반환/저장이 없다. phone 컬럼·하이픈 정규화·unique/CHECK가 이미 있어 현재 코드 기준 migration은 불필요하다. 두 로그인 경로 공통 저장 함수, 신규/빈 번호 보완·기존 번호/사진 보존, 누락 시 프로필 입력 유지, 충돌409와 transaction 원자성, 가입 완료 정본 유지 및 Stage 인수 계획을 PROJECT_CONTEXT에 기록했다. 이는 미구현 제안이며 정책 확정 ADR은 구현 시 추가한다.
- 테스트: 관련 서비스/controller/route·User/phone 유틸·DDL·schema/visibility 도면·인증/프로필 기존 테스트를 정적으로 대조했다. 네이버 공식 프로필 명세와 개발가이드의 mobile/선택 제공/재동의 계약을 확인했다. `git diff --check`를 통과했다. 제품 코드 변경이 없어 build·실행/회귀 테스트는 수행하지 않았다.
- 롤백: 이번 분석 문서 추가분만 제거한다.
- 다음: 개발자센터 실제 필수/추가 설정·기존 사용자 재동의와 실제 mobile 응답 형식을 구현 인수에서 확인한다. 운영 DB/Flutter 코드는 이번 조사에서 조회하지 않았다. 기존 사진 일괄 삭제·계정 연결 정책 변경은 별도 범위다. 현재 HEAD와 origin/develop의 이력 차이0인 기존 checkout을 유지했고 커밋/푸시/배포는 하지 않았다.

### [DONE] Google 탈퇴 간헐 오류 로그 확인

- 후속(2026-11-16): 서버 탈퇴 진행 오류 매핑은 d834bb8/ADR-0051로 보완했다. 당시 로그인500 두건의 실제 원인은 여전히 소급 확정하지 않는다.

- 목적: 사용자가 현재 재현되지 않는다고 알려 서버 요청 도달 여부와 당시 로그로 원인을 좁힌다.
- 변경/영향: 사용자가 운영 Release/TestFlight에서 발생했다고 확인했다. 캡처 00:54를 기준으로 운영 API 전체·탈퇴 worker의 2026-11-13 00:35~조회 시점 로그와 운영 탈퇴 요청의 상태/시각을 읽기 전용으로 조사했다. 실행 코드/운영 설정/사용자 데이터는 변경하지 않았다.
- 결과(한국 시각): 00:54 전후 서버 탈퇴 요청은 없었다. 01:01:16·01:01:29·01:01:47·01:03:59의 DELETE /api/v1/auth/account 4건은 모두202였다. 조회 당시 첫 요청은01:01:18에 완료했고 나머지3건은PENDING/attempt0이었다. 접수202와 물리 삭제 완료는 별개다. 관측 시간대 API 로그 총량은 컨테이너별 약120줄로 tail6000 상한 미만이며 세 운영 API 로그 조회가 모두 성공했다.
- 별도 관측: 01:02:29·01:02:50의 Google 로그인은500/INTERNAL_SERVER_ERROR,01:03:01에는 신규 로그인201이었다. 같은 request_id의 안전 오류 로그에는 Error/code=null/http_status=null만 있어 두500의 실제 원인을 확정할 수 없다. 운영 dist의 generateTokens는 비ACTIVE 사용자에 일반 Error(ACCOUNT_DELETION_IN_PROGRESS)를 던지고 Google 컨트롤러가500으로 매핑하는 경로가 있음을 직접 확인했다. 당시 두건과 그 경로의 연결/동일 사용자 여부는 미확정이다. worker가 유휴10분 대기하므로 접수 후PENDING이 관측될 수 있다.
- 앱 로그/한계: 현재 Google SDK 실패를 서버에 전송하는 코드/과거 영속 수집기는 없으며 Dio 경로/상태와 서버 ApiException request_id만 콘솔에 출력한다. 연결 기기 목록은 확인했으나 iOS log collect는root를 요구하고 sudo -n도 암호가 필요해 수집하지 못했다. 권한 설정·앱 실행/설치·삭제 재시도는 하지 않았다. 따라서 Google400의 응답 body와 당시 token 상태·만료/폐기 원인은 여전히 확정하지 않는다. 현재 미재현은 앞선 로컬 수정의 실기기 적용/해결 증거가 아니다.
- 검증: SSH/Docker 로그 조회exit0, 운영 코드 일부 읽기exit0, 식별자/이메일/token을 제외한 SQL SELECT를 BEGIN READ ONLY/3초timeout으로 실행해4개 시각/상태만 확인했다. sudo 없는 Docker 권한으로 읽었다. 문서diff 검사를 수행하며 코드 변경이 없어 build/회귀 테스트는 재실행하지 않았다.
- 롤백: 이번 조사 문서 기록만 제거한다.
- 다음: 원시 로그/요청ID·접속 정보는 공개 문서에 넣지 않고 저장소 밖 접근 제한 임시 디렉터리에 보관했다. 다음 발생 시 같은 기기/시각의 Google SDK 로그가 필요하다. Google 탈퇴와 내부 삭제의 경계·탈퇴 처리 중 재로그인500 매핑은 근거를 분리해 후속 검토한다. 이번 턴의 제품 코드·DB 변경/배포·커밋/푸시는 없다.

### [DONE] Google 회원 탈퇴 iOS HTTP 400 조사 및 수정

- 목적: Google SDK 연결 해제 오류로 회원 탈퇴가 중단되는 제보를 재현하고 수정한다.
- 변경/영향: 서버 요청 이전 Google SDK 실패 전파와 UI 예외 원문 표시를 확인했다. Flutter iOS 세션 복원·필요 시 갱신/동일 계정 대조 후 해제, 세션 부재·불일치/원시 iOS400 재로그인 분기, 기타 SDK/미분류 탈퇴 오류의 사용자용 문구를 적용했다. Android 직접 해제·최근 전체 로그인·202 세션 정리·서버 실행 코드/DB/env는 보존한다. 기존 사전 해제 실패 우회 정책은 변경하지 않았다.
- 파일: 인접 Flutter google_login_service.dart·auth_repository_impl.dart·auth_provider.dart와 기존 관련 테스트4개·PROJECT_CONTEXT/DECISIONS(ADR-0080)/WORKLOG. 서버는 이번 PROJECT_CONTEXT/WORKLOG만 추가했다. 신규 영구 파일은 없다. Flutter에는 origin/main만 있어 기존 main 기반 로컬 develop을 만들었고 서버는 origin/develop과 같은 기존 codex/private-events를 유지했다. 미커밋 작업은 보존했다.
- 근거/재현: 설치된 google_sign_in7.2.0/google_sign_in_ios6.3.0/GIDSignIn.m의 disconnect는 현재/키체인 token을 선행 갱신 없이 revoke한다. lightweight authentication은 iOS restorePreviousSignIn으로 연결되어 token을 필요 시 갱신한다. 보관한 수정 전 실제 서비스에 동일 PlatformException을 주입해 원문 전파를 재현했다. 제보된 실제 Google 응답 body·token 상태는 미확인이므로 만료를 확정하지 않는다.
- 테스트: 수정 전 probe1 pass, 수정 범위4파일44 pass, 인증 기능 전체111 pass/0 fail. Dart7개 분석 진단0건·format 변경0·범위 diff 검사 통과. 최초 불필요 import1건을 수정하고 재분석했다. DebugMCP는 테스트 중단점 대신 기존 release 구성을 실행해 중단점에 도달하지 못했고 즉시 stop/중단점 정리 후 no-session을 확인했다. 실제 Google 계정/실기기·서버 요청/배포 인수는 수행하지 않았다. 서버 제품 코드 변경이 없어 서버 build/DB suite는 재실행하지 않았다.
- 롤백: 이번 Google 탈퇴 관련 변경과 문서 추가분만 되돌린다.
- 결과/다음: 코드·문서·로컬 회귀 완료. 앱 반영에는 Flutter 재빌드/설치가 필요하며 로그인 직후/시간 경과/재실행 후 실제 탈퇴를 확인해야 한다. 커밋/푸시·Stage/운영 배포는 하지 않았다. 사본·모의 재현·테스트 로그는 /private/tmp/shiftmate_google_deletion_20261113에 보관한다.

## 2026-11-12

### [DONE] 그룹 생성자 회원 탈퇴 후 그룹 정보 화면 실패 원인 분석

- 후속(2026-11-16): 인접 Flutter 모델은 `String?`/`as String?`가 반영되어 있다. 이번 정리에서는 소스만 읽었으며 실기기/운영 적용은 확인하지 않았다. 서버 OpenAPI nullable 표기는 후속이다.

- 목적: 소유권 자동 승계·캘린더 조회는 유지되지만 그룹 정보 화면만 실패하는 원인을 확인한다.
- 변경/영향: 서버 탈퇴·상세 조회·DB FK와 Flutter 상세 파싱/오류 표시를 조사한다. 요청 범위는 원인 분석이며 제품 코드·DB·배포는 변경하지 않는다.
- 파일: 결과를 WORKLOG/PROJECT_CONTEXT 및 기존 그룹 프론트 API 가이드에 기록한다.
- 결과: 탈퇴 migration의 groups.created_by_user_id nullable/ON DELETE SET NULL, worker의 OWNER 승계 후 users 삭제, 서버 상세 null 반환과 Flutter의 non-null String 강제 변환 불일치를 확인했다. 최초 생성자와 현재 OWNER는 별도 값이다. 목록·캘린더는 생성자 ID를 파싱하지 않는다. 기존 프론트 가이드의 null=N 표를 Y로 정정했다. 새 설계 결정이 없어 ADR은 추가하지 않는다.
- 테스트: 실제 Flutter group_models.dart를 import한 임시 Dart probe에서 문자열 생성자/OWNER 파싱 성공 → 생성자만 null로 변경하면 209행 TypeError 발생을 확인했다(exit 0). DebugMCP는 세션/중단점에 도달하지 못해 직접 Dart 실행으로 재현했으며 남은 세션/중단점 없음도 확인했다. 운영 DB/실응답·실기기 및 서버 DB 통합 테스트는 이번에 실행하지 않았다. 제품 코드 변경이 없어 build/전체 테스트는 재실행하지 않았다.
- 롤백: 이번 조사 문서 항목만 되돌린다.
- 다음: Flutter 필드 String?·파싱 as String? 및 null 응답/화면 회귀 검증, 서버 OpenAPI nullable 누락 보완. 이번 요청 범위인 원인 분석은 완료했으며 수정/커밋/푸시/배포는 미수행이다.

### [DONE] 그룹 비친구 근무표 Stage/운영 배포

- 목적: 사용자의 후속 배포 요청에 따라 같은 그룹 비친구 근무표 공개 기능을 서버에 적용한다.
- 변경/영향: 공개30add46 그룹 기능만 기존 비공개 main에 선별 반영하고 기존 Stage→운영 자동 배포를 완료했다. 별도 개인 일정1~5/기존0 보정796f532는 포함하지 않았다. 그룹 기능에 DB migration/env/seed는 없으며 실제 사용자 데이터는 변경하지 않았다.
- 테스트: 배포용 main strict build·전체131 pass/0 fail/14 skip, 개인 일정/그룹 공개 PostgreSQL·실제 HTTP10 pass, 그룹20명/100일8 pass, monitor3개·Bash/YAML·문서 cmp·diff 검사 통과. 기존 CI의 캐시/Redis·개인 일정·Push·Apple/Google/Kakao·프로필·탈퇴/개인정보 통합·이미지 빌드·배포가 모두 성공했다. 양 환경 readiness HTTP200/success=true/cache=ready, 새 그룹 OpenAPI 정책 및 무인증 그룹 조회401을 확인했다.
- 보완 항목: 기존 변경 없는 잠금파일의 audit22건은 의존성 별도 보완으로 기록했다. 실사용자 인증 데이터 조회/생성과 Flutter 실기기 인수는 수행하지 않았다.
- 롤백: 직전 검증된 private 호환 이미지로 복구하고 DB 데이터/private 필터를 보존한다. 이번 배포는 성공해 롤백하지 않았다.
- 결과/다음: 서버 배포 완료. 세부 실행 식별자/이미지·환경별 결과는 비공개 작업 일지에서 관리한다. 이번 검증 전용 DB 컨테이너/네트워크·임시 SQL/의존성 symlink는 정리했다. 실기기 그룹 캘린더 인수는 후속이다.

### [DONE] 그룹 레벨0 근무표 변경 커밋·푸시

- 목적: 사용자 요청에 따라 검증된 그룹 비친구 근무표 공개 변경을 origin/develop에 반영한다.
- 변경/영향: 관련 소스·OpenAPI·테스트·도면·문서만 커밋한다. develop은 다른 worktree에서 사용 중이므로 현재 origin/develop 기반 codex/private-events에서 커밋하고 HEAD:develop으로 명시적으로 push한다.
- 테스트: 커밋 전 strict build·CJS 구문·OpenAPI JSON/도면 XML·diff 검사를 통과했다. fetch 후 HEAD와 origin/develop 이력 차이는0이다. 기존 구현의 관련37개 통과·전체 기존17개 실패 동일 결과를 유지하며 이번에는 DB/전체 테스트를 재실행하지 않았다.
- 롤백: 해당 기능 커밋의 그룹 조회/계약 변경을 복구한다. DB 데이터와 개인 일정 보호는 유지한다.
- 결과/다음: 기능 커밋 [30add46](https://github.com/hspark-1/shift_calendar_server/commit/30add46)을 origin/develop으로 push 완료했다(021d19c→30add46). 현재 checkout은 codex/private-events를 유지하며 결과 기록은 후속 문서 커밋으로 반영한다. Stage/운영 배포·DB 변경은 수행하지 않았다.

### [DONE] 그룹 비친구 멤버의 레벨0 근무표 열람

- 목적: 같은 그룹의 활성 멤버가 친구 관계 없이도 레벨0에 해당하는 근무표를 조회하게 한다.
- 변경/영향: 그룹 기간 캘린더의 멤버 접근 상태·근무 조회만 변경하고 개인 일정은 기존 친구/ACL/레벨/private 규칙을 유지한다. 사용자 답변에 따라 소유자→조회자 명시적 can_view=false 차단을 친구 여부와 관계없이 유지한다.
- 파일: src/services/groupService.ts·src/openapi/groupOpenApi.json·test/eventPrivacyIntegration.test.cjs·test/groupIntegration.test.cjs·schema/visibility_flow.drawio·그룹 API/프론트/실행검증 가이드·PROJECT_CONTEXT/DECISIONS(ADR-0047)/WORKLOG. 새 영구 파일은 없다.
- 변경 상세: 비친구/설정 없는 활성 멤버는 VISIBLE, 명시적 차단은 DENIED로 유지한다. 근무 SQL에서 활성 그룹·조회자/소유자 멤버십을 재확인하고 날짜/soft delete를 유지한다. 개인 일정 view·친구 API·Redis는 보존한다. 기존 그룹 통합 테스트는 migration/rollback 검증 후 현재 final_schema로 Google/Push 의존성을 준비하고 이벤트 fixture의 과거0을1로 맞췄다. 제품 schema 변경은 없다.
- 테스트: strict build·관련 서비스/인증 HTTP18 pass·격리 PostgreSQL/실제 HTTP11 pass·그룹20명/100일 통합8 pass. 비친구의 잔존 고레벨/설정 없음·차단 방향/비친구 명시적 차단·친구 삭제 후 근무만·개인 일정/private 비노출·탈퇴/제거/삭제 그룹/기간/soft delete·집계3 query를 확인했다. 초기 localhost EPERM은 허용 환경 재실행으로 해소했고 HTTP 전체 query6에는 각 router 인증3회가 포함되어 서비스 집계3회와 분리 검증했다. DebugMCP 세션이 중단점에 도달하지 못해 실제 route/auth 코드로 원인을 확인했으며 임시 진입점/중단점을 정리했다. JSON/XML·CJS 구문·diff 검사 통과. 별도 lint 명령/설정은 없다.
- 전체 회귀: 현재123개93 pass/17 fail/13 skip, 변경 전 HEAD 별도 사본도93/17/13이며 실패 이름17개가 동일해 신규 실패0개다. 기존 실패는 Apple 계약과 비공개 배포 파일 누락 관련으로 목표 밖 파일은 수정하지 않았다.
- 롤백: 그룹 조회 변경을 되돌린다. 친구 관계/설정·DB schema·개인 일정 공개 view는 변경하지 않는다.
- 결과/다음: 로컬 구현/검증·문서 갱신 완료. DB migration/env/seed는 없다. origin/develop과 동일한 HEAD에서 시작한 기존 codex/private-events checkout을 유지했다. 커밋/푸시·Stage/운영 배포·실기기 인수는 수행하지 않았다. 이번 작업 전용 DB 컨테이너/네트워크와 baseline 소스 사본은 정리 완료했다.

### [DONE] 개인 일정 공개 레벨 변경 커밋·푸시

- 목적: 사용자 요청에 따라 개인 일정 공개 레벨1~5 변경을 공개 origin/develop에 반영한다.
- 변경/영향: 현재 관련 소스·증분 SQL·OpenAPI·도면·테스트·문서만 커밋한다. develop은 다른 worktree에서 사용 중이므로 현재 codex/private-events에서 커밋하고 origin/develop으로 명시적으로 push한다.
- 테스트: 이번 커밋 전 TypeScript build·개인 일정 서비스/HTTP9개(0 fail)·OpenAPI JSON/도면 XML 파싱을 통과했다. HTTP 리스닝의 sandbox EPERM은 localhost 허용 환경 재실행으로 해소했다. fetch 후 HEAD와 origin/develop 이력 차이는0이다. diff 검사도 수행한다. 전체/격리 DB 검증은 아래 구현 작업 기록을 참조하며 이번에는 재실행하지 않았다.
- 롤백:1~5·private/ACL을 유지하는 호환 수정 커밋으로 복구하며 보정된 데이터를0으로 되돌리지 않는다.
- 결과/다음: 기능 커밋 [796f532](https://github.com/hspark-1/shift_calendar_server/commit/796f532)을 origin/develop으로 push 완료했다(880c37e→796f532). 현재 checkout은 codex/private-events를 유지한다. Stage/Center 서버 배포와 DB SQL 실행은 수행하지 않았다. 해당 환경 적용 및 실기기 인수는 후속이다.

### [DONE] 개인 일정 공개 레벨1~5 및 레벨0 근무 전용 정책

- 목적: 개인 일정0을 금지하고 레벨0 친구에게 근무표만 노출한다.
- 변경/영향: 생성/수정 route·service 범위1~5, Event 모델 min1/max5/default1·OpenAPI의 개인 일정 범위·신규 DDL/정본 도면을 맞췄다. 기존0→1/default/DB 제약 증분 SQL과 명시적 gitignore 예외를 추가했다. private/소유자/시각/근무표0·친구0~5/ACL·공개 view는 보존한다. 구형0 요청400과 운영 배포/migration 필요성을 문서화했다.
- 신규 파일 역할/의존성/사용 예: migrations/restrict_event_visibility_levels.sql은 PostgreSQL events의0만1로 보정하고 기본값/ck_events_visibility를 고정한다. transaction·5초 lock_timeout·예상 밖 범위 preflight/재실행을 제공한다. _docs/EVENT_VISIBILITY_GUIDE.md는 적용 예/배포 순서·역호환·검증·안전 롤백을 제공하며 PROJECT_CONTEXT·ADR-0046·기존 수정/비공개 가이드에 연결했다. SQL/가이드에는 실제 비밀/사용자 데이터가 없다.
- 테스트: strict build·서비스/인증 HTTP12 pass, 실제 격리 PostgreSQL/HTTP9 pass.0/-1/6 전송/DB 거절·1/5/private 허용·원본값 보존·0 보정/기본1/재실행·이상값 preflight 원자 거절·친구/그룹 레벨0에서 근무만 조회와 기존 수정/삭제 경합을 확인했다. 전체93 pass/17 fail/13 skip, 변경 전91 pass/17 fail/13 skip과 실패 이름이 같아 신규 실패0개다. 기존 비공개 배포 파일 누락/Apple 계약 실패는 범위 밖이다. JSON/drawio 파싱·diff 검사를 확인한다.
- 결과/한계: 로컬 구현/검증 완료. 이번 전용 event-level-audit-20261112 PostgreSQL 컨테이너/네트워크는 정리했다. 기존 컨테이너/원격 DB는 변경하지 않았다. Stage/운영 배포·운영 데이터 migration·실기기 인수/커밋/푸시는 수행하지 않았다. 현재 codex/private-events checkout을 유지했다.
- 롤백:1~5·private/ACL을 유지하는 호환 소스로 복구하며 보정된1을0으로 되돌려 개인정보를 다시 노출하지 않는다.

### [DONE] 개인 일정 전체 편집 API 커밋·배포

- 목적: 사용자 요청에 따라 검증된 수정 API를 공개 develop과 비공개 배포 main에 반영한다.
- 변경/영향: 관련 소스·OpenAPI·테스트·문서를 커밋하고 기존 자동 배포로 Stage/운영 API와 worker를 갱신한다. DB migration·환경변수 변경은 없다.
- 테스트: 비공개 main 통합 코드 strict build·전체 131 pass/0 fail/14 명시적 skip, 개인 일정 PostgreSQL/실제 HTTP 8 pass/0 fail, Python monitor 3개·Bash/YAML·문서 cmp·diff check 통과. 배포 CI의 전체 통합 검사·이미지 빌드·배포 success. Stage/운영 readiness HTTP 200/success=true/cache=ready 및 실제 OpenAPI PUT·8개 필수 필드 반영을 확인했다.
- 롤백: 직전 private 호환 이미지로 복구하며 사용자 데이터와 private 필터를 유지한다.
- 결과/다음: 기능 744b106을 origin/develop에 push하고 기존 비공개 main에 충돌 없이 통합해 Stage/운영 자동 배포를 완료했다. DB SQL·실제 env·사용자 데이터는 직접 변경하지 않았다. 실제 실행 정보는 비공개 배포 브랜치에만 기록한다. Flutter 실기기 수정/재조회 인수는 후속이며 이번 배포 확인에는 포함하지 않는다. 임시 격리 DB 컨테이너·네트워크를 정리했다.
- 보완 항목: npm audit --audit-level=high는 기존 잠금파일에서 22건(낮음 1·보통 13·높음 7·치명적 1)으로 실패했다. 이번 변경은 package.json/package-lock.json을 바꾸지 않았으며 의존성 보완은 별도 작업으로 남긴다.

### [DONE] 개인 일정 전체 편집 API

- 목적: Flutter 메인 개인 일정 탭 수정에 필요한 PUT /api/v1/events/{event_id}를 제공한다.
- 변경/영향: route/controller/service·OpenAPI·관련 테스트/문서. JWT 소유자·활성 행만 갱신하고 private 필터와 기존 생성/삭제 계약을 보존한다.
- 변경 상세/파일: calendar route/controller/service·calendarOpenApi와 새 test/eventEditing.test.cjs·기존 eventPrivacyIntegration·EVENT_EDIT_GUIDE/PROJECT_CONTEXT/DECISIONS(ADR-0045)/WORKLOG. null 삭제/엄격 타입·소유권/soft-delete·RETURNING·timestamps 보정·본문 없는 오류 로그를 구현했다. 새 파일 역할/의존성/사용 예는 가이드에 기록했다.
- 테스트: strict build·수정/생성/삭제/private HTTP·서비스10 pass, PostgreSQL16/실제HTTP8 pass. 전체91 pass/17 fail/13 skip이며 변경 전 HEAD 사본86 pass/17 fail/15 skip과 실패17개 이름 동일·신규 실패0개. 기존 비공개 배포/Apple 계약 실패와 로컬 Git 제외 파일 차이를 보존했다. JSON/내부참조·diff 검사도 확인한다. 별도 lint 명령은 없다.
- 검증 보완: 실제 DB 반환 created_at 누락을 debug-live로 추적해 fieldAttributeMap의 createdAt/updatedAt 매핑을 확인하고 수정 응답에 한정해 fallback을 추가했다. 임시 진입점·중단점/세션은 정리했다. 격리 테스트 컨테이너는 검증 후 정리한다.
- 결과/한계: 로컬 구현·검증 완료. 새 DB migration/env·Stage/운영 배포/원격·실기기 인수·커밋/푸시는 미수행. 기존 codex/private-events checkout에서 관련 diff만 추가했다.
- 롤백: 신규 PUT 경로만 비활성화하며 사용자 데이터/private 컬럼·필터는 보존한다.

## 2026-11-11

### [DONE] 개인 일정 나만 보기 커밋 정리·배포

- 목적: 사용자가 승인한 비공개 일정 변경을 공개 develop과 비공개 배포 main에 반영한다.
- 변경: 기능 `10cdc03`을 origin/develop에 push하고 private main에 통합했다. 배포용 schema 사전 검사와 개인 일정 PostgreSQL CI 통합 검사를 추가한 뒤 자동 배포를 완료했다. 비공개 실행 정보는 private main 작업 일지에 기록한다.
- 영향범위: 개인 일정 API·응답·DB view와 배포 전 검사. 사용자가 Stage 정상 및 Center migration 적용 완료를 확인했고 DB SQL은 재실행하지 않았다. 환경변수·사용자 데이터를 직접 변경하지 않았다.
- 테스트: 최종 배포용 main strict build·전체 **128 pass/0 fail/14 skip**, 격리 PostgreSQL/HTTP 개인 일정 **7 pass/0 fail**과 실제 배포 catalog/view SELECT 통과. CI 단위·cache/Redis·개인 일정·Push·Apple/Google/Kakao·프로필·탈퇴·개인정보 통합과 monitor, 이미지 빌드·배포 모두 success. 배포 시 Stage/Center 새 컬럼/뷰 필터 검사 성공을 확인했다. 배포 후 두 환경 readiness HTTP 200/success=true/cache=ready 및 Stage OpenAPI 요청 default=false·본인/친구/그룹 응답 계약 반영을 확인했다.
- 롤백: private 데이터를 유지하는 호환 서버로 복구한다. 컬럼·private 차단 필터를 제거하지 않는다.
- 결과/다음: 공개 기능 반영 및 Stage/Center 서버 배포 완료. 실제 인증 사용자 A/B/C의 권한별 실응답·실기기 인수와 Flutter 활성화는 별도 후속 작업이다. 결과 기록은 문서만 변경하며 실행 소스에는 영향이 없다.

### [DONE] 개인 일정 나만 보기 서버 로컬 구현·검증

- **목적**: 레벨과 독립적인 `is_private`로 개인 일정 전체 행의 타인 노출을 차단한다.
- **변경**: NOT NULL/default false 모델·증분 migration·정본 DDL, route와 service의 엄격한 boolean 검증, 생성/본인/친구/그룹 DTO, 공통 공개 view 필터를 반영했다. 기존 15개 view 컬럼 이름·타입·순서를 preflight로 확인하고 viewer_user_id 뒤에 새 컬럼을 추가한다. OpenAPI·ADR-0044·가이드·로컬 AGENTS·서버 도면을 동기화했다.
- **영향범위**: **Behavior change**: true 개인 일정은 레벨 5·can_view=true·같은 그룹 OWNER/ADMIN도 전체 행을 볼 수 없다. 기존 데이터/요청 생략은 false로 유지하며 visibility_level 필수 0~5, 시간/soft delete/소유자 삭제·근무표 공개/캐시는 보존한다. 신규 env/인덱스/seed는 없다.
- **파일**: `src/models/Event.ts`, calendar route/controller/service, friend/group service·group types, calendar/group OpenAPI, `migrations/{add_event_privacy,final_schema}.sql`, `package.json`, `.gitignore`, `test/eventPrivacy{,Integration}.test.cjs`, 기존 cache/group 통합 초기화, `schema.drawio`, `visibility_flow.drawio`, `_docs/{EVENT_PRIVACY_GUIDE,PROJECT_CONTEXT,DECISIONS,FRIEND_API_GUIDE,GROUP_API_GUIDE,WORKLOG}.md`. 신규 파일 역할·의존성·사용 예는 [EVENT_PRIVACY_GUIDE.md](EVENT_PRIVACY_GUIDE.md)에 기록했다. AGENTS는 기존 Git 제외 정책을 유지하고 로컬 DDL만 갱신했다.
- **테스트**: strict TypeScript build·CJS 구문·OpenAPI JSON/내부 참조·draw.io XML·git diff --check 통과. 단위/인증 HTTP/병합 OpenAPI/삭제 회귀 **7 pass/0 fail**. 고정 격리 PostgreSQL 16+실제 HTTP **7 pass/0 fail**: 기존 행 false, view 컬럼 순서·타입·OID·권한·종속 view, 중복/동명 컬럼/drift 거절·원자성, 신규/증분 view 정의 동일성, 구형 INSERT/SELECT/API, owner 위조, timed/종일/다일·레벨 0/2/3/5·soft delete·배타적 경계, 본인 4경로·친구·그룹 관리자·차단/비친구·권한 철회·private 삭제 확인. 기존 notSelf validator가 bulk 부분 update에서 두 ID 없이 실행되는 테스트 fixture 오류는 기존 서비스와 같은 인스턴스 update로 수정했다. DebugMCP 세션이 시작되지 않아 모델·Sequelize 실제 build/validate 경로와 실패 stack을 직접 확인했으며 제품 모델은 변경하지 않았다.
- **전체 회귀**: 최종 npm test **88 pass/17 fail/13 skip**. 별도 `origin/develop` 기준 4f452bf 원본 사본은 **82 pass/17 fail/14 skip**이며 실패 이름 17개가 동일하여 **신규 실패 0개**다. 기존 실패는 비공개 배포 파일·Apple Stage SQL 누락/가이드 문구 assertion이며 목표 밖 파일은 수정하지 않았다. skip 차이는 로컬 Git 제외 파일의 존재에 따른 기존 테스트 조건과 새 통합 opt-in 항목이다. 별도 lint 명령/설정은 없다.
- **롤백**: private 행이 있으면 컬럼·타인 차단 view를 제거하지 않는다. 신규 private 생성만 중지하거나 private 호환 서버로 복구한다. 다운 migration은 제공하지 않는다.
- **결과/다음**: `origin/develop`이 다른 worktree에서 사용 중이므로 이 checkout은 `codex/private-events`로 전환했다. 로컬 구현·검증 완료, commit/push·Stage/운영 DB 변경/배포·실사용자 인수·Flutter 활성화는 미수행이다. 이번 검증용 격리 테스트 컨테이너·네트워크는 제거했다. 서버 배포 시 백업/실제 view 확인 → add_event_privacy.sql → 서버 → A/B/C 권한별 인수 → 운영 인수 후 Flutter 활성화 순서로 진행한다.

## 2026-11-10

### [DONE] 프로필 편집 변경 커밋 정리·배포

- 목적: 사용자가 DB 쿼리 적용 완료를 알리고 커밋 정리와 배포를 요청했다.
- 변경: 기능 `9efe7d8`과 탈퇴 계정 이미지 요청 오류 우선순위 수정 `4765e44`를 공개 develop에 반영했다. 배포용 브랜치에 통합하고 기존 S3 객체 태그를 보존했으며 DB schema 사전 검사와 프로필 CI 통합 검증을 추가했다. 비공개 실행 정보는 배포 브랜치 작업 일지에 기록한다.
- 영향범위: 본인 프로필 API·기존 탈퇴 worker 배포와 배포 전 검사. DB SQL은 사용자 적용 완료를 기준으로 재실행하지 않았다. 환경변수·사용자 프로필 데이터는 직접 변경하지 않았다.
- 테스트: 최종 배포용 코드의 strict build·전체 117 pass/0 fail/13 명시적 skip, 가입 완료 격리 PostgreSQL 8 pass·이미지/편집 실제 SDK 통합 21 pass, Python monitor 3개와 배포 구문 검사 통과. 최초 CI의 탈퇴 계정 오류 우선순위 회귀는 수정했고 재실행에서 기존 인증·캐시·푸시·탈퇴/개인정보 및 프로필 통합 검사를 모두 통과했다. 배포 후 양 환경 readiness와 Stage의 JSON/multipart·자유 직종 20자 OpenAPI 반영을 확인했다.
- 롤백: 자유 직종·큐 schema를 지원하는 호환 서버로 복구한다. 사용자 직종을 enum으로 변환하지 않으며 큐가 비기 전에 정리 처리를 제거하지 않는다.
- 결과/다음: 공개 develop 반영과 배포 완료. 실기기 사진 선택/교체·재로그인·친구 화면 최신 이미지 인수는 별도이며 이번 서버 배포 검증에 포함하지 않는다. 결과 기록 후속 커밋은 문서만 변경한다.

### [DONE] 일반 프로필 부분 수정·사진 교체·자유 직종 지원

- 목적: 전달받은 Flutter 프로필 편집 계약을 기존 JSON/가입 완료·비공개 이미지 계약과 호환되게 구현한다.
- 변경: 일반 multipart 파일 단독/부분 수정, 자유 직종 1~20자와 선택값 삭제, 내부 필드 allowlist·파일/URL 동시 입력 거절을 구현했다. 가입/편집 공용 이미지 조정 서비스가 업로드→DB 저장→정리까지 계정 session lock을 보유하고 I/O 중 DB transaction은 열지 않는다. 새 key 작업 선기록·DB commit 안 새 작업 취소/이전 소유 key 예약·영속 재시도를 추가했다. 기존 탈퇴 worker가 비활성 플래그와 무관하게 정리하며 healthcheck도 새 schema를 검사한다. 완료 시각/boolean·인증 이미지 GET·개인정보 공개 범위는 보존한다.
- 영향범위: 본인 수정·가입 이미지 공용 처리, 기존 탈퇴 worker의 이미지 정리, users 직종 CHECK와 새 정리 큐. 이미지 없는 필드 수정은 기존 row lock transaction을 유지한다. 새 env/사진 컬럼/seed는 없다. **Behavior change**: 일반 수정 rate limit·multipart·자유 직종, 파일+URL 400 및 동시 이미지 수정 잠금 충돌 503.
- 파일: `src/services/{profileMutationService,profileImageCleanupService,profileService,profileImageStorageService}.ts`, auth controller/routes·upload middleware·User·profile OpenAPI, `src/workers/accountDeletionWorker.ts`, `migrations/{add_profile_edit_support,final_schema}.sql`, `.gitignore`, `schema.drawio`, profile/private-image/worker 테스트, `_docs/{PROFILE_EDIT_GUIDE,PROFILE_COMPLETION_GUIDE,PROJECT_CONTEXT,DECISIONS,WORKLOG}.md`. 신규 파일 역할·의존성·사용 예는 [PROFILE_EDIT_GUIDE.md](PROFILE_EDIT_GUIDE.md)에 기록했다. `visibility_flow.drawio`는 현재 checkout에 없어 공개 범위는 실제 모델/조회 코드와 기존 문서로 확인했다.
- 테스트: strict TypeScript build, OpenAPI JSON·draw.io XML 파싱, `git diff --check` 성공. 격리 PostgreSQL 16+로컬 S3 호환 HTTP/실제 AWS SDK 통합 **21 pass/0 fail**: migration 멱등·기존 데이터 보존, JSON/multipart/사진 단독·선택값 삭제·Unicode/자료형 경계, 완료 시각/내부 key 비노출, MIME/손상/미지원/5MB/다중 파일/part, 401/탈퇴 상태, DB rollback·storage 503·unique 경쟁 409, commit 후 삭제 실패·재시도·현재 key 보호·fingerprint 변경 거절, commit 후 lock 정리 예외, 중단 고아 객체 복구, legacy/OAuth, 동시 교체/텍스트 수정·실제 탈퇴 접수/worker lock 경합을 검증했다. 관련 회귀 7파일 **52 pass/0 fail/1 skip**(공개 checkout에 없는 과거 비공개 가입 배포 SQL만 명시적 skip). 전체 `npm test`는 **83 pass/17 fail/12 skip**이며 `origin/develop` 원본 임시 사본의 기존 실패 18개와 비교해 **신규 실패 0개**다. 관련 profile 테스트를 공개/비공개 검증으로 분리해 1개 누락 실패를 해소했고, 남은 17개는 범위 밖 비공개 배포 파일/Apple Stage SQL 누락 및 기존 Apple Portal 문구 assertion이다. 운영 파일을 공개 브랜치로 복사해 우회하지 않았다.
- 롤백: 자유 직종 호환 서버로 복구하고 additive schema/미완료 정리 큐를 유지한다. 사용자의 자유 직종을 enum으로 변환하거나 삭제하지 않는다. API와 worker를 함께 복구하며 큐가 비기 전에 처리 경로를 제거하지 않는다.
- 결과/다음: `origin/develop` 기반 `codex/profile-edit`에 로컬 구현·검증·ADR-0043·서버 인수 가이드 완료. 실제 Stage/운영 DB 변경·배포·실기기 E2E·commit/push는 수행하지 않았다. 대상 DB/백업 확인→후속 migration→API/기존 worker 동시 배포→Stage 실기기 인수→운영 순서로 진행한다.

## 2026-11-09

### [DONE] 미커밋 Stage 개발 실행 기능 검토·정리

- 목적: main에 남은 Markdown·JSON·CJS 변경을 확인하고 공개 가능한 로컬 개발 기능을 develop에서 관리한다.
- 변경: 일반 SSH 터널/nodemon 실행 스크립트와 npm dev:stage 명령을 추가하고 파일 역할·필수/기본 설정·사용 예·종료 절차를 문서화했다. 내부 장애 조사·실제 환경 기록은 private main에서 별도 정리한다.
- 영향범위: 로컬 개발 실행만. 실제 서버 env·DB·API 동작 변경 없음. .vscode와 .env.stage.local은 Git 제외 상태 유지.
- 테스트: node --check, package.json/개인 launch.json 파싱·명령 연결, strict TypeScript build, git diff --check 통과. 실제 SSH 대신 VM 모의 실행으로 성공·터널 실패·필수 env 누락·SIGINT·SIGTERM·터널 유실·nodemon spawn 오류의 7개 경로와 소유 socket 정리를 검증했다. 실제 Stage 접속·DB 변경은 수행하지 않았다.
- 롤백: 본 커밋 revert. 기존 수동 터널과 npm run dev 사용.
- 결과/다음: 검토 완료한 공개 기능을 develop에 커밋한다. 사용자 요청에 따라 기존 미전송 앱 정책/10분 폴링 커밋과 함께 origin/develop에 push하며, 비공개 main 변경은 자동 배포 없이 별도 반영한다.

### [DONE] 회원 탈퇴 워커 유휴 폴링을 10분으로 변경

- 목적: 탈퇴 요청이 드문 환경에서 반복 선점 SQL과 heartbeat 쓰기를 줄인다.
- 변경: 기본 폴링·환경 예시 600000ms, 탈퇴 heartbeat stale 기준 15분, AbortController로 유휴·비활성·오류 대기 취소, 시작 로그 poll_ms 추가. 관련 회귀·ADR-0042·설계/운영 문서를 갱신했다.
- 영향범위: 탈퇴 워커 유휴·오류 후 대기와 탈퇴 감시. 푸시 워커·탈퇴 접수/삭제 단계·DB schema 변경 없음. 기존 환경변수 값은 기본값보다 우선한다.
- 파일: `src/workers/accountDeletionWorker.ts`, `src/config/environment.ts`, `.env.example`, `src/services/accountDeletionOperationsService.ts`, 관련 테스트와 `_docs/` 문서.
- 테스트: develop strict TypeScript build와 탈퇴 11개 테스트(신규 5개) 통과. 실제 컴파일된 루프·Node 타이머를 자식 프로세스에서 실행해 기본/override, 빈 큐·비활성·오류·작업 연속 처리, SIGTERM/SIGINT 즉시 종료를 확인했다. develop 전체 테스트는 비공개 배포 파일/운영 로컬 SQL 누락 및 sandbox HTTP bind 제한으로 실패하여, private main 853be8d 기반 임시 검증 사본에 이번 src/test/.env.example diff와 기존 로컬 SQL만 결합하고 로컬 HTTP를 허용해 npm test 전체 124개 중 113 pass/0 fail/11 명시적 통합 skip으로 검증했다. Python 개인정보 monitor 3개와 git diff --check도 통과했다. 감시 통합 테스트는 탈퇴 6·14분 정상/15분 stale 및 푸시 6분 stale 경계를 갱신했으나 Docker daemon 미실행으로 실제 PostgreSQL·스토리지 통합은 미수행.
- 롤백: 본 작업 diff 복원 및 기존 ACCOUNT_DELETION_POLL_MS 재설정 후 컨테이너 재생성. DB migration 불필요.
- 결과/다음: develop 작업 트리 `/private/tmp/shiftmate-app-policy-develop`에서 완료. 원래 main의 미커밋 문서·package·scripts를 보존했다. 실제 서버 env 변경·배포·push는 미수행이며 기존 override가 있으면 운영 env를 600000으로 맞추고 worker와 API/ops 이미지를 함께 재생성해야 한다. Docker healthcheck의 별도 30초 DB 조회는 유지되므로 전체 DB 부하가 600분의 1이 되었다고 주장하지 않는다.

## 2026-11-08

### [DONE] 앱 호환 정책을 소스 코드 정본으로 전환

- 목적: 사용자 요청에 따라 환경변수 대신 Git으로 플랫폼별 정책을 관리한다.
- 변경: typed source config에 최소값·스토어 URL·문구를 모으고 service/startup 검증·OpenAPI·회귀를 전환한다. 현재 로컬 요청값인 양 플랫폼 1을 유지한다.
- 영향범위: 정책 조회와 설정 오류 로그. DB/기존 인증 계약 변경 없음. 실제 재배포는 수행하지 않는다.
- 테스트: strict TypeScript build 및 정책 10개+기존 환경/Google/푸시 18개, 선택 회귀 28개 전부 통과. source 정본 불변성·DTO 분리, 과거 env override 무시, 0/null과 정수/URL/문구 경계, source 오류 503·configuration_field 안전 로그, 실제 시작 전 오류 거절, 생성 OpenAPI·무인증 HTTP·DB 비의존·2→0 복원 검증. git diff --check 통과. 전체 private main 회귀는 통합 작업 트리에서 별도로 확인한다.
- 롤백: 소스 최소값을 0으로 낮춰 재빌드·재배포하고 endpoint를 유지한다.
- 파일: src/config/appVersionPolicy.ts(플랫폼 타입·불변 정본, 외부 의존성 없음; 최소값 수정 후 build/정책 테스트), src/services/appVersionPolicyService.ts, src/index.ts, src/utils/logger.ts, src/openapi/appVersionPolicyOpenApi.json, test/appVersionPolicy.test.cjs, .env.example, _docs/{APP_VERSION_POLICY,PROJECT_CONTEXT,DECISIONS,WORKLOG}.md.
- 결과/다음: 기존 로컬 env의 임시 정책 키를 제거하고 기존 미커밋 작업을 보존하여 작업 트리에 반영한다. 재배포는 하지 않으며 기존 실행 서비스 0과 다음 코드 배포 시 1의 차이를 ADR-0041에 기록했다.

### [DONE] 전달된 앱 호환 정책 검토 및 develop 반영

- 목적: 준비된 커밋 `90ece07`을 검토하고 중복 적용 없이 develop에 반영한다.
- 변경: 준비 커밋을 중복 적용 없이 develop에 fast-forward 반영한다. Android 중복 package id 거절, OpenAPI 400/503 오류 DTO·헤더, 실제 앱 라우팅/시작 전 검증을 보완했다.
- 영향범위: API 호환 정책과 관련 문서. 기존 main 미커밋 작업 보존, DB 변경 없음.
- 테스트: npm ci --ignore-scripts 및 strict TypeScript build 통과. 전달된 선택 회귀 4파일의 27개 테스트 전부 통과(신규 정책 9개+기존 18개). 실제 앱 HTTP 무인증/양 플랫폼/JSON/no-store/request ID, DB 비의존, 2→0 응답 복원, query 배열·객체 거절, 시작 전 설정 오류 종료·안전 로그, 생성 OpenAPI 검증. 로컬 HTTP는 sandbox listen EPERM을 확인한 뒤 포트 허용 실행으로 통과. git diff --check 통과. 전체 npm test·실기기·실제 배포 검증은 미수행.
- 롤백: 최소값 0 정책의 정상 응답을 먼저 확보하고 endpoint를 유지한다.
- 파일: src/services/appVersionPolicyService.ts, src/openapi/appVersionPolicyOpenApi.json, test/appVersionPolicy.test.cjs, _docs/{APP_VERSION_POLICY,DECISIONS,PROJECT_CONTEXT,WORKLOG}.md.
- 결과/다음: 기본 iOS/Android 최소값 0 유지. 공개 develop 반영 후 배포용 private main 기반 별도 작업 트리에 전달한다. 실제 배포 env/DB 변경 및 Store 이동·복귀·차단 해제 E2E는 완료로 기록하지 않는다.

### [DONE] 앱 API 호환 버전 정책 조회 추가

- 목적: 스토어 버전과 독립적인 앱 내부 호환 번호의 최소 지원값을 운영한다.
- 변경: develop 기반 codex/app-compatibility-policy 작업 트리에 공개 정책 API·환경 설정·OpenAPI·테스트를 추가한다.
- 영향범위: 신규 조회 API와 선택 환경변수. DB 변경·기존 API 인가 변경·실제 배포 없음.
- 테스트: strict TypeScript build 통과. 신규 설정/실제 HTTP 5개와 기존 환경·Google·푸시 선택 회귀를 합쳐 23개 통과. query 배열/누락/잘못된 플랫폼, no-store·무인증 조회, 범위/URL 검증·오류 원문 비노출 확인. git diff --check 통과. 전체 npm test·운영 배포·실제 스토어 E2E 미수행.
- 롤백: 플랫폼 최소 호환 번호를 0으로 낮추고 API 프로세스를 재생성해 정상 200 응답으로 기존 차단을 해제한다. endpoint는 유지하며 코드 제거부터 진행하지 않는다.
- 결과: 플랫폼별 최소 정수·스토어 URL·메시지 환경 설정, 공개 API·시작 검증·OpenAPI·문서/ADR-0040 추가. 초기 기본값 0으로 차단 비활성. 기존 main의 미커밋 작업은 보존했다.
- 다음: develop 기반 작업을 검토/병합하여 API 배포 후 앱 스토어 공개를 확인한다. 대응 앱 공개 전 최소값을 인상하지 않으며 코드 롤백 전에는 0 정책을 먼저 응답시킨다.

### [DONE] 비공개 프로필 이미지 서버 조회 구현

- **목적**: 앱의 S3 직접 조회 AccessDenied를 해결하고 저장소 주소를 API 응답에서 제거한다.
- **변경**: nullable 객체 key·소유자 CHECK migration/초기 schema, 인증된 GetObject 스트리밍 API, ORM/raw SQL/알림 공통 이미지 URL 직렬화와 key 비노출, 검증된 기존 URL dry-run/멱등 전환 CLI, 임의 URL 교체 차단과 기존 값 유지/제거, API origin 환경 검증, OpenAPI·Flutter 토큰/캐시·배포 문서 및 회귀 테스트를 구현했다. 기존 작업은 `1b6d990`으로 origin/develop push 완료 후 본 구현을 진행했다.
- **영향범위**: 프로필 이미지 업로드/조회와 본인·친구·그룹·알림의 이미지 URL 응답. 외부 OAuth 이미지 URL은 유지한다. 이미지 조회는 기존 사용자 검색에서 제공하는 기본 아바타와 같이 활성 로그인 사용자에게 허용하며 캘린더 ACL과 분리한다.
- **테스트**: strict TypeScript build, 신규 URL/JSON/환경 단위 3개 + 기존 탈퇴/Kakao/환경 20개 + 기존 프로필 관련 선택 5개 통과. PostgreSQL 16/로컬 S3 호환 HTTP/실제 AWS SDK 통합 6개 통과(업로드→DB→동일 bytes 조회, 인증/탈퇴/UUID/환경/소유 경계, AccessDenied/NoSuchKey 안전 응답, MIME/5MB 거절, 기존 URL 호환·dry-run·멱등 전환·URL 제거). migration 2회 적용 확인. 전체 npm test는 67 pass/18 fail/11 skip이며 변경 전 `1b6d990`의 임시 archive를 별도 build/test해 동일한 실패 18개(누락된 비공개 배포/프로필·Apple migration 및 기존 문서 기준)를 확인했다. 신규 실패 없음. JSON parse·diff 검사 통과. 실제 AWS IAM/Stage/Flutter E2E 미수행.
- **롤백**: 서버 코드 복구 시 additive key 컬럼 유지. 기존 원본 URL 복원은 검증된 key와 원래 저장소 설정으로만 수행. 삭제된 객체는 복구되지 않는다.
- **파일**: `src/{controllers/profileImageController.ts,routes/profileImageRoutes.ts,scripts/profileImageBackfill.ts,utils/profileImageLocation.ts}`, User/환경/프로필 storage·service·controller/라우팅/직렬화/OpenAPI, `migrations/{add_private_profile_images,final_schema}.sql`, 관련 테스트/fixture, `.env.example`, `.gitignore`, `package.json`, `_docs/{PROFILE_COMPLETION_GUIDE,PROJECT_CONTEXT,DECISIONS,WORKLOG}.md`.
- **다음**: 별도 구현 커밋을 develop에 push. Stage는 key migration→실제 API origin 설정→검증된 backfill→새 서버 배포와 Flutter Bearer/이미지 캐시 연동이 필요하며 실제 운영 적용은 수행하지 않았다.

### [DONE] Stage 프로필 이미지 AccessDenied 원인 조사

- **목적**: 업로드 후 앱 이미지 조회 거부 원인을 확인한다.
- **변경**: 저장·URL 생성·프로필 응답·라우트와 기존 저장소 정책 문서를 대조한다. 운영 설정·코드 변경 없음.
- **영향범위**: 조사 기록만.
- **테스트**: `profileImageStorageService.ts` 전체 및 auth route를 확인했다. PutObject 후 `PROFILE_IMAGE_PUBLIC_BASE_URL/key`를 서명 없이 저장·반환하며 GetObject API/presign 구현은 없다. 기존 가이드는 퍼블릭 차단 유지 및 인증 조회 API 미구현을 명시한다. 사용자가 제공한 DB URL이 서명 없는 S3 직접 URL임을 확인했다. 앱의 해당 URL 직접 사용 시 비공개 읽기가 거부되는 구조이며 인증된 서버 조회 경로가 미구현임을 확인했다.
- **롤백**: 이 조사 항목 제거.
- **다음**: 사용자 승인에 따라 인증된 서버 이미지 스트리밍과 DB 객체 key 정본 전환을 구현한다. 공개 버킷 전환·S3 리다이렉트는 사용하지 않는다.

### [DONE] 탈퇴 DB purge의 그룹 감사 FK·CHECK 충돌 수정

- **목적**: 삭제/제거 이력의 실행자 계정 탈퇴 시 SET NULL과 CHECK 충돌로 DB purge가 롤백되는 문제 해결.
- **변경**: worker 삭제 흐름과 final schema의 SET NULL FK·CHECK를 확인했다. 그룹 삭제·멤버 제거 시각을 보존하고 감사자 NULL을 허용하도록 기존 DB용 `fix_account_deletion_audit_constraints.sql`, 최초 탈퇴 migration, 초기 schema를 일치시켰다. 실제 worker 회귀 테스트, 전용 npm 명령, ADR-0037·프로젝트 컨텍스트·운영 복구 절차를 추가했다. 원인은 CHECK와 기존 FK의 충돌이므로 worker의 삭제 순서와 retry 로직은 유지했다.
- **영향범위**: 그룹 삭제/멤버 제거 감사 이력과 탈퇴 DB purge. 실제 Stage 변경 없음.
- **테스트**: TypeScript build 성공. 격리 PostgreSQL 16 회귀 1개 통과(그룹/멤버 각각 구 CHECK의 23514·RETRY·로그인 차단 재현 → migration 2회 적용 → 실제 worker 완료·멱등 재실행 → 감사 시각·타인 계정 보존·감사자 NULL → 같은 이메일 신규 사용자 및 토큰 발급). 기존 탈퇴/Kakao/환경 테스트 20개 통과, `git diff --check` 통과. 실제 카카오 provider·이미지/Redis 외부 연동은 이번 회귀에서 수행하지 않았다.
- **롤백**: worker를 중지하고 코드 복구. 익명화된 감사자를 임의 복원하거나 삭제 시각을 제거하지 않음.
- **파일**: `.gitignore`, `package.json`, `migrations/{fix_account_deletion_audit_constraints,add_account_deletion_support,final_schema}.sql`, `test/accountDeletionAuditIntegration.test.cjs`, `_docs/{PROJECT_CONTEXT,DECISIONS,PRIVACY_OPERATIONS_RUNBOOK,WORKLOG}.md`.
- **다음**: Stage worker 중지·백업·대상 DB 확인 후 신규 fix migration만 실행하고 worker 재개. FAILED는 기존 운영 CLI의 현재 상태/횟수 검증 재처리를 사용하며 실제 Kakao 재가입을 확인한다. Stage 접속 대상이 없어 운영 적용은 미수행.

### [DONE] Stage 카카오 회원가입 실패 로그 조사

- **목적**: 실제 실패 요청의 로그와 서버 처리 흐름을 대조해 원인을 확인한다.
- **변경**: 프로젝트·배포 문서와 Kakao 인증 및 프로필 완료 오류 로그 경로 확인. 코드·운영 설정 변경 없음.
- **영향범위**: 조사 기록만. Stage SSH 접속 대상과 실제 실패 로그는 아직 확보되지 않았다.
- **테스트**: 로그 context와 오류 코드 기록 구현, 문서의 Stage Compose 로그 조회 명령을 확인했다. 실제 실패 원인은 미확정.
- **롤백**: 이 작업 일지 항목을 제거한다.
- **다음**: Stage 접속 정보 또는 실패 시각·로그를 확보해 request_id 기준으로 인증과 프로필 완료 실패를 추적한다.
- **추가 확인**: 제공된 07:54:01 UTC Kakao 500과 07:54:04 UTC 탈퇴 worker `SequelizeDatabaseError`는 서로 다른 실행 로그로 동일 사용자 연관성은 미확인. 코드상 탈퇴 접수는 사용자를 `DELETION_PENDING`으로 바꾸고 `generateTokens()`는 이 상태에서 일반 Error(`ACCOUNT_DELETION_IN_PROGRESS`)를 throw하며 Kakao controller는 이를 500으로 반환한다. 실제 사용자 상태와 탈퇴 요청의 `last_error_code` 조회가 필요하다. 탈퇴 완료 후 동일 정보 재가입을 영구 차단하는 조건은 Kakao 로그인 흐름에 없다.
- **최종 결과**: 운영자가 제공한 DB 조회에서 해당 사용자의 `DELETION_PENDING`, 탈퇴 요청 `RETRY`, `ACCOUNT_DB_PURGE_FAILED`, 이미지 단계 완료·DB 단계 미완료를 확인했다. PostgreSQL 로그는 `DELETE FROM users`의 FK 참조 처리로 `groups.deleted_by_user_id=NULL`이 설정될 때, 이미 `deleted_at`이 존재하는 그룹에서 `ck_groups_deleted_pair`가 위반됨을 명시했다. DB purge transaction 실패 → 사용자 잔존 → 토큰 발급 차단 → Kakao 공통 500 경로가 확인됐다. 실제 DB/운영 코드 수정·재처리는 수행하지 않았다. 후속 작업은 탈퇴 후 삭제자 NULL을 허용하는 감사 정책·관련 제약 정합성 수정과 안전한 재처리, 로그인 오류 매핑 보완이다.

## 2026-10-18

### [DONE] 개발 변경 커밋 준비 및 배포 브랜치 분리

- **목적**: 개발 변경은 develop, 실제 배포 설정은 비공개 main에서 관리
- **변경**: 공개 개발 산출물과 환경별 설정 분리. 경보 수신자와 개인정보 초안은 비공개 main에만 보관. main 자동 배포는 migration 선행 확인 조건 적용 예정
- **테스트**: 개발 diff와 원격 추적 확인, TypeScript build·Python monitor 3개·diff 검사 통과. 기존 통합/회귀 검증 결과는 아래 기록 참조
- **롤백**: 각 브랜치의 해당 커밋을 revert. DB·이미지 삭제는 Git으로 복구되지 않음
- **다음**: 개발 커밋·푸시 후 비공개 main 병합·설정 커밋·푸시

### [DONE] 개인정보 삭제·보관·가입 정책 BE-01~04 로컬 구현 및 전달 보고

- **목적**: 관리 이미지 탈퇴 삭제 누락 보완 및 실패·7일 목표 초과 관측/재처리 제공
- **변경**: 관리 이미지 namespace/버전 삭제 checkpoint·업로드 경합 잠금·실패/7일/30일 감시·root 재처리·30일 기기 정리·작업 retention 검증 구현. BE-03/04 정책 추가 승인 반영. FE 합의안·결과 보고·운영 절차·ADR-0036·OpenAPI·schema 동기화
- **영향범위**: 프로필 업로드와 탈퇴 worker, 운영 명령, 문서. 실제 홈서버 접속 정보 미제공으로 운영 증거 별도 필요
- **테스트**: strict build, PostgreSQL 16 + Moto HTTP 통합 13개, 기존 그룹 승계/탈퇴 통합 1개, 탈퇴/환경 회귀 10개, Python monitor 3개, migration 적용/빈 상태 rollback/재적용, diff 검사 통과. 전체 테스트 64 pass/18 fail/9 skip이며 baseline 1c6ce8d에도 같은 실패 18개 확인(배포/프로필 migration 누락 및 기존 문서 정적 기준). 실제 저장소·CDN·provider·메일 실수신·홈서버 적용 미검증
- **롤백**: worker 정지 후 이전 코드 복구와 additive schema 유지. 삭제된 객체는 코드 롤백으로 복구되지 않음
- **다음**: `_docs/PRIVACY_IMPLEMENTATION_REPORT.md` 전달 → 운영 담당자가 `_docs/PRIVACY_OPERATIONS_RUNBOOK.md`에 따라 Stage/Production 적용 증거와 SMTP 수신 검증. BE-05는 FE 합의 후 구현. PR·외부 전송 미수행

### [DONE] 고객지원·개인정보 페이지 홈서버 전달 준비

- **목적**: 제공받은 HTML을 API와 분리된 Nginx 공개 경로에 배치할 수 있도록 전달 자료 준비
- **변경**: 고객지원 원본, 비공개 개인정보 초안, Nginx location 예시와 운영 절차 준비
- **영향범위**: 정적 문서 전달 자료만. API·DB·실제 홈서버 변경 없음
- **테스트**: 두 HTML byte 단위 원본 일치, 개인정보 초안의 drafts 분리와 공개용 privacy.html 부재 확인. 실제 Nginx·HTTP/TLS·실기기 검증 미수행
- **롤백**: 이번 전달 자료와 문서 항목 제거. 서버 적용 후에는 가이드의 백업 복구 절차 사용
- **다음**: 실제 Nginx 설정 확인 및 운영 정책 확정 후 서버 적용

## 2026-08-26

### [DONE] 개인 일정 삭제 API 보완 구현 및 Flutter 연동 가이드 작성

- **목적**: 승인된 개인 일정 삭제 설계를 실제 서버 계약으로 구현하고 Flutter에서 안전하게 연동할 수 있는 전달 문서를 제공
- **변경**:
  - `event_id` UUID path validation과 `400 INVALID_EVENT_ID` 응답 추가
  - JWT 사용자와 `owner_user_id`, `deleted_at IS NULL`을 한 `Event.update()` 조건에 포함하고 영향 row가 0이면 `EVENT_NOT_FOUND`로 처리
  - 성공 응답의 기존 `data.event_id`를 유지하면서 메시지를 추가하고 404 code를 일반 `NOT_FOUND`에서 `EVENT_NOT_FOUND`로 통일
  - `Calendar / DELETE /events/{event_id}` OpenAPI와 통합 Swagger 병합 추가
  - 서비스 원자적 update·not-found, route/controller/OpenAPI 계약 테스트 3건 추가
  - Flutter용 Dio DTO/Repository, AppError mapping, Riverpod 상태 흐름, 화면 UX, QA 체크리스트 가이드 작성
  - 설계 문서·ADR-0035·`PROJECT_CONTEXT.md`를 구현 상태로 동기화
- **영향범위**: 개인 일정 삭제 route/controller/service, 통합 OpenAPI, 테스트와 프론트 전달 문서. DB schema, Redis, 환경변수는 변경하지 않음
- **파일**: `src/{routes/calendarRoutes.ts,controllers/calendarController.ts,services/calendarService.ts,openapi.ts,openapi/calendarOpenApi.json}`, `test/eventDeletion.test.cjs`, `_docs/{EVENT_DELETION_API_DESIGN,EVENT_DELETION_FRONTEND_API_GUIDE,PROJECT_CONTEXT,DECISIONS,WORKLOG}.md`
- **테스트**: `npm run build` 성공, `node --test test/eventDeletion.test.cjs` 3 pass/0 fail, OpenAPI JSON parse 성공, `git diff --check` 성공. 전체 `npm test`에서 신규 일정 삭제 테스트는 통과했으나 현재 checkout에 없는 기존 Apple Stage migration·배포 Compose/workflow·프로필 migration과 기존 Apple Portal 문구 기준선 때문에 기존 무관 테스트가 실패함
- **롤백**: 이번 코드·OpenAPI·테스트·가이드·프로젝트 문서 변경을 되돌림. 이미 soft delete된 데이터는 코드 롤백으로 복구되지 않으므로 별도 운영 승인과 DB 복구 절차 필요
- **다음**: Stage에서 실제 JWT로 정상·잘못된 UUID·타인·중복 삭제와 본인·친구·그룹 캘린더 비노출 E2E를 확인하고 Flutter에 `EVENT_NOT_FOUND` mapping과 가이드를 전달

### [DONE] 개인 일정 삭제 API 현행 감사 및 보완 설계

- **목적**: 기존 개인 일정 삭제 구현의 HTTP 계약, 소유권 검증, soft delete, 멱등성, 동시성, 조회 비노출, 테스트 범위를 확인하고 구현 가능한 보완 설계를 확정
- **변경**:
  - 저장소에 이미 `DELETE /api/v1/events/:event_id`가 있음을 확인하고 중복 endpoint가 아닌 현행 보완 설계로 범위를 확정
  - UUID path 선검증, JWT 사용자와 `owner_user_id` 기준 권한, `event_id + owner_user_id + deleted_at IS NULL` 단일 원자적 update를 삭제 정본으로 결정
  - 미존재·타인 소유·이미 삭제를 `404 EVENT_NOT_FOUND`로 통합하고 최초 삭제만 `200`, 반복 삭제는 `404`인 strict 계약을 정의
  - 이벤트 비캐시와 본인·친구·그룹 조회의 `deleted_at IS NULL` 흐름을 확인해 DB migration·Redis 무효화·Outbox가 불필요함을 명시
  - HTTP 계약, 계층별 구현, 보안·정합성, OpenAPI, 동시성·공개 회귀 테스트, 배포·롤백, 완료 기준을 설계 문서에 기록
  - ADR-0035와 `PROJECT_CONTEXT.md`의 API·도메인·신규 문서 역할을 동기화
- **영향범위**: 개인 일정 삭제 API의 후속 구현 기준과 프로젝트 문서만 변경. 애플리케이션 코드·DB·Redis·환경변수는 변경하지 않음
- **파일**: `_docs/EVENT_DELETION_API_DESIGN.md`, `_docs/PROJECT_CONTEXT.md`, `_docs/DECISIONS.md`, `_docs/WORKLOG.md`
- **테스트**: `schema.drawio`, `visibility_flow.drawio`, `Event` 모델, 최종 DDL/view, 본인·친구·그룹 조회 코드를 정적 대조. `git diff --check`와 `npm run build` 성공
- **롤백**: 신규 설계 문서를 삭제하고 이번 `PROJECT_CONTEXT.md`, `DECISIONS.md`, `WORKLOG.md` 변경을 되돌림. soft delete 데이터나 실행 환경에는 영향 없음
- **다음**: 설계 승인 후 별도 구현 작업에서 route/controller/service, `calendarOpenApi.json`, 단위·격리 PostgreSQL 통합 테스트와 Flutter `EVENT_NOT_FOUND` mapping 반영

## 2026-08-21

### [DONE] 기존 Migration allowlist·테스트 fixture Git 추적 복원

- **목적**: 이번에 추가한 `migrations/`, `test/fixtures/` 전체 제외를 취소하되, 기존 migration allowlist 정책은 그대로 유지해 원래 커밋 대상이던 SQL과 테스트 fixture만 다시 Git 변경에 포함한다.
- **변경**: `.gitignore`를 기존 `migrations/*` + 명시적 허용 파일 목록으로 복원하고 `test/fixtures/` 전체 제외 규칙을 제거했다. staged deletion 상태였던 기존 migration과 fixture는 파일 내용 변경 없이 Git 추적 상태로 복원했다. 현재 SQL에서 실제 운영 credential·private key는 발견되지 않았고, 격리 DB의 `group_debug_local_only`만 테스트 전용 고정값으로 확인했다.
- **영향범위**: `.gitignore`, Git index의 기존 migration·fixture 추적 상태, 작업 기록. 기존 allowlist에 없는 migration은 계속 ignore된다.
- **롤백**: 이번 `.gitignore`와 문서 변경을 revert한다.
- **테스트**: credential/private-key 패턴 점검, `git check-ignore`와 `git status`로 기존 허용 파일·fixture는 추적되고 allowlist 외 migration은 계속 제외되는지 확인한다.
- **보안 기준**: migration에 실제 비밀번호, API·Access Key, private key, 운영 token 또는 실제 개인정보가 필요해지는 경우 해당 값을 SQL에 기록하지 않고 placeholder·환경별 비밀 저장소로 분리한다. 이미 커밋·푸시된 비밀은 `.gitignore`만 추가하지 말고 즉시 자격증명을 폐기·교체하고 Git 이력 정리 필요성을 별도로 검토한다.
- **다음**: 새 migration을 원격에 올려야 할 때만 `.gitignore` allowlist에 해당 파일을 명시적으로 추가하고, 추가 전 민감정보 점검을 수행한다.

### [DONE] 단일 S3 버킷의 Stage·Center prefix 격리

- **목적**: 운영자 결정에 따라 프로필 이미지 버킷은 Stage와 Center가 공유하되, 버킷 태그가 제공하지 못하는 객체 쓰기·삭제 권한 경계를 환경별 prefix와 IAM Resource로 강제한다.
- **변경**: 저장 key를 `<storage_prefix>/profiles/{user_id}/{uuid}.{ext}`로 변경하고 `PROFILE_IMAGE_STORAGE_PREFIX`를 `local|test|stage|center`로 제한했다. Stage는 `stage/profiles/*`, Center는 `center/profiles/*`만 접근하도록 IAM 예시를 수정하고, 단일 버킷 공유·별도 IAM credential·버킷 태그의 운영 분류 전용 원칙을 ADR-0034와 가이드에 기록했다.
- **영향범위**: 프로필 이미지 S3 key, IAM 정책 예시, 환경변수, 테스트와 설계 문서. 실제 AWS 정책·태그·홈서버 환경은 자동 변경하지 않는다.
- **롤백**: 코드·문서 변경을 revert하고 아직 이미지가 저장되지 않은 경우에만 기존 `profiles/*` 정책으로 되돌린다. 객체 저장 이후 prefix 제거는 별도 데이터 이관 계획 없이 수행하지 않는다.
- **파일**: `src/{services/profileImageStorageService.ts,config/environment.ts}`, `.env.example`, `test/profileCompletion*.test.cjs`, `_docs/{PROFILE_COMPLETION_GUIDE,PROJECT_CONTEXT,DECISIONS,WORKLOG}.md`.
- **테스트**: `npm run build` 성공, 프로필 단위·정적 테스트 6 pass/0 fail, `test` prefix가 포함된 Put/Delete 동일 key와 허용되지 않은 prefix 거절을 확인했고 `git diff --check`를 통과했다. 실제 AWS 정책과 홈서버 환경은 변경하지 않았다.
- **다음**: 생성된 Stage IAM 정책 Resource를 `<bucket>/stage/profiles/*`로 교체하고 홈서버 Stage에 `PROFILE_IMAGE_STORAGE_PREFIX=stage`를 설정한다. Center는 별도 IAM 사용자·정책으로 `<bucket>/center/profiles/*`만 허용하고 `PROFILE_IMAGE_STORAGE_PREFIX=center`를 사용한다.

### [DONE] Stage 프로필 이미지 전용 IAM 사용자·정책 생성 확인

- **목적**: 홈서버 Stage API가 비공개 S3의 `profiles/*` 객체에만 접근하도록 장기 자격증명의 권한 경계를 확정한다.
- **확인된 외부 변경**: 운영자가 콘솔 로그인이 없는 `shiftmate-stage-profile-images-api` IAM 사용자를 생성하고 고객 관리형 `ShiftMateProfileImagesAccess` 정책을 연결했다. 정책은 Stage 프로필 이미지 버킷의 `profiles/*`에 `s3:GetObject`, `s3:PutObject`, `s3:DeleteObject`만 허용한다. Access Key 사용 사례는 홈서버 배포에 맞게 `AWS 외부에서 실행되는 애플리케이션`으로 선택했다.
- **보안 확인**: 실제 버킷 이름·전체 ARN·Access Key ID·Secret Access Key는 문서에 기록하지 않는다. 정책 JSON의 객체 ARN은 공백·말줄임표·이스케이프 없이 `arn:aws:s3:::<STAGE_BUCKET>/profiles/*` 형식이어야 한다.
- **영향범위**: AWS Stage IAM 사용자·고객 관리형 정책과 향후 홈서버 API credential. 저장소 코드·DB·실제 홈서버 환경은 이번 확인에서 변경하지 않는다.
- **롤백**: 발급 전에는 IAM 사용자 또는 연결 정책을 제거한다. 발급 후에는 Access Key를 먼저 비활성화하고 사용 여부를 확인한 다음 삭제하며, 버킷과 객체는 별도 승인 없이 삭제하지 않는다.
- **테스트**: 제공된 IAM 검토 화면에서 콘솔 암호 없음, 정책 1개 연결, 외부 애플리케이션 Access Key 용도 선택을 확인했다. 실제 정책 원문과 S3 API smoke test는 credential을 공유받지 않았으므로 수행하지 않았다.
- **다음**: Access Key 발급 뒤 원문을 노출하지 않고 `/opt/shiftmate-stage/.env`에 설치한다. 비공개 조회 API 구현 후 Put/Get/Delete 최소 권한 smoke test를 수행한다.

### [DONE] Stage 프로필 이미지 S3 비공개 버킷 생성 기록과 IAM 연결 안내

- **목적**: 운영자가 생성한 Stage 프로필 이미지 S3 버킷의 확정 보안 설정을 기록하고, API 서버가 객체에 최소 권한으로 접근할 IAM 연결 위치를 명확히 한다.
- **확인된 외부 변경**: 운영자가 Stage 프로필 이미지 전용 S3 버킷을 생성했다. 버전 관리·Object Lock·S3 버킷 키는 비활성화하고, 퍼블릭 액세스 네 항목은 모두 차단했으며, Object Ownership은 Bucket owner enforced, 기본 암호화는 SSE-S3로 구성했다. `Service=shiftmate`, `Environment=stage`, `Purpose=profile-images`, `DataClassification=user-content` 태그를 적용했다.
- **변경**: 홈서버 Docker 배포에서는 S3 ARN을 애플리케이션 환경변수에 넣지 않고 `arn:aws:s3:::<STAGE_BUCKET>/profiles/*`를 Stage 전용 IAM 정책의 객체 `Resource`에 사용하도록 정리했다. `GetObject`/`PutObject`/`DeleteObject` 최소 권한, 전용 IAM 사용자와 외부 실행용 Access Key, `/opt/shiftmate-stage/.env`의 버킷 이름·리전·credential 위치를 가이드에 추가했다. 현재 코드는 공개 URL 생성만 지원하고 인증된 비공개 조회 스트리밍은 미구현이라는 배포 차단 조건도 명시했다.
- **영향범위**: AWS IAM 정책 연결 위치, 서버 환경변수와 프로필 완료 운영 문서. 이 작업에서는 AWS 콘솔·IAM·실제 서버 환경을 직접 변경하지 않는다.
- **미확인 값**: 실제 버킷 이름·버킷 ARN·API 서버 실행 IAM 주체는 제공되지 않아 문서나 코드에 추정값을 기록하지 않는다.
- **롤백**: 문서 변경을 revert한다. AWS 버킷 삭제나 정책 변경은 별도 승인과 객체 존재 확인 없이는 수행하지 않는다.
- **파일**: `_docs/PROFILE_COMPLETION_GUIDE.md`, `_docs/WORKLOG.md`.
- **테스트**: 홈서버 Stage 배포 경로와 현재 storage 환경 검증·SDK 동작을 코드/문서에서 대조했고 `git diff --check`를 통과했다. 실제 S3/IAM smoke test는 버킷 이름·ARN·credential이 제공되지 않아 수행하지 않았다.
- **다음**: 운영자가 실제 Stage 버킷 이름으로 IAM 정책을 생성·전용 사용자에 연결하고 Access Key를 홈서버에 설치한다. 비공개 이미지 조회 API와 DB object key 전환을 구현한 뒤에만 Stage 이미지 업로드·조회·교체·삭제 E2E를 수행한다.

## 2026-08-20

### [DONE] 가입 프로필 완료 API와 Stage/Center DB migration

- **목적**: OAuth 신규 사용자가 앱 재시작 뒤에도 가입 프로필 필요 상태를 복구하고, 이름·전화번호·타임존과 선택 근무 정보를 원자적으로 완료하며 검증된 프로필 이미지를 object storage에 저장한다.
- **변경**: `users.job_type`, `workplace`, `profile_completed_at` expand/backfill/down migration과 Stage/Center pgAdmin 승인형 단일 실행 쿼리를 추가했다. 가입 완료·일반 편집을 service transaction/row lock으로 이동하고 `requires_profile_setup`, phone unique 409, JSON·multipart, JPEG/PNG/WebP 내용 검증, 5MB/1파일 제한, S3 호환 UUID key 저장과 DB 실패 object 삭제를 구현했다. 네 OAuth·본인 프로필 응답, 친구 목록 phone 비노출, OpenAPI·환경 검증·정본 schema/draw.io·운영 가이드를 동기화했다.
- **영향범위**: 인증·본인 프로필 API, `users` 모델/스키마, 환경변수와 배포 선행조건, 친구 목록 개인정보 응답, 문서와 테스트. 실제 Stage/Center DB 적용과 서버 배포는 수행하지 않는다.
- **파일**: `src/{models/User.ts,services/profileService.ts,services/profileImageStorageService.ts,middlewares/profileImageUpload.ts,controllers/authController.ts,routes/authRoutes.ts,openapi.ts,openapi/profileAuthOpenApi.json}`, OAuth OpenAPI·환경·친구/fixture 연계 파일, `migrations/*profile_completion*`, `migrations/final_schema.sql`, `test/profileCompletion*.test.cjs`, `schema.drawio`, `.env.example`, `_docs/{PROFILE_COMPLETION_GUIDE,PROJECT_CONTEXT,DECISIONS,WORKLOG}.md`, package manifest/lockfile.
- **롤백**: Flutter 배포 전에는 신규 route를 호환 유지한 채 이전 서버 이미지로 복귀하고 add-only 컬럼은 보존한다. 신규 컬럼 제거는 사전 데이터 감사와 별도 승인형 rollback SQL로만 수행한다.
- **테스트**: TypeScript build 성공. 관련 회귀 53 pass/8 명시적 integration skip/0 fail, profile 단위·정적 6 pass, 격리 PostgreSQL 16 profile 통합 8 pass(범용 up/backfill/down, Stage·Center pgAdmin 전체 commit, 완료 멱등·rollback, multipart 400/413/200, object cleanup·503), OpenAPI JSON·draw.io XML parse와 `git diff --check` 성공. `npm audit --omit=dev --audit-level=high`은 high/critical 0, 기존 Firebase Admin 간접 `uuid` moderate 8을 보고했다. 전체 `npm test`는 이번 변경과 무관하게 현재 checkout에 없는 Apple Stage SQL·배포 Compose/workflow를 읽는 기존 테스트와 Apple Portal 문구 기준선에서 실패하므로 결과를 분리했다. 테스트용 Docker PostgreSQL 컨테이너·volume은 종료·삭제했다.
- **다음**: 운영자는 가이드 순서대로 Stage 백업 복원 시험 → Stage SQL의 backup placeholder 교체·전체 실행 → 환경별 bucket/CDN Put/Delete/HTTPS GET smoke → 서버·네 OAuth·Flutter 가입 재개 E2E를 완료한 뒤 Center와 Flutter Production을 순차 배포한다. 이번 작업에서 실제 Stage/Center DB와 object storage는 변경하지 않았다.

## 2026-08-17

### [DONE] Kakao Admin Key plain-text secret 예시 추가

- **목적**: 운영자가 Admin Key를 가공하지 않고 올바른 파일명·한 줄 형식으로 설치하면서 실제 credential은 Git에서 차단하도록 한다.
- **변경**: main 전용 `deploy/secrets/kakao_admin_key.example`에 가짜 placeholder 한 줄을 추가하고, 실제 `deploy/secrets/*` credential은 ignore하되 예시만 추적하도록 했다. 실제 파일에는 Admin Key 원문만 넣고 `KakaoAK` 접두사·따옴표·공백을 넣지 않는 규칙을 문서와 테스트에 고정했다.
- **영향범위**: 배포 예시·문서·정적 테스트만 변경하며 실제 Stage/Production secret 파일은 생성하거나 수정하지 않는다.
- **롤백**: 예시와 문서·테스트 변경을 revert한다. 실제 홈서버 secret에는 영향이 없다.
- **파일**: `deploy/secrets/kakao_admin_key.example`, `.gitignore`, `test/deploymentCacheRollout.test.cjs`, `_docs/{PROJECT_CONTEXT,CI_CD_DEPLOYMENT_GUIDE,WORKLOG}.md`, `deploy/DEPLOY_README.md`.
- **테스트**: `npm test` 83건 중 76 pass/7 explicit integration skip/0 fail, 실제 secret ignore·예시 추적 확인, 두 배포 문서 byte 일치, `git diff --check` 성공.
- **다음**: 운영자는 예시 파일을 직접 수정하지 않고 환경별 홈서버의 확장자 없는 `secrets/kakao_admin_key` 파일을 별도로 생성해 `root:root 0444`로 설치한다.

### [DONE] Kakao 변경의 develop 공통 코드와 main 배포 보안 자산 분리

- **목적**: Kakao SDK 토큰 로그인 공통 구현은 develop을 통해 main에 병합하고, 운영 topology와 secret preflight 등 배포 보안 자산은 main에만 유지한다.
- **변경 예정**: 공통 소스·OpenAPI·테스트·개발 문서를 develop에 커밋한 뒤 main에 병합하고, Compose·배포 workflow/script·Stage 전환 SQL·운영 문서를 main 전용 커밋으로 분리한다.
- **영향범위**: `develop`, `main` 로컬 브랜치의 커밋 이력과 Kakao 인증/배포 문서. 실제 Stage/Production 배포와 외부 Kakao 앱 설정은 수행하지 않는다.
- **롤백**: develop 공통 커밋과 main merge/main 전용 커밋을 각각 revert하며, 실제 운영 secret이나 DB는 이번 Git 작업에서 변경하지 않는다.
- **테스트 예정**: 브랜치별 파일 존재 경계, develop `npm test`, main 전체 테스트·배포 정적 계약·문법·diff 검증.

## 2026-08-16

### [DONE] 카카오 SDK Access Token 로그인 공통 코드

- **목적**: Flutter 카카오 SDK 토큰 로그인에서 토큰 발급 앱과 회원번호를 서버가 검증하고, 사용자 provisioning·JWT 발급과 탈퇴 Admin Key를 안전한 단일 운영 경계로 정리한다.
- **변경**: `access_token_info`의 App ID·회원번호와 `user/me` 회원번호를 DB 진입 전에 검증하고, 5초 timeout·무재시도·공개 오류 매핑을 적용했다. 사용자 연결/생성, 기본 템플릿, Refresh Token을 advisory lock·row lock이 포함된 단일 transaction으로 묶고 성공 응답에 `request_id`·`is_new_user`를 추가했다. Admin Key는 탈퇴 worker가 파일에서만 읽도록 바꾸고 Kakao OpenAPI·통합 fixture·레거시 7일 관찰 로그를 추가했다.
- **영향범위**: 카카오 공개 인증 API, 인증 DB transaction, 환경 검증, 회원 탈퇴 provider, OpenAPI와 개발 문서. DB 스키마와 친구/캘린더 공개 규칙은 변경하지 않는다.
- **롤백**: 공통 구현 커밋을 revert하되 App ID 검증 장애는 검증을 해제하지 않고 환경별 앱 설정을 수정한다.
- **파일**: `src/{config/environment,controllers/authController,routes/authRoutes,services/kakaoService,services/accountDeletionProviderService,utils/logger,openapi}.ts`, `src/openapi/kakaoAuthOpenApi.json`, `test/{kakaoAuth,kakaoAuthIntegration,environmentValidation}.test.cjs`, `test/fixtures/kakaoAuthIntegrationSchema.sql`, `.env.example`, `_docs/{PROJECT_CONTEXT,DECISIONS,OAUTH_API_GUIDE,WORKLOG}.md`.
- **테스트**: TypeScript build, `test/{kakaoAuth,environmentValidation}.test.cjs` 14 pass/0 fail, Kakao 검증 순서·공개 오류·로그 비노출·unlink와 OpenAPI 계약, `git diff --check` 성공. develop 전체 `npm test`는 이 변경과 무관하게 main 전용 Apple Stage migration·Compose/workflow가 없는 기존 브랜치에서 해당 파일을 읽는 테스트가 실패하므로 main 병합 후 전체 검증한다. 격리 PostgreSQL 통합 테스트는 Docker DB가 있을 때 `npm run test:kakao-integration`으로 실행한다.
- **다음**: develop 공통 커밋을 main에 병합한 후 main 전용 Compose·배포 workflow/script·Stage 전환 SQL과 운영 문서를 별도 커밋한다.

### [DONE] 프로세스별 worker secret 환경 검증 분리

- **목적**: Stage worker flag 활성화 시 API·cache worker까지 Firebase/Kakao worker 전용 secret을 요구하며 전체 서비스가 시작 실패하는 문제를 해결한다.
- **변경**: 공통 환경 검증에서 push/회원 탈퇴 worker 전용 필수값 검사를 분리해 각 worker 엔트리포인트에서만 실행하고, 누락 key를 secret 값 없이 구조화 로그에 남긴다.
- **영향범위**: API/cache/push/회원 탈퇴 worker 시작 검증과 배포 장애 진단. feature flag 값과 secret 자체는 변경하지 않는다.
- **파일**: `src/config/environment.ts`, `src/utils/logger.ts`, `src/workers/{pushWorker,accountDeletionWorker}.ts`, `test/environmentValidation.test.cjs`, `_docs/{PROJECT_CONTEXT,WORKLOG}.md`.
- **테스트**: TypeScript build, 공통/Push/회원 탈퇴 프로세스 환경 검증·안전 로그와 기존 회원 탈퇴 테스트 10건, `git diff --check` 성공. develop에는 main 전용 배포 파일이 없어 전체 테스트는 main 병합 후 실행한다.
- **롤백**: 변경을 revert하고 worker 전용 secret을 모든 프로세스에 주입해야 한다.
- **다음**: main 병합 후 전체 테스트와 Stage의 API·세 worker health를 다시 확인한다. 탈퇴 worker가 `KAKAO_ADMIN_KEY` 누락으로 실패하면 새 구조화 로그의 `environment_variable`을 기준으로 호스트 secret을 보완한다.

### [DONE] 전체 schema의 초기화 역할 이식성 수정

- **목적**: `POSTGRES_USER=group_debug` 격리 DB에 존재하지 않는 `postgres` 역할로 GRANT해 회원 탈퇴 통합 테스트가 실패하는 문제를 해결한다.
- **변경**: 전체 초기화 DDL의 schema 권한 대상을 고정 역할 대신 `CURRENT_USER`로 변경하고, 통합 hook 오류에 PostgreSQL 원문 메시지를 보존한다.
- **영향범위**: 파괴적 로컬/CI 전체 schema 초기화와 회원 탈퇴 통합 테스트 진단. 증분 운영 migration은 변경하지 않는다.
- **파일**: `migrations/final_schema.sql`, `test/{accountDeletion,accountDeletionIntegration}.test.cjs`, `_docs/WORKLOG.md`.
- **테스트**: TypeScript build, 회원 탈퇴 단위·정적 테스트 6건, `final_schema.sql`의 고정 DB 역할 잔존 검사, `git diff --check` 성공. 실제 PostgreSQL 통합 시나리오는 main CI에서 재확인한다.
- **롤백**: 변경을 revert하되 실행 DB에 `postgres` 역할이 존재해야 한다.
- **다음**: develop 병합 후 main CI에서 전체 schema 초기화와 삭제 시나리오를 다시 실행한다.

### [DONE] 회원 탈퇴 통합 테스트의 psql 메타 명령 분리

- **목적**: Sequelize가 `final_schema.sql`의 psql 전용 `\set`을 SQL로 실행해 CI가 실패하는 문제를 해결한다.
- **변경**: 통합 테스트 fixture 로더가 줄 시작의 psql 메타 명령을 제거한 뒤 PostgreSQL protocol로 실행하도록 제한한다.
- **영향범위**: 회원 탈퇴 PostgreSQL 통합 테스트의 스키마 초기화 경로만 변경하며 migration 정본은 유지한다.
- **파일**: `test/accountDeletionIntegration.test.cjs`, `_docs/WORKLOG.md`.
- **테스트**: TypeScript build, 회원 탈퇴 단위 테스트 6건, driver 전달 SQL의 psql meta command 제거 검사, `git diff --check` 성공. 로컬 PostgreSQL 55432가 없어 실제 통합 실행은 CI 재실행으로 확인한다.
- **롤백**: 해당 테스트 loader 변경을 revert한다.
- **다음**: develop 병합 후 main CI에서 schema 초기화와 전체 삭제 시나리오가 완료되는지 확인한다.

### [DONE] config 기반 회원 탈퇴 API·worker 배포 제어

- **목적**: 호스트 `.env`가 아닌 저장소 추적 `deploy/config/feature-flags.{stage,production}.env`를 정본으로 회원 탈퇴 API 접수와 전용 worker 처리를 환경별 제어한다.
- **변경**: Stage 1개와 Center Blue/Green 색상별 account deletion worker를 추가하고 tracked feature flag config, Apple secret, worker 전용 DB pool, migration-aware healthcheck를 연결했다. 동일 image 적용·health gate·최초 도입 호환 rollback에 worker를 포함하고, 탈퇴 API만 켜지는 위험한 config 조합을 배포 전에 거절한다. main 이미지 build 전에 회원 탈퇴 PostgreSQL 통합 테스트도 실행한다.
- **영향범위**: 환경별 6개 feature flag 정본, Stage/Center Compose topology, 배포 엔진 rollback, worker health, CI와 운영 문서.
- **파일**: `deploy/compose.{stage,production}.yaml`, `deploy/shiftmate-deploy`, `deploy/stage.deploy.env.example`, `src/workers/accountDeletionWorker.ts`, `.github/workflows/deploy-production.yml`, `test/{accountDeletion,appleAuth,deploymentCacheRollout}.test.cjs`, `_docs/{PROJECT_CONTEXT,DECISIONS,CI_CD_DEPLOYMENT_GUIDE,WORKLOG}.md`, `deploy/DEPLOY_README.md`.
- **테스트**: `npm test` 60 pass/6 skip, `bash -n`, Ruby YAML parse, Stage/Center `docker compose config --quiet`, 배포 문서 `cmp`, `git diff --check` 성공. 로컬 Docker daemon과 PostgreSQL 55432가 없어 destructive fixture를 쓰는 회원 탈퇴 integration은 로컬에서 실행하지 않았고 main build job에서 필수 실행하도록 추가했다.
- **롤백**: config에서 `ACCOUNT_DELETION_ENABLED=false`, `ACCOUNT_DELETION_WORKER_ENABLED=false`를 선행 배포하고 이전 이미지로 rollback한다. DB 스키마와 진행 요청은 보존한다.
- **다음**: Stage/Center DB migration과 secret 준비 후 Stage config의 두 탈퇴 flag를 함께 활성화해 실제 Apple/Kakao·DB purge·Redis tombstone E2E를 검증한다. 현재 두 config 값은 모두 `false`로 유지한다.

### [DONE] Git 정본 feature flag config 자동 배포

- **목적**: 홈서버의 Stage/Center `.env`를 사람이 직접 수정하지 않고, 저장소의 환경별 feature flag config 변경을 main 배포와 같은 검증·원자 적용·롤백 경로로 반영한다.
- **변경**:
  - Stage/Production별 `deploy/config/feature-flags.*.env`를 추가하고 cache, push enqueue/worker, API docs, 회원 탈퇴 API/worker의 정확한 6개 boolean key만 허용
  - launcher가 두 config의 exact source SHA tree mode/blob을 검증하고 root 임시 bundle에 포함
  - 배포 엔진이 key 누락·중복·미등록 key·`true|false` 외 값을 거절한 뒤 두 config와 base Compose를 원자 설치
  - Compose가 `.env` 다음에 `feature-flags.env`를 읽어 API/cache worker/push worker에 같은 환경별 flag를 주입
  - 최초 전환 때 홈서버 `.env`의 동일 6개 key line만 값 노출 없이 자동 제거하고, 전체 실패 시 직전 config·Compose·정리 전 `.env`를 함께 복원
  - 로컬 `.env.example`, PROJECT_CONTEXT, ADR-0030과 동일한 CI/CD 운영 문서를 새 정본 계약으로 갱신
- **영향범위**: 배포 config/launcher/Compose/rollback, 정적 테스트, 환경변수 예시와 운영 문서. DB 스키마와 secret 값은 변경하지 않는다.
- **파일**: `deploy/config/*`, `deploy/{compose.production.yaml,compose.stage.yaml,shiftmate-deploy-launcher,shiftmate-deploy}`, `test/deploymentCacheRollout.test.cjs`, `.env.example`, `_docs/{PROJECT_CONTEXT,DECISIONS,CI_CD_DEPLOYMENT_GUIDE,WORKLOG}.md`, `deploy/DEPLOY_README.md`
- **테스트**:
  - `npm test`: 59 pass, 명시적 integration 6 skip, 0 fail
  - 배포 정적 계약 16 pass, launcher/deploy/bootstrap `bash -n`, sudoers `visudo -cf` 통과
  - Docker Compose v2.38.2로 임시 Stage/Center project와 실제 두 flag config를 합성해 `config --quiet` 통과
  - workflow/Compose YAML parse, 두 CI/CD 문서 byte 일치, `git diff --check` 통과
- **롤백**: 변경 커밋을 revert해 `.env` 기반 flag 주입으로 복귀한다. 배포 도중 실패하면 배포 엔진이 직전 Compose와 환경별 flag config를 함께 자동 복원하도록 한다.
- **다음**: 첫 배포 전에 Stage/Production 파일의 6개 값이 현재 의도한 운영 상태인지 검토하고, 변경된 bundle 계약 때문에 홈서버 고정 launcher를 1회 갱신한 뒤 main 배포를 실행한다.

### [DONE] main 정본 Stage/Center base Compose 자동 동기화

- **목적**: `deploy/compose.stage.yaml`과 `deploy/compose.production.yaml` 변경을 main 배포 시 홈서버 실행 경로에 자동 반영해 수동 `install` 작업과 정본 불일치를 제거한다.
- **변경**:
  - launcher가 exact source SHA에서 배포 엔진 `100755`와 Stage/Center Compose `100644`의 mode·blob을 검증하고 root 전용 `/run` 임시 번들로 복사
  - 배포 엔진이 두 source Compose를 실제 홈서버 project directory 기준으로 문법 검사하고 Center blue/green 전체 서비스와 Stage 네 서비스 존재를 설치 전에 강제
  - 기존 두 base Compose를 백업하고 target directory 임시 파일에 `root:root 0644`로 쓴 뒤 `mv`로 원자 교체
  - 배포 실패 시 새 구성의 target/Stage 서비스를 먼저 중지하고 두 base Compose, Stage override, 상태와 upstream을 직전 상태로 복원
  - `.env`, `.deploy.env`, `secrets/`, DB는 자동 쓰기 범위에서 제외하고 PROJECT_CONTEXT, ADR-0029와 동일한 CI/CD 가이드를 갱신
- **영향범위**: root launcher 검증 경계, Stage/Center base Compose 설치·rollback, 배포 정적 테스트와 CI/CD 운영 문서. `.env`, `.deploy.env`, `secrets/`, DB는 변경하지 않는다.
- **파일**: `deploy/{shiftmate-deploy-launcher,shiftmate-deploy}`, `test/deploymentCacheRollout.test.cjs`, `_docs/{PROJECT_CONTEXT,DECISIONS,CI_CD_DEPLOYMENT_GUIDE,WORKLOG}.md`, `deploy/DEPLOY_README.md`
- **테스트**:
  - `npm test`: 58 pass, 명시적 integration 6 skip, 0 fail
  - launcher/deploy `bash -n`, 배포 정적 테스트 15 pass
  - Docker Compose v2.38.2로 임시 Center/Stage project directory와 source Compose `config --quiet` 통과
  - Compose/workflow YAML parse, CI/CD 정본과 배포 README byte 일치, `git diff --check` 통과
  - 로컬에 `shellcheck`가 없어 별도 실행하지 못했으며 `Validate main` workflow의 Bash 검증으로 보완
- **롤백**: 변경 커밋을 revert하고 기존 수동 base Compose 설치 정책으로 복귀한다. 배포 중 실패 시 스크립트가 서버의 직전 Compose 파일을 자동 복원한다.
- **다음**: 커밋을 main에 push한 뒤 홈서버 runner checkout의 SHA를 확인하고 고정 launcher를 1회 갱신한다. 첫 자동 run이 구형 launcher 인자 계약으로 실패하면 갱신 후 failed job을 재실행하며, 이후 Compose 변경은 자동 반영된다.

## 2026-08-15

### [DONE] main 정본 배포 엔진 자동 반영 launcher 전환

- **목적**: 홈서버의 배포 엔진을 매번 수동 교체하지 않고, main의 정확한 커밋에 포함된 `deploy/shiftmate-deploy`가 자동 배포와 수동 롤백에 사용되게 한다.
- **변경**:
  - root 소유 고정 launcher가 repository/actor/workspace/source SHA/Git tree mode·blob/image SHA를 검증하고 `/run`의 root 임시 복사본만 초기화한 환경으로 실행
  - Deploy workflow에 main push trigger와 self-hosted exact-SHA checkout을 추가하고, 수동 실행 confirm 경로도 유지
  - Rollback workflow는 현재 main의 검증된 배포 엔진으로 지정한 과거 SHA 이미지를 배포
  - sudoers 직접 실행 대상을 기존 배포 엔진에서 launcher로 축소하고 main branch protection·최초 1회 설치·긴급 rollback 절차 문서화
  - main PR에서 build·정적 계약·Bash·sudoers·YAML·문서 동기화를 확인하는 `Validate main` 필수 check 추가
  - 배포 정적 테스트, PROJECT_CONTEXT와 ADR-0028 갱신
- **영향범위**: GitHub Actions 배포/롤백 workflow, 홈서버 sudo trust boundary, 배포 스크립트 실행 경로와 운영 문서. 애플리케이션 런타임과 DB 스키마는 변경하지 않는다.
- **파일**: `deploy/{shiftmate-deploy-launcher,sudoers/github-runner-shiftmate}`, `.github/workflows/{validate-main,deploy-production,rollback-production}.yml`, `test/deploymentCacheRollout.test.cjs`, `_docs/{PROJECT_CONTEXT,DECISIONS,CI_CD_DEPLOYMENT_GUIDE,WORKLOG}.md`, `deploy/DEPLOY_README.md`
- **테스트**:
  - `npm test`: 57 pass, 명시적 integration 6 skip, 0 fail
  - launcher/deploy/bootstrap `bash -n` 통과
  - `visudo -cf deploy/sudoers/github-runner-shiftmate` 통과
  - Validate/Deploy/Rollback workflow와 Stage/Center Compose YAML parse 통과
  - CI/CD 정본과 배포 README byte 일치, `git diff --check` 통과
- **롤백**: launcher 호출과 checkout을 revert하고 기존 root 소유 `/usr/local/sbin/shiftmate-deploy` 직접 실행 정책으로 복귀한다. 홈서버 sudoers 복원은 별도 승인된 root 작업으로 수행한다.
- **다음**: main push 전에 홈서버에 launcher와 새 sudoers를 최초 1회 설치하고 branch protection을 설정한다. 이후 `deploy/shiftmate-deploy` 변경은 main commit checkout을 통해 자동 반영한다.

## 2026-08-14

### [DONE] 비정상 Stage가 배포 복구를 차단하는 사전 health gate 수정

- **목적**: 기존 Stage API가 중지·재시작 중이거나 unhealthy인 경우에도 새 불변 이미지로 Stage를 복구하고, 새 Stage 검증 실패 시에만 기존 상태로 롤백할 수 있게 한다.
- **변경**:
  - 기존 Stage readiness의 30회 재시도·즉시 실패를 단일 진단 검사로 변경
  - 실패 시 Stage API Compose 상태와 최근 200줄 로그를 남기고 GHCR pull 및 새 Stage 적용을 계속
  - 새 Stage API readiness와 cache/push worker health는 기존 필수 gate로 유지하고 실패 시 이전 override 복원
  - 정적 회귀 테스트, PROJECT_CONTEXT, ADR-0027과 동일한 두 CI/CD 운영 문서를 갱신
- **영향범위**: `deploy/shiftmate-deploy`의 배포 시작 전 Stage 검사, 배포 정적 테스트, CI/CD 문서. 애플리케이션 런타임과 DB 스키마는 변경하지 않는다.
- **파일**: `deploy/shiftmate-deploy`, `test/deploymentCacheRollout.test.cjs`, `_docs/{PROJECT_CONTEXT,DECISIONS,CI_CD_DEPLOYMENT_GUIDE,WORKLOG}.md`, `deploy/DEPLOY_README.md`
- **테스트**:
  - `npm test`: 55 pass, 명시적 integration 6 skip, 0 fail
  - `bash -n deploy/shiftmate-deploy` 통과
  - CI/CD 정본과 배포 README byte 일치 확인
- **롤백**: 해당 배포 스크립트·테스트·문서 변경을 revert하고 기존 Stage 사전 readiness 필수 정책으로 복귀한다.
- **다음**: 변경을 배포 `main`에 반영한 뒤 홈서버의 root 소유 `/usr/local/sbin/shiftmate-deploy`를 새 파일로 교체하고 workflow를 새로 실행한다. 새 Stage도 실패하면 이제 출력되는 `server_start_failed`와 환경변수·DB 오류를 기준으로 원인을 해결한다.

### [DONE] Apple·Google 로그인 상시 활성화와 배포 빌드 검증

- **목적**: Apple·Google 로그인을 `.env` boolean feature flag 없이 항상 사용할 수 있게 하고, 배포 시 `true` 환경값 처리 때문에 빌드가 실패하지 않도록 검증한다.
- **변경**:
  - 인증 서비스와 시작 환경 검증에서 `APPLE_AUTH_ENABLED`, `GOOGLE_AUTH_ENABLED` 분기 및 비활성 오류 계약을 제거하고 두 로그인을 항상 활성화
  - `.env`/`.env.example`에서 두 boolean 변수를 제거하고 Apple/Google 필수 설정을 시작 전에 항상 검증
  - Apple 선택적 Compose override 2개를 제거하고 Stage/Center base Compose가 API에만 `.p8`을 상시 mount하도록 변경
  - 배포 스크립트의 boolean 파싱과 `true`/override 분기를 제거하고 두 환경 `.p8` 존재·`root:root 0444`를 항상 사전 검증
  - OpenAPI의 `APPLE_AUTH_DISABLED`/`GOOGLE_AUTH_DISABLED` 계약, 관련 테스트·운영 가이드 제거 및 ADR-0026 추가
- **영향범위**: Apple·Google public 인증 endpoint, API 시작 전 환경 검증, Stage/Center Compose 및 배포 preflight, 인증 계약 테스트와 문서.
- **브랜치 적용 경계**:
  - `develop`: `.env.example`, `src/config`, `src/services`, `src/openapi`, 범용 migration, Apple·Google 인증 테스트와 공개 프로젝트/OAuth 문서
  - 배포 `main`: `develop` 대상 전체에 더해 `deploy/`, `_docs/CI_CD_DEPLOYMENT_GUIDE.md`, 배포 전용 Stage migration·정적 테스트를 포함한 완전한 배포 이미지 정본
- **파일**: `src/{config/environment.ts,services/appleService.ts,services/googleService.ts,openapi/appleAuthOpenApi.json,openapi/googleAuthOpenApi.json}`, `deploy/{compose.production.yaml,compose.stage.yaml,shiftmate-deploy}`, 삭제된 `deploy/compose.apple-auth.{production,stage}.yaml`, `.env.example`, 인증·배포 테스트, OAuth migration 안내문, `_docs/{PROJECT_CONTEXT,DECISIONS,APPLE_SIGN_IN_SERVER_GUIDE,GOOGLE_SIGN_IN_SERVER_GUIDE,OAUTH_API_GUIDE,DEPLOYMENT_GUIDE,CI_CD_DEPLOYMENT_GUIDE,WORKLOG}.md`, `deploy/DEPLOY_README.md`
- **테스트**:
  - `npm test`: 54 pass, 명시적 integration 6 skip, 0 fail
  - `APPLE_AUTH_ENABLED=true GOOGLE_AUTH_ENABLED=true npm run build`: 성공. 구형 `true` 값이 남아 있어도 빌드 경로가 읽지 않음을 확인
  - Stage/Center `docker compose config --quiet`, Bash 문법, OpenAPI JSON parse, 배포 문서 byte 일치, `git diff --check`: 모두 통과
  - 실제 `linux/amd64` Docker image build는 로컬 Docker daemon 미실행으로 수행하지 못함. Dockerfile은 build 단계에서 런타임 OAuth 환경변수를 읽지 않음
- **롤백**: 본 변경 파일을 revert하고 기존 feature flag 기반 활성화 정책으로 복원한다.
- **다음**: 배포 호스트의 Stage/Center `.env`에서도 두 구형 변수를 제거하고, 두 환경의 Apple `.p8` 및 필수 OAuth 값을 준비한 뒤 CI의 `linux/amd64` image build와 Stage 실기기 로그인을 확인한다.

### [DONE] develop 브랜치 Apple·Google 로그인 상시 활성화 적용

- **목적**: 배포 `main` 전용 파일을 제외하고 Apple·Google 로그인 상시 활성화 개발 변경을 공개 `develop` 브랜치에 반영한다.
- **변경**:
  - Apple·Google 서비스의 boolean gate와 `*_AUTH_DISABLED` 오류를 제거하고 항상 활성화
  - `.env.example`에서 두 flag를 제거하고 필수 OAuth 설정을 시작 전에 항상 검증
  - OpenAPI, 범용 Google rollback 안내, 단위·통합 테스트와 공개 Apple/Google/OAuth 문서를 상시 활성 계약으로 동기화
  - ADR-0026으로 feature flag 제거와 운영 계층 긴급 차단 정책을 기록
- **영향범위**: 공개 애플리케이션 코드와 문서. 비공개 `deploy/`, 환경별 pgAdmin 파일, CI/CD 운영 정보는 제외한다.
- **파일**: `.env.example`, `src/{config/environment.ts,services/appleService.ts,services/googleService.ts,openapi/appleAuthOpenApi.json,openapi/googleAuthOpenApi.json}`, `migrations/rollback_google_auth_support.sql`, `test/{appleAuth,appleAuthIntegration,googleAuth,googleAuthIntegration}.test.cjs`, `_docs/{PROJECT_CONTEXT,DECISIONS,APPLE_SIGN_IN_SERVER_GUIDE,GOOGLE_SIGN_IN_SERVER_GUIDE,OAUTH_API_GUIDE,WORKLOG}.md`
- **테스트**: `npm test` 41 pass, 명시적 integration 6 skip, 0 fail. TypeScript build와 공개 인증 계약 테스트 통과.
- **롤백**: develop 전용 커밋을 revert한다.
- **다음**: develop 전용 diff에 `deploy/`, 환경별 pgAdmin/CI/CD 파일이 없음을 재확인하고 `origin/develop`에 커밋·푸시한다.

### [DONE] 회원 탈퇴 서버 기능 구현

- **목적**: 승인된 회원 탈퇴 설계를 실제 migration, API, worker, provider 연동, Redis purge와 회귀 테스트로 구현한다.
- **변경**:
  - `users.account_status/deletion_requested_at`, 삭제 요청·provider task 테이블, 소유 FK `CASCADE`/감사 FK `SET NULL`의 preflight/apply/postflight/승인형 rollback과 정본 DDL 추가
  - JWT `auth_time` 10분 재인증, `DELETE /api/v1/auth/account`, 접수 즉시 Refresh Token revoke·기기 unbind·일반 API 차단, 상태 조회/OpenAPI 구현
  - Apple refresh token revoke·Kakao Admin Key unlink, lease/backoff/max-attempt worker, ADMIN 우선 그룹 OWNER 승계/단독 그룹 삭제, DB 물리 purge 구현
  - Redis 삭제 tombstone으로 in-flight cache 재생성을 차단하고 사용자 월 key를 exact delete + SCAN purge하도록 추가
  - 완료 request의 `user_id`를 null로 익명화하고 30일 보존 후 cleanup
- **영향범위**: 인증 API·JWT, 사용자 FK, 그룹 응답 nullable 감사 필드, 신규 worker와 secret/환경변수, PostgreSQL·Redis·외부 OAuth 연동.
- **파일**: `src/{config/accountDeletion.ts,models/AccountDeletion*,services/accountDeletion*,workers/accountDeletionWorker.ts,openapi/accountDeletionOpenApi.json}` 및 인증·캐시·모델 연계 파일, `migrations/{account_deletion_*,add_account_deletion_support,rollback_account_deletion_support,final_schema}.sql`, `test/accountDeletion*.test.cjs`, 기존 PostgreSQL `test/fixtures/*Schema.sql`, `schema.drawio`, `.env.example`, `_docs/{ACCOUNT_DELETION_SERVER_DESIGN,PROJECT_CONTEXT,DECISIONS,WORKLOG}.md`
- **테스트**: `npm test` 54 pass, 명시적 통합 6 skip, 0 fail. TypeScript build, OpenAPI JSON parse, draw.io XML parse, `git diff --check` 통과. 로컬 Docker daemon 미실행으로 신규 PostgreSQL 통합 시나리오는 실행하지 못했으며 `npm run test:account-deletion-integration`으로 격리 DB에서 실행 가능.
- **롤백**: `ACCOUNT_DELETION_ENABLED=false`, `ACCOUNT_DELETION_WORKER_ENABLED=false`로 접수/처리를 먼저 멈추고 이전 이미지를 배포한다. 요청/task과 pending user가 0건인 경우에만 승인형 rollback SQL을 사용하며 이미 물리 삭제된 데이터는 복구하지 않는다.
- **다음**: Stage DB 백업·preflight/apply/postflight 후 worker secret을 주입하고 provider mock, Redis 장애, 실제 Apple/Kakao 계정 E2E를 통과한 뒤만 플래그를 활성화한다.

### [DONE] 회원 탈퇴 서버 개발 설계

- **목적**: 현재 인증·OAuth·친구·그룹·캘린더·알림·캐시 데이터 구조를 기준으로 안전하고 재시도 가능한 회원 탈퇴 서버 계약을 확정한다.
- **변경**:
  - 최근 재인증과 명시적 확인을 거쳐 `202 Accepted`로 접수하고 즉시 일반 API·세션을 차단하는 계약 확정
  - PostgreSQL lease worker가 Apple revoke·Kakao unlink, 그룹 OWNER 자동 승계, DB 물리 삭제, Redis tombstone/purge를 멱등 처리하도록 설계
  - 사용자 소유 FK는 CASCADE, 감사자 FK는 nullable SET NULL로 변경하고 알림/push JSON snapshot까지 삭제 범위에 포함
  - Google/Naver는 현재 서버에 revoke token이 없음을 확인하고 클라이언트 disconnect와 내부 계정 삭제를 분리
  - 구현 예정 파일, migration preflight/postflight, 통합·장애·Stage E2E와 비가역 rollback 원칙 문서화
- **영향범위**: 설계 문서와 프로젝트 컨텍스트·ADR·작업 일지. 런타임 코드, DB schema, draw.io와 운영 환경은 변경하지 않았다.
- **파일**: `_docs/{ACCOUNT_DELETION_SERVER_DESIGN,PROJECT_CONTEXT,DECISIONS,WORKLOG}.md`
- **테스트**: 현재 코드·`migrations/final_schema.sql`·두 draw.io의 사용자 FK/인증/cache 구조를 대조하고 공식 Apple/Kakao/Google/Naver 문서를 확인했다. Markdown diff whitespace와 draw.io XML parse를 검증했다.
- **롤백**: 이번 문서 변경을 revert한다. 구현·운영 데이터 변경은 없으므로 별도 DB rollback은 필요 없다.
- **다음**: 설계의 개인정보 보존 기간·완료 SLA를 승인한 뒤 migration/preflight → model/service/worker → OpenAPI → 격리 PostgreSQL/Redis 통합 테스트 순서로 구현한다.

## 2026-08-13

### [DONE] Google 컬럼 통합 테스트 fixture 동기화

- **목적**: `User` 모델의 `google_id` 추가 후 구형 최소 DB fixture에서 통합 테스트가 사용자 생성 단계에 실패하는 문제 해결
- **변경**: 현재 사용자 모델을 사용하는 캐시·그룹·Push·Apple fixture에 nullable `google_id`를 추가하고 Google 정적 계약으로 고정. Google migration 전 상태를 검증하는 전용 fixture는 의도적으로 유지
- **영향범위**: 격리 PostgreSQL 통합 테스트 fixture와 Google 정적 테스트만 변경하며 운영 DB와 런타임 코드에는 영향 없음
- **파일**: `test/fixtures/{cacheIntegrationSchema,groupIntegrationBaseSchema,pushIntegrationBaseSchema,appleAuthMigrationBaseSchema}.sql`, `test/googleAuth.test.cjs`, `_docs/WORKLOG.md`
- **테스트**: `npm test` 49 pass, 5개의 명시적 integration skip, 0 fail. `git diff --check` 통과. PostgreSQL 통합 테스트는 로컬 Docker daemon 미실행으로 수행하지 못했으며 CI 격리 서비스에서 확인 필요
- **롤백**: 본 fixture·테스트·작업 일지 변경을 revert
- **다음**: `main` 반영 후 CI의 캐시 23건과 Push·Apple·Google PostgreSQL 통합 테스트 결과 확인

### [DONE] Google 인증 CI의 gitignore 파일 의존성 제거

- **목적**: 깨끗한 원격 체크아웃에 존재하지 않는 `AGENTS.md` 때문에 Google 인증 정적 계약 테스트가 실패하지 않도록 저장소 추적 파일만 검증한다.
- **변경**: Google 스키마 동기화 검사에서 gitignore 대상인 `AGENTS.md` 의존성과 테스트명 표기를 제거하고, 원격에 추적되는 모델·실행 DDL·schema.drawio 검증은 유지했다.
- **영향범위**: Google 인증 정적 계약 테스트만 변경하며 런타임 코드와 DB에는 영향이 없다.
- **파일**: `test/googleAuth.test.cjs`, `_docs/WORKLOG.md`
- **테스트**: `npm test` 47 pass, 7개의 명시적 integration skip, 0 fail. `git diff --check` 통과.
- **롤백**: 본 테스트 및 작업 일지 변경을 revert한다.
- **다음**: 배포 저장소 `main`에 반영한 뒤 실패한 workflow를 재실행한다.

## 2026-08-11

### [DONE] Google ID Token 기반 소셜 로그인 서버 구현

- **목적**: Flutter가 전달하는 Google ID Token을 서버에서 검증하고 기존 ShiftMate JWT를 발급하는 `/api/v1/auth/google/token` 계약을 구현한다.
- **완료일**: 2026-08-12
- **변경**:
  - 공식 `google-auth-library`로 ID Token 서명·issuer·audience·만료와 verified email을 검증하고 Google `sub`를 사용자 식별 정본으로 사용
  - `/api/v1/auth/google/token`의 rate limit·validation, 신규 201/기존 200, 명시적 `is_new_user`, 공통 오류/request ID, 민감정보 제외 구조화 로그와 OpenAPI 추가
  - 같은 이메일의 기존 계정 자동 연결을 금지하고, 신규 사용자·기본 템플릿·refresh token을 한 transaction으로 생성하며 subject advisory lock으로 동시 가입 단일화
  - nullable `users.google_id`와 partial unique index의 preflight/apply/postflight/승인형 rollback, Stage/Center pgAdmin 단일 transaction 파일, 정본 schema·draw.io 동기화
  - 기본 false feature flag, Web OAuth Client ID 시작 검증, CI 실DB 통합 테스트, Google Cloud 발급·배포·인수·롤백 가이드와 ADR-0024 추가
- **영향범위**: 인증 public API, `users` 스키마/모델, 환경변수, OpenAPI, 테스트와 배포 문서. 기존 카카오·네이버·Apple 로그인 및 캘린더 공개 규칙은 변경하지 않는다.
- **파일**: `src/{services/googleService.ts,controllers/authController.ts,routes/authRoutes.ts,models/User.ts,config/environment.ts,utils/logger.ts,index.ts,openapi.ts}`, `src/openapi/googleAuthOpenApi.json`, `migrations/*google*`, `migrations/final_schema.sql`, `test/googleAuth*.test.cjs`, `test/fixtures/googleAuthMigrationBaseSchema.sql`, `.env.example`, `.github/workflows/deploy-production.yml`, `package*.json`, `schema.drawio`, `_docs/{GOOGLE_SIGN_IN_SERVER_GUIDE,PROJECT_CONTEXT,DECISIONS,WORKLOG}.md`
- **롤백**: `GOOGLE_AUTH_ENABLED=false`로 신규 Google 로그인을 차단하고 이전 서버 이미지를 배포하며 nullable `google_id` 컬럼/index는 유지한다. 데이터가 0건이고 별도 승인을 받은 경우에만 rollback SQL을 사용한다.
- **테스트**:
  - `npm test`: 49 pass, 5개의 명시적 integration skip, 0 fail
  - `npm run test:google-integration`: 격리 PostgreSQL 16에서 migration·HTTP 201·transaction·기존 profile 불변·이메일 충돌·동시성·rollback 7 pass
  - 격리 PostgreSQL 16.14에서 psql preflight/apply/postflight, 데이터 존재 rollback 차단과 0건 승인 rollback, Stage/Center pgAdmin 단일 파일, 정본 `final_schema.sql` 실행 검증
  - Google OpenAPI/package JSON, schema/visibility draw.io XML, GitHub Actions YAML parse와 `git diff --check` 통과
  - `npm audit --audit-level=high`: high/critical 0건. 고정 `firebase-admin 13.10.0` 간접 의존성의 기존 moderate 8건은 별도 버전 전환 대상
- **다음**: 운영자가 `_docs/GOOGLE_SIGN_IN_SERVER_GUIDE.md`에 따라 Web/iOS/Android OAuth Client ID와 Android 실제 서명 fingerprint를 준비하고, Stage DB 백업·migration 후 서버를 false로 먼저 배포한다. 실제 Stage/Center DB 적용과 feature flag 활성화는 이번 작업에서 수행하지 않았다.

## 2026-08-06

### [DONE] Apple Developer Portal 생성 절차 문서 보강

- **목적**: 운영자가 별도 질의 없이 Stage/Center Services ID와 Sign in with Apple key를 생성하고 서버 환경변수·secret에 정확히 연결할 수 있게 한다.
- **변경**: Primary App ID 활성화와 endpoint 보류 사유, Stage/Center Services ID·Domain·Return URL, Sign in with Apple 전용 key 생성·Configure·Key ID/`.p8` 1회 다운로드 보관, APNs key 재사용 조건, 환경변수와 호스트 secret 경로를 운영 가이드에 추가하고 필수 문구를 회귀 테스트로 고정했다.
- **영향범위**: Apple 운영 문서와 문서 회귀 테스트. API·DB·배포 환경·Apple Developer 계정은 변경하지 않는다.
- **파일**: `_docs/APPLE_SIGN_IN_SERVER_GUIDE.md`, `test/appleAuth.test.cjs`, `_docs/WORKLOG.md`
- **테스트**: `npm test` 39 pass/4 의도된 integration skip, `git diff --check` 통과. Stage/Center exact 값, key 생성 단계, secret 경로와 endpoint 보류 문구를 정적 검증했다.
- **롤백**: 문서 및 회귀 테스트 변경 커밋을 revert한다.
- **다음**: 운영자가 가이드 5장의 Portal 생성 절차를 완료하고 실제 Key ID와 `.p8`을 안전하게 보관한다. 앞선 Stage 배포 오류는 별도로 환경 검증을 통과하기 전까지 재배포하지 않는다.

### [DONE] Apple Stage pgAdmin 단일 migration 실행 파일

- **목적**: 홈서버 원격 접근이 복구되기 전에도 운영자가 Apple DB 선적용을 누락 없이 한 transaction으로 실행하고 결과 증거를 전달할 수 있게 한다.
- **변경**: PostgreSQL 16/대상 DB/복원 시험 백업 식별자/승인문구/primary·권한/`users.apple_id` index/기존 객체를 검증한 뒤 Apple OAuth DDL과 21개 컬럼·11개 제약·6개 index·COMMENT·0건 strict postflight를 같은 transaction에서 수행하는 pgAdmin Query Tool 전용 SQL 추가. 원본 migration SHA-256과 DB/backup/초기 건수를 Data Output에 남기고 psql 경로와의 중복 실행 금지를 문서화했다.
- **영향범위**: Stage DB migration 실행 절차와 문서·정적 테스트. 실제 Stage/Center DB, API 배포, Apple feature flag와 앱 버튼은 변경하지 않는다.
- **파일**: `migrations/stage_apple_auth_apply_pgadmin.sql`, `.gitignore`, `test/appleAuth.test.cjs`, `_docs/{APPLE_SIGN_IN_SERVER_GUIDE,PROJECT_CONTEXT,DEPLOYMENT_GUIDE,CI_CD_DEPLOYMENT_GUIDE,WORKLOG}.md`, `deploy/DEPLOY_README.md`
- **테스트**: `npm test` 38 pass/4 의도된 integration skip, `npm run test:apple-integration` 8 pass. 격리 PostgreSQL 16.14에서 정상 apply와 21컬럼/11제약/6 index/checksum/0건 출력 통과, 재실행은 기존 relation preflight에서 exit 3으로 차단되고 기존 두 테이블 0건 보존, 승인문구 누락은 exit 3 후 대상 relation 0개로 전체 rollback됨을 확인했다.
- **롤백**: 실행 파일과 문서·테스트 커밋을 revert한다. 실제 적용 후에는 테이블을 즉시 drop하지 않고 API를 `APPLE_AUTH_ENABLED=false`로 유지한다.
- **다음**: 운영자가 복원 시험 완료 백업을 확보해 이 파일을 실제 Stage에 적용하고 Data Output을 보존한 뒤 false 배포 선행 조건으로 연결한다.

### [TODO] Apple 로그인 서버 1단계 false 배포

- **목적**: 검증된 Apple 로그인 서버 이미지를 Stage → Center에 `APPLE_AUTH_ENABLED=false`로 배포하고 기존 인증 및 `503 APPLE_AUTH_DISABLED`를 확인한다.
- **현재 상태**:
  - 서버 1단계와 선택적 Apple secret override를 `a69445b`(`feat(auth): add gated Apple sign-in server`)로 커밋하고 `shift_calendar_server-deploy/main`에 push 완료
  - GitHub Actions 최근 성공 배포는 `1e7abea`, self-hosted runner `homeserver-firebat-n100`은 online·idle임을 GitHub API에서 확인
  - 첨부 가이드가 요구하는 실제 Stage/Center DB 백업·Apple preflight/migration/postflight 결과는 아직 확보되지 않음
  - 문서에 기록된 `hyunseo@192.168.0.5` SSH는 host key 변경 없이 batch mode로 확인했으나 port 22 timeout으로 연결되지 않음
- **영향범위**: 실제 Stage/Center DB와 API/worker 이미지. Flutter Production `APPLE_LOGIN_ENABLED`와 Center Apple flag/override는 변경하지 않는다.
- **테스트**: 배포 전 로컬 `npm test` 38 pass/4 skip, Apple PostgreSQL 통합 8 pass, actual Compose base/override 4개 조합과 `git diff --check` 통과. 원격 배포 검증은 대기 중이다.
- **롤백**: GitHub의 기존 성공 이미지 `1e7abea`를 Stage → Center 통합 rollback 경로로 재배포하고 OAuth add-only 테이블은 보존한다.
- **다음**: 홈서버 접근 경로를 복구하거나 운영자가 `_docs/APPLE_SIGN_IN_SERVER_GUIDE.md`의 DB 백업·preflight/migration/postflight 결과를 제공한 뒤 `Deploy production` workflow를 실행·감시한다.

### [DONE] Apple 비활성 최초 배포와 secret 주입 순서 교정

- **목적**: `APPLE_AUTH_ENABLED=false` 이미지가 Apple `.p8` 없이 먼저 배포되고, Stage 활성화 직전에만 API 전용 secret을 주입하도록 원래 rollout 순서를 복원한다.
- **변경**:
  - Stage/Center base Compose에서 Apple secret을 제거해 `false` 최초 배포가 `.p8` 없이 해석·기동되도록 수정
  - `compose.apple-auth.{stage,production}.yaml`을 추가해 활성화할 환경의 API에만 `.p8`을 mount하고 worker에는 전달하지 않음
  - root 배포 스크립트가 두 `.env`의 flag를 값을 노출하지 않고 읽어 `true`이면 override를 강제하며, override가 있을 때만 `.p8` 존재와 `root:root 0444`를 검증
  - 원래 rollout인 DB 선적용 → secret 없는 `false` 배포/503 회귀 → Stage secret·override 주입/활성화 → 2단계 뒤 Center 활성화 순서로 문서·ADR 교정
- **영향범위**: Stage/Center Compose 조합, root 배포 스크립트의 preflight, Apple 배포 문서와 정적 회귀 테스트. API·DB 동작은 변경하지 않는다.
- **파일**: `deploy/compose.apple-auth.{stage,production}.yaml`, `deploy/compose.{stage,production}.yaml`, `deploy/shiftmate-deploy`, `test/{appleAuth,deploymentCacheRollout}.test.cjs`, `_docs/{APPLE_SIGN_IN_SERVER_GUIDE,CI_CD_DEPLOYMENT_GUIDE,DEPLOYMENT_GUIDE,PROJECT_CONTEXT,DECISIONS,WORKLOG}.md`, `deploy/DEPLOY_README.md`
- **롤백**: 선택적 override와 조건부 검증을 제거하고 기존 base Compose secret mount로 되돌린다.
- **테스트**: `npm test` 38 pass/4 의도된 integration skip, `npm run test:apple-integration` 8 pass, Bash 문법, 4개 Compose와 Workflow YAML parse, base/선택적 override 실제 Compose 병합 4개 조합, API 전용 secret 대상, 가이드 byte 일치, `git diff --check` 통과.
- **다음**: 실제 Stage/Center DB 백업·migration과 두 `.env`의 false를 확인한 뒤 Apple secret/override 없이 첫 이미지를 배포하고 `503 APPLE_AUTH_DISABLED` 및 기존 인증 회귀를 기록한다.

### [DONE] Apple 소셜 로그인 서버 1단계 구현

- **목적**: 서버가 Apple authorization code와 identity token을 직접 검증한 뒤 기존 ShiftMate JWT를 발급하되, 계정 삭제/revoke 2단계가 완료되기 전에는 기능을 비활성 상태로 배포한다.
- **변경**:
  - iOS/Android별 일회성 state/nonce challenge, Android form callback의 고정 intent allowlist, challenge atomic consume 구현
  - Apple ES256 client secret, token endpoint 5초 timeout·무재시도, JWKS RS256/issuer/audience/nonce/claim 검증 구현
  - 검증 이메일 자동 계정 연결을 금지하고 신규 사용자·기본 템플릿·OAuth authorization·ShiftMate JWT를 단일 transaction으로 처리
  - Apple refresh token을 앱 JWT refresh token과 분리해 AES-256-GCM 암호화 저장하고 신규 authorization refresh token 누락 시 전체 rollback
  - `oauth_login_challenges`, `oauth_authorizations` add-only migration과 read-only preflight, strict postflight, 0건 전용 rollback 추가
  - 3개 endpoint OpenAPI, Apple 공통 오류 wrapper, 민감값 없는 구조화 로그, API 시작 전 환경 검증 추가
  - 비활성 최초 배포 후 선택적 Stage/Center override로 Sign in with Apple `.p8`을 API 컨테이너에만 mount하고 배포 스크립트가 활성 환경의 파일 권한을 검증
  - CI image build 전에 Apple PostgreSQL 통합 테스트를 추가하고 `APPLE_AUTH_ENABLED=false` 기본값 및 계정 삭제 전 이중 gate를 ADR-0023으로 고정
- **영향범위**: 인증 public API, PostgreSQL OAuth 보조 테이블, API 컨테이너 secret, OpenAPI/CI/배포 문서. 기존 카카오·네이버 로그인 동작은 변경하지 않는다. `visibility_flow.drawio`의 친구 공개 규칙은 변경하지 않고 `schema.drawio`에 OAuth 테이블만 추가했다.
- **파일**: `src/{config/environment,index,controllers/authController,routes/authRoutes,services/appleService,openapi}.ts`, `src/models/{OAuthLoginChallenge,OAuthAuthorization,index}.ts`, `src/openapi/appleAuthOpenApi.json`, `migrations/*apple_auth*`, `migrations/final_schema.sql`, `AGENTS.md`, `schema.drawio`, `.env.example`, `.gitignore`, `deploy/{compose.production,compose.stage,shiftmate-deploy}`, `.github/workflows/deploy-production.yml`, `test/appleAuth*.test.cjs`, `test/fixtures/appleAuthMigrationBaseSchema.sql`, `_docs/{APPLE_SIGN_IN_SERVER_GUIDE,OAUTH_API_GUIDE,PROJECT_CONTEXT,DECISIONS,DEPLOYMENT_GUIDE,CI_CD_DEPLOYMENT_GUIDE,WORKLOG}.md`, `deploy/DEPLOY_README.md`
- **테스트**:
  - `npm test`: 38 pass, 4 의도된 integration skip, 0 fail
  - `npm run test:apple-integration`: PostgreSQL 16에서 8 pass, 0 fail(공개 HTTP 계약, 신규 transaction, atomic consume/replay, invalid_grant 무재시도, 이메일 충돌, refresh token 누락 rollback, 기존 authorization, Android callback)
  - 실제 PostgreSQL 16에서 `apple_auth_preflight.sql` → migration → `apple_auth_postflight.sql`(21컬럼/제약/6 index/초기 0건) → 빈 테이블 rollback 전 과정 통과
  - OAuth DDL을 포함한 `migrations/final_schema.sql` 전체를 격리 PostgreSQL 16에서 실행 통과
  - TypeScript build, Compose/API-only secret 정적 계약, ES256/AES-GCM/JWKS 단위 검증 통과
  - 배포 shell `bash -n`, JSON/YAML/drawio XML parse, 배포 가이드 byte 일치, `git diff --check` 통과
- **롤백**: Flutter 버튼을 계속 숨기고 `APPLE_AUTH_ENABLED=false`로 API를 재생성한 뒤 이전 이미지를 배포한다. 신규 테이블과 `users.apple_id`는 보존한다. 두 OAuth 테이블이 모두 0건이고 별도 승인이 있을 때만 `rollback_apple_auth_support.sql`을 사용한다.
- **다음**: 계정 삭제 데이터 보존·익명화 정책을 별도 감사한 뒤 Apple `/auth/revoke`와 인증된 `DELETE /api/v1/auth/account`를 2단계로 구현하고 iOS/Android 실기기 E2E를 완료한다. Flutter `AuthResponse.fromJson()`의 integer `expires_at` milliseconds 경로에서 잘못된 `* 1000`도 제거하고 회귀 테스트를 추가한다. 그 전에는 Flutter Production `APPLE_LOGIN_ENABLED`와 Center `APPLE_AUTH_ENABLED`를 활성화하지 않는다.

## 2026-08-05

### [DONE] Stage Push Worker healthcheck 및 최초 rollback 수정

- **목적**: `Deploy production #6`에서 새 Push Worker가 시작된 뒤 healthcheck에 실패하고, 최초 도입 rollback이 구버전 fallback worker를 재생성해 추가 경고를 만든 문제를 수정한다.
- **변경**:
  - Compose 로컬 file secret이 host bind mount라 `root:root 600` JSON을 non-root `node` Worker가 읽지 못하는 권한 원인을 확인
  - 환경별 `secrets` 디렉터리는 `root:root 700`, `firebase.json`은 `root:root 444`로 배포 전 검증해 host 사용자 접근은 차단하면서 Worker 읽기를 허용
  - worker health 실패 시 container log와 별도로 Docker healthcheck subprocess의 exit code/output을 배포 로그에 출력
  - 기존 Stage image override에 Push Worker가 없었던 최초 도입 실패는 신규 Push Worker를 중지·제거하고 기존 API/cache worker만 복원
  - 배포 정적 테스트, ADR/프로젝트 컨텍스트, Push/CI/CD 운영 가이드의 권한·rollback 계약 갱신
- **영향범위**: Stage/Center Firebase secret host permission, Push Worker health 진단, 첫 도입 rollback. 앱·DB schema는 변경하지 않는다.
- **파일**: `deploy/shiftmate-deploy`, `test/deploymentCacheRollout.test.cjs`, `deploy/DEPLOY_README.md`, `_docs/{CI_CD_DEPLOYMENT_GUIDE,DEPLOYMENT_GUIDE,PROJECT_CONTEXT,PUSH_NOTIFICATION_GUIDE,DECISIONS,WORKLOG}.md`
- **테스트**:
  - `npm test`: 28 pass, 3 의도된 integration skip, 0 fail
  - `bash -n deploy/shiftmate-deploy deploy/shiftmate-bootstrap` 통과
  - Ruby Psych로 Stage/Center Compose와 GitHub Actions workflow YAML parse 통과
  - 정본/배포 README byte 일치, `git diff --check` 통과
- **롤백**: 배포 스크립트·문서·테스트를 이전 버전으로 revert하고 Push Worker flag를 비활성 상태로 유지한다.
- **다음**: 홈서버의 두 secret 디렉터리와 JSON 권한을 새 계약으로 교정하고, 새 `shiftmate-deploy`를 root 경로에 설치한 뒤 최신 `main`으로 새 workflow를 실행한다. 실패한 #6 재실행은 이전 commit을 사용하므로 선택하지 않는다.

### [DONE] Deploy production npm ci lockfile 불일치 수정

- **목적**: GitHub Actions `Deploy production #4` build가 `@opentelemetry/api@1.9.1` 누락으로 `npm ci`에서 중단된 문제를 재현하고 lockfile을 Node 22/npm 기준으로 동기화한다.
- **변경**:
  - 버전 없이 남아 npm 10 Arborist를 중단시킨 nested `@opentelemetry/api` placeholder 제거
  - npm 10.9.4로 optional `@opentelemetry/api@1.9.1`의 정상 version/resolved/integrity metadata 생성
  - 직접·일반 dependency에 잘못 남은 `peer` 표시를 npm 10 dependency graph 기준으로 정규화
  - 모든 non-link lockfile package에 version이 있고 OpenTelemetry metadata가 완성됐는지 회귀 테스트 추가
- **영향범위**: npm lockfile과 CI 재현성. 런타임 코드·DB·서버 파일은 변경하지 않는다.
- **파일**: `package-lock.json`, `test/deploymentCacheRollout.test.cjs`, `_docs/WORKLOG.md`
- **테스트**:
  - GitHub Actions 계열 npm 10.9.4 `npm ci`: 353 package clean install 성공
  - `npm test`: 27 pass, 3 의도된 integration skip, 0 fail
  - `npm audit --omit=dev`: high/critical 0, 기존 Firebase Admin 간접 의존성 moderate 8
  - `git diff --check` 통과
- **롤백**: lockfile 수정 커밋을 revert하고 이전 dependency graph로 복귀한다.
- **다음**: 수정 커밋 push 후 Actions에서 최신 `main`을 선택해 새 `Run workflow`를 실행한다. `Re-run all jobs`는 실패한 실행의 이전 commit SHA를 그대로 사용하므로 선택하지 않는다.

### [DONE] Stage Compose 저장소 정본 추가

- **목적**: 홈서버에만 있던 `/opt/shiftmate-stage/compose.yaml`을 배포 저장소에서 관리하고 Center Compose와 같은 변경·검증·설치 경로를 제공한다.
- **변경**:
  - 전달받은 Stage API/cache worker/Redis 구성과 resource/security 설정을 보존한 `deploy/compose.stage.yaml` 추가
  - port 없는 Push Worker, worker 전용 `DB_POOL_MAX=2`, Stage Firebase Compose secret 추가
  - Stage 서비스명을 정본 Compose와 `stage.deploy.env.example`에서 동일하게 고정
  - 배포 정적 테스트·YAML parse와 설치·백업·롤백 문서에 Stage Compose 계약 포함
- **영향범위**: 배포 저장소와 홈서버 Stage Compose 설치 절차. 이번 변경에서 실제 홈서버 파일이나 컨테이너는 직접 수정하지 않는다.
- **파일**: `deploy/compose.stage.yaml`, `deploy/stage.deploy.env.example`, `test/deploymentCacheRollout.test.cjs`, `_docs/{CI_CD_DEPLOYMENT_GUIDE,DEPLOYMENT_GUIDE,PUSH_NOTIFICATION_GUIDE,PROJECT_CONTEXT,DECISIONS,WORKLOG}.md`, `deploy/DEPLOY_README.md`
- **테스트**:
  - `npm test`: 26 pass, 3 의도된 integration skip, 0 fail
  - Ruby Psych로 Stage/Center Compose와 GitHub Actions YAML parse 통과
  - `bash -n` 배포 스크립트, 배포 가이드 byte 일치, `git diff --check` 통과
- **롤백**: 홈서버의 기존 Compose 백업을 복원하고 저장소 Stage Compose 파일과 관련 문서·테스트를 revert한다.
- **다음**: `deploy/compose.stage.yaml`을 root 소유 `/opt/shiftmate-stage/compose.yaml`로 설치하고 `.deploy.env`의 외부 health URL만 실제 Stage 도메인으로 설정한다.

### [DONE] Push Worker Stage/Center 배포 자동화 완성

- **목적**: 배포 저장소 `main`의 API/Cache Worker 전용 Blue/Green 경로에 Push Worker와 환경별 Firebase secret을 추가하고, Stage부터 비활성 상태로 안전하게 배포할 수 있게 한다.
- **변경**:
  - Center Blue/Green Push Worker를 Firebase Compose secret과 함께 정의하고 `/dev/null` credential fallback 제거
  - Stage Push Worker 서비스명을 `.deploy.env`, image override, 배포·health·rollback 단위에 추가
  - Stage/Center Firebase Admin JSON의 `root:root 600` 파일을 배포 전 검증하고 worker 전용 `DB_POOL_MAX=2` 경계를 고정
  - CI에 격리 PostgreSQL 16 Push integration을 이미지 build 이전 단계로 추가
  - 홈서버 `.env`, `/opt/shiftmate{,-stage}/secrets/firebase.json`, Stage Compose와 순차 feature flag 활성화 절차 문서화
- **영향범위**: 별도 배포 저장소의 Compose, 배포 스크립트·테스트·운영 문서. 실제 홈서버 파일과 Stage/Center 컨테이너는 이번 코드 변경에서 직접 수정하지 않는다.
- **파일**: `deploy/compose.production.yaml`, `deploy/shiftmate-deploy`, `deploy/stage.deploy.env.example`, `.github/workflows/deploy-production.yml`, `test/deploymentCacheRollout.test.cjs`, `.env.example`, `_docs/{CI_CD_DEPLOYMENT_GUIDE,DEPLOYMENT_GUIDE,PUSH_NOTIFICATION_GUIDE,PROJECT_CONTEXT,DECISIONS,WORKLOG}.md`
- **테스트**:
  - `npm test`: 25 pass, 3 의도된 integration skip, 0 fail
  - Ruby Psych로 Center Compose와 GitHub Actions YAML parse 통과
  - `bash -n deploy/shiftmate-deploy deploy/shiftmate-bootstrap`, 배포 가이드 byte 일치, `git diff --check` 통과
  - 로컬 Docker daemon이 실행 중이지 않아 Push PostgreSQL integration은 재실행하지 못했으며, 배포 CI가 격리 PostgreSQL 16에서 `npm run test:push-integration`을 image build 전에 필수 실행하도록 고정
- **롤백**: Push Worker 서비스·secret·배포 스크립트 확장을 제거하고 API/Cache Worker 전용 배포 경로로 복귀한다.
- **다음**: 운영자가 Stage/Production Firebase Admin JSON과 홈서버 파일을 준비하고, DB migration 후 두 flag `false`로 배포한 다음 Stage에서 enqueue → worker 순서로 활성화한다.

## 2026-08-13

### [DONE] Apple 공개 문서와 migration 테스트 경계 복구

- **목적**: 현재 작업트리의 Apple 문서·테스트 변경을 공개 `develop` 정책과 깨끗한 원격 체크아웃에서 재현 가능한 상태로 정리
- **변경**: 범용 Apple migration 계약과 Portal 절차는 유지하고 환경별 pgAdmin 파일·운영 식별자·누락 파일 의존성은 제거
- **영향범위**: Apple 운영 가이드, migration 정적 테스트, gitignore와 작업 기록. 런타임 코드와 DB에는 영향 없음
- **파일**: `_docs/{APPLE_SIGN_IN_SERVER_GUIDE,WORKLOG}.md`, `test/appleAuth.test.cjs`
- **테스트**: `npm test` 36 pass, 5개의 명시적 integration skip, 0 fail. `git diff --check`와 운영 DB명·백업 증거·Team ID·환경 도메인·호스트 경로 패턴 검사 통과
- **롤백**: 본 정리 커밋을 revert
- **다음**: 환경별 pgAdmin wrapper와 실제 배포값은 비공개 운영 저장소에서 별도로 유지

### [DONE] 공개 저장소 운영 식별자 정리

- **목적**: 기존 공개 `develop` 문서와 테스트에 남아 있는 비공개 배포 저장소·호스트 경로·환경별 식별자를 현재 branch tip에서 제거
- **변경**:
  - 운영 전용 배포 가이드를 공개/비공개 경계, 범용 검증·DB 변경·롤백 원칙만 담은 문서로 교체
  - 비공개 배포 저장소 구조를 기록한 ADR-0019와 별도 저장소 파일을 전제로 한 배포 정적 테스트 제거
  - PROJECT_CONTEXT의 환경별 CI/CD 상세를 공개 저장소 배포 경계로 교체
  - 기존 WORKLOG·그룹 문서·ADR의 저장소명, 호스트 경로, DB/upstream/runner 식별자와 환경별 파일명을 일반화
- **영향범위**: 공개 문서와 배포 정적 테스트만 변경하며 런타임 코드에는 영향 없음
- **파일**: `_docs/{DEPLOYMENT_GUIDE,PROJECT_CONTEXT,DECISIONS,WORKLOG,GROUP_API_GUIDE,GROUP_RUNTIME_VERIFICATION_CHECKLIST}.md`, `test/deploymentCacheRollout.test.cjs`
- **테스트**:
  - `npm test`: 36 pass, 5개의 명시적 integration skip, 0 fail
  - 금지한 저장소명·호스트 경로·DB/upstream/runner 식별자와 private key/token 패턴 미검출
  - `git diff --check` 통과
- **롤백**: 본 문서 정리 커밋을 revert
- **다음**: 과거 Git commit에 남은 값이 실제 credential인지 확인하고, 실제 값이면 먼저 회전한 뒤 별도 승인된 history rewrite 수행

### [DONE] 공개 develop 브랜치용 인증 기능 복구

- **목적**: 별도 비공개 브랜치에서 구현된 Apple·Google 인증 기능 중 애플리케이션 코드와 공개 가능한 기술 문서만 공개 `develop` 기준으로 재구성
- **변경**:
  - `origin/develop`에서 별도 복구 브랜치를 만들고 혼합 커밋을 cherry-pick하지 않은 채 Apple·Google 인증 코드, 범용 migration, OpenAPI와 테스트만 선별 이식
  - 배포 자동화, 환경별 실행 SQL, 실제 인프라 식별값, 운영 실행 기록과 배포 정적 테스트는 신규 이력에서 제외
  - `.env.example`의 DB·Redis·Firebase·OAuth 값을 로컬 placeholder 또는 빈 값으로 교체하고 signing key·service account ignore 규칙 추가
  - Apple·Google 공개 기술 가이드, PROJECT_CONTEXT 파일 역할, ADR-0023/0024를 현재 코드 기준으로 작성
  - Apple·Google 단위 테스트에서 별도 배포 저장소 파일에 대한 의존성을 제거
- **영향범위**: 인증 API, 사용자/OAuth DB 스키마, 환경변수 검증, OpenAPI, 테스트와 공개 개발 문서
- **파일**: `src/services/{appleService,googleService}.ts`, 인증 controller/routes/config/models/OpenAPI, `migrations/*apple_auth*`, `migrations/*google_auth*`, `test/appleAuth*.test.cjs`, `test/googleAuth*.test.cjs`, `.env.example`, `.gitignore`, `_docs/{APPLE_SIGN_IN_SERVER_GUIDE,GOOGLE_SIGN_IN_SERVER_GUIDE,OAUTH_API_GUIDE,PROJECT_CONTEXT,DECISIONS,WORKLOG}.md`
- **테스트**:
  - `npm test`: 36 pass, 6개의 명시적 integration skip, 0 fail
  - `npm run build`, `git diff --check`, OpenAPI JSON parse, `xmllint --noout schema.drawio` 통과
  - 신규·변경 파일의 private key/token 형식과 환경별 배포 식별자 패턴 검사 결과 신규 노출 없음
  - `npm audit --audit-level=high`: high/critical 0, 기존 Firebase Admin 간접 의존성 moderate 8
  - Apple·Google PostgreSQL 통합 테스트는 로컬 Docker daemon이 실행 중이지 않아 fixture 기동 전에 중단되었으며 DB 변경은 발생하지 않음
- **롤백**: 공개 반영 전에는 복구 브랜치를 폐기하고 `origin/develop`으로 복귀. 반영 후에는 본 커밋을 revert하고 add-only DB 컬럼·테이블은 보존
- **다음**: Docker 사용 가능한 격리 환경에서 Apple·Google PostgreSQL 통합 테스트를 실행한 뒤 공개 원격의 복구 브랜치로 push하고 PR에서 최종 파일 목록을 검토

## 2026-08-03

### [DONE] Push Worker 기반 푸시 알림 구현

- **목적**: 도메인 알림과 같은 트랜잭션에 push job을 기록하고 별도 worker가 수신자의 최신 활성 Android/iOS 기기 한 대에 FCM 알림을 전달한다.
- **변경**:
  - `user_devices`, `push_jobs`, `push_deliveries` expand migration·Sequelize 모델·최종 schema·draw.io를 추가하고 과거 알림은 backfill하지 않도록 고정
  - 인증 `PUT /api/v1/devices/current` 멱등 upsert, 환경별 설치/target 격리, target 충돌 재귀속, raw target 비노출 OpenAPI 구현
  - logout의 선택 `installation_id`, logout-all의 refresh token·기기 동시 비활성화를 같은 transaction으로 연결
  - 친구/그룹 6개 결과 알림을 공통 `notifications + push_jobs` transaction 서비스로 통합하고 응답/취소/만료 원본 job을 best-effort 취소
  - PostgreSQL `SKIP LOCKED` lease worker, 최신 한 대 고정·token 재조회·무-fallback, sendEach payload, retry/jitter/TTL/영구 오류/30일 정리와 readiness 구현
  - Node 22 `firebase-admin 13.10.0` 고정, push worker 실행 명령·DB pool 2·credential 경로·독립 feature flag와 운영 문서/ADR-0022 추가
- **영향범위**: 알림 생성 transaction, 인증 logout, DB migration, 독립 worker 및 배포 구성. 기존 알림 조회 API와 인앱 원본 역할은 유지한다.
- **파일**: `migrations/add_push_notification_support.sql`, `src/models/{UserDevice,PushJob,PushDelivery}.ts`, `src/services/{deviceService,notificationService,firebasePushProvider}.ts`, `src/workers/pushWorker.ts`, `src/routes/deviceRoutes.ts`, `src/openapi/deviceOpenApi.json`, `test/push*.test.cjs`, `_docs/PUSH_NOTIFICATION_GUIDE.md`
- **테스트**:
  - `npm test`: 18 pass, 4 skip, 0 fail
  - 격리 PostgreSQL 16 `npm run test:push-integration`: 7 pass, 0 fail. migration 무-backfill/인덱스, 기기 멱등·target 재귀속, transaction rollback, 최신 기기·token refresh, 무-fallback, 동시 claim·lease 복구, 영구 오류/logout 검증
  - `xmllint --noout schema.drawio`, TypeScript build, `git diff --check` 통과
  - `npm audit`: high/critical 0, moderate 8. 모두 고정한 Firebase Admin의 간접 의존성이며 자동 해소는 14.2.0 major 변경을 요구하므로 ADR-0022 후속 검토로 기록
- **롤백**: `PUSH_JOB_ENQUEUE_ENABLED=false` → worker 중지 → 이전 API 이미지 복귀 순서로 수행하고 신규 테이블과 기록은 보존한다.
- **다음**: 환경별 Firebase/APNs credential과 실제 Stage 앱을 준비한 뒤 6개 알림, 최신 한 대 전환, 권한/환경/logout/stale job 시나리오를 실기기 E2E로 확인한다.

## 2026-08-01

### [DONE] 그룹 기능 원격 재현성 및 커밋 전 검증 정리

- **목적**: 그룹 P0/P1 서버 구현, PostgreSQL 16 검증 환경, OpenAPI와 프론트 연동 문서를 하나의 재현 가능한 커밋으로 정리해 `origin/develop` 반영을 준비
- **변경**:
  - staged/unstaged/untracked 변경 범위와 비밀값·로컬 산출물 포함 여부 감사
  - 비공개 실행 환경 Docker PostgreSQL 16 환경에 맞게 공유 환경변수 예시를 `DB_SSL=false`로 교정하고 백업 식별자는 실제 `pg_dump`/pgAdmin 백업 파일명을 사용하도록 명시
  - gitignore 대상인 migration 파일이 원격 체크아웃에 전부 없으면 정적 테스트를 명시적으로 skip하고 일부만 있으면 실패하도록 기준선 보정
  - 격리된 PostgreSQL 16·Redis 컨테이너에서 그룹 및 기존 캐시 통합 테스트를 실행하고 종료 후 검증 컨테이너 제거
- **영향범위**: 그룹 기능 전체 변경의 Git 이력과 커밋 전 검증. 실제 Stage/Center DB migration 또는 API 배포는 수행하지 않음
- **파일**: 이번 그룹 기능 관련 tracked 변경 전체. `migrations/`, `AGENTS.md`, draw.io와 `.vscode`는 기존 gitignore 정책에 따라 로컬 산출물로 유지
- **테스트**:
  - `npm test`: TypeScript build 성공, 13건 성공, 인프라/별도 저장소 3건 의도된 skip
  - `npm run test:group-integration`: PostgreSQL 16에서 8건 성공
  - `npm run test:integration`: PostgreSQL 16·Redis 7.4에서 기존 캐시 통합 23건 성공
  - migration 파일이 없는 원격 체크아웃 모사: 그룹 단위 테스트 7건 성공, migration 정적 테스트 2건 의도된 skip
  - `npm audit --audit-level=high`: high 이상 취약점 0건
- **롤백**: 커밋 후 문제가 발견되면 새 revert 커밋으로 되돌린다. 실제 DB는 이번 작업에서 변경하지 않음
- **다음**: 커밋과 `origin/develop` push 후 Stage DB 백업·migration·P0 이미지 배포를 별도 승인 절차로 수행

### [DONE] 프론트팀용 그룹 API 연동 가이드 작성

- **목적**: Flutter 프론트팀이 그룹 목록·상세·캘린더·초대·관리 화면을 실제 서버 API에 연결할 수 있도록 배포 단계, 인증, 요청/응답 DTO, 오류 처리와 화면별 호출 흐름을 하나의 전달 문서로 제공
- **변경**:
  - 실제 `groupRoutes`, `groupController`, `groupService`, 공통 타입과 OpenAPI를 기준으로 P0/P1 endpoint 계약 정리
  - Flutter 전용 DTO/상태 모델, `owner_user_id`·`calendar_access` 보존 규칙, 페이지네이션·날짜·색상·nullable 처리 기준 추가
  - 초대 수락/거절과 알림 카드의 즉시 갱신, 역할별 UI 노출 및 오류 코드별 UX 처리 기준 추가
  - 화면별 호출·갱신 흐름, Dio datasource 경계, 더미 제거 전 Stage 인수 테스트 체크리스트 추가
  - 서버 운영 가이드와 PROJECT_CONTEXT에 프론트 가이드 역할·의존성·사용 예를 연결하고 기존 Swagger 미구현 설명을 그룹 전용 OpenAPI 구현 상태로 교정
- **영향범위**: 문서만 변경하며 서버 API·DB 스키마·배포 동작에는 영향 없음
- **파일**: `_docs/GROUP_FRONTEND_API_GUIDE.md`, `_docs/GROUP_API_GUIDE.md`, `_docs/PROJECT_CONTEXT.md`, `_docs/WORKLOG.md`
- **문서 checksum (SHA-256)**: `_docs/GROUP_FRONTEND_API_GUIDE.md` `59ad882c09eaca6ea8b4f0dc69696afbf71a6edf73c02a8f695d2813e4bbef07`
- **테스트**:
  - `npm test`: TypeScript build 성공, 13건 성공, 인프라/별도 저장소 3건 의도된 skip
  - OpenAPI path 10개와 그룹 도메인 오류 코드 19개가 가이드에 모두 존재함을 자동 대조
  - JSON 예제 19개 파싱, Markdown fence 84개 균형, 참조 파일 8개 존재 확인
  - `git diff --check` 성공
- **롤백**: 신규 프론트 가이드와 기존 문서의 연결 항목 및 본 작업 일지 항목 제거
- **다음**: Stage Base URL·배포된 phase를 서버팀과 확정한 뒤 Flutter 더미 데이터를 API datasource로 교체

## 2026-07-29

### [DONE] pgAdmin용 Stage 그룹 단일 migration 쿼리 준비

- **목적**: psql meta-command를 사용할 수 없는 pgAdmin Query Tool에서 기존 Stage DB에 그룹 migration을 단일 SQL로 안전하게 적용
- **변경**:
  - `BEGIN/COMMIT`, transaction-local timeout/search path, 실행 context, preflight, public schema DDL, strict postflight를 한 파일에 결합
  - 파일 상단에서 실제 Stage DB 이름, 복원 가능한 백업 식별자, `APPLY_GROUP_FEATURE_TO_STAGE` 확인 문자열을 요구
  - PostgreSQL 16·primary/write 가능 상태·권한·기반 relation/컬럼·부분 적용·index 충돌을 DDL 전에 확인
  - transaction advisory lock 뒤 그룹 테이블 3개와 FK/CHECK/partial unique/index/COMMENT 생성
  - commit 전에 27개 컬럼, 20개 validated 제약, 11개 valid/ready index, partial unique 속성, COMMENT, 초기 데이터 0건 강제 판정
  - pgAdmin 실행 절차를 그룹 API/배포 가이드와 PROJECT_CONTEXT에 반영하고 정적 계약 테스트 추가
- **영향범위**: pgAdmin migration 산출물, 그룹 배포 문서와 정적 테스트. 실제 Stage DB에는 연결하거나 적용하지 않음.
- **파일**:
  - `migrations/pgadmin_stage_add_group_feature.sql`
  - `test/groupService.test.cjs`
  - `_docs/GROUP_API_GUIDE.md`, `_docs/DEPLOYMENT_GUIDE.md`, `_docs/PROJECT_CONTEXT.md`, `_docs/WORKLOG.md`
- **SQL checksum (SHA-256)**: `812866a06470a3c3d0d686836c874d87e8f80d229977dc726d30d15f39e1a936`
- **실제 PostgreSQL 16 검증**:
  - placeholder 원본 실행은 preflight에서 실패하고 연결 종료 후 영구 그룹 테이블 0개 확인
  - 세 설정값 입력 후 단일 실행에서 27개 컬럼, 20개 제약, 11개 index, 데이터 0건을 확인하고 commit 성공
  - 같은 SQL 재실행은 기존 그룹 relation을 감지해 DDL 전에 실패
  - 검증용 tmpfs PostgreSQL과 network 제거
- **테스트**: `npm test`, pgAdmin SQL 정적 계약, PostgreSQL 16 실제 apply/postflight/reapply 차단, `git diff --check`
- **롤백**: pgAdmin 전용 SQL과 문서·테스트 항목을 제거한다. 운영 장애 시에는 이전 API 이미지를 먼저 복원하고 그룹 테이블은 유지한다.
- **다음**: 실제 Stage DB 이름과 백업 식별자를 입력한 파일을 pgAdmin에서 전체 Execute(F5)하고 Data Output을 증거로 저장

### [DONE] 기존 Stage DB 그룹 migration 실행 쿼리 준비

- **목적**: 기존 Stage PostgreSQL에 그룹 스키마를 안전하게 선적용할 수 있도록 대상 DB 확인, 의존 객체·부분 적용 감사, 실제 apply, 강제 postflight 검증을 분리한 실행 쿼리를 마련
- **변경**:
  - `stage_group_feature_preflight.sql`: 실제 DB 이름, PostgreSQL 16, primary/write 가능 상태, schema/table 권한, `pgcrypto`, 그룹 API 기반 relation·컬럼, 부분 적용 relation과 index 이름 충돌을 read-only 감사
  - `stage_apply_group_feature.sql`: 명시적 승인, 복원 가능한 백업 식별자, 승인된 DDL checksum, advisory lock, 5초 DDL lock timeout과 `search_path=public,pg_catalog`을 강제하고 기존 `add_group_feature.sql`을 정본으로 호출
  - `stage_group_feature_postflight.sql`: 27개 컬럼, 20개 validated 제약, 11개 valid/ready index, partial/unique 속성, 필수 COMMENT와 API 배포 전 초기 데이터 0건을 예외 기반으로 판정
  - PostgreSQL 16 `psql`이 `\quit 3` 인자를 무시하는 사실을 실제 실행에서 확인해 신규 guard와 기존 rollback guard를 `RAISE EXCEPTION + ON_ERROR_STOP`으로 변경
  - 그룹 API/배포 가이드와 PROJECT_CONTEXT에 Stage 실행 명령, 실패 조건, 신규 파일 역할·의존성·사용 예 반영
  - Stage wrapper 정적 계약 테스트 추가
- **영향범위**: migration 실행 보조 SQL, rollback 승인 실패의 종료 코드, 그룹 배포 문서와 정적 테스트. 실제 Stage DB에는 연결하거나 적용하지 않음.
- **파일**:
  - `migrations/stage_group_feature_preflight.sql`
  - `migrations/stage_apply_group_feature.sql`
  - `migrations/stage_group_feature_postflight.sql`
  - `migrations/rollback_group_feature.sql`
  - `test/groupService.test.cjs`
  - `_docs/GROUP_API_GUIDE.md`, `_docs/DEPLOYMENT_GUIDE.md`, `_docs/PROJECT_CONTEXT.md`, `_docs/WORKLOG.md`
- **SQL checksum (SHA-256)**:
  - `add_group_feature.sql`: `0f5e86cbd607257d23a91581f8abc20a77390ff7273c9a3d96df4a4f7046f92a`
  - `rollback_group_feature.sql`: `42887d46435d8ff00b5f82af202712c8b41c9f9d8cbd1f1a741a5fc52fb5043a`
  - `stage_group_feature_preflight.sql`: `0e27ecd6e753042d1185f3dfd4aa6a91053095057fbc13513d15ceff9608df20`
  - `stage_apply_group_feature.sql`: `f94dfab277d4e9a392176a4741fcd2cac7c871269d24da0bbd783d9a2969aa74`
  - `stage_group_feature_postflight.sql`: `762bea586ac187ae5b6eb1b2a36783c0ee6a719f5dd11192fdd0c7d784fe7778`
- **실제 PostgreSQL 16 검증**:
  - 승인 누락, 잘못된 `expected_database`, 기존 그룹 테이블 재적용을 각각 DDL 전에 종료 코드 3으로 차단
  - read-only preflight 단독 성공 및 정상 wrapper의 preflight → apply → strict postflight 성공
  - 초기 `search_path=pg_catalog` 연결에서도 public에 테이블 생성, 27개 컬럼·20개 제약·11개 index·COMMENT·데이터 0건 확인
  - rollback 승인 누락이 종료 코드 3을 반환하고 기존 그룹 테이블을 유지함을 확인
  - 검증용 tmpfs PostgreSQL 컨테이너와 network 제거
- **테스트**:
  - `npm test`: 13건 성공, 인프라/별도 저장소 3건 의도된 skip
  - `npm run test:group-integration`: migration apply/rollback/reapply 포함 8건 성공
  - `git diff --check` 성공
- **롤백**: 신규 Stage SQL 3개와 문서·정적 테스트를 제거하고 rollback guard를 이전 형태로 복원한다. 운영 장애 시에는 SQL rollback이 아니라 이전 API 이미지를 먼저 복원하고 그룹 테이블은 유지한다.
- **다음**: Stage 백업 식별자와 실제 DB 이름을 확인한 뒤 read-only preflight 결과를 먼저 검토하고, 별도 승인 후 wrapper를 1회 수동 실행

### [DONE] 그룹 실제 동작 검증 체크리스트 및 디버깅 준비

- **목적**: 그룹 기능을 문서·정적 테스트 수준이 아니라 실제 PostgreSQL/Express 런타임과 디버거에서 재현·검증할 수 있는 기준과 안전한 실행 환경을 마련
- **변경**:
  - migration, P0/P1 API, transaction·잠금 경쟁, 공개 ACL·날짜 경계·3-query aggregate, 알림·OpenAPI·로그·롤백을 Local/Stage 증거로 판정하는 실제 동작 체크리스트 추가
  - PostgreSQL 16을 `127.0.0.1:55432`와 tmpfs로만 실행하는 그룹 디버그 Compose와 up/down npm script 추가
  - 그룹 integration은 명시적 reset 승인, 고정 host·port·DB·user가 모두 일치할 때만 파괴적 fixture에 진입하도록 보호
  - fixture setup 실패 시 생성되지 않은 HTTP server를 닫아 2차 오류가 발생하지 않도록 teardown 보정
  - VS Code/DebugMCP에 build source map 기반 `Debug group integration (isolated PostgreSQL 16)` 구성과 D1~D5 line-content/locals/watch 시나리오 추가
  - PROJECT_CONTEXT와 그룹 API 가이드에 신규 파일 역할·의존성·실행·정리 순서 반영
- **영향범위**: 그룹 검증 문서, 로컬 디버그 PostgreSQL, 그룹 integration 실행 안전장치. 그룹 공개 API와 운영 DB 스키마 동작은 변경하지 않음.
- **파일**:
  - `_docs/GROUP_RUNTIME_VERIFICATION_CHECKLIST.md`
  - `test/fixtures/groupDebug.compose.yml`
  - `test/groupIntegration.test.cjs`
  - `package.json`
  - `.vscode/launch.json`(gitignore 대상 로컬 디버그 설정)
  - `_docs/PROJECT_CONTEXT.md`, `_docs/GROUP_API_GUIDE.md`, `_docs/WORKLOG.md`
- **검증 산출물 checksum (SHA-256)**:
  - `_docs/GROUP_RUNTIME_VERIFICATION_CHECKLIST.md`: `60397230757b83eaf7c0fd0ecef81c87c8ba4a57078e5910ac7483c910aea5f0`
  - `test/fixtures/groupDebug.compose.yml`: `43c0e68755e6562d706868530b6be1223aeaa307e7393510083c69d2d903586a`
  - `.vscode/launch.json`: `8a684c381cde58a8d3ec902ae8e23ec98bb2d4dd00d63e16d206a07d83af6ccc`
- **실제 동작 확인**:
  - reset 승인 누락과 DB 이름 불일치에서 각각 DB module import·연결 전에 명시적 실패 확인
  - DB 식별값 `shift_calendar_group_debug/group_debug`, PostgreSQL `16.14`, publish `127.0.0.1:55432` 확인
  - DebugMCP가 `src/services/groupService.ts:739`에 source-map breakpoint로 도달해 `Atomic Failure`와 `Ward Team` 입력의 actor, creator/final timezone, invitee locals 확인
  - 중단점 2개 제거, 디버그 세션 정상 종료, 종료 후 통합 테스트 재통과 및 tmpfs 컨테이너·전용 network 제거
- **테스트**:
  - `npm test`: 12건 성공, 인프라/별도 저장소 3건 의도된 skip
  - `npm run test:group-integration`: 디버깅 전·후 각 8건 전부 성공
  - launch JSON parse, Compose config, TypeScript build, `git diff --check` 성공
- **롤백**: 신규 체크리스트·Compose 파일·npm script·launch 구성을 제거하고 integration guard/teardown을 이전 상태로 복원한다. DB는 `npm run debug:group-db:down`으로 제거한다.
- **다음**: 체크리스트 D2~D5에 따라 초대 수락 lock 경쟁, ACL query 결과, 소유권 이전, 그룹 삭제 transaction을 DebugMCP로 각각 추적하고 Stage P0 실제 요청·20명/100일 측정 증거를 기록

### [DONE] 그룹 기능 DB Migration 및 P0/P1 서버 API 구현

- **목적**: Flutter 그룹 목록·상세·캘린더 화면의 더미 데이터를 제거하고, 기존 친구 공개 규칙을 재사용하는 그룹 관리·초대·캘린더 API를 단계 배포 가능한 형태로 제공
- **변경**:
  - `groups`, `group_members`, `group_invitations` expand migration에 부분 적용 preflight, FK/CHECK/partial unique/index/COMMENT와 postflight 감사를 추가하고 명시적 데이터 폐기 승인 rollback SQL 작성
  - Group/GroupMember/GroupInvitation 모델, 공통 DTO·캘린더 직렬화 유틸, 기존 Controller–Service–Model 구조의 P0 7개 및 P1 관리 endpoint 구현
  - 그룹 row 선잠금, 동시 초대 수락, 20명 제한, 만료·재초대, soft-delete 재가입, 역할·소유권 이전·삭제 transaction invariant 적용
  - friendship·소유자→조회자 `can_view`와 기존 visibility view를 재사용하고 멤버/근무/이벤트 최대 3-query aggregate 구현
  - 기존 notifications의 그룹 초대·수락·거절·취소·만료 terminal 상태, 그룹 전용 개인정보 비기록 구조화 로그 추가
  - `API_DOCS_ENABLED=true`에서 그룹 OpenAPI 3.0.3 JSON과 Swagger UI를 노출하고 high 취약점이 생기지 않도록 dependency 잠금 갱신
  - 배포 파일이 별도 저장소로 모두 이동한 경우 정적 테스트를 명시적으로 skip하고 일부만 존재하면 실패하도록 기준선 보정
  - ADR-0021, PROJECT_CONTEXT, 그룹 API/배포 가이드, 최종 DDL, AGENTS DDL, schema/visibility draw.io 동기화
- **영향범위**: PostgreSQL 스키마, Express 그룹 API, 알림, 환경변수, API 문서, 테스트·운영 문서
- **파일**:
  - DB/모델: `migrations/add_group_feature.sql`, `migrations/rollback_group_feature.sql`, `migrations/final_schema.sql`, `src/models/Group.ts`, `src/models/GroupMember.ts`, `src/models/GroupInvitation.ts`
  - API: `src/types/group.ts`, `src/utils/calendarSerialization.ts`, `src/services/groupService.ts`, `src/controllers/groupController.ts`, `src/routes/groupRoutes.ts`, `src/openapi.ts`, `src/openapi/groupOpenApi.json`
  - 테스트: `test/groupService.test.cjs`, `test/groupIntegration.test.cjs`, `test/fixtures/groupIntegrationBaseSchema.sql`, `test/deploymentCacheRollout.test.cjs`
  - 문서/설정: `.env.example`, `_docs/GROUP_API_GUIDE.md`, `_docs/PROJECT_CONTEXT.md`, `_docs/DECISIONS.md`, `_docs/DEPLOYMENT_GUIDE.md`, `AGENTS.md`, `schema.drawio`, `visibility_flow.drawio`
- **운영 로컬 산출물 checksum (SHA-256)**:
  - `migrations/add_group_feature.sql`: `0f5e86cbd607257d23a91581f8abc20a77390ff7273c9a3d96df4a4f7046f92a`
  - `migrations/rollback_group_feature.sql`: `42887d46435d8ff00b5f82af202712c8b41c9f9d8cbd1f1a741a5fc52fb5043a`
  - `migrations/final_schema.sql`: `589ab0e967340aec161f2cecd0007bcffd50b9d6912b2d18d0c4565256e9a083`
  - `AGENTS.md`: `bdb3e02b572ffaaf6920d1888af0808435610204937cf488ae55e2fd41677fd3`
  - `schema.drawio`: `968b25cc7f3f53cde6b8dbbc296f8bb917333a5f45b884baa061a6c4cc520afb`
  - `visibility_flow.drawio`: `4ae55697affc7f87dfe5397bf19bffcf90417e3c78f09429a739f9b34e301561`
- **적용 대상/결과**: 실제 Stage/Center DB에는 적용하지 않음. 폐기 가능한 로컬 PostgreSQL 16 컨테이너에 expand apply → 기존 객체 preflight 중단 → rollback → reapply와 `final_schema.sql` 전체 적용을 확인한 뒤 컨테이너·임시 데이터를 삭제
- **테스트**:
  - `npm test`: build 성공, 그룹/캐시 단위 12건 성공, 격리 인프라 진입점 2건과 별도 배포 저장소 정적 테스트 1건은 의도대로 skip
  - PostgreSQL 16 `npm run test:group-integration`: migration, 원자성, partial unique, 동시 수락, 제한·만료, P1 관리, OpenAPI/인증/권한/개인정보 계약, 20명·100일·timezone 경계·soft-delete·3-query 공개 회귀 8건 성공
  - PostgreSQL 16/Redis 7.4 `npm run test:integration`: 기존 월 캐시·Outbox 회귀 23건 성공
  - `npm audit --audit-level=high`: 취약점 0건
  - OpenAPI JSON parse, draw.io 2개 XML parse, `git diff --check` 성공
- **롤백**: 이전 API 이미지를 먼저 복원하고 신규 그룹 테이블은 유지한다. 그룹 데이터 폐기가 별도 승인된 경우에만 백업·명시적 확인 후 rollback SQL을 실행
- **다음**: Stage DB 백업 → checksum 대조 → migration preflight/apply/postflight → P0 이미지 배포와 Swagger·20명/100일 측정 → Flutter 계약 확인 → P1/Center 배포

## 2026-07-23

### [DONE] 공유 Redis 월별 근무표 캐시 전략 FigJam 기록

- **목적**: 본인·친구 캘린더 조회가 동일한 사용자·월 snapshot을 사용하는 흐름과 쓰기·Outbox 무효화 정합성을 한눈에 확인할 수 있도록 시각화
- **변경**:
  - `근무표 캐시 조회 전략`: 인증·날짜 validation, 친구 권한 DB 검사, 월 분할, Redis hit/miss·stampede lock·DB fallback, revision fence, 개인 일정 비캐시, ETag 범위 시각화
  - `근무표 캐시 쓰기 및 무효화 전략`: 근무표·근무 타입 변경 월 결정, 원본·revision·Outbox 단일 transaction, commit 후 즉시 무효화, worker claim·재시도·회수·정리 시각화
  - `PROJECT_CONTEXT.md`에 [ShiftMate 근무표 캐시 전략 FigJam](https://www.figma.com/board/7U2SsaPGC6I670W7DQnEP1) 정본 링크 추가
- **영향범위**: Figma 외부 문서와 프로젝트 문서 링크만 변경하며 API·DB·Redis 동작에는 영향 없음
- **파일**: Figma FigJam, `_docs/PROJECT_CONTEXT.md`, `_docs/WORKLOG.md`
- **테스트**: Figma API에서 첫 다이어그램 생성과 같은 파일의 두 번째 다이어그램 추가 성공, 흐름을 현재 코드·ADR-0020·프로젝트 컨텍스트와 대조, `git diff --check` 확인
- **롤백**: 생성한 FigJam 파일을 삭제하고 `PROJECT_CONTEXT.md` 링크 및 이 작업 일지 항목을 제거

### [DONE] 월별 근무표 캐시 운영 확인·Stage 로컬 디버깅 문서 보강

- **목적**: 인증 실패 요청의 캐시 미생성, 본인·친구 조회의 동일 월 key 공유, 로컬 API의 Stage 자원 연결 시 Outbox worker 위험을 운영자가 오해하지 않도록 확인 절차와 안전 경계를 문서화
- **변경**:
  - `PROJECT_CONTEXT.md`에 캐시 적용 API, 소유자·월 key 공유, events 비캐시, `401`/`400` 미생성, `DBSIZE` 해석 계약 추가
  - Stage PostgreSQL·Redis를 SSH tunnel로 사용하는 로컬 API는 별도 prefix와 읽기 전용 DB 계정을 사용하고 local worker를 실행하지 않는 안전 경계 추가
  - `DEPLOYMENT_GUIDE.md`에 Redis/cache 환경변수, readiness 상태, 인증 조회·snapshot·Outbox 검증 및 장애 확인 절차 추가
- **영향범위**: 문서만 변경하며 API·DB·Redis·배포 동작에는 영향 없음
- **파일**: `_docs/PROJECT_CONTEXT.md`, `_docs/DEPLOYMENT_GUIDE.md`, `_docs/WORKLOG.md`
- **테스트**: Markdown fence 균형, 캐시 key·라우트·환경변수·worker 실행 명령을 현재 코드와 대조, `git diff --check` 성공
- **롤백**: 이번 문서 섹션과 작업 일지 항목만 제거

## 2026-07-22

### [DONE] 공유 Redis 캐시 완료 감사 및 경쟁 조건 검증 보강

- **목적**: 승인된 구현 계획의 각 요구사항을 현재 코드와 직접 대응시키고, 기존 테스트가 간접적으로만 검증한 다월/트랜잭션/권한/동시 worker 경로를 재현해 완료 근거 강화
- **변경**:
  - Redis Lua read/write/invalidate에서 손상된 snapshot revision과 비숫자 fence를 안전하게 거부·복구
  - Sequelize `readOnly`가 실제 PostgreSQL 쓰기를 막지 않는 동작을 확인하고 월 DB 로드에 `SET TRANSACTION READ ONLY`를 명시해 `REPEATABLE READ`와 함께 적용
  - 다월 병합·기간 필터, 공통 calendar range/day cache hit, 단건/배치 rollback, 자정 넘김, stampede lock, 실제 read/write 경합, 친구 삭제, ETag, Redis 복구, worker 동시 claim·60초 재시도·7일 정리 테스트 추가
  - 배포 순서·통합 rollback 정적 테스트를 추가하고 API 전환 판단을 PostgreSQL readiness로 변경
  - 1회 bootstrap은 기존 이미지에 없는 worker를 시작하지 않고, 첫 캐시 코드 자동 배포부터 API와 같은 digest의 worker를 시작하도록 스크립트·가이드 정합성 교정
- **영향범위**: 월별 근무표 캐시와 Outbox worker의 경계 조건, API readiness 기반 배포 판단, CI 회귀 테스트와 운영 문서
- **파일**: `src/services/workShiftMonthCacheService.ts`, `test/cacheIntegration.test.cjs`, `test/deploymentCacheRollout.test.cjs`, `[private deployment file]`, `[private deployment file]`, `_docs/PROJECT_CONTEXT.md`, 루트/정본 배포 가이드
- **테스트**:
  - `npm test`: TypeScript build, 단위·배포 정적 테스트 9건 성공(통합 테스트 진입점 1건은 의도대로 skip)
  - 격리 PostgreSQL 16/Redis 7.4 `npm run test:integration`: 23건 전부 성공
  - expand migration은 soft delete 포함 월 백필과 재실행 멱등성을 확인했고, 최종 스키마 SQL 전체 적용 성공
  - Center Blue/Green Compose 9개 서비스 해석, 배포/bootstrap Bash 문법, workflow YAML, 루트/정본 가이드 byte 일치 성공
  - 최종 Docker image build와 worker PostgreSQL·Redis health 성공; API readiness는 Redis 정상 `ready`, Redis 장애 `degraded` 모두 PostgreSQL 기준 200 확인
  - `git diff --check` 성공
- **롤백**: 이번 감사의 Lua 방어·PostgreSQL read-only·readiness 변경과 추가 테스트/문서를 이전 상태로 복원. 기능 전체 롤백은 아래 캐시 구현 항목의 절차를 사용

### [DONE] 공유 Redis 기반 월별 근무표 캐시 구현

- **목적**: 다중 API 인스턴스에서 본인·친구의 월별 근무표 조회를 공유 Redis로 재사용하고, PostgreSQL Outbox로 변경 정합성을 보장해 반복 DB 조회 비용 절감
- **변경**:
  - `work_shift_month_states`, `work_shift_cache_outbox` expand migration과 기존 근무표 월별 revision 1 백필 추가
  - 월 snapshot/빈 달 캐시, 24시간 TTL+jitter, 5초 token lock, revision fence Lua, 손상 schema 제거, DB fallback 구현
  - 단건/수정/삭제/배치 근무표 변경과 근무 타입 표시값 변경을 업무 데이터·revision·Outbox 단일 transaction으로 통합
  - 본인/캘린더/친구 근무표 조회를 공통 월 캐시로 통합하고 친구 관계·`can_view`는 매 요청 DB 재검사
  - `GET /work-shifts` ETag/304와 CORS 노출, readiness `cache=ready|degraded|disabled` 추가
  - Outbox claim/월 병합/지수 재시도/stale claim 회수/7일 정리 worker 추가
  - Center 공유 Redis와 색상별 worker, Stage API/worker/Redis 설정, health 및 통합 rollback 배포 절차 반영
  - ADR-0020, 프로젝트 컨텍스트, 루트/정본 배포 가이드, 최종 DDL, `AGENTS.md`, 두 draw.io 동기화
- **영향범위**: 근무표/캘린더/친구 캘린더 조회, 근무표·근무 타입 쓰기, DB 스키마, 운영 환경변수, Center/Stage Compose와 CI/CD
- **파일**:
  - `src/config/redis.ts`, `src/services/workShiftMonthCacheService.ts`, `src/services/workShiftCacheInvalidationService.ts`
  - `src/workers/workShiftCacheWorker.ts`, `src/models/WorkShiftMonthState.ts`, `src/models/WorkShiftCacheOutbox.ts`
  - `migrations/add_work_shift_month_cache_support.sql`, `migrations/final_schema.sql`, `AGENTS.md`, `schema.drawio`, `visibility_flow.drawio`
  - `[private deployment file]`, `[private deployment file]`, `[private deployment file]`, `[private workflow]`
  - `test/workShiftMonthCacheService.test.cjs`, `test/cacheIntegration.test.cjs`, `test/deploymentCacheRollout.test.cjs`, `test/fixtures/cacheIntegrationSchema.sql`
- **테스트**:
  - `npm test`: TypeScript build와 단위·배포 정적 테스트 9건 성공
  - 격리 PostgreSQL 16/Redis 7.4 `npm run test:integration`: cache hit, 다월/read-only transaction/경합/권한/ETag/fallback/worker 포함 23건 성공
  - 정본 schema 적용 및 expand migration 2회 연속 실행 성공; 실제 운영 DB에는 적용하지 않음
  - 최종 Docker image build 성공, 캐시 flag `false`/`true` 양쪽 worker PostgreSQL·Redis health 성공
  - Blue/Green Compose 양 profile 9개 서비스 config, Bash 문법, workflow YAML, draw.io XML, 가이드 일치, Markdown fence, `git diff --check` 성공
  - `npm audit --audit-level=high`: 취약점 0건
- **롤백**: `WORK_SHIFT_CACHE_ENABLED=false`로 API/worker 재생성 → worker 중지 → 이전 API image 배포 → 환경별 Redis namespace 폐기. 신규 DB 테이블은 이전 서버와 충돌하지 않으므로 유지하고 백업·별도 승인 후에만 삭제
- **다음**: DB 백업 후 expand migration 적용 → Redis/worker 준비 → 캐시 비활성 이미지 배포 → Stage 활성화/관찰 → Center 활성화 순서로 운영 rollout

### [DONE] Runner sudoers·Compose profile 검증 교정

- **목적**: 비공개 실행 환경 sudo가 인자 wildcard/정규식을 지원하지 않는 환경에서도 Runner가 검증된 배포 스크립트만 호출하게 하고, profile 기반 Center 서비스 6개를 문서 명령으로 정확히 검증
- **변경**:
  - sudoers 원본에서 지원되지 않는 인자 wildcard를 제거하고 root 소유 배포 스크립트의 엄격한 인자 검증을 보안 경계로 명시
  - Center Compose 검증·장애 로그 명령에 `blue`, `green` profile 추가
  - 루트/정본 가이드, 프로젝트 컨텍스트, ADR-0019 동기화
- **영향범위**: 비공개 runner sudo 권한 설치 및 Center Compose 운영 검증
- **테스트**:
  - 로컬 `visudo -cf [private deployment file]` 파싱 성공
  - `--profile blue --profile green config --services`에서 Center 서비스 6개 모두 확인
  - 배포·bootstrap Bash 문법 및 workflow·Compose YAML 파싱 성공
  - `DEPLOY_README.md`와 정본 가이드 내용 일치, Markdown code fence 80개 균형 확인
  - wildcard 레거시 규칙 제거와 대상 파일 `git diff --check` 통과
- **파일**:
  - `[private deployment file]`
  - `DEPLOY_README.md`
  - `[private deployment guide]`
  - `_docs/PROJECT_CONTEXT.md`
  - `_docs/DECISIONS.md`
  - `_docs/WORKLOG.md`
- **롤백**: sudoers와 가이드·설계 문서를 이전 커밋 상태로 복원

### [DONE] 루트 배포 가이드 최신화

- **목적**: 오래된 `DEPLOY_README.md`를 현재 Stage 1개·Center 3개 동일 이미지 자동 배포 흐름과 배포 전용 저장소 기준으로 교정
- **변경**:
  - 배포 저장소, 비공개 실행 환경 파일 설치, Stage 설정, Center·Stage Nginx upstream, 첫 배포·롤백·장애 대응 절차를 정본 가이드와 동기화
  - `PROJECT_CONTEXT.md`에 루트 배포 가이드의 역할·의존성·사용 예 기록
- **영향범위**: 비공개 실행 환경 CI/CD 작업자가 실행하는 배포 준비 및 검증 명령
- **테스트**:
  - `cmp DEPLOY_README.md _docs/CI_CD_DEPLOYMENT_GUIDE.md` 내용 일치 확인
  - 잘못된 `git push origin main`과 애플리케이션 저장소 Runner URL 제거 확인
  - Stage 설정 예시, Center·Stage upstream, 배포 전용 저장소 및 총 4개 API 컨테이너 검증 절차 포함 확인
  - Markdown 코드 fence 78개가 짝수로 닫히고 대상 파일 `git diff --check` 통과
- **파일**:
  - `DEPLOY_README.md`
  - `[private deployment guide]`
  - `_docs/PROJECT_CONTEXT.md`
  - `_docs/WORKLOG.md`
- **롤백**: `DEPLOY_README.md`와 관련 문서 변경을 이전 내용으로 복원

## 2026-07-21

### [DONE] Stage·Center 동일 이미지 통합 자동 배포

- **목적**: GitHub Actions가 한 번 빌드한 불변 GHCR digest를 Stage 1개와 Center 3개에 순차 적용하고 실패 시 두 환경을 이전 상태로 함께 복원
- **변경**:
  - 기존 Stage Compose와 애플리케이션 `.env`를 보존하면서 지정 서비스의 image만 덮어쓰는 root 관리 `compose.deploy.yaml` 생성 기능 추가
  - 실제 Stage Compose 서비스명과 외부 health URL을 비공개 실행 환경에서 확정하도록 `[private deployment config]` 추가 및 `root:root 600` 검증 적용
  - 배포 스크립트에 Stage 선배포, 3201 내부 health, Center Blue/Green 연속 배포, 양쪽 외부 health, 통합 rollback 추가
  - 부분적인 `docker compose up` 실패도 복구하도록 Stage·Center 변경 플래그를 실행 전에 설정
  - 배포·롤백 workflow timeout과 표시 문구, 비공개 실행 환경 설치·검증·복구 가이드, 프로젝트 컨텍스트와 ADR-0019 갱신
- **영향범위**:
  - Stage 3201 컨테이너 재생성
  - Center Blue/Green 3개 전환
  - 운영 및 Stage rollback
- **테스트**:
  - `bash -n [private deployment file]`, `bash -n [private deployment file]` 성공
  - Ruby YAML parser로 배포·롤백 workflow와 운영 Compose 파싱 성공
  - `npm run build` TypeScript 컴파일 성공
  - `--profile blue --profile green`을 명시한 `docker compose config --quiet`, `config --services`로 Center 6개 서비스 구성 검증 성공
  - 임시 Stage Compose와 생성형 override 병합 후 최종 image가 지정 GHCR digest인지 확인
  - Stage/Center 부분 기동, Nginx 전환, 외부 health 실패별 복원 플래그와 실행 순서 정적 검증
- **파일**:
  - `[private workflow]`
  - `[private workflow]`
  - `[private deployment file]`
  - `[private deployment file]`
  - `[private deployment guide]`
  - `_docs/PROJECT_CONTEXT.md`
  - `_docs/DECISIONS.md`
  - `_docs/WORKLOG.md`
- **롤백**:
  - 통합 배포 스크립트와 Stage 설정을 이전 커밋으로 복원하고 생성된 Stage override 제거 후 기존 Compose 이미지로 재생성
- **다음**:
  - 비공개 실행 환경에서 Stage 실제 Compose 서비스명과 HTTPS health URL을 확인해 `[private deployment path]`를 설정한 뒤 첫 workflow를 수동 실행

### [DONE] Center·Stage Nginx upstream 이름 분리

- **목적**: 운영 Center Blue/Green과 고정 Stage 프록시가 각각 `[private upstream]`, `[private upstream]`를 사용하도록 Nginx upstream 이름을 명시적으로 분리
- **변경**:
  - Center Blue/Green 정적 snippet과 bootstrap/deploy 동적 렌더링을 `[private upstream]`로 통일
  - 기존 Stage 3201을 `[private upstream]`로 제공하는 고정 `shiftmate-stage-upstream.conf` 추가
  - 비공개 실행 환경에서 Center active snippet과 Stage fixed snippet을 각각 설치·include하고 용도별 `proxy_pass`를 사용하는 절차 추가
  - PROJECT_CONTEXT의 파일 역할·의존성과 ADR-0019의 Nginx 라우팅 계약 갱신
- **영향범위**:
  - Nginx Center/Stage upstream 정의
  - 최초 bootstrap 및 이후 Blue/Green 배포·롤백
- **테스트**:
  - `bash -n [private deployment file]`, `bash -n [private deployment file]` 성공
  - 배포 파일에서 레거시 `shiftmate_api_cluster`가 제거되고 Center/Stage 이름만 생성되는 것을 검색으로 확인
  - `nginx:latest`에서 Blue+Stage, Green+Stage snippet 조합 각각 `nginx -t` 성공
- **파일**:
  - `[private deployment file]`
  - `[private deployment file]`
  - `[private deployment file]`
  - `[private deployment file]`
  - `[private deployment file]`
  - `[private deployment guide]`
  - `_docs/PROJECT_CONTEXT.md`
  - `_docs/DECISIONS.md`
  - `_docs/WORKLOG.md`
- **롤백**:
  - Stage snippet/include를 제거하고 Center upstream 이름과 proxy_pass를 변경 전 이름으로 복원
- **다음**:
  - 비공개 실행 환경 실제 Nginx 설정에서 Center/Stage server block의 `proxy_pass`를 확인한 뒤 가이드 순서로 두 snippet 설치 및 `nginx -t` 수행

### [DONE] 배포 자동화 전용 저장소 분리

- **목적**: GitHub Actions 및 비공개 실행 환경 Blue/Green 배포 파일을 애플리케이션 저장소와 분리하여 `[private deployment repository]`의 `main` 브랜치에서 관리
- **변경**:
  - 비공개 배포 번들의 workflow, Compose, proxy, 서버 스크립트를 별도 비공개 저장소 구조로 이전
  - 번들 README를 `[private deployment guide]`로 이전하고 배포 전용 저장소·원격 기준으로 수정
  - `.dockerignore`에 `.github`, `deploy`를 추가해 운영 이미지 빌드 컨텍스트에서 자동화 파일 제외
  - 존재하지 않는 `actions/checkout@v7`, `actions/setup-node@v7`을 공식 현재 major인 `@v6`으로 수정
  - `PROJECT_CONTEXT.md`에 운영 CI/CD 파일 역할·의존성·사용 예를 추가하고 ADR-0019에 별도 배포 저장소와 Blue/Green 정책 기록
  - 이전 완료 후 `shiftmate-cicd-bundle/` 디렉터리 제거
- **영향범위**:
  - GitHub Actions 배포·롤백
  - GHCR 이미지 빌드 및 비공개 실행 환경 Blue/Green 배포
  - 배포 자동화 문서
- **파일**:
  - `.dockerignore`
  - `[private workflow]`
  - `[private workflow]`
  - `[private deployment file]`
  - `[private deployment file]`
  - `[private deployment file]`
  - `[private deployment file]`
  - `[private deployment file]`
  - `[private deployment file]`
  - `[private deployment file]`
  - `[private deployment guide]`
  - `_docs/PROJECT_CONTEXT.md`
  - `_docs/DECISIONS.md`
  - `_docs/WORKLOG.md`
- **테스트**:
  - 원격 `[private deployment branch]`이 작업 전 `791498a7af689a6275846b0f1e5fd5ad9ce4320d`임을 확인
  - 공개 GitHub API가 배포 저장소에 404를 반환하고 인증된 `git ls-remote`는 성공하여 Private 원격 접근 상태 확인
  - GitHub 공식 Action 저장소 기준 `actions/checkout@v6`, `actions/setup-node@v6`, `docker/login-action@v4`, `docker/setup-buildx-action@v4`, `docker/build-push-action@v7` 유효성 확인
  - `npm run build` 성공
  - GitHub Actions 2개와 Compose YAML 파싱 성공
  - `bash -n [private deployment file]`, `bash -n [private deployment file]` 성공
  - `docker compose ... config --quiet` 성공
  - 배포 스크립트 실행 권한과 `shiftmate-cicd-bundle/` 제거 확인
- **롤백**:
  - `[private deployment branch]`을 이번 배포 자동화 커밋의 부모로 되돌리고 필요 시 제거한 번들 구조로 파일 복원
- **다음**:
  - GitHub 저장소에서 Private 여부, GHCR Actions access, private runner label을 확인하고 가이드에 따라 최초 bootstrap 수행

## 2026-07-20

### [DONE] 프론트팀용 근무 타입 색상 메타데이터 API 가이드 작성

- **목적**: Flutter 프론트팀이 신규 `base_color`, `color_intensity` 계약을 정확히 연동할 수 있는 요청/응답·호환·오류 처리 가이드 제공
- **변경**:
  - 색상 필드 역할, 흰색 기준 농도 계산식, 인증·응답 계약 문서화
  - 조회·생성·수정 요청/응답 예시와 수정 조합별 서버 동작 정리
  - 레거시 데이터 fallback 및 구버전 `color` 단독 요청 호환 정책 명시
  - 오류 코드별 Flutter 처리 기준과 실제 프론트 영향 파일·구현 예시 추가
  - DB expand migration 선적용을 포함한 배포·연동 체크리스트 제공
- **영향범위**:
  - `GET/POST /api/v1/shift-types`
  - `PUT /api/v1/shift-types/:shift_type_id`
  - Flutter 근무 타입 API 모델·요청 모델·색상 선택 상태
- **파일**:
  - `_docs/SHIFT_TYPE_COLOR_API_GUIDE.md`
  - `_docs/PROJECT_CONTEXT.md`
  - `_docs/WORKLOG.md`
- **테스트**:
  - 서버 route/controller/service/model 구현과 필드·검증·오류 코드 직접 대조
  - 현재 Flutter 모델·서비스·색상 선택 화면과 영향 범위 직접 대조
  - 가이드 내 JSON 코드 블록 9개 파싱 성공
  - `npm run build` 성공
  - `git diff --check` 성공
- **롤백**: 신규 가이드와 관련 문서 항목 제거
- **다음**:
  - 서버 DB에 `add_shift_type_color_metadata.sql` 적용 후 API 계약 확인
  - 프론트에서 기준 색상·농도 상태 보존 및 요청 모델 반영
  - Flutter 모델·서비스·위젯 테스트에 신규/레거시 응답 사례 추가

### [DONE] 색상 메타데이터 배포 후 캘린더 API 500 원인 확인

- **목적**: `GET /shift-types`, `GET /calendar/range`에서 발생한 `SequelizeDatabaseError`의 실제 DB 원인을 확인
- **변경**:
  - DebugMCP 중단점과 디버그 세션 상태 확인 후 정리
  - 현재 `.env`가 연결한 `shift_calendar.public.shift_types` 컬럼과 제약을 읽기 전용 조회
  - 누락 컬럼 직접 SELECT로 PostgreSQL 오류 코드 확인
- **영향범위**:
  - `GET /api/v1/shift-types`
  - `GET /api/v1/calendar/range`
  - PostgreSQL `shift_types`
- **파일**: `_docs/WORKLOG.md`
- **테스트**:
  - 실제 DB `shift_types`에 `base_color`, `color_intensity`가 없음을 확인
  - `SELECT base_color, color_intensity FROM shift_types`가 PostgreSQL `42703`, `column "base_color" does not exist`를 반환함을 확인
  - `GET /shift-types` 직접 조회와 `GET /calendar/range`의 `ShiftType` include 모두 Sequelize 기본 attribute 선택으로 신규 컬럼을 참조하는 코드 경로 확인
- **롤백**: 문서 항목만 되돌리기
- **다음**:
  - DB 백업 후 `migrations/add_shift_type_color_metadata.sql`을 먼저 수동 적용
  - 신규 서버 API 확인 후 `migrations/backfill_shift_type_color_metadata.sql` 적용

## 2026-07-19

### [DONE] 근무 타입 색상 메타데이터 서버 계약 및 DB 마이그레이션 추가

- **목적**: 근무 타입의 최종 색상뿐 아니라 기준 색상과 농도를 저장·복원할 수 있도록 서버 로직과 수동 PostgreSQL 마이그레이션을 추가
- **변경**:
  - `ShiftType` 모델에 nullable `base_color`와 기본값 100의 `color_intensity` 추가
  - 신규 기준 색상 `#FFRRGGBB`, 정수 농도 `0..100` route validation 및 안정적인 오류 코드 매핑
  - 불투명 흰색 기준 채널 혼합 계산과 생성/수정 공통 색상 메타데이터 해석 추가
  - 신규 메타데이터 요청은 최종 `color`를 서버에서 계산하고, 함께 전달된 값이 다르면 `COLOR_METADATA_MISMATCH`로 거절
  - 구버전 `color` 단독 쓰기와 레거시 조회는 `base_color=color`, `color_intensity=100`으로 처리
  - 기본 근무 템플릿 생성도 세 색상 값을 함께 저장
  - 운영 DB용 expand SQL과 backfill/constraint SQL을 분리해 추가
  - 최종 DDL, `AGENTS.md`, `schema.drawio`, 프로젝트 컨텍스트, ADR-0018 동기화
- **영향범위**:
  - `GET/POST /api/v1/shift-types`
  - `PUT /api/v1/shift-types/:shift_type_id`
  - PostgreSQL `shift_types`
- **파일**:
  - `src/models/ShiftType.ts`
  - `src/routes/calendarRoutes.ts`
  - `src/controllers/calendarController.ts`
  - `src/services/shiftTemplateService.ts`
  - `src/services/calendarService.ts`
  - `migrations/add_shift_type_color_metadata.sql`
  - `migrations/backfill_shift_type_color_metadata.sql`
  - `migrations/final_schema.sql`
  - `AGENTS.md`
  - `schema.drawio`
  - `_docs/PROJECT_CONTEXT.md`
  - `_docs/DECISIONS.md`
  - `_docs/WORKLOG.md`
- **테스트**:
  - `npm run build` 성공
  - 색상 계산 0%/50%/100% 예상값 확인
  - 색상 계산·메타데이터 해석 9개 사례 확인: 농도 0%/50%/100%, 신규 계산, 구버전 color 단독, null 삭제, 무변경, 부분 메타데이터, 최종값 불일치
  - `git diff --check` 성공
  - PostgreSQL 임시 테이블 SQL 검증을 시도했으나 로컬 `localhost:5432`가 실행 중이지 않아 `ECONNREFUSED`; 대상 DB에는 migration을 실행하지 않음
- **롤백**:
  - 서버/문서 변경을 이전 상태로 복원
  - 구버전 서버로 먼저 롤백한 뒤 SQL 파일의 rollback 구문으로 신규 CHECK 제약과 두 컬럼 제거
  - 컬럼 제거 전 기준 색상·농도 데이터 백업 필수
- **다음**:
  - 대상 DB 백업 및 Phase 0 감사 결과 기록
  - `add_shift_type_color_metadata.sql` 수동 적용 후 신규 서버 배포/API 검증
  - 모든 인스턴스 교체 확인 후 `backfill_shift_type_color_metadata.sql` 수동 적용 및 결과 기록

### [DONE] ts-node 개발 실행의 Express Request 타입 확장 로딩 수정

- **목적**: `npm run dev`에서 `src/types/express.d.ts`가 로드되지 않아 `request_id` 속성 컴파일이 실패하는 문제 해결
- **변경**:
  - `tsconfig.json`에 `ts-node.files=true`를 추가해 `include: ["src/**/*"]`의 ambient 선언 파일 로딩 활성화
  - 프로젝트 컨텍스트에 `express.d.ts`의 `request_id` 확장과 ts-node 설정 의존성 기록
- **영향범위**:
  - 로컬 개발 실행 및 디버거 기동
  - 운영 빌드/런타임 동작 변경 없음
- **파일**:
  - `tsconfig.json`
  - `_docs/PROJECT_CONTEXT.md`
  - `_docs/WORKLOG.md`
- **테스트**:
  - `npm run build` 성공
  - 기존과 동일한 `node --inspect -r ts-node/register src/index.ts` 컴파일에서 TS2339 미발생
  - 실제 `npm run dev` 디버거 기동 및 PostgreSQL 연결 성공
  - `PORT=13105`, `INSTANCE_NAME=ts-node-check`에서 `GET /health` 200 및 인스턴스 이름 확인
  - SIGINT 수신 후 HTTP 서버와 DB pool 정상 종료 확인
  - `git diff --check`, `git diff --cached --check` 성공
- **롤백**:
  - tsconfig의 ts-node 선언 파일 로딩 설정 제거

### [DONE] Intel N100용 Express Docker 이미지 구성 및 검증

- **목적**: TypeScript 빌드와 운영 의존성만 포함하는 `linux/amd64` 이미지를 만들고 비루트 실행, health check, graceful shutdown을 검증
- **변경**:
  - Node 22 Debian slim 멀티 스테이지 `Dockerfile` 추가
  - builder에서 TypeScript를 `dist/`로 컴파일하고 runtime에는 `npm ci --omit=dev` 결과와 `dist/`만 복사
  - runtime을 `USER node`, `CMD node dist/index.js`, `STOPSIGNAL SIGTERM`으로 구성
  - 루트 `/health`를 사용하는 Docker `HEALTHCHECK` 추가
  - `.dockerignore`에서 `.env*`, Git, `node_modules`, `dist`, migration, 문서/개발 자료 제외
  - 운영 의존성 감사에서 발견한 Axios/Express/Sequelize 등 취약 패키지를 호환 패치 버전으로 갱신
  - Sequelize 6 하위 `uuid`를 CommonJS `v1`/`v4` 호환 11.1.1로 override
  - Docker 빌드/로컬 실행/DB loopback 주의사항을 프로젝트 컨텍스트와 배포 가이드에 기록
  - ADR-0017에 이미지 기반·아키텍처·보안·종료 정책 기록
- **영향범위**:
  - Docker 이미지 빌드 및 컨테이너 실행
  - Node 런타임 의존성 버전과 lockfile
  - 애플리케이션 TypeScript 소스 동작은 변경하지 않음
- **파일**:
  - `Dockerfile`
  - `.dockerignore`
  - `package.json`
  - `package-lock.json`
  - `_docs/PROJECT_CONTEXT.md`
  - `_docs/DEPLOYMENT_GUIDE.md`
  - `_docs/DECISIONS.md`
  - `_docs/WORKLOG.md`
- **테스트**:
  - `npm run build` 성공
  - `npm audit` 및 `npm audit --omit=dev` 취약점 0건
  - `docker buildx build --check --platform linux/amd64 .` 경고 없음
  - `docker buildx build --platform linux/amd64 --load -t shiftmate-api:1.0.0 .` 성공
  - 최종 이미지 ID `sha256:2e8ce42e6e12958a10d704a8ec798c944b66d698c174e4aac63de9641e3ac9d8`
  - 이미지 플랫폼 `amd64/linux`, 크기 251,805,497 bytes
  - 이미지 설정 `User=node`, `WorkingDir=/app`, `Cmd=node dist/index.js`, `StopSignal=SIGTERM` 확인
  - 컨테이너 UID/GID `1000:1000`
  - `/app/dist/index.js` 존재, `/app/.env`·TypeScript·ts-node 미포함 확인
  - 최초 `.env` 실행은 `DB_HOST`가 loopback이라 DB 연결 거부됨을 확인
  - Docker Desktop 테스트에서 `DB_HOST=host.docker.internal` override 후 PostgreSQL 연결 성공
  - `GET /health` → `{"status":"ok","instance":"local-test"}`, Docker health `healthy`
  - `docker stop`의 SIGTERM 수신 후 HTTP 서버와 DB pool 정상 종료 확인
  - `--rm`으로 테스트 컨테이너 자동 삭제 및 호스트 3000 포트 해제 확인
  - `git diff --check`, `git diff --cached --check` 성공
- **롤백**:
  - `Dockerfile`, `.dockerignore` 제거
  - `package.json`, `package-lock.json`의 이번 의존성 패치와 uuid override를 이전 버전으로 복원
  - 이번 작업의 PROJECT_CONTEXT/DEPLOYMENT_GUIDE/DECISIONS/WORKLOG 변경 제거
- **다음**:
  - 비공개 실행 환경에서 `linux/amd64` 이미지를 로드하고 DB 주소/메모리 사용량 확인
  - 검증된 동일 이미지로 Express 컨테이너 3개 실행

### [DONE] Express 운영 보안·관측 기능 추가

- **목적**: 컨테이너별 식별 가능한 루트 health check와 외부 바인딩, 요청 제한, Request ID, 민감정보 안전 로그를 운영 기준으로 적용
- **변경**:
  - 루트 `GET /health`에서 `status=ok`, `instance=INSTANCE_NAME` 반환
  - Express listen 주소를 `0.0.0.0`으로 명시하고 시작 로그에 인스턴스 이름 포함
  - JSON/form 본문에 `REQUEST_BODY_LIMIT` 적용
  - 로그인/회원가입/카카오/네이버/Refresh Token 요청에 인스턴스별 IP rate limit 적용
  - `X-Request-ID` 검증·생성·응답 전파 및 모든 morgan access log 연결
  - 전역 오류 응답에 `request_id` 포함
  - 운영 5xx 응답의 내부 메시지와 stack 제거
  - 인증/캘린더/친구/스케줄 Controller와 OAuth/친구 서비스의 오류 객체 원문 로그를 `logError()`로 교체
  - `logError()`는 Axios config/request/response, 오류 message/stack 전체를 직렬화하지 않고 안전한 메타데이터만 기록
  - access log는 쿼리 문자열, 요청 본문, Authorization, referrer를 기록하지 않는 경로 기반 형식으로 제한
  - OAuth 성공 로그의 이메일을 `user_id`로 대체
  - 카카오 `redirect_uri`와 Refresh Token 요청에 route validation 추가
  - 인증 route의 express-validator 결과를 Controller 전에 차단하는 `validateRequestMiddleware` 추가
  - `.env.example`, 프로젝트 컨텍스트, 배포 가이드, ADR-0016에 운영 정책 반영
- **영향범위**:
  - 서버 기동과 health check
  - 인증 라우트
  - HTTP 요청/오류 로그
  - 공통 요청 body parsing
- **파일**:
  - `src/index.ts`
  - `src/config/environment.ts`
  - `src/routes/authRoutes.ts`
  - `src/middlewares/errorHandler.ts`
  - `src/middlewares/rateLimit.ts`
  - `src/middlewares/requestContext.ts`
  - `src/middlewares/validateRequest.ts`
  - `src/utils/logger.ts`
  - `src/types/express.d.ts`
  - `src/controllers/authController.ts`
  - `src/controllers/calendarController.ts`
  - `src/controllers/friendController.ts`
  - `src/controllers/scheduleController.ts`
  - `src/services/friendService.ts`
  - `src/services/kakaoService.ts`
  - `src/services/naverService.ts`
  - `.env.example`
  - `_docs/PROJECT_CONTEXT.md`
  - `_docs/DEPLOYMENT_GUIDE.md`
  - `_docs/DECISIONS.md`
  - `_docs/WORKLOG.md`
- **테스트**:
  - 최초 `npm run build`에서 morgan `IncomingMessage.request_id` 타입 오류 확인 후 Express `Request` cast로 수정
  - 수정 후 `npm run build` 성공
  - `git diff --check` 성공
  - `PORT=3000`, `INSTANCE_NAME=shiftmate-api-test` 운영 실행:
    - `GET /health` → 200, `{"status":"ok","instance":"shiftmate-api-test"}`
    - listen 주소 `*:3000`으로 `0.0.0.0` 바인딩 확인
  - 유효한 `X-Request-ID` 응답 전파 및 access log 포함 확인
  - access log에 요청 query와 민감 테스트 문자열이 포함되지 않음 확인
  - `REQUEST_BODY_LIMIT=1kb` 검증에서 초과 JSON 요청 413
  - `AUTH_RATE_LIMIT_MAX=2` 검증에서 로그인 요청 상태 `400, 400, 429`
  - 잘못된 카카오 OAuth 입력은 외부 호출 전 400 `VALIDATION_ERROR`로 차단되고 입력 원문은 응답/로그에 미포함
  - 운영 5xx 응답의 stack 미포함 및 일반화된 메시지 확인
  - 민감 테스트 문자열이 오류/access log에 포함되지 않음 확인
  - `SIGTERM`과 `SIGINT`에서 HTTP 서버 종료 후 DB pool 정상 종료 확인
- **롤백**:
  - 신규 `requestContext.ts`, `rateLimit.ts`, `validateRequest.ts`, `logger.ts` 제거
  - `src/index.ts`, 인증 라우트/컨트롤러/OAuth 서비스, 문서를 이번 작업 이전으로 되돌리기
- **다음**:
  - Docker liveness는 `/health`, readiness는 `/api/v1/health/ready` 사용
  - Nginx에 3개 인스턴스 전체 공통 인증 `limit_req`와 Request ID 전달 설정

### [DONE] Express 다중 인스턴스 운영 안전성 보완

- **목적**: 동일 Express 서버 3개를 로드밸런서 뒤에서 실행할 때 인증·도메인 동시성과 컨테이너 기동/종료 안전성을 확보
- **변경**:
  - Access/Refresh Token에 무작위 `jti`를 추가해 같은 사용자의 동시 발급 토큰도 고유하게 생성
  - Refresh Token rotation에서 대상 row를 `FOR UPDATE`로 잠그고 기존 토큰 무효화와 신규 토큰 저장을 단일 트랜잭션으로 처리
  - 로그아웃의 단일 Refresh Token 무효화를 조건부 원자 UPDATE로 변경
  - 사용자 기본 템플릿 생성을 사용자 ID 기반 PostgreSQL advisory transaction lock으로 직렬화
  - 친구 요청 생성을 정렬된 사용자 쌍 advisory transaction lock과 단일 트랜잭션으로 처리해 반대 방향 동시 요청 방지
  - 친구 요청 수락/거절 시 `friend_requests` row lock 적용
  - 신규 `src/config/environment.ts`에서 필수 환경변수, JWT secret 분리, 숫자/boolean 설정 검증
  - DB pool을 `DB_POOL_MAX`, `DB_POOL_MIN`, `DB_POOL_ACQUIRE_MS`, `DB_POOL_IDLE_MS`로 환경변수화
  - 서버 시작 경로에서 `sequelize.sync()`를 제거하고 `DB_SYNC=true`면 시작 거부
  - `/health/live`, `/health/ready`를 분리하고 기존 `/health` 호환 유지
  - `SIGTERM`/`SIGINT`에서 HTTP 서버 종료 후 Sequelize pool을 닫는 graceful shutdown 추가
  - CORS Origin을 정확 일치 방식으로 변경하고 운영 `trust proxy`, production combined log, 개발 전용 `/test` 정책 적용
  - 잘못된 자동 migration/seed package script, 미사용 `sequelize-cli` 의존성, 배포 가이드 명령 제거
  - `migrations/` Git 제외 정책은 개발자 수동 실행·기록 목적이라는 사용자 방침에 따라 유지
  - 비밀값이 없는 `.env.example`은 신규 운영 환경변수 예시를 공유할 수 있도록 Git 추적 대상으로 전환
  - `PROJECT_CONTEXT.md`, `DEPLOYMENT_GUIDE.md`, ADR-0015에 다중 인스턴스 운영 계약 반영
- **영향범위**:
  - 서버 기동/종료
  - JWT 발급 및 Refresh Token 갱신
  - 로그인 시 기본 근무 템플릿 보장
  - 친구 요청 응답
  - 헬스 체크 및 운영 프록시 설정
- **파일**:
  - `src/config/environment.ts`
  - `src/config/database.ts`
  - `src/index.ts`
  - `src/routes/index.ts`
  - `src/middlewares/auth.ts`
  - `src/services/authService.ts`
  - `src/services/shiftTemplateService.ts`
  - `src/services/friendService.ts`
  - `package.json`
  - `package-lock.json`
  - `.gitignore`
  - `.env.example`
  - `_docs/PROJECT_CONTEXT.md`
  - `_docs/DEPLOYMENT_GUIDE.md`
  - `_docs/DECISIONS.md`
  - `_docs/WORKLOG.md`
- **테스트**:
  - `npm run build` 성공
  - `git diff --check` 성공
  - 환경변수 실패 검증 성공:
    - 빈 `JWT_SECRET` 시작 거부
    - `DB_SYNC=true` 시작 거부
    - `DB_POOL_MAX=0` 시작 거부
  - Refresh Token 검증:
    - 같은 사용자 연속 발급 Refresh Token이 서로 다름
    - 동일 Refresh Token 동시 rotation 2건 중 정확히 1건만 성공
  - 임시 사용자 동시성 검증 후 데이터 정리:
    - 기본 템플릿 동시 보장 3건 실행 결과 활성 템플릿 1건
    - 반대 방향 친구 요청 동시 실행 결과 1건만 성공
    - 동일 친구 요청 수락/거절 동시 실행 결과 1건만 성공
  - 운영 모드 3개 인스턴스 통합 검증:
    - 13101/13102/13103 모두 `/health/ready` 200
    - 동일 JWT 프로필 응답 SHA-256 일치
    - 정확한 운영 Origin 200, 유사 악성 Origin CORS 헤더 없음
    - `SIGTERM` graceful shutdown 성공
  - 최종 `dist/index.js` 3개 동시 실행 및 DB readiness 성공
- **롤백**:
  - 이번 작업에서 변경한 코드/문서를 이전 상태로 되돌리고 신규 `src/config/environment.ts` 제거
  - 운영 롤백 시 신규 선택 환경변수는 제거 가능하지만 기존 필수 DB/JWT 환경변수는 유지
- **다음**:
  - Dockerfile/.dockerignore 및 컨테이너 healthcheck 추가
  - 비공개 실행 환경 PostgreSQL `max_connections` 확인 후 `3 × DB_POOL_MAX` 예산 확정
  - Nginx upstream과 3개 컨테이너 구성

## 2026-07-09

### [DONE] 근무표 삭제 후 같은 날짜 재등록 복구

- **목적**: soft delete된 근무표를 같은 날짜에 다시 등록했을 때 캘린더 조회에서 누락되지 않도록 저장 동작 보정
- **변경**:
  - 단건 근무표 upsert 시 `deleted_at`, `deleted_by_user_id`를 `null`로 설정해 기존 soft-deleted row를 활성 상태로 복구
  - 배치 근무표 upsert 시에도 동일하게 삭제 필드를 초기화
  - `PROJECT_CONTEXT.md`에 `(owner_user_id, work_date)` unique 기준 재등록 복구 정책 추가
  - `DECISIONS.md`에 ADR-0014로 soft-deleted row 복구 결정 기록
- **영향범위**:
  - `POST /api/v1/work-shifts`
  - `POST /api/v1/work-shifts/batch`
  - `GET /api/v1/calendar/range`, `GET /api/v1/work-shifts`의 재등록 데이터 조회 결과
- **파일**:
  - `src/services/calendarService.ts`
  - `_docs/PROJECT_CONTEXT.md`
  - `_docs/DECISIONS.md`
  - `_docs/WORKLOG.md`
- **테스트**:
  - `npm run build` 성공
- **롤백**:
  - 이번 작업에서 추가한 `deleted_at`, `deleted_by_user_id` 초기화와 문서 변경을 이전 상태로 되돌리기
- **다음**:
  - 실제 계정으로 근무표 삭제 후 같은 날짜 재등록 API 호출 및 캘린더 재조회 확인

### [DONE] calendarController 400 응답 원인 DebugMCP 확인

- **목적**: `src/controllers/calendarController.ts` 경로에서 400 응답이 반환되는 실제 런타임 원인을 DebugMCP로 확인
- **변경**:
  - DebugMCP 조건부 중단점을 Express `res.status()`에 설정해 `code === 400` 응답 지점 확인
  - 400 응답이 `calendarController.createShiftType()`의 validation 실패 분기에서 발생함을 확인
  - 요청 정보 확인: `POST /api/v1/shift-types`, 인증 사용자 `acae546f-cc5a-4aae-9e13-4226ac2d8258`
  - 요청 body 확인: `{ "code": "ㅂ", "name": "ㅂㅂ", "color": 4278215076 }`
  - express-validator 컨텍스트 확인 결과 `color` 필드만 실패:
    - `value=4278215076`
    - `msg=색상은 #AARRGGBB 형식이어야 합니다.`
    - `path=color`
- **영향범위**:
  - 캘린더/근무표/일정 API 디버깅
- **파일**:
  - `_docs/WORKLOG.md`
- **테스트**:
  - DebugMCP `Debug npm run dev` 세션으로 런타임 요청 확인
  - `req.originalUrl`, `req.body`, `req['express-validator#contexts']` 평가로 validation 실패 원문 확인
  - DebugMCP 세션 종료 완료
- **롤백**:
  - 문서 작업 항목만 되돌리기
- **다음**:
  - Flutter에서 `color`를 숫자 `Color.value`가 아니라 `#AARRGGBB` 문자열로 전송하도록 맞추거나, 백엔드 validation 계약을 숫자 허용으로 변경할지 결정

## 2026-07-08

### [DONE] work_shifts owner_user_id 조회 조건 DebugMCP 확인

- **목적**: 현재 hit된 breakpoint에서 `work_shifts` 조회가 어떤 `owner_user_id` 조건으로 실행되는지 DebugMCP 런타임 값으로 확인
- **변경**:
  - DebugMCP 현재 세션의 `calendarController.getCalendarRange` breakpoint에서 `req.user`, `req.query`, `originalUrl` 확인
  - 컨트롤러가 `calendarService.getCalendarRange(user_id, start_date, end_date)`에 전달하는 인자 확인
  - `calendarService.getWorkShifts()` 내부 `WorkShift.findAll` 직전 breakpoint에서 `user_id`, `start_date`, `end_date` 로컬 변수 확인
  - `WorkShift.findAll` 실행 후 반환된 `work_shifts` 11건의 `owner_user_id`, `work_date`, `deleted_at`, `schedule_id`, 근무 타입 조인 결과 확인
  - 서버 DB 연결 정보가 `localhost:5432/shift_calendar`임을 확인
- **영향범위**:
  - 캘린더/근무표 조회 API 디버깅
- **파일**:
  - `_docs/WORKLOG.md`
- **테스트**:
  - DebugMCP 런타임 확인:
    - 최초 요청: `/api/v1/calendar/range?start_date=2026-06-01&end_date=2026-08-31`
    - 인증 사용자: `acae546f-cc5a-4aae-9e13-4226ac2d8258`
    - `WorkShift.findAll` 조건: `owner_user_id=user_id`, `work_date BETWEEN start_date AND end_date`, `deleted_at=null`
    - 반환 결과: 11건, 모두 `owner_user_id=acae546f-cc5a-4aae-9e13-4226ac2d8258`, `deleted_at=null`
    - 반환 날짜: `2026-07-05`~`2026-07-16`
- **롤백**:
  - 문서 작업 항목만 되돌리기
- **다음**:
  - 필요 시 Sequelize SQL logging을 일시 활성화해 실제 SQL 문자열까지 확인

### [DONE] 친구 요청 처리 완료 알림 actions 제거

- **목적**: 친구 요청 수락/거절 처리 후 반환되는 알림에 확인 버튼 액션을 포함하지 않도록 `actions`를 빈 배열로 변경
- **변경**:
  - 처리 완료된 원본 친구 요청 알림 갱신 시 `actions: []`를 저장하도록 변경
  - 친구 요청 거절 결과 알림 생성 시 `actions: []`를 저장하도록 변경
  - `NotificationAction` 타입 주석에서 더 이상 사용하지 않는 `dismiss` 예시 제거
  - 프로젝트 컨텍스트, 친구 API 가이드, ADR의 처리 완료 알림 계약을 `actions=[]`로 갱신
- **영향범위**:
  - 친구 요청 응답 API
  - 알림 목록 API
  - `actions` 배열 기반으로 버튼을 렌더링하는 프론트 알림 UI
- **파일**:
  - `src/services/friendService.ts`
  - `src/models/Notification.ts`
  - `_docs/PROJECT_CONTEXT.md`
  - `_docs/FRIEND_API_GUIDE.md`
  - `_docs/DECISIONS.md`
  - `_docs/WORKLOG.md`
- **테스트**:
  - `npm run build` 성공
  - `rg -n "dismiss" src` 결과 없음
- **롤백**:
  - 이번 작업에서 수정한 코드/문서 변경을 이전 상태로 되돌리기
- **다음**:
  - 실제 수락/거절 API 호출 후 신규/갱신 알림의 `actions`가 `[]`로 내려오는지 확인

### [DONE] 친구 요청 알림 actions 반환값 DebugMCP 확인

- **목적**: DB에서 임의 수정한 `notifications.actions` 값과 달리 API 응답에서 `[{ type: "dismiss", label: "확인" }]`이 반환되는 이유를 DebugMCP 런타임 디버깅으로 확인
- **변경**:
  - DebugMCP 기존 중단점 정리 후 `getNotifications()` 반환 직전과 친구 요청 응답 갱신 지점에 중단점 설정
  - `GET /notifications` 요청이 `src/services/friendService.ts`의 `const notifications = rows.map(...)` 지점에 도달하는 것을 확인
  - 런타임 `rows` 값 확인 결과 `notification_id=c666e7eb-c234-4c02-8583-50d593b4310b`의 `actions`가 이미 `[{ type: "dismiss", label: "확인" }]`으로 조회됨
  - 런타임 DB 연결 정보가 `localhost:5432/shift_calendar`, `DB_USER=postgres`, `DB_SSL=false`임을 확인
  - `serializeNotification()` 결과도 `rows.actions`와 동일하게 `dismiss`를 반환하는 것을 확인
- **영향범위**:
  - 알림 목록 API
  - 친구 요청 응답 API
- **파일**:
  - `_docs/WORKLOG.md`
- **테스트**:
  - DebugMCP `start_debugging`으로 `Debug npm run dev` 세션 연결 성공
  - `getNotifications()` 런타임 변수 평가로 `rows[0].actions`와 직렬화 결과 확인
  - DebugMCP 중단점 정리 완료
- **롤백**:
  - 문서 작업 항목만 되돌리기
- **다음**:
  - DB 툴에서 수정한 대상 DB/스키마가 서버의 `.env` 연결 정보와 같은지 확인
  - 필요하면 해당 row를 같은 DB에서 다시 수정한 뒤 `GET /notifications` 재호출로 확인

### [DONE] 친구 요청 알림 처리 후 표시 상태 갱신

- **목적**: 알림 화면의 친구 요청 카드에서 수락/거절 버튼을 누른 뒤 같은 알림이 처리 완료 상태로 보이도록 백엔드 응답/알림 데이터를 갱신
- **변경**:
  - `respondToFriendRequest()`에서 친구 요청 상태 변경, 원본 알림 갱신, 요청자 결과 알림 생성을 하나의 트랜잭션으로 처리
  - 요청 수신자의 원본 `FRIEND_REQUEST` 알림을 수락 시 `FRIEND_REQUEST_ACCEPTED`, 거절 시 `FRIEND_REQUEST_REJECTED`로 갱신
  - 처리 완료 원본 알림의 `actions`를 `[{ type: "dismiss", label: "확인" }]`로 변경해 수락/거절 버튼이 다시 표시되지 않도록 계약 고정
  - `payload.request_status`, `payload.responded_at`을 추가해 프론트가 처리 결과를 명시적으로 확인 가능하게 함
  - 친구 요청 응답 API의 `data.notification`에 갱신된 원본 알림을 포함해 프론트가 재조회 없이 기존 카드를 교체할 수 있도록 함
  - `NotificationInfo` 직렬화 함수를 추가해 알림 조회 응답과 응답 API의 알림 객체 구조를 통일
  - 친구 API 가이드, 프로젝트 컨텍스트, ADR에 새 알림 타입/응답 계약 반영
- **영향범위**:
  - 친구 요청 응답 API
  - 알림 목록 API
  - 알림 화면에서 `actions` 또는 `notification_type` 기반으로 버튼을 표시하는 프론트 UI
- **파일**:
  - `src/services/friendService.ts`
  - `_docs/PROJECT_CONTEXT.md`
  - `_docs/FRIEND_API_GUIDE.md`
  - `_docs/DECISIONS.md`
  - `_docs/WORKLOG.md`
- **테스트**:
  - `npm run build` 성공
  - 코드 확인: 원본 알림 조회는 `notifications.payload->>'request_id'`와 수신자 `user_id` 기준으로 수행
  - 코드 확인: `friend_requests.status` 변경, 원본 알림 갱신, 요청자 결과 알림 생성이 동일 트랜잭션 안에서 수행
- **롤백**:
  - 이번 작업에서 수정한 코드/문서 변경을 이전 상태로 되돌리기
- **다음**:
  - 실제 access token과 친구 요청 fixture로 수락/거절 후 알림 카드가 `확인` 상태로 교체되는지 Flutter 연동 확인

### [DONE] 개인 일정 생성 API 구현

- **목적**: Flutter 메인 캘린더의 일정 추가 모달에서 개인 일정을 생성할 수 있도록 `POST /api/v1/events` 계약 구현
- **변경**:
  - `POST /api/v1/events` 라우트 추가
  - 요청 validation 추가: `title` trim 후 필수, `all_day` boolean, `start_at`/`end_at` UTC `Z` ISO 문자열 및 `start_at < end_at`, `visibility_level` 0~5
  - 컨트롤러에서 validation/service 오류를 `INVALID_TITLE`, `INVALID_EVENT_TIME`, `INVALID_VISIBILITY_LEVEL`로 매핑
  - 서비스에서 인증 사용자 기준 `owner_user_id`, `created_by_user_id`를 설정해 `events` insert 후 `EventApiModel` 반환
  - 개인 캘린더 이벤트 조회 응답을 `EventApiModel` 공통 직렬화로 정리해 `created_at`, `updated_at` 포함
  - 인증 실패 응답에 `UNAUTHORIZED` error code 추가
  - `PROJECT_CONTEXT.md`에 개인 일정 생성 API 계약과 이벤트 응답 필드 반영
- **영향범위**:
  - 개인 일정 생성 API
  - 개인 캘린더 이벤트 조회 응답의 추가 필드(`created_at`, `updated_at`)
  - 인증 실패 응답 포맷에 `error.code=UNAUTHORIZED` 추가
- **파일**:
  - `src/routes/calendarRoutes.ts`
  - `src/controllers/calendarController.ts`
  - `src/services/calendarService.ts`
  - `src/middlewares/auth.ts`
  - `_docs/PROJECT_CONTEXT.md`
  - `_docs/WORKLOG.md`
- **테스트**:
  - `npm run build` 성공
  - 코드 확인: 생성 API는 JWT 인증 라우터 아래에서만 접근 가능
  - 코드 확인: `owner_user_id`, `created_by_user_id`는 요청 body가 아니라 인증 사용자 `user_id`로 설정
- **롤백**:
  - 이번 작업에서 수정한 라우트/컨트롤러/서비스/인증 미들웨어/문서 변경을 이전 상태로 되돌리기
- **다음**:
  - 실제 access token으로 정상 생성, title 공백, 시간 역전, visibility 범위 초과, 토큰 없음 케이스 API 호출 검증

## 2026-07-07

### [DONE] FE 캘린더 근무표 응답 계약 점검 및 보강

- **목적**: Flutter 캘린더가 서버 응답의 근무 타입 이름/색상/시간을 화면 표시 기준으로 사용하므로, 캘린더/근무표 API 응답 계약과 사용자별 조회 조건을 안정화
- **변경**:
  - `WorkShiftApiModel` 응답 직렬화를 `calendarService` 공통 함수로 정리
  - `GET /calendar/range`, `GET /work-shifts`, `POST /work-shifts`, `PUT /work-shifts/:work_shift_id`, `POST /work-shifts/batch`의 근무표 응답 필드를 동일하게 유지
  - 단건 생성/수정 응답 상세 조회에 `owner_user_id = current_user.user_id`와 `deleted_at = null` 조건 추가
  - 근무표 배치 응답 상세 조회에도 현재 사용자 소유 조건 추가
  - `shift_type_color` 응답을 `#AARRGGBB` 또는 `null`로 정규화
  - `start_time`, `end_time` 응답을 `HH:mm:ss` 또는 `null`로 정규화
  - `POST/PUT /shift-types`의 `color` 입력 validation을 `#AARRGGBB` 형식으로 고정
  - 개인/친구 캘린더 이벤트 기간 조회를 `start_at < end_date + 1 day` AND `end_at > start_date` overlap 조건으로 통일
  - `/api` 응답에 `Cache-Control: private, no-store`, `Vary: Authorization` 헤더 추가
  - API 계약을 프로젝트 컨텍스트/친구 API 가이드/ADR에 반영
- **영향범위**:
  - 캘린더/근무표 API 응답
  - 친구 캘린더 응답
  - 인증 API 캐시 헤더
- **파일**:
  - `src/services/calendarService.ts`
  - `src/controllers/calendarController.ts`
  - `src/routes/calendarRoutes.ts`
  - `src/services/friendService.ts`
  - `src/index.ts`
  - `_docs/PROJECT_CONTEXT.md`
  - `_docs/FRIEND_API_GUIDE.md`
  - `_docs/DECISIONS.md`
  - `_docs/WORKLOG.md`
- **테스트**:
  - `npm run build` 성공
  - 코드 확인: 개인 캘린더/근무표 조회는 JWT 현재 사용자 `owner_user_id` 조건 사용
  - 코드 확인: 삭제는 `work_shift_id`와 현재 사용자 `owner_user_id` 조건으로 soft delete
- **롤백**:
  - 이번 작업에서 수정한 코드/문서 변경을 이전 상태로 되돌리기
- **다음**:
  - FE 연동 환경에서 계정 전환 색상 표시 확인
  - 실제 access token과 A/B 계정 fixture로 `/api/v1/calendar/range` 색상/시간 응답 확인

## 2026-07-06

### [DONE] 친구 캘린더 기간 조회 API 구현

- **목적**: 친구 목록에서 선택한 친구의 읽기 전용 캘린더 데이터를 `can_view`와 `friend_level` 기준으로 필터링해 반환
- **변경**:
  - `GET /api/v1/friends/:friend_user_id/calendar/range` 라우트 추가
  - `friend_user_id`, `start_date`, `end_date` 검증 추가
  - 친구 관계 확인 후 친구가 조회자에게 설정한 `friend_level_settings`의 `can_view`를 확인
  - `v_visible_work_shifts_for_friend`, `v_visible_events_for_friend` 뷰 기준으로 공개 조건을 통과한 근무표/개인 일정만 조회
  - 근무표 응답에 근무 타입 코드/이름/색상 및 시작/종료 시간을 포함
  - 에러 코드 `FRIEND_NOT_FOUND`, `CALENDAR_ACCESS_DENIED`, `INVALID_DATE_RANGE` 추가
  - 친구 API 가이드와 프로젝트 컨텍스트에 엔드포인트/공개 규칙 반영
- **영향범위**:
  - 친구 API 라우터/컨트롤러/서비스
  - 친구 API 문서 및 프로젝트 컨텍스트
- **파일**:
  - `src/routes/friendRoutes.ts`
  - `src/controllers/friendController.ts`
  - `src/services/friendService.ts`
  - `_docs/PROJECT_CONTEXT.md`
  - `_docs/FRIEND_API_GUIDE.md`
  - `_docs/WORKLOG.md`
- **테스트**:
  - `npm run build` 성공
- **롤백**:
  - 이번 작업에서 추가한 친구 캘린더 라우트/컨트롤러/서비스 함수와 문서 변경을 되돌리기
- **다음**:
  - 실제 access token과 친구/공개 설정 fixture로 정상 조회, `can_view=false`, 날짜 오류 케이스 API 호출 검증

## 2026-07-05

### [DONE] 전화번호 저장 형식 및 DB 제약 강화

- **목적**: 사용자 전화번호를 중복 불가로 유지하면서 `000-000-0000` 또는 `000-0000-0000` 형식으로만 저장/검색되도록 강제
- **변경**:
  - 신규 `src/utils/phone.ts`에서 전화번호 검증/정규화 공통화
  - 프로필 수정 요청에서 10~11자리 숫자 또는 하이픈 형식 전화번호만 허용하고 저장 전 하이픈 형식으로 정규화
  - 프로필 저장 전 동일 전화번호 사용자 존재 여부를 확인해 `PHONE_ALREADY_EXISTS`로 거절
  - `User` 모델에 전화번호 형식 validation 추가
  - 친구 검색에서 전화번호 검색어를 저장 형식으로 정규화한 뒤 `users.phone` 조회
  - `users.phone` DB CHECK 제약을 `final_schema.sql`, `add_phone_and_notifications.sql`, `enforce_users_phone_format.sql`에 반영
  - 전화번호 저장 정책 ADR 추가
- **파일**:
  - `src/utils/phone.ts`
  - `src/routes/authRoutes.ts`
  - `src/controllers/authController.ts`
  - `src/models/User.ts`
  - `src/services/friendService.ts`
  - `migrations/final_schema.sql`
  - `migrations/add_phone_and_notifications.sql`
  - `migrations/enforce_users_phone_format.sql`
  - `_docs/PROJECT_CONTEXT.md`
  - `_docs/FRIEND_API_GUIDE.md`
  - `_docs/DECISIONS.md`
  - `_docs/WORKLOG.md`
- **테스트**:
  - `npm run build` 성공
  - `dist/utils/phone.normalizePhoneNumber()` 수동 확인:
    - `0101234567` → `010-123-4567`
    - `01012345678` → `010-1234-5678`
    - `010-123-4567` → `010-123-4567`
    - `010-1234-5678` → `010-1234-5678`
    - `+821012345678` → `null`
    - `010-12-3456` → `null`
    - `010-12-345678` → `null`
- **롤백**:
  - 코드 롤백: 이번 작업에서 수정/추가한 파일을 이전 상태로 되돌리기
  - DB 롤백: `ALTER TABLE users DROP CONSTRAINT IF EXISTS ck_users_phone_format;`
- **다음**:
  - 기존 DB에 `migrations/enforce_users_phone_format.sql` 적용 전 invalid phone 조회 쿼리 실행

### [DONE] 사용자 검색 이메일/전화번호 형식 분기 강화

- **목적**: `GET /api/v1/users/search?query=...`에서 이메일 형식은 `users.email`, 전화번호 형식은 `users.phone`으로만 검색하고 그 외 입력은 거절
- **변경**:
  - `friendService.getUserSearchField()` 추가로 검색어 타입을 `email`/`phone`/invalid로 명시 판정
  - 이메일 형식은 `users.email`, 전화번호 형식은 `users.phone` 조건으로 `User.findOne()` 조회
  - 이메일/전화번호 형식이 아니면 컨트롤러와 서비스에서 `INVALID_QUERY`로 거절
  - 친구 API 문서와 프로젝트 컨텍스트에 사용자 검색 입력 규칙 반영
- **파일**:
  - `src/controllers/friendController.ts`
  - `src/services/friendService.ts`
  - `_docs/PROJECT_CONTEXT.md`
  - `_docs/FRIEND_API_GUIDE.md`
  - `_docs/WORKLOG.md`
- **테스트**:
  - `npm run build` 성공
- **롤백**:
  - 이번 작업에서 수정한 파일을 이전 상태로 되돌리기
- **다음**:
  - 실제 access token으로 이메일/전화번호/invalid query 케이스 API 호출 검증

### [DONE] TypeScript moduleResolution deprecation 대응

- **목적**: IDE에서 표시되는 `moduleResolution=node10` deprecation 진단을 현재 빌드와 호환되는 방식으로 해소
- **변경**:
  - `tsconfig.json`의 `moduleResolution`을 deprecated alias인 `node`에서 `node16`으로 변경
  - TypeScript 요구사항에 맞춰 `module`을 `commonjs`에서 `Node16`으로 변경
  - `ignoreDeprecations: "6.0"`은 현재 로컬 TypeScript `5.9.3`에서 유효하지 않아 적용하지 않음
- **파일**:
  - `tsconfig.json`
  - `_docs/WORKLOG.md`
- **테스트**:
  - `node -p "require('typescript').version"` 결과 `5.9.3`
  - `npm run build` 성공
  - `dist/index.js`가 기존과 같은 CommonJS 출력(`require`, `exports`) 형태임을 확인
- **롤백**:
  - `tsconfig.json`의 `module`을 `commonjs`, `moduleResolution`을 `node`로 되돌리기
- **다음**:
  - TypeScript 6.x 이상으로 업그레이드할 때 `ignoreDeprecations` 임시 설정이 필요한지 재검토

### [DONE] auth 카카오/프로필 디버깅 중단점 설정 및 정적 분석

- **목적**: `/api/v1/auth/kakao`, `/api/v1/auth/kakao/token`, `/api/v1/auth/profile` 흐름을 DebugMCP 중단점과 코드 기반 정적 분석으로 확인
- **변경**:
  - DebugMCP에서 VS Code launch 구성 `Debug npm run dev`로 디버그 세션 시작
  - 인증/프로필/카카오 OAuth 흐름 주요 경계에 중단점 9개 설정
  - `/auth/profile` 요청이 `src/middlewares/auth.ts`의 JWT 인증 미들웨어 중단점에 도달하는 것 확인
  - 정적 분석으로 라우트, 컨트롤러, 카카오 서비스, JWT 토큰 발급 흐름 확인
- **파일**:
  - `src/routes/authRoutes.ts`
  - `src/controllers/authController.ts`
  - `src/services/kakaoService.ts`
  - `src/middlewares/auth.ts`
  - `src/services/authService.ts`
  - `_docs/WORKLOG.md`
- **테스트**:
  - `npm run build` 성공
  - DebugMCP `start_debugging` 성공: `Debug npm run dev` 구성 사용, `authMiddleware` 21라인에서 중단 확인
  - `POST /api/v1/auth/kakao/token` 런타임 확인:
    - 카카오 사용자 정보 API 응답 200 확인
    - `kakao_account.email` 추출 성공
    - `kakao_id` 기준 기존 사용자 없음
    - 이메일 기준 기존 사용자 없음
    - 신규 `users` 생성 성공
    - `ensureDefaultTemplate(user.user_id)` 성공
    - `.env`의 `JWT_SECRET`, `JWT_REFRESH_SECRET` 사용 확인
    - `refresh_tokens` 저장 성공
    - `res.json({ success: true, ... })` 응답 전송 지점까지 예외 없이 도달
- **롤백**:
  - DebugMCP 중단점은 `clear_all_breakpoints`로 제거
  - `_docs/WORKLOG.md`의 이번 작업 항목 되돌리기
- **다음**:
  - 발급된 access token으로 `GET /api/v1/auth/profile`을 호출해 `authMiddleware`의 JWT 검증 및 `getProfile` 응답 확인
  - 필요 시 authorization code 방식 `POST /api/v1/auth/kakao`도 별도 재현

### [DONE] 헬스 체크 공개 라우트 순서 수정

- **목적**: `GET /api/v1/health`가 인증 토큰 없이 서버 상태를 확인할 수 있도록 라우터 등록 순서 수정
- **변경**:
  - `src/routes/index.ts`에서 health 라우트를 인증 미들웨어가 적용된 `calendarRoutes`, `friendRoutes`, `scheduleRoutes`보다 먼저 등록
  - 기존 인증 필요 API의 인증 정책은 유지
- **파일**:
  - `src/routes/index.ts`
  - `_docs/WORKLOG.md`
- **테스트**:
  - `npm run build` 성공
  - `curl -i http://localhost:3000/api/v1/health` 결과 `HTTP/1.1 200 OK` 확인
- **롤백**:
  - `src/routes/index.ts`의 health 라우트 위치를 이전 순서로 되돌리기
- **다음**:
  - Flutter/외부 클라이언트에서 동일 URL로 헬스 체크 확인

### [DONE] 최종 DB DDL 실행 파일화

- **목적**: `AGENTS.md`에 문서화된 shift_calendar 최종 PostgreSQL DDL을 로컬 Docker PostgreSQL에서 바로 실행 가능한 SQL 파일로 정리
- **변경**:
  - 신규: `migrations/final_schema.sql`
    - `AGENTS.md`의 FINAL SCHEMA를 실행 가능한 PostgreSQL SQL 파일로 정리
    - 문서용으로 깨져 있던 주석 표기와 마지막 불필요한 `$$`를 제거
    - `\set ON_ERROR_STOP on` 추가로 DDL 실패 시 즉시 중단
  - 수정: `_docs/PROJECT_CONTEXT.md`
    - Docker PostgreSQL 초기화 절차 추가
    - `migrations/final_schema.sql` 파일 역할/의존성/사용 예 추가
    - 로컬 `.env` 예시를 Docker DB 기준으로 갱신
- **파일**:
  - `migrations/final_schema.sql`
  - `_docs/PROJECT_CONTEXT.md`
  - `_docs/WORKLOG.md`
- **테스트**:
  - `docker exec -i shift-calendar-postgres psql -U postgres -d shift_calendar < migrations/final_schema.sql` 성공
  - 생성 객체 확인: `users`, `events`, `work_shifts` 등 12개 테이블 + `v_visible_events_for_friend`, `v_visible_work_shifts_for_friend` 2개 뷰
  - `npm run build` 성공
- **롤백**:
  - 파일 변경 롤백: `migrations/final_schema.sql`, `_docs/PROJECT_CONTEXT.md`, `_docs/WORKLOG.md` 되돌리기
  - DB 롤백: 로컬 Docker DB를 다시 초기화하거나 `DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;` 후 필요한 이전 스키마 재적용
- **다음**:
  - `.env`가 Docker DB(`DB_HOST=localhost`, `DB_PASSWORD=postgres`, `DB_SSL=false`)를 바라보는지 확인 후 `npm run dev` 실행

## 2026-01-11

### [DONE] 프로필 수정 API 구현 (POST 방식)

- **목적**: 사용자 프로필 수정 API를 POST 방식으로 구현. GET/POST 중심의 API 설계로 전환
- **변경**:
  - `src/controllers/authController.ts`: `updateProfile()` 함수 추가
    - 선택적 필드만 수정 가능 (name, timezone, profile_image_url, phone)
    - JWT 토큰으로 사용자 식별 (Body에 user_id 불필요)
  - `src/routes/authRoutes.ts`: `POST /api/v1/auth/profile` 라우트 추가
    - 인증 미들웨어 적용
    - express-validator로 선택적 필드 validation
  - `_docs/PROJECT_CONTEXT.md`: API 스펙 업데이트
- **파일**:
  - `src/controllers/authController.ts`
  - `src/routes/authRoutes.ts`
  - `_docs/PROJECT_CONTEXT.md`
- **API 엔드포인트**:
  - `POST /api/v1/auth/profile` - 내 정보 수정 (인증 필요)
- **요청 형식**:
  ```json
  {
    "name": "새 이름", // 선택적
    "timezone": "Asia/Seoul", // 선택적
    "profile_image_url": "...", // 선택적
    "phone": "+821012345678" // 선택적
  }
  ```
- **응답 형식**:
  ```json
  {
    "success": true,
    "message": "프로필이 수정되었습니다.",
    "data": {
      "user_id": "...",
      "email": "...",
      "name": "...",
      ...
    }
  }
  ```
- **테스트**: 린터 에러 없음 확인
- **롤백**: 변경된 파일들을 이전 커밋으로 되돌리기
- **다음**: 실제 API 테스트 및 클라이언트 연동

## 2026-01-11

### [DONE] 배포 가이드 및 스크립트 작성

- **목적**: 서버 배포 시 필요한 절차 및 인증 토큰 오류 해결 가이드 제공
- **변경**:
  - 신규: `_docs/DEPLOYMENT_GUIDE.md` - 서버 배포 가이드 문서
  - 신규: `deploy.sh` - 자동 배포 스크립트
- **파일**:
  - `_docs/DEPLOYMENT_GUIDE.md`
  - `deploy.sh`
- **내용**:
  - 배포 전 체크리스트 (환경변수 확인)
  - 배포 절차 (git pull, npm install, build, migrate, restart)
  - 인증 토큰 오류 해결 방법
  - PM2 프로세스 관리
  - 트러블슈팅 가이드
- **테스트**: 배포 스크립트 실행 권한 부여 완료
- **다음**: 실제 배포 환경에서 테스트

### [DONE] OAuth API 가이드 문서 작성

- **목적**: 네이버/카카오 OAuth 로그인 API 사용 가이드 제공
- **변경**:
  - 신규: `_docs/OAUTH_API_GUIDE.md` - OAuth 소셜 로그인 API 가이드 문서
- **파일**:
  - `_docs/OAUTH_API_GUIDE.md`
- **내용**:
  - 네이버 OAuth 로그인 API (WebView/SDK 방식)
  - 카카오 OAuth 로그인 API (WebView/SDK 방식)
  - 요청/응답 형식, 에러 코드, 사용 예시
  - 테스트 페이지 사용 방법
  - 환경변수 설정, 주의사항, FAQ
- **테스트**: 문서 검토 완료
- **다음**: 실제 API 테스트 및 피드백 반영

### [DONE] 네이버 OAuth 2.0 소셜 로그인 추가

- **목적**: 네이버 계정을 통한 소셜 로그인 지원
- **변경**:
  - DB: users 테이블에 naver_id 컬럼 추가 (마이그레이션)
  - 신규: `src/services/naverService.ts` - 네이버 OAuth 처리 (토큰 교환 + 사용자 정보 조회)
  - 수정: `src/controllers/authController.ts` - naverLogin, naverLoginWithToken 함수 추가
  - 수정: `src/routes/authRoutes.ts` - 네이버 OAuth 라우트 추가
  - 수정: `src/models/User.ts` - naver_id 필드 추가
  - 문서: `_docs/PROJECT_CONTEXT.md`, `_docs/WORKLOG.md` 업데이트
- **파일**:
  - `migrations/add_naver_id_to_users.sql`
  - `src/services/naverService.ts`
  - `src/controllers/authController.ts`
  - `src/routes/authRoutes.ts`
  - `src/models/User.ts`
  - `_docs/PROJECT_CONTEXT.md`
  - `_docs/WORKLOG.md`
- **API 엔드포인트**:
  - `POST /api/v1/auth/naver` - 네이버 OAuth 로그인 (WebView 방식 - authorization code)
  - `POST /api/v1/auth/naver/token` - 네이버 OAuth 로그인 (SDK 방식 - access_token 직접 전송)
- **환경변수**:
  - `NAVER_CLIENT_ID`: 네이버 OAuth Client ID
  - `NAVER_CLIENT_SECRET`: 네이버 OAuth Client Secret
- **테스트**: Postman 또는 테스트 HTML 페이지로 두 가지 방식 모두 검증 필요
- **롤백**: 마이그레이션 롤백 SQL (`ALTER TABLE users DROP COLUMN naver_id;`) + 코드 되돌리기
- **다음**: 테스트 페이지 작성 (선택), 실제 네이버 개발자 센터 설정 확인

## 2026-01-04

### [DONE] 친구 관리 API 구현

- **목적**: 친구 관리 기능의 백엔드 API 구현 (친구 목록, 친구 요청, 알림 등)
- **변경**:
  - `migrations/add_phone_and_notifications.sql`: DDL 마이그레이션 파일 추가
    - users 테이블에 phone 컬럼 추가
    - notifications 테이블 생성 (동적 액션 지원, notification_type 제약 없음)
  - `src/models/User.ts`: phone 필드 추가
  - `src/models/FriendRequest.ts`: 친구 요청 모델 생성
  - `src/models/Friendship.ts`: 친구 관계 모델 생성
  - `src/models/FriendLevelSetting.ts`: 친구 레벨 설정 모델 생성
  - `src/models/Notification.ts`: 알림 모델 생성 (동적 액션 지원, 타입 확장 가능)
  - `src/models/index.ts`: 새 모델 export 추가
  - `src/services/friendService.ts`: 친구 관련 비즈니스 로직
    - getFriends(): 친구 목록 조회
    - searchUser(): 사용자 검색 (이메일/전화번호)
    - sendFriendRequest(): 친구 요청 보내기
    - getReceivedRequests(): 받은 요청 목록
    - getSentRequests(): 보낸 요청 목록
    - respondToFriendRequest(): 요청 수락/거절
    - cancelFriendRequest(): 요청 취소
    - updateFriendSettings(): 친구 레벨 설정 변경
    - deleteFriend(): 친구 삭제
    - getNotifications(): 알림 목록 조회 (조회 시 자동 읽음 처리)
    - getUnreadNotificationCount(): 미읽음 알림 개수 조회 (읽음 처리 없음)
  - `src/controllers/friendController.ts`: 친구 관련 컨트롤러
  - `src/routes/friendRoutes.ts`: 친구 관련 라우트
  - `src/routes/index.ts`: friendRoutes 등록
  - `AGENTS.md`: notifications 테이블 스키마 추가
  - `_docs/FRIEND_API_GUIDE.md`: API 가이드 문서 생성
- **파일**:
  - `migrations/add_phone_and_notifications.sql`
  - `src/models/User.ts`
  - `src/models/FriendRequest.ts`
  - `src/models/Friendship.ts`
  - `src/models/FriendLevelSetting.ts`
  - `src/models/Notification.ts`
  - `src/models/index.ts`
  - `src/services/friendService.ts`
  - `src/controllers/friendController.ts`
  - `src/routes/friendRoutes.ts`
  - `src/routes/index.ts`
  - `AGENTS.md`
  - `_docs/FRIEND_API_GUIDE.md`
- **API 엔드포인트**:
  - `GET /api/v1/friends` - 친구 목록 조회
  - `PUT /api/v1/friends/:friend_user_id/settings` - 친구 레벨 설정 변경
  - `DELETE /api/v1/friends/:friend_user_id` - 친구 삭제
  - `GET /api/v1/users/search` - 사용자 검색
  - `POST /api/v1/friend-requests` - 친구 요청 보내기
  - `GET /api/v1/friend-requests/received` - 받은 요청 목록
  - `GET /api/v1/friend-requests/sent` - 보낸 요청 목록
  - `PUT /api/v1/friend-requests/:request_id/respond` - 요청 응답
  - `PUT /api/v1/friend-requests/:request_id/cancel` - 요청 취소
  - `GET /api/v1/notifications` - 알림 목록 조회 (자동 읽음 처리)
  - `GET /api/v1/notifications/unread-count` - 미읽음 알림 개수 조회
- **테스트**:
  - 린터 에러 없음 확인
  - DB 마이그레이션 필요: `migrations/add_phone_and_notifications.sql` 실행
- **롤백**:
  - 변경된 파일들을 이전 커밋으로 되돌리기
  - DB 롤백: notifications 테이블 삭제, users.phone 컬럼 삭제
- **다음**:
  - DB 마이그레이션 실행
  - 실제 API 테스트
  - 푸시 알림 연동 (추후)

---

### [DONE] 일정 삭제 API 구현

- **목적**: 일정(Event)을 삭제할 수 있는 API 엔드포인트 추가. 일정의 UUID를 전달받아 하나씩 삭제 가능하도록 구현
- **변경**:
  - `src/services/calendarService.ts`:
    - `deleteEvent(user_id, event_id)` 함수 추가
    - Soft delete 방식으로 `deleted_at`, `deleted_by_user_id` 설정
    - 본인 일정만 삭제 가능하도록 `owner_user_id` 검증
    - 이미 삭제된 일정(`deleted_at IS NOT NULL`)은 삭제 불가
  - `src/controllers/calendarController.ts`:
    - `deleteEvent(req, res)` 컨트롤러 함수 추가
    - `EVENT_NOT_FOUND` 에러 처리 (404 응답)
    - 성공 시 삭제된 `event_id` 반환
  - `src/routes/calendarRoutes.ts`:
    - `DELETE /api/v1/events/:event_id` 라우트 추가
    - 인증 미들웨어 자동 적용 (모든 라우트에 적용됨)
- **파일**:
  - `src/services/calendarService.ts`
  - `src/controllers/calendarController.ts`
  - `src/routes/calendarRoutes.ts`
- **테스트**:
  - 린터 에러 없음 확인
  - 실제 API 테스트는 클라이언트 구현 후 진행 예정
- **롤백**:
  - 변경된 파일들을 이전 커밋으로 되돌리기
- **다음**:
  - 실제 API 테스트로 동작 확인
  - 일정 생성/수정 API 구현 검토

---

## 2026-01-04

### [DONE] shift_type 생성 시 시간 정보 없어도 스케줄 생성하도록 수정

- **목적**: 시간 정보 없이 shift_type을 생성해도 work_shift 생성 시 `SCHEDULE_NOT_FOUND` 에러가 발생하지 않도록 수정
- **변경**:
  - `src/services/shiftTemplateService.ts`:
    - `createShiftType()` 함수에서 시간 정보가 없어도 기본 스케줄(`ShiftTypeSchedule`)을 생성하도록 수정
    - 시간 정보가 없으면 `start_time: null`, `end_time: null`, `crosses_midnight: false`, `duration_minutes: 0`으로 스케줄 생성
    - work_shift 생성 시 `schedule_id`가 필수이므로 항상 스케줄을 생성해야 함
  - `src/services/calendarService.ts`:
    - `batchUpsertWorkShifts()` 함수에서 스케줄이 없을 때 자동으로 기본 스케줄을 생성하도록 수정 (기존에 생성된 shift_type 대응)
    - `upsertWorkShift()` 함수에서도 동일하게 수정
    - `updateWorkShift()` 함수에서도 동일하게 수정
    - 이미 생성된 shift_type에 스케줄이 없어도 work_shift 생성/수정이 가능하도록 보완
- **파일**:
  - `src/services/shiftTemplateService.ts`
  - `src/services/calendarService.ts`
- **테스트**:
  - 린터 에러 없음 확인
  - 시간 정보 없이 shift_type 생성 후 work_shift 생성 테스트 필요
  - 기존에 생성된 shift_type으로 work_shift 생성 테스트 필요
- **롤백**:
  - 변경된 파일을 이전 커밋으로 되돌리기
- **다음**:
  - 실제 API 테스트로 동작 확인
  - 시간 정보 없이 생성한 shift_type으로 work_shift 생성 테스트

---

### [DONE] 근무 템플릿당 최대 10개 shift_type 제한 검증 로직 추가

- **목적**: 한 템플릿에 최대 10개까지의 근무 타입만 추가할 수 있도록 서버 측 검증 로직 추가
- **변경**:
  - `src/services/shiftTemplateService.ts`:
    - `MAX_SHIFT_TYPES_PER_TEMPLATE = 10` 상수 추가
    - `createShiftType()` 함수에서 shift_type 생성 전에 현재 템플릿의 shift_types 개수 확인
    - 10개 이상이면 `MAX_SHIFT_TYPES_EXCEEDED` 에러 발생
  - `src/controllers/calendarController.ts`:
    - `createShiftType()` 컨트롤러에서 `MAX_SHIFT_TYPES_EXCEEDED` 에러 처리 추가 (400 응답)
- **파일**:
  - `src/services/shiftTemplateService.ts`
  - `src/controllers/calendarController.ts`
- **테스트**:
  - 린터 에러 없음 확인
  - 실제 API 테스트는 클라이언트 구현 후 진행 예정
- **롤백**:
  - 변경된 파일들을 이전 커밋으로 되돌리기
- **다음**:
  - 클라이언트에서 10개 제한 시 UI 처리 (버튼 비활성화 등)
  - API 통합 테스트

---

## 2026-01-04

### [DONE] shift_types 코드 중복 제한 제거

- **목적**: 같은 템플릿 내에서 동일한 code를 가진 근무 타입을 여러 개 생성할 수 있도록 허용
- **변경**:
  - `src/services/shiftTemplateService.ts`: 코드 중복 체크 로직 제거
  - `src/models/ShiftType.ts`: Sequelize 모델의 unique 인덱스 제거 (`template_id`, `code` 조합)
  - `src/controllers/calendarController.ts`: `DUPLICATE_CODE` 에러 처리 제거
  - `migrations/remove_shift_types_unique_constraint.sql`: DB unique constraint 제거 마이그레이션 SQL 추가
- **파일**:
  - `src/services/shiftTemplateService.ts`
  - `src/models/ShiftType.ts`
  - `src/controllers/calendarController.ts`
  - `migrations/remove_shift_types_unique_constraint.sql`
- **테스트**:
  - 린터 에러 없음 확인
  - DB 마이그레이션 필요: `migrations/remove_shift_types_unique_constraint.sql` 실행 필요
- **롤백**:
  - 코드 변경 사항 되돌리기
  - DB에 unique constraint 재생성: `ALTER TABLE shift_types ADD CONSTRAINT uq_shift_types_code UNIQUE (template_id, code);`
- **다음**:
  - DB 마이그레이션 실행
  - 동일한 code로 여러 근무 타입 생성 테스트

---

## 2025-01-XX (최근 작업)

### [DONE] 개인별 근무 세팅 페이지 API 구현

- **목적**: 사용자가 자신의 근무 템플릿과 근무 타입을 관리할 수 있는 설정 페이지를 위한 서버 API 구현
- **변경**:
  - `src/services/shiftTemplateService.ts`: 새로운 서비스 함수 추가
    - `getCurrentTemplate()`: 현재 사용자의 활성 템플릿 조회
    - `updateTemplateName()`: 템플릿 이름 변경
    - `createShiftType()`: 근무 타입 추가 (시간 계산 로직 포함)
    - `updateShiftType()`: 근무 타입 수정 (시간 스케줄 업데이트)
    - `deleteShiftType()`: 근무 타입 삭제 (Soft Delete, 사용 중 체크)
    - `calculateTimeInfo()`: 시간 계산 유틸리티 (crosses_midnight, duration_minutes)
    - `getCurrentVersion()`: 현재 활성 버전 조회 헬퍼 함수
  - `src/controllers/calendarController.ts`: 새로운 컨트롤러 함수 추가
    - `getCurrentTemplate()`: GET `/api/v1/shift-templates/current`
    - `updateCurrentTemplate()`: PUT `/api/v1/shift-templates/current`
    - `createShiftType()`: POST `/api/v1/shift-types`
    - `updateShiftType()`: PUT `/api/v1/shift-types/:shift_type_id`
    - `deleteShiftType()`: DELETE `/api/v1/shift-types/:shift_type_id`
  - `src/routes/calendarRoutes.ts`: 새로운 라우트 등록
    - 템플릿 조회/수정 라우트
    - 근무 타입 CRUD 라우트
    - Validation 미들웨어 적용
- **파일**:
  - `src/services/shiftTemplateService.ts`
  - `src/controllers/calendarController.ts`
  - `src/routes/calendarRoutes.ts`
- **테스트**:
  - 린터 에러 수정 완료
  - 타입 에러 수정 완료
  - 실제 API 테스트는 클라이언트 구현 후 진행 예정
- **롤백**:
  - 변경된 파일들을 이전 커밋으로 되돌리기
  - 또는 각 함수를 주석 처리
- **다음**:
  - 클라이언트 구현 (Flutter)
  - API 통합 테스트
  - 에러 케이스 추가 테스트

---

## 2025-01-XX (최근 작업)

### [DONE] Express 백엔드 문서화

- **목적**: 프로젝트 구조와 아키텍처를 문서화하여 유지보수성 향상
- **변경**:
  - `_docs/PROJECT_CONTEXT.md`: Express 백엔드 상세 문서 작성
    - 요청 처리 흐름
    - 에러 처리 규칙
    - Validation 규칙
    - 인증/인가
    - DB 접근 규칙
    - API 스펙
    - 로깅/모니터링
    - 환경변수 표
  - `_docs/DECISIONS.md`: 아키텍처 결정 기록 (ADR) 작성
    - ADR-0001: Express + Sequelize + PostgreSQL 스택 선택
    - ADR-0002: JWT 기반 인증 + Refresh Token Rotation
    - ADR-0003: express-validator를 사용한 요청 검증
    - ADR-0004: Controller-Service-Model 계층 구조
    - ADR-0005: Sequelize 트랜잭션 사용
    - ADR-0006: Refresh Token을 DB에 해시값으로 저장
    - ADR-0007: 카카오 OAuth 2가지 방식 지원
    - ADR-0008: 근무 템플릿 버전 관리 시스템
    - ADR-0009: Global Error Handler 사용
    - ADR-0010: Soft Delete 사용
  - `_docs/WORKLOG.md`: 작업 일지 템플릿 작성
- **파일**:
  - `_docs/PROJECT_CONTEXT.md`
  - `_docs/DECISIONS.md`
  - `_docs/WORKLOG.md`
- **테스트**: 문서 내용 검증 (코드베이스와 일치 확인)
- **롤백**: 문서 삭제 또는 이전 버전으로 복원
- **다음**:
  - Swagger/OpenAPI 문서화 추가
  - 단위 테스트 작성
  - 에러 로깅 중앙화 (Winston 등)

---

## 작업 템플릿

### [TODO] 작업 제목

- **목적**: 왜 이 작업을 하는지
- **변경**: 무엇을 변경했는지
- **파일**: 변경된 파일 목록
- **테스트**: 무엇을 테스트했는지
- **롤백**: 어떻게 되돌릴지
- **다음**: 다음 단계 작업

### [IN_PROGRESS] 작업 제목

- **목적**: ...
- **변경**: ...
- **파일**: ...
- **테스트**: ...
- **롤백**: ...
- **다음**: ...

### [DONE] 작업 제목

- **목적**: ...
- **변경**: ...
- **파일**: ...
- **테스트**: ...
- **롤백**: ...
- **다음**: ...

---

## 작업 규칙

1. **작업 시작 시**: `[TODO]` 상태로 항목 생성
2. **작업 중**: `[IN_PROGRESS]` 상태로 변경
3. **작업 완료**: `[DONE]` 상태로 변경 및 결과 기록
4. **날짜별 섹션**: 최근 작업이 위에 오도록 정렬
5. **상세 기록**: 목적, 변경, 파일, 테스트, 롤백, 다음 단계 모두 기록
