import { spawn } from "node:child_process";

export function run(tree: string, command: string, args: string[], timeout = 120000) {
  const env = { ...process.env, CI: "1" };
  for (const key of [
    "VITEST",
    "VITEST_WORKER_ID",
    "VITEST_POOL_ID",
    "VITEST_MODE",
    "NODE_V8_COVERAGE",
  ])
    delete (env as NodeJS.ProcessEnv)[key];
  return new Promise<{ ok: boolean; output: string; timedOut: boolean }>((done, reject) => {
    const child = spawn(command, args, {
      cwd: tree,
      env,
      detached: process.platform !== "win32",
      stdio: ["ignore", "pipe", "pipe"],
    });
    let output = "",
      timedOut = false;
    const collect = (data: Buffer) => {
      output = (output + data.toString()).slice(-16000);
    };
    child.stdout.on("data", collect);
    child.stderr.on("data", collect);
    const timer = setTimeout(() => {
      timedOut = true;
      if (process.platform !== "win32" && child.pid) {
        try {
          process.kill(-child.pid, "SIGKILL");
        } catch {
          /* The process already finished. */
        }
      } else child.kill("SIGKILL");
    }, timeout);
    child.on("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      done({ ok: code === 0, output, timedOut });
    });
  });
}
