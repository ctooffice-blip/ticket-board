import { expect, it, vi } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { ownHead, version } from "../src/server/version";

const sha = "abcd".repeat(10);
it("prefers the host commit without invoking git", () => {
  const readGit = vi.fn(() => "a".repeat(40));
  expect(version({ VERCEL_GIT_COMMIT_SHA: sha }, readGit)).toBe(sha);
  expect(readGit).not.toHaveBeenCalled();
});
it("reads the full commit from git", () => {
  expect(version({}, () => sha + "\n")).toBe(sha);
});
it("returns unknown when no commit is available", () => {
  expect(version({}, () => "")).toBe("unknown");
});
it("returns unknown when git throws", () => {
  expect(version({}, () => { throw new Error("git unavailable"); })).toBe("unknown");
});

it("returns the commit for the board's own repository", ({ onTestFinished }) => {
  const root = mkdtempSync(join(tmpdir(), "version-test-"));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const alias = join(root, "alias");
  symlinkSync(root, alias);
  const run = vi.fn(() => root + "\n" + sha + "\n");
  expect(ownHead(alias, run)).toBe(sha);
  expect(run).toHaveBeenCalledExactlyOnceWith(["rev-parse", "--show-toplevel", "HEAD"]);
});

it("ignores the outer repository's commit", ({ onTestFinished }) => {
  const root = mkdtempSync(join(tmpdir(), "version-test-"));
  onTestFinished(() => rmSync(root, { recursive: true, force: true }));
  const board = join(root, "board");
  mkdirSync(board);
  expect(ownHead(board, () => root + "\n" + sha + "\n")).toBe("");
});

it("returns an empty commit when the git runner throws", () => {
  expect(ownHead(process.cwd(), () => { throw new Error("no git"); })).toBe("");
});
