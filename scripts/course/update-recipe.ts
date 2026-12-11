import ts from "typescript";
import { property, ticketObjects } from "../../course/checks/lib/ticket-pages";

type Rename = { from: string; to: string };
type DropComma = { ticket: string; field: string };
type Step = { renameStatus: Rename } | { dropCommaAfter: DropComma };
export type Recipe = { page: string; message: string; steps: Step[] };

const object = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
const string = (value: unknown): value is string => typeof value === "string" && value.length > 0;
export const stepValidators = {
  renameStatus: (value: unknown) => object(value) && string(value.from) && string(value.to),
  dropCommaAfter: (value: unknown) => object(value) && string(value.ticket) && string(value.field),
};

function validStep(step: unknown): step is Step {
  if (!object(step) || Object.keys(step).length !== 1) return false;
  return Object.entries(stepValidators).some(([kind, validate]) => validate(step[kind]));
}

export function updateCommit(author: "support lead" | "learner", message: string, parent: NodeJS.ProcessEnv) {
  const env = { ...parent };
  for (const key of Object.keys(env)) {
    if (key.startsWith("GIT_COMMITTER_") || (author === "learner" && key.startsWith("GIT_AUTHOR_"))) delete env[key];
  }
  if (author === "learner") return { env, message: "Support lead: " + message };
  env.GIT_AUTHOR_NAME = "Support lead";
  env.GIT_AUTHOR_EMAIL = "support-lead@example.com";
  return { env, message };
}

export function readRecipe(raw: string, page: string): Recipe {
  const value = JSON.parse(raw);
  if (!object(value) || value.page !== page || !string(value.message)
    || !Array.isArray(value.steps) || !value.steps.every(validStep)) {
    throw new Error("The course update recipe is not valid for " + page + ".");
  }
  return { page, message: value.message, steps: value.steps };
}

function renameStatus(text: string, { from, to }: Rename) {
  if (text.includes(to)) throw new Error(`Your board already uses the code ${to}. Ask your coach.`);
  const oldToken = JSON.stringify(from);
  const renamed = text.replace(/"(?:\\.|[^"\\])*"/g, token => token === oldToken ? JSON.stringify(to) : token);
  if (renamed === text) throw new Error(`The seed does not contain the code ${from}.`);
  return renamed;
}

function commaOffset(text: string, { ticket, field }: DropComma) {
  // Read string boundaries from the syntax tree so punctuation inside a subject stays untouched.
  const { objects } = ticketObjects(text);
  const entry = objects.find(element => {
    const id = property(element, "id");
    return id && ts.isStringLiteral(id) && id.text === ticket;
  });
  if (!entry) throw new Error(`The seed does not contain ticket ${ticket}.`);
  const value = property(entry, field);
  if (!value || !ts.isStringLiteral(value)) throw new Error(`Ticket ${ticket} has no string field named ${field}.`);
  const match = /^[ \t\r\n]*,/.exec(text.slice(value.end));
  if (!match) throw new Error(`The field ${field} in ticket ${ticket} has no following comma.`);
  return value.end + match[0].length - 1;
}

export function applySteps(text: string, steps: readonly Step[]) {
  try { JSON.parse(text); } catch { throw new Error("The seed must parse before the update."); }
  let faultLine = 0;
  for (const step of steps) {
    if ("renameStatus" in step) {
      text = renameStatus(text, step.renameStatus);
    } else {
      const index = commaOffset(text, step.dropCommaAfter);
      faultLine = text.slice(0, index).split(/\r\n|\r|\n/).length;
      text = text.slice(0, index) + text.slice(index + 1);
    }
  }
  try { JSON.parse(text); } catch { return { text, faultLine }; }
  throw new Error("The updated seed still parses as JSON.");
}
