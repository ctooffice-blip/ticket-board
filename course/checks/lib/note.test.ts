import { expect, it } from "vitest";

it("reads six fields, ignores hints and reports the first field still needing words", async () => {
  const { note, noteProblem, fields } = await import("./note");
  const raw = fields.map(field => "## " + field + "\r\n<!-- sample words here -->\r\n" +
    (field === "Time" ? "25 minutes" : "Tiles fit together")).join("\r\n");
  expect(noteProblem(note(raw))).toBe("");
  expect(noteProblem(note(raw.replace("Tiles fit together", "I am a")))).toContain("What I asked for");
  expect(noteProblem(note(raw.replace("25 minutes", "some minutes")))).toContain("Time");
});

it("treats the counts hint in the P1.2 form as an empty answer", async () => {
  const { readFileSync } = await import("node:fs");
  const { note } = await import("./note");
  // A copy of the P1.2 form as the starter ships it: the learner's own note changes once they fill it in.
  const raw = readFileSync(new URL("./fixtures/p1.2-form.md", import.meta.url), "utf8");
  expect(raw).toContain("If the board already showed the counts, say so and that you asked for nothing.");
  expect(note(raw)["What I asked for"]).toBe("");
});

it("counts a note only when all six fields have answers outside the template comments", async () => {
  const { fields, unfinishedNote } = await import("./note");
  const form = (answer: (field: string) => string) =>
    fields.map(field => "## " + field + "\n" + answer(field)).join("\n\n");
  const comment = "<!-- Write at least 3 words here. -->";
  const complete = form(field => comment + "\n" + (field === "Time" ? "25 minutes" : "Tiles fit together"));
  expect(unfinishedNote(form(() => comment))).toBeTruthy();
  expect(unfinishedNote(complete.replace("Tiles fit together", "Tiles fit"))).toBeTruthy();
  expect(unfinishedNote(complete.replace("25 minutes", "some minutes"))).toBeTruthy();
  expect(unfinishedNote(complete)).toBeFalsy();
});
