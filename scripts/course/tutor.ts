import { writeFileSync } from "node:fs";
const mode = process.argv[2];
if (!["on", "off"].includes(mode) || process.argv.length !== 3)
  throw new Error("Use npm run tutor -- on or off.");
writeFileSync("course/tutor-mode", mode + "\n");
console.log("Tutor mode is " + mode + ".");
