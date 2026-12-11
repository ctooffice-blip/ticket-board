import { existsSync, readFileSync, realpathSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { revision } from "./repository";
import { run } from "./run";
import { withTree } from "./worktree";

type Test = { file: string; name: string };
type Suite = { passed: Test[]; failed: Test[]; loadFailures: string[] };
type SuiteRun = { suite: Suite; reason?: never } | { suite: null; reason: string };

export function readSuite(json: unknown, root: string): Suite | null {
  if (!json || typeof json !== "object" || !("testResults" in json) || !Array.isArray(json.testResults)) return null;
  if (!json.testResults.length && "success" in json && json.success === false) return null;
  const suite: Suite = { passed: [], failed: [], loadFailures: [] };
  for (const result of json.testResults) {
    if (!result || typeof result.name !== "string" || !Array.isArray(result.assertionResults)) return null;
    const file = relative(root, resolve(root, result.name));
    if (result.status === "failed" && !result.assertionResults.length) suite.loadFailures.push(file);
    for (const test of result.assertionResults) {
      if (!test || typeof test.fullName !== "string" || typeof test.status !== "string") return null;
      const entry = { file, name: test.fullName };
      if (test.status === "passed") suite.passed.push(entry);
      if (test.status === "failed") suite.failed.push(entry);
    }
  }
  return suite;
}

const testName = (test: Test) => `${test.file} > ${test.name}`;

export function redTests(head: Suite) {
  return [...head.failed.map(testName), ...head.loadFailures];
}

export function suiteProblem(before: Suite | null, head: Suite | null) {
  if (!head) return "npm test does not run at head.";
  if (!before) return "";
  const regressions = head.failed.filter(test => {
    const matches = (old: Test) => old.file === test.file && old.name === test.name;
    return before.passed.some(matches) && !before.failed.some(matches);
  });
  const messages = regressions.map(test =>
    `npm test fails: ${testName(test)}. It passed before the update: a test that names the old code is part of the fix.`);
  for (const file of head.loadFailures) {
    if (before.passed.some(test => test.file === file))
      messages.push(`npm test fails: ${file} could not load. It had a passing test before the update.`);
  }
  return messages.join(" ");
}

export async function runSuite(repo: string, ref: string, timeout?: number): Promise<SuiteRun> {
  try {
    return await withTree({ repo }, ref, async (tree, temp): Promise<SuiteRun> => {
      const report = join(temp, "suite.json");
      if (!existsSync(join(tree, "node_modules/.bin/vitest"))) return { suite: null, reason: "Vitest unavailable" };
      const finished = await run(tree, "npx", ["--offline", "--no", "vitest", "run", "--exclude",
        "course/checks/**", "--reporter=json", "--outputFile=" + report], timeout);
      if (finished.timedOut) return { suite: null, reason: "time limit" };
      // Failed assertions also produce a report, with a nonzero process exit.
      const suite = readSuite(JSON.parse(readFileSync(report, "utf8")), realpathSync(tree));
      return suite ? { suite } : { suite: null, reason: "no JSON report" };
    });
  } catch {
    try { revision(repo, ref); } catch { return { suite: null, reason: "no parent" }; }
    return { suite: null, reason: "no JSON report" };
  }
}
