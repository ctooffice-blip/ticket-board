import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, it } from "vitest";
import { git } from "./repository";

const file = "tests/labels.test.ts";
const name = "labels uses the new words";
const hint = `npm test fails: ${file} > ${name}. It passed before the update: a test that names the old code is part of the fix.`;

function report(root: string, assertions: [string, string][], loadError = false) {
  return { testResults: [{
    name: join(root, file),
    status: loadError || assertions.some(([, status]) => status === "failed") ? "failed" : "passed",
    assertionResults: assertions.map(([fullName, status]) => ({ fullName, status })),
    message: loadError ? "Cannot load module" : "",
  }] };
}

it.each([
  ["names the test that went from green to red", "passed", "failed", hint],
  ["leaves an already red test out of the hint", "failed", "failed", ""],
  ["accepts a test absent at head", "passed", "absent", ""],
  ["reports a file that cannot load after a test passed there", "passed", "load", file],
  ["accepts a new red test", "absent", "failed", ""],
  ["reports a head suite that did not run", "passed", "unavailable", "npm test does not run at head."],
])("%s", async (_title, previous, current, expected) => {
  const { readSuite, suiteProblem } = await import("./suite");
  const assertions = (status: string): [string, string][] => status === "absent" ? [] : [[name, status]];
  const before = readSuite(report("/parent", assertions(previous)), "/parent");
  const head = current === "unavailable" ? null : readSuite(report("/head",
    current === "load" ? [] : assertions(current), current === "load"), "/head");
  const problem = suiteProblem(before, head);
  if (current === "load") expect(problem).toContain(expected);
  else expect(problem).toBe(expected);
});

it("omits a name that both passed and failed at the parent", async () => {
  const { readSuite, suiteProblem } = await import("./suite");
  const before = readSuite(report("/parent", [[name, "passed"], [name, "failed"]]), "/parent");
  const head = readSuite(report("/head", [[name, "failed"]]), "/head");
  expect(suiteProblem(before, head)).toBe("");
});

it("runs only the fixture tests at the requested revision using the board's Vitest", async () => {
  const { runSuite } = await import("./suite");
  const repo = mkdtempSync(join(tmpdir(), "suite-fixture-"));
  try {
    git(repo, "init", "-q");
    mkdirSync(join(repo, "course/checks"), { recursive: true });
    writeFileSync(join(repo, "course/checks/omit.test.ts"), 'throw new Error("should be excluded")');
    writeFileSync(join(repo, "vitest.config.mjs"), 'export default { test: { include: ["**/*.test.ts"] } };');
    const path = join(repo, "example.test.ts");
    writeFileSync(path, 'import { expect, it } from "vitest";\nit("green", () => expect(1).toBe(1));\nit("red", () => expect(1).toBe(2));');
    git(repo, "add", ".");
    git(repo, "-c", "user.name=Fixture", "-c", "user.email=fixture@example.com",
      "-c", "commit.gpgsign=false", "commit", "-qm", "Fixture");
    symlinkSync(resolve("node_modules"), join(repo, "node_modules"), "dir");
    writeFileSync(path, 'throw new Error("uncommitted")');
    const { suite } = await runSuite(repo, "HEAD");
    expect(suite).toEqual({
      passed: [{ file: "example.test.ts", name: "green" }],
      failed: [{ file: "example.test.ts", name: "red" }],
      loadFailures: [],
    });
  } finally { rmSync(repo, { recursive: true, force: true }); }
});
