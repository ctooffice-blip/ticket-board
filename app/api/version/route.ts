import { execFileSync } from "node:child_process";
import { ownHead, version } from "../../../src/server/version";

export const dynamic = "force-static";

export function GET() {
  const commit = version(process.env, () => ownHead(process.cwd(), args =>
    execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
  ));
  return Response.json({ commit });
}
