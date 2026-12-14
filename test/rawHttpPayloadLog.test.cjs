const assert = require("node:assert/strict");
const { once } = require("node:events");
const test = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const { gzipSync } = require("node:zlib");

process.env.NODE_ENV = "production";
process.env.API_RAW_PAYLOAD_LOG_ENABLED = "true";
process.env.JWT_SECRET = "raw-http-payload-local-test-secret";

const { app } = require("../dist/index");
const { User } = require("../dist/models");
const preferences = require("../dist/services/pushPreferenceService");
const shift_templates = require("../dist/services/shiftTemplateService");
const { captureRawJsonRequest, logRawHttpPayload } = require("../dist/middlewares/rawHttpPayloadLog");
const { requestContextMiddleware } = require("../dist/middlewares/requestContext");

const push_path = "/api/v1/users/me/push-preferences";
const shift_type_id = "34fb24fe-bad8-45c8-8b5f-82f23746af1f";
const shift_path = "/api/v1/shift-types/" + shift_type_id;
const private_marker = "synthetic-private-marker";

function captureEvents(t) {
  const output = t.mock.method(console, "log", () => {});
  return () => output.mock.calls.flatMap(({ arguments: [line] }) => {
    if (typeof line !== "string" || !line.includes('"event":"api_http_payload"')) return [];
    return [JSON.parse(line)];
  });
}

async function listen(t, server_app) {
  const server = server_app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  return "http://127.0.0.1:" + server.address().port;
}

function mockActiveUser(t) {
  t.mock.method(User, "findByPk", async () => ({
    user_id: "test-user",
    account_status: "ACTIVE",
    profile_completed_at: new Date(0),
  }));
}

function send(base_url, path, id, { method = "GET", body, auth = true, headers = {} } = {}) {
  return fetch(base_url + path, {
    method, body, signal: AbortSignal.timeout(5000),
    headers: {
      "X-Request-ID": id,
      ...(auth && { Authorization: "Bearer " + jwt.sign({ user_id: "test-user" }, process.env.JWT_SECRET) }),
      ...(body && { "Content-Type": "application/json" }),
      ...headers,
    },
  });
}

test("HTTP 접근 로그와 JSON 이벤트는 인증된 요청자 UUID만 기록한다", async (t) => {
  const events = captureEvents(t);
  const access_lines = [];
  const write = process.stdout.write;
  t.mock.method(process.stdout, "write", function (chunk, ...args) {
    if (typeof chunk === "string" && chunk.includes(" request_id=actor-")) {
      access_lines.push(chunk.trimEnd());
      return true;
    }
    return write.call(this, chunk, ...args);
  });

  const authenticated_id = "1b239f2e-5c54-4f93-af12-4a140906cff5";
  const untrusted_id = "fa9f5f31-953a-4d80-a840-6a64df2440f4";
  const find_user = t.mock.method(User, "findByPk", async () => ({
    user_id: authenticated_id.toUpperCase(),
    email: private_marker,
    account_status: "ACTIVE",
    profile_completed_at: new Date(0),
  }));
  t.mock.method(preferences, "getPushPreference", async () => ({ push_enabled: true, updated_at: null }));

  const base_url = await listen(t, app);
  const route = `${push_path}?user_id=${untrusted_id}`;
  const headers = { "X-User-ID": untrusted_id };
  const verifyLogs = async (id, status, user_id, options = {}) => {
    const response = await send(base_url, route, id, { ...options, headers });
    assert.equal(response.status, status);
    await response.text();
    const line = access_lines.find((entry) => entry.includes(` request_id=${id} `));
    assert.ok(line?.endsWith(` request_id=${id} user_id=${user_id}`), line);
    assert.equal(events().find((entry) => entry.request_id === id).user_id, user_id);
  };

  await verifyLogs("actor-verified", 200, authenticated_id);
  await verifyLogs("actor-guest", 401, null, { auth: false });
  find_user.mock.mockImplementation(async () => null);
  await verifyLogs("actor-not-found", 401, null);
  find_user.mock.mockImplementation(async () => ({
    user_id: authenticated_id + "\n",
    account_status: "ACTIVE",
    profile_completed_at: new Date(0),
  }));
  await verifyLogs("actor-malformed", 200, null);

  const logs = JSON.stringify([access_lines, events()]);
  assert.equal(access_lines.length, 4);
  assert.ok(!logs.includes(untrusted_id));
  assert.doesNotMatch(logs, /synthetic-private-marker|Authorization|Bearer|test-user/);
});

test("실제 API에서 요청과 전송 응답의 JSON 문자열을 요청 ID별로 보존한다", async (t) => {
  const events = captureEvents(t);
  mockActiveUser(t);
  t.mock.method(preferences, "setPushPreference", async (_id, push_enabled) => ({
    push_enabled,
    updated_at: new Date("2026-12-12T01:02:03.000Z"),
  }));
  const previous_spaces = app.get("json spaces");
  app.set("json spaces", 2);
  t.after(() => app.set("json spaces", previous_spaces));

  const base_url = await listen(t, app);
  const requests = [
    ["raw-off", ' {\n  "push_enabled" : false\n}\n', false],
    ["raw-on", '{"push_enabled":true}', true],
  ];
  await Promise.all(requests.map(async ([id, raw_request, enabled]) => {
    const response = await send(base_url, push_path + "?unused=" + private_marker, id, {
      method: "PUT", body: raw_request, headers: { "X-Test-Secret": private_marker },
    });
    const raw_response = await response.text();
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("x-request-id"), id);
    assert.equal(JSON.parse(raw_response).data.push_enabled, enabled);
    assert.match(raw_response, /\n  "success": true/);
    const event = events().find((entry) => entry.request_id === id);
    assert.equal(event.route, push_path);
    assert.equal(event.method, "PUT");
    assert.equal(event.status, 200);
    assert.ok(event.duration_ms >= 0);
    assert.equal(event.request_body_raw, raw_request);
    assert.equal(event.response_body_raw, raw_response);
    assert.equal(event.response_bytes, Buffer.byteLength(raw_response));
    assert.equal(event.response_content_type, "application/json");
  }));
  assert.equal(events().length, requests.length);
  assert.doesNotMatch(JSON.stringify(events()), /synthetic-private-marker|Authorization/i);
});

test("혼합·중복 키·초과·압축·파싱 오류 본문과 인증 경로의 원본은 저장하지 않는다", async (t) => {
  const events = captureEvents(t);
  mockActiveUser(t);
  t.mock.method(preferences, "setPushPreference", async (_id, push_enabled) => ({ push_enabled, updated_at: null }));
  const base_url = await listen(t, app);
  const cases = [
    ["extra-field", '{"push_enabled":true,"phone":"' + private_marker + '"}', {}, 400],
    ["duplicate-key", '{"push_enabled":"' + private_marker + '","push_enabled":true}', {}, 200],
    ["oversized-log", ' '.repeat(2048) + '{"push_enabled":true}', {}, 200],
    ["gzip", gzipSync('{"push_enabled":true}'), { "Content-Encoding": "gzip" }, 200],
    ["malformed", '{"push_enabled":' + private_marker, {}, 400],
  ];
  for (const [id, raw_request, headers, status] of cases) {
    const response = await send(base_url, push_path, id, { method: "PUT", body: raw_request, headers });
    const raw_response = await response.text();
    const event = events().find((entry) => entry.request_id === id);
    assert.equal(response.status, status, id);
    assert.equal(event.status, status);
    assert.equal(event.request_body_raw, null);
    if (id === "malformed") assert.equal(event.response_body_raw, raw_response);
  }

  const denied = await send(base_url, "/api/v1/auth/phone/challenges", "auth-private", {
    method: "POST", body: JSON.stringify({ phone: private_marker, purpose: "SIGNUP" }), auth: false,
  });
  assert.equal(denied.status, 401);
  await denied.text();
  const auth_event = events().find((entry) => entry.request_id === "auth-private");
  assert.equal(auth_event.status, 401);
  assert.equal(auth_event.request_body_raw, null);
  assert.equal(auth_event.response_body_raw, null);
  assert.doesNotMatch(JSON.stringify(events()), /synthetic-private-marker/);
});

test("근무 타입 수정의 알람 요청과 고정 5xx JSON을 보존하고 경로 식별자는 제외한다", async (t) => {
  const events = captureEvents(t);
  mockActiveUser(t);
  t.mock.method(shift_templates, "updateShiftType", async () => { throw new Error(private_marker); });
  t.mock.method(console, "error", () => {});
  const base_url = await listen(t, app);
  const raw_request = '{ "alarm_repeat_count": 2, "alarm_enabled": false }';
  const response = await send(base_url, shift_path, "shift-raw", { method: "PUT", body: raw_request });
  const raw_response = await response.text();
  assert.equal(response.status, 500);
  const [event] = events();
  assert.equal(event.route, "/api/v1/shift-types/:shift_type_id");
  assert.equal(event.request_body_raw, raw_request);
  assert.equal(event.response_body_raw, raw_response);
  assert.doesNotMatch(JSON.stringify(events()), /synthetic-private-marker/);
  assert.ok(!JSON.stringify(events()).includes(shift_type_id));
});

test("근무 타입 삭제에서 사용 중인 409만 INFO로 기록하고 실제 실패는 오류로 남긴다", async (t) => {
  const events = captureEvents(t);
  const errors = t.mock.method(console, "error", () => {});
  mockActiveUser(t);
  const delete_shift_type = t.mock.method(shift_templates, "deleteShiftType", async () => {
    throw new Error("IN_USE");
  });
  const base_url = await listen(t, app);
  const conflict = await send(base_url, shift_path, "shift-in-use", { method: "DELETE" });
  assert.equal(conflict.status, 409);
  assert.deepEqual(await conflict.json(), {
    success: false,
    error: { code: "IN_USE", message: "해당 근무 타입이 사용 중이어서 삭제할 수 없습니다." },
  });
  const conflict_event = events().find((entry) => entry.request_id === "shift-in-use");
  assert.equal(conflict_event.status, 409);
  assert.equal(conflict_event.level, "info");
  assert.equal(conflict_event.expected_conflict, "IN_USE");
  assert.equal(conflict_event.response_body_raw, null);
  assert.equal(errors.mock.callCount(), 0);

  delete_shift_type.mock.mockImplementation(async () => { throw new Error(private_marker); });
  const failure = await send(base_url, shift_path, "shift-delete-failure", { method: "DELETE" });
  assert.equal(failure.status, 500);
  assert.equal((await failure.json()).error.code, "INTERNAL_SERVER_ERROR");
  const failure_event = events().find((entry) => entry.request_id === "shift-delete-failure");
  assert.equal(failure_event.level, "error");
  assert.equal(failure_event.expected_conflict, undefined);
  assert.equal(errors.mock.callCount(), 1);
  const [error_line] = errors.mock.calls[0].arguments;
  assert.equal(JSON.parse(error_line).context, "calendar_delete_shift_type_failed");
  assert.equal(JSON.parse(error_line).request_id, "shift-delete-failure");
  assert.doesNotMatch(error_line, /synthetic-private-marker/);
});

test("비JSON·스트림·조건부 304·HEAD와 민감한 응답은 원본을 저장하지 않는다", async (t) => {
  const events = captureEvents(t);
  const harness = express();
  harness.use(requestContextMiddleware, logRawHttpPayload, express.json({ verify: captureRawJsonRequest }));
  const preference = { success: true, data: { push_enabled: false, updated_at: null } };
  harness.get(push_path, (req, res) => {
    if (req.request_id === "binary") return res.type("image/png").send(Buffer.from([1, 2, 3]));
    if (req.request_id === "sensitive-response") return res.json({ ...preference, token: private_marker });
    if (req.request_id === "stream") {
      const raw = JSON.stringify(preference);
      res.type("json").write(raw.slice(0, 1));
      return res.end(raw.slice(1));
    }
    return res.json(preference);
  });

  const base_url = await listen(t, harness);
  const initial = await send(base_url, push_path, "etag");
  await initial.text();
  const cases = [
    ["binary", {}, 200, 3, "image/png"],
    ["sensitive-response", {}, 200, undefined, "application/json"],
    ["stream", {}, 200, null, "application/json"],
    ["head", { method: "HEAD" }, 200, 0, "application/json"],
    ["fresh", { headers: { "If-None-Match": initial.headers.get("etag"), "Cache-Control": "max-age=0" } }, 304, 0, null],
  ];
  for (const [id, options, status, bytes, type] of cases) {
    const response = await send(base_url, push_path, id, options);
    await response.arrayBuffer();
    const event = events().find((entry) => entry.request_id === id);
    assert.equal(response.status, status);
    assert.equal(event.response_body_raw, null);
    if (bytes !== undefined) assert.equal(event.response_bytes, bytes);
    assert.equal(event.response_content_type, type);
  }
  assert.doesNotMatch(JSON.stringify(events()), /synthetic-private-marker/);
});

test("기본 설정과 로그 출력 실패에서도 기존 응답을 반환한다", async (t) => {
  const events = captureEvents(t);
  const module_path = require.resolve("../dist/index");
  const enabled_module = require.cache[module_path];
  delete process.env.API_RAW_PAYLOAD_LOG_ENABLED;
  delete require.cache[module_path];
  const { app: disabled_app } = require(module_path);
  require.cache[module_path] = enabled_module;
  process.env.API_RAW_PAYLOAD_LOG_ENABLED = "true";

  const disabled_url = await listen(t, disabled_app);
  const unauthorized = await send(disabled_url, push_path, "flag-off", { auth: false });
  assert.equal(unauthorized.status, 401);
  assert.equal((await unauthorized.json()).error.code, "UNAUTHORIZED");
  assert.equal(events().length, 0);

  const enabled_url = await listen(t, app);
  console.log.mock.mockImplementation(() => { throw new Error("log write failed"); });
  const response = await send(enabled_url, push_path, "sink-error", { auth: false });
  assert.equal(response.status, 401);
  assert.equal((await response.json()).error.code, "UNAUTHORIZED");
});
