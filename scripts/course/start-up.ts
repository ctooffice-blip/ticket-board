import { parseArgs } from "node:util";
import { account, currentLearner, writeLearner } from "../learner";

const { values } = parseArgs({ options: { owner: { type: "string" }, "dry-run": { type: "boolean" } } });
if (!values.owner) throw new Error("Supply --owner <account>.");
const learner = account(values.owner);
if (["template", "local-learner"].includes(learner)) throw new Error("Choose your own account name.");
if (currentLearner() !== "template") {
  console.log("Learner already set. Nothing to do.");
} else {
  console.log("Write course/learner.json for " + learner);
  if (!values["dry-run"]) writeLearner(learner);
}
