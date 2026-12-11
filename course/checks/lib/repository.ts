import { execFileSync } from "node:child_process";

export function git(repo: string, ...args: string[]) {
  return execFileSync("git", ["-C", repo, ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 32 * 1024 * 1024,
  });
}
export function revision(repo: string, ref: string) {
  return git(repo, "rev-parse", "--verify", "--end-of-options", ref + "^{commit}").trim();
}
export function fileAt(repo: string, ref: string, path: string) {
  return git(repo, "show", ref + ":" + path);
}
export function filesAt(repo: string, ref: string) {
  return new Set(git(repo, "ls-tree", "-r", "-z", "--name-only", ref).split("\0").filter(Boolean));
}
export function snapshot(repo: string, ref: string) {
  const files = filesAt(repo, ref);
  return { files, read: (path: string) => (files.has(path) ? fileAt(repo, ref, path) : "") };
}
export function changes(repo: string, base: string, head: string) {
  const parts = git(repo, "diff", "--name-status", "-z", "-M", base, head, "--").split("\0");
  const result: { kind: string; path: string }[] = [];
  for (let i = 0; parts[i];) {
    const kind = parts[i++],
      path = parts[i++];
    if (kind.startsWith("R")) {
      result.push({ kind: "D", path }, { kind: "A", path: parts[i++] });
    } else result.push({ kind, path });
  }
  return result;
}
