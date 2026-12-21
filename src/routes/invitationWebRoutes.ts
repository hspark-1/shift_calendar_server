import { Router, type Request, type Response } from "express";
import { body } from "express-validator";
import { getInvitationWebSettings, invitation_token_pattern, isInvitationEnabled } from "../config/invitations";
import { getAndroidApkVersionPolicy, getAppVersionPolicy } from "../services/appVersionPolicyService";
import { getPublicInvitationMetadata } from "../services/invitationService";
import { InvitationError } from "../services/invitationStore";
import { logInvitationEvent, sendInvitationError } from "../controllers/invitationController";
import { validateRequestMiddleware } from "../middlewares/validateRequest";
import { logError } from "../utils/logger";

const router = Router();

router.post(
  "/api/v1/invitations/public-status",
  body("invite_token").isString().bail().matches(invitation_token_pattern),
  validateRequestMiddleware,
  async (req, res) => {
    res.set({ "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" });
    try {
      if (!isInvitationEnabled()) throw new InvitationError("INVITATIONS_DISABLED");
      const metadata = await getPublicInvitationMetadata(req.body.invite_token);
      if (!metadata) throw new InvitationError("INVITATION_NOT_FOUND");
      const { app_scheme } = getInvitationWebSettings();
      res.json({
        success: true,
        data: { invite_type: metadata.invite_type, ...(app_scheme && { app_scheme }) },
        request_id: req.request_id,
      });
    } catch (error) {
      sendInvitationError(req, res, error);
    }
  },
);

function sendInvitePage(req: Request, res: Response, status: number, title: string, content: string): void {
  res.set({
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex, nofollow, noarchive",
    "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  });
  res.status(status).type("html").send(`<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} | ShiftMate</title>
  <style>
    :root { color-scheme: light dark; --bg: #eff3fa; --card: #fff; --text: #192540; --muted: #4b5a70; --accent: #344c99; --line: #c8d1e1; }
    @media (prefers-color-scheme: dark) {
      :root { --bg: #12192a; --card: #1d283d; --text: #f1f5ff; --muted: #bdc9dc; --accent: #b8c7ff; --line: #536582; }
    }
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: clamp(16px,5vw,40px); background: var(--bg); color: var(--text); font: 1rem/1.6 system-ui,sans-serif; }
    main { width: 100%; max-width: 32rem; padding: clamp(20px,6vw,44px); background: var(--card); border: 1px solid var(--line); border-radius: 1.25rem; }
    .brand { margin: 0; color: var(--accent); font-weight: 750; }
    h1 { margin: .4rem 0 .6rem; font-size: clamp(1.55rem,6vw,2.1rem); line-height: 1.26; overflow-wrap: anywhere; }
    p { color: var(--muted); }
    .actions { display: grid; gap: .65rem; margin: 1.35rem 0; }
    a { display: grid; place-items: center; min-height: 48px; padding: .55rem .9rem; text-align: center; text-decoration: none; border: 1px solid var(--line); border-radius: .65rem; font-weight: 680; color: var(--accent); overflow-wrap: anywhere; }
    a.primary { background: var(--accent); border-color: var(--accent); color: var(--card); }
    a:focus-visible { outline: 3px solid var(--accent); outline-offset: 3px; }
    .note { margin: 0; padding-top: 1rem; border-top: 1px solid var(--line); }
  </style>
</head>
<body>
  <main>
    <p class="brand">ShiftMate</p>
    <h1>${title}</h1>
    ${content}
  </main>
</body>
</html>`);
}

router.get("/invite/:invite_token", async (req, res) => {
  const token = req.params.invite_token;
  try {
    const metadata = isInvitationEnabled() && invitation_token_pattern.test(token)
      ? await getPublicInvitationMetadata(token) : null;
    if (!metadata) {
      sendInvitePage(req, res, 404, "초대 링크를 열 수 없어요", "<p>초대한 분에게 새 링크를 요청해 주세요.</p>");
      return;
    }
    const { app_scheme } = getInvitationWebSettings();
    const ios_url = getAppVersionPolicy("IOS").update_url;
    const apk_policy = getAndroidApkVersionPolicy();
    const is_android = /Android/i.test(req.get("user-agent") ?? "");
    const is_ios = /iPhone|iPad|iPod/i.test(req.get("user-agent") ?? "");
    const open_app = app_scheme && (is_ios || is_android)
      ? `<a class="primary" href="${app_scheme}://kakaolink?action=invite&amp;invite_token=${token}">ShiftMate 앱 열기</a>` : "";
    const ios = !is_android && ios_url
      ? `<a href="${ios_url}">App Store에서 설치</a>` : "";
    const android = !is_ios && apk_policy.update_method === "APK"
      ? `<a href="${apk_policy.update_url}">Android APK 다운로드</a>` : "";
    const apk_help = android
      ? "<p>Android에서 다운로드한 APK를 열고 설치 안내를 따라 주세요. 다운로드가 열리지 않으면 외부 브라우저에서 시도해 주세요.</p>" : "";
    sendInvitePage(req, res, 200, "ShiftMate에 초대받았어요", `
      <p>앱에서 로그인한 후 초대를 확인할 수 있어요.</p>
      <div class="actions">${open_app}${ios}${android}</div>
      ${apk_help}
      <p class="note">설치 후 카카오톡으로 돌아가 초대 메시지의 버튼을 다시 눌러 주세요.</p>`);
    if (req.method === "GET") logInvitationEvent(req, "invitation_opened", metadata);
  } catch (error) {
    logError("invitation_web_failed", error, req.request_id);
    sendInvitePage(req, res, 503, "잠시 후 다시 열어 주세요", "<p>지금은 초대를 확인할 수 없어요.</p>");
  }
});

router.get("/.well-known/assetlinks.json", (_req, res) => {
  if (!isInvitationEnabled()) {
    res.sendStatus(404);
    return;
  }
  const { android_package_name, android_cert_sha256 } = getInvitationWebSettings();
  if (!android_package_name || !android_cert_sha256) {
    res.sendStatus(404);
    return;
  }
  const fingerprint = android_cert_sha256.replace(/:/g, "").toUpperCase().match(/.{2}/g)!.join(":");
  res.setHeader("Cache-Control", "public, max-age=300");
  res.json([{
    relation: ["delegate_permission/common.handle_all_urls"],
    target: { namespace: "android_app", package_name: android_package_name, sha256_cert_fingerprints: [fingerprint] },
  }]);
});

router.get("/.well-known/apple-app-site-association", (_req, res) => {
  if (!isInvitationEnabled()) {
    res.sendStatus(404);
    return;
  }
  const { ios_app_id } = getInvitationWebSettings();
  if (!ios_app_id) {
    res.sendStatus(404);
    return;
  }
  res.setHeader("Cache-Control", "public, max-age=300");
  res.json({ applinks: { apps: [], details: [{ appID: ios_app_id, paths: ["/invite/*"] }] } });
});

export default router;
