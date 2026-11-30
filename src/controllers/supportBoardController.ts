import type { ErrorRequestHandler, Request, RequestHandler, Response } from "express";
import { default_support_terms_html } from "../config/defaultSupportBoardTerms";
import { logError } from "../utils/logger";
import { SupportBoardError } from "../services/supportBoardPolicy";

export function sendDefaultSupportBoardTerms(_req: Request, res: Response): void {
  res.type("html").send(default_support_terms_html);
}

function respondSupportError(error: unknown, req: Request, res: Response): void {
  res.setHeader("Cache-Control", "private, no-store");
  if (error instanceof SupportBoardError) {
    if (error.retry_after !== undefined) res.setHeader("Retry-After", String(error.retry_after));
    res.status(error.status).json({
      success: false, error: { code: error.code, message: error.message }, request_id: req.request_id,
    });
    return;
  }
  // Database errors can contain query bindings; JSON syntax errors can embed request text.
  logError("support_board_request_failed", { code: "SUPPORT_BOARD_UNAVAILABLE" }, req.request_id);
  res.status(503).json({
    success: false,
    error: { code: "SUPPORT_BOARD_UNAVAILABLE", message: "현재 게시판을 이용할 수 없습니다." },
    request_id: req.request_id,
  });
}

export function supportAction(
  action: (req: Request, user_id: string) => Promise<unknown>,
  status = 200,
): RequestHandler {
  return async (req, res) => {
    try {
      if (!req.user) throw new SupportBoardError(401, "UNAUTHORIZED", "로그인이 필요합니다.");
      const data = await action(req, req.user.user_id);
      res.status(status).json({ success: true, data, request_id: req.request_id });
    } catch (error) {
      respondSupportError(error, req, res);
    }
  };
}

export const supportBoardErrorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error?.type === "entity.parse.failed") {
    respondSupportError(new SupportBoardError(400, "VALIDATION_ERROR", "요청 본문을 확인해 주세요."), req, res);
  } else if (error?.type === "entity.too.large") {
    respondSupportError(new SupportBoardError(413, "VALIDATION_ERROR", "요청 본문이 너무 큽니다."), req, res);
  } else {
    respondSupportError(error, req, res);
  }
};
