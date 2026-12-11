import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { isOnlyStartUpChange } from "../scripts/course/hand-in-lines";

const learner = "course/learner.json";
const folders: string[] = [];
afterEach(() => {
  for (const dir of folders.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function sandbox() {
  const root = mkdtempSync(join(tmpdir(), "board-hand-in-"));
  folders.push(root);
  const home = join(root, "home");
  mkdirSync(home);
  const global = join(home, "gitconfig");
  writeFileSync(global, "");
  const env = { ...process.env, HOME: home, GIT_CONFIG_GLOBAL: global, GIT_CONFIG_NOSYSTEM: "1",
    GIT_ALLOW_PROTOCOL: "file:ssh", GIT_SSH_VARIANT: "simple", LC_ALL: "C" };
  function git(cwd: string, ...args: string[]) {
    return execFileSync("git", args, { cwd, env, encoding: "utf8", stdio: "pipe" }).trimEnd();
  }
  function init(cwd: string) {
    mkdirSync(cwd);
    git(cwd, "init", "-qb", "main");
    git(cwd, "config", "user.name", "Learner");
    git(cwd, "config", "user.email", "learner@example.com");
  }
  return { root, env, git, init };
}

function fixture(page: string) {
  const { root, env, git, init } = sandbox();
  const board = join(root, "board");
  const bare = join(root, "origin.git");
  const other = join(root, "other");
  const note = `course/p1/${page}.md`;
  const finishedNote = "## What I asked for\n\nShow the open tickets.\n\n" +
    "## What I predicted\n\nI expected to see three open tickets.\n";
  init(board);
  mkdirSync(join(board, "course/p1"), { recursive: true });
  writeFileSync(join(board, learner), "template\n");
  writeFileSync(join(board, note), "original\n");
  git(board, "add", ".");
  git(board, "commit", "-qm", "Start");
  git(root, "clone", "-q", "--bare", board, bare);
  git(root, "clone", "-q", bare, other);
  git(other, "config", "user.name", "Board");
  git(other, "config", "user.email", "board@example.com");

  // Serve the GitHub-shaped address entirely from the temporary bare repository.
  const transport = join(root, "local-ssh");
  writeFileSync(transport, `#!/bin/sh
case "$2" in
  "git-upload-pack 'owner/board.git'") exec git-upload-pack "$TEST_BARE" ;;
  "git-receive-pack 'owner/board.git'") exec git-receive-pack "$TEST_BARE" ;;
  *) exit 1 ;;
esac
`, { mode: 0o755 });
  git(board, "remote", "add", "origin", "git@github.com:owner/board.git");
  function editNote() {
    writeFileSync(join(board, note), "staged\n");
    git(board, "add", "--", note);
    writeFileSync(join(board, note), finishedNote);
  }
  function publish(file: string, text: string) {
    writeFileSync(join(other, file), text);
    git(other, "add", "--", file);
    git(other, "commit", "-qm", "Change a file");
    git(other, "push", "-q", "origin", "main");
    return git(bare, "rev-parse", "main");
  }
  function run(status: number) {
    const result = spawnSync(process.execPath, ["--import", import.meta.resolve("tsx"), resolve("scripts/course/hand-in.ts"), page],
      { cwd: board, env: { ...env, GIT_SSH_COMMAND: '"$TEST_TRANSPORT"', TEST_TRANSPORT: transport, TEST_BARE: bare }, encoding: "utf8" });
    const output = (result.stdout + result.stderr).trimEnd();
    expect(output.split(/^Details:$/m)[0]).not.toMatch(/\b(rebase|origin|fetch|remote|upstream|HEAD)\b/i);
    expect(result.status, output).toBe(status);
    return output.split("\n");
  }
  const head = () => git(board, "rev-parse", "HEAD");
  const start = head();
  function saved(parent: string, owner: string) {
    expect(git(board, "rev-parse", "HEAD^@")).toBe(parent);
    expect(git(board, "log", "-1", "--format=%s")).toBe("Hand in " + page.toUpperCase());
    expect(git(board, "diff", "--name-only", parent, "HEAD")).toBe(note);
    expect(git(board, "status", "--porcelain")).toBe("");
    expect(git(board, "show", "HEAD:" + note)).toBe(finishedNote.trimEnd());
    expect(readFileSync(join(board, learner), "utf8")).toBe(owner);
  }
  function snapshot() {
    return { head: head(), status: git(board, "status", "--porcelain"), index: git(board, "write-tree"),
      files: git(board, "diff", "--binary"), sent: git(bare, "rev-parse", "main") };
  }
  const link = () => `https://github.com/owner/board/blob/${head()}/${note}`;
  return { git, board, bare, start, note, head, editNote, publish, run, saved, snapshot, link };
}

describe.each(["p1.1", "p1.2"])("%s", page => {
  it("pushes the commit and prints its note link", () => {
    const f = fixture(page);
    f.editNote();
    expect(f.run(0)).toEqual([f.link()]);
    f.saved(f.start, "template\n");
    expect(f.git(f.bare, "rev-parse", "main")).toBe(f.head());
  });

  it("saves locally when there is no origin", () => {
    const f = fixture(page);
    f.git(f.board, "remote", "remove", "origin");
    f.editNote();
    const lines = f.run(0);
    expect(lines).toEqual(["This copy is not on GitHub yet. Your work is saved in a commit.",
      `No GitHub copy yet. Your note at this commit: ${f.git(f.board, "rev-parse", "--short", "HEAD")} ${f.note}`]);
    f.saved(f.start, "template\n");
    expect(f.git(f.bare, "rev-parse", "main")).toBe(f.start);
  });

  it("brings in the single start-up change before sending", () => {
    const f = fixture(page);
    const startup = f.publish(learner, "owner\n");
    f.editNote();
    expect(f.run(0)).toEqual(["Brought in the board's start-up change from GitHub first.", f.link()]);
    f.saved(startup, "owner\n");
    expect(f.git(f.bare, "rev-parse", "main")).toBe(f.head());
  });

  it.each(["another file", "two incoming commits", "an unpushed learner change", "a pending learner change",
    "a stopped rebase"])("preserves the copy for %s", scenario => {
    const f = fixture(page);
    f.publish(scenario === "another file" ? "other.txt" : learner, "owner\n");
    if (scenario === "two incoming commits") f.publish(learner, "second\n");
    if (scenario === "an unpushed learner change") {
      // A later revert hides the touch in a tip-to-tip diff.
      for (const value of ["local\n", "template\n"]) {
        writeFileSync(join(f.board, learner), value);
        f.git(f.board, "commit", "-qam", "Edit learner");
      }
    }
    if (scenario === "a pending learner change") writeFileSync(join(f.board, learner), "pending\n");
    if (scenario === "a stopped rebase") {
      writeFileSync(join(f.board, ".git/hooks/pre-rebase"), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
    }
    f.editNote();
    writeFileSync(join(f.board, "draft"), "unsaved\n");
    const before = f.snapshot();
    expect(f.run(1)).toEqual(["GitHub has changes this copy does not have. Ask your coach."]);
    expect(f.snapshot()).toEqual(before);
    expect(readFileSync(join(f.board, "draft"), "utf8")).toBe("unsaved\n");
  });

  it.each(["a refused push", "a failed fetch"])("keeps the saved commit after %s", scenario => {
    const f = fixture(page);
    if (scenario === "a refused push") {
      writeFileSync(join(f.bare, "hooks/pre-receive"), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
    } else {
      f.git(f.board, "remote", "set-url", "origin", f.bare + "-missing");
    }
    f.editNote();
    const [summary, details, error, ...extra] = f.run(1);
    expect(summary).toBe("Your work is saved in a commit, but it could not be sent. Ask your coach.");
    expect(details).toBe("Details:");
    expect(error).toMatch(scenario === "a refused push" ? /pre-receive hook declined|^error: failed to push/ : /^fatal:.*-missing/);
    expect(extra).toEqual([]);
    f.saved(f.start, "template\n");
    expect(f.git(f.bare, "rev-parse", "main")).toBe(f.start);
  });

  it.each(["nothing new on GitHub", "the start-up change on GitHub"])(
    "sends a saved commit again on the next run, with %s", scenario => {
      const f = fixture(page);
      const hook = join(f.bare, "hooks/pre-receive");
      writeFileSync(hook, "#!/bin/sh\nexit 1\n", { mode: 0o755 });
      f.editNote();
      expect(f.run(1)[0]).toBe("Your work is saved in a commit, but it could not be sent. Ask your coach.");
      rmSync(hook);
      const startup = scenario === "nothing new on GitHub" ? f.start : f.publish(learner, "owner\n");
      const lines = f.run(0);
      expect(lines).toEqual(scenario === "nothing new on GitHub" ? [f.link()]
        : ["Brought in the board's start-up change from GitHub first.", f.link()]);
      f.saved(startup, scenario === "nothing new on GitHub" ? "template\n" : "owner\n");
      expect(f.git(f.bare, "rev-parse", "main")).toBe(f.head());
    });

  it("says there is nothing to commit, without going online, when everything is sent", () => {
    const f = fixture(page);
    f.editNote();
    expect(f.run(0)).toEqual([f.link()]);
    const sent = f.head();
    // Any fetch or push would now fail: the address leads nowhere.
    f.git(f.board, "remote", "set-url", "origin", f.bare + "-missing");
    expect(f.run(0)).toEqual(["Nothing to commit."]);
    expect(f.head()).toBe(sent);
    expect(f.git(f.board, "status", "--porcelain")).toBe("");
  });
});

it("matches the start-up script and workflow to the single allowed file", () => {
  const { root, env, git, init } = sandbox();
  const copy = join(root, "starter");
  init(copy);
  const excluded = readFileSync("course/secrets-list.txt", "utf8").trim().split(/\r?\n/);
  const archive = execFileSync("git", ["archive", "HEAD", "--", ".", ...excluded.map(file => ":(exclude,literal)" + file)], { env });
  execFileSync("tar", ["-xf", "-", "-C", copy], { input: archive, env });
  writeFileSync(join(copy, learner), '{"learner":"template"}\n');
  git(copy, "add", ".");
  git(copy, "commit", "-qm", "Starter");
  execFileSync(process.execPath, ["--import", import.meta.resolve("tsx"), "scripts/course/start-up.ts", "--owner", "example-owner"], { cwd: copy, env });
  expect(git(copy, "status", "--porcelain", "--untracked-files=all")).toBe(" M " + learner);
  const workflow = readFileSync(".github/workflows/start-up.yml", "utf8");
  const commits = workflow.split("\n").map(line => line.trim()).filter(line => line.startsWith("git commit "));
  expect(commits).toHaveLength(1);
  expect(commits[0]).toMatch(/^git commit -m "[^"]+" -- course\/learner\.json$/);
  expect(isOnlyStartUpChange([[learner]], false)).toBe(true);
});

it("accepts exactly one incoming commit touching only the learner file", () => {
  expect(isOnlyStartUpChange([[learner]], false)).toBe(true);
  for (const changes of [[], [[]], [[learner, "extra"]], [["other"]], [[learner], [learner]]]) {
    expect(isOnlyStartUpChange(changes, false)).toBe(false);
  }
  expect(isOnlyStartUpChange([[learner]], true)).toBe(false);
});
