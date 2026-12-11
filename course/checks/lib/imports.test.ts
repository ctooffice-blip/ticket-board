import { expect, it } from "vitest";
import { usedFiles } from "./imports";

it("follows local import and export chains through aliases, indexes and cycles", () => {
  const entry = "app/page.tsx";
  const files = new Map([
    [entry, 'import "./side"; import { age } from "@/age"; import "react"; import "node:path";'],
    ["app/side.js", 'export { days } from "./lib";'],
    ["app/lib/index.ts", 'import("../page"); import(variable);'],
    ["src/age.ts", 'import("./unit.json");'],
    ["src/unit.json", "{}"], ["react.ts", ""], ["node:path.ts", ""],
  ]);
  expect(usedFiles(entry, file => files.get(file), file => files.has(file), { "@/*": ["./src/*"] }))
    .toEqual(new Set([entry, "app/side.js", "app/lib/index.ts", "src/age.ts", "src/unit.json"]));
});
