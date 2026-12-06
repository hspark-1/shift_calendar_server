import type { Request, Response } from "express";
import { getAndroidApkVersionPolicy, getAppVersionPolicy, type AppPlatform } from "../services/appVersionPolicyService";
import { logError } from "../utils/logger";

export function getVersionPolicy(req: Request, res: Response): void {
  try {
    res.setHeader("Cache-Control", "no-store");
    const policy = req.query.update_channel === "APK"
      ? getAndroidApkVersionPolicy()
      : getAppVersionPolicy(req.query.platform as AppPlatform);
    res.json({ success: true, data: policy });
  } catch (error) {
    logError("app_version_policy_failed", error, req.request_id);
    res.status(503).json({
      success: false,
      error: { code: "APP_VERSION_POLICY_UNAVAILABLE", message: "업데이트 정보를 확인하지 못했습니다." },
      request_id: req.request_id,
    });
  }
}
