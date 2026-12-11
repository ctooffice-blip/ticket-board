import { expect, it } from "vitest";

it("selects just the checked notes touched by a push", async () => {
  const { select } = await import("../registry");
  expect(select(["app/page.tsx", "course/p1/p1.3.md", "course/learner.json"])).toEqual(["p1.3"]);
  expect(select(["course/p1/p1.2.md", "course/p1/p1.1.md"])).toEqual(["p1.1", "p1.2"]);
});

it("formats the hand-in subject and prints the manual page's three commands", async () => {
  const { message, manual } = await import("../../../scripts/course/hand-in-lines");
  expect(message("p1.1", false)).toBe("Hand in P1.1");
  expect(message("p1.1", true)).toBe("Hand in P1.1 (by hand)");
  expect(manual).toBe('git add -A\ngit commit -m "<why>"\ngit push origin main');
});

it("links a note to its full commit for HTTPS and SSH copies", async () => {
  const { noteLink } = await import("../../../scripts/course/hand-in-lines");
  const sha = "abcd".repeat(10);
  for (const origin of ["https://github.com/owner/board.git", "git@github.com:owner/board.git", "ssh://git@github.com/owner/board"]) {
    expect(noteLink(origin, sha, "abcd123", "p1.1")).toBe("https://github.com/owner/board/blob/" + sha + "/course/p1/p1.1.md");
  }
  expect(noteLink("file:///copy", sha, "abcd123", "p1.1")).toBe("No GitHub copy yet. Your note at this commit: abcd123 course/p1/p1.1.md");
});

it("requests the empty-column render only when P1.1 is selected", async () => {
  const { boardOptions } = await import("../registry");
  expect(boardOptions(["p1.1"]).emptyColumn).toBe(true);
  expect(boardOptions(["p1.1", "p1.2"]).emptyColumn).toBe(true);
  expect(boardOptions(["p1.2"]).emptyColumn).toBe(false);
  expect(boardOptions(["p1.0"]).emptyColumn).toBe(false);
});

it("prints the manual hand-in commands after git status in ticket step 2", async () => {
  const { readFileSync } = await import("node:fs");
  const { manual } = await import("../../../scripts/course/hand-in-lines");
  const ticket = readFileSync("course/tickets/p2/p2-1-a-page-for-each-ticket.md", "utf8");
  const step = ticket.split(/^2\. /m)[1].split(/^3\. /m)[0];
  const block = /```sh\n([\s\S]*?)\n *```/.exec(step)?.[1];
  expect(block?.replace(/^   /gm, "")).toBe("git status\n" + manual);
});

it("pushes in every ticket the way hand-in prints it", async () => {
  const { readdirSync, readFileSync } = await import("node:fs");
  const { manual } = await import("../../../scripts/course/hand-in-lines");
  const push = manual.split("\n").find(line => line.startsWith("git push"));
  const pushes = readdirSync("course/tickets", { recursive: true, encoding: "utf8" })
    .filter(file => file.endsWith(".md"))
    .flatMap(file => readFileSync("course/tickets/" + file, "utf8").split("\n")
      .map(line => line.trim()).filter(line => line.startsWith("git push")).map(line => [file, line]));
  expect(pushes.length).toBeGreaterThan(0);
  expect(pushes.filter(([, line]) => line !== push)).toEqual([]);
});

it("prints the add command each manual ticket uses", async () => {
  const { readFileSync } = await import("node:fs");
  const { execFileSync } = await import("node:child_process");
  const { manual } = await import("../../../scripts/course/hand-in-lines");
  const oneFile = 'git add -- "<file>"';
  const p13 = "P1.3 is handed in by hand: add only the file the step names.\n" +
    oneFile + '\ngit commit -m "<why>"\ngit push origin main';
  for (const [page, ticket] of [
    ["p1.3", "p1/p1-3-save-and-put-online"], ["p2.1", "p2/p2-1-a-page-for-each-ticket"],
    ["p2.2", "p2/p2-2-status-in-plain-words"], ["p2.3", "p2/p2-3-when-it-breaks"],
  ]) {
    const printout = execFileSync(process.execPath, ["--import", import.meta.resolve("tsx"), "scripts/course/hand-in.ts", page],
      { encoding: "utf8" }).trimEnd();
    expect(printout).toBe(page === "p1.3" ? p13 : manual);
    const text = readFileSync("course/tickets/" + ticket + ".md", "utf8");
    const adds = text.split("\n").map(line => line.trim()).filter(line => line.startsWith("git add "));
    expect(adds.length).toBeGreaterThan(0);
    for (const add of adds) {
      if (!printout.split("\n").includes(add)) {
        expect(add).toMatch(/^git add (?:-- )?(?:[\w.-]+\/[\w./-]+|"<file>"(?: "<test file>")?)$/);
      }
    }
    if (page === "p1.3") expect(text).not.toContain("git add -A");
    if (page === "p2.1" || page === "p2.2") expect(text.replace(/^   /gm, "")).toContain(manual);
  }
});
