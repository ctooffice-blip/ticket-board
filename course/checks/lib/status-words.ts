import { isDeepStrictEqual } from "node:util";
import { fetchPage } from "../../../scripts/serve-board";
import { ticketLinks } from "./ticket-pages";
import { openTicket, type OpenPage } from "./ticket-build";
import type { BoardData, Ticket } from "../../../src/domain/board";
import { compact } from "./text";

export const statusWords = {
  new: "Received",
  open: "Being worked on",
  waiting_on_customer: "Waiting for the customer to reply",
  resolved: "Solved",
  closed: "Done",
};

export function learnerStatus(field: string) {
  const match = /`([a-z][a-z_]*)`\s*(?:"([^"\n]+)"|“([^”\n]+)”)/.exec(field);
  const words = match && compact(match[2] ?? match[3]);
  if (match && words) return { code: match[1], words };
}

export function ticketsBack(before: BoardData, after: BoardData, code: string) {
  return !before.statuses.includes(code) && after.statuses.length === before.statuses.length + 1
    && isDeepStrictEqual(after.statuses.filter(status => status !== code), before.statuses)
    && isDeepStrictEqual(after.tickets, before.tickets);
}

export function addStatusTicket(data: BoardData, code: string) {
  const ticket = { ...data.tickets[0], id: "T-990", subject: "A ticket for your status", status: code };
  return { ...data, tickets: [...data.tickets, ticket] };
}

// The words as a whole phrase, case-blind: "Resolved" does not show "Solved".
export function shows(text: string | undefined, words: string) {
  if (text === undefined) return false;
  const phrase = compact(words).toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<!\\p{L})${phrase}(?!\\p{L})`, "u").test(compact(text).toLowerCase());
}

export async function readStatusPages(base: string, tickets: Ticket[], pages: Map<string, OpenPage>) {
  const board = await fetchPage(base, "check");
  if (board?.status !== 200) return;
  const links = ticketLinks(board.html, base, tickets);
  for (const ticket of tickets) {
    const page = await openTicket(base, links.get(ticket.id) ?? [], ticket.subject);
    if (page) pages.set(ticket.id, page);
  }
}

export function ticketWordsProblem(tickets: Ticket[], home: string, pages: Map<string, OpenPage>,
  status: ReturnType<typeof learnerStatus>, rename?: { from: string; to: string },
  hint = "Ask your assistant to show each ticket's status in the ticket's words, on the board and on its page.") {
  for (const ticket of tickets) {
    const code = ticket.status === rename?.to ? rename.from : ticket.status;
    const words = Object.hasOwn(statusWords, code) ? statusWords[code as keyof typeof statusWords]
      : status?.code === code ? status.words : undefined;
    const page = pages.get(ticket.id);
    if (!words || !shows(home, words)) return `The board does not show "${words ?? ticket.status}", the status of ticket ${ticket.id}. ${hint}`;
    else if (!page) return `Ticket ${ticket.id}'s page did not open.`;
    else if (!shows(page.text, words)) return `Ticket ${ticket.id}'s page does not show "${words}". ${hint}`;
  }
  return "";
}
