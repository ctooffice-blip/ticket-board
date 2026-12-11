import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import { fields } from "./lib/note";
import { git } from "./lib/repository";
import { withTree } from "./lib/worktree";
import { renderBoard } from "../../scripts/serve-board";

vi.mock("./lib/worktree", () => ({ withTree: vi.fn() }));
vi.mock("../../scripts/serve-board", async importOriginal => ({
  ...await importOriginal<typeof import("../../scripts/serve-board")>(), renderBoard: vi.fn(),
}));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const invalid = "Name a line in the ticket page or in a file it uses: the line that works out how long the ticket has been open.";
const unstable = "The ticket pages change even when no date changes. Show how long a ticket has been open in days.";
const route = "app/detail/[id]/page.tsx";

async function setup(reference: string, drift = 0, late = false) {
  const { checkTicketPages } = await import("./p2-1");
  const dir = mkdtempSync(join(tmpdir(), "p21-"));
  try {
    for (const folder of ["course/p2", "src/seed", "app/detail/[id]"]) mkdirSync(join(dir, folder), { recursive: true });
    git(dir, "init", "-q");
    const save = (message: string) => {
      git(dir, "add", ".");
      git(dir, "-c", "user.name=Learner", "-c", "user.email=learner@example.com", "-c", "commit.gpgsign=false", "commit", "-qm", message);
    };
    const tickets = ["First", "Second"].map((subject, i) => ({ id: "T-" + i, subject, opened: "2026-03-01T00:00:00Z" }));
    const seed = JSON.stringify({ tickets }, null, 2);
    const seedPath = join(dir, "src/seed/tickets.json");
    writeFileSync(seedPath, seed);
    const line = seed.split("\n").findIndex(s => s.includes('"First"')) + 1;
    const values = fields.map(f => "## " + f + "\n" + (f === "Time" ? "5" :
      f === "What happened" ? "I found these values `src/seed/tickets.json:" + line + "` `" + reference + "`" : "My ticket page prediction"));
    const predict = () => {
      writeFileSync(join(dir, "course/p2/p2.1.md"), values.join("\n\n"));
      save("Predict the page");
    };
    if (!late) predict();
    writeFileSync(join(dir, route), 'import "@/age";\n');
    writeFileSync(join(dir, "tsconfig.json"), JSON.stringify({ compilerOptions: { paths: { "@/*": ["./app/*"] } } }));
    writeFileSync(join(dir, "app/layout.tsx"), "export default 1;");
    const label = (value: string) => writeFileSync(join(dir, "app/age.ts"), 'const label = "' + value + '";\n   \n');
    label("Age");
    save("Show ticket age");
    if (late) predict();
    label("Days open");
    save("Explain the unit");
    let builds = 0;
    vi.mocked(withTree).mockImplementation(async (_ctx, _ref, inspect) => inspect(dir, dir));
    const page = { status: 200, html: tickets.map(t => '<a href="/detail/' + t.id + '">' + t.subject + '</a>').join("") };
    vi.mocked(renderBoard).mockImplementation(async (_cwd, _mode, visit) => {
      builds++;
      return { ...page, visited: await visit?.("http://board.test") };
    });
    vi.stubGlobal("fetch", async (url: string) => {
      if (String(url) === "http://board.test/") return new Response(page.html);
      const current: typeof tickets = JSON.parse(readFileSync(seedPath, "utf8")).tickets;
      const t = current.find(t => String(url).endsWith("/" + t.id));
      if (!t) return new Response("", { status: 404 });
      const hour = t.id === "T-1" ? Math.min(drift, Math.floor(builds / 2)) : 0;
      const labelText = readFileSync(join(dir, "app/age.ts"), "utf8").match(/"([^"]+)"/)?.[1];
      return new Response([t.subject, labelText, t.opened, hour].join(" "));
    });
    const check = () => checkTicketPages(dir, "HEAD").finally(() => writeFileSync(seedPath, seed));
    return { check, label, save, dir };
  } catch (error) {
    rmSync(dir, { recursive: true, force: true });
    throw error;
  }
}

it.each([
  ["checks all eight rows across two renders in one checkout", route + ":1", 0, "", 2],
  ["accepts a line imported by the ticket page", "app/age.ts:1", 0, "", 2],
  ["rejects a line in the unrelated layout", "app/layout.tsx:1", 0, invalid, 1],
  ["rejects a blank imported line", "app/age.ts:2", 0, invalid, 1],
  ["accepts a stable control on the second pair", route + ":1", 1, "", 4],
  ["rejects a control that changes in both pairs", route + ":1", 2, unstable, 4],
] as const)("%s", async (_name, ref, drift, age, builds) => {
  const { dir, check } = await setup(ref, drift);
  try {
    expect((await check()).map(r => [r.id, r.message])).toEqual(
      Array.from({ length: 8 }, (_, i) => ["P2.1-V" + (i + 1), i === 4 ? age : ""]));
    expect(withTree).toHaveBeenCalledTimes(1);
    expect(renderBoard).toHaveBeenCalledTimes(builds);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

it("requires a second code commit after a late prediction for the label to pass", async () => {
  const { dir, check, label, save } = await setup(route + ":1", 0, true);
  try {
    const rows = await check();
    expect(rows[2].message).toBe("");
    expect(rows[6].message).toBe("Save and send the label change after the commit that builds the ticket pages.");
    label("Elapsed days");
    save("Clarify elapsed time");
    expect((await check())[6].message).toBe("");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
