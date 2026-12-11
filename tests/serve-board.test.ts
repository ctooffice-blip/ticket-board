import { EventEmitter } from "node:events";
import { expect, it, vi } from "vitest";
import { renderBoard } from "../scripts/serve-board";

const { spawn, createServer } = vi.hoisted(() => ({ spawn: vi.fn(), createServer: vi.fn() }));
vi.mock("node:child_process", () => ({ spawn }));
vi.mock("../scripts/data-files.mjs", () => ({ checkDataFiles: () => "" }));
vi.mock("node:net", () => ({ createServer }));

it("returns the visitor result before stopping the board", async () => {
  const built = new EventEmitter();
  spawn.mockImplementationOnce(() => {
    queueMicrotask(() => built.emit("exit", 0));
    return built;
  });
  const server = Object.assign(new EventEmitter(), { exitCode: null, signalCode: null,
    kill: vi.fn(() => server.emit("exit", 0)) });
  spawn.mockReturnValueOnce(server);
  const port = Object.assign(new EventEmitter(), {
    listen: () => queueMicrotask(() => port.emit("listening")),
    close: (done: () => void) => done(), address: () => ({ port: 4321 }),
  });
  createServer.mockReturnValue(port);
  vi.stubGlobal("fetch", async () => new Response("Home"));
  try {
    const page = await renderBoard(".", "check", async (...args) => {
      expect(server.kill).not.toHaveBeenCalled();
      expect(args).toEqual(["http://127.0.0.1:4321"]);
      return 42;
    });
    expect(page).toEqual({ status: 200, html: "Home", visited: 42 });
    expect(server.kill).toHaveBeenCalledWith("SIGTERM");
  } finally { vi.unstubAllGlobals(); }
});
