const assert = require("node:assert/strict");
const { createHash, randomBytes } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { after, before, test } = require("node:test");

if (process.env.RUN_INVITATION_INTEGRATION !== "true") {
  test("invitation HTTP and PostgreSQL integration", { skip: "use npm run test:invitation-integration" }, () => {});
  return;
}

assert.equal(process.env.DB_HOST, "127.0.0.1");
assert.equal(process.env.DB_PORT, "55439");
assert.equal(process.env.DB_NAME, "shift_calendar_invitation_test");
assert.equal(process.env.DB_USER, "invitation_test");

Object.assign(process.env, {
  NODE_ENV: "test",
  JWT_SECRET: "invitation-integration-access-key",
  API_RAW_PAYLOAD_LOG_ENABLED: "true",
  API_DOCS_ENABLED: "true",
  INVITATION_LINKS_ENABLED: "true",
  INVITATION_PUBLIC_ORIGIN: "https://stage.example.test",
  INVITATION_KAKAO_LINK_SCHEME: `kakao${"a".repeat(32)}`,
  INVITATION_IOS_APP_ID: "TESTABCDE1.example.shiftmate",
  INVITATION_ANDROID_PACKAGE_NAME: "example.shiftmate",
  INVITATION_ANDROID_CERT_SHA256: "ab".repeat(32),
});

const jwt = require("jsonwebtoken");
const { QueryTypes } = require("sequelize");
const { sequelize } = require("../dist/config/database");
const { app } = require("../dist/index");
const { User } = require("../dist/models");
const root = path.join(__dirname, "..");

let server;
let origin;
let user_number = 0;

before(async () => {
  const final_schema = fs.readFileSync(path.join(root, "migrations/final_schema.sql"), "utf8")
    .replace(/^\\set .*$/gm, "");
  const migration = fs.readFileSync(path.join(root, "migrations/add_invitation_links.sql"), "utf8");
  const expanded_schema = migration.split("SET LOCAL lock_timeout = '5s';\n\n")[1].split("\nCOMMIT;")[0];
  assert.ok(final_schema.includes(expanded_schema));
  await sequelize.query(final_schema.replace(expanded_schema, ""));
  assert.equal((await select("SELECT to_regclass('invitations') AS table_name"))[0].table_name, null);
  await sequelize.query(migration);
  await sequelize.query(migration);
  server = await new Promise((resolve) => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
  });
  origin = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await sequelize.close();
});

function select(sql, replacements = {}) {
  return sequelize.query(sql, { replacements, type: QueryTypes.SELECT });
}

async function createUser(name, complete = true) {
  user_number += 1;
  return User.create({
    email: `invitation-user-${user_number}@example.test`,
    name,
    timezone: "Asia/Seoul",
    profile_completed_at: complete ? new Date() : null,
  });
}

async function request(method, pathname, { user, body, headers = {}, raw_body } = {}) {
  const authorization = user
    ? { Authorization: `Bearer ${jwt.sign({ user_id: user.user_id }, process.env.JWT_SECRET, { expiresIn: "5m" })}` }
    : {};
  const response = await fetch(origin + pathname, {
    method,
    headers: { ...authorization, ...headers, ...((body || raw_body) && { "Content-Type": "application/json" }) },
    body: raw_body ?? (body && JSON.stringify(body)),
    redirect: "manual",
  });
  const result = (response.headers.get("content-type") ?? "").includes("application/json")
    ? await response.json() : await response.text();
  return { status: response.status, result, headers: response.headers };
}

async function issue(user, group_id) {
  const body = group_id ? { invite_type: "GROUP_INVITE", group_id } : { invite_type: "FRIEND_INVITE" };
  const response = await request("POST", "/api/v1/invitations", { user, body });
  assert.equal(response.status, 201, JSON.stringify(response.result.error));
  return response.result.data;
}

async function createGroup(owner) {
  const response = await request("POST", "/api/v1/groups", { user: owner, body: { name: "초대 검증 그룹" } });
  assert.equal(response.status, 201);
  return response.result.data.group.group_id;
}

function resolveLink(user, link) {
  return request("POST", "/api/v1/invitations/resolve", { user, body: { invite_token: link.invite_token } });
}

function acceptLink(user, link) {
  return request("POST", "/api/v1/invitations/accept", { user, body: { invite_token: link.invite_token } });
}

async function usage(link) {
  const [state] = await select(
    `SELECT used_count, (SELECT count(*)::integer FROM invitation_redemptions r
      WHERE r.invitation_id = i.invitation_id) AS redemptions
     FROM invitations i WHERE invitation_id = :invitation_id`,
    { invitation_id: link.invitation_id },
  );
  return state;
}

test("JWT and profile gate protect all token APIs; OpenAPI resolves body references", async () => {
  const incomplete = await createUser("가입 미완료", false);
  const issue_body = { invite_type: "FRIEND_INVITE" };
  assert.equal((await request("POST", "/api/v1/invitations", { body: issue_body })).status, 401);
  assert.equal((await request("POST", "/api/v1/invitations", { user: incomplete, body: issue_body })).result.error.code,
    "PROFILE_SETUP_REQUIRED");
  const active = await createUser("가입 완료");
  for (const body of [
    { invite_type: ["FRIEND_INVITE"] },
    { invite_type: "FRIEND_INVITE", group_id: null },
    { invite_type: "GROUP_INVITE" },
  ]) {
    assert.equal((await request("POST", "/api/v1/invitations", { user: active, body })).status, 400);
  }
  const spec = await request("GET", "/api-docs/openapi.json");
  assert.equal(spec.status, 200);
  assert.ok(spec.result.paths["/friend-requests"].post);
  assert.ok(spec.result.components.requestBodies.InvitationTokenBody);
});

test("friend links issue and resolve without a request; explicit action creates one request and one redemption", async () => {
  const sender = await createUser("친구 초대자");
  await sender.update({ phone: "010-0000-0042" });
  const recipient = await createUser("친구 수신자");
  const other = await createUser("다른 대상");
  const link = await issue(sender);
  assert.ok(!Object.hasOwn(link, "phone_last4"));
  assert.equal((await resolveLink(undefined, link)).status, 401);
  const incomplete = await createUser("프로필 미완료 수신자", false);
  assert.equal((await resolveLink(incomplete, link)).result.error.code, "PROFILE_SETUP_REQUIRED");
  assert.equal(link.invite_url, `https://stage.example.test/invite/${link.invite_token}`);
  const [row] = await select("SELECT token_hash FROM invitations WHERE invitation_id = :invitation_id", link);
  assert.equal(row.token_hash, createHash("sha256").update(link.invite_token).digest("hex"));
  assert.equal((await resolveLink(sender, link)).result.data.status, "SELF");
  const preview = await resolveLink(recipient, link);
  assert.match(preview.headers.get("cache-control"), /private, no-store/);
  assert.equal(preview.result.data.status, "CAN_REQUEST");
  assert.deepEqual(preview.result.data.friend, {
    addressee_user_id: sender.user_id,
    name: sender.name,
    profile_image_url: null,
    phone_last4: "0042",
  });
  const public_page = await request("GET", new URL(link.invite_url).pathname);
  assert.equal(public_page.status, 200);
  assert.doesNotMatch(public_page.result, /phone_last4|010-0000-0042/);
  const without_phone = await resolveLink(recipient, await issue(other));
  assert.deepEqual(Object.keys(without_phone.result.data.friend).sort(), ["addressee_user_id", "name", "profile_image_url"]);
  assert.deepEqual(await usage(link), { used_count: 0, redemptions: 0 });
  assert.equal((await select("SELECT count(*)::integer AS count FROM friend_requests"))[0].count, 0);

  const mismatch = await request("POST", "/api/v1/friend-requests", {
    user: recipient, body: { addressee_user_id: other.user_id, invite_token: link.invite_token },
  });
  assert.equal(mismatch.result.error.code, "INVITATION_TARGET_MISMATCH");
  const body = { addressee_user_id: sender.user_id, invite_token: link.invite_token };
  const results = await Promise.all([
    request("POST", "/api/v1/friend-requests", { user: recipient, body }),
    request("POST", "/api/v1/friend-requests", { user: recipient, body }),
  ]);
  assert.deepEqual(results.map((response) => response.status).sort(), [201, 400]);
  assert.deepEqual(await usage(link), { used_count: 1, redemptions: 1 });
  const success = results.find((response) => response.status === 201);
  const request_id = success.result.data.request_id;
  assert.ok(!("invitation_id" in success.result.data));
  const [redemption] = await select("SELECT friend_request_id FROM invitation_redemptions", {});
  assert.equal(redemption.friend_request_id, request_id);
  assert.equal((await resolveLink(recipient, link)).result.data.status, "OUTGOING_PENDING");
  assert.equal((await select("SELECT count(*)::integer AS count FROM notifications WHERE notification_type = 'FRIEND_REQUEST'"))[0].count, 1);
  assert.equal((await select("SELECT count(*)::integer AS count FROM friendships"))[0].count, 0);
  assert.equal((await request("PUT", `/api/v1/friend-requests/${request_id}/respond`, {
    user: sender, body: { action: "accept" },
  })).status, 200);
  assert.equal((await resolveLink(recipient, link)).result.data.status, "ALREADY_FRIENDS");

  process.env.INVITATION_LINKS_ENABLED = "false";
  try {
    const legacy = await request("POST", "/api/v1/friend-requests", {
      user: other, body: { addressee_user_id: sender.user_id, message: "기존 요청" },
    });
    assert.equal(legacy.status, 201);
    assert.equal(legacy.result.data.message, "기존 요청");
    assert.equal((await resolveLink(recipient, link)).result.error.code, "INVITATIONS_DISABLED");
  } finally {
    process.env.INVITATION_LINKS_ENABLED = "true";
  }
});

test("group membership is shared by link users and the existing flow, which retains friend-only checks", async () => {
  const owner = await createUser("그룹 소유자");
  await owner.update({ phone: "010-0000-0043" });
  const recipient = await createUser("비친구 가입자");
  const second = await createUser("단체방 두 번째 가입자");
  const group_id = await createGroup(owner);
  const direct = await request("POST", `/api/v1/groups/${group_id}/invitations`, {
    user: owner, body: { invitee_user_ids: [recipient.user_id] },
  });
  assert.equal(direct.result.error.code, "GROUP_INVITEE_NOT_FRIEND");
  const link = await issue(owner, group_id);
  const preview = await resolveLink(recipient, link);
  assert.equal(preview.result.data.status, "CAN_JOIN");
  assert.ok(!Object.hasOwn(preview.result.data, "phone_last4"));
  assert.equal((await request("GET", `/api/v1/groups/${group_id}`, { user: recipient })).status, 404);
  assert.equal((await acceptLink(recipient, link)).result.data.status, "JOINED");
  assert.equal((await acceptLink(recipient, link)).result.data.status, "ALREADY_MEMBER");
  assert.equal((await acceptLink(second, link)).result.data.status, "JOINED");
  assert.equal((await request("GET", `/api/v1/groups/${group_id}`, { user: recipient })).status, 200);
  assert.deepEqual(await usage(link), { used_count: 2, redemptions: 2 });
  assert.equal((await select(`SELECT count(*)::integer AS count FROM friendships
    WHERE :user_id IN (user_id_a, user_id_b)`, { user_id: recipient.user_id }))[0].count, 0);
  assert.equal((await request("POST", "/api/v1/invitations", {
    user: recipient, body: { invite_type: "GROUP_INVITE", group_id },
  })).result.error.code, "INVITATION_PERMISSION_DENIED");
  assert.equal((await request("POST", `/api/v1/groups/${group_id}/leave`, { user: recipient })).status, 200);
  assert.equal((await acceptLink(recipient, link)).result.error.code, "INVITATION_ALREADY_REDEEMED");
});

test("an eligible pending direct invitation takes precedence and preserves the link quota", async () => {
  const owner = await createUser("지정 초대 소유자");
  const recipient = await createUser("지정 초대 수신자");
  const [first_id, second_id] = [owner.user_id, recipient.user_id].sort();
  await sequelize.query("INSERT INTO friendships (user_id_a, user_id_b) VALUES (:first_id, :second_id)", {
    replacements: { first_id, second_id },
  });
  const group_id = await createGroup(owner);
  const direct = await request("POST", `/api/v1/groups/${group_id}/invitations`, {
    user: owner, body: { invitee_user_ids: [recipient.user_id] },
  });
  assert.equal(direct.status, 201);
  const link = await issue(owner, group_id);
  const preview = await resolveLink(recipient, link);
  assert.equal(preview.result.data.status, "DIRECT_INVITATION_PENDING");
  const action = await acceptLink(recipient, link);
  const { direct_invitation_id, status } = action.result.data;
  assert.equal(status, "DIRECT_INVITATION_PENDING");
  assert.equal(direct_invitation_id, preview.result.data.direct_invitation_id);
  assert.equal((await request("PUT", `/api/v1/group-invitations/${direct_invitation_id}/respond`, {
    user: recipient, body: { action: "accept" },
  })).status, 200);
  assert.equal((await acceptLink(recipient, link)).result.data.status, "ALREADY_MEMBER");
  assert.deepEqual(await usage(link), { used_count: 0, redemptions: 0 });
});

test("failed friend notification rolls the request and redemption back together", async () => {
  const owner = await createUser("알림 실패 초대자");
  const recipient = await createUser("알림 실패 수신자");
  const link = await issue(owner);
  await sequelize.query(`ALTER TABLE notifications ADD CONSTRAINT ck_invitation_test_notification
    CHECK (user_id <> :user_id)`, { replacements: { user_id: owner.user_id } });
  try {
    const result = await request("POST", "/api/v1/friend-requests", {
      user: recipient, body: { addressee_user_id: owner.user_id, invite_token: link.invite_token },
    });
    assert.equal(result.status, 500);
    const [row] = await select("SELECT count(*)::integer AS count FROM friend_requests WHERE addressee_user_id = :user_id",
      { user_id: owner.user_id });
    assert.equal(row.count, 0);
    assert.deepEqual(await usage(link), { used_count: 0, redemptions: 0 });
  } finally {
    await sequelize.query("ALTER TABLE notifications DROP CONSTRAINT ck_invitation_test_notification");
  }
});

test("concurrent group joins preserve both the last seat across links and the last use on one link", async () => {
  const owner = await createUser("동시 가입 그룹 소유자");
  const first = await createUser("동시 참여자 A");
  const second = await createUser("동시 참여자 B");
  const group_id = await createGroup(owner);
  const first_link = await issue(owner, group_id);
  const second_link = await issue(owner, group_id);
  process.env.GROUP_MEMBER_LIMIT = "2";
  try {
    const results = await Promise.all([acceptLink(first, first_link), acceptLink(second, second_link)]);
    assert.deepEqual(results.map((response) => response.status).sort(), [200, 409]);
    assert.equal(results.find((response) => response.status === 409).result.error.code, "GROUP_MEMBER_LIMIT_REACHED");
    assert.equal((await usage(first_link)).used_count + (await usage(second_link)).used_count, 1);
  } finally {
    delete process.env.GROUP_MEMBER_LIMIT;
  }
  process.env.GROUP_LINK_MAX_USES = "1";
  try {
    const capped = await issue(owner, await createGroup(owner));
    const results = await Promise.all([acceptLink(first, capped), acceptLink(second, capped)]);
    assert.deepEqual(results.map((response) => response.status).sort(), [200, 409]);
    assert.equal(results.find((response) => response.status === 409).result.error.code, "INVITATION_MAX_USES_EXCEEDED");
    assert.deepEqual(await usage(capped), { used_count: 1, redemptions: 1 });
  } finally {
    delete process.env.GROUP_LINK_MAX_USES;
  }
});

test("owner-only revocation, expiry, lost group authority and user deletion close old links", async () => {
  const owner = await createUser("폐기 테스트 소유자");
  const admin = await createUser("초대 권한 관리자");
  const recipient = await createUser("폐기 테스트 수신자");
  const friend_link = await issue(owner);
  const revoke_path = `/api/v1/invitations/${friend_link.invitation_id}`;
  assert.equal((await request("DELETE", revoke_path, { user: admin })).status, 404);
  const revoked = await request("DELETE", revoke_path, { user: owner });
  assert.equal(revoked.status, 200);
  assert.deepEqual((await request("DELETE", revoke_path, { user: owner })).result.data, revoked.result.data);
  assert.equal((await resolveLink(recipient, friend_link)).result.error.code, "INVITATION_REVOKED");

  const expired = await issue(owner);
  await sequelize.query(`UPDATE invitations SET created_at = now() - interval '2 days',
    expires_at = now() - interval '1 day' WHERE invitation_id = :invitation_id`, { replacements: expired });
  assert.equal((await resolveLink(recipient, expired)).result.error.code, "INVITATION_EXPIRED");

  const group_id = await createGroup(owner);
  const owner_link = await issue(owner, group_id);
  assert.equal((await acceptLink(admin, owner_link)).status, 200);
  const role_path = `/api/v1/groups/${group_id}/members/${admin.user_id}`;
  assert.equal((await request("PATCH", role_path, { user: owner, body: { role: "ADMIN" } })).status, 200);
  const admin_link = await issue(admin, group_id);
  assert.equal((await request("PATCH", role_path, { user: owner, body: { role: "MEMBER" } })).status, 200);
  assert.equal((await acceptLink(recipient, admin_link)).result.error.code, "INVITATION_REVOKED");
  assert.equal((await request("PATCH", role_path, { user: owner, body: { role: "ADMIN" } })).status, 200);
  assert.equal((await resolveLink(recipient, admin_link)).result.error.code, "INVITATION_REVOKED");
  assert.equal((await request("DELETE", `/api/v1/groups/${group_id}`, { user: owner })).status, 200);
  assert.equal((await acceptLink(recipient, owner_link)).result.error.code, "INVITATION_REVOKED");

  const deleting = await createUser("탈퇴 예정 초대자");
  const deletion_link = await issue(deleting);
  await deleting.update({ account_status: "DELETION_PENDING", deletion_requested_at: new Date() });
  assert.equal((await resolveLink(recipient, deletion_link)).result.error.code, "INVITATION_NOT_FOUND");
  await deleting.destroy();
  assert.equal(await usage(deletion_link), undefined);
});

test("public landing and well-known files avoid redirects, expose no account details and do not consume links", async (context) => {
  const owner = await createUser("공개 페이지에 없는 이름");
  const link = await issue(owner);
  const pathname = `/invite/${link.invite_token}`;
  const write_stdout = process.stdout.write.bind(process.stdout);
  const write_calls = context.mock.method(process.stdout, "write", (...args) => write_stdout(...args));
  const android = await request("GET", pathname, { headers: { "User-Agent": "Android", "X-Request-ID": link.invite_token } });
  assert.equal(android.status, 200);
  assert.match(android.result, /Android APK 다운로드/);
  assert.match(android.result, /action=invite&amp;invite_token=/);
  assert.doesNotMatch(android.result, /공개 페이지에 없는 이름|App Store에서 설치/);
  assert.equal(android.headers.get("referrer-policy"), "no-referrer");
  assert.match(android.headers.get("cache-control"), /no-store/);
  assert.match(android.headers.get("x-robots-tag"), /noindex/);
  assert.notEqual(android.headers.get("x-request-id"), link.invite_token);
  const ios = await request("GET", pathname, { headers: { "User-Agent": "iPhone" } });
  assert.match(ios.result, /apps.apple.com/);
  assert.doesNotMatch(ios.result, /Android APK 다운로드/);
  const unknown = await request("GET", `/invite/${randomBytes(32).toString("base64url")}`);
  assert.equal(unknown.status, 404);
  const asset = await request("GET", "/.well-known/assetlinks.json");
  assert.equal(asset.status, 200);
  assert.equal(asset.headers.get("location"), null);
  assert.equal(asset.result[0].target.sha256_cert_fingerprints[0], Array(32).fill("AB").join(":"));
  const aasa = await request("GET", "/.well-known/apple-app-site-association");
  assert.equal(aasa.status, 200);
  assert.equal(aasa.headers.get("location"), null);
  assert.deepEqual(aasa.result.applinks.details[0].paths, ["/invite/*"]);
  assert.deepEqual(await usage(link), { used_count: 0, redemptions: 0 });
  const logged = write_calls.mock.calls.map((call) => String(call.arguments[0])).join("");
  assert.match(logged, /GET \/invite\/:invite_token/);
  assert.ok(!logged.includes(link.invite_token));
});

test("public status confirms both invitation types without disclosing tokens or consuming links", async () => {
  const owner = await createUser("공개 상태 검증");
  const friend = await issue(owner);
  const group = await issue(owner, await createGroup(owner));
  const endpoint = "/api/v1/invitations/public-status";
  const getStatus = (invite_token) => request("POST", endpoint, { body: { invite_token } });

  for (const link of [friend, group]) {
    const result = await getStatus(link.invite_token);
    assert.equal(result.status, 200);
    assert.deepEqual(result.result.data, {
      invite_type: link.invite_type,
      app_scheme: process.env.INVITATION_KAKAO_LINK_SCHEME,
    });
    assert.match(result.headers.get("cache-control"), /no-store/);
    assert.doesNotMatch(JSON.stringify(result.result), /invite_token|inviter_name|invitation_id|group_name/);
    assert.deepEqual(await usage(link), { used_count: 0, redemptions: 0 });
  }

  const missing = await getStatus(randomBytes(32).toString("base64url"));
  assert.equal(missing.status, 404);
  assert.equal(missing.result.error.code, "INVITATION_NOT_FOUND");
  assert.equal((await getStatus("invalid")).status, 400);

  const revoke_path = `/api/v1/invitations/${group.invitation_id}`;
  assert.equal((await request("DELETE", revoke_path, { user: owner })).status, 200);
  assert.equal((await getStatus(group.invite_token)).status, 404);

  process.env.INVITATION_LINKS_ENABLED = "false";
  try {
    const disabled = await getStatus(friend.invite_token);
    assert.equal(disabled.status, 404);
    assert.equal(disabled.result.error.code, "INVITATIONS_DISABLED");
  } finally {
    process.env.INVITATION_LINKS_ENABLED = "true";
  }
});

test("validation and shared database rate limits do not echo tokens", async () => {
  const owner = await createUser("요청 제한 검증");
  const link = await issue(owner);
  const malformed = `{"invite_token":"${link.invite_token}",}`;
  for (const endpoint of ["/api/v1/invitations/public-status", "/api/v1/invitations/resolve", "/api/v1/friend-requests"]) {
    const response = await request("POST", endpoint, { user: owner, raw_body: malformed });
    assert.equal(response.status, 400);
    assert.ok(!JSON.stringify(response.result).includes(link.invite_token));
  }
  const failure = await request("POST", "/api/v1/friend-requests", {
    user: owner, body: { addressee_user_id: "invalid", invite_token: link.invite_token },
  });
  assert.equal(failure.status, 400);
  assert.ok(!JSON.stringify(failure.result).includes(link.invite_token));
  process.env.INVITATION_RESOLVE_LIMIT_PER_MINUTE = "2";
  try {
    await sequelize.query(`INSERT INTO invitation_rate_limits (user_id, operation, window_start, hits)
      VALUES (:user_id, 'resolve', date_trunc('minute', now()) + interval '1 minute', 1)`,
      { replacements: { user_id: owner.user_id } });
    const closed = await Promise.all([resolveLink(owner, link), resolveLink(owner, link)]);
    assert.deepEqual(closed.map((response) => response.status).sort(), [200, 429]);
    assert.equal(closed.find((response) => response.status === 429).headers.get("retry-after"), "60");
  } finally {
    delete process.env.INVITATION_RESOLVE_LIMIT_PER_MINUTE;
  }
});
