# Files shared with the support desk starter

Some files here come from the support desk starter used in the next course. This list names each one, its source path
in that starter and the starter's commit, so they can be brought up to date together.

| Board file | Source file in the desk starter | Source commit | Changed or as is |
| --- | --- | --- | --- |
| `.nvmrc` | `.nvmrc` | `055b7b2` | As is |
| `.devcontainer/devcontainer.json` | `.devcontainer/devcontainer.json` | `055b7b2` | Board name, port label, and the install command (packages, both assistants' editor extensions, Claude Code's terminal tool). The desk starter may take the same set-up with its own name and port label |
| `.github/workflows/start-up.yml` | `.github/workflows/start-up.yml` | `055b7b2` | Set only the learner name |
| `.github/workflows/board-starts.yml` | `.github/workflows/desk-starts.yml` | `055b7b2` | Board name |
| `.github/workflows/course-checks.yml` | `.github/workflows/course-checks.yml` | `055b7b2` | Check notes on push to main |
| `AGENTS.md` | `CLAUDE.md` | `055b7b2` | Board commands, folders and packages |
| `CLAUDE.md` | `CLAUDE.md` | `055b7b2` | Board commands, folders and packages |
| `course/learner.json` | `course/learner.json` | `055b7b2` | Starter learner name |
| `course/secrets-list.txt` | `course/secrets-list.txt` | `055b7b2` | As is |
| `app/layout.tsx` | `app/layout.tsx` | `055b7b2` | Settings title and plain layout |
| `app/api/health/route.ts` | `app/api/health/route.ts` | `055b7b2` | As is |
| `app/api/version/route.ts` | `app/api/version/` | `f2eb592` | New here; the desk starter's `app/api/version/` is only a placeholder at `f2eb592`; it is to get the same |
| `next.config.ts` | `next.config.ts` | `055b7b2` | Removed database packages |
| `tsconfig.json` | `tsconfig.json` | `055b7b2` | Removed desk data folder |
| `vitest.config.ts` | `vitest.config.ts` | `055b7b2` | Removed session setting |
| `tests/setup-config.test.ts` | `tests/setup-config.test.ts` | `055b7b2` | Exact-port launcher: `npm run dev` stops with one line when the port is busy (`scripts/dev.mjs`, `scripts/port.mjs`, new here; the desk starter is to get the same rule) |
| `scripts/next.mjs` | `scripts/next.mjs` | `055b7b2` | Board comment |
| `scripts/smoke.ts` | `scripts/smoke.ts` | `055b7b2` | Check the name on the board |
| `scripts/serve-board.ts` | `scripts/smoke.ts` | `055b7b2` | Share build, start, fetch and stop with the checks |
| `scripts/learner.ts` | `scripts/learner.ts` | `055b7b2` | Keep account validation and the learner file |
| `scripts/course/start-up.ts` | `scripts/course/start-up.ts`, `scripts/course/setup-learner.ts` | `055b7b2` | Set the name once and support a preview |
| `scripts/course/tutor.ts` | `scripts/course/tutor.ts` | `055b7b2` | As is |
| `scripts/course/check.ts` | `scripts/course/check.ts` | `055b7b2` | Root base, push selection and board checks |
| `course/checks/registry.ts` | `course/checks/registry.ts` | `055b7b2` | Select board notes |
| `course/checks/p1-0.ts` | `course/checks/a1-0.ts` | `055b7b2` | Board smoke run and learner rows |
| `course/checks/lib/repository.ts` | `course/checks/lib/repository.ts` | `055b7b2` | Keep Git reads and changes |
| `course/checks/lib/worktree.ts` | `course/checks/lib/repository.ts` | `055b7b2` | Isolate the checked board and its packages |
| `course/checks/lib/run.ts` | `course/checks/lib/repository.ts` | `055b7b2` | Drop desk-specific environment settings |
| `course/checks/lib/markdown.ts` | `course/checks/lib/markdown.ts` | `055b7b2` | Keep section and word parsing |
| `course/checks/lib/result.ts` | `course/checks/lib/result.ts` | `055b7b2` | Remove family field |
| `course/checks/lib/labels.ts` | `course/checks/lib/labels.ts` | `055b7b2` | Board labels |
| `course/checks/lib/uncommitted.ts` | `course/checks/lib/uncommitted.ts` | `055b7b2` | As is |
| `course/checks/lib/uncommitted.test.ts` | `course/checks/lib/uncommitted.test.ts` | `055b7b2` | Board note path |
