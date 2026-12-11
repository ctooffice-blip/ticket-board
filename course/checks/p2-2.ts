import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fetchPage, renderBoard } from "../../scripts/serve-board";
import type { BoardData } from "../../src/domain/board";
import { usedFiles } from "./lib/imports";
import { note, unfinishedNote } from "./lib/note";
import { git, snapshot } from "./lib/repository";
import { result } from "./lib/result";
import { routeFile } from "./lib/route-file";
import { addStatusTicket, learnerStatus, readStatusPages, shows, statusWords, ticketsBack, ticketWordsProblem } from "./lib/status-words";
import { readPage } from "./lib/text";
import { openTicket, pathAliases, predictionHistory, type OpenPage } from "./lib/ticket-build";
import { seedPath, ticketLinks } from "./lib/ticket-pages";
import { withTree } from "./lib/worktree";
import { notePath } from "./registry";

type Status = ReturnType<typeof learnerStatus>;

function statusProblem(status: Status, data: BoardData) {
  if (!status) return 'Under "What I changed by hand", give your code in backticks and its words in quotes.';
  if (Object.hasOwn(statusWords, status.code)) return "Choose your own status code outside the ticket's table.";
  if (status.code === "waiting_for_part") return "Choose another status code. A later ticket uses waiting_for_part.";
  if (!data.statuses.includes(status.code)) return "Add your code to statuses in src/seed/tickets.json.";
  return "";
}

// The build is a code commit after the prediction and before the commit that adds the learner's own status,
// which changes code too.
function builtAfterPrediction(repo: string, head: string, prediction: string | undefined, code: { sha: string }[], status: Status) {
  if (!prediction) return false;
  const later = git(repo, "rev-list", "--first-parent", "--reverse", prediction + ".." + head).trim().split("\n").filter(Boolean);
  const own = status ? later.findIndex(sha => {
    try { return (JSON.parse(snapshot(repo, sha).read(seedPath)) as BoardData).statuses.includes(status.code); }
    catch { return false; }
  }) : -1;
  return code.some(commit => own === -1 || later.indexOf(commit.sha) < own);
}

function namedLine(tree: ReturnType<typeof snapshot>, field: string, pages: Map<string, OpenPage>) {
  const ref = /([\w./@()[\]-]+):(\d+)/.exec(field);
  if (!ref || !/\.[cm]?[jt]sx?$/.test(ref[1])) return false;
  const file = ref[1].replace(/^\.\//, "");
  const source = tree.read(file);
  if (!source.split("\n")[Number(ref[2]) - 1]?.trim()) return false;
  if (Object.values(statusWords).filter(words => shows(source, words)).length < 3) return false;
  const files = [...tree.files];
  const routes = new Set(["/", ...Array.from(pages.values(), page => page.path)].map(url => routeFile(files, url)));
  const aliases = pathAliases(tree);
  return [...routes].some(route => route && usedFiles(route, tree.read, path => tree.files.has(path), aliases).has(file));
}

export async function checkStatusWords(repo: string, head: string) {
  const tree = snapshot(repo, head);
  const path = notePath("p2.2");
  const raw = tree.read(path);
  const fields = note(raw);
  const status = learnerStatus(fields["What I changed by hand"]);
  const data: BoardData = JSON.parse(tree.read(seedPath));
  const history = predictionHistory(repo, head, path);
  const original = history.prediction && snapshot(repo, history.prediction).read(seedPath);
  let starts = false;
  let home = "";
  const pages = new Map<string, OpenPage>();
  let custom = statusProblem(status, data);
  const customHint = "Add your words where the code decides a status's words.";
  if (!custom && status) custom = `The board does not show "${status.words}" for your status. ${customHint}`;

  await withTree({ repo }, head, async dir => {
    const first = await renderBoard(dir, "check", async base => {
      await readStatusPages(base, data.tickets, pages);
    });
    starts = first.status === 200;
    home = readPage(first.html).text;
    if (!starts || !status || statusProblem(status, data) || !data.tickets.length) return;
    const added = addStatusTicket(data, status.code);
    await writeFile(join(dir, seedPath), JSON.stringify(added));
    const second = await renderBoard(dir, "check", async base => {
      const board = await fetchPage(base, "check");
      if (board?.status !== 200) return;
      const ticket = added.tickets[added.tickets.length - 1];
      const links = ticketLinks(board.html, base, [ticket]);
      return openTicket(base, links.get(ticket.id) ?? [], ticket.subject);
    });
    if (second.status === 200) {
      if (!shows(second.visited?.text, status.words)) {
        custom = `Your ticket T-990's page does not show "${status.words}". ${customHint}`;
      } else if (shows(readPage(second.html).text, status.words)) {
        custom = "";
      }
    }
  }, "copy").catch(() => { /* Keep results from completed renders. */ });

  const missing = ticketWordsProblem(data.tickets, home, pages, status);
  return [
    result("P2.2-V1", starts ? "" : "Run npm run smoke and fix the first error it prints."),
    result("P2.2-V2", missing),
    result("P2.2-V3", builtAfterPrediction(repo, head, history.prediction, history.code, status) ? "" : "Save and send your P2.2 prediction before the first code change."),
    result("P2.2-V4", namedLine(tree, fields["What happened"], pages) ? "" :
      "Name the file and line where the code decides a status's words, like `src/domain/status.ts:3`."),
    result("P2.2-V5", custom),
    result("P2.2-V6", status && original && ticketsBack(JSON.parse(original), data, status.code) ? "" :
      "Put the tickets in `src/seed/tickets.json` back exactly as they were; only your status is new."),
    result("P2.2-V7", unfinishedNote(raw)),
  ];
}
