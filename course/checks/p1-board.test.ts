import { writeFile } from "node:fs/promises";
import { beforeEach, expect, it, vi } from "vitest";
import { dayOne } from "./lib/fixtures/day-one";
import { renderBoard } from "../../scripts/serve-board";
import { withTree } from "./lib/worktree";
import { checkFirstBoard, inspectBoard } from "./p1-board";

vi.mock("../../scripts/serve-board", () => ({ renderBoard: vi.fn() }));
vi.mock("./lib/commits", () => ({ commits: () => [] }));
const { data } = dayOne();
const ticket = data.tickets[0];
const settings = { name: "Board", categories: [ticket.category, "Delivery"] };
let statuses: string[];
vi.mock("./lib/repository", () => ({
  snapshot: () => ({
    read(path: string) {
      if (path === "src/seed/tickets.json") return JSON.stringify({ ...data, statuses, tickets: [ticket] });
      if (path === "config/board.settings.json") return JSON.stringify(settings);
      return "";
    },
  }),
}));
vi.mock("./lib/worktree", () => ({ withTree: vi.fn() }));
vi.mock("node:fs/promises", () => ({ writeFile: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
  statuses = [ticket.status, "closed"];
  vi.mocked(withTree).mockImplementation((_ctx, _ref, inspect) => inspect("tree", "temp"));
});

const inspect = () => inspectBoard(".", "HEAD", "HEAD", { emptyColumn: true });

it.each([true, false])("changes the settings in the second build (empty status: %s)", async empty => {
  if (!empty) statuses = [ticket.status];
  const firstText = settings.categories.join(" ");
  vi.mocked(renderBoard).mockResolvedValueOnce({ status: 200, html: firstText + (empty ? " Empty" : "") })
    .mockImplementationOnce(async () => {
      expect(writeFile).toHaveBeenCalledWith("tree/config/board.settings.json",
        JSON.stringify({ ...settings, categories: [...settings.categories, "Vellumtide"] }));
      const seedWrite = vi.mocked(writeFile).mock.calls.find(([path]) => path === "tree/src/seed/tickets.json");
      if (empty) {
        const filled = JSON.parse(String(seedWrite?.[1]));
        expect(filled.tickets.map((t: typeof ticket) => t.category)).toEqual(Array(3).fill(ticket.category));
      } else {
        expect(seedWrite).toBeUndefined();
      }
      return { status: 200, html: firstText + " Vellumtide" };
    });
  const rows = checkFirstBoard(await inspect());
  expect(renderBoard).toHaveBeenCalledTimes(2);
  for (const id of ["P1.1-V7", "P1.1-V8"]) expect(rows.find(row => row.id === id)?.pass).toBe(true);
});

it("reports the first build failure for both checks", async () => {
  vi.mocked(renderBoard).mockRejectedValueOnce(new Error("Build failed"));
  const rows = checkFirstBoard(await inspect());
  expect(renderBoard).toHaveBeenCalledTimes(1);
  for (const id of ["P1.1-V7", "P1.1-V8"]) {
    expect(rows.find(row => row.id === id)?.message).toBe(rows[0].message);
  }
});

it("reports the same message for both checks when only the second build fails", async () => {
  vi.mocked(renderBoard).mockResolvedValueOnce({ status: 200, html: "<h1>Board</h1>" })
    .mockRejectedValueOnce(new Error("Build failed"));
  const rows = checkFirstBoard(await inspect());
  expect(renderBoard).toHaveBeenCalledTimes(2);
  for (const id of ["P1.1-V7", "P1.1-V8"]) {
    expect(rows.find(row => row.id === id)?.message).toBe(
      "Your board stopped when the empty column got tickets or the categories changed. Ask your assistant to make the board work with any tickets and categories.",
    );
  }
});
