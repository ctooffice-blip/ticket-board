import ts from "typescript";
import { isCode } from "./history";
import { filled, note } from "./note";
import { changes, git, snapshot } from "./repository";
import { compact, readPage } from "./text";

export function predictionHistory(repo: string, head: string, path: string) {
  const revisions = (...args: string[]) => git(repo, "rev-list", "--first-parent", "--reverse", ...args).trim().split("\n").filter(Boolean);
  const prediction = revisions(head, "--", path).find(sha => {
    const tree = snapshot(repo, sha);
    return filled(note(tree.read(path))["What I predicted"]);
  });
  const later = prediction ? revisions(prediction + ".." + head) : [];
  const code = later.map(sha => ({ sha, paths: changes(repo, sha + "^1", sha).map(c => c.path) }))
    .filter(c => c.paths.some(isCode));
  return { prediction, code };
}

export type OpenPage = { path: string; text: string };
export async function openTicket(base: string, paths: string[], subject: string) {
  for (const path of paths) {
    try {
      const response = await fetch(base + path, { redirect: "manual", signal: AbortSignal.timeout(15000) });
      if (response.status !== 200) continue;
      const text = readPage(await response.text()).text;
      if (text.includes(compact(subject))) return { path, text };
    } catch { /* Another link may open the ticket. */ }
  }
}

export function pathAliases(tree: ReturnType<typeof snapshot>): Record<string, string[]> {
  try {
    const parsed = ts.parseConfigFileTextToJson("tsconfig.json", tree.read("tsconfig.json"));
    const paths = parsed.config?.compilerOptions?.paths;
    if (!parsed.error && paths && typeof paths === "object" && !Array.isArray(paths))
      return Object.fromEntries(Object.entries(paths).filter((pair): pair is [string, string[]] =>
        Array.isArray(pair[1]) && pair[1].every(value => typeof value === "string")));
  } catch { /* An unreadable config has no aliases. */ }
  return {};
}
