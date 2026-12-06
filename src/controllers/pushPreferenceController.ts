import { NextFunction, Request, Response } from "express";
import {
  getPushPreference,
  setPushPreference,
  PushPreferenceAccountError,
} from "../services/pushPreferenceService";
import { logError } from "../utils/logger";

export async function handlePushPreference(req: Request, res: Response): Promise<void> {
  const action = req.method === "PUT" ? "write" : "read";
  res.setHeader("Cache-Control", "no-store");
  try {
    if (!req.user) throw new PushPreferenceAccountError("UNAUTHORIZED");
    const preference = action === "write"
      ? await setPushPreference(req.user.user_id, req.body.push_enabled)
      : await getPushPreference(req.user.user_id);
    console.log(JSON.stringify({ context: "push_preference", action, result: "success", request_id: req.request_id }));
    res.json({
      success: true,
      data: {
        push_enabled: preference.push_enabled,
        updated_at: preference.updated_at?.toISOString() ?? null,
      },
    });
  } catch (error) {
    if (error instanceof PushPreferenceAccountError) {
      const unauthorized = error.code === "UNAUTHORIZED";
      res.status(unauthorized ? 401 : 409).json({
        success: false,
        error: {
          code: error.code,
          message: unauthorized ? "로그인이 필요합니다." : "회원 탈퇴가 처리 중입니다.",
        },
        request_id: req.request_id,
      });
      return;
    }
    logError(`push_preference_${action}_failed`, error, req.request_id);
    res.status(503).json({
      success: false,
      error: {
        code: "PUSH_PREFERENCES_UNAVAILABLE",
        message: "푸시 알림 수신 설정을 처리할 수 없습니다. 잠시 후 다시 시도해주세요.",
      },
      request_id: req.request_id,
    });
  }
}

// Match Express's JSON parser errors before the normal business routers.
export function pushPreferenceBodyErrorHandler(
  error: { type?: string },
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  if (error.type !== "entity.parse.failed") {
    next(error);
    return;
  }
  res.setHeader("Cache-Control", "no-store");
  res.status(400).json({
    success: false,
    error: { code: "VALIDATION_ERROR", message: "입력값 검증에 실패했습니다." },
    request_id: req.request_id,
  });
}
