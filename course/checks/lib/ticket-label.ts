import { isCode } from "./history";
import { compact } from "./text";

function strings(lines: string[]) {
  const values = new Set<string>();
  const add = (text: string) => {
    const value = compact(text);
    if ((value.match(/\p{L}/gu)?.length ?? 0) >= 3) values.add(value);
  };
  for (const line of lines) {
    for (const m of line.matchAll(/(["'`])((?:\\.|(?!\1).)*)\1/g)) add(m[2].replace(/\\(["'`\\])/g, "$1"));
    for (const m of line.matchAll(/[>}]([^<>{}]+)(?=<|\{|$)/g)) add(m[1]);
    if (/^[^<>{}="'`;]+$/.test(line)) add(line);
  }
  return values;
}

export function labelProblem(built: boolean, label: { paths: string[]; message: string } | undefined, diff: string, page: string) {
  const problems: string[] = [];
  if (!built || !label) problems.push("Save and send the label change after the commit that builds the ticket pages.");
  if (!label) return problems.join(" ");
  if (label.message.startsWith("Hand in")) problems.push("Save the label with your own commit message that says why.");
  if (label.paths.length !== 1 || !isCode(label.paths[0])) problems.push("Save just one code file in the label commit.");
  const added: string[] = [], removed: string[] = [];
  let size = 0;
  let inHunk = false;
  for (const line of diff.split("\n")) {
    const hunk = /^@@ -\d+(?:,(\d+))? \+\d+(?:,(\d+))? @@/.exec(line);
    if (hunk) {
      inHunk = true;
      size += Math.max(Number(hunk[1] ?? 1), Number(hunk[2] ?? 1));
    } else if (inHunk && line.startsWith("+")) added.push(line.slice(1));
    else if (inHunk && line.startsWith("-")) removed.push(line.slice(1));
  }
  if (!size || Math.max(size, added.length, removed.length) > 2) problems.push("Change one or two lines in the label commit.");
  const old = strings(removed);
  if (![...strings(added)].some(s => !old.has(s) && page.includes(s)))
    problems.push("Show the new label from your commit on the chosen ticket's page.");
  return problems.join(" ");
}
