const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

if (process.env.RUN_SHIFT_ALARM_INTEGRATION !== "true") {
  test("근무 알람 PostgreSQL 통합 시험은 명시적으로 활성화한다", { skip: true }, () => {});
  return;
}

const isolated_database =
  process.env.DB_HOST === "127.0.0.1" &&
  process.env.DB_PORT === "55432" &&
  process.env.DB_NAME === "shift_calendar_group_debug" &&
  process.env.DB_USER === "group_debug";
if (!isolated_database || process.env.SHIFT_ALARM_INTEGRATION_ALLOW_SCHEMA_RESET !== "true") {
  test("근무 알람 통합 시험은 고정된 격리 DB에서만 실행한다", () => {
    assert.fail("SHIFT_ALARM_INTEGRATION_ALLOW_SCHEMA_RESET=true 및 고정 127.0.0.1:55432 격리 DB 연결 필요");
  });
  return;
}

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "shift-alarm-integration-access-secret";
process.env.API_DOCS_ENABLED = "true";
process.env.WORK_SHIFT_CACHE_ENABLED = "false";

const { Client } = require("pg");
const jwt = require("jsonwebtoken");
const { sequelize } = require("../dist/config/database");
const { app } = require("../dist/index");
const {
  User, ShiftTemplateVersion, ShiftTypeSchedule, WorkShift,
  Friendship, FriendLevelSetting, Group, GroupMember, WorkShiftMonthState,
} = require("../dist/models");
const { createDefaultShiftTemplate } = require("../dist/services/shiftTemplateService");

const root = path.join(__dirname, "..");
const sql = (filename) => fs.readFileSync(path.join(root, filename), "utf8").replace(/^\\set .*$/gm, "");
const migration = sql("migrations/add_shift_type_alarm_settings.sql");
const default_settings = {
  alarm_enabled: false,
  alarm_minutes_before: 30,
  alarm_repeat_interval_minutes: 5,
  alarm_repeat_count: 1,
};
const settings = {
  alarm_enabled: true,
  alarm_minutes_before: 30,
  alarm_repeat_interval_minutes: 5,
  alarm_repeat_count: 3,
};
const date_range = "start_date=2026-12-01&end_date=2027-01-02";
const work_url = "/work-shifts?" + date_range;
const alarm_url = work_url + "&include_alarm_settings=true";
const client = new Client({
  host: process.env.DB_HOST, port: Number(process.env.DB_PORT), database: process.env.DB_NAME,
  user: process.env.DB_USER, password: process.env.DB_PASSWORD, ssl: false,
});

let server;
let base_url;
let owner;
let viewer;
let incomplete_user;
let template;
let primary_type;
let off_type;
let duplicate_type;

function pickSettings(shift_type) {
  return Object.fromEntries(Object.keys(default_settings).map((field) => [field, shift_type[field]]));
}

async function request(route, { user = owner, method = "GET", body, headers } = {}) {
  const response = await fetch(base_url + "/api/v1" + route, {
    method,
    headers: {
      ...headers,
      ...(user ? { Authorization: "Bearer " + jwt.sign({ user_id: user.user_id }, process.env.JWT_SECRET) } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return {
    headers: response.headers,
    status: response.status,
    body: response.status === 304 ? undefined : await response.json(),
  };
}

async function applyMigration() {
  try {
    await client.query(migration);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

test.before(async () => { await client.connect(); });

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await sequelize.close();
  await client.end();
});

test("증분 SQL은 기존 행과 참조를 보존하며 정의 불일치를 거절한다", async () => {
  await client.query(sql("test/fixtures/cacheIntegrationSchema.sql"));
  await client.query(`
    INSERT INTO users (user_id, email, name)
    VALUES ('10000000-0000-0000-0000-000000000001', 'legacy@example.test', 'Legacy');
    INSERT INTO shift_templates (template_id, owner_user_id, name)
    VALUES ('10000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'Legacy');
    INSERT INTO shift_template_versions (template_version_id, template_id, version_no, created_by_user_id)
    VALUES ('10000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', 1, '10000000-0000-0000-0000-000000000001');
    INSERT INTO shift_types (shift_type_id, template_id, code, name)
    VALUES ('10000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000002', 'D', 'Legacy Day');
    INSERT INTO shift_type_schedules (schedule_id, shift_type_id, template_version_id)
    VALUES ('10000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000003');
    INSERT INTO work_shifts (owner_user_id, work_date, schedule_id, created_by_user_id)
    VALUES ('10000000-0000-0000-0000-000000000001', '2026-12-01', '10000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000001');
  `);
  const links = `
    SELECT ws.work_shift_id, ws.owner_user_id, ws.schedule_id, st.shift_type_id, st.template_id, st.code, st.name
    FROM work_shifts ws JOIN shift_type_schedules s USING (schedule_id) JOIN shift_types st USING (shift_type_id)
  `;
  const before = (await client.query(links)).rows;
  await applyMigration();
  assert.deepEqual((await client.query(links)).rows, before);
  assert.deepEqual((await client.query("SELECT alarm_enabled, alarm_minutes_before, alarm_repeat_interval_minutes, alarm_repeat_count FROM shift_types")).rows, [default_settings]);
  const inserted = await client.query("INSERT INTO shift_types(template_id, code, name) VALUES ($1, 'E', 'Legacy Insert') RETURNING *", [before[0].template_id]);
  assert.deepEqual(pickSettings(inserted.rows[0]), default_settings);
  assert.equal((await client.query("SELECT count(*)::int AS count FROM shift_types WHERE alarm_enabled")).rows[0].count, 0);

  for (const assignment of [
    "alarm_repeat_count = 6", "alarm_minutes_before = 0",
    "alarm_repeat_interval_minutes = 1441", "alarm_repeat_count = 2, alarm_minutes_before = 5",
    "alarm_repeat_count = 2147483647, alarm_repeat_interval_minutes = 2147483647",
  ]) {
    await assert.rejects(client.query("UPDATE shift_types SET " + assignment), { code: "23514", constraint: "ck_shift_types_alarm_settings" });
  }
  await assert.rejects(client.query("UPDATE shift_types SET alarm_enabled = NULL"), { code: "23502" });
  await client.query("UPDATE shift_types SET alarm_enabled = true, alarm_repeat_count = 5, alarm_minutes_before = 1440");
  await applyMigration();
  assert.equal((await client.query("SELECT count(*)::int AS count FROM shift_types WHERE alarm_enabled AND alarm_repeat_count = 5")).rows[0].count, 2);

  await client.query("ALTER TABLE shift_types ALTER COLUMN alarm_repeat_count SET DEFAULT 2");
  await assert.rejects(applyMigration(), /alarm_repeat_count has an unexpected definition/);
  await client.query("ALTER TABLE shift_types ALTER COLUMN alarm_repeat_count SET DEFAULT 1, ALTER COLUMN alarm_enabled DROP NOT NULL");
  await assert.rejects(applyMigration(), /alarm_enabled has an unexpected definition/);
  await client.query("ALTER TABLE shift_types ALTER COLUMN alarm_enabled SET NOT NULL");

  const check_query = "SELECT pg_get_constraintdef(oid) AS definition, convalidated FROM pg_constraint WHERE conrelid = 'shift_types'::regclass AND conname = 'ck_shift_types_alarm_settings'";
  const { definition } = (await client.query(check_query)).rows[0];
  await client.query("ALTER TABLE shift_types DROP CONSTRAINT ck_shift_types_alarm_settings, ADD CONSTRAINT ck_shift_types_alarm_settings CHECK (alarm_repeat_count > 0)");
  await assert.rejects(applyMigration(), /ck_shift_types_alarm_settings has an unexpected definition/);
  await client.query("ALTER TABLE shift_types DROP CONSTRAINT ck_shift_types_alarm_settings, ADD CONSTRAINT ck_shift_types_alarm_settings " + definition + " NOT VALID");
  await applyMigration();
  assert.equal((await client.query(check_query)).rows[0].convalidated, true);

  // 실제 알람 설정 손실을 수반하는 하향 SQL은 이 격리 fixture에서만 확인한다.
  await client.query(`
    ALTER TABLE public.shift_types DROP CONSTRAINT ck_shift_types_alarm_settings,
      DROP COLUMN alarm_enabled, DROP COLUMN alarm_minutes_before,
      DROP COLUMN alarm_repeat_interval_minutes, DROP COLUMN alarm_repeat_count
  `);
  assert.deepEqual((await client.query(links)).rows, before);
  await client.query("ALTER TABLE shift_types ADD COLUMN alarm_enabled text NOT NULL DEFAULT 'false'");
  await assert.rejects(applyMigration(), /alarm_enabled has an unexpected definition/);
  const columns = await client.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'shift_types' AND column_name LIKE 'alarm_%'");
  assert.deepEqual(columns.rows, [{ column_name: "alarm_enabled" }]);
});

test("초기화 DDL과 실제 HTTP에서 인증·알람 생성·부분 수정 계약을 지킨다", async () => {
  await client.query(sql("migrations/final_schema.sql"));
  await applyMigration();
  const createUser = (name, completed) => User.create({
    email: name + "@shift-alarm.test", name, timezone: "Asia/Seoul",
    profile_completed_at: completed ? new Date() : null,
  });
  [owner, viewer, incomplete_user] = await Promise.all([
    createUser("owner", true), createUser("viewer", true), createUser("incomplete", false),
  ]);
  const default_template = await createDefaultShiftTemplate(owner.user_id);
  template = default_template.template;
  await default_template.version.update({ effective_from: new Date("2026-01-01") });
  await createDefaultShiftTemplate(viewer.user_id);
  await new Promise((resolve) => { server = app.listen(0, "127.0.0.1", resolve); });
  base_url = "http://127.0.0.1:" + server.address().port;

  assert.equal((await request(alarm_url, { user: null })).status, 401);
  for (const [route, method] of [[alarm_url, "GET"], ["/shift-types", "GET"], ["/shift-types", "POST"]]) {
    const incomplete = await request(route, { user: incomplete_user, method });
    assert.equal(incomplete.status, 400);
    assert.equal(incomplete.body.error.code, "PROFILE_SETUP_REQUIRED");
  }
  const list = await request("/shift-types");
  assert.equal(list.status, 200);
  assert.equal(list.body.data.shift_types.length, 4);
  for (const shift_type of list.body.data.shift_types) assert.deepEqual(pickSettings(shift_type), default_settings);
  primary_type = list.body.data.shift_types.find((row) => row.code === "D");
  off_type = list.body.data.shift_types.find((row) => row.code === "OFF");

  const created = await request("/shift-types", {
    method: "POST",
    body: { code: "D", name: "같은 코드", color: "#ffffaa00", start_time: "13:00:00", end_time: "22:00:00", alarm_enabled: true, alarm_minutes_before: 1440, alarm_repeat_interval_minutes: 1440 },
  });
  assert.equal(created.status, 201);
  duplicate_type = created.body.data;
  assert.deepEqual(pickSettings(duplicate_type), { ...default_settings, alarm_enabled: true, alarm_minutes_before: 1440, alarm_repeat_interval_minutes: 1440 });
  assert.equal(duplicate_type.color, "#FFFFAA00");
  assert.equal(duplicate_type.start_time, "13:00:00");

  const type_url = "/shift-types/" + primary_type.shift_type_id;
  const forbidden = await request(type_url, { user: viewer, method: "PUT", body: settings });
  assert.equal(forbidden.status, 403);
  const update = (body) => request(type_url, { method: "PUT", body });
  assert.deepEqual(pickSettings((await update(settings)).body.data), settings);
  assert.deepEqual(pickSettings((await update({ alarm_enabled: false })).body.data), { ...settings, alarm_enabled: false });
  assert.deepEqual(pickSettings((await update({ name: "구버전 편집", color: "#FF010203" })).body.data), { ...settings, alarm_enabled: false });
  for (const body of [
    { alarm_enabled: "true" }, { alarm_enabled: null }, { alarm_enabled: 1 },
    { alarm_minutes_before: 0 }, { alarm_minutes_before: 1441 }, { alarm_minutes_before: "30" },
    { alarm_repeat_interval_minutes: 0 }, { alarm_repeat_interval_minutes: 1441 },
    { alarm_repeat_interval_minutes: 5.5 }, { alarm_repeat_count: null },
    { alarm_repeat_count: 6 }, { alarm_repeat_count: 0 }, { alarm_minutes_before: 10 },
  ]) {
    const invalid = await update(body);
    assert.equal(invalid.status, 400);
    assert.equal(invalid.body.error.code, "INVALID_SHIFT_ALARM_SETTINGS");
  }
  const invalid_create = await request("/shift-types", {
    method: "POST", body: { code: "X", name: "잘못된 알람", alarm_repeat_count: 3, alarm_minutes_before: 10 },
  });
  assert.equal(invalid_create.status, 400);
  assert.equal(invalid_create.body.error.code, "INVALID_SHIFT_ALARM_SETTINGS");
  const valid_edge = await update({ alarm_repeat_count: 5, alarm_repeat_interval_minutes: 1, alarm_minutes_before: 5 });
  assert.equal(valid_edge.status, 200);
  assert.equal(valid_edge.body.data.alarm_repeat_count, 5);

  const deleted = await request("/shift-types", { method: "POST", body: { code: "X", name: "삭제 예정" } });
  assert.deepEqual(pickSettings(deleted.body.data), default_settings);
  const deleted_url = "/shift-types/" + deleted.body.data.shift_type_id;
  assert.equal((await request(deleted_url, { method: "DELETE" })).status, 200);
  assert.equal((await request(deleted_url, { method: "PUT", body: settings })).status, 404);

  await update({ alarm_minutes_before: 30, alarm_repeat_interval_minutes: 5, alarm_repeat_count: 1 });
  const concurrent = await Promise.all([
    update({ alarm_repeat_count: 5 }),
    update({ alarm_minutes_before: 20 }),
  ]);
  assert.deepEqual(concurrent.map((result) => result.status).sort(), [200, 400]);
  assert.equal(concurrent.find((result) => result.status === 400).body.error.code, "INVALID_SHIFT_ALARM_SETTINGS");
  const smallest = await update({ alarm_minutes_before: 1, alarm_repeat_count: 1 });
  assert.equal(smallest.status, 200);
  await update(settings);

  // 직접 DB CHECK 오류도 같은 제약만 입력 오류로 매핑한다.
  await client.query(`CREATE OR REPLACE FUNCTION test_shift_alarm_check() RETURNS trigger AS $$
    BEGIN NEW.alarm_repeat_count := 6; RETURN NEW; END;
  $$ LANGUAGE plpgsql;
  CREATE TRIGGER test_shift_alarm_check BEFORE UPDATE ON shift_types
    FOR EACH ROW EXECUTE FUNCTION test_shift_alarm_check()`);
  try {
    const db_rejection = await update({ alarm_enabled: false });
    assert.equal(db_rejection.status, 400);
    assert.equal(db_rejection.body.error.code, "INVALID_SHIFT_ALARM_SETTINGS");
  } finally {
    await client.query("DROP TRIGGER test_shift_alarm_check ON shift_types; DROP FUNCTION test_shift_alarm_check()");
  }
});

test("예약용 조회는 한 쿼리로 실제 근무 시간과 타입 설정을 읽고 공유 응답을 격리한다", async () => {
  const version = await ShiftTemplateVersion.create({
    template_id: template.template_id, version_no: 2, effective_from: new Date("2027-01-01"),
    created_by_user_id: owner.user_id,
  });
  const latest = await ShiftTypeSchedule.create({
    shift_type_id: primary_type.shift_type_id, template_version_id: version.template_version_id,
    start_time: "09:00:00", end_time: "18:00:00", duration_minutes: 540,
  });
  async function addShift(type_id, work_date, schedule_id, deleted_at = null) {
    const linked_schedule = schedule_id || (await ShiftTypeSchedule.findOne({ where: { shift_type_id: type_id } })).schedule_id;
    return WorkShift.create({
      owner_user_id: owner.user_id, created_by_user_id: owner.user_id, schedule_id: linked_schedule,
      work_date: new Date(work_date), deleted_at,
    });
  }
  const first = await addShift(primary_type.shift_type_id, "2026-12-01");
  const second = await addShift(duplicate_type.shift_type_id, "2026-12-02");
  await addShift(primary_type.shift_type_id, "2026-12-03", first.schedule_id, new Date());
  const fourth = await addShift(primary_type.shift_type_id, "2027-01-01", latest.schedule_id);
  const fifth = await addShift(off_type.shift_type_id, "2027-01-02");

  const work_shift_queries = [];
  const prior_logger = sequelize.options.logging;
  sequelize.options.logging = (statement) => {
    if (statement.includes('FROM "work_shifts"')) work_shift_queries.push(statement);
  };
  let result;
  try {
    result = await request(alarm_url, { headers: { "If-None-Match": "*" } });
  } finally {
    sequelize.options.logging = prior_logger;
  }
  assert.equal(work_shift_queries.length, 1);
  assert.equal(result.status, 200);
  assert.equal(result.headers.get("cache-control"), "private, no-store");
  assert.equal(result.headers.get("etag"), null);
  assert.match(result.headers.get("content-type"), /^application\/json/);
  assert.equal(result.body.data.alarm_settings_version, 1);
  const rows = result.body.data.work_shifts;
  assert.deepEqual(rows.map((row) => row.work_shift_id), [first, second, fourth, fifth].map((row) => row.work_shift_id));
  assert.deepEqual(rows.map((row) => row.shift_type_id), [primary_type, duplicate_type, primary_type, off_type].map((row) => row.shift_type_id));
  assert.deepEqual(rows.map((row) => row.start_time), ["06:30:00", "13:00:00", "09:00:00", null]);
  assert.equal(rows[0].shift_type_code, rows[1].shift_type_code);
  assert.deepEqual(rows[0].alarm_settings, settings);
  assert.deepEqual(rows[0].alarm_settings, rows[2].alarm_settings);
  assert.notDeepEqual(rows[0].alarm_settings, rows[1].alarm_settings);
  assert.deepEqual(rows[3].alarm_settings, default_settings);
  const empty = await request(alarm_url + "&owner_user_id=" + owner.user_id, { user: viewer });
  assert.deepEqual(empty.body.data, { alarm_settings_version: 1, work_shifts: [] });
  for (const query of [
    "start_date=2026-12-01&end_date=2027-01-03", "start_date=2026-02-29&end_date=2026-03-01",
    "start_date=2026-12-02&end_date=2026-12-01", "start_date=0000-01-01&end_date=0000-01-01",
  ]) {
    const invalid = await request("/work-shifts?" + query + "&include_alarm_settings=true");
    assert.equal(invalid.status, 400);
    assert.equal(invalid.body.error.code, "INVALID_DATE_RANGE");
  }
  for (const option of ["1", "TRUE", "", "true&include_alarm_settings=false", "true&include_alarm_settings[]=true"]) {
    const invalid = await request(work_url + "&include_alarm_settings=" + option);
    assert.equal(invalid.status, 400);
    assert.equal(invalid.body.error.code, "VALIDATION_ERROR");
  }
  assert.equal((await request("/work-shifts?start_date=2028-02-29&end_date=2028-02-29&include_alarm_settings=true")).status, 200);

  const ordinary = await request(work_url);
  const explicit_false = await request(work_url + "&include_alarm_settings=false");
  assert.deepEqual(explicit_false.body, ordinary.body);
  assert.equal(ordinary.headers.get("cache-control"), "private, no-cache");
  assert.equal(ordinary.body.data.alarm_settings_version, undefined);
  const etag = ordinary.headers.get("etag");
  assert.ok(etag);
  assert.equal((await request(work_url, { headers: { "If-None-Match": etag } })).status, 304);
  assert.equal((await request(alarm_url, { headers: { "If-None-Match": etag } })).status, 200);

  const type_url = "/shift-types/" + primary_type.shift_type_id;
  const alarm_only = await request(type_url, { method: "PUT", body: { alarm_enabled: false } });
  assert.equal(alarm_only.status, 200);
  assert.equal(await WorkShiftMonthState.count({ where: { owner_user_id: owner.user_id } }), 0);
  assert.equal((await request(alarm_url)).body.data.work_shifts[0].alarm_settings.alarm_enabled, false);
  const time_removed = await request(type_url, { method: "PUT", body: { alarm_enabled: true, start_time: null, end_time: null } });
  assert.deepEqual(pickSettings(time_removed.body.data), settings);
  assert.equal(time_removed.body.data.start_time, null);
  assert.equal(await WorkShiftMonthState.count({ where: { owner_user_id: owner.user_id } }), 2);
  const changed = (await request(alarm_url)).body.data.work_shifts;
  assert.equal(changed[0].start_time, "06:30:00");
  assert.equal(changed[2].start_time, null);
  assert.deepEqual(changed[2].alarm_settings, settings);

  await Friendship.create(Friendship.sortUserIds(owner.user_id, viewer.user_id));
  await FriendLevelSetting.create({ owner_user_id: owner.user_id, friend_user_id: viewer.user_id, can_view: true });
  const group = await Group.create({ name: "알람 공개 검증", timezone: "Asia/Seoul", created_by_user_id: owner.user_id });
  for (const user of [owner, viewer]) {
    await GroupMember.create({
      group_id: group.group_id, user_id: user.user_id, role: user === owner ? "OWNER" : "MEMBER",
      added_by_user_id: owner.user_id,
    });
  }
  for (const route of [
    work_url, "/calendar/range?" + date_range,
    "/friends/" + owner.user_id + "/calendar/range?" + date_range + "&include_alarm_settings=true",
    "/groups/" + group.group_id + "/calendar/range?" + date_range + "&include_alarm_settings=true",
  ]) {
    const shared = await request(route, { user: route.startsWith("/friends") || route.startsWith("/groups") ? viewer : owner });
    assert.equal(shared.status, 200);
    const serialized = JSON.stringify(shared.body);
    assert.match(serialized, new RegExp(first.work_shift_id));
    assert.doesNotMatch(serialized, /"alarm_settings"|"alarm_settings_version"|"alarm_enabled"|"shift_type_id"/);
  }
});

test("모든 배정을 삭제한 뒤 시간을 해제하고 다시 지정해도 시간표와 근무표 연결을 보존한다", async () => {
  const code = "R";
  const work_dates = ["2027-01-10", "2027-01-11", "2027-01-12"];
  const created = await request("/shift-types", {
    method: "POST",
    body: { code, name: "시간 해제 회귀", start_time: "22:00:00", end_time: "06:00:00", ...settings },
  });
  assert.equal(created.status, 201);
  const { shift_type_id } = created.body.data;
  const type_url = "/shift-types/" + shift_type_id;
  const schedule = await ShiftTypeSchedule.findOne({ where: { shift_type_id } });
  assert.ok(schedule);
  const { schedule_id } = schedule;

  const work_shift_ids = [];
  for (const work_date of work_dates) {
    const assigned = await request("/work-shifts", {
      method: "POST", body: { work_date, shift_type_code: code },
    });
    assert.equal(assigned.status, 200);
    work_shift_ids.push(assigned.body.data.work_shift_id);
  }
  for (const work_shift_id of work_shift_ids) {
    const deleted = await request("/work-shifts/" + work_shift_id, { method: "DELETE" });
    assert.equal(deleted.status, 200);
  }

  const cleared = await request(type_url, {
    method: "PUT", body: { start_time: null, end_time: null },
  });
  assert.equal(cleared.status, 200, cleared.body.error?.code);
  assert.deepEqual(pickSettings(cleared.body.data), settings);
  const cleared_schedule = await ShiftTypeSchedule.findByPk(schedule_id);
  assert.ok(cleared_schedule);
  assert.equal(cleared_schedule.start_time, null);
  assert.equal(cleared_schedule.end_time, null);
  assert.equal(cleared_schedule.crosses_midnight, false);
  assert.equal(cleared_schedule.duration_minutes, 0);

  const work_shifts = await WorkShift.findAll({ where: { schedule_id }, order: [["work_date", "ASC"]] });
  assert.deepEqual(work_shifts.map((work_shift) => work_shift.work_shift_id), work_shift_ids);
  assert.ok(work_shifts.every((work_shift) => work_shift.deleted_at instanceof Date));

  const restored = await request(type_url, {
    method: "PUT", body: { start_time: "09:00:00", end_time: "18:00:00" },
  });
  assert.equal(restored.status, 200);
  const restored_schedule = await ShiftTypeSchedule.findByPk(schedule_id);
  assert.equal(restored_schedule.start_time, "09:00:00");
  assert.equal(restored_schedule.end_time, "18:00:00");
});

test("Swagger UI와 병합 OpenAPI가 알람 API 계약을 게시한다", async () => {
  const ui = await fetch(base_url + "/api-docs/");
  assert.equal(ui.status, 200);
  assert.match(await ui.text(), /swagger-ui/);
  const response = await fetch(base_url + "/api-docs/openapi.json");
  assert.equal(response.status, 200);
  const document = await response.json();
  assert.ok(document.paths["/shift-types"].get);
  assert.ok(document.paths["/shift-types"].post);
  assert.ok(document.paths["/shift-types/{shift_type_id}"].put);
  assert.equal(document.paths["/work-shifts"].get.parameters.at(-1).name, "include_alarm_settings");
  assert.deepEqual(document.components.schemas.CalendarShiftAlarmSettings.required, Object.keys(default_settings));
});
