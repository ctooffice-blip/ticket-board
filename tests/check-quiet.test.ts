import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { expect, it } from "vitest";
import { lines } from "../course/checks/lib/labels";
import { fields } from "../course/checks/lib/note";
import { trainingReport } from "../course/checks/lib/quiet";
import { git } from "../course/checks/lib/repository";
import { notePath } from "../course/checks/registry";

const prediction = "## What I predicted\nI expect another category.";
const complete = fields.map(field => "## " + field + "\n" + (field === "Time" ? "12" :
  field === "What happened" ? "I saw Delivery at https://board.example" : "Three written words")).join("\n\n");
const notice = (page: string) => `Your ${page} note is not finished yet, so these rows do not count yet. They count when every field of your note is filled.`;

function rows(page: string, passes: boolean[]) {
  return passes.map((pass, index) => ({ id: page + "-V" + (index + 1), pass, message: "Check result" }));
}
const unfinishedCounts = rows("P1.2", [false, true, true, true, true, false]);
const finishedCounts = rows("P1.2", [false, true, true, true, true, true]);
const unfinishedOnline = rows("P1.3", [false, false, false, false, false]);
const finishedOnline = rows("P1.3", [true, true, true, true, true]);

it("prints every changed row and one final notice when an unfinished Training fails", () => {
  expect(trainingReport("p1.2", unfinishedCounts, prediction, true)).toEqual({
    lines: [...lines(unfinishedCounts), notice("P1.2")], fails: false,
  });
});

it("counts failing changed rows when the note is finished", () => {
  expect(trainingReport("p1.2", finishedCounts, complete, true)).toEqual({
    lines: lines(finishedCounts), fails: true,
  });
});

it("passes all five changed online rows when the note is finished", () => {
  expect(trainingReport("p1.3", finishedOnline, complete, true)).toEqual({
    lines: lines(finishedOnline), fails: false,
  });
});

it("fails a named Training with an unfinished note and failing rows", () => {
  expect(trainingReport("p1.2", unfinishedCounts, prediction, false)).toEqual({
    lines: lines(unfinishedCounts), fails: true,
  });
});

it.each(["P1.2", "P1.3"])("counts only the finished Training in either order with %s unfinished", unfinished => {
  const countsUnfinished = unfinished === "P1.2";
  const countsRows = countsUnfinished ? unfinishedCounts : finishedCounts;
  const onlineRows = countsUnfinished ? finishedOnline : unfinishedOnline;
  const counts = trainingReport("p1.2", countsRows, countsUnfinished ? prediction : complete, true);
  const online = trainingReport("p1.3", onlineRows, countsUnfinished ? complete : prediction, true);

  const countsLines = lines(countsRows);
  const onlineLines = lines(onlineRows);
  (countsUnfinished ? countsLines : onlineLines).push(notice(unfinished));
  for (const [first, second, expected] of [
    [counts, online, [...countsLines, ...onlineLines]],
    [online, counts, [...onlineLines, ...countsLines]],
  ] as const) {
    expect([...first.lines, ...second.lines]).toEqual(expected);
    expect(first.fails || second.fails).toBe(!countsUnfinished);
  }
});

it("checks an unfinished P1.2 note through the CLI: --changed exits 0 and prints the notice last", ({ onTestFinished }) => {
  const repo = mkdtempSync(join(tmpdir(), "board-quiet-"));
  onTestFinished(() => rmSync(repo, { recursive: true, force: true }));
  function write(path: string, value: string) {
    mkdirSync(join(repo, dirname(path)), { recursive: true });
    writeFileSync(join(repo, path), value);
  }
  function save(message: string) {
    git(repo, "add", ".");
    git(repo, "commit", "-qm", message);
  }
  git(repo, "init", "-qb", "main");
  git(repo, "config", "user.name", "Learner");
  git(repo, "config", "user.email", "learner@example.com");
  git(repo, "config", "commit.gpgsign", "false");
  write("fetch.mjs", 'globalThis.fetch = async () => new Response("Tile desk Delivery");');
  write("config/board.settings.json", '{"name":"Tile desk","categories":[]}');
  write("src/seed/tickets.json", '{"tickets":[]}');
  save("Start");
  write(notePath("p1.2"), prediction);
  save("Hand in P1.2");

  const check = spawnSync(process.execPath, ["--import", import.meta.resolve("tsx"), "--import", "./fetch.mjs",
    resolve("scripts/course/check.ts"), "--changed", "--base", "HEAD^"], { cwd: repo, encoding: "utf8" });
  expect(check.stderr).toBe("");
  expect(check.status).toBe(0);
  const output = check.stdout.trimEnd().split("\n");
  expect(output.some(line => line.startsWith("FAIL P1.2-V6"))).toBe(true);
  expect(output.at(-1)).toBe(notice("P1.2"));
});
