const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const reset_allowed = process.env.PUSH_INTEGRATION_ALLOW_SCHEMA_RESET === "true";
const is_isolated_database =
  process.env.DB_HOST === "127.0.0.1" &&
  process.env.DB_PORT === "55432" &&
  process.env.DB_NAME === "shift_calendar_group_debug" &&
  process.env.DB_USER === "group_debug";

if (process.env.RUN_PUSH_INTEGRATION !== "true") {
  test("Push PostgreSQL 16 통합 테스트는 명시적으로 활성화한다", { skip: true }, () => {});
} else if (!reset_allowed || !is_isolated_database) {
  test("Push 통합 테스트는 고정된 격리 DB에서만 public schema를 초기화한다", () => {
    assert.fail(
      "PUSH_INTEGRATION_ALLOW_SCHEMA_RESET=true와 127.0.0.1:55432/shift_calendar_group_debug/group_debug 연결이 필요합니다.",
    );
  });
} else {
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = "push-integration-local-only";
  process.env.API_DOCS_ENABLED = "true";
  process.env.PUSH_APP_ENVIRONMENT = "STAGE";
  process.env.PUSH_JOB_ENQUEUE_ENABLED = "true";
  process.env.PUSH_WORKER_ENABLED = "true";
  process.env.PUSH_JOB_BATCH_SIZE = "20";
  process.env.PUSH_JOB_LEASE_SECONDS = "1";
  process.env.PUSH_MAX_ATTEMPTS = "6";
  process.env.PUSH_JOB_TTL_SECONDS = "3600";
  process.env.INSTANCE_NAME = "push-integration";

  const { Op, QueryTypes } = require("sequelize");
  const {
    connectDatabase,
    disconnectDatabase,
    sequelize,
  } = require("../dist/config/database.js");
  const {
    Notification,
    PushDelivery,
    PushJob,
    User,
    UserDevice,
    UserPushPreference,
  } = require("../dist/models/index.js");
  const {
    disableDeviceTarget,
    unbindAllUserDevices,
    unbindDeviceForLogout,
    upsertCurrentDevice,
  } = require("../dist/services/deviceService.js");
  const {
    createNotificationWithPushJob,
  } = require("../dist/services/notificationService.js");
  const { processPushBatch } = require("../dist/workers/pushWorker.js");
  const { getPushPreference, setPushPreference } = require("../dist/services/pushPreferenceService.js");
  const jwt = require("jsonwebtoken");
  const { app } = require("../dist/index.js");

  const root = path.join(__dirname, "..");
  let first_user;
  let second_user;
  let server;
  let base_url;
  const migration_sql = fs.readFileSync(path.join(root, "migrations", "add_user_push_preferences.sql"), "utf8");

  async function requestPreference(user, method = "GET", raw_body, token) {
    const authorization = token ?? (user && jwt.sign({ user_id: user.user_id }, process.env.JWT_SECRET));
    const response = await fetch(`${base_url}/api/v1/users/me/push-preferences`, {
      method,
      headers: {
        ...(authorization ? { Authorization: `Bearer ${authorization}` } : {}),
        "Content-Type": "application/json",
        "X-Request-ID": "push-preference-test",
      },
      body: raw_body,
    });
    return { status: response.status, headers: response.headers, body: await response.json() };
  }

  async function registerDevice(user_id, provider_target) {
    return upsertCurrentDevice(user_id, {
      installation_id: require("node:crypto").randomUUID(),
      platform: "IOS",
      provider_target,
      push_permission_enabled: true,
      app_version: "1.0.0+1",
    });
  }

  async function createNotification(user_id, title = "통합 테스트 알림") {
    return sequelize.transaction((transaction) =>
      createNotificationWithPushJob(
        {
          user_id,
          notification_type: "FRIEND_REQUEST",
          title,
          body: "본문 snapshot",
          payload: { request_id: "request-fixture" },
          actions: [{ type: "accept", label: "수락" }],
        },
        transaction,
      ),
    );
  }

  function successProvider(seen_messages) {
    return {
      async sendBatch(messages) {
        assert.ok(messages.length > 0, "provider must not be called with an empty batch");
        seen_messages.push(...messages);
        return messages.map((_, index) => ({
          success: true,
          provider_message_id: `provider-${index}`,
        }));
      },
      async checkReady() {},
    };
  }

  test.before(async () => {
    await connectDatabase();
    await sequelize.query(
      fs.readFileSync(
        path.join(__dirname, "fixtures", "pushIntegrationBaseSchema.sql"),
        "utf8",
      ),
    );
    first_user = await User.create({
      email: "push-first@example.com",
      name: "Push First",
      profile_completed_at: new Date(),
    });
    second_user = await User.create({
      email: "push-second@example.com",
      name: "Push Second",
      profile_completed_at: new Date(),
    });
    await Notification.create({
      user_id: first_user.user_id,
      notification_type: "SYSTEM",
      title: "migration 이전 알림",
    });
    await sequelize.query(
      fs.readFileSync(
        path.join(root, "migrations", "add_push_notification_support.sql"),
        "utf8",
      ),
    );
    // Seed a pre-migration job without the new column and verify additive upgrade.
    await sequelize.query(`INSERT INTO push_jobs(notification_id, receiver_user_id, title, expires_at)
      SELECT notification_id, user_id, 'legacy-job', now() + interval '1 hour' FROM notifications`);
    await sequelize.query(migration_sql);
    await sequelize.query(migration_sql);
    const legacy_job = await PushJob.findOne();
    assert.equal(legacy_job.preference_revision, 0);
    assert.equal(legacy_job.title, "legacy-job");
    assert.equal(await UserPushPreference.count(), 0);
    server = await new Promise((resolve) => {
      const listener = app.listen(0, "127.0.0.1", () => resolve(listener));
    });
    base_url = `http://127.0.0.1:${server.address().port}`;
  });

  test.after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    await disconnectDatabase();
  });

  test.beforeEach(async () => {
    await UserPushPreference.destroy({ where: {} });
    await PushDelivery.destroy({ where: {}, truncate: true, cascade: true });
    await PushJob.destroy({ where: {}, truncate: true, cascade: true });
    await UserDevice.destroy({ where: {}, truncate: true, cascade: true });
    await Notification.destroy({
      where: { notification_type: { [Op.ne]: "SYSTEM" } },
    });
  });

  test("migration은 기존 알림을 backfill하지 않고 핵심 제약과 인덱스를 만든다", async () => {
    assert.equal(await PushJob.count(), 0);
    const indexes = await sequelize.query(
      `
        SELECT indexname
        FROM pg_indexes
        WHERE schemaname = 'public'
          AND indexname IN (
            'uq_user_devices_environment_installation',
            'uq_user_devices_environment_target',
            'idx_user_devices_latest_active',
            'idx_push_jobs_claimable',
            'idx_push_jobs_lease'
          )
        ORDER BY indexname
      `,
      { type: QueryTypes.SELECT },
    );
    assert.equal(indexes.length, 5);
  });

  test("기기 upsert는 멱등이고 같은 환경 target을 최신 설치에 재귀속한다", async () => {
    const installation_id = "00000000-0000-4000-8000-000000000001";
    const first = await upsertCurrentDevice(first_user.user_id, {
      installation_id,
      platform: "IOS",
      provider_target: "shared-target",
      push_permission_enabled: true,
      app_version: "1.0.0+1",
    });
    const repeated = await upsertCurrentDevice(first_user.user_id, {
      installation_id,
      platform: "IOS",
      provider_target: "shared-target",
      push_permission_enabled: true,
      app_version: "1.0.0+2",
    });
    assert.equal(repeated.device_id, first.device_id);
    assert.equal(await UserDevice.count(), 1);

    const reassigned = await upsertCurrentDevice(second_user.user_id, {
      installation_id: "00000000-0000-4000-8000-000000000002",
      platform: "ANDROID",
      provider_target: "shared-target",
      push_permission_enabled: true,
      app_version: "1.0.0+1",
    });
    await first.reload();
    assert.equal(first.provider_target, null);
    assert.equal(first.is_active, false);
    assert.equal(first.disabled_reason, "TARGET_REASSIGNED");
    assert.equal(reassigned.provider_target, "shared-target");
  });

  test("알림과 job은 같은 transaction에서 생성되고 rollback도 함께 된다", async () => {
    const notification = await createNotification(first_user.user_id);
    const job = await PushJob.findOne({
      where: { notification_id: notification.notification_id },
    });
    assert.ok(job);
    assert.equal(job.title, "통합 테스트 알림");
    assert.deepEqual(job.data_payload, {
      schema_version: "1",
      notification_id: notification.notification_id,
      notification_type: "FRIEND_REQUEST",
      destination: "NOTIFICATIONS",
    });

    await assert.rejects(
      sequelize.transaction(async (transaction) => {
        await createNotificationWithPushJob(
          {
            user_id: first_user.user_id,
            notification_type: "FRIEND_REQUEST",
            title: "rollback-marker",
          },
          transaction,
        );
        throw new Error("FORCED_ROLLBACK");
      }),
      /FORCED_ROLLBACK/,
    );
    assert.equal(await Notification.count({ where: { title: "rollback-marker" } }), 0);
    assert.equal(await PushJob.count({ where: { title: "rollback-marker" } }), 0);
  });

  test("미완료 계정과 가입 전에만 등록된 기기에는 푸시를 보내지 않는다", async () => {
    const user = await User.create({ email: "push-signup@example.com", name: "Push Signup" });
    try {
      const legacy_device = await registerDevice(user.user_id, "legacy-signup-target");
      const request_device = () => fetch(`${base_url}/api/v1/devices/current`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${jwt.sign({ user_id: user.user_id }, process.env.JWT_SECRET)}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          installation_id: legacy_device.installation_id, platform: "IOS",
          provider_target: "post-signup-target", push_permission_enabled: true, app_version: "1.0.0+1",
        }),
      });
      const rejected = await request_device();
      assert.equal(rejected.status, 400);
      assert.equal((await rejected.json()).error.code, "PROFILE_SETUP_REQUIRED");
      assert.equal((await legacy_device.reload()).provider_target, "legacy-signup-target");

      const messages = [];
      const check_delivery = async (title, status) => {
        await createNotification(user.user_id, title);
        await processPushBatch(successProvider(messages));
        assert.equal((await PushJob.findOne({ where: { title } })).status, status);
      };
      await check_delivery("미완료", "NO_TARGET");

      await user.update({ profile_completed_at: new Date(+legacy_device.last_seen_at + 1) });
      await check_delivery("구형 등록", "NO_TARGET");
      assert.equal(messages.length, 0);

      const accepted = await request_device();
      assert.equal(accepted.status, 200);
      await check_delivery("가입 후 재등록", "COMPLETED");
      assert.deepEqual(messages.map((message) => message.provider_target), ["post-signup-target"]);
    } finally {
      await Notification.destroy({ where: { user_id: user.user_id } });
      await user.destroy();
    }
  });

  test("worker는 최신 활성 기기 한 대를 고정하고 token refresh를 재시도에 반영한다", async () => {
    const older = await upsertCurrentDevice(first_user.user_id, {
      installation_id: "00000000-0000-4000-8000-000000000011",
      platform: "ANDROID",
      provider_target: "older-target",
      push_permission_enabled: true,
      app_version: "1.0.0+1",
    });
    const newer = await upsertCurrentDevice(first_user.user_id, {
      installation_id: "00000000-0000-4000-8000-000000000012",
      platform: "IOS",
      provider_target: "newer-target-v1",
      push_permission_enabled: true,
      app_version: "1.0.0+1",
    });
    await older.update({ last_seen_at: new Date(+first_user.profile_completed_at + 1) });
    await newer.update({ last_seen_at: new Date(+first_user.profile_completed_at + 2) });
    await createNotification(first_user.user_id);

    const first_messages = [];
    await processPushBatch({
      async sendBatch(messages) {
        first_messages.push(...messages);
        return messages.map(() => ({
          success: false,
          error_code: "messaging/server-unavailable",
        }));
      },
      async checkReady() {},
    });
    assert.equal(first_messages.length, 1);
    assert.equal(first_messages[0].provider_target, "newer-target-v1");
    const delivery = await PushDelivery.findOne();
    assert.equal(delivery.device_id, newer.device_id);

    await upsertCurrentDevice(first_user.user_id, {
      installation_id: newer.installation_id,
      platform: "IOS",
      provider_target: "newer-target-v2",
      push_permission_enabled: true,
      app_version: "1.0.0+2",
    });
    await PushJob.update({ available_at: new Date(0) }, { where: { status: "RETRY" } });
    const retry_messages = [];
    await processPushBatch(successProvider(retry_messages));
    assert.equal(retry_messages[0].provider_target, "newer-target-v2");
    await delivery.reload();
    assert.equal(delivery.status, "SENT");
    assert.equal(delivery.device_id, newer.device_id);
  });

  test("선택 기기 해제 시 같은 job은 차순위 기기로 fallback하지 않는다", async () => {
    const older = await upsertCurrentDevice(first_user.user_id, {
      installation_id: "00000000-0000-4000-8000-000000000021",
      platform: "ANDROID",
      provider_target: "fallback-target",
      push_permission_enabled: true,
      app_version: "1.0.0+1",
    });
    const selected = await upsertCurrentDevice(first_user.user_id, {
      installation_id: "00000000-0000-4000-8000-000000000022",
      platform: "IOS",
      provider_target: "selected-target",
      push_permission_enabled: true,
      app_version: "1.0.0+1",
    });
    await older.update({ last_seen_at: new Date(+first_user.profile_completed_at + 1) });
    await selected.update({ last_seen_at: new Date(+first_user.profile_completed_at + 2) });
    await createNotification(first_user.user_id);
    await processPushBatch({
      async sendBatch(messages) {
        return messages.map(() => ({
          success: false,
          error_code: "messaging/server-unavailable",
        }));
      },
      async checkReady() {},
    });
    await disableDeviceTarget(selected.device_id, "LOGOUT");
    await PushJob.update({ available_at: new Date(0) }, { where: { status: "RETRY" } });
    const messages = [];
    await processPushBatch(successProvider(messages));
    assert.equal(messages.length, 0);
    const job = await PushJob.findOne();
    assert.equal(job.status, "NO_TARGET");
    const delivery = await PushDelivery.findOne();
    assert.equal(delivery.device_id, selected.device_id);
    assert.notEqual(delivery.device_id, older.device_id);
  });

  test("동시 worker claim은 job을 중복 전송하지 않고 만료 lease를 회수한다", async () => {
    await upsertCurrentDevice(first_user.user_id, {
      installation_id: "00000000-0000-4000-8000-000000000025",
      platform: "ANDROID",
      provider_target: "concurrent-target",
      push_permission_enabled: true,
      app_version: "1.0.0+1",
    });
    const first_notification = await createNotification(
      first_user.user_id,
      "concurrent-first",
    );
    const second_notification = await createNotification(
      first_user.user_id,
      "concurrent-second",
    );
    const sent_ids = [];
    const provider = {
      async sendBatch(messages) {
        sent_ids.push(...messages.map((message) => message.notification_id));
        await new Promise((resolve) => setTimeout(resolve, 20));
        return messages.map(() => ({ success: true }));
      },
      async checkReady() {},
    };
    await Promise.all([processPushBatch(provider), processPushBatch(provider)]);
    assert.equal(sent_ids.length, 2);
    assert.equal(new Set(sent_ids).size, 2);
    assert.deepEqual(
      new Set(sent_ids),
      new Set([
        first_notification.notification_id,
        second_notification.notification_id,
      ]),
    );

    const lease_notification = await createNotification(
      first_user.user_id,
      "expired-lease",
    );
    await PushJob.update(
      {
        status: "PROCESSING",
        locked_by: "crashed-worker",
        lease_until: new Date(Date.now() - 1_000),
      },
      { where: { notification_id: lease_notification.notification_id } },
    );
    const recovered_messages = [];
    await processPushBatch(successProvider(recovered_messages));
    assert.equal(recovered_messages.length, 1);
    const recovered_job = await PushJob.findOne({
      where: { notification_id: lease_notification.notification_id },
    });
    assert.equal(recovered_job.status, "COMPLETED");
  });

  test("영구 target 오류와 logout/logout-all은 기기를 비활성화한다", async () => {
    const first = await upsertCurrentDevice(first_user.user_id, {
      installation_id: "00000000-0000-4000-8000-000000000031",
      platform: "IOS",
      provider_target: "permanent-error-target",
      push_permission_enabled: true,
      app_version: "1.0.0+1",
    });
    await createNotification(first_user.user_id);
    await processPushBatch({
      async sendBatch(messages) {
        return messages.map(() => ({
          success: false,
          error_code: "messaging/registration-token-not-registered",
        }));
      },
      async checkReady() {},
    });
    await first.reload();
    assert.equal(first.is_active, false);
    assert.equal(first.provider_target, null);

    const second = await upsertCurrentDevice(first_user.user_id, {
      installation_id: "00000000-0000-4000-8000-000000000032",
      platform: "ANDROID",
      provider_target: "logout-target",
      push_permission_enabled: true,
      app_version: "1.0.0+1",
    });
    await sequelize.transaction((transaction) =>
      unbindDeviceForLogout(first_user.user_id, second.installation_id, transaction),
    );
    await second.reload();
    assert.equal(second.user_id, null);
    assert.equal(second.disabled_reason, "LOGOUT");

    await upsertCurrentDevice(first_user.user_id, {
      installation_id: "00000000-0000-4000-8000-000000000033",
      platform: "ANDROID",
      provider_target: "logout-all-target",
      push_permission_enabled: true,
      app_version: "1.0.0+1",
    });
    await sequelize.transaction((transaction) =>
      unbindAllUserDevices(first_user.user_id, transaction),
    );
    assert.equal(
      await UserDevice.count({ where: { user_id: first_user.user_id } }),
      0,
    );
  });

  test("HTTP 설정 계약: 기본 ON, JWT 본인, 엄격한 body, 멱등, 오류와 OpenAPI", async () => {
    const default_response = await requestPreference(first_user);
    assert.equal(default_response.status, 200);
    assert.equal(default_response.headers.get("cache-control"), "no-store");
    assert.deepEqual(default_response.body, { success: true, data: { push_enabled: true, updated_at: null } });
    assert.equal(await UserPushPreference.count(), 0);
    assert.equal((await requestPreference(null)).status, 401);
    assert.equal((await requestPreference(null, "GET", undefined, "invalid-token")).body.error.code, "UNAUTHORIZED");
    const expired_token = jwt.sign({ user_id: first_user.user_id }, process.env.JWT_SECRET, { expiresIn: -1 });
    assert.equal((await requestPreference(null, "GET", undefined, expired_token)).status, 401);
    for (const raw of ['{}', 'null', 'true', '"x"', '42', '[]', '{', '{"push_enabled":null}', '{"push_enabled":"false"}', '{"push_enabled":0}', '{"push_enabled":false,"user_id":"other"}']) {
      const result = await requestPreference(first_user, "PUT", raw);
      assert.equal(result.status, 400, raw);
      assert.equal(result.body.error.code, "VALIDATION_ERROR", raw);
      assert.equal(result.body.request_id, "push-preference-test");
    }
    assert.equal(await UserPushPreference.count(), 0);
    const disabled = await requestPreference(first_user, "PUT", '{"push_enabled":false}');
    assert.equal(disabled.status, 200);
    assert.deepEqual(Object.keys(disabled.body.data).sort(), ["push_enabled", "updated_at"]);
    assert.equal(disabled.body.data.push_enabled, false);
    assert.ok(Number.isFinite(Date.parse(disabled.body.data.updated_at)));
    assert.deepEqual((await requestPreference(first_user, "PUT", '{"push_enabled":false}')).body, disabled.body);
    assert.deepEqual((await requestPreference(first_user)).body, disabled.body);
    assert.deepEqual((await requestPreference(second_user)).body.data, { push_enabled: true, updated_at: null });
    assert.equal((await getPushPreference(first_user.user_id)).disable_revision, 1);
    const device_response = await fetch(`${base_url}/api/v1/devices/current`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${jwt.sign({ user_id: first_user.user_id }, process.env.JWT_SECRET)}`, "Content-Type": "application/json" },
      body: JSON.stringify({ installation_id: require("node:crypto").randomUUID(), platform: "IOS", provider_target: "test-target", push_permission_enabled: true, app_version: "1.0.0+1" }),
    });
    assert.equal(device_response.status, 200);
    const device_data = (await device_response.json()).data;
    assert.equal(device_data.is_active, true);
    assert.equal(device_data.push_permission_enabled, true);
    assert.equal(Object.hasOwn(device_data, "provider_target"), false);
    assert.equal((await getPushPreference(first_user.user_id)).push_enabled, false);
    assert.equal((await requestPreference(first_user, "PUT", '{"push_enabled":true}')).body.data.push_enabled, true);
    assert.equal((await getPushPreference(first_user.user_id)).disable_revision, 1);
    await requestPreference(first_user, "PUT", '{"push_enabled":false}');
    assert.equal((await getPushPreference(first_user.user_id)).disable_revision, 2);
    const spec = await (await fetch(`${base_url}/api-docs/openapi.json`)).json();
    assert.ok(spec.paths["/users/me/push-preferences"].get);
    assert.ok(spec.paths["/users/me/push-preferences"].put);
    assert.ok(spec.paths["/devices/current"].put);

    await second_user.update({ profile_completed_at: null });
    try {
      assert.equal((await requestPreference(second_user)).body.error.code, "PROFILE_SETUP_REQUIRED");
    } finally {
      await second_user.update({ profile_completed_at: new Date() });
    }
    await second_user.update({ account_status: "DELETION_PENDING" });
    try {
      const deleting = await requestPreference(second_user, "PUT", '{"push_enabled":false}');
      assert.equal(deleting.status, 409);
      assert.equal(deleting.body.error.code, "ACCOUNT_DELETION_IN_PROGRESS");
      await assert.rejects(setPushPreference(second_user.user_id, false), /ACCOUNT_DELETION_IN_PROGRESS/);
    } finally {
      await second_user.update({ account_status: "ACTIVE" });
    }
    const missing_table = test.mock.method(UserPushPreference, "findByPk", async () => { throw new Error("test-db-unavailable"); });
    try {
      for (const [method, body] of [["GET", undefined], ["PUT", '{"push_enabled":true}']]) {
        const failed = await requestPreference(first_user, method, body);
        assert.equal(failed.status, 503);
        assert.equal(failed.body.error.code, "PUSH_PREFERENCES_UNAVAILABLE");
      }
    } finally {
      missing_table.mock.restore();
    }
  });

  test("동시 PUT 직렬화와 CASCADE: 최초 true rev0, 반복 OFF rev1, 다시 OFF rev2", async () => {
    assert.equal((await setPushPreference(first_user.user_id, true)).disable_revision, 0);
    const results = await Promise.all(Array.from({ length: 5 }, () => setPushPreference(first_user.user_id, false)));
    assert.ok(results.every((row) => row.disable_revision === 1));
    assert.equal(new Set(results.map((row) => row.updated_at.toISOString())).size, 1);
    await setPushPreference(first_user.user_id, true);
    assert.equal((await setPushPreference(first_user.user_id, false)).disable_revision, 2);
    const removed = await User.create({ email: "push-removed@example.com", name: "Removed" });
    await setPushPreference(removed.user_id, false);
    await removed.destroy();
    assert.equal(await UserPushPreference.findByPk(removed.user_id), null);
    await assert.rejects(setPushPreference(removed.user_id, false), /UNAUTHORIZED/);
    await assert.rejects(UserPushPreference.update({ disable_revision: -1 }, { where: { user_id: first_user.user_id } }));
    const racing_user = await User.create({ email: "push-racing@example.com", name: "Racing" });
    const deletion_transaction = await sequelize.transaction();
    await User.update({ account_status: "DELETION_PENDING" }, {
      where: { user_id: racing_user.user_id }, transaction: deletion_transaction,
    });
    const pending_put = assert.rejects(setPushPreference(racing_user.user_id, false), /ACCOUNT_DELETION_IN_PROGRESS/);
    await deletion_transaction.commit();
    await pending_put;
    assert.equal(await UserPushPreference.findByPk(racing_user.user_id), null);
  });

  test("OFF는 여섯 종류 인앱 미읽음 알림을 유지하고 job을 생성하지 않는다", async () => {
    await setPushPreference(first_user.user_id, false);
    const types = ["FRIEND_REQUEST", "FRIEND_ACCEPTED", "FRIEND_REJECTED", "GROUP_INVITATION", "GROUP_INVITATION_ACCEPTED", "GROUP_INVITATION_REJECTED"];
    for (const notification_type of types) {
      await sequelize.transaction((transaction) => createNotificationWithPushJob({ user_id: first_user.user_id, notification_type, title: notification_type }, transaction));
    }
    assert.equal(await Notification.count({ where: { user_id: first_user.user_id, is_read: false, notification_type: { [Op.in]: types } } }), 6);
    assert.equal(await PushJob.count(), 0);
    const device = await registerDevice(first_user.user_id, "still-off-token");
    await registerDevice(first_user.user_id, "second-off-token");
    await upsertCurrentDevice(first_user.user_id, {
      installation_id: device.installation_id, platform: "IOS", provider_target: null,
      push_permission_enabled: false, app_version: "1.0.0+1",
    });
    assert.equal((await getPushPreference(first_user.user_id)).push_enabled, false);
    await upsertCurrentDevice(first_user.user_id, {
      installation_id: device.installation_id, platform: "IOS", provider_target: "restored-token",
      push_permission_enabled: true, app_version: "1.0.0+1",
    });
    assert.equal((await getPushPreference(first_user.user_id)).push_enabled, false);
    const messages = [];
    await processPushBatch(successProvider(messages));
    assert.equal(messages.length, 0);
    await setPushPreference(first_user.user_id, true);
    assert.equal(await PushJob.count(), 0);
    for (const notification_type of types) {
      await sequelize.transaction((transaction) => createNotificationWithPushJob({ user_id: first_user.user_id, notification_type, title: notification_type }, transaction));
    }
    assert.equal(await PushJob.count({ where: { preference_revision: 1 } }), 6);
    await processPushBatch(successProvider(messages));
    assert.equal(messages.length, 6);
  });

  test("enqueue read 실패는 rollback하고 flag OFF에서는 설정 조회 없이 인앱 생성", async () => {
    const read = test.mock.method(UserPushPreference, "findByPk", async () => { throw new Error("preference-read-failed"); });
    try {
      await assert.rejects(createNotification(first_user.user_id, "failed-preference"), /preference-read-failed/);
      assert.equal(await Notification.count({ where: { title: "failed-preference" } }), 0);
      process.env.PUSH_JOB_ENQUEUE_ENABLED = "false";
      await createNotification(first_user.user_id, "enqueue-flag-disabled");
      assert.equal(await Notification.count({ where: { title: "enqueue-flag-disabled" } }), 1);
      assert.equal(await PushJob.count(), 0);
    } finally {
      process.env.PUSH_JOB_ENQUEUE_ENABLED = "true";
      read.mock.restore();
    }
  });

  test("ON→OFF→ON과 지연 commit은 이전 revision job을 전송하지 않는다", async () => {
    await registerDevice(first_user.user_id, "revision-token");
    await createNotification(first_user.user_id, "old-job");
    const transaction = await sequelize.transaction();
    try {
      await createNotificationWithPushJob({ user_id: first_user.user_id, notification_type: "FRIEND_REQUEST", title: "late-commit" }, transaction);
      await setPushPreference(first_user.user_id, false);
      await setPushPreference(first_user.user_id, true);
      await transaction.commit();
    } catch (error) {
      if (!transaction.finished) await transaction.rollback();
      throw error;
    }
    const messages = [];
    await processPushBatch(successProvider(messages));
    assert.equal(messages.length, 0);
    const canceled_jobs = await PushJob.findAll();
    assert.equal(canceled_jobs.length, 2);
    for (const job of canceled_jobs) {
      assert.equal(job.status, "CANCELED");
      assert.equal(job.cancellation_reason, "PUSH_PREFERENCE_DISABLED");
      assert.equal(job.last_error_code, "PUSH_PREFERENCE_DISABLED");
      assert.equal(job.locked_by, null);
      assert.equal(job.lease_until, null);
      assert.ok(job.completed_at);
    }
    await createNotification(first_user.user_id, "new-job");
    await processPushBatch(successProvider(messages));
    assert.equal(messages.length, 1);
    assert.equal(messages[0].title, "new-job");
  });

  test("재시도와 만료 lease의 이전 revision은 SKIPPED로 회수한다", async () => {
    await registerDevice(first_user.user_id, "retry-revision-token");
    await createNotification(first_user.user_id, "retry-job");
    await processPushBatch({ async sendBatch(messages) { return messages.map(() => ({ success: false, error_code: "messaging/server-unavailable" })); } });
    await PushJob.update({ available_at: new Date(0), status: "PROCESSING", locked_by: "old-worker", lease_until: new Date(0) }, { where: {} });
    await setPushPreference(first_user.user_id, false);
    await setPushPreference(first_user.user_id, true);
    const messages = [];
    await Promise.all([processPushBatch(successProvider(messages)), processPushBatch(successProvider(messages))]);
    assert.equal(messages.length, 0);
    assert.equal((await PushJob.findOne()).status, "CANCELED");
    const delivery = await PushDelivery.findOne();
    assert.equal(delivery.status, "SKIPPED");
    assert.equal(delivery.error_code, "PUSH_PREFERENCE_DISABLED");
    assert.equal(delivery.next_retry_at, null);
  });

  test("prepare 이후와 markSending 이후 설정 전환도 최종 provider에서 차단한다", async () => {
    await registerDevice(first_user.user_id, "blocked-target");
    await registerDevice(second_user.user_id, "allowed-target");
    await createNotification(first_user.user_id, "prepare-marker");
    const find_by_pk = UserDevice.findByPk.bind(UserDevice);
    const read_device = test.mock.method(UserDevice, "findByPk", async (...args) => {
      const device = await find_by_pk(...args);
      await setPushPreference(first_user.user_id, false);
      await setPushPreference(first_user.user_id, true);
      return device;
    });
    const messages = [];
    try {
      await processPushBatch(successProvider(messages));
    } finally {
      read_device.mock.restore();
    }
    assert.equal(messages.length, 0);
    assert.equal((await PushJob.findOne({ where: { title: "prepare-marker" } })).attempt_count, 0);
    await createNotification(first_user.user_id, "sending-marker");
    await createNotification(second_user.user_id, "allowed-marker");
    PushJob.addHook("afterUpdate", "disable-after-mark-sending", async (job) => {
      if (job.title === "sending-marker" && job.changed("attempt_count")) {
        await setPushPreference(first_user.user_id, false);
        await setPushPreference(first_user.user_id, true);
      }
    });
    try {
      await processPushBatch(successProvider(messages));
    } finally {
      PushJob.removeHook("afterUpdate", "disable-after-mark-sending");
    }
    assert.equal(messages.length, 1);
    assert.equal(messages[0].title, "allowed-marker");
    const blocked_job = await PushJob.findOne({ where: { title: "sending-marker" } });
    assert.equal(blocked_job.status, "CANCELED");
    const blocked_delivery = await PushDelivery.findOne({ where: { push_job_id: blocked_job.push_job_id } });
    assert.equal(blocked_delivery.status, "SKIPPED");
    assert.equal(blocked_delivery.sent_at, null);
  });

  test("최종 설정 조회 오류는 provider 호출을 차단하고 lease 복구를 허용한다", async () => {
    await registerDevice(first_user.user_id, "db-failure-target");
    await createNotification(first_user.user_id);
    const read = test.mock.method(UserPushPreference, "findAll", async () => { throw new Error("final-read-error"); });
    const messages = [];
    try {
      await assert.rejects(processPushBatch(successProvider(messages)), /final-read-error/);
      assert.equal(messages.length, 0);
      assert.equal((await PushJob.findOne()).status, "PROCESSING");
    } finally {
      read.mock.restore();
    }
    await PushJob.update({ lease_until: new Date(0) }, { where: {} });
    await processPushBatch(successProvider(messages));
    assert.equal(messages.length, 1);
  });

  test("만료 및 최대 시도 job도 선호 차단 원인으로 회수하고 SENT delivery는 보존한다", async () => {
    const device = await registerDevice(first_user.user_id, "terminal-token");
    await createNotification(first_user.user_id, "expired-old-revision");
    await createNotification(first_user.user_id, "sent-old-revision");
    const expired_job = await PushJob.findOne({ where: { title: "expired-old-revision" } });
    const sent_job = await PushJob.findOne({ where: { title: "sent-old-revision" } });
    await expired_job.update({ created_at: new Date(0), expires_at: new Date(1000) });
    await sent_job.update({ attempt_count: 6 });
    const expired_delivery = await PushDelivery.create({ push_job_id: expired_job.push_job_id, device_id: device.device_id, status: "RETRY", next_retry_at: new Date() });
    const sent_delivery = await PushDelivery.create({ push_job_id: sent_job.push_job_id, device_id: device.device_id, status: "SENT", sent_at: new Date(), provider_message_id: "sent-provider-id" });
    await setPushPreference(first_user.user_id, false);
    const messages = [];
    await processPushBatch(successProvider(messages));
    assert.equal(messages.length, 0);
    await expired_job.reload();
    await sent_job.reload();
    assert.equal(expired_job.cancellation_reason, "PUSH_PREFERENCE_DISABLED");
    assert.equal(sent_job.cancellation_reason, "PUSH_PREFERENCE_DISABLED");
    await expired_delivery.reload();
    await sent_delivery.reload();
    assert.equal(expired_delivery.status, "SKIPPED");
    assert.equal(expired_delivery.next_retry_at, null);
    assert.equal(sent_delivery.status, "SENT");
    assert.equal(sent_delivery.provider_message_id, "sent-provider-id");
  });

  test("기존 worker provider 응답이 새 lease의 선호 취소 상태를 덮지 않는다", async () => {
    await registerDevice(first_user.user_id, "stale-worker-token");
    await createNotification(first_user.user_id);
    await processPushBatch({
      async sendBatch(messages) {
        assert.equal(messages.length, 1);
        await setPushPreference(first_user.user_id, false);
        await PushJob.update({ lease_until: new Date(0) }, { where: {} });
        await processPushBatch(successProvider([]));
        return messages.map(() => ({ success: true }));
      },
    });
    assert.equal((await PushJob.findOne()).status, "CANCELED");
    assert.equal((await PushDelivery.findOne()).status, "SKIPPED");
  });

  test("최신 초기 schema에서 증분 migration과 실제 친구·그룹 OFF 흐름 및 탈퇴 purge를 검증한다", async () => {
    await sequelize.query(fs.readFileSync(path.join(root, "migrations", "final_schema.sql"), "utf8").replace(/^\\set .*$/gm, ""));
    await sequelize.query(migration_sql);
    const user = await User.create({ email: "fresh-schema@example.com", name: "Fresh" });
    assert.equal((await getPushPreference(user.user_id)).updated_at, null);
    await setPushPreference(user.user_id, false);
    assert.equal((await getPushPreference(user.user_id)).disable_revision, 1);
    const { sendFriendRequest, respondToFriendRequest, getUnreadNotificationCount } = require("../dist/services/friendService.js");
    const { createGroup, respondToInvitation } = require("../dist/services/groupService.js");
    const { requestAccountDeletion, purgeAccountData } = require("../dist/services/accountDeletionService.js");
    const { AccountDeletionRequest } = require("../dist/models/index.js");
    const friend = await User.create({ email: "fresh-friend@example.com", name: "Friend" });
    const other = await User.create({ email: "fresh-other@example.com", name: "Other" });
    await setPushPreference(friend.user_id, false);
    await setPushPreference(other.user_id, false);
    const accepted_request = await sendFriendRequest(user.user_id, friend.user_id);
    assert.equal((await getUnreadNotificationCount(friend.user_id)).unread_count, 1);
    await respondToFriendRequest(friend.user_id, accepted_request.request_id, "accept");
    const rejected_request = await sendFriendRequest(user.user_id, other.user_id);
    await respondToFriendRequest(other.user_id, rejected_request.request_id, "reject");
    for (const action of ["accept", "reject"]) {
      const group = await createGroup(user.user_id, { name: `Group ${action}`, invitee_user_ids: [friend.user_id] });
      await respondToInvitation(friend.user_id, group.invitations[0].invitation_id, action);
    }
    assert.ok((await getUnreadNotificationCount(user.user_id)).unread_count >= 4);
    assert.equal(await PushJob.count(), 0);
    for (const notification_type of ["FRIEND_ACCEPTED", "FRIEND_REJECTED", "GROUP_INVITATION_ACCEPTED", "GROUP_INVITATION_REJECTED"]) {
      assert.ok(await Notification.count({ where: { user_id: user.user_id, notification_type } }) > 0);
    }
    process.env.ACCOUNT_DELETION_ENABLED = "true";
    process.env.PROFILE_IMAGE_STORAGE_PREFIX = "test";
    process.env.PROFILE_IMAGE_STORAGE_BUCKET = "push-integration";
    process.env.PROFILE_IMAGE_STORAGE_REGION = "us-east-1";
    const receipt = await requestAccountDeletion(other.user_id, Math.floor(Date.now() / 1000));
    const deletion = await AccountDeletionRequest.findByPk(receipt.deletion_request_id);
    await deletion.update({ images_purged_at: new Date() });
    await purgeAccountData(deletion);
    assert.equal(await User.findByPk(other.user_id), null);
    assert.equal(await UserPushPreference.findByPk(other.user_id), null);
  });
}
