import {
  constants,
  cpSync,
  realpathSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

import { git } from "./repository";

export async function withTree<T>(
  ctx: { repo: string },
  ref: string,
  inspect: (tree: string, temp: string) => Promise<T>,
  dependencies: "link" | "copy" = "link",
) {
  const temp = mkdtempSync(join(tmpdir(), "board-check-"));
  const tree = join(temp, "tree");
  let attached = false;
  try {
    git(ctx.repo, "worktree", "add", "--quiet", "--detach", tree, ref);
    attached = true;
    const installed = resolve(ctx.repo, "node_modules");
    const modules = join(tree, "node_modules");
    if (dependencies === "copy") {
      // The production build resolves packages only inside its project root.
      cpSync(realpathSync(installed), modules, {
        recursive: true,
        verbatimSymlinks: true,
        mode: constants.COPYFILE_FICLONE,
      });
    } else symlinkSync(installed, modules, "dir");
    return await inspect(tree, temp);
  } finally {
    try {
      if (attached) git(ctx.repo, "worktree", "remove", "--force", tree);
    } finally {
      rmSync(temp, { recursive: true, force: true });
    }
  }
}
