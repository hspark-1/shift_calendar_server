import crypto from "crypto";
import { NextFunction, Request, Response } from "express";
import { invitation_token_pattern } from "../config/invitations";

const valid_request_id_pattern = /^[A-Za-z0-9_-]{1,64}$/;
const invitation_path_pattern = /^\/(?:invite|api\/v1\/(?:invitations|friend-requests))(?:\/|$)/i;

export function requestContextMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const incoming_request_id = req.header("X-Request-ID");
  const is_invitation_token = invitation_path_pattern.test(req.path) &&
    invitation_token_pattern.test(incoming_request_id ?? "");
  const request_id =
    !is_invitation_token && incoming_request_id && valid_request_id_pattern.test(incoming_request_id)
      ? incoming_request_id
      : crypto.randomUUID();

  req.request_id = request_id;
  res.setHeader("X-Request-ID", request_id);
  next();
}
