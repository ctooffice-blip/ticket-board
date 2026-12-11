export const trainings = ["p1.0", "p1.1", "p1.2", "p1.3", "p2.1", "p2.2", "p2.3"];

export function notePath(page: string) {
  return "course/" + page.split(".")[0] + "/" + page + ".md";
}

export function select(paths: string[]) {
  return trainings.slice(1).filter(page => paths.includes(notePath(page)));
}

export function boardOptions(selected: string[]) {
  return { emptyColumn: selected.includes("p1.1") };
}
