import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { checkDataFiles } from "../scripts/data-files.mjs";
import { renderBoard } from "../scripts/serve-board";

const seed = "src/seed/tickets.json";
const settings = "config/board.settings.json";
const tickets = `{
  "tickets": [
    {
      "subject": "Missing edge trim",
      "status": "open"
    }
  ]
}`;
const brokenSeed = tickets.replace('"Missing edge trim",', '"Missing edge trim"');
const seedError = seed + ":5:7 is not valid JSON. Expected ',' or '}' after property value.";
let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "board-data-"));
  mkdirSync(join(root, "src/seed"), { recursive: true });
  mkdirSync(join(root, "config"));
  writeFileSync(join(root, seed), tickets);
  writeFileSync(join(root, settings), '{"name":"Board"}');
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

it("accepts two valid data files", () => {
  expect(checkDataFiles(root)).toBe("");
});

it("locates the missing subject comma at the next property", () => {
  writeFileSync(join(root, seed), brokenSeed);
  expect(checkDataFiles(root)).toBe(seedError);
});

it("names each file relative to the board, never by its full folder path", () => {
  for (const [file, broken] of [[seed, brokenSeed], [settings, "{"]] as const) {
    writeFileSync(join(root, file), broken);
    const line = checkDataFiles(root);
    expect(line.startsWith(file + ":")).toBe(true);
    expect(line).not.toContain(root);
    expect(line).not.toContain(tmpdir());
    writeFileSync(join(root, file), file === seed ? tickets : '{"name":"Board"}');
  }
  rmSync(join(root, seed));
  expect(checkDataFiles(root)).toBe(seed + " is missing. Put it back from git with this command: git checkout -- " + seed);
});

it("names the settings file when its JSON is broken", () => {
  writeFileSync(join(root, settings), "{\n  nope}");
  expect(checkDataFiles(root)).toBe(settings + ":2:3 is not valid JSON. Expected property name or '}'.");
});

it("reports the seed first when both files are broken", () => {
  writeFileSync(join(root, seed), brokenSeed);
  writeFileSync(join(root, settings), "{");
  expect(checkDataFiles(root)).toBe(seedError);
});

it("gives the git recovery command for a missing file", () => {
  rmSync(join(root, settings));
  expect(checkDataFiles(root)).toBe(settings + " is missing. Put it back from git with this command: git checkout -- " + settings);
});

it("counts lines and columns from a position-only error", () => {
  const source = '{\r\n  "x": 1\r\n  "y": 2}';
  writeFileSync(join(root, seed), source);
  const parse = JSON.parse;
  const spy = vi.spyOn(JSON, "parse").mockImplementation((text, reviver) => {
    if (text === source) throw new SyntaxError("Expected ',' or '}' after property value in JSON at position " + source.indexOf('"y"'));
    return parse(text, reviver);
  });
  try {
    expect(checkDataFiles(root)).toBe(seed + ":3:3 is not valid JSON. Expected ',' or '}' after property value.");
  } finally { spy.mockRestore(); }
});

it("locates unexpected end of input at the end of the file", () => {
  writeFileSync(join(root, settings), '{\n  "name":');
  expect(checkDataFiles(root)).toBe(settings + ":2:10 is not valid JSON. Unexpected end of JSON input.");
});

it.each([
  ["dev", ["scripts/dev.mjs"]],
  ["smoke", ["--import", "tsx", "scripts/smoke.ts"]],
] as const)("%s exits with just the seed error before startup", (command, args) => {
  writeFileSync(join(root, seed), brokenSeed);
  writeFileSync(join(root, settings), "{");
  mkdirSync(join(root, "scripts"));
  copyFileSync("scripts/data-files.mjs", join(root, "scripts/data-files.mjs"));
  copyFileSync(args.at(-1)!, join(root, args.at(-1)!));
  copyFileSync("package.json", join(root, "package.json"));

  // Stand-ins make reaching the port check or the build an observable failure.
  if (command === "dev") {
    writeFileSync(join(root, "scripts/port.mjs"), `
      export function parsePort() { throw new Error("Reached port check"); }
      export function checkPort() { throw new Error("Reached port check"); }
    `);
  } else {
    mkdirSync(join(root, "node_modules"));
    symlinkSync(resolve("node_modules/tsx"), join(root, "node_modules/tsx"), "dir");
    mkdirSync(join(root, "course/checks/lib"), { recursive: true });
    writeFileSync(join(root, "course/checks/lib/text.ts"), "export const compact = String, readPage = String;");
    writeFileSync(join(root, "scripts/serve-board.ts"), 'export function renderBoard() { throw new Error("Reached Next.js"); }');
  }

  const result = spawnSync(process.execPath, args, {
    cwd: root, env: { ...process.env, PORT: "49157" }, encoding: "utf8",
  });
  expect(result.error).toBeUndefined();
  expect(result.status).toBe(1);
  expect(result.stdout + result.stderr).not.toContain("Next.js");
  expect(result.stdout).toBe("");
  expect(result.stderr).toBe(seedError + "\n");
});

it("renderBoard rejects the broken seed before spawning Next", async () => {
  writeFileSync(join(root, seed), brokenSeed);
  const bin = join(root, "node_modules/next/dist/bin");
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, "next"), 'require("node:fs").mkdirSync(".next"); process.exit(1);');
  await expect(renderBoard(root, "check")).rejects.toEqual(new Error(seedError));
  expect(existsSync(join(root, ".next"))).toBe(false);
});
