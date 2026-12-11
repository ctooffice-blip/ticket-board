import { createRequire } from "node:module";

// Use the HTML parser that ships with Next.
type Element = {
  parentNode: Element | null;
  getAttribute(name: string): string | undefined;
  structuredText: string;
  querySelector(selector: string): Element | null;
  querySelectorAll(selector: string): Element[];
  remove(): void;
};
const { parse } = createRequire(import.meta.url)("next/dist/compiled/node-html-parser") as {
  parse(html: string): Element;
};
export const compact = (text: string) => text.replace(/\s+/g, " ").trim();

export function pageBody(html: string) {
  const document = parse(html);
  for (const node of document.querySelectorAll("head,script,style,template,noscript")) node.remove();
  return document.querySelector("body") ?? document;
}

export function readPage(html: string) {
  const body = pageBody(html);
  return { text: compact(body.structuredText) };
}
