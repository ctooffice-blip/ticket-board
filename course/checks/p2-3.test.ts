import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { renderBoard } from "../../scripts/serve-board";
import { line, lines } from "./lib/labels";
import { fields } from "./lib/note";
import { git } from "./lib/repository";
import { withTree } from "./lib/worktree";

vi.mock("./lib/worktree", () => ({ withTree: vi.fn() }));
vi.mock("../../scripts/serve-board", async original => ({
  ...await original<typeof import("../../scripts/serve-board")>(), renderBoard: vi.fn(),
}));
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

const cases = [
  ["passes all seven rows after two separate fixes", "fixed", []],
  ["reports the missing update", "absent", [1, 4, 5]],
  ["rejects fixes included in the update itself", "early", [4]],
  ["rejects both fixes saved in one learner commit", "together", [4]],
  ["counts separate fixes made with the same learner email as the update", "same-email", []],
  ["rejects combined fixes even with the same learner email as the update", "same-email-together", [4]],
  ["counts a support-lead@example.com fix that adds no update record", "author", []],
  ["skips a later commit that adds another file under course/updates/", "later-update", [4]],
  ["counts a learner fix that edits an existing file under course/updates/", "edit-with-fix", []],
  ["reports the broken seed without losing the other rows", "broken", [2, 3, 4]],
  ["rejects a note naming the wrong seed line", "seed-line", [5]],
  ["rejects a code line without the new status", "code-line", [5]],
  ["accepts the words when the ticket data was changed back", "restored", []],
  ["uses the recipe from the update commit", "edited-record", []],
  ["reports missing words on the renamed ticket page", "page", [3]],
  ["reports an unfinished note", "note", [6]],
  ["counts the code fix with the test moved to the new code", "moved", []],
  ["accepts both codes with the old test left in place", "both-codes", []],
  ["names the test left red by the fix and omits the earlier failure", "red", [7]],
  ["passes V7 and prints a note after the rows when the parent times out", "timeout", []],
  ["passes V7 when the only red test already failed before the update", "already-red", []],
  ["counts the separate fixes when a third learner commit repairs the test", "third", []],
  ["rejects a combined fix followed by a test-only commit", "test-only", [4]],
] as const;

const seed = "src/seed/tickets.json";
const testFile = "tests/labels.test.ts";
const label = "Being worked on";

function fixtureHistory(scenario: typeof cases[number][1]) {
  const history: string[] = [];
  const edits = new Map<string, string>();
  const write = (file: string, value: string) => edits.set(file, value);
  const save = (message: string, lead = false) => {
    const author = lead ? "Support lead <support-lead@example.com>" : "Learner <learner@example.com>";
    history.push(`commit refs/heads/${scenario}`, `committer ${author} 1000000000 +0000`, `data ${Buffer.byteLength(message)}`, message);
    for (const [file, value] of edits) history.push(`M 100644 inline ${file}`, `data ${Buffer.byteLength(value)}`, value);
    history.push("");
    edits.clear();
  };
  const path = "course/updates/p2.3.json";
  const code = "app/status.ts";
  const original = '{ "statuses":["open","on_hold"], "tickets":[\n{"id":"T-1",\n"subject":"Parcel",\n"status":"open"},\n{"id":"T-2","subject":"Box","status":"on_hold"}]}';
  const renamed = original.replaceAll('"open"', '"in_progress"');
  const broken = renamed.replace('"Parcel",', '"Parcel"');
  const statusFunction = (condition: string) =>
    `export const words = (code: string) => ${condition}\n  ? "Being worked on" : code;`;
  const source = statusFunction('code === "in_progress"');
  const testSource = (status: string) => [
    'import { expect, it } from "vitest";',
    'import { words } from "../app/status";',
    `it("uses the right words", () => expect(words("${status}")).toBe("Being worked on"));`,
  ].join("\n");
  write(code, statusFunction('code === "open"'));
  write(testFile, testSource("open"));
  write(seed, original);
  write("course/p2/p2.2.md", '## What I changed by hand\n\nI added `on_hold` "On hold"');
  save("Start");
  if (scenario !== "absent") {
    write(path, JSON.stringify({ page: "p2.3", message: "Change codes", faultLine: 3,
      steps: [{ renameStatus: { from: "open", to: "in_progress" } }, { dropCommaAfter: { ticket: "T-1", field: "subject" } }] }));
    write(seed, scenario === "early" ? renamed : broken);
    if (scenario === "early") write(code, source);
    save("Change codes", !["same-email", "same-email-together", "edit-with-fix"].includes(scenario));
  }
  if (scenario !== "early" && scenario !== "absent") {
    if (scenario !== "broken") {
      write(seed, scenario === "restored" ? original : renamed);
      if (!["together", "same-email-together", "test-only"].includes(scenario)) save("Let the board read tickets");
    }
    write(code, scenario === "both-codes" ? statusFunction('code === "open" || code === "in_progress"') : source);
    if (scenario === "moved") write(testFile, testSource("in_progress"));
    if (scenario === "later-update") write("course/updates/p2.4.json", "{}");
    if (scenario === "edit-with-fix") write(path, "{}");
    save("Show the right words", scenario === "author");
    if (scenario === "third" || scenario === "test-only") {
      write(testFile, testSource("in_progress"));
      if (scenario === "test-only") {
        write("tests/expected.ts", 'export const status = "in_progress";');
        write("app/status.test.ts", "// Status tests");
        write("app/status.test.tsx", "// Page tests");
      }
      save("Check the new code");
    }
  }
  if (scenario === "edited-record") write(path, "{}");
  const refs = [seed + (scenario === "seed-line" ? ":1" : ":4"), code + (scenario === "code-line" ? ":2" : ":1")];
  write("course/p2/p2.3.md", fields.map(field => "## " + field + "\n\n" +
    (field === "What happened" ? "I fixed " + refs.join(" and ") : field === "Time" ? (scenario === "note" ? "" : "10") : "My two reports")).join("\n\n"));
  save("Describe the fixes");
  return history.join("\n") + "\n";
}

// Each case has its own branch. Load all the histories in a single Git process.
let dir: string;
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "board-reports-"));
  git(dir, "init", "-q");
  const input = cases.map(([, scenario]) => fixtureHistory(scenario)).join("");
  execFileSync("git", ["-C", dir, "fast-import", "--quiet"], { input });
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

it.each(cases)("%s", async (_name, scenario, failed) => {
  const { checkWhenItBreaks } = await import("./p2-3");
  const head = "refs/heads/" + scenario;
  const home = '<a href="/detail/T-1">Parcel</a> ' + label + ' <a href="/detail/T-2">Box</a> On hold';
  vi.mocked(withTree).mockImplementation(async (_ctx, _ref, visit) => visit(dir, dir));
  vi.stubGlobal("fetch", async (url: string) => new Response(
    url.endsWith("T-1") ? "Parcel " + (scenario === "page" ? "Open" : label) : url.endsWith("T-2") ? "Box On hold" : home));
  vi.mocked(renderBoard).mockImplementation(async (_dir, _mode, visit) => {
    if (scenario === "broken") throw new Error("The board build failed.");
    return { status: 200, html: home, visited: await visit?.("http://board.test") };
  });
  const words = { file: testFile, name: "uses the right words" };
  const earlier = { file: testFile, name: "another failure" };
  const red = scenario === "red" || scenario === "timeout";
  const runSuite = vi.fn(async (_repo: string, ref: string, timeout?: number) => {
    if (ref !== head) {
      expect(git(dir, "show", "-s", "--format=%s", ref).trim()).toBe("Start");
      expect(timeout).toBe(180_000);
      if (scenario === "timeout") return { suite: null, reason: "time limit" };
      return { suite: { passed: [words], failed: [earlier], loadFailures: [] } };
    }
    const failed = red ? [earlier, words] : scenario === "already-red" ? [earlier] : [];
    return { suite: { passed: red ? [] : [words], failed, loadFailures: [] } };
  });
  const rows = await checkWhenItBreaks(dir, head, runSuite);
  expect(rows.map(row => [row.id, row.pass])).toEqual(Array.from({ length: 7 }, (_v, i) =>
    ["P2.3-V" + (i + 1), !(failed as readonly number[]).includes(i + 1)]));
  expect(runSuite.mock.calls[0]).toEqual([dir, head]);
  expect(runSuite).toHaveBeenCalledTimes(red || scenario === "already-red" ? 2 : 1);
  if (scenario === "red") expect(rows[6].message).toBe(
    `npm test fails: ${testFile} > ${words.name}. It passed before the update: a test that names the old code is part of the fix.`);
  if (scenario === "timeout") {
    const printed = lines([...rows, rows[0]]);
    expect(printed.slice(-3)).toEqual([
      "PASS P2.3-V7 (tests that passed before the update still pass)",
      line(rows[0]),
      `This check could not run the tests from before the update (time limit), so it cannot tell whether these were green then: ${testFile} > ${earlier.name}, ${testFile} > ${words.name}`,
    ]);
  }
  if (scenario === "absent") expect(rows[0].message).toBe("Bring the update in with npm run get-update -- p2.3.");
  if (scenario === "page") expect(rows[2].message).toBe(`Ticket T-1's page does not show "${label}". Follow the ticket through the function that decides the words, and fix it there by hand.`);
  expect(renderBoard).toHaveBeenCalledTimes(1);
});
