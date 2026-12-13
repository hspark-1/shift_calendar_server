import type { ErrorRequestHandler, Request, RequestHandler, Response } from "express";
import { group_error_http_map } from "./groupController";
import { acceptGroupInvitationLink, issueInvitation, resolveInvitation, revokeInvitation } from "../services/invitationService";
import { InvitationError } from "../services/invitationStore";
import { logError } from "../utils/logger";

type InvitationEvent = {
  invitation_id?: string;
  invite_type?: string;
  status?: string;
  error_code?: string;
};

export function logInvitationEvent(req: Request, event: string, result: InvitationEvent = {}): void {
  console.log(JSON.stringify({
    level: "info",
    context: "invitation_api",
    event,
    request_id: req.request_id ?? null,
    invitation_id: result.invitation_id ?? null,
    invite_type: result.invite_type ?? null,
    status: result.status ?? null,
    error_code: result.error_code ?? null,
  }));
}

export function sendInvitationError(req: Request, res: Response, error: unknown): void {
  const code = error instanceof InvitationError ? error.code : error instanceof Error ? error.message : "";
  const group_error = Object.hasOwn(group_error_http_map, code) ? group_error_http_map[code] : undefined;
  const known_error = error instanceof InvitationError ? error : group_error;
  if (!known_error) {
    logError("invitation_api_failed", error, req.request_id);
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_SERVER_ERROR", message: "초대 요청을 처리할 수 없습니다." },
      request_id: req.request_id,
    });
    return;
  }
  if (known_error.status === 429) res.setHeader("Retry-After", "60");
  logInvitationEvent(req, "invitation_denied", { error_code: code });
  res.status(known_error.status).json({
    success: false,
    error: { code, message: known_error.message },
    request_id: req.request_id,
  });
}

function invitationHandler(
  event: string,
  http_status: number,
  handler: (req: Request, user_id: string) => Promise<InvitationEvent>,
): RequestHandler {
  return async (req, res) => {
    try {
      const data = await handler(req, req.user!.user_id);
      logInvitationEvent(req, event === "invitation_group_action" && data.status === "JOINED" ? "invitation_group_joined" : event, data);
      res.status(http_status).json({ success: true, data, request_id: req.request_id });
    } catch (error) {
      sendInvitationError(req, res, error);
    }
  };
}

export const issue = invitationHandler("invitation_created", 201,
  (req, user_id) => issueInvitation(user_id, req.body.invite_type, req.body.group_id ?? null));
export const resolve = invitationHandler("invitation_resolved", 200,
  (req, user_id) => resolveInvitation(user_id, req.body.invite_token));
export const accept = invitationHandler("invitation_group_action", 200,
  (req, user_id) => acceptGroupInvitationLink(user_id, req.body.invite_token));
export const revoke = invitationHandler("invitation_revoked", 200,
  (req, user_id) => revokeInvitation(user_id, req.params.invitation_id));

// body-parser error messages can include part of the submitted JSON.
export const invitationBodyErrorHandler: ErrorRequestHandler = (error, req, res, next) => {
  const status = error?.status;
  if (![400, 413, 415].includes(status)) {
    next(error);
    return;
  }
  res.setHeader("Cache-Control", "private, no-store");
  res.status(status).json({
    success: false,
    error: { code: "VALIDATION_ERROR", message: "요청 본문 형식이 올바르지 않습니다." },
    request_id: req.request_id,
  });
};
