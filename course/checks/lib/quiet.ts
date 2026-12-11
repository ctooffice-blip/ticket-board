import { lines } from "./labels";
import { unfinishedNote } from "./note";

export function trainingReport(page: string, rows: Parameters<typeof lines>[0], noteAtHead: string, changed: boolean) {
  const output = lines(rows);
  if (changed && unfinishedNote(noteAtHead)) {
    output.push(`Your ${page.toUpperCase()} note is not finished yet, so these rows do not count yet. They count when every field of your note is filled.`);
    return { lines: output, fails: false };
  }
  return { lines: output, fails: rows.some(row => !row.pass) };
}
