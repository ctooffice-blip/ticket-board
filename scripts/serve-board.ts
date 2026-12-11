import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { checkDataFiles } from "./data-files.mjs";

async function freePort() {
  const socket = createServer();
  socket.listen(0, "127.0.0.1");
  await once(socket, "listening");
  const address = socket.address();
  await new Promise<void>((done, fail) => socket.close(error => error ? fail(error) : done()));
  if (!address || typeof address === "string") throw new Error("Could not select a local port.");
  return String(address.port);
}

type Mode = "check" | "smoke";

type Page = { status: number; html: string };

export async function fetchPage(base: string, mode: Mode, fetchLocal = fetch) {
  if (mode === "smoke") {
    const health = await fetchLocal(base + "/api/health", { signal: AbortSignal.timeout(2000) });
    if (!health.ok || (await health.json()).ok !== true) return null;
  }
  const response = await fetchLocal(base + "/", { redirect: "manual", signal: AbortSignal.timeout(15000) });
  return { status: response.status, html: await response.text() };
}

// Build once, read the page from the running board, then stop the server.
export async function renderBoard<T = never>(cwd: string, mode: Mode,
  visit?: (base: string) => Promise<T>): Promise<Page & { visited?: T }> {
  const problem = checkDataFiles(cwd);
  if (problem) throw new Error(problem);

  const next = resolve(cwd, "node_modules/next/dist/bin/next");
  const env = { ...process.env, NEXT_TELEMETRY_DISABLED: "1" };
  const options = { cwd, env, stdio: mode === "check" ? "ignore" as const : "inherit" as const };
  const build = spawn(process.execPath, [next, "build"], options);
  if ((await once(build, "exit"))[0] !== 0) throw new Error("The board build failed.");

  const port = await freePort();
  const base = "http://127.0.0.1:" + port;
  let server: ChildProcess | undefined;
  try {
    server = spawn(process.execPath, [next, "start", "-H", "127.0.0.1", "-p", port], options);
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      if (server.exitCode !== null || server.signalCode !== null) throw new Error("The board stopped during startup.");
      const page = await fetchPage(base, mode).catch(() => null);
      if (page) return visit ? { ...page, visited: await visit(base) } : page;
      await delay(250);
    }
    throw new Error("The board did not respond in time.");
  } finally {
    if (server && server.exitCode === null && server.signalCode === null) {
      const stopped = once(server, "exit");
      server.kill("SIGTERM");
      await stopped;
    }
  }
}
