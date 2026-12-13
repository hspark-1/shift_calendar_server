import type { Express, Request, Response, NextFunction } from "express";
import swaggerUi from "swagger-ui-express";
import { getBooleanEnvironmentVariable } from "./config/environment";
import group_openapi from "./openapi/groupOpenApi.json";
import push_preference_openapi from "./openapi/pushPreferenceOpenApi.json";
import device_openapi from "./openapi/deviceOpenApi.json";
import apple_auth_openapi from "./openapi/appleAuthOpenApi.json";
import google_auth_openapi from "./openapi/googleAuthOpenApi.json";
import account_deletion_openapi from "./openapi/accountDeletionOpenApi.json";
import kakao_auth_openapi from "./openapi/kakaoAuthOpenApi.json";
import profile_auth_openapi from "./openapi/profileAuthOpenApi.json";
import calendar_openapi from "./openapi/calendarOpenApi.json";
import app_version_policy_openapi from "./openapi/appVersionPolicyOpenApi.json";
import naver_auth_openapi from "./openapi/naverAuthOpenApi.json";
import phone_verification_openapi from "./openapi/phoneVerificationOpenApi.json";
import support_board_openapi from "./openapi/supportBoardOpenApi.json";
import invitation_openapi from "./openapi/invitationOpenApi.json";

const openapi = {
  ...group_openapi,
  info: {
    ...group_openapi.info,
    title: "ShiftMate API",
  },
  tags: [
    ...invitation_openapi.tags,
    ...push_preference_openapi.tags,
    ...support_board_openapi.tags,
    ...phone_verification_openapi.tags,
    ...naver_auth_openapi.tags,
    ...app_version_policy_openapi.tags,
    ...group_openapi.tags,
    ...apple_auth_openapi.tags,
    ...google_auth_openapi.tags,
    ...account_deletion_openapi.tags,
    ...kakao_auth_openapi.tags,
    ...profile_auth_openapi.tags,
    ...calendar_openapi.tags,
  ],
  paths: {
    ...invitation_openapi.paths,
    ...support_board_openapi.paths,
    ...phone_verification_openapi.paths,
    ...naver_auth_openapi.paths,
    ...app_version_policy_openapi.paths,
    ...group_openapi.paths,
    ...device_openapi.paths,
    ...push_preference_openapi.paths,
    ...apple_auth_openapi.paths,
    ...google_auth_openapi.paths,
    ...account_deletion_openapi.paths,
    ...kakao_auth_openapi.paths,
    ...profile_auth_openapi.paths,
    ...calendar_openapi.paths,
  },
  components: {
    ...group_openapi.components,
    requestBodies: invitation_openapi.components.requestBodies,
    schemas: {
      ...invitation_openapi.components.schemas,
      ...support_board_openapi.components.schemas,
      ...phone_verification_openapi.components.schemas,
      ...naver_auth_openapi.components.schemas,
      ...app_version_policy_openapi.components.schemas,
      ...group_openapi.components.schemas,
      ...device_openapi.components.schemas,
      ...push_preference_openapi.components.schemas,
      ...apple_auth_openapi.components.schemas,
      ...google_auth_openapi.components.schemas,
      ...account_deletion_openapi.components.schemas,
      ...kakao_auth_openapi.components.schemas,
      ...profile_auth_openapi.components.schemas,
      ...calendar_openapi.components.schemas,
    },
    responses: {
      ...invitation_openapi.components.responses,
      ...support_board_openapi.components.responses,
      ...group_openapi.components.responses,
      ...apple_auth_openapi.components.responses,
      ...google_auth_openapi.components.responses,
      ...account_deletion_openapi.components.responses,
      ...kakao_auth_openapi.components.responses,
      ...profile_auth_openapi.components.responses,
    },
  },
};

function removeDocsContentSecurityPolicy(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  res.removeHeader("Content-Security-Policy");
  next();
}

export function registerApiDocs(app: Express): void {
  if (!getBooleanEnvironmentVariable("API_DOCS_ENABLED", false)) {
    return;
  }

  app.get("/api-docs/openapi.json", (_req, res) => {
    res.json(openapi);
  });
  app.use(
    "/api-docs",
    removeDocsContentSecurityPolicy,
    swaggerUi.serve,
    swaggerUi.setup(openapi, {
      customSiteTitle: "ShiftMate API",
      swaggerOptions: { persistAuthorization: true },
    }),
  );
}
