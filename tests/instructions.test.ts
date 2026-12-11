import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("gives both assistants the same rules and names all approved packages", () => {
  const read = (file: string) => readFileSync(file, "utf8");
  const rules = read("AGENTS.md");
  expect(rules).toBe(read("CLAUDE.md"));
  const pkg = JSON.parse(read("package.json"));
  for (const name of [...Object.keys(pkg.dependencies), ...Object.keys(pkg.devDependencies), "@electric-sql/pglite"]) {
    expect(rules).toContain("`" + name + "`");
  }
});

it.each(["AGENTS.md", "CLAUDE.md"])("sets course file and tutor rules in %s", file => {
  const rules = readFileSync(file, "utf8");
  expect(rules).toContain("The files under `course/checks/` are the course's own. Do not open them.");
  expect(rules).toContain("Read a ticket in `course/tickets/` only when the learner names it.");
  expect(rules).toContain([
    "Read `course/tutor-mode` if it exists. When it says `on`, you are a tutor:",
    "- Say that tutor mode is on in your first line.",
    "- Explain, point to the file and the line, and say what kind of mistake to look for.",
    "- Do not state the fix and do not write the corrected line.",
    "- Ask one question at a time, then wait for the answer.",
    "- Do not write files or run commands that change them.",
  ].join("\n"));
});

it.each(["AGENTS.md", "CLAUDE.md"])("checks a change quickly and runs the whole suite once, waiting for it, in %s", file => {
  const rules = readFileSync(file, "utf8");
  expect(rules).toContain([
    "After a change, check it with `npm run typecheck`, `npx vitest related --run <files>` and `npm run smoke`.",
    "Run the whole `npm test` once, when the work is finished, and wait for it to finish before you report.",
  ].join("\n"));
  expect(rules).not.toContain("Use `npm test`, `npm run typecheck` and `npm run smoke` to check a change.");
});

it.each(["AGENTS.md", "CLAUDE.md"])("reserves saving, sending and the version address in %s", file => {
  const rules = readFileSync(file, "utf8");
  expect(rules).toContain("Saving and sending is the learner's to do. Do not run `git commit`, `git push` or `npm run hand-in` yourself. When asked to, explain what the command does and let the learner type it.");
  expect(rules).toContain("Leave `app/api/` alone: the course reads it.");
});

it("tells the learner where to deploy and which link to paste in P1.3 step 1", () => {
  const ticket = readFileSync("course/tickets/p1/p1-3-save-and-put-online.md", "utf8");
  const step = ticket.split(/^1\. /m)[1].split(/^2\. /m)[0];
  expect(ticket).not.toContain("<host address");
  expect(step).toContain("https://vercel.com/new");
  expect(step).toContain('press **Visit**. Paste that short link, ending in `.vercel.app`, in your note.');
});

it("describes saving, sending and the note link in the README Hand in row", () => {
  const row = readFileSync("README.md", "utf8").split("\n").find(line => line.startsWith("| Hand in |"));
  expect(row).toBeDefined();
  expect(row).not.toMatch(/preview/i);
  expect(row).toContain("saves your changes, sends them to GitHub and prints the link to your note");
});
