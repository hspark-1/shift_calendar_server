const assert = require("node:assert/strict");
const { once } = require("node:events");
const { request: httpRequest } = require("node:http");
const test = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const { ForeignKeyConstraintError } = require("sequelize");

process.env.NODE_ENV = "production";
process.env.JWT_SECRET = "shift-type-payload-test-access-secret";
process.env.REQUEST_BODY_LIMIT = "100kb";

const { app } = require("../dist/index");
const { User } = require("../dist/models");
const shift_template_service = require("../dist/services/shiftTemplateService");
const { errorHandler } = require("../dist/middlewares/errorHandler");
const { requestContextMiddleware } = require("../dist/middlewares/requestContext");
const { logShiftTypePayload, shift_type_update_path } = require("../dist/middlewares/shiftTypePayloadLog");
const { summarizeError } = require("../dist/utils/logger");

const shift_type_id = "34fb24fe-bad8-45c8-8b5f-82f23746af1f";
const route = "/api/v1/shift-types/" + shift_type_id;
const private_marker = "synthetic-private-marker";
const internal_error = {
  success: false,
  error: { code: "INTERNAL_SERVER_ERROR", message: "서버 오류가 발생했습니다." },
};

function foreignKeyError(constraint = "fk_work_shifts_schedule") {
  return new ForeignKeyConstraintError({
    parent: Object.assign(new Error(private_marker), {
      code: "23503",
      constraint,
      detail: private_marker,
      sql: private_marker,
      parameters: [private_marker],
    }),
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

async function put(base_url, request_id, body, { method = "PUT", raw = false } = {}) {
  const token = jwt.sign({ user_id: "test-user" }, process.env.JWT_SECRET);
  return fetch(base_url + route + "?skip=" + private_marker, {
    method,
    signal: AbortSignal.timeout(5000),
    headers: {
      "Authorization": "Bearer " + token,
      "Content-Type": "application/json",
      "X-Request-ID": request_id,
      "X-Test-Secret": private_marker,
    },
    body: raw ? body : JSON.stringify(body),
  });
}

function captureLogs(t) {
  const access = [];
  const write = process.stdout.write;
  t.mock.method(process.stdout, "write", function (chunk, ...args) {
    if (typeof chunk === "string" && chunk.includes(" request_id=")) {
      access.push(chunk);
      return true;
    }
    return write.call(this, chunk, ...args);
  });
  const stdout = t.mock.method(console, "log", () => {});
  const stderr = t.mock.method(console, "error", () => {});
  const lines = (mock) => mock.mock.calls.map(({ arguments: args }) => args[0]);
  return {
    access,
    stdout: () => lines(stdout),
    errors: () => lines(stderr).map((line) => JSON.parse(line)),
    payloads: () => lines(stdout).map((line) => JSON.parse(line)).filter(
      (entry) => entry.event === "api_payload",
    ),
  };
}

function mockActiveUser(t) {
  return t.mock.method(User, "findByPk", async () => ({
    user_id: "test-user",
    account_status: "ACTIVE",
    profile_completed_at: new Date(0),
  }));
}

function enableLogging(t) {
  const previous_flag = process.env.API_PAYLOAD_LOG_ENABLED;
  process.env.API_PAYLOAD_LOG_ENABLED = "true";
  t.after(() => {
    if (previous_flag === undefined) delete process.env.API_PAYLOAD_LOG_ENABLED;
    else process.env.API_PAYLOAD_LOG_ENABLED = previous_flag;
  });
}

function createHarness(handler) {
  const harness = express();
  harness.use(requestContextMiddleware, express.json());
  harness.put("/api/v1" + shift_type_update_path, logShiftTypePayload, handler);
  harness.use(errorHandler);
  return harness;
}

test("실제 PUT 라우트는 동시 요청별 응답, 접근 로그, 기존 오류와 본문 이벤트를 연결한다", async (t) => {
  enableLogging(t);
  const logs = captureLogs(t);
  mockActiveUser(t);
  const first_started = Promise.withResolvers();
  const second_started = Promise.withResolvers();
  const fk_error = foreignKeyError();

  t.mock.method(shift_template_service, "updateShiftType", async (_user_id, _type_id, input) => {
    if (input.alarm_enabled === false) {
      first_started.resolve();
      await second_started.promise;
      throw fk_error;
    }
    second_started.resolve();
    throw new Error(private_marker);
  });

  const base_url = await listen(t, app);
  const first = put(base_url, "payload-fk", {
    start_time: null,
    end_time: "",
    alarm_enabled: false,
    alarm_minutes_before: 1440,
    alarm_repeat_interval_minutes: 5,
    alarm_repeat_count: 3,
    name: private_marker,
    code: private_marker,
    token: private_marker,
  });
  await Promise.race([
    first_started.promise,
    first.then(() => assert.fail("첫 번째 요청이 근무 타입 수정 서비스에 도달해야 한다.")),
  ]);
  const second = put(base_url, "payload-unknown", {
    start_time: "07:31:22",
    alarm_enabled: true,
  });

  const [first_response, second_response] = await Promise.all([first, second]);
  for (const [response, id] of [
    [first_response, "payload-fk"],
    [second_response, "payload-unknown"],
  ]) {
    assert.equal(response.status, 500);
    assert.equal(response.headers.get("x-request-id"), id);
    assert.deepEqual(await response.json(), internal_error);
    assert.equal(logs.errors().filter(
      (entry) => entry.context === "calendar_update_shift_type_failed" && entry.request_id === id,
    ).length, 1);
    assert.equal(logs.access.filter((line) => line.includes("request_id=" + id)).length, 1);
    assert.equal(logs.payloads().filter((entry) => entry.request_id === id).length, 1);
  }

  const by_id = Object.fromEntries(logs.payloads().map((entry) => [entry.request_id, entry]));
  assert.deepEqual(by_id["payload-fk"], {
    level: "error",
    event: "api_payload",
    request_id: "payload-fk",
    method: "PUT",
    route: "/api/v1/shift-types/:shift_type_id",
    status: 500,
    request_body: {
      start_time: "null",
      end_time: "empty",
      alarm_enabled: false,
      alarm_minutes_before: 1440,
      alarm_repeat_interval_minutes: 5,
      alarm_repeat_count: 3,
    },
    response_body: internal_error,
    error_context: "calendar_update_shift_type_failed",
    error_message: "Foreign key constraint violated",
    db_sqlstate: "23503",
    db_constraint: "fk_work_shifts_schedule",
  });
  assert.deepEqual(by_id["payload-unknown"].request_body, {
    start_time: "provided", end_time: "omitted", alarm_enabled: true,
  });
  assert.equal(by_id["payload-unknown"].error_message, null);
  assert.equal(by_id["payload-unknown"].db_sqlstate, undefined);
  assert.equal(logs.errors().find((entry) => entry.request_id === "payload-fk").error_message,
    "Foreign key constraint violated");
  assert.doesNotMatch(JSON.stringify([logs.stdout(), logs.errors(), logs.access]),
    /synthetic-private-marker|07:31:22/);
  assert.doesNotMatch(logs.stdout().join("\n"), new RegExp(shift_type_id));
});

test("공통 오류 핸들러의 고정 메시지와 같은 DB 오류 객체의 요약만 남긴다", async (t) => {
  enableLogging(t);
  const logs = captureLogs(t);
  const base_url = await listen(t, createHarness((_req, _res, next) => {
    next(foreignKeyError(private_marker));
  }));
  const response = await put(base_url, "payload-unhandled", {});
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), {
    success: false,
    message: "서버 내부 오류가 발생했습니다.",
    request_id: "payload-unhandled",
  });
  const [event] = logs.payloads();
  assert.equal(logs.payloads().length, 1);
  assert.deepEqual(event.response_body, {
    success: false, message: "서버 내부 오류가 발생했습니다.",
  });
  assert.equal(event.error_context, "unhandled_request_error");
  assert.equal(event.db_sqlstate, "23503");
  assert.equal(event.db_constraint, undefined);
  assert.equal(event.error_message, "Foreign key constraint violated");
  assert.equal(logs.errors()[0].request_id, event.request_id);
  assert.doesNotMatch(JSON.stringify([logs.stdout(), logs.errors()]), /synthetic-private-marker/);

  assert.deepEqual(summarizeError({
    parent: { code: "unknown", constraint: "fk_work_shifts_schedule" },
    original: { code: "23503" },
    constraint: "fk_work_shifts_schedule",
  }), { error_message: "Foreign key constraint violated", db_sqlstate: "23503" });
  assert.deepEqual(summarizeError({
    code: "23514", constraint: "ck_shift_types_alarm_settings",
  }), {
    error_message: "Check constraint violated",
    db_sqlstate: "23514",
    db_constraint: "ck_shift_types_alarm_settings",
  });
});

test("대상 URL의 인증 503을 기록하고 200, 4xx, 파싱 오류, 다른 메서드와 OFF는 제외한다", async (t) => {
  enableLogging(t);
  const logs = captureLogs(t);
  const find_user = mockActiveUser(t);
  t.mock.method(shift_template_service, "updateShiftType", async (_user_id, _type_id, input) => {
    if (input.alarm_enabled) throw foreignKeyError();
    return { shift_type_id };
  });
  t.mock.method(shift_template_service, "deleteShiftType", async () => { throw foreignKeyError(); });
  const base_url = await listen(t, app);
  const cases = [
    ["success", { alarm_enabled: false }, {}, 200],
    ["bad-alarm", { alarm_repeat_count: 6 }, {}, 400],
    ["malformed", "{", { raw: true }, 400],
    ["too-large", JSON.stringify({ name: "x".repeat(103 * 1024) }), { raw: true }, 413],
    ["delete", {}, { method: "DELETE" }, 500],
  ];
  for (const [id, body, options, status] of cases) {
    const response = await put(base_url, id, body, options);
    assert.equal(response.status, status, id);
    await response.text();
  }
  assert.deepEqual(logs.payloads(), []);

  process.env.API_PAYLOAD_LOG_ENABLED = "false";
  const disabled = await put(base_url, "payload-disabled", { alarm_enabled: true });
  assert.equal(disabled.status, 500);
  assert.deepEqual(await disabled.json(), internal_error);
  assert.ok(logs.errors().some((entry) => entry.request_id === "payload-disabled"));
  assert.deepEqual(logs.payloads(), []);

  process.env.API_PAYLOAD_LOG_ENABLED = "true";
  find_user.mock.mockImplementation(async () => { throw new Error(private_marker); });
  const auth_error = await put(base_url, "payload-auth", { alarm_repeat_count: 6 });
  assert.equal(auth_error.status, 503);
  const [event] = logs.payloads();
  assert.equal(event.request_id, "payload-auth");
  assert.equal(event.error_context, null);
  assert.equal(event.error_message, null);
  assert.deepEqual(event.request_body, { start_time: "omitted", end_time: "omitted" });
  assert.equal(event.response_body.error.code, "PHONE_VERIFICATION_UNAVAILABLE");
  await auth_error.text();
});

test("최종 JSON 상태와 응답 메서드 반환을 보존하고 자유 텍스트와 비JSON을 제외한다", async (t) => {
  enableLogging(t);
  const logs = captureLogs(t);
  const response_body = {
    success: false,
    error: { code: private_marker, message: private_marker },
    message: private_marker,
    stack: private_marker,
    data: { name: private_marker },
    errors: [private_marker],
  };
  const base_url = await listen(t, createHarness((req, res) => {
    if (req.request_id === "payload-text") {
      res.status(500).send("plain text");
      return;
    }
    assert.equal(res.status(502).json(response_body), res);
  }));

  const response = await put(base_url, "payload-json", {});
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), response_body);
  const text_response = await put(base_url, "payload-text", {});
  assert.equal(text_response.status, 500);
  assert.equal(await text_response.text(), "plain text");
  assert.deepEqual(logs.payloads().map((entry) => entry.response_body), [{ success: false }]);
  assert.doesNotMatch(logs.stdout().join("\n"), /synthetic-private-marker/);
});

test("정제 본문 초과와 로그 출력 실패는 HTTP 응답에 영향을 주지 않는다", async (t) => {
  enableLogging(t);
  const logs = captureLogs(t);
  const byteLength = Buffer.byteLength;
  t.mock.method(Buffer, "byteLength", (value, ...args) => {
    if (value === '{"start_time":"omitted","end_time":"omitted"}' || value === '{"success":false}') {
      return 2049;
    }
    return byteLength(value, ...args);
  });
  const body = { success: false, data: private_marker };
  const base_url = await listen(t, createHarness((req, res, next) => {
    if (req.request_id === "payload-throw") next(foreignKeyError());
    else res.status(500).json(body);
  }));

  const response = await put(base_url, "payload-size", {});
  assert.deepEqual(await response.json(), body);
  const [event] = logs.payloads();
  assert.equal(event.request_body, null);
  assert.equal(event.response_body, null);
  assert.equal(event.request_body_omitted, true);
  assert.equal(event.response_body_omitted, true);
  console.error.mock.mockImplementation(() => { throw new Error("stderr failed"); });
  console.log.mock.mockImplementation(() => { throw new Error("stdout failed"); });
  const failure = await put(base_url, "payload-throw", {});
  assert.equal(failure.status, 500);
  assert.equal((await failure.json()).message, "서버 내부 오류가 발생했습니다.");
});

test("응답을 마치기 전에 연결이 끊기면 본문 이벤트를 출력하지 않는다", { timeout: 5000 }, async (t) => {
  enableLogging(t);
  const logs = captureLogs(t);
  const entered = Promise.withResolvers();
  const closed = Promise.withResolvers();
  const base_url = await listen(t, createHarness((_req, res) => {
    res.status(500);
    res.once("close", closed.resolve);
    entered.resolve();
  }));
  const request = httpRequest(base_url + route, { method: "PUT" });
  request.on("error", () => {});
  request.end();
  await entered.promise;
  request.destroy();
  await closed.promise;
  assert.deepEqual(logs.payloads(), []);
});
