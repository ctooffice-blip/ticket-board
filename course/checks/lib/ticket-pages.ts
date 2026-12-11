import ts from "typescript";
import type { Ticket } from "../../../src/domain/board";
import { isCode } from "./history";
import { note } from "./note";
import { compact, pageBody } from "./text";

export const seedPath = "src/seed/tickets.json";

export function ticketLinks(html: string, base: string, tickets: Pick<Ticket, "id" | "subject">[]) {
  const origin = new URL(base).origin;
  const links = new Map(tickets.map(t => [t.id, new Set<string>()]));
  for (const anchor of pageBody(html).querySelectorAll("a[href]")) {
    const href = anchor.getAttribute("href")?.trim();
    if (!href || href.startsWith("#")) continue;
    const url = URL.parse(href, base);
    if (!url || url.origin !== origin || !/^https?:$/.test(url.protocol) || url.username || url.password) continue;
    const path = url.pathname + url.search;
    if (path === "/") continue;
    let destination = path;
    try { destination = decodeURIComponent(path); } catch { /* Keep the original URL. */ }
    const parts = [compact(anchor.structuredText), destination];
    for (const t of tickets) {
      if (parts.some(s => s.includes(compact(t.subject)) || s.match(/\bT-\d+\b/g)?.includes(t.id))) {
        links.get(t.id)!.add(path);
      }
    }
  }
  return new Map(Array.from(links, ([id, paths]) => [id, [...paths]]));
}

export function references(raw: string) {
  const refs = Array.from(note(raw)["What happened"].matchAll(/`([^`\n]+?):([1-9]\d*)`/g),
    m => ({ path: m[1], line: Number(m[2]) }));
  return { data: refs.find(r => r.path === seedPath), code: refs.find(r => isCode(r.path)) };
}

export function property(object: ts.ObjectLiteralExpression, key: string) {
  return object.properties.find((p): p is ts.PropertyAssignment =>
    ts.isPropertyAssignment(p) && ts.isStringLiteral(p.name) && p.name.text === key)?.initializer;
}

export function ticketObjects(seed: string) {
  const source = ts.parseJsonText(seedPath, seed);
  const statement = source.statements[0];
  const root = statement && ts.isExpressionStatement(statement) && statement.expression;
  const array = root && ts.isObjectLiteralExpression(root) && property(root, "tickets");
  const objects = array && ts.isArrayLiteralExpression(array) ? array.elements.filter(ts.isObjectLiteralExpression) : [];
  return { source, objects };
}

export function chosenTicket(raw: string, seed: string, line?: number) {
  const named = raw.match(/\bT-\d+\b/)?.[0];
  const { source, objects } = ticketObjects(seed);
  const lineOf = (offset: number) => source.getLineAndCharacterOfPosition(offset).line + 1;
  for (const object of objects) {
    const id = property(object, "id");
    if (!id || !ts.isStringLiteral(id)) continue;
    if (named ? id.text === named : line && lineOf(object.getStart(source)) <= line && line <= lineOf(object.end - 1))
      return id.text;
  }
}

export function moveOpened(seed: string, chosen: string) {
  const { source, objects } = ticketObjects(seed);
  for (const object of objects) {
    const id = property(object, "id");
    if (!id || !ts.isStringLiteral(id) || id.text !== chosen) continue;
    const opened = property(object, "opened");
    if (!opened || !ts.isStringLiteral(opened)) break;
    const date = new Date(opened.text.slice(0, 10) + "T00:00:00Z");
    date.setUTCDate(date.getUTCDate() - 37);
    const value = date.toISOString().slice(0, 10) + opened.text.slice(10);
    return seed.slice(0, opened.getStart(source)) + JSON.stringify(value) + seed.slice(opened.end);
  }
  throw new Error("The chosen ticket needs an opened date.");
}
