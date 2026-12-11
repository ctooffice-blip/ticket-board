import { expect, it } from "vitest";
import { routeFile } from "./route-file";

it("matches ticket routes by segment and specificity", () => {
  const page = "app/tickets/[id]/page.tsx";
  const single = "app/(shop)/tickets/New ticket/page.js";
  const many = "app/tickets/[...parts]/page.jsx";
  const optional = "app/archive/[[...parts]]/page.ts";
  const files = [many, page, single, optional, "app/_draft/page.ts", "app/@panel/page.ts"];
  expect(routeFile(files, "/tickets/T-101")).toBe(page);
  expect(routeFile(files, "/tickets/New%20ticket?q=1")).toBe(single);
  expect(routeFile(files, "/tickets/a/b")).toBe(many);
  expect(routeFile(files, "/tickets")).toBeUndefined();
  for (const url of ["/archive", "/archive/a/b"]) expect(routeFile(files, url)).toBe(optional);
  for (const url of ["/_draft", "/@panel", "/"]) expect(routeFile(files, url)).toBeUndefined();
});
