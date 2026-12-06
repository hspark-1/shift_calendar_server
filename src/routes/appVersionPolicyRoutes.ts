import { Router } from "express";
import { query } from "express-validator";
import { getVersionPolicy } from "../controllers/appVersionPolicyController";
import { validateRequestMiddleware } from "../middlewares/validateRequest";

const router = Router();

// 파서가 배열/객체를 정규화하거나 일부 query를 생략해도 단일 필드 계약을 확인한다.
function matchesSingleQueryValue(original_url: string, field: string, value: unknown): boolean {
  const query_start = original_url.indexOf("?");
  const params = new URLSearchParams(query_start === -1 ? "" : original_url.slice(query_start + 1));
  for (const key of params.keys()) {
    if (key.startsWith(`${field}[`)) return false;
  }
  const values = params.getAll(field);
  return values.length === 0
    ? value === undefined
    : values.length === 1 && typeof value === "string" && values[0] === value;
}

// 로그인 이전의 앱 진입 검사에 사용하므로 인증 미들웨어를 붙이지 않는다.
router.get(
  "/app/version-policy",
  (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  },
  query("platform").custom((value, { req }) =>
    matchesSingleQueryValue(req.originalUrl, "platform", value) &&
    (value === "IOS" || value === "ANDROID"))
    .withMessage("platform은 IOS 또는 ANDROID여야 합니다."),
  query("update_channel").custom((value, { req }) =>
    matchesSingleQueryValue(req.originalUrl, "update_channel", value) &&
    (value === undefined || (value === "APK" && req.query?.platform === "ANDROID")))
    .withMessage("update_channel은 ANDROID에서만 APK로 지정할 수 있습니다."),
  validateRequestMiddleware,
  getVersionPolicy,
);

export default router;
