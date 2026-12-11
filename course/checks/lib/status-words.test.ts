import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { dayOne } from "./fixtures/day-one";

it("asks for ordered conditions and leaves the ticket predictions to the learner", () => {
  const ticket = readFileSync("course/tickets/p2/p2-2-status-in-plain-words.md", "utf8");
  const step = /^1\. ([\s\S]*?)^2\./m.exec(ticket)?.[1].replace(/\s+/g, " ");
  expect(step).toContain("one function that checks the status with one condition for each code, in order, and a last line for any other code");
  expect(step).toContain("Ask it not to tell you what your tickets will show");
});

it("matches the five rows in the support ticket", async () => {
  const { statusWords } = await import("./status-words");
  const ticket = readFileSync("course/tickets/p2/p2-2-status-in-plain-words.md", "utf8");
  const rows = [...ticket.matchAll(/^\| `(\w+)` \| ([^|]+) \|$/gm)];
  expect(rows).toHaveLength(5);
  expect(Object.fromEntries(rows.map(m => [m[1], m[2]]))).toEqual(statusWords);
});

it("reads the first code and quoted words in the by-hand field", async () => {
  const { learnerStatus } = await import("./status-words");
  for (const pair of ['"Paused now"', '“Paused now”']) {
    expect(learnerStatus('I added `on_hold` ' + pair + ' then `later` "Later".')).toEqual({ code: "on_hold", words: "Paused now" });
  }
  expect(learnerStatus('`Bad1` "No"')).toBeUndefined();
});

it("requires the original tickets and just one added status", async () => {
  const { ticketsBack } = await import("./status-words");
  const { data } = dayOne();
  const updated = { ...data, statuses: ["on_hold", ...data.statuses] };
  expect(ticketsBack(data, updated, "on_hold")).toBe(true);
  expect(ticketsBack(data, { ...updated, tickets: data.tickets.slice(1) }, "on_hold")).toBe(false);
  expect(ticketsBack(data, { ...updated, statuses: [...updated.statuses, "more"] }, "on_hold")).toBe(false);
  expect(ticketsBack(updated, updated, "on_hold")).toBe(false);
});

it("adds a copy of the first ticket without editing the original data", async () => {
  const { addStatusTicket } = await import("./status-words");
  const { data } = dayOne();
  const before = structuredClone(data);
  expect(addStatusTicket(data, "on_hold")).toEqual({ ...before, tickets: [...before.tickets, {
    ...before.tickets[0], id: "T-990", subject: "A ticket for your status", status: "on_hold",
  }] });
  expect(data).toEqual(before);
});

it("holds words that are true for the agent on the board and for the customer later", async () => {
  const { statusWords } = await import("./status-words");
  expect(statusWords).toEqual({
    new: "Received",
    open: "Being worked on",
    waiting_on_customer: "Waiting for the customer to reply",
    resolved: "Solved",
    closed: "Done",
  });
});
