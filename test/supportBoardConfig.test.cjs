const assert = require("node:assert/strict");
const test = require("node:test");
const {
  getSupportTerms,
  validateSupportBoardConfiguration,
} = require("../dist/config/supportBoard.js");

const env_keys = [
  "SUPPORT_BOARD_MODE", "SUPPORT_BOARD_TERMS_VERSION",
  "SUPPORT_BOARD_TERMS_URL", "PROFILE_IMAGE_API_BASE_URL",
];

function setup(t, mode = "OPEN") {
  const original = env_keys.map((key) => [key, process.env[key]]);
  t.after(() => {
    for (const [key, value] of original) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  for (const key of env_keys) delete process.env[key];
  process.env.SUPPORT_BOARD_MODE = mode;
}

test("기본 약관은 API 호스트와 무관하게 www 공개 주소와 기존 버전을 제공한다", (t) => {
  setup(t);
  for (const api_origin of [undefined, "https://api.shiftmate.co.kr", "https://stage-api.shiftmate.co.kr"]) {
    if (api_origin === undefined) delete process.env.PROFILE_IMAGE_API_BASE_URL;
    else process.env.PROFILE_IMAGE_API_BASE_URL = api_origin;
    assert.deepEqual(getSupportTerms(), {
      version: "builtin-v1",
      url: "https://www.shiftmate.co.kr/support-board-terms",
    });
    assert.doesNotThrow(validateSupportBoardConfiguration);
  }
});

test("명시적 버전과 HTTPS URL을 함께 설정하면 기본 URL을 override한다", (t) => {
  setup(t);
  process.env.SUPPORT_BOARD_TERMS_VERSION = "builtin-v1";
  process.env.SUPPORT_BOARD_TERMS_URL = "https://api.shiftmate.co.kr/api/v1/support-board/terms";
  assert.deepEqual(getSupportTerms(), {
    version: "builtin-v1",
    url: process.env.SUPPORT_BOARD_TERMS_URL,
  });
  assert.doesNotThrow(validateSupportBoardConfiguration);
});

test("공란 모드 및 외부 약관 설정의 기존 검증을 유지한다", (t) => {
  setup(t, "OFF");
  assert.equal(getSupportTerms(), null);
  process.env.SUPPORT_BOARD_MODE = "READ_ONLY";
  assert.equal(getSupportTerms(), null);
  process.env.SUPPORT_BOARD_MODE = "OPEN";
  process.env.SUPPORT_BOARD_TERMS_VERSION = "builtin-v1";
  assert.throws(validateSupportBoardConfiguration, { environment_variable: "SUPPORT_BOARD_TERMS_URL" });
  process.env.SUPPORT_BOARD_TERMS_URL = "http://www.shiftmate.co.kr/support-board-terms";
  assert.throws(validateSupportBoardConfiguration, { environment_variable: "SUPPORT_BOARD_TERMS_URL" });
  delete process.env.SUPPORT_BOARD_TERMS_VERSION;
  process.env.SUPPORT_BOARD_TERMS_URL = "https://www.shiftmate.co.kr/support-board-terms";
  assert.throws(validateSupportBoardConfiguration, { environment_variable: "SUPPORT_BOARD_TERMS_VERSION" });
});
