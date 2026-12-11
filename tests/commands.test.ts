import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, expect, it } from "vitest";

const folders: string[] = [];
function copy() {
  const cwd = mkdtempSync(join(tmpdir(), "board-command-"));
  folders.push(cwd);
  mkdirSync(join(cwd, "course"));
  return cwd;
}
afterEach(() => { for (const dir of folders.splice(0)) rmSync(dir, { recursive: true, force: true }); });
function command(cwd: string, script: string, ...args: string[]) {
  return execFileSync(process.execPath, ["--import", import.meta.resolve("tsx"), resolve("scripts/course", script + ".ts"), ...args],
    { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

it("turns tutor mode on and off", () => {
  const cwd = copy();
  for (const mode of ["on", "off"]) {
    command(cwd, "tutor", mode);
    expect(readFileSync(join(cwd, "course/tutor-mode"), "utf8").trim()).toBe(mode);
  }
});

it("previews start-up and then writes the learner name", () => {
  const cwd = copy();
  const learner = join(cwd, "course/learner.json");
  writeFileSync(learner, '{"learner":"template"}');
  command(cwd, "start-up", "--owner", "Board-Owner", "--dry-run");
  expect(JSON.parse(readFileSync(learner, "utf8")).learner).toBe("template");
  command(cwd, "start-up", "--owner", "Board-Owner");
  expect(JSON.parse(readFileSync(learner, "utf8"))).toEqual({ learner: "board-owner" });
});

it("hands in all changes once and leaves ignored files out", () => {
  const cwd = copy();
  const git = (...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
  git("init", "-q", "-b", "main");
  git("config", "user.name", "Example Learner");
  git("config", "user.email", "learner@example.com");
  writeFileSync(join(cwd, ".gitignore"), "*.tmp\n");
  writeFileSync(join(cwd, "scratch.tmp"), "scratch");
  writeFileSync(join(cwd, "course/note.md"), "A prediction");
  const output = command(cwd, "hand-in", "p1.2", "--by-hand");
  expect(output).toContain("This copy is not on GitHub yet. Your work is saved in a commit.");
  expect(output).toContain(git("rev-parse", "--short", "HEAD") + " course/p1/p1.2.md");
  expect(git("log", "-1", "--format=%s")).toBe("Hand in P1.2 (by hand)");
  expect(git("ls-files")).toBe(".gitignore\ncourse/note.md");
  expect(command(cwd, "hand-in", "p1.2").trim()).toBe("Nothing to commit.");
});
