import { renderBoard } from "../../scripts/serve-board";
import { readRecipe } from "../../scripts/course/update-recipe";
import type { BoardData } from "../../src/domain/board";
import { note, unfinishedNote } from "./lib/note";
import { changes, fileAt, git, snapshot } from "./lib/repository";
import { result } from "./lib/result";
import { learnerStatus, readStatusPages, ticketWordsProblem } from "./lib/status-words";
import { redTests, runSuite, suiteProblem } from "./lib/suite";
import { readPage } from "./lib/text";
import type { OpenPage } from "./lib/ticket-build";
import { seedPath } from "./lib/ticket-pages";
import { withTree } from "./lib/worktree";
import { notePath } from "./registry";

const record = "course/updates/p2.3.json";
const codeFile = (file: string) => /\.[cm]?[jt]sx?$/.test(file);

function updateDetails(repo: string, commit: string) {
  if (!commit) return;
  try {
    const raw = fileAt(repo, commit, record);
    const recipe = readRecipe(raw, "p2.3");
    const rename = recipe.steps.find(step => "renameStatus" in step)?.renameStatus;
    const faultLine = JSON.parse(raw).faultLine;
    if (rename && Number.isSafeInteger(faultLine) && faultLine > 0) return { rename, faultLine };
  } catch { /* An incomplete record cannot identify the lines to check. */ }
}

function separateFixes(repo: string, update: string, head: string) {
  const commits = git(repo, "rev-list", "--first-parent", update + ".." + head).trim();
  const seedFixes: string[] = [];
  const codeFixes: string[] = [];
  for (const sha of commits.split("\n").filter(Boolean)) {
    const files = changes(repo, sha + "^1", sha);
    if (files.some(file => file.kind === "A" && file.path.startsWith("course/updates/"))) continue;
    const paths = files.map(file => file.path);
    if (paths.includes(seedPath)) seedFixes.push(sha);
    if (paths.some(path => codeFile(path) && !path.startsWith("tests/") && !/\.test\.tsx?$/.test(path))) codeFixes.push(sha);
  }
  return seedFixes.some(seed => codeFixes.some(code => code !== seed));
}

function namesFixes(tree: ReturnType<typeof snapshot>, field: string, details: ReturnType<typeof updateDetails>) {
  if (!details) return false;
  const refs = Array.from(field.matchAll(/([\w./@()[\]-]+):([1-9]\d*)\b/g),
    match => ({ path: match[1].replace(/^\.\//, ""), line: Number(match[2]) }));
  return refs.some(ref => ref.path === seedPath && (ref.line === details.faultLine || ref.line === details.faultLine + 1))
    && refs.some(ref => codeFile(ref.path) && tree.read(ref.path).split(/\r\n|\r|\n/)[ref.line - 1]?.includes(details.rename.to));
}

async function checkSuite(repo: string, head: string, update: string, runner: typeof runSuite) {
  const current = await runner(repo, head);
  const red = current.suite ? redTests(current.suite) : [];
  if (!red.length) return result("P2.3-V7", suiteProblem(null, current.suite));
  const before = update ? await runner(repo, update + "^1", 180_000) : { suite: null, reason: "no parent" };
  if (!before.suite) return {
    ...result("P2.3-V7"),
    note: `This check could not run the tests from before the update (${before.reason}), so it cannot tell whether these were green then: ${red.join(", ")}`,
  };
  return result("P2.3-V7", suiteProblem(before.suite, current.suite));
}

export async function checkWhenItBreaks(repo: string, head: string, runner = runSuite) {
  const tree = snapshot(repo, head);
  const added = git(repo, "log", "--first-parent", "--diff-merges=first-parent", "--diff-filter=A", "--no-renames",
    "--reverse", "--format=%H", head, "--", record).trim().split("\n")[0];
  const details = updateDetails(repo, added);
  const raw = tree.read(notePath("p2.3"));
  const fields = note(raw);
  const status = learnerStatus(note(tree.read(notePath("p2.2")))["What I changed by hand"]);
  let data: BoardData | undefined;
  try { data = JSON.parse(tree.read(seedPath)); } catch { /* The first report may still be open. */ }
  let starts = false;
  let home = "";
  const pages = new Map<string, OpenPage>();
  try {
    await withTree({ repo }, head, async dir => {
      const first = await renderBoard(dir, "check", async base => {
        if (data) await readStatusPages(base, data.tickets, pages);
      });
      starts = first.status === 200;
      home = readPage(first.html).text;
    }, "copy");
  } catch { /* Report the build failure alongside the history and note rows. */ }
  const buildHint = "Run npm run smoke and fix the first error it prints.";
  return [
    result("P2.3-V1", added ? "" : "Bring the update in with npm run get-update -- p2.3."),
    result("P2.3-V2", starts ? "" : buildHint),
    result("P2.3-V3", data ? ticketWordsProblem(data.tickets, home, pages, status, details?.rename,
      "Follow the ticket through the function that decides the words, and fix it there by hand.") : buildHint),
    result("P2.3-V4", data && added && separateFixes(repo, added, head) ? "" :
      "Fix each report by hand and save each fix in a commit of your own."),
    result("P2.3-V5", namesFixes(tree, fields["What happened"], details) ? "" :
      'Under "What happened", name the file and line of each fix, like `src/seed/tickets.json:57`.'),
    result("P2.3-V6", unfinishedNote(raw)),
    await checkSuite(repo, head, added, runner),
  ];
}
