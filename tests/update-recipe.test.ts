import { execFileSync } from "node:child_process";
import { expect, it } from "vitest";

const rename = { renameStatus: { from: "old_code", to: "new_code" } };
const drop = { dropCommaAfter: { ticket: "T-2", field: "subject" } };
const steps = [rename, drop];
const subject = JSON.stringify('A "quote", a } and the text "old_code"');
const seed = [
  '{ "statuses": ["old_code"], "tickets": [',
  '  {"id":"T-1","subject":"First","status":"old_code"},',
  '  {"subject":' + subject,
  '    , "id":"T-2", "status":"old_code"}',
  ']}',
].join("\r\n");

it.each([
  ["keeps a one-line status list", seed],
  ["keeps a multiline list and the learner's own code", seed.replace('["old_code"]', '[\n  "old_code",\n  "own_code"\n]')],
])("%s", async (_name, text) => {
  const { applySteps } = await import("../scripts/course/update-recipe");
  const { text: result, faultLine } = applySteps(text, steps);
  expect(result).toBe(text.replaceAll('"old_code"', '"new_code"').replace('    , "id"', '     "id"'));
  expect(faultLine).toBe(text.split('\n').findIndex(line => line.includes(', "id":"T-2"')) + 1);
  expect(() => JSON.parse(result)).toThrow();
});

it("finds the comma after an escaped quote in the requested ticket", async () => {
  const { applySteps } = await import("../scripts/course/update-recipe");
  const result = applySteps(seed, [drop]);
  expect(result).toEqual({ text: seed.replace('    ,', '    '), faultLine: 4 });
});

it.each([
  ["refuses a destination code already in use", seed.replace("First", "new_code"), steps, "Your board already uses the code new_code. Ask your coach."],
  ["refuses a missing source code", seed.replaceAll("old_code", "other"), steps, "old_code"],
  ["refuses a missing ticket", seed.replace("T-2", "T-3"), steps, "T-2"],
  ["refuses a missing field", seed.replace('"subject":' + subject, '"title":' + subject), steps, "subject"],
  ["refuses a field with no following comma", seed, [{ dropCommaAfter: { ticket: "T-2", field: "status" } }], "comma"],
  ["refuses a result that still parses", seed, [rename], "still parses"],
] as const)("%s", async (_name, text, recipeSteps, message) => {
  const { applySteps } = await import("../scripts/course/update-recipe");
  expect(() => applySteps(text, recipeSteps)).toThrow(message);
});

it("no step kind can write under course/pN/ when applying steps to seed text", () => {
  // Run every kind with seed text alone and no filesystem write permission.
  const program = `
    import { applySteps } from "./scripts/course/update-recipe.ts";
    const { seed, steps } = JSON.parse(process.argv[1]);
    console.log(JSON.stringify(applySteps(seed, steps)));
  `;
  const output = execFileSync(process.execPath, ["--permission", "--allow-worker", "--allow-fs-read=*",
    "--import", import.meta.resolve("tsx"), "--input-type=module", "--eval", program, JSON.stringify({ seed, steps })],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, TSX_DISABLE_CACHE: "1" } });
  expect(JSON.parse(output)).toEqual({
    text: seed.replaceAll('"old_code"', '"new_code"').replace('    , "id"', '     "id"'),
    faultLine: 4,
  });
});

it("accepts exactly renameStatus and dropCommaAfter and refuses other step keys as not valid", async () => {
  const { readRecipe, stepValidators } = await import("../scripts/course/update-recipe");
  // For 02g setField and 02h addFile, update this list and exercise the new kind in the
  // write-protection test. The notes are the learner's own words, and the checks read them.
  expect(Object.keys(stepValidators).sort()).toEqual(["dropCommaAfter", "renameStatus"]);
  const recipe = { page: "p2.3", message: "Change codes", steps };
  expect(readRecipe(JSON.stringify(recipe), recipe.page)).toEqual(recipe);
  for (const step of [{ setField: {} }, { addFile: {} }, { unknown: {} }, { constructor: {} }, { ...rename, addFile: {} }]) {
    const raw = JSON.stringify({ ...recipe, steps: [step] });
    expect(() => readRecipe(raw, recipe.page)).toThrow(/^The course update recipe is not valid for p2\.3\.$/);
  }
});
