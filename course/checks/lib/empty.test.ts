import { expect, it } from "vitest";
import { dayOne } from "./fixtures/day-one";
import { categoriesProblem, emptyColumnProblem, fillEmptyStatuses, unseenCategory } from "./empty";

const failure = "Your empty column shows nothing. Ask your assistant to say in words that it is empty.";
const subjects = "Zephyr Quokka";

it("fills each empty status with two distinct copies without changing the seed", () => {
  const { data, settings } = dayOne();
  const ticket = { ...data.tickets[0], id: "T-901", subject: subjects };
  const seed = { ...data, statuses: [ticket.status, "waiting", "closed"], tickets: [ticket] };
  const original = structuredClone(seed);
  const filled = fillEmptyStatuses(seed);
  expect(seed).toEqual(original);
  expect(filled.tickets[0]).toEqual(ticket);
  const added = filled.tickets.slice(1);
  for (const { category } of added) {
    expect(settings.categories).toContain(category);
    expect(category).not.toBe(unseenCategory(seed, settings));
  }
  expect(added.map(t => t.status)).toEqual(["waiting", "waiting", "closed", "closed"]);
  expect(new Set(filled.tickets.map(t => t.id)).size).toBe(5);
  expect(new Set(added.map(t => t.subject)).size).toBe(4);
  const seedWords = JSON.stringify(seed).toLowerCase().match(/\p{L}+/gu);
  for (const { id, status, subject, ...rest } of added) {
    expect({ ...rest, id, status, subject }).toEqual({ ...ticket, id, status, subject });
    expect(subject).toMatch(/^\p{L}+( \p{L}+)*$/u);
    for (const word of subject.toLowerCase().split(" ")) expect(seedWords).not.toContain(word);
  }
  expect(fillEmptyStatuses(filled)).toEqual(filled);
});

it("chooses the same unseen word after collisions in ticket data and settings", () => {
  const { data } = dayOne();
  const settings = { name: "Board", categories: ["Question"] };
  expect(unseenCategory({ companies: [], statuses: [], tickets: [] }, settings)).toBe("Vellumtide");
  const ticket = { ...data.tickets[0], message: "We have VELLUMTIDE." };
  const seed = { ...data, tickets: [ticket] };
  const changed = { ...settings, name: "VellumtideX desk" };
  expect(unseenCategory(seed, changed)).toBe("Vellumtidexx");
  expect(unseenCategory(seed, changed)).toBe("Vellumtidexx");
});

const categoryFailure = "Your board does not show the categories from the settings file. Ask your assistant to show the list from config/board.settings.json.";
it.each([
  ["settings list", "Question Request", "Request Vellumtide Question", ""],
  ["typed list", "Question Request", "Question Request", categoryFailure],
  ["missing first-page category", "Request", "Question Request Vellumtide", categoryFailure],
  ["ticket cards alone", "Late order (Question) New address (Request)", "Late order (Question) New address (Request) Zephyr (Question)", categoryFailure],
  ["case folded", "QUESTION request", "VELLUMTIDE", ""],
])("checks categories for %s", (_, first, second, expected) => {
  expect(categoriesProblem(["Question", "Request"], first, "Vellumtide", second)).toBe(expected);
});

it.each([
  ["empty message", "Closed NO tickets here", "Closed", ""],
  ["heading only", "Closed", "Closed", failure],
  ["hidden column", "", "Closed", failure],
  ["plural count only", "Closed 0 tickets", "Closed 2 tickets", failure],
  ["added subjects only", "", "", failure],
])("compares visible word frequencies for %s", (_, before, after, expected) => {
  const common = "Open No tickets here";
  expect(emptyColumnProblem(common + " " + before, common + " " + after + " " + subjects)).toBe(expected);
});
