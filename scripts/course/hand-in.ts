import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { git } from "../../course/checks/lib/repository";
import { predictionMissing } from "./hand-in-guard";
import { askCoach, broughtIn, isOnlyStartUpChange, learnerPath, localSave, manual, message, noteLink,
  p13Manual, sendFailure } from "./hand-in-lines";

function canBringInStartUp(repo: string) {
  const commits = git(repo, "rev-list", "--max-count=2", "HEAD..origin/main").trim();
  const incoming = commits ? commits.split("\n").map(sha =>
    git(repo, "diff-tree", "--root", "-m", "-r", "--no-commit-id", "--no-renames", "--name-only", "-z", sha)
      .split("\0").filter(Boolean)) : [];
  const learnerTouched = git(repo, "rev-list", "-1", "--full-history", "origin/main..HEAD", "--", learnerPath).trim();
  return isOnlyStartUpChange(incoming, learnerTouched !== "");
}

function needsStartUp(repo: string) {
  try {
    git(repo, "merge-base", "--is-ancestor", "origin/main", "HEAD");
    return false;
  } catch (error) {
    if ((error as { status: number }).status === 1) return true;
    throw error;
  }
}

// A declined history change must leave even a partially staged note as it was.
function beforeSave(repo: string) {
  const index = resolve(repo, git(repo, "rev-parse", "--git-path", "index").trim());
  const originalIndex = existsSync(index) ? readFileSync(index) : undefined;
  return (saved: string) => {
    const [, parent] = git(repo, "rev-list", "--parents", "-1", saved).trim().split(" ");
    if (parent) git(repo, "update-ref", "HEAD", parent, saved);
    else git(repo, "update-ref", "-d", "HEAD", saved);
    if (originalIndex) writeFileSync(index, originalIndex);
    else rmSync(index, { force: true });
  };
}

// Uses only what this copy already knows about GitHub: no network call.
function aheadOfGitHub(repo: string) {
  try { git(repo, "rev-parse", "--verify", "--quiet", "refs/remotes/origin/main"); } catch { return false; }
  return git(repo, "rev-list", "--count", "refs/remotes/origin/main..HEAD").trim() !== "0";
}

function rebaseInProgress(repo: string) {
  return ["rebase-merge", "rebase-apply"].some(dir => {
    const path = git(repo, "rev-parse", "--git-path", dir).trim();
    return existsSync(resolve(repo, path));
  });
}

function bringInStartUp(repo: string, restore: (saved: string) => void) {
  if (!needsStartUp(repo)) return;
  const saved = git(repo, "rev-parse", "HEAD").trim();
  if (canBringInStartUp(repo) && !rebaseInProgress(repo)) {
    try {
      git(repo, "rebase", "origin/main");
      console.log(broughtIn);
      return;
    } catch {
      // A hook can refuse before Git creates any state for --abort to clean up.
      try { git(repo, "rebase", "--abort"); } catch (error) {
        if (rebaseInProgress(repo)) throw error;
      }
    }
  }
  restore(saved);
  throw new Error(askCoach);
}

function sendStep(repo: string, ...args: string[]) {
  try { git(repo, ...args); } catch (error) {
    throw new Error(sendFailure((error as { stderr: string }).stderr));
  }
}

function handIn() {
  const { positionals, values } = parseArgs({ allowPositionals: true, options: { "by-hand": { type: "boolean" } } });
  const page = positionals[0]?.toLowerCase();
  if (positionals.length !== 1 || !["p1.1", "p1.2", "p1.3", "p2.1", "p2.2", "p2.3"].includes(page))
    throw new Error("Choose p1.1, p1.2, p1.3, p2.1, p2.2 or p2.3.");
  if (page === "p1.3") return console.log(p13Manual);
  if (page.startsWith("p2.")) return console.log(manual);

  const repo = git(".", "rev-parse", "--show-toplevel").trim();
  let remote = "";
  try { remote = git(repo, "remote", "get-url", "origin").trim(); } catch { /* Local copy. */ }
  // A clean copy may still hold a saved commit that could not be sent last time.
  const resend = !git(repo, "status", "--porcelain").trim();
  if (resend && !(remote && aheadOfGitHub(repo))) return console.log("Nothing to commit.");
  try {
    for (const field of ["user.name", "user.email"]) {
      if (!git(repo, "config", "--get", field).trim()) throw new Error();
    }
  } catch {
    throw new Error('Set your Git identity with git config user.name "Your name" and git config user.email "you@example.com".');
  }
  // On a resend nothing new is saved, so a declined change leaves HEAD where it is.
  const restore = resend ? () => {} : remote ? beforeSave(repo) : undefined;
  if (!resend) {
    if (page === "p1.1" || page === "p1.2") {
      const warning = predictionMissing(repo, page);
      if (warning) throw new Error(warning);
    }
    git(repo, "add", "-A");
    if (!git(repo, "diff", "--cached", "--name-only").trim()) return console.log("Nothing to commit.");
    git(repo, "commit", "-m", message(page, !!values["by-hand"]));
  }
  if (restore) {
    sendStep(repo, "fetch", "--quiet", "origin", "+refs/heads/main:refs/remotes/origin/main");
    bringInStartUp(repo, restore);
    sendStep(repo, "push", "origin", "main");
  } else {
    console.log(localSave);
  }
  console.log(noteLink(remote, git(repo, "rev-parse", "HEAD").trim(), git(repo, "rev-parse", "--short", "HEAD").trim(), page));
}
try { handIn(); } catch (error) {
  console.error((error as Error).message);
  process.exitCode = 1;
}
