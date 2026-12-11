import { expect, it } from "vitest";

const tickets = [
  { id: "T-1", subject: "A & B", opened: "2024-03-21T08:30:00Z" },
  { id: "T-10", subject: "Second", opened: "2024-03-22T10:00:00Z" },
];
const seed = JSON.stringify({ tickets }, null, 2);

it("finds same-origin ticket links by their own text or destination", async () => {
  const { ticketLinks } = await import("./ticket-pages");
  const home = '<a href="#here">T-1</a><a href="//other.test">T-1</a>' +
    '<a href="/detail/T-10">Open</a><a href="/one"><b>A &amp; B</b></a>' +
    '<a href="/A%20%26%20B">Read</a>';
  expect(ticketLinks(home, "http://board.test", tickets)).toEqual(new Map([
    ["T-1", ["/one", "/A%20%26%20B"]], ["T-10", ["/detail/T-10"]],
  ]));
});

it("reads the first data and code references under What happened", async () => {
  const { references } = await import("./ticket-pages");
  const raw = '## Time\n`app/wrong.ts:1`\n## What happened\n`notes:3` app/plain.ts:1 ' +
    '`src/seed/tickets.json:5` `src/seed/tickets.json:9` `app/[id]/page.tsx:8` `app/later.ts:2`';
  expect(references(raw)).toEqual({ data: { path: "src/seed/tickets.json", line: 5 },
    code: { path: "app/[id]/page.tsx", line: 8 } });
});

it("chooses the first named ticket or the object containing the cited line", async () => {
  const { chosenTicket } = await import("./ticket-pages");
  const nested = JSON.stringify({ tickets: tickets.map(t => ({ ...t, customer: { name: "} [" } })) }, null, 2);
  const line = nested.split("\n").findLastIndex(s => s.includes('"name"')) + 1;
  expect(chosenTicket("", nested, line)).toBe("T-10");
  expect(chosenTicket("T-1 then T-10", nested, line)).toBe("T-1");
  expect(chosenTicket("T-999", nested, line)).toBeUndefined();
  expect(chosenTicket("", nested, 1)).toBeUndefined();
});

it("moves only the chosen opened date back 37 days", async () => {
  const { moveOpened } = await import("./ticket-pages");
  const changed = moveOpened(seed, "T-1");
  expect(changed).toBe(seed.replace("2024-03-21", "2024-02-13"));
});

it("checks label commit order, message, size and displayed new text", async () => {
  const { labelProblem } = await import("./ticket-label");
  const label = { paths: ["app/page.tsx"], message: "Clarify the age" };
  const diff = '@@ -4 +4 @@\n-<p title="Age">Time</p>\n+<p title="Age">Days open</p>';
  const problem = (built: boolean, commit = label, patch = diff, text = "Days open") =>
    labelProblem(built, commit, patch, text);
  expect(problem(false)).toMatch(/after/i);
  expect(problem(true, { ...label, message: "Hand in P2.1" })).toMatch(/message/i);
  expect(problem(true, { ...label, paths: [...label.paths, "course/time-log.md"] })).toMatch(/one code file/i);
  expect(problem(true, label, diff + "\n+extra\n+extra")).toMatch(/one or two lines/i);
  expect(problem(true, label, diff, "Age")).toMatch(/page/i);
  expect(problem(true)).toBe("");
  expect(problem(true, label, '@@ -4 +4 @@\n-return "Time";\n+return "Days open";')).toBe("");
  expect(problem(true, label, '@@ -4 +4 @@\n-const x = "Time";\n+const x = "Days open";')).toBe("");
});

it("selects and links the P2.1 note in its milestone folder", async () => {
  const { select } = await import("../registry");
  const { noteLink } = await import("../../../scripts/course/hand-in-lines");
  expect(select(["course/p1/p2.1.md"])).toEqual([]);
  expect(select(["course/p2/p2.1.md"])).toEqual(["p2.1"]);
  expect(noteLink("local", "abc", "abc", "p2.1")).toContain("course/p2/p2.1.md");
});

it("reports each broken label rule in order", async () => {
  const { labelProblem } = await import("./ticket-label");
  expect(labelProblem(false, { paths: ["app/a.ts", "app/b.ts"], message: "Hand in" },
    '@@ -1,3 +1,3 @@\n+"New label"', "Old label")).toMatch(/after.*message.*one code file.*one or two lines.*page/s);
});
