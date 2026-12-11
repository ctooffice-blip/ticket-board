import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fields } from "./lib/note";
import { git } from "./lib/repository";
import { checkOnline } from "./p1-3";

const live = "https://board.example.com/tickets";
const used = ["Question", "Request"];
const notePath = "course/p1/p1.3.md";
let repo: string;
let base: string;

function write(path: string, value: string) {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), value);
}
function save(message: string) {
  git(repo, "add", ".");
  git(repo, "commit", "-qm", message);
}
function settings(categories: string[]) {
  write("config/board.settings.json", JSON.stringify({ name: "Tile desk", categories }));
}
function predict() {
  write(notePath, "## What I predicted\nThe board will show Delivery.");
  save("Predict the change");
}
function finish(link = live) {
  write(notePath, fields.map(f => "## " + f + "\n" + (f === "Time" ? "10" :
    f === "What happened" ? "I saw the board " + link : "My own board notes")).join("\n\n"));
  save("Describe the result");
}
beforeEach(() => {
  repo = mkdtempSync(join(tmpdir(), "p13-test-"));
  git(repo, "init", "-q");
  git(repo, "config", "user.name", "Learner");
  git(repo, "config", "user.email", "learner@example.com");
  git(repo, "config", "commit.gpgsign", "false");
  write(notePath, "## What I predicted\n<!-- Add your prediction here. -->");
  write("src/seed/tickets.json", JSON.stringify({ tickets: used.map(category => ({ category })) }));
  settings(used);
  save("Start board");
  base = git(repo, "rev-parse", "HEAD").trim();
});
afterEach(() => rmSync(repo, { recursive: true, force: true }));

const requestOptions = { redirect: "manual", signal: expect.any(AbortSignal) };
const fetchBoard = () => vi.fn(async () => new Response("<h1>TILE DESK</h1><p>delivery</p>"));
const check = (fetchPage = fetchBoard(), allowLocalhost = false) =>
  checkOnline(repo, base, "HEAD", fetchPage, { allowLocalhost });

it.each([live, "https://my-ticketing-board.vercel.app"])(
  "passes all five rows for a plain 200 at the first eligible link %s", async link => {
    predict();
    settings([...used, "Previous"]);
    save("Try a category");
    settings([...used, "Delivery"]);
    save("Track deliveries");
    finish("https://raw.githubusercontent.com/a/b [board](" + link + ") https://second.example.com");
    const fetchPage = fetchBoard();
    const rows = await check(fetchPage);
    expect(rows.map(r => [r.id, r.message])).toEqual([1, 2, 3, 4, 5].map(i => ["P1.3-V" + i, ""]));
    expect(fetchPage).toHaveBeenCalledExactlyOnceWith(link, requestOptions);
  });

it("checks corrected and retained categories against the prediction", async () => {
  predict();
  settings([...used, "Delivry", "Returns"]);
  save("Track deliveries and returns");
  settings([...used, "Delivery", "Returns"]);
  save("Correct the spelling");
  finish();
  const rows = await check();
  expect(rows[2].pass).toBe(true);
  expect(rows[4].message).toBe("Your live board does not show Returns yet. If you sent it just now, wait a minute and run the check again.");
  const typo = await check(vi.fn(async () => new Response("Tile desk Delivry Returns")));
  expect(typo[4].message).toBe("Your live board does not show Delivery yet. If you sent it just now, wait a minute and run the check again.");
});

it("reports the first mixed settings commit before a later hand-in", async () => {
  predict();
  settings([...used, "Delivry"]);
  write(notePath, "## What I predicted\nI expect to see deliveries.");
  save("Track deliveries");
  settings([...used, "Delivery"]);
  save("Hand in P1.3");
  expect((await check())[2].message).toBe("Save the settings file in a commit of its own, with nothing else in it.");
});

it("reports an earlier hand-in even after a clean settings commit", async () => {
  predict();
  settings([...used, "Delivry"]);
  save("Hand in P1.3");
  settings([...used, "Delivery"]);
  save("Correct the spelling");
  expect((await check())[2].message).toBe("Save your categories with your own `git commit` and a message that says why.");
});

it("requires a new category to survive the final settings commit", async () => {
  settings([...used, "Existing"]);
  predict();
  settings([...used, "Delivery"]);
  save("Try deliveries");
  settings([...used, "Existing"]);
  save("Restore the original categories");
  expect((await check())[2].message).toBe("Add at least one category of your own to the list.");
});

it("rejects a codespace preview on both live rows without fetching", async () => {
  finish("https://github.com/me/board https://desk-3000.app.github.dev " + live);
  const fetchPage = fetchBoard();
  const rows = await check(fetchPage);
  expect(fetchPage).not.toHaveBeenCalled();
  expect(rows.slice(3).map(r => r.message)).toEqual(Array(2).fill("That link is your codespace's private preview: only you can open it. Paste the link your host gave you."));
});

it("checks commit rows without calling fetch", async () => {
  const fetchPage = fetchBoard();
  const rows = await check(fetchPage);
  expect(rows[0].message).toBe("Write a few words under What I asked for.");
  expect(rows[1].message).toBe("Fill What I predicted in your P1.3 note, then save and send it before your categories.");
  expect(fetchPage).not.toHaveBeenCalled();
});
it("requires a settings change strictly after the prediction", async () => {
  settings([...used, "Delivery"]);
  predict();
  expect((await check())[1].message).toBe("Add your own categories to `config/board.settings.json`, then save and send them after your prediction.");
});

it.each([
  { mixed: true, subject: "Hand in P1.2", categories: [], error: "Save the settings file in a commit of its own, with nothing else in it." },
  { mixed: false, subject: "Hand in P1.2", categories: [], error: "Save your categories with your own `git commit` and a message that says why." },
  { mixed: false, subject: "Trim categories", categories: ["Request"], error: "Add at least one category of your own to the list." },
  { mixed: false, subject: "Track deliveries", categories: ["Delivery"], error: "Keep the categories your tickets use: Question, Request." },
])("reports $error", async ({ mixed, subject, categories, error }) => {
  predict();
  settings(categories);
  if (mixed) write(notePath, "## What I predicted\nI expect to see deliveries.");
  save(subject);
  expect((await check())[2].message).toBe(error);
});
it.each(["https://github.com/me/board", "http://127.0.0.1:3100", "http://board.example.com"])(
  "asks for a live link for %s", async link => {
    finish(link);
    const fetchPage = fetchBoard();
    const rows = await check(fetchPage);
    expect(rows.slice(3).map(r => r.message)).toEqual(Array(2).fill("Paste your live link under What happened."));
    expect(fetchPage).not.toHaveBeenCalled();
  });
it("permits loopback HTTP for the local board check", async () => {
  finish("http://127.0.0.1:3100");
  expect((await check(fetchBoard(), true))[3].pass).toBe(true);
});
it.each([async () => new Response("", { status: 201 }), async () => { throw new Error("timeout"); }])(
  "reports an unanswered page on both live rows", async fetchPage => {
    finish();
    const rows = await check(vi.fn(fetchPage));
    expect(rows.slice(3).map(r => r.message)).toEqual(Array(2).fill("Your live link did not answer. If you sent it just now, wait a minute and run the check again."));
  });
it.each([["Delivery", "Tile desk"], ["Tile desk <script>Delivery</script>", "Delivery"]])(
  "names the first missing visible value", async (html, missing) => {
    predict();
    settings([...used, "Delivery"]);
    save("Track deliveries");
    finish();
    const rows = await check(vi.fn(async () => new Response(html)));
    expect(rows[3].pass).toBe(true);
    expect(rows[4].message).toBe("Your live board does not show " + missing + " yet. If you sent it just now, wait a minute and run the check again.");
  });

it("finds earlier prediction and categories commits when the final note is pushed alone", async () => {
  const { spawnSync } = await import("node:child_process");
  predict();
  settings([...used, "Delivery"]);
  save("Track deliveries");
  finish("");
  const run = spawnSync(process.execPath, ["--import", import.meta.resolve("tsx"), join(process.cwd(), "scripts/course/check.ts"), "--changed", "--base", "HEAD^"], { cwd: repo, encoding: "utf8" });
  expect(run.stdout).toContain("PASS P1.3-V2 (prediction sent before the categories)");
  expect(run.stdout).toContain("PASS P1.3-V3 (your categories commit holds the settings file only)");
  expect(run.stdout).toContain("FAIL P1.3-V4 (your live link answers)");
});

const visitMessage = "That link does not open your board for other people. On the host, press Visit on your project and paste that short link.";

it.each([
  ["a redirect to another host", { status: 302, headers: { Location: "https://login.example.com" } }],
  ["a 401", { status: 401 }],
] as const)("asks for the Visit link after %s", async (_name, init) => {
  finish();
  const fetchPage = vi.fn(async () => new Response(null, init));
  const rows = await check(fetchPage);
  expect(rows[3]).toMatchObject({ pass: false, message: visitMessage });
  expect(rows[4].message).toBe(visitMessage);
  expect(fetchPage).toHaveBeenCalledExactlyOnceWith(live, requestOptions);
});

it("follows five same-host redirects and checks the final 200 for the new category", async () => {
  predict();
  settings([...used, "Delivery"]);
  save("Track deliveries");
  finish();
  const fetchPage = fetchBoard();
  const paths = ["/pages/one", "two", "three", "four", "five"];
  for (const location of paths) {
    fetchPage.mockResolvedValueOnce(new Response(null, { status: 302, headers: { Location: location } }));
  }
  fetchPage.mockResolvedValueOnce(new Response("Tile desk"));
  const rows = await check(fetchPage);
  expect(rows[3].pass).toBe(true);
  expect(rows[4].message).toBe("Your live board does not show Delivery yet. If you sent it just now, wait a minute and run the check again.");
  expect(fetchPage.mock.calls).toEqual([live, ...["one", "two", "three", "four", "five"].map(
    name => "https://board.example.com/pages/" + name)].map(url => [url, requestOptions]));
});

it("stops a same-host redirect loop after five hops and asks for the Visit link", async () => {
  finish();
  const fetchPage = vi.fn(async () => new Response(null, { status: 302, headers: { Location: live } }));
  const rows = await check(fetchPage);
  expect(rows[3]).toMatchObject({ pass: false, message: visitMessage });
  expect(fetchPage).toHaveBeenCalledTimes(6);
});
