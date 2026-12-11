import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { commits } from "../../course/checks/lib/commits";
import { isCode } from "../../course/checks/lib/history";
import { filled, note } from "../../course/checks/lib/note";
import { git } from "../../course/checks/lib/repository";
import { notePath } from "../../course/checks/registry";
import { message } from "./hand-in-lines";

type Page = "p1.1" | "p1.2";

function isHandIn(subject: string, page: Page) {
  return subject === message(page, false) || subject === message(page, true);
}

export function predictionMissing(repo: string, page: Page): string {
  const head = git(repo, "rev-parse", "--revs-only", "HEAD").trim();
  const root = head && git(repo, "rev-list", "--first-parent", "--max-parents=0", "HEAD").trim();
  const history = root ? commits(repo, root, "HEAD") : [];
  if (history.some(c => isHandIn(c.message, page))) return "";

  let since = 0;
  if (page === "p1.2") {
    const lastP11 = history.findLastIndex(c => isHandIn(c.message, "p1.1"));
    if (lastP11 === -1) return "";
    since = lastP11 + 1;
  }
  if (history.slice(since).some(c => c.paths.some(isCode))) return "";

  const path = notePath(page);
  const file = join(repo, path);
  const fields = note(existsSync(file) ? readFileSync(file, "utf8") : "");
  if (filled(fields["What I asked for"]) && filled(fields["What I predicted"])) return "";
  return `Write your request and your prediction in ${path}, on a new line under each grey comment line, then hand in again.`;
}
