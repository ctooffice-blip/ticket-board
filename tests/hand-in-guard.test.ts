import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { predictionMissing } from "../scripts/course/hand-in-guard";

type Page = "p1.1" | "p1.2";
const repos: string[] = [];
afterEach(() => {
  for (const repo of repos.splice(0)) rmSync(repo, { recursive: true, force: true });
});

const refusal = (page: Page) => `Write your request and your prediction in course/p1/${page}.md, on a new line under each grey comment line, then hand in again.`;
const request = "Group the tickets by status.";
const prediction = "I expect one group per status.";
function note(asked = "", predicted = "", hint = "Write here") {
  return `## What I asked for\n<!-- ${hint} -->\n${asked}\n\n## What I predicted\n<!-- ${hint} -->\n${predicted}\n`;
}
const incomplete = [
  ["empty fields", note()],
  ["answers inside comments", note("", "", "I wrote my answer here.")],
  ["only a request", note(request)],
] as const;

const env = { ...process.env, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", GIT_ALLOW_PROTOCOL: "file" };
function gitIn(cwd: string, ...args: string[]) {
  return execFileSync("git", args, { cwd, env, encoding: "utf8", stdio: "pipe" });
}

let starter: string;
beforeAll(() => {
  starter = mkdtempSync(join(tmpdir(), "hand-in-starter-"));
  const git = (...args: string[]) => gitIn(starter, ...args);
  git("init", "-qb", "main");
  git("config", "user.name", "Learner");
  git("config", "user.email", "learner@example.com");
  mkdirSync(join(starter, "course/p1"), { recursive: true });
  mkdirSync(join(starter, "app"));
  writeFileSync(join(starter, "app/page.tsx"), "export default function Page() { return 'Board'; }\n");
  for (const page of ["p1.1", "p1.2"]) writeFileSync(join(starter, `course/p1/${page}.md`), note());
  writeFileSync(join(starter, "course/learner.json"), '{"learner":"template"}\n');
  git("add", "-A");
  git("commit", "-qm", "Starter");
  writeFileSync(join(starter, "course/learner.json"), '{"learner":"example-owner"}\n');
  git("commit", "-qam", "Set learner");
});
afterAll(() => rmSync(starter, { recursive: true, force: true }));

function fixture(page: Page) {
  const repo = mkdtempSync(join(tmpdir(), "hand-in-guard-"));
  repos.push(repo);
  cpSync(starter, repo, { recursive: true });
  const git = (...args: string[]) => gitIn(repo, ...args);
  const path = `course/p1/${page}.md`;
  const write = (value: string) => writeFileSync(join(repo, path), value);
  function save(subject: string) {
    git("add", "-A");
    git("commit", "--allow-empty", "-qm", subject);
  }
  function changeCode() {
    writeFileSync(join(repo, "app/page.tsx"), "export default function Page() { return null; }\n");
    save("Change the board");
  }
  function run() {
    return spawnSync(process.execPath, ["--import", import.meta.resolve("tsx"), resolve("scripts/course/hand-in.ts"), page],
      { cwd: repo, env, encoding: "utf8" });
  }
  function snapshot() {
    return { head: git("rev-parse", "HEAD"), index: git("ls-files", "--stage"), status: git("status", "--porcelain"),
      working: readFileSync(join(repo, path), "utf8") };
  }
  return { repo, path, write, git, save, changeCode, run, snapshot };
}

describe("predictionMissing", () => {
  it.each([...incomplete, ["only a prediction", note("", prediction)] as const])("refuses a first P1.1 with %s", (_, value) => {
    const f = fixture("p1.1");
    f.write(value);
    expect(predictionMissing(f.repo, "p1.1")).toBe(refusal("p1.1"));
  });

  it("allows a filled P1.1 and later allows empty fields after code", () => {
    const f = fixture("p1.1");
    f.write(note(request, prediction));
    expect(predictionMissing(f.repo, "p1.1")).toBe("");
    f.changeCode();
    f.write(note());
    expect(predictionMissing(f.repo, "p1.1")).toBe("");
  });

  it.each(["", " (by hand)"])("allows repeat hand-ins after either page was handed in%s", suffix => {
    const f = fixture("p1.1");
    f.save("Hand in P1.1" + suffix);
    expect(predictionMissing(f.repo, "p1.1")).toBe("");
    expect(predictionMissing(f.repo, "p1.2")).toBe(refusal("p1.2"));
    f.save("Hand in P1.2" + suffix);
    expect(predictionMissing(f.repo, "p1.2")).toBe("");
  });

  it("checks P1.2 only between the last P1.1 hand-in and subsequent code", () => {
    const f = fixture("p1.2");
    f.write(note(request));
    expect(predictionMissing(f.repo, "p1.2")).toBe("");
    f.save("Hand in P1.1");
    f.changeCode();
    expect(predictionMissing(f.repo, "p1.2")).toBe("");
    f.save("Hand in P1.1 (by hand)");
    expect(predictionMissing(f.repo, "p1.2")).toBe(refusal("p1.2"));
    f.write(note(request, prediction));
    expect(predictionMissing(f.repo, "p1.2")).toBe("");
  });
});

describe("P1.1 hand-in command", () => {
  it.each(incomplete)("preserves HEAD, the index and the working note for %s", (_, value) => {
    const f = fixture("p1.1");
    f.write(note(request, prediction));
    f.git("add", "--", f.path);
    f.write(value);
    const before = f.snapshot();
    const result = f.run();
    expect(result.stderr.trimEnd()).toBe(refusal("p1.1"));
    expect(result.stdout).toBe("");
    expect(result.status).toBe(1);
    expect(f.snapshot()).toEqual(before);
  });

  it.each(["filled first note", "empty repeat note"])("commits the %s", scenario => {
    const f = fixture("p1.1");
    const repeat = scenario === "empty repeat note";
    if (repeat) f.save("Hand in P1.1");
    const parent = f.git("rev-parse", "HEAD");
    const value = repeat ? note("", "", "Add an answer") : note(request, prediction);
    f.write(value);
    const result = f.run();
    expect(result.status, result.stderr).toBe(0);
    expect(f.git("rev-parse", "HEAD^")).toBe(parent);
    expect(f.git("log", "-1", "--format=%s").trim()).toBe("Hand in P1.1");
    expect(f.git("show", "HEAD:" + f.path)).toBe(value);
    expect(f.git("status", "--porcelain")).toBe("");
  });
});
