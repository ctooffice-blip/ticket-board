import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

const file = "course/learner.json";
export function account(value: string) {
  const name = value.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{0,38}$/.test(name))
    throw new Error("Use an account name of 1–39 letters, digits or hyphens.");
  return name;
}
export function currentLearner(): string {
  return account(JSON.parse(readFileSync(file, "utf8")).learner);
}
export function writeLearner(learner: string) {
  const temp = file + "." + randomUUID();
  writeFileSync(temp, JSON.stringify({ learner }) + "\n");
  renameSync(temp, file);
}
