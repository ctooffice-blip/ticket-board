import { revision, snapshot } from "./lib/repository";
import { withTree } from "./lib/worktree";
import { run } from "./lib/run";
import { result } from "./lib/result";

export async function checkCopy(repo: string) {
  const main = revision(repo, "main");
  let learner: unknown;
  try { learner = JSON.parse(snapshot(repo, main).read("course/learner.json")).learner; }
  catch { /* The learner row explains how to set up the copy. */ }
  const valid = typeof learner === "string" && /^[a-z0-9][a-z0-9-]{0,38}$/.test(learner)
    && !["template", "local-learner"].includes(learner);
  let ok: boolean;
  if (process.env.GITHUB_ACTIONS === "true") {
    const latest = await run(repo, "gh", ["run", "list", "--workflow", "board-starts.yml", "--branch", "main",
      "--limit", "1", "--json", "conclusion", "--jq", ".[0].conclusion"]);
    ok = latest.ok && latest.output.trim() === "success";
  } else {
    ok = await withTree({ repo }, main, async tree => (await run(tree, "npm", ["run", "smoke"])).ok, "copy");
  }
  return [
    result("P1.0-V1", ok ? "" : "Run npm run smoke and read the first error it prints."),
    result("P1.0-V2", valid ? "" : "The start-up step did not run, so run npx tsx scripts/course/start-up.ts --owner <your account name> and commit the change."),
  ];
}
