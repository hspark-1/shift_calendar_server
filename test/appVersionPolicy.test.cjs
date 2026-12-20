const assert = require("node:assert/strict");
const test = require("node:test");
const express = require("express");
const policy_config = require("../dist/config/appVersionPolicy.js");
const {
  getAppVersionPolicy, createAppVersionPolicy,
  getAndroidApkVersionPolicy, createAndroidApkVersionPolicy,
  validateAppVersionPolicyConfiguration, AppVersionPolicyConfigurationError,
} = require("../dist/services/appVersionPolicyService.js");
const routes = require("../dist/routes/appVersionPolicyRoutes.js").default;
const { requestContextMiddleware } = require("../dist/middlewares/requestContext.js");

const original_policies = policy_config.app_version_policies;
const original_apk_policy = policy_config.android_apk_version_policy;
// 2026-12-20 출시용 서명 APK에서 확인한 빌드 13 정책.
const release_apk_settings = Object.freeze({
  minimum_compatibility_version: 4,
  latest_compatibility_version: 4,
  latest_version: "1.5.0",
  latest_build_number: 13,
  latest_release_build_number: 1,
  update_method: "APK",
  update_url: "https://www.shiftmate.co.kr/download/ShiftMate-1.5.0-13-android.apk",
  apk_size_bytes: 66463194,
  apk_sha256: "669d3f25577b42247e49e63ba86d0fbf23438800f5e73aba4775b386dde14f4a",
  apk_package_name: "com.hspark.shiftmate",
  apk_signing_certificate_sha256: "7a037ff5fa6ba80c20f4af898af745d5fd7c4b6870f19ab2a0a936032b23dfa4",
  message: "안정적인 서비스 이용을 위해 최신 앱으로 업데이트해 주세요.",
});
const none_settings = Object.freeze({
  minimum_compatibility_version: 0,
  latest_compatibility_version: null,
  latest_version: null,
  latest_build_number: null,
  update_method: "NONE",
  update_url: null,
  apk_size_bytes: null,
  apk_sha256: null,
  apk_package_name: null,
  apk_signing_certificate_sha256: null,
  message: "현재 제공되는 업데이트가 없습니다.",
});
// 계약 테스트용 가상 값. 실제 APK 또는 운영 배포 정책이 아니다.
const apk_settings = Object.freeze({
  minimum_compatibility_version: 2,
  latest_compatibility_version: 2,
  latest_version: "1.3.0",
  latest_build_number: 5,
  update_method: "APK",
  update_url: "https://www.shiftmate.co.kr/download/ShiftMate-1.3.0-5-android.apk",
  apk_size_bytes: 65000000,
  apk_sha256: "a".repeat(64),
  apk_package_name: "com.hspark.shiftmate",
  apk_signing_certificate_sha256: "b".repeat(64),
  message: "안정적인 서비스 이용을 위해 최신 앱으로 업데이트해 주세요.",
});
const apk_metadata_fields = Object.keys(none_settings).filter(field => none_settings[field] === null);
const next_release_settings = Object.freeze({
  ...apk_settings,
  latest_build_number: 8,
  latest_release_build_number: 1,
  update_url: "https://www.shiftmate.co.kr/download/ShiftMate-1.3.0-8-android.apk",
});
const legacy_expected = {
  IOS: {
    schema_version: 1, platform: "IOS", minimum_compatibility_version: 3,
    update_url: "https://apps.apple.com/kr/app/id6831957246", message: apk_settings.message,
  },
  ANDROID: {
    schema_version: 1, platform: "ANDROID", minimum_compatibility_version: 2,
    update_url: "https://play.google.com/store/apps/details?id=com.hspark.shiftmate", message: apk_settings.message,
  },
};
const legacy_keys = ["IOS", "ANDROID"].flatMap(platform => [
  `APP_UPDATE_${platform}_MIN_COMPATIBILITY_VERSION`,
  `APP_UPDATE_${platform}_URL`,
  `APP_UPDATE_${platform}_MESSAGE`,
]);
legacy_keys.push("APP_UPDATE_ANDROID_APK_MIN_COMPATIBILITY_VERSION", "APP_UPDATE_ANDROID_APK_URL");
const original_environment = Object.fromEntries(legacy_keys.map(key => [key, process.env[key]]));
test.afterEach(() => {
  policy_config.app_version_policies = original_policies;
  policy_config.android_apk_version_policy = original_apk_policy;
  for (const [key, value] of Object.entries(original_environment)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

function apkResponse(settings) {
  return { schema_version: 2, platform: "ANDROID", ...settings };
}

function assertInvalidApk(settings, field) {
  assert.throws(
    () => createAndroidApkVersionPolicy(settings),
    error => error instanceof AppVersionPolicyConfigurationError &&
      error.configuration_field === `ANDROID.APK.${field}`,
  );
}

function replacePolicy(platform, fields) {
  policy_config.app_version_policies = {
    ...policy_config.app_version_policies,
    [platform]: { ...policy_config.app_version_policies[platform], ...fields },
  };
}

test("소스 정본은 IOS 최소3·ANDROID Store 최소2이며 응답 변경이 정본을 바꾸지 않는다", () => {
  assert.doesNotThrow(validateAppVersionPolicyConfiguration);
  assert.ok(Object.isFrozen(original_policies));
  for (const platform of ["IOS", "ANDROID"]) {
    assert.ok(Object.isFrozen(original_policies[platform]));
    const policy = getAppVersionPolicy(platform);
    assert.equal(policy.minimum_compatibility_version, legacy_expected[platform].minimum_compatibility_version);
    assert.equal(policy.update_url, original_policies[platform].update_url);
    policy.minimum_compatibility_version = 999;
    assert.equal(getAppVersionPolicy(platform).minimum_compatibility_version, legacy_expected[platform].minimum_compatibility_version);
  }
});

test("과거 env가 남아도 최소값·URL·안내 문구를 덮어쓰지 못한다", () => {
  for (const key of legacy_keys) process.env[key] = "invalid-env-override";
  assert.doesNotThrow(validateAppVersionPolicyConfiguration);
  for (const platform of ["IOS", "ANDROID"]) {
    assert.deepEqual(getAppVersionPolicy(platform), {
      schema_version: 1, platform, ...original_policies[platform],
    });
  }
});

test("플랫폼별 소스 설정과 최소값 0의 URL 생략을 검증한다", () => {
  const ios_policy = createAppVersionPolicy("IOS", {
    ...original_policies.IOS, minimum_compatibility_version: 3, message: "새 규격 앱으로 업데이트해 주세요.",
  });
  assert.equal(ios_policy.minimum_compatibility_version, 3);
  assert.equal(ios_policy.message, "새 규격 앱으로 업데이트해 주세요.");
  assert.equal(getAppVersionPolicy("ANDROID").minimum_compatibility_version, 2);
  for (const platform of ["IOS", "ANDROID"]) {
    const policy = createAppVersionPolicy(platform, {
      ...original_policies[platform], minimum_compatibility_version: 0, update_url: null,
    });
    assert.equal(policy.minimum_compatibility_version, 0);
    assert.equal(policy.update_url, null);
  }
});

test("잘못된 정수·스토어 URL·메시지는 설정 필드명 오류로 거절한다", () => {
  for (const value of [-1, 1.5, NaN, Infinity, 2147483648, "1", null, true]) {
    assert.throws(() => createAppVersionPolicy("IOS", { ...original_policies.IOS, minimum_compatibility_version: value }), AppVersionPolicyConfigurationError);
  }
  for (const update_url of [null, "", 123, "http://apps.apple.com/app/id6831957246", "https://apps.apple.com.evil.test/app/id6831957246", "https://apps.apple.com/app/id123", "https://user:secret@apps.apple.com/app/id6831957246", "https://apps.apple.com/app/id6831957246?redirect=https://evil.test"]) {
    assert.throws(() => createAppVersionPolicy("IOS", { ...original_policies.IOS, update_url }), error => error.configuration_field === "IOS.update_url");
  }
  for (const message of ["가".repeat(301), "  ", null, 123]) {
    assert.throws(() => createAppVersionPolicy("IOS", { ...original_policies.IOS, message }), error => error.configuration_field === "IOS.message");
  }
});

async function withServer(run, configured_app) {
  const app = configured_app ?? express();
  if (!configured_app) {
    app.use(requestContextMiddleware);
    app.use("/api/v1", routes);
  }
  const server = await new Promise((resolve, reject) => {
    const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
    listener.once("error", reject);
  });
  try {
    await run(`http://127.0.0.1:${server.address().port}/api/v1/app/version-policy`);
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
}

test("실제 HTTP는 무인증 no-store와 소스 정책을 반환하고 잘못된 플랫폼을 검증한다", async () => {
  process.env.APP_UPDATE_IOS_MIN_COMPATIBILITY_VERSION = "999";
  await withServer(async base_url => {
    const response = await fetch(`${base_url}?platform=IOS`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.ok(response.headers.get("x-request-id"));
    assert.deepEqual(await response.json(), { success: true, data: getAppVersionPolicy("IOS") });
    for (const query_string of ["", "?platform=ios", "?platform=OTHER", "?platform=IOS&platform=ANDROID"]) {
      const invalid = await fetch(base_url + query_string);
      assert.equal(invalid.status, 400);
      assert.equal((await invalid.json()).error.code, "VALIDATION_ERROR");
    }
  });
});

test("잘못된 소스 설정은 안전한 503과 필드명 로그만 제공한다", async () => {
  replacePolicy("IOS", { update_url: "https://private-value.example.test" });
  const error_logs = [];
  const original_error = console.error;
  console.error = line => error_logs.push(line);
  try {
    await withServer(async base_url => {
      const response = await fetch(`${base_url}?platform=IOS`);
      assert.equal(response.status, 503);
      assert.equal(response.headers.get("cache-control"), "no-store");
      const body = await response.json();
      assert.equal(body.error.code, "APP_VERSION_POLICY_UNAVAILABLE");
      assert.ok(body.request_id);
      assert.equal(body.request_id, response.headers.get("x-request-id"));
      assert.doesNotMatch(JSON.stringify(body) + error_logs.join(""), /private-value/);
      assert.equal(JSON.parse(error_logs[0]).configuration_field, "IOS.update_url");
    });
  } finally {
    console.error = original_error;
  }
});

test("API 시작은 잘못된 소스 정책을 DB 연결·listen 이전에 거절한다", () => {
  const { spawnSync } = require("node:child_process");
  const fs = require("node:fs");
  const os = require("node:os");
  const path = require("node:path");
  const fixture_directory = fs.mkdtempSync(path.join(os.tmpdir(), "app-policy-source-"));
  const fixture_path = path.join(fixture_directory, "invalidPolicy.cjs");
  fs.writeFileSync(fixture_path, `const config = require(${JSON.stringify(path.join(__dirname, "../dist/config/appVersionPolicy.js"))});
config.app_version_policies = { ...config.app_version_policies, ANDROID: { ...config.app_version_policies.ANDROID, minimum_compatibility_version: "invalid-secret-value" } };`);
  try {
    const result = spawnSync(process.execPath, ["-r", fixture_path, path.join(__dirname, "../dist/index.js")], {
      env: {
        PATH: process.env.PATH, NODE_ENV: "test",
        DB_HOST: "127.0.0.1", DB_PORT: "1", DB_NAME: "unused", DB_USER: "unused", DB_PASSWORD: "unused",
        JWT_SECRET: "unused-test-access", JWT_REFRESH_SECRET: "unused-test-refresh",
        GOOGLE_SERVER_CLIENT_ID: "policy-test.apps.googleusercontent.com",
      }, encoding: "utf8", timeout: 5000,
    });
    assert.ifError(result.error);
    assert.equal(result.status, 1);
    const error_log = JSON.parse(result.stderr.trim());
    assert.equal(error_log.context, "server_start_failed");
    assert.equal(error_log.error_code, "APP_VERSION_POLICY_CONFIGURATION_ERROR");
    assert.equal(error_log.configuration_field, "ANDROID.minimum_compatibility_version");
    assert.doesNotMatch(result.stderr + result.stdout, /invalid-secret-value|PostgreSQL|서버가 .*실행 중/);
  } finally {
    fs.rmSync(fixture_directory, { recursive: true });
  }
});

test("생성된 OpenAPI는 무인증·오류 DTO·캐시 및 추적 헤더 계약을 제공한다", async () => {
  const { registerApiDocs } = require("../dist/openapi.js");
  const original_docs_enabled = process.env.API_DOCS_ENABLED;
  process.env.API_DOCS_ENABLED = "true";
  try {
    const docs_app = express();
    registerApiDocs(docs_app);
    await withServer(async base_url => {
      const docs_url = new URL("/api-docs/openapi.json", base_url);
      const response = await fetch(docs_url);
      assert.equal(response.status, 200);
      const spec = await response.json();
      const operation = spec.paths["/app/version-policy"].get;
      assert.deepEqual(operation.security, []);
      for (const status of ["200", "400", "503"]) {
        assert.ok(operation.responses[status].headers["Cache-Control"]);
        assert.ok(operation.responses[status].headers["X-Request-ID"]);
        assert.ok(operation.responses[status].content["application/json"].schema);
      }
      assert.ok(spec.components.schemas.AppVersionPolicy);
      assert.ok(spec.components.schemas.AppVersionPolicyError.required.includes("request_id"));
      const channel = operation.parameters.find(parameter => parameter.name === "update_channel");
      assert.equal(channel.in, "query");
      assert.equal(channel.required, false);
      assert.deepEqual(channel.schema.enum, ["APK"]);
      const success_content = operation.responses["200"].content["application/json"];
      assert.deepEqual(success_content.schema.properties.data.oneOf, [
        { $ref: "#/components/schemas/AppVersionPolicy" },
        { $ref: "#/components/schemas/AndroidApkVersionPolicy" },
      ]);
      const schemas = spec.components.schemas;
      assert.deepEqual(schemas.AndroidApkVersionPolicy.oneOf, [
        { $ref: "#/components/schemas/AndroidApkAvailablePolicy" },
        { $ref: "#/components/schemas/AndroidApkDisabledPolicy" },
      ]);
      const available = schemas.AndroidApkAvailablePolicy;
      const disabled = schemas.AndroidApkDisabledPolicy;
      for (const [schema, settings] of [[available, apk_settings], [disabled, none_settings]]) {
        assert.deepEqual(schema.required.sort(), Object.keys(apkResponse(settings)).sort());
        assert.deepEqual(schema.properties.schema_version.enum, [2]);
        assert.deepEqual(schema.properties.platform.enum, ["ANDROID"]);
        assert.deepEqual(schema.properties.update_method.enum, [settings.update_method]);
      }
      assert.deepEqual(disabled.properties.minimum_compatibility_version.enum, [0]);
      for (const field of apk_metadata_fields) {
        assert.equal(disabled.properties[field].nullable, true);
        assert.deepEqual(disabled.properties[field].enum, [null]);
        assert.notEqual(available.properties[field].nullable, true);
      }
      assert.equal(available.properties.apk_size_bytes.maximum, 536870912);
      assert.equal(available.properties.latest_build_number.maximum, 2147483647);
      assert.equal(available.properties.latest_release_build_number.minimum, 1);
      assert.equal(available.properties.latest_release_build_number.maximum, 2147483647);
      assert.equal(available.properties.latest_release_build_number.nullable, true);
      assert.equal(available.required.includes("latest_release_build_number"), false);
      assert.equal(disabled.required.includes("latest_release_build_number"), false);
      assert.deepEqual(disabled.properties.latest_release_build_number.enum, [null]);
      assert.equal(schemas.AppVersionPolicy.properties.latest_release_build_number, undefined);
      assert.equal(available.properties.latest_compatibility_version.maximum, 2147483647);
      assert.equal(available.properties.minimum_compatibility_version.maximum, 2147483647);
      for (const field of ["latest_version", "update_url", "apk_sha256", "apk_signing_certificate_sha256"]) {
        assert.match(apk_settings[field], new RegExp(available.properties[field].pattern));
      }
      assert.deepEqual(success_content.examples.directNone.value.data, apkResponse(none_settings));
      assert.deepEqual(success_content.examples.directApk.value.data, apkResponse(release_apk_settings));
      assert.deepEqual(success_content.examples.legacyIOS.value.data, legacy_expected.IOS);
      assert.deepEqual(success_content.examples.legacyANDROID.value.data, legacy_expected.ANDROID);
    }, docs_app);
  } finally {
    if (original_docs_enabled === undefined) delete process.env.API_DOCS_ENABLED;
    else process.env.API_DOCS_ENABLED = original_docs_enabled;
  }
});

test("정수 상한·300자 메시지와 Android 앱 식별자 경계를 검증한다", () => {
  const store_url = original_policies.ANDROID.update_url;
  const settings = { ...original_policies.ANDROID, minimum_compatibility_version: 2147483647, message: "가".repeat(300) };
  assert.equal(createAppVersionPolicy("ANDROID", settings).minimum_compatibility_version, 2147483647);
  for (const update_url of [
    store_url.replace("https:", "http:"),
    store_url.replace("play.google.com/", "play.google.com.evil.test/"),
    store_url.replace("com.hspark.shiftmate", "com.other.app"),
    `${store_url}&id=com.other.app`, `${store_url}&id=com.hspark.shiftmate`,
    `${store_url}#fragment`, store_url.replace("play.google.com/", "play.google.com:444/"),
  ]) {
    assert.throws(() => createAppVersionPolicy("ANDROID", { ...settings, update_url }), AppVersionPolicyConfigurationError);
  }
});

test("실제 앱 라우팅은 DB 없이 소스 정책과 3→2→0 복원을 응답한다", async () => {
  const { app } = require("../dist/index.js");
  const { sequelize } = require("../dist/config/database.js");
  const original_query = sequelize.query;
  sequelize.query = () => { throw new Error("정책 조회는 DB에 접근하면 안 됩니다."); };
  try {
    await withServer(async base_url => {
      for (const platform of ["IOS", "ANDROID"]) {
        const response = await fetch(`${base_url}?platform=${platform}`, { headers: { "X-Request-ID": "app-policy-contract-test" } });
        assert.equal(response.status, 200);
        assert.match(response.headers.get("content-type"), /^application\/json/);
        assert.equal(response.headers.get("cache-control"), "no-store");
        assert.equal(response.headers.get("x-request-id"), "app-policy-contract-test");
        assert.deepEqual((await response.json()).data, getAppVersionPolicy(platform));
      }
      for (const minimum of [3, 2, 0]) {
        replacePolicy("IOS", { minimum_compatibility_version: minimum });
        const response = await fetch(`${base_url}?platform=IOS`);
        assert.equal((await response.json()).data.minimum_compatibility_version, minimum);
      }
      for (const query_string of ["?platform[]=IOS", "?platform[name]=IOS"]) {
        const response = await fetch(base_url + query_string);
        assert.equal(response.status, 400);
        assert.equal((await response.json()).error.code, "VALIDATION_ERROR");
        assert.match(response.headers.get("cache-control"), /no-store/);
      }
    }, app);
  } finally {
    sequelize.query = original_query;
  }
});

test("Android 직접 배포 정본은 빌드 13·표시 1·최소 4를 반환하며 스토어 정책과 독립적이다", () => {
  assert.ok(Object.isFrozen(original_apk_policy));
  for (const key of legacy_keys) process.env[key] = "invalid-env-override";
  assert.doesNotThrow(validateAppVersionPolicyConfiguration);
  const policy = getAndroidApkVersionPolicy();
  assert.deepEqual(policy, apkResponse(release_apk_settings));
  policy.minimum_compatibility_version = 999;
  assert.deepEqual(getAndroidApkVersionPolicy(), apkResponse(release_apk_settings));
  for (const platform of ["IOS", "ANDROID"]) {
    assert.deepEqual(getAppVersionPolicy(platform), legacy_expected[platform]);
  }
  const settings = { ...apk_settings, message: "  확인  ", unexpected: "not-public" };
  assert.deepEqual(createAndroidApkVersionPolicy(settings), apkResponse({ ...apk_settings, message: "확인" }));
});

test("v2 표시용 번호는 versionCode와 독립이고 기존 계약은 유지한다", () => {
  assert.deepEqual(createAndroidApkVersionPolicy(next_release_settings), apkResponse(next_release_settings));
  assert.deepEqual(createAndroidApkVersionPolicy({ ...apk_settings, latest_release_build_number: null }), apkResponse(apk_settings));
  assert.deepEqual(createAndroidApkVersionPolicy({ ...none_settings, latest_release_build_number: null }), apkResponse(none_settings));
  for (const value of [0, -1, 1.5, "1", true, NaN, Infinity, 2147483648]) {
    assertInvalidApk({ ...next_release_settings, latest_release_build_number: value }, "latest_release_build_number");
  }
  assert.equal(createAndroidApkVersionPolicy({ ...next_release_settings, latest_release_build_number: 2147483647 }).latest_release_build_number, 2147483647);
  assertInvalidApk({ ...none_settings, latest_release_build_number: 1 }, "latest_release_build_number");
  assertInvalidApk({ ...next_release_settings, update_url: "https://www.shiftmate.co.kr/download/ShiftMate-1.3.0-1-android.apk" }, "update_url");
});

test("v2 기존 필수 필드는 생략할 수 없고 NONE은 최소0 및 기존 APK 메타데이터 null만 허용한다", () => {
  for (const settings of [none_settings, apk_settings]) {
    for (const field of Object.keys(settings)) {
      const missing = { ...settings };
      delete missing[field];
      assertInvalidApk(missing, field);
      assertInvalidApk({ ...settings, [field]: undefined }, field);
    }
  }
  assertInvalidApk({ ...none_settings, minimum_compatibility_version: 1 }, "minimum_compatibility_version");
  for (const field of apk_metadata_fields) {
    assertInvalidApk({ ...none_settings, [field]: apk_settings[field] }, field);
    assertInvalidApk({ ...apk_settings, [field]: null }, field);
  }
  for (const update_method of ["", "apk", "STORE", null, true, 1]) {
    assertInvalidApk({ ...none_settings, update_method }, "update_method");
  }
  for (const settings of [null, undefined, [], "invalid"]) {
    assert.throws(() => createAndroidApkVersionPolicy(settings),
      error => error instanceof AppVersionPolicyConfigurationError && error.configuration_field === "ANDROID.APK");
  }
});

test("v2 APK 정수 경계 및 최신 호환 번호와 표시 버전·빌드의 독립성을 검증한다", () => {
  for (const settings of [
    { ...apk_settings, minimum_compatibility_version: 0, latest_compatibility_version: 0, latest_version: "0.0.0",
      latest_build_number: 1, apk_size_bytes: 1, update_url: "https://www.shiftmate.co.kr/download/ShiftMate-0.0.0-1-android.apk" },
    { ...apk_settings, minimum_compatibility_version: 2147483647, latest_compatibility_version: 2147483647,
      latest_build_number: 2147483647, apk_size_bytes: 536870912,
      update_url: "https://www.shiftmate.co.kr/download/ShiftMate-1.3.0-2147483647-android.apk" },
    { ...apk_settings, minimum_compatibility_version: 0 },
    { ...apk_settings, latest_compatibility_version: 3 },
    { ...apk_settings, message: "가".repeat(300), latest_version: "12.0.345",
      update_url: "https://www.shiftmate.co.kr/download/ShiftMate-12.0.345-5-android.apk" },
  ]) {
    assert.deepEqual(createAndroidApkVersionPolicy(settings), apkResponse(settings));
  }
  for (const field of ["minimum_compatibility_version", "latest_compatibility_version", "latest_build_number", "apk_size_bytes"]) {
    for (const value of [-1, 2.5, NaN, Infinity, -Infinity, null, true, "2", 2147483648]) {
      assertInvalidApk({ ...apk_settings, [field]: value }, field);
    }
  }
  assertInvalidApk({ ...apk_settings, latest_compatibility_version: 1 }, "latest_compatibility_version");
  assertInvalidApk({ ...apk_settings, latest_build_number: 0 }, "latest_build_number");
  assertInvalidApk({ ...apk_settings, apk_size_bytes: 0 }, "apk_size_bytes");
  assertInvalidApk({ ...apk_settings, apk_size_bytes: 536870913 }, "apk_size_bytes");
});

test("v2 APK 버전·해시·패키지·안내 문구의 형식과 타입을 검증한다", () => {
  for (const latest_version of ["01.3.0", "1.03.0", "1.3.00", "1.3", "v1.3.0", "1.3.0-beta", "1.3.0+5", "1.3.0 ", "1.3.0\n", "1.3.-1", 130]) {
    assertInvalidApk({ ...apk_settings, latest_version }, "latest_version");
  }
  for (const field of ["apk_sha256", "apk_signing_certificate_sha256"]) {
    for (const value of ["a".repeat(63), "a".repeat(65), "A".repeat(64), "g".repeat(64), "a".repeat(64) + "\n", "aa:".repeat(21) + "a", 123]) {
      assertInvalidApk({ ...apk_settings, [field]: value }, field);
    }
  }
  for (const apk_package_name of ["com.other.app", "COM.HSPARK.SHIFTMATE", "com.hspark.shiftmate ", 123]) {
    assertInvalidApk({ ...apk_settings, apk_package_name }, "apk_package_name");
  }
  for (const settings of [none_settings, apk_settings]) {
    for (const message of [" ", "", "가".repeat(301), null, 123]) {
      assertInvalidApk({ ...settings, message }, "message");
    }
  }
});

test("v2 APK URL은 정본 versionName/versionCode로 만든 정확한 공식 HTTPS 주소만 허용한다", () => {
  const update_url = apk_settings.update_url;
  for (const invalid_url of [
    update_url.replace("https:", "http:"),
    update_url.replace("www.shiftmate.co.kr", "shiftmate.co.kr"),
    update_url.replace("www.shiftmate.co.kr", "other.example.test"),
    update_url.replace("www.shiftmate.co.kr", "WWW.SHIFTMATE.CO.KR"),
    update_url.replace("www.shiftmate.co.kr", "www.shiftmate.co.kr.example.test"),
    update_url.replace("www.shiftmate.co.kr", "www.shiftmate.co.kr:443"),
    update_url.replace("www.shiftmate.co.kr", "user@www.shiftmate.co.kr"),
    update_url.replace("/download/", "/other/"),
    update_url.replace("/download/", "/download/../download/"),
    update_url.replace("/download/", "/download//"),
    update_url.replace("ShiftMate", "%53hiftMate"),
    update_url.replace("1.3.0-5", "1.3.1-5"),
    update_url.replace("1.3.0-5", "1.3.0-05"),
    update_url.replace("1.3.0-5", "1.3.0-4"),
    update_url.replace(".apk", ".aab"), update_url + "/", update_url + "?x=1", update_url + "#",
    " " + update_url, update_url + "\n", "", 123,
  ]) {
    assertInvalidApk({ ...apk_settings, update_url: invalid_url }, "update_url");
  }
});

test("실제 앱 HTTP에서 iOS 최소 3, Play 최소 2, APK 최소 4와 APK 정책 완화를 확인한다", async () => {
  const { app } = require("../dist/index.js");
  const { sequelize } = require("../dist/config/database.js");
  const original_query = sequelize.query;
  let db_calls = 0;
  sequelize.query = () => { db_calls++; throw new Error("정책 조회는 DB에 접근하면 안 됩니다."); };
  try {
    for (const key of legacy_keys) process.env[key] = "invalid-env-override";
    await withServer(async base_url => {
      const relaxed_release_settings = { ...release_apk_settings, minimum_compatibility_version: 3 };
      for (const settings of [release_apk_settings, relaxed_release_settings, none_settings, apk_settings, next_release_settings, { ...apk_settings, minimum_compatibility_version: 0 }, none_settings]) {
        policy_config.android_apk_version_policy = Object.freeze(settings);
        assert.doesNotThrow(validateAppVersionPolicyConfiguration);
        const cases = [
          ["?platform=IOS", legacy_expected.IOS],
          ["?platform=ANDROID", legacy_expected.ANDROID],
          ["?platform=ANDROID&update_channel=APK", apkResponse(settings)],
        ];
        for (const [query_string, data] of cases) {
          const response = await fetch(base_url + query_string, {
            redirect: "manual", headers: { "X-Request-ID": "apk-policy-contract-test" },
          });
          assert.equal(response.status, 200);
          assert.equal(response.headers.get("cache-control"), "no-store");
          assert.equal(response.headers.get("x-request-id"), "apk-policy-contract-test");
          assert.match(response.headers.get("content-type"), /^application\/json/);
          assert.equal(response.headers.get("location"), null);
          assert.deepEqual(await response.json(), { success: true, data });
        }
      }
    }, app);
    assert.equal(db_calls, 0);
  } finally {
    sequelize.query = original_query;
  }
});

test("잘못된 플랫폼·채널 형식과 조합은 400 no-store/request ID이며 입력 원문을 반환하지 않는다", async () => {
  await withServer(async base_url => {
    for (const query_string of [
      "?update_channel=APK", "?platform=", "?platform=android&update_channel=APK",
      "?platform=IOS&update_channel=APK", "?platform=ANDROID&update_channel",
      "?platform=ANDROID&update_channel=", "?platform=ANDROID&update_channel=apk",
      "?platform=ANDROID&update_channel=private-input-value", "?platform=ANDROID&update_channel=APK%20",
      "?platform=ANDROID&update_channel=APK&update_channel=APK",
      "?platform=ANDROID&update_channel%5B%5D=APK", "?platform=ANDROID&update_channel%5B0%5D=APK",
      "?platform=ANDROID&update_channel%5Bname%5D=APK",
      "?platform=ANDROID&update_channel=APK&update_channel%5B%5D=APK",
      "?platform=ANDROID&platform=ANDROID&update_channel=APK",
      "?platform%5B%5D=ANDROID&update_channel=APK", "?platform%5Bname%5D=ANDROID&update_channel=APK",
    ]) {
      const response = await fetch(base_url + query_string, {
        redirect: "manual", headers: { "X-Request-ID": "apk-policy-invalid-test" },
      });
      assert.equal(response.status, 400, query_string);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.equal(response.headers.get("x-request-id"), "apk-policy-invalid-test");
      const body = await response.json();
      assert.equal(body.error.code, "VALIDATION_ERROR");
      assert.equal(body.request_id, response.headers.get("x-request-id"));
      assert.doesNotMatch(JSON.stringify(body), /private-input-value/);
    }
  });
});

test("잘못된 APK 소스 설정은 채널에서만 안전한 503과 설정 필드명 로그를 반환한다", async () => {
  policy_config.android_apk_version_policy = { ...apk_settings, apk_sha256: "private-config-value" };
  const error_logs = [];
  const original_error = console.error;
  console.error = line => error_logs.push(line);
  try {
    await withServer(async base_url => {
      const response = await fetch(base_url + "?platform=ANDROID&update_channel=APK");
      assert.equal(response.status, 503);
      assert.equal(response.headers.get("cache-control"), "no-store");
      const body = await response.json();
      assert.equal(body.error.code, "APP_VERSION_POLICY_UNAVAILABLE");
      assert.equal(body.request_id, response.headers.get("x-request-id"));
      assert.ok(body.request_id);
      assert.doesNotMatch(JSON.stringify(body) + error_logs.join(""), /private-config-value/);
      const log = JSON.parse(error_logs[0]);
      assert.equal(log.configuration_field, "ANDROID.APK.apk_sha256");
      assert.equal(log.error_code, "APP_VERSION_POLICY_CONFIGURATION_ERROR");
      assert.equal(log.request_id, body.request_id);
      const legacy_response = await fetch(base_url + "?platform=ANDROID");
      assert.equal(legacy_response.status, 200);
      assert.deepEqual((await legacy_response.json()).data, legacy_expected.ANDROID);
    });
  } finally {
    console.error = original_error;
  }
});

test("API 시작은 잘못된 APK 정책도 DB 연결·listen 이전에 거절한다", () => {
  const { spawnSync } = require("node:child_process");
  const fs = require("node:fs");
  const os = require("node:os");
  const path = require("node:path");
  const fixture_directory = fs.mkdtempSync(path.join(os.tmpdir(), "apk-policy-source-"));
  const fixture_path = path.join(fixture_directory, "invalidPolicy.cjs");
  fs.writeFileSync(fixture_path, `const config = require(${JSON.stringify(path.join(__dirname, "../dist/config/appVersionPolicy.js"))});
config.android_apk_version_policy = { ...config.android_apk_version_policy, update_url: "private-config-value" };`);
  try {
    const result = spawnSync(process.execPath, ["-r", fixture_path, path.join(__dirname, "../dist/index.js")], {
      env: {
        PATH: process.env.PATH, NODE_ENV: "test",
        DB_HOST: "127.0.0.1", DB_PORT: "1", DB_NAME: "unused", DB_USER: "unused", DB_PASSWORD: "unused",
        JWT_SECRET: "unused-test-access", JWT_REFRESH_SECRET: "unused-test-refresh",
        GOOGLE_SERVER_CLIENT_ID: "policy-test.apps.googleusercontent.com",
      }, encoding: "utf8", timeout: 5000,
    });
    assert.ifError(result.error);
    assert.equal(result.status, 1);
    const error_log = JSON.parse(result.stderr.trim());
    assert.equal(error_log.context, "server_start_failed");
    assert.equal(error_log.error_code, "APP_VERSION_POLICY_CONFIGURATION_ERROR");
    assert.equal(error_log.configuration_field, "ANDROID.APK.update_url");
    assert.doesNotMatch(result.stderr + result.stdout, /private-config-value|PostgreSQL|서버가 .*실행 중/);
  } finally {
    fs.rmSync(fixture_directory, { recursive: true });
  }
});
