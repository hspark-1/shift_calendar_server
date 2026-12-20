import { Request, RequestHandler, Router } from "express";
import { body, header, param, query, ValidationChain } from "express-validator";
import { support_terms_version_pattern } from "../config/supportBoard";
import { supportAction, supportBoardErrorHandler } from "../controllers/supportBoardController";
import { validateRequestMiddleware } from "../middlewares/validateRequest";
import {
  requireSupportBoardMode, support_audiences, support_categories, support_report_reasons,
  support_report_targets, support_uuid_pattern, SupportBoardError, validateSupportText,
} from "../services/supportBoardPolicy";
import {
  acceptSupportTerms, addSupportReply, blockSupportAuthor, createSupportPost,
  getSupportCapabilities, getSupportPost, listSupportBlocks, listSupportPosts,
  listSupportReplies, reportSupportTarget, unblockSupportAuthor, withdrawSupportPost,
} from "../services/supportBoardService";
import {
  findAppSupportOperator, listAppSupportPosts, moderateSupportPost, readAppSupportThread,
  requireAppSupportOperator, sendOfficialSupportReply,
} from "../services/supportBoardOperationsService";

const router = Router();

function validateUuid(chain: ValidationChain): ValidationChain {
  return chain.isString().bail().matches(support_uuid_pattern).toLowerCase();
}

function textField(name: string, max: number): ValidationChain {
  return body(name).custom((value) => validateSupportText(value, max)).bail().trim();
}

function gate(write = false): RequestHandler {
  return (_req, _res, next) => {
    try {
      requireSupportBoardMode(write);
      next();
    } catch (error) {
      next(error);
    }
  };
}

function pageInput(req: Request) {
  return { cursor: req.query.cursor as string | undefined, limit: Number(req.query.limit ?? 20) };
}

function requestKey(req: Request): string {
  return req.get("Idempotency-Key")!.toLowerCase();
}

const pagination = [
  query("cursor").optional().isString().bail().isLength({ min: 1, max: 512 }),
  query("limit").optional().isString().bail().matches(/^(?:[1-9]|[1-4][0-9]|50)$/),
];
const post_id = validateUuid(param("post_id"));
const block_id = validateUuid(param("block_id"));
const idempotency_key = validateUuid(header("Idempotency-Key"));

router.get("/capabilities", supportAction((_req, user_id) => getSupportCapabilities(user_id)));
router.use(gate());

router.get("/admin/access", supportAction(async (_req, user_id) => ({
  can_manage: Boolean(await findAppSupportOperator(user_id)),
})));

router.get("/admin/posts",
  query("scope").optional().isString().bail().isIn(["queue", "all"]),
  ...pagination, validateRequestMiddleware,
  supportAction(async (req, user_id) => {
    await requireAppSupportOperator(user_id);
    return listAppSupportPosts(req.query.scope === "all" ? "all" : "queue", pageInput(req));
  }));

router.get("/admin/posts/:post_id", post_id, validateRequestMiddleware,
  supportAction(async (req, user_id) => {
    await requireAppSupportOperator(user_id);
    return readAppSupportThread(req.params.post_id);
  }));

router.post("/admin/posts/:post_id/approve", gate(true), post_id, validateRequestMiddleware,
  supportAction(async (req, user_id) => {
    await requireAppSupportOperator(user_id);
    await moderateSupportPost({ user_id }, req.params.post_id, "APPROVE", "REVIEWED");
    return { post_id: req.params.post_id };
  }));

router.post("/admin/posts/:post_id/replies", gate(true), post_id, idempotency_key,
  body("audience").isString().bail().isIn(["OWNER_ONLY", "BOARD"]),
  textField("body", 2000), validateRequestMiddleware,
  supportAction(async (req, user_id) => {
    await requireAppSupportOperator(user_id);
    return sendOfficialSupportReply({ user_id }, req.params.post_id, req.body.body, req.body.audience, requestKey(req));
  }, 201));

router.post("/terms-acceptances", gate(true),
  body("version").isString().bail().matches(support_terms_version_pattern),
  validateRequestMiddleware,
  supportAction((req, user_id) => acceptSupportTerms(user_id, req.body.version)));

router.get("/posts",
  query("scope").isString().bail().isIn(["board", "mine"]),
  query("category").optional().isString().bail().isIn(support_categories),
  ...pagination, validateRequestMiddleware,
  supportAction((req, user_id) => listSupportPosts(user_id, req.query.scope as "board" | "mine",
    req.query.category as typeof support_categories[number] | undefined, pageInput(req))));

router.post("/posts", gate(true), idempotency_key,
  body("category").isString().bail().isIn(support_categories),
  body("audience").optional().isString().bail().isIn(support_audiences),
  textField("title", 100), textField("body", 4000), validateRequestMiddleware,
  supportAction((req, user_id) => createSupportPost(user_id, requestKey(req), {
    category: req.body.category, title: req.body.title, body: req.body.body, audience: req.body.audience ?? "PRIVATE",
  }), 201));

router.get("/posts/:post_id", post_id, validateUuid(query("focus_reply_id").optional()), validateRequestMiddleware,
  supportAction((req, user_id) => getSupportPost(user_id, req.params.post_id, req.query.focus_reply_id as string | undefined)));

router.get("/posts/:post_id/replies", post_id, ...pagination, validateRequestMiddleware,
  supportAction((req, user_id) => listSupportReplies(user_id, req.params.post_id, pageInput(req))));

router.post("/posts/:post_id/replies", gate(true), post_id, idempotency_key,
  textField("body", 2000), validateRequestMiddleware,
  supportAction((req, user_id) => addSupportReply(user_id, req.params.post_id, requestKey(req), req.body.body), 201));

router.delete("/posts/:post_id", post_id, validateRequestMiddleware,
  supportAction((req, user_id) => withdrawSupportPost(user_id, req.params.post_id)));

router.post("/posts/:post_id/reports", post_id,
  body("target").isString().bail().isIn(support_report_targets),
  body("reason").isString().bail().isIn(support_report_reasons),
  body("reply_id").custom((value, { req }) => req.body?.target === "OFFICIAL_REPLY"
    ? typeof value === "string" && support_uuid_pattern.test(value)
    : value === undefined),
  validateRequestMiddleware,
  supportAction((req, user_id) => reportSupportTarget(user_id, req.params.post_id, req.body.target,
    req.body.reason, req.body.reply_id?.toLowerCase() ?? null)));

router.post("/blocks", validateUuid(body("post_id")), validateRequestMiddleware,
  supportAction((req, user_id) => blockSupportAuthor(user_id, req.body.post_id)));

router.get("/blocks", ...pagination, validateRequestMiddleware,
  supportAction((req, user_id) => listSupportBlocks(user_id, pageInput(req))));

router.delete("/blocks/:block_id", block_id, validateRequestMiddleware,
  supportAction((req, user_id) => unblockSupportAuthor(user_id, req.params.block_id)));

router.use((_req, _res, next) => {
  next(new SupportBoardError(404, "SUPPORT_ROUTE_NOT_FOUND", "요청한 게시판 경로를 찾을 수 없습니다."));
});
router.use(supportBoardErrorHandler);

export default router;
