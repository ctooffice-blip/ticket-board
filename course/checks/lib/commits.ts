import { changes, fileAt, git } from "./repository";
import { filled, note } from "./note";
import type { Commit } from "./history";

function readNote(repo: string, sha: string, page: string) {
  try { return note(fileAt(repo, sha, "course/p1/" + page + ".md")); }
  catch { return note(""); }
}

export function commits(repo: string, base: string, head: string): Commit[] {
  const log = git(repo, "rev-list", "--first-parent", "--reverse", base + ".." + head).trim();
  if (!log) return [];
  return log.split("\n").map(sha => {
    const first = readNote(repo, sha, "p1.1");
    return {
      sha,
      message: git(repo, "show", "-s", "--format=%B", sha).trim(),
      paths: changes(repo, sha + "^1", sha).map(change => change.path),
      p11Prediction: filled(first["What I asked for"]) && filled(first["What I predicted"]),
      p13Prediction: filled(readNote(repo, sha, "p1.3")["What I predicted"]),
      p12Prediction: filled(readNote(repo, sha, "p1.2")["What I predicted"]),
    };
  });
}
