import { notePath } from "../../course/checks/registry";

const commitAndPush = 'git commit -m "<why>"\ngit push origin main';
export const manual = "git add -A\n" + commitAndPush;
export const p13Manual = "P1.3 is handed in by hand: add only the file the step names.\n" +
  'git add -- "<file>"\n' + commitAndPush;
export const localSave = "This copy is not on GitHub yet. Your work is saved in a commit.";
export const broughtIn = "Brought in the board's start-up change from GitHub first.";
export const askCoach = "GitHub has changes this copy does not have. Ask your coach.";
export const learnerPath = "course/learner.json";

export function isOnlyStartUpChange(incoming: string[][], learnerTouched: boolean) {
  return incoming.length === 1 && incoming[0].length === 1 && incoming[0][0] === learnerPath && !learnerTouched;
}

export function sendFailure(stderr: string) {
  const lines = stderr.trimEnd().split("\n");
  const firstError = lines.find(line => /^(?:fatal:|error:|remote: (?:error:|fatal:)| *! )/.test(line)) ?? lines[0];
  return "Your work is saved in a commit, but it could not be sent. Ask your coach.\nDetails:\n" + firstError;
}

export function message(page: string, hand: boolean) {
  return "Hand in " + page.toUpperCase() + (hand ? " (by hand)" : "");
}

export function noteLink(remote: string, sha: string, short: string, page: string) {
  const match = /^(?:https:\/\/github\.com\/|ssh:\/\/(?:git@)?github\.com\/|git@github\.com:)([\w-]+)\/([\w.-]+?)\/?$/i.exec(remote);
  const path = notePath(page);
  if (!match) return "No GitHub copy yet. Your note at this commit: " + short + " " + path;
  return "https://github.com/" + match[1] + "/" + match[2].replace(/\.git$/, "") + "/blob/" + sha + "/" + path;
}
