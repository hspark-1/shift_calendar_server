const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const reset_allowed =
  process.env.KAKAO_INTEGRATION_ALLOW_SCHEMA_RESET === "true";
const isolated_database =
  process.env.DB_HOST === "127.0.0.1" &&
  process.env.DB_PORT === "55432" &&
  process.env.DB_NAME === "shift_calendar_group_debug" &&
  process.env.DB_USER === "group_debug";

if (process.env.RUN_KAKAO_AUTH_INTEGRATION !== "true") {
  test("Kakao PostgreSQL 16 통합 테스트는 명시적으로 활성화한다", { skip: true }, () => {});
} else if (!reset_allowed || !isolated_database) {
  test("Kakao 통합 테스트는 고정된 격리 DB에서만 public schema를 초기화한다", () => {
    assert.fail(
      "KAKAO_INTEGRATION_ALLOW_SCHEMA_RESET=true와 127.0.0.1:55432/shift_calendar_group_debug/group_debug 연결이 필요합니다.",
    );
  });
} else {
  process.env.NODE_ENV = "test";
  process.env.AUTH_RATE_LIMIT_MAX = "200";
  process.env.KAKAO_APP_ID = "1234";
  process.env.JWT_SECRET = "kakao-integration-access-secret";
  process.env.JWT_REFRESH_SECRET = "kakao-integration-refresh-secret";

  const {
    sequelize,
    connectDatabase,
    disconnectDatabase,
  } = require("../dist/config/database.js");
  const { RefreshToken, ShiftTemplate, User } = require("../dist/models/index.js");
  const {
    KakaoAuthError,
    KakaoService,
    kakaoService,
  } = require("../dist/services/kakaoService.js");
  const { app } = require("../dist/index.js");

  let current_identity;
  let api_server;
  let api_base_url;
  const fake_http_client = {
    async get(url) {
      if (url.endsWith("/access_token_info")) {
        return {
          data: {
            id: current_identity.id,
            app_id: 1234,
            expires_in: 3600,
          },
        };
      }
      return {
        data: {
          id: current_identity.id,
          properties: { profile_image: current_identity.legacy_profile_image },
          kakao_account: {
            email: current_identity.email,
            profile: {
              nickname: current_identity.name ?? "통합 사용자",
              profile_image_url: current_identity.profile_image_url,
            },
          },
        },
      };
    },
  };
  const service = new KakaoService({ http_client: fake_http_client });

  function setIdentity(id, email, name, profile_images = {}) {
    current_identity = { id, email, name, ...profile_images };
  }

  test.before(async () => {
    await connectDatabase();
    const schema = fs.readFileSync(
      path.join(__dirname, "fixtures", "kakaoAuthIntegrationSchema.sql"),
      "utf8",
    );
    await sequelize.query(schema);
    await sequelize.query(fs.readFileSync(
      path.join(__dirname, "..", "migrations", "add_shift_type_alarm_settings.sql"), "utf8",
    ));
    kakaoService.http_client = fake_http_client;
    await new Promise((resolve) => {
      api_server = app.listen(0, "127.0.0.1", resolve);
    });
    api_base_url = `http://127.0.0.1:${api_server.address().port}`;
  });

  test.after(async () => {
    if (api_server) {
      await new Promise((resolve, reject) => {
        api_server.close((error) => (error ? reject(error) : resolve()));
      });
    }
    await disconnectDatabase();
  });

  test("신규 HTTP 로그인은 200, request_id와 명시적 is_new_user를 반환한다", async () => {
    setIdentity(1001, "kakao-http@example.com", "HTTP 사용자");
    const response = await fetch(`${api_base_url}/api/v1/auth/kakao/token`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ access_token: "kakao-http-token" }),
    });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.success, true);
    assert.equal(body.data.is_new_user, true);
    assert.equal(body.data.user.kakao_id, "1001");
    assert.equal(typeof body.request_id, "string");
  });

  test("카카오 신규 가입은 직접 URL과 카카오 썸네일의 기본 JPEG를 저장에서 제외한다", async () => {
    const image_base_url = "https://images.example.test";
    const kakao_thumbnail_url = "http://img1.kakaocdn.net/thumb/R640x640.q70/";
    const kakao_image_base_url = "http://t1.kakaocdn.net/account_images";
    const default_jpeg_source = encodeURIComponent(`${kakao_image_base_url}/default_profile.jpeg`);
    const cases = [
      { image_url: `${image_base_url}/default_profile.jpeg`, is_default: true },
      {
        image_url: `${image_base_url}/kakao_default_profile.jpeg?size=640#preview`,
        is_default: true,
        legacy: true,
      },
      {
        image_url: `${kakao_thumbnail_url}?fname=${default_jpeg_source}`,
        is_default: true,
      },
      {
        image_url: `${kakao_thumbnail_url}?fname=${encodeURIComponent(`${kakao_image_base_url}/default_profile.jpg`)}`,
        is_default: false,
      },
      {
        image_url: `${image_base_url}/thumb/R640x640.q70/?fname=${default_jpeg_source}`,
        is_default: false,
      },
      { image_url: `${image_base_url}/default_profile.jpg`, is_default: false },
      {
        image_url: `${image_base_url}/portrait.jpeg?fallback=default_profile.jpeg`,
        is_default: false,
      },
      { image_url: `${image_base_url}/default_profile_backup.jpeg`, is_default: false },
    ];

    for (const [index, { image_url, is_default, legacy }] of cases.entries()) {
      const email = `kakao-image-${index}@example.com`;
      const profile_images = legacy
        ? { legacy_profile_image: image_url }
        : { profile_image_url: image_url };
      setIdentity(1100 + index, email, "이미지 테스트", profile_images);
      const response = await fetch(`${api_base_url}/api/v1/auth/kakao/token`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ access_token: "kakao-image-test-token" }),
      });
      assert.equal(response.status, 200, image_url);
      const body = await response.json();
      const expected_image_url = is_default ? null : image_url;
      assert.equal(body.data.is_new_user, true);
      assert.equal(body.data.user.profile_image_url, expected_image_url, image_url);
      const saved_user = await User.findOne({ where: { email } });
      assert.ok(saved_user);
      assert.equal(saved_user.profile_image_url, expected_image_url, image_url);
    }
  });

  test("신규 사용자·기본 템플릿·Refresh Token을 한 transaction으로 만든다", async () => {
    setIdentity(1002, "kakao-transaction@example.com");
    const result = await service.completeLogin({
      access_token: "transaction-token",
      device_info: "kakao-integration",
    });
    assert.equal(result.is_new_user, true);
    assert.equal(
      await ShiftTemplate.count({ where: { owner_user_id: result.user.user_id } }),
      1,
    );
    assert.equal(
      await RefreshToken.count({ where: { user_id: result.user.user_id } }),
      1,
    );
  });

  test("기존 이메일은 Kakao ID를 연결하고 다른 Kakao ID는 덮어쓰지 않는다", async () => {
    const saved_image_url = "https://images.example.test/existing-profile.jpeg";
    const link_target = await User.create({
      email: "link-existing@example.com",
      name: "기존 사용자",
      profile_image_url: saved_image_url,
    });
    setIdentity(1003, "link-existing@example.com", undefined, {
      profile_image_url: "https://images.example.test/default_profile.jpeg",
    });
    const linked = await service.completeLogin({ access_token: "link-token" });
    assert.equal(linked.user.user_id, link_target.user_id);
    assert.equal(linked.is_new_user, false);
    assert.equal(linked.user.profile_image_url, saved_image_url);

    const returning = await service.completeLogin({ access_token: "returning-token" });
    assert.equal(returning.is_new_user, false);
    assert.equal(returning.user.profile_image_url, saved_image_url);

    setIdentity(1004, "link-existing@example.com");
    await assert.rejects(
      service.completeLogin({ access_token: "conflict-token" }),
      (error) =>
        error instanceof KakaoAuthError &&
        error.code === "KAKAO_ACCOUNT_CONFLICT" &&
        error.status_code === 409,
    );
    await link_target.reload();
    assert.equal(link_target.kakao_id, "1003");
    assert.equal(link_target.profile_image_url, saved_image_url);
  });

  test("동일 Kakao 회원의 동시 로그인은 사용자와 기본 템플릿을 하나만 만든다", async () => {
    setIdentity(1005, "kakao-concurrent@example.com");
    const results = await Promise.all([
      service.completeLogin({ access_token: "concurrent-token-1" }),
      service.completeLogin({ access_token: "concurrent-token-2" }),
    ]);
    assert.equal(await User.count({ where: { kakao_id: "1005" } }), 1);
    assert.deepEqual(
      results.map((result) => result.is_new_user).sort(),
      [false, true],
    );
    assert.equal(
      await ShiftTemplate.count({ where: { owner_user_id: results[0].user.user_id } }),
      1,
    );
  });

  test("탈퇴 직후 subject·이메일 로그인은 HTTP409이며 연결·세션·템플릿을 저장하지 않는다", async () => {
    for (const has_subject of [true, false]) {
      const id = has_subject ? "2001" : "2002";
      const user = await User.create({ email: `deleting-${id}@example.com`, name: "탈퇴", kakao_id: has_subject ? id : null, account_status: "DELETION_PENDING" });
      setIdentity(Number(id), user.email);
      const response = await fetch(`${api_base_url}/api/v1/auth/kakao/token`, {
        method: "POST", headers: { "content-type": "application/json", "X-Request-ID": `deletion-${id}` },
        body: JSON.stringify({ access_token: "pending-token" }),
      });
      assert.equal(response.status, 409);
      const body = await response.json();
      assert.equal(body.error.code, "ACCOUNT_DELETION_IN_PROGRESS");
      assert.equal(body.request_id, `deletion-${id}`);
      await user.reload();
      assert.equal(user.kakao_id, has_subject ? id : null);
      assert.equal(await RefreshToken.count({ where: { user_id: user.user_id } }), 0);
      assert.equal(await ShiftTemplate.count({ where: { owner_user_id: user.user_id } }), 0);
    }
  });

  test("Refresh Token 저장 실패는 사용자와 기본 템플릿까지 rollback한다", async () => {
    await sequelize.query(`
      ALTER TABLE refresh_tokens
      ADD CONSTRAINT ck_kakao_test_refresh_failure
      CHECK (device_info IS DISTINCT FROM 'force-refresh-failure')
    `);
    try {
      setIdentity(1006, "kakao-rollback@example.com");
      await assert.rejects(
        service.completeLogin({
          access_token: "rollback-token",
          device_info: "force-refresh-failure",
        }),
      );
      assert.equal(await User.count({ where: { kakao_id: "1006" } }), 0);
    } finally {
      await sequelize.query(`
        ALTER TABLE refresh_tokens
        DROP CONSTRAINT ck_kakao_test_refresh_failure
      `);
    }
  });
}
