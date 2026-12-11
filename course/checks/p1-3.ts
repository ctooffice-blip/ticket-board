import type { BoardData, BoardSettings } from "../../src/domain/board";
import { commits } from "./lib/commits";
import { clean } from "./lib/markdown";
import { unfinishedNote } from "./lib/note";
import { fileAt, snapshot } from "./lib/repository";
import { result } from "./lib/result";
import { readPage } from "./lib/text";

const settingsPath = "config/board.settings.json";
const visitMessage = "That link does not open your board for other people. On the host, press Visit on your project and paste that short link.";
const maxRedirects = 5;
const waitMessage = "If you sent it just now, wait a minute and run the check again.";

function settingsAt(repo: string, ref: string): BoardSettings {
  try {
    const settings = JSON.parse(fileAt(repo, ref, settingsPath));
    return {
      name: typeof settings.name === "string" ? settings.name : "",
      categories: Array.isArray(settings.categories)
        ? settings.categories.filter((value: unknown) => typeof value === "string" && value.trim())
        : [],
    };
  } catch {
    return { name: "", categories: [] };
  }
}

function categoryRows(repo: string, base: string, head: string) {
  const history = commits(repo, base, head);
  const prediction = history.findIndex(commit => commit.p13Prediction);
  const later = prediction < 0 ? [] : history.slice(prediction + 1);
  const settingsCommits = later.filter(change => change.paths.includes(settingsPath));
  const commit = settingsCommits.at(-1);
  if (!commit) {
    const problem = prediction < 0
      ? "Fill What I predicted in your P1.3 note, then save and send it before your categories."
      : "Add your own categories to `config/board.settings.json`, then save and send them after your prediction.";
    return { order: problem, categories: problem, added: [] };
  }

  const before = settingsAt(repo, history[prediction].sha).categories;
  const after = settingsAt(repo, commit.sha).categories;
  const added = after.filter(category => !before.includes(category));
  for (const change of settingsCommits) {
    if (change.paths.length !== 1) {
      return { order: "", added, categories: "Save the settings file in a commit of its own, with nothing else in it." };
    }
    if (change.message.startsWith("Hand in")) {
      return { order: "", added, categories: "Save your categories with your own `git commit` and a message that says why." };
    }
  }
  let categories = "";
  if (!added.length) categories = "Add at least one category of your own to the list.";
  else {
    const data: BoardData = JSON.parse(fileAt(repo, commit.sha, "src/seed/tickets.json"));
    const missing = new Set(data.tickets.map(ticket => ticket.category).filter(category => !after.includes(category)));
    if (missing.size) categories = "Keep the categories your tickets use: " + [...missing].join(", ") + ".";
  }
  return { order: "", categories, added };
}

function firstLink(raw: string, allowLocalhost: boolean) {
  for (const match of clean(raw).matchAll(/\bhttps?:\/\/[^\s<>"`\])]+/gi)) {
    const link = match[0].replace(/[.,;:!?]+$/, "");
    const url = URL.parse(link);
    if (!url) continue;
    const host = url.hostname.replace(/\.$/, "");
    if (url.protocol === "https:" && host !== "github.com" && !host.endsWith(".githubusercontent.com")) return { link, host };
    if (allowLocalhost && url.protocol === "http:" && host === "127.0.0.1" && url.port) return { link, host };
  }
}

async function livePage(address: ReturnType<typeof firstLink>, fetchPage: typeof fetch) {
  if (!address) return { text: "", problem: "Paste your live link under What happened." };
  if (address.host.endsWith(".github.dev")) {
    return { text: "", problem: "That link is your codespace's private preview: only you can open it. Paste the link your host gave you." };
  }
  try {
    const host = new URL(address.link).host;
    let link = address.link;
    for (let hops = 0; hops <= maxRedirects; hops++) {
      const response = await fetchPage(link, { redirect: "manual", signal: AbortSignal.timeout(15_000) });
      if (response.status === 200) return { text: readPage(await response.text()).text.toLowerCase(), problem: "" };
      await response.body?.cancel();
      if (response.status === 401) return { text: "", problem: visitMessage };
      if (![301, 302, 303, 307, 308].includes(response.status)) break;
      const location = response.headers.get("location");
      const next = location && URL.parse(location, link);
      if (!next || next.host !== host || !["http:", "https:"].includes(next.protocol) || hops === maxRedirects)
        return { text: "", problem: visitMessage };
      link = next.href;
    }
  } catch {
    // A timeout and an unavailable host give the learner the same next step.
  }
  return { text: "", problem: "Your live link did not answer. " + waitMessage };
}

export async function checkOnline(repo: string, base: string, head: string, fetchPage = fetch, { allowLocalhost = false } = {}) {
  const raw = snapshot(repo, head).read("course/p1/p1.3.md");
  const history = categoryRows(repo, base, head);
  const page = await livePage(firstLink(raw, allowLocalhost), fetchPage);
  const name = settingsAt(repo, head).name;
  const missing = [name, ...history.added].find(value => !value || !page.text.includes(value.toLowerCase()));
  const visible = missing === undefined ? "" : "Your live board does not show " + (missing || "its name") + " yet. " + waitMessage;
  return [
    result("P1.3-V1", unfinishedNote(raw)),
    result("P1.3-V2", history.order),
    result("P1.3-V3", history.categories),
    result("P1.3-V4", page.problem),
    result("P1.3-V5", page.problem || visible),
  ];
}
