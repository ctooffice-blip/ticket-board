import { expect, it } from "vitest";

const tickets = [
  { id: "T-1", subject: "Red tile sample", status: "new" },
  { id: "T-2", subject: "Blue glaze sample", status: "new" },
  { id: "T-3", subject: "Send another loaf", status: "open" },
];
const grouped = "open 1 Send another loaf new 2 Red tile sample Blue glaze sample";

it("reads body text without script, style, comments or metadata", async () => {
  const { readPage } = await import("./text");
  expect(readPage("<head><title>noise</title></head><body><!-- note --><h2>Sara&#39;s &amp; Ali</h2><p>Cr&egrave;me&nbsp;  bun</p><script>noise</script><style>noise</style></body>"))
    .toEqual({ text: "Sara's & Ali Crème bun" });
});

it("flags a blank, default or absent board name", async () => {
  const { nameProblem } = await import("./page");
  for (const name of ["", "  ", "My ticket board", "Other"]) expect(nameProblem(name, grouped)).toBeTruthy();
  expect(nameProblem("Tile desk", "Welcome to Tile desk")).toBe("");
});

it("names the first missing ticket", async () => {
  const { missingTicket } = await import("./page");
  expect(missingTicket(tickets, grouped)).toBe("");
  expect(missingTicket(tickets, "Red tile sample")).toContain("T-2");
});

it("accepts either column order and finds the first split status", async () => {
  const { groupingProblem } = await import("./page");
  expect(groupingProblem(tickets, grouped)).toBe("");
  expect(groupingProblem(tickets, "Red tile sample Send another loaf Blue glaze sample")).toContain("new");
  expect(groupingProblem(tickets, "")).toBeTruthy();
});

const newColumn = tickets.filter(ticket => ticket.status === "new");
const openColumn = tickets.filter(ticket => ticket.status === "open");
const newSubjects = newColumn.map(ticket => ticket.subject).reverse().join(" ");
const openSubjects = openColumn.map(ticket => ticket.subject).join(" ");
const countsBefore = `New ${newColumn.length} ${newSubjects} Open ${openColumn.length} ${openSubjects}`;
const countsAfter = `New ${newSubjects} ${newColumn.length} tickets Open ${openSubjects} ${openColumn.length} tickets`;

it.each([countsBefore, countsAfter])("accepts consistent counts in %s", async text => {
  const { countProblem } = await import("./page");
  expect(countProblem(tickets, text)).toBe("");
});

it("rejects alternating count placements", async () => {
  const { countProblem } = await import("./page");
  const mixed = `New ${newColumn.length} ${newSubjects} Open ${openSubjects} ${openColumn.length} tickets`;
  expect(countProblem(tickets, mixed)).toBeTruthy();
});

it("names the first visible subject of the column missing its count", async () => {
  const { countProblem } = await import("./page");
  const text = `Open ${openSubjects} ${openColumn.length} tickets New ${newSubjects}`;
  expect(countProblem(tickets, text)).toBe(
    `Show how many tickets each column holds, in the same place for every column. The column that starts with "${newColumn[1].subject}" has no count there.`
  );
});

it("rejects swapped counts in either placement", async () => {
  const { countProblem } = await import("./page");
  const swappedBefore = `New ${openColumn.length} ${newSubjects} Open ${newColumn.length} ${openSubjects}`;
  const swappedAfter = `New ${newSubjects} ${openColumn.length} tickets Open ${openSubjects} ${newColumn.length} tickets`;
  expect(countProblem(tickets, swappedBefore)).toBeTruthy();
  expect(countProblem(tickets, swappedAfter)).toBeTruthy();
});

it("still rejects empty text, a wrong count and a missing count", async () => {
  const { countProblem } = await import("./page");
  for (const text of ["", grouped.replace("new 2", "new 12"), grouped.replace("open 1", "open"), grouped.replace("2 Red", "Red") + " 2"]) {
    expect(countProblem(tickets, text)).toBeTruthy();
  }
});

it("checks the new empty-column words anywhere in the visible page text", async () => {
  const { emptyWordsProblem } = await import("./page");
  const { readPage } = await import("./text");
  const diff = '-<p className="empty">No tickets</p>\n+<p className="empty">Nothing waiting here</p>';
  const page = (message: string) => readPage("<h1>Board</h1><p>" + message + "</p>").text;
  expect(emptyWordsProblem(diff, page("Nothing waiting here"))).toBe("");
  expect(emptyWordsProblem(diff, page("Nothing waiting elsewhere"))).toBeTruthy();
  expect(emptyWordsProblem(diff, page("No tickets"))).toBeTruthy();
});

it("requires at least one new word after removing code words", async () => {
  const { emptyWordsProblem } = await import("./page");
  expect(emptyWordsProblem("-<div>No tickets</div>\n+return <p>No tickets</p>", "return p No tickets")).toBeTruthy();
  expect(emptyWordsProblem("", "No tickets")).toBeTruthy();
});

it("matches the board name with the spaces a reader sees on the page", async () => {
  const { nameProblem } = await import("./page");
  expect(nameProblem("  Support   requests  ", "Support requests")).toBe("");
  expect(nameProblem("My   ticket board", "My ticket board")).toBeTruthy();
});
