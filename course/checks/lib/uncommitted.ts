// `npm run check` reads the last commit, not the files on disk. Say so when the two differ.
export function uncommittedWarning(porcelain: string) {
  const paths = porcelain
    .split("\n")
    .filter((line) => line.trim())
    .map((line) => line.slice(3));
  if (!paths.length) return "";
  const shown = paths.slice(0, 5).join(", ") + (paths.length > 5 ? ", …" : "");
  return (
    `WARNING: ${paths.length} changed file${paths.length === 1 ? " is" : "s are"} not committed (${shown}). ` +
    "The check reads your last commit, so it does not see these changes. Commit them, then run the check again."
  );
}
