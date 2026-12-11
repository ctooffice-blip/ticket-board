import { sections, wordCount } from "./markdown";

export const fields = ["What I asked for", "What I predicted", "What happened", "In my own words", "What I changed by hand", "Time"] as const;
export function note(raw: string) {
  const headings = sections(raw);
  return Object.fromEntries(fields.map(field => [
    field, headings.find(h => h.level === 2 && h.name === field.toLowerCase())?.direct.trim() ?? "",
  ]));
}
export function filled(value: string) {
  return wordCount(value) >= 3;
}
export function noteProblem(values: ReturnType<typeof note>) {
  for (const field of fields) {
    if (field === "Time" ? !/\b\d+(?:\.\d+)?\b/.test(values[field]) : !filled(values[field]))
      return field === "Time" ? "Write the number of minutes under Time." : "Write a few words under " + field + ".";
  }
  return "";
}
// An empty result means every field is finished. Otherwise the result explains the first unfinished field.
export function unfinishedNote(raw: string) {
  return noteProblem(note(raw));
}
