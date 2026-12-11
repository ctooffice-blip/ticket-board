import { posix } from "node:path";
import ts from "typescript";

const extensions = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".json"];
type Paths = Record<string, string[]>;

function candidates(file: string, spec: string, paths: Paths): string[] {
  if (/^\.{1,2}(?:\/|$)/.test(spec)) return [posix.join(posix.dirname(file), spec)];
  if (spec.startsWith("node:") || spec.startsWith("/")) return [];
  if (Object.hasOwn(paths, spec)) return paths[spec];
  // TypeScript picks the matching wildcard with the longest prefix.
  const patterns = Object.keys(paths).filter(key => key.includes("*"))
    .sort((a, b) => b.indexOf("*") - a.indexOf("*"));
  for (const key of patterns) {
    const [prefix, suffix] = key.split("*");
    if (spec.startsWith(prefix) && spec.endsWith(suffix) && spec.length >= prefix.length + suffix.length) {
      const match = spec.slice(prefix.length, spec.length - suffix.length);
      return paths[key].map(target => target.replace("*", () => match));
    }
  }
  return [];
}

export function usedFiles(entry: string, read: (path: string) => string | undefined,
  exists: (path: string) => boolean, paths: Paths): Set<string> {
  const seen = new Set<string>();
  const pending = [entry];
  while (pending.length) {
    const file = pending.pop()!;
    if (seen.has(file)) continue;
    seen.add(file);
    if (file.endsWith(".json")) continue;
    const source = read(file);
    if (source === undefined) continue;
    const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest);
    function visit(node: ts.Node) {
      const spec = ts.isImportDeclaration(node) || ts.isExportDeclaration(node) ? node.moduleSpecifier :
        ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword ? node.arguments[0] : undefined;
      if (spec && ts.isStringLiteral(spec)) {
        for (const candidate of candidates(file, spec.text, paths)) {
          const base = posix.normalize(candidate);
          if (posix.isAbsolute(base) || base === ".." || base.startsWith("../")) continue;
          const names = extensions.includes(posix.extname(base)) ? [base] : [];
          for (const stem of [base, posix.join(base, "index")])
            names.push(...extensions.map(ext => stem + ext));
          const found = names.find(exists);
          if (found) {
            pending.push(found);
            break;
          }
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(ast);
  }
  return seen;
}
