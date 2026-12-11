import { readFileSync } from "node:fs";
import { join } from "node:path";

function jsonProblem(file, source, message) {
  const suffix = /(?: in JSON)? at position (\d+)(?: \(line (\d+) column (\d+)\))?$/.exec(message);
  let location;
  if (suffix?.[2]) {
    location = suffix[2] + ":" + suffix[3];
  } else {
    // V8 omits the position for unexpected EOF and some token errors.
    const offset = suffix ? Number(suffix[1]) : message === "Unexpected end of JSON input" ? source.length : 0;
    const lines = source.slice(0, offset).split(/\r\n|\r|\n/);
    location = lines.length + ":" + (lines.at(-1).length + 1);
  }
  const reason = suffix ? message.slice(0, suffix.index) : message;
  const line = reason.replace(/[\r\n\u2028\u2029]+/g, " ").replace(/\.$/, "");
  return `${file}:${location} is not valid JSON. ${line}.`;
}

export function checkDataFiles(root = process.cwd()) {
  for (const file of ["src/seed/tickets.json", "config/board.settings.json"]) {
    let source;
    try {
      source = readFileSync(join(root, file), "utf8");
    } catch (error) {
      if (error.code === "ENOENT") return `${file} is missing. Put it back from git with this command: git checkout -- ${file}`;
      return `${file} could not be read (${error.code}).`;
    }
    try {
      JSON.parse(source);
    } catch (error) {
      return jsonProblem(file, source, error.message);
    }
  }
  return "";
}
