const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const { once } = require("node:events");
const { sequelize } = require("../dist/config/database.js");
const { Group, GroupInvitation, GroupMember, Notification, User } = require("../dist/models/index.js");
const group_routes = require("../dist/routes/groupRoutes.js").default;
const { requestContextMiddleware } = require("../dist/middlewares/requestContext.js");

const {
  getInclusiveDateRangeDays,
  hasGroupPermission,
  isValidIanaTimezone,
  normalizeGroupName,
  normalizeGroupTimezone,
} = require("../dist/services/groupService.js");
const {
  formatDbDate,
  formatDbTime,
  formatShiftTypeColor,
} = require("../dist/utils/calendarSerialization.js");
const {
  group_error_http_map,
} = require("../dist/controllers/groupController.js");

const local_migration_files = [
  "migrations/add_group_feature.sql",
  "migrations/rollback_group_feature.sql",
  "migrations/stage_group_feature_preflight.sql",
  "migrations/stage_apply_group_feature.sql",
  "migrations/stage_group_feature_postflight.sql",
  "migrations/pgadmin_stage_add_group_feature.sql",
];
const present_local_migration_files = local_migration_files.filter(
  (relative_path) => fs.existsSync(path.join(__dirname, "..", relative_path)),
);

function assertLocalMigrationSetComplete() {
  assert.equal(
    present_local_migration_files.length,
    local_migration_files.length,
    `그룹 migration 로컬 산출물이 일부만 존재합니다. expected=${local_migration_files.join(",")} present=${present_local_migration_files.join(",")}`,
  );
}

test("그룹 이름은 trim 후 1~50자만 허용한다", () => {
  assert.equal(normalizeGroupName("  우리 병동  "), "우리 병동");
  assert.equal(normalizeGroupName("😀".repeat(50)), "😀".repeat(50));
  assert.throws(() => normalizeGroupName("   "), /INVALID_GROUP_NAME/);
  assert.throws(() => normalizeGroupName("가".repeat(51)), /INVALID_GROUP_NAME/);
  assert.throws(() => normalizeGroupName("😀".repeat(51)), /INVALID_GROUP_NAME/);
});

test("IANA timezone을 검증하고 Asia/Seoul을 허용한다", () => {
  assert.equal(isValidIanaTimezone("Asia/Seoul"), true);
  assert.equal(isValidIanaTimezone("UTC"), true);
  assert.equal(isValidIanaTimezone("Not/A_Timezone"), false);
  assert.equal(normalizeGroupTimezone("Asia/Seoul"), "Asia/Seoul");
  assert.throws(
    () => normalizeGroupTimezone("Asia/Invalid"),
    /INVALID_GROUP_TIMEZONE/,
  );
});

test("날짜 범위는 양 끝 포함이며 윤년과 월 경계를 계산한다", () => {
  assert.equal(getInclusiveDateRangeDays("2028-02-29", "2028-02-29"), 1);
  assert.equal(getInclusiveDateRangeDays("2028-02-28", "2028-03-01"), 3);
  assert.equal(getInclusiveDateRangeDays("2026-06-01", "2026-09-08"), 100);
  assert.throws(
    () => getInclusiveDateRangeDays("2026-02-30", "2026-03-01"),
    /INVALID_DATE_RANGE/,
  );
  assert.throws(
    () => getInclusiveDateRangeDays("2026-03-02", "2026-03-01"),
    /INVALID_DATE_RANGE/,
  );
});

test("그룹 역할 매트릭스가 OWNER/ADMIN/MEMBER 경계를 지킨다", () => {
  assert.equal(hasGroupPermission("MEMBER", "VIEW"), true);
  assert.equal(hasGroupPermission("MEMBER", "UPDATE"), false);
  assert.equal(hasGroupPermission("ADMIN", "INVITE"), true);
  assert.equal(hasGroupPermission("ADMIN", "REMOVE_MEMBER", "MEMBER"), true);
  assert.equal(hasGroupPermission("ADMIN", "REMOVE_MEMBER", "ADMIN"), false);
  assert.equal(hasGroupPermission("OWNER", "CHANGE_ROLE"), true);
  assert.equal(hasGroupPermission("ADMIN", "TRANSFER_OWNER"), false);
});

test("캘린더 날짜·시간·색상 직렬화 계약을 유지한다", () => {
  assert.equal(formatDbDate("2026-07-29"), "2026-07-29");
  assert.equal(formatDbTime("07:00"), "07:00:00");
  assert.equal(formatDbTime("07:00:00.000"), "07:00:00");
  assert.equal(formatShiftTypeColor("#FF9500"), "#FFFF9500");
  assert.equal(formatShiftTypeColor("#80FF9500"), "#80FF9500");
  assert.equal(formatShiftTypeColor("invalid"), null);
});

test("OpenAPI는 실제 그룹 path와 개인정보 없는 공통 schema를 제공한다", () => {
  const spec = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "..", "src", "openapi", "groupOpenApi.json"),
      "utf8",
    ),
  );
  assert.equal(spec.openapi, "3.0.3");
  const paths = Object.keys(spec.paths).sort();
  assert.deepEqual(paths, [
    "/group-invitations/received",
    "/group-invitations/{invitation_id}/cancel",
    "/group-invitations/{invitation_id}/respond",
    "/groups",
    "/groups/{group_id}",
    "/groups/{group_id}/calendar/range",
    "/groups/{group_id}/invitations",
    "/groups/{group_id}/leave",
    "/groups/{group_id}/members/{user_id}",
    "/groups/{group_id}/owner",
  ]);
  const serialized = JSON.stringify(spec.components.schemas);
  assert.doesNotMatch(serialized, /"email"/);
  assert.doesNotMatch(serialized, /"phone"/);
  assert.match(serialized, /owner_user_id/);
  assert.match(serialized, /\^#\[0-9A-F\]\{8\}\$/);
  assert.equal(
    spec.components.schemas.GroupDetail.required.includes("members_preview"),
    false,
  );
  assert.deepEqual(spec.paths["/group-invitations/{invitation_id}/respond"].put.responses["409"].content["application/json"].examples.canceled.value, {
    success: false,
    error: { code: "GROUP_INVITATION_ALREADY_PROCESSED", message: "취소된 그룹 초대입니다." },
  });
});

test("모든 그룹 도메인 오류의 HTTP status 매핑을 고정한다", () => {
  const expected_statuses = {
    INVALID_GROUP_NAME: 400,
    INVALID_GROUP_TIMEZONE: 400,
    INVALID_DATE_RANGE: 400,
    GROUP_CALENDAR_RANGE_TOO_LARGE: 400,
    INVALID_GROUP_INVITATION_ACTION: 400,
    INVALID_GROUP_MEMBER_ROLE: 400,
    GROUP_PERMISSION_DENIED: 403,
    GROUP_NOT_FOUND: 404,
    GROUP_MEMBER_NOT_FOUND: 404,
    GROUP_INVITATION_NOT_FOUND: 404,
    GROUP_MEMBER_ALREADY_EXISTS: 409,
    GROUP_INVITATION_ALREADY_PENDING: 409,
    GROUP_INVITATION_ALREADY_PROCESSED: 409,
    GROUP_INVITATION_EXPIRED: 409,
    GROUP_INVITEE_NOT_FRIEND: 409,
    GROUP_MEMBER_LIMIT_REACHED: 409,
    GROUP_OWNER_CANNOT_LEAVE: 409,
    GROUP_OWNER_CANNOT_BE_REMOVED: 409,
    INVALID_GROUP_OWNER_TRANSFER: 409,
  };
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(group_error_http_map).map(([code, value]) => [
        code,
        value.status,
      ]),
    ),
    expected_statuses,
  );
});

test("취소된 초대 지연 응답은 실제 route에서 상태 충돌로 기록하고 500만 오류로 기록한다", async (t) => {
  const actor_user_id = crypto.randomUUID();
  const group_id = crypto.randomUUID();
  const invitation_id = crypto.randomUUID();
  const transaction = { LOCK: { UPDATE: "UPDATE" } };
  const private_marker = "private-database-error-details";
  let invitation_status = "CANCELED";
  let fail_db = false;
  const previous_secret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "local-group-invitation-test";
  t.after(() => {
    if (previous_secret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previous_secret;
  });
  t.mock.method(User, "findByPk", async () => ({ user_id: actor_user_id, account_status: "ACTIVE" }));
  t.mock.method(sequelize, "transaction", async (callback) => callback(transaction));
  t.mock.method(Group, "findOne", async (options) => {
    assert.equal(options.lock, transaction.LOCK.UPDATE);
    if (fail_db) throw new Error(private_marker);
    return { group_id };
  });
  t.mock.method(GroupInvitation, "findOne", async (options) => {
    assert.deepEqual(options.where, { invitation_id, invitee_user_id: actor_user_id });
    if (options.transaction) assert.equal(options.lock, transaction.LOCK.UPDATE);
    if (invitation_status === null) return null;
    return { invitation_id, group_id, status: invitation_status };
  });
  const member_create = t.mock.method(GroupMember, "create", async () => assert.fail("멤버 생성 금지"));
  const notification_create = t.mock.method(Notification, "create", async () => assert.fail("결과 알림 생성 금지"));
  const stdout = t.mock.method(console, "log", () => {});
  const stderr = t.mock.method(console, "error", () => {});
  const logs = (mock) => mock.mock.calls.map(({ arguments: args }) => JSON.parse(args[0]));

  const app = express();
  app.use(requestContextMiddleware, express.json());
  app.use("/api/v1", group_routes);
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  const token = jwt.sign({ user_id: actor_user_id }, process.env.JWT_SECRET);
  async function respond(action, request_id) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/group-invitations/${invitation_id}/respond`, {
      method: "PUT",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "x-request-id": request_id },
      body: JSON.stringify({ action }),
    });
    assert.equal(response.headers.get("x-request-id"), request_id);
    return { status: response.status, body: await response.json() };
  }

  for (const action of ["accept", "reject"]) {
    const request_id = `canceled-${action}`;
    const response = await respond(action, request_id);
    assert.deepEqual(response, {
      status: 409,
      body: { success: false, error: { code: "GROUP_INVITATION_ALREADY_PROCESSED", message: "취소된 그룹 초대입니다." } },
    });
    const event = logs(stdout).find((entry) => entry.request_id === request_id);
    assert.equal(event.level, "info");
    assert.equal(event.result, "denied");
    assert.equal(event.action, "invitation_respond");
    assert.equal(event.group_id, group_id);
    assert.equal(event.invitation_id, invitation_id);
    assert.equal(event.http_status, 409);
    assert.equal(event.error_code, response.body.error.code);
    assert.equal(event.error_message, response.body.error.message);
  }
  invitation_status = "ACCEPTED";
  const processed = await respond("accept", "already-processed");
  assert.equal(processed.status, 409);
  assert.equal(processed.body.error.message, "이미 처리된 그룹 초대입니다.");
  assert.equal(logs(stdout).find((entry) => entry.request_id === "already-processed").level, "info");
  invitation_status = null;
  assert.equal((await respond("accept", "not-found")).status, 404);
  assert.equal(logs(stdout).find((entry) => entry.request_id === "not-found").error_code, "GROUP_INVITATION_NOT_FOUND");
  assert.equal(stderr.mock.callCount(), 0);
  assert.equal(member_create.mock.callCount(), 0);
  assert.equal(notification_create.mock.callCount(), 0);

  invitation_status = "PENDING";
  fail_db = true;
  const failure = await respond("accept", "db-failure");
  assert.equal(failure.status, 500);
  assert.equal(failure.body.error.code, "INTERNAL_SERVER_ERROR");
  const error_event = logs(stderr).find((entry) => entry.context === "group_api");
  assert.equal(error_event.request_id, "db-failure");
  assert.equal(error_event.result, "error");
  assert.equal(error_event.level, "error");
  assert.equal(error_event.http_status, 500);
  assert.equal(error_event.invitation_id, invitation_id);
  assert.equal(error_event.error_code, "INTERNAL_SERVER_ERROR");
  assert.equal(error_event.error_message, failure.body.error.message);
  assert.ok(logs(stderr).some((entry) => entry.context === "group_controller_failed"));
  assert.doesNotMatch(JSON.stringify([failure, logs(stdout), logs(stderr)]), new RegExp(private_marker));
});

const migration_static_test =
  present_local_migration_files.length === 0 ? test.skip : test;

migration_static_test("migration은 preflight, 제약, postflight, 명시적 rollback 확인을 포함한다", () => {
  assertLocalMigrationSetComplete();
  const migration = fs.readFileSync(
    path.join(__dirname, "..", "migrations", "add_group_feature.sql"),
    "utf8",
  );
  const rollback = fs.readFileSync(
    path.join(__dirname, "..", "migrations", "rollback_group_feature.sql"),
    "utf8",
  );
  assert.match(migration, /existing_objects IS NOT NULL/);
  assert.match(migration, /uq_group_members_active_owner/);
  assert.match(migration, /uq_group_invitations_pending/);
  assert.match(migration, /ck_group_invitations_response/);
  assert.match(migration, /information_schema\.columns/);
  assert.match(migration, /pg_indexes/);
  assert.match(rollback, /confirm_group_feature_drop/);
  assert.match(rollback, /RAISE EXCEPTION/);
  assert.doesNotMatch(rollback, /\\quit/);
  assert.ok(
    rollback.indexOf("DROP TABLE group_invitations") <
      rollback.indexOf("DROP TABLE group_members"),
  );
  assert.ok(
    rollback.indexOf("DROP TABLE group_members") <
      rollback.indexOf("DROP TABLE groups"),
  );
});

migration_static_test("Stage migration wrapper는 DB·백업·checksum 승인과 strict 감사를 강제한다", () => {
  assertLocalMigrationSetComplete();
  const migration = fs.readFileSync(
    path.join(__dirname, "..", "migrations", "add_group_feature.sql"),
    "utf8",
  );
  const preflight = fs.readFileSync(
    path.join(
      __dirname,
      "..",
      "migrations",
      "stage_group_feature_preflight.sql",
    ),
    "utf8",
  );
  const apply = fs.readFileSync(
    path.join(
      __dirname,
      "..",
      "migrations",
      "stage_apply_group_feature.sql",
    ),
    "utf8",
  );
  const postflight = fs.readFileSync(
    path.join(
      __dirname,
      "..",
      "migrations",
      "stage_group_feature_postflight.sql",
    ),
    "utf8",
  );
  const pgadmin = fs.readFileSync(
    path.join(
      __dirname,
      "..",
      "migrations",
      "pgadmin_stage_add_group_feature.sql",
    ),
    "utf8",
  );
  const migration_sha256 = crypto
    .createHash("sha256")
    .update(migration)
    .digest("hex");

  assert.match(preflight, /expected_database/);
  assert.match(preflight, /server_version_num/);
  assert.match(preflight, /pg_is_in_recovery/);
  assert.match(preflight, /v_visible_work_shifts_for_friend/);
  assert.match(preflight, /conflicting_index_names/);
  assert.match(apply, /confirm_stage_group_migration/);
  assert.match(apply, /backup_reference/);
  assert.match(apply, new RegExp(migration_sha256));
  assert.match(apply, /pg_try_advisory_lock/);
  assert.match(apply, /SET lock_timeout = '5s'/);
  assert.match(apply, /SET search_path = public, pg_catalog/);
  assert.match(apply, /\\ir stage_group_feature_preflight\.sql/);
  assert.match(apply, /\\ir add_group_feature\.sql/);
  assert.match(apply, /\\ir stage_group_feature_postflight\.sql/);
  assert.match(postflight, /전체 컬럼 수가 27개/);
  assert.match(postflight, /missing_or_invalid_constraints/);
  assert.match(postflight, /missing_or_invalid_indexes/);
  assert.match(postflight, /missing_comments/);
  assert.match(postflight, /expect_group_tables_empty/);
  assert.doesNotMatch(`${preflight}\n${apply}\n${postflight}`, /\\quit/);
  assert.doesNotMatch(pgadmin, /^\s*\\/m);
  assert.match(pgadmin, /^BEGIN;/m);
  assert.match(pgadmin, /^COMMIT;/m);
  assert.match(pgadmin, /REPLACE_WITH_ACTUAL_STAGE_DB_NAME/);
  assert.match(pgadmin, /APPLY_GROUP_FEATURE_TO_STAGE/);
  assert.match(pgadmin, /pg_try_advisory_xact_lock/);
  assert.match(pgadmin, /SET LOCAL search_path = public, pg_catalog/);
  assert.match(pgadmin, /CREATE TABLE public\.groups/);
  assert.match(pgadmin, /CREATE TABLE public\.group_members/);
  assert.match(pgadmin, /CREATE TABLE public\.group_invitations/);
  assert.match(pgadmin, /전체 컬럼 수가 27개/);
  assert.match(pgadmin, /cardinality\(constraint_names\) <> 20/);
  assert.match(pgadmin, /cardinality\(index_names\) <> 11/);
  assert.match(pgadmin, new RegExp(migration_sha256));
});
