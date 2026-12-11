import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { renderBoard } from "../../scripts/serve-board";
import { fields } from "./lib/note";
import { git } from "./lib/repository";
import { withTree } from "./lib/worktree";

vi.mock("./lib/worktree", () => ({ withTree: vi.fn() }));
vi.mock("../../scripts/serve-board", async original => ({
  ...await original<typeof import("../../scripts/serve-board")>(), renderBoard: vi.fn(),
}));
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

const guidance = "Ask your assistant to show each ticket's status in the ticket's words, on the board and on its page.";
const customGuidance = "Add your words where the code decides a status's words.";

it.each([
  ["accepts status words shown once per column and on each ticket page", "on_hold", 0, "columns"],
  ["reports missing board words for the first affected ticket", "on_hold", 2, "board", `The board does not show "Received", the status of ticket T-0. ${guidance}`],
  ["reports missing words on a ticket page", "on_hold", 2, "page", `Ticket T-1's page does not show "Received". ${guidance}`],
  ["rejects \"Resolved\" for \"Solved\" on the board and the page", "on_hold", 2, "old-label", `The board does not show "Solved", the status of ticket T-1. ${guidance}`],
  ["rejects \"Resolved\" for \"Solved\" on a ticket page", "on_hold", 2, "old-label-page", `Ticket T-1's page does not show "Solved". ${guidance}`],
  ["reports a ticket page that did not open", "on_hold", 2, "unopened", "Ticket T-1's page did not open."],
  ["reports missing learner words on T-990's page", "on_hold", 5, "custom-page", `Your ticket T-990's page does not show "Paused for now". ${customGuidance}`],
  ["reports missing learner words on the board", "on_hold", 5, "custom-board", `The board does not show "Paused for now" for your status. ${customGuidance}`],
  ["checks all seven rows in one checkout", "on_hold", 0],
  ["rejects a late prediction", "on_hold", 3],
  ["rejects a code from the table", "closed", 5],
  ["reserves waiting_for_part", "waiting_for_part", 5],
  ["detects a ticket left changed", "on_hold", 6],
  ["rejects a late prediction when the status commit also changes code", "on_hold", 3, "status-code-change"],
] as const)("%s", async (_name, code, failingRow, ...extra) => {
  const [scenario, message] = extra;
  const statusTouchesCode = scenario === "status-code-change";
  const { checkStatusWords } = await import("./p2-2");
  const dir = mkdtempSync(join(tmpdir(), "p22-"));
  const write = (file: string, value: string) => writeFileSync(join(dir, file), value);
  const save = (message: string) => {
    git(dir, "add", ".");
    git(dir, "-c", "user.name=Learner", "-c", "user.email=learner@example.com", "-c", "commit.gpgsign=false", "commit", "-qm", message);
  };
  try {
    for (const folder of ["course/p2", "src/seed", "app/detail/[id]"]) mkdirSync(join(dir, folder), { recursive: true });
    git(dir, "init", "-q");
    const tickets = ["First", "Second"].map((subject, i) => ({ id: "T-" + i, status: (scenario === "old-label" || scenario === "old-label-page") && i === 1 ? "resolved" : "new", subject }));
    const seed = "src/seed/tickets.json";
    const statuses = ["new", "open", "resolved"];
    write(seed, JSON.stringify({ tickets, statuses }));
    save("Start the board");
    const predict = () => {
      write("course/p2/p2.2.md", fields.map(f => "## " + f + "\n" + (({
        "What happened": "I read app/words.ts:1 today",
        "What I changed by hand": 'I added `' + code + '` "Paused for now"',
        Time: "5",
      } as Record<string, string>)[f] ?? "Three predicted ticket labels")).join("\n\n"));
      save("Predict the words");
    };
    if (failingRow !== 3) predict();
    write("app/detail/[id]/page.tsx", 'import "../../words"');
    write("app/words.ts", 'export const words = ["Received","Done","Being worked on"];');
    save("Show status words");
    if (failingRow === 3) predict();
    if (failingRow === 6) tickets[0].subject = "Still changed";
    write(seed, JSON.stringify({ tickets, statuses: [...statuses, code] }));
    if (statusTouchesCode) write("app/words.ts", 'export const words = ["Received","Done","Being worked on","Paused for now"];');
    save("Add my status");
    vi.mocked(withTree).mockImplementation(async (_ctx, _ref, visit) => visit(dir, dir));
    const current = () => JSON.parse(readFileSync(join(dir, seed), "utf8")).tickets as typeof tickets;
    const words = (status: string, page = false) => status === "new" ? "RECEIVED"
      : status === "resolved" ? (scenario === "old-label-page" && !page ? "Solved" : "Resolved") : "Paused for now";
    const home = () => {
      const list = current();
      if (!scenario || statusTouchesCode) {
        return list.map(t => '<article><a href="/detail/' + t.id + '">' + t.subject + '</a><p>' + words(t.status) + '</p></article>').join("");
      }
      const groups = Map.groupBy(list, ticket => ticket.status);
      return Array.from(groups, ([status, group]) => {
        const hidden = (scenario === "board" && status === "new") || (scenario === "custom-board" && status === code);
        const heading = hidden ? "" : words(status) + " (" + group.length + ")";
        const links = group.map(t => '<li><a href="/detail/' + t.id + '">' + t.subject + '</a></li>');
        return '<section><h2>' + heading + '</h2><ul>' + links.join("") + '</ul></section>';
      }).join("");
    };
    vi.stubGlobal("fetch", async (url: string) => {
      const t = current().find(t => url.endsWith("/" + t.id));
      if (!t) return new Response(home());
      if (scenario === "unopened" && t.id === "T-1") return new Response("", { status: 404 });
      const hidden = (scenario === "page" && t.id === "T-1") || (scenario === "custom-page" && t.id === "T-990");
      return new Response(t.subject + " " + (hidden ? "" : words(t.status, true)));
    });
    vi.mocked(renderBoard).mockImplementation(async (_dir, _mode, visit) => ({
      status: 200, html: home(), visited: await visit?.("http://board.test"),
    }));
    const rows = await checkStatusWords(dir, "HEAD");
    if (message) expect(rows[failingRow - 1].message).toBe(message);
    expect(rows.map(r => [r.id, r.pass])).toEqual(
      Array.from({ length: 7 }, (_, i) => ["P2.2-V" + (i + 1), i + 1 !== failingRow]));
    expect(withTree).toHaveBeenCalledTimes(1);
    expect(renderBoard).toHaveBeenCalledTimes(failingRow === 5 && !scenario ? 1 : 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
