import { Router } from "express";
import { body, param } from "express-validator";
import { invitation_token_pattern } from "../config/invitations";
import * as controller from "../controllers/invitationController";
import { validateRequestMiddleware } from "../middlewares/validateRequest";

const router = Router();
const token_validator = body("invite_token").isString().bail().matches(invitation_token_pattern);

router.post(
  "/invitations",
  body("invite_type").isString().bail().isIn(["FRIEND_INVITE", "GROUP_INVITE"]),
  body("group_id")
    .if((_value, { req }) => req.body?.invite_type === "GROUP_INVITE")
    .isString()
    .bail()
    .isUUID(),
  body("group_id")
    .if((_value, { req }) => req.body?.invite_type === "FRIEND_INVITE")
    .custom((value) => value === undefined),
  validateRequestMiddleware,
  controller.issue,
);
router.post("/invitations/resolve", token_validator, validateRequestMiddleware, controller.resolve);
router.post("/invitations/accept", token_validator, validateRequestMiddleware, controller.accept);
router.delete("/invitations/:invitation_id", param("invitation_id").isUUID(), validateRequestMiddleware, controller.revoke);

export default router;
