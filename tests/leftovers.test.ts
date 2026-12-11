import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

// A test run that is stopped part-way leaves its temporary folders behind. If they sit in the board's folder,
// `git add -A` (and so `npm run hand-in`) saves them with the learner's work.
function testFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) return [];
    const path = join(dir, entry.name);
    return entry.isDirectory() ? testFiles(path) : /\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

it("every test makes its temporary folders in the system's temporary folder", () => {
  const inBoard = testFiles(".").filter(file =>
    [...readFileSync(file, "utf8").matchAll(/mkdtempSync\(([^)]*)\)/g)].some(([, arg]) => !arg.includes("tmpdir(")));
  expect(inBoard).toEqual([]);
});

it("ignores an interrupted learner settings write", () => {
  expect(spawnSync("git", ["check-ignore", "-q", "course/learner.json.0f2c"]).status).toBe(0);
});
