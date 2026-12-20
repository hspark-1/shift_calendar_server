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
  PUSH_APP_ENVIRONMENT: "STAGE",
  PUSH_JOB_ENQUEUE_ENABLED: "false",
  PUSH_JOB_BATCH_SIZE: "20",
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
const other_category_migration = fs.readFileSync(path.join(root, "migrations/add_support_board_other_category.sql"), "utf8");
const operator_migration = fs.readFileSync(path.join(root, "migrations/add_support_board_operator_accounts.sql"), "utf8");
const operator_registration = fs.readFileSync(path.join(root, "migrations/register_support_board_operator.sql"), "utf8");
const schema = fs.readFileSync(path.join(root, "migrations/final_schema.sql"), "utf8").replace(/^\\set .*$/gm, "");
const original_categories = ["BUG_REPORT", "USAGE_QUESTION", "FEATURE_REQUEST"];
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

function post(user_id, title, audience, key = randomUUID(), category = "FEATURE_REQUEST") {
  return api(user_id, "/posts", { method: "POST", key, body: {
    title, category, body: "문의 본문", ...(audience ? { audience } : {}),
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

async function insertCategoryFixture(user_id, category) {
  const result = await client.query(`
    INSERT INTO public.support_posts (author_user_id, category, title, body, requested_audience, publication_status)
    VALUES ($1, $2, $2, '마이그레이션 확인', 'PRIVATE', 'PRIVATE')
    RETURNING post_id, author_user_id, category
  `, [user_id, category]);
  return result.rows[0];
}

async function getCategoryCheck() {
  const result = await client.query(`
    SELECT c.conname, c.convalidated, pg_get_constraintdef(c.oid, false) AS definition
    FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
    WHERE c.conrelid = 'public.support_posts'::regclass AND c.contype = 'c' AND a.attname = 'category'
  `);
  assert.equal(result.rowCount, 1);
  return result.rows[0];
}

test.before(async () => {
  await client.connect();
  const ordered_migrations = [migration, other_category_migration, operator_migration].join("\n");
  assert.ok(schema.endsWith(ordered_migrations));
  await client.query(schema);
  const existing = await client.query("SELECT to_regclass('support_posts') AS table_name");
  assert.equal(existing.rows[0].table_name, "support_posts");
  const fresh_owner = await seedUser();
  for (const category of [...original_categories, "OTHER"]) {
    assert.equal((await insertCategoryFixture(fresh_owner, category)).category, category);
  }
  await assert.rejects(insertCategoryFixture(fresh_owner, "UNKNOWN"), { code: "23514" });
  const fresh_check = await getCategoryCheck();

  // Apply the migration on an existing board with all three legacy categories.
  await client.query(schema.slice(0, -ordered_migrations.length));
  const legacy_owner = await seedUser();
  await client.query(migration);
  assert.equal((await client.query("SELECT count(*)::int AS count FROM users")).rows[0].count, 1);
  await assert.rejects(client.query(migration), { code: "42P07" });
  await client.query("ROLLBACK");
  const legacy_posts = [];
  for (const category of original_categories) legacy_posts.push(await insertCategoryFixture(legacy_owner, category));
  await assert.rejects(insertCategoryFixture(legacy_owner, "OTHER"), { code: "23514" });
  const legacy_check = await getCategoryCheck();
  assert.equal(legacy_check.conname, "support_posts_category_check");
  await client.query("ALTER TABLE public.support_posts ADD CONSTRAINT extra_category_check CHECK (category <> '')");
  await assert.rejects(client.query(other_category_migration), /Expected exactly one CHECK constraint/);
  await client.query("ROLLBACK");
  await client.query("ALTER TABLE public.support_posts DROP CONSTRAINT extra_category_check");
  assert.deepEqual(await getCategoryCheck(), legacy_check);
  await client.query("ALTER TABLE public.support_posts RENAME CONSTRAINT support_posts_category_check TO renamed_category_check");
  await client.query(other_category_migration);
  await client.query(other_category_migration);
  assert.deepEqual(await getCategoryCheck(), { ...fresh_check, conname: "renamed_category_check" });
  const retained = await client.query(`
    SELECT post_id, author_user_id, category FROM public.support_posts
    WHERE author_user_id = $1
  `, [legacy_owner]);
  const postsById = (rows) => new Map(rows.map((row) => [row.post_id, row]));
  assert.deepEqual(postsById(retained.rows), postsById(legacy_posts));
  await assert.rejects(insertCategoryFixture(legacy_owner, "UNKNOWN"), { code: "23514" });
  await client.query(operator_migration);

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
    url: "https://www.shiftmate.co.kr/support-board-terms",
    accepted: false,
  });
  const page = await fetch(`${base}/api/v1/support-board/terms`, { redirect: "error" });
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
  // A URL-only override must not invalidate the same accepted terms version.
  process.env.SUPPORT_BOARD_TERMS_VERSION = "builtin-v1";
  process.env.SUPPORT_BOARD_TERMS_URL = "https://stage-api.example.test/api/v1/support-board/terms";
  assert.deepEqual((await api(user_id, "/capabilities")).data.terms, {
    version: "builtin-v1",
    url: "https://stage-api.example.test/api/v1/support-board/terms",
    accepted: true,
  });
  delete process.env.SUPPORT_BOARD_TERMS_URL;
  delete process.env.SUPPORT_BOARD_TERMS_VERSION;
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

test("기타 문의를 저장하고 공개·내 문의 필터, 상세와 커서에 적용한다", async () => {
  const owner = await seedUser();
  const viewer = await seedUser();
  await accept(owner);

  const key = randomUUID();
  const private_post = await post(owner, "기타 비공개", "PRIVATE", key, "OTHER");
  assert.equal(private_post.status, 201);
  assert.equal(private_post.data.publication_status, "PRIVATE");
  assert.deepEqual((await post(owner, "기타 비공개", "PRIVATE", key, "OTHER")).data, private_post.data);
  assert.equal((await post(owner, "기타 비공개", "PRIVATE", key, "FEATURE_REQUEST")).error.code, "IDEMPOTENCY_CONFLICT");

  const first = await post(owner, "기타 공개 첫 글", "BOARD", randomUUID(), "OTHER");
  const second = await post(owner, "기타 공개 둘째 글", "BOARD", randomUUID(), "OTHER");
  for (const result of [first, second]) {
    assert.equal(result.status, 201);
    assert.equal(result.data.publication_status, "PENDING");
    assert.equal((await api(owner, `/posts/${result.data.post_id}`)).data.category, "OTHER");
    assert.equal((await api(viewer, `/posts/${result.data.post_id}`)).status, 404);
  }
  assert.equal((await api(viewer, "/posts?scope=board&category=OTHER")).data.items.length, 0);
  assert.equal((await api(viewer, `/posts/${private_post.data.post_id}`)).status, 404);

  const published_ids = [first.data.post_id, second.data.post_id];
  for (const post_id of published_ids) await ops.moderateSupportPost(operator_id, post_id, "APPROVE", "REVIEWED");
  const mine = (await api(owner, "/posts?scope=mine&category=OTHER")).data.items;
  assert.deepEqual(new Set(mine.map((item) => item.post_id)), new Set([private_post.data.post_id, ...published_ids]));
  assert.ok(mine.every((item) => item.category === "OTHER"));
  assert.equal((await api(viewer, "/posts?scope=mine&category=OTHER")).data.items.length, 0);
  const all_mine = (await api(owner, "/posts?scope=mine")).data.items;
  assert.deepEqual(new Set(all_mine.map((item) => item.post_id)), new Set(mine.map((item) => item.post_id)));

  const page = (await api(viewer, "/posts?scope=board&category=OTHER&limit=1")).data;
  assert.ok(page.next_cursor);
  const next = (await api(viewer, `/posts?scope=board&category=OTHER&limit=1&cursor=${page.next_cursor}`)).data;
  const paged_posts = [...page.items, ...next.items];
  assert.deepEqual(paged_posts.map((item) => item.post_id), published_ids.toReversed());
  assert.ok(paged_posts.every((item) => item.category === "OTHER"));
  assert.equal(next.next_cursor, null);
  assert.equal((await api(viewer, `/posts?scope=board&category=BUG_REPORT&cursor=${page.next_cursor}`)).status, 400);
  assert.equal((await api(owner, `/posts?scope=mine&category=OTHER&cursor=${page.next_cursor}`)).status, 400);

  const board = (await api(viewer, "/posts?scope=board")).data.items;
  assert.deepEqual(new Set(board.filter((item) => item.category === "OTHER").map((item) => item.post_id)), new Set(published_ids));
  assert.equal((await api(viewer, `/posts/${first.data.post_id}`)).data.category, "OTHER");

  for (const category of original_categories) {
    const created = await post(owner, `${category} 재검증`, "BOARD", randomUUID(), category);
    assert.equal(created.status, 201);
    const post_id = created.data.post_id;
    await ops.moderateSupportPost(operator_id, post_id, "APPROVE", "REVIEWED");
    const matching = (await api(viewer, `/posts?scope=board&category=${category}`)).data.items;
    assert.ok(matching.some((item) => item.post_id === post_id));
    assert.ok(matching.every((item) => item.category === category));
  }
  assert.equal((await post(owner, "허용되지 않은 유형", "PRIVATE", randomUUID(), "UNKNOWN")).error.code, "VALIDATION_ERROR");
  assert.equal((await api(viewer, "/posts?scope=board&category=UNKNOWN")).status, 400);

  const docs = await (await fetch(`${base}/api-docs/openapi.json`)).json();
  const filters = docs.paths["/support-board/posts"].get.parameters;
  const expected_categories = [...original_categories, "OTHER"];
  assert.deepEqual(filters.find((filter) => filter.name === "category").schema.enum, expected_categories);
  assert.deepEqual(docs.components.schemas.SupportBoardPost.properties.category.enum, expected_categories);
  assert.deepEqual(docs.components.schemas.SupportBoardCreatePost.properties.category.enum, expected_categories);
});

test("활성 UUID로 등록한 전용 DB 역할이 CLI 명령을 실행하고 탈퇴 시 등록이 해제된다", async (t) => {
  const account_uuid = await seedUser();
  const another_account = await seedUser();
  const owner = await seedUser();
  const viewer = await seedUser();
  await accept(owner);
  const post_id = (await post(owner, "운영자 전용 역할 검증", "BOARD")).data.post_id;
  const role = `support_ops_${randomUUID().replaceAll("-", "")}`;
  const password = "dedicated-support-ops-fixture";
  await client.query(`CREATE ROLE "${role}" LOGIN PASSWORD '${password}'`);

  const dedicated = new Client({
    host: process.env.DB_HOST, port: Number(process.env.DB_PORT), database: process.env.DB_NAME,
    user: role, password, ssl: false,
  });
  t.after(async () => {
    await dedicated.end();
    await client.query(`DROP OWNED BY "${role}"`);
    await client.query(`DROP ROLE "${role}"`);
  });
  await dedicated.connect();
  await assert.rejects(dedicated.query("SELECT public.support_lock_active_post_author($1)", [post_id]), { code: "42501" });

  const provision = (uuid) => client.query(operator_registration
    .replace("constant uuid := '00000000-0000-0000-0000-000000000000'", `constant uuid := '${uuid}'`)
    .replace("constant text := 'os_login_name'", `constant text := '${os.userInfo().username.replaceAll("'", "''")}'`)
    .replace("constant text := 'shiftmate_support_ops'", `constant text := '${role}'`));
  await assert.rejects(provision(randomUUID()), /must belong to an active app account/);
  await provision(account_uuid);
  const getRegistration = async () => (await client.query(
    "SELECT operator_id, operator_user_id FROM public.support_board_operators WHERE db_role = $1", [role],
  )).rows[0];
  const registration = await getRegistration();
  assert.equal(registration.operator_user_id, account_uuid);
  assert.notEqual(registration.operator_id, account_uuid);
  await provision(account_uuid);
  assert.deepEqual(await getRegistration(), registration);
  await assert.rejects(provision(another_account), /already registered to another app account/);

  function command(argv, input) {
    const result = spawnSync(process.execPath, [path.join(root, "dist/scripts/supportBoardOps.js"), ...argv], {
      encoding: "utf8", input, env: { ...process.env, DB_USER: role, DB_PASSWORD: password },
    });
    assert.equal(result.status, 0, `${argv[0]}: ${result.stderr}`);
    return JSON.parse(result.stdout);
  }

  assert.ok(command(["queue"]).queue.some((item) => item.post_id === post_id));
  assert.equal(command(["inspect", post_id]).post.post_id, post_id);
  command(["review", post_id, "REVIEWED"]);
  command(["approve", post_id, "REVIEWED"]);
  const { reply_id } = command(["reply", post_id, "BOARD"], "공개 답변");
  assert.equal((await api(viewer, `/posts/${post_id}`)).data.replies.items[0].reply_id, reply_id);
  const reported = await report(viewer, post_id, "OFFICIAL_REPLY", reply_id);
  assert.equal(reported.status, 200);
  command(["resolve-report", reported.data.report_id, "RESOLVED", "REVIEWED"]);
  command(["hide-reply", post_id, reply_id, "ABUSE"]);
  command(["restrict", post_id, "1", "SPAM"]);
  command(["unrestrict", post_id, "REVIEWED"]);

  await assert.rejects(dedicated.query("SELECT email FROM public.users"), { code: "42501" });
  await assert.rejects(dedicated.query("UPDATE public.users SET account_status = 'ACTIVE'"), { code: "42501" });
  await assert.rejects(dedicated.query("UPDATE public.support_board_operators SET enabled = true"), { code: "42501" });
  await assert.rejects(dedicated.query("DELETE FROM public.support_moderation_actions"), { code: "42501" });

  await client.query(
    "UPDATE public.users SET account_status='DELETION_PENDING', deletion_requested_at=now() WHERE user_id=$1", [account_uuid],
  );
  assert.throws(() => command(["queue"]), /SUPPORT_OPERATOR_REQUIRED/);
  await client.query("DELETE FROM public.users WHERE user_id = $1", [account_uuid]);
  assert.equal(await getRegistration(), undefined);
  assert.throws(() => command(["queue"]), /SUPPORT_OPERATOR_REQUIRED/);
  const audit = await client.query("SELECT action FROM public.support_moderation_actions WHERE operator_id=$1", [registration.operator_id]);
  assert.ok(audit.rows.some((entry) => entry.action === "APPROVE"));
  assert.ok(audit.rows.some((entry) => entry.action === "REPLY"));
});

test("앱 운영자는 등록된 로그인 UUID로 문의를 읽고 공개 승인과 공식 답변을 처리한다", async () => {
  const manager = await seedUser();
  const owner = await seedUser();
  const viewer = await seedUser();
  const manager_operator_id = randomUUID();
  await client.query(`
    INSERT INTO support_board_operators (operator_id, operator_user_id, os_username, db_role)
    VALUES ($1, $2, 'fixture-app-operator', 'fixture_cli_role')
  `, [manager_operator_id, manager]);
  await accept(owner);
  const { post_id } = (await post(owner, "공개 승인 검토", "BOARD")).data;
  const { post_id: private_id } = (await post(owner, "작성자와 운영자만", "PRIVATE")).data;
  const directory = "/admin/posts";
  const admin_post = `${directory}/${post_id}`;
  const public_post = `/posts/${post_id}`;
  const approve = (user_id, path = admin_post) => api(user_id, `${path}/approve`, { method: "POST" });
  const reply = (user_id, audience, body, key = randomUUID(), path = admin_post) =>
    api(user_id, `${path}/replies`, { method: "POST", key, body: { audience, body } });

  assert.equal((await api(null, directory)).status, 401);
  assert.deepEqual((await api(viewer, "/admin/access")).data, { can_manage: false });
  assert.deepEqual((await api(manager, "/admin/access")).data, { can_manage: true });
  for (const denied of [
    await api(viewer, directory),
    await api(owner, admin_post),
    await approve(viewer),
    await reply(owner, "OWNER_ONLY", "비운영자의 답변"),
  ]) {
    assert.equal(denied.status, 403);
    assert.equal(denied.error.code, "SUPPORT_OPERATOR_REQUIRED");
  }
  const page = (await api(manager, `${directory}?scope=queue&limit=1`)).data;
  assert.equal(page.items[0].post_id, private_id);
  const next = await api(manager, `${directory}?scope=queue&limit=1&cursor=${page.next_cursor}`);
  assert.equal(next.data.items[0].post_id, post_id);
  assert.equal((await api(manager, `${directory}?scope=all&cursor=${page.next_cursor}`)).status, 400);

  const before = (await api(manager, admin_post)).data;
  assert.equal(before.post.body, "문의 본문");
  assert.equal(before.post.publication_status, "PENDING");
  assert.equal(before.post.author_user_id, undefined);
  assert.equal((await api(viewer, public_post)).status, 404);
  assert.equal((await approve(manager, `${directory}/${private_id}`)).error.code, "SUPPORT_STATE_CONFLICT");
  assert.equal((await reply(manager, "BOARD", "공개 전 답변")).error.code, "SUPPORT_STATE_CONFLICT");
  process.env.SUPPORT_BOARD_MODE = "READ_ONLY";
  assert.equal((await api(manager, admin_post)).status, 200);
  assert.equal((await approve(manager)).error.code, "SUPPORT_BOARD_READ_ONLY");
  assert.equal((await reply(manager, "OWNER_ONLY", "읽기 모드의 답변")).error.code, "SUPPORT_BOARD_READ_ONLY");
  process.env.SUPPORT_BOARD_MODE = "OPEN";

  const reply_key = randomUUID();
  const saved = await Promise.all([
    reply(manager, "OWNER_ONLY", "비공개 공식 답변", reply_key),
    reply(manager, "OWNER_ONLY", "비공개 공식 답변", reply_key),
  ]);
  assert.ok(saved.every((result) => result.status === 201), JSON.stringify(saved));
  assert.equal(saved[0].data.reply_id, saved[1].data.reply_id);
  assert.equal((await reply(manager, "OWNER_ONLY", "다른 답변", reply_key)).error.code, "SUPPORT_IDEMPOTENCY_CONFLICT");
  assert.equal((await api(owner, public_post)).data.replies.items.length, 1);
  assert.equal((await api(viewer, public_post)).status, 404);

  assert.equal((await approve(manager)).status, 200);
  assert.equal((await approve(manager)).status, 200);
  assert.equal((await reply(manager, "BOARD", "fixture-blocked-phrase")).error.code, "SUPPORT_CONTENT_REVIEW_REQUIRED");
  const published_reply = await reply(manager, "BOARD", "공개 공식 답변");
  assert.equal(published_reply.status, 201);
  const public_thread = (await api(viewer, public_post)).data;
  assert.deepEqual(public_thread.replies.items.map((item) => item.reply_id), [published_reply.data.reply_id]);
  assert.equal((await api(manager, admin_post)).data.replies.length, 2);
  assert.equal((await api(manager, `${directory}?scope=queue`)).data.items.some((item) => item.post_id === post_id), false);
  assert.equal((await api(manager, `${directory}?scope=all`)).data.items.some((item) => item.post_id === post_id), true);

  const audit = await client.query(`
    SELECT action, count(*)::int AS count FROM support_moderation_actions
    WHERE operator_id = $1 GROUP BY action ORDER BY action
  `, [manager_operator_id]);
  assert.deepEqual(audit.rows, [{ action: "APPROVE", count: 1 }, { action: "REPLY", count: 2 }]);
  await api(owner, `/posts/${private_id}`, { method: "DELETE" });
  assert.equal((await api(manager, `${directory}/${private_id}`)).status, 404);
  await client.query("UPDATE support_board_operators SET enabled = false WHERE operator_user_id = $1", [manager]);
  assert.deepEqual((await api(manager, "/admin/access")).data, { can_manage: false });
  assert.equal((await api(manager, admin_post)).status, 403);
  assert.equal((await reply(manager, "OWNER_ONLY", "권한 회수 후 답변")).status, 403);

  const docs = await (await fetch(`${base}/api-docs/openapi.json`)).json();
  assert.ok(docs.paths["/support-board/admin/posts/{post_id}/approve"].post.responses["403"]);
  assert.ok(docs.paths["/support-board/admin/posts/{post_id}/replies"].post.responses["201"]);
});

test("다른 계정의 문의에 등록한 공식 답변만 작성자의 푸시 대상이 된다", async (t) => {
  const { upsertCurrentDevice } = require("../dist/services/deviceService");
  const { setPushPreference } = require("../dist/services/pushPreferenceService");
  const { processPushBatch } = require("../dist/workers/pushWorker");
  t.after(() => { process.env.PUSH_JOB_ENQUEUE_ENABLED = "false"; });
  process.env.SUPPORT_BOARD_MODE = "OPEN";
  process.env.PUSH_JOB_ENQUEUE_ENABLED = "true";

  const owner = await seedUser();
  const manager = await seedUser();
  const muted_owner = await seedUser();
  const viewer = await seedUser();
  await client.query(`
    INSERT INTO support_board_operators (operator_id, operator_user_id, os_username, db_role)
    VALUES ($1, $2, 'fixture-push-operator', 'fixture_cli_role')
  `, [randomUUID(), manager]);
  const participants = [owner, manager, muted_owner, viewer];
  for (const user_id of participants) {
    await upsertCurrentDevice(user_id, {
      installation_id: randomUUID(), platform: "IOS", provider_target: `test-token-${user_id}`,
      push_permission_enabled: true, app_version: "1.0.0+1",
    });
  }
  await setPushPreference(muted_owner, false);
  for (const author of [owner, manager, muted_owner]) await accept(author);

  const { post_id } = (await post(owner, "푸시에 포함하지 않을 문의 제목", "BOARD")).data;
  const { post_id: self_post_id } = (await post(manager, "관리자 본인 문의", "PRIVATE")).data;
  const { post_id: muted_post_id } = (await post(muted_owner, "푸시 수신을 끈 계정의 문의", "PRIVATE")).data;
  const officialReply = (user_id, target, audience, key = randomUUID()) =>
    api(user_id, `/admin/posts/${target}/replies`, {
      method: "POST", key, body: { audience, body: "푸시에 포함하지 않을 답변 본문" },
    });
  const author_reply = await addReply(owner, post_id);
  assert.equal(author_reply.status, 201);
  assert.equal((await officialReply(owner, post_id, "OWNER_ONLY")).status, 403);
  assert.equal((await officialReply(manager, self_post_id, "OWNER_ONLY")).status, 201);
  const muted_reply = await officialReply(manager, muted_post_id, "OWNER_ONLY");
  assert.equal(muted_reply.status, 201);
  await client.query(`
    INSERT INTO support_replies (post_id, author_kind, audience, body, created_at)
    SELECT $1, 'AUTHOR', 'OWNER_ONLY', '이전 추가 설명', now() - interval '1 day'
    FROM generate_series(1, 21)
  `, [post_id]);
  const key = randomUUID();
  const [saved, replayed] = await Promise.all([
    officialReply(manager, post_id, "OWNER_ONLY", key),
    officialReply(manager, post_id, "OWNER_ONLY", key),
  ]);
  assert.equal(saved.status, 201);
  assert.equal(replayed.status, 201);
  assert.deepEqual(replayed.data, saved.data);
  assert.equal((await api(manager, `/admin/posts/${post_id}/approve`, { method: "POST" })).status, 200);
  const public_reply = await officialReply(manager, post_id, "BOARD");
  assert.equal(public_reply.status, 201);
  assert.equal((await api(viewer, `/posts/${post_id}`)).data.replies.items.length, 1);

  const focus = (user_id, reply_id, target = post_id) =>
    api(user_id, `/posts/${target}?focus_reply_id=${reply_id}`);
  const detail = await focus(owner, saved.data.reply_id);
  assert.equal(detail.status, 200);
  assert.equal(detail.data.replies.items.length, 20);
  assert.ok(detail.data.replies.next_cursor);
  assert.ok(detail.data.replies.items.every((item) => item.reply_id !== saved.data.reply_id));
  assert.equal(detail.data.focused_reply.reply_id, saved.data.reply_id);
  assert.equal(detail.data.focused_reply.audience, "OWNER_ONLY");
  assert.equal((await focus(owner, public_reply.data.reply_id)).data.focused_reply.audience, "BOARD");
  assert.equal((await focus(muted_owner, muted_reply.data.reply_id, muted_post_id)).data.focused_reply.reply_id,
    muted_reply.data.reply_id);
  assert.equal((await focus(owner, muted_reply.data.reply_id)).data.focused_reply, null);
  assert.equal((await focus(owner, author_reply.data.reply_id)).data.focused_reply, null);
  process.env.SUPPORT_BOARD_MODE = "READ_ONLY";
  assert.equal((await focus(owner, saved.data.reply_id)).status, 200);
  process.env.SUPPORT_BOARD_MODE = "OPEN";
  assert.equal((await focus(viewer, public_reply.data.reply_id)).status, 404);
  assert.equal((await focus(owner, "invalid-uuid")).status, 400);
  assert.equal((await api(owner, `/posts/${post_id}`)).data.focused_reply, undefined);

  const notifications = await client.query(`
    SELECT notification_id, user_id, title, body, payload, actions FROM notifications
    WHERE notification_type = 'SUPPORT_REPLY' AND user_id = ANY($1::uuid[])
  `, [participants]);
  assert.deepEqual(notifications.rows.map(({ user_id }) => user_id).sort(), [owner, owner, muted_owner].sort());
  const sent = [];
  await processPushBatch({
    async sendBatch(messages) {
      sent.push(...messages);
      return messages.map(() => ({ success: true }));
    },
  });
  assert.equal(sent.length, 2);
  for (const message of sent) {
    const notification = notifications.rows.find((row) => row.notification_id === message.notification_id);
    assert.equal(message.provider_target, `test-token-${owner}`);
    assert.equal(notification.user_id, owner);
    assert.equal(notification.payload.post_id, post_id);
    assert.ok([saved.data.reply_id, public_reply.data.reply_id].includes(notification.payload.reply_id));
    assert.deepEqual(notification.actions, []);
    assert.equal(message.title, "문의에 답변이 등록됐어요");
    assert.equal(message.body, "문의 게시판의 ‘내 문의’에서 확인해 주세요.");
    assert.deepEqual(message.data, {
      schema_version: "1", notification_id: message.notification_id,
      notification_type: "SUPPORT_REPLY", destination: "NOTIFICATIONS",
    });
  }

  const legacy_id = randomUUID();
  await client.query(`
    INSERT INTO notifications (notification_id, user_id, notification_type, title, body)
    VALUES ($1, $2, 'SUPPORT_REPLY', '과거 알림', '게시판에서 확인해 주세요.')
  `, [legacy_id, owner]);
  async function listNotifications(user_id, query = "") {
    const token = jwt.sign({ user_id }, process.env.JWT_SECRET);
    const response = await fetch(`${base}/api/v1/notifications${query}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    assert.equal(response.status, 200);
    return (await response.json()).data.notifications.filter((row) => row.notification_type === "SUPPORT_REPLY");
  }
  const legacy = await listNotifications(owner);
  assert.equal(legacy.length, 3);
  for (const item of legacy) {
    assert.deepEqual(item.payload, {});
    assert.deepEqual(item.actions, []);
  }
  const unsupported = await listNotifications(owner, "?support_reply_action=0");
  assert.equal(unsupported.length, 3);
  assert.ok(unsupported.every((item) => item.actions.length === 0));
  const supported = await listNotifications(owner, "?support_reply_action=1");
  assert.equal(supported.length, 3);
  for (const item of supported) {
    if (item.notification_id === legacy_id) {
      assert.deepEqual(item.payload, {});
      assert.deepEqual(item.actions, []);
      continue;
    }
    assert.equal(item.payload.post_id, post_id);
    assert.ok([saved.data.reply_id, public_reply.data.reply_id].includes(item.payload.reply_id));
    assert.deepEqual(item.actions, [{ type: "navigate", label: "답변 보기", route: "/support-board/reply" }]);
  }
  assert.deepEqual(await listNotifications(viewer, "?support_reply_action=1"), []);

  const { rows: [hidden_reply] } = await client.query(`
    UPDATE support_replies SET hidden_at = now() WHERE reply_id = $1 RETURNING reply_id
  `, [saved.data.reply_id]);
  assert.equal((await focus(owner, hidden_reply.reply_id)).data.focused_reply, null);
  assert.equal((await api(owner, `/posts/${post_id}`, { method: "DELETE" })).status, 200);
  assert.equal((await focus(owner, public_reply.data.reply_id)).status, 404);
});
