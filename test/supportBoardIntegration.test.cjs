const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { once } = require("node:events");
const test = require("node:test");

if (process.env.RUN_SUPPORT_BOARD_INTEGRATION !== "true") {
  test("게시판 PostgreSQL 통합 시험", { skip: true }, () => {});
  return;
}

const isolated_database =
  process.env.DB_HOST === "127.0.0.1" && process.env.DB_PORT === "55435" &&
  process.env.DB_NAME === "shift_calendar_support_test" && process.env.DB_USER === "support_test";
if (!isolated_database || process.env.SUPPORT_BOARD_INTEGRATION_ALLOW_SCHEMA_RESET !== "true") {
  test("게시판 통합 시험은 고정된 격리 DB에서만 실행한다", () => {
    assert.fail("고정 127.0.0.1:55435 게시판 격리 DB 및 스키마 재생성 승인 필요");
  });
  return;
}

Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: "support-board-integration-test-key",
  API_DOCS_ENABLED: "true",
  SUPPORT_BOARD_MODE: "OFF",
  SUPPORT_BOARD_TERMS_VERSION: "test-v1",
  SUPPORT_BOARD_TERMS_URL: "https://example.com/support-terms",
  SUPPORT_BOARD_POST_LIMIT_PER_HOUR: "10",
  SUPPORT_BOARD_REPLY_LIMIT_PER_HOUR: "100",
  SUPPORT_BOARD_REPORT_LIMIT_PER_HOUR: "30",
  SUPPORT_BOARD_READ_LIMIT_PER_HOUR: "1200",
  SUPPORT_BOARD_FILTER_TERMS: "fixture-blocked-phrase",
  WORK_SHIFT_CACHE_ENABLED: "false",
});

const { Client } = require("pg");
const jwt = require("jsonwebtoken");
const { app } = require("../dist/index");
const { sequelize } = require("../dist/config/database");
const { validateSupportBoardConfiguration } = require("../dist/config/supportBoard");
const { AccountDeletionRequest } = require("../dist/models");
const { purgeAccountData } = require("../dist/services/accountDeletionService");
const ops = require("../dist/services/supportBoardOperationsService");

const root = path.join(__dirname, "..");
const migration = fs.readFileSync(path.join(root, "migrations/add_support_board.sql"), "utf8");
const schema = fs.readFileSync(path.join(root, "migrations/final_schema.sql"), "utf8").replace(/^\\set .*$/gm, "");
const client = new Client({
  host: process.env.DB_HOST, port: Number(process.env.DB_PORT), database: process.env.DB_NAME,
  user: process.env.DB_USER, password: process.env.DB_PASSWORD, ssl: false,
});

const operator_id = "support-test-operator";
let server;
let base;

async function seedUser(completed = true) {
  const id = randomUUID();
  await client.query(
    "INSERT INTO users(user_id, email, name, profile_completed_at) VALUES($1, $2, '테스트', CASE WHEN $3 THEN now() END)",
    [id, `${id}@example.test`, completed],
  );
  return id;
}

async function api(user_id, route, { method = "GET", body, key } = {}) {
  const headers = {};
  if (user_id) headers.Authorization = `Bearer ${jwt.sign({ user_id }, process.env.JWT_SECRET)}`;
  if (key) headers["Idempotency-Key"] = key;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${base}/api/v1/support-board${route}`, {
    method, headers, body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await response.json();
  assert.ok(json.request_id, JSON.stringify(json));
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  return { status: response.status, data: json.data, error: json.error, headers: response.headers };
}

async function accept(user_id) {
  const response = await api(user_id, "/terms-acceptances", { method: "POST", body: { version: "test-v1" } });
  assert.equal(response.status, 200, JSON.stringify(response));
}

function post(user_id, title, audience, key = randomUUID()) {
  return api(user_id, "/posts", { method: "POST", key, body: {
    title, category: "FEATURE_REQUEST", body: "문의 본문", ...(audience ? { audience } : {}),
  } });
}

function addReply(user_id, post_id, key = randomUUID(), body = "비공개 추가 설명") {
  return api(user_id, `/posts/${post_id}/replies`, { method: "POST", key, body: { body } });
}

function report(user_id, post_id, target, reply_id) {
  return api(user_id, `/posts/${post_id}/reports`, {
    method: "POST", body: { target, reason: "OTHER", ...(reply_id ? { reply_id } : {}) },
  });
}

test.before(async () => {
  await client.connect();
  assert.ok(schema.endsWith(migration));
  await client.query(schema);
  const existing = await client.query("SELECT to_regclass('support_posts') AS table_name");
  assert.equal(existing.rows[0].table_name, "support_posts");

  // Exercise the incremental migration over an existing schema and user.
  await client.query(schema.slice(0, -migration.length));
  await seedUser();
  await client.query(migration);
  assert.equal((await client.query("SELECT count(*)::int AS count FROM users")).rows[0].count, 1);
  await assert.rejects(client.query(migration), { code: "42P07" });
  await client.query("ROLLBACK");

  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) {
    server.close();
    await once(server, "close");
  }
  await client.end();
  await sequelize.close();
});

test("기능 모드, 인증, 약관, 입력 검증과 OpenAPI", async () => {
  const user_id = await seedUser();
  const incomplete = await seedUser(false);
  assert.equal((await api(null, "/capabilities")).status, 401);
  assert.equal((await api(incomplete, "/capabilities")).error.code, "PROFILE_SETUP_REQUIRED");
  assert.deepEqual((await api(user_id, "/capabilities")).data, { mode: "OFF", terms: null });
  assert.equal((await api(user_id, "/posts?scope=board")).error.code, "SUPPORT_BOARD_DISABLED");

  process.env.SUPPORT_BOARD_MODE = "OPEN";
  assert.equal((await api(user_id, "/capabilities")).data.terms.accepted, false);
  assert.equal((await post(user_id, "문의")).error.code, "SUPPORT_TERMS_REQUIRED");
  assert.equal((await api(user_id, "/terms-acceptances", { method: "POST", body: { version: "old" } })).error.code, "SUPPORT_TERMS_UPDATED");
  await accept(user_id);
  await accept(user_id);
  assert.equal((await api(user_id, "/capabilities")).data.terms.accepted, true);
  assert.equal((await post(user_id, " ", "PRIVATE")).status, 400);
  assert.equal((await post(user_id, "가".repeat(101), "PRIVATE")).status, 400);
  assert.equal((await post(user_id, "연락처 test@example.test", "BOARD")).error.code, "SUPPORT_CONTENT_REVIEW_REQUIRED");
  assert.equal((await post(user_id, "fixture-blocked-phrase", "BOARD")).error.code, "SUPPORT_CONTENT_REVIEW_REQUIRED");

  process.env.SUPPORT_BOARD_MODE = "READ_ONLY";
  assert.equal((await post(user_id, "문의")).error.code, "SUPPORT_BOARD_READ_ONLY");
  assert.equal((await api(user_id, "/posts?scope=mine")).status, 200);
  process.env.SUPPORT_BOARD_MODE = "OPEN";

  const malformed = await fetch(`${base}/api/v1/support-board/posts`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: "{ confidential-token",
  });
  assert.equal(malformed.status, 400);
  assert.doesNotMatch(await malformed.text(), /confidential-token/);
  assert.equal((await api(user_id, "/posts/confidential-path-marker")).status, 400);
  const docs = await (await fetch(`${base}/api-docs/openapi.json`)).json();
  assert.ok(docs.paths["/support-board/posts"].post.responses["429"]);
});

test("게시판 약관 환경변수 없이 기본 이용규칙에 동의하고 문의와 추가 설명을 작성한다", async (t) => {
  const env_keys = ["SUPPORT_BOARD_MODE", "SUPPORT_BOARD_TERMS_VERSION", "SUPPORT_BOARD_TERMS_URL", "PROFILE_IMAGE_API_BASE_URL"];
  const saved_env = env_keys.map((key) => [key, process.env[key]]);
  t.after(() => {
    for (const [key, value] of saved_env) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  process.env.SUPPORT_BOARD_MODE = "OPEN";
  process.env.SUPPORT_BOARD_TERMS_VERSION = "";
  delete process.env.SUPPORT_BOARD_TERMS_URL;
  process.env.PROFILE_IMAGE_API_BASE_URL = "https://stage-api.example.test/";
  assert.doesNotThrow(validateSupportBoardConfiguration);

  const user_id = await seedUser();
  const capability = await api(user_id, "/capabilities");
  assert.equal(capability.status, 200);
  assert.deepEqual(capability.data.terms, {
    version: "builtin-v1",
    url: "https://stage-api.example.test/api/v1/support-board/terms",
    accepted: false,
  });
  const page = await fetch(`${base}${new URL(capability.data.terms.url).pathname}`, { redirect: "error" });
  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-type"), /^text\/html; charset=utf-8$/i);
  assert.equal(page.headers.get("cache-control"), "private, no-store");
  assert.match(await page.text(), /<h1>ShiftMate 게시판 이용규칙<\/h1>/);

  assert.equal((await post(user_id, "동의 전 문의")).error.code, "SUPPORT_TERMS_REQUIRED");
  const accepted = await api(user_id, "/terms-acceptances", {
    method: "POST", body: { version: capability.data.terms.version },
  });
  assert.equal(accepted.status, 200);
  assert.equal((await api(user_id, "/capabilities")).data.terms.accepted, true);
  const created = await post(user_id, "기본 이용규칙을 적용한 문의");
  assert.equal(created.status, 201);
  assert.equal((await addReply(user_id, created.data.post_id)).status, 201);

  process.env.SUPPORT_BOARD_TERMS_VERSION = "custom-v1";
  assert.throws(validateSupportBoardConfiguration, { environment_variable: "SUPPORT_BOARD_TERMS_URL" });
});

test("열람·페이지·신고·차단은 허용된 행만 사용한다", async () => {
  const owner = await seedUser();
  const viewer = await seedUser();
  await accept(owner);
  const private_post = (await post(owner, "비공개")).data.post_id;
  const first = (await post(owner, "공개 하나", "BOARD")).data.post_id;
  const second = (await post(owner, "공개 둘", "BOARD")).data.post_id;
  assert.equal((await api(viewer, `/posts/${private_post}`)).status, 404);
  assert.equal((await api(viewer, `/posts/${first}`)).status, 404);

  await ops.moderateSupportPost(operator_id, first, "APPROVE", "REVIEWED");
  await ops.moderateSupportPost(operator_id, second, "APPROVE", "REVIEWED");
  assert.equal((await addReply(owner, first)).status, 201);
  const internal = await ops.sendOfficialSupportReply(operator_id, first, "비공개 공식 답변", "OWNER_ONLY");
  const public_reply = await ops.sendOfficialSupportReply(operator_id, first, "공개 답변", "BOARD");
  const other_reply = await ops.sendOfficialSupportReply(operator_id, second, "다른 글 답변", "BOARD");

  const detail = (await api(viewer, `/posts/${first}`)).data;
  assert.equal(detail.author_label, "익명");
  assert.equal(detail.can_report_author, true);
  assert.deepEqual(detail.replies.items.map((item) => item.reply_id), [public_reply.reply_id]);
  for (const key of ["author_user_id", "workflow_status", "last_developer_reply_at", "updated_at"]) {
    assert.equal(Object.hasOwn(detail, key), false);
  }
  const owner_detail = (await api(owner, `/posts/${first}`)).data;
  assert.equal(owner_detail.replies.items.length, 3);
  assert.equal(owner_detail.workflow_status, "ANSWERED");

  const page = (await api(viewer, "/posts?scope=board&limit=1")).data;
  assert.ok(page.next_cursor);
  const next = (await api(viewer, `/posts?scope=board&limit=1&cursor=${page.next_cursor}`)).data;
  assert.notEqual(page.items[0].post_id, next.items[0].post_id);
  assert.equal((await api(viewer, `/posts?scope=mine&cursor=${page.next_cursor}`)).status, 400);

  const first_report = await report(viewer, first, "AUTHOR");
  const second_report = await report(viewer, second, "AUTHOR");
  assert.equal(first_report.status, 200);
  assert.equal(first_report.data.report_id, second_report.data.report_id);
  assert.equal((await report(viewer, first, "OFFICIAL_REPLY", internal.reply_id)).status, 404);
  assert.equal((await report(viewer, first, "OFFICIAL_REPLY", other_reply.reply_id)).status, 404);
  assert.equal((await report(viewer, first, "OFFICIAL_REPLY")).status, 400);
  assert.equal((await report(viewer, first, "OFFICIAL_REPLY", public_reply.reply_id)).status, 200);

  const blocked = await api(viewer, "/blocks", { method: "POST", body: { post_id: first } });
  assert.equal(blocked.status, 200);
  assert.equal((await api(viewer, `/posts/${second}`)).status, 404);
  assert.equal((await api(viewer, "/posts?scope=board")).data.items.length, 0);
  assert.deepEqual(Object.keys((await api(viewer, "/blocks")).data.items[0]).sort(), ["block_id", "created_at"]);
  await api(viewer, `/blocks/${blocked.data.block_id}`, { method: "DELETE" });
  assert.equal((await api(viewer, `/posts/${second}`)).status, 200);

  await ops.hideSupportReply(operator_id, first, public_reply.reply_id, "ABUSE");
  assert.equal((await api(viewer, `/posts/${first}/replies`)).data.items.length, 0);
  await assert.rejects(client.query("UPDATE support_replies SET audience='BOARD' WHERE reply_id=$1", [internal.reply_id]), { code: "23514" });

  const withdrawn = await api(owner, `/posts/${first}`, { method: "DELETE" });
  assert.equal(withdrawn.status, 200);
  assert.deepEqual((await api(owner, `/posts/${first}`, { method: "DELETE" })).data, withdrawn.data);
  assert.equal((await api(viewer, `/posts/${first}`)).status, 404);
});

test("새 문의 10건과 추가 설명 100건은 독립이며 동시 요청·재시도를 정확히 센다", async () => {
  const owner = await seedUser();
  await accept(owner);
  const key = randomUUID();
  const duplicate = await Promise.all([post(owner, "중복 확인", "PRIVATE", key), post(owner, "중복 확인", "PRIVATE", key)]);
  assert.equal(duplicate[0].status, 201);
  assert.deepEqual(duplicate[0].data, duplicate[1].data);
  assert.equal((await post(owner, "다른 제목", "PRIVATE", key)).error.code, "IDEMPOTENCY_CONFLICT");

  const fresh = await Promise.all(Array.from({ length: 10 }, (_, idx) => post(owner, `문의 ${idx}`)));
  assert.equal(fresh.filter((entry) => entry.status === 201).length, 9);
  const limited = fresh.find((entry) => entry.status === 429);
  assert.ok(limited);
  assert.ok(Number(limited.headers.get("retry-after")) > 0);
  assert.equal((await post(owner, "중복 확인", "PRIVATE", key)).status, 201);

  const post_id = duplicate[0].data.post_id;
  const reply_key = randomUUID();
  assert.equal((await addReply(owner, post_id, reply_key)).status, 201);
  const others = await Promise.all(Array.from({ length: 100 }, () => addReply(owner, post_id)));
  assert.equal(others.filter((entry) => entry.status === 201).length, 99);
  assert.equal(others.filter((entry) => entry.status === 429).length, 1);
  assert.equal((await addReply(owner, post_id, reply_key)).status, 201);

  const quotas = (await client.query(
    "SELECT operation, used_count FROM support_write_rate_limits WHERE user_id = $1 ORDER BY operation", [owner],
  )).rows;
  assert.deepEqual(quotas, [{ operation: "ADD_REPLY", used_count: 100 }, { operation: "CREATE_POST", used_count: 10 }]);
  await assert.rejects(client.query(`
    INSERT INTO support_idempotency_receipts
    SELECT * FROM support_idempotency_receipts WHERE user_id=$1 AND idempotency_key=$2
  `, [owner, key]), { code: "23505" });
});

test("탈퇴 요청과 실제 기존 DB purge가 공개 글을 남기고 계정 연결을 해제한다", async () => {
  const owner = await seedUser();
  const viewer = await seedUser();
  await accept(owner);
  const public_post = (await post(owner, "탈퇴 뒤 공개", "BOARD")).data.post_id;
  const private_post = (await post(owner, "탈퇴 뒤 비공개")).data.post_id;
  const pending_post = (await post(owner, "탈퇴 뒤 공개 대기", "BOARD")).data.post_id;
  await ops.moderateSupportPost(operator_id, public_post, "APPROVE", "REVIEWED");
  const reply = await ops.sendOfficialSupportReply(operator_id, public_post, "남아 있는 공개 답변", "BOARD");
  await addReply(owner, public_post);
  assert.equal((await report(viewer, public_post, "AUTHOR")).status, 200);

  await client.query("UPDATE users SET account_status='DELETION_PENDING', deletion_requested_at=now() WHERE user_id=$1", [owner]);
  assert.equal((await api(viewer, `/posts/${public_post}`)).status, 200);
  assert.equal((await report(viewer, public_post, "AUTHOR")).error.code, "SUPPORT_AUTHOR_UNAVAILABLE");
  await assert.rejects(ops.sendOfficialSupportReply(operator_id, public_post, "새 답변", "OWNER_ONLY"),
    { code: "SUPPORT_AUTHOR_UNAVAILABLE" });

  const request = await AccountDeletionRequest.create({ user_id: owner, images_purged_at: new Date() });
  await purgeAccountData(request);
  const retained = (await client.query(
    "SELECT post_id, author_user_id FROM support_posts WHERE post_id=ANY($1::uuid[])", [[public_post, private_post, pending_post]],
  )).rows;
  assert.equal(retained.length, 3);
  assert.ok(retained.every((entry) => entry.author_user_id === null));
  assert.equal((await client.query("SELECT count(*)::int AS count FROM support_idempotency_receipts WHERE user_id=$1", [owner])).rows[0].count, 0);
  assert.equal((await client.query("SELECT count(*)::int AS count FROM support_reports WHERE reported_author_user_id=$1", [owner])).rows[0].count, 0);
  assert.equal((await api(viewer, `/posts/${private_post}`)).status, 404);
  assert.equal((await api(viewer, `/posts/${pending_post}`)).status, 404);

  const retained_public = (await api(viewer, `/posts/${public_post}`)).data;
  assert.equal(retained_public.author_label, "익명");
  assert.equal(retained_public.can_report_author, false);
  assert.equal(retained_public.can_block_author, false);
  assert.deepEqual(retained_public.replies.items.map((item) => item.reply_id), [reply.reply_id]);
  assert.equal((await report(viewer, public_post, "OFFICIAL_REPLY", reply.reply_id)).status, 200);
});

test("운영 CLI 역할, 쓰기 제한, 종료, OFF에서 숨김 및 만료 정리", async () => {
  const command = (...argv) => spawnSync(process.execPath, [path.join(root, "dist/scripts/supportBoardOps.js"), ...argv], { encoding: "utf8" });
  assert.match(command("queue").stderr, /SUPPORT_OPERATOR_REQUIRED/);
  await client.query(
    "INSERT INTO support_board_operators(operator_id, os_username, db_role) VALUES($1,$2,current_user)",
    [operator_id, os.userInfo().username],
  );

  const owner = await seedUser();
  await accept(owner);
  const post_id = (await post(owner, "운영 도구 확인", "BOARD")).data.post_id;
  assert.equal(command("queue").status, 0);
  assert.equal(command("approve", post_id, "REVIEWED").status, 0);
  await ops.setSupportRestriction(operator_id, post_id, 1, "SPAM");
  assert.equal((await post(owner, "막힌 새 문의")).status, 403);
  assert.equal((await api(owner, `/posts/${post_id}`)).data.can_reply, false);
  await ops.setSupportRestriction(operator_id, post_id, null, "REVIEWED");
  await ops.moderateSupportPost(operator_id, post_id, "CLOSE", "REVIEWED");
  assert.equal((await addReply(owner, post_id)).error.code, "SUPPORT_POST_CLOSED");

  process.env.SUPPORT_BOARD_MODE = "OFF";
  assert.equal(command("hide-post", post_id, "ABUSE").status, 0);
  process.env.SUPPORT_BOARD_MODE = "OPEN";
  await client.query("UPDATE support_idempotency_receipts SET expires_at=now()-interval '1 minute' WHERE user_id=$1", [owner]);
  assert.ok((await ops.pruneSupportBoardData()).support_idempotency_receipts >= 1);
  assert.ok(await client.query("SELECT 1 FROM support_moderation_actions WHERE object_id=$1", [post_id]).then((res) => res.rowCount > 0));
});
