import os from "node:os";
import { createInterface } from "node:readline/promises";
import { sequelize } from "../config/database";
import {
  findSupportOperator, hideSupportReply, inspectSupportPost, listSupportQueue, moderateSupportPost,
  pruneSupportBoardData, resolveSupportReport, sendOfficialSupportReply, setSupportRestriction,
} from "../services/supportBoardOperationsService";
import {
  SupportBoardError, SupportModerationReason, support_moderation_reasons, support_uuid_pattern, validateSupportText,
} from "../services/supportBoardPolicy";

function usage(): never {
  throw new SupportBoardError(400, "SUPPORT_OPS_USAGE", "운영 명령 인수를 확인해 주세요.");
}

function uuid(value: string | undefined): string {
  if (!value || !support_uuid_pattern.test(value)) return usage();
  return value.toLowerCase();
}

function reason(value: string | undefined): SupportModerationReason {
  const match = support_moderation_reasons.find((item) => item === value);
  return match ?? usage();
}

async function readReply(): Promise<string> {
  const reader = createInterface({ input: process.stdin, crlfDelay: Infinity });
  let message = "";
  try {
    for await (const line of reader) {
      message += message ? `\n${line}` : line;
      if (message.length > 9000) return usage();
    }
  } finally {
    reader.close();
  }
  return validateSupportText(message, 2000) ? message.trim() : usage();
}

const post_actions = new Map([
  ["review", "REVIEW"], ["approve", "APPROVE"], ["hide-post", "HIDE_POST"], ["close", "CLOSE"],
] as const);

async function run(argv: string[]): Promise<unknown> {
  const [command, first, second, third, extra] = argv;
  if (extra || !command) return usage();
  const operator_id = await findSupportOperator(os.userInfo().username);
  const post_action = post_actions.get(command as "review" | "approve" | "hide-post" | "close");
  if (post_action && !third) {
    await moderateSupportPost(operator_id, uuid(first), post_action, reason(second));
    return { completed: post_action };
  }
  switch (command) {
    case "queue":
      if (first) return usage();
      return listSupportQueue();
    case "inspect":
      if (second) return usage();
      return inspectSupportPost(uuid(first));
    case "reply": {
      if (third || (second !== "BOARD" && second !== "OWNER_ONLY" && second !== undefined)) return usage();
      return sendOfficialSupportReply(operator_id, uuid(first), await readReply(), second ?? "OWNER_ONLY");
    }
    case "hide-reply":
      await hideSupportReply(operator_id, uuid(first), uuid(second), reason(third));
      return { completed: "HIDE_REPLY" };
    case "resolve-report":
      if (second !== "RESOLVED" && second !== "DISMISSED") return usage();
      await resolveSupportReport(operator_id, uuid(first), second, reason(third));
      return { completed: second };
    case "restrict": {
      const hours = Number(second);
      if (!Number.isInteger(hours) || hours < 1 || hours > 8760) return usage();
      await setSupportRestriction(operator_id, uuid(first), hours, reason(third));
      return { completed: "RESTRICT" };
    }
    case "unrestrict":
      if (third) return usage();
      await setSupportRestriction(operator_id, uuid(first), null, reason(second));
      return { completed: "UNRESTRICT" };
    case "prune":
      if (first) return usage();
      return pruneSupportBoardData();
    default:
      return usage();
  }
}

if (require.main === module) {
  run(process.argv.slice(2))
    .then((result) => console.log(JSON.stringify(result)))
    .catch((error: unknown) => {
      console.error(JSON.stringify({ code: error instanceof SupportBoardError ? error.code : "SUPPORT_OPS_FAILED" }));
      process.exitCode = 1;
    })
    .finally(() => sequelize.close());
}
