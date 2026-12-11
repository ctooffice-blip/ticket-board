import { globSync, readFileSync } from "node:fs";
import ts from "typescript";
import { expect, it } from "vitest";
import { dayOne } from "../course/checks/lib/fixtures/day-one";

const starterFiles = [
  "course/checks/lib/fixtures/day-one.ts",
  "tests/check-quiet.test.ts",
  "tests/commands.test.ts",
  "tests/data-files.test.ts",
  "tests/fixed-data.test.ts",
  "tests/hand-in-send.test.ts",
  "tests/health.test.ts",
  "tests/instructions.test.ts",
  "tests/leftovers.test.ts",
  "tests/port.test.ts",
  "tests/serve-board.test.ts",
  "tests/setup-config.test.ts",
  "tests/smoke.test.ts",
  "tests/start-up-workflow.test.ts",
  "tests/update-recipe.test.ts",
  "tests/update.test.ts",
  "tests/version.test.ts",
];

const boardFile = /(?:^|\/)(src\/seed\/tickets\.json|config\/board\.settings\.json)$/;
const boardModule = /(?:^|\/)(src\/domain\/board(?:\.\w+)?)$/;
const learnerFile = /(?:^|\/)(course\/(?:learner\.json|time-log\.md|p(\d+)\/p\2\.\d+\.md))$/;

function isRead(fn: ts.Expression) {
  if (ts.isIdentifier(fn)) return fn.text === "readFileSync" || fn.text === "readFile";
  if (!ts.isPropertyAccessExpression(fn)) return false;
  return fn.name.text === "readFileSync" || fn.name.text === "readFile" ||
    (fn.name.text.startsWith("read") && /^(?:fs|fs\.promises)$/.test(fn.expression.getText()));
}

function readsLearnerData(file: string, text: string) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const hits: string[] = [];

  function checkPath(node: ts.Node, pattern: RegExp) {
    if (!ts.isStringLiteralLike(node)) return;
    const path = node.text.match(boardFile)?.[1] ?? node.text.match(pattern)?.[1];
    if (path) {
      const { line } = source.getLineAndCharacterOfPosition(node.getStart(source));
      hits.push(`${file}:${line + 1} reads ${path}, which the learner changes. Use a fixed copy.`);
    }
  }

  function visit(node: ts.Node, inRead = false) {
    if (inRead) checkPath(node, learnerFile);
    if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier)
      checkPath(node.moduleSpecifier, boardModule);
    if (ts.isCallExpression(node)) {
      const fn = node.expression;
      if (fn.kind === ts.SyntaxKind.ImportKeyword && node.arguments[0]) checkPath(node.arguments[0], boardModule);
      if (isRead(fn)) {
        for (const arg of node.arguments) visit(arg, true);
        return;
      }
    }
    ts.forEachChild(node, child => visit(child, inRead));
  }

  visit(source);
  return hits;
}

it("uses fixed data in the starter tests", () => {
  const files = [...starterFiles, ...globSync("course/checks/**/*.test.ts")].sort();
  const hits = files.flatMap(file => readsLearnerData(file, readFileSync(file, "utf8")));
  expect(hits, hits.join("\n")).toEqual([]);
});

it("reports the path and line only for imports and filesystem reads", () => {
  const sample = [
    'import "../src/domain/board.ts";',
    'await import("../config/board.settings.json");',
    'await fs.promises.readFile(new URL(',
    '  "../course/p2/p2.3.md", import.meta.url));',
    'fs.readFileSync("course/learner.json");',
    'readFile("course/time-log.md");',
    'writeFileSync(join(temp, "src/seed/tickets.json"), text);',
    'const snapshot = { read(path) { return path === "src/seed/tickets.json" ? text : ""; } };',
    'snapshot.read("config/board.settings.json");',
    'readFileSync("course/tickets/p2/example.md");',
  ];
  expect(readsLearnerData("sample.ts", sample.join("\n"))).toEqual([
    "1 reads src/domain/board.ts", "2 reads config/board.settings.json",
    "4 reads course/p2/p2.3.md", "5 reads course/learner.json", "6 reads course/time-log.md",
  ].map(hit => `sample.ts:${hit}, which the learner changes. Use a fixed copy.`));
});

it("loads independent copies of the 12 day-one tickets", () => {
  const board = dayOne();
  expect(board.data.tickets).toHaveLength(12);
  board.data.tickets[0].customer.name = "Changed name";
  board.settings.categories.push("Changed category");
  const fresh = dayOne();
  expect(fresh.data.tickets[0].customer.name).not.toBe("Changed name");
  expect(fresh.settings.categories).not.toContain("Changed category");
});
