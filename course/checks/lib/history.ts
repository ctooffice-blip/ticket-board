export type Commit = {
  sha: string;
  message: string;
  paths: string[];
  p11Prediction: boolean;
  p12Prediction: boolean;
  p13Prediction: boolean;
};

export function isCode(path: string) {
  return path === "package.json" || /^(app|tests)\//.test(path) || (path.startsWith("src/") && !path.startsWith("src/seed/"));
}
export function predictionProblem(history: Commit[]) {
  const firstCode = history.findIndex(c => c.paths.some(isCode));
  if (firstCode < 0) return "There is no code change yet.";
  const prediction = history.findIndex(c => c.p11Prediction);
  if (prediction === firstCode) return "The prediction and code are in the same commit, hand in the prediction first.";
  return prediction >= 0 && prediction < firstCode ? "" : "Hand in your request and prediction before the first code change.";
}
export function secondHistory(history: Commit[]) {
  const start = history.findIndex(c => c.p12Prediction);
  const later = start < 0 ? [] : history.slice(start + 1);
  const hand = later.findLast(c => /P1\.2/i.test(c.message) && /by hand/i.test(c.message));
  return { started: start >= 0, built: history.slice(0, start + 1), later, hand };
}
type SecondHistory = ReturnType<typeof secondHistory>;
export function handPaths(hand: Commit) {
  return hand.paths.filter(path => !/^course\/p1\/[^/]+\.md$/.test(path) && path !== "course/time-log.md");
}
export function handProblem({ started, hand }: SecondHistory) {
  if (!started) return "Hand in your prediction first.";
  if (!hand) return "Hand in the empty-column words with --by-hand.";
  return handPaths(hand).length === 1 ? "" : "Hand in just the one file you changed by hand.";
}
export function foundProblem(
  { started, built, later, hand }: SecondHistory,
  field: string,
  files: Set<string>,
  count: string,
  predictionFiles: Set<string>,
) {
  if (!started) return "Hand in your prediction first.";
  const paths = Array.from(field.matchAll(/`([^`\n]+)`/g), match => match[1].replace(/^\.\//, "")).filter(isCode);
  const changes = later.filter(c => c !== hand);
  if (paths.some(path => files.has(path) && changes.some(c => c.paths.includes(path)))) return "";

  if (paths.length && count === "" && !changes.some(c => c.paths.some(isCode))) {
    if (paths.some(path => predictionFiles.has(path) && built.some(c => c.paths.includes(path)))) return "";
    return "The file you named was not changed while the board was built. Search the project for where the count is shown and name that file.";
  }
  return "Under What happened, put the path of the file changed for the count in backticks.";
}
