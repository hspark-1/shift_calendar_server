# 공개 배포 원칙

이 문서는 공개 저장소에서 공유할 수 있는 애플리케이션 배포 경계만 정의합니다. 환경별 인프라 구성, 호스트 경로, runner, proxy, registry, 실제 도메인과 secret 위치는 별도 비공개 문서에서 관리합니다.

## 개발/배포 브랜치 병합 원칙 (2026-11-13)

- 일반 제품 변경은 공개 `origin/develop`에 커밋·푸시하고 비공개 `deploy/main`은 해당 develop을 실제 merge commit으로 병합해 배포한다. 제품 변경을 cherry-pick하거나 파일만 선별 복사한 상태로 배포하지 않는다.
- 병합 결과에 공개 develop 커밋이 ancestor로 포함되는지 확인하고 merge 양쪽 parent를 기록한다. 원격 이력 force push/rebase는 하지 않는다.
- 충돌은 제품 코드/계약의 최신 정책과 비공개 배포 설정을 함께 보존하도록 파일별로 해결한다. 비공개 workflow/secret/운영 파일을 공개 develop으로 역병합하지 않는다.
- 병합되는 전체 제품 변경의 DB/env/구형 앱 호환을 확인하고, 사전 검증·CI·Stage/운영 health를 통과한 뒤 완료로 기록한다. SQL은 필요한 증분 migration만 별도 확인하며 배포 과정에서 final_schema.sql을 실행하지 않는다.

2026-12-06 재확인: 분리 목적은 공개 개발 이력과 비공개 배포 설정을 단방향으로 통합하는 것이다. 선별 패치 적용으로 대체하지 않는다. 실제 제품 배포 시 다음을 순서대로 확인한다.

1. develop에서 개발·테스트·커밋 후 `git push origin develop`.
2. `git fetch origin develop`, `git fetch deploy main` 후 깨끗한 main에서 `git merge --ff-only deploy/main`으로 배포 기준 동기화.
3. `git merge --no-ff origin/develop`으로 실제 병합. 충돌은 공개 제품 변경과 기존 private 배포 자료를 보존하도록 해결한다. 이미 포함된 develop 커밋은 중복 병합하지 않는다.
4. `git merge-base --is-ancestor origin/develop HEAD`가 성공하는지 확인하고 실제 merge commit은 `git rev-list --parents -n 1 HEAD`로 양쪽 parent를 기록한다. 전체 변경/테스트/민감정보 경계를 검증한다.
5. `git push deploy main` 후 자동 CI와 Stage·운영 배포/health를 확인한다.

공개 origin에는 develop만 푸시하는 것을 원칙으로 한다. 비공개 main의 역병합·force push·이력 재작성은 금지한다. 기존 선별 반영으로 미병합된 변경이 있다면 전체 영향 및 충돌 해결을 확인해야 한다. 부분 배포는 사용자 명시 요청이 있는 예외로만 처리한다.


## 배포 전 검증

```bash
npm ci
npm test
npm run build
npm audit --audit-level=high
```

- `.env.example`에는 빈 값 또는 명시적 placeholder만 둡니다.
- private key, service account JSON, 실제 DB·Redis·OAuth credential은 Git에 저장하지 않습니다.
- API와 worker에 필요한 환경변수는 `src/config/environment.ts`에서 시작 전에 검증합니다.

## DB 변경

- `migrations/`의 범용 SQL은 개발자가 대상 DB와 백업을 확인한 뒤 수동으로 실행합니다.
- API 시작 과정에서 migration이나 `sequelize.sync()`를 실행하지 않습니다.
- add-only migration을 우선하고 애플리케이션 롤백 동안 신규 nullable 컬럼·테이블을 유지합니다.
- rollback SQL은 데이터 존재 여부와 별도 승인 조건을 확인한 경우에만 사용합니다.

## 애플리케이션 롤백

1. 신규 기능 flag를 비활성화합니다.
2. 직전 검증 이미지로 애플리케이션을 복구합니다.
3. liveness와 PostgreSQL readiness를 확인합니다.
4. add-only DB 객체는 즉시 삭제하지 않습니다.

## 공개/비공개 경계

공개 저장소에 포함할 수 있는 항목:

- 애플리케이션 소스와 테스트
- 범용 migration과 rollback guard
- OpenAPI와 환경변수 이름
- 공급자 독립적인 운영 원칙

비공개로 관리할 항목:

- 환경별 workflow, Compose와 proxy 설정
- 실제 호스트·포트·경로·runner·registry 식별자
- DB·Redis·OAuth·Firebase 실제 값
- private key, service account와 암호화 키
- 환경별 실행 기록과 백업 식별자
