import { expect, it } from "vitest";
import { uncommittedWarning } from "./uncommitted";

it("warns that the check reads the last commit when files are changed or new", () => {
  const warning = uncommittedWarning(" M course/p1/p1.1.md\n?? notes.md\n");
  expect(warning).toMatch(/^WARNING: 2 changed files are not committed/);
  expect(warning).toMatch(/reads your last commit/);
  expect(warning).toMatch(/course\/p1\/p1.1\.md/);
  expect(warning).toMatch(/commit them, then run the check again/i);
});

it("says nothing when everything is committed", () => {
  expect(uncommittedWarning("")).toBe("");
});
