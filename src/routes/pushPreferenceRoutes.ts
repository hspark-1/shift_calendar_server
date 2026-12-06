import { Router } from "express";
import { body } from "express-validator";
import { handlePushPreference } from "../controllers/pushPreferenceController";
import { validateRequestMiddleware } from "../middlewares/validateRequest";

const router = Router();

router.get("/users/me/push-preferences", handlePushPreference);
router.put(
  "/users/me/push-preferences",
  body().custom((value) =>
    value !== null && typeof value === "object" && !Array.isArray(value) &&
    Object.keys(value).length === 1 && Object.hasOwn(value, "push_enabled") && typeof value.push_enabled === "boolean",
  ).withMessage("push_enabled boolean 필드만 허용합니다."),
  validateRequestMiddleware,
  handlePushPreference,
);

export default router;
