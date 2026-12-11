import { readFileSync } from "node:fs";
import { compact, readPage } from "../course/checks/lib/text";
import { checkDataFiles } from "./data-files.mjs";
import { renderBoard } from "./serve-board";

const problem = checkDataFiles();
if (problem) {
  console.error(problem);
  process.exit(1);
}

const settings = JSON.parse(readFileSync("config/board.settings.json", "utf8"));
const page = await renderBoard(process.cwd(), "smoke");
if (page.status !== 200 || !readPage(page.html).text.includes(compact(settings.name))) {
  throw new Error("The board page must show the name from settings.");
}
console.log("Smoke passed. Health and board loaded. Server stopped.");
